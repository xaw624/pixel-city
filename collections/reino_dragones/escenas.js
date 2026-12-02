// Reino de Dragones: tres escenarios en código para el motor pixel-city (Yoli).
//   castillo_dragon   Castillo del Dragón: castillo de piedra con torres, banderas, puente levadizo,
//                     guardias en la muralla, pueblo medieval al pie y dragones que pasan (y a veces
//                     se posan en el torreón).
//   nido_volcan       Nido en el Volcán: volcán con ríos de lava que fluyen, humo y brasas, un nido con
//                     huevos que tiemblan y eclosionan, y la madre dragona posada que los cuida.
//   bosque_encantado  Bosque Encantado: árbol gigante con casa, puerta redonda y farol, hongos gigantes,
//                     hadas que vuelan de hongo en hongo, conejos, venados y un dragoncito azul.
//
// Se carga después de scene.js: usa sus funciones como globales (rng, ri, pick, css, lit, rect, disc,
// ell, makeRidge, genSky, initLife, newPerson, drawPerson, drawSmoke, drawTowedBanner, drawDeer...).
// Lo que deja global lleva el prefijo rd_: FLYERS.rd_dragon, CRITTERS.rd_* y VEHICLES.rd_*.
// Probar: preview.html?pack=reino_dragones&scene=castillo_dragon&hour=20&sim=30&live=1
(function () {
    "use strict";

    // ---------- ayudas ----------

    function C(c, P) { return css(lit(c, P)); }

    // Línea de un pixel (Bresenham) con el fillStyle actual.
    function line(ctx, x0, y0, x1, y1) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
        for (var n = 0; n < 600; n++) {
            ctx.fillRect(x0, y0, 1, 1);
            if (x0 === x1 && y0 === y1) break;
            var e2 = 2 * e;
            if (e2 >= dy) { e += dy; x0 += sx; }
            if (e2 <= dx) { e += dx; y0 += sy; }
        }
    }

    // Triángulo relleno fila por fila con el fillStyle actual.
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

    // Mundo vacío con todas las listas que el motor común espera encontrar.
    function baseWorld(W, H, opts, id) {
        var w = { W: W, H: H, opts: opts || {}, scene: id, noGulls: true, noBoats: true, noWater: true };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        return w;
    }

    // Estrellas, nubes, listas de la vida y el dragón con la hora ya cruzando el cielo.
    function finishWorld(w, R) {
        genSky(w, R);
        initLife(w, R);
        w.critters = []; w.rdDragons = []; w.rdFire = []; w.rdBats = []; w.rdFx = [];
        w.flyer = FLYERS.rd_dragon.make(w, R() < 0.5 ? 1 : -1, R);
        w.flyer.kind = "rd_dragon";
        w.flyer.x = Math.round(w.W * (0.2 + R() * 0.4));
        w.timers.dragon = 3 + R() * 5;
        w.timers.bat = 2;
    }

    // Ventana encendida según la hora (cambia cada media hora).
    function lampOn(seed, hour, P, extra) {
        return P.night > 0.3 && hash2(seed, Math.floor(hour * 2)) < occupancy(hour) + (extra === undefined ? 0.2 : extra);
    }

    // Muro de piedra: bloques escalonados con junta oscura y alguno más claro u oscuro.
    function stones(ctx, x0, y0, ww, hh, c, P, seed, bh) {
        bh = bh || 3;
        var base = lit(c, P), cb = css(base), cd = css(mul(base, 0.76)), cl = css(mix(base, [255, 250, 235], 0.13)), cs = css(mul(base, 0.9));
        rect(ctx, x0, y0, ww, hh, cb);
        for (var r = 0, y = y0; y < y0 + hh; y += bh, r++) {
            var off = (r % 2) * 3, rh = Math.min(bh, y0 + hh - y), full = rh === bh ? 1 : 0;
            ctx.fillStyle = cd;
            if (full) ctx.fillRect(x0, y + bh - 1, ww, 1);
            for (var x = x0 - off; x < x0 + ww; x += 6) {
                if (x >= x0) { ctx.fillStyle = cd; ctx.fillRect(x, y, 1, rh - full); }
                var hv = hash2(seed + x * 13, r * 7 + seed);
                if (hv < 0.16 || hv > 0.86) {
                    var bx = Math.max(x0, x + 1), bw = Math.min(x + 6, x0 + ww) - bx;
                    if (bw > 0 && rh - full > 0) rect(ctx, bx, y, bw, rh - full, hv < 0.16 ? cl : cs);
                }
            }
        }
    }

    // Luz de lado (de la izquierda) sobre un volumen: franja clara a la izquierda, sombra a la derecha.
    function volume(ctx, x, y, ww, hh, P, lf, df) {
        ctx.globalAlpha = 0.14 * P.amb;
        rect(ctx, x, y, Math.max(1, Math.round(ww * lf)), hh, "#fff4dc");
        ctx.globalAlpha = 0.24;
        var dw = Math.max(1, Math.round(ww * df));
        rect(ctx, x + ww - dw, y, dw, hh, "#140c1c");
        ctx.globalAlpha = 1;
    }

    // Techo cónico de torre: base en la fila y, mitad del ancho half, altura h; tejas en hileras.
    function cone(ctx, cx, y, half, h, col, P) {
        var c = lit(col, P), cm = css(c), cl = css(mix(c, [255, 240, 220], 0.2)), cd = css(mul(c, 0.68)), ck = css(mul(c, 0.52));
        for (var r = 0; r < h; r++) {
            var hw = Math.round(half * (1 - r / h)), x0 = cx - hw, ww = hw * 2 + 1;
            rect(ctx, x0, y - r, ww, 1, cm);
            rect(ctx, x0, y - r, Math.max(1, Math.round(ww * 0.28)), 1, cl);
            var ds = Math.round(hw * 0.4);
            rect(ctx, cx + ds, y - r, hw - ds + 1, 1, cd);
            if (r % 3 === 1) { ctx.fillStyle = ck; for (var k = x0 + (r % 2); k < x0 + ww; k += 3) ctx.fillRect(k, y - r, 1, 1); }
        }
        rect(ctx, cx - half - 1, y + 1, half * 2 + 3, 1, ck);
    }

    // Banderín que ondea desde la punta del mástil (x, y) hacia d; la punta va en cola de golondrina.
    function flag(ctx, x, y, len, hh, c1, c2, t, d, P, seed) {
        var a = C(c1, P), b = c2 ? C(c2, P) : a, dk = css(mul(lit(c1, P), 0.75));
        for (var k = 0; k < len; k++) {
            var o = Math.round(Math.sin(t * 4.2 - k * 0.8 + seed) * (k + 1) / len * 1.4);
            var X = x + d * (k + 1), Y = y + o;
            if (k === len - 1) { rect(ctx, X, Y, 1, 1, a); rect(ctx, X, Y + hh - 1, 1, 1, a); continue; }
            rect(ctx, X, Y, 1, hh, o > 0 ? dk : a);
            if (hh >= 3 && k > 0 && k < len - 2) rect(ctx, X, Y + Math.floor(hh / 2), 1, 1, b);
        }
    }

    // Llamita de antorcha o brasero con su halo de noche (capa ambiental, 4 fps).
    function torch(ctx, x, y, t, seed, P, big) {
        var k = OPT.noFlash ? 0.5 : hash2(seed, Math.floor(t * 4));
        if (P.night > 0.3) {
            ctx.globalAlpha = 0.13 * P.night;
            disc(ctx, x, y - 2, (big ? 9 : 6) + Math.round(k * 2), "#ffb050");
            ctx.globalAlpha = 0.22 * P.night;
            disc(ctx, x, y - 2, big ? 4 : 3, "#ffd080");
            ctx.globalAlpha = 1;
        }
        rect(ctx, x - (big ? 1 : 0), y - 1, big ? 3 : 1, 1, "#ff7a28");
        rect(ctx, x - (k < 0.5 ? 1 : 0), y - 2, 2, 1, "#ffb040");
        rect(ctx, x, y - 3 - (k > 0.6 ? 1 : 0), 1, 1 + (k > 0.6 ? 1 : 0), "#ffe488");
        if (big && k > 0.3) rect(ctx, x + (k > 0.65 ? 1 : -1), y - 3, 1, 1, "#ffb040");
    }

    // Árbol de copa redonda (bolitas como los de la ciudad) con base en (x, y).
    function makeRound(R, x, y, r) {
        var t = { x: x, y: y, r: r, puffs: [] }, n = 4 + Math.round(r / 3);
        for (var i = 0; i < n; i++) {
            var pr = Math.max(3, Math.round(r * (0.45 + R() * 0.3)));
            t.puffs.push({ dx: Math.round((R() - 0.5) * r * 1.3), dy: Math.round(-r * 0.9 - R() * r * 0.9), r: pr, dots: [ri(R, -2, 2), ri(R, -2, 2)] });
        }
        return t;
    }
    function drawRound(ctx, t, P, col, k, snow) {
        var base = lit(col, P);
        if (k) base = mix(base, P.haze, k);
        var dark = css(mul(base, 0.7)), mid = css(base), light = css(mix(base, [210, 236, 170], 0.22));
        if (snow > 0.15) light = css(mix(mix(base, [210, 236, 170], 0.22), lit([236, 240, 248], P), clamp(snow * 1.2, 0, 1)));
        rect(ctx, t.x - 1, t.y - Math.round(t.r * 0.9), 3, Math.round(t.r * 0.9), C([80, 58, 44], P));
        var i, p;
        for (i = 0; i < t.puffs.length; i++) { p = t.puffs[i]; disc(ctx, t.x + p.dx, t.y + p.dy + 2, p.r, dark); }
        for (i = 0; i < t.puffs.length; i++) { p = t.puffs[i]; disc(ctx, t.x + p.dx, t.y + p.dy, p.r - 1, mid); }
        for (i = 0; i < t.puffs.length; i++) {
            p = t.puffs[i];
            disc(ctx, t.x + p.dx - 1, t.y + p.dy - 2, Math.max(1, Math.round(p.r * 0.4)), light);
            rect(ctx, t.x + p.dx + p.dots[0], t.y + p.dy + p.dots[1], 1, 1, dark);
        }
    }

    // ---------- dragones ----------

    var DRAGON_PALS = {
        red:    { b: [192, 58, 46],  s: [124, 32, 34], l: [242, 198, 112], w: [176, 76, 66],  f: [88, 26, 30],  h: [240, 228, 198], e: [255, 222, 80] },
        green:  { b: [74, 142, 80],  s: [40, 88, 56],  l: [222, 212, 132], w: [112, 168, 98], f: [32, 62, 42],  h: [234, 226, 196], e: [255, 214, 70] },
        blue:   { b: [72, 128, 214], s: [42, 76, 152], l: [200, 230, 248], w: [126, 180, 238], f: [34, 56, 120], h: [238, 238, 248], e: [255, 238, 110] },
        gold:   { b: [222, 172, 60], s: [158, 108, 38], l: [252, 234, 164], w: [232, 140, 72], f: [118, 78, 30], h: [252, 246, 222], e: [255, 84, 60] },
        violet: { b: [110, 78, 146], s: [62, 42, 92],  l: [200, 164, 214], w: [146, 100, 176], f: [44, 30, 66],  h: [228, 222, 238], e: [255, 204, 90] },
        black:  { b: [62, 56, 70],   s: [34, 30, 40],  l: [160, 124, 110], w: [104, 60, 70],  f: [24, 22, 30],  h: [224, 214, 192], e: [255, 120, 40] }
    };
    function dpal(name, P) {
        var key = "rd_" + name;
        if (P[key]) return P[key];
        var p = DRAGON_PALS[name], b = lit(p.b, P), l = lit(p.l, P), wm = lit(p.w, P);
        P[key] = {
            b: css(b), bl: css(mix(b, [255, 245, 220], 0.2)), s: css(lit(p.s, P)), l: css(l), ld: css(mul(l, 0.84)),
            w: css(wm), wd: css(mul(wm, 0.7)), f: css(lit(p.f, P)), h: css(lit(p.h, P)), e: P.night > 0.4 ? css(p.e) : css(lit(p.e, P))
        };
        return P[key];
    }

    // Distancia del lomo a las garras de un dragón parado de escala s.
    function footOff(s) { return Math.round(2.6 * s) + Math.max(2, Math.round(3 * s)); }

    // Dónde tiene la boca (para el fuego), sin dibujarlo.
    function mouthOf(d) {
        var s = d.s, headTh = Math.max(3, Math.round(3.4 * s));
        var dy = d.pose === "stand" ? -(d.neck !== undefined ? d.neck : 7 * s) : -2.2 * s;
        return { x: Math.round(d.x) + d.dir, y: Math.round(d.y + dy + headTh / 2) - 1 };
    }

    // Dragón grande dibujado por columnas, de la nariz (d.x) a la cola. d = { x, y (centro del torso),
    // dir, s (escala: 1 ≈ 26 px de largo), pal, ph, flap (fase del aleteo), pose ("fly" o "stand"),
    // neck (cuánto alza la cabeza parado), wing (0 plegadas .. 1 abiertas, parado), mouth, blink, breath,
    // step (fase de las patas), feet (fila de las garras, parado) }.
    function drawDragon(ctx, d, P, t) {
        var s = d.s, dir = d.dir, K = dpal(d.pal, P), L = Math.max(10, Math.round(26 * s));
        var stand = d.pose === "stand", x0 = Math.round(d.x), y0 = Math.round(d.y), i;
        var hl = Math.max(3, Math.round(L * 0.13)), nk = Math.max(hl + 2, Math.round(L * 0.28));
        var nr = d.neck !== undefined ? d.neck : 7 * s;
        var headTh = Math.max(3, Math.round(3.4 * s)), neckTh = Math.max(2, 2.3 * s);
        var cols = [], pT = null, pB = null;
        for (i = 0; i < L; i++) {
            var u = i / L, th, dy;
            if (i < hl) th = headTh - (i === 0 ? 1 : 0);
            else if (i < nk) th = neckTh;
            else if (u < 0.62) th = (3 + 2.2 * Math.sin((u - nk / L) / (0.62 - nk / L) * Math.PI)) * s + (d.breath || 0);
            else th = Math.max(1, 3 * s * (1 - (u - 0.62) / 0.38) + 0.5);
            if (stand) {
                if (i < hl) dy = -nr;
                else if (i < nk) dy = -nr * (1 - (i - hl) / (nk - hl));
                else if (u < 0.62) dy = 0;
                else { var v = (u - 0.62) / 0.38; dy = 2.6 * s * Math.sin(v * 2.4) + Math.sin(t * 1.1 + (d.ph || 0) + v * 4) * v * 1.4 * s; }
            } else {
                dy = Math.sin(t * 2.4 + (d.ph || 0) - i * 0.25) * u * 2.4 * s;
                if (i < nk) dy -= 2.2 * s * (1 - i / nk);
            }
            var top = Math.round(y0 + dy - th / 2), bot = top + Math.max(1, Math.round(th)) - 1;
            if (pT !== null) { if (top > pB) top = pB; if (bot < pT) bot = pT; }
            pT = top; pB = bot;
            cols.push({ x: x0 - dir * i, top: top, bot: bot, u: u });
        }
        var sh = cols[Math.min(L - 1, nk + 1)], hp = cols[Math.min(L - 1, Math.round(L * 0.58))];
        function wing(far) {
            var f = stand ? (d.wing || 0) : Math.sin((d.flap || 0) - (far ? 0.45 : 0));
            var span = (stand ? 14 : 16) * s;
            var sx = sh.x + (far ? dir * Math.max(1, Math.round(2 * s)) : 0), sy = sh.top + (far ? -1 : 0);
            var rx = hp.x, ry = hp.top;
            ctx.fillStyle = far ? K.wd : K.w;
            if (stand && f < 0.05) {
                // Plegadas sobre el lomo.
                var fx = sx - dir * 6 * s, fy = sy - 3.5 * s;
                tri(ctx, sx, sy, fx, fy, rx, ry);
                ctx.fillStyle = K.f;
                line(ctx, sx, sy, fx, fy);
                return;
            }
            var ex = sx + dir * span * 0.06, ey = sy - span * 0.55 * f;
            var tx = sx - dir * span * 0.55, ty = sy - span * 0.95 * f - 1;
            var mx = sx - dir * span * 0.66, my = sy - span * 0.28 * f + 1;
            tri(ctx, sx, sy, ex, ey, tx, ty);
            tri(ctx, sx, sy, tx, ty, mx, my);
            tri(ctx, sx, sy, mx, my, rx, ry);
            ctx.fillStyle = K.f;
            line(ctx, sx, sy, ex, ey);
            line(ctx, ex, ey, tx, ty);
            if (s >= 0.7) { line(ctx, ex, ey, mx, my); line(ctx, ex, ey, rx + dir, ry); }
        }
        if (!stand || (d.wing || 0) >= 0.05) wing(true);
        // Patas (las de atrás van detrás del cuerpo).
        var fl = cols[Math.min(L - 1, nk + 2)], bl = cols[Math.min(L - 1, Math.round(L * 0.55))];
        function leg(c, o, back) {
            if (stand) {
                var lw = s >= 1.2 ? 2 : 1, lx = c.x + dir * o - (dir < 0 ? lw - 1 : 0);
                var lh = d.feet !== undefined ? Math.max(1, d.feet - c.bot - 1) : Math.max(2, Math.round(3 * s));
                rect(ctx, lx, c.bot + 1, lw, lh, back ? K.s : K.b);
                rect(ctx, lx - (dir < 0 ? 1 : 0), c.bot + lh, lw + 1, 1, K.h);
            } else {
                rect(ctx, c.x, c.bot + 1, 1, 1, K.s);
                rect(ctx, c.x - dir, c.bot + 2, 1, 1, K.h);
            }
        }
        var so = stand ? Math.round(Math.sin(d.step || 0)) : 0;
        leg(bl, -so, true);
        // Cuerpo.
        for (i = 0; i < L; i++) {
            var c = cols[i], h = c.bot - c.top + 1;
            rect(ctx, c.x, c.top, 1, h, K.b);
            if (h >= 3) { rect(ctx, c.x, c.top, 1, 1, K.bl); rect(ctx, c.x, c.bot, 1, 1, K.s); }
            if (i >= hl && c.u < 0.62 && h >= 4) rect(ctx, c.x, c.bot - 1, 1, 1, i % 2 ? K.l : K.ld);
            if (i > nk - 2 && c.u < 0.92 && i % 3 === 0) rect(ctx, c.x, c.top - 1, 1, 1, K.f);
            if (s >= 1.2 && h >= 6 && hash2(i, 77) < 0.5) rect(ctx, c.x, c.top + 2 + Math.floor(hash2(i, 78) * (h - 4)), 1, 1, K.s);
        }
        var tl = cols[L - 1];
        rect(ctx, tl.x - dir, tl.top - 1, 1, 3, K.f);
        rect(ctx, tl.x - dir * 2, tl.top, 1, 1, K.f);
        // Cabeza: ojo, cuernos, nariz y boca.
        var ht = cols[hl - 1].top, eye = cols[Math.max(1, hl - 2)];
        rect(ctx, eye.x, eye.top + 1, 1, 1, d.blink ? K.s : K.e);
        if (P.night > 0.5 && !d.blink) { ctx.globalAlpha = 0.3; rect(ctx, eye.x - 1, eye.top, 3, 3, K.e); ctx.globalAlpha = 1; }
        rect(ctx, cols[hl - 1].x, ht - 1, 1, 1, K.h);
        rect(ctx, cols[hl - 1].x - dir, ht - 2, 1, 1, K.h);
        if (s >= 1.2) rect(ctx, cols[hl - 1].x - dir * 2, ht - 2, 1, 1, K.h);
        rect(ctx, x0, cols[0].top, 1, 1, K.f);
        if ((d.mouth || 0) > 0.2) {
            for (i = 0; i < hl - 1; i++) {
                rect(ctx, cols[i].x, cols[i].bot, 1, 1, "#4a1418");
                rect(ctx, cols[i].x, cols[i].bot + 1, 1, 1, K.b);
            }
            rect(ctx, cols[1].x, cols[1].bot, 1, 1, K.h);
        }
        leg(fl, so, false);
        if (stand && s >= 1) disc(ctx, bl.x, bl.bot - 1, Math.max(1, Math.round(1.4 * s)), K.b);
        wing(false);
    }

    // Fuego: partículas que salen de la boca, pasan de blanco a amarillo, naranja, rojo y humo.
    function breathe(w, d, dt, ang) {
        var m = mouthOf(d), R = Math.random, rate = 42 * Math.max(0.6, d.s), n = Math.floor(dt * rate + R());
        for (var k = 0; k < n; k++) {
            var a = (ang === undefined ? 0.2 : ang) + (R() - 0.5) * 0.36, sp = (40 + R() * 26) * Math.max(0.7, d.s);
            w.rdFire.push({ x: m.x, y: m.y, vx: d.dir * Math.cos(a) * sp + (d.vx || 0) * 0.7, vy: Math.sin(a) * sp,
                age: 0, life: 0.5 + R() * 0.35, s: d.s });
        }
    }
    function stepFire(w, dt) {
        var dr = Math.pow(0.18, dt);
        for (var i = w.rdFire.length - 1; i >= 0; i--) {
            var f = w.rdFire[i];
            f.vx *= dr; f.vy = f.vy * dr - 12 * dt;
            f.x += f.vx * dt; f.y += f.vy * dt; f.age += dt;
            if (f.age > f.life + 0.7) w.rdFire.splice(i, 1);
        }
        if (w.rdFire.length > 500) w.rdFire.splice(0, w.rdFire.length - 500);
    }
    function drawFire(ctx, w, P) {
        var i, f, n = w.rdFire.length;
        if (!n) return;
        if (P.night > 0.3) {
            ctx.globalAlpha = 0.07 * P.night;
            for (i = 0; i < n; i += 5) { f = w.rdFire[i]; if (f.age < f.life) disc(ctx, f.x, f.y, 6, "#ff9a40"); }
        }
        var smoke = css(lit([92, 84, 90], P));
        for (i = 0; i < n; i++) {
            f = w.rdFire[i];
            var a = f.age / f.life, sz = f.s >= 1 ? 2 : 1, col;
            if (a > 1) {
                ctx.globalAlpha = 0.4 * (1 - (f.age - f.life) / 0.7);
                col = smoke; sz += 1;
            } else {
                ctx.globalAlpha = 1;
                col = a < 0.12 ? "#fff6d0" : (a < 0.35 ? "#ffe060" : (a < 0.66 ? "#ff9a30" : "#e04a20"));
                if (a > 0.15) sz += 1;
            }
            rect(ctx, Math.round(f.x - sz / 2), Math.round(f.y - sz / 2), sz, sz, col);
        }
        ctx.globalAlpha = 1;
    }

    // Dragones que cruzan el cielo; con perch = { x, feet } bajan a posarse un rato y vuelven a irse.
    function spawnDragon(w, o) {
        var R = Math.random, d = o.dir || (R() < 0.5 ? 1 : -1), L = 26 * (o.s || 1);
        var g = { x: o.x !== undefined ? o.x : (d > 0 ? -L - 8 : w.W + L + 8), y: o.y, alt: o.y, dir: d, speed: o.speed || 15 + R() * 8,
            s: o.s || 0.9 + R() * 0.3, pal: o.pal, ph: R() * 6, flap: R() * 6, fireT: 2 + R() * 5, fireX: o.fireAt, breath: 0,
            glide: 0, pose: "fly", mouth: 0, mode: "fly", perch: o.perch || null, tm: 0, wing: 0, neck: 0 };
        g.vx = d * g.speed;
        w.rdDragons.push(g);
        return g;
    }
    function stepDragons(w, dt) {
        var R = Math.random;
        for (var i = w.rdDragons.length - 1; i >= 0; i--) {
            var g = w.rdDragons[i], L = 26 * g.s;
            if (g.mode === "perch") {
                // Posado: respira, parpadea, voltea, estira las alas y a veces ruge con fuego hacia arriba.
                g.tm -= dt; g.ph += dt;
                g.breath = Math.sin(g.ph * 1.4) > 0.3 ? 1 : 0;
                g.blink = hash2(Math.floor(g.ph * 3), 5) < 0.06;
                g.act = (g.act || 0) - dt;
                if (g.act <= 0) {
                    var r = R();
                    g.act = 3 + R() * 5;
                    if (r < 0.3) { g.roar = 1.6; } else if (r < 0.55) { g.stretch = 2.5; } else if (r < 0.75) g.dir = -g.dir;
                }
                if (g.roar > 0) { g.roar -= dt; g.neck = 10 * g.s; g.mouth = 1; if (g.roar < 1.2) breathe(w, g, dt, -1.05); }
                else { g.neck = 7 * g.s + Math.sin(g.ph * 0.7) * g.s; g.mouth = 0; }
                if (g.stretch > 0) { g.stretch -= dt; g.wing = Math.min(1, g.wing + dt * 2); } else g.wing = Math.max(0, g.wing - dt * 2);
                g.y = g.perch.feet - footOff(g.s);
                if (g.tm <= 0 && !(g.roar > 0)) { g.mode = "fly"; g.pose = "fly"; g.perch = null; g.alt = g.y - 30; g.speed = 18; g.wing = 0; g.neck = 0; }
                continue;
            }
            if (g.mode === "land") {
                var tx = g.perch.x + g.dir * Math.round(L * 0.25), ty = g.perch.feet - footOff(g.s);
                var dx = tx - g.x, dy = ty - g.y, dd = Math.sqrt(dx * dx + dy * dy);
                g.flap += dt * 9;
                if (dd < 2) { g.mode = "perch"; g.pose = "stand"; g.x = tx; g.tm = 25 + R() * 25; g.act = 1.5; g.neck = 7 * g.s; continue; }
                var sp = Math.min(20, 6 + dd);
                g.x += dx / dd * sp * dt; g.y += dy / dd * sp * dt;
                continue;
            }
            g.x += g.dir * g.speed * dt;
            if (g.glide > 0) { g.glide -= dt; g.flap = 0.45; }
            else { g.flap += dt * (6.5 - g.s); if (R() < dt * 0.15 && g.breath <= 0) g.glide = 1.2 + R() * 2; }
            if (g.alt < g.y) g.y = Math.max(g.alt, g.y - dt * 8);
            g.alt += Math.sin(g.x * 0.02 + g.ph) * dt * 3;
            g.y = g.alt - Math.round(Math.sin(g.flap) * 1.2 * g.s);
            if (g.perch && Math.abs(g.perch.x - g.x) < 110 && (g.dir > 0 ? g.x < g.perch.x : g.x > g.perch.x)) g.mode = "land";
            if (g.fireX !== undefined && g.fireX !== null && (g.dir > 0 ? g.x >= g.fireX - 34 : g.x <= g.fireX + 34)) { g.breath = 1.3; g.fireX = null; }
            g.fireT -= dt;
            if (g.fireT <= 0 && g.x > 10 && g.x < w.W - 10) { g.fireT = 7 + R() * 10; if (R() < 0.55) g.breath = 0.8 + R() * 0.6; }
            if (g.breath > 0) { g.breath -= dt; g.mouth = 1; g.glide = 0.3; breathe(w, g, dt); } else g.mouth = 0;
            if (g.x < -L - 60 || g.x > w.W + L + 60) w.rdDragons.splice(i, 1);
        }
    }
    function drawDragons(ctx, w, P, t) {
        for (var i = 0; i < w.rdDragons.length; i++) {
            var g = w.rdDragons[i];
            if (g.pose === "stand") { g.feet = g.perch ? g.perch.feet : undefined; drawDragon(ctx, g, P, t); }
            else { g.feet = undefined; drawDragon(ctx, g, P, t); }
        }
    }

    // Murciélagos que salen al anochecer y revolotean en zigzag.
    function stepBats(w, dt, P, want) {
        var R = Math.random, T = w.timers, i;
        T.bat -= dt;
        if (T.bat <= 0) {
            T.bat = 4 + R() * 8;
            if (P.night > 0.55 && w.rain < 0.3 && w.rdBats.length < want) {
                var d = R() < 0.5 ? 1 : -1, n = 2 + Math.floor(R() * 4), y = 10 + R() * w.base * 0.55;
                for (i = 0; i < n; i++)
                    w.rdBats.push({ x: d > 0 ? -5 - i * 7 : w.W + 5 + i * 7, y: y + (R() - 0.5) * 16, vx: d * (16 + R() * 8), ph: R() * 6 });
            }
        }
        for (i = w.rdBats.length - 1; i >= 0; i--) {
            var b = w.rdBats[i];
            b.x += b.vx * dt; b.ph += dt * 10;
            b.y += Math.sin(b.ph * 0.33) * 14 * dt;
            if (b.x < -12 || b.x > w.W + 12) w.rdBats.splice(i, 1);
        }
    }
    function drawBats(ctx, w, P) {
        if (!w.rdBats.length) return;
        ctx.fillStyle = css(mix(P.cs, [14, 10, 22], 0.75));
        for (var i = 0; i < w.rdBats.length; i++) {
            var b = w.rdBats[i], x = Math.round(b.x), y = Math.round(b.y), up = Math.floor(b.ph) % 2 ? -1 : 1;
            ctx.fillRect(x - 1, y, 3, 1);
            ctx.fillRect(x - 2, y + up, 1, 1); ctx.fillRect(x + 2, y + up, 1, 1);
        }
    }

    // Efectos sueltos: esporas, brasas, bocanadas, piedras de lava y "z" de quien duerme.
    function fx(w, o) { if (w.rdFx.length < 300) w.rdFx.push(o); }
    function stepFx(w, dt) {
        for (var i = w.rdFx.length - 1; i >= 0; i--) {
            var f = w.rdFx[i];
            f.age += dt;
            if (f.kind === "bomb") { f.vy += 60 * dt; if (f.y > f.floor) { f.age = f.life; } }
            else if (f.kind === "spore") { f.vx += Math.sin(f.age * 2 + f.ph) * 6 * dt; f.vy *= Math.pow(0.6, dt); }
            else if (f.kind === "drop") f.vy += 50 * dt;
            f.x += f.vx * dt; f.y += f.vy * dt;
            if (f.age >= f.life) w.rdFx.splice(i, 1);
        }
    }
    function drawFx(ctx, w, P, t) {
        for (var i = 0; i < w.rdFx.length; i++) {
            var f = w.rdFx[i], a = f.age / f.life, x = Math.round(f.x), y = Math.round(f.y);
            if (f.kind === "spore") {
                ctx.globalAlpha = (1 - a) * (P.night > 0.4 ? 1 : 0.8);
                if (P.night > 0.4) { ctx.globalAlpha *= 0.3; rect(ctx, x - 1, y - 1, 3, 3, f.col); ctx.globalAlpha = (1 - a); }
                rect(ctx, x, y, 1, 1, f.col);
            } else if (f.kind === "puff") {
                ctx.globalAlpha = 0.5 * (1 - a);
                var r = 1 + a * (f.r || 3);
                disc(ctx, x, y, r, f.col);
            } else if (f.kind === "z") {
                ctx.globalAlpha = 0.8 * (1 - a);
                ctx.fillStyle = f.col;
                ctx.fillRect(x, y, 3, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x, y + 2, 3, 1);
            } else {
                ctx.globalAlpha = 1 - a * 0.6;
                rect(ctx, x, y, f.sz || 1, f.sz || 1, a < 0.4 ? "#ffe070" : (a < 0.75 ? "#ff8a30" : "#c03a20"));
            }
        }
        ctx.globalAlpha = 1;
    }

    // ---------- gente del reino ----------
    // El motor común trae a la gente con celular, bici o linterna; aquí se viste de época: túnicas,
    // capuchas, sombreros de paja, mochilas de explorador y faroles de mano en vez de linternas.

    var FOLK = {
        castle: { tops: ["#8a3a32", "#3a5a8a", "#5a7a3a", "#a0783a", "#6a4a7a", "#c8b890", "#7a5a3a", "#3a6a6a", "#b04a3a"],
            bottoms: ["#4a3a2a", "#3a3a44", "#5a4a3a", "#2e3a2a", "#6a5a4a"], cloaks: ["#6a4a3a", "#4a5a3a", "#5a3a4a", "#3a4a5a"],
            hat: 0.28, hood: 0.15, lamp: 0.3, bats: 9 },
        volcano: { tops: ["#7a3a2a", "#5a4a3a", "#3e3a40", "#8a6a3a", "#4a3a5a", "#9a2a2a"],
            bottoms: ["#3a2e2a", "#2e2a30", "#4a3a30"], cloaks: ["#5a3a2a", "#4a4a4a"], packs: ["#8a5a30", "#6a6a40", "#7a3a2a"],
            pack: 0.6, hood: 0.35, lamp: 0.5, bats: 10 },
        forest: { tops: ["#3a6a3a", "#5a7a3a", "#6a4a2a", "#2a5a4a", "#7a6a3a", "#4a5a2a", "#8a4a5a", "#3a5a6a"],
            bottoms: ["#4a3a2a", "#3a4a2a", "#2e3a30", "#5a4a3a"], cloaks: ["#4a8a3a", "#3a7a4a", "#6a9a3a"],
            hood: 0.55, lamp: 0.45, bats: 6 }
    };

    function folk(w, st) {
        var R = Math.random, night = w.hour >= 19.5 || w.hour < 6;
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (p.rd) continue;
            p.rd = 1;
            if (p.bike || p.skate) { p.bike = p.skate = false; p.box = null; p.speed = 7 + R() * 5; }
            if (p.jog) { p.jog = false; p.speed = 8 + R() * 4; }
            if (p.phone) p.speed /= 0.75;
            p.phone = false; p.balloon = null;
            if (p.torch) { p.torch = false; p.lamp = true; }
            else if (night && !p.kid && R() < st.lamp) p.lamp = true;
            if (p.umbrella) p.umbrella = rgb(pick(R, st.cloaks));
            p.top = rgb(pick(R, st.tops)); p.bottom = rgb(pick(R, st.bottoms));
            p.hat = !p.kid && R() < (st.hat || 0);
            p.pack = !p.kid && R() < (st.pack || 0) ? rgb(pick(R, st.packs)) : null;
            p.scarf = null;
            if (!p.kid && !p.hat && R() < (st.hood || 0)) p.style = 2;
            p.cP = null;
        }
    }

    // Farol de mano: cuelga de la mano de enfrente y alumbra el piso de noche.
    function drawLanterns(ctx, w, P) {
        var night = P.night > 0.4, frame = C([60, 50, 40], P);
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (!p.lamp || p.wave > 0) continue;
            var X = Math.round(p.x) - 2, d = p.dir, hgt = p.kid ? 9 : 13, Y = Math.round(p.y) - hgt + 1;
            var lx = d > 0 ? X + 5 : X - 1, ly = Y + (p.kid ? 5 : 7) + (Math.floor(p.dist / 3) % 2);
            if (night) {
                ctx.globalAlpha = 0.13 * P.night;
                disc(ctx, lx, ly + 2, 6, "#ffc870");
                ell(ctx, lx, Math.round(p.y), 8, 1, "#ffd890");
                ctx.globalAlpha = 1;
            }
            rect(ctx, lx, ly, 1, 1, frame);
            rect(ctx, lx, ly + 1, 1, 2, night ? "#ffe090" : C([210, 170, 80], P));
            rect(ctx, lx, ly + 3, 1, 1, frame);
        }
    }

    // Lo común de los tres escenarios en cada paso.
    function rdCommon(w, dt, hour, P, st) {
        var f = w.flyer;
        // El reloj volador del reino es un dragón con el cartel de la hora (nada de dirigibles ni ovnis).
        if (f && f.kind !== "rd_dragon") {
            if (f.cow) f.cow.lift = 0;
            w.flyer = FLYERS.rd_dragon.make(w, f.dir || 1, Math.random);
            w.flyer.kind = "rd_dragon";
        }
        w.jets = null;
        w.planes.length = 0;
        folk(w, st);
        for (var i = 0; i < w.critters.length; i++) if (w.critters[i].wave > 0) w.critters[i].wave -= dt;
        stepDragons(w, dt);
        stepFire(w, dt);
        stepBats(w, dt, P, st.bats);
        stepFx(w, dt);
    }

    // Toque en el cielo: un dragón cruza y escupe fuego justo ahí.
    function pokeSky(w, x, y, pal, s) {
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y >= w.sky[sx] || w.rdDragons.length > 4) return null;
        var d = x < w.W / 2 ? 1 : -1;
        spawnDragon(w, { dir: d, y: clamp(Math.round(y) + 4, 10, Math.round(w.base * 0.85)), pal: pal, s: s || 1, speed: 30, fireAt: x });
        return "dragon";
    }

    function near(x, y, cx, cy, rx, ry) { return Math.abs(x - cx) <= rx && Math.abs(y - cy) <= ry; }

    // El reloj volador del reino: un dragón que lleva colgando el cartel con la hora.
    FLYERS.rd_dragon = {
        ok: function () { return false; },
        make: function (w, d, R) {
            return { x: d > 0 ? -36 : w.W + 36, y: 12 + R() * Math.max(6, w.base * 0.16), dir: d, speed: 8 + R() * 2,
                m: 40 + BANNER_ROPE + BANNER_W, s: 0.75, pal: w.rdFlyPal || "red", ph: R() * 6, flap: 0, pose: "fly", mouth: 0 };
        },
        step: function (f, w, dt) {
            f.x += f.dir * f.speed * dt;
            f.flap += dt * 5.5;
            f.vx = f.dir * f.speed;
            return f.dir > 0 ? f.x > w.W + f.m : f.x < -f.m;
        },
        draw: function (ctx, f, P, t, w) {
            var d = f.dir, L = Math.round(26 * f.s), y = Math.round(f.y + Math.sin(t * 0.9) * 1.5);
            var cx = Math.round(f.x) - d * Math.round(L * 0.55), cy = y + 4;
            ctx.fillStyle = C([110, 100, 90], P);
            line(ctx, cx, cy, cx - d, cy + 5);
            drawTowedBanner(ctx, w, cx - d * 2, cy + 6, d, P, t);
            drawDragon(ctx, { x: f.x, y: y, dir: d, s: f.s, pal: f.pal, ph: f.ph, flap: f.flap, pose: "fly", mouth: 0 }, P, t);
        }
    };

    // ---------- vehículos y criaturas del reino ----------

    // Carreta medieval tirada por caballo (para el camino del castillo).
    VEHICLES.rd_cart = function (ctx, car, P) {
        var d = car.dir, x = Math.round(car.x), y = Math.round(car.y);
        var wood = lit([126, 86, 54], P), woodD = css(mul(wood, 0.72)), woodC = css(wood);
        var wheel = css(lit([68, 48, 34], P)), rim = css(lit([150, 128, 100], P));
        var hCol = lit(car.horse || [136, 92, 60], P), hC = css(hCol), hD = css(mul(hCol, 0.72));
        var mane = css(lit([48, 34, 28], P)), tarp = lit(car.col || [186, 170, 140], P);
        var step = Math.floor(Math.abs(car.x) / 3) % 2;

        // Caballo delante de la carreta.
        var hx = x + d * 7;
        rect(ctx, hx - 3, y - 5, 6, 3, hC);
        rect(ctx, hx - 3, y - 3, 6, 1, hD);
        // Cuello, cabeza y crin.
        var headX = d > 0 ? hx + 2 : hx - 4;
        rect(ctx, headX, y - 7, 2, 3, hC);
        rect(ctx, headX + d, y - 7, 2, 2, hC);
        rect(ctx, headX - d, y - 7, 1, 2, mane);
        rect(ctx, d > 0 ? hx - 4 : hx + 3, y - 5, 1, 3, mane);
        // Patas trotando.
        rect(ctx, hx - 2 + (step ? 1 : 0), y - 2, 1, 2, hD);
        rect(ctx, hx + 1 - (step ? 1 : 0), y - 2, 1, 2, hC);

        // Varas que unen caballo y carreta.
        rect(ctx, Math.min(x, hx) - 1, y - 4, 8, 1, woodD);

        // Cuerpo de la carreta y toldo o carga.
        var cx = x - d * 3;
        rect(ctx, cx - 5, y - 5, 10, 3, woodC);
        rect(ctx, cx - 5, y - 5, 10, 1, woodD);
        if (car.canopy) {
            rect(ctx, cx - 4, y - 9, 8, 4, css(tarp));
            rect(ctx, cx - 3, y - 10, 6, 1, css(mix(tarp, [255, 248, 232], 0.2)));
            rect(ctx, cx - 4, y - 6, 8, 1, css(mul(tarp, 0.78)));
        } else {
            rect(ctx, cx - 4, y - 8, 3, 3, css(lit([148, 106, 62], P)));
            rect(ctx, cx, y - 7, 4, 2, css(tarp));
        }

        // Dos ruedas con rayos.
        for (var k = -1; k <= 1; k += 2) {
            var wx = cx + k * 3;
            rect(ctx, wx - 1, y - 3, 3, 3, wheel);
            rect(ctx, wx, y - 2, 1, 1, step ? rim : woodC);
        }

        // Farol encendido de noche en el frente de la carreta.
        if (P.night > 0.35) {
            var lx = cx + d * 5, ly = y - 6;
            ctx.globalAlpha = 0.16 * P.night;
            disc(ctx, lx, ly, 5, "#ffd070");
            ctx.globalAlpha = 1;
            rect(ctx, lx, ly, 1, 2, "#fff0a8");
        }
    };

    // Guardia / caballero con yelmo, tabardo y alabarda (patrulla el camino o la muralla).
    function drawGuardSprite(ctx, c, P, small) {
        var x = Math.round(c.x), y = Math.round(c.y), d = c.dir;
        var st = lit([164, 170, 184], P), stC = css(st), stD = css(mul(st, 0.68)), stL = css(mix(st, [255, 255, 255], 0.25));
        var tab = C(c.tabard || [176, 46, 48], P), plm = C(c.plume || [210, 56, 56], P);
        var wood = C([110, 74, 46], P), walk = Math.floor((c.dist || 0) / 3) % 2;
        var h = small ? 8 : 12;

        if (small) {
            // Versión reducida para la muralla del castillo.
            rect(ctx, x - 1, y - 2, 1, 2, stD);
            rect(ctx, x + 1, y - 2 + (walk ? -1 : 0), 1, 2, stD);
            rect(ctx, x - 1, y - 5, 3, 3, tab);
            rect(ctx, x - 1, y - 5, 3, 1, stC);
            rect(ctx, x - 1, y - 7, 3, 2, stC);
            rect(ctx, x, y - 8, 1, 1, plm);
            var sx = x + d * 2, sy = c.wave > 0 ? y - 11 : y - 9;
            rect(ctx, sx, sy, 1, 8, wood);
            rect(ctx, sx, sy - 1, 1, 2, stL);
            if (P.night > 0.35 && c.lamp) {
                var lx = x - d * 2, ly = y - 5;
                ctx.globalAlpha = 0.18 * P.night;
                disc(ctx, lx, ly, 4, "#ffc868");
                ctx.globalAlpha = 1;
                rect(ctx, lx, ly, 1, 2, "#ffe698");
            }
            return;
        }

        // Piernas blindadas.
        rect(ctx, x - 1 - (walk ? 1 : 0), y - 4, 1, 4, stD);
        rect(ctx, x + 1 + (walk ? 1 : 0), y - 4, 1, 4, stC);
        // Torso con tabardo y hombreras.
        rect(ctx, x - 2, y - 9, 5, 5, tab);
        rect(ctx, x - 2, y - 9, 5, 2, stC);
        rect(ctx, x - 2, y - 9, 1, 2, stL);
        // Yelmo con visera y penacho.
        rect(ctx, x - 1, y - 12, 3, 3, stC);
        rect(ctx, x + (d > 0 ? 0 : -1), y - 11, 2, 1, "#1e1a26");
        rect(ctx, x - d, y - 13, 2, 1, plm);
        // Escudo en un brazo.
        rect(ctx, x - d * 2, y - 8, 2, 4, tab);
        rect(ctx, x - d * 2, y - 8, 2, 1, stL);
        // Lanza / alabarda (se levanta al saludar).
        var lx2 = x + d * 2, topL = y - h - (c.wave > 0 ? 5 : 2);
        rect(ctx, lx2, topL, 1, 12, wood);
        rect(ctx, lx2, topL - 2, 1, 3, stL);
        rect(ctx, lx2 + d, topL - 1, 1, 1, stC);
        // Farol en la noche.
        if (P.night > 0.35 && c.lamp) {
            var fx = x + d * 3, fy = y - 7;
            ctx.globalAlpha = 0.14 * P.night;
            disc(ctx, fx, fy, 6, "#ffc868");
            ctx.globalAlpha = 1;
            rect(ctx, fx, fy, 1, 2, "#ffe494");
        }
    }
    CRITTERS.rd_knight = function (ctx, c, P) { drawGuardSprite(ctx, c, P, false); };

    // Conejo de bosque encantado (CRITTERS.rd_rabbit).
    CRITTERS.rd_rabbit = function (ctx, c, P) {
        var hop = c.state === "sit" ? 0 : Math.round(Math.abs(Math.sin(c.hopPh || 0)) * (c.state === "run" ? 3 : 2));
        var x = Math.round(c.x), y = Math.round(c.y) - hop, d = c.dir;
        var base = lit(c.col || [214, 200, 186], P), bC = css(base), sC = css(mul(base, 0.78));
        var tail = css(lit([246, 242, 236], P)), earIn = css(lit([226, 174, 178], P));
        // Cuerpo redondeado y colita.
        rect(ctx, x - 2, y - 3, 4, 3, bC);
        rect(ctx, x - 2, y - 1, 4, 1, sC);
        rect(ctx, x - d * 3, y - 2, 1, 2, tail);
        // Cabeza y ojo.
        var hx = x + d * 2;
        rect(ctx, hx - 1, y - 4, 2, 2, bC);
        rect(ctx, hx + (d > 0 ? 0 : -1), y - 4, 1, 1, "#221a20");
        // Orejas largas.
        rect(ctx, hx - d, y - 6, 1, 2, bC);
        rect(ctx, hx - d * 2, y - 6 + (c.state === "run" ? 1 : 0), 1, 2, earIn);
    };

    // ---------- ayudas de paisaje compartidas ----------

    // Cordillera con caras iluminadas/sombreadas, nieve opcional y neblina.
    function drawRidgeLayer(ctx, top, baseY, W, baseCol, snowLine, P, hazeK, seed) {
        var sun = sunPos({ W: W, base: baseY, span: null }, P.hour);
        var side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) * (1 - P.rain) : 0;
        var col0 = mix(lit(baseCol, P), P.haze, hazeK);
        var lightC = mix(col0, [255, 240, 220], 0.16), darkC = mul(col0, 0.78);
        var snow = mix(lit([240, 242, 252], P), P.haze, hazeK * 0.55);
        var snowS = mix(lit([188, 196, 226], P), P.haze, hazeK * 0.65);
        var sc = P.snowCover || 0;
        var effSnow = snowLine !== null ? snowLine + Math.round(sc * (baseY - snowLine) * 0.55) : null;

        for (var x = 0; x < W; x++) {
            var t0 = top[x];
            if (t0 >= baseY) continue;
            var amt = top.face ? top.face[x] * side : 0;
            var col = amt > 0.2 ? lightC : (amt < -0.2 ? darkC : col0);
            rect(ctx, x, t0, 1, baseY - t0, css(col));
            if (effSnow !== null) {
                var sl = effSnow + Math.round(4 * Math.sin(x * 0.12 + seed) + 2 * Math.sin(x * 0.27) + (hash2(x, seed) - 0.5) * 3);
                if (t0 < sl) rect(ctx, x, t0, 1, Math.min(baseY, sl) - t0, css(amt < -0.2 ? snowS : snow));
            }
            if (hash2(x, seed + 3) < 0.22) {
                var ry = t0 + 3 + Math.floor(hash2(x, seed + 5) * Math.max(1, (baseY - t0) * 0.6));
                rect(ctx, x, ry, 1, 2, css(mul(col, 0.84)));
            }
        }
        if (P.fog > 0.02) {
            var fh = Math.round(baseY * 0.35);
            ctx.fillStyle = css(P.fogc);
            for (var fy = 0; fy < fh; fy += 2) {
                var u = 1 - fy / fh;
                ctx.globalAlpha = 0.42 * hazeK * P.fog * u * u;
                ctx.fillRect(0, baseY - fy - 2, W, 2);
            }
            ctx.globalAlpha = 1;
        }
    }

    // Árbol seco retorcido para enmarcar el castillo y el volcán.
    function drawDeadTree(ctx, x, base, h, P, col, light, snow, seed) {
        var c = C(col, P), l = C(light, P), sn = C([236, 240, 248], P);
        var lean = Math.round((hash2(seed || x, 11) - 0.5) * h * 0.14);
        var topX = x + lean, topY = base - h;
        // Tronco cónico.
        for (var r = 0; r < h; r++) {
            var u = r / h, cx = Math.round(x + lean * u + Math.sin(u * 4 + seed) * 1.2);
            var tw = Math.max(1, Math.round((1 - u * 0.78) * Math.max(3, h * 0.09)));
            rect(ctx, cx - Math.floor(tw / 2), base - r, tw, 1, c);
            rect(ctx, cx - Math.floor(tw / 2), base - r, 1, 1, l);
        }
        // Ramas angulosas.
        for (var i = 0; i < 5; i++) {
            var frac = 0.38 + i * 0.13;
            var bx = Math.round(x + lean * frac), by = Math.round(base - h * frac);
            var sgn = i % 2 ? 1 : -1, len = Math.round(h * (0.28 - i * 0.03));
            var mx = bx + sgn * Math.round(len * 0.5), my = by - Math.round(len * 0.35);
            var ex = bx + sgn * len, ey = by - Math.round(len * 0.55) - Math.round(hash2(seed + i, 19) * 5);
            ctx.fillStyle = c;
            line(ctx, bx, by, mx, my);
            line(ctx, mx, my, ex, ey);
            line(ctx, mx, my, mx + sgn * Math.round(len * 0.28), my - Math.round(len * 0.36));
            if (snow > 0.25) {
                ctx.fillStyle = sn;
                line(ctx, bx, by - 1, mx, my - 1);
            }
        }
        ctx.fillStyle = l;
        line(ctx, topX, topY, topX + (lean >= 0 ? 3 : -3), topY - 4);
    }

    // Ventana gótica arqueada (de noche alumbra cálido).
    function drawArchWin(ctx, x, y, ww, wh, on, P) {
        var frame = C([56, 50, 74], P);
        var pane = on ? "#ffd278" : css(mix(lit([54, 62, 92], P), P.hor, 0.2));
        rect(ctx, x, y + 1, ww, Math.max(1, wh - 1), frame);
        if (ww >= 3) rect(ctx, x + 1, y, ww - 2, 1, frame);
        var iw = Math.max(1, ww - 2), ih = Math.max(1, wh - 2);
        rect(ctx, x + 1, y + 1, iw, ih, pane);
        if (on && P.night > 0.35) {
            ctx.globalAlpha = 0.2 * P.night;
            disc(ctx, x + Math.floor(ww / 2), y + Math.floor(wh / 2), Math.max(3, ww + 1), "#ffb858");
            ctx.globalAlpha = 1;
        }
    }

    // =========================================================================
    // 1. CASTILLO DEL DRAGÓN
    // =========================================================================

    function createCastillo(W, H, seed, opts) {
        var R = rng(seed || 17), i, x;
        var w = baseWorld(W, H, opts, "castillo_dragon");
        w.rdFlyPal = "red";
        w.crowd = 12;

        w.yW = Math.round(H * 0.64);
        w.base = w.yW;
        w.axis = w.yW;
        w.yS = Math.round(H * 0.77);
        w.yP = Math.round(H * 0.89);
        w.ground = w.yS + 2;
        var cx = Math.round(W * 0.5);
        w.hero = cx;
        w.lanes = [w.yS + 5, w.yS + 10, Math.min(H - 5, w.yP + 4)];

        // Cordilleras alpinas al fondo.
        w.ranges = [
            makeRidge(R, W, w.yW, H * 0.44, H * 0.22, Math.round(W / 120) + 3, 0.72, 2.2),
            makeRidge(R, W, w.yW, H * 0.26, H * 0.11, Math.round(W / 95) + 3, 0.42, 1.4)
        ];
        var hiPeak = w.yW;
        for (x = 0; x < W; x++) hiPeak = Math.min(hiPeak, w.ranges[0][x]);
        w.snowLine = Math.round(hiPeak + (w.yW - hiPeak) * 0.38);

        // Risco central del castillo + ladera derecha para el viaducto.
        var cliffY = Math.round(H * 0.56);
        var cw = Math.round(clamp(W * 0.34, H * 0.44, H * 0.62));
        var cragHalf = Math.round(cw * 0.68);
        w.cliff = { cx: cx, y: cliffY, cw: cw, half: cragHalf, top: [] };
        for (x = 0; x < W; x++) {
            var u = Math.abs(x - cx) / cragHalf;
            if (u < 1) {
                var ct = cliffY + (w.yS - cliffY + 12) * Math.pow(u, 2.4) + Math.sin(x * 0.12) * 2;
                w.cliff.top.push(Math.round(ct));
            } else w.cliff.top.push(H + 10);
        }

        // Ladera derecha y viaducto de piedra con arcos.
        var vx0 = cx + Math.round(cw * 0.38);
        var vx1 = Math.min(W - 8, vx0 + Math.round(clamp(W * 0.2, H * 0.22, H * 0.36)));
        var vy = cliffY + Math.round(H * 0.03);
        w.viaduct = { x0: vx0, x1: vx1, y: vy, arches: Math.max(3, Math.round((vx1 - vx0) / Math.max(16, Math.round(H * 0.085)))) };
        w.rightCrag = [];
        for (x = 0; x < W; x++) {
            if (x >= vx1 - 8) {
                var ru = clamp((vx1 + 14 - x) / 22, 0, 1);
                w.rightCrag.push(Math.round(vy + ru * ru * (w.yS - vy) + Math.sin(x * 0.13) * 2));
            } else w.rightCrag.push(H + 10);
        }

        // Castillo gótico: muralla, torreón central plano (donde se posa el dragón) y 4 torres cónicas.
        var wallX = cx - Math.round(cw * 0.42), wallW = Math.round(cw * 0.84);
        var wallTop = cliffY - Math.round(H * 0.13), wallBot = cliffY + Math.round(H * 0.05);
        var keepW = Math.max(22, Math.round(H * 0.125)), keepTop = cliffY - Math.round(H * 0.27);
        var keepX = cx - Math.round(keepW / 2);

        w.castle = {
            wallX: wallX, wallW: wallW, wallTop: wallTop, wallBot: wallBot,
            keepX: keepX, keepW: keepW, keepTop: keepTop,
            gateX: cx, gateW: Math.max(10, Math.round(H * 0.055)), gateH: Math.max(14, Math.round(H * 0.085))
        };
        w.perch = { x: cx, feet: keepTop };
        w.bridgeOpen = true;
        w.bridgeAmt = 1;

        // Cuatro torres laterales con techos cónicos y una garita en el viaducto.
        var tInnerW = Math.max(12, Math.round(H * 0.068)), tOuterW = Math.max(11, Math.round(H * 0.062));
        w.towers = [
            { x: cx - Math.round(cw * 0.41), top: cliffY - Math.round(H * 0.20), w: tOuterW, ch: Math.round(tOuterW * 1.4), seed: ri(R, 1, 999), col: [74, 96, 144] },
            { x: cx - Math.round(cw * 0.21), top: cliffY - Math.round(H * 0.26), w: tInnerW, ch: Math.round(tInnerW * 1.5), seed: ri(R, 1, 999), col: [82, 104, 152] },
            { x: cx + Math.round(cw * 0.21), top: cliffY - Math.round(H * 0.25), w: tInnerW, ch: Math.round(tInnerW * 1.5), seed: ri(R, 1, 999), col: [82, 104, 152] },
            { x: cx + Math.round(cw * 0.41), top: cliffY - Math.round(H * 0.19), w: tOuterW, ch: Math.round(tOuterW * 1.4), seed: ri(R, 1, 999), col: [74, 96, 144] }
        ];
        if (vx1 + 8 < W) {
            w.towers.push({ x: vx1 + 4, top: vy - Math.round(H * 0.11), w: Math.max(9, Math.round(H * 0.045)), ch: Math.round(H * 0.06), seed: ri(R, 1, 999), col: [72, 90, 134], bot: vy + 10 });
        }

        // Banderines en las torres y el torreón.
        w.flags = [];
        for (i = 0; i < w.towers.length; i++) {
            var tw = w.towers[i];
            w.flags.push({ x: tw.x, y: tw.top - tw.ch - 7, len: 7 + (i % 2), h: 3, c1: [198, 48, 56], c2: [240, 198, 76], seed: i * 1.9 });
        }
        w.flags.push({ x: keepX + 2, y: keepTop - 9, len: 8, h: 3, c1: [198, 48, 56], c2: [246, 206, 86], seed: 7.1 });
        w.flags.push({ x: keepX + keepW - 3, y: keepTop - 9, len: 8, h: 3, c1: [198, 48, 56], c2: [246, 206, 86], seed: 9.4 });

        // Antorchas y braseros en el portón, muralla, torreón y ruina frontal.
        var ruinaX = Math.round(W * 0.15);
        w.ruin = { x: ruinaX, y: H - Math.round(H * 0.04), w: Math.max(8, Math.round(H * 0.036)), h: Math.max(16, Math.round(H * 0.085)) };
        w.torches = [
            { x: cx - Math.round(w.castle.gateW / 2) - 4, y: wallBot - Math.round(w.castle.gateH * 0.55), big: true, seed: 11 },
            { x: cx + Math.round(w.castle.gateW / 2) + 4, y: wallBot - Math.round(w.castle.gateH * 0.55), big: true, seed: 23 },
            { x: keepX + 2, y: keepTop - 1, big: true, seed: 37 },
            { x: keepX + keepW - 3, y: keepTop - 1, big: true, seed: 49 },
            { x: wallX + 6, y: wallTop - 1, big: false, seed: 61 },
            { x: wallX + wallW - 7, y: wallTop - 1, big: false, seed: 73 },
            { x: Math.round((vx0 + vx1) / 2), y: vy - 2, big: false, seed: 85 },
            { x: ruinaX + Math.floor(w.ruin.w / 2), y: w.ruin.y - w.ruin.h - 1, big: true, seed: 97 }
        ];

        // Pueblo medieval al pie del risco (cabañas con entramado de madera y tejados inclinados).
        w.village = [];
        var vCols = [[188, 174, 152], [174, 156, 140], [160, 150, 158], [198, 184, 156], [164, 146, 134]];
        var vRoofs = [[124, 54, 48], [76, 82, 108], [94, 72, 54], [64, 76, 98]];
        var gapL = cx - Math.round(H * 0.07), gapR = cx + Math.round(H * 0.07);
        for (x = ri(R, -4, 6); x < W - 6; ) {
            var hw = ri(R, Math.max(18, Math.round(H * 0.075)), Math.max(26, Math.round(H * 0.115)));
            if (x + hw > gapL && x < gapR) { x = gapR + ri(R, 2, 6); continue; }
            var hh = ri(R, Math.max(14, Math.round(H * 0.06)), Math.max(22, Math.round(H * 0.092)));
            w.village.push({
                x: x, w: hw, h: hh, roofH: Math.round(hw * 0.45), gable: R() < 0.6,
                col: pick(R, vCols), roof: pick(R, vRoofs), timber: R() < 0.7,
                chimney: R() < 0.7 ? ri(R, 3, hw - 6) : -1, seed: ri(R, 1, 9999)
            });
            x += hw + ri(R, 1, 6);
        }

        // Faroles en la calle del pueblo.
        w.streetLamps = [];
        for (x = ri(R, 18, 36); x < W - 14; x += ri(R, 58, 86)) w.streetLamps.push(x);

        // Pinos en las laderas del valle.
        w.pines = [];
        for (x = ri(R, 4, 14); x < W - 4; x += ri(R, 10, 22)) {
            if (Math.abs(x - cx) < cw * 0.48) continue;
            w.pines.push({ x: x, y: w.yS - ri(R, 2, 10), h: ri(R, Math.round(H * 0.11), Math.round(H * 0.22)) });
        }
        w.fgBushes = [];
        for (x = ri(R, -4, 10); x < W + 6; x += ri(R, 24, 52)) {
            if (Math.abs(x - cx) < W * 0.18) continue;
            w.fgBushes.push({ x: x, r: ri(R, 4, 8) });
        }
        w.cobbles = [];
        for (i = 0; i < Math.round(W * 0.8); i++)
            w.cobbles.push({ x: ri(R, 0, W - 2), y: ri(R, w.yS + 2, w.yP - 2), l: R() < 0.5 });

        // Silueta contra el cielo w.sky.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x], w.cliff.top[x], w.rightCrag[x]));
        for (x = wallX; x < wallX + wallW; x++) skyMin(w, x, wallTop - 3);
        for (x = keepX; x < keepX + keepW; x++) skyMin(w, x, keepTop - 3);
        for (i = 0; i < w.towers.length; i++) {
            var tw2 = w.towers[i], hw2 = Math.round(tw2.w / 2) + 2;
            for (var dx = -hw2; dx <= hw2; dx++) {
                var frac = 1 - Math.abs(dx) / Math.max(1, hw2);
                skyMin(w, tw2.x + dx, Math.round(tw2.top - tw2.ch * frac));
            }
        }
        for (i = 0; i < w.village.length; i++) {
            var vh = w.village[i];
            for (x = vh.x; x < vh.x + vh.w; x++) skyMin(w, x, w.yS - vh.h - Math.round(vh.roofH * 0.7));
        }

        finishWorld(w, R);

        // Guardias en la muralla y el viaducto.
        w.wallGuards = [
            { x: wallX + 10, y: wallTop, minX: wallX + 6, maxX: keepX - 4, dir: 1, speed: 4.5, dist: 0, wave: 0, lamp: true, tabard: [176, 46, 48], plume: [232, 190, 74] },
            { x: keepX + keepW + 8, y: wallTop, minX: keepX + keepW + 4, maxX: wallX + wallW - 6, dir: -1, speed: 4.2, dist: 0, wave: 0, lamp: true, tabard: [176, 46, 48], plume: [232, 190, 74] },
            { x: Math.round((vx0 + vx1) / 2), y: vy, minX: vx0 + 6, maxX: vx1 - 6, dir: 1, speed: 3.8, dist: 0, wave: 0, lamp: true, tabard: [60, 86, 148], plume: [216, 62, 62] }
        ];

        // Caballeros patrullando el camino del pueblo (ordenados con los aldeanos).
        for (i = 0; i < 2; i++) {
            w.critters.push({
                kind: "rd_knight", x: Math.round(W * (0.28 + i * 0.44)), y: w.yS + 6 + i * 3,
                minX: 16, maxX: W - 16, dir: i ? -1 : 1, speed: 6.5, dist: 0, wave: 0, pause: 0, lamp: true,
                tabard: i ? [58, 86, 146] : [178, 48, 52], plume: [238, 198, 76]
            });
        }

        w.timers.cart = 2 + R() * 5;
        // Empieza con un dragón carmesí posado en el torreón y otro volando a lo lejos.
        var perched = spawnDragon(w, { x: cx + 7, y: keepTop - footOff(0.92), dir: 1, s: 0.92, pal: "red", perch: w.perch });
        perched.mode = "perch"; perched.pose = "stand"; perched.tm = 35 + R() * 25; perched.act = 2; perched.neck = 7 * 0.92;
        spawnDragon(w, { x: Math.round(W * 0.22), y: Math.round(H * 0.16), dir: 1, s: 0.78, pal: "gold", speed: 16 });
        return w;
    }

    function drawGableCottage(ctx, h, yS, P, hour) {
        var x = h.x, ww = h.w, hh = h.h, top = yS - hh;
        var wall = lit(h.col, P), wC = css(wall), wD = css(mul(wall, 0.8));
        var roof = lit(h.roof, P), rC = css(roof), rD = css(mul(roof, 0.72));
        var snow = C([238, 242, 252], P), sc = P.snowCover || 0;
        var wood = C([76, 52, 38], P);

        // Base de piedra + muro con entramado de madera.
        rect(ctx, x, top, ww, hh, wC);
        rect(ctx, x + ww - 2, top, 2, hh, wD);
        rect(ctx, x, yS - 4, ww, 4, C([116, 110, 124], P));
        if (h.timber) {
            rect(ctx, x, top, 1, hh, wood); rect(ctx, x + ww - 1, top, 1, hh, wood);
            rect(ctx, x, top + Math.floor(hh * 0.48), ww, 1, wood);
            rect(ctx, x, top, ww, 1, wood);
            for (var k = 0; k < 3; k++) {
                rect(ctx, x + 1 + k, top + Math.floor(hh * 0.48) - 1 - k, 1, 1, wood);
                rect(ctx, x + ww - 2 - k, top + Math.floor(hh * 0.48) - 1 - k, 1, 1, wood);
            }
        }

        // Ventanas encendidas según la hora y puerta de madera.
        var cols = Math.max(1, Math.floor((ww - 5) / 8)), gap = (ww - cols * 4) / (cols + 1);
        var doorIdx = Math.floor(cols / 2);
        for (var c = 0; c < cols; c++) {
            var wx = Math.round(x + gap + c * (4 + gap));
            var onUp = lampOn(h.seed + c * 13, hour, P, 0.25);
            rect(ctx, wx - 1, top + 3, 6, 5, wood);
            rect(ctx, wx, top + 4, 4, 3, onUp ? "#ffd276" : C([64, 76, 102], P));
            if (onUp && P.night > 0.35) {
                ctx.globalAlpha = 0.14 * P.night;
                disc(ctx, wx + 2, top + 5, 4, "#ffbe60");
                ctx.globalAlpha = 1;
            }
            if (c === doorIdx) {
                rect(ctx, wx, yS - 7, 4, 7, C([88, 56, 38], P));
                rect(ctx, wx, yS - 7, 4, 1, wood);
                if (P.night > 0.35) rect(ctx, wx + 2, yS - 9, 1, 1, "#ffe89a");
            } else {
                var onLo = lampOn(h.seed + c * 17 + 50, hour, P, 0.2);
                rect(ctx, wx - 1, yS - 8, 6, 5, wood);
                rect(ctx, wx, yS - 7, 4, 3, onLo ? "#ffca6c" : C([64, 76, 102], P));
            }
        }

        // Chimenea y tejado.
        if (h.chimney >= 0) {
            var chx = x + h.chimney, cht = top - h.roofH - 2;
            rect(ctx, chx, cht, 3, h.roofH + 2, C([122, 98, 92], P));
            rect(ctx, chx - 1, cht, 5, 1, C([92, 74, 72], P));
        }
        if (h.gable) {
            var cx = x + ww / 2 - 0.5;
            for (var r = 0; r < h.roofH; r++) {
                var half = Math.round((r + 1) * (ww / 2 + 2) / h.roofH), ry = top - h.roofH + r;
                var x0 = Math.round(cx - half), x1 = Math.round(cx + half);
                rect(ctx, x0, ry, x1 - x0 + 1, 1, r < 2 ? rC : wD);
                rect(ctx, x0, ry, 2, 1, rC);
                rect(ctx, x1 - 1, ry, 2, 1, rD);
                if (sc > 0.15) {
                    rect(ctx, x0, ry, 2, 1, snow);
                    if (r < 2) rect(ctx, x0, ry, x1 - x0 + 1, 1, snow);
                }
            }
            var onAtt = lampOn(h.seed + 99, hour, P, 0.15);
            rect(ctx, Math.round(cx) - 1, top - Math.round(h.roofH * 0.55), 2, 2, onAtt ? "#ffd47a" : C([62, 72, 96], P));
        } else {
            for (var r2 = 0; r2 < h.roofH; r2++) {
                var rw = ww + 4 - r2 * 2;
                if (rw < 4) break;
                rect(ctx, x - 2 + r2, top - 1 - r2, rw, 1, sc > 0.2 && r2 > 1 ? snow : (r2 % 2 ? rC : rD));
            }
        }
        rect(ctx, x - 2, top, ww + 4, 1, rD);
    }

    function drawCastillo(ctx, w, P, t) {
        var W = w.W, H = w.H, hour = P.hour, i, x, y, sc = P.snowCover || 0;
        ctx.clearRect(0, 0, W, H);

        // Cordilleras lejanas nevadas y bruma del valle.
        drawRidgeLayer(ctx, w.ranges[0], w.yW, W, [126, 122, 166], w.snowLine, P, 0.45, 7);
        drawRidgeLayer(ctx, w.ranges[1], w.yW, W, [88, 86, 126], null, P, 0.25, 19);
        rect(ctx, 0, w.yW - 2, W, w.yS - w.yW + 6, css(mix(lit([72, 74, 108], P), P.haze, 0.32)));

        // Pinos del valle detrás del pueblo.
        for (i = 0; i < w.pines.length; i++) {
            var pn = w.pines[i];
            drawPine(ctx, pn.x, pn.y, pn.h, P, 0.14);
        }

        // Risco central y ladera derecha de piedra estratificada.
        var rockL = lit([132, 124, 152], P), rockM = lit([98, 92, 122], P), rockD = lit([68, 62, 90], P);
        var snowC = C([236, 240, 252], P);
        for (x = 0; x < W; x++) {
            var ct = w.cliff.top[x];
            if (ct < w.yS + 4) {
                var shaded = x > w.cliff.cx + Math.round(w.cliff.cw * 0.14);
                rect(ctx, x, ct, 1, w.yS + 4 - ct, css(shaded ? rockD : rockM));
                rect(ctx, x, ct, 1, 2, sc > 0.15 ? snowC : css(shaded ? rockM : rockL));
                for (y = ct + 4; y < w.yS; y += 5)
                    if (hash2(x * 3, y) < 0.26) rect(ctx, x, y, 2, 1, css(shaded ? mul(rockD, 0.8) : rockL));
            }
            var rt = w.rightCrag[x];
            if (rt < w.yS + 4) {
                rect(ctx, x, rt, 1, w.yS + 4 - rt, css(rockD));
                rect(ctx, x, rt, 1, 2, sc > 0.15 ? snowC : css(rockM));
            }
        }

        // Viaducto de piedra con arcos de medio punto.
        var V = w.viaduct, vLen = V.x1 - V.x0;
        rect(ctx, V.x0, V.y, vLen, 5, C([116, 108, 138], P));
        rect(ctx, V.x0, V.y, vLen, 1, sc > 0.2 ? snowC : C([158, 150, 178], P));
        // Almenas del viaducto.
        for (x = V.x0; x < V.x1; x += 5) rect(ctx, x, V.y - 2, 3, 2, C([134, 126, 156], P));
        var span = vLen / V.arches;
        for (i = 0; i <= V.arches; i++) {
            var px = Math.round(V.x0 + i * span);
            rect(ctx, px - 2, V.y + 5, 5, w.yS - V.y, C([92, 84, 114], P));
            rect(ctx, px - 2, V.y + 5, 2, w.yS - V.y, C([128, 120, 150], P));
            if (i < V.arches) {
                var ax = Math.round(px + span / 2), halfA = Math.max(3, Math.floor(span / 2) - 2);
                for (var dx = -halfA; dx <= halfA; dx++) {
                    var dy = Math.round(Math.sqrt(Math.max(0, halfA * halfA - dx * dx)) * 0.65);
                    rect(ctx, ax + dx, V.y + 5, 1, Math.max(1, Math.round(halfA * 0.72) - dy), C([82, 74, 104], P));
                }
            }
        }

        // === CASTILLO GÓTICO ===
        var K = w.castle, stoneBase = [140, 132, 162];

        // Torreón central (con terraza plana arriba para que se pose el dragón).
        stones(ctx, K.keepX, K.keepTop, K.keepW, K.wallTop - K.keepTop + 6, stoneBase, P, 101, 3);
        volume(ctx, K.keepX, K.keepTop, K.keepW, K.wallTop - K.keepTop + 6, P, 0.24, 0.3);
        rect(ctx, K.keepX - 2, K.keepTop, K.keepW + 4, 2, C([110, 102, 132], P));
        for (x = K.keepX - 2; x < K.keepX + K.keepW + 1; x += 5) {
            rect(ctx, x, K.keepTop - 3, 3, 3, C([148, 140, 170], P));
            if (sc > 0.18) rect(ctx, x, K.keepTop - 4, 3, 1, snowC);
        }
        // Ventanales altos del torreón y escudo real.
        var winRows = Math.max(2, Math.floor((K.wallTop - K.keepTop - 8) / 11));
        for (var wr = 0; wr < winRows; wr++) {
            var wy = K.keepTop + 6 + wr * 11;
            drawArchWin(ctx, K.keepX + 4, wy, 4, 7, lampOn(301 + wr * 7, hour, P, 0.25), P);
            drawArchWin(ctx, K.keepX + K.keepW - 8, wy, 4, 7, lampOn(401 + wr * 7, hour, P, 0.25), P);
        }
        // Escudo del dragón en el centro del torreón.
        rect(ctx, w.hero - 3, K.keepTop + 8, 7, 7, C([166, 42, 48], P));
        rect(ctx, w.hero - 2, K.keepTop + 15, 5, 1, C([166, 42, 48], P));
        rect(ctx, w.hero - 1, K.keepTop + 10, 3, 3, C([238, 198, 76], P));

        // Muralla principal con almenas y ventanucos.
        stones(ctx, K.wallX, K.wallTop, K.wallW, K.wallBot - K.wallTop, [132, 124, 154], P, 203, 3);
        volume(ctx, K.wallX, K.wallTop, K.wallW, K.wallBot - K.wallTop, P, 0.16, 0.24);
        for (x = K.wallX; x < K.wallX + K.wallW - 2; x += 6) {
            rect(ctx, x, K.wallTop - 3, 4, 3, C([148, 140, 170], P));
            rect(ctx, x, K.wallTop - 3, 4, 1, sc > 0.18 ? snowC : C([182, 174, 202], P));
        }
        for (x = K.wallX + 10; x < K.wallX + K.wallW - 12; x += 14) {
            if (Math.abs(x - K.gateX) < K.gateW + 4) continue;
            drawArchWin(ctx, x, K.wallTop + 6, 4, 6, lampOn(500 + x, hour, P, 0.22), P);
        }

        // Cuatro torres laterales con techos cónicos y mástiles.
        for (i = 0; i < w.towers.length; i++) {
            var tw = w.towers[i], x0 = tw.x - Math.floor(tw.w / 2), botY = tw.bot || K.wallBot;
            stones(ctx, x0, tw.top, tw.w, botY - tw.top, stoneBase, P, tw.seed, 3);
            volume(ctx, x0, tw.top, tw.w, botY - tw.top, P, 0.25, 0.3);
            // Collar de almenas bajo el techo cónico.
            rect(ctx, x0 - 1, tw.top - 1, tw.w + 2, 3, C([112, 104, 134], P));
            cone(ctx, tw.x, tw.top - 1, Math.floor(tw.w / 2) + 2, tw.ch, tw.col, P);
            if (sc > 0.2) {
                for (var sr = 0; sr < tw.ch; sr += 3) {
                    var shw = Math.round((Math.floor(tw.w / 2) + 2) * (1 - sr / tw.ch));
                    rect(ctx, tw.x - shw, tw.top - 1 - sr, Math.max(1, shw), 1, snowC);
                }
            }
            // Mástil de bandera.
            rect(ctx, tw.x, tw.top - tw.ch - 8, 1, 8, C([72, 64, 88], P));
            // Ventanas de la torre.
            var tWins = Math.max(1, Math.floor((botY - tw.top - 12) / 14));
            for (var j = 0; j < tWins; j++) {
                drawArchWin(ctx, tw.x - 2, tw.top + 6 + j * 13, 4, 6, lampOn(tw.seed + j * 19, hour, P, 0.25), P);
            }
        }

        // Portón arqueado con rastrillo de hierro y luz cálida interior.
        var gx = K.gateX - Math.floor(K.gateW / 2), gy = K.wallBot - K.gateH;
        rect(ctx, gx - 1, gy + 2, K.gateW + 2, K.gateH - 2, C([82, 76, 104], P));
        rect(ctx, gx + 1, gy, K.gateW - 2, 2, C([82, 76, 104], P));
        rect(ctx, gx, gy + 2, K.gateW, K.gateH - 2, P.night > 0.35 ? "#ffae54" : C([44, 38, 56], P));
        rect(ctx, gx + 1, gy + 1, K.gateW - 2, 2, P.night > 0.35 ? "#ffc46e" : C([44, 38, 56], P));
        if (P.night > 0.35) {
            ctx.globalAlpha = 0.22 * P.night;
            disc(ctx, K.gateX, gy + Math.round(K.gateH * 0.6), K.gateW + 6, "#ffa848");
            ctx.globalAlpha = 1;
        }
        // Reja del rastrillo.
        var iron = C([56, 52, 68], P);
        for (x = gx + 2; x < gx + K.gateW - 1; x += 3) rect(ctx, x, gy + 2, 1, Math.round(K.gateH * 0.45), iron);
        rect(ctx, gx, gy + 4, K.gateW, 1, iron);
        // Escalinata de piedra que baja desde el portón hacia la plaza del pueblo.
        for (var sy = K.wallBot; sy < w.yS + 2; sy += 3) {
            var sw = K.gateW + Math.round((sy - K.wallBot) * 0.4);
            rect(ctx, K.gateX - Math.floor(sw / 2), sy, sw, 2, C([120, 114, 136], P));
            rect(ctx, K.gateX - Math.floor(sw / 2), sy + 2, sw, 1, C([84, 78, 102], P));
        }

        // Pueblo medieval al pie.
        for (i = 0; i < w.village.length; i++) drawGableCottage(ctx, w.village[i], w.yS, P, hour);

        // Calle empedrada y borde inferior.
        var street = lit([108, 102, 116], P);
        if (sc > 0.15) street = mix(street, lit([224, 230, 244], P), sc * 0.55);
        rect(ctx, 0, w.yS, W, w.yP - w.yS, css(street));
        rect(ctx, 0, w.yS, W, 1, css(mul(street, 0.78)));
        var cobL = css(mix(street, [255, 250, 240], 0.14)), cobD = css(mul(street, 0.82));
        for (i = 0; i < w.cobbles.length; i++) {
            var cb = w.cobbles[i];
            rect(ctx, cb.x, cb.y, 2, 1, cb.l ? cobL : cobD);
        }
        var turf = lit([62, 82, 64], P);
        if (sc > 0.15) turf = mix(turf, lit([232, 236, 248], P), sc * 0.85);
        rect(ctx, 0, w.yP, W, H - w.yP, css(turf));
        rect(ctx, 0, w.yP, W, 1, css(mul(turf, 0.76)));

        // Faroles medievales a lo largo del camino.
        var postC = C([52, 46, 58], P);
        for (i = 0; i < w.streetLamps.length; i++) {
            var lx = w.streetLamps[i], ly = w.yS + 2;
            rect(ctx, lx, ly - 15, 1, 15, postC);
            rect(ctx, lx - 1, ly - 15, 3, 1, postC);
            rect(ctx, lx - 1, ly - 14, 2, 3, P.night > 0.35 ? "#ffe090" : C([166, 158, 146], P));
            if (P.night > 0.35) {
                ctx.globalAlpha = 0.16 * P.night;
                disc(ctx, lx, ly - 13, 6, "#ffc868");
                ctx.globalAlpha = 0.09 * P.night;
                ell(ctx, lx, ly + 4, 12, 3, "#ffd480");
                ctx.globalAlpha = 1;
            }
        }
    }

    function drawCastilloFront(ctx, w, P) {
        var W = w.W, H = w.H, sc = P.snowCover || 0;
        // Ruina de piedra en primer plano a la izquierda (sostiene el brasero).
        var R = w.ruin;
        stones(ctx, R.x, R.y - R.h, R.w, R.h + 10, [86, 78, 108], P, 777, 3);
        rect(ctx, R.x - 1, R.y - R.h - 1, R.w + 2, 2, C([54, 48, 68], P));
        // Árboles secos retorcidos en las orillas (sin tapar el centro del teléfono).
        drawDeadTree(ctx, Math.round(W * 0.045), H + 4, Math.round(H * 0.42), P, [44, 38, 56], [76, 66, 94], sc, 31);
        drawDeadTree(ctx, Math.round(W * 0.955), H + 4, Math.round(H * 0.38), P, [44, 38, 56], [76, 66, 94], sc, 53);
        // Arbustos y rocas al borde inferior.
        var bushD = C([38, 52, 50], P), bushM = C([54, 74, 62], P);
        if (sc > 0.25) bushM = css(mix(lit([54, 74, 62], P), lit([236, 240, 250], P), sc * 0.8));
        for (var i = 0; i < w.fgBushes.length; i++) {
            var b = w.fgBushes[i];
            disc(ctx, b.x, H + 2, b.r, bushD);
            disc(ctx, b.x - 1, H + 2, b.r - 2, bushM);
        }
    }

    function drawCastilloAmbient(ctx, w, P, t) {
        var i;
        // Banderines ondeando al viento.
        for (i = 0; i < w.flags.length; i++) {
            var fl = w.flags[i];
            flag(ctx, fl.x, fl.y, fl.len, fl.h, fl.c1, fl.c2, t, 1, P, fl.seed);
        }
        // Antorchas y braseros del castillo y la ruina.
        for (i = 0; i < w.torches.length; i++) {
            var tc = w.torches[i];
            torch(ctx, tc.x, tc.y, t, tc.seed, P, tc.big);
        }
        // Humo de las chimeneas del pueblo medieval.
        for (i = 0; i < w.village.length; i++) {
            var h = w.village[i];
            if (h.chimney < 0) continue;
            drawSmoke(ctx, P, h.x + h.chimney + 1, w.yS - h.h - h.roofH - 3, t, 1, P.night > 0.35 ? 0.85 : 0.45);
        }
    }

    function stepCastillo(w, dt, hour, P) {
        var R = Math.random, i;
        rdCommon(w, dt, hour, P, FOLK.castle);

        // Movimiento suave del puente levadizo.
        var target = w.bridgeOpen ? 1 : 0;
        w.bridgeAmt += clamp(target - w.bridgeAmt, -dt * 1.6, dt * 1.6);

        // Guardias patrullando la muralla y el viaducto.
        for (i = 0; i < w.wallGuards.length; i++) {
            var g = w.wallGuards[i];
            if (g.wave > 0) { g.wave -= dt; continue; }
            if (g.pause > 0) { g.pause -= dt; continue; }
            g.x += g.dir * g.speed * dt;
            g.dist += g.speed * dt;
            if (g.x >= g.maxX) { g.x = g.maxX; g.dir = -1; g.pause = 1.5 + R() * 3; }
            else if (g.x <= g.minX) { g.x = g.minX; g.dir = 1; g.pause = 1.5 + R() * 3; }
        }

        // Caballeros patrullando la calle empedrada.
        for (i = 0; i < w.critters.length; i++) {
            var k = w.critters[i];
            if (k.kind !== "rd_knight") continue;
            if (k.wave > 0) continue;
            if (k.pause > 0) { k.pause -= dt; continue; }
            k.x += k.dir * k.speed * dt;
            k.dist += k.speed * dt;
            if (k.x >= k.maxX) { k.x = k.maxX; k.dir = -1; k.pause = 1 + R() * 2; }
            else if (k.x <= k.minX) { k.x = k.minX; k.dir = 1; k.pause = 1 + R() * 2; }
        }

        // Carretas medievales por la calle.
        w.timers.cart -= dt;
        if (w.timers.cart <= 0) {
            w.timers.cart = (14 + R() * 20) / Math.max(busy(hour), 0.25);
            if (w.cars.length < 2) {
                var cd = R() < 0.5 ? 1 : -1;
                w.cars.push({
                    kind: "rd_cart", x: cd > 0 ? -16 : w.W + 16, y: w.yS + (cd > 0 ? 7 : 11),
                    dir: cd, speed: 10 + R() * 5, canopy: R() < 0.55,
                    col: pick(R, [[196, 182, 152], [156, 72, 64], [78, 102, 138], [152, 136, 98]]),
                    horse: pick(R, [[140, 92, 58], [96, 68, 52], [202, 194, 182], [68, 54, 48]])
                });
            }
        }

        // Dragones que cruzan el cielo y a veces se posan en el torreón.
        w.timers.dragon -= dt;
        if (w.timers.dragon <= 0) {
            w.timers.dragon = 12 + R() * 18;
            if (w.rdDragons.length < 3) {
                var hasPerch = false;
                for (i = 0; i < w.rdDragons.length; i++) if (w.rdDragons[i].perch) hasPerch = true;
                var wantPerch = !hasPerch && R() < 0.5;
                spawnDragon(w, {
                    y: Math.round(w.H * (0.1 + R() * 0.2)),
                    pal: pick(R, ["red", "gold", "violet", "black"]),
                    s: wantPerch ? 0.92 : 0.78 + R() * 0.3,
                    perch: wantPerch ? w.perch : null
                });
            }
        }
    }

    function drawCastilloLife(ctx, w, P, t) {
        // Puente levadizo animado y cadenas frente al portón.
        var K = w.castle, gx = K.gateX - Math.floor(K.gateW / 2), gy = K.wallBot;
        var wood = C([116, 78, 48], P), woodD = C([78, 52, 34], P), chain = C([62, 58, 72], P);
        var open = w.bridgeAmt;
        if (open < 0.96) {
            // Puente levantado tapando parcialmente el portón.
            var bh = Math.round(K.gateH * (1 - open));
            rect(ctx, gx, gy - bh, K.gateW, bh, wood);
            rect(ctx, gx, gy - bh, K.gateW, 1, woodD);
            for (var py = gy - bh + 2; py < gy; py += 3) rect(ctx, gx, py, K.gateW, 1, woodD);
        }
        if (open > 0.15) {
            // Tablero tendido hacia adelante con cadenas laterales.
            var pl = Math.max(2, Math.round(6 * open));
            rect(ctx, gx - 1, gy, K.gateW + 2, pl, wood);
            rect(ctx, gx - 1, gy + pl, K.gateW + 2, 1, woodD);
            ctx.fillStyle = chain;
            line(ctx, gx, gy - Math.round(K.gateH * 0.75), gx - 1, gy + pl - 1);
            line(ctx, gx + K.gateW - 1, gy - Math.round(K.gateH * 0.75), gx + K.gateW, gy + pl - 1);
        }

        // Guardias en la muralla y el viaducto.
        for (var i = 0; i < w.wallGuards.length; i++) drawGuardSprite(ctx, w.wallGuards[i], P, true);

        drawDragons(ctx, w, P, t);
        drawFire(ctx, w, P);
        drawBats(ctx, w, P);
        drawFx(ctx, w, P, t);
        drawLanterns(ctx, w, P);
    }

    function pokeCastillo(w, x, y) {
        var R = Math.random, i;
        // 1. Tocar un dragón: ruge y escupe fuego.
        for (i = 0; i < w.rdDragons.length; i++) {
            var g = w.rdDragons[i];
            if (near(x, y, g.x - g.dir * 8 * g.s, g.y, 18 * g.s, 12 * g.s)) {
                if (g.mode === "perch") { g.roar = 1.9; g.stretch = 2.4; g.act = 5; }
                else { g.breath = 1.5; g.glide = 0.6; }
                return "dragon";
            }
        }
        // 2. Tocar un caballero del camino o guardia de la muralla: saluda con la lanza.
        for (i = 0; i < w.critters.length; i++) {
            var k = w.critters[i];
            if (k.kind === "rd_knight" && near(x, y, k.x, k.y - 6, 6, 8)) { k.wave = 2.2; return "guard"; }
        }
        for (i = 0; i < w.wallGuards.length; i++) {
            var wg = w.wallGuards[i];
            if (near(x, y, wg.x, wg.y - 4, 6, 6)) { wg.wave = 2.2; return "guard"; }
        }
        // 3. Tocar el portón / puente levadizo: lo sube o lo baja con chispas.
        var K = w.castle;
        if (near(x, y, K.gateX, K.wallBot - K.gateH / 2, K.gateW + 4, K.gateH)) {
            w.bridgeOpen = !w.bridgeOpen;
            for (i = 0; i < 8; i++)
                fx(w, { x: K.gateX + (R() - 0.5) * K.gateW, y: K.wallBot, vx: (R() - 0.5) * 18, vy: -10 - R() * 16, age: 0, life: 0.7 + R() * 0.4, sz: 1 });
            return "gate";
        }
        // 4. Tocar el torreón o las torres: llama a un dragón o hace rugir al que está posado.
        if (x >= K.wallX - 6 && x <= K.wallX + K.wallW + 6 && y >= K.keepTop - 16 && y <= K.wallBot) {
            var perched = null;
            for (i = 0; i < w.rdDragons.length; i++) if (w.rdDragons[i].mode === "perch") perched = w.rdDragons[i];
            if (perched) { perched.roar = 2.0; perched.stretch = 2.5; perched.act = 5; }
            else if (w.rdDragons.length < 4) {
                spawnDragon(w, { y: Math.max(12, K.keepTop - 26), pal: pick(R, ["red", "gold"]), s: 0.92, speed: 24, perch: w.perch });
            }
            for (i = 0; i < 10; i++)
                fx(w, { x: K.keepX + R() * K.keepW, y: K.keepTop - 2, vx: (R() - 0.5) * 20, vy: -18 - R() * 20, age: 0, life: 0.8 + R() * 0.5, sz: 1 });
            return "tower";
        }
        // 5. Tocar el cielo: cruza un dragón escupiendo fuego ahí.
        return pokeSky(w, x, y, pick(R, ["red", "gold", "violet"]), 0.95);
    }

    // =========================================================================
    // 2. NIDO EN EL VOLCÁN
    // =========================================================================

    function tintVolcan(P, w) {
        var n = P.night, er = w && w.erupt > 0 ? clamp(w.erupt / 4, 0, 1) * 0.35 : 0;
        // Cielo ahumado y resplandor volcánico rojizo en el horizonte.
        P.top = mix(P.top, mix([112, 86, 98], [26, 10, 20], n), 0.35);
        P.mid = mix(P.mid, mix([168, 120, 110], [64, 20, 30], n), 0.38);
        P.hor = mix(P.hor, mix([224, 152, 118], [164, 52, 34], n), 0.48 + er);
        P.cl = mix(P.cl, mix([182, 146, 138], [110, 44, 42], n), 0.42);
        P.cs = mix(P.cs, mix([106, 80, 86], [48, 20, 26], n), 0.45);
    }

    // Interpola una polilínea en puntos paso a paso para dibujar un río de lava.
    function buildLavaRiver(pts, w0, w1) {
        var out = [];
        for (var i = 0; i < pts.length - 1; i++) {
            var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
            var steps = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy) / 2));
            for (var k = 0; k < steps; k++) {
                var u = k / steps, g = (i + u) / (pts.length - 1);
                out.push({
                    x: Math.round(a[0] + (b[0] - a[0]) * u),
                    y: Math.round(a[1] + (b[1] - a[1]) * u),
                    w: Math.max(2, Math.round(w0 + (w1 - w0) * g)),
                    g: g
                });
            }
        }
        return out;
    }

    function createVolcan(W, H, seed, opts) {
        var R = rng(seed || 29), i, x;
        var w = baseWorld(W, H, opts, "nido_volcan");
        w.noSnow = true;
        w.rdFlyPal = "green";
        w.crowd = 5;

        w.yW = Math.round(H * 0.67);
        w.base = w.yW;
        w.axis = w.yW;
        w.yS = Math.round(H * 0.84);
        w.yP = Math.round(H * 0.94);
        w.ground = w.yS + 1;
        var cx = Math.round(W * 0.5);
        w.hero = cx;
        w.lanes = [w.yS + 4, Math.min(H - 5, w.yS + 10)];

        // Cordilleras volcánicas ásperas al fondo.
        w.ranges = [
            makeRidge(R, W, w.yW, H * 0.36, H * 0.16, Math.round(W / 110) + 3, 0.78, 3.0),
            makeRidge(R, W, w.yW, H * 0.20, H * 0.08, Math.round(W / 85) + 3, 0.5, 2.0)
        ];

        // Volcán central con cráter humeante y perfil escarpado.
        var craterY = Math.round(H * 0.33);
        var craterW = Math.max(16, Math.round(H * 0.14));
        var spireHalf = Math.round(clamp(W * 0.34, H * 0.44, H * 0.64));
        w.crater = { x: cx, y: craterY, w: craterW, half: spireHalf };
        w.spireTop = [];
        for (x = 0; x < W; x++) {
            var dx = Math.abs(x - cx);
            if (dx < spireHalf) {
                var u = Math.max(0, (dx - craterW * 0.45) / (spireHalf - craterW * 0.45));
                var step = Math.floor(u * 5 + hash2(x >> 2, 13) * 0.5) * u * 4;
                var jag = Math.sin(x * 0.16) * 2 + (hash2(x, 7) - 0.5) * 2;
                var topY = craterY + Math.pow(u, 1.25) * (w.yS - craterY + 10) + step + jag;
                // Leve hundimiento en la boca del cráter.
                if (dx < craterW * 0.45) topY = craterY + Math.round((1 - dx / (craterW * 0.45)) * 3);
                w.spireTop.push(Math.round(topY));
            } else w.spireTop.push(H + 10);
        }

        // Colinas laterales de basalto.
        w.sideHills = [];
        var lSpan = Math.round(W * 0.32), rStart = Math.round(W * 0.68);
        for (x = 0; x < W; x++) {
            var sy = H + 10;
            if (x < lSpan) {
                var lu = (x - W * 0.08) / Math.max(1, lSpan - W * 0.08);
                sy = Math.round(H * 0.69 + lu * lu * H * 0.18 + Math.sin(x * 0.11) * 2);
            } else if (x > rStart) {
                var ru = (x - W * 0.92) / Math.max(1, W * 0.92 - rStart);
                sy = Math.round(H * 0.68 + ru * ru * H * 0.19 + Math.sin(x * 0.1) * 2);
            }
            w.sideHills.push(sy);
        }

        // Ríos de lava pixel art: central desde el cráter + dos en las colinas laterales.
        var s = H / 270;
        w.lava = [
            buildLavaRiver([
                [cx + Math.round(craterW * 0.2), craterY + 4],
                [cx + Math.round(14 * s), Math.round(H * 0.46)],
                [cx + Math.round(8 * s), Math.round(H * 0.57)],
                [cx + Math.round(24 * s), Math.round(H * 0.70)],
                [cx + Math.round(18 * s), w.yS + 1]
            ], Math.max(2, Math.round(3 * s)), Math.max(5, Math.round(8 * s))),
            buildLavaRiver([
                [cx - Math.round(craterW * 0.32), craterY + 5],
                [cx - Math.round(22 * s), Math.round(H * 0.50)],
                [cx - Math.round(36 * s), Math.round(H * 0.64)],
                [cx - Math.round(30 * s), w.yS + 1]
            ], Math.max(2, Math.round(2.5 * s)), Math.max(4, Math.round(6 * s))),
            buildLavaRiver([
                [Math.round(W * 0.14), Math.round(H * 0.71)],
                [Math.round(W * 0.17), Math.round(H * 0.78)],
                [Math.round(W * 0.15), w.yS + 2]
            ], Math.max(2, Math.round(2.5 * s)), Math.max(4, Math.round(5.5 * s))),
            buildLavaRiver([
                [Math.round(W * 0.86), Math.round(H * 0.70)],
                [Math.round(W * 0.83), Math.round(H * 0.77)],
                [Math.round(W * 0.86), w.yS + 2]
            ], Math.max(2, Math.round(2.5 * s)), Math.max(4, Math.round(5.5 * s)))
        ];

        // Plataforma del nido, huevos escamados, tesoro y madre dragona guardiana.
        var nestY = Math.round(H * 0.73), nestX = cx - Math.round(10 * s);
        w.nest = { x: nestX, y: nestY, rx: Math.max(18, Math.round(26 * s)) };
        w.eggs = [
            { x: nestX - Math.round(9 * s), y: nestY, pal: "red", wobble: 0, hatch: 0, ph: 0.4 },
            { x: nestX, y: nestY + 1, pal: "gold", wobble: 0, hatch: 0, ph: 2.1 },
            { x: nestX + Math.round(9 * s), y: nestY, pal: "green", wobble: 0, hatch: 0, ph: 4.3 }
        ];
        w.hoard = [];
        for (i = 0; i < 16; i++) {
            w.hoard.push({
                x: nestX + Math.round((R() - 0.5) * w.nest.rx * 1.4),
                y: nestY + ri(R, 0, 3),
                col: R() < 0.75 ? [246, 204, 72] : pick(R, [[236, 56, 72], [72, 224, 152], [96, 178, 252]]),
                seed: i * 17
            });
        }
        var mScale = clamp(H / 235, 0.95, 1.45);
        w.mother = {
            x: cx + Math.round(10 * s), y: nestY - footOff(mScale), feet: nestY, dir: -1,
            s: mScale, pal: "black", ph: 0, pose: "stand", neck: 6.5 * mScale,
            wing: 0, mouth: 0, blink: false, breath: 0, roar: 0, stretch: 0, act: 3
        };

        // Árboles calcinados en los flancos y braseros del sendero.
        w.deadTrees = [
            { x: Math.round(W * 0.23), y: Math.round(H * 0.82), h: Math.round(H * 0.16), seed: 11 },
            { x: Math.round(W * 0.77), y: Math.round(H * 0.81), h: Math.round(H * 0.15), seed: 29 },
            { x: Math.round(W * 0.89), y: Math.round(H * 0.78), h: Math.round(H * 0.18), seed: 47 }
        ];
        w.braziers = [
            { x: Math.round(W * 0.32), y: w.yS + 1, seed: 15 },
            { x: Math.round(W * 0.68), y: w.yS + 1, seed: 33 }
        ];
        w.cracks = [];
        for (i = 0; i < Math.round(W / 28); i++) {
            w.cracks.push({ x: ri(R, 10, W - 10), y: ri(R, w.yP, H - 3), len: ri(R, 4, 11), seed: i * 13 });
        }

        // Silueta contra el cielo w.sky.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x], w.spireTop[x], w.sideHills[x]));

        finishWorld(w, R);
        w.erupt = 0;
        w.timers.erupt = 40 + R() * 55;
        w.timers.ember = 0;
        w.timers.egg = 5 + R() * 8;
        spawnDragon(w, { x: Math.round(W * 0.72), y: Math.round(H * 0.14), dir: -1, s: 0.82, pal: "green", speed: 15 });
        return w;
    }

    function drawVolcan(ctx, w, P, t) {
        var W = w.W, H = w.H, i, x, y;
        ctx.clearRect(0, 0, W, H);

        // Resplandor volcánico nocturno detrás del volcán para recortar su silueta.
        var glowF = Math.max(0.18, P.night) + (w.erupt > 0 ? 0.35 : 0);
        ctx.globalAlpha = 0.24 * clamp(glowF, 0, 1);
        ell(ctx, w.crater.x, w.crater.y + 8, Math.round(w.crater.half * 0.9), Math.round(H * 0.28), "#ff5a24");
        ctx.globalAlpha = 0.14 * clamp(glowF, 0, 1);
        ell(ctx, w.crater.x, w.crater.y - 4, Math.round(w.crater.half * 0.5), Math.round(H * 0.16), "#ff9c3a");
        ctx.globalAlpha = 1;

        // Cordilleras volcánicas oscuras.
        drawRidgeLayer(ctx, w.ranges[0], w.yW, W, [98, 76, 86], null, P, 0.42, 11);
        drawRidgeLayer(ctx, w.ranges[1], w.yW, W, [74, 56, 66], null, P, 0.22, 23);
        rect(ctx, 0, w.yW - 2, W, w.yS - w.yW + 8, C([58, 44, 52], P));

        // Colinas laterales y aguja central de basalto.
        var basL = lit([104, 82, 90], P), basM = lit([66, 52, 62], P), basD = lit([40, 32, 42], P);
        for (x = 0; x < W; x++) {
            var sh = w.sideHills[x];
            if (sh < w.yS + 4) {
                rect(ctx, x, sh, 1, w.yS + 4 - sh, css(basM));
                rect(ctx, x, sh, 1, 2, css(basL));
                for (y = sh + 4; y < w.yS; y += 6)
                    if (hash2(x * 5, y) < 0.24) rect(ctx, x, y, 2, 1, css(basD));
            }
        }
        for (x = 0; x < W; x++) {
            var st = w.spireTop[x];
            if (st >= w.yS + 4) continue;
            var arista = w.crater.x + Math.round((x - w.crater.x) * 0.08);
            var col = x > arista + 4 ? basD : basM;
            rect(ctx, x, st, 1, w.yS + 4 - st, css(col));
            if (x <= arista + 4) rect(ctx, x, st, 1, 2, css(basL));
            // Columnas de basalto y estrías.
            if ((x % 7 === 0) && st + 16 < w.yS) rect(ctx, x, st + 14, 1, w.yS - st - 14, css(mul(col, 0.82)));
            for (y = st + 5; y < w.yS; y += 6)
                if (hash2(x * 7, y) < 0.22) rect(ctx, x, y, 2, 1, css(mul(col, 0.78)));
        }

        // Borde incandescente en la boca del cráter.
        var cr = w.crater;
        ell(ctx, cr.x, cr.y + 3, Math.round(cr.w * 0.48), 3, "#e0481c");
        ell(ctx, cr.x, cr.y + 2, Math.round(cr.w * 0.34), 2, "#ffb03c");

        // Cauces oscuros de obsidiana para los ríos de lava (el flujo vivo va en ambient).
        var crust = C([38, 26, 32], P);
        for (i = 0; i < w.lava.length; i++) {
            var rv = w.lava[i];
            for (var k = 0; k < rv.length; k++) {
                var pt = rv[k];
                rect(ctx, pt.x - Math.floor(pt.w / 2) - 1, pt.y, pt.w + 2, 3, crust);
            }
        }

        // Plataforma rocosa del nido y tesoro (sostiene también a la madre dragona).
        var N = w.nest;
        ell(ctx, N.x + Math.round(N.rx * 0.45), N.y + 3, Math.round(N.rx * 1.65), 6, C([52, 40, 48], P));
        ell(ctx, N.x + Math.round(N.rx * 0.35), N.y + 1, Math.round(N.rx * 1.45), 4, C([76, 58, 66], P));
        ell(ctx, N.x, N.y, N.rx, 3, C([42, 30, 38], P));
        for (i = 0; i < w.hoard.length; i++) {
            var hd = w.hoard[i];
            rect(ctx, hd.x, hd.y, 2, 1, C(hd.col, P));
        }

        // Árboles calcinados.
        for (i = 0; i < w.deadTrees.length; i++) {
            var dt = w.deadTrees[i];
            drawDeadTree(ctx, dt.x, dt.y, dt.h, P, [36, 26, 34], [76, 48, 52], 0, dt.seed);
        }

        // Sendero de ceniza y basalto para los exploradores.
        rect(ctx, 0, w.yS, W, H - w.yS, C([46, 36, 44], P));
        rect(ctx, 0, w.yS, W, w.yP - w.yS, C([68, 54, 60], P));
        rect(ctx, 0, w.yS, W, 1, C([98, 72, 74], P));
        for (x = 0; x < W; x += 4)
            if (hash2(x, 61) < 0.35) rect(ctx, x, w.yS + 2 + Math.floor(hash2(x, 62) * (w.yP - w.yS - 3)), 2, 1, C([50, 38, 44], P));

        // Pedestales de braseros junto al sendero.
        for (i = 0; i < w.braziers.length; i++) {
            var br = w.braziers[i];
            rect(ctx, br.x - 1, br.y - 5, 3, 5, C([54, 44, 52], P));
            rect(ctx, br.x - 2, br.y - 6, 5, 2, C([74, 58, 66], P));
        }
    }

    function drawVolcanFront(ctx, w, P) {
        var W = w.W, H = w.H, dark = C([30, 22, 30], P), rim = C([88, 50, 52], P);
        // Peñascos oscuros de basalto en las esquinas inferiores.
        var crags = [[Math.round(W * 0.06), Math.round(H * 0.14)], [Math.round(W * 0.94), Math.round(H * 0.16)]];
        for (var i = 0; i < crags.length; i++) {
            var rx = crags[i][0], rad = crags[i][1];
            ctx.fillStyle = dark;
            tri(ctx, rx - rad, H + 4, rx - Math.round(rad * 0.35), H - Math.round(rad * 0.6), rx + rad, H + 4);
            tri(ctx, rx - Math.round(rad * 0.4), H + 4, rx + Math.round(rad * 0.25), H - Math.round(rad * 0.45), rx + rad, H + 4);
            ctx.fillStyle = rim;
            line(ctx, rx - Math.round(rad * 0.35), H - Math.round(rad * 0.6), rx + (i === 0 ? Math.round(rad * 0.4) : -Math.round(rad * 0.6)), H - Math.round(rad * 0.15));
        }
        rect(ctx, 0, H - 3, W, 3, dark);
    }

    function drawVolcanAmbient(ctx, w, P, t) {
        var i, k, slow = OPT.noFlash ? 0.4 : 1;
        var pulse = 0.72 + 0.28 * Math.sin(t * 2.2 * slow) + (w.erupt > 0 ? 0.25 : 0);

        // Ríos de lava fluyendo con núcleo amarillo pulsante y brillo nocturno.
        for (i = 0; i < w.lava.length; i++) {
            var rv = w.lava[i];
            for (k = 0; k < rv.length; k++) {
                var pt = rv[k], hw = Math.floor(pt.w / 2);
                var flow = Math.sin(k * 0.45 - t * 3.6 * slow + i * 2);
                var hot = flow > 0.25 || w.erupt > 0;
                rect(ctx, pt.x - hw, pt.y, pt.w, 2, hot ? "#ff6e24" : "#d8441c");
                var cw = Math.max(1, Math.floor(pt.w * 0.48));
                rect(ctx, pt.x - Math.floor(cw / 2), pt.y, cw, 2, flow > 0.55 ? "#fff098" : (hot ? "#ffbc44" : "#f06824"));
                if (k % 6 === 0 && (P.night > 0.25 || w.erupt > 0)) {
                    ctx.globalAlpha = 0.11 * clamp(pulse, 0, 1) * Math.max(0.35, P.night);
                    disc(ctx, pt.x, pt.y, pt.w + 6, "#ff7828");
                    ctx.globalAlpha = 1;
                }
            }
        }

        // Pulso del cráter y columna de humo volcánico.
        var cr = w.crater;
        ctx.globalAlpha = 0.22 * clamp(pulse, 0, 1);
        ell(ctx, cr.x, cr.y + 1, Math.round(cr.w * 0.7), 6, "#ff8c30");
        ctx.globalAlpha = 1;
        var ash = css(lit([74, 62, 68], P));
        var nPuffs = w.erupt > 0 ? 12 : 8;
        for (i = 0; i < nPuffs; i++) {
            var age = (t * 0.14 + i / nPuffs) % 1;
            ctx.globalAlpha = (w.erupt > 0 ? 0.55 : 0.36) * (1 - age);
            var sx = cr.x + age * age * 28 + Math.sin(t * 0.9 + i) * age * 4;
            var sy = cr.y - 2 - age * (w.erupt > 0 ? 52 : 38);
            disc(ctx, sx, sy, 2 + age * (w.erupt > 0 ? 7 : 5), ash);
        }
        ctx.globalAlpha = 1;

        // Grietas incandescentes en la roca baja y braseros del sendero.
        for (i = 0; i < w.cracks.length; i++) {
            var ck = w.cracks[i];
            var cv = 0.5 + 0.5 * Math.sin(t * 1.8 * slow + ck.seed);
            ctx.globalAlpha = 0.35 + 0.45 * cv * Math.max(0.4, P.night);
            rect(ctx, ck.x, ck.y, ck.len, 1, cv > 0.65 ? "#ffae44" : "#d8441e");
        }
        ctx.globalAlpha = 1;
        for (i = 0; i < w.braziers.length; i++) {
            torch(ctx, w.braziers[i].x, w.braziers[i].y - 6, t, w.braziers[i].seed, P, false);
        }
        // Destello discreto en el tesoro de la dragona.
        if (!OPT.noFlash) {
            var gi = Math.floor(t * 2) % w.hoard.length;
            var gl = w.hoard[gi];
            rect(ctx, gl.x, gl.y, 1, 1, "#fff8d4");
        }
    }

    function triggerEruption(w) {
        var R = Math.random, cr = w.crater;
        w.erupt = 5.0;
        w.mother.roar = 2.0; w.mother.stretch = 2.8; w.mother.act = 6;
        for (var i = 0; i < 10; i++) {
            fx(w, {
                kind: "bomb", x: cr.x + (R() - 0.5) * cr.w * 0.6, y: cr.y,
                vx: (R() - 0.5) * 65, vy: -(45 + R() * 48), floor: w.yS + R() * 10,
                age: 0, life: 2.2 + R() * 0.8, sz: R() < 0.45 ? 2 : 1
            });
        }
    }

    function stepVolcan(w, dt, hour, P) {
        var R = Math.random, i;
        rdCommon(w, dt, hour, P, FOLK.volcano);

        // Erupciones periódicas (o disparadas al tocar).
        if (w.erupt > 0) {
            w.erupt = Math.max(0, w.erupt - dt);
            if (R() < dt * 9) {
                fx(w, {
                    kind: "bomb", x: w.crater.x + (R() - 0.5) * w.crater.w * 0.6, y: w.crater.y,
                    vx: (R() - 0.5) * 60, vy: -(38 + R() * 42), floor: w.yS + R() * 8,
                    age: 0, life: 2.0 + R() * 0.6, sz: R() < 0.4 ? 2 : 1
                });
            }
            if (R() < dt * 6) {
                fx(w, {
                    kind: "puff", x: w.crater.x + (R() - 0.5) * w.crater.w * 0.5, y: w.crater.y - 2,
                    vx: 4 + R() * 6, vy: -14 - R() * 10, age: 0, life: 1.4 + R() * 0.8,
                    r: 4 + R() * 3, col: "#5a464e"
                });
            }
        } else {
            w.timers.erupt -= dt;
            if (w.timers.erupt <= 0) {
                w.timers.erupt = 75 + R() * 110;
                if (R() < 0.45) triggerEruption(w);
            }
        }

        // Brasas discretas que suben del cráter y los ríos de lava.
        w.timers.ember -= dt;
        if (w.timers.ember <= 0) {
            w.timers.ember = 0.22 + R() * 0.28;
            var srcRv = pick(R, w.lava), pt = pick(R, srcRv);
            fx(w, { x: pt.x + (R() - 0.5) * pt.w, y: pt.y, vx: (R() - 0.5) * 8 + 2, vy: -(10 + R() * 14), age: 0, life: 1.4 + R() * 1.4, sz: 1 });
        }

        // Comportamiento de la madre dragona posada junto al nido.
        var m = w.mother;
        m.ph += dt;
        m.breath = Math.sin(m.ph * 1.3) > 0.35 ? 1 : 0;
        m.blink = hash2(Math.floor(m.ph * 3), 17) < 0.06;
        m.act -= dt;
        if (m.act <= 0) {
            var r = R();
            m.act = 3.5 + R() * 5.5;
            if (r < 0.25) m.roar = 1.6;
            else if (r < 0.5) m.stretch = 2.4;
            else if (r < 0.78) m.check = 2.6;
        }
        if (m.roar > 0) {
            m.roar -= dt;
            m.neck = 9.5 * m.s; m.mouth = 1;
            if (m.roar < 1.25) breathe(w, m, dt, -0.78);
        } else if (m.check > 0) {
            m.check -= dt;
            m.neck = 3.2 * m.s; m.mouth = 0;
        } else {
            m.neck = 6.5 * m.s + Math.sin(m.ph * 0.7) * m.s; m.mouth = 0;
        }
        if (m.stretch > 0) { m.stretch -= dt; m.wing = Math.min(1, m.wing + dt * 2.2); }
        else m.wing = Math.max(0, m.wing - dt * 1.8);
        m.y = m.feet - footOff(m.s);

        // Huevos que tiemblan y eclosionan brevemente.
        w.timers.egg -= dt;
        if (w.timers.egg <= 0) {
            w.timers.egg = 12 + R() * 14;
            var eg = pick(R, w.eggs);
            if (eg.hatch <= 0 && eg.wobble <= 0) eg.wobble = 2.2;
        }
        for (i = 0; i < w.eggs.length; i++) {
            var e = w.eggs[i];
            if (e.wobble > 0) {
                e.wobble -= dt;
                if (e.wobble <= 0) {
                    e.hatch = 5.5;
                    for (var s2 = 0; s2 < 5; s2++)
                        fx(w, { x: e.x, y: e.y - 6, vx: (R() - 0.5) * 18, vy: -12 - R() * 14, age: 0, life: 0.7, sz: 1 });
                }
            } else if (e.hatch > 0) {
                e.hatch -= dt;
                if (R() < dt * 1.2)
                    fx(w, { x: e.x - 1, y: e.y - 8, vx: -10 - R() * 10, vy: -8 - R() * 8, age: 0, life: 0.5, sz: 1 });
            }
        }

        // Dragones voladores sobre el volcán.
        w.timers.dragon -= dt;
        if (w.timers.dragon <= 0) {
            w.timers.dragon = 14 + R() * 20;
            if (w.rdDragons.length < 2) {
                spawnDragon(w, { y: Math.round(w.H * (0.1 + R() * 0.18)), pal: pick(R, ["green", "gold", "red"]), s: 0.8 + R() * 0.25 });
            }
        }
    }

    function drawVolcanLife(ctx, w, P, t) {
        // Madre dragona guardiana.
        drawDragon(ctx, w.mother, P, t);

        // Nido con los tres huevos escamados (grietas de fuego de noche y cría al eclosionar).
        var shell = C([106, 66, 68], P), shellL = C([156, 98, 88], P), crack = P.night > 0.3 ? "#ffb048" : C([64, 38, 44], P);
        for (var i = 0; i < w.eggs.length; i++) {
            var e = w.eggs[i];
            var ox = e.wobble > 0 ? Math.round(Math.sin(t * 26 + e.ph)) : 0;
            var ex = Math.round(e.x) + ox, ey = Math.round(e.y);
            if (P.night > 0.35) {
                ctx.globalAlpha = 0.16 * P.night;
                disc(ctx, ex, ey - 4, 6, "#ff8a38");
                ctx.globalAlpha = 1;
            }
            if (e.hatch > 0) {
                // Cáscara partida abajo + cabecita y alitas del dragoncito asomando.
                var K = dpal(e.pal, P), bob = Math.floor(t * 6 + i) % 2;
                rect(ctx, ex - 3, ey - 3, 6, 3, shell);
                rect(ctx, ex - 2, ey - 4, 1, 1, shellL); rect(ctx, ex + 2, ey - 4, 1, 1, shellL);
                // Dragoncito bebé asomando.
                rect(ctx, ex - 2, ey - 7 - bob, 4, 4, K.b);
                rect(ctx, ex - 3, ey - 6 - bob, 1, 2, K.w);
                rect(ctx, ex + 2, ey - 6 - bob, 1, 2, K.w);
                rect(ctx, ex - 1, ey - 6 - bob, 1, 1, K.e);
                rect(ctx, ex + 1, ey - 6 - bob, 1, 1, K.e);
                rect(ctx, ex - 1, ey - 8 - bob, 1, 1, K.h);
                rect(ctx, ex + 1, ey - 8 - bob, 1, 1, K.h);
            } else {
                ell(ctx, ex, ey - 4, 3, 4, shell);
                rect(ctx, ex - 2, ey - 6, 2, 4, shellL);
                rect(ctx, ex - 1, ey - 5, 1, 1, crack);
                rect(ctx, ex + 1, ey - 3, 1, 1, crack);
                rect(ctx, ex, ey - 6, 1, 1, crack);
            }
        }

        drawDragons(ctx, w, P, t);
        drawFire(ctx, w, P);
        drawBats(ctx, w, P);
        drawFx(ctx, w, P, t);
        drawLanterns(ctx, w, P);
    }

    function pokeVolcan(w, x, y) {
        var R = Math.random, i;
        // 1. Tocar a la madre dragona: despliega alas y lanza llamarada.
        var m = w.mother;
        if (near(x, y, m.x + 10 * m.s, m.y, 22 * m.s, 14 * m.s)) {
            m.roar = 2.0; m.stretch = 2.8; m.act = 6;
            return "mother";
        }
        // 2. Tocar un huevo o el nido: tiembla y eclosiona.
        for (i = 0; i < w.eggs.length; i++) {
            var e = w.eggs[i];
            if (near(x, y, e.x, e.y - 4, 7, 7)) {
                e.wobble = 0.6;
                for (var k = 0; k < 6; k++)
                    fx(w, { x: e.x, y: e.y - 4, vx: (R() - 0.5) * 20, vy: -12 - R() * 14, age: 0, life: 0.7, sz: 1 });
                return "egg";
            }
        }
        // 3. Tocar un dragón volando: escupe fuego.
        for (i = 0; i < w.rdDragons.length; i++) {
            var g = w.rdDragons[i];
            if (near(x, y, g.x - g.dir * 8 * g.s, g.y, 18 * g.s, 12 * g.s)) { g.breath = 1.5; return "dragon"; }
        }
        // 4. Tocar el cráter o el cono del volcán: ¡erupción!
        var cr = w.crater;
        if (near(x, y, cr.x, cr.y + Math.round((w.yS - cr.y) * 0.35), Math.round(cr.half * 0.55), Math.round((w.yS - cr.y) * 0.5))) {
            triggerEruption(w);
            return "eruption";
        }
        // 5. Tocar el cielo: cruza un dragón escupiendo fuego.
        return pokeSky(w, x, y, pick(R, ["green", "gold", "red"]), 0.95);
    }

    // =========================================================================
    // 3. BOSQUE ENCANTADO
    // =========================================================================

    function tintBosque(P, w) {
        var n = P.night;
        if (n > 0.2) {
            P.top = mix(P.top, [12, 16, 44], n * 0.25);
            P.hor = mix(P.hor, [34, 48, 86], n * 0.22);
        }
    }

    var SHROOM_PALS = [
        { capL: [216, 68, 108], capS: [134, 34, 74],  spots: [255, 224, 246], glow: "#ff74d2", gill: "#82f4ff" },
        { capL: [148, 76, 206], capS: [84, 40, 134],  spots: [220, 244, 255], glow: "#c284ff", gill: "#88ffd8" },
        { capL: [62, 168, 182], capS: [34, 98, 122],  spots: [214, 255, 242], glow: "#6ef4e6", gill: "#ffe28a" },
        { capL: [224, 108, 76], capS: [142, 54, 52],  spots: [255, 240, 196], glow: "#ffaa68", gill: "#90f0ff" }
    ];

    function makeGiantShroom(R, x, y, h, ww, lean, palIdx) {
        var m = { x: x, y: y, h: h, w: ww, lean: lean, pal: SHROOM_PALS[palIdx % SHROOM_PALS.length], spots: [], pulse: 0, seed: ri(R, 1, 9999) };
        var hw = Math.floor(ww / 2), ch = Math.max(7, Math.round(ww * 0.42)), n = Math.max(4, Math.round(ww / 7));
        for (var i = 0; i < n; i++) {
            var u = (i + 0.5) / n * 2 - 1;
            m.spots.push({
                dx: Math.round(u * hw * 0.72 + (R() - 0.5) * 3),
                dy: -ri(R, 2, Math.max(3, ch - 3)),
                r: R() < 0.45 && ww >= 28 ? 2 : 1
            });
        }
        m.topX = Math.round(x + lean * h);
        m.topY = Math.round(y - h);
        return m;
    }

    function createBosque(W, H, seed, opts) {
        var R = rng(seed || 41), i, x;
        var w = baseWorld(W, H, opts, "bosque_encantado");
        w.rdFlyPal = "blue";
        w.crowd = 8;

        w.yW = Math.round(H * 0.73);
        w.base = w.yW;
        w.axis = w.yW;
        w.yS = Math.round(H * 0.79);
        w.yP = Math.round(H * 0.90);
        w.ground = w.yS + 1;
        var cx = Math.round(W * 0.5);
        w.hero = cx;
        w.lanes = [w.yS + 4, w.yS + 9, Math.min(H - 5, w.yP + 4)];

        // Dos planos de árboles antiguos al fondo (dejan claro de cielo en el centro alto).
        w.bgForest = [[], []];
        var counts = [Math.max(10, Math.round(W / 32)), Math.max(7, Math.round(W / 48))];
        for (var pl = 0; pl < 2; pl++) {
            var nc = counts[pl];
            for (i = 0; i < nc; i++) {
                var bx = Math.round((i + 0.5) * (W / nc) + (R() - 0.5) * 14);
                var centerGap = Math.abs(bx - cx) < W * 0.16;
                var bh = Math.round(H * (pl === 0 ? 0.34 + R() * 0.2 : 0.26 + R() * 0.18) * (centerGap ? 0.74 : 1));
                var bw = Math.max(4, Math.round(H * (pl === 0 ? 0.022 : 0.03) + R() * 3));
                var puffs = [];
                for (var p2 = 0; p2 < 3; p2++)
                    puffs.push({ dx: ri(R, -12, 12), dy: ri(R, -8, 6), rx: ri(R, Math.round(H * 0.05), Math.round(H * 0.09)), ry: ri(R, Math.round(H * 0.035), Math.round(H * 0.06)) });
                w.bgForest[pl].push({ x: bx, h: bh, w: bw, puffs: puffs, seed: ri(R, 1, 9999) });
            }
        }

        // Árbol antiguo hueco con casita, puerta redonda, ventanita y farol colgante.
        var thX = Math.round(W * 0.415);
        var thW = Math.max(20, Math.round(H * 0.11));
        var thTop = Math.round(H * 0.30);
        w.treeHouse = {
            x: thX, y: w.yS + 2, w: thW, top: thTop,
            lanternX: thX + Math.round(thW * 1.15), lanternY: Math.round(H * 0.44),
            chimneyX: thX - Math.round(thW * 0.42), chimneyY: Math.round(H * 0.50),
            puffs: [
                { dx: -Math.round(thW * 1.4), dy: 8, rx: Math.round(thW * 1.2), ry: Math.round(thW * 0.72) },
                { dx: Math.round(thW * 1.45), dy: 6, rx: Math.round(thW * 1.25), ry: Math.round(thW * 0.75) },
                { dx: -Math.round(thW * 0.3), dy: -10, rx: Math.round(thW * 1.4), ry: Math.round(thW * 0.85) },
                { dx: Math.round(thW * 0.55), dy: -6, rx: Math.round(thW * 1.15), ry: Math.round(thW * 0.7) }
            ]
        };
        w.treeGlow = 0;

        // Hongos gigantes bioluminiscentes (los principales junto al centro para el recorte vertical).
        var s = H / 270;
        var specs = [
            [0.525, 0.785, 68, 56, 0.06, 0],
            [0.60,  0.79,  46, 42, -0.08, 1],
            [0.69,  0.78,  78, 64, 0.05, 2],
            [0.25,  0.785, 58, 50, -0.06, 1],
            [0.14,  0.78,  44, 38, 0.08, 0],
            [0.81,  0.785, 56, 48, -0.05, 3],
            [0.91,  0.78,  40, 36, 0.07, 2]
        ];
        w.mushrooms = [];
        for (i = 0; i < specs.length; i++) {
            var sp = specs[i];
            w.mushrooms.push(makeGiantShroom(R, Math.round(W * sp[0]), Math.round(H * sp[1]),
                Math.round(sp[2] * s), Math.round(sp[3] * s), sp[4], sp[5]));
        }
        w.mushrooms.sort(function (a, b) { return a.y - b.y; });

        // Honguitos luminosos en la hierba, piedras del sendero y faroles de madera.
        w.miniShrooms = [];
        for (i = 0; i < Math.round(W / 20); i++) {
            w.miniShrooms.push({
                x: ri(R, 8, W - 8), y: ri(R, w.yW + 2, w.yS - 1),
                h: ri(R, 5, 9), w: ri(R, 6, 11), pal: SHROOM_PALS[i % SHROOM_PALS.length]
            });
        }
        w.grass = [];
        for (i = 0; i < Math.round(W * 0.7); i++)
            w.grass.push({ x: ri(R, 0, W - 2), y: ri(R, w.yW + 1, H - 2), l: R() < 0.5 });
        w.stepStones = [];
        for (x = ri(R, 8, 18); x < W - 8; x += ri(R, 14, 24))
            w.stepStones.push({ x: x, y: w.yS + ri(R, 3, Math.max(4, w.yP - w.yS - 4)), rx: ri(R, 3, 5) });
        w.trailLamps = [];
        for (x = ri(R, 28, 52); x < W - 20; x += ri(R, 82, 118)) {
            if (Math.abs(x - thX) < thW) continue;
            w.trailLamps.push(x);
        }

        // Luciérnagas en pixel art del claro encantado.
        w.fireflies = [];
        for (i = 0; i < Math.round(W / 14); i++) {
            w.fireflies.push({
                x: R() * W, y: H * (0.42 + R() * 0.48), ph: R() * 6.28,
                sp: 0.4 + R() * 0.6, col: R() < 0.7 ? "#d8ff78" : "#80ffe8"
            });
        }

        // Hadas que vuelan de hongo en hongo (y al farol del árbol).
        w.fairies = [];
        var fCols = ["#ff9ce8", "#88ffee", "#ffe688", "#c0a6ff", "#9cffb0"];
        for (i = 0; i < Math.max(5, Math.round(W / 80)); i++) {
            var tgt = w.mushrooms[i % w.mushrooms.length];
            w.fairies.push({
                x: tgt.topX + (R() - 0.5) * 20, y: tgt.topY - 12 - R() * 14,
                tx: tgt.topX, ty: tgt.topY - 12, col: fCols[i % fCols.length],
                ph: R() * 6, wait: R() * 2
            });
        }

        // Dragoncito azul en el claro.
        var bScale = clamp(H / 390, 0.58, 0.82);
        w.baby = {
            x: Math.round(W * 0.54), y: w.yS - footOff(bScale), feet: w.yS + 1, groundY: w.yS + 1, dir: -1,
            s: bScale, pal: "blue", ph: 0, pose: "stand", neck: 6 * bScale,
            wing: 0, mouth: 0, blink: false, breath: 0, step: 0,
            state: "idle", tm: 2.5, tx: Math.round(W * 0.54), hop: 0, happy: 0, zT: 0
        };

        // Silueta contra el cielo w.sky (árboles de fondo, árbol casa y hongos altos).
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.yW);
        for (var pl2 = 0; pl2 < 2; pl2++) {
            for (i = 0; i < w.bgForest[pl2].length; i++) {
                var bt = w.bgForest[pl2][i], ty0 = w.yW - bt.h;
                for (var p3 = 0; p3 < bt.puffs.length; p3++) {
                    var pf = bt.puffs[p3];
                    for (var dx = -pf.rx; dx <= pf.rx; dx++) {
                        var u2 = dx / Math.max(1, pf.rx);
                        var topY = Math.round(ty0 + pf.dy - Math.sqrt(Math.max(0, 1 - u2 * u2)) * pf.ry);
                        skyMin(w, bt.x + pf.dx + dx, topY);
                    }
                }
            }
        }
        for (i = 0; i < w.treeHouse.puffs.length; i++) {
            var tpf = w.treeHouse.puffs[i];
            for (var dx2 = -tpf.rx; dx2 <= tpf.rx; dx2++) {
                var u3 = dx2 / Math.max(1, tpf.rx);
                skyMin(w, thX + tpf.dx + dx2, Math.round(thTop + tpf.dy - Math.sqrt(Math.max(0, 1 - u3 * u3)) * tpf.ry));
            }
        }
        for (i = 0; i < w.mushrooms.length; i++) {
            var gm = w.mushrooms[i], hw3 = Math.floor(gm.w / 2);
            for (var dx3 = -hw3; dx3 <= hw3; dx3++) skyMin(w, gm.topX + dx3, gm.topY - Math.round(gm.w * 0.36));
        }

        finishWorld(w, R);

        // Conejos del claro encantado.
        var rabCols = [[224, 212, 198], [186, 152, 126], [146, 134, 138], [238, 232, 224]];
        for (i = 0; i < Math.max(2, Math.round(W / 180)); i++) {
            w.critters.push({
                kind: "rd_rabbit", x: Math.round(W * (0.2 + i * 0.28 + R() * 0.08)), y: w.yS + ri(R, 3, 10),
                dir: R() < 0.5 ? 1 : -1, state: "sit", tm: 1.5 + R() * 3, dist: 0, hopPh: 0,
                col: pick(R, rabCols)
            });
        }
        w.timers.deer = 4 + R() * 8;
        w.timers.spore = 0.5;
        spawnDragon(w, { x: Math.round(W * 0.72), y: Math.round(H * 0.14), dir: -1, s: 0.72, pal: "blue", speed: 14 });
        return w;
    }

    function drawGiantShroom(ctx, m, P, snow) {
        var tx = m.topX, ty = m.topY, hw = Math.floor(m.w / 2), ch = Math.max(7, Math.round(m.w * 0.42));
        var stL = C([226, 218, 212], P), stS = C([164, 154, 172], P);
        // Tallo curvo sombreado.
        var tw0 = Math.max(4, Math.round(m.w * 0.2)), tw1 = Math.max(3, Math.round(m.w * 0.14));
        for (var i = 0; i < m.h; i++) {
            var u = i / Math.max(1, m.h - 1);
            var px = Math.round(m.x + m.lean * m.h * Math.pow(u, 1.25));
            var tw = Math.round(tw0 + (tw1 - tw0) * u);
            rect(ctx, px - Math.floor(tw / 2), m.y - i, tw, 1, stL);
            rect(ctx, px + 1, m.y - i, Math.max(1, Math.floor(tw / 2)), 1, stS);
        }
        // Láminas (branquias) bajo el sombrero.
        var gillH = Math.max(3, Math.round(m.w * 0.12));
        ell(ctx, tx, ty + 1, hw - 1, gillH, C([186, 168, 188], P));
        ctx.fillStyle = C([128, 108, 136], P);
        for (var gx = tx - hw + 4; gx < tx + hw - 3; gx += 4) line(ctx, tx, ty, gx, ty + gillH);

        // Sombrero abombado con luz a la izquierda y sombra a la derecha.
        var cL = lit(m.pal.capL, P), cS = lit(m.pal.capS, P), cHi = mix(cL, [255, 240, 248], 0.2);
        var capLC = css(cL), capSC = css(cS), capHiC = css(cHi), snC = C([238, 242, 252], P);
        for (var dy = -ch; dy <= 2; dy++) {
            var uu = dy / Math.max(1, ch);
            var rw = Math.round(hw * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, -uu), 1.65))));
            if (rw <= 0) continue;
            var x0 = tx - rw, ww = rw * 2 + 1;
            rect(ctx, x0, ty + dy, ww, 1, capLC);
            rect(ctx, x0, ty + dy, Math.max(1, Math.round(ww * 0.24)), 1, snow > 0.2 && dy < -Math.round(ch * 0.35) ? snC : capHiC);
            var shW = Math.max(1, Math.round(ww * 0.34));
            rect(ctx, x0 + ww - shW, ty + dy, shW, 1, capSC);
            if (snow > 0.25 && dy < -Math.round(ch * 0.55)) rect(ctx, x0, ty + dy, Math.round(ww * 0.72), 1, snC);
        }
        // Lunares (de noche brillan más en drawBosqueAmbient).
        var spotCol = P.night > 0.35 ? css(m.pal.spots) : C(m.pal.spots, P);
        for (var s = 0; s < m.spots.length; s++) {
            var sp = m.spots[s];
            if (sp.r > 1) ell(ctx, tx + sp.dx, ty + sp.dy, 2, 1, spotCol);
            else rect(ctx, tx + sp.dx, ty + sp.dy, 1, 1, spotCol);
        }
    }

    function drawBosque(ctx, w, P, t) {
        var W = w.W, H = w.H, i, j, sc = P.snowCover || 0;
        ctx.clearRect(0, 0, W, H);

        // Dos planos de bosque antiguo envueltos en bruma.
        var planCols = [
            { tr: [108, 114, 146], cp: [84, 124, 134], haze: 0.44 },
            { tr: [78, 86, 118],   cp: [58, 102, 110], haze: 0.24 }
        ];
        for (var pl = 0; pl < 2; pl++) {
            var pc = planCols[pl];
            var trM = mix(lit(pc.tr, P), P.haze, pc.haze), trL = mix(trM, [220, 230, 248], 0.16), trD = mul(trM, 0.75);
            var cpM = mix(lit(pc.cp, P), P.haze, pc.haze), cpL = mix(cpM, [196, 232, 224], 0.18), cpD = mul(cpM, 0.72);
            if (sc > 0.2) cpL = mix(cpL, mix(lit([236, 240, 250], P), P.haze, pc.haze), sc * 0.75);
            for (i = 0; i < w.bgForest[pl].length; i++) {
                var bt = w.bgForest[pl][i], ty0 = w.yW - bt.h;
                var tx0 = bt.x - Math.floor(bt.w / 2);
                rect(ctx, tx0, ty0, bt.w, bt.h + 4, css(trM));
                rect(ctx, tx0, ty0, Math.max(1, Math.floor(bt.w * 0.25)), bt.h + 4, css(trL));
                rect(ctx, tx0 + bt.w - Math.max(1, Math.floor(bt.w * 0.28)), ty0, Math.max(1, Math.floor(bt.w * 0.28)), bt.h + 4, css(trD));
                // Raíces abiertas.
                rect(ctx, tx0 - 2, w.yW - 3, bt.w + 4, 4, css(trM));
                for (j = 0; j < bt.puffs.length; j++) {
                    var pf = bt.puffs[j];
                    ell(ctx, bt.x + pf.dx, ty0 + pf.dy + 2, pf.rx, pf.ry, css(cpD));
                    ell(ctx, bt.x + pf.dx, ty0 + pf.dy, pf.rx - 1, pf.ry - 1, css(cpM));
                    ell(ctx, bt.x + pf.dx - 2, ty0 + pf.dy - 2, Math.max(2, Math.round(pf.rx * 0.5)), Math.max(2, Math.round(pf.ry * 0.45)), css(cpL));
                }
            }
            // Velo de bruma entre los planos del bosque.
            ctx.fillStyle = css(mix(P.haze, P.fogc, 0.4));
            var fh = Math.round(H * (0.22 + P.fog * 0.18));
            for (var fy = 0; fy < fh; fy += 2) {
                var u = 1 - fy / fh;
                ctx.globalAlpha = (pl === 0 ? 0.26 : 0.16) * (0.6 + P.fog) * u * u;
                ctx.fillRect(0, w.yW - fy - 2, W, 2);
            }
            ctx.globalAlpha = 1;
        }

        // Claro de musgo y pasto.
        var mossL = lit([82, 134, 96], P), mossM = lit([54, 96, 78], P), mossD = lit([34, 64, 58], P);
        if (sc > 0.18) {
            mossL = mix(mossL, lit([234, 240, 250], P), sc * 0.8);
            mossM = mix(mossM, lit([210, 222, 240], P), sc * 0.72);
        }
        rect(ctx, 0, w.yW, W, H - w.yW, css(mossM));
        rect(ctx, 0, w.yW, W, 3, css(mossL));
        for (i = 0; i < w.grass.length; i++) {
            var gr = w.grass[i];
            rect(ctx, gr.x, gr.y, 2, 1, css(gr.l ? mossL : mossD));
        }

        // Sendero de tierra y piedras planas.
        var pathC = lit([102, 86, 76], P);
        if (sc > 0.2) pathC = mix(pathC, lit([222, 230, 244], P), sc * 0.6);
        rect(ctx, 0, w.yS, W, w.yP - w.yS, css(pathC));
        rect(ctx, 0, w.yS, W, 1, css(mossD));
        rect(ctx, 0, w.yP, W, 1, css(mossD));
        for (i = 0; i < w.stepStones.length; i++) {
            var st = w.stepStones[i];
            ell(ctx, st.x, st.y, st.rx, 2, C([138, 134, 142], P));
            ell(ctx, st.x - 1, st.y - 1, Math.max(1, st.rx - 1), 1, C([170, 166, 174], P));
        }

        // === ÁRBOL GIGANTE HUECO CON CASITA ===
        var T = w.treeHouse, barkL = C([118, 94, 108], P), barkM = C([82, 66, 86], P), barkD = C([52, 42, 62], P);
        var thH = T.y - T.top;
        for (var r = 0; r < thH; r++) {
            var u2 = r / Math.max(1, thH);
            var ww = Math.round(T.w * (0.68 + 0.52 * Math.pow(u2, 1.35)));
            var tx = Math.round(T.x + Math.sin(u2 * 3.4) * 2.5);
            var x0 = tx - Math.floor(ww / 2);
            rect(ctx, x0, T.top + r, ww, 1, barkM);
            rect(ctx, x0, T.top + r, Math.max(2, Math.floor(ww * 0.24)), 1, barkL);
            rect(ctx, x0 + ww - Math.max(2, Math.floor(ww * 0.28)), T.top + r, Math.max(2, Math.floor(ww * 0.28)), 1, barkD);
            if (r % 5 === 0) rect(ctx, tx - Math.floor(ww * 0.12), T.top + r, 1, 3, barkD);
        }
        // Raíces extendidas sobre el musgo.
        ctx.fillStyle = barkM;
        tri(ctx, T.x - Math.round(T.w * 0.4), T.y - 12, T.x - Math.round(T.w * 1.35), T.y + 3, T.x - Math.round(T.w * 0.2), T.y + 2);
        ctx.fillStyle = barkD;
        tri(ctx, T.x + Math.round(T.w * 0.35), T.y - 12, T.x + Math.round(T.w * 1.3), T.y + 3, T.x + Math.round(T.w * 0.15), T.y + 2);
        // Rama del farol colgante y pequeña chimenea.
        ctx.fillStyle = barkM;
        for (var b = 0; b < 3; b++) line(ctx, T.x + Math.round(T.w * 0.25), T.lanternY - 12 + b, T.lanternX + 3, T.lanternY - 16 + b);
        rect(ctx, T.lanternX, T.lanternY - 15, 1, 10, C([52, 46, 66], P));
        rect(ctx, T.lanternX - 2, T.lanternY - 5, 5, 6, C([56, 48, 72], P));
        rect(ctx, T.lanternX - 1, T.lanternY - 4, 3, 4, P.night > 0.3 ? "#ffe694" : C([232, 214, 152], P));
        rect(ctx, T.chimneyX - 2, T.chimneyY, 4, 8, C([116, 86, 82], P));
        rect(ctx, T.chimneyX - 3, T.chimneyY, 6, 1, C([82, 62, 64], P));

        // Copa frondosa del árbol casa.
        var fD = C([42, 82, 82], P), fM = C([66, 118, 96], P);
        var fL = sc > 0.2 ? css(mix(lit([98, 154, 112], P), lit([236, 242, 250], P), sc * 0.8)) : C([98, 154, 112], P);
        for (i = 0; i < T.puffs.length; i++) {
            var tp = T.puffs[i];
            ell(ctx, T.x + tp.dx, T.top + tp.dy + 3, tp.rx, tp.ry, fD);
            ell(ctx, T.x + tp.dx, T.top + tp.dy, tp.rx - 2, tp.ry - 2, fM);
            ell(ctx, T.x + tp.dx - 3, T.top + tp.dy - 3, Math.round(tp.rx * 0.55), Math.round(tp.ry * 0.45), fL);
        }

        // Puerta redonda/arqueada de madera, escalones y ventanita redonda.
        var dw = Math.max(8, Math.round(T.w * 0.46)), dh = Math.max(11, Math.round(T.w * 0.56));
        var dTop = T.y - dh - 3, dOn = P.night > 0.3 || w.treeGlow > 0;
        ell(ctx, T.x, dTop + Math.round(dh * 0.35), Math.floor(dw / 2) + 2, Math.round(dh * 0.45), C([58, 40, 48], P));
        rect(ctx, T.x - Math.floor(dw / 2) - 1, dTop + Math.round(dh * 0.35), dw + 2, Math.round(dh * 0.65), C([58, 40, 48], P));
        ell(ctx, T.x, dTop + Math.round(dh * 0.38), Math.floor(dw / 2), Math.round(dh * 0.38), dOn ? "#ffca6e" : C([128, 86, 60], P));
        rect(ctx, T.x - Math.floor(dw / 2), dTop + Math.round(dh * 0.38), dw, Math.round(dh * 0.62), dOn ? "#ffbe5e" : C([128, 86, 60], P));
        rect(ctx, T.x - Math.floor(dw / 2) - 2, T.y - 3, dw + 4, 2, C([138, 126, 142], P));
        rect(ctx, T.x - Math.floor(dw / 2), T.y - 1, dw, 2, C([106, 96, 114], P));
        // Ventanita redonda superior.
        var wy = dTop - Math.round(T.w * 0.58), wOn = lampOn(707, P.hour, P, 0.35) || w.treeGlow > 0;
        disc(ctx, T.x, wy, 4, C([58, 40, 48], P));
        disc(ctx, T.x, wy, 3, wOn ? "#ffe086" : C([76, 98, 122], P));
        rect(ctx, T.x, wy - 3, 1, 6, C([58, 40, 48], P));
        rect(ctx, T.x - 3, wy, 6, 1, C([58, 40, 48], P));

        // Hongos gigantes bioluminiscentes y honguitos.
        for (i = 0; i < w.mushrooms.length; i++) drawGiantShroom(ctx, w.mushrooms[i], P, sc);
        for (i = 0; i < w.miniShrooms.length; i++) {
            var ms = w.miniShrooms[i];
            rect(ctx, ms.x, ms.y - ms.h + 2, 2, ms.h - 2, C([210, 202, 204], P));
            ell(ctx, ms.x + 1, ms.y - ms.h + 2, Math.floor(ms.w / 2), 2, C(ms.pal.capL, P));
            rect(ctx, ms.x, ms.y - ms.h + 1, 1, 1, P.night > 0.35 ? css(ms.pal.spots) : C(ms.pal.spots, P));
        }

        // Postes de faroles en el sendero.
        var postW = C([76, 56, 48], P);
        for (i = 0; i < w.trailLamps.length; i++) {
            var lx = w.trailLamps[i], ly = w.yS + 1;
            rect(ctx, lx, ly - 14, 1, 14, postW);
            rect(ctx, lx, ly - 14, 4, 1, postW);
            rect(ctx, lx + 3, ly - 13, 1, 2, postW);
            rect(ctx, lx + 2, ly - 11, 3, 3, P.night > 0.3 ? "#ffe492" : C([204, 190, 152], P));
        }
    }

    function drawBosqueFront(ctx, w, P) {
        var W = w.W, H = w.H, sc = P.snowCover || 0;
        var bankD = C([22, 42, 44], P), bankM = C([38, 68, 58], P);
        if (sc > 0.25) bankM = css(mix(lit([38, 68, 58], P), lit([220, 230, 244], P), sc * 0.65));
        rect(ctx, 0, H - 4, W, 4, bankD);
        rect(ctx, 0, H - 5, W, 1, bankM);

        // Dos hongos oscuros bioluminiscentes en las esquinas inferiores.
        var corners = [Math.round(W * 0.09), Math.round(W * 0.91)];
        for (var i = 0; i < 2; i++) {
            var hx = corners[i], hy = H + 2, hh = Math.round(H * 0.11), hw = Math.round(H * 0.12);
            rect(ctx, hx - 2, hy - hh, 5, hh, C([72, 62, 88], P));
            ell(ctx, hx, hy - hh, Math.floor(hw / 2), Math.max(4, Math.round(hw * 0.26)), C([112, 40, 82], P));
            rect(ctx, hx - 4, hy - hh - 1, 2, 1, P.night > 0.35 ? "#ffc0f0" : C([210, 160, 200], P));
            rect(ctx, hx + 2, hy - hh - 2, 2, 1, P.night > 0.35 ? "#ffc0f0" : C([210, 160, 200], P));
        }

        // Grandes helechos enmarcando los bordes izquierdo y derecho.
        var leaf1 = C([28, 56, 52], P), leaf2 = C([46, 84, 68], P);
        for (var side = 0; side < 2; side++) {
            var x0 = side === 0 ? -2 : W + 2;
            for (var k = 0; k < 4; k++) {
                var ang = (side === 0 ? -0.45 - k * 0.22 : Math.PI + 0.45 + k * 0.22);
                var len = Math.round(H * (0.16 + k * 0.025));
                for (var j = 0; j < len; j++) {
                    var u = j / len;
                    var px = Math.round(x0 + Math.cos(ang) * j), py = Math.round(H - 2 - k * 7 + Math.sin(ang) * j + u * u * 10);
                    var lw = Math.max(1, Math.round(Math.sin(Math.PI * u) * 4));
                    rect(ctx, px - Math.floor(lw / 2), py, lw, 2, j % 2 ? leaf1 : leaf2);
                }
            }
        }
    }

    function drawBosqueAmbient(ctx, w, P, t) {
        var i, slow = OPT.noFlash ? 0.35 : 1;
        // Bioluminiscencia pulsante de los hongos gigantes (de noche o recién tocados).
        for (i = 0; i < w.mushrooms.length; i++) {
            var m = w.mushrooms[i];
            var glowAmt = Math.max(P.night > 0.25 ? P.night : 0, clamp(m.pulse / 2, 0, 1));
            if (glowAmt <= 0.02) continue;
            var wave = 0.75 + 0.25 * Math.sin(t * 1.9 * slow + m.seed);
            var hw = Math.floor(m.w / 2);
            ctx.globalAlpha = 0.16 * glowAmt * wave;
            disc(ctx, m.topX, m.topY - Math.round(m.w * 0.14), Math.round(hw * 1.15), m.pal.glow);
            ctx.globalAlpha = 0.14 * glowAmt * wave;
            ell(ctx, m.topX, m.topY + 3, Math.round(hw * 0.9), Math.max(4, Math.round(m.w * 0.2)), m.pal.gill);
            ctx.globalAlpha = 0.85 * glowAmt * wave;
            for (var s = 0; s < m.spots.length; s++) {
                var sp = m.spots[s];
                rect(ctx, m.topX + sp.dx, m.topY + sp.dy, sp.r > 1 ? 2 : 1, 1, "#ffffff");
            }
        }
        ctx.globalAlpha = 1;

        // Halo del farol colgante, puerta y humo de la casita del árbol.
        var T = w.treeHouse, tGlow = Math.max(P.night > 0.3 ? P.night : 0, clamp(w.treeGlow / 2, 0, 1));
        if (tGlow > 0.05) {
            var sw = OPT.noFlash ? 0 : Math.round(Math.sin(t * 2.2) * 1);
            ctx.globalAlpha = 0.2 * tGlow;
            disc(ctx, T.lanternX + sw, T.lanternY - 2, 11, "#ffd878");
            disc(ctx, T.x, T.y - 10, 14, "#ffc468");
            ctx.globalAlpha = 1;
            rect(ctx, T.lanternX - 1 + sw, T.lanternY - 4, 3, 4, "#fff2b2");
        }
        drawSmoke(ctx, P, T.chimneyX, T.chimneyY - 2, t, 1, P.night > 0.35 ? 0.8 : 0.4);

        // Halos de los faroles del sendero.
        if (P.night > 0.3) {
            for (i = 0; i < w.trailLamps.length; i++) {
                var lx = w.trailLamps[i], ly = w.yS + 1;
                ctx.globalAlpha = 0.16 * P.night;
                disc(ctx, lx + 3, ly - 10, 7, "#ffd47a");
                ctx.globalAlpha = 0.08 * P.night;
                ell(ctx, lx + 3, ly + 4, 10, 3, "#ffe090");
                ctx.globalAlpha = 1;
            }
        }
    }

    function stepBosque(w, dt, hour, P) {
        var R = Math.random, i, j;
        rdCommon(w, dt, hour, P, FOLK.forest);

        if (w.treeGlow > 0) w.treeGlow = Math.max(0, w.treeGlow - dt);

        // Decaimiento del pulso y esporas suaves de los hongos gigantes.
        w.timers.spore -= dt;
        for (i = 0; i < w.mushrooms.length; i++) {
            if (w.mushrooms[i].pulse > 0) w.mushrooms[i].pulse = Math.max(0, w.mushrooms[i].pulse - dt);
        }
        if (w.timers.spore <= 0) {
            w.timers.spore = P.night > 0.35 ? 0.45 + R() * 0.6 : 1.4 + R() * 1.6;
            var gm = pick(R, w.mushrooms);
            fx(w, {
                kind: "spore", x: gm.topX + (R() - 0.5) * gm.w * 0.7, y: gm.topY - 4,
                vx: (R() - 0.5) * 6, vy: -(6 + R() * 7), age: 0, life: 2.2 + R() * 1.6,
                ph: R() * 6, col: R() < 0.5 ? gm.pal.glow : gm.pal.gill
            });
        }

        // Hadas que revolotean de hongo en hongo y al farol del árbol.
        for (i = 0; i < w.fairies.length; i++) {
            var fa = w.fairies[i];
            fa.ph += dt * 7;
            if (fa.wait > 0) {
                fa.wait -= dt;
                fa.y += Math.sin(fa.ph * 0.6) * 4 * dt;
                if (fa.wait <= 0) {
                    if (R() < 0.2) {
                        fa.tx = w.treeHouse.lanternX + (R() - 0.5) * 14;
                        fa.ty = w.treeHouse.lanternY - 4 + (R() - 0.5) * 10;
                    } else {
                        var tm = pick(R, w.mushrooms);
                        fa.tx = tm.topX + (R() - 0.5) * tm.w * 0.6;
                        fa.ty = tm.topY - Math.round(tm.w * 0.35) - 6 - R() * 12;
                    }
                }
            } else {
                var dx = fa.tx - fa.x, dy = fa.ty - fa.y, dd = Math.sqrt(dx * dx + dy * dy);
                if (dd < 3) {
                    fa.wait = 1.5 + R() * 3.5;
                    fx(w, { kind: "spore", x: fa.x, y: fa.y, vx: (R() - 0.5) * 4, vy: -4 - R() * 4, age: 0, life: 1.2, ph: R() * 6, col: fa.col });
                } else {
                    var sp = Math.min(24, 10 + dd * 0.4);
                    fa.x += dx / dd * sp * dt;
                    fa.y += dy / dd * sp * dt + Math.sin(fa.ph) * 6 * dt;
                }
            }
        }

        // Dragoncito azul: pasea por el claro, da saltitos felices y duerme de madrugada con "z".
        var b = w.baby, late = hour >= 23 || hour < 5;
        b.ph += dt;
        b.breath = Math.sin(b.ph * 2) > 0.3 ? 1 : 0;
        if (b.happy > 0) {
            b.happy -= dt;
            b.state = "play";
            b.blink = false;
            b.neck = 7.5 * b.s;
            b.wing = 0.55 + 0.45 * Math.abs(Math.sin(b.ph * 10));
            b.hop = Math.round(Math.abs(Math.sin(b.ph * 9)) * 4);
            b.mouth = b.happy > 1 ? 1 : 0;
        } else if (late && b.state !== "walk") {
            b.state = "sleep"; b.blink = true; b.neck = 1.5 * b.s; b.wing = 0; b.mouth = 0; b.hop = 0;
            b.zT -= dt;
            if (b.zT <= 0) {
                b.zT = 1.6 + R() * 1.2;
                fx(w, { kind: "z", x: b.x + b.dir * 2, y: b.y - 4, vx: b.dir * 2, vy: -6, age: 0, life: 1.8, col: "#b4dcff" });
            }
        } else {
            b.blink = hash2(Math.floor(b.ph * 3), 29) < 0.06;
            b.mouth = 0;
            b.tm -= dt;
            if (b.state === "walk") {
                var ddx = b.tx - b.x;
                if (Math.abs(ddx) < 2) { b.state = "idle"; b.tm = 2 + R() * 4; b.wing = 0; b.hop = 0; }
                else {
                    b.dir = ddx > 0 ? 1 : -1;
                    b.x += b.dir * 9 * dt;
                    b.step += dt * 9;
                    b.neck = 6 * b.s;
                    b.wing = 0.15;
                    b.hop = Math.round(Math.abs(Math.sin(b.step * 0.5)) * 1.5);
                }
            } else {
                b.state = "idle";
                b.hop = 0;
                b.neck = 6 * b.s + Math.sin(b.ph * 1.2) * b.s;
                b.wing = Math.max(0, b.wing - dt * 2);
                if (b.tm <= 0) {
                    b.tm = 3 + R() * 4;
                    if (R() < 0.6) {
                        b.state = "walk";
                        b.tx = clamp(w.hero + (R() - 0.5) * Math.min(w.W * 0.32, 140), 24, w.W - 24);
                    } else { b.dir = -b.dir; b.wing = 0.7; }
                }
            }
        }
        b.feet = b.groundY - b.hop;
        b.y = b.feet - footOff(b.s);

        // Conejos y venados en w.critters.
        w.timers.deer -= dt;
        if (w.timers.deer <= 0) {
            w.timers.deer = 24 + R() * 35;
            var nDeer = 0;
            for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "deer") nDeer++;
            if (nDeer < 2 && w.rain < 0.5) {
                var dd2 = R() < 0.5 ? 1 : -1;
                w.critters.push({
                    kind: "deer", x: dd2 > 0 ? -12 : w.W + 12, y: w.yS + ri(R, 2, 7),
                    dir: dd2, state: "walk", tx: w.W * (0.2 + R() * 0.6), tm: 45 + R() * 40,
                    dist: 0, buck: R() < 0.55, look: 0, up: false
                });
            }
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (c.kind === "rd_rabbit") {
                c.tm -= dt;
                if (c.state === "sit") {
                    for (j = 0; j < w.people.length; j++) {
                        if (Math.abs(w.people[j].x - c.x) < 16 && Math.abs(w.people[j].y - c.y) < 10) {
                            c.state = "run"; c.dir = w.people[j].x < c.x ? 1 : -1; c.tm = 1.4; break;
                        }
                    }
                    if (c.tm <= 0) { c.state = "hop"; c.dir = R() < 0.5 ? 1 : -1; c.tm = 1.2 + R() * 2; }
                } else {
                    var rsp = c.state === "run" ? 26 : 9;
                    c.x += c.dir * rsp * dt;
                    c.hopPh = (c.hopPh || 0) + dt * (c.state === "run" ? 16 : 9);
                    if (c.x < 10) c.dir = 1; else if (c.x > w.W - 10) c.dir = -1;
                    if (c.tm <= 0) { c.state = "sit"; c.tm = 2 + R() * 4; }
                }
            } else if (c.kind === "deer") {
                c.tm -= dt;
                if (c.state !== "run") {
                    for (j = 0; j < w.people.length; j++) {
                        if (Math.abs(w.people[j].x - c.x) < 24 && Math.abs(w.people[j].y - c.y) < 12) {
                            c.state = "run"; c.dir = w.people[j].x < c.x ? 1 : -1; break;
                        }
                    }
                }
                if (c.state === "walk") {
                    c.x += c.dir * 5 * dt; c.dist += 5 * dt;
                    if (c.tm > 0 && (c.dir > 0 ? c.x >= c.tx : c.x <= c.tx)) { c.state = "graze"; c.look = 2 + R() * 4; }
                } else if (c.state === "graze") {
                    c.look -= dt;
                    if (c.look <= 0) {
                        if (c.tm <= 0) { c.state = "walk"; c.tx = c.dir > 0 ? w.W + 40 : -40; }
                        else { c.state = R() < 0.35 ? "walk" : "graze"; c.up = R() < 0.45; c.look = 1.8 + R() * 4; c.tx = c.x + c.dir * (8 + R() * 14); }
                    }
                } else if (c.state === "run") {
                    c.x += c.dir * 32 * dt; c.dist += 32 * dt;
                }
                if (c.x < -45 || c.x > w.W + 45) w.critters.splice(i, 1);
            }
        }

        // Dragón feérico cruzando sobre las copas.
        w.timers.dragon -= dt;
        if (w.timers.dragon <= 0) {
            w.timers.dragon = 16 + R() * 24;
            if (w.rdDragons.length < 2) {
                spawnDragon(w, { y: Math.round(w.H * (0.09 + R() * 0.14)), pal: pick(R, ["blue", "violet", "gold"]), s: 0.72 + R() * 0.2 });
            }
        }
    }

    function drawBosqueLife(ctx, w, P, t) {
        var i;
        drawDragons(ctx, w, P, t);
        drawFire(ctx, w, P);
        drawBats(ctx, w, P);

        // Dragoncito azul en el claro.
        drawDragon(ctx, w.baby, P, t);

        // Luciérnagas en pixel art (activas todo el año de noche en el bosque encantado).
        if (P.night > 0.35 && w.rain < 0.4) {
            for (i = 0; i < w.fireflies.length; i++) {
                var ff = w.fireflies[i];
                var vis = OPT.noFlash ? 0.75 : (0.5 + 0.5 * Math.sin(t * 2.4 * ff.sp + ff.ph));
                if (vis < 0.25) continue;
                var fx0 = Math.round((ff.x + Math.sin(t * 0.45 * ff.sp + ff.ph) * 10 + w.W) % w.W);
                var fy0 = Math.round(ff.y + Math.sin(t * 0.75 * ff.sp + ff.ph * 2) * 4);
                ctx.globalAlpha = 0.26 * vis * P.night;
                rect(ctx, fx0 - 1, fy0 - 1, 3, 3, ff.col);
                ctx.globalAlpha = vis * P.night;
                rect(ctx, fx0, fy0, 1, 1, "#f6ffd0");
            }
            ctx.globalAlpha = 1;
        }

        // Hadas volando de hongo en hongo.
        for (i = 0; i < w.fairies.length; i++) {
            var fa = w.fairies[i], x = Math.round(fa.x), y = Math.round(fa.y);
            var up = Math.floor(fa.ph) % 2 === 0;
            if (P.night > 0.3) {
                ctx.globalAlpha = 0.24 * P.night;
                disc(ctx, x, y, 4, fa.col);
                ctx.globalAlpha = 1;
            }
            rect(ctx, x - 1, y + (up ? -1 : 0), 1, 1, fa.col);
            rect(ctx, x + 1, y + (up ? -1 : 0), 1, 1, fa.col);
            rect(ctx, x, y, 1, 2, "#fff8f0");
        }

        drawFx(ctx, w, P, t);
        drawLanterns(ctx, w, P);
    }

    function pokeBosque(w, x, y) {
        var R = Math.random, i;
        // 1. Tocar al dragoncito azul: despierta, salta feliz y suelta chispas mágicas.
        var b = w.baby;
        if (near(x, y, b.x - b.dir * 6 * b.s, b.y, 14 * b.s, 10 * b.s)) {
            b.happy = 2.6;
            for (i = 0; i < 10; i++)
                fx(w, { kind: "spore", x: b.x, y: b.y - 4, vx: (R() - 0.5) * 26, vy: -12 - R() * 18, age: 0, life: 1.0 + R() * 0.6, ph: R() * 6, col: R() < 0.5 ? "#80f0ff" : "#ffe680" });
            return "baby_dragon";
        }
        // 2. Tocar un hongo gigante: destella su bioluminiscencia y libera nube de esporas.
        for (i = w.mushrooms.length - 1; i >= 0; i--) {
            var m = w.mushrooms[i];
            if (near(x, y, m.topX, m.topY, Math.round(m.w * 0.55), Math.round(m.w * 0.45))) {
                m.pulse = 3.0;
                for (var s = 0; s < 12; s++) {
                    fx(w, {
                        kind: "spore", x: m.topX + (R() - 0.5) * m.w * 0.7, y: m.topY - 2,
                        vx: (R() - 0.5) * 16, vy: -(10 + R() * 16), age: 0, life: 1.8 + R() * 1.4,
                        ph: R() * 6, col: s % 2 ? m.pal.glow : m.pal.gill
                    });
                }
                return "mushroom";
            }
        }
        // 3. Tocar la casita del árbol hueco o su farol: brilla y sale un hada volando.
        var T = w.treeHouse;
        if (near(x, y, T.x, T.y - 16, Math.round(T.w * 0.7), 22) || near(x, y, T.lanternX, T.lanternY, 8, 8)) {
            w.treeGlow = 3.2;
            var tgt = pick(R, w.mushrooms);
            if (w.fairies.length < 12) {
                w.fairies.push({ x: T.x, y: T.y - 10, tx: tgt.topX, ty: tgt.topY - 14, col: pick(R, ["#ff9ce8", "#88ffee", "#ffe688"]), ph: 0, wait: 0 });
            }
            for (i = 0; i < 8; i++)
                fx(w, { kind: "spore", x: T.x, y: T.y - 10, vx: (R() - 0.5) * 20, vy: -10 - R() * 14, age: 0, life: 1.4, ph: R() * 6, col: "#ffe690" });
            return "treehouse";
        }
        // 4. Tocar un dragón volando.
        for (i = 0; i < w.rdDragons.length; i++) {
            var g = w.rdDragons[i];
            if (near(x, y, g.x - g.dir * 8 * g.s, g.y, 18 * g.s, 12 * g.s)) { g.breath = 1.4; return "dragon"; }
        }
        // 5. Tocar el cielo: cruza un dragón azul/violeta.
        return pokeSky(w, x, y, pick(R, ["blue", "violet", "gold"]), 0.85);
    }

    // ---------- registro en SCENES ----------

    SCENES.castillo_dragon = {
        create: createCastillo,
        draw: drawCastillo,
        front: drawCastilloFront,
        ambient: drawCastilloAmbient,
        step: stepCastillo,
        life: drawCastilloLife,
        poke: pokeCastillo
    };

    SCENES.nido_volcan = {
        create: createVolcan,
        draw: drawVolcan,
        front: drawVolcanFront,
        ambient: drawVolcanAmbient,
        step: stepVolcan,
        life: drawVolcanLife,
        tint: tintVolcan,
        poke: pokeVolcan
    };

    SCENES.bosque_encantado = {
        create: createBosque,
        draw: drawBosque,
        front: drawBosqueFront,
        ambient: drawBosqueAmbient,
        step: stepBosque,
        life: drawBosqueLife,
        tint: tintBosque,
        poke: pokeBosque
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
    CRITTERS.rd_rabbit = sizedCritter(CRITTERS.rd_rabbit, 0.8, 1.2, 0);
    // ---------- Apariciones de noche: la Dama Blanca del castillo y los fuegos fatuos del bosque ----------
    // Castillo: de vez en cuando, ya entrada la noche, una dama translúcida con una vela recorre la muralla;
    // los guardias que se la topan alzan los brazos y dan media vuelta. Tocarla la desvanece.
    // Bosque: fuegos fatuos (llamitas azules) que flotan en fila entre los árboles y, al tocarlos, se dispersan.

    function rdDrawLady(ctx, g, P, t) {
        if (!g || g.a <= 0.01) return;
        var x = Math.round(g.x), d = g.dir, r, j;
        var y = Math.round(g.y) - 2 + Math.round(Math.sin(t * 1.7 + g.ph) * 1.5);
        var A = g.a * (OPT.noFlash ? 1 : 0.88 + 0.12 * Math.sin(t * 6.5 + g.ph));
        var gown = "#e6eeff", shade = "#a8b6d8", hair = "#c8d0e8";
        ctx.globalAlpha = 0.1 * A;
        disc(ctx, x, y - 9, 11, "#c4d4ff");
        ctx.globalAlpha = 0.68 * A;
        for (r = 0; r < 13; r++) {
            var hw = r < 4 ? 2 : Math.min(4, 2 + Math.floor((r - 3) / 3));
            var sway = Math.round(Math.sin(t * 2.2 + r * 0.5 + g.ph) * (r / 13) * 1.4) - d * Math.round(r / 6);
            rect(ctx, x - hw + sway, y - 13 + r, hw * 2 + 1, 1, r % 4 === 3 ? shade : gown);
        }
        for (j = 0; j < 3; j++) rect(ctx, x - 3 + j * 3 - d * 2, y, 1, 1 + ((Math.floor(t * 4) + j) % 2), gown);
        // Cabeza con cabello suelto y diadema; vela encendida en la mano.
        ctx.globalAlpha = 0.8 * A;
        rect(ctx, x - 1, y - 17, 3, 3, "#f4f2fa");
        rect(ctx, x - 2, y - 18, 5, 1, hair);
        rect(ctx, x - d * 2, y - 17, 1, 5, hair);
        rect(ctx, x - 1, y - 19, 3, 1, "#ffe8a0");
        rect(ctx, x + (d > 0 ? 1 : -1), y - 16, 1, 1, "#3a4260");
        var hx = x + d * 3;
        rect(ctx, hx, y - 11, 1, 3, "#f4f2fa");
        rect(ctx, hx, y - 13, 1, 2, "#fff4dc");
        var fl = OPT.noFlash ? 0 : Math.floor(t * 8) % 2;
        ctx.globalAlpha = A;
        rect(ctx, hx, y - 15 - fl, 1, 2, "#ffd060");
        ctx.globalAlpha = 0.25 * A;
        disc(ctx, hx, y - 14, 4, "#ffcc66");
        if (g.state === "poof") {
            var k = 1 - clamp(g.pt / 1.2, 0, 1), pr = Math.round(3 + k * 12);
            ctx.globalAlpha = (1 - k) * 0.7;
            for (j = 0; j < 10; j++) {
                var an = j * 0.63 + k * 2;
                rect(ctx, x + Math.round(Math.cos(an) * pr), y - 8 + Math.round(Math.sin(an) * pr * 0.6), 1, 1, gown);
            }
        }
        ctx.globalAlpha = 1;
    }

    function rdStepLady(w, dt, hour, P) {
        var R = Math.random, g = w.rdLady, C = w.castle, i;
        w.rdLadyT -= dt;
        if (!g && P.night > 0.65 && w.rdLadyT <= 0) {
            w.rdLadyT = 60 + R() * 90;
            if (R() < 0.7) {
                g = w.rdLady = {
                    x: C.wallX + 8 + R() * (C.wallW - 16), y: C.wallTop, dir: R() < 0.5 ? 1 : -1,
                    a: 0, state: "float", life: 20 + R() * 14, pt: 0, ph: R() * 6
                };
            }
        }
        if (!g) return;
        if (g.state === "float") {
            g.a = Math.min(1, g.a + dt * 0.5);
            g.life -= dt;
            g.x += g.dir * 3.2 * dt;
            if (g.x < C.wallX + 6 || g.x > C.wallX + C.wallW - 6) g.dir = -g.dir;
            if (g.life <= 0 || P.night < 0.45) g.state = "fade";
        } else if (g.state === "fade") {
            g.a -= dt * 0.5;
        } else {
            g.pt -= dt;
            g.a = Math.max(0, g.pt / 1.2);
        }
        if (g.a <= 0 && g.state !== "float") { w.rdLady = null; return; }
        if (g.a < 0.5 || g.state === "poof") return;
        for (i = 0; i < w.wallGuards.length; i++) {
            var gd = w.wallGuards[i];
            if (Math.abs(gd.y - g.y) < 6 && Math.abs(gd.x - g.x) < 14 && !(gd.wave > 0)) {
                gd.wave = 1.6;
                gd.dir = gd.x < g.x ? -1 : 1;
            }
        }
    }

    function rdMakeWisps(w) {
        var R = Math.random;
        w.rdWisps = [];
        var n = Math.max(4, Math.round(w.W / 110)), cx = w.W * (0.15 + R() * 0.7);
        for (var i = 0; i < n; i++) {
            w.rdWisps.push({ x: cx - i * 8, y: w.yW - 4, vx: 0, vy: 0, ph: R() * 6, a: 0, hide: 0 });
        }
        w.rdWispLead = { x: cx, y: w.yW - 6, tx: cx, ty: w.yW - 6, tm: 0 };
    }

    function rdStepWisps(w, dt, P) {
        if (!w.rdWisps) return;
        var R = Math.random, L = w.rdWispLead, i, on = P.night > 0.55 && w.rain < 0.6;
        L.tm -= dt;
        if (L.tm <= 0) {
            L.tx = clamp(L.x + (R() - 0.5) * w.W * 0.35, 12, w.W - 12);
            L.ty = Math.round(w.yW - 30 + R() * (w.yS - w.yW + 24));
            L.tm = 4 + R() * 5;
        }
        L.x += clamp(L.tx - L.x, -9 * dt, 9 * dt);
        L.y += clamp(L.ty - L.y, -5 * dt, 5 * dt);
        for (i = 0; i < w.rdWisps.length; i++) {
            var s = w.rdWisps[i];
            s.ph += dt;
            s.a += clamp((on && s.hide <= 0 ? 1 : 0) - s.a, -dt * 0.7, dt * 0.7);
            if (s.hide > 0) {
                s.hide -= dt;
                s.x += s.vx * dt; s.y += s.vy * dt;
                s.vx *= Math.pow(0.3, dt); s.vy *= Math.pow(0.3, dt);
                continue;
            }
            // Cada llamita va detrás de la anterior, como una procesión.
            var tx = i === 0 ? L.x : w.rdWisps[i - 1].x - (L.tx > L.x ? 11 : -11);
            var ty = i === 0 ? L.y : w.rdWisps[i - 1].y + Math.sin(s.ph * 1.3) * 1.5;
            s.x += (tx - s.x) * Math.min(1, dt * 1.6);
            s.y += (ty - s.y) * Math.min(1, dt * 1.6);
        }
    }

    function rdDrawWisps(ctx, w, P, t) {
        if (!w.rdWisps) return;
        for (var i = 0; i < w.rdWisps.length; i++) {
            var s = w.rdWisps[i];
            if (s.a <= 0.02) continue;
            var x = Math.round(s.x), y = Math.round(s.y + Math.sin(t * 2.2 + s.ph) * 1.5);
            var fl = OPT.noFlash ? 1 : 0.75 + 0.25 * Math.sin(t * 9 + s.ph * 3);
            var tip = Math.floor(t * 6 + i) % 2;
            ctx.globalAlpha = 0.18 * s.a * fl;
            disc(ctx, x, y - 1, 7, "#6ad8ff");
            ctx.globalAlpha = 0.6 * s.a * fl;
            rect(ctx, x - 2, y - 1, 5, 3, "#4cc4ff");
            rect(ctx, x - 1, y - 3, 3, 2, "#6ad8ff");
            rect(ctx, x - (tip ? 1 : 0), y - 5, 1, 2, "#8ae4ff");
            rect(ctx, x + (tip ? 0 : 1), y - 6, 1, 1, "#8ae4ff");
            ctx.globalAlpha = 0.95 * s.a;
            rect(ctx, x, y - 2, 1, 3, "#e6fbff");
            rect(ctx, x - 1, y, 3, 1, "#c4f0ff");
            // Reflejo tenue en el suelo húmedo.
            ctx.globalAlpha = 0.12 * s.a;
            rect(ctx, x - 1, w.yS + 1, 3, 1, "#6ad8ff");
        }
        ctx.globalAlpha = 1;
    }

    (function () {
        var S = SCENES.castillo_dragon;
        var c0 = S.create, s0 = S.step, l0 = S.life, p0 = S.poke;
        S.create = function (W, H, seed, opts) {
            var w = c0(W, H, seed, opts);
            w.rdLady = null;
            w.rdLadyT = 10 + Math.random() * 15;
            return w;
        };
        S.step = function (w, dt, hour, P) { s0(w, dt, hour, P); rdStepLady(w, dt, hour, P); };
        S.life = function (ctx, w, P, t) { l0(ctx, w, P, t); rdDrawLady(ctx, w.rdLady, P, t); };
        S.poke = function (w, x, y) {
            var g = w.rdLady;
            if (g && g.state === "float" && g.a > 0.3 && Math.abs(x - g.x) < 8 && y > g.y - 22 && y < g.y + 2) {
                g.state = "poof"; g.pt = 1.2;
                return "lady";
            }
            return p0(w, x, y);
        };

        var B = SCENES.bosque_encantado;
        var bc = B.create, bs = B.step, bl = B.life, bp = B.poke;
        B.create = function (W, H, seed, opts) { var w = bc(W, H, seed, opts); rdMakeWisps(w); return w; };
        B.step = function (w, dt, hour, P) { bs(w, dt, hour, P); rdStepWisps(w, dt, P); };
        B.life = function (ctx, w, P, t) { bl(ctx, w, P, t); rdDrawWisps(ctx, w, P, t); };
        B.poke = function (w, x, y) {
            if (w.rdWisps) for (var i = 0; i < w.rdWisps.length; i++) {
                var s = w.rdWisps[i];
                if (s.a > 0.4 && Math.abs(x - s.x) < 7 && Math.abs(y - s.y) < 7) {
                    for (var j = 0; j < w.rdWisps.length; j++) {
                        var o = w.rdWisps[j], an = Math.random() * 6.28;
                        o.vx = Math.cos(an) * 40; o.vy = Math.sin(an) * 22; o.hide = 2.5 + Math.random() * 2;
                    }
                    w.rdWispLead.x = w.rdWispLead.tx = clamp(x + (Math.random() - 0.5) * w.W * 0.6, 12, w.W - 12);
                    return "wisps";
                }
            }
            return bp(w, x, y);
        };
    })();
})();
