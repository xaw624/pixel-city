# Guía de estilo de colecciones (prompt para agentes)

Copia todo lo que está debajo de la línea y pégalo como instrucciones al agente (Gemini, Claude, etc.)
que vaya a dibujar una colección nueva para `collections/`.

Estilos disponibles:

- **Pixel art** (este documento): el estilo actual y el que se usa por omisión.
- Más estilos se agregarán después. Cada uno tendrá su propia sección con sus reglas, referencias
  y comprobaciones. Una colección usa un solo estilo en todas sus escenas.

---

Vas a crear las capas de una colección para el motor `parallax-live` de Yoli
(`android/app/src/main/assets/engines/parallax.js`). El estilo es **pixel art detallado generado
por código**, igual que las colecciones de referencia: `mexico_magico` (volcanes, callejón, cenote),
`cosmos_vivo` (saturno, nebulosa, eclipse) y `lofi_nocturno` (azotea, estación, faro). Antes de
empezar:

1. Lee `scripts/arte_lib.py` (herramientas) y una escena completa, por ejemplo
   `scripts/escenas_lofi.py` o `scripts/escenas_mexico.py`.
2. Mira la hoja de las referencias: `python3 scripts/arte-colecciones.py --hoja /tmp/ref.png`
   (día, tarde, noche y recorte de celular de cada escena).

Si algo de esta guía no queda claro, mandan esas escenas.

**La meta es que se vea como Pixel City** (el fondo de la ciudad, `package/contents/ui/scene.js`,
o `preview.html?hour=12` en el navegador): nítido, "definido", con colores sólidos, siluetas
limpias y mucho contraste entre las cosas, nunca un fondo lavado o borroso. Si al ver tu escena
en el teléfono algo parece desenfocado, empañado o pastel sin querer, está mal aunque técnicamente
sea pixel art.

## Cómo se trabaja

- Cada colección nueva va en un módulo `scripts/escenas_<tema>.py` con una función por capa
  (`<escena>_far`, `<escena>_mid`, `<escena>_near`) que recibe una `Capa` de `arte_lib`, y un
  diccionario `ESCENAS = {"id": ("archivo", {"far": fn, "mid": fn, "near": fn})}`. Regístralo en
  el ciclo de `scripts/arte-colecciones.py` junto a `mexico_magico`, `cosmos_vivo` y `lofi_nocturno`.
- Se pinta a **640×360 pixeles de arte** y `Capa.final()` escala **×2 con vecino más cercano**
  a 1280×720. Nunca dibujes a otra resolución ni reduzcas con Lanczos o bilineal.
- Usa las primitivas de `Capa` (`rect`, `poly`, `ell`, `line`, `pix`, `dither`, `vgrad`, `glow`,
  `foco`, `velo`) y las ayudas (`perfil`, `suave`, `sombrear_perfil`, `pino`, `arbol_redondo`,
  `ventanas`, `ruido`, `paleta_tramada`). Si te falta algo reutilizable, agrégalo a `arte_lib.py`.
- Todo es determinista: usa solo `capa.r` (semilla fija por escena y capa) y `ruido(...)`.

## Reglas del estilo

1. **Pixel art de verdad.** Bordes duros y sin suavizado, nada de desenfoque (`GaussianBlur`), ni
   degradados suaves de Pillow, ni alfa parcial en los bordes. Cada pixel de arte debe quedar como
   un bloque exacto de 2×2 en el PNG final.
2. **Degradados y texturas con tramado.** Cielos, sombras, agua, roca y bruma se resuelven con
   tramado Bayer (`dither`, `vgrad`, `paleta_tramada`) o con ruido sobre una paleta corta, nunca
   con transiciones continuas. Los halos de luz usan `glow` (alfa en escalones, no difuminado).
3. **Paleta corta por capa.** Lo normal en las referencias es de 10 a 90 colores por capa. Elige
   una paleta por escena (5–8 tonos base con luz y sombra) y no uses colores sueltos al azar. Más
   colores solo salen del tramado (como el cielo de Saturno o la bruma de los volcanes).
4. **Color local y vivo.** Las cosas tienen su color (fachadas coloniales, papel picado, faro rojo
   y blanco, ladrillo, pasto, agua turquesa). De día la luminosidad mediana de las capas va de
   0.35 a 0.80: no las oscurezcas "para la noche", de eso se encarga la versión nocturna.
