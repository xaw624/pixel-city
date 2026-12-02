// Lo-Fi Nocturno: tres escenarios en código para el motor pixel-city (se carga DESPUÉS de scene.js,
// así que usa sus globales: rng, ri, pick, rgb, css, mix, mul, lit, rect, disc, ell, hash2, palette,
// occupancy, busy, spawnPerson, drawPerson, drawSmoke, drawFireflies, makeRidge, genSky, initLife,
// sunPos, moonPos, sprite, P_night, OPT, SCENES, CRITTERS...).
//
//   azotea      Azotea en Lluvia: macetas, tapete, sombrilla, tocadiscos, taza humeante, gato negro,
//               sillón de tarimas, faroles, bici y ropa tendida; enfrente, edificios con ventanas y
//               siluetas, tinacos, antena con luz roja y letreros de café y hotel. Llueve seguido.
//   estacion    Estación de Medianoche: estación rural con reloj real, andén con pasajeros esperando,
//               máquinas expendedoras iluminadas, trenes locales que llegan/paran/salen, tren expreso
//               con cruce de barrera y luces rojas, trenecito lejano, bicicleta y hortensias.
//   faro_bruma  Faro en la Bruma: acantilado con faro de haz doble giratorio y casa del guardafaros,
//               mar con oleaje, barcos y peces, bancos de neblina, gaviotas, paseo con banca, farol
//               y caminantes.
//
// Probar: preview.html?pack=lofi_nocturno&scene=azotea&hour=21&sim=30
// Todo va en pixeles de arte y en proporción a W y H; el azar de la generación sale solo de rng(seed).
(function () {
    "use strict";

    // ---------- ayudas comunes ----------

    function L(c, P) { return css(lit(c, P)); }
    function nk(P) { return clamp((P.night - 0.2) / 0.6, 0, 1); }

    // Ventana encendida: mismo ritmo que la ciudad (cada una cambia a su propio paso).
    function winOn(id, t, occ) {
        return occ > 0 && hash2(id, Math.floor((t + id * 37) / (70 + (id % 11) * 35))) < occ;
    }

    // Letras de 3×5 para letreros (texto real y corto).
    var FONT = {
        A: ["010", "101", "111", "101", "101"], B: ["110", "101", "110", "101", "110"],
        C: ["111", "100", "100", "100", "111"], D: ["110", "101", "101", "101", "110"],
        E: ["111", "100", "110", "100", "111"], F: ["111", "100", "110", "100", "100"],
        G: ["111", "100", "101", "101", "111"], H: ["101", "101", "111", "101", "101"],
        I: ["111", "010", "010", "010", "111"], K: ["101", "101", "110", "101", "101"],
        L: ["100", "100", "100", "100", "111"], M: ["101", "111", "111", "101", "101"],
        N: ["101", "111", "111", "101", "101"], O: ["111", "101", "101", "101", "111"],
        P: ["110", "101", "110", "100", "100"], R: ["110", "101", "110", "101", "101"],
        S: ["111", "100", "111", "001", "111"], T: ["111", "010", "010", "010", "010"],
        U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"],
        Y: ["101", "101", "010", "010", "010"]
    };
    function drawText(ctx, s, x, y, col, vert) {
        ctx.fillStyle = col;
        for (var i = 0; i < s.length; i++) {
            var g = FONT[s[i]];
            if (!g) continue;
            var gx = vert ? x : x + i * 4, gy = vert ? y + i * 6 : y;
            for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) if (g[r][c] === "1") ctx.fillRect(gx + c, gy + r, 1, 1);
        }
    }

    // Línea pixel art entera (Bresenham simple) para manecillas, cuadros de bici y barreras.
    function pixLine(ctx, x0, y0, x1, y1, col) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        ctx.fillStyle = col;
        var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
        for (var n = 0; n < 400; n++) {
            ctx.fillRect(x0, y0, 1, 1);
            if (x0 === x1 && y0 === y1) break;
            var e2 = err * 2;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }

    // Catenaria de a a b con su comba; devuelve la fila en x.
    function sagY(a, b, y0, y1, sag, x) {
        var u = (x - a) / Math.max(1, b - a);
        return Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag);
    }
    function drawWire(ctx, a, b, y0, y1, sag, col) {
        ctx.fillStyle = col;
        var prev = null;
        for (var x = Math.round(a); x <= Math.round(b); x++) {
            var y = sagY(a, b, y0, y1, sag, x);
            var top = prev === null ? y : Math.min(y, prev + 1), bot = prev === null ? y : Math.max(y, prev - 1);
            ctx.fillRect(x, top, 1, bot - top + 1);
            prev = y;
        }
    }

    // Silueta contra el cielo: lo que está arriba de sky[x] es cielo.
    function skyMin(w, x0, x1, y) {
        for (var x = Math.max(0, Math.round(x0)); x < Math.min(w.W, Math.round(x1)); x++) if (y < w.sky[x]) w.sky[x] = y;
    }

    // Listas que el motor común recorre en todas las escenas.
    function baseWorld(W, H, opts, id) {
        return {
            W: W, H: H, opts: opts || {}, scene: id,
            windows: [], antennas: [], signs: [], tvs: [], leds: [], screens: [], ads: [], bigAds: [], refl: [],
            layers: [[], [], []], lamps: [], benches: [], trees: [], hedge: []
        };
    }

    // La gente del motor sale con bici, patineta o corriendo; en una azotea, andén o sendero no tiene caso.
    function tame(w, noBike) {
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (p.lofi) continue;
            p.lofi = true;
            if (noBike && (p.bike || p.skate)) { p.bike = p.skate = false; p.speed = 6 + Math.random() * 4; }
            if (noBike && p.jog) { p.jog = false; p.speed = 7 + Math.random() * 4; }
        }
    }

    // Notas musicales que suben (tocadiscos).
    var NOTE = ["..kk", "..kk", "..k.", "..k.", "kkk.", "kk.."];

    // ======================================================================================
    // ---------- escena 1: azotea en lluvia ----------
    // ======================================================================================

    var AZ_WALLS = [[196, 120, 96], [214, 180, 120], [120, 150, 156], [196, 150, 160], [150, 146, 170], [222, 206, 176],
        [170, 96, 86], [110, 130, 160], [200, 168, 140]];
    var AZ_CLOTHES = [[232, 96, 96], [96, 150, 220], [244, 236, 220], [240, 200, 90], [120, 190, 150], [200, 130, 200], [250, 160, 120]];
    var AZ_FLOWERS = [[236, 70, 110], [250, 200, 70], [240, 120, 60], [200, 90, 220], [250, 250, 240]];
    var AZ_SLEEVES = [[220, 80, 70], [70, 130, 200], [240, 190, 60], [90, 170, 120], [200, 110, 190], [240, 240, 230]];

    function createAzotea(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y, k;
        var w = baseWorld(W, H, opts, "azotea");
        w.noGulls = true; w.noBoats = true; w.noWater = true; w.crowd = 3;
        w.yPar = Math.round(H * 0.68);                 // borde del pretil
        w.yF = w.yPar + 8;                             // piso de la azotea
        w.base = Math.round(H * 0.60);                 // el sol y la luna se esconden entre los edificios
        w.yW = w.yF; w.yP = H - 1; w.ground = w.yF; w.axis = w.yF;
        w.hero = Math.round(W * 0.55);

        // Edificios lejanos (siluetas con puntitos de luz).
        w.far = [];
        for (x = -ri(R, 0, 12); x < W + 4; ) {
            var fw = ri(R, 10, 26), fh = ri(R, Math.round(H * 0.2), Math.round(H * 0.5));
            w.far.push({ x: x, w: fw, top: w.yPar - fh, id: ri(R, 1, 99999), ant: R() < 0.25 ? ri(R, 4, 12) : 0 });
            x += fw + ri(R, -3, 2);
        }
        // Edificios de enfrente: muchas ventanas, tinacos, antenas, ropa en las azoteas.
        w.mid = [];
        var id = 1;
        for (x = -ri(R, 4, 24); x < W + 4; ) {
            var bw = ri(R, 34, 62), bh = ri(R, Math.round(H * 0.16), Math.round(H * 0.42));
            var b = { x: x, w: bw, top: w.yPar - bh, col: pick(R, AZ_WALLS), kind: pick(R, ["apt", "apt", "brick", "tower"]),
                wins: [], roof: [], balc: R() < 0.45, seed: ri(R, 0, 99999), ledge: R() < 0.6 };
            if (b.kind === "brick") b.col = [150, 78, 64];
            if (b.kind === "tower") { b.col = pick(R, [[120, 132, 150], [140, 150, 160], [96, 110, 132]]); b.top -= ri(R, 6, 16); }
            var ww = b.kind === "tower" ? 3 : 4, wh = b.kind === "tower" ? 3 : 5, gx = b.kind === "tower" ? 2 : 3, gy = b.kind === "tower" ? 3 : 4;
            var cols = Math.floor((bw - 6 + gx) / (ww + gx)), sx = x + Math.floor((bw - (cols * (ww + gx) - gx)) / 2);
            for (y = b.top + 5; y + wh <= w.yPar + 2; y += wh + gy)
                for (k = 0; k < cols; k++) {
                    var win = { x: sx + k * (ww + gx), y: y, w: ww, h: wh, id: id++, curtain: R() < 0.3 ? pick(R, AZ_CLOTHES) : null,
                        plant: b.kind !== "tower" && R() < 0.12, ac: b.kind !== "tower" && R() < 0.07, b: b };
                    b.wins.push(win);
                    if (R() < 0.04) w.tvs.push(win);
                }
            // Azotea del edificio: tinacos, antenas de tele, parabólica y algún cuartito.
            for (var rx = x + ri(R, 2, 8); rx < x + bw - 7; rx += ri(R, 9, 16)) {
                var r = R();
                if (r < 0.42) b.roof.push({ t: "tank", x: rx, h: ri(R, 6, 8), white: R() < 0.3 });
                else if (r < 0.62) b.roof.push({ t: "tv", x: rx, h: ri(R, 6, 11) });
                else if (r < 0.74) b.roof.push({ t: "dish", x: rx });
                else if (r < 0.86 && rx + 12 < x + bw) { b.roof.push({ t: "room", x: rx, w: ri(R, 8, 12), h: ri(R, 6, 9) }); rx += 6; }
            }
            if (R() < 0.35 && bw > 40) b.roof.push({ t: "line", x: x + ri(R, 3, 10), w: ri(R, 14, 22), cols: [pick(R, AZ_CLOTHES), pick(R, AZ_CLOTHES), pick(R, AZ_CLOTHES)] });
            w.mid.push(b);
            x += bw + ri(R, 1, 8);
        }
        // La antena alta (con luz roja) sobre el edificio más alto; letreros de café y de hotel.
        var tall = w.mid[0];
        for (i = 0; i < w.mid.length; i++) if (w.mid[i].top < tall.top && w.mid[i].x > 0 && w.mid[i].x + w.mid[i].w < W) tall = w.mid[i];
        w.mast = { x: tall.x + Math.round(tall.w * (0.3 + R() * 0.4)), y: tall.top, h: ri(R, Math.round(H * 0.08), Math.round(H * 0.13)) };
        w.antennas.push({ x: w.mast.x, y: w.mast.y - w.mast.h - 1, ph: R() * 2, depth: 1 });
        for (i = 0; i < w.far.length; i++) if (w.far[i].ant) w.antennas.push({ x: w.far[i].x + 2, y: w.far[i].top - w.far[i].ant - 1, ph: R() * 2, depth: 0 });
        // Letrero de café cerca de w.hero (visible también en teléfono vertical); de hotel en otra fachada.
        var cafeB = null, best = 1e9;
        for (i = 0; i < w.mid.length; i++) {
            var mb = w.mid[i], d = Math.abs(mb.x + mb.w / 2 - (w.hero + (W > 240 ? 22 : 0)));
            if (mb.w >= 34 && mb.top < w.yPar - 32 && d < best) { best = d; cafeB = mb; }
        }
        if (cafeB) w.cafe = { x: cafeB.x + Math.round(cafeB.w / 2) - 14, y: Math.min(w.yPar - 28, cafeB.top + ri(R, 8, 18)), id: 7001, b: cafeB };
        var hotB = null;
        for (i = 0; i < w.mid.length; i++) if (w.mid[i] !== cafeB && w.mid[i].top < w.yPar - 50 && (!hotB || Math.abs(w.mid[i].x - w.hero) > Math.abs(hotB.x - w.hero))) hotB = w.mid[i];
        if (hotB && W > 200) w.hotel = { x: hotB.x + (R() < 0.5 ? 1 : hotB.w - 6), y: hotB.top + 6, id: 7002 };
        if (w.cafe) w.signs.push({ x: w.cafe.x, y: w.cafe.y, w: 29, h: 9, id: 7001 });
        if (w.hotel) w.signs.push({ x: w.hotel.x, y: w.hotel.y, w: 5, h: 31, id: 7002 });
        // Cables entre los edificios con pájaros.
        w.wires = [];
        for (i = 0; i + 1 < w.mid.length; i++) {
            if (R() < 0.45) continue;
            var a = w.mid[i], c2 = w.mid[i + 1];
            w.wires.push({ a: a.x + a.w - 2, b: c2.x + 1, y0: Math.max(a.top, c2.top) + ri(R, 4, 16), sag: ri(R, 2, 5) });
        }

        // Azotea propia: pretil, tapete, mesa protagonista con sombrilla, tocadiscos y taza; macetas, tendedero, caseta.
        var side = R() < 0.5 ? -1 : 1;
        w.table = { x: w.hero, y: w.yF + Math.max(18, Math.round((H - w.yF) * 0.28)) };
        w.cat = { home: w.hero + 28, x: w.hero + 28, y: w.yPar, st: "sit", tm: 4, dir: -1, seed: ri(R, 0, 999), jump: 0, ph: 0 };
        w.record = { sleeve: ri(R, 0, AZ_SLEEVES.length - 1), notes: [], spin: 0 };
        w.lightMode = 0;
        w.cafePulse = 0;
        w.grillBoost = 0;
        if (W >= 200) w.hut = { x: side < 0 ? ri(R, 2, 8) : W - ri(R, 36, 42), w: 34, h: 30 };
        // Tendedero del otro lado de la mesa.
        var lineW = Math.min(62, Math.max(36, Math.round(W * 0.18)));
        var lineA = side < 0 ? w.hero + 44 : w.hero - 44 - lineW;
        if (W < 200) lineA = w.hero - 44 - lineW > 2 ? w.hero - 44 - lineW : 3;
        var lineB = lineA + lineW;
        if (lineA > 2 && lineB < W - 2 && (lineB < w.hero - 30 || lineA > w.hero + 30)) {
            w.line = { a: lineA, b: lineB, y: w.yPar - 24, items: [] };
            for (x = lineA + 3; x < lineB - 4; x += ri(R, 6, 10)) {
                var kind = pick(R, ["shirt", "shirt", "towel", "pants", "sock", "sheet"]);
                if (kind === "sheet" && x + 12 > lineB - 2) kind = "towel";
                w.line.items.push({ x: x, kind: kind, col: pick(R, AZ_CLOTHES), ph: R() * 6 });
                if (kind === "sheet") x += 7;
            }
        }
        // Postes de la guirnalda a todo lo ancho.
        w.posts = [];
        var nP = Math.max(2, Math.round(W / 95) + 1);
        for (i = 0; i < nP; i++) w.posts.push(Math.round(4 + (W - 8) * i / (nP - 1)) + (i === 0 ? 0 : (i === nP - 1 ? 0 : ri(R, -10, 10))));
        w.lightY = w.yPar - 38;
        // Macetas al pie del pretil, incluyendo dos que enmarcan el grupo principal en vertical.
        w.pots = [
            { x: w.hero - 36, w: 8, kind: "fern", flower: AZ_FLOWERS[0], seed: ri(R, 0, 999), h: 14 },
            { x: w.hero + 33, w: 8, kind: "flower", flower: pick(R, AZ_FLOWERS), seed: ri(R, 0, 999), h: 13 }
        ];
        for (x = ri(R, 2, 10); x < W - 4; x += ri(R, 8, 15)) {
            if (Math.abs(x - w.hero) < 42) continue;
            if (w.hut && x > w.hut.x - 4 && x < w.hut.x + w.hut.w + 4) continue;
            w.pots.push({ x: x, w: ri(R, 5, 9), kind: pick(R, ["bush", "bush", "flower", "snake", "cactus", "lemon", "fern"]),
                flower: pick(R, AZ_FLOWERS), seed: ri(R, 0, 999), h: ri(R, 6, 16) });
        }
        // Cosas sobre el piso: sillón de tarimas, tanque de gas, asador, bici, cubeta, huacal de discos, farol...
        w.props = [
            { kind: "lantern", x: w.hero - 32, y: w.table.y + 11, col: AZ_CLOTHES[0], col2: AZ_CLOTHES[2], seed: ri(R, 0, 999) },
            { kind: "crate", x: w.hero + 24, y: w.table.y + 10, col: AZ_CLOTHES[1], col2: AZ_CLOTHES[3], seed: ri(R, 0, 999) }
        ];
        var kinds = ["sofa", "lantern", "grill", "bike", "bucket", "crate", "chairs", "gas", "boiler", "sofa", "lantern", "bucket"];
        var KW = { sofa: 32, gas: 7, grill: 12, bike: 19, bucket: 6, crate: 9, chairs: 9, lantern: 5, boiler: 8 };
        var ki = ri(R, 0, kinds.length - 1);
        for (var sd = -1; sd <= 1; sd += 2) {
            x = w.hero + sd * ri(R, 42, 48);
            for (var tries = 0; tries < 40; tries++) {
                var kd = kinds[ki++ % kinds.length], kw = KW[kd];
                var x0 = sd > 0 ? x : x - kw;
                if (x0 < 2 || x0 + kw > W - 2) break;
                if (w.hut && x0 < w.hut.x + w.hut.w + 3 && x0 + kw > w.hut.x - 3) { x = sd > 0 ? w.hut.x + w.hut.w + 4 : w.hut.x - 4; continue; }
                if (R() < 0.16) { x += sd * ri(R, 8, 18); continue; }
                var py = w.yF + (kd === "sofa" ? Math.round((H - w.yF) * 0.42) :
                    (kd === "lantern" || kd === "bucket" || kd === "crate" ? ri(R, 14, Math.max(16, Math.round((H - w.yF) * 0.44))) : ri(R, 8, 16)));
                w.props.push({ kind: kd, x: x0, y: Math.min(H - 12, py),
                    col: pick(R, AZ_CLOTHES), col2: pick(R, AZ_CLOTHES), seed: ri(R, 0, 999) });
                x += sd * (kw + ri(R, 6, 15));
            }
        }
        w.props.sort(function (a, b) { return a.y - b.y; });
        // Charcos.
        w.puddles = [];
        for (i = 0; i < Math.max(5, Math.round(W / 42)); i++)
            w.puddles.push({ x: ri(R, 8, W - 8), y: ri(R, w.yF + 14, H - 5), rx: ri(R, 6, 15) });
        w.lanes = [];
        for (y = Math.min(H - 6, w.table.y + 18); y < H - 3; y += 7) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);
        // Plantas en primer plano: costilla de Adán en un extremo, maceta secundaria en el otro y brotes discretos.
        w.fronds = [
            { x: side < 0 ? W - ri(R, 6, 16) : ri(R, 6, 16), s: side < 0 ? -1 : 1, n: ri(R, 5, 7), seed: ri(R, 0, 99), big: true },
            { x: side < 0 ? ri(R, 8, 18) : W - ri(R, 8, 18), s: side < 0 ? 1 : -1, n: 4, seed: ri(R, 0, 99), big: false }
        ];

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.yPar);
        for (i = 0; i < w.far.length; i++) skyMin(w, w.far[i].x, w.far[i].x + w.far[i].w, w.far[i].top);
        for (i = 0; i < w.mid.length; i++) skyMin(w, w.mid[i].x, w.mid[i].x + w.mid[i].w, w.mid[i].top - 2);
        if (w.hut) skyMin(w, w.hut.x, w.hut.x + w.hut.w, w.yF - w.hut.h - 8);

        genSky(w, R);
        initLife(w, R);
        // Que llueva seguido: empieza lloviendo y la lluvia vuelve a menudo.
        w.rainChance = 0.55;
        w.rain = w.rainTarget = 0.55;
        w.timers.weather = 240 + R() * 600;
        w.timers.plane = 8;
        w.timers.notes = 2;
        w.timers.cat = 5;
        w.timers.bird = 4;
        w.birds = [];
        for (i = 0; i < w.wires.length; i++) if (R() < 0.7) w.birds.push({ wi: i, u: 0.2 + R() * 0.6, st: "sit", x: 0, y: 0, vx: 0, vy: 0, ph: R() * 6 });
        return w;
    }

    // Matiz lo-fi: noches moradas, atardeceres rosados.
    function tintAzotea(P) {
        var n = P.night;
        P.top = mix(P.top, [34, 26, 72], 0.25 * n);
        P.mid = mix(P.mid, [96, 60, 130], 0.22 * n);
        P.hor = mix(P.hor, [200, 110, 150], 0.18 * n);
        P.cl = mix(P.cl, [110, 80, 140], 0.2 * n);
    }

    function drawAzotea(ctx, w, P, t) {
        var W = w.W, H = w.H, yPar = w.yPar, yF = w.yF, hour = P.hour, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        w.lofiT = t;
        var night = P.night > 0.35, N = nk(P), occ = occupancy(hour) * clamp(P.night * 1.6, 0, 1), sc = P.snowCover;

        // Edificios lejanos, casi del color del horizonte.
        var farC = mix(mul(lit([120, 116, 150], P), 0.9), P.haze, 0.55), farD = css(mul(farC, 0.86));
        for (i = 0; i < w.far.length; i++) {
            var f = w.far[i];
            rect(ctx, f.x, f.top, f.w, yPar - f.top, css(farC));
            rect(ctx, f.x + f.w - 2, f.top, 2, yPar - f.top, farD);
            if (f.ant) rect(ctx, f.x + 2, f.top - f.ant, 1, f.ant, farD);
            for (y = f.top + 3; y < yPar; y += 3)
                for (x = f.x + 2; x < f.x + f.w - 2; x += 2)
                    if (hash2(f.id + x * 13, y) < occ * 0.5) rect(ctx, x, y, 1, 1, css(mix([255, 214, 140], P.haze, 0.45)));
        }
        if (P.fog > 0.02 || P.rain > 0.1) {
            var fa = 0.25 * Math.max(P.fog, P.rain * 0.6);
            ctx.fillStyle = css(P.fogc);
            for (y = 0; y < 60; y += 2) { ctx.globalAlpha = fa * (1 - y / 60); ctx.fillRect(0, yPar - y - 2, W, 2); }
            ctx.globalAlpha = 1;
        }

        // Edificios de enfrente.
        for (i = 0; i < w.mid.length; i++) drawAzBuilding(ctx, w, w.mid[i], P, t, occ, night);
        // Cables.
        var wireC = css(lit([40, 38, 52], P));
        for (i = 0; i < w.wires.length; i++) { var wr = w.wires[i]; drawWire(ctx, wr.a, wr.b, wr.y0, wr.y0, wr.sag, wireC); }
        // Antena alta con celosía.
        var m = w.mast, mc = css(lit([70, 66, 80], P));
        rect(ctx, m.x, m.y - m.h, 1, m.h, mc);
        for (k = 2; k < m.h; k += 3) { rect(ctx, m.x - 1, m.y - k, 1, 1, mc); rect(ctx, m.x + 1, m.y - k + 1, 1, 1, mc); }
        rect(ctx, m.x - 2, m.y - Math.round(m.h * 0.6), 5, 1, mc);
        rect(ctx, m.x - 1, m.y - Math.round(m.h * 0.85), 3, 1, mc);
        // Letreros.
        if (w.cafe) drawCafeSign(ctx, w.cafe, P, N);
        if (w.hotel) drawHotelSign(ctx, w.hotel, P, N);

        // Postes de la guirnalda.
        var postC = css(lit([70, 56, 50], P));
        for (i = 0; i < w.posts.length; i++) {
            rect(ctx, w.posts[i], w.lightY - 2, 1, yF + 4 - w.lightY + 2, postC);
            rect(ctx, w.posts[i] - 1, w.lightY - 2, 3, 1, postC);
        }
        // Tendedero (postes y cuerda; la ropa se mece en el ambiente).
        if (w.line) {
            var ln = w.line;
            rect(ctx, ln.a, ln.y - 2, 1, yF + 3 - ln.y + 2, postC); rect(ctx, ln.b, ln.y - 2, 1, yF + 3 - ln.y + 2, postC);
            rect(ctx, ln.a - 2, ln.y - 2, 5, 1, postC); rect(ctx, ln.b - 2, ln.y - 2, 5, 1, postC);
            drawWire(ctx, ln.a, ln.b, ln.y, ln.y, 3, css(lit([210, 206, 200], P)));
        }

        // Pretil: aplanado con su remate; con lluvia, más oscuro y con escurrimientos.
        var wall = mix(lit([200, 176, 150], P), [70, 70, 90], P.rain * 0.25), wallC = css(wall);
        rect(ctx, 0, yPar, W, yF - yPar, wallC);
        rect(ctx, 0, yPar, W, 2, css(mix(wall, [255, 255, 255], 0.18)));
        rect(ctx, 0, yPar + 2, W, 1, css(mul(wall, 0.78)));
        if (sc > 0.08) rect(ctx, 0, yPar - 1, W, sc > 0.5 ? 2 : 1, css(lit([238, 242, 250], P)));
        ctx.fillStyle = css(mul(wall, 0.9));
        for (x = 0; x < W; x += 3) if (hash2(x, 41) < 0.35) ctx.fillRect(x, yPar + 3 + Math.floor(hash2(x, 42) * 5), 1, 1 + (P.rain > 0.2 ? 2 : 0));
        // Gárgolas.
        for (x = Math.round(W * 0.12); x < W; x += Math.round(Math.max(90, W * 0.4))) rect(ctx, x, yPar + 4, 3, 2, css(lit([110, 100, 96], P)));
        // Bugambilia que trepa el pretil.
        var bug = Math.round(w.hero - 28 + (hash2(3, w.W) - 0.5) * 6);
        for (k = 0; k < 28; k++) {
            var bx = bug - 11 + Math.floor(hash2(k, 5) * 22), by = yPar - 4 + Math.floor(hash2(k, 6) * 12);
            rect(ctx, bx, by, 2, 1, css(lit(k % 3 ? [206, 56, 154] : [70, 134, 72], P)));
        }

        // Piso de losetas de barro; mojado, brilla; con nieve se cubre de blanco.
        var tile = mix(lit([168, 98, 76], P), lit([110, 80, 90], P), P.rain * 0.45);
        if (sc > 0.05) tile = mix(tile, lit([228, 234, 246], P), clamp(sc * 0.85, 0, 0.85));
        var tileC = css(tile), grout = css(mul(tile, 0.8));
        rect(ctx, 0, yF, W, H - yF, tileC);
        ctx.fillStyle = grout;
        for (y = yF, k = 0; y < H; y += 5 + Math.floor(k / 3), k++) {
            ctx.fillRect(0, y, W, 1);
            var tw = 8 + Math.floor(k / 2) * 2;
            for (x = (k % 2) * Math.floor(tw / 2); x < W; x += tw) ctx.fillRect(x, y, 1, 5 + Math.floor(k / 3));
        }
        // Sombra de contacto bajo el pretil.
        rect(ctx, 0, yF, W, 1, css(mul(wall, 0.6)));
        if (P.rain > 0.15) {
            var sheen = css(mix(tile, P.hor, 0.35));
            for (i = 0; i < w.puddles.length; i++) {
                var pd = w.puddles[i];
                ctx.globalAlpha = 0.55 * clamp(P.rain * 1.5, 0, 1);
                ell(ctx, pd.x, pd.y, pd.rx, 1.5, sheen);
            }
            ctx.globalAlpha = 1;
        }

        // Caseta de la escalera.
        if (w.hut) drawAzHut(ctx, w, P, night);
        // Macetas al pie del pretil.
        for (i = 0; i < w.pots.length; i++) drawAzPot(ctx, w.pots[i], yF + 3, P);

        // Muebles y objetos sobre el piso (los traseros antes de la mesa, los delanteros después).
        var ty = w.table.y + 11;
        for (i = 0; i < w.props.length; i++) if (w.props[i].y <= ty) drawAzProp(ctx, w.props[i], P, night);
        // Tapete, sombrilla, mesa, silla, puf con libros, tocadiscos, taza y lámpara.
        drawAzTable(ctx, w, P, night);
        for (i = 0; i < w.props.length; i++) if (w.props[i].y > ty) drawAzProp(ctx, w.props[i], P, night);
    }

    function drawAzBuilding(ctx, w, b, P, t, occ, night) {
        var yPar = w.yPar, x = b.x, top = b.top, i, k, sc = P.snowCover;
        var c = mix(lit(b.col, P), P.haze, 0.12), cs = css(c), dk = css(mul(c, 0.78)), lt = css(mix(c, [255, 255, 255], 0.14));
        rect(ctx, x, top, b.w, yPar - top, cs);
        rect(ctx, x + b.w - 3, top, 3, yPar - top, dk);
        rect(ctx, x, top, 1, yPar - top, lt);
        if (b.kind === "brick") {
            ctx.fillStyle = css(mul(c, 0.86));
            for (var by = top + 2; by < yPar; by += 2) for (var bx = x + ((by >> 1) % 2) * 2; bx < x + b.w - 3; bx += 4) ctx.fillRect(bx, by, 1, 1);
        }
        // Pretil del edificio y remate (con nieve si nieva).
        rect(ctx, x - 1, top - 2, b.w + 2, 2, css(mul(c, 0.9)));
        rect(ctx, x - 1, top - 2, b.w + 2, 1, sc > 0.15 ? css(lit([236, 240, 248], P)) : lt);
        if (b.ledge) { ctx.fillStyle = dk; for (var ly = top + 12; ly < yPar; ly += 18) ctx.fillRect(x, ly, b.w, 1); }

        var unlit = night ? css(mul(c, 0.5)) : css(mix(mul(c, 0.6), P.mid, 0.3));
        var frame = css(b.kind === "brick" ? lit([230, 226, 214], P) : mix(c, [255, 255, 255], 0.3));
        for (i = 0; i < b.wins.length; i++) {
            var win = b.wins[i], on = winOn(win.id, t, occ);
            if (w.forced && w.forced[win.id] !== undefined) on = w.forced[win.id];
            var col = on ? (win.curtain ? mix([255, 214, 150], win.curtain, 0.35) : (win.id % 5 === 0 ? [190, 220, 255] : [255, 210, 130])) : null;
            if (b.kind !== "tower") rect(ctx, win.x - 1, win.y - 1, win.w + 2, win.h + 2, frame);
            rect(ctx, win.x, win.y, win.w, win.h, col ? css(col) : unlit);
            if (!on && !night && b.kind === "tower") rect(ctx, win.x, win.y, 1, 1, css(mix(P.hor, c, 0.4)));
            if (on && win.curtain) { rect(ctx, win.x, win.y, 1, win.h, css(mul(win.curtain, 0.8))); rect(ctx, win.x + win.w - 1, win.y, 1, win.h, css(mul(win.curtain, 0.8))); }
            if (b.balc && b.kind === "apt") rect(ctx, win.x - 1, win.y + win.h + 1, win.w + 2, 1, css(lit([60, 56, 64], P)));
            if (win.plant) { rect(ctx, win.x, win.y + win.h, win.w, 1, css(lit([150, 80, 60], P))); rect(ctx, win.x, win.y + win.h - 1, 2, 1, css(lit([70, 140, 80], P))); rect(ctx, win.x + 2, win.y + win.h - 2, 1, 2, css(lit([90, 160, 90], P))); }
            if (win.ac) { rect(ctx, win.x + win.w - 1, win.y + win.h - 2, 4, 3, css(lit([200, 200, 196], P))); rect(ctx, win.x + win.w, win.y + win.h - 1, 2, 1, css(lit([120, 120, 120], P))); }
        }
        // Cosas de la azotea del edificio.
        var dark = css(lit([46, 44, 54], P));
        for (i = 0; i < b.roof.length; i++) {
            var r = b.roof[i], ry = top - 2;
            if (r.t === "tank") {
                var tc = r.white ? lit([226, 222, 210], P) : lit([44, 44, 52], P);
                rect(ctx, r.x, ry - 2, 6, 2, dark);
                rect(ctx, r.x, ry - 2 - r.h, 6, r.h, css(tc));
                rect(ctx, r.x + 1, ry - 3 - r.h, 4, 1, sc > 0.25 ? css(lit([236, 240, 248], P)) : css(tc));
                rect(ctx, r.x + 2, ry - 4 - r.h, 2, 1, css(mul(tc, 0.8)));
                rect(ctx, r.x + 1, ry - 1 - r.h, 1, r.h - 2, css(mix(tc, [255, 255, 255], 0.25)));
                rect(ctx, r.x, ry - 2 - Math.round(r.h / 2), 6, 1, css(mul(tc, 0.8)));
            } else if (r.t === "tv") {
                rect(ctx, r.x, ry - r.h, 1, r.h, dark);
                for (k = 0; k < 3; k++) rect(ctx, r.x - 2 + (k % 2), ry - r.h + 1 + k * 2, 5 - (k % 2) * 2, 1, dark);
            } else if (r.t === "dish") {
                rect(ctx, r.x + 1, ry - 3, 1, 3, dark);
                rect(ctx, r.x - 1, ry - 6, 1, 3, css(lit([200, 200, 206], P)));
                rect(ctx, r.x, ry - 7, 2, 1, css(lit([200, 200, 206], P))); rect(ctx, r.x, ry - 3, 2, 1, css(lit([200, 200, 206], P)));
                rect(ctx, r.x + 2, ry - 5, 1, 1, dark);
            } else if (r.t === "room") {
                rect(ctx, r.x, ry - r.h, r.w, r.h, css(mul(c, 0.92)));
                rect(ctx, r.x, ry - r.h, r.w, 1, sc > 0.2 ? css(lit([236, 240, 248], P)) : lt);
                rect(ctx, r.x + 2, ry - r.h + 3, 3, r.h - 3, night ? "#ffcf80" : dk);
            } else if (r.t === "line") {
                drawWire(ctx, r.x, r.x + r.w, ry - 7, ry - 7, 1, css(lit([200, 200, 196], P)));
                rect(ctx, r.x, ry - 8, 1, 8, dark); rect(ctx, r.x + r.w, ry - 8, 1, 8, dark);
                for (k = 0; k < 3; k++) rect(ctx, r.x + 3 + k * Math.floor(r.w / 3), ry - 6, 3, 3 + (k % 2), css(lit(r.cols[k], P)));
            }
        }
    }

    function drawCafeSign(ctx, s, P, N) {
        var x = s.x, y = s.y, on = N > 0.3, warm = [255, 146, 176];
        rect(ctx, x, y, 29, 9, css(lit([40, 26, 38], P)));
        var fc = on ? css(warm) : css(mix(lit(warm, P), [90, 80, 90], 0.4));
        rect(ctx, x, y, 29, 1, fc); rect(ctx, x, y + 8, 29, 1, fc); rect(ctx, x, y, 1, 9, fc); rect(ctx, x + 28, y, 1, 9, fc);
        var tc = on ? "#aef4ff" : css(lit([180, 210, 216], P));
        rect(ctx, x + 2, y + 3, 4, 4, tc); rect(ctx, x + 6, y + 4, 1, 2, tc); rect(ctx, x + 3, y + 2, 1, 1, tc);
        drawText(ctx, "CAFE", x + 9, y + 2, on ? "#ffe2a8" : css(lit([230, 200, 160], P)));
        rect(ctx, x + 22, y + 1, 1, 1, on ? "#ffe2a8" : css(lit([230, 200, 160], P)));
        rect(ctx, x + 13, y + 9, 1, 3, css(lit([50, 50, 60], P)));
    }

    function drawHotelSign(ctx, s, P, N) {
        var x = s.x, y = s.y, on = N > 0.3, col = [255, 90, 120];
        rect(ctx, x, y, 5, 31, css(lit([30, 22, 34], P)));
        var fc = on ? css(col) : css(mix(lit(col, P), [90, 80, 90], 0.45));
        rect(ctx, x, y, 5, 1, fc); rect(ctx, x, y + 30, 5, 1, fc);
        drawText(ctx, "HOTEL", x + 1, y + 1, on ? "#ffd0dc" : fc, true);
    }

    function drawAzHut(ctx, w, P, night) {
        var h = w.hut, x = h.x, top = w.yF + 2 - h.h, wall = lit([214, 204, 186], P);
        rect(ctx, x, top, h.w, h.h, css(wall));
        rect(ctx, x + h.w - 2, top, 2, h.h, css(mul(wall, 0.8)));
        rect(ctx, x - 1, top - 2, h.w + 2, 2, P.snowCover > 0.2 ? css(lit([236, 240, 248], P)) : css(lit([120, 110, 104], P)));
        // Puerta con luz y foco.
        var dx = x + Math.round(h.w / 2) - 4;
        rect(ctx, dx, top + 9, 8, h.h - 9, night ? "#ffcf80" : css(lit([90, 70, 60], P)));
        if (night) { rect(ctx, dx + 2, top + 12, 3, 8, "#ffe6b0"); ctx.globalAlpha = 0.22; ell(ctx, dx + 4, w.yF + 6, 14, 3, "#ffd890"); ctx.globalAlpha = 1; }
        else rect(ctx, dx + 1, top + 10, 6, h.h - 11, css(lit([110, 86, 70], P)));
        rect(ctx, dx - 1, top + 8, 10, 1, css(mul(wall, 0.7)));
        rect(ctx, dx + 3, top + 5, 2, 2, night ? "#fff4c8" : css(lit([230, 230, 220], P)));
        // Ventanita.
        rect(ctx, x + 3, top + 7, 5, 5, night ? "#ffd690" : css(mix(lit([90, 110, 140], P), P.hor, 0.3)));
        rect(ctx, x + 5, top + 7, 1, 5, css(wall));
        // Tinaco propio y boiler.
        var tk = lit([40, 40, 48], P);
        rect(ctx, x + h.w - 12, top - 12, 9, 10, css(tk));
        rect(ctx, x + h.w - 11, top - 13, 7, 1, css(tk));
        rect(ctx, x + h.w - 9, top - 14, 3, 1, css(mul(tk, 0.8)));
        rect(ctx, x + h.w - 11, top - 11, 1, 8, css(mix(tk, [255, 255, 255], 0.2)));
        rect(ctx, x + 3, top - 6, 4, 4, css(lit([200, 200, 206], P)));
        rect(ctx, x + 4, top - 9, 1, 3, css(lit([70, 70, 80], P)));
    }

    function drawAzPot(ctx, p, y, P) {
        var x = p.x, pw = p.w, ph = Math.max(4, Math.round(pw * 0.7)), clay = lit([186, 96, 64], P);
        var leaf = lit([70, 140, 80], P), leafD = css(mul(leaf, 0.7)), leafL = css(mix(leaf, [200, 240, 160], 0.25)), leafC = css(leaf);
        var top = y - ph, k;
        if (p.kind === "bush" || p.kind === "flower" || p.kind === "fern") {
            var r = Math.max(3, Math.round(pw * 0.55) + (p.h > 12 ? 2 : 0));
            disc(ctx, x + pw / 2, top - r + 2, r, leafD);
            disc(ctx, x + pw / 2 - 1, top - r + 1, r - 1, leafC);
            for (k = 0; k < 6; k++) rect(ctx, x + Math.floor(hash2(p.seed, k) * pw), top - Math.floor(hash2(p.seed, k + 9) * r * 1.6) - 1, 1, 1, leafL);
            if (p.kind === "flower") for (k = 0; k < 5; k++) rect(ctx, x + Math.floor(hash2(p.seed, k + 20) * pw), top - 1 - Math.floor(hash2(p.seed, k + 30) * r * 1.5), 1, 1, css(lit(p.flower, P)));
            if (p.kind === "fern") for (k = -2; k <= 2; k++) rect(ctx, x + Math.round(pw / 2) + k * 2, top - r - 1 - (2 - Math.abs(k)), 1, 2, leafC);
        } else if (p.kind === "snake") {
            for (k = 0; k < pw - 1; k++) {
                var hh = 4 + Math.floor(hash2(p.seed, k) * p.h * 0.8);
                rect(ctx, x + k + 1, top - hh, 1, hh, k % 2 ? leafC : leafD);
                rect(ctx, x + k + 1, top - hh, 1, 1, css(lit([200, 200, 90], P)));
            }
        } else if (p.kind === "cactus") {
            var cx = x + Math.floor(pw / 2), ch = 4 + Math.round(p.h * 0.6);
            rect(ctx, cx - 1, top - ch, 3, ch, leafC); rect(ctx, cx - 1, top - ch, 1, ch, leafL);
            rect(ctx, cx - 3, top - ch + 4, 2, 1, leafC); rect(ctx, cx - 3, top - ch + 1, 1, 3, leafC);
            rect(ctx, cx + 2, top - ch + 6, 2, 1, leafC); rect(ctx, cx + 3, top - ch + 3, 1, 3, leafC);
            rect(ctx, cx, top - ch - 1, 1, 1, css(lit([240, 90, 120], P)));
        } else {
            var lh = 6 + p.h;
            rect(ctx, x + Math.floor(pw / 2), top - lh + 5, 1, lh - 5, css(lit([96, 70, 50], P)));
            disc(ctx, x + pw / 2, top - lh + 2, 5, leafD); disc(ctx, x + pw / 2 - 1, top - lh + 1, 4, leafC);
            for (k = 0; k < 5; k++) rect(ctx, x + pw / 2 - 4 + Math.floor(hash2(p.seed, k) * 8), top - lh - 2 + Math.floor(hash2(p.seed, k + 7) * 7), 1, 1, css(lit([250, 220, 60], P)));
        }
        rect(ctx, x, top, pw, 2, css(mix(clay, [255, 255, 255], 0.12)));
        rect(ctx, x + 1, top + 2, pw - 2, ph - 2, css(clay));
        rect(ctx, x + pw - 2, top + 2, 1, ph - 2, css(mul(clay, 0.8)));
    }

    // Muebles y objetos de la azotea (sillón de tarimas, bici, asador, farol de piso, huacal, tanque...).
    function drawAzProp(ctx, p, P, night) {
        var x = p.x, y = p.y, k;
        var wood = lit([134, 92, 62], P), woodC = css(wood), woodD = css(mul(wood, 0.72)), woodL = css(mix(wood, [255, 240, 210], 0.18));
        var metal = lit([66, 68, 78], P), metalC = css(metal);
        if (p.kind === "sofa") {
            // Sombra en el piso.
            ctx.globalAlpha = 0.25; rect(ctx, x + 1, y + 1, 30, 2, "#120c18"); ctx.globalAlpha = 1;
            // Base de tarimas de madera.
            rect(ctx, x, y - 4, 32, 4, woodC);
            rect(ctx, x, y - 4, 32, 1, woodL);
            rect(ctx, x + 1, y - 2, 30, 1, woodD);
            rect(ctx, x + 2, y, 3, 1, woodD); rect(ctx, x + 14, y, 4, 1, woodD); rect(ctx, x + 27, y, 3, 1, woodD);
            // Respaldo de madera.
            rect(ctx, x + 1, y - 13, 30, 5, woodD);
            rect(ctx, x + 1, y - 13, 30, 1, woodC);
            rect(ctx, x + 1, y - 10, 30, 1, woodC);
            // Colchón y cojines de colores.
            var c1 = lit(p.col, P), c2 = lit(p.col2, P);
            rect(ctx, x + 2, y - 8, 28, 4, css(c1));
            rect(ctx, x + 2, y - 8, 28, 1, css(mix(c1, [255, 255, 255], 0.22)));
            rect(ctx, x + 4, y - 12, 7, 4, css(c2));
            rect(ctx, x + 4, y - 12, 7, 1, css(mix(c2, [255, 255, 255], 0.25)));
            rect(ctx, x + 13, y - 12, 6, 4, css(lit([236, 226, 206], P)));
            rect(ctx, x + 21, y - 12, 7, 4, css(c2));
            // Manta doblada sobre un brazo.
            rect(ctx, x + 25, y - 8, 5, 5, css(lit([214, 146, 90], P)));
        } else if (p.kind === "grill") {
            ctx.globalAlpha = 0.22; rect(ctx, x + 1, y + 1, 10, 1, "#120c18"); ctx.globalAlpha = 1;
            rect(ctx, x + 2, y - 6, 1, 7, metalC); rect(ctx, x + 9, y - 6, 1, 7, metalC);
            rect(ctx, x + 2, y - 2, 8, 1, metalC);
            rect(ctx, x, y - 10, 12, 4, css(lit([44, 42, 50], P)));
            rect(ctx, x + 1, y - 6, 10, 1, css(lit([32, 30, 38], P)));
            rect(ctx, x, y - 11, 12, 1, css(lit([160, 160, 168], P)));
            if (night) rect(ctx, x + 3, y - 10, 6, 1, "#e86430");
        } else if (p.kind === "bike") {
            var fc = css(lit(p.col, P)), tire = css(lit([36, 36, 44], P)), rim = css(lit([180, 180, 188], P));
            // Dos ruedas.
            for (k = 0; k < 2; k++) {
                var wx = x + 3 + k * 12, wy = y - 3;
                rect(ctx, wx - 2, wy - 3, 5, 1, tire); rect(ctx, wx - 2, wy + 3, 5, 1, tire);
                rect(ctx, wx - 3, wy - 2, 1, 5, tire); rect(ctx, wx + 3, wy - 2, 1, 5, tire);
                rect(ctx, wx, wy, 1, 1, rim);
            }
            pixLine(ctx, x + 3, y - 3, x + 8, y - 9, fc);
            pixLine(ctx, x + 8, y - 9, x + 14, y - 9, fc);
            pixLine(ctx, x + 14, y - 9, x + 15, y - 3, fc);
            pixLine(ctx, x + 8, y - 9, x + 9, y - 3, fc);
            pixLine(ctx, x + 3, y - 3, x + 9, y - 3, fc);
            rect(ctx, x + 6, y - 11, 4, 1, tire);         // asiento
            rect(ctx, x + 14, y - 12, 1, 3, rim);         // manubrio
            rect(ctx, x + 14, y - 12, 3, 1, tire);
            rect(ctx, x + 16, y - 10, 3, 3, woodC);       // canastita
        } else if (p.kind === "crate") {
            rect(ctx, x, y - 6, 9, 6, woodC);
            rect(ctx, x, y - 6, 9, 1, woodL);
            rect(ctx, x, y - 3, 9, 1, woodD);
            rect(ctx, x, y - 6, 1, 6, woodD); rect(ctx, x + 8, y - 6, 1, 6, woodD);
            // Discos asomando del huacal.
            for (k = 0; k < 4; k++) rect(ctx, x + 1 + k * 2, y - 9 + (k % 2), 1, 3, css(lit(AZ_SLEEVES[(p.seed + k) % AZ_SLEEVES.length], P)));
        } else if (p.kind === "lantern") {
            rect(ctx, x, y - 1, 5, 1, metalC);
            rect(ctx, x + 1, y - 7, 3, 6, metalC);
            rect(ctx, x + 1, y - 6, 3, 4, night ? "#ffe4a0" : css(lit([200, 210, 212], P)));
            if (night) rect(ctx, x + 2, y - 5, 1, 2, "#fff8dc");
            rect(ctx, x, y - 7, 5, 1, metalC);
            rect(ctx, x + 2, y - 8, 1, 1, metalC);
        } else if (p.kind === "gas") {
            var gc = lit([176, 186, 196], P);
            rect(ctx, x + 1, y - 10, 5, 10, css(gc));
            rect(ctx, x + 2, y - 11, 3, 1, css(gc));
            rect(ctx, x + 1, y - 10, 1, 10, css(mix(gc, [255, 255, 255], 0.25)));
            rect(ctx, x + 5, y - 10, 1, 10, css(mul(gc, 0.78)));
            rect(ctx, x + 1, y - 6, 5, 1, css(lit([210, 76, 70], P)));
            rect(ctx, x + 3, y - 13, 1, 2, metalC);
        } else if (p.kind === "bucket") {
            var bc = lit(p.col, P);
            rect(ctx, x, y - 5, 6, 5, css(bc));
            rect(ctx, x, y - 5, 6, 1, css(mix(bc, [255, 255, 255], 0.25)));
            rect(ctx, x + 5, y - 5, 1, 5, css(mul(bc, 0.78)));
            pixLine(ctx, x + 4, y - 4, x + 8, y - 15, woodC);
        } else if (p.kind === "chairs") {
            rect(ctx, x, y - 11, 1, 11, metalC); rect(ctx, x + 6, y - 11, 1, 11, metalC);
            rect(ctx, x + 1, y - 10, 5, 3, css(lit(p.col, P)));
            rect(ctx, x + 1, y - 5, 5, 1, metalC);
            rect(ctx, x + 2, y - 10, 1, 10, css(mul(metal, 0.8)));
        } else if (p.kind === "boiler") {
            var bl = lit([210, 206, 198], P);
            rect(ctx, x + 1, y - 12, 6, 12, css(bl));
            rect(ctx, x + 1, y - 12, 1, 12, css(mix(bl, [255, 255, 255], 0.2)));
            rect(ctx, x + 6, y - 12, 1, 12, css(mul(bl, 0.8)));
            rect(ctx, x + 3, y - 16, 2, 4, metalC);
            rect(ctx, x + 2, y - 17, 4, 1, metalC);
        }
    }

    function drawAzTable(ctx, w, P, night) {
        var T = w.table, x = T.x, y = T.y, k;
        var wood = lit([126, 84, 58], P), woodC = css(wood), woodD = css(mul(wood, 0.72)), woodL = css(mix(wood, [255, 240, 210], 0.2));
        // Tapete tejido exterior bajo la mesa y sillas (ancla el grupo en el piso).
        var rug1 = lit([164, 78, 86], P), rug2 = lit([230, 186, 120], P), rug3 = lit([78, 112, 134], P);
        rect(ctx, x - 31, y + 6, 62, 11, css(rug1));
        rect(ctx, x - 30, y + 7, 60, 1, css(rug2));
        rect(ctx, x - 30, y + 15, 60, 1, css(rug2));
        rect(ctx, x - 28, y + 9, 56, 5, css(rug3));
        for (k = -24; k <= 24; k += 6) rect(ctx, x + k, y + 10, 3, 3, css(rug2));
        for (k = 0; k < 11; k += 2) { rect(ctx, x - 32, y + 6 + k, 1, 1, css(rug2)); rect(ctx, x + 31, y + 6 + k, 1, 1, css(rug2)); }
        // Sombra suave de la sombrilla sobre el tapete.
        ctx.globalAlpha = 0.22; ell(ctx, x, y + 12, 22, 4, "#140c1c"); ctx.globalAlpha = 1;

        // Sombrilla de rayas (más amplia y protagonista).
        var pole = css(lit([90, 86, 94], P)), c0 = lit([226, 108, 92], P), c1 = lit([246, 234, 212], P), uTop = y - 40;
        rect(ctx, x, uTop, 1, 40 + 11, pole);
        for (var r = 0; r < 7; r++) {
            var half = 4 + r * 3;
            for (k = -half; k <= half; k++) {
                var col = Math.floor((k + 30) / 4) % 2 ? c1 : c0;
                if (P.snowCover > 0.25 && r < 2) col = lit([238, 242, 250], P);
                rect(ctx, x + k, uTop + r, 1, 1, css(col));
            }
        }
        ctx.fillStyle = css(mul(c0, 0.75));
        for (k = -22; k <= 22; k += 3) ctx.fillRect(x + k, uTop + 7, 2, 1);
        rect(ctx, x, uTop - 2, 1, 2, pole);

        // Mesa de madera con mantelito central.
        rect(ctx, x - 16, y, 33, 3, woodC);
        rect(ctx, x - 16, y, 33, 1, woodL);
        rect(ctx, x - 5, y, 11, 4, css(lit([236, 226, 206], P)));
        rect(ctx, x - 5, y + 3, 11, 1, css(lit([200, 96, 86], P)));
        rect(ctx, x - 14, y + 3, 2, 9, woodD); rect(ctx, x + 13, y + 3, 2, 9, woodD);
        rect(ctx, x - 12, y + 9, 25, 1, woodD);

        // Silla de madera con respaldo de listones y cojín a la izquierda.
        rect(ctx, x - 27, y - 8, 2, 20, woodD);
        rect(ctx, x - 27, y - 8, 2, 10, woodC);
        rect(ctx, x - 26, y - 7, 9, 2, woodL);
        rect(ctx, x - 26, y - 4, 9, 1, woodC);
        rect(ctx, x - 27, y + 3, 10, 2, woodC);
        rect(ctx, x - 18, y + 5, 2, 7, woodD);
        rect(ctx, x - 25, y + 2, 8, 1, css(lit([214, 96, 86], P)));

        // Banquito/puf a la derecha con pila de libros y discos recargados.
        var pouf = lit([108, 134, 170], P);
        rect(ctx, x + 18, y + 5, 10, 6, css(pouf));
        rect(ctx, x + 18, y + 5, 10, 1, css(mix(pouf, [255, 255, 255], 0.22)));
        rect(ctx, x + 19, y + 11, 1, 1, woodD); rect(ctx, x + 26, y + 11, 1, 1, woodD);
        // Libros apilados sobre el banquito.
        rect(ctx, x + 20, y + 3, 7, 2, css(lit([214, 166, 76], P)));
        rect(ctx, x + 21, y + 1, 5, 2, css(lit([236, 232, 220], P)));

        // Discos recargados junto a la pata izquierda.
        for (k = 0; k < 3; k++) {
            var sc2 = lit(AZ_SLEEVES[(w.record.sleeve + k) % AZ_SLEEVES.length], P);
            rect(ctx, x - 12 + k, y + 4 + k, 6, 7 - k, css(sc2));
            rect(ctx, x - 12 + k, y + 4 + k, 6, 1, css(mix(sc2, [255, 255, 255], 0.25)));
        }

        // Tocadiscos con bocina lateral: caja, plato y brazo (el disco gira en la capa de vida).
        var box = lit([160, 108, 72], P);
        rect(ctx, x - 14, y - 5, 14, 5, css(box));
        rect(ctx, x - 14, y - 5, 14, 1, css(mix(box, [255, 255, 255], 0.22)));
        rect(ctx, x - 13, y - 2, 4, 2, css(lit([44, 38, 46], P))); // rejilla bocina
        rect(ctx, x - 12, y - 6, 9, 1, css(lit([30, 28, 34], P)));
        rect(ctx, x - 2, y - 8, 1, 3, css(lit([206, 206, 212], P)));
        rect(ctx, x - 5, y - 8, 3, 1, css(lit([206, 206, 212], P)));

        // Taza con plato.
        var mug = lit([244, 240, 230], P);
        rect(ctx, x + 7, y - 1, 7, 1, css(mul(mug, 0.85)));
        rect(ctx, x + 8, y - 5, 5, 4, css(mug)); rect(ctx, x + 13, y - 4, 1, 2, css(mug));
        rect(ctx, x + 8, y - 5, 5, 1, css(lit([90, 56, 40], P)));

        // Lamparita de frasco (de noche, encendida).
        rect(ctx, x + 2, y - 4, 3, 4, night ? "#ffe4a4" : css(lit([200, 212, 214], P)));
        rect(ctx, x + 2, y - 5, 3, 1, css(lit([80, 76, 84], P)));

        // Cojín en el pretil, donde se sienta el gato.
        rect(ctx, w.cat.home - 5, w.yPar - 1, 11, 2, css(lit([90, 120, 170], P)));
        rect(ctx, w.cat.home - 5, w.yPar - 1, 11, 1, css(lit([120, 150, 200], P)));
    }

    // Capa ambiental (4 fps): siluetas en las ventanas, letreros, guirnalda, ropa, charcos, faroles.
    function ambientAzotea(ctx, w, P, t) {
        var i, k, x, y, night = P.night > 0.35, N = nk(P), tick = Math.floor(t * 4);
        var occ = occupancy(P.hour) * clamp(P.night * 1.6, 0, 1), t0 = w.lofiT || t;
        // Ventanas forzadas por un toque.
        if (w.forced) for (var fid in w.forced) {
            var fw = w.winById && w.winById[fid];
            if (!fw) continue;
            rect(ctx, fw.x, fw.y, fw.w, fw.h, w.forced[fid] ? "#ffd690" : css(mul(lit(fw.b.col, P), 0.5)));
        }
        // Siluetas que pasan por las ventanas encendidas.
        if (occ > 0) {
            var sil = css(mix([60, 36, 40], P.hor, 0.1));
            for (i = 0; i < w.mid.length; i++) {
                var b = w.mid[i];
                for (k = 0; k < b.wins.length; k++) {
                    var win = b.wins[k];
                    if (win.h < 4) continue;
                    var on = winOn(win.id, t0, occ);
                    if (w.forced && w.forced[win.id] !== undefined) on = w.forced[win.id];
                    if (!on || hash2(win.id, Math.floor(t / 30)) > 0.22) continue;
                    var per = 6 + (win.id % 7), u = (t / per + hash2(win.id, 3)) % 1, dir = win.id % 2 ? 1 : -1;
                    var sx = Math.round(dir > 0 ? -3 + u * (win.w + 4) : win.w + 1 - u * (win.w + 4));
                    ctx.fillStyle = sil;
                    for (var px = 0; px < 3; px++) {
                        var cx = sx + px;
                        if (cx < 0 || cx >= win.w) continue;
                        if (px === 1) ctx.fillRect(win.x + cx, win.y + 1, 1, win.h - 1);
                        else ctx.fillRect(win.x + cx, win.y + 3, 1, win.h - 3);
                    }
                }
            }
        }
        // Resplandor de los letreros (y pulso extra si el usuario tocó CAFE).
        if (N > 0.3 || w.cafePulse > 0) {
            var cp = w.cafePulse > 0 ? (OPT.noFlash ? 0.32 : 0.25 + 0.18 * Math.sin(t * 14)) : 0.18 * N;
            if (w.cafe) { ctx.globalAlpha = cp; rect(ctx, w.cafe.x - 3, w.cafe.y - 3, 35, 15, "#ff8cc0"); }
            if (w.hotel && N > 0.3) { ctx.globalAlpha = 0.16 * N; rect(ctx, w.hotel.x - 2, w.hotel.y - 2, 9, 35, "#ff6080"); }
            ctx.globalAlpha = 1;
        }
        // Pájaros en los cables.
        drawAzBirds(ctx, w, P, t);

        // Guirnalda de focos entre los postes.
        var posts = w.posts, n = 0, mode = w.lightMode;
        for (i = 0; i + 1 < posts.length; i++) {
            var a = posts[i], b2 = posts[i + 1], sag = Math.max(5, Math.round((b2 - a) * 0.08));
            drawWire(ctx, a, b2, w.lightY - 1, w.lightY - 1, sag, css(lit([40, 40, 44], P)));
            for (x = a + 3; x < b2 - 1; x += 5) {
                y = sagY(a, b2, w.lightY - 1, w.lightY - 1, sag, x) + 1;
                n++;
                var col = mode === 2 ? [[255, 110, 110], [255, 210, 90], [120, 220, 140], [110, 170, 255], [230, 130, 255]][n % 5] : [255, 214, 140];
                var on2 = night || P.rain > 0.4;
                if (on2 && mode === 1) on2 = hash2(n, Math.floor(t * 1.5)) < 0.75;
                if (on2 && mode === 0 && !OPT.noFlash) on2 = hash2(n, Math.floor(t / 3)) > 0.04;
                if (!on2) { rect(ctx, x, y, 1, 2, css(lit([210, 210, 200], P))); continue; }
                ctx.globalAlpha = 0.28 * Math.max(N, 0.5);
                rect(ctx, x - 1, y - 1, 3, 4, css(col));
                ctx.globalAlpha = 1;
                rect(ctx, x, y, 1, 2, css(mix(col, [255, 255, 255], 0.4)));
            }
        }
        // Ropa tendida que se mece con el viento.
        if (w.line) drawAzClothes(ctx, w, P, t);
        // Luz de la lamparita, faroles de piso y brasas del asador.
        var T = w.table;
        if (night || P.rain > 0.45) {
            var pulse = OPT.noFlash ? 0 : 0.04 * Math.sin(t * 3);
            ctx.globalAlpha = (0.22 + pulse) * Math.max(N, 0.45);
            disc(ctx, T.x + 3, T.y - 3, 7, "#ffd890");
            ctx.globalAlpha = 0.13 * Math.max(N, 0.45);
            ell(ctx, T.x, T.y + 12, 24, 4, "#ffd890");
            for (i = 0; i < w.props.length; i++) {
                var pr = w.props[i];
                if (pr.kind === "lantern") {
                    ctx.globalAlpha = (0.22 + pulse) * Math.max(N, 0.5);
                    disc(ctx, pr.x + 2, pr.y - 4, 6, "#ffd688");
                    ctx.globalAlpha = 0.12 * Math.max(N, 0.5);
                    ell(ctx, pr.x + 2, pr.y + 1, 9, 2.5, "#ffd688");
                } else if (pr.kind === "grill" && (night || w.grillBoost > 0)) {
                    var gb = w.grillBoost > 0 ? 1.5 : 1;
                    ctx.globalAlpha = (0.22 + 0.08 * Math.sin(t * 5 + pr.x)) * gb;
                    rect(ctx, pr.x + 2, pr.y - 11, 8, 2, "#ff7836");
                    ctx.globalAlpha = 0.7;
                    if (hash2(pr.x, tick) < 0.45) rect(ctx, pr.x + 3 + Math.floor(hash2(pr.x, tick + 1) * 6), pr.y - 13 - (tick % 3), 1, 1, "#ffd060");
                }
            }
            ctx.globalAlpha = 1;
        }
        // Reflejos de neón y focos en los charcos.
        if (P.rain > 0.15 && (night || P.rain > 0.4)) {
            for (i = 0; i < w.puddles.length; i++) {
                var pd = w.puddles[i];
                for (k = 0; k < 4; k++) {
                    if (hash2(i * 7 + k, tick) > 0.65) continue;
                    ctx.globalAlpha = 0.52;
                    rect(ctx, pd.x - pd.rx + 2 + Math.floor(hash2(i, k + 3) * (pd.rx * 2 - 4)), pd.y, 2, 1,
                        k === 1 ? "#ff8cb8" : (k === 2 ? "#9ce8ff" : "#ffd690"));
                }
            }
            ctx.globalAlpha = 1;
        }
    }

    function drawAzClothes(ctx, w, P, t) {
        var ln = w.line, wind = 0.6 + 0.4 * Math.sin(t * 0.4) + (w.flutter > 0 ? 2 : 0);
        for (var i = 0; i < ln.items.length; i++) {
            var it = ln.items[i], y = sagY(ln.a, ln.b, ln.y, ln.y, 3, it.x) + 1;
            var sw = Math.round(Math.sin(t * 2.1 + it.ph) * wind), c = lit(it.col, P);
            if (P.rain > 0.3) c = mul(c, 0.85);
            var C = css(c), D = css(mul(c, 0.78));
            rect(ctx, it.x, y - 1, 1, 2, css(lit([200, 180, 150], P)));
            if (it.kind === "shirt") {
                rect(ctx, it.x - 1, y, 7, 2, C); rect(ctx, it.x, y + 2, 5, 5, C);
                rect(ctx, it.x + sw, y + 6, 5, 1, D); rect(ctx, it.x + 2, y, 1, 1, D);
            } else if (it.kind === "towel") {
                rect(ctx, it.x, y, 4, 7, C); rect(ctx, it.x + sw, y + 7, 4, 1, C); rect(ctx, it.x, y + 5, 4, 1, D);
            } else if (it.kind === "pants") {
                rect(ctx, it.x, y, 5, 3, C); rect(ctx, it.x, y + 3, 2, 6, C); rect(ctx, it.x + 3, y + 3, 2, 6, C);
                rect(ctx, it.x + sw, y + 9, 2, 1, D); rect(ctx, it.x + 3 + sw, y + 9, 2, 1, D);
            } else if (it.kind === "sock") {
                rect(ctx, it.x, y, 1, 4, C); rect(ctx, it.x + sw, y + 4, 2, 1, C);
                rect(ctx, it.x + 2, y, 1, 4, D); rect(ctx, it.x + 2 + sw, y + 4, 2, 1, D);
            } else {
                rect(ctx, it.x, y, 12, 8, C);
                ctx.fillStyle = D;
                for (var k = 0; k < 12; k += 3) ctx.fillRect(it.x + k, y + 1, 1, 6);
                rect(ctx, it.x + sw, y + 8, 12, 1, C);
            }
        }
    }

    function drawAzBirds(ctx, w, P, t) {
        var col = css(mix(lit([50, 46, 56], P), P.haze, 0.1));
        for (var i = 0; i < w.birds.length; i++) {
            var b = w.birds[i];
            ctx.fillStyle = col;
            if (b.st === "sit") {
                var wr = w.wires[b.wi], bx = Math.round(wr.a + (wr.b - wr.a) * b.u), by = sagY(wr.a, wr.b, wr.y0, wr.y0, wr.sag, bx) - 2;
                ctx.fillRect(bx, by, 2, 2);
                ctx.fillRect(bx + (Math.floor(t / 2 + b.ph) % 3 === 0 ? 2 : -1), by, 1, 1);
            } else if (b.st === "fly") {
                var up = Math.floor(t * 8 + b.ph) % 2;
                ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1);
                ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - up, 1, 1);
                ctx.fillRect(Math.round(b.x) + 1, Math.round(b.y) - up, 1, 1);
            }
        }
    }

    function stepAzotea(w, dt, hour, P) {
        var R = Math.random, T = w.timers, i;
        tame(w, true);
        if (T.plane > 60) T.plane = 18 + R() * 30;
        w.record.spin += dt;
        T.notes -= dt;
        if (T.notes <= 0) {
            T.notes = w.record.boost > 0 ? 0.35 : 2.2 + R() * 3.5;
            w.record.notes.push({ x: w.table.x - 8 + R() * 5, y: w.table.y - 8, vx: (R() - 0.5) * 3, age: 0, life: 3 + R() * 2, ph: R() * 6 });
        }
        if (w.record.boost > 0) w.record.boost -= dt;
        for (i = w.record.notes.length - 1; i >= 0; i--) {
            var n = w.record.notes[i];
            n.age += dt; n.y -= 5 * dt; n.x += (n.vx + Math.sin(n.age * 2 + n.ph) * 2) * dt;
            if (n.age > n.life) w.record.notes.splice(i, 1);
        }
        if (w.steamBoost > 0) w.steamBoost -= dt;
        if (w.flutter > 0) w.flutter -= dt;
        if (w.cafePulse > 0) w.cafePulse -= dt;
        if (w.grillBoost > 0) w.grillBoost -= dt;
        // Gato: se sienta, se echa, se acicala; a veces camina por el pretil y vuelve.
        var c = w.cat;
        c.tm -= dt; c.ph += dt;
        if (c.st === "walk") {
            c.x += c.dir * 7 * dt;
            if ((c.dir > 0 && c.x >= c.tx) || (c.dir < 0 && c.x <= c.tx)) { c.x = c.tx; c.st = "sit"; c.tm = 4 + R() * 6; }
        } else if (c.st === "jump") {
            c.jump += dt;
            if (c.jump > 1.6) { c.st = "sit"; c.jump = 0; c.tm = 3 + R() * 4; }
        } else if (c.tm <= 0) {
            var r = R();
            if (c.st === "stretch") { c.st = "sit"; c.tm = 3 + R() * 4; }
            else if (r < 0.25 && c.st === "sit") { c.st = "loaf"; c.tm = 8 + R() * 10; }
            else if (r < 0.45) { c.st = "groom"; c.tm = 2 + R() * 2; }
            else if (r < 0.65 && Math.abs(c.x - c.home) < 2) {
                c.st = "walk"; c.tx = clamp(c.home + (R() < 0.5 ? -1 : 1) * (14 + R() * 30), 8, w.W - 8); c.dir = c.tx > c.x ? 1 : -1;
            } else if (r < 0.8 && Math.abs(c.x - c.home) >= 2) { c.st = "walk"; c.tx = c.home; c.dir = c.tx > c.x ? 1 : -1; }
            else { c.st = "sit"; c.tm = 3 + R() * 5; }
            if (c.st !== "walk") c.tm = Math.max(c.tm, 2);
        }
        // Pájaros: se van si llueve fuerte o los espantan, y regresan.
        T.bird -= dt;
        for (i = 0; i < w.birds.length; i++) {
            var b = w.birds[i];
            if (b.st === "fly") {
                b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 4 * dt;
                if (b.x < -10 || b.x > w.W + 10 || b.y < -10) b.st = "gone";
            } else if (b.st === "gone" && T.bird <= 0 && R() < 0.3 && P.rain < 0.6) b.st = "sit";
        }
        if (T.bird <= 0) T.bird = 6 + R() * 10;
    }

    function scareBird(b, w, R) {
        var wr = w.wires[b.wi];
        b.x = wr.a + (wr.b - wr.a) * b.u; b.y = sagY(wr.a, wr.b, wr.y0, wr.y0, wr.sag, b.x) - 2;
        b.st = "fly"; b.vx = (R() < 0.5 ? -1 : 1) * (14 + R() * 10); b.vy = -(8 + R() * 6);
    }

    var CAT_F = ["k...k", "kk.kk", "kkkkk", "kekek", "kkkkk", ".kkk.", "kkkkk", "kkkkkk", "kkkkkk"];
    var CAT_LOAF = ["k.k......", "kkk......", "ekek.kkkk", "kkkkkkkkk"];
    var CAT_SIDE = ["........k.k", "k.......kkk", ".k.....kkek", "..kkkkkkkk.", "..kkkkkkk..", "..k.k..k.k.", "...k.k..k.k"];
    var CAT_STRETCH = ["kk..........", "..kkk.......", "..kkkkk..k.k", "..k..kkkkkkk", "..k....kkkek", "..k..kkkkk.."];

    function drawAzCat(ctx, w, P, t) {
        var c = w.cat, x = Math.round(c.x), y = c.y, r, k;
        var body = [24, 22, 30], night = P.night > 0.5;
        var blink = hash2(c.seed, Math.floor(t * 3)) < 0.06;
        var eye = night ? (blink ? body : [210, 240, 100]) : (blink ? body : [190, 200, 80]);
        var pal = { k: css(mix(body, P.hor, 0.06)), e: css(eye) };
        function draw(rows, x0, y0, flip) {
            for (r = 0; r < rows.length; r++) for (k = 0; k < rows[r].length; k++) {
                var ch = rows[r][flip ? rows[r].length - 1 - k : k];
                if (ch !== ".") rect(ctx, x0 + k, y0 + r, 1, 1, pal[ch]);
            }
        }
        if (c.st === "sit" || c.st === "groom") {
            var rows = CAT_F.slice();
            if (c.st === "groom" && Math.floor(t * 3) % 2) { rows[4] = "kkkkk"; rows[5] = "kkkk."; rows[3] = "kkkek"; }
            draw(rows, x - 2, y - 9, false);
            var f = Math.floor(t * 0.8 + c.seed) % 3;
            if (f === 0) { rect(ctx, x + 4, y - 3, 1, 1, pal.k); rect(ctx, x + 5, y - 4, 1, 2, pal.k); }
            else if (f === 1) { rect(ctx, x + 4, y - 2, 2, 1, pal.k); rect(ctx, x + 6, y - 3, 1, 1, pal.k); }
            else { rect(ctx, x + 4, y - 1, 3, 1, pal.k); }
            if (night && !blink) { ctx.globalAlpha = 0.25; rect(ctx, x - 2, y - 7, 5, 3, "#e0ff80"); ctx.globalAlpha = 1; }
        } else if (c.st === "loaf") {
            draw(CAT_LOAF, x - 3, y - 4, false);
            if (Math.floor(t * 0.5 + c.seed) % 4 === 0) rect(ctx, x + 6, y - 3, 1, 1, pal.k);
        } else if (c.st === "stretch") {
            draw(CAT_STRETCH, x - 6, y - 6, c.dir < 0);
        } else if (c.st === "walk") {
            var rowsW = CAT_SIDE.slice(0, 5).concat([Math.floor(c.ph * 6) % 2 ? CAT_SIDE[5] : CAT_SIDE[6]]);
            draw(rowsW, x - 6, y - 6, c.dir < 0);
        } else if (c.st === "jump") {
            var u = clamp(c.jump / 1.2, 0, 1), hgt = Math.round(Math.sin(u * Math.PI) * 14);
            var rowsJ = CAT_SIDE.slice(0, 5).concat(["..k......k.", ".k.......k."]);
            draw(u < 1 ? rowsJ : CAT_F, x - 6, y - 6 - hgt, c.dir < 0);
        }
    }

    function lifeAzotea(ctx, w, P, t) {
        var T = w.table, i, k;
        // Disco que gira: un brillo que da vueltas sobre el plato.
        var a = w.record.spin * 3.5, px = Math.round(T.x - 8 + Math.cos(a) * 4);
        rect(ctx, T.x - 12, T.y - 6, 9, 1, "#1c1a22");
        rect(ctx, px, T.y - 6, 1, 1, css(lit([156, 146, 178], P)));
        rect(ctx, T.x - 8, T.y - 6, 1, 1, css(lit(AZ_SLEEVES[w.record.sleeve], P)));
        // Vapor de la taza.
        var steamC = css(lit([236, 236, 240], P)), boost = w.steamBoost > 0 ? 2 : 1;
        for (k = 0; k < 5 * boost; k++) {
            var age = (t * 0.45 + k / (5 * boost)) % 1;
            ctx.globalAlpha = 0.55 * (1 - age);
            rect(ctx, T.x + 10 + Math.round(Math.sin(t * 2 + age * 6 + k) * 1.5 * age * 2), T.y - 7 - Math.round(age * 13 * boost), 1, 1, steamC);
        }
        ctx.globalAlpha = 1;
        // Notas.
        for (i = 0; i < w.record.notes.length; i++) {
            var n = w.record.notes[i];
            ctx.globalAlpha = clamp(Math.min(n.age, n.life - n.age), 0, 1) * 0.85;
            sprite(ctx, NOTE, Math.round(n.x), Math.round(n.y) - 6, false, { k: [255, 240, 200] }, function (v) { return css(mix(v, P.hor, 0.15)); });
        }
        ctx.globalAlpha = 1;
        // Gotas que escurren de la sombrilla.
        if (P.rain > 0.2) {
            var drip = css(mix(P.cl, [210, 225, 255], 0.6));
            ctx.fillStyle = drip;
            for (k = -20; k <= 20; k += 4) {
                var ph = (t * 1.3 + hash2(k, 9)) % 1;
                ctx.globalAlpha = 0.7;
                ctx.fillRect(T.x + k, T.y - 33 + Math.round(ph * 43), 1, 2);
            }
            ctx.globalAlpha = 1;
        }
        drawAzCat(ctx, w, P, t);
    }

    // Primer plano: hojas de costilla de Adán en las esquinas y brotes bajos.
    function frontAzotea(ctx, w, P) {
        var H = w.H, leaf = lit([50, 110, 70], P), C = css(leaf), D = css(mul(leaf, 0.7)), Lt = css(mix(leaf, [190, 230, 150], 0.25));
        var clay = lit([170, 90, 60], P);
        for (var fi = 0; fi < w.fronds.length; fi++) {
            var f = w.fronds[fi], scale = f.big ? 1 : 0.72;
            for (var i = 0; i < f.n; i++) {
                var ang = -Math.PI / 2 + f.s * (0.18 + i * 0.30) + (hash2(f.seed, i) - 0.5) * 0.2;
                var len = Math.round((18 + Math.floor(hash2(f.seed, i + 5) * 14)) * scale);
                var bx = f.x, by = H + 2;
                for (var s = 0; s < len; s++) {
                    var u = s / len, x = Math.round(bx + Math.cos(ang) * s), y = Math.round(by + Math.sin(ang) * s + u * u * 6);
                    var hw = Math.round(Math.sin(u * Math.PI) * (f.big ? 4 : 3)) + 1;
                    rect(ctx, x - hw, y, hw * 2 + 1, 1, s % 4 === 0 ? D : C);
                    rect(ctx, x, y, 1, 1, Lt);
                    if (s % 4 === 2 && hw > 2) { rect(ctx, x - hw, y, 1, 1, D); rect(ctx, x + hw, y, 1, 1, D); }
                }
            }
            var mw = f.big ? 19 : 13, mh = f.big ? 9 : 6, mx = f.x - Math.floor(mw / 2);
            rect(ctx, mx, H - mh, mw, mh, css(clay));
            rect(ctx, mx - 1, H - mh - 1, mw + 2, 2, css(mix(clay, [255, 255, 255], 0.12)));
            rect(ctx, mx + mw - 3, H - mh + 1, 2, mh - 1, css(mul(clay, 0.8)));
        }
    }

    function pokeAzotea(w, x, y) {
        var R = Math.random, c = w.cat, T = w.table, i, k;
        if (Math.abs(x - c.x) <= 7 && y >= c.y - 12 && y <= c.y + 2) {
            w.catPokes = (w.catPokes || 0) + 1;
            if (w.catPokes % 2) { c.st = "stretch"; c.tm = 2.2; c.dir = x < c.x ? 1 : -1; }
            else { c.st = "jump"; c.jump = 0; c.dir = x < c.x ? 1 : -1; }
            return "gato";
        }
        if (Math.abs(x - (T.x - 7)) <= 8 && y >= T.y - 10 && y <= T.y + 1) {
            w.record.sleeve = (w.record.sleeve + 1) % AZ_SLEEVES.length;
            w.record.boost = 4; w.timers.notes = 0;
            return "disco";
        }
        if (Math.abs(x - (T.x + 10)) <= 4 && y >= T.y - 9 && y <= T.y + 1) { w.steamBoost = 4; return "taza"; }
        if (Math.abs(y - w.lightY - 4) <= 6) { w.lightMode = (w.lightMode + 1) % 3; return "focos"; }
        if (w.cafe && x >= w.cafe.x - 2 && x <= w.cafe.x + 31 && y >= w.cafe.y - 2 && y <= w.cafe.y + 11) { w.cafePulse = 3.5; return "cafe"; }
        if (w.line && x >= w.line.a && x <= w.line.b && y >= w.line.y - 2 && y <= w.line.y + 12) { w.flutter = 3; return "ropa"; }
        for (i = 0; i < w.props.length; i++) {
            var pr = w.props[i];
            if (pr.kind === "grill" && Math.abs(x - (pr.x + 6)) <= 7 && Math.abs(y - (pr.y - 6)) <= 7) { w.grillBoost = 4; return "asador"; }
        }
        for (i = 0; i < w.birds.length; i++) {
            var b = w.birds[i];
            if (b.st !== "sit") continue;
            var wr = w.wires[b.wi], bx = wr.a + (wr.b - wr.a) * b.u, by = sagY(wr.a, wr.b, wr.y0, wr.y0, wr.sag, bx);
            if (Math.abs(x - bx) < 5 && Math.abs(y - by) < 5) { scareBird(b, w, R); return "pajaro"; }
        }
        if (y < w.yPar) {
            if (!w.winById) { w.winById = {}; for (i = 0; i < w.mid.length; i++) for (k = 0; k < w.mid[i].wins.length; k++) w.winById[w.mid[i].wins[k].id] = w.mid[i].wins[k]; }
            for (i = 0; i < w.mid.length; i++) for (k = 0; k < w.mid[i].wins.length; k++) {
                var win = w.mid[i].wins[k];
                if (x >= win.x - 1 && x <= win.x + win.w && y >= win.y - 1 && y <= win.y + win.h) {
                    w.forced = w.forced || {};
                    var occ = occupancy(w.hour) * (P_night(w) > 0.5 ? 1 : 0.3);
                    var cur = w.forced[win.id] !== undefined ? w.forced[win.id] : winOn(win.id, w.lofiT || 0, occ);
                    w.forced[win.id] = !cur;
                    return "ventana";
                }
            }
        }
        return null;
    }

    SCENES.azotea = { create: createAzotea, draw: drawAzotea, front: frontAzotea, ambient: ambientAzotea, step: stepAzotea,
        life: lifeAzotea, tint: tintAzotea, poke: pokeAzotea };

    // ======================================================================================
    // ---------- escena 2: estación de medianoche ----------
    // ======================================================================================

    var EST_ROOFS = [[88, 102, 138], [156, 84, 74], [80, 114, 114], [108, 92, 128]];
    var EST_HYD = [[116, 146, 232], [188, 132, 224], [124, 178, 240], [228, 134, 186], [136, 158, 238]];
    var EST_CANS = [[240, 86, 80], [82, 180, 242], [248, 212, 84], [110, 204, 124], [244, 148, 186]];
    var EST_SKINS = [[240, 202, 174], [216, 168, 136], [176, 122, 92], [248, 218, 194]];
    var EST_HAIRS = [[32, 28, 38], [64, 44, 34], [120, 82, 54], [48, 42, 56]];
    var EST_TOPS = [[66, 92, 132], [178, 76, 84], [92, 132, 110], [216, 176, 106], [124, 96, 148], [214, 212, 218]];
    var EST_BOTS = [[46, 52, 70], [64, 58, 60], [50, 74, 94], [84, 76, 68]];
    var EST_UMBS = [[230, 84, 84], [78, 148, 220], [238, 202, 86], [220, 232, 246], [180, 118, 214]];

    function createEstacion(W, H, seed, opts) {
        var R = rng(seed || 17), i, x, y;
        var w = baseWorld(W, H, opts, "estacion");
        w.noGulls = true; w.noBoats = true; w.noWater = true; w.crowd = 8;

        // Niveles proporcionales a H.
        w.yH = Math.round(H * 0.54);                                  // pie de las montañas
        w.yEm = Math.round(H * 0.61);                                 // terraplén del trenecito lejano
        w.yRailBack = Math.round(H * 0.69);                           // vía del tren local (detrás del andén)
        w.yPlat = Math.round(H * 0.72);                               // piso del andén
        w.yPlatBot = w.yPlat + Math.max(20, Math.round(H * 0.10));    // borde inferior del andén
        w.yTrack = w.yPlatBot + Math.max(8, Math.round(H * 0.04));    // vía delantera
        w.base = w.yH; w.yW = w.yPlat; w.yP = w.yTrack; w.ground = w.yPlat; w.axis = w.yH;

        // Motivo principal: estación + reloj + expendedoras + andén + llegada del tren.
        w.hero = Math.round(W * 0.38);

        // Tres cordilleras suaves.
        w.ranges = [
            makeRidge(R, W, w.yH, H * 0.22, H * 0.09, Math.max(3, Math.round(W / 120) + 1), 0.16, 1.0),
            makeRidge(R, W, w.yH + 2, H * 0.15, H * 0.05, Math.max(4, Math.round(W / 100) + 2), 0.14, 0.8),
            makeRidge(R, W, w.yH + 4, H * 0.09, H * 0.02, Math.max(4, Math.round(W / 85) + 2), 0.12, 0.6)
        ];

        // Casitas del pueblito al pie de las montañas.
        w.town = [];
        var nTown = Math.max(10, Math.round(W / 24));
        for (i = 0; i < nTown; i++) {
            w.town.push({ x: ri(R, 4, W - 14), y: ri(R, w.yH - 2, w.yEm - 4), w: ri(R, 7, 13), h: ri(R, 4, 6),
                roof: pick(R, EST_ROOFS), id: 2000 + i });
        }
        w.town.sort(function (a, b) { return a.y - b.y; });

        // Edificio de la estación (centrado un poco a la izquierda de w.hero para que el reloj y las
        // expendedoras queden ambos en el recorte vertical).
        var stW = Math.max(62, Math.min(82, Math.round(W * 0.17)));
        var stH = Math.max(28, Math.round(H * 0.125));
        w.station = { x: Math.max(10, w.hero - Math.round(stW * 0.72)), y: w.yPlat + 2, w: stW, h: stH };
        w.clock = { x: w.station.x + Math.round(stW / 2), y: w.station.y - stH - 5, r: Math.max(5, Math.round(H * 0.022)), pulse: 0 };

        // Marquesina abierta del andén hacia la derecha del edificio.
        var canX = w.station.x + stW;
        var canW = Math.max(70, Math.min(Math.round(W * 0.34), W - canX - 24));
        w.canopy = { x: canX, w: canW, y: w.yPlat - Math.max(22, Math.round(H * 0.095)) };

        // Máquinas expendedoras pegadas a la derecha de la estación (bien dentro del recorte de w.hero).
        w.vends = [
            { x: canX + 4, y: w.yPlat + 2, w: 12, h: 21, col: [204, 62, 72], glow: [216, 244, 255], seed: ri(R, 0, 999), drop: 0, flash: 0 },
            { x: canX + 18, y: w.yPlat + 2, w: 12, h: 21, col: [58, 118, 198], glow: [224, 240, 255], seed: ri(R, 0, 999), drop: 0, flash: 0 }
        ];
        if (canW > 110) {
            w.vends.push({ x: canX + 32, y: w.yPlat + 2, w: 11, h: 20, col: [232, 224, 206], glow: [255, 232, 184], seed: ri(R, 0, 999), drop: 0, flash: 0 });
        }

        // Tablero luminoso de próximo tren bajo la marquesina.
        w.board = { x: canX + 46, y: w.canopy.y + 4, w: 20, h: 7 };

        // Bancas del andén.
        w.estBenches = [];
        if (w.station.x > 34) w.estBenches.push({ x: Math.max(6, w.station.x - 28), y: w.yPlat + 4, w: 20 });
        w.estBenches.push({ x: Math.min(W - 30, canX + Math.min(54, canW - 24)), y: w.yPlat + 4, w: 22 });
        if (canX + canW + 24 < W - 40) w.estBenches.push({ x: canX + canW + 14, y: w.yPlat + 4, w: 22 });

        // Faroles del andén.
        w.estLamps = [];
        var lampStep = Math.max(66, Math.round(W / 6));
        for (x = 18; x < W - 12; x += lampStep) {
            if (x > w.station.x - 4 && x < w.station.x + stW + 4) continue;
            w.estLamps.push(x);
        }

        // Postes de catenaria a todo lo ancho.
        w.catPosts = [];
        var postStep = Math.max(96, Math.round(W / 4.2));
        for (x = ri(R, 18, 36); x < W - 10; x += postStep) w.catPosts.push(x);
        if (w.catPosts.length < 2) w.catPosts = [Math.round(W * 0.2), Math.round(W * 0.8)];
        w.catY = Math.max(24, w.yRailBack - Math.max(46, Math.round(H * 0.20)));

        // Charcos sobre el andén.
        w.puddles = [];
        for (i = 0; i < Math.max(5, Math.round(W / 55)); i++)
            w.puddles.push({ x: ri(R, 10, W - 10), y: ri(R, w.yPlat + 5, w.yPlatBot - 3), rx: ri(R, 6, 14) });

        // Paso a nivel / señal de cruce ferroviario (lado derecho).
        w.crossing = { x: Math.min(W - 22, Math.max(w.hero + 66, Math.round(W * 0.84))), y: w.yTrack + 12, gate: 0 };

        // Cerca de madera y bicicleta en primer plano (visible también cerca de w.hero).
        w.bike = { x: clamp(w.hero + 22, 18, W - 34), y: Math.min(H - 5, w.yTrack + 16), light: 0, ring: 0 };
        w.fenceA = Math.max(8, w.bike.x - 58);
        w.fenceB = Math.min(w.crossing.x - 24, w.bike.x + 76);

        // Arbustos de hortensias en primer plano.
        w.hydrangeas = [];
        var hxList = [Math.round(W * 0.06), Math.round(W * 0.16), w.hero - 46, w.hero + 54, Math.round(W * 0.74), Math.round(W * 0.94)];
        for (i = 0; i < hxList.length; i++) {
            var hx = clamp(hxList[i], 8, W - 8);
            if (Math.abs(hx - w.bike.x - 8) < 16 || Math.abs(hx - w.crossing.x) < 12) continue;
            w.hydrangeas.push({ x: hx, y: H - 2, r: ri(R, 10, 15), col: pick(R, EST_HYD), seed: ri(R, 0, 999) });
        }
        w.petals = [];

        // Carriles para la gente del motor común sobre el andén.
        w.lanes = [w.yPlat + 6, w.yPlat + 11, Math.min(w.yPlatBot - 3, w.yPlat + 16)];

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ranges[0][x], w.ranges[1][x], w.ranges[2][x]));
        skyMin(w, w.station.x - 6, w.station.x + stW + 6, w.station.y - stH - 14);
        skyMin(w, w.canopy.x, w.canopy.x + w.canopy.w, w.canopy.y - 2);
        for (i = 0; i < w.catPosts.length; i++) skyMin(w, w.catPosts[i] - 1, w.catPosts[i] + 2, w.catY - 2);

        genSky(w, R);
        initLife(w, R);
        w.rainChance = 0.45;
        w.rain = w.rainTarget = 0.35;
        w.timers.weather = 260 + R() * 520;

        // Tren local (en la vía trasera junto al andén: llega, para con puertas abiertas y parte).
        var carW = Math.max(66, Math.round(W * 0.16)), carH = Math.max(22, Math.round(H * 0.092)), cars = 3;
        var totalW = cars * (carW + 2);
        var stopX = clamp(w.canopy.x + 8, 12, W - carW - 8);
        w.train = {
            W: W, st: "approach", x: W + 24, dir: -1, v: 46, stopX: stopX,
            carW: carW, carH: carH, cars: cars, totalW: totalW,
            doors: 0, tm: 0, honk: 0, col: [236, 230, 214], stripe: [64, 152, 114]
        };
        // Trenecito lejano en el terraplén.
        w.farTrain = { active: false, x: -50, dir: 1, v: 18, tm: 9 };

        // Pasajeros esperando en el andén + tren expreso delantero (como critters para ordenarse en Y con w.people).
        w.critters = [];
        var wxSpots = [w.station.x + Math.round(stW * 0.28), canX + 12, canX + 38, canX + 68, canX + Math.min(96, canW - 8)];
        for (i = 0; i < wxSpots.length; i++) {
            if (wxSpots[i] < 10 || wxSpots[i] > W - 10) continue;
            w.critters.push({
                kind: "lofi_waiter", x: wxSpots[i] + ri(R, -4, 4), y: w.yPlat + ri(R, 4, 12),
                dir: R() < 0.5 ? 1 : -1, dist: 0, kid: false,
                skin: pick(R, EST_SKINS), hair: pick(R, EST_HAIRS), top: pick(R, EST_TOPS), bottom: pick(R, EST_BOTS),
                style: ri(R, 0, 2), skirt: R() < 0.25, bag: R() < 0.6,
                umbCol: pick(R, EST_UMBS), umbrella: null, phone: R() < 0.4, torch: false, wave: 0,
                seed: ri(R, 0, 999)
            });
        }
        // Tren expreso delantero (cruza en w.yTrack + 4, delante de la gente del andén).
        w.express = {
            W: W, kind: "lofi_train", active: false, x: -300, y: w.yTrack + 6, dir: 1, v: 120,
            carW: Math.max(76, Math.round(W * 0.19)), carH: Math.max(26, Math.round(H * 0.105)), cars: 3,
            tm: 16, col: [232, 236, 242], stripe: [212, 86, 76]
        };
        w.critters.push(w.express);
        return w;
    }

    function tintEstacion(P) {
        var n = P.night;
        P.top = mix(P.top, [14, 24, 58], 0.26 * n);
        P.mid = mix(P.mid, [36, 52, 98], 0.22 * n);
        P.hor = mix(P.hor, [188, 126, 134], 0.14 * (1 - n * 0.5));
    }

    // Reloj redondo analógico con la hora real (P.hour).
    function drawClockFace(ctx, cx, cy, r, hour, P, night, pulse) {
        var rim = css(lit([56, 62, 78], P)), face = night ? "#faf6e4" : css(lit([246, 244, 236], P));
        var hand = "#242430";
        if (night || pulse > 0) {
            ctx.globalAlpha = pulse > 0 ? 0.4 : 0.22;
            disc(ctx, cx, cy, r + (pulse > 0 ? 5 : 3), "#ffeaa8");
            ctx.globalAlpha = 1;
        }
        disc(ctx, cx, cy, r + 1, rim);
        disc(ctx, cx, cy, r, face);
        // Marcas de las 12, 3, 6, 9.
        rect(ctx, cx, cy - r + 1, 1, 1, rim); rect(ctx, cx, cy + r - 1, 1, 1, rim);
        rect(ctx, cx - r + 1, cy, 1, 1, rim); rect(ctx, cx + r - 1, cy, 1, 1, rim);
        var ah = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
        var am = (hour % 1) * Math.PI * 2 - Math.PI / 2;
        pixLine(ctx, cx, cy, cx + Math.cos(ah) * (r * 0.52), cy + Math.sin(ah) * (r * 0.52), hand);
        pixLine(ctx, cx, cy, cx + Math.cos(am) * (r * 0.78), cy + Math.sin(am) * (r * 0.78), hand);
        rect(ctx, cx, cy, 1, 1, "#c84848");
    }

    function drawEstacion(ctx, w, P, t) {
        var W = w.W, H = w.H, yH = w.yH, yEm = w.yEm, yPlat = w.yPlat, yPB = w.yPlatBot, yTr = w.yTrack;
        var i, j, k, x, y, night = P.night > 0.35, occ = occupancy(P.hour) * clamp(P.night * 1.6, 0, 1), sc = P.snowCover;
        ctx.clearRect(0, 0, W, H);
        w.lofiT = t;

        // 1. Tres cordilleras lejanas.
        var mCols = [[138, 158, 186], [100, 132, 148], [76, 112, 108]];
        var hazes = [0.50, 0.30, 0.14];
        var snowC = lit([238, 242, 250], P);
        for (i = 0; i < 3; i++) {
            var top = w.ranges[i], base = mix(lit(mCols[i], P), P.haze, hazes[i]);
            if (sc > 0.1) base = mix(base, mix(snowC, P.haze, hazes[i]), clamp(sc * (0.65 - i * 0.12), 0, 0.7));
            var cMid = css(base), cDk = css(mul(base, 0.84)), cLt = css(mix(base, [255, 250, 240], 0.12));
            for (x = 0; x < W; x++) {
                var ty = top[x];
                rect(ctx, x, ty, 1, yH + 8 - ty, top.face[x] > 0.2 ? cLt : (top.face[x] < -0.2 ? cDk : cMid));
                if (sc > 0.15 && i === 0 && ty < yH - 12) rect(ctx, x, ty, 1, Math.min(4, yH - ty), css(mix(snowC, P.haze, 0.35)));
            }
            if (P.fog > 0.04) {
                ctx.fillStyle = css(P.fogc);
                for (y = 0; y < 28; y += 2) { ctx.globalAlpha = P.fog * (0.28 - i * 0.06) * (1 - y / 28); ctx.fillRect(0, yH - y, W, 2); }
                ctx.globalAlpha = 1;
            }
        }

        // 2. Arrozales en terrazas entre las montañas y el andén.
        var rice1 = lit([112, 158, 104], P), rice2 = lit([82, 126, 92], P), riceW = mix(lit([130, 168, 146], P), P.hor, 0.22);
        if (sc > 0.1) { rice1 = mix(rice1, snowC, sc * 0.78); rice2 = mix(rice2, mul(snowC, 0.9), sc * 0.78); }
        rect(ctx, 0, yH, W, yPlat - yH, css(rice1));
        for (y = yH; y < yPlat; y += 4) {
            var bend = Math.round(Math.sin(y * 0.3) * 2);
            rect(ctx, 0, y, W, 1, css(rice2));
            if (P.rain > 0.15 && sc < 0.3) {
                ctx.globalAlpha = 0.32 * clamp(P.rain * 1.4, 0, 1);
                for (x = (y * 7) % 24; x < W; x += 26) rect(ctx, x + bend, y + 1, 14, 1, css(riceW));
                ctx.globalAlpha = 1;
            }
        }

        // Casitas del pueblito lejano.
        for (i = 0; i < w.town.length; i++) {
            var h = w.town[i], hw = lit([216, 208, 194], P);
            rect(ctx, h.x, h.y - h.h, h.w, h.h, css(hw));
            rect(ctx, h.x + h.w - 2, h.y - h.h, 2, h.h, css(mul(hw, 0.8)));
            var rc = sc > 0.25 ? snowC : lit(h.roof, P);
            rect(ctx, h.x - 1, h.y - h.h - 2, h.w + 2, 2, css(rc));
            rect(ctx, h.x + 1, h.y - h.h - 3, h.w - 2, 1, css(rc));
            var on = winOn(h.id, t, occ);
            rect(ctx, h.x + 2, h.y - h.h + 2, 2, 2, on ? "#ffd286" : css(lit([76, 82, 100], P)));
            if (h.w >= 10) rect(ctx, h.x + h.w - 4, h.y - h.h + 2, 2, 2, winOn(h.id + 77, t, occ) ? "#ffd898" : css(lit([76, 82, 100], P)));
        }

        // Terraplén lejano (donde cruza el trenecito chiquito).
        var emC = css(lit([84, 88, 96], P)), emDk = css(lit([56, 60, 72], P));
        rect(ctx, 0, yEm, W, 3, emC);
        rect(ctx, 0, yEm + 3, W, 2, emDk);
        for (x = 12; x < W; x += 38) { rect(ctx, x, yEm - 8, 1, 8, emDk); rect(ctx, x - 2, yEm - 7, 5, 1, emDk); }
        drawWire(ctx, 0, W, yEm - 7, yEm - 7, 0, emDk);

        // Vía trasera del tren local (justo detrás del borde norte del andén).
        rect(ctx, 0, w.yRailBack - 2, W, yPlat - w.yRailBack + 3, css(lit([86, 80, 82], P)));
        rect(ctx, 0, w.yRailBack, W, 1, css(lit([164, 168, 178], P)));
        rect(ctx, 0, w.yRailBack + 2, W, 1, css(lit([140, 144, 156], P)));

        // Postes y cables de catenaria traseros.
        var poleC = css(lit([78, 72, 76], P)), wireC = css(lit([48, 48, 60], P));
        for (i = 0; i < w.catPosts.length; i++) {
            var px = w.catPosts[i];
            rect(ctx, px, w.catY, 2, yPlat - w.catY, poleC);
            rect(ctx, px - 7, w.catY + 3, 16, 1, poleC);
            rect(ctx, px - 5, w.catY + 7, 12, 1, poleC);
        }
        for (i = 0; i + 1 < w.catPosts.length; i++) {
            drawWire(ctx, w.catPosts[i], w.catPosts[i + 1], w.catY + 3, w.catY + 3, 4, wireC);
            drawWire(ctx, w.catPosts[i], w.catPosts[i + 1], w.catY + 8, w.catY + 8, 2, wireC);
        }
        drawWire(ctx, 0, w.catPosts[0], w.catY + 4, w.catY + 3, 2, wireC);
        drawWire(ctx, w.catPosts[w.catPosts.length - 1], W, w.catY + 3, w.catY + 4, 2, wireC);

        // 3. Andén principal (piso gris, borde táctil amarillo y sombra frontal).
        var plat = mix(lit([172, 166, 160], P), lit([114, 118, 134], P), P.rain * 0.45);
        if (sc > 0.1) plat = mix(plat, snowC, sc * 0.65);
        rect(ctx, 0, yPlat, W, yPB - yPlat, css(plat));
        rect(ctx, 0, yPlat, W, 1, css(mix(plat, [255, 255, 255], 0.2)));
        // Franja amarilla de seguridad cerca del borde superior (junto a la vía del tren local) y del borde inferior.
        var yel = css(lit([232, 194, 72], P));
        rect(ctx, 0, yPlat + 2, W, 2, yel);
        rect(ctx, 0, yPB - 4, W, 2, yel);
        // Losa/juntas del andén.
        ctx.fillStyle = css(mul(plat, 0.86));
        for (x = 0; x < W; x += 14) ctx.fillRect(x, yPlat + 4, 1, yPB - yPlat - 8);
        // Muro del borde delantero del andén.
        rect(ctx, 0, yPB, W, 5, css(lit([104, 98, 100], P)));
        rect(ctx, 0, yPB, W, 1, css(mul(plat, 0.72)));
        // Charcos en el andén cuando llueve.
        if (P.rain > 0.15) {
            var pCol = css(mix(plat, P.hor, 0.35));
            for (i = 0; i < w.puddles.length; i++) {
                ctx.globalAlpha = 0.55 * clamp(P.rain * 1.4, 0, 1);
                ell(ctx, w.puddles[i].x, w.puddles[i].y, w.puddles[i].rx, 1.4, pCol);
            }
            ctx.globalAlpha = 1;
        }

        // 4. Edificio de la estación (techo azul, fachada crema, ventanas y puerta cálidas).
        var S = w.station, wall = lit([234, 224, 206], P), roof = lit([82, 98, 134], P);
        rect(ctx, S.x, S.y - S.h, S.w, S.h, css(wall));
        rect(ctx, S.x + S.w - 3, S.y - S.h, 3, S.h, css(mul(wall, 0.82)));
        rect(ctx, S.x, S.y - 3, S.w, 3, css(lit([140, 130, 122], P))); // zoclo
        // Techo a cuatro aguas.
        for (k = 0; k < 12; k++) {
            var inset = Math.round(k * 1.1);
            var rx0 = S.x - 6 + inset, rw = S.w + 12 - inset * 2;
            if (rw <= 4) break;
            var rc2 = (sc > 0.2 && k > 2) ? snowC : (k % 3 === 0 ? mul(roof, 0.88) : roof);
            rect(ctx, rx0, S.y - S.h - k, rw, 1, css(rc2));
        }
        rect(ctx, S.x - 7, S.y - S.h, S.w + 14, 2, css(lit([56, 66, 94], P)));
        // Letrero de la estación ("TREN" o "ESTACION" si cabe).
        var signW = S.w >= 72 ? 36 : 20, signX = S.x + Math.round((S.w - signW) / 2), signY = S.y - S.h + 4;
        rect(ctx, signX, signY, signW, 7, css(lit([34, 48, 72], P)));
        rect(ctx, signX, signY + 6, signW, 1, css(lit([68, 168, 118], P)));
        drawText(ctx, signW >= 36 ? "ESTACION" : "TREN", signX + 2, signY + 1, night ? "#f4f8ff" : css(lit([238, 240, 234], P)));
        // Puerta central y ventanillas iluminadas.
        var dw = 14, dh = Math.max(14, Math.round(S.h * 0.56)), dx = S.x + Math.round((S.w - dw) / 2);
        var winGlow = night || P.rain > 0.45 ? "#ffd48a" : css(mix(lit([90, 114, 146], P), P.hor, 0.25));
        rect(ctx, dx - 1, S.y - dh - 1, dw + 2, dh + 1, css(lit([96, 72, 56], P)));
        rect(ctx, dx, S.y - dh, dw, dh, winGlow);
        rect(ctx, dx + Math.floor(dw / 2), S.y - dh, 1, dh, css(lit([90, 68, 52], P)));
        var wxOffsets = [6, S.w - 16];
        for (i = 0; i < wxOffsets.length; i++) {
            var wx = S.x + wxOffsets[i], wy = S.y - dh + 2;
            rect(ctx, wx - 1, wy - 1, 12, 10, css(lit([164, 152, 138], P)));
            rect(ctx, wx, wy, 10, 8, winGlow);
            rect(ctx, wx + 5, wy, 1, 8, css(lit([120, 104, 92], P)));
        }
        // Reloj en la fachada (también se actualiza en ambientEstacion).
        drawClockFace(ctx, w.clock.x, w.clock.y, w.clock.r, P.hour, P, night, w.clock.pulse);

        // 5. Marquesina abierta del andén.
        var C = w.canopy, cTop = C.y, cCol = css(lit([72, 84, 108], P));
        rect(ctx, C.x, cTop, C.w, 3, cCol);
        rect(ctx, C.x, cTop, C.w, 1, sc > 0.2 ? css(snowC) : css(lit([112, 124, 148], P)));
        for (x = C.x + 14; x < C.x + C.w - 4; x += 34) rect(ctx, x, cTop + 3, 2, yPlat + 2 - cTop - 3, cCol);
        // Tablero de horarios colgante.
        rect(ctx, w.board.x + 4, cTop + 3, 1, 2, cCol); rect(ctx, w.board.x + w.board.w - 5, cTop + 3, 1, 2, cCol);
        rect(ctx, w.board.x, w.board.y, w.board.w, w.board.h, css(lit([30, 34, 44], P)));

        // 6. Máquinas expendedoras iluminadas.
        for (i = 0; i < w.vends.length; i++) {
            var v = w.vends[i], vc = lit(v.col, P);
            rect(ctx, v.x, v.y - v.h, v.w, v.h, css(vc));
            rect(ctx, v.x + v.w - 2, v.y - v.h, 2, v.h, css(mul(vc, 0.78)));
            if (sc > 0.2) rect(ctx, v.x, v.y - v.h - 1, v.w, 1, css(snowC));
            // Vitrina iluminada.
            rect(ctx, v.x + 2, v.y - v.h + 2, v.w - 4, 11, night || P.rain > 0.35 ? "#dcf6ff" : css(lit([220, 232, 238], P)));
            for (j = 0; j < 3; j++) for (k = 0; k < 3; k++) {
                var ccol = EST_CANS[(v.seed + j * 3 + k) % EST_CANS.length];
                rect(ctx, v.x + 3 + k * 3, v.y - v.h + 3 + j * 3, 2, 2, css(night ? ccol : lit(ccol, P)));
            }
            // Bandeja de despacho.
            rect(ctx, v.x + 2, v.y - 5, v.w - 4, 3, css(lit([36, 38, 48], P)));
        }

        // 7. Bancas y faroles del andén.
        var bWood = css(lit([146, 98, 66], P)), bIron = css(lit([54, 56, 66], P));
        for (i = 0; i < w.estBenches.length; i++) {
            var bn = w.estBenches[i];
            rect(ctx, bn.x, bn.y - 7, bn.w, 2, bWood);
            rect(ctx, bn.x, bn.y - 4, bn.w, 2, bWood);
            rect(ctx, bn.x + 2, bn.y - 2, 1, 4, bIron); rect(ctx, bn.x + bn.w - 3, bn.y - 2, 1, 4, bIron);
            if (sc > 0.25) rect(ctx, bn.x, bn.y - 8, bn.w, 1, css(snowC));
        }
        for (i = 0; i < w.estLamps.length; i++) {
            var lx = w.estLamps[i], ly = yPlat - Math.max(24, Math.round(H * 0.105));
            rect(ctx, lx, ly, 2, yPlat + 3 - ly, bIron);
            rect(ctx, lx - 3, ly - 1, 8, 2, bIron);
            rect(ctx, lx - 2, ly + 1, 6, 2, night || P.rain > 0.35 ? "#fff0be" : css(lit([220, 224, 220], P)));
        }

        // 8. Vías delanteras (balasto, durmientes, rieles).
        var bal = mix(lit([112, 100, 96], P), lit([78, 76, 86], P), P.rain * 0.4);
        if (sc > 0.15) bal = mix(bal, snowC, sc * 0.65);
        rect(ctx, 0, yPB + 5, W, H - (yPB + 5), css(bal));
        ctx.fillStyle = css(mix(bal, [255, 255, 255], 0.16));
        for (y = yPB + 6; y < H; y += 3) for (x = (y * 5) % 9; x < W; x += 9) if (hash2(x, y) < 0.55) ctx.fillRect(x, y, 2, 1);
        // Durmientes de madera.
        var tieC = css(lit([98, 72, 54], P)), tieL = css(lit([126, 94, 70], P));
        for (x = -2; x < W; x += 10) {
            rect(ctx, x, yTr - 2, 6, 13, tieC);
            rect(ctx, x, yTr - 2, 6, 1, sc > 0.35 ? css(snowC) : tieL);
        }
        // Dos rieles metálicos.
        var rail = css(lit([164, 168, 178], P)), railHi = css(lit([220, 224, 236], P));
        rect(ctx, 0, yTr, W, 2, rail); rect(ctx, 0, yTr, W, 1, railHi);
        rect(ctx, 0, yTr + 8, W, 2, rail); rect(ctx, 0, yTr + 8, W, 1, railHi);
    }

    function ambientEstacion(ctx, w, P, t) {
        var i, night = P.night > 0.35, N = nk(P), tick = Math.floor(t * 4);
        // Reloj actualizado.
        drawClockFace(ctx, w.clock.x, w.clock.y, w.clock.r, P.hour, P, night, w.clock.pulse);

        // Resplandor de la estación, faroles y máquinas expendedoras.
        if (night || P.rain > 0.35) {
            var k = Math.max(N, 0.45);
            var S = w.station;
            ctx.globalAlpha = 0.16 * k;
            ell(ctx, S.x + S.w / 2, S.y + 4, S.w * 0.42, 5, "#ffd488");
            for (i = 0; i < w.vends.length; i++) {
                var v = w.vends[i];
                var flk = !OPT.noFlash && hash2(v.seed, tick) < 0.03 ? 0.5 : 1;
                ctx.globalAlpha = (v.flash > 0 ? 0.38 : 0.24 * k) * flk;
                disc(ctx, v.x + v.w / 2, v.y - v.h + 8, 11, css(v.glow));
                ctx.globalAlpha = 0.16 * k * flk;
                ell(ctx, v.x + v.w / 2, v.y + 5, 11, 3.5, css(v.glow));
                // Lata cayendo si tocaron la expendedora.
                if (v.drop > 0) {
                    ctx.globalAlpha = 1;
                    rect(ctx, v.x + 5, v.y - 4 + Math.round((1 - v.drop) * 2), 2, 2, "#ff6868");
                }
            }
            for (i = 0; i < w.estLamps.length; i++) {
                var lx = w.estLamps[i], ly = w.yPlat - Math.max(24, Math.round(w.H * 0.105));
                ctx.globalAlpha = 0.26 * k;
                disc(ctx, lx + 1, ly + 2, 9, "#ffe8aa");
                ctx.globalAlpha = 0.11 * k;
                ell(ctx, lx + 1, w.yPlat + 6, 15, 4, "#ffe4a0");
            }
            // Reflejos en charcos del andén.
            if (P.rain > 0.15) {
                for (i = 0; i < w.puddles.length; i++) {
                    var pd = w.puddles[i];
                    if (hash2(i, tick) < 0.3) continue;
                    ctx.globalAlpha = 0.45 * k;
                    rect(ctx, pd.x - 3, pd.y, 5, 1, i % 2 ? "#c4f0ff" : "#ffd890");
                }
            }
            ctx.globalAlpha = 1;
        }

        // Tablero LED de llegadas (parpadea verde/ámbar cuando viene o está el tren).
        var B = w.board, active = w.train.st !== "wait";
        var ledCol = active ? ((OPT.noFlash || Math.floor(t * 2) % 2 === 0) ? "#7cff9a" : "#ffd260") : "#ff9658";
        rect(ctx, B.x + 2, B.y + 2, 3, 1, ledCol);
        rect(ctx, B.x + 7, B.y + 2, 10, 1, active ? "#fff2c0" : "#8090a4");
        rect(ctx, B.x + 2, B.y + 4, 14, 1, active ? ledCol : "#506074");

        // Luciérnagas en los arrozales en verano despejado.
        drawFireflies(ctx, w, P, t, w.yH + 2, w.yEm - 2);
    }

    function stepEstacion(w, dt, hour, P) {
        var R = Math.random, W = w.W, i;
        tame(w, true);
        if (w.clock.pulse > 0) w.clock.pulse -= dt;
        if (w.bike.light > 0) w.bike.light -= dt;
        if (w.bike.ring > 0) w.bike.ring -= dt;
        for (i = 0; i < w.vends.length; i++) {
            if (w.vends[i].drop > 0) w.vends[i].drop = Math.max(0, w.vends[i].drop - dt * 2);
            if (w.vends[i].flash > 0) w.vends[i].flash = Math.max(0, w.vends[i].flash - dt);
        }

        // 1. Tren local (en la vía trasera junto al andén).
        var tr = w.train;
        if (tr.honk > 0) tr.honk -= dt;
        if (tr.st === "wait") {
            tr.tm -= dt;
            if (tr.tm <= 0) {
                tr.dir = R() < 0.55 ? -1 : 1;
                tr.x = tr.dir < 0 ? W + 24 : -tr.totalW - 24;
                tr.v = 48;
                tr.st = "approach";
            }
        } else if (tr.st === "approach") {
            var dist = Math.abs(tr.stopX - tr.x);
            tr.v = clamp(dist * 0.9 + 5, 6, 52);
            tr.x += tr.dir * tr.v * dt;
            if ((tr.dir < 0 && tr.x <= tr.stopX) || (tr.dir > 0 && tr.x >= tr.stopX)) {
                tr.x = tr.stopX; tr.v = 0; tr.st = "stop"; tr.tm = 8 + R() * 5;
            }
        } else if (tr.st === "stop") {
            tr.tm -= dt;
            tr.doors = clamp(tr.doors + (tr.tm > 1.2 ? dt * 2.4 : -dt * 2.8), 0, 1);
            if (tr.tm <= 0) { tr.st = "depart"; tr.doors = 0; tr.v = 4; }
        } else if (tr.st === "depart") {
            tr.v = Math.min(58, tr.v + 18 * dt);
            tr.x += tr.dir * tr.v * dt;
            if ((tr.dir < 0 && tr.x + tr.totalW < -24) || (tr.dir > 0 && tr.x > W + 24)) {
                tr.st = "wait"; tr.tm = 10 + R() * 12;
            }
        }

        // 2. Tren expreso delantero + barrera del cruce ferroviario.
        var ex = w.express;
        var exTotal = ex.cars * (ex.carW + 2);
        var wantGate = 0;
        if (!ex.active) {
            ex.tm -= dt;
            if (ex.tm < 3.2) wantGate = 1; // baja la barrera antes de cruzar
            if (ex.tm <= 0) {
                ex.active = true;
                ex.dir = R() < 0.5 ? 1 : -1;
                ex.x = ex.dir > 0 ? -exTotal - 20 : W + 20;
                ex.v = 95 + R() * 30;
            }
        } else {
            wantGate = 1;
            ex.x += ex.dir * ex.v * dt;
            if ((ex.dir > 0 && ex.x > W + 24) || (ex.dir < 0 && ex.x + exTotal < -24)) {
                ex.active = false;
                ex.tm = 24 + R() * 24;
            }
        }
        w.crossing.gate += clamp(wantGate - w.crossing.gate, -dt * 1.4, dt * 1.4);

        // 3. Trenecito lejano en el terraplén.
        var ft = w.farTrain;
        if (!ft.active) {
            ft.tm -= dt;
            if (ft.tm <= 0) { ft.active = true; ft.dir = R() < 0.5 ? 1 : -1; ft.x = ft.dir > 0 ? -44 : W + 10; ft.v = 14 + R() * 8; }
        } else {
            ft.x += ft.dir * ft.v * dt;
            if (ft.x < -50 || ft.x > W + 50) { ft.active = false; ft.tm = 18 + R() * 26; }
        }

        // 4. Pasajeros esperando en el andén: sacan paraguas al llover y saludan si los tocan.
        var night = P.night > 0.45;
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind !== "lofi_waiter") continue;
            if (c.wave > 0) c.wave -= dt;
            c.umbrella = P.rain > 0.25 ? c.umbCol : null;
            c.phone = night && !c.umbrella && (c.seed % 3 !== 0);
            if (tr.st === "approach" || tr.st === "stop") c.dir = tr.x + tr.carW * 0.5 > c.x ? 1 : -1;
        }

        // 5. Pétalos de hortensias (al tocarlas).
        for (i = w.petals.length - 1; i >= 0; i--) {
            var pt = w.petals[i];
            pt.age += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 10 * dt;
            if (pt.age > pt.life) w.petals.splice(i, 1);
        }
    }

    function drawTrainBody(ctx, tr, baseY, P, t, isExpress) {
        var night = P.night > 0.35, cw = tr.carW, ch = tr.carH, i, wx;
        var body = lit(tr.col, P), bodyC = css(body), roofC = css(lit([156, 160, 172], P));
        var stripeC = css(lit(tr.stripe, P)), goldC = css(lit([236, 184, 72], P));
        var winC = night || P.rain > 0.4 ? "#ffdf96" : css(mix(lit([96, 128, 158], P), P.hor, 0.25));
        var darkC = css(lit([48, 52, 64], P));
        var y0 = baseY - ch;

        for (i = 0; i < tr.cars; i++) {
            var x0 = Math.round(tr.x + i * (cw + 2));
            if (x0 + cw < -4 || x0 > (tr.W || 1000) + 4) continue;
            // Sombra inferior y ruedas.
            rect(ctx, x0 + 2, baseY - 2, cw - 4, 3, darkC);
            rect(ctx, x0 + 8, baseY - 2, 6, 4, "#242630"); rect(ctx, x0 + cw - 14, baseY - 2, 6, 4, "#242630");
            // Carrocería.
            rect(ctx, x0, y0, cw, ch - 2, bodyC);
            rect(ctx, x0, y0 - 2, cw, 2, roofC);
            rect(ctx, x0 + 6, y0 - 3, 10, 1, darkC); // aire acondicionado
            rect(ctx, x0 + cw - 16, y0 - 3, 10, 1, darkC);
            // Franja lateral característica.
            rect(ctx, x0, y0 + ch - 8, cw, 4, stripeC);
            rect(ctx, x0, y0 + ch - 10, cw, 1, goldC);
            // Ventanas y siluetas de pasajeros.
            for (wx = x0 + 5; wx < x0 + cw - 9; wx += 11) {
                var isDoor = Math.abs(wx - (x0 + Math.round(cw * 0.34))) < 5 || Math.abs(wx - (x0 + Math.round(cw * 0.68))) < 5;
                if (isDoor) {
                    var open = (!isExpress && tr.doors > 0.1) ? Math.round(tr.doors * 3) : 0;
                    rect(ctx, wx, y0 + 3, 9, ch - 6, night ? "#ffdc94" : css(lit([136, 146, 158], P)));
                    if (open === 0) {
                        rect(ctx, wx + 4, y0 + 3, 1, ch - 6, darkC);
                        rect(ctx, wx + 1, y0 + 4, 7, 7, winC);
                    } else {
                        rect(ctx, wx, y0 + 3, 4 - open, ch - 6, css(mul(body, 0.88)));
                        rect(ctx, wx + 5 + open, y0 + 3, 4 - open, ch - 6, css(mul(body, 0.88)));
                    }
                } else {
                    rect(ctx, wx, y0 + 4, 8, 8, winC);
                    rect(ctx, wx, y0 + 4, 8, 1, darkC);
                    if (night && hash2(i * 19 + wx, 7) < 0.45) {
                        rect(ctx, wx + 2, y0 + 7, 3, 5, "#463646"); // silueta sentado
                    }
                }
            }
            // Pantógrafo en el primer vagón.
            if (i === 0) {
                var px = x0 + Math.round(cw * 0.48);
                pixLine(ctx, px - 5, y0 - 2, px, y0 - 8, darkC);
                pixLine(ctx, px + 5, y0 - 2, px, y0 - 8, darkC);
                rect(ctx, px - 4, y0 - 8, 9, 1, darkC);
            }
            // Acople entre vagones.
            if (i + 1 < tr.cars) rect(ctx, x0 + cw, y0 + 3, 2, ch - 6, darkC);
            // Resplandor cálido del tren en las noches.
            if (night) {
                ctx.globalAlpha = 0.16;
                rect(ctx, x0 + 2, y0 + 3, cw - 4, 10, "#ffd88a");
                ctx.globalAlpha = 0.12;
                rect(ctx, x0, baseY + 1, cw, 3, "#ffd88a");
                ctx.globalAlpha = 1;
            }
        }
        // Faro delantero y luces traseras.
        var frontX = tr.dir > 0 ? Math.round(tr.x + tr.cars * (cw + 2) - 2) : Math.round(tr.x);
        var backX = tr.dir > 0 ? Math.round(tr.x) : Math.round(tr.x + tr.cars * (cw + 2) - 2);
        rect(ctx, frontX - (tr.dir > 0 ? 1 : 0), y0 + ch - 7, 2, 2, tr.honk > 0 ? "#ffffff" : "#fff4b8");
        rect(ctx, backX - (tr.dir < 0 ? 1 : 0), y0 + ch - 7, 2, 2, "#ff4848");
        if (night || P.rain > 0.3 || tr.honk > 0) {
            var beam = tr.honk > 0 ? 44 : 30;
            ctx.fillStyle = "#fff4c0";
            for (var dx = 1; dx < beam; dx++) {
                var hh = 1 + Math.floor(dx * 0.14);
                ctx.globalAlpha = (tr.honk > 0 ? 0.3 : 0.18) * (1 - dx / beam);
                ctx.fillRect(frontX + tr.dir * dx, y0 + ch - 6 - hh, 1, hh * 2 + 1);
            }
            ctx.globalAlpha = 1;
        }
    }

    function lifeEstacion(ctx, w, P, t) {
        var i;
        // Trenecito lejano en el terraplén.
        if (w.farTrain.active) {
            var ft = w.farTrain, fx = Math.round(ft.x), fy = w.yEm - 4;
            rect(ctx, fx, fy, 34, 4, css(lit([216, 212, 200], P)));
            rect(ctx, fx, fy + 3, 34, 1, css(lit([68, 146, 114], P)));
            for (i = 2; i < 32; i += 4) rect(ctx, fx + i, fy + 1, 2, 1, P.night > 0.3 ? "#ffe090" : css(lit([100, 120, 150], P)));
        }
        // Tren local en la vía trasera del andén (detrás de la gente).
        if (w.train.st !== "wait") drawTrainBody(ctx, w.train, w.yRailBack + 1, P, t, false);
        // Pétalos de hortensias si las tocaron.
        for (i = 0; i < w.petals.length; i++) {
            var pt = w.petals[i];
            ctx.globalAlpha = clamp(1 - pt.age / pt.life, 0, 1);
            rect(ctx, Math.round(pt.x), Math.round(pt.y), 2, 1, css(lit(pt.col, P)));
        }
        ctx.globalAlpha = 1;
        // Destello instantáneo del farolito de la bicicleta al tocarla.
        if (w.bike.light > 0) {
            ctx.globalAlpha = 0.42;
            disc(ctx, w.bike.x + 16, w.bike.y - 10, 5, "#fff4b8");
            ctx.globalAlpha = 1;
            rect(ctx, w.bike.x + 15, w.bike.y - 10, 2, 1, "#ffffff");
        }
        // Barrera y luces rojas del cruce ferroviario (en capa de vida para animarse a 12 fps).
        drawEstCrossingDyn(ctx, w, P, t);
    }

    function drawEstCrossingDyn(ctx, w, P, t) {
        var cr = w.crossing, x = cr.x, y = cr.y, active = cr.gate > 0.05;
        // Barrera / pluma que gira desde vertical (gate=0) a horizontal (gate=1).
        var ang = -Math.PI / 2 - cr.gate * (Math.PI / 2 - 0.06);
        var len = Math.max(28, Math.round(w.W * 0.075));
        for (var s = 0; s < len; s++) {
            var bx = Math.round(x - 1 + Math.cos(ang) * s), by = Math.round(y - 10 + Math.sin(ang) * s);
            rect(ctx, bx, by, 2, 2, Math.floor(s / 4) % 2 ? "#26262e" : "#f2d248");
        }
        // Dos luces rojas alternantes en el poste del cruce.
        if (active) {
            var ly = y - 28;
            var leftOn = OPT.noFlash ? true : Math.floor(t * 3) % 2 === 0;
            var rightOn = OPT.noFlash ? true : !leftOn;
            if (leftOn) {
                ctx.globalAlpha = 0.35; disc(ctx, x - 5, ly, 5, "#ff4438"); ctx.globalAlpha = 1;
                rect(ctx, x - 6, ly - 1, 3, 2, "#ff6858");
            }
            if (rightOn) {
                ctx.globalAlpha = 0.35; disc(ctx, x + 6, ly, 5, "#ff4438"); ctx.globalAlpha = 1;
                rect(ctx, x + 5, ly - 1, 3, 2, "#ff6858");
            }
        }
    }

    function frontEstacion(ctx, w, P) {
        var H = w.H, i, k, x, y;
        var wood = lit([140, 108, 82], P), woodC = css(wood), woodD = css(mul(wood, 0.78));
        // Cerca baja de madera en primer plano.
        var fy = H - 14;
        for (x = w.fenceA; x <= w.fenceB; x += 14) {
            rect(ctx, x, fy, 2, 14, woodC);
            rect(ctx, x + 1, fy, 1, 14, woodD);
        }
        rect(ctx, w.fenceA, fy + 3, w.fenceB - w.fenceA + 2, 2, woodC);
        rect(ctx, w.fenceA, fy + 8, w.fenceB - w.fenceA + 2, 2, woodD);

        // Bicicleta turquesa recargada en la cerca (como en escenas_lofi.py).
        var bk = w.bike, bx = bk.x, by = bk.y, frame = css(lit([62, 152, 162], P)), tire = css(lit([38, 38, 48], P));
        for (k = 0; k < 2; k++) {
            var wx = bx + k * 14, wy = by - 4;
            rect(ctx, wx - 3, wy - 4, 7, 1, tire); rect(ctx, wx - 3, wy + 4, 7, 1, tire);
            rect(ctx, wx - 4, wy - 3, 1, 7, tire); rect(ctx, wx + 4, wy - 3, 1, 7, tire);
            rect(ctx, wx, wy, 1, 1, css(lit([180, 184, 194], P)));
        }
        pixLine(ctx, bx, by - 4, bx + 6, by - 11, frame);
        pixLine(ctx, bx + 6, by - 11, bx + 13, by - 11, frame);
        pixLine(ctx, bx + 13, by - 11, bx + 14, by - 4, frame);
        pixLine(ctx, bx + 6, by - 11, bx + 7, by - 4, frame);
        pixLine(ctx, bx, by - 4, bx + 7, by - 4, frame);
        rect(ctx, bx + 4, by - 13, 4, 1, tire);
        rect(ctx, bx + 13, by - 14, 1, 3, css(lit([180, 184, 194], P)));
        rect(ctx, bx + 13, by - 14, 3, 1, tire);
        rect(ctx, bx + 15, by - 12, 4, 3, css(lit([188, 148, 98], P)));
        if (bk.light > 0 || P.night > 0.45) {
            rect(ctx, bx + 15, by - 10, 1, 1, "#fff2b0");
            if (bk.light > 0) { ctx.globalAlpha = 0.35; disc(ctx, bx + 17, by - 10, 4, "#fff2b0"); ctx.globalAlpha = 1; }
        }

        // Poste fijo del paso a nivel (cruz de San Andrés y caja de luces).
        var cr = w.crossing, cx = cr.x, cy = cr.y;
        for (y = cy - 46; y < cy + 4; y += 4) {
            rect(ctx, cx, y, 2, 2, css(lit([236, 236, 236], P)));
            rect(ctx, cx, y + 2, 2, 2, css(lit([38, 38, 44], P)));
        }
        var yel = css(lit([244, 212, 46], P)), dk = css(lit([40, 40, 46], P));
        pixLine(ctx, cx - 8, cy - 44, cx + 10, cy - 34, yel);
        pixLine(ctx, cx - 8, cy - 43, cx + 10, cy - 33, yel);
        pixLine(ctx, cx - 8, cy - 34, cx + 10, cy - 44, yel);
        pixLine(ctx, cx - 8, cy - 33, cx + 10, cy - 43, yel);
        rect(ctx, cx - 7, cy - 30, 16, 2, dk);
        rect(ctx, cx - 7, cy - 29, 4, 3, dk); rect(ctx, cx + 5, cy - 29, 4, 3, dk);

        // Arbustos de hortensias en primer plano.
        var leaf = lit([58, 118, 78], P), leafC = css(leaf), leafL = css(mix(leaf, [150, 200, 140], 0.25));
        for (i = 0; i < w.hydrangeas.length; i++) {
            var hy = w.hydrangeas[i], col = lit(hy.col, P), colC = css(col), colL = css(mix(col, [255, 255, 255], 0.38));
            disc(ctx, hy.x, hy.y, hy.r, leafC);
            disc(ctx, hy.x - 4, hy.y + 1, Math.round(hy.r * 0.78), leafL);
            for (k = 0; k < 5; k++) {
                var fx = hy.x - hy.r + 3 + Math.floor(hash2(hy.seed, k) * (hy.r * 2 - 6));
                var fy2 = hy.y - Math.floor(hash2(hy.seed, k + 9) * (hy.r - 1));
                disc(ctx, fx, fy2, 3, colC);
                rect(ctx, fx - 1, fy2 - 1, 1, 1, colL); rect(ctx, fx + 1, fy2, 1, 1, colL);
            }
        }
    }

    function pokeEstacion(w, x, y) {
        var R = Math.random, i;
        // Pasajeros esperando: saludan.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "lofi_waiter" && Math.abs(x - c.x) <= 5 && y >= c.y - 14 && y <= c.y + 1) {
                c.wave = 2.2;
                return "pasajero";
            }
        }
        // Reloj de la estación.
        var cdx = x - w.clock.x, cdy = y - w.clock.y, cr = w.clock.r + 4;
        if (cdx * cdx + cdy * cdy <= cr * cr) { w.clock.pulse = 2.4; return "reloj"; }
        // Máquinas expendedoras: sueltan una lata y destellan.
        for (i = 0; i < w.vends.length; i++) {
            var v = w.vends[i];
            if (x >= v.x - 1 && x <= v.x + v.w + 1 && y >= v.y - v.h - 1 && y <= v.y + 1) {
                v.drop = 1; v.flash = 2.0;
                return "expendedora";
            }
        }
        // Bicicleta: prende farolito.
        if (Math.abs(x - (w.bike.x + 8)) <= 11 && Math.abs(y - (w.bike.y - 6)) <= 9) { w.bike.light = 3.5; w.bike.ring = 1.5; return "bici"; }
        // Hortensias: sueltan pétalos.
        for (i = 0; i < w.hydrangeas.length; i++) {
            var hy = w.hydrangeas[i], hdx = x - hy.x, hdy = y - (hy.y - 4), hr = hy.r + 2;
            if (hdx * hdx + hdy * hdy <= hr * hr) {
                for (var k = 0; k < 7; k++) w.petals.push({ x: hy.x + (R() - 0.5) * 10, y: hy.y - 6, vx: (R() - 0.5) * 18, vy: -(12 + R() * 14), age: 0, life: 1.5 + R(), col: hy.col });
                return "hortensia";
            }
        }
        // Señal de cruce / vías delanteras: llama al tren expreso.
        if ((Math.abs(x - w.crossing.x) <= 12 && y >= w.crossing.y - 46) || (y >= w.yTrack - 4 && y <= w.yTrack + 14)) {
            if (!w.express.active) w.express.tm = Math.min(w.express.tm, 2.2);
            return "cruce";
        }
        // Tablero / tren local / vía trasera: llama al tren local o toca el silbato/faro.
        var tr = w.train;
        if ((x >= w.board.x - 2 && x <= w.board.x + w.board.w + 2 && y >= w.board.y - 2 && y <= w.board.y + w.board.h + 2) ||
            (y >= w.yRailBack - tr.carH && y <= w.yRailBack + 4)) {
            if (tr.st === "wait") tr.tm = 0;
            else { tr.honk = 1.6; if (tr.st === "stop") tr.tm = Math.min(tr.tm, 1.0); }
            return "tren";
        }
        return null;
    }

    CRITTERS.lofi_waiter = function (ctx, c, P) { drawPerson(ctx, c, P); };
    CRITTERS.lofi_train = function (ctx, c, P, t) { if (c.active) drawTrainBody(ctx, c, c.y, P, t, true); };

    SCENES.estacion = { create: createEstacion, draw: drawEstacion, front: frontEstacion, ambient: ambientEstacion,
        step: stepEstacion, life: lifeEstacion, tint: tintEstacion, poke: pokeEstacion };

    // ======================================================================================
    // ---------- escena 3: faro en la bruma ----------
    // ======================================================================================

    var FARO_FLOWERS = [[248, 248, 238], [248, 214, 82], [230, 124, 172], [174, 154, 238]];
    var FARO_BOXES = [[206, 82, 66], [64, 124, 174], [224, 184, 68], [86, 156, 114]];

    function createFaro(W, H, seed, opts) {
        var R = rng(seed || 29), i, x, y;
        var w = baseWorld(W, H, opts, "faro_bruma");
        // Usamos agua y barcos propios para recortarlos limpiamente contra el acantilado.
        w.noGulls = false; w.noBoats = true; w.noWater = true; w.crowd = 5;

        // Proporciones verticales.
        w.yW = Math.round(H * 0.57);                   // horizonte marino
        w.yCapeTop = Math.round(H * 0.43);             // cima del cabo (donde van el faro y la casa)
        w.yCapeBot = Math.round(H * 0.77);             // base del cabo donde rompen las olas
        w.yP = Math.round(H * 0.83);                   // ladera de pasto / paseo del frente
        w.base = w.yW; w.wBot = w.yP + 2; w.ground = w.yP; w.axis = w.yW;
        w.hero = Math.round(W * 0.34);
        w.span = [0.54, 0.94];                         // sol y luna recorren el mar abierto a la derecha

        // Islas lejanas en el horizonte.
        w.islands = [
            { x: Math.round(W * 0.10), w: ri(R, 26, 44), h: ri(R, 6, 11) },
            { x: Math.round(W * 0.76), w: ri(R, 40, 68), h: ri(R, 9, 16) },
            { x: Math.round(W * 0.93), w: ri(R, 18, 30), h: ri(R, 4, 8) }
        ];

        // Perfil del cabo rocoso (centrado en w.hero): cliffTop[x] < yCapeBot donde hay roca.
        var capeW = Math.max(104, Math.round(W * 0.34));
        var capeCx = w.hero + 4;
        w.cliffTop = [];
        w.cliffL = W; w.cliffR = 0;
        for (x = 0; x < W; x++) {
            var dx = (x - capeCx) / (capeW * 0.5);
            var top = w.yCapeBot + 10;
            if (dx >= -1.05 && dx <= 1.25) {
                if (dx < -0.42) {
                    var uL = (-0.42 - dx) / 0.63;
                    top = w.yCapeTop + (w.yCapeBot - w.yCapeTop) * Math.pow(uL, 1.25);
                } else if (dx <= 0.32) {
                    top = w.yCapeTop + Math.sin(dx * 5) * 1.5;
                } else {
                    var uR = (dx - 0.32) / 0.93;
                    top = w.yCapeTop + (w.yCapeBot - w.yCapeTop) * Math.pow(uR, 1.3);
                }
                top += (hash2(Math.floor(x / 3), 13) - 0.5) * 4;
                top = Math.round(top);
            }
            if (top < w.yCapeBot) {
                if (x < w.cliffL) w.cliffL = x;
                if (x > w.cliffR) w.cliffR = x;
            }
            w.cliffTop.push(top);
        }
        // Peñascos en el agua al pie del cabo.
        w.rocks = [
            { x: Math.max(8, w.cliffL - 16), y: w.yCapeBot - 2, rx: 10, ry: 5 },
            { x: Math.min(W - 10, w.cliffR + 12), y: w.yCapeBot - 4, rx: 12, ry: 6 },
            { x: Math.min(W - 8, w.cliffR + 34), y: w.yCapeBot - 1, rx: 7, ry: 4 }
        ];

        // Faro imponente (sobre el lado izquierdo de la meseta).
        var lhX = w.hero - 12, lhH = Math.max(48, Math.round(H * 0.235));
        var lhBase = w.cliffTop[clamp(lhX, 0, W - 1)] + 2;
        w.lh = {
            x: lhX, base: lhBase, h: lhH, top: lhBase - lhH,
            lx: lhX, ly: lhBase - lhH - 7,
            ang: 0.4, boost: 0, flash: 0
        };

        // Casa del guardafaros junto al faro.
        var cX = lhX + 20, cW = Math.max(30, Math.round(W * 0.072)), cH = Math.max(15, Math.round(H * 0.064));
        var cBase = w.cliffTop[clamp(cX + Math.round(cW / 2), 0, W - 1)] + 2;
        w.keeper = { x: cX, base: cBase, w: cW, h: cH, litForce: null, smokeBoost: 0 };
        // La roca sube a recibir el faro y la casa: explanada bajo cada construcción y un talud que baja
        // hasta el perfil del cabo, para que ninguna esquina quede al aire sobre la ladera.
        function seatOnCape(x0, x1, base) {
            for (var sx = x0 - 16; sx <= x1 + 16; sx++) {
                if (sx < 0 || sx >= W) continue;
                var dd = sx < x0 ? x0 - sx : (sx > x1 ? sx - x1 : 0);
                w.cliffTop[sx] = Math.min(w.cliffTop[sx], base - 2 + Math.round(dd * 1.1));
            }
        }
        seatOnCape(lhX - 10, lhX + 10, lhBase);
        seatOnCape(cX - 1, cX + cW, cBase);

        // Ladera de pasto del primer plano.
        w.hill = [];
        for (x = 0; x < W; x++) {
            w.hill.push(Math.round(w.yP + Math.sin(x * 0.022 + 0.8) * 3 + Math.sin(x * 0.06) * 1.5));
        }
        // Flores silvestres en la ladera.
        w.wildflowers = [];
        for (i = 0; i < Math.max(28, Math.round(W / 12)); i++) {
            var fx = ri(R, 2, W - 3), fy = ri(R, w.hill[fx] + 1, H - 3);
            w.wildflowers.push({ x: fx, y: fy, col: pick(R, FARO_FLOWERS) });
        }
        // Banca mirando al faro y farol costero cerca de w.hero.
        var bx = clamp(w.hero - 36, 12, W - 48);
        w.faroBench = { x: bx, y: w.hill[clamp(bx + 12, 0, W - 1)] + 4, w: 26 };
        var flX = clamp(w.hero + 18, 20, W - 20);
        w.faroLamp = { x: flX, y: w.hill[flX] + 4, bright: 0 };

        // Cerca de postes con cuerda en el lado derecho del paseo.
        w.ropePosts = [];
        for (x = Math.min(W - 24, flX + 28); x < W + 10; x += 28) w.ropePosts.push(x);
        // Gaviota posada en un poste de la cerca.
        var gp = w.ropePosts.length > 1 ? w.ropePosts[1] : Math.round(W * 0.72);
        w.perchGull = { homeX: gp, homeY: w.hill[clamp(gp, 0, W - 1)] - 14, x: gp, y: w.hill[clamp(gp, 0, W - 1)] - 14, st: "sit", vx: 0, vy: 0, tm: 0, ph: R() * 6 };

        // Líneas de textura de agua.
        w.waterLines = [];
        for (i = 0; i < Math.max(40, Math.round(W / 8)); i++)
            w.waterLines.push({ x: ri(R, 0, W - 12), y: ri(R, w.yW + 2, w.yP - 2), len: ri(R, 4, 14), light: R() < 0.5 });

        // Carriles para caminantes sobre el sendero del frente.
        w.lanes = [Math.min(H - 6, w.yP + 10), Math.min(H - 3, w.yP + 15)];

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.yW, w.cliffTop[x]));
        for (i = 0; i < w.islands.length; i++) {
            var isl = w.islands[i];
            for (x = -isl.w; x <= isl.w; x++) {
                var ih = Math.round(isl.h * Math.sqrt(Math.max(0, 1 - (x / isl.w) * (x / isl.w))));
                skyMin(w, isl.x + x, isl.x + x + 1, w.yW - ih);
            }
        }
        skyMin(w, w.lh.x - 7, w.lh.x + 8, w.lh.top - 16);
        skyMin(w, w.keeper.x - 3, w.keeper.x + w.keeper.w + 3, w.keeper.base - w.keeper.h - 10);

        genSky(w, R);
        initLife(w, R);
        // Bruma costera suave por omisión (respeta w.lock si el usuario fija clear/rain/snow).
        w.fog = w.fogTarget = 0.38;
        w.rainChance = 0.35;
        w.timers.fog = 320 + R() * 480;

        // Barcos propios (carguero lejano detrás del cabo, velero en mar abierto, barca cercana con farol).
        w.faroBoats = [
            { kind: "cargo", x: Math.round(W * 0.68), y: w.yW + 2, dir: -1, speed: 3.2, boxes: [0, 1, 2, 0, 3], honk: 0, behind: true },
            { kind: "sail", x: Math.round(W * 0.78), y: w.yW + Math.round((w.yCapeBot - w.yW) * 0.45), dir: -1, speed: 4.5, honk: 0, behind: true },
            { kind: "row", x: Math.round(W * 0.56), y: Math.min(w.yP - 4, w.yCapeBot + 5), dir: 1, speed: 5.5, honk: 0, behind: false, ph: R() * 6 }
        ];
        w.fishes = [];
        w.timers.fish = 5;
        return w;
    }

    function tintFaro(P) {
        var n = P.night;
        P.top = mix(P.top, [12, 24, 52], 0.25 * n);
        P.mid = mix(P.mid, [28, 50, 86], 0.24 * n);
        P.hor = mix(P.hor, [180, 146, 152], 0.16 * (1 - n * 0.4));
        P.fogc = mix(P.fogc, [146, 166, 206], 0.25 * n);
    }

    // Indica si el punto (x, y) está cubierto por la roca del cabo.
    function inCliff(w, x, y) {
        var xi = clamp(Math.round(x), 0, w.W - 1);
        return y >= w.cliffTop[xi] && y <= w.yCapeBot + 2;
    }

    function drawFaro(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, yP = w.yP, i, x, y, k;
        var night = P.night > 0.35, sc = P.snowCover, snowC = lit([238, 242, 250], P);
        ctx.clearRect(0, 0, W, H);
        w.lofiT = t;

        // 1. Islas lejanas.
        var islC = css(mix(lit([92, 114, 146], P), P.haze, 0.55));
        for (i = 0; i < w.islands.length; i++) {
            var is = w.islands[i];
            for (x = -is.w; x <= is.w; x++) {
                var hh = Math.round(is.h * Math.sqrt(Math.max(0, 1 - (x / is.w) * (x / is.w))));
                if (hh > 0) rect(ctx, is.x + x, yW - hh, 1, hh + 1, islC);
            }
        }

        // 2. Mar profundo con textura horizontal.
        var deep = mix(P.waterDeep, [32, 54, 96], P.night * 0.25);
        var nearW = mix(P.water, [76, 138, 174], 0.35 * P.amb);
        for (y = yW; y < yP + 4; y += 2) {
            var u = clamp((y - yW) / Math.max(1, yP - yW), 0, 1);
            rect(ctx, 0, y, W, 2, css(mix(deep, nearW, Math.pow(u, 0.85))));
        }
        rect(ctx, 0, yW, W, 1, css(mix(P.hor, deep, 0.35)));
        ctx.globalAlpha = 0.32;
        var wl = css(mix(nearW, [240, 248, 255], 0.3)), wd = css(mul(deep, 0.78));
        for (i = 0; i < w.waterLines.length; i++) {
            var l = w.waterLines[i];
            rect(ctx, l.x, l.y, l.len, 1, l.light ? wl : wd);
        }
        ctx.globalAlpha = 1;

        // 3. Acantilado / cabo rocoso con estratos y pasto en la cima.
        var rock = lit([134, 124, 122], P), rockL = mix(rock, [230, 222, 210], 0.2), rockD = mul(rock, 0.76), rockF = mul(rock, 0.62);
        var grass = lit([92, 146, 86], P);
        if (sc > 0.15) grass = mix(grass, snowC, clamp(sc * 0.85, 0, 0.88));
        var grassC = css(grass), grassD = css(mul(grass, 0.78));
        for (x = w.cliffL; x <= w.cliffR; x++) {
            var top = w.cliffTop[x];
            if (top >= w.yCapeBot) continue;
            var face = x > w.hero + 8;
            rect(ctx, x, top, 1, w.yCapeBot - top + 1, css(face ? rockD : rock));
            for (y = top + 3; y < w.yCapeBot; y += 4) {
                var n = hash2(Math.floor(x / 5), y);
                if (n < 0.38) rect(ctx, x, y, 1, 2, css(face ? rockF : rockD));
                else if (!face && n > 0.74) rect(ctx, x, y, 1, 1, css(rockL));
            }
            var gh = 2 + Math.floor(hash2(Math.floor(x / 4), 19) * 3);
            rect(ctx, x, top, 1, gh, grassC);
            rect(ctx, x, top + gh, 1, 1, grassD);
        }
        // Peñascos en el agua.
        for (i = 0; i < w.rocks.length; i++) {
            var rk = w.rocks[i];
            ell(ctx, rk.x, rk.y, rk.rx, rk.ry, css(rockD));
            ell(ctx, rk.x - 2, rk.y - 1, Math.max(2, rk.rx - 3), Math.max(2, rk.ry - 2), css(rock));
            if (sc > 0.25) rect(ctx, rk.x - Math.floor(rk.rx * 0.5), rk.y - rk.ry, rk.rx, 1, css(snowC));
        }

        // 4. Casa del guardafaros.
        var K = w.keeper, kw = lit([238, 234, 224], P), kr = lit([192, 68, 60], P);
        rect(ctx, K.x, K.base - K.h, K.w, K.h, css(kw));
        rect(ctx, K.x + K.w - 3, K.base - K.h, 3, K.h, css(mul(kw, 0.8)));
        // Techo a dos aguas + chimenea.
        var roofH = Math.max(7, Math.round(K.h * 0.5));
        for (k = 0; k < roofH; k++) {
            var hw = Math.round((K.w / 2 + 3) * (1 - k / roofH));
            rect(ctx, K.x + Math.round(K.w / 2) - hw, K.base - K.h - k, hw * 2, 1, sc > 0.2 && k > 1 ? css(snowC) : css(k % 2 ? kr : mul(kr, 0.9)));
        }
        rect(ctx, K.x + K.w - 8, K.base - K.h - roofH - 2, 4, roofH + 1, css(lit([148, 72, 62], P)));
        // Ventanas y puerta.
        var kLit = K.litForce !== null ? K.litForce : (night || P.rain > 0.35 || P.fog > 0.45);
        var kWin = kLit ? "#ffd484" : css(mix(lit([84, 112, 146], P), P.hor, 0.3));
        var nWin = K.w >= 34 ? 3 : 2;
        for (i = 0; i < nWin; i++) {
            var wx = K.x + 4 + i * Math.floor((K.w - 10) / Math.max(1, nWin - 1));
            if (i === 1 && nWin === 3) continue; // espacio sobre la puerta
            rect(ctx, wx, K.base - K.h + 4, 5, 5, kWin);
            rect(ctx, wx + 2, K.base - K.h + 4, 1, 5, css(mul(kw, 0.7)));
        }
        rect(ctx, K.x + Math.round(K.w / 2) - 3, K.base - 8, 6, 8, css(lit([92, 68, 54], P)));
        rect(ctx, K.x + Math.round(K.w / 2) - 1, K.base - 6, 2, 2, kWin);

        // 5. Faro icónico (torre blanca con franjas rojas, balcón, linterna y cúpula).
        var Lh = w.lh, white = lit([242, 240, 234], P), red = lit([206, 60, 58], P), iron = css(lit([54, 56, 68], P));
        var stripeH = Math.max(7, Math.round(Lh.h / 7));
        for (y = Lh.top; y < Lh.base; y++) {
            var ty = (y - Lh.top) / Lh.h;
            var halfW = Math.round(4.5 + ty * 4.5);
            var isRed = Math.floor((y - Lh.top) / stripeH) % 2 === 1;
            var col = isRed ? red : white;
            rect(ctx, Lh.x - halfW, y, halfW * 2 + 1, 1, css(col));
            rect(ctx, Lh.x + Math.floor(halfW * 0.35), y, Math.ceil(halfW * 0.65) + 1, 1, css(mul(col, 0.78)));
            rect(ctx, Lh.x - halfW, y, 1, 1, css(mix(col, [255, 255, 255], 0.18)));
        }
        // Puerta y ventanitas de la torre.
        rect(ctx, Lh.x - 2, Lh.base - 7, 4, 7, iron);
        rect(ctx, Lh.x - 1, Lh.top + Math.round(Lh.h * 0.3), 2, 3, kLit ? "#ffd68a" : iron);
        rect(ctx, Lh.x - 1, Lh.top + Math.round(Lh.h * 0.62), 2, 3, kLit ? "#ffd68a" : iron);
        // Balcón con barandal.
        rect(ctx, Lh.x - 8, Lh.top - 2, 17, 2, iron);
        rect(ctx, Lh.x - 8, Lh.top - 5, 17, 1, sc > 0.25 ? css(snowC) : iron);
        for (x = Lh.x - 8; x <= Lh.x + 8; x += 2) rect(ctx, x, Lh.top - 5, 1, 3, iron);
        // Linterna acristalada.
        var lampOn = night || P.fog > 0.22 || P.rain > 0.3;
        rect(ctx, Lh.x - 5, Lh.top - 12, 11, 7, lampOn ? "#fff4be" : css(mix(lit([180, 214, 224], P), P.hor, 0.35)));
        rect(ctx, Lh.x - 5, Lh.top - 12, 1, 7, iron); rect(ctx, Lh.x + 5, Lh.top - 12, 1, 7, iron);
        rect(ctx, Lh.x, Lh.top - 12, 1, 7, iron);
        // Cúpula roja y pararrayos.
        for (k = 0; k < 6; k++) rect(ctx, Lh.x - (6 - k), Lh.top - 13 - k, (6 - k) * 2 + 1, 1, css(red));
        rect(ctx, Lh.x, Lh.top - 21, 1, 3, iron);

        // 6. Ladera de pasto / paseo del frente.
        var pGrass = lit([98, 152, 88], P), pDark = mul(pGrass, 0.78), pLight = mix(pGrass, [196, 226, 146], 0.22);
        if (sc > 0.1) { pGrass = mix(pGrass, snowC, sc * 0.82); pDark = mix(pDark, mul(snowC, 0.88), sc * 0.82); pLight = mix(pLight, snowC, sc * 0.82); }
        for (x = 0; x < W; x++) {
            var hy = w.hill[x];
            rect(ctx, x, hy, 1, H - hy, css(pGrass));
            rect(ctx, x, hy, 1, 2, css(pLight));
            if (x % 3 === 0) rect(ctx, x, hy + 4 + (x % 5), 1, 2, css(pDark));
        }
        // Caminito de tierra del paseo.
        var pathC = lit([158, 142, 122], P);
        if (sc > 0.2) pathC = mix(pathC, snowC, sc * 0.7);
        rect(ctx, 0, Math.min(H - 9, yP + 8), W, 7, css(pathC));
        rect(ctx, 0, Math.min(H - 9, yP + 8), W, 1, css(mul(pathC, 0.85)));
        // Flores silvestres.
        for (i = 0; i < w.wildflowers.length; i++) {
            var fl = w.wildflowers[i];
            if (fl.y >= yP + 8 && fl.y <= yP + 14) continue;
            rect(ctx, fl.x, fl.y, 2, 1, css(lit(fl.col, P)));
        }
        // Banca de madera mirando al mar.
        var bn = w.faroBench, bw = css(lit([146, 100, 68], P)), bd = css(lit([102, 70, 48], P));
        rect(ctx, bn.x, bn.y - 10, bn.w, 2, bw);
        rect(ctx, bn.x, bn.y - 7, bn.w, 2, bw);
        rect(ctx, bn.x, bn.y - 4, bn.w, 2, bw);
        rect(ctx, bn.x + 2, bn.y - 10, 2, 10, bd); rect(ctx, bn.x + bn.w - 4, bn.y - 10, 2, 10, bd);
        // Farol costero junto a la banca.
        var flp = w.faroLamp;
        rect(ctx, flp.x, flp.y - 26, 2, 26, iron);
        rect(ctx, flp.x - 2, flp.y - 31, 6, 5, night || P.fog > 0.35 ? "#ffe8a4" : css(lit([200, 214, 216], P)));
        rect(ctx, flp.x - 3, flp.y - 32, 8, 1, iron);
        rect(ctx, flp.x - 1, flp.y - 33, 4, 1, iron);
        // Cerca de postes con cuerda.
        for (i = 0; i < w.ropePosts.length; i++) {
            var px = w.ropePosts[i], py = w.hill[clamp(px, 0, W - 1)] + 4;
            rect(ctx, px, py - 18, 3, 18, bd);
            rect(ctx, px, py - 18, 3, 1, bw);
            if (i + 1 < w.ropePosts.length) {
                var nx = w.ropePosts[i + 1], ny = w.hill[clamp(nx, 0, W - 1)] + 4;
                drawWire(ctx, px + 2, nx, py - 14, ny - 14, 4, css(lit([198, 184, 148], P)));
            }
        }
    }

    function ambientFaro(ctx, w, P, t) {
        var W = w.W, yW = w.yW, yP = w.yP, i, x, y, tick = Math.floor(t * 4);
        var night = P.night > 0.35, N = nk(P);

        // 1. Ondas del agua y reflejo de sol/luna (solo donde NO está el cabo).
        var waveC = css(mix(P.water, [255, 255, 255], 0.36));
        ctx.fillStyle = waveC;
        for (i = 0; i < 42; i++) {
            var ry = yW + 2 + (i * 5) % Math.max(4, yP - yW - 4);
            var rx = Math.round((hash2(i, 1) * W + t * (2 + hash2(i, 3) * 4) * (i % 2 ? 1 : -1) + W * 4) % W);
            if (inCliff(w, rx, ry)) continue;
            ctx.globalAlpha = 0.2 + 0.12 * Math.sin(t * 1.4 + i);
            ctx.fillRect(rx, ry, 3 + Math.round(hash2(i, 2) * 5), 1);
        }
        ctx.globalAlpha = 1;

        var sun = sunPos(w, P.hour), moon = moonPos(w, P.hour), src = sun || moon;
        if (src && src.y >= w.sky[clamp(src.x, 0, W - 1)]) src = null;
        var veil = P.overcast > 0 ? Math.max(P.rain, P.overcast * 0.85) : P.rain;
        if (src && veil < 0.65) {
            var gc = sun ? css(mix([255, 246, 214], [255, 170, 110], sun.low)) : "#edf0ff";
            for (y = yW + 2; y < yP - 1; y += 2) {
                var fade = 1 - (y - yW) / Math.max(10, yP - yW + 8);
                var ww = Math.round((sun ? 3 : 2) + hash2(y, tick) * (sun ? 8 : 5) * fade);
                var gx = src.x - Math.floor(ww / 2) + Math.round(hash2(y + 77, tick) * 4 - 2);
                if (inCliff(w, gx + ww / 2, y)) continue;
                ctx.globalAlpha = (sun ? 0.55 : 0.45) * fade * (1 - veil);
                rect(ctx, gx, y, ww, 1, gc);
            }
            ctx.globalAlpha = 1;
        }

        // 2. Oleaje y espuma rompiendo al pie del acantilado y los peñascos.
        var foam = css(lit([242, 248, 255], P));
        for (x = w.cliffL - 6; x <= w.cliffR + 10; x += 4) {
            var swell = Math.sin(t * 1.8 + x * 0.12);
            if (swell > -0.1) {
                ctx.globalAlpha = 0.45 + 0.35 * swell;
                rect(ctx, x, w.yCapeBot + Math.round(swell * 1.5), 3 + (x % 3), 1, foam);
                if (swell > 0.55) rect(ctx, x + 1, w.yCapeBot - 1, 2, 1, foam);
            }
        }
        for (i = 0; i < w.rocks.length; i++) {
            var rk = w.rocks[i], sp = 0.5 + 0.5 * Math.sin(t * 2 + i * 2);
            ctx.globalAlpha = 0.4 + 0.4 * sp;
            rect(ctx, rk.x - rk.rx - 2, rk.y + rk.ry - 1, rk.rx * 2 + 4, 1, foam);
        }
        ctx.globalAlpha = 1;

        // 3. Humo de la chimenea y resplandor de la casa del guardafaros y del farol del paseo.
        var K = w.keeper;
        var roofH = Math.max(7, Math.round(K.h * 0.5));
        drawSmoke(ctx, P, K.x + K.w - 6, K.base - K.h - roofH - 3, t, 1, K.smokeBoost > 0 ? 1.4 : 0.85);
        var kLit = K.litForce !== null ? K.litForce : (night || P.rain > 0.35 || P.fog > 0.45);
        if (K.litForce !== null) {
            // Reflejar inmediatamente el toque sobre las ventanas de la casa del guardafaros.
            var kWinNow = kLit ? "#ffd484" : css(mix(lit([84, 112, 146], P), P.hor, 0.3));
            var nWin = K.w >= 34 ? 3 : 2;
            for (i = 0; i < nWin; i++) {
                if (i === 1 && nWin === 3) continue;
                var kwx = K.x + 4 + i * Math.floor((K.w - 10) / Math.max(1, nWin - 1));
                rect(ctx, kwx, K.base - K.h + 4, 5, 5, kWinNow);
            }
            rect(ctx, K.x + Math.round(K.w / 2) - 1, K.base - 6, 2, 2, kWinNow);
        }
        if (kLit) {
            ctx.globalAlpha = 0.22 * Math.max(N, 0.5);
            disc(ctx, K.x + K.w / 2, K.base - K.h + 7, 13, "#ffd484");
            ctx.globalAlpha = 1;
        }
        if (night || P.fog > 0.35 || w.faroLamp.bright > 0) {
            var flp = w.faroLamp, bk = w.faroLamp.bright > 0 ? 1.5 : 1;
            ctx.globalAlpha = clamp(0.28 * Math.max(N, 0.5) * bk, 0, 0.5);
            disc(ctx, flp.x + 1, flp.y - 29, 10, "#ffe49a");
            ctx.globalAlpha = 0.14 * Math.max(N, 0.5) * bk;
            ell(ctx, flp.x + 1, flp.y + 4, 16, 4, "#ffe090");
            ctx.globalAlpha = 1;
        }

        // 4. Bancos de bruma / niebla costera que flotan lentamente sobre el mar y el cabo.
        var mist = clamp(Math.max(P.fog, 0.18 + P.rain * 0.25), 0, 1);
        if (mist > 0.08) {
            var fogCol = css(mix(P.fogc, [226, 236, 250], night ? 0.12 : 0.35));
            ctx.fillStyle = fogCol;
            var bands = [w.yCapeTop + 14, yW + 10, w.yCapeBot - 4, yP - 5];
            for (i = 0; i < bands.length; i++) {
                var by = bands[i];
                for (var j = 0; j < 4; j++) {
                    var blen = 48 + Math.round(hash2(i * 11 + j, 3) * 86);
                    var bx = Math.round(((hash2(i * 11 + j, 7) * (W + blen) + t * (1.2 + i * 0.5 + j * 0.3)) % (W + blen)) - blen);
                    ctx.globalAlpha = mist * (j % 2 ? 0.15 : 0.10);
                    ctx.fillRect(bx, by - 1, blen, 2);
                    ctx.globalAlpha = mist * 0.07;
                    ctx.fillRect(bx + 8, by - 3, blen - 16, 1);
                    ctx.fillRect(bx + 6, by + 1, blen - 12, 1);
                }
            }
            ctx.globalAlpha = 1;
        }
    }

    function stepFaro(w, dt, hour, P) {
        var R = Math.random, W = w.W, i;
        tame(w, true);
        // Mantener un toque suave de bruma costera si el clima no está bloqueado.
        if (!w.lock && !w.liveWeather && w.fogTarget < 0.24) w.fogTarget = 0.24;

        // Giro del haz del faro.
        var spd = w.lh.boost > 0 ? 1.8 : 0.55;
        w.lh.ang += dt * spd;
        if (w.lh.boost > 0) w.lh.boost -= dt;
        if (w.lh.flash > 0) w.lh.flash -= dt;
        if (w.keeper.smokeBoost > 0) w.keeper.smokeBoost -= dt;
        if (w.faroLamp.bright > 0) w.faroLamp.bright -= dt;

        // Barcos.
        for (i = 0; i < w.faroBoats.length; i++) {
            var b = w.faroBoats[i];
            if (b.honk > 0) b.honk -= dt;
            b.x += b.dir * b.speed * dt;
            if (b.dir > 0 && b.x > W + 50) { b.x = -50; b.dir = R() < 0.5 ? 1 : -1; if (b.dir < 0) b.x = W + 50; }
            else if (b.dir < 0 && b.x < -50) { b.x = W + 50; b.dir = R() < 0.5 ? 1 : -1; if (b.dir > 0) b.x = -50; }
        }

        // Peces que saltan en el mar abierto.
        w.timers.fish -= dt;
        if (w.timers.fish <= 0) {
            w.timers.fish = 6 + R() * 10;
            var fx = clamp(w.cliffR + 24 + R() * Math.max(20, W - w.cliffR - 36), w.cliffR + 14, W - 12);
            var fy = ri(R, w.yW + 10, w.yP - 8);
            w.fishes.push({ x: fx, y: fy, age: 0, life: 0.9, dir: R() < 0.5 ? 1 : -1 });
        }
        for (i = w.fishes.length - 1; i >= 0; i--) {
            var fs = w.fishes[i];
            fs.age += dt;
            if (fs.age >= fs.life) {
                w.ripples.push({ x: fs.x + fs.dir * 8, y: fs.y, age: 0 });
                w.fishes.splice(i, 1);
            }
        }

        // Gaviota posada en el poste de la cerca.
        var g = w.perchGull;
        g.ph += dt;
        if (g.st === "fly") {
            g.x += g.vx * dt; g.y += g.vy * dt; g.vy -= 3 * dt;
            if (g.x < -12 || g.x > W + 12 || g.y < -12) { g.st = "gone"; g.tm = 10 + R() * 14; }
        } else if (g.st === "gone") {
            g.tm -= dt;
            if (g.tm <= 0) { g.st = "sit"; g.x = g.homeX; g.y = g.homeY; }
        }
    }

    function drawFaroBoat(ctx, w, b, P, t) {
        var x = Math.round(b.x), y = Math.round(b.y + Math.sin(t * 2 + (b.ph || 0)) * (b.kind === "row" ? 1 : 0));
        var d = b.dir, night = P.night > 0.35;
        // Si navega detrás del cabo, omitir columnas tapadas por el acantilado.
        function put(rx, ry, rw, rh, col) {
            if (!b.behind) { rect(ctx, rx, ry, rw, rh, col); return; }
            for (var cx = rx; cx < rx + rw; cx++) {
                if (cx < 0 || cx >= w.W) continue;
                if (!inCliff(w, cx, ry + rh - 1)) rect(ctx, cx, ry, 1, rh, col);
            }
        }
        if (b.kind === "cargo") {
            put(x - 20, y, 40, 4, css(lit([76, 66, 84], P)));
            put(x - 18, y + 3, 36, 1, css(lit([168, 62, 58], P)));
            var cabX = d > 0 ? x - 16 : x + 8;
            put(cabX, y - 5, 8, 5, css(lit([226, 226, 232], P)));
            put(cabX + 2, y - 4, 4, 2, night ? "#ffe49e" : css(lit([90, 120, 150], P)));
            for (var k = 0; k < 5; k++) {
                var bx = d > 0 ? x - 6 + k * 5 : x - 18 + k * 5;
                put(bx, y - 3, 4, 3, css(lit(FARO_BOXES[b.boxes[k] % FARO_BOXES.length], P)));
            }
            if (night || b.honk > 0) {
                put(d > 0 ? x + 19 : x - 20, y - 1, 1, 1, "#ff5858");
                put(cabX + 3, y - 6, 2, 1, b.honk > 0 ? "#ffffff" : "#ffe8a4");
            }
        } else if (b.kind === "sail") {
            var hull = css(lit([236, 234, 238], P)), s1 = css(lit([246, 246, 248], P)), s2 = css(lit([222, 108, 92], P));
            put(x - 7, y, 14, 2, hull); put(x - 5, y + 2, 10, 1, css(lit([120, 124, 140], P)));
            put(x, y - 13, 1, 13, css(lit([96, 84, 74], P)));
            for (var r = 0; r < 11; r++) {
                var sw = Math.floor(r * 0.55) + 1;
                put(d > 0 ? x - sw : x + 1, y - 12 + r, sw, 1, s1);
                if (r > 3) put(d > 0 ? x + 1 : x - Math.floor((r - 3) * 0.5) - 1, y - 12 + r, Math.floor((r - 3) * 0.5) + 1, 1, s2);
            }
            if (night || b.honk > 0) put(x, y - 14, 1, 1, "#fff2b0");
        } else {
            // Barca pesquera / de remos en primer plano con farolito.
            var rw = css(lit([126, 86, 62], P)), rwD = css(lit([88, 60, 44], P));
            rect(ctx, x - 7, y, 14, 2, rw); rect(ctx, x - 5, y + 2, 10, 1, rwD);
            rect(ctx, x - 1, y - 3, 2, 3, css(lit([56, 64, 82], P))); // silueta
            rect(ctx, x - 1, y - 5, 2, 2, css(lit([230, 194, 168], P)));
            // Remo moviéndose.
            var oar = Math.round(Math.sin(t * 3.2) * 2);
            pixLine(ctx, x, y - 1, x - d * 4 + oar, y + 3, rwD);
            // Farolito cálido en la proa.
            var lx = x + d * 6;
            rect(ctx, lx, y - 2, 1, 2, "#ffe6a0");
            if (night || b.honk > 0) {
                ctx.globalAlpha = b.honk > 0 ? 0.45 : 0.25;
                disc(ctx, lx, y - 2, 4, "#ffe296");
                ctx.globalAlpha = 1;
            }
        }
    }

    function lifeFaro(ctx, w, P, t) {
        var i, night = P.night > 0.35;
        // 1. Barcos (detrás y delante del cabo).
        for (i = 0; i < w.faroBoats.length; i++) drawFaroBoat(ctx, w, w.faroBoats[i], P, t);

        // 2. Peces saltando.
        var fishC = css(lit([202, 218, 232], P));
        for (i = 0; i < w.fishes.length; i++) {
            var fs = w.fishes[i], u = fs.age / fs.life;
            var fx = Math.round(fs.x + fs.dir * u * 8), fy = Math.round(fs.y - Math.sin(u * Math.PI) * 9);
            rect(ctx, fx, fy, 3, 1, fishC);
            rect(ctx, fx - fs.dir, fy + 1, 1, 1, fishC);
        }

        // 3. Gaviota posada o alzando vuelo.
        var g = w.perchGull, gw = css(lit([244, 244, 248], P)), gg = css(lit([148, 156, 174], P));
        if (g.st === "sit") {
            var gx = Math.round(g.x), gy = Math.round(g.y);
            rect(ctx, gx - 2, gy - 2, 5, 2, gw);
            rect(ctx, gx + 2, gy - 4, 2, 2, gw);
            rect(ctx, gx + 4, gy - 3, 1, 1, css(lit([240, 178, 56], P)));
            rect(ctx, gx - 2, gy - 2, 3, 1, gg);
        } else if (g.st === "fly") {
            var up = Math.floor(t * 7) % 2, gx2 = Math.round(g.x), gy2 = Math.round(g.y);
            rect(ctx, gx2 - 1, gy2, 3, 1, gw);
            rect(ctx, gx2 - 3, gy2 - up, 2, 1, gg); rect(ctx, gx2 + 2, gy2 - up, 2, 1, gg);
        }

        // 4. Haz doble giratorio del faro (a 12 fps para giro suave).
        var Lh = w.lh, lampOn = night || P.fog > 0.22 || P.rain > 0.3 || Lh.flash > 0;
        if (lampOn) {
            var strength = clamp(Math.max(P.night * 1.15, P.fog * 0.9, P.rain * 0.7, Lh.flash > 0 ? 1 : 0), 0.25, 1);
            var c = Math.cos(Lh.ang), s = Math.sin(Lh.ang);
            var maxLen = Math.round(w.W * 0.56);
            ctx.fillStyle = "#fff4c6";
            // Dos haces opuestos (como lente Fresnel real).
            for (var side = -1; side <= 1; side += 2) {
                var dir = side * (c >= 0 ? 1 : -1);
                var len = Math.round(maxLen * Math.abs(c));
                if (len < 6) continue;
                var tilt = 0.06 * s * side;
                for (var dx = 4; dx < len; dx += 2) {
                    var u2 = dx / len;
                    var cy2 = Math.round(Lh.ly + dx * tilt);
                    var hh = 2 + Math.floor(dx * 0.11);
                    ctx.globalAlpha = 0.26 * strength * (1 - u2) * (1 - u2 * 0.3);
                    ctx.fillRect(Lh.lx + dir * dx, cy2 - hh, 2, hh * 2 + 1);
                    // Núcleo más brillante del haz.
                    ctx.globalAlpha = 0.18 * strength * (1 - u2);
                    ctx.fillRect(Lh.lx + dir * dx, cy2 - Math.max(1, Math.floor(hh * 0.45)), 2, Math.max(2, Math.floor(hh * 0.9)));
                }
            }
            // Destello de la lente cuando el haz apunta hacia la cámara (suavizado con OPT.noFlash).
            var faceGlow = Math.pow(Math.max(0, Math.abs(s)), 5);
            var glowK = OPT.noFlash ? 0.3 : (0.35 + 0.55 * faceGlow + (Lh.flash > 0 ? 0.4 : 0));
            ctx.globalAlpha = clamp(0.28 * glowK * strength, 0, 0.75);
            disc(ctx, Lh.lx, Lh.ly, 5 + (OPT.noFlash ? 2 : faceGlow * 7), "#fff2bc");
            ctx.globalAlpha = clamp(0.12 * glowK * strength, 0, 0.35);
            disc(ctx, Lh.lx, Lh.ly, 14 + (OPT.noFlash ? 4 : faceGlow * 12), "#ffd890");
            ctx.globalAlpha = 1;
        }
    }

    function frontFaro(ctx, w, P) {
        var W = w.W, H = w.H, x, sc = P.snowCover;
        var grass = lit([66, 118, 68], P), grassL = lit([120, 170, 96], P);
        if (sc > 0.15) { grass = mix(grass, lit([236, 240, 248], P), sc * 0.7); grassL = mix(grassL, lit([236, 240, 248], P), sc * 0.7); }
        var gC = css(grass), gL = css(grassL);
        // Espigas y hierbas altas en el borde inferior (tapan los pies de quien pasa).
        for (x = 1; x < W; x += 3) {
            if (hash2(x, 88) < 0.32) continue;
            var h = 4 + Math.floor(hash2(x, 89) * 8);
            var lean = hash2(x, 90) < 0.5 ? -1 : 1;
            rect(ctx, x, H - h, 1, h, x % 2 ? gC : gL);
            if (h > 7) rect(ctx, x + lean, H - h - 1, 1, 2, gL);
            if (hash2(x, 91) < 0.16) rect(ctx, x + lean, H - h - 2, 2, 2, css(lit(FARO_FLOWERS[x % FARO_FLOWERS.length], P)));
        }
    }

    function pokeFaro(w, x, y) {
        var R = Math.random, i;
        // Faro / linterna: señal de destello y giro rápido temporal.
        if (Math.abs(x - w.lh.x) <= 14 && y >= w.lh.top - 22 && y <= w.lh.base + 2) {
            w.lh.boost = 4.0; w.lh.flash = 2.0;
            return "faro";
        }
        // Casa del guardafaros: alterna luces y lanza humo.
        var K = w.keeper;
        if (x >= K.x - 2 && x <= K.x + K.w + 2 && y >= K.base - K.h - 10 && y <= K.base + 2) {
            var cur = K.litForce !== null ? K.litForce : (P_night(w) > 0.3);
            K.litForce = !cur;
            K.smokeBoost = 4.0;
            return "casa";
        }
        // Gaviota del poste: sale volando.
        var g = w.perchGull;
        if (g.st === "sit" && Math.abs(x - g.x) <= 6 && Math.abs(y - g.y) <= 6) {
            g.st = "fly"; g.vx = (R() < 0.5 ? -1 : 1) * (18 + R() * 10); g.vy = -(12 + R() * 6);
            return "gaviota";
        }
        // Farol del paseo: destella cálido.
        if (Math.abs(x - w.faroLamp.x) <= 6 && y >= w.faroLamp.y - 34 && y <= w.faroLamp.y) {
            w.faroLamp.bright = 3.5;
            return "farol";
        }
        // Barcos: encienden luz / bocina.
        for (i = 0; i < w.faroBoats.length; i++) {
            var b = w.faroBoats[i];
            if (Math.abs(x - b.x) <= (b.kind === "cargo" ? 22 : 12) && Math.abs(y - b.y) <= 10) {
                b.honk = 2.5;
                return "barco";
            }
        }
        // Agua abierta (fuera del acantilado): ondas y a veces un pez saltando.
        if (y > w.yW + 1 && y < w.yP - 1 && !inCliff(w, x, y)) {
            w.ripples.push({ x: x, y: y, age: 0 });
            if (R() < 0.45) w.fishes.push({ x: x, y: y, age: 0, life: 0.85, dir: R() < 0.5 ? 1 : -1 });
            return "agua";
        }
        return null;
    }

    SCENES.faro_bruma = { create: createFaro, draw: drawFaro, front: frontFaro, ambient: ambientFaro,
        step: stepFaro, life: lifeFaro, tint: tintFaro, poke: pokeFaro };
    // ---------- Barco fantasma: aparece entre la bruma en las noches del faro ----------
    // Un velero translúcido de velas rotas y faroles verdes sale de la niebla en mar abierto, cruza
    // despacio y se desvanece antes de llegar al cabo. Con niebla sale más seguido. Tocarlo lo disuelve.

    function lfStepGhostShip(w, dt, hour, P) {
        var R = Math.random, s = w.lfGhostShip;
        w.lfGhostT -= dt;
        if (!s && P.night > 0.65 && w.lfGhostT <= 0) {
            w.lfGhostT = 70 + R() * 110;
            if (w.fog > 0.25 || R() < 0.65) {
                var x0 = Math.max(w.cliffR + 50, Math.round(w.W * 0.6));
                s = w.lfGhostShip = {
                    x: x0 + R() * Math.max(10, w.W - x0 - 20), y: Math.round(w.yW + (w.yCapeBot - w.yW) * 0.34),
                    dir: -1, a: 0, life: 35 + R() * 20, state: "sail", ph: R() * 6,
                    sc: clamp(w.H / 270, 0.8, 1.4)
                };
            }
        }
        if (!s) return;
        s.ph += dt;
        if (s.state === "sail") {
            s.life -= dt;
            s.x += s.dir * 2.4 * dt;
            s.a = Math.min(1, s.a + dt * 0.25);
            if (s.life <= 0 || s.x < w.cliffR + 40 || P.night < 0.45) s.state = "fade";
        } else {
            s.a -= dt * (s.state === "poof" ? 0.9 : 0.25);
            if (s.state === "poof") s.x += s.dir * 6 * dt;
        }
        if (s.a <= 0 && s.state !== "sail") w.lfGhostShip = null;
    }

    function lfDrawGhostShipAt(ctx, s, P, t, yBase, flip) {
        var sc = s.sc, d = s.dir, x = Math.round(s.x), A = clamp(s.a, 0, 1);
        var hull = "#9adcc0", hullD = "#4e8c7a", sail = "#d8fff0", lamp = "#7dff9c", k;
        function px(o) { return Math.round(x + o * sc * d); }
        function py(o) { return Math.round(yBase + (flip ? -o : o) * sc); }
        var bob = Math.round(Math.sin(s.ph * 0.9) * sc);
        // Casco curvo con castillo de popa alto.
        ctx.globalAlpha = 0.5 * A;
        for (k = -16; k <= 14; k++) {
            var u = (k + 16) / 30;
            var top = -3 - (k < -10 ? 3 : 0) - (k > 10 ? Math.round((k - 10) * 0.6) : 0);
            var bot = Math.round(1 + Math.sin(u * Math.PI) * 2);
            var y0 = py(top) + bob, y1 = py(bot) + bob;
            rect(ctx, px(k), Math.min(y0, y1), Math.max(1, Math.round(sc)), Math.abs(y1 - y0) + 1, k % 5 === 0 ? hullD : hull);
        }
        rect(ctx, Math.min(px(-16), px(14)), py(-3) + bob, Math.abs(px(14) - px(-16)) + 1, 1, sail);
        // Mástiles y velas rotas que ondean.
        var masts = [[-8, 18], [1, 23], [9, 15]];
        for (k = 0; k < masts.length; k++) {
            var mx = px(masts[k][0]), mh = Math.round(masts[k][1] * sc);
            ctx.globalAlpha = 0.55 * A;
            rect(ctx, mx, flip ? py(-3) + bob : py(-3) + bob - mh, 1, mh, hullD);
            ctx.globalAlpha = 0.38 * A;
            var sw = Math.round(5 * sc), sh = Math.round(mh * 0.62);
            for (var r = 0; r < sh; r++) {
                var wv = Math.round(Math.sin(t * 2 + r * 0.4 + k) * 1.2);
                var row = flip ? py(-3) + bob + mh - Math.round(mh * 0.85) + r : py(-3) + bob - Math.round(mh * 0.85) + r;
                if (hash2(k * 31 + r, 7) < 0.18) continue;        // agujeros en la tela
                rect(ctx, mx - sw + wv, row, sw * 2 + 1 - (r % 4 === 3 ? 2 : 0), 1, sail);
            }
        }
        // Banderín deshilachado y faroles verdes en proa y popa.
        ctx.globalAlpha = 0.6 * A;
        var fy = flip ? py(-3) + bob + Math.round(23 * sc) : py(-3) + bob - Math.round(23 * sc);
        for (k = 1; k < 6; k++) rect(ctx, px(1) - d * k, fy + Math.round(Math.sin(t * 4 + k) * 1), 1, 1, sail);
        var glow = OPT.noFlash ? 1 : 0.75 + 0.25 * Math.sin(t * 3 + s.ph);
        var lamps = [px(-15), px(13)];
        for (k = 0; k < 2; k++) {
            ctx.globalAlpha = 0.22 * A * glow;
            disc(ctx, lamps[k], py(-6) + bob, 4, lamp);
            ctx.globalAlpha = 0.9 * A * glow;
            rect(ctx, lamps[k], py(-6) + bob, 1, 2, "#d8ffe0");
        }
        ctx.globalAlpha = 1;
    }

    function lfDrawGhostShip(ctx, w, P, t) {
        var s = w.lfGhostShip;
        if (!s || s.a <= 0.01) return;
        // Bruma pegada al casco, el barco y su reflejo tenue en el agua.
        var A = clamp(s.a, 0, 1), x = Math.round(s.x);
        ctx.globalAlpha = 0.16 * A;
        ell(ctx, x, s.y + 2, Math.round(26 * s.sc), Math.round(3 * s.sc), "#cfeee6");
        ctx.globalAlpha = 1;
        var keep = s.a;
        s.a = A * 0.35;
        lfDrawGhostShipAt(ctx, s, P, t, s.y + Math.round(4 * s.sc), true);
        s.a = keep;
        lfDrawGhostShipAt(ctx, s, P, t, s.y, false);
        if (s.state === "poof") {
            ctx.globalAlpha = 0.3 * A;
            for (var k = 0; k < 10; k++) rect(ctx, x + Math.round((hash2(k, 5) - 0.5) * 40 * s.sc), s.y - Math.round(hash2(k, 6) * 24 * s.sc), 3, 1, "#d8fff0");
            ctx.globalAlpha = 1;
        }
    }

    (function () {
        var S = SCENES.faro_bruma;
        var c0 = S.create, s0 = S.step, l0 = S.life, p0 = S.poke;
        S.create = function (W, H, seed, opts) {
            var w = c0(W, H, seed, opts);
            w.lfGhostShip = null;
            w.lfGhostT = 10 + Math.random() * 15;
            return w;
        };
        S.step = function (w, dt, hour, P) { s0(w, dt, hour, P); lfStepGhostShip(w, dt, hour, P); };
        S.life = function (ctx, w, P, t) { lfDrawGhostShip(ctx, w, P, t); if (l0) l0(ctx, w, P, t); };
        S.poke = function (w, x, y) {
            var s = w.lfGhostShip;
            if (s && s.state === "sail" && s.a > 0.3 && Math.abs(x - s.x) < 20 * s.sc && y > s.y - 26 * s.sc && y < s.y + 6) {
                s.state = "poof";
                return "ghostship";
            }
            return p0 ? p0(w, x, y) : null;
        };
    })();
})();
