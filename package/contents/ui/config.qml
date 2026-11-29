import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import "scene.js" as Scene

// Página de ajustes del fondo (Configurar escritorio y fondo → Pixel City). La ventana de Plasma no
// desplaza los ajustes de los fondos, así que la página trae su propia zona desplazable (como el fondo
// «Imagen» de KDE). Es un Item con poco alto implícito (un ColumnLayout lo recalcula con todo el
// contenido): así Plasma le da el alto visible de la ventana y la zona de abajo se desplaza.
Item {
    id: page

    property var configDialog
    // Para alinear nuestras etiquetas con las de Plasma ("Distribución:", "Tipo de fondo…").
    property alias formLayout: form
    implicitHeight: Kirigami.Units.gridUnit * 12
    implicitWidth: form.implicitWidth

    property int cfg_Lines
    property int cfg_LinesDefault: 270
    property string cfg_Scene
    property string cfg_SceneDefault: "city"
    property string cfg_Rotate
    property string cfg_RotateDefault: "off"
    property int cfg_City
    property int cfg_CityDefault: 0
    property int cfg_Fps
    property int cfg_FpsDefault: 12
    property string cfg_Pause
    property string cfg_PauseDefault: "active"
    property bool cfg_Clock12
    property bool cfg_Clock12Default: false
    property bool cfg_NoFlash
    property bool cfg_NoFlashDefault: false
    property bool cfg_Flyers
    property bool cfg_FlyersDefault: true
    property bool cfg_Jets
    property bool cfg_JetsDefault: true
    property bool cfg_Oddities
    property bool cfg_OdditiesDefault: true
    property bool cfg_Seasons
    property bool cfg_SeasonsDefault: true
    property bool cfg_Mouse
    property bool cfg_MouseDefault: true
    property bool cfg_RealWeather
    property bool cfg_RealWeatherDefault: false
    property string cfg_Location
    property string cfg_LocationDefault: ""
    onCfg_LocationChanged: if (locField && locField.text !== cfg_Location) locField.text = cfg_Location

    property bool testingWeather: false
    property string weatherStatus: ""
    property int testReqId: 0
    property var testGeoSource: null

    Component.onDestruction: stopTestGeo()

    function stopTestGeo() {
        testGeoTimeout.stop()
        if (testGeoSource) {
            try { testGeoSource.active = false; testGeoSource.destroy() } catch (e) {}
            testGeoSource = null
        }
    }

    function testHttpJson(url, reqId, ok, fail) {
        var xhr = new XMLHttpRequest()
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE) return
            if (reqId !== page.testReqId) return
            if (xhr.status >= 200 && xhr.status < 300) {
                try { ok(JSON.parse(xhr.responseText)); return } catch (e) {}
            }
            fail()
        }
        try { xhr.open("GET", url); xhr.send() } catch (e) { fail() }
    }

    function testWeather() {
        stopTestGeo()
        page.testReqId++
        var reqId = page.testReqId
        page.testingWeather = true
        page.weatherStatus = "Consultando…"
        var q = (page.cfg_Location || "").trim()

        function doneErr(msg) {
            if (reqId !== page.testReqId) return
            page.testingWeather = false
            page.weatherStatus = msg
        }
        function fetchNow(lat, lon, label) {
            var u = "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(4)
                + "&longitude=" + lon.toFixed(4)
                + "&current=weather_code,cloud_cover,temperature_2m&timezone=auto"
            testHttpJson(u, reqId, function (d) {
                var cur = d && d.current
                if (!cur || cur.weather_code === undefined) {
                    doneErr("No se pudo leer el clima.")
                    return
                }
                var desc = Scene.describeWeather(cur.weather_code, cur.cloud_cover)
                var temp = cur.temperature_2m !== undefined && cur.temperature_2m !== null
                    ? " (" + Math.round(cur.temperature_2m) + " °C)" : ""
                page.testingWeather = false
                page.weatherStatus = label + " · " + desc + temp
            }, function () {
                doneErr("No se pudo consultar el clima (revisa tu conexión).")
            })
        }
        function byIp() {
            testHttpJson("https://get.geojs.io/v1/ip/geo.json", reqId, function (d) {
                var lat = parseFloat(d && d.latitude), lon = parseFloat(d && d.longitude)
                if (!isNaN(lat) && !isNaN(lon)) {
                    var place = (d.city ? d.city + (d.country ? ", " + d.country : "") : "Tu ubicación")
                    fetchNow(lat, lon, place)
                    return
                }
                byIpFallback()
            }, byIpFallback)
        }
        function byIpFallback() {
            testHttpJson("https://ipwho.is/", reqId, function (d) {
                var lat = parseFloat(d && d.latitude), lon = parseFloat(d && d.longitude)
                if (d && d.success !== false && !isNaN(lat) && !isNaN(lon)) {
                    var place = (d.city ? d.city + (d.country ? ", " + d.country : "") : "Tu ubicación")
                    fetchNow(lat, lon, place)
                    return
                }
                doneErr("No se pudo detectar tu ubicación.")
            }, function () {
                doneErr("No se pudo detectar tu ubicación (revisa tu conexión).")
            })
        }

        if (q.length > 0) {
            var m = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
            if (m) {
                var lat = parseFloat(m[1]), lon = parseFloat(m[2])
                if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
                    fetchNow(lat, lon, lat.toFixed(2) + ", " + lon.toFixed(2))
                    return
                }
            }
            var gurl = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(q) + "&count=1&language=es&format=json"
            testHttpJson(gurl, reqId, function (d) {
                var r = d && d.results && d.results[0]
                if (r && !isNaN(r.latitude) && !isNaN(r.longitude)) {
                    var label = r.name + (r.country ? ", " + r.country : "")
                    fetchNow(r.latitude, r.longitude, label)
                } else {
                    doneErr("No se encontró esa ubicación.")
                }
            }, function () {
                doneErr("No se pudo buscar la ubicación (revisa tu conexión).")
            })
            return
        }

        // Automática: intenta ubicación del dispositivo (QtPositioning) y si no responde, usa IP.
        var src = null
        try {
            src = Qt.createQmlObject('import QtPositioning; PositionSource { active: false; updateInterval: 60000; readonly property int noError: PositionSource.NoError }', page, 'testGeoSource')
        } catch (e) { src = null }
        if (!src || src.valid === false) {
            if (src) { try { src.destroy() } catch (e2) {} }
            byIp()
            return
        }
        var settled = false
        function fallback() {
            if (settled) return
            settled = true
            stopTestGeo()
            if (reqId === page.testReqId) byIp()
        }
        function checkCoord() {
            var c = src.position && src.position.coordinate
            if (!settled && c && !isNaN(c.latitude) && !isNaN(c.longitude) && (c.latitude !== 0 || c.longitude !== 0)) {
                settled = true
                stopTestGeo()
                if (reqId === page.testReqId)
                    fetchNow(c.latitude, c.longitude, "Ubicación del dispositivo")
            }
        }
        page.testGeoSource = src
        testGeoTimeout.fallbackFn = fallback
        testGeoTimeout.restart()
        src.positionChanged.connect(checkCoord)
        src.sourceErrorChanged.connect(function () { if (src.sourceError !== src.noError) fallback() })
        try { src.active = true; src.update(); checkCoord() } catch (e3) { fallback() }
    }

    Timer {
        id: testGeoTimeout
        interval: 5000
        property var fallbackFn: null
        onTriggered: if (fallbackFn) fallbackFn()
    }

    readonly property var scenes: [
        { id: "city", text: "Ciudad junto al agua" },
        { id: "beach", text: "Playa" },
        { id: "mountain", text: "Montaña con cabaña" },
        { id: "village", text: "Pueblo nevado" },
        { id: "farm", text: "Campo con granja y molino" },
        { id: "cyber", text: "Calle ciberpunk" }
    ]
    readonly property var rotations: [
        { id: "off", text: "No, siempre el elegido" },
        { id: "hour", text: "Cada hora" },
        { id: "day", text: "Cada día" },
        { id: "season", text: "Según la estación del año" }
    ]
    // Las líneas que dan pixeles enteros en una pantalla de 1080p.
    readonly property var levels: [
        { id: 216, text: "Baja · pixeles grandes (216 líneas)" },
        { id: 270, text: "Normal (270 líneas)" },
        { id: 360, text: "Alta (360 líneas)" },
        { id: 540, text: "Muy alta · pixeles finos (540 líneas)" }
    ]
    readonly property var speeds: [
        { id: 12, text: "Normal (12 cuadros por segundo)" },
        { id: 8, text: "Ahorro (8 cuadros por segundo)" },
        { id: 6, text: "Mínima (6 cuadros por segundo)" }
    ]
    readonly property var pauses: [
        { id: "active", text: "Si la ventana activa está maximizada" },
        { id: "any", text: "Si cualquier ventana está maximizada" },
        { id: "never", text: "Nunca" }
    ]

    // Posición de un valor en una de las listas de arriba (o la primera si no está).
    function find(list, id) {
        for (var i = 0; i < list.length; i++)
            if (list[i].id === id)
                return i
        return 0
    }

    // Cada ajuste va en una sola fila con su botón de ayuda (?), para que la página quede compacta.
    component Help: Kirigami.ContextualHelpButton {}

    QQC2.ScrollView {
        id: scroll
        anchors.fill: parent
        contentWidth: availableWidth
        QQC2.ScrollBar.horizontal.policy: QQC2.ScrollBar.AlwaysOff

        Kirigami.FormLayout {
            id: form
            width: scroll.availableWidth
            // Siempre con las etiquetas a la izquierda: en el modo angosto (etiquetas arriba) Kirigami
            // calcula mal el alto y la zona no se puede desplazar.
            wideMode: true

            Component.onCompleted: {
                if (typeof appearanceRoot !== "undefined" && appearanceRoot.parentLayout)
                    twinFormLayouts.push(appearanceRoot.parentLayout)
            }

            // ----- Escena -----

            RowLayout {
                Kirigami.FormData.label: "Escenario:"
                QQC2.ComboBox {
                    model: page.scenes
                    textRole: "text"
                    enabled: page.cfg_Rotate === "off"
                    currentIndex: page.find(page.scenes, page.cfg_Scene)
                    onActivated: page.cfg_Scene = page.scenes[currentIndex].id
                }
            }

            RowLayout {
                Kirigami.FormData.label: "Cambiar de escenario:"
                QQC2.ComboBox {
                    model: page.rotations
                    textRole: "text"
                    currentIndex: page.find(page.rotations, page.cfg_Rotate)
                    onActivated: page.cfg_Rotate = page.rotations[currentIndex].id
                }
                Help {
                    toolTipText: "Cambia de escenario solo. Según la estación: pueblo nevado en invierno, campo en primavera, "
                        + "playa en verano y montaña en otoño."
                }
            }

            RowLayout {
                Kirigami.FormData.label: "Ciudad n.º:"
                QQC2.SpinBox {
                    from: 0
                    to: 99999
                    editable: true
                    value: page.cfg_City
                    onValueModified: page.cfg_City = value
                }
                QQC2.Button {
                    text: "Otra"
                    icon.name: "media-playlist-shuffle"
                    onClicked: page.cfg_City = 1 + Math.floor(Math.random() * 99999)
                }
                QQC2.Button {
                    text: "La original"
                    enabled: page.cfg_City !== 0
                    onClicked: page.cfg_City = 0
                }
                Help {
                    toolTipText: "Cada número arma otra ciudad, con otros edificios y anuncios (y otra playa, montaña, pueblo…). "
                        + "La 0 es la original."
                }
            }

            RowLayout {
                Kirigami.FormData.label: "Definición:"
                QQC2.ComboBox {
                    model: page.levels
                    textRole: "text"
                    currentIndex: page.find(page.levels, page.cfg_Lines)
                    onActivated: page.cfg_Lines = page.levels[currentIndex].id
                }
                Help {
                    toolTipText: "Con más definición la escena tiene más detalle (en la ciudad, más edificios) y la gente se ve "
                        + "más chica. Usa algo más de CPU. Al cambiarla se genera de nuevo la escena."
                }
            }

            // ----- Clima -----

            Item { Kirigami.FormData.isSection: true }

            RowLayout {
                Kirigami.FormData.label: "Clima:"
                QQC2.CheckBox {
                    text: "Adaptar al clima real de tu ubicación"
                    checked: page.cfg_RealWeather
                    onToggled: page.cfg_RealWeather = checked
                }
                Help {
                    toolTipText: "Consulta el clima actual (Open-Meteo) cada 15 minutos para adaptar el cielo, las nubes, "
                        + "la lluvia, la nieve, las tormentas y la neblina. Desactivado usa el clima simulado sin conexión."
                }
            }

            RowLayout {
                Kirigami.FormData.label: "Ubicación:"
                Layout.fillWidth: true
                QQC2.TextField {
                    id: locField
                    Layout.fillWidth: true
                    Layout.maximumWidth: Kirigami.Units.gridUnit * 16
                    enabled: page.cfg_RealWeather
                    text: page.cfg_Location
                    placeholderText: "Automática (o escribe una ciudad)"
                    onTextEdited: page.cfg_Location = text
                }
                QQC2.Button {
                    text: "Probar"
                    icon.name: "find-location"
                    enabled: page.cfg_RealWeather && !page.testingWeather
                    onClicked: page.testWeather()
                }
                Help {
                    toolTipText: "Déjalo vacío para detectar la ubicación del dispositivo automáticamente (con respaldo por IP), "
                        + "o escribe una ciudad (ej. Ciudad de México, Madrid) o coordenadas (lat, lon)."
                }
            }

            QQC2.Label {
                visible: page.cfg_RealWeather && page.weatherStatus !== ""
                text: page.weatherStatus
                opacity: 0.75
                wrapMode: Text.Wrap
                Layout.fillWidth: true
            }

            // ----- Qué se muestra -----

            Item { Kirigami.FormData.isSection: true }

            QQC2.CheckBox {
                Kirigami.FormData.label: "Mostrar:"
                text: "Relojes voladores (dirigible, avionetas, drones…)"
                checked: page.cfg_Flyers
                onToggled: page.cfg_Flyers = checked
            }
            QQC2.CheckBox {
                text: "Jets a la hora en punto"
                checked: page.cfg_Jets
                onToggled: page.cfg_Jets = checked
            }
            QQC2.CheckBox {
                text: "Curiosidades (ovni, aurora, gato, monstruo…)"
                checked: page.cfg_Oddities
                onToggled: page.cfg_Oddities = checked
            }
            QQC2.CheckBox {
                text: "Adornos de Halloween y Día de Muertos"
                checked: page.cfg_Seasons
                onToggled: page.cfg_Seasons = checked
            }

            QQC2.CheckBox {
                Kirigami.FormData.label: "Reloj:"
                text: "Formato de 12 horas"
                checked: page.cfg_Clock12
                onToggled: page.cfg_Clock12 = checked
            }

            RowLayout {
                Kirigami.FormData.label: "Accesibilidad:"
                QQC2.CheckBox {
                    text: "Sin destellos"
                    checked: page.cfg_NoFlash
                    onToggled: page.cfg_NoFlash = checked
                }
                Help {
                    toolTipText: "Quita los relámpagos y el flash de las fotos, y hace que las chispas y luces no parpadeen. "
                        + "Recomendado si las luces intermitentes te molestan."
                }
            }

            // ----- Rendimiento -----

            Item { Kirigami.FormData.isSection: true }

            RowLayout {
                Kirigami.FormData.label: "Animación:"
                QQC2.ComboBox {
                    model: page.speeds
                    textRole: "text"
                    currentIndex: page.find(page.speeds, page.cfg_Fps)
                    onActivated: page.cfg_Fps = page.speeds[currentIndex].id
                }
                Help {
                    toolTipText: "Con menos cuadros por segundo la gente camina menos fluida y el fondo gasta menos batería."
                }
            }

            RowLayout {
                Kirigami.FormData.label: "Pausar:"
                QQC2.ComboBox {
                    model: page.pauses
                    textRole: "text"
                    currentIndex: page.find(page.pauses, page.cfg_Pause)
                    onActivated: page.cfg_Pause = page.pauses[currentIndex].id
                }
                Help {
                    toolTipText: "La animación se detiene cuando una ventana tapa el escritorio. Con «cualquier ventana» ahorra "
                        + "más, pero con «Mostrar escritorio» puede seguir en pausa mientras haya ventanas maximizadas."
                }
            }

            // ----- Interacción -----

            Item { Kirigami.FormData.isSection: true }

            RowLayout {
                Kirigami.FormData.label: "Interacción:"
                QQC2.CheckBox {
                    text: "Reaccionar al ratón"
                    checked: page.cfg_Mouse
                    onToggled: page.cfg_Mouse = checked
                }
                Help {
                    toolTipText: "Espanta al gato y a las palomas, saluda a la gente, suelta globos, salpica el agua, corre al "
                        + "ovni o lanza fuegos artificiales al cielo. Solo funciona con la distribución «Escritorio» (arriba); "
                        + "con «Vista de carpetas» el ratón es para los íconos.<br><br>Los atajos funcionan siempre: "
                        + "Meta+Ctrl+F fuegos, U ovni, E estrellas, B aurora, G gato, O globo, L lluvia y J jets "
                        + "(se cambian en Preferencias del sistema → Atajos)."
                }
            }
        }
    }
}
