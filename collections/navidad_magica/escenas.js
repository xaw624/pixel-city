// Navidad Mágica: tres escenarios navideños generados por código (motor pixel-city).
// Se carga en el WebView DESPUÉS de scene.js: rng, ri, pick, css, lit, mix, rect, disc, ell, makeRidge,
// drawPine, drawPerson, newPerson, drawSmoke, drawDeer, palette, occupancy... son globales.
//
//   plaza_navidad   Posada en la Plaza: árbol gigante, portales coloniales, puestos, catedral en el
//                   cerro, piñatas y la procesión de la posada con velas y luces de bengala.
//   cabana_nevada   Cabaña en el Bosque: cabaña de troncos con humo, muñeco de nieve, trineo con
//                   regalos, venados, conejos y cardenales entre los pinos.
//   tren_navideno   Tren Navideño: tren de vapor con foquitos que cruza un viaducto de piedra sobre un
//                   pueblo nevado.
//
// Probar: preview.html?pack=navidad_magica&scene=plaza_navidad&hour=21&sim=30&live=1
// Todo vive en una IIFE; lo único que se publica son las entradas de SCENES, los dibujos de CRITTERS
// con prefijo "nv_" y dos ajustes chicos a tablas comunes (trineo de FLYERS y AURORA).
(function () {
    "use strict";

    var NAV = { plaza_navidad: 1, cabana_nevada: 1, tren_navideno: 1 };
    var SNOW = [240, 244, 252], SNOWS = [206, 214, 236];
    var BULB_COLS = [[255, 74, 74], [255, 208, 64], [64, 208, 96], [74, 138, 255], [255, 112, 208]];
    var WARM = [255, 214, 120];

    // El trineo de Santa (reloj volador) también sale aquí, todo el año: son escenas navideñas.
    var sleighOk = FLYERS.sleigh.ok;
    FLYERS.sleigh.ok = function (w, h) { return NAV[w.scene] ? true : sleighOk(w, h); };
    // Aurora algunas noches frías en el bosque y el valle del tren.
    AURORA.cabana_nevada = 1;
    AURORA.tren_navideno = 1;

    // ---------- utilidades ----------

    function L(c, P) { return css(lit(c, P)); }
    function glow(ctx, x, y, r, col, a) { ctx.globalAlpha = a; disc(ctx, x, y, r, col); ctx.globalAlpha = 1; }
    function night(P) { return P.night > 0.35; }

    // Mundo vacío con las listas que el motor común espera aunque la escena no las use.
    function baseWorld(W, H, opts, scene) {
        var w = { W: W, H: H, opts: opts || {}, scene: scene, noGulls: true, noBoats: true, noWater: true };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        return w;
    }

    // Foquitos: el patrón cambia solo cada 12 s; un toque (w.lightMode) salta al siguiente y
    // w.burst los pone todos blancos un momento. Con OPT.noFlash quedan fijos.
    function bulbOn(w, i, t) {
        if (OPT.noFlash) return true;
        var mode = (Math.floor(t / 12) + (w.lightMode || 0)) % 4, s = Math.floor(t * 4);
        if (mode === 0) return (i + s) % 3 !== 0;
        if (mode === 1) return hash2(i, s) < 0.7;
        if (mode === 2) return (Math.floor(s / 2) + i) % 2 === 0;
        return true;
    }
    function bulbCol(w, c, t) {
        var mode = (Math.floor(t / 12) + (w.lightMode || 0)) % 4;
        if (w.burst > 0) return [255, 250, 220];
        return BULB_COLS[(mode === 3 && !OPT.noFlash ? c + Math.floor(t * 2) : c) % BULB_COLS.length];
    }
    function drawBulb(ctx, x, y, col, on, P) {
        if (P.night <= 0.3) { rect(ctx, x, y, 1, 1, css(mix(lit(col, P), [80, 80, 90], 0.25))); return; }
        if (!on) { rect(ctx, x, y, 1, 1, css(mul(col, 0.35))); return; }
        ctx.globalAlpha = 0.28;
        rect(ctx, x - 1, y - 1, 3, 3, css(col));
        ctx.globalAlpha = 1;
        rect(ctx, x, y, 1, 1, css(mix(col, [255, 255, 255], 0.35)));
    }
    function bulbList(ctx, w, list, P, t, off) {
        for (var i = 0; i < list.length; i++) {
            var b = list[i];
            drawBulb(ctx, b.x, b.y, bulbCol(w, b.c, t), bulbOn(w, i + off, t), P);
        }
    }
    // Foquitos cada `gap` pixeles en una cuerda colgante de (x0, y0) a (x1, y1).
    function cordBulbs(out, x0, y0, x1, y1, sag, gap, c0) {
        var len = Math.abs(x1 - x0), n = Math.max(1, Math.round(len / gap));
        for (var k = 1; k < n; k++) {
            var u = k / n;
            out.push({ x: Math.round(x0 + (x1 - x0) * u), y: Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag), c: (c0 + k) % BULB_COLS.length });
        }
    }
    function drawCord(ctx, x0, y0, x1, y1, sag, col) {
        ctx.fillStyle = col;
        var a = Math.min(x0, x1), b = Math.max(x0, x1);
        for (var x = a; x <= b; x++) {
            var u = (x - x0) / ((x1 - x0) || 1);
            ctx.fillRect(x, Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag), 1, 1);
        }
    }

    // Letras de 3×5 para los letreros de los puestos (Ñ lleva su tilde encima).
    var FONT = {
        A: "010101111101101", B: "110101110101110", C: "011100100100011", E: "111100110100111", H: "101101111101101",
        L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
        S: "011100010001110", T: "111010010010010", U: "101101101101111", R: "110101110101101", I: "111010010010111"
    };
    function textW(s) { return s.length * 4 - 1; }
    function drawText(ctx, x, y, s, col) {
        ctx.fillStyle = col;
        for (var i = 0; i < s.length; i++) {
            var ch = s[i], g = FONT[ch === "Ñ" ? "N" : ch];
            if (!g) continue;
            for (var k = 0; k < 15; k++) if (g[k] === "1") ctx.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1);
            if (ch === "Ñ") ctx.fillRect(x + i * 4, y - 2, 3, 1);
        }
    }

    // Persona con los ajustes de invierno: bufanda y gorro casi siempre, sin paraguas si nieva
    // y sin bicicleta en escenas cubiertas de nieve.
    function winterize(w, p, R) {
        if (!p.scarf && R() < 0.7) p.scarf = rgb(pick(R, SCARVES));
        if (p.umbrella && (w.snow || w.alwaysSnow) && R() < 0.8) p.umbrella = null;
        if (p.bike && w.alwaysSnow) { p.bike = false; p.speed = 6 + R() * 4; }
    }

    // Vapor o humo: bocanadas que suben desde (x, y). k = intensidad, rise = altura que alcanzan.
    function drawPuffs(ctx, P, x, y, t, k, rise, seed) {
        var col = css(mix(lit([236, 236, 240], P), [255, 255, 255], 0.2));
        for (var i = 0; i < 5; i++) {
            var age = (t * 0.35 + i / 5 + seed * 0.37) % 1;
            ctx.globalAlpha = 0.45 * (1 - age) * k;
            disc(ctx, x + Math.sin(t * 1.3 + i * 2 + seed) * age * 3, y - age * rise, 1 + age * 2.2, col);
        }
        ctx.globalAlpha = 1;
    }

    // Nubecitas de vapor sueltas (las de un toque o del silbato del tren): {x, y, vx, vy, r, life, max}.
    function stepClouds(list, dt) {
        for (var i = list.length - 1; i >= 0; i--) {
            var c = list[i];
            c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= Math.pow(0.6, dt); c.life -= dt; c.r += dt * (c.grow || 2);
            if (c.life <= 0) list.splice(i, 1);
        }
    }
    function drawCloudPuffs(ctx, list, P) {
        var col = css(mix(lit([240, 240, 244], P), [255, 255, 255], 0.25)), sh = css(mix(lit([200, 204, 214], P), [255, 255, 255], 0.1));
        for (var i = 0; i < list.length; i++) {
            var c = list[i], a = clamp(c.life / c.max, 0, 1);
            ctx.globalAlpha = 0.75 * a;
            disc(ctx, c.x, c.y + 1, c.r, sh);
            disc(ctx, c.x - 0.5, c.y, c.r - 0.6, col);
        }
        ctx.globalAlpha = 1;
    }

    // Trineo nocturno sin cartel que cruza el cielo con estela de chispas (lo dibuja drawVillageLife).
    function stepSleighNight(w, dt, P) {
        var T = w.timers, R = Math.random;
        if (w.sleigh) {
            w.sleigh.x += w.sleigh.dir * 28 * dt;
            w.sleigh.t += dt;
            if (w.sleigh.x < -80 || w.sleigh.x > w.W + 80) w.sleigh = null;
        } else {
            T.sleigh -= dt;
            if (T.sleigh <= 0) {
                T.sleigh = 200 + R() * 300;
                if (P.night > 0.8 && P.rain < 0.4 && R() < 0.7) {
                    var d = R() < 0.5 ? 1 : -1;
                    w.sleigh = { x: d > 0 ? -70 : w.W + 70, y: 12 + R() * w.base * 0.25, dir: d, t: 0 };
                }
            }
        }
    }

    // Silueta contra el cielo: lo más alto de cada columna.
    function skyMin(w, x, y) { if (x >= 0 && x < w.W && y < w.sky[x]) w.sky[x] = y; }

    // Gente que no camina por los carriles (vendedores, niños, peregrinos): critters con dibujo propio.
    function drawWalker(ctx, c, P, t) {
        drawPerson(ctx, c, P);
        var X = Math.round(c.x) - 2, Y = Math.round(c.y) - (c.kid ? 9 : 13) + 1, d = c.dir;
        var hx = d > 0 ? X + 5 : X - 1, hy = Y + (c.kid ? 4 : 6);
        if (c.candle) {
            // Vela con su cucurucho de papel; la flama tiembla.
            rect(ctx, hx, hy - 1, 1, 3, css(lit([244, 240, 226], P)));
            rect(ctx, hx - 1, hy + 1, 3, 1, css(lit([230, 220, 180], P)));
            var f = hash2(c.seed, Math.floor(t * 6));
            if (P.night > 0.3) glow(ctx, hx, hy - 3, 3, "#ffb040", 0.22 * P.night);
            rect(ctx, hx, hy - 2 - (f < 0.3 ? 1 : 0), 1, 1, f < 0.6 ? "#ffd060" : "#ffa030");
        }
        if (c.sparkler) {
            // Luz de bengala en alto: varilla gris y chispas que saltan alrededor de la punta.
            var sx = d > 0 ? X + 5 : X - 1, sy = Y - 1;
            rect(ctx, sx, sy, 1, 4, css(lit([120, 120, 130], P)));
            var n = OPT.noFlash ? 4 : 9;
            for (var k = 0; k < n; k++) {
                var a = hash2(c.seed + k, Math.floor(t * 12)) * 6.28, r = OPT.noFlash ? 1.5 : 1 + hash2(k, Math.floor(t * 12) + c.seed) * 4;
                rect(ctx, Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r), 1, 1, k % 3 ? "#fff4c0" : "#ffd060");
            }
            if (P.night > 0.3) glow(ctx, sx, sy, 4, "#fff0b0", 0.25);
        }
        if (c.staff) {
            // Bastón de pastor (José).
            var stc = css(lit([150, 110, 70], P)), bx = d > 0 ? X + 5 : X - 1;
            rect(ctx, bx, Y - 3, 1, 15, stc);
            rect(ctx, d > 0 ? bx - 1 : bx + 1, Y - 4, 1, 1, stc);
            rect(ctx, d > 0 ? bx - 2 : bx + 2, Y - 3, 1, 1, stc);
        }
        if (c.lantern) {
            // Farol de papel en una vara, delante de la procesión.
            var lx = d > 0 ? X + 6 : X - 2, ly = Y - 8;
            rect(ctx, lx, ly + 3, 1, 9, css(lit([110, 80, 54], P)));
            rect(ctx, lx - 2, ly - 1, 5, 4, P.night > 0.3 ? "#ffcf60" : L(c.lantern, P));
            rect(ctx, lx - 1, ly - 2, 3, 6, P.night > 0.3 ? "#ffe090" : L(c.lantern, P));
            rect(ctx, lx - 2, ly - 1, 5, 1, L(c.lantern, P));
            rect(ctx, lx - 2, ly + 2, 5, 1, L(c.lantern, P));
            if (P.night > 0.3) glow(ctx, lx, ly + 1, 5, "#ffc060", 0.22);
        }
        if (c.stick !== undefined) {
            // Palo de la piñata: gira alrededor de la mano.
            var a2 = c.stick, px = Math.round(c.x) + d, py = Y + 3, sc = css(lit([170, 120, 70], P));
            for (var s = 1; s <= 7; s++) rect(ctx, Math.round(px + Math.cos(a2) * s * d), Math.round(py - Math.sin(a2) * s), 1, 1, s > 5 ? css(lit([220, 60, 60], P)) : sc);
            if (c.blind) rect(ctx, X + 1, Y + 1, 3, 1, css(lit([200, 40, 50], P)));
        }
    }
    CRITTERS.nv_walker = drawWalker;

    // Burro con María (manto azul) para la procesión.
    var BURRO = ["..........aa", "..........aa.", "t........hhhh", ".bbbbbbbbhhkn", ".bbbbbbbbb...", "..bbbbbbb....", "..l.l..l.l...", "..l.l..l.l...", "..d.d..d.d..."];
    var BURRO2 = { 6: "...l.l.l.l...", 7: "..l...l...l..", 8: "..d...d...d.." };
    function drawBurro(ctx, c, P, t) {
        var x = Math.round(c.x) - 6, y = Math.round(c.y) - 8, flip = c.dir < 0, walk = Math.floor(c.dist / 3) % 2;
        var pal = { a: [130, 120, 116], h: [130, 122, 118], b: [138, 130, 126], k: [30, 26, 28], n: [70, 66, 64], t: [90, 84, 82], l: [110, 102, 100], d: [50, 44, 44] };
        for (var r = 0; r < BURRO.length; r++) {
            var row = walk && BURRO2[r] ? BURRO2[r] : BURRO[r];
            for (var k = 0; k < row.length; k++) {
                var ch = row[flip ? row.length - 1 - k : k];
                if (ch !== ".") rect(ctx, x + k + (flip ? 13 - row.length : 0), y + r, 1, 1, L(pal[ch], P));
            }
        }
        // María sentada de lado, con manto azul y la cara asomando.
        var mx = flip ? x + 5 : x + 4, blue = L([70, 110, 190], P);
        rect(ctx, mx, y - 6, 4, 7, blue);
        rect(ctx, mx + 1, y - 8, 3, 2, blue);
        rect(ctx, flip ? mx + 1 : mx + 2, y - 7, 2, 2, L([230, 190, 160], P));
        rect(ctx, mx, y, 5, 1, L([210, 200, 190], P));
        rect(ctx, flip ? mx - 1 : mx + 4, y - 2, 1, 2, L([230, 190, 160], P));
    }
    CRITTERS.nv_burro = drawBurro;

    // ======================================================================
    // ---------- escena: posada en la plaza ----------
    // Plaza colonial de noche de posada: portales con arcos y balcones adornados, catedral iluminada en
    // el cerro con casitas, árbol gigante con esferas y foquitos (con cordones de luces hasta los
    // portales), puestos de ponche, buñuelos, tamales y atole, globero, piñata con niños, palomas y,
    // de noche, la procesión de la posada con velas, faroles y luces de bengala, y cohetes.
    // ======================================================================

    var COLONIAL = ["#d8a24a", "#c8603c", "#d87890", "#4a74b0", "#e6c45a", "#ece0c8", "#8e5478", "#5c9a7c", "#e08a4a"];
    var STALLS = [
        { name: "PONCHE", roof: [216, 60, 110], cloth: [240, 200, 60], good: "olla" },
        { name: "BUÑUELOS", roof: [40, 150, 120], cloth: [220, 80, 60], good: "bunuelo" },
        { name: "TAMALES", roof: [240, 140, 40], cloth: [70, 110, 190], good: "vapor" },
        { name: "ATOLE", roof: [130, 70, 170], cloth: [240, 220, 190], good: "jarro" }
    ];
    var PINATA_COLS = [[[236, 60, 140], [250, 200, 50]], [[60, 170, 220], [250, 120, 40]], [[250, 200, 40], [220, 50, 60]], [[130, 200, 70], [236, 80, 170]]];

    function treeHW(T, r) { return Math.floor((r % T.ts) * 0.85 + r * 0.2) + 1; }

    function createPlaza(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y, k;
        var w = baseWorld(W, H, opts, "plaza_navidad");
        w.yS = Math.round(H * 0.6);            // pie de los portales
        w.yW = w.yS; w.base = w.yS; w.axis = w.yS;
        w.yP = w.yS + 4;                       // fin de la banqueta de los portales
        w.ground = w.yP;
        w.crowd = 22;

        // Cerro con la catedral y casitas, y una loma más baja delante.
        w.hills = [
            makeRidge(R, W, w.yS, H * 0.3, H * 0.2, Math.round(W / 160) + 2, 0.32, 1.4),
            makeRidge(R, W, w.yS, H * 0.17, H * 0.1, Math.round(W / 110) + 2, 0.22, 1)
        ];
        var hill = w.hills[0];
        var cx = Math.round(W * (R() < 0.5 ? 0.18 + R() * 0.1 : 0.72 + R() * 0.1));
        // Explanada plana en la cima para la catedral.
        var top = 1e9;
        for (x = cx - 24; x <= cx + 24; x++) if (x >= 0 && x < W) top = Math.min(top, hill[x]);
        top = Math.max(top, Math.round(H * 0.22));
        // Las laderas bajan suave desde la explanada hasta juntarse con el cerro (sin escalón al aire).
        for (x = cx - 110; x <= cx + 110; x++) if (x >= 0 && x < W) {
            var dd = Math.abs(x - cx) - 24;
            hill[x] = dd <= 0 ? top : Math.min(hill[x], Math.round(top + 2 + Math.pow(dd, 1.25) * 0.45));
        }
        w.cath = { x: cx, y: top };
        w.casitas = [];
        for (i = 0; i < Math.round(W / 9); i++) {
            x = ri(R, 0, W - 1);
            if (Math.abs(x - cx) < 26) continue;
            var hy = hill[x] + ri(R, 3, Math.max(4, Math.round((w.yS - hill[x]) * 0.8)));
            w.casitas.push({ x: x, y: hy, w: ri(R, 4, 7), h: ri(R, 3, 5), col: rgb(pick(R, COLONIAL)), lit: R() < 0.7, seed: ri(R, 0, 999) });
        }
        w.casitas.sort(function (a, b) { return a.y - b.y; });

        // Portales: fila de edificios de dos pisos con arcos abajo y balcones arriba.
        w.portals = [];
        w.pbulbs = [];
        for (x = ri(R, -14, 0); x < W + 4; ) {
            var bw = ri(R, 30, 54), gh = 16, uh = ri(R, 14, 19);
            var b = { x: x, w: bw, gh: gh, uh: uh, col: rgb(pick(R, COLONIAL)), roof: R() < 0.6 ? "pretil" : "teja", seed: ri(R, 0, 9999),
                faroles: R() < 0.6, flag: R() < 0.2 };
            b.n = Math.max(1, Math.floor((bw - 2) / 9));
            b.pad = Math.floor((bw - b.n * 9 + 2) / 2);
            w.portals.push(b);
            // Guirnalda de heno con foquitos bajo la cornisa del segundo piso.
            var gy = w.yS - gh - uh + 3;
            for (k = 0; k < b.n; k++) {
                var ax = x + b.pad + k * 9;
                cordBulbs(w.pbulbs, ax - 1, gy, ax + 9, gy, 2, 3, k);
            }
            x += bw;
        }

        // Árbol de Navidad gigante: el motivo principal.
        var T = { x: Math.round(W * 0.5 + (R() - 0.5) * W * 0.08), y: w.yS + 12 };
        T.h = Math.round(Math.min(H * 0.44, T.y - H * 0.14));
        T.trunk = Math.max(3, Math.round(T.h * 0.06));
        T.fol = T.h - T.trunk;
        T.ts = Math.max(6, Math.round(T.fol / 6));
        T.top = T.y - T.h;
        T.hw = treeHW(T, T.fol - 1);
        T.balls = []; T.bulbs = []; T.canes = []; T.garland = [];
        for (i = 0; i < Math.round(T.h * 1.1); i++) {
            var r = 5 + Math.floor(R() * (T.fol - 7)), hw = treeHW(T, r);
            var o = { x: Math.round(T.x + (R() * 2 - 1) * (hw - 2)), y: T.top + r, c: i % BULB_COLS.length };
            if (i % 4 === 0) T.balls.push({ x: o.x, y: o.y, c: pick(R, [[220, 40, 50], [240, 190, 50], [60, 110, 210], [230, 230, 240], [200, 60, 170]]), big: R() < 0.4 });
            else if (i % 11 === 1) T.canes.push(o);
            else T.bulbs.push(o);
        }
        for (k = 1; k < 6; k++) {
            var r0 = k * T.ts - Math.round(T.ts * 0.3), r1 = r0 + Math.round(T.ts * 0.7);
            if (r1 >= T.fol) break;
            var hw0 = treeHW(T, r0) - 1, hw1 = treeHW(T, r1) - 1;
            for (x = -hw0; x <= hw1; x += 1) {
                var u = (x + hw0) / (hw0 + hw1);
                T.garland.push({ x: T.x + x, y: T.top + Math.round(r0 + (r1 - r0) * u + Math.sin(u * Math.PI) * 2) });
            }
        }
        T.gifts = [];
        for (x = T.x - Math.round(T.hw * 0.9); x < T.x + T.hw * 0.9; x += ri(R, 5, 8)) {
            if (Math.abs(x - T.x) < 4) continue;
            T.gifts.push({ x: x, w: ri(R, 4, 7), h: ri(R, 3, 6), col: rgb(pick(R, ["#d83a3a", "#3a8a4a", "#e8c040", "#3a6ad0", "#e8e8f0", "#c050a0"])), rib: rgb(pick(R, ["#f0d060", "#f4f4f4", "#d83a3a"])) });
        }
        w.tree = T;
        w.hero = T.x;

        // Cordones de luces del árbol a los portales.
        w.cords = [];
        w.cbulbs = [];
        var ptop = function (xx) {
            for (var q = 0; q < w.portals.length; q++) { var p = w.portals[q]; if (xx >= p.x && xx < p.x + p.w) return w.yS - p.gh - p.uh; }
            return w.yS - 34;
        };
        for (var side = -1; side <= 1; side += 2) {
            for (k = 0; k < 4; k++) {
                var rA = Math.round(T.ts * (0.8 + k * 0.6)), ax0 = T.x + side * (treeHW(T, rA) - 1), ay0 = T.top + rA;
                var bx = Math.round(T.x + side * (T.hw + 14 + k * Math.max(18, W * 0.12)));
                if (bx < 2 || bx > W - 3) continue;
                var by = ptop(bx) + 2, sag = 5 + k * 2;
                w.cords.push([ax0, ay0, bx, by, sag]);
                cordBulbs(w.cbulbs, ax0, ay0, bx, by, sag, 4, k);
            }
        }

        // Puestos del mercado a los lados del árbol.
        w.stalls = [];
        var slots = [], sw = 32;
        for (x = 6; x + sw < W - 4; x += sw + ri(R, 10, 30)) if (Math.abs(x + sw / 2 - T.x) > T.hw + sw / 2 + 4) slots.push(x);
        var nst = Math.min(slots.length, Math.max(2, Math.round(W / 130)));
        for (i = 0; i < nst; i++) {
            var si = Math.floor(R() * slots.length), sx = slots.splice(si, 1)[0];
            w.stalls.push({ x: sx, y: w.yS + 10, w: sw, kind: STALLS[i % STALLS.length], seed: ri(R, 0, 999), vendor: null });
        }
        w.stalls.sort(function (a, b) { return a.x - b.x; });

        // Faroles de la banqueta.
        for (x = ri(R, 10, 30); x < W - 6; x += ri(R, 60, 90)) {
            var ok = Math.abs(x - T.x) > T.hw + 6;
            for (i = 0; i < w.stalls.length; i++) if (x > w.stalls[i].x - 3 && x < w.stalls[i].x + w.stalls[i].w + 3) ok = false;
            if (ok) w.lamps.push(x);
        }
        // Macetas de nochebuena alrededor del árbol.
        w.pots = [];
        for (k = -2; k <= 2; k++) if (k) w.pots.push({ x: T.x + Math.sign(k) * (Math.round(T.hw * 0.55) + Math.abs(k) * 9), y: T.y + 3 - Math.abs(k) });

        // Carriles de la plaza (todo lo fijo queda detrás de ellos).
        w.lanes = [];
        for (y = T.y + 7; y < H - 3; y += 6) w.lanes.push(y);
        w.tiles = [];
        for (i = 0; i < Math.round(W * (H - w.yP) / 220); i++) w.tiles.push({ x: ri(R, 0, W - 1), y: ri(R, w.yP + 2, H - 1), l: ri(R, 2, 5) });

        // Piñata colgada de una cuerda entre dos postes, a un lado del árbol.
        var pside = R() < 0.5 ? -1 : 1, px0 = T.x + pside * (T.hw + 24);
        if (px0 < 20 || px0 > W - 20) { pside = -pside; px0 = T.x + pside * (T.hw + 24); }
        px0 = clamp(px0, 18, W - 18);
        w.pinata = { x: Math.round(px0), y: Math.min(H - 4, w.lanes[Math.min(2, w.lanes.length - 1)] + 2), state: "hang", hits: 0, col: 0, sw: 0, vs: 0, tm: 20, bob: 0 };
        w.candies = [];
        w.bits = [];
        w.puffs = [];
        w.bells = 0;

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.hills[0][x], w.hills[1][x]));
        for (x = -14; x <= 14; x++) skyMin(w, cx + x, top - (Math.abs(x) <= 12 ? (Math.abs(x) >= 7 ? 28 : 18) : 0));
        for (i = 0; i < w.portals.length; i++) {
            var pb = w.portals[i];
            for (x = pb.x; x < pb.x + pb.w; x++) skyMin(w, x, w.yS - pb.gh - pb.uh - 3);
        }
        for (k = 0; k < T.fol; k++) { var hh = treeHW(T, k); for (x = -hh; x <= hh; x++) skyMin(w, T.x + x, T.top + k); }
        for (x = -3; x <= 3; x++) skyMin(w, T.x + x, T.top - 6);

        genSky(w, R);
        initLife(w, R);
        w.rainChance = 0.15;
        w.critters = [];
        w.sleigh = null;
        w.timers.sleigh = 90;
        w.timers.posada = 0;
        w.timers.cohete = 60;
        w.timers.globero = 0;
        w.lightMode = 0;
        w.burst = 0;
        for (i = 0; i < 6; i++) w.pigeons.push(newPigeon(w, false, ri(R, 10, W - 10)));
        // La piñata (con sus postes) se ordena por profundidad con la gente.
        w.critters.push({ kind: "nv_pinata", x: w.pinata.x, y: w.pinata.y, prop: true, w: w });
        return w;
    }

    // Catedral en el cerro: dos torres con cúpulas, cúpula central y fachada; de noche, iluminada.
    function drawCathedral(ctx, w, P) {
        var c = w.cath, x = c.x, y = c.y, nk = P.night, haze = P.haze;
        var stone = mix(lit([214, 184, 156], P), haze, 0.3);
        if (nk > 0.3) stone = mix(stone, [236, 170, 110], 0.55 * nk);
        var S = css(stone), D = css(mul(stone, 0.8)), DD = css(mul(stone, 0.6));
        var dome = css(mix(mix(lit([90, 140, 150], P), haze, 0.3), [200, 150, 110], 0.3 * nk));
        var hole = css(nk > 0.3 ? [120, 70, 50] : mul(stone, 0.45)), gold = css(mix(lit([230, 190, 90], P), haze, 0.2));
        var i, r;
        // Cúpula central detrás de la fachada.
        for (r = 0; r < 7; r++) { var hw = Math.round(Math.sqrt(49 - (6 - r) * (6 - r)) * 0.9); rect(ctx, x - hw, y - 24 + r, hw * 2 + 1, 1, r < 2 ? css(mul(stone, 0.9)) : dome); }
        rect(ctx, x - 6, y - 18, 13, 3, D);
        rect(ctx, x - 1, y - 28, 3, 4, S); rect(ctx, x, y - 31, 1, 3, gold); rect(ctx, x - 1, y - 30, 3, 1, gold);
        // Nave y fachada.
        rect(ctx, x - 7, y - 16, 15, 16, S);
        rect(ctx, x - 7, y - 16, 15, 1, D);
        for (r = 0; r < 4; r++) rect(ctx, x - 3 + r, y - 20 + r, 7 - r * 2, 1, S);    // remate triangular
        rect(ctx, x - 2, y - 7, 5, 7, hole); rect(ctx, x - 1, y - 8, 3, 1, hole);       // portada
        disc(ctx, x, y - 12, 1.5, nk > 0.3 ? "#ffd27a" : css(mul(stone, 0.55)));        // rosetón
        // Torres a los lados con campanario y cupulín.
        for (var s = -1; s <= 1; s += 2) {
            var tx = x + s * 10 - 3;
            rect(ctx, tx, y - 22, 7, 22, S);
            rect(ctx, tx + (s > 0 ? 5 : 0), y - 22, 2, 22, D);
            rect(ctx, tx - 1, y - 14, 9, 1, DD);
            rect(ctx, tx - 1, y - 22, 9, 1, DD);
            for (i = 0; i < 2; i++) rect(ctx, tx + 1 + i * 3, y - 20, 2, 4, hole);
            // Campana (se mece cuando suenan).
            var sw = w.bells > 0 ? Math.round(Math.sin(w.bells * 9 + s) * 1) : 0;
            rect(ctx, tx + 2 + sw, y - 19, 3, 2, gold);
            rect(ctx, tx + 1, y - 26, 5, 4, S);
            rect(ctx, tx + 2, y - 28, 3, 2, dome);
            rect(ctx, tx + 3, y - 31, 1, 3, gold); rect(ctx, tx + 2, y - 30, 3, 1, gold);
            rect(ctx, tx + 1, y - 10, 2, 3, hole); rect(ctx, tx + 4, y - 10, 2, 3, hole);
        }
        // Atrio: terraza de cantera asentada en el cerro, con muro de contención y escalinata al frente.
        rect(ctx, x - 24, y, 49, 1, D);
        rect(ctx, x - 24, y + 1, 49, 3, S);
        for (i = x - 23; i < x + 24; i += 4) rect(ctx, i + (i % 8 === 0 ? 2 : 0), y + 2, 1, 1, DD);
        rect(ctx, x - 24, y + 4, 49, 1, DD);
        for (r = 0; r < 6; r++) rect(ctx, x - 3 - (r >> 1), y + 4 + r, 7 + (r >> 1) * 2, 1, r % 2 ? D : S);
    }

    function drawPortal(ctx, w, b, P, hour) {
        var yS = w.yS, x = b.x, bw = b.w, gh = b.gh, uh = b.uh, top = yS - gh - uh, nk = night(P), i, k;
        var wall = lit(b.col, P), W0 = css(wall), WD = css(mul(wall, 0.84));
        var stone = lit([206, 186, 168], P), ST = css(stone), SD = css(mul(stone, 0.78)), SDD = css(mul(stone, 0.6));
        var iron = L([40, 36, 40], P), snowC = P.snowCover > 0.15 ? css(lit(SNOW, P)) : null;
        // Muros.
        rect(ctx, x, top, bw, uh, W0);
        rect(ctx, x + bw - 1, top, 1, uh, WD);
        // Remate: pretil con pináculos o alero de teja.
        if (b.roof === "pretil") {
            rect(ctx, x, top - 2, bw, 2, ST);
            rect(ctx, x, top, bw, 1, SD);
            for (k = x + 2; k < x + bw - 1; k += 6) { rect(ctx, k, top - 4, 1, 2, ST); rect(ctx, k, top - 5, 1, 1, SD); }
            if (snowC) { rect(ctx, x, top - 3, bw, 1, snowC); for (k = x + 2; k < x + bw - 1; k += 6) rect(ctx, k, top - 6, 1, 1, snowC); }
        } else {
            var teja = lit([176, 84, 56], P);
            rect(ctx, x - 1, top - 3, bw + 2, 3, css(teja));
            ctx.fillStyle = css(mul(teja, 0.7));
            for (k = x - 1; k < x + bw + 1; k += 2) ctx.fillRect(k, top - 1 - (k % 4 === 0 ? 1 : 0), 1, 1);
            rect(ctx, x - 1, top, bw + 2, 1, css(mul(teja, 0.55)));
            if (snowC) rect(ctx, x - 1, top - 4, bw + 2, 2, snowC);
        }
        if (b.flag) {
            // Asta con bandera en la azotea.
            rect(ctx, x + 3, top - 13, 1, 11, L([90, 90, 96], P));
            rect(ctx, x + 4, top - 13, 2, 4, L([30, 120, 70], P)); rect(ctx, x + 6, top - 13, 2, 4, L([240, 240, 240], P)); rect(ctx, x + 8, top - 13, 2, 4, L([200, 40, 50], P));
        }
        // Cornisa entre pisos.
        rect(ctx, x, yS - gh - 1, bw, 2, SD);
        rect(ctx, x, yS - gh, bw, 1, ST);
        // Piso de abajo: arcada de cantera.
        rect(ctx, x, yS - gh + 1, bw, gh - 1, ST);
        var inner = nk ? [104, 64, 44] : mul(wall, 0.42);
        for (i = 0; i < b.n; i++) {
            var ax = x + b.pad + i * 9, ay = yS - gh + 3;
            rect(ctx, ax + 2, ay, 3, 1, css(inner));
            rect(ctx, ax + 1, ay + 1, 5, 1, css(inner));
            rect(ctx, ax, ay + 2, 7, gh - 5, css(inner));
            rect(ctx, ax - 1, ay + 2, 1, gh - 5, SD);                 // sombra de la columna
            rect(ctx, ax - 2, ay + 2, 1, 1, SDD); rect(ctx, ax + 7, ay + 2, 1, 1, SDD);   // capiteles
            // Al fondo, el aparador de una tienda (encendido de noche).
            var shop = hash2(b.seed + i, 5) < 0.6;
            if (shop) {
                var on = nk && hash2(b.seed + i * 3, Math.floor(hour)) < 0.85;
                rect(ctx, ax + 1, ay + 5, 5, gh - 9, on ? "#ffd88a" : css(mix(lit([110, 130, 150], P), inner, 0.4)));
                rect(ctx, ax + 1, ay + 7, 5, 1, on ? "#e8a860" : css(mul(inner, 0.8)));
                if (on && hash2(b.seed, i) < 0.5) rect(ctx, ax + 2 + (i % 3), ay + 8, 1, 2, css(BULB_COLS[Math.floor(hash2(b.seed, i + 9) * BULB_COLS.length)]));
            } else rect(ctx, ax + 2, ay + 4, 3, gh - 7, css(mul(inner, 0.75)));
            if (nk) glow(ctx, ax + 3, yS - 1, 3, "#ffc070", 0.18);
        }
        rect(ctx, x, yS - 1, bw, 1, SD);
        // Piso de arriba: balcones con herrería y nochebuenas.
        for (i = 0; i < b.n; i++) {
            var wx = x + b.pad + i * 9 + 2, wy = top + 4, wh = uh - 7;
            var lit2 = nk && hash2(b.seed + i * 7, Math.floor(hour * 2)) < occupancy(hour) + 0.2;
            rect(ctx, wx - 1, wy - 1, 5, wh + 1, ST);
            rect(ctx, wx, wy, 3, wh, lit2 ? "#ffcf70" : css(mix(lit([70, 90, 120], P), P.hor, 0.25)));
            rect(ctx, wx + 1, wy, 1, wh, lit2 ? "#f0b860" : css(mix(lit([90, 110, 140], P), P.hor, 0.3)));
            if (lit2 && hash2(b.seed, i + 40) < 0.35) rect(ctx, wx, wy + wh - 4, 3, 2, "#c89050");   // alguien asomado
            if (!lit2) { rect(ctx, wx - 2, wy, 1, wh, L([110, 70, 46], P)); rect(ctx, wx + 3, wy, 1, wh, L([110, 70, 46], P)); }
            // Balcón: losa, barandal y macetas.
            var by = wy + wh;
            rect(ctx, wx - 3, by, 9, 1, SD);
            rect(ctx, wx - 3, by - 3, 9, 1, iron);
            for (k = 0; k < 9; k += 2) rect(ctx, wx - 3 + k, by - 2, 1, 2, iron);
            if (hash2(b.seed, i + 20) < 0.7) {
                rect(ctx, wx - 3, by - 5, 2, 2, L([200, 40, 50], P)); rect(ctx, wx - 2, by - 6, 1, 1, L([220, 60, 60], P));
                rect(ctx, wx + 4, by - 5, 2, 2, L([200, 40, 50], P)); rect(ctx, wx + 5, by - 4, 1, 1, L([60, 120, 60], P));
            }
            if (snowC) rect(ctx, wx - 3, by - 4, 9, 1, snowC);
            rect(ctx, wx - 1, wy - 2, 5, 1, SD);   // guardapolvo
        }
        // Guirnalda de heno con moños bajo la cornisa.
        var gy = top + 3, green = L([50, 110, 60], P), greenD = L([36, 84, 46], P);
        for (k = x; k < x + bw; k++) {
            var u = ((k - x - b.pad + 1) % 9 + 9) % 9 / 9;
            rect(ctx, k, gy + Math.round(Math.sin(u * Math.PI) * 2), 1, 1, k % 2 ? green : greenD);
        }
        for (i = 0; i <= b.n; i++) { var mx = x + b.pad + i * 9 - 1; rect(ctx, mx - 1, gy - 1, 3, 2, L([210, 40, 50], P)); rect(ctx, mx, gy + 1, 1, 2, L([190, 30, 40], P)); }
    }

    function drawPlazaTree(ctx, w, P) {
        var T = w.tree, i, r, sc = P.snowCover;
        var base = lit([34, 96, 62], P), mid = css(base), dark = css(mul(base, 0.68)), light = css(mix(base, [170, 230, 150], 0.22));
        var snow = css(lit(SNOW, P));
        // Maceta del tronco y regalos.
        rect(ctx, T.x - 2, T.y - T.trunk - 1, 5, T.trunk + 1, L([90, 60, 40], P));
        rect(ctx, T.x - 7, T.y - 3, 15, 4, L([150, 60, 50], P));
        rect(ctx, T.x - 8, T.y - 4, 17, 1, L([200, 170, 80], P));
        for (r = 0; r < T.fol; r++) {
            var hw = treeHW(T, r), y = T.top + r;
            rect(ctx, T.x - hw, y, hw + 1, 1, mid);
            rect(ctx, T.x + 1, y, hw, 1, dark);
            if (r % T.ts === T.ts - 1 || r % T.ts === T.ts - 2) { rect(ctx, T.x - hw, y, 3, 1, light); rect(ctx, T.x + hw - 2, y, 3, 1, dark); }
            for (var x = -hw + 1; x < hw; x += 3) if (hash2(x * 7 + r, 31) < 0.25) rect(ctx, T.x + x, y, 1, 1, x < 0 ? light : mid);
            if (sc > 0.1 && r % T.ts < (sc > 0.5 ? 2 : 1)) rect(ctx, T.x - hw, y, hw + Math.ceil(hw / 2) + 1, 1, snow);
        }
        // Guirnaldas doradas y esferas.
        var gold = css(lit([236, 196, 80], P)), goldL = css(lit([255, 236, 160], P));
        for (i = 0; i < T.garland.length; i += 1) rect(ctx, T.garland[i].x, T.garland[i].y, 1, 1, i % 3 ? gold : goldL);
        for (i = 0; i < T.balls.length; i++) {
            var b = T.balls[i], c = lit(b.c, P);
            if (b.big) {
                rect(ctx, b.x - 1, b.y, 3, 2, css(c)); rect(ctx, b.x, b.y - 1, 1, 4, css(c));
                rect(ctx, b.x - 1, b.y + 1, 3, 1, css(mul(c, 0.75)));
                rect(ctx, b.x - 1, b.y, 1, 1, css(mix(c, [255, 255, 255], 0.55)));
                rect(ctx, b.x, b.y - 2, 1, 1, gold);
            } else {
                rect(ctx, b.x, b.y, 2, 2, css(c));
                rect(ctx, b.x, b.y, 1, 1, css(mix(c, [255, 255, 255], 0.5)));
            }
        }
        for (i = 0; i < T.canes.length; i++) {
            var cn = T.canes[i], red = L([220, 40, 50], P), wh = L([244, 244, 244], P);
            rect(ctx, cn.x, cn.y, 1, 3, wh); rect(ctx, cn.x, cn.y + 1, 1, 1, red);
            rect(ctx, cn.x + 1, cn.y - 1, 1, 1, red); rect(ctx, cn.x + 2, cn.y, 1, 1, wh);
        }
        for (i = 0; i < T.gifts.length; i++) {
            var g = T.gifts[i], gc = lit(g.col, P), gy = T.y + 1 - g.h;
            rect(ctx, g.x, gy, g.w, g.h, css(gc));
            rect(ctx, g.x + g.w - 1, gy, 1, g.h, css(mul(gc, 0.8)));
            rect(ctx, g.x + Math.floor(g.w / 2), gy, 1, g.h, L(g.rib, P));
            rect(ctx, g.x + Math.floor(g.w / 2) - 1, gy - 1, 3, 1, L(g.rib, P));
        }
    }

    // Parte fija de un puesto: postes, toldo a rayas con borde de olanes y letrero.
    function drawStallBack(ctx, s, P) {
        var x = s.x, y = s.y, sw = s.w, K = s.kind, wood = lit([130, 92, 62], P), roof = lit(K.roof, P), white = lit([244, 238, 228], P);
        var top = y - 26;
        rect(ctx, x + 1, top + 4, 1, 22, css(mul(wood, 0.8)));
        rect(ctx, x + sw - 2, top + 4, 1, 22, css(mul(wood, 0.8)));
        rect(ctx, x + 2, top + 6, sw - 4, 12, css(mix(mul(roof, 0.35), [40, 30, 30], 0.3)));   // fondo en sombra
        // Repisa con mercancía.
        rect(ctx, x + 2, top + 13, sw - 4, 1, css(wood));
        for (var k = x + 4; k < x + sw - 4; k += 3) rect(ctx, k, top + 11, 2, 2, css(lit(k % 2 ? [220, 200, 160] : [190, 110, 60], P)));
        // Toldo.
        for (var r = 0; r < 5; r++) for (k = 0; k < sw + 2; k++) rect(ctx, x - 1 + k, top + r, 1, 1, css(Math.floor(k / 3) % 2 ? white : roof));
        for (k = 0; k < sw + 2; k += 3) rect(ctx, x - 1 + k, top + 5, 2, 1, css(Math.floor(k / 3) % 2 ? white : roof));
        if (P.snowCover > 0.15) rect(ctx, x - 1, top - 1, sw + 2, 1, css(lit(SNOW, P)));
        // Letrero.
        var tw = textW(K.name), lx = x + Math.round((sw - tw) / 2);
        rect(ctx, lx - 2, top - 9, tw + 4, 8, css(lit([250, 240, 210], P)));
        rect(ctx, lx - 2, top - 2, tw + 4, 1, css(mul(wood, 0.8)));
        drawText(ctx, lx, top - 7, K.name, css(lit(mul(K.roof, 0.8), P)));
    }

    // Parte viva del puesto: el vendedor, el mostrador y la mercancía con vapor.
    function drawStallFront(ctx, w, s, P, t) {
        var x = s.x, y = s.y, sw = s.w, K = s.kind, cloth = lit(K.cloth, P);
        if (s.vendor) drawPerson(ctx, s.vendor, P);
        rect(ctx, x, y - 8, sw, 8, css(cloth));
        rect(ctx, x, y - 8, sw, 1, css(mix(cloth, [255, 255, 255], 0.3)));
        ctx.fillStyle = css(mul(cloth, 0.8));
        for (var k = x + 1; k < x + sw; k += 4) ctx.fillRect(k, y - 6, 2, 5);
        rect(ctx, x, y - 1, sw, 1, css(mul(cloth, 0.6)));
        var gx = x + Math.round(sw * 0.62), gy = y - 9;
        if (K.good === "olla") {
            // Olla de barro con ponche y jarritos.
            ell(ctx, gx, gy - 2, 4, 3, L([150, 80, 50], P));
            rect(ctx, gx - 3, gy - 5, 7, 1, L([110, 56, 36], P));
            rect(ctx, gx - 2, gy - 5, 5, 1, L([200, 110, 60], P));
            for (k = 0; k < 3; k++) rect(ctx, x + 3 + k * 3, gy - 2, 2, 2, L([170, 90, 56], P));
            drawPuffs(ctx, P, gx, gy - 6, t, 1, 12, s.seed);
        } else if (K.good === "bunuelo") {
            for (k = 0; k < 3; k++) { ell(ctx, gx - 2 + k * 2, gy - 1 - k, 3, 1, L([226, 170, 80], P)); rect(ctx, gx - 2 + k * 2, gy - 1 - k, 1, 1, L([170, 100, 40], P)); }
            rect(ctx, x + 3, gy - 3, 3, 3, L([120, 60, 30], P));   // jarra de miel de piloncillo
            drawPuffs(ctx, P, gx, gy - 4, t, 0.5, 8, s.seed);
        } else if (K.good === "vapor") {
            rect(ctx, gx - 4, gy - 7, 9, 7, L([170, 176, 186], P));
            rect(ctx, gx - 4, gy - 7, 9, 1, L([210, 214, 222], P));
            rect(ctx, gx - 1, gy - 8, 3, 1, L([120, 124, 134], P));
            for (k = 0; k < 3; k++) rect(ctx, x + 3 + k * 3, gy - 2, 2, 2, L([220, 200, 120], P));
            drawPuffs(ctx, P, gx, gy - 9, t, 1, 14, s.seed);
        } else {
            rect(ctx, gx - 3, gy - 5, 6, 5, L([160, 96, 60], P));
            rect(ctx, gx + 3, gy - 4, 1, 3, L([160, 96, 60], P));
            for (k = 0; k < 3; k++) rect(ctx, x + 3 + k * 3, gy - 2, 2, 2, L([200, 150, 120], P));
            drawPuffs(ctx, P, gx, gy - 6, t, 0.8, 10, s.seed);
        }
        if (night(P)) glow(ctx, x + sw / 2, y - 12, 9, "#ffd890", 0.12);
    }

    function drawPlaza(ctx, w, P, t) {
        var W = w.W, H = w.H, yS = w.yS, hour = P.hour, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var nk = night(P), sc = P.snowCover;
        // Cerros: el de atrás con casitas y la catedral, el de adelante con arbolitos.
        for (var d = 0; d < 2; d++) {
            var top = w.hills[d], g = lit(d ? [92, 108, 74] : [104, 112, 92], P);
            if (sc > 0.1) g = mix(g, lit(SNOW, P), clamp(sc, 0, 0.85));
            var base = mix(g, P.haze, d ? 0.25 : 0.45), dot = css(mix(mul(g, 0.75), P.haze, d ? 0.25 : 0.45));
            for (x = 0; x < W; x++) {
                rect(ctx, x, top[x], 1, yS - top[x], css(base));
                for (y = top[x] + 2; y < yS; y += 3) if (hash2(x * 3 + d, y) < 0.16) rect(ctx, x, y, 1, 1, dot);
            }
            if (d === 0) {
                drawCathedral(ctx, w, P);
                for (i = 0; i < w.casitas.length; i++) {
                    var cs = w.casitas[i], cc = mix(lit(cs.col, P), P.haze, 0.45);
                    rect(ctx, cs.x, cs.y - cs.h, cs.w, cs.h, css(cc));
                    rect(ctx, cs.x, cs.y - cs.h, cs.w, 1, css(mul(cc, 0.82)));
                    if (nk && cs.lit && hash2(cs.seed, Math.floor(hour * 2)) < occupancy(hour) + 0.3) rect(ctx, cs.x + 1, cs.y - cs.h + 1, 1, 1, "#ffd27a");
                    else rect(ctx, cs.x + 1, cs.y - cs.h + 1, 1, 1, css(mul(cc, 0.6)));
                }
            } else {
                var tc = css(mix(lit([50, 80, 54], P), P.haze, 0.3));
                for (x = 3; x < W; x += 7) if (hash2(x, 88) < 0.5) { var ty = top[x]; rect(ctx, x, ty - 3, 2, 3, tc); rect(ctx, x - 1, ty - 2, 4, 2, tc); }
            }
            if (P.fog > 0.02) {
                ctx.fillStyle = css(P.fogc);
                for (var fy = 0; fy < 50; fy += 2) { ctx.globalAlpha = (d ? 0.3 : 0.45) * P.fog * (1 - fy / 50); ctx.fillRect(0, yS - fy - 2, W, 2); }
                ctx.globalAlpha = 1;
            }
        }
        for (i = 0; i < w.portals.length; i++) drawPortal(ctx, w, w.portals[i], P, hour);
        // Banqueta y plaza de cantera.
        var stone = lit([178, 160, 150], P), plaza = lit([196, 180, 168], P);
        if (sc > 0.1) { stone = mix(stone, lit(SNOW, P), sc * 0.7); plaza = mix(plaza, lit(SNOW, P), sc * 0.8); }
        rect(ctx, 0, yS, W, 4, css(stone));
        rect(ctx, 0, yS + 3, W, 1, css(mul(stone, 0.8)));
        rect(ctx, 0, w.yP, W, H - w.yP, css(plaza));
        ctx.fillStyle = css(mul(plaza, 0.93));
        for (y = w.yP + 3; y < H; y += 5) for (x = (Math.floor(y / 5) % 2) * 6; x < W; x += 12) ctx.fillRect(x, y, 11, 1);
        ctx.fillStyle = css(mul(plaza, 0.88));
        for (y = w.yP + 3; y < H; y += 5) for (x = (Math.floor(y / 5) % 2) * 6 + 11; x < W; x += 12) ctx.fillRect(x, y - 4, 1, 4);
        ctx.fillStyle = css(mix(plaza, [255, 255, 255], 0.12));
        for (i = 0; i < w.tiles.length; i++) ctx.fillRect(w.tiles[i].x, w.tiles[i].y, w.tiles[i].l, 1);
        // Charco de luz del árbol de noche.
        if (nk) { ctx.globalAlpha = 0.12 * P.night; ell(ctx, w.tree.x, w.tree.y + 4, w.tree.hw + 16, 8, "#ffd890"); ctx.globalAlpha = 1; }
        // Faroles.
        var pole = L([40, 42, 50], P);
        for (i = 0; i < w.lamps.length; i++) {
            var lx = w.lamps[i], lt = yS - 18;
            rect(ctx, lx, lt, 1, 21, pole);
            rect(ctx, lx - 1, yS + 1, 3, 2, pole);
            rect(ctx, lx - 3, lt - 1, 7, 1, pole);
            for (var s = -1; s <= 1; s += 2) {
                rect(ctx, lx + s * 3 - 1, lt - 4, 3, 3, pole);
                rect(ctx, lx + s * 3, lt - 3, 1, 2, nk ? "#fff0c0" : L([200, 200, 190], P));
                if (nk) glow(ctx, lx + s * 3, lt - 3, 5, "#ffe9b0", 0.16);
            }
            rect(ctx, lx - 1, lt - 3, 3, 2, L([200, 40, 50], P));   // moño
        }
        for (i = 0; i < w.stalls.length; i++) drawStallBack(ctx, w.stalls[i], P);
        drawPlazaTree(ctx, w, P);
        for (i = 0; i < w.pots.length; i++) drawNochebuena(ctx, w.pots[i].x, w.pots[i].y, P, 0);
    }

    // Nochebuena en maceta de barro. big = 1 para las del primer plano.
    function drawNochebuena(ctx, x, y, P, big) {
        var s = big ? 2 : 1, pot = lit([176, 90, 56], P), red = lit([210, 36, 48], P), green = lit([50, 110, 56], P);
        rect(ctx, x - 3 * s, y - 4 * s, 7 * s, 4 * s, css(pot));
        rect(ctx, x - 4 * s, y - 5 * s, 9 * s, s, css(mul(pot, 0.8)));
        rect(ctx, x + 2 * s, y - 4 * s, s, 4 * s, css(mul(pot, 0.8)));
        var leaves = [[-4, -7], [3, -7], [-2, -9], [1, -10], [-5, -9], [4, -9], [0, -7], [-1, -12], [2, -12]];
        for (var i = 0; i < leaves.length; i++) {
            var lx = x + leaves[i][0] * s, ly = y + leaves[i][1] * s;
            rect(ctx, lx, ly, 2 * s, s, css(i < 2 ? green : red));
            rect(ctx, lx + (i % 2 ? s : 0), ly - s, s, s, css(i < 2 ? green : mul(red, 0.85)));
        }
        rect(ctx, x, y - 10 * s, s, s, css(lit([240, 200, 60], P)));
    }

    function drawPlazaFront(ctx, w, P) {
        var W = w.W, H = w.H;
        // Nochebuenas grandes en las esquinas de enfrente (fuera del árbol).
        var xs = [Math.round(W * 0.04) + 6, W - Math.round(W * 0.04) - 7];
        for (var i = 0; i < xs.length; i++) if (Math.abs(xs[i] - w.tree.x) > w.tree.hw + 10) drawNochebuena(ctx, xs[i], H + 2, P, 1);
    }

    function drawPlazaAmbient(ctx, w, P, t) {
        var T = w.tree, i;
        // Cordones de luces del árbol a los portales.
        var cordC = L([40, 44, 40], P);
        for (i = 0; i < w.cords.length; i++) { var c = w.cords[i]; drawCord(ctx, c[0], c[1], c[2], c[3], c[4], cordC); }
        bulbList(ctx, w, w.cbulbs, P, t, 900);
        bulbList(ctx, w, w.pbulbs, P, t, 300);
        bulbList(ctx, w, T.bulbs, P, t, 0);
        // Estrella del árbol (gira su brillo; con el toque, destello).
        var top = T.top, nk = P.night > 0.3, st = OPT.noFlash ? 0.8 : 0.6 + 0.4 * Math.sin(t * 3);
        if (nk || w.burst > 0) glow(ctx, T.x, top - 3, 6 + (w.burst > 0 ? 3 : 0), "#fff0a0", 0.25 * st + (w.burst > 0 ? 0.2 : 0));
        var scol = nk ? "#fff4b0" : L([240, 200, 70], P), sd = nk ? "#ffd860" : L([200, 160, 50], P);
        rect(ctx, T.x - 1, top - 5, 3, 5, scol); rect(ctx, T.x, top - 7, 1, 9, scol); rect(ctx, T.x - 3, top - 4, 7, 1, scol);
        rect(ctx, T.x - 2, top - 1, 1, 1, sd); rect(ctx, T.x + 2, top - 1, 1, 1, sd);
        if (nk && !OPT.noFlash && Math.floor(t * 2) % 3 === 0) { rect(ctx, T.x, top - 9, 1, 1, "#ffffff"); rect(ctx, T.x - 5, top - 4, 1, 1, "#ffffff"); rect(ctx, T.x + 5, top - 4, 1, 1, "#ffffff"); }
        // Farolitos de papel colgados en algunos arcos de los portales.
        if (P.night > 0.3) {
            for (i = 0; i < w.portals.length; i++) {
                var b = w.portals[i];
                if (!b.faroles) continue;
                for (var k = 0; k < b.n; k += 2) {
                    var fx = b.x + b.pad + k * 9 + 3, fy = w.yS - b.gh + 6;
                    var col = BULB_COLS[(k + b.seed) % BULB_COLS.length];
                    glow(ctx, fx, fy + 1, 3, css(col), 0.25);
                    rect(ctx, fx - 1, fy, 3, 3, css(mix(col, [255, 240, 200], 0.4)));
                    rect(ctx, fx, fy - 1, 1, 1, "#40303a");
                }
            }
        }
        // Campanas de la catedral (al tocarlas): notas que salen volando.
        if (w.bells > 0) {
            var cx = w.cath.x, cy = w.cath.y - 24;
            for (i = 0; i < 4; i++) {
                var a = (3 - w.bells) * 6 + i * 4;
                ctx.globalAlpha = clamp(w.bells / 1.5, 0, 1);
                rect(ctx, Math.round(cx - 12 + i * 8 + Math.sin(t * 4 + i) * 2), Math.round(cy - a), 1, 3, "#fff4c0");
                rect(ctx, Math.round(cx - 11 + i * 8 + Math.sin(t * 4 + i) * 2), Math.round(cy - a), 1, 1, "#fff4c0");
            }
            ctx.globalAlpha = 1;
        }
    }

    // Piñata de estrella de siete picos.
    function drawPinata(ctx, w, P, t) {
        var pn = w.pinata, i, k, wood = L([120, 84, 56], P);
        rect(ctx, pn.x - 18, pn.y - 30, 2, 30, wood);
        rect(ctx, pn.x + 17, pn.y - 30, 2, 30, wood);
        rect(ctx, pn.x - 19, pn.y - 1, 4, 1, css(mul(lit([120, 84, 56], P), 0.7)));
        rect(ctx, pn.x + 16, pn.y - 1, 4, 1, css(mul(lit([120, 84, 56], P), 0.7)));
        var rope = L([200, 180, 140], P), x0 = pn.x - 17, x1 = pn.x + 18, ry = pn.y - 30;
        if (pn.state === "gone") { drawCord(ctx, x0, ry, x1, ry, 3, rope); return; }
        var hy = Math.round(ry + 3 + pn.bob), hx = Math.round(pn.x + Math.sin(pn.sw) * 4);
        // Cuerda: de un poste baja a la piñata y sube al otro.
        drawCord(ctx, x0, ry, hx, hy - 5, 1, rope);
        drawCord(ctx, hx, hy - 5, x1, ry, 1, rope);
        var cols = PINATA_COLS[pn.col % PINATA_COLS.length], a = lit(cols[0], P), b = lit(cols[1], P), foil = css(lit([236, 220, 160], P));
        if (pn.state === "broken") return;
        var cy = hy + 2;
        // Picos.
        var spikes = [[0, -1], [0.95, -0.3], [0.6, 0.8], [-0.6, 0.8], [-0.95, -0.3], [0.5, -0.9], [-0.5, -0.9]];
        for (i = 0; i < spikes.length; i++) {
            var dx = spikes[i][0], dy = spikes[i][1];
            for (k = 4; k <= 9; k++) {
                var px = Math.round(hx + dx * k), py = Math.round(cy + dy * k), wdt = k < 7 ? 2 : 1;
                rect(ctx, px - (wdt > 1 ? 1 : 0), py, wdt, 1, css(i % 2 ? a : b));
            }
            // Flecos en la punta.
            var tx = Math.round(hx + dx * 10), ty = Math.round(cy + dy * 10);
            rect(ctx, tx, ty, 1, 2 + (Math.floor(t * 3 + i) % 2), css(i % 2 ? b : a));
        }
        disc(ctx, hx, cy, 4, foil);
        rect(ctx, hx - 3, cy, 7, 1, css(a)); rect(ctx, hx - 2, cy + 2, 5, 1, css(b)); rect(ctx, hx - 2, cy - 2, 5, 1, css(b));
        rect(ctx, hx - 1, cy - 1, 1, 1, css(mix(lit([236, 220, 160], P), [255, 255, 255], 0.5)));
    }

    CRITTERS.nv_pinata = function (ctx, c, P, t) { drawPinata(ctx, c.w, P, t); };

    function newWalker(w, x, y, dir, speed, kid, R) {
        var c = newPerson(w, x, y, dir, speed, kid);
        c.kind = "nv_walker"; c.seed = Math.floor(R() * 1000); c.umbrella = null;
        winterize(w, c, R);
        return c;
    }

    // Procesión de la posada: farol, José con bastón, María en el burro, y peregrinos con velas y
    // luces de bengala.
    function spawnPosada(w, x0, R) {
        var d = x0 < w.W / 2 ? 1 : -1, L0 = w.lanes, y = L0[Math.min(L0.length - 1, Math.max(0, Math.round(L0.length * 0.55)))];
        var g = [], x = x0, sp = 4.5, i;
        var lead = newWalker(w, x, y, d, sp, false, R); lead.lantern = [240, 120, 60]; g.push(lead);
        x -= d * 9;
        var jose = newWalker(w, x, y, d, sp, false, R); jose.staff = true; jose.top = [150, 110, 70]; jose.bottom = [110, 80, 56]; jose.scarf = null; jose.style = 0; g.push(jose);
        x -= d * 5;
        g.push({ kind: "nv_burro", x: x, y: y, dir: d, speed: sp, dist: 0 });
        x -= d * 14;
        var n = 6 + Math.floor(R() * 6);
        for (i = 0; i < n; i++) {
            var kid = R() < 0.3, p = newWalker(w, x, y + (i % 2 ? 2 : -1), d, sp, kid, R);
            if (kid && R() < 0.6) p.sparkler = true; else p.candle = true;
            g.push(p);
            x -= d * (6 + Math.floor(R() * 4));
        }
        for (i = 0; i < g.length; i++) { g[i].posada = true; w.critters.push(g[i]); }
    }

    function plazaKids(w, R) {
        var pn = w.pinata, i, kids = [];
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].pkid) kids.push(w.critters[i]);
        return kids;
    }

    function breakPinata(w, R) {
        var pn = w.pinata, i;
        if (pn.state !== "hang") return;
        pn.state = "broken"; pn.tm = 22;
        var hx = pn.x + Math.sin(pn.sw) * 4, hy = pn.y - 27 + pn.bob;
        var cols = PINATA_COLS[pn.col % PINATA_COLS.length];
        for (i = 0; i < 26; i++)
            w.candies.push({ x: hx, y: hy, vx: (R() - 0.5) * 40, vy: -10 - R() * 25, col: pick(R, [[240, 80, 80], [250, 210, 60], [120, 200, 90], [90, 150, 240], [240, 140, 200], [240, 160, 60]]),
                floor: pn.y - 3 + Math.floor(R() * 9), life: 14 + R() * 6, k: R() < 0.3 });
        for (i = 0; i < 10; i++) w.bits.push({ x: hx, y: hy, vx: (R() - 0.5) * 30, vy: -8 - R() * 16, col: cols[i % 2], floor: pn.y - 2 + Math.floor(R() * 6), life: 10 });
        // Los niños corren por los dulces y celebran.
        var kids = plazaKids(w, R);
        for (i = 0; i < kids.length; i++) { kids[i].blind = false; kids[i].stick = undefined; kids[i].wave = 1.5; kids[i].goal = null; }
    }

    function stepPlaza(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i, j;
        w.clk = (w.clk || 0) + dt;
        if (w.burst > 0) w.burst -= dt;
        if (w.bells > 0) w.bells -= dt;
        // A la gente le ponemos bufanda y gorro.
        for (i = 0; i < w.people.length; i++) if (!w.people[i].nv) { w.people[i].nv = 1; winterize(w, w.people[i], R); }

        // Vendedores en sus puestos de 7 a 23 h.
        var open = hour >= 7 && hour < 23.5;
        for (i = 0; i < w.stalls.length; i++) {
            var s = w.stalls[i];
            if (open && !s.vendor) {
                s.vendor = newPerson(w, s.x + Math.round(s.w * 0.3), s.y - 4, 1, 0, false);
                s.vendor.style = 1; s.vendor.umbrella = null; s.vendor.seed = s.seed;
                if (R() < 0.6) s.vendor.top = [240, 240, 236];
            } else if (!open) s.vendor = null;
            if (s.vendor) { s.vendor.dir = Math.sin(w.clk * 0.15 + s.seed) > 0 ? 1 : -1; if (s.vendor.wave > 0) s.vendor.wave -= dt; }
        }

        // Piñata: de 10 a 22 h hay niños; uno con los ojos vendados le pega mientras un adulto
        // jala la cuerda. Después de varios golpes (o de un toque) se rompe y caen dulces.
        var pn = w.pinata, active = hour >= 10 && hour < 22 && P.rain < 0.5;
        var kids = plazaKids(w, R);
        if (active && kids.length < 4 && pn.state !== "gone") {
            var k2 = newWalker(w, pn.x + (R() < 0.5 ? -1 : 1) * (10 + R() * 14), pn.y + Math.floor(R() * 3), 1, 0, true, R);
            k2.pkid = true; k2.home = k2.x; kids.push(k2); w.critters.push(k2);
        }
        if (!active) for (i = w.critters.length - 1; i >= 0; i--) if (w.critters[i].pkid) w.critters.splice(i, 1);
        pn.sw += pn.vs * dt; pn.vs -= pn.sw * 6 * dt; pn.vs *= Math.pow(0.5, dt);
        pn.tm -= dt;
        if (pn.state === "hang") {
            pn.bob = active ? Math.round(Math.sin(w.clk * 0.9) * 4) : 0;
            if (active && kids.length) {
                var hitter = kids[0];
                hitter.blind = true;
                hitter.x += clamp(pn.x - 6 - hitter.x, -4 * dt, 4 * dt);
                hitter.dir = 1;
                hitter.swing = (hitter.swing || 0) + dt;
                hitter.stick = 0.4 + Math.abs(Math.sin(hitter.swing * 4)) * 1.4;
                for (i = 1; i < kids.length; i++) { kids[i].stick = undefined; kids[i].blind = false; kids[i].dir = kids[i].x < pn.x ? 1 : -1; if (hash2(i, Math.floor(w.clk * 2)) < 0.01) kids[i].wave = 0.8; }
                if (Math.floor((hitter.swing - dt) * 4 / Math.PI) !== Math.floor(hitter.swing * 4 / Math.PI) && R() < 0.35) {
                    pn.vs += (R() - 0.5) * 6; pn.hits++;
                    if (pn.hits > 10 + R() * 8) breakPinata(w, R);
                }
            }
        } else if (pn.state === "broken" && pn.tm <= 0) { pn.state = "gone"; pn.tm = 6; }
        else if (pn.state === "gone" && pn.tm <= 0) { pn.state = "hang"; pn.hits = 0; pn.col++; pn.bob = -20; pn.sw = 0; pn.vs = 0; }
        // Dulces y pedacitos de papel que caen y rebotan; los niños los recogen.
        for (i = w.candies.length - 1; i >= 0; i--) {
            var cd = w.candies[i];
            if (cd.y < cd.floor || cd.vy < 0) { cd.vy += 70 * dt; cd.x += cd.vx * dt; cd.y += cd.vy * dt; if (cd.y >= cd.floor && cd.vy > 0) { cd.y = cd.floor; cd.vy = cd.vy > 20 ? -cd.vy * 0.3 : 0; cd.vx *= 0.5; } }
            cd.life -= dt;
            if (cd.life <= 0) w.candies.splice(i, 1);
        }
        for (i = w.bits.length - 1; i >= 0; i--) {
            var bt = w.bits[i];
            if (bt.y < bt.floor) { bt.vy += 40 * dt; bt.x += bt.vx * dt; bt.y += bt.vy * dt; }
            bt.life -= dt;
            if (bt.life <= 0) w.bits.splice(i, 1);
        }
        for (i = 0; i < kids.length; i++) {
            var kd = kids[i];
            if (pn.state === "hang") { if (i && Math.abs(kd.x - kd.home) > 1) { kd.x += Math.sign(kd.home - kd.x) * 10 * dt; kd.dist += 10 * dt; } continue; }
            if (!kd.goal || w.candies.indexOf(kd.goal) < 0) kd.goal = w.candies.length ? w.candies[Math.floor(R() * w.candies.length)] : null;
            if (kd.goal && kd.goal.vy === 0) {
                var dx = kd.goal.x - kd.x;
                if (Math.abs(dx) < 1.5) { w.candies.splice(w.candies.indexOf(kd.goal), 1); kd.goal = null; kd.wave = 0.4; }
                else { kd.dir = dx > 0 ? 1 : -1; kd.x += kd.dir * 16 * dt; kd.dist += 16 * dt; }
            }
            if (kd.wave > 0) kd.wave -= dt;
        }

        // Globero: de día, parado cerca del árbol.
        T.globero -= dt;
        if (T.globero <= 0) {
            T.globero = 20;
            var gl = null;
            for (i = 0; i < w.critters.length; i++) if (w.critters[i].globero) gl = w.critters[i];
            var want = hour >= 9 && hour < 19.5 && P.rain < 0.3;
            if (want && !gl) {
                var gx = w.tree.x - (pn.x > w.tree.x ? 1 : -1) * (w.tree.hw + 12 + R() * 10);
                gl = newWalker(w, clamp(gx, 8, W - 8), w.lanes[Math.min(1, w.lanes.length - 1)], 1, 0, false, R);
                gl.globero = true; gl.kind = "nv_globero"; gl.balloons = [];
                for (j = 0; j < 9; j++) gl.balloons.push({ dx: Math.round((j % 3 - 1) * 3 + (R() - 0.5) * 2), dy: -14 - Math.floor(j / 3) * 3 - Math.floor(R() * 2), col: rgb(pick(R, TOY_BALLOONS)) });
                w.critters.push(gl);
            } else if (!want && gl) w.critters.splice(w.critters.indexOf(gl), 1);
        }

        // Procesión de la posada: de 18:30 a 23 h.
        var posNight = hour >= 18.5 && hour < 23;
        var hasPosada = false;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].posada) { hasPosada = true; break; }
        T.posada -= dt;
        if (T.posada <= 0 && posNight && !hasPosada && P.rain < 0.4) {
            T.posada = 60 + R() * 90;
            // La primera vez (al encender el fondo) ya va a medio camino.
            spawnPosada(w, w.posadaSeen ? (R() < 0.5 ? -20 : W + 20) : W * (0.35 + R() * 0.3), R);
            w.posadaSeen = true;
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (!c.posada) continue;
            c.x += c.dir * c.speed * dt; c.dist += c.speed * dt;
            if (c.wave > 0) c.wave -= dt;
            if (c.x < -60 || c.x > W + 60) w.critters.splice(i, 1);
        }

        // Cohetes de la posada: algunas noches, ráfagas cortas de fuegos artificiales.
        T.cohete -= dt;
        if (T.cohete <= 0) {
            T.cohete = 120 + R() * 240;
            if (!w.lock && (hour >= 19.5 || hour < 0.5) && P.rain < 0.1 && w.show <= 0 && R() < 0.45) w.show = 25 + R() * 30;
        }

        // Palomas que bajan a la plaza de día.
        T.pigeon2 = (T.pigeon2 || 6) - dt;
        if (T.pigeon2 <= 0) {
            T.pigeon2 = 8 + R() * 16;
            if (P.night < 0.6 && P.rain < 0.5 && w.pigeons.length < 7) {
                var ng = newPigeon(w, false, 0);
                ng.tx = 20 + R() * (W - 40); ng.ty = ng.y; ng.x = ng.tx + (R() < 0.5 ? -1 : 1) * (60 + R() * 60); ng.y = -5; ng.state = "land";
                w.pigeons.push(ng);
            }
        }
        stepClouds(w.puffs, dt);
        stepSleighNight(w, dt, P);
    }

    function drawGlobero(ctx, c, P, t) {
        var X = Math.round(c.x), Y = Math.round(c.y) - 12, i;
        var str = L([90, 90, 100], P);
        for (i = 0; i < c.balloons.length; i++) {
            var b = c.balloons[i], bx = X + 3 + b.dx + Math.round(Math.sin(t * 1.2 + i) * 0.7), by = Y + b.dy;
            drawCord(ctx, X + 3, Y + 4, bx, by + 3, 0, str);
        }
        for (i = 0; i < c.balloons.length; i++) {
            var b2 = c.balloons[i], bx2 = X + 3 + b2.dx + Math.round(Math.sin(t * 1.2 + i) * 0.7), by2 = Y + b2.dy;
            drawToyBalloon(ctx, bx2, by2 + 3, b2.col, P, 0);
        }
        drawPerson(ctx, c, P);
    }
    CRITTERS.nv_globero = drawGlobero;

    function drawPlazaLife(ctx, w, P, t) {
        var i;
        for (i = 0; i < w.stalls.length; i++) drawStallFront(ctx, w, w.stalls[i], P, t);
        for (i = 0; i < w.bits.length; i++) rect(ctx, w.bits[i].x, w.bits[i].y, 2, 1, L(w.bits[i].col, P));
        for (i = 0; i < w.candies.length; i++) {
            var cd = w.candies[i];
            rect(ctx, cd.x, cd.y, cd.k ? 1 : 2, cd.k ? 2 : 1, L(cd.col, P));
        }
        drawCloudPuffs(ctx, w.puffs, P);
        drawVillageLife(ctx, w, P, t);
    }

    function pokePlaza(w, x, y) {
        var R = Math.random, T = w.tree, i;
        var pn = w.pinata, hx = pn.x + Math.sin(pn.sw) * 4, hy = pn.y - 25 + pn.bob;
        if (pn.state === "hang" && Math.abs(x - hx) < 9 && Math.abs(y - hy) < 10) { breakPinata(w, R); return "pinata"; }
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.globero && Math.abs(x - c.x - 3) < 9 && y > c.y - 30 && y < c.y - 8 && c.balloons.length) {
                var b = c.balloons.splice(Math.floor(R() * c.balloons.length), 1)[0];
                w.balloons.push({ x: c.x + 3 + b.dx, y: c.y - 9 + b.dy, vx: (R() - 0.5) * 4, col: b.col, ph: R() * 6 });
                if (!c.balloons.length) w.timers.globero = 0;
                return "balloon";
            }
        }
        if (y >= T.top - 8 && y <= T.y) {
            var r = y - T.top, hw = r < 0 ? 4 : treeHW(T, Math.min(r, T.fol - 1)) + 2;
            if (Math.abs(x - T.x) <= hw) { w.lightMode = (w.lightMode + 1) % 4; w.burst = 0.6; return "tree"; }
        }
        for (i = 0; i < w.stalls.length; i++) {
            var s = w.stalls[i];
            if (x >= s.x && x < s.x + s.w && y >= s.y - 34 && y <= s.y) {
                for (var k = 0; k < 6; k++) w.puffs.push({ x: s.x + s.w * 0.62 + (R() - 0.5) * 6, y: s.y - 16, vx: (R() - 0.5) * 8, vy: -8 - R() * 8, r: 1.5, life: 2 + R(), max: 3 });
                if (s.vendor) s.vendor.wave = 1.5;
                return "stall";
            }
        }
        var cth = w.cath;
        if (Math.abs(x - cth.x) < 16 && y > cth.y - 32 && y < cth.y + 2) {
            w.bells = 3;
            var fd = R() < 0.5 ? 1 : -1, fl = { x: cth.x, y: cth.y - 20, dir: fd, speed: 18 + R() * 6, birds: [] };
            for (i = 0; i < 6; i++) fl.birds.push({ dx: (R() - 0.5) * 12, dy: (R() - 0.5) * 6, ph: R() * 6 });
            w.flocks.push(fl);
            return "bells";
        }
        return null;
    }

    SCENES.plaza_navidad = {
        create: createPlaza, draw: drawPlaza, front: drawPlazaFront, ambient: drawPlazaAmbient,
        step: stepPlaza, life: drawPlazaLife, poke: pokePlaza
    };

    // ---------- utilidades compartidas para bosque nevado y tren navideño ----------

    // Corona de pino con esferitas rojas y moño.
    function drawWreath(ctx, x, y, P) {
        var g = L([42, 118, 66], P), gd = L([28, 82, 48], P), red = L([214, 44, 54], P);
        rect(ctx, x - 2, y - 2, 5, 1, g);
        rect(ctx, x - 2, y + 2, 5, 1, gd);
        rect(ctx, x - 2, y - 1, 1, 3, g);
        rect(ctx, x + 2, y - 1, 1, 3, gd);
        rect(ctx, x - 1, y - 1, 1, 1, red);
        rect(ctx, x + 1, y, 1, 1, red);
        rect(ctx, x - 1, y + 2, 3, 1, red);
        rect(ctx, x, y + 3, 1, 1, red);
    }

    // Regalo envuelto con listón y moño arriba.
    function drawGift(ctx, x, baseY, gw, gh, col, rib, P) {
        var gc = lit(col, P), gy = baseY - gh;
        rect(ctx, x, gy, gw, gh, css(gc));
        rect(ctx, x + gw - 1, gy, 1, gh, css(mul(gc, 0.78)));
        rect(ctx, x, gy, gw, 1, css(mix(gc, [255, 255, 255], 0.25)));
        var rc = L(rib, P), mx = x + Math.floor(gw / 2);
        rect(ctx, mx, gy, 1, gh, rc);
        rect(ctx, x, gy + Math.floor(gh / 2), gw, 1, rc);
        rect(ctx, mx - 1, gy - 1, 1, 1, rc);
        rect(ctx, mx + 1, gy - 1, 1, 1, rc);
    }

    // Muñeco de nieve con sombrero de copa, bufanda roja, zanahoria y brazos que saludan al tocarlo.
    function drawSnowman(ctx, x, y, P, wave, t) {
        var sn = css(lit(SNOW, P)), snS = css(lit(SNOWS, P)), dark = L([34, 32, 42], P);
        var red = L([206, 44, 54], P), redD = L([148, 28, 42], P), wood = L([108, 74, 48], P);
        disc(ctx, x, y - 5, 5, snS); disc(ctx, x - 1, y - 6, 4, sn);
        disc(ctx, x, y - 13, 3.6, snS); disc(ctx, x - 1, y - 14, 3, sn);
        disc(ctx, x, y - 20, 2.8, snS); disc(ctx, x - 1, y - 21, 2.2, sn);
        // Brazos de rama (se agitan cuando wave > 0).
        var dyL = wave > 0 ? Math.round(Math.sin(t * 14) * 2) - 2 : 0;
        var dyR = wave > 0 ? Math.round(Math.cos(t * 14) * 2) - 2 : 0;
        rect(ctx, x - 8, y - 15 + dyL, 5, 1, wood); rect(ctx, x - 9, y - 16 + dyL, 2, 1, wood);
        rect(ctx, x + 4, y - 15 + dyR, 5, 1, wood); rect(ctx, x + 8, y - 16 + dyR, 2, 1, wood);
        // Botones, ojos, nariz de zanahoria y bufanda.
        rect(ctx, x, y - 14, 1, 1, dark); rect(ctx, x, y - 11, 1, 1, dark);
        rect(ctx, x - 2, y - 21, 1, 1, dark); rect(ctx, x + 1, y - 21, 1, 1, dark);
        rect(ctx, x + 1, y - 20, 3, 1, L([240, 128, 42], P));
        rect(ctx, x - 3, y - 17, 7, 2, red);
        rect(ctx, x + 2, y - 15, 2, 4, redD);
        rect(ctx, x - 2, y - 17, 1, 1, sn); rect(ctx, x + 1, y - 17, 1, 1, sn);
        // Sombrero de copa (salta un poquito al saludar).
        var hy = y - 24 - (wave > 0 && Math.floor(t * 8) % 2 ? 1 : 0);
        rect(ctx, x - 4, hy, 9, 1, dark);
        rect(ctx, x - 3, hy - 4, 7, 4, dark);
        rect(ctx, x - 3, hy - 1, 7, 1, red);
        rect(ctx, x - 3, hy - 4, 2, 3, L([62, 60, 76], P));
    }

    // Farol nevado de hierro forjado con moño rojo opcional y brillo nocturno.
    function drawLanternPost(ctx, x, y, h, P, bow) {
        var iron = L([40, 38, 48], P), ironL = L([78, 76, 92], P), sn = css(lit(SNOW, P));
        var nk = P.night > 0.35, top = y - h;
        rect(ctx, x - 1, y - 2, 3, 2, iron);
        rect(ctx, x, top + 6, 1, h - 6, iron);
        rect(ctx, x - 3, top + 5, 7, 1, iron);
        rect(ctx, x - 2, top + 1, 5, 4, nk ? "#ffe090" : L([196, 204, 204], P));
        rect(ctx, x - 2, top + 1, 1, 4, iron); rect(ctx, x + 2, top + 1, 1, 4, iron);
        rect(ctx, x, top + 1, 1, 4, ironL);
        rect(ctx, x - 3, top, 7, 1, iron);
        rect(ctx, x - 2, top - 1, 5, 1, iron);
        rect(ctx, x - 2, top - 2, 5, 1, sn);
        if (bow) {
            rect(ctx, x - 1, top + 7, 3, 2, L([206, 44, 54], P));
            rect(ctx, x, top + 9, 1, 2, L([156, 30, 44], P));
        }
        if (nk) {
            glow(ctx, x, top + 3, 9, "#ffd280", 0.22 * P.night);
            ctx.globalAlpha = 0.09 * P.night;
            ell(ctx, x, y + 1, 12, 3, "#ffd890");
            ctx.globalAlpha = 1;
        }
    }

    // Trineo chico de madera de los niños.
    function drawSled(ctx, x, y, P) {
        var wood = L([156, 102, 62], P), woodD = L([104, 66, 42], P), steel = L([150, 160, 180], P);
        rect(ctx, x, y - 3, 13, 2, wood);
        rect(ctx, x + 2, y - 1, 1, 2, woodD); rect(ctx, x + 10, y - 1, 1, 2, woodD);
        rect(ctx, x - 1, y, 15, 1, steel);
        rect(ctx, x + 14, y - 1, 1, 1, steel); rect(ctx, x + 15, y - 2, 1, 1, steel);
        rect(ctx, x - 2, y - 4, 1, 2, L([180, 150, 110], P));
    }

    // Montañas nevadas y lomas de pinos con luz direccional del sol, casitas lejanas y neblina.
    function drawSnowRanges(ctx, w, P, yBase, farCabins) {
        var W = w.W, x, y, d, i, r;
        var sun = sunPos(w, P.hour), side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) * (1 - P.rain) : 0;
        var snow = lit(SNOW, P), snowS = mix(lit([188, 200, 228], P), P.haze, 0.2);
        var bases = [[124, 132, 164], [64, 96, 92], [44, 78, 66]];
        var nR = w.ranges.length;
        for (d = 0; d < nR; d++) {
            var top = w.ranges[d], hz = [0.46, 0.28, 0.14][d];
            var base = mix(lit(bases[d], P), P.haze, hz);
            var lightC = mix(base, [255, 242, 220], 0.16), darkC = mul(base, 0.78);
            var snMix = d === 0 ? 0 : (d === 1 ? 0.55 : 0.42);
            for (x = 0; x < W; x++) {
                var t0 = top[x], amt = d === nR - 1 ? 0 : top.face[x] * side;
                var col = amt > 0.2 ? lightC : (amt < -0.2 ? darkC : base);
                if (snMix > 0) col = mix(col, mix(snow, P.haze, hz), snMix);
                rect(ctx, x, t0, 1, yBase - t0, css(col));
                if (d === 0) {
                    var sl = w.snowLine + Math.round(5 * Math.sin(x * 0.1 + 1.3) + 3 * Math.sin(x * 0.27) + (hash2(x, 11) - 0.5) * 3);
                    if (t0 < sl) rect(ctx, x, t0, 1, sl - t0, css(amt < -0.2 ? snowS : mix(snow, P.haze, 0.18)));
                    if (hash2(x, 5) < 0.25) rect(ctx, x, Math.max(t0 + 2, sl) + Math.floor(hash2(x, 9) * 8), 1, 2, css(mul(col, 0.84)));
                } else {
                    for (y = t0 + 2; y < yBase; y += 3)
                        if (hash2(x * 5 + d, y) < 0.28) rect(ctx, x, y, 1, 1, css(hash2(x, y + d) < 0.5 ? darkC : mix(snow, P.haze, hz)));
                }
            }
            if (d === nR - 1 && w.ridgePines) {
                var pc = css(mix(lit([38, 72, 58], P), P.haze, 0.18));
                var psn = css(mix(snow, P.haze, 0.16));
                for (i = 0; i < w.ridgePines.length; i++) {
                    var rp = w.ridgePines[i], ry = top[clamp(rp.x, 0, W - 1)];
                    for (r = 0; r < rp.h; r++) {
                        var hw = Math.floor(r * 0.36);
                        rect(ctx, rp.x - hw, ry - rp.h + r, hw * 2 + 1, 1, pc);
                        if (r % 3 === 0) rect(ctx, rp.x - hw, ry - rp.h + r, hw + 1, 1, psn);
                    }
                }
            }
            if (d === 1 && farCabins && farCabins.length) {
                var nk = P.night > 0.32;
                for (i = 0; i < farCabins.length; i++) {
                    var fc = farCabins[i], fw = mix(lit([146, 110, 88], P), P.haze, 0.32);
                    rect(ctx, fc.x, fc.y - 5, 9, 5, css(fw));
                    for (r = 0; r < 4; r++) rect(ctx, fc.x - 1 + r, fc.y - 6 - r, 11 - r * 2, 1, css(mix(snow, P.haze, 0.2)));
                    var winC = nk ? "#ffd27a" : css(mix(lit([80, 96, 120], P), P.haze, 0.3));
                    rect(ctx, fc.x + 2, fc.y - 3, 2, 2, winC);
                    rect(ctx, fc.x + 5, fc.y - 3, 2, 2, winC);
                    if (nk) glow(ctx, fc.x + 4, fc.y - 2, 5, "#ffc870", 0.22 * P.night);
                }
            }
            if (P.fog > 0.02) {
                var fh = Math.round(yBase * 0.45), fa = [0.48, 0.36, 0.24][d] * P.fog;
                ctx.fillStyle = css(P.fogc);
                for (var fy = 0; fy < fh; fy += 2) {
                    var u = 1 - fy / fh;
                    ctx.globalAlpha = fa * u * u;
                    ctx.fillRect(0, yBase - fy - 2, W, 2);
                }
                ctx.globalAlpha = 1;
            }
        }
    }

    // Conejo de nieve (critter para cabana_nevada): salta en arquitos y mueve las orejas.
    function drawRabbit(ctx, c, P, t) {
        var hop = c.state === "hop" || c.state === "run" ? Math.round(Math.abs(Math.sin(c.hop * Math.PI)) * 3) : 0;
        var x = Math.round(c.x), y = Math.round(c.y) - hop, d = c.dir;
        var fur = L([238, 240, 248], P), sh = L([196, 204, 224], P), ear = L([224, 184, 194], P), eye = L([30, 26, 32], P);
        // Sombra en la nieve cuando brinca.
        if (hop > 0) { ctx.globalAlpha = 0.3; rect(ctx, x - 2, Math.round(c.y), 5, 1, css(lit(SNOWS, P))); ctx.globalAlpha = 1; }
        // Cuerpo y colita esponjosa.
        rect(ctx, x - 2, y - 3, 5, 3, fur);
        rect(ctx, x - 2, y - 1, 5, 1, sh);
        rect(ctx, d > 0 ? x - 3 : x + 3, y - 2, 1, 2, fur);
        // Cabeza, ojo y orejas largas.
        var hx = d > 0 ? x + 1 : x - 3;
        rect(ctx, hx, y - 5, 3, 3, fur);
        rect(ctx, d > 0 ? hx + 2 : hx, y - 4, 1, 1, eye);
        var twitch = c.state === "sit" && Math.floor(t * 2 + c.seed) % 5 === 0 ? 1 : 0;
        rect(ctx, hx + (d > 0 ? 0 : 1), y - 7 + twitch, 1, 2, fur);
        rect(ctx, hx + (d > 0 ? 1 : 2), y - 7, 1, 2, ear);
    }
    CRITTERS.nv_rabbit = drawRabbit;

    // ======================================================================
    // ---------- escena: cabaña en el bosque ----------
    // Cabaña de troncos en un claro nevado entre montañas alpinas: chimenea con humo, ventanas con luz
    // cálida y cortinas rojas, serie de foquitos, leñera nevada, pino adornado con regalos, muñeco de
    // nieve, trineo cargado de regalos, cerca de troncos con un cardenal rojo, venados, conejos y
    // auroras en las noches frías.
    // ======================================================================

    function createCabana(W, H, seed, opts) {
        var R = rng(seed || 17), i, x, y, k;
        var w = baseWorld(W, H, opts, "cabana_nevada");
        w.alwaysSnow = true;
        w.minSnow = 0.85;
        w.yS = Math.round(H * 0.63);
        w.yW = w.yS; w.base = w.yS; w.axis = w.yS;
        w.yP = w.yS + 8;
        w.ground = w.yP;
        w.crowd = 5;

        // Montañas nevadas y lomas con pinos.
        w.ranges = [
            makeRidge(R, W, w.yS, H * 0.37, H * 0.2, Math.round(W / 120) + 2, 0.72, 2.2),
            makeRidge(R, W, w.yS, H * 0.2, H * 0.09, Math.round(W / 95) + 2, 0.42, 1.4),
            makeRidge(R, W, w.yS, H * 0.09, H * 0.03, Math.round(W / 75) + 2, 0.28, 1.0)
        ];
        var hi = w.yS;
        for (x = 0; x < W; x++) hi = Math.min(hi, w.ranges[0][x]);
        w.snowLine = Math.round(hi + (w.yS - hi) * 0.42);
        w.ridgePines = [];
        for (x = ri(R, -3, 2); x < W + 4; x += ri(R, 3, 6)) w.ridgePines.push({ x: x, h: ri(R, 6, 12) });

        // Motivo principal centrado para teléfono vertical y pantalla panorámica.
        var cx = Math.round(W * 0.5 + (R() - 0.5) * Math.min(18, W * 0.05));
        w.hero = cx;
        var cy = w.yS + 8;
        var cw = 58, half = 29, wallH = 22, roofH = 22;
        w.cabin = { x: cx, y: cy, w: cw, half: half, wallH: wallH, roofH: roofH,
            chx: cx + 15, chy: cy - wallH - roofH - 7 };

        // Casitas lejanas en la ladera de enfrente (fuera del centro de la cabaña).
        w.farCabins = [];
        var fxs = [Math.round(W * 0.12), Math.round(W * 0.84), Math.round(W * 0.92)];
        for (i = 0; i < fxs.length; i++) {
            var fx = fxs[i];
            if (fx < 8 || fx > W - 16 || Math.abs(fx - cx) < 50) continue;
            var fy = Math.min(w.yS - 4, w.ranges[1][clamp(fx, 0, W - 1)] + ri(R, 10, 22));
            w.farCabins.push({ x: fx, y: fy });
        }

        // Foquitos bajo los dos aleros del techo de la cabaña.
        w.cbulbs = [];
        var wy = cy - wallH, eave = 6, idx = 0;
        for (var r = 2; r <= roofH + 2; r += 3) {
            var frac = r / roofH, hh = Math.round(frac * (half + eave));
            w.cbulbs.push({ x: cx - hh, y: wy - roofH + r + 1, c: idx++ % BULB_COLS.length });
            w.cbulbs.push({ x: cx + hh, y: wy - roofH + r + 1, c: idx++ % BULB_COLS.length });
        }

        // Pino decorado junto a la cabaña con regalos al pie y foquitos.
        var dtx = cx + half + (W >= 180 ? 22 : 16);
        var dth = Math.round(clamp(H * 0.16, 30, 46));
        w.dtree = { x: dtx, y: cy + 2, h: dth, bulbs: [], gifts: [
            { x: dtx - 9, w: 6, h: 5, col: [210, 44, 54], rib: [244, 210, 90] },
            { x: dtx + 4, w: 7, h: 5, col: [60, 112, 206], rib: [244, 244, 248] }
        ] };
        for (i = 0; i < 18; i++) {
            var u = 0.16 + R() * 0.72, hw2 = Math.max(1, Math.round(u * dth * 0.25));
            w.dtree.bulbs.push({ x: Math.round(dtx + (R() * 2 - 1) * hw2), y: Math.round(w.dtree.y - dth + u * dth * 0.88), c: i % BULB_COLS.length });
        }

        // Leñera pegada al costado izquierdo, muñeco de nieve y trineo con regalos.
        w.woodpile = { x: cx - half - 14, y: cy + 1 };
        w.snowman = { x: cx - half - (W >= 180 ? 28 : 20), y: cy + 8, wave: 0 };
        w.psleigh = { x: dtx + (W >= 220 ? 18 : 10), y: cy + 8, spark: 0 };

        // Pinos nevados alrededor del claro en todo el ancho.
        w.pines = [];
        for (x = ri(R, 4, 14); x < W - 4; x += ri(R, 14, 26)) {
            if (x > w.snowman.x - 12 && x < w.psleigh.x + 28) continue;
            w.pines.push({ x: x, y: w.yS + ri(R, 1, 10), h: ri(R, Math.round(H * 0.12), Math.round(H * 0.22)) });
        }
        w.pines.sort(function (a, b) { return a.y - b.y; });

        // Cerca de troncos en la parte baja con abertura frente a la puerta y un farol.
        w.fenceY = H - Math.max(14, Math.round(H * 0.09));
        w.fencePosts = [];
        var fStep = 28;
        for (x = ri(R, 8, 18); x < W - 8; x += fStep) {
            if (Math.abs(x - cx) < 16) continue;
            w.fencePosts.push(x);
        }
        if (!w.fencePosts.length) w.fencePosts.push(clamp(cx - 26, 8, W - 8), clamp(cx + 26, 8, W - 8));
        w.lanternX = clamp(cx + (W >= 200 ? 52 : 34), 12, W - 12);

        // Huellas en la nieve desde la puerta y manchitas de textura.
        w.footprints = [];
        for (k = 0; k < 10; k++) {
            var fy2 = cy + 3 + k * Math.max(3, Math.round((w.fenceY - cy - 4) / 10));
            if (fy2 < H - 4) w.footprints.push({ x: cx + Math.round(Math.sin(k * 0.55) * 4) + (k % 2 ? 2 : -2), y: fy2 });
        }
        w.flakes = [];
        for (i = 0; i < Math.round(W * (H - w.yS) / 55); i++) w.flakes.push({ x: ri(R, 0, W - 1), y: ri(R, w.yS + 2, H - 1) });
        w.drifts = [];
        for (x = ri(R, -6, 6); x < W + 8; x += ri(R, 20, 48)) w.drifts.push({ x: x, r: ri(R, 4, 8) });

        // Pinos grandes enmarcando los bordes extremos (capa front).
        w.bigPines = [];
        if (W >= 180) {
            w.bigPines.push({ x: ri(R, -2, 8), y: H + 4, h: Math.round(H * (0.48 + R() * 0.1)) });
            w.bigPines.push({ x: W - ri(R, -2, 8), y: H + 4, h: Math.round(H * (0.44 + R() * 0.1)) });
            if (W >= 360) {
                w.bigPines.push({ x: ri(R, 20, 32), y: H + 4, h: Math.round(H * (0.28 + R() * 0.08)) });
                w.bigPines.push({ x: W - ri(R, 20, 32), y: H + 4, h: Math.round(H * (0.26 + R() * 0.08)) });
            }
        }

        // Carriles para paseantes (entre la cabaña y la cerca).
        w.lanes = [];
        var lStart = cy + 10, lEnd = w.fenceY - 8;
        for (y = lStart; y <= lEnd; y += 7) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(Math.min(H - 6, cy + 10));

        // Silueta contra el cielo: montañas, pinos de cresta, cabaña, chimenea y pinos del claro.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x], w.ranges[2][x]));
        for (i = 0; i < w.ridgePines.length; i++) {
            var rp = w.ridgePines[i], ry0 = w.ranges[2][clamp(rp.x, 0, W - 1)];
            for (x = -2; x <= 2; x++) skyMin(w, rp.x + x, ry0 - rp.h + Math.abs(x) * 2);
        }
        for (r = 0; r < roofH; r++) {
            var hh2 = Math.round((r + 1) * (half + eave) / roofH);
            for (x = -hh2; x <= hh2; x++) skyMin(w, cx + x, wy - roofH + r - 3);
        }
        for (x = w.cabin.chx - 4; x <= w.cabin.chx + 4; x++) skyMin(w, x, w.cabin.chy - 2);
        for (i = 0; i < w.pines.length; i++) {
            var p = w.pines[i];
            for (x = -6; x <= 6; x++) skyMin(w, p.x + x, p.y - p.h + Math.abs(x) * 2);
        }
        for (x = -8; x <= 8; x++) skyMin(w, dtx + x, w.dtree.y - dth + Math.abs(x) * 2);

        genSky(w, R);
        initLife(w, R);
        w.snowCover = 0.9;
        w.rainChance = 0.38;
        w.critters = [];
        w.puffs = [];
        w.sleigh = null;
        w.lightMode = 0;
        w.burst = 0;
        w.fireBoost = 0;
        w.timers.sleigh = 90;
        w.timers.deer = 4;
        w.timers.rabbit = 2;

        // Cardenal rojo posado en un poste de la cerca cercano al centro.
        var bestPost = 0, bestD = 1e9;
        for (i = 0; i < w.fencePosts.length; i++) {
            var dd = Math.abs(w.fencePosts[i] - cx);
            if (dd < bestD) { bestD = dd; bestPost = i; }
        }
        w.cardinal = { pi: bestPost, x: w.fencePosts[bestPost] + 1, y: w.fenceY - 13, dir: w.fencePosts[bestPost] < cx ? 1 : -1,
            fly: 0, sx: 0, sy: 0, tx: 0, ty: 0, sing: 0, tm: 8 + R() * 14 };

        // Un conejo inicial en el claro para que siempre haya vida desde el inicio.
        w.critters.push({ kind: "nv_rabbit", x: clamp(cx + (R() < 0.5 ? -18 : 22), 14, W - 14),
            y: Math.min(w.fenceY - 4, cy + 12 + ri(R, 0, 8)), dir: R() < 0.5 ? 1 : -1,
            state: "sit", tm: 2 + R() * 3, hop: 0, seed: ri(R, 0, 999) });
        return w;
    }

    function drawSnowCabin(ctx, w, P, hour) {
        var C = w.cabin, x = C.x, y = C.y, half = C.half, cw = C.w, wallH = C.wallH, roofH = C.roofH;
        var wy = y - wallH, eave = 6, r, k;
        var log = lit([156, 102, 62], P), logC = css(log), logD = css(mul(log, 0.7)), logL = css(mix(log, [240, 210, 170], 0.2));
        var roof = lit([82, 54, 40], P), roofC = css(roof), roofD = css(mul(roof, 0.68));
        var snow = css(lit(SNOW, P)), snowS = css(lit(SNOWS, P));
        var on = cabinLit(hour) || P.night > 0.25;
        var glass = on ? "#ffd078" : css(mix(lit([96, 122, 152], P), P.hor, 0.3));
        var glassHi = on ? "#ffe6a8" : css(mix(lit([136, 162, 190], P), P.hor, 0.3));

        // Base de piedra y muros de troncos con puntas sobresaliendo en las esquinas.
        rect(ctx, x - half, y - 2, cw, 2, L([126, 122, 130], P));
        for (r = 0; r < wallH - 2; r += 3) {
            var rh = Math.min(3, wallH - 2 - r);
            rect(ctx, x - half, wy + r, cw, rh, logC);
            rect(ctx, x - half, wy + r, cw, 1, logL);
            if (rh >= 2) rect(ctx, x - half, wy + r + rh - 1, cw, 1, logD);
            rect(ctx, x + half - 6, wy + r, 6, rh, css(mul(log, 0.84)));
            var ov = r % 6 === 0 ? 2 : 1;
            rect(ctx, x - half - ov, wy + r, 2, rh, logL);
            rect(ctx, x + half - 2 + ov, wy + r, 2, rh, logD);
        }

        // Hastial (triángulo de troncos) y ventanita redonda del tapanco.
        for (r = 0; r < roofH; r++) {
            var hw = Math.round((r + 1) * half / roofH), ry = wy - roofH + r;
            rect(ctx, x - hw, ry, hw * 2 + 1, 1, r % 3 === 0 ? logL : (r % 3 === 2 ? logD : logC));
        }
        disc(ctx, x, wy - Math.round(roofH * 0.45), 4, roofD);
        disc(ctx, x, wy - Math.round(roofH * 0.45), 3, glass);
        rect(ctx, x, wy - Math.round(roofH * 0.45) - 3, 1, 7, roofD);
        rect(ctx, x - 3, wy - Math.round(roofH * 0.45), 7, 1, roofD);
        if (on) glow(ctx, x, wy - Math.round(roofH * 0.45), 7, "#ffc870", 0.25 * Math.max(0.4, P.night));

        // Chimenea de piedra detrás del alero.
        var stone = lit([146, 140, 144], P);
        rect(ctx, C.chx - 3, C.chy, 7, wy - C.chy - 4, css(stone));
        rect(ctx, C.chx + 2, C.chy, 2, wy - C.chy - 4, css(mul(stone, 0.78)));
        for (k = C.chy + 2; k < wy - 5; k += 3) {
            rect(ctx, C.chx - 3, k, 7, 1, css(mul(stone, 0.75)));
            rect(ctx, C.chx - 2 + (k % 2) * 3, k - 2, 1, 2, css(mul(stone, 0.75)));
        }
        rect(ctx, C.chx - 4, C.chy - 2, 9, 2, snow);
        rect(ctx, C.chx + 1, C.chy - 1, 4, 1, snowS);

        // Techo de dos aguas con vigas, gruesa capa de nieve y carámbanos.
        for (r = 0; r <= roofH + 2; r++) {
            var hh = Math.round(r * (half + eave) / roofH), ry2 = wy - roofH + r;
            rect(ctx, x - hh - 1, ry2, 4, 2, roofD);
            rect(ctx, x + hh - 2, ry2, 4, 2, roofD);
            rect(ctx, x - hh - 1, ry2 - 3, 5, 3, snow);
            rect(ctx, x + hh - 3, ry2 - 3, 5, 3, snowS);
            rect(ctx, x + hh - 2, ry2 - 3, 3, 1, snow);
            if (r > 4 && r % 4 === 0) {
                var ic = 2 + Math.floor(hash2(r, 19) * 3);
                rect(ctx, x - hh, ry2 + 2, 1, ic, L([214, 236, 252], P));
                rect(ctx, x + hh, ry2 + 2, 1, ic, L([196, 222, 244], P));
            }
        }
        rect(ctx, x - 2, wy - roofH - 4, 5, 3, snow);

        // Puerta central con corona navideña, escalón y dos faroles de porche.
        var door = lit([136, 56, 46], P);
        rect(ctx, x - 5, y - 16, 11, 16, roofD);
        rect(ctx, x - 4, y - 15, 9, 15, css(door));
        for (k = x - 2; k <= x + 3; k += 2) rect(ctx, k, y - 15, 1, 15, css(mul(door, 0.78)));
        rect(ctx, x + 3, y - 8, 1, 1, L([238, 194, 78], P));
        drawWreath(ctx, x, y - 11, P);
        rect(ctx, x - 7, y - 17, 15, 1, roofD);
        rect(ctx, x - 7, y - 18, 15, 1, snow);
        rect(ctx, x - 7, y - 1, 15, 2, L([142, 138, 146], P));
        for (var side = -1; side <= 1; side += 2) {
            var lx = x + side * 8;
            rect(ctx, lx, y - 14, 2, 3, L([40, 38, 48], P));
            rect(ctx, lx, y - 13, 2, 2, on ? "#ffe296" : L([196, 200, 194], P));
            if (on) glow(ctx, lx + 1, y - 12, 6, "#ffc870", 0.25 * Math.max(0.4, P.night));
        }

        // Ventanas con cortinas rojas, jardinera nevada y moño.
        var wxs = [x - 23, x + 12];
        for (var i = 0; i < wxs.length; i++) {
            var vx = wxs[i], vy = y - 16;
            rect(ctx, vx - 1, vy - 1, 14, 11, roofD);
            rect(ctx, vx, vy, 12, 9, glass);
            rect(ctx, vx, vy, 12, 3, glassHi);
            rect(ctx, vx, vy, 2, 9, L([196, 56, 56], P));
            rect(ctx, vx + 10, vy, 2, 9, L([196, 56, 56], P));
            rect(ctx, vx + 6, vy, 1, 9, roofD);
            rect(ctx, vx, vy + 4, 12, 1, roofD);
            rect(ctx, vx - 2, vy + 10, 16, 2, logD);
            rect(ctx, vx - 2, vy + 9, 16, 1, snow);
            rect(ctx, vx + 5, vy - 2, 3, 1, L([206, 44, 54], P));
            if (on) {
                glow(ctx, vx + 6, vy + 4, 10, "#ffc470", 0.24 * Math.max(0.4, P.night));
                ctx.globalAlpha = 0.14 * Math.max(0.35, P.night);
                ell(ctx, vx + 6, y + 3, 10, 3, "#ffd480");
                ctx.globalAlpha = 1;
            }
        }
        // Montoncitos de nieve contra los muros.
        for (k = x - half - 3; k <= x + half + 3; k++) {
            if (k >= x - 8 && k <= x + 8) continue;
            var nh = 2 + Math.floor(hash2(k >> 1, 31) * 3);
            rect(ctx, k, y - nh + 1, 1, nh, k > x + half - 8 ? snowS : snow);
        }
    }

    // Trineo rojo y dorado cargado con regalos apilados.
    function drawGiftSleigh(ctx, s, P) {
        var x = s.x, y = s.y;
        var gold = L([224, 178, 66], P), goldD = L([166, 120, 44], P);
        var red = L([204, 42, 54], P), redD = L([142, 26, 44], P), redL = L([238, 86, 82], P);
        // Patines curvos.
        rect(ctx, x, y, 24, 1, goldD);
        rect(ctx, x + 23, y - 1, 2, 1, gold); rect(ctx, x + 25, y - 2, 1, 1, gold);
        rect(ctx, x + 24, y - 4, 2, 2, gold);
        rect(ctx, x + 4, y - 3, 1, 3, goldD); rect(ctx, x + 12, y - 3, 1, 3, goldD); rect(ctx, x + 20, y - 3, 1, 3, goldD);
        // Caja y respaldo curvo.
        rect(ctx, x + 1, y - 8, 22, 5, red);
        rect(ctx, x + 1, y - 12, 7, 5, red);
        rect(ctx, x, y - 13, 4, 3, redL);
        rect(ctx, x + 15, y - 8, 8, 5, redD);
        rect(ctx, x + 1, y - 4, 22, 1, gold);
        rect(ctx, x + 8, y - 8, 15, 1, gold);
        // Regalos apilados.
        drawGift(ctx, x + 8, y - 8, 6, 5, [66, 118, 206], [248, 222, 120], P);
        drawGift(ctx, x + 15, y - 8, 6, 6, [68, 162, 102], [216, 48, 58], P);
        drawGift(ctx, x + 11, y - 13, 6, 4, [238, 196, 72], [206, 44, 54], P);
    }

    function drawCabana(ctx, w, P, t) {
        var W = w.W, H = w.H, yS = w.yS, hour = P.hour, i, k;
        ctx.clearRect(0, 0, W, H);
        var snow = lit(SNOW, P), snowS = lit(SNOWS, P), snC = css(snow), snSC = css(snowS);

        // Cordillera alpina, bosque lejano y casitas en la ladera.
        drawSnowRanges(ctx, w, P, yS, w.farCabins);

        // Suelo nevado del claro con ondulaciones y huellas.
        rect(ctx, 0, yS, W, H - yS, snC);
        rect(ctx, 0, yS, W, 2, css(mix(snow, snowS, 0.45)));
        for (i = 0; i < w.flakes.length; i++) rect(ctx, w.flakes[i].x, w.flakes[i].y, 2, 1, snSC);
        for (i = 0; i < w.footprints.length; i++) {
            var fp = w.footprints[i];
            rect(ctx, fp.x, fp.y, 2, 1, css(mul(snowS, 0.86)));
        }

        // Pinos del claro detrás de la cabaña.
        for (i = 0; i < w.pines.length; i++) if (w.pines[i].y <= w.cabin.y) drawPine(ctx, w.pines[i].x, w.pines[i].y, w.pines[i].h, P, 0.06);

        // Leñera bajo tejadillo nevado junto a la cabaña.
        var wp = w.woodpile, wd = L([126, 82, 50], P), wdl = L([204, 162, 114], P), wdd = L([84, 52, 36], P);
        for (var row = 0; row < 3; row++)
            for (k = 0; k < 4 - (row % 2); k++) {
                var lx = wp.x + k * 3 + (row % 2), ly = wp.y - 3 - row * 3;
                rect(ctx, lx, ly, 3, 3, wd);
                rect(ctx, lx + 1, ly + 1, 1, 1, wdl);
            }
        rect(ctx, wp.x - 1, wp.y - 11, 14, 1, wdd);
        rect(ctx, wp.x - 1, wp.y - 13, 14, 2, snC);

        // Cabaña de troncos.
        drawSnowCabin(ctx, w, P, hour);

        // Pino decorado con regalos al pie.
        drawPine(ctx, w.dtree.x, w.dtree.y, w.dtree.h, P, 0);
        for (i = 0; i < w.dtree.gifts.length; i++) {
            var gf = w.dtree.gifts[i];
            drawGift(ctx, gf.x, w.dtree.y + 1, gf.w, gf.h, gf.col, gf.rib, P);
        }

        // Pinos del claro delante de la línea de la cabaña.
        for (i = 0; i < w.pines.length; i++) if (w.pines[i].y > w.cabin.y) drawPine(ctx, w.pines[i].x, w.pines[i].y, w.pines[i].h, P, 0.04);

        // Trineo con regalos.
        drawGiftSleigh(ctx, w.psleigh, P);

        // Cerca rústica de troncos nevados en la parte baja y farol con moño.
        var fy = w.fenceY, postC = L([132, 86, 54], P), postD = L([90, 56, 38], P), railC = L([158, 108, 68], P);
        for (i = 0; i < w.fencePosts.length; i++) {
            var px = w.fencePosts[i];
            if (i + 1 < w.fencePosts.length && w.fencePosts[i + 1] - px <= 34) {
                var nx = w.fencePosts[i + 1];
                for (k = 0; k < 2; k++) {
                    var ry = fy - (k === 0 ? 10 : 5);
                    rect(ctx, px + 2, ry, nx - px - 2, 2, railC);
                    rect(ctx, px + 2, ry - 1, nx - px - 2, 1, snC);
                }
            }
            rect(ctx, px, fy - 13, 3, 13, postC);
            rect(ctx, px + 2, fy - 13, 1, 13, postD);
            rect(ctx, px - 1, fy - 14, 5, 1, snC);
        }
        drawLanternPost(ctx, w.lanternX, fy + 2, 24, P, true);
    }

    function drawCabanaFront(ctx, w, P) {
        var H = w.H, i, sn = css(lit(SNOW, P)), snS = css(lit(SNOWS, P));
        for (i = 0; i < w.drifts.length; i++) disc(ctx, w.drifts[i].x, H + 3, w.drifts[i].r, snS);
        for (i = 0; i < w.drifts.length; i++) disc(ctx, w.drifts[i].x - 1, H + 3, w.drifts[i].r - 1, sn);
        for (i = 0; i < w.bigPines.length; i++) drawPine(ctx, w.bigPines[i].x, w.bigPines[i].y, w.bigPines[i].h, P, 0);
    }

    function drawCabanaAmbient(ctx, w, P, t) {
        var C = w.cabin;
        // Humo cálido de la chimenea de piedra.
        drawSmoke(ctx, P, C.chx, C.chy - 2, t, 0.8, 1.0);
        // Foquitos de la cabaña y del pino decorado.
        bulbList(ctx, w, w.cbulbs, P, t, 0);
        bulbList(ctx, w, w.dtree.bulbs, P, t, 200);
        // Estrella del pino decorado.
        var tx = w.dtree.x, top = w.dtree.y - w.dtree.h, nk = P.night > 0.3;
        var st = OPT.noFlash ? 0.85 : 0.65 + 0.35 * Math.sin(t * 3);
        if (nk || w.burst > 0) glow(ctx, tx, top - 1, 5, "#fff0a0", 0.25 * st + (w.burst > 0 ? 0.2 : 0));
        var sc = nk ? "#fff4b0" : L([238, 198, 76], P);
        rect(ctx, tx - 1, top - 2, 3, 3, sc); rect(ctx, tx, top - 3, 1, 5, sc); rect(ctx, tx - 2, top - 1, 5, 1, sc);
        // Destello suave de la chimenea encendida en la ventana izquierda.
        if ((cabinLit(P.hour) || P.night > 0.25) && (!OPT.noFlash || w.fireBoost > 0)) {
            var flk = OPT.noFlash ? 0.25 : 0.14 + 0.14 * hash2(Math.floor(t * 4), 71);
            ctx.globalAlpha = flk + (w.fireBoost > 0 ? 0.22 : 0);
            rect(ctx, C.x - 21, C.y - 14, 8, 5, "#ff9642");
            ctx.globalAlpha = 1;
        }
    }

    function drawCardinal(ctx, c, P, t) {
        var x = Math.round(c.x), y = Math.round(c.y), d = c.dir;
        var red = L([222, 42, 52], P), redD = L([156, 26, 40], P), beak = L([246, 168, 56], P), blk = L([30, 24, 28], P);
        if (c.fly > 0) {
            var up = Math.floor(t * 14) % 2 === 0;
            rect(ctx, x - 2, y - 1, 5, 2, red);
            rect(ctx, x - 1, up ? y - 3 : y + 1, 3, 2, redD);
            rect(ctx, d > 0 ? x + 3 : x - 3, y - 1, 1, 1, beak);
            return;
        }
        var bob = Math.floor(t * 2.5) % 4 === 0 ? 1 : 0;
        // Cola, cuerpo, ala, cresta y pico.
        rect(ctx, d > 0 ? x - 4 : x + 2, y - 2 + bob, 3, 1, redD);
        rect(ctx, x - 2, y - 3, 5, 3, red);
        rect(ctx, x - 1, y - 2, 3, 2, redD);
        rect(ctx, d > 0 ? x + 1 : x - 2, y - 5, 2, 2, red);
        rect(ctx, d > 0 ? x + 1 : x - 1, y - 6, 1, 1, red);     // copete
        rect(ctx, d > 0 ? x + 2 : x - 2, y - 4, 1, 1, blk);     // antifaz
        rect(ctx, d > 0 ? x + 3 : x - 3, y - 4, 1, 1, beak);    // pico
        if (c.sing > 0) {
            var ny = y - 8 - Math.round((1.5 - c.sing) * 4);
            rect(ctx, x + d * 3, ny, 1, 2, "#fff4b0");
            rect(ctx, x + d * 3 + 1, ny, 1, 1, "#fff4b0");
        }
    }

    function stepCabana(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i, j;
        w.clk = (w.clk || 0) + dt;
        if (w.burst > 0) w.burst -= dt;
        if (w.fireBoost > 0) w.fireBoost -= dt;
        if (w.snowman.wave > 0) w.snowman.wave -= dt;
        if (w.psleigh.spark > 0) w.psleigh.spark -= dt;

        for (i = 0; i < w.people.length; i++) if (!w.people[i].nv) { w.people[i].nv = 1; winterize(w, w.people[i], R); }

        // Venados que entran a pastar en el claro nevado.
        var deerCnt = 0, rabCnt = 0;
        for (i = 0; i < w.critters.length; i++) {
            if (w.critters[i].kind === "deer") deerCnt++;
            else if (w.critters[i].kind === "nv_rabbit") rabCnt++;
        }
        T.deer -= dt;
        if (T.deer <= 0) {
            T.deer = 24 + R() * 44;
            if (P.rain < 0.6 && deerCnt === 0) {
                var dir = R() < 0.5 ? 1 : -1, n = 1 + (R() < 0.45 ? 1 : 0);
                var y0 = Math.min(w.fenceY - 5, w.cabin.y + 10 + R() * Math.max(4, w.fenceY - w.cabin.y - 16));
                for (j = 0; j < n; j++)
                    w.critters.push({ kind: "deer", x: dir > 0 ? -12 - j * 14 : W + 12 + j * 14, y: Math.round(y0 + j * 3),
                        dir: dir, state: "walk", tx: clamp(w.hero + (R() - 0.5) * Math.min(110, W * 0.6), 16, W - 16) - dir * j * 14,
                        tm: 45 + R() * 55, dist: 0, buck: j === 0 && R() < 0.7, look: 0 });
            }
        }

        // Conejos de nieve.
        T.rabbit -= dt;
        if (T.rabbit <= 0) {
            T.rabbit = 12 + R() * 20;
            if (rabCnt < 2) {
                var rd = R() < 0.5 ? 1 : -1;
                var ry = Math.min(w.fenceY - 3, w.cabin.y + 8 + R() * Math.max(4, w.fenceY - w.cabin.y - 12));
                w.critters.push({ kind: "nv_rabbit", x: rd > 0 ? -6 : W + 6, y: Math.round(ry), dir: rd,
                    state: "hop", tm: 1.2 + R() * 2, hop: 0, seed: Math.floor(R() * 999) });
            }
        }

        // Actualizar venados y conejos.
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (c.kind === "deer") {
                c.tm -= dt;
                if (c.state !== "run") {
                    for (j = 0; j < w.people.length; j++) {
                        var q = w.people[j];
                        if (Math.abs(q.x - c.x) < 24 && Math.abs(q.y - c.y) < 12) { c.state = "run"; c.dir = q.x < c.x ? 1 : -1; break; }
                    }
                }
                if (c.state === "walk") {
                    c.x += c.dir * 5 * dt; c.dist += 5 * dt;
                    if (c.tm > 0 && (c.dir > 0 ? c.x >= c.tx : c.x <= c.tx)) { c.state = "graze"; c.look = 2 + R() * 4; }
                } else if (c.state === "graze") {
                    c.look -= dt;
                    if (c.look <= 0) {
                        if (c.tm <= 0) { c.state = "walk"; c.tx = c.dir > 0 ? W + 36 : -36; }
                        else { c.state = R() < 0.35 ? "walk" : "graze"; c.up = R() < 0.45; c.look = 1.5 + R() * 3.5; c.tx = clamp(c.x + c.dir * (8 + R() * 14), 14, W - 14); }
                    }
                } else if (c.state === "run") {
                    c.x += c.dir * 32 * dt; c.dist += 32 * dt;
                }
                if (c.x < -45 || c.x > W + 45) w.critters.splice(i, 1);
            } else if (c.kind === "nv_rabbit") {
                c.tm -= dt;
                if (c.state !== "run") {
                    for (j = 0; j < w.people.length; j++) {
                        var q2 = w.people[j];
                        if (Math.abs(q2.x - c.x) < 16 && Math.abs(q2.y - c.y) < 10) { c.state = "run"; c.dir = q2.x < c.x ? 1 : -1; c.tm = 1.6; break; }
                    }
                }
                if (c.state === "sit") {
                    if (c.tm <= 0) {
                        if (R() < 0.35) c.dir = -c.dir;
                        c.state = "hop"; c.tm = 0.8 + R() * 1.4; c.hop = 0;
                    }
                } else if (c.state === "hop") {
                    c.hop += dt * 3.2; c.x += c.dir * 10 * dt;
                    if (c.x < 10) c.dir = 1; else if (c.x > W - 10) c.dir = -1;
                    if (c.tm <= 0) { c.state = "sit"; c.tm = 1.5 + R() * 3.5; c.hop = 0; }
                } else if (c.state === "run") {
                    c.hop += dt * 6; c.x += c.dir * 28 * dt;
                    if (c.tm <= 0) { c.state = "sit"; c.tm = 1.5 + R() * 2; c.hop = 0; }
                }
                if (c.x < -25 || c.x > W + 25) w.critters.splice(i, 1);
            }
        }

        // Cardenal rojo sobre la cerca: canta de vez en cuando y vuela de un poste a otro.
        var cd = w.cardinal;
        if (cd.sing > 0) cd.sing -= dt;
        if (cd.fly > 0) {
            cd.fly = Math.max(0, cd.fly - dt * 1.1);
            var u = 1 - cd.fly;
            cd.x = cd.sx + (cd.tx - cd.sx) * u;
            cd.y = cd.sy + (cd.ty - cd.sy) * u - Math.sin(u * Math.PI) * 14;
            if (cd.fly === 0) cd.sing = 1.2;
        } else {
            cd.tm -= dt;
            if (cd.tm <= 0) {
                cd.tm = 10 + R() * 18;
                if (R() < 0.45 && w.fencePosts.length > 1) hopCardinal(w, R);
                else { cd.dir = -cd.dir; cd.sing = 1.2; }
            }
        }

        stepClouds(w.puffs, dt);
        stepSleighNight(w, dt, P);
    }

    function hopCardinal(w, R) {
        var cd = w.cardinal;
        if (w.fencePosts.length < 2) { cd.sing = 1.4; return; }
        var ni = cd.pi;
        for (var k = 0; k < 5 && ni === cd.pi; k++) ni = Math.floor(R() * w.fencePosts.length);
        cd.sx = cd.x; cd.sy = cd.y;
        cd.pi = ni;
        cd.tx = w.fencePosts[ni] + 1; cd.ty = w.fenceY - 13;
        cd.dir = cd.tx >= cd.sx ? 1 : -1;
        cd.fly = 1;
    }

    function drawCabanaLife(ctx, w, P, t) {
        // Muñeco de nieve (se anima cuando saluda al tocarlo).
        drawSnowman(ctx, w.snowman.x, w.snowman.y, P, w.snowman.wave, t);
        // Chispas doradas sobre el trineo con regalos al tocarlo.
        if (w.psleigh.spark > 0) {
            var sp = w.psleigh, n = OPT.noFlash ? 4 : 8;
            for (var k = 0; k < n; k++) {
                var sx = sp.x + 5 + Math.round(hash2(k, Math.floor(t * (OPT.noFlash ? 1 : 8))) * 16);
                var sy = sp.y - 10 - Math.round((1.8 - sp.spark) * 5 + hash2(k + 20, Math.floor(t * 6)) * 8);
                rect(ctx, sx, sy, 1, 1, k % 2 ? "#fff4b0" : "#ffd060");
            }
        }
        drawCardinal(ctx, w.cardinal, P, t);
        drawCloudPuffs(ctx, w.puffs, P);
        drawVillageLife(ctx, w, P, t);
    }

    function pokeCabana(w, x, y) {
        var R = Math.random, C = w.cabin;
        // Cardenal rojo en la cerca.
        if (Math.abs(x - w.cardinal.x) < 8 && Math.abs(y - (w.cardinal.y - 2)) < 8) {
            hopCardinal(w, R);
            return "cardinal";
        }
        // Muñeco de nieve.
        if (Math.abs(x - w.snowman.x) < 9 && y >= w.snowman.y - 29 && y <= w.snowman.y + 2) {
            w.snowman.wave = 2.4;
            for (var k = 0; k < 5; k++) w.puffs.push({ x: w.snowman.x + (R() - 0.5) * 10, y: w.snowman.y - 22, vx: (R() - 0.5) * 14, vy: -10 - R() * 10, r: 1.2, life: 1.2, max: 1.2, grow: 0.5 });
            return "snowman";
        }
        // Trineo con regalos.
        if (x >= w.psleigh.x - 2 && x <= w.psleigh.x + 28 && y >= w.psleigh.y - 18 && y <= w.psleigh.y + 2) {
            w.psleigh.spark = 1.8;
            return "sleigh";
        }
        // Pino decorado.
        var T = w.dtree;
        if (Math.abs(x - T.x) < 12 && y >= T.y - T.h - 4 && y <= T.y + 2) {
            w.lightMode = (w.lightMode + 1) % 4;
            w.burst = 0.6;
            return "tree";
        }
        // Chimenea de la cabaña: aviva el fuego y suelta bocanadas de humo.
        if (Math.abs(x - C.chx) < 8 && y >= C.chy - 6 && y <= C.y - C.wallH) {
            w.fireBoost = 3.0;
            for (var j = 0; j < 7; j++) w.puffs.push({ x: C.chx + (R() - 0.5) * 3, y: C.chy - 2 - j * 1.5, vx: 3 + R() * 5, vy: -9 - R() * 7, r: 1.6 + R(), life: 2.8 + R(), max: 3.8, grow: 1.6 });
            return "chimney";
        }
        // Cabaña (aleros/ventanas): cambia patrón de foquitos y aviva la chimenea.
        if (Math.abs(x - C.x) <= C.half + 5 && y >= C.y - C.wallH - C.roofH - 4 && y <= C.y + 2) {
            w.lightMode = (w.lightMode + 1) % 4;
            w.burst = 0.6;
            w.fireBoost = 2.0;
            return "cabin";
        }
        return null;
    }

    SCENES.cabana_nevada = {
        create: createCabana, draw: drawCabana, front: drawCabanaFront, ambient: drawCabanaAmbient,
        step: stepCabana, life: drawCabanaLife, poke: pokeCabana
    };

    // ======================================================================
    // ---------- escena: tren navideño ----------
    // Tren de vapor con foquitos, faro luminoso y vagones iluminados cruzando un viaducto de piedra
    // con arcos sobre un valle alpino nevado y un pueblito con niños y trineo mirándolo pasar.
    // ======================================================================

    var TRAIN_LEN = 252;    // locomotora (46) + ténder (20) + 4 vagones (42 c/u) + acoples
    var ALPINE_COLS = ["#c64c56", "#e0b868", "#5c8cc0", "#6aa880", "#d88a56", "#a870a0"];
    var ALPINE_ROOFS = ["#6a363e", "#5a4034", "#3c4e6a", "#3c5a4a"];

    function createTren(W, H, seed, opts) {
        var R = rng(seed || 29), i, x, y, k;
        var w = baseWorld(W, H, opts, "tren_navideno");
        w.alwaysSnow = true;
        w.minSnow = 0.85;
        w.yTrack = Math.round(H * 0.5);       // rieles sobre el viaducto
        w.yVal = Math.round(H * 0.71);        // fondo del valle visto por los arcos
        w.yS = Math.round(H * 0.8);           // piso del pueblito nevado
        w.yW = w.yVal; w.base = w.yTrack; w.axis = w.yTrack;
        w.yP = w.yS + 4;
        w.ground = w.yP;
        w.crowd = 9;
        w.hero = Math.round(W * 0.5);

        // Cordilleras alpinas detrás del viaducto.
        w.ranges = [
            makeRidge(R, W, w.yVal, H * 0.42, H * 0.22, Math.round(W / 120) + 2, 0.78, 2.3),
            makeRidge(R, W, w.yVal, H * 0.16, H * 0.06, Math.round(W / 90) + 2, 0.36, 1.2)
        ];
        var hi = w.yVal;
        for (x = 0; x < W; x++) hi = Math.min(hi, w.ranges[0][x]);
        w.snowLine = Math.round(hi + (w.yVal - hi) * 0.42);
        w.ridgePines = [];
        for (x = ri(R, -3, 2); x < W + 4; x += ri(R, 3, 6)) w.ridgePines.push({ x: x, h: ri(R, 6, 11) });

        // Bosquecito nevado y lucecitas lejanas en el valle que se ven a través de los arcos.
        w.valPines = [];
        for (x = ri(R, 2, 8); x < W; x += ri(R, 7, 13)) w.valPines.push({ x: x, y: w.yVal + ri(R, 1, 7), h: ri(R, 8, 15) });
        w.valLights = [];
        for (i = 0; i < Math.max(4, Math.round(W / 45)); i++)
            w.valLights.push({ x: ri(R, 8, W - 8), y: w.yVal + ri(R, 2, Math.max(3, w.yS - w.yVal - 4)), seed: ri(R, 0, 999) });

        // Viaducto de piedra: un arco grande centrado exactamente en w.hero.
        var archH = Math.max(24, w.yS - w.yTrack - 12);
        var rad = clamp(Math.round(archH * 0.44), 19, 28);
        var pierW = 12, span = rad * 2 + pierW;
        // Primer pilar a la izquierda de (w.hero - span/2), repetido hacia ambos lados.
        var p0 = Math.round(w.hero - span / 2);
        while (p0 > -span) p0 -= span;
        w.viaduct = { rad: rad, pierW: pierW, span: span, springY: w.yTrack + 12 + rad, piers: [] };
        for (x = p0; x < W + span; x += span) w.viaduct.piers.push(x);

        // Guirnaldas de foquitos colgando de pilar a pilar bajo la cornisa del viaducto.
        w.vcords = [];
        w.vbulbs = [];
        for (i = 0; i + 1 < w.viaduct.piers.length; i++) {
            var a = w.viaduct.piers[i], b = w.viaduct.piers[i + 1];
            w.vcords.push([a, w.yTrack + 9, b, w.yTrack + 9, 5]);
            cordBulbs(w.vbulbs, a, w.yTrack + 9, b, w.yTrack + 9, 5, 5, i * 2);
        }

        // Casas nevadas del pueblo a izquierda y derecha del claro central.
        w.houses = [];
        w.hbulbs = [];
        var clearHalf = W >= 220 ? 54 : 36;
        function addHouses(xStart, xEnd) {
            for (var hx = xStart; hx < xEnd; ) {
                var hw = ri(R, 28, 38);
                if (hw % 2) hw++;
                if (hx + hw > xEnd + 8) break;
                var wallH = ri(R, 18, 26), roofH = Math.round(hw * 0.42);
                var hs = { x: hx, y: w.yS + ri(R, 1, 5), w: hw, wallH: wallH, roofH: roofH,
                    col: rgb(pick(R, ALPINE_COLS)), roof: rgb(pick(R, ALPINE_ROOFS)),
                    wreath: R() < 0.7, chimney: ri(R, 5, hw - 8), seed: ri(R, 0, 9999) };
                w.houses.push(hs);
                var top = hs.y - hs.wallH;
                for (var bx = hx - 2; bx <= hx + hw + 2; bx += 4)
                    w.hbulbs.push({ x: bx, y: top + 1, c: Math.abs(bx + hs.seed) % BULB_COLS.length });
                hx += hw + ri(R, 4, 10);
            }
        }
        if (W >= 200) {
            addHouses(-8, w.hero - clearHalf);
            addHouses(w.hero + clearHalf, W + 8);
        } else {
            // Pantalla angosta (teléfono vertical): casitas asomando en los bordes para enmarcar el claro.
            w.houses.push({ x: -16, y: w.yS + 3, w: 32, wallH: 22, roofH: 13, col: rgb(ALPINE_COLS[0]), roof: rgb(ALPINE_ROOFS[0]), wreath: true, chimney: 22, seed: 101 });
            w.houses.push({ x: W - 16, y: w.yS + 3, w: 32, wallH: 22, roofH: 13, col: rgb(ALPINE_COLS[3]), roof: rgb(ALPINE_ROOFS[3]), wreath: true, chimney: 6, seed: 202 });
            for (i = 0; i < w.houses.length; i++) {
                var hs0 = w.houses[i], top0 = hs0.y - hs0.wallH;
                for (x = Math.max(0, hs0.x); x <= Math.min(W - 1, hs0.x + hs0.w); x += 4)
                    w.hbulbs.push({ x: x, y: top0 + 1, c: x % BULB_COLS.length });
            }
        }

        // Pinos nevados con foquitos flanqueando el claro central.
        w.pines = [];
        w.tbulbs = [];
        var pxList = [w.hero - clearHalf + 8, w.hero + clearHalf - 8];
        if (W >= 320) pxList.push(w.hero - clearHalf + 22, w.hero + clearHalf - 22);
        for (i = 0; i < pxList.length; i++) {
            var ptx = clamp(pxList[i], 6, W - 6), pth = i < 2 ? ri(R, 28, 36) : ri(R, 18, 24);
            var pty = w.yS + 5 + (i % 2) * 2;
            w.pines.push({ x: ptx, y: pty, h: pth, lit: i < 2 });
            if (i < 2) {
                for (k = 0; k < 12; k++) {
                    var u = 0.2 + R() * 0.68, hw3 = Math.max(1, Math.round(u * pth * 0.25));
                    w.tbulbs.push({ x: Math.round(ptx + (R() * 2 - 1) * hw3), y: Math.round(pty - pth + u * pth * 0.88), c: (k + i * 2) % BULB_COLS.length });
                }
            }
        }

        // Farol del claro, muñeco de nieve y trineo de madera.
        w.lamps = [clamp(w.hero + (W >= 220 ? 36 : 28), 10, W - 10)];
        if (W >= 340) w.lamps.push(clamp(w.hero - 96, 12, W - 12), clamp(w.hero + 96, 12, W - 12));
        w.snowman = { x: clamp(w.hero + 18, 12, W - 12), y: w.yS + 10, wave: 0 };
        w.sled = { x: clamp(w.hero - 3, 10, W - 20), y: w.yS + 9 };

        // Textura de nieve y montoncitos del primer plano.
        w.flakes = [];
        for (i = 0; i < Math.round(W * (H - w.yS) / 48); i++) w.flakes.push({ x: ri(R, 0, W - 1), y: ri(R, w.yS + 1, H - 1) });
        w.drifts = [];
        for (x = ri(R, -6, 6); x < W + 8; x += ri(R, 20, 48)) w.drifts.push({ x: x, r: ri(R, 4, 7) });

        // Carriles del pueblo para los paseantes.
        w.lanes = [];
        for (y = w.yS + 13; y < H - 3; y += 6) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        // Silueta contra el cielo: montañas y viaducto.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x], w.yTrack));

        genSky(w, R);
        initLife(w, R);
        w.snowCover = 0.9;
        w.rainChance = 0.32;
        w.critters = [];
        w.steam = [];
        w.puffs = [];
        w.sleigh = null;
        w.lightMode = 0;
        w.burst = 0;
        w.timers.sleigh = 95;

        // El Tren Navideño: arranca entrando por la derecha rumbo a la izquierda (a 30 s cruza justo al centro).
        var startX = W >= 300 ? Math.round(W * 0.98) : Math.round(W * 0.85);
        w.train = { x: startX, dir: -1, speed: 10, dist: 0, wait: 0, smokeT: 0, whistle: 0,
            cars: [
                { col: [198, 42, 54], trim: [236, 190, 74], seed: 11 },
                { col: [40, 114, 78], trim: [236, 190, 74], seed: 22 },
                { col: [198, 42, 54], trim: [236, 190, 74], seed: 33 },
                { col: [40, 114, 78], trim: [236, 190, 74], seed: 44 }
            ]
        };

        // Dos niños abrigados en el claro mirando pasar el tren.
        var k1 = newWalker(w, clamp(w.hero - 18, 10, W - 20), w.yS + 9, 1, 0, true, R);
        k1.top = [58, 118, 196]; k1.scarf = [244, 214, 80]; k1.watcher = true;
        var k2 = newWalker(w, clamp(w.hero - 10, 14, W - 14), w.yS + 10, 1, 0, true, R);
        k2.top = [204, 64, 82]; k2.scarf = [244, 244, 248]; k2.watcher = true;
        w.critters.push(k1, k2);
        return w;
    }

    function drawAlpineHouse(ctx, h, P, hour) {
        var x = h.x, y = h.y, wd = h.w, top = y - h.wallH, nk = P.night > 0.32, r, i, k;
        var wall = lit(h.col, P), roof = lit(h.roof, P);
        var sn = css(lit(SNOW, P)), snS = css(lit(SNOWS, P));
        rect(ctx, x, top, wd, h.wallH, css(wall));
        rect(ctx, x + wd - 3, top, 3, h.wallH, css(mul(wall, 0.8)));
        // Ventanas con marco blanco y luz cálida.
        var n = Math.max(1, Math.floor((wd - 8) / 11)), gap = (wd - n * 6) / (n + 1);
        var rows = h.wallH >= 22 ? 2 : 1;
        for (var f = 0; f < rows; f++) {
            for (i = 0; i < n; i++) {
                var wx = Math.round(x + gap + i * (6 + gap)), wy = top + 4 + f * 9;
                var on = nk && hash2(h.seed + i * 7 + f * 19, Math.floor(hour * 2)) < occupancy(hour) + 0.3;
                rect(ctx, wx - 1, wy - 1, 8, 7, L([240, 236, 228], P));
                rect(ctx, wx, wy, 6, 5, on ? "#ffd078" : css(mix(lit([84, 106, 138], P), P.hor, 0.3)));
                rect(ctx, wx + 3, wy, 1, 5, L([240, 236, 228], P));
                rect(ctx, wx, wy + 2, 6, 1, L([240, 236, 228], P));
                rect(ctx, wx - 1, wy + 6, 8, 1, sn);
                if (on) glow(ctx, wx + 3, wy + 2, 6, "#ffc870", 0.2 * P.night);
            }
        }
        // Chimenea y techo nevado a dos aguas con carámbanos.
        var chx = x + h.chimney, cht = top - h.roofH - 1;
        rect(ctx, chx, cht, 4, h.roofH, L([142, 82, 66], P));
        rect(ctx, chx - 1, cht - 1, 6, 1, sn);
        var cx = x + wd / 2 - 0.5;
        for (r = 0; r < h.roofH; r++) {
            var hw = Math.round((r + 1) * (wd / 2 + 3) / h.roofH), ry = top - h.roofH + r;
            var x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
            rect(ctx, x0, ry, x1 - x0 + 1, 1, css(mix(wall, roof, 0.2)));
            rect(ctx, x0, ry, 3, 1, css(roof)); rect(ctx, x1 - 2, ry, 3, 1, css(roof));
            rect(ctx, x0, ry - 1, 3, 1, sn); rect(ctx, x1 - 2, ry - 1, 3, 1, snS);
            if (r < 3) rect(ctx, x0, ry, x1 - x0 + 1, 1, r === 2 ? snS : sn);
        }
        rect(ctx, x - 3, top, wd + 6, 1, css(mul(roof, 0.72)));
        if (h.wreath) drawWreath(ctx, Math.round(cx), top - Math.round(h.roofH * 0.4), P);
        ctx.fillStyle = L([214, 236, 252], P);
        for (k = x - 2; k <= x + wd + 2; k += 3) if (hash2(k, h.seed) < 0.45) ctx.fillRect(k, top + 1, 1, 1 + Math.floor(hash2(k, h.seed + 3) * 3));
    }

    function drawTren(ctx, w, P, t) {
        var W = w.W, H = w.H, yT = w.yTrack, yS = w.yS, hour = P.hour, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var sn = lit(SNOW, P), snS = lit(SNOWS, P), snC = css(sn), snSC = css(snS);

        // Montañas alpinas y loma nevada al fondo.
        drawSnowRanges(ctx, w, P, w.yVal, null);

        // Valle nevado y bosque lejano visibles a través de los arcos del viaducto.
        var valSnow = css(mix(sn, P.haze, 0.28)), valSh = css(mix(snS, P.haze, 0.28));
        rect(ctx, 0, w.yVal, W, yS - w.yVal + 6, valSnow);
        for (i = 0; i < w.valPines.length; i++) drawPine(ctx, w.valPines[i].x, w.valPines[i].y, w.valPines[i].h, P, 0.28);
        if (P.night > 0.35) {
            for (i = 0; i < w.valLights.length; i++) {
                var vl = w.valLights[i];
                if (hash2(vl.seed, Math.floor(hour)) < 0.85) {
                    glow(ctx, vl.x, vl.y, 3, "#ffc870", 0.22 * P.night);
                    rect(ctx, vl.x, vl.y, 1, 1, "#ffe49c");
                }
            }
        }
        if (P.fog > 0.02) {
            ctx.fillStyle = css(P.fogc);
            for (y = w.yVal - 6; y < yS; y += 2) { ctx.globalAlpha = 0.38 * P.fog; ctx.fillRect(0, y, W, 2); }
            ctx.globalAlpha = 1;
        }

        // Viaducto de piedra con arcos de medio punto (dejando pasar el paisaje del valle).
        var V = w.viaduct, rad = V.rad, span = V.span, springY = V.springY, p0 = V.piers[0];
        var stone = lit([168, 160, 158], P), stL = css(mix(stone, [255, 255, 255], 0.16));
        var stM = css(stone), stD = css(mul(stone, 0.78)), stDD = css(mul(stone, 0.58));
        for (x = 0; x < W; x++) {
            var rel = ((x - p0) % span + span) % span;
            var halfP = V.pierW / 2;
            var inArch = rel > halfP && rel < span - halfP;
            var botY = yS + 4;
            if (inArch) {
                var dx = (rel - span / 2) / rad;
                if (Math.abs(dx) < 1) botY = Math.round(springY - rad * Math.sqrt(1 - dx * dx));
            }
            for (y = yT; y < botY; y++) {
                var mortar = ((y - yT) % 4 === 0) || ((x + Math.floor((y - yT) / 4) * 4) % 9 === 0);
                var col = mortar ? stD : (hash2(x >> 1, y >> 1) < 0.25 ? stL : stM);
                if (!inArch && rel <= halfP && rel >= halfP - 2) col = stDD;
                if (!inArch && rel >= span - halfP && rel <= span - halfP + 1) col = stL;
                rect(ctx, x, y, 1, 1, col);
            }
            // Dovelas del arco.
            if (inArch && botY > yT + 2) {
                rect(ctx, x, botY - 1, 1, 1, stDD);
                rect(ctx, x, botY - 2, 1, 1, (x % 4 === 0) ? stDD : stD);
                rect(ctx, x, botY - 3, 1, 1, stL);
            }
        }
        // Cornisa, pretil nevado, carámbanos y vías de acero.
        rect(ctx, 0, yT, W, 2, stL);
        rect(ctx, 0, yT + 2, W, 1, stD);
        rect(ctx, 0, yT + 7, W, 1, stL);
        rect(ctx, 0, yT + 8, W, 1, stDD);
        for (x = 0; x < W; x++) {
            var sh = 1 + Math.floor(hash2(x >> 1, 62) * 2);
            rect(ctx, x, yT - sh, 1, sh, snC);
            if (x % 17 === 4) rect(ctx, x, yT + 9, 1, 2 + Math.floor(hash2(x, 63) * 3), L([214, 236, 252], P));
        }
        rect(ctx, 0, yT - 2, W, 2, L([68, 64, 74], P));
        rect(ctx, 0, yT - 2, W, 1, L([176, 180, 194], P));
        // Faroles del viaducto sobre cada pilar (detrás del tren).
        for (i = 0; i < V.piers.length; i++) {
            var fx = V.piers[i];
            if (fx >= -4 && fx <= W + 4) drawLanternPost(ctx, fx, yT - 1, 14, P, false);
        }

        // Suelo nevado del pueblo en el primer plano.
        rect(ctx, 0, yS, W, H - yS, snC);
        rect(ctx, 0, yS, W, 1, valSh);
        for (i = 0; i < w.flakes.length; i++) rect(ctx, w.flakes[i].x, w.flakes[i].y, 2, 1, snSC);

        // Casas nevadas, pinos, faroles y trineo del pueblo.
        for (i = 0; i < w.houses.length; i++) drawAlpineHouse(ctx, w.houses[i], P, hour);
        for (i = 0; i < w.pines.length; i++) drawPine(ctx, w.pines[i].x, w.pines[i].y, w.pines[i].h, P, 0);
        for (i = 0; i < w.lamps.length; i++) drawLanternPost(ctx, w.lamps[i], yS + 7, 22, P, true);
        drawSled(ctx, w.sled.x, w.sled.y, P);
    }

    function drawTrenFront(ctx, w, P) {
        var H = w.H, i, sn = css(lit(SNOW, P)), snS = css(lit(SNOWS, P));
        for (i = 0; i < w.drifts.length; i++) disc(ctx, w.drifts[i].x, H + 3, w.drifts[i].r, snS);
        for (i = 0; i < w.drifts.length; i++) disc(ctx, w.drifts[i].x - 1, H + 3, w.drifts[i].r - 1, sn);
    }

    function drawTrenAmbient(ctx, w, P, t) {
        var i, cordC = L([42, 46, 44], P);
        // Guirnaldas de foquitos bajo el viaducto.
        for (i = 0; i < w.vcords.length; i++) { var c = w.vcords[i]; drawCord(ctx, c[0], c[1], c[2], c[3], c[4], cordC); }
        bulbList(ctx, w, w.vbulbs, P, t, 0);
        bulbList(ctx, w, w.hbulbs, P, t, 200);
        bulbList(ctx, w, w.tbulbs, P, t, 500);
        // Humo de las chimeneas de las casas del pueblo.
        for (i = 0; i < w.houses.length; i++) {
            var h = w.houses[i];
            if (h.x + h.chimney >= -4 && h.x + h.chimney <= w.W + 4)
                drawSmoke(ctx, P, h.x + h.chimney + 2, h.y - h.wallH - h.roofH - 3, t, 0.7, 0.75);
        }
    }

    // Dibuja el Tren Navideño (locomotora + ténder + 4 vagones iluminados) mirando hacia tr.dir (-1 o +1).
    function drawTrain(ctx, w, P, t) {
        var tr = w.train, d = tr.dir, y = w.yTrack - 2, nk = P.night > 0.25;
        if (tr.wait > 0) return;
        // Coordenada horizontal respecto a la trompa (tr.x): ox >= 0 va hacia atrás del tren.
        function rx(ox, ow) { return Math.round(d < 0 ? tr.x + ox : tr.x - ox - ow); }
        var iron = L([42, 44, 54], P), ironL = L([84, 88, 102], P), sn = css(lit(SNOW, P));
        var grn = L([44, 118, 82], P), grnL = L([78, 152, 108], P), grnD = L([28, 78, 58], P);
        var red = L([204, 42, 54], P), redL = L([238, 88, 84], P), redD = L([140, 26, 44], P);
        var gold = L([236, 190, 74], P), goldD = L([172, 126, 46], P);
        var wheelPh = tr.dist * 0.35;

        // --- Haz del faro delantero (al atardecer y de noche) ---
        if (P.night > 0.2 || tr.whistle > 0) {
            var hx = rx(2, 1), hy = y - 18, beamLen = 74, aBase = Math.max(P.night * 0.34, tr.whistle > 0 ? 0.35 : 0);
            ctx.fillStyle = "#fff4c0";
            for (var bi = 2; bi < beamLen; bi += 2) {
                var halfH = 1 + Math.round(bi * 0.11);
                ctx.globalAlpha = aBase * (1 - bi / beamLen) * (1 - bi / beamLen);
                ctx.fillRect(hx + d * bi, hy - halfH, 2, halfH * 2 + 1);
            }
            ctx.globalAlpha = 1;
        }

        // --- Locomotora de vapor (ox: 0..46) ---
        // Quitapiedras rojo.
        rect(ctx, rx(0, 6), y - 4, 6, 3, red);
        rect(ctx, rx(2, 4), y - 7, 4, 3, redD);
        // Caldera cilíndrica verde con bandas doradas y caja de humos.
        rect(ctx, rx(4, 28), y - 16, 28, 10, grn);
        rect(ctx, rx(4, 28), y - 16, 28, 2, grnL);
        rect(ctx, rx(4, 28), y - 8, 28, 2, grnD);
        rect(ctx, rx(4, 6), y - 16, 6, 10, iron);
        rect(ctx, rx(4, 1), y - 16, 1, 10, ironL);
        rect(ctx, rx(15, 1), y - 16, 1, 10, gold);
        rect(ctx, rx(23, 1), y - 16, 1, 10, gold);
        // Corona en el frente.
        rect(ctx, rx(5, 3), y - 13, 3, 3, L([42, 130, 68], P));
        rect(ctx, rx(6, 1), y - 12, 1, 1, iron);
        rect(ctx, rx(6, 1), y - 10, 1, 1, red);
        // Chimenea, domo y campana de latón.
        rect(ctx, rx(8, 4), y - 23, 4, 7, iron);
        rect(ctx, rx(7, 6), y - 25, 6, 2, iron);
        rect(ctx, rx(7, 6), y - 26, 6, 1, sn);
        rect(ctx, rx(18, 5), y - 19, 5, 3, gold);
        rect(ctx, rx(25, 2), y - 19, 2, 3, goldD);
        // Faro delantero.
        rect(ctx, rx(3, 4), y - 20, 4, 4, iron);
        rect(ctx, rx(2, 2), y - 19, 2, 2, nk ? "#fff8d0" : L([228, 232, 218], P));
        if (nk) glow(ctx, rx(2, 1), y - 18, 6, "#ffe8a0", 0.45 * P.night);
        // Cabina roja con techo nevado, ventana iluminada y foquitos.
        rect(ctx, rx(32, 14), y - 23, 14, 17, red);
        rect(ctx, rx(32, 14), y - 23, 2, 17, redL);
        rect(ctx, rx(44, 2), y - 23, 2, 17, redD);
        rect(ctx, rx(30, 18), y - 25, 18, 2, iron);
        rect(ctx, rx(31, 16), y - 27, 16, 2, sn);
        rect(ctx, rx(35, 7), y - 21, 7, 6, nk ? "#ffc868" : L([104, 134, 168], P));
        rect(ctx, rx(35, 7), y - 21, 7, 1, gold);
        if (nk) glow(ctx, rx(38, 1), y - 18, 8, "#ffb450", 0.3 * P.night);
        for (var fb = 31; fb <= 46; fb += 4)
            drawBulb(ctx, rx(fb, 1), y - 24, bulbCol(w, fb, t), bulbOn(w, fb, t), P);
        // Bastidor, ruedas motrices rojas y biela animada.
        rect(ctx, rx(4, 42), y - 6, 42, 2, iron);
        var wOffs = [9, 17, 26, 35, 42];
        for (var wi = 0; wi < wOffs.length; wi++) {
            var wx = rx(wOffs[wi], 1), wr = wi >= 1 && wi <= 3 ? 3 : 2;
            disc(ctx, wx, y - wr, wr, red);
            rect(ctx, wx, y - wr, 1, 1, gold);
            if (wr === 3) rect(ctx, wx + Math.round(Math.cos(wheelPh) * 1.5), y - wr + Math.round(Math.sin(wheelPh) * 1.5), 1, 1, redL);
        }
        var rodX = Math.round(Math.cos(wheelPh) * 1.5), rodY = Math.round(Math.sin(wheelPh) * 1.5);
        rect(ctx, rx(15, 22) + rodX, y - 3 + rodY, 22, 1, L([214, 218, 230], P));

        // --- Ténder de carbón (ox: 48..68) ---
        rect(ctx, rx(46, 2), y - 6, 2, 2, iron);
        rect(ctx, rx(48, 20), y - 16, 20, 11, grnD);
        rect(ctx, rx(48, 20), y - 16, 20, 1, gold);
        rect(ctx, rx(48, 20), y - 8, 20, 1, gold);
        rect(ctx, rx(50, 16), y - 18, 16, 2, L([38, 36, 44], P));
        rect(ctx, rx(53, 10), y - 19, 10, 1, sn);
        for (var tb = 49; tb <= 66; tb += 4)
            drawBulb(ctx, rx(tb, 1), y - 15, bulbCol(w, tb + 2, t), bulbOn(w, tb + 10, t), P);
        disc(ctx, rx(53, 1), y - 2, 2, ironL);
        disc(ctx, rx(63, 1), y - 2, 2, ironL);

        // --- 4 Vagones de pasajeros con ventanas iluminadas y foquitos ---
        var ox = 71;
        for (var ci = 0; ci < tr.cars.length; ci++) {
            var car = tr.cars[ci], cw = 42;
            var bc = lit(car.col, P), trC = L(car.trim, P);
            // Acople.
            rect(ctx, rx(ox - 3, 3), y - 7, 3, 2, iron);
            // Cuerpo del vagón.
            rect(ctx, rx(ox, cw), y - 19, cw, 14, css(bc));
            rect(ctx, rx(ox, cw), y - 19, cw, 2, css(mix(bc, [255, 255, 255], 0.2)));
            rect(ctx, rx(ox, cw), y - 8, cw, 3, css(mul(bc, 0.78)));
            rect(ctx, rx(ox, cw), y - 17, cw, 1, trC);
            rect(ctx, rx(ox, cw), y - 8, cw, 1, trC);
            // Techo redondeado con nieve.
            rect(ctx, rx(ox - 1, cw + 2), y - 21, cw + 2, 2, iron);
            rect(ctx, rx(ox + 1, cw - 2), y - 22, cw - 2, 1, ironL);
            rect(ctx, rx(ox + 2, cw - 4), y - 24, cw - 4, 2, sn);
            // Ventanas con pasajeros y luz cálida.
            for (var wj = 0; wj < 4; wj++) {
                var wox = ox + 4 + wj * 9;
                var wOn = nk || P.night > 0.18;
                rect(ctx, rx(wox - 1, 7), y - 16, 7, 7, trC);
                rect(ctx, rx(wox, 5), y - 15, 5, 5, wOn ? "#ffd27a" : L([104, 134, 168], P));
                rect(ctx, rx(wox, 5), y - 15, 5, 1, wOn ? "#fff0be" : L([156, 184, 210], P));
                if (hash2(car.seed + wj, 7) < 0.55) {
                    var sil = wOn ? "#a8643c" : L([70, 74, 94], P);
                    rect(ctx, rx(wox + 2, 2), y - 13, 2, 2, sil);
                    rect(ctx, rx(wox + 1, 3), y - 11, 3, 1, sil);
                }
                if (wOn) glow(ctx, rx(wox + 2, 1), y - 13, 6, "#ffc870", 0.2 * Math.max(0.4, P.night));
            }
            // Foquitos bajo el techo del vagón.
            for (var cb = 2; cb < cw - 1; cb += 4)
                drawBulb(ctx, rx(ox + cb, 1), y - 20, bulbCol(w, ci + cb, t), bulbOn(w, ci * 13 + cb, t), P);
            // Bogies y ruedas.
            var bx1 = ox + 8, bx2 = ox + cw - 9;
            rect(ctx, rx(bx1 - 4, 9), y - 5, 9, 2, iron);
            rect(ctx, rx(bx2 - 4, 9), y - 5, 9, 2, iron);
            disc(ctx, rx(bx1 - 2, 1), y - 2, 2, ironL); disc(ctx, rx(bx1 + 3, 1), y - 2, 2, ironL);
            disc(ctx, rx(bx2 - 2, 1), y - 2, 2, ironL); disc(ctx, rx(bx2 + 3, 1), y - 2, 2, ironL);
            // Farol rojo trasero en el último vagón.
            if (ci === tr.cars.length - 1) {
                var tlx = rx(ox + cw, 2);
                rect(ctx, tlx, y - 13, 2, 2, "#ff4848");
                if (nk) glow(ctx, tlx, y - 12, 4, "#ff4848", 0.35 * P.night);
            }
            ox += cw + 3;
        }
    }

    function stepTren(w, dt, hour, P) {
        var R = Math.random, W = w.W, tr = w.train, i;
        w.clk = (w.clk || 0) + dt;
        if (w.burst > 0) w.burst -= dt;
        if (w.snowman.wave > 0) w.snowman.wave -= dt;
        if (tr.whistle > 0) tr.whistle -= dt;

        for (i = 0; i < w.people.length; i++) if (!w.people[i].nv) { w.people[i].nv = 1; winterize(w, w.people[i], R); }

        // Movimiento del Tren Navideño sobre el viaducto.
        if (tr.wait > 0) {
            tr.wait -= dt;
            if (tr.wait <= 0) {
                tr.dir = -tr.dir;
                tr.x = tr.dir < 0 ? W + 18 : -18;
            }
        } else {
            var sp = tr.speed * (tr.whistle > 0 ? 1.25 : 1);
            tr.x += tr.dir * sp * dt;
            tr.dist += sp * dt;
            // Bocanadas de vapor desde la chimenea de la locomotora.
            tr.smokeT -= dt;
            var stackX = tr.dir < 0 ? tr.x + 10 : tr.x - 10;
            if (tr.smokeT <= 0 && stackX > -16 && stackX < W + 16) {
                tr.smokeT = 0.16;
                w.steam.push({ x: stackX, y: w.yTrack - 28, vx: -tr.dir * (6 + R() * 5), vy: -(6 + R() * 5),
                    r: 2 + R() * 1.2, life: 3.4 + R() * 1.4, max: 4.8, grow: 1.9 });
            }
            var tailX = tr.dir < 0 ? tr.x + TRAIN_LEN : tr.x - TRAIN_LEN;
            if ((tr.dir < 0 && tailX < -24) || (tr.dir > 0 && tailX > W + 24)) {
                tr.wait = 4 + R() * 3.5;
            }
        }

        // Los niños en el claro saludan emocionados cuando el tren pasa por encima.
        var trainNear = tr.wait <= 0 && (tr.dir < 0 ? (tr.x < w.hero + 45 && tr.x + TRAIN_LEN > w.hero - 45)
            : (tr.x > w.hero - 45 && tr.x - TRAIN_LEN < w.hero + 45));
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (!c.watcher) continue;
            if (c.wave > 0) c.wave -= dt;
            if (trainNear && hash2(c.seed, Math.floor(w.clk * 2)) < 0.08) c.wave = 1.2;
            c.dir = tr.wait <= 0 ? (tr.x < c.x ? -1 : 1) : 1;
        }

        stepClouds(w.steam, dt);
        stepClouds(w.puffs, dt);
        stepSleighNight(w, dt, P);
    }

    function drawTrenLife(ctx, w, P, t) {
        drawCloudPuffs(ctx, w.steam, P);
        drawTrain(ctx, w, P, t);
        drawSnowman(ctx, w.snowman.x, w.snowman.y, P, w.snowman.wave, t);
        drawCloudPuffs(ctx, w.puffs, P);
        drawVillageLife(ctx, w, P, t);
    }

    function pokeTren(w, x, y) {
        var R = Math.random, tr = w.train, i;
        // Tocar el tren: toca el silbato, suelta gran penacho de vapor y los niños saludan.
        if (tr.wait <= 0 && y >= w.yTrack - 32 && y <= w.yTrack + 2) {
            var xMin = tr.dir < 0 ? tr.x - 4 : tr.x - TRAIN_LEN - 4;
            var xMax = tr.dir < 0 ? tr.x + TRAIN_LEN + 4 : tr.x + 4;
            if (x >= xMin && x <= xMax) {
                tr.whistle = 2.0;
                var sx = tr.dir < 0 ? tr.x + 10 : tr.x - 10;
                for (i = 0; i < 8; i++)
                    w.steam.push({ x: sx + (R() - 0.5) * 4, y: w.yTrack - 29 - i * 1.5, vx: -tr.dir * (8 + R() * 8), vy: -(12 + R() * 10),
                        r: 2.2 + R() * 1.5, life: 3.5 + R(), max: 4.5, grow: 2.4 });
                for (i = 0; i < w.critters.length; i++) if (w.critters[i].watcher) w.critters[i].wave = 2.2;
                return "train";
            }
        }
        // Muñeco de nieve.
        if (Math.abs(x - w.snowman.x) < 9 && y >= w.snowman.y - 29 && y <= w.snowman.y + 2) {
            w.snowman.wave = 2.4;
            return "snowman";
        }
        // Niños o trineo en el claro: saludan y, si el tren estaba esperando, lo llaman de inmediato.
        if (Math.abs(x - (w.hero - 10)) < 20 && y >= w.yS - 6 && y <= w.yS + 14) {
            for (i = 0; i < w.critters.length; i++) if (w.critters[i].watcher) w.critters[i].wave = 2.2;
            if (tr.wait > 0) tr.wait = 0.05;
            return "kids";
        }
        // Viaducto o pinos decorados: cambia el patrón de todos los foquitos.
        if (y >= w.yTrack - 4 && y <= w.yTrack + 18) {
            w.lightMode = (w.lightMode + 1) % 4;
            w.burst = 0.6;
            return "viaduct";
        }
        for (i = 0; i < w.pines.length; i++) {
            var p = w.pines[i];
            if (p.lit && Math.abs(x - p.x) < 10 && y >= p.y - p.h && y <= p.y + 2) {
                w.lightMode = (w.lightMode + 1) % 4;
                w.burst = 0.6;
                return "tree";
            }
        }
        // Casas del pueblo: aviva el humo de su chimenea.
        for (i = 0; i < w.houses.length; i++) {
            var h = w.houses[i];
            if (x >= h.x && x <= h.x + h.w && y >= h.y - h.wallH - h.roofH - 4 && y <= h.y + 2) {
                for (var k = 0; k < 5; k++)
                    w.puffs.push({ x: h.x + h.chimney + 2, y: h.y - h.wallH - h.roofH - 3, vx: 2 + R() * 4, vy: -8 - R() * 6, r: 1.5, life: 2.2, max: 2.2, grow: 1.4 });
                return "house";
            }
        }
        return null;
    }

    SCENES.tren_navideno = {
        create: createTren, draw: drawTren, front: drawTrenFront, ambient: drawTrenAmbient,
        step: stepTren, life: drawTrenLife, poke: pokeTren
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
    CRITTERS.nv_burro = sizedCritter(CRITTERS.nv_burro, 0.9, 1.1, 0);
    CRITTERS.nv_rabbit = sizedCritter(CRITTERS.nv_rabbit, 0.8, 1.2, 0);
})();
