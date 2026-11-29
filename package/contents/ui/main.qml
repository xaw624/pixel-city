import QtQuick
import org.kde.plasma.plasmoid
import org.kde.taskmanager as TaskManager
import "scene.js" as Scene

// Fondo pixel art generado por código. Las capas se dibujan en un lienzo de baja resolución
// (unos 270 pixeles de alto) y se escalan sin suavizado para que cada pixel quede nítido.
WallpaperItem {
    id: root

    // Alto del dibujo en pixeles de arte (ajuste "Definición"); con 270 en 1080p cada uno ocupa
    // 4×4 pixeles reales.
    readonly property int lh: Math.max(180, Math.min(720, configuration.Lines || 270))
    readonly property int lw: height > 0 ? Math.ceil(width / height * lh) : 0
    // Fluidez (ajuste "Animación"): 12, 8 o 6 cuadros por segundo para la gente y las aves.
    readonly property int fps: [6, 8, 12].indexOf(configuration.Fps) >= 0 ? configuration.Fps : 12
    // Paisaje: el elegido ("city", "beach", "mountain", "village", "farm" o "cyber") o, si el ajuste
    // "Cambiar de escenario" no es "off", el que toque por hora, día o estación (ver Scene.sceneFor).
    readonly property string rotateMode: configuration.Rotate || "off"
    property string autoScene: ""
    readonly property string sceneName: rotateMode === "off" ? (configuration.Scene || "city") : (autoScene || "city")
    function updateAutoScene() { autoScene = Scene.sceneFor(rotateMode, configuration.Scene || "city", new Date()) }
    onRotateModeChanged: updateAutoScene()
    // Ciudad (ajuste "Ciudad n.º"): 0 es la original; cada número genera otra.
    readonly property int citySeed: 20251115 + Math.max(0, configuration.City || 0)
    onCitySeedChanged: rebuildTimer.restart()
    // Ajustes que no regeneran la escena: destellos, reloj de 12 horas y qué grupos se muestran.
    readonly property var options: ({
        noFlash: !!configuration.NoFlash,
        clock12: !!configuration.Clock12,
        flyers: configuration.Flyers !== false,
        jets: configuration.Jets !== false,
        oddities: configuration.Oddities !== false,
        seasons: configuration.Seasons !== false
    })
    onOptionsChanged: if (world) Scene.setOptions(world, options)
    // Cuándo pausar: "active" (la ventana activa maximizada), "any" (cualquier ventana) o "never".
    readonly property string pauseMode: configuration.Pause || "active"
    onPauseModeChanged: updateCovered()
    readonly property bool mouseOn: configuration.Mouse !== false
    // Clima real según la ubicación del dispositivo (opcional; desactivado por omisión).
    readonly property bool realWeatherOn: !!configuration.RealWeather
    readonly property string weatherLocation: (configuration.Location || "").trim()
    property var realWeatherData: null
    property var cachedCoords: null
    property real lastWeatherFetch: 0
    property int weatherReqId: 0
    property var geoSource: null
    property var activeXhr: null
    onRealWeatherOnChanged: {
        if (realWeatherOn) {
            fetchWeather(true)
        } else {
            weatherReqId++
            stopWeatherRequests()
            realWeatherData = null
            cachedCoords = null
            if (world) {
                Scene.clearRealWeather(world)
                repaintStatic()
            }
        }
    }
    onWeatherLocationChanged: {
        if (realWeatherOn) locationDebounce.restart()
    }
    // Órdenes de los atajos de teclado: el comando pixelcity escribe "nombre marca" en la clave
    // Command por D-Bus (setWallpaper) y aquí se ejecuta cada vez que cambia.
    readonly property string order: configuration.Command || ""
    onOrderChanged: if (world && order) Scene.command(world, order.split(" ")[0])

    // Pausa la animación cuando una ventana maximizada o a pantalla completa tapa el escritorio.
    property bool covered: false
    readonly property bool animating: world !== null && !covered

    property var world: null
    property var pal: null
    property int cloudOff: 0
    property real lastStep: 0

    function now() { return Date.now() / 1000 }
    function hourNow() {
        var d = new Date()
        return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
    }

    function rebuild() {
        if (lw < 32 || lh < 32)
            return
        world = Scene.create(lw, lh, root.citySeed, { scene: root.sceneName })
        Scene.setOptions(world, root.options)
        if (root.realWeatherOn && root.realWeatherData)
            Scene.applyRealWeather(world, root.realWeatherData, true)
        pal = Scene.palette(world, hourNow())
        Scene.warmup(world, pal.hour, pal)
        lastStep = now()
        repaintStatic()
    }

    function repaintStatic() {
        if (!world)
            return
        pal = Scene.palette(world, hourNow())
        sky.requestPaint()
        clouds.requestPaint()
        city.requestPaint()
        front.requestPaint()
    }

    onAnimatingChanged: {
        if (animating) {
            // Al volver: sin salto en la simulación y con la luz de la hora actual.
            lastStep = now()
            repaintStatic()
            if (realWeatherOn && Date.now() - lastWeatherFetch > 900000)
                fetchWeather(false)
        }
    }

    // ---------- clima real y ubicación ----------

    function stopGeoSource() {
        geoTimeout.stop()
        if (geoSource) {
            try { geoSource.active = false; geoSource.destroy() } catch (e) {}
            geoSource = null
        }
    }

    function stopWeatherRequests() {
        stopGeoSource()
        weatherRetryTimer.stop()
        locationDebounce.stop()
        if (activeXhr) {
            try { activeXhr.abort() } catch (e) {}
            activeXhr = null
        }
    }

    function httpJson(url, reqId, ok, fail) {
        if (reqId !== root.weatherReqId || !root.realWeatherOn) return
        var xhr = new XMLHttpRequest()
        var settled = false
        root.activeXhr = xhr
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || settled) return
            settled = true
            if (root.activeXhr === xhr) root.activeXhr = null
            if (reqId !== root.weatherReqId || !root.realWeatherOn) return
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    ok(JSON.parse(xhr.responseText))
                    return
                } catch (e) {}
            }
            fail()
        }
        try {
            xhr.open("GET", url)
            xhr.send()
        } catch (e) {
            settled = true
            if (root.activeXhr === xhr) root.activeXhr = null
            fail()
        }
    }

    function resolveByIp(reqId, ok, fail) {
        httpJson("https://get.geojs.io/v1/ip/geo.json", reqId, function (d) {
            var lat = parseFloat(d && d.latitude), lon = parseFloat(d && d.longitude)
            if (!isNaN(lat) && !isNaN(lon)) {
                root.cachedCoords = { lat: lat, lon: lon, query: "", at: Date.now() }
                ok(lat, lon)
                return
            }
            resolveByIpFallback(reqId, ok, fail)
        }, function () {
            resolveByIpFallback(reqId, ok, fail)
        })
    }

    function resolveByIpFallback(reqId, ok, fail) {
        httpJson("https://ipwho.is/", reqId, function (d) {
            var lat = parseFloat(d && d.latitude), lon = parseFloat(d && d.longitude)
            if (d && d.success !== false && !isNaN(lat) && !isNaN(lon)) {
                root.cachedCoords = { lat: lat, lon: lon, query: "", at: Date.now() }
                ok(lat, lon)
                return
            }
            fail()
        }, fail)
    }

    // Intenta ubicación del dispositivo vía QtPositioning (sin dependencia fija) y cae a IP.
    function resolveDeviceLocation(reqId, ok, fail) {
        stopGeoSource()
        var src = null
        try {
            src = Qt.createQmlObject('import QtPositioning; PositionSource { active: false; updateInterval: 60000; readonly property int noError: PositionSource.NoError }', root, 'geoSource')
        } catch (e) {
            src = null
        }
        if (!src || src.valid === false) {
            if (src) { try { src.destroy() } catch (e2) {} }
            resolveByIp(reqId, ok, fail)
            return
        }
        var done = false
        function finish(lat, lon) {
            if (done) return
            done = true
            stopGeoSource()
            if (reqId !== root.weatherReqId || !root.realWeatherOn) return
            root.cachedCoords = { lat: lat, lon: lon, query: "", at: Date.now() }
            ok(lat, lon)
        }
        function fallback() {
            if (done) return
            done = true
            stopGeoSource()
            if (reqId !== root.weatherReqId || !root.realWeatherOn) return
            resolveByIp(reqId, ok, fail)
        }
        function checkCoord() {
            var c = src.position && src.position.coordinate
            if (c && !isNaN(c.latitude) && !isNaN(c.longitude) && (c.latitude !== 0 || c.longitude !== 0))
                finish(c.latitude, c.longitude)
        }
        root.geoSource = src
        geoTimeout.fallbackFn = fallback
        geoTimeout.restart()
        src.positionChanged.connect(checkCoord)
        src.sourceErrorChanged.connect(function () { if (src.sourceError !== src.noError) fallback() })
        try {
            src.active = true
            src.update()
            checkCoord()
        } catch (e3) {
            fallback()
        }
    }

    function resolveLocation(reqId, ok, fail) {
        var q = root.weatherLocation
        if (root.cachedCoords && root.cachedCoords.query === q && (Date.now() - root.cachedCoords.at) < 7200000) {
            ok(root.cachedCoords.lat, root.cachedCoords.lon)
            return
        }
        if (q.length > 0) {
            var m = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
            if (m) {
                var lat = parseFloat(m[1]), lon = parseFloat(m[2])
                if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
                    root.cachedCoords = { lat: lat, lon: lon, query: q, at: Date.now() }
                    ok(lat, lon)
                    return
                }
            }
            var gurl = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(q) + "&count=1&language=es&format=json"
            httpJson(gurl, reqId, function (d) {
                var r = d && d.results && d.results[0]
                if (r && !isNaN(r.latitude) && !isNaN(r.longitude)) {
                    root.cachedCoords = { lat: r.latitude, lon: r.longitude, query: q, at: Date.now() }
                    ok(r.latitude, r.longitude)
                } else {
                    fail()
                }
            }, fail)
            return
        }
        resolveDeviceLocation(reqId, ok, fail)
    }

    function fetchWeather(forceLocate) {
        if (!root.realWeatherOn) return
        if (forceLocate) root.cachedCoords = null
        root.weatherReqId++
        var reqId = root.weatherReqId
        function onFail() {
            if (reqId === root.weatherReqId && root.realWeatherOn)
                weatherRetryTimer.restart()
        }
        resolveLocation(reqId, function (lat, lon) {
            var wurl = "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(4)
                + "&longitude=" + lon.toFixed(4)
                + "&current=weather_code,cloud_cover,precipitation,snowfall,wind_speed_10m,temperature_2m&timezone=auto"
            httpJson(wurl, reqId, function (d) {
                var cur = d && d.current
                if (!cur || cur.weather_code === undefined) { onFail(); return }
                var firstApply = !root.realWeatherData
                root.realWeatherData = {
                    code: cur.weather_code,
                    cloud: cur.cloud_cover,
                    snowfall: cur.snowfall || 0,
                    temp: cur.temperature_2m
                }
                root.lastWeatherFetch = Date.now()
                weatherRetryTimer.stop()
                if (root.world && root.realWeatherOn) {
                    Scene.applyRealWeather(root.world, root.realWeatherData, firstApply)
                    root.repaintStatic()
                }
            }, onFail)
        }, onFail)
    }

    // Por omisión solo cuenta la ventana activa: con "mostrar escritorio" o al hacer clic en el fondo
    // no hay ventana activa, aunque otras sigan maximizadas detrás. Con "any" cuenta cualquiera (y
    // "mostrar escritorio" puede no reanudarla); con "never" no se pausa.
    function updateCovered() {
        var A = TaskManager.AbstractTasksModel
        if (pauseMode === "never") {
            covered = false
        } else if (pauseMode === "any") {
            var any = false
            for (var i = 0; i < tasks.count && !any; i++) {
                var ix = tasks.makeModelIndex(i)
                any = !!(tasks.data(ix, A.IsMaximized) || tasks.data(ix, A.IsFullScreen))
            }
            covered = any
        } else {
            var idx = tasks.activeTask
            covered = !!(idx && idx.valid && tasks.data(idx, A.IsActive)
                         && (tasks.data(idx, A.IsMaximized) || tasks.data(idx, A.IsFullScreen)))
        }
    }

    TaskManager.VirtualDesktopInfo {
        id: desktopInfo
    }

    TaskManager.ActivityInfo {
        id: activityInfo
    }

    // Ventanas visibles en esta pantalla, escritorio virtual y actividad (sin las minimizadas).
    TaskManager.TasksModel {
        id: tasks
        groupMode: TaskManager.TasksModel.GroupDisabled
        activity: activityInfo.currentActivity
        filterByActivity: true
        screenGeometry: root.parent ? root.parent.screenGeometry : Qt.rect(0, 0, 0, 0)
        filterByScreen: true
        filterMinimized: true
        onDataChanged: Qt.callLater(root.updateCovered)
        onCountChanged: Qt.callLater(root.updateCovered)
        onActiveTaskChanged: Qt.callLater(root.updateCovered)
        Component.onCompleted: {
            if (tasks.hasOwnProperty("filterByCurrentVirtualDesktop")) {
                tasks.filterByCurrentVirtualDesktop = true
            } else {
                tasks.virtualDesktop = Qt.binding(function () { return desktopInfo.currentDesktop })
                tasks.filterByVirtualDesktop = true
            }
            Qt.callLater(root.updateCovered)
        }
    }

    onLwChanged: rebuildTimer.restart()
    onLhChanged: rebuildTimer.restart()
    onSceneNameChanged: rebuildTimer.restart()
    Component.onCompleted: {
        updateAutoScene()
        rebuildTimer.restart()
        if (realWeatherOn && weatherReqId === 0) fetchWeather(true)
    }
    Component.onDestruction: stopWeatherRequests()

    // Actualiza el clima real cada 15 minutos mientras el ajuste esté activo.
    Timer {
        id: weatherTimer
        interval: 900000
        repeat: true
        running: root.realWeatherOn
        onTriggered: if (!root.covered) root.fetchWeather(false)
    }
    Timer {
        id: weatherRetryTimer
        interval: 120000
        onTriggered: if (root.realWeatherOn) root.fetchWeather(false)
    }
    Timer {
        id: locationDebounce
        interval: 300
        onTriggered: if (root.realWeatherOn) root.fetchWeather(true)
    }
    Timer {
        id: geoTimeout
        interval: 6000
        property var fallbackFn: null
        onTriggered: if (fallbackFn) fallbackFn()
    }

    // Revisa cada minuto si ya toca otro escenario.
    Timer {
        interval: 60000
        repeat: true
        running: root.rotateMode !== "off"
        onTriggered: root.updateAutoScene()
    }

    Timer {
        id: rebuildTimer
        interval: 250
        onTriggered: root.rebuild()
    }

    Rectangle {
        anchors.fill: parent
        color: "#0b1030"
    }

    // Las capas se dibujan en lw×lh unidades y la capa de composición (layer) las junta en una
    // textura de exactamente lw×lh pixeles, que luego se estira a la pantalla sin suavizado.
    // Así no importa la escala fraccionaria (1.1, 1.25...) que Qt reporte para la pantalla.
    component PixelCanvas: Canvas {
        width: root.lw
        height: root.lh
        smooth: false
        antialiasing: false
    }

    Item {
        id: stage
        width: root.lw
        height: root.lh
        transformOrigin: Item.TopLeft
        scale: root.height / root.lh
        layer.enabled: true
        layer.smooth: false
        layer.textureSize: Qt.size(root.lw, root.lh)

        PixelCanvas {
            id: sky
            onPaint: if (root.world) Scene.drawSky(getContext("2d"), root.world, root.pal)
        }
        PixelCanvas {
            id: clouds
            x: -root.cloudOff
            width: root.lw * 2
            onPaint: if (root.world) Scene.drawClouds(getContext("2d"), root.world, root.pal)
        }
        PixelCanvas {
            id: city
            onPaint: if (root.world) Scene.drawCity(getContext("2d"), root.world, root.pal, root.now())
        }
        PixelCanvas {
            id: ambient
            onPaint: if (root.world) Scene.drawAmbient(getContext("2d"), root.world, root.pal, root.now())
        }
        PixelCanvas {
            id: life
            onPaint: if (root.world) Scene.drawLife(getContext("2d"), root.world, root.pal, root.now())
        }
        PixelCanvas {
            id: front
            onPaint: if (root.world) Scene.drawFront(getContext("2d"), root.world, root.pal)
        }
    }

    // Interacción con el ratón (ajuste "Interacción"). Plasma solo le pasa el ratón al fondo con el
    // diseño de escritorio «Escritorio»; con «Vista de carpeta» se lo queda la capa de los íconos.
    // Llegan el movimiento y el clic izquierdo; el clic se toma al presionar, que llega siempre.
    function artPoint(pos) {
        var k = root.height / root.lh
        return Qt.point(pos.x / k, pos.y / k)
    }
    HoverHandler {
        enabled: root.mouseOn
        onHoveredChanged: if (!hovered && root.world) Scene.hover(root.world, null)
        onPointChanged: if (hovered && root.world) {
            var a = root.artPoint(point.position)
            Scene.hover(root.world, a.x, a.y)
        }
    }
    TapHandler {
        enabled: root.mouseOn
        acceptedButtons: Qt.LeftButton
        onPressedChanged: if (pressed && root.world && root.animating) {
            var a = root.artPoint(point.position)
            Scene.poke(root.world, a.x, a.y)
            life.requestPaint()
        }
    }

    // Personas, aves, autos, brillo del agua.
    Timer {
        interval: Math.round(1000 / root.fps)
        repeat: true
        running: root.animating
        onTriggered: {
            var t = root.now()
            Scene.step(root.world, t - root.lastStep, root.pal.hour, root.pal)
            root.lastStep = t
            life.requestPaint()
        }
    }

    // Luces, pantallas, anuncios, dirigible, olas y brillo del agua: cuatro veces por segundo basta.
    Timer {
        interval: 250
        repeat: true
        running: root.animating
        onTriggered: ambient.requestPaint()
    }

    // Las nubes avanzan un pixel cada pocos segundos.
    Timer {
        interval: 3000
        repeat: true
        running: root.animating
        onTriggered: root.cloudOff = (root.cloudOff + 1) % root.lw
    }

    // Cielo, ventanas y luz según la hora.
    Timer {
        interval: 30000
        repeat: true
        running: root.animating
        onTriggered: root.repaintStatic()
    }
}
