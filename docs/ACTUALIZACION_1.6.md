# Yoli 1.6.0: la gran actualización

Documento vivo para lanzar la actualización. Se actualiza conforme avanza el trabajo.
Última revisión: 2026-12-02.

## 0. Para la siguiente sesión (dejado el 2026-12-02)

La 1.6.0 ya está generada (`dist/yoli-1.6.0.aab`, 12:29) y subida a Play Console. Lo de abajo
se hizo **después** y no va en ese `.aab`.

**Rama `android/navegacion-monedas` (sin commit, en el checkout principal):**

- Encabezado: píldora de monedas («🪙 N», punto rojo si el regalo está pendiente); sin píldora de
  Yoli Pro ni subtítulo; la versión pasó al pie de Ajustes.
- Regalo diario con racha semanal 1·1·2·2·3·3·5 (`CoinManager.DAILY_REWARDS`) y calendario que se
  abre solo una vez al día. El cofre del día 7 se abre con anuncio con recompensa (se da igual
  si no hay anuncio; directo con Pro o "Quitar anuncios"). Atajo de prueba solo en debug:
  `adb shell am start -n com.tecnocuache.yoli/.SettingsActivity --ei debug_streak 5`.
- Encuadre: se arrastra el marco dorado de la vista previa de Ajustes (ya no hay segunda imagen);
  textos «Qué parte se ve» / «Automático» / «Elegida por mí».
- Ajuste «Mover el fondo al cambiar de pantalla» (`Prefs.KEY_SCROLL`). En automático la cámara
  recorre ~80 % de una pantalla alrededor del motivo; en personalizado se mece alrededor del
  marco. Arreglado: con exactamente 2 pantallas de inicio el fondo no se movía (paso 1.0).
- Colecciones: banner delgado de Pro, filtros, cuadrícula de portadas y página por colección
  (Atrás vuelve al mismo punto). «🔒 3 🪙» en fondos bloqueados.
- Tableta: columnas según el ancho, destacado y portada con alto máximo, Ajustes centrado a 720 dp;
  las cuadrículas se rearman al girar.
- Probado en Waydroid (teléfono simulado con `wm size 480x1036` + `wm density 200`, y tableta).
  No probado: cerrar el anuncio del cofre antes de tiempo (los anuncios de prueba dan la
  recompensa enseguida) y el giro de pantalla en un teléfono real con encuadre personalizado
  (una vez se vio el lado equivocado tras cambiar el tamaño).

**Siguiente paso:** subir la versión a **1.6.1** en `package/metadata.json` (la comparten KDE,
Lively y Android; `versionCode` 10611), commit y PR de la rama, `./android/build.sh` y subir el
`.aab` a la misma pista de prueba. Notas de la versión: navegación nueva, regalo semanal con
cofre, encuadre arrastrando el marco y fondo que se mueve al cambiar de pantalla.

**Después (1.7.0, cuentas de Yoli):** ver sección 4. El esquema de pago se activa hasta
entonces (sección 2).

**Avance de la 1.7.0 (2026-12-02):** la 1.6.1 quedó en commit en `android/navegacion-monedas`
(sin push) y las cuentas van encima, en `android/cuentas-google`:

- Tarjeta «Cuenta de Yoli» en Ajustes → General: iniciar sesión con Google (Credential Manager,
  `GoogleSignIn.java`), cerrar sesión y borrar la cuenta (`DELETE /v1/yo`, con confirmación).
- `YoliAccount.java`: sesión en su propio archivo de preferencias (`cuenta`), migración una sola
  vez (`POST /v1/migracion`) y cola de cambios (anuncio, regalo diario, canje, favoritos) que se
  manda en orden; al vaciarse, el saldo de `GET /v1/respaldo` reemplaza al del teléfono. Las
  escenas se juntan, nunca se quitan. Se sincroniza en cada `onResume` (mínimo cada minuto).
