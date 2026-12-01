# Kit de colecciones — Yoli (CDN)

Cada subcarpeta dentro de `collections/` (excepto `_template`) define una colección descargable que se empaqueta automáticamente en `dist/cdn/v1/` para subir a tu servidor (Cloudflare / Nginx / R2).

## Estructura de una colección

```text
collections/mi_coleccion/
├── pack.json              # Metadatos de tienda + definición de escenas y capas
├── cover.png / .webp      # Portada 16:9 opcional (si falta, usa la 1.ª miniatura)
├── thumbs/
│   └── escena1.png        # Miniatura 16:9 opcional (si falta, se genera mezclando capas)
└── layers/
    ├── escena1_far.png    # Capas transparentes 16:9 (p. ej. 1280×720)
    ├── escena1_mid.png
    ├── escena1_near.png
    └── escena1_night.png  # Opcional: luces/ventanas que se encienden de noche
```

## Arte generado por código

Las capas de **México Mágico**, **Cosmos Vivo** y **Lo-Fi Nocturno** son pixel art generado con
`scripts/arte-colecciones.py` (escenas en `scripts/escenas_*.py`, herramientas en `scripts/arte_lib.py`).
Se pintan a 640×360 y se escalan ×2 sin suavizado; cada capa tiene su versión `_night` con las luces
encendidas, que `parallax.js` funde encima según la hora.

```bash
python3 scripts/arte-colecciones.py                      # regenera las 9 escenas
python3 scripts/arte-colecciones.py cenote faro_bruma    # solo algunas
python3 scripts/arte-colecciones.py --hoja /tmp/hoja.png # vista previa: día, tarde, noche y recorte de celular
```

Si cambias el arte de una colección ya publicada, sube su `packVersion` en `pack.json` (ver abajo).

Reglas de estilo para dibujar colecciones nuevas (prompt listo para pasar a cualquier agente):
[`docs/GUIA_ESTILO_COLECCIONES.md`](../docs/GUIA_ESTILO_COLECCIONES.md).

## Flujo para publicar una colección nueva

1. Copia `collections/_template/` a `collections/<id>/` (solo minúsculas, números, `_` o `-`).
2. Coloca tus capas transparentes en `layers/` y edita `pack.json`.
3. Pruébala en el navegador antes de empaquetar:
   ```bash
   python3 -m http.server 8088
   # Abre: http://localhost:8088/preview-pack.html?pack=collections/horizontes_zen
   ```
4. Empaqueta el CDN completo (optimiza a WebP, genera miniaturas, arma `pack.zip`, calcula `sha256` y actualiza `catalog.json`):
   ```bash
   python3 scripts/build-cdn.py
   ```
5. Si la colección es de pago (`"access": "paid"`), da de alta su `sku` (ej. `pack_horizontes_zen`) como **producto de compra única (one-time product)** en Google Play Console.
6. Sube `dist/cdn/v1/` automáticamente a Cloudflare R2 (`https://cdn.tecnocuache.com/v1/`):
   ```bash
   cp r2.properties.example r2.properties   # solo la primera vez (pega tu Token API de R2)
   python3 scripts/deploy-r2.py             # empaqueta y sube solo los archivos nuevos/modificados
   ```

## Reglas de caché recomendadas en Cloudflare

- `https://cdn.tecnocuache.com/v1/catalog.json` → `Cache-Control: public, max-age=300` (5 min; permite ver nuevas colecciones rápido).
- `https://cdn.tecnocuache.com/v1/packs/*` y `covers/*` → `Cache-Control: public, max-age=31536000, immutable` (versionados en `/v1/`, `/v2/`, etc.).
