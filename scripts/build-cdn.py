#!/usr/bin/env python3
"""Empaqueta todas las colecciones de collections/ hacia dist/cdn/v1/.

Genera:
  - dist/cdn/v1/catalog.json (con sha256 y sizeBytes reales)
  - dist/cdn/v1/covers/<id>.webp
  - dist/cdn/v1/packs/<id>/v<ver>/pack.zip
  - dist/cdn/v1/packs/<id>/v<ver>/thumbs/<scene>.webp

Requiere Python 3.8+. Si Pillow está instalado, optimiza imágenes a WebP y
sintetiza automáticamente portadas/miniaturas faltantes.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

ROOT = Path(__file__).resolve().parent.parent
COLLECTIONS_DIR = ROOT / "collections"
OUT_DIR = ROOT / "dist" / "cdn" / "v1"
ID_RE = re.compile(r"^[a-z0-9_-]+$")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def convert_to_webp(src: Path, dst: Path, quality: int = 86, max_w: int | None = None) -> Path:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if HAS_PIL and src.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}:
        with Image.open(src) as im:
            im = im.convert("RGBA")
            if max_w and im.width > max_w:
                new_h = max(1, round(im.height * (max_w / im.width)))
                im = im.resize((max_w, new_h), Image.Resampling.LANCZOS)
            out = dst.with_suffix(".webp")
            im.save(out, "WEBP", quality=quality, method=6)
            return out
    shutil.copy2(src, dst)
    return dst


def synthesize_thumb(col_dir: Path, scene: dict, dst_webp: Path) -> Path | None:
    if not HAS_PIL:
        return None
    w, h = 640, 360
    sky = scene.get("sky") or {}
    dusk = sky.get("dusk") or ["#2d2254", "#e87e62"]

    def parse_hex(hx: str, fb: tuple[int, int, int]) -> tuple[int, int, int]:
        s = hx.lstrip("#")
        if len(s) == 6:
            return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
        return fb

    c_top = parse_hex(dusk[0], (45, 34, 84))
    c_bot = parse_hex(dusk[1], (232, 126, 98))
    canvas = Image.new("RGBA", (w, h))
    px = canvas.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = round(c_top[0] + (c_bot[0] - c_top[0]) * t)
        g = round(c_top[1] + (c_bot[1] - c_top[1]) * t)
        b = round(c_top[2] + (c_bot[2] - c_top[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b, 255)

    for layer in scene.get("layers", []):
        for key in ("src", "nightSrc"):
            rel = layer.get(key)
            if not rel:
                continue
            p = col_dir / rel
            if p.exists():
                with Image.open(p) as li:
                    li = li.convert("RGBA").resize((w, h), Image.Resampling.LANCZOS)
                    if key == "nightSrc":
                        alpha = li.getchannel("A").point(lambda v: int(v * 0.7))
                        li.putalpha(alpha)
                    canvas = Image.alpha_composite(canvas, li)

    dst_webp.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(dst_webp, "WEBP", quality=84, method=6)
    return dst_webp


def build_collection(col_dir: Path) -> dict:
    pack_json_path = col_dir / "pack.json"
    data = json.loads(pack_json_path.read_text(encoding="utf-8"))

    col_id = str(data.get("id", "")).strip()
    if not ID_RE.match(col_id):
        raise ValueError(f"{pack_json_path}: id inválido '{col_id}'")

    pack_ver = int(data.get("packVersion", 1))
    out_pack_dir = OUT_DIR / "packs" / col_id / f"v{pack_ver}"
    staging_dir = out_pack_dir / "_staging"
    if staging_dir.exists():
        shutil.rmtree(staging_dir)
    staging_dir.mkdir(parents=True, exist_ok=True)

    packed_scenes = []
    catalog_scenes = []
    first_thumb_rel = ""

    for sc in data.get("scenes", []):
        sid = str(sc.get("id", "")).strip()
        if not ID_RE.match(sid):
            raise ValueError(f"{pack_json_path}: scene id inválido '{sid}'")

        new_layers = []
        for ld in sc.get("layers", []):
            nd = dict(ld)
            for key in ("src", "nightSrc"):
                rel = ld.get(key)
                if not rel:
                    continue
                src_file = col_dir / rel
                if not src_file.is_file():
                    raise FileNotFoundError(f"Falta capa '{rel}' en {col_dir}")
                dst_rel = Path(rel)
                written = convert_to_webp(src_file, staging_dir / dst_rel, quality=88, max_w=1600)
                nd[key] = written.relative_to(staging_dir).as_posix()
            new_layers.append(nd)

        sc_out = dict(sc)
        sc_out["layers"] = new_layers
        packed_scenes.append(sc_out)

        # Miniatura del escenario (se guarda tanto dentro del pack como suelta en CDN para la tienda).
        cdn_thumb_path = out_pack_dir / "thumbs" / f"{sid}.webp"
        custom_thumb = next((col_dir / "thumbs" / f"{sid}{ext}" for ext in (".webp", ".png", ".jpg")
                             if (col_dir / "thumbs" / f"{sid}{ext}").is_file()), None)
        if custom_thumb:
            cdn_thumb_path = convert_to_webp(custom_thumb, cdn_thumb_path, quality=84, max_w=640)
        else:
            synthesize_thumb(col_dir, sc, cdn_thumb_path)

        if cdn_thumb_path.exists():
            stage_thumb = staging_dir / "thumbs" / cdn_thumb_path.name
            stage_thumb.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(cdn_thumb_path, stage_thumb)
            thumb_rel = cdn_thumb_path.relative_to(OUT_DIR).as_posix()
            if not first_thumb_rel:
                first_thumb_rel = thumb_rel
        else:
            thumb_rel = ""

        catalog_scenes.append({
            "id": sid,
            "title": sc.get("title", {"es": sid, "en": sid}),
            "thumb": thumb_rel,
            "heroX": float(sc.get("heroX", 0.5)),
            "freeSample": bool(sc.get("freeSample", False)),
        })

    # Escribe el pack.json optimizado dentro del staging.
    runtime_pack = {
        "id": col_id,
        "engine": data.get("engine", "parallax-live"),
        "packVersion": pack_ver,
        "scenes": packed_scenes,
    }
    # Colecciones en código (motor pixel-city): el script que registra sus escenarios en SCENES.
    script = str(data.get("script", "")).strip()
    if script:
        src = col_dir / script
        if not src.is_file() or "/" in script or not script.endswith(".js"):
            raise ValueError(f"{pack_json_path}: script inválido '{script}'")
        shutil.copy2(src, staging_dir / script)
        runtime_pack["script"] = script
    (staging_dir / "pack.json").write_text(
        json.dumps(runtime_pack, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Portada de colección en covers/<id>.webp.
    cover_out = OUT_DIR / "covers" / f"{col_id}.webp"
    custom_cover = next((col_dir / f"cover{ext}" for ext in (".webp", ".png", ".jpg")
                         if (col_dir / f"cover{ext}").is_file()), None)
    if custom_cover:
        cover_out = convert_to_webp(custom_cover, cover_out, quality=85, max_w=800)
        cover_rel = cover_out.relative_to(OUT_DIR).as_posix()
    elif first_thumb_rel:
        cover_out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(OUT_DIR / first_thumb_rel, cover_out)
        cover_rel = cover_out.relative_to(OUT_DIR).as_posix()
    else:
        cover_rel = ""
    if cover_rel:
        # Cache-busting igual que pack.zip: la portada vive siempre en la misma ruta y se sirve
        # immutable, y la app la guarda en disco por URL; ?h= cambia la URL si cambia la imagen.
        cover_rel = f"{cover_rel}?h={sha256_file(cover_out)[:10]}"

    # Empaqueta pack.zip 100% determinista (fecha fija para que el sha256 no cambie si el contenido es igual).
    zip_path = out_pack_dir / "pack.zip"
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in sorted(staging_dir.rglob("*")):
            if file_path.is_file():
                arc = file_path.relative_to(staging_dir).as_posix()
                zi = zipfile.ZipInfo(arc, date_time=(2026, 1, 1, 0, 0, 0))
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = 0o644 << 16
                zf.writestr(zi, file_path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    shutil.rmtree(staging_dir)

    size_bytes = zip_path.stat().st_size
    digest = sha256_file(zip_path)
    pack_rel = f"{zip_path.relative_to(OUT_DIR).as_posix()}?h={digest[:10]}"

    return {
        "id": col_id,
        "engine": data.get("engine", "parallax-live"),
        "minEngineVersion": int(data.get("minEngineVersion", 1)),
        "bundled": False,
        "access": data.get("access", "paid"),
        "sku": data.get("sku", f"pack_{col_id}"),
        "rewardHours": int(data.get("rewardHours", 24)),
        "title": data.get("title", {"es": col_id, "en": col_id}),
        "subtitle": data.get("subtitle", {"es": "", "en": ""}),
        "badge": data.get("badge", {"es": "Nuevo", "en": "New"}),
        "cover": cover_rel,
        "pack": {
            "version": pack_ver,
            "url": pack_rel,
            "sizeBytes": size_bytes,
            "sha256": digest,
        },
        "scenes": catalog_scenes,
    }


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    collections = []

    if COLLECTIONS_DIR.is_dir():
        for entry in sorted(COLLECTIONS_DIR.iterdir()):
            if not entry.is_dir() or entry.name.startswith("_"):
                continue
            if not (entry / "pack.json").is_file():
                continue
            print(f"[build-cdn] Empaquetando colección: {entry.name}")
            col_meta = build_collection(entry)
            collections.append(col_meta)
            pk = col_meta["pack"]
            print(f"  -> {pk['url']} ({pk['sizeBytes'] / 1024:.1f} KB, sha256={pk['sha256'][:12]}...)")

    # Ajustes de la app que se publican con el catálogo (collections/app.json):
    #   minVersionCode: las versiones con versionCode menor deben actualizarse (0 = no obliga).
    app_cfg = {"minVersionCode": 0}
    app_json = COLLECTIONS_DIR / "app.json"
    if app_json.is_file():
        app_cfg.update(json.loads(app_json.read_text(encoding="utf-8")))

    catalog = {
        "schemaVersion": 1,
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "proProducts": {
            "lifetimeSku": "yoli_pro_lifetime",
            "monthlySku": "yoli_pro_monthly",
            "yearlySku": "yoli_pro_yearly",
        },
        "app": {"minVersionCode": int(app_cfg.get("minVersionCode", 0))},
        "collections": collections,
    }
    catalog_path = OUT_DIR / "catalog.json"
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[build-cdn] Catálogo listo en {catalog_path} ({len(collections)} colecciones CDN)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
