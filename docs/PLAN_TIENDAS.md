# Plan de lanzamiento en tiendas — Yoli (Tecnocuache)

**Marca elegida:** **Yoli** *(del náhuatl «vive / está vivo»)* — app de fondos animados vivos de **Tecnocuache**, pensada para crecer más allá del pixel art. Los 6 paisajes actuales entran como su primera colección (**Pixel City**).

**Prioridad #1:** Lanzar **Yoli** (`com.tecnocuache.yoli`) en **Google Play Store (Android)** entrando primero a **Prueba cerrada (testers)**, con modelo **gratis con anuncios + pago único para quitar anuncios**.
**Objetivo paralelo:** Mantener una arquitectura limpia y compartida para que Linux (KDE Store) y Windows (Lively / futura app nativa) sigan recibiendo los mismos escenarios y mejoras sin duplicar esfuerzo.

---

## 1. Arquitectura compartida (1 motor → 3 plataformas)

El motor `package/contents/ui/scene.js` ya corre idéntico en KDE Plasma, Lively Wallpaper y Android WebView porque solo usa Canvas 2D. Para escalar a más colecciones (pixel art hoy; otros estilos después) y publicar en tiendas sin duplicar trabajo, fijamos una frontera clara entre lo **compartido** y lo **específico de cada plataforma**:

- **Núcleo compartido (`scene.js` + catálogo/versión única):** toda la generación, paleta, clima y colecciones de escenarios.
  - **Android · Google Play (Prioridad 1):** **Yoli** (`com.tecnocuache.yoli`) — Gradle + `.aab` + AdMob + Google Play Billing IAP + i18n (ES/EN).
  - **Linux · KDE Store (Ya publicada):** paquete `Plasma/Wallpaper` (`org.xaw.pixelcity`, Pixel City).
  - **Windows · Lively / Microsoft Store:** `.zip` para Lively hoy; opción futura de app ligera **Yoli** con WebView2 en Microsoft Store.

### Reglas de estandarización
1. **Versionado único:** leer la versión desde una sola fuente (`package/metadata.json` hoy, o un `manifest.json` raíz) para que `versionName`, `versionCode`, KDE y Lively nunca se desincronicen.
2. **Contrato de escenarios y colecciones:** cada escenario nuevo define su colección (ej. `pixel`) y su punto focal horizontal (`heroX`) para verse bien tanto en monitor `16:9` como en teléfono vertical `9:20` (además del recorte personalizable en Android).
3. **Sin código de monetización en el núcleo:** anuncios, compras y consentimiento viven exclusivamente en `android/` (nunca en `scene.js`).
4. **Identidad de paquetes:**
   - **Android (Google Play):** **`com.tecnocuache.yoli`** *(definitivo; no se puede cambiar tras subir el primer `.aab` a Play Console)*.
   - **Títulos en Play Store:** `Yoli: Live Wallpapers` *(EN)* / `Yoli: Fondos Vivos` *(ES)*.
   - **Linux (KDE Store):** conservar `org.xaw.pixelcity` para no romper actualizaciones a quienes ya instalaron Pixel City desde `opendesktop.org/p/2381973`.

---

## 2. Plan para Google Play Store (Android)

### Fase 0 — Cerrar lo pendiente actual en `android/`
Antes de migrar a Gradle, consolidar los cambios recientes de UX (miniaturas 16:9, recorte vertical arrastrable, geocodificación inversa):
- [ ] Revisar y hacer commit de los cambios locales actuales en `android/`.
- [ ] Limpiar warnings y confirmar que el wallpaper + ajustes funcionan sin fallos en dispositivo físico.

### Fase 1 — Migrar `android/` de script manual (`build.sh`) a Gradle (`.aab`)
Actualmente `android/build.sh` compila con `aapt2`/`d8` sin dependencias externas y genera un `.apk`. Para Google Play con AdMob y Play Billing es indispensable pasar a **Gradle**:
- [ ] Instalar JDK completo (`openjdk-21-jdk`, ya que ahora solo está el JRE sin `javac`) y generar proyecto Gradle estándar (`settings.gradle.kts`, `app/build.gradle.kts`, `gradle/wrapper`).
- [ ] Configurar tarea Gradle que copie automáticamente `package/contents/ui/scene.js` a `assets/` durante el build (sin duplicar copias viejas en git).
- [ ] Configurar `applicationId` = **`com.tecnocuache.yoli`**, nombre visible **Yoli** y `targetSdk` exigido por Play Console (API 35/36).
- [ ] Configurar firma de lanzamiento leyendo el keystore de producción de Tecnocuache desde `/home/xaw/keystores/` (fuera del repositorio) mediante `local.properties` o variables de entorno.
- [ ] Verificar generación limpia de:
  - `./gradlew bundleRelease` → `.aab` firmado para **Google Play**.
  - `./gradlew assembleRelease` → `.apk` firmado para pruebas directas / GitHub.
