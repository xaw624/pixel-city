#!/usr/bin/env python3
"""Sube automáticamente dist/cdn/v1/ a Cloudflare R2 usando solo librería estándar de Python 3.

Características:
  - Ejecuta primero scripts/build-cdn.py (omitir con --no-build)
  - Firma S3/AWS SigV4 nativa (cero dependencias externas como boto3 o awscli)
  - Subida incremental: compara MD5/ETag remoto y omite archivos sin cambios (forzar con --force)
  - Aplica Content-Type y Cache-Control óptimos (5 min para catalog.json; 1 año immutable para packs/covers)
  - Lee credenciales de r2.properties (ignorado por git) o variables de entorno:
      R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY

Uso:
  python3 scripts/deploy-r2.py             # construye CDN y sube cambios a R2
  python3 scripts/deploy-r2.py --dry-run   # muestra qué se subiría sin modificar R2
  python3 scripts/deploy-r2.py --force     # re-sube todos los archivos
"""

from __future__ import annotations

import argparse
import datetime
import hashlib
import hmac
import mimetypes
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CDN_DIR = ROOT / "dist" / "cdn" / "v1"
PROPS_FILE = ROOT / "r2.properties"
BUILD_SCRIPT = ROOT / "scripts" / "build-cdn.py"

EXTRA_MIMES = {
    ".json": "application/json; charset=utf-8",
    ".webp": "image/webp",
    ".zip": "application/zip",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def load_config() -> dict[str, str]:
    props: dict[str, str] = {}
    if PROPS_FILE.is_file():
        for raw in PROPS_FILE.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            props[k.strip()] = v.strip()

    cfg = {
        "account_id": os.getenv("R2_ACCOUNT_ID") or props.get("accountId", ""),
        "bucket": os.getenv("R2_BUCKET") or props.get("bucket", "yoli-cdn"),
        "prefix": (os.getenv("R2_PREFIX") or props.get("prefix", "v1")).strip("/"),
        "access_key": os.getenv("R2_ACCESS_KEY_ID") or props.get("accessKeyId", ""),
        "secret_key": os.getenv("R2_SECRET_ACCESS_KEY") or props.get("secretAccessKey", ""),
    }
    missing = [k for k in ("account_id", "bucket", "access_key", "secret_key") if not cfg[k]]
    if missing:
        print(
            "ERROR: Faltan credenciales de Cloudflare R2 (" + ", ".join(missing) + ").\n"
            "Copia r2.properties.example a r2.properties y completa tu Token API de R2.",
            file=sys.stderr,
        )
        sys.exit(1)
    return cfg


def guess_content_type(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in EXTRA_MIMES:
        return EXTRA_MIMES[ext]
    mt, _ = mimetypes.guess_type(path.name)
    return mt or "application/octet-stream"


def cache_control_for(rel_posix: str) -> str:
    if rel_posix == "catalog.json" or rel_posix.endswith("/catalog.json"):
        return "public, max-age=300"
    return "public, max-age=31536000, immutable"


def _sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _sig_key(secret: str, date_stamp: str, region: str, service: str) -> bytes:
    k_date = _sign(("AWS4" + secret).encode("utf-8"), date_stamp)
    k_region = _sign(k_date, region)
    k_service = _sign(k_region, service)
    return _sign(k_service, "aws4_request")


def r2_request(
    cfg: dict[str, str],
    method: str,
    object_key: str,
    body: bytes = b"",
    extra_headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, str]]:
    host = f"{cfg['account_id']}.r2.cloudflarestorage.com"
    encoded_key = urllib.parse.quote(object_key.lstrip("/"), safe="/-_.~")
    canonical_uri = f"/{cfg['bucket']}/{encoded_key}"
    url = f"https://{host}{canonical_uri}"

    now = datetime.datetime.now(datetime.timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    region = "auto"
    service = "s3"

    payload_hash = hashlib.sha256(body).hexdigest()
    headers = {
        "host": host,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    if extra_headers:
        for k, v in extra_headers.items():
            headers[k.lower()] = v

    signed_keys = sorted(headers.keys())
    canonical_headers = "".join(f"{k}:{headers[k].strip()}\n" for k in signed_keys)
    signed_headers = ";".join(signed_keys)
    canonical_req = "\n".join([method, canonical_uri, "", canonical_headers, signed_headers, payload_hash])

    scope = f"{date_stamp}/{region}/{service}/aws4_request"
    string_to_sign = "\n".join([
        "AWS4-HMAC-SHA256",
        amz_date,
        scope,
        hashlib.sha256(canonical_req.encode("utf-8")).hexdigest(),
    ])
    signature = hmac.new(
        _sig_key(cfg["secret_key"], date_stamp, region, service),
        string_to_sign.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    auth = (
        f"AWS4-HMAC-SHA256 Credential={cfg['access_key']}/{scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )

    req_headers = {k: v for k, v in headers.items() if k != "host"}
    req_headers["Authorization"] = auth

    req = urllib.request.Request(url, data=(body if method == "PUT" else None), headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, {k.lower(): v for k, v in resp.headers.items()}
    except urllib.error.HTTPError as e:
        if method == "HEAD" and e.code == 404:
            return 404, {}
        err_body = ""
        try:
            err_body = e.read().decode("utf-8", errors="replace")[:400]
        except Exception:
            pass
        raise RuntimeError(f"R2 {method} /{object_key} -> HTTP {e.code}: {err_body}") from e


def main() -> int:
    parser = argparse.ArgumentParser(description="Construye y sube dist/cdn/v1/ a Cloudflare R2.")
    parser.add_argument("--no-build", action="store_true", help="No ejecutar scripts/build-cdn.py antes de subir")
    parser.add_argument("--dry-run", action="store_true", help="Mostrar acciones sin subir archivos")
    parser.add_argument("--force", action="store_true", help="Subir todos los archivos aunque no hayan cambiado")
    args = parser.parse_args()

    if not args.no_build:
        res = subprocess.run([sys.executable, str(BUILD_SCRIPT)], cwd=str(ROOT))
        if res.returncode != 0:
            return res.returncode

    if not CDN_DIR.is_dir():
        print(f"ERROR: No existe {CDN_DIR}. Ejecuta primero scripts/build-cdn.py.", file=sys.stderr)
        return 1

    cfg = load_config()
    files = sorted(p for p in CDN_DIR.rglob("*") if p.is_file())
    if not files:
        print("No hay archivos para subir en dist/cdn/v1/.")
        return 0

    # catalog.json va al final: así nunca anuncia un sha256 antes de que su pack esté en R2.
    files.sort(key=lambda p: p.relative_to(CDN_DIR).as_posix() == "catalog.json")

    uploaded = 0
    skipped = 0
    for fpath in files:
        rel = fpath.relative_to(CDN_DIR).as_posix()
        key = f"{cfg['prefix']}/{rel}" if cfg["prefix"] else rel
        data = fpath.read_bytes()
        local_md5 = hashlib.md5(data).hexdigest()
        ctype = guess_content_type(fpath)
        cctrl = cache_control_for(rel)

        if not args.force:
            status, hdrs = r2_request(cfg, "HEAD", key)
            remote_etag = hdrs.get("etag", "").strip('"').lower()
            if status == 200 and remote_etag == local_md5:
                print(f"  [igual]   {key}")
                skipped += 1
                continue

        if args.dry_run:
            print(f"  [dry-run] PUT {key} ({len(data) / 1024:.1f} KB, {ctype}, {cctrl})")
            uploaded += 1
            continue

        r2_request(
            cfg,
            "PUT",
            key,
            body=data,
            extra_headers={
                "Content-Type": ctype,
                "Cache-Control": cctrl,
            },
        )
        print(f"  [subido]  {key} ({len(data) / 1024:.1f} KB)")
        uploaded += 1

    print(f"[deploy-r2] Listo: {uploaded} subidos, {skipped} sin cambios (bucket={cfg['bucket']}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
