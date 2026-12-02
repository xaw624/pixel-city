// México Mágico: tres escenarios mexicanos generados por código (motor pixel-city v2).
// Se carga después de scene.js: rng, hash2, ri, pick, clamp, rgb, mix, mul, css, rect, disc, ell,
// lit, occupancy, busy, sunPos, moonPos, genSky, initLife, makeRidge, rangeCol, drawSmoke,
// drawFlames, drawFireflies, drawCandle, drawMarigold, drawPerson, newPerson, newPigeon,
// scarePigeon, sprite, skyDot, today, season, P_night, OPT, SCENES, CRITTERS, VEHICLES... son globales.
//
//   volcanes  Volcanes al Alba: Popocatépetl humeante e Iztaccíhuatl nevados, santuario colonial
//             con cúpula de talavera en el cerro, pueblo, milpas, magueyes, águila real y fogata.
//   callejon  Callejón Colonial: cerros de casitas de Guanajuato, basílica de cúpula roja,
//             portales, balcones con flores, faroles de hierro, papel picado, callejoneada y gato.
//   cenote    Noche de Cenote: boca de caverna en piedra caliza con selva y cascada, haz de luz
//             sobre agua turquesa, raíces colgantes, muelle con velas, peces, nadadores y luciérnagas.
//
// Probar: preview.html?pack=mexico_magico&scene=volcanes&hour=6.5&sim=30&live=1
(function () {
    "use strict";

    var BAYER = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5]
    ];

    var WARM_WIN = [[255, 216, 132], [255, 194, 104], [255, 232, 172]];
    var PAPEL_COLS = [[236, 62, 132], [250, 150, 40], [250, 214, 60], [68, 192, 122], [58, 150, 230], [164, 90, 222], [240, 82, 72]];
    var MURO_COLS = [
        [236, 184, 72], [214, 82, 92], [92, 150, 204], [238, 140, 82], [126, 196, 160],
        [244, 214, 160], [176, 104, 176], [232, 110, 60], [248, 230, 194], [70, 118, 180]
    ];
    var STONE_PAL = [[228, 210, 168], [204, 182, 138], [176, 152, 112], [144, 122, 94], [112, 94, 78], [80, 68, 62]];
    var MOSS_PAL = [[66, 116, 62], [92, 142, 74], [122, 166, 88]];
    var WATER_PAL = [[92, 224, 220], [50, 192, 206], [28, 146, 180], [18, 102, 150]];

    // ---------- utilidades comunes ----------

    function L(c, P) { return css(lit(c, P)); }
    function glow(ctx, x, y, r, col, a) { ctx.globalAlpha = a; disc(ctx, x, y, r, col); ctx.globalAlpha = 1; }
    function ellGlow(ctx, x, y, rx, ry, col, a) { ctx.globalAlpha = a; ell(ctx, x, y, rx, ry, col); ctx.globalAlpha = 1; }

    function baseWorld(W, H, opts, scene) {
        var w = { W: W, H: H, opts: opts || {}, scene: scene, noGulls: true, noBoats: true, noWater: true };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        w.critters = [];
        return w;
    }

    function ditherPick(pal, t, x, y) {
        var f = clamp(t, 0, 0.999) * (pal.length - 1);
        var i = Math.floor(f), frac = f - i;
        var b = BAYER[y & 3][x & 3] / 16;
        return pal[Math.min(pal.length - 1, i + (frac > b ? 1 : 0))];
    }

    // Dibuja un maguey en pixel art con pencas radiales y opcionalmente su quiote floreado.
    function drawMaguey(ctx, x, base, size, P, quiote, seed) {
        var c1 = lit([88, 136, 124], P), c2 = lit([60, 100, 98], P), edge = lit([186, 184, 112], P);
        var tip = css(lit([56, 40, 32], P)), snow = css(lit([238, 242, 250], P));
        var n = 11, i, j, steps;
        if (quiote) {
            var qh = Math.round(size * 2.4), qx = Math.round(x), qy = Math.round(base - size * 0.3);
            var stalk = css(lit([126, 96, 62], P)), fl1 = css(lit([232, 198, 68], P)), fl2 = css(lit([252, 232, 126], P));
            for (j = 0; j < qh; j++) {
                var sx = qx + Math.round(j * 0.08);
                rect(ctx, sx, qy - j, j < qh * 0.5 ? 2 : 1, 1, stalk);
            }
            for (i = 0; i < 5; i++) {
                var tt = 0.42 + i * 0.13, yy = Math.round(qy - qh * tt), xx = qx + Math.round(qh * tt * 0.08);
                var arm = Math.max(2, 6 - i);
                for (var side = -1; side <= 1; side += 2) {
                    rect(ctx, side > 0 ? xx : xx - arm, yy - 1, arm, 1, stalk);
                    rect(ctx, xx + side * arm - 1, yy - 3, 3, 2, fl1);
                    rect(ctx, xx + side * arm, yy - 3, 1, 1, fl2);
                }
            }
        }
        // Orden: laterales primero, centrales al frente.
        var order = [];
        for (i = 0; i < n; i++) {
            var ang = Math.PI * (0.08 + 0.84 * i / (n - 1)) + (hash2(seed + i, 3) - 0.5) * 0.1;
            var len = size * (0.62 + 0.38 * Math.sin(ang)) * (0.9 + hash2(seed + i, 7) * 0.18);
            order.push({ k: Math.abs(Math.cos(ang)), ang: ang, len: len });
        }
        order.sort(function (a, b) { return b.k - a.k; });
        var c1s = css(c1), c2s = css(c2), es = css(edge);
        for (i = 0; i < order.length; i++) {
            var lf = order[i], ca = Math.cos(lf.ang), sa = Math.sin(lf.ang);
            steps = Math.max(5, Math.round(lf.len));
            for (j = 0; j <= steps; j++) {
                var u = j / steps;
                var px = Math.round(x - ca * lf.len * u);
                var py = Math.round(base - sa * lf.len * 0.86 * u);
                var w = Math.max(1, Math.round((1 - u * 0.85) * Math.max(2, size * 0.15)));
                rect(ctx, px - Math.floor(w / 2), py, w, 1, u < 0.18 ? c2s : c1s);
                if (w >= 2) rect(ctx, px - Math.floor(w / 2), py, 1, 1, c2s);
                if (j % 3 === 0 && u > 0.2 && u < 0.9) rect(ctx, px + Math.ceil(w / 2), py, 1, 1, es);
                if (P.snowCover > 0.25 && u > 0.25 && j % 2 === 0) rect(ctx, px, py - 1, 1, 1, snow);
            }
            rect(ctx, Math.round(x - ca * lf.len), Math.round(base - sa * lf.len * 0.86), 1, 1, tip);
        }
    }

    // Nopal con pencas ovaladas, espinas claras y tunas magenta.
    function drawNopal(ctx, x, base, scale, P, seed) {
        var g1 = css(lit([84, 136, 74], P)), g2 = css(lit([110, 162, 86], P)), g3 = css(lit([56, 98, 56], P));
        var spine = css(lit([226, 222, 178], P)), tuna = css(lit([208, 52, 98], P)), tunaL = css(lit([246, 122, 154], P));
        var s = scale || 1;
        rect(ctx, Math.round(x - 1 * s), Math.round(base - 4 * s), Math.max(2, Math.round(3 * s)), Math.max(3, Math.round(4 * s)), css(lit([108, 116, 68], P)));
        var pads = [
            { dx: 0, dy: -8, rx: 4, ry: 6, lv: 0 },
            { dx: -5, dy: -16, rx: 4, ry: 5, lv: 1 },
            { dx: 5, dy: -15, rx: 4, ry: 5, lv: 1 },
            { dx: -8, dy: -24, rx: 3, ry: 4, lv: 2 },
            { dx: 1, dy: -23, rx: 3, ry: 5, lv: 2 },
            { dx: 8, dy: -22, rx: 3, ry: 4, lv: 2 }
        ];
        for (var i = 0; i < pads.length; i++) {
            var pd = pads[i], px = Math.round(x + pd.dx * s), py = Math.round(base + pd.dy * s);
            var rx = Math.max(2, Math.round(pd.rx * s)), ry = Math.max(3, Math.round(pd.ry * s));
            ell(ctx, px + 1, py + 1, rx, ry, g3);
            ell(ctx, px, py, rx, ry, g1);
            ell(ctx, px - 1, py - 1, Math.max(1, rx - 1), Math.max(1, ry - 2), g2);
            for (var k = 0; k < 3; k++) {
                var sx = px + Math.round((hash2(seed + i * 7, k) - 0.5) * rx * 1.4);
                var sy = py + Math.round((hash2(seed + i * 11, k + 5) - 0.5) * ry * 1.3);
                rect(ctx, sx, sy, 1, 1, spine);
            }
            if (pd.lv >= 2) {
                rect(ctx, px - 1, py - ry - 2, 2, 2, tuna);
                rect(ctx, px - 1, py - ry - 2, 1, 1, tunaL);
                if (hash2(seed, i) < 0.7) rect(ctx, px + rx - 1, py - ry, 2, 2, tuna);
            }
        }
    }

    // Bugambilia tupida con racimos magenta y hojas verdes que cuelgan.
    function drawBougainvillea(ctx, x0, y0, bw, bh, P, seed) {
        var leaf1 = css(lit([48, 96, 56], P)), leaf2 = css(lit([72, 126, 68], P));
        var flCols = [
            css(lit([224, 42, 134], P)), css(lit([242, 82, 162], P)),
            css(lit([194, 30, 108], P)), css(lit([252, 134, 192], P))
        ];
        var nLeaf = Math.max(12, Math.round(bw * bh / 20));
        var i, x, y;
        for (i = 0; i < nLeaf; i++) {
            x = Math.round(x0 + hash2(seed + i, 1) * bw);
            y = Math.round(y0 + Math.pow(hash2(seed + i, 2), 1.55) * bh);
            rect(ctx, x, y, 3, 2, i % 3 ? leaf1 : leaf2);
        }
        var nFl = Math.max(14, Math.round(bw * bh / 14));
        for (i = 0; i < nFl; i++) {
            x = Math.round(x0 + hash2(seed + i, 11) * bw);
            y = Math.round(y0 + Math.pow(hash2(seed + i, 12), 1.75) * bh);
            rect(ctx, x, y, 2, 2, flCols[i % flCols.length]);
        }
        for (i = 0; i < Math.max(3, Math.round(bw / 14)); i++) {
            var vx = Math.round(x0 + hash2(seed + i, 21) * bw);
            var len = Math.round(bh * (0.25 + hash2(seed + i, 22) * 0.55));
            for (var j = 0; j < len; j += 2) {
                var dx = Math.round(Math.sin(j * 0.22 + i) * 1.5);
                rect(ctx, vx + dx, Math.round(y0 + bh * 0.45 + j), 2, 2, (j + i) % 3 === 0 ? flCols[i % flCols.length] : leaf1);
            }
        }
    }

    // Iglesia colonial con torres campanario, cúpula de talavera y portada luminosa.
    function drawColonialChurch(ctx, x, base, wallCol, trimCol, domeCol, scale, P, nightOn, bellsRing) {
        var s = scale || 1;
        var w = Math.max(14, Math.round(26 * s)), h = Math.max(10, Math.round(16 * s));
        var tw = Math.max(4, Math.round(7 * s)), th = Math.max(18, Math.round(28 * s));
        var x0 = Math.round(x - w / 2);
        var wall = lit(wallCol, P), trim = lit(trimCol, P), dome = lit(domeCol, P);
        if (nightOn) {
            wall = mix(wall, [255, 210, 130], 0.16 * P.night);
            trim = mix(trim, [255, 224, 156], 0.12 * P.night);
        }
        var wallC = css(wall), wallD = css(mul(wall, 0.82)), trimC = css(trim);
        var domeC = css(dome), domeRib = css(mix(dome, [255, 246, 200], 0.45));
        var openC = nightOn ? "#ffd884" : css(lit([76, 56, 50], P));
        var doorC = nightOn ? "#ffca72" : css(lit([96, 62, 44], P));
        var snow = css(lit([238, 242, 250], P)), sc = P.snowCover;

        // Cúpula con gajos de talavera detrás de la fachada.
        var cx = Math.round(x + 7 * s), cr = Math.max(4, Math.round(7 * s)), dby = base - h;
        rect(ctx, cx - cr, dby - Math.round(cr * 0.5), cr * 2 + 1, Math.round(cr * 0.6), wallC);
        ell(ctx, cx, dby - Math.round(cr * 0.5), cr, cr, domeC);
        rect(ctx, cx - cr, dby - 1, cr * 2 + 1, cr + 2, wallC);
        for (var rib = -cr + 2; rib <= cr - 2; rib += Math.max(2, Math.round(3 * s))) {
            rect(ctx, cx + rib, dby - Math.round(cr * 0.9), 1, Math.round(cr * 0.8), domeRib);
        }
        rect(ctx, cx - 1, dby - cr - Math.round(cr * 0.5) - 2, 3, 3, trimC);
        rect(ctx, cx, dby - cr - Math.round(cr * 0.5) - 4, 1, 2, trimC);
        if (sc > 0.2) rect(ctx, cx - Math.round(cr * 0.6), dby - Math.round(cr * 1.4), Math.round(cr * 1.2), 1, snow);

        // Nave principal.
        rect(ctx, x0, base - h, w, h, wallC);
        rect(ctx, x0 + w - 2, base - h, 2, h, wallD);
        rect(ctx, x0 - 1, base - h, w + 2, 2, trimC);
        if (sc > 0.2) rect(ctx, x0 - 1, base - h - 1, w + 2, 1, snow);

        // Dos torres campanario.
        var towers = [x0 - tw + 2, x0 + w - 2];
        for (var i = 0; i < 2; i++) {
            var tx = towers[i], ty = base - th;
            rect(ctx, tx, ty, tw, th, wallC);
            rect(ctx, tx + tw - 1, ty, 1, th, wallD);
            rect(ctx, tx - 1, ty, tw + 2, 1, trimC);
            rect(ctx, tx - 1, ty + Math.round(th * 0.42), tw + 2, 1, trimC);
            // Vano del campanario + campana dorada.
            var bw = Math.max(2, tw - 4), bh = Math.max(3, Math.round(5 * s));
            rect(ctx, tx + Math.floor((tw - bw) / 2), ty + 3, bw, bh, openC);
            rect(ctx, tx + Math.floor(tw / 2), ty + 4, 1, 2, css(lit([214, 174, 72], P)));
            // Cupulín y cruz.
            var ch = Math.max(2, Math.round(3 * s));
            rect(ctx, tx + 1, ty - ch, Math.max(2, tw - 2), ch, domeC);
            var crossX = tx + Math.floor(tw / 2);
            rect(ctx, crossX, ty - ch - 4, 1, 4, trimC);
            rect(ctx, crossX - 1, ty - ch - 3, 3, 1, trimC);
            if (sc > 0.2) rect(ctx, tx + 1, ty - ch - 1, Math.max(2, tw - 2), 1, snow);
        }

        // Portada central y rosetón.
        var pw = Math.max(6, Math.round(8 * s)), ph = Math.max(7, Math.round(10 * s));
        rect(ctx, Math.round(x - pw / 2), base - ph, pw, ph, trimC);
        var dw = Math.max(2, Math.round(4 * s)), dh = Math.max(5, Math.round(7 * s));
        rect(ctx, Math.round(x - dw / 2), base - dh, dw, dh, doorC);
        rect(ctx, Math.round(x) - 1, base - Math.round(h * 0.78), 2, 2, openC);

        if (nightOn) {
            glow(ctx, x, base - Math.round(h * 0.6), Math.round(18 * s), "#ffc86c", 0.16 * P.night);
        }
        if (bellsRing > 0) {
            var r1 = Math.round((1.4 - bellsRing) * 18);
            if (r1 > 2) {
                ctx.globalAlpha = clamp(bellsRing, 0, 1) * 0.75;
                var bx = towers[0] + Math.floor(tw / 2), by = base - th + 4;
                rect(ctx, bx - r1, by - 1, 1, 3, "#fff0a8");
                rect(ctx, bx + r1, by - 1, 1, 3, "#fff0a8");
                rect(ctx, bx - Math.round(r1 * 0.6), by - Math.round(r1 * 0.6), 2, 1, "#fff0a8");
                rect(ctx, bx + Math.round(r1 * 0.6), by - Math.round(r1 * 0.6), 2, 1, "#fff0a8");
                ctx.globalAlpha = 1;
            }
        }
    }

    // Tira de papel picado con banderitas caladas y foquitos cálidos de noche.
    function drawPapelString(ctx, x0, x1, y0, y1, sag, P, t, seed, waveAmt) {
        var span = x1 - x0;
        if (span < 12) return;
        var cordC = css(lit([54, 48, 58], P)), x;
        ctx.fillStyle = cordC;
        for (x = x0; x <= x1; x++) {
            var u = (x - x0) / span;
            var yy = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag);
            ctx.fillRect(x, yy, 1, 1);
        }
        var step = span > 180 ? 9 : 7, n = 0;
        var night = P.night > 0.35;
        for (x = x0 + 3; x + 5 < x1; x += step) {
            var uu = (x + 2 - x0) / span;
            var wy = Math.round(y0 + (y1 - y0) * uu + Math.sin(uu * Math.PI) * sag) + 1;
            var flutter = OPT.noFlash ? 0 : Math.round(Math.sin(t * (waveAmt > 0 ? 11 : 3.2) + n * 0.9 + seed) * (waveAmt > 0 ? 1.4 : 0.6));
            var c = PAPEL_COLS[(n + seed) % PAPEL_COLS.length];
            var col = css(mix(lit(c, P), c, night ? 0.35 : 0.28));
            var bw = step >= 9 ? 6 : 5, bh = step >= 9 ? 6 : 5;
            rect(ctx, x, wy, bw, bh, col);
            // Borde picado inferior.
            for (var k = 0; k < bw; k += 2) rect(ctx, x + k + (flutter > 0 ? 1 : 0), wy + bh, 1, 1, col);
            // Calado interior (perforaciones del papel picado).
            ctx.clearRect(x + 1, wy + 1, 1, 1);
            ctx.clearRect(x + bw - 2, wy + 1, 1, 1);
            ctx.clearRect(x + Math.floor(bw / 2), wy + 2, 1, 1);
            if (bh >= 6) {
                ctx.clearRect(x + 1, wy + 4, 1, 1);
                ctx.clearRect(x + bw - 2, wy + 4, 1, 1);
            }
            // Foquito cálido entre banderitas por la noche.
            if (night && n % 2 === 0) {
                var on = OPT.noFlash || hash2(n + seed * 13, Math.floor(t * 2)) > 0.12;
                if (on) {
                    glow(ctx, x - 1, wy, 3, "#ffd98c", 0.22 * P.night);
                    rect(ctx, x - 1, wy, 1, 1, "#fff2c6");
                }
            }
            n++;
        }
    }

    // Águila real mexicana (19×9) en vuelo: cabeza dorada-castaña, alas oscuras, cola barrada.
    var MM_EAGLE = {
        glide: [
            "...................", ".f.f...............", "..ffwwww...........", "....wwwwwwww.......",
            "tt...bbbbbbbbbhh...", "tttbbbbbbbbbbbhhhy.", "tt....bbbbbbb......", "...................", "..................."
        ],
        up: [
            "f.f................", ".ff................", "..fww..............", "...wwwwww..........",
            "tt...bbwwwwbbbhh...", "tttbbbbbbbbbbbhhhy.", "tt....bbbbbbb......", "...................", "..................."
        ],
        level: [
            "...................", "...................", "...................", "..ffwwwwwwwww......",
            "tt...bbbbbbbbbhh...", "tttbbbbbbbbbbbhhhy.", "tt....bbbbbbb......", "...................", "..................."
        ],
        down: [
            "...................", "...................", "...................", "...................",
            "tt...bbbbbbbbbhh...", "tttbbbbbbbbbbbhhhy.", "tt...wwwwwwwbb.....", "...wwwww...........", ".ff.f.............."
        ],
        turn: [
            "...................", "...................", ".f.f...........f.f.", "..ffww...h...wwff..",
            "....wwwwbbbwwww....", ".......wbbbw.......", "........ttt........", ".......t.t.t.......", "..................."
        ]
    };
    var MM_EAGLE_PAL = { b: [76, 52, 36], w: [60, 42, 30], f: [40, 28, 22], h: [176, 128, 62], t: [110, 86, 66], y: [232, 184, 52] };

    function drawGoldenEagle(ctx, e, P) {
        var vx = e.vx || e.drift, f;
        if (Math.abs(vx) < 1.5) f = MM_EAGLE.turn;
        else if (e.flap > 0) f = [MM_EAGLE.up, MM_EAGLE.level, MM_EAGLE.down, MM_EAGLE.level][Math.floor(e.flap * 5) % 4];
        else f = MM_EAGLE.glide;
        var x = Math.round(e.x) - 9, y = Math.round(e.y) - 5, flip = vx < 0 && f !== MM_EAGLE.turn;
        sprite(ctx, f, x, y, flip, MM_EAGLE_PAL, function (v) { return css(lit(v, P)); });
    }

    // ---------- CRITTERS Y VEHICLES propios (prefijo mm) ----------

    // Burrito rural mexicano (11×9, mira a la derecha).
    var BURRO = {
        stand: [
            ".......e.e.", ".......e.e.", "........hh.", ".......hhkn", "t..bbbbbb..",
            ".bbbbbbbb..", ".bwwwwbb...", "..l.l.l.l..", "..d.d.d.d.."
        ],
        walk: [
            ".......e.e.", ".......e.e.", "........hh.", ".......hhkn", "t..bbbbbb..",
            ".bbbbbbbb..", ".bwwwwbb...", ".l..l..l.l.", ".d..d..d.d."
        ],
        graze: [
            "...........", "...........", "...........", "...........", "t..bbbbbb..",
            ".bbbbbbbbh.", ".bwwwwbbhe.", "..l.l.l.hkn", "..d.d.d.d.."
        ]
    };
    var BURRO_PAL = {
        b: [134, 126, 122], h: [122, 114, 110], e: [104, 96, 94],
        k: [26, 22, 22], n: [188, 178, 170], t: [82, 74, 72],
        w: [176, 168, 162], l: [110, 102, 100], d: [48, 42, 40]
    };
    CRITTERS.mmBurro = function (ctx, c, P) {
        var f = c.state === "graze" ? BURRO.graze : (Math.floor(c.dist / 3) % 2 ? BURRO.walk : BURRO.stand);
        var hop = c.jump > 0 ? Math.round(Math.sin(c.jump * Math.PI * 2) * 3) : 0;
        sprite(ctx, f, Math.round(c.x) - 5, Math.round(c.y) - 8 - hop, c.dir < 0, BURRO_PAL, function (v) { return css(lit(v, P)); });
        // Pequeño sarape de colores sobre el lomo.
        if (c.sarape) {
            var sx = Math.round(c.x) - 2, sy = Math.round(c.y) - 4 - hop;
            rect(ctx, sx, sy, 4, 2, css(lit(c.sarape, P)));
            rect(ctx, sx + 1, sy, 1, 2, css(lit([246, 206, 70], P)));
        }
    };

    // Músico de callejoneada (estudiantina de Guanajuato: capa negra, beca roja, guitarra y notas).
    CRITTERS.mmMusician = function (ctx, c, P, t) {
        var x = Math.round(c.x), y = Math.round(c.y), d = c.dir;
        var leg = Math.floor(c.dist / 3) % 2;
        var cape = css(lit([32, 30, 42], P)), trim = css(lit([196, 44, 62], P));
        var skin = css(lit(c.skin, P)), hair = css(lit([30, 22, 20], P));
        var wood = css(lit([184, 118, 60], P)), dark = css(lit([48, 36, 36], P));
        // Piernas.
        rect(ctx, x - 1 + (leg ? -1 : 0), y - 3, 1, 3, cape);
        rect(ctx, x + 1 + (leg ? 1 : 0), y - 3, 1, 3, cape);
        // Capa negra y cinta roja (beca) de estudiantina.
        rect(ctx, x - 2, y - 9, 5, 6, cape);
        rect(ctx, x - d * 2, y - 8, 1, 5, cape);
        rect(ctx, x - 1, y - 8, 3, 1, trim);
        rect(ctx, x + d, y - 7, 1, 2, trim);
        // Cabeza y boina.
        rect(ctx, x - 1, y - 12, 3, 3, skin);
        rect(ctx, x - 2, y - 13, 5, 1, hair);
        rect(ctx, x - 1, y - 14, 3, 1, cape);
        // Guitarra / mandolina.
        var gx = x + d * 2;
        rect(ctx, gx - 1, y - 7, 3, 3, wood);
        rect(ctx, gx, y - 6, 1, 1, dark);
        rect(ctx, gx + d * 2, y - 8, 2, 1, wood);
        // Notas musicales flotando sobre la callejoneada.
        var phase = (t * 1.4 + c.ph) % 2.4;
        if (phase < 1.8) {
            var ny = y - 16 - Math.round(phase * 5), nx = x + Math.round(Math.sin(t * 3 + c.ph) * 2);
            var nc = P.night > 0.35 ? "#ffe690" : css(lit([240, 180, 60], P));
            ctx.globalAlpha = clamp(1 - phase / 1.8, 0.15, 0.95);
            rect(ctx, nx, ny, 2, 1, nc);
            rect(ctx, nx + 1, ny - 2, 1, 2, nc);
            rect(ctx, nx + 2, ny - 2, 1, 1, nc);
            ctx.globalAlpha = 1;
        }
    };

    // Gato en azotea / callejón (8×6).
    var ROOF_CAT = {
        walk1: ["..c..c..", ".tcccc..", "t.cccc..", ".cccccc.", "..c..c..", "..w..w.."],
        walk2: ["..c..c..", ".tcccc..", "t.cccc..", ".cccccc.", ".c....c.", ".w....w."],
        sit:   ["...c.c..", "...ccc..", "..tccc..", ".tcccc..", "..cccc..", "..ww.w.."]
    };
    var ROOF_CAT_PAL = { c: [42, 40, 52], t: [58, 56, 70], w: [236, 232, 224] };
    CRITTERS.mmRoofCat = function (ctx, c, P) {
        var f = c.state === "sit" ? ROOF_CAT.sit : (Math.floor(c.dist / 3) % 2 ? ROOF_CAT.walk1 : ROOF_CAT.walk2);
        var hop = c.jump > 0 ? Math.round(Math.sin(c.jump * Math.PI * 2) * 4) : 0;
        var x = Math.round(c.x) - 4, y = Math.round(c.y) - 6 - hop;
        sprite(ctx, f, x, y, c.dir < 0, ROOF_CAT_PAL, function (v) { return css(lit(v, P)); });
        // Ojos brillantes de noche.
        if (P.night > 0.45) {
            var ex = c.dir > 0 ? x + 4 : x + 2;
            rect(ctx, ex, y + 1, 1, 1, "#ffe870");
            rect(ctx, ex + 1, y + 1, 1, 1, "#ffe870");
        }
        if (c.jump > 0.2) {
            rect(ctx, Math.round(c.x), y - 4, 1, 2, "#ff78a8");
            rect(ctx, Math.round(c.x) - 1, y - 5, 3, 1, "#ff78a8");
        }
    };

    // Nadador del cenote (con o sin flotador colorido).
    CRITTERS.mmSwimmer = function (ctx, s, P, t) {
        var x = Math.round(s.x), y = Math.round(s.y + Math.sin(t * 2.2 + s.ph) * 0.7), d = s.dir;
        var skin = css(lit(s.skin, P)), hair = css(lit(s.hair, P));
        var ripple = css(mix(lit([210, 250, 248], P), [90, 220, 220], 0.3));
        if (s.ring) {
            rect(ctx, x - 3, y + 1, 7, 2, css(lit(s.ring, P)));
            rect(ctx, x - 1, y + 1, 1, 2, css(lit([246, 246, 240], P)));
        }
        rect(ctx, x - 1, y - 1, 3, 1, hair);
        rect(ctx, x - 1, y, 3, 2, skin);
        rect(ctx, d > 0 ? x - 1 : x + 1, y, 1, 1, hair);
        ctx.globalAlpha = 0.65;
        rect(ctx, x - 3, y + 2, 7, 1, ripple);
        ctx.globalAlpha = 1;
        if (!s.ring && s.speed > 0.2) {
            var f = Math.floor(t * 3 + s.ph) % 4;
            if (f === 0) rect(ctx, x + d * 3, y, 1, 2, skin);
            else if (f === 1) rect(ctx, x + d * 2, y - 2, 1, 2, skin);
            else if (f === 2) rect(ctx, x - d * 2, y - 1, 1, 2, skin);
            else rect(ctx, x - d * 3, y + 1, 2, 1, ripple);
        }
    };

    // Visitante del muelle del cenote (usa drawPerson para mantener consistencia total con Pixel City).
    CRITTERS.mmPierWalker = function (ctx, p, P) {
        drawPerson(ctx, p, P);
    };

    // Camioneta rural mexicana de redilas (14×6) para el camino del valle de volcanes.
    VEHICLES.mmTruck = function (ctx, car, P) {
        var d = car.dir, x0 = Math.round(car.x) - 7, yb = Math.round(car.y);
        var c = lit(car.col, P), body = css(c), hi = css(mix(c, [255, 255, 255], 0.25)), dark = css(mul(c, 0.72));
        var wood = css(lit([168, 114, 66], P)), woodD = css(lit([116, 76, 44], P));
        var night = P.night > 0.4;
        var glass = night ? "#303850" : css(mix([150, 195, 232], P.hor, 0.3));
        function px(o, r, len, col) { rect(ctx, d > 0 ? x0 + o : x0 + 14 - o - len, yb - r, len, 1, col); }
        // Redilas de madera en la caja trasera.
        px(0, 5, 7, wood);
        px(0, 4, 1, woodD); px(3, 4, 1, woodD); px(6, 4, 1, woodD);
        px(0, 3, 7, wood);
        // Cabina y cofre.
        px(7, 5, 4, hi);
        px(7, 4, 4, body);
        px(9, 4, 2, glass);
        px(7, 3, 7, body);
        px(0, 2, 14, body);
        px(0, 1, 14, dark);
        // Llantas.
        px(2, 0, 2, "#1c1c24"); px(10, 0, 2, "#1c1c24");
        if (night) {
            px(13, 2, 1, "#fff6c8");
            px(0, 2, 1, "#ff4040");
            ctx.globalAlpha = 0.24;
            px(14, 2, 7, "#fff0b8");
            px(15, 1, 5, "#fff0b8");
            ctx.globalAlpha = 1;
        }
    };

    // =========================================================================================
    // 1. VOLCANES AL ALBA (volcanes)
    // Popocatépetl humeante e Iztaccíhuatl nevados, santuario de talavera en el cerro,
    // pueblo colonial, milpas, magueyes con quiote, nopal, fogata, burros y águila real.
    // =========================================================================================

    function popoY(x, cx, top, baseY, spanL, spanR, crater) {
        var u = Math.abs(x - cx) - crater;
        if (u <= 0) return top + 1 + ((Math.abs(x - cx) % 4 === 0) ? 1 : 0);
        var sp = x < cx ? spanL : spanR;
        u = Math.min(1, u / sp);
        return top + (baseY - top) * (1 - Math.pow(1 - u, 1.72));
    }

    function iztaY(x, x0, x1, baseY, peakH) {
        var span = Math.max(40, x1 - x0);
        var u = (x - x0) / span;
        if (u < -0.15 || u > 1.15) return baseY + 6;
        // Perfil de la Mujer Dormida: cabeza, pecho, rodillas y pies.
        var peaks = [
            [0.16, 0.56, 0.08], [0.36, 0.88, 0.13], [0.54, 0.74, 0.09],
            [0.73, 0.66, 0.10], [0.89, 0.44, 0.08]
        ];
        var h = 0;
        for (var i = 0; i < peaks.length; i++) {
            var d = (u - peaks[i][0]) / peaks[i][2];
            h += peaks[i][1] * Math.exp(-d * d);
        }
        var body = (u - 0.52) / 0.44;
        h += 0.48 * Math.exp(-Math.pow(body, 4));
        return baseY - h * peakH;
    }

    function createVolcanes(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y;
        var w = baseWorld(W, H, opts, "volcanes");
        w.crowd = 7;
        w.hero = Math.round(W * 0.57);

        w.yBase = Math.round(H * 0.62);
        w.yW = w.yBase;
        w.base = w.yBase;
        w.axis = w.yBase;
        w.yRoad = Math.round(H * 0.80);
        w.yP = w.yRoad + Math.max(7, Math.round(H * 0.04));
        w.ground = w.yP;

        // Volcanes: proporcionales tanto en 16:9 como en vertical.
        var narrow = W < H * 0.9;
        var popoCx = Math.round(W * (narrow ? 0.62 : 0.63));
        var popoTop = Math.round(H * (narrow ? 0.22 : 0.19));
        var popoCrater = Math.max(4, Math.round(Math.min(W, H) * 0.028));
        var popoSpan = Math.round(Math.max(W * 0.26, H * 0.40));
        w.popo = { cx: popoCx, top: popoTop, crater: popoCrater, spanL: popoSpan, spanR: Math.round(popoSpan * 1.06), y: [], tongues: [], gullies: [] };
        for (i = 0; i < 9; i++) w.popo.gullies.push(-0.85 + (i + 0.3 + R() * 0.4) * (1.7 / 9));

        var izX0 = Math.round(W * (narrow ? -0.04 : 0.03));
        var izX1 = Math.round(W * (narrow ? 0.52 : 0.48));
        var izPeakH = Math.round(H * (narrow ? 0.24 : 0.25));
        w.izta = { x0: izX0, x1: izX1, y: [], snowOff: [] };

        for (x = 0; x < W; x++) {
            var n1 = (Math.sin(x * 0.09 + 1.2) + Math.sin(x * 0.23) * 0.5) * 1.6;
            var n2 = Math.sin(x * 0.14 + 3.1) * 1.2;
            w.popo.y.push(Math.round(popoY(x, popoCx, popoTop, w.yBase + 6, w.popo.spanL, w.popo.spanR, popoCrater) + n2));
            w.popo.tongues.push(Math.round(Math.abs(Math.sin(x * 0.17 + 0.7) * 5 + Math.sin(x * 0.37) * 2.5)));
            w.izta.y.push(Math.round(iztaY(x, izX0, izX1, w.yBase + 4, izPeakH) + n1));
            w.izta.snowOff.push(Math.round(9 + Math.abs(Math.sin(x * 0.19) * 5) + H * 0.025));
        }

        // Lomas lejanas azuladas al pie de los volcanes.
        w.lomas = makeRidge(R, W, w.yBase + 4, H * 0.06, H * 0.02, Math.max(3, Math.round(W / 110) + 2), 0.18, 0.9);

        // Bandas de milpas y cultivos entre yBase y yRoad.
        w.bands = [];
        y = w.yBase + 2;
        var bh = Math.max(3, Math.round(H * 0.015));
        while (y < w.yRoad) {
            var cols = [];
            var cx = -ri(R, 0, 20);
            while (cx < W) {
                var cw = ri(R, Math.max(18, Math.round(W * 0.06)), Math.max(34, Math.round(W * 0.16)));
                cols.push({ x: cx, w: cw, kind: ri(R, 0, 4) });
                cx += cw;
            }
            w.bands.push({ y: y, h: Math.min(bh, w.yRoad - y), plots: cols });
            y += bh;
            bh = Math.min(Math.max(8, Math.round(H * 0.04)), bh + 1);
        }

        // Cerro de la pirámide con santuario amarillo de cúpula de talavera (en la zona hero).
        var hillX = Math.round(W * (narrow ? 0.48 : 0.50));
        var hillR = Math.max(26, Math.round(Math.min(W * 0.16, H * 0.24)));
        var hillH = Math.max(18, Math.round(H * 0.095));
        w.sanctuary = { x: hillX, baseY: w.yBase + Math.round((w.yRoad - w.yBase) * 0.38), r: hillR, h: hillH, scale: clamp(H / 290, 0.72, 1.35) };
        w.sanctuary.topY = w.sanctuary.baseY - hillH + 2;

        // Casitas coloniales del pueblo flanqueando el cerro.
        w.houses = [];
        var nHouses = Math.max(14, Math.round(W / 11));
        for (i = 0; i < nHouses; i++) {
            var leftSide = i % 2 === 0;
            var hx = leftSide
                ? ri(R, Math.max(4, hillX - hillR * 2 - 20), Math.max(8, hillX - Math.round(hillR * 0.65)))
                : ri(R, Math.min(W - 14, hillX + Math.round(hillR * 0.65)), Math.min(W - 10, hillX + hillR * 2 + 24));
            var hy = ri(R, w.sanctuary.baseY - 2, w.yRoad - 3);
            var hw = ri(R, 6, 12), hh = ri(R, 4, 8);
            w.houses.push({
                x: hx, y: hy, w: hw, h: hh,
                col: pick(R, MURO_COLS), tile: R() < 0.65, seed: ri(R, 1, 9999)
            });
        }
        w.houses.sort(function (a, b) { return a.y - b.y; });

        // Capilla secundaria en un costado si la pantalla es ancha.
        w.chapel = W >= 240 ? {
            x: Math.round(hillX + hillR * 1.45),
            y: w.sanctuary.baseY + 2,
            scale: w.sanctuary.scale * 0.68
        } : null;

        // Árboles en los linderos de las milpas.
        w.valleyTrees = [];
        for (i = 0; i < Math.max(10, Math.round(W / 24)); i++) {
            var tx = ri(R, 4, W - 4), ty = ri(R, w.yBase + 6, w.yRoad - 3);
            if (Math.abs(tx - hillX) < hillR * 0.7 && ty < w.sanctuary.baseY + 2) continue;
            w.valleyTrees.push({ x: tx, y: ty, r: ri(R, 2, 4) });
        }

        // Faroles del pueblo a lo largo del camino.
        for (x = ri(R, 18, 36); x < W - 12; x += ri(R, Math.max(36, Math.round(W * 0.11)), Math.max(58, Math.round(W * 0.17)))) {
            w.lamps.push(x);
        }

        // Fogata cálida de la vereda (visible también en vertical!).
        w.fire = { x: clamp(Math.round(w.hero - Math.min(34, W * 0.12)), 16, W - 16), y: Math.min(H - 10, w.yP + Math.max(10, Math.round((H - w.yP) * 0.45))) };
        w.fireBoost = 0;

        // Pradera y flores silvestres / cempasúchil.
        w.grass = [];
        for (i = 0; i < Math.round(W * (H - w.yP) / 38); i++) {
            w.grass.push({ x: ri(R, 0, W - 1), y: ri(R, w.yP + 1, H - 1), light: R() < 0.5 });
        }
        w.flowers = [];
        var flPal = [[250, 150, 30], [255, 188, 40], [240, 110, 30], [236, 90, 140], [250, 240, 210]];
        for (i = 0; i < Math.max(18, Math.round(W / 9)); i++) {
            w.flowers.push({ x: ri(R, 2, W - 3), y: ri(R, w.yP + 3, H - 3), col: pick(R, flPal) });
        }

        // Albarrada de piedra en el borde derecho/izquierdo del primer plano.
        w.wallX0 = Math.round(W * 0.62);
        w.wallX1 = Math.round(W * 0.90);

        // Magueyes y nopal de primer plano (en los bordes para no tapar el centro en celular).
        var mScale = clamp(H / 270, 0.8, 1.5);
        w.magueyes = [
            { x: Math.round(W * 0.10), y: H - 2, size: Math.round(28 * mScale), quiote: true, seed: ri(R, 1, 999) },
            { x: Math.round(W * 0.92), y: H - 1, size: Math.round(20 * mScale), quiote: false, seed: ri(R, 1, 999) }
        ];
        if (W >= 260) {
            w.magueyes.push({ x: Math.round(W * 0.30), y: H + 1, size: Math.round(15 * mScale), quiote: false, seed: ri(R, 1, 999) });
        }
        w.nopal = { x: Math.round(W * 0.82), y: H - 4, scale: clamp(H / 290, 0.75, 1.35), seed: ri(R, 1, 999) };

        // Carriles de caminantes.
        w.lanes = [w.yRoad + 4, w.yRoad + Math.max(6, Math.round(H * 0.028))];
        if (H - w.yP > 22) w.lanes.push(Math.min(H - 6, w.yP + Math.round((H - w.yP) * 0.42)));

        // Silueta contra el cielo: volcanes, lomas y santuario.
        w.sky = [];
        for (x = 0; x < W; x++) {
            var sy = Math.min(w.popo.y[x], w.izta.y[x], w.lomas[x]);
            var ds = Math.abs(x - w.sanctuary.x);
            if (ds < Math.round(16 * w.sanctuary.scale)) {
                sy = Math.min(sy, w.sanctuary.topY - Math.round(28 * w.sanctuary.scale));
            }
            w.sky.push(clamp(sy, 0, w.yBase));
        }

        genSky(w, R);
        initLife(w, R);

        // Vida propia de los volcanes.
        w.eagle = null;
        w.fumarole = [];
        w.doves = [];
        w.sparksFire = [];
        w.bellRing = 0;
        w.craterBoost = 0;
        w.timers.eagle = 14;
        w.timers.truck = 8;
        w.timers.burro = 3;

        // 1 o 2 burros pastando en la pradera.
        var nb = W >= 300 ? 2 : 1;
        for (i = 0; i < nb; i++) {
            w.critters.push({
                kind: "mmBurro",
                x: ri(R, Math.round(W * 0.2), Math.round(W * 0.8)),
                y: clamp(w.yP + ri(R, 8, Math.max(10, H - w.yP - 8)), w.yP + 6, H - 5),
                dir: R() < 0.5 ? 1 : -1, state: "graze", tm: 2 + R() * 5, dist: 0, jump: 0,
                sarape: i === 0 ? [204, 48, 72] : [48, 134, 176]
            });
        }
        return w;
    }

    function milpaCol(kind, month) {
        var spring = month >= 2 && month <= 4, summer = month >= 5 && month <= 8, autumn = month >= 9 && month <= 10;
        if (kind === 0) return summer ? [102, 148, 66] : (autumn ? [194, 166, 78] : (spring ? [118, 158, 74] : [142, 122, 84]));
        if (kind === 1) return summer ? [82, 128, 66] : (autumn ? [174, 134, 68] : [116, 136, 74]);
        if (kind === 2) return [134, 96, 66];
        if (kind === 3) return autumn ? [222, 148, 42] : [136, 164, 76]; // cempasúchil en otoño
        return [186, 156, 88];
    }

    function drawVolcanes(ctx, w, P, t) {
        var W = w.W, H = w.H, yBase = w.yBase, hour = P.hour, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var sun = sunPos(w, hour);
        var side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) * (1 - P.rain) : 0.2;
        var sc = P.snowCover, snowL = lit([246, 246, 252], P), snowM = lit([212, 220, 240], P), snowS = lit([164, 178, 214], P);
        var rockL = lit([132, 108, 136], P), rockS = lit([84, 72, 108], P);
        var mist = mix(P.haze, [156, 176, 210], 0.35 * P.amb);
        var m = today(w).getMonth();
        var nightOn = P.night > 0.35;

        // 1. Iztaccíhuatl (mujer dormida, más lejana y azulada).
        var izX0 = Math.max(0, w.izta.x0 - 20), izX1 = Math.min(W, w.izta.x1 + 24);
        for (x = izX0; x < izX1; x += 2) {
            var h = w.izta.y[x];
            if (h >= yBase + 2) continue;
            var pend = (w.izta.y[Math.min(W - 1, x + 2)] - w.izta.y[Math.max(0, x - 2)]) * 0.16;
            var sl = h + w.izta.snowOff[x] + Math.round(sc * 18);
            for (y = h; y < yBase + 4; y += 2) {
                var by = BAYER[y & 3][x & 3];
                var tv = 0.44 + pend - side * 0.18 + (y - h) * 0.006;
                var col;
                if (y < sl) col = tv * 16 < by - 2 ? snowL : (tv * 16 < by + 5 ? snowM : snowS);
                else col = tv * 16 > by + 1 ? rockS : rockL;
                col = mix(col, mist, clamp(0.32 + (y - h) / Math.max(60, H * 0.55), 0.25, 0.72));
                rect(ctx, x, y, 2, 2, css(col));
            }
        }

        // 2. Popocatépetl (cono imponente con nieve, lenguas y barrancas).
        var p = w.popo;
        var px0 = Math.max(0, p.cx - p.spanL - 4), px1 = Math.min(W, p.cx + p.spanR + 4);
        for (x = px0; x < px1; x += 2) {
            var ph = p.y[x];
            if (ph >= yBase + 4) continue;
            var lado = (x - p.cx) / Math.max(1, p.spanL);
            var snowBase = p.top + Math.round((yBase - p.top) * (0.28 + sc * 0.26)) + Math.round(Math.abs(x - p.cx) * 0.05) + p.tongues[x];
            for (y = ph; y < yBase + 5; y += 2) {
                var by2 = BAYER[y & 3][x & 3];
                var tv2 = 0.32 + (lado - side * 0.35) * 0.8 + (y - ph) * 0.0015;
                var gully = 0;
                for (i = 0; i < p.gullies.length; i++) {
                    var xb = p.cx + p.gullies[i] * (y - p.top + 4) * 0.92;
                    if (Math.abs(x - xb) < 1.3) { gully = 1; break; }
                }
                var c2;
                if (y < snowBase + gully * 7) {
                    c2 = (tv2 * 16 > by2 + 1 || gully) ? snowS : (tv2 < 0.22 ? snowL : snowM);
                } else {
                    c2 = (tv2 * 16 > by2 + 1 || gully) ? rockS : rockL;
                    if (gully) c2 = mix(c2, lit([56, 48, 80], P), 0.32);
                }
                c2 = mix(c2, mist, clamp((y - (p.top + (yBase - p.top) * 0.55)) / Math.max(40, H * 0.35), 0, 0.52));
                rect(ctx, x, y, 2, 2, css(c2));
            }
        }
        // Brillo cálido del cráter del Popo de noche.
        if (P.night > 0.45) {
            var cGlow = (0.35 + (w.craterBoost > 0 ? 0.45 : 0)) * P.night;
            ellGlow(ctx, p.cx, p.top + 1, p.crater + 8, 6, "#ff6e32", cGlow);
            rect(ctx, p.cx - p.crater + 1, p.top, p.crater * 2 - 1, 2, "#ff9c4c");
            rect(ctx, p.cx - Math.max(2, Math.floor(p.crater / 2)), p.top - 1, Math.max(4, p.crater), 1, "#ffd278");
        }

        // 3. Lomas lejanas azuladas.
        var lomaC = rangeCol([98, 124, 152], P, 1), lomaS = mul(lomaC, 0.85), lomaHi = mix(lomaC, [230, 240, 250], 0.18);
        for (x = 0; x < W; x++) {
            var ly = w.lomas[x];
            rect(ctx, x, ly, 1, yBase + 6 - ly, css(w.lomas.face[x] * side < -0.2 ? lomaS : lomaC));
            rect(ctx, x, ly, 1, 1, css(lomaHi));
        }

        if (P.fog > 0.02) {
            ctx.fillStyle = css(P.fogc);
            for (var fy = 0; fy < Math.round(H * 0.16); fy += 2) {
                var fu = 1 - fy / Math.round(H * 0.16);
                ctx.globalAlpha = 0.42 * P.fog * fu * fu;
                ctx.fillRect(0, yBase + 2 - fy, W, 2);
            }
            ctx.globalAlpha = 1;
        }

        // 4. Valle de milpas y parcelas en perspectiva.
        var baseGrass = mix(lit([92, 130, 70], P), snowL, clamp(sc * 0.9, 0, 0.85));
        rect(ctx, 0, yBase + 2, W, w.yRoad - yBase, css(baseGrass));
        var hedgeC = css(mix(lit([56, 92, 54], P), snowL, sc * 0.5));
        for (i = 0; i < w.bands.length; i++) {
            var b = w.bands[i];
            var farMix = clamp(1 - (b.y - yBase) / Math.max(1, w.yRoad - yBase), 0, 1) * 0.35;
            for (var j = 0; j < b.plots.length; j++) {
                var pl = b.plots[j];
                var pc = mix(lit(milpaCol(pl.kind, m), P), mix(baseGrass, P.haze, 0.3), farMix);
                if (sc > 0.1) pc = mix(pc, snowL, clamp(sc * 0.85, 0, 0.8));
                var fur = css(mul(pc, 0.84));
                rect(ctx, pl.x, b.y, pl.w, b.h, css(pc));
                if (b.h >= 4) {
                    for (var ry = b.y + 1; ry < b.y + b.h; ry += 2) rect(ctx, pl.x, ry, pl.w, 1, fur);
                }
                if (pl.x >= 0 && pl.x < W) rect(ctx, pl.x, b.y, 1, b.h, hedgeC);
            }
            rect(ctx, 0, b.y, W, 1, hedgeC);
        }

        // Árboles del valle.
        var trD = css(lit([50, 88, 52], P)), trL = css(lit([84, 126, 66], P));
        for (i = 0; i < w.valleyTrees.length; i++) {
            var vt = w.valleyTrees[i];
            disc(ctx, vt.x, vt.y - vt.r, vt.r, trD);
            disc(ctx, vt.x - 1, vt.y - vt.r - 1, Math.max(1, vt.r - 1), trL);
        }

        // 5. Cerro de la pirámide con escalinata en zigzag y santuario amarillo de talavera.
        var S = w.sanctuary;
        var hL = css(mix(lit([92, 134, 74], P), snowL, sc * 0.7)), hS = css(mix(lit([64, 102, 60], P), snowM, sc * 0.7));
        for (x = S.x - S.r; x <= S.x + S.r; x++) {
            var hu = (x - S.x) / S.r;
            if (Math.abs(hu) >= 1) continue;
            var hTop = Math.round(S.baseY - S.h * Math.pow(1 - hu * hu, 0.78));
            rect(ctx, x, hTop, 1, S.baseY - hTop + 2, hu > 0.15 ? hS : hL);
        }
        // Escalinata de cantera en zigzag subiendo al santuario.
        var stepC = css(lit([196, 172, 132], P));
        for (i = 0; i < 6; i++) {
            var st = i / 5, sy2 = Math.round(S.baseY - st * (S.h - 4));
            var sw = Math.round(S.r * 0.35 * (1 - st * 0.45));
            var sx2 = S.x - Math.round(sw * 0.5) + (i % 2 ? 3 : -3);
            rect(ctx, sx2, sy2, sw, 1, stepC);
        }
        drawColonialChurch(ctx, S.x, S.topY + 2, [242, 198, 74], [250, 238, 212], [68, 124, 194], S.scale, P, nightOn, 0);

        // 6. Pueblo colonial alrededor del cerro.
        for (i = 0; i < w.houses.length; i++) {
            var hs = w.houses[i];
            var hc = lit(hs.col, P), hDark = css(mul(hc, 0.76));
            rect(ctx, hs.x, hs.y - hs.h, hs.w, hs.h, css(hc));
            rect(ctx, hs.x + hs.w - 2, hs.y - hs.h + 1, 2, hs.h - 1, hDark);
            rect(ctx, hs.x, hs.y - hs.h, hs.w, 1, hs.tile ? css(lit([176, 84, 58], P)) : css(mix(hc, [255, 255, 255], 0.3)));
            if (sc > 0.25) rect(ctx, hs.x, hs.y - hs.h - 1, hs.w, 1, css(snowL));
            rect(ctx, hs.x + 1 + (hs.seed % Math.max(1, hs.w - 3)), hs.y - 2, 1, 2, css(lit([68, 48, 42], P)));
            var wOn = nightOn && hash2(hs.seed, Math.floor(hour * 2)) < occupancy(hour) + 0.2;
            rect(ctx, hs.x + 2, hs.y - hs.h + 2, 1, hs.h > 5 ? 2 : 1, wOn ? "#ffd67c" : css(lit([72, 66, 82], P)));
            if (hs.w > 8) {
                var wOn2 = nightOn && hash2(hs.seed + 7, Math.floor(hour * 2)) < occupancy(hour) + 0.15;
                rect(ctx, hs.x + hs.w - 4, hs.y - hs.h + 2, 1, hs.h > 5 ? 2 : 1, wOn2 ? "#ffbe68" : css(lit([72, 66, 82], P)));
            }
            if (wOn) glow(ctx, hs.x + Math.round(hs.w / 2), hs.y - Math.round(hs.h / 2), 4, "#ffb860", 0.14 * P.night);
        }
        if (w.chapel) {
            drawColonialChurch(ctx, w.chapel.x, w.chapel.y, [202, 88, 72], [238, 218, 194], [228, 166, 62], w.chapel.scale, P, nightOn, 0);
        }
        if (nightOn) {
            ellGlow(ctx, S.x, S.baseY + 4, Math.round(W * 0.26), 14, "#ffa652", 0.12 * P.night);
        }

        // 7. Camino rural de tierra / empedrado.
        var roadC = mix(lit([178, 146, 106], P), snowL, sc * 0.55);
        var roadD = css(mul(roadC, 0.84)), roadL = css(mix(roadC, [255, 240, 210], 0.18));
        rect(ctx, 0, w.yRoad, W, w.yP - w.yRoad, css(roadC));
        rect(ctx, 0, w.yRoad, W, 1, roadD);
        rect(ctx, 0, w.yP - 1, W, 1, roadD);
        for (x = 0; x < W; x += 3) {
            if (hash2(x, 41) < 0.35) rect(ctx, x, w.yRoad + 2 + Math.floor(hash2(x, 43) * Math.max(1, w.yP - w.yRoad - 3)), 2, 1, hash2(x, 47) < 0.5 ? roadD : roadL);
        }

        // Faroles coloniales junto al camino.
        var pole = css(lit([46, 42, 48], P));
        for (i = 0; i < w.lamps.length; i++) {
            var lx = w.lamps[i], ly = w.yRoad - 1;
            rect(ctx, lx, ly - 12, 1, 13, pole);
            rect(ctx, lx - 1, ly - 13, 3, 2, pole);
            rect(ctx, lx, ly - 12, 1, 1, nightOn ? "#fff0b8" : css(lit([180, 180, 175], P)));
            if (nightOn) {
                glow(ctx, lx, ly - 12, 6, "#ffd884", 0.2 * P.night);
                ellGlow(ctx, lx, w.yRoad + 4, 9, 2, "#ffd078", 0.11 * P.night);
            }
        }

        // 8. Pradera de enfrente con pasto, flores silvestres y fogata.
        var meadow = mix(lit([84, 120, 62], P), snowL, clamp(sc * 0.9, 0, 0.88));
        var earth = mix(lit([118, 84, 58], P), snowM, sc * 0.6);
        rect(ctx, 0, w.yP, W, H - w.yP, css(meadow));
        for (y = w.yP + Math.round((H - w.yP) * 0.58); y < H; y += 2) {
            rect(ctx, 0, y, W, 2, css(mix(meadow, earth, (y - w.yP) / Math.max(1, H - w.yP))));
        }
        var gl = css(mix(meadow, [240, 250, 180], 0.18)), gd = css(mul(meadow, 0.8));
        for (i = 0; i < w.grass.length; i++) rect(ctx, w.grass[i].x, w.grass[i].y, 1, 1, w.grass[i].light ? gl : gd);
        if (sc < 0.45) {
            for (i = 0; i < w.flowers.length; i++) {
                var fl = w.flowers[i];
                rect(ctx, fl.x, fl.y, 1, 2, css(lit([64, 106, 54], P)));
                rect(ctx, fl.x - 1, fl.y - 1, 2, 1, css(lit(fl.col, P)));
            }
        }
        // Día de Muertos: cempasúchil y velitas junto al camino.
        if (!w.noSeason && season(w).muertos) {
            for (i = 0; i < w.lamps.length; i++) {
                drawMarigold(ctx, w.lamps[i] - 4, w.yRoad + 2, P);
                drawMarigold(ctx, w.lamps[i] + 4, w.yRoad + 2, P);
            }
        }

        // Piedras y troncos de la fogata.
        var F = w.fire, stC = css(lit([130, 122, 124], P)), lgC = css(lit([96, 66, 46], P)), lgD = css(lit([68, 46, 34], P));
        for (var k = -5; k <= 5; k += 2) rect(ctx, F.x + k, F.y + (Math.abs(k) > 3 ? -1 : 0), 2, 1, stC);
        rect(ctx, F.x - 3, F.y - 1, 7, 1, lgC);
        rect(ctx, F.x - 2, F.y - 2, 2, 1, lgD);
        rect(ctx, F.x + 1, F.y - 2, 2, 1, lgD);
    }

    function drawVolcanesFront(ctx, w, P) {
        var i, x;
        // Albarrada de piedra a un costado.
        var st = lit([148, 138, 130], P), stL = css(mix(st, [255, 250, 240], 0.2)), stD = css(mul(st, 0.72)), stC = css(st);
        var snow = css(lit([238, 242, 250], P));
        for (var row = 0; row < 2; row++) {
            x = w.wallX0 + row * 3;
            while (x < w.wallX1) {
                var sw = 5 + Math.floor(hash2(x, row + 9) * 5), wy = w.H - 5 - row * 4;
                rect(ctx, x, wy, sw - 1, 4, stC);
                rect(ctx, x, wy, sw - 1, 1, P.snowCover > 0.25 && row === 1 ? snow : stL);
                rect(ctx, x + sw - 2, wy + 1, 1, 3, stD);
                x += sw;
            }
        }
        // Magueyes (con quiote a la izquierda) y nopal con tunas a la derecha.
        for (i = 0; i < w.magueyes.length; i++) {
            var mg = w.magueyes[i];
            drawMaguey(ctx, mg.x, mg.y, mg.size, P, mg.quiote, mg.seed);
        }
        drawNopal(ctx, w.nopal.x, w.nopal.y, w.nopal.scale, P, w.nopal.seed);
    }

    function drawVolcanesAmbient(ctx, w, P, t) {
        var i;
        // Fumarola continua del Popocatépetl (bocanadas suaves derivando a la derecha).
        var p = w.popo;
        var smCol = css(mix(lit([234, 230, 238], P), P.cl, 0.35));
        var smSh = css(mix(lit([184, 178, 198], P), P.cs, 0.35));
        for (i = 0; i < 12; i++) {
            var age = (t * 0.08 + i / 12) % 1;
            var sx = p.cx + age * (24 + w.W * 0.14) + Math.sin(t * 0.6 + i) * age * 3;
            var sy = p.top - 2 - age * Math.max(20, w.H * 0.14) + Math.sin(age * 5 + i) * 2;
            var sr = 2 + age * (4 + w.H * 0.015);
            ctx.globalAlpha = 0.55 * (1 - age) * (age < 0.1 ? age / 0.1 : 1);
            disc(ctx, sx, sy + 1, sr, smSh);
            disc(ctx, sx - 0.5, sy, Math.max(1, sr - 0.8), smCol);
        }
        ctx.globalAlpha = 1;

        // Fogata encendida de noche (o al avivarla con toque).
        var fireOn = (P.night > 0.38 && P.rain < 0.25) || w.fireBoost > 0;
        if (fireOn) drawFlames(ctx, w.fire.x, w.fire.y - 1, t);

        // Velas del camino en Día de Muertos.
        if (!w.noSeason && season(w).muertos) {
            for (i = 0; i < w.lamps.length; i++) drawCandle(ctx, w.lamps[i] + 7, w.yRoad + 2, P, t, i + 17);
        }

        // Luciérnagas sobre las milpas en noches despejadas.
        if (P.night > 0.6 && P.rain < 0.15) {
            for (i = 0; i < 16; i++) {
                if (!OPT.noFlash && hash2(i, Math.floor(t * 1.6 + i)) < 0.45) continue;
                var fx = (hash2(i, 71) * w.W + Math.sin(t * 0.35 + i) * 10 + w.W) % w.W;
                var fy = w.yBase + 8 + hash2(i, 72) * (w.H - w.yBase - 14) + Math.sin(t * 0.5 + i * 2) * 3;
                glow(ctx, fx, fy, 2, "#d8ff70", 0.26);
                rect(ctx, fx, fy, 1, 1, "#f4ffb0");
            }
        }
    }

    function stepVolcanes(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i, j;
        if (w.bellRing > 0) w.bellRing = Math.max(0, w.bellRing - dt);
        if (w.craterBoost > 0) w.craterBoost = Math.max(0, w.craterBoost - dt);
        if (w.fireBoost > 0) w.fireBoost = Math.max(0, w.fireBoost - dt);

        // Fiestas patrias (15-16 sep) o Guadalupe (12 dic): más probabilidad de fuegos nocturnos.
        var d0 = today(w), mo = d0.getMonth(), dy = d0.getDate();
        if (!w.lock && w.show <= 0 && P.night > 0.85 && w.rain < 0.1 && ((mo === 8 && (dy === 15 || dy === 16)) || (mo === 11 && dy === 12))) {
            if (R() < dt * 0.015) w.show = 45 + R() * 45;
        }

        // Bocanadas de erupción / toque del Popocatépetl.
        for (i = w.fumarole.length - 1; i >= 0; i--) {
            var pf = w.fumarole[i];
            pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.r += dt * 2.2; pf.life -= dt;
            if (pf.life <= 0) w.fumarole.splice(i, 1);
        }

        // Palomas blancas que salen del campanario al tocar la iglesia.
        for (i = w.doves.length - 1; i >= 0; i--) {
            var dv = w.doves[i];
            dv.x += dv.vx * dt; dv.y += dv.vy * dt; dv.vy -= 4 * dt; dv.ph += dt * 12; dv.life -= dt;
            if (dv.life <= 0 || dv.y < -8 || dv.x < -10 || dv.x > W + 10) w.doves.splice(i, 1);
        }

        // Chispas de la fogata al tocarla.
        for (i = w.sparksFire.length - 1; i >= 0; i--) {
            var sp = w.sparksFire[i];
            sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy -= 4 * dt; sp.life -= dt;
            if (sp.life <= 0) w.sparksFire.splice(i, 1);
        }

        // Águila real planeando de día sobre los volcanes.
        if (w.eagle) {
            var e = w.eagle;
            e.ph += dt * 0.35; e.cx += e.drift * dt; e.life -= dt;
            e.x = e.cx + Math.cos(e.ph) * e.r; e.y = e.cy + Math.sin(e.ph) * e.r * 0.28;
            if (e.life <= 0) e.cx += e.drift * dt * 8;
            e.vx = e.drift * (e.life <= 0 ? 9 : 1) - Math.sin(e.ph) * e.r * 0.35;
            if (e.flap > 0) e.flap -= dt;
            else {
                e.nextFlap = (e.nextFlap === undefined ? 3 + R() * 5 : e.nextFlap) - dt;
                if (e.nextFlap <= 0) { e.flap = 1.5; e.nextFlap = 6 + R() * 9; }
            }
            if (e.cx < -60 || e.cx > W + 60) w.eagle = null;
        } else {
            T.eagle -= dt;
            if (T.eagle <= 0) {
                T.eagle = 45 + R() * 90;
                if (P.amb > 0.55 && P.rain < 0.35) {
                    var ed = R() < 0.5 ? 1 : -1;
                    w.eagle = { cx: ed > 0 ? -36 : W + 36, cy: Math.round(w.H * (0.1 + R() * 0.16)), r: 16 + R() * 14, ph: R() * 6, drift: ed * (3.2 + R() * 2), life: 55 + R() * 55 };
                    w.eagle.x = w.eagle.cx; w.eagle.y = w.eagle.cy;
                }
            }
        }

        // Camioneta rural de redilas por el camino.
        T.truck -= dt;
        if (T.truck <= 0) {
            T.truck = (16 + R() * 28) / Math.max(0.25, busy(hour));
            if (w.cars.length < 1) {
                var cd = R() < 0.5 ? 1 : -1;
                var truckCols = [[196, 56, 56], [56, 118, 184], [218, 166, 48], [62, 138, 88], [214, 108, 52]];
                w.cars.push({
                    kind: "mmTruck", x: cd > 0 ? -16 : W + 16,
                    y: w.yRoad + (cd > 0 ? 5 : 3), dir: cd, speed: 15 + R() * 8,
                    col: pick(R, truckCols)
                });
            }
        }

        // Burros pastando y caminando en la pradera.
        for (i = 0; i < w.critters.length; i++) {
            var b = w.critters[i];
            if (b.kind !== "mmBurro") continue;
            b.tm -= dt;
            if (b.state === "walk") {
                b.x += b.dir * (b.jump > 0 ? 14 : 5) * dt;
                b.dist += (b.jump > 0 ? 14 : 5) * dt;
                if (b.x < 16) b.dir = 1;
                if (b.x > W - 16) b.dir = -1;
                if (b.tm <= 0) { b.state = "graze"; b.tm = 3 + R() * 5; }
            } else {
                if (b.tm <= 0) {
                    b.state = "walk"; b.tm = 3 + R() * 5;
                    if (R() < 0.4) b.dir = -b.dir;
                }
            }
            for (j = 0; j < w.people.length; j++) {
                var q = w.people[j];
                if (Math.abs(q.x - b.x) < 12 && Math.abs(q.y - b.y) < 7 && b.state === "graze") {
                    b.state = "walk"; b.dir = q.x < b.x ? 1 : -1; b.tm = 2.5;
                }
            }
        }
    }

    function drawVolcanesLife(ctx, w, P, t) {
        var i;
        // Anillos de campanada del santuario.
        if (w.bellRing > 0) {
            var S = w.sanctuary;
            drawColonialChurch(ctx, S.x, S.topY + 2, [242, 198, 74], [250, 238, 212], [68, 124, 194], S.scale, P, P.night > 0.35, w.bellRing);
        }
        // Bocanadas extra de la fumarola tras un toque.
        if (w.fumarole.length) {
            var smC = css(mix(lit([238, 232, 240], P), P.cl, 0.3)), emC = "#ff9a48";
            for (i = 0; i < w.fumarole.length; i++) {
                var pf = w.fumarole[i], a = clamp(pf.life / pf.max, 0, 1);
                ctx.globalAlpha = a * 0.75;
                disc(ctx, pf.x, pf.y, pf.r, pf.ember && P.night > 0.35 ? emC : smC);
            }
            ctx.globalAlpha = 1;
        }
        // Palomas blancas del campanario.
        var dw = css(lit([248, 246, 242], P)), ds = css(lit([200, 204, 214], P));
        for (i = 0; i < w.doves.length; i++) {
            var dv = w.doves[i], dx = Math.round(dv.x), dy = Math.round(dv.y);
            var up = Math.floor(dv.ph) % 2 === 0;
            rect(ctx, dx, dy, 2, 1, dw);
            rect(ctx, dx - 1, dy + (up ? -1 : 1), 1, 1, ds);
            rect(ctx, dx + 2, dy + (up ? -1 : 1), 1, 1, ds);
        }
        // Chispas avivadas de la fogata.
        for (i = 0; i < w.sparksFire.length; i++) {
            var sp = w.sparksFire[i];
            ctx.globalAlpha = clamp(sp.life / sp.max, 0, 1);
            rect(ctx, sp.x, sp.y, 1, 1, sp.life > sp.max * 0.5 ? "#fff0a0" : "#ff8830");
        }
        ctx.globalAlpha = 1;

        if (w.eagle) drawGoldenEagle(ctx, w.eagle, P);
    }

    function pokeVolcanes(w, x, y) {
        var R = Math.random, i;
        // 1. Cráter / cono del Popocatépetl -> bocanada dramática de fumarola.
        var p = w.popo;
        if (Math.abs(x - p.cx) < p.crater + 24 && y >= p.top - 18 && y <= p.top + 34) {
            w.craterBoost = 4.5;
            for (i = 0; i < 10; i++) {
                w.fumarole.push({
                    x: p.cx + (R() - 0.5) * p.crater * 1.4, y: p.top - 2 - R() * 4,
                    vx: 4 + R() * 10, vy: -(10 + R() * 12), r: 2 + R() * 2.5,
                    life: 2.8 + R() * 2.2, max: 5, ember: i < 3
                });
            }
            return "volcano";
        }
        // 2. Santuario en el cerro -> repique de campanas y parvada de palomas blancas.
        var S = w.sanctuary;
        if (Math.abs(x - S.x) < Math.round(24 * S.scale) && y >= S.topY - Math.round(32 * S.scale) && y <= S.topY + 8) {
            w.bellRing = 1.4;
            for (i = 0; i < 7; i++) {
                w.doves.push({
                    x: S.x + (R() - 0.5) * 16, y: S.topY - Math.round(20 * S.scale),
                    vx: (R() < 0.5 ? -1 : 1) * (14 + R() * 18), vy: -(12 + R() * 12),
                    ph: R() * 6, life: 4 + R() * 2
                });
            }
            return "church";
        }
        // 3. Fogata -> avivar el fuego con chispas.
        if (Math.abs(x - w.fire.x) < 12 && Math.abs(y - w.fire.y) < 10) {
            w.fireBoost = 6;
            for (i = 0; i < 12; i++) {
                w.sparksFire.push({
                    x: w.fire.x + (R() - 0.5) * 6, y: w.fire.y - 3,
                    vx: (R() - 0.5) * 14, vy: -(14 + R() * 18),
                    life: 0.7 + R() * 0.8, max: 1.5
                });
            }
            return "fire";
        }
        // 4. Burros -> saltito alegre y trote.
        for (i = 0; i < w.critters.length; i++) {
            var b = w.critters[i];
            if (b.kind === "mmBurro" && Math.abs(x - b.x) < 9 && y >= b.y - 10 && y <= b.y + 3) {
                b.jump = 0.6; b.state = "walk"; b.dir = x < b.x ? 1 : -1; b.tm = 3.5;
                return "burro";
            }
        }
        return null;
    }

    // =========================================================================================
    // 2. CALLEJÓN COLONIAL (callejon) — Guanajuato
    // Laderas escalonadas de casitas de colores, basílica de cúpula roja, portales con arcos,
    // balcones con flores, faroles de hierro, papel picado, bugambilias, callejoneada y gato.
    // =========================================================================================

    function hillProfile(x, W, H) {
        var u = x / Math.max(1, W);
        var left = H * (0.54 - 0.25 * Math.exp(-Math.pow((u - 0.11) / 0.24, 2)));
        var right = H * (0.54 - 0.22 * Math.exp(-Math.pow((u - 0.91) / 0.23, 2)));
        return Math.round(Math.min(left, right, H * 0.57) + Math.sin(x * 0.08) * 1.5);
    }

    function createCallejon(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y;
        var w = baseWorld(W, H, opts, "callejon");
        w.crowd = 11;
        w.hero = Math.round(W * 0.50);

        w.yStreet = Math.round(H * 0.78);
        w.yW = Math.round(H * 0.62);
        w.base = w.yW;
        w.axis = w.yW;
        w.yP = w.yStreet + Math.max(5, Math.round(H * 0.025));
        w.ground = w.yP;

        // Perfil de los cerros de Guanajuato.
        w.hill = [];
        for (x = 0; x < W; x++) w.hill.push(hillProfile(x, W, H));

        // Casitas escalonadas en las laderas.
        w.hillHouses = [];
        var fyStart = Math.round(H * 0.28), fyEnd = Math.round(H * 0.64), fyStep = Math.max(5, Math.round(H * 0.022));
        for (var fy = fyStart; fy <= fyEnd; fy += fyStep) {
            x = -ri(R, 0, 8);
            while (x < W) {
                var hw = ri(R, 7, 13), hh = ri(R, 5, 9);
                var cx = clamp(x + Math.floor(hw / 2), 0, W - 1);
                var col = pick(R, MURO_COLS), sd = ri(R, 1, 9999);
                if (fy - hh >= w.hill[cx] - 2) {
                    w.hillHouses.push({ x: x, y: fy, w: hw, h: hh, col: col, seed: sd });
                }
                x += hw + ri(R, -1, 1);
            }
        }
        w.hillTrees = [];
        for (i = 0; i < Math.max(10, Math.round(W / 30)); i++) {
            var htx = ri(R, 4, W - 5);
            w.hillTrees.push({ x: htx, y: ri(R, w.hill[htx] + 5, fyEnd), r: ri(R, 2, 4) });
        }

        // Basílica de Guanajuato en el centro (hero).
        var bScale = clamp(H / 280, 0.75, 1.45);
        var bx = Math.round(W * 0.50);
        var bw = Math.round(Math.min(W * 0.38, 86 * bScale));
        w.basilica = { x: bx, w: bw, h: Math.round(H * 0.27), scale: bScale };

        // Casonas coloniales con portales y balcones a izquierda y derecha de la basílica.
        w.mansions = [];
        var stairDone = false;
        x = 0;
        while (x < W) {
            var mw = ri(R, Math.max(28, Math.round(W * 0.09)), Math.max(46, Math.round(W * 0.14)));
            var mid = x + mw / 2;
            // Dejar espacio a la basílica central.
            if (mid > bx - bw * 0.55 && mid < bx + bw * 0.55) {
                x = Math.max(x + 8, Math.round(bx + bw * 0.52));
                continue;
            }
            // Escalinata angosta entre dos casonas a un lado de la basílica.
            if (!stairDone && x > bx + bw * 0.5 && x < W - 44) {
                w.stairAlley = { x: x, w: Math.max(14, Math.round(16 * bScale)) };
                x += w.stairAlley.w;
                stairDone = true;
                continue;
            }
            var mh = ri(R, Math.round(H * 0.18), Math.round(H * 0.27));
            w.mansions.push({
                x: x, w: mw, h: mh,
                col: pick(R, MURO_COLS),
                portal: R() < 0.48,
                seed: ri(R, 1, 9999)
            });
            x += mw;
        }

        // Faroles coloniales de pared sobre las casonas.
        w.wallLamps = [];
        for (i = 0; i < w.mansions.length; i++) {
            var ms = w.mansions[i];
            if (ms.w >= 26) w.wallLamps.push({ x: ms.x + Math.round(ms.w * 0.5), y: w.yStreet - Math.round(H * 0.115), flare: 0 });
        }
        // Faroles flanqueando la basílica (siempre visibles en vertical).
        w.wallLamps.push({ x: Math.round(bx - bw * 0.42), y: w.yStreet - Math.round(H * 0.11), flare: 0 });
        w.wallLamps.push({ x: Math.round(bx + bw * 0.42), y: w.yStreet - Math.round(H * 0.11), flare: 0 });

        // Cuerdas de papel picado cruzando el callejón (a distintas alturas).
        var frameW = W >= 220 ? Math.round(W * 0.11) : Math.round(W * 0.06);
        w.frameW = frameW;
        w.papelStrings = [
            { x0: frameW - 2, x1: W - frameW + 2, y0: Math.round(H * 0.08), y1: Math.round(H * 0.10), sag: Math.round(H * 0.055), seed: 1 },
            { x0: frameW - 2, x1: W - frameW + 2, y0: Math.round(H * 0.17), y1: Math.round(H * 0.15), sag: Math.round(H * 0.06), seed: 4 },
            { x0: frameW - 2, x1: W - frameW + 2, y0: Math.round(H * 0.25), y1: Math.round(H * 0.27), sag: Math.round(H * 0.045), seed: 7 }
        ];

        // Empedrado precalculado (filas de piedras).
        w.cobbles = [];
        var cy = w.yP + 1, row = 0;
        while (cy < H) {
            var ch = Math.max(2, Math.round(H * 0.008) + Math.floor(row / 2));
            var cx2 = -((row * 5) % 9);
            var tones = [[148, 132, 124], [160, 144, 132], [134, 120, 116], [168, 150, 136]];
            while (cx2 < W) {
                var cw2 = ri(R, ch + 3, ch * 2 + 4);
                w.cobbles.push({ x: cx2, y: cy, w: cw2, h: ch, col: pick(R, tones) });
                cx2 += cw2;
            }
            cy += ch;
            row++;
        }

        // Carriles de peatones sobre el empedrado.
        w.lanes = [
            Math.min(H - 12, w.yP + Math.max(5, Math.round((H - w.yP) * 0.25))),
            Math.min(H - 7, w.yP + Math.max(10, Math.round((H - w.yP) * 0.52))),
            Math.min(H - 4, w.yP + Math.max(15, Math.round((H - w.yP) * 0.78)))
        ];

        // Silueta contra el cielo: cerros, casonas, basílica y su torre/cúpula.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.hill[x]);
        for (i = 0; i < w.mansions.length; i++) {
            var mn = w.mansions[i];
            for (x = Math.max(0, mn.x); x < Math.min(W, mn.x + mn.w); x++) {
                w.sky[x] = Math.min(w.sky[x], w.yStreet - mn.h);
            }
        }
        var bTop = w.yStreet - w.basilica.h;
        for (x = Math.max(0, Math.round(bx - bw / 2)); x < Math.min(W, Math.round(bx + bw / 2)); x++) {
            w.sky[x] = Math.min(w.sky[x], bTop);
        }
        // Cúpula y torre de la basílica.
        var domeX = Math.round(bx - bw * 0.14), domeR = Math.round(bw * 0.22);
        for (x = Math.max(0, domeX - domeR); x <= Math.min(W - 1, domeX + domeR); x++) {
            w.sky[x] = Math.min(w.sky[x], bTop - Math.round(domeR * 1.4));
        }
        var towX = Math.round(bx + bw * 0.24), towW = Math.max(10, Math.round(bw * 0.24));
        for (x = Math.max(0, towX); x < Math.min(W, towX + towW); x++) {
            w.sky[x] = Math.min(w.sky[x], bTop - Math.round(w.basilica.h * 0.72));
        }

        genSky(w, R);
        initLife(w, R);

        // Palomas de la plaza.
        for (i = 0; i < 4; i++) {
            var pg = newPigeon(w, false, ri(R, frameW + 10, Math.max(frameW + 14, W - frameW - 10)));
            pg.y = w.yP + ri(R, 3, Math.max(5, Math.round((H - w.yP) * 0.35)));
            w.pigeons.push(pg);
        }

        // Gato de azotea caminando por la cornisa de la casona más cercana al centro (hero).
        var catMansion = null, bestDist = 1e9;
        for (i = 0; i < w.mansions.length; i++) {
            var md = Math.abs(w.mansions[i].x + w.mansions[i].w / 2 - bx);
            if (md < bestDist) { bestDist = md; catMansion = w.mansions[i]; }
        }
        var catY = catMansion ? w.yStreet - catMansion.h : bTop;
        w.roofCat = {
            x: catMansion ? catMansion.x + Math.round(catMansion.w / 2) : bx,
            y: catY,
            minX: catMansion ? catMansion.x + 4 : bx - Math.round(bw * 0.4),
            maxX: catMansion ? catMansion.x + catMansion.w - 4 : bx + Math.round(bw * 0.4),
            dir: 1, state: "walk", tm: 4, dist: 0, jump: 0
        };

        w.papelWave = 0;
        w.confetti = [];
        w.bellRing = 0;
        w.notes = [];
        w.timers.troupe = 4;
        return w;
    }

    function drawCallejon(ctx, w, P, t) {
        var W = w.W, H = w.H, ySt = w.yStreet, hour = P.hour, i, x;
        ctx.clearRect(0, 0, W, H);
        var night = P.night > 0.35;
        var sc = P.snowCover, snow = css(lit([238, 242, 250], P));
        var cantera = lit([212, 178, 150], P), cantC = css(cantera), cantD = css(mul(cantera, 0.78));
        var iron = css(lit([38, 34, 44], P));

        // 1. Cerros de Guanajuato y casitas escalonadas de colores.
        var hillC = css(mix(lit([122, 124, 106], P), P.haze, 0.25));
        for (x = 0; x < W; x++) rect(ctx, x, w.hill[x], 1, ySt - w.hill[x], hillC);

        for (i = 0; i < w.hillHouses.length; i++) {
            var hh = w.hillHouses[i];
            var mc = mix(lit(hh.col, P), P.haze, 0.24);
            rect(ctx, hh.x, hh.y - hh.h, hh.w, hh.h + 5, css(mc));
            rect(ctx, hh.x, hh.y - hh.h, hh.w, 1, sc > 0.25 ? snow : css(mix(mc, [255, 255, 255], 0.32)));
            rect(ctx, hh.x + hh.w - 2, hh.y - hh.h + 1, 2, hh.h + 4, css(mul(mc, 0.78)));
            for (var k = 0; k < 2; k++) {
                var vx = hh.x + 2 + k * 4;
                if (vx < hh.x + hh.w - 2) {
                    var on = night && hash2(hh.seed + k * 17, Math.floor(hour * 2)) < occupancy(hour) + 0.15;
                    rect(ctx, vx, hh.y - hh.h + 3, 1, 2, on ? css(WARM_WIN[(hh.seed + k) % WARM_WIN.length]) : css(lit([76, 70, 92], P)));
                }
            }
        }
        var tr1 = css(mix(lit([74, 108, 76], P), P.haze, 0.2)), tr2 = css(mix(lit([96, 132, 88], P), P.haze, 0.2));
        for (i = 0; i < w.hillTrees.length; i++) {
            var ht = w.hillTrees[i];
            disc(ctx, ht.x, ht.y, ht.r, tr1);
            disc(ctx, ht.x - 1, ht.y - 1, Math.max(1, ht.r - 1), tr2);
        }

        if (P.fog > 0.02) {
            ctx.fillStyle = css(P.fogc);
            for (var fy = 0; fy < Math.round(H * 0.24); fy += 2) {
                var u = 1 - fy / Math.round(H * 0.24);
                ctx.globalAlpha = 0.38 * P.fog * u * u;
                ctx.fillRect(0, ySt - fy - 2, W, 2);
            }
            ctx.globalAlpha = 1;
        }

        // 2. Escalinata y arco lateral (si existe).
        if (w.stairAlley) {
            var sa = w.stairAlley;
            rect(ctx, sa.x, ySt - Math.round(H * 0.18), sa.w, Math.round(H * 0.18), css(lit([94, 82, 88], P)));
            for (var st = 0; st < 8; st++) {
                var sy2 = ySt - 2 - st * 4;
                rect(ctx, sa.x + 1, sy2, sa.w - 2, 2, cantC);
                rect(ctx, sa.x + 1, sy2 + 2, sa.w - 2, 1, cantD);
            }
            // Arco en lo alto del callejón lateral.
            rect(ctx, sa.x, ySt - Math.round(H * 0.19), sa.w, 4, cantC);
            if (night) glow(ctx, sa.x + Math.round(sa.w / 2), ySt - 14, 7, "#ffbe68", 0.2 * P.night);
        }

        // 3. Casonas coloniales con portales, balcones de hierro y flores.
        var flCols = [css(lit([220, 44, 114], P)), css(lit([242, 96, 56], P)), css(lit([250, 202, 58], P))];
        var leafC = css(lit([56, 112, 58], P));
        for (i = 0; i < w.mansions.length; i++) {
            var m = w.mansions[i], top = ySt - m.h;
            var mc2 = lit(m.col, P), sh2 = css(mul(mc2, 0.78));
            rect(ctx, m.x, top, m.w, m.h, css(mc2));
            rect(ctx, m.x, top, m.w, 2, cantC);
            rect(ctx, m.x, top + 2, m.w, 1, sh2);
            rect(ctx, m.x + m.w - 2, top + 3, 2, m.h - 3, sh2);
            if (sc > 0.2) rect(ctx, m.x, top - 1, m.w, 1, snow);

            var nb = Math.max(2, Math.floor(m.w / 14)), stepX = m.w / nb;
            // Planta baja: portales con arcos o puertas coloniales.
            for (var b = 0; b < nb; b++) {
                var ax = Math.round(m.x + (b + 0.5) * stepX);
                if (m.portal) {
                    var archC = night ? "#7a4c2a" : css(lit([66, 48, 52], P));
                    rect(ctx, ax - 4, ySt - 14, 9, 14, archC);
                    ell(ctx, ax, ySt - 14, 4, 3, archC);
                    rect(ctx, ax - 5, ySt - 15, 1, 15, cantC);
                    if (night) {
                        glow(ctx, ax, ySt - 9, 6, "#ffc870", 0.24 * P.night);
                        rect(ctx, ax, ySt - 13, 1, 2, "#fff0ba");
                    }
                } else {
                    rect(ctx, ax - 4, ySt - 14, 8, 1, cantC);
                    rect(ctx, ax - 3, ySt - 13, 6, 13, css(lit([116, 68, 42], P)));
                    rect(ctx, ax, ySt - 12, 1, 12, css(lit([84, 48, 32], P)));
                }
            }
            // Pisos altos: ventanas con balcón de hierro y macetas floreadas.
            var floors = Math.max(1, Math.floor((m.h - 20) / 22));
            for (var fl = 0; fl < floors; fl++) {
                var wy = ySt - 34 - fl * 22;
                if (wy < top + 5) break;
                for (b = 0; b < nb; b++) {
                    ax = Math.round(m.x + (b + 0.5) * stepX);
                    var litW = night && hash2(m.seed + b * 11 + fl * 29, Math.floor(hour * 2)) < occupancy(hour) + 0.2;
                    rect(ctx, ax - 3, wy - 2, 7, 11, cantC);
                    rect(ctx, ax - 2, wy - 1, 5, 9, litW ? css(WARM_WIN[(m.seed + b + fl) % WARM_WIN.length]) : css(lit([54, 60, 88], P)));
                    rect(ctx, ax, wy - 1, 1, 9, litW ? "#c88c48" : css(lit([82, 82, 108], P)));
                    // Barandal de hierro forjado.
                    rect(ctx, ax - 5, wy + 6, 11, 1, iron);
                    rect(ctx, ax - 5, wy + 9, 11, 1, iron);
                    for (var bx2 = ax - 5; bx2 <= ax + 5; bx2 += 2) rect(ctx, bx2, wy + 6, 1, 4, iron);
                    // Macetas con flores vivas.
                    rect(ctx, ax - 4, wy + 4, 2, 2, flCols[(m.seed + b) % flCols.length]);
                    rect(ctx, ax + 2, wy + 4, 2, 2, flCols[(m.seed + b + 1) % flCols.length]);
                    rect(ctx, ax - 3, wy + 5, 1, 1, leafC);
                    rect(ctx, ax + 3, wy + 5, 1, 1, leafC);
                    if (litW) glow(ctx, ax, wy + 3, 7, "#ffbe68", 0.2 * P.night);
                }
            }
        }

        // 4. Basílica de Guanajuato (centro hero) con fachada ocre, cantera rosa y cúpula roja.
        var B = w.basilica, bx = B.x, bw = B.w, bh = B.h, bTop = ySt - bh;
        var fach = lit([240, 198, 94], P);
        if (night) fach = mix(fach, [255, 212, 134], 0.22 * P.night);
        var fachC = css(fach), fachD = css(mul(fach, 0.82));
        var domeRCol = lit([196, 62, 48], P), domeC = css(domeRCol), domeRib = css(mix(domeRCol, [246, 152, 102], 0.48));
        var openC = night ? "#ffd47e" : css(lit([82, 54, 44], P));

        // Cúpula roja principal.
        var dx = Math.round(bx - bw * 0.12), dr = Math.max(10, Math.round(bw * 0.24));
        var drumH = Math.round(dr * 0.72);
        rect(ctx, dx - dr + 1, bTop - drumH, dr * 2 - 2, drumH, fachC);
        ell(ctx, dx, bTop - drumH, dr, dr, domeC);
        rect(ctx, dx - dr, bTop - drumH, dr * 2 + 1, drumH + 2, fachC);
        for (var r = -dr + 3; r <= dr - 3; r += 4) {
            rect(ctx, dx + r, bTop - drumH - Math.round(dr * 0.75), 1, Math.round(dr * 0.75), domeRib);
        }
        rect(ctx, dx - 2, bTop - drumH - dr - 5, 5, 6, cantC);
        rect(ctx, dx, bTop - drumH - dr - 9, 1, 4, cantC);
        rect(ctx, dx - 1, bTop - drumH - dr - 8, 3, 1, cantC);
        for (var vx2 = dx - dr + 3; vx2 <= dx + dr - 4; vx2 += 5) {
            rect(ctx, vx2, bTop - drumH + 3, 2, 5, openC);
        }

        // Torre campanario derecha.
        var tw = Math.max(12, Math.round(bw * 0.25)), tx = Math.round(bx + bw * 0.22);
        var th1 = Math.round(bh * 0.42), th2 = Math.round(bh * 0.24);
        rect(ctx, tx, bTop - th1, tw, th1 + 2, fachC);
        rect(ctx, tx + tw - 2, bTop - th1, 2, th1 + 2, fachD);
        rect(ctx, tx - 1, bTop - th1 - 1, tw + 2, 2, cantC);
        for (var tv = tx + 2; tv < tx + tw - 2; tv += 4) rect(ctx, tv, bTop - th1 + 4, 2, 6, openC);
        // Cuerpo superior del campanario.
        rect(ctx, tx + 1, bTop - th1 - th2, tw - 2, th2, fachC);
        rect(ctx, tx + 3, bTop - th1 - th2 + 3, Math.max(2, Math.floor((tw - 8) / 2)), Math.max(5, th2 - 6), openC);
        rect(ctx, tx + tw - 3 - Math.max(2, Math.floor((tw - 8) / 2)), bTop - th1 - th2 + 3, Math.max(2, Math.floor((tw - 8) / 2)), Math.max(5, th2 - 6), openC);
        ell(ctx, tx + Math.floor(tw / 2), bTop - th1 - th2, Math.floor(tw / 2) - 1, Math.floor(tw / 2) - 1, domeC);
        rect(ctx, tx + Math.floor(tw / 2), bTop - th1 - th2 - Math.floor(tw / 2) - 5, 1, 6, cantC);
        rect(ctx, tx + Math.floor(tw / 2) - 2, bTop - th1 - th2 - Math.floor(tw / 2) - 3, 5, 1, cantC);
        if (sc > 0.2) {
            rect(ctx, dx - Math.round(dr * 0.6), bTop - drumH - dr, Math.round(dr * 1.2), 1, snow);
            rect(ctx, tx, bTop - th1 - 2, tw, 1, snow);
        }

        // Cuerpo principal de la basílica y portada de cantera.
        rect(ctx, Math.round(bx - bw / 2), bTop, bw, bh, fachC);
        rect(ctx, Math.round(bx - bw / 2) - 1, bTop - 1, bw + 2, 3, cantC);
        var pw = Math.round(bw * 0.42), ph = Math.round(bh * 0.84);
        rect(ctx, Math.round(bx - pw / 2), ySt - ph, pw, ph, cantC);
        rect(ctx, Math.round(bx - pw / 2) + 2, ySt - ph + 2, 2, ph - 2, cantD);
        rect(ctx, Math.round(bx + pw / 2) - 4, ySt - ph + 2, 2, ph - 2, cantD);
        // Puerta en arco y rosetón.
        var dw = Math.max(10, Math.round(pw * 0.52)), dh = Math.round(ph * 0.48);
        var doorC = night ? "#ffbe64" : css(lit([106, 62, 40], P));
        rect(ctx, Math.round(bx - dw / 2), ySt - dh, dw, dh, doorC);
        ell(ctx, bx, ySt - dh, Math.round(dw / 2), Math.round(dw * 0.35), doorC);
        disc(ctx, bx, ySt - Math.round(ph * 0.78), Math.max(3, Math.round(pw * 0.14)), night ? "#ffe09c" : css(lit([88, 118, 158], P)));
        if (night) {
            glow(ctx, bx, ySt - Math.round(bh * 0.55), Math.round(bw * 0.65), "#ffc66e", 0.22 * P.night);
            glow(ctx, bx, ySt - 14, Math.round(bw * 0.35), "#ffb85e", 0.24 * P.night);
        }

        // 5. Faroles de hierro forjado en las paredes.
        for (i = 0; i < w.wallLamps.length; i++) {
            var wl = w.wallLamps[i];
            rect(ctx, wl.x - 2, wl.y, 5, 1, iron);
            rect(ctx, wl.x, wl.y, 1, 2, iron);
            rect(ctx, wl.x - 1, wl.y + 2, 3, 4, night ? "#ffe69c" : css(lit([110, 120, 134], P)));
            rect(ctx, wl.x - 2, wl.y + 2, 5, 1, iron);
            rect(ctx, wl.x - 2, wl.y + 6, 5, 1, iron);
            if (night) {
                glow(ctx, wl.x, wl.y + 4, 11, "#ffc86e", 0.3 * P.night);
                ellGlow(ctx, wl.x, w.yP + 8, 12, 3, "#ffc86e", 0.11 * P.night);
            }
        }

        // 6. Banqueta y calle empedrada.
        var curb = mix(lit([176, 160, 150], P), lit([236, 240, 248], P), sc * 0.7);
        rect(ctx, 0, ySt, W, w.yP - ySt, css(curb));
        rect(ctx, 0, ySt, W, 1, css(mix(curb, [255, 255, 255], 0.22)));
        var mortar = mix(lit([104, 90, 90], P), lit([220, 226, 240], P), sc * 0.65);
        rect(ctx, 0, w.yP, W, H - w.yP, css(mortar));
        for (i = 0; i < w.cobbles.length; i++) {
            var cb = w.cobbles[i];
            var cc = mix(lit(cb.col, P), lit([232, 236, 246], P), sc * 0.6);
            rect(ctx, cb.x + 1, cb.y, Math.max(1, cb.w - 2), Math.max(1, cb.h - 1), css(cc));
            if (cb.w > 4) rect(ctx, cb.x + 2, cb.y, cb.w - 4, 1, css(mix(cc, [255, 255, 255], 0.22)));
        }
    }

    function drawCallejonFront(ctx, w, P) {
        var W = w.W, H = w.H, fw = w.frameW;
        var night = P.night > 0.35;
        var cant = css(lit([214, 182, 150], P)), iron = css(lit([32, 28, 38], P));
        if (fw < 8) return;

        // Marco izquierdo: fachada rosa mexicano con balcón y bugambilia.
        var rosa = lit([196, 54, 104], P);
        rect(ctx, 0, Math.round(H * 0.20), fw, H, css(rosa));
        rect(ctx, fw - 2, Math.round(H * 0.20), 2, H, css(mul(rosa, 0.74)));
        rect(ctx, 0, Math.round(H * 0.19), fw + 2, 3, cant);
        if (fw >= 20) {
            var wy = Math.round(H * 0.42), ww = Math.max(8, fw - 12), wh = Math.round(H * 0.16);
            rect(ctx, 4, wy, ww + 2, wh + 2, cant);
            rect(ctx, 5, wy + 1, ww, wh, night ? "#ffc972" : css(lit([56, 58, 88], P)));
            if (night) glow(ctx, 5 + Math.round(ww / 2), wy + Math.round(wh / 2), 14, "#ffc06c", 0.25 * P.night);
            rect(ctx, 2, wy + wh - 2, ww + 6, 1, iron);
            rect(ctx, 2, wy + wh + 3, ww + 6, 1, iron);
            for (var bx = 3; bx < ww + 8; bx += 3) rect(ctx, bx, wy + wh - 2, 1, 5, iron);
        }
        drawBougainvillea(ctx, 0, Math.round(H * 0.16), Math.round(fw * 1.45), Math.round(H * 0.24), P, 33);

        // Marco derecho: fachada azul cobalto con farol de hierro forjado colgante.
        var azul = lit([56, 94, 174], P), rx = W - fw;
        rect(ctx, rx, Math.round(H * 0.12), fw, H, css(azul));
        rect(ctx, rx, Math.round(H * 0.12), 2, H, css(mul(azul, 0.72)));
        rect(ctx, rx - 2, Math.round(H * 0.11), fw + 2, 3, cant);
        if (fw >= 20) {
            var rwy = Math.round(H * 0.34), rww = Math.max(8, fw - 12), rwh = Math.round(H * 0.15);
            rect(ctx, rx + 5, rwy, rww + 2, rwh + 2, cant);
            rect(ctx, rx + 6, rwy + 1, rww, rwh, night ? "#ffd280" : css(lit([56, 58, 88], P)));
            if (night) glow(ctx, rx + 6 + Math.round(rww / 2), rwy + Math.round(rwh / 2), 12, "#ffc06c", 0.24 * P.night);
        }
        // Farol de hierro colgante sobresaliendo al callejón.
        var fx = rx - 9, fy = Math.round(H * 0.42);
        rect(ctx, fx, fy, 10, 1, iron);
        rect(ctx, fx + 2, fy - 2, 6, 1, iron);
        rect(ctx, fx + 1, fy + 1, 1, 2, iron);
        rect(ctx, fx - 2, fy + 3, 7, 2, iron);
        rect(ctx, fx - 1, fy + 5, 5, 6, night ? "#ffe89e" : css(lit([122, 132, 146], P)));
        rect(ctx, fx + 1, fy + 5, 1, 6, iron);
        rect(ctx, fx - 2, fy + 11, 7, 1, iron);
        if (night) glow(ctx, fx + 1, fy + 8, 16, "#ffc86c", 0.34 * P.night);
        drawBougainvillea(ctx, rx - Math.round(fw * 0.35), Math.round(H * 0.06), Math.round(fw * 1.35), Math.round(H * 0.18), P, 77);
    }

    function drawCallejonAmbient(ctx, w, P, t) {
        var i;
        // Papel picado ondeando con la brisa y foquitos de noche.
        for (i = 0; i < w.papelStrings.length; i++) {
            var ps = w.papelStrings[i];
            drawPapelString(ctx, ps.x0, ps.x1, ps.y0, ps.y1, ps.sag, P, t, ps.seed, w.papelWave);
        }
        // Destello extra en faroles tocados o reflejos húmedos en el empedrado si llueve.
        for (i = 0; i < w.wallLamps.length; i++) {
            var wl = w.wallLamps[i];
            if (wl.flare > 0) {
                glow(ctx, wl.x, wl.y + 4, 14 + Math.round(wl.flare * 4), "#ffe49c", 0.36 * clamp(wl.flare, 0, 1));
            }
            if (P.rain > 0.25 && P.night > 0.35) {
                ctx.globalAlpha = 0.22 * P.rain * P.night;
                rect(ctx, wl.x - 4 + Math.round(Math.sin(t * 4 + i)), w.yP + 7 + (i % 3) * 3, 8, 1, "#ffd884");
                ctx.globalAlpha = 1;
            }
        }
    }

    function stepCallejon(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i;
        if (w.papelWave > 0) w.papelWave = Math.max(0, w.papelWave - dt);
        if (w.bellRing > 0) w.bellRing = Math.max(0, w.bellRing - dt);

        for (i = 0; i < w.wallLamps.length; i++) {
            if (w.wallLamps[i].flare > 0) w.wallLamps[i].flare = Math.max(0, w.wallLamps[i].flare - dt);
        }

        // Confeti de colores al sacudir el papel picado.
        for (i = w.confetti.length - 1; i >= 0; i--) {
            var cf = w.confetti[i];
            cf.x += (cf.vx + Math.sin(cf.ph * 5) * 6) * dt;
            cf.y += cf.vy * dt;
            cf.ph += dt; cf.life -= dt;
            if (cf.life <= 0 || cf.y > w.H) w.confetti.splice(i, 1);
        }

        // Notas musicales extra al tocar un músico.
        for (i = w.notes.length - 1; i >= 0; i--) {
            var nt = w.notes[i];
            nt.x += nt.vx * dt; nt.y += nt.vy * dt; nt.life -= dt;
            if (nt.life <= 0) w.notes.splice(i, 1);
        }

        // Gato de azotea caminando y sentándose en la cornisa.
        var rc = w.roofCat;
        if (rc) {
            if (rc.jump > 0) rc.jump = Math.max(0, rc.jump - dt);
            rc.tm -= dt;
            if (rc.state === "walk") {
                rc.x += rc.dir * (rc.jump > 0 ? 18 : 7) * dt;
                rc.dist += (rc.jump > 0 ? 18 : 7) * dt;
                if (rc.x <= rc.minX) { rc.x = rc.minX; rc.dir = 1; }
                if (rc.x >= rc.maxX) { rc.x = rc.maxX; rc.dir = -1; }
                if (rc.tm <= 0) { rc.state = "sit"; rc.tm = 3 + R() * 5; }
            } else {
                if (rc.tm <= 0) {
                    rc.state = "walk"; rc.tm = 4 + R() * 6;
                    if (R() < 0.45) rc.dir = -rc.dir;
                }
            }
        }

        // Callejoneada / estudiantina paseando al atardecer y de noche.
        var troupeHours = (hour >= 18 || hour < 1.5) && P.rain < 0.45;
        T.troupe -= dt;
        var musCount = 0;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "mmMusician") musCount++;
        if (T.troupe <= 0) {
            T.troupe = 18 + R() * 28;
            if (troupeHours && musCount === 0) {
                var dir = R() < 0.5 ? 1 : -1;
                var nMus = W >= 220 ? 3 : 2;
                var ly = w.lanes[Math.min(1, w.lanes.length - 1)];
                for (var k = 0; k < nMus; k++) {
                    w.critters.push({
                        kind: "mmMusician",
                        x: dir > 0 ? -12 - k * 10 : W + 12 + k * 10,
                        y: ly + (k % 2) * 2,
                        dir: dir, speed: 6.5, dist: k * 3, ph: k * 0.9,
                        skin: rgb(pick(R, SKINS))
                    });
                }
            }
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (c.kind !== "mmMusician") continue;
            c.x += c.dir * c.speed * dt;
            c.dist += c.speed * dt;
            if (c.x < -36 || c.x > W + 36) w.critters.splice(i, 1);
        }
    }

    function drawCallejonLife(ctx, w, P, t) {
        var i;
        // Gato de azotea.
        if (w.roofCat) CRITTERS.mmRoofCat(ctx, w.roofCat, P, t);

        // Campanada en la basílica.
        if (w.bellRing > 0) {
            var B = w.basilica, tw = Math.max(12, Math.round(B.w * 0.25));
            var tx = Math.round(B.x + B.w * 0.22) + Math.floor(tw / 2);
            var ty = w.yStreet - B.h - Math.round(B.h * 0.54);
            var rr = Math.round((1.4 - w.bellRing) * 22);
            if (rr > 2) {
                ctx.globalAlpha = clamp(w.bellRing, 0, 1) * 0.8;
                rect(ctx, tx - rr, ty - 1, 1, 3, "#fff0a8");
                rect(ctx, tx + rr, ty - 1, 1, 3, "#fff0a8");
                rect(ctx, tx - Math.round(rr * 0.6), ty - Math.round(rr * 0.6), 2, 1, "#fff0a8");
                rect(ctx, tx + Math.round(rr * 0.6), ty - Math.round(rr * 0.6), 2, 1, "#fff0a8");
                ctx.globalAlpha = 1;
            }
        }

        // Confeti cayendo del papel picado.
        for (i = 0; i < w.confetti.length; i++) {
            var cf = w.confetti[i];
            ctx.globalAlpha = clamp(cf.life / cf.max, 0, 1);
            rect(ctx, cf.x, cf.y, 2, 1, cf.col);
        }
        // Notas musicales al tocar la callejoneada.
        for (i = 0; i < w.notes.length; i++) {
            var nt = w.notes[i];
            ctx.globalAlpha = clamp(nt.life / nt.max, 0, 1);
            rect(ctx, nt.x, nt.y, 2, 1, "#ffe688");
            rect(ctx, nt.x + 1, nt.y - 2, 1, 2, "#ffe688");
            rect(ctx, nt.x + 2, nt.y - 2, 1, 1, "#ffe688");
        }
        ctx.globalAlpha = 1;
    }

    function pokeCallejon(w, x, y) {
        var R = Math.random, i;
        // 1. Gato de azotea.
        var rc = w.roofCat;
        if (rc && Math.abs(x - rc.x) < 10 && Math.abs(y - (rc.y - 3)) < 9) {
            rc.jump = 0.7; rc.state = "walk"; rc.dir = x < rc.x ? 1 : -1; rc.tm = 4;
            return "cat";
        }
        // 2. Papel picado -> sacudir tiras + confeti.
        for (i = 0; i < w.papelStrings.length; i++) {
            var ps = w.papelStrings[i];
            var u = clamp((x - ps.x0) / Math.max(1, ps.x1 - ps.x0), 0, 1);
            var py = ps.y0 + (ps.y1 - ps.y0) * u + Math.sin(u * Math.PI) * ps.sag;
            if (x >= ps.x0 && x <= ps.x1 && Math.abs(y - py - 3) < 9) {
                w.papelWave = 3.0;
                for (var k = 0; k < 14; k++) {
                    w.confetti.push({
                        x: x + (R() - 0.5) * 28, y: py + 2,
                        vx: (R() - 0.5) * 10, vy: 12 + R() * 14,
                        ph: R() * 6, life: 2.2 + R() * 1.4, max: 3.6,
                        col: css(pick(R, PAPEL_COLS))
                    });
                }
                return "papel";
            }
        }
        // 3. Músicos de callejoneada -> lluvia de notas musicales.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "mmMusician" && Math.abs(x - c.x) < 9 && y >= c.y - 16 && y <= c.y + 2) {
                for (var n = 0; n < 6; n++) {
                    w.notes.push({
                        x: c.x + (R() - 0.5) * 10, y: c.y - 14,
                        vx: (R() - 0.5) * 8, vy: -(10 + R() * 10),
                        life: 1.4 + R() * 0.8, max: 2.2
                    });
                }
                return "music";
            }
        }
        // 4. Faroles de pared -> destello cálido.
        for (i = 0; i < w.wallLamps.length; i++) {
            var wl = w.wallLamps[i];
            if (Math.abs(x - wl.x) < 9 && Math.abs(y - (wl.y + 4)) < 9) {
                wl.flare = 2.5;
                return "lantern";
            }
        }
        // 5. Basílica -> repique de campanas y palomas al vuelo.
        var B = w.basilica;
        if (Math.abs(x - B.x) < B.w * 0.52 && y >= w.yStreet - B.h * 1.75 && y <= w.yStreet - 6) {
            w.bellRing = 1.4;
            for (i = 0; i < w.pigeons.length; i++) scarePigeon(w.pigeons[i], x, R);
            return "basilica";
        }
        // 6. Empedrado de noche -> invocar callejoneada si no hay músicos.
        if (y >= w.yP && P_night(w) > 0.35) {
            var hasMus = false;
            for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "mmMusician") hasMus = true;
            if (!hasMus) {
                var dir = x < w.W / 2 ? 1 : -1;
                var ly = w.lanes[Math.min(1, w.lanes.length - 1)];
                for (var m = 0; m < 2; m++) {
                    w.critters.push({
                        kind: "mmMusician", x: dir > 0 ? -10 - m * 10 : w.W + 10 + m * 10,
                        y: ly + m * 2, dir: dir, speed: 7, dist: m * 3, ph: m, skin: rgb(pick(R, SKINS))
                    });
                }
                return "music";
            }
        }
        return null;
    }

    // =========================================================================================
    // 3. NOCHE DE CENOTE (cenote) — Cenote Sagrado
    // Boca de caverna en piedra caliza con selva, cascada, raíces colgantes, haz de luz solar/lunar,
    // poza turquesa con bioluminiscencia, muelle con velas, peces, nadadores, golondrinas y luciérnagas.
    // =========================================================================================

    function limestoneAt(x, y, seed, darkAdd) {
        var n = (Math.sin(x * 0.08 + y * 0.05 + seed) * 0.5 + Math.sin(x * 0.21 - y * 0.13 + seed * 2) * 0.3 + hash2(x >> 2, y >> 2) * 0.4 + 0.8) * 0.45;
        var band = (y + n * 12) / 9;
        var f = band - Math.floor(band);
        var t = 0.14 + n * 0.52 + darkAdd;
        if (f < 0.14) t += 0.26;
        else if (f < 0.32) t -= 0.08;
        // Escurrimientos verticales de agua.
        var streak = Math.sin(x * 0.33 + seed) * 0.5 + 0.5;
        if (streak > 0.82) t += 0.16;
        // Parches de musgo húmedo.
        var moss = Math.sin(x * 0.09 + seed * 3) * Math.cos(y * 0.07 - seed);
        if (moss > 0.55 && darkAdd < 0.32) return ditherPick(MOSS_PAL, (moss - 0.55) * 2.2, x, y);
        return ditherPick(STONE_PAL, t, x, y);
    }

    function createCenote(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = baseWorld(W, H, opts, "cenote");
        w.noSnow = true;
        w.hero = Math.round(W * 0.50);

        w.yW = Math.round(H * 0.69);     // línea del agua turquesa
        w.base = Math.round(H * 0.36);   // horizonte de la selva sobre la boca
        w.axis = w.yW;
        w.yP = Math.round(H * 0.90);
        w.ground = w.yP;
        w.lanes = [w.yW - 2];            // no usamos w.people; limpiamos en stepCenote

        // Borde superior de la pared caliza del fondo (selva arriba).
        w.farRim = [];
        for (x = 0; x < W; x++) {
            var r1 = Math.sin(x * 0.025 + 1.1) * H * 0.026 + Math.sin(x * 0.08 + 2.4) * H * 0.012;
            w.farRim.push(Math.round(H * 0.35 + r1));
        }

        // Selva en el borde superior del cenote y palmas altas.
        w.jungle = [];
        for (i = 0; i < Math.max(26, Math.round(W / 7)); i++) {
            var jx = ri(R, -6, W + 6);
            var jy = w.farRim[clamp(jx, 0, W - 1)] + ri(R, -4, 4);
            var jCols = [[48, 106, 60], [66, 128, 68], [38, 88, 56], [92, 146, 74]];
            w.jungle.push({ x: jx, y: jy, r: ri(R, 4, Math.max(7, Math.round(H * 0.042))), col: pick(R, jCols) });
        }
        w.palms = [];
        var nPalms = Math.max(3, Math.round(W / 95));
        for (i = 0; i < nPalms; i++) {
            var px = Math.round(W * (0.20 + (i + 0.3 + R() * 0.4) / nPalms * 0.60));
            w.palms.push({ x: px, y: w.farRim[clamp(px, 0, W - 1)] - 3, h: ri(R, Math.round(H * 0.08), Math.round(H * 0.14)), lean: R() < 0.5 ? -3 : 3 });
        }

        // Cascada delgada bajando por la pared de piedra (visible incluso en celular vertical).
        var wfX = Math.round(W * 0.58);
        w.waterfall = { x: wfX, top: w.farRim[clamp(wfX, 0, W - 1)] + 3, boost: 0 };

        // Raíces colgantes de ceiba y lianas.
        w.roots = [];
        var nRoots = Math.max(12, Math.round(W / 20));
        for (i = 0; i < nRoots; i++) {
            var rx = ri(R, Math.round(W * 0.08), Math.round(W * 0.92));
            w.roots.push({
                x: rx, len: ri(R, Math.round(H * 0.36), Math.round(H * 0.78)),
                ph: R() * 6.28, amp: 1.5 + R() * 2.5, thick: R() < 0.25 ? 2 : 1, seed: ri(R, 1, 999)
            });
        }

        // Muelle rústico de madera a la izquierda con escalera al agua y velas/antorchas.
        var pierEnd = Math.round(W * (W < H ? 0.34 : 0.36));
        w.pier = { end: pierEnd, y: w.yW - 2, candles: [] };
        var nCandles = Math.max(3, Math.round(pierEnd / 26));
        for (i = 0; i < nCandles; i++) {
            w.pier.candles.push({ x: Math.round(10 + i * (pierEnd - 18) / Math.max(1, nCandles - 1)), y: w.pier.y - 1, seed: i * 11 + 3 });
        }
        // Rocas calizas emergiendo del agua y velas ceremoniales (una visible en la franja central).
        w.boulders = [
            { x: Math.round(W * 0.44), y: w.yW + Math.round((H - w.yW) * 0.36), rx: Math.max(10, Math.round(W * 0.042)), ry: Math.max(4, Math.round(H * 0.024)), seed: 21 },
            { x: Math.round(W * 0.74), y: w.yW + Math.round((H - w.yW) * 0.42), rx: Math.max(12, Math.round(W * 0.055)), ry: Math.max(5, Math.round(H * 0.028)), seed: 37 },
            { x: Math.round(W * 0.86), y: w.yW + Math.round((H - w.yW) * 0.18), rx: Math.max(8, Math.round(W * 0.036)), ry: Math.max(4, Math.round(H * 0.02)), seed: 53 }
        ];
        w.rockCandle = { x: w.boulders[0].x, y: w.boulders[0].y - w.boulders[0].ry, seed: 91 };

        // Boca de caverna (techo y paredes laterales de primer plano).
        var narrow = W < H * 0.9;
        var wallRatio = narrow ? 0.88 : 0.82;
        w.caveRoof = [];
        w.caveWallLeft = [];
        w.caveWallRight = [];
        for (x = 0; x < W; x++) {
            var u = (x - W / 2) / (W / 2);
            var roof = Math.round(H * (0.02 + (narrow ? 0.16 : 0.24) * Math.pow(Math.abs(u), 2.5)) + Math.sin(x * 0.08) * 2.5);
            w.caveRoof.push(roof);
        }
        for (var y = 0; y < H; y++) {
            var edge = Math.round(W * 0.5 * (1 - wallRatio + 0.045 * Math.sin(y * 0.045) + 0.025 * Math.sin(y * 0.13)));
            w.caveWallLeft.push(Math.max(4, edge));
            w.caveWallRight.push(Math.min(W - 4, W - Math.max(4, edge)));
        }

        // Estalactitas colgando del techo de la caverna.
        w.stalactites = [];
        var nStal = Math.max(14, Math.round(W / 18));
        for (i = 0; i < nStal; i++) {
            var sx = ri(R, 4, W - 5);
            var sy0 = w.caveRoof[sx];
            w.stalactites.push({ x: sx, y0: sy0, len: ri(R, 6, Math.max(14, Math.round(H * 0.085))), hw: ri(R, 1, 3) });
        }

        // Rocas y helechos del borde inferior de primer plano.
        w.fgFloor = [];
        for (x = 0; x < W; x++) {
            var u2 = Math.abs((x - W / 2) / (W / 2));
            var fh = H - Math.round(H * (0.04 + 0.06 * Math.pow(u2, 1.8)) + Math.sin(x * 0.05) * 3);
            if (u2 < 0.45) fh += Math.round(H * 0.035);
            w.fgFloor.push(clamp(fh, w.yW + 10, H + 2));
        }
        w.ferns = [];
        for (i = 0; i < Math.max(8, Math.round(W / 32)); i++) {
            var left = i % 2 === 0;
            var fx = left ? ri(R, 4, Math.round(W * 0.28)) : ri(R, Math.round(W * 0.72), W - 5);
            w.ferns.push({ x: fx, y: Math.min(H - 2, w.fgFloor[fx] + 2), size: ri(R, 7, 13), seed: ri(R, 1, 999) });
        }

        // Puntos bioluminiscentes fijos del agua (pulsan de noche).
        w.bio = [];
        for (i = 0; i < Math.max(24, Math.round(W / 10)); i++) {
            w.bio.push({
                x: ri(R, 14, W - 14),
                y: ri(R, w.yW + 4, H - 10),
                r: ri(R, 2, 4), ph: R() * 6.28
            });
        }

        // Silueta contra el cielo: abierta en la boca del cenote hasta la selva del fondo.
        w.sky = [];
        for (x = 0; x < W; x++) {
            var blocked = x < w.caveWallLeft[Math.round(H * 0.2)] || x > w.caveWallRight[Math.round(H * 0.2)] || w.caveRoof[x] >= w.farRim[x];
            w.sky.push(blocked ? 0 : Math.max(0, w.farRim[x] - 2));
        }

        genSky(w, R);
        initLife(w, R);

        // Vida propia del cenote.
        w.drips = [];
        w.fishes = [];
        w.caveBirds = [];
        w.butterflies = [];
        w.bioBursts = [];
        w.candleBoost = 0;
        w.timers.drip = 1.2;
        w.timers.fish = 2;
        w.timers.swim = 1;
        w.timers.bird = 4;
        w.timers.bfly = 5;
        w.timers.person = 9999;
        w.timers.odd = 9999;

        // Peces dorados y plateados nadando bajo el agua cristalina.
        var nFish = Math.max(4, Math.round(W / 65));
        for (i = 0; i < nFish; i++) {
            w.fishes.push({
                x: ri(R, Math.round(W * 0.18), Math.round(W * 0.82)),
                y: ri(R, w.yW + 8, H - 14),
                dir: R() < 0.5 ? 1 : -1, speed: 4 + R() * 5,
                col: R() < 0.65 ? [242, 162, 78] : [186, 232, 236],
                leap: 0, ph: R() * 6
            });
        }

        // Un visitante sereno sobre el muelle de madera.
        if (pierEnd >= 32) {
            var pw = newPerson(w, Math.round(pierEnd * 0.5), w.pier.y, 1, 5, false);
            pw.kind = "mmPierWalker";
            pw.umbrella = null; pw.bike = false; pw.skate = false;
            pw.pause = 2 + R() * 4;
            w.critters.push(pw);
        }

        return w;
    }

    function drawCenote(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var night = P.night > 0.35;

        // 1. Pared de piedra caliza del fondo (bloques de 2×2 para textura rica y gran rendimiento).
        for (x = 0; x < W; x += 2) {
            var top = w.farRim[x];
            for (y = top; y < yW + 2; y += 2) {
                var depth = clamp((y - yW * 0.78) / Math.max(20, H * 0.2), 0, 0.34);
                var c = lit(limestoneAt(x, y, 11, depth), P);
                rect(ctx, x, y, 2, 2, css(c));
            }
        }

        // 2. Selva y palmas en el borde superior de la boca.
        for (i = 0; i < w.jungle.length; i++) {
            var jg = w.jungle[i], jc = lit(jg.col, P);
            ell(ctx, jg.x, jg.y, jg.r, Math.max(2, Math.round(jg.r * 0.65)), css(jc));
            ell(ctx, jg.x - Math.round(jg.r * 0.2), jg.y - Math.round(jg.r * 0.25), Math.max(1, Math.round(jg.r * 0.45)), Math.max(1, Math.round(jg.r * 0.3)), css(mix(jc, [186, 224, 122], 0.26)));
        }
        var trC = css(lit([116, 94, 70], P)), frC = css(lit([60, 122, 66], P));
        for (i = 0; i < w.palms.length; i++) {
            var pm = w.palms[i];
            for (var s = 0; s < pm.h; s++) {
                var tx = pm.x + Math.round(pm.lean * (s / pm.h));
                rect(ctx, tx, pm.y - s, 2, 1, trC);
            }
            var topX = pm.x + pm.lean, topY = pm.y - pm.h;
            for (var a = 0; a < 7; a++) {
                var ang = (a / 7) * Math.PI * 2 + 0.2;
                for (var f = 1; f <= 9; f++) {
                    rect(ctx, topX + Math.round(Math.cos(ang) * f * 1.1), topY + Math.round(Math.sin(ang) * f * 0.45 + f * f * 0.04), 2, 1, frC);
                }
            }
        }

        // 3. Agua turquesa cristalina del cenote con gradiente tramado y reflejos de piedra.
        var waterH = Math.max(1, H - yW);
        for (y = yW; y < H; y += 2) {
            var wt = (y - yW) / waterH;
            for (x = 0; x < W; x += 2) {
                var wc = ditherPick(WATER_PAL, wt * 1.05, x >> 1, y >> 1);
                wc = lit(wc, P);
                if (night) wc = mix(wc, [14, 56, 76], 0.45 * P.night);
                // Cáusticas sutiles.
                var ca = Math.sin(x * 0.14 + y * 0.25) * Math.cos(x * 0.09 - y * 0.18);
                if (ca > 0.72) wc = mix(wc, [196, 255, 250], P.amb * 0.45 + 0.12);
                rect(ctx, x, y, 2, 2, css(wc));
            }
        }
        // Orilla luminosa y reflejo sutil de la pared caliza.
        rect(ctx, 0, yW, W, 1, css(lit([188, 246, 246], P)));
        var reflC = css(lit([142, 162, 134], P));
        ctx.globalAlpha = 0.45;
        for (x = 0; x < W; x += 2) {
            if (hash2(x, 9) > 0.45) rect(ctx, x, yW + 1, 2, 2 + Math.floor(hash2(x, 13) * 3), reflC);
        }
        ctx.globalAlpha = 1;

        // 4. Rocas calizas emergiendo del agua turquesa.
        var foam = css(lit([196, 246, 246], P));
        for (i = 0; i < w.boulders.length; i++) {
            var bd = w.boulders[i];
            for (y = bd.y - bd.ry; y <= bd.y + 1; y += 2) {
                for (x = bd.x - bd.rx; x <= bd.x + bd.rx; x += 2) {
                    var dd = Math.pow((x - bd.x) / bd.rx, 2) + Math.pow((y - bd.y) / bd.ry, 2);
                    if (dd <= 1) rect(ctx, x, y, 2, 2, css(lit(limestoneAt(x, y, bd.seed, 0.14), P)));
                }
            }
            rect(ctx, bd.x - bd.rx + 2, bd.y + 1, bd.rx * 2 - 4, 1, foam);
        }

        // 5. Muelle de madera con barandal, postes y escalera al agua.
        var pr = w.pier;
        var wood = lit([132, 92, 58], P), woodC = css(wood), woodL = css(mix(wood, [230, 190, 140], 0.25)), woodD = css(mul(wood, 0.72));
        for (x = 6; x < pr.end; x += 18) rect(ctx, x, pr.y + 4, 3, 16, woodD);
        rect(ctx, 0, pr.y, pr.end, 4, woodC);
        rect(ctx, 0, pr.y, pr.end, 1, woodL);
        rect(ctx, 0, pr.y - 9, pr.end, 1, woodD);
        for (x = 4; x < pr.end; x += 12) rect(ctx, x, pr.y - 9, 1, 9, woodD);
        // Escalerita bajando al agua turquesa.
        for (i = 0; i < 4; i++) {
            rect(ctx, pr.end + i * 4, pr.y + i * 3, 6, 2, woodC);
            rect(ctx, pr.end + i * 4, pr.y + i * 3, 6, 1, woodL);
        }
        // Cuerpos de las velas (las llamas se animan en ambient).
        var wax = css(lit([238, 228, 202], P));
        for (i = 0; i < pr.candles.length; i++) {
            var cd = pr.candles[i];
            rect(ctx, cd.x, cd.y - 3, 2, 4, wax);
        }
        rect(ctx, w.rockCandle.x, w.rockCandle.y - 3, 2, 4, wax);
    }

    function drawCenoteFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x, y;
        // 1. Techo y paredes laterales de la boca de caverna (bloques de 2×2).
        for (y = 0; y < H; y += 2) {
            var wl = w.caveWallLeft[y], wr = w.caveWallRight[y];
            for (x = 0; x < W; x += 2) {
                var roof = w.caveRoof[x];
                if (y < roof || x < wl || x >= wr) {
                    var c = lit(limestoneAt(x, y, 31, 0.42 + (y < roof - 4 ? 0.1 : 0)), P);
                    rect(ctx, x, y, 2, 2, css(c));
                }
            }
        }
        // 2. Estalactitas con punta húmeda.
        var stD = css(lit([102, 86, 72], P)), stL = css(lit([152, 130, 102], P));
        var wetTip = P.night > 0.35 ? "#78e6dc" : css(lit([204, 244, 250], P));
        for (i = 0; i < w.stalactites.length; i++) {
            var st = w.stalactites[i];
            for (var r = 0; r < st.len; r++) {
                var hw = Math.max(0, Math.round(st.hw * (1 - r / st.len)));
                rect(ctx, st.x - hw, st.y0 + r - 2, hw * 2 + 1, 1, stD);
                if (hw > 0) rect(ctx, st.x - hw, st.y0 + r - 2, 1, 1, stL);
            }
            rect(ctx, st.x, st.y0 + st.len - 1, 1, 1, wetTip);
        }
        // 3. Rocas del fondo inferior y helechos tropicales en las esquinas.
        for (x = 0; x < W; x += 2) {
            var fh = w.fgFloor[x];
            for (y = fh; y < H; y += 2) {
                var fc = lit(limestoneAt(x, y, 41, y > fh + 2 ? 0.38 : 0.08), P);
                rect(ctx, x, y, 2, 2, css(fc));
            }
        }
        var fern1 = css(lit([56, 120, 64], P)), fern2 = css(lit([92, 160, 82], P));
        for (i = 0; i < w.ferns.length; i++) {
            var fn = w.ferns[i];
            for (var k = 0; k < 5; k++) {
                var ang = Math.PI * (0.12 + 0.76 * k / 4);
                for (var s = 1; s <= fn.size; s++) {
                    var fx = Math.round(fn.x - Math.cos(ang) * s);
                    var fy = Math.round(fn.y - Math.sin(ang) * s * 0.85);
                    rect(ctx, fx, fy, 1, 1, s % 2 ? fern1 : fern2);
                    if (s > 2 && s % 2 === 0) rect(ctx, fx + 1, fy, 1, 1, fern2);
                }
            }
        }
    }

    function drawCenoteAmbient(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, i, y;
        var night = P.night > 0.35;

        // 1. Haz de luz solar (de día) o lunar (de noche) entrando desde la boca de la caverna.
        var veil = P.overcast > 0 ? Math.max(P.rain, P.overcast * 0.85) : P.rain;
        var beamAlpha = (night ? 0.16 * P.night : 0.22 * P.amb) * (1 - veil * 0.78);
        if (beamAlpha > 0.03) {
            var sun = sunPos(w, P.hour);
            var tilt = sun ? clamp((W * 0.5 - sun.x) / (W * 0.5), -0.45, 0.45) * 0.45 : 0.18;
            var beamCol = night ? "#94c4ff" : css(mix([255, 248, 206], [255, 198, 130], sun ? sun.low : 0));
            var beamCount = W >= 220 ? 3 : 2;
            for (var b = 0; b < beamCount; b++) {
                var xTop = Math.round(W * (0.34 + b * (beamCount === 3 ? 0.16 : 0.24)));
                var bw0 = Math.max(8, Math.round(W * 0.035));
                var y0 = Math.round(H * 0.08), y1 = Math.min(H - 6, yW + Math.round((H - yW) * 0.35));
                ctx.fillStyle = beamCol;
                for (y = y0; y < y1; y += 2) {
                    var u = (y - y0) / Math.max(1, y1 - y0);
                    var bx = Math.round(xTop + u * H * tilt);
                    var bw = Math.round(bw0 * (1 + u * 1.15));
                    // Tramado sutil en franjas horizontales para look pixel art.
                    ctx.globalAlpha = beamAlpha * (1 - u * 0.35) * ((y >> 1) % 2 === 0 ? 1 : 0.65);
                    ctx.fillRect(bx, y, bw, 2);
                }
                // Mancha luminosa donde el haz toca el agua turquesa.
                var hitX = Math.round(xTop + ((yW - y0) / Math.max(1, y1 - y0)) * H * tilt + bw0 * 0.8);
                ellGlow(ctx, hitX, yW + 4, Math.round(bw0 * 1.4), 3, night ? "#9ee8ff" : "#e8fff6", beamAlpha * 1.6);
            }
            ctx.globalAlpha = 1;
        }

        // 2. Raíces colgantes meciéndose muy despacio.
        var rootC = css(lit([92, 74, 56], P)), mossC = css(lit([84, 136, 70], P));
        for (i = 0; i < w.roots.length; i++) {
            var rt = w.roots[i];
            var sway = Math.sin(t * 0.7 + rt.ph) * 1.4;
            for (y = 0; y < rt.len; y += 2) {
                var rx = Math.round(rt.x + Math.sin(y * 0.04 + rt.ph) * rt.amp + sway * (y / rt.len));
                rect(ctx, rx, y, rt.thick, 2, rootC);
                if (hash2(rt.seed, y) < 0.14) rect(ctx, rx + (y % 4 === 0 ? 1 : -1), y, 2, 1, mossC);
            }
        }

        // 3. Cascada animada con espuma y rocío en la base.
        var wf = w.waterfall, wfCols = ["#dcf4fc", "#a8e4f4", "#ffffff"];
        var wfW = wf.boost > 0 ? 5 : 3;
        for (y = wf.top; y < yW; y += 2) {
            var ci = (Math.floor(t * 10) + (y >> 1)) % wfCols.length;
            rect(ctx, wf.x + ((y >> 2) % 2 ? 0 : 1), y, wfW, 2, wfCols[ci]);
        }
        var mistR = wf.boost > 0 ? 11 : 6;
        ellGlow(ctx, wf.x + 1, yW, mistR, 3, "#e4ffff", 0.45);
        if (wf.boost > 0 && !night) {
            // Destello arcoíris en la bruma al tocar la cascada de día.
            ctx.globalAlpha = clamp(wf.boost / 3, 0, 1) * 0.5;
            rect(ctx, wf.x - 6, yW - 6, 4, 1, "#ff8888");
            rect(ctx, wf.x - 5, yW - 5, 4, 1, "#ffe066");
            rect(ctx, wf.x - 4, yW - 4, 4, 1, "#66e8cc");
            ctx.globalAlpha = 1;
        }

        // 4. Ondas suaves en el agua turquesa + bioluminiscencia nocturna.
        var shCol = css(mix(lit([180, 250, 248], P), [255, 255, 255], 0.35));
        for (i = 0; i < 18; i++) {
            var sy = yW + 3 + (i * 5) % Math.max(4, H - yW - 8);
            var sx = (hash2(i, 4) * W + t * (1.8 + hash2(i, 5) * 2.5) * (i % 2 ? 1 : -1) + W) % W;
            ctx.globalAlpha = 0.22 + 0.12 * Math.sin(t * 1.8 + i);
            rect(ctx, sx, sy, 3 + Math.floor(hash2(i, 6) * 5), 1, shCol);
        }
        ctx.globalAlpha = 1;

        if (P.night > 0.35) {
            for (i = 0; i < w.bio.length; i++) {
                var bi = w.bio[i];
                var pulse = OPT.noFlash ? 0.7 : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.8 + bi.ph));
                glow(ctx, bi.x, bi.y, bi.r, "#58ffe2", 0.28 * pulse * P.night);
                rect(ctx, bi.x, bi.y, 1, 1, "#c8fff4");
            }
        }

        // 5. Velas del muelle y antorcha en la roca (con reflejo dorado en el agua).
        var candlesOn = night || w.candleBoost > 0;
        if (candlesOn) {
            var allC = w.pier.candles.concat([w.rockCandle]);
            for (i = 0; i < allC.length; i++) {
                var cd = allC[i];
                var flk = OPT.noFlash ? 0 : (hash2(cd.seed, Math.floor(t * 5)) < 0.35 ? 1 : 0);
                var rad = w.candleBoost > 0 ? 12 : 8;
                glow(ctx, cd.x + 1, cd.y - 4, rad, "#ffbe60", 0.34 * Math.max(P.night, w.candleBoost > 0 ? 0.85 : 0));
                rect(ctx, cd.x, cd.y - 5 - flk, 2, 2 + flk, "#ffd66e");
                rect(ctx, cd.x, cd.y - 4, 1, 1, "#fff6cc");
                // Reflejo trémulo sobre el agua turquesa.
                ctx.globalAlpha = 0.28 * Math.max(P.night, w.candleBoost > 0 ? 0.6 : 0);
                for (var ry = 0; ry < 4; ry++) {
                    var rx2 = cd.x - 1 + Math.round(Math.sin(t * 4 + i + ry) * 1.5);
                    rect(ctx, rx2, yW + 3 + ry * 3, 4 - Math.floor(ry / 2), 1, "#ffd27a");
                }
                ctx.globalAlpha = 1;
            }
        }

        // 6. Luciérnagas tropicales de noche entre las raíces y el agua.
        if (P.night > 0.45 && P.rain < 0.35) {
            for (i = 0; i < 18; i++) {
                if (!OPT.noFlash && hash2(i, Math.floor(t * 1.8 + i)) < 0.4) continue;
                var lx = (hash2(i, 81) * W * 0.8 + W * 0.1 + Math.sin(t * 0.4 + i) * 12);
                var ly = H * 0.28 + hash2(i, 82) * (yW - H * 0.28) + Math.sin(t * 0.7 + i * 2) * 5;
                glow(ctx, lx, ly, 2, "#d8ff70", 0.3);
                rect(ctx, lx, ly, 1, 1, "#f4ffb0");
            }
        }
    }

    function stepCenote(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, H = w.H, i;
        // Evita que peatones o curiosidades terrestres caminen sobre el agua del cenote.
        w.people.length = 0;
        w.odd.length = 0;
        T.person = 9999;
        T.odd = 9999;

        if (w.candleBoost > 0) w.candleBoost = Math.max(0, w.candleBoost - dt);
        if (w.waterfall.boost > 0) w.waterfall.boost = Math.max(0, w.waterfall.boost - dt);

        // Gotas cayendo desde las estalactitas al agua turquesa.
        T.drip -= dt;
        if (T.drip <= 0 && w.stalactites.length) {
            T.drip = 1.6 + R() * 3.0;
            var st = pick(R, w.stalactites);
            if (st.x > w.caveWallLeft[w.yW] + 4 && st.x < w.caveWallRight[w.yW] - 4) {
                w.drips.push({ x: st.x, y: st.y0 + st.len, vy: 28, ty: w.yW + ri(R, 3, Math.max(8, Math.round((H - w.yW) * 0.45))) });
            }
        }
        for (i = w.drips.length - 1; i >= 0; i--) {
            var dr = w.drips[i];
            dr.vy += 120 * dt;
            dr.y += dr.vy * dt;
            if (dr.y >= dr.ty) {
                w.ripples.push({ x: dr.x, y: dr.ty, age: 0 });
                w.drips.splice(i, 1);
            }
        }

        // Estallidos bioluminiscentes (al tocar el agua de noche).
        for (i = w.bioBursts.length - 1; i >= 0; i--) {
            var bb = w.bioBursts[i];
            bb.x += bb.vx * dt; bb.y += bb.vy * dt; bb.life -= dt;
            if (bb.life <= 0) w.bioBursts.splice(i, 1);
        }

        // Peces del cenote (nadan bajo el agua y de vez en cuando saltan).
        for (i = 0; i < w.fishes.length; i++) {
            var f = w.fishes[i];
            f.x += f.dir * f.speed * dt;
            f.ph += dt;
            if (f.x < w.caveWallLeft[w.yW] + 10) f.dir = 1;
            if (f.x > w.caveWallRight[w.yW] - 10) f.dir = -1;
            if (f.leap > 0) {
                f.leap = Math.max(0, f.leap - dt);
                if (f.leap === 0) w.ripples.push({ x: f.x, y: f.y, age: 0 });
            } else if (R() < dt * 0.05) {
                f.leap = 0.75;
            }
        }

        // Golondrinas de día / murciélagos de noche cruzando la boca de la caverna.
        T.bird -= dt;
        if (T.bird <= 0) {
            T.bird = 9 + R() * 18;
            if (w.caveBirds.length < 3 && P.rain < 0.6) {
                var bd = R() < 0.5 ? 1 : -1;
                var nB = 1 + Math.floor(R() * 2);
                for (var k = 0; k < nB; k++) {
                    w.caveBirds.push({
                        x: bd > 0 ? w.caveWallLeft[30] - 6 - k * 10 : w.caveWallRight[30] + 6 + k * 10,
                        y: Math.round(H * (0.14 + R() * 0.24)),
                        vx: bd * (22 + R() * 12), ph: R() * 6, bat: P.night > 0.5
                    });
                }
            }
        }
        for (i = w.caveBirds.length - 1; i >= 0; i--) {
            var cb = w.caveBirds[i];
            cb.x += cb.vx * dt;
            cb.ph += dt * 10;
            if (cb.x < -16 || cb.x > W + 16) w.caveBirds.splice(i, 1);
        }

        // Mariposas morfo azules de día cerca de las raíces.
        T.bfly -= dt;
        if (T.bfly <= 0) {
            T.bfly = 12 + R() * 20;
            if (P.amb > 0.6 && P.rain < 0.2 && w.butterflies.length < 2) {
                var fd = R() < 0.5 ? 1 : -1;
                w.butterflies.push({
                    x: fd > 0 ? W * 0.15 : W * 0.85, y: Math.round(H * (0.42 + R() * 0.2)),
                    vx: fd * (6 + R() * 4), ph: R() * 6, life: 16 + R() * 12
                });
            }
        }
        for (i = w.butterflies.length - 1; i >= 0; i--) {
            var bf = w.butterflies[i];
            bf.x += bf.vx * dt;
            bf.y += Math.sin(bf.ph * 2.5) * 6 * dt;
            bf.ph += dt * 3;
            bf.life -= dt;
            if (bf.life <= 0 || bf.x < 6 || bf.x > W - 6) w.butterflies.splice(i, 1);
        }

        // Nadadores de día en la poza turquesa y visitante en el muelle.
        var swimHours = hour >= 8.5 && hour < 18.5 && P.rain < 0.35;
        var wantSwim = swimHours ? (W >= 260 ? 2 : 1) : 0;
        var curSwim = 0;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "mmSwimmer") curSwim++;
        T.swim -= dt;
        if (T.swim <= 0) {
            T.swim = 6 + R() * 10;
            if (curSwim < wantSwim) {
                var ringCols = [[242, 92, 92], [250, 206, 62], [244, 114, 182], [96, 212, 134]];
                w.critters.push({
                    kind: "mmSwimmer",
                    x: ri(R, Math.max(w.pier.end + 14, Math.round(W * 0.3)), Math.round(W * 0.74)),
                    y: ri(R, w.yW + 6, Math.min(H - 16, w.yW + Math.round((H - w.yW) * 0.45))),
                    dir: R() < 0.5 ? 1 : -1, speed: 1.5 + R() * 2.2, ph: R() * 6,
                    ring: R() < 0.4 ? pick(R, ringCols) : null,
                    skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS))
                });
            } else if (curSwim > wantSwim) {
                for (i = w.critters.length - 1; i >= 0; i--) {
                    if (w.critters[i].kind === "mmSwimmer") { w.critters.splice(i, 1); break; }
                }
            }
        }

        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "mmSwimmer") {
                c.x += c.dir * c.speed * dt;
                var minX = Math.max(w.pier.end + 12, w.caveWallLeft[w.yW] + 12);
                var maxX = w.caveWallRight[w.yW] - 14;
                if (c.x < minX) { c.x = minX; c.dir = 1; }
                if (c.x > maxX) { c.x = maxX; c.dir = -1; }
            } else if (c.kind === "mmPierWalker") {
                c.torch = P.night > 0.45;
                if (c.pause > 0) {
                    c.pause -= dt;
                } else {
                    c.x += c.dir * 4.5 * dt;
                    c.dist += 4.5 * dt;
                    if (c.x < 12) { c.x = 12; c.dir = 1; c.pause = 3 + R() * 4; }
                    if (c.x > w.pier.end - 8) { c.x = w.pier.end - 8; c.dir = -1; c.pause = 4 + R() * 5; }
                }
            }
        }
    }

    function drawCenoteLife(ctx, w, P, t) {
        var i;
        // 1. Peces bajo la superficie y saltando.
        for (i = 0; i < w.fishes.length; i++) {
            var f = w.fishes[i], fx = Math.round(f.x), fy = Math.round(f.y);
            var col = css(lit(f.col, P));
            if (f.leap > 0) {
                var a = 1 - f.leap / 0.75;
                var hy = fy - Math.round(Math.sin(a * Math.PI) * 9);
                rect(ctx, fx - 1, hy, 3, 2, col);
                rect(ctx, fx - f.dir * 2, hy + 1, 1, 1, col);
            } else {
                ctx.globalAlpha = 0.65;
                rect(ctx, fx - 1, fy, 3, 1, col);
                rect(ctx, fx - f.dir * 2, fy + (Math.floor(f.ph * 6) % 2 ? 0 : 1), 1, 1, col);
                ctx.globalAlpha = 1;
            }
        }

        // 2. Gotas cayendo de las estalactitas.
        var dropC = P.night > 0.4 ? "#a8fff8" : "#e0faff";
        for (i = 0; i < w.drips.length; i++) {
            var dr = w.drips[i];
            rect(ctx, dr.x, dr.y, 1, 2, dropC);
        }

        // 3. Chispas bioluminiscentes al tocar el agua.
        for (i = 0; i < w.bioBursts.length; i++) {
            var bb = w.bioBursts[i];
            ctx.globalAlpha = clamp(bb.life / bb.max, 0, 1);
            rect(ctx, bb.x, bb.y, 1, 1, "#8cfff0");
        }
        ctx.globalAlpha = 1;

        // 4. Golondrinas (día) o murciélagos (noche).
        for (i = 0; i < w.caveBirds.length; i++) {
            var cb = w.caveBirds[i], bx = Math.round(cb.x), by = Math.round(cb.y + Math.sin(cb.ph * 0.4) * 3);
            var up = Math.floor(cb.ph) % 2 === 0;
            var bc = cb.bat ? css(lit([44, 38, 56], P)) : css(lit([46, 62, 92], P));
            rect(ctx, bx, by, 2, 1, bc);
            rect(ctx, bx - 1, by + (up ? -1 : 1), 1, 1, bc);
            rect(ctx, bx + 2, by + (up ? -1 : 1), 1, 1, bc);
            if (!cb.bat) rect(ctx, bx, by + 1, 1, 1, css(lit([220, 140, 96], P)));
        }

        // 5. Mariposas morfo azules.
        for (i = 0; i < w.butterflies.length; i++) {
            var bf = w.butterflies[i], bx2 = Math.round(bf.x), by2 = Math.round(bf.y);
            var open = Math.floor(bf.ph * 4) % 2 === 0;
            rect(ctx, bx2, by2, 1, 1, "#1e2438");
            if (open) {
                rect(ctx, bx2 - 1, by2 - 1, 1, 2, "#38b6ff");
                rect(ctx, bx2 + 1, by2 - 1, 1, 2, "#5cd0ff");
            } else {
                rect(ctx, bx2, by2 - 1, 1, 1, "#38b6ff");
            }
        }
    }

    function pokeCenote(w, x, y) {
        var R = Math.random, i;
        // 1. Cascada -> intensifica espuma y arcoíris de rocío.
        if (Math.abs(x - w.waterfall.x) < 12 && y >= w.waterfall.top - 4 && y <= w.yW + 8) {
            w.waterfall.boost = 3.5;
            w.ripples.push({ x: w.waterfall.x + 1, y: w.yW + 2, age: 0 });
            return "cenote_waterfall";
        }
        // 2. Velas / muelle -> avivar todas las velas y antorchas.
        if ((x <= w.pier.end + 10 && Math.abs(y - w.pier.y) < 14) ||
            (Math.abs(x - w.rockCandle.x) < 10 && Math.abs(y - w.rockCandle.y) < 10)) {
            w.candleBoost = 5.0;
            return "cenote_candles";
        }
        // 3. Visitante del muelle o nadador.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "mmPierWalker" && Math.abs(x - c.x) < 7 && y >= c.y - 15 && y <= c.y + 2) {
                c.wave = 2; c.pause = 2.5;
                return "cenote_visitor";
            }
            if (c.kind === "mmSwimmer" && Math.abs(x - c.x) < 8 && Math.abs(y - c.y) < 8) {
                w.ripples.push({ x: c.x, y: c.y + 1, age: 0 });
                c.dir = -c.dir;
                return "cenote_visitor";
            }
        }
        // 4. Agua turquesa -> onda expansiva, pez salta y chispas bioluminiscentes.
        if (y >= w.yW && y < w.H) {
            w.ripples.push({ x: x, y: y, age: 0 });
            if (w.fishes.length) {
                var best = w.fishes[0], bd = 1e9;
                for (i = 0; i < w.fishes.length; i++) {
                    var d = Math.abs(w.fishes[i].x - x) + Math.abs(w.fishes[i].y - y);
                    if (d < bd) { bd = d; best = w.fishes[i]; }
                }
                best.leap = 0.8;
            }
            if (P_night(w) > 0.35) {
                for (i = 0; i < 12; i++) {
                    var a = i / 12 * Math.PI * 2 + R() * 0.3, sp = 8 + R() * 14;
                    w.bioBursts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.45, life: 1.0 + R() * 0.7, max: 1.7 });
                }
            }
            return "cenote_water";
        }
        // 5. Techo de caverna / estalactitas / raíces -> lluvia de gotas y golondrinas/murciélagos.
        if (y < w.yW - 10) {
            for (i = 0; i < 5; i++) {
                var st = w.stalactites.length ? pick(R, w.stalactites) : { x: x + (R() - 0.5) * 30, y0: 8, len: 10 };
                w.drips.push({ x: st.x, y: st.y0 + st.len, vy: 24 + R() * 16, ty: w.yW + ri(R, 3, Math.max(8, Math.round((w.H - w.yW) * 0.4))) });
            }
            for (i = 0; i < 2; i++) {
                w.caveBirds.push({
                    x: x + (R() - 0.5) * 16, y: Math.max(14, y),
                    vx: (i % 2 ? 1 : -1) * (24 + R() * 12), ph: R() * 6, bat: P_night(w) > 0.45
                });
            }
            return "cenote_cave";
        }
        return null;
    }

    // ---------- registro en SCENES ----------

    SCENES.volcanes = {
        create: createVolcanes,
        draw: drawVolcanes,
        front: drawVolcanesFront,
        ambient: drawVolcanesAmbient,
        step: stepVolcanes,
        life: drawVolcanesLife,
        poke: pokeVolcanes
    };

    SCENES.callejon = {
        create: createCallejon,
        draw: drawCallejon,
        front: drawCallejonFront,
        ambient: drawCallejonAmbient,
        step: stepCallejon,
        life: drawCallejonLife,
        poke: pokeCallejon
    };

    SCENES.cenote = {
        create: createCenote,
        draw: drawCenote,
        front: drawCenoteFront,
        ambient: drawCenoteAmbient,
        step: stepCenote,
        life: drawCenoteLife,
        poke: pokeCenote
    };

    // ---------- animales de distintos tamaños ----------
    // Envuelve el dibujo de una criatura para pintarla a escala c.sc (vecino más cercano, sin
    // suavizado): misma figura, otro tamaño. Si la criatura no trae c.sc se le asigna uno al azar
    // entre lo y hi la primera vez que se dibuja; kid es la probabilidad de que sea una cría (~0.6).
    // No toca la semilla. Sin lienzo auxiliar (p. ej. fuera del navegador) se dibuja a tamaño normal.
    var SZ_W = 200, SZ_H = 160, SZ_X = 100, SZ_Y = 136, szCanvas;
    function sizedCritter(fn, lo, hi, kid) {
        if (!fn || fn.sized) return fn;
        var g = function (ctx, c, P, t) {
            if (c.sc === undefined) c.sc = kid && Math.random() < kid ? 0.6 + Math.random() * 0.1 : lo + Math.random() * (hi - lo);
            var s = c.sc;
            if (Math.abs(s - 1) < 0.04) { fn(ctx, c, P, t); return; }
            if (szCanvas === undefined) {
                szCanvas = null;
                try {
                    if (typeof document !== "undefined" && document.createElement) {
                        var cv = document.createElement("canvas");
                        cv.width = SZ_W; cv.height = SZ_H;
                        if (cv.getContext && cv.getContext("2d")) szCanvas = cv;
                    }
                } catch (e) { }
            }
            if (!szCanvas) { fn(ctx, c, P, t); return; }
            var sx = szCanvas.getContext("2d"), cx = Math.round(c.x), cy = Math.round(c.y);
            sx.setTransform(1, 0, 0, 1, 0, 0);
            sx.clearRect(0, 0, SZ_W, SZ_H);
            sx.translate(SZ_X - cx, SZ_Y - cy);
            fn(sx, c, P, t);
            sx.setTransform(1, 0, 0, 1, 0, 0);
            var smooth = ctx.imageSmoothingEnabled;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(szCanvas, 0, 0, SZ_W, SZ_H, cx - Math.round(SZ_X * s), cy - Math.round(SZ_Y * s),
                Math.round(SZ_W * s), Math.round(SZ_H * s));
            ctx.imageSmoothingEnabled = smooth;
        };
        g.sized = true;
        return g;
    }

    // Tamaños variados (ver sizedCritter).
    CRITTERS.mmBurro = sizedCritter(CRITTERS.mmBurro, 0.9, 1.1, 0);
    CRITTERS.mmRoofCat = sizedCritter(CRITTERS.mmRoofCat, 0.85, 1.1, 0);
    // ---------- La Llorona: aparición nocturna del callejón ----------
    // De noche, muy de vez en cuando (más seguido en Día de Muertos), una mujer de blanco cruza flotando el
    // empedrado; se detiene a lamentarse y quien se la topa sale corriendo. Tocarla la deshace en bruma.

    function mmDrawLlorona(ctx, c, P, t) {
        if (c.a <= 0.01) return;
        var x = Math.round(c.x), d = c.dir, r, j;
        var y = Math.round(c.y) - 3 + Math.round(Math.sin(t * 1.6 + c.ph) * 1.5);
        var A = c.a * (OPT.noFlash ? 1 : 0.9 + 0.1 * Math.sin(t * 6 + c.ph));
        var dress = "#eef4ff", shade = "#b6c6e2", hair = "#121219", face = "#f2eef4";
        var wail = c.wail > 0;
        ctx.globalAlpha = 0.09 * A;
        disc(ctx, x, y - 12, 13, "#cfe0ff");
        ctx.globalAlpha = 0.22 * A;
        ell(ctx, x - d * 4, Math.round(c.y), 10, 2, "#dfe8ff");
        // Vestido largo que se deshace en jirones hacia atrás.
        ctx.globalAlpha = 0.72 * A;
        for (r = 0; r < 17; r++) {
            var hw = r < 5 ? 2 : Math.min(5, 2 + Math.floor((r - 4) / 3));
            var sway = Math.round(Math.sin(t * 2 + r * 0.45 + c.ph) * (r / 17) * 1.5) - d * Math.round(r / 6);
            rect(ctx, x - hw + sway, y - 17 + r, hw * 2 + 1, 1, r % 5 === 4 ? shade : dress);
        }
        for (j = 0; j < 4; j++) rect(ctx, x - 5 + j * 3 - d * 3 + Math.round(Math.sin(t * 3 + j)), y, 1, 1 + ((Math.floor(t * 4) + j) % 3), dress);
        // Brazos: estirados hacia adelante o tapándose la cara cuando se lamenta.
        if (wail) {
            rect(ctx, x - 2, y - 16, 1, 3, dress);
            rect(ctx, x + 2, y - 16, 1, 3, dress);
            rect(ctx, x - 1, y - 18, 3, 1, dress);
        } else {
            var reach = Math.round(Math.sin(t * 1.4 + c.ph));
            rect(ctx, d > 0 ? x + 2 : x - 6, y - 14 + reach, 5, 1, dress);
            rect(ctx, d > 0 ? x + 6 : x - 7, y - 15 + reach, 1, 1, face);
        }
        // Cabeza: velo, cabello negro muy largo que ondea y cara pálida sin ojos.
        ctx.globalAlpha = 0.85 * A;
        rect(ctx, x - 2, y - 23, 5, 2, hair);
        rect(ctx, x - 2, y - 21, 1, 7, hair);
        rect(ctx, x + 2, y - 21, 1, 7, hair);
        for (j = 0; j < 7; j++) rect(ctx, x - d * (3 + Math.round(j * 0.4)), y - 21 + j + Math.round(Math.sin(t * 2.5 + j * 0.7)), 1, 1, hair);
        if (!wail) {
            rect(ctx, x - 1, y - 21, 3, 3, face);
            rect(ctx, x - 1 + (d > 0 ? 1 : 0), y - 20, 1, 1, "#3a3a52");
            rect(ctx, x + (d > 0 ? 1 : -1), y - 20, 1, 1, "#3a3a52");
        }
        ctx.globalAlpha = 0.5 * A;
        rect(ctx, x - 3, y - 24, 7, 1, dress);
        rect(ctx, x - 3, y - 23, 1, 5, dress);
        rect(ctx, x + 3, y - 23, 1, 5, dress);
        // Lamento: ondas que se abren alrededor de la cabeza.
        if (wail) {
            var u = (t * 1.2) % 1;
            for (j = 0; j < 2; j++) {
                var rr = Math.round(4 + ((u + j * 0.5) % 1) * 12);
                ctx.globalAlpha = A * 0.5 * (1 - ((u + j * 0.5) % 1));
                rect(ctx, x - rr, y - 22, 1, 4, "#dfe8ff");
                rect(ctx, x + rr, y - 22, 1, 4, "#dfe8ff");
            }
        }
        if (c.state === "poof") {
            var k = 1 - clamp(c.pt / 1.2, 0, 1), pr = Math.round(4 + k * 14);
            ctx.globalAlpha = (1 - k) * 0.7;
            for (j = 0; j < 12; j++) {
                var an = j * 0.52 + k * 2;
                rect(ctx, x + Math.round(Math.cos(an) * pr), y - 10 + Math.round(Math.sin(an) * pr * 0.6), 2, 1, dress);
            }
        }
        ctx.globalAlpha = 1;
    }
    CRITTERS.mmLlorona = mmDrawLlorona;

    function mmStepLlorona(w, dt, hour, P) {
        var R = Math.random, i, g = w.mmLlorona;
        w.mmLloronaT -= dt;
        if (!g && P.night > 0.65 && w.mmLloronaT <= 0) {
            var muertos = season(w).muertos;
            w.mmLloronaT = muertos ? 40 + R() * 40 : 75 + R() * 90;
            if (muertos || R() < 0.7) {
                var dir = R() < 0.5 ? 1 : -1;
                g = w.mmLlorona = {
                    kind: "mmLlorona", x: dir > 0 ? -8 : w.W + 8, y: w.lanes[0] - 1, dir: dir,
                    a: 0, state: "float", wail: 0, wailT: 3 + R() * 4, pt: 0, ph: R() * 6
                };
                w.critters.push(g);
            }
        }
        if (!g) return;
        if (g.state === "poof") {
            g.pt -= dt;
            g.a = Math.max(0, g.pt / 1.2);
        } else {
            var edge = Math.min(g.x + 10, w.W + 10 - g.x);
            g.a = clamp(Math.min(g.a + dt * 0.6, edge / 20), 0, 1);
            if (P.night < 0.4) { g.state = "poof"; g.pt = 1.2; }
            if (g.wail > 0) g.wail -= dt;
            else {
                g.x += g.dir * 7 * dt;
                g.wailT -= dt;
                if (g.wailT <= 0) { g.wail = 2.2; g.wailT = 5 + R() * 6; }
            }
        }
        if ((g.state === "poof" && g.a <= 0) || g.x < -14 || g.x > w.W + 14) {
            w.critters.splice(w.critters.indexOf(g), 1);
            w.mmLlorona = null;
            return;
        }
        if (g.state === "poof" || g.a < 0.4) return;
        // Quien se la topa sale corriendo; los músicos apuran el paso hacia el otro lado.
        for (i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (Math.abs(p.x - g.x) < 26 && Math.abs(p.y - g.y) < 16) {
                p.dir = p.x < g.x ? -1 : 1;
                p.speed = Math.max(p.speed, 26);
                p.wave = 1;
            }
        }
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "mmMusician" && Math.abs(c.x - g.x) < 30) { c.dir = c.x < g.x ? -1 : 1; c.speed = Math.max(c.speed, 18); }
        }
    }

    (function () {
        var S = SCENES.callejon;
        var c0 = S.create, s0 = S.step, p0 = S.poke;
        S.create = function (W, H, seed, opts) {
            var w = c0(W, H, seed, opts);
            w.mmLlorona = null;
            w.mmLloronaT = 8 + Math.random() * 12;
            return w;
        };
        S.step = function (w, dt, hour, P) { s0(w, dt, hour, P); mmStepLlorona(w, dt, hour, P); };
        S.poke = function (w, x, y) {
            var g = w.mmLlorona;
            if (g && g.state !== "poof" && g.a > 0.3 && Math.abs(x - g.x) < 9 && y > g.y - 28 && y < g.y + 2) {
                g.state = "poof"; g.pt = 1.2;
                return "llorona";
            }
            return p0(w, x, y);
        };
    })();
})();
