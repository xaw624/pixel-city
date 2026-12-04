# Pixel City

Fondo de pantalla animado para **KDE Plasma 6**: una ciudad en pixel art junto al agua, generada
completamente por código (sin videos ni imágenes).

**[Página en la tienda de KDE](https://www.opendesktop.org/p/2381973/)** · [Guía de instalación](INSTALACION.md)

![Pixel City de noche](docs/noche.png)

## Qué tiene

- **Luz según la hora real**: amanecer, día con sol, atardecer dorado, noche con luna, estrellas y
  alguna estrella fugaz.
- **Ciudad variada**: torres de vidrio que reflejan el cielo, vidrio con techo en diagonal, coronas
  LED que cambian de color, pantallas animadas, balcones con plantas, torres gemelas y edificios
  clásicos con anuncios en la azotea que van cambiando: un gato que se acicala y salta, un perro
  que mueve la cola, un pingüino que se desliza de panza y un pajarito que picotea y vuela.
- **Vida**: gente paseando (con perros, familias, corredores), palomas que se espantan cuando alguien
  pasa, bandadas, gaviotas, autos, taxis y autobuses, ferris, veleros y lanchas.
- **Dirigible con reloj** que muestra la hora actual.
- **Varios escenarios** (en **Configurar escritorio y fondo** → Escenario):
  - **Ciudad junto al agua**.
  - **Playa**: mar abierto donde se pone el sol, cabo con faro que gira de noche, sombrillas que se
    cierran al anochecer, bañistas, cangrejos, castillo de arena, palmeras y una fogata de noche.
  - **Montaña con cabaña**: picos nevados que se reflejan en un lago, bosque de pinos, cabaña con
    chimenea que echa humo, muelle, excursionistas con mochila, venados al amanecer y al atardecer,
    un águila, canoas, peces que saltan, luciérnagas en verano y fogata de noche.
  - **Pueblo nevado**: casas de colores con techos cargados de nieve, iglesia con reloj, árbol de
    Navidad, guirnaldas de foquitos que cambian de patrón, mercado navideño, pista de hielo con
    patinadores, muñeco de nieve y, algunas noches, un trineo con renos cruzando el cielo.
  - **Campo con granja y molino**: lomas con parcelas que cambian con la estación (lavanda y trigo
    en verano, ocres en otoño), granero rojo con silo, casa con ropa tendida, molino de aspas que
    giran, aerogeneradores, tractor y camioneta, vacas que se echan de noche, gallinas,
    espantapájaros y girasoles en verano.
  - **Calle ciberpunk**: torres con miles de ventanas de colores, letreros de neón que parpadean,
    holograma, reflectores, tren elevado, autos voladores y autos que flotan sobre el asfalto
    mojado, vapor de las alcantarillas, puesto de fideos y gente con paraguas de neón. Llueve casi
    siempre.
- **Clima y escenarios** que aparecen solos:
  - **Amanecer** con rayos de sol que salen de detrás de los edificios y más corredores en el paseo.
  - **Neblina matinal** algunas madrugadas, más espesa sobre el agua y los edificios lejanos; se
    disipa a media mañana.
  - **Lluvia** (la gente saca paraguas) y **tormenta eléctrica** con relámpagos y destellos.
  - **Arcoíris** cuando escampa con el sol todavía alto.
  - **Nieve** en invierno, que se acumula en techos, barandal, bancas y árboles.
  - **Fuegos artificiales** algunas noches despejadas (más seguido en fin de semana, y siempre en
    Año Nuevo).
- **Curiosidades**: ovni de madrugada (en el campo se lleva una vaca un rato), satélites, lluvias de
  estrellas en sus fechas, aurora boreal, gato negro, tlacuache que se hace el muerto, búho, lobo en
  luna llena, monstruo del lago, ballena, globos que se escapan, repartidores en bici, y adornos de
  Halloween y Día de Muertos.
- **Interacción**:
  - **Atajos de teclado** (con `install.sh`): Meta+Ctrl+F fuegos artificiales, U ovni, E lluvia de
    estrellas, B aurora, G gato, O globo, L lluvia y J jets. También desde la terminal:
    `pixelcity fuegos`. Se cambian en **Preferencias del sistema → Atajos**.
  - **Ratón**: clic al gato, las palomas, la gente (saluda), el agua, el ovni o el cielo (fuegos de
    noche, parvada de día). Plasma solo le pasa el ratón al fondo con el diseño de escritorio
    **Escritorio** (sin íconos); con **Vista de carpeta** el ratón es para los íconos. Se apaga en los
    ajustes del fondo. En Lively funciona si activas la entrada del ratón.
- **Ligero**: dibuja en un lienzo de 270 líneas escalado sin suavizado, y se **pausa** cuando la
  ventana activa está maximizada o a pantalla completa.
- **Definición ajustable**: en **Configurar escritorio y fondo** puedes elegir 216, 270, 360 o 540
  líneas. Con más líneas, los pixeles son más finos y hay más edificios; consume algo más de CPU.
- **Más ajustes** en la misma ventana: cambiar de escenario solo (cada hora, cada día o según la
  estación), **otra ciudad** (cada número arma una distinta; la 0 es la original), reloj de **12
  horas**, **sin destellos** (sin relámpagos ni flash, para quien le molestan las luces intermitentes),
  apagar relojes voladores, jets, curiosidades o adornos de temporada, fluidez de la animación (12, 8 o
  6 cuadros por segundo) y cuándo pausar.

| Mañana | Mediodía | Atardecer | Lluvia |
|---|---|---|---|
| ![](docs/manana.png) | ![](docs/mediodia.png) | ![](docs/atardecer.png) | ![](docs/lluvia.png) |

## Instalación

**Desde Plasma (lo más fácil):** clic derecho en el escritorio → **Configurar escritorio y fondo** →
**Obtener nuevos complementos** → busca **Pixel City**. También está en la tienda:
[opendesktop.org/p/2381973](https://www.opendesktop.org/p/2381973/).

**En Windows:** con [Lively Wallpaper](https://www.rocksdanister.com/lively/), gratis. Instálalo
(`winget install rocksdanister.LivelyWallpaper`), descarga `pixel-city-lively-<versión>.zip` de las
[versiones](https://github.com/xaw624/pixel-city/releases/latest) y arrástralo a la ventana de
Lively. Ajustes, ratón y arranque con Windows en la
[guía de instalación](INSTALACION.md#windows-con-lively-wallpaper).

**Desde el código:**

Requiere KDE Plasma 6. Instrucciones paso a paso, actualización y solución de problemas en la
**[guía de instalación](INSTALACION.md)**. Versión corta:

```bash
git clone https://github.com/xaw624/pixel-city.git
cd pixel-city
./install.sh --activate
```

¿Usas un agente de código (Claude Code, Codex, Cursor…)? Pídele que siga [AGENTS.md](AGENTS.md).

Luego: clic derecho en el escritorio → **Configurar escritorio y fondo** → en "Tipo de fondo" elige
**Pixel City**.

Para actualizar después de cambiar el código:

```bash
kpackagetool6 -t Plasma/Wallpaper -u package
systemctl --user restart plasma-plasmashell.service
```

Para desinstalar:

```bash
kpackagetool6 -t Plasma/Wallpaper -r org.xaw.pixelcity
```

## Rendimiento

Medido en una laptop con i5-8300H a 1920×1080 (proceso `plasmashell` completo, incluidos los widgets):

| Situación | CPU | RAM |
|---|---|---|
| Fondo visible | ~9% de un núcleo | ~370 MB |
| Ventana activa maximizada (en pausa) | ~2–3% de un núcleo | ~370 MB |

## Cómo está hecho

- `package/contents/ui/scene.js`: todo el motor de la escena (generación de la ciudad, paleta según
  la hora, simulación y dibujo). Usa solo la API de Canvas 2D, así que funciona igual en QML y en el
  navegador.
- `package/contents/ui/main.qml`: el fondo de Plasma. Apila las capas (cielo, nubes, ciudad,
  ambiente a 4 fps, vida a 12 fps, primer plano) y las escala a pantalla completa.
- `preview.html`: vista previa en el navegador. Parámetros: `?scene=beach` (o `mountain`, `village`, `farm`, `cyber`), `&hour=18.5`, `&rain=0.8`, `&live=1`
  (animada), `&seed=7`, `&weather=` para fijar un escenario (`clear`, `rain`, `storm`, `snow`,
  `fog`, `rainbow`, `fireworks`).
- `lively/`: la versión para Lively Wallpaper (Windows). `lively/build.sh` (Linux) o
  `lively/build.ps1` (Windows) arma el zip en `dist/`.
- `catalog.html`: hoja con todos los estilos de edificio, de día y de noche.
- `anuncios.html`: fotogramas de los anuncios animados, los íconos y la transición entre anuncios.

![Estilos de edificio](docs/estilos.png)

## Licencia

[MIT](LICENSE).

La app de Android Yoli y sus colecciones ya no forman parte de este repositorio (desde el 2 de
diciembre de 2026) y no están bajo esta licencia.