5. **Luz y volumen.** Una sola dirección de luz por escena (las referencias la ponen de lado). Las
   formas grandes llevan cara iluminada, cara en sombra y, si ayuda, un borde de luz de 1 pixel
   (`sombrear_perfil` con `borde`). Nada de siluetas planas de un solo color.
6. **Mucho detalle, pero legible.** Ventanas con marco, balcones, macetas, cables, faroles,
   letreros sin texto real, gente de 3–6 pixeles, vehículos, rocas, flores, olas. Aun así, cada
   escena tiene **un motivo principal claro** (la iglesia, el faro, el volcán, Saturno) que se
   reconoce en un segundo y queda dentro de la franja de `heroX`.
7. **Perspectiva atmosférica, con medida.** `far` algo más claro y menos saturado, mezclado hacia
   el color del cielo o de una bruma (`mix(col, bruma, t)`) con **t ≤ 0.35**; `mid` con el color
   pleno y **sin bruma** sobre el motivo; `near` más oscuro y contrastado, enmarcando. La bruma va
   en franjas acotadas (al pie de las montañas, sobre el agua), nunca como velo sobre toda la capa:
   si todo el fondo queda pastel y sin contraste, se ve difuminado en el teléfono. Cada forma
   lejana conserva su silueta (borde de luz de 1 pixel o cambio claro de tono contra lo de atrás).
8. **Cielo transparente.** El motor pinta el degradado del cielo, sol, luna, estrellas, nubes,
   lluvia, nieve y neblina según la hora y el clima reales. Deja libre el cielo salvo cuando el
   motivo **es** algo del cielo (Saturno, el eclipse, la nebulosa) o algo físico de la escena
   (fumarola, bruma del mar, guirnaldas). No pintes nubes, lluvia, nieve cayendo ni auroras de
   adorno.
9. **Encuadre.** Los marcos (`near`, o una cueva como el cenote) pueden tapar mucho, pero el
   centro debe respirar y dejar ver el motivo. En vertical el teléfono recorta un ~45 % del ancho
   alrededor de `heroX` (0.4–0.6): la escena tiene que funcionar también solo con esa franja.

## La noche

- **Todas las capas tienen versión `_night`**, generada por la misma función con `capa.noche = True`.
  `Capa.k()` oscurece sola los colores normales hacia azul (`nocturno`): no dibujes otra escena.
- Las luces se declaran con `L(color_dia, color_noche)`: ventanas encendidas, faroles, focos de
  guirnalda, lámparas de tren, lava, el haz del faro. `None` significa "no se pinta" en ese modo
  (p. ej. `L(None, (255, 200, 120))` solo existe de noche). Para luces puntuales usa
  `foco(...)` y para halos `glow(...)`, que solo pinta de noche.
- Ventanas: no todas encendidas (`ventanas(..., prob=0.4–0.6)`), con 2–3 tonos cálidos y alguno frío.
- **Nunca pidas números al azar dentro de un `if capa.noche`**: la pasada de día y la de noche
  deben consumir `capa.r` igual para coincidir pixel por pixel.
- En `pack.json`, cada capa lleva `nightSrc` con su `_night.png`.

## pack.json

Copia el formato de `collections/lofi_nocturno/pack.json`:

- `far` con depth 0.10–0.18, `mid` 0.50–0.55, `near` 0.94–0.96 (`sway` 0.6–1.3 solo si `near`
  es vegetación).
- `sky` con `night`, `dawn`, `day`, `dusk` (dos colores cada uno, arriba y abajo) que combinen con
  la paleta; `stars`, `sun`, `moon` en `false` si estorban al motivo.
- **Nada de `particles`** (el motor ya no pinta partículas de brillo). La vida va en `life`: una
  lista de actores en pixeles de arte 640×360 con su capa (`sky`, `far`, `mid`, `near`). Tipos:
  `flock` (pájaros, gaviotas, murciélagos, pterosaurios), `flyer` (dragón, avión, nave, grulla,
  manta, trineo `sleigh`; `when: "night"|"day"` y `prio` para ganarle el toque al cielo), `walkers` (gente, monjes, caballeros, astronautas, conejos, camellos; `size: 2` para
  gente grande), `boats` (góndola, barca, velero, canoa, cisne, nadador), `fish`, `smoke`,
  `flame`, `embers`, `meteors`, `fireworks`, `aurora`, `beam` (faro), `train`, `butterflies`,
  `petals`, `geyser`, `drips` y `floaters`. Cada uno responde al toque. Ejemplos en
  `collections/lofi_nocturno/pack.json` y la implementación en `parallax.js` (`ACTORS`).
  `sky.clouds: false` quita las nubes (escenas del espacio) y `sky.snow: 0.3` deja nevando siempre (invierno).
