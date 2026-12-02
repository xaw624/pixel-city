// Deportes: tres escenarios en código para el motor pixel-city (se carga DESPUÉS de scene.js,
// así que usa sus globales: rng, ri, pick, clamp, rgb, css, mix, mul, lit, rect, disc, ell,
// hash2, palette, occupancy, busy, spawnPerson, newPerson, drawPerson, drawBiker, makeRidge,
// genSky, initLife, sunPos, moonPos, sprite, skyDot, today, P_night, OPT, SCENES, CRITTERS...).
//
//   estadio_futbol  Estadio bajo Reflectores: estadio abierto con cielo real arriba, cuatro
//                   torres de reflectores (se encienden de noche o al tocarlas), marcador
//                   electrónico (LOC vs VIS, reloj y «PAUSA» si hay tormenta), vallas LED, tribuna
//                   viva que hace «la ola», salta en los goles y abre paraguas con lluvia, partido
//                   con pases que se frenan, tiros, atajadas, goles y confeti, fotógrafos y
//                   suplentes calentando, charcos, explanada con carritos de comida, bancas, bicis,
//                   palomas y aves de dos tamaños.
//   cancha_urbana   Cancha Urbana: cancha callejera con dos aros y red, reja, muro con mural y
//                   grafiti abstracto, edificios con ventanas por occupancy, juego 3 contra 3 con
//                   bote, pases, tiros que entran o rebotan en el aro, clavadas y refugio bajo
//                   aguacero; gradas con vecinos, ping-pong, avión de gis (bolas de nieve y muñeco
//                   si nieva), autos y bicis estacionados, puestos de elotes, paletero con
//                   campanita, perro y cachorro, palomas de dos tamaños, metro y charcos.
//   playa_surf      Olas y Surf: bahía con cabo, faro y palmeras con brisa; olas con cara tramada,
//                   tubo y espuma que rompen y dejan encaje hasta la orilla; surfistas que reman,
//                   se paran, hacen aéreos y se caen; delfines, cangrejos, pelícanos y gaviotas de
//                   dos tamaños; sombrillas con bañistas, voleibol de playa, perro con disco y
//                   cachorro, nadadores, boyas, salvavidas con binoculares, palapa y fogata.
//                   Con lluvia la gente se va y las sombrillas se cierran; nunca nieva.
//
// Probar: preview.html?pack=deportes&scene=estadio_futbol&hour=21&sim=30
// Lugares 100 % genéricos (sin equipos, logos, marcas ni ligas reales). Todo en proporción a
// W y H, con azar de generación determinista desde rng(seed) y cero seres vivos estáticos.
(function () {
    "use strict";

    // ---------- utilidades comunes ----------

    function L(c, P) { return css(lit(c, P)); }
    function F(c, P, k) { return css(mix(lit(c, P), P.haze, k)); }
    function nk(P) { return clamp((P.night - 0.18) / 0.62, 0, 1); }

    // Ventana encendida: mismo ritmo escalonado que en la ciudad y otras colecciones.
    function winOn(id, t, occ) {
        return occ > 0 && hash2(id, Math.floor((t + id * 37) / (70 + (id % 11) * 35))) < occ;
    }

    // Fuente pixel art de 3×5 para marcadores y tableros genéricos (sin marcas reales).
    var FONT = {
        "0": ["111", "101", "101", "101", "111"],
        "1": ["010", "110", "010", "010", "111"],
        "2": ["111", "001", "111", "100", "111"],
        "3": ["111", "001", "111", "001", "111"],
        "4": ["101", "101", "111", "001", "001"],
        "5": ["111", "100", "111", "001", "111"],
        "6": ["111", "100", "111", "101", "111"],
        "7": ["111", "001", "001", "010", "010"],
        "8": ["111", "101", "111", "101", "111"],
        "9": ["111", "101", "111", "001", "111"],
        ":": ["000", "010", "000", "010", "000"],
        "-": ["000", "000", "111", "000", "000"],
        "!": ["010", "010", "010", "000", "010"],
        A: ["010", "101", "111", "101", "101"],
        B: ["110", "101", "110", "101", "110"],
        C: ["111", "100", "100", "100", "111"],
        D: ["110", "101", "101", "101", "110"],
        E: ["111", "100", "110", "100", "111"],
        F: ["111", "100", "110", "100", "100"],
        G: ["111", "100", "101", "101", "111"],
        H: ["101", "101", "111", "101", "101"],
        I: ["111", "010", "010", "010", "111"],
        J: ["001", "001", "001", "101", "111"],
        L: ["100", "100", "100", "100", "111"],
        M: ["101", "111", "111", "101", "101"],
        N: ["101", "111", "111", "101", "101"],
        O: ["111", "101", "101", "101", "111"],
        P: ["110", "101", "110", "100", "100"],
        R: ["110", "101", "110", "101", "101"],
        S: ["111", "100", "111", "001", "111"],
        T: ["111", "010", "010", "010", "010"],
        U: ["101", "101", "101", "101", "111"],
        V: ["101", "101", "101", "101", "010"]
    };

    function drawText(ctx, str, x, y, col, sc) {
        var s = sc || 1;
        x = Math.round(x);
        y = Math.round(y);
        ctx.fillStyle = col;
        for (var i = 0; i < str.length; i++) {
            var g = FONT[str[i]];
            if (!g) continue;
            var gx = x + i * 4 * s;
            for (var r = 0; r < 5; r++) {
                for (var c = 0; c < 3; c++) {
                    if (g[r][c] === "1") ctx.fillRect(gx + c * s, y + r * s, s, s);
                }
            }
        }
    }

    // Línea entera sin suavizado para postes, cables, rejas, redes y estructuras.
    function pixLine(ctx, x0, y0, x1, y1, col, sz) {
        x0 = Math.round(x0); y0 = Math.round(y0);
        x1 = Math.round(x1); y1 = Math.round(y1);
        var dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)), s = sz || 1;
        ctx.fillStyle = col;
        if (n === 0) { ctx.fillRect(x0, y0, s, s); return; }
        for (var i = 0; i <= n; i++) {
            ctx.fillRect(Math.round(x0 + dx * i / n), Math.round(y0 + dy * i / n), s, s);
        }
    }

    // Cono de luz escalonado con rectángulos enteros y globalAlpha (sin gradientes de Canvas).
    function drawBeamCone(ctx, xTopL, xTopR, yTop, xBotL, xBotR, yBot, col, alphaMax, stepH) {
        yTop = Math.round(yTop);
        yBot = Math.round(yBot);
        var totalH = yBot - yTop;
        if (totalH <= 1 || alphaMax <= 0.004) return;
        var st = Math.max(2, stepH || 3);
        ctx.fillStyle = col;
        for (var y = yTop; y < yBot; y += st) {
            var u = (y - yTop) / totalH;
            var h = Math.min(st, yBot - y);
            var xl = Math.round(xTopL + (xBotL - xTopL) * u);
            var xr = Math.round(xTopR + (xBotR - xTopR) * u);
            if (xr <= xl) xr = xl + 1;
            ctx.globalAlpha = alphaMax * (1 - u * 0.82);
            ctx.fillRect(xl, y, xr - xl, h);
        }
        ctx.globalAlpha = 1;
    }

    // Halo circular en dos escalones discretos para focos, faroles y fogatas.
    function glowDisc(ctx, x, y, r, col, a) {
        if (a <= 0.01) return;
        ctx.globalAlpha = a * 0.42;
        disc(ctx, x, y, r, col);
        ctx.globalAlpha = a;
        disc(ctx, x, y, Math.max(1, Math.round(r * 0.48)), col);
        ctx.globalAlpha = 1;
    }

    // Catenaria entera entre (a, y0) y (b, y1) con flecha sag.
    function sagAt(a, b, y0, y1, sag, x) {
        var u = clamp((x - a) / Math.max(1, b - a), 0, 1);
        return Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag);
    }

    function drawCable(ctx, a, b, y0, y1, sag, col) {
        ctx.fillStyle = col;
        var prev = null;
        for (var x = Math.round(a); x <= Math.round(b); x++) {
            var y = sagAt(a, b, y0, y1, sag, x);
            var top = prev === null ? y : Math.min(y, prev + 1);
            var bot = prev === null ? y : Math.max(y, prev - 1);
            ctx.fillRect(x, top, 1, bot - top + 1);
            prev = y;
        }
    }

    // Actualiza la silueta contra el cielo: lo que queda arriba de w.sky[x] es cielo abierto.
    function skyMin(w, x0, x1, y) {
        var top = Math.round(y);
        var a = Math.max(0, Math.round(x0)), b = Math.min(w.W, Math.round(x1));
        for (var x = a; x < b; x++) {
            if (top < w.sky[x]) w.sky[x] = top;
        }
    }

    // Mundo base compatible con todas las listas que recorre scene.js.
    function baseWorld(W, H, opts, id) {
        return {
            W: W, H: H, opts: opts || {}, scene: id,
            windows: [], antennas: [], signs: [], tvs: [], leds: [], screens: [],
            ads: [], bigAds: [], refl: [], layers: [[], [], []],
            lamps: [], benches: [], trees: [], hedge: [], critters: []
        };
    }

    // Hora formateada "HH:MM" respetando OPT.clock12 (de 5 caracteres siempre).
    function clockStr(t) {
        var d = new Date(t * 1000), hh = d.getHours(), mm = d.getMinutes();
        if (OPT.clock12) hh = hh % 12 || 12;
        var hs = OPT.clock12 && hh < 10 ? " " + hh : (hh < 10 ? "0" + hh : "" + hh);
        var ms = mm < 10 ? "0" + mm : "" + mm;
        return hs + ":" + ms;
    }

    // Nota musical pixelada para boombox y festejos.
    var NOTE_ROWS = ["..xx", "..xx", "..x.", "..x.", "xxx.", "xx.."];
    function drawNote(ctx, x, y, col) {
        x = Math.round(x); y = Math.round(y);
        ctx.fillStyle = col;
        for (var r = 0; r < NOTE_ROWS.length; r++) {
            for (var c = 0; c < 4; c++) {
                if (NOTE_ROWS[r][c] === "x") ctx.fillRect(x + c, y + r, 1, 1);
            }
        }
    }

    // ---------- mobiliario urbano común (fijo: se pinta en draw) ----------

    // Bicicleta estacionada de perfil (~9×6), con el suelo en y.
    function drawParkedBike(ctx, x, y, col, P) {
        var fr = L(col, P), tire = L([30, 32, 40], P), hub = L([150, 152, 162], P);
        [x - 3, x + 3].forEach(function (cx) {
            rect(ctx, cx - 1, y - 4, 3, 1, tire);
            rect(ctx, cx - 2, y - 3, 1, 2, tire);
            rect(ctx, cx + 2, y - 3, 1, 2, tire);
            rect(ctx, cx - 1, y - 1, 3, 1, tire);
            rect(ctx, cx, y - 2, 1, 1, hub);
        });
        pixLine(ctx, x - 3, y - 2, x, y - 2, fr, 1);
        pixLine(ctx, x, y - 2, x - 1, y - 5, fr, 1);
        pixLine(ctx, x - 1, y - 5, x + 2, y - 5, fr, 1);
        pixLine(ctx, x + 2, y - 5, x + 3, y - 2, fr, 1);
        rect(ctx, x - 2, y - 6, 2, 1, L([36, 34, 40], P));
        rect(ctx, x + 2, y - 7, 1, 2, fr);
        rect(ctx, x + 1, y - 7, 1, 1, L([36, 34, 40], P));
    }

    // Bote de basura metálico con tapa (~5×7).
    function drawTrashCan(ctx, x, y, P, col) {
        var c = lit(col || [70, 112, 92], P);
        rect(ctx, x - 2, y - 6, 5, 6, css(c));
        rect(ctx, x + 1, y - 6, 1, 6, css(mul(c, 0.78)));
        rect(ctx, x - 2, y - 4, 5, 1, css(mul(c, 0.7)));
        rect(ctx, x - 3, y - 7, 7, 1, css(mix(c, [255, 255, 255], 0.18)));
        rect(ctx, x - 1, y - 8, 3, 1, css(mul(c, 0.85)));
    }

    // Auto estacionado de perfil (~20×9), con el suelo en y; nieve en el toldo si nevó.
    function drawParkedCar(ctx, x, y, col, dir, P, snowK) {
        var c = lit(col, P), body = css(c), hi = css(mix(c, [255, 255, 255], 0.28)), dark = css(mul(c, 0.66));
        var night = P.night > 0.4, glass = night ? "#283048" : css(mix([150, 190, 230], P.hor, 0.35));
        var x0 = x - 10, wheel = "#1a1a22", hub = L([150, 152, 162], P);
        var cab = dir > 0 ? x0 + 4 : x0 + 6;
        rect(ctx, cab, y - 9, 10, 1, hi);
        rect(ctx, cab - 1, y - 8, 12, 2, body);
        rect(ctx, cab, y - 8, 4, 2, glass);
        rect(ctx, cab + 5, y - 8, 4, 2, glass);
        rect(ctx, x0, y - 6, 20, 3, body);
        rect(ctx, x0 + 1, y - 6, 18, 1, hi);
        rect(ctx, x0, y - 3, 20, 1, dark);
        rect(ctx, x0 + 9, y - 5, 2, 1, dark);
        [x0 + 2, x0 + 14].forEach(function (wx) {
            rect(ctx, wx, y - 3, 4, 3, wheel);
            rect(ctx, wx + 1, y - 2, 2, 1, hub);
        });
        rect(ctx, dir > 0 ? x0 + 19 : x0, y - 5, 1, 1, night ? "#fff2c0" : "#f4f0d8");
        rect(ctx, dir > 0 ? x0 : x0 + 19, y - 5, 1, 1, "#c83a3a");
        if (snowK > 0.25) { var sn = css(lit([238, 242, 250], P)); rect(ctx, cab, y - 10, 10, 1, sn); rect(ctx, x0 + 1, y - 7, 3, 1, sn); rect(ctx, x0 + 16, y - 7, 3, 1, sn); }
    }

    // Coladera / tapa de registro sobre el asfalto (fija).
    function drawManhole(ctx, x, y, P, rx) {
        var r = rx || 4, c = lit([52, 54, 64], P), l = lit([96, 98, 110], P);
        ell(ctx, x, y, r, Math.max(1, Math.round(r * 0.4)), css(c));
        rect(ctx, x - r + 2, y, r * 2 - 3, 1, css(l));
        rect(ctx, x - 1, y - 1, 1, 1, css(l));
        rect(ctx, x + 1, y + 1, 1, 1, css(l));
    }

    // Grieta del asfalto con pasto que se cuela (fija).
    function drawCrack(ctx, x, y, seed, P, snowK) {
        var dark = L([56, 58, 70], P), grass = css(mix(lit([84, 146, 70], P), lit([236, 240, 248], P), snowK * 0.7));
        var cx = x, cy = y;
        for (var k = 0; k < 6; k++) {
            rect(ctx, cx, cy, 1, 1, dark);
            cx += hash2(seed, k) < 0.5 ? 1 : 2;
            cy += hash2(seed + 7, k) < 0.35 ? -1 : (hash2(seed + 7, k) > 0.7 ? 1 : 0);
        }
        rect(ctx, x + 2, y - 1, 1, 1, grass);
        rect(ctx, x + 3, y - 2, 1, 2, grass);
        if (hash2(seed, 99) < 0.6) rect(ctx, cx, cy - 1, 1, 1, grass);
    }

    // Banca de parque de frente (~12×6).
    function drawParkBench(ctx, x, y, w2, P, snowK) {
        var wood = lit([150, 100, 62], P), iron = L([46, 48, 58], P);
        rect(ctx, x, y - 6, w2, 2, css(mul(wood, 0.82)));
        rect(ctx, x - 1, y - 3, w2 + 2, 2, css(wood));
        if (snowK > 0.2) rect(ctx, x - 1, y - 3, w2 + 2, 1, css(lit([236, 240, 248], P)));
        rect(ctx, x + 1, y - 1, 1, 1, iron);
        rect(ctx, x + w2 - 2, y - 1, 1, 1, iron);
        rect(ctx, x, y - 4, 1, 3, iron);
        rect(ctx, x + w2 - 1, y - 4, 1, 3, iron);
    }

    // Farol urbano: poste y cabeza (la luz y su halo van en ambient con lampGlow).
    function drawLampPost(ctx, x, y, h, P, on) {
        var pole = L([50, 54, 66], P);
        rect(ctx, x, y - h, 1, h, pole);
        rect(ctx, x - 1, y - 2, 3, 2, pole);
        rect(ctx, x - 2, y - h - 1, 5, 1, pole);
        rect(ctx, x - 1, y - h, 3, 1, on ? "#fff0c2" : L([196, 200, 210], P));
    }
    function lampGlow(ctx, x, y, h, N) {
        if (N <= 0.08) return;
        glowDisc(ctx, x, y - h, 5, "#ffe4a0", 0.32 * N);
        ctx.globalAlpha = 0.10 * N;
        ell(ctx, x, y + 1, 9, 2, "#ffe1a0");
        ctx.globalAlpha = 1;
    }

    // Charco: refleja el cielo y hace anillos mientras llueve (ambient, 4 fps).
    function drawPuddle(ctx, pd, P, t, wet, rain) {
        if (wet < 0.08) return;
        var k = clamp(wet, 0, 1), rx = Math.max(2, Math.round(pd.rx * (0.55 + 0.45 * k)));
        var ry = Math.max(1, Math.round(rx * 0.3));
        ctx.globalAlpha = 0.55 * k;
        ell(ctx, pd.x, pd.y, rx, ry, css(mix(P.mid, P.hor, 0.5)));
        ctx.globalAlpha = 0.35 * k;
        rect(ctx, pd.x - Math.round(rx * 0.5), pd.y - ry + 1, Math.max(1, Math.round(rx * 0.6)), 1, css(mix(P.hor, [255, 255, 255], 0.3)));
        ctx.globalAlpha = 1;
        if (rain > 0.15 && !P.snow) {
            var ph = (t * 1.3 + pd.seed) % 1, rr = Math.round(1 + ph * (rx - 1));
            ctx.globalAlpha = 0.5 * (1 - ph);
            var rc = css(mix(P.hor, [255, 255, 255], 0.45));
            var ox = pd.x + Math.round((hash2(pd.seed, Math.floor(t * 1.3 + pd.seed)) - 0.5) * rx);
            rect(ctx, ox - rr, pd.y, 1, 1, rc);
            rect(ctx, ox + rr, pd.y, 1, 1, rc);
            rect(ctx, ox, pd.y - Math.max(0, Math.round(rr * 0.3)), 1, 1, rc);
            ctx.globalAlpha = 1;
        }
    }

    // Puesto callejero con toldo a rayas y mostrador (el vendedor va en life).
    function drawStall(ctx, s, P, N) {
        var x = s.x, y = s.y, hw = s.hw, aw = lit(s.col, P), cream = lit([244, 238, 222], P);
        var wood = lit([132, 92, 60], P), post = L([70, 64, 60], P);
        var top = y - s.h;
        rect(ctx, x - hw + 1, top + 3, 1, s.h - 3, post);
        rect(ctx, x + hw - 2, top + 3, 1, s.h - 3, post);
        // Toldo a rayas con faldón dentado.
        for (var k = -hw; k < hw; k++) rect(ctx, x + k, top, 1, 3, css(((k + hw) >> 1) % 2 ? cream : aw));
        for (k = -hw; k < hw; k += 2) rect(ctx, x + k, top + 3, 1, 1, css(aw));
        rect(ctx, x - hw, top - 1, hw * 2, 1, css(mul(aw, 0.78)));
        // Mostrador con frente pintado y mercancía de colores.
        var cy = y - s.cH;
        rect(ctx, x - hw + 1, cy, hw * 2 - 2, s.cH, css(wood));
        rect(ctx, x - hw + 1, cy, hw * 2 - 2, 1, css(mix(wood, [255, 255, 255], 0.2)));
        rect(ctx, x - hw + 3, cy + 2, hw * 2 - 6, Math.max(1, s.cH - 4), css(mix(aw, wood, 0.35)));
        for (k = 0; k < s.goods.length; k++) {
            rect(ctx, x - hw + 3 + k * 3, cy - 2, 2, 2, L(s.goods[k], P));
        }
        if (N > 0.2) {
            rect(ctx, x - 1, top + 4, 2, 1, "#fff2c4");
        }
    }

    // ---------- gente que va y viene (se va con la lluvia o de noche y vuelve después) ----------

    function makeGoer(w, x, y, kid) {
        var p = newPerson(w, x, y, 1, 8 + Math.random() * 4, kid);
        p.umbrella = null;
        p.umbCol = rgb(UMBRELLAS[Math.floor(Math.random() * UMBRELLAS.length)]);
        p.dist = 3;
        return { hx: x, hy: y, st: "home", p: p, wait: 0, init: false };
    }

    // away = true cuando ya no deberían estar (lluvia, noche...). Caminan hacia la orilla más cercana.
    function stepGoer(w, g, dt, away, P) {
        var p = g.p;
        p.umbrella = P.rain > 0.3 && !P.snow && g.st !== "home" ? p.umbCol : null;
        if (!g.init) { g.init = true; if (away) g.st = "away"; }
        if (g.st === "home") {
            if (away) {
                g.st = "leave"; g.wait = Math.random() * 3;
                p.x = g.hx; p.y = g.wy !== undefined ? g.wy : g.hy; p.dir = g.hx < w.W / 2 ? -1 : 1;
            }
        } else if (g.st === "leave") {
            if (g.wait > 0) { g.wait -= dt; return; }
            p.x += p.dir * p.speed * dt; p.dist += p.speed * dt;
            if (p.x < -12 || p.x > w.W + 12) { g.st = "away"; g.wait = 6 + Math.random() * 25; }
        } else if (g.st === "away") {
            if (!away) {
                g.wait -= dt;
                if (g.wait <= 0) {
                    g.st = "come"; p.dir = g.hx < w.W / 2 ? 1 : -1;
                    p.x = p.dir > 0 ? -10 : w.W + 10; p.y = g.wy !== undefined ? g.wy : g.hy;
                }
            }
        } else if (g.st === "come") {
            if (away) { g.st = "leave"; g.wait = 0; p.dir = p.x < w.W / 2 ? -1 : 1; return; }
            var dx = g.hx - p.x;
            if (Math.abs(dx) < 1.2) { g.st = "home"; p.x = g.hx; p.dist = 3; }
            else { p.dir = dx > 0 ? 1 : -1; var mv = Math.min(Math.abs(dx), p.speed * dt); p.x += p.dir * mv; p.dist += mv; }
        }
    }
    function goerWalking(g) { return g.st === "leave" || g.st === "come"; }

    // Persona sentada de frente (banca, grada, toalla), ~3×9, con los pies en y.
    function drawSeated(ctx, x, y, p, P, opts) {
        var o = opts || {};
        var skin = L(p.skin, P), hair = L(p.hair, P), top = L(p.top, P), bot = L(p.bottom, P);
        var by = y - (o.hop || 0);
        rect(ctx, x - 1, by - 2, 3, 2, bot);
        rect(ctx, x - 1, by, 1, 1, L([40, 36, 44], P));
        rect(ctx, x + 1, by, 1, 1, L([40, 36, 44], P));
        rect(ctx, x - 1, by - 6, 3, 4, top);
        var hx = x - 1 + (o.lean || 0);
        rect(ctx, hx, by - 8, 3, 2, skin);
        rect(ctx, hx, by - 9, 3, 1, hair);
        if (o.arms === "up") {
            rect(ctx, x - 2, by - 9 - (o.armAlt ? 1 : 0), 1, 3, skin);
            rect(ctx, x + 2, by - 9 - (o.armAlt ? 0 : 1), 1, 3, skin);
        } else if (o.arms === "clap") {
            rect(ctx, x - 2 + (o.armAlt ? 1 : 0), by - 6, 1, 2, skin);
            rect(ctx, x + 2 - (o.armAlt ? 1 : 0), by - 6, 1, 2, skin);
        } else {
            rect(ctx, x - 2, by - 5, 1, 3, top);
            rect(ctx, x + 2, by - 5, 1, 3, top);
        }
        if (o.umbrella) {
            var uc = lit(o.umbrella, P);
            rect(ctx, x + 1, by - 12, 1, 3, L([50, 50, 60], P));
            rect(ctx, x - 2, by - 13, 7, 1, css(uc));
            rect(ctx, x - 1, by - 14, 5, 1, css(mix(uc, [255, 255, 255], 0.2)));
        }
    }

    // Paletas de uniformes inventados y bien contrastados (sin clubes reales).
    var TEAM_KITS = [
        { a: { shirt: [224, 58, 68], shorts: [242, 242, 248], socks: [224, 58, 68], gk: [64, 198, 120] },
          b: { shirt: [52, 148, 232], shorts: [34, 44, 78], socks: [52, 148, 232], gk: [242, 186, 54] } },
        { a: { shirt: [244, 188, 46], shorts: [36, 98, 68], socks: [244, 188, 46], gk: [228, 92, 152] },
          b: { shirt: [152, 68, 214], shorts: [240, 240, 246], socks: [152, 68, 214], gk: [72, 206, 214] } },
        { a: { shirt: [238, 112, 44], shorts: [34, 36, 48], socks: [238, 112, 44], gk: [84, 196, 108] },
          b: { shirt: [46, 188, 172], shorts: [242, 244, 248], socks: [46, 188, 172], gk: [236, 202, 68] } },
        { a: { shirt: [218, 66, 128], shorts: [36, 38, 62], socks: [218, 66, 128], gk: [92, 212, 136] },
          b: { shirt: [238, 240, 246], shorts: [44, 92, 178], socks: [44, 92, 178], gk: [242, 142, 52] } }
    ];

    var CONFETTI_COLS = [
        [255, 92, 108], [255, 214, 76], [88, 214, 255],
        [126, 242, 132], [210, 128, 255], [255, 248, 240]
    ];

    // ======================================================================================
    // ---------- escena 1: estadio_futbol (Estadio bajo Reflectores) ----------
    // ======================================================================================

    // Convierte coordenadas normalizadas de la cancha (u en [-1, 1], v en [0, 1] de fondo a frente)
    // a pixeles enteros en perspectiva trapezoidal.
    function pitchPt(st, u, v) {
        var y = st.yPitchTop + v * (st.yPitchBot - st.yPitchTop);
        var halfW = (st.pitchTopW + (st.pitchBotW - st.pitchTopW) * v) * 0.5;
        return { x: st.cx + u * halfW, y: y, halfW: halfW };
    }

    function createEstadio(W, H, seed, opts) {
        var R = rng(seed || 7), i, r, x, y;
        var w = baseWorld(W, H, opts, "estadio_futbol");
        w.noWater = true; w.noBoats = true; w.noGulls = true;
        w.crowd = 14;
        w.hero = Math.round(W * 0.5);

        var sc = H / 270;
        var cx = w.hero;
        var yRim = Math.round(H * 0.35);                // borde superior de la grada central
        var yVisorTop = Math.round(H * 0.25);           // visera alta sobre gradas laterales
        var yLed = Math.round(H * 0.54);                // vallas LED al pie de la tribuna
        var yPitchTop = yLed + Math.max(3, Math.round(3 * sc));
        var yPitchBot = Math.round(H * 0.80);           // banda cercana del césped
        var yWall = Math.round(H * 0.855);              // muro exterior y túneles de acceso
        var yPlaza = yWall + Math.max(2, Math.round(2 * sc));

        w.base = Math.round(H * 0.49);
        w.yW = yPitchTop;
        w.yP = yPitchBot;
        w.ground = yPlaza;
        w.axis = yPitchTop;

        // Ancho del tazón y de la cancha: cabe completo en vertical y se abre panorámico en 16:9.
        var bowlHalf = Math.min(Math.round(W * 0.47), Math.round(H * 0.84));
        var pitchTopW = Math.min(W - Math.round(18 * sc), Math.round(bowlHalf * 1.32));
        pitchTopW = Math.max(76, pitchTopW);
        var pitchBotW = Math.min(W - Math.round(8 * sc), Math.round(pitchTopW * 1.18));
        var visorSpan = Math.max(Math.round(14 * sc), Math.round(bowlHalf - pitchTopW * 0.44));

        var kits = pick(R, TEAM_KITS);
        var st = w.st = {
            sc: sc, cx: cx,
            bowlHalf: bowlHalf, bowlL: cx - bowlHalf, bowlR: cx + bowlHalf,
            visorSpan: visorSpan,
            yRim: yRim, yVisorTop: yVisorTop, yLed: yLed,
            yPitchTop: yPitchTop, yPitchBot: yPitchBot,
            pitchTopW: pitchTopW, pitchBotW: pitchBotW,
            yWall: yWall, yPlaza: yPlaza,
            kits: kits,
            scoreA: ri(R, 0, 2), scoreB: ri(R, 0, 2),
            goalT: 0, goalTeam: 0, towerPulse: 0,
            waveX: -999, waveActive: false, waveTimer: 10 + R() * 14,
            flashes: [], confetti: [], birds: [], birdT: 3 + R() * 5,
            ledPh: R() * 20
        };

        // Lomas suaves y silueta urbana lejana a los costados del estadio.
        st.ridge = makeRidge(R, W, w.base + Math.round(8 * sc), H * 0.09, H * 0.03, Math.max(3, Math.round(W / 110)), 0.22, 1.0);
        st.farCity = [];
        for (x = -6; x < W + 6; x += ri(R, 10, 20)) {
            var fw = ri(R, 9, 18), fh = ri(R, Math.round(12 * sc), Math.round(34 * sc));
            if (x + fw < st.bowlL + 14 || x > st.bowlR - 14) {
                st.farCity.push({ x: x, w: fw, top: w.base - fh, id: ri(R, 1, 9999) });
            }
        }

        // Marcador electrónico central sobre la grada norte.
        var sbW = Math.max(46, Math.round(54 * sc)), sbH = Math.max(15, Math.round(17 * sc));
        st.board = {
            x: cx - Math.floor(sbW / 2),
            y: yRim - sbH - Math.max(4, Math.round(5 * sc)),
            w: sbW, h: sbH
        };

        // 4 grandes torres de reflectores: 2 exteriores enmarcando el tazón y 2 interiores visibles en vertical.
        var inOff = Math.max(26, Math.round(pitchTopW * 0.30));
        var outOff = Math.max(inOff + 18, Math.min(Math.round(W * 0.45), Math.round(bowlHalf * 0.92)));
        if (outOff >= W * 0.48) outOff = Math.max(inOff + 12, Math.round(W * 0.44));
        st.towers = [
            { x: cx - outOff, baseY: yVisorTop + Math.round(4 * sc), topY: Math.max(5, Math.round(H * 0.07)), aimX: cx - Math.round(pitchBotW * 0.20), inner: false },
            { x: cx - inOff,  baseY: yRim,                          topY: Math.max(7, Math.round(H * 0.11)), aimX: cx - Math.round(pitchBotW * 0.08), inner: true },
            { x: cx + inOff,  baseY: yRim,                          topY: Math.max(7, Math.round(H * 0.11)), aimX: cx + Math.round(pitchBotW * 0.08), inner: true },
            { x: cx + outOff, baseY: yVisorTop + Math.round(4 * sc), topY: Math.max(5, Math.round(H * 0.07)), aimX: cx + Math.round(pitchBotW * 0.20), inner: false }
        ];
        for (i = 0; i < st.towers.length; i++) {
            var tw = st.towers[i];
            tw.headW = Math.max(9, Math.round((tw.inner ? 10 : 12) * sc));
            tw.headH = Math.max(6, Math.round((tw.inner ? 6 : 8) * sc));
            w.antennas.push({ x: tw.x, y: tw.topY - tw.headH - 2, ph: R() * 2, depth: 2 });
        }

        // Árboles urbanos y faroles en la explanada exterior (se mecen suavemente en ambient).
        st.plazaTrees = [];
        st.plazaLamps = [];
        var stepLamp = Math.max(54, Math.round(88 * sc));
        for (x = Math.round(W * 0.08); x < W - 8; x += stepLamp) {
            st.plazaLamps.push(x + ri(R, -4, 4));
        }
        var treeSpots = [st.bowlL - Math.round(14 * sc), st.bowlL + Math.round(8 * sc), st.bowlR - Math.round(8 * sc), st.bowlR + Math.round(14 * sc)];
        for (i = 0; i < treeSpots.length; i++) {
            var tx = treeSpots[i];
            if (tx > 6 && tx < W - 6) {
                st.plazaTrees.push({ x: tx, y: yPlaza + Math.round(2 * sc), r: Math.max(6, Math.round(ri(R, 7, 10) * sc)), seed: ri(R, 1, 999) });
            }
        }
        st.kiosks = [];
        if (W > 220) {
            st.kiosks.push({ x: Math.max(8, st.bowlL + Math.round(18 * sc)), y: yPlaza + Math.round(2 * sc), col: kits.a.shirt });
            st.kiosks.push({ x: Math.min(W - 28, st.bowlR - Math.round(36 * sc)), y: yPlaza + Math.round(2 * sc), col: kits.b.shirt });
        }

        // Aficionados animados en las gradas (TODOS dibujados en life a 12 fps, cero en draw).
        st.fans = [];
        st.flags = [];
        var rowStep = Math.max(4, Math.round(4 * sc));
        var colStep = Math.max(3, Math.round(3.2 * sc));
        for (y = yRim + Math.round(4 * sc); y <= yLed - Math.round(5 * sc); y += rowStep) {
            var uRow = (y - yRim) / Math.max(1, yLed - yRim);
            var rowHalf = Math.round(bowlHalf * (0.96 - uRow * 0.06));
            // Pasillos de escaleras amarillas cada cierto tramo.
            for (x = cx - rowHalf + 3; x <= cx + rowHalf - 3; x += colStep) {
                var rel = Math.abs(x - cx);
                if (rel % Math.max(24, Math.round(28 * sc)) < Math.max(2, Math.round(2 * sc))) continue;
                if (R() < 0.10) continue;
                // Costado izquierdo apoya más a local, derecho a visitante, mezclados con neutrales.
                var sideBias = x < cx - 8 ? 0.68 : (x > cx + 8 ? 0.28 : 0.48);
                var teamRoll = R();
                var fcol = teamRoll < sideBias ? kits.a.shirt
                    : (teamRoll < sideBias + 0.34 ? kits.b.shirt : rgb(pick(R, TOPS)));
                st.fans.push({
                    x: x, y: y,
                    col: fcol,
                    skin: rgb(pick(R, SKINS)),
                    hair: rgb(pick(R, HAIRS)),
                    scarf: R() < 0.22 ? (teamRoll < sideBias ? kits.a.shorts : kits.b.shirt) : null,
                    umb: R() < 0.3 ? rgb(pick(R, UMBRELLAS)) : null,
                    ph: R() * 6.28,
                    enth: 0.4 + R() * 0.6
                });
                if (R() < 0.028) {
                    st.flags.push({
                        x: x, y: y,
                        col: teamRoll < sideBias ? kits.a.shirt : kits.b.shirt,
                        col2: teamRoll < sideBias ? kits.a.shorts : kits.b.shorts,
                        ph: R() * 6.28
                    });
                }
            }
        }

        // Carriles de aficionados en la explanada frontal.
        w.lanes = [];
        for (y = yPlaza + Math.max(6, Math.round(6 * sc)); y < H - 3; y += Math.max(5, Math.round(6 * sc))) {
            w.lanes.push(y);
        }
        if (!w.lanes.length) w.lanes.push(H - 4);

        // Silueta contra el cielo: lomas, edificios lejanos, tazón, viseras, marcador y torres.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.base, st.ridge[x]));
        for (i = 0; i < st.farCity.length; i++) {
            skyMin(w, st.farCity[i].x, st.farCity[i].x + st.farCity[i].w, st.farCity[i].top);
        }
        for (x = st.bowlL; x <= st.bowlR; x++) {
            var dEdge = Math.min(x - st.bowlL, st.bowlR - x);
            var rimHere = dEdge < visorSpan
                ? Math.round(yVisorTop + (yRim - yVisorTop) * (dEdge / visorSpan))
                : yRim;
            skyMin(w, x, x + 1, rimHere);
        }
        skyMin(w, st.board.x - 1, st.board.x + st.board.w + 1, st.board.y);
        for (i = 0; i < st.towers.length; i++) {
            var tw2 = st.towers[i];
            skyMin(w, tw2.x - Math.ceil(tw2.headW / 2), tw2.x + Math.ceil(tw2.headW / 2) + 1, tw2.topY - tw2.headH);
        }

        // Inicializar partido simulado (5 vs 5 de campo + 2 porteros + árbitro + 2 jueces de línea).
        initSoccerMatch(w, R);
        createEstadioFill(w, R);

        // Dos aves iniciales sobre el estadio (grande y chica).
        st.birds.push({ x: cx - 35, y: Math.max(10, yRim - 18), dir: 1, speed: 15, big: true, ph: R() * 6 });
        st.birds.push({ x: cx + 25, y: Math.max(14, yRim - 11), dir: -1, speed: 21, big: false, ph: R() * 6 });

        genSky(w, R);
        initLife(w, R);
        return w;
    }

    // ---------- relleno del estadio: explanada, fotógrafos, suplentes y palomas ----------

    function createEstadioFill(w, R) {
        var st = w.st, W = w.W, H = w.H, sc = st.sc, i, x;
        var f = st.fill = { carts: [], cans: [], bikes: [], benches: [], pigeons: [], photogs: [], subs: [], puddles: [], pigeonT: 5 };
        var yP = st.yPlaza;
        // Ocupado por faroles, árboles y taquillas.
        var busy = [];
        for (i = 0; i < st.plazaLamps.length; i++) busy.push([st.plazaLamps[i] - 4, st.plazaLamps[i] + 4]);
        for (i = 0; i < st.plazaTrees.length; i++) busy.push([st.plazaTrees[i].x - 6, st.plazaTrees[i].x + 6]);
        for (i = 0; i < st.kiosks.length; i++) busy.push([st.kiosks[i].x - 3, st.kiosks[i].x + 20]);
        function free(a, b) {
            for (var k = 0; k < busy.length; k++) if (b > busy[k][0] && a < busy[k][1]) return false;
            return a > 2 && b < W - 2;
        }
        // Carritos de hot dogs y elotes con sombrilla (el vendedor va en life).
        var nC = Math.max(1, Math.round(W / (150 * sc)));
        for (i = 0; i < nC; i++) {
            var cx = Math.round(W * (i + 0.5) / nC) + ri(R, -10, 10);
            for (var tries = 0; tries < 8 && !free(cx - 10, cx + 10); tries++) cx += 9;
            if (!free(cx - 10, cx + 10)) continue;
            f.carts.push({ x: cx, y: yP + Math.max(4, Math.round(4 * sc)), col: pick(R, [[226, 72, 66], [250, 196, 52], [62, 140, 220], [56, 168, 104]]),
                vendor: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)), ph: R() * 6 }, wave: 0 });
            busy.push([cx - 12, cx + 12]);
        }
        // Bancas, botes y bicis entre los faroles.
        var kinds = ["bench", "can", "bikes", "bench", "can"], ki = ri(R, 0, 4);
        for (x = ri(R, 8, 24); x < W - 10; x += Math.max(24, Math.round(30 * sc)) + ri(R, -4, 8)) {
            if (!free(x - 7, x + 9)) continue;
            var kind = kinds[ki++ % kinds.length], by = yP + Math.max(3, Math.round(3 * sc));
            if (kind === "bench") f.benches.push({ x: x - 6, y: by, w: Math.max(11, Math.round(12 * sc)) });
            else if (kind === "can") f.cans.push({ x: x, y: by, col: pick(R, [[70, 112, 92], [64, 92, 140]]) });
            else { f.bikes.push({ x: x - 4, y: by, col: pick(R, [[224, 78, 68], [62, 134, 214], [240, 196, 64]]) }); f.bikes.push({ x: x + 6, y: by, col: pick(R, [[70, 176, 120], [236, 238, 242]]) }); }
            busy.push([x - 8, x + 10]);
        }
        // Palomas de dos tamaños picoteando la explanada.
        for (i = 0; i < Math.max(3, Math.round(W / 110)); i++) {
            f.pigeons.push({ x: ri(R, 10, W - 10), y: ri(R, yP + 8, H - 3), big: i % 2 === 0, dir: R() < 0.5 ? 1 : -1,
                st: R() < 0.5 ? "peck" : "idle", tm: 0.5 + R() * 2, vx: 0, vy: 0, tx: 0, ty: 0, flap: R() * 6 });
        }
        // Fotógrafos agachados detrás de las líneas de fondo, a ambos lados de cada portería.
        [-1, 1].forEach(function (sd) {
            [0.16, 0.86].forEach(function (v) {
                var pp = pitchPt(st, sd * 1.06, v);
                f.photogs.push({ x: Math.round(pp.x), y: Math.round(pp.y), side: sd, skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)),
                    vest: [236, 132, 44], flash: 0, ph: R() * 6 });
            });
        });
        // Suplentes calentando en los costados con petos fosforescentes.
        var gapL = pitchPt(st, -1, 0.5).x - st.bowlL;
        if (gapL > 16 * sc) {
            [-1, 1].forEach(function (sd) {
                for (var k = 0; k < 2; k++) {
                    var g = makeGoer(w, 0, 0, false);
                    g.side = sd; g.v = 0.25 + k * 0.4 + R() * 0.1; g.vDir = R() < 0.5 ? 1 : -1; g.jump = 0; g.ph = R() * 6;
                    g.p.top = sd < 0 ? [190, 240, 70] : [250, 120, 200]; g.p.bottom = [40, 44, 56];
                    g.p.speed = 7 + R() * 3;
                    f.subs.push(g);
                }
            });
        }
        // Charcos en el césped (se ven con lluvia).
        for (i = 0; i < Math.max(3, Math.round(W / 100)); i++) {
            var pp2 = pitchPt(st, (R() - 0.5) * 1.6, 0.15 + R() * 0.75);
            f.puddles.push({ x: Math.round(pp2.x), y: Math.round(pp2.y), rx: Math.max(4, Math.round((5 + R() * 6) * sc)), seed: R() * 10 });
        }
    }

    function drawEstadioFill(ctx, w, P, N) {
        var st = w.st, f = st.fill, i, snowK = P.snowCover;
        for (i = 0; i < f.benches.length; i++) drawParkBench(ctx, f.benches[i].x, f.benches[i].y, f.benches[i].w, P, snowK);
        for (i = 0; i < f.cans.length; i++) drawTrashCan(ctx, f.cans[i].x, f.cans[i].y, P, f.cans[i].col);
        for (i = 0; i < f.bikes.length; i++) drawParkedBike(ctx, f.bikes[i].x, f.bikes[i].y, f.bikes[i].col, P);
        for (i = 0; i < f.carts.length; i++) {
            var c = f.carts[i], x = c.x, y = c.y, body = lit([214, 218, 226], P), tire = L([30, 30, 38], P), aw = lit(c.col, P);
            rect(ctx, x - 7, y - 8, 14, 6, css(body));
            rect(ctx, x - 7, y - 8, 14, 1, css(mix(body, [255, 255, 255], 0.3)));
            rect(ctx, x - 7, y - 5, 14, 1, css(aw));
            rect(ctx, x + 6, y - 8, 1, 6, css(mul(body, 0.75)));
            rect(ctx, x - 5, y - 2, 3, 2, tire);
            rect(ctx, x + 2, y - 2, 3, 2, tire);
            rect(ctx, x - 5, y - 10, 2, 2, L([250, 200, 80], P));
            rect(ctx, x - 2, y - 10, 2, 2, L([200, 90, 60], P));
            rect(ctx, x + 3, y - 18, 1, 10, L([60, 62, 72], P));
            for (var k = -6; k <= 6; k++) rect(ctx, x + 3 + k, y - 19 + (Math.abs(k) > 4 ? 1 : 0), 1, 1, css(((k + 6) >> 1) % 2 ? lit([246, 240, 226], P) : aw));
            if (N > 0.2) rect(ctx, x - 1, y - 7, 4, 1, "#fff0c0");
        }
    }

    function ambientEstadioFill(ctx, w, P, t, N) {
        var st = w.st, f = st.fill, i, k;
        var wet = Math.max(w.wet || 0, P.snow ? 0 : P.rain * 1.4);
        if (P.snowCover < 0.3) for (i = 0; i < f.puddles.length; i++) drawPuddle(ctx, f.puddles[i], P, t, wet, P.rain);
        for (i = 0; i < f.carts.length; i++) {
            var c = f.carts[i];
            for (k = 0; k < 3; k++) {
                var ph = (t * 0.4 + k / 3 + i * 0.21) % 1;
                ctx.globalAlpha = 0.5 * (1 - ph);
                rect(ctx, c.x - 4 + Math.round(Math.sin((t + k) * 1.9)), c.y - 11 - Math.round(ph * 8), 2, 1, "#eef0f4");
            }
            ctx.globalAlpha = 1;
            if (N > 0.15) glowDisc(ctx, c.x, c.y - 8, 7, "#ffd890", 0.2 * N);
        }
    }

    function stepEstadioFill(w, dt, hour, P) {
        var st = w.st, f = st.fill, R = Math.random, i, j;
        for (i = 0; i < f.photogs.length; i++) if (f.photogs[i].flash > 0) f.photogs[i].flash = Math.max(0, f.photogs[i].flash - dt);
        // Los fotógrafos disparan en los tiros y los goles (con flash solo de noche y si se permite).
        if (st.ball.mode === "shot" || st.goalT > 0) {
            for (i = 0; i < f.photogs.length; i++) {
                if (R() < dt * (st.goalT > 0 ? 3 : 1.5)) f.photogs[i].flash = 0.12;
            }
        }
        // Suplentes: trotan arriba y abajo, saltan y estiran; con aguacero se van al túnel.
        var subAway = st.phase === "suspend";
        for (i = 0; i < f.subs.length; i++) {
            var g = f.subs[i], p = g.p;
            var pp = pitchPt(st, g.side * 1.1, g.v);
            var homeX = Math.round(st.bowlL + (pitchPt(st, -1, g.v).x - st.bowlL) * 0.5);
            if (g.side > 0) homeX = Math.round(st.bowlR - (st.bowlR - pitchPt(st, 1, g.v).x) * 0.5);
            g.hx = homeX; g.hy = Math.round(pp.y);
            if (!g.init) { g.init = true; p.x = g.hx; p.y = g.hy; }
            if (g.jump > 0) g.jump = Math.max(0, g.jump - dt * 2);
            if (subAway) { g.hide = true; continue; }
            g.hide = false;
            g.v += g.vDir * 0.07 * dt;
            if (g.v > 0.9) { g.v = 0.9; g.vDir = -1; }
            if (g.v < 0.08) { g.v = 0.08; g.vDir = 1; }
            p.dist += p.speed * 0.5 * dt;
            p.dir = Math.sin(t2(g)) > 0 ? 1 : -1;
            if (R() < dt * 0.12) g.jump = 1;
        }
        function t2(g) { return g.ph + g.v * 9; }
        // Palomas de la explanada.
        for (i = f.pigeons.length - 1; i >= 0; i--) {
            var pg = f.pigeons[i];
            if (pg.st === "idle" || pg.st === "peck") {
                pg.tm -= dt;
                if (pg.tm <= 0) {
                    var pr = R();
                    if (pr < 0.35) pg.dir = -pg.dir;
                    else if (pr < 0.75) pg.st = pg.st === "peck" ? "idle" : "peck";
                    else pg.x = clamp(pg.x + pg.dir * 2, 6, w.W - 6);
                    pg.tm = 0.7 + R() * 2.2;
                }
                for (j = 0; j < w.people.length; j++) {
                    var q = w.people[j];
                    if (Math.abs(q.x - pg.x) < 10 && Math.abs(q.y - pg.y) < 5) {
                        pg.st = "fly"; pg.vx = (q.x <= pg.x ? 1 : -1) * (20 + R() * 14); pg.vy = -(16 + R() * 10); pg.dir = pg.vx > 0 ? 1 : -1;
                        break;
                    }
                }
            } else if (pg.st === "fly") {
                pg.x += pg.vx * dt; pg.y += pg.vy * dt; pg.vy -= 6 * dt; pg.flap += dt * 15;
                if (pg.y < -8 || pg.x < -14 || pg.x > w.W + 14) f.pigeons.splice(i, 1);
            } else if (pg.st === "land") {
                var ldx = pg.tx - pg.x, ldy = pg.ty - pg.y, ld = Math.sqrt(ldx * ldx + ldy * ldy);
                pg.flap += dt * 13;
                if (ld < 2) { pg.x = pg.tx; pg.y = pg.ty; pg.st = "peck"; pg.tm = 1 + R() * 2; }
                else { pg.x += (ldx / ld) * 28 * dt; pg.y += (ldy / ld) * 28 * dt; pg.dir = ldx >= 0 ? 1 : -1; }
            }
        }
        f.pigeonT -= dt;
        if (f.pigeonT <= 0) {
            f.pigeonT = 6 + R() * 10;
            if (f.pigeons.length < Math.max(3, Math.round(w.W / 110)) && P.night < 0.6 && P.rain < 0.45) {
                var tx = 10 + R() * (w.W - 20), ty = st.yPlaza + 8 + R() * (w.H - st.yPlaza - 11);
                f.pigeons.push({ x: tx + (R() < 0.5 ? -60 : 60), y: -6, tx: tx, ty: ty, big: R() < 0.5, dir: 1, st: "land", tm: 1, vx: 0, vy: 0, flap: 0 });
            }
        }
        for (i = 0; i < f.carts.length; i++) if (f.carts[i].wave > 0) f.carts[i].wave -= dt;
    }

    function lifeEstadioFill(ctx, w, P, t, part) {
        var st = w.st, f = st.fill, i;
        if (part === "pitch") {
            // Fotógrafos con su lente larga.
            for (i = 0; i < f.photogs.length; i++) {
                var ph = f.photogs[i], x = ph.x, y = ph.y, d = -ph.side;
                var aim = Math.sin(t * 0.7 + ph.ph) > 0.3 ? 0 : 1;
                rect(ctx, x - 1, y - 3, 3, 3, L(ph.vest, P));
                rect(ctx, x - 1, y - 5, 3, 2, L(ph.skin, P));
                rect(ctx, x - 1, y - 6, 3, 1, L(ph.hair, P));
                rect(ctx, x - 1, y - 1, 3, 1, L([40, 42, 52], P));
                rect(ctx, d > 0 ? x + 2 : x - 4, y - 4 - aim, 3, 1, L([30, 30, 36], P));
                rect(ctx, d > 0 ? x + 4 : x - 4, y - 4 - aim, 1, 1, L([120, 140, 170], P));
                if (ph.flash > 0 && !OPT.noFlash && P.night > 0.3) {
                    ctx.globalAlpha = 0.6;
                    rect(ctx, (d > 0 ? x + 4 : x - 5), y - 6 - aim, 3, 3, "#ffffff");
                    ctx.globalAlpha = 1;
                }
            }
            // Suplentes calentando.
            for (i = 0; i < f.subs.length; i++) {
                var g = f.subs[i];
                if (g.hide) continue;
                var p = g.p;
                p.x = g.hx; p.y = g.hy - Math.round(Math.sin(clamp(g.jump, 0, 1) * Math.PI) * 3);
                p.wave = g.jump > 0.3 ? 0.4 : 0;
                drawPerson(ctx, p, P);
                p.y = g.hy;
            }
            return;
        }
        // Vendedores de los carritos.
        for (i = 0; i < f.carts.length; i++) {
            var c = f.carts[i], v = c.vendor, vx = c.x + 9, vy = c.y;
            var serve = Math.sin(t * 1.2 + v.ph) > 0.5 || c.wave > 0;
            rect(ctx, vx - 1, vy - 4, 3, 4, L([40, 42, 54], P));
            rect(ctx, vx - 1, vy - 9, 3, 5, L(v.top, P));
            rect(ctx, vx - 1, vy - 11, 3, 2, L(v.skin, P));
            rect(ctx, vx - 1, vy - 12, 3, 1, L(v.hair, P));
            if (c.wave > 0) rect(ctx, vx + 2, vy - 13 + (Math.floor(t * 8) % 2), 1, 3, L(v.skin, P));
            else rect(ctx, serve ? vx - 3 : vx - 2, vy - (serve ? 8 : 7), serve ? 2 : 1, serve ? 1 : 3, L(v.skin, P));
        }
        // Palomas.
        for (i = 0; i < f.pigeons.length; i++) drawSizedPigeon(ctx, f.pigeons[i], P, t);
    }

    function pokeEstadioFill(w, x, y) {
        var st = w.st, f = st.fill, i, R = Math.random;
        for (i = 0; i < f.pigeons.length; i++) {
            var pg = f.pigeons[i];
            if ((pg.st === "idle" || pg.st === "peck") && Math.abs(x - pg.x) <= 7 && Math.abs(y - pg.y) <= 6) {
                pg.st = "fly"; pg.vx = (x <= pg.x ? 1 : -1) * (22 + R() * 12); pg.vy = -(18 + R() * 10); pg.dir = pg.vx > 0 ? 1 : -1;
                return "pigeon";
            }
        }
        for (i = 0; i < f.carts.length; i++) {
            var c = f.carts[i];
            if (Math.abs(x - c.x - 2) <= 12 && y >= c.y - 20 && y <= c.y + 1) { c.wave = 2; return "vendor"; }
        }
        for (i = 0; i < f.photogs.length; i++) {
            var ph = f.photogs[i];
            if (Math.abs(x - ph.x) <= 6 && y >= ph.y - 8 && y <= ph.y + 2) { ph.flash = 0.3; return "photographer"; }
        }
        for (i = 0; i < f.subs.length; i++) {
            var g = f.subs[i];
            if (!g.hide && Math.abs(x - g.hx) <= 5 && y >= g.hy - 14 && y <= g.hy + 1) { g.jump = 1; return "sub"; }
        }
        return null;
    }

    function initSoccerMatch(w, R) {
        var st = w.st;
        // Formaciones base en coordenadas normalizadas (u en [-0.88, 0.88], v en [0.14, 0.88]).
        var homeSlots = [[-0.58, 0.26], [-0.56, 0.74], [-0.24, 0.50], [-0.04, 0.28], [0.10, 0.68]];
        var awaySlots = [[0.58, 0.26],  [0.56, 0.74],  [0.24, 0.50],  [0.04, 0.72],  [-0.10, 0.32]];
        st.players = [];
        var i;
        for (i = 0; i < homeSlots.length; i++) {
            st.players.push({
                team: 0, idx: i,
                hu: homeSlots[i][0], hv: homeSlots[i][1],
                u: homeSlots[i][0], v: homeSlots[i][1],
                dir: 1, dist: R() * 10,
                skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)),
                celeb: 0, kickT: 0
            });
        }
        for (i = 0; i < awaySlots.length; i++) {
            st.players.push({
                team: 1, idx: i,
                hu: awaySlots[i][0], hv: awaySlots[i][1],
                u: awaySlots[i][0], v: awaySlots[i][1],
                dir: -1, dist: R() * 10,
                skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)),
                celeb: 0, kickT: 0
            });
        }
        st.keepers = [
            { team: 0, u: -0.93, v: 0.50, dir: 1, diveT: 0, diveV: 0, dist: 0, skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)) },
            { team: 1, u: 0.93,  v: 0.50, dir: -1, diveT: 0, diveV: 0, dist: 0, skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)) }
        ];
        st.ref = { u: 0.0, v: 0.38, dir: 1, dist: 0, skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)) };
        st.linesmen = [
            { u: -0.25, v: -0.04, dir: 1, flagT: 0, dist: 0, skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)) },
            { u: 0.25,  v: 1.03,  dir: -1, flagT: 0, dist: 0, skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)) }
        ];
        st.ball = {
            u: -0.24, v: 0.50, z: 0,
            su: -0.24, sv: 0.50, tu: -0.04, tv: 0.28,
            prog: 0, dur: 0.9, arc: 2,
            owner: st.players[2],
            mode: "dribble",       // "dribble" | "pass" | "shot" | "loose"
            passesLeft: 3,
            shotTeam: 0, willScore: false,
            netRippleL: 0, netRippleR: 0,
            actTimer: 0.8
        };
        st.phase = "play";         // "play" | "goal" | "kickoff"
        st.phaseT = 0;
        st.attackDir = 1;          // 1 ataca equipo 0 (derecha), -1 ataca equipo 1 (izquierda)
    }

    // Dispara una jugada de gol (o tiro peligroso) hacia una portería.
    function triggerShotToGoal(w, team, guaranteedGoal) {
        var st = w.st, B = st.ball, i;
        var best = null, bestD = 1e9;
        var targetGoalU = team === 0 ? 0.96 : -0.96;
        for (i = 0; i < st.players.length; i++) {
            var p = st.players[i];
            if (p.team !== team) continue;
            var d = Math.abs(p.u - targetGoalU * 0.45) + Math.abs(p.v - 0.5) * 0.5;
            if (d < bestD) { bestD = d; best = p; }
        }
        if (!best) best = st.players[0];
        st.phase = "play";
        st.goalT = 0;
        best.kickT = 0.35;
        best.dir = team === 0 ? 1 : -1;
        B.owner = null;
        B.mode = "shot";
        B.shotTeam = team;
        B.su = best.u;
        B.sv = best.v;
        B.u = best.u;
        B.v = best.v;
        B.tu = targetGoalU;
        B.tv = 0.36 + Math.random() * 0.28;
        B.prog = 0;
        B.dur = 0.55 + Math.abs(B.tu - B.su) * 0.25;
        B.arc = 5 + Math.random() * 4;
        B.willScore = guaranteedGoal ? true : (Math.random() < 0.3);
        var defKeeper = st.keepers[team === 0 ? 1 : 0];
        defKeeper.diveT = 0.65;
        defKeeper.diveV = B.willScore ? (B.tv < 0.5 ? 0.66 : 0.34) : B.tv;
    }

    function spawnGoalCelebration(w, team) {
        var st = w.st, R = Math.random, i;
        st.phase = "goal";
        st.phaseT = 4.4;
        st.goalT = 4.4;
        st.goalTeam = team;
        if (team === 0) { st.scoreA = (st.scoreA + 1) % 10; st.ball.netRippleR = 1.6; }
        else { st.scoreB = (st.scoreB + 1) % 10; st.ball.netRippleL = 1.6; }

        // Arranca la ola en la tribuna y banderines de jueces de línea.
        st.waveActive = true;
        st.waveX = st.bowlL - 10;
        st.linesmen[0].flagT = 2.5;
        st.linesmen[1].flagT = 2.5;

        // Lluvia abundante de confeti de colores sobre el estadio.
        var nConf = Math.min(95, Math.round(55 * st.sc + w.W * 0.08));
        for (i = 0; i < nConf; i++) {
            st.confetti.push({
                x: st.bowlL + R() * (st.bowlR - st.bowlL),
                y: st.yVisorTop - R() * 24,
                vx: (R() - 0.5) * 16,
                vy: 14 + R() * 18,
                ph: R() * 6.28,
                col: CONFETTI_COLS[Math.floor(R() * CONFETTI_COLS.length)],
                life: 3.2 + R() * 2.0
            });
        }

        // De noche, un par de cohetes detrás del estadio en el cielo abierto.
        if (P_night(w) > 0.45 && w.rockets.length < 5) {
            for (i = 0; i < 2; i++) {
                var rx = st.cx + (i === 0 ? -1 : 1) * (24 + R() * 42);
                rx = clamp(rx, 14, w.W - 14);
                w.rockets.push({
                    x: rx, y: w.base,
                    vx: (R() - 0.5) * 6, vy: -(88 + R() * 24),
                    ty: Math.max(12, st.yVisorTop - 16 - R() * 16),
                    col: CONFETTI_COLS[Math.floor(R() * CONFETTI_COLS.length)],
                    col2: CONFETTI_COLS[Math.floor(R() * CONFETTI_COLS.length)],
                    kind: Math.floor(R() * 3)
                });
            }
        }
    }

    function drawEstadio(ctx, w, P, t) {
        var W = w.W, H = w.H, st = w.st, sc = st.sc, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        var N = nk(P), night = P.night > 0.35, occ = occupancy(P.hour) * clamp(P.night * 1.6, 0, 1);
        var snowC = lit([238, 242, 250], P), snowK = P.snowCover;

        // 1. Lomas y silueta urbana exterior en los flancos.
        var ridgeC = F([72, 92, 88], P, 0.48);
        for (x = 0; x < W; x++) {
            var rt = st.ridge[x];
            if (rt < st.yWall) rect(ctx, x, rt, 1, st.yWall - rt, ridgeC);
        }
        var farB = F([88, 92, 118], P, 0.42), farBD = F([62, 66, 90], P, 0.42);
        for (i = 0; i < st.farCity.length; i++) {
            var fb = st.farCity[i];
            rect(ctx, fb.x, fb.top, fb.w, w.base + 8 - fb.top, farB);
            rect(ctx, fb.x + fb.w - 2, fb.top, 2, w.base + 8 - fb.top, farBD);
            for (y = fb.top + 3; y < w.base; y += 4) {
                for (x = fb.x + 2; x < fb.x + fb.w - 2; x += 3) {
                    if (winOn(fb.id + x * 7 + y, t, occ * 0.6)) {
                        rect(ctx, x, y, 1, 2, css(mix([255, 214, 132], P.haze, 0.35)));
                    }
                }
            }
        }

        // 2. Cuatro grandes torres de reflectores (estructura metálica en celosía + cabezal).
        var steel = lit([86, 92, 108], P), steelC = css(steel), steelD = css(mul(steel, 0.72)), steelL = css(mix(steel, [255, 255, 255], 0.22));
        for (i = 0; i < st.towers.length; i++) {
            var tw = st.towers[i];
            var mHalf = Math.max(1, Math.round((tw.inner ? 1.5 : 2) * sc));
            // Dos columnas verticales y crucetas en X.
            rect(ctx, tw.x - mHalf, tw.topY, 1, tw.baseY - tw.topY, steelC);
            rect(ctx, tw.x + mHalf, tw.topY, 1, tw.baseY - tw.topY, steelD);
            for (y = tw.topY + 2; y < tw.baseY - 2; y += Math.max(4, Math.round(5 * sc))) {
                rect(ctx, tw.x - mHalf, y, mHalf * 2 + 1, 1, steelD);
                pixLine(ctx, tw.x - mHalf, y, tw.x + mHalf, y + Math.max(3, Math.round(4 * sc)), steelC, 1);
            }
            // Cabezal de reflectores inclinado hacia el campo.
            var hx = tw.x - Math.floor(tw.headW / 2), hy = tw.topY - tw.headH;
            rect(ctx, hx - 1, hy - 1, tw.headW + 2, tw.headH + 2, steelD);
            rect(ctx, hx, hy, tw.headW, tw.headH, css(lit([44, 48, 60], P)));
            rect(ctx, hx - 1, hy - 1, tw.headW + 2, 1, snowK > 0.2 ? css(snowC) : steelL);
            for (var r = 1; r < tw.headH - 1; r += 2) {
                for (var c = 1; c < tw.headW - 1; c += 2) {
                    rect(ctx, hx + c, hy + r, 1, 1, N > 0.15 ? "#fff8dc" : css(lit([188, 198, 214], P)));
                }
            }
        }

        // 3. Estructura del tazón del estadio, gradas de concreto vacías (la gente va en life) y viseras.
        var conc = lit([128, 132, 148], P), concD = mul(conc, 0.76), concL = mix(conc, [255, 255, 255], 0.16);
        // Paredes exteriores curvas del estadio.
        for (x = st.bowlL - Math.round(6 * sc); x <= st.bowlR + Math.round(6 * sc); x++) {
            if (x < 0 || x >= W) continue;
            var dOut = Math.max(0, Math.max(st.bowlL - x, x - st.bowlR));
            var dIn = Math.min(Math.max(0, x - st.bowlL), Math.max(0, st.bowlR - x));
            var topHere = dOut > 0
                ? st.yVisorTop + dOut * 3
                : (dIn < st.visorSpan
                    ? Math.round(st.yVisorTop + (st.yRim - st.yVisorTop) * (dIn / st.visorSpan))
                    : st.yRim);
            if (topHere < st.yWall) {
                rect(ctx, x, topHere, 1, st.yWall - topHere, dOut > 0 ? css(concD) : css(conc));
            }
        }

        // Gradas escalonadas (3 bandejas con pasillos y asientos arquitectónicos).
        var standH = st.yLed - st.yRim;
        var stepR = Math.max(3, Math.round(3 * sc));
        for (y = st.yRim + 2; y < st.yLed; y += stepR) {
            var uS = (y - st.yRim) / Math.max(1, standH);
            var bandBreak = Math.abs(uS - 0.46) < 0.06;
            var rowCol = bandBreak ? css(mul(conc, 0.58)) : css(mix(mul(conc, 0.68), mul(conc, 0.86), (y % 2)));
            rect(ctx, st.bowlL + 2, y, st.bowlR - st.bowlL - 4, stepR - 1, rowCol);
            rect(ctx, st.bowlL + 2, y + stepR - 1, st.bowlR - st.bowlL - 4, 1, css(mul(conc, 0.50)));
            // Escaleras amarillas de evacuación.
            if (!bandBreak) {
                var stairGap = Math.max(24, Math.round(28 * sc));
                ctx.fillStyle = L([218, 182, 68], P);
                for (var sx = st.cx - stairGap; sx >= st.bowlL + 8; sx -= stairGap) ctx.fillRect(sx, y, Math.max(2, Math.round(2 * sc)), stepR - 1);
                for (sx = st.cx + stairGap; sx <= st.bowlR - 8; sx += stairGap) ctx.fillRect(sx, y, Math.max(2, Math.round(2 * sc)), stepR - 1);
            }
        }
        // Vomitorios (bocas de túnel oscuras en la bandeja media).
        var vomY = Math.round(st.yRim + standH * 0.44), vomH = Math.max(4, Math.round(5 * sc));
        var vomW = Math.max(5, Math.round(6 * sc));
        for (x = st.cx - Math.round(bowlSub(st) * 0.65); x <= st.cx + Math.round(bowlSub(st) * 0.65); x += Math.max(28, Math.round(36 * sc))) {
            rect(ctx, x - Math.floor(vomW / 2), vomY, vomW, vomH, L([28, 30, 42], P));
            rect(ctx, x - Math.floor(vomW / 2) - 1, vomY - 1, vomW + 2, 1, css(concL));
        }

        // Viseras parciales en voladizo sobre las gradas laterales izquierda y derecha + borde superior.
        rect(ctx, st.bowlL, st.yRim - 2, st.bowlR - st.bowlL + 1, 2, css(concL));
        if (snowK > 0.15) rect(ctx, st.bowlL, st.yRim - 3, st.bowlR - st.bowlL + 1, 1, css(snowC));
        for (var side = -1; side <= 1; side += 2) {
            for (k = 0; k < st.visorSpan; k++) {
                var vx = side < 0 ? st.bowlL + k : st.bowlR - k;
                if (vx < 0 || vx >= W) continue;
                var uV = k / Math.max(1, st.visorSpan);
                var vyTop = Math.round(st.yVisorTop + (st.yRim - st.yVisorTop) * uV);
                var thick = Math.max(3, Math.round((6 - uV * 3) * sc));
                rect(ctx, vx, vyTop, 1, thick, css(mix(concL, [220, 232, 246], 0.25)));
                rect(ctx, vx, vyTop + thick, 1, Math.max(2, Math.round(3 * sc)), css(mul(conc, 0.48)));
                if (k % Math.max(5, Math.round(6 * sc)) === 0) {
                    rect(ctx, vx, vyTop + thick, 1, Math.round(8 * sc), steelD);
                }
                if (snowK > 0.15) rect(ctx, vx, vyTop - 1, 1, 1, css(snowC));
            }
        }

        // 4. Marco fijo del marcador electrónico central (los dígitos vivos van en ambient/life).
        var B = st.board;
        rect(ctx, B.x + 6, B.y + B.h, 2, st.yRim - (B.y + B.h), steelD);
        rect(ctx, B.x + B.w - 8, B.y + B.h, 2, st.yRim - (B.y + B.h), steelD);
        rect(ctx, B.x - 1, B.y - 1, B.w + 2, B.h + 2, L([46, 50, 66], P));
        rect(ctx, B.x, B.y, B.w, B.h, "#141824");
        rect(ctx, B.x - 1, B.y - 1, B.w + 2, 1, snowK > 0.2 ? css(snowC) : steelL);

        // Base de las vallas electrónicas al pie de la tribuna.
        var ledL = Math.round(st.cx - st.pitchTopW * 0.54), ledR = Math.round(st.cx + st.pitchTopW * 0.54);
        rect(ctx, ledL, st.yLed - Math.max(3, Math.round(4 * sc)), ledR - ledL, Math.max(4, Math.round(5 * sc)), "#1c2030");

        // 5. Césped en franjas bicolores en perspectiva y líneas de cal.
        var pTop = st.yPitchTop, pBot = st.yPitchBot, pH = pBot - pTop;
        var surround = lit([72, 118, 78], P);
        rect(ctx, st.bowlL, st.yLed + 1, st.bowlR - st.bowlL + 1, st.yWall - st.yLed - 1, css(mul(surround, 0.72)));

        var turfA = lit([66, 162, 74], P), turfB = lit([54, 144, 64], P);
        if (snowK > 0.12) {
            turfA = mix(turfA, snowC, clamp(snowK * 0.45, 0, 0.45));
            turfB = mix(turfB, snowC, clamp(snowK * 0.45, 0, 0.45));
        }
        var nStripes = 10;
        for (y = pTop; y <= pBot; y++) {
            var v = (y - pTop) / Math.max(1, pH);
            var hw = (st.pitchTopW + (st.pitchBotW - st.pitchTopW) * v) * 0.54;
            var x0 = Math.round(st.cx - hw), x1 = Math.round(st.cx + hw);
            rect(ctx, x0 - 4, y, (x1 - x0) + 8, 1, css(mul(turfB, 0.82)));
            for (var s = 0; s < nStripes; s++) {
                var sx0 = Math.round(x0 + (x1 - x0) * (s / nStripes));
                var sx1 = Math.round(x0 + (x1 - x0) * ((s + 1) / nStripes));
                rect(ctx, sx0, y, Math.max(1, sx1 - sx0), 1, css(s % 2 === 0 ? turfA : turfB));
            }
        }

        // Líneas blancas de cal: bandas, fondo, media cancha, círculo central y áreas.
        var chalk = css(mix(lit([244, 248, 244], P), [255, 255, 255], 0.25));
        var cTL = pitchPt(st, -1, 0), cTR = pitchPt(st, 1, 0);
        var cBL = pitchPt(st, -1, 1), cBR = pitchPt(st, 1, 1);
        pixLine(ctx, cTL.x, cTL.y, cTR.x, cTR.y, chalk, 1);
        pixLine(ctx, cBL.x, cBL.y, cBR.x, cBR.y, chalk, 1);
        pixLine(ctx, cTL.x, cTL.y, cBL.x, cBL.y, chalk, 1);
        pixLine(ctx, cTR.x, cTR.y, cBR.x, cBR.y, chalk, 1);
        // Línea central y punto de saque.
        pixLine(ctx, st.cx, pTop, st.cx, pBot, chalk, 1);
        var midPt = pitchPt(st, 0, 0.5);
        var circRx = Math.max(8, Math.round(st.pitchTopW * 0.10)), circRy = Math.max(4, Math.round(pH * 0.20));
        ctx.fillStyle = chalk;
        for (var a = 0; a < 48; a++) {
            var ang = (a / 48) * Math.PI * 2;
            ctx.fillRect(Math.round(midPt.x + Math.cos(ang) * circRx), Math.round(midPt.y + Math.sin(ang) * circRy), 1, 1);
        }
        rect(ctx, midPt.x - 1, midPt.y, 2, 1, chalk);

        // Áreas grandes, áreas chicas y puntos de penal a ambos lados.
        [-1, 1].forEach(function (sd) {
            var uBox = sd * 0.72, uSix = sd * 0.88, uEdge = sd * 1.0;
            var p1 = pitchPt(st, uEdge, 0.20), p2 = pitchPt(st, uBox, 0.20);
            var p3 = pitchPt(st, uBox, 0.80),  p4 = pitchPt(st, uEdge, 0.80);
            pixLine(ctx, p1.x, p1.y, p2.x, p2.y, chalk, 1);
            pixLine(ctx, p2.x, p2.y, p3.x, p3.y, chalk, 1);
            pixLine(ctx, p3.x, p3.y, p4.x, p4.y, chalk, 1);

            var s1 = pitchPt(st, uEdge, 0.35), s2 = pitchPt(st, uSix, 0.35);
            var s3 = pitchPt(st, uSix, 0.65),  s4 = pitchPt(st, uEdge, 0.65);
            pixLine(ctx, s1.x, s1.y, s2.x, s2.y, chalk, 1);
            pixLine(ctx, s2.x, s2.y, s3.x, s3.y, chalk, 1);
            pixLine(ctx, s3.x, s3.y, s4.x, s4.y, chalk, 1);

            var pen = pitchPt(st, sd * 0.80, 0.50);
            rect(ctx, pen.x, pen.y, 1, 1, chalk);
        });

        // Banquillos técnicos junto a la banda superior.
        [-1, 1].forEach(function (sd) {
            var bx = Math.round(st.cx + sd * st.pitchTopW * 0.18) - 6;
            var by = pTop - Math.max(2, Math.round(2 * sc));
            rect(ctx, bx, by - Math.round(4 * sc), 12, Math.round(4 * sc), L([52, 58, 76], P));
            rect(ctx, bx - 1, by - Math.round(5 * sc), 14, 1, L(sd < 0 ? st.kits.a.shirt : st.kits.b.shirt, P));
        });

        // 6. Fachada baja frontal del estadio, arcos iluminados y explanada exterior.
        rect(ctx, 0, st.yPitchBot + 2, W, st.yWall - st.yPitchBot - 2, css(concD));
        rect(ctx, st.bowlL - 4, pBot + 1, st.bowlR - st.bowlL + 8, st.yWall - pBot, css(conc));
        rect(ctx, st.bowlL - 4, pBot + 1, st.bowlR - st.bowlL + 8, 1, css(concL));
        // Arcos de entrada y pendones con colores de ambos equipos (sin logos).
        var archGap = Math.max(16, Math.round(22 * sc));
        for (x = st.bowlL + 8; x <= st.bowlR - 10; x += archGap) {
            var aw = Math.max(5, Math.round(6 * sc)), ah = Math.max(5, st.yWall - pBot - 4);
            var ay = st.yWall - ah;
            rect(ctx, x, ay, aw, ah, night ? "#ffd88a" : L([42, 44, 58], P));
            if (night) rect(ctx, x + 1, ay + 1, aw - 2, ah - 1, "#ffeab4");
            // Pendón vertical entre arcos.
            var bCol = ((Math.floor(x / archGap)) % 2 === 0) ? st.kits.a.shirt : st.kits.b.shirt;
            rect(ctx, x + aw + 3, pBot + 3, 2, Math.max(3, ah - 2), L(bCol, P));
        }

        // Explanada exterior pavimentada donde pasean los aficionados.
        var pave = mix(lit([138, 136, 152], P), snowC, snowK * 0.65);
        rect(ctx, 0, st.yWall, W, H - st.yWall, css(pave));
        rect(ctx, 0, st.yWall, W, 2, css(mul(pave, 0.76)));
        ctx.fillStyle = css(mul(pave, 0.90));
        for (y = st.yPlaza + 3, k = 0; y < H; y += Math.max(5, Math.round(5 * sc)), k++) {
            ctx.fillRect(0, y, W, 1);
            for (x = (k % 2) * 7; x < W; x += 14) ctx.fillRect(x, y - 4, 1, 4);
        }

        // Taquillas/puestos de bufandas (sin vendedores estáticos).
        for (i = 0; i < st.kiosks.length; i++) {
            var ks = st.kiosks[i];
            rect(ctx, ks.x, ks.y - 9, 16, 9, L([92, 74, 62], P));
            rect(ctx, ks.x - 1, ks.y - 12, 18, 3, L(ks.col, P));
            rect(ctx, ks.x + 2, ks.y - 7, 12, 4, night ? "#ffe4a0" : L([180, 198, 214], P));
        }

        // Faroles de la explanada exterior.
        var poleC = L([52, 56, 70], P);
        for (i = 0; i < st.plazaLamps.length; i++) {
            var lx = st.plazaLamps[i], lTop = st.yPlaza - Math.round(14 * sc);
            rect(ctx, lx, lTop, 1, st.yPlaza + 2 - lTop, poleC);
            rect(ctx, lx - 1, lTop, 3, 2, night ? "#fff2c0" : L([204, 208, 216], P));
            if (night) {
                glowDisc(ctx, lx, lTop + 1, 5, "#ffe4a0", 0.30 * N);
                ctx.globalAlpha = 0.09 * N;
                ell(ctx, lx, st.yPlaza + 4, 10, 2, "#ffe1a0");
                ctx.globalAlpha = 1;
            }
        }

        // Troncos de los árboles exteriores (la copa se dibuja con mecido suave en ambient).
        for (i = 0; i < st.plazaTrees.length; i++) {
            var tr = st.plazaTrees[i];
            rect(ctx, tr.x - 1, tr.y - tr.r, 2, tr.r + 1, L([92, 66, 50], P));
        }
        drawEstadioFill(ctx, w, P, N);
    }

    function bowlSub(st) { return st.bowlHalf; }

    function ambientEstadio(ctx, w, P, t) {
        var st = w.st, sc = st.sc, N = nk(P), i, x;
        var pulse = st.towerPulse > 0 ? 1.35 : 1;
        ambientEstadioFill(ctx, w, P, t, N);
        // Al tocar una torre se encienden los reflectores aunque sea de día.
        if (st.towerPulse > 0 && N <= 0.15) {
            for (i = 0; i < st.towers.length; i++) {
                var tw0 = st.towers[i], hx0 = tw0.x - Math.floor(tw0.headW / 2), hy0 = tw0.topY - tw0.headH;
                for (var r0 = 1; r0 < tw0.headH - 1; r0 += 2)
                    for (var c0 = 1; c0 < tw0.headW - 1; c0 += 2) rect(ctx, hx0 + c0, hy0 + r0, 1, 1, "#fff8dc");
            }
        }

        // 1. Haces escalonados de las 4 torres de reflectores al anochecer y de noche.
        if (N > 0.08 || st.towerPulse > 0) {
            var beamA = clamp((N * 0.11 + (st.towerPulse > 0 ? 0.06 : 0)) * pulse, 0, 0.22);
            for (i = 0; i < st.towers.length; i++) {
                var tw = st.towers[i];
                var hw = Math.floor(tw.headW / 2);
                var spread = Math.round(st.pitchBotW * (tw.inner ? 0.26 : 0.32));
                drawBeamCone(ctx,
                    tw.x - hw, tw.x + hw, tw.topY - Math.floor(tw.headH / 2),
                    tw.aimX - spread, tw.aimX + spread, st.yPitchBot - 2,
                    "#eef6ff", beamA, Math.max(3, Math.round(3 * sc)));
                glowDisc(ctx, tw.x, tw.topY - Math.floor(tw.headH / 2), Math.round(9 * sc), "#fff9e4", clamp(0.45 * N * pulse, 0, 0.85));
            }
            // Focos bajo las viseras laterales.
            for (var sd = -1; sd <= 1; sd += 2) {
                for (var k = 4; k < st.visorSpan - 2; k += Math.max(8, Math.round(10 * sc))) {
                    var vx = sd < 0 ? st.bowlL + k : st.bowlR - k;
                    var vy = Math.round(st.yVisorTop + (st.yRim - st.yVisorTop) * (k / Math.max(1, st.visorSpan))) + Math.round(3 * sc);
                    rect(ctx, vx, vy, 2, 1, "#fff6d8");
                }
            }
        }

        // 2. Vallas LED perimetrales animadas con patrones geométricos (y ¡GOL! al anotar).
        var ledL = Math.round(st.cx - st.pitchTopW * 0.53), ledR = Math.round(st.cx + st.pitchTopW * 0.53);
        var ledH = Math.max(3, Math.round(3 * sc)), ledY = st.yLed - ledH;
        var tick = Math.floor(t * (OPT.noFlash ? 2 : 6));
        if (st.goalT > 0) {
            var flashG = OPT.noFlash ? 1 : (Math.floor(t * 8) % 2);
            var gBg = flashG ? "#ffd644" : "#ff4e6a";
            var gFg = flashG ? "#181c2c" : "#ffffff";
            rect(ctx, ledL, ledY, ledR - ledL, ledH, gBg);
            for (x = ledL + 4; x < ledR - 6; x += 10) {
                rect(ctx, x, ledY + 1, 4, Math.max(1, ledH - 2), gFg);
            }
        } else {
            var mode = Math.floor((t + st.ledPh) / 8) % 3;
            for (x = ledL; x < ledR; x += 2) {
                var pat;
                if (mode === 0) {
                    pat = ((Math.floor(x / 4) + tick) % 4 === 0) ? st.kits.a.shirt : [36, 198, 224];
                } else if (mode === 1) {
                    pat = ((Math.floor(x / 6) - tick) % 3 === 0) ? [252, 206, 68] : st.kits.b.shirt;
                } else {
                    pat = (Math.sin(x * 0.18 + t * 3) > 0) ? [98, 232, 146] : [58, 92, 204];
                }
                var cLed = N > 0.25 ? pat : mix(lit(pat, P), pat, 0.45);
                rect(ctx, x, ledY, 2, ledH, css(cLed));
            }
        }

        // 3. Pantalla del marcador electrónico central (LOC vs VIS, marcador y reloj real).
        var B = st.board;
        rect(ctx, B.x + 1, B.y + 1, B.w - 2, B.h - 2, "#101522");
        rect(ctx, B.x + 2, B.y + 2, 4, 5, css(st.kits.a.shirt));
        rect(ctx, B.x + B.w - 6, B.y + 2, 4, 5, css(st.kits.b.shirt));
        if (st.phase === "suspend") {
            drawText(ctx, "PAUSA", B.x + Math.floor((B.w - 19) / 2), B.y + 2, "#ffb04a", 1);
        } else if (st.goalT > 0 && (OPT.noFlash || Math.floor(t * 6) % 2 === 0)) {
            drawText(ctx, "GOL!", B.x + Math.floor((B.w - 15) / 2), B.y + 2, "#ffd84a", 1);
        } else {
            var scoreTxt = st.scoreA + "-" + st.scoreB;
            drawText(ctx, "LOC", B.x + 7, B.y + 2, "#b8d4ff", 1);
            drawText(ctx, scoreTxt, B.x + Math.floor((B.w - 11) / 2), B.y + 2, "#ffe268", 1);
            drawText(ctx, "VIS", B.x + B.w - 18, B.y + 2, "#ffc4d0", 1);
        }
        // Reloj en la fila inferior del marcador.
        var clk = clockStr(t);
        drawText(ctx, clk, B.x + Math.floor((B.w - 19) / 2), B.y + 9, "#7ef4c8", 1);

        // 4. Banderines de esquina ondeando y copas de árboles exteriores meciéndose con la brisa.
        var flagWind = Math.round(Math.sin(t * 3.2));
        var corners = [pitchPt(st, -1, 0), pitchPt(st, 1, 0), pitchPt(st, -1, 1), pitchPt(st, 1, 1)];
        for (i = 0; i < corners.length; i++) {
            var cp = corners[i], cx0 = Math.round(cp.x), cy0 = Math.round(cp.y);
            rect(ctx, cx0, cy0 - 5, 1, 5, "#f4f4f8");
            rect(ctx, cx0 + 1, cy0 - 5 + (i % 2 === 0 ? 0 : Math.max(0, flagWind)), 3, 2, i < 2 ? "#ff6248" : "#ffd248");
        }

        var leafBase = lit([66, 134, 74], P);
        if (P.snowCover > 0.2) leafBase = mix(leafBase, lit([236, 240, 248], P), P.snowCover * 0.55);
        var leafC = css(leafBase), leafD = css(mul(leafBase, 0.74)), leafL = css(mix(leafBase, [210, 244, 170], 0.24));
        for (i = 0; i < st.plazaTrees.length; i++) {
            var tr = st.plazaTrees[i];
            var sway = Math.round(Math.sin(t * 1.6 + tr.seed) * 1.1);
            disc(ctx, tr.x + sway, tr.y - tr.r * 1.5 + 1, tr.r, leafD);
            disc(ctx, tr.x + sway - 1, tr.y - tr.r * 1.5, tr.r - 1, leafC);
            disc(ctx, tr.x + sway - 2, tr.y - tr.r * 1.5 - 2, Math.max(2, Math.round(tr.r * 0.45)), leafL);
        }
    }

    function stepEstadio(w, dt, hour, P) {
        var st = w.st, R = Math.random, i;
        if (st.towerPulse > 0) st.towerPulse = Math.max(0, st.towerPulse - dt);
        if (st.goalT > 0) st.goalT = Math.max(0, st.goalT - dt);
        if (st.ball.netRippleL > 0) st.ball.netRippleL = Math.max(0, st.ball.netRippleL - dt * 1.8);
        if (st.ball.netRippleR > 0) st.ball.netRippleR = Math.max(0, st.ball.netRippleR - dt * 1.8);

        // Evitar repartidores en caja o patinetas raras si llueve mucho; algunos llevan camiseta del equipo.
        for (i = 0; i < w.people.length; i++) {
            var wp = w.people[i];
            if (!wp.dpTagged) {
                wp.dpTagged = true;
                if (R() < 0.48) wp.top = R() < 0.55 ? st.kits.a.shirt : st.kits.b.shirt;
            }
        }

        // «La ola» recorriendo las gradas periódicamente de izquierda a derecha.
        if (st.waveActive) {
            st.waveX += (95 * st.sc) * dt;
            if (st.waveX > st.bowlR + 28) {
                st.waveActive = false;
                st.waveTimer = 18 + R() * 22;
            }
        } else {
            st.waveTimer -= dt;
            if (st.waveTimer <= 0) {
                st.waveActive = true;
                st.waveX = st.bowlL - 20;
            }
        }

        // Flashes de cámaras en las gradas de noche (respetando estrictamente OPT.noFlash).
        for (i = st.flashes.length - 1; i >= 0; i--) {
            st.flashes[i].life -= dt;
            if (st.flashes[i].life <= 0) st.flashes.splice(i, 1);
        }
        if (!OPT.noFlash && P.night > 0.35 && st.fans.length > 0) {
            var flashRate = st.goalT > 0 ? 9.0 : (st.ball.mode === "shot" ? 4.5 : 1.4);
            if (R() < dt * flashRate && st.flashes.length < 8) {
                var ff = st.fans[Math.floor(R() * st.fans.length)];
                st.flashes.push({ x: ff.x, y: ff.y - 2, life: 0.14 });
            }
        }

        // Confeti cayendo tras los goles.
        for (i = st.confetti.length - 1; i >= 0; i--) {
            var cf = st.confetti[i];
            cf.ph += dt * 5;
            cf.x += (cf.vx + Math.sin(cf.ph) * 8) * dt;
            cf.y += cf.vy * dt;
            cf.life -= dt;
            if (cf.life <= 0 || cf.y > st.yWall) st.confetti.splice(i, 1);
        }

        // Aves de dos tamaños cruzando sobre el estadio.
        st.birdT -= dt;
        if (st.birdT <= 0) {
            st.birdT = 7 + R() * 14;
            if (st.birds.length < 4 && P.rain < 0.5) {
                var bd = R() < 0.5 ? 1 : -1, big = R() < 0.45;
                st.birds.push({
                    x: bd > 0 ? -12 : w.W + 12,
                    y: 10 + R() * Math.max(16, st.yRim - 16),
                    dir: bd,
                    speed: (big ? 13 : 21) + R() * 6,
                    big: big,
                    ph: R() * 6.28
                });
            }
        }
        for (i = st.birds.length - 1; i >= 0; i--) {
            var b = st.birds[i];
            b.x += b.dir * b.speed * dt;
            b.ph += dt * (b.big ? 5 : 9);
            if (b.x < -20 || b.x > w.W + 20) st.birds.splice(i, 1);
        }

        // Simulación del partido de fútbol (con tormenta o aguacero se suspende).
        var stormy = !P.snow && (w.storm || P.rain > 0.85);
        if (stormy && st.phase !== "suspend") { st.phase = "suspend"; st.goalT = 0; st.ball.mode = "loose"; st.ball.owner = null; }
        else if (!stormy && st.phase === "suspend" && P.rain < 0.6) { st.phase = "kickoff"; st.phaseT = 2.5; st.goalTeam = R() < 0.5 ? 0 : 1; st.ball.u = 0; st.ball.v = 0.5; }
        stepSoccerMatch(w, dt, R);
        stepEstadioFill(w, dt, hour, P);
    }

    function stepSoccerMatch(w, dt, R) {
        var st = w.st, B = st.ball, i;

        for (i = 0; i < st.players.length; i++) {
            if (st.players[i].kickT > 0) st.players[i].kickT = Math.max(0, st.players[i].kickT - dt);
        }
        for (i = 0; i < 2; i++) {
            if (st.keepers[i].diveT > 0) st.keepers[i].diveT = Math.max(0, st.keepers[i].diveT - dt);
            if (st.linesmen[i].flagT > 0) st.linesmen[i].flagT = Math.max(0, st.linesmen[i].flagT - dt);
        }

        if (st.phase === "suspend") {
            // Todos caminan a las bancas; el balón queda quieto en el centro.
            for (i = 0; i < st.players.length; i++) {
                var sp = st.players[i];
                var su = (sp.team === 0 ? -0.36 : 0.36) + (sp.idx - 2) * 0.05, sv = -0.02 + (sp.idx % 2) * 0.04;
                var sdu = su - sp.u, sdv = sv - sp.v, sdl = Math.sqrt(sdu * sdu + sdv * sdv);
                if (sdl > 0.01) { var sm = Math.min(sdl, 0.3 * dt); sp.u += (sdu / sdl) * sm; sp.v += (sdv / sdl) * sm; sp.dir = sdu >= 0 ? 1 : -1; sp.dist += sm * 48; }
            }
            var rdu0 = 0 - st.ref.u, rdv0 = -0.02 - st.ref.v, rdl0 = Math.sqrt(rdu0 * rdu0 + rdv0 * rdv0);
            if (rdl0 > 0.01) { var rm0 = Math.min(rdl0, 0.3 * dt); st.ref.u += (rdu0 / rdl0) * rm0; st.ref.v += (rdv0 / rdl0) * rm0; st.ref.dist += rm0 * 48; }
            B.u = 0; B.v = 0.5; B.z = 0;
            return;
        }

        if (st.phase === "goal") {
            st.phaseT -= dt;
            // Los anotadores corren hacia la banda levantando los brazos; rivales regresan al centro.
            for (i = 0; i < st.players.length; i++) {
                var gp = st.players[i];
                var gtU = gp.team === st.goalTeam ? (st.goalTeam === 0 ? 0.55 - gp.idx * 0.08 : -0.55 + gp.idx * 0.08) : gp.hu * 0.5;
                var gtV = gp.team === st.goalTeam ? (0.72 + (gp.idx % 3) * 0.08) : gp.hv;
                var gdu = gtU - gp.u, gdv = gtV - gp.v, gd = Math.sqrt(gdu * gdu + gdv * gdv);
                if (gd > 0.01) {
                    var stepG = Math.min(gd, 0.42 * dt);
                    gp.u += (gdu / gd) * stepG;
                    gp.v += (gdv / gd) * stepG;
                    gp.dir = gdu >= 0 ? 1 : -1;
                    gp.dist += stepG * 55;
                }
            }
            if (st.phaseT <= 0) {
                st.phase = "kickoff";
                st.phaseT = 1.1;
                B.u = 0; B.v = 0.5; B.z = 0; B.mode = "loose"; B.owner = null;
            }
            return;
        }

        if (st.phase === "kickoff") {
            st.phaseT -= dt;
            for (i = 0; i < st.players.length; i++) {
                var kp = st.players[i];
                var kdu = kp.hu - kp.u, kdv = kp.hv - kp.v, kd = Math.sqrt(kdu * kdu + kdv * kdv);
                if (kd > 0.01) {
                    var stepK = Math.min(kd, 0.52 * dt);
                    kp.u += (kdu / kd) * stepK;
                    kp.v += (kdv / kd) * stepK;
                    kp.dir = kdu >= 0 ? 1 : -1;
                    kp.dist += stepK * 50;
                }
            }
            if (st.phaseT <= 0) {
                st.phase = "play";
                var nextTeam = st.goalTeam === 0 ? 1 : 0;
                var starter = st.players[nextTeam === 0 ? 2 : 7];
                B.owner = starter;
                B.mode = "dribble";
                B.passesLeft = 2 + Math.floor(R() * 3);
                B.actTimer = 0.6 + R() * 0.5;
            }
            return;
        }

        // Fase normal de juego ("play").
        if (B.mode === "dribble" && B.owner) {
            var ow = B.owner;
            var atkDir = ow.team === 0 ? 1 : -1;
            // Conduce hacia el arco rival con ligera variación vertical.
            ow.u = clamp(ow.u + atkDir * 0.24 * dt, -0.84, 0.84);
            ow.v = clamp(ow.v + Math.sin(ow.dist * 0.2 + ow.idx) * 0.10 * dt, 0.14, 0.88);
            ow.dir = atkDir;
            ow.dist += 16 * dt;
            B.u = ow.u + atkDir * 0.035;
            B.v = ow.v + 0.01;
            B.z = Math.abs(Math.sin(ow.dist * 0.7)) * 1.2;

            B.actTimer -= dt;
            var nearBox = (ow.team === 0 && ow.u > 0.46) || (ow.team === 1 && ow.u < -0.46);
            if (B.actTimer <= 0 || nearBox) {
                if (nearBox && (B.passesLeft <= 0 || R() < 0.65)) {
                    triggerShotToGoal(w, ow.team, false);
                } else {
                    // Pase a un compañero mejor ubicado (o cambio de banda).
                    var mates = [];
                    for (i = 0; i < st.players.length; i++) {
                        var m = st.players[i];
                        if (m !== ow && m.team === ow.team) mates.push(m);
                    }
                    // Pequeña probabilidad de intercepción para cambiar de posesión.
                    if (R() < 0.20) {
                        mates = [];
                        for (i = 0; i < st.players.length; i++) {
                            if (st.players[i].team !== ow.team) mates.push(st.players[i]);
                        }
                    }
                    var recv = mates[Math.floor(R() * mates.length)] || st.players[0];
                    ow.kickT = 0.25;
                    B.owner = null;
                    B.mode = "pass";
                    B.targetPlayer = recv;
                    B.su = B.u; B.sv = B.v;
                    B.tu = clamp(recv.u + (recv.team === 0 ? 0.10 : -0.10), -0.80, 0.80);
                    B.tv = clamp(recv.v + (R() - 0.5) * 0.12, 0.14, 0.88);
                    B.prog = 0;
                    var pDist = Math.sqrt((B.tu - B.su) * (B.tu - B.su) + (B.tv - B.sv) * (B.tv - B.sv));
                    B.dur = clamp(0.38 + pDist * 0.55, 0.35, 0.95);
                    B.arc = pDist > 0.45 ? 6 + R() * 5 : (R() < 0.3 ? 3 : 0.6);
                    B.passesLeft--;
                }
            }
        } else if (B.mode === "pass") {
            B.prog += dt / B.dur;
            var uP = clamp(B.prog, 0, 1);
            // A ras de pasto el balón sale rápido y se frena por el roce; por el aire va parejo.
            var uE = B.arc < 2 ? 1 - Math.pow(1 - uP, 1.8) : uP;
            B.u = B.su + (B.tu - B.su) * uE;
            B.v = B.sv + (B.tv - B.sv) * uE;
            B.z = Math.sin(uP * Math.PI) * B.arc;
            if (B.targetPlayer) {
                var tp = B.targetPlayer;
                var dtu = B.tu - tp.u, dtv = B.tv - tp.v, dtl = Math.sqrt(dtu * dtu + dtv * dtv);
                if (dtl > 0.005) {
                    var mvT = Math.min(dtl, 0.52 * dt);
                    tp.u += (dtu / dtl) * mvT;
                    tp.v += (dtv / dtl) * mvT;
                    tp.dir = dtu >= 0 ? 1 : -1;
                    tp.dist += mvT * 56;
                }
            }
            if (B.prog >= 1) {
                B.z = 0;
                B.owner = B.targetPlayer || st.players[0];
                B.mode = "dribble";
                if (B.passesLeft < 0) B.passesLeft = 2 + Math.floor(R() * 2);
                B.actTimer = 0.55 + R() * 0.65;
            }
        } else if (B.mode === "shot") {
            B.prog += dt / B.dur;
            var uS = clamp(B.prog, 0, 1);
            B.u = B.su + (B.tu - B.su) * uS;
            B.v = B.sv + (B.tv - B.sv) * uS;
            B.z = Math.sin(uS * Math.PI * 0.92) * B.arc;
            if (B.prog >= 1) {
                if (B.willScore) {
                    B.z = 1;
                    spawnGoalCelebration(w, B.shotTeam);
                    return;
                } else {
                    // Atajada del portero: despeje largo hacia el mediocampo.
                    var defTeam = B.shotTeam === 0 ? 1 : 0;
                    var gk = st.keepers[defTeam];
                    var outMate = st.players[defTeam === 0 ? 2 : 7];
                    B.su = gk.u; B.sv = gk.v;
                    B.tu = outMate.u; B.tv = outMate.v;
                    B.targetPlayer = outMate;
                    B.mode = "pass";
                    B.prog = 0;
                    B.dur = 0.75;
                    B.arc = 8;
                    B.passesLeft = 2 + Math.floor(R() * 2);
                }
            }
        } else {
            B.owner = st.players[2];
            B.mode = "dribble";
            B.actTimer = 0.6;
        }

        // Movimiento colectivo de los demás jugadores acompañando la jugada.
        var shiftU = B.u * 0.42;
        for (i = 0; i < st.players.length; i++) {
            var pl = st.players[i];
            if (pl === B.owner || (B.mode === "pass" && pl === B.targetPlayer)) continue;
            var wantU = clamp(pl.hu + shiftU + Math.sin(pl.dist * 0.08 + i) * 0.05, -0.84, 0.84);
            var wantV = clamp(pl.hv + (B.v - 0.5) * 0.22 + Math.cos(pl.dist * 0.07 + i) * 0.04, 0.12, 0.90);
            var du = wantU - pl.u, dv = wantV - pl.v, dl = Math.sqrt(du * du + dv * dv);
            if (dl > 0.008) {
                var sp = Math.min(dl, 0.30 * dt);
                pl.u += (du / dl) * sp;
                pl.v += (dv / dl) * sp;
                pl.dir = du >= 0 ? 1 : -1;
                pl.dist += sp * 48;
            } else {
                pl.dir = B.u >= pl.u ? 1 : -1;
            }
        }

        // Porteros siguiendo la altura del balón bajo los tres palos.
        for (i = 0; i < 2; i++) {
            var kpr = st.keepers[i];
            var kvTarget = kpr.diveT > 0 ? kpr.diveV : clamp(0.50 + (B.v - 0.50) * 0.36, 0.36, 0.64);
            var kdv2 = kvTarget - kpr.v;
            kpr.v += clamp(kdv2, -dt * (kpr.diveT > 0 ? 1.4 : 0.45), dt * (kpr.diveT > 0 ? 1.4 : 0.45));
            kpr.dir = i === 0 ? 1 : -1;
            kpr.dist += Math.abs(kdv2) * 30;
        }

        // Árbitro siguiendo la jugada a distancia prudente y jueces de línea en la banda.
        var refU = clamp(B.u * 0.62 + 0.08, -0.65, 0.65), refV = clamp(B.v - 0.16, 0.14, 0.84);
        var rdu = refU - st.ref.u, rdv = refV - st.ref.v, rdl = Math.sqrt(rdu * rdu + rdv * rdv);
        if (rdl > 0.01) {
            var rsp = Math.min(rdl, 0.32 * dt);
            st.ref.u += (rdu / rdl) * rsp;
            st.ref.v += (rdv / rdl) * rsp;
            st.ref.dir = rdu >= 0 ? 1 : -1;
            st.ref.dist += rsp * 46;
        }
        st.linesmen[0].u = clamp(B.u * 0.75, -0.82, -0.02);
        st.linesmen[0].dir = B.u >= st.linesmen[0].u ? 1 : -1;
        st.linesmen[0].dist += dt * 8;
        st.linesmen[1].u = clamp(B.u * 0.75, 0.02, 0.82);
        st.linesmen[1].dir = B.u >= st.linesmen[1].u ? 1 : -1;
        st.linesmen[1].dist += dt * 8;
    }

    // Dibujo de un jugador en miniatura nítida (camiseta, pantaloncillo, medias y brazos animados).
    function drawMiniAthlete(ctx, x, y, dir, dist, skinC, hairC, shirtC, shortC, sockC, armsUp, dive) {
        x = Math.round(x); y = Math.round(y);
        if (dive) {
            // Portero lanzándose en horizontal a atajar.
            var dx = dir > 0 ? -3 : -4;
            rect(ctx, x + dx, y - 3, 5, 2, shirtC);
            rect(ctx, x + dx + (dir > 0 ? 5 : -2), y - 3, 2, 2, skinC);
            rect(ctx, x + dx + (dir > 0 ? 7 : -4), y - 4, 2, 1, "#f4f6fa"); // guantes
            rect(ctx, x + dx + (dir > 0 ? -2 : 5), y - 3, 2, 2, shortC);
            rect(ctx, x + dx + (dir > 0 ? -4 : 7), y - 2, 2, 1, sockC);
            return;
        }
        var stride = Math.floor(dist) % 4;
        // Sombra sobre el césped.
        ctx.globalAlpha = 0.24;
        rect(ctx, x - 2, y, 5, 1, "#102414");
        ctx.globalAlpha = 1;
        // Cabeza y cabello.
        rect(ctx, x - 1, y - 9, 3, 1, hairC);
        rect(ctx, x - 1, y - 8, 3, 2, skinC);
        rect(ctx, dir > 0 ? x - 1 : x + 1, y - 8, 1, 1, hairC);
        // Camiseta y brazos.
        rect(ctx, x - 1, y - 6, 3, 3, shirtC);
        if (armsUp) {
            rect(ctx, x - 2, y - 8, 1, 3, shirtC);
            rect(ctx, x + 2, y - 8, 1, 3, shirtC);
            rect(ctx, x - 2, y - 9, 1, 1, skinC);
            rect(ctx, x + 2, y - 9, 1, 1, skinC);
        } else {
            var armF = stride === 0 ? 1 : (stride === 2 ? -1 : 0);
            rect(ctx, x - 2, y - 6 + (armF > 0 ? 1 : 0), 1, 2, skinC);
            rect(ctx, x + 2, y - 6 + (armF < 0 ? 1 : 0), 1, 2, skinC);
        }
        // Pantaloncillo y piernas en carrera.
        rect(ctx, x - 1, y - 3, 3, 1, shortC);
        if (stride === 0 || stride === 2) {
            var fL = stride === 0 ? -2 : 1, fR = stride === 0 ? 2 : -1;
            rect(ctx, x + fL, y - 2, 1, 1, skinC);
            rect(ctx, x + fL, y - 1, 1, 1, sockC);
            rect(ctx, x + fR, y - 2, 1, 1, skinC);
            rect(ctx, x + fR, y - 1, 1, 1, sockC);
        } else {
            rect(ctx, x - 1, y - 2, 1, 1, skinC);
            rect(ctx, x + 1, y - 2, 1, 1, skinC);
            rect(ctx, x - 1, y - 1, 1, 1, sockC);
            rect(ctx, x + 1, y - 1, 1, 1, sockC);
        }
    }

    // Portería en perspectiva lateral con red blanca que se agita al entrar un gol.
    function drawSoccerGoal(ctx, st, P, side, ripple) {
        var topIn = pitchPt(st, side * 1.0, 0.37), botIn = pitchPt(st, side * 1.0, 0.63);
        var depth = Math.max(5, Math.round(7 * st.sc)) * side;
        var gH = Math.max(10, Math.round(12 * st.sc));
        var bulge = ripple > 0 ? Math.round(Math.sin(ripple * 16) * 2 * side) : 0;
        var postC = L([246, 248, 252], P), netC = L([210, 220, 232], P);

        var xFT = Math.round(topIn.x), yFT = Math.round(topIn.y);
        var xFB = Math.round(botIn.x), yFB = Math.round(botIn.y);
        var xBT = xFT + depth + bulge, xBB = xFB + depth + bulge;

        // Malla de la red (fondo y laterales).
        ctx.globalAlpha = 0.58;
        for (var r = 2; r <= gH; r += 2) {
            pixLine(ctx, xFT, yFT - r, xBT, yFT - r + 1, netC, 1);
            pixLine(ctx, xFB, yFB - r, xBB, yFB - r + 1, netC, 1);
            pixLine(ctx, xBT, yFT - r + 1, xBB, yFB - r + 1, netC, 1);
        }
        for (var v = 0; v <= 4; v++) {
            var u = v / 4;
            var mxF = Math.round(xFT + (xFB - xFT) * u), myF = Math.round(yFT + (yFB - yFT) * u);
            var mxB = Math.round(xBT + (xBB - xBT) * u);
            pixLine(ctx, mxB, myF, mxB, myF - gH + 1, netC, 1);
            pixLine(ctx, mxF, myF - gH, mxB, myF - gH + 1, netC, 1);
        }
        ctx.globalAlpha = 1;

        // Postes blancos y travesaño.
        rect(ctx, xFT, yFT - gH, 1, gH + 1, postC);
        pixLine(ctx, xFT, yFT - gH, xFB, yFB - gH, postC, 1);
        rect(ctx, xFB, yFB - gH, 2, gH + 1, postC);
    }

    function lifeEstadio(ctx, w, P, t) {
        var st = w.st, i;

        // 1. Aves de dos tamaños cruzando sobre el estadio.
        var birdDark = L([52, 58, 76], P), birdLight = L([234, 238, 246], P);
        for (i = 0; i < st.birds.length; i++) {
            var bd = st.birds[i], bx = Math.round(bd.x), by = Math.round(bd.y + Math.sin(bd.ph * 0.5) * 1.5);
            var up = Math.floor(bd.ph) % 2 === 0;
            if (bd.big) {
                rect(ctx, bx - 1, by, 3, 1, birdLight);
                if (up) { rect(ctx, bx - 3, by - 1, 2, 1, birdDark); rect(ctx, bx + 2, by - 1, 2, 1, birdDark); }
                else { rect(ctx, bx - 3, by + 1, 2, 1, birdDark); rect(ctx, bx + 2, by + 1, 2, 1, birdDark); }
            } else {
                rect(ctx, bx, by, 2, 1, birdDark);
                rect(ctx, bx - 1, up ? by - 1 : by + 1, 1, 1, birdDark);
                rect(ctx, bx + 2, up ? by - 1 : by + 1, 1, 1, birdDark);
            }
        }

        // 2. Tribuna viva a 12 fps: aficionados respirando, alzando brazos, «la ola» y festejos.
        var rainUmb = P.rain > 0.3 && !P.snow;
        for (i = 0; i < st.fans.length; i++) {
            var f = st.fans[i];
            var waveDist = st.waveActive ? Math.abs(f.x - st.waveX) : 999;
            var inWave = waveDist < 16 * st.sc;
            var waveLift = inWave ? Math.round((1 - waveDist / (16 * st.sc)) * 3) : 0;
            var goalJump = st.goalT > 0 ? Math.round(Math.abs(Math.sin(t * 11 + f.ph)) * 2.4) : 0;
            var idleBob = (st.goalT <= 0 && !inWave && Math.sin(t * 2.8 + f.ph) > 0.78) ? 1 : 0;
            var fy = f.y - waveLift - goalJump - idleBob;

            // Colores en caché: solo cambian con la paleta (cada ~30 s).
            if (f.cP !== P) {
                f.cP = P;
                f.cc = [L(f.col, P), L(f.skin, P), f.umb ? L(f.umb, P) : null, f.scarf ? L(f.scarf, P) : null];
            }
            var fc = f.cc[0], sk = f.cc[1];
            rect(ctx, f.x, fy, 2, 2, fc);
            rect(ctx, f.x, fy - 1, 2, 1, sk);
            // Con lluvia, algunos abren el paraguas.
            if (rainUmb && f.umb) {
                rect(ctx, f.x - 1, fy - 3, 4, 1, f.cc[2]);
                rect(ctx, f.x, fy - 4, 2, 1, f.cc[2]);
                continue;
            }
            if (inWave || st.goalT > 0 || (f.enth > 0.82 && Math.sin(t * 4.5 + f.ph) > 0.65)) {
                rect(ctx, f.x - 1, fy - 2, 1, 2, fc);
                rect(ctx, f.x + 2, fy - 2, 1, 2, fc);
                if (f.scarf && (inWave || st.goalT > 0)) {
                    rect(ctx, f.x - 1, fy - 3, 4, 1, f.cc[3]);
                }
            }
        }

        // Banderas ondeando en la tribuna.
        for (i = 0; i < st.flags.length; i++) {
            var fl = st.flags[i];
            var spd = st.goalT > 0 ? 11 : 5;
            var sw = Math.round(Math.sin(t * spd + fl.ph) * 2);
            rect(ctx, fl.x, fl.y - 6, 1, 5, L([220, 220, 228], P));
            rect(ctx, fl.x + 1, fl.y - 6 + (sw > 0 ? 0 : 1), 4, 3, L(fl.col, P));
            rect(ctx, fl.x + 3, fl.y - 6 + (sw < 0 ? 0 : 1), 2, 3, L(fl.col2, P));
        }

        // Flashes de cámaras en las gradas.
        if (!OPT.noFlash) {
            for (i = 0; i < st.flashes.length; i++) {
                var cm = st.flashes[i];
                ctx.globalAlpha = 0.55;
                rect(ctx, cm.x - 1, cm.y - 1, 4, 4, "#ffffff");
                ctx.globalAlpha = 1;
                rect(ctx, cm.x, cm.y, 2, 2, "#fffef0");
            }
        }

        lifeEstadioFill(ctx, w, P, t, "pitch");

        // 3. Partido en la cancha ordenado por profundidad Y (jugadores, porteros, árbitro, jueces, balón y arcos).
        var actors = [];
        var kitA = st.kits.a, kitB = st.kits.b;
        for (i = 0; i < st.players.length; i++) {
            var pl = st.players[i], pos = pitchPt(st, pl.u, pl.v);
            actors.push({ y: pos.y, kind: "player", o: pl, x: pos.x });
        }
        for (i = 0; i < 2; i++) {
            var kp = st.keepers[i], kpos = pitchPt(st, kp.u, kp.v);
            actors.push({ y: kpos.y, kind: "keeper", o: kp, x: kpos.x });
        }
        var rpos = pitchPt(st, st.ref.u, st.ref.v);
        actors.push({ y: rpos.y, kind: "ref", o: st.ref, x: rpos.x });
        for (i = 0; i < 2; i++) {
            var lm = st.linesmen[i], lpos = pitchPt(st, lm.u, clamp(lm.v, -0.05, 1.05));
            actors.push({ y: lpos.y, kind: "linesman", o: lm, x: lpos.x });
        }
        var bpos = pitchPt(st, st.ball.u, st.ball.v);
        actors.push({ y: bpos.y + 0.2, kind: "ball", x: bpos.x, z: st.ball.z });

        actors.sort(function (a, b) { return a.y - b.y; });

        // Parte trasera de las porterías antes de los jugadores cercanos, o dibujadas integradas:
        // como son vistas en oblicuo lateral, dibujamos portería izquierda y derecha con su red.
        drawSoccerGoal(ctx, st, P, -1, st.ball.netRippleL);
        drawSoccerGoal(ctx, st, P, 1, st.ball.netRippleR);

        for (i = 0; i < actors.length; i++) {
            var ac = actors[i];
            if (ac.kind === "player") {
                var p = ac.o, kt = p.team === 0 ? kitA : kitB;
                var celeb = st.goalT > 0 && p.team === st.goalTeam;
                var jumpC = celeb ? Math.round(Math.abs(Math.sin(t * 12 + p.idx)) * 2) : 0;
                drawMiniAthlete(ctx, ac.x, ac.y - jumpC, p.dir, p.dist,
                    L(p.skin, P), L(p.hair, P),
                    L(kt.shirt, P), L(kt.shorts, P), L(kt.socks, P),
                    celeb, false);
            } else if (ac.kind === "keeper") {
                var gk = ac.o, gkt = gk.team === 0 ? kitA : kitB;
                drawMiniAthlete(ctx, ac.x, ac.y, gk.dir, gk.dist,
                    L(gk.skin, P), L(gk.hair, P),
                    L(gkt.gk, P), L([36, 38, 48], P), L(gkt.gk, P),
                    false, gk.diveT > 0.15);
            } else if (ac.kind === "ref") {
                var rf = ac.o;
                drawMiniAthlete(ctx, ac.x, ac.y, rf.dir, rf.dist,
                    L(rf.skin, P), L(rf.hair, P),
                    L([36, 40, 48], P), L([28, 30, 38], P), L([36, 40, 48], P),
                    false, false);
            } else if (ac.kind === "linesman") {
                var ln = ac.o;
                drawMiniAthlete(ctx, ac.x, ac.y, ln.dir, ln.dist,
                    L(ln.skin, P), L(ln.hair, P),
                    L([238, 210, 52], P), L([30, 32, 42], P), L([30, 32, 42], P),
                    ln.flagT > 0, false);
                // Banderín a cuadros naranja/amarillo.
                var fx = Math.round(ac.x) + (ln.dir > 0 ? 2 : -3);
                var fy = Math.round(ac.y) - (ln.flagT > 0 ? 10 : 6);
                rect(ctx, fx, fy, 2, 2, "#ff6830");
                rect(ctx, fx + 1, fy, 1, 1, "#ffe048");
            } else if (ac.kind === "ball") {
                var bx2 = Math.round(ac.x), by2 = Math.round(ac.y), bz = Math.round(ac.z);
                ctx.globalAlpha = 0.30;
                rect(ctx, bx2 - 1, by2, 2, 1, "#0d1f10");
                ctx.globalAlpha = 1;
                rect(ctx, bx2 - 1, by2 - 2 - bz, 2, 2, P.snowCover > 0.25 ? L([250, 130, 40], P) : L([248, 250, 252], P));
                // Con el pasto encharcado el balón levanta agua al rodar.
                if (P.rain > 0.3 && !P.snow && bz < 1 && (st.ball.mode === "pass" || st.ball.mode === "dribble") && Math.floor(t * 12) % 2 === 0) {
                    ctx.globalAlpha = 0.6;
                    rect(ctx, bx2 - 2, by2 - 2, 1, 1, "#dcecff");
                    rect(ctx, bx2 + 2, by2 - 3, 1, 1, "#dcecff");
                    ctx.globalAlpha = 1;
                }
                if ((Math.floor(t * 10) % 2) === 0) {
                    rect(ctx, bx2, by2 - 2 - bz, 1, 1, L([40, 44, 56], P));
                }
            }
        }

        // 4. Lluvia de confeti festivo cuando hay gol.
        for (i = 0; i < st.confetti.length; i++) {
            var cf = st.confetti[i];
            var wConf = Math.sin(cf.ph * 2) > 0 ? 2 : 1;
            rect(ctx, cf.x, cf.y, wConf, 1, css(cf.col));
        }

        lifeEstadioFill(ctx, w, P, t, "plaza");
    }

    function frontEstadio(ctx, w, P) {
        var W = w.W, H = w.H, st = w.st, x;
        var snowK = P.snowCover, snowC = lit([238, 242, 250], P);
        // Bolardos bajos y arbustos ornamentales en los extremos del paseo exterior.
        var bush = mix(lit([54, 108, 64], P), snowC, snowK * 0.6);
        var bushC = css(bush), bushD = css(mul(bush, 0.72));
        for (x = 4; x < Math.min(40, Math.round(W * 0.14)); x += 8) {
            disc(ctx, x, H + 1, 5, bushD);
            disc(ctx, x - 1, H + 1, 4, bushC);
            disc(ctx, W - x, H + 1, 5, bushD);
            disc(ctx, W - x - 1, H + 1, 4, bushC);
        }
        var postC = L([62, 66, 82], P);
        for (x = Math.round(W * 0.20); x <= Math.round(W * 0.80); x += Math.max(32, Math.round(44 * st.sc))) {
            rect(ctx, x, H - 4, 2, 4, postC);
            rect(ctx, x, H - 5, 2, 1, L(st.kits.a.shirt, P));
        }
    }

    function pokeEstadio(w, x, y) {
        var st = w.st, i;
        var took = pokeEstadioFill(w, x, y);
        if (took) return took;
        // 1. Marcador electrónico o cualquiera de las 4 torres de reflectores: destello festivo.
        var B = st.board;
        if (x >= B.x - 4 && x <= B.x + B.w + 4 && y >= B.y - 4 && y <= B.y + B.h + 4) {
            st.towerPulse = 3.5;
            st.goalT = Math.max(st.goalT, 2.2);
            return "scoreboard";
        }
        for (i = 0; i < st.towers.length; i++) {
            var tw = st.towers[i];
            if (Math.abs(x - tw.x) <= tw.headW && y >= tw.topY - tw.headH - 4 && y <= tw.baseY) {
                st.towerPulse = 8.0;
                return "floodlight";
            }
        }
        // 2. Tocar la cancha o un jugador dispara jugada inmediata de tiro a gol con festejo y confeti.
        if (y >= st.yPitchTop - 4 && y <= st.yPitchBot + 4 && x >= st.bowlL && x <= st.bowlR) {
            var shootTeam = x < st.cx ? 1 : 0;
            triggerShotToGoal(w, shootTeam, true);
            return "goal_shot";
        }
        // 3. Tocar las gradas arranca «la ola» de inmediato.
        if (y >= st.yVisorTop && y < st.yPitchTop && x >= st.bowlL && x <= st.bowlR) {
            st.waveActive = true;
            st.waveX = st.bowlL - 12;
            return "stadium_wave";
        }
        return null;
    }

    SCENES.estadio_futbol = {
        create: createEstadio,
        draw: drawEstadio,
        front: frontEstadio,
        ambient: ambientEstadio,
        step: stepEstadio,
        life: lifeEstadio,
        poke: pokeEstadio
    };

    // ======================================================================================
    // ---------- escena 2: cancha_urbana (Cancha Urbana) ----------
    // ======================================================================================

    var CU_WALLS = [
        [164, 86, 70], [186, 134, 98], [134, 140, 156], [176, 108, 90],
        [148, 122, 112], [198, 168, 132], [116, 126, 146], [156, 94, 84]
    ];
    var CU_LAUNDRY = [
        [238, 92, 96], [88, 158, 232], [246, 240, 226],
        [244, 198, 78], [116, 204, 152], [208, 126, 214]
    ];
    var CU_NOTES = ["#5ff2ff", "#ffd65a", "#ff7ab8", "#9dff7a"];

    function courtPt(cu, u, v) {
        var y = cu.yCourtTop + v * (cu.yCourtBot - cu.yCourtTop);
        var halfW = (cu.courtTopW + (cu.courtBotW - cu.courtTopW) * v) * 0.5;
        return { x: cu.cx + u * halfW, y: y, halfW: halfW };
    }

    function createCancha(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y, k;
        var w = baseWorld(W, H, opts, "cancha_urbana");
        w.noWater = true; w.noBoats = true; w.noGulls = true;
        w.crowd = 11;
        w.hero = Math.round(W * 0.5);

        var sc = H / 270;
        var cx = w.hero;
        var yMetro = Math.round(H * 0.42);              // viaducto elevado del metro al fondo
        var yWallBot = Math.round(H * 0.60);            // pie de edificios, muro y reja
        var yCourtTop = Math.round(H * 0.635);          // línea lateral lejana de la cancha
        var yCourtBot = Math.round(H * 0.835);          // línea lateral cercana
        var ySidewalk = Math.round(H * 0.865);          // banqueta frontal con peatones, bicis y skates

        w.base = Math.round(H * 0.53);
        w.yW = yCourtTop;
        w.yP = yCourtBot;
        w.ground = ySidewalk;
        w.axis = yCourtTop;

        var courtTopW = Math.min(W - Math.round(20 * sc), Math.round(H * 0.80));
        courtTopW = Math.max(82, courtTopW);
        var courtBotW = Math.min(W - Math.round(8 * sc), Math.round(courtTopW * 1.16));

        var cu = w.cu = {
            sc: sc, cx: cx,
            yMetro: yMetro, yWallBot: yWallBot,
            yCourtTop: yCourtTop, yCourtBot: yCourtBot, ySidewalk: ySidewalk,
            courtTopW: courtTopW, courtBotW: courtBotW,
            blds: [], farBlds: [], bldMask: [],
            trees: [], floods: [],
            winForce: {},
            scoreA: ri(R, 4, 14), scoreB: ri(R, 4, 14),
            flipAnim: 0, cheerT: 0, boomBoost: 0,
            notes: [], noteT: 1.4,
            metro: null, metroT: 8 + R() * 14,
            pigeons: [], pigeonT: 6 + R() * 10
        };

        for (x = 0; x < W; x++) cu.bldMask.push(false);

        // 1. Siluetas urbanas lejanas detrás del viaducto del metro.
        for (x = -8; x < W + 8; ) {
            var fw = ri(R, 12, 26), fh = ri(R, Math.round(28 * sc), Math.round(68 * sc));
            cu.farBlds.push({ x: x, w: fw, top: yWallBot - fh, id: ri(R, 1, 99999) });
            x += fw + ri(R, 1, 7);
        }

        // 2. Edificios de barrio con escaleras de incendio, tinacos y ropa tendida, dejando huecos
        // para que se vea pasar el metro elevado al fondo entre los edificios.
        var winId = 1;
        for (x = -ri(R, 2, 14); x < W + 6; ) {
            var bw = ri(R, Math.round(28 * sc), Math.round(48 * sc));
            var bh = ri(R, Math.round(52 * sc), Math.round(98 * sc));
            // Cerca del centro dejamos al menos un hueco medio para ver el metro iluminado.
            var gap = ri(R, Math.round(6 * sc), Math.round(16 * sc));
            var b = {
                x: x, w: bw, top: yWallBot - bh,
                col: pick(R, CU_WALLS),
                brick: R() < 0.55,
                fireEscape: bw >= Math.round(26 * sc) && R() < 0.68,
                tankX: R() < 0.72 ? ri(R, 3, Math.max(4, bw - 10)) : -1,
                tankWhite: R() < 0.32,
                line: bw >= Math.round(30 * sc) && R() < 0.55 ? {
                    a: x + 3, b: x + bw - 4, y: yWallBot - bh - Math.round(7 * sc),
                    items: [pick(R, CU_LAUNDRY), pick(R, CU_LAUNDRY), pick(R, CU_LAUNDRY), pick(R, CU_LAUNDRY)]
                } : null,
                wins: [], id: ri(R, 1, 99999), seed: ri(R, 1, 99999)
            };
            var ww = Math.max(3, Math.round(3 * sc)), wh = Math.max(4, Math.round(5 * sc));
            var gx = Math.max(3, Math.round(3 * sc)), gy = Math.max(4, Math.round(4 * sc));
            var cols = Math.max(2, Math.floor((bw - 6 + gx) / (ww + gx)));
            var sx0 = x + Math.floor((bw - (cols * (ww + gx) - gx)) / 2);
            for (y = b.top + Math.round(6 * sc); y + wh <= yWallBot - Math.round(18 * sc); y += wh + gy) {
                for (k = 0; k < cols; k++) {
                    var wn = {
                        x: sx0 + k * (ww + gx), y: y, w: ww, h: wh, id: winId++,
                        ac: R() < 0.12, plant: R() < 0.16, bId: b.id
                    };
                    b.wins.push(wn);
                    if (R() < 0.04) w.tvs.push(wn);
                }
            }
            cu.blds.push(b);
            // Marcar qué columnas tapan el viaducto del metro (si el edificio sube más arriba que el metro).
            if (b.top < yMetro - Math.round(2 * sc)) {
                for (var mx = Math.max(0, b.x); mx < Math.min(W, b.x + b.w); mx++) cu.bldMask[mx] = true;
            }
            x += bw + gap;
        }

        // Asegurar una ventana abierta al viaducto cerca del centro para lucir el metro nocturno.
        var openStart = Math.max(2, cx - Math.round(18 * sc)), openEnd = Math.min(W - 2, cx + Math.round(18 * sc));
        var anyOpen = false;
        for (x = openStart; x < openEnd; x++) if (!cu.bldMask[x]) anyOpen = true;
        if (!anyOpen && cu.blds.length > 0) {
            for (i = 0; i < cu.blds.length; i++) {
                var cb = cu.blds[i];
                if (cb.x <= cx && cb.x + cb.w >= cx) {
                    cb.top = yMetro + Math.round(4 * sc);
                    cb.wins = cb.wins.filter(function (wn) { return wn.y >= cb.top + 4; });
                    if (cb.line) cb.line.y = cb.top - Math.round(7 * sc);
                    for (var mx2 = Math.max(0, cb.x); mx2 < Math.min(W, cb.x + cb.w); mx2++) cu.bldMask[mx2] = false;
                    break;
                }
            }
        }

        // 3. Muro de ladrillo con gran mural geométrico/colorido de arte urbano y reja metálica.
        var muralW = Math.min(courtTopW - Math.round(12 * sc), Math.round(112 * sc));
        muralW = Math.max(54, muralW);
        var muralH = Math.max(18, Math.round(24 * sc));
        cu.mural = {
            x: cx - Math.floor(muralW / 2),
            y: yWallBot - muralH - Math.round(2 * sc),
            w: muralW, h: muralH,
            seed: ri(R, 1, 9999)
        };
        cu.fenceTop = yWallBot - Math.max(20, Math.round(24 * sc));
        cu.fenceL = Math.max(4, Math.round(cx - courtTopW * 0.56));
        cu.fenceR = Math.min(W - 4, Math.round(cx + courtTopW * 0.56));

        // 4. Dos postes con tableros y aros naranjas.
        cu.hoops = [-1, 1].map(function (sd) {
            var base = courtPt(cu, sd * 0.96, 0.50);
            var rim = courtPt(cu, sd * 0.88, 0.50);
            var rimH = Math.max(19, Math.round(22 * sc));
            return {
                side: sd,
                poleX: Math.round(base.x + sd * Math.round(3 * sc)),
                poleY: Math.round(base.y),
                rimX: Math.round(rim.x),
                rimY: Math.round(rim.y - rimH),
                floorY: Math.round(rim.y),
                swish: 0
            };
        });

        // 5. Postes reflectores de parque (iluminan la cancha con conos cálidos al anochecer).
        var fOffOuter = Math.round(courtTopW * 0.48);
        var fOffInner = Math.round(courtTopW * 0.18);
        var floodXs = W < 170 ? [cx - fOffOuter, cx + fOffOuter] : [cx - fOffOuter, cx - fOffInner, cx + fOffInner, cx + fOffOuter];
        for (i = 0; i < floodXs.length; i++) {
            var fx = clamp(floodXs[i], 8, W - 8);
            cu.floods.push({
                x: fx, y: yCourtTop - Math.round(2 * sc),
                topY: cu.fenceTop - Math.max(12, Math.round(15 * sc)),
                aimX: fx + (fx < cx ? Math.round(12 * sc) : -Math.round(12 * sc))
            });
        }

        // 6. Árboles urbanos flanqueando la cancha y la calle (se mecen en ambient).
        var treeXs = [cu.fenceL - Math.round(14 * sc), cu.fenceR + Math.round(14 * sc)];
        if (W > 320) {
            treeXs.push(Math.max(14, cu.fenceL - Math.round(52 * sc)));
            treeXs.push(Math.min(W - 14, cu.fenceR + Math.round(52 * sc)));
        }
        for (i = 0; i < treeXs.length; i++) {
            if (treeXs[i] > 6 && treeXs[i] < W - 6) {
                cu.trees.push({
                    x: treeXs[i], y: yCourtTop + Math.round(3 * sc),
                    h: Math.max(18, Math.round(ri(R, 20, 26) * sc)),
                    r: Math.max(8, Math.round(ri(R, 9, 13) * sc)),
                    seed: ri(R, 1, 9999)
                });
            }
        }

        // 7. Banca/gradita lateral, tanteador de tablillas y boombox junto a la cancha.
        var benchX = cx - Math.round(Math.min(courtTopW * 0.28, 32 * sc));
        cu.bench = { x: benchX, y: yCourtTop - Math.round(2 * sc), w: Math.max(20, Math.round(24 * sc)) };
        cu.flipBoard = { x: benchX + Math.max(23, Math.round(27 * sc)), y: yCourtTop - Math.round(2 * sc) };
        cu.boombox = { x: benchX - Math.max(10, Math.round(12 * sc)), y: yCourtTop - Math.round(1 * sc) };

        // Amigos sentados en la banca (animados a 12 fps en life, NUNCA en draw).
        cu.friends = [];
        for (i = 0; i < 3; i++) {
            cu.friends.push({
                dx: Math.round((i + 0.5) * (cu.bench.w / 3)),
                skin: rgb(pick(R, SKINS)),
                hair: rgb(pick(R, HAIRS)),
                top: rgb(pick(R, TOPS)),
                bottom: rgb(pick(R, BOTTOMS)),
                ph: R() * 6.28
            });
        }

        // Perro adulto y cachorrito olfateando y moviendo la cola cerca de la reja.
        var dogHome = Math.min(W - 18, cx + Math.round(Math.min(courtTopW * 0.32, 34 * sc)));
        cu.dogs = [
            { big: true,  x: dogHome,     home: dogHome, y: yCourtTop - 1, dir: -1, st: "sniff", tm: 2.2, dist: 0, jump: 0, bark: 0, col: [196, 138, 78], ear: [104, 66, 40] },
            { big: false, x: dogHome + 8, home: dogHome, y: yCourtTop,     dir: -1, st: "walk",  tm: 1.4, dist: 0, jump: 0, bark: 0, col: [224, 172, 108], ear: [122, 78, 48] }
        ];

        // Palomas de dos tamaños (grandes y chicas) picoteando junto a la cancha.
        for (i = 0; i < 5; i++) {
            cu.pigeons.push({
                x: cx + ri(R, -Math.round(courtBotW * 0.45), Math.round(courtBotW * 0.45)),
                y: i < 3 ? yCourtBot + ri(R, 1, 4) : yCourtTop - ri(R, 0, 2),
                big: i % 2 === 0,
                dir: R() < 0.5 ? 1 : -1,
                st: R() < 0.5 ? "peck" : "idle",
                tm: 0.8 + R() * 2.5,
                vx: 0, vy: 0, tx: 0, ty: 0, flap: R() * 6
            });
        }

        // Carriles en la banqueta frontal para peatones, ciclistas y patinetas.
        w.lanes = [];
        for (y = ySidewalk + Math.max(5, Math.round(5 * sc)); y < H - 2; y += Math.max(5, Math.round(6 * sc))) {
            w.lanes.push(y);
        }
        if (!w.lanes.length) w.lanes.push(H - 3);

        // Silueta contra el cielo: edificios lejanos, viaducto, edificios de barrio y árboles.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(yWallBot);
        for (i = 0; i < cu.farBlds.length; i++) {
            skyMin(w, cu.farBlds[i].x, cu.farBlds[i].x + cu.farBlds[i].w, cu.farBlds[i].top);
        }
        skyMin(w, 0, W, yMetro);
        for (i = 0; i < cu.blds.length; i++) {
            var bb = cu.blds[i];
            skyMin(w, bb.x, bb.x + bb.w, bb.top - 2);
            if (bb.tankX >= 0) skyMin(w, bb.x + bb.tankX, bb.x + bb.tankX + 7, bb.top - 9);
        }

        initStreetballGame(w, R);
        createCanchaFill(w, R);

        genSky(w, R);
        initLife(w, R);
        return w;
    }

    // ---------- relleno de la cancha urbana: costados, banqueta y vecinos ----------

    // Borde interior libre de un costado de la cancha a la profundidad v.
    function cuZoneX(cu, side, v, margin) {
        var e = courtPt(cu, side, v).x;
        return side < 0 ? Math.floor(e) - margin : Math.ceil(e) + margin;
    }
    function cuYAt(cu, v) { return Math.round(cu.yCourtTop + (cu.yCourtBot - cu.yCourtTop) * v); }

    function createCanchaFill(w, R) {
        var cu = w.cu, W = w.W, sc = cu.sc, i, r, x, y;
        var m = Math.max(5, Math.round(6 * sc));
        var f = cu.fill = {
            bikes: [], cans: [], cracks: [], holes: [], puddles: [], graffiti: [],
            lamps: [], benches: [], planters: [], drains: [], stalls: [], fountain: null, hop: null
        };
        function zone(s, v) { return s < 0 ? [4, cuZoneX(cu, -1, v, m)] : [cuZoneX(cu, 1, v, m), W - 4]; }
        var sides = R() < 0.5 ? [-1, 1] : [1, -1];   // [lado de las gradas, lado del ping-pong]

        // Gradas metálicas de tres escalones con vecinos viendo el partido (gente en life).
        var vB = 0.66, zB = zone(sides[0], vB), zbw = zB[1] - zB[0];
        if (zbw >= Math.round(30 * sc)) {
            var gw = Math.min(Math.round(zbw * 0.72), Math.round(58 * sc));
            var gx = sides[0] < 0 ? zB[1] - gw : zB[0];
            var gy = cuYAt(cu, vB);
            var th = Math.max(4, Math.round(4 * sc));
            cu.stands = { x: gx, y: gy, w: gw, th: th, fans: [] };
            var seats = [];
            for (r = 0; r < 3; r++) {
                for (x = gx + 3; x <= gx + gw - 3; x += 5) seats.push([x, r]);
            }
            var nFans = Math.min(seats.length, Math.max(4, Math.round(seats.length * 0.45)), 14);
            for (i = 0; i < nFans; i++) {
                var si = Math.floor(R() * seats.length), seat = seats.splice(si, 1)[0];
                var g = makeGoer(w, seat[0], gy - seat[1] * th - 1, false);
                g.row = seat[1]; g.wy = gy + Math.max(3, Math.round(3 * sc)); g.ph = R() * 6.28;
                cu.stands.fans.push(g);
            }
            cu.stands.fans.sort(function (a, b) { return a.row === b.row ? a.hx - b.hx : b.row - a.row; });
        }

        // Mesa de ping-pong de concreto con dos jugadores peloteando.
        var vT = 0.5, zT = zone(sides[1], vT), ztw = zT[1] - zT[0];
        if (ztw >= Math.round(40 * sc)) {
            var thw = Math.max(9, Math.round(11 * sc));
            var tcx = Math.round((zT[0] + zT[1]) / 2);
            tcx = clamp(tcx, zT[0] + thw + 6, zT[1] - thw - 6);
            var ty = cuYAt(cu, vT) + Math.round(2 * sc);
            cu.pong = {
                x: tcx, y: ty, hw: thw,
                a: makeGoer(w, tcx - thw - 3, ty + 1, false), b: makeGoer(w, tcx + thw + 3, ty + 1, false),
                prog: 0, from: 0, dur: 0.85, miss: 0, smash: 0, rally: 0, hitT: [0, 0]
            };
            cu.pong.a.p.dir = 1; cu.pong.b.p.dir = -1;
            cu.pong.a.wy = cu.pong.b.wy = ty + 1;
        }

        // Avión (rayuela) de gis con un niño brincando; con nieve, guerra de bolas de nieve y muñeco.
        var vH = 0.9, zH = zone(sides[1], vH);
        if (zH[1] - zH[0] >= Math.round(34 * sc)) {
            var hx0 = Math.round((zH[0] + zH[1]) / 2) - Math.round(12 * sc);
            var hy = cuYAt(cu, vH) + Math.round(1 * sc);
            f.hop = { x: hx0, y: hy, cell: Math.max(4, Math.round(4 * sc)), idx: 0, hopT: 0, back: false, boost: 0 };
            f.hop.kid = makeGoer(w, hx0, hy + 1, true);
            f.hop.kid2 = makeGoer(w, hx0 + Math.round(26 * sc), hy + 1, true);
            f.hop.balls = [];
            f.hop.throwT = 1.5;
        }

        // Bebedero y bote de basura arriba de un costado; bicis estacionadas arriba del otro.
        var zU = zone(sides[1], 0.14);
        if (zU[1] - zU[0] >= Math.round(24 * sc)) {
            var fx = Math.round(zU[0] + (zU[1] - zU[0]) * (sides[1] < 0 ? 0.62 : 0.38));
            f.fountain = { x: fx, y: cuYAt(cu, 0.14) };
            f.cans.push({ x: fx + (sides[1] < 0 ? 8 : -8), y: cuYAt(cu, 0.14) + 1, col: [70, 112, 92] });
        }
        var zR = zone(sides[0], 0.16);
        if (zR[1] - zR[0] >= Math.round(26 * sc)) {
            var nb = clamp(Math.floor((zR[1] - zR[0]) / Math.round(10 * sc)) - 1, 2, 5);
            var bx0 = sides[0] < 0 ? zR[1] - nb * 9 - 2 : zR[0] + 6;
            f.rack = { x: bx0 - 2, y: cuYAt(cu, 0.16) + 2, w: nb * 9 + 2 };
            for (i = 0; i < nb; i++) {
                if (R() < 0.82) f.bikes.push({ x: bx0 + i * 9 + 3, y: f.rack.y, col: pick(R, [[224, 78, 68], [62, 134, 214], [240, 196, 64], [70, 176, 120], [214, 104, 196], [236, 238, 242]]) });
            }
        }
        var zL = zone(sides[0], 0.94);
        if (zL[1] - zL[0] >= Math.round(20 * sc)) {
            f.cans.push({ x: Math.round((zL[0] + zL[1]) / 2), y: cuYAt(cu, 0.94) + 1, col: [64, 92, 140] });
        }

        // Autos estacionados en la orilla de abajo de cada costado y un contenedor junto al muro.
        f.cars = []; f.dumpsters = [];
        var low = [];
        if (f.hop) low.push([f.hop.x - 4, f.hop.x + Math.round(30 * sc)]);
        for (i = 0; i < f.cans.length; i++) low.push([f.cans[i].x - 5, f.cans[i].x + 5]);
        function lowFree(a, b) { for (var k = 0; k < low.length; k++) if (b > low[k][0] && a < low[k][1]) return false; return true; }
        var carW = 22, yCar = cuYAt(cu, 1.0) + Math.max(4, Math.round((cu.ySidewalk - cu.yCourtBot) * 0.6));
        [-1, 1].forEach(function (sd) {
            var zc = zone(sd, 1.0), n = 0;
            for (var cxp = sd < 0 ? zc[0] + 11 : zc[1] - 11; n < 4 && cxp - 11 >= zc[0] && cxp + 11 <= zc[1]; cxp -= sd * (carW + 4)) {
                if (lowFree(cxp - 12, cxp + 12) && R() < 0.8) {
                    f.cars.push({ x: cxp, y: yCar, dir: R() < 0.5 ? 1 : -1, col: pick(R, [[208, 72, 72], [72, 112, 208], [232, 232, 232], [48, 48, 56], [224, 176, 64], [96, 160, 112], [144, 144, 160]]) });
                    n++;
                }
            }
            var zt = zone(sd, 0.06);
            if (zt[1] - zt[0] > Math.round(60 * sc)) {
                var dx2 = sd < 0 ? zt[0] + 4 + ri(R, 0, 8) : zt[1] - 22 - ri(R, 0, 8);
                f.dumpsters.push({ x: dx2, y: cuYAt(cu, 0.06) + 1, col: pick(R, [[56, 120, 84], [60, 84, 140]]) });
            }
        });

        // Grietas con pasto, tapas de registro y charcos (solo se ven si llovió) en el asfalto.
        var nCr = Math.max(3, Math.round(W * (cu.ySidewalk - cu.yWallBot) / 2600));
        for (i = 0; i < nCr * 3 && f.cracks.length < nCr; i++) {
            x = ri(R, 4, W - 10); y = ri(R, cu.yWallBot + 4, cu.ySidewalk - 4);
            var vv = (y - cu.yCourtTop) / (cu.yCourtBot - cu.yCourtTop);
            if (vv >= -0.08 && vv <= 1.08 && x > courtPt(cu, -1, clamp(vv, 0, 1)).x - 4 && x < courtPt(cu, 1, clamp(vv, 0, 1)).x + 4) continue;
            f.cracks.push({ x: x, y: y, seed: ri(R, 1, 9999) });
        }
        f.holes.push({ x: clamp(cu.cx + Math.round((R() < 0.5 ? -1 : 1) * cu.courtBotW * 0.3), 8, W - 8), y: cu.yCourtBot + Math.max(4, Math.round((cu.ySidewalk - cu.yCourtBot) * 0.55)) });
        var nPd = Math.max(3, Math.round(W / 90));
        for (i = 0; i < nPd; i++) {
            f.puddles.push({
                x: ri(R, 8, W - 8),
                y: i % 2 === 0 ? ri(R, cu.yCourtTop + 4, cu.yCourtBot - 4) : ri(R, cu.yWallBot + 3, cu.ySidewalk - 3),
                rx: Math.max(4, Math.round((4 + R() * 5) * sc)), seed: R() * 10
            });
        }

        // Grafiti abstracto (globos de color, sin letras ni firmas) en el muro fuera de la reja.
        var wallTop = cu.mural.y - Math.round(3 * sc), gH = Math.max(8, cu.yWallBot - wallTop - Math.round(6 * sc));
        var GCOLS = [[242, 92, 84], [66, 212, 232], [250, 202, 66], [204, 84, 188], [98, 224, 152], [246, 150, 60], [140, 120, 240]];
        [[3, cu.fenceL - 8], [cu.fenceR + 8, W - 3]].forEach(function (span) {
            for (x = span[0] + ri(R, 0, 10); x < span[1] - Math.round(16 * sc); ) {
                var gw2 = ri(R, Math.round(16 * sc), Math.round(32 * sc));
                if (x + gw2 > span[1]) break;
                var blobs = [], bxx = x + 3;
                while (bxx < x + gw2 - 3) {
                    var brx = ri(R, 3, Math.max(4, Math.round(5 * sc)));
                    blobs.push({ x: bxx + brx - 2, rx: brx, ry: Math.max(3, Math.round(gH * (0.3 + R() * 0.16))), dy: ri(R, -2, 2) });
                    bxx += brx + ri(R, 1, 3);
                }
                f.graffiti.push({ x: x, y: wallTop + Math.round(3 * sc), h: gH, blobs: blobs, col: pick(R, GCOLS), col2: pick(R, GCOLS), drips: ri(R, 1, 3), seed: ri(R, 1, 999) });
                x += gw2 + ri(R, Math.round(14 * sc), Math.round(40 * sc));
            }
        });

        // Banqueta: faroles, bancas, botes, macetones, bicis, un puesto de elotes y coladeras.
        var yS = cu.ySidewalk, step2 = Math.max(26, Math.round(34 * sc));
        var botL = courtPt(cu, -1, 1).x, botR = courtPt(cu, 1, 1).x;
        var cycle = ["lamp", "bench", "planter", "can", "lamp", "bikes", "bench", "planter"];
        var shw = Math.max(10, Math.round(12 * sc));
        if (botL > shw * 2 + 12 && W - botR > shw * 2 + 12) {
            // Hay banqueta libre a los lados de la cancha: un puesto en cada lado, sin tapar el juego.
            f.stalls.push(Math.round(botL * (0.45 + R() * 0.2)));
            f.stalls.push(Math.round(botR + (W - botR) * (0.35 + R() * 0.2)));
        } else {
            f.stalls.push(clamp(Math.round(W * (R() < 0.5 ? 0.25 : 0.75)), shw + 4, W - shw - 4));
        }
        f.stalls = f.stalls.map(function (sx) {
            return {
                x: sx, y: yS + Math.max(3, Math.round(3 * sc)), hw: Math.max(10, Math.round(12 * sc)),
                h: Math.max(17, Math.round(19 * sc)), cH: Math.max(6, Math.round(7 * sc)),
                col: pick(R, [[226, 72, 66], [62, 140, 220], [56, 168, 104], [236, 150, 40]]),
                goods: [[246, 214, 92], [238, 238, 226], [118, 186, 82], [232, 110, 60]],
                vendor: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)), ph: R() * 6 },
                steam: []
            };
        });
        var ci = ri(R, 0, cycle.length - 1);
        for (x = ri(R, 6, Math.round(16 * sc)); x < W - 6; x += step2 + ri(R, -6, 6)) {
            var nearStall = false;
            for (i = 0; i < f.stalls.length; i++) if (Math.abs(x - f.stalls[i].x) < f.stalls[i].hw + 10) nearStall = true;
            if (nearStall) continue;
            var kind = cycle[ci++ % cycle.length];
            // Los faroles altos van fuera del ancho de la cancha para no tapar el juego.
            if (kind === "lamp" && x > botL - 6 && x < botR + 6) kind = "bench";
            var by = yS + Math.max(2, Math.round(2 * sc));
            if (kind === "lamp") f.lamps.push({ x: x, y: by + 1, h: Math.max(20, Math.round(26 * sc)) });
            else if (kind === "bench") f.benches.push({ x: x - 6, y: by + 1, w: Math.max(11, Math.round(12 * sc)) });
            else if (kind === "planter") f.planters.push({ x: x, y: by + 1, r: Math.max(4, Math.round(5 * sc)), seed: ri(R, 1, 999) });
            else if (kind === "can") f.cans.push({ x: x, y: by + 1, col: pick(R, [[70, 112, 92], [64, 92, 140], [150, 70, 64]]) });
            else if (kind === "bikes") { f.bikes.push({ x: x - 4, y: by + 1, col: pick(R, [[224, 78, 68], [62, 134, 214], [240, 196, 64]]) }); f.bikes.push({ x: x + 6, y: by + 1, col: pick(R, [[70, 176, 120], [236, 238, 242], [214, 104, 196]]) }); }
        }
        for (x = ri(R, 10, 40); x < W - 6; x += Math.max(50, Math.round(64 * sc))) f.drains.push(x);

        // Paletero que empuja su carrito por la orilla de la banqueta tocando la campanita.
        var pal = makeGoer(w, ri(R, Math.round(W * 0.2), Math.round(W * 0.8)), cu.ySidewalk - 2, false);
        pal.p.top = [244, 244, 240]; pal.p.style = 2; pal.p.speed = 5;
        cu.paletero = { g: pal, dir: R() < 0.5 ? 1 : -1, st: "walk", tm: 4 + R() * 6, bell: 0, notes: [] };
    }

    function drawCanchaWallFill(ctx, w, P) {
        var f = w.cu.fill, i, k;
        for (i = 0; i < f.graffiti.length; i++) {
            // Pieza de globos redondos con contorno oscuro, sombra 3D, brillos y escurridos.
            var gf = f.graffiti[i], c1 = lit(gf.col, P), c2 = lit(gf.col2, P), ol = L([28, 26, 40], P);
            var cy = gf.y + Math.round(gf.h / 2);
            for (k = 0; k < gf.blobs.length; k++) {
                var b = gf.blobs[k];
                ell(ctx, b.x + 1, cy + b.dy + 1, b.rx + 1, b.ry + 1, css(mul(c2, 0.55)));
                ell(ctx, b.x, cy + b.dy, b.rx + 1, b.ry + 1, ol);
            }
            for (k = 0; k < gf.blobs.length; k++) {
                var b2 = gf.blobs[k], cc = k % 3 === 2 ? c2 : c1;
                ell(ctx, b2.x, cy + b2.dy, b2.rx, b2.ry, css(cc));
                rect(ctx, b2.x - 1, cy + b2.dy + Math.round(b2.ry * 0.4), Math.max(2, b2.rx), 1, css(mul(cc, 0.75)));
                rect(ctx, b2.x - Math.round(b2.rx * 0.5), cy + b2.dy - Math.round(b2.ry * 0.5), 1, 2, css(mix(cc, [255, 255, 255], 0.6)));
            }
            for (k = 0; k < gf.drips; k++) {
                var dxp = gf.blobs[(k * 2 + 1) % gf.blobs.length];
                rect(ctx, dxp.x, cy + dxp.dy + dxp.ry, 1, 2 + ((gf.seed + k) % 3), css(c1));
            }
            // Estrellita de acento.
            var sb = gf.blobs[gf.blobs.length - 1];
            rect(ctx, sb.x + sb.rx + 1, cy - sb.ry - 1, 1, 3, css(mix(c2, [255, 255, 255], 0.5)));
            rect(ctx, sb.x + sb.rx, cy - sb.ry, 3, 1, css(mix(c2, [255, 255, 255], 0.5)));
        }
    }

    function drawCanchaFill(ctx, w, P, t, N) {
        var cu = w.cu, f = cu.fill, sc = cu.sc, i, k, x;
        var snowK = P.snowCover, snowC = lit([238, 242, 250], P);
        for (i = 0; i < f.cracks.length; i++) drawCrack(ctx, f.cracks[i].x, f.cracks[i].y, f.cracks[i].seed, P, snowK);
        for (i = 0; i < f.holes.length; i++) drawManhole(ctx, f.holes[i].x, f.holes[i].y, P, Math.max(3, Math.round(4 * sc)));

        // Gradas metálicas (escalones de aluminio con estructura).
        if (cu.stands) {
            var S = cu.stands, alu = lit([176, 182, 194], P), aluD = css(mul(alu, 0.62)), frame = L([70, 74, 86], P);
            for (var r = 2; r >= 0; r--) {
                var py = S.y - r * S.th - 2;
                rect(ctx, S.x, py, S.w, 2, css(r === 0 ? alu : mix(alu, P.haze, 0.06 * r)));
                rect(ctx, S.x, py + 2, S.w, 1, aluD);
                if (snowK > 0.25) rect(ctx, S.x, py, S.w, 1, css(snowC));
            }
            for (x = S.x + 1; x < S.x + S.w; x += Math.max(10, Math.round(12 * sc))) rect(ctx, x, S.y - 3 * S.th, 1, 3 * S.th + 1, frame);
            rect(ctx, S.x + S.w - 2, S.y - 3 * S.th, 1, 3 * S.th + 1, frame);
            rect(ctx, S.x, S.y - 3 * S.th - 4, 1, 4, frame);
            rect(ctx, S.x + S.w - 1, S.y - 3 * S.th - 4, 1, 4, frame);
            rect(ctx, S.x, S.y - 3 * S.th - 4, S.w, 1, frame);
        }

        // Mesa de ping-pong de concreto.
        if (cu.pong) {
            var pg = cu.pong, tbl = lit([44, 104, 120], P), conc = lit([150, 150, 156], P);
            rect(ctx, pg.x - pg.hw + 2, pg.y - 4, 3, 4, css(conc));
            rect(ctx, pg.x + pg.hw - 4, pg.y - 4, 3, 4, css(conc));
            rect(ctx, pg.x - pg.hw + 2, pg.y - 4, 1, 4, css(mul(conc, 0.8)));
            rect(ctx, pg.x - pg.hw, pg.y - 7, pg.hw * 2, 3, css(mix(tbl, snowC, snowK * 0.7)));
            rect(ctx, pg.x - pg.hw, pg.y - 7, pg.hw * 2, 1, L([226, 232, 236], P));
            rect(ctx, pg.x - pg.hw, pg.y - 4, pg.hw * 2, 1, css(mul(conc, 0.7)));
            rect(ctx, pg.x - pg.hw, pg.y - 6, 1, 2, L([226, 232, 236], P));
            rect(ctx, pg.x + pg.hw - 1, pg.y - 6, 1, 2, L([226, 232, 236], P));
            // Red metálica al centro.
            rect(ctx, pg.x, pg.y - 10, 1, 4, L([60, 64, 74], P));
            rect(ctx, pg.x - 1, pg.y - 10, 3, 1, L([60, 64, 74], P));
        }

        // Avión de gis (o muñeco de nieve cuando nevó).
        if (f.hop) {
            var hp = f.hop, cc = hp.cell;
            if (snowK > 0.35) {
                var sx = hp.x + Math.round(cc * 2.5), sy = hp.y;
                disc(ctx, sx, sy - 3, 4, css(snowC));
                disc(ctx, sx, sy - 9, 3, css(snowC));
                rect(ctx, sx - 1, sy - 10, 1, 1, "#20222c");
                rect(ctx, sx + 1, sy - 10, 1, 1, "#20222c");
                rect(ctx, sx, sy - 9, 2, 1, L([236, 120, 40], P));
                rect(ctx, sx - 2, sy - 13, 5, 1, L([40, 40, 52], P));
                rect(ctx, sx - 1, sy - 15, 3, 2, L([40, 40, 52], P));
                pixLine(ctx, sx - 4, sy - 6, sx - 7, sy - 9, L([110, 76, 48], P), 1);
                pixLine(ctx, sx + 4, sy - 6, sx + 7, sy - 9, L([110, 76, 48], P), 1);
            } else {
                var chalk = css(mix(lit([236, 236, 230], P), P.haze, 0.25));
                var pat = [1, 2, 1, 2, 1];
                for (k = 0; k < pat.length; k++) {
                    var cx0 = hp.x + k * cc;
                    if (pat[k] === 1) { rect(ctx, cx0, hp.y - 1, cc, 1, chalk); rect(ctx, cx0, hp.y + 2, cc, 1, chalk); rect(ctx, cx0, hp.y - 1, 1, 4, chalk); }
                    else { rect(ctx, cx0, hp.y - 3, cc, 1, chalk); rect(ctx, cx0, hp.y + 4, cc, 1, chalk); rect(ctx, cx0, hp.y, cc, 1, chalk); rect(ctx, cx0, hp.y - 3, 1, 8, chalk); }
                }
                rect(ctx, hp.x + pat.length * cc, hp.y - 1, 1, 4, chalk);
                rect(ctx, hp.x + Math.round(cc * 1.5), hp.y + 1, 1, 1, L([242, 110, 120], P));
            }
        }

        if (f.fountain) {
            var fo = f.fountain, ston = lit([168, 170, 178], P);
            rect(ctx, fo.x - 1, fo.y - 6, 3, 6, css(ston));
            rect(ctx, fo.x - 2, fo.y - 7, 5, 2, css(mix(ston, [255, 255, 255], 0.2)));
            rect(ctx, fo.x + 1, fo.y - 6, 1, 6, css(mul(ston, 0.78)));
            rect(ctx, fo.x - 1, fo.y - 8, 1, 1, L([90, 96, 110], P));
        }
        if (f.rack) {
            var rkC = L([128, 134, 148], P);
            rect(ctx, f.rack.x, f.rack.y - 4, f.rack.w, 1, rkC);
            for (x = f.rack.x; x <= f.rack.x + f.rack.w; x += 9) rect(ctx, x, f.rack.y - 4, 1, 4, rkC);
        }
        for (i = 0; i < f.dumpsters.length; i++) {
            var dm = f.dumpsters[i], dc = lit(dm.col, P);
            rect(ctx, dm.x, dm.y - 8, 18, 8, css(dc));
            rect(ctx, dm.x - 1, dm.y - 9, 20, 2, css(mul(dc, 0.7)));
            rect(ctx, dm.x + 1, dm.y - 6, 16, 1, css(mix(dc, [255, 255, 255], 0.18)));
            rect(ctx, dm.x + 17, dm.y - 8, 1, 8, css(mul(dc, 0.75)));
            rect(ctx, dm.x + 2, dm.y - 1, 2, 1, "#1a1a22"); rect(ctx, dm.x + 14, dm.y - 1, 2, 1, "#1a1a22");
            rect(ctx, dm.x + 6, dm.y - 11, 4, 2, L([220, 210, 190], P));
            if (snowK > 0.25) rect(ctx, dm.x - 1, dm.y - 10, 20, 1, css(snowC));
        }
        for (i = 0; i < f.cars.length; i++) drawParkedCar(ctx, f.cars[i].x, f.cars[i].y, f.cars[i].col, f.cars[i].dir, P, snowK);
        for (i = 0; i < f.bikes.length; i++) drawParkedBike(ctx, f.bikes[i].x, f.bikes[i].y, f.bikes[i].col, P);
        for (i = 0; i < f.cans.length; i++) drawTrashCan(ctx, f.cans[i].x, f.cans[i].y, P, f.cans[i].col);

        // Coladeras en la guarnición.
        for (i = 0; i < f.drains.length; i++) {
            rect(ctx, f.drains[i], cu.ySidewalk - 2, 5, 2, L([34, 36, 44], P));
            for (k = 0; k < 5; k += 2) rect(ctx, f.drains[i] + k, cu.ySidewalk - 2, 1, 2, L([96, 98, 108], P));
        }

        // Mobiliario de la banqueta.
        for (i = 0; i < f.planters.length; i++) {
            var pl = f.planters[i], box = lit([168, 160, 150], P), leaf = mix(lit([70, 140, 72], P), snowC, snowK * 0.6);
            rect(ctx, pl.x - pl.r, pl.y - 4, pl.r * 2 + 1, 4, css(box));
            rect(ctx, pl.x - pl.r, pl.y - 4, pl.r * 2 + 1, 1, css(mix(box, [255, 255, 255], 0.2)));
            rect(ctx, pl.x + pl.r, pl.y - 4, 1, 4, css(mul(box, 0.75)));
            disc(ctx, pl.x, pl.y - 6, pl.r - 1, css(mul(leaf, 0.75)));
            disc(ctx, pl.x - 1, pl.y - 7, pl.r - 2, css(leaf));
            for (k = 0; k < 3; k++) rect(ctx, pl.x - 2 + k * 2, pl.y - 8 + (k % 2), 1, 1, L(pl.seed % 2 ? [242, 98, 110] : [250, 210, 80], P));
        }
        for (i = 0; i < f.benches.length; i++) drawParkBench(ctx, f.benches[i].x, f.benches[i].y, f.benches[i].w, P, snowK);
        for (i = 0; i < f.lamps.length; i++) drawLampPost(ctx, f.lamps[i].x, f.lamps[i].y, f.lamps[i].h, P, N > 0.15);
        for (i = 0; i < f.stalls.length; i++) drawStall(ctx, f.stalls[i], P, N);
    }

    function ambientCanchaFill(ctx, w, P, t, N) {
        var cu = w.cu, f = cu.fill, i, k;
        var wet = Math.max(w.wet || 0, P.snow ? 0 : P.rain * 1.4);
        if (P.snowCover < 0.3) for (i = 0; i < f.puddles.length; i++) drawPuddle(ctx, f.puddles[i], P, t, wet, P.rain);
        for (i = 0; i < f.lamps.length; i++) lampGlow(ctx, f.lamps[i].x, f.lamps[i].y, f.lamps[i].h, N);
        // Vapor de la olla de elotes.
        for (i = 0; i < f.stalls.length; i++) {
            var s = f.stalls[i], top = s.y - s.cH;
            for (k = 0; k < 4; k++) {
                var ph = (t * 0.35 + k * 0.25 + i * 0.13) % 1;
                ctx.globalAlpha = 0.45 * (1 - ph);
                rect(ctx, s.x + 3 + Math.round(Math.sin((t + k) * 1.7) * 1.5), top - 4 - Math.round(ph * 8), 2, 1, "#eef0f4");
            }
            ctx.globalAlpha = 1;
            if (N > 0.15) {
                glowDisc(ctx, s.x, top - 3, Math.max(6, s.hw - 2), "#ffd890", 0.22 * N);
            }
        }
    }

    function stepCanchaFill(w, dt, hour, P) {
        var cu = w.cu, f = cu.fill, R = Math.random, i;
        var wetOut = P.rain > 0.3 && !P.snow;
        // Vecinos de las gradas: se van con aguacero o muy noche.
        if (cu.stands) {
            var standAway = (P.rain > 0.55 && !P.snow) || hour >= 23.5 || hour < 7;
            for (i = 0; i < cu.stands.fans.length; i++) stepGoer(w, cu.stands.fans[i], dt, standAway, P);
        }
        // Ping-pong.
        if (cu.pong) {
            var pg = cu.pong, pongAway = wetOut || hour >= 22.5 || hour < 7.5;
            stepGoer(w, pg.a, dt, pongAway, P);
            stepGoer(w, pg.b, dt, pongAway, P);
            if (pg.smash > 0) pg.smash = Math.max(0, pg.smash - dt);
            pg.hitT[0] = Math.max(0, pg.hitT[0] - dt); pg.hitT[1] = Math.max(0, pg.hitT[1] - dt);
            if (pg.a.st === "home" && pg.b.st === "home") {
                if (pg.miss > 0) {
                    pg.miss -= dt;
                    if (pg.miss <= 0) { pg.prog = 0; pg.rally = 0; pg.dur = 0.9; }
                } else {
                    pg.prog += dt / pg.dur;
                    if (pg.prog >= 1) {
                        pg.prog = 0;
                        pg.from = 1 - pg.from;
                        pg.hitT[pg.from] = 0.25;
                        pg.rally++;
                        pg.dur = pg.smash > 0 ? 0.42 : 0.62 + R() * 0.35;
                        // A veces el que recibe falla y la pelotita se va rodando.
                        if (R() < 0.06 + pg.rally * 0.012) { pg.miss = 1.6; pg.missDir = pg.from === 0 ? 1 : -1; }
                    }
                }
            }
        }
        // Niño del avión (o guerra de bolas de nieve).
        if (f.hop) {
            var hp = f.hop, kidAway = wetOut || hour >= 20 || hour < 8;
            stepGoer(w, hp.kid, dt, kidAway, P);
            stepGoer(w, hp.kid2, dt, kidAway || P.snowCover < 0.35, P);
            if (hp.boost > 0) hp.boost = Math.max(0, hp.boost - dt);
            if (P.snowCover >= 0.35) {
                hp.throwT -= dt;
                if (hp.throwT <= 0 && hp.kid.st === "home" && hp.kid2.st === "home") {
                    hp.throwT = 1.1 + R() * 1.6;
                    var fromA = R() < 0.5;
                    hp.balls.push({ a: fromA ? hp.kid.hx : hp.kid2.hx, b: fromA ? hp.kid2.hx : hp.kid.hx, prog: 0, from: fromA ? 0 : 1 });
                }
                for (i = hp.balls.length - 1; i >= 0; i--) {
                    hp.balls[i].prog += dt / 0.75;
                    if (hp.balls[i].prog >= 1) { (hp.balls[i].from ? hp.kid : hp.kid2).hitT = 0.4; hp.balls.splice(i, 1); }
                }
                if (hp.kid.hitT > 0) hp.kid.hitT -= dt;
                if (hp.kid2.hitT > 0) hp.kid2.hitT -= dt;
            } else if (hp.kid.st === "home") {
                hp.hopT += dt * (hp.boost > 0 ? 2.2 : 1);
                if (hp.hopT >= 0.45) {
                    hp.hopT = 0;
                    if (!hp.back) { hp.idx++; if (hp.idx >= 5) { hp.idx = 5; hp.back = true; } }
                    else { hp.idx--; if (hp.idx <= 0) { hp.idx = 0; hp.back = false; } }
                }
            }
        }
        // Paletero: camina, se detiene a vender y suena la campanita; se va de noche o con lluvia.
        var pal = cu.paletero, pp = pal.g.p, palAway = wetOut || hour >= 20.5 || hour < 9;
        if (pal.bell > 0) pal.bell = Math.max(0, pal.bell - dt);
        if (!pal.g.init) { pal.g.init = true; pal.st = palAway ? "gone" : "walk"; if (palAway) pp.x = -40; }
        if (pal.st === "gone") {
            if (!palAway && R() < dt / 20) { pal.st = "walk"; pal.dir = R() < 0.5 ? 1 : -1; pp.x = pal.dir > 0 ? -14 : w.W + 14; }
        } else {
            pal.tm -= dt;
            if (pal.st === "stop") {
                if (pal.tm <= 0) { pal.st = "walk"; pal.tm = 5 + R() * 9; if (R() < 0.3) pal.dir = -pal.dir; }
            } else {
                pp.x += pal.dir * pp.speed * dt; pp.dist += pp.speed * dt; pp.dir = pal.dir;
                if (palAway) {
                    if (pp.x < -16 || pp.x > w.W + 16) pal.st = "gone";
                } else {
                    if (pp.x < 10) pal.dir = 1;
                    if (pp.x > w.W - 10) pal.dir = -1;
                    if (pal.tm <= 0) { pal.st = "stop"; pal.tm = 3 + R() * 4; pal.bell = 1.2; pp.dist = 3; }
                }
            }
            if (pal.bell > 0 && R() < dt * 3 && pal.notes.length < 5) {
                pal.notes.push({ x: pp.x + pal.dir * 6, y: pp.y - 12, age: 0 });
            }
        }
        for (i = pal.notes.length - 1; i >= 0; i--) {
            pal.notes[i].age += dt; pal.notes[i].y -= 5 * dt;
            if (pal.notes[i].age > 1.3) pal.notes.splice(i, 1);
        }
    }

    // Carrito de paletas (blanco con sombrilla) delante del paletero.
    function drawPaletaCart(ctx, x, y, dir, P, bell, t) {
        var body = lit([238, 240, 244], P), trim = lit([66, 150, 216], P), tire = L([30, 30, 38], P);
        var cx = x + dir * 7;
        rect(ctx, cx - 5, y - 7, 10, 5, css(body));
        rect(ctx, cx - 5, y - 7, 10, 1, css(trim));
        rect(ctx, cx - 5, y - 4, 10, 1, css(mul(body, 0.82)));
        rect(ctx, cx - 3, y - 6, 2, 2, L([242, 110, 140], P));
        rect(ctx, cx + 1, y - 6, 2, 2, L([250, 206, 80], P));
        rect(ctx, cx - 4, y - 2, 2, 2, tire);
        rect(ctx, cx + 2, y - 2, 2, 2, tire);
        rect(ctx, cx - dir * 5, y - 9, 1, 3, L([60, 62, 72], P));
        rect(ctx, cx, y - 14, 1, 7, L([60, 62, 72], P));
        rect(ctx, cx - 5, y - 15, 11, 1, L([242, 92, 84], P));
        rect(ctx, cx - 3, y - 16, 7, 1, L([250, 240, 230], P));
        if (bell > 0) rect(ctx, cx + dir * 5, y - 9 - (Math.floor(t * 10) % 2), 1, 1, "#ffe070");
    }

    function lifeCanchaFill(ctx, w, P, t) {
        var cu = w.cu, f = cu.fill, i, k;
        var cheer = cu.cheerT > 0;
        // Vecinos en las gradas.
        if (cu.stands) {
            var S = cu.stands;
            for (i = 0; i < S.fans.length; i++) {
                var g = S.fans[i];
                if (g.st === "home") {
                    var alt = Math.floor(t * 8 + g.ph) % 2 === 0;
                    var bob = Math.sin(t * 2 + g.ph) > 0.85 ? 1 : 0;
                    drawSeated(ctx, g.hx, g.hy, g.p, P, {
                        hop: cheer && alt ? 1 : bob,
                        arms: cheer ? (i % 3 === 0 ? "up" : "clap") : (Math.sin(t * 0.7 + g.ph * 3) > 0.93 ? "clap" : null),
                        armAlt: alt,
                        lean: Math.sin(t * 0.5 + g.ph) > 0.6 ? (g.hx < cu.cx ? 1 : -1) : 0,
                        umbrella: P.rain > 0.3 && !P.snow ? g.p.umbCol : null
                    });
                } else if (goerWalking(g)) drawPerson(ctx, g.p, P);
            }
        }
        // Ping-pong: jugadores con paleta y pelotita que bota en la mesa.
        if (cu.pong) {
            var pg = cu.pong;
            [pg.a, pg.b].forEach(function (g2, j) {
                if (g2.st === "home") {
                    g2.p.dist = 3; g2.p.dir = j === 0 ? 1 : -1;
                    drawPerson(ctx, g2.p, P);
                    var hit = pg.hitT[j] > 0;
                    var hx = Math.round(g2.hx) + (j === 0 ? 3 : -4), hy = Math.round(g2.hy) - 8 - (hit ? 2 : 0);
                    rect(ctx, hx, hy, 2, 2, L([210, 52, 52], P));
                    rect(ctx, hx + (j === 0 ? -1 : 2), hy + 2, 1, 1, L([120, 86, 56], P));
                } else if (goerWalking(g2)) drawPerson(ctx, g2.p, P);
            });
            if (pg.a.st === "home" && pg.b.st === "home") {
                var xa = pg.x - pg.hw - 1, xb = pg.x + pg.hw + 1, bx, bz;
                var tableZ = 7, from = pg.from;
                if (pg.miss > 0) {
                    var mu = clamp(1 - pg.miss / 1.6, 0, 1);
                    bx = (from === 0 ? xb : xa) + pg.missDir * mu * 26;
                    bz = Math.max(0, Math.abs(Math.cos(mu * 9)) * (1 - mu) * 8);
                } else {
                    var u = pg.prog, x0 = from === 0 ? xa : xb, x1 = from === 0 ? xb : xa;
                    bx = x0 + (x1 - x0) * u;
                    var bounceU = 0.68;
                    if (u < bounceU) { var a = u / bounceU; bz = 9 + (tableZ - 9) * a + Math.sin(a * Math.PI) * 4; }
                    else { var b2 = (u - bounceU) / (1 - bounceU); bz = tableZ + (9 - tableZ) * b2 + Math.sin(b2 * Math.PI) * 3; }
                }
                ctx.globalAlpha = 0.3;
                rect(ctx, Math.round(bx), pg.y + (pg.miss > 0 ? 1 : -4), 1, 1, "#10121a");
                ctx.globalAlpha = 1;
                rect(ctx, Math.round(bx), Math.round(pg.y - bz), 1, 1, "#fff4e0");
            }
        }
        // Niño del avión / guerra de bolas de nieve.
        if (f.hop) {
            var hp = f.hop, snowy = P.snowCover >= 0.35;
            if (hp.kid.st === "home") {
                var kp = hp.kid.p;
                if (snowy) {
                    kp.x = hp.kid.hx; kp.dir = 1; kp.y = hp.kid.hy;
                    kp.wave = hp.kid.hitT > 0 ? 0.5 : 0;
                } else {
                    var cell = hp.cell, z = Math.round(Math.sin(clamp(hp.hopT / 0.45, 0, 1) * Math.PI) * 3);
                    kp.x = hp.x + Math.round((hp.idx + 0.5) * cell) - 1;
                    kp.dir = hp.back ? -1 : 1;
                    kp.y = hp.y + 1 - z;
                    kp.dist = z > 0 ? 0 : 3;
                }
                drawPerson(ctx, kp, P);
                kp.y = hp.kid.hy;
            } else if (goerWalking(hp.kid)) drawPerson(ctx, hp.kid.p, P);
            if (hp.kid2.st === "home") {
                hp.kid2.p.dir = -1; hp.kid2.p.dist = 3;
                hp.kid2.p.wave = hp.kid2.hitT > 0 ? 0.5 : 0;
                drawPerson(ctx, hp.kid2.p, P);
            } else if (goerWalking(hp.kid2)) drawPerson(ctx, hp.kid2.p, P);
            for (i = 0; i < hp.balls.length; i++) {
                var sb = hp.balls[i], sbx = sb.a + (sb.b - sb.a) * sb.prog;
                var sby = hp.y - 7 - Math.sin(sb.prog * Math.PI) * 7;
                rect(ctx, Math.round(sbx), Math.round(sby), 2, 2, "#f4f6fc");
            }
        }
        // Vendedores de los puestos.
        for (i = 0; i < f.stalls.length; i++) {
            var s = f.stalls[i], v = s.vendor, cy = s.y - s.cH, vx = s.x - 3 + Math.round(Math.sin(t * 0.4 + v.ph) * 2);
            var serve = Math.sin(t * 1.3 + v.ph) > 0.4;
            rect(ctx, vx - 1, cy - 5, 3, 5, L(v.top, P));
            rect(ctx, vx - 1, cy - 7, 3, 2, L(v.skin, P));
            rect(ctx, vx - 1, cy - 8, 3, 1, L(v.hair, P));
            rect(ctx, vx - 1, cy - 9, 3, 1, L([244, 244, 240], P));
            rect(ctx, serve ? vx + 2 : vx - 2, cy - (serve ? 4 : 3), serve ? 2 : 1, 1, L(v.skin, P));
            rect(ctx, vx + 2, cy - 2, 1, 1, L(v.skin, P));
        }
        // Paletero y su carrito.
        var pal = cu.paletero;
        if (pal.st !== "gone") {
            var pp = pal.g.p;
            drawPerson(ctx, pp, P);
            drawPaletaCart(ctx, Math.round(pp.x), Math.round(pp.y), pal.dir, P, pal.bell, t);
            for (k = 0; k < pal.notes.length; k++) {
                ctx.globalAlpha = clamp(1.3 - pal.notes[k].age, 0, 1);
                drawNote(ctx, pal.notes[k].x, pal.notes[k].y, "#ffe070");
            }
            ctx.globalAlpha = 1;
        }
    }

    function pokeCanchaFill(w, x, y) {
        var cu = w.cu, f = cu.fill, i;
        var pal = cu.paletero;
        if (pal.st !== "gone" && Math.abs(x - (pal.g.p.x + pal.dir * 5)) <= 10 && y >= pal.g.p.y - 16 && y <= pal.g.p.y + 2) {
            pal.st = "stop"; pal.tm = 3.5; pal.bell = 2.5; pal.g.p.dist = 3;
            return "paletero";
        }
        if (cu.pong && Math.abs(x - cu.pong.x) <= cu.pong.hw + 8 && y >= cu.pong.y - 16 && y <= cu.pong.y + 3) {
            cu.pong.smash = 4; cu.pong.dur = Math.min(cu.pong.dur, 0.45);
            return "pingpong";
        }
        if (cu.stands && x >= cu.stands.x - 2 && x <= cu.stands.x + cu.stands.w + 2 && y >= cu.stands.y - 3 * cu.stands.th - 12 && y <= cu.stands.y + 3) {
            cu.cheerT = 3.0;
            return "stands";
        }
        if (f.hop && x >= f.hop.x - 6 && x <= f.hop.x + f.hop.cell * 5 + 30 && Math.abs(y - f.hop.y) <= 12) {
            f.hop.boost = 4; f.hop.throwT = 0;
            return "kid";
        }
        for (i = 0; i < f.stalls.length; i++) {
            var s = f.stalls[i];
            if (Math.abs(x - s.x) <= s.hw && y >= s.y - s.h - 2 && y <= s.y + 1) {
                s.vendor.ph += Math.PI;
                return "stall";
            }
        }
        return null;
    }

    function initStreetballGame(w, R) {
        var cu = w.cu, i;
        var kitA = { shirt: [242, 178, 44], trim: [32, 34, 46], shorts: [34, 36, 52] };
        var kitB = { shirt: [58, 188, 224], trim: [244, 246, 250], shorts: [34, 62, 108] };
        cu.kits = [kitA, kitB];
        var slotsA = [[-0.44, 0.30], [-0.18, 0.55], [0.12, 0.76]];
        var slotsB = [[0.44, 0.30],  [0.18, 0.50],  [-0.10, 0.74]];
        cu.players = [];
        for (i = 0; i < 3; i++) {
            cu.players.push({
                team: 0, idx: i, hu: slotsA[i][0], hv: slotsA[i][1], u: slotsA[i][0], v: slotsA[i][1],
                dir: 1, dist: R() * 8, jumpZ: 0, armsT: 0, band: i === 0,
                skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS))
            });
        }
        for (i = 0; i < 3; i++) {
            cu.players.push({
                team: 1, idx: i, hu: slotsB[i][0], hv: slotsB[i][1], u: slotsB[i][0], v: slotsB[i][1],
                dir: -1, dist: R() * 8, jumpZ: 0, armsT: 0, band: i === 1,
                skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS))
            });
        }
        cu.ball = {
            mode: "dribble",          // "dribble" | "pass" | "shot" | "dunk" | "rebound"
            owner: cu.players[1],
            u: cu.players[1].u, v: cu.players[1].v, z: 3,
            bouncePh: 0,
            su: 0, sv: 0, sz: 0, tu: 0, tv: 0, tz: 0,
            prog: 0, dur: 0.7, arc: 14, bouncePass: false,
            passesLeft: 2, actTimer: 0.9,
            targetHoop: 1, shotTeam: 0, points: 2
        };
    }

    // Lanza un tiro en suspensión (o triple limpio desde poke) hacia el aro indicado (0 izq, 1 der).
    function launchBasketShot(w, hoopIdx, threePointer, sure) {
        var cu = w.cu, B = cu.ball, i;
        if (B.mode === "held") return;
        var team = hoopIdx === 1 ? 0 : 1;
        var shooter = null, best = 1e9;
        var idealU = hoopIdx === 1 ? (threePointer ? 0.18 : 0.45) : (threePointer ? -0.18 : -0.45);
        for (i = 0; i < cu.players.length; i++) {
            var p = cu.players[i];
            if (p.team !== team) continue;
            var d = Math.abs(p.u - idealU);
            if (d < best) { best = d; shooter = p; }
        }
        if (!shooter) shooter = cu.players[0];
        shooter.dir = hoopIdx === 1 ? 1 : -1;
        shooter.jumpZ = 6 * cu.sc;
        shooter.armsT = 0.55;

        var hp = cu.hoops[hoopIdx];
        var sPos = courtPt(cu, shooter.u, shooter.v);
        B.owner = null;
        B.mode = "shot";
        B.shotTeam = team;
        B.targetHoop = hoopIdx;
        B.points = threePointer || Math.abs(shooter.u) < 0.36 ? 3 : 2;
        B.sx = sPos.x; B.sy = sPos.y; B.sz = 11 + shooter.jumpZ;
        B.tx = hp.rimX; B.ty = hp.floorY; B.tz = hp.floorY - hp.rimY;
        B.u = shooter.u; B.v = shooter.v;
        B.prog = 0;
        B.dur = 0.72 + Math.abs(B.tx - B.sx) / Math.max(140, w.W) * 0.35;
        B.arc = Math.max(16, Math.round(22 * cu.sc));
        B.willScore = !!sure || Math.random() < (B.points === 3 ? 0.42 : 0.6);
    }

    function drawCancha(ctx, w, P, t) {
        var W = w.W, H = w.H, cu = w.cu, sc = cu.sc, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        var N = nk(P), night = P.night > 0.35, occ = occupancy(P.hour) * clamp(P.night * 1.6, 0, 1);
        var snowK = P.snowCover, snowC = lit([238, 242, 250], P);

        // 1. Edificios lejanos al fondo.
        var farC = F([92, 96, 124], P, 0.48), farD = F([68, 72, 98], P, 0.48);
        for (i = 0; i < cu.farBlds.length; i++) {
            var fb = cu.farBlds[i];
            rect(ctx, fb.x, fb.top, fb.w, cu.yWallBot - fb.top, farC);
            rect(ctx, fb.x + fb.w - 2, fb.top, 2, cu.yWallBot - fb.top, farD);
            for (y = fb.top + 3; y < cu.yMetro - 2; y += 4) {
                for (x = fb.x + 2; x < fb.x + fb.w - 2; x += 3) {
                    if (winOn(fb.id + x * 11 + y, t, occ * 0.5)) {
                        rect(ctx, x, y, 1, 2, css(mix([255, 214, 138], P.haze, 0.4)));
                    }
                }
            }
        }

        // 2. Viaducto del metro elevado al fondo (entre edificios).
        var viaC = F([82, 86, 102], P, 0.25), viaD = F([54, 58, 72], P, 0.25);
        rect(ctx, 0, cu.yMetro, W, Math.max(3, Math.round(4 * sc)), viaC);
        rect(ctx, 0, cu.yMetro + Math.max(2, Math.round(3 * sc)), W, 1, viaD);
        for (x = 12; x < W; x += Math.max(22, Math.round(28 * sc))) {
            rect(ctx, x, cu.yMetro + 3, Math.max(2, Math.round(3 * sc)), cu.yWallBot - cu.yMetro - 3, viaD);
            rect(ctx, x + 1, cu.yMetro - Math.round(6 * sc), 1, Math.round(6 * sc), viaD);
        }

        // 3. Edificios de barrio con escaleras de incendio, tinacos y ventanas dinámicas.
        for (i = 0; i < cu.blds.length; i++) {
            drawCuBuilding(ctx, w, cu.blds[i], P, t, occ, night);
        }

        // 4. Muro de ladrillo de fondo de cancha + gran mural geométrico colorido.
        var brick = lit([146, 74, 62], P), brickC = css(brick), brickD = css(mul(brick, 0.78)), mortar = css(mix(brick, [216, 198, 184], 0.28));
        var wallTop = cu.mural.y - Math.round(3 * sc);
        rect(ctx, 0, wallTop, W, cu.yWallBot - wallTop + 2, brickC);
        rect(ctx, 0, wallTop, W, 2, snowK > 0.15 ? css(snowC) : css(mix(brick, [230, 222, 212], 0.35)));
        ctx.fillStyle = brickD;
        for (y = wallTop + 3; y < cu.yWallBot; y += 3) {
            for (x = (y % 2) * 3; x < W; x += 6) ctx.fillRect(x, y, 2, 1);
        }
        ctx.fillStyle = mortar;
        for (y = wallTop + 4; y < cu.yWallBot; y += 6) ctx.fillRect(0, y, W, 1);

        drawUrbanMural(ctx, cu.mural, P);
        drawCanchaWallFill(ctx, w, P);

        // 5. Reja metálica de malla en rombos detrás de la cancha.
        var fencePost = L([86, 92, 104], P), meshC = L([156, 166, 180], P);
        rect(ctx, cu.fenceL, cu.fenceTop, cu.fenceR - cu.fenceL + 1, 1, fencePost);
        for (x = cu.fenceL; x <= cu.fenceR; x += Math.max(14, Math.round(18 * sc))) {
            rect(ctx, x, cu.fenceTop, 1, cu.yWallBot - cu.fenceTop + 2, fencePost);
        }
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = meshC;
        for (y = cu.fenceTop + 2; y < cu.yWallBot + 1; y++) {
            for (x = cu.fenceL + 1; x < cu.fenceR; x++) {
                if (((x + y) % 4 === 0) || ((x - y + 400) % 4 === 0)) {
                    if ((x + y) % 2 === 0) ctx.fillRect(x, y, 1, 1);
                }
            }
        }
        ctx.globalAlpha = 1;

        // 6. Cancha callejera de asfalto pintado (azul urbano + zonas pintadas terracota + líneas blancas).
        var surroundAsph = mix(lit([74, 78, 92], P), snowC, snowK * 0.55);
        rect(ctx, 0, cu.yWallBot + 1, W, cu.ySidewalk - cu.yWallBot - 1, css(surroundAsph));

        var courtBlue = mix(lit([56, 96, 138], P), snowC, snowK * 0.42);
        var courtTerra = mix(lit([188, 88, 66], P), snowC, snowK * 0.42);
        var cH = cu.yCourtBot - cu.yCourtTop;
        for (y = cu.yCourtTop; y <= cu.yCourtBot; y++) {
            var v = (y - cu.yCourtTop) / Math.max(1, cH);
            var pL = courtPt(cu, -1, v), pR = courtPt(cu, 1, v);
            var x0 = Math.round(pL.x), x1 = Math.round(pR.x);
            rect(ctx, x0, y, x1 - x0 + 1, 1, css(y % 3 === 0 ? mul(courtBlue, 0.95) : courtBlue));
            // Pintura terracota en ambas áreas restrictivas (tiro libre).
            if (v >= 0.28 && v <= 0.72) {
                var kL1 = courtPt(cu, -1, v), kL2 = courtPt(cu, -0.64, v);
                rect(ctx, Math.round(kL1.x), y, Math.max(1, Math.round(kL2.x - kL1.x)), 1, css(courtTerra));
                var kR1 = courtPt(cu, 0.64, v), kR2 = courtPt(cu, 1, v);
                rect(ctx, Math.round(kR1.x), y, Math.max(1, Math.round(kR2.x - kR1.x)), 1, css(courtTerra));
            }
        }

        // Círculo central terracota y líneas blancas reglamentarias (tiro libre y arco de triple).
        var midC = courtPt(cu, 0, 0.5);
        ell(ctx, midC.x, midC.y, Math.max(7, Math.round(10 * sc)), Math.max(3, Math.round(4.5 * sc)), css(courtTerra));
        var lineW = css(mix(lit([244, 246, 250], P), [255, 255, 255], 0.25));
        var qTL = courtPt(cu, -1, 0), qTR = courtPt(cu, 1, 0), qBL = courtPt(cu, -1, 1), qBR = courtPt(cu, 1, 1);
        pixLine(ctx, qTL.x, qTL.y, qTR.x, qTR.y, lineW, 1);
        pixLine(ctx, qBL.x, qBL.y, qBR.x, qBR.y, lineW, 1);
        pixLine(ctx, qTL.x, qTL.y, qBL.x, qBL.y, lineW, 1);
        pixLine(ctx, qTR.x, qTR.y, qBR.x, qBR.y, lineW, 1);
        pixLine(ctx, cu.cx, cu.yCourtTop, cu.cx, cu.yCourtBot, lineW, 1);
        // Contorno blanco del círculo central.
        ctx.fillStyle = lineW;
        for (var a = 0; a < 36; a++) {
            var ca = (a / 36) * Math.PI * 2;
            ctx.fillRect(Math.round(midC.x + Math.cos(ca) * Math.max(7, Math.round(10 * sc))),
                         Math.round(midC.y + Math.sin(ca) * Math.max(3, Math.round(4.5 * sc))), 1, 1);
        }
        // Líneas de área, tiro libre y arco de triple en ambos lados.
        [-1, 1].forEach(function (sd) {
            var k1 = courtPt(cu, sd * 1.0, 0.28), k2 = courtPt(cu, sd * 0.64, 0.28);
            var k3 = courtPt(cu, sd * 0.64, 0.72), k4 = courtPt(cu, sd * 1.0, 0.72);
            pixLine(ctx, k1.x, k1.y, k2.x, k2.y, lineW, 1);
            pixLine(ctx, k2.x, k2.y, k3.x, k3.y, lineW, 1);
            pixLine(ctx, k3.x, k3.y, k4.x, k4.y, lineW, 1);
            // Arco de triple.
            ctx.fillStyle = lineW;
            for (var stp = -18; stp <= 18; stp++) {
                var ang3 = (stp / 18) * (Math.PI * 0.46);
                var u3 = sd * (0.92 - Math.cos(ang3) * 0.44);
                var v3 = 0.50 + Math.sin(ang3) * 0.42;
                var pt3 = courtPt(cu, clamp(u3, -1, 1), clamp(v3, 0.04, 0.96));
                ctx.fillRect(Math.round(pt3.x), Math.round(pt3.y), 1, 1);
            }
        });

        // 7. Postes reflectores de parque, troncos de árboles, banca, tanteador y boombox.
        var poleDark = L([52, 56, 68], P);
        for (i = 0; i < cu.floods.length; i++) {
            var fl = cu.floods[i];
            rect(ctx, fl.x, fl.topY, Math.max(1, Math.round(1.5 * sc)), fl.y - fl.topY, poleDark);
            rect(ctx, fl.x - 3, fl.topY - 2, 7, 3, poleDark);
            rect(ctx, fl.x - 2, fl.topY - 1, 5, 1, N > 0.15 ? "#ffefc0" : L([204, 210, 218], P));
        }

        for (i = 0; i < cu.trees.length; i++) {
            var tr = cu.trees[i];
            rect(ctx, tr.x - 1, tr.y - tr.h, 3, tr.h, L([92, 66, 48], P));
        }

        // Estructura vacía de la banca/gradita lateral (los amigos van en life).
        var bn = cu.bench, wood = L([142, 96, 62], P), woodD = L([98, 64, 42], P);
        rect(ctx, bn.x, bn.y - 5, bn.w, 2, woodD);
        rect(ctx, bn.x - 1, bn.y - 3, bn.w + 2, 2, wood);
        rect(ctx, bn.x + 2, bn.y - 1, 2, 2, poleDark);
        rect(ctx, bn.x + bn.w - 4, bn.y - 1, 2, 2, poleDark);

        // Boombox junto a la banca.
        var bm = cu.boombox;
        rect(ctx, bm.x, bm.y - 5, 9, 5, L([46, 48, 60], P));
        rect(ctx, bm.x + 2, bm.y - 6, 5, 1, L([120, 126, 140], P));
        rect(ctx, bm.x + 1, bm.y - 4, 2, 3, L([24, 26, 34], P));
        rect(ctx, bm.x + 6, bm.y - 4, 2, 3, L([24, 26, 34], P));
        rect(ctx, bm.x + 4, bm.y - 3, 1, 2, L([226, 90, 96], P));

        // Postes de los dos tableros de básquet (el aro y la red articulada se pintan en life).
        for (i = 0; i < cu.hoops.length; i++) {
            drawHoopPostAndBoard(ctx, cu.hoops[i], P, sc);
        }

        // 8. Banqueta urbana frontal con guarnición y juntas.
        var curb = mix(lit([162, 158, 170], P), snowC, snowK * 0.65);
        var walk = mix(lit([136, 134, 148], P), snowC, snowK * 0.65);
        rect(ctx, 0, cu.ySidewalk - 2, W, 2, css(curb));
        rect(ctx, 0, cu.ySidewalk, W, H - cu.ySidewalk, css(walk));
        ctx.fillStyle = css(mul(walk, 0.86));
        for (x = 6; x < W; x += Math.max(12, Math.round(16 * sc))) {
            ctx.fillRect(x, cu.ySidewalk, 1, H - cu.ySidewalk);
        }
        drawCanchaFill(ctx, w, P, t, N);
    }

    function drawCuBuilding(ctx, w, b, P, t, occ, night) {
        var yBot = w.cu.yWallBot, c = mix(lit(b.col, P), P.haze, 0.08);
        var cs = css(c), dk = css(mul(c, 0.78)), lt = css(mix(c, [255, 255, 255], 0.14));
        var snowK = P.snowCover, snowC = css(lit([238, 242, 250], P));
        var i, x, y;

        rect(ctx, b.x, b.top, b.w, yBot - b.top, cs);
        rect(ctx, b.x + b.w - 2, b.top, 2, yBot - b.top, dk);
        rect(ctx, b.x, b.top, 1, yBot - b.top, lt);
        rect(ctx, b.x - 1, b.top - 2, b.w + 2, 2, css(mul(c, 0.88)));
        rect(ctx, b.x - 1, b.top - 2, b.w + 2, 1, snowK > 0.15 ? snowC : lt);

        if (b.brick) {
            ctx.fillStyle = css(mul(c, 0.88));
            for (y = b.top + 3; y < yBot - 16; y += 3) {
                for (x = b.x + ((y % 2) * 2); x < b.x + b.w - 3; x += 5) ctx.fillRect(x, y, 2, 1);
            }
        }

        // Tinaco en la azotea.
        if (b.tankX >= 0) {
            var tx = b.x + b.tankX, ty = b.top - 2;
            var tc = b.tankWhite ? lit([224, 218, 206], P) : lit([42, 44, 54], P);
            rect(ctx, tx + 1, ty - 2, 4, 2, L([52, 54, 64], P));
            rect(ctx, tx, ty - 8, 6, 6, css(tc));
            rect(ctx, tx + 1, ty - 9, 4, 1, snowK > 0.2 ? snowC : css(tc));
            rect(ctx, tx + 1, ty - 7, 1, 4, css(mix(tc, [255, 255, 255], 0.22)));
        }

        // Postes del tendedero de azotea (las prendas se mecen en ambient).
        if (b.line) {
            var lnC = L([66, 68, 78], P);
            rect(ctx, b.line.a, b.line.y - 1, 1, b.top - b.line.y + 1, lnC);
            rect(ctx, b.line.b, b.line.y - 1, 1, b.top - b.line.y + 1, lnC);
            drawCable(ctx, b.line.a, b.line.b, b.line.y, b.line.y, 2, L([204, 204, 198], P));
        }

        // Ventanas dinámicas.
        var unlit = night ? css(mul(c, 0.46)) : css(mix(mul(c, 0.58), P.mid, 0.28));
        var frame = css(mix(c, [242, 238, 228], 0.32));
        for (i = 0; i < b.wins.length; i++) {
            var wn = b.wins[i];
            var on = winOn(wn.id, t, occ);
            if (w.cu.winForce[b.id] !== undefined) on = w.cu.winForce[b.id];
            rect(ctx, wn.x - 1, wn.y - 1, wn.w + 2, wn.h + 2, frame);
            rect(ctx, wn.x, wn.y, wn.w, wn.h, on ? (wn.id % 6 === 0 ? "#a8dcff" : "#ffd27e") : unlit);
            if (on) rect(ctx, wn.x, wn.y + wn.h - 2, Math.max(1, wn.w - 1), 2, "#ffe8ad");
            if (wn.plant) {
                rect(ctx, wn.x, wn.y + wn.h, wn.w, 1, L([158, 82, 58], P));
                rect(ctx, wn.x, wn.y + wn.h - 1, 2, 1, L([72, 146, 78], P));
            }
            if (wn.ac) {
                rect(ctx, wn.x + wn.w, wn.y + wn.h - 2, 3, 2, L([196, 198, 204], P));
            }
        }

        // Escalera de incendio metálica en zigzag sobre la fachada.
        if (b.fireEscape) {
            var iron = L([42, 44, 54], P);
            var fx0 = b.x + Math.floor(b.w * 0.28), fw2 = Math.max(8, Math.floor(b.w * 0.44));
            var stepY = Math.max(9, Math.round(10 * w.cu.sc)), flip = 0;
            for (y = b.top + Math.round(11 * w.cu.sc); y < yBot - Math.round(22 * w.cu.sc); y += stepY) {
                rect(ctx, fx0, y, fw2, 1, iron);
                rect(ctx, fx0, y - 2, fw2, 1, iron);
                rect(ctx, fx0, y - 2, 1, 3, iron);
                rect(ctx, fx0 + fw2 - 1, y - 2, 1, 3, iron);
                if (y + stepY < yBot - Math.round(18 * w.cu.sc)) {
                    if (flip % 2 === 0) pixLine(ctx, fx0 + 1, y, fx0 + fw2 - 2, y + stepY, iron, 1);
                    else pixLine(ctx, fx0 + fw2 - 2, y, fx0 + 1, y + stepY, iron, 1);
                }
                flip++;
            }
        }
    }

    // Mural de arte urbano geométrico y colorido (sin marcas ni firmas reales).
    function drawUrbanMural(ctx, M, P) {
        var x = M.x, y = M.y, mw = M.w, mh = M.h, cx = x + Math.floor(mw / 2), cy = y + Math.floor(mh / 2);
        var bg = L([38, 46, 82], P), cyan = L([66, 212, 232], P), coral = L([242, 92, 84], P);
        var gold = L([250, 202, 66], P), mag = L([204, 84, 188], P), mint = L([98, 224, 152], P);
        var cream = L([246, 240, 226], P);

        rect(ctx, x, y, mw, mh, bg);
        // Bloques diagonales geométricos a los lados.
        for (var r = 0; r < mh; r++) {
            var spanL = Math.round((mh - r) * 0.85);
            rect(ctx, x, y + r, Math.min(mw, spanL), 1, coral);
            var spanR = Math.round(r * 0.85);
            rect(ctx, Math.max(x, x + mw - spanR), y + r, Math.min(mw, spanR), 1, cyan);
        }
        // Rombo / rayos centrales y sol/balón estilizado en pixel art.
        for (var d = -Math.floor(mh * 0.7); d <= Math.floor(mh * 0.7); d++) {
            var hh = Math.floor(mh * 0.45) - Math.floor(Math.abs(d) * 0.55);
            if (hh > 0) rect(ctx, cx + d, cy - hh, 1, hh * 2, Math.abs(d) % 5 < 2 ? mag : mint);
        }
        disc(ctx, cx, cy, Math.max(5, Math.round(mh * 0.34)), gold);
        disc(ctx, cx, cy, Math.max(3, Math.round(mh * 0.22)), coral);
        // Costuras geométricas de balón sobre el círculo central + marco limpio.
        rect(ctx, cx - Math.round(mh * 0.22), cy, Math.round(mh * 0.44) + 1, 1, bg);
        rect(ctx, cx, cy - Math.round(mh * 0.22), 1, Math.round(mh * 0.44) + 1, bg);
        // Triángulos decorativos escalonados en esquinas.
        for (var k = 0; k < 4; k++) {
            rect(ctx, x + 3 + k * 4, y + 2 + (k % 2) * 2, 2, 2, cream);
            rect(ctx, x + mw - 6 - k * 4, y + mh - 4 - (k % 2) * 2, 2, 2, gold);
        }
        rect(ctx, x, y, mw, 1, cream);
        rect(ctx, x, y + mh - 1, mw, 1, cream);
    }

    function drawHoopPostAndBoard(ctx, hp, P, sc) {
        var postC = L([58, 64, 78], P), postL = L([96, 104, 120], P);
        var boardC = L([242, 246, 250], P), boxC = L([232, 92, 52], P);
        var armTopY = hp.rimY - Math.round(3 * sc);
        // Poste vertical y brazo en cuello de ganso hacia el tablero.
        rect(ctx, hp.poleX, armTopY, 2, hp.poleY - armTopY, postC);
        rect(ctx, hp.poleX, armTopY, 1, hp.poleY - armTopY, postL);
        var boardX = hp.rimX + hp.side * Math.max(2, Math.round(3 * sc));
        pixLine(ctx, hp.poleX, armTopY, boardX, armTopY + 1, postC, 2);
        // Tablero con recuadro de tiro.
        var bw = Math.max(3, Math.round(3 * sc)), bh = Math.max(9, Math.round(11 * sc));
        var bx0 = hp.side < 0 ? boardX - bw + 1 : boardX;
        var by0 = hp.rimY - Math.round(bh * 0.72);
        rect(ctx, bx0 - 1, by0 - 1, bw + 2, bh + 2, postC);
        rect(ctx, bx0, by0, bw, bh, boardC);
        rect(ctx, bx0, hp.rimY - 3, bw, 3, boxC);
        if (bw >= 3) rect(ctx, bx0 + 1, hp.rimY - 2, 1, 1, boardC);
    }

    function ambientCancha(ctx, w, P, t) {
        var cu = w.cu, sc = cu.sc, N = nk(P), i, k;
        ambientCanchaFill(ctx, w, P, t, N);

        // 1. Ropa tendida en las azoteas meciéndose suavemente con el viento.
        for (i = 0; i < cu.blds.length; i++) {
            var ln = cu.blds[i].line;
            if (!ln) continue;
            var span = ln.b - ln.a;
            for (k = 0; k < ln.items.length; k++) {
                var lx = Math.round(ln.a + (k + 0.6) * (span / (ln.items.length + 0.2)));
                var ly = sagAt(ln.a, ln.b, ln.y, ln.y, 2, lx) + 1;
                var sway = Math.round(Math.sin(t * 2.1 + k * 1.4 + i) * 1);
                var cc = L(ln.items[k], P);
                rect(ctx, lx - 1, ly, 3, 2, cc);
                rect(ctx, lx - 1 + sway, ly + 2, 3, 2 + (k % 2), cc);
            }
        }

        // 2. Copas de árboles urbanos con brisa suave.
        var leaf = lit([64, 136, 72], P);
        if (P.snowCover > 0.2) leaf = mix(leaf, lit([238, 242, 250], P), P.snowCover * 0.55);
        var leafC = css(leaf), leafD = css(mul(leaf, 0.72)), leafL = css(mix(leaf, [206, 244, 166], 0.24));
        for (i = 0; i < cu.trees.length; i++) {
            var tr = cu.trees[i];
            var dx = Math.round(Math.sin(t * 1.5 + tr.seed) * 1.2);
            var cy = tr.y - tr.h;
            disc(ctx, tr.x + dx, cy + 2, tr.r, leafD);
            disc(ctx, tr.x + dx - 4, cy + 3, Math.round(tr.r * 0.72), leafD);
            disc(ctx, tr.x + dx + 4, cy + 3, Math.round(tr.r * 0.72), leafD);
            disc(ctx, tr.x + dx - 1, cy, tr.r - 1, leafC);
            disc(ctx, tr.x + dx - 3, cy - 2, Math.max(2, Math.round(tr.r * 0.45)), leafL);
        }

        // 3. Conos cálidos de los postes reflectores de parque al anochecer y de noche.
        if (N > 0.08) {
            for (i = 0; i < cu.floods.length; i++) {
                var fl = cu.floods[i];
                var spread = Math.round(28 * sc);
                drawBeamCone(ctx,
                    fl.x - 2, fl.x + 2, fl.topY,
                    fl.aimX - spread, fl.aimX + spread, cu.yCourtBot - 2,
                    "#ffe6a8", 0.11 * N, Math.max(3, Math.round(3 * sc)));
                glowDisc(ctx, fl.x, fl.topY - 1, Math.round(7 * sc), "#ffefc0", 0.42 * N);
                ctx.globalAlpha = 0.08 * N;
                ell(ctx, fl.aimX, Math.round((cu.yCourtTop + cu.yCourtBot) * 0.52), spread, Math.round(5 * sc), "#ffe29a");
                ctx.globalAlpha = 1;
            }
        }
    }

    function stepCancha(w, dt, hour, P) {
        var cu = w.cu, R = Math.random, i, j;
        if (cu.flipAnim > 0) cu.flipAnim = Math.max(0, cu.flipAnim - dt * 2.5);
        if (cu.cheerT > 0) cu.cheerT = Math.max(0, cu.cheerT - dt);
        if (cu.boomBoost > 0) cu.boomBoost = Math.max(0, cu.boomBoost - dt);
        for (i = 0; i < 2; i++) {
            if (cu.hoops[i].swish > 0) cu.hoops[i].swish = Math.max(0, cu.hoops[i].swish - dt * 1.9);
        }

        // En la banqueta urbana animamos que salgan ciclistas y patinetas con naturalidad cuando no llueve.
        for (i = 0; i < w.people.length; i++) {
            var wp = w.people[i];
            if (!wp.cuChecked) {
                wp.cuChecked = true;
                if (!wp.kid && !wp.dog && w.rain < 0.25 && !wp.bike && !wp.skate) {
                    var roll = R();
                    if (roll < 0.14) { wp.skate = true; wp.speed = 16 + R() * 4; wp.umbrella = null; wp.phone = false; }
                    else if (roll < 0.26) { wp.bike = true; wp.speed = 25 + R() * 5; wp.frame = [224, 78, 68]; wp.umbrella = null; wp.phone = false; }
                }
            }
        }

        // Notas musicales saliendo del boombox.
        cu.noteT -= dt * (cu.boomBoost > 0 ? 4.5 : 1);
        if (cu.noteT <= 0) {
            cu.noteT = 1.2 + R() * 1.8;
            if (P.rain < 0.6 && cu.notes.length < 10) {
                cu.notes.push({
                    x: cu.boombox.x + 3 + (R() - 0.5) * 4,
                    y: cu.boombox.y - 7,
                    age: 0, life: 2.2 + R() * 0.8,
                    ph: R() * 6.28,
                    col: CU_NOTES[Math.floor(R() * CU_NOTES.length)]
                });
            }
        }
        for (i = cu.notes.length - 1; i >= 0; i--) {
            var nt = cu.notes[i];
            nt.age += dt;
            nt.y -= 6.5 * dt;
            nt.x += Math.sin(nt.age * 3.5 + nt.ph) * 3.5 * dt;
            if (nt.age >= nt.life) cu.notes.splice(i, 1);
        }

        // Metro elevado cruzando al fondo (especialmente de tarde/noche).
        if (cu.metro) {
            cu.metro.x += cu.metro.dir * cu.metro.speed * dt;
            var totalLen = cu.metro.cars * 22;
            if ((cu.metro.dir > 0 && cu.metro.x - totalLen > w.W + 24) ||
                (cu.metro.dir < 0 && cu.metro.x + totalLen < -24)) {
                cu.metro = null;
            }
        } else {
            cu.metroT -= dt;
            if (cu.metroT <= 0) {
                cu.metroT = P.night > 0.25 ? (16 + R() * 24) : (32 + R() * 40);
                var md = R() < 0.5 ? 1 : -1;
                cu.metro = { x: md > 0 ? -18 : w.W + 18, dir: md, speed: 34 + R() * 8, cars: 4 };
            }
        }

        // Perro adulto y cachorrito cerca de la reja.
        var adult = cu.dogs[0], pup = cu.dogs[1];
        for (i = 0; i < 2; i++) {
            var dg = cu.dogs[i];
            if (dg.jump > 0) dg.jump = Math.max(0, dg.jump - dt * 2.2);
            if (dg.bark > 0) dg.bark = Math.max(0, dg.bark - dt);
        }
        adult.tm -= dt;
        if (adult.tm <= 0) {
            adult.st = adult.st === "walk" ? (R() < 0.6 ? "sniff" : "sit") : "walk";
            adult.tm = 1.6 + R() * 2.6;
            if (adult.st === "walk") {
                if (adult.x < adult.home - 18) adult.dir = 1;
                else if (adult.x > adult.home + 18) adult.dir = -1;
                else adult.dir = R() < 0.5 ? 1 : -1;
            }
        }
        if (adult.st === "walk") {
            adult.x = clamp(adult.x + adult.dir * 8 * dt, 8, w.W - 10);
            adult.dist += 8 * dt;
        }
        // El cachorrito sigue al perro adulto dando pasitos rápidos y olfateando.
        var wantPupX = adult.x - adult.dir * 8;
        var dxPup = wantPupX - pup.x;
        if (Math.abs(dxPup) > 2.5) {
            pup.st = "walk";
            pup.dir = dxPup > 0 ? 1 : -1;
            var mvP = Math.min(Math.abs(dxPup), 11 * dt);
            pup.x += pup.dir * mvP;
            pup.dist += mvP * 1.5;
        } else {
            pup.st = adult.st === "sit" ? "sit" : "sniff";
            pup.dir = adult.dir;
        }

        // Palomas de dos tamaños: picotean y alzan el vuelo si se acerca la jugada o el puntero.
        var bPt = cu.ball.mode === "shot" ? { x: cu.ball.tx, y: cu.ball.ty } : courtPt(cu, cu.ball.u, cu.ball.v);
        for (i = cu.pigeons.length - 1; i >= 0; i--) {
            var pg = cu.pigeons[i];
            if (pg.st === "idle" || pg.st === "peck") {
                pg.tm -= dt;
                if (pg.tm <= 0) {
                    var pr = R();
                    if (pr < 0.35) pg.dir = -pg.dir;
                    else if (pr < 0.75) pg.st = pg.st === "peck" ? "idle" : "peck";
                    else pg.x = clamp(pg.x + pg.dir * 2, 8, w.W - 8);
                    pg.tm = 0.7 + R() * 2.2;
                }
                // ¿Se acercó un jugador, el balón o el ratón?
                var scared = false, scareFrom = pg.x;
                if (Math.abs(bPt.x - pg.x) < 15 && Math.abs(bPt.y - pg.y) < 10) { scared = true; scareFrom = bPt.x; }
                if (w.cursor && Math.abs(w.cursor.x - pg.x) < 8 && Math.abs(w.cursor.y - pg.y) < 8) { scared = true; scareFrom = w.cursor.x; }
                for (j = 0; !scared && j < cu.players.length; j++) {
                    var pp = courtPt(cu, cu.players[j].u, cu.players[j].v);
                    if (Math.abs(pp.x - pg.x) < 14 && Math.abs(pp.y - pg.y) < 9) { scared = true; scareFrom = pp.x; }
                }
                if (scared) {
                    pg.st = "fly";
                    pg.vx = (scareFrom <= pg.x ? 1 : -1) * (20 + R() * 14);
                    pg.vy = -(18 + R() * 12);
                    pg.dir = pg.vx >= 0 ? 1 : -1;
                }
            } else if (pg.st === "fly") {
                pg.x += pg.vx * dt;
                pg.y += pg.vy * dt;
                pg.vy -= 8 * dt;
                pg.flap += dt * 15;
                if (pg.y < -8 || pg.x < -14 || pg.x > w.W + 14) cu.pigeons.splice(i, 1);
            } else if (pg.st === "land") {
                var ldx = pg.tx - pg.x, ldy = pg.ty - pg.y, ldist = Math.sqrt(ldx * ldx + ldy * ldy);
                pg.flap += dt * 13;
                if (ldist < 2) { pg.x = pg.tx; pg.y = pg.ty; pg.st = "peck"; pg.tm = 1.2 + R() * 2; }
                else { pg.x += (ldx / ldist) * 28 * dt; pg.y += (ldy / ldist) * 28 * dt; pg.dir = ldx >= 0 ? 1 : -1; }
            }
        }
        cu.pigeonT -= dt;
        if (cu.pigeonT <= 0) {
            cu.pigeonT = 7 + R() * 12;
            if (cu.pigeons.length < 5 && P.night < 0.65 && P.rain < 0.45) {
                var tx = cu.cx + (R() - 0.5) * cu.courtBotW * 0.85;
                var ty = R() < 0.6 ? cu.yCourtBot + 1 + R() * 3 : cu.yCourtTop - 1;
                cu.pigeons.push({
                    x: tx + (R() < 0.5 ? -50 : 50), y: -6,
                    tx: clamp(tx, 10, w.W - 10), ty: ty,
                    big: R() < 0.55, dir: 1, st: "land", tm: 1, vx: 0, vy: 0, flap: 0
                });
            }
        }

        // Juego 3 contra 3 en vivo (con aguacero se resguardan; la nieve no los detiene).
        cu.rainStop = P.rain > 0.55 && !P.snow;
        stepStreetballGame(w, dt, R);
        stepCanchaFill(w, dt, hour, P);
    }

    function stepStreetballGame(w, dt, R) {
        var cu = w.cu, B = cu.ball, i;
        for (i = 0; i < cu.players.length; i++) {
            var p0 = cu.players[i];
            if (p0.jumpZ > 0 && B.mode !== "dunk") p0.jumpZ = Math.max(0, p0.jumpZ - dt * 16 * cu.sc);
            if (p0.armsT > 0) p0.armsT = Math.max(0, p0.armsT - dt);
        }
        for (i = 0; i < 2; i++) if (cu.hoops[i].clank > 0) cu.hoops[i].clank = Math.max(0, cu.hoops[i].clank - dt);

        // Aguacero: se suspende el juego y todos corren a resguardarse junto a la reja, tapándose.
        if (cu.rainStop) {
            if (B.mode !== "held") { B.mode = "held"; B.owner = cu.players[1]; }
            for (i = 0; i < cu.players.length; i++) {
                var sp0 = cu.players[i];
                var su0 = -0.5 + i * 0.2, sv0 = 0.03 + (i % 2) * 0.05;
                var sdu = su0 - sp0.u, sdv = sv0 - sp0.v, sdl = Math.sqrt(sdu * sdu + sdv * sdv);
                if (sdl > 0.01) {
                    var smv = Math.min(sdl, 0.5 * dt);
                    sp0.u += (sdu / sdl) * smv; sp0.v += (sdv / sdl) * smv;
                    sp0.dir = sdu >= 0 ? 1 : -1; sp0.dist += smv * 50;
                } else sp0.dir = i % 2 ? -1 : 1;
                sp0.armsT = 0.3;
                sp0.jumpZ = 0;
            }
            B.u = B.owner.u + 0.03; B.v = B.owner.v + 0.01; B.z = 5;
            return;
        }
        if (B.mode === "held") {
            B.mode = "dribble"; B.actTimer = 1.2; B.passesLeft = 2;
        }

        if (B.mode === "dribble" && B.owner) {
            var ow = B.owner;
            var atk = ow.team === 0 ? 1 : -1;
            var hoopIdx = ow.team === 0 ? 1 : 0;
            ow.u = clamp(ow.u + atk * 0.25 * dt, -0.82, 0.82);
            ow.v = clamp(ow.v + Math.sin(ow.dist * 0.3 + ow.idx) * 0.14 * dt, 0.16, 0.86);
            ow.dir = atk;
            ow.dist += 15 * dt;

            B.bouncePh += dt * 11;
            B.u = ow.u + atk * 0.04;
            B.v = ow.v + 0.02;
            B.z = Math.abs(Math.sin(B.bouncePh)) * 5.2;

            B.actTimer -= dt;
            var distToRim = Math.abs((atk > 0 ? 0.88 : -0.88) - ow.u);
            if (B.actTimer <= 0 || distToRim < 0.22) {
                if (distToRim < 0.32 && R() < 0.36) {
                    // ¡Clavada espectacular hacia el aro!
                    B.mode = "dunk";
                    B.shotTeam = ow.team;
                    B.targetHoop = hoopIdx;
                    B.points = 2;
                    B.su = ow.u; B.sv = ow.v;
                    B.tu = atk * 0.86; B.tv = 0.50;
                    B.prog = 0; B.dur = 0.52;
                } else if (B.passesLeft <= 0 || distToRim < 0.44) {
                    launchBasketShot(w, hoopIdx, distToRim > 0.52);
                } else {
                    // Pase (de pecho o picado) a un compañero.
                    var mates = [];
                    for (i = 0; i < cu.players.length; i++) {
                        if (cu.players[i] !== ow && cu.players[i].team === ow.team) mates.push(cu.players[i]);
                    }
                    var recv = mates[Math.floor(R() * mates.length)] || cu.players[0];
                    ow.armsT = 0.28;
                    B.owner = null;
                    B.mode = "pass";
                    B.targetPlayer = recv;
                    B.su = B.u; B.sv = B.v;
                    B.tu = clamp(recv.u + atk * 0.10, -0.78, 0.78);
                    B.tv = clamp(recv.v + (R() - 0.5) * 0.14, 0.16, 0.86);
                    B.prog = 0; B.dur = 0.40 + R() * 0.20;
                    B.bouncePass = R() < 0.45;
                    B.passesLeft--;
                }
            }
        } else if (B.mode === "pass") {
            B.prog += dt / B.dur;
            var up = clamp(B.prog, 0, 1);
            B.u = B.su + (B.tu - B.su) * up;
            B.v = B.sv + (B.tv - B.sv) * up;
            B.z = B.bouncePass ? Math.abs(Math.cos(up * Math.PI)) * 5 : (4 + Math.sin(up * Math.PI) * 3);
            if (B.targetPlayer) {
                var tp = B.targetPlayer;
                var dtu = B.tu - tp.u, dtv = B.tv - tp.v, dtl = Math.sqrt(dtu * dtu + dtv * dtv);
                if (dtl > 0.01) {
                    var mv = Math.min(dtl, 0.55 * dt);
                    tp.u += (dtu / dtl) * mv;
                    tp.v += (dtv / dtl) * mv;
                    tp.dir = dtu >= 0 ? 1 : -1;
                    tp.dist += mv * 50;
                }
            }
            if (B.prog >= 1) {
                B.owner = B.targetPlayer || cu.players[0];
                B.mode = "dribble";
                B.actTimer = 0.65 + R() * 0.65;
            }
        } else if (B.mode === "dunk") {
            var dPlayer = null;
            for (i = 0; i < cu.players.length; i++) {
                if (cu.players[i].team === B.shotTeam && (dPlayer === null || Math.abs(cu.players[i].u - B.su) < Math.abs(dPlayer.u - B.su))) {
                    dPlayer = cu.players[i];
                }
            }
            B.prog += dt / B.dur;
            var ud = clamp(B.prog, 0, 1);
            B.u = B.su + (B.tu - B.su) * ud;
            B.v = B.sv + (B.tv - B.sv) * ud;
            var hpD = cu.hoops[B.targetHoop];
            var rimHeight = hpD.floorY - hpD.rimY;
            var jumpArc = Math.sin(ud * Math.PI * 0.88) * (rimHeight - 5);
            if (dPlayer) {
                dPlayer.u = B.u; dPlayer.v = B.v;
                dPlayer.dir = B.targetHoop === 1 ? 1 : -1;
                dPlayer.jumpZ = jumpArc;
                dPlayer.armsT = 0.4;
            }
            B.z = 7 + jumpArc;
            if (B.prog >= 1) {
                if (dPlayer) dPlayer.jumpZ = 3;
                scoreStreetBasket(w, B.shotTeam, B.targetHoop, 2, R);
            }
        } else if (B.mode === "shot") {
            B.prog += dt / B.dur;
            var us = clamp(B.prog, 0, 1);
            // Parábola limpia en pixeles hacia el aro.
            B.curX = B.sx + (B.tx - B.sx) * us;
            B.curY = B.sy + (B.ty - B.sy) * us;
            B.z = B.sz + (B.tz - B.sz) * us + Math.sin(us * Math.PI) * B.arc;
            if (B.prog >= 1) {
                if (B.willScore) scoreStreetBasket(w, B.shotTeam, B.targetHoop, B.points, R);
                else {
                    // ¡Clanc! Pega en el aro y sale botando: rebote disputado.
                    var hpM = cu.hoops[B.targetHoop];
                    hpM.clank = 0.5;
                    B.mode = "rebound";
                    B.missed = true;
                    B.ru = hpM.side * 0.88; B.rv = 0.5;
                    B.u = B.ru; B.v = B.rv;
                    B.tu = hpM.side * (0.58 + R() * 0.2); B.tv = 0.3 + R() * 0.4;
                    B.prog = 0; B.dur = 0.85 + R() * 0.3;
                }
            }
        } else if (B.mode === "rebound") {
            B.prog += dt / B.dur;
            var ur = clamp(B.prog, 0, 1);
            if (B.missed) {
                // Sale del aro en parábola y bota cada vez más bajito.
                B.u = B.ru + (B.tu - B.ru) * ur;
                B.v = B.rv + (B.tv - B.rv) * ur;
                var hpR = cu.hoops[B.targetHoop], rimZ = hpR.floorY - hpR.rimY;
                B.z = ur < 0.35 ? rimZ * (1 - ur / 0.35) + Math.sin(ur / 0.35 * Math.PI) * 5 : Math.abs(Math.sin((ur - 0.35) * 9)) * 7 * (1 - ur);
            } else {
                B.z = Math.max(1, (1 - B.prog) * 14 * Math.abs(Math.cos(B.prog * 5)));
            }
            if (B.prog >= 1) {
                // Lo agarra el más cercano (después de una canasta, siempre el equipo que defendía).
                var grab = null, gd = 1e9;
                for (i = 0; i < cu.players.length; i++) {
                    var cand = cu.players[i];
                    if (!B.missed && cand.team === B.shotTeam) continue;
                    var cdd = Math.abs(cand.u - B.u) + Math.abs(cand.v - B.v) * 0.6;
                    if (cdd < gd) { gd = cdd; grab = cand; }
                }
                B.missed = false;
                B.mode = "loose";
                B.targetPlayer = grab || cu.players[0];
                B.z = 0;
            }
        } else if (B.mode === "loose") {
            // El balón rueda despacio y el jugador más cercano corre por él.
            var gp = B.targetPlayer;
            var ldu = B.u - gp.u, ldv = B.v - gp.v, ldl = Math.sqrt(ldu * ldu + ldv * ldv);
            if (ldl < 0.05) {
                B.owner = gp;
                B.mode = "dribble";
                B.passesLeft = 1 + Math.floor(R() * 3);
                B.actTimer = 0.7 + R() * 0.6;
            } else {
                var lmv = Math.min(ldl, 0.6 * dt);
                gp.u += (ldu / ldl) * lmv; gp.v += (ldv / ldl) * lmv;
                gp.dir = ldu >= 0 ? 1 : -1; gp.dist += lmv * 50;
                B.u += (gp.u > B.u ? -1 : 1) * 0.02 * dt;
                B.z = 0;
            }
        }

        // Movimiento de acompañamiento y defensa 3 contra 3.
        var focusU = B.mode === "shot" ? (B.targetHoop === 1 ? 0.55 : -0.55) : B.u;
        for (i = 0; i < cu.players.length; i++) {
            var pl = cu.players[i];
            if (pl === B.owner || ((B.mode === "pass" || B.mode === "loose") && pl === B.targetPlayer)) continue;
            if (B.mode === "dunk" && pl.jumpZ > 4) continue;
            var targetU = clamp(pl.hu * 0.65 + focusU * 0.48 + Math.sin(pl.dist * 0.1 + i) * 0.05, -0.84, 0.84);
            var targetV = clamp(pl.hv + Math.cos(pl.dist * 0.09 + i * 1.7) * 0.06, 0.14, 0.88);
            var du = targetU - pl.u, dv = targetV - pl.v, dl = Math.sqrt(du * du + dv * dv);
            if (dl > 0.01) {
                var sp = Math.min(dl, 0.34 * dt);
                pl.u += (du / dl) * sp;
                pl.v += (dv / dl) * sp;
                pl.dir = du >= 0 ? 1 : -1;
                pl.dist += sp * 46;
            } else {
                pl.dir = focusU >= pl.u ? 1 : -1;
            }
        }
    }

    function scoreStreetBasket(w, team, hoopIdx, pts, R) {
        var cu = w.cu, B = cu.ball, hp = cu.hoops[hoopIdx];
        hp.swish = 1.25;
        cu.flipAnim = 1.0;
        cu.cheerT = 2.0;
        if (team === 0) cu.scoreA = (cu.scoreA + pts) % 22;
        else cu.scoreB = (cu.scoreB + pts) % 22;
        for (var i = 0; i < cu.players.length; i++) {
            if (cu.players[i].team === team) cu.players[i].armsT = 0.9;
        }
        B.mode = "rebound";
        B.missed = false;
        B.u = hp.side * 0.84;
        B.v = 0.52;
        B.prog = 0;
        B.dur = 0.65 + R() * 0.2;
    }

    function drawStreetPlayer(ctx, x, y, jumpZ, p, kit, P) {
        x = Math.round(x);
        var fy = Math.round(y), py = Math.round(y - jumpZ);
        var d = p.dir, st = Math.floor(p.dist) % 4;
        var skin = L(p.skin, P), hair = L(p.hair, P), shirt = L(kit.shirt, P), shorts = L(kit.shorts, P);
        var shoe = L([242, 244, 248], P);

        // Sombra en el asfalto (se achica al saltar).
        ctx.globalAlpha = jumpZ > 2 ? 0.18 : 0.28;
        rect(ctx, x - 2, fy, 5, 1, "#141622");
        ctx.globalAlpha = 1;

        // Cabeza y banda urbana opcional.
        rect(ctx, x - 1, py - 11, 3, 1, hair);
        rect(ctx, x - 1, py - 10, 3, 2, skin);
        if (p.band) rect(ctx, x - 1, py - 10, 3, 1, L(kit.trim, P));
        else rect(ctx, d > 0 ? x - 1 : x + 1, py - 10, 1, 1, hair);

        // Camiseta sin mangas (tank top) y brazos.
        rect(ctx, x - 1, py - 8, 3, 4, shirt);
        if (p.armsT > 0 || jumpZ > 2) {
            rect(ctx, x - 2, py - 11, 1, 4, skin);
            rect(ctx, x + 2, py - 11, 1, 4, skin);
        } else {
            rect(ctx, x - 2, py - 7 + (st === 0 ? 1 : 0), 1, 3, skin);
            rect(ctx, x + 2, py - 7 + (st === 2 ? 1 : 0), 1, 3, skin);
        }

        // Shorts holgados, piernas y tenis blancos.
        rect(ctx, x - 1, py - 4, 3, 2, shorts);
        if (jumpZ > 2) {
            rect(ctx, x - 2, py - 2, 1, 2, skin);
            rect(ctx, x + 1, py - 2, 1, 2, skin);
            rect(ctx, x - 2, py, 1, 1, shoe);
            rect(ctx, x + 1, py, 1, 1, shoe);
        } else if (st === 0 || st === 2) {
            var aL = st === 0 ? -2 : 1, aR = st === 0 ? 2 : -1;
            rect(ctx, x + aL, py - 2, 1, 1, skin);
            rect(ctx, x + aL, py - 1, 1, 1, shoe);
            rect(ctx, x + aR, py - 2, 1, 1, skin);
            rect(ctx, x + aR, py - 1, 1, 1, shoe);
        } else {
            rect(ctx, x - 1, py - 2, 1, 1, skin);
            rect(ctx, x + 1, py - 2, 1, 1, skin);
            rect(ctx, x - 1, py - 1, 1, 1, shoe);
            rect(ctx, x + 1, py - 1, 1, 1, shoe);
        }
    }

    // Aro naranja y red blanca articulada que se agita al encestar.
    function drawHoopRimAndNet(ctx, hp, P, t) {
        var rimC = L([238, 92, 42], P), netC = L([240, 244, 250], P);
        var rx = hp.side < 0 ? hp.rimX : hp.rimX - 4;
        var clk = hp.clank > 0 ? (Math.floor(t * 24) % 2 ? 1 : -1) : 0;
        rect(ctx, rx, hp.rimY + (clk > 0 ? 1 : 0), 5, 1, rimC);
        var sw = hp.swish > 0 ? Math.round(Math.sin(hp.swish * 18) * 2) : 0;
        var lift = hp.swish > 0.4 ? 2 : 0;
        // Hebras articuladas de la red (5 filas que se angostan y se abren si entra canasta).
        var netH = 5 - lift;
        for (var r = 1; r <= netH; r++) {
            var dx = r >= 2 ? sw : 0;
            var wRow = r < 3 ? 5 : 3;
            var x0 = rx + (r < 3 ? 0 : 1) + dx;
            ctx.globalAlpha = 0.85;
            rect(ctx, x0, hp.rimY + r, 1, 1, netC);
            rect(ctx, x0 + wRow - 1, hp.rimY + r, 1, 1, netC);
            if (r % 2 === 1) rect(ctx, x0 + Math.floor(wRow / 2), hp.rimY + r, 1, 1, netC);
        }
        ctx.globalAlpha = 1;
    }

    // Perro adulto (big=true) y cachorrito (big=false) animados a 12 fps.
    function drawCourtDog(ctx, d, P, t) {
        var x = Math.round(d.x), y = Math.round(d.y - Math.sin(clamp(d.jump, 0, 1) * Math.PI) * 5);
        var fur = L(d.col, P), ear = L(d.ear, P), nose = L([34, 28, 34], P);
        var wag = Math.floor(t * (d.bark > 0 ? 14 : 7) + (d.big ? 0 : 2)) % 2;
        var step = d.st === "walk" ? (Math.floor(d.dist * 1.5) % 2) : 0;
        var dir = d.dir;

        if (d.big) {
            // Cuerpo 6×3, cabeza con oreja caída, cola que se menea y patas.
            rect(ctx, x - 3, y - 4, 6, 2, fur);
            var hx = dir > 0 ? x + 2 : x - 4;
            var sniffY = d.st === "sniff" ? 1 : 0;
            rect(ctx, hx, y - 6 + sniffY, 3, 2, fur);
            rect(ctx, dir > 0 ? hx : hx + 2, y - 6 + sniffY, 1, 2, ear);
            rect(ctx, dir > 0 ? hx + 3 : hx - 1, y - 5 + sniffY, 1, 1, nose);
            // Cola.
            rect(ctx, dir > 0 ? x - 4 : x + 3, y - 5 - wag, 1, 2, fur);
            // Patas.
            rect(ctx, x - 3 + step, y - 2, 1, 2, fur);
            rect(ctx, x + 2 - step, y - 2, 1, 2, fur);
        } else {
            // Cachorrito chico (4×2 cuerpo + cabecita y colita rápida).
            rect(ctx, x - 2, y - 3, 4, 2, fur);
            var px = dir > 0 ? x + 1 : x - 3;
            rect(ctx, px, y - 4 + (d.st === "sniff" ? 1 : 0), 2, 2, fur);
            rect(ctx, dir > 0 ? px : px + 1, y - 4, 1, 1, ear);
            rect(ctx, dir > 0 ? x - 3 : x + 2, y - 4 + wag, 1, 1, fur);
            rect(ctx, x - 2 + step, y - 1, 1, 1, fur);
            rect(ctx, x + 1 - step, y - 1, 1, 1, fur);
        }
        if (d.bark > 0 && Math.floor(t * 8) % 2 === 0) {
            var bx = x + dir * (d.big ? 6 : 4);
            rect(ctx, bx, y - 7, 1, 1, "#ffe688");
            rect(ctx, bx + dir, y - 8, 1, 1, "#ffe688");
        }
    }

    // Paloma urbana en dos tamaños (adulta 6×4 y pichón/chica 4×3).
    function drawSizedPigeon(ctx, g, P, t) {
        var x = Math.round(g.x), y = Math.round(g.y), d = g.dir;
        var body = L([142, 144, 162], P), neck = L([96, 134, 138], P), wing = L([108, 110, 128], P), beak = L([224, 152, 74], P);
        if (g.st === "fly" || g.st === "land") {
            var up = Math.floor(g.flap) % 2 === 0;
            if (g.big) {
                rect(ctx, x - 2, y - 2, 4, 2, body);
                rect(ctx, d > 0 ? x + 2 : x - 3, y - 2, 1, 1, neck);
                rect(ctx, x - 1, up ? y - 4 : y, 3, 2, wing);
            } else {
                rect(ctx, x - 1, y - 1, 3, 1, body);
                rect(ctx, x, up ? y - 2 : y, 2, 1, wing);
            }
            return;
        }
        var peck = g.st === "peck" && Math.floor(t * 4 + g.x) % 2 === 0;
        if (g.big) {
            rect(ctx, x - 2, y - 3, 4, 2, body);
            rect(ctx, x - 1, y - 3, 2, 1, wing);
            var hx = d > 0 ? x + 2 : x - 3;
            rect(ctx, hx, peck ? y - 2 : y - 4, 1, 2, neck);
            rect(ctx, hx + d, peck ? y - 1 : y - 4, 1, 1, beak);
            rect(ctx, x - 1, y - 1, 1, 1, L([204, 102, 102], P));
            rect(ctx, x + 1, y - 1, 1, 1, L([204, 102, 102], P));
        } else {
            rect(ctx, x - 1, y - 2, 3, 1, body);
            rect(ctx, d > 0 ? x + 1 : x - 1, peck ? y - 1 : y - 3, 1, 1, neck);
            rect(ctx, x, y - 1, 1, 1, L([204, 102, 102], P));
        }
    }

    function lifeCancha(ctx, w, P, t) {
        var cu = w.cu, N = nk(P), i, c;

        // 1. Metro elevado iluminado cruzando al fondo en los huecos entre edificios.
        if (cu.metro) {
            var mt = cu.metro, yM = cu.yMetro - Math.max(5, Math.round(6 * cu.sc)), hM = Math.max(5, Math.round(6 * cu.sc));
            var carW = 19, gapW = 3;
            var bodyC = F([188, 196, 212], P, 0.22), stripeC = L([232, 92, 68], P);
            var winLit = N > 0.22 ? "#ffe89e" : F([92, 118, 152], P, 0.2);
            for (c = 0; c < mt.cars; c++) {
                var cx0 = Math.round(mt.x - mt.dir * c * (carW + gapW)) - Math.floor(carW / 2);
                for (var col = 0; col < carW; col++) {
                    var sx = cx0 + col;
                    if (sx < 0 || sx >= w.W || cu.bldMask[sx]) continue;
                    rect(ctx, sx, yM, 1, hM, bodyC);
                    rect(ctx, sx, yM + hM - 2, 1, 1, stripeC);
                    if (col >= 2 && col <= carW - 3 && col % 4 !== 0) {
                        rect(ctx, sx, yM + 1, 1, Math.max(2, hM - 3), winLit);
                    }
                }
            }
            var headX = Math.round(mt.x + mt.dir * 10);
            if (headX >= 0 && headX < w.W && !cu.bldMask[headX] && N > 0.25) {
                rect(ctx, headX, yM + 2, 2, 2, "#fff8d4");
            }
        }

        // 2. Tanteador de tablillas junto a la banca (sube al encestar).
        var fb = cu.flipBoard;
        rect(ctx, fb.x, fb.y - 6, 13, 6, L([42, 44, 56], P));
        var flipLift = cu.flipAnim > 0 ? 1 : 0;
        rect(ctx, fb.x + 1, fb.y - 5 - flipLift, 5, 4, L(cu.kits[0].shirt, P));
        rect(ctx, fb.x + 7, fb.y - 5 - flipLift, 5, 4, L(cu.kits[1].shirt, P));
        rect(ctx, fb.x + 2, fb.y - 4 - flipLift, 3, 2, "#1c202c");
        rect(ctx, fb.x + 8, fb.y - 4 - flipLift, 3, 2, "#1c202c");
        rect(ctx, fb.x + 3, fb.y - 3 - flipLift, 1, 1, "#ffffff");
        rect(ctx, fb.x + 9, fb.y - 3 - flipLift, 1, 1, "#ffffff");

        // 3. Amigos en la banca moviéndose al ritmo y aplaudiendo las canastas.
        var bn = cu.bench;
        for (i = 0; i < cu.friends.length; i++) {
            var fr = cu.friends[i];
            var fx = bn.x + fr.dx;
            var beat = Math.round(Math.sin(t * (cu.boomBoost > 0 ? 9 : 4.5) + fr.ph) * 0.7);
            var cheer = cu.cheerT > 0 || cu.boomBoost > 0;
            var fy = bn.y - 3 - (cheer && Math.floor(t * 8 + i) % 2 === 0 ? 1 : 0);
            rect(ctx, fx - 1, fy + 1, 2, 3, L(fr.bottom, P));
            rect(ctx, fx - 1, fy - 3, 3, 4, L(fr.top, P));
            rect(ctx, fx - 1 + beat, fy - 5, 3, 2, L(fr.skin, P));
            rect(ctx, fx - 1 + beat, fy - 6, 3, 1, L(fr.hair, P));
            if (cheer) {
                var clap = Math.floor(t * 10 + i) % 2;
                rect(ctx, fx - 2 + clap, fy - 5, 1, 2, L(fr.skin, P));
                rect(ctx, fx + 2 - clap, fy - 5, 1, 2, L(fr.skin, P));
            }
        }

        // Altavoces del boombox latiendo y notas musicales subiendo.
        if (Math.floor(t * (cu.boomBoost > 0 ? 10 : 5)) % 2 === 0) {
            rect(ctx, cu.boombox.x + 1, cu.boombox.y - 3, 1, 1, "#8eeeff");
            rect(ctx, cu.boombox.x + 7, cu.boombox.y - 3, 1, 1, "#8eeeff");
        }
        for (i = 0; i < cu.notes.length; i++) {
            var nt = cu.notes[i];
            ctx.globalAlpha = clamp(Math.min(nt.age * 3, (nt.life - nt.age) * 1.6), 0, 0.92);
            drawNote(ctx, nt.x, nt.y, nt.col);
        }
        ctx.globalAlpha = 1;

        // 4. Jugadores 3 contra 3, balón con bote real, perros y palomas ordenados por Y.
        var list = [];
        for (i = 0; i < cu.players.length; i++) {
            var pl = cu.players[i], ppos = courtPt(cu, pl.u, pl.v);
            list.push({ y: ppos.y, kind: "player", o: pl, x: ppos.x });
        }
        var B = cu.ball, bx, by;
        if (B.mode === "shot") { bx = B.curX; by = B.curY; }
        else { var bpt = courtPt(cu, B.u, B.v); bx = bpt.x; by = bpt.y; }
        list.push({ y: by + 0.3, kind: "ball", x: bx, z: B.z });

        for (i = 0; i < cu.dogs.length; i++) {
            list.push({ y: cu.dogs[i].y, kind: "dog", o: cu.dogs[i] });
        }
        for (i = 0; i < cu.pigeons.length; i++) {
            var pg = cu.pigeons[i];
            list.push({ y: pg.st === "fly" ? 999 : pg.y, kind: "pigeon", o: pg });
        }

        list.sort(function (a, b) { return a.y - b.y; });

        for (i = 0; i < list.length; i++) {
            var it = list[i];
            if (it.kind === "player") {
                drawStreetPlayer(ctx, it.x, it.y, it.o.jumpZ, it.o, cu.kits[it.o.team], P);
            } else if (it.kind === "ball") {
                var rx = Math.round(it.x), ry = Math.round(it.y), rz = Math.round(it.z);
                ctx.globalAlpha = clamp(0.32 - rz * 0.008, 0.08, 0.32);
                rect(ctx, rx - 1, ry, 3, 1, "#10121c");
                ctx.globalAlpha = 1;
                rect(ctx, rx - 1, ry - 3 - rz, 3, 3, L([236, 112, 42], P));
                rect(ctx, rx, ry - 3 - rz, 1, 3, L([72, 36, 24], P));
                rect(ctx, rx - 1, ry - 2 - rz, 2, 1, L([252, 152, 74], P));
            } else if (it.kind === "dog") {
                drawCourtDog(ctx, it.o, P, t);
            } else if (it.kind === "pigeon") {
                drawSizedPigeon(ctx, it.o, P, t);
            }
        }

        // Aros naranjas y redes articuladas por delante del balón al encestar.
        drawHoopRimAndNet(ctx, cu.hoops[0], P, t);
        drawHoopRimAndNet(ctx, cu.hoops[1], P, t);

        lifeCanchaFill(ctx, w, P, t);
    }

    function frontCancha(ctx, w, P) {
        var W = w.W, H = w.H, sc = w.cu.sc;
        var snowK = P.snowCover, snowC = lit([238, 242, 250], P);
        // Hidrante rojo clásico de barrio y arbustos bajos en las esquinas inferiores.
        var hydX = Math.min(W - 14, Math.max(10, Math.round(W * 0.10)));
        var red = L([208, 56, 52], P), redD = L([152, 38, 36], P);
        rect(ctx, hydX, H - 7, 4, 7, red);
        rect(ctx, hydX + 3, H - 7, 1, 7, redD);
        rect(ctx, hydX - 1, H - 5, 6, 2, red);
        rect(ctx, hydX + 1, H - 8, 2, 1, snowK > 0.2 ? css(snowC) : L([232, 224, 214], P));

        var bush = mix(lit([58, 118, 66], P), snowC, snowK * 0.6);
        disc(ctx, 4, H + 2, Math.round(6 * sc), css(mul(bush, 0.72)));
        disc(ctx, 3, H + 2, Math.round(5 * sc), css(bush));
        disc(ctx, W - 4, H + 2, Math.round(6 * sc), css(mul(bush, 0.72)));
        disc(ctx, W - 5, H + 2, Math.round(5 * sc), css(bush));
    }

    function pokeCancha(w, x, y) {
        var cu = w.cu, R = Math.random, i;
        var took = pokeCanchaFill(w, x, y);
        if (took) return took;

        // 1. Boombox o banca de amigos: ráfaga de notas musicales y baile/aplausos.
        if (Math.abs(x - (cu.boombox.x + 4)) <= 10 && Math.abs(y - (cu.boombox.y - 3)) <= 9) {
            cu.boomBoost = 4.0;
            cu.cheerT = 3.2;
            for (i = 0; i < 5; i++) {
                cu.notes.push({
                    x: cu.boombox.x + 2 + i * 2,
                    y: cu.boombox.y - 6 - (i % 2) * 2,
                    age: 0, life: 2.4, ph: R() * 6.28,
                    col: CU_NOTES[i % CU_NOTES.length]
                });
            }
            return "boombox";
        }
        if (x >= cu.bench.x - 3 && x <= cu.bench.x + cu.bench.w + 14 && Math.abs(y - cu.bench.y) <= 10) {
            cu.cheerT = 3.0;
            cu.boomBoost = 2.5;
            return "bench";
        }

        // 2. Perro adulto o cachorrito: brincan felices y ladran.
        for (i = 0; i < cu.dogs.length; i++) {
            var dg = cu.dogs[i];
            if (Math.abs(x - dg.x) <= 9 && Math.abs(y - dg.y) <= 9) {
                cu.dogs[0].jump = 1.0; cu.dogs[0].bark = 1.8;
                cu.dogs[1].jump = 1.0; cu.dogs[1].bark = 1.8;
                return "dog";
            }
        }

        // 3. Palomas grandes o chicas: alzan el vuelo.
        for (i = 0; i < cu.pigeons.length; i++) {
            var pg = cu.pigeons[i];
            if ((pg.st === "idle" || pg.st === "peck") && Math.abs(x - pg.x) <= 8 && Math.abs(y - pg.y) <= 8) {
                pg.st = "fly";
                pg.vx = (x <= pg.x ? 1 : -1) * (22 + R() * 12);
                pg.vy = -(20 + R() * 10);
                pg.dir = pg.vx >= 0 ? 1 : -1;
                return "pigeon";
            }
        }

        // 4. Tableros, aros o cancha de asfalto: triple limpio inmediato que agita la red.
        for (i = 0; i < 2; i++) {
            var hp = cu.hoops[i];
            if (Math.abs(x - hp.rimX) <= 14 && y >= hp.rimY - 12 && y <= hp.poleY + 4) {
                launchBasketShot(w, i, true, true);
                return "three_pointer";
            }
        }
        if (y >= cu.yCourtTop - 4 && y <= cu.yCourtBot + 4) {
            launchBasketShot(w, x < cu.cx ? 0 : 1, true, true);
            return "three_pointer";
        }

        // 5. Viaducto del metro o edificios de barrio: pasa el metro o alterna ventanas.
        if (Math.abs(y - cu.yMetro) <= 8 && !cu.metro) {
            var md = x < cu.cx ? 1 : -1;
            cu.metro = { x: md > 0 ? -18 : w.W + 18, dir: md, speed: 38, cars: 4 };
            return "metro";
        }
        for (i = 0; i < cu.blds.length; i++) {
            var b = cu.blds[i];
            if (x >= b.x && x <= b.x + b.w && y >= b.top && y <= cu.yWallBot) {
                var cur = cu.winForce[b.id];
                cu.winForce[b.id] = cur === undefined ? !(P_night(w) > 0.35) : !cur;
                return "building";
            }
        }
        return null;
    }

    SCENES.cancha_urbana = {
        create: createCancha,
        draw: drawCancha,
        front: frontCancha,
        ambient: ambientCancha,
        step: stepCancha,
        life: lifeCancha,
        poke: pokeCancha
    };


    // ======================================================================================
    // ---------- escena 3: playa_surf (Olas y Surf) ----------
    // ======================================================================================

    var SURF_BOARDS = [
        { base: [246, 92, 84],  stripe: [252, 238, 210] },
        { base: [62, 206, 214], stripe: [248, 204, 72] },
        { base: [250, 196, 62], stripe: [44, 108, 196] },
        { base: [132, 224, 118], stripe: [38, 52, 78] },
        { base: [212, 98, 214], stripe: [250, 246, 240] },
        { base: [248, 138, 62], stripe: [58, 196, 188] }
    ];
    var WETSUITS = [
        [38, 46, 66], [44, 112, 168], [214, 68, 78], [46, 152, 138], [138, 68, 164]
    ];

    function psCapeX(w, col) {
        return w.ps.cape.side < 0 ? col : w.W - 1 - col;
    }

    function makeSurfPalm(R, x, baseY, h, lean) {
        var fronds = [], angles = [-2.85, -2.35, -1.85, -1.35, -0.95, -0.45, -0.15, 2.65, 0.35];
        for (var i = 0; i < angles.length; i++) {
            fronds.push({
                a: angles[i] + (R() - 0.5) * 0.18,
                len: Math.round((16 + R() * 10) * clamp(h / 54, 0.65, 1.5)),
                droop: 0.28 + R() * 0.32
            });
        }
        return {
            x: x, baseY: baseY, h: h, lean: lean,
            bend: Math.round((9 + R() * 8) * clamp(h / 54, 0.65, 1.5)),
            fronds: fronds, seed: ri(R, 1, 9999)
        };
    }

    function createPlayaSurf(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y;
        var w = baseWorld(W, H, opts, "playa_surf");
        w.noSnow = true;
        w.noBoats = true;
        w.noGulls = true;
        w.crowd = 10;
        w.hero = Math.round(W * 0.5);

        var sc = H / 270;
        var cx = w.hero;
        w.yW = Math.round(H * 0.46);                // horizonte marino amplio
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.73);                // orilla donde rompen las olas sobre la arena
        w.wBot = w.yP;
        w.ground = w.yP + Math.max(4, Math.round(4 * sc));

        var side = R() < 0.5 ? -1 : 1;
        w.span = side < 0 ? [0.28, 0.92] : [0.08, 0.72];

        var cw = Math.max(24, Math.round(W * (0.19 + R() * 0.05)));
        var ch = Math.max(18, Math.round(H * (0.11 + R() * 0.04)));
        var p1 = R() * 6, p2 = R() * 6;
        var cape = { side: side, w: cw, top: [] };
        for (x = 0; x < cw; x++) {
            var u = x / cw;
            var hgt = ch * (1 - Math.pow(u, 2.7)) + 2 * Math.sin(x * 0.10 + p1) + Math.sin(x * 0.24 + p2);
            cape.top.push(Math.round(w.yW - Math.max(1, hgt)));
        }
        var lhIdx = Math.min(cw - 4, Math.max(4, Math.round(cw * 0.58)));
        for (i = -3; i <= 3; i++) {
            if (lhIdx + i >= 0 && lhIdx + i < cw) cape.top[lhIdx + i] = cape.top[lhIdx];
        }

        var ps = w.ps = {
            sc: sc, cx: cx,
            cape: cape,
            lh: {
                x: side < 0 ? lhIdx : W - 1 - lhIdx,
                y: cape.top[lhIdx],
                h: Math.max(16, Math.round(18 * sc)),
                boost: 0
            },
            islands: [],
            capePalms: [],
            fgPalms: [],
            sandDots: [], shells: [], tufts: [],
            waves: [], waveT: 1.0,
            surfers: [], spray: [],
            dolphins: null, dolphinT: 8 + R() * 12,
            crabs: [], birds: [], birdT: 4 + R() * 7,
            sails: [],
            sparks: [], fireBoost: 0, bulbWave: 0
        };
        ps.lh.lampY = ps.lh.y - ps.lh.h - 2;

        // Palmeritas sobre el cabo rocoso.
        var cp1 = Math.max(3, Math.round(cw * 0.25)), cp2 = Math.max(5, Math.round(cw * 0.42));
        ps.capePalms.push(makeSurfPalm(R, side < 0 ? cp1 : W - 1 - cp1, cape.top[cp1] + 2, Math.round(16 * sc), -side * 0.6));
        if (cw > 34) {
            ps.capePalms.push(makeSurfPalm(R, side < 0 ? cp2 : W - 1 - cp2, cape.top[cp2] + 2, Math.round(13 * sc), -side * 0.4));
        }

        // Islas volcánicas lejanas del lado opuesto al cabo.
        var islX = side < 0 ? Math.round(W * 0.78) : Math.round(W * 0.22);
        ps.islands.push({ x: islX, w: Math.max(10, Math.round(W * 0.05)), h: Math.max(4, Math.round(6 * sc)) });
        ps.islands.push({ x: islX + (side < 0 ? -1 : 1) * Math.max(18, Math.round(W * 0.09)), w: Math.max(6, Math.round(W * 0.025)), h: Math.max(2, Math.round(3 * sc)) });

        // Silueta contra el cielo: horizonte, islas, cabo, faro y palmeras del cabo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.yW);
        for (x = 0; x < cw; x++) {
            var sx = psCapeX(w, x);
            if (sx >= 0 && sx < W) w.sky[sx] = Math.min(w.sky[sx], cape.top[x]);
        }
        skyMin(w, ps.lh.x - 2, ps.lh.x + 3, ps.lh.lampY - 3);
        for (i = 0; i < ps.capePalms.length; i++) {
            var cp = ps.capePalms[i];
            skyMin(w, cp.x - 5, cp.x + 6, cp.baseY - cp.h - 3);
        }
        for (i = 0; i < ps.islands.length; i++) {
            var is = ps.islands[i];
            for (x = -is.w; x <= is.w; x++) {
                var ix = is.x + x;
                if (ix >= 0 && ix < W) {
                    var ih = Math.round(is.h * Math.sqrt(Math.max(0, 1 - (x / is.w) * (x / is.w))));
                    w.sky[ix] = Math.min(w.sky[ix], w.yW - ih);
                }
            }
        }

        // Líneas sutiles de textura marina lejana.
        w.waterLines = [];
        for (y = w.yW + 2; y < w.yP - 2; y += 3) {
            var near = (y - w.yW) / Math.max(1, w.yP - w.yW);
            for (i = 0; i < Math.max(4, Math.round(W / 32)); i++) {
                w.waterLines.push({
                    x: ri(R, 0, W - 1), y: y,
                    len: Math.round((2 + R() * 5) * (0.5 + near)),
                    light: R() < 0.5
                });
            }
        }

        // Arena dorada: granos, conchitas y matas costeras.
        for (i = 0; i < Math.round(W * (H - w.ground) / 46); i++) {
            ps.sandDots.push({ x: ri(R, 0, W - 1), y: ri(R, w.ground + 1, H - 1), light: R() < 0.5 });
        }
        for (i = 0; i < Math.max(4, Math.round(W / 44)); i++) {
            ps.shells.push({
                x: ri(R, 4, W - 5), y: ri(R, w.yP + 3, H - 3),
                col: pick(R, [[246, 238, 226], [242, 198, 192], [228, 214, 242]])
            });
        }

        // Elementos playeros centrados inteligentemente alrededor de w.hero para lucir tanto en 16:9 como en vertical:
        // Caseta de madera de salvavidas a la izquierda, rack de tablas cerca del centro, palapa con foquitos y fogata a la derecha.
        var spreadB = Math.min(Math.round(W * 0.36), Math.round(64 * sc));
        var hutX = clamp(cx - spreadB, 14, W - 24);
        var rackX = clamp(cx - Math.round(spreadB * 0.28), 18, W - 26);
        var fireX = clamp(cx + Math.round(spreadB * 0.26), 20, W - 22);
        var palapaX = clamp(cx + spreadB, 24, W - 24);

        var propY = w.yP + Math.max(20, Math.round(23 * sc));
        ps.hut = { x: hutX, y: propY };
        ps.rack = {
            x: rackX, y: propY + Math.round(2 * sc),
            shake: 0, designShift: 0,
            heights: [15, 18, 16, 19, 14]
        };
        ps.fire = { x: fireX, y: propY + Math.round(5 * sc) };
        ps.palapa = {
            x: palapaX, y: propY + Math.round(1 * sc),
            postX: clamp(palapaX - Math.round(24 * sc), 8, W - 8)
        };

        // Serie de foquitos cálidos entre la palapa y su poste de madera flotante.
        ps.bulbs = [];
        var bA = Math.min(ps.palapa.postX, ps.palapa.x - 8);
        var bB = Math.max(ps.palapa.postX, ps.palapa.x - 8);
        if (bB - bA < 14) { bA = Math.max(6, ps.palapa.x - 24); bB = ps.palapa.x - 4; ps.palapa.postX = bA; }
        ps.bulbSpan = { a: bA, b: bB, y0: propY - Math.round(13 * sc), y1: propY - Math.round(14 * sc), sag: Math.max(3, Math.round(3.5 * sc)) };
        for (x = bA + 2; x <= bB - 2; x += Math.max(4, Math.round(4.5 * sc))) {
            ps.bulbs.push({ x: x, y: sagAt(bA, bB, ps.bulbSpan.y0, ps.bulbSpan.y1, ps.bulbSpan.sag, x) + 1 });
        }

        // Dos amigos conversando / calentando junto al rack de tablas y la fogata (dibujados en life a 12 fps).
        ps.duo = [
            { x: Math.round((rackX + fireX) * 0.5) - 5, y: propY + Math.round(4 * sc), dir: 1,
              skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), suit: pick(R, WETSUITS), board: SURF_BOARDS[0].base, ph: R() * 6 },
            { x: Math.round((rackX + fireX) * 0.5) + 5, y: propY + Math.round(4 * sc), dir: -1,
              skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), suit: rgb(pick(R, TOPS)), board: null, ph: R() * 6 }
        ];

        // Palmeras costeras en las orillas (tronco en front/draw y hojas con brisa suave en ambient).
        ps.fgPalms.push(makeSurfPalm(R, side < 0 ? W - ri(R, 6, 16) : ri(R, 6, 16), H + 3, Math.round(H * 0.44), side < 0 ? -1 : 1));
        if (W > 200) {
            ps.fgPalms.push(makeSurfPalm(R, side < 0 ? ri(R, 6, 14) : W - ri(R, 6, 14), H + 3, Math.round(H * 0.30), side < 0 ? 1 : -1));
        }
        for (x = ri(R, 4, 18); x < W - 4; x += ri(R, 28, 64)) {
            ps.tufts.push({ x: x, n: ri(R, 4, 7), seed: ri(R, 1, 999) });
        }

        // Carriles para paseantes veraniegos: junto a la orilla húmeda y en primer plano.
        w.lanes = [w.yP + Math.round(5 * sc), w.yP + Math.round(10 * sc)];
        for (y = propY + Math.round(11 * sc); y < H - 3; y += Math.max(5, Math.round(6 * sc))) {
            w.lanes.push(y);
        }

        // Trenes iniciales de olas grandes surfeables.
        for (i = 0; i < 3; i++) {
            spawnSurfWave(w, R, 0.22 + i * 0.27, false);
        }

        // Surfistas en acción (4 surfistas repartidos en la bahía, varios cerca de w.hero).
        var nSurf = W < 160 ? 3 : 4;
        for (i = 0; i < nSurf; i++) {
            var sx0 = clamp(cx + (i - (nSurf - 1) * 0.5) * Math.min(42 * sc, W * 0.22), 16, W - 16);
            ps.surfers.push({
                x: sx0, homeX: sx0,
                v: 0.35 + (i % 3) * 0.16,
                dir: i % 2 === 0 ? 1 : -1,
                st: i === 0 ? "ride" : "paddle",   // "paddle" | "takeoff" | "ride" | "aerial" | "wipeout"
                stT: 0, ph: R() * 6.28,
                airZ: 0, wake: [],
                wave: i === 0 && ps.waves.length ? ps.waves[1] : null,
                skin: rgb(pick(R, SKINS)),
                hair: rgb(pick(R, HAIRS)),
                suit: WETSUITS[i % WETSUITS.length],
                board: SURF_BOARDS[i % SURF_BOARDS.length].base
            });
        }

        // Cangrejos de dos tamaños (grandes y chicos) en la arena húmeda.
        for (i = 0; i < 5; i++) {
            var crX = clamp(cx + ri(R, -Math.round(W * 0.42), Math.round(W * 0.42)), 10, W - 10);
            ps.crabs.push({
                x: crX, homeX: crX,
                y: w.yP + 2 + (i % 3) * Math.max(2, Math.round(2.2 * sc)),
                big: i % 2 === 0,
                dir: R() < 0.5 ? 1 : -1,
                run: R() < 0.5,
                tm: 0.8 + R() * 2.2,
                dist: R() * 6,
                hideT: 0
            });
        }

        // Pelícano grande y gaviota chica iniciales planeando al ras de las olas + velerito en el horizonte.
        ps.birds.push({ x: cx - 30, y: w.yW + Math.round((w.yP - w.yW) * 0.35), dir: 1, speed: 14, big: true, ph: R() * 6 });
        ps.birds.push({ x: cx + 24, y: w.yW + Math.round((w.yP - w.yW) * 0.52), dir: -1, speed: 19, big: false, ph: R() * 6 });
        ps.sails.push({ x: side < 0 ? Math.round(W * 0.66) : Math.round(W * 0.34), y: w.yW + Math.max(2, Math.round(3 * sc)), dir: side < 0 ? -1 : 1, col: [246, 244, 238] });

        createPlayaFill(w, R);

        genSky(w, R);
        initLife(w, R);
        return w;
    }

    // ---------- relleno de la playa: sombrillas, voleibol, perro con disco, nadadores y boyas ----------

    var BEACH_UMB = [[[232, 70, 70], [250, 244, 232]], [[54, 132, 216], [250, 244, 232]], [[248, 196, 52], [232, 92, 60]],
                     [[64, 182, 140], [250, 236, 200]], [[214, 92, 190], [252, 220, 96]], [[240, 128, 48], [60, 150, 210]]];
    var TOWELS = [[236, 92, 96], [72, 150, 222], [250, 206, 80], [110, 200, 150], [200, 120, 220], [246, 246, 240]];

    function createPlayaFill(w, R) {
        var ps = w.ps, W = w.W, H = w.H, sc = ps.sc, i, x;
        var sandH = H - w.yP;
        var f = ps.fill = { umbs: [], extras: [], buoys: [], swimmers: [], castle: null, volley: null, dogs: null };
        // Rangos ocupados por la caseta, el rack, la fogata y la palapa (en la franja de atrás).
        var busyB = [[ps.hut.x - 12, ps.hut.x + 14], [ps.rack.x - 6, ps.rack.x + 30], [ps.fire.x - 10, ps.fire.x + 10],
                     [Math.min(ps.bulbSpan.a, ps.palapa.x - 12) - 4, ps.palapa.x + 14]];
        var busyF = [], busyR = busyB;
        function free(x0, x1, list) {
            var L2 = list || busyB.concat(busyF);
            for (var k = 0; k < L2.length; k++) if (x1 > L2[k][0] && x0 < L2[k][1]) return false;
            return x0 > 4 && x1 < W - 4;
        }
        var yBack = w.yP + Math.round(sandH * 0.32), yFront = w.yP + Math.round(sandH * 0.74);

        // Cancha de voleibol de playa en la franja de enfrente, de un lado.
        var vhw = Math.max(16, Math.round(20 * sc));
        var vx = Math.round(W * (R() < 0.5 ? 0.22 : 0.78));
        if (W < 200) vx = Math.round(W * 0.5);
        f.volley = {
            x: vx, y: yFront, hw: vhw, netH: Math.max(9, Math.round(10 * sc)),
            players: [], ball: { from: 0, to: 2, prog: 0, dur: 1.1, z0: 10, rest: 0 }, score: 0
        };
        var vsl = [-0.75, -0.35, 0.35, 0.75];
        for (i = 0; i < 4; i++) {
            var vg = makeGoer(w, vx + Math.round(vsl[i] * vhw * 1.25), yFront + (i % 2 ? 3 : -2), false);
            vg.side = i < 2 ? -1 : 1; vg.p.dir = -vg.side; vg.homeX = vg.hx; vg.jump = 0;
            vg.p.top = i < 2 ? [236, 92, 84] : [64, 160, 228];
            f.volley.players.push(vg);
        }
        busyF.push([vx - vhw * 2 - 6, vx + vhw * 2 + 6]);

        // Sombrillas con toalla y camastro (los bañistas, vivos, van en life).
        var stepU = Math.max(30, Math.round(42 * sc));
        [[yBack, 0.75, busyB], [yFront, 0.7, busyF]].forEach(function (band, bi) {
            for (x = ri(R, 10, 24) + bi * Math.round(stepU / 2); x < W - 12; x += stepU + ri(R, -8, 14)) {
                if (!free(x - 14, x + 12, band[2]) || R() > band[1]) continue;
                var cols = pick(R, BEACH_UMB);
                var um = {
                    x: x, y: band[0] + ri(R, -2, 3), col: cols, towel: pick(R, TOWELS), bather: false,
                    chair: R() < 0.45, cooler: R() < 0.4 ? pick(R, [[66, 150, 222], [232, 72, 70], [250, 250, 246]]) : null,
                    ball: R() < 0.2
                };
                if (R() < 0.8) {
                    var bg = makeGoer(w, x - 7, um.y, false);
                    bg.ph = R() * 6.28; bg.suit = rgb(pick(R, TOPS)); bg.pose = R() < 0.6 ? "lie" : "sit";
                    bg.wy = um.y + 2;
                    um.g = bg;
                }
                f.umbs.push(um);
                band[2].push([x - 14, x + 12]);
            }
        });
        f.umbs.sort(function (a, b) { return a.y - b.y; });

        // Castillo de arena en la arena húmeda con un niño que le da forma.
        for (i = 0; i < 6; i++) {
            var cxs = ri(R, Math.round(W * 0.1), Math.round(W * 0.9));
            if (free(cxs - 12, cxs + 12)) {
                f.castle = { x: cxs, y: w.yP + Math.round(sandH * 0.16) };
                f.castle.kid = makeGoer(w, cxs - 9, f.castle.y + 1, true);
                f.castle.kid.wy = f.castle.y + 2;
                busyB.push([cxs - 14, cxs + 10]);
                break;
            }
        }

        // Perro grande que atrapa el disco y cachorro que lo sigue, con su dueño.
        var ox = clamp(Math.round(W * (vx < W / 2 ? 0.66 : 0.34)), 20, W - 20);
        var oy = w.yP + Math.round(sandH * 0.55);
        var owner = makeGoer(w, ox, oy, false);
        owner.p.dir = 1;
        f.dogs = {
            owner: owner, x0: ox, y: oy, st: "wait", tm: 1.5,
            disc: null,
            big: { big: true, x: ox + 8, y: oy, dir: -1, st: "sit", dist: 0, jump: 0, bark: 0, col: [214, 156, 84], ear: [120, 78, 44] },
            pup: { big: false, x: ox + 16, y: oy + 1, dir: -1, st: "sniff", dist: 0, jump: 0, bark: 0, col: [70, 60, 58], ear: [40, 34, 34] }
        };

        // Nadadores en la orilla, boyas de la zona de nado y cosas en la arena.
        var nSw = Math.max(2, Math.round(W / 150));
        for (i = 0; i < nSw; i++) {
            f.swimmers.push({
                x: ri(R, 10, W - 10), v: 0.9 + R() * 0.07, dir: R() < 0.5 ? 1 : -1, ph: R() * 6.28,
                skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), cap: R() < 0.4 ? pick(R, [[240, 80, 80], [250, 210, 60], [80, 170, 240]]) : null,
                dive: 0
            });
        }
        var bx0 = Math.round(W * 0.12), bx1 = Math.round(W * 0.88), by = w.yW + Math.round((w.yP - w.yW) * 0.62);
        for (x = bx0; x <= bx1; x += Math.max(20, Math.round(28 * sc))) {
            if (x > W * 0.3 && x < W * 0.7) continue;      // canal libre para los surfistas
            f.buoys.push({ x: x, y: by, ph: R() * 6.28, col: f.buoys.length % 2 ? [250, 206, 60] : [236, 70, 60] });
        }
        for (i = 0; i < Math.max(3, Math.round(W / 70)); i++) {
            var ex = ri(R, 8, W - 8), ey = ri(R, w.yP + 8, H - 4);
            if (!free(ex - 3, ex + 3)) continue;
            f.extras.push({ x: ex, y: ey, kind: pick(R, ["sandals", "bucket", "shell", "ball", "bucket"]), col: pick(R, TOWELS) });
        }
    }

    function drawPlayaFill(ctx, w, P, sand) {
        var f = w.ps.fill, i;
        var open = P.rain < 0.3;
        for (i = 0; i < f.extras.length; i++) {
            var e = f.extras[i], c = L(e.col, P);
            if (e.kind === "sandals") { rect(ctx, e.x, e.y, 2, 1, c); rect(ctx, e.x + 3, e.y + 1, 2, 1, c); }
            else if (e.kind === "bucket") { rect(ctx, e.x, e.y - 3, 3, 3, c); rect(ctx, e.x - 1, e.y - 3, 1, 1, c); rect(ctx, e.x + 3, e.y - 2, 2, 1, L([250, 206, 60], P)); }
            else if (e.kind === "ball") { rect(ctx, e.x, e.y - 3, 3, 3, L([250, 250, 246], P)); rect(ctx, e.x + 1, e.y - 3, 1, 3, c); }
            else { rect(ctx, e.x, e.y, 2, 1, L([246, 232, 222], P)); }
        }
        if (f.castle) drawCastle(ctx, f.castle, sand, P);
        // Red de voleibol.
        var vb = f.volley, pole = L([228, 228, 222], P), net = L([44, 46, 58], P);
        rect(ctx, vb.x, vb.y - vb.netH - 2, 1, vb.netH + 3, pole);
        rect(ctx, vb.x + 1, vb.y - vb.netH - 2, 1, vb.netH + 3, css(mul(lit([228, 228, 222], P), 0.75)));
        ctx.globalAlpha = 0.8;
        for (var r = 0; r < 3; r++) rect(ctx, vb.x - 1, vb.y - vb.netH - 1 + r * 2, 4, 1, net);
        ctx.globalAlpha = 1;
        rect(ctx, vb.x - 1, vb.y - vb.netH - 2, 4, 1, L([246, 246, 240], P));
        // Esquinas de la cancha marcadas con banderines clavados en la arena.
        [-1, 1].forEach(function (sd) {
            var fx = vb.x + sd * vb.hw * 2;
            rect(ctx, fx, vb.y - 5, 1, 6, L([228, 228, 222], P));
            rect(ctx, fx + (sd < 0 ? 1 : -2), vb.y - 5, 2, 2, L([60, 120, 200], P));
        });
        ctx.globalAlpha = 0.35;
        rect(ctx, vb.x - vb.hw * 2, vb.y + 1, vb.hw * 4, 1, L([150, 120, 84], P));
        ctx.globalAlpha = 1;
        // Sombrillas (cerradas con lluvia), toallas, camastros y hieleras.
        for (i = 0; i < f.umbs.length; i++) {
            var u = f.umbs[i];
            drawUmbrella(ctx, u, P, open, sand);
            if (u.cooler) {
                var cc = lit(u.cooler, P);
                rect(ctx, u.x + 4, u.y - 3, 5, 3, css(cc));
                rect(ctx, u.x + 4, u.y - 4, 5, 1, L([246, 246, 242], P));
                rect(ctx, u.x + 8, u.y - 3, 1, 3, css(mul(cc, 0.75)));
            }
            if (u.ball) { rect(ctx, u.x - 15, u.y - 2, 3, 3, L([250, 250, 246], P)); rect(ctx, u.x - 14, u.y - 2, 1, 3, L([232, 70, 70], P)); }
        }
    }

    function ambientPlayaFill(ctx, w, P, t) {
        var f = w.ps.fill, i;
        for (i = 0; i < f.buoys.length; i++) {
            var b = f.buoys[i], bob = Math.round(Math.sin(t * 1.4 + b.ph) * 1);
            rect(ctx, b.x - 1, b.y - 2 + bob, 3, 2, L(b.col, P));
            rect(ctx, b.x, b.y - 3 + bob, 1, 1, L(b.col, P));
            ctx.globalAlpha = 0.5;
            rect(ctx, b.x - 2, b.y + bob, 5, 1, L([240, 248, 252], P));
            ctx.globalAlpha = 1;
            if (P.night > 0.5 && Math.floor(t * 0.8 + b.ph) % 3 === 0) glowDisc(ctx, b.x, b.y - 3 + bob, 2, "#ffe07a", 0.5);
        }
    }

    function stepPlayaFill(w, dt, hour, P) {
        var ps = w.ps, f = ps.fill, R = Math.random, i;
        var rainy = P.rain > 0.3 || P.storm;
        var beachAway = rainy || hour < 8 || hour >= 19.5;
        for (i = 0; i < f.umbs.length; i++) if (f.umbs[i].g) stepGoer(w, f.umbs[i].g, dt, beachAway, P);
        if (f.castle) stepGoer(w, f.castle.kid, dt, rainy || hour < 8.5 || hour >= 18.5, P);

        // Voleibol 2 contra 2: la pelota va de un lado a otro sobre la red.
        var vb = f.volley, vAway = rainy || hour < 8 || hour >= 19.8, allHome = true;
        for (i = 0; i < 4; i++) {
            var vg = vb.players[i];
            stepGoer(w, vg, dt, vAway, P);
            if (vg.st !== "home") allHome = false;
            if (vg.jump > 0) vg.jump = Math.max(0, vg.jump - dt * 2.5);
        }
        if (allHome) {
            var B = vb.ball;
            if (B.rest > 0) {
                B.rest -= dt;
                if (B.rest <= 0) { B.from = R() < 0.5 ? 0 : 3; B.to = B.from < 2 ? 2 + Math.floor(R() * 2) : Math.floor(R() * 2); B.prog = 0; B.dur = 1.3; }
            } else {
                B.prog += dt / B.dur;
                var tgt = vb.players[B.to];
                // El que recibe se acomoda debajo de la pelota.
                var want = clamp(tgt.homeX + Math.sin(B.prog * 3 + B.to) * 4, vb.x + (tgt.side < 0 ? -vb.hw * 2 : 4), vb.x + (tgt.side < 0 ? -4 : vb.hw * 2));
                tgt.hx += clamp(want - tgt.hx, -12 * dt, 12 * dt);
                tgt.p.dist += 6 * dt;
                if (B.prog >= 1) {
                    if (R() < 0.12) { B.rest = 1.8; B.drop = vb.players[B.to].hx; vb.score++; }
                    else {
                        var side = vb.players[B.to].side, mate = B.to ^ 1;
                        var spike = R() < 0.35;
                        vb.players[B.to].jump = spike ? 1 : 0.4;
                        B.from = B.to;
                        // Pase al compañero o remate al otro lado.
                        B.to = R() < 0.45 ? mate : (side < 0 ? 2 + Math.floor(R() * 2) : Math.floor(R() * 2));
                        B.dur = B.to === mate ? 0.9 : (spike ? 0.6 : 1.15);
                        B.prog = 0;
                    }
                }
            }
        }

        // Perro con disco: el dueño lanza, el perro grande corre y salta a atraparlo; el cachorro lo sigue.
        var D = f.dogs, own = D.owner, big = D.big, pup = D.pup;
        stepGoer(w, own, dt, rainy || hour < 7.5 || hour >= 19, P);
        if (big.jump > 0) big.jump = Math.max(0, big.jump - dt * 2);
        if (big.bark > 0) big.bark -= dt;
        if (pup.bark > 0) pup.bark -= dt;
        if (pup.jump > 0) pup.jump = Math.max(0, pup.jump - dt * 2.5);
        if (own.st === "home") {
            if (D.st === "wait") {
                big.st = "sit"; big.dir = -1;
                big.x += clamp(own.hx + 7 - big.x, -20 * dt, 20 * dt);
                D.tm -= dt;
                if (D.tm <= 0) {
                    var dirT = own.hx < w.W / 2 ? 1 : -1;
                    var dist = (28 + R() * 34) * ps.sc;
                    D.disc = { x0: own.hx + dirT * 3, x1: clamp(own.hx + dirT * dist, 8, w.W - 8), prog: 0, dur: 1.3 + R() * 0.4 };
                    D.st = "chase"; own.p.wave = 0.4; own.p.dir = dirT;
                }
            } else if (D.st === "chase") {
                D.disc.prog += dt / D.disc.dur;
                var dX = D.disc.x0 + (D.disc.x1 - D.disc.x0) * clamp(D.disc.prog, 0, 1);
                big.st = "walk"; big.dir = dX >= big.x ? 1 : -1;
                var mv = Math.min(Math.abs(dX - big.x), 36 * dt);
                big.x += big.dir * mv; big.dist += mv * 0.6;
                if (D.disc.prog >= 0.86 && Math.abs(dX - big.x) < 6 && big.jump <= 0) big.jump = 1;
                if (D.disc.prog >= 1) { D.st = "back"; D.disc = null; big.bark = 0.6; }
            } else if (D.st === "back") {
                var bx = own.hx + 7;
                big.st = "walk"; big.dir = bx >= big.x ? 1 : -1;
                var mvb = Math.min(Math.abs(bx - big.x), 22 * dt);
                big.x += big.dir * mvb; big.dist += mvb * 0.6;
                if (Math.abs(bx - big.x) < 1) { D.st = "wait"; D.tm = 2 + R() * 3; own.p.dir = 1; }
            }
        } else {
            // Si se van (lluvia, noche), los perros van detrás del dueño.
            big.st = "walk"; big.dir = own.p.dir;
            big.x += clamp(own.p.x - own.p.dir * 7 - big.x, -30 * dt, 30 * dt); big.dist += 10 * dt;
            D.st = "wait"; D.disc = null;
        }
        var wantPup = big.x - big.dir * 9;
        if (Math.abs(wantPup - pup.x) > 3) { pup.st = "walk"; pup.dir = wantPup > pup.x ? 1 : -1; var mvp = Math.min(Math.abs(wantPup - pup.x), 30 * dt); pup.x += pup.dir * mvp; pup.dist += mvp * 0.8; }
        else { pup.st = "sniff"; if (R() < dt * 0.3) pup.bark = 0.5; }
        big.y = own.st === "home" ? D.y : own.p.y;
        pup.y = big.y + 1;

        // Nadadores.
        var swimAway = rainy || hour < 8 || hour >= 19;
        for (i = 0; i < f.swimmers.length; i++) {
            var sw = f.swimmers[i];
            sw.ph += dt * 3;
            if (sw.dive > 0) sw.dive = Math.max(0, sw.dive - dt);
            sw.x += sw.dir * 2.2 * dt;
            if (sw.x < 8 || sw.x > w.W - 8) sw.dir = -sw.dir;
            sw.on = !swimAway;
        }
    }

    // Bañista en su toalla: acostado (levanta la cabeza, se voltea) o sentado (saluda, se pone bloqueador).
    function drawBather(ctx, u, g, P, t) {
        var x = u.x - 12, y = u.y, p = g.p;
        var sk = L(p.skin, P), hair = L(p.hair, P), suit = L(g.suit, P);
        if (g.pose === "lie") {
            var lift = Math.sin(t * 0.6 + g.ph) > 0.7 ? 1 : 0;
            rect(ctx, x + 1, y - 1 - lift, 2, 2, sk);
            rect(ctx, x + 1, y - 2 - lift, 2, 1, hair);
            rect(ctx, x + 3, y - 1, 3, 2, suit);
            rect(ctx, x + 6, y - 1, 3, 1, sk);
            var kick = Math.floor(t * 2 + g.ph) % 6 === 0 ? 1 : 0;
            rect(ctx, x + 8, y - 1 - kick, 1, 1, sk);
            if (lift) rect(ctx, x, y - 2, 1, 1, L([40, 40, 50], P));
        } else {
            var sx = x + 4, wave = Math.sin(t * 0.8 + g.ph) > 0.85;
            rect(ctx, sx - 1, y - 3, 5, 2, sk);
            rect(ctx, sx - 1, y - 6, 3, 3, suit);
            rect(ctx, sx - 1, y - 8, 3, 2, sk);
            rect(ctx, sx - 1, y - 9, 3, 1, hair);
            rect(ctx, sx, y - 7, 2, 1, L([30, 30, 40], P));
            if (wave) rect(ctx, sx + 2, y - 10 + (Math.floor(t * 6) % 2), 1, 3, sk);
            else rect(ctx, sx + 2, y - 5, 1, 2, sk);
        }
    }

    function lifePlayaFill(ctx, w, P, t, under) {
        var ps = w.ps, f = ps.fill, i, sc = ps.sc;
        if (under) {
            // Nadadores en la orilla (antes de la espuma, en el agua).
            for (i = 0; i < f.swimmers.length; i++) {
                var sw = f.swimmers[i];
                if (!sw.on) continue;
                var sy = Math.round(surfY(w, sw.v) + Math.sin(sw.ph * 0.7) * 1), sx = Math.round(sw.x);
                ctx.globalAlpha = 0.6;
                rect(ctx, sx - 2, sy + 1, 5, 1, L([240, 248, 252], P));
                ctx.globalAlpha = 1;
                rect(ctx, sx, sy - 1, 2, 2, L(sw.skin, P));
                rect(ctx, sx, sy - 2, 2, 1, sw.cap ? L(sw.cap, P) : L(sw.hair, P));
                var st = Math.floor(sw.ph * 0.8) % 3;
                if (st === 0) rect(ctx, sx + (sw.dir > 0 ? 2 : -1), sy - 2, 1, 2, L(sw.skin, P));
                else if (st === 1) rect(ctx, sx + (sw.dir > 0 ? 3 : -2), sy, 1, 1, L([240, 248, 252], P));
            }
            return;
        }
        // Salvavidas en la caseta, mirando con binoculares.
        var hut = ps.hut, h = hut.y - Math.max(9, Math.round(10 * sc)) - Math.max(8, Math.round(9 * sc)) + 1;
        if (P.hour >= 9 && P.hour < 18.5) {
            var look = Math.round(Math.sin(t * 0.4) * 2);
            rect(ctx, hut.x - 2 + look, h + 1, 3, 2, L([224, 172, 130], P));
            rect(ctx, hut.x - 2 + look, h, 3, 1, L([60, 40, 30], P));
            rect(ctx, hut.x - 3 + look, h + 3, 5, 2, L([224, 64, 60], P));
            if (Math.sin(t * 0.25) > 0) rect(ctx, hut.x - 2 + look, h + 1, 3, 1, L([30, 30, 36], P));
        }
        // Castillo con niño (sentado dándole forma).
        if (f.castle) {
            var kg = f.castle.kid;
            if (kg.st === "home") drawSeated(ctx, kg.hx, kg.hy, kg.p, P, { arms: Math.floor(t * 3) % 2 ? "clap" : null, armAlt: Math.floor(t * 6) % 2 === 0, lean: 1 });
            else if (goerWalking(kg)) drawPerson(ctx, kg.p, P);
        }
        // Bañistas en sus toallas.
        for (i = 0; i < f.umbs.length; i++) {
            var u = f.umbs[i];
            if (!u.g) continue;
            if (u.g.st === "home") drawBather(ctx, u, u.g, P, t);
            else if (goerWalking(u.g)) drawPerson(ctx, u.g.p, P);
        }
        // Voleibol.
        var vb = f.volley, allHome = true;
        for (i = 0; i < 4; i++) if (vb.players[i].st !== "home") allHome = false;
        for (i = 0; i < 4; i++) {
            var vg = vb.players[i], vp = vg.p;
            if (vg.st === "home") {
                vp.x = vg.hx; vp.y = vg.hy - Math.round(Math.sin(clamp(vg.jump, 0, 1) * Math.PI) * 4);
                vp.dir = -vg.side;
                vp.wave = vg.jump > 0.2 ? 0.4 : 0;
                drawPerson(ctx, vp, P);
                vp.y = vg.hy;
            } else if (goerWalking(vg)) drawPerson(ctx, vp, P);
        }
        if (allHome) {
            var B = vb.ball, bx, bz, by = vb.y;
            if (B.rest > 0) {
                var ru = clamp(1 - B.rest / 1.8, 0, 1);
                bx = B.drop + ru * 6; bz = Math.abs(Math.cos(ru * 7)) * (1 - ru) * 6;
            } else {
                var a = vb.players[B.from], b = vb.players[B.to];
                bx = a.hx + (b.hx - a.hx) * B.prog;
                bz = 13 + Math.sin(B.prog * Math.PI) * (B.dur < 0.7 ? 6 : 16) - B.prog * 2;
            }
            ctx.globalAlpha = 0.25;
            rect(ctx, Math.round(bx) - 1, by + 1, 3, 1, "#3a2e20");
            ctx.globalAlpha = 1;
            rect(ctx, Math.round(bx) - 1, Math.round(by - bz) - 1, 3, 3, L([250, 248, 236], P));
            rect(ctx, Math.round(bx), Math.round(by - bz) - 1, 1, 3, L([250, 196, 52], P));
        }
        // Dueño y perros.
        var D = f.dogs;
        if (D.owner.st === "home") { D.owner.p.dist = 3; drawPerson(ctx, D.owner.p, P); }
        else if (goerWalking(D.owner)) drawPerson(ctx, D.owner.p, P);
        if (D.owner.st !== "away") {
            drawCourtDog(ctx, D.pup, P, t);
            drawCourtDog(ctx, D.big, P, t);
            if (D.big.st === "back" || D.st === "back") rect(ctx, Math.round(D.big.x) + D.big.dir * 4, Math.round(D.big.y) - 5, 2, 1, "#ff5a8a");
        }
        if (D.disc) {
            var dp = clamp(D.disc.prog, 0, 1), dx = D.disc.x0 + (D.disc.x1 - D.disc.x0) * dp;
            var dz = 10 + Math.sin(dp * Math.PI) * 10 - dp * 6;
            ctx.globalAlpha = 0.25;
            rect(ctx, Math.round(dx) - 1, D.y + 1, 3, 1, "#3a2e20");
            ctx.globalAlpha = 1;
            rect(ctx, Math.round(dx) - 1, Math.round(D.y - dz), 3, 1, "#ff5a8a");
        }
    }

    function pokePlayaFill(w, x, y) {
        var f = w.ps.fill, i;
        var D = f.dogs;
        if (D.owner.st === "home" && Math.abs(x - D.big.x) <= 10 && Math.abs(y - D.y + 4) <= 9) {
            D.big.bark = 1.5; D.pup.bark = 1.5; D.pup.jump = 1;
            if (D.st === "wait") D.tm = 0;
            return "dog";
        }
        var vb = f.volley;
        if (Math.abs(x - vb.x) <= vb.hw * 2 && y >= vb.y - 24 && y <= vb.y + 6) {
            vb.ball.rest = 0; vb.players[vb.ball.to].jump = 1; vb.ball.dur = 0.55;
            return "volley";
        }
        for (i = 0; i < f.umbs.length; i++) {
            var u = f.umbs[i];
            if (u.g && u.g.st === "home" && x >= u.x - 14 && x <= u.x + 2 && Math.abs(y - u.y) <= 6) {
                u.g.pose = u.g.pose === "lie" ? "sit" : "lie";
                return "bather";
            }
        }
        for (i = 0; i < f.swimmers.length; i++) {
            var sw = f.swimmers[i];
            if (sw.on && Math.abs(x - sw.x) <= 6 && Math.abs(y - surfY(w, sw.v)) <= 6) {
                sw.dir = -sw.dir; sw.dive = 1;
                spawnSprayBurst(w.ps, sw.x, surfY(w, sw.v) - 1, 6);
                return "swimmer";
            }
        }
        return null;
    }

    function spawnSurfWave(w, R, vStart, specialBig) {
        var ps = w.ps, W = w.W;
        var spanW = Math.min(W - 12, Math.max(68, Math.round((specialBig ? 0.68 : (0.44 + R() * 0.18)) * W)));
        var minX = ps.cape.side < 0 ? Math.min(Math.round(W * 0.25), ps.cape.w) : 8;
        var maxX = ps.cape.side > 0 ? Math.max(Math.round(W * 0.75), W - ps.cape.w) : W - 8;
        var center = clamp(ps.cx + (R() - 0.5) * Math.min(W * 0.34, 90), minX + 20, maxX - 20);
        var curlDir = R() < 0.5 ? 1 : -1;
        ps.waves.push({
            cx: center,
            halfW: Math.round(spanW * 0.5),
            v: vStart !== undefined ? vStart : 0.18,
            speed: 0.105 + R() * 0.025,
            curlDir: curlDir,
            curlProg: vStart > 0.45 ? (vStart - 0.35) * 1.3 : 0,
            big: !!specialBig,
            seed: Math.floor(R() * 9999)
        });
    }

    function spawnDolphinPair(w, atX) {
        var ps = w.ps, R = Math.random;
        var d = R() < 0.5 ? 1 : -1;
        var minX = ps.cape.side < 0 ? ps.cape.w + 16 : 22;
        var maxX = ps.cape.side > 0 ? w.W - ps.cape.w - 16 : w.W - 22;
        if (maxX <= minX) { minX = 18; maxX = w.W - 18; }
        var baseX = atX !== undefined ? clamp(atX, minX, maxX) : clamp(ps.cx + (R() - 0.5) * 70, minX, maxX);
        var baseY = w.yW + Math.max(6, Math.round((w.yP - w.yW) * 0.22));
        ps.dolphins = {
            x: baseX, y: baseY, dir: d,
            t: 0, dur: 1.85
        };
    }

    function drawPlayaSurf(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, yP = w.yP, ps = w.ps, sc = ps.sc, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        var N = nk(P);

        // 1. Mar abierto con gradiente en bandas pixeladas del azul profundo al turquesa costero.
        var deep = mix(P.waterDeep, [22, 62, 108], 0.35 * P.amb);
        var midSea = mix(P.water, [36, 138, 166], 0.45 * P.amb * (1 - P.rain * 0.5));
        var shoreSea = mix(P.water, [74, 198, 196], 0.52 * P.amb * (1 - P.rain * 0.5));
        for (y = yW; y < yP + 2; y += 2) {
            var uSea = (y - yW) / Math.max(1, yP - yW);
            var cSea = uSea < 0.55 ? mix(deep, midSea, uSea / 0.55) : mix(midSea, shoreSea, (uSea - 0.55) / 0.45);
            rect(ctx, 0, y, W, 2, css(cSea));
        }
        rect(ctx, 0, yW, W, 1, css(mix(P.hor, deep, 0.5)));

        ctx.globalAlpha = 0.30;
        var wl = css(mix(midSea, [255, 255, 255], 0.28)), wd = css(mul(deep, 0.82));
        for (i = 0; i < w.waterLines.length; i++) {
            var l = w.waterLines[i];
            rect(ctx, l.x, l.y, l.len, 1, l.light ? wl : wd);
        }
        ctx.globalAlpha = 1;

        // 2. Islas volcánicas en el horizonte.
        var islC = F([78, 106, 104], P, 0.58);
        for (i = 0; i < ps.islands.length; i++) {
            var is = ps.islands[i];
            for (x = -is.w; x <= is.w; x++) {
                var ih = Math.round(is.h * Math.sqrt(Math.max(0, 1 - (x / is.w) * (x / is.w))));
                if (ih > 0) rect(ctx, is.x + x, yW - ih, 1, ih, islC);
            }
        }

        // 3. Cabo rocoso con estratos, vegetación, troncos de palmeras y faro costero.
        var rock = mix(lit([136, 114, 98], P), P.haze, 0.22);
        var rockC = css(rock), rockD = css(mul(rock, 0.78)), rockF = css(mul(rock, 0.66));
        var bluffG = css(mix(lit([88, 138, 78], P), P.haze, 0.22));
        for (x = 0; x < ps.cape.w; x++) {
            var sx = psCapeX(w, x), top = ps.cape.top[x], face = (x / ps.cape.w) > 0.76;
            rect(ctx, sx, top, 1, yW + 3 - top, face ? rockF : rockC);
            for (y = top + 4; y < yW; y += 5) {
                if (hash2(x, y) < 0.65) rect(ctx, sx, y, 1, 1, rockD);
            }
            if (yW - top > 3) rect(ctx, sx, top, 1, face ? 1 : 2, bluffG);
        }
        // Espuma blanca en la base del acantilado.
        ctx.globalAlpha = 0.65;
        for (x = 0; x < ps.cape.w; x += 3) {
            rect(ctx, psCapeX(w, x), yW + 2, 2, 1, L([242, 248, 252], P));
        }
        ctx.globalAlpha = 1;

        // Troncos de las palmeras del cabo (las frondas se mecen en ambient).
        for (i = 0; i < ps.capePalms.length; i++) {
            drawSurfPalmTrunk(ctx, ps.capePalms[i], P, true);
        }
        drawSurfLighthouse(ctx, ps.lh, P, N);

        // 4. Playa de arena dorada con orilla húmeda.
        var wetSand = lit([182, 154, 116], P);
        var drySand = mix(lit([234, 208, 158], P), wetSand, P.rain * 0.50);
        rect(ctx, 0, yP, W, H - yP, css(drySand));
        rect(ctx, 0, yP, W, Math.max(4, Math.round(5 * sc)), css(wetSand));
        rect(ctx, 0, yP + Math.max(4, Math.round(5 * sc)), W, 2, css(mix(wetSand, drySand, 0.5)));

        var sandL = css(mix(drySand, [255, 255, 255], 0.24)), sandD = css(mul(drySand, 0.86));
        for (i = 0; i < ps.sandDots.length; i++) {
            var sd = ps.sandDots[i];
            rect(ctx, sd.x, sd.y, 1, 1, sd.light ? sandL : sandD);
        }
        for (i = 0; i < ps.shells.length; i++) {
            var sh = ps.shells[i];
            rect(ctx, sh.x, sh.y, 2, 1, L(sh.col, P));
        }

        // 5. Caseta de madera de salvavidas, palapa con cable de foquitos y base de fogata.
        drawLifeguardHut(ctx, ps.hut, P, N, sc);
        drawPalapaShack(ctx, ps, P, N, sc);
        drawSurfFirePit(ctx, ps.fire, P);
        drawPlayaFill(ctx, w, P, drySand);
    }

    function drawSurfLighthouse(ctx, lh, P, N) {
        var x = lh.x, y = lh.y, h = lh.h;
        var white = mix(lit([242, 240, 234], P), P.haze, 0.16);
        var coral = mix(lit([214, 74, 66], P), P.haze, 0.16);
        var dark = F([48, 52, 66], P, 0.16);
        for (var r = 0; r < h; r++) {
            var wd = r < h * 0.4 ? 5 : (r < h * 0.78 ? 4 : 3);
            var x0 = x - Math.floor(wd / 2);
            var col = Math.floor(r / 4) % 2 === 1 ? coral : white;
            rect(ctx, x0, y - 1 - r, wd, 1, css(col));
            rect(ctx, x0 + wd - 1, y - 1 - r, 1, 1, css(mul(col, 0.80)));
        }
        rect(ctx, x - 2, y - h - 1, 5, 1, dark);
        rect(ctx, x - 1, y - h - 4, 3, 3, N > 0.2 ? "#fff4be" : F([158, 198, 218], P, 0.2));
        rect(ctx, x - 2, y - h - 5, 5, 1, css(coral));
        rect(ctx, x, y - h - 6, 1, 1, dark);
    }

    function drawLifeguardHut(ctx, hut, P, N, sc) {
        var x = hut.x, y = hut.y;
        var wood = L([156, 118, 82], P), woodD = L([112, 82, 56], P);
        var cab = L([238, 240, 236], P), roof = L([214, 68, 62], P);
        var stiltH = Math.max(9, Math.round(10 * sc));
        var boxH = Math.max(8, Math.round(9 * sc));

        // Pilotes de madera, travesaños y rampa/escalera.
        rect(ctx, x - 6, y - stiltH, 1, stiltH, wood);
        rect(ctx, x + 6, y - stiltH, 1, stiltH, wood);
        pixLine(ctx, x - 5, y - 2, x + 5, y - stiltH + 2, woodD, 1);
        pixLine(ctx, x - 5, y - stiltH + 2, x + 5, y - 2, woodD, 1);
        for (var k = 0; k < 4; k++) {
            rect(ctx, x + 7 + k, y - stiltH + k * 2, 2, 1, woodD);
        }
        // Plataforma y caseta blanca con techo rojo y boya salvavidas.
        rect(ctx, x - 8, y - stiltH - 1, 17, 1, woodD);
        rect(ctx, x - 6, y - stiltH - boxH - 1, 13, boxH, cab);
        rect(ctx, x - 4, y - stiltH - boxH + 1, 9, Math.max(3, Math.round(4 * sc)), N > 0.3 ? "#ffd88e" : L([126, 174, 206], P));
        rect(ctx, x - 8, y - stiltH - boxH - 3, 17, 2, roof);
        rect(ctx, x - 5, y - stiltH - boxH - 4, 11, 1, roof);
        // Boya torpedo roja colgada al costado.
        rect(ctx, x - 5, y - stiltH - 5, 1, 4, L([228, 62, 56], P));
        // Mástil de bandera de oleaje (la bandera ondea en ambient).
        rect(ctx, x + 8, y - stiltH - boxH - 9, 1, 10, L([84, 88, 98], P));
    }

    function drawPalapaShack(ctx, ps, P, N, sc) {
        var pl = ps.palapa, x = pl.x, y = pl.y;
        var bamboo = L([168, 128, 78], P), bambooD = L([122, 90, 52], P);
        var thatch = L([204, 166, 94], P), thatchD = L([162, 126, 68], P);
        var hPost = Math.max(12, Math.round(13 * sc));

        // Postes de bambú y mostrador con cocos frescos.
        rect(ctx, x - 8, y - hPost, 1, hPost, bambooD);
        rect(ctx, x + 8, y - hPost, 1, hPost, bambooD);
        rect(ctx, x - 8, y - 5, 17, 5, bamboo);
        rect(ctx, x - 9, y - 6, 19, 1, bambooD);
        if (N > 0.22) {
            ctx.globalAlpha = 0.25 * N;
            rect(ctx, x - 7, y - hPost + 1, 15, hPost - 6, "#ffd688");
            ctx.globalAlpha = 1;
        }
        // Dos cocos con popote en la barra.
        rect(ctx, x - 3, y - 8, 2, 2, L([88, 138, 68], P));
        rect(ctx, x + 2, y - 8, 2, 2, L([88, 138, 68], P));
        // Techo cónico de palma tejida.
        for (var r = 0; r < 6; r++) {
            var hw = 11 - r * 2;
            rect(ctx, x - hw, y - hPost - r, hw * 2 + 1, 1, r % 2 === 0 ? thatch : thatchD);
        }
        // Flecos colgantes de palma.
        for (var fx = x - 11; fx <= x + 11; fx += 2) {
            rect(ctx, fx, y - hPost + 1, 1, 1, thatchD);
        }

        // Poste auxiliar y cable de la serie de foquitos cálidos.
        var bs = ps.bulbSpan;
        rect(ctx, pl.postX, bs.y0 - 1, 1, y - bs.y0 + 1, bambooD);
        drawCable(ctx, bs.a, bs.b, bs.y0, bs.y1, bs.sag, L([62, 58, 54], P));
    }

    function drawSurfFirePit(ctx, fire, P) {
        var x = fire.x, y = fire.y;
        var stone = L([118, 114, 122], P), log = L([104, 70, 46], P), logD = L([74, 48, 34], P);
        for (var k = -5; k <= 5; k += 2) {
            rect(ctx, x + k, y + (Math.abs(k) > 3 ? -1 : 0), 2, 1, stone);
        }
        pixLine(ctx, x - 3, y - 1, x + 3, y - 2, log, 1);
        pixLine(ctx, x - 3, y - 2, x + 3, y - 1, logD, 1);
    }

    function drawSurfPalmTrunk(ctx, p, P, hazy) {
        var trunk = hazy ? mix(lit([132, 98, 70], P), P.haze, 0.2) : lit([142, 106, 74], P);
        var tC = css(trunk), tD = css(mul(trunk, 0.74)), tL = css(mix(trunk, [255, 240, 210], 0.2));
        for (var r = 0; r <= p.h; r++) {
            var u = r / Math.max(1, p.h);
            var py = p.baseY - r;
            var px = Math.round(p.x + p.lean * p.bend * u * u);
            var wd = p.h > 25 ? (u < 0.4 ? 3 : 2) : 2;
            rect(ctx, px, py, wd, 1, r % 4 === 0 ? tD : tC);
            if (wd > 2 && r % 4 !== 0) rect(ctx, px, py, 1, 1, tL);
        }
    }

    function drawSurfPalmCrown(ctx, p, P, t, hazy) {
        var leaf = hazy ? mix(lit([62, 128, 74], P), P.haze, 0.2) : lit([62, 138, 74], P);
        var lC = css(leaf), lD = css(mul(leaf, 0.70)), lL = css(mix(leaf, [206, 238, 152], 0.28));
        var cx = Math.round(p.x + p.lean * p.bend), cy = p.baseY - p.h;
        var breeze = Math.sin(t * 1.6 + p.seed) * 0.08;

        for (var pass = 0; pass < 2; pass++) {
            for (var k = 0; k < p.fronds.length; k++) {
                if ((k % 2) !== pass) continue;
                var f = p.fronds[k], ang = f.a + breeze * (1 + (k % 3) * 0.25);
                var col = pass ? lC : lD;
                for (var s = 0; s <= f.len; s++) {
                    var v = s / Math.max(1, f.len);
                    var fx = Math.round(cx + Math.cos(ang) * s);
                    var fy = Math.round(cy + Math.sin(ang) * s * 0.78 + f.droop * v * v * f.len * 0.85);
                    rect(ctx, fx, fy, 2, 1, col);
                    if (pass && s < f.len * 0.6) rect(ctx, fx, fy, 1, 1, lL);
                    if (s > 2 && s % 2 === 0) {
                        var drop = Math.max(1, Math.round(2.5 * Math.sin(v * Math.PI)));
                        rect(ctx, fx, fy + 1, 1, drop, s % 4 === 0 ? lD : col);
                    }
                }
            }
        }
    }

    function ambientPlayaSurf(ctx, w, P, t) {
        var ps = w.ps, sc = ps.sc, N = nk(P), i;
        ambientPlayaFill(ctx, w, P, t);

        // 1. Frondas de palmeras del cabo y de la playa meciéndose suavemente con la brisa marina.
        for (i = 0; i < ps.capePalms.length; i++) {
            drawSurfPalmCrown(ctx, ps.capePalms[i], P, t, true);
        }
        for (i = 0; i < ps.fgPalms.length; i++) {
            drawSurfPalmCrown(ctx, ps.fgPalms[i], P, t, false);
        }

        // Bandera de condiciones de surf en la caseta del salvavidas.
        var hut = ps.hut, stiltH = Math.max(9, Math.round(10 * sc)), boxH = Math.max(8, Math.round(9 * sc));
        var flagCol = P.rain > 0.45 ? [220, 62, 58] : [64, 194, 152];
        var flWave = Math.round(Math.sin(t * 3.4));
        rect(ctx, hut.x + 9, hut.y - stiltH - boxH - 9, 4, 2, L(flagCol, P));
        rect(ctx, hut.x + 12, hut.y - stiltH - boxH - 9 + (flWave > 0 ? 1 : 0), 2, 2, L(flagCol, P));

        // 2. Haz giratorio del faro costero y su reflejo sobre el mar de noche.
        if (N > 0.15 || ps.lh.boost > 0) {
            var lh = ps.lh;
            var ang = t * (lh.boost > 0 ? 2.4 : 0.75);
            var cs = Math.cos(ang), dir = cs >= 0 ? 1 : -1;
            var len = Math.round(Math.min(w.W * 0.46, 130 * sc) * Math.abs(cs));
            var kBeam = clamp(N + (lh.boost > 0 ? 0.5 : 0), 0, 1) * (1 - P.rain * 0.35);
            ctx.fillStyle = "#fff4c6";
            for (var dx = 2; dx < len; dx += 2) {
                var hh = 1 + Math.floor(dx * 0.065);
                ctx.globalAlpha = 0.20 * kBeam * (1 - dx / len);
                ctx.fillRect(lh.x + dir * dx, lh.lampY - hh, 2, hh * 2 + 1);
            }
            ctx.globalAlpha = 1;
            var face = OPT.noFlash ? 0.35 : Math.pow(Math.max(0, Math.sin(ang)), 5);
            glowDisc(ctx, lh.x, lh.lampY, Math.round((4 + face * 4) * sc), "#fff6cc", clamp((0.35 + face * 0.45) * kBeam, 0, 0.85));

            // Reflejo cálido del faro en el agua cercana al cabo.
            ctx.globalAlpha = 0.22 * kBeam;
            for (var ry = w.yW + 3; ry < w.yW + Math.round(18 * sc); ry += 3) {
                var rw = 3 + Math.floor(hash2(ry, Math.floor(t * 4)) * 4);
                rect(ctx, lh.x - Math.floor(rw / 2), ry, rw, 1, "#ffe9a8");
            }
            ctx.globalAlpha = 1;
        }

        // 3. Serie de foquitos cálidos de la palapa (se encienden al atardecer y de noche + reflejo).
        var litBulbs = N > 0.08 || ps.bulbWave > 0;
        for (i = 0; i < ps.bulbs.length; i++) {
            var b = ps.bulbs[i];
            if (!litBulbs) {
                rect(ctx, b.x, b.y, 1, 1, L([210, 204, 190], P));
            } else {
                var twk = OPT.noFlash ? 0.92 : (0.80 + 0.20 * Math.sin(t * 3.5 + i * 1.1));
                var bCol = (ps.bulbWave > 0 && (i + Math.floor(t * 8)) % 3 === 0) ? "#ff9ed2" : "#ffe294";
                glowDisc(ctx, b.x, b.y, 3, bCol, 0.34 * Math.max(N, 0.6) * twk);
                rect(ctx, b.x, b.y, 1, 2, "#fff8dc");
                // Reflejo suave de los foquitos en la orilla húmeda.
                ctx.globalAlpha = 0.14 * Math.max(N, 0.5) * twk;
                rect(ctx, b.x - 1, w.yP + 1 + (i % 3), 2, 1, "#ffd98a");
                ctx.globalAlpha = 1;
            }
        }

        // 4. Resplandor cálido de la fogata sobre la arena al atardecer/noche.
        var fireOn = (P.night > 0.16 && P.rain < 0.35) || ps.fireBoost > 0;
        if (fireOn) {
            var fk = clamp(Math.max(N, ps.fireBoost > 0 ? 0.85 : 0.35), 0, 1);
            ctx.globalAlpha = 0.14 * fk;
            ell(ctx, ps.fire.x, ps.fire.y + 1, Math.round(18 * sc), Math.round(5 * sc), "#ffa854");
            ctx.globalAlpha = 0.22 * fk;
            ell(ctx, ps.fire.x, ps.fire.y, Math.round(10 * sc), Math.round(3 * sc), "#ffd074");
            ctx.globalAlpha = 1;
        }
    }

    function stepPlayaSurf(w, dt, hour, P) {
        var ps = w.ps, R = Math.random, i, j;
        if (ps.lh.boost > 0) ps.lh.boost = Math.max(0, ps.lh.boost - dt);
        if (ps.fireBoost > 0) ps.fireBoost = Math.max(0, ps.fireBoost - dt);
        if (ps.bulbWave > 0) ps.bulbWave = Math.max(0, ps.bulbWave - dt);
        if (ps.rack.shake > 0) ps.rack.shake = Math.max(0, ps.rack.shake - dt * 2.2);

        // En la arena de la playa nadie anda en bici de reparto ni patineta.
        for (i = 0; i < w.people.length; i++) {
            var wp = w.people[i];
            if (!wp.psTamed) {
                wp.psTamed = true;
                if (wp.bike || wp.skate) { wp.bike = wp.skate = false; wp.speed = 7 + R() * 4; }
            }
        }

        stepPlayaFill(w, dt, hour, P);

        // 1. Trenes de olas grandes surfeables avanzando hacia la orilla.
        ps.waveT -= dt;
        if (ps.waveT <= 0) {
            ps.waveT = 2.6 + R() * 1.8;
            if (ps.waves.length < 4) spawnSurfWave(w, R, 0.16, false);
        }
        for (i = ps.waves.length - 1; i >= 0; i--) {
            var wv = ps.waves[i];
            wv.v += wv.speed * dt;
            if (wv.v > 0.34) wv.curlProg = clamp((wv.v - 0.34) / 0.52, 0, 1);
            if (wv.v > 1.08) ps.waves.splice(i, 1);
        }

        // 2. Surfistas en ciclo completo: remando, tomando la ola, deslizándose con estela, giros/aéreos y chapuzón.
        for (i = 0; i < ps.surfers.length; i++) {
            var sf = ps.surfers[i];
            sf.ph += dt * 5;
            sf.stT += dt;

            // Envejecer puntos de su estela blanca.
            for (j = sf.wake.length - 1; j >= 0; j--) {
                sf.wake[j].age += dt;
                if (sf.wake[j].age > 0.85) sf.wake.splice(j, 1);
            }

            if (sf.st === "paddle") {
                // Rema mar adentro buscando la zona de despegue (v ~ 0.34..0.44).
                var targetV = 0.36 + (i % 2) * 0.06;
                sf.v += clamp(targetV - sf.v, -0.11 * dt, 0.08 * dt);
                sf.x += clamp(sf.homeX - sf.x, -9 * dt, 9 * dt);
                sf.dir = sf.homeX >= sf.x ? 1 : -1;

                // ¿Pasa una ola surfeable por su posición?
                if (sf.stT > 1.0) {
                    for (j = 0; j < ps.waves.length; j++) {
                        var cand = ps.waves[j];
                        if (cand.v >= 0.28 && cand.v <= 0.56 &&
                            Math.abs(cand.v - sf.v) < 0.07 &&
                            Math.abs(sf.x - cand.cx) < cand.halfW * 0.78) {
                            sf.wave = cand;
                            sf.st = "takeoff";
                            sf.stT = 0;
                            sf.dir = cand.curlDir;
                            break;
                        }
                    }
                }
            } else if (sf.st === "takeoff") {
                if (!sf.wave || sf.wave.v > 0.96) { sf.st = "paddle"; sf.stT = 0; continue; }
                sf.v = sf.wave.v + 0.015;
                sf.x = clamp(sf.x + sf.dir * 12 * dt, 12, w.W - 12);
                if (sf.stT > 0.45) {
                    sf.st = "ride";
                    sf.stT = 0;
                }
            } else if (sf.st === "ride") {
                if (!sf.wave || sf.wave.v > 0.95) {
                    sf.st = "paddle"; sf.stT = 0; sf.wave = null;
                    continue;
                }
                sf.v = sf.wave.v + 0.02 + Math.sin(sf.ph * 0.9) * 0.012;
                sf.x = clamp(sf.x + sf.dir * (20 + (sf.wave.big ? 6 : 0)) * dt, 12, w.W - 12);
                var syNow = surfY(w, sf.v);
                if (R() < dt * 16) sf.wake.push({ x: sf.x - sf.dir * 3, y: syNow + 1, age: 0 });

                // Cerca del labio o al final de la pared: aéreo/giro o chapuzón ocasional.
                if (sf.wave.v > 0.78 || Math.abs(sf.x - sf.wave.cx) > sf.wave.halfW * 0.86) {
                    if (R() < 0.20) {
                        sf.st = "wipeout";
                        sf.stT = 0;
                        spawnSprayBurst(ps, sf.x, syNow, 7);
                    } else {
                        sf.st = "aerial";
                        sf.stT = 0;
                        spawnSprayBurst(ps, sf.x, syNow - 2, 9);
                    }
                }
            } else if (sf.st === "aerial") {
                var uAir = clamp(sf.stT / 0.72, 0, 1);
                sf.airZ = Math.sin(uAir * Math.PI) * (9 * ps.sc);
                sf.x = clamp(sf.x + sf.dir * 16 * dt, 10, w.W - 10);
                sf.v = Math.min(0.96, sf.v + 0.06 * dt);
                if (sf.stT >= 0.72) {
                    sf.airZ = 0;
                    sf.st = "paddle";
                    sf.stT = 0;
                    sf.wave = null;
                }
            } else if (sf.st === "wipeout") {
                sf.airZ = 0;
                if (sf.stT >= 0.95) {
                    sf.st = "paddle";
                    sf.stT = 0;
                    sf.wave = null;
                }
            }
        }

        // Partículas de spray blanco de giros/aéreos y chapuzones.
        for (i = ps.spray.length - 1; i >= 0; i--) {
            var sp = ps.spray[i];
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 36 * dt;
            sp.life -= dt;
            if (sp.life <= 0) ps.spray.splice(i, 1);
        }

        // Chispas de la fogata de noche o al avivarla con poke.
        var fireLit = (P.night > 0.16 && P.rain < 0.35) || ps.fireBoost > 0;
        if (fireLit && R() < dt * (ps.fireBoost > 0 ? 14 : 4) && ps.sparks.length < 18) {
            ps.sparks.push({
                x: ps.fire.x + (R() - 0.5) * 5,
                y: ps.fire.y - 4,
                vx: (R() - 0.5) * 6,
                vy: -(10 + R() * 12),
                life: 0.9 + R() * 0.6
            });
        }
        for (i = ps.sparks.length - 1; i >= 0; i--) {
            var fk2 = ps.sparks[i];
            fk2.x += fk2.vx * dt;
            fk2.y += fk2.vy * dt;
            fk2.life -= dt;
            if (fk2.life <= 0) ps.sparks.splice(i, 1);
        }

        // 3. Pareja de delfines (adulto grande + cría chica) saltando en arco a lo lejos.
        if (ps.dolphins) {
            ps.dolphins.t += dt;
            if (ps.dolphins.t >= ps.dolphins.dur + 0.35) ps.dolphins = null;
        } else {
            ps.dolphinT -= dt;
            if (ps.dolphinT <= 0) {
                ps.dolphinT = 16 + R() * 22;
                if (P.rain < 0.45) spawnDolphinPair(w);
            }
        }

        // 4. Cangrejos grandes y chicos caminando de lado en la arena húmeda.
        for (i = 0; i < ps.crabs.length; i++) {
            var cr = ps.crabs[i];
            if (cr.hideT > 0) { cr.hideT = Math.max(0, cr.hideT - dt); continue; }
            cr.tm -= dt;
            if (cr.tm <= 0) {
                cr.run = !cr.run;
                cr.tm = cr.run ? (0.9 + R() * 1.8) : (0.6 + R() * 1.6);
                if (cr.run) {
                    if (cr.x < cr.homeX - 24) cr.dir = 1;
                    else if (cr.x > cr.homeX + 24) cr.dir = -1;
                    else if (R() < 0.4) cr.dir = -cr.dir;
                }
            }
            for (j = 0; j < w.people.length; j++) {
                var qp = w.people[j];
                if (Math.abs(qp.x - cr.x) < 11 && Math.abs(qp.y - cr.y) < 7) {
                    cr.run = true;
                    cr.dir = qp.x < cr.x ? 1 : -1;
                    cr.tm = 1.2;
                    break;
                }
            }
            if (cr.run) {
                var cSpd = cr.big ? 10 : 14;
                cr.x = clamp(cr.x + cr.dir * cSpd * dt, 6, w.W - 6);
                cr.dist += cSpd * dt;
            }
        }

        // 5. Pelícanos grandes y gaviotas chicas planeando al ras de las olas + velero lejano.
        ps.birdT -= dt;
        if (ps.birdT <= 0) {
            ps.birdT = 6 + R() * 11;
            if (ps.birds.length < 4 && P.rain < 0.45) {
                var bd = R() < 0.5 ? 1 : -1, isPelican = R() < 0.48;
                ps.birds.push({
                    x: bd > 0 ? -14 : w.W + 14,
                    y: w.yW + Math.round((w.yP - w.yW) * (0.25 + R() * 0.50)),
                    dir: bd,
                    speed: (isPelican ? 13 : 19) + R() * 5,
                    big: isPelican,
                    ph: R() * 6.28
                });
            }
        }
        for (i = ps.birds.length - 1; i >= 0; i--) {
            var b = ps.birds[i];
            b.x += b.dir * b.speed * dt;
            b.ph += dt * (b.big ? 4 : 7);
            if (b.x < -20 || b.x > w.W + 20) ps.birds.splice(i, 1);
        }
        for (i = 0; i < ps.sails.length; i++) {
            var sl = ps.sails[i];
            sl.x += sl.dir * 2.2 * dt;
            var minS = ps.cape.side < 0 ? ps.cape.w + 14 : 12;
            var maxS = ps.cape.side > 0 ? w.W - ps.cape.w - 14 : w.W - 12;
            if (sl.x < minS) sl.dir = 1;
            if (sl.x > maxS) sl.dir = -1;
        }
    }

    function surfY(w, v) {
        return w.yW + v * (w.yP - w.yW);
    }

    function spawnSprayBurst(ps, x, y, n) {
        var R = Math.random;
        for (var i = 0; i < n; i++) {
            ps.spray.push({
                x: x + (R() - 0.5) * 4,
                y: y,
                vx: (R() - 0.5) * 22,
                vy: -(10 + R() * 16),
                life: 0.35 + R() * 0.25
            });
        }
    }

    // Dibuja un tren de ola surfeable: cara tramada en tres tonos (clara arriba, profunda abajo),
    // labio de espuma, tubo hueco junto al punto de rompiente, espuma blanca burbujeante del lado
    // que ya rompió, rocío en la cresta y bioluminiscencia de noche.
    function drawSurfWave(ctx, w, wv, P, t, bioAlpha) {
        var ps = w.ps, sc = ps.sc;
        var yBase = Math.round(surfY(w, wv.v));
        if (yBase <= w.yW + 2) return;
        var grow = Math.sin(clamp((wv.v - 0.14) / 0.88, 0, 1) * Math.PI);
        var wallH = Math.max(2, Math.round((wv.big ? 12 : 9) * sc * grow * (0.6 + 0.4 * clamp(wv.v * 1.6, 0, 1))));
        var breaking = wv.v > 0.84;
        var amb = P.amb;
        var faceL = css(mix(lit([92, 214, 210], P), [150, 246, 236], 0.30 * amb));
        var faceM = css(mix(lit([44, 168, 186], P), [70, 210, 214], 0.25 * amb));
        var faceD = css(mix(lit([24, 104, 146], P), [16, 64, 104], 0.35));
        var tubeC = css(mix(lit([14, 70, 108], P), [8, 34, 64], 0.5));
        var tubeIn = css(mix(lit([10, 50, 84], P), [6, 24, 48], 0.5));
        var foam = css(mix(lit([246, 250, 254], P), [255, 255, 255], 0.35));
        var foamS = css(mix(lit([196, 232, 240], P), [220, 244, 248], 0.3));
        var trough = css(mul(lit([20, 84, 120], P), 0.8));
        var tick = Math.floor(t * 6);

        var x0 = Math.max(0, Math.round(wv.cx - wv.halfW)), x1 = Math.min(w.W - 1, Math.round(wv.cx + wv.halfW));
        var curlX = Math.round(wv.cx - wv.curlDir * wv.halfW * 0.45 + wv.curlDir * wv.curlProg * wv.halfW * 1.1);
        var tubeW = Math.max(4, Math.round(7 * sc));

        for (var x = x0; x <= x1; x++) {
            var u = (x - wv.cx) / Math.max(1, wv.halfW);
            var env = Math.max(0, 1 - u * u);
            var hHere = Math.round(wallH * Math.pow(env, 0.6));
            if (hHere <= 0) {
                // Hombro casi plano: solo una línea de ondulación.
                if (env > 0) { ctx.globalAlpha = 0.5; rect(ctx, x, yBase - 1, 1, 1, faceL); ctx.globalAlpha = 1; }
                continue;
            }
            var brokenHere = breaking || (wv.curlDir > 0 ? x < curlX : x > curlX);
            var dTube = (x - curlX) * wv.curlDir;            // >0 hacia el lado aún sin romper
            var yTop = yBase - hHere;
            var noise = hash2(x * 7 + wv.seed, tick);

            // Seno delante de la ola.
            ctx.globalAlpha = 0.45;
            rect(ctx, x, yBase + 1, 1, 1, trough);
            ctx.globalAlpha = 1;

            if (!breaking) {
                // Cara en tres bandas con tramado en las fronteras.
                var b1 = Math.max(1, Math.round(hHere * 0.32)), b2 = Math.max(b1 + 1, Math.round(hHere * 0.68));
                rect(ctx, x, yTop, 1, b1, faceL);
                rect(ctx, x, yTop + b1, 1, Math.max(0, b2 - b1), faceM);
                rect(ctx, x, yTop + b2, 1, Math.max(0, hHere - b2 + 1), faceD);
                if (x % 2 === 0) { rect(ctx, x, yTop + b1, 1, 1, faceL); if (b2 < hHere) rect(ctx, x, yTop + b2, 1, 1, faceM); }
                // Vetas verticales de luz que bajan por la cara.
                if (hHere >= 4 && hash2(x + wv.seed, 3) < 0.12) {
                    ctx.globalAlpha = 0.5;
                    rect(ctx, x, yTop + 1, 1, Math.max(1, hHere - 3), faceL);
                    ctx.globalAlpha = 1;
                }
                // Tubo: cavidad oscura bajo el labio que se curva, justo delante de la rompiente.
                if (!brokenHere && dTube >= 0 && dTube < tubeW && hHere >= 4) {
                    var dep = 1 - dTube / tubeW;
                    var tubeH = Math.max(2, Math.round((hHere - 2) * (0.5 + 0.5 * dep)));
                    rect(ctx, x, yTop + 1, 1, tubeH, tubeC);
                    if (dep > 0.4 && tubeH > 3) rect(ctx, x, yTop + 2, 1, tubeH - 2, tubeIn);
                    // Labio que se cae hacia delante.
                    rect(ctx, x - wv.curlDir, yTop - 1, 1, 2, foam);
                }
            }

            if (brokenHere) {
                // Espuma blanca de la ola rota, burbujeante, con sombra azul clara abajo.
                var fh = breaking ? Math.max(2, Math.round(hHere * 0.75)) : Math.max(2, Math.round(hHere * 0.85));
                fh += noise < 0.3 ? 1 : 0;
                var fy = yBase - fh + (breaking ? 1 : 0);
                rect(ctx, x, fy, 1, fh, foam);
                if (fh > 2) rect(ctx, x, yBase - 1 + (breaking ? 1 : 0), 1, 1, foamS);
                if ((x + tick) % 3 === 0 && fh > 3) rect(ctx, x, fy + 1 + (x % 2), 1, 1, foamS);
                // Burbujas sueltas en la cresta.
                if (noise > 0.82) rect(ctx, x, fy - 1, 1, 1, foam);
                // Rocío que salta justo en la rompiente.
                if (!breaking && Math.abs(x - curlX) <= 2 && hash2(x, tick + 5) < 0.6) {
                    rect(ctx, x + wv.curlDir, fy - 2 - Math.floor(hash2(x, tick) * 3), 1, 1, foam);
                }
            } else {
                // Labio liso de la ola que aún no rompe: línea clara y brillo.
                rect(ctx, x, yTop - 1, 1, 1, foamS);
                if (dTube >= 0 && dTube < tubeW * 2.5) rect(ctx, x, yTop - 1, 1, 1, foam);
            }

            // Destellos turquesa de bioluminiscencia de noche.
            if (bioAlpha > 0.02 && ((x + Math.floor(t * 7) + wv.seed) % 3 === 0)) {
                ctx.globalAlpha = bioAlpha * (brokenHere ? 0.85 : 0.45);
                rect(ctx, x, brokenHere ? yBase - Math.max(1, Math.round(hHere * 0.6)) : yTop - 1, 1, 1, "#5efcff");
                if (brokenHere && (x % 2 === 0)) rect(ctx, x, yBase, 1, 1, "#8afff2");
                ctx.globalAlpha = 1;
            }
        }
    }

    // Encaje de espuma: líneas punteadas que la ola deja al romper y que avanzan hasta la orilla.
    function drawFoamLace(ctx, w, P, t, bioAlpha) {
        var foam = L([240, 248, 252], P);
        for (var k = 0; k < 3; k++) {
            var ph = (t * 0.06 + k / 3) % 1;
            var v = 0.86 + ph * 0.13, y = Math.round(surfY(w, v));
            ctx.globalAlpha = 0.55 * (1 - ph * 0.7);
            for (var x = 0; x < w.W; x += 2) {
                var n = hash2(x * 3 + k * 101, Math.floor(t * 0.5 + k));
                if (n < 0.45) continue;
                var dy = Math.round(Math.sin(x * 0.05 + k * 2 + t * 0.3) * 1.5);
                rect(ctx, x, y + dy, n > 0.8 ? 2 : 1, 1, bioAlpha > 0.2 && n > 0.9 ? "#7afcff" : foam);
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawSurfer(ctx, w, sf, P, t, bioAlpha) {
        var x = Math.round(sf.x), yWater = Math.round(surfY(w, sf.v)), z = Math.round(sf.airZ);
        var d = sf.dir;
        var skin = L(sf.skin, P), hair = L(sf.hair, P), suit = L(sf.suit, P), board = L(sf.board, P);
        var foam = L([246, 250, 254], P);

        // Estela blanca en diagonal sobre la pared de la ola (con brillo bioluminiscente de noche).
        for (var i = 0; i < sf.wake.length; i++) {
            var wk = sf.wake[i];
            ctx.globalAlpha = clamp(1 - wk.age / 0.85, 0, 0.85);
            rect(ctx, wk.x - 1, wk.y, 3, 1, bioAlpha > 0.1 ? "#8afff6" : foam);
        }
        ctx.globalAlpha = 1;

        if (sf.st === "wipeout") {
            // Chapuzón divertido: corona de espuma y punta de la tabla asomando.
            var spH = Math.round(Math.sin(clamp(sf.stT / 0.95, 0, 1) * Math.PI) * 4);
            rect(ctx, x - 3, yWater - 1, 7, 2, foam);
            rect(ctx, x - 2, yWater - 1 - spH, 1, spH + 1, foam);
            rect(ctx, x + 2, yWater - 1 - spH, 1, spH + 1, foam);
            rect(ctx, x, yWater - 3, 2, 3, board);
            return;
        }

        if (sf.st === "paddle") {
            // Acostado sobre la tabla remando con brazadas alternadas.
            var bob = Math.round(Math.sin(sf.ph * 0.7) * 0.6);
            var py = yWater + bob;
            rect(ctx, x - 4, py, 9, 2, board);
            rect(ctx, x - 2, py - 1, 4, 1, suit);
            rect(ctx, d > 0 ? x + 2 : x - 3, py - 2, 2, 2, skin);
            rect(ctx, d > 0 ? x + 2 : x - 3, py - 2, 1, 1, hair);
            var stroke = Math.floor(sf.ph * 1.4) % 2;
            rect(ctx, x + (stroke ? d * 2 : -d), py + 1, 1, 2, skin);
            rect(ctx, x - d * 5, py + 1, 2, 1, foam);
            return;
        }

        // De pie sobre la tabla ("takeoff", "ride" o salto "aerial").
        var wvLift = (sf.wave && sf.st !== "aerial") ? Math.round(3 * w.ps.sc) : 0;
        var sy = yWater - wvLift - z;
        if (z > 1) {
            ctx.globalAlpha = 0.25;
            rect(ctx, x - 3, yWater - wvLift, 7, 1, "#0d364c");
            ctx.globalAlpha = 1;
        }
        // Tabla inclinada con quilla/punta clara.
        var tilt = sf.st === "aerial" ? -1 : 0;
        rect(ctx, x - 4, sy, 9, 2, board);
        rect(ctx, d > 0 ? x + 4 : x - 5, sy + tilt, 2, 1, L([250, 248, 240], P));
        if (sf.st === "ride") {
            rect(ctx, x - d * 5, sy + 1, 3, 1, bioAlpha > 0.15 ? "#72fcff" : foam);
        }

        // Surfista flexionado en postura de equilibrio con brazos abiertos.
        var crouch = sf.st === "takeoff" ? 2 : 0;
        rect(ctx, x - 2, sy - 2 + crouch, 1, 2, skin);
        rect(ctx, x + 1, sy - 2 + crouch, 1, 2, skin);
        rect(ctx, x - 1, sy - 5 + crouch, 3, 3, suit);
        rect(ctx, x - 3, sy - 5 + crouch, 2, 1, skin);
        rect(ctx, x + 2, sy - 6 + crouch, 2, 1, skin);
        rect(ctx, x - 1, sy - 7 + crouch, 2, 2, skin);
        rect(ctx, x - 1, sy - 8 + crouch, 2, 1, hair);
    }

    // Delfín adulto grande (big=true) y cría chica (big=false) saltando en arco limpio.
    function drawDolphinArc(ctx, baseX, baseY, dir, u, big, P) {
        if (u < 0 || u > 1) return;
        var span = big ? 22 : 14;
        var height = big ? 11 : 7;
        var x = Math.round(baseX + dir * (u - 0.5) * span);
        var y = Math.round(baseY - Math.sin(u * Math.PI) * height);
        var body = F([76, 108, 142], P, 0.15), belly = F([208, 224, 238], P, 0.15);
        var foam = L([244, 250, 254], P);

        // Salpicón al salir y al entrar al mar.
        if (u < 0.16 || u > 0.84) {
            rect(ctx, x - 2, baseY - 1, 5, 1, foam);
            rect(ctx, x, baseY - 3, 1, 2, foam);
        }

        var pitch = u < 0.38 ? -1 : (u > 0.62 ? 1 : 0);
        if (big) {
            rect(ctx, x - 4, y, 8, 2, body);
            rect(ctx, x - 2, y + 2, 5, 1, belly);
            // Aleta dorsal curva y hocico/cola según inclinación del salto.
            rect(ctx, x - dir, y - 2, 2, 2, body);
            rect(ctx, x + dir * 4, y + pitch, 2, 1, body);
            rect(ctx, x - dir * 5, y - pitch, 2, 2, body);
        } else {
            rect(ctx, x - 2, y, 5, 2, body);
            rect(ctx, x - 1, y + 1, 3, 1, belly);
            rect(ctx, x, y - 1, 1, 1, body);
            rect(ctx, x + dir * 3, y + pitch, 1, 1, body);
            rect(ctx, x - dir * 3, y - pitch, 1, 2, body);
        }
    }

    // Cangrejo costero en dos tamaños (grande 7×4 y chico 4×3).
    function drawSizedCrab(ctx, cr, P) {
        if (cr.hideT > 0) {
            // Hoyito en la arena húmeda donde se escondió.
            rect(ctx, Math.round(cr.x) - 1, Math.round(cr.y), 3, 1, L([126, 102, 74], P));
            return;
        }
        var x = Math.round(cr.x), y = Math.round(cr.y);
        var shell = L(cr.big ? [218, 78, 58] : [236, 122, 64], P);
        var claw = L([242, 108, 76], P), eye = L([30, 24, 28], P);
        var legAlt = cr.run && (Math.floor(cr.dist) % 2 === 1) ? 1 : 0;

        if (cr.big) {
            rect(ctx, x - 2, y - 3, 5, 2, shell);
            rect(ctx, x - 1, y - 4, 1, 1, eye);
            rect(ctx, x + 1, y - 4, 1, 1, eye);
            rect(ctx, x - 4, y - 3, 1, 2, claw);
            rect(ctx, x + 4, y - 3, 1, 2, claw);
            rect(ctx, x - 3 + legAlt, y - 1, 1, 1, shell);
            rect(ctx, x - 1, y - 1, 1, 1, shell);
            rect(ctx, x + 1, y - 1, 1, 1, shell);
            rect(ctx, x + 3 - legAlt, y - 1, 1, 1, shell);
        } else {
            rect(ctx, x - 1, y - 2, 3, 1, shell);
            rect(ctx, x - 2, y - 2, 1, 1, claw);
            rect(ctx, x + 2, y - 2, 1, 1, claw);
            rect(ctx, x - 1 + legAlt, y - 1, 1, 1, shell);
            rect(ctx, x + 1 - legAlt, y - 1, 1, 1, shell);
        }
    }

    // Rack de tablas de surf clavadas en la arena (vibran y rotan diseños al tocarlas).
    function drawBoardRack(ctx, rack, P, t) {
        var n = rack.heights.length;
        var wob = rack.shake > 0 ? Math.round(Math.sin(t * 28) * 1) : 0;
        var wood = L([128, 92, 58], P);
        rect(ctx, rack.x - 2, rack.y - 5, n * 5 + 2, 1, wood);
        for (var i = 0; i < n; i++) {
            var bx = rack.x + i * 5 + (i % 2 === 0 ? wob : -wob);
            var bh = rack.heights[i];
            var dsg = SURF_BOARDS[(i + rack.designShift) % SURF_BOARDS.length];
            var cBase = L(dsg.base, P), cStr = L(dsg.stripe, P);
            // Punta redondeada arriba y cuerpo clavado en la arena.
            rect(ctx, bx + 1, rack.y - bh - 2, 1, 2, cBase);
            rect(ctx, bx, rack.y - bh, 3, bh, cBase);
            // Franja geométrica distinta según tabla.
            if ((i + rack.designShift) % 2 === 0) {
                rect(ctx, bx, rack.y - Math.round(bh * 0.62), 3, 2, cStr);
                rect(ctx, bx, rack.y - Math.round(bh * 0.36), 3, 1, cStr);
            } else {
                rect(ctx, bx + 1, rack.y - bh + 1, 1, bh - 2, cStr);
            }
        }
    }

    function lifePlayaSurf(ctx, w, P, t) {
        var ps = w.ps, N = nk(P), i;
        var bioAlpha = clamp((N - 0.25) * 1.15, 0, 0.85) * (1 - P.rain * 0.4);

        // 1. Veleritos lejanos cerca del horizonte.
        for (i = 0; i < ps.sails.length; i++) {
            var sl = ps.sails[i], sx = Math.round(sl.x), sy = sl.y;
            rect(ctx, sx - 2, sy + 3, 5, 1, F([58, 72, 98], P, 0.3));
            rect(ctx, sx, sy - 2, 1, 5, F(sl.col, P, 0.25));
            rect(ctx, sx + (sl.dir > 0 ? -2 : 1), sy - 1, 2, 3, F(sl.col, P, 0.2));
        }

        // 2. Pareja de delfines (adulto grande + cría chica) saltando en arco sincronizado.
        if (ps.dolphins) {
            var dp = ps.dolphins;
            drawDolphinArc(ctx, dp.x, dp.y, dp.dir, dp.t / dp.dur, true, P);
            drawDolphinArc(ctx, dp.x - dp.dir * 8, dp.y + 2, dp.dir, (dp.t - 0.22) / dp.dur, false, P);
        }

        // 3. Trenes de olas surfeables ordenados de mar adentro hacia la orilla.
        var wavesSorted = ps.waves.slice().sort(function (a, b) { return a.v - b.v; });
        for (i = 0; i < wavesSorted.length; i++) {
            drawSurfWave(ctx, w, wavesSorted[i], P, t, bioAlpha);
        }

        drawFoamLace(ctx, w, P, t, bioAlpha);
        lifePlayaFill(ctx, w, P, t, true);

        // Espuma rítmica subiendo y retirándose sobre la arena húmeda (con bioluminiscencia de noche).
        var swash = 0.5 - 0.5 * Math.cos(t * 1.1);
        var sheetC = css(mix(P.water, [96, 212, 212], 0.35 * P.amb));
        var foamC = L([246, 250, 254], P);
        for (var x = 0; x < w.W; x += 2) {
            var reach = Math.round(swash * (3 + 2 * Math.sin(x * 0.06 + 1.1)));
            if (reach <= 0) continue;
            ctx.globalAlpha = 0.58;
            rect(ctx, x, w.yP, 2, reach, sheetC);
            ctx.globalAlpha = 0.85;
            rect(ctx, x, w.yP + reach, 2, 1, (bioAlpha > 0.2 && (x + Math.floor(t * 6)) % 6 === 0) ? "#6cfcff" : foamC);
        }
        ctx.globalAlpha = 1;

        // 4. Surfistas ordenados de lejos a cerca + partículas de spray.
        var surfSorted = ps.surfers.slice().sort(function (a, b) { return a.v - b.v; });
        for (i = 0; i < surfSorted.length; i++) {
            drawSurfer(ctx, w, surfSorted[i], P, t, bioAlpha);
        }
        for (i = 0; i < ps.spray.length; i++) {
            var sp = ps.spray[i];
            rect(ctx, sp.x, sp.y, 1, 1, bioAlpha > 0.25 ? "#8efff8" : foamC);
        }

        // 5. Pelícanos grandes y gaviotas chicas planeando al ras de las olas.
        var pelBody = L([124, 108, 96], P), pelWing = L([86, 74, 68], P), pelBeak = L([238, 182, 58], P);
        var gullW = L([244, 246, 252], P), gullG = L([142, 148, 166], P);
        for (i = 0; i < ps.birds.length; i++) {
            var bd = ps.birds[i];
            var bx = Math.round(bd.x), by = Math.round(bd.y + Math.sin(bd.ph * 0.6) * 2);
            var flapUp = Math.sin(bd.ph) > 0.25;
            if (bd.big) {
                // Pelícano costero con pico largo y bolsa amarilla.
                rect(ctx, bx - 2, by, 5, 2, pelBody);
                rect(ctx, bx + bd.dir * 3, by, 3, 1, pelBeak);
                rect(ctx, bx + bd.dir * 3, by + 1, 2, 1, L([214, 148, 48], P));
                rect(ctx, bx - 1, flapUp ? by - 2 : by + 2, 4, 2, pelWing);
            } else {
                // Gaviota más chica planeando.
                rect(ctx, bx - 1, by, 3, 1, gullW);
                rect(ctx, bx - 2, flapUp ? by - 1 : by + 1, 2, 1, gullG);
                rect(ctx, bx + 1, flapUp ? by - 1 : by + 1, 2, 1, gullG);
            }
        }

        // 6. Cangrejos grandes y chicos en la arena húmeda.
        for (i = 0; i < ps.crabs.length; i++) {
            drawSizedCrab(ctx, ps.crabs[i], P);
        }

        // 7. Rack de tablas clavadas, fogata viva y dos surfistas conversando/calentando en la arena.
        drawBoardRack(ctx, ps.rack, P, t);

        var fireOn = (P.night > 0.16 && P.rain < 0.35) || ps.fireBoost > 0;
        if (fireOn) {
            var fx = ps.fire.x, fy = ps.fire.y - 2;
            var boostH = ps.fireBoost > 0 ? 3 : 0;
            for (var k = -2; k <= 2; k++) {
                var fh = 2 + boostH + Math.floor(hash2(k + 11, Math.floor(t * 10)) * (4 - Math.abs(k)));
                rect(ctx, fx + k, fy - fh, 1, fh, "#ff7e2e");
                rect(ctx, fx + k, fy - Math.max(1, fh - 2), 1, Math.max(1, fh - 2), "#ffd866");
            }
            for (i = 0; i < ps.sparks.length; i++) {
                var sk = ps.sparks[i];
                ctx.globalAlpha = clamp(sk.life, 0, 1);
                rect(ctx, sk.x, sk.y, 1, 1, "#ffd268");
            }
            ctx.globalAlpha = 1;
        }

        lifePlayaFill(ctx, w, P, t, false);

        // Dos personas calentando / conversando junto a las tablas y la fogata.
        for (i = 0; i < ps.duo.length; i++) {
            var du = ps.duo[i];
            var dx = du.x, dy = du.y;
            var stretch = Math.floor(t * 1.4 + i * 2) % 4;
            var skinC = L(du.skin, P), hairC = L(du.hair, P), suitC = L(du.suit, P);
            if (du.board) {
                rect(ctx, dx - 3, dy - 10, 2, 10, L(du.board, P));
            }
            ctx.globalAlpha = 0.24;
            rect(ctx, dx - 2, dy, 5, 1, "#3a2e20");
            ctx.globalAlpha = 1;
            rect(ctx, dx - 1, dy - 3, 1, 3, skinC);
            rect(ctx, dx + 1, dy - 3, 1, 3, skinC);
            rect(ctx, dx - 1, dy - 8, 3, 5, suitC);
            rect(ctx, dx - 1, dy - 10, 3, 2, skinC);
            rect(ctx, dx - 1, dy - 11, 3, 1, hairC);
            if (fireOn) {
                // Acercando las manos al calor de la fogata.
                rect(ctx, dx + du.dir * 2, dy - 7 + (Math.floor(t * 4 + i) % 2), 2, 1, skinC);
            } else if (stretch === 0) {
                // Estirando brazos arriba antes de entrar al mar.
                rect(ctx, dx - 2, dy - 11, 1, 4, skinC);
                rect(ctx, dx + 2, dy - 11, 1, 4, skinC);
            } else if (stretch === 2 && i === 0) {
                // Señalando las olas en el horizonte.
                rect(ctx, dx + 2, dy - 8, 2, 1, skinC);
            } else {
                rect(ctx, dx - 2, dy - 7, 1, 3, skinC);
                rect(ctx, dx + 2, dy - 7, 1, 3, skinC);
            }
        }
    }

    function frontPlayaSurf(ctx, w, P) {
        var H = w.H, ps = w.ps, i, k;
        for (i = 0; i < ps.fgPalms.length; i++) {
            drawSurfPalmTrunk(ctx, ps.fgPalms[i], P, false);
        }
        var grass = L([94, 134, 72], P), grassD = L([68, 100, 56], P);
        for (i = 0; i < ps.tufts.length; i++) {
            var tf = ps.tufts[i];
            for (k = 0; k < tf.n; k++) {
                var hh = 3 + Math.floor(hash2(tf.seed, k) * 5);
                rect(ctx, tf.x + k * 2, H - hh, 1, hh, k % 2 ? grass : grassD);
            }
        }
    }

    function pokePlayaSurf(w, x, y) {
        var ps = w.ps, R = Math.random, i;
        var took = pokePlayaFill(w, x, y);
        if (took) return took;

        // 1. Tocar el rack de tablas clavadas las hace vibrar y cambiar sus diseños.
        var rk = ps.rack;
        if (x >= rk.x - 4 && x <= rk.x + rk.heights.length * 5 + 4 && y >= rk.y - 22 && y <= rk.y + 3) {
            rk.shake = 1.5;
            rk.designShift = (rk.designShift + 1) % SURF_BOARDS.length;
            return "surfboards";
        }

        // 2. Tocar la fogata aviva las llamas y lanza chispas.
        if (Math.abs(x - ps.fire.x) <= 10 && Math.abs(y - ps.fire.y) <= 10) {
            ps.fireBoost = 5.0;
            for (i = 0; i < 10; i++) {
                ps.sparks.push({
                    x: ps.fire.x + (R() - 0.5) * 6,
                    y: ps.fire.y - 3,
                    vx: (R() - 0.5) * 14,
                    vy: -(14 + R() * 16),
                    life: 1.0 + R() * 0.6
                });
            }
            return "bonfire";
        }

        // 3. Tocar la palapa o los foquitos enciende una onda luminosa.
        if (x >= ps.bulbSpan.a - 4 && x <= ps.palapa.x + 12 && y >= ps.palapa.y - 22 && y <= ps.palapa.y + 4) {
            ps.bulbWave = 4.5;
            return "palapa";
        }

        // 4. Tocar el faro aviva su giro y destello.
        if (Math.abs(x - ps.lh.x) <= 8 && y >= ps.lh.lampY - 4 && y <= ps.lh.y + 2) {
            ps.lh.boost = 4.0;
            return "lighthouse";
        }

        // 5. Tocar cangrejos grandes o chicos los hace correr y esconderse en la arena.
        for (i = 0; i < ps.crabs.length; i++) {
            var cr = ps.crabs[i];
            if (cr.hideT <= 0 && Math.abs(x - cr.x) <= 8 && Math.abs(y - cr.y) <= 7) {
                cr.hideT = 2.6;
                return "crab";
            }
        }

        // 6. Tocar a un surfista le hace ejecutar un salto aéreo inmediato con spray de espuma.
        for (i = 0; i < ps.surfers.length; i++) {
            var sf = ps.surfers[i];
            var sy = surfY(w, sf.v);
            if (Math.abs(x - sf.x) <= 9 && Math.abs(y - sy) <= 11) {
                sf.st = "aerial";
                sf.stT = 0;
                spawnSprayBurst(ps, sf.x, sy - 2, 12);
                return "surfer_aerial";
            }
        }

        // 7. Tocar el mar: a lo lejos hace saltar a la pareja de delfines (adulto + cría) y genera una gran ola surfeable.
        if (y > w.yW && y < w.yP) {
            if (!ps.dolphins || y < w.yW + (w.yP - w.yW) * 0.45) {
                spawnDolphinPair(w, x);
            }
            if (ps.waves.length < 6) {
                spawnSurfWave(w, R, clamp((y - w.yW) / Math.max(1, w.yP - w.yW), 0.18, 0.55), true);
            }
            return "ocean_surf";
        }

        return null;
    }

    SCENES.playa_surf = {
        create: createPlayaSurf,
        draw: drawPlayaSurf,
        front: frontPlayaSurf,
        ambient: ambientPlayaSurf,
        step: stepPlayaSurf,
        life: lifePlayaSurf,
        poke: pokePlayaSurf
    };
})();
