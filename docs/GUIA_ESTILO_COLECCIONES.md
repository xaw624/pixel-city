# Guía de estilo de colecciones (prompt para agentes)

Copia todo lo que está debajo de la línea y pégalo como instrucciones al agente (Gemini, Claude, etc.)
que vaya a dibujar una colección nueva para `collections/`.

---

Vas a crear las capas de una colección para el motor `parallax-live` de Yoli
(`android/app/src/main/assets/engines/parallax.js`). La colección debe verse **igual que las ya
publicadas**: `horizontes_zen`, `mexico_magico`, `lofi_nocturno` y `cosmos_vivo`. Antes de dibujar,
abre sus PNG en `collections/<id>/layers/` y su `pack.json`; son la referencia y mandan sobre esta guía
si algo no queda claro.

## La idea del estilo

Paisaje **minimalista de siluetas planas**, tipo póster atmosférico. El protagonista es el **cielo
del motor** (degradado que cambia con la hora real, sol, luna, estrellas, nubes, lluvia, nieve y
neblina). Las capas son recortes oscuros que se ponen delante de ese cielo y se funden con él.
Una escena se tiene que entender en un segundo: **un motivo principal** (un torii, un faro, un
volcán, un mamut) y casi nada más.

## Reglas obligatorias

1. **Capas oscuras y apagadas.** El motor de noche solo oscurece un 34 %, así que una capa clara
   se queda clara a medianoche (se ve "pegada"). Luminosidad (L de HSL) de los pixeles opacos:
   - `far`: 0.15–0.30 · `mid`: 0.12–0.22 · `near`: 0.06–0.12 (casi negro).
   - Saturación 0.2–0.5. Nada de blanco puro ni colores chillones en las capas de día.
   - Nieve, hielo, piel de animales, madera, hongos: **también** en tonos oscuros teñidos del color
     del cielo (azul-violeta, verde azulado, ciruela). La nieve es un gris azulado medio, no blanco.
2. **Perspectiva atmosférica.** Cuanto más lejos, más claro y más parecido al color del cielo;
   cuanto más cerca, más oscuro y más neutro. Las tres capas comparten una sola familia de color
   (ver paletas de referencia abajo).
3. **Siluetas planas.** Rellenos de un solo color por forma. Se permite como mucho **una** cara en
   sombra (un tono más oscuro) en montañas o edificios grandes. Prohibido: contornos, texturas,
   degradados dentro de las formas, desenfoque (`GaussianBlur`), sombras paralelas, brillos,
   detalles interiores (tablas de madera, ladrillos, ojos, escamas, pelaje).
4. **Pocos elementos.** Un motivo principal + 2–4 elementos secundarios repetidos (pinos, cactus,
   postes). Si dudas, quita. Los animales y personas son siluetas simples sin rasgos.
5. **El cielo se ve.** Al menos el 40 % superior del cuadro debe quedar transparente en todas las
   capas. Cobertura aproximada de cada capa: `far` 30–45 %, `mid` 15–40 %, `near` 5–15 %
   (solo enmarca esquinas y borde inferior; **nunca** tapa el centro ni cubre el cuadro entero,
   como una cueva que solo deja ver un hueco).
6. **No pintes el cielo ni el clima.** Nada de degradados de cielo, sol, luna, estrellas, nubes,
   auroras, humo grande, niebla, lluvia o nieve cayendo dentro de las capas: los pone el motor.
   (Un hilito de humo pequeño en un volcán o chimenea sí, como en `mexico_magico/volcanes`.)
7. **Color de acento muy medido.** Un solo acento de color por escena y pequeño (el rojo del torii,
   el papel picado). Fuera de eso, todo es la paleta oscura.
8. **Capa de noche (`nightSrc`) = solo luces.** Únicamente en la capa `mid`. Contiene ventanas,
   faroles, fogatas, lava, ojos que brillan: puntos y rectángulos cálidos (`#ffd98a`, `#ffc870`,
   o el tono del tema) con un halo suave pequeño. Debe cubrir **menos del 2 %** del cuadro y estar
   alineada pixel a pixel con su capa. Nada de redibujar la escena "de noche".
9. **Formas suaves y limpias.** Colinas con curvas suaves (Catmull-Rom), arquitectura con rectas.
   Dibuja a 2x (2560×1440) y reduce con Lanczos a **1280×720**, PNG RGBA con fondo transparente.
10. **Encuadre para teléfono.** En vertical el motor recorta un ~45 % del ancho alrededor de
    `heroX`. Pon el motivo principal en esa franja central (`heroX` entre 0.4 y 0.6) y que la
    escena siga teniendo sentido solo con esa franja.

## Paletas de referencia (pixeles reales de las colecciones publicadas)

- Lago azul (torii): far `#202a4c` · mid `#1a2644` · near `#0e1222`
- Faro: far `#24304c` · mid `#14223e` · near `#0c1020`
- Valle verde-azulado: far `#182c44` · mid `#122432` · near `#0a141e`
- Desierto ciruela (dunas): far `#583e56` · mid `#422c42` · near `#221626`
- Callejón cálido: far `#362648` · mid `#44263c` · near `#1a1222`

Para un tema nuevo (hielo, selva, fuego…) elige el tono del tema y llévalo a estos rangos de
luminosidad. Ejemplo era glacial: far `#34425e`, mid `#232f45`, near `#111824`, mamuts `#1e2232`.

## Estructura de cada escena

- `far` (depth ≈ 0.14–0.18): horizonte. Cordillera, skyline lejano, cerros. Ocupa la franja media.
- `mid` (depth ≈ 0.5–0.55): el motivo principal y el suelo. Aquí va `nightSrc`.
- `near` (depth ≈ 0.94–0.96, `sway` opcional 0.6–1.3 si es vegetación): marco oscuro en las
  esquinas inferiores (pinos, agaves, ramas, rocas, barandal).
- `particles`: uno de `fireflies`, `petals`, `leaves`, `dust`, con `count` 20–38 y un color que
  combine. Cielo (`sky`) con `night`, `dawn`, `day`, `dusk` (dos colores cada uno, arriba y abajo),
  copiando el formato de `horizontes_zen/pack.json`.

## Cómo comprobar antes de entregar

1. Genera una hoja de contacto de cada escena a las 12:00, 18:30 y 23:00 con `render_frame` /
   `contact_sheet` de `scripts/gen-collections.py`, y ponla junto a la de `horizontes_zen` o
   `mexico_magico`. Deben parecer de la misma colección.
2. A las 23:00 las capas deben verse oscuras y solo deben destacar las luces de `nightSrc`. Si
   algo se ve claro o blanco de noche, oscurécelo.
3. Mide la luminosidad mediana y la cobertura de cada capa (pixeles con alfa > 200) y verifica que
   caen en los rangos de las reglas 1 y 5.
4. Prueba en el navegador: `python3 -m http.server 8088` y abre
   `http://localhost:8088/preview-pack.html?pack=collections/<id>`.

## Errores que **no** quiero ver (pasaron en `era_glacial`, `isla_prehistorica`, `reino_dragones`)

- Nieve y montañas casi blancas que siguen brillando de noche.
- Portón de madera con tablones, hongos rojos con puntos, mamuts marrones: detalle y color local
  de ilustración infantil en vez de silueta.
- Una cueva que tapa más de la mitad del cuadro.
- Nubes, humo grande o aurora pintados dentro de las capas (el motor ya pone cielo y clima).
- Desenfoques y halos grandes en las capas de día.