- Al cerrar sesión las monedas del teléfono vuelven a 0 (se quedan en la cuenta); escenas y
  favoritos se quedan en el teléfono.
- Ajustes en la cuenta (`/v1/ajustes`): definición, fps, toque, clima real, sin destellos, reloj
  de 12 h, relojes voladores, jets, curiosidades, temporadas y mover el fondo
  (`Prefs.ACCOUNT_*_KEYS`; no van la ubicación ni el fondo elegido). Al iniciar sesión mandan
  los de la cuenta (la pantalla se rearma y se queda donde estaba); después cada cambio se sube.
- AdMob SSV: los anuncios que dan monedas llevan el ID público de la cuenta como `userId`
  (el del cofre no, porque no da moneda). En modo `ssv`, si la API responde `monedas_por_ssv`,
  la app vuelve a sincronizar a los 8 s.
- Probado en Waydroid (debug) contra la API de producción: inicio de sesión, migración de 11
  monedas, cofre por anuncio, cerrar sesión (0) y volver a entrar (regresa el saldo).
- `yoli-api`, PR #2 `monedas/racha-semanal` (desplegado en el VPS el 2026-12-02, commit
  `7b3bd87`; volver con `actualizar.sh d2fd358`; falta fusionar a `main`): `/v1/monedas/diario` con
  racha 1·1·2·2·3·3·5 (`MONEDAS_RACHA`), devuelve `indice` y `cantidad`; `GET /v1/monedas`
  trae `diario`. 38 pruebas pasan (`npm run test:podman`).
- PRs: #15 (1.6.1, a `main`) y #16 (cuentas, encima de #15).
- Falta: activar SSV cuando la app con `userId` ya esté publicada (AdMob → bloque de
  recompensa → URL `https://api.tecnocuache.com/v1/admob/ssv`; en el VPS
  `MONEDAS_MODO_ANUNCIO=ssv` y `ADMOB_BLOQUES_PERMITIDOS`; ver `yoli-api/docs/SSV.md`), marca de tester, Seguridad de datos y política de privacidad (correo y nombre), y subir la
  versión a 1.7.0.

## 1. Qué trae

### Ya publicado en el CDN (no necesita la app nueva)

- **Isla Prehistórica:** 5 especies nuevas de varios tamaños, crías, plantas jurásicas, vida
  acuática (cocodrilo gigante, espinosaurio, mosasaurio, tortuga, libélulas gigantes) y monstruos
  de noche.
- **Apariciones nocturnas:** La Llorona (México Mágico), barco fantasma (Lo-Fi), Dama Blanca y
  fuegos fatuos (Reino de Dragones), yeti (Era Glacial), hitodama y chōchin-obake (Horizontes Zen).
- **Construcciones asentadas en los cerros:** faro, catedral de la Posada y casitas del Valle del
  Templo.
- Pull request #5, fusionado. Publicado el 2026-12-01 (7 colecciones con `packVersion` nuevo).

### En la app 1.6.0 (sale con el nuevo `.aab`)