- [ ] Habilitar R8 / ProGuard (`isMinifyEnabled = true`, `isShrinkResources = true`) con reglas `@Keep` explícitas para los `@JavascriptInterface` de `PixelCityWallpaperService` y `SettingsActivity` (crítico para que no se rompa el puente Java ↔ JS en release).

### Fase 2 — Internacionalización (ES + EN) e ícono de Yoli
Google Play tiene mucho más alcance si la app soporta **inglés por defecto + español**:
- [ ] Extraer todos los textos fijos de `SettingsActivity.java` y `WeatherClient.java` a `res/values/strings.xml` (inglés) y `res/values-es/strings.xml` (español).
- [ ] Presentar los 6 paisajes actuales bajo la colección **Pixel City** en la UI, dejando el diseño listo para añadir nuevas colecciones de otros estilos.
- [ ] Crear **ícono adaptativo** (`mipmap-anydpi-v26/ic_launcher.xml`) e ícono `512×512` para Play Console.
- [ ] Añadir sección discreta **«Acerca de · Tecnocuache»** en ajustes con versión, enlace a Política de Privacidad y botón **«Restaurar compra»**.

### Fase 3 — Monetización: Anuncios (AdMob) + Pago único «Quitar anuncios»

> **Regla crítica de políticas de Google Play para Live Wallpapers:**
> Los anuncios **SOLO** pueden mostrarse dentro de `SettingsActivity`. **Jamás** muestres anuncios sobre el fondo de pantalla activo (`WallpaperService`), en la pantalla de bloqueo ni al regresar al escritorio, ya que Google Play suspende apps por *Disruptive Ads / Interfering with device functionality*.

#### 3.1 Estrategia de anuncios (respetuosa con la UX)
- **Ubicación principal — Banner adaptable (Adaptive Banner):** anclado en la parte inferior de `SettingsActivity`, debajo del área desplazable (nunca tapando botones ni la vista previa viva).
- **Opcional — Intersticial muy controlado:** como máximo 1 vez cada cierto tiempo (p. ej. al pulsar «Poner como fondo» si pasaron > 10 min desde el último, nunca al abrir la app ni al tocar escenarios). *Recomendación inicial para pasar revisión y conseguir buenas reseñas de testers: empezar solo con el Banner adaptable, y valorar intersticial después si hace falta.*
- **Consentimiento UMP (User Messaging Platform):** integrar `com.google.android.ump:user-messaging-platform` para cumplir con GDPR/EEE/Reino Unido (requisito obligatorio de AdMob).
- **IDs de prueba en debug/testing:** usar los **Ad Unit IDs de prueba oficiales de Google** en compilaciones `debug` y configurar dispositivos de prueba en AdMob para tus testers (evita bloqueos por tráfico inválido).

#### 3.2 Pago único para quitar anuncios (Google Play Billing)
- **SDK:** `com.android.billingclient:billing` (v7+).
- **Producto en Play Console:** compra integrada **no consumible (one-time / managed product)**, p. ej. ID `remove_ads` (ej. $29–$49 MXN / $1.99–$2.99 USD).
- **Flujo robusto (`BillingManager.java`):**
  1. Al abrir `SettingsActivity`, consultar `queryPurchasesAsync(INAPP)` para restaurar automáticamente si el usuario ya compró en otro teléfono o reinstaló.
  2. Cachear el estado `ads_removed` en `SharedPreferences` (para que funcione sin internet al instante) y revalidarlo con Play Billing cuando haya red.
  3. **Confirmar la compra (`acknowledgePurchase`):** obligatorio; si no se confirma en 3 días, Google reembolsa automáticamente al usuario.
  4. **Botón claro en la app:** botón limpio en ajustes («Quitar anuncios · $XX» mostrando el precio real devuelto por Play Billing en la moneda local del usuario) + botón «Restaurar compra».
  5. Al completarse la compra: destruir y ocultar el `AdView` al instante sin reiniciar la app, y mostrar estado **«Sin anuncios · Gracias por apoyar a Tecnocuache»**.

### Fase 4 — Cumplimiento legal, privacidad y ficha de Play Store
- [ ] **Política de Privacidad pública:** publicar una página fija en `https://tecnocuache.com/yoli/privacidad` (en `/home/xaw/Proyectos/tenocuache`) explicando:
  - Uso opcional de ubicación aproximada (`ACCESS_COARSE_LOCATION`) únicamente para consultar el clima local en Open-Meteo (sin guardar historial ni enviarlo a servidores propios).
  - Uso de Google AdMob (ID de publicidad, datos de dispositivo para anuncios) y Google Play Billing (procesamiento de compras por Google).
  - Contacto oficial (`contacto@tecnocuache.com`).
