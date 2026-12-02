// Horizontes Zen: tres escenarios de Pixel City generados por código (motor pixel-city).
// Se carga en el WebView DESPUÉS de scene.js: usa sus funciones globales (rng, ri, pick, clamp,
// rgb, css, mix, mul, lit, rect, disc, ell, makeRidge, genSky, initLife, sunPos, moonPos,
// occupancy, busy, drawFlames, drawSmoke, skyDot, today, P_night, OPT, SCENES, CRITTERS).
//
//   torii  Santuario de Niebla: puerta torii bermellón sobre lago calmo con reflejos ondulantes,
//          monte Fuji y colinas brumosas, pabellón de santuario, pinos japoneses, cerezos,
//          linternas tōrō, barcas con farol, carpas koi, garza blanca y grullas.
//   valle  Valle del Templo: picos kársticos con neblina, terrazas de arroz, pagoda iluminada de
//          cinco pisos, denso bosque de bambú mecido por la brisa, arroyo turquesa con puente
//          rojo arqueado y monjes con faroles o paraguas de papel.
//   dunas  Dunas Estrelladas: dunas doradas con sombras nítidas según el sol, mesetas lejanas,
//          oasis con palmeras, jaimas iluminadas, fogata cálida, caravana de camellos por la
//          cresta y cielo desértico despejado con Vía Láctea y estrellas fugaces.
//
// Probar: preview.html?pack=horizontes_zen&scene=torii&hour=18.5&sim=30
// Todo lo global añadido lleva el prefijo hz (CRITTERS.hzMonk, CRITTERS.hzHeron, CRITTERS.hzCamel).
(function () {
    "use strict";

    // ---------- utilidades comunes ----------

    function C(c, P) { return css(lit(c, P)); }

    function baseWorld(W, H, opts, id) {
        var w = { W: W, H: H, opts: opts || {}, scene: id, noGulls: true, noBoats: true };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        return w;
    }

    function skyMin(w, x, top) {
        x = Math.round(x);
        if (x >= 0 && x < w.W && top < w.sky[x]) w.sky[x] = clamp(Math.round(top), 0, w.H - 1);
    }

    function offscreen(W, H) {
        try {
            if (typeof document !== "undefined" && document.createElement) {
                var c = document.createElement("canvas");
                c.width = W; c.height = H;
                if (c.getContext && c.getContext("2d")) return c;
            }
        } catch (e) { }
        return null;
    }

    // Bandas de neblina escalonadas que suben desde yBot (más densas abajo).
    function drawFogBand(ctx, w, P, yBot, h, a) {
        if (a <= 0.01) return;
        ctx.fillStyle = css(P.fogc);
        for (var fy = 0; fy < h; fy += 2) {
            var u = 1 - fy / h;
            ctx.globalAlpha = a * u * u;
            ctx.fillRect(0, Math.round(yBot - fy - 2), w.W, 2);
        }
        ctx.globalAlpha = 1;
    }

    // Tejado oriental de alero curvo con puntas levantadas y nieve opcional.
    function drawCurvedRoof(ctx, x0, x1, y, h, col, light, dark, overhang, snowCover, snowCol) {
        var w = x1 - x0;
        if (w < 4 || h < 2) return;
        for (var i = 0; i < h; i++) {
            var u = i / Math.max(1, h - 1);
            var ins = Math.round(Math.pow(1 - u, 1.55) * w * 0.28);
            var a = Math.round(x0 + ins - overhang);
            var b = Math.round(x1 - ins + overhang);
            if (b <= a) continue;
            rect(ctx, a, y + i, b - a, 1, col);
            rect(ctx, a, y + i, 1, 1, dark);
            rect(ctx, b - 1, y + i, 1, 1, dark);
            if (i === 0) rect(ctx, a, y - 1, b - a, 1, light);
            if (snowCover > 0.12 && (i < Math.max(1, Math.round(h * snowCover * 0.55)))) {
                rect(ctx, a + 1, y + i - 1, Math.max(1, b - a - 2), 1, snowCol);
            }
        }
        // Puntas levantadas del alero.
        rect(ctx, x0 - overhang - 2, y + h - 3, 2, 2, col);
        rect(ctx, x1 + overhang, y + h - 3, 2, 2, col);
        rect(ctx, x0 - overhang - 3, y + h - 4, 1, 1, light);
        rect(ctx, x1 + overhang + 2, y + h - 4, 1, 1, light);
        rect(ctx, x0 - overhang, y + h, w + overhang * 2, 1, dark);
    }

    // Linterna de piedra (tōrō) con luz cálida de noche y nieve en el capitel.
    function drawToro(ctx, x, base, P, scale) {
        var s = scale || 1;
        var st = lit([172, 168, 158], P), stD = css(mul(st, 0.72)), stC = css(st);
        var stL = css(mix(st, [245, 244, 236], 0.22));
        var on = P.night > 0.3;
        var core = on ? "#ffd888" : C([86, 82, 80], P);
        var sc = P.snowCover, snow = C([238, 242, 250], P);
        x = Math.round(x); base = Math.round(base);
        if (s < 0.85) {
            rect(ctx, x - 3, base - 2, 7, 2, stD);
            rect(ctx, x - 1, base - 7, 3, 5, stC);
            rect(ctx, x + 1, base - 7, 1, 5, stD);
            rect(ctx, x - 2, base - 8, 5, 1, stC);
            rect(ctx, x - 1, base - 11, 3, 3, core);
            rect(ctx, x - 2, base - 11, 1, 3, stC);
            rect(ctx, x + 2, base - 11, 1, 3, stD);
            rect(ctx, x - 4, base - 12, 9, 1, stC);
            rect(ctx, x - 3, base - 13, 7, 1, stD);
            rect(ctx, x - 1, base - 14, 3, 1, stD);
            rect(ctx, x, base - 15, 1, 1, stL);
            if (sc > 0.15) rect(ctx, x - 3, base - 13, 7, 1, snow);
        } else {
            rect(ctx, x - 4, base - 2, 9, 2, stD);
            rect(ctx, x - 1, base - 9, 3, 7, stC);
            rect(ctx, x + 1, base - 9, 1, 7, stD);
            rect(ctx, x - 3, base - 11, 7, 2, stC);
            rect(ctx, x - 3, base - 11, 7, 1, stL);
            rect(ctx, x - 2, base - 15, 5, 4, core);
            rect(ctx, x - 3, base - 15, 1, 4, stC);
            rect(ctx, x + 3, base - 15, 1, 4, stD);
            rect(ctx, x - 5, base - 16, 11, 1, stC);
            rect(ctx, x - 4, base - 17, 9, 1, stD);
            rect(ctx, x - 2, base - 18, 5, 1, stD);
            rect(ctx, x, base - 20, 1, 2, stL);
            if (sc > 0.15) rect(ctx, x - 4, base - 17, 9, 1, snow);
        }
    }

    // Halo de luz cálida para tōrō o faroles en la capa ambiental (4 fps).
    function drawLanternGlow(ctx, x, y, r, P, t, seed, boost) {
        if (P.night < 0.28 && !(boost > 0)) return;
        var flick = OPT.noFlash ? 1 : (0.88 + 0.12 * Math.sin(t * 5.2 + seed * 1.7));
        var k = Math.max(P.night, boost || 0) * flick;
        ctx.globalAlpha = 0.16 * k;
        disc(ctx, x, y, Math.round(r * (1 + (boost || 0) * 0.35)), "#ffb860");
        ctx.globalAlpha = 0.32 * k;
        disc(ctx, x, y, Math.max(2, Math.round(r * 0.45)), "#ffe098");
        ctx.globalAlpha = 1;
        rect(ctx, x, y, 1, 1, "#fff6d4");
    }

    // Nube aplanada de pino japonés con sombra, luz y nieve opcional.
    function drawPinePad(ctx, cx, cy, rx, ry, osc, med, luz, sc, snowCol) {
        cx = Math.round(cx); cy = Math.round(cy);
        rx = Math.max(3, Math.round(rx)); ry = Math.max(2, Math.round(ry));
        ell(ctx, cx + 1, cy + 1, rx, ry, osc);
        ell(ctx, cx, cy, rx, Math.max(1, ry - 1), med);
        ell(ctx, cx - Math.max(1, Math.round(rx * 0.2)), cy - Math.max(1, Math.round(ry * 0.35)),
            Math.max(2, Math.round(rx * 0.65)), Math.max(1, Math.round(ry * 0.5)), luz);
        if (sc > 0.15) {
            ell(ctx, cx - 1, cy - Math.max(1, Math.round(ry * 0.55)),
                Math.max(2, Math.round(rx * (0.45 + sc * 0.35))), Math.max(1, Math.round(ry * 0.35)), snowCol);
        }
    }

    // Pino japonés: tronco ligeramente inclinado y pisos de copas planas.
    function drawJapPine(ctx, x, base, h, P, lean, kHaze) {
        var tr = lit([92, 66, 52], P), osc = lit([28, 62, 50], P), med = lit([46, 92, 68], P), luz = lit([82, 132, 84], P);
        if (kHaze) {
            tr = mix(tr, P.haze, kHaze); osc = mix(osc, P.haze, kHaze);
            med = mix(med, P.haze, kHaze); luz = mix(luz, P.haze, kHaze);
        }
        var trC = css(tr), trD = css(mul(tr, 0.68));
        var oscC = css(osc), medC = css(med), luzC = css(luz);
        var sc = P.snowCover, snowCol = css(mix(lit([236, 240, 248], P), P.haze, kHaze || 0));
        var pts = [];
        for (var i = 0; i < h; i++) {
            var u = i / Math.max(1, h - 1);
            var px = Math.round(x + Math.sin(u * 2.2) * h * (lean || 0.2));
            var py = Math.round(base - i);
            var bw = u < 0.45 ? 3 : 2;
            rect(ctx, px - Math.floor(bw / 2), py, bw, 1, trC);
            rect(ctx, px + Math.floor(bw / 2), py, 1, 1, trD);
            pts.push([px, py]);
        }
        for (var k = 0; k < 4; k++) {
            var idx = Math.min(pts.length - 1, Math.floor(h * (0.42 + k * 0.17)));
            var px0 = pts[idx][0], py0 = pts[idx][1];
            var side = k % 2 ? -1 : 1;
            var span = Math.max(5, Math.round(h * (0.42 - k * 0.06)));
            var ex = px0 + side * span;
            // Rama horizontal con ligera subida.
            var steps = Math.max(3, Math.abs(ex - px0));
            for (var s = 0; s <= steps; s++) {
                var f = s / steps;
                rect(ctx, px0 + Math.round((ex - px0) * f), py0 - Math.round(f * 2), 1, 1, trD);
            }
            drawPinePad(ctx, ex, py0 - 3, Math.max(4, span * 0.68), Math.max(2, h * 0.085), oscC, medC, luzC, sc, snowCol);
        }
        var top = pts[pts.length - 1];
        drawPinePad(ctx, top[0], top[1] - 2, Math.max(5, h * 0.3), Math.max(2, h * 0.095), oscC, medC, luzC, sc, snowCol);
    }

    // Cerezo japonés (sakura) con tronco oscuro y nubes rosadas.
    function drawSakura(ctx, x, base, h, P, seed, kHaze) {
        var tr = lit([66, 46, 44], P);
        var pOsc = lit([186, 102, 126], P), pMed = lit([236, 158, 180], P), pLuz = lit([252, 212, 224], P);
        if (kHaze) {
            tr = mix(tr, P.haze, kHaze); pOsc = mix(pOsc, P.haze, kHaze);
            pMed = mix(pMed, P.haze, kHaze); pLuz = mix(pLuz, P.haze, kHaze);
        }
        var trC = css(tr), trD = css(mul(tr, 0.7));
        var sc = P.snowCover, snowCol = css(mix(lit([242, 244, 250], P), P.haze, kHaze || 0));
        var lean = hash2(seed, 1) < 0.5 ? -0.18 : 0.18;
        var topX = x, topY = base - h;
        for (var i = 0; i < Math.round(h * 0.68); i++) {
            var u = i / Math.max(1, h * 0.68);
            var px = Math.round(x + Math.sin(u * 1.9) * h * lean);
            var py = Math.round(base - i);
            var w = u < 0.35 ? 3 : 2;
            rect(ctx, px - 1, py, w, 1, trC);
            rect(ctx, px + w - 1, py, 1, 1, trD);
            topX = px; topY = py;
        }
        var puffs = [
            [-0.36, 0.05, 0.30, 0.16],
            [0.34, 0.08, 0.28, 0.15],
            [-0.18, -0.18, 0.32, 0.17],
            [0.20, -0.15, 0.30, 0.16],
            [0.0, -0.32, 0.34, 0.17]
        ];
        for (var k = 0; k < puffs.length; k++) {
            var pf = puffs[k];
            var cx = topX + Math.round(pf[0] * h + (hash2(seed, k + 10) - 0.5) * 4);
            var cy = topY + Math.round(pf[1] * h);
            drawPinePad(ctx, cx, cy, Math.max(4, pf[2] * h), Math.max(3, pf[3] * h),
                css(pOsc), css(pMed), css(pLuz), sc * 0.7, snowCol);
        }
    }

    // Grulla japonesa de corona roja volando despacio en el cielo.
    function drawCrane(ctx, cr, P, t) {
        var x = Math.round(cr.x), y = Math.round(cr.y + Math.sin(t * 1.4 + cr.ph) * 2.2), d = cr.dir;
        var wh = C([246, 246, 248], P), bk = C([38, 38, 46], P), rd = C([212, 54, 48], P);
        var ph = Math.floor(t * 4.2 + cr.ph) % 4;
        // Cuerpo y cuello estirado.
        rect(ctx, x - 3, y, 7, 2, wh);
        rect(ctx, d > 0 ? x + 4 : x - 7, y - 1, 4, 1, wh);
        rect(ctx, d > 0 ? x + 6 : x - 7, y - 2, 1, 1, rd);
        rect(ctx, d > 0 ? x + 8 : x - 9, y - 1, 2, 1, bk);
        // Patas largas hacia atrás.
        rect(ctx, d > 0 ? x - 7 : x + 4, y + 1, 4, 1, bk);
        // Alas con puntas negras.
        if (ph === 0) {
            rect(ctx, x - 2, y - 3, 5, 3, wh);
            rect(ctx, x - 3, y - 4, 3, 1, bk);
        } else if (ph === 2) {
            rect(ctx, x - 2, y + 2, 5, 2, wh);
            rect(ctx, x - 3, y + 4, 3, 1, bk);
        } else {
            rect(ctx, x - 4, y - 1, 8, 1, wh);
            rect(ctx, d > 0 ? x - 5 : x + 3, y - 1, 2, 1, bk);
        }
    }

    // Reestila a la gente común del motor para que encaje con el paisaje zen (sin bicis ni celulares).
    function restyleFolk(w, st) {
        var R = Math.random, night = w.hour >= 19 || w.hour < 6;
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (p.hz) continue;
            p.hz = 1;
            if (p.bike || p.skate) { p.bike = p.skate = false; p.box = null; p.speed = 6 + R() * 3.5; }
            if (p.jog) { p.jog = false; p.speed = 6.5 + R() * 3; }
            if (p.phone) p.speed /= 0.75;
            p.phone = false; p.balloon = null; p.dog = null;
            p.speed = Math.min(p.speed, 10.5);
            if (p.torch) { p.torch = false; p.hzLamp = true; }
            else if (night && !p.kid && R() < st.lamp) p.hzLamp = true;
            if (p.umbrella) p.umbrella = rgb(pick(R, st.umbrellas));
            p.top = rgb(pick(R, st.tops));
            p.bottom = rgb(pick(R, st.bottoms));
            p.hat = !p.kid && R() < (st.hat || 0);
            p.pack = null; p.scarf = null;
            if (!p.kid && !p.hat && R() < (st.hood || 0)) p.style = 2;
            p.cP = null;
        }
    }

    // Farol de mano para caminantes de noche.
    function drawHzLanterns(ctx, w, P, colCore, colGlow) {
        var night = P.night > 0.35, frame = C([56, 42, 36], P);
        var core = colCore || "#ffe296", glow = colGlow || "#ffb860";
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (!p.hzLamp || p.wave > 0) continue;
            var X = Math.round(p.x) - 2, d = p.dir, hgt = p.kid ? 9 : 13, Y = Math.round(p.y) - hgt + 1;
            var lx = d > 0 ? X + 5 : X - 1, ly = Y + (p.kid ? 5 : 7) + (Math.floor(p.dist / 3) % 2);
            if (night) {
                ctx.globalAlpha = 0.14 * P.night;
                disc(ctx, lx, ly + 2, 6, glow);
                ell(ctx, lx, Math.round(p.y), 7, 1, core);
                ctx.globalAlpha = 1;
            }
            rect(ctx, lx, ly, 1, 1, frame);
            rect(ctx, lx, ly + 1, 1, 2, night ? core : C([218, 178, 110], P));
            rect(ctx, lx, ly + 3, 1, 1, frame);
        }
    }

    // Luciérnagas cálidas en noches serenas (usa today(w) para respetar date=).
    function drawZenFireflies(ctx, w, P, t, y0, y1, n) {
        if (P.night < 0.55 || P.rain > 0.15) return;
        var m = today(w).getMonth();
        var count = (m >= 4 && m <= 8) ? n : Math.max(4, Math.round(n * 0.4));
        for (var i = 0; i < count; i++) {
            if (!OPT.noFlash && hash2(i, Math.floor(t * 1.4 + i)) < 0.42) continue;
            var lx = (hash2(i, 71) * w.W + Math.sin(t * 0.35 + i * 1.3) * 11 + w.W) % w.W;
            var ly = y0 + hash2(i, 73) * Math.max(4, y1 - y0) + Math.sin(t * 0.55 + i * 2.1) * 3;
            ctx.globalAlpha = 0.25 * P.night;
            rect(ctx, lx - 1, ly - 1, 3, 3, "#d8ff78");
            ctx.globalAlpha = 0.9 * P.night;
            rect(ctx, lx, ly, 1, 1, "#f6ffb8");
        }
        ctx.globalAlpha = 1;
    }

    // Pétalos de cerezo y hojas de bambú / arce que flotan con el viento.
    function stepParticles(list, w, dt) {
        for (var i = list.length - 1; i >= 0; i--) {
            var p = list[i];
            p.ph += dt * (1.8 + (p.sp || 2) * 0.08);
            p.x += (p.vx + Math.sin(p.ph) * 4) * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0 || p.y > w.H + 4 || p.x < -10 || p.x > w.W + 10) list.splice(i, 1);
        }
    }

    function drawParticles(ctx, list, P) {
        for (var i = 0; i < list.length; i++) {
            var p = list[i];
            ctx.globalAlpha = clamp(p.life * 1.5, 0, 0.92);
            rect(ctx, p.x, p.y, p.w || 2, p.h || 1, css(lit(p.col, P)));
        }
        ctx.globalAlpha = 1;
    }

    // ---------- criaturas registradas en CRITTERS (prefijo hz) ----------

    // Monje zen con túnica tradicional, farol cálido de noche y paraguas wagasa si llueve.
    function drawHzMonk(ctx, c, P, t) {
        var X = Math.round(c.x) - 2, Y = Math.round(c.y) - 12, d = c.dir;
        var f = c.bow > 0 ? 0 : Math.floor(c.dist / 3) % 4;
        var robe = lit(c.robe, P), robeC = css(robe), robeD = css(mul(robe, 0.72));
        var skin = C(c.skin, P), sash = C(c.sash, P), sandal = C([52, 42, 36], P);
        var night = P.night > 0.35;
        function px(ox, oy, ww, hh, col) {
            var sx = d > 0 ? X + ox : X + (4 - (ox + ww - 1));
            rect(ctx, sx, Y + oy, ww, hh, col);
        }
        // Cabeza (inclinada si saluda con reverencia).
        var bowDy = c.bow > 0 ? 1 : 0;
        var bowDx = c.bow > 0 ? 1 : 0;
        if (c.kasa) {
            var straw = lit([206, 178, 114], P);
            px(bowDx - 1, -1 + bowDy, 7, 1, css(straw));
            px(bowDx, -2 + bowDy, 5, 1, css(mix(straw, [255, 242, 200], 0.2)));
            px(bowDx + 1, -3 + bowDy, 3, 1, css(mul(straw, 0.85)));
        }
        px(1 + bowDx, 0 + bowDy, 3, 2, skin);
        // Túnica larga y faja.
        px(1, 3, 3, 6, robeC);
        px(0, 5, 5, 5, robeC);
        px(1, 5, 3, 1, sash);
        px(0, 8, 1, 2, robeD);
        px(4, 8, 1, 2, robeD);
        // Pies caminando.
        if (f === 0 || f === 2) {
            px(1, 10, 1, 2, robeD); px(3, 10, 1, 2, robeD);
            px(1, 12, 1, 1, sandal); px(3, 12, 1, 1, sandal);
        } else {
            px(2, 10, 2, 2, robeD);
            px(2, 12, 2, 1, sandal);
        }
        // Paraguas wagasa de papel aceitado cuando llueve.
        if (P.rain > 0.25) {
            var umb = lit(c.wagasa, P);
            px(2, -3, 1, 4, C([82, 58, 40], P));
            px(-1, -4, 7, 1, css(mul(umb, 0.78)));
            px(0, -5, 5, 1, css(umb));
            px(1, -6, 3, 1, css(mix(umb, [255, 240, 210], 0.25)));
        }
        // Farol de papel (chochin) de noche o al hacer reverencia.
        if (night || c.bow > 0) {
            var lx = d > 0 ? X + 6 : X - 2;
            var ly = Y + 5 + (f % 2);
            px(4, 4, 2, 1, C([70, 54, 40], P));
            if (night || c.bow > 0) {
                var a = c.bow > 0 ? 0.28 : 0.16 * P.night;
                ctx.globalAlpha = a;
                disc(ctx, lx, ly + 2, c.bow > 0 ? 8 : 6, "#ffb860");
                ell(ctx, lx, Math.round(c.y), 7, 1, "#ffe090");
                ctx.globalAlpha = 1;
            }
            rect(ctx, lx - 1, ly, 3, 1, C([140, 42, 36], P));
            rect(ctx, lx - 1, ly + 1, 3, 2, "#ffe6a0");
            rect(ctx, lx - 1, ly + 3, 3, 1, C([140, 42, 36], P));
        }
    }

    // Garza blanca de orilla (camina, observa el agua, pica o vuela).
    function drawHzHeron(ctx, c, P, t) {
        var x = Math.round(c.x), y = Math.round(c.y), d = c.dir;
        var wh = C([244, 246, 248], P), sh = C([186, 194, 206], P);
        var leg = C([56, 58, 66], P), beak = C([226, 174, 62], P);
        if (c.state === "fly") {
            var ph = Math.floor(t * 6 + c.ph) % 2;
            rect(ctx, x - 3, y - 4, 6, 2, wh);
            rect(ctx, d > 0 ? x + 3 : x - 6, y - 5, 3, 1, wh);
            rect(ctx, d > 0 ? x + 6 : x - 8, y - 5, 2, 1, beak);
            rect(ctx, d > 0 ? x - 6 : x + 3, y - 3, 3, 1, leg);
            if (ph === 0) { rect(ctx, x - 2, y - 7, 5, 3, wh); rect(ctx, x - 1, y - 8, 3, 1, sh); }
            else { rect(ctx, x - 2, y - 2, 5, 2, wh); rect(ctx, x - 1, y, 3, 1, sh); }
            return;
        }
        // Patas largas.
        var step = c.state === "walk" ? (Math.floor(c.dist / 2.5) % 2) : 0;
        rect(ctx, x - 1, y - 4, 1, 4, leg);
        rect(ctx, x + 1 + (step ? d : 0), y - 4, 1, 4, leg);
        // Cuerpo ovalado.
        rect(ctx, x - 2, y - 6, 5, 2, wh);
        rect(ctx, x - 2, y - 5, 5, 1, sh);
        if (c.state === "dip") {
            // Cuello inclinado pescando.
            rect(ctx, d > 0 ? x + 2 : x - 3, y - 6, 2, 2, wh);
            rect(ctx, d > 0 ? x + 3 : x - 4, y - 4, 1, 2, wh);
            rect(ctx, d > 0 ? x + 3 : x - 4, y - 2, 1, 2, beak);
        } else {
            // Cuello erguido en S.
            rect(ctx, d > 0 ? x + 2 : x - 2, y - 9, 1, 4, wh);
            rect(ctx, d > 0 ? x + 2 : x - 3, y - 10, 2, 1, wh);
            rect(ctx, d > 0 ? x + 4 : x - 5, y - 10, 2, 1, beak);
        }
    }

    // Dromedario en pixel art (usado tanto en primer plano como en la caravana de la cresta).
    function drawCamelSprite(ctx, x, base, dir, col, P, step, rider, seated, bob, scaleSmall) {
        var c = lit(col, P), cc = css(c), cd = css(mul(c, 0.72)), cl = css(mix(c, [255, 236, 198], 0.18));
        x = Math.round(x); base = Math.round(base);
        function p(dx, dy, ww, hh, k) {
            var sx = dir > 0 ? x + dx : x - dx - ww + 1;
            rect(ctx, sx, base + dy, ww, hh, k || cc);
        }
        if (scaleSmall) {
            // Versión compacta para la caravana lejana sobre la cresta de la duna.
            var lf = step % 2;
            p(-4, -8, 8, 3, cc);
            p(-2, -10, 4, 2, cl);
            p(4, -10, 1, 4, cc);
            p(5, -12, 2, 2, cc);
            p(7, -12, 1, 1, cd);
            p(-5, -7, 1, 3, cd);
            p(-3 + lf, -5, 1, 5, cc); p(-1 - lf, -5, 1, 5, cd);
            p(2 - lf, -5, 1, 5, cc); p(3 + lf, -5, 1, 5, cd);
            if (rider) {
                p(-1, -13, 2, 3, C(rider, P));
                p(-1, -14, 2, 1, C([242, 234, 214], P));
            }
            return;
        }
        if (seated) {
            p(-6, -5, 12, 4, cc); p(-3, -7, 5, 2, cl); p(5, -8, 2, 4, cc);
            p(6, -10, 3, 2, cc); p(9, -9, 1, 1, cd); p(-6, -1, 12, 1, cd);
            return;
        }
        var f = step % 4, bDy = bob ? -1 : 0;
        p(-6, -12, 12, 4, cc);
        p(-3, -14, 5, 2, cl); p(-2, -15, 3, 1, cl);
        p(-5, -9, 10, 1, cd);
        // Manta de silla colorida.
        p(-3, -13, 6, 2, C([176, 52, 46], P));
        p(-2, -12, 4, 1, C([232, 186, 82], P));
        // Cuello y cabeza.
        p(6, -14 + bDy, 2, 5, cc);
        p(7, -17 + bDy, 2, 3, cc);
        p(8, -18 + bDy, 3, 2, cc);
        p(10, -17 + bDy, 1, 1, cd);
        // Cola.
        p(-7, -11, 1, 4, cd);
        // Patas animadas.
        var l1 = (f === 0 ? -1 : (f === 2 ? 1 : 0));
        var l2 = -l1;
        p(-5 + l1, -8, 1, 8, cc); p(-3 + l2, -8, 1, 8, cd);
        p(3 + l2, -8, 1, 8, cc); p(5 + l1, -8, 1, 8, cd);
        if (rider) {
            p(-1, -19, 3, 5, C(rider, P));
            p(-1, -21, 3, 2, C([242, 234, 214], P));
        }
    }

    // Camello echado junto al campamento: rumia, cabecea, mueve la cola y a veces se levanta.
    // rc = { x, y, dir, col, st: "rest"|"up", head: 0 arriba / 1 mirando al suelo, look, tm, tail, ph }
    function drawRestCamel(ctx, rc, P, t) {
        if (rc.st === "up") {
            drawCamelSprite(ctx, rc.x, rc.y, rc.dir, rc.col, P, 1, null, false, rc.head > 0, false);
            return;
        }
        var c = lit(rc.col, P), cc = css(c), cd = css(mul(c, 0.72)), cl = css(mix(c, [255, 236, 198], 0.18));
        var x = Math.round(rc.x), base = Math.round(rc.y), dir = rc.dir;
        function p(dx, dy, ww, hh, k) {
            rect(ctx, dir > 0 ? x + dx : x - dx - ww + 1, base + dy, ww, hh, k || cc);
        }
        // Respira: la joroba sube un pixel cada pocos segundos.
        var breath = Math.sin(t * 1.3 + rc.ph) > 0.6 ? -1 : 0;
        p(-6, -5, 12, 4, cc); p(-3, -7 + breath, 5, 2 - breath, cl); p(-6, -1, 12, 1, cd);
        // Cola que se sacude de vez en cuando.
        p(-7, -5 + (rc.tail > 0 && Math.floor(t * 6) % 2 ? -1 : 0), 1, 2, cd);
        // Cuello y cabeza: arriba rumiando o abajo olfateando la arena.
        var hy = rc.head > 0 ? 3 : 0, hx = rc.look ? -1 : 0;
        p(5, -8 + hy, 2, 4 - hy, cc);
        p(6 + hx, -10 + hy * 2, 3, 2, cc);
        var chew = Math.floor(t * 3 + rc.ph) % 2;
        p(9 + hx, -9 + hy * 2 + (rc.head > 0 ? 0 : chew), 1, 1, cd);
        // Parpadeo.
        if (Math.sin(t * 0.9 + rc.ph * 3) < 0.96) p(7 + hx, -10 + hy * 2, 1, 1, cd);
    }

    function drawHzCamel(ctx, c, P, t) {
        drawCamelSprite(ctx, c.x, c.y, c.dir, c.col, P, Math.floor(c.dist / 3), c.rider, false, c.bob > 0, false);
    }

    CRITTERS.hzMonk = drawHzMonk;
    CRITTERS.hzHeron = drawHzHeron;
    CRITTERS.hzCamel = drawHzCamel;

    // =========================================================================================
    // ESCENA 1: torii — Santuario de Niebla / Misty Shrine
    // =========================================================================================

    var TORII_FOLK = {
        tops: ["#3c4e6b", "#7a3b42", "#4e6656", "#8c6d4e", "#5b4a6e", "#b89f78", "#2f3a4f"],
        bottoms: ["#282c3a", "#3a322e", "#2d3b38", "#423438"],
        umbrellas: ["#c84238", "#d4a046", "#3d5e8a", "#587856", "#8a4258"],
        lamp: 0.45, hat: 0.25, hood: 0.1
    };

    function createTorii(W, H, seed, opts) {
        var R = rng(seed || 20251115), i, x;
        var w = baseWorld(W, H, opts, "torii");
        w.yW = Math.round(H * 0.62);        // línea del lago
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.87);        // orilla de enfrente (camino de piedra)
        w.wBot = w.yP;
        w.ground = w.yP + 2;
        w.hero = Math.round(W * 0.50);      // puerta torii en el centro
        w.crowd = 5;

        // Monte Fuji y cordilleras brumosas al fondo.
        var fujiX = Math.round(w.hero - Math.min(W * 0.04, 18));
        var fujiPeak = Math.round(H * 0.22);
        var fujiSpan = Math.max(Math.round(H * 0.56), Math.round(W * 0.28));
        w.fuji = { x: fujiX, top: fujiPeak, span: fujiSpan };

        w.ranges = [
            makeRidge(R, W, w.yW, H * 0.26, H * 0.12, Math.max(3, Math.round(W / 130) + 2), 0.55, 1.8),
            makeRidge(R, W, w.yW, H * 0.15, H * 0.06, Math.max(3, Math.round(W / 100) + 2), 0.38, 1.2),
            makeRidge(R, W, w.yW, H * 0.08, H * 0.03, Math.max(4, Math.round(W / 80) + 2), 0.26, 0.9)
        ];
        // Incorpora el perfil volcánico suave del monte Fuji en la cordillera trasera.
        w.fujiProf = [];
        for (x = 0; x < W; x++) {
            var u = Math.abs(x - fujiX) / fujiSpan;
            var fy = w.yW;
            if (u < 1.15) {
                var crater = u < 0.09 ? 0.04 * (1 - u / 0.09) : 0;
                var hCurve = Math.exp(-Math.pow(u * 1.95, 1.55)) - crater;
                fy = Math.round(w.yW - (w.yW - fujiPeak) * clamp(hCurve, 0, 1));
            }
            w.fujiProf.push(fy);
        }
        w.snowLine = Math.round(fujiPeak + (w.yW - fujiPeak) * 0.36);

        // Árboles en la cresta de las colinas.
        w.ridgeTrees = [];
        for (x = ri(R, 0, 4); x < W; x += ri(R, 4, 8)) {
            if (R() < 0.65) w.ridgeTrees.push({ x: x, h: ri(R, 4, 8) });
        }

        // Pagoda lejana en la colina izquierda (cuando hay ancho).
        w.farPagoda = W >= 220 ? { x: Math.round(W * 0.16), y: w.ranges[1][Math.round(W * 0.16)] + 2 } : null;

        // Puerta Torii central (proporcional a H y segura en pantallas angostas).
        var tHalf = Math.min(Math.round(H * 0.115), Math.round(W * 0.24));
        var tH = Math.round(H * 0.32);
        var tBase = Math.round(w.yW + (w.yP - w.yW) * 0.56);
        w.torii = { cx: w.hero, base: tBase, half: tHalf, h: tH, top: tBase - tH, pulse: 0 };

        // Orilla izquierda con pabellón de santuario (si cabe sin chocar con el torii).
        var leftEnd = Math.min(Math.round(W * 0.34), w.hero - tHalf - 16);
        w.leftShore = leftEnd >= 28 ? { end: leftEnd, y: w.yW - 5 } : null;
        w.shrine = leftEnd >= 84 ? {
            x: Math.max(8, Math.round(leftEnd * 0.16)),
            w: Math.min(Math.round(H * 0.34), leftEnd - 24),
            y: w.yW - 7,
            seed: ri(R, 1, 999)
        } : null;

        // Islote rocoso a la derecha con pino japonés y tōrō.
        var rightStart = Math.max(Math.round(W * 0.72), w.hero + tHalf + 18);
        w.islet = (W - rightStart) >= 36 ? {
            x0: rightStart, x1: Math.min(W - 4, rightStart + Math.round(W * 0.22)),
            cx: Math.round((rightStart + Math.min(W - 4, rightStart + Math.round(W * 0.22))) / 2),
            y: w.yW
        } : null;

        // Linternas de piedra tōrō en orilla y primer plano.
        w.toros = [];
        if (w.leftShore) {
            w.toros.push({ x: Math.max(10, leftEnd - 14), y: w.yW - 4, s: 0.75, seed: ri(R, 1, 99) });
        }
        if (w.islet) {
            w.toros.push({ x: w.islet.x0 + 10, y: w.yW - 2, s: 0.75, seed: ri(R, 1, 99) });
        }
        // Un tōrō en el andador de enfrente cerca del torii (se ve incluso en teléfono vertical).
        var fgToroX = clamp(w.hero - tHalf - 10, 12, W - 12);
        w.toros.push({ x: fgToroX, y: w.yP + 4, s: 1.0, seed: ri(R, 1, 99), front: true });
        if (W >= 260) {
            w.toros.push({ x: clamp(w.hero + tHalf + 24, 12, W - 12), y: w.yP + 4, s: 1.0, seed: ri(R, 1, 99), front: true });
        }

        // Silueta contra el cielo: Fuji, cordilleras y árboles de cresta.
        w.sky = [];
        for (x = 0; x < W; x++) {
            w.sky.push(Math.min(w.fujiProf[x], w.ranges[0][x], w.ranges[1][x], w.ranges[2][x]));
        }
        for (i = 0; i < w.ridgeTrees.length; i++) {
            var rt = w.ridgeTrees[i];
            for (var dx = -2; dx <= 2; dx++) {
                skyMin(w, rt.x + dx, w.ranges[2][clamp(rt.x, 0, W - 1)] - rt.h + Math.abs(dx) * 2);
            }
        }
        if (w.shrine) {
            for (x = w.shrine.x - 6; x <= w.shrine.x + w.shrine.w + 6; x++) skyMin(w, x, w.shrine.y - 34);
        }

        genSky(w, R);

        w.waterLines = [];
        for (var y = w.yW + 2; y < w.yP - 1; y += 2) {
            for (i = 0; i < Math.max(2, Math.round(W / 34)); i++) {
                w.waterLines.push({ x: ri(R, 0, W - 1), y: y, len: ri(R, 3, 12), light: R() < 0.5 });
            }
        }

        // Juncos y rocas de primer plano.
        w.fgRocks = [
            { x: Math.round(W * 0.05), w: Math.round(Math.min(W * 0.16, 62)), h: Math.round(H * 0.075) },
            { x: Math.round(W * 0.94), w: Math.round(Math.min(W * 0.15, 58)), h: Math.round(H * 0.07) }
        ];
        w.reeds = [];
        var rZones = [[Math.round(W * 0.14), Math.round(W * 0.28)], [Math.round(W * 0.72), Math.round(W * 0.86)]];
        if (W < 200) rZones = [[4, Math.round(W * 0.24)], [Math.round(W * 0.76), W - 4]];
        for (var rz = 0; rz < rZones.length; rz++) {
            for (x = rZones[rz][0]; x < rZones[rz][1]; x += 3) {
                w.reeds.push({
                    x: x, h: ri(R, Math.round(H * 0.045), Math.round(H * 0.085)),
                    lean: (R() - 0.5) * 0.45, iris: R() < 0.22
                });
            }
        }

        // Carriles del paseo de piedra al frente.
        w.lanes = [];
        for (y = w.yP + 8; y < H - 3; y += 6) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        initLife(w, R);
        w.critters = [];
        w.hz = {
            rc: undefined, rcOk: false, waterC: [90, 142, 168], waterD: [46, 82, 118],
            boats: [], koi: [], cranes: [], petals: [],
            tBoat: 2, tCrane: 6, tPetal: 0.4, tKoiJump: 4
        };

        // Carpas koi iniciales bajo el agua cerca del torii.
        var koiCols = [[236, 108, 48], [244, 236, 224], [228, 72, 46], [244, 186, 66]];
        for (i = 0; i < Math.max(4, Math.round(W / 95)); i++) {
            w.hz.koi.push({
                x: clamp(w.hero + (R() - 0.5) * Math.min(W * 0.7, 220), 16, W - 16),
                y: ri(R, w.torii.base + 2, Math.max(w.torii.base + 4, w.yP - 5)),
                dir: R() < 0.5 ? 1 : -1,
                speed: 3.5 + R() * 4.5,
                col: pick(R, koiCols),
                ph: R() * 6,
                jump: 0, jumpH: 0, jumpX: 0, jumpY: 0
            });
        }
        // Una garza blanca en la orilla.
        w.critters.push({
            kind: "hzHeron",
            x: clamp(w.hero + tHalf + 14, 14, W - 14),
            y: w.yP + 2, dir: -1, state: "idle", tm: 3 + R() * 4, dist: 0, ph: R() * 6, tx: 0, ty: 0
        });
        // Dos monjes del santuario paseando tranquilos.
        var monkRobes = [[188, 92, 44], [64, 72, 92], [116, 78, 56]];
        var wagasaCols = [[196, 56, 44], [216, 164, 62], [58, 86, 126]];
        for (i = 0; i < (W >= 240 ? 2 : 1); i++) {
            w.critters.push({
                kind: "hzMonk",
                x: ri(R, 14, W - 14),
                y: pick(R, w.lanes),
                dir: R() < 0.5 ? 1 : -1,
                speed: 4.5 + R() * 2.5,
                dist: R() * 10,
                robe: pick(R, monkRobes),
                sash: [218, 186, 114],
                skin: [236, 198, 168],
                wagasa: pick(R, wagasaCols),
                kasa: R() < 0.55,
                bow: 0
            });
        }
        // Una barca tradicional ya navegando suavemente.
        w.hz.boats.push({
            x: Math.round(W * 0.25),
            y: Math.round(w.yW + (w.torii.base - w.yW) * 0.55),
            dir: 1, speed: 3.8 + R() * 1.5, ph: R() * 6, glow: 0
        });

        return w;
    }

    function tintTorii(P, w) {
        // Suaviza hacia bruma azul-violeta en la alborada y noche tranquila.
        if (P.hour >= 5 && P.hour <= 8.5) {
            P.hor = mix(P.hor, [242, 186, 168], 0.14);
        }
        if (P.night > 0.7) {
            P.top = mix(P.top, [10, 16, 42], 0.25);
        }
    }

    function drawToriiBackdrop(ctx, w, P, hour) {
        var W = w.W, yW = w.yW, x, i;
        var sun = sunPos(w, hour);
        var side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) * (1 - P.rain) : 0;
        var sc = P.snowCover;
        var snow = lit([244, 246, 252], P), snowS = mix(lit([194, 206, 232], P), P.haze, 0.25);

        // Monte Fuji y cordillera trasera.
        var fujiBase = mix(lit([120, 132, 166], P), P.haze, 0.48);
        var fujiL = mix(fujiBase, [255, 236, 214], 0.14), fujiD = mul(fujiBase, 0.82);
        var sLine = w.snowLine + Math.round(sc * (yW - w.snowLine) * 0.55);
        for (x = 0; x < W; x++) {
            var r0 = w.ranges[0][x], fy = w.fujiProf[x];
            if (r0 < yW) {
                var amt0 = w.ranges[0].face[x] * side;
                var c0 = amt0 > 0.2 ? fujiL : (amt0 < -0.2 ? fujiD : fujiBase);
                rect(ctx, x, r0, 1, yW - r0, css(c0));
            }
            if (fy < yW) {
                var fSide = (x < w.fuji.x ? 1 : -1) * side;
                var fc = fSide > 0.15 ? fujiL : (fSide < -0.15 ? fujiD : fujiBase);
                rect(ctx, x, fy, 1, yW - fy, css(fc));
                var sl = sLine + Math.round(4 * Math.sin(x * 0.16) + 2 * Math.sin(x * 0.37));
                if (fy < sl) {
                    rect(ctx, x, fy, 1, sl - fy, css(fSide < -0.15 ? snowS : snow));
                }
            }
        }
        drawFogBand(ctx, w, P, yW, Math.round(yW * 0.34), 0.18 + P.fog * 0.35);

        // Dos colinas boscosas con bruma entre capas.
        var hillCols = [[94, 126, 132], [62, 98, 94]];
        var hazes = [0.36, 0.20];
        for (var d = 1; d <= 2; d++) {
            var top = w.ranges[d];
            var hc = mix(lit(hillCols[d - 1], P), P.haze, hazes[d - 1]);
            var hL = mix(hc, [220, 238, 224], 0.14), hD = mul(hc, 0.82);
            if (sc > 0.2) hc = mix(hc, mix(lit([226, 232, 244], P), P.haze, hazes[d - 1]), (sc - 0.2) * 0.55);
            for (x = 0; x < W; x++) {
                var t0 = top[x];
                var col = top.face[x] * side > 0.25 ? hL : (top.face[x] * side < -0.25 ? hD : hc);
                rect(ctx, x, t0, 1, yW - t0, css(col));
            }
            if (d === 1 && w.farPagoda) {
                // Pagoda lejana sobre la colina izquierda.
                var fp = w.farPagoda;
                var fpWall = css(mix(lit([152, 74, 62], P), P.haze, 0.4));
                var fpRoof = css(mix(lit([66, 78, 92], P), P.haze, 0.38));
                var fpWin = P.night > 0.35 ? "#ffd488" : css(mix(lit([76, 62, 68], P), P.haze, 0.35));
                for (var tier = 0; tier < 3; tier++) {
                    var tw = 12 - tier * 2, ty = fp.y - 6 - tier * 6;
                    rect(ctx, fp.x - Math.floor(tw / 2) + 1, ty + 2, tw - 2, 4, fpWall);
                    rect(ctx, fp.x - 1, ty + 3, 2, 2, fpWin);
                    rect(ctx, fp.x - Math.floor(tw / 2) - 1, ty, tw + 2, 2, fpRoof);
                }
                rect(ctx, fp.x, fp.y - 25, 1, 5, fpRoof);
            }
            if (d === 2) {
                var tc = css(mul(hc, 0.84));
                for (i = 0; i < w.ridgeTrees.length; i++) {
                    var rt = w.ridgeTrees[i], ry = top[clamp(rt.x, 0, W - 1)];
                    for (var r = 0; r < rt.h; r++) {
                        var hw = Math.floor(r * 0.35);
                        rect(ctx, rt.x - hw, ry - rt.h + r, hw * 2 + 1, 1, tc);
                    }
                }
            }
            drawFogBand(ctx, w, P, yW, Math.round(yW * 0.22), (d === 1 ? 0.14 : 0.08) + P.fog * 0.3);
        }

        // Orilla izquierda con pabellón de santuario, pinos y cerezo.
        if (w.leftShore) {
            var le = w.leftShore.end;
            var grass = mix(lit([92, 128, 82], P), lit([236, 240, 248], P), clamp(sc * 0.9, 0, 0.85));
            var stone = lit([156, 152, 144], P);
            for (x = 0; x < le; x++) {
                var slope = Math.max(0, Math.round((x - le * 0.72) * 0.28));
                var sy = yW - 8 + slope + Math.round(Math.sin(x * 0.09) * 1.2);
                if (sy < yW) {
                    rect(ctx, x, sy, 1, yW - sy, css(grass));
                    rect(ctx, x, sy, 1, 1, css(mix(grass, [220, 236, 170], 0.22)));
                }
            }
            // Muro de piedra al borde del lago.
            rect(ctx, 0, yW - 2, Math.max(8, le - 8), 3, css(stone));
            rect(ctx, 0, yW - 2, Math.max(8, le - 8), 1, css(mix(stone, [255, 255, 255], 0.18)));
            for (x = 4; x < le - 10; x += 6) rect(ctx, x, yW - 1, 1, 2, css(mul(stone, 0.74)));

            drawJapPine(ctx, 12, yW - 7, Math.round(w.H * 0.16), P, 0.22, 0.08);
            if (w.shrine) drawShrinePavilion(ctx, w.shrine, P, hour);
            if (le >= 60) drawSakura(ctx, Math.max(24, le - 22), yW - 6, Math.round(w.H * 0.12), P, 17, 0.06);
        }

        // Islote rocoso a la derecha con pino japonés y cerezo.
        if (w.islet) {
            var isl = w.islet, iw = isl.x1 - isl.x0;
            var rk = lit([138, 136, 134], P), rkD = css(mul(rk, 0.72)), rkL = css(mix(rk, [230, 230, 224], 0.2));
            for (x = isl.x0; x <= isl.x1; x++) {
                var iu = (x - isl.cx) / Math.max(1, iw / 2);
                var ih = Math.round(8 * Math.max(0, 1 - iu * iu) + hash2(x >> 1, 11) * 2);
                if (ih > 0) {
                    rect(ctx, x, yW - ih, 1, ih + 1, iu > 0.2 ? rkD : css(rk));
                    rect(ctx, x, yW - ih, 1, 1, sc > 0.2 ? C([236, 240, 248], P) : rkL);
                }
            }
            drawJapPine(ctx, isl.cx + 2, yW - 6, Math.round(w.H * 0.145), P, -0.25, 0.08);
            if (iw >= 60) drawSakura(ctx, isl.x1 - 14, yW - 4, Math.round(w.H * 0.105), P, 29, 0.08);
        }

        // Tōrō de la orilla lejana.
        for (i = 0; i < w.toros.length; i++) {
            if (!w.toros[i].front) drawToro(ctx, w.toros[i].x, w.toros[i].y, P, w.toros[i].s);
        }
    }

    // Pabellón de santuario Shinto en la orilla izquierda.
    function drawShrinePavilion(ctx, s, P, hour) {
        var x = s.x, base = s.y, sw = s.w;
        var red = lit([196, 60, 42], P), redC = css(red), redD = css(mul(red, 0.7)), redL = css(mix(red, [255, 200, 170], 0.22));
        var wood = C([92, 62, 48], P), stone = lit([166, 162, 154], P);
        var roof = lit([66, 86, 98], P), roofC = css(roof), roofL = css(mix(roof, [210, 228, 236], 0.28)), roofD = css(mul(roof, 0.62));
        var sc = P.snowCover, snowCol = C([238, 242, 250], P);
        var occ = occupancy(hour);
        var night = P.night > 0.3;

        // Plataforma de piedra y escalones.
        rect(ctx, x - 4, base - 3, sw + 8, 3, css(stone));
        rect(ctx, x - 4, base - 3, sw + 8, 1, css(mix(stone, [255, 255, 255], 0.22)));
        rect(ctx, x + Math.floor(sw / 2) - 5, base - 3, 10, 3, css(mix(stone, [255, 255, 255], 0.15)));

        // Muro de madera, pilares rojos y celosías shoji.
        rect(ctx, x, base - 19, sw, 16, wood);
        var step = 12;
        for (var k = 0; k <= sw; k += step) {
            var px = x + Math.min(k, sw - 2);
            rect(ctx, px, base - 19, 2, 16, redC);
            rect(ctx, px + 1, base - 19, 1, 16, redD);
            if (k + step <= sw) {
                var on = night && hash2(s.seed + k, Math.floor(hour * 2)) < occ + 0.2;
                var shoji = on ? "#ffd68a" : C([226, 218, 198], P);
                rect(ctx, px + 3, base - 16, step - 4, 10, shoji);
                rect(ctx, px + 3, base - 11, step - 4, 1, wood);
                rect(ctx, px + Math.floor(step / 2) + 1, base - 16, 1, 10, wood);
            }
        }
        rect(ctx, x, base - 20, sw, 1, redL);

        // Tejado doble curvo con remates dorados.
        drawCurvedRoof(ctx, x - 3, x + sw + 3, base - 30, 10, roofC, roofL, roofD, 4, sc, snowCol);
        if (sw >= 56) {
            rect(ctx, x + 16, base - 32, sw - 32, 2, redD);
            drawCurvedRoof(ctx, x + 14, x + sw - 14, base - 39, 7, roofC, roofL, roofD, 3, sc, snowCol);
            var gold = C([220, 182, 92], P);
            rect(ctx, x + 14, base - 41, 2, 2, gold);
            rect(ctx, x + sw - 16, base - 41, 2, 2, gold);
        }
    }

    // Puerta Torii icónica bermellón en el lago.
    function drawToriiGate(ctx, T, P, forRefl) {
        var cx = T.cx, base = T.base, half = T.half, top = T.top;
        var red = lit([216, 56, 38], P), redC = css(red), redL = css(mix(red, [255, 168, 128], 0.28)), redD = css(mul(red, 0.68));
        var blk = lit([38, 36, 44], P), blkC = css(blk), blkL = css(mix(blk, [160, 158, 174], 0.28));
        var gold = C([214, 176, 84], P);
        var sc = P.snowCover, snowCol = C([240, 244, 252], P);
        var pw = Math.max(4, Math.round(half * 0.19));
        var kasagiHalf = Math.round(half * 1.56);
        var nukiHalf = Math.round(half * 1.30);
        var nukiY = top + Math.round(T.h * 0.23);

        // Dos pilares principales con bases de piedra negra (nemaki).
        var pxs = [cx - half - Math.floor(pw / 2), cx + half - Math.floor(pw / 2)];
        for (var i = 0; i < 2; i++) {
            var px = pxs[i];
            rect(ctx, px, top + 6, pw, base - top - 6, redC);
            rect(ctx, px, top + 6, 1, base - top - 6, redL);
            rect(ctx, px + pw - 1, top + 6, 1, base - top - 6, redD);
            var bh = Math.max(5, Math.round(T.h * 0.08));
            rect(ctx, px - 1, base - bh, pw + 2, bh, blkC);
            rect(ctx, px - 1, base - bh, pw + 2, 1, blkL);
        }

        // Viga superior kasagi (negra con puntas curvadas hacia arriba) y shimaki bermellón.
        rect(ctx, cx - kasagiHalf, top, kasagiHalf * 2 + 1, 3, blkC);
        rect(ctx, cx - kasagiHalf, top + 3, kasagiHalf * 2 + 1, 1, blkL);
        var tip = Math.max(6, Math.round(kasagiHalf * 0.18));
        for (var k = 0; k < tip; k++) {
            var lift = Math.floor((tip - k) / 2.6);
            rect(ctx, cx - kasagiHalf - 2 + k, top - lift, 1, 3, blkC);
            rect(ctx, cx + kasagiHalf + 2 - k, top - lift, 1, 3, blkC);
        }
        var shHalf = kasagiHalf - 3;
        rect(ctx, cx - shHalf, top + 4, shHalf * 2 + 1, 4, redC);
        rect(ctx, cx - shHalf, top + 4, shHalf * 2 + 1, 1, redL);
        rect(ctx, cx - shHalf, top + 7, shHalf * 2 + 1, 1, redD);

        // Nieve sobre la viga superior.
        if (sc > 0.12 && !forRefl) {
            rect(ctx, cx - kasagiHalf + 2, top - 1, kasagiHalf * 2 - 3, sc > 0.55 ? 2 : 1, snowCol);
        }

        // Viga inferior (nuki) y placa central (gakuzuka).
        rect(ctx, cx - nukiHalf, nukiY, nukiHalf * 2 + 1, 3, redC);
        rect(ctx, cx - nukiHalf, nukiY, nukiHalf * 2 + 1, 1, redL);
        rect(ctx, cx - nukiHalf, nukiY + 2, nukiHalf * 2 + 1, 1, redD);
        var plH = Math.max(7, nukiY - (top + 8));
        rect(ctx, cx - 4, top + 8, 9, plH, blkC);
        rect(ctx, cx - 2, top + 10, 5, Math.max(3, plH - 4), C([56, 52, 66], P));
        rect(ctx, cx - 1, top + 11, 3, Math.max(2, plH - 6), gold);

        // Dos faroles colgando bajo el nuki.
        var lOff = Math.round(half * 0.54);
        var on = P.night > 0.3 || T.pulse > 0;
        var lCol = on ? "#ffdc94" : C([232, 222, 198], P);
        for (var s = -1; s <= 1; s += 2) {
            var lx = cx + s * lOff;
            rect(ctx, lx, nukiY + 3, 1, 4, blkC);
            rect(ctx, lx - 2, nukiY + 7, 5, 6, lCol);
            rect(ctx, lx - 2, nukiY + 7, 5, 1, redD);
            rect(ctx, lx - 2, nukiY + 12, 5, 1, redD);
        }
    }

    function drawTorii(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, yP = w.yP, hour = P.hour, i, x, y;
        ctx.clearRect(0, 0, W, H);

        drawToriiBackdrop(ctx, w, P, hour);

        // Agua calma del lago con reflejo del Fuji, colinas y santuario.
        var lake = mix(P.water, [52, 114, 134], 0.28 * P.amb);
        var lakeD = mix(P.waterDeep, [32, 74, 102], 0.24 * P.amb);
        w.hz.waterC = lake; w.hz.waterD = lakeD;
        for (y = yW; y < yP; y += 2) {
            rect(ctx, 0, y, W, 2, css(mix(lake, lakeD, (y - yW) / Math.max(1, yP - yW))));
        }

        // Reflejo del fondo (detrás de los pilares del torii).
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, yW, W, yP - yW);
        ctx.clip();
        ctx.globalAlpha = 0.34 * (1 - P.rain * 0.35);
        ctx.translate(0, 2 * w.axis + 1);
        ctx.scale(1, -1);
        drawToriiBackdrop(ctx, w, P, hour);
        ctx.restore();
        ctx.globalAlpha = 0.42 + 0.16 * P.night;
        for (y = yW; y < yP; y += 2) {
            rect(ctx, 0, y, W, 2, css(mix(lake, lakeD, (y - yW) / Math.max(1, yP - yW))));
        }

        // Reflejo estático del torii debajo de su base (y también precarga lienzo ondulante).
        var T = w.torii;
        var rh = yP - T.base;
        if (rh > 2) {
            if (w.hz.rc === undefined) w.hz.rc = offscreen(W, rh);
            var rc = w.hz.rc;
            if (rc) {
                var rctx = rc.getContext("2d");
                rctx.clearRect(0, 0, W, rh);
                rctx.save();
                rctx.translate(0, 2 * T.base - T.base);
                rctx.scale(1, -1);
                drawToriiGate(rctx, T, P, true);
                rctx.restore();
                rctx.globalCompositeOperation = "source-atop";
                for (y = 0; y < rh; y += 2) {
                    rctx.globalAlpha = 0.32 + 0.45 * (y / rh);
                    rctx.fillStyle = css(mix(lake, lakeD, clamp((T.base + y - yW) / Math.max(1, yP - yW), 0, 1)));
                    rctx.fillRect(0, y, W, 2);
                }
                rctx.globalAlpha = 1;
                rctx.globalCompositeOperation = "source-over";
                w.hz.rcOk = true;
            } else {
                w.hz.rcOk = false;
                ctx.save();
                ctx.beginPath();
                ctx.rect(0, T.base, W, rh);
                ctx.clip();
                ctx.globalAlpha = 0.32;
                ctx.translate(0, 2 * T.base);
                ctx.scale(1, -1);
                drawToriiGate(ctx, T, P, true);
                ctx.restore();
                ctx.globalAlpha = 1;
            }
        }

        // Líneas sutiles del agua.
        ctx.globalAlpha = 0.32;
        var wl = css(mix(lake, [255, 255, 255], 0.25)), wd = css(mul(lakeD, 0.8));
        for (i = 0; i < w.waterLines.length; i++) {
            var l = w.waterLines[i];
            rect(ctx, l.x, l.y, l.len, 1, l.light ? wl : wd);
        }
        ctx.globalAlpha = 1;

        // Neblina suave sobre el agua.
        if (P.fog > 0.02) {
            drawFogBand(ctx, w, P, yP, Math.round((yP - yW) * 0.9), 0.42 * P.fog);
        }

        // Puerta Torii erguida sobre el agua.
        drawToriiGate(ctx, T, P, false);

        // Orilla de enfrente: muro de piedra musgoso y sendero zen con lajas.
        var sc = P.snowCover, snowC = lit([236, 240, 248], P);
        var stone = mix(lit([156, 152, 142], P), snowC, sc * 0.65);
        var path = mix(lit([184, 174, 152], P), snowC, sc * 0.72);
        var moss = mix(lit([84, 118, 76], P), snowC, sc * 0.85);
        rect(ctx, 0, yP, W, 3, css(stone));
        rect(ctx, 0, yP, W, 1, css(mix(stone, [255, 255, 255], 0.16)));
        for (x = 3; x < W; x += 8) rect(ctx, x, yP + 1, 1, 2, css(mul(stone, 0.74)));
        rect(ctx, 0, yP + 3, W, H - yP - 3, css(path));
        rect(ctx, 0, yP + 3, W, 2, css(moss));
        // Lajas zen en el andador.
        var slab = css(mix(path, [255, 250, 238], 0.12)), slabD = css(mul(path, 0.86));
        for (x = 4; x < W; x += 14) {
            var sy = yP + 8 + ((x / 14) % 2) * 5;
            if (sy + 3 < H) {
                rect(ctx, x, sy, 10, 3, slab);
                rect(ctx, x, sy + 3, 10, 1, slabD);
            }
        }

        // Tōrō de primer plano.
        for (i = 0; i < w.toros.length; i++) {
            if (w.toros[i].front) drawToro(ctx, w.toros[i].x, w.toros[i].y, P, w.toros[i].s);
        }
    }

    function drawToriiFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x;
        var sc = P.snowCover, snowCol = C([238, 242, 250], P);

        // Rama de pino japonés arriba a la izquierda (en la esquina, sin tapar el torii).
        var tr = C([70, 52, 44], P);
        var osc = C([24, 54, 46], P), med = C([38, 80, 62], P), luz = C([70, 116, 80], P);
        var spanL = Math.min(Math.round(W * 0.24), 90);
        for (x = 0; x < spanL; x++) {
            var by = Math.round(H * 0.06 + Math.sin(x * 0.05) * 3 + x * 0.06);
            rect(ctx, x, by, 2, 2, tr);
        }
        drawPinePad(ctx, spanL * 0.25, H * 0.05, Math.max(8, spanL * 0.26), 5, osc, med, luz, sc, snowCol);
        drawPinePad(ctx, spanL * 0.62, H * 0.08, Math.max(7, spanL * 0.24), 5, osc, med, luz, sc, snowCol);
        drawPinePad(ctx, spanL * 0.92, H * 0.11, Math.max(6, spanL * 0.18), 4, osc, med, luz, sc, snowCol);

        // Rama de cerezo o arce rojo arriba a la derecha (según la estación).
        var m = today(w).getMonth();
        var autumn = m >= 8 && m <= 10;
        var f1 = C(autumn ? [196, 56, 42] : [206, 114, 138], P);
        var f2 = C(autumn ? [228, 102, 56] : [242, 166, 188], P);
        var f3 = C(autumn ? [242, 146, 72] : [254, 214, 226], P);
        var spanR = Math.min(Math.round(W * 0.22), 82);
        for (x = 0; x < spanR; x++) {
            var ry = Math.round(H * 0.04 + Math.sin(x * 0.06) * 2 + x * 0.07);
            rect(ctx, W - 1 - x, ry, 2, 1, tr);
        }
        drawPinePad(ctx, W - spanR * 0.25, H * 0.05, Math.max(7, spanR * 0.25), 5, f1, f2, f3, sc * 0.6, snowCol);
        drawPinePad(ctx, W - spanR * 0.66, H * 0.09, Math.max(6, spanR * 0.22), 4, f1, f2, f3, sc * 0.6, snowCol);

        // Rocas musgosas y juncos con lirios en el borde inferior.
        var rk = lit([112, 110, 114], P), rkC = css(rk), rkD = css(mul(rk, 0.7)), rkL = css(mix(rk, [210, 212, 206], 0.22));
        for (i = 0; i < w.fgRocks.length; i++) {
            var r = w.fgRocks[i];
            ell(ctx, r.x, H + 2, r.w * 0.5, r.h, rkD);
            ell(ctx, r.x - 2, H + 1, r.w * 0.44, Math.max(2, r.h - 2), rkC);
            ell(ctx, r.x - 4, H - Math.round(r.h * 0.35), r.w * 0.26, Math.max(1, r.h * 0.35), sc > 0.2 ? snowCol : rkL);
        }
        var reedC = C([66, 108, 66], P), reedL = C([112, 152, 86], P), irisC = C([144, 96, 204], P), irisL = C([202, 164, 240], P);
        for (i = 0; i < w.reeds.length; i++) {
            var rd = w.reeds[i];
            for (var s = 0; s < rd.h; s++) {
                var rx = Math.round(rd.x + rd.lean * s);
                rect(ctx, rx, H - 1 - s, 1, 1, s > rd.h - 3 ? reedL : reedC);
            }
            if (rd.iris && sc < 0.35) {
                var fx = Math.round(rd.x + rd.lean * rd.h), fy = H - 1 - rd.h;
                rect(ctx, fx - 1, fy - 1, 3, 2, irisC);
                rect(ctx, fx, fy - 2, 1, 1, irisL);
            }
        }
    }

    function drawToriiAmbient(ctx, w, P, t) {
        var W = w.W, T = w.torii, yP = w.yP, i;

        // Reflejo ondulante del torii estrictamente por debajo de su base (no tapa los pilares).
        if (w.hz.rc && w.hz.rcOk) {
            var rh = yP - T.base, rough = 1 + P.rain * 1.4;
            for (var r = 0; r < rh; r++) {
                var k = r / Math.max(1, rh);
                var amp = (0.6 + 1.8 * k) * rough;
                var dx = Math.round(Math.sin(t * 1.6 + r * 0.85) * amp * (0.7 + 0.3 * Math.sin(t * 0.5 + r * 0.22)));
                ctx.globalAlpha = 0.52 * (1 - k * 0.45) * (1 - P.rain * 0.35);
                ctx.drawImage(w.hz.rc, 0, r, W, 1, dx, T.base + r, W, 1);
            }
            ctx.globalAlpha = 1;
        }

        // Ondas suaves alrededor de los dos pilares del torii.
        var ringCol = css(mix(w.hz.waterC, [255, 255, 255], 0.48));
        var lOff = Math.round(T.half * 0.54), nukiY = T.top + Math.round(T.h * 0.23);
        for (var s = -1; s <= 1; s += 2) {
            var px = T.cx + s * T.half;
            var ph = (t * 0.45 + (s > 0 ? 0.5 : 0)) % 1;
            var rr = Math.round(4 + ph * (T.pulse > 0 ? 11 : 7));
            ctx.globalAlpha = (1 - ph) * (T.pulse > 0 ? 0.65 : 0.4);
            rect(ctx, px - rr, T.base + 1, rr * 2 + 1, 1, ringCol);
            rect(ctx, px - Math.round(rr * 0.7), T.base + 2, Math.round(rr * 1.4) + 1, 1, ringCol);
            ctx.globalAlpha = 1;

            // Halo cálido de los faroles colgantes del torii y su reflejo en el agua.
            var lx = T.cx + s * lOff, ly = nukiY + 10;
            drawLanternGlow(ctx, lx, ly, 9, P, t, 3 + s, T.pulse > 0 ? 0.9 : 0);
            if (P.night > 0.3 || T.pulse > 0) {
                var reflY = T.base + Math.round((T.base - ly) * 0.45);
                if (reflY < yP - 2) {
                    var sh = Math.round(Math.sin(t * 2.2 + s) * 1.5);
                    ctx.globalAlpha = 0.26 * Math.max(P.night, T.pulse > 0 ? 0.85 : 0);
                    rect(ctx, lx - 3 + sh, reflY, 7, 1, "#ffca72");
                    rect(ctx, lx - 2 - sh, reflY + 2, 5, 1, "#ffe098");
                    ctx.globalAlpha = 1;
                }
            }
        }

        // Halos de los tōrō y del pabellón de santuario.
        for (i = 0; i < w.toros.length; i++) {
            var tr = w.toros[i];
            drawLanternGlow(ctx, tr.x, tr.y - (tr.s < 0.85 ? 10 : 13), tr.s < 0.85 ? 7 : 10, P, t, tr.seed, 0);
        }
        if (w.shrine && P.night > 0.35) {
            ctx.globalAlpha = 0.14 * P.night;
            ell(ctx, w.shrine.x + w.shrine.w * 0.5, w.yW + 5, w.shrine.w * 0.48, 3, "#ffd080");
            ctx.globalAlpha = 1;
        }

        // Jirones de neblina al amanecer sobre el lago.
        var dawnMist = (P.hour >= 4.5 && P.hour <= 8.2) ? 0.22 * Math.sin((P.hour - 4.5) / 3.7 * Math.PI) : 0;
        var mist = Math.max(dawnMist, P.fog * 0.35);
        if (mist > 0.04) {
            ctx.fillStyle = css(mix(P.fogc, [240, 246, 255], 0.25));
            for (i = 0; i < 8; i++) {
                var ml = 34 + Math.round(hash2(i, 41) * 58);
                var mx = (hash2(i, 43) * (W + ml) + t * (1.2 + hash2(i, 45) * 1.6)) % (W + ml) - ml;
                var my = Math.round(w.yW - 4 + hash2(i, 47) * (w.torii.base - w.yW));
                ctx.globalAlpha = mist * 0.45;
                ctx.fillRect(Math.round(mx), my, ml, 1);
                ctx.globalAlpha = mist * 0.25;
                ctx.fillRect(Math.round(mx) + 6, my - 1, Math.max(4, ml - 12), 1);
            }
            ctx.globalAlpha = 1;
        }

        drawZenFireflies(ctx, w, P, t, w.yP - 10, w.H - 6, 16);
    }

    function stepTorii(w, dt, hour, P) {
        var R = Math.random, W = w.W, hz = w.hz, i;
        restyleFolk(w, TORII_FOLK);
        if (w.torii.pulse > 0) w.torii.pulse = Math.max(0, w.torii.pulse - dt);

        // Barcas tradicionales de madera con farol.
        hz.tBoat -= dt;
        if (hz.tBoat <= 0) {
            hz.tBoat = 22 + R() * 30;
            if (hz.boats.length < (W >= 260 ? 2 : 1) && P.rain < 0.7) {
                var bd = R() < 0.5 ? 1 : -1;
                var farY = Math.round(w.yW + 5 + R() * Math.max(4, (w.torii.base - w.yW) * 0.65));
                hz.boats.push({ x: bd > 0 ? -24 : W + 24, y: farY, dir: bd, speed: 3.5 + R() * 2.2, ph: R() * 6, glow: 0 });
            }
        }
        for (i = hz.boats.length - 1; i >= 0; i--) {
            var b = hz.boats[i];
            b.x += b.dir * b.speed * dt;
            if (b.glow > 0) b.glow = Math.max(0, b.glow - dt);
            if (b.x < -34 || b.x > W + 34) hz.boats.splice(i, 1);
        }

        // Carpas koi nadando y saltando ocasionalmente.
        hz.tKoiJump -= dt;
        if (hz.tKoiJump <= 0 && hz.koi.length) {
            hz.tKoiJump = 5 + R() * 7;
            if (P.rain < 0.45) {
                var kk = pick(R, hz.koi);
                if (kk.jump <= 0) { kk.jump = 1.0; kk.jumpX = kk.x; kk.jumpY = kk.y; kk.jumpH = 6 + R() * 4; }
            }
        }
        for (i = 0; i < hz.koi.length; i++) {
            var k = hz.koi[i];
            k.ph += dt * 3.5;
            if (k.jump > 0) {
                k.jump -= dt * 1.4;
                if (k.jump <= 0) {
                    k.jump = 0;
                    w.ripples.push({ x: k.jumpX + k.dir * 5, y: k.jumpY, age: 0 });
                }
            } else {
                k.x += k.dir * k.speed * dt;
                if (k.x < 12) { k.x = 12; k.dir = 1; }
                if (k.x > W - 12) { k.x = W - 12; k.dir = -1; }
                if (R() < 0.008) k.dir = -k.dir;
            }
        }

        // Grullas cruzando el cielo brumoso.
        hz.tCrane -= dt;
        if (hz.tCrane <= 0) {
            hz.tCrane = 16 + R() * 24;
            if (P.amb > 0.38 && P.rain < 0.5 && hz.cranes.length < 2) {
                var cd = R() < 0.5 ? 1 : -1;
                hz.cranes.push({ x: cd > 0 ? -16 : W + 16, y: Math.round(w.H * (0.12 + R() * 0.24)), dir: cd, speed: 12 + R() * 5, ph: R() * 6 });
            }
        }
        for (i = hz.cranes.length - 1; i >= 0; i--) {
            var cr = hz.cranes[i];
            cr.x += cr.dir * cr.speed * dt;
            if (cr.x < -24 || cr.x > W + 24) hz.cranes.splice(i, 1);
        }

        // Pétalos de cerezo (u hojas de arce en otoño).
        var m = today(w).getMonth();
        var autumn = m >= 8 && m <= 10;
        var spring = m >= 2 && m <= 4;
        hz.tPetal -= dt;
        if (hz.tPetal <= 0 && hz.petals.length < (spring ? 26 : 14)) {
            hz.tPetal = spring ? 0.35 + R() * 0.45 : 0.9 + R() * 1.1;
            var pCol = autumn ? pick(R, [[216, 68, 46], [238, 114, 58], [244, 166, 74]])
                : pick(R, [[248, 186, 206], [254, 214, 226], [236, 152, 178]]);
            hz.petals.push({
                x: R() < 0.5 ? W - R() * Math.min(W * 0.35, 120) : R() * W,
                y: R() * w.yW * 0.55,
                vx: -4 - R() * 5, vy: 4.5 + R() * 3.5, ph: R() * 6, life: 7 + R() * 5, col: pCol, w: 2, h: 1
            });
        }
        stepParticles(hz.petals, w, dt);

        // Garza blanca y monjes (w.critters).
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "hzMonk") {
                if (c.bow > 0) { c.bow = Math.max(0, c.bow - dt); continue; }
                c.x += c.dir * c.speed * dt;
                c.dist += c.speed * dt;
                if (c.x < -12) c.x = W + 10;
                else if (c.x > W + 12) c.x = -10;
            } else if (c.kind === "hzHeron") {
                c.tm -= dt;
                if (c.state === "fly") {
                    var dx = c.tx - c.x, dy = c.ty - c.y, dd = Math.sqrt(dx * dx + dy * dy);
                    if (dd < 3) {
                        c.x = c.tx; c.y = c.ty; c.state = "idle"; c.tm = 4 + R() * 5;
                    } else {
                        c.x += dx / dd * 26 * dt; c.y += dy / dd * 18 * dt;
                        c.dir = dx >= 0 ? 1 : -1;
                    }
                } else if (c.state === "walk") {
                    c.x += c.dir * 3.5 * dt; c.dist += 3.5 * dt;
                    if (c.x < 10 || c.x > W - 10) c.dir = -c.dir;
                    if (c.tm <= 0) { c.state = R() < 0.5 ? "dip" : "idle"; c.tm = 1.5 + R() * 3; }
                } else if (c.tm <= 0) {
                    var rr = R();
                    if (rr < 0.35) { c.state = "walk"; c.dir = R() < 0.5 ? 1 : -1; c.tm = 2 + R() * 3.5; }
                    else if (rr < 0.65) { c.state = "dip"; c.tm = 1.4 + R() * 1.6; }
                    else { c.state = "idle"; c.tm = 2.5 + R() * 4; }
                }
            }
        }
    }

    // Barca tradicional japonesa (wasen) con remero y farol de proa.
    function drawWasenBoat(ctx, b, P, t) {
        var x = Math.round(b.x), y = Math.round(b.y + Math.sin(t * 2 + b.ph) * 0.6), d = b.dir;
        var wood = lit([118, 82, 54], P), wC = css(wood), wD = css(mul(wood, 0.7)), wL = css(mix(wood, [230, 200, 160], 0.2));
        var robe = C([56, 66, 86], P), hat = C([210, 182, 118], P);
        function bx(o, len) { return d > 0 ? x + o : x - o - len + 1; }
        // Estela suave.
        ctx.globalAlpha = 0.36;
        for (var k = 0; k < 4; k++) rect(ctx, bx(-12 - k * 4, 3), y + 4 + (k % 2), 3, 1, "#dceeff");
        ctx.globalAlpha = 1;
        // Casco curvado.
        rect(ctx, bx(-9, 18), y + 2, 18, 2, wC);
        rect(ctx, bx(-11, 3), y + 1, 3, 2, wC);
        rect(ctx, bx(8, 3), y + 1, 3, 2, wC);
        rect(ctx, bx(-8, 16), y + 4, 16, 1, wD);
        rect(ctx, bx(-9, 18), y + 2, 18, 1, wL);
        // Remero con sombrero cónico y remo.
        rect(ctx, bx(-5, 3), y - 2, 3, 4, robe);
        rect(ctx, bx(-6, 5), y - 3, 5, 1, hat);
        rect(ctx, bx(-5, 3), y - 4, 3, 1, hat);
        var oar = Math.floor(t * 2.2 + b.ph) % 2;
        rect(ctx, bx(-7 - oar, 1), y, 1, 5, wD);
        // Farol en la proa.
        var lx = bx(8, 1), ly = y - 3;
        rect(ctx, lx, y - 4, 1, 5, wD);
        var on = P.night > 0.3 || b.glow > 0;
        if (on) {
            ctx.globalAlpha = 0.24 * Math.max(P.night, b.glow > 0 ? 0.9 : 0);
            disc(ctx, lx + d, ly + 1, b.glow > 0 ? 8 : 6, "#ffb860");
            ctx.globalAlpha = 0.25 * Math.max(P.night, b.glow > 0 ? 0.9 : 0);
            rect(ctx, lx - 2, y + 6, 5, 1, "#ffd480");
            rect(ctx, lx - 1, y + 8, 3, 1, "#ffe6a8");
            ctx.globalAlpha = 1;
        }
        rect(ctx, lx + (d > 0 ? 0 : -2), ly, 3, 3, on ? "#ffe296" : C([230, 218, 192], P));
        rect(ctx, lx + (d > 0 ? 0 : -2), ly, 3, 1, C([170, 50, 40], P));
    }

    function drawToriiLife(ctx, w, P, t) {
        var hz = w.hz, i;
        // Grullas lejanas en el cielo.
        for (i = 0; i < hz.cranes.length; i++) drawCrane(ctx, hz.cranes[i], P, t);

        // Barcas tradicionales.
        for (i = 0; i < hz.boats.length; i++) drawWasenBoat(ctx, hz.boats[i], P, t);

        // Carpas koi nadando bajo la superficie y saltando.
        for (i = 0; i < hz.koi.length; i++) {
            var k = hz.koi[i];
            if (k.jump > 0) {
                var a = 1 - k.jump;
                var kx = Math.round(k.jumpX + k.dir * a * 8);
                var ky = Math.round(k.jumpY - Math.sin(a * Math.PI) * k.jumpH);
                rect(ctx, kx - 1, ky, 3, 2, css(lit(k.col, P)));
                rect(ctx, kx - k.dir * 2, ky + 1, 1, 1, css(lit(k.col, P)));
            } else {
                var tail = Math.round(Math.sin(k.ph) * 0.8);
                ctx.globalAlpha = 0.52 * (1 - P.night * 0.3);
                rect(ctx, Math.round(k.x) - 1, Math.round(k.y), 3, 1, css(lit(k.col, P)));
                rect(ctx, Math.round(k.x) - k.dir * 2, Math.round(k.y) + tail, 1, 1, css(lit(k.col, P)));
                ctx.globalAlpha = 1;
            }
        }

        drawParticles(ctx, hz.petals, P);
        drawHzLanterns(ctx, w, P, "#ffe298", "#ffb860");
    }

    function pokeTorii(w, x, y) {
        var R = Math.random, T = w.torii, hz = w.hz, i;
        // 1. Tocar la puerta Torii: ilumina y mece sus faroles, suelta pétalos y hace ondas en los pilares.
        if (Math.abs(x - T.cx) <= T.half * 1.45 && y >= T.top - 4 && y <= T.base + 3) {
            T.pulse = 4.0;
            w.ripples.push({ x: T.cx - T.half, y: T.base + 1, age: 0 });
            w.ripples.push({ x: T.cx + T.half, y: T.base + 1, age: 0 });
            for (i = 0; i < 12; i++) {
                hz.petals.push({
                    x: T.cx + (R() - 0.5) * T.half * 2.2,
                    y: T.top + R() * T.h * 0.5,
                    vx: (R() - 0.5) * 10 - 2, vy: 5 + R() * 5, ph: R() * 6,
                    life: 4 + R() * 4, col: pick(R, [[250, 186, 208], [255, 222, 232], [240, 152, 182]]), w: 2, h: 1
                });
            }
            return "torii";
        }
        // 2. Tocar una barca tradicional.
        for (i = 0; i < hz.boats.length; i++) {
            var b = hz.boats[i];
            if (Math.abs(x - b.x) <= 13 && Math.abs(y - b.y) <= 7) {
                b.glow = 3.5;
                w.ripples.push({ x: b.x, y: b.y + 4, age: 0 });
                return "boat";
            }
        }
        // 3. Tocar a la garza o a un monje.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "hzHeron" && Math.abs(x - c.x) <= 8 && y >= c.y - 12 && y <= c.y + 3) {
                c.state = "fly";
                c.tx = clamp(c.x < w.W / 2 ? w.W * (0.65 + R() * 0.25) : w.W * (0.1 + R() * 0.25), 14, w.W - 14);
                c.ty = w.yP + 2;
                return "heron";
            }
            if (c.kind === "hzMonk" && Math.abs(x - c.x) <= 7 && y >= c.y - 14 && y <= c.y + 2) {
                c.bow = 2.6;
                return "monk";
            }
        }
        // 4. Tocar el lago: crea ondas y hace saltar una carpa koi justo ahí.
        if (y >= w.yW + 2 && y <= w.yP - 1) {
            w.ripples.push({ x: x, y: y, age: 0 });
            if (hz.koi.length) {
                var best = hz.koi[0], bestD = 1e9;
                for (i = 0; i < hz.koi.length; i++) {
                    var d = Math.abs(hz.koi[i].x - x);
                    if (d < bestD) { bestD = d; best = hz.koi[i]; }
                }
                best.x = x; best.y = y; best.dir = x < w.W / 2 ? 1 : -1;
                best.jump = 1.0; best.jumpX = x; best.jumpY = y; best.jumpH = 8 + R() * 4;
            }
            return "koi";
        }
        return null;
    }

    // =========================================================================================
    // ESCENA 2: valle — Valle del Templo / Temple Valley
    // =========================================================================================

    var VALLE_FOLK = {
        tops: ["#b86238", "#485c58", "#705442", "#4e4e6a", "#8a4842", "#a89872", "#3a5648"],
        bottoms: ["#2a2c34", "#3c342e", "#2e3c36", "#403830"],
        umbrellas: ["#c84438", "#d6a444", "#3c648e", "#5a8252", "#96465c"],
        lamp: 0.55, hat: 0.35, hood: 0.1
    };

    function valleyHillY(w, x) {
        var W = w.W, H = w.H;
        var cx = w.hero;
        var a = H * 0.54 + H * 0.13 * Math.pow(clamp(x / (W * 0.48), 0, 1.5), 2);
        var b = H * 0.51 + H * 0.13 * Math.pow((x - cx) / Math.max(38, W * 0.16), 2);
        var d = H * 0.55 + H * 0.13 * Math.pow(clamp((W - x) / (W * 0.48), 0, 1.5), 2);
        return Math.round(Math.min(a, b, d) + Math.sin(x * 0.055) * 1.8);
    }

    function streamCenterX(w, y) {
        var u = clamp((y - w.yStreamTop) / Math.max(1, w.H - w.yStreamTop), 0, 1);
        return w.hero + Math.sin(u * 4.4 + 0.4) * Math.min(w.W * 0.05, 16) * u;
    }

    function bridgeArchOffset(w, x) {
        var B = w.bridge;
        if (x < B.x0 || x > B.x1) return 0;
        var u = (x - B.x0) / Math.max(1, B.x1 - B.x0);
        return Math.round(Math.sin(u * Math.PI) * B.arch);
    }

    function createValle(W, H, seed, opts) {
        var R = rng(seed || 20251115), i, x, y;
        var w = baseWorld(W, H, opts, "valle");
        w.noWater = true;
        w.yW = Math.round(H * 0.58);        // horizonte del cielo
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.82);        // camino principal del templo
        w.ground = w.yP;
        w.hero = Math.round(W * 0.49);      // pagoda y puente rojo alineados en el centro
        w.crowd = 5;

        // Dos filas de picos kársticos brumosos (dejan despejada la zona de la pagoda).
        w.karst = [[], []];
        var counts = [Math.max(4, Math.round(W / 64) + 1), Math.max(3, Math.round(W / 82) + 1)];
        for (var row = 0; row < 2; row++) {
            var n = counts[row];
            for (i = 0; i < n; i++) {
                var kx = Math.round((i + 0.5) / n * W + ri(R, -14, 14));
                var kw = ri(R, Math.round(H * 0.06), Math.round(H * 0.11));
                var kTop = Math.round(H * (0.24 + R() * 0.16) + row * H * 0.07);
                if (row === 1 && Math.abs(kx - w.hero) < Math.max(26, W * 0.09)) kTop += Math.round(H * 0.1);
                w.karst[row].push({ cx: kx, w: kw, top: kTop, base: Math.round(H * (0.58 + row * 0.04)) });
            }
        }

        // Perfil de colinas del valle.
        w.hill = [];
        for (x = 0; x < W; x++) w.hill.push(valleyHillY(w, x));
        w.yFlat = Math.round(H * 0.77);
        w.yStreamTop = Math.round(H * 0.62);

        // Pagoda de 5 pisos sobre la colina central.
        var pagBase = w.hill[w.hero] + 2;
        var pagW = Math.min(Math.round(H * 0.115), Math.round(W * 0.25));
        w.pagoda = { cx: w.hero, base: pagBase, w: Math.max(22, pagW), floors: 5, bell: 0 };

        // Puente rojo arqueado cruzando el arroyo en el camino principal.
        var bHalf = Math.min(Math.round(H * 0.14), Math.round(W * 0.30));
        var bCx = Math.round(streamCenterX(w, w.yP));
        w.bridge = {
            x0: clamp(bCx - bHalf, 4, W - 24),
            x1: clamp(bCx + bHalf, 24, W - 4),
            cx: bCx, y: w.yP, arch: Math.max(6, Math.round(H * 0.032))
        };

        // Casas de aldea tradicional en las laderas (izquierda y derecha cuando hay espacio).
        w.cottages = [];
        if (W >= 200) {
            var slots = [0.15, 0.25, 0.33, 0.67, 0.76, 0.86];
            var roofPal = [[66, 76, 92], [96, 68, 56], [136, 108, 72]];
            for (i = 0; i < slots.length; i++) {
                var hx = Math.round(W * slots[i] + ri(R, -6, 6));
                if (Math.abs(hx - w.hero) < Math.max(42, W * 0.14)) continue;
                var hw = ri(R, 16, 24);
                var hy = Math.min(w.yFlat - 4, w.hill[clamp(hx, 0, W - 1)] + ri(R, 14, 34));
                w.cottages.push({
                    x: hx - Math.floor(hw / 2), y: hy, w: hw, h: ri(R, 9, 12),
                    roof: pick(R, roofPal), seed: ri(R, 1, 999), lantern: R() < 0.65, smoke: i === 1 || i === 4
                });
            }
        }

        // Bosque de bambú de fondo (flanqueando el corredor de la pagoda y las laderas).
        w.midBamboo = [];
        var clearZone = Math.min(Math.round(W * 0.22), Math.round(H * 0.22));
        for (x = 4; x < W - 4; x += ri(R, 5, 10)) {
            if (Math.abs(x - w.hero) < clearZone) continue;
            var by = w.yP - ri(R, 4, 24);
            w.midBamboo.push({
                x: x, base: by, h: ri(R, Math.round(H * 0.14), Math.round(H * 0.28)),
                w: R() < 0.4 ? 2 : 1, col: pick(R, [[68, 122, 68], [86, 144, 78], [54, 104, 62]]),
                ph: R() * 6, seed: ri(R, 1, 999)
            });
        }

        // Bambú denso de primer plano en los bordes izquierdo y derecho (visible en móvil vertical).
        w.fgBamboo = [];
        var edgeW = Math.max(18, Math.round(W * 0.13));
        var sides = [[0, edgeW], [W - edgeW, W]];
        for (var si = 0; si < 2; si++) {
            var nStalks = Math.max(4, Math.round(edgeW / 8));
            for (i = 0; i < nStalks; i++) {
                w.fgBamboo.push({
                    x: ri(R, sides[si][0] - 2, sides[si][1] + 2),
                    w: R() < 0.5 ? 3 : 4,
                    col: pick(R, [[82, 138, 76], [104, 158, 84], [64, 114, 68]]),
                    nodeStep: ri(R, 18, 26),
                    side: si === 0 ? 1 : -1,
                    ph: R() * 6, seed: ri(R, 1, 999)
                });
            }
        }

        // Árboles de cerezo sueltos cerca de la pagoda y el puente.
        w.valleySakura = [];
        var skOff = Math.min(Math.round(W * 0.16), Math.round(H * 0.18));
        w.valleySakura.push({ x: clamp(w.hero - skOff, 14, W - 14), y: w.yP - 5, h: Math.round(H * 0.12), seed: 11 });
        w.valleySakura.push({ x: clamp(w.hero + skOff, 14, W - 14), y: w.yP - 4, h: Math.round(H * 0.11), seed: 23 });

        // Silueta contra el cielo (picos kársticos, colinas y aguja de la pagoda).
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.hill[x]);
        for (row = 0; row < 2; row++) {
            for (i = 0; i < w.karst[row].length; i++) {
                var k = w.karst[row][i];
                for (x = Math.max(0, k.cx - k.w); x <= Math.min(W - 1, k.cx + k.w); x++) {
                    var ku = (x - k.cx) / Math.max(1, k.w);
                    var kh = Math.round(k.top + (k.base - k.top) * Math.pow(Math.abs(ku), 2.3));
                    skyMin(w, x, kh);
                }
            }
        }
        var pagTopApprox = w.pagoda.base - Math.round(w.pagoda.floors * 13 + 18);
        for (x = w.pagoda.cx - 8; x <= w.pagoda.cx + 8; x++) skyMin(w, x, pagTopApprox);

        genSky(w, R);

        // Carriles del camino del templo (los caminantes seguirán el arco del puente).
        w.lanes = [w.yP + 1, w.yP + 4];
        initLife(w, R);
        w.critters = [];
        w.hz = {
            cranes: [], bats: [], petals: [], rings: [], fish: null,
            swayBoost: 0, tCrane: 8, tPetal: 0.4, tFish: 7, lastBellHour: -1
        };

        // Monjes caminando por el valle y cruzando el puente rojo.
        var robes = [[196, 98, 42], [68, 76, 94], [122, 80, 56], [174, 68, 44]];
        var wagasas = [[196, 54, 42], [218, 166, 58], [58, 86, 128]];
        var nMonks = W >= 240 ? 4 : 2;
        for (i = 0; i < nMonks; i++) {
            var baseY = w.yP + (i % 2) * 3;
            var mx = ri(R, 10, W - 10);
            w.critters.push({
                kind: "hzMonk",
                x: mx, baseY: baseY, y: baseY - bridgeArchOffset(w, mx),
                dir: R() < 0.5 ? 1 : -1,
                speed: 4.5 + R() * 2.5,
                dist: R() * 12,
                robe: pick(R, robes),
                sash: [226, 192, 114],
                skin: [236, 198, 166],
                wagasa: pick(R, wagasas),
                kasa: R() < 0.6,
                bow: 0
            });
        }
        // Murciélagos discretos para la noche.
        for (i = 0; i < 4; i++) {
            w.hz.bats.push({
                x: R() * W, y: H * (0.15 + R() * 0.25),
                vx: (R() < 0.5 ? 1 : -1) * (12 + R() * 8), ph: R() * 6
            });
        }

        return w;
    }

    function tintValle(P, w) {
        if (P.hour >= 5 && P.hour <= 8.5) {
            P.hor = mix(P.hor, [238, 198, 174], 0.14);
        }
        if (P.amb > 0.7 && P.rain < 0.3) {
            P.hor = mix(P.hor, [200, 232, 232], 0.15);
        }
    }

    function drawPagoda(ctx, pg, P, hour) {
        var cx = pg.cx, y = pg.base, sc = P.snowCover, snowCol = C([240, 244, 252], P);
        var wall = lit([182, 62, 46], P), wallC = css(wall), wallD = css(mul(wall, 0.7));
        var plaster = C([232, 224, 206], P);
        var roof = lit([58, 72, 84], P), roofC = css(roof), roofL = css(mix(roof, [206, 226, 234], 0.28)), roofD = css(mul(roof, 0.6));
        var gold = C([218, 180, 88], P), goldL = C([246, 218, 128], P);
        var night = P.night > 0.28 || pg.bell > 0;
        var occ = occupancy(hour);

        // Plataforma de piedra y dos linternas tōrō.
        var st = lit([162, 158, 150], P);
        rect(ctx, cx - Math.floor(pg.w * 0.65), y, Math.round(pg.w * 1.3), 4, css(st));
        rect(ctx, cx - Math.floor(pg.w * 0.65), y, Math.round(pg.w * 1.3), 1, css(mix(st, [255, 255, 255], 0.2)));

        for (var i = 0; i < pg.floors; i++) {
            var fw = Math.max(10, pg.w - i * 4);
            var fh = Math.max(6, 9 - Math.floor(i / 2));
            var x0 = cx - Math.floor(fw / 2);
            rect(ctx, x0, y - fh, fw, fh, wallC);
            rect(ctx, x0 + fw - 3, y - fh, 3, fh, wallD);
            rect(ctx, x0 + 2, y - fh + 1, fw - 4, 1, plaster);
            // Ventanas cálidas de celosía.
            for (var k = x0 + 3; k <= x0 + fw - 5; k += 5) {
                var litWin = night && (pg.bell > 0 || hash2(i * 19 + k, Math.floor(hour * 2)) < occ + 0.3);
                rect(ctx, k, y - fh + 2, 2, Math.max(3, fh - 4), litWin ? "#ffd884" : C([66, 48, 48], P));
            }
            drawCurvedRoof(ctx, x0 - 2, x0 + fw + 2, y - fh - 5, 5, roofC, roofL, roofD, 4, sc, snowCol);
            y -= fh + 5;
        }
        // Aguja sōrin dorada.
        rect(ctx, cx, y - 14, 1, 14, gold);
        for (var r = 0; r < 10; r += 3) rect(ctx, cx - 1, y - 12 + r, 3, 1, goldL);
        rect(ctx, cx - 1, y - 16, 3, 2, goldL);
        pg.topY = y - 16;
    }

    function drawCottage(ctx, h, P, hour) {
        var wall = lit([228, 222, 204], P), beam = C([86, 62, 48], P);
        var rf = lit(h.roof, P), rfC = css(rf), rfL = css(mix(rf, [255, 255, 255], 0.28)), rfD = css(mul(rf, 0.62));
        var night = P.night > 0.3, occ = occupancy(hour);
        var sc = P.snowCover, snowCol = C([238, 242, 250], P);
        // Terraza de piedra (ishigaki) cortada en la ladera: la casa se asienta en ella y no flota.
        var stone = lit([150, 146, 134], P), stD = css(mul(stone, 0.68));
        rect(ctx, h.x - 4, h.y - 1, h.w + 8, 1, C([112, 132, 80], P));
        rect(ctx, h.x - 3, h.y, h.w + 6, 3, css(stone));
        for (var j = h.x - 2; j < h.x + h.w + 3; j += 3) rect(ctx, j, h.y + 1 + (j & 1), 1, 1, stD);
        rect(ctx, h.x - 3, h.y, h.w + 6, 1, css(mix(stone, [255, 255, 255], 0.18)));
        rect(ctx, h.x - 4, h.y + 3, h.w + 8, 1, stD);
        rect(ctx, h.x - 5, h.y + 1, 2, 2, C([112, 132, 80], P));
        rect(ctx, h.x + h.w + 3, h.y + 1, 2, 2, C([112, 132, 80], P));
        rect(ctx, h.x, h.y - h.h, h.w, h.h, css(wall));
        rect(ctx, h.x + h.w - 2, h.y - h.h, 2, h.h, css(mul(wall, 0.78)));
        rect(ctx, h.x, h.y - h.h, h.w, 1, beam);
        rect(ctx, h.x, h.y - 1, h.w, 1, beam);
        for (var k = h.x + 3; k < h.x + h.w - 4; k += 6) {
            var on = night && hash2(h.seed + k, Math.floor(hour * 2)) < occ + 0.18;
            rect(ctx, k, h.y - h.h + 3, 3, 3, on ? "#ffd482" : C([86, 78, 74], P));
        }
        rect(ctx, h.x + Math.floor(h.w / 2) - 1, h.y - 5, 3, 4, beam);
        drawCurvedRoof(ctx, h.x - 1, h.x + h.w + 1, h.y - h.h - 5, 5, rfC, rfL, rfD, 2, sc, snowCol);
        if (h.lantern) {
            rect(ctx, h.x + h.w + 2, h.y - 8, 2, 3, night ? "#ff9860" : C([192, 58, 46], P));
        }
    }

    function drawValle(ctx, w, P, t) {
        var W = w.W, H = w.H, hour = P.hour, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var sun = sunPos(w, hour);
        var side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) * (1 - P.rain) : 0.4;
        var sc = P.snowCover, snowCol = C([238, 242, 250], P);

        // Dos filas de picos kársticos brumosos.
        var kHaze = [0.55, 0.30];
        for (var row = 0; row < 2; row++) {
            var kL = mix(lit([138, 170, 162], P), P.haze, kHaze[row]);
            var kD = mix(lit([84, 114, 118], P), P.haze, kHaze[row]);
            var kTop = mix(kL, [242, 248, 244], 0.22);
            for (i = 0; i < w.karst[row].length; i++) {
                var k = w.karst[row][i];
                for (x = Math.max(0, k.cx - k.w); x <= Math.min(W - 1, k.cx + k.w); x++) {
                    var u = (x - k.cx) / Math.max(1, k.w);
                    var kh = Math.round(k.top + (k.base - k.top) * Math.pow(Math.abs(u), 2.3) + (hash2(x >> 1, k.cx) - 0.5) * 2);
                    if (kh >= k.base) continue;
                    var litSide = (u < 0 ? 1 : -1) * (side >= 0 ? 1 : -1) > 0;
                    rect(ctx, x, kh, 1, k.base - kh, css(litSide ? kL : kD));
                    rect(ctx, x, kh, 1, 1, sc > 0.25 ? snowCol : css(kTop));
                }
            }
            drawFogBand(ctx, w, P, Math.round(H * (0.58 + row * 0.04)), Math.round(H * 0.16), (row === 0 ? 0.34 : 0.22) + P.fog * 0.3);
        }

        // Laderas y terrazas de arroz en curvas de nivel.
        var g0 = mix(lit([142, 182, 94], P), lit([236, 240, 248], P), clamp(sc * 0.9, 0, 0.88));
        var g1 = mix(lit([106, 152, 82], P), lit([226, 232, 244], P), clamp(sc * 0.85, 0, 0.85));
        var g2 = mix(lit([76, 118, 70], P), lit([206, 214, 230], P), clamp(sc * 0.8, 0, 0.8));
        var rimG = mix(g0, [230, 244, 168], 0.22);
        var paddy = mix(P.water, [140, 198, 190], 0.35 * P.amb);
        var g0C = css(g0), g1C = css(g1), g2C = css(g2), rimC = css(rimG), padC = css(paddy);

        for (x = 0; x < W; x++) {
            var h = w.hill[x];
            rect(ctx, x, h, 1, H - h, g1C);
            rect(ctx, x, h, 1, 1, rimC);
        }
        // Terrazas en escalones suaves.
        var stepT = Math.max(7, Math.round(H * 0.032));
        for (var band = 0; band < 12; band++) {
            for (x = 0; x < W; x += 2) {
                var ty = Math.round(w.hill[x] * 0.72 + band * stepT + Math.sin(x * 0.032) * 2.5 + H * 0.14);
                if (ty <= w.hill[x] + 1 || ty >= w.yFlat) continue;
                var flooded = ((band * 5 + Math.floor(x / 52)) % 5 === 0) && sc < 0.3;
                rect(ctx, x, ty, 2, 1, rimC);
                rect(ctx, x, ty + 1, 2, 1, g2C);
                if (flooded) rect(ctx, x, ty + 2, 2, Math.max(2, stepT - 3), padC);
                else if (band % 2 === 0) rect(ctx, x, ty + 2, 2, Math.max(1, stepT - 4), g0C);
            }
        }
        // Parcelas llanas en el fondo del valle.
        for (y = w.yFlat; y < H; y += 8) {
            rect(ctx, 0, y, W, 1, g2C);
            for (x = 0; x < W; x += 36) rect(ctx, x, y, 1, 8, g2C);
        }

        // Arroyo serpenteante turquesa.
        var stL = css(mix(P.water, [156, 212, 224], 0.38 * P.amb));
        var stM = css(mix(P.water, [96, 166, 198], 0.32 * P.amb));
        var stD = css(mix(P.waterDeep, [64, 128, 166], 0.25 * P.amb));
        var bank = C([138, 120, 90], P);
        for (y = w.yStreamTop; y < H; y++) {
            var u = (y - w.yStreamTop) / Math.max(1, H - w.yStreamTop);
            var sx = streamCenterX(w, y);
            var sw = Math.round(2 + u * Math.min(26, W * 0.095));
            rect(ctx, sx - sw - 1, y, 1, 1, bank);
            rect(ctx, sx + sw + 1, y, 1, 1, bank);
            rect(ctx, sx - sw, y, sw * 2 + 1, 1, stM);
            rect(ctx, sx - Math.round(sw * 0.55), y, Math.max(1, Math.round(sw * 1.1)), 1, stL);
            if (sw > 4) {
                rect(ctx, sx - sw, y, 2, 1, stD);
                rect(ctx, sx + sw - 1, y, 2, 1, stD);
            }
        }

        // Casas de aldea, bambú de plano medio, cerezos y pagoda central.
        for (i = 0; i < w.cottages.length; i++) drawCottage(ctx, w.cottages[i], P, hour);

        for (i = 0; i < w.midBamboo.length; i++) {
            var bm = w.midBamboo[i];
            var bc = lit(bm.col, P), bC = css(bc), bD = css(mul(bc, 0.68)), bL = css(mix(bc, [216, 240, 174], 0.24));
            rect(ctx, bm.x, bm.base - bm.h, bm.w, bm.h, bC);
            rect(ctx, bm.x, bm.base - bm.h, 1, bm.h, bL);
            for (y = bm.base - bm.h + 6; y < bm.base; y += 9) rect(ctx, bm.x, y, bm.w, 1, bD);
            // Hojas delicadas arriba.
            var lf = css(mul(bc, 0.85));
            rect(ctx, bm.x - 4, bm.base - bm.h + 2, 4, 1, lf);
            rect(ctx, bm.x + bm.w, bm.base - bm.h + 5, 4, 1, lf);
            rect(ctx, bm.x - 3, bm.base - bm.h + 9, 3, 1, bL);
        }

        for (i = 0; i < w.valleySakura.length; i++) {
            var sk = w.valleySakura[i];
            drawSakura(ctx, sk.x, sk.y, sk.h, P, sk.seed, 0.06);
        }

        drawPagoda(ctx, w.pagoda, P, hour);
        drawToro(ctx, w.pagoda.cx - Math.round(w.pagoda.w * 0.65), w.pagoda.base + 3, P, 0.72);
        drawToro(ctx, w.pagoda.cx + Math.round(w.pagoda.w * 0.65), w.pagoda.base + 3, P, 0.72);

        // Camino de tierra apisonada del templo (con nieve si nevó).
        var dirt = mix(lit([204, 186, 144], P), lit([236, 240, 248], P), sc * 0.68);
        var dirtC = css(dirt), dirtD = css(mul(dirt, 0.82));
        for (x = 0; x < W; x++) {
            if (x > w.bridge.x0 + 2 && x < w.bridge.x1 - 2) continue;
            rect(ctx, x, w.yP - 2, 1, 7, dirtC);
            rect(ctx, x, w.yP + 4, 1, 1, dirtD);
        }

        // Tablero y barandal trasero del puente rojo arqueado (el barandal frontal va en drawValleFront).
        var B = w.bridge;
        var br = lit([196, 56, 40], P), brC = css(br), brL = css(mix(br, [255, 160, 120], 0.25)), brD = css(mul(br, 0.62));
        var deck = C([150, 108, 72], P);
        for (x = B.x0; x <= B.x1; x++) {
            var a = bridgeArchOffset(w, x);
            var by = B.y - a;
            // Sombra en el agua bajo el arco.
            ctx.globalAlpha = 0.22;
            rect(ctx, x, B.y + 4, 1, 4, "#102030");
            ctx.globalAlpha = 1;
            // Barandal trasero (detrás de los monjes).
            rect(ctx, x, by - 7, 1, 1, brD);
            if ((x - B.x0) % 7 === 0) rect(ctx, x, by - 7, 1, 5, brD);
            // Tablero de madera y viga curva bermellón.
            rect(ctx, x, by - 2, 1, 3, deck);
            rect(ctx, x, by + 1, 1, 2, brC);
            rect(ctx, x, by + 1, 1, 1, brL);
            rect(ctx, x, by + 3, 1, 1, brD);
        }
    }

    function drawValleFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x, y;
        var sc = P.snowCover, snowCol = C([238, 242, 250], P);

        // Barandal delantero del puente rojo (los monjes pasan detrás, dentro del puente).
        var B = w.bridge;
        var br = lit([206, 58, 42], P), brC = css(br), brL = css(mix(br, [255, 166, 126], 0.26)), brD = css(mul(br, 0.66));
        var gold = C([226, 188, 92], P);
        for (x = B.x0; x <= B.x1; x++) {
            var a = bridgeArchOffset(w, x);
            var by = B.y - a;
            rect(ctx, x, by - 4, 1, 1, brL);
            rect(ctx, x, by - 3, 1, 1, brC);
            if ((x - B.x0) % 7 === 0 || x === B.x0 || x === B.x1) {
                rect(ctx, x, by - 5, 1, 7, brC);
                rect(ctx, x, by - 6, 1, 1, gold);
            }
            if (sc > 0.18 && (x % 2 === 0)) rect(ctx, x, by - 5, 1, 1, snowCol);
        }
        // Farolitos sobre los postes de entrada del puente.
        var on = P.night > 0.3;
        var lCol = on ? "#ffe092" : C([232, 222, 196], P);
        for (var e = 0; e < 2; e++) {
            var px = e === 0 ? B.x0 : B.x1;
            rect(ctx, px - 1, B.y - 10, 3, 4, lCol);
            rect(ctx, px - 1, B.y - 10, 3, 1, brD);
            rect(ctx, px - 1, B.y - 6, 3, 1, brD);
        }

        // Tallos de bambú gruesos en los bordes izquierdo y derecho.
        for (i = 0; i < w.fgBamboo.length; i++) {
            var b = w.fgBamboo[i];
            var bc = lit(b.col, P), bC = css(bc), bD = css(mul(bc, 0.62)), bL = css(mix(bc, [224, 244, 182], 0.32));
            for (y = 0; y < H; y++) {
                var isNode = (y % b.nodeStep) <= 1;
                rect(ctx, b.x, y, b.w, 1, isNode ? bD : bC);
                if (!isNode) rect(ctx, b.x, y, 1, 1, bL);
            }
            // Hojas de bambú brotando desde los nudos.
            var leafD = C([56, 108, 58], P), leafL = C([98, 152, 78], P);
            for (y = 10 + (b.seed % 14); y < H - 24; y += b.nodeStep) {
                var side = (hash2(b.seed, y) < 0.65) ? b.side : -b.side;
                for (var j = 0; j < 3; j++) {
                    var lx0 = b.x + (side > 0 ? b.w : 0), ly0 = y + j * 2;
                    for (var s = 0; s < 9; s++) {
                        rect(ctx, lx0 + side * s, ly0 + Math.floor(s * 0.45) - 1, 1, 1, j % 2 ? leafL : leafD);
                    }
                }
            }
        }

        // Hierba frondosa y piedritas en el borde inferior.
        var gr = mix(lit([84, 134, 72], P), lit([236, 240, 248], P), sc * 0.8);
        var grC = css(gr), grD = css(mul(gr, 0.72)), grL = css(mix(gr, [212, 238, 156], 0.25));
        for (x = 0; x < W; x += 2) {
            var sx = streamCenterX(w, H - 4);
            if (Math.abs(x - sx) < Math.min(26, W * 0.095)) continue;
            var gh = 4 + Math.floor(hash2(x, 19) * 6);
            rect(ctx, x, H - gh, 2, gh, grC);
            rect(ctx, x, H - gh, 1, 1, grL);
            rect(ctx, x + 1, H - Math.max(1, gh - 2), 1, gh, grD);
        }
    }

    function drawValleAmbient(ctx, w, P, t) {
        var i, y;
        var swayAmp = 1.4 + w.hz.swayBoost * 2.4;

        // Humo de incienso desde el patio de la pagoda y de una casa de la aldea.
        drawSmoke(ctx, P, w.pagoda.cx + 4, w.pagoda.base + 1, t, 1, 0.65);
        for (i = 0; i < w.cottages.length; i++) {
            if (w.cottages[i].smoke) drawSmoke(ctx, P, w.cottages[i].x + 5, w.cottages[i].y - w.cottages[i].h - 6, t, 1, 0.5);
        }

        // Brillos móviles del agua bajando por el arroyo.
        var glint = css(mix(P.water, [255, 255, 255], 0.55));
        ctx.fillStyle = glint;
        for (i = 0; i < 18; i++) {
            var u = (hash2(i, 81) + t * (0.07 + hash2(i, 83) * 0.04)) % 1;
            y = Math.round(w.yStreamTop + u * (w.H - w.yStreamTop - 2));
            var sx = streamCenterX(w, y);
            var sw = Math.max(2, Math.round(2 + u * Math.min(22, w.W * 0.085)));
            var gx = Math.round(sx + (hash2(i, 85) - 0.5) * sw * 1.4);
            ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 2 + i);
            ctx.fillRect(gx, y, Math.max(2, Math.round(sw * 0.35)), 1);
        }
        ctx.globalAlpha = 1;

        // Ramitas de bambú meciéndose suavemente con la brisa.
        var swayCol = C([110, 166, 86], P), swayD = C([66, 118, 66], P);
        for (i = 0; i < w.fgBamboo.length; i++) {
            var b = w.fgBamboo[i];
            var dx = Math.round(Math.sin(t * 1.5 + b.ph) * swayAmp);
            for (var k = 0; k < 3; k++) {
                var ly = Math.round(w.H * (0.18 + k * 0.24) + (b.seed % 11));
                var lx = b.x + (b.side > 0 ? b.w + 4 : -9) + dx;
                rect(ctx, lx, ly, 5, 1, swayCol);
                rect(ctx, lx + b.side * 2, ly + 1, 4, 1, swayD);
            }
        }

        // Halos de luz nocturna en pagoda, tōrō, casas y faroles del puente.
        var pg = w.pagoda;
        if (P.night > 0.28 || pg.bell > 0) {
            for (var f = 0; f < pg.floors; f++) {
                var fy = pg.base - 5 - f * 13;
                drawLanternGlow(ctx, pg.cx, fy, 8 - Math.floor(f * 0.7), P, t, 10 + f, pg.bell > 0 ? 0.9 : 0);
            }
        }
        drawLanternGlow(ctx, pg.cx - Math.round(pg.w * 0.65), pg.base - 7, 7, P, t, 31, 0);
        drawLanternGlow(ctx, pg.cx + Math.round(pg.w * 0.65), pg.base - 7, 7, P, t, 32, 0);
        drawLanternGlow(ctx, w.bridge.x0, w.bridge.y - 8, 9, P, t, 41, 0);
        drawLanternGlow(ctx, w.bridge.x1, w.bridge.y - 8, 9, P, t, 42, 0);
        for (i = 0; i < w.cottages.length; i++) {
            var ch = w.cottages[i];
            if (ch.lantern) drawLanternGlow(ctx, ch.x + ch.w + 3, ch.y - 7, 6, P, t, ch.seed, 0);
        }

        drawZenFireflies(ctx, w, P, t, w.yFlat - 16, w.H - 8, 18);
    }

    function stepValle(w, dt, hour, P) {
        var R = Math.random, W = w.W, hz = w.hz, i;
        restyleFolk(w, VALLE_FOLK);

        // Todos los paseantes siguen suavemente el arco del puente rojo al cruzar el arroyo.
        for (i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (p.hzBaseY === undefined) p.hzBaseY = p.y;
            p.y = p.hzBaseY - bridgeArchOffset(w, p.x);
        }
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind !== "hzMonk") continue;
            if (c.bow > 0) { c.bow = Math.max(0, c.bow - dt); continue; }
            c.x += c.dir * c.speed * dt;
            c.dist += c.speed * dt;
            if (c.x < -12) c.x = W + 10;
            else if (c.x > W + 12) c.x = -10;
            c.y = c.baseY - bridgeArchOffset(w, c.x);
        }

        if (w.pagoda.bell > 0) w.pagoda.bell = Math.max(0, w.pagoda.bell - dt);
        if (hz.swayBoost > 0) hz.swayBoost = Math.max(0, hz.swayBoost - dt * 0.8);

        // Campana en la hora en punto (discreto anillo dorado).
        var hInt = Math.floor(hour);
        if (hz.lastBellHour >= 0 && hInt !== hz.lastBellHour && (hour - hInt) < 0.05) {
            ringPagodaBell(w);
        }
        hz.lastBellHour = hInt;

        // Ondas doradas de la campana.
        for (i = hz.rings.length - 1; i >= 0; i--) {
            hz.rings[i].age += dt;
            if (hz.rings[i].age > 2.2) hz.rings.splice(i, 1);
        }

        // Pez dorado que salta en el arroyo.
        if (hz.fish) {
            hz.fish.age += dt * 1.5;
            if (hz.fish.age >= 1) {
                w.ripples.push({ x: hz.fish.x + hz.fish.dir * 5, y: hz.fish.y, age: 0 });
                hz.fish = null;
            }
        } else {
            hz.tFish -= dt;
            if (hz.tFish <= 0) {
                hz.tFish = 8 + R() * 12;
                if (P.rain < 0.5) {
                    var fy = Math.round(w.yP + 8 + R() * Math.max(4, w.H - w.yP - 14));
                    hz.fish = { x: streamCenterX(w, fy), y: fy, dir: R() < 0.5 ? 1 : -1, age: 0 };
                }
            }
        }

        // Grullas de día y murciélagos de noche.
        hz.tCrane -= dt;
        if (hz.tCrane <= 0) {
            hz.tCrane = 18 + R() * 26;
            if (P.amb > 0.42 && P.rain < 0.5 && hz.cranes.length < 2) {
                var cd = R() < 0.5 ? 1 : -1;
                hz.cranes.push({ x: cd > 0 ? -16 : W + 16, y: Math.round(w.H * (0.1 + R() * 0.2)), dir: cd, speed: 12 + R() * 5, ph: R() * 6 });
            }
        }
        for (i = hz.cranes.length - 1; i >= 0; i--) {
            hz.cranes[i].x += hz.cranes[i].dir * hz.cranes[i].speed * dt;
            if (hz.cranes[i].x < -24 || hz.cranes[i].x > W + 24) hz.cranes.splice(i, 1);
        }
        if (P.night > 0.55) {
            for (i = 0; i < hz.bats.length; i++) {
                var bt = hz.bats[i];
                bt.ph += dt * 7;
                bt.x += bt.vx * dt;
                bt.y += Math.sin(bt.ph * 0.5) * 6 * dt;
                if (bt.x < -12) bt.x = W + 10;
                else if (bt.x > W + 12) bt.x = -10;
            }
        }

        // Pétalos de cerezo y hojas de bambú arrastrados por la brisa.
        hz.tPetal -= dt;
        if (hz.tPetal <= 0 && hz.petals.length < 22) {
            hz.tPetal = 0.55 + R() * 0.7;
            var isLeaf = R() < 0.55;
            var col = isLeaf ? pick(R, [[84, 146, 76], [110, 168, 86], [66, 122, 68]])
                : pick(R, [[248, 186, 206], [254, 214, 228], [238, 152, 180]]);
            hz.petals.push({
                x: R() * W, y: R() * w.yFlat * 0.7,
                vx: 5 + R() * 6, vy: 4 + R() * 3.5, ph: R() * 6, life: 6 + R() * 5, col: col,
                w: isLeaf ? 3 : 2, h: 1
            });
        }
        stepParticles(hz.petals, w, dt);
    }

    function ringPagodaBell(w) {
        var R = Math.random, pg = w.pagoda, hz = w.hz;
        pg.bell = 3.6;
        hz.swayBoost = 1.4;
        var cy = pg.base - Math.round(pg.floors * 7);
        hz.rings.push({ x: pg.cx, y: cy, age: 0 });
        hz.rings.push({ x: pg.cx, y: cy, age: -0.35 });
        for (var i = 0; i < 18; i++) {
            var isLeaf = R() < 0.3;
            hz.petals.push({
                x: pg.cx + (R() - 0.5) * pg.w * 2.4,
                y: cy + (R() - 0.5) * 26,
                vx: (R() - 0.35) * 16, vy: 5 + R() * 6, ph: R() * 6, life: 4 + R() * 4,
                col: isLeaf ? [96, 158, 80] : pick(R, [[250, 186, 208], [255, 224, 234], [242, 154, 184]]),
                w: isLeaf ? 3 : 2, h: 1
            });
        }
    }

    function drawValleLife(ctx, w, P, t) {
        var hz = w.hz, i;
        // Grullas y murciélagos.
        for (i = 0; i < hz.cranes.length; i++) drawCrane(ctx, hz.cranes[i], P, t);
        if (P.night > 0.55) {
            var bc = C([34, 30, 44], P);
            for (i = 0; i < hz.bats.length; i++) {
                var bt = hz.bats[i], bx = Math.round(bt.x), by = Math.round(bt.y), up = Math.floor(bt.ph) % 2 === 0;
                rect(ctx, bx, by, 1, 1, bc);
                rect(ctx, bx - 1, by + (up ? -1 : 1), 1, 1, bc);
                rect(ctx, bx + 1, by + (up ? -1 : 1), 1, 1, bc);
            }
        }

        // Anillos dorados de la campana de la pagoda.
        for (i = 0; i < hz.rings.length; i++) {
            var rg = hz.rings[i];
            if (rg.age < 0) continue;
            var rr = Math.round(6 + rg.age * 24);
            var a = clamp(1 - rg.age / 2.0, 0, 1) * 0.65;
            ctx.globalAlpha = a;
            var col = P.night > 0.3 ? "#ffe494" : "#fff2be";
            // Anillo pixelado en 8 arcos cortos.
            for (var deg = 0; deg < 16; deg++) {
                var ang = deg * Math.PI / 8;
                rect(ctx, rg.x + Math.round(Math.cos(ang) * rr), rg.y + Math.round(Math.sin(ang) * rr * 0.72), 2, 1, col);
            }
        }
        ctx.globalAlpha = 1;

        // Pez saltando en el arroyo.
        if (hz.fish) {
            var f = hz.fish;
            var fx = Math.round(f.x + f.dir * f.age * 5);
            var fy = Math.round(f.y - Math.sin(f.age * Math.PI) * 6);
            rect(ctx, fx - 1, fy, 3, 1, C([242, 134, 52], P));
        }

        drawParticles(ctx, hz.petals, P);
        drawHzLanterns(ctx, w, P, "#ffe296", "#ffb860");
    }

    function pokeValle(w, x, y) {
        var R = Math.random, pg = w.pagoda, B = w.bridge, hz = w.hz, i;
        // 1. Tocar la pagoda: suena la campana, ondas doradas y lluvia de pétalos.
        if (Math.abs(x - pg.cx) <= pg.w * 0.85 && y >= (pg.topY || pg.base - 75) - 6 && y <= pg.base + 8) {
            ringPagodaBell(w);
            return "pagoda";
        }
        // 2. Tocar a un monje: hace reverencia y alumbra su farol.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "hzMonk" && Math.abs(x - c.x) <= 7 && y >= c.y - 14 && y <= c.y + 3) {
                c.bow = 2.6;
                return "monk";
            }
        }
        // 3. Tocar el puente rojo o el arroyo: ondas y pez saltando.
        var sx = streamCenterX(w, clamp(y, w.yStreamTop, w.H));
        if ((x >= B.x0 - 4 && x <= B.x1 + 4 && y >= B.y - B.arch - 12 && y <= B.y + 8) ||
            (y >= w.yStreamTop && Math.abs(x - sx) <= 22)) {
            var ry = clamp(y, w.yP + 5, w.H - 6);
            var rx = streamCenterX(w, ry);
            w.ripples.push({ x: rx, y: ry, age: 0 });
            hz.fish = { x: rx, y: ry, dir: R() < 0.5 ? 1 : -1, age: 0 };
            return "stream";
        }
        // 4. Tocar el bambú: mece los tallos y suelta ráfaga de hojas y pétalos.
        var edgeW = Math.max(20, Math.round(w.W * 0.16));
        if (x <= edgeW || x >= w.W - edgeW || (y >= w.yFlat - 40 && y <= w.yP)) {
            hz.swayBoost = 2.0;
            for (i = 0; i < 12; i++) {
                var isLeaf = R() < 0.65;
                hz.petals.push({
                    x: x + (R() - 0.5) * 24, y: y + (R() - 0.5) * 18,
                    vx: (x < w.W / 2 ? 1 : -1) * (6 + R() * 8), vy: 4 + R() * 5, ph: R() * 6, life: 4 + R() * 3,
                    col: isLeaf ? pick(R, [[84, 146, 76], [116, 174, 88]]) : [250, 194, 214],
                    w: isLeaf ? 3 : 2, h: 1
                });
            }
            return "bamboo";
        }
        return null;
    }

    // =========================================================================================
    // ESCENA 3: dunas — Dunas Estrelladas / Starlit Dunes
    // =========================================================================================

    var DUNAS_FOLK = {
        tops: ["#3c4e7c", "#a84a3c", "#d6c096", "#6a4c7a", "#b87a42", "#2e4858", "#8e3e46"],
        bottoms: ["#3a3028", "#2c2e42", "#5a4636", "#423430"],
        umbrellas: ["#c48a4a", "#9c4838", "#486488"],
        lamp: 0.6, hat: 0.0, hood: 0.65
    };

    // Perfil matemático de duna (ladera larga a barlovento, cresta aguda, cara corta).
    function duneHeight(x, cx, topY, span, baseY) {
        var u, f;
        if (x <= cx) {
            u = (cx - x) / Math.max(1, span);
            f = Math.exp(-Math.pow(u * 1.75, 2));
        } else {
            u = (x - cx) / Math.max(1, span * 0.48);
            f = Math.exp(-Math.pow(u * 1.55, 2));
        }
        return baseY - (baseY - topY) * f;
    }

    function createDunas(W, H, seed, opts) {
        var R = rng(seed || 20251115), i, x, y;
        var w = baseWorld(W, H, opts, "dunas");
        w.noSnow = true;
        w.noWater = true;
        w.yW = Math.round(H * 0.60);        // horizonte del desierto
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.85);
        w.ground = w.yP;
        w.hero = Math.round(W * 0.48);
        w.crowd = 3;
        w.rainChance = 0.04;                // desierto muy seco y despejado

        // Mesetas de arenisca lejanas.
        w.mesas = [];
        if (W >= 220) {
            w.mesas.push({ x0: Math.round(W * 0.08), w: Math.round(W * 0.14), top: Math.round(H * 0.48), sem: 1 });
            w.mesas.push({ x0: Math.round(W * 0.74), w: Math.round(W * 0.16), top: Math.round(H * 0.50), sem: 2 });
        } else {
            w.mesas.push({ x0: Math.round(W * 0.06), w: Math.round(W * 0.24), top: Math.round(H * 0.50), sem: 1 });
        }

        // Dunas lejanas con bruma cálida.
        w.farDunes = [
            { cx: Math.round(W * 0.24), top: Math.round(H * 0.54), span: Math.round(W * 0.22), base: Math.round(H * 0.66), haze: 0.5 },
            { cx: Math.round(W * 0.56), top: Math.round(H * 0.52), span: Math.round(W * 0.26), base: Math.round(H * 0.66), haze: 0.48 },
            { cx: Math.round(W * 0.90), top: Math.round(H * 0.55), span: Math.round(W * 0.20), base: Math.round(H * 0.66), haze: 0.5 }
        ];

        // Dunas principales esculpidas (la grande aloja la caravana en su cresta).
        w.mainDune = {
            cx: Math.round(W * (W >= 240 ? 0.74 : 0.68)),
            top: Math.round(H * 0.47),
            span: Math.round(Math.max(W * 0.34, H * 0.42)),
            base: Math.round(H * 0.79)
        };
        w.leftDune = {
            cx: Math.round(W * 0.22),
            top: Math.round(H * 0.58),
            span: Math.round(Math.max(W * 0.24, H * 0.32)),
            base: Math.round(H * 0.79)
        };

        // Oasis, palmeras, jaimas y fogata centrados alrededor de w.hero (adaptable a vertical).
        var spread = Math.min(Math.round(H * 0.19), Math.round(W * 0.26));
        var oasisY = Math.round(H * 0.80);
        w.oasis = {
            x: w.hero - Math.round(spread * 0.48),
            y: oasisY,
            rx: Math.min(Math.round(H * 0.145), Math.round(W * 0.23)),
            ry: Math.max(5, Math.round(H * 0.024))
        };

        // Palmeras datileras alrededor del estanque del oasis.
        w.oasisPalms = [];
        var palmSpecs = [
            [-0.88, 0.175, -0.22],
            [-0.45, 0.215, 0.12],
            [0.48, 0.155, 0.26],
            [0.88, 0.195, -0.10]
        ];
        for (i = 0; i < palmSpecs.length; i++) {
            var ps = palmSpecs[i];
            w.oasisPalms.push({
                x: Math.round(w.oasis.x + ps[0] * w.oasis.rx),
                y: oasisY - 1 + (i % 2),
                h: Math.round(H * ps[1]),
                lean: ps[2],
                seed: ri(R, 1, 999)
            });
        }
        w.oasisBushes = [];
        for (x = w.oasis.x - w.oasis.rx - 4; x <= w.oasis.x + w.oasis.rx + 4; x += 6) {
            w.oasisBushes.push({ x: x, r: ri(R, 2, 4) });
        }

        // Jaimas beduinas y fogata cálida.
        var campX = w.hero + Math.round(spread * 0.62);
        w.tents = [{ x: clamp(campX, w.oasis.x + w.oasis.rx + 4, W - 26), y: oasisY + 1, w: Math.min(36, Math.round(H * 0.13)), h: Math.round(H * 0.052) }];
        if (W >= 260) {
            w.tents.push({ x: clamp(campX + 38, 12, W - 20), y: oasisY + 2, w: Math.min(28, Math.round(H * 0.10)), h: Math.round(H * 0.044) });
        }
        w.fire = { x: clamp(w.tents[0].x + Math.round(w.tents[0].w * 0.55), 14, W - 14), y: oasisY + 6, stoke: 0 };
        w.restCamels = W >= 240 ? [
            { x: clamp(w.tents[w.tents.length - 1].x + 28, 16, W - 16), y: oasisY + 4, col: [176, 126, 78], dir: -1 },
            { x: clamp(w.tents[w.tents.length - 1].x + 48, 16, W - 14), y: oasisY + 6, col: [194, 144, 92], dir: 1 }
        ] : [];
        for (i = 0; i < w.restCamels.length; i++) {
            var rc0 = w.restCamels[i];
            rc0.st = "rest"; rc0.head = 0; rc0.look = false; rc0.tail = 0; rc0.ph = hash2(i, 71) * 6; rc0.tm = 4 + hash2(i, 72) * 8;
        }

        // Duna baja de primer plano y matorrales secos.
        w.fgDune = [];
        for (x = 0; x < W; x++) {
            w.fgDune.push(Math.round(H * 0.925 - Math.sin(x * 0.022 + 0.8) * (H * 0.022) - Math.sin(x * 0.06) * 1.5));
        }
        w.fgScrub = [];
        for (x = ri(R, 8, 18); x < W - 8; x += ri(R, 22, 42)) {
            if (Math.abs(x - w.hero) < 22) continue;
            w.fgScrub.push({ x: x, y: w.fgDune[x] + 2, seed: ri(R, 1, 999) });
        }
        w.fgRocks = [
            { x: Math.round(W * 0.11), w: Math.round(Math.min(16, W * 0.06)) },
            { x: Math.round(W * 0.87), w: Math.round(Math.min(18, W * 0.07)) }
        ];

        // Silueta contra el cielo: mesetas y crestas de dunas.
        w.sky = [];
        for (x = 0; x < W; x++) {
            var top = Math.round(H * 0.66);
            for (i = 0; i < w.mesas.length; i++) {
                var m = w.mesas[i];
                var e = Math.max(m.x0 - x, x - (m.x0 + m.w), 0);
                if (e < 20) {
                    var mh = e === 0 ? m.top : (e < 4 ? m.top + e * 3 : m.top + 12 + Math.round(Math.pow(e - 4, 1.2) * 1.4));
                    if (mh < top) top = mh;
                }
            }
            for (i = 0; i < w.farDunes.length; i++) {
                var fd = w.farDunes[i];
                var fh = Math.round(duneHeight(x, fd.cx, fd.top, fd.span, fd.base));
                if (fh < top) top = fh;
            }
            var mdH = Math.round(duneHeight(x, w.mainDune.cx, w.mainDune.top, w.mainDune.span, w.mainDune.base));
            var ldH = Math.round(duneHeight(x, w.leftDune.cx, w.leftDune.top, w.leftDune.span, w.leftDune.base));
            w.sky.push(clamp(Math.min(top, mdH, ldH), 0, H - 1));
        }

        genSky(w, R);
        // Cielo desértico extra despejado y estrellado: duplica las estrellas brillantes.
        var extraStars = Math.round(W * H / 700);
        for (i = 0; i < extraStars; i++) {
            w.stars.push({ x: ri(R, 0, W - 1), y: ri(R, 0, Math.round(w.base * 0.82)), b: 0.45 + R() * 0.55 });
        }
        // Vía Láctea pixelada precalculada (banda diagonal de polvo estelar).
        w.milkyWay = [];
        var mwCount = Math.round(W * 0.9);
        for (i = 0; i < mwCount; i++) {
            var u = R();
            var mx = Math.round(W * (0.05 + u * 0.90) + (R() - 0.5) * 18);
            var my = Math.round(w.base * (0.68 - u * 0.62) + (R() - 0.5) * (H * 0.14));
            if (mx >= 0 && mx < W && my >= 2 && my < w.sky[mx] - 2) {
                w.milkyWay.push({ x: mx, y: my, b: 0.18 + R() * 0.36, big: R() < 0.12 });
            }
        }

        w.lanes = [oasisY + 12, Math.min(H - 12, oasisY + 18)];
        initLife(w, R);
        w.critters = [];

        // Caravana de camellos avanzando por la cresta de la duna grande.
        var caravan = [];
        var nCar = W >= 240 ? 5 : 3;
        var riderCols = [[62, 74, 128], [166, 56, 48], [214, 166, 76]];
        for (i = 0; i < nCar; i++) {
            caravan.push({
                off: i * 16,
                col: pick(R, [[168, 118, 74], [186, 134, 86], [154, 106, 68]]),
                rider: i % 2 === 0 ? pick(R, riderCols) : null,
                lantern: i === 0
            });
        }
        w.hz = {
            caravanX: w.mainDune.cx - Math.round(w.mainDune.span * 0.45),
            caravanDir: 1,
            caravan: caravan,
            windGusts: [],
            embers: [],
            hawks: [],
            tWind: 5, tHawk: 8, tMeteor: 4
        };

        // Un camello caminando en el plano del oasis.
        w.critters.push({
            kind: "hzCamel",
            x: ri(R, 14, W - 14), y: oasisY + 15,
            dir: R() < 0.5 ? 1 : -1, speed: 4.5 + R() * 1.5, dist: R() * 10,
            col: [178, 128, 80], rider: [62, 76, 128], bob: 0
        });
        return w;
    }

    function tintDunas(P, w) {
        // Horizonte cálido de arena de día/atardecer y cielo índigo profundo de noche.
        if (P.amb > 0.65 && P.rain < 0.3) {
            P.hor = mix(P.hor, [244, 206, 162], 0.34);
        } else if (P.night > 0.7) {
            P.top = mix(P.top, [10, 8, 30], 0.35);
            P.mid = mix(P.mid, [26, 20, 62], 0.25);
        } else {
            P.hor = mix(P.hor, [244, 148, 96], 0.22);
        }
    }

    // Duna esculpida con sombra dinámica según la hora y ondas de viento.
    function drawDune(ctx, w, d, P, sunSide, hazeAmt) {
        var W = w.W, H = w.H;
        var sandL = lit([244, 206, 144], P), sandM = lit([224, 178, 118], P);
        var sandS = lit([164, 108, 76], P), sandSD = lit([124, 80, 64], P);
        var rim = lit([255, 236, 192], P);
        if (P.night > 0.6) {
            // Bajo la luna, la arena toma un reflejo plateado frío y sombras índigo.
            sandL = mix(sandL, [152, 162, 196], (P.night - 0.6) * 0.55);
            sandS = mix(sandS, [46, 48, 86], (P.night - 0.6) * 0.6);
            sandSD = mix(sandSD, [30, 32, 64], (P.night - 0.6) * 0.6);
        }
        if (hazeAmt) {
            sandL = mix(sandL, P.haze, hazeAmt);
            sandM = mix(sandM, P.haze, hazeAmt);
            sandS = mix(sandS, P.haze, hazeAmt);
            sandSD = mix(sandSD, P.haze, hazeAmt);
            rim = mix(rim, P.haze, hazeAmt);
        }
        var cL = css(sandL), cM = css(sandM), cS = css(sandS), cSD = css(sandSD), cRim = css(rim);
        var hDune = Math.max(1, d.base - d.top);
        var xMin = Math.max(0, Math.round(d.cx - d.span * 1.9));
        var xMax = Math.min(W - 1, Math.round(d.cx + d.span * 1.1));
        // Dirección de la sombra nítida: cuando el sol está a la izquierda (mañana), la cara derecha está en sombra.
        var shadowRight = sunSide >= -0.15;
        var curveSpread = d.span * 0.30;

        for (var x = xMin; x <= xMax; x++) {
            var h = Math.round(duneHeight(x, d.cx, d.top, d.span, d.base));
            if (h >= d.base) continue;
            var bot = Math.min(H, d.base + 1);
            // Curva divisoria entre sol y sombra que cae suavemente desde la cresta.
            var dx = shadowRight ? (d.cx - x) : (x - d.cx);
            if (dx <= 0) {
                // Cara de avalancha en sombra nítida.
                var midY = Math.min(bot, h + Math.round((bot - h) * 0.52));
                rect(ctx, x, h, 1, midY - h, cS);
                if (bot > midY) rect(ctx, x, midY, 1, bot - midY, cSD);
            } else if (dx < curveSpread) {
                // Zona cercana a la cresta donde el borde curvo de sombra se mete suavemente.
                var vSplit = Math.pow(dx / curveSpread, 0.62);
                var splitY = clamp(Math.round(d.top + vSplit * hDune), h, bot);
                if (splitY > h) rect(ctx, x, h, 1, splitY - h, cL);
                if (bot > splitY) rect(ctx, x, splitY, 1, bot - splitY, cS);
                rect(ctx, x, h, 1, 1, cRim);
            } else {
                // Ladera completa al sol con gradiente sutil y ondas de viento.
                var midL = Math.min(bot, h + Math.round((bot - h) * 0.55));
                rect(ctx, x, h, 1, midL - h, cL);
                if (bot > midL) rect(ctx, x, midL, 1, bot - midL, cM);
                rect(ctx, x, h, 1, 1, cRim);
                // Ondas de arena esculpidas por el viento (sin coste alto).
                if (!hazeAmt && (x % 3 === 0)) {
                    for (var wy = h + 4; wy < bot - 2; wy += 6) {
                        if (Math.sin(wy * 0.65 + x * 0.18) > 0.55) rect(ctx, x, wy, 2, 1, cM);
                    }
                }
            }
        }
    }

    // Palmera datilera del oasis con tronco anillado, hojas arqueadas y dátiles.
    function drawDesertPalm(ctx, p, P) {
        var tr = lit([134, 96, 64], P), trC = css(tr), trD = css(mul(tr, 0.72)), trL = css(mix(tr, [248, 224, 186], 0.2));
        var lf = lit([60, 122, 64], P), lfC = css(lf), lfD = css(mul(lf, 0.68)), lfL = css(mix(lf, [200, 228, 138], 0.26));
        var dateC = C([198, 146, 54], P);
        var cx = p.x, cy = p.y - p.h;
        for (var i = 0; i <= p.h; i++) {
            var u = i / Math.max(1, p.h);
            var px = Math.round(p.x + p.lean * p.h * u * u * 1.15);
            var py = Math.round(p.y - i);
            var tw = u < 0.4 ? 3 : 2;
            rect(ctx, px - 1, py, tw, 1, (i % 4 === 0) ? trD : trC);
            rect(ctx, px - 1, py, 1, 1, (i % 4 === 0) ? trD : trL);
            cx = px; cy = py;
        }
        // Dátiles bajo la corona.
        rect(ctx, cx - 2, cy + 2, 2, 2, dateC);
        rect(ctx, cx + 1, cy + 2, 2, 2, dateC);
        // 6 palmas arqueadas.
        var angles = [-2.75, -2.25, -1.7, -1.1, -0.55, -0.15];
        var flen = Math.max(10, Math.round(p.h * 0.34));
        for (var k = 0; k < angles.length; k++) {
            var ang = angles[k];
            var cMain = k % 2 === 0 ? lfC : lfD;
            for (var s = 0; s <= flen; s++) {
                var v = s / flen;
                var fx = Math.round(cx + Math.cos(ang) * s);
                var fy = Math.round(cy + Math.sin(ang) * s * 0.72 + v * v * flen * 0.55);
                rect(ctx, fx, fy, 2, 1, cMain);
                if (k % 2 === 0 && v < 0.7) rect(ctx, fx, fy - 1, 1, 1, lfL);
                if (s > 2 && s % 2 === 0) {
                    var drop = Math.max(1, Math.round(2 + Math.sin(v * Math.PI) * 3));
                    rect(ctx, fx, fy + 1, 1, drop, s % 4 === 0 ? lfD : cMain);
                }
            }
        }
    }

    function drawDunas(ctx, w, P, t) {
        var W = w.W, H = w.H, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var sun = sunPos(w, P.hour);
        var sunSide = sun ? clamp((W / 2 - sun.x) / (W * 0.35), -1, 1) : 0.4;

        // Vía Láctea tenue en noches despejadas del desierto (recortada sobre w.sky).
        if (P.night > 0.52 && P.rain < 0.25 && P.overcast < 0.5) {
            var mwA = clamp((P.night - 0.52) * 2.1, 0, 1) * (1 - P.rain * 3) * (1 - P.overcast);
            for (i = 0; i < w.milkyWay.length; i++) {
                var mw = w.milkyWay[i];
                ctx.globalAlpha = mw.b * mwA;
                rect(ctx, mw.x, mw.y, mw.big ? 2 : 1, 1, mw.big ? "#e8e4ff" : "#b8b4e8");
            }
            ctx.globalAlpha = 1;
        }

        // Mesetas de arenisca lejanas con estratos horizontales.
        var rkL = mix(lit([214, 148, 108], P), P.haze, 0.5);
        var rkD = mix(lit([168, 104, 86], P), P.haze, 0.5);
        var rkTop = mix(lit([242, 196, 152], P), P.haze, 0.4);
        var yFar = Math.round(H * 0.66);
        for (i = 0; i < w.mesas.length; i++) {
            var m = w.mesas[i];
            for (x = Math.max(0, m.x0 - 20); x <= Math.min(W - 1, m.x0 + m.w + 20); x++) {
                var e = Math.max(m.x0 - x, x - (m.x0 + m.w), 0);
                var mh = e === 0 ? m.top + Math.round(hash2(x >> 2, m.sem) * 2)
                    : (e < 4 ? m.top + e * 3 : m.top + 12 + Math.round(Math.pow(e - 4, 1.2) * 1.4));
                if (mh >= yFar) continue;
                var right = x > m.x0 + m.w * 0.62;
                rect(ctx, x, mh, 1, yFar - mh, css(right ? rkD : rkL));
                if (e === 0) {
                    rect(ctx, x, mh, 1, 1, css(rkTop));
                    for (y = mh + 4; y < yFar; y += 5) {
                        if ((y >> 2) % 2 === 0) rect(ctx, x, y, 1, 1, css(rkD));
                    }
                }
            }
        }

        // Dunas lejanas y llano arenoso lejano.
        for (i = 0; i < w.farDunes.length; i++) drawDune(ctx, w, w.farDunes[i], P, sunSide, w.farDunes[i].haze);
        var farFloor = css(mix(lit([226, 186, 132], P), P.haze, 0.45));
        rect(ctx, 0, yFar, W, H - yFar, farFloor);

        // Dunas principales esculpidas.
        drawDune(ctx, w, w.mainDune, P, sunSide, 0);
        drawDune(ctx, w, w.leftDune, P, sunSide, 0);

        // Llano del oasis.
        var sandFloor = lit([230, 188, 128], P);
        if (P.night > 0.6) sandFloor = mix(sandFloor, [120, 126, 164], (P.night - 0.6) * 0.45);
        var sfC = css(sandFloor), sfD = css(mul(sandFloor, 0.88));
        var yFlat = Math.round(H * 0.77);
        rect(ctx, 0, yFlat, W, H - yFlat, sfC);
        for (y = yFlat + 3; y < H; y += 5) {
            for (x = (y % 2) * 9; x < W; x += 18) rect(ctx, x, y, 6, 1, sfD);
        }

        // Estanque turquesa del oasis y borde verde.
        var ox = w.oasis.x, oy = w.oasis.y, rx = w.oasis.rx, ry = w.oasis.ry;
        ell(ctx, ox, oy, rx + 4, ry + 2, C([102, 144, 74], P));
        var wat = mix(P.water, [72, 168, 174], 0.42 * P.amb);
        var watL = mix(wat, [176, 232, 226], 0.35);
        var watD = mix(wat, [36, 94, 120], 0.4);
        ell(ctx, ox, oy, rx, ry, css(watD));
        ell(ctx, ox - 1, oy, Math.max(2, rx - 3), Math.max(1, ry - 1), css(wat));
        ell(ctx, ox - 2, oy - 1, Math.max(2, Math.round(rx * 0.55)), Math.max(1, Math.round(ry * 0.55)), css(watL));

        // Arbustos y palmeras del oasis.
        var bDark = C([72, 118, 60], P), bLight = C([118, 168, 82], P);
        for (i = 0; i < w.oasisBushes.length; i++) {
            var ob = w.oasisBushes[i];
            disc(ctx, ob.x, oy - ry + 1, ob.r, bDark);
            rect(ctx, ob.x - 1, oy - ry - ob.r + 2, 2, 1, bLight);
        }
        for (i = 0; i < w.oasisPalms.length; i++) drawDesertPalm(ctx, w.oasisPalms[i], P);

        // Jaimas beduinas con rayas tejidas y entrada iluminada de noche.
        var night = P.night > 0.32;
        var stA = C([158, 76, 54], P), stB = C([122, 62, 48], P), trim = C([204, 152, 102], P);
        var doorCol = night ? "#ffbe68" : C([58, 38, 38], P);
        for (i = 0; i < w.tents.length; i++) {
            var tn = w.tents[i];
            for (var k = 0; k < tn.w; k++) {
                var tu = Math.abs(k - tn.w / 2) / (tn.w / 2);
                var th = Math.max(4, Math.round(tn.h - tu * tn.h * 0.48));
                rect(ctx, tn.x + k, tn.y - th, 1, th, ((k >> 2) % 2) ? stA : stB);
                rect(ctx, tn.x + k, tn.y - th, 1, 1, trim);
            }
            // Cuerdas tensoras y entrada.
            rect(ctx, tn.x - 3, tn.y - 2, 3, 1, trim);
            rect(ctx, tn.x + tn.w, tn.y - 2, 3, 1, trim);
            rect(ctx, tn.x + Math.floor(tn.w / 2) - 3, tn.y - Math.max(5, Math.round(tn.h * 0.55)), 7, Math.max(5, Math.round(tn.h * 0.55)), doorCol);
        }

        // Anillo de piedras y leños de la fogata.
        var F = w.fire, stC = C([118, 106, 98], P), lgC = C([92, 62, 44], P);
        for (var fk = -4; fk <= 4; fk += 2) rect(ctx, F.x + fk, F.y, 2, 1, stC);
        rect(ctx, F.x - 2, F.y - 1, 5, 1, lgC);
    }

    function drawDunasFront(ctx, w, P) {
        var W = w.W, H = w.H, i, x;
        var sand = lit([166, 114, 78], P), sandD = lit([126, 82, 62], P), rim = lit([232, 184, 126], P);
        if (P.night > 0.6) {
            sand = mix(sand, [48, 48, 84], (P.night - 0.6) * 0.5);
            sandD = mix(sandD, [30, 32, 62], (P.night - 0.6) * 0.5);
            rim = mix(rim, [118, 126, 166], (P.night - 0.6) * 0.5);
        }
        var cS = css(sand), cD = css(sandD), cR = css(rim);
        for (x = 0; x < W; x++) {
            var fy = w.fgDune[x];
            rect(ctx, x, fy, 1, H - fy, cS);
            if (fy + 4 < H) rect(ctx, x, fy + 4, 1, H - fy - 4, cD);
            rect(ctx, x, fy, 1, 1, cR);
        }
        // Matas secas del desierto.
        var scA = C([146, 116, 76], P), scB = C([112, 88, 60], P);
        for (i = 0; i < w.fgScrub.length; i++) {
            var sb = w.fgScrub[i];
            for (var k = -2; k <= 2; k++) {
                var bh = 3 + Math.floor(hash2(sb.seed, k + 5) * 4);
                rect(ctx, sb.x + k, sb.y - bh, 1, bh, (k % 2) ? scA : scB);
            }
        }
        // Piedras de arenisca.
        var rkC = C([138, 112, 96], P), rkL = C([182, 150, 124], P);
        for (i = 0; i < w.fgRocks.length; i++) {
            var rk = w.fgRocks[i], ry = w.fgDune[clamp(rk.x, 0, W - 1)] + 4;
            ell(ctx, rk.x, ry, rk.w * 0.5, rk.w * 0.3, rkC);
            ell(ctx, rk.x - 1, ry - 1, rk.w * 0.3, Math.max(1, rk.w * 0.16), rkL);
        }
    }

    function drawDunasAmbient(ctx, w, P, t) {
        var i;
        // Brillos suaves sobre el estanque del oasis.
        var ox = w.oasis.x, oy = w.oasis.y, rx = w.oasis.rx, ry = w.oasis.ry;
        var glint = P.night > 0.45 ? "#e6e8ff" : "#e8faf6";
        for (i = 0; i < 7; i++) {
            var gx = ox + Math.round((hash2(i, 91) - 0.5) * rx * 1.4 + Math.sin(t * 1.2 + i) * 2);
            var gy = oy + Math.round((hash2(i, 93) - 0.5) * ry * 1.2);
            ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2.1 + i * 1.7);
            rect(ctx, gx, gy, 3, 1, glint);
        }
        ctx.globalAlpha = 1;

        // Resplandor cálido en las entradas de las jaimas.
        for (i = 0; i < w.tents.length; i++) {
            var tn = w.tents[i];
            drawLanternGlow(ctx, tn.x + Math.floor(tn.w / 2), tn.y - 3, 11, P, t, 50 + i, w.fire.stoke > 0 ? 0.7 : 0);
        }

        // Fogata viva de tarde/noche/madrugada (o cuando el usuario la aviva).
        var fireActive = (P.night > 0.28 || P.hour >= 18 || P.hour < 6.5 || w.fire.stoke > 0) && P.rain < 0.25;
        if (fireActive) {
            drawFlames(ctx, w.fire.x, w.fire.y - 1, t);
            drawSmoke(ctx, P, w.fire.x, w.fire.y - 8, t, 1, 0.55);
            if (w.fire.stoke > 0) {
                ctx.globalAlpha = 0.22 * clamp(w.fire.stoke / 2, 0, 1);
                disc(ctx, w.fire.x, w.fire.y - 3, 14, "#ffc468");
                ctx.globalAlpha = 1;
            }
        }
    }

    function spawnSandGust(w, x, y, count) {
        var R = Math.random, hz = w.hz;
        var n = count || 18;
        for (var i = 0; i < n; i++) {
            if (hz.windGusts.length >= 60) break;
            hz.windGusts.push({
                x: x + (R() - 0.5) * 34,
                y: y + (R() - 0.5) * 18,
                vx: 24 + R() * 26,
                vy: -3 + R() * 7,
                len: ri(R, 3, 8),
                life: 1.2 + R() * 1.4,
                max: 2.2
            });
        }
    }

    function stepDunas(w, dt, hour, P) {
        var R = Math.random, W = w.W, hz = w.hz, i;
        restyleFolk(w, DUNAS_FOLK);
        if (w.fire.stoke > 0) w.fire.stoke = Math.max(0, w.fire.stoke - dt);

        // Caravana avanzando serenamente por la cresta de la duna principal.
        hz.caravanX += hz.caravanDir * 3.4 * dt;
        var minX = Math.max(-40, w.mainDune.cx - w.mainDune.span * 1.45);
        var maxX = Math.min(W + 90, w.mainDune.cx + w.mainDune.span * 0.95);
        if (hz.caravanX > maxX) hz.caravanX = minX - 40;

        // Camellos en primer plano.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind !== "hzCamel") continue;
            if (c.bob > 0) c.bob = Math.max(0, c.bob - dt);
            c.x += c.dir * c.speed * dt;
            c.dist += c.speed * dt;
            if (c.x < -18) c.x = W + 16;
            else if (c.x > W + 18) c.x = -16;
        }

        // Camellos echados: cambian de postura, sacuden la cola y a veces se levantan un rato.
        for (i = 0; i < w.restCamels.length; i++) {
            var rc = w.restCamels[i];
            rc.tm -= dt;
            if (rc.tail > 0) rc.tail = Math.max(0, rc.tail - dt);
            else if (R() < dt * 0.15) rc.tail = 0.8;
            if (rc.tm > 0) continue;
            if (rc.st === "up") { rc.st = "rest"; rc.head = 0; rc.tm = 15 + R() * 25; continue; }
            var roll = R();
            if (roll < 0.15) { rc.st = "up"; rc.head = 0; rc.tm = 6 + R() * 8; }
            else if (roll < 0.55) { rc.head = rc.head ? 0 : 1; rc.tm = 3 + R() * 6; }
            else { rc.look = !rc.look; rc.tm = 3 + R() * 7; }
        }

        // Brisa ocasional de arena sobre las crestas.
        hz.tWind -= dt;
        if (hz.tWind <= 0) {
            hz.tWind = 6 + R() * 10;
            spawnSandGust(w, w.mainDune.cx - w.mainDune.span * 0.3, w.mainDune.top + 8, 8);
        }
        for (i = hz.windGusts.length - 1; i >= 0; i--) {
            var g = hz.windGusts[i];
            g.x += g.vx * dt; g.y += g.vy * dt; g.life -= dt;
            if (g.life <= 0 || g.x > W + 16) hz.windGusts.splice(i, 1);
        }

        // Chispas extra cuando se aviva la fogata.
        for (i = hz.embers.length - 1; i >= 0; i--) {
            var em = hz.embers[i];
            em.x += (em.vx + Math.sin(em.life * 6) * 4) * dt;
            em.y += em.vy * dt;
            em.life -= dt;
            if (em.life <= 0) hz.embers.splice(i, 1);
        }

        // Estrellas fugaces más frecuentes en la noche despejada del desierto.
        hz.tMeteor -= dt;
        if (hz.tMeteor <= 0) {
            hz.tMeteor = 10 + R() * 18;
            if (P.night > 0.72 && P.rain < 0.15) {
                var md = R() < 0.5 ? -1 : 1;
                w.meteors.push({ x: W * (0.15 + R() * 0.7), y: 6 + R() * w.base * 0.35, vx: md * (68 + R() * 24), vy: 24 + R() * 14, life: 0.75 + R() * 0.35 });
            }
        }

        // Halcones del desierto planeando de día.
        hz.tHawk -= dt;
        if (hz.tHawk <= 0) {
            hz.tHawk = 18 + R() * 25;
            if (P.amb > 0.55 && P.rain < 0.3 && hz.hawks.length < 2) {
                var hd = R() < 0.5 ? 1 : -1;
                var hcx = hd > 0 ? -24 : W + 24, hcy = Math.round(w.H * (0.12 + R() * 0.18));
                hz.hawks.push({
                    cx: hcx, cy: hcy, x: hcx, y: hcy,
                    r: 16 + R() * 12, ph: R() * 6, drift: hd * (4 + R() * 3), life: 45 + R() * 30
                });
            }
        }
        for (i = hz.hawks.length - 1; i >= 0; i--) {
            var hk = hz.hawks[i];
            hk.ph += dt * 0.55; hk.cx += hk.drift * dt; hk.life -= dt;
            if (hk.life <= 0) hk.cx += hk.drift * dt * 5;
            hk.x = hk.cx + Math.cos(hk.ph) * hk.r;
            hk.y = hk.cy + Math.sin(hk.ph) * hk.r * 0.25;
            if (hk.cx < -50 || hk.cx > W + 50) hz.hawks.splice(i, 1);
        }
    }

    function drawDunasLife(ctx, w, P, t) {
        var hz = w.hz, i;

        // Halcones planeando alto.
        var hkC = C([62, 48, 42], P);
        for (i = 0; i < hz.hawks.length; i++) {
            var hk = hz.hawks[i], hx = Math.round(hk.x), hy = Math.round(hk.y);
            var wing = Math.sin(hk.ph * 2) > 0.5 ? -1 : 0;
            rect(ctx, hx - 3, hy + wing, 3, 1, hkC);
            rect(ctx, hx, hy, 2, 1, hkC);
            rect(ctx, hx + 2, hy + wing, 3, 1, hkC);
        }

        // Caravana de camellos sobre la cresta de la duna principal.
        var D = w.mainDune;
        var stepIdx = Math.floor(t * 2.8);
        for (i = 0; i < hz.caravan.length; i++) {
            var cv = hz.caravan[i];
            var cx = hz.caravanX - hz.caravanDir * cv.off;
            if (cx < -16 || cx > w.W + 16) continue;
            var cy = Math.round(duneHeight(cx, D.cx, D.top, D.span, D.base)) + 1;
            drawCamelSprite(ctx, cx, cy, hz.caravanDir, cv.col, P, stepIdx + i, cv.rider, false, false, true);
            if (cv.lantern && P.night > 0.35) {
                var lx = Math.round(cx + hz.caravanDir * 8), ly = cy - 7;
                ctx.globalAlpha = 0.22 * P.night;
                disc(ctx, lx, ly, 4, "#ffc468");
                ctx.globalAlpha = 1;
                rect(ctx, lx, ly, 1, 1, "#fff0b0");
            }
        }

        // Camellos echados junto al campamento.
        if (!w.hz.restDraw) w.hz.restDraw = sizedCritter(drawRestCamel, 0.85, 1.15, 0.3);
        for (i = 0; i < w.restCamels.length; i++) w.hz.restDraw(ctx, w.restCamels[i], P, t);

        // Viento de arena dorado cruzando las dunas.
        var gustCol = css(P.night > 0.55 ? [178, 174, 206] : lit([252, 224, 168], P));
        for (i = 0; i < hz.windGusts.length; i++) {
            var g = hz.windGusts[i];
            ctx.globalAlpha = clamp(g.life / g.max, 0, 1) * 0.55;
            rect(ctx, g.x, g.y, g.len, 1, gustCol);
        }
        ctx.globalAlpha = 1;

        // Chispas de la fogata al ser avivada.
        for (i = 0; i < hz.embers.length; i++) {
            var em = hz.embers[i];
            ctx.globalAlpha = clamp(em.life, 0, 1);
            rect(ctx, em.x, em.y, 1, 1, em.life > 0.6 ? "#fff0a0" : "#ff9438");
        }
        ctx.globalAlpha = 1;

        drawHzLanterns(ctx, w, P, "#ffda88", "#ffa848");
    }

    function pokeDunas(w, x, y) {
        var R = Math.random, hz = w.hz, i;
        var sx = clamp(Math.round(x), 0, w.W - 1);

        // 1. Tocar el cielo: de noche lanza una estrella fugaz brillante; de día convoca un halcón y brisa.
        if (y < w.sky[sx]) {
            if (P_night(w) > 0.35) {
                var dir = x > w.W * 0.5 ? -1 : 1;
                w.meteors.push({ x: x, y: y, vx: dir * (78 + R() * 24), vy: 24 + R() * 14, life: 0.95 });
                if (R() < 0.55) {
                    w.meteors.push({ x: clamp(x + (R() - 0.5) * 40, 8, w.W - 8), y: Math.max(4, y - 6 + R() * 12), vx: dir * 72, vy: 26, life: 0.75 });
                }
                return "meteor";
            }
            var hd = x < w.W / 2 ? 1 : -1, hcy = Math.max(12, y);
            hz.hawks.push({ cx: x, cy: hcy, x: x, y: hcy, r: 16, ph: 0, drift: hd * 7, life: 22 });
            spawnSandGust(w, x, Math.min(w.H - 20, w.sky[sx] + 10), 14);
            return "desert_sky";
        }

        // 1b. Tocar un camello echado (antes que la fogata, que está al lado): se levanta o se echa.
        for (i = 0; i < w.restCamels.length; i++) {
            var rc = w.restCamels[i];
            if (Math.abs(x - rc.x) <= 11 && y >= rc.y - (rc.st === "up" ? 19 : 11) && y <= rc.y + 2) {
                if (rc.st === "up") { rc.st = "rest"; rc.tm = 10 + R() * 10; }
                else { rc.st = "up"; rc.head = 1; rc.tm = 8; }
                spawnSandGust(w, rc.x, rc.y - 2, 6);
                return "camel";
            }
        }

        // 2. Tocar la fogata o las jaimas: aviva el fuego y lanza chispas al cielo.
        if (Math.abs(x - w.fire.x) <= 16 && Math.abs(y - w.fire.y) <= 14) {
            w.fire.stoke = 3.5;
            for (i = 0; i < 16; i++) {
                hz.embers.push({
                    x: w.fire.x + (R() - 0.5) * 6, y: w.fire.y - 3,
                    vx: (R() - 0.5) * 14 + 4, vy: -(14 + R() * 18), life: 0.9 + R() * 1.1
                });
            }
            return "fire";
        }

        // 3. Tocar el estanque del oasis: ondas en el agua turquesa.
        var ox = (x - w.oasis.x) / Math.max(1, w.oasis.rx + 4);
        var oy = (y - w.oasis.y) / Math.max(1, w.oasis.ry + 4);
        if (ox * ox + oy * oy <= 1.2) {
            w.ripples.push({ x: x, y: y, age: 0 });
            return "oasis";
        }

        // 4. Tocar un camello en primer plano: cabecea y levanta arena.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "hzCamel" && Math.abs(x - c.x) <= 12 && y >= c.y - 20 && y <= c.y + 3) {
                c.bob = 1.4;
                spawnSandGust(w, c.x, c.y - 2, 8);
                return "camel";
            }
        }

        // 5. Tocar cualquier duna o arena: levanta una ráfaga dorada de viento de arena.
        spawnSandGust(w, x, y, 22);
        return "sand";
    }

    // ---------- registro en SCENES ----------

    SCENES.torii = {
        create: createTorii,
        draw: drawTorii,
        front: drawToriiFront,
        ambient: drawToriiAmbient,
        step: stepTorii,
        life: drawToriiLife,
        tint: tintTorii,
        poke: pokeTorii
    };

    SCENES.valle = {
        create: createValle,
        draw: drawValle,
        front: drawValleFront,
        ambient: drawValleAmbient,
        step: stepValle,
        life: drawValleLife,
        tint: tintValle,
        poke: pokeValle
    };

    SCENES.dunas = {
        create: createDunas,
        draw: drawDunas,
        front: drawDunasFront,
        ambient: drawDunasAmbient,
        step: stepDunas,
        life: drawDunasLife,
        tint: tintDunas,
        poke: pokeDunas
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
    CRITTERS.hzHeron = sizedCritter(CRITTERS.hzHeron, 0.85, 1.15, 0);
    CRITTERS.hzCamel = sizedCritter(CRITTERS.hzCamel, 0.85, 1.15, 0);
    // ---------- Yōkai de la noche en el santuario ----------
    // Hitodama: llamitas azules de espíritu con cola que flotan sobre el lago (se reflejan en el agua).
    // Chōchin-obake: un farol de papel con un ojo y lengua larga que sale a brincar por el andador de piedra;
    // los monjes que se lo cruzan le hacen una reverencia. Tocarlo le saca la lengua y lo hace dar un salto.

    function hzDrawChochin(ctx, c, P, t) {
        var x = Math.round(c.x), d = c.dir, hop = c.hop > 0 ? Math.round(Math.sin(Math.PI * (1 - c.hop / c.hopT)) * c.hopH) : 0;
        var y = Math.round(c.y) - hop, A = clamp(c.a, 0, 1);
        if (A <= 0.01) return;
        var paper = [236, 214, 160], rib = [176, 120, 72];
        var glow = OPT.noFlash ? 1 : 0.85 + 0.15 * Math.sin(t * 7 + c.ph);
        var k;
        ctx.globalAlpha = 0.25 * A;
        ell(ctx, x, Math.round(c.y) + 1, 5, 1, "#1a1410");
        ctx.globalAlpha = 0.18 * A * glow;
        disc(ctx, x, y - 7, 9, "#ffb84a");
        ctx.globalAlpha = A;
        // Cuerpo de farol (abombado) con costillas de bambú y una rasgadura que hace de boca.
        var rows = [3, 4, 5, 5, 5, 5, 5, 4, 3];
        for (k = 0; k < rows.length; k++) {
            var ry = y - 12 + k, hw = rows[k];
            rect(ctx, x - hw, ry, hw * 2 + 1, 1, css(mix(paper, [255, 196, 96], 0.35 * glow)));
            if (k % 3 === 1) rect(ctx, x - hw, ry, hw * 2 + 1, 1, css(rib));
        }
        rect(ctx, x - 2, y - 13, 5, 1, "#2a2220");
        rect(ctx, x - 2, y - 3, 5, 1, "#2a2220");
        // Ojo grande que parpadea y mira hacia donde va.
        var blink = (t + c.ph) % 4 < 0.15;
        if (blink) rect(ctx, x - 1 + d, y - 9, 3, 1, "#2a2220");
        else {
            rect(ctx, x - 1 + d, y - 10, 3, 3, "#fbfbf4");
            rect(ctx, x + d + (d > 0 ? 1 : 0), y - 9, 1, 1, "#1a1410");
        }
        // Boca rasgada y lengua roja que se asoma (larga cuando lo tocas).
        rect(ctx, x - 2 + d, y - 6, 4, 1, "#5a2a20");
        var tongue = c.lick > 0 ? 5 : (Math.floor(t * 1.5 + c.ph) % 3 === 0 ? 2 : 0);
        if (tongue) {
            rect(ctx, x + d * 2, y - 6, 1, 1, "#e0484a");
            for (k = 1; k <= tongue; k++) rect(ctx, x + d * (2 + k), y - 6 + (k > 2 ? 1 : 0), 1, 1, "#e0484a");
        }
        // Asita para colgar arriba.
        rect(ctx, x, y - 15, 1, 2, "#2a2220");
        ctx.globalAlpha = 1;
    }
    CRITTERS.hzChochin = hzDrawChochin;

    function hzStepChochin(w, dt, hour, P) {
        var R = Math.random, c = w.hzChochin, i;
        w.hzChochinT -= dt;
        if (!c && P.night > 0.6 && w.hzChochinT <= 0) {
            w.hzChochinT = 60 + R() * 90;
            if (R() < 0.75) {
                var dir = R() < 0.5 ? 1 : -1;
                c = w.hzChochin = {
                    kind: "hzChochin", x: dir > 0 ? -8 : w.W + 8, y: w.lanes[0], dir: dir,
                    a: 1, hop: 0, hopT: 0.5, hopH: 4, pause: 0, lick: 0, ph: R() * 6
                };
                w.critters.push(c);
            }
        }
        if (!c) return;
        if (c.lick > 0) c.lick -= dt;
        if (c.hop > 0) {
            c.hop -= dt;
            c.x += c.dir * 14 * dt;
        } else if (c.pause > 0) c.pause -= dt;
        else { c.hop = c.hopT = 0.45 + R() * 0.2; c.hopH = 3 + Math.round(R() * 3); c.pause = R() < 0.2 ? 1.5 + R() * 2 : 0.15 + R() * 0.3; }
        if (P.night < 0.4) c.a -= dt * 0.5;
        if (c.x < -14 || c.x > w.W + 14 || c.a <= 0) {
            w.critters.splice(w.critters.indexOf(c), 1);
            w.hzChochin = null;
            return;
        }
        for (i = 0; i < w.critters.length; i++) {
            var m = w.critters[i];
            if (m.kind === "hzMonk" && !(m.bow > 0) && Math.abs(m.x - c.x) < 14 && !m.hzSaw) {
                m.bow = 1.6; m.hzSaw = true;
                c.pause = 1.2; c.dir = m.x > c.x ? 1 : -1;
            }
            if (m.kind === "hzMonk" && Math.abs(m.x - c.x) > 40) m.hzSaw = false;
        }
    }

    function hzMakeSpirits(w) {
        var R = Math.random;
        w.hzSpirits = [];
        var n = Math.max(3, Math.round(w.W / 150));
        for (var i = 0; i < n; i++) {
            w.hzSpirits.push({
                cx: w.W * (0.15 + R() * 0.7), cy: w.yW + 6 + R() * Math.max(6, (w.yP - w.yW) * 0.5),
                rx: 18 + R() * 30, ry: 3 + R() * 5, sp: 0.15 + R() * 0.2, ph: R() * 6.28,
                x: 0, y: 0, px: 0, py: 0, a: 0, flare: 0
            });
        }
    }

    function hzStepSpirits(w, dt, P) {
        if (!w.hzSpirits) return;
        var on = P.night > 0.6 && w.rain < 0.5;
        for (var i = 0; i < w.hzSpirits.length; i++) {
            var s = w.hzSpirits[i];
            s.ph += dt * s.sp;
            s.px = s.x; s.py = s.y;
            s.x = s.cx + Math.sin(s.ph) * s.rx;
            s.y = s.cy + Math.sin(s.ph * 2) * s.ry - 6;
            if (s.flare > 0) s.flare -= dt;
            s.a += clamp((on ? 1 : 0) - s.a, -dt * 0.4, dt * 0.4);
        }
    }

    function hzDrawSpirits(ctx, w, P, t) {
        if (!w.hzSpirits) return;
        for (var i = 0; i < w.hzSpirits.length; i++) {
            var s = w.hzSpirits[i];
            if (s.a <= 0.02) continue;
            var x = Math.round(s.x), y = Math.round(s.y), k;
            var vx = s.x - s.px, vy = s.y - s.py, vl = Math.sqrt(vx * vx + vy * vy) || 1;
            var fl = OPT.noFlash ? 1 : 0.8 + 0.2 * Math.sin(t * 8 + i * 2);
            var big = s.flare > 0 ? 1.6 : 1;
            for (var pass = 0; pass < 2; pass++) {
                var yy = pass ? y + 12 : y;               // reflejo en el agua bajo la llamita
                if (pass && (yy <= w.yW || yy >= w.yP)) continue;
                var mA = pass ? 0.3 : 1;
                ctx.globalAlpha = 0.16 * s.a * fl * mA;
                disc(ctx, x, yy, Math.round(6 * big), "#7ab8ff");
                // Cola que se arrastra detrás.
                for (k = 1; k <= 5; k++) {
                    ctx.globalAlpha = (0.5 - k * 0.08) * s.a * mA;
                    rect(ctx, Math.round(x - vx / vl * k * 1.6), Math.round(yy - (pass ? -1 : 1) * vy / vl * k * 1.6) - (pass ? 0 : Math.round(k * 0.3)), 1, 1, "#8ec8ff");
                }
                ctx.globalAlpha = 0.65 * s.a * fl * mA;
                rect(ctx, x - 1, yy - 1, 3, 3, "#78b4ff");
                ctx.globalAlpha = 0.95 * s.a * mA;
                rect(ctx, x, yy - 1, 1, 2, "#eaf6ff");
            }
        }
        ctx.globalAlpha = 1;
    }

    (function () {
        var S = SCENES.torii;
        var c0 = S.create, s0 = S.step, l0 = S.life, p0 = S.poke;
        S.create = function (W, H, seed, opts) {
            var w = c0(W, H, seed, opts);
            hzMakeSpirits(w);
            w.hzChochin = null;
            w.hzChochinT = 8 + Math.random() * 12;
            return w;
        };
        S.step = function (w, dt, hour, P) { s0(w, dt, hour, P); hzStepSpirits(w, dt, P); hzStepChochin(w, dt, hour, P); };
        S.life = function (ctx, w, P, t) { l0(ctx, w, P, t); hzDrawSpirits(ctx, w, P, t); };
        S.poke = function (w, x, y) {
            var c = w.hzChochin, i;
            if (c && Math.abs(x - c.x) < 7 && y > c.y - 18 && y < c.y + 2) {
                c.lick = 1.4; c.hop = c.hopT = 0.6; c.hopH = 8; c.pause = 0.8;
                return "chochin";
            }
            if (w.hzSpirits) for (i = 0; i < w.hzSpirits.length; i++) {
                var s = w.hzSpirits[i];
                if (s.a > 0.4 && Math.abs(x - s.x) < 7 && Math.abs(y - s.y) < 7) {
                    for (var j = 0; j < w.hzSpirits.length; j++) { w.hzSpirits[j].flare = 1.5; w.hzSpirits[j].sp *= -1; }
                    return "hitodama";
                }
            }
            return p0(w, x, y);
        };
    })();
})();