- `heroX` sobre el motivo principal. Si cambias el arte de una colección ya publicada, sube su
  `packVersion`.

## La vida (como en Pixel City)

Lo fijo va en las capas; **todo lo que se mueve lo pinta el motor** desde `life`. No dibujes en
las capas pájaros, humo o gente que "deberían" moverse si el motor puede animarlos.

- Cada escena lleva de 3 a 7 actores: algo en el cielo (`flock` o `flyer`), algo en el suelo o el
  agua (`walkers`, `boats`, `fish`), algo del lugar (humo de chimenea, fogata, tren, faro) y algo
  de noche (`meteors`, `fireworks`, `aurora`, faroles con `lantern`). Que nunca quede quieta.
- **Ningún ser vivo fijo** y los animales de varios tamaños; plantas fijas con brisa, montañas
  fijas, planetas lentos. Las reglas completas están en «Qué se mueve y qué no» de
  `docs/COLECCIONES_EN_CODIGO.md` y valen para los dos formatos.
- **Escala:** la gente debe cuadrar con lo pintado. Personas de 8 pixeles (por omisión) para
  escenas abiertas y lejanas; `size: 2` (13 pixeles, como en Pixel City) junto a puertas de
  15–25 pixeles. Si las puertas son enormes, pon la gente al fondo, donde la escala cuadre.
- **Capa:** un actor se dibuja encima de su capa y debajo de las siguientes. Pon la gente en la
  capa de su suelo (si el suelo está en `near`, `layer: "near"`) y lo que pasa detrás de un marco,
  en la capa de atrás. Busca las coordenadas sobre la hoja con cuadrícula (pixeles de arte 640×360).
- **Toque:** todo actor responde; revisa que tocar el agua, la gente, el humo y el cielo haga algo.
- Revisa la vida corriendo, de día y de noche:
  `preview-pack.html?pack=collections/<id>&scene=<escena>&hour=22&sim=30&hud=0`
  (`sim` adelanta la simulación esos segundos).

## Cómo comprobar antes de entregar

1. Genera y arma la hoja: `python3 scripts/arte-colecciones.py <escenas>` y luego
   `python3 scripts/arte-colecciones.py --hoja /tmp/hoja.png <escenas>`. Ponla junto a la hoja de
   las referencias: deben parecer de la misma familia (densidad de detalle, tramado, paleta).
2. De noche deben verse las mismas formas oscurecidas con sus luces, sin saltos ni pixeles
   movidos respecto al día.
3. Revisa el recorte de celular (última columna de la hoja): el motivo tiene que estar ahí.
4. Comprueba que cada PNG sea exactamente la versión ×2 de su arte:
   `im.resize((640, 360), Image.NEAREST).resize((1280, 720), Image.NEAREST)` debe ser idéntica
   a `im`. Y cuenta colores por capa (pixeles con alfa > 200): si pasa de ~100 sin tramado, hay
   suavizado escondido.
5. Prueba en el navegador: `python3 -m http.server 8088` y abre
   `http://localhost:8088/preview-pack.html?pack=collections/<id>`.

## Errores que no quiero ver

- Dibujos vectoriales a alta resolución reducidos con Lanczos: bordes suaves y cientos de tonos
  intermedios. Eso no es pixel art.
- Siluetas planas y oscuras de un color, con poco detalle, dentro de una colección de pixel art.
- Desenfoques, nubes de humo difuminadas o halos suaves en vez de `glow` en escalones.
- Fondos lavados: capas enteras mezcladas con bruma o pastel, sin contraste, que en el teléfono
  se ven empañadas junto a una escena de Pixel City.
- Partículas de brillo flotando por toda la escena (polvo, destellos sin dueño): la vida va
  en actores concretos de `life`. Las luciérnagas sí se quieren, como bichos concretos que
  vuelan y se apagan en el pasto, el agua o el bosque.
- Animales, gente o figuras mitológicas pintados en las capas fijas: todo ser vivo se mueve
  (ver «Qué se mueve y qué no» en `docs/COLECCIONES_EN_CODIGO.md`).
- Solo la capa `mid` con versión nocturna, o una versión nocturna redibujada que no coincide.
- Cielo pintado de adorno (degradados, nubes, auroras) cuando no es el motivo de la escena.
- Texto real en letreros, marcas o personajes de otras obras.
