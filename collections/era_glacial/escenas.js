// Era Glacial: tres escenarios en código para el motor pixel-city (Yoli).
//   manada_mamuts   Manada de Mamuts: cordillera alpina con lengua de glaciar, tundra nevada,
//                   arroyo helado, manada de mamuts lanudos con vapor al respirar, campamento
//                   prehistórico con tipis y fogata, liebres árticas y ventisca real.
//   fogata_cueva    Fogata en la Cueva: boca de cueva caliza con arco rocoso, estalactitas y
//                   carámbanos que gotean, pinturas rupestres en ocre iluminadas por una fogata
//                   viva con chispas y humo, habitantes abrigados y vista al valle helado.
//   aurora_glaciar  Aurora sobre el Glaciar: cortinas de aurora boreal en pixel art tramado
//                   recortadas sobre w.sky, reflejos sobre el lago congelado, pared de glaciar,
//                   tigre dientes de sable (Smilodon) sobre un risco, lobos árticos y peces.
//
// Se carga después de scene.js: usa sus globales (rng, hash2, ri, pick, clamp, rgb, mix, mul,
// css, lit, rect, disc, ell, sunPos, moonPos, occupancy, makeRidge, rangeCol, genSky, initLife,
// drawSmoke, drawTowedBanner, BANNER_ROPE, BANNER_W, skyDot, today, P_night, OPT, SCENES,
// CRITTERS, FLYERS). Todo vive dentro de una IIFE y lo global lleva el prefijo eg_.
// Probar: preview.html?pack=era_glacial&scene=manada_mamuts&hour=17.5&sim=30&live=1
(function () {
    "use strict";

    // ---------- ayudas comunes ----------

    function C(c, P) { return css(lit(c, P)); }

    // Línea de 1 px (Bresenham) con el fillStyle actual.
    function line(ctx, x0, y0, x1, y1) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
        for (var n = 0; n < 700; n++) {
            ctx.fillRect(x0, y0, 1, 1);
            if (x0 === x1 && y0 === y1) break;
            var e2 = 2 * e;
            if (e2 >= dy) { e += dy; x0 += sx; }
            if (e2 <= dx) { e += dx; y0 += sy; }
        }
    }

    // Triángulo relleno por líneas horizontales con el fillStyle actual.
    function tri(ctx, ax, ay, bx, by, cx, cy) {
        var y0 = Math.round(Math.min(ay, by, cy)), y1 = Math.round(Math.max(ay, by, cy));
        var E = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]];
        for (var y = y0; y <= y1; y++) {
            var lo = 1e9, hi = -1e9;
            for (var k = 0; k < 3; k++) {
                var e = E[k], ey0 = Math.round(e[1]), ey1 = Math.round(e[3]);
                if (y < Math.min(ey0, ey1) || y > Math.max(ey0, ey1)) continue;
                if (ey0 === ey1) { lo = Math.min(lo, e[0], e[2]); hi = Math.max(hi, e[0], e[2]); continue; }
                var x = e[0] + (e[2] - e[0]) * (y - ey0) / (ey1 - ey0);
                lo = Math.min(lo, x); hi = Math.max(hi, x);
            }
            if (hi >= lo) ctx.fillRect(Math.round(lo), y, Math.round(hi) - Math.round(lo) + 1, 1);
        }
    }

    function skyMin(w, x, top) {
        x = Math.round(x);
        if (x >= 0 && x < w.W && top < w.sky[x]) w.sky[x] = Math.round(top);
    }

    function near(x, y, cx, cy, rx, ry) {
        return Math.abs(x - cx) <= rx && Math.abs(y - cy) <= ry;
    }

    // Trama Bayer 4x4 para degradados nítidos en pixel art.
    var BAYER = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5]
    ];

    function dither(x, y, t) {
        return t * 16 > BAYER[y & 3][x & 3];
    }

    // Paleta base glacial.
    var SNOW_L = [242, 248, 254];
    var SNOW_M = [208, 224, 244];
    var SNOW_S = [158, 180, 214];
    var ICE_L = [166, 226, 244];
    var ICE_M = [104, 176, 214];
    var ICE_S = [62, 118, 168];
    var PINE_L = [48, 86, 78];
    var PINE_S = [26, 52, 54];
    var FUR_TOPS = ["#7d553a", "#986c4a", "#624432", "#b0865c", "#543f34", "#8a6246", "#6e503c"];
    var FUR_BOTS = ["#4a3428", "#3a2a24", "#5a4234", "#463830"];
    var FUR_PACKS = ["#9e7652", "#78543a", "#b6926a"];

    // Mundo base con todas las listas que el motor común espera.
    function baseWorld(W, H, opts, id) {
        var w = {
            W: W, H: H, opts: opts || {}, scene: id,
            noGulls: true, noBoats: true, noWater: true,
            alwaysSnow: true, minSnow: 0.88
        };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        return w;
    }

    function finishWorld(w, R) {
        genSky(w, R);
        initLife(w, R);
        w.snowCover = w.minSnow || 0.88;
        w.critters = [];
        w.egBreath = [];
        w.egSparks = [];
        w.egWind = [];
        // Reloj volador temático: búho nival cruzando el cielo glacial.
        w.flyer = FLYERS.eg_owl.make(w, R() < 0.5 ? 1 : -1, R);
        w.flyer.kind = "eg_owl";
        w.flyer.x = Math.round(w.W * (0.18 + R() * 0.45));
    }

    // ---------- elementos de paisaje glacial ----------

    // Abeto nevado en pixel art con pisos escalonados y gorros gruesos de nieve.
    function drawSnowPine(ctx, x, y, h, P, hazeK, dark) {
        x = Math.round(x); y = Math.round(y); h = Math.max(8, Math.round(h));
        var colL = lit(dark ? [34, 62, 60] : PINE_L, P);
        var colS = lit(dark ? [20, 40, 44] : PINE_S, P);
        var snL = lit(SNOW_L, P), snM = lit(SNOW_M, P);
        if (hazeK) {
            colL = mix(colL, P.haze, hazeK);
            colS = mix(colS, P.haze, hazeK);
            snL = mix(snL, P.haze, hazeK);
            snM = mix(snM, P.haze, hazeK);
        }
        var cL = css(colL), cS = css(colS), cSnL = css(snL), cSnM = css(snM);
        var trunkH = Math.max(2, Math.round(h * 0.12));
        var fol = h - trunkH, top = y - h;
        rect(ctx, x - 1, y - trunkH - 1, 3, trunkH + 1, C([74, 52, 40], P));
        var ts = Math.max(4, Math.round(h / 5.5));
        for (var r = 0; r < fol; r++) {
            var tierR = r % ts;
            var hw = Math.floor(tierR * 0.72 + r * 0.22) + (r > 0 ? 1 : 0);
            rect(ctx, x - hw, top + r, hw + 1, 1, cL);
            rect(ctx, x + 1, top + r, hw, 1, cS);
            // Gorro de nieve en la mitad alta de cada piso.
            var snRows = Math.max(1, Math.floor(ts * 0.48));
            if (tierR < snRows) {
                var shw = Math.max(0, Math.floor(hw * 0.85));
                rect(ctx, x - shw, top + r, shw + 1, 1, cSnL);
                if (shw > 0) rect(ctx, x + 1, top + r, Math.max(1, Math.floor(shw * 0.7)), 1, cSnM);
            }
        }
    }

    // Cordilleras alpinas heladas con facetas por posición del sol, línea de nieve y glaciar opcional.
    function drawGlacialRanges(ctx, w, P) {
        var W = w.W, baseY = w.yBase, x, y, d;
        var sun = sunPos(w, P.hour);
        var side = sun ? clamp((W / 2 - sun.x) / (W * 0.32), -1, 1) * (1 - P.rain * 0.7) : -0.35;
        var snowL = lit(SNOW_L, P), snowM = lit(SNOW_M, P), snowS = lit(SNOW_S, P);
        var bases = [[120, 134, 166], [84, 102, 134], [60, 82, 104]];
        for (d = 0; d < w.ranges.length; d++) {
            var top = w.ranges[d], b = rangeCol(bases[d], P, d);
            var lightC = mix(b, [255, 244, 224], 0.18), darkC = mul(b, 0.76);
            var snL = mix(snowL, P.haze, [0.22, 0.14, 0.08][d]);
            var snS = mix(snowS, P.haze, [0.28, 0.18, 0.10][d]);
            var snM = mix(snowM, P.haze, [0.24, 0.16, 0.08][d]);
            var slBase = d === 0 ? w.snowLine : (w.snowLine + Math.round((baseY - w.snowLine) * 0.32));
            for (x = 0; x < W; x++) {
                var t0 = top[x];
                if (t0 >= baseY) continue;
                var amt = d === 2 ? 0 : top.face[x] * side;
                var rockCol = amt > 0.2 ? lightC : (amt < -0.2 ? darkC : b);
                if (d === 2) {
                    // Loma nevada baja.
                    rect(ctx, x, t0, 1, baseY - t0, css(amt < -0.15 ? snS : snM));
                } else {
                    rect(ctx, x, t0, 1, baseY - t0, css(rockCol));
                    var sl = slBase + Math.round(5 * Math.sin(x * 0.09 + d * 2.1) + 3 * Math.sin(x * 0.23) + (hash2(x, 7 + d) - 0.5) * 4);
                    if (t0 < sl) {
                        var sh = Math.min(baseY, sl) - t0;
                        rect(ctx, x, t0, 1, sh, css(amt < -0.18 ? snS : (amt > 0.18 ? snL : snM)));
                        // Orilla irregular tramada de nieve sobre la roca.
                        if (sl < baseY - 2 && hash2(x, 19 + d) < 0.55) {
                            rect(ctx, x, sl, 1, 2 + Math.floor(hash2(x, 23) * 3), css(amt < -0.18 ? snS : snM));
                        }
                    }
                    // Aristas y canaletas de roca.
                    if (hash2(x, 11 + d) < 0.22) {
                        var ry = Math.max(t0 + 2, sl - 3) + Math.floor(hash2(x, 13) * 10);
                        if (ry < baseY - 2) rect(ctx, x, ry, 1, 2, css(mul(rockCol, 0.82)));
                    }
                }
            }
            // Lengua de glaciar serpenteando por la cordillera principal (si la escena la tiene).
            if (d === 0 && w.glacier) drawGlacierTongue(ctx, w, P);
            // Pinos lejanos sobre la loma baja.
            if (d === w.ranges.length - 1 && w.ridgePines) {
                var pc = css(mix(lit([56, 86, 102], P), P.haze, 0.22));
                var ps = css(mix(snowL, P.haze, 0.18));
                for (var i = 0; i < w.ridgePines.length; i++) {
                    var rp = w.ridgePines[i], rpx = clamp(rp.x, 0, W - 1), ry2 = top[rpx];
                    for (var r = 0; r < rp.h; r++) {
                        var hw = Math.floor(r * 0.36);
                        rect(ctx, rp.x - hw, ry2 - rp.h + r, hw * 2 + 1, 1, r % 3 === 0 ? ps : pc);
                    }
                }
            }
            // Neblina separando las cordilleras.
            if (P.fog > 0.02) {
                var fh = Math.round(baseY * 0.45), fa = [0.48, 0.36, 0.24][d] * P.fog;
                ctx.fillStyle = css(P.fogc);
                for (var fy = 0; fy < fh; fy += 2) {
                    var u = 1 - fy / fh;
                    ctx.globalAlpha = fa * u * u;
                    ctx.fillRect(0, baseY - fy - 2, W, 2);
                }
                ctx.globalAlpha = 1;
            }
        }
    }

    // Lengua de glaciar con bandas curvas (ojivas) y grietas azul profundo.
    function drawGlacierTongue(ctx, w, P) {
        var g = w.glacier;
        var iL = css(mix(lit(ICE_L, P), P.haze, 0.12));
        var iM = css(mix(lit(ICE_M, P), P.haze, 0.12));
        var iS = css(mix(lit(ICE_S, P), P.haze, 0.12));
        var cr = css(mix(lit([44, 88, 138], P), P.haze, 0.12));
        var sn = css(mix(lit(SNOW_L, P), P.haze, 0.14));
        var h = Math.max(10, g.y1 - g.y0);
        for (var y = g.y0; y < g.y1; y++) {
            var t = (y - g.y0) / h;
            var hw = Math.round(3 + g.maxW * Math.pow(t, 0.8) + Math.sin(y * 0.35) * 1.5);
            var cx = Math.round(g.x + Math.sin(t * 3.1 + 0.4) * g.sway * t);
            for (var x = cx - hw; x <= cx + hw; x++) {
                if (x < 0 || x >= w.W) continue;
                var u = (x - cx) / Math.max(1, hw);
                var arc = y - 6 * (1 - u * u) * t;
                var og = ((arc / 6) % 1 + 1) % 1;
                var col = u < -0.15 ? iL : (u > 0.35 ? iS : iM);
                if (og < 0.22) col = u < 0 ? iM : iS;
                if (og < 0.09 && Math.abs(u) < 0.75 && hash2(x, y) > 0.35) col = cr;
                if (t < 0.3 && hash2(x, y * 2) > 0.45 - t) col = sn;
                ctx.fillStyle = col;
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }

    // ---------- fogata prehistórica ----------

    // Base fija de la fogata (círculo de piedras y leños cruzados).
    function drawFireBase(ctx, cx, cy, s, P) {
        cx = Math.round(cx); cy = Math.round(cy);
        var stL = C([158, 146, 134], P), stM = C([112, 100, 92], P), stD = C([76, 66, 62], P);
        var logL = C([98, 66, 44], P), logD = C([68, 44, 32], P);
        var r = Math.max(4, Math.round(9 * s));
        // Leños cruzados.
        rect(ctx, cx - Math.round(7 * s), cy - Math.round(2 * s), Math.round(14 * s), Math.max(2, Math.round(2 * s)), logL);
        rect(ctx, cx - Math.round(5 * s), cy - Math.round(3 * s), Math.round(10 * s), Math.max(1, Math.round(2 * s)), logD);
        // Piedras alrededor.
        for (var i = 0; i < 7; i++) {
            var a = Math.PI * (i / 6);
            var px = Math.round(cx + Math.cos(a) * r);
            var py = Math.round(cy + Math.sin(a) * Math.max(2, Math.round(2.5 * s)));
            var sw = Math.max(2, Math.round(3 * s)), sh = Math.max(2, Math.round(2 * s));
            rect(ctx, px - Math.floor(sw / 2), py - Math.floor(sh / 2), sw, sh, stM);
            rect(ctx, px - Math.floor(sw / 2), py - Math.floor(sh / 2), Math.max(1, sw - 1), 1, stL);
            rect(ctx, px - Math.floor(sw / 2), py + Math.floor(sh / 2), sw, 1, stD);
        }
    }

    // Llamas vivas, brasas y halo cálido (respeta OPT.noFlash y boost de atizado).
    function drawFireAnim(ctx, cx, cy, s, P, t, boost) {
        cx = Math.round(cx); cy = Math.round(cy);
        var b = boost || 0;
        var rate = OPT.noFlash ? 1.2 : 6;
        var tick = Math.floor(t * rate);
        var sway = OPT.noFlash ? Math.sin(t * 1.1) * 0.6 : Math.sin(t * 4.5) * 1.1;
        var kNight = 0.45 + 0.55 * P.night;
        var glowK = (1 + b * 0.45) * kNight;

        // Halo cálido sobre el suelo y aire.
        ctx.globalAlpha = clamp(0.14 * glowK, 0, 0.34);
        ell(ctx, cx, cy + 1, Math.round(24 * s * (1 + b * 0.25)), Math.round(7 * s), "#ff963c");
        ctx.globalAlpha = clamp(0.18 * glowK, 0, 0.36);
        disc(ctx, cx, cy - Math.round(5 * s), Math.round(14 * s * (1 + b * 0.2)), "#ffb454");
        ctx.globalAlpha = 1;

        // Brasas en la base.
        var bw = Math.max(3, Math.round(5 * s));
        for (var bx = -bw; bx <= bw; bx += 2) {
            var hot = hash2(bx + 17, tick) < 0.6;
            rect(ctx, cx + bx, cy - 1, 2, 1, hot ? "#ff7a28" : "#cc441c");
        }

        // Lenguas de fuego por columnas.
        var half = Math.max(2, Math.round(4.5 * s));
        var maxH = Math.round((8 + b * 4.5) * s);
        for (var k = -half; k <= half; k++) {
            var u = 1 - Math.abs(k) / (half + 1);
            var jit = OPT.noFlash ? (0.8 + 0.2 * Math.sin(t * 2 + k)) : (0.65 + 0.55 * hash2(k + 31, tick));
            var fh = Math.max(1, Math.round(maxH * u * jit));
            var sx = cx + k + (fh > 5 * s ? Math.round(sway * (fh / maxH)) : 0);
            rect(ctx, sx, cy - 1 - fh, 1, fh, "#f46824");
            var mh = Math.max(1, Math.round(fh * 0.68));
            rect(ctx, cx + k, cy - 1 - mh, 1, mh, "#ffba3c");
            if (Math.abs(k) <= Math.max(1, Math.floor(half * 0.45))) {
                var ch = Math.max(1, Math.round(fh * 0.38));
                rect(ctx, cx + k, cy - 1 - ch, 1, ch, "#fff3b8");
            }
            if (!OPT.noFlash && hash2(k + 5, tick + 7) < 0.35 && fh > 3) {
                rect(ctx, sx, cy - 2 - fh, 1, 1, "#ff4c1e");
            }
        }
    }

    // ---------- fauna de la era glacial ----------

    // Mamut lanudo en pixel art (m.s = escala ~0.6..1.15; base en (m.x, m.y)).
    function drawMammoth(ctx, m, P, t) {
        var x = Math.round(m.x), y = Math.round(m.y), d = m.dir, s = m.s || 1;
        var light = C([152, 104, 68], P), med = C([112, 74, 50], P);
        var shade = C([78, 50, 38], P), dark = C([48, 32, 30], P);
        var ivoryL = C([244, 234, 206], P), ivoryS = C([194, 178, 148], P);
        var snow = C(SNOW_L, P), snowS = C(SNOW_M, P), nail = C([192, 178, 152], P);

        var ph = Math.floor(m.dist / (2.8 * s)) % 4;
        var stepA = m.trumpet > 0 ? 0 : [1, 0, -1, 0][ph] * Math.max(1, Math.round(1.6 * s));
        var stepB = -stepA;
        var bob = m.trumpet > 0 ? 0 : (ph % 2 ? -1 : 0);

        function px(ox) { return x + Math.round(ox * s * d); }
        function py(oy) { return y + Math.round(oy * s) + bob; }
        function box(ox, oy, ww, hh, col) {
            var x0 = px(ox), x1 = px(ox + ww), y0 = py(oy), y1 = py(oy + hh);
            var rx = Math.min(x0, x1), rw = Math.max(1, Math.abs(x1 - x0));
            var rh = Math.max(1, Math.abs(y1 - y0));
            rect(ctx, rx, Math.min(y0, y1), rw, rh, col);
        }

        // Sombra suave en la nieve bajo el mamut.
        ctx.globalAlpha = 0.38;
        ell(ctx, x, y + 1, Math.round(11 * s), Math.max(1, Math.round(1.6 * s)), C(SNOW_S, P));
        ctx.globalAlpha = 1;

        // Patas traseras lejanas (en sombra).
        box(-7 + stepB * 0.5, -8, 3.2, 8, dark);
        box(3 + stepA * 0.5, -8, 3.2, 8, dark);

        // Colita lanuda.
        ctx.fillStyle = shade;
        line(ctx, px(-11.5), py(-12), px(-13.5), py(-8.5));

        // Cuerpo principal abombado con joroba alta en los hombros.
        ell(ctx, px(-2), py(-13), Math.round(9.5 * s), Math.round(6 * s), med);
        // Joroba del lomo y parte alta iluminada.
        ell(ctx, px(2.5), py(-16), Math.round(6 * s), Math.round(4.5 * s), med);
        ell(ctx, px(-1), py(-15.5), Math.round(7.5 * s), Math.round(3 * s), light);
        ell(ctx, px(3), py(-17.5), Math.round(4.5 * s), Math.round(2.5 * s), light);
        // Sombra ventral y mechones largos colgando.
        box(-10, -10, 17, 2.5, shade);
        for (var fx = -9; fx <= 6; fx += 2.5) {
            var flen = ((Math.round(fx + 10) % 2) ? 3.2 : 2.1);
            box(fx, -8.5, 1.4, flen, fx < -2 ? dark : shade);
        }

        // Cabeza en domo.
        ell(ctx, px(8.5), py(-18.5), Math.round(4.2 * s), Math.round(4.2 * s), med);
        ell(ctx, px(8), py(-20.2), Math.round(3 * s), Math.round(2.2 * s), light);
        // Oreja pequeña.
        box(5.5, -18, 1.8, 3, dark);

        // Patas cercanas (gruesas, peludas y con uñas claras).
        box(-9.5 + stepA * 0.55, -9, 3.8, 9, med);
        box(-9.5 + stepA * 0.55, -9, 1.3, 8, shade);
        box(1.5 + stepB * 0.55, -9, 3.8, 9, med);
        box(1.5 + stepB * 0.55, -9, 1.3, 8, shade);
        rect(ctx, px(-8.5 + stepA * 0.55), y - 1, Math.max(1, Math.round(1.4 * s)), 1, nail);
        rect(ctx, px(2.5 + stepB * 0.55), y - 1, Math.max(1, Math.round(1.4 * s)), 1, nail);

        // Polvo de nieve sobre la joroba y la cabeza.
        rect(ctx, Math.min(px(-5), px(4)), py(-19.5), Math.max(2, Math.round(8.5 * s)), Math.max(1, Math.round(1.1 * s)), snow);
        rect(ctx, Math.min(px(6), px(10)), py(-22.2), Math.max(2, Math.round(3.8 * s)), 1, snowS);

        // Trompa: colgando con vaivén o alzada trompeteando al tocarlo.
        var lift = m.trumpet > 0 ? Math.sin(clamp(m.trumpet / 1.6, 0, 1) * Math.PI) : 0;
        var sway = Math.sin(t * 2.2 + m.ph) * 1.1;
        var tx0 = px(11.5), ty0 = py(-15.5);
        var tx1 = px(13.5 + lift * 2.5), ty1 = py(-10 - lift * 7.5);
        var tx2 = px(14.2 + sway * 0.5 + lift * 4.5), ty2 = py(-4 - lift * 15);
        ctx.fillStyle = shade;
        line(ctx, tx0, ty0, tx1, ty1);
        line(ctx, tx1, ty1, tx2, ty2);
        ctx.fillStyle = med;
        line(ctx, tx0 - d, ty0, tx1 - d, ty1);
        line(ctx, tx1 - d, ty1, tx2 - d, ty2);
        if (s >= 0.85) {
            line(ctx, tx0, ty0 - 1, tx1, ty1 - 1);
        }

        // Ojo oscuro con destello.
        rect(ctx, px(9.8), py(-17.8), 1, 1, "#181418");
        if (s >= 0.8) rect(ctx, px(9.5), py(-18.6), 1, 1, C([212, 198, 174], P));

        // Colmillo curvo de marfil (más corto en las crías).
        var tk = s < 0.7 ? 0.55 : 1;
        var k0x = px(11), k0y = py(-14.5);
        var k1x = px(14.5 + 2.5 * tk), k1y = py(-11.5);
        var k2x = px(17.5 + 3.5 * tk), k2y = py(-12 - 1.5 * tk);
        var k3x = px(19.5 + 4 * tk), k3y = py(-15.2 - 1.5 * tk);
        ctx.fillStyle = ivoryS;
        line(ctx, k0x, k0y + 1, k1x, k1y + 1);
        line(ctx, k1x, k1y + 1, k2x, k2y + 1);
        ctx.fillStyle = ivoryL;
        line(ctx, k0x, k0y, k1x, k1y);
        line(ctx, k1x, k1y, k2x, k2y);
        line(ctx, k2x, k2y, k3x, k3y);
        if (s >= 0.85) {
            line(ctx, k0x, k0y - 1, k1x, k1y - 1);
            line(ctx, k1x, k1y - 1, k2x, k2y - 1);
        }
    }

    // Tigre dientes de sable (Smilodon) sobre su risco o en guardia.
    function drawSmilodon(ctx, s, P, t) {
        var x = Math.round(s.x), y = Math.round(s.y), d = s.dir || 1, sc = s.s || 1;
        var luz = C([216, 170, 110], P), med = C([174, 126, 78], P);
        var som = C([116, 80, 52], P), pan = C([232, 206, 162], P);
        var fang = C([246, 242, 232], P);
        var roar = s.roar > 0 ? Math.sin(clamp(s.roar / 2, 0, 1) * Math.PI) : 0;
        var breath = Math.round(Math.sin(t * 2.1) * 0.45);
        var tailWag = Math.round(Math.sin(t * 3.2) * 1.4);

        function px(ox) { return x + Math.round(ox * sc * d); }
        function py(oy) { return y + Math.round(oy * sc); }
        function box(ox, oy, ww, hh, col) {
            var x0 = px(ox), x1 = px(ox + ww), y0 = py(oy), y1 = py(oy + hh);
            rect(ctx, Math.min(x0, x1), Math.min(y0, y1), Math.max(1, Math.abs(x1 - x0)), Math.max(1, Math.abs(y1 - y0)), col);
        }

        // Sombra bajo las patas.
        ctx.globalAlpha = 0.35;
        ell(ctx, x, y + 1, Math.round(9 * sc), 1, C(SNOW_S, P));
        ctx.globalAlpha = 1;

        // Patas lejanas en sombra.
        box(-8, -6, 2, 6, som);
        box(3.5, -6, 2, 6, som);

        // Cola corta felina.
        ctx.fillStyle = som;
        line(ctx, px(-9), py(-8), px(-11.5), py(-6.5 + tailWag * 0.5));
        line(ctx, px(-11.5), py(-6.5 + tailWag * 0.5), px(-12), py(-4.5 + tailWag * 0.6));

        // Cuerpo musculoso.
        ell(ctx, px(-1), py(-8.2 + breath * 0.3), Math.round(8.2 * sc), Math.round(3.1 * sc), med);
        // Pecho robusto y lomo iluminado.
        ell(ctx, px(4.5), py(-9.2 + breath * 0.3), Math.round(4.2 * sc), Math.round(3.2 * sc), med);
        box(-7, -11.2 + breath * 0.3, 12, 1.4, luz);
        box(-5.5, -6.2, 10, 1.3, pan);
        // Manchas sutiles en el flanco.
        rect(ctx, px(-5), py(-8.5), 1, 1, som);
        rect(ctx, px(-2), py(-8), 1, 1, som);
        rect(ctx, px(1), py(-9), 1, 1, som);

        // Patas cercanas robustas.
        box(-6.8, -6.5, 2.3, 6.5, med);
        box(5.2, -7, 2.3, 7, med);
        rect(ctx, px(-6.5), y - 1, Math.max(1, Math.round(2 * sc)), 1, pan);
        rect(ctx, px(5.5), y - 1, Math.max(1, Math.round(2 * sc)), 1, pan);

        // Cabeza (se eleva al rugir).
        var hy = -12.5 - roar * 2.2;
        ell(ctx, px(8.8), py(hy), Math.round(3.5 * sc), Math.round(2.6 * sc), med);
        box(6.5, hy - 2.3, 4.5, 1.2, luz);
        // Oreja.
        rect(ctx, px(7.2), py(hy - 3.6), Math.max(1, Math.round(1.6 * sc)), Math.max(1, Math.round(1.6 * sc)), som);
        // Hocico y mandíbula (abierta si ruge).
        box(11, hy - 0.8, 2.6, 1.8, med);
        if (roar > 0.25) {
            box(10.5, hy + 1.2, 2.4, 1.4, C([170, 62, 62], P));
            box(10.2, hy + 2.4, 2.6, 1.0, som);
        } else {
            box(10.8, hy + 0.7, 2.2, 1.1, pan);
        }
        // Colmillos de sable blancos curvos.
        ctx.fillStyle = fang;
        line(ctx, px(12.2), py(hy + 0.8), px(12.4), py(hy + 3.8 + roar * 0.6));
        if (sc >= 1) line(ctx, px(11.3), py(hy + 0.9), px(11.4), py(hy + 3.2 + roar * 0.5));

        // Ojo felino (brilla dorado de noche).
        var ex = px(10.2), ey = py(hy - 0.8);
        if (P.night > 0.35 || roar > 0.2) {
            ctx.globalAlpha = 0.32 * Math.max(P.night, roar * 0.8);
            disc(ctx, ex, ey, 2, "#ffd866");
            ctx.globalAlpha = 1;
            rect(ctx, ex, ey, 1, 1, "#ffe880");
        } else {
            rect(ctx, ex, ey, 1, 1, "#2a2018");
        }
    }

    // Lobo ártico (CRITTERS.eg_wolf): camina, trota o aúlla a la luna/aurora.
    function drawArcticWolf(ctx, c, P, t) {
        var x = Math.round(c.x), y = Math.round(c.y), d = c.dir || 1;
        var furL = C([234, 238, 244], P), furM = C([186, 196, 212], P), furS = C([128, 140, 162], P);
        var dark = C([42, 46, 58], P);
        var howl = c.state === "howl";
        var f = howl ? 0 : Math.floor(c.dist / 3) % 2;

        function r(ox, oy, ww, hh, col) {
            var x0 = d > 0 ? x + ox : x - ox - ww;
            rect(ctx, x0, y + oy, ww, hh, col);
        }

        // Sombra.
        ctx.globalAlpha = 0.28;
        rect(ctx, x - 5, y, 10, 1, C(SNOW_S, P));
        ctx.globalAlpha = 1;

        // Cola peluda.
        r(-7, howl ? -4 : -5, 3, 2, furM);
        r(-8, howl ? -3 : -4, 2, 1, furS);
        // Cuerpo.
        r(-4, -6, 8, 3, furL);
        r(-4, -4, 7, 1, furM);
        // Patas.
        if (howl) {
            r(-4, -3, 2, 3, furM);
            r(2, -3, 2, 3, furL);
        } else {
            r(-4 + (f ? 0 : 1), -3, 1, 3, furS);
            r(-2 - (f ? 0 : 1), -3, 1, 3, furM);
            r(1 + (f ? 1 : 0), -3, 1, 3, furS);
            r(3 - (f ? 1 : 0), -3, 1, 3, furL);
        }
        // Cuello y cabeza.
        if (howl) {
            r(3, -9, 2, 4, furL);
            r(4, -11, 2, 2, furL);
            r(5, -12, 1, 1, dark);
            r(3, -10, 1, 1, furS);
        } else {
            r(3, -8, 3, 3, furL);
            r(6, -7, 2, 2, furM);
            r(7, -7, 1, 1, dark);
            r(3, -9, 1, 1, furS);
            rect(ctx, d > 0 ? x + 5 : x - 6, y - 7, 1, 1, P.night > 0.5 ? "#ffe078" : dark);
        }
    }

    // Liebre ártica blanca que salta por la nieve (CRITTERS.eg_hare).
    function drawSnowHare(ctx, c, P) {
        var x = Math.round(c.x), y = Math.round(c.y - (c.hop || 0)), d = c.dir || 1;
        var wh = C([244, 246, 250], P), sh = C([194, 206, 224], P), tip = C([52, 54, 66], P);
        function r(ox, oy, ww, hh, col) {
            rect(ctx, d > 0 ? x + ox : x - ox - ww, y + oy, ww, hh, col);
        }
        r(-2, -3, 4, 3, wh);
        r(-2, -1, 4, 1, sh);
        r(-3, -2, 1, 1, wh);       // colita
        r(1, -4, 2, 2, wh);        // cabeza
        r(1, -6, 1, 2, wh);        // oreja
        r(1, -6, 1, 1, tip);       // punta negra de la oreja
        r(2, -4, 1, 1, tip);       // ojo
    }

    // Habitante prehistórico sentado calentándose junto a la fogata (CRITTERS.eg_sitter).
    function drawCaveSitter(ctx, c, P, t) {
        var x = Math.round(c.x), y = Math.round(c.y), d = c.dir || 1;
        var fur = C(c.fur, P), furD = css(mul(lit(c.fur, P), 0.72));
        var skin = C(c.skin, P), hair = C(c.hair, P);
        var warm = P.night > 0.25 ? "#ffae54" : C(mix(c.fur, [255, 196, 120], 0.35), P);
        var sway = Math.sin(t * 1.4 + c.ph) > 0.6 ? 1 : 0;
        var reach = c.poke > 0 ? 1 : 0;

        function r(ox, oy, ww, hh, col) {
            rect(ctx, d > 0 ? x + ox : x - ox - ww, y + oy, ww, hh, col);
        }
        // Sombra y tronco/piedra donde se sienta.
        r(-3, -2, 6, 2, C([82, 62, 48], P));
        // Piernas dobladas y cuerpo abrigado con pieles.
        r(-2, -6, 4, 4, fur);
        r(-2, -6, 1, 4, furD);
        r(1, -3, 3, 2, furD);
        // Reflejo cálido de la fogata en el frente de la túnica.
        r(1, -6, 1, 3, warm);
        // Cabeza y cabello/capucha.
        r(-1, -9, 3, 3, hair);
        r(0, -8, 2, 2, skin);
        // Brazo extendido hacia el fuego (se mueve al atizar o al tocarlo).
        r(2, -5 - reach, 2 + reach, 1, fur);
        r(4 + reach, -5 - reach - sway, 1, 1, skin);
        if (reach) {
            // Ramita para atizar las brasas.
            ctx.fillStyle = C([92, 62, 40], P);
            line(ctx, d > 0 ? x + 5 : x - 5, y - 6, d > 0 ? x + 9 : x - 9, y - 2);
        }
    }

    CRITTERS.eg_mammoth = drawMammoth;
    CRITTERS.eg_wolf = drawArcticWolf;
    CRITTERS.eg_hare = drawSnowHare;
    CRITTERS.eg_sitter = drawCaveSitter;

    // ---------- reloj volador glacial: búho nival con cartel de la hora ----------

    var OWL_UP = [
        "..kk...........",
        ".kwwk..........",
        "..wwww....www..",
        "...wwwwwwwwwwk.",
        "....sswwwwwk...",
        ".....sss......."
    ];
    var OWL_DN = [
        "...............",
        "..........www..",
        "....wwwwwwwwwwk",
        "...kwwwwwsswk..",
        "..kwwk.........",
        ".kk............"
    ];
    var OWL_PAL = { w: [242, 246, 252], s: [192, 204, 220], k: [76, 82, 98] };

    FLYERS.eg_owl = {
        ok: function () { return false; },
        make: function (w, d, R) {
            return {
                x: d > 0 ? -18 : w.W + 18,
                y: 12 + R() * Math.max(8, w.base * 0.2),
                dir: d, speed: 9 + R() * 2.5,
                m: 22 + BANNER_ROPE + BANNER_W,
                ph: R() * 6
            };
        },
        step: function (f, w, dt) {
            f.x += f.dir * f.speed * dt;
            return f.dir > 0 ? f.x > w.W + f.m : f.x < -f.m;
        },
        draw: function (ctx, f, P, t, w) {
            var d = f.dir, x = Math.round(f.x), y = Math.round(f.y + Math.sin(t * 1.4 + f.ph) * 1.5);
            var tail = x - d * 6;
            drawTowedBanner(ctx, w, tail, y + 3, d, P, t);
            var rows = Math.floor(t * 4 + f.ph) % 2 ? OWL_UP : OWL_DN;
            var flip = d < 0;
            for (var r = 0; r < rows.length; r++) {
                var row = rows[r];
                for (var k = 0; k < row.length; k++) {
                    var ch = row[flip ? row.length - 1 - k : k];
                    if (ch === ".") continue;
                    rect(ctx, x - 7 + k, y - 3 + r, 1, 1, C(OWL_PAL[ch], P));
                }
            }
            // Ojo dorado del búho.
            rect(ctx, d > 0 ? x + 5 : x - 5, y - 1, 1, 1, "#ffd860");
        }
    };

    // ---------- tribu prehistórica y partículas de aliento/chispas ----------

    function egTribe(w) {
        var R = Math.random;
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (p.eg) continue;
            p.eg = 1;
            if (p.bike || p.skate) { p.bike = p.skate = false; p.box = null; p.speed = 6 + R() * 4; }
            if (p.jog) { p.jog = false; p.speed = 7 + R() * 3.5; }
            if (p.phone) p.speed /= 0.75;
            p.phone = false; p.balloon = null; p.umbrella = null; p.torch = false;
            p.hat = false; p.scarf = null; p.skirt = false; p.bag = false; p.dog = null;
            p.top = rgb(pick(R, FUR_TOPS));
            p.bottom = rgb(pick(R, FUR_BOTS));
            p.style = R() < 0.7 ? 2 : 1; // capucha de piel o cabello largo
            p.pack = !p.kid && R() < 0.45 ? rgb(pick(R, FUR_PACKS)) : null;
            p.egSpear = !p.kid && R() < 0.55;
            p.egTorch = !p.kid && R() < 0.55;
            p.cP = null;
        }
    }

    // Dibuja lanzas de sílex y antorchas de fuego en las manos de los caminantes prehistóricos.
    function drawTribeGear(ctx, w, P, t) {
        var night = P.night > 0.35;
        var wood = C([92, 62, 42], P), flint = C([202, 208, 218], P);
        var tick = Math.floor(t * (OPT.noFlash ? 1.5 : 6));
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (!p.eg || p.kid) continue;
            var X = Math.round(p.x), Y = Math.round(p.y) - 12, d = p.dir;
            var bob = Math.floor(p.dist / 3) % 2;
            if (night && p.egTorch && p.wave <= 0) {
                var tx = X + d * 4, ty = Y + 4 + bob;
                rect(ctx, tx, ty, 1, 4, wood);
                ctx.globalAlpha = 0.16 * P.night;
                disc(ctx, tx, ty - 1, 6, "#ffaa48");
                ell(ctx, tx, Math.round(p.y), 7, 1, "#ffc870");
                ctx.globalAlpha = 1;
                var fh = OPT.noFlash ? 2 : (1 + (hash2(p.seed, tick) < 0.5 ? 2 : 1));
                rect(ctx, tx, ty - fh, 1, fh, "#ff8828");
                rect(ctx, tx, ty - 1, 1, 1, "#ffe890");
            } else if (p.egSpear && p.wave <= 0) {
                var sx = X + d * 3;
                rect(ctx, sx, Y - 2 + bob, 1, 12, wood);
                rect(ctx, sx, Y - 4 + bob, 1, 2, flint);
            }
        }
    }

    function addBreath(w, x, y, dir, big) {
        if (w.egBreath.length > 48) return;
        w.egBreath.push({
            x: x, y: y, vx: dir * (3.5 + Math.random() * 2.5), vy: -(2.5 + Math.random() * 2.5),
            age: 0, max: big ? 1.5 : 1.1, r: big ? 2.2 : 1.3
        });
    }

    function addSparks(w, x, y, n, big) {
        var R = Math.random;
        for (var i = 0; i < n; i++) {
            if (w.egSparks.length > 60) break;
            w.egSparks.push({
                x: x + (R() - 0.5) * (big ? 8 : 5),
                y: y - R() * 4,
                vx: (R() - 0.5) * (big ? 12 : 7),
                vy: -(10 + R() * (big ? 18 : 11)),
                age: 0, max: 1.0 + R() * 1.4,
                hot: R() < 0.45
            });
        }
    }

    function stepParticles(w, dt) {
        var i;
        for (i = w.egBreath.length - 1; i >= 0; i--) {
            var b = w.egBreath[i];
            b.age += dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.vx *= Math.pow(0.4, dt);
            if (b.age >= b.max) w.egBreath.splice(i, 1);
        }
        for (i = w.egSparks.length - 1; i >= 0; i--) {
            var s = w.egSparks[i];
            s.age += dt;
            s.x += (s.vx + Math.sin(s.age * 5 + i) * 3) * dt;
            s.y += s.vy * dt;
            s.vy *= Math.pow(0.7, dt);
            if (s.age >= s.max) w.egSparks.splice(i, 1);
        }
    }

    function drawParticles(ctx, w, P) {
        var i, brCol = C([236, 244, 254], P);
        for (i = 0; i < w.egBreath.length; i++) {
            var b = w.egBreath[i], u = b.age / b.max;
            ctx.globalAlpha = clamp((1 - u) * 0.52, 0, 0.55);
            disc(ctx, b.x, b.y, b.r + u * 1.6, brCol);
        }
        for (i = 0; i < w.egSparks.length; i++) {
            var s = w.egSparks[i], u2 = s.age / s.max;
            ctx.globalAlpha = clamp(1 - u2, 0, 1);
            rect(ctx, s.x, s.y, 1, 1, s.hot ? "#fff0a4" : "#ff9634");
        }
        ctx.globalAlpha = 1;
    }

    // Paso común de la era glacial: quita anacronismos modernos y viste a la tribu.
    function egCommonStep(w, dt) {
        var f = w.flyer;
        if (f && f.kind !== "eg_owl") {
            if (f.cow) f.cow.lift = 0;
            w.flyer = FLYERS.eg_owl.make(w, f.dir || 1, Math.random);
            w.flyer.kind = "eg_owl";
        }
        w.jets = null;
        w.planes.length = 0;
        w.sats.length = 0;
        w.odd.length = 0;
        egTribe(w);
        stepParticles(w, dt);
    }

    // =========================================================================
    // 1. MANADA DE MAMUTS (manada_mamuts)
    // =========================================================================

    function createMamuts(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y;
        var w = baseWorld(W, H, opts, "manada_mamuts");
        w.crowd = 4;
        w.hero = Math.round(W * 0.50);
        w.yBase = Math.round(H * 0.64);
        w.yW = w.yBase;
        w.base = w.yBase;
        w.axis = w.yBase;
        w.yP = Math.round(H * 0.72);
        w.ground = w.yP;

        // Cordillera alpina + loma nevada lejana.
        w.ranges = [
            makeRidge(R, W, w.yBase, H * 0.44, H * 0.24, Math.max(3, Math.round(W / 120) + 1), 0.78, 2.6),
            makeRidge(R, W, w.yBase, H * 0.24, H * 0.11, Math.max(3, Math.round(W / 95) + 1), 0.45, 1.6),
            makeRidge(R, W, w.yBase + 4, H * 0.09, H * 0.03, Math.max(3, Math.round(W / 80) + 1), 0.24, 1.0)
        ];
        var hi = w.yBase;
        for (x = 0; x < W; x++) hi = Math.min(hi, w.ranges[0][x]);
        w.snowLine = Math.round(hi + (w.yBase - hi) * 0.46);

        // Lengua de glaciar bajando del pico justo detrás de w.hero.
        var glX = Math.round(W * 0.48);
        var glTop = Math.min(w.yBase - 24, w.ranges[0][clamp(glX, 0, W - 1)] + Math.round(H * 0.08));
        w.glacier = { x: glX, y0: glTop, y1: w.yBase + 2, maxW: Math.round(Math.max(12, Math.min(W * 0.055, 28))), sway: Math.round(W * 0.024) };

        w.ridgePines = [];
        for (x = ri(R, 2, 10); x < W - 2; x += ri(R, 7, 15)) w.ridgePines.push({ x: x, h: ri(R, 7, 14) });

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x], w.ranges[2][x]));
        for (i = 0; i < w.ridgePines.length; i++) {
            var rp = w.ridgePines[i], ry = w.ranges[2][clamp(rp.x, 0, W - 1)];
            for (var k = -2; k <= 2; k++) skyMin(w, rp.x + k, ry - rp.h + Math.abs(k) * 2);
        }

        // Perfil suave de la tundra nevada.
        w.tundra = [];
        for (x = 0; x < W; x++) {
            var ty = w.yBase + Math.round(Math.sin(x * 0.022 + 0.8) * 3 + Math.sin(x * 0.055) * 1.5);
            w.tundra.push(ty);
        }

        // Arroyo helado serpenteando por el centro de la tundra (visible en vertical).
        w.streamX = Math.round(W * 0.43);

        // Campamento prehistórico (tipis + fogata) junto a la zona central-derecha para
        // que en vertical alrededor de w.hero se vean mamuts, fogata, tipis y glaciar.
        var campX = Math.round(W * 0.58);
        var tOff1 = Math.max(12, Math.round(W * 0.032));
        var tOff2 = Math.max(10, Math.round(W * 0.024));
        var tOff3 = Math.max(24, Math.round(W * 0.068));
        w.tipis = [
            { x: campX - tOff1, y: w.tundra[clamp(campX - tOff1, 0, W - 1)] + Math.round(H * 0.045), w: 18, h: 21, seed: ri(R, 1, 999) },
            { x: campX + tOff2, y: w.tundra[clamp(campX + tOff2, 0, W - 1)] + Math.round(H * 0.055), w: 22, h: 25, seed: ri(R, 1, 999) }
        ];
        if (W >= 240) {
            w.tipis.push({ x: campX + tOff3, y: w.tundra[clamp(campX + tOff3, 0, W - 1)] + Math.round(H * 0.04), w: 15, h: 17, seed: ri(R, 1, 999) });
        }
        w.campFire = { x: campX - Math.round(tOff1 * 0.15), y: w.tipis[0].y + 8, boost: 0 };

        // Pinos nevados en los flancos (sin tapar la zona central en vertical).
        w.midPines = [];
        var pSpecs = [[0.04, 0.15], [0.10, 0.19], [0.17, 0.13], [0.83, 0.14], [0.90, 0.19], [0.96, 0.15]];
        for (i = 0; i < pSpecs.length; i++) {
            var px = Math.round(W * pSpecs[i][0]);
            w.midPines.push({ x: px, y: w.tundra[clamp(px, 0, W - 1)] + Math.round(H * 0.07), h: Math.round(Math.min(H * pSpecs[i][1], W * 0.28)) });
        }

        // Rocas nevadas y matas de pasto seco en primer plano.
        w.rocks = [];
        for (i = 0; i < Math.max(4, Math.round(W / 110)); i++) {
            var rx = ri(R, 12, W - 12);
            if (Math.abs(rx - campX) < 34) continue;
            w.rocks.push({ x: rx, y: ri(R, w.yP + 8, H - 18), r: ri(R, 3, 6) });
        }
        w.grassTufts = [];
        for (i = 0; i < Math.round(W / 14); i++) {
            var gx = i % 2 ? ri(R, 6, Math.round(W * 0.34)) : ri(R, Math.round(W * 0.66), W - 6);
            w.grassTufts.push({ x: gx, h: ri(R, 5, 11), dx: ri(R, -3, 3), col: pick(R, [[168, 134, 82], [138, 106, 66], [192, 162, 108]]) });
        }
        var fpCap = Math.round(W * 0.45);
        w.frontPines = [
            { x: Math.round(W * 0.02), y: H + 3, h: Math.min(Math.round(H * 0.42), fpCap) },
            { x: Math.round(W * 0.98), y: H + 3, h: Math.min(Math.round(H * 0.46), fpCap) }
        ];
        w.snowDrifts = [];
        for (x = 0; x < W; x++) {
            var u = (x - W * 0.5) / (W * 0.28);
            var dip = Math.round(H * 0.055 * Math.exp(-u * u));
            w.snowDrifts.push(Math.round(H * 0.915 + dip + Math.sin(x * 0.04) * 2.5));
        }

        // Carriles para cazadores (delante del campamento y tundra).
        w.lanes = [Math.round(H * 0.82), Math.round(H * 0.87), Math.round(H * 0.90)];

        finishWorld(w, R);
        w.rainChance = 0.36;

        // Manada de mamuts lanudos repartida de extremo a extremo para que siempre haya
        // ejemplares cruzando la franja central alrededor de w.hero (incluyendo madre y cría).
        var sc = clamp(H / 270, 0.85, 1.35);
        var spdK = clamp(W / 360, 0.45, 1.0);
        var herd = [
            { f: 0.44, dy: 0.16, s: 1.08 * sc, spd: 2.4 * spdK },
            { f: 0.33, dy: 0.19, s: 0.94 * sc, spd: 2.3 * spdK },
            { f: 0.26, dy: 0.20, s: 0.62 * sc, spd: 2.3 * spdK },  // cría siguiendo a la madre
            { f: 0.62, dy: 0.14, s: 0.82 * sc, spd: 2.2 * spdK },
            { f: 0.82, dy: 0.17, s: 0.96 * sc, spd: 2.4 * spdK },
            { f: 0.08, dy: 0.15, s: 0.88 * sc, spd: 2.3 * spdK }
        ];
        for (i = 0; i < herd.length; i++) {
            var hd = herd[i];
            w.critters.push({
                kind: "eg_mammoth",
                x: Math.round(W * hd.f),
                y: Math.round(w.yBase + H * hd.dy),
                dir: 1, s: hd.s, speed: hd.spd, dist: R() * 20, ph: R() * 6,
                trumpet: 0, breathTm: 1.5 + R() * 3.5
            });
        }
        // Liebres árticas en la tundra.
        for (i = 0; i < 2; i++) {
            w.critters.push({
                kind: "eg_hare", x: Math.round(W * (0.36 + i * 0.26)),
                y: Math.round(H * (0.85 + i * 0.03)), dir: i ? -1 : 1,
                state: "idle", tm: 1.5 + R() * 3, hop: 0, vy: 0, vx: 0
            });
        }
        return w;
    }

    function drawTipi(ctx, tp, P, hour) {
        var x = tp.x, y = tp.y, hw = Math.floor(tp.w / 2), h = tp.h;
        var hideL = C([158, 118, 86], P), hideS = C([112, 82, 62], P);
        var pole = C([84, 58, 42], P), snow = C(SNOW_L, P);
        // Postes sobresaliendo en la punta.
        ctx.fillStyle = pole;
        line(ctx, x - 3, y - h - 4, x + 2, y - h + 3);
        line(ctx, x + 3, y - h - 4, x - 2, y - h + 3);
        // Cuerpo cónico de piel.
        ctx.fillStyle = hideL;
        tri(ctx, x, y - h, x - hw, y, x + hw, y);
        ctx.fillStyle = hideS;
        tri(ctx, x, y - h, x + 1, y, x + hw, y);
        // Cenefa decorativa ocre.
        rect(ctx, x - Math.round(hw * 0.65), y - Math.round(h * 0.35), Math.round(hw * 1.3), 1, C([176, 88, 54], P));
        // Nieve en la ladera izquierda.
        ctx.fillStyle = snow;
        line(ctx, x, y - h, x - hw + 1, y - 2);
        // Entrada iluminada desde dentro de noche.
        var on = P.night > 0.3 && hash2(tp.seed, Math.floor(hour * 2)) < occupancy(hour) + 0.35;
        ctx.fillStyle = on ? "#ffbe64" : C([56, 40, 34], P);
        tri(ctx, x, y - Math.round(h * 0.32), x - 3, y, x + 3, y);
        if (on) {
            ctx.globalAlpha = 0.22 * P.night;
            ell(ctx, x, y + 1, 7, 2, "#ffb458");
            ctx.globalAlpha = 1;
        }
    }

    function drawMamuts(ctx, w, P, t) {
        var W = w.W, H = w.H, i, x, y;
        ctx.clearRect(0, 0, W, H);
        drawGlacialRanges(ctx, w, P);

        // Tundra nevada con sombras azuladas tramadas.
        var snL = C(SNOW_L, P), snM = C(SNOW_M, P), snS = C(SNOW_S, P);
        for (x = 0; x < W; x++) {
            var ty = w.tundra[x];
            rect(ctx, x, ty, 1, H - ty, snL);
            rect(ctx, x, ty, 1, 1, C([252, 254, 255], P));
            rect(ctx, x, ty + 1, 1, 2, snM);
        }
        // Relieve suave de sombras en la nieve.
        ctx.fillStyle = snS;
        for (y = w.yBase + 8; y < H - 8; y += 2) {
            for (x = 0; x < W; x += 2) {
                var n = 0.5 + 0.3 * Math.sin(x * 0.03 + y * 0.08) + 0.2 * Math.cos(x * 0.07 - y * 0.05);
                if (n > 0.68 && dither(x >> 1, y >> 1, (n - 0.68) * 3)) ctx.fillRect(x, y, 2, 1);
            }
        }

        // Arroyo helado serpenteando por la tundra.
        var iceL = C(ICE_L, P), iceM = C(ICE_M, P);
        var sy0 = w.yBase + 6;
        for (y = sy0; y < H; y++) {
            var u = (y - sy0) / Math.max(1, H - sy0);
            var sx = Math.round(w.streamX + Math.sin(u * 4.2 + 1.1) * (W * 0.065) * u);
            var sw = Math.round(3 + u * (W * 0.032));
            rect(ctx, sx - Math.floor(sw / 2), y, sw, 1, iceM);
            if ((y % 3) === 0) rect(ctx, sx - Math.floor(sw / 3), y, Math.max(2, Math.floor(sw * 0.45)), 1, iceL);
        }

        // Huellas en la nieve dejadas por la manada.
        ctx.fillStyle = snS;
        for (x = 12; x < W - 12; x += 11) {
            var hy = w.yBase + Math.round(H * 0.145 + Math.sin(x * 0.03) * 3);
            ctx.fillRect(x, hy, 3, 1);
            ctx.fillRect(x + 5, hy + 2, 3, 1);
        }

        // Rocas nevadas.
        for (i = 0; i < w.rocks.length; i++) {
            var rk = w.rocks[i], rc = lit([118, 124, 140], P);
            ell(ctx, rk.x, rk.y, rk.r, Math.max(2, Math.round(rk.r * 0.55)), css(mul(rc, 0.72)));
            ell(ctx, rk.x - 1, rk.y - 1, Math.max(1, rk.r - 1), Math.max(1, Math.round(rk.r * 0.5) - 1), css(rc));
            rect(ctx, rk.x - rk.r + 1, rk.y - Math.round(rk.r * 0.55), rk.r * 2 - 2, 1, snL);
        }

        // Campamento: tipis y base de la fogata.
        for (i = 0; i < w.tipis.length; i++) drawTipi(ctx, w.tipis[i], P, P.hour);
        drawFireBase(ctx, w.campFire.x, w.campFire.y, 0.72, P);

        // Pinos nevados en los costados.
        for (i = 0; i < w.midPines.length; i++) {
            var mp = w.midPines[i];
            drawSnowPine(ctx, mp.x, mp.y, mp.h, P, 0.08, false);
        }
    }

    function drawMamutsFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x;
        var snL = C(SNOW_L, P), snS = C(SNOW_S, P), hi = C([252, 254, 255], P);
        // Bancos de nieve altos en las esquinas.
        for (x = 0; x < W; x++) {
            var by = w.snowDrifts[x];
            if (by >= H) continue;
            rect(ctx, x, by, 1, H - by, snL);
            rect(ctx, x, by, 1, 1, hi);
            if (by + 4 < H) rect(ctx, x, by + 4, 1, H - by - 4, snS);
        }
        // Matas de pasto seco de tundra asomando entre la nieve.
        for (i = 0; i < w.grassTufts.length; i++) {
            var g = w.grassTufts[i], gy = w.snowDrifts[clamp(g.x, 0, W - 1)] + 2;
            ctx.fillStyle = C(g.col, P);
            line(ctx, g.x, gy, g.x + g.dx, gy - g.h);
            line(ctx, g.x + 1, gy, g.x + g.dx + 2, gy - Math.round(g.h * 0.75));
        }
        // Grandes pinos nevados enmarcando las esquinas.
        for (i = 0; i < w.frontPines.length; i++) {
            var fp = w.frontPines[i];
            drawSnowPine(ctx, fp.x, fp.y, fp.h, P, 0, true);
        }
    }

    function drawMamutsAmbient(ctx, w, P, t) {
        // Fogata viva del campamento y humo subiendo.
        var F = w.campFire;
        drawFireAnim(ctx, F.x, F.y, 0.78, P, t, F.boost);
        drawSmoke(ctx, P, F.x, F.y - 8, t, 1, 0.85);

        // Destellos sutiles sobre el arroyo helado.
        var tick = Math.floor(t * (OPT.noFlash ? 1 : 3));
        var sy0 = w.yBase + 10;
        ctx.fillStyle = C([245, 252, 255], P);
        for (var i = 0; i < 8; i++) {
            if (hash2(i + 40, tick) > 0.35) continue;
            var u = (i + 0.5) / 8;
            var y = Math.round(sy0 + u * (w.H - sy0 - 12));
            var sx = Math.round(w.streamX + Math.sin(u * 4.2 + 1.1) * (w.W * 0.065) * u);
            ctx.globalAlpha = 0.5;
            ctx.fillRect(sx + Math.round((hash2(i, tick) - 0.5) * 6), y, 2, 1);
        }
        ctx.globalAlpha = 1;

        // Viento con polvo de nieve barriendo la tundra cuando nieva.
        if (P.rain > 0.15) {
            ctx.fillStyle = C(SNOW_L, P);
            for (var k = 0; k < 10; k++) {
                var wy = Math.round(w.yBase + 8 + hash2(k, 91) * (w.H - w.yBase - 16));
                var wl = 14 + Math.round(hash2(k, 92) * 28);
                var wx = Math.round((hash2(k, 93) * (w.W + wl) + t * (28 + hash2(k, 94) * 20)) % (w.W + wl) - wl);
                ctx.globalAlpha = 0.22 * P.rain;
                ctx.fillRect(wx, wy, wl, 1);
            }
            ctx.globalAlpha = 1;
        }
    }

    function stepMamuts(w, dt, hour, P) {
        egCommonStep(w, dt);
        var R = Math.random, W = w.W, i;
        if (w.campFire.boost > 0) w.campFire.boost = Math.max(0, w.campFire.boost - dt * 0.55);
        if (R() < (0.35 + w.campFire.boost * 1.5) * dt * 4) addSparks(w, w.campFire.x, w.campFire.y - 6, 1, false);

        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "eg_mammoth") {
                if (c.trumpet > 0) {
                    c.trumpet = Math.max(0, c.trumpet - dt);
                    if (R() < dt * 7) addBreath(w, c.x + c.dir * 16 * c.s, c.y - 22 * c.s, c.dir, true);
                } else {
                    c.x += c.dir * c.speed * dt;
                    c.dist += c.speed * dt;
                    if (c.x > W + 34) c.x = -34;
                    if (c.x < -34) c.x = W + 34;
                }
                c.breathTm -= dt;
                if (c.breathTm <= 0) {
                    c.breathTm = 2.6 + R() * 3.8;
                    addBreath(w, c.x + c.dir * 14 * c.s, c.y - 8 * c.s, c.dir, c.s >= 0.85);
                }
            } else if (c.kind === "eg_hare") {
                c.tm -= dt;
                if (c.hop > 0 || c.vy !== 0) {
                    c.x += c.vx * dt;
                    c.hop += c.vy * dt;
                    c.vy -= 48 * dt;
                    if (c.hop <= 0) { c.hop = 0; c.vy = 0; c.vx = 0; }
                } else if (c.tm <= 0) {
                    c.tm = 1.6 + R() * 3.5;
                    if (R() < 0.7) {
                        if (c.x < 24) c.dir = 1;
                        else if (c.x > W - 24) c.dir = -1;
                        else if (R() < 0.35) c.dir = -c.dir;
                        c.vx = c.dir * (18 + R() * 12);
                        c.vy = 14 + R() * 8;
                    }
                }
            }
        }
    }

    function drawMamutsLife(ctx, w, P, t) {
        drawTribeGear(ctx, w, P, t);
        drawParticles(ctx, w, P);
    }

    function pokeMamuts(w, x, y) {
        var i;
        // Tocar un mamut: alza la trompa y barrita con nube de vapor.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "eg_mammoth" && near(x, y, c.x, c.y - 12 * c.s, 18 * c.s, 14 * c.s)) {
                c.trumpet = 1.6;
                for (var k = 0; k < 4; k++) addBreath(w, c.x + c.dir * 16 * c.s, c.y - (18 + k * 2) * c.s, c.dir, true);
                return "mammoth";
            }
            if (c.kind === "eg_hare" && near(x, y, c.x, c.y - 3, 8, 7)) {
                c.dir = x < c.x ? 1 : -1;
                c.vx = c.dir * 38;
                c.vy = 24;
                c.tm = 1.2;
                return "hare";
            }
        }
        // Tocar el campamento o fogata: aviva el fuego y suelta chispas.
        if (near(x, y, w.campFire.x, w.campFire.y - 8, 28, 22)) {
            w.campFire.boost = 1.4;
            addSparks(w, w.campFire.x, w.campFire.y - 5, 14, true);
            return "campfire";
        }
        return null;
    }

    // =========================================================================
    // 2. FOGATA EN LA CUEVA (fogata_cueva)
    // =========================================================================

    function createCueva(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = baseWorld(W, H, opts, "fogata_cueva");
        w.crowd = 3;
        w.hero = Math.round(W * 0.5);
        w.yBase = Math.round(H * 0.65);
        w.yW = w.yBase;
        w.base = w.yBase;
        w.axis = w.yBase;
        w.yFloor = Math.round(H * 0.79);
        w.yP = w.yFloor;
        w.ground = w.yFloor;

        // Cordillera alpina exterior vista a través de la boca de la cueva.
        w.ranges = [
            makeRidge(R, W, w.yBase, H * 0.36, H * 0.18, Math.max(3, Math.round(W / 125) + 1), 0.72, 2.2),
            makeRidge(R, W, w.yBase + 3, H * 0.16, H * 0.06, Math.max(3, Math.round(W / 95) + 1), 0.36, 1.3)
        ];
        var hi = w.yBase;
        for (x = 0; x < W; x++) hi = Math.min(hi, w.ranges[0][x]);
        w.snowLine = Math.round(hi + (w.yBase - hi) * 0.45);
        w.ridgePines = [];
        for (x = Math.round(W * 0.16); x < Math.round(W * 0.84); x += ri(R, 8, 16)) w.ridgePines.push({ x: x, h: ri(R, 6, 12) });

        // Silueta contra el cielo: picos exteriores (la bóveda de la cueva va en front).
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x]));
        for (i = 0; i < w.ridgePines.length; i++) {
            var rp = w.ridgePines[i], ry = w.ranges[1][clamp(rp.x, 0, W - 1)];
            for (var k = -2; k <= 2; k++) skyMin(w, rp.x + k, ry - rp.h + Math.abs(k) * 2);
        }

        // Pinos del valle exterior.
        w.valPines = [];
        var vp = [0.24, 0.30, 0.35, 0.65, 0.70, 0.76];
        for (i = 0; i < vp.length; i++) {
            w.valPines.push({ x: Math.round(W * vp[i]), y: w.yBase + Math.round(H * (0.07 + R() * 0.04)), h: Math.round(H * (0.12 + R() * 0.07)) });
        }

        // Perfil del arco de la cueva (techo arriba + paredes laterales rocosas).
        w.caveRoof = [];
        for (x = 0; x < W; x++) {
            var u = (x - W * 0.5) / (W * 0.5);
            var roof = Math.round(H * (0.075 + 0.34 * Math.pow(Math.abs(u), 2.3)) + Math.sin(x * 0.07) * 3.5 + Math.sin(x * 0.21) * 1.5);
            w.caveRoof.push(roof);
        }
        w.wallL = Math.round(W * 0.17);
        w.wallR = Math.round(W * 0.83);

        // Estalactitas y carámbanos colgando del arco (varias también sobre el centro).
        w.stalactites = [];
        var nStal = Math.max(16, Math.round(W / 24));
        for (i = 0; i < nStal; i++) {
            var sx = Math.round(W * (0.12 + (i + 0.3 + R() * 0.4) / nStal * 0.76));
            var sy0 = w.caveRoof[clamp(sx, 0, W - 1)];
            if (sy0 > H * 0.48) continue;
            w.stalactites.push({
                x: sx, y0: sy0 - 2, w: ri(R, 2, 4),
                len: ri(R, Math.round(H * 0.03), Math.round(H * 0.095)),
                ice: R() < 0.5 ? ri(R, 3, 8) : 0
            });
        }

        // Piedras/lajas interiores con arte rupestre cerca de la fogata (visibles también en teléfono vertical).
        var slabDx = Math.max(28, Math.round(W * 0.13));
        w.slabs = [
            { x: w.hero - slabDx, y: w.yFloor + 2, w: Math.max(18, Math.round(W * 0.045)), h: Math.max(18, Math.round(H * 0.085)), kind: "hunt" },
            { x: w.hero + slabDx, y: w.yFloor + 2, w: Math.max(18, Math.round(W * 0.045)), h: Math.max(18, Math.round(H * 0.085)), kind: "hands" }
        ];

        // Fogata protagonista al centro.
        w.fire = { x: w.hero, y: Math.round(H * 0.895), boost: 0, artGlow: 0 };

        // Piso rocoso.
        w.floorTop = [];
        for (x = 0; x < W; x++) w.floorTop.push(w.yFloor + Math.round(Math.sin(x * 0.05) * 2 + Math.cos(x * 0.13) * 1));

        // Carriles de caminantes en el piso interior, delante de la fogata y detrás de los muros.
        w.lanes = [Math.round(H * 0.945), Math.round(H * 0.975)];

        finishWorld(w, R);
        w.rainChance = 0.28;

        // Mamut lejano cruzando lentamente el valle exterior.
        w.valleyMammoth = {
            x: Math.round(W * 0.46), y: w.yBase + Math.round(H * 0.095),
            dir: 1, s: clamp(H / 270, 0.8, 1.2) * 0.48, speed: 2.1, dist: 0, ph: 1.2, trumpet: 0
        };

        // Habitantes prehistóricos sentados calentándose junto a la fogata.
        var fy = w.fire.y + 1;
        w.critters.push({
            kind: "eg_sitter", x: w.hero - Math.round(Math.max(15, W * 0.036)), y: fy,
            dir: 1, fur: [142, 98, 66], skin: [216, 166, 128], hair: [42, 28, 22], ph: 0.4, poke: 0
        });
        w.critters.push({
            kind: "eg_sitter", x: w.hero + Math.round(Math.max(16, W * 0.038)), y: fy - 1,
            dir: -1, fur: [112, 80, 58], skin: [198, 146, 108], hair: [56, 36, 26], ph: 2.5, poke: 0
        });

        // Gotas cayendo de las estalactitas.
        w.egDrips = [];
        w.egDripSplashes = [];
        w.timers.drip = 1.2;
        return w;
    }

    // Textura estratificada de roca caliza de la cueva.
    function caveRockCol(x, y, shade, P, warmF) {
        var band = Math.floor((y + Math.sin(x * 0.08) * 3) / 6);
        var h = hash2(x >> 2, band * 13 + (y >> 2));
        var idx = clamp(Math.floor(shade * 3 + h * 1.4), 0, 3);
        var cols = [[126, 106, 94], [96, 80, 74], [68, 56, 56], [44, 36, 40]];
        var col = lit(cols[idx], P);
        if (warmF > 0) col = mix(col, [238, 134, 58], warmF * (0.28 + 0.42 * P.night));
        return css(col);
    }

    // Pintura rupestre en ocre: mamut estilizado + cazadores con lanzas.
    function drawCaveArtMammoth(ctx, cx, cy, s, P, glow) {
        var ocre = css(mix(lit([188, 98, 52], P), [244, 142, 68], 0.32 * P.night + glow * 0.35));
        var hi = css(mix(lit([226, 144, 80], P), [255, 184, 96], 0.35 * P.night + glow * 0.35));
        cx = Math.round(cx); cy = Math.round(cy);
        ell(ctx, cx, cy, Math.round(7 * s), Math.round(4.5 * s), ocre);
        ell(ctx, cx + Math.round(5.5 * s), cy - Math.round(3 * s), Math.round(3.2 * s), Math.round(3.2 * s), ocre);
        rect(ctx, cx - Math.round(5 * s), cy + Math.round(3 * s), Math.max(1, Math.round(2 * s)), Math.round(5 * s), ocre);
        rect(ctx, cx + Math.round(2 * s), cy + Math.round(3 * s), Math.max(1, Math.round(2 * s)), Math.round(5 * s), ocre);
        ctx.fillStyle = hi;
        line(ctx, cx + Math.round(8 * s), cy - Math.round(1 * s), cx + Math.round(10 * s), cy + Math.round(4 * s));
        line(ctx, cx + Math.round(7 * s), cy, cx + Math.round(13 * s), cy - Math.round(2 * s));
        // Cazadores rupestres debajo.
        for (var k = -1; k <= 1; k++) {
            var hx = cx + Math.round(k * 7 * s), hy = cy + Math.round(13 * s);
            rect(ctx, hx, hy - 3, 2, 2, hi);
            ctx.fillStyle = ocre;
            line(ctx, hx, hy - 1, hx, hy + 4);
            line(ctx, hx, hy + 4, hx - 2, hy + 7);
            line(ctx, hx, hy + 4, hx + 2, hy + 7);
            ctx.fillStyle = hi;
            line(ctx, hx - 3, hy + 1, hx + 5, hy - 1);
        }
    }

    // Manos rupestres en ocre.
    function drawCaveArtHands(ctx, cx, cy, P, glow) {
        var ocre = css(mix(lit([188, 96, 52], P), [244, 142, 68], 0.32 * P.night + glow * 0.35));
        var hi = css(mix(lit([226, 142, 78], P), [255, 184, 96], 0.35 * P.night + glow * 0.35));
        var pts = [[0, 0], [11, 7], [4, 17]];
        for (var i = 0; i < pts.length; i++) {
            var hx = Math.round(cx + pts[i][0]), hy = Math.round(cy + pts[i][1]);
            disc(ctx, hx, hy, 2, ocre);
            ctx.fillStyle = hi;
            for (var k = 0; k < 5; k++) {
                var a = (-150 + k * 30) * Math.PI / 180;
                line(ctx, hx, hy, hx + Math.round(Math.cos(a) * 5), hy + Math.round(Math.sin(a) * 5));
            }
        }
    }

    function drawCueva(ctx, w, P, t) {
        var W = w.W, H = w.H, i, x, y;
        ctx.clearRect(0, 0, W, H);
        drawGlacialRanges(ctx, w, P);

        // Valle nevado exterior con pinos.
        var snL = C(SNOW_L, P), snM = C(SNOW_M, P);
        rect(ctx, 0, w.yBase, W, w.yFloor - w.yBase + 6, snL);
        rect(ctx, 0, w.yBase, W, 2, snM);
        for (i = 0; i < w.valPines.length; i++) {
            var vp = w.valPines[i];
            drawSnowPine(ctx, vp.x, vp.y, vp.h, P, 0.12, false);
        }

        // Suelo rocoso de la cueva, iluminado por el resplandor cálido de la fogata.
        var fx = w.fire.x, span = Math.max(70, W * 0.28);
        for (x = 0; x < W; x += 2) {
            var fy0 = w.floorTop[x];
            var wf = clamp(1 - Math.abs(x - fx) / span, 0, 1);
            wf = wf * wf;
            for (y = fy0; y < H; y += 2) {
                ctx.fillStyle = caveRockCol(x, y, 0.45, P, wf);
                ctx.fillRect(x, y, 2, 2);
            }
            rect(ctx, x, fy0, 2, 1, caveRockCol(x, fy0, 0.15, P, wf * 0.8));
        }

        // Lajas rocosas junto a la boca interior con pinturas rupestres (visibles en vertical).
        for (i = 0; i < w.slabs.length; i++) {
            var sl = w.slabs[i], wf2 = clamp(1 - Math.abs(sl.x - fx) / span, 0, 1);
            var sx0 = sl.x - Math.floor(sl.w / 2), sy0 = sl.y - sl.h;
            for (y = sy0; y < sl.y; y += 2) {
                var inset = Math.max(0, Math.round((sy0 + 4 - y) * 0.6));
                for (x = sx0 + inset; x < sx0 + sl.w - inset; x += 2) {
                    ctx.fillStyle = caveRockCol(x, y, 0.35, P, wf2 * 0.7);
                    ctx.fillRect(x, y, 2, 2);
                }
            }
            if (sl.kind === "hunt") drawCaveArtMammoth(ctx, sl.x - 2, sy0 + Math.round(sl.h * 0.42), 0.55, P, 0);
            else drawCaveArtHands(ctx, sl.x - 6, sy0 + Math.round(sl.h * 0.25), P, 0);
        }

        // Piel cosida a la izquierda y lanzas de sílex apoyadas a la derecha.
        var px0 = w.hero - Math.round(Math.max(40, W * 0.12));
        var py0 = Math.round(H * 0.90);
        ell(ctx, px0, py0, Math.round(Math.max(12, W * 0.032)), 4, C([142, 100, 68], P));
        ell(ctx, px0, py0 - 1, Math.round(Math.max(9, W * 0.024)), 2, C([180, 138, 96], P));

        var lx0 = w.hero + Math.round(Math.max(42, W * 0.13));
        ctx.fillStyle = C([116, 82, 56], P);
        line(ctx, lx0, H - 6, lx0 + 10, w.yFloor - 20);
        line(ctx, lx0 + 5, H - 6, lx0 + 14, w.yFloor - 16);
        ctx.fillStyle = C([198, 204, 214], P);
        tri(ctx, lx0 + 10, w.yFloor - 24, lx0 + 8, w.yFloor - 19, lx0 + 12, w.yFloor - 19);
        tri(ctx, lx0 + 14, w.yFloor - 20, lx0 + 12, w.yFloor - 15, lx0 + 16, w.yFloor - 15);

        // Base de piedra y leños de la fogata protagonista.
        drawFireBase(ctx, w.fire.x, w.fire.y, clamp(H / 270, 0.9, 1.35) * 1.15, P);
    }

    function drawCuevaFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x, y;
        var fx = w.fire.x;
        // Arco de roca caliza orgánico y simétrico enmarcando techo y costados.
        for (y = 0; y < H; y += 2) {
            var v = clamp(y / Math.max(1, H), 0, 1);
            // Curva natural: los costados se ensanchan un poco hacia arriba para fundirse con el arco.
            var archIn = Math.round(W * 0.055 * Math.pow(Math.max(0, 1 - v * 1.45), 2));
            var edgeL = w.wallL + archIn + Math.round(Math.sin(y * 0.055) * 4.5 + Math.sin(y * 0.16) * 2);
            var edgeR = w.wallR - archIn + Math.round(Math.sin(y * 0.055 + 1.6) * 4.5 + Math.sin(y * 0.16 + 0.8) * 2);
            for (x = 0; x < W; x += 2) {
                var roof = w.caveRoof[x];
                var inRoof = y < roof;
                var inLeft = x < edgeL;
                var inRight = x > edgeR;
                if (!inRoof && !inLeft && !inRight) continue;
                var rim = (inRoof && y >= roof - 5 && !inLeft && !inRight)
                    || (inLeft && x >= edgeL - 5 && !inRoof)
                    || (inRight && x <= edgeR + 5 && !inRoof)
                    || (inRoof && (inLeft && x >= edgeL - 5 || inRight && x <= edgeR + 5) && y >= roof - 5);
                var wf = clamp(1 - Math.abs(x - fx) / (W * 0.55), 0, 1);
                var sh = rim ? 0.24 : 0.64;
                var warm = rim ? wf * 0.65 : wf * 0.25;
                ctx.fillStyle = caveRockCol(x, y, sh, P, warm);
                ctx.fillRect(x, y, 2, 2);
            }
        }
        // Estalactitas y carámbanos de hielo colgando del arco.
        var stM = C([92, 78, 72], P), stL = C([140, 122, 108], P), icL = C(ICE_L, P);
        for (i = 0; i < w.stalactites.length; i++) {
            var st = w.stalactites[i];
            ctx.fillStyle = stM;
            tri(ctx, st.x - st.w, st.y0, st.x + st.w, st.y0, st.x, st.y0 + st.len);
            ctx.fillStyle = stL;
            line(ctx, st.x - st.w + 1, st.y0, st.x, st.y0 + st.len - 1);
            if (st.ice) {
                ctx.fillStyle = icL;
                line(ctx, st.x, st.y0 + st.len - 1, st.x, st.y0 + st.len + st.ice);
            }
        }
        // Pinturas rupestres grandes en las paredes laterales (cuando hay pared ancha).
        if (w.wallL >= 28) {
            drawCaveArtMammoth(ctx, Math.round(W * 0.08), Math.round(H * 0.50), clamp(H / 270, 0.85, 1.3), P, 0);
            drawCaveArtHands(ctx, Math.round(W * 0.87), Math.round(H * 0.46), P, 0);
        }
    }

    function drawCuevaAmbient(ctx, w, P, t) {
        var F = w.fire, sc = clamp(w.H / 270, 0.9, 1.35) * 1.15;
        // Resplandor pulsante sobre la boca y paredes con pinturas rupestres.
        var pulse = OPT.noFlash ? 0.92 : (0.85 + 0.15 * Math.sin(t * 5.2) + 0.08 * Math.sin(t * 11.7));
        var warmK = (0.2 + 0.45 * P.night + F.boost * 0.25) * pulse;
        ctx.globalAlpha = clamp(warmK * 0.24, 0, 0.34);
        ell(ctx, F.x, F.y - 6, Math.round(w.W * 0.22), Math.round(w.H * 0.16), "#ff9438");
        ctx.globalAlpha = clamp(warmK * 0.28, 0, 0.36);
        ell(ctx, F.x, F.y + 2, Math.round(w.W * 0.14), Math.round(w.H * 0.06), "#ffc264");
        // Resplandor extra sobre las lajas de pinturas rupestres al tocarlas.
        if (F.artGlow > 0.02 || P.night > 0.35) {
            ctx.globalAlpha = clamp((0.12 * P.night + F.artGlow * 0.28) * pulse, 0, 0.4);
            for (var i = 0; i < w.slabs.length; i++) {
                disc(ctx, w.slabs[i].x, w.slabs[i].y - Math.round(w.slabs[i].h * 0.5), Math.round(w.slabs[i].w * 0.8), "#ff963c");
            }
        }
        ctx.globalAlpha = 1;

        // Fogata viva y humo subiendo hacia el arco.
        drawFireAnim(ctx, F.x, F.y, sc, P, t, F.boost);
        drawSmoke(ctx, P, F.x, F.y - Math.round(16 * sc), t, 0.35, 0.9);
    }

    function stepCueva(w, dt, hour, P) {
        egCommonStep(w, dt);
        var R = Math.random, i;
        var F = w.fire;
        if (F.boost > 0) F.boost = Math.max(0, F.boost - dt * 0.5);
        if (F.artGlow > 0) F.artGlow = Math.max(0, F.artGlow - dt * 0.45);
        if (R() < (0.8 + F.boost * 2.5) * dt * 4) addSparks(w, F.x, F.y - 10, 1, true);

        // Habitantes sentados: decaimiento del gesto de atizar.
        for (i = 0; i < w.critters.length; i++) {
            if (w.critters[i].poke > 0) w.critters[i].poke = Math.max(0, w.critters[i].poke - dt);
        }

        // Mamut lejano cruzando el valle exterior.
        var vm = w.valleyMammoth;
        vm.x += vm.dir * vm.speed * dt;
        vm.dist += vm.speed * dt;
        if (vm.x > w.wallR + 18) vm.x = w.wallL - 18;
        if (vm.x < w.wallL - 18) vm.x = w.wallR + 18;

        // Gotas cayendo de las estalactitas.
        w.timers.drip -= dt;
        if (w.timers.drip <= 0 && w.stalactites.length) {
            w.timers.drip = 0.9 + R() * 2.2;
            var st = pick(R, w.stalactites);
            w.egDrips.push({ x: st.x, y: st.y0 + st.len + st.ice, vy: 8, floor: w.yFloor + ri(R, 4, 16) });
        }
        for (i = w.egDrips.length - 1; i >= 0; i--) {
            var dp = w.egDrips[i];
            dp.vy += 95 * dt;
            dp.y += dp.vy * dt;
            if (dp.y >= dp.floor) {
                w.egDripSplashes.push({ x: dp.x, y: dp.floor, age: 0 });
                w.egDrips.splice(i, 1);
            }
        }
        for (i = w.egDripSplashes.length - 1; i >= 0; i--) {
            w.egDripSplashes[i].age += dt;
            if (w.egDripSplashes[i].age > 0.35) w.egDripSplashes.splice(i, 1);
        }
    }

    function drawCuevaLife(ctx, w, P, t) {
        // Mamut lejano en el valle exterior.
        drawMammoth(ctx, w.valleyMammoth, P, t);
        // Gotas y salpicaduras de las estalactitas.
        var dc = C(ICE_L, P);
        for (var i = 0; i < w.egDrips.length; i++) {
            var dp = w.egDrips[i];
            rect(ctx, dp.x, dp.y, 1, 2, dc);
        }
        for (i = 0; i < w.egDripSplashes.length; i++) {
            var sp = w.egDripSplashes[i];
            ctx.globalAlpha = clamp(1 - sp.age / 0.35, 0, 1);
            rect(ctx, sp.x - 1, sp.y - 1, 1, 1, dc);
            rect(ctx, sp.x + 1, sp.y - 1, 1, 1, dc);
        }
        ctx.globalAlpha = 1;
        drawTribeGear(ctx, w, P, t);
        drawParticles(ctx, w, P);
    }

    function pokeCueva(w, x, y) {
        var i;
        // Tocar la fogata: la aviva con gran lluvia de chispas.
        if (near(x, y, w.fire.x, w.fire.y - 10, 24, 22)) {
            w.fire.boost = 1.8;
            addSparks(w, w.fire.x, w.fire.y - 8, 22, true);
            return "campfire";
        }
        // Tocar a un habitante sentado: atiza el fuego.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "eg_sitter" && near(x, y, c.x, c.y - 5, 9, 9)) {
                c.poke = 1.6;
                w.fire.boost = Math.max(w.fire.boost, 1.0);
                addSparks(w, w.fire.x, w.fire.y - 6, 10, true);
                return "sitter";
            }
        }
        // Tocar las pinturas rupestres: resplandor cálido en el ocre.
        for (i = 0; i < w.slabs.length; i++) {
            var sl = w.slabs[i];
            if (near(x, y, sl.x, sl.y - sl.h * 0.5, sl.w * 0.7, sl.h * 0.7)) {
                w.fire.artGlow = 1.4;
                addSparks(w, w.fire.x, w.fire.y - 10, 8, false);
                return "caveart";
            }
        }
        if (x < w.wallL || x > w.wallR) {
            w.fire.artGlow = 1.4;
            return "caveart";
        }
        // Tocar las estalactitas del techo: suelta varias gotas.
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y <= w.caveRoof[sx] + 22) {
            for (i = 0; i < w.stalactites.length; i++) {
                var st = w.stalactites[i];
                if (Math.abs(st.x - x) < 34) {
                    w.egDrips.push({ x: st.x, y: st.y0 + st.len + st.ice, vy: 12, floor: w.yFloor + 8 + (i % 8) });
                }
            }
            return "stalactite";
        }
        return null;
    }

    // =========================================================================
    // 3. AURORA SOBRE EL GLACIAR (aurora_glaciar)
    // =========================================================================

    function createAuroraGlaciar(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = baseWorld(W, H, opts, "aurora_glaciar");
        w.crowd = 2;
        w.hero = Math.round(W * 0.56);
        w.yIce = Math.round(H * 0.64);
        w.yBase = w.yIce;
        w.yW = w.yIce;
        w.base = w.yIce;
        w.axis = w.yIce - 1;
        w.yShore = Math.round(H * 0.87);
        w.yP = w.yShore;
        w.ground = w.yShore;

        // Cordillera ártica alta.
        w.ranges = [
            makeRidge(R, W, w.yIce, H * 0.39, H * 0.20, Math.max(3, Math.round(W / 120) + 1), 0.75, 2.4),
            makeRidge(R, W, w.yIce, H * 0.21, H * 0.08, Math.max(3, Math.round(W / 95) + 1), 0.42, 1.5)
        ];
        var hi = w.yIce;
        for (x = 0; x < W; x++) hi = Math.min(hi, w.ranges[0][x]);
        w.snowLine = Math.round(hi + (w.yIce - hi) * 0.44);

        // Pared monumental de glaciar al pie de las montañas (detrás de hero).
        w.glacierWall = [];
        var gx0 = Math.round(W * 0.26), gx1 = Math.round(W * 0.84);
        for (x = gx0; x < gx1; ) {
            var bw = ri(R, 12, 26);
            var bh = ri(R, Math.round(H * 0.08), Math.round(H * 0.16));
            w.glacierWall.push({ x: x, w: bw, h: bh, tilt: ri(R, -3, 3) });
            x += bw - 2;
        }

        // Silueta contra el cielo: montañas y pared de glaciar (para recortar la aurora).
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x]));
        for (i = 0; i < w.glacierWall.length; i++) {
            var gw = w.glacierWall[i];
            for (var k = 0; k < gw.w; k++) skyMin(w, gw.x + k, w.yIce - gw.h);
        }

        // Bloques de hielo facetados sobre el lago congelado.
        w.icebergs = [
            { x: Math.round(W * 0.16), y: Math.round(w.yIce + H * 0.12), w: 28, h: 20 },
            { x: Math.round(W * 0.23), y: Math.round(w.yIce + H * 0.13), w: 16, h: 12 },
            { x: Math.round(W * 0.39), y: Math.round(w.yIce + H * 0.11), w: 24, h: 16 },
            { x: Math.round(W * 0.80), y: Math.round(w.yIce + H * 0.13), w: 32, h: 24 },
            { x: Math.round(W * 0.87), y: Math.round(w.yIce + H * 0.14), w: 18, h: 13 }
        ];

        // Grietas en el lago congelado.
        w.cracks = [
            { x: Math.round(W * 0.14), y: Math.round(w.yIce + H * 0.08), dx1: 24, dy1: 6, dx2: 46, dy2: 3 },
            { x: Math.round(W * 0.38), y: Math.round(w.yIce + H * 0.17), dx1: 28, dy1: 5, dx2: 52, dy2: 2 },
            { x: Math.round(W * 0.68), y: Math.round(w.yIce + H * 0.10), dx1: 26, dy1: 7, dx2: 48, dy2: 4 }
        ];

        // Poza abierta en el hielo donde saltan peces árticos.
        w.iceHole = { x: Math.round(W * 0.32), y: Math.round(w.yIce + H * 0.14), rx: Math.max(12, Math.round(W * 0.032)), ry: 4 };

        // Risco granítico coronado de nieve + tigre dientes de sable en hero.
        var cragW = Math.max(46, Math.round(W * 0.13));
        var cragH = Math.max(26, Math.round(H * 0.14));
        w.crag = { x: w.hero, y: Math.round(w.yIce + H * 0.16), w: cragW, h: cragH };
        w.smilodon = { x: w.hero + 1, y: w.crag.y - w.crag.h + 1, dir: -1, s: clamp(H / 270, 0.88, 1.32), roar: 0 };

        // Pinos nevados en las orillas.
        w.shorePines = [
            { x: Math.round(W * 0.05), y: Math.round(H * 0.90), h: Math.round(H * 0.24) },
            { x: Math.round(W * 0.11), y: Math.round(H * 0.89), h: Math.round(H * 0.19) },
            { x: Math.round(W * 0.90), y: Math.round(H * 0.89), h: Math.round(H * 0.21) },
            { x: Math.round(W * 0.95), y: Math.round(H * 0.90), h: Math.round(H * 0.26) }
        ];
        w.frontPines = [
            { x: Math.round(W * 0.015), y: H + 3, h: Math.round(H * 0.50) },
            { x: Math.round(W * 0.985), y: H + 3, h: Math.round(H * 0.52) }
        ];
        w.snowDrifts = [];
        for (x = 0; x < W; x++) {
            var u = (x - W * 0.5) / (W * 0.30);
            var dip = Math.round(H * 0.045 * Math.exp(-u * u));
            w.snowDrifts.push(Math.round(H * 0.905 + dip + Math.sin(x * 0.045) * 2));
        }

        // Carriles en la orilla nevada frontal.
        w.lanes = [Math.round(H * 0.89), Math.round(H * 0.93)];

        finishWorld(w, R);
        w.rainChance = 0.22;
        w.egAuroraBoost = 0;
        w.egFish = null;
        w.egIceRings = [];
        w.timers.fish = 4;

        // Manada de lobos árticos patrullando la orilla congelada.
        for (i = 0; i < 2; i++) {
            w.critters.push({
                kind: "eg_wolf",
                x: Math.round(W * (0.44 + i * 0.24)),
                y: Math.round(H * (0.885 + i * 0.025)),
                dir: i ? -1 : 1, state: "walk", tm: 4 + R() * 5, dist: R() * 15, speed: 6 + R() * 2.5
            });
        }
        w.critters.push({
            kind: "eg_hare", x: Math.round(W * 0.22), y: Math.round(H * 0.91),
            dir: 1, state: "idle", tm: 2 + R() * 3, hop: 0, vy: 0, vx: 0
        });
        return w;
    }

    // Cortinas de aurora boreal en pixel art tramado, recortadas con w.sky.
    function drawEgAurora(ctx, w, P, t) {
        var baseVis = clamp((P.night - 0.22) / 0.45, 0, 1) * (1 - P.rain * 0.75);
        var k = Math.max(baseVis, w.egAuroraBoost * 0.85);
        if (k < 0.03) return;
        var W = w.W, yIce = w.yIce;
        var spd = OPT.noFlash ? 0.16 : 0.45;
        var bands = [
            { y0: yIce * 0.22, amp: yIce * 0.12, h: yIce * 0.42, bot: [72, 255, 180], top: [40, 198, 194], f: 0.90, ph: 0 },
            { y0: yIce * 0.08, amp: yIce * 0.10, h: yIce * 0.34, bot: [104, 224, 255], top: [176, 110, 255], f: 0.65, ph: 1.7 }
        ];
        for (var b = 0; b < bands.length; b++) {
            var B = bands[b];
            for (var x = 0; x < W; x += 2) {
                var u = x / W;
                var yc = B.y0 + Math.sin(u * 6.5 + t * spd * 0.45 + B.ph) * B.amp + Math.sin(u * 17 - t * spd * 0.65) * 4;
                var alto = B.h + Math.sin(u * 11 + t * spd * 0.35 + B.ph) * (yIce * 0.12);
                var fold = 0.42 + 0.58 * Math.sin(u * 28 + t * spd * 0.9 + Math.sin(u * 7 + t * 0.15) * 2.2 + B.ph);
                var yStart = Math.max(0, Math.round(yc));
                var yEnd = Math.min(w.sky[x], Math.round(yc + alto));
                if (yEnd <= yStart) continue;
                for (var y = yStart; y < yEnd; y += 2) {
                    var v = clamp((y - yc) / Math.max(1, alto), 0, 1); // 0 arriba, 1 abajo (borde luminoso)
                    var env = v < 0.82 ? Math.pow(v / 0.82, 1.35) : (1 - v) / 0.18;
                    var inten = k * B.f * fold * env * (1 + w.egAuroraBoost * 0.45);
                    if (dither(x >> 1, y >> 1, inten * 0.95)) {
                        var col = mix(B.top, B.bot, v);
                        ctx.globalAlpha = clamp(0.32 + v * 0.48, 0.25, 0.82) * Math.min(1, k + 0.25);
                        ctx.fillStyle = css(col);
                        ctx.fillRect(x, y, 2, 2);
                    }
                }
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawAuroraGlaciar(ctx, w, P, t) {
        var W = w.W, H = w.H, i, x, y;
        ctx.clearRect(0, 0, W, H);
        drawGlacialRanges(ctx, w, P);

        // Pared monumental de glaciar facetado.
        var gL = C(ICE_L, P), gM = C(ICE_M, P), gS = C(ICE_S, P), snL = C(SNOW_L, P);
        for (i = 0; i < w.glacierWall.length; i++) {
            var gw = w.glacierWall[i], gy0 = w.yIce - gw.h;
            rect(ctx, gw.x, gy0, gw.w, gw.h + 1, gM);
            rect(ctx, gw.x, gy0, Math.max(2, Math.floor(gw.w * 0.45)), gw.h, gL);
            rect(ctx, gw.x + Math.floor(gw.w * 0.72), gy0 + 1, Math.ceil(gw.w * 0.28), gw.h, gS);
            // Grieta vertical y gorro de nieve.
            rect(ctx, gw.x + Math.floor(gw.w * 0.55), gy0 + 3, 1, gw.h - 4, C([44, 88, 138], P));
            rect(ctx, gw.x, gy0 - 1, gw.w, 2, snL);
        }

        // Lago congelado con tramado de hielo y reflejo estático base.
        var ice0 = lit(ICE_L, P), ice1 = lit(ICE_M, P), ice2 = lit([78, 136, 184], P);
        for (y = w.yIce; y < H; y += 2) {
            var v = clamp((y - w.yIce) / Math.max(1, H - w.yIce), 0, 1);
            var col = v < 0.5 ? mix(ice0, ice1, v * 2) : mix(ice1, ice2, (v - 0.5) * 2);
            rect(ctx, 0, y, W, 2, css(col));
            // Parches de nieve sobre el hielo.
            ctx.fillStyle = snL;
            for (x = 0; x < W; x += 4) {
                if (hash2(x >> 2, y >> 1) > 0.86) ctx.fillRect(x, y, 3, 1);
            }
        }
        rect(ctx, 0, w.yIce, W, 1, snL);

        // Poza de agua oscura abierta en el hielo.
        var ih = w.iceHole;
        ell(ctx, ih.x, ih.y, ih.rx + 2, ih.ry + 1, snL);
        ell(ctx, ih.x, ih.y, ih.rx, ih.ry, C([24, 52, 86], P));
        ell(ctx, ih.x, ih.y + 1, Math.max(3, ih.rx - 3), Math.max(1, ih.ry - 2), C([16, 36, 66], P));

        // Grietas limpias en el hielo.
        for (i = 0; i < w.cracks.length; i++) {
            var ck = w.cracks[i];
            ctx.fillStyle = snL;
            line(ctx, ck.x, ck.y, ck.x + ck.dx1, ck.y + ck.dy1);
            line(ctx, ck.x + ck.dx1, ck.y + ck.dy1, ck.x + ck.dx2, ck.y + ck.dy2);
            ctx.fillStyle = gS;
            line(ctx, ck.x + ck.dx1, ck.y + ck.dy1 + 1, ck.x + ck.dx1 + 12, ck.y + ck.dy1 + 8);
        }

        // Bloques de hielo facetados sobre el lago.
        for (i = 0; i < w.icebergs.length; i++) {
            var ib = w.icebergs[i], hw = Math.floor(ib.w / 2);
            ctx.fillStyle = gL;
            tri(ctx, ib.x - hw, ib.y, ib.x - Math.floor(hw * 0.5), ib.y - ib.h, ib.x + hw, ib.y);
            ctx.fillStyle = gM;
            tri(ctx, ib.x + Math.floor(hw * 0.15), ib.y - Math.round(ib.h * 1.12), ib.x + hw, ib.y, ib.x - Math.floor(hw * 0.2), ib.y);
            ctx.fillStyle = gS;
            tri(ctx, ib.x + Math.floor(hw * 0.15), ib.y - Math.round(ib.h * 1.12), ib.x + hw, ib.y, ib.x + Math.floor(hw * 0.35), ib.y);
            rect(ctx, ib.x - hw, ib.y, ib.w, 1, snL);
        }

        // Risco granítico escarpado coronado de nieve (pedestal del Smilodon).
        var cr = w.crag, chw = Math.floor(cr.w / 2), topY = cr.y - cr.h;
        var rkL = C([116, 126, 148], P), rkS = C([72, 82, 108], P), rkD = C([50, 58, 82], P);
        ctx.fillStyle = rkL;
        tri(ctx, cr.x - chw, cr.y, cr.x - Math.floor(chw * 0.45), topY, cr.x + Math.floor(chw * 0.4), cr.y);
        rect(ctx, cr.x - Math.floor(chw * 0.45), topY, Math.round(chw * 0.9), cr.h, rkL);
        ctx.fillStyle = rkS;
        tri(ctx, cr.x + Math.floor(chw * 0.1), topY, cr.x + chw, cr.y, cr.x + Math.floor(chw * 0.1), cr.y);
        ctx.fillStyle = rkD;
        tri(ctx, cr.x + Math.floor(chw * 0.45), topY + 2, cr.x + chw, cr.y, cr.x + Math.floor(chw * 0.55), cr.y);
        // Nieve coronando el risco.
        rect(ctx, cr.x - Math.floor(chw * 0.48), topY - 1, Math.round(chw * 0.96), 3, snL);
        rect(ctx, cr.x - Math.floor(chw * 0.35), topY + 2, Math.round(chw * 0.72), 2, C(SNOW_M, P));

        // Pinos nevados en las orillas laterales.
        for (i = 0; i < w.shorePines.length; i++) {
            var sp = w.shorePines[i];
            drawSnowPine(ctx, sp.x, sp.y, sp.h, P, 0.06, false);
        }
    }

    function drawAuroraGlaciarFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x;
        var snL = C(SNOW_L, P), snS = C(SNOW_S, P), hi = C([252, 254, 255], P);
        for (x = 0; x < W; x++) {
            var by = w.snowDrifts[x];
            if (by >= H) continue;
            rect(ctx, x, by, 1, H - by, snL);
            rect(ctx, x, by, 1, 1, hi);
            if (by + 4 < H) rect(ctx, x, by + 4, 1, H - by - 4, snS);
        }
        for (i = 0; i < w.frontPines.length; i++) {
            var fp = w.frontPines[i];
            drawSnowPine(ctx, fp.x, fp.y, fp.h, P, 0, true);
        }
    }

    function drawAuroraGlaciarAmbient(ctx, w, P, t) {
        // Cortinas de aurora boreal sobre el cielo recortadas por w.sky.
        drawEgAurora(ctx, w, P, t);

        // Reflejo danzante de la aurora sobre el lago congelado.
        var k = Math.max(clamp((P.night - 0.22) / 0.45, 0, 1) * (1 - P.rain * 0.75), w.egAuroraBoost * 0.85);
        var spd = OPT.noFlash ? 0.2 : 0.7;
        if (k > 0.05) {
            for (var y = w.yIce + 3; y < w.yShore - 2; y += 3) {
                var v = (y - w.yIce) / Math.max(1, w.yShore - w.yIce);
                for (var x = 0; x < w.W; x += 4) {
                    // Evita pintar reflejo encima del risco del Smilodon.
                    if (Math.abs(x - w.crag.x) < w.crag.w * 0.48 && y > w.crag.y - w.crag.h && y < w.crag.y) continue;
                    var wave = 0.5 + 0.5 * Math.sin(x * 0.025 + y * 0.14 - t * spd);
                    if (wave > 0.58 && dither(x >> 2, y >> 1, (wave - 0.58) * 2.2 * k)) {
                        ctx.globalAlpha = clamp(0.28 * k * (1 - v * 0.45), 0.05, 0.36);
                        ctx.fillStyle = ((x + y) % 12 < 8) ? "#58f2b4" : "#9c7eff";
                        ctx.fillRect(x, y, 4, 1);
                    }
                }
            }
            ctx.globalAlpha = 1;
        }

        // Brillo de luna o sol sobre el hielo si el astro está sobre las montañas.
        var sun = sunPos(w, P.hour), moon = moonPos(w, P.hour);
        var src = sun || moon;
        if (src && src.y < w.sky[clamp(src.x, 0, w.W - 1)] && P.rain < 0.5) {
            var gc = sun ? "#fff0c8" : "#dceaff";
            var tick = Math.floor(t * (OPT.noFlash ? 1 : 3));
            for (var gy = w.yIce + 2; gy < w.yShore - 4; gy += 3) {
                var fade = 1 - (gy - w.yIce) / Math.max(1, w.yShore - w.yIce);
                var ww = Math.round(2 + hash2(gy, tick) * 6 * fade);
                ctx.globalAlpha = 0.35 * fade;
                rect(ctx, src.x - Math.floor(ww / 2), gy, ww, 1, gc);
            }
            ctx.globalAlpha = 1;
        }
    }

    function stepAuroraGlaciar(w, dt, hour, P) {
        egCommonStep(w, dt);
        w.aurora = 0; // usa nuestra aurora propia para no duplicar la del motor base
        var R = Math.random, W = w.W, i;
        if (w.egAuroraBoost > 0) w.egAuroraBoost = Math.max(0, w.egAuroraBoost - dt * 0.22);

        // Smilodon: rugido y aliento frío ocasional.
        var sm = w.smilodon;
        if (sm.roar > 0) {
            sm.roar = Math.max(0, sm.roar - dt);
            if (R() < dt * 7) addBreath(w, sm.x + sm.dir * 13 * sm.s, sm.y - 13 * sm.s, sm.dir, false);
        } else if (R() < dt * 0.25) {
            addBreath(w, sm.x + sm.dir * 12 * sm.s, sm.y - 12 * sm.s, sm.dir, false);
        }

        // Lobos árticos y liebre.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "eg_wolf") {
                c.tm -= dt;
                if (c.state === "howl") {
                    if (R() < dt * 2.5) addBreath(w, c.x + c.dir * 5, c.y - 12, c.dir, false);
                    if (c.tm <= 0) { c.state = "walk"; c.tm = 6 + R() * 8; }
                } else {
                    c.x += c.dir * c.speed * dt;
                    c.dist += c.speed * dt;
                    if (c.x < 18) c.dir = 1;
                    if (c.x > W - 18) c.dir = -1;
                    if (c.tm <= 0) {
                        if (P.night > 0.35 && R() < 0.55) { c.state = "howl"; c.tm = 2.6 + R() * 2.2; }
                        else { if (R() < 0.4) c.dir = -c.dir; c.tm = 4 + R() * 7; }
                    }
                }
            } else if (c.kind === "eg_hare") {
                c.tm -= dt;
                if (c.hop > 0 || c.vy !== 0) {
                    c.x += c.vx * dt;
                    c.hop += c.vy * dt;
                    c.vy -= 48 * dt;
                    if (c.hop <= 0) { c.hop = 0; c.vy = 0; c.vx = 0; }
                } else if (c.tm <= 0) {
                    c.tm = 1.8 + R() * 3.5;
                    if (c.x < 20) c.dir = 1;
                    else if (c.x > W - 20) c.dir = -1;
                    else if (R() < 0.35) c.dir = -c.dir;
                    c.vx = c.dir * (16 + R() * 10);
                    c.vy = 13 + R() * 7;
                }
            }
        }

        // Pez ártico saltando en la poza abierta del hielo.
        if (w.egFish) {
            w.egFish.age += dt;
            if (w.egFish.age > 1.2) w.egFish = null;
        } else {
            w.timers.fish -= dt;
            if (w.timers.fish <= 0) {
                w.timers.fish = 5 + R() * 10;
                w.egFish = { x: w.iceHole.x + (R() - 0.5) * w.iceHole.rx * 0.8, y: w.iceHole.y, dir: R() < 0.5 ? 1 : -1, age: 0 };
            }
        }

        // Ondas/destellos al tocar el hielo.
        for (i = w.egIceRings.length - 1; i >= 0; i--) {
            w.egIceRings[i].age += dt;
            if (w.egIceRings[i].age > 1.4) w.egIceRings.splice(i, 1);
        }
    }

    function drawAuroraGlaciarLife(ctx, w, P, t) {
        // Pez saltando y ondas en la poza.
        if (w.egFish) {
            var f = w.egFish;
            if (f.age < 0.55) {
                var u = f.age / 0.55;
                var fx = Math.round(f.x + f.dir * (u - 0.5) * 10);
                var fy = Math.round(f.y - Math.sin(u * Math.PI) * 9);
                rect(ctx, fx - 1, fy, 3, 1, C([204, 224, 240], P));
                rect(ctx, fx - f.dir * 2, fy + (u < 0.5 ? 1 : -1), 1, 1, C([150, 178, 206], P));
            }
            var ringC = C(ICE_L, P);
            for (var k = 0; k < 2; k++) {
                var rr = (f.age - k * 0.25) * 8;
                if (rr <= 0 || rr > w.iceHole.rx) continue;
                ctx.globalAlpha = clamp(0.75 - rr / 12, 0, 1);
                rect(ctx, Math.round(f.x - rr), f.y, 2, 1, ringC);
                rect(ctx, Math.round(f.x + rr - 1), f.y, 2, 1, ringC);
            }
            ctx.globalAlpha = 1;
        }

        // Destellos/ondas por toque sobre el hielo.
        for (var i = 0; i < w.egIceRings.length; i++) {
            var rg = w.egIceRings[i], r = rg.age * 14;
            ctx.globalAlpha = clamp(1 - rg.age / 1.4, 0, 1) * 0.7;
            var rc = P.night > 0.35 ? "#80ffd0" : C([245, 252, 255], P);
            rect(ctx, Math.round(rg.x - r), Math.round(rg.y), 2, 1, rc);
            rect(ctx, Math.round(rg.x + r - 1), Math.round(rg.y), 2, 1, rc);
            rect(ctx, Math.round(rg.x - r * 0.5), Math.round(rg.y - 2), Math.max(2, Math.round(r)), 1, rc);
            rect(ctx, Math.round(rg.x - r * 0.5), Math.round(rg.y + 2), Math.max(2, Math.round(r)), 1, rc);
        }
        ctx.globalAlpha = 1;

        // Tigre dientes de sable protagonista sobre su risco.
        drawSmilodon(ctx, w.smilodon, P, t);
        drawTribeGear(ctx, w, P, t);
        drawParticles(ctx, w, P);
    }

    function pokeAuroraGlaciar(w, x, y) {
        var i;
        // Tocar al tigre dientes de sable: ruge y hace aullar a los lobos.
        var sm = w.smilodon;
        if (near(x, y, sm.x, sm.y - 8 * sm.s, 18 * sm.s, 14 * sm.s)) {
            sm.roar = 2.0;
            for (var k = 0; k < 4; k++) addBreath(w, sm.x + sm.dir * 13 * sm.s, sm.y - (11 + k) * sm.s, sm.dir, false);
            for (i = 0; i < w.critters.length; i++) {
                if (w.critters[i].kind === "eg_wolf") { w.critters[i].state = "howl"; w.critters[i].tm = 3.2; }
            }
            return "smilodon";
        }
        // Tocar un lobo ártico: se detiene y aúlla.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "eg_wolf" && near(x, y, c.x, c.y - 5, 10, 9)) {
                c.state = "howl"; c.tm = 3.2;
                addBreath(w, c.x + c.dir * 5, c.y - 12, c.dir, false);
                return "wolf";
            }
        }
        // Tocar el lago congelado o la poza: salta un pez y brilla el hielo.
        if (y >= w.yIce && y <= w.yShore) {
            w.egIceRings.push({ x: x, y: y, age: 0 });
            if (near(x, y, w.iceHole.x, w.iceHole.y, w.iceHole.rx + 18, 16) || !w.egFish) {
                w.egFish = { x: w.iceHole.x, y: w.iceHole.y, dir: x < w.iceHole.x ? 1 : -1, age: 0 };
            }
            return "ice";
        }
        // Tocar el cielo: intensifica la aurora boreal (y de noche saca estrella fugaz).
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y < w.sky[sx]) {
            w.egAuroraBoost = 1.0;
            if (P_night(w) > 0.35) {
                w.meteors.push({ x: x, y: Math.max(4, y), vx: (x < w.W * 0.5 ? 1 : -1) * 72, vy: 28, life: 0.75 });
            }
            return "aurora";
        }
        return null;
    }

    // ---------- registro en SCENES ----------

    SCENES.manada_mamuts = {
        create: createMamuts,
        draw: drawMamuts,
        front: drawMamutsFront,
        ambient: drawMamutsAmbient,
        step: stepMamuts,
        life: drawMamutsLife,
        poke: pokeMamuts
    };

    SCENES.fogata_cueva = {
        create: createCueva,
        draw: drawCueva,
        front: drawCuevaFront,
        ambient: drawCuevaAmbient,
        step: stepCueva,
        life: drawCuevaLife,
        poke: pokeCueva
    };

    SCENES.aurora_glaciar = {
        create: createAuroraGlaciar,
        draw: drawAuroraGlaciar,
        front: drawAuroraGlaciarFront,
        ambient: drawAuroraGlaciarAmbient,
        step: stepAuroraGlaciar,
        life: drawAuroraGlaciarLife,
        poke: pokeAuroraGlaciar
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
    CRITTERS.eg_wolf = sizedCritter(CRITTERS.eg_wolf, 0.85, 1.15, 0);
    CRITTERS.eg_hare = sizedCritter(CRITTERS.eg_hare, 0.8, 1.2, 0);
    // ---------- El yeti: cruza el lago helado en las noches de aurora ----------
    // Muy de vez en cuando, de noche, un yeti enorme cruza el hielo dejando huellas. Se detiene a mirar,
    // a veces se golpea el pecho y ruge (los lobos le contestan aullando) y echa vaho por el frío.
    // Tocarlo lo hace rugir y salir corriendo.

    function egDrawYeti(ctx, c, P, t) {
        var sc = c.sc || 1, d = c.dir, x = Math.round(c.x), y = Math.round(c.y);
        var fL = css(lit([238, 242, 250], P)), fM = css(lit([198, 208, 224], P)), fS = css(lit([140, 152, 176], P));
        var skin = css(lit([84, 98, 132], P));
        var walk = c.state === "walk" || c.state === "run";
        var ph = walk ? Math.sin(c.dist * (c.state === "run" ? 0.5 : 0.32)) : 0;
        var bob = walk ? Math.round(Math.abs(ph) * sc) : 0;
        var roar = c.roar > 0 ? Math.sin(clamp(c.roar / 2, 0, 1) * Math.PI) : 0;
        function px(o) { return Math.round(x + o * sc * d); }
        function py(o) { return Math.round(y + o * sc) - bob; }
        var k;
        ctx.globalAlpha = 0.22;
        ell(ctx, x, y, Math.round(9 * sc), Math.max(1, Math.round(1.6 * sc)), "#283850");
        ctx.globalAlpha = 1;
        // Piernas cortas y gruesas.
        var lw = Math.max(3, Math.round(4 * sc)), lh = Math.round(7 * sc), st = Math.round(ph * 2 * sc);
        rect(ctx, px(-2) - (lw >> 1) - st, py(-7), lw, lh + bob, fS);
        rect(ctx, px(2) - (lw >> 1) + st, py(-7), lw, lh + bob, fM);
        // Brazo trasero largo.
        var armSw = roar > 0.1 ? 0 : Math.round(-ph * 2 * sc);
        rect(ctx, px(-4) + armSw, py(-19), Math.max(2, Math.round(3 * sc)), Math.round(13 * sc), fS);
        // Torso peludo y encorvado.
        ell(ctx, px(0), py(-14), Math.round(7 * sc), Math.round(8 * sc), fM);
        ell(ctx, px(-1), py(-16), Math.round(5 * sc), Math.round(5 * sc), fL);
        for (k = 0; k < 7; k++) {
            var hx = px(-6 + k * 2), hy = py(-6) + (k % 2);
            rect(ctx, hx, hy, 1, 2, fM);
        }
        rect(ctx, px(-7), py(-17), 1, 3, fM);
        // Cabeza con cara azulada, ceja y ojos (brillan de noche).
        var hx2 = px(4), hy2 = py(-23) - Math.round(roar * sc);
        ell(ctx, hx2, hy2, Math.round(4 * sc), Math.round(4 * sc), fL);
        rect(ctx, hx2 + (d > 0 ? 0 : -Math.round(3 * sc) + 1), hy2 - Math.round(sc), Math.round(3 * sc), Math.round(4 * sc), skin);
        rect(ctx, hx2 + (d > 0 ? 0 : -Math.round(3 * sc) + 1), hy2 - Math.round(2 * sc), Math.round(3 * sc), 1, fM);
        var ex = hx2 + d * Math.round(sc), ey = hy2;
        if (P.night > 0.5) {
            ctx.globalAlpha = 0.35;
            rect(ctx, ex - 1, ey - 1, 3, 3, "#8ae8ff");
            ctx.globalAlpha = 1;
            rect(ctx, ex, ey, 1, 1, "#d8f8ff");
        } else rect(ctx, ex, ey, 1, 1, "#141822");
        if (roar > 0.2) {
            rect(ctx, hx2 + d * Math.round(sc), hy2 + Math.round(1.5 * sc), Math.max(2, Math.round(2 * sc)), Math.max(1, Math.round(1.5 * sc)), "#4a1e2a");
            rect(ctx, hx2 + d * Math.round(sc), hy2 + Math.round(1.5 * sc), Math.max(2, Math.round(2 * sc)), 1, "#f4f4f0");
        }
        // Brazo delantero: cuelga y se balancea, o golpea el pecho al rugir.
        var aw = Math.max(2, Math.round(3 * sc));
        if (roar > 0.1) {
            var beat = Math.floor(t * 8) % 2;
            rect(ctx, px(1 + beat * 2), py(-18), aw, Math.round(6 * sc), fL);
            rect(ctx, px(-1 + (1 - beat) * 2), py(-17), aw, Math.round(5 * sc), fM);
        } else {
            rect(ctx, px(3) - armSw, py(-19), aw, Math.round(13 * sc), fL);
            rect(ctx, px(3) - armSw, py(-7), aw, Math.max(1, Math.round(sc)), skin);
        }
        if (c.roar > 0) {
            var u = 1 - clamp(c.roar / 2, 0, 1);
            for (k = 0; k < 2; k++) {
                var rr = Math.round(u * 16 - k * 5);
                if (rr < 2) continue;
                ctx.globalAlpha = clamp(1 - rr / 18, 0, 0.8);
                rect(ctx, hx2 + d * (rr + 3), hy2 - 3, 1, 6, "#e8f6ff");
            }
            ctx.globalAlpha = 1;
        }
    }
    CRITTERS.eg_yeti = egDrawYeti;

    function egStepYeti(w, dt, hour, P) {
        var R = Math.random, c = w.egYeti, i;
        w.egYetiT -= dt;
        if (!c && P.night > 0.6 && w.egYetiT <= 0) {
            w.egYetiT = 80 + R() * 120;
            if (R() < 0.7) {
                var dir = R() < 0.5 ? 1 : -1;
                c = w.egYeti = {
                    kind: "eg_yeti", x: dir > 0 ? -16 : w.W + 16, y: Math.round(w.yIce + (w.yShore - w.yIce) * 0.62),
                    dir: dir, sc: clamp(w.H / 270, 0.85, 1.35), state: "walk", tm: 6 + R() * 6, dist: 0, roar: 0, lastPrint: 0
                };
                w.critters.push(c);
            }
        }
        if (!c) return;
        c.tm -= dt;
        if (c.roar > 0) c.roar = Math.max(0, c.roar - dt);
        if (c.state === "walk" || c.state === "run") {
            var sp = c.state === "run" ? 16 : 4.5;
            c.x += c.dir * sp * dt;
            c.dist += sp * dt;
            if (Math.abs(c.dist - c.lastPrint) > 5 * c.sc) {
                c.lastPrint = c.dist;
                w.egPrints.push({ x: Math.round(c.x), y: c.y + ((w.egPrints.length % 2) ? 1 : -1), age: 0 });
                if (w.egPrints.length > 80) w.egPrints.shift();
            }
            if (c.state === "walk" && c.tm <= 0) {
                c.state = "look"; c.tm = 2.5 + R() * 2;
                if (R() < 0.45) egYetiRoar(w, c);
            }
        } else if (c.tm <= 0) {
            c.state = "walk"; c.tm = 7 + R() * 8;
        }
        if (R() < dt * 0.5) addBreath(w, c.x + c.dir * 6 * c.sc, c.y - 22 * c.sc, c.dir, false);
        if (c.x < -24 || c.x > w.W + 24) {
            if ((c.dir > 0 && c.x > 0) || (c.dir < 0 && c.x < w.W)) {
                w.critters.splice(w.critters.indexOf(c), 1);
                w.egYeti = null;
            }
        }
    }

    function egYetiRoar(w, c) {
        c.roar = 2;
        for (var i = 0; i < 3; i++) addBreath(w, c.x + c.dir * 7 * c.sc, c.y - 21 * c.sc, c.dir, true);
        for (i = 0; i < w.critters.length; i++) {
            var o = w.critters[i];
            if (o.kind === "eg_wolf") { o.state = "howl"; o.tm = 2.6 + Math.random() * 1.5; }
        }
    }

    function egDrawPrints(ctx, w, P) {
        if (!w.egPrints || !w.egPrints.length) return;
        var col = css(lit([128, 146, 182], P));
        for (var i = 0; i < w.egPrints.length; i++) {
            var p = w.egPrints[i];
            ctx.globalAlpha = 0.55 * (1 - p.age / 90);
            rect(ctx, p.x, p.y, 2, 1, col);
        }
        ctx.globalAlpha = 1;
    }

    (function () {
        var S = SCENES.aurora_glaciar;
        var c0 = S.create, s0 = S.step, l0 = S.life, p0 = S.poke;
        S.create = function (W, H, seed, opts) {
            var w = c0(W, H, seed, opts);
            w.egYeti = null;
            w.egYetiT = 10 + Math.random() * 15;
            w.egPrints = [];
            return w;
        };
        S.step = function (w, dt, hour, P) {
            s0(w, dt, hour, P);
            egStepYeti(w, dt, hour, P);
            for (var i = w.egPrints.length - 1; i >= 0; i--) {
                w.egPrints[i].age += dt;
                if (w.egPrints[i].age > 90) w.egPrints.splice(i, 1);
            }
        };
        S.life = function (ctx, w, P, t) { egDrawPrints(ctx, w, P); l0(ctx, w, P, t); };
        S.poke = function (w, x, y) {
            var c = w.egYeti;
            if (c && Math.abs(x - c.x) < 10 * c.sc && y > c.y - 28 * c.sc && y < c.y + 3) {
                egYetiRoar(w, c);
                c.state = "run"; c.tm = 10;
                return "yeti";
            }
            return p0(w, x, y);
        };
    })();
})();