- [ ] **Formulario de Seguridad de datos (Data Safety) en Play Console:** declarar ubicación aproximada (opcional, efímera), ID de dispositivo/publicidad (AdMob) y datos de compra (Play Billing).
- [ ] **Declaración de permisos y contenido:**
  - Clasificación de contenido (IARC — apto para todos).
  - Declarar que **contiene anuncios** y **compras integradas**.
  - Declarar el permiso `com.google.android.gms.permission.AD_ID` en Play Console.
- [ ] **Activos gráficos de la tienda:**
  - Ícono `512×512` PNG de **Yoli**.
  - Gráfico de funciones (*Feature Graphic*) `1024×500` PNG.
  - 6–8 capturas verticales de teléfono (`1080×2340` o `1080×1920`) mostrando los 6 escenarios, el clima real, el selector de recorte 16:9 y la pantalla de bloqueo.
  - Video promo opcional (usando el pipeline de `video/`).
- [ ] **Textos ASO (ES + EN):** título (`Yoli: Live Wallpapers` / `Yoli: Fondos Vivos`), descripción corta (80 caracteres) y descripción completa optimizada.

### Fase 5 — Prueba cerrada (Closed Testing) y salida a Producción
1. Crear la app **Yoli** en Play Console con **Play App Signing** activado y subir el primer `.aab` al track de **Prueba interna** (para validar tú mismo la compra con *License Testing* sin cobro real y verificar que no haya crashes).
2. Promover la build verificada a **Prueba cerrada (Closed Testing)**:
   - Agregar la lista de correos de tus testers (mínimo **12 testers** activos durante **14 días continuos** si es cuenta personal nueva).
   - Registrar correos en **License Testing** para probar la compra «Quitar anuncios» sin cargos reales.
   - Revisar el **Informe previo al lanzamiento (Pre-launch report)** y **Android Vitals** para detectar posibles fallos en `WebView`, `WallpaperService` o permisos en otros modelos de teléfono.
3. Aplicar feedback de testers, pulir detalles y solicitar acceso a **Producción**.

---

## 3. Hoja de ruta para las otras plataformas / tiendas

Mientras Android corre los 14 días de Prueba cerrada, puedes mantener sincronizadas las demás plataformas sin frenar el lanzamiento:

| Plataforma / Tienda | Estado actual | Siguiente paso recomendado | Modelo |
|---|---|---|---|
| **Android — Google Play** *(Prioridad 1)* | APK funcional, sin Gradle/IAP/Ads | Fases 1–5 de este plan (**Yoli**, `.aab`, AdMob, IAP `remove_ads`, testers) | Gratis con banner + pago único sin anuncios |
| **Linux — KDE Store** (`opendesktop.org/p/2381973`) | Publicada v1.4.0 | Publicar v1.5.0 con clima real y mantener escenarios sincronizados | Gratuita / Open Source (enlace opcional a **Yoli** en Android) |
| **Windows — Lively Wallpaper** | `.zip` en GitHub Releases | Actualizar con clima real (ya listo en `lively/`) y publicar v1.5.0 | Gratuita (canal de descubrimiento) |
| **Windows — Microsoft Store / Steam** *(Opcional futuro)* | Sin empaquetar aún | App nativa ligera **Yoli** con **WebView2** (envuelve `scene.js` + `web-host.js`, sin depender de Lively) + paquete MSIX | Gratuita o pago único pequeño una vez validada tracción en Android |
| **iOS (App Store)** | No viable como Live Wallpaper | Descartado como fondo animado en vivo por restricciones de Apple | N/A |

---

## 4. Decisiones pendientes antes de arrancar Fase 1

- **Confirmado:** Marca **Yoli**, `applicationId` **`com.tecnocuache.yoli`**, colección inicial **Pixel City**.
1. **Tipo de anuncios inicial:** ¿arrancamos solo con **banner adaptable abajo en Ajustes** (recomendado para no molestar a los testers) o también un **intersticial muy espaciado** al aplicar el fondo?
2. **Cuenta de AdMob:** ¿ya tienes cuenta/IDs de AdMob o arrancamos con los **IDs de prueba oficiales de Google** y luego sustituyes los reales antes de subir a testers?
3. **Keystore de producción:** ¿usamos un keystore existente en `/home/xaw/keystores/` o generamos uno nuevo exclusivo para **Yoli** (`yoli-upload.jks`)?
