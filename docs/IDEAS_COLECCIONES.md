# Ideas de colecciones — Yoli

Banco de ideas para futuras colecciones descargables (`collections/`).

> Las ideas de abajo se escribieron para el formato viejo de capas PNG (`parallax-live`, `far`/`mid`/`near`,
> `particles`, Lanczos). Hoy toda colección va **en código** (`docs/COLECCIONES_EN_CODIGO.md`) y sigue
> «Qué se mueve y qué no»: toma de aquí solo el tema, la composición y las escenas.

---

## 1. Paisajes Románticos *(nueva idea)*

- **ID sugerido:** `paisajes_romanticos`
- **SKU sugerido:** `pack_paisajes_romanticos`
- **Títulos tentativos:**
  - ES: *Paisajes Románticos* (alt.: *Atardeceres Románticos*, *Rincones Románticos*)
  - EN: *Romantic Landscapes* (alt.: *Romantic Escapes*)
- **Subtítulo tentativo:**
  - ES: *Puentes iluminados, cerezos al atardecer y paseos bajo la luna*
  - EN: *Lantern-lit bridges, cherry blossoms at dusk & moonlit strolls*
- **Acceso:** Por definir (`paid` o campaña estacional con 1 escena `freeSample: true`, ideal para destacar en **San Valentín / 14 de febrero** y mantener evergreen todo el año).
- **Estilo visual:** Siluetas limpias y cálidas (consistente con el resto de colecciones), fuerte protagonismo de la hora dorada, reflejos en agua y luces cálidas nocturnas (`nightSrc`).

### Escenas propuestas (elegir 3)

1. **`puente_venecia` — Canal al Atardecer / *Moonlit Canal*** *(muestra gratuita sugerida)*
   - **Composición:**
     - `far`: Cúpulas y tejados históricos recortados contra el horizonte.
     - `mid` (+ `nightSrc`): Puente de piedra arqueado sobre un canal en calma, góndola / barca con pareja en silueta y faroles reflejados en el agua.
     - `near`: Balcón con barandal de hierro forjado y enredaderas / flores (`sway` suave).
   - **Cielo:** Tonos rosa coral y lavanda al alba/atardecer; azul profundo en la noche con luna llena reflejada.
   - **Partículas:** `fireflies` doradas cálidas (`#ffd98a`, `nightOnly: true`) o chispas suaves de luz sobre el canal.

2. **`cerezos_lago` — Paseo de Cerezos / *Blossom Pier***
   - **Composición:**
     - `far`: Colinas suaves y silueta de pabellón o glorieta a lo lejos.
     - `mid` (+ `nightSrc`): Muelle de madera o sendero junto a un lago con una banca y una pareja mirando el agua; farolillos cálidos encendiéndose al anochecer.
     - `near`: Ramas colgantes de cerezo en flor enmarcando las esquinas (`sway` ligero).
   - **Cielo:** Melocotón y rosa pastel al amanecer/atardecer; celeste claro de día; índigo suave de noche.
   - **Partículas:** `petals` rosados (`#ffb8d0`, `nightOnly: false`) cayendo con la brisa.

3. **`mirador_estrellas` — Mirador bajo las Estrellas / *Starlight Overlook***
   - **Composición:**
     - `far`: Valle amplio con luces diminutas de un pueblo lejano y montañas suaves.
     - `mid` (+ `nightSrc`): Colina con un árbol grande iluminado con series de foquitos cálidos (o glorieta/picnic con linterna y manta), pareja observando el cielo.
     - `near`: Pasto alto y flores silvestres en silueta (`sway` suave).
   - **Cielo:** Atardecer violeta-ámbar muy marcado y noche estrellada protagonista (`stars: true`, `moon: true`).
   - **Partículas:** `fireflies` ámbar (`#ffe28a`, `nightOnly: true`).

### Escenas alternativas (por si se quiere variar)
- **Café de París / Terraza iluminada:** Silueta de torre a lo lejos, mesa para dos con vela en `nightSrc`, guirnaldas de focos y hojas de otoño (`leaves`).
- **Playa a la luz de la luna:** Palmeras en `near` con `sway`, fogata pequeña en la arena (`nightSrc`) y reflejo lunar en el mar.
- **Globos al amanecer:** Valle estilo Capadocia con globos aerostáticos en `far`/`mid` encendiendo sus quemadores en `nightSrc`.
- **Cabaña en el bosque nevado:** Ventanas cálidas, chimenea y banco bajo un pino (excelente sinergia con clima real de nieve).

