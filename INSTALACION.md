# Guía de instalación

Pixel City es un fondo de pantalla para **KDE Plasma 6**. No necesita compilar nada ni instalar
dependencias extra: es un paquete de QML y JavaScript que Plasma carga directamente.

**¿Usas Windows?** Salta a [Windows (con Lively Wallpaper)](#windows-con-lively-wallpaper).

## 1. Requisitos

- KDE Plasma **6.0 o superior** (Wayland o X11).
- La herramienta `kpackagetool6`, que viene con Plasma 6.

Para comprobar tu versión de Plasma:

```bash
plasmashell --version
```

Debe decir `plasmashell 6.x.x`. Si dice 5.x, este fondo no funcionará.

## Opción rápida: desde la tienda

1. Clic derecho en el escritorio → **Configurar escritorio y fondo**.
2. Pulsa **Obtener nuevos complementos** y busca **Pixel City**.
3. Pulsa **Instalar**, elige **Pixel City** en "Tipo de fondo" y **Aplicar**.

Página en la tienda: https://www.opendesktop.org/p/2381973/

Si prefieres instalarlo desde el código, sigue los pasos de abajo.

## 2. Descargar

**Opción A: con git**

```bash
git clone https://github.com/xaw624/pixel-city.git
cd pixel-city
```

**Opción B: sin git**

1. En la página del repositorio, pulsa **Code → Download ZIP**.
2. Descomprime el archivo.
3. Abre una terminal dentro de la carpeta `pixel-city-main`.

## 3. Instalar

La forma rápida, que instala y además lo pone como fondo:

```bash
./install.sh --activate
```

Si prefieres hacerlo a mano, desde la carpeta del proyecto:

```bash
kpackagetool6 -t Plasma/Wallpaper -i package
```

Debe responder algo como `.../wallpapers/org.xaw.pixelcity/ instalado con éxito`. El fondo queda
instalado solo para tu usuario, en `~/.local/share/plasma/wallpapers/org.xaw.pixelcity/`.

## 4. Activarlo

1. Clic derecho en el escritorio → **Configurar escritorio y fondo**.
2. En **Tipo de fondo**, elige **Pixel City**.
3. Pulsa **Aplicar**.

Tu fondo anterior no se borra: para volver, elige otra vez su tipo de fondo en la misma ventana.

## 5. Actualizar

Si descargaste una versión nueva (con `git pull` o un ZIP nuevo):

```bash
kpackagetool6 -t Plasma/Wallpaper -u package
systemctl --user restart plasma-plasmashell.service
```

El segundo comando reinicia el escritorio para que cargue el código nuevo; la barra de tareas
parpadea un par de segundos y tus ventanas no se cierran.

## 6. Desinstalar

Primero cambia a otro tipo de fondo (paso 4) y luego:

```bash
kpackagetool6 -t Plasma/Wallpaper -r org.xaw.pixelcity
```

## Windows (con Lively Wallpaper)

Plasma no existe en Windows, pero la escena es una página web y se puede poner de fondo con
[Lively Wallpaper](https://www.rocksdanister.com/lively/), que es gratis y de código abierto. Se ve
y se comporta igual que en Plasma: hora real, clima, escenarios y clics. Lo único que no hay son
los atajos de teclado ni el comando `pixelcity`.

### 1. Instalar Lively Wallpaper

Desde su página, la Microsoft Store o, en PowerShell:

```powershell
winget install rocksdanister.LivelyWallpaper
```

### 2. Descargar Pixel City

Descarga `pixel-city-lively-<versión>.zip` de la
[página de versiones](https://github.com/xaw624/pixel-city/releases/latest). No lo descomprimas:
Lively usa el zip tal cual.

Si prefieres armarlo desde el código, mira [Armar el zip desde el código](#armar-el-zip-desde-el-código).

### 3. Agregarlo y ponerlo de fondo

1. Abre Lively y arrastra el zip a su ventana (o pulsa **+** y elige el archivo).
2. **Pixel City** aparece en la biblioteca, con su miniatura de noche.
3. Haz clic en él para ponerlo de fondo. Con varias pantallas, Lively te deja elegir en cuál va o
   ponerlo en todas.

### 4. Ajustes

Clic derecho en Pixel City dentro de la biblioteca → **Personalizar**. Son los mismos ajustes que en
Plasma:

| Ajuste | Qué hace |
|---|---|
| Escenario | Ciudad, playa, montaña, pueblo nevado, campo o calle ciberpunk. |
| Cambiar de escenario | Fijo, cada hora, cada día o según la estación del año. |
| Ciudad n.º | Cada número arma otra ciudad (y otra playa, montaña…). La 0 es la original. |
| Definición | 216, 270, 360 o 540 líneas: más líneas, más detalle y algo más de CPU. |
| Clima real | Lluvia, nieve, nubes y neblina según el clima de tu ubicación ([Open-Meteo](https://open-meteo.com/), cada 15 minutos). Deja la ubicación vacía para detectarla sola, o escribe una ciudad o coordenadas. |
| Relojes voladores, jets, curiosidades, adornos de temporada | Se pueden apagar por separado. |
| Reloj de 12 horas | En vez de 24 horas. |
| Sin destellos | Sin relámpagos ni flash, para quien le molestan las luces intermitentes. |
| Animación | 12, 8 o 6 cuadros por segundo; con menos gasta menos batería. |
| Reaccionar al ratón | Clics al gato, las palomas, la gente, el agua, el ovni o el cielo. |

### 5. Ratón

Lively no le pasa el ratón al fondo si no se lo pides: en su configuración, sección del fondo de
pantalla, cambia la **entrada del fondo** a **Ratón**. Además, el ajuste **Reaccionar al ratón** de
Pixel City debe estar encendido (lo está por omisión). Funciona con el escritorio a la vista
(**Win + D**).

### 6. Arranque y pausa

- Para que el fondo vuelva al prender la PC, activa en la configuración general de Lively que
  **inicie con Windows**.
- Lively pausa el fondo por su cuenta cuando hay una ventana maximizada, un juego a pantalla
  completa o la laptop está con batería. Se ajusta en su configuración, sección **Rendimiento**. En
  pausa, Pixel City deja de dibujar y casi no gasta CPU.

### 7. Actualizar y quitar

- **Versión nueva**: en la biblioteca de Lively, clic derecho en Pixel City → eliminar, y arrastra
  el zip nuevo. Los ajustes vuelven a los de omisión.
- **Volver a tu fondo de Windows**: en el ícono de Lively junto al reloj, cierra los fondos (o
  desinstala Lively).

Los nombres de los menús de Lively pueden variar un poco según su versión.

### Armar el zip desde el código

**En Windows**, desde la carpeta del proyecto (PowerShell; no necesita nada más):

```powershell
powershell -ExecutionPolicy Bypass -File lively\build.ps1
```

**En Linux**: `lively/build.sh` (necesita `zip` e ImageMagick).

Los dos dejan `dist/pixel-city-lively-<versión>.zip` listo para arrastrar a Lively.

## Solución de problemas

**No aparece "Pixel City" en la lista de fondos.**
Reinicia el escritorio y vuelve a abrir la configuración:

```bash
systemctl --user restart plasma-plasmashell.service
```

**El fondo sale negro, vacío o en una esquina.**
Revisa los mensajes de Plasma y abre un *issue* con lo que aparezca:

```bash
journalctl --user -u plasma-plasmashell --since "-5min" | grep -i pixelcity
```

**El fondo no se mueve.**
Es la pausa automática: se detiene cuando la ventana activa está maximizada o a pantalla completa.
Minimiza esa ventana, usa **Meta + D** o haz clic en el escritorio y la animación continúa. En
Windows pasa lo mismo con la pausa de Lively: usa **Win + D**.

**En Windows, los clics no hacen nada.**
Lively no le pasa el ratón al fondo por omisión: cambia la entrada del fondo a **Ratón** en su
configuración (ver [Ratón](#5-ratón)).

**En Windows, Lively no acepta el zip.**
Arrastra el `.zip` sin descomprimir. Si lo armaste tú, revisa que `lively/build.ps1` (o
`lively/build.sh`) haya terminado sin errores.

**Quiero verlo sin instalarlo.**
Abre `preview.html` en el navegador (en Linux o en Windows). Agrega `?live=1` para verlo animado, o por ejemplo
`?hour=22&live=1` para ver la noche o `?rain=0.8&live=1` para ver la lluvia.
