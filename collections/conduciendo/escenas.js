// De Viaje (Conduciendo): tres escenarios en código para el motor pixel-city. Se carga DESPUÉS de
// scene.js, así que usa sus globales (rng, ri, pick, rgb, css, mix, mul, lit, rect, disc, ell, hash2,
// palette, busy, newPerson, drawPerson, drawBiker, drawDeer, drawSmoke, genSky, initLife, sunPos,
// moonPos, moonPhase, today, OPT, SCENES...).
//
//   desierto   Carretera del Desierto: vista de lado; mesas rojas fijas al fondo, lomas que se deslizan
//              despacio, matorral, saguaros, postes con cables y la carretera pasando en parallax. Un
//              convertible rojo con su pareja y su perro; tráileres, autobuses, motos, casas rodantes y
//              ciclistas que rebasan o vienen de frente; tren de carga lejano, correcaminos, coyotes,
//              liebres, zopilotes, gasolinera, motel con letrero de neón y autoestopista.
//   costera    Carretera Costera: el mar a un lado con cabo, faro e islas; palmeras y faroles del
//              malecón que pasan, playa con sombrillas y bañistas, surfistas, veleros, delfines,
//              pelícanos, mirador con gente y una camioneta de madera con tablas de surf.
//   autopista  Autopista de la Ciudad: vista desde el parabrisas con tablero, radio, volante y adorno
//              colgado del espejo; la autopista en perspectiva con rayas, postes de luz y señales que se
//              acercan, autos con calaveras rojas adelante, faros de frente, rascacielos al fondo,
//              limpiaparabrisas y gotas en el vidrio cuando llueve.
//
// El viaje: el cielo y lo muy lejano (mesas, cabo, rascacielos) son fijos y van en `draw`; lo que se
// desliza despacio (lomas, rocas mar adentro) va en `ambient` a 4 fps, de a un pixel; lo cercano
// (matorral, postes, palmeras, rayas del camino, vehículos, animales) va en `life` como tiras
// repetibles precalculadas en `create`: cada cosa tiene su x dentro de un periodo y se dibuja corrida
// w.odo * k (el odómetro avanza en `step` con la velocidad del auto; k es la profundidad). El suelo
// fijo solo lleva franjas horizontales, que no delatan que no se mueven.
//
// Probar: preview.html?pack=conduciendo&scene=desierto&hour=19&sim=30
var CD_VIAJE = {};
(function () {
    "use strict";

    // ---------- ayudas comunes ----------

    var VC = 42;                          // velocidad de crucero: pixeles por segundo en la fila del camino

    // Color iluminado por la paleta, memorizado mientras no cambie la paleta (cada ~30 s).
    var LC = { P: null, m: null };
    function L(c, P) {
        if (LC.P !== P) { LC.P = P; LC.m = {}; }
        var k = ((c[0] + 0.5) | 0) * 65536 + ((c[1] + 0.5) | 0) * 256 + ((c[2] + 0.5) | 0), v = LC.m[k];
        return v === undefined ? (LC.m[k] = css(lit(c, P))) : v;
    }
    function pmod(a, m) { a %= m; return a < 0 ? a + m : a; }
    function lightsOn(P) { return P.night > 0.35 || P.rain > 0.45 || P.fog > 0.35; }
    function blinkOn(t) { return OPT.noFlash || Math.floor(t * 3) % 2 === 0; }

    // Listas que el motor común recorre en todas las escenas.
    function baseWorld(W, H, opts, id) {
        return {
            W: W, H: H, opts: opts || {}, scene: id,
            windows: [], antennas: [], signs: [], tvs: [], leds: [], screens: [], ads: [], bigAds: [], refl: [],
            layers: [[], [], []], lamps: [], benches: [], trees: [], hedge: []
        };
    }

    function skyMin(w, x0, x1, y) {
        for (var x = Math.max(0, Math.round(x0)); x < Math.min(w.W, Math.round(x1)); x++) if (y < w.sky[x]) w.sky[x] = y;
    }

    // Línea pixel art entera (Bresenham).
    function pixLine(ctx, x0, y0, x1, y1, col) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        ctx.fillStyle = col;
        var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
        for (var n = 0; n < 2000; n++) {
            ctx.fillRect(x0, y0, 1, 1);
            if (x0 === x1 && y0 === y1) break;
            var e2 = err * 2;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }

    // Cable colgado entre (a, ya) y (b, yb) con su comba, en corridas horizontales.
    function drawWire(ctx, a, ya, b, yb, sag, col) {
        a = Math.round(a); b = Math.round(b);
        if (b <= a) return;
        ctx.fillStyle = col;
        var x0 = a, prev = null;
        for (var x = a; x <= b + 1; x++) {
            var u = (x - a) / (b - a), y = x > b ? null : Math.round(ya + (yb - ya) * u + Math.sin(u * Math.PI) * sag);
            if (y !== prev) {
                if (prev !== null) ctx.fillRect(x0, prev, x - x0, 1);
                x0 = x; prev = y;
            }
        }
    }

    // Sprites de texto con corridas precalculadas: cada letra es un color de la paleta del objeto.
    function cdSpr(rows) {
        var wmax = 0, r, c;
        for (r = 0; r < rows.length; r++) wmax = Math.max(wmax, rows[r].length);
        var runs = [];
        for (r = 0; r < rows.length; r++) {
            var row = rows[r];
            for (c = 0; c < row.length; ) {
                var ch = row[c];
                if (ch === ".") { c++; continue; }
                var n = 1;
                while (c + n < row.length && row[c + n] === ch) n++;
                runs.push([r, c, n, ch]);
                c += n;
            }
        }
        // Ordenadas por color: así fillStyle cambia pocas veces por sprite.
        runs.sort(function (a, b) { return a[3] < b[3] ? -1 : (a[3] > b[3] ? 1 : 0); });
        return { w: wmax, h: rows.length, runs: runs };
    }
    function cdDraw(ctx, S, x0, y0, flip, pal) {
        var last = null, col = null;
        for (var i = 0; i < S.runs.length; i++) {
            var u = S.runs[i];
            if (u[3] !== last) { last = u[3]; col = pal[last]; if (col) ctx.fillStyle = col; }
            if (!col) continue;
            ctx.fillRect(flip ? x0 + S.w - u[1] - u[2] : x0 + u[1], y0 + u[0], u[2], 1);
        }
    }

    function rep(ch, n) { var s = ""; for (var i = 0; i < n; i++) s += ch; return s; }


    // Banda horneada: lo que se repite cada `per` columnas (matorral, postes, plantas, rayas) se pinta una
    // vez por paleta (cada ~30 s) en un lienzo aparte y cada cuadro se copia corrido w.odo * k con dos
    // drawImage. Sin `document` (fuera del navegador) se pinta cosa por cosa, igual que antes.
    var CAN = typeof document !== "undefined" && !!document.createElement;
    function band(k, per, y0, h, paint) { return { k: k, per: Math.max(1, Math.round(per)), y0: Math.round(y0), h: Math.max(1, Math.round(h)), paint: paint, cnv: null, P: null }; }
    function drawBand(ctx, w, b, P) {
        var off = Math.round(pmod(w.odo * b.k, b.per)), W = w.W, x, sh;
        if (!CAN) {
            for (sh = -off; sh < W; sh += b.per) { ctx.save(); ctx.translate(sh, 0); b.paint(ctx, P); ctx.restore(); }
            return;
        }
        if (b.P !== P || !b.cnv) {
            if (!b.cnv) { b.cnv = document.createElement("canvas"); b.cnv.width = b.per; b.cnv.height = b.h; }
            var c2 = b.cnv.getContext("2d");
            c2.clearRect(0, 0, b.per, b.h);
            for (sh = -b.per; sh <= b.per; sh += b.per) { c2.save(); c2.translate(sh, -b.y0); b.paint(c2, P); c2.restore(); }
            b.P = P;
        }
        for (x = 0; x < W; ) {
            var n = Math.min(b.per - off, W - x);
            ctx.drawImage(b.cnv, off, 0, n, b.h, x, b.y0, n, b.h);
            x += n; off = 0;
        }
    }

    // Loma periódica (suma de senos con frecuencias enteras): alturas para x en [0, per).
    function periodicHills(R, per, amp, n) {
        var waves = [], x, i, out = [];
        for (i = 0; i < n; i++) waves.push({ f: ri(R, 1 + i * 2, 3 + i * 4), a: amp * (0.6 + R() * 0.5) / (1 + i * 0.8), p: R() * 6.283 });
        for (x = 0; x < per; x++) {
            var h = 0;
            for (i = 0; i < waves.length; i++) h += waves[i].a * Math.sin(waves[i].f * x / per * 6.283 + waves[i].p);
            out.push(h);
        }
        return out;
    }

    // Columnas de una loma en corridas: dibuja de top[x] a yb con un color.
    function fillProfile(ctx, top, x0, x1, yb, off, per, col) {
        ctx.fillStyle = col;
        var run = x0, prev = null;
        for (var x = x0; x <= x1; x++) {
            var y = x < x1 ? Math.round(top[pmod(x + off, per)]) : null;
            if (y !== prev) {
                if (prev !== null && prev < yb) ctx.fillRect(run, prev, x - run, yb - prev);
                run = x; prev = y;
            }
        }
    }

    // ======================================================================================
    // ---------- vehículos de perfil (miran a la derecha; dir < 0 los voltea) ----------
    // ======================================================================================
    // b carrocería, B su brillo, d su sombra, s segundo color, S su sombra, g vidrio, G reflejo,
    // c cromo, k hule y marcos, r calavera, y faro, w blanco, o madera, O madera oscura, i interior,
    // m metal, M metal oscuro, h casco, j chamarra, p pantalón, n piel.

    function trailerRows(len, h, stripe) {
        var rows = [], r;
        for (r = 0; r < h; r++) {
            var ch = r === 0 ? "S" : (r === h - 1 ? "m" : (stripe && (r === 5 || r === 6) ? "b" : "s"));
            var row = r === h - 1 ? "." + rep("m", len - 2) + "." : (r === 0 ? rep("S", len) : "S" + rep(ch, len - 2) + "S");
            if (r > 0 && r < h - 1 && (r === 3 || r === h - 3)) row = "S" + rep(r === 3 ? "s" : "S", len - 2) + "S";
            rows.push(row);
        }
        rows[h - 2] = "r" + rows[h - 2].slice(1);
        return rows;
    }

    var VEH = {
        sedan: { rows: [
            "..........BBBBBBB...........",
            ".........bGggggkggGgb.......",
            "........bGgggggkgggGgb......",
            "..BBBBBBBBBBBBBBBBBBBBBBBBB.",
            ".rbbbbbbbbbbbbbkbbbbbbbbbbby",
            "cbbbbbbbbbbbbbbkbbbbbbbbbbbc",
            ".dddddddddddddddddddddddddd."],
            h: 9, wheels: [[6, 6, 2.5], [21, 6, 2.5]], head: [27, 4], tail: [1, 4] },
        coupe: { rows: [
            "kk.........BBBBBB.........",
            ".k......bGgggggGggb.......",
            ".BBBBBBBBBBBBBBBBBBBBBBB..",
            "rbbbbbbbbbbbbbbbbbbbbbbbbb",
            "cbbbbbbbbbbbbbbbbbbbbbbbby",
            ".ddddddddddddddddddddddddc"],
            h: 8, wheels: [[5, 5, 2.5], [20, 5, 2.5]], head: [25, 4], tail: [0, 3] },
        pickup: { rows: [
            "...............BBBBBB.........",
            "..............bGggkgGb........",
            ".............bGgggkggGb.......",
            ".mmmmmmmmmmmmbbbbbbbbbbBBBBBB.",
            "rbbbbbbbbbbbbbbbbbbbkbbbbbbbby",
            "rbbbbbbbbbbbbbbbbbbbkbbbbbbbbb",
            "cbbbbbbbbbbbbbbbbbbbkbbbbbbbbc",
            ".dddddddddddddddddddddddddddd."],
            h: 11, wheels: [[6, 8, 2.5], [23, 8, 2.5]], head: [29, 4], tail: [0, 4], bed: [1, 12] },
        van: { rows: [
            "..BBBBBBBBBBBBBBBBBB....",
            ".bbbbbbbbbbbbbbbbbbbB...",
            ".bggggbGgggbGggggbGgb...",
            ".bggggbgggGbggggGbgggb..",
            ".bbbbbbbbbbbbbbbbbbbbbB.",
            "rbbbbbbbbbbbbkbbbbbbbbbb",
            "rsssssssssssssssssssssby",
            "cbbbbbbbbbbbbkbbbbbbbbbc",
            ".dddddddddddddddddddddd."],
            h: 12, wheels: [[6, 9, 2.5], [19, 9, 2.5]], head: [23, 6], tail: [0, 5] },
        moto: { rows: [
            ".....hhh......",
            ".....hhhk.....",
            "......nn......",
            ".....jjjj.....",
            "....jjjjjjj...",
            "....pjjj..jn..",
            "...ppppbbbbk..",
            "..rMMppbbbbbc.",
            "..MM..pbbb.My.",
            "...........M.."],
            h: 12, wheels: [[3, 9, 2.5], [11, 9, 2.5]], head: [12, 8], tail: [2, 7] },
        bus: { h: 16, wheels: [[10, 12, 3], [45, 12, 3]], head: [56, 10], tail: [0, 10] },
        semi: { h: 18, wheels: [[6, 15, 2.5], [12, 15, 2.5], [48, 15, 2.5], [54, 15, 2.5], [65, 15, 2.5]], head: [69, 10], tail: [0, 12] },
        rv: { h: 17, wheels: [[8, 14, 2.5], [33, 14, 2.5]], head: [44, 11], tail: [0, 11] },
        bike: { rows: ["."], h: 14, wheels: [], head: [11, 8], tail: [0, 9] },
        conv: { rows: [
            "...........................k",
            "..........................kG",
            ".........................kGg",
            "..BB....................kGgg",
            ".Bbb" + rep("B", 34),
            "r" + rep("b", 37) + "BB",
            "rbbbb" + rep("c", 29) + "bbbbby",
            "r" + rep("b", 13) + "k" + rep("b", 12) + "k" + rep("b", 11) + "c",
            "c" + rep("b", 13) + "k" + rep("b", 12) + "k" + rep("b", 11) + "c",
            ".c" + rep("d", 36) + "c."],
            h: 13, wheels: [[8, 9, 3], [31, 9, 3]], head: [39, 6], tail: [0, 6], white: true },
        woody: { rows: [
            "..." + rep("m", 24),
            ".." + rep("B", 26),
            ".b" + rep("g", 7) + "k" + rep("g", 7) + "k" + rep("g", 7) + "GGb",
            ".b" + rep("g", 7) + "k" + rep("g", 7) + "k" + rep("g", 8) + "GGb",
            ".b" + rep("g", 7) + "k" + rep("g", 7) + "k" + rep("g", 9) + "GGb",
            "." + rep("b", 29) + rep("B", 11) + ".",
            "r" + rep("o", 9) + "O" + rep("o", 7) + "O" + rep("o", 7) + rep("b", 15) + "B",
            "r" + rep("o", 9) + "O" + rep("o", 7) + "O" + rep("o", 7) + rep("b", 15) + "y",
            "r" + rep("O", 25) + rep("b", 15) + "c",
            "c" + rep("d", 40) + "c"],
            h: 14, wheels: [[8, 10, 3], [33, 10, 3]], head: [41, 7], tail: [0, 7], white: true }
    };

    // Autobús, tráiler y casa rodante se arman por partes (son largos).
    (function () {
        var rows = [], r, len = 57;
        rows.push("." + rep("B", len - 3) + "..");
        rows.push("b" + rep("b", len - 3) + "B.");
        for (r = 0; r < 4; r++) {
            var s = "b";
            for (var x = 1; x < len - 6; x++) s += (x % 7 === 0) ? "k" : (r === 0 && x % 7 < 3 ? "G" : "g");
            s += r < 2 ? "bGGgb" : "bgGGb";
            rows.push(s.slice(0, len - (r < 1 ? 1 : 0)));
        }
        rows.push("b" + rep("B", len - 2) + "b");
        rows.push("r" + rep("s", len - 2) + "y");
        rows.push("r" + rep("S", len - 2) + "b");
        var bay = "b";
        for (x = 1; x < len - 1; x++) bay += (x > 16 && x < 38 && x % 7 === 2) ? "k" : "b";
        rows.push(bay + "c");
        rows.push(bay + "c");
        rows.push("c" + rep("d", len - 2) + "c");
        VEH.bus.rows = rows;

        // Tráiler: caja de 48 y tractocamión de 29.
        var tr = trailerRows(48, 14, true), cab = [
            "...........k.................",
            "...........k.................",
            "...........k.................",
            "...........kBBBBBBBB.........",
            "...........kbbbbbbbbB........",
            "...........kbbbbbbbbbB.......",
            "...........kbbbbbbbbGgB......",
            "...........kbbbbbbbbGggB.....",
            "...........kbbbbbbbbbbbbBBBBB",
            ".......MMMMmbbbbbbbbbbbbbbbby",
            ".......MMMMmbbbbbbbbbbbbbbbbc",
            ".......MMMMmbssssssssbbbbbbbc",
            ".......MMMMmddddddddddddddddc",
            "......MMMMMM.................",
            "............................."];
        // El tractocamión se encima a la caja: su quinta rueda queda bajo el frente del tráiler.
        var semi = [], off = 41;
        for (r = 0; r < 15; r++) {
            var row = (r < 14 ? tr[r] : "") + rep(".", 80);
            row = row.slice(0, off) + row.slice(off).split("").map(function (ch, i) { var cc = cab[r][i]; return cc && cc !== "." && (ch === "." || i > 9) ? cc : ch; }).join("");
            semi.push(row.replace(/\.+$/, ""));
        }
        VEH.semi.rows = semi;

        // Casa rodante con cama sobre la cabina.
        var rv = [], L2 = 45;
        rv.push("..." + rep("S", 36) + "......");
        rv.push(".." + rep("s", 40) + "...");
        rv.push(".s" + rep("s", 42) + "B");
        rv.push(".s" + "ssgggggsssssssssssssssgggggggsssssss" + "ssGGb.");
        rv.push(".s" + "ssgggggsssssssssssssssgggGgggsssssss" + "sggGb.");
        rv.push(".s" + rep("b", 39) + "gggGb");
        rv.push(".s" + rep("b", 39) + "bbbbb");
        rv.push("r" + rep("s", 25) + "kkkk" + rep("s", 13) + "sssby");
        rv.push("r" + rep("s", 25) + "kssk" + rep("s", 13) + "ssssc");
        rv.push("s" + rep("S", 25) + "kssk" + rep("S", 13) + "SSSSc");
        rv.push("c" + rep("S", 25) + "kSSk" + rep("S", 13) + "SSSSc");
        rv.push("." + rep("d", L2 - 2) + ".");
        VEH.rv.rows = rv;
    })();
    for (var vk in VEH) {
        VEH[vk].spr = cdSpr(VEH[vk].rows);
        VEH[vk].w = VEH[vk].spr.w;
    }
    VEH.bike.w = 12;

    var CARCOLS = [[200, 60, 56], [58, 98, 178], [230, 230, 226], [44, 44, 52], [228, 176, 52], [72, 140, 96], [150, 152, 164],
        [120, 40, 60], [96, 160, 196], [214, 120, 52]];
    var TRAILERS = [[236, 236, 230], [206, 72, 56], [70, 110, 180], [224, 196, 70], [96, 150, 104], [200, 204, 212]];

    function vehPal(v, P) {
        if (v.cP === P) return v.pal;
        v.cP = P;
        var b = lit(v.col, P), s = lit(v.col2 || [236, 236, 232], P), night = P.night > 0.4;
        v.pal = {
            b: css(b), B: css(mix(b, [255, 255, 255], 0.3)), d: css(mul(b, 0.66)),
            s: css(s), S: css(mul(s, 0.8)),
            g: night ? "#20253e" : css(mix(lit([96, 130, 170], P), P.hor, 0.2)),
            G: night ? "#343c60" : css(mix(lit([196, 222, 244], P), P.hor, 0.2)),
            c: L([206, 210, 218], P), k: L([36, 36, 44], P), r: L([176, 36, 36], P), y: L([240, 236, 206], P),
            w: L([242, 242, 238], P), o: L([186, 122, 66], P), O: L([132, 82, 44], P), i: L([120, 72, 60], P),
            m: L([160, 160, 168], P), M: L([92, 92, 102], P),
            h: css(lit(v.helmet || [220, 60, 50], P)), j: css(lit(v.jacket || [40, 40, 50], P)),
            p: L([50, 56, 80], P), n: L(v.skin || [224, 172, 132], P),
            tire: L([26, 26, 32], P), hub: L(VEH[v.kind].white ? [236, 236, 232] : [150, 150, 160], P)
        };
        return v.pal;
    }

    // Columna de pantalla de la columna c del sprite (espejado si mira a la izquierda).
    function vcol(D, x0, dir, c, n) { return dir > 0 ? x0 + c : x0 + D.w - c - (n || 1); }

    // Haces de los faros sobre el camino (antes del vehículo, para que la carrocería los tape).
    function drawBeam(ctx, w, v, P) {
        var D = VEH[v.kind], d = v.dir, x0 = Math.round(v.x - D.w / 2), y = Math.round(v.y);
        var hx = vcol(D, x0, d, D.head[0]) + d, hy = y - D.h + D.head[1];
        var len = v.high ? 70 : 34, k = P.night > 0.35 ? clamp((P.night - 0.35) * 2, 0.35, 1) : 0.4;
        ctx.fillStyle = "#fff2c4";
        for (var i = 0; i < len; i += 2) {
            var spread = Math.floor(i * (v.high ? 0.12 : 0.18)), top = hy - (v.high ? Math.floor(i * 0.1) : 0);
            var bot = Math.min(y - 1, hy + 1 + spread);
            ctx.globalAlpha = 0.26 * k * (1 - i / len);
            ctx.fillRect(hx + d * i - (d < 0 ? 1 : 0), top, 2, bot - top + 1);
        }
        // Charco de luz en el asfalto.
        ctx.globalAlpha = 0.16 * k;
        rect(ctx, d > 0 ? hx + 4 : hx - 4 - Math.round(len * 0.7), y - 1, Math.round(len * 0.7), 2, "#fff2c4");
        ctx.globalAlpha = 1;
    }

    function drawVeh(ctx, w, v, P, t) {
        var D = VEH[v.kind], d = v.dir, x0 = Math.round(v.x - D.w / 2), y = Math.round(v.y) + (v.bob || 0), y0 = y - D.h;
        if (x0 > w.W + 4 || x0 + D.w < -4) return;
        var pal = vehPal(v, P), on = lightsOn(P), i;
        // Sombra en el piso.
        ctx.globalAlpha = 0.28;
        rect(ctx, x0 + 1, Math.round(v.y), D.w - 2, 1, "#14121c");
        ctx.globalAlpha = 1;
        if (v.kind === "conv") drawConvPeople(ctx, v, x0, y0, P, t);
        if (v.kind === "bike") return;
        cdDraw(ctx, D.spr, x0, y0, d < 0, pal);
        if (D.bed && v.load) drawLoad(ctx, v, D, x0, y0, P);
        if (v.kind === "woody") drawWoodyExtras(ctx, v, x0, y0, P, t);
        if (v.kind === "conv" && P.rain > 0.3) drawSoftTop(ctx, v, x0, y0, P);
        if (v.kind === "bus") drawBusPeople(ctx, v, x0, y0, P);
        for (i = 0; i < D.wheels.length; i++) {
            var wh = D.wheels[i], cx = vcol(D, x0, d, wh[0]), cy = y0 + wh[1], r = wh[2];
            disc(ctx, cx, cy, r + 0.6, pal.k);
            disc(ctx, cx, cy, r, pal.tire);
            if (D.white) { disc(ctx, cx, cy, r - 1, pal.w); disc(ctx, cx, cy, r - 1.7, pal.c); }
            else disc(ctx, cx, cy, r - 1.3, pal.M);
            rect(ctx, cx, cy, 1, 1, pal.hub);
            var a = (v.ph || 0) / r * d, sx = Math.round(Math.cos(a) * (r - 1.5)), sy = Math.round(Math.sin(a) * (r - 1.5));
            rect(ctx, cx + sx, cy + sy, 1, 1, D.white ? pal.M : pal.m);
        }
        // Luces.
        var hx = vcol(D, x0, d, D.head[0]), hy = y0 + D.head[1], tx = vcol(D, x0, d, D.tail[0]), ty = y0 + D.tail[1];
        if (on) {
            rect(ctx, hx, hy, 1, 1, "#fffbe4");
            ctx.globalAlpha = 0.35;
            rect(ctx, hx - 1, hy - 1, 3, 3, "#fff2c4");
            ctx.globalAlpha = 1;
            rect(ctx, tx, ty, 1, 1, "#ff3a2e");
            ctx.globalAlpha = 0.3;
            rect(ctx, tx - 1, ty - 1, 3, 3, "#ff4030");
            ctx.globalAlpha = 1;
        }
        // Intermitentes (todas a la vez).
        if (v.blink > 0 && blinkOn(t)) {
            rect(ctx, hx, hy + 1, 1, 1, "#ffb020");
            rect(ctx, tx, ty + 1, 1, 1, "#ffb020");
            ctx.globalAlpha = 0.35;
            rect(ctx, hx - 1, hy, 3, 3, "#ffb020"); rect(ctx, tx - 1, ty, 3, 3, "#ffb020");
            ctx.globalAlpha = 1;
        }
        // Claxon: ondas que salen del cofre.
        if (v.horn > 0) {
            var k = 1 - v.horn, hc = css(lit([255, 255, 255], P));
            ctx.globalAlpha = 0.85;
            for (var j = 0; j < 3; j++) {
                var rr = Math.round((k * 3 + j) * 3) + 2, ax = hx + d * rr;
                if (j / 3 > k + 0.4) continue;
                rect(ctx, ax, hy - 2 - Math.floor(rr / 4), 1, 2 + Math.floor(rr / 2), hc);
            }
            ctx.globalAlpha = 1;
        }
        if (v.kind === "moto" && v.wave > 0) {
            var mx = vcol(D, x0, d, 9), mwy = y0 + 3 - (Math.floor(v.wave * 6) % 2);
            rect(ctx, mx, mwy, 1, 3, pal.j); rect(ctx, mx, mwy - 1, 1, 1, pal.n);
        }
    }

    // Carga en la caja de la camioneta: pacas, cajas o una escalera.
    function drawLoad(ctx, v, D, x0, y0, P) {
        var d = v.dir, a = D.bed[0], n = D.bed[1];
        if (v.load === "hay") {
            var hay = L([214, 182, 96], P), hs = L([176, 146, 70], P);
            for (var i = 0; i < 3; i++) { rect(ctx, vcol(D, x0, d, a + i * 4, 4), y0 + 1, 4, 3, hay); rect(ctx, vcol(D, x0, d, a + i * 4 + 3, 1), y0 + 1, 1, 3, hs); }
            rect(ctx, vcol(D, x0, d, a + 2, 4), y0 - 2, 4, 3, hay);
        } else if (v.load === "box") {
            rect(ctx, vcol(D, x0, d, a + 1, 6), y0, 6, 4, L([176, 132, 88], P));
            rect(ctx, vcol(D, x0, d, a + 7, 4), y0 + 1, 4, 3, L([150, 110, 72], P));
            rect(ctx, vcol(D, x0, d, a + 3, 2), y0, 2, 4, L([210, 190, 150], P));
        } else {
            rect(ctx, vcol(D, x0, d, a - 2, n + 10), y0 - 1, n + 10, 1, L([190, 190, 196], P));
            for (var r = 0; r < n + 10; r += 3) rect(ctx, vcol(D, x0, d, a - 2 + r, 1), y0 - 2, 1, 2, L([190, 190, 196], P));
        }
    }

    // Pareja del convertible (pelo y mascada al viento) y su perro en el asiento de atrás.
    function drawConvPeople(ctx, v, x0, y0, P, t) {
        var D = VEH.conv, d = v.dir, fl = Math.floor(t * 9) % 2, wave = v.wave > 0;
        if (P.rain > 0.3) return;                           // con la capota puesta no se ven
        if (!v.pp) v.pp = { skin: [[228, 180, 140], [186, 128, 90]], hair: [[40, 30, 26], [214, 160, 70]], top: [[240, 240, 236], [60, 150, 200]],
            scarf: [236, 72, 110], dog: [196, 150, 96] };
        var pp = v.pp;
        function px(c, r, n, h, col) { rect(ctx, vcol(D, x0, d, c, n), y0 + r, n, h, col); }
        var seat = L([120, 60, 50], P);
        px(10, 2, 2, 3, seat); px(18, 2, 2, 3, seat);
        // Perro atrás: orejas que aletean y lengua de fuera.
        var dg = L(pp.dog, P), dgd = L(mul(pp.dog, 0.7), P);
        px(4, 1, 4, 4, dg); px(5, -1, 4, 3, dg); px(9, 0, 2, 2, dg); px(10, 0, 1, 1, L([40, 30, 30], P));
        px(7, -1, 1, 1, L([30, 24, 24], P));
        px(fl ? 3 : 4, fl ? -2 : -1, 2, 1, dgd); px(4, -1, 1, fl ? 1 : 2, dgd);
        if (Math.floor(t * 2) % 3) px(9, 2, 1, 1, L([230, 110, 120], P));
        // Copiloto (mascada) y conductor.
        for (var i = 0; i < 2; i++) {
            var c = i === 0 ? 13 : 21, sk = L(pp.skin[i], P), hr = L(pp.hair[i], P), tp = L(pp.top[i], P);
            px(c - 1, 1, 4, 3, tp);
            px(c, -3, 3, 1, hr); px(c - 1, -2, 1, 2, hr); px(c, -2, 3, 3, sk); px(c, -2, 1, 1, hr);
            px(c + 2, -1, 1, 1, L([60, 40, 40], P));
            // Pelo que ondea hacia atrás.
            px(c - 2 - fl, -2 + fl, 1 + fl, 1, hr);
            if (i === 0) {
                var sc = L(pp.scarf, P);
                px(c - 1, 1, 3, 1, sc);
                px(c - 3, 0 + fl, 2, 1, sc); px(c - 5, 1 - fl, 2, 1, sc); px(c - 6, 0, 1, 1, sc);
            }
            if (wave) { px(c + 1, -5 - (Math.floor(t * 8 + i) % 2), 1, 3, sk); }
            else if (i === 1) px(c + 3, 2, 2, 1, sk);       // manos al volante
        }
        px(24, 1, 1, 3, L([40, 40, 48], P));                // volante
    }

    // Con lluvia el convertible sube la capota (se ven las siluetas por la ventanilla).
    function drawSoftTop(ctx, v, x0, y0, P) {
        var D = VEH.conv, d = v.dir;
        function px(c, r, n, h, col) { rect(ctx, vcol(D, x0, d, c, n), y0 + r, n, h, col); }
        var cv = L([44, 40, 46], P), cvl = L([70, 66, 74], P), gl = P.night > 0.4 ? "#1c2036" : L([110, 140, 170], P), sil = L([40, 40, 52], P);
        px(10, -4, 15, 1, cvl);
        px(8, -3, 18, 7, cv);
        px(7, 0, 2, 4, cv);
        px(16, -2, 8, 4, gl); px(10, -2, 5, 3, gl);
        px(20, -1, 2, 3, sil); px(12, -1, 2, 2, sil);
        px(26, -3, 1, 7, L([40, 40, 48], P));
    }

    // Pasajeros del autobús: cabezas en las ventanas y luz adentro de noche.
    function drawBusPeople(ctx, v, x0, y0, P) {
        var D = VEH.bus, d = v.dir, night = P.night > 0.4, seed = v.seed || (v.seed = Math.floor(Math.random() * 999) + 1);
        var head = night ? "#3a2c30" : L([46, 50, 66], P);
        for (var x = 1; x < D.w - 8; x += 7) {
            if (night) {
                ctx.globalAlpha = 0.75;
                rect(ctx, vcol(D, x0, d, x, 6), y0 + 2, 6, 4, "#f6d890");
                ctx.globalAlpha = 1;
            }
            if (hash2(seed, x) < 0.6) rect(ctx, vcol(D, x0, d, x + 1 + Math.floor(hash2(seed, x + 1) * 3), 2), y0 + 4, 2, 2, head);
            if (hash2(seed, x + 50) < 0.35) rect(ctx, vcol(D, x0, d, x + 4, 2), y0 + 4, 2, 2, head);
        }
    }

    // Tablas de surf en el techo, siluetas tras el vidrio y el perro asomado.
    function drawWoodyExtras(ctx, v, x0, y0, P, t) {
        var D = VEH.woody, d = v.dir, fl = Math.floor(t * 9) % 2;
        function px(c, r, n, h, col) { rect(ctx, vcol(D, x0, d, c, n), y0 + r, n, h, col); }
        var b1 = L([244, 214, 70], P), b2 = L([60, 170, 200], P), st = L([230, 90, 70], P);
        px(3, -2, 26, 2, b1); px(2, -1, 1, 1, b1); px(29, -1, 1, 1, b1); px(5, -2, 20, 1, L([250, 236, 160], P));
        px(7, -4, 23, 2, b2); px(6, -3, 1, 1, b2); px(30, -3, 1, 1, b2); px(9, -4, 1, 2, st); px(24, -4, 1, 2, st);
        px(5, -1, 1, 1, L([60, 60, 70], P)); px(22, -1, 1, 1, L([60, 60, 70], P));
        var sil = P.night > 0.4 ? "#141828" : L([44, 50, 70], P), skin = L([200, 150, 110], P);
        // Conductor y copiloto tras el vidrio.
        px(21, 2, 3, 2, sil); px(21, 4, 4, 1, sil); px(23, 3, 1, 1, skin);
        px(12, 2, 3, 2, sil); px(12, 4, 4, 1, sil); px(14, 3, 1, 1, skin);
        // Perro con la cabeza por la ventana de atrás.
        var dg = L([236, 226, 210], P), ear = L([150, 110, 70], P);
        px(2, 1, 4, 3, dg); px(1, 2, 1, 1, dg); px(5, 2, 1, 1, L([30, 24, 24], P)); px(1, 3, 1, 1, L([40, 30, 30], P));
        px(fl ? 5 : 6, 0, 2, 1, ear); px(6, 1, 1, fl ? 1 : 2, ear);
        if (Math.floor(t * 2) % 3) px(2, 4, 1, 1, L([230, 110, 120], P));
    }

    // ======================================================================================
    // ---------- carretera de lado: tráfico y auto propio (desierto y costera) ----------
    // ======================================================================================

    // Geometría del camino: y0 orilla lejana; yF y yN, filas bajo las llantas de cada carril.
    function svRoad(y0) {
        return { y0: y0, yF: y0 + 10, yC: y0 + 12, yN: y0 + 23, y1: y0 + 28 };
    }

    function newVeh(w, kind, dir, lane, x, u, R) {
        var v = { kind: kind, dir: dir, lane: lane, y: lane ? w.rd.yF : w.rd.yN, x: x, u: u, ph: R() * 10,
            col: pick(R, CARCOLS), horn: 0, blink: 0, wave: 0 };
        if (kind === "semi") { v.col = pick(R, [[200, 50, 44], [40, 70, 140], [236, 236, 232], [60, 60, 66], [230, 170, 40], [30, 110, 80]]); v.col2 = pick(R, TRAILERS); }
        if (kind === "bus") { v.col = pick(R, [[40, 90, 170], [200, 60, 50], [70, 70, 80]]); v.col2 = pick(R, [[236, 236, 232], [244, 200, 60]]); }
        if (kind === "rv") { v.col = pick(R, [[150, 96, 60], [60, 110, 150], [120, 140, 70]]); v.col2 = [238, 234, 222]; }
        if (kind === "van") v.col2 = pick(R, [[236, 236, 232], [244, 200, 60], [60, 60, 70]]);
        if (kind === "pickup") v.load = pick(R, [null, "hay", "box", "ladder"]);
        if (kind === "moto") { v.helmet = pick(R, [[220, 60, 50], [240, 240, 240], [40, 40, 50], [240, 190, 50]]); v.jacket = pick(R, [[40, 40, 50], [120, 60, 40], [60, 80, 130]]); v.col = pick(R, [[30, 30, 36], [200, 40, 40], [210, 210, 216]]); }
        if (kind === "bike") {
            v.p = newPerson(w, x, v.y, dir, 0, false);
            v.p.bike = true; v.p.frame = pick(R, CARCOLS); v.p.box = null; v.p.umbrella = null;
        }
        return v;
    }

    function vehW(v) { return VEH[v.kind].w; }
    function laneY(w, lane) { return lane ? w.rd.yF : w.rd.yN; }

    // ¿Está libre el carril contrario frente al auto propio?
    function farClear(w, from) {
        for (var i = 0; i < w.traffic.length; i++) {
            var o = w.traffic[i];
            if (o.dir < 0 && o.x + vehW(o) / 2 > from - 10 && o.x < w.W + 260) return false;
        }
        return true;
    }

    function stepTraffic(w, dt, hour, P) {
        var R = Math.random, T = w.tm, W = w.W, i, car = w.car, cw = vehW(car);
        var heroL = car.x - cw / 2, heroR = car.x + cw / 2;
        // Velocidad propia: se acerca suave a la deseada.
        w.v += clamp(w.vT - w.v, -dt * 10, dt * 8);
        w.odo += w.v * dt;
        car.ph += w.v * dt;
        car.y += clamp(laneY(w, car.lane) - car.y, -dt * 9, dt * 9);
        car.bob = Math.floor(w.odo / 5) % 23 === 0 ? -1 : 0;
        car.horn = Math.max(0, car.horn - dt);
        car.blink = Math.max(0, car.blink - dt);
        car.wave = Math.max(0, car.wave - dt);
        var passing = car.lane === 1, sameOn = null;
        for (i = 0; i < w.traffic.length; i++) {
            var o = w.traffic[i];
            if (o.dir > 0 && (o.lane === 1 || Math.abs(o.y - w.rd.yF) < 6)) passing = true;
            if (o.dir > 0) sameOn = o;
        }
        // De frente: uno cada tantos segundos, salvo mientras alguien rebasa.
        T.on -= dt;
        if (T.on <= 0) {
            T.on = (2.5 + R() * 7) / Math.max(0.25, busy(hour));
            var last = null;
            for (i = 0; i < w.traffic.length; i++) if (w.traffic[i].dir < 0 && (!last || w.traffic[i].x > last.x)) last = w.traffic[i];
            if (!passing && (!last || last.x + vehW(last) / 2 < W + 30)) {
                var k = pick(R, w.kindsOn);
                var nv = newVeh(w, k, -1, 1, 0, k === "semi" || k === "bus" || k === "rv" ? 30 + R() * 6 : 34 + R() * 10, R);
                nv.x = W + vehW(nv) / 2 + 6;
                w.traffic.push(nv);
            }
        }
        // En el mismo sentido: uno lento adelante (lo rebasamos) o uno rápido atrás (nos rebasa).
        T.same -= dt;
        if (T.same <= 0) {
            T.same = 14 + R() * 22;
            if (!sameOn && car.lane === 0) {
                var slow = R() < 0.55, kk = pick(R, slow ? w.kindsSlow : w.kindsPass);
                if (kk === "bike" && (P.night > 0.5 || P.rain > 0.3)) kk = "semi";
                var sv = newVeh(w, kk, 1, 0, 0, slow ? (kk === "bike" ? 14 + R() * 4 : VC - 12 - R() * 8) : VC + 14 + R() * 12, R);
                sv.x = slow ? W + vehW(sv) / 2 + 6 : -vehW(sv) / 2 - 6;
                sv.role = slow ? "slow" : "pass";
                w.traffic.push(sv);
            }
        }
        for (i = w.traffic.length - 1; i >= 0; i--) {
            var v = w.traffic[i], vw = vehW(v);
            v.horn = Math.max(0, v.horn - dt); v.blink = Math.max(0, v.blink - dt); v.wave = Math.max(0, v.wave - dt);
            if (v.role === "pass") {
                // Se acerca por atrás, sale al carril contrario si está libre, rebasa y regresa.
                if (v.lane === 0 && v.x + vw / 2 > heroL - 8 && v.x < car.x) {
                    if (farClear(w, v.x) && car.lane === 0) { v.lane = 1; v.blink = 2; }
                    else v.x = Math.min(v.x, heroL - 8 - vw / 2);
                }
                if (v.lane === 1 && v.x - vw / 2 > heroR + 10) { v.lane = 0; v.blink = 1.5; }
            } else if (v.role === "slow") {
                if (v.lane === 0 && v.x - vw / 2 < heroR + 12 && v.x > car.x) {
                    if (car.lane === 0 && farClear(w, car.x)) { car.lane = 1; car.blink = 2; w.vT = VC + 8; }
                    else if (car.lane === 0) { w.vT = v.u; v.x = Math.max(v.x, heroR + 12 + vw / 2); }
                }
                if (car.lane === 1 && v.x + vw / 2 < heroL - 10) { car.lane = 0; car.blink = 1.5; w.vT = VC; }
            }
            v.x += (v.dir * v.u - w.v) * dt;
            v.ph += v.u * dt;
            v.y += clamp(laneY(w, v.lane) - v.y, -dt * 9, dt * 9);
            if (v.p) { v.p.dist += v.u * dt; v.p.x = v.x; v.p.y = v.y; v.p.dir = v.dir; }
            if (v.x < -vw - 40 || v.x > W + vw + 40) {
                w.traffic.splice(i, 1);
                if (v.role === "slow" && car.lane === 1) { car.lane = 0; w.vT = VC; }
            }
        }
        if (car.lane === 0 && !w.traffic.some(function (o) { return o.role === "slow"; })) w.vT = VC;
    }

    function drawTraffic(ctx, w, P, t) {
        var list = w.traffic.slice(), i;
        list.push(w.car);
        list.sort(function (a, b) { return a.y - b.y; });
        var on = lightsOn(P);
        for (i = 0; i < list.length; i++) {
            var v = list[i];
            if (on && v.kind !== "bike") drawBeam(ctx, w, v, P);
            if (v.kind === "bike") { drawPerson(ctx, v.p, P); continue; }
            drawVeh(ctx, w, v, P, t);
        }
    }

    // Toque sobre un vehículo: claxon e intermitentes; de noche el auto propio cambia a altas.
    function pokeTraffic(w, x, y) {
        var list = w.traffic.concat([w.car]), i;
        for (i = list.length - 1; i >= 0; i--) {
            var v = list[i], D = VEH[v.kind];
            if (Math.abs(x - v.x) > D.w / 2 + 1 || y < v.y - D.h - 4 || y > v.y + 1) continue;
            v.horn = 1; v.blink = 3; v.wave = 2;
            if (v.p) v.p.wave = 2;
            if (v === w.car) {
                if (P_night(w) > 0.3) v.high = !v.high;
                // Los animales cercanos se espantan con el claxon.
                for (var j = 0; j < w.walk.length; j++) if (Math.abs(w.walk[j].x - v.x) < 90) scare(w.walk[j], v.x);
            } else if (w.car.horn <= 0) w.car.wave = 1.5;
            return "car";
        }
        return null;
    }

    // ---------- animales y gente a la orilla (x en pantalla, se corren con la profundidad k) ----------

    function scare(a, fromX) {
        if (a.person) { a.p.wave = 2; return; }
        if (a.kind === "tumble") { a.u += 20; a.dist += 8; return; }
        a.st = "run"; a.dir = a.x < fromX ? -1 : 1; a.tm = 2.5 + Math.random() * 2;
        a.u = a.kind === "rabbit" ? 46 : (a.kind === "roadrunner" ? 75 : 62);
        if (a.kind === "deer" || a.kind === "pelican") a.u = 50;
    }

    function stepWalkers(w, dt, hour, P) {
        var i, W = w.W;
        for (i = w.walk.length - 1; i >= 0; i--) {
            var a = w.walk[i];
            a.tm -= dt;
            if (a.think) a.think(a, w, dt, hour, P);
            a.x += (a.dir * a.u - w.v) * a.k * dt;
            a.dist += a.u * dt;
            if (a.p) { a.p.x = a.x; a.p.y = a.y; a.p.dist = a.dist; a.p.dir = a.dir; if (a.p.wave > 0) a.p.wave -= dt; }
            if (a.x < -40 || a.x > W + 40) w.walk.splice(i, 1);
        }
    }

    function pokeWalkers(w, x, y) {
        for (var i = w.walk.length - 1; i >= 0; i--) {
            var a = w.walk[i], hw = a.hw || 6, hh = a.hh || 10;
            if (Math.abs(x - a.x) > hw + 1 || y < a.y - hh - 2 || y > a.y + 2) continue;
            scare(a, x);
            if (a.onPoke) a.onPoke(a, w);
            return "critter";
        }
        return null;
    }

    // Una persona como "animal" de orilla: se dibuja con drawPerson del motor.
    function walkerPerson(w, x, y, k, dir, u) {
        var p = newPerson(w, x, y, dir, u, false);
        p.umbrella = w.rain > 0.3 && Math.random() < 0.7 ? pick(Math.random, [[224, 74, 90], [58, 122, 208], [240, 192, 64]]) : null;
        return { person: true, p: p, x: x, y: y, k: k, dir: dir, u: u, st: "walk", tm: 5, dist: Math.random() * 10, hw: 3, hh: 13 };
    }

    // Eventos de orilla (gasolinera, motel, mirador...): se corren con w.odo * k desde que aparecen.
    function stepEvents(w, dt) {
        for (var i = w.events.length - 1; i >= 0; i--) {
            var e = w.events[i];
            e.x -= w.v * e.k * dt;
            if (e.step) e.step(e, w, dt);
            if (e.x + e.w < -30) w.events.splice(i, 1);
        }
    }

    // Lo común de los dos escenarios de lado en cada paso.
    function stepSide(w, dt, hour, P) {
        if (dt > 0.5) dt = 0.5;
        // La gente y los gatos del motor caminan sin moverse con la cámara: aquí no caben.
        w.people.length = 0;
        w.odd.length = 0;
        stepTraffic(w, dt, hour, P);
        stepWalkers(w, dt, hour, P);
        stepEvents(w, dt);
    }

    function initSide(w, R) {
        w.v = w.vT = VC;
        w.odo = R() * 10000;
        w.traffic = [];
        w.walk = [];
        w.events = [];
        w.car = { kind: w.heroKind, dir: 1, lane: 0, x: w.hero, y: w.rd.yN, u: VC, ph: 0, col: w.heroCol, horn: 0, blink: 0, wave: 0, high: false };
        w.tm = { on: 2, same: 8, walk: 3, ev: 30, hitch: 50, train: 10, bird: 6, extra: 12 };
        // Unos autos ya en camino para que no empiece vacío.
        var nv = newVeh(w, pick(R, w.kindsOn), -1, 1, Math.round(w.W * 0.8), 38, R);
        w.traffic.push(nv);
    }

    // ======================================================================================
    // ---------- escena 1: carretera del desierto ----------
    // ======================================================================================

    var DS_STRATA = [[204, 104, 70], [222, 136, 88], [188, 90, 64], [232, 164, 110], [210, 118, 76], [176, 82, 60], [226, 150, 98]];
    var DS_SAND = [[232, 200, 156], [226, 186, 138], [218, 170, 120], [208, 156, 106]];

    // Perfil de mesas y otero: plano arriba, acantilado y talud al pie.
    function mesaRow(R, W, yH, n, hMin, hMax, wMin, wMax) {
        var top = [], face = [], cliff = [], x, i, ms = [];
        for (i = 0; i < n; i++) {
            var butte = R() < 0.3, hw = butte ? ri(R, 3, 8) : ri(R, wMin, wMax);
            ms.push({ cx: (i + 0.15 + R() * 0.7) / n * W * 1.15 - W * 0.07, hw: hw, h: Math.round(hMin + R() * (hMax - hMin)) + (butte ? 4 : 0),
                cw: ri(R, 2, 5), seed: ri(R, 0, 9999) });
        }
        for (x = 0; x < W; x++) {
            var best = yH + 2, bf = 0, bc = yH;
            for (i = 0; i < ms.length; i++) {
                var m = ms[i], dx = Math.abs(x - m.cx), talus = Math.round(m.h * 0.42), y;
                var rough = Math.round((hash2(x, m.seed) - 0.5) * 2);
                if (dx <= m.hw) y = yH - m.h + (dx > m.hw - 2 ? rough & 1 : 0);
                else if (dx <= m.hw + m.cw) y = yH - m.h + Math.round((dx - m.hw) * (m.h - talus) / m.cw * 0.35) + rough;
                else {
                    var u = (dx - m.hw - m.cw) / (talus * 1.9 + 2);
                    y = u >= 1 ? yH + 2 : Math.round(yH - talus * (1 - u) * (1 - u * 0.4)) + rough;
                }
                if (y < best) { best = y; bf = x < m.cx ? 1 : -1; bc = yH - talus + Math.round(talus * Math.max(0, dx - m.hw - m.cw) / (talus * 1.9 + 2)); }
            }
            top.push(best); face.push(bf); cliff.push(bc);
        }
        return { top: top, face: face, cliff: cliff };
    }

    function createDesierto(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = baseWorld(W, H, opts, "desierto");
        w.noGulls = true; w.noBoats = true; w.noWater = true; w.noSnow = true; w.crowd = 0.01;
        w.yH = Math.round(H * 0.56);
        w.base = w.yW = w.axis = w.yH;
        w.rd = svRoad(Math.round(H * 0.71));
        w.yP = H - 1; w.ground = w.rd.y1;
        w.hero = Math.round(W * 0.5);
        w.heroKind = "conv"; w.heroCol = [206, 44, 48];
        w.kindsOn = ["sedan", "sedan", "pickup", "pickup", "semi", "semi", "bus", "van", "moto", "rv", "coupe"];
        w.kindsSlow = ["semi", "semi", "rv", "pickup", "bike", "bus"];
        w.kindsPass = ["moto", "coupe", "sedan", "pickup"];

        // Mesas fijas al fondo: una fila lejana y otra más cerca.
        w.back = mesaRow(R, W, w.yH, Math.round(W / 130) + 2, H * 0.10, H * 0.2, 10, 34);
        w.front = mesaRow(R, W, w.yH + 1, Math.round(W / 170) + 2, H * 0.05, H * 0.13, 12, 40);
        // Torre de radio con su foco rojo y un pueblito al pie de las mesas.
        w.tower = { x: Math.round(W * (0.12 + R() * 0.2)), h: Math.round(H * 0.12) };
        w.antennas.push({ x: w.tower.x, y: w.yH - w.tower.h - 1, ph: R() * 2, depth: 0 });
        w.town = [];
        var tx0 = Math.round(W * (0.6 + R() * 0.25));
        for (x = tx0; x < tx0 + Math.max(18, Math.round(W * 0.08)); x += ri(R, 3, 6))
            w.town.push({ x: x, w: ri(R, 3, 5), h: ri(R, 2, 5), id: ri(R, 1, 9999) });
        w.rail = Math.round(w.yH + (w.rd.y0 - w.yH) * 0.32);

        // Lomas medias (ambiente, k pequeño) con matorral.
        w.midPer = Math.max(400, W * 2);
        w.mid = periodicHills(R, w.midPer, 4, 3);
        w.midDots = [];
        w.midTop = [];
        for (x = 0; x < w.midPer; x++) w.midTop.push(w.yH + 2 - 3 - w.mid[x]);
        for (i = 0; i < w.midPer / 3; i++) w.midDots.push({ x: ri(R, 0, w.midPer - 1), dy: ri(R, 0, 4), c: R() < 0.5 });

        // Matorral y piedras del llano: cinco bandas, más lentas cuanto más lejos.
        w.bands = [];
        var y0 = w.yH + 3, y1 = w.rd.y0 - 2, rd = w.rd;
        for (var b = 0; b < 5; b++) {
            var ya = Math.round(y0 + (y1 - y0) * b / 5), yb = Math.round(y0 + (y1 - y0) * (b + 1) / 5);
            var fy = ((ya + yb) / 2 - w.yH) / (rd.y0 - w.yH), sc = { it: [], hz: [0.32, 0.24, 0.16, 0.08, 0.04][b] };
            var per = Math.round(W + 200 + R() * W), n = Math.round(per * (yb - ya) / (100 - b * 12));
            for (i = 0; i < n; i++) {
                var r2 = R();
                sc.it.push(bakeScat({ x: ri(R, 0, per - 1), y: ri(R, ya, yb), t: r2 < 0.42 ? "brush" : (r2 < 0.65 ? "peb" : (r2 < 0.8 ? "grass" : (r2 < 0.92 || b < 2 ? "rock" : "cact"))),
                    s: b, v: R() }));
            }
            w.bands.push(band(0.1 + 0.8 * Math.pow(fy, 1.4), per, ya - 8, yb - ya + 11, scatPainter(sc)));
        }
        // Saguaros, yucas, ocotillos y letreros junto al camino.
        var side = [], sper = Math.round(W * 3 + 400), maxH = 34;
        for (x = ri(R, 0, 30); x < sper - 20; x += ri(R, 22, 70)) {
            var r3 = R(), it = { x: x, t: r3 < 0.38 ? "saguaro" : (r3 < 0.55 ? "yucca" : (r3 < 0.68 ? "ocotillo" : (r3 < 0.8 ? "barrel" : (r3 < 0.88 ? "rocks" : (r3 < 0.94 ? "sign" : "bill"))))),
                h: ri(R, 16, Math.round(H * 0.15) + 10), arms: ri(R, 0, 3), v: R(), dy: ri(R, -3, 0), seed: ri(R, 0, 9999) };
            side.push(it);
            maxH = Math.max(maxH, it.h + 4);
        }
        w.side = band(0.88, sper, rd.y0 - 1 - maxH - 3, maxH + 6, function (ctx, P) {
            for (var j = 0; j < side.length; j++) drawSideProp(ctx, w, side[j], side[j].x, P);
        });
        // Postes de luz con cables (uno de cada cinco con transformador).
        var pl = { sp: 96, n: Math.max(5, Math.ceil((W + 200) / 96 / 5) * 5), h: Math.max(30, Math.round(H * 0.15)) };
        w.poles = band(0.95, pl.sp * pl.n, rd.y0 - 1 - pl.h - 2, pl.h + 4, function (ctx, P) { paintPoles(ctx, w, P, pl, rd.y0 - 1); });
        // Camino: rayas discontinuas, manchas del asfalto y fantasmas (postes reflejantes) de la orilla.
        var tar = [], rper = 54 * Math.ceil((W + 260) / 54);
        for (i = 0; i < rper / 5; i++) tar.push({ x: ri(R, 0, rper - 1), y: ri(R, rd.y0 + 3, rd.yN - 1), len: ri(R, 1, 4), v: R() });
        w.road = band(1, rper, rd.y0, rd.y1 - rd.y0 + 1, function (ctx, P) { paintRoad(ctx, w, P, tar, rper); });
        // Cerca del primer plano (los alambres son horizontales: van fijos en `draw`).
        w.fence = { y: rd.y1 + 9 };
        var fper = 15 * Math.ceil((W + 60) / 15);
        w.fenceB = band(1.2, fper, w.fence.y - 8, 9, function (ctx, P) {
            var fp = L([120, 96, 76], P), fd = L([96, 76, 60], P);
            for (var fx = 0; fx < fper; fx += 15) { rect(ctx, fx, w.fence.y - 8, 2, 9, fp); rect(ctx, fx + 1, w.fence.y - 8, 1, 9, fd); }
        });
        // Primer plano: piedras y matas pegadas al camino; nopales, rocas, agaves y matas grandes abajo.
        var fa = { it: [] }, fm = { it: [] }, fb = [], aper = Math.round(W * 2 + 200), mper = Math.round(W * 2.2 + 240), bper = Math.round(W * 2.5 + 300);
        for (x = 0; x < aper; x += ri(R, 4, 14)) fa.it.push(bakeScat({ x: x, y: rd.y1 + ri(R, 1, 6), t: pick(R, ["peb", "peb", "grass", "rock", "brush"]), s: 3, v: R() }));
        for (x = 0; x < mper; x += ri(R, 5, 16)) fm.it.push(bakeScat({ x: x, y: rd.y1 + ri(R, 11, Math.max(14, Math.round((H - rd.y1) * 0.55))), t: pick(R, ["peb", "grass", "rock", "brush", "brush", "cact"]), s: 4, v: R() }));
        for (x = 0; x < bper; x += ri(R, 10, 34)) fb.push({ x: x, y: ri(R, rd.y1 + 16, H + 4), t: pick(R, ["nopal", "rock", "brush", "grass", "agave", "rock", "nopal"]), s: 4, v: R(), h: ri(R, 6, 14), seed: ri(R, 0, 9999) });
        w.fore = [band(1.12, aper, rd.y1 - 5, 13, scatPainter(fa)), band(1.24, mper, rd.y1 + 3, H - rd.y1, scatPainter(fm)),
            band(1.4, bper, rd.y1 + 2, H - rd.y1 + 6, function (ctx, P) { var cache = {}; for (var j = 0; j < fb.length; j++) drawFore(ctx, fb[j], fb[j].x, P, cache); })];

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.yH, w.back.top[x], w.front.top[x]));
        skyMin(w, w.tower.x - 1, w.tower.x + 2, w.yH - w.tower.h);

        genSky(w, R);
        initLife(w, R);
        w.rainChance = 0.07;
        initSide(w, R);
        w.train = null;
        w.vult = null;
        return w;
    }

    function tintDesierto(P) {
        // Aire seco: horizonte más cálido y polvoso de día.
        if (P.night < 0.5) P.hor = mix(P.hor, [246, 214, 170], 0.25 * (1 - P.rain));
    }

    function drawMesaRow(ctx, w, M, P, haze, side, strataOff) {
        var W = w.W, yH = w.yH, x, y, sc = P.snowCover;
        var cap = mix(rangeish([150, 80, 60], P), P.haze, haze), talus = rangeish([206, 146, 106], P);
        talus = mix(talus, P.haze, haze);
        var light = [255, 236, 200], dark = [70, 40, 60];
        for (x = 0; x < W; x++) {
            var t0 = M.top[x];
            if (t0 >= yH) continue;
            var amt = M.face[x] * side, cb = M.cliff[x], prev = null, run = t0;
            for (y = t0; y <= yH; y++) {
                var col;
                if (y === yH) col = null;
                else if (y < t0 + 2) col = sc > 0.2 && y === t0 ? [236, 240, 248] : cap;
                else if (y < cb) {
                    var band = Math.floor((y + strataOff + Math.floor(hash2(Math.floor((y + strataOff) / 3), 7) * 2)) / 3);
                    col = mix(rangeish(DS_STRATA[band % DS_STRATA.length], P), P.haze, haze);
                    if (hash2(x, 3) < 0.12 && y > t0 + 3) col = mul(col, 0.86);       // vetas de erosión
                } else col = (x + y) % 2 && hash2(x, y) < 0.5 ? mul(talus, 0.92) : talus;
                if (col) {
                    if (amt > 0.25) col = mix(col, light, 0.14);
                    else if (amt < -0.25) col = mix(col, dark, 0.2);
                }
                var c = col ? css(col) : null;
                if (c !== prev) {
                    if (prev) { ctx.fillStyle = prev; ctx.fillRect(x, run, 1, y - run); }
                    prev = c; run = y;
                }
            }
            if (prev) { ctx.fillStyle = prev; ctx.fillRect(x, run, 1, yH - run); }
        }
    }
    function rangeish(c, P) {
        var k = mix(mul(c, P.amb), P.hor, 0.1);
        return mix(k, [24, 26, 58], (1 - P.amb) * 0.35);
    }

    function drawDesierto(ctx, w, P, t) {
        var W = w.W, H = w.H, yH = w.yH, rd = w.rd, x, y, i;
        ctx.clearRect(0, 0, W, H);
        var sun = sunPos(w, P.hour), side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) * (1 - P.rain) : 0;
        drawMesaRow(ctx, w, w.back, P, 0.38, side, 0);
        // Pueblito y torre al pie de las mesas lejanas.
        var tw = L([120, 110, 120], P);
        rect(ctx, w.tower.x, yH - w.tower.h, 1, w.tower.h, tw);
        for (y = yH - w.tower.h + 3; y < yH; y += 4) { rect(ctx, w.tower.x - 1, y, 1, 1, tw); rect(ctx, w.tower.x + 1, y + 2, 1, 1, tw); }
        drawMesaRow(ctx, w, w.front, P, 0.2, side, 2);
        for (i = 0; i < w.town.length; i++) {
            var tb = w.town[i];
            rect(ctx, tb.x, yH - tb.h, tb.w, tb.h, css(mix(rangeish([214, 200, 180], P), P.haze, 0.3)));
            rect(ctx, tb.x, yH - tb.h, tb.w, 1, css(mix(rangeish([180, 120, 100], P), P.haze, 0.3)));
        }
        // Llano: franjas horizontales del lejano al cercano, con tramado entre ellas.
        var y0 = yH, y1 = rd.y0, n = DS_SAND.length;
        for (y = y0; y < y1; y++) {
            var f = (y - y0) / (y1 - y0), bi = Math.min(n - 1, Math.floor(f * n));
            var col = css(mix(lit(DS_SAND[bi], P), P.haze, 0.22 * (1 - f)));
            rect(ctx, 0, y, W, 1, col);
            if (bi > 0 && Math.floor((f * n - bi) * 10) === 0) {
                ctx.fillStyle = css(mix(lit(DS_SAND[bi - 1], P), P.haze, 0.22 * (1 - f)));
                for (x = y % 2; x < W; x += 2) ctx.fillRect(x, y, 1, 1);
            }
        }
        if (P.snowCover > 0.1) {
            ctx.globalAlpha = clamp(P.snowCover, 0, 0.8);
            rect(ctx, 0, y0, W, y1 - y0, L([236, 238, 246], P));
            ctx.globalAlpha = 1;
        }
        // Vía del tren: balasto y riel.
        rect(ctx, 0, w.rail, W, 2, L([150, 132, 118], P));
        rect(ctx, 0, w.rail - 1, W, 1, L([96, 86, 86], P));
        // Cercas lejanas (los alambres son horizontales: pueden ser fijos).
        drawRoadSide(ctx, w, P);
        // Primer plano: arena más viva y oscura abajo.
        for (y = rd.y1; y < H; y++) {
            var g = (y - rd.y1) / Math.max(1, H - rd.y1);
            rect(ctx, 0, y, W, 1, css(lit(mix([214, 166, 112], [176, 124, 82], g), P)));
        }
        rect(ctx, 0, w.fence.y - 6, W, 1, L([110, 100, 96], P));
        rect(ctx, 0, w.fence.y - 3, W, 1, L([110, 100, 96], P));
    }

    // Camino de lado: acotamientos, rayas continuas y asfalto (las rayas discontinuas van en la vida).
    function drawRoadSide(ctx, w, P) {
        var W = w.W, rd = w.rd, wet = P.rain > 0.3 ? 0.12 : 0;
        var asph = lit([74, 72, 80], P), asph2 = lit([82, 80, 88], P), rc = w.roadCols || { far: [168, 146, 120], near: [160, 136, 110], edge: [136, 112, 92] };
        rect(ctx, 0, rd.y0, W, 2, L(rc.far, P));
        rect(ctx, 0, rd.y0 + 2, W, 1, L([232, 230, 222], P));
        for (var y = rd.y0 + 3; y < rd.yN + 1; y++) rect(ctx, 0, y, W, 1, css(y < rd.yC ? asph2 : asph));
        rect(ctx, 0, rd.yN + 1, W, 1, L([232, 230, 222], P));
        rect(ctx, 0, rd.yN + 2, W, rd.y1 - rd.yN - 2, L(rc.near, P));
        rect(ctx, 0, rd.y1 - 1, W, 1, L(rc.edge, P));
        if (wet) {
            // Asfalto mojado: reflejos horizontales del cielo.
            ctx.globalAlpha = wet;
            rect(ctx, 0, rd.y0 + 4, W, 2, css(P.hor));
            rect(ctx, 0, rd.yC + 4, W, 2, css(P.hor));
            ctx.globalAlpha = 1;
        }
    }

    // Lomas medias a 4 fps, de a un pixel.
    function ambientDesierto(ctx, w, P, t) {
        var W = w.W, yH = w.yH, off = Math.round(w.odo * 0.07), per = w.midPer, i;
        var top = w.midTop;
        var base = mix(rangeish([196, 160, 116], P), P.haze, 0.25);
        fillProfile(ctx, top, 0, W, yH + 3, off, per, css(base));
        ctx.fillStyle = css(mul(base, 0.84));
        for (i = 0; i < w.midDots.length; i++) {
            var d = w.midDots[i], sx = pmod(d.x - off, per);
            if (sx >= W) continue;
            var ty = Math.round(top[d.x]);
            if (ty + d.dy <= yH + 2) ctx.fillRect(sx, ty + d.dy, d.c ? 2 : 1, 1);
        }
        if (P.fog > 0.05) drawFogBanks(ctx, w, P, t, yH - Math.round(w.H * 0.08), w.rd.y0, 0.4);
        // Luces del pueblito de noche.
        if (P.night > 0.4) {
            for (i = 0; i < w.town.length; i++) {
                var tb = w.town[i];
                if (hash2(tb.id, Math.floor(t / 40)) < 0.7) rect(ctx, tb.x + 1, yH - Math.max(1, tb.h - 1), 1, 1, hash2(tb.id, 3) < 0.7 ? "#ffd27a" : "#cfe4ff");
                if (!OPT.noFlash && hash2(tb.id, Math.floor(t * 2)) < 0.1) rect(ctx, tb.x, yH - 1, 1, 1, "#ffe9b0");
            }
        }
    }

    // ---------- dibujo de plantas, piedras y letreros del desierto ----------

    // Matorral, piedras y pasto del llano como rectángulos horneados (colores: ver scatCols).
    var SC = { peb: 0, grass: 1, grassL: 2, rock: 3, rockL: 4, shade: 5, brush: 6, brushL: 7, cact: 8 };
    function bakeScat(o) {
        var r = [], big = o.s >= 3, v = o.v;
        function q(dx, dy, w2, h2, c) { r.push([dx, dy, w2, h2, SC[c]]); }
        if (o.t === "peb") q(0, 0, v < 0.5 ? 1 : 2, 1, "peb");
        else if (o.t === "grass") { q(0, -1, 1, 2, "grass"); q(2, -1, 1, 2, "grass"); q(1, big ? -3 : -2, 1, big ? 4 : 3, "grassL"); }
        else if (o.t === "rock") {
            var rw = big ? 4 + Math.round(v * 4) : 2 + Math.round(v * 2);
            q(0, -1, rw, 2, "rock"); q(1, -2, rw - 2, 1, "rockL"); q(0, 0, rw + 1, 1, "shade");
        } else if (o.t === "cact") {
            q(0, -5, 1, 6, "cact"); q(-2, -3, 1, 2, "cact"); q(-1, -2, 1, 1, "cact"); q(2, -4, 1, 2, "cact"); q(1, -3, 1, 1, "cact");
        } else {
            // Gobernadora: mata redonda con puntos claros.
            var bw = (big ? 5 : 3) + Math.round(v * (big ? 4 : 2)), bh = big ? 3 + Math.round(v * 2) : 2;
            q(0, -bh + 1, bw, bh, "brush"); q(1, -bh, bw - 2, 1, "brush"); q(1, -bh + 1, Math.max(1, bw - 3), 1, "brushL"); q(0, 1, bw, 1, "shade");
        }
        o.r = r;
        return o;
    }
    function scatPainter(sc) {
        return function (ctx, P) {
            var cols = scatCols(P, sc), it = sc.it;
            for (var c = 0; c < cols.length; c++) {
                ctx.fillStyle = cols[c];
                for (var i = 0; i < it.length; i++) {
                    var o = it[i], r = o.r;
                    for (var j = 0; j < r.length; j++) if (r[j][4] === c) ctx.fillRect(o.x + r[j][0], o.y + r[j][1], r[j][2], r[j][3]);
                }
            }
        };
    }
    function scatCols(P, s) {
        var hz = s.hz || 0;
        function k(c) { return css(mix(lit(c, P), P.haze, hz)); }
        return [k([150, 112, 86]), k([170, 150, 80]), k([214, 196, 120]), k([164, 120, 96]), k([206, 168, 136]),
            k([180, 132, 92]), k([112, 126, 74]), k([150, 164, 96]), k([82, 132, 84])];
    }

    function drawSaguaro(ctx, x, y, h, arms, seed, P) {
        var g = L([70, 132, 82], P), gd = L([46, 96, 62], P), gl = L([120, 178, 112], P);
        rect(ctx, x - 2, y - h + 1, 5, h - 1, g);
        rect(ctx, x - 1, y - h, 3, 1, g);
        rect(ctx, x + 1, y - h + 1, 2, h - 1, gd);
        rect(ctx, x - 1, y - h + 2, 1, h - 3, gl);
        for (var r = y - h + 3; r < y - 1; r += 3) rect(ctx, x, r, 1, 1, gd);   // costillas
        for (var a = 0; a < arms; a++) {
            var dir = (a + seed) % 2 ? 1 : -1, ay = y - Math.round(h * (0.35 + 0.15 * a)), ah = Math.round(h * (0.25 + 0.1 * ((seed >> a) & 1)));
            var ax = dir > 0 ? x + 3 : x - 4;
            rect(ctx, dir > 0 ? x + 3 : x - 5, ay, 3, 2, g);
            rect(ctx, dir > 0 ? x + 5 : x - 6, ay - ah, 3, ah + 2, g);
            rect(ctx, dir > 0 ? x + 6 : x - 5, ay - ah, 1, ah + 2, gd);
            rect(ctx, dir > 0 ? x + 5 : x - 6, ay - ah, 1, ah, gl);
            if (ax < 0) break;
        }
        if (P.snowCover > 0.3) { rect(ctx, x - 1, y - h, 3, 1, L([236, 240, 248], P)); }
    }

    function drawSideProp(ctx, w, o, x, P) {
        var y = w.rd.y0 - 1 + o.dy, i;
        if (o.t === "saguaro") { drawSaguaro(ctx, x, y, o.h, o.arms, o.seed, P); rect(ctx, x - 3, y, 8, 1, L([170, 126, 90], P)); return; }
        if (o.t === "yucca") {
            var tr = L([110, 90, 70], P), lf = L([96, 136, 80], P), lfd = L([70, 104, 64], P), th = Math.round(o.h * 0.6);
            rect(ctx, x, y - th, 2, th, tr);
            rect(ctx, x - 3 - Math.round(o.v * 2), y - th + 3, 3, 1, tr); rect(ctx, x - 4 - Math.round(o.v * 2), y - th - 1, 1, 4, tr);
            for (i = -4; i <= 5; i++) rect(ctx, x + i, y - th - 3 + Math.abs(i) / 2, 1, 3, i % 2 ? lf : lfd);
            for (i = -3; i <= 2; i++) rect(ctx, x - 4 - Math.round(o.v * 2) + i, y - th - 4 + Math.abs(i) / 2, 1, 2, i % 2 ? lf : lfd);
            return;
        }
        if (o.t === "ocotillo") {
            var oc = L([120, 112, 80], P), fl = L([226, 70, 50], P);
            for (i = -2; i <= 2; i++) {
                var hh = Math.round(o.h * (0.5 + 0.3 * Math.cos(i * 0.6))), lean = Math.round(i * 1.2);
                pixLine(ctx, x, y, x + i * 2 + lean, y - hh, oc);
                if (w.month >= 2 && w.month <= 5) rect(ctx, x + i * 2 + lean, y - hh - 1, 1, 2, fl);
            }
            return;
        }
        if (o.t === "barrel") {
            var bc = L([96, 140, 80], P);
            rect(ctx, x - 2, y - 4, 5, 4, bc); rect(ctx, x - 1, y - 5, 3, 1, bc); rect(ctx, x + 1, y - 4, 2, 4, L([70, 110, 64], P));
            rect(ctx, x - 1, y - 6, 1, 1, L([240, 200, 60], P)); rect(ctx, x + 1, y - 6, 1, 1, L([230, 90, 60], P));
            return;
        }
        if (o.t === "rocks") {
            var rk = lit([176, 120, 92], P);
            rect(ctx, x - 5, y - 4, 7, 5, css(rk)); rect(ctx, x - 4, y - 5, 5, 1, css(rk)); rect(ctx, x - 4, y - 4, 3, 2, css(mix(rk, [255, 230, 200], 0.2)));
            rect(ctx, x + 2, y - 2, 4, 3, css(mul(rk, 0.85))); rect(ctx, x - 6, y + 1, 13, 1, L([170, 126, 90], P));
            return;
        }
        if (o.t === "sign") {
            // Letrero de curva o de velocidad, sin texto.
            var post = L([150, 150, 158], P);
            rect(ctx, x, y - 13, 1, 13, post);
            if (o.v < 0.5) {
                var ye = L([236, 196, 52], P), k = L([30, 30, 30], P);
                for (i = 0; i < 4; i++) rect(ctx, x - i, y - 20 + i, 1 + i * 2, 1, ye);
                for (i = 0; i < 3; i++) rect(ctx, x - 2 + i, y - 16 + i, 5 - i * 2, 1, ye);
                rect(ctx, x - 1, y - 18, 2, 1, k); rect(ctx, x, y - 17, 1, 2, k); rect(ctx, x + 1, y - 15, 1, 1, k);
            } else {
                rect(ctx, x - 3, y - 21, 7, 9, L([240, 240, 236], P)); rect(ctx, x - 3, y - 21, 7, 1, L([40, 40, 40], P));
                rect(ctx, x - 2, y - 19, 2, 3, L([40, 40, 40], P)); rect(ctx, x + 1, y - 19, 2, 3, L([40, 40, 40], P));
                rect(ctx, x - 2, y - 15, 5, 1, L([40, 40, 40], P));
            }
            return;
        }
        // Espectacular viejo con un dibujo (sin letras): sol, cactus o vaca.
        var bx = x - 14, by = y - 30, pw = L([120, 100, 80], P);
        rect(ctx, x - 10, by + 14, 2, 16, pw); rect(ctx, x + 8, by + 14, 2, 16, pw);
        rect(ctx, x - 11, by + 22, 22, 1, pw);
        rect(ctx, bx, by, 29, 15, L([232, 222, 196], P));
        rect(ctx, bx, by, 29, 1, L([120, 100, 80], P)); rect(ctx, bx, by + 14, 29, 1, L([120, 100, 80], P));
        var bg = o.v < 0.33 ? [230, 110, 70] : (o.v < 0.66 ? [70, 150, 200] : [240, 200, 70]);
        rect(ctx, bx + 1, by + 1, 27, 13, L(bg, P));
        rect(ctx, bx + 1, by + 10, 27, 4, L(mix(bg, [255, 255, 255], 0.35), P));
        disc(ctx, bx + 8, by + 6, 3, L([255, 230, 120], P));
        rect(ctx, bx + 15, by + 4, 10, 2, L([255, 255, 255], P)); rect(ctx, bx + 15, by + 7, 7, 1, L([255, 255, 255], P));
        if (P.night > 0.5) {
            ctx.globalAlpha = 0.25;
            rect(ctx, bx, by, 29, 15, "#ffe6a0");
            ctx.globalAlpha = 1;
            rect(ctx, bx + 4, by - 1, 2, 1, "#fff6d0"); rect(ctx, bx + 22, by - 1, 2, 1, "#fff6d0");
        }
    }

    function paintPoles(ctx, w, P, pl, yb) {
        var wood = L([104, 80, 64], P), woodD = L([78, 60, 50], P), ins = L([226, 226, 222], P), wire = css(mix(lit([46, 44, 52], P), P.hor, 0.3));
        var top = yb - pl.h;
        for (var i = 0; i < pl.n; i++) {
            var px = i * pl.sp, nx = px + pl.sp;
            drawWire(ctx, px - 5, top + 2, nx - 5, top + 2, 5, wire);
            drawWire(ctx, px + 5, top + 2, nx + 5, top + 2, 5, wire);
            rect(ctx, px - 1, top, 2, pl.h, wood); rect(ctx, px, top, 1, pl.h, woodD);
            rect(ctx, px - 6, top + 3, 13, 1, wood);
            rect(ctx, px - 5, top + 2, 1, 1, ins); rect(ctx, px + 5, top + 2, 1, 1, ins); rect(ctx, px - 2, top + 2, 1, 1, ins); rect(ctx, px + 2, top + 2, 1, 1, ins);
            if (i % 5 === 2) { rect(ctx, px + 1, top + 9, 3, 5, L([140, 140, 150], P)); rect(ctx, px + 1, top + 9, 3, 1, L([180, 180, 188], P)); }
        }
    }

    // Rayas discontinuas, manchas del asfalto y fantasmas (postes reflejantes) a la orilla.
    function paintRoad(ctx, w, P, tar, per) {
        var rd = w.rd, x, i;
        ctx.fillStyle = L([236, 194, 60], P);
        for (x = 0; x < per; x += 18) ctx.fillRect(x, rd.yC, 9, 2);
        var dk = L([58, 56, 64], P), lt = L([100, 98, 104], P);
        for (i = 0; i < tar.length; i++) {
            var o = tar[i];
            ctx.fillStyle = o.v < 0.6 ? dk : lt;
            ctx.fillRect(o.x, o.y, o.len, 1);
            if (o.v < 0.15) ctx.fillRect(o.x + o.len, o.y - 1, 2, 1);
        }
        var pw = L([236, 236, 232], P), on = lightsOn(P);
        for (x = 0; x < per; x += 54) {
            rect(ctx, x, rd.y1 - 7, 2, 7, pw);
            rect(ctx, x, rd.y1 - 6, 2, 1, on ? "#ff4a3a" : L([200, 60, 50], P));
            rect(ctx, x + 1, rd.y1 - 7, 1, 7, L([190, 190, 190], P));
        }
    }

    // ---------- tren de carga lejano ----------

    function stepTrain(w, dt, hour, P) {
        var tr = w.train, T = w.tm, R = Math.random;
        if (tr) {
            tr.x += (tr.u - w.v) * 0.35 * dt;
            tr.ph += Math.abs(tr.u) * dt;
            var len = tr.cars.length * 17 + 24;
            if (tr.x - len > w.W + 60 || tr.x + len < -60) w.train = null;
            return;
        }
        T.train -= dt;
        if (T.train > 0) return;
        T.train = 60 + R() * 120;
        var dir = R() < 0.6 ? 1 : -1, cars = [];
        for (var i = 0; i < ri(R, 6, 14); i++) cars.push({ t: pick(R, ["box", "box", "tank", "hop", "flat"]), c: pick(R, [[170, 70, 50], [120, 90, 70], [60, 90, 130], [200, 170, 70], [90, 110, 90], [150, 150, 156]]) });
        // Si va a nuestro lado, es un poco más rápido o más lento que nosotros; de frente, rápido.
        var u = dir > 0 ? VC + (R() < 0.5 ? -9 : 9) : -32;
        var len2 = cars.length * 17 + 24;
        var x = (u - VC) * 0.35 > 0 ? -20 : w.W + len2 + 20;
        if (dir < 0) x = w.W + 30;
        w.train = { x: x, dir: dir, u: u, cars: cars, ph: 0, col: pick(R, [[230, 120, 40], [40, 80, 150], [200, 50, 50]]) };
    }

    function drawTrain(ctx, w, P, t) {
        var tr = w.train;
        if (!tr) return;
        var d = tr.dir, y = w.rail - 1, x = Math.round(tr.x), on = lightsOn(P);
        var ink = L([40, 40, 46], P), loco = lit(tr.col, P);
        // La locomotora va adelante (x) y los carros detrás.
        function px(o, r, n, h, col) { rect(ctx, d > 0 ? x - o - n : x + o, y - r - h + 1, n, h, col); }
        px(0, 1, 22, 7, css(loco)); px(0, 7, 14, 3, css(loco)); px(14, 7, 8, 1, css(mix(loco, [255, 255, 255], 0.3)));
        px(1, 8, 4, 2, P.night > 0.4 ? "#ffd690" : css(mix(lit([140, 180, 210], P), P.hor, 0.3)));
        px(0, 4, 22, 1, css(mix(loco, [255, 255, 255], 0.35)));
        px(2, 0, 18, 1, ink);
        if (on) {
            ctx.globalAlpha = 0.25;
            rect(ctx, d > 0 ? x : x - 24, y - 6, 24, 3, "#fff0c0");
            ctx.globalAlpha = 1;
            px(-1, 5, 1, 1, "#fff8d8");
        }
        // Humo del diésel.
        var pf = Math.floor(tr.ph / 6) % 3;
        ctx.globalAlpha = 0.35;
        px(8 + pf, 10 + pf * 2, 2, 2, L([120, 120, 124], P));
        ctx.globalAlpha = 1;
        for (var i = 0; i < tr.cars.length; i++) {
            var c = tr.cars[i], o = 24 + i * 17, cc = lit(c.c, P), cs = css(cc), cd = css(mul(cc, 0.75));
            if (c.t === "box") { px(o, 1, 16, 7, cs); px(o + 6, 2, 4, 5, cd); }
            else if (c.t === "tank") { px(o + 1, 2, 14, 5, cs); px(o + 2, 7, 12, 1, cs); px(o + 7, 8, 2, 1, cd); }
            else if (c.t === "hop") { px(o, 2, 16, 6, cs); for (var k = 1; k < 16; k += 3) px(o + k, 3, 1, 4, cd); }
            else { px(o, 1, 16, 2, cd); px(o + 2, 3, 5, 3, L([150, 120, 80], P)); px(o + 9, 3, 5, 3, L([150, 120, 80], P)); }
            px(o, 0, 16, 1, ink);
        }
    }

    // ---------- zopilotes que dan vueltas ----------

    function stepVultures(w, dt, hour, P) {
        var V = w.vult, R = Math.random;
        if (V) {
            V.x -= w.v * 0.05 * dt;
            V.x += V.drift * dt;
            if (V.x < -60 || V.x > w.W + 60 || P.amb < 0.4) w.vult = null;
            return;
        }
        w.tm.bird -= dt;
        if (w.tm.bird > 0) return;
        w.tm.bird = 40 + R() * 60;
        if (P.amb > 0.5 && P.rain < 0.3) {
            var n = ri(R, 2, 4), b = [];
            for (var i = 0; i < n; i++) b.push({ ph: R() * 6.28, r: 8 + R() * 12, s: 0.25 + R() * 0.25, big: R() < 0.5 });
            w.vult = { x: w.W + 40, y: Math.round(w.yH * (0.2 + R() * 0.35)), drift: (R() - 0.3) * 3, b: b };
        }
    }
    function drawVultures(ctx, w, P, t) {
        var V = w.vult;
        if (!V) return;
        var col = L([46, 38, 40], P), tip = L([90, 80, 80], P);
        for (var i = 0; i < V.b.length; i++) {
            var b = V.b[i], a = t * b.s + b.ph, x = Math.round(V.x + Math.cos(a) * b.r * 1.6), y = Math.round(V.y + Math.sin(a) * b.r * 0.5);
            var flap = Math.floor(t * 4 + i) % 9 === 0, ww = b.big ? 5 : 4;
            rect(ctx, x - 1, y, 3, 1, col);
            rect(ctx, x - ww, y - (flap ? 1 : 0), ww - 1, 1, col); rect(ctx, x + 2, y - (flap ? 1 : 0), ww - 1, 1, col);
            rect(ctx, x - ww - 1, y - 1 - (flap ? 1 : 0), 1, 1, tip); rect(ctx, x + ww + 1, y - 1 - (flap ? 1 : 0), 1, 1, tip);
            rect(ctx, x, y - 1, 1, 1, L([200, 120, 110], P));
        }
    }

    // ---------- animales del desierto ----------

    var ROADRUNNER = {
        a: ["..........kk", ".........kkew", "...t.....kkk.y", "..tt...kbbk...", ".tt..kbbbbb...", "tt.kbbbwbb....", "...bbbbww.....", ".....l.l......", "....l...l....."],
        b: ["..........kk", ".........kkew", "...t.....kkk.y", "..tt...kbbk...", ".tt..kbbbbb...", "tt.kbbbwbb....", "...bbbbww.....", "......ll......", "......l.l....."],
        s: ["..........kk.", ".........kkew", ".........kkk.y", "........kbbk..", "tt...kbbbbb...", ".ttkbbbwbbb...", "...bbbbbww....", "......l.l.....", "......l.l....."]
    };
    var RR_PAL = { k: [56, 52, 60], e: [250, 250, 240], w: [236, 226, 206], y: [210, 170, 80], t: [60, 66, 80], b: [140, 116, 86], l: [120, 110, 100] };
    var COYOTE = {
        a: [".............e.e", "............eeee", "...........eeekn", "t..bbbbbbbbbeeh.", ".ttbbbbbbbbbb...", "...bwwwbbbbb....", "...l.l...l.l....", "..l...l.l...l..."],
        b: [".............e.e", "............eeee", "...........eeekn", "t..bbbbbbbbbeeh.", ".ttbbbbbbbbbb...", "...bwwwbbbbb....", "....ll....ll....", "....l.l...l.l..."],
        sit: ["...........e.e..", "..........eeee..", "..........eekn..", ".........beeh...", "t.......bbbb....", ".t....bbbbbb....", "..tbbbbbbwbb....", "...bbbbbbl.l...."],
        howl: [".........e.e.n..", ".........eeek...", "..........eee...", ".........bbe....", "t.......bbbb....", ".t....bbbbbb....", "..tbbbbbbwbb....", "...bbbbbbl.l...."]
    };
    var COY_PAL = { e: [176, 140, 100], b: [164, 128, 90], w: [220, 200, 170], t: [130, 100, 74], l: [124, 96, 70], k: [30, 24, 24], n: [40, 30, 30], h: [210, 190, 160] };
    var RABBIT = {
        sit: ["......ee", "......ee", ".....bbbk", "..bbbbbbn", ".bbbbbbb.", "tbwbbbb..", ".ll.ll..."],
        hop: [".......ee", "......ee.", ".....bbbk", ".bbbbbbbn", "tbbbbbbb.", "..wbb....", ".l....l.."]
    };
    var RAB_PAL = { e: [176, 150, 120], b: [170, 144, 112], k: [30, 24, 24], n: [200, 150, 140], t: [240, 236, 226], w: [228, 216, 196], l: [140, 116, 90] };

    function drawPalSprite(ctx, rows, x, y, flip, PAL, P, cache, scale) {
        var pal = cache.P === P ? cache.p : null;
        if (!pal) {
            pal = {};
            for (var k in PAL) pal[k] = L(PAL[k], P);
            cache.P = P; cache.p = pal;
        }
        var S = rows._s || (rows._s = cdSpr(rows));
        cdDraw(ctx, S, x, y, flip, pal);
    }
    var cacheRR = {}, cacheCoy = {}, cacheRab = {};

    function drawCritter(ctx, a, P, t) {
        var x = Math.round(a.x), y = Math.round(a.y), flip = a.dir < 0, rows;
        if (a.person) { drawPerson(ctx, a.p, P); if (a.thumb) drawThumb(ctx, a, P); return; }
        if (a.kind === "tumble") { drawTumble(ctx, a, P, t); return; }
        if (a.kind === "roadrunner") {
            rows = a.u > 4 ? (Math.floor(a.dist / 3) % 2 ? ROADRUNNER.a : ROADRUNNER.b) : ROADRUNNER.s;
            drawPalSprite(ctx, rows, x - 7, y - 9 - (a.u > 40 && Math.floor(a.dist / 3) % 2 ? 1 : 0), flip, RR_PAL, P, cacheRR);
            if (a.u > 40) {
                // Polvo que levanta al correr.
                ctx.globalAlpha = 0.4;
                rect(ctx, flip ? x + 7 : x - 10, y - 1, 3, 1, L([220, 190, 150], P)); rect(ctx, flip ? x + 10 : x - 13, y - 2, 2, 1, L([220, 190, 150], P));
                ctx.globalAlpha = 1;
            }
        } else if (a.kind === "coyote") {
            rows = a.st === "howl" ? COYOTE.howl : (a.st === "sit" ? COYOTE.sit : (Math.floor(a.dist / 4) % 2 ? COYOTE.a : COYOTE.b));
            if (a.pup) {
                // Cachorro: el mismo dibujo en chico (cada dos pixeles uno).
                var Sx = rows._pup || (rows._pup = rows.filter(function (r, i) { return i % 4 !== 1; }).map(function (r) { return r.replace(/(.)./g, "$1"); }));
                drawPalSprite(ctx, Sx, x - 4, y - Sx.length, flip, COY_PAL, P, cacheCoy);
            } else drawPalSprite(ctx, rows, x - 8, y - 8, flip, COY_PAL, P, cacheCoy);
            if (a.st === "howl" && Math.floor(t * 1.2) % 3 === 0) {
                ctx.globalAlpha = 0.6;
                rect(ctx, flip ? x - 9 : x + 9, y - 11, 1, 1, L([255, 255, 255], P)); rect(ctx, flip ? x - 11 : x + 11, y - 13, 1, 1, L([255, 255, 255], P));
                ctx.globalAlpha = 1;
            }
        } else if (a.kind === "rabbit") {
            var air = a.st === "hop" || a.st === "run" ? Math.abs(Math.sin(a.dist * 0.35)) : 0;
            rows = air > 0.2 ? RABBIT.hop : RABBIT.sit;
            var big = a.big ? 0 : 1;
            var rr = big ? (rows._sm || (rows._sm = rows.slice(1))) : rows;
            drawPalSprite(ctx, rr, x - 4, y - rows.length + big - Math.round(air * 4), flip, RAB_PAL, P, cacheRab);
        }
    }

    function drawThumb(ctx, a, P) {
        // Brazo extendido con el pulgar arriba hacia el camino y un cartón sin letras.
        var p = a.p, d = p.dir, X = Math.round(p.x) - 2, Y = Math.round(p.y) - 12;
        var top = L(p.top, P), sk = L(p.skin, P);
        rect(ctx, d > 0 ? X + 4 : X - 2, Y + 4, 3, 1, top);
        rect(ctx, d > 0 ? X + 7 : X - 3, Y + 4, 1, 1, sk); rect(ctx, d > 0 ? X + 7 : X - 3, Y + 3, 1, 1, sk);
        if (a.sign) {
            rect(ctx, d > 0 ? X - 5 : X + 4, Y + 5, 6, 4, L([196, 160, 110], P));
            rect(ctx, d > 0 ? X - 4 : X + 5, Y + 6, 4, 1, L([60, 50, 50], P)); rect(ctx, d > 0 ? X - 4 : X + 5, Y + 8, 3, 1, L([60, 50, 50], P));
        }
    }

    function thinkRoadrunner(a, w, dt, hour, P) {
        if (a.tm > 0) return;
        var R = Math.random;
        if (a.st === "run") { a.st = R() < 0.6 ? "stop" : "walk"; a.u = a.st === "stop" ? 0 : 7; a.tm = 0.8 + R() * 2; }
        else { a.st = "run"; a.dir = R() < 0.75 ? 1 : -1; a.u = a.dir > 0 ? 50 + R() * 25 : 30; a.tm = 1 + R() * 2.5; }
    }
    function thinkCoyote(a, w, dt, hour, P) {
        if (a.tm > 0) return;
        var R = Math.random, night = P.night > 0.6;
        if (a.st === "run") { a.st = "trot"; a.u = 12; a.tm = 2 + R() * 3; return; }
        var r = R();
        if (night && moonUp(w, hour) && r < 0.45) { a.st = "howl"; a.u = 0; a.tm = 2 + R() * 2; }
        else if (r < 0.6) { a.st = "sit"; a.u = 0; a.tm = 1.5 + R() * 3; }
        else { a.st = "trot"; a.u = 10 + R() * 6; a.tm = 2 + R() * 4; if (R() < 0.3) a.dir = -a.dir; }
    }
    function thinkRabbit(a, w, dt, hour, P) {
        if (a.st === "run" && a.tm <= 0) { a.st = "sit"; a.u = 0; a.tm = 1 + Math.random() * 2; }
        else if (a.st === "sit" && a.tm <= 0) { a.st = "hop"; a.u = 16; a.tm = 0.6 + Math.random() * 0.8; if (Math.random() < 0.4) a.dir = -a.dir; }
        else if (a.st === "hop" && a.tm <= 0) { a.st = "sit"; a.u = 0; a.tm = 1 + Math.random() * 3; }
    }
    // Rodadora: cruza el camino empujada por el viento, rebotando y girando.
    function drawTumble(ctx, a, P, t) {
        var x = Math.round(a.x), y = Math.round(a.y - Math.abs(Math.sin(a.dist * 0.12)) * 5) - (a.big ? 5 : 3), r = a.big ? 5 : 3;
        var c1 = L([176, 140, 90], P), c2 = L([140, 106, 66], P), rot = Math.floor(a.dist / 3);
        ctx.globalAlpha = 0.3;
        rect(ctx, x - r, Math.round(a.y), r * 2, 1, "#14121c");
        ctx.globalAlpha = 1;
        for (var i = 0; i < (a.big ? 16 : 9); i++) {
            var an = i * 2.4 + rot * 0.7, rr = (i % 3 + 1) / 3 * r;
            rect(ctx, x + Math.round(Math.cos(an) * rr), y + Math.round(Math.sin(an) * rr * 0.9), 1, 1, i % 2 ? c1 : c2);
        }
        rect(ctx, x - 1, y - 1, 2, 2, c2);
    }
    function thinkTumble(a, w, dt) {
        a.y += a.vy * dt;
        if (a.y > w.rd.y1 + 14) a.vy = 0;
    }

    function moonUp(w, hour) { return !!moonPos(w, hour) && w.rain < 0.2; }

    function spawnDesertWalker(w, hour, P) {
        var R = Math.random, W = w.W, rd = w.rd, night = P.night > 0.6, r = R();
        // Zona: llano (k < 1), orilla del camino o primer plano.
        var zone = R(), y, k;
        if (zone < 0.45) { y = rd.y0 - 1 - ri(R, 0, Math.max(2, Math.round((rd.y0 - w.yH) * 0.4))); k = 0.6 + 0.35 * (y - w.yH) / (rd.y0 - w.yH); }
        else if (zone < 0.7) { y = rd.y0 + 1; k = 1; }
        else { y = ri(R, rd.y1 + 6, w.H - 2); k = 1.15 + 0.2 * (y - rd.y1) / Math.max(1, w.H - rd.y1); }
        var a;
        if (r < (night ? 0.15 : 0.4)) {
            a = { kind: "roadrunner", st: "run", dir: 1, u: 55 + R() * 20, tm: 1 + R() * 2, hw: 6, hh: 9, think: thinkRoadrunner };
        } else if (r < (night ? 0.75 : 0.65)) {
            a = { kind: "coyote", st: "trot", dir: R() < 0.5 ? 1 : -1, u: 12, tm: 2 + R() * 3, hw: 8, hh: 9, think: thinkCoyote };
        } else {
            a = { kind: "rabbit", st: "sit", dir: R() < 0.5 ? 1 : -1, u: 0, tm: 1 + R() * 2, hw: 4, hh: 7, big: R() < 0.6, think: thinkRabbit };
        }
        a.x = (a.dir * a.u - w.v) * k > 0 ? -16 : W + 16;
        a.y = y; a.k = k; a.dist = R() * 10;
        w.walk.push(a);
        // Los coyotes a veces van con su cachorro.
        if (a.kind === "coyote" && R() < 0.5) {
            var pup = { kind: "coyote", pup: true, st: "trot", dir: a.dir, u: a.u, tm: 99, hw: 5, hh: 6, x: a.x + (a.x < 0 ? -14 : 14), y: y + (k < 1 ? 0 : 1), k: k, dist: 3 };
            pup.think = function (p, w2) { p.st = a.st === "howl" ? "sit" : a.st; p.u = a.u; p.dir = a.dir; if (p.st !== "trot" && p.st !== "run") p.u = 0; };
            w.walk.push(pup);
        }
    }

    // ---------- gasolinera, motel y autoestopista ----------

    function makeGas(w, R) {
        var e = { kind: "gas", x: w.W + 30, w: 118, k: 0.93, y: w.rd.y0 - 1, ppl: [], col: pick(R, [[210, 50, 50], [40, 120, 70], [40, 90, 170], [240, 170, 40]]),
            car: { kind: pick(R, ["sedan", "pickup", "van"]), dir: 1, col: pick(R, CARCOLS), ph: 0, horn: 0, blink: 0 } };
        // Uno carga gasolina, el despachador va y viene, alguien sale de la tienda con su bolsa.
        var a = walkerPerson(w, 0, e.y, e.k, 1, 0); a.lx = 52; a.st = "stand"; a.pump = true;
        var b = walkerPerson(w, 0, e.y, e.k, -1, 6); b.lx = 76; b.a = 70; b.b = 100; b.top = [200, 50, 50]; b.p.top = e.col; b.p.hat = true;
        var c = walkerPerson(w, 0, e.y, e.k, -1, 7); c.lx = 104; c.a = 40; c.b = 112; c.p.bag = true;
        e.ppl = [a, b, c];
        e.dog = { kind: "dog", lx: 92, st: "lie", tm: 3 };
        return e;
    }
    function stepGas(e, w, dt) {
        for (var i = 0; i < e.ppl.length; i++) {
            var a = e.ppl[i];
            if (a.p.wave > 0) a.p.wave -= dt;
            if (a.st === "stand") continue;
            a.lx += a.dir * a.u * dt; a.dist += a.u * dt;
            if (a.lx > a.b) { a.lx = a.b; a.dir = -1; }
            if (a.lx < a.a) { a.lx = a.a; a.dir = 1; }
        }
        if (!e.dog) return;
        e.dog.tm -= dt;
        if (e.dog.tm <= 0) { e.dog.st = e.dog.st === "lie" ? "sit" : "lie"; e.dog.tm = 3 + Math.random() * 5; }
    }
    function drawGas(ctx, w, e, P, t) {
        var x = Math.round(e.x), y = e.y, night = P.night > 0.4, i;
        var wall = L([236, 228, 212], P), wallD = L([200, 190, 176], P), brand = lit(e.col, P), roof = L([90, 86, 92], P);
        // Tienda.
        rect(ctx, x + 66, y - 20, 50, 20, wall); rect(ctx, x + 66, y - 22, 50, 3, css(brand)); rect(ctx, x + 66, y - 19, 50, 1, wallD);
        for (i = 0; i < 3; i++) {
            var lit2 = night && hash2(i, 31) < 0.9;
            rect(ctx, x + 70 + i * 12, y - 15, 9, 7, lit2 ? "#ffe6a0" : L([110, 150, 180], P));
            rect(ctx, x + 70 + i * 12, y - 15, 9, 1, L([90, 90, 96], P));
        }
        rect(ctx, x + 107, y - 15, 6, 15, L([90, 120, 150], P)); rect(ctx, x + 109, y - 8, 1, 1, L([220, 220, 220], P));
        rect(ctx, x + 98, y - 6, 6, 6, L([210, 230, 240], P)); rect(ctx, x + 98, y - 6, 6, 1, L([120, 150, 170], P));    // hielera
        // Techo de las bombas.
        rect(ctx, x + 22, y - 30, 56, 4, css(mix(brand, [255, 255, 255], 0.15))); rect(ctx, x + 22, y - 27, 56, 1, css(mul(brand, 0.7)));
        rect(ctx, x + 22, y - 31, 56, 1, wall);
        rect(ctx, x + 28, y - 26, 2, 26, roof); rect(ctx, x + 70, y - 26, 2, 26, roof);
        if (night) {
            ctx.globalAlpha = 0.18;
            for (i = 0; i < 4; i++) rect(ctx, x + 26 - i * 3, y - 26 + i * 6, 52 + i * 6, 6, "#fff2c4");
            ctx.globalAlpha = 1;
            rect(ctx, x + 24, y - 26, 52, 1, "#fff6dc");
        }
        // Bombas.
        for (i = 0; i < 2; i++) {
            var bx = x + 38 + i * 22;
            rect(ctx, bx, y - 10, 5, 10, L([230, 230, 226], P)); rect(ctx, bx, y - 10, 5, 2, css(brand));
            rect(ctx, bx + 1, y - 7, 3, 2, night ? "#9fe8b0" : L([60, 70, 70], P));
            rect(ctx, bx + 5, y - 7, 1, 4, L([40, 40, 44], P));
        }
        // Anuncio alto con un logo (gota) y franjas.
        var sx = x + 8;
        rect(ctx, sx, y - 44, 2, 44, roof);
        rect(ctx, sx - 7, y - 54, 16, 14, wall); rect(ctx, sx - 6, y - 53, 14, 7, css(brand));
        disc(ctx, sx + 1, y - 50, 2, L([255, 255, 255], P)); rect(ctx, sx + 1, y - 53, 1, 1, L([255, 255, 255], P));
        rect(ctx, sx - 5, y - 44, 12, 1, L([60, 60, 66], P)); rect(ctx, sx - 5, y - 42, 9, 1, L([60, 60, 66], P));
        if (night) { ctx.globalAlpha = 0.3; rect(ctx, sx - 8, y - 55, 18, 16, "#fff0c0"); ctx.globalAlpha = 1; }
        // Auto cargando gasolina.
        e.car.x = x + 52 - 2; e.car.y = y;
        drawVeh(ctx, w, e.car, P, t);
        // Perro echado o sentado junto a la tienda (mueve la cola).
        var dx = x + e.dog.lx, dc = L([150, 110, 70], P), wagd = Math.floor(t * 6) % 2;
        if (e.dog.st === "lie") { rect(ctx, dx, y - 3, 7, 3, dc); rect(ctx, dx + 6, y - 5, 3, 3, dc); rect(ctx, dx + 8, y - 4, 1, 1, L([30, 24, 24], P)); rect(ctx, dx - 1, y - 2 - wagd, 1, 1, dc); }
        else { rect(ctx, dx + 2, y - 6, 4, 6, dc); rect(ctx, dx + 4, y - 9, 3, 3, dc); rect(ctx, dx + 6, y - 8, 1, 1, L([30, 24, 24], P)); rect(ctx, dx + 1, y - 1 - wagd, 1, 1, dc); }
        for (i = 0; i < e.ppl.length; i++) {
            var a = e.ppl[i];
            a.p.x = x + a.lx; a.p.y = y; a.p.dir = a.dir; a.p.dist = a.dist;
            drawPerson(ctx, a.p, P);
            if (a.pump) rect(ctx, x + a.lx + 3, y - 7, 3, 1, L([40, 40, 44], P));
        }
    }

    function makeMotel(w, R) {
        var e = { kind: "motel", x: w.W + 30, w: 120, k: 0.93, y: w.rd.y0 - 1, ppl: [], wall: pick(R, [[236, 200, 160], [180, 214, 206], [236, 214, 150]]), id: ri(R, 0, 999),
            car: { kind: pick(R, ["sedan", "rv", "pickup"]), dir: -1, col: pick(R, CARCOLS), col2: [238, 234, 222], ph: 0, horn: 0, blink: 0 } };
        var a = walkerPerson(w, 0, e.y, e.k, 1, 6); a.lx = 40; a.a = 30; a.b = 96; a.p.bag = true;
        e.ppl = [a];
        return e;
    }
    function drawMotel(ctx, w, e, P, t) {
        var x = Math.round(e.x), y = e.y, night = P.night > 0.4, i, occ = night ? 0.6 : 0.1;
        var wall = L(e.wall, P), roof = L([150, 80, 60], P), door = L([120, 70, 60], P);
        rect(ctx, x + 24, y - 18, 92, 18, wall); rect(ctx, x + 22, y - 21, 96, 3, roof); rect(ctx, x + 24, y - 18, 92, 1, L([90, 60, 50], P));
        for (i = 0; i < 7; i++) {
            var dx = x + 28 + i * 12, on = night && hash2(e.id + i, 5) < occ;
            rect(ctx, dx, y - 11, 4, 11, door);
            rect(ctx, dx + 5, y - 12, 5, 5, on ? "#ffd98a" : L([100, 130, 150], P));
            rect(ctx, dx + 1, y - 13, 2, 1, night ? "#ffe9b0" : L([160, 160, 160], P));
        }
        // Letrero de neón con flecha: los focos corren (fijos si no hay destellos).
        var sx = x + 10;
        rect(ctx, sx, y - 40, 2, 40, L([90, 86, 92], P));
        var panel = L([40, 90, 120], P), neon = night ? "#ff5fa2" : L([220, 80, 120], P), neon2 = night ? "#5ff2ff" : L([80, 180, 200], P);
        rect(ctx, sx - 8, y - 52, 20, 11, panel);
        rect(ctx, sx - 6, y - 50, 16, 1, neon2); rect(ctx, sx - 6, y - 47, 12, 1, neon2); rect(ctx, sx - 6, y - 44, 14, 1, neon2);
        var ax = sx + 13;
        for (i = 0; i < 6; i++) rect(ctx, ax + i, y - 47 - Math.max(0, 3 - Math.abs(i - 2)), 1, 1 + Math.max(0, 3 - Math.abs(i - 2)) * 2, neon);
        if (night) {
            ctx.globalAlpha = 0.22;
            rect(ctx, sx - 10, y - 54, 32, 15, "#ff7ab8");
            ctx.globalAlpha = 1;
            var chase = OPT.noFlash ? -1 : Math.floor(t * 6) % 4;
            for (i = 0; i < 10; i++) rect(ctx, sx - 8 + i * 2, y - 53, 1, 1, i % 4 === chase ? "#fff8c0" : "#ffcf60");
        }
        e.car.x = x + 62; e.car.y = y;
        drawVeh(ctx, w, e.car, P, t);
        for (i = 0; i < e.ppl.length; i++) {
            var a = e.ppl[i];
            a.p.x = x + a.lx; a.p.y = y; a.p.dir = a.dir; a.p.dist = a.dist;
            drawPerson(ctx, a.p, P);
        }
    }

    function spawnEvent(w, R, kind) {
        var e = kind === "gas" ? makeGas(w, R) : makeMotel(w, R);
        e.step = stepGas;
        w.events.push(e);
    }

    function stepDesierto(w, dt, hour, P) {
        if (dt > 0.5) dt = 0.5;
        stepSide(w, dt, hour, P);
        var T = w.tm, R = Math.random;
        stepTrain(w, dt, hour, P);
        stepVultures(w, dt, hour, P);
        T.walk -= dt;
        if (T.walk <= 0) {
            T.walk = 4 + R() * 8;
            if (w.walk.length < Math.max(3, Math.round(w.W / 120))) spawnDesertWalker(w, hour, P);
        }
        T.ev -= dt;
        if (T.ev <= 0 && !w.events.length) {
            T.ev = 70 + R() * 80;
            spawnEvent(w, R, R() < (P.night > 0.5 ? 0.4 : 0.65) ? "gas" : "motel");
        }
        // Rodadoras con viento, de día.
        T.extra -= dt;
        if (T.extra <= 0) {
            T.extra = 25 + R() * 45;
            if (P.rain < 0.2 && P.amb > 0.4) {
                var big = R() < 0.5;
                w.walk.push({ kind: "tumble", x: w.W + 10, y: w.rd.y0 - 2, k: 1, dir: -1, u: 16 + R() * 14, vy: 3 + R() * 3, st: "roll", tm: 99, dist: 0,
                    big: big, hw: big ? 6 : 4, hh: big ? 10 : 7, think: thinkTumble });
            }
        }
        // Autoestopista con mochila en el acotamiento lejano (de día).
        T.hitch -= dt;
        if (T.hitch <= 0) {
            T.hitch = 50 + R() * 70;
            if (P.night < 0.5 && P.rain < 0.4) {
                var h = walkerPerson(w, w.W + 12, w.rd.y0 + 2, 1, -1, 0);
                h.st = "stand"; h.thumb = true; h.sign = R() < 0.6; h.p.pack = pick(R, [[208, 96, 58], [58, 106, 154], [90, 138, 74]]); h.p.hat = R() < 0.4;
                w.walk.push(h);
            }
        }
    }

    function lifeDesierto(ctx, w, P, t) {
        var i, rd = w.rd;
        drawVultures(ctx, w, P, t);
        drawTrain(ctx, w, P, t);
        // Llano: de lo lejano a lo cercano.
        for (i = 0; i < w.bands.length; i++) drawBand(ctx, w, w.bands[i], P);
        var far = w.walk.filter(function (a) { return a.k < 0.99 && a.y < rd.y0; }).sort(function (a, b) { return a.y - b.y; });
        for (i = 0; i < far.length; i++) drawCritter(ctx, far[i], P, t);
        for (i = 0; i < w.events.length; i++) {
            var e = w.events[i];
            if (e.kind === "gas") drawGas(ctx, w, e, P, t); else drawMotel(ctx, w, e, P, t);
        }
        drawBand(ctx, w, w.side, P);
        drawBand(ctx, w, w.poles, P);
        var shoulder = w.walk.filter(function (a) { return a.k >= 0.99 && a.y <= rd.y0 + 3; });
        for (i = 0; i < shoulder.length; i++) drawCritter(ctx, shoulder[i], P, t);
        drawBand(ctx, w, w.road, P);
        var onRoad = w.walk.filter(function (a) { return a.kind === "tumble" && a.y > rd.y0 + 3 && a.y <= rd.y1; });
        for (i = 0; i < onRoad.length; i++) drawCritter(ctx, onRoad[i], P, t);
        drawTraffic(ctx, w, P, t);
        // Cerca y primer plano.
        drawBand(ctx, w, w.fenceB, P);
        drawBand(ctx, w, w.fore[0], P);
        drawBand(ctx, w, w.fore[1], P);
        var near = w.walk.filter(function (a) { return a.y > rd.y1; });
        for (i = 0; i < near.length; i++) drawCritter(ctx, near[i], P, t);
        drawBand(ctx, w, w.fore[2], P);
    }

    // Plantas grandes del primer plano.
    function drawFore(ctx, o, x, P, cache) {
        var y = o.y, i;
        if (o.t === "nopal") {
            var g = L([92, 150, 84], P), gd = L([62, 112, 64], P), fr = L([200, 60, 90], P);
            var pads = [[0, 0, 5, 6], [-4, -5, 4, 5], [3, -6, 4, 5], [-1, -10, 4, 5]];
            for (i = 0; i < Math.min(pads.length, 2 + Math.round(o.v * 2)); i++) {
                var p = pads[i];
                ell(ctx, x + p[0] + 2, y - 3 + p[1], p[2] / 2 + 0.5, p[3] / 2, g);
                rect(ctx, x + p[0] + 3, y - 4 + p[1], 1, 2, gd);
                if (o.v > 0.5) rect(ctx, x + p[0] + 1, y - 6 + p[1], 1, 1, fr);
            }
            return;
        }
        if (o.t === "agave") {
            var ag = L([110, 150, 130], P), agd = L([80, 118, 104], P);
            for (i = -4; i <= 4; i++) pixLine(ctx, x, y, x + i * 2, y - o.h + Math.abs(i) * 1.5, i % 2 ? ag : agd);
            return;
        }
        if (o.t === "rock") {
            var rk = lit([168, 116, 88], P), rw = 8 + Math.round(o.v * 10), rh = 4 + Math.round(o.v * 5);
            rect(ctx, x, y - rh, rw, rh, css(rk)); rect(ctx, x + 1, y - rh - 1, rw - 3, 1, css(rk));
            rect(ctx, x + 1, y - rh, Math.round(rw * 0.5), 2, css(mix(rk, [255, 226, 190], 0.25)));
            rect(ctx, x + rw - 3, y - rh + 1, 3, rh - 1, css(mul(rk, 0.82)));
            return;
        }
        var cols = cache.fore || (cache.fore = scatCols(P, {}));
        var b = o.r || bakeScat({ t: o.t, s: 4, v: o.v }).r;
        o.r = b;
        for (i = 0; i < b.length; i++) { ctx.fillStyle = cols[b[i][4]]; ctx.fillRect(x + b[i][0], y + b[i][1], b[i][2], b[i][3]); }
        if (o.t === "brush") for (i = 0; i < b.length; i++) { ctx.fillStyle = cols[b[i][4]]; ctx.fillRect(x + 2 + b[i][0], y - 3 + b[i][1], b[i][2], b[i][3]); }
    }

    function pokeDesierto(w, x, y) {
        var r = pokeTraffic(w, x, y) || pokeWalkers(w, x, y);
        if (r) return r;
        for (var i = 0; i < w.events.length; i++) {
            var e = w.events[i];
            for (var j = 0; j < e.ppl.length; j++) {
                var a = e.ppl[j], px = e.x + a.lx;
                if (Math.abs(x - px) < 4 && y > e.y - 14 && y < e.y + 2) { a.p.wave = 2; return "person"; }
            }
        }
        return null;
    }

    SCENES.desierto = { create: createDesierto, draw: drawDesierto, front: function () {}, ambient: ambientDesierto, step: stepDesierto,
        life: lifeDesierto, tint: tintDesierto, poke: pokeDesierto };


    // ======================================================================================
    // ---------- escena 2: carretera costera ----------
    // ======================================================================================

    var CO_UMB = [[[232, 80, 74], [244, 240, 232]], [[58, 122, 208], [244, 240, 232]], [[242, 193, 78], [232, 80, 74]], [[79, 179, 160], [244, 240, 232]],
        [[232, 122, 176], [246, 230, 160]], [[122, 95, 192], [242, 193, 78]]];
    var CO_TOWEL = [[232, 80, 74], [58, 122, 208], [242, 193, 78], [79, 179, 160], [232, 122, 176], [244, 240, 232]];

    function createCostera(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = baseWorld(W, H, opts, "costera");
        w.noBoats = true; w.noSnow = true; w.crowd = 0.01;
        w.yH = Math.round(H * 0.5);
        w.base = w.yW = w.axis = w.yH;
        w.yShore = Math.round(H * 0.615);
        w.wBot = w.yShore;                       // el motor dibuja olas y brillo entre yW y wBot
        w.yBeach = Math.round(H * 0.672);
        w.rd = svRoad(Math.round(H * 0.715));
        w.yP = H - 1; w.ground = w.rd.y1;
        w.hero = Math.round(W * 0.5);
        w.heroKind = "woody"; w.heroCol = pick(R, [[60, 150, 160], [200, 70, 56], [236, 200, 90]]);
        w.kindsOn = ["sedan", "sedan", "van", "pickup", "bus", "moto", "coupe", "rv", "sedan", "van"];
        w.kindsSlow = ["bike", "bike", "bus", "rv", "pickup"];
        w.kindsPass = ["moto", "coupe", "sedan", "van"];
        w.roadCols = { far: [184, 182, 176], near: [128, 150, 96], edge: [100, 124, 76] };
        var rd = w.rd;

        // Cabo con faro y pueblito en un lado; islotes del otro.
        var side = R() < 0.5 ? -1 : 1, capeW = Math.round(W * (0.24 + R() * 0.1)), capeH = Math.round(H * (0.1 + R() * 0.04));
        w.cape = { side: side, w: capeW, h: capeH, top: [] };
        for (x = 0; x < W; x++) {
            var e = side < 0 ? x : W - 1 - x, u = e / capeW, h = 0;
            if (u < 1) {
                h = capeH * (1 - Math.pow(u, 1.7)) + (hash2(x, 41) - 0.5) * 2 + Math.sin(x * 0.13) * 1.5;
                if (u > 0.82) h *= Math.max(0.15, (1 - u) / 0.18);
            }
            w.cape.top.push(h > 0.5 ? Math.round(w.yH - h) : w.yH);
        }
        var le = Math.round(capeW * 0.72), lx = side < 0 ? le : W - 1 - le;
        w.lh = { x: lx, y: w.cape.top[clamp(lx, 0, W - 1)] + 1, h: Math.max(18, Math.round(H * 0.08)) };
        w.capeTown = [];
        for (var e2 = Math.round(capeW * 0.12); e2 < capeW * 0.55; e2 += ri(R, 5, 9)) {
            var hx = side < 0 ? e2 : W - 1 - e2;
            w.capeTown.push({ x: hx, w: ri(R, 4, 6), h: ri(R, 3, 5), roof: R() < 0.7, id: ri(R, 1, 9999), y: w.cape.top[clamp(hx, 0, W - 1)] + ri(R, 2, 5) });
        }
        w.isles = [];
        var nIsles = ri(R, 1, 3);
        for (i = 0; i < nIsles; i++) {
            var iw = ri(R, 12, 38), ix = side < 0 ? ri(R, Math.round(W * 0.5), W - 20) : ri(R, 20, Math.round(W * 0.5));
            w.isles.push({ x: ix, w: iw, h: ri(R, 4, Math.max(5, Math.round(iw / 3))), seed: ri(R, 0, 999) });
        }

        // Rocas mar adentro con lobos marinos (ambiente, muy lentas).
        w.rockPer = Math.max(500, Math.round(W * 2.4));
        w.rocks = [];
        for (x = ri(R, 20, 80); x < w.rockPer - 30; x += ri(R, 90, 220))
            w.rocks.push({ x: x, w: ri(R, 6, 16), h: ri(R, 4, 11), y: ri(R, w.yH + 6, Math.round(w.yH + (w.yShore - w.yH) * 0.55)), lions: ri(R, 0, 3), id: ri(R, 1, 999) });

        // Playa: sombrillas, toallas, palapas, torre del salvavidas, castillos de arena.
        var beach = [], bper = Math.round(W * 2.2 + 260);
        var lifeguard = ri(R, 40, bper - 60);
        for (x = ri(R, 0, 20); x < bper - 10; x += ri(R, 14, 40)) {
            if (Math.abs(x - lifeguard) < 26) continue;
            var r = R();
            beach.push({ x: x, y: ri(R, w.yShore + 5, w.yBeach - 1), t: r < 0.45 ? "umb" : (r < 0.62 ? "towel" : (r < 0.72 ? "palapa" : (r < 0.8 ? "castle" : (r < 0.88 ? "board" : (r < 0.94 ? "kayak" : "ball"))))),
                c: pick(R, CO_UMB), tc: pick(R, CO_TOWEL), v: R() });
        }
        beach.push({ x: lifeguard, y: w.yBeach - 1, t: "guard", v: 0 });
        beach.sort(function (a, b) { return a.y - b.y; });
        w.beachB = band(0.55, bper, w.yShore - 30, w.yBeach - w.yShore + 32, function (ctx, P) {
            for (var j = 0; j < beach.length; j++) drawBeachProp(ctx, w, beach[j], P);
        });

        // Malecón: barandal, palmeras, faroles, bancas y macetas.
        var prom = [], pper = Math.round(W * 2.6 + 300), tallest = Math.round(H * 0.12) + 4;
        for (x = ri(R, 0, 30); x < pper - 20; x += ri(R, 26, 58)) {
            var r4 = R(), it = { x: x, t: r4 < 0.5 ? "palm" : (r4 < 0.75 ? "lamp" : (r4 < 0.88 ? "bench" : "pot")), v: R(), seed: ri(R, 0, 999) };
            if (it.t === "palm") {
                it.h = ri(R, Math.round(H * 0.15), Math.round(H * 0.24)); it.lean = R() < 0.5 ? -1 : 1; it.bend = ri(R, 2, 7); it.fr = [];
                var nf = ri(R, 6, 8);
                for (i = 0; i < nf; i++) it.fr.push({ a: -Math.PI / 2 + (i / (nf - 1) - 0.5) * 3.4 + (R() - 0.5) * 0.3, len: ri(R, 8, 13), droop: 0.4 + R() * 0.6 });
                tallest = Math.max(tallest, it.h + 16);
            }
            prom.push(it);
        }
        var promY = rd.y0 - 2;
        w.promY = promY;
        w.promB = band(0.96, pper, promY - tallest - 6, tallest + 9, function (ctx, P) {
            paintPromenade(ctx, w, prom, pper, P, promY);
        });

        // Camino.
        var tar = [], rper = 54 * Math.ceil((W + 260) / 54);
        for (i = 0; i < rper / 6; i++) tar.push({ x: ri(R, 0, rper - 1), y: ri(R, rd.y0 + 3, rd.yN - 1), len: ri(R, 1, 4), v: R() });
        w.road = band(1, rper, rd.y0, rd.y1 - rd.y0 + 1, function (ctx, P) { paintRoad(ctx, w, P, tar, rper); });

        // Ladera del primer plano: pasto con flores, buganvilias, agaves y piedras.
        var fa = [], fb = [], aper = Math.round(W * 2 + 200), bper2 = Math.round(W * 2.5 + 300);
        for (x = 0; x < aper; x += ri(R, 3, 10)) fa.push({ x: x, y: rd.y1 + ri(R, 2, Math.max(8, Math.round((H - rd.y1) * 0.5))), t: pick(R, ["grass", "grass", "flower", "peb", "grass"]), v: R(), c: pick(R, [[240, 220, 80], [240, 240, 236], [230, 90, 110], [170, 120, 220]]) });
        for (x = 0; x < bper2; x += ri(R, 12, 36)) fb.push({ x: x, y: ri(R, rd.y1 + 14, H + 4), t: pick(R, ["bougain", "bougain", "agave", "rock", "grassC", "bougain"]), v: R(), h: ri(R, 8, 16), seed: ri(R, 0, 999) });
        w.fore = [band(1.15, aper, rd.y1 - 6, H - rd.y1 + 8, function (ctx, P) { for (var j = 0; j < fa.length; j++) drawCoastSmall(ctx, fa[j], P); }),
            band(1.4, bper2, rd.y1 - 4, H - rd.y1 + 8, function (ctx, P) { for (var j = 0; j < fb.length; j++) drawCoastBig(ctx, fb[j], P); })];

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.yH, w.cape.top[x]));
        for (i = 0; i < w.isles.length; i++) {
            var is = w.isles[i];
            for (x = is.x - Math.round(is.w / 2); x <= is.x + Math.round(is.w / 2); x++) if (x >= 0 && x < W) w.sky[x] = Math.min(w.sky[x], w.yH + isleTop(is, x));
        }
        skyMin(w, w.lh.x - 2, w.lh.x + 3, w.lh.y - w.lh.h - 5);

        genSky(w, R);
        initLife(w, R);
        w.rainChance = 0.14;
        initSide(w, R);
        w.sea = [];           // veleros, lanchas y el ferry
        w.dolph = null;
        w.peli = null;
        w.timers.gull = 3;
        w.tm.boat = 3; w.tm.dolph = 20; w.tm.peli = 8; w.tm.surf = 1; w.tm.beach = 1; w.tm.prom = 1; w.tm.ev = 40;
        // Un velero ya en el mar.
        w.sea.push({ kind: "sail", x: Math.round(W * (0.25 + R() * 0.5)), y: Math.round(w.yH + 8 + R() * 6), dir: R() < 0.5 ? 1 : -1, u: 6, k: 0.1 });
        return w;
    }

    // Altura del islote en la columna x (negativa: arriba del horizonte).
    function isleTop(is, x) {
        var u = (x - is.x) / (is.w / 2);
        if (Math.abs(u) > 1) return 1e9;
        return Math.round(-is.h * Math.sqrt(1 - u * u) + (hash2(x, is.seed) - 0.5) * 1.5);
    }

    function tintCostera(P) {
        // Aire de mar: horizonte un poco más azul y limpio de día.
        if (P.night < 0.5) P.hor = mix(P.hor, [214, 236, 244], 0.18 * (1 - P.rain));
    }

    function drawCostera(ctx, w, P, t) {
        var W = w.W, H = w.H, yH = w.yH, rd = w.rd, x, y, i;
        ctx.clearRect(0, 0, W, H);
        var hz = 0.2 + 0.5 * P.fog;
        // Mar: más claro en el horizonte, turquesa cerca de la orilla, con tramado entre franjas.
        var sea0 = mix(P.water, P.hor, 0.45), sea1 = P.water, sea2 = mix(P.water, lit([60, 186, 190], P), 0.4 * P.amb);
        var prev = null;
        for (y = yH; y < w.yShore; y++) {
            var f = (y - yH) / (w.yShore - yH), c = f < 0.18 ? mix(sea0, sea1, f / 0.18) : (f < 0.6 ? sea1 : mix(sea1, sea2, (f - 0.6) / 0.4));
            var cc = css(c);
            rect(ctx, 0, y, W, 1, cc);
            if (prev && y % 3 === 0) { ctx.fillStyle = prev; for (x = y % 2; x < W; x += 2) ctx.fillRect(x, y, 1, 1); }
            prev = cc;
        }
        // Islotes y cabo con su pueblito y faro.
        for (i = 0; i < w.isles.length; i++) {
            var is = w.isles[i], rock = mix(rangeish([120, 108, 104], P), P.haze, hz), green = mix(rangeish([88, 120, 80], P), P.haze, hz);
            for (x = is.x - Math.round(is.w / 2); x <= is.x + Math.round(is.w / 2); x++) {
                var tp = isleTop(is, x);
                if (tp >= 0 || x < 0 || x >= W) continue;
                rect(ctx, x, yH + tp, 1, -tp, css(rock));
                rect(ctx, x, yH + tp, 1, Math.min(2, -tp), css(green));
            }
            rect(ctx, is.x - Math.round(is.w / 2), yH, is.w, 1, css(mix(rock, [255, 255, 255], 0.35)));
        }
        var C = w.cape, sun = sunPos(w, P.hour), lightSide = sun ? (sun.x < W / 2 ? -1 : 1) : 0;
        var rockC = mix(rangeish([150, 120, 100], P), P.haze, hz * 0.6), vegC = mix(rangeish([84, 124, 72], P), P.haze, hz * 0.6);
        for (x = 0; x < W; x++) {
            var top = C.top[x];
            if (top >= yH) continue;
            var e = C.side < 0 ? x : W - 1 - x, tip = e > C.w * 0.8, slope = C.top[clamp(x + 1, 0, W - 1)] - top;
            var lightF = slope * C.side * -lightSide > 0 ? 0.1 : -0.06;
            var veg = tip ? 1 : Math.max(2, Math.round((yH - top) * 0.45));
            rect(ctx, x, top, 1, yH - top, css(mix(tip ? mix(rockC, [255, 236, 210], 0.12) : rockC, [255, 240, 220], lightF)));
            rect(ctx, x, top, 1, Math.min(veg, yH - top), css(mix(vegC, [255, 255, 220], lightF)));
            if (hash2(x, 9) < 0.3) rect(ctx, x, top + veg + Math.floor(hash2(x, 10) * 4), 1, 1, css(mul(rockC, 0.85)));
            if (tip && hash2(x, 11) < 0.4) rect(ctx, x, top + 2 + Math.floor(hash2(x, 12) * (yH - top - 2)), 1, 2, css(mul(rockC, 0.8)));
        }
        rect(ctx, C.side < 0 ? 0 : W - C.w, yH, C.w, 1, css(mix(rockC, [255, 255, 255], 0.4)));
        for (i = 0; i < w.capeTown.length; i++) {
            var hb = w.capeTown[i];
            rect(ctx, hb.x, hb.y - hb.h, hb.w, hb.h, css(mix(rangeish([236, 232, 222], P), P.haze, hz * 0.5)));
            if (hb.roof) rect(ctx, hb.x - 1, hb.y - hb.h - 1, hb.w + 2, 1, css(mix(rangeish([190, 84, 60], P), P.haze, hz * 0.5)));
        }
        // Faro rojo y blanco.
        var lh = w.lh, wh = L([240, 238, 230], P), rd2 = L([200, 60, 54], P);
        for (y = 0; y < lh.h; y++) {
            var hw = y < lh.h * 0.3 ? 1 : 2;
            rect(ctx, lh.x - hw + 1, lh.y - y, hw * 2, 1, Math.floor(y / 4) % 2 ? rd2 : wh);
        }
        rect(ctx, lh.x - 2, lh.y - lh.h - 1, 6, 1, L([60, 60, 66], P));
        rect(ctx, lh.x - 1, lh.y - lh.h - 4, 4, 3, P.night > 0.4 ? "#fff2b0" : L([150, 190, 210], P));
        rect(ctx, lh.x - 1, lh.y - lh.h - 5, 4, 1, rd2);
        // Orilla y arena.
        rect(ctx, 0, w.yShore, W, 1, css(mix(sea2, [250, 250, 250], 0.55)));
        rect(ctx, 0, w.yShore + 1, W, 2, L([196, 170, 130], P));
        for (y = w.yShore + 3; y < w.yBeach; y++) rect(ctx, 0, y, W, 1, L(mix([238, 214, 168], [228, 200, 150], (y - w.yShore) / (w.yBeach - w.yShore)), P));
        // Barandal y banqueta del malecón.
        rect(ctx, 0, w.yBeach, W, 1, L([150, 140, 130], P));
        for (y = w.yBeach + 1; y < rd.y0; y++) rect(ctx, 0, y, W, 1, L(y === w.yBeach + 1 ? [216, 206, 190] : [196, 186, 170], P));
        rect(ctx, 0, w.yBeach - 6, W, 1, L([236, 236, 236], P));
        rect(ctx, 0, w.yBeach - 3, W, 1, L([210, 214, 220], P));
        drawRoadSide(ctx, w, P);
        // Ladera con pasto.
        for (y = rd.y1; y < H; y++) {
            var g = (y - rd.y1) / Math.max(1, H - rd.y1);
            rect(ctx, 0, y, W, 1, L(mix([132, 156, 92], [92, 122, 68], g), P));
        }
    }

    // Rocas con espuma y lobos marinos, a 4 fps; luces del pueblito del cabo.
    function ambientCostera(ctx, w, P, t) {
        var W = w.W, off = Math.round(w.odo * 0.05), per = w.rockPer, i, k;
        var rock = lit([96, 88, 90], P), rockL = mix(rock, [255, 240, 220], 0.2), foam = L([240, 246, 250], P), lion = L([70, 56, 50], P);
        for (i = 0; i < w.rocks.length; i++) {
            var r = w.rocks[i], x = pmod(r.x - off, per) - 20;
            if (x > W + 20) continue;
            x = Math.round(x);
            for (k = 0; k < r.w; k++) {
                var hh = Math.round(r.h * Math.sqrt(Math.max(0, 1 - Math.pow((k - r.w / 2) / (r.w / 2 + 0.5), 2))) + hash2(r.id, k) * 1.5);
                rect(ctx, x + k, r.y - hh, 1, hh, css(k < r.w / 2 ? rockL : rock));
            }
            var fw = Math.floor(t * 2 + r.id) % 3;
            ctx.globalAlpha = 0.8;
            rect(ctx, x - 1 - fw, r.y, r.w + 2 + fw * 2, 1, foam);
            if (fw === 2) { rect(ctx, x - 2, r.y - 2, 1, 2, foam); rect(ctx, x + r.w + 1, r.y - 3, 1, 3, foam); }
            ctx.globalAlpha = 1;
            for (k = 0; k < r.lions; k++) {
                var lx = x + 1 + Math.round((k + 0.5) * (r.w - 2) / r.lions), top = r.y - Math.round(r.h * 0.8);
                var up = hash2(r.id + k, Math.floor(t * 0.7)) < 0.4;
                rect(ctx, lx - 1, top - 1, 3, 1, lion);
                rect(ctx, lx + (k % 2 ? 1 : -1), top - (up ? 3 : 2), 1, up ? 2 : 1, lion);
            }
        }
        // Bruma marina: bancos que se arrastran despacio sobre el mar y la playa.
        if (P.fog > 0.05) drawFogBanks(ctx, w, P, t, w.yH - Math.round(w.H * 0.1), w.yBeach + 4, 0.5);
        if (P.night > 0.4) {
            for (i = 0; i < w.capeTown.length; i++) {
                var hb = w.capeTown[i];
                if (hash2(hb.id, Math.floor(t / 50)) < 0.75) rect(ctx, hb.x + 1, hb.y - 2, 1, 1, hash2(hb.id, 4) < 0.7 ? "#ffd27a" : "#cfe4ff");
            }
        }
    }

    // Bancos de neblina en escalones (sin degradados continuos): filas de 3 pixeles con su alfa,
    // con huecos que se corren despacio. a es la opacidad máxima.
    function drawFogBanks(ctx, w, P, t, y0, y1, a) {
        var W = w.W, mid = (y0 + y1) / 2, half = (y1 - y0) / 2;
        ctx.fillStyle = css(mix(P.fogc, [255, 255, 255], 0.15));
        for (var y = y0; y < y1; y += 3) {
            var u = 1 - Math.abs(y - mid) / half, k = Math.round(u * 4) / 4;
            if (k <= 0) continue;
            var drift = t * (2 + hash2(y, 3) * 3), seg = 90 + Math.round(hash2(y, 5) * 120);
            for (var x = -seg + pmod(drift, seg * 2); x < W; x += seg * 2) {
                ctx.globalAlpha = P.fog * a * k;
                ctx.fillRect(Math.round(x), y, seg + Math.round(seg * 0.6), 3);
            }
            ctx.globalAlpha = P.fog * a * k * 0.5;
            ctx.fillRect(0, y, W, 3);
        }
        ctx.globalAlpha = 1;
    }

    // ---------- playa, malecón y ladera ----------

    function drawBeachProp(ctx, w, o, P) {
        var x = o.x, y = o.y, rain = P.rain > 0.35 || P.night > 0.6, i;
        if (o.t === "umb") {
            var c1 = L(o.c[0], P), c2 = L(o.c[1], P), pole = L([90, 80, 70], P);
            rect(ctx, x, y - 10, 1, 10, pole);
            if (rain) { rect(ctx, x - 1, y - 12, 3, 6, c1); rect(ctx, x, y - 13, 1, 1, c2); }
            else {
                for (i = 0; i < 4; i++) rect(ctx, x - 2 - i * 2, y - 13 + i, 5 + i * 4, 1, (i % 2) ? c2 : c1);
                for (i = -7; i <= 7; i += 4) rect(ctx, x + i, y - 9, 2, 1, c1);
                ctx.globalAlpha = 0.18; rect(ctx, x - 6, y, 13, 1, "#1a1622"); ctx.globalAlpha = 1;
            }
            if (o.v < 0.6) rect(ctx, x + 2, y - 1, 7, 2, L(o.tc, P));
            return;
        }
        if (o.t === "towel") { rect(ctx, x, y - 1, 8, 2, L(o.tc, P)); rect(ctx, x, y - 1, 8, 1, L(mix(o.tc, [255, 255, 255], 0.3), P)); if (o.v < 0.4) rect(ctx, x + 9, y - 2, 3, 2, L([60, 120, 200], P)); return; }
        if (o.t === "palapa") {
            var th = L([196, 160, 90], P), thd = L([156, 120, 64], P), post = L([120, 90, 60], P);
            rect(ctx, x - 6, y - 10, 1, 10, post); rect(ctx, x + 6, y - 10, 1, 10, post);
            for (i = 0; i < 5; i++) rect(ctx, x - 3 - i * 2, y - 16 + i, 7 + i * 4, 1, i % 2 ? thd : th);
            for (i = -8; i <= 8; i += 2) rect(ctx, x + i, y - 11, 1, 1 + (i % 4 === 0 ? 1 : 0), thd);
            return;
        }
        if (o.t === "castle") {
            var sd = L([214, 186, 130], P);
            rect(ctx, x, y - 3, 7, 3, sd); rect(ctx, x + 1, y - 5, 2, 2, sd); rect(ctx, x + 4, y - 6, 2, 3, sd); rect(ctx, x + 4, y - 7, 1, 1, L([220, 60, 60], P));
            return;
        }
        if (o.t === "board") { rect(ctx, x, y - 9, 2, 9, L(o.c[0], P)); rect(ctx, x, y - 10, 1, 1, L(o.c[0], P)); rect(ctx, x + 1, y - 7, 1, 5, L(o.c[1], P)); return; }
        if (o.t === "kayak") { rect(ctx, x, y - 2, 12, 2, L([240, 190, 50], P)); rect(ctx, x + 1, y - 3, 10, 1, L([250, 210, 90], P)); rect(ctx, x + 5, y - 3, 2, 1, L([40, 40, 46], P)); return; }
        if (o.t === "ball") { rect(ctx, x, y - 3, 3, 3, L([240, 240, 236], P)); rect(ctx, x, y - 2, 3, 1, L([230, 80, 70], P)); return; }
        if (o.t === "guard") {
            // Torre del salvavidas con su bandera.
            var wd = L([236, 226, 200], P), red = L([210, 64, 56], P), leg = L([150, 120, 90], P);
            rect(ctx, x - 6, y - 10, 1, 10, leg); rect(ctx, x + 6, y - 10, 1, 10, leg); rect(ctx, x - 5, y - 6, 11, 1, leg);
            rect(ctx, x - 7, y - 17, 15, 7, wd); rect(ctx, x - 7, y - 17, 15, 1, red); rect(ctx, x - 4, y - 15, 9, 3, L([90, 120, 150], P));
            rect(ctx, x - 8, y - 19, 17, 2, red);
            rect(ctx, x + 7, y - 27, 1, 8, leg); rect(ctx, x + 8, y - 27, 4, 3, P.rain > 0.5 ? red : L([240, 200, 60], P));
        }
    }

    function paintPromenade(ctx, w, prom, per, P, yr) {
        var i, x, yb = w.yBeach;
        // Postes del barandal y juntas de la banqueta.
        var post = L([236, 236, 236], P), joint = L([170, 160, 146], P);
        for (x = 0; x < per; x += 8) { rect(ctx, x, yb - 6, 1, 6, post); rect(ctx, x + 3, yb + 2, 1, w.rd.y0 - yb - 2, joint); }
        var trunk = lit([140, 106, 74], P), trunkD = css(mul(trunk, 0.75)), trunkL = css(mix(trunk, [255, 240, 210], 0.2)), trunkC = css(trunk);
        var leaf = lit([62, 132, 72], P), leafD = css(mul(leaf, 0.7)), leafL = css(mix(leaf, [200, 230, 150], 0.3)), leafC = css(leaf), nut = L([96, 70, 44], P);
        var night = P.night > 0.4;
        for (i = 0; i < prom.length; i++) {
            var o = prom[i];
            x = o.x;
            if (o.t === "palm") {
                var n = o.h;
                for (var r = 0; r <= n; r++) {
                    var u = r / n, py = yr - r, px = Math.round(x + o.lean * o.bend * u * u), wd = u < 0.35 ? 3 : 2;
                    rect(ctx, px - 1, py, wd, 1, r % 4 === 0 ? trunkD : trunkC);
                    rect(ctx, px - 1, py, 1, 1, r % 4 === 0 ? trunkD : trunkL);
                }
                var cx = Math.round(x + o.lean * o.bend), cy = yr - n;
                for (var pass = 0; pass < 2; pass++)
                    for (var k = 0; k < o.fr.length; k++) {
                        var f = o.fr[k];
                        if ((k % 2) !== pass) continue;
                        var lc = pass ? leafC : leafD;
                        for (var st = 0; st <= f.len; st++) {
                            var v = st / f.len, fx = Math.round(cx + Math.cos(f.a) * st), fy = Math.round(cy + Math.sin(f.a) * st * 0.8 + f.droop * v * v * f.len * 0.9);
                            rect(ctx, fx, fy, 2, 2, lc);
                            if (pass) rect(ctx, fx, fy, 1, 1, leafL);
                            if (st > 1) rect(ctx, fx + (st % 2), fy + 2, 1, Math.round(1 + 3 * Math.sin(v * Math.PI)), st % 3 === 0 ? leafD : lc);
                        }
                    }
                disc(ctx, cx - 1, cy + 2, 1.2, nut); disc(ctx, cx + 2, cy + 2, 1.2, nut);
                rect(ctx, cx - 2, yr + 1, 5, 1, L([110, 100, 90], P));
            } else if (o.t === "lamp") {
                var lh = Math.round(w.H * 0.12), pc = L([60, 70, 80], P), d = o.v < 0.5 ? 1 : -1;
                rect(ctx, x, yr - lh, 1, lh + 1, pc); rect(ctx, x - 1, yr - 1, 3, 2, pc);
                rect(ctx, x + d, yr - lh - 1, 1, 1, pc); rect(ctx, x + d * 2, yr - lh - 1, 2, 1, pc);
                var lx = x + d * 3 - (d < 0 ? 1 : 0);
                rect(ctx, lx - 1, yr - lh, 3, 1, pc);
                rect(ctx, lx, yr - lh + 1, 1, 1, night ? "#fff0b8" : L([220, 220, 200], P));
                if (night) {
                    ctx.globalAlpha = 0.2; disc(ctx, lx, yr - lh + 1, 4, "#ffe7a0");
                    ctx.globalAlpha = 0.1;
                    for (var g = 1; g < lh; g += 2) rect(ctx, lx - Math.round(g * 0.35), yr - lh + 1 + g, Math.round(g * 0.7) + 1, 2, "#ffe7a0");
                    ctx.globalAlpha = 1;
                }
            } else if (o.t === "bench") {
                var bw = L([150, 100, 60], P), bk = L([60, 60, 66], P);
                rect(ctx, x, yr - 4, 10, 1, bw); rect(ctx, x, yr - 7, 10, 1, bw); rect(ctx, x, yr - 6, 1, 3, bk);
                rect(ctx, x + 1, yr - 3, 1, 3, bk); rect(ctx, x + 8, yr - 3, 1, 3, bk);
            } else {
                rect(ctx, x, yr - 5, 6, 5, L([190, 110, 80], P)); rect(ctx, x - 1, yr - 6, 8, 1, L([170, 96, 70], P));
                var fc = o.v < 0.33 ? [230, 70, 110] : (o.v < 0.66 ? [240, 200, 60] : [240, 240, 236]);
                rect(ctx, x, yr - 9, 6, 3, L([70, 130, 70], P)); rect(ctx, x + 1, yr - 10, 1, 1, L(fc, P)); rect(ctx, x + 4, yr - 9, 1, 1, L(fc, P)); rect(ctx, x + 2, yr - 8, 1, 1, L(fc, P));
            }
        }
    }

    function drawCoastSmall(ctx, o, P) {
        var x = o.x, y = o.y;
        if (o.t === "peb") { rect(ctx, x, y, 2, 1, L([150, 140, 120], P)); return; }
        var g = L([96, 132, 70], P), gl = L([150, 176, 96], P);
        rect(ctx, x, y - 2, 1, 3, g); rect(ctx, x + 1, y - 3, 1, 4, gl); rect(ctx, x + 2, y - 1, 1, 2, g);
        if (o.t === "flower") { rect(ctx, x + 1, y - 4, 1, 1, L(o.c, P)); rect(ctx, x + 2, y - 2, 1, 1, L(o.c, P)); }
    }
    function drawCoastBig(ctx, o, P) {
        var x = o.x, y = o.y, i;
        if (o.t === "bougain") {
            var lf = L([60, 120, 64], P), lfd = L([44, 92, 50], P), fl = L(o.v < 0.6 ? [226, 56, 140] : [240, 110, 170], P), fl2 = L([250, 150, 200], P);
            ell(ctx, x + 6, y - 5, 7, 5, lfd); ell(ctx, x + 5, y - 6, 6, 4, lf);
            for (i = 0; i < 12; i++) rect(ctx, x + Math.floor(hash2(o.seed, i) * 13) - 1, y - 2 - Math.floor(hash2(o.seed, i + 20) * 9), 2, 1, i % 3 ? fl : fl2);
            return;
        }
        if (o.t === "agave") {
            var ag = L([110, 150, 130], P), agd = L([80, 118, 104], P);
            for (i = -4; i <= 4; i++) { var hh = Math.round(o.h - Math.abs(i) * 1.5); rect(ctx, x + i * 2, y - hh, 1, hh, i % 2 ? ag : agd); rect(ctx, x + i * 2 + (i < 0 ? -1 : 1), y - hh - 1, 1, 2, i % 2 ? ag : agd); }
            return;
        }
        if (o.t === "rock") {
            var rk = lit([150, 140, 130], P), rw = 8 + Math.round(o.v * 8), rh = 4 + Math.round(o.v * 4);
            rect(ctx, x, y - rh, rw, rh, css(rk)); rect(ctx, x + 1, y - rh - 1, rw - 3, 1, css(rk));
            rect(ctx, x + 1, y - rh, Math.round(rw * 0.5), 2, css(mix(rk, [255, 240, 220], 0.25)));
            rect(ctx, x + rw - 3, y - rh + 1, 3, rh - 1, css(mul(rk, 0.82)));
            return;
        }
        var gc = L([110, 140, 74], P), gd = L([80, 110, 60], P);
        for (i = 0; i < 6; i++) { var h2 = 4 + Math.floor(hash2(o.seed, i) * 7); rect(ctx, x + i * 2, y - h2, 1, h2, i % 2 ? gc : gd); }
    }

    // ---------- mar: veleros, delfines, pelícanos, olas y surfistas ----------

    function stepSea(w, dt, hour, P) {
        var R = Math.random, T = w.tm, W = w.W, i;
        T.boat -= dt;
        if (T.boat <= 0) {
            T.boat = 20 + R() * 40;
            if (w.sea.length < 3) {
                var r = R(), kind = r < 0.55 ? "sail" : (r < 0.85 ? "motor" : "ferry"), d = R() < 0.5 ? 1 : -1;
                var u = kind === "sail" ? 5 + R() * 4 : (kind === "motor" ? 22 + R() * 8 : 9);
                var b = { kind: kind, dir: d, u: u, k: 0.1, y: Math.round(w.yH + 4 + R() * (w.yShore - w.yH) * 0.45) };
                b.x = (d * u - w.v) * b.k > 0 ? -40 : W + 40;
                w.sea.push(b);
                w.sea.sort(function (a, c) { return a.y - c.y; });
            }
        }
        for (i = w.sea.length - 1; i >= 0; i--) {
            var bo = w.sea[i];
            bo.x += (bo.dir * bo.u - w.v) * bo.k * dt;
            if (bo.x < -60 || bo.x > W + 60) w.sea.splice(i, 1);
        }
        // Delfines que saltan en arco, de tres en tres.
        if (w.dolph) {
            w.dolph.t += dt;
            w.dolph.x += (w.dolph.dir * 14 - w.v) * 0.12 * dt;
            if (w.dolph.t > w.dolph.life) w.dolph = null;
        } else {
            T.dolph -= dt;
            if (T.dolph <= 0) {
                T.dolph = 50 + R() * 90;
                if (P.amb > 0.4 && P.rain < 0.5) w.dolph = { x: W * (0.15 + R() * 0.7), y: Math.round(w.yH + (w.yShore - w.yH) * (0.3 + R() * 0.3)), dir: R() < 0.5 ? 1 : -1, n: ri(R, 2, 4), t: 0, life: 14 + R() * 10, ph: R() };
            }
        }
        // Pelícanos en fila, planeando bajo sobre el agua.
        if (w.peli) {
            w.peli.x += (w.peli.dir * 16 - w.v) * 0.3 * dt;
            w.peli.ph += dt;
            if (w.peli.x < -90 || w.peli.x > W + 90) w.peli = null;
        } else {
            T.peli -= dt;
            if (T.peli <= 0) {
                T.peli = 30 + R() * 50;
                if (P.amb > 0.45 && P.rain < 0.4) {
                    var pd = R() < 0.6 ? 1 : -1;
                    w.peli = { dir: pd, x: (pd * 16 - w.v) > 0 ? -20 : W + 20, y: Math.round(w.yH + 2 + R() * 10), n: ri(R, 3, 6), ph: 0, big: R() < 0.5 };
                }
            }
        }
    }

    function drawSea(ctx, w, P, t) {
        var i;
        for (i = 0; i < w.sea.length; i++) {
            var b = w.sea[i];
            drawBoat(ctx, { kind: b.kind, x: b.x, y: b.y - (b.kind === "sail" ? 8 : 6), dir: b.dir }, P, t);
        }
        var D = w.dolph;
        if (D) {
            var dc = L([96, 110, 130], P), db = L([200, 210, 220], P), sp = L([236, 244, 250], P);
            for (i = 0; i < D.n; i++) {
                var ph = (D.t * 0.55 + D.ph + i * 0.22) % 1, x = Math.round(D.x + i * 9 * -D.dir + D.dir * ph * 16);
                if (ph > 0.5) {
                    if (ph < 0.56) { ctx.globalAlpha = 0.7; rect(ctx, x - 2, D.y, 5, 1, sp); ctx.globalAlpha = 1; }
                    continue;
                }
                var a = ph / 0.5, hy = Math.round(D.y - Math.sin(a * Math.PI) * 6), tilt = a < 0.4 ? -1 : (a > 0.6 ? 1 : 0);
                rect(ctx, x - 3, hy, 6, 2, dc); rect(ctx, x - 2, hy + 1, 4, 1, db);
                rect(ctx, D.dir > 0 ? x + 3 : x - 4, hy + tilt + 1, 1, 1, dc);
                rect(ctx, D.dir > 0 ? x - 4 : x + 3, hy - tilt, 1, 2, dc);
                rect(ctx, x, hy - 1, 1, 1, dc);
                if (a < 0.12 || a > 0.88) { ctx.globalAlpha = 0.6; rect(ctx, x - 3, D.y + 1, 7, 1, sp); ctx.globalAlpha = 1; }
            }
        }
        var Pl = w.peli;
        if (Pl) {
            var pc = L([110, 100, 96], P), pw = L([226, 220, 206], P), bk = L([220, 170, 70], P);
            for (i = 0; i < Pl.n; i++) {
                var px = Math.round(Pl.x - Pl.dir * i * 11), py = Math.round(Pl.y + i + Math.sin(Pl.ph * 1.3 + i * 0.6) * 1.5);
                var flap = Math.floor(Pl.ph * 3 + i) % 6 === 0, s = Pl.big && i === 0 ? 1 : 0;
                rect(ctx, px - 2, py, 6, 2, pc); rect(ctx, Pl.dir > 0 ? px + 3 : px - 4, py - 1, 2, 2, pw);
                rect(ctx, Pl.dir > 0 ? px + 5 : px - 7, py, 3, 1, bk);
                rect(ctx, px - 6 - s, py - (flap ? 2 : 0), 5 + s, 1, pc); rect(ctx, px + 2, py - (flap ? 2 : 0), 5 + s, 1, pc);
            }
        }
    }

    // Rompientes que avanzan a la orilla (cada ola es una fila de espuma que se corre con la playa).
    function drawSurf(ctx, w, P, t) {
        var W = w.W, foam = L([244, 248, 252], P), foamS = L([200, 226, 232], P), off = w.odo * 0.5, ys = w.yShore;
        for (var k = 0; k < 3; k++) {
            var ph = (t * 0.18 + k / 3) % 1, y = Math.round(ys - 9 + ph * 9);
            ctx.globalAlpha = ph < 0.8 ? 0.85 : (1 - ph) * 4;
            ctx.fillStyle = ph < 0.5 ? foamS : foam;
            for (var i = 0; i < 18; i++) {
                var len = 8 + Math.floor(hash2(i, k) * 22), x = pmod(hash2(i, k + 7) * 1000 - off, W + 60) - 30;
                ctx.fillRect(Math.round(x), y, Math.round(len * (0.5 + ph)), 1);
            }
        }
        ctx.globalAlpha = 1;
    }

    var SURFER_COLS = [[240, 200, 60], [240, 90, 80], [70, 180, 220], [240, 240, 236]];
    function drawSurfer(ctx, a, P, t) {
        var x = Math.round(a.x), y = Math.round(a.y), d = a.dir, bc = L(a.board, P), sk = L(a.skin, P), suit = L([30, 32, 40], P);
        var foam = L([240, 246, 250], P);
        if (a.st === "fall") {
            ctx.globalAlpha = 0.8;
            rect(ctx, x - 3, y - 2 - Math.floor(t * 6) % 2, 7, 2, foam);
            ctx.globalAlpha = 1;
            rect(ctx, x + 2, y - 4, 6, 1, bc);
            return;
        }
        rect(ctx, x - 4, y - 1, 9, 1, bc); rect(ctx, d > 0 ? x + 4 : x - 5, y - 2, 1, 1, bc);
        if (a.st === "paddle") {
            rect(ctx, x - 3, y - 2, 6, 1, suit); rect(ctx, d > 0 ? x + 2 : x - 3, y - 3, 2, 1, sk);
            rect(ctx, x + (Math.floor(t * 4) % 2 ? -1 : 1), y, 1, 1, suit);
            return;
        }
        // De pie, con los brazos abiertos y espuma detrás.
        rect(ctx, x - 1, y - 6, 2, 3, suit); rect(ctx, x - 2, y - 3, 1, 2, suit); rect(ctx, x + 1, y - 3, 1, 2, suit);
        rect(ctx, x - 1, y - 8, 2, 2, sk); rect(ctx, x - 3, y - 6, 2, 1, sk); rect(ctx, x + 1, y - 5, 2, 1, sk);
        ctx.globalAlpha = 0.85;
        rect(ctx, d > 0 ? x - 9 : x + 5, y - 1, 5, 1, foam); rect(ctx, d > 0 ? x - 7 : x + 4, y - 2, 3, 1, foam);
        ctx.globalAlpha = 1;
    }
    function thinkSurfer(a, w, dt) {
        if (a.tm > 0) return;
        var R = Math.random;
        if (a.st === "paddle") { a.st = "ride"; a.u = 30 + R() * 15; a.tm = 2 + R() * 3; a.y = w.yShore - 6; }
        else if (a.st === "ride") { a.st = R() < 0.35 ? "fall" : "paddle"; a.u = a.st === "fall" ? 0 : 4; a.tm = a.st === "fall" ? 1.2 : 3 + R() * 4; }
        else { a.st = "paddle"; a.u = 4; a.tm = 3 + R() * 4; a.y = w.yShore - 9; }
    }

    // ---------- mirador ----------

    function makeMirador(w, R) {
        var y = w.promY, e = { kind: "mirador", x: w.W + 30, w: 92, k: 0.96, y: y, ppl: [], cart: pick(R, [[240, 200, 60], [80, 180, 200], [230, 90, 80]]) };
        var a = walkerPerson(w, 0, y, e.k, 1, 0); a.lx = 14; a.st = "stand";
        var b = walkerPerson(w, 0, y, e.k, -1, 0); b.lx = 40; b.st = "stand"; b.p.phone = true;
        var c = walkerPerson(w, 0, y, e.k, -1, 0); c.lx = 46; c.st = "stand";
        var v = walkerPerson(w, 0, y, e.k, -1, 0); v.lx = 76; v.st = "stand"; v.p.hat = true;
        var k = walkerPerson(w, 0, y, e.k, 1, 9); k.lx = 30; k.a = 24; k.b = 66; k.p = newPerson(w, 0, y, 1, 9, true);
        k.p.balloon = pick(R, [[232, 80, 74], [242, 193, 78], [79, 179, 191]]);
        e.ppl = [a, b, c, v, k];
        return e;
    }
    function drawMirador(ctx, w, e, P, t) {
        var x = Math.round(e.x), y = e.y, i, night = P.night > 0.4;
        var stone = L([186, 170, 150], P), stoneD = L([150, 136, 120], P), rail = L([236, 236, 236], P);
        // Terraza de piedra que se asoma a la playa, con barandal.
        rect(ctx, x, y - 1, 88, 3, stone); rect(ctx, x, y + 2, 88, 1, stoneD);
        for (i = 0; i < 88; i += 6) rect(ctx, x + i, y - 1, 1, 3, stoneD);
        rect(ctx, x, y - 8, 88, 1, rail);
        for (i = 0; i <= 88; i += 4) rect(ctx, x + i, y - 8, 1, 7, rail);
        // Binoculares de moneda.
        var bk = L([60, 90, 120], P);
        rect(ctx, x + 18, y - 10, 1, 10, bk); rect(ctx, x + 16, y - 13, 5, 3, bk); rect(ctx, x + 15, y - 12, 1, 1, bk);
        // Carrito de cocos con sombrilla.
        var cc = L(e.cart, P);
        rect(ctx, x + 68, y - 9, 14, 7, cc); rect(ctx, x + 68, y - 9, 14, 1, L(mix(e.cart, [255, 255, 255], 0.4), P));
        disc(ctx, x + 71, y - 1, 1.5, L([40, 40, 46], P)); disc(ctx, x + 79, y - 1, 1.5, L([40, 40, 46], P));
        for (i = 0; i < 3; i++) disc(ctx, x + 71 + i * 4, y - 11, 1.6, L([110, 140, 60], P));
        rect(ctx, x + 75, y - 22, 1, 13, L([90, 80, 70], P));
        for (i = 0; i < 3; i++) rect(ctx, x + 70 - i * 2, y - 24 + i, 11 + i * 4, 1, i % 2 ? L([244, 240, 232], P) : cc);
        if (night) { ctx.globalAlpha = 0.3; rect(ctx, x + 66, y - 12, 18, 10, "#ffe7a0"); ctx.globalAlpha = 1; rect(ctx, x + 75, y - 20, 1, 1, "#fff4c0"); }
        for (i = 0; i < e.ppl.length; i++) {
            var a = e.ppl[i];
            a.p.x = x + a.lx; a.p.y = y; a.p.dir = a.dir; a.p.dist = a.dist;
            drawPerson(ctx, a.p, P);
        }
    }

    // ---------- paso y vida de la costa ----------

    function spawnCoastWalker(w, zone, P) {
        var R = Math.random, W = w.W, a, rain = P.rain > 0.35;
        if (zone === "beach") {
            if (rain && R() < 0.7) return;
            var y = ri(R, w.yShore + 4, w.yBeach - 1), r = R();
            if (r < 0.2 && !rain) {
                // Cangrejo que corre de lado en la orilla.
                a = { kind: "crab", y: w.yShore + 3, k: 0.55, dir: R() < 0.5 ? 1 : -1, u: 3, st: "walk", tm: 2, dist: 0, hw: 4, hh: 4,
                    think: function (c) { if (c.tm <= 0) { c.run = !c.run; c.u = c.run ? 14 : 2; c.dir = Math.random() < 0.5 ? 1 : -1; c.tm = 1 + Math.random() * 2; } } };
            } else if (r < 0.4 && !rain) {
                // Alguien avienta un frisbee y su perro lo atrapa.
                a = walkerPerson(w, 0, y, 0.55, 1, 0); a.st = "throw"; a.fris = { t: 0, side: false }; a.p.umbrella = null;
                a.think = thinkFrisbee;
            } else {
                a = walkerPerson(w, 0, y, 0.55, R() < 0.5 ? 1 : -1, 5 + R() * 4);
                if (R() < 0.3) a.p.dog = { col: pick(R, [[200, 154, 96], [58, 48, 48], [240, 232, 220]]) };
            }
        } else {
            var dir = R() < 0.5 ? 1 : -1;
            a = walkerPerson(w, 0, w.promY - (R() < 0.5 ? 0 : 1), 0.97, dir, 6 + R() * 5);
            var rr = R();
            if (rr < 0.18) { a.p.bike = true; a.u = 24 + R() * 8; a.p.frame = pick(R, CARCOLS); a.p.umbrella = null; }
            else if (rr < 0.3 && !rain) { a.p.jog = true; a.u = 20 + R() * 5; a.p.umbrella = null; }
            else if (rr < 0.5) a.p.dog = { col: pick(R, [[200, 154, 96], [58, 48, 48], [240, 232, 220]]) };
            else if (rr < 0.6 && P.night > 0.5) a.p.phone = true;
        }
        a.x = (a.dir * a.u - w.v) * a.k > 0 ? -16 : W + 16;
        w.walk.push(a);
    }
    function thinkFrisbee(a, w, dt) {
        var F = a.fris;
        F.t += dt;
        if (F.t > 3.2) { F.t = 0; F.side = !F.side; }
        a.p.wave = F.t < 0.3 ? 0.3 : 0;
    }
    function drawFrisbee(ctx, a, P, t) {
        var F = a.fris, x = Math.round(a.x), y = Math.round(a.y), d = F.side ? -1 : 1, u = clamp(F.t / 1.6, 0, 1);
        // El disco vuela en arco y el perro corre detrás; al llegar, salta, lo atrapa y lo regresa.
        var fx = x + d * Math.round(u * 34), fy = y - 10 - Math.round(Math.sin(u * Math.PI) * 8);
        var back = F.t > 1.6 ? clamp((F.t - 1.6) / 1.6, 0, 1) : 0;
        var dx = x + d * Math.round((F.t < 1.6 ? Math.max(0, u * 1.1 - 0.1) : 1 - back) * 34), jump = F.t > 1.4 && F.t < 1.8 ? 3 : 0;
        var dd = F.t < 1.6 ? d : -d, dc = L([200, 150, 90], P), run = Math.floor(t * 10) % 2;
        rect(ctx, dx - 3, y - 4 - jump, 6, 3, dc); rect(ctx, dd > 0 ? dx + 2 : dx - 4, y - 6 - jump, 3, 2, dc);
        rect(ctx, dx - 3 + run, y - 1 - jump, 1, 1, dc); rect(ctx, dx + 1 - run, y - 1 - jump, 1, 1, dc);
        rect(ctx, dd > 0 ? dx - 4 : dx + 3, y - 5 - jump + run, 1, 1, dc);
        var fc = L([240, 70, 90], P);
        if (F.t < 1.6) rect(ctx, fx - 1, fy, 3, 1, fc);
        else rect(ctx, dd > 0 ? dx + 4 : dx - 6, y - 5 - jump, 2, 1, fc);
    }

    function stepCostera(w, dt, hour, P) {
        if (dt > 0.5) dt = 0.5;
        stepSide(w, dt, hour, P);
        stepSea(w, dt, hour, P);
        var T = w.tm, R = Math.random, i;
        var nb = 0, np = 0, ns = 0;
        for (i = 0; i < w.walk.length; i++) { var a = w.walk[i]; if (a.k === 0.55) nb++; else if (a.k === 0.97) np++; else if (a.kind === "surfer") ns++; }
        var crowd = busy(hour) * (P.night > 0.6 ? 0.4 : 1);
        T.beach -= dt;
        if (T.beach <= 0) { T.beach = 3 + R() * 5; if (nb < Math.round(Math.max(2, w.W / 90) * crowd) && P.night < 0.6) spawnCoastWalker(w, "beach", P); }
        T.prom -= dt;
        if (T.prom <= 0) { T.prom = 2 + R() * 4; if (np < Math.round(Math.max(2, w.W / 80) * crowd)) spawnCoastWalker(w, "prom", P); }
        T.surf -= dt;
        if (T.surf <= 0) {
            T.surf = 8 + R() * 15;
            if (ns < Math.max(1, Math.round(w.W / 200)) && P.night < 0.5) {
                var s = { kind: "surfer", st: "paddle", y: w.yShore - 9, k: 0.45, dir: R() < 0.5 ? 1 : -1, u: 4, tm: 2 + R() * 3, dist: 0, hw: 5, hh: 9,
                    board: pick(R, SURFER_COLS), skin: pick(R, [[228, 180, 140], [186, 128, 90], [150, 100, 70]]), think: thinkSurfer };
                s.x = W + 14;
                w.walk.push(s);
            }
        }
        T.ev -= dt;
        if (T.ev <= 0 && !w.events.length) {
            T.ev = 60 + R() * 70;
            var e = makeMirador(w, R);
            e.step = stepGas;
            w.events.push(e);
        }
        T.hitch -= dt;
        if (T.hitch <= 0) {
            T.hitch = 60 + R() * 80;
            if (P.night < 0.5 && P.rain < 0.4) {
                var h = walkerPerson(w, w.W + 12, w.rd.y0 + 2, 1, -1, 0);
                h.st = "stand"; h.thumb = true; h.sign = R() < 0.4; h.p.pack = pick(R, [[208, 96, 58], [58, 106, 154]]); h.surf = pick(R, SURFER_COLS);
                w.walk.push(h);
            }
        }
    }

    function lifeCostera(ctx, w, P, t) {
        var i, rd = w.rd;
        drawLighthouseBeam(ctx, w, P, t);
        drawSea(ctx, w, P, t);
        drawSurf(ctx, w, P, t);
        var list = w.walk;
        for (i = 0; i < list.length; i++) if (list[i].kind === "surfer") drawSurfer(ctx, list[i], P, t);
        drawBand(ctx, w, w.beachB, P);
        var beach = list.filter(function (a) { return a.k === 0.55; }).sort(function (a, b) { return a.y - b.y; });
        for (i = 0; i < beach.length; i++) {
            var a = beach[i];
            if (a.kind === "crab") drawCrab(ctx, a, P, t);
            else { drawPerson(ctx, a.p, P); if (a.fris) drawFrisbee(ctx, a, P, t); }
        }
        drawBand(ctx, w, w.promB, P);
        for (i = 0; i < w.events.length; i++) drawMirador(ctx, w, w.events[i], P, t);
        var prom = list.filter(function (a) { return a.k === 0.97 || (a.thumb && a.y <= rd.y0 + 3); });
        for (i = 0; i < prom.length; i++) {
            if (prom[i].surf) drawHitchBoard(ctx, prom[i], P);
            drawPerson(ctx, prom[i].p, P);
            if (prom[i].thumb) drawThumb(ctx, prom[i], P);
        }
        drawBand(ctx, w, w.road, P);
        drawTraffic(ctx, w, P, t);
        drawBand(ctx, w, w.fore[0], P);
        drawBand(ctx, w, w.fore[1], P);
    }

    function drawHitchBoard(ctx, a, P) {
        var x = Math.round(a.p.x), y = Math.round(a.p.y), d = a.p.dir;
        rect(ctx, d > 0 ? x - 6 : x + 5, y - 16, 2, 15, L(a.surf, P)); rect(ctx, d > 0 ? x - 6 : x + 5, y - 17, 1, 1, L(a.surf, P));
    }

    function drawLighthouseBeam(ctx, w, P, t) {
        if (P.night < 0.45) return;
        var lh = w.lh, x0 = lh.x + 1, y0 = lh.y - lh.h - 3, a = t * 0.9, c = Math.cos(a), s = Math.sin(a);
        var len = Math.round(Math.abs(c) * w.W * 0.45), d = c > 0 ? 1 : -1;
        ctx.fillStyle = "#fff2c0";
        for (var i = 2; i < len; i += 3) {
            var sp = 1 + Math.floor(i * 0.05);
            ctx.globalAlpha = 0.22 * (1 - i / len) * P.night;
            ctx.fillRect(x0 + d * i - (d < 0 ? 3 : 0), y0 - sp, 3, sp * 2 + 1);
        }
        if (s > 0.85) { ctx.globalAlpha = 0.5 * (s - 0.85) / 0.15; disc(ctx, x0, y0, 5, "#fff6d0"); }
        ctx.globalAlpha = 1;
    }

    function pokeCostera(w, x, y) {
        var r = pokeTraffic(w, x, y);
        if (r) return r;
        var i;
        for (i = w.walk.length - 1; i >= 0; i--) {
            var a = w.walk[i];
            if (Math.abs(x - a.x) > (a.hw || 4) + 1 || y < a.y - (a.hh || 13) - 2 || y > a.y + 2) continue;
            if (a.kind === "surfer") { a.st = "ride"; a.u = 40; a.tm = 2.5; a.y = w.yShore - 6; return "critter"; }
            if (a.kind === "crab") { a.run = true; a.u = 18; a.dir = x < a.x ? 1 : -1; a.tm = 1.5; return "critter"; }
            if (a.fris) { a.fris.t = 0; a.fris.side = !a.fris.side; return "person"; }
            scare(a, x);
            return "person";
        }
        for (i = 0; i < w.events.length; i++) {
            var e = w.events[i];
            for (var j = 0; j < e.ppl.length; j++) {
                var q = e.ppl[j], px = e.x + q.lx;
                if (Math.abs(x - px) < 4 && y > e.y - 14 && y < e.y + 2) {
                    q.p.wave = 2;
                    if (q.p.balloon) { releaseBalloon(w, q.p, Math.random); q.p.balloon = null; }
                    return "person";
                }
            }
        }
        // Delfines: saltan otra vez; pelícanos: bajan en picada al agua.
        if (w.dolph && Math.abs(x - w.dolph.x) < 30 && Math.abs(y - w.dolph.y) < 10) { w.dolph.t = 0; w.dolph.life += 6; return "critter"; }
        if (w.peli && y < w.yShore && Math.abs(y - w.peli.y) < 8) { w.peli.y = Math.min(w.peli.y + 4, w.yShore - 4); w.peli.ph = 0; return "critter"; }
        // Velero o lancha: da la vuelta.
        for (i = 0; i < w.sea.length; i++) if (Math.abs(x - w.sea[i].x) < 12 && y > w.sea[i].y - 18 && y < w.sea[i].y + 3) { w.sea[i].dir = -w.sea[i].dir; return "boat"; }
        return null;
    }

    SCENES.costera = { create: createCostera, draw: drawCostera, front: function () {}, ambient: ambientCostera, step: stepCostera,
        life: lifeCostera, tint: tintCostera, poke: pokeCostera };


    // ======================================================================================
    // ---------- escena 3: autopista de la ciudad, desde el parabrisas ----------
    // ======================================================================================
    // Perspectiva: la cámara va a hc metros del piso; un punto (X lateral, Y altura, z distancia, en
    // metros) cae en x = cx + F·X/z, y = hy + F·(hc − Y)/z. El camino, los muros y los rascacielos son
    // fijos (`draw`); rayas, postes, señales, autos y árboles se recalculan con w.odoM en `life`. El
    // interior (techo, postes del parabrisas, tablero) va en `front` con huecos para el espejo y el
    // radio; el volante con las manos y el tablero detrás va horneado en un lienzo dentro de `life`.

    var FW_CRUISE = 27;            // m/s (≈ 97 km/h)
    var FW_KINDS = {
        car: { w: 1.8, h: 1.42, belt: 0.72, cab: 0.8 }, suv: { w: 1.9, h: 1.75, belt: 0.95, cab: 0.86 },
        van: { w: 1.95, h: 2.1, belt: 1.25, cab: 0.92 }, truck: { w: 2.5, h: 3.7, belt: 3.3, cab: 1 },
        bus: { w: 2.55, h: 3.2, belt: 1.5, cab: 1 }, moto: { w: 0.8, h: 1.55, belt: 0.7, cab: 0.6 }, taxi: { w: 1.8, h: 1.42, belt: 0.72, cab: 0.8 }
    };
    var FW_MIX = ["car", "car", "car", "suv", "suv", "van", "truck", "bus", "moto", "taxi"];

    function fwX(w, X, z) { return w.cx + w.F * X / z; }
    function fwY(w, Y, z) { return w.hy + w.F * (w.hc - Y) / z; }
    function fwDashY(w, x) { var u = (x - w.cx) / (w.W / 2); return Math.round(w.yDash + w.dashB * u * u); }
    function fwHoodY(w, x) { var u = (x - w.cx) / (w.W / 2); return Math.round(w.yHood + w.hoodA * u * u); }

    function createAutopista(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = baseWorld(W, H, opts, "autopista");
        w.noGulls = true; w.noBoats = true; w.noWater = true; w.crowd = 0.01;
        w.cx = w.hero = Math.round(W * 0.5);
        w.hy = Math.round(H * 0.46);
        w.base = w.yW = w.axis = w.hy;
        w.yP = H - 1; w.ground = w.hy;
        w.F = Math.round(H * 0.95); w.hc = 1.2;
        w.yRoof = Math.round(H * 0.075);
        w.yHood = Math.round(H * 0.725); w.hoodA = Math.round(H * 0.03);
        w.yDash = Math.round(H * 0.765); w.dashB = Math.round(H * 0.035);
        w.zMin = w.F * w.hc / (w.yHood - w.hy);
        var cx = w.cx;
        // Interior medido con H (en pantallas anchas el teléfono recorta alrededor de cx).
        w.mirror = { x: cx - Math.round(H * 0.13), y: w.yRoof + 3, w: Math.round(H * 0.26), h: Math.round(H * 0.075) };
        w.radio = { x: cx - Math.round(H * 0.1), y: w.yDash + Math.round(H * 0.055), w: Math.round(H * 0.2), h: Math.max(10, Math.round(H * 0.05)) };
        w.wheel = { x: cx - Math.round(H * 0.46), y: H + Math.round(H * 0.03), r: Math.round(H * 0.27) };
        var wl = w.wheel;
        w.cock = { x0: wl.x - wl.r - 12, x1: wl.x + wl.r + 12, y0: wl.y - wl.r - 2 };
        w.cock.y0 = Math.min(w.cock.y0, w.yDash - 1);
        w.wipers = [{ x: cx - Math.round(H * 0.3), y: w.yDash + 6 }, { x: cx + Math.round(H * 0.36), y: w.yDash + 6 }];
        w.wipeL = Math.round(H * 0.6);
        w.carCol = pick(R, [[178, 36, 44], [40, 70, 130], [226, 226, 222], [36, 36, 42], [60, 110, 90]]);
        w.dice = pick(R, [[226, 50, 50], [240, 240, 236], [60, 140, 220]]);
        w.ink = pick(R, [[60, 80, 140], [120, 60, 50], [40, 40, 46], [200, 200, 196]]);         // manga de la chamarra

        // Rascacielos al fondo (fijos), con antenas, una pantalla y letreros.
        w.towers = [];
        var id = 1;
        for (x = -ri(R, 0, 10); x < W + 10; ) {
            var dc = Math.abs(x - cx) / (W / 2), bw = ri(R, 8, 26), bh = Math.round((H * (0.06 + R() * 0.22)) * (1.15 - dc * 0.45));
            if (R() < 0.12) bh = Math.round(bh * 1.5);
            var b = { x: x, w: bw, h: Math.max(6, bh), col: pick(R, BCOLS), glass: R() < 0.35, id: id++, gx: R() < 0.5 ? 2 : 3, gy: R() < 0.5 ? 2 : 3, depth: R() < 0.4 ? 0 : 1 };
            w.towers.push(b);
            if (b.h > H * 0.2 && R() < 0.5) w.antennas.push({ x: x + Math.floor(bw / 2), y: w.hy - b.h - ri(R, 4, 9), ph: R() * 2, depth: 0, mast: true });
            x += bw + ri(R, -4, 3);
        }
        w.towers.sort(function (a, b2) { return a.depth - b2.depth; });
        var big = null;
        for (i = 0; i < w.towers.length; i++) { var tb = w.towers[i]; if (tb.depth === 1 && tb.w >= 18 && tb.h > 30 && (!big || Math.abs(tb.x - cx) < Math.abs(big.x - cx))) big = tb; }
        if (big) w.screens.push({ x: big.x + 3, y: w.hy - big.h + 5, w: big.w - 6, h: Math.min(12, Math.round(big.h * 0.25)), id: 3 });
        w.neon = [];
        for (i = 0; i < w.towers.length; i++) {
            var nb = w.towers[i];
            if (nb === big || nb.h < 22 || R() > 0.3) continue;
            var sg = { x: nb.x + 2 + ri(R, 0, Math.max(0, nb.w - 10)), y: w.hy - nb.h + ri(R, 4, Math.round(nb.h * 0.5)), w: 6, h: 3, id: 9000 + i, col: rgb(pick(R, NEON)) };
            w.neon.push(sg); w.signs.push(sg);
        }

        // Silueta contra el cielo: rascacielos, antenas y el muro de la derecha.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.hy);
        for (i = 0; i < w.towers.length; i++) skyMin(w, w.towers[i].x, w.towers[i].x + w.towers[i].w, w.hy - w.towers[i].h);
        for (x = cx; x < W; x++) w.sky[x] = Math.min(w.sky[x], Math.round(w.hy - (x - cx) * (3.2 - w.hc) / 12));
        for (x = 0; x < cx; x++) w.sky[x] = Math.min(w.sky[x], Math.round(w.hy - (cx - x) * (3 - w.hc) / 20));

        // Árboles detrás del muro derecho (se acercan con el viaje).
        w.trees = [];
        for (var z = 0; z < 600; z += ri(R, 9, 26)) {
            var tr = 1.3 + R() * 1.3;
            w.trees.push({ z: z, X: 14 + R() * 5, r: tr, h: 3 + tr * 2 + R() * 0.8, c: pick(R, [[62, 120, 70], [76, 132, 66], [50, 104, 64]]) });
        }
        w.treePer = 600;

        genSky(w, R);
        initLife(w, R);
        w.rainChance = 0.25;
        w.vm = w.vmT = FW_CRUISE;
        w.odoM = R() * 5000;
        w.fw = []; w.onc = [];
        w.tm = { fw: 0, onc: 0, lane: 4, behind: 20, bark: 8 };
        w.orn = { a: 0, v: 0 };
        w.wipe = { on: false, ph: 0, a: [0, 0], wash: 0, once: 0 };
        w.glass = [];               // gotas (o copos) pegados al vidrio
        w.radioMode = 0; w.station = ri(R, 0, 5); w.horn = 0; w.hazard = 0;
        w.dog = { bark: 0, tm: 3, look: 0 };
        w.behind = null;
        // Tráfico inicial.
        for (i = 0; i < 6; i++) fwSpawn(w, R, 20 + i * 35);
        for (i = 0; i < 3; i++) w.onc.push(fwNew(R, ri(R, 0, 2), 60 + i * 90, 22 + R() * 8, true));
        return w;
    }

    function fwNew(R, lane, z, u, onc) {
        var kind = pick(R, FW_MIX);
        return { kind: kind, lane: lane, X: onc ? -9.25 - lane * 3.5 : lane * 3.5, tX: onc ? -9.25 - lane * 3.5 : lane * 3.5, z: z, u: u, col: kind === "taxi" ? [236, 190, 40] : pick(R, CARCOLS),
            col2: pick(R, TRAILERS), blink: 0, brake: 0, seed: ri(R, 1, 9999), haz: 0 };
    }
    function fwLaneFree(w, lane, z, gap, skip) {
        for (var i = 0; i < w.fw.length; i++) { var o = w.fw[i]; if (o !== skip && o.lane === lane && Math.abs(o.z - z) < gap) return false; }
        return true;
    }
    function fwSpawn(w, R, zAhead) {
        var lane = ri(R, -1, 1), z, u;
        if (zAhead !== undefined) { z = zAhead; u = FW_CRUISE - 1 - R() * 5; }
        else if (R() < 0.6) { z = 240 + R() * 80; u = w.vm - 1 - R() * 5; }
        else { lane = R() < 0.5 ? -1 : 1; z = -6; u = w.vm + 3 + R() * 6; }
        if (!fwLaneFree(w, lane, z, 30)) return;
        var v = fwNew(R, lane, z, u, false);
        if (v.kind === "truck" || v.kind === "bus") v.u = Math.min(v.u, FW_CRUISE - 4);
        w.fw.push(v);
    }

    function stepAutopista(w, dt, hour, P) {
        if (dt > 0.5) dt = 0.5;
        var R = Math.random, T = w.tm, i, j;
        w.people.length = 0; w.odd.length = 0;
        // Velocidad propia: sigue al de adelante en nuestro carril.
        var lead = null;
        for (i = 0; i < w.fw.length; i++) { var o = w.fw[i]; if (Math.abs(o.X) < 1.6 && o.z > 0 && (!lead || o.z < lead.z)) lead = o; }
        w.vmT = lead && lead.z < 32 ? clamp(lead.u + (lead.z - 18) * 0.35, 8, FW_CRUISE + 2) : FW_CRUISE + Math.sin(w.odoM / 900) * 1.5;
        var dv = clamp(w.vmT - w.vm, -dt * 3, dt * 1.8);
        w.vm += dv;
        w.odoM += w.vm * dt;
        // Tráfico en nuestro sentido.
        T.fw -= dt;
        if (T.fw <= 0) { T.fw = (1.5 + R() * 3.5) / Math.max(0.3, busy(hour)); if (w.fw.length < 8) fwSpawn(w, R); }
        for (i = w.fw.length - 1; i >= 0; i--) {
            var v = w.fw[i], ahead = null;
            for (j = 0; j < w.fw.length; j++) { var q = w.fw[j]; if (q !== v && q.lane === v.lane && q.z > v.z && (!ahead || q.z < ahead.z)) ahead = q; }
            var want = v.want || v.u;
            if (!v.want) v.want = v.u;
            if (ahead && ahead.z - v.z < 16) want = Math.min(want, ahead.u - 1);
            if (v.lane === 0 && v.z < 0 && v.z > -12) want = Math.min(want, w.vm);      // nadie nos atraviesa
            v.brake = want < v.u - 0.3 ? 0.6 : Math.max(0, v.brake - dt);
            v.u += clamp(want - v.u, -dt * 4, dt * 2);
            v.z += (v.u - w.vm) * dt;
            v.X += clamp(v.tX - v.X, -dt * 1.4, dt * 1.4);
            v.blink = Math.max(0, v.blink - dt); v.haz = Math.max(0, v.haz - dt);
            if (v.z > 340 || v.z < -14) w.fw.splice(i, 1);
        }
        // De vez en cuando alguien cambia de carril (con su direccional).
        T.lane -= dt;
        if (T.lane <= 0) {
            T.lane = 3 + R() * 6;
            var cand = w.fw.filter(function (c) { return c.z > 22 && c.z < 160 && c.X === c.tX; });
            // El lento de enfrente (en nuestro carril) se orilla seguido para que veamos el camino.
            var blocker = cand.filter(function (c) { return c.lane === 0 && c.z < 45; });
            if (blocker.length && R() < 0.7) cand = blocker;
            if (cand.length) {
                var c = pick(R, cand), nl = c.lane === 0 ? (R() < 0.5 ? -1 : 1) : c.lane + (R() < 0.5 ? -1 : 1);
                if (nl >= -1 && nl <= 1 && fwLaneFree(w, nl, c.z, 18, c)) { c.lane = nl; c.tX = nl * 3.5; c.blink = 3; }
            }
        }
        // El que viene atrás (se ve en el espejo).
        T.behind -= dt;
        if (T.behind <= 0) { T.behind = 15 + R() * 30; w.behind = w.behind ? null : { d: 14 + R() * 12, col: pick(R, CARCOLS) }; }
        // De frente, al otro lado del camellón.
        T.onc -= dt;
        if (T.onc <= 0) {
            T.onc = (0.8 + R() * 3) / Math.max(0.3, busy(hour));
            var ln = ri(R, 0, 2), ok = true;
            for (i = 0; i < w.onc.length; i++) if (w.onc[i].lane === ln && w.onc[i].z > 290) ok = false;
            if (ok) w.onc.push(fwNew(R, ln, 330, 22 + R() * 8, true));
        }
        for (i = w.onc.length - 1; i >= 0; i--) {
            w.onc[i].z -= (w.vm + w.onc[i].u) * dt;
            if (w.onc[i].z < 3) w.onc.splice(i, 1);
        }
        // Adorno del espejo: péndulo que se mece con los baches y los frenazos.
        var O = w.orn;
        O.v += (-O.a * 9 - O.v * 0.6) * dt - dv * 0.5 + (R() - 0.5) * dt * 1.2;
        O.a += O.v * dt;
        // Limpiaparabrisas: con lluvia o nieve, o una pasada al lavar el vidrio.
        var Wp = w.wipe, wet = w.rain > 0.15;
        if (wet || Wp.once > 0 || Wp.ph > 0) {
            var per = w.rain > 0.6 ? 1.1 : 1.6;
            var prev = Wp.ph;
            Wp.ph += dt / per;
            if (Wp.ph >= 1) { Wp.ph = wet ? Wp.ph - 1 : 0; Wp.once = Math.max(0, Wp.once - 1); }
            Wp.prev = prev;
        }
        Wp.wash = Math.max(0, Wp.wash - dt);
        var A0 = fwWipeAng(Wp.prev || 0), A1 = fwWipeAng(Wp.ph);
        Wp.prev = Wp.ph;
        // Gotas o copos que se pegan al vidrio y resbalan; las barre el limpiador.
        var want2 = Math.round((w.snow ? 50 : 70) * w.rain * Math.max(1, w.W / 480)) + (Wp.wash > 0 ? 40 : 0);
        if (w.glass.length < want2 && R() < dt * 30) {
            var gx = w.cx + (R() - 0.5) * w.W * 0.9, gy = w.yRoof + 2 + R() * (w.yHood - w.yRoof - 4);
            w.glass.push({ x: gx, y: gy, r: 0, snow: w.snow, slide: !w.snow && R() < 0.3, life: 0 });
        }
        for (i = w.glass.length - 1; i >= 0; i--) {
            var g = w.glass[i];
            g.life += dt;
            g.r = Math.min(1, g.r + dt * 1.5);
            if (g.slide && g.life > 1.5) g.y += dt * 6;
            var hit = false;
            for (j = 0; j < 2 && !hit; j++) {
                var pv = w.wipers[j], dx = g.x - pv.x, dy = pv.y - g.y, dist = Math.sqrt(dx * dx + dy * dy), ang = Math.atan2(dy, dx);
                if (dist < w.wipeL + 2 && ang >= Math.min(A0, A1) - 0.04 && ang <= Math.max(A0, A1) + 0.04 && A0 !== A1) hit = true;
            }
            if (hit || g.y > w.yHood || g.life > 40) w.glass.splice(i, 1);
        }
        // La lluvia y la nieve del motor caen sobre el camino, nunca sobre el tablero.
        for (i = 0; i < w.drops.length; i++) {
            var dp = w.drops[i];
            if (!dp.fwf) { dp.floor = w.hy + 2 + R() * (w.yHood - w.hy - 4); dp.fwf = true; }
            if (dp.y > w.yHood) { dp.y = -5 - R() * 30; dp.fwf = false; }
        }
        // Perro en el asiento de atrás (en el espejo): jadea, voltea y a veces ladra.
        var D = w.dog;
        D.tm -= dt; D.bark = Math.max(0, D.bark - dt);
        if (D.tm <= 0) { D.tm = 2 + R() * 5; D.look = ri(R, -1, 1); if (R() < 0.08) D.bark = 0.8; }
        w.horn = Math.max(0, w.horn - dt); w.hazard = Math.max(0, w.hazard - dt);
    }

    // Ángulo del limpiaparabrisas (0 = en reposo, acostado hacia la izquierda) según su fase.
    function fwWipeAng(ph) {
        var rest = Math.PI - 0.07, top = 0.42, u = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
        return rest - (rest - top) * u;
    }

    // ---------- fijo: rascacielos, muros y camino en perspectiva ----------

    function drawAutopista(ctx, w, P, t) {
        var W = w.W, H = w.H, cx = w.cx, hy = w.hy, hc = w.hc, i, x, y;
        ctx.clearRect(0, 0, W, H);
        var hz = 0.32 + 0.45 * P.fog, occ = occupancy(P.hour), night = P.night > 0.4;
        // Rascacielos: dos filas, la de atrás más brumosa.
        for (i = 0; i < w.towers.length; i++) {
            var b = w.towers[i], top = hy - b.h, base = mix(bcol(rgb(b.col), P, b.depth), P.haze, b.depth ? hz * 0.5 : hz);
            if (b.glass) base = mix(base, mix(P.mid, P.hor, 0.5), 0.3);
            rect(ctx, b.x, top, b.w, b.h + 2, css(base));
            rect(ctx, b.x, top, 1, b.h + 2, css(mix(base, [255, 255, 255], 0.12)));
            rect(ctx, b.x + b.w - 1, top, 1, b.h + 2, css(mul(base, 0.85)));
            rect(ctx, b.x, top, b.w, 1, css(mul(base, 0.8)));
            var dark = css(mul(base, 0.72));
            for (y = top + 3; y < hy - 2; y += b.gy + 1)
                for (x = b.x + 2; x < b.x + b.w - 2; x += b.gx + 1) {
                    var wid = b.id * 977 + x * 13 + y * 7, on = night && hash2(wid, Math.floor((t + wid) / 90)) < occ;
                    rect(ctx, x, y, b.gx === 2 ? 1 : 2, 1, on ? pick(function () { return hash2(wid, 5); }, LITS[b.id % 4]) : dark);
                }
        }
        // Letreros de neón (el motor los hace parpadear).
        for (i = 0; i < w.neon.length; i++) {
            var sg = w.neon[i], nc = night ? css(sg.col) : css(mix(lit(sg.col, P), P.haze, 0.3));
            rect(ctx, sg.x - 1, sg.y - 1, sg.w + 2, sg.h + 2, css(mul(lit([30, 30, 40], P), 1)));
            rect(ctx, sg.x, sg.y, sg.w, 1, nc); rect(ctx, sg.x, sg.y + 2, sg.w - 2, 1, nc);
            if (night) { ctx.globalAlpha = 0.25; rect(ctx, sg.x - 2, sg.y - 2, sg.w + 4, sg.h + 4, css(sg.col)); ctx.globalAlpha = 1; }
        }
        // Muros y camino, fila por fila.
        var cWallR = lit([168, 160, 146], P), cWallL = lit([150, 154, 150], P), cBar = lit([206, 204, 196], P), cBarT = lit([230, 230, 224], P);
        var cAsph = lit([72, 72, 80], P), cSh = lit([92, 92, 98], P), cBeyond = lit([56, 56, 62], P), cLine = L([236, 236, 230], P), cYel = L([236, 194, 60], P);
        if (P.snowCover > 0.1) { cSh = mix(cSh, lit([236, 240, 248], P), P.snowCover * 0.8); cBarT = mix(cBarT, lit([240, 244, 252], P), P.snowCover); }
        var yTop = Math.min(Math.round(hy - (W - cx) * (3.2 - hc) / 12), Math.round(hy - cx * (3 - hc) / 20)) - 1, yEnd = w.yDash + w.dashB + 1;
        for (y = yTop; y <= yEnd; y++) {
            var d = y - hy;
            if (d <= 0) {
                // Arriba del horizonte solo se ve el muro alto de la derecha (y la orilla del de la izquierda).
                var xr = Math.round(cx + (-d) * 12 / (3.2 - hc));
                if (xr < W) { rect(ctx, xr, y, W - xr, 1, css(cWallR)); rect(ctx, xr, y, 1, 1, css(mix(cWallR, [255, 255, 255], 0.3))); }
                var xl = Math.round(cx - (-d) * 20 / (3 - hc));
                if (xl > 0) { rect(ctx, 0, y, xl, 1, css(cWallL)); rect(ctx, xl - 1, y, 1, 1, css(mix(cWallL, [255, 255, 255], 0.3))); }
                continue;
            }
            var s = d / hc;
            rect(ctx, 0, y, W, 1, css(cBeyond));
            var lw = Math.round(cx - d * 20 / hc);
            if (lw > 0) rect(ctx, 0, y, lw, 1, css(cWallL));
            var rw = Math.round(cx + d * 12 / hc);
            if (rw < W) rect(ctx, rw, y, W - rw, 1, css(cWallR));
            // Barrera central (cara y lomo) y barrera derecha.
            var b0 = Math.round(cx - d * 6.5 / (hc - 0.8)), b1 = Math.round(cx - d * 6.5 / hc), bt = Math.round(cx - d * 6.8 / (hc - 0.8));
            rect(ctx, bt, y, b0 - bt, 1, css(cBarT));
            rect(ctx, b0, y, b1 - b0, 1, css(cBar));
            rect(ctx, b1 - Math.max(1, Math.round(s * 0.12)), y, Math.max(1, Math.round(s * 0.12)), 1, css(mul(cBar, 0.7)));
            var r0 = Math.round(cx + d * 8 / hc), r1 = Math.round(cx + d * 8 / (hc - 0.9)), rt = Math.round(cx + d * 8.3 / (hc - 0.9));
            rect(ctx, r0, y, r1 - r0, 1, css(mul(cBar, 0.92)));
            rect(ctx, r1, y, rt - r1, 1, css(cBarT));
            // Acotamientos y carriles.
            rect(ctx, b1, y, Math.round(cx - 5.25 * s) - b1, 1, css(cSh));
            rect(ctx, Math.round(cx + 5.25 * s), y, r0 - Math.round(cx + 5.25 * s), 1, css(cSh));
            rect(ctx, Math.round(cx - 5.25 * s), y, Math.round(10.5 * s), 1, css(cAsph));
            var lwid = Math.max(1, Math.round(0.15 * s));
            rect(ctx, Math.round(cx - 5.25 * s), y, lwid, 1, cYel);
            rect(ctx, Math.round(cx + 5.25 * s) - lwid, y, lwid, 1, cLine);
        }
        // Asfalto mojado: reflejo del cielo en franjas.
        if (P.rain > 0.3) {
            ctx.globalAlpha = 0.12 * P.rain;
            for (y = hy + 2; y < w.yHood; y += 4) { var ss = (y - hy) / hc; rect(ctx, Math.round(cx - 5 * ss), y, Math.round(10 * ss), 1, css(P.hor)); }
            ctx.globalAlpha = 1;
        }
        // Nuestros faros alumbran el camino de enfrente.
        if (lightsOn(P)) {
            ctx.fillStyle = "#fff0c0";
            for (y = w.yHood - 1; y > hy + 6; y -= 2) {
                var dd = y - hy, ww = Math.round(dd / hc * 2.2), k = clamp((dd - 6) / (w.yHood - hy), 0, 1);
                ctx.globalAlpha = 0.12 * Math.sqrt(k) * clamp(P.night * 1.4, 0.3, 1);
                ctx.fillRect(cx - ww, y, ww * 2, 2);
            }
            ctx.globalAlpha = 1;
        }
    }

    // ---------- interior (primer plano fijo) ----------

    function fwIntCols(P) {
        return { dash: lit([62, 58, 66], P), dashL: lit([92, 88, 98], P), dashD: lit([44, 42, 50], P), liner: lit([150, 144, 136], P),
            linerD: lit([124, 118, 112], P), pillar: lit([96, 92, 92], P), trim: lit([120, 118, 126], P) };
    }

    // Tablero: filas desde su borde curvo hasta abajo, entre x0 y x1.
    function fwPaintDash(ctx, w, P, x0, x1) {
        var C = fwIntCols(P), W = w.W, H = w.H, cx = w.cx;
        for (var y = w.yDash; y < H; y++) {
            var half = y >= w.yDash + w.dashB ? W : Math.sqrt((y - w.yDash) / Math.max(1, w.dashB)) * W / 2;
            var a = Math.max(x0, Math.round(cx - half)), b = Math.min(x1, Math.round(cx + half));
            if (b <= a) continue;
            var depth = y - w.yDash, col = depth < 2 ? C.dashL : (depth < 6 ? C.dash : (depth < w.H * 0.1 ? mix(C.dash, C.dashD, 0.4) : C.dashD));
            rect(ctx, a, y, b - a, 1, css(col));
            // Borde de arriba más claro, siguiendo la curva.
            if (half < W) {
                var pa = Math.round(cx - Math.sqrt(Math.max(0, y - 1 - w.yDash) / Math.max(1, w.dashB)) * W / 2);
                if (pa > a) rect(ctx, a, y, Math.min(pa, b) - a, 1, css(C.dashL));
                var pb = Math.round(cx + Math.sqrt(Math.max(0, y - 1 - w.yDash) / Math.max(1, w.dashB)) * W / 2);
                if (pb < b) rect(ctx, Math.max(pb, a), y, b - Math.max(pb, a), 1, css(C.dashL));
            }
        }
    }

    function frontAutopista(ctx, w, P) {
        var W = w.W, H = w.H, cx = w.cx, C = fwIntCols(P), y, i, night = P.night > 0.4;
        // Techo con su costura.
        rect(ctx, 0, 0, W, w.yRoof, css(C.liner));
        rect(ctx, 0, w.yRoof - 2, W, 1, css(C.linerD));
        rect(ctx, 0, w.yRoof - 1, W, 1, css(mul(C.liner, 0.7)));
        // Postes del parabrisas, angostos arriba y anchos abajo.
        var pw0 = Math.max(3, Math.round(W * 0.06)), pw1 = Math.max(2, Math.round(W * 0.012));
        for (y = 0; y < w.yDash + w.dashB; y++) {
            var u = clamp(y / w.yDash, 0, 1), pw = Math.round(pw0 + (pw1 - pw0) * u);
            rect(ctx, 0, y, pw, 1, css(C.pillar)); rect(ctx, pw - 1, y, 1, 1, css(mul(C.pillar, 0.75)));
            rect(ctx, W - pw, y, pw, 1, css(C.pillar)); rect(ctx, W - pw, y, 1, 1, css(mul(C.pillar, 0.75)));
        }
        // Espejo retrovisor (el vidrio es un hueco: lo pinta la vida).
        var M = w.mirror;
        rect(ctx, cx - 2, 0, 4, M.y, css(mul(C.dash, 1.1)));
        rect(ctx, M.x - 2, M.y - 2, M.w + 4, M.h + 4, css(C.dashD));
        rect(ctx, M.x - 2, M.y - 2, M.w + 4, 1, css(C.trim));
        ctx.clearRect(M.x, M.y, M.w, M.h);
        // Tablero, menos el hueco del volante (que se dibuja en la vida con las manos).
        fwPaintDash(ctx, w, P, 0, w.cock.x0);
        fwPaintDash(ctx, w, P, w.cock.x1, W);
        // Consola con el radio, ventilas y el botón de intermitentes.
        var Rd = w.radio, cxl = Rd.x - 8, cw = Rd.w + 16;
        rect(ctx, cxl, w.yDash + 4, cw, H - w.yDash - 4, css(mix(C.dash, C.dashD, 0.3)));
        rect(ctx, cxl, w.yDash + 4, cw, 1, css(C.dashL));
        rect(ctx, cxl, w.yDash + 4, 1, H, css(C.dashL));
        rect(ctx, cxl + cw - 1, w.yDash + 4, 1, H, css(C.dashD));
        for (i = 0; i < 2; i++) {
            var vx = cxl + 4 + i * Math.round(cw / 2), vw = Math.round(cw / 2) - 8;
            rect(ctx, vx, w.yDash + 7, vw, 6, css(C.dashD));
            for (y = 0; y < 3; y++) rect(ctx, vx, w.yDash + 8 + y * 2, vw, 1, css(C.trim));
        }
        rect(ctx, Rd.x - 3, Rd.y - 3, Rd.w + 6, Rd.h + 6, css(mul(C.dashD, 0.8)));
        rect(ctx, Rd.x - 3, Rd.y - 3, Rd.w + 6, 1, css(C.trim));
        ctx.clearRect(Rd.x, Rd.y, Rd.w, Rd.h);
        // Perillas del radio.
        var kn = css(C.trim);
        disc(ctx, Rd.x - 6, Rd.y + Math.round(Rd.h / 2), 2.5, kn); disc(ctx, Rd.x + Rd.w + 5, Rd.y + Math.round(Rd.h / 2), 2.5, kn);
        // Botones debajo del radio.
        for (i = 0; i < 5; i++) rect(ctx, Rd.x + 2 + i * Math.round((Rd.w - 4) / 5), Rd.y + Rd.h + 5, Math.max(3, Math.round(Rd.w / 7)), 3, css(C.dashL));
        // Guantera y una macetita con un cactus en el tablero.
        var gx = cx + Math.round(H * 0.3), gw = Math.round(H * 0.42);
        if (gx < W) {
            rect(ctx, gx, w.yDash + Math.round(H * 0.08), gw, 1, css(C.dashD));
            rect(ctx, gx, w.yDash + Math.round(H * 0.17), gw, 1, css(C.dashD));
            rect(ctx, gx + Math.round(gw / 2) - 4, w.yDash + Math.round(H * 0.1), 8, 2, css(C.trim));
        }
        var px = cx + Math.round(H * 0.42), py = fwDashY(w, px) + 1;
        if (px < W - 8) {
            rect(ctx, px - 3, py - 4, 7, 4, L([200, 110, 80], P)); rect(ctx, px - 4, py - 5, 9, 1, L([176, 96, 70], P));
            var cg = L([80, 150, 90], P);
            rect(ctx, px - 1, py - 11, 3, 6, cg); rect(ctx, px - 3, py - 9, 1, 3, cg); rect(ctx, px - 2, py - 7, 1, 1, cg); rect(ctx, px + 3, py - 10, 1, 3, cg); rect(ctx, px + 2, py - 8, 1, 1, cg);
            rect(ctx, px, py - 12, 1, 1, L([240, 120, 170], P));
        }
        if (night) {
            // Luz tenue del tablero.
            ctx.globalAlpha = 0.06;
            rect(ctx, cxl, w.yDash + 4, cw, H - w.yDash - 4, "#ffb060");
            ctx.globalAlpha = 1;
        }
    }

    // ---------- vida ----------

    // Auto visto por detrás (o de frente si front) a s pixeles por metro, con base en (x, yg).
    function fwDrawCar(ctx, w, v, x, yg, s, P, t, front, clipL) {
        var K = FW_KINDS[v.kind], bw = Math.max(2, Math.round(K.w * s)), bh = Math.max(2, Math.round(K.h * s));
        var x0 = Math.round(x - bw / 2), y0 = Math.round(yg) - bh, yb = Math.round(yg), belt = Math.max(1, Math.round(K.belt * s));
        var night = P.night > 0.4, on = lightsOn(P);
        if (v.cP !== P) {
            v.cP = P;
            var c = lit(v.col, P), c2 = lit(v.col2 || [230, 230, 226], P);
            v.cc = { b: css(c), d: css(mul(c, 0.72)), l: css(mix(c, [255, 255, 255], 0.25)), g: night ? "#1c2034" : css(mix(lit([70, 90, 120], P), P.hor, 0.15)),
                k: L([30, 30, 36], P), s: css(c2), sd: css(mul(c2, 0.8)), w: L([230, 230, 224], P), sk: L([200, 150, 110], P) };
        }
        var C = v.cc;
        function R2(xx, yy, ww, hh, col) {
            if (clipL) {
                var ymax = w.hy + (w.hc - 0.8) / 6.5 * (w.cx - (xx + ww));
                if (yy >= ymax) return;
                hh = Math.min(hh, Math.ceil(ymax - yy));
            }
            if (ww > 0 && hh > 0) rect(ctx, xx, yy, ww, hh, col);
        }
        // Sombra y llantas.
        var tw = Math.max(1, Math.round(0.32 * s)), th = Math.max(1, Math.round(0.3 * s));
        R2(x0 + 1, yb - th, tw, th, C.k); R2(x0 + bw - 1 - tw, yb - th, tw, th, C.k);
        if (v.kind === "moto") {
            // Moto con su piloto de espaldas.
            var mw = Math.max(1, Math.round(0.22 * s));
            R2(Math.round(x - mw / 2), yb - Math.round(0.65 * s), mw, Math.round(0.65 * s), C.k);
            R2(Math.round(x - bw / 2), yb - Math.round(1.05 * s), bw, Math.max(1, Math.round(0.45 * s)), L(v.ink || [40, 44, 60], P));
            R2(Math.round(x - bw / 2) + Math.round(0.1 * s), yb - Math.round(1.45 * s), Math.max(1, bw - Math.round(0.2 * s)), Math.max(1, Math.round(0.42 * s)), front ? C.w : C.b);
            if (s > 6) R2(Math.round(x - 0.1 * s), yb - Math.round(1.32 * s), Math.max(1, Math.round(0.2 * s)), 1, "#20243a");
            var ml = front ? "#fff6d8" : (v.brake > 0 ? "#ff3020" : "#d02a20");
            R2(Math.round(x) - 1, yb - Math.round(0.75 * s), Math.max(1, Math.round(0.18 * s)), Math.max(1, Math.round(0.12 * s)), on || !front ? ml : C.w);
            return;
        }
        // Carrocería: parte baja ancha y cabina más angosta.
        R2(x0, yb - belt - th + 1, bw, belt, v.kind === "truck" ? C.s : C.b);
        var cw = Math.max(1, Math.round(bw * K.cab)), cx0 = x0 + Math.round((bw - cw) / 2), ch = bh - belt - th + 1;
        if (v.kind === "truck") {
            // Caja del tráiler: puertas, franjas reflejantes y defensa.
            R2(x0, y0, bw, bh - th, C.s);
            R2(x0, y0, bw, 1, C.sd);
            if (s > 3) R2(Math.round(x), y0 + 1, 1, bh - th - 2, C.sd);
            if (s > 4) { R2(x0, yb - th - Math.round(0.55 * s), bw, 1, "#d84030"); R2(x0, yb - th - Math.round(0.55 * s) + 1, bw, 1, "#f0f0f0"); }
        } else if (ch > 0) {
            var cr = s > 10 ? 2 : (s > 5 ? 1 : 0);
            R2(cx0 + cr, y0, cw - cr * 2, 1, C.b);
            R2(cx0 + (cr > 1 ? 1 : 0), y0 + 1, cw - (cr > 1 ? 2 : 0), ch - 1, C.b);
            if (s > 3) {
                var gi = s > 10 ? 2 : 1;
                R2(cx0 + gi, y0 + gi, cw - gi * 2, Math.max(1, ch - gi), C.g);
                if (s > 8) { R2(cx0 + gi + 1, y0 + gi, Math.max(1, Math.round(cw * 0.25)), 1, C.l); R2(cx0 + gi + 1, y0 + gi + 1, Math.max(1, Math.round(cw * 0.12)), 1, C.l); }
            }
            if (v.kind === "bus" && s > 3) R2(x0, yb - belt - th + 1, bw, Math.max(1, Math.round(0.3 * s)), C.s);
            // Cabezas de los pasajeros por el vidrio de atrás.
            if (!front && s > 7 && v.kind !== "bus") {
                var hr = Math.max(1, Math.round(0.14 * s)), hc2 = night ? "#0c0e18" : L([40, 40, 52], P);
                disc(ctx, cx0 + Math.round(cw * 0.3), y0 + Math.round(ch * 0.55), hr, hc2);
                if (v.seed % 3) disc(ctx, cx0 + Math.round(cw * 0.7), y0 + Math.round(ch * 0.6), hr, hc2);
            }
            if (v.kind === "taxi" && s > 3) R2(Math.round(x) - Math.max(1, Math.round(0.25 * s)), y0 - Math.max(1, Math.round(0.15 * s)), Math.max(2, Math.round(0.5 * s)), Math.max(1, Math.round(0.15 * s)), "#fff0a0");
        }
        R2(x0, y0 + (v.kind === "truck" ? 0 : 0), bw, 1, v.kind === "truck" ? C.sd : C.l);
        // Defensa, placa y escape; las esquinas de la carrocería, redondeadas de cerca.
        var by = yb - th - Math.max(1, Math.round(0.2 * s));
        R2(x0, by, bw, Math.max(1, Math.round(0.14 * s)), C.d);
        if (s > 9 && v.kind !== "truck") {
            R2(x0, yb - belt - th + 1, bw, 1, C.l);
            R2(x0 + Math.round(bw * 0.2), by + Math.max(1, Math.round(0.14 * s)), Math.max(1, Math.round(0.12 * s)), Math.max(1, Math.round(0.08 * s)), C.k);
        }
        if (s > 7) R2(Math.round(x - 0.26 * s), by - Math.round(0.24 * s), Math.round(0.52 * s), Math.max(1, Math.round(0.12 * s)), C.w);
        // Luces: calaveras rojas (más fuertes al frenar) o faros de frente.
        var lw = Math.max(1, Math.round(0.28 * s)), lh = Math.max(1, Math.round(0.13 * s)), ly = yb - th - Math.round((v.kind === "truck" ? 0.35 : 0.62) * s);
        var lc = front ? (on ? "#fffbe0" : C.w) : (v.brake > 0 || v.haz > 0 && blinkOn(t) ? "#ff3a24" : (on ? "#e02a22" : L([170, 40, 40], P)));
        if (v.blink > 0 && !front && blinkOn(t)) lc = "#ffb020";
        R2(x0, ly, lw, lh, lc); R2(x0 + bw - lw, ly, lw, lh, v.haz > 0 && blinkOn(t) && !front ? "#ffb020" : lc);
        if ((on || v.brake > 0) && !clipL) {
            ctx.globalAlpha = front ? 0.3 : (v.brake > 0 ? 0.4 : 0.25);
            var gl = Math.max(1, Math.round(lw * 0.8));
            rect(ctx, x0 - gl, ly - gl, lw + gl * 2, lh + gl * 2, front ? "#fff0c0" : "#ff4030");
            rect(ctx, x0 + bw - lw - gl, ly - gl, lw + gl * 2, lh + gl * 2, front ? "#fff0c0" : "#ff4030");
            // Reflejo de las calaveras en el asfalto mojado.
            if (P.rain > 0.3 && !front) {
                ctx.globalAlpha = 0.18;
                rect(ctx, x0, yb, lw, Math.round(0.7 * s), "#ff4030"); rect(ctx, x0 + bw - lw, yb, lw, Math.round(0.7 * s), "#ff4030");
            }
            ctx.globalAlpha = 1;
        } else if (front && on && clipL) {
            ctx.globalAlpha = 0.35;
            var g2 = Math.max(1, Math.round(lw * 0.7));
            R2(x0 - g2, ly - g2, lw + g2 * 2, lh + g2 * 2, "#fff0c0"); R2(x0 + bw - lw - g2, ly - g2, lw + g2 * 2, lh + g2 * 2, "#fff0c0");
            ctx.globalAlpha = 1;
        }
    }

    // Poste doble del camellón: brazos sobre los dos sentidos, lámpara encendida de noche.
    function fwDrawLamp(ctx, w, z, P, night) {
        var s = w.F / z, X = -6.8, x = Math.round(fwX(w, X, z)), yb = Math.round(fwY(w, 0.8, z)), yt = Math.round(fwY(w, 9.5, z));
        var pw = Math.max(1, Math.round(0.22 * s)), col = L([120, 124, 132], P), colD = L([90, 94, 104], P);
        rect(ctx, x - Math.floor(pw / 2), yt, pw, yb - yt, col);
        if (pw > 2) rect(ctx, x - Math.floor(pw / 2) + pw - 1, yt, 1, yb - yt, colD);
        var armR = Math.round(fwX(w, -4.4, z)), armL = Math.round(fwX(w, -9.2, z)), ay = Math.round(fwY(w, 9.3, z)), ah = Math.max(1, Math.round(0.15 * s));
        rect(ctx, x, ay, armR - x, ah, col); rect(ctx, armL, ay, x - armL, ah, col);
        var hw = Math.max(1, Math.round(0.7 * s)), hh = Math.max(1, Math.round(0.22 * s));
        rect(ctx, armR - hw, ay + ah, hw, hh, colD); rect(ctx, armL, ay + ah, hw, hh, colD);
        if (night) {
            rect(ctx, armR - hw, ay + ah + hh - 1, hw, 1, "#ffe9b0"); rect(ctx, armL, ay + ah + hh - 1, hw, 1, "#ffe9b0");
            var gr = Math.max(1, Math.round(0.55 * s));
            ctx.globalAlpha = 0.18;
            disc(ctx, armR - hw / 2, ay + ah + hh, gr * 2, "#ffcf70"); disc(ctx, armL + hw / 2, ay + ah + hh, gr * 2, "#ffcf70");
            ctx.globalAlpha = 0.35;
            disc(ctx, armR - hw / 2, ay + ah + hh, gr, "#ffe6a8"); disc(ctx, armL + hw / 2, ay + ah + hh, gr, "#ffe6a8");
            ctx.globalAlpha = 1;
        }
    }
    // Charco de luz de cada poste sobre el asfalto.
    function fwDrawPool(ctx, w, z, P) {
        var s = w.F / z, x = Math.round(fwX(w, -3.6, z)), y = Math.round(fwY(w, 0, z));
        if (y > w.yHood + 6) return;
        ctx.globalAlpha = 0.1 * P.night;
        ell(ctx, x, y, Math.max(2, 3.6 * s), Math.max(1, 1.2 * s * (s / (s + 6))), "#ffd890");
        ctx.globalAlpha = 1;
    }

    // Pórtico con señales verdes (rayas blancas sin letras y flechas).
    function fwDrawGantry(ctx, w, z, P, night) {
        var s = w.F / z, col = L([150, 154, 162], P), colD = L([110, 114, 124], P);
        var pw = Math.max(1, Math.round(0.35 * s)), ytop = Math.round(fwY(w, 7, z));
        var xl = Math.round(fwX(w, -6.6, z)), xr = Math.round(fwX(w, 7.8, z));
        rect(ctx, xl - pw, ytop, pw, Math.round(fwY(w, 0.8, z)) - ytop, col);
        rect(ctx, xr, ytop, pw, Math.round(fwY(w, 0.9, z)) - ytop, col);
        var bh = Math.max(1, Math.round(0.4 * s));
        rect(ctx, xl - pw, ytop, xr - xl + pw * 2, bh, colD);
        if (s > 6) for (var tx = xl; tx < xr; tx += Math.max(3, Math.round(0.8 * s))) rect(ctx, tx, ytop + bh, 1, Math.max(1, Math.round(0.3 * s)), colD);
        var panels = [[-5.2, -0.9, [40, 120, 70]], [0.7, 5.0, [40, 120, 70]]];
        if (Math.floor(z / 7) % 2) panels.push([5.6, 7.4, [40, 80, 150]]);
        for (var i = 0; i < panels.length; i++) {
            var p = panels[i], a = Math.round(fwX(w, p[0], z)), b = Math.round(fwX(w, p[1], z)), y0 = Math.round(fwY(w, 6.6, z)), y1 = Math.round(fwY(w, 4.6, z));
            var pc = lit(p[2], P);
            rect(ctx, a, y0, b - a, y1 - y0, css(pc));
            if (s > 2.5) {
                var wt = night ? "#e8f0e8" : L([240, 240, 236], P);
                rect(ctx, a + 1, y0 + 1, b - a - 2, 1, wt); rect(ctx, a + 1, y1 - 2, b - a - 2, 1, wt);
                rect(ctx, a + 1, y0 + 1, 1, y1 - y0 - 2, wt); rect(ctx, b - 2, y0 + 1, 1, y1 - y0 - 2, wt);
                var lh = Math.max(1, Math.round(0.22 * s)), gap = Math.max(2, Math.round(0.5 * s));
                for (var r = 0; r < 2; r++) {
                    var ly = y0 + Math.round(0.5 * s) + r * gap, len = Math.round((b - a) * (r ? 0.45 : 0.7) * (0.8 + hash2(i, r + Math.floor(z / 300)) * 0.3));
                    if (ly + lh < y1 - Math.round(0.7 * s)) rect(ctx, a + Math.round(0.4 * s), ly, len, lh, wt);
                }
                // Flecha hacia abajo.
                var ax = Math.round((a + b) / 2), ay = y1 - Math.round(0.75 * s), aw = Math.max(1, Math.round(0.12 * s));
                if (s > 5) {
                    rect(ctx, ax - Math.floor(aw / 2), ay - Math.round(0.35 * s), aw, Math.round(0.35 * s), wt);
                    for (var k = 0; k < Math.round(0.25 * s); k++) rect(ctx, ax - Math.round(0.25 * s) + k, ay + k - 1, Math.max(1, Math.round(0.5 * s) - k * 2), 1, wt);
                }
            }
            if (night && s > 2) { ctx.globalAlpha = 0.12; rect(ctx, a, y0, b - a, y1 - y0, "#fffbe0"); ctx.globalAlpha = 1; }
        }
    }

    // Sombra del puente en el asfalto.
    function fwBridgeShadow(ctx, w, z, P) {
        var y0 = Math.round(fwY(w, 0, z + 6)), y1 = Math.min(Math.round(fwY(w, 0, Math.max(z, 1))), w.yHood + w.hoodA);
        if (y1 <= y0) return;
        ctx.globalAlpha = 0.28 * P.amb;
        for (var y = y0; y < y1; y++) { var s = (y - w.hy) / w.hc; rect(ctx, Math.round(w.cx - 8 * s), y, Math.round(16 * s), 1, "#101018"); }
        ctx.globalAlpha = 1;
    }

    // Puente peatonal que cruza la autopista, con gente que va y viene (y a veces una bici).
    function fwDrawBridge(ctx, w, z, n, P, t, night) {
        var s = w.F / z, W = w.W, yt = Math.round(fwY(w, 6.4, z)), yb = Math.round(fwY(w, 5.4, z)), yr = Math.round(fwY(w, 7.5, z));
        if (yb < -4) return;
        var deck = L([170, 168, 160], P), deckD = L([126, 124, 120], P), rail = L([90, 110, 140], P);
        rect(ctx, 0, yt, W, Math.max(1, yb - yt), deck);
        rect(ctx, 0, yb, W, Math.max(1, Math.round(0.15 * s)), deckD);
        rect(ctx, 0, yr, W, Math.max(1, Math.round(0.1 * s)), rail);
        var step2 = Math.max(2, Math.round(1.2 * s));
        for (var x = pmod(Math.round(w.cx), step2); x < W; x += step2) rect(ctx, x, yr, Math.max(1, Math.round(0.08 * s)), yt - yr, rail);
        // Columnas en el camellón y junto al muro.
        var cw = Math.max(1, Math.round(0.9 * s));
        [[-6.8, 0.8], [8.6, 0.9]].forEach(function (c) {
            var cx2 = Math.round(fwX(w, c[0], z)), y2 = Math.round(fwY(w, c[1], z));
            rect(ctx, cx2 - (cw >> 1), yb, cw, y2 - yb, deck);
            rect(ctx, cx2 + (cw >> 1) - 1, yb, 1, y2 - yb, deckD);
        });
        if (night) for (x = pmod(Math.round(w.cx), step2 * 4); x < W; x += step2 * 4) { rect(ctx, x, yr - 1, 1, 1, "#ffe6a0"); ctx.globalAlpha = 0.2; rect(ctx, x - 1, yr, 3, 2, "#ffe6a0"); ctx.globalAlpha = 1; }
        // Peatones: van y vienen sobre el puente.
        var ph = s * 1.7;
        if (ph < 4) return;
        for (var i = 0; i < 4; i++) {
            if (hash2(n, i) < 0.35) continue;
            var dir = hash2(n, i + 10) < 0.5 ? 1 : -1, sp = 0.9 + hash2(n, i + 20) * 0.7, X = ((hash2(n, i + 30) * 40 + dir * sp * t) % 40 + 40) % 40 - 20;
            var px = Math.round(fwX(w, X, z)), hw = Math.max(1, Math.round(0.22 * s)), top = yt - Math.round(ph);
            var shirt = L(rgb(TOPS[Math.floor(hash2(n, i + 40) * TOPS.length)]), P), skin = L(rgb(SKINS[Math.floor(hash2(n, i + 50) * SKINS.length)]), P), pants = L([50, 54, 76], P);
            var leg = Math.floor(t * 4 + i) % 2, lh = Math.max(1, Math.round(ph * 0.45));
            rect(ctx, px - hw, yt - lh, Math.max(1, hw - (leg ? 0 : 1)), lh, pants); rect(ctx, px + (leg ? 1 : 0), yt - lh, Math.max(1, hw - (leg ? 1 : 0)), lh, pants);
            rect(ctx, px - hw, top + Math.round(ph * 0.2), hw * 2, Math.max(1, Math.round(ph * 0.38)), shirt);
            rect(ctx, px - Math.max(1, hw - 1), top, Math.max(1, (hw - 1) * 2 || 1), Math.max(1, Math.round(ph * 0.2)), skin);
            if (ph > 9) rect(ctx, px - Math.max(1, hw - 1), top, Math.max(1, (hw - 1) * 2 || 1), 1, L(rgb(HAIRS[Math.floor(hash2(n, i + 60) * HAIRS.length)]), P));
        }
    }

    // Árboles detrás del muro derecho: solo se ve lo que asoma arriba del muro.
    function fwDrawTrees(ctx, w, P) {
        var off = pmod(w.odoM, w.treePer), slope = (3.2 - w.hc) / 12, W = w.W, cx = w.cx;
        for (var i = 0; i < w.trees.length; i++) {
            var T = w.trees[i], z = pmod(T.z - off, w.treePer);
            if (z < 30 || z > 260) continue;
            var s = w.F / z, x = Math.round(fwX(w, T.X, z));
            if (x - 3 * s > W) continue;
            var cy = Math.round(fwY(w, T.h - T.r, z)), rr = T.r * s;
            var c = css(lit(T.c, P)), cd = css(mul(lit(T.c, P), 0.75)), top = Math.round(cy - rr);
            for (var y = top; y <= Math.round(cy + rr); y++) {
                var dy = (y - cy) / rr, hw = rr * Math.sqrt(Math.max(0, 1 - dy * dy)) * (1 + 0.15 * Math.sin(y * 1.7 + i));
                var a = Math.round(x - hw), b = Math.round(x + hw), lim = Math.floor(cx + (w.hy - y) / slope);
                if (y >= w.hy) break;
                b = Math.min(b, lim);
                if (b > a) { rect(ctx, a, y, b - a, 1, dy > 0.2 ? cd : c); if (s > 4 && dy < -0.3) rect(ctx, a + Math.round(hw * 0.4), y, Math.max(1, Math.round(hw * 0.5)), 1, css(mix(lit(T.c, P), [200, 230, 150], 0.2))); }
            }
        }
    }

    // Juntas de los muros, reflejantes y rayas: todo lo que corre por el piso o los muros.
    function fwDrawGround(ctx, w, P, night) {
        var off = w.odoM, W = w.W, i, z;
        // Rayas discontinuas entre carriles (3 m de raya, 9 de hueco).
        var lc = L([236, 236, 230], P);
        for (var k = 0; k < 30; k++) {
            var z0 = k * 12 - pmod(off, 12) + 1, z1 = z0 + 3;
            if (z1 < w.zMin * 0.9) continue;
            var ya = Math.round(fwY(w, 0, z1)), yb2 = Math.min(Math.round(fwY(w, 0, Math.max(z0, 0.5))), w.yHood + w.hoodA);
            if (ya >= yb2) { if (ya - w.hy < 1) break; ya = yb2 - 1; }
            ctx.fillStyle = lc;
            for (var y = ya; y < yb2; y++) {
                var s = (y - w.hy) / w.hc, lw = Math.max(1, Math.round(0.15 * s));
                ctx.fillRect(Math.round(w.cx - 1.75 * s) - (lw >> 1), y, lw, 1);
                ctx.fillRect(Math.round(w.cx + 1.75 * s) - (lw >> 1), y, lw, 1);
            }
        }
        // Juntas de dilatación a lo ancho del camino y parches del asfalto en los carriles.
        var jd = L([52, 52, 58], P), pl = L([88, 88, 96], P);
        for (k = 0; k < 10; k++) {
            z = k * 30 - pmod(off, 30) + 2;
            if (z < w.zMin * 0.8) continue;
            var sj = w.F / z, yj = Math.round(fwY(w, 0, z));
            if (yj - w.hy < 2) break;
            rect(ctx, Math.round(w.cx - 5.25 * sj), yj, Math.round(10.5 * sj), Math.max(1, Math.round(0.08 * sj)), jd);
        }
        for (k = 0; k < 40; k++) {
            z = k * 7 - pmod(off, 7) + 1 + hash2(k + Math.floor(off / 280) * 40, 3) * 5;
            if (z < w.zMin * 0.8) continue;
            var sp = w.F / z, yp = Math.round(fwY(w, 0, z)), X = (hash2(k + Math.floor(off / 280) * 40, 9) - 0.5) * 9.5;
            if (yp - w.hy < 3) continue;
            if (Math.abs(Math.abs(X) - 1.75) < 0.3) continue;
            rect(ctx, Math.round(fwX(w, X, z)), yp, Math.max(1, Math.round((0.4 + hash2(k, 4) * 1.2) * sp)), Math.max(1, Math.round(0.05 * sp)), hash2(k, 7) < 0.6 ? jd : pl);
        }
        // Juntas de las barreras y del muro derecho (cada 6 m) y reflejantes ámbar.
        var jc = L([150, 150, 146], P), ref = night ? "#ffb840" : L([220, 150, 50], P);
        for (k = 0; k < 24; k++) {
            z = k * 6 - pmod(off, 6) + 0.5;
            if (z < w.zMin * 0.6) continue;
            var s2 = w.F / z;
            var xl = Math.round(fwX(w, -6.5, z)), yt = Math.round(fwY(w, 0.8, z)), yb3 = Math.round(fwY(w, 0, z));
            if (xl >= 0) rect(ctx, xl, yt, 1, yb3 - yt, jc);
            var xr = Math.round(fwX(w, 8, z)), yt2 = Math.round(fwY(w, 0.9, z)), xw = Math.round(fwX(w, 12, z)), ytw = Math.round(fwY(w, 3.2, z)), ybw = Math.round(fwY(w, 0, z));
            if (xr < W) rect(ctx, xr, yt2, 1, yb3 - yt2, jc);
            if (xw < W && k % 2 === 0) rect(ctx, xw, ytw, 1, Math.min(ybw, Math.round(w.hy + (xw - w.cx) * (w.hc - 0.9) / 8.3)) - ytw, jc);
            var xw2 = Math.round(fwX(w, -20, z)), ytw2 = Math.round(fwY(w, 3, z));
            if (xw2 >= 0 && k % 2 === 1) rect(ctx, xw2, ytw2, 1, Math.min(Math.round(fwY(w, 0, z)), Math.round(w.hy + (w.cx - xw2) * (w.hc - 0.8) / 6.8)) - ytw2, jc);
            if (k % 3 === 0) {
                var rs = Math.max(1, Math.round(0.12 * s2));
                rect(ctx, xl - rs, yt - rs, rs, rs, ref);
                rect(ctx, xr, yt2 - rs, rs, rs, ref);
            }
        }
    }

    function lifeAutopista(ctx, w, P, t) {
        var W = w.W, i, night = P.night > 0.4;
        fwDrawTrees(ctx, w, P);
        fwDrawGround(ctx, w, P, night);
        // Lo que tiene profundidad se ordena de lejos a cerca: autos, postes y pórticos.
        var items = [], z, k;
        for (k = 0; k < 9; k++) {
            z = k * 45 - pmod(w.odoM + 20, 45) + 2;
            if (z > w.zMin * 0.5) items.push({ z: z, t: "lamp" });
        }
        z = 380 - pmod(w.odoM, 380);
        if (z > 3) items.push({ z: z, t: "gantry" });
        z = 830 - pmod(w.odoM + 400, 830);
        if (z > 2) { items.push({ z: z, t: "bridge", n: Math.floor((w.odoM + 400) / 830) }); fwBridgeShadow(ctx, w, z, P); }
        for (i = 0; i < w.fw.length; i++) if (w.fw[i].z > 2.5) items.push({ z: w.fw[i].z, t: "car", v: w.fw[i] });
        for (i = 0; i < w.onc.length; i++) items.push({ z: w.onc[i].z, t: "onc", v: w.onc[i] });
        items.sort(function (a, b) { return b.z - a.z; });
        if (night) for (k = 0; k < 9; k++) { z = k * 45 - pmod(w.odoM + 20, 45) + 2; if (z > 3) fwDrawPool(ctx, w, z, P); }
        for (i = 0; i < items.length; i++) {
            var it = items[i], fa = clamp(1 - P.fog * clamp(it.z / 120, 0, 1), 0.08, 1);
            if (fa < 1) ctx.globalAlpha = fa;
            if (it.t === "lamp") fwDrawLamp(ctx, w, it.z, P, night);
            else if (it.t === "gantry") fwDrawGantry(ctx, w, it.z, P, night);
            else if (it.t === "bridge") fwDrawBridge(ctx, w, it.z, it.n, P, t, night);
            else {
                var v = it.v, s = w.F / it.z;
                fwDrawCar(ctx, w, v, fwX(w, v.X, it.z), fwY(w, 0, it.z), s, P, t, it.t === "onc", it.t === "onc");
            }
            ctx.globalAlpha = 1;
        }
        fwDrawHood(ctx, w, P, t);
        fwDrawWipers(ctx, w, P);
        fwDrawGlass(ctx, w, P);
        fwDrawDice(ctx, w, P, t);
        fwDrawMirror(ctx, w, P, t);
        fwDrawRadio(ctx, w, P, t);
        fwDrawCockpit(ctx, w, P, t);
    }

    // Cofre del auto propio, con el reflejo del cielo y nieve si cae.
    function fwDrawHood(ctx, w, P, t) {
        var W = w.W, cx = w.cx, c = lit(w.carCol, P), y;
        if (P.snowCover > 0.1) c = mix(c, lit([236, 240, 248], P), P.snowCover * 0.85);
        var hl = css(mix(c, mix(P.mid, [255, 255, 255], 0.3), 0.35)), cb = css(c), cd = css(mul(c, 0.78));
        for (y = w.yHood; y < w.yDash + w.dashB + 1; y++) {
            var half = y >= w.yHood + w.hoodA ? W : Math.sqrt((y - w.yHood) / Math.max(1, w.hoodA)) * W / 2;
            var a = Math.max(0, Math.round(cx - half)), b = Math.min(W, Math.round(cx + half));
            rect(ctx, a, y, b - a, 1, y - w.yHood < 2 ? hl : (y - w.yHood < 6 ? cb : cd));
        }
        // Reflejo del cielo (o de las luces de la ciudad) sobre el cofre.
        ctx.globalAlpha = 0.3;
        rect(ctx, cx - Math.round(w.H * 0.3), w.yHood + 3, Math.round(w.H * 0.18), 1, css(mix(P.hor, [255, 255, 255], 0.4)));
        rect(ctx, cx - Math.round(w.H * 0.24), w.yHood + 4, Math.round(w.H * 0.1), 1, css(mix(P.hor, [255, 255, 255], 0.4)));
        ctx.globalAlpha = 1;
        // Claxon: ondas que salen del cofre.
        if (w.horn > 0) {
            var k = 1 - w.horn;
            ctx.globalAlpha = 0.8;
            for (var j = 0; j < 3; j++) {
                var r = Math.round((k * 2 + j) * w.H * 0.03) + 4;
                rect(ctx, cx - r, w.yHood - 4 - j * 3, r * 2, 1, L([255, 255, 255], P));
            }
            ctx.globalAlpha = 1;
        }
    }

    function fwDrawWipers(ctx, w, P) {
        var ph = w.wipe.ph, a = fwWipeAng(ph), L1 = w.wipeL, arm = L([30, 30, 36], P), blade = L([20, 20, 24], P);
        for (var j = 0; j < 2; j++) {
            var pv = w.wipers[j], ca = Math.cos(a), sa = Math.sin(a);
            pixLine(ctx, pv.x, pv.y, pv.x + ca * L1 * 0.45, pv.y - sa * L1 * 0.45, arm);
            pixLine(ctx, pv.x + ca * L1 * 0.4, pv.y - sa * L1 * 0.4 + 1, pv.x + ca * L1, pv.y - sa * L1 + 1, blade);
            pixLine(ctx, pv.x + ca * L1 * 0.4 + 1, pv.y - sa * L1 * 0.4, pv.x + ca * L1 + 1, pv.y - sa * L1, blade);
            pixLine(ctx, pv.x + ca * L1 * 0.4, pv.y - sa * L1 * 0.4, pv.x + ca * L1, pv.y - sa * L1, arm);
        }
    }

    function fwDrawGlass(ctx, w, P) {
        if (!w.glass.length) return;
        var hi = css(mix(P.hor, [255, 255, 255], 0.6)), lo = css(mul(mix(P.hor, P.mid, 0.5), 0.6)), sn = L([244, 246, 252], P);
        for (var i = 0; i < w.glass.length; i++) {
            var g = w.glass[i], x = Math.round(g.x), y = Math.round(g.y);
            if (g.snow) { ctx.globalAlpha = 0.85 * g.r; rect(ctx, x, y, 2, 1, sn); rect(ctx, x, y + 1, 1, 1, sn); continue; }
            ctx.globalAlpha = 0.55 * g.r;
            rect(ctx, x, y, 2, 2, lo);
            ctx.globalAlpha = 0.8 * g.r;
            rect(ctx, x, y, 1, 1, hi);
            if (g.slide && g.life > 1.5) { ctx.globalAlpha = 0.3; rect(ctx, x, y - 3, 1, 3, hi); }
        }
        ctx.globalAlpha = 1;
    }

    // Dados de peluche colgados del espejo.
    function fwDrawDice(ctx, w, P, t) {
        var M = w.mirror, x0 = w.cx, y0 = M.y + M.h + 2, len = Math.round(w.H * 0.06), a = clamp(w.orn.a, -0.9, 0.9);
        var ex = x0 + Math.sin(a) * len, ey = y0 + Math.cos(a) * len;
        pixLine(ctx, x0, y0, ex, ey, L([230, 230, 226], P));
        var dc = L(w.dice, P), dd = L(mul(w.dice, 0.75), P), dot = w.dice[0] > 200 && w.dice[1] > 200 ? L([40, 40, 46], P) : L([250, 250, 246], P);
        var ds = Math.max(5, Math.round(w.H * 0.026));
        for (var i = 0; i < 2; i++) {
            var bx = Math.round(ex + (i ? 2 : -ds - 1) + Math.sin(a * 1.5) * 1), by = Math.round(ey + (i ? 3 : 0));
            pixLine(ctx, ex, ey, bx + (ds >> 1), by, L([230, 230, 226], P));
            rect(ctx, bx, by, ds, ds, dc); rect(ctx, bx + ds - 1, by + 1, 1, ds - 1, dd); rect(ctx, bx + 1, by + ds - 1, ds - 1, 1, dd);
            rect(ctx, bx + 1, by + 1, 1, 1, dot); rect(ctx, bx + ds - 3, by + ds - 3, 1, 1, dot); if (i) rect(ctx, bx + (ds >> 1) - 1, by + (ds >> 1) - 1, 1, 1, dot);
            if (!i) rect(ctx, bx + ds - 3, by + 1, 1, 1, dot);
        }
    }

    // Espejo: cielo y camino de atrás, el perro en el asiento y, a veces, los faros del que viene.
    function fwDrawMirror(ctx, w, P, t) {
        var M = w.mirror, x = M.x, y = M.y, i;
        var skyC = css(mix(P.mid, P.hor, 0.4)), roadC = L([66, 66, 74], P), inside = L([70, 64, 70], P);
        rect(ctx, x, y, M.w, M.h, skyC);
        var hz = y + Math.round(M.h * 0.45);
        rect(ctx, x, hz, M.w, M.h - (hz - y), roadC);
        // Ventana de atrás y asientos (el interior enmarca la vista).
        rect(ctx, x, y, M.w, 2, inside); rect(ctx, x, y + M.h - 3, M.w, 3, inside);
        rect(ctx, x, y, 3, M.h, inside); rect(ctx, x + M.w - 3, y, 3, M.h, inside);
        var mc = x + Math.round(M.w / 2);
        if (w.behind) {
            var bw = Math.round(M.w * 0.22), by = hz - 1;
            if (P.night > 0.35 || P.rain > 0.4) {
                rect(ctx, mc - Math.round(bw / 2), by, 2, 1, "#fffbe0"); rect(ctx, mc + Math.round(bw / 2) - 2, by, 2, 1, "#fffbe0");
                ctx.globalAlpha = 0.3; rect(ctx, mc - Math.round(bw / 2) - 1, by - 1, bw + 2, 3, "#fff0c0"); ctx.globalAlpha = 1;
            } else {
                rect(ctx, mc - Math.round(bw / 2), by - 3, bw, 3, L(w.behind.col, P)); rect(ctx, mc - Math.round(bw / 2) + 1, by - 3, bw - 2, 1, L([90, 120, 150], P));
            }
        }
        // El perro: orejas caídas, lengua de fuera; voltea y a veces ladra.
        var dx = x + Math.round(M.w * 0.72) + w.dog.look * 2, dyb = y + M.h - 3, dc = L([200, 150, 96], P), de = L([150, 100, 60], P);
        var up = w.dog.bark > 0 ? 1 : 0;
        rect(ctx, dx - 4, dyb - 9 - up, 9, 7, dc);
        rect(ctx, dx - 5, dyb - 8 - up, 2, 5, de); rect(ctx, dx + 4, dyb - 8 - up, 2, 5, de);
        rect(ctx, dx - 2, dyb - 7 - up, 1, 1, L([30, 24, 24], P)); rect(ctx, dx + 2, dyb - 7 - up, 1, 1, L([30, 24, 24], P));
        rect(ctx, dx - 1, dyb - 5 - up, 3, 2, L([226, 200, 160], P)); rect(ctx, dx, dyb - 5 - up, 1, 1, L([40, 30, 30], P));
        if (up || Math.floor(t * 3) % 2) rect(ctx, dx, dyb - 3 - up, 1, 2, L([230, 110, 120], P));
        // Brillo del vidrio.
        ctx.globalAlpha = 0.18;
        for (i = 0; i < 3; i++) rect(ctx, x + 6 + i * 2, y + 2 + i, 6, 1, "#ffffff");
        ctx.globalAlpha = 1;
    }

    // Radio: la hora, la estación y un ecualizador; tocarlo cambia de estación y de color.
    var FW_STATIONS = [[88, 9], [91, 3], [97, 7], [101, 1], [104, 5], [107, 9]];
    var FW_GLOW = [[255, 176, 70], [90, 230, 255], [140, 255, 140], [255, 120, 200]];
    function fwDigits(ctx, x, y, str, col) {
        ctx.fillStyle = col;
        for (var i = 0; i < str.length; i++) {
            var ch = str[i];
            if (ch === ".") { ctx.fillRect(x, y + 4, 1, 1); x += 2; continue; }
            if (ch === ":") { ctx.fillRect(x, y + 1, 1, 1); ctx.fillRect(x, y + 3, 1, 1); x += 2; continue; }
            var bits = DIGITS[+ch];
            for (var k = 0; k < 15; k++) if (bits[k] === "1") ctx.fillRect(x + k % 3, y + Math.floor(k / 3), 1, 1);
            x += 4;
        }
    }
    function fwDrawRadio(ctx, w, P, t) {
        var Rd = w.radio, gc = FW_GLOW[w.station % FW_GLOW.length], night = P.night > 0.4;
        var bg = night ? css(mul(gc, 0.14)) : L(mul(gc, 0.25), P), fg = night ? css(gc) : L(mix(gc, [255, 255, 255], 0.1), P);
        rect(ctx, Rd.x, Rd.y, Rd.w, Rd.h, bg);
        var ty = Rd.y + Math.max(1, Math.round((Rd.h - 5) / 2) - (Rd.h > 12 ? 2 : 0));
        if (w.radioMode === 0) {
            ctx.fillStyle = fg;
            var dots = clockDots(t, true);
            for (var i = 0; i < dots.length; i++) ctx.fillRect(Rd.x + 3 + dots[i][0], ty + dots[i][1], 1, 1);
        } else {
            var st = FW_STATIONS[w.station % FW_STATIONS.length];
            fwDigits(ctx, Rd.x + 3, ty, st[0] + "." + st[1], fg);
        }
        // Ecualizador a la derecha.
        var n = Math.max(3, Math.floor((Rd.w - 26) / 3)), ex = Rd.x + Rd.w - 2 - n * 3;
        for (i = 0; i < n; i++) {
            var hgt = 1 + Math.floor(hash2(i + w.station * 7, Math.floor(t * 6)) * (Rd.h - 3));
            rect(ctx, ex + i * 3, Rd.y + Rd.h - 1 - hgt, 2, hgt, fg);
        }
        // Botón de intermitentes (triángulo rojo) arriba del radio.
        var hzOn = w.hazard > 0 && blinkOn(t), bx = Rd.x + Math.round(Rd.w / 2) - 3, by = Rd.y - 9;
        rect(ctx, bx, by, 7, 5, L([50, 46, 52], P));
        rect(ctx, bx + 3, by + 1, 1, 1, hzOn ? "#ff5040" : L([200, 60, 50], P)); rect(ctx, bx + 2, by + 2, 3, 1, hzOn ? "#ff5040" : L([200, 60, 50], P)); rect(ctx, bx + 1, by + 3, 5, 1, hzOn ? "#ff5040" : L([200, 60, 50], P));
    }

    // Volante, manos y tablero detrás (horneado por paleta) con agujas e indicadores encima.
    function fwDrawCockpit(ctx, w, P, t) {
        var C = w.cock, Wl = w.wheel, cw = C.x1 - C.x0, ch = w.H - C.y0;
        if (!w.cockB) w.cockB = { cnv: null, P: null };
        var B = w.cockB;
        if (B.P !== P || !CAN) {
            var target = ctx;
            if (CAN) {
                if (!B.cnv) { B.cnv = document.createElement("canvas"); B.cnv.width = cw; B.cnv.height = ch; }
                target = B.cnv.getContext("2d");
                target.clearRect(0, 0, cw, ch);
                target.save(); target.translate(-C.x0, -C.y0);
            }
            fwPaintCockpit(target, w, P);
            if (CAN) { target.restore(); B.P = P; }
        }
        if (CAN) ctx.drawImage(B.cnv, C.x0, C.y0);
        // Agujas: velocímetro y tacómetro.
        var g = w.gauges, kmh = w.vm * 3.6, night = P.night > 0.4, nc = night ? "#ff7040" : L([230, 90, 60], P);
        var a1 = Math.PI * (1.25 - 1.5 * clamp(kmh / 200, 0, 1)), a2 = Math.PI * (1.25 - 1.5 * clamp(0.25 + kmh / 400 + Math.sin(t * 3) * 0.01, 0, 1));
        pixLine(ctx, g[0].x, g[0].y, g[0].x + Math.cos(a1) * g[0].r * 0.85, g[0].y - Math.sin(a1) * g[0].r * 0.85, nc);
        pixLine(ctx, g[1].x, g[1].y, g[1].x + Math.cos(a2) * g[1].r * 0.85, g[1].y - Math.sin(a2) * g[1].r * 0.85, nc);
        // Flechas de las intermitentes.
        if (w.hazard > 0 && blinkOn(t)) {
            rect(ctx, Wl.x - 3, g[0].y - g[0].r + 1, 2, 1, "#40ff70"); rect(ctx, Wl.x + 2, g[0].y - g[0].r + 1, 2, 1, "#40ff70");
        }
        // Manos al volante (a las diez y diez); los dedos tamborilean con la música.
        var Rw = Wl.r - 2, skin = L(w.skin || [214, 164, 124], P), sleeve = L(w.ink, P), beat = w.radioMode === 1 && Math.floor(t * 4) % 2;
        for (var j = 0; j < 2; j++) {
            var sg = j ? 1 : -1, ang = 0.95, hx = Math.round(Wl.x + sg * Math.sin(ang) * Rw), hy2 = Math.round(Wl.y - Math.cos(ang) * Rw);
            hy2 += Math.round(Math.sin(t * 0.4) * 1) * sg;
            // Antebrazo hacia abajo y afuera.
            var hs = Math.max(8, Math.round(w.H * 0.035));
            for (var r = 0; r < w.H - hy2; r++) rect(ctx, hx + sg * Math.round(r * 0.6) - hs + 1, hy2 + hs - 2 + r, hs * 2 - 2, 1, r === 0 ? L(mix(w.ink, [255, 255, 255], 0.3), P) : sleeve);
            rect(ctx, hx - hs + 2, hy2 + 1, hs * 2 - 4, hs - 2, skin);
            rect(ctx, hx - hs + 2, hy2 - 2 - (j && beat ? 1 : 0), hs * 2 - 5, 3, skin);
            for (var f = 0; f < 3; f++) rect(ctx, hx - hs + 3 + f * Math.round((hs * 2 - 6) / 3), hy2 - 2 - (j && beat ? 1 : 0), 1, 3, L(mul(w.skin || [214, 164, 124], 0.82), P));
            rect(ctx, hx + sg * (hs - 3), hy2 - 1, 2, hs - 2, L(mul(w.skin || [214, 164, 124], 0.88), P));
        }
    }

    function fwPaintCockpit(ctx, w, P) {
        var C = w.cock, Wl = w.wheel, night = P.night > 0.4;
        fwPaintDash(ctx, w, P, C.x0, C.x1);
        // Visera del tablero de instrumentos y dos carátulas.
        var gy = w.yDash + Math.round(w.H * 0.06), gr = Math.max(6, Math.round(w.H * 0.045));
        w.gauges = [{ x: Wl.x - Math.round(gr * 1.2), y: gy, r: gr }, { x: Wl.x + Math.round(gr * 1.2), y: gy, r: gr }];
        var vis = L([40, 38, 44], P);
        ell(ctx, Wl.x, gy - 1, gr * 2.6, gr * 1.3, vis);
        for (var i = 0; i < 2; i++) {
            var G = w.gauges[i];
            disc(ctx, G.x, G.y, G.r, L([26, 26, 32], P));
            disc(ctx, G.x, G.y, G.r - 1, night ? "#151820" : L([30, 30, 38], P));
            for (var k = 0; k <= 8; k++) {
                var a = Math.PI * (1.25 - 1.5 * k / 8), tx = Math.round(G.x + Math.cos(a) * (G.r - 2)), ty = Math.round(G.y - Math.sin(a) * (G.r - 2));
                rect(ctx, tx, ty, 1, 1, night ? (k > 6 && i ? "#ff5040" : "#ffb060") : L([220, 220, 220], P));
            }
            rect(ctx, G.x, G.y, 1, 1, L([120, 120, 130], P));
        }
        // Volante: solo se ve el arco de arriba y el centro con la bocina.
        var R = Wl.r, rim = L([34, 32, 38], P), rimL = L([70, 66, 74], P), H = w.H;
        for (var y = Wl.y - R; y < H; y++) {
            var dy = y - Wl.y, ox = Math.sqrt(Math.max(0, R * R - dy * dy)), ir = R - 5, ix = Math.abs(dy) < ir ? Math.sqrt(ir * ir - dy * dy) : 0;
            var a0 = Math.round(Wl.x - ox), a1 = Math.round(Wl.x - ix), b0 = Math.round(Wl.x + ix), b1 = Math.round(Wl.x + ox);
            if (ix > 0) { rect(ctx, a0, y, a1 - a0, 1, rim); rect(ctx, b0, y, b1 - b0, 1, rim); }
            else rect(ctx, a0, y, b1 - a0, 1, rim);
            if (y - (Wl.y - R) < 2) rect(ctx, a0 + 2, y, Math.max(0, b1 - a0 - 4), 1, rimL);
        }
        var hr = Math.round(R * 0.38);
        ell(ctx, Wl.x, Wl.y + 2, hr * 1.4, hr, L([44, 42, 50], P));
        ell(ctx, Wl.x, Wl.y + 2, hr * 1.4 - 2, hr - 2, L([56, 54, 62], P));
        // Rayos del volante hacia los lados.
        rect(ctx, Wl.x - R + 4, Wl.y - Math.round(hr * 0.4), R - hr, 4, rim);
        rect(ctx, Wl.x + hr, Wl.y - Math.round(hr * 0.4), R - hr - 4, 4, rim);
    }

    function pokeAutopista(w, x, y) {
        var Rd = w.radio, M = w.mirror;
        if (x >= Rd.x - 6 && x <= Rd.x + Rd.w + 6 && y >= Rd.y - 1 && y <= Rd.y + Rd.h + 8) {
            w.radioMode = (w.radioMode + 1) % 2;
            if (w.radioMode === 1) w.station = (w.station + 1) % FW_STATIONS.length;
            return "radio";
        }
        if (x >= Rd.x + Math.round(Rd.w / 2) - 5 && x <= Rd.x + Math.round(Rd.w / 2) + 5 && y >= Rd.y - 11 && y < Rd.y - 1) { w.hazard = w.hazard > 0 ? 0 : 8; return "hazard"; }
        if (x >= M.x && x < M.x + M.w && y >= M.y && y < M.y + M.h) { w.dog.bark = 1.2; w.dog.look = x < M.x + M.w / 2 ? -1 : 1; return "dog"; }
        var ex = w.cx + Math.sin(w.orn.a) * w.H * 0.06, ey = M.y + M.h + 2 + w.H * 0.06;
        if (Math.abs(x - ex) < 9 && Math.abs(y - ey) < 10) { w.orn.v += (x < ex ? 3 : -3); return "dice"; }
        var Wl = w.wheel, dx = x - Wl.x, dy = y - Wl.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < Wl.r + 2 && y > w.yDash - 4) {
            w.horn = 1;
            var lead = null;
            for (var i = 0; i < w.fw.length; i++) { var o = w.fw[i]; if (Math.abs(o.X) < 1.8 && o.z > 0 && (!lead || o.z < lead.z)) lead = o; }
            if (lead && lead.z < 80) lead.haz = 2.5;
            return "horn";
        }
        // Un auto de adelante: prende las intermitentes y frena tantito.
        for (i = 0; i < w.fw.length; i++) {
            var v = w.fw[i];
            if (v.z < 3) continue;
            var s = w.F / v.z, K = FW_KINDS[v.kind], vx = fwX(w, v.X, v.z), vy = fwY(w, 0, v.z);
            if (Math.abs(x - vx) < K.w * s / 2 + 2 && y < vy + 1 && y > vy - K.h * s - 2) { v.haz = 3; v.brake = 0.8; return "car"; }
        }
        // El vidrio: chorrito de agua y una pasada del limpiaparabrisas.
        if (y > w.yRoof && y < w.yHood && w.rain < 0.15) {
            if (y >= w.hy - 4) {
                w.wipe.once = 2; w.wipe.wash = 1.5;
                for (i = 0; i < 25; i++) w.glass.push({ x: w.cx + (Math.random() - 0.5) * w.H * 0.8, y: w.yHood - 4 - Math.random() * w.H * 0.25, r: 1, snow: false, slide: true, life: 1.6 });
                return "wash";
            }
        }
        return null;
    }

    SCENES.autopista = { create: createAutopista, draw: drawAutopista, front: frontAutopista, step: stepAutopista,
        ambient: function (ctx, w, P, t) { if (P.fog > 0.05) drawFogBanks(ctx, w, P, t, w.hy - Math.round(w.H * 0.14), w.hy + Math.round(w.H * 0.1), 0.65); },
        life: lifeAutopista, poke: pokeAutopista };

    // Para probar: CD_VIAJE.force(w, "gas" | "motel" | "hitch" | "train" | "tumble" | ...) saca algo ya.
    CD_VIAJE.force = function (w, what) {
        var R = Math.random;
        if (FORCE[w.scene] && FORCE[w.scene](w, what, R)) return;
        if (what === "train" && "train" in w) { w.tm.train = 0; w.train = null; }
    };
    var FORCE = {
        desierto: function (w, what, R) {
            if (what === "gas" || what === "motel") { spawnEvent(w, R, what); w.events[w.events.length - 1].x = Math.round(w.W * 0.3); return true; }
            if (what === "hitch") { w.tm.hitch = 0; return false; }
            return false;
        },
        costera: function (w, what, R) {
            if (what === "mirador") { var e = makeMirador(w, R); e.step = stepGas; e.x = Math.round(w.W * 0.3); w.events.push(e); return true; }
            if (what === "dolph") { w.tm.dolph = 0; w.dolph = null; return true; }
            if (what === "peli") { w.tm.peli = 0; w.peli = null; return true; }
            if (what === "hitch") { w.tm.hitch = 0; return true; }
            return false;
        },
        autopista: function (w, what) {
            if (what === "bridge") { w.odoM = 830 * 6 + 830 - 40 - 400; return true; }
            if (what === "gantry") { w.odoM = 380 * 9 + 380 - 45; return true; }
            if (what === "rain") { w.rainTarget = w.rain = 0.8; return true; }
            return false;
        }
    };
    CD_VIAJE.VEH = VEH;
    CD_VIAJE.drawVeh = drawVeh;
    CD_VIAJE.newVeh = newVeh;
})();
