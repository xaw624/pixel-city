// Motor genérico "parallax-live" para colecciones descargables de Yoli.
// Lee pack.json + capas WebP/PNG desde el almacenamiento offline local y añade:
// - Ciclo solar real de 24 h (cielo, estrellas, luna, sol, tintado atmosférico y luces nocturnas)
// - Clima real (lluvia, nieve, tormenta, neblina, nubosidad)
// - Paralaje 2.5D por profundidad de capa + recorte vertical 16:9
// - Vida en pixel art declarada por escena en pack.json ("life"): pájaros, dragones, gente,
//   barcas, peces, humo, fogatas, trenes, auroras... y lo que pasa al tocar la pantalla.
// - Nitidez de pixel art: la escena se pinta en un lienzo interno cuya altura sale del ajuste
//   "Definición" (cfg.lines) y se pasa a la pantalla sin suavizado.
//
// Todo lo que pinta el motor (sol, luna, nubes, lluvia, vida) va en pixeles de arte: el mismo
// pixel de 640×360 de las capas, con fillRect y bordes duros. Nada de arcos suavizados, halos
// difuminados ni degradados continuos: deben verse como parte del dibujo.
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
    var top, bot, nightAmt, warmAmt, t;

    if (h < 5) {
      top = night[0]; bot = night[1]; nightAmt = 1; warmAmt = 0;
    } else if (h < 7) {
      t = (h - 5) / 2;
      top = lerpRgb(night[0], dawn[0], t); bot = lerpRgb(night[1], dawn[1], t);
      nightAmt = 1 - t * 0.7; warmAmt = t;
    } else if (h < 9) {
      t = (h - 7) / 2;
      top = lerpRgb(dawn[0], day[0], t); bot = lerpRgb(dawn[1], day[1], t);
      nightAmt = (1 - t) * 0.3; warmAmt = 1 - t;
    } else if (h < 17) {
      top = day[0]; bot = day[1]; nightAmt = 0; warmAmt = 0;
    } else if (h < 19.5) {
      t = (h - 17) / 2.5;
      top = lerpRgb(day[0], dusk[0], t); bot = lerpRgb(day[1], dusk[1], t);
      nightAmt = t * 0.45; warmAmt = t;
    } else if (h < 21.5) {
      t = (h - 19.5) / 2;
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
  var ART_W = 640;
  var LINES_TO_FACTOR = { 216: 1, 270: 2, 360: 3, 540: 4 };

  function artHeightFor(lines, outH) {
    var f = LINES_TO_FACTOR[lines] || LINES_TO_FACTOR[270];
    // En pantallas bajas usa el mayor múltiplo entero que quepa (nunca más líneas que pixeles).
    var maxF = Math.floor(outH / ART_LINES);
    if (maxF < 1) return Math.max(64, outH);
    return ART_LINES * Math.min(f, maxF);
  }

  // ---------------------------------------------------------------------------------------
  // Pixeles de arte
  // ---------------------------------------------------------------------------------------

  // Geometría activa: (ox, oy) es dónde cae el pixel de arte (0, 0) y (ux, uy) cuánto mide.
  var G = { c: null, ox: 0, oy: 0, ux: 1, uy: 1 };
  function useGeo(g) { G.ox = g.ox; G.oy = g.oy; G.ux = g.ux; G.uy = g.uy; }

  function pr(x, y, w, h, col) {
    x = Math.round(x); y = Math.round(y);
    var x0 = Math.round(G.ox + x * G.ux), y0 = Math.round(G.oy + y * G.uy);
    var x1 = Math.round(G.ox + (x + w) * G.ux), y1 = Math.round(G.oy + (y + h) * G.uy);
    if (x1 <= x0 || y1 <= y0) return;
    G.c.fillStyle = col;
    G.c.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  // Sprite que mira a la derecha (d > 0) o a la izquierda (d < 0) desde su origen (x, y).
  function sp(x, y, d, dx, dy, w, h, col) {
    if (d >= 0) pr(Math.round(x) + dx, y + dy, w, h, col);
    else pr(Math.round(x) - dx - w + 1, y + dy, w, h, col);
  }
  function ell(cx, cy, rx, ry, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    rx = Math.max(0, Math.round(rx)); ry = Math.max(0, Math.round(ry));
    if (ry === 0) { pr(cx - rx, cy, rx * 2 + 1, 1, col); return; }
    for (var dy = -ry; dy <= ry; dy++) {
      var hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5)))));
      pr(cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }
  // Contorno de elipse (ondas en el agua).
  function ring(cx, cy, rx, ry, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var dx = -rx; dx <= rx; dx++) {
      var dy = Math.round(ry * Math.sqrt(Math.max(0, 1 - (dx * dx) / (rx * rx))));
      pr(cx + dx, cy - dy, 1, 1, col);
      if (dy) pr(cx + dx, cy + dy, 1, 1, col);
    }
  }
  // Alfa en escalones (nunca transiciones continuas).
  function stepA(a, n) { n = n || 4; return Math.round(clamp(a, 0, 1) * n) / n; }
  function rgba(c, a) { return rgbCss(c, stepA(a)); }
  // Color de un objeto bajo la luz de la escena: de noche se oscurece hacia azul igual que las
  // capas (`nocturno` en scripts/arte_lib.py).
  function shade(c, n) {
    if (n <= 0.02) return c;
    return [
      Math.round(lerp(c[0], c[0] * 0.40 + 10, n)),
      Math.round(lerp(c[1], c[1] * 0.44 + 14, n)),
      Math.round(lerp(c[2], c[2] * 0.58 + 36, n))
    ];
  }
  function lit(c, E) { return rgbCss(shade(c, E.n)); }
  function mixc(a, b, t) { return lerpRgb(a, b, clamp(t, 0, 1)); }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rng(r, def) {
    if (typeof r === "number") return r;
    if (Array.isArray(r) && r.length >= 2) return rnd(r[0], r[1]);
    return def;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function hash(a, b) {
    var s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }
  function cols(list, fallback) {
    if (!Array.isArray(list) || !list.length) return fallback;
    return list.map(function (c) { return hexToRgb(c, fallback[0]); });
  }

  // ---------------------------------------------------------------------------------------
  // Sprites
  // ---------------------------------------------------------------------------------------

  // Alas en "M" vistas de lado: pose 0 arriba, 1 extendidas, 2 abajo.
  function wings(x, y, f, span, col, tip, thick) {
    for (var k = 1; k <= span; k++) {
      var dy = f === 0 ? -Math.ceil(k * 0.6) : (f === 2 ? Math.ceil(k * 0.5) : (k >= span - 1 && span > 2 ? 1 : 0));
      var c = (tip && k >= span - (span > 5 ? 1 : 0)) ? tip : col;
      var th = (thick && k <= span / 2) ? thick : 1;
      pr(x - k, y + dy, 1, th, c);
      pr(x + k, y + dy, 1, th, c);
    }
  }
  var POSE = [0, 1, 2, 1];

  var BIRDS = {
    bird: { span: 2, col: [44, 44, 56], speed: 22, flap: 8 },
    crow: { span: 3, col: [30, 30, 38], speed: 20, flap: 6 },
    pigeon: { span: 3, col: [128, 132, 146], tip: [70, 74, 90], speed: 26, flap: 9 },
    gull: { span: 4, col: [244, 246, 250], tip: [60, 64, 76], speed: 18, flap: 4 },
    parrot: { span: 3, col: [214, 52, 44], tip: [40, 120, 200], speed: 24, flap: 9, tail: [240, 200, 60] },
    bat: { span: 3, col: [26, 22, 34], speed: 26, flap: 14 },
    pterosaur: { span: 7, col: [118, 92, 84], tip: [86, 64, 62], speed: 16, flap: 3, big: true },
    vulture: { span: 4, col: [40, 34, 34], tip: [20, 18, 20], speed: 12, flap: 2 }
  };

  function drawBird(b, E) {
    var k = BIRDS[b.k] || BIRDS.bird;
    var f = POSE[Math.floor(E.t * k.flap + b.ph) % 4];
    var col = lit(b.col || k.col, E), tip = k.tip ? lit(k.tip, E) : null;
    var x = Math.round(b.x), y = Math.round(b.y), d = b.vx >= 0 ? 1 : -1;
    if (k.big) {
      // Pterosaurio: cuerpo, cabeza con cresta y pico largo, alas anchas.
      wings(x, y, f, k.span, col, tip, 2);
      sp(x, y, d, -2, 0, 5, 1, col);
      sp(x, y, d, -1, 1, 3, 1, tip || col);
      sp(x, y, d, 3, -1, 2, 1, col);
      sp(x, y, d, 5, -1, 2, 1, lit([196, 160, 120], E));
      sp(x, y, d, 1, -2, 2, 1, col);
      sp(x, y, d, -4, 0, 2, 1, col);
      return;
    }
    wings(x, y, f, k.span, col, tip, 0);
    pr(x, y, 1, 1, col);
    if (k.span >= 3) sp(x, y, d, 1, 0, 1, 1, col);
    if (k.tail) sp(x, y, d, -2, 1, 2, 1, lit(k.tail, E));
    if (b.k === "bat") { pr(x, y - 1, 1, 1, col); }
  }

  // Criaturas grandes que cruzan el cielo de vez en cuando.
  var FLYERS = {
    dragon: function (f, E, cfg) {
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      var c = cfg.col || [190, 52, 40], cb = mixc(c, [255, 214, 120], 0.45), cd = mixc(c, [20, 10, 20], 0.45);
      var col = lit(c, E), belly = lit(cb, E), dark = lit(cd, E);
      var pose = POSE[Math.floor(E.t * 3 + f.ph) % 4];
      // Cola ondulante.
      for (var k = 0; k < 11; k++) {
        var ty = Math.round(Math.sin(E.t * 3 + k * 0.6) * (k / 5));
        sp(x, y, d, -5 - k, ty + (k > 6 ? 1 : 0), 1, k < 4 ? 2 : 1, col);
      }
      sp(x, y, d, -16, Math.round(Math.sin(E.t * 3 + 6.6) * 2), 2, 1, dark);
      // Cuerpo, panza, cuello y cabeza.
      sp(x, y, d, -5, -1, 10, 3, col);
      sp(x, y, d, -4, 1, 8, 1, belly);
      sp(x, y, d, 5, -2, 2, 2, col);
      sp(x, y, d, 7, -3, 3, 2, col);
      sp(x, y, d, 10, -2, 1, 1, col);
      sp(x, y, d, 8, -4, 1, 1, lit([240, 230, 200], E));
      sp(x, y, d, 9, -3, 1, 1, lit([255, 220, 80], E));
      sp(x, y, d, -2, 2, 1, 1, dark); sp(x, y, d, 3, 2, 1, 1, dark);
      // Alas: la lejana más oscura, la cercana encima.
      // Ala: membrana del hombro a la punta; la punta sube, se extiende o baja según la pose.
      var tip = [[-5, -10], [-7, -4], [-5, 5]][pose];
      for (var s = 0; s <= 9; s++) {
        var t = s / 9;
        var wx = Math.round(lerp(1, tip[0], t)), wy = Math.round(lerp(-1, tip[1], t));
        var wl = Math.max(1, Math.round(7 * (1 - t)));
        sp(x, y, d, wx - 1, wy, wl, 1, s === 9 || s % 3 === 0 ? dark : col);
      }
      if (cfg.fire && f.fire > 0) {
        var fl = Math.ceil(f.fire * 8);
        for (var j = 0; j < fl; j++) {
          var fc = j < 2 ? [255, 244, 180] : (j < 5 ? [255, 176, 60] : [230, 80, 40]);
          sp(x, y, d, 11 + j, -3 + Math.round(hash(j, Math.floor(E.t * 12)) * 2) - (j > 4 ? 0 : 0), 1, j > 2 ? 2 : 1, rgbCss(fc));
        }
      }
    },
    plane: function (f, E) {
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      var body = lit([236, 238, 244], E), wing = lit([170, 176, 190], E);
      sp(x, y, d, -5, 0, 11, 1, body);
      sp(x, y, d, -5, -2, 1, 2, body);
      sp(x, y, d, -1, 1, 3, 1, wing);
      sp(x, y, d, 6, 0, 1, 1, wing);
    },
    ship: function (f, E) {
      var x = Math.round(f.x), y = Math.round(f.y);
      pr(x - 5, y, 11, 1, lit([180, 186, 200], E));
      pr(x - 4, y + 1, 9, 1, lit([110, 116, 136], E));
      pr(x - 2, y - 2, 5, 2, lit([120, 220, 236], E));
      pr(x - 1, y - 3, 3, 1, lit([180, 240, 250], E));
    },
    manta: function (f, E, cfg) {
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      var c = cfg.col || [120, 220, 210], col = lit(c, E), dark = lit(mixc(c, [30, 20, 70], 0.5), E);
      for (var k = -7; k <= 7; k++) {
        var a = Math.abs(k);
        var wy = Math.round(Math.sin(E.t * 2.2 - a * 0.45) * a * 0.35);
        pr(x + k, y + wy, 1, a < 3 ? 3 : (a < 6 ? 2 : 1), a > 5 ? dark : col);
      }
      sp(x, y, d, 2, -1, 2, 1, col);
      for (var t = 1; t <= 6; t++) sp(x, y, d, -t - 1, 1 + Math.round(Math.sin(E.t * 3 + t) * 0.6), 1, 1, dark);
    },
    crane: function (f, E) {
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      var w = lit([246, 246, 240], E), k = lit([30, 30, 36], E);
      var pose = POSE[Math.floor(E.t * 2 + f.ph) % 4];
      wings(x, y, pose, 8, w, k, 2);
      sp(x, y, d, -3, 0, 6, 2, w);
      sp(x, y, d, 3, -1, 4, 1, w);
      sp(x, y, d, 7, -1, 2, 1, w);
      sp(x, y, d, 8, -2, 1, 1, lit([220, 40, 40], E));
      sp(x, y, d, 9, -1, 2, 1, lit([200, 170, 90], E));
      sp(x, y, d, -7, 1, 4, 1, k);
    },
    pterosaur: function (f, E) {
      drawBird({ x: f.x, y: f.y, vx: f.dir, k: "pterosaur", ph: f.ph, col: [126, 100, 90] }, E);
    },
    // Trineo con dos renos al galope; el de adelante lleva la nariz roja (luz en FLYER_LIGHTS).
    sleigh: function (f, E) {
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      var red = lit([200, 40, 44], E), redD = lit([140, 24, 34], E), gold = lit([236, 190, 70], E);
      var white = lit([246, 246, 240], E), skin = lit([240, 200, 160], E), sack = lit([150, 104, 64], E);
      var fur = lit([150, 98, 58], E), furD = lit([100, 64, 40], E), horn = lit([214, 190, 150], E), k = lit([40, 30, 30], E);
      // Trineo: costal, Santa y caja con su patín curvo.
      sp(x, y, d, -15, -5, 4, 3, sack); sp(x, y, d, -14, -6, 2, 1, sack);
      sp(x, y, d, -11, -6, 3, 3, red); sp(x, y, d, -10, -7, 2, 1, skin); sp(x, y, d, -9, -6, 1, 2, white);
      sp(x, y, d, -11, -8, 2, 1, red); sp(x, y, d, -12, -8, 1, 1, white);
      sp(x, y, d, -15, -2, 12, 3, red); sp(x, y, d, -15, -2, 12, 1, gold); sp(x, y, d, -3, -3, 1, 2, redD);
      sp(x, y, d, -14, 2, 13, 1, gold); sp(x, y, d, -1, 1, 1, 1, gold); sp(x, y, d, -13, 1, 1, 1, gold); sp(x, y, d, -5, 1, 1, 1, gold);
      // Riendas hasta el reno de adelante.
      for (var r = 0; r < 14; r++) sp(x, y, d, -2 + r, -3 + Math.round(r / 7), 1, 1, k);
      // Renos: cuerpo, patas que se alternan, cuello, cabeza y cuernos.
      var gal = Math.floor(E.t * 6 + f.ph) % 2;
      for (var n = 0; n < 2; n++) {
        var rx = 2 + n * 9;
        sp(x, y, d, rx, -3, 5, 2, fur); sp(x, y, d, rx, -1, 5, 1, furD);
        sp(x, y, d, rx + (gal ? 0 : 1), 0, 1, 2, furD); sp(x, y, d, rx + (gal ? 4 : 3), 0, 1, 2, furD);
        sp(x, y, d, rx + 4, -5, 1, 2, fur); sp(x, y, d, rx + 5, -6, 2, 2, fur);
        sp(x, y, d, rx + 4, -8, 1, 2, horn); sp(x, y, d, rx + 3, -9, 1, 1, horn); sp(x, y, d, rx + 6, -8, 1, 1, horn);
        sp(x, y, d, rx + 6, -6, 1, 1, k);
        if (n === 1) sp(x, y, d, rx + 7, -5, 1, 1, lit([214, 40, 40], E));
      }
    }
  };
  // Luces de los voladores (se pintan encima del tinte nocturno).
  var FLYER_LIGHTS = {
    plane: function (f, E, flash) {
      if (E.n < 0.3) return;
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      if (!flash || Math.floor(E.t * 1.5) % 2 === 0) sp(x, y, d, -5, -2, 1, 1, "#ff4a40");
      if (!flash || Math.floor(E.t * 2.5) % 3 === 0) sp(x, y, d, 0, 1, 1, 1, "#f4f8ff");
    },
    ship: function (f, E, flash) {
      var x = Math.round(f.x), y = Math.round(f.y);
      var p = flash ? Math.floor(E.t * 6) % 3 : 0;
      for (var i = 0; i < 3; i++) pr(x - 4 + i * 4, y + 1, 1, 1, i === p ? "#fff6a0" : "#7cf0ff");
    },
    sleigh: function (f, E, flash) {
      if (E.n < 0.3) return;
      var x = Math.round(f.x), y = Math.round(f.y), d = f.dir;
      var on = !flash || Math.floor(E.t * 1.2) % 3 !== 0;
      sp(x, y, d, 18, -5, 1, 1, on ? "#ff4a3c" : "#c83a34");
      if (on) { sp(x, y, d, 19, -5, 1, 1, "rgba(255,80,60,0.45)"); sp(x, y, d, 18, -6, 1, 1, "rgba(255,80,60,0.3)"); sp(x, y, d, 18, -4, 1, 1, "rgba(255,80,60,0.3)"); }
    }
  };

  var PEOPLE = {
    tops: [[200, 72, 60], [62, 112, 182], [232, 182, 62], [92, 152, 92], [152, 92, 172], [238, 238, 232], [52, 50, 62], [236, 120, 150]],
    bottoms: [[50, 60, 92], [72, 60, 50], [34, 34, 44], [122, 102, 82], [80, 80, 96]],
    skins: [[240, 202, 162], [204, 152, 112], [152, 102, 72], [112, 76, 52]],
    hair: [[42, 30, 24], [92, 60, 30], [22, 22, 24], [182, 140, 82], [206, 206, 206]]
  };
  function personColors(kind, palette) {
    var p = {
      top: pick(palette || PEOPLE.tops), bottom: pick(PEOPLE.bottoms),
      skin: pick(PEOPLE.skins), hair: pick(PEOPLE.hair)
    };
    if (kind === "caveman") { p.top = pick([[150, 102, 62], [122, 84, 54], [176, 136, 92]]); p.bottom = p.skin; p.hair = pick([[42, 30, 24], [92, 60, 30]]); }
    else if (kind === "astronaut") { p.top = [236, 238, 242]; p.bottom = [190, 194, 204]; p.hair = [236, 238, 242]; p.skin = [70, 110, 170]; }
    else if (kind === "knight") { p.top = [168, 172, 184]; p.bottom = [120, 124, 138]; p.hair = [168, 172, 184]; p.skin = [60, 62, 72]; p.plume = pick([[200, 40, 40], [40, 90, 200], [230, 190, 50]]); }
    else if (kind === "monk") { p.top = pick([[226, 128, 40], [196, 76, 40]]); p.bottom = p.top; p.hair = p.skin; }
    else if (kind === "alien") { p.skin = pick([[120, 222, 142], [150, 200, 250]]); p.hair = p.skin; p.top = pick([[142, 82, 182], [70, 50, 120], [230, 120, 200]]); p.bottom = [60, 40, 90]; }
    else {
      var r = Math.random();
      if (r < 0.15) p.hat = pick([[216, 184, 108], [60, 60, 70], [180, 60, 50]]);
      else if (r < 0.45) p.long = true;
      if (Math.random() < 0.3) p.skirt = true;
      if (Math.random() < 0.3) p.bag = pick([[120, 80, 60], [60, 60, 70], [200, 160, 90]]);
    }
    return p;
  }

  // Persona de 3×8 pixeles con los pies en (x, y).
  function drawPerson(p, E) {
    var d = p.dir, hop = p.hop > 0 ? Math.round(Math.sin((1 - p.hop / 0.5) * Math.PI) * 3) : 0;
    var X = Math.round(p.x) - 1, Y = Math.round(p.y) - 7 - hop;
    var f = p.pause > 0 || hop ? 0 : Math.floor(p.dist / 2.5) % 2;
    var c = p.c, hair = lit(c.hair, E), skin = lit(c.skin, E), top = lit(c.top, E), bot = lit(c.bottom, E);
    sp(X, Y, d, 0, 0, 3, 1, hair);
    sp(X, Y, d, 0, 1, 1, 1, hair);
    sp(X, Y, d, 1, 1, 2, 1, skin);
    if (p.kind === "astronaut") sp(X, Y, d, -1, 2, 1, 3, lit([150, 154, 166], E));
    if (p.kind === "knight") { sp(X, Y, d, 1, -1, 1, 1, lit(c.plume, E)); sp(X, Y, d, 3, -2, 1, 8, lit([120, 100, 80], E)); }
    if (p.kind === "caveman") sp(X, Y, d, 3, -2, 1, 7, lit([122, 92, 60], E));
    if (p.kind === "alien") { sp(X, Y, d, 1, -1, 1, 1, skin); sp(X, Y, d, 1, -2, 1, 1, lit([255, 240, 120], E)); }
    sp(X, Y, d, 0, 2, 3, 3, top);
    if (p.wave > 0) { sp(X, Y, d, 3, 1 + (Math.floor(E.t * 6) % 2), 1, 2, skin); }
    else if (f) sp(X, Y, d, 3, 3, 1, 1, skin);
    else sp(X, Y, d, -1, 3, 1, 1, skin);
    sp(X, Y, d, 0, 5, 3, 1, bot);
    if (p.kind === "monk") { sp(X, Y, d, 0, 6, 3, 1, bot); sp(X, Y, d, f ? 0 : 2, 7, 1, 1, skin); }
    else if (f) sp(X, Y, d, 1, 6, 1, 2, bot);
    else { sp(X, Y, d, 0, 6, 1, 2, bot); sp(X, Y, d, 2, 6, 1, 2, bot); }
  }
  // Persona grande (5×13, como la gente de Pixel City) para escenas cercanas: calles, andenes.
  function drawPersonBig(p, E) {
    var d = p.dir, hop = p.hop > 0 ? Math.round(Math.sin((1 - p.hop / 0.5) * Math.PI) * 4) : 0;
    var X = Math.round(p.x) - 2, Y = Math.round(p.y) - 12 - hop;
    var f = p.pause > 0 || hop ? 0 : Math.floor(p.dist / 2.5) % 4;
    var c = p.c, hair = lit(c.hair, E), skin = lit(c.skin, E), top = lit(c.top, E), bot = lit(c.bottom, E);
    var shoe = lit([40, 36, 44], E);
    // Cabeza.
    if (c.hat) { sp(X, Y, d, 0, 0, 5, 1, lit(c.hat, E)); sp(X, Y, d, 1, -1, 3, 1, lit(c.hat, E)); }
    else sp(X, Y, d, 1, 0, 3, 1, hair);
    sp(X, Y, d, 1, 1, 1, 2, hair);
    sp(X, Y, d, 2, 1, 2, 2, skin);
    if (c.long) sp(X, Y, d, 1, 3, 1, 2, hair);
    // Torso y brazos.
    sp(X, Y, d, 1, 3, 3, 5, top);
    if (p.wave > 0) { sp(X, Y, d, 4, 1, 1, 3, top); sp(X, Y, d, 4 + Math.floor(E.t * 6) % 2, 0, 1, 1, skin); }
    else {
      var sw = [1, 0, -1, 0][f];
      if (sw === 1) { sp(X, Y, d, 4, 4, 1, 2, top); sp(X, Y, d, 4, 6, 1, 1, skin); }
      else if (sw === -1) { sp(X, Y, d, 0, 4, 1, 2, top); sp(X, Y, d, 0, 6, 1, 1, skin); }
      else sp(X, Y, d, 3, 7, 1, 1, skin);
    }
    if (c.bag) sp(X, Y, d, 0, 5, 1, 2, lit(c.bag, E));
    // Piernas.
    if (c.skirt) { sp(X, Y, d, 0, 8, 5, 2, bot); bot = skin; }
    else sp(X, Y, d, 1, 8, 3, 1, bot);
    if (f === 0 || f === 2) {
      sp(X, Y, d, f === 0 ? 0 : 1, 9, 1, 3, bot); sp(X, Y, d, 3, 9, 1, 3, bot);
      sp(X, Y, d, f === 0 ? 0 : 1, 12, 1, 1, shoe); sp(X, Y, d, 3, 12, 2, 1, shoe);
    } else {
      sp(X, Y, d, 2, 9, 1, 3, bot); sp(X, Y, d, 2, 12, 2, 1, shoe);
    }
  }
  function drawRabbit(p, E) {
    var d = p.dir, hop = p.pause > 0 ? 0 : Math.round(Math.abs(Math.sin(p.dist * 0.5)) * 2);
    var X = Math.round(p.x), Y = Math.round(p.y) - hop;
    var c = lit(p.c.top, E), dk = lit(mixc(p.c.top, [40, 30, 30], 0.35), E);
    sp(X, Y, d, -2, -2, 4, 2, c);
    sp(X, Y, d, 1, -3, 2, 2, c);
    sp(X, Y, d, 1, -5, 1, 2, dk);
    sp(X, Y, d, -3, -2, 1, 1, lit([246, 246, 246], E));
    sp(X, Y, d, 2, -3, 1, 1, lit([30, 20, 20], E));
  }
  function drawRover(p, E) {
    var d = p.dir, X = Math.round(p.x), Y = Math.round(p.y);
    sp(X, Y, d, -4, -4, 9, 2, lit([228, 230, 236], E));
    sp(X, Y, d, -3, -5, 4, 1, lit([200, 204, 214], E));
    sp(X, Y, d, -2, -7, 1, 2, lit([140, 144, 156], E));
    sp(X, Y, d, 2, -5, 2, 1, lit([90, 150, 210], E));
    for (var i = 0; i < 3; i++) sp(X, Y, d, -4 + i * 3 + (Math.floor(p.dist) % 2 ? 0 : 0), -2, 2, 2, lit([40, 40, 48], E));
  }
  function drawCamel(p, E) {
    var d = p.dir, X = Math.round(p.x), Y = Math.round(p.y);
    var f = p.pause > 0 ? 0 : Math.floor(p.dist / 2) % 2;
    var col = lit([178, 128, 82], E), s = lit([134, 92, 62], E);
    sp(X, Y, d, -5, -10, 10, 4, col);
    sp(X, Y, d, -3, -12, 5, 2, col);
    sp(X, Y, d, -2, -13, 3, 1, col);
    sp(X, Y, d, -2, -12, 4, 1, lit([186, 60, 50], E));
    sp(X, Y, d, 5, -12, 2, 4, col);
    sp(X, Y, d, 6, -15, 2, 3, col);
    sp(X, Y, d, 7, -16, 3, 2, col);
    sp(X, Y, d, 9, -15, 1, 1, s);
    sp(X, Y, d, -6, -9, 1, 3, s);
    var legs = f ? [-4, -1, 2, 4] : [-3, -2, 3, 5];
    for (var i = 0; i < 4; i++) sp(X, Y, d, legs[i], -6, 1, 6, i % 2 ? s : col);
  }
  var WALKERS = { camel: drawCamel, person: drawPerson, caveman: drawPerson, astronaut: drawPerson, knight: drawPerson, monk: drawPerson, alien: drawPerson, rabbit: drawRabbit, rover: drawRover };

  // Embarcaciones con la línea de flotación en y.
  var BOATS = {
    gondola: function (b, E, f) {
      var x = Math.round(b.x), y = Math.round(b.y), d = b.dir;
      var k = lit([22, 20, 26], E), k2 = lit([44, 40, 50], E);
      sp(x, y, d, -7, -1, 15, 1, k);
      sp(x, y, d, -6, 0, 13, 1, k2);
      sp(x, y, d, 8, -2, 1, 1, k); sp(x, y, d, 8, -3, 1, 1, k); sp(x, y, d, 9, -4, 1, 1, lit([210, 214, 222], E));
      sp(x, y, d, -8, -2, 1, 1, k);
      sp(x, y, d, -1, -2, 5, 1, lit([170, 40, 50], E));
      sp(x, y, d, 0, -4, 1, 1, lit(b.c.hair, E)); sp(x, y, d, 0, -3, 1, 1, lit(b.c.top, E));
      sp(x, y, d, 2, -4, 1, 1, lit(b.c2.hair, E)); sp(x, y, d, 2, -3, 1, 1, lit(b.c2.top, E));
      // Gondolero de rayas con su remo.
      sp(x, y, d, -5, -3, 1, 2, k);
      for (var i = 0; i < 3; i++) sp(x, y, d, -5, -6 + i, 1, 1, i % 2 ? lit([34, 40, 90], E) : lit([240, 240, 240], E));
      sp(x, y, d, -5, -7, 1, 1, lit([230, 190, 150], E));
      sp(x, y, d, -6, -8, 3, 1, lit([220, 190, 110], E));
      var oar = f ? [[-6, -5], [-7, -4], [-8, -3], [-9, -2], [-10, -1]] : [[-6, -5], [-6, -4], [-7, -3], [-7, -2], [-8, -1]];
      for (var j = 0; j < oar.length; j++) sp(x, y, d, oar[j][0], oar[j][1], 1, 1, lit([120, 90, 60], E));
    },
    rowboat: function (b, E, f) {
      var x = Math.round(b.x), y = Math.round(b.y), d = b.dir;
      sp(x, y, d, -4, -1, 9, 1, lit(b.hull || [150, 90, 50], E));
      sp(x, y, d, -3, 0, 7, 1, lit([96, 60, 36], E));
      sp(x, y, d, -1, -4, 1, 1, lit(b.c.hair, E));
      sp(x, y, d, -1, -3, 2, 2, lit(b.c.top, E));
      sp(x, y, d, 2, -3, 1, 2, lit(b.c2.top, E)); sp(x, y, d, 2, -4, 1, 1, lit(b.c2.hair, E));
      var oc = lit([180, 140, 90], E);
      if (f) { sp(x, y, d, -3, -2, 1, 1, oc); sp(x, y, d, -4, -1, 1, 1, oc); }
      else { sp(x, y, d, 0, -2, 1, 1, oc); sp(x, y, d, 1, -1, 1, 1, oc); }
    },
    sail: function (b, E) {
      var x = Math.round(b.x), y = Math.round(b.y), d = b.dir;
      sp(x, y, d, -5, -1, 11, 1, lit(b.hull || [190, 60, 50], E));
      sp(x, y, d, -4, 0, 9, 1, lit([70, 50, 50], E));
      sp(x, y, d, 0, -13, 1, 12, lit([120, 90, 60], E));
      var sail = lit([246, 244, 236], E), sail2 = lit([214, 214, 210], E);
      for (var r = 0; r < 10; r++) sp(x, y, d, 1, -12 + r, Math.floor(r * 0.6) + 1, 1, r > 7 ? sail2 : sail);
      for (var q = 0; q < 7; q++) sp(x, y, d, -1 - Math.floor(q * 0.6), -9 + q, Math.floor(q * 0.6) + 1, 1, sail2);
      sp(x, y, d, 0, -14, 2, 1, lit([220, 50, 50], E));
    },
    canoe: function (b, E, f) {
      var x = Math.round(b.x), y = Math.round(b.y), d = b.dir;
      sp(x, y, d, -5, -1, 11, 1, lit(b.hull || [176, 112, 60], E));
      sp(x, y, d, -4, 0, 9, 1, lit([110, 70, 40], E));
      var pp = [b.c, b.c2];
      for (var i = 0; i < 2; i++) {
        var px = -3 + i * 5;
        sp(x, y, d, px, -4, 1, 1, lit(pp[i].hair, E));
        sp(x, y, d, px, -3, 1, 2, lit(pp[i].top, E));
        sp(x, y, d, px + (f === i % 2 ? 1 : -1), -2, 1, 2, lit([200, 170, 120], E));
      }
    },
    swan: function (b, E) {
      var x = Math.round(b.x), y = Math.round(b.y), d = b.dir;
      var w = lit([248, 248, 244], E), s = lit([214, 216, 224], E);
      sp(x, y, d, -2, -2, 5, 2, w);
      sp(x, y, d, -1, -1, 4, 1, s);
      sp(x, y, d, -3, -3, 1, 1, w);
      sp(x, y, d, 2, -5, 1, 3, w);
      sp(x, y, d, 2, -6, 2, 1, w);
      sp(x, y, d, 4, -6, 1, 1, lit([236, 120, 40], E));
    },
    swimmer: function (b, E, f) {
      var x = Math.round(b.x), y = Math.round(b.y), d = b.dir;
      sp(x, y, d, 0, -2, 2, 1, lit(b.c.hair, E));
      sp(x, y, d, 0, -1, 2, 1, lit(b.c.skin, E));
      sp(x, y, d, f ? 2 : -1, -2, 1, 1, lit(b.c.skin, E));
    }
  };

  // ---------------------------------------------------------------------------------------
  // Actores de vida (pack.json → scene.life)
  // ---------------------------------------------------------------------------------------
  // Cada actor: { layer, step(dt, E), draw(E), light?(E), tap?(x, y, E), sky?(x, y, E), prio }
  // `tap` responde a toques sobre algo concreto (gente, agua, humo...). Si nadie lo toma, el
  // toque cae al cielo: el actor con `sky` y mayor `prio` decide (fuegos, estrella fugaz,
  // dragón, parvada).

  var ACTORS = {};

  ACTORS.flock = function (d) {
    var kind = d.kind || "bird", ys = d.y || [30, 140], every = d.every || [8, 25];
    var birds = [], wait = rnd(1, every[0]);
    function spawn(E, x0, y0, burst) {
      var k = kind;
      if (E.n > 0.6) {
        if (d.night === "bats") k = "bat";
        else if (kind !== "bat" && !burst) return;
      }
      var info = BIRDS[k] || BIRDS.bird;
      var n = burst ? 6 : Math.round(rng(d.n, 5));
      var dir = x0 === undefined ? (Math.random() < 0.5 ? 1 : -1) : 0;
      var sx = x0 === undefined ? (dir > 0 ? -14 : ART_W + 14) : x0;
      var sy = y0 === undefined ? rnd(ys[0], ys[1]) : y0;
      var spd = info.speed * (d.speed || 1);
      for (var i = 0; i < n; i++) {
        var row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
        if (burst) {
          var a = rnd(-Math.PI * 0.95, -Math.PI * 0.05);
          birds.push({ x: sx + rnd(-3, 3), y: sy + rnd(-2, 2), vx: Math.cos(a) * spd * 1.4, vy: Math.sin(a) * spd, k: k, ph: rnd(0, 4), col: d.col ? hexToRgb(d.col) : null });
        } else {
          birds.push({ x: sx - dir * (row * (info.span * 2 + 2) + rnd(0, 2)), y: sy + side * row * 2 + rnd(-1, 1), vx: dir * spd * rnd(0.95, 1.05), vy: 0, k: k, ph: rnd(0, 4), col: d.col ? hexToRgb(d.col) : null });
        }
      }
    }
    return {
      layer: d.layer || "sky", prio: 1,
      step: function (dt, E) {
        for (var i = birds.length - 1; i >= 0; i--) {
          var b = birds[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vy *= Math.max(0, 1 - dt * 1.2);
          if (b.k === "bat") b.y += Math.sin(E.t * 9 + b.ph * 3) * dt * 14;
          if (b.x < -40 || b.x > ART_W + 40 || b.y < -20) birds.splice(i, 1);
        }
        if (!birds.length) {
          wait -= dt;
          if (wait <= 0 && E.weather.rain < 0.5 && !E.weather.storm) {
            spawn(E);
            wait = rng(every, 15);
          }
        }
      },
      draw: function (E) { for (var i = 0; i < birds.length; i++) drawBird(birds[i], E); },
      sky: function (x, y, E) { spawn(E, x, y, true); return true; }
    };
  };

  ACTORS.flyer = function (d) {
    var kind = d.sprite || "dragon", ys = d.y || [40, 120], every = d.every || [30, 90];
    var f = null, wait = rng(d.first, rnd(every[0] * 0.2, every[0] * 0.6));
    function ok(E) {
      if (kind === "crane") return E.n < 0.5;
      if (d.when === "night") return E.n > 0.5;
      if (d.when === "day") return E.n < 0.5;
      return true;
    }
    function launch(E, yy) {
      var dir = Math.random() < 0.5 ? 1 : -1;
      f = { x: dir > 0 ? -30 : ART_W + 30, y: yy === undefined ? rnd(ys[0], ys[1]) : yy, dir: dir, t: 0, ph: rnd(0, 4), fire: 0, y0: 0 };
      f.y0 = f.y;
      f.fireAt = d.fire ? rnd(1.5, 5) : -1;
    }
    return {
      layer: d.layer || "sky", prio: d.prio || 3,
      step: function (dt, E) {
        if (f) {
          f.t += dt;
          f.x += f.dir * (d.speed || 28) * dt;
          f.y = f.y0 + Math.sin(f.t * 0.7) * (d.bob || 4);
          if (f.fireAt > 0 && f.t > f.fireAt) { f.fire = 1; f.fireAt = f.t + rnd(5, 9); }
          if (f.fire > 0) f.fire = Math.max(0, f.fire - dt * 0.7);
          if (f.x < -50 || f.x > ART_W + 50) { f = null; wait = rng(every, 60); }
        } else {
          wait -= dt;
          if (wait <= 0) { if (ok(E)) launch(E); else wait = 20; }
        }
      },
      draw: function (E) {
        if (!f) return;
        (FLYERS[kind] || FLYERS.dragon)(f, E, { col: d.col ? hexToRgb(d.col) : null, fire: d.fire });
        if (FLYER_LIGHTS[kind]) FLYER_LIGHTS[kind](f, E, !E.noflash);
      },
      sky: function (x, y, E) {
        if (f) { if (d.fire) f.fire = 1; return !!d.fire; }
        if (d.when && !ok(E)) return false;
        launch(E, clamp(y, ys[0], ys[1]));
        if (d.fire) f.fireAt = 1;
        return true;
      }
    };
  };

  ACTORS.walkers = function (d) {
    var kind = d.kind || "person", xs = d.x || [0, ART_W], n = d.n || 3;
    var spd = d.speed || (kind === "rabbit" ? 10 : (kind === "rover" || kind === "camel" ? 5 : 7));
    var ppl = [];
    var palette = d.colors ? cols(d.colors, PEOPLE.tops) : null;
    for (var i = 0; i < n; i++) {
      ppl.push({
        kind: kind, x: rnd(xs[0], xs[1]), y: Math.round(rng(d.y, 300)), dir: Math.random() < 0.5 ? 1 : -1,
        v: spd * rnd(0.75, 1.2), pause: rnd(0, 2), dist: 0, hop: 0, wave: 0,
        c: kind === "rabbit" ? { top: pick([[206, 196, 184], [150, 112, 80], [236, 236, 236]]) } : personColors(kind, palette)
      });
    }
    function visible(E) {
      if (d.night === "hide" && E.n > 0.6) return Math.ceil(n * 0.34);
      if (kind === "rabbit" && E.n > 0.6) return 0;
      return n;
    }
    return {
      layer: d.layer || "mid",
      step: function (dt, E) {
        for (var i = 0; i < ppl.length; i++) {
          var p = ppl[i];
          if (p.hop > 0) p.hop = Math.max(0, p.hop - dt);
          if (p.wave > 0) p.wave = Math.max(0, p.wave - dt);
          if (p.pause > 0) { p.pause -= dt; continue; }
          var m = p.v * dt * (E.weather.rain > 0.3 ? 1.4 : 1);
          p.x += p.dir * m;
          p.dist += m;
          if (p.x < xs[0]) { p.x = xs[0]; p.dir = 1; }
          if (p.x > xs[1]) { p.x = xs[1]; p.dir = -1; }
          if (Math.random() < dt * (kind === "rabbit" ? 0.5 : 0.07)) {
            p.pause = rnd(0.8, kind === "rabbit" ? 2.5 : 4);
            if (Math.random() < 0.4) p.dir = -p.dir;
          }
        }
      },
      draw: function (E) {
        var v = visible(E), fn = d.size === 2 && kind === "person" ? drawPersonBig : (WALKERS[kind] || drawPerson);
        for (var i = 0; i < v; i++) fn(ppl[i], E);
      },
      light: function (E) {
        if (!d.lantern || E.n < 0.5) return;
        var v = visible(E);
        for (var i = 0; i < v; i++) {
          var p = ppl[i], big = d.size === 2;
          var X = Math.round(p.x) - (big ? 2 : 1), Y = Math.round(p.y) - (big ? 12 : 7);
          sp(X, Y, p.dir, big ? 5 : 3, big ? 6 : 4, 1, 2, "#ffd27a");
          sp(X, Y, p.dir, big ? 4 : 2, big ? 5 : 3, 3, 4, "rgba(255,200,110,0.25)");
        }
      },
      tap: function (x, y, E) {
        var v = visible(E);
        for (var i = 0; i < v; i++) {
          var p = ppl[i];
          if (Math.abs(p.x - x) < (d.size === 2 ? 8 : 6) && y > p.y - (d.size === 2 ? 18 : 12) && y < p.y + 3) {
            p.hop = 0.5; p.wave = 1.6; p.pause = Math.max(p.pause, 1.6);
            return true;
          }
        }
        return false;
      }
    };
  };

  ACTORS.boats = function (d) {
    var kind = d.kind || "rowboat", xs = d.x || [-20, ART_W + 20], n = d.n || 1;
    var list = [];
    for (var i = 0; i < n; i++) {
      list.push({
        x: rnd(xs[0], xs[1]), y: Math.round(rng(d.y, 300)), dir: Math.random() < 0.5 ? 1 : -1,
        v: (d.speed || (kind === "sail" ? 4 : 6)) * rnd(0.7, 1.2), pause: 0,
        c: personColors("person"), c2: personColors("person"),
        hull: d.hull ? hexToRgb(d.hull) : null
      });
    }
    var foam = hexToRgb(d.foam, [226, 240, 250]);
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          if (b.pause > 0) { b.pause -= dt; continue; }
          b.x += b.dir * b.v * dt;
          if (b.x < xs[0]) { b.x = xs[0]; b.dir = 1; b.pause = rnd(2, 8); }
          if (b.x > xs[1]) { b.x = xs[1]; b.dir = -1; b.pause = rnd(2, 8); }
          if (kind === "swan" && Math.random() < dt * 0.05) b.pause = rnd(2, 6);
        }
      },
      draw: function (E) {
        var f = Math.floor(E.t * 2) % 2;
        var fc = rgba(shade(foam, E.n), 0.75);
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          (BOATS[kind] || BOATS.rowboat)(b, E, f);
          if (b.pause <= 0) {
            for (var k = 1; k <= 3; k++) if ((Math.floor(E.t * 4) + k) % 2) sp(b.x, b.y, b.dir, -6 - k * 3, 0, 2, 1, fc);
          }
          sp(b.x, b.y, b.dir, -4, 1, 8, 1, rgba(shade([20, 30, 50], E.n), 0.25));
        }
      },
      light: function (E) {
        if (E.n < 0.5 || kind === "swan" || kind === "swimmer") return;
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          sp(b.x, b.y, b.dir, kind === "gondola" ? 7 : 4, -3, 1, 1, "#ffd27a");
          sp(b.x, b.y, b.dir, kind === "gondola" ? 7 : 4, 1, 1, 2, "rgba(255,200,110,0.5)");
        }
      },
      tap: function (x, y) {
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          if (Math.abs(b.x - x) < 12 && Math.abs(b.y - 3 - y) < 10) { b.dir = -b.dir; b.pause = 0; return true; }
        }
        return false;
      }
    };
  };

  ACTORS.fish = function (d) {
    var xs = d.x || [0, ART_W], ys = d.y || [300, 340], every = d.every || [4, 12];
    var jumps = [], ripples = [], drops = [], wait = rng(every, 6);
    var fc = hexToRgb(d.col, [236, 160, 70]), wc = hexToRgb(d.foam, [226, 242, 252]);
    function ripple(x, y) { ripples.push({ x: x, y: y, a: 0 }); }
    function splash(x, y) { for (var i = 0; i < 4; i++) drops.push({ x: x + rnd(-1, 1), y: y - 1, vx: rnd(-8, 8), vy: rnd(-22, -12), a: 0 }); }
    function jump(x, y) {
      var dir = Math.random() < 0.5 ? 1 : -1;
      jumps.push({ x0: x, y0: y, dir: dir, h: rnd(6, 12), len: rnd(8, 14), t: 0, dur: rnd(0.8, 1.2) });
      ripple(x, y); splash(x, y);
    }
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        wait -= dt;
        if (wait <= 0) { jump(rnd(xs[0], xs[1]), Math.round(rnd(ys[0], ys[1]))); wait = rng(every, 8); }
        for (var i = jumps.length - 1; i >= 0; i--) {
          var j = jumps[i];
          j.t += dt / j.dur;
          if (j.t >= 1) { ripple(j.x0 + j.dir * j.len, j.y0); splash(j.x0 + j.dir * j.len, j.y0); jumps.splice(i, 1); }
        }
        for (var r = ripples.length - 1; r >= 0; r--) { ripples[r].a += dt / 1.6; if (ripples[r].a >= 1) ripples.splice(r, 1); }
        for (var k = drops.length - 1; k >= 0; k--) {
          var p = drops[k];
          p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt;
          if (p.a > 0.6) drops.splice(k, 1);
        }
      },
      draw: function (E) {
        var w = shade(wc, E.n * 0.7);
        for (var r = 0; r < ripples.length; r++) {
          var R = ripples[r], rx = 1 + Math.floor(R.a * 7);
          ring(R.x, R.y, rx, Math.max(1, Math.round(rx / 3)), rgba(w, 0.8 * (1 - R.a)));
        }
        var col = lit(fc, E), dark = lit(mixc(fc, [40, 40, 60], 0.4), E);
        for (var i = 0; i < jumps.length; i++) {
          var j = jumps[i], x = j.x0 + j.dir * j.len * j.t, y = j.y0 - j.h * 4 * j.t * (1 - j.t);
          var up = j.t < 0.5 ? -1 : 1;
          sp(x, y, j.dir, 0, 0, 2, 1, col);
          sp(x, y, j.dir, -1, -up, 1, 1, dark);
          sp(x, y, j.dir, 2, up, 1, 1, col);
        }
        var dc = rgbCss(w);
        for (var k = 0; k < drops.length; k++) pr(drops[k].x, drops[k].y, 1, 1, dc);
      },
      tap: function (x, y) {
        if (x < xs[0] - 4 || x > xs[1] + 4 || y < ys[0] - 3 || y > ys[1] + 3) return false;
        jump(x, Math.round(clamp(y, ys[0], ys[1])));
        return true;
      }
    };
  };

  ACTORS.smoke = function (d) {
    var puffs = [], acc = 0, rate = d.rate || 0.8, size = d.size || 2, life = d.life || 6;
    var col = hexToRgb(d.col, [210, 210, 214]);
    function puff(burst) {
      puffs.push({ x: d.x + rnd(-1, 1), y: d.y, r: size * rnd(0.6, 1), a: 0, life: life * rnd(0.8, 1.2), vy: -(d.rise || 4) * rnd(0.8, 1.3) * (burst ? 2.2 : 1), vx: (d.wind || 2) * rnd(0.6, 1.4) + (burst ? rnd(-4, 4) : 0) });
    }
    return {
      layer: d.layer || "mid",
      step: function (dt, E) {
        acc += dt * rate * (E.weather.rain > 0.4 ? 0.5 : 1);
        while (acc >= 1) { acc -= 1; puff(false); }
        for (var i = puffs.length - 1; i >= 0; i--) {
          var p = puffs[i];
          p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= Math.max(0, 1 - dt * 0.15);
          p.r += dt * (d.grow || 0.7);
          if (p.a > p.life) puffs.splice(i, 1);
        }
      },
      draw: function (E) {
        var c = shade(col, E.n), hi = shade(mixc(col, [255, 255, 255], 0.35), E.n);
        for (var i = 0; i < puffs.length; i++) {
          var p = puffs[i], a = 1 - p.a / p.life;
          if (a <= 0.05) continue;
          ell(p.x, p.y, p.r, p.r * 0.8, rgba(c, a * 0.9));
          if (p.r > 2) ell(p.x - 1, p.y - 1, p.r * 0.5, p.r * 0.4, rgba(hi, a * 0.9));
        }
      },
      tap: function (x, y) {
        if (Math.abs(x - d.x) < 14 && y > d.y - 30 && y < d.y + 8) {
          for (var i = 0; i < 6; i++) puff(true);
          return true;
        }
        return false;
      }
    };
  };

  // Lenguas de fuego que parpadean sobre una fogata pintada, con chispas.
  ACTORS.flame = function (d) {
    var sparks = [], w = d.w || 3;
    function spark(n) {
      for (var i = 0; i < n; i++) sparks.push({ x: d.x + rnd(-w, w), y: d.y - rnd(2, w * 2), vx: rnd(-4, 4), vy: rnd(-22, -10), a: 0, life: rnd(0.8, 1.8) });
    }
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        if (Math.random() < dt * 2) spark(1);
        for (var i = sparks.length - 1; i >= 0; i--) {
          var s = sparks[i];
          s.a += dt; s.x += (s.vx + Math.sin(s.a * 9) * 6) * dt; s.y += s.vy * dt;
          if (s.a > s.life) sparks.splice(i, 1);
        }
      },
      draw: function () {},
      light: function (E) {
        var ph = Math.floor(E.t * 9);
        for (var i = -w; i <= w; i++) {
          var h = Math.round((w + 1 - Math.abs(i)) * 2.2 + hash(ph, i) * 3 - 1);
          if (h <= 0) continue;
          pr(d.x + i, d.y - h, 1, h, "#e2502a");
          var h2 = Math.round(h * 0.65);
          if (h2 > 0) pr(d.x + i, d.y - h2, 1, h2, "#ffa83a");
          var h3 = Math.round(h * 0.3);
          if (h3 > 0 && Math.abs(i) < w) pr(d.x + i, d.y - h3, 1, h3, "#fff2a8");
        }
        for (var k = 0; k < sparks.length; k++) {
          var s = sparks[k];
          pr(s.x, s.y, 1, 1, s.a / s.life < 0.5 ? "#ffd070" : "#e0602a");
        }
      },
      tap: function (x, y) {
        if (Math.abs(x - d.x) < w + 8 && y > d.y - 20 && y < d.y + 6) { spark(14); return true; }
        return false;
      }
    };
  };

  // Chispas que suben de la lava o de las brasas.
  ACTORS.embers = function (d) {
    var src = d.pts || [], list = [], rate = d.rate || 3;
    function emit(s, n) {
      for (var i = 0; i < n; i++) list.push({ x: s[0] + rnd(-(s[2] || 4), s[2] || 4), y: s[1], vx: rnd(-3, 3), vy: rnd(-16, -6), a: 0, life: rnd(1, 2.6) });
    }
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        for (var k = 0; k < src.length; k++) if (Math.random() < dt * rate / src.length * src.length) emit(src[k], 1);
        for (var i = list.length - 1; i >= 0; i--) {
          var e = list[i];
          e.a += dt; e.x += (e.vx + Math.sin(e.a * 5 + i) * 4) * dt; e.y += e.vy * dt;
          if (e.a > e.life) list.splice(i, 1);
        }
      },
      draw: function () {},
      light: function () {
        for (var i = 0; i < list.length; i++) {
          var e = list[i], t = e.a / e.life;
          pr(e.x, e.y, 1, 1, t < 0.4 ? "#ffe08a" : (t < 0.75 ? "#ff9a3c" : "rgba(220,70,40,0.75)"));
        }
      },
      tap: function (x, y) {
        for (var k = 0; k < src.length; k++) {
          var s = src[k];
          if (Math.abs(x - s[0]) < (s[2] || 4) + 10 && Math.abs(y - s[1]) < 24) { emit(s, 16); return true; }
        }
        return false;
      }
    };
  };

  ACTORS.meteors = function (d) {
    var ys = d.y || [10, 120], list = [], rate = d.rate || 1.2;
    function shoot(x, y) {
      var dir = x < ART_W / 2 ? 1 : -1;
      list.push({ x: x, y: y, vx: dir * rnd(70, 120), vy: rnd(25, 45), a: 0, life: rnd(0.6, 1.1) });
    }
    return {
      layer: "sky", prio: 4,
      step: function (dt, E) {
        if (E.n > 0.6 && E.weather.cloud < 0.7 && Math.random() < dt * rate / 60) shoot(rnd(40, ART_W - 40), rnd(ys[0], ys[1]));
        for (var i = list.length - 1; i >= 0; i--) {
          var m = list[i];
          m.a += dt; m.x += m.vx * dt; m.y += m.vy * dt;
          if (m.a > m.life) list.splice(i, 1);
        }
      },
      draw: function () {
        for (var i = 0; i < list.length; i++) {
          var m = list[i], fade = 1 - m.a / m.life, sp2 = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
          var ux = m.vx / sp2, uy = m.vy / sp2;
          for (var k = 9; k >= 1; k--) pr(m.x - ux * k, m.y - uy * k, 1, 1, rgbCss([220, 232, 255], stepA(fade * (1 - k / 10))));
          pr(m.x, m.y, 1, 1, rgbCss([255, 255, 255], stepA(fade)));
        }
      },
      sky: function (x, y, E) {
        if (E.n < 0.45) return false;
        shoot(x, y);
        return true;
      }
    };
  };

  ACTORS.fireworks = function (d) {
    var xs = d.x || [100, 540], ys = d.y || [40, 140], ground = d.ground || 300, every = d.every || [40, 120];
    var palette = cols(d.colors, [[255, 90, 90], [255, 220, 90], [110, 220, 255], [190, 120, 255], [120, 255, 150], [255, 150, 220]]);
    var rockets = [], sparks = [], wait = rnd(5, every[0]);
    function launch(x, y) { rockets.push({ x: x, y: ground, ty: y, vx: rnd(-3, 3), col: pick(palette) }); }
    function boom(r) {
      var n = 14 + Math.floor(Math.random() * 6), s = rnd(14, 22);
      for (var i = 0; i < n; i++) {
        var a = Math.PI * 2 * i / n;
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: 0, life: rnd(1.2, 1.8), col: r.col });
      }
    }
    return {
      layer: "sky", prio: 5,
      step: function (dt, E) {
        if (E.n > 0.6 && !E.noflash && E.weather.rain < 0.3) {
          wait -= dt;
          if (wait <= 0) {
            var b = Math.random() < 0.3 ? 3 : 1;
            for (var q = 0; q < b; q++) launch(rnd(xs[0], xs[1]), rnd(ys[0], ys[1]));
            wait = rng(every, 60);
          }
        }
        for (var i = rockets.length - 1; i >= 0; i--) {
          var r = rockets[i];
          r.y -= 120 * dt; r.x += r.vx * dt;
          if (r.y <= r.ty) { boom(r); rockets.splice(i, 1); }
        }
        for (var k = sparks.length - 1; k >= 0; k--) {
          var p = sparks[k];
          p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 9 * dt;
          p.vx *= Math.max(0, 1 - dt * 0.8); p.vy *= Math.max(0, 1 - dt * 0.5);
          if (p.a > p.life) sparks.splice(k, 1);
        }
      },
      draw: function () {
        for (var i = 0; i < rockets.length; i++) {
          pr(rockets[i].x, rockets[i].y, 1, 1, "#fff4d0");
          pr(rockets[i].x, rockets[i].y + 2, 1, 1, "rgba(255,200,140,0.5)");
        }
        for (var k = 0; k < sparks.length; k++) {
          var p = sparks[k], f = 1 - p.a / p.life;
          pr(p.x, p.y, 1, 1, rgbCss(p.col, stepA(f)));
          if (f > 0.6) pr(p.x - p.vx * 0.06, p.y - p.vy * 0.06, 1, 1, rgbCss(p.col, 0.5));
        }
      },
      sky: function (x, y, E) {
        if (E.n < 0.45 || E.noflash) return false;
        launch(x, Math.min(y, ground - 20));
        return true;
      }
    };
  };

  ACTORS.aurora = function (d) {
    var ys = d.y || [20, 120];
    var c1 = hexToRgb(d.col, [110, 255, 170]), c2 = hexToRgb(d.col2, [170, 120, 255]);
    return {
      layer: "sky",
      step: function () {},
      draw: function (E) {
        var k = clamp((E.n - 0.55) * 2.4, 0, 1) * (1 - E.weather.cloud * 0.9);
        if (k <= 0.05) return;
        var span = ys[1] - ys[0], t = E.t;
        // Cortinas: cada columna se desvanece hacia arriba en 6 tramos (verde → violeta) y
        // con rayos verticales que se mueven despacio.
        var PROF = [0.62, 0.46, 0.34, 0.24, 0.15, 0.08];
        for (var x = 0; x < ART_W; x += 2) {
          var base = ys[0] + span * 0.62 + Math.sin(x * 0.012 + t * 0.12) * span * 0.18 + Math.sin(x * 0.037 - t * 0.21) * 4;
          var len = span * 0.42 + Math.sin(x * 0.021 + t * 0.27) * span * 0.14;
          var br = (0.5 + 0.5 * Math.sin(x * 0.019 - t * 0.33)) * (0.65 + 0.35 * Math.sin(x * 0.31 + t * 0.9));
          if (br < 0.08) continue;
          var seg = len / PROF.length;
          for (var j = 0; j < PROF.length; j++) {
            var a = stepA(k * br * PROF[j], 10);
            if (a <= 0) continue;
            var y0 = Math.round(base - seg * (j + 1)), y1 = Math.round(base - seg * j);
            pr(x, y0, 2, y1 - y0, rgbCss(mixc(c1, c2, j / (PROF.length - 1)), a));
          }
        }
      }
    };
  };

  // Haz giratorio de un faro.
  ACTORS.beam = function (d) {
    var len = d.len || 120, col = hexToRgb(d.col, [255, 238, 180]);
    return {
      layer: d.layer || "mid",
      step: function () {},
      draw: function () {},
      light: function (E) {
        if (E.n < 0.35) return;
        var k = clamp((E.n - 0.35) * 2, 0, 1);
        var a = E.t * 0.9, c = Math.cos(a), s = c >= 0 ? 1 : -1, L = Math.round(len * Math.abs(c));
        for (var i = 2; i < L; i += 3) {
          var hw = 1 + Math.floor(i * 0.07);
          pr(d.x + s * i - (s < 0 ? 2 : 0), d.y - hw, 3, hw * 2 + 1, rgbCss(col, stepA(k * 0.45 * (1 - i / (len + 1)), 6)));
        }
        pr(d.x - 1, d.y - 1, 3, 3, rgbCss(col));
        if (!E.noflash && Math.abs(c) < 0.18) {
          pr(d.x - 3, d.y, 7, 1, rgbCss([255, 255, 240], 0.75));
          pr(d.x, d.y - 3, 1, 7, rgbCss([255, 255, 240], 0.75));
        }
      }
    };
  };

  ACTORS.train = function (d) {
    var y = d.y || 320, cars = d.cars || 3, every = d.every || [25, 70], spd = d.speed || 80;
    var body = hexToRgb(d.col, [236, 232, 214]), stripe = hexToRgb(d.stripe, [52, 150, 90]);
    var CW = d.w || 92, CH = d.h || 28;
    var WW = Math.max(8, Math.round(CH * 0.28)), DW = Math.max(7, Math.round(CH * 0.22));
    var tr = null, wait = rnd(4, every[0]);
    var len = cars * CW;
    function launch() { var dir = Math.random() < 0.5 ? 1 : -1; tr = { x: dir > 0 ? -len - 20 : ART_W + 20, dir: dir }; }
    function near() {
      if (!tr || !d.signal) return false;
      var sx = d.signal[0][0];
      return tr.x < sx + 220 && tr.x + len > sx - 220;
    }
    function windows(x, fn) {
      for (var wx = 6; wx + WW < CW - 4; wx += WW + 4) {
        if (Math.abs(wx + WW / 2 - CW / 2) < DW + 2) continue;   // la puerta va en medio
        fn(x + wx, y - CH + 4, wx);
      }
    }
    return {
      layer: d.layer || "near",
      step: function (dt) {
        if (tr) {
          tr.x += tr.dir * spd * dt;
          if (tr.x > ART_W + 30 || tr.x < -len - 30) { tr = null; wait = rng(every, 40); }
        } else {
          wait -= dt;
          if (wait <= 0) launch();
        }
      },
      draw: function (E) {
        if (!tr) return;
        var b = lit(body, E), bl = lit(mixc(body, [255, 255, 255], 0.35), E), bs = lit(mixc(body, [60, 60, 80], 0.25), E);
        var s1 = lit(stripe, E), s2 = lit(mixc(stripe, [255, 210, 90], 0.55), E);
        var roof = lit(mixc(body, [90, 94, 104], 0.5), E), win = lit([64, 88, 122], E), winL = lit([120, 150, 180], E);
        var k = lit([34, 34, 40], E), k2 = lit([70, 70, 80], E);
        for (var c = 0; c < cars; c++) {
          var x = Math.round(tr.x) + c * CW, top = y - CH - 3;
          pr(x + 2, top - 2, CW - 6, 2, roof);
          pr(x, top, CW - 2, CH, b);
          pr(x, top, CW - 2, 1, bl);
          pr(x, top + CH - 7, CW - 2, 1, bs);
          windows(x, function (wx, wy) { pr(wx, wy, WW, WW, win); pr(wx, wy, WW, 1, winL); pr(wx, wy + WW, WW, 1, bs); });
          // Puerta con su ventanita.
          var dx = x + Math.round((CW - DW) / 2);
          pr(dx, top + 3, DW, CH - 5, bs); pr(dx + 1, top + 5, DW - 2, WW, win); pr(dx + Math.floor(DW / 2), top + 3, 1, CH - 5, k2);
          // Franjas y bajos.
          pr(x, top + CH - 11, CW - 2, 2, s1);
          pr(x, top + CH - 9, CW - 2, 1, s2);
          pr(x + 1, y - 4, CW - 4, 2, k2);
          // Bogíes y ruedas.
          var bog = [10, CW - 24];
          for (var g = 0; g < 2; g++) {
            pr(x + bog[g] - 1, y - 3, 14, 1, k);
            pr(x + bog[g], y - 2, 4, 2, k); pr(x + bog[g] + 8, y - 2, 4, 2, k);
          }
          if (c < cars - 1) pr(x + CW - 2, top + CH - 10, 2, 5, k);
          // Pantógrafo en el primer vagón.
          if (c === 0) { pr(x + 20, top - 3, 12, 1, k); pr(x + 22, top - 7, 1, 4, k); pr(x + 29, top - 7, 1, 4, k); pr(x + 22, top - 7, 8, 1, k); }
        }
        // Frente del tren: parabrisas y faro.
        var fx = tr.dir > 0 ? Math.round(tr.x) + len - 4 : Math.round(tr.x);
        pr(fx, y - CH - 3, 2, CH, b);
        pr(fx, y - CH + 2, 2, WW, win);
      },
      light: function (E) {
        if (near()) {
          // Luces del cruce: alternan (o fijas sin destellos) mientras pasa el tren.
          var on = E.noflash ? 0 : Math.floor(E.t * 2.4) % 2;
          useLayerGeo(d.signalLayer || "near");
          pr(d.signal[on][0], d.signal[on][1], 2, 2, "#ff3a30");
          if (E.noflash) pr(d.signal[1][0], d.signal[1][1], 2, 2, "#ff3a30");
          useLayerGeo(d.layer || "near");
        }
        if (!tr || E.n < 0.45) return;
        for (var c = 0; c < cars; c++) {
          windows(Math.round(tr.x) + c * CW, function (wx, wy, i) {
            if (hash(c, i) < 0.85) pr(wx, wy + 1, WW, WW - 1, hash(i, c) < 0.5 ? "#ffe2a0" : "#fff2c8");
          });
        }
        var hx = tr.dir > 0 ? Math.round(tr.x) + len - 2 : Math.round(tr.x) - 2;
        pr(hx, y - 12, 2, 3, "#fffbe0");
        pr(hx + (tr.dir > 0 ? 2 : -10), y - 12, 10, 3, "rgba(255,250,210,0.25)");
      },
      tap: function (x, yy) {
        if (yy > y - CH - 12 && yy < y + 4) { if (!tr) launch(); return true; }
        return false;
      }
    };
  };

  ACTORS.butterflies = function (d) {
    var a = d.area || [0, 260, ART_W, 330], n = d.n || 4;
    var palette = cols(d.colors, [[255, 220, 70], [255, 140, 60], [150, 200, 255], [250, 250, 250], [230, 120, 220]]);
    var list = [];
    for (var i = 0; i < n; i++) list.push({ x: rnd(a[0], a[2]), y: rnd(a[1], a[3]), vx: rnd(-8, 8), vy: rnd(-4, 4), ph: rnd(0, 4), col: pick(palette) });
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          b.vx = clamp(b.vx + rnd(-40, 40) * dt, -12, 12);
          b.vy = clamp(b.vy + rnd(-40, 40) * dt, -8, 8);
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < a[0]) b.vx = Math.abs(b.vx); if (b.x > a[2]) b.vx = -Math.abs(b.vx);
          if (b.y < a[1]) b.vy = Math.abs(b.vy); if (b.y > a[3]) b.vy = -Math.abs(b.vy);
        }
      },
      draw: function (E) {
        if (E.n > 0.45 || E.weather.rain > 0.3) return;
        for (var i = 0; i < list.length; i++) {
          var b = list[i], c = lit(b.col, E);
          if (Math.floor(E.t * 7 + b.ph) % 2) { pr(b.x - 1, b.y, 1, 1, c); pr(b.x + 1, b.y, 1, 1, c); pr(b.x, b.y, 1, 1, lit([40, 30, 30], E)); }
          else pr(b.x, b.y - 1, 1, 2, c);
        }
      },
      tap: function (x, y) {
        var hit = false;
        for (var i = 0; i < list.length; i++) {
          var b = list[i];
          if (Math.abs(b.x - x) < 16 && Math.abs(b.y - y) < 12) { b.vy = -12; b.vx = (b.x < x ? -1 : 1) * 12; hit = true; }
        }
        return hit;
      }
    };
  };

  ACTORS.petals = function (d) {
    var a = d.area || [0, 100, 200, 180], floor = d.floor || 330, n = d.n || 6;
    var col = hexToRgb(d.col, [255, 190, 210]), list = [];
    function add(x, y, gust) { list.push({ x: x, y: y, vx: rnd(2, 6) * (gust ? 3 : 1), vy: rnd(5, 9), ph: rnd(0, 6) }); }
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        if (list.length < n && Math.random() < dt * 0.8) add(rnd(a[0], a[2]), rnd(a[1], a[3]));
        for (var i = list.length - 1; i >= 0; i--) {
          var p = list[i];
          p.ph += dt * 3;
          p.x += (p.vx + Math.sin(p.ph) * 4) * dt; p.y += p.vy * dt;
          p.vx = lerp(p.vx, 3, dt * 0.5);
          if (p.y > floor || p.x > ART_W + 4) list.splice(i, 1);
        }
      },
      draw: function (E) {
        var c = lit(col, E), c2 = lit(mixc(col, [255, 255, 255], 0.4), E);
        for (var i = 0; i < list.length; i++) {
          var p = list[i];
          if (Math.floor(p.ph) % 2) pr(p.x, p.y, 2, 1, c); else pr(p.x, p.y, 1, 1, c2);
        }
      },
      tap: function (x, y) {
        if (x < a[0] - 10 || x > a[2] + 10 || y < a[1] - 10 || y > a[3] + 10) return false;
        for (var i = 0; i < 12; i++) add(x + rnd(-14, 14), y + rnd(-8, 8), true);
        return true;
      }
    };
  };

  ACTORS.geyser = function (d) {
    var pts = (d.pts || []).map(function (p) { return { x: p[0], y: p[1], t: -rnd(2, 12), drops: [] }; });
    var h = d.height || 30, col = hexToRgb(d.col, [236, 244, 255]);
    function erupt(g) { g.t = 0; }
    return {
      layer: d.layer || "mid",
      step: function (dt) {
        for (var i = 0; i < pts.length; i++) {
          var g = pts[i];
          g.t += dt;
          if (g.t > 0 && g.t < 3.5 && Math.random() < dt * 30) g.drops.push({ x: g.x + rnd(-1, 1), y: g.y, vx: rnd(-5, 5), vy: -rnd(h * 1.3, h * 1.8), a: 0 });
          if (g.t > (d.every || 14) + rnd(0, 6)) g.t = -1;
          for (var k = g.drops.length - 1; k >= 0; k--) {
            var p = g.drops[k];
            p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += h * 1.6 * dt;
            if (p.y > g.y + 1) g.drops.splice(k, 1);
          }
        }
      },
      draw: function (E) {
        var c = lit(col, E), c2 = lit(mixc(col, [140, 170, 220], 0.4), E);
        for (var i = 0; i < pts.length; i++) {
          var g = pts[i];
          for (var k = 0; k < g.drops.length; k++) pr(g.drops[k].x, g.drops[k].y, 1, 1, k % 3 ? c : c2);
        }
      },
      tap: function (x, y) {
        for (var i = 0; i < pts.length; i++) {
          if (Math.abs(x - pts[i].x) < 10 && y > pts[i].y - h - 10 && y < pts[i].y + 6) { erupt(pts[i]); return true; }
        }
        return false;
      }
    };
  };

  // Gotas que caen de estalactitas o lianas.
  ACTORS.drips = function (d) {
    var pts = d.pts || [], list = [], col = hexToRgb(d.col, [190, 226, 250]);
    return {
      layer: d.layer || "near",
      step: function (dt) {
        for (var i = 0; i < pts.length; i++) if (Math.random() < dt * (d.rate || 0.25)) list.push({ p: pts[i], y: pts[i][1], v: 0, s: 0 });
        for (var k = list.length - 1; k >= 0; k--) {
          var g = list[k];
          if (g.s > 0) { g.s += dt; if (g.s > 0.35) list.splice(k, 1); continue; }
          g.v += 160 * dt; g.y += g.v * dt;
          if (g.y >= g.p[2]) { g.y = g.p[2]; g.s = 0.001; }
        }
      },
      draw: function (E) {
        var c = lit(col, E);
        for (var k = 0; k < list.length; k++) {
          var g = list[k], x = g.p[0];
          if (g.s > 0) { pr(x - 2, g.y - 1, 1, 1, c); pr(x + 2, g.y - 1, 1, 1, c); if (g.s < 0.15) pr(x, g.y - 2, 1, 1, c); }
          else pr(x, g.y, 1, g.v > 60 ? 2 : 1, c);
        }
      }
    };
  };

  // Criaturas que flotan (medusas de la nebulosa).
  ACTORS.floaters = function (d) {
    var a = d.area || [0, 40, ART_W, 220], n = d.n || 5;
    var palette = cols(d.colors, [[255, 150, 220], [130, 240, 230], [190, 160, 255]]);
    var list = [];
    for (var i = 0; i < n; i++) list.push({ x: rnd(a[0], a[2]), y: rnd(a[1], a[3]), v: rnd(2, 4), ph: rnd(0, 6), col: pick(palette) });
    return {
      layer: d.layer || "sky",
      step: function (dt) {
        for (var i = 0; i < list.length; i++) {
          var f = list[i];
          f.ph += dt;
          var pulse = Math.max(0, Math.sin(f.ph * 1.6));
          f.y -= f.v * (0.3 + pulse) * dt;
          f.x += Math.sin(f.ph * 0.4) * 2 * dt;
          if (f.y < a[1] - 10) { f.y = a[3] + 10; f.x = rnd(a[0], a[2]); }
        }
      },
      draw: function (E) {
        for (var i = 0; i < list.length; i++) {
          var f = list[i], c = lit(f.col, E), c2 = lit(mixc(f.col, [255, 255, 255], 0.5), E);
          var open = Math.sin(f.ph * 1.6) > 0 ? 1 : 0;
          pr(f.x - 1 - open, f.y, 3 + open * 2, 1, c);
          pr(f.x - 1, f.y - 1, 3, 1, c);
          pr(f.x, f.y - 1, 1, 1, c2);
          for (var k = -1; k <= 1; k += 2) pr(f.x + k * (1 + open), f.y + 1 + (Math.floor(f.ph * 3) % 2), 1, 2, c);
          pr(f.x, f.y + 1, 1, 3, c);
        }
      }
    };
  };

  // ---------------------------------------------------------------------------------------
  // Motor
  // ---------------------------------------------------------------------------------------

  // Geometría por capa del cuadro actual; la usan los actores y el toque.
  var LAYER_GEO = {};
  function useLayerGeo(name) { useGeo(LAYER_GEO[name] || LAYER_GEO.mid || LAYER_GEO.sky); }

  function moonPhase() {
    var days = (Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
    var p = (days / 29.530588) % 1;
    return p < 0 ? p + 1 : p;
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
    var weatherParts = [];
    var clouds = [];
    var actors = [];
    var lastE = null;
    var flashAlpha = 0;
    var nextFlashAt = 0;
    var scrollX = 0.5, targetScrollX = 0.5, scrollAnchor = null;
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
          y: Math.random() * 0.6,
          big: Math.random() < 0.08,
          b: 0.45 + Math.random() * 0.55,
          phase: Math.random() * 20,
          speed: 0.3 + Math.random() * 0.5
        });
      }
    }

    // Nubes de pixel art: grupos de bocanadas con sombra, cuerpo y luz.
    function buildClouds() {
      clouds = [];
      for (var i = 0; i < 6; i++) {
        var puffs = [], n = 3 + Math.floor(Math.random() * 4), span = 0;
        for (var k = 0; k < n; k++) {
          var r = 3 + Math.floor(Math.random() * 5);
          puffs.push({ dx: span, dy: -Math.floor(Math.random() * 3), r: r });
          span += r + Math.floor(Math.random() * 3);
        }
        clouds.push({ x: Math.random() * 1.2 - 0.1, y: 14 + Math.random() * 90, puffs: puffs, span: span, flat: 0.45 + Math.random() * 0.15, speed: 0.0025 + Math.random() * 0.004 });
      }
    }

    function buildLife(list) {
      actors = [];
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var d = list[i];
        if (!d || !ACTORS[d.type]) continue;
        try {
          var a = ACTORS[d.type](d);
          a.layer = d.layer || a.layer || "mid";
          actors.push(a);
        } catch (e) { /* una entrada mal escrita no tumba la escena */ }
      }
    }

    function buildWeatherParticles() {
      weatherParts = [];
      // sky.snow: nieve mínima de la escena (paisajes invernales), salvo que llueva de verdad.
      var minSnow = activeSceneDef && activeSceneDef.sky && activeSceneDef.sky.snow;
      if (minSnow > 0 && !(weather.rain > 0)) weather.snow = Math.max(weather.snow, minSnow);
      var n = weather.rain > 0 ? Math.round(50 + weather.rain * 110)
        : (weather.snow > 0 ? Math.round(40 + weather.snow * 90) : 0);
      for (var i = 0; i < n; i++) {
        weatherParts.push({
          x: Math.random(),
          y: Math.random(),
          speed: 0.4 + Math.random() * 0.8,
          big: Math.random() < 0.2,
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

    function layerName(ld, i, total) {
      if (ld.name) return ld.name;
      var m = /_(far|mid|near)\.[a-z]+$/i.exec(ld.src || "");
      if (m) return m[1].toLowerCase();
      return total >= 3 ? ["far", "mid", "near"][Math.min(2, i)] : (i === 0 ? "far" : "mid");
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
        var promises = layerDefs.map(function (ld, li) {
          return Promise.all([
            loadImg(ld.src ? packBase + ld.src : ""),
            loadImg(ld.nightSrc ? packBase + ld.nightSrc : "")
          ]).then(function (pair) {
            return { def: ld, img: pair[0], nightImg: pair[1], name: layerName(ld, li, layerDefs.length) };
          });
        });

        Promise.all(promises).then(function (resolved) {
          if (token !== loadToken) return;
          loadedLayers = resolved;
          buildStars(70);
          buildClouds();
          buildLife(chosen.life);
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

    function envFor(skyInfo) {
      return {
        n: skyInfo.night, warm: skyInfo.warm, hour: skyInfo.hour, t: timeAcc,
        weather: weather, noflash: !!cfg.noflash
      };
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

      var E = envFor(sampleSky(activeSceneDef && activeSceneDef.sky, hourProvider()));
      for (var a = 0; a < actors.length; a++) actors[a].step(dt, E);

      for (var w = 0; w < weatherParts.length; w++) {
        var wp = weatherParts[w];
        if (weather.rain > 0) {
          wp.y += wp.speed * 1.6 * dt;
          wp.x -= 0.12 * dt;
        } else {
          wp.y += wp.speed * 0.22 * dt;
          wp.x += (wp.drift + Math.sin(timeAcc + w) * 0.02) * dt;
        }
        if (wp.y > 1.05) { wp.y = -0.05; wp.x = Math.random(); }
        if (wp.x < -0.05) wp.x = 1.05;
        if (wp.x > 1.05) wp.x = -0.05;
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

    // El cielo solo cambia cuando cambian sus colores: se arma una vez a 1 pixel de arte por
    // pixel y se reutiliza. 12 tonos entre arriba y abajo, tramados entre vecinos.
    var skyCache = { key: "", cv: null };
    var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    function skyImage(skyInfo, aw) {
      var key = skyInfo.top.join(",") + "|" + skyInfo.bot.join(",") + "|" + aw;
      if (skyCache.key === key) return skyCache.cv;
      var cv = skyCache.cv || document.createElement("canvas");
      cv.width = aw; cv.height = ART_LINES;
      var c2 = cv.getContext("2d"), img = c2.createImageData(aw, ART_LINES), px = img.data;
      var steps = 12;
      for (var y = 0; y < ART_LINES; y++) {
        var u2 = y / (ART_LINES - 1) * steps, i0 = Math.min(steps - 1, Math.floor(u2)), f = u2 - i0;
        var ca = lerpRgb(skyInfo.top, skyInfo.bot, i0 / steps), cb = lerpRgb(skyInfo.top, skyInfo.bot, (i0 + 1) / steps);
        for (var x = 0; x < aw; x++) {
          var c = f * 16 > BAYER4[(y & 3) * 4 + (x & 3)] + 0.5 ? cb : ca, o = (y * aw + x) * 4;
          px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
        }
      }
      c2.putImageData(img, 0, 0);
      skyCache.key = key; skyCache.cv = cv;
      return cv;
    }

    function skyAt(skyInfo, y) {
      return lerpRgb(skyInfo.top, skyInfo.bot, clamp(y / ART_LINES, 0, 1));
    }

    function drawSun(skyInfo, aw) {
      var h = skyInfo.hour;
      if (h < 6 || h > 19 || weather.cloud >= 0.8) return;
      var p = (h - 6) / 13;
      var x = Math.round(lerp(0.12, 0.88, p) * aw), y = Math.round(150 - Math.sin(p * Math.PI) * 110);
      var low = clamp(1 - Math.sin(p * Math.PI) * 1.6, 0, 1);
      var sc = mixc([255, 246, 214], [255, 170, 110], low);
      var veil = 1 - weather.cloud * 0.7;
      var bg = skyAt(skyInfo, y);
      ctx.globalAlpha = veil;
      ell(x, y, 12, 12, rgbCss(mixc(sc, bg, 0.7)));
      ell(x, y, 9, 9, rgbCss(mixc(sc, bg, 0.4)));
      ell(x, y, 6, 6, rgbCss(sc));
      ctx.globalAlpha = 1;
    }

    function drawMoon(skyInfo, aw) {
      var h = skyInfo.hour;
      if (skyInfo.night < 0.35 || weather.cloud >= 0.85) return;
      var hh = h >= 18 ? h - 18 : h + 6;           // 18:00 → 0, 06:00 → 12
      var p = clamp(hh / 12, 0, 1);
      var x = Math.round(lerp(0.86, 0.14, p) * aw), y = Math.round(140 - Math.sin(p * Math.PI) * 100);
      var r = 5, ph = moonPhase();
      var k = clamp((skyInfo.night - 0.35) / 0.4, 0, 1);
      ctx.globalAlpha = stepA(k * (1 - weather.cloud * 0.6));
      var bg = skyAt(skyInfo, y);
      ell(x, y, r + 2, r + 2, rgbCss(mixc([236, 240, 252], bg, 0.82)));
      ell(x, y, r, r, "#eef1fa");
      pr(x - 2, y - 1, 2, 2, "#cfd6e6"); pr(x + 1, y + 2, 1, 1, "#cfd6e6"); pr(x + 2, y - 3, 1, 1, "#d8deec");
      // Fase: un disco del color del cielo tapa la parte oscura.
      var s = (ph - 0.5) * 2;
      if (Math.abs(s) < 0.94) {
        var off = Math.round((1 - Math.abs(s)) * 2 * r + 1) * (ph < 0.5 ? -1 : 1);
        if (Math.abs(off) <= 2 * r) ell(x + off, y, r, r, rgbCss(bg));
      } else {
        ell(x, y, r, r, rgbCss(mixc(bg, [236, 240, 252], 0.12)));
      }
      ctx.globalAlpha = 1;
    }

    function drawClouds(skyInfo, aw) {
      var nc = clouds.length;
      var light, mid, shadow;
      if (skyInfo.night > 0.5) { light = [64, 76, 116]; shadow = [32, 40, 72]; }
      else if (skyInfo.warm > 0.4) { light = [255, 206, 176]; shadow = [196, 130, 140]; }
      else { light = [250, 252, 255]; shadow = [196, 212, 232]; }
      if (weather.rain > 0.3 || weather.storm) { light = mixc(light, [120, 126, 140], 0.6); shadow = mixc(shadow, [70, 74, 90], 0.6); }
      mid = mixc(light, shadow, 0.45);
      var L = rgbCss(light), M = rgbCss(mid), S = rgbCss(shadow);
      for (var i = 0; i < nc; i++) {
        var thr = (i + 0.4) / nc * 0.65;
        var a = clamp((weather.cloud - thr) * 3.2 + (i === 0 ? 0.6 : 0), 0, 1);
        if (a <= 0.02) continue;
        var c = clouds[i], X = Math.round(c.x * aw), sq = c.flat;
        if (X + c.span * 2 < 0 || X - c.span > aw) continue;
        ctx.globalAlpha = stepA(a);
        var j, p;
        for (j = 0; j < c.puffs.length; j++) { p = c.puffs[j]; ell(X + p.dx, c.y + p.dy + 2, p.r * 1.8, p.r * sq + 1, S); }
        for (j = 0; j < c.puffs.length; j++) { p = c.puffs[j]; ell(X + p.dx, c.y + p.dy, p.r * 1.8 - 1, p.r * sq, M); }
        for (j = 0; j < c.puffs.length; j++) {
          p = c.puffs[j];
          if (p.r >= 4) ell(X + p.dx - 2, c.y + p.dy - 1, p.r * 1.1, Math.max(1, p.r * sq * 0.55), L);
        }
      }
      ctx.globalAlpha = 1;
    }

    function render(dt) {
      if (dt > 0) step(dt);
      var W = art.width, H = art.height;
      if (W < 4 || H < 4 || canvas.width < 4) return;
      ctx.imageSmoothingEnabled = false;
      G.c = ctx;

      var skyInfo = sampleSky(activeSceneDef && activeSceneDef.sky, hourProvider());
      var E = envFor(skyInfo);
      lastE = E;
      var u = H / ART_LINES, aw = W / u;
      var skyGeo = { ox: 0, oy: 0, ux: u, uy: u };

      // Cielo: degradado tramado con Bayer en pixeles de arte (como el de las capas).
      ctx.drawImage(skyImage(skyInfo, Math.ceil(W / u)), 0, 0, Math.ceil(W / u) * u, H);

      useGeo(skyGeo);
      // Estrellas: un pixel de arte; unas pocas titilan en escalones.
      var skyDef = (activeSceneDef && activeSceneDef.sky) || {};
      if (skyDef.stars !== false && skyInfo.night > 0.25) {
        var starBase = clamp((skyInfo.night - 0.25) / 0.75, 0, 1) * (1 - weather.cloud * 0.75);
        for (var i = 0; i < stars.length; i++) {
          var st = stars[i];
          var dim = !cfg.noflash && Math.floor(timeAcc * st.speed + st.phase) % 7 === 0 ? 0.5 : 1;
          var sa = stepA(starBase * st.b * dim);
          if (sa <= 0) continue;
          var sx = Math.round(st.x * aw), sy = Math.round(st.y * ART_LINES);
          pr(sx, sy, 1, 1, "rgba(255,250,235," + sa + ")");
          if (st.big && starBase > 0.6) {
            var ha = "rgba(255,250,235," + stepA(sa * 0.4) + ")";
            pr(sx - 1, sy, 1, 1, ha); pr(sx + 1, sy, 1, 1, ha); pr(sx, sy - 1, 1, 1, ha); pr(sx, sy + 1, 1, 1, ha);
          }
        }
      }

      if (skyDef.sun !== false) drawSun(skyInfo, aw);
      if (skyDef.moon !== false) drawMoon(skyInfo, aw);
      if (skyDef.clouds !== false) drawClouds(skyInfo, aw);

      // Geometría de cada capa (paralaje 2.5D, ~16:9).
      var panoW = Math.max(W, Math.round(H * 1.778));
      var maxPan = Math.max(0, panoW - W);
      var camNorm = scrollX;
      LAYER_GEO = { sky: skyGeo };
      var geos = [];
      for (var li = 0; li < loadedLayers.length; li++) {
        var L = loadedLayers[li];
        var depth = typeof L.def.depth === "number" ? clamp(L.def.depth, 0, 1) : (li / Math.max(1, loadedLayers.length - 1));
        var layerPan = maxPan * (0.35 + 0.65 * depth);
        var extra = (panoW - W) * 0.5;
        var dx = -(camNorm * layerPan) - (extra - layerPan * 0.5);
        if (L.def.sway) dx += Math.sin(timeAcc * 0.9 + li) * (L.def.sway * (W / 400));
        dx = Math.round(dx);
        var dy = Math.round((L.def.yOffset || 0) * H);
        geos.push({ ox: dx, oy: dy, ux: panoW / ART_W, uy: H / ART_LINES, panoW: panoW });
        LAYER_GEO[L.name] = geos[li];
      }
      // Los actores del cielo viajan con la capa más lejana.
      var farGeo = geos[0] || skyGeo;
      LAYER_GEO.sky = farGeo;

      var a;
      useGeo(farGeo);
      for (a = 0; a < actors.length; a++) if (actors[a].layer === "sky") actors[a].draw(E);

      for (li = 0; li < loadedLayers.length; li++) {
        L = loadedLayers[li];
        var g = geos[li];
        if (L.img) {
          ctx.save();
          if (typeof L.def.alpha === "number") ctx.globalAlpha = L.def.alpha;
          ctx.drawImage(L.img, g.ox, g.oy, panoW, H);
          ctx.restore();
        }
        if (L.nightImg && skyInfo.night > 0.22) {
          ctx.save();
          ctx.globalAlpha = clamp((skyInfo.night - 0.22) / 0.78, 0, 1);
          ctx.drawImage(L.nightImg, g.ox, g.oy, panoW, H);
          ctx.restore();
        }
        useGeo(g);
        for (a = 0; a < actors.length; a++) if (actors[a].layer === L.name) actors[a].draw(E);
      }

      // Tintado atmosférico sutil para integrar capas con la hora real.
      if (skyInfo.night > 0.08) {
        ctx.fillStyle = "rgba(8, 14, 42, " + (skyInfo.night * 0.34).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      } else if (skyInfo.warm > 0.08) {
        ctx.fillStyle = "rgba(255, 130, 74, " + (skyInfo.warm * 0.16).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      }

      // Neblina en franjas escalonadas.
      if (weather.fog > 0.05) {
        for (var fb = 0; fb < 6; fb++) {
          var fy0 = Math.round(H * (0.4 + fb * 0.1)), fy1 = Math.round(H * (0.5 + fb * 0.1));
          ctx.fillStyle = "rgba(205,216,232," + (weather.fog * 0.55 * (fb + 1) / 6).toFixed(3) + ")";
          ctx.fillRect(0, fy0, W, fy1 - fy0);
        }
      }

      // Luces de la vida (fuego, faroles, faro, ventanas del tren): encima del tinte nocturno.
      for (a = 0; a < actors.length; a++) {
        if (!actors[a].light) continue;
        useLayerGeo(actors[a].layer);
        actors[a].light(E);
      }

      // Clima: lluvia o nieve en pixeles de arte.
      useGeo(skyGeo);
      if (weather.rain > 0) {
        var rc = "rgba(195,218,248," + stepA(0.35 + weather.rain * 0.35) + ")";
        for (var r = 0; r < weatherParts.length; r++) {
          var rp = weatherParts[r], rx = Math.round(rp.x * aw), ry = Math.round(rp.y * ART_LINES);
          pr(rx, ry, 1, 2, rc);
          pr(rx - 1, ry + 2, 1, rp.big ? 3 : 2, rc);
        }
      } else if (weather.snow > 0) {
        for (var sn = 0; sn < weatherParts.length; sn++) {
          var wp = weatherParts[sn];
          pr(wp.x * aw, wp.y * ART_LINES, wp.big ? 2 : 1, wp.big ? 2 : 1, wp.big ? "rgba(244,248,255,0.9)" : "rgba(244,248,255,0.75)");
        }
      }

      // Destello de tormenta (respeta noflash).
      if (flashAlpha > 0.01) {
        ctx.fillStyle = "rgba(235,244,255," + stepA(flashAlpha).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      }

      // Marco dorado de vista previa 16:9 en Ajustes.
      if (previewAspect > 0 && W > H * previewAspect) {
        var sliceW = Math.max(40, Math.round(H * previewAspect));
        var maxSlicePan = Math.max(0, W - sliceW);
        var norm = cfg.cropMode === "custom" ? cfg.cropPos : heroNorm();
        var px0 = Math.round(norm * maxSlicePan);
        ctx.fillStyle = "rgba(8, 11, 24, 0.56)";
        if (px0 > 0) ctx.fillRect(0, 0, px0, H);
        if (px0 + sliceW < W) ctx.fillRect(px0 + sliceW, 0, W - (px0 + sliceW), H);
        ctx.fillStyle = "#ffd97a";
        var bw = Math.max(2, Math.round(H / 160));
        ctx.fillRect(px0, 0, sliceW, bw);
        ctx.fillRect(px0, H - bw, sliceW, bw);
        ctx.fillRect(px0, 0, bw, H);
        ctx.fillRect(px0 + sliceW - bw, 0, bw, H);
      }

      // Pasa el lienzo interno a la pantalla sin suavizado (pixeles nítidos).
      outCtx.imageSmoothingEnabled = false;
      outCtx.drawImage(art, 0, 0, canvas.width, canvas.height);
    }

    // Un toque: primero lo que hay justo ahí (gente, agua, humo, tren); si nada lo toma, el
    // cielo responde (fuegos, estrella fugaz, dragón o parvada, según la escena y la hora).
    function handleTap(nx, ny) {
      if (!actors.length || !lastE) return;
      var X = nx * art.width, Y = ny * art.height;
      function local(a) {
        var g = LAYER_GEO[a.layer] || LAYER_GEO.mid || LAYER_GEO.sky;
        return [(X - g.ox) / g.ux, (Y - g.oy) / g.uy];
      }
      var order = { near: 0, mid: 1, far: 2, sky: 3 };
      var list = actors.slice().sort(function (p, q) { return (order[p.layer] || 1) - (order[q.layer] || 1); });
      for (var i = 0; i < list.length; i++) {
        if (!list[i].tap) continue;
        var c = local(list[i]);
        if (list[i].tap(c[0], c[1], lastE)) return;
      }
      var skyList = actors.filter(function (a) { return !!a.sky; }).sort(function (p, q) { return (q.prio || 0) - (p.prio || 0); });
      for (var k = 0; k < skyList.length; k++) {
        var s = local(skyList[k]);
        if (skyList[k].sky(s[0], s[1], lastE)) return;
      }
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
        var pages = cfg.scroll !== false && !cfg.isLock && hasScroll && typeof xOffset === "number" && !isNaN(xOffset);
        if (cfg.cropMode === "custom") {
          // Encuadre propio: se mece un poco alrededor del marco elegido al deslizar.
          if (!pages) {
            scrollX = targetScrollX = cfg.cropPos;
            return;
          }
          if (scrollAnchor === null) scrollAnchor = clamp(xOffset, 0, 1);
          targetScrollX = clamp(cfg.cropPos + (clamp(xOffset, 0, 1) - scrollAnchor) * 0.3, 0, 1);
          return;
        }
        if (!pages) {
          targetScrollX = heroNorm();
          return;
        }
        // Igual que en index.html: una ventana corta alrededor del motivo, no toda la panorámica.
        var win = 0.3;
        var start = clamp(heroNorm() - win / 2, 0, 1 - win);
        targetScrollX = start + clamp(xOffset, 0, 1) * win;
      },
      // 0 quita el marco dorado (vista de detalle a pantalla completa).
      setPreviewAspect: function (a) {
        previewAspect = a > 0 ? a : 0;
        render(0);
      },
      // Arrastre del marco dorado en Ajustes: encuadre actual y cuánto se mueve por ancho de pantalla.
      cropInfo: function () {
        var W = art ? art.width : 0, H = art ? art.height : 0;
        var sliceW = Math.max(40, Math.round(H * previewAspect));
        var span = Math.max(1, W - sliceW);
        return { norm: cfg.cropMode === "custom" ? cfg.cropPos : heroNorm(), factor: W / span };
      },
      setCropPreview: function (mode, pos) {
        cfg.cropMode = mode === "custom" ? "custom" : "auto";
        if (typeof pos === "number" && !isNaN(pos)) cfg.cropPos = clamp(pos, 0, 1);
        scrollX = targetScrollX = (cfg.cropMode === "custom") ? cfg.cropPos : heroNorm();
        render(0);
      },
      onTap: function (nx, ny) {
        if (!cfg.touch) return;
        handleTap(nx, ny);
        render(0);
      },
      setWeather: function (data) {
        weather = decodeWeather(data);
        buildWeatherParticles();
        render(0);
      },
      // Para pruebas: adelanta la simulación sin pintar cada cuadro.
      simulate: function (seconds, stepDt) {
        var s = stepDt || 1 / 12;
        for (var t = 0; t < seconds; t += s) step(s);
        render(0);
      }
    };
  }

  global.YoliParallaxEngine = { create: createParallaxEngine };
})(window);