| Cambio | Rama / PR | Estado |
|---|---|---|
| Las colecciones descargadas se actualizan solas, sin perderse | `android/actualizar-colecciones` (#6) | PR abierto, probado en Waydroid (15/15) |
| Monedas Yoli: +1 por anuncio, +1 diaria, 3 = escena para siempre | `android/monedas-y-soporte` | Sin commit, probado en Waydroid (18/18) |
| Regalo de bienvenida: las escenas en uso o en favoritos quedan desbloqueadas | `android/monedas-y-soporte` | Igual |
| Calificar Yoli (ficha de Play + ventana de Google al tercer día de uso) | `android/monedas-y-soporte` | Igual |
| Reportar un error por correo a `dev@tecnocuache.com` (con versión, teléfono y fondo activo) | `android/monedas-y-soporte` | Igual |
| Versión 1.6.0 (`versionCode` 10601) | `package/metadata.json` | Igual |
| Actualización obligatoria y sugerida con Google Play (`UpdateManager`, `app.minVersionCode` del catálogo) | `android/reportes-a-dev` | Compila; prueba en Waydroid pendiente |
| (Sale en la siguiente versión, no en el `.aab` de la 1.6.0) Navegación: monedas siempre arriba (sin píldora Pro), calendario semanal del regalo, encuadre arrastrando el marco de la vista previa, ajuste "Mover el fondo al cambiar de pantalla" y Colecciones en cuadrícula con página por colección | `android/navegacion-monedas` | Sin commit, probado en Waydroid |

La rama de monedas está encima de la del #6: conviene fusionar #6 primero.

### Cómo funcionan las monedas

- Ver un anuncio con recompensa da **1 moneda** (siempre un anuncio a la vez, nunca tandas).
  Desde una escena bloqueada, el mismo anuncio además da la prueba de 24 h, como antes.
- **Regalo diario con racha semanal** (`CoinManager.DAILY_REWARDS`): días seguidos dan
  1 · 1 · 2 · 2 · 3 · 3 · 5 (el día 7 es el cofre; 17 monedas por semana). Si se salta un día,
  vuelve al día 1; después del 7 empieza otra semana. El cofre del día 7 se abre viendo un
  anuncio con recompensa (si no hay anuncio disponible se da igual; con Pro o "Quitar anuncios" se
  da directo; si se cierra el anuncio antes de tiempo no se da y se puede reintentar). El
  calendario se abre solo la primera vez del día y se cobra con un botón; la píldora de monedas del encabezado lo vuelve a abrir y lleva
  un punto rojo mientras el regalo está pendiente. Si la fecha del teléfono va hacia atrás, no
  se paga. Para probar en la versión debug:
  `adb shell am start -n com.tecnocuache.yoli/.SettingsActivity --ei debug_streak 5` finge que
  ayer se cobró el día 6 (hoy toca el cofre).
- **3 monedas** desbloquean una escena **para siempre**.
- Siguen la compra de la colección y Yoli Pro.
- El saldo vive en el teléfono (`CoinManager`). Cuando exista la cuenta de Yoli se respalda en el
  servidor (sección 4).

### Cómo obligar a actualizar

- La app (desde la 1.6.0) lee `app.minVersionCode` del catálogo. Se edita en
  `collections/app.json` y se publica con `scripts/deploy-r2.py`; empieza en `0` (no obliga).
- Si el `versionCode` instalado es menor que `minVersionCode` **y** Google Play confirma que hay
  una versión nueva, se abre la pantalla de actualización de Google y la app no se puede usar
  hasta actualizar. Si la persona la cierra, queda un aviso fijo con "Actualizar" o "Salir".
- Si hay versión nueva pero no es obligatoria, se ofrece bajarla en segundo plano (como mucho una
  vez al día) y al terminar se pide reiniciar.
- Si Play no confirma versión nueva (retraso de Play, instalación fuera de Play), no bloquea.
- Límites: las versiones anteriores a la 1.6.0 no tienen este código; el fondo de pantalla no se
  bloquea. Orden sugerido: publicar 1.6.0 → `minVersionCode: 10601` → colecciones a "paid".

## 2. Decisión pendiente: activar "1 escena gratis + monedas"

**Decidido (2026-12-02):** se activa **después** de la 1.7.0 con cuentas de Yoli. Los testers
tendrán todo gratis reconociéndolos por su correo de Google (marca de tester en la API), sin
códigos promocionales. Hasta entonces todo sigue en `"access": "free"`.

Hoy las 9 colecciones dicen `"access": "free"` en su `pack.json`, así que todo está abierto y las
monedas no tienen qué desbloquear. Para activar el modelo:

1. Esperar a que la mayoría tenga la 1.6.0 (ver "Estadísticas → Versiones" en Play Console) y
   subir `minVersionCode` a `10601` en `collections/app.json` para obligar a actualizar al resto.
   Las versiones viejas también leen el catálogo: con la colección de pago verían la prueba de
   24 h por anuncio y la compra, pero no las monedas.
2. Cambiar `"access": "free"` → `"paid"` en los `pack.json` (cada colección ya marca 1 escena con
   `"freeSample": true`), subir `packVersion` y publicar el CDN.
3. El regalo de bienvenida corre la primera vez que se abre la 1.6.0: quien ya usaba o tenía en
   favoritos una escena la conserva. Lo que elija entre que instala la 1.6.0 y el cambio a "paid"
   no queda cubierto.

## 3. Lista para publicar el `.aab`

| # | Paso | Quién |
|---|---|---|
| 1 | Revisar y fusionar el PR #6 | Tú |
| 2 | Commit y PR de `android/monedas-y-soporte`; revisarlo y fusionarlo | Yo / tú |
| 3 | ~~Crear la unidad de anuncio con recompensa en AdMob~~ Hecho: "Yoli Monedas" (`ca-app-pub-6408811601204377/4892575771`), ya en `android/admob.properties` (2026-12-01) | Yo, con tu sesión |
| 4 | ~~Confirmar que Cloudflare reenvía `contacto@tecnocuache.com`~~ Hecho: el reenvío de `contacto@` y `dev@` está activo (confirmado el 2026-12-01) | Tú |
| 5 | ~~Generar el `.aab` firmado: `./android/build.sh` → `dist/yoli-1.6.0.aab`~~ Hecho (2026-12-02 12:29) y subido a Play Console | Yo |
| 6 | Subirlo a **prueba interna** en Play Console, instalarlo en tu teléfono y probar: monedas, anuncio real, desbloqueo, calificar, reportar | Tú (yo te guío) |
| 7 | Notas de la versión (sección 5) | Yo las escribo, tú las pegas |
| 8 | Seguridad de datos: sin cambios (ver sección 6) | Revisar juntos |
| 9 | Producción: tu cuenta es personal y Google pide una prueba cerrada con **12 verificadores durante 14 días** (hoy hay 9). Subir la 1.6.0 a la prueba cerrada **Alpha**, conseguir 3 verificadores más y luego solicitar acceso a producción | Tú |
| 10 | Pasar colecciones a "paid" (sección 2): después de la 1.7.0 con cuentas y la marca de tester | Yo, cuando lo digas |

## 4. Siguiente fase: cuenta de Yoli con tu servidor MySQL

No hace falta Firebase. Propuesta:

```
App Yoli ──HTTPS──▶ Cloudflare (api.tecnocuache.com)
                    └─ túnel ─▶ VPS: API pequeña (127.0.0.1) ─▶ MySQL
```

- **Inicio de sesión:** "Iniciar sesión con Google" con Credential Manager en Android. La app
  manda el token de Google a la API, que lo verifica con las llaves públicas de Google y entrega
  su propia sesión. No se guardan contraseñas.
- **Qué se respalda:** monedas, escenas canjeadas, favoritos y ajustes.
- **Monedas a prueba de trampas:** AdMob puede avisarle directamente al servidor cada vez que
  alguien termina un anuncio (verificación del lado del servidor, SSV). Con eso el saldo lo lleva
  el servidor y no se puede inventar en el teléfono.
- **Calificaciones por fondo** (1 a 5 estrellas, una por cuenta y escena).
- **Comentarios** con reporte, ocultado automático tras varios reportes y bloqueo de usuarios
  (Google Play lo exige para contenido de usuarios).
- **Perfiles de creadores:** por ahora solo Tecnocuache publica colecciones (son código; subir
  código ajeno es un riesgo). La API ya tendría `creadores` para mostrar el perfil y sus
  colecciones; más adelante se verá cómo revisar y filtrar envíos de otros.

### Decisiones de la API (2026-12-02)

Revisión del VPS (solo lectura): `/home/ubuntu/yoli-api-revision.md` en el VPS de OVH.

- **Lenguaje:** Node 22 + Fastify (ya instalado), servicio systemd `yoli-api` en `127.0.0.1:8090`
  con tope de 300 MB; base `yoli` con usuario `yoli_api@localhost`.
- **Código:** repo privado aparte `xaw624/yoli-api`, clonado en `/srv/yoli-api` con llave de
  solo lectura.
- **Monedas del teléfono:** se aceptan una sola vez al iniciar sesión, con tope de **30**
  (movimiento `migracion`); las escenas ya desbloqueadas se conservan.
- **Comentarios:** se aprueban antes de publicarse; uno publicado con 3 reportes se oculta solo.
- **Respaldos:** diario local (14 días) y copia en Cloudflare R2.
- **Obligatorio por Google Play:** borrar la cuenta desde la app y desde una página web.
- **Cloudflare:** ruta `api.tecnocuache.com` en el túnel de Tecnocuache y regla para que la
  protección contra bots no desafíe a la app (hecho, ver "Instalada en el VPS").
- **Fuera de Yoli:** el MySQL de Promocash escucha en `0.0.0.0:3306` con cuentas abiertas a
  cualquier host; lo protege ufw (solo Tailscale). Conviene revisarlo con Promocash.

### Google Cloud: inicio de sesión con Google (creado el 2026-12-02)

- Proyecto **Yoli** (`yoli-tecnocuache`, número 1009137526260), sin facturación, cuenta tecnocuache.
- Pantalla de consentimiento: "Yoli: Fondos Vivos", soporte y contacto `dev@tecnocuache.com`,
  público **externo** en modo **prueba** (solo entran las cuentas de prueba que se agreguen).
- Clientes OAuth (los IDs de cliente son públicos; el secreto del cliente web no va aquí):

| Cliente | Tipo | Para qué | ID |
|---|---|---|---|
| Yoli API | Web | `serverClientId` en la app; la API valida que el token venga para este ID | `1009137526260-62sup2pulk5lqpuf518vh5em3p7hn3pq.apps.googleusercontent.com` |
| Yoli (subida) | Android, SHA-1 `B7:13:AD:AD:7A:2E:E2:16:29:3B:7A:C2:3D:CE:3F:FB:5D:7D:F7:AA` | `.apk` firmados con tu llave | `1009137526260-f5gaghi1i70fgtp509kaq5m5q43i1rfg.apps.googleusercontent.com` |
| Yoli (depuración) | Android, SHA-1 `6F:29:26:49:7C:85:11:42:B9:ED:19:AD:A9:85:1F:D4:1A:E5:09:8A` | pruebas en Waydroid | `1009137526260-j3c3j1ge5cq8ug4cmb2019g89j75qc0a.apps.googleusercontent.com` |
| Yoli (Play) | Android, SHA-1 de la firma de Google Play | instalaciones desde la tienda | **Pendiente:** falta la SHA-1 ("Clave clásica" en Play Console → Firma de apps) |

- Información de la marca: página principal `https://tecnocuache.com`, política de privacidad
  `https://tecnocuache.com/yoli/privacidad` y dominio autorizado `tecnocuache.com` (guardado).
- Pendiente: agregar cuentas de prueba mientras esté en modo prueba, y al lanzar la cuenta,
  publicar la app (con solo `openid`, `email` y `profile` no requiere verificación de Google,
  salvo que se suba logotipo).

Tablas iniciales: `usuarios`, `sesiones`, `monedas_movimientos`, `desbloqueos`, `favoritos`,
`ajustes`, `calificaciones`, `comentarios`, `reportes_comentarios`, `creadores`.

### Instalada en el VPS (2026-12-02)

Se siguió `docs/INSTALAR_EN_VPS.md` del repo `xaw624/yoli-api` (pasos 0 a 7). Comprobado desde
fuera: `https://api.tecnocuache.com/salud` da `{"ok":true}`, `/v1/creadores` responde y
`/borrar-cuenta` abre, sin desafío de Cloudflare.

- **Acceso al VPS:** `ssh ubuntu@100.80.192.81` (IP de Tailscale; el nombre corto no resuelve en
  la laptop). Pide contraseña.
- **Servicio:** `yoli-api` activo en `127.0.0.1:8090`, código en `/srv/yoli-api` (llave de
  despliegue "VPS OVH (solo lectura)" en GitHub). Actualizar: `/srv/yoli-api/deploy/actualizar.sh`.
- **Base:** `yoli`, usuario `yoli_api@localhost` con permisos solo sobre ella; migración
  `001_inicial.sql` aplicada.
- **Secretos** en `/etc/yoli-api`: `yoli-api.env` (contraseña de la base y `ADMIN_TOKEN`,
  root:yoli_api 640), `rclone.conf` (root:yoli_api 640) y `r2.env` (claves de R2, solo root).
- **Respaldo:** `yoli-respaldo.timer` a las 04:20; local en `/var/backups/yoli` (14 días) y copia
  en R2 `yoli-respaldos/mysql` (30 días). Probado. rclone 1.60 (el de Ubuntu) daba
  `501 NotImplemented`: después de subir pide el objeto con `?versionId=` y R2 no tiene versiones.
  Se arregló con `no_head = true` en `rclone.conf`; ya sube al primer intento.
- **Cloudflare:**
  - Ruta `api.tecnocuache.com` → `http://localhost:8090` en el túnel **tecnocuache-vps** (ya
    existía).
  - Regla personalizada "API Yoli sin desafios" (Omitir comprobación de integridad del navegador
    y nivel de seguridad para ese host). Bot Fight Mode está apagado.
  - Bucket privado `yoli-respaldos` y token de R2 "Yoli respaldos VPS" (lectura y escritura de
    objetos solo en ese bucket).
  - Hay otro token, "R2 Account Token" (30 nov), con permisos de administrador sobre todos los
    buckets; revocarlo si no se usa.
- **Pendiente:** llenar `GOOGLE_AZP_PERMITIDOS` cuando exista el cliente de Play, y pasar
  `MONEDAS_MODO_ANUNCIO` a `ssv` cuando AdMob avise al servidor.

## 5. Notas de la versión (borrador, máximo 500 caracteres)

### 1.7.0 (incluye la navegación que iba a ser la 1.6.1)

**Español**

> ¡Cuenta de Yoli! Inicia sesión con Google en Ajustes para respaldar tus monedas, fondos,
> favoritos y ajustes, y recuperarlos en otro teléfono. Regalo diario con racha: entra días
> seguidos, gana más y abre el cofre del día 7. Nuevo diseño: tus monedas siempre arriba,
> colecciones en cuadrícula, elige qué parte del fondo se ve arrastrando el marco y haz que el
> fondo se mueva al cambiar de pantalla. Mejor en tabletas.

**English**

> Yoli account! Sign in with Google in Settings to back up your coins, wallpapers, favorites and
> settings, and get them back on another phone. Daily gift streak: come back each day, earn more
> and open the day-7 chest. New design: coins always on top, collections in a grid, drag the
> frame to choose which part of the wallpaper shows, and let it scroll with your home screens.
> Better on tablets.

### 1.6.0

**Español**

> ¡Monedas Yoli! Gana monedas viendo un anuncio o con tu regalo diario y desbloquea fondos para
> siempre. Las colecciones descargadas ahora se actualizan solas. Nuevo: dinosaurios, plantas y
> criaturas del agua en Isla Prehistórica, y apariciones de noche: La Llorona, un barco fantasma,
> un yeti y más. Califica Yoli o repórtanos un error desde Ajustes.

**English**

> Yoli Coins! Earn coins by watching an ad or with your daily gift and unlock wallpapers forever.
> Downloaded collections now update on their own. New dinosaurs, plants and sea creatures in
> Prehistoric Island, plus night-time apparitions: a ghost ship, a yeti and more. Rate Yoli or
> report a bug from Settings.

## 6. Seguridad de datos (Play Console)

- Monedas y desbloqueos: se guardan solo en el teléfono. No se recopila nada nuevo.
- Reporte de error: lo manda la persona desde su propia app de correo; la app no lo envía ni lo
  guarda.
- Calificación dentro de la app: la maneja Google Play; Yoli no recibe nada.
- **Desde la 1.7.0 (cuenta de Yoli)** hay que actualizar la ficha antes de subir el `.aab`
  (política nueva: xaw624/tecnocuache#1, publicarla primero):
  - ¿Recopila datos? Sí. ¿Cifrados en tránsito? Sí (HTTPS). ¿Se pueden borrar? Sí: desde la app
    y en `https://api.tecnocuache.com/borrar-cuenta` (URL para eliminar la cuenta).
  - Información personal → **Nombre** y **Dirección de correo**: recopilados, no compartidos,
    opcionales (solo con cuenta); fines: *Administración de la cuenta* y *Funcionalidad de la
    app*.
  - Información personal → **ID de usuario** (identificador de Google y el ID público de Yoli):
    recopilado, opcional; fines: *Administración de la cuenta*, *Prevención de fraudes*.
  - Actividad en la app → **Otras acciones del usuario** (monedas, canjes, favoritos, ajustes):
    recopilado, opcional; fin: *Funcionalidad de la app*. Calificaciones y comentarios cuando
    la app los muestre (contenido generado por el usuario).
  - Información y rendimiento de la app / dispositivo: el modelo del teléfono de cada sesión
    (*Funcionalidad de la app*).
  - Se mantienen las respuestas de la 1.6.0 (ubicación aproximada opcional, ID de publicidad
    de AdMob, compras con Google Play).

## 7. Lo que necesito de ti (en el navegador integrado)

En el panel del navegador de esta app puedes iniciar sesión tú mismo en cada consola. Yo no
escribo contraseñas ni códigos; antes de crear o cambiar algo en tus cuentas te digo exactamente
qué voy a hacer y espero tu sí.

| Consola | Para qué | Qué haces tú | Qué puedo hacer yo después |
|---|---|---|---|
| **AdMob** (`admob.google.com`) | Anuncio con recompensa real | Iniciar sesión | Crear la unidad "Yoli – recompensa" con tu OK y copiar el ID a `admob.properties` |
| **Play Console** (`play.google.com/console`) | Publicar 1.6.0 | Iniciar sesión; subir el `.aab` si prefieres hacerlo tú | Preparar la versión de prueba interna, pegar notas, revisar productos y Seguridad de datos; tú confirmas cada envío |
| ~~**Cloudflare** (`dash.cloudflare.com`), fase 2~~ | Hecho el 2026-12-02: ruta del túnel, regla sin desafíos y bucket de R2 | — | — |
| **Google Cloud Console** (`console.cloud.google.com`), fase 2 | Inicio de sesión con Google | Iniciar sesión | Crear el proyecto, la pantalla de consentimiento y los clientes OAuth (Android con paquete + SHA-1, y Web) con tu OK |
| **Play Console → Integridad de la app**, fase 2 | Huella SHA-1 de la firma de Google Play | (la misma sesión de Play Console) | Copiar la SHA-1 para el cliente OAuth |

Además, sin navegador:

- ~~**MySQL:** ¿en qué servidor corre?~~ Resuelto: VPS de OVH, API en Node; base `yoli` creada
  el 2026-12-02 sin tocar lo de Promocash.
- **Correo de soporte:** los reportes de error llegan a `dev@tecnocuache.com` (decidido el 2026-12-01);
  `contacto@tecnocuache.com` queda para lo comercial.
