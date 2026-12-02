# Colecciones en código (prompt para agentes)

**La oferta de valor de Yoli: cada fondo es un mundo generado por código, no una imagen.** Igual
que Pixel City, cada escenario se construye al vuelo para la pantalla del teléfono (vertical u
horizontal), con su semilla, y vive: gente, vehículos, animales, ventanas que se encienden,
clima real, hora real, temporadas y respuesta al toque. Las colecciones de capas PNG
(`parallax-live`) quedan como formato viejo; toda colección nueva o rehecha va en código.

Copia todo lo que está debajo de la línea como instrucciones para el agente.

---

Vas a escribir una colección descargable de Yoli como **escenarios de Pixel City en código**.

## Qué entregas

En `collections/<id>/`:

- `escenas.js`: registra un escenario por cada escena del `pack.json` en la tabla global `SCENES`.
- `pack.json` con `"engine": "pixel-city"`, `"minEngineVersion": 2`, `"script": "escenas.js"` y
  `packVersion` + 1. Cada escena lleva `id`, `title` (es/en) y `freeSample`; nada de `layers`,
  `sky`, `life` ni `particles`. Conserva `id`, `sku`, `access`, `title`, `subtitle` y `badge`.
- `thumbs/<escena>.png`: captura 16:9 de cada escena (ver "Comprobar").

No toques nada fuera de `collections/<id>/`: ni `package/contents/ui/scene.js`, ni el motor, ni
otras colecciones. No borres las capas PNG viejas ni hagas commit.

## Cómo funciona

`escenas.js` se carga en el WebView de la app **después** de `scene.js`, así que todas sus
funciones de nivel superior son globales que puedes usar: generación (`rng`, `ri`, `pick`,
`makeRidge`...), color (`rgb`, `css`, `mix`, `mul`, `lit`), dibujo (`rect`, `ell`, `disc`...),
gente (`spawnPerson`, `drawPerson`, `drawBiker`...), clima, cielo, nubes, estrellas, relojes
voladores, curiosidades y órdenes. El motor común (cielo por hora, clima real, nubes, lluvia,
nieve, relámpagos, relojes voladores, interacción) ya funciona para cualquier escenario.

Cada escenario implementa el mismo contrato que `beach`, `mountain`, `village`, `farm` y `cyber`
(tabla `SCENES` al final de `scene.js`):

- `create(W, H, seed, opts)` → el mundo `w`. `W` y `H` son el ancho y alto en pixeles de arte
  (H = 216–540 líneas según el ajuste "Definición"; W ≈ 1.78 × H, mayor en pantallas anchas).
  **Todo se calcula en proporción a W y H**, nunca con coordenadas fijas: el mismo código debe
  verse bien a 270 líneas en un teléfono y a 540 en una tableta. Usa `w.scene = "<id>"` (igual a la
  clave en `SCENES`), `w.hero` (x del motivo principal: el teléfono en vertical centra ahí) y las
  banderas que necesites (`w.noSnow`, `w.alwaysSnow`, `w.noGulls`, `w.noBoats`, `w.noWater`,
  `w.noStars`, `w.crowd`, `w.lanes`, `w.span`, `w.sky[x]`...). Usa solo el `rng(seed)` para el
  azar de la generación: misma semilla, mismo mundo.
- `draw(ctx, w, P, t)`: lo fijo (capa de ciudad, se repinta cada ~30 s).
- `front(ctx, w, P)`: primer plano que tapa a la gente.
- Opcionales: `ambient` (4 fps: luces, letreros, agua), `step(w, dt, hour, P)` (simulación),
  `life` (12 fps: lo que se mueve), `tint` (ajuste de paleta) y `poke` (toque).

Antes de escribir, **lee en `scene.js` un escenario completo**, por ejemplo `createVillage`,
`drawVillage`, `drawVillageFront`, `drawVillageAmbient`, `stepVillage`, `drawVillageLife`, y
también `create` (la ciudad), `spawnPerson`, `step`, `drawLife` y la sección "Trampas conocidas" de
`AGENTS.md`. Copia sus patrones; si necesitas una ayuda nueva, escríbela dentro de tu
`escenas.js` (envuelto en una IIFE para no chocar con otras colecciones; ponle prefijo a lo que
dejes global). La plantilla mínima está en `collections/_template/`.

## Estilo (como Pixel City)

- Pixel art nítido con `fillRect` en coordenadas enteras, colores `[r, g, b]` con `css()`,
  paleta por hora con `palette`/`lit`, sin suavizado, sin degradados continuos ni partículas de
  brillo flotando. Nada de imágenes.
