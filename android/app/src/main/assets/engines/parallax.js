// Motor genérico "parallax-live" para colecciones descargables de Yoli.
// Lee pack.json + capas WebP/PNG desde el almacenamiento offline local y añade:
// - Ciclo solar real de 24 h (cielo, estrellas, luna, sol, tintado atmosférico y luces nocturnas)
// - Clima real (lluvia, nieve, tormenta, neblina, nubosidad)
// - Paralaje 2.5D por profundidad de capa + recorte vertical 16:9
// - Partículas ambientales (luciérnagas, pétalos, hojas, polvo) e interacción al toque.
// - Nitidez de pixel art: la escena se pinta en un lienzo interno cuya altura sale del ajuste
//   "Definición" (cfg.lines) y se pasa a la pantalla sin suavizado.
(function (global) {
  "use strict";

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRgb(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }
  function rgbCss(c, a) {
    return a === undefined
      ? "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")"
      : "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a.toFixed(3) + ")";
  }
  function hexToRgb(hex, fallback) {
    if (Array.isArray(hex) && hex.length >= 3) return hex;
    if (typeof hex !== "string") return fallback;
    var s = hex.replace("#", "").trim();
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (s.length !== 6) return fallback;
    var n = parseInt(s, 16);
    if (isNaN(n)) return fallback;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  var DEFAULT_SKY = {
    night: [[8, 12, 34], [22, 30, 68]],
    dawn: [[52, 46, 98], [244, 152, 118]],
    day: [[58, 132, 212], [170, 214, 245]],
    dusk: [[44, 34, 86], [238, 126, 96]]
  };

  function sampleSky(skyDef, hour) {
    var s = skyDef || {};
    var night = [hexToRgb((s.night && s.night[0]), DEFAULT_SKY.night[0]), hexToRgb((s.night && s.night[1]), DEFAULT_SKY.night[1])];
    var dawn = [hexToRgb((s.dawn && s.dawn[0]), DEFAULT_SKY.dawn[0]), hexToRgb((s.dawn && s.dawn[1]), DEFAULT_SKY.dawn[1])];
    var day = [hexToRgb((s.day && s.day[0]), DEFAULT_SKY.day[0]), hexToRgb((s.day && s.day[1]), DEFAULT_SKY.day[1])];
    var dusk = [hexToRgb((s.dusk && s.dusk[0]), DEFAULT_SKY.dusk[0]), hexToRgb((s.dusk && s.dusk[1]), DEFAULT_SKY.dusk[1])];

    var h = ((hour % 24) + 24) % 24;
    var top, bot, nightAmt, warmAmt;

    if (h < 5) {
      top = night[0]; bot = night[1]; nightAmt = 1; warmAmt = 0;
    } else if (h < 7) {
      var t = (h - 5) / 2;
      top = lerpRgb(night[0], dawn[0], t); bot = lerpRgb(night[1], dawn[1], t);
      nightAmt = 1 - t * 0.7; warmAmt = t;
    } else if (h < 9) {
      var t = (h - 7) / 2;
      top = lerpRgb(dawn[0], day[0], t); bot = lerpRgb(dawn[1], day[1], t);
      nightAmt = (1 - t) * 0.3; warmAmt = 1 - t;
    } else if (h < 17) {
      top = day[0]; bot = day[1]; nightAmt = 0; warmAmt = 0;
    } else if (h < 19.5) {
      var t = (h - 17) / 2.5;
      top = lerpRgb(day[0], dusk[0], t); bot = lerpRgb(day[1], dusk[1], t);
      nightAmt = t * 0.45; warmAmt = t;
    } else if (h < 21.5) {
      var t = (h - 19.5) / 2;
      top = lerpRgb(dusk[0], night[0], t); bot = lerpRgb(dusk[1], night[1], t);
      nightAmt = 0.45 + t * 0.55; warmAmt = 1 - t;
    } else {
      top = night[0]; bot = night[1]; nightAmt = 1; warmAmt = 0;
    }
    return { top: top, bot: bot, night: nightAmt, warm: warmAmt, hour: h };
  }

  function decodeWeather(data) {
    if (!data || typeof data.code !== "number") {
      return { rain: 0, snow: 0, fog: 0, cloud: 0.2, storm: false };
    }
    var c = data.code;
    var cl = typeof data.cloud === "number" ? clamp(data.cloud / 100, 0, 1) : 0.3;
    var rain = 0, snow = 0, fog = 0, storm = false;
    if (c === 45 || c === 48) fog = 0.65;
    else if (c >= 51 && c <= 57) rain = 0.35;
    else if (c >= 61 && c <= 67) rain = c >= 65 ? 0.95 : (c >= 63 ? 0.65 : 0.4);
    else if (c >= 71 && c <= 77) snow = c >= 75 ? 0.95 : (c >= 73 ? 0.65 : 0.4);
    else if (c >= 80 && c <= 82) rain = c >= 82 ? 0.9 : 0.55;
    else if (c >= 85 && c <= 86) snow = 0.75;
    else if (c >= 95) { rain = 0.9; storm = true; }
    if (data.snowfall && data.snowfall > 0.2) snow = Math.max(snow, 0.55);
    return { rain: rain, snow: snow, fog: fog, cloud: cl, storm: storm };
  }

  // Las capas de las colecciones son pixel art de 360 líneas (640×360 escalado ×2 a 1280×720).
  // Cada nivel de "Definición" usa un múltiplo entero de esas líneas, así cada pixel de arte
  // cae en un bloque exacto: Baja = 1×, Normal = 2×, Alta = 3×, Muy alta = 4×.
  var ART_LINES = 360;
  var LINES_TO_FACTOR = { 216: 1, 270: 2, 360: 3, 540: 4 };

  function artHeightFor(lines, outH) {
    var f = LINES_TO_FACTOR[lines] || LINES_TO_FACTOR[270];
    // En pantallas bajas usa el mayor múltiplo entero que quepa (nunca más líneas que pixeles).
    var maxF = Math.floor(outH / ART_LINES);
    if (maxF < 1) return Math.max(64, outH);
    return ART_LINES * Math.min(f, maxF);
  }

  function createParallaxEngine(canvas, opts) {
    // Salida en pixeles reales de la pantalla; la escena se pinta en `art` (lienzo interno).
    var outCtx = canvas.getContext("2d");
    var art = document.createElement("canvas");
    var ctx = art.getContext("2d");
    var activeLines = 0;
    var packCache = {};
    var activePackBase = "";
    var activeSceneDef = null;
    var loadedLayers = [];
    var stars = [];
    var ambientParts = [];
    var weatherParts = [];
    var tapBursts = [];
    var clouds = [];
    var flashAlpha = 0;
    var nextFlashAt = 0;
    var scrollX = 0.5, targetScrollX = 0.5;
    var weather = decodeWeather(null);
    var cfg = {};
    var previewAspect = opts.previewAspect || 0;
    var hourProvider = opts.hourNow;
    var loadToken = 0;
    var timeAcc = 0;

    function buildStars(n) {
      stars = [];
      for (var i = 0; i < n; i++) {
        stars.push({
          x: Math.random(),
          y: Math.random() * 0.58,
          r: 0.7 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.8 + Math.random() * 2.2
        });
      }
    }

    function buildClouds() {
      clouds = [];
      for (var i = 0; i < 6; i++) {
        clouds.push({
          x: Math.random(),
          y: 0.08 + Math.random() * 0.24,
          w: 0.18 + Math.random() * 0.16,
          h: 0.04 + Math.random() * 0.035,
          speed: 0.004 + Math.random() * 0.006
        });
      }
    }

    function buildAmbientParticles(pDef) {
      ambientParts = [];
      if (!pDef || !pDef.type) return;
      var count = clamp(pDef.count || 28, 6, 90);
      for (var i = 0; i < count; i++) {
        ambientParts.push({
          x: Math.random(),
          y: Math.random(),
          vx: (pDef.type === "petals" || pDef.type === "leaves") ? (0.015 + Math.random() * 0.025) : ((Math.random() - 0.5) * 0.015),
          vy: (pDef.type === "petals" || pDef.type === "leaves") ? (0.02 + Math.random() * 0.03) : ((Math.random() - 0.5) * 0.012),
          size: 1.5 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2
        });
      }
    }

    function buildWeatherParticles() {
      weatherParts = [];
      var n = weather.rain > 0 ? Math.round(40 + weather.rain * 90)
        : (weather.snow > 0 ? Math.round(35 + weather.snow * 80) : 0);
      for (var i = 0; i < n; i++) {
        weatherParts.push({
          x: Math.random(),
          y: Math.random(),
          speed: 0.4 + Math.random() * 0.8,
          len: 8 + Math.random() * 14,
          size: 1.3 + Math.random() * 2.2,
          drift: (Math.random() - 0.5) * 0.04
        });
      }
    }

    function heroNorm() {
      if (activeSceneDef && typeof activeSceneDef.heroX === "number") {
        return clamp(activeSceneDef.heroX, 0, 1);
      }
      return 0.5;
    }

    function loadImg(url) {
      return new Promise(function (resolve) {
        if (!url) { resolve(null); return; }
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = url;
      });
    }

    function loadPackAndScene(packBase, sceneId) {
      var token = ++loadToken;
      activePackBase = packBase;
      var jsonPromise = packCache[packBase]
        ? Promise.resolve(packCache[packBase])
        : fetch(packBase + "pack.json").then(function (r) { return r.json(); }).then(function (d) {
            packCache[packBase] = d;
            return d;
          });

      jsonPromise.then(function (pack) {
        if (token !== loadToken || !pack || !Array.isArray(pack.scenes)) return;
        var chosen = null;
        for (var i = 0; i < pack.scenes.length; i++) {
          if (pack.scenes[i].id === sceneId) { chosen = pack.scenes[i]; break; }
        }
        if (!chosen) chosen = pack.scenes[0];
        if (!chosen) return;
        activeSceneDef = chosen;

        var layerDefs = chosen.layers || [];
        var promises = layerDefs.map(function (ld) {
          return Promise.all([
            loadImg(ld.src ? packBase + ld.src : ""),
            loadImg(ld.nightSrc ? packBase + ld.nightSrc : "")
          ]).then(function (pair) {
            return { def: ld, img: pair[0], nightImg: pair[1] };
          });
        });

        Promise.all(promises).then(function (resolved) {
          if (token !== loadToken) return;
          loadedLayers = resolved;
          buildStars(56);
          buildClouds();
          buildAmbientParticles(chosen.particles);
          buildWeatherParticles();
          if (cfg.cropMode === "custom") scrollX = targetScrollX = cfg.cropPos;
          else scrollX = targetScrollX = heroNorm();
          render(0);
        });
      }).catch(function () {});
    }

    function resize() {
      var W = Math.max(64, innerWidth);
      var H = Math.max(64, innerHeight);
      // La salida va a la resolución real de la pantalla (sin escalado CSS que suavice);
      // el costo lo pone el lienzo interno, cuya altura fija la Definición.
      var scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * scale);
      canvas.height = Math.round(H * scale);
      activeLines = cfg.lines || 270;
      var aH = artHeightFor(activeLines, canvas.height);
      art.height = aH;
      art.width = Math.max(16, Math.round(aH * canvas.width / canvas.height));
      ctx.imageSmoothingEnabled = false;
      outCtx.imageSmoothingEnabled = false;
      render(0);
    }

    function step(dt) {
      timeAcc += dt;
      var ds = targetScrollX - scrollX;
      if (Math.abs(ds) > 0.001) scrollX += ds * Math.min(1, dt * 8);
      else scrollX = targetScrollX;

      for (var i = 0; i < clouds.length; i++) {
        clouds[i].x += clouds[i].speed * dt;
        if (clouds[i].x > 1.25) clouds[i].x = -0.25;
      }

      var pDef = activeSceneDef && activeSceneDef.particles;
      for (var i = 0; i < ambientParts.length; i++) {
        var p = ambientParts[i];
        p.phase += dt * 1.8;
        if (pDef && (pDef.type === "petals" || pDef.type === "leaves")) {
          p.x += (p.vx + Math.sin(p.phase) * 0.01) * dt;
          p.y += p.vy * dt;
          p.rot += dt * 1.4;
          if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
          if (p.x > 1.05) p.x = -0.05;
        } else {
          p.x += (p.vx + Math.sin(p.phase) * 0.008) * dt;
          p.y += (p.vy + Math.cos(p.phase * 0.7) * 0.008) * dt;
          if (p.x < -0.05) p.x = 1.05;
          if (p.x > 1.05) p.x = -0.05;
          if (p.y < 0.05) p.y = 0.95;
          if (p.y > 0.98) p.y = 0.1;
        }
      }

      for (var i = 0; i < weatherParts.length; i++) {
        var wp = weatherParts[i];
        if (weather.rain > 0) {
          wp.y += wp.speed * 1.6 * dt;
          wp.x -= 0.16 * dt;
        } else {
          wp.y += wp.speed * 0.28 * dt;
          wp.x += (wp.drift + Math.sin(timeAcc + i) * 0.02) * dt;
        }
        if (wp.y > 1.05) { wp.y = -0.05; wp.x = Math.random(); }
        if (wp.x < -0.05) wp.x = 1.05;
        if (wp.x > 1.05) wp.x = -0.05;
      }

      for (var i = tapBursts.length - 1; i >= 0; i--) {
        var b = tapBursts[i];
        b.age += dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 0.04 * dt;
        if (b.age >= b.life) tapBursts.splice(i, 1);
      }

      if (weather.storm && !cfg.noflash) {
        if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 3.5);
        if (timeAcc > nextFlashAt) {
          flashAlpha = 0.55;
          nextFlashAt = timeAcc + 5 + Math.random() * 9;
        }
      } else {
        flashAlpha = 0;
      }
    }

    function render(dt) {
      if (dt > 0) step(dt);
      var W = art.width, H = art.height;
      if (W < 4 || H < 4 || canvas.width < 4) return;
      ctx.imageSmoothingEnabled = false;

      var skyInfo = sampleSky(activeSceneDef && activeSceneDef.sky, hourProvider());
      var skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, rgbCss(skyInfo.top));
      skyGrad.addColorStop(1, rgbCss(skyInfo.bot));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Estrellas nocturnas.
      var skyDef = (activeSceneDef && activeSceneDef.sky) || {};
      if (skyDef.stars !== false && skyInfo.night > 0.25) {
        var starBase = clamp((skyInfo.night - 0.25) / 0.75, 0, 1) * (1 - weather.cloud * 0.75);
        for (var i = 0; i < stars.length; i++) {
          var st = stars[i];
          var tw = cfg.noflash ? 0.85 : (0.55 + 0.45 * Math.sin(timeAcc * st.speed + st.phase));
          var ss = Math.max(1, Math.round(st.r * (H / 720)));
          ctx.fillStyle = "rgba(255,250,235," + (starBase * tw).toFixed(3) + ")";
          ctx.fillRect(Math.round(st.x * W), Math.round(st.y * H), ss, ss);
        }
      }

      // Sol o luna según la hora.
      var h = skyInfo.hour;
      if (skyDef.sun !== false && h >= 6 && h <= 19 && weather.cloud < 0.8) {
        var p = (h - 6) / 13;
        var sx = lerp(0.14, 0.86, p) * W;
        var sy = (0.42 - Math.sin(p * Math.PI) * 0.28) * H;
        var sr = Math.max(18, H * 0.045);
        var sg = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.6);
        sg.addColorStop(0, "rgba(255,244,210," + (0.9 * (1 - weather.cloud * 0.7)).toFixed(2) + ")");
        sg.addColorStop(0.45, "rgba(255,208,136,0.32)");
        sg.addColorStop(1, "rgba(255,208,136,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (skyDef.moon !== false && skyInfo.night > 0.35 && weather.cloud < 0.85) {
        var mx = W * 0.76, my = H * 0.20, mr = Math.max(12, H * 0.032);
        var mg = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 2.4);
        mg.addColorStop(0, "rgba(240,245,255," + (skyInfo.night * 0.85).toFixed(2) + ")");
        mg.addColorStop(0.45, "rgba(180,205,255,0.22)");
        mg.addColorStop(1, "rgba(180,205,255,0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nubes suaves (aumentan con nubosidad real).
      var cloudAlpha = clamp(0.12 + weather.cloud * 0.45, 0.08, 0.58);
      var cloudCol = skyInfo.night > 0.5 ? [46, 58, 96] : (skyInfo.warm > 0.4 ? [246, 178, 146] : [235, 244, 255]);
      ctx.fillStyle = rgbCss(cloudCol, cloudAlpha);
      for (var i = 0; i < clouds.length; i++) {
        var cl = clouds[i];
        ctx.beginPath();
        ctx.ellipse(cl.x * W, cl.y * H, cl.w * W * 0.5, cl.h * H * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Capas panorámicas (~16:9) con paralaje 2.5D y luces nocturnas.
      var panoW = Math.max(W, Math.round(H * 1.778));
      var maxPan = Math.max(0, panoW - W);
      var camNorm = scrollX;

      for (var i = 0; i < loadedLayers.length; i++) {
        var L = loadedLayers[i];
        var depth = typeof L.def.depth === "number" ? clamp(L.def.depth, 0, 1) : (i / Math.max(1, loadedLayers.length - 1));
        var layerPan = maxPan * (0.35 + 0.65 * depth);
        var extra = (panoW - W) * 0.5;
        var dx = -(camNorm * layerPan) - (extra - layerPan * 0.5);
        if (L.def.sway) {
          dx += Math.sin(timeAcc * 0.9 + i) * (L.def.sway * (W / 400));
        }
        var dy = (L.def.yOffset || 0) * H;

        if (L.img) {
          ctx.save();
          if (typeof L.def.alpha === "number") ctx.globalAlpha = L.def.alpha;
          ctx.drawImage(L.img, dx, dy, panoW, H);
          ctx.restore();
        }
        if (L.nightImg && skyInfo.night > 0.22) {
          ctx.save();
          ctx.globalAlpha = clamp((skyInfo.night - 0.22) / 0.78, 0, 1);
          ctx.drawImage(L.nightImg, dx, dy, panoW, H);
          ctx.restore();
        }
      }

      // Tintado atmosférico sutil para integrar capas con la hora real.
      if (skyInfo.night > 0.08) {
        ctx.fillStyle = "rgba(8, 14, 42, " + (skyInfo.night * 0.34).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      } else if (skyInfo.warm > 0.08) {
        ctx.fillStyle = "rgba(255, 130, 74, " + (skyInfo.warm * 0.16).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      }

      // Neblina atmosférica.
      if (weather.fog > 0.05) {
        var fg = ctx.createLinearGradient(0, H * 0.35, 0, H);
        fg.addColorStop(0, "rgba(205,216,232,0)");
        fg.addColorStop(1, "rgba(205,216,232," + (weather.fog * 0.55).toFixed(2) + ")");
        ctx.fillStyle = fg;
        ctx.fillRect(0, H * 0.35, W, H * 0.65);
      }

      // Partículas ambientales (luciérnagas, pétalos, hojas, polvo).
      var pDef = activeSceneDef && activeSceneDef.particles;
      if (pDef && ambientParts.length && (!pDef.nightOnly || skyInfo.night > 0.3)) {
        var pCol = hexToRgb(pDef.color, pDef.type === "petals" ? [255, 198, 218] : [255, 232, 138]);
        var pFade = pDef.nightOnly ? clamp((skyInfo.night - 0.3) / 0.5, 0, 1) : 1;
        for (var i = 0; i < ambientParts.length; i++) {
          var p = ambientParts[i];
          var px = p.x * W, py = p.y * H;
          var pr = Math.max(0.8, p.size * (H / 720));
          if (pDef.type === "fireflies") {
            var glow = cfg.noflash ? 0.75 : (0.35 + 0.65 * Math.abs(Math.sin(p.phase)));
            ctx.fillStyle = rgbCss(pCol, glow * pFade * 0.85);
            ctx.beginPath();
            ctx.arc(px, py, pr * 1.4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(p.rot);
            ctx.fillStyle = rgbCss(pCol, 0.78 * pFade);
            ctx.beginPath();
            ctx.ellipse(0, 0, pr * 1.6, pr * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Clima: lluvia o nieve.
      if (weather.rain > 0) {
        ctx.strokeStyle = "rgba(195,218,248," + (0.25 + weather.rain * 0.35).toFixed(2) + ")";
        ctx.lineWidth = Math.max(1, H / 720);
        ctx.beginPath();
        for (var i = 0; i < weatherParts.length; i++) {
          var wp = weatherParts[i];
          var rx = wp.x * W, ry = wp.y * H;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - wp.len * 0.2, ry + wp.len * (H / 720));
        }
        ctx.stroke();
      } else if (weather.snow > 0) {
        ctx.fillStyle = "rgba(244,248,255,0.82)";
        for (var i = 0; i < weatherParts.length; i++) {
          var wp = weatherParts[i];
          ctx.beginPath();
          ctx.arc(wp.x * W, wp.y * H, wp.size * (H / 720), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Destello de tormenta (respeta noflash).
      if (flashAlpha > 0.01) {
        ctx.fillStyle = "rgba(235,244,255," + flashAlpha.toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      }

      // Efectos de toque interactivos.
      for (var i = 0; i < tapBursts.length; i++) {
        var b = tapBursts[i];
        var a = Math.max(0, 1 - b.age / b.life);
        ctx.fillStyle = "rgba(255, 230, 155, " + (a * 0.9).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(b.x * W, b.y * H, b.r * (H / 720) * (0.6 + 0.5 * a), 0, Math.PI * 2);
        ctx.fill();
      }

      // Marco dorado de vista previa 16:9 en Ajustes.
      if (previewAspect > 0 && W > H * previewAspect) {
        var sliceW = Math.max(40, Math.round(H * previewAspect));
        var maxSlicePan = Math.max(0, W - sliceW);
        var norm = cfg.cropMode === "custom" ? cfg.cropPos : heroNorm();
        var sx = Math.round(norm * maxSlicePan);
        ctx.fillStyle = "rgba(8, 11, 24, 0.56)";
        if (sx > 0) ctx.fillRect(0, 0, sx, H);
        if (sx + sliceW < W) ctx.fillRect(sx + sliceW, 0, W - (sx + sliceW), H);
        ctx.fillStyle = "#ffd97a";
        var bw = Math.max(2, Math.round(H / 160));
        ctx.fillRect(sx, 0, sliceW, bw);
        ctx.fillRect(sx, H - bw, sliceW, bw);
        ctx.fillRect(sx, 0, bw, H);
        ctx.fillRect(sx + sliceW - bw, 0, bw, H);
      }

      // Pasa el lienzo interno a la pantalla sin suavizado (pixeles nítidos).
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(art, 0, 0, canvas.width, canvas.height);
    }

    return {
      configure: function (newCfg, realWeatherData) {
        var needReload = (newCfg.packBaseUrl !== activePackBase)
          || !activeSceneDef
          || (activeSceneDef.id !== newCfg.scene);
        cfg = Object.assign({}, newCfg);
        weather = decodeWeather(cfg.realweather ? realWeatherData : null);
        if (needReload && cfg.packBaseUrl) {
          resize();
          loadPackAndScene(cfg.packBaseUrl, cfg.scene);
        } else {
          if ((cfg.lines || 270) !== activeLines) resize();
          if (cfg.cropMode === "custom") scrollX = targetScrollX = cfg.cropPos;
          else if (cfg.isLock) scrollX = targetScrollX = heroNorm();
          buildWeatherParticles();
          render(0);
        }
      },
      resize: resize,
      tick: function (dt) { render(dt); },
      renderStatic: function () { render(0); },
      setScroll: function (xOffset, hasScroll) {
        if (cfg.cropMode === "custom") {
          scrollX = targetScrollX = cfg.cropPos;
          return;
        }
        if (cfg.isLock || !hasScroll || typeof xOffset !== "number" || isNaN(xOffset)) {
          targetScrollX = heroNorm();
          return;
        }
        targetScrollX = clamp(xOffset, 0, 1);
      },
      // 0 quita el marco dorado (vista de detalle a pantalla completa).
      setPreviewAspect: function (a) {
        previewAspect = a > 0 ? a : 0;
        render(0);
      },
      setCropPreview: function (mode, pos) {
        cfg.cropMode = mode === "custom" ? "custom" : "auto";
        if (typeof pos === "number" && !isNaN(pos)) cfg.cropPos = clamp(pos, 0, 1);
        scrollX = targetScrollX = (cfg.cropMode === "custom") ? cfg.cropPos : heroNorm();
        render(0);
      },
      onTap: function (nx, ny) {
        if (!cfg.touch) return;
        for (var i = 0; i < 12; i++) {
          var ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
          var spd = 0.04 + Math.random() * 0.09;
          tapBursts.push({
            x: nx, y: ny,
            vx: Math.cos(ang) * spd * 0.6,
            vy: Math.sin(ang) * spd - 0.04,
            r: 2 + Math.random() * 2.5,
            age: 0,
            life: 0.9 + Math.random() * 0.6
          });
        }
        render(0);
      },
      setWeather: function (data) {
        weather = decodeWeather(data);
        buildWeatherParticles();
        render(0);
      }
    };
  }

  global.YoliParallaxEngine = { create: createParallaxEngine };
})(window);
