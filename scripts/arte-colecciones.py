#!/usr/bin/env python3
"""Genera en pixel art las capas de las colecciones (México Mágico, Cosmos Vivo, Lo-Fi Nocturno,
Paisajes Románticos, Isla Prehistórica, Era Glacial, Reino de Dragones, Navidad Mágica y Horizontes Zen).

Uso:
  python3 scripts/arte-colecciones.py                 # todas las escenas
  python3 scripts/arte-colecciones.py volcanes faro   # solo esas
  python3 scripts/arte-colecciones.py --hoja /tmp/hoja.png [escenas...]   # vista previa día/tarde/noche

Escribe collections/<pack>/layers/<escena>_{far,mid,near}.png y sus versiones _night.
Las capas nocturnas se pintan sobre las de día con el alfa de la noche (parallax.js), así
que cada una es la misma forma, oscurecida y con sus luces encendidas.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from PIL import Image, ImageDraw  # noqa: E402

from arte_lib import AH, AW, Capa  # noqa: E402
import escenas_mexico  # noqa: E402
import escenas_cosmos  # noqa: E402
import escenas_lofi  # noqa: E402
import escenas_romanticos  # noqa: E402
import escenas_jurasico  # noqa: E402
import escenas_glacial  # noqa: E402
import escenas_dragones  # noqa: E402
import escenas_navidad  # noqa: E402
import escenas_zen  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
COL = ROOT / "collections"

ESCENAS = {}
for mod, pack in (
    (escenas_mexico, "mexico_magico"),
    (escenas_cosmos, "cosmos_vivo"),
    (escenas_lofi, "lofi_nocturno"),
    (escenas_romanticos, "paisajes_romanticos"),
    (escenas_jurasico, "isla_prehistorica"),
    (escenas_glacial, "era_glacial"),
    (escenas_dragones, "reino_dragones"),
    (escenas_navidad, "navidad_magica"),
    (escenas_zen, "horizontes_zen"),
):
    for sid, (archivo, capas) in mod.ESCENAS.items():
        ESCENAS[sid] = (pack, archivo, capas)


def generar(sid: str) -> None:
    pack, archivo, capas = ESCENAS[sid]
    destino = COL / pack / "layers"
    destino.mkdir(parents=True, exist_ok=True)
    for i, (nombre, fn) in enumerate(capas.items()):
        for noche in (False, True):
            if noche and getattr(fn, "sin_noche", False):
                (destino / f"{archivo}_{nombre}_night.png").unlink(missing_ok=True)
                continue
            capa = Capa(noche, semilla=hash_estable(f"{sid}/{nombre}"))
            fn(capa)
            sufijo = "_night" if noche else ""
            capa.final().save(destino / f"{archivo}_{nombre}{sufijo}.png", optimize=True)
    print(f"  {pack}/{archivo}: {', '.join(capas)}")


def hash_estable(s: str) -> int:
    h = 2166136261
    for ch in s.encode():
        h = ((h ^ ch) * 16777619) & 0xFFFFFFFF
    return h


# --- vista previa ---------------------------------------------------------------------------

def _hex(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _grad(a, b, w, h):
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)))
    return im.convert("RGBA")


def componer(pack: str, escena: dict, modo: str) -> Image.Image:
    base = COL / pack
    a, b = escena["sky"][modo]
    im = _grad(_hex(a), _hex(b), AW * 2, AH * 2)
    noche = {"day": 0, "dawn": 0.3, "dusk": 0.45, "night": 1}[modo]
    for ld in escena["layers"]:
        ld = dict(ld)
        nocturna = Path(ld["src"]).with_name(Path(ld["src"]).stem + "_night.png")
        if (base / nocturna).exists():
            ld["nightSrc"] = str(nocturna)
        im.alpha_composite(Image.open(base / ld["src"]).convert("RGBA"))
        if ld.get("nightSrc") and noche > 0.22:
            n = Image.open(base / ld["nightSrc"]).convert("RGBA")
            f = min(1, (noche - 0.22) / 0.78)
            n.putalpha(n.getchannel("A").point(lambda v: int(v * f)))
            im.alpha_composite(n)
    if noche > 0.08:
        im.alpha_composite(Image.new("RGBA", im.size, (8, 14, 42, int(255 * noche * 0.34))))
    elif modo in ("dawn", "dusk"):
        im.alpha_composite(Image.new("RGBA", im.size, (255, 130, 74, int(255 * 0.16))))
    return im


def hoja(salida: Path, ids: list[str]) -> None:
    W, H = 640, 360
    filas = []
    for sid in ids:
        pack = ESCENAS[sid][0]
        data = json.loads((COL / pack / "pack.json").read_text(encoding="utf-8"))
        esc = next(s for s in data["scenes"] if s["layers"][0]["src"].split("/")[-1].startswith(ESCENAS[sid][1] + "_"))
        fila = Image.new("RGB", (W * 3 + 170, H + 18), (18, 18, 18))
        for i, modo in enumerate(("day", "dusk", "night")):
            im = componer(pack, esc, modo)
            fila.paste(im.resize((W, H), Image.LANCZOS), (i * W, 18))
        # Recorte de celular vertical (9:20) centrado según heroX.
        ancho = int(AH * 2 * 0.45)
        x0 = int(esc.get("heroX", 0.5) * (AW * 2 - ancho))
        fila.paste(im.crop((x0, 0, x0 + ancho, AH * 2)).resize((ancho * H // (AH * 2), H), Image.LANCZOS), (W * 3 + 4, 18))
        ImageDraw.Draw(fila).text((6, 3), f"{pack}/{esc['id']}", fill=(255, 230, 80))
        filas.append(fila)
    out = Image.new("RGB", (W * 3 + 170, sum(f.height for f in filas)))
    y = 0
    for f in filas:
        out.paste(f, (0, y))
        y += f.height
    out.save(salida)
    print(f"Hoja: {salida}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("escenas", nargs="*")
    ap.add_argument("--hoja", type=Path, help="solo arma la hoja de vista previa")
    args = ap.parse_args()
    ids = args.escenas or list(ESCENAS)
    for sid in ids:
        if sid not in ESCENAS:
            print(f"Escena desconocida: {sid}. Opciones: {', '.join(ESCENAS)}", file=sys.stderr)
            return 1
    if args.hoja:
        hoja(args.hoja, ids)
        return 0
    for sid in ids:
        generar(sid)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