### Notas para cuando se implemente
- Aprovechar el generador determinista en `scripts/gen-collections.py` (o un script dedicado) a `2x` con reducción Lanczos a `1280×720`.
- Asegurar un `heroX` bien centrado en los elementos clave (pareja, puente, árbol o faroles) para que el recorte vertical en teléfonos (`9:20`) encuadre perfecto desde el primer vistazo.
- Verificar contraste con clima real (lluvia y neblina en el canal o bajo los cerezos se ven muy bien; cuidar que `nightSrc` resalte cálido bajo lluvia).

---

## 2. Maravillas del Mundo *(nueva idea)*

- **ID sugerido:** `maravillas_mundo`
- **Títulos tentativos:** ES: *Maravillas del Mundo* · EN: *Wonders of the World*
- **Idea:** Monumentos famosos a la hora dorada y de noche con su iluminación.
- **Escenas posibles:** Chichén Itzá (pirámide con la serpiente de luz al atardecer), Taj Mahal con su
  reflejo en el estanque, Gran Muralla serpenteando entre cerros con neblina, Machu Picchu entre nubes,
  Coliseo de noche, pirámides de Giza con caravana de camellos, Petra iluminada con velas.
- **Partículas:** polvo dorado en el desierto, neblina en montaña, luciérnagas de noche.

## 3. Océano *(nueva idea)*

- **ID sugerido:** `oceano`
- **Títulos tentativos:** ES: *Océano* (alt.: *Mar Profundo*) · EN: *Ocean* (alt.: *Deep Blue*)
- **Idea:** Escenas bajo el agua y en mar abierto; la noche con bioluminiscencia.
- **Escenas posibles:** arrecife de coral con peces de colores, mar abierto con ballena y rayos de luz
  desde la superficie, fondo abisal con medusas y peces linterna (`nightSrc` brillante), barco hundido con
  tesoro, faro en acantilado con olas.
- **Partículas:** burbujas subiendo, plancton brillante (`nightOnly`).

## 4. Deportes *(nueva idea)*

- **ID sugerido:** `deportes`
- **Títulos tentativos:** ES: *Deportes* (alt.: *Pasión Deportiva*) · EN: *Sports*
- **Idea:** Lugares deportivos genéricos (sin equipos, logos ni ligas reales) con su ambiente de día y bajo
  reflectores de noche.
- **Escenas posibles:** estadio de fútbol con la tribuna llena y reflectores, cancha de básquet urbana con
  rejas y grafiti, playa con surfistas en las olas, pista de esquí con telesilla, campo de béisbol al
  atardecer, skatepark.
- **Partículas:** confeti, nieve en la pista de esquí, brisa marina.

## 5. Conduciendo *(nueva idea)*

- **ID sugerido:** `conduciendo`
- **Títulos tentativos:** ES: *Conduciendo* (alt.: *De Viaje*, *Carretera*) · EN: *Driving* (alt.: *Road Trip*)
- **Idea:** Vista de carretera con el paisaje pasando en parallax; aprovecha bien el desplazamiento de capas.
- **Escenas posibles:** carretera del desierto con cactus y mesetas, costera con el mar a un lado, autopista
  de ciudad de noche con luces de autos (`nightSrc`), camino de montaña entre pinos, vista desde el
  parabrisas con el tablero y la lluvia en el vidrio.
- **Partículas:** lluvia en el parabrisas, polvo del camino, luciérnagas en la orilla.

## 6. Cuartos *(nueva idea)*

- **ID sugerido:** `cuartos`
- **Títulos tentativos:** ES: *Cuartos* (alt.: *Rincones de Casa*, *Interiores*) · EN: *Cozy Rooms*
- **Idea:** Interiores acogedores con una ventana al exterior (el cielo y el clima real se ven por ella) y
  lámparas que se encienden de noche (`nightSrc`). Buena sinergia con `lofi_nocturno`.
- **Escenas posibles:** oficina en un piso alto con la ciudad tras el ventanal, recámara con cama y
  plantas, sala con sofá, chimenea y librero, estudio de dibujo o de música, cocina con vapor de una taza.
- **Partículas:** polvo flotando en el rayo de sol, vapor, lluvia en la ventana.