- **Denso y vivo en toda la escena**: el teléfono en vertical muestra una franja de ~¼ del ancho;
  en cualquier franja tiene que haber detalle (ventanas, letreros, árboles, faroles) y algo que se
  mueve. El motivo principal va en `w.hero`.
- Vida de verdad, como la ciudad: gente que camina por carriles (`w.lanes`), con su ropa, de noche
  con linterna o celular, que reacciona a la lluvia; vehículos o animales propios del tema;
  ventanas que se encienden según `occupancy`; luces que parpadean (respeta `OPT.noFlash`);
  algo que pase por el cielo propio del tema.

## Qué se mueve y qué no

Reglas del dueño del proyecto (vienen de `docs/correcciones.md`):

- **Nunca hay seres vivos ni personajes estáticos.** Animales, gente, parejas en una banca,
  dragones posados, figuras mitológicas: nada de eso va en `draw` ni en `front` (se repintan cada
  ~30 s y quedan congelados). Van en `life` (12 fps) o, si solo hacen gestos lentos, en `ambient`.
  Aunque estén "descansando" respiran, mueven la cabeza o la cola, parpadean, se acomodan, a veces
  se levantan y se van. Las pinturas, estatuas o tallados sí son fijos.
- **Los animales varían de tamaño**: adultos y crías, ejemplares grandes y chicos (como los
  mamuts y los dragones). Si el dibujo no es paramétrico, haz al menos dos tamaños del sprite.
- **Plantas**: pueden ser fijas, con un movimiento leve por el viento (ramas, pasto, bambú en
  `ambient`).
- **Montañas**: fijas; a lo más cambian de color (nieve, tierra, temporada).
- **Planetas y lunas**: se mueven despacio (órbitas, deriva de un par de pixeles por minuto).
- **Gente que pasea**: sí, en toda escena donde quepa.
- **Que pasen cosas**: estrellas fugaces, fantasmas, monstruos e **interacciones entre
  personajes** (se saludan, se siguen, se asustan, uno avienta algo y otro lo atrapa) donde
  quepa en el tema.
- **Luces dinámicas**: luciérnagas, faroles que titilan, fogatas, ventanas. Las luciérnagas son
  bichos concretos que vuelan y se apagan, en zonas con sentido (pasto, agua, bosque), no polvo
  brillante por toda la pantalla.
- **Interactividad**: tocar a los personajes y lo propio del tema hace algo visible (ver `poke`).
- Lo que se mueve rápido (saltos, aleteo, chapoteo) va en `life`: a 4 fps (`ambient`) un salto
  de medio segundo dura 2 cuadros y se ve a saltos.
- Hora, clima y fecha reales: de noche luces, de día sombras; lluvia y nieve del motor; usa
  `today(w)` en vez de `new Date()` si algo depende de la fecha.
- Toque: agrega `poke(w, x, y)` a tu escenario en `SCENES` (pixeles de arte); devuelve un texto
  si tomó el toque o nada para que siga el manejo común (gente, aves, agua, cielo). Que tocar lo
  propio del tema haga algo visible. Lee la sección "interacción" de `scene.js`.
- Rendimiento de teléfono: `life` corre a 12 fps; precalcula en `create` y dibuja poco por cuadro.

## Comprobar

Con Firefox sin ventana, desde la raíz del repo (rutas absolutas):

```bash
# Teléfono en vertical, de noche, tras 30 s de simulación:
firefox --headless --no-remote --profile "$(mktemp -d)" --window-size=480,1040 \
  --screenshot /tmp/<escena>_tel.png "file://$PWD/preview.html?pack=<id>&scene=<escena>&hour=21&sim=30&px=4"
# De día y en horizontal; y la miniatura de la tienda (16:9, 270 líneas):
firefox --headless --no-remote --profile "$(mktemp -d)" --window-size=1440,810 \
  --screenshot "$PWD/collections/<id>/thumbs/<escena>.png" "file://$PWD/preview.html?pack=<id>&scene=<escena>&hour=17.5&sim=30&px=3"
```

Revisa las capturas (de día, atardecer, noche, lluvia con `weather=rain`, nieve con
`weather=snow`) y compáralas con `preview.html?scene=village` y `?scene=city`: deben parecer de la
misma familia. Prueba también `px=2` (más líneas) para ver que la escena escala. Si la página
queda en negro, hay un error de JavaScript: revisa con `live=1` y la consola.
