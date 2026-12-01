// Paisajes Románticos: tres escenarios de Pixel City generados por código (motor pixel-city).
// Se carga en el WebView DESPUÉS de scene.js, así que usa sus globales (rng, ri, pick, rgb, css,
// mix, mul, lit, rect, disc, ell, makeRidge, newPerson, spawnPerson, newPigeon, occupancy, busy...).
//
//   canal    Canal al Atardecer: palacios venecianos sobre el agua, puente de piedra que la gente
//            cruza (algunas parejas se detienen arriba), góndolas con gondolero y enamorados,
//            reflejos que ondulan, faroles, palomas y glicinas.
//   cerezos  Paseo de Cerezos: lago con muelle y torii, pagoda y monte nevado al fondo, cerezos
//            que sueltan pétalos, farolillos de papel que se encienden de noche, cisnes y barcas.
//   mirador  Mirador bajo las Estrellas: colina con árbol de foquitos y columpio, pareja de picnic
//            con telescopio, pueblo con luces y tren en el valle, estrellas fugaces frecuentes.
//
// Probar: preview.html?pack=paisajes_romanticos&scene=canal&hour=19&sim=30
// Todo lo que queda global lleva el prefijo pr_ (CRITTERS.pr_*). Nada de esto cambia scene.js.
(function () {
    "use strict";

    // ---------- utilidades comunes ----------

    function C(c, P) { return css(lit(c, P)); }
    // Color de algo lejano: se funde con la bruma del horizonte.
    function F(c, P, k) { return css(mix(lit(c, P), P.haze, k)); }

    // Bandas de neblina que suben desde yBot (más densas abajo).
    function fogUp(ctx, w, P, yBot, h, a) {
        if (P.fog <= 0.02) return;
        ctx.fillStyle = css(P.fogc);
        for (var fy = 0; fy < h; fy += 2) {
            var u = 1 - fy / h;
            ctx.globalAlpha = a * P.fog * u * u;
            ctx.fillRect(0, yBot - fy - 2, w.W, 2);
        }
        ctx.globalAlpha = 1;
    }

    // Lienzo aparte para el reflejo (en el WebView existe; si no, el reflejo se pinta fijo).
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

    // Pinta en w.pr.rc el reflejo de lo que está sobre el agua (fn dibuja esa parte de la escena),
    // ya teñido del color del agua. Devuelve false si no hay lienzo aparte.
    function buildReflection(w, P, fn) {
        var h = w.wBot - w.yW;
        if (h <= 2) return false;
        if (w.pr.rc === undefined) w.pr.rc = offscreen(w.W, h);
        var c = w.pr.rc;
        if (!c) return false;
        var x = c.getContext("2d");
        x.clearRect(0, 0, w.W, h);
        x.save();
        x.translate(0, 2 * w.axis + 1 - w.yW);
        x.scale(1, -1);
        fn(x);
        x.restore();
        // Velo del color del agua solo sobre lo reflejado.
        x.globalCompositeOperation = "source-atop";
        for (var y = 0; y < h; y += 2) {
            x.globalAlpha = 0.3 + 0.45 * (y / h);
            x.fillStyle = css(mix(w.pr.waterC, w.pr.waterD, y / h));
            x.fillRect(0, y, w.W, 2);
        }
        x.globalAlpha = 1;
        x.globalCompositeOperation = "source-over";
        return true;
    }

    // Reflejo que ondula (capa ambiental): cada fila se corre de lado con una onda lenta.
    function drawReflection(ctx, w, P, t, a) {
        var c = w.pr.rc;
        if (!c || !w.pr.rcOk) return;
        var h = w.wBot - w.yW, rough = 1 + P.rain * 1.5;
        for (var r = 0; r < h; r++) {
            var k = r / h, amp = (0.5 + 2 * k) * rough;
            var dx = Math.round(Math.sin(t * 1.7 + r * 0.9) * amp * (0.65 + 0.35 * Math.sin(t * 0.5 + r * 0.23)));
            ctx.globalAlpha = a * (1 - k * 0.5) * (1 - P.rain * 0.4);
            ctx.drawImage(c, 0, r, w.W, 1, dx, w.yW + r, w.W, 1);
        }
        ctx.globalAlpha = 1;
    }

    // Si no hay lienzo aparte, el reflejo se pinta fijo en la capa de la escena.
    function staticReflection(ctx, w, P, fn) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, w.yW, w.W, w.wBot - w.yW);
        ctx.clip();
        ctx.globalAlpha = 0.28;
        ctx.translate(0, 2 * w.axis + 1);
        ctx.scale(1, -1);
        fn(ctx);
        ctx.restore();
        ctx.globalAlpha = 1;
    }

    // Sprites de texto: cada fila es una cadena; "x" pinta.
    var HEART = [".x.x.", "xxxxx", "xxxxx", ".xxx.", "..x.."];
    var NOTE = ["..xx", "..x.", "..x.", "xxx.", "xx.."];
    function glyph(ctx, rows, x, y, col) {
        ctx.fillStyle = col;
        for (var r = 0; r < rows.length; r++)
            for (var k = 0; k < rows[r].length; k++) if (rows[r][k] !== ".") ctx.fillRect(x + k, y + r, 1, 1);
    }

    // Corazones y notas musicales que suben y se desvanecen.
    function addFloater(w, x, y, kind) {
        if (w.pr.floaters.length < 14) w.pr.floaters.push({ x: x, y: y, age: 0, kind: kind || "heart", ph: Math.random() * 6 });
    }
    function stepFloaters(w, dt) {
        var f = w.pr.floaters;
        for (var i = f.length - 1; i >= 0; i--) {
            f[i].age += dt;
            f[i].y -= (f[i].kind === "note" ? 4 : 5) * dt;
            if (f[i].age > 2.6) f.splice(i, 1);
        }
    }
    function drawFloaters(ctx, w, P) {
        var f = w.pr.floaters;
        for (var i = 0; i < f.length; i++) {
            var o = f[i], x = Math.round(o.x + Math.sin(o.age * 3 + o.ph) * 1.2), y = Math.round(o.y);
            ctx.globalAlpha = clamp(Math.min(o.age * 4, (2.6 - o.age) * 1.5), 0, 1);
            if (o.kind === "note") glyph(ctx, NOTE, x - 2, y - 4, css(mix(lit([250, 240, 210], P), [255, 240, 200], 0.5 * P.night)));
            else {
                glyph(ctx, HEART, x - 2, y - 4, css(mix(lit([238, 70, 104], P), [255, 90, 120], 0.6 * P.night)));
                rect(ctx, x - 1, y - 3, 1, 1, "#ffc0d0");
            }
        }
        ctx.globalAlpha = 1;
    }

    // Pareja que camina junta por el carril y (o cerca de x, si va en pantalla).
    function spawnCouple(w, y, x, dir) {
        var R = Math.random, sp = 6 + R() * 2.5;
        var a = newPerson(w, x, y, dir, sp, false), b = newPerson(w, x - dir * 5, y, dir, sp, false);
        a.seed = Math.floor(R() * 1000); b.seed = Math.floor(R() * 1000);
        b.skirt = R() < 0.6; a.skirt = !b.skirt && R() < 0.3;
        a.bag = b.bag = false;
        a.prMate = b; b.prMate = a; a.prLead = true;
        a.prCouple = b.prCouple = true;
        // Comparten paraguas: solo uno lo lleva.
        if (a.umbrella) b.umbrella = null;
        w.people.push(a, b);
        return a;
    }

    // De vez en cuando una pareja suelta un corazón.
    function coupleHearts(w, dt) {
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (!p.prLead || !p.prMate || p.x < 4 || p.x > w.W - 4) continue;
            if (Math.random() < dt * (p.prPause > 0 ? 0.5 : 0.025))
                addFloater(w, (p.x + p.prMate.x) / 2, p.y - 15);
        }
    }

    // Pétalos que caen desde puntos de una lista (copas de árboles, glicinas) y se quedan un rato
    // en el piso o flotando en el agua.
    function spawnPetal(w, x, y, burst) {
        var R = Math.random, pr = w.pr, cols = pr.petalCols;
        var floor = pr.petalFloor(x, y, R);
        var water = pr.petalWater ? pr.petalWater(x, floor) : false;
        pr.petals.push({ x: x, y: y, vx: pr.wind + (R() - 0.5) * (burst ? 14 : 4), vy: 3 + R() * 4 + (burst ? R() * 4 : 0), ph: R() * 6,
            col: cols[Math.floor(R() * cols.length)], floor: floor, water: water, rest: 0, life: 4 + R() * 5 });
    }
    function stepPetals(w, dt, want) {
        var R = Math.random, pr = w.pr, P = pr.petals, i;
        pr.petalT -= dt;
        if (pr.petalT <= 0 && pr.bloom.length) {
            pr.petalT = 0.15 + R() * 0.5;
            if (P.length < want) {
                var b = pr.bloom[Math.floor(R() * pr.bloom.length)];
                spawnPetal(w, b[0], b[1], false);
            }
        }
        for (i = P.length - 1; i >= 0; i--) {
            var p = P[i];
            p.ph += dt;
            if (!p.rest) {
                p.x += (p.vx + Math.sin(p.ph * 2.3) * 5) * dt;
                p.y += (p.vy + Math.cos(p.ph * 1.7) * 1.5) * dt;
                p.vx += (pr.wind - p.vx) * dt * 0.5;
                if (p.y >= p.floor) { p.y = p.floor; p.rest = 1; }
            } else {
                p.life -= dt;
                if (p.water) p.x += 1.2 * dt;
            }
            if (p.life <= 0 || p.x < -10 || p.x > w.W + 10) P.splice(i, 1);
        }
    }
    function drawPetals(ctx, w, P) {
        var L = w.pr.petals;
        for (var i = 0; i < L.length; i++) {
            var p = L[i], col = css(lit(p.col, P));
            ctx.globalAlpha = p.rest ? clamp(p.life / 2, 0, 0.9) : 1;
            var flat = p.rest || Math.floor(p.ph * 4) % 2;
            rect(ctx, p.x, p.y, flat ? 2 : 1, 1, col);
        }
        ctx.globalAlpha = 1;
    }

    // Palomas que bajan a posarse (en scene.js solo aterrizan en la ciudad).
    function landPigeons(w, dt, P, max) {
        var R = Math.random, T = w.timers;
        T.prPigeon -= dt;
        if (T.prPigeon > 0) return;
        T.prPigeon = 8 + R() * 18;
        if (P.night > 0.6 || w.pigeons.length >= max || P.rain > 0.5) return;
        var onRail = R() < 0.4, g = newPigeon(w, onRail, 0);
        g.tx = 20 + R() * (w.W - 40);
        g.ty = g.y;
        g.x = g.tx + (R() < 0.5 ? -1 : 1) * (60 + R() * 60);
        g.y = -5;
        g.state = "land";
        w.pigeons.push(g);
    }

    // Listas y banderas que el motor común espera en todo escenario.
    function baseWorld(W, H, opts, id) {
        var w = { W: W, H: H, opts: opts || {}, scene: id };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        w.pr = { floaters: [], petals: [], bloom: [], petalT: 0, wind: 2, petalCols: [[255, 200, 220]] };
        return w;
    }

    // Brillo cálido de una luz (farol, ventana) con halo.
    function glow(ctx, x, y, r, col, a) {
        ctx.globalAlpha = a * 0.5;
        disc(ctx, x, y, r, col);
        ctx.globalAlpha = a;
        disc(ctx, x, y, Math.max(1, Math.round(r * 0.5)), col);
        ctx.globalAlpha = 1;
    }

    // Línea pixelada con rectángulos enteros (para ramas, cuerdas, tripié, columpio).
    function pixLine(ctx, x0, y0, x1, y1, col, sz) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        var dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)), s = sz || 1;
        ctx.fillStyle = col;
        if (n === 0) { ctx.fillRect(x0, y0, s, s); return; }
        for (var i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + dx * i / n), Math.round(y0 + dy * i / n), s, s);
    }

    // Gesto de una pareja sentada (se dibuja en la capa ambiental): 0 mirando al frente,
    // 1 ella recarga la cabeza en su hombro, 2 él voltea a verla, 3 ella señala el cielo, 4 beso.
    // Cambia cada pocos segundos; tocar a la pareja (o soltar un corazón) fuerza el beso.
    function coupleGesture(seed, t, kiss) {
        if (kiss > 0) return 4;
        var g = hash2(seed, Math.floor(t / 4 + seed * 0.37));
        return g < 0.42 ? 0 : g < 0.64 ? 1 : g < 0.8 ? 2 : g < 0.9 ? 3 : 4;
    }
    function tickKiss(o, dt) { if (o && o.kiss > 0) o.kiss = Math.max(0, o.kiss - dt); }

    // Pareja sentada de espaldas mirando el paisaje, muy junta (con el brazo sobre el hombro).
    function drawBackCouple(ctx, x, y, a, b, P, g) {
        var topA = C(a.top, P), hairA = C(a.hair, P), skinA = C(a.skin, P);
        var topB = C(b.top, P), hairB = C(b.hair, P), skinB = C(b.skin, P);
        var topAD = css(mul(lit(a.top, P), 0.78)), topBL = css(mix(lit(b.top, P), [255, 255, 255], 0.16));
        var ax = g === 4 ? 1 : 0, bx = g === 1 || g === 4 ? -1 : 0, by = g === 1 ? 1 : 0;
        // Él a la izquierda.
        rect(ctx, x - 5, y - 6, 4, 6, topA);
        rect(ctx, x - 2, y - 5, 1, 5, topAD);
        rect(ctx, x - 4 + ax, y - 9, 3, 3, hairA);
        rect(ctx, x - 3 + ax + (g === 2 || g === 4 ? 1 : 0), y - 7 - (g === 2 ? 1 : 0), 1, 1, skinA);
        // Ella a la derecha, cabeza ligeramente inclinada hacia él.
        rect(ctx, x, y - 5, 4, 5, topB);
        rect(ctx, x, y - 5, 1, 5, topBL);
        rect(ctx, x + bx, y - 8 + by, 3, 3, hairB);
        rect(ctx, x + 2 + bx, y - 7 + by, 1, 4 - by, hairB);      // cabello largo
        rect(ctx, x + 1 + bx, y - 6 + by, 1, 1, skinB);
        // Brazo de él sobre el hombro de ella.
        rect(ctx, x - 1, y - 5, 3, 1, topA);
        if (g === 3) {
            // Ella señala algo en el cielo.
            rect(ctx, x + 4, y - 8, 1, 3, topB);
            rect(ctx, x + 5, y - 10, 1, 2, skinB);
        }
    }

    // Luciérnagas románticas de noche templada (si no nieva ni llueve).
    function drawWarmFireflies(ctx, w, P, t, y0, y1, count, seed) {
        if (!(P.night > 0.42 && P.rain < 0.2 && P.snowCover < 0.25)) return;
        var rate = OPT.noFlash ? 0.35 : 1.4;
        for (var i = 0; i < count; i++) {
            var ph = hash2(i + seed, Math.floor(t * rate + i * 0.7));
            if (ph < 0.4) continue;
            var lx = Math.round((hash2(i, 61 + seed) * w.W + Math.sin(t * 0.35 + i * 1.7) * 14 + w.W) % w.W);
            var ly = Math.round(y0 + hash2(i, 62 + seed) * (y1 - y0) + Math.sin(t * 0.6 + i * 2.3) * 4);
            var glowA = 0.28 * P.night * clamp((ph - 0.4) * 2.2, 0.2, 1);
            ctx.globalAlpha = glowA;
            rect(ctx, lx - 1, ly - 1, 3, 3, "#e0ff88");
            ctx.globalAlpha = clamp(glowA * 3, 0.3, 1);
            rect(ctx, lx, ly, 1, 1, "#fff8b8");
        }
        ctx.globalAlpha = 1;
    }

    var WARM = [[255, 207, 112], [255, 217, 138], [255, 196, 94], [255, 226, 160], [255, 186, 110]];

    // =====================================================================
    // ---------- escena: canal veneciano ----------
    // Palacios de colores con ventanas góticas que se encienden, un río lateral con puente de piedra
    // por el que cruza la gente, campanario y cúpula al fondo, góndolas, taxis acuáticos, palomas,
    // faroles, terraza de café y glicinas colgando en las esquinas.

    var CANAL_WALLS = [[200, 112, 86], [218, 156, 100], [230, 190, 136], [204, 98, 92], [234, 204, 172], [184, 122, 112],
        [216, 172, 152], [192, 142, 98], [228, 162, 142], [176, 100, 84], [222, 132, 96]];
    var SHUTTERS = [[64, 112, 82], [58, 98, 74], [112, 82, 60], [72, 92, 112]];
    var POLES = [[[244, 244, 240], [204, 52, 52]], [[244, 244, 240], [44, 84, 172]], [[244, 244, 240], [44, 132, 84]], [[240, 200, 80], [60, 60, 140]]];
    var GONDOLIER = [[204, 52, 52], [44, 84, 172]];
    var CUSHIONS = [[176, 40, 52], [150, 36, 90], [60, 60, 130]];
    var STONE = [222, 218, 206];          // piedra de Istria (marcos, cornisas, orillas)

    function canalFeet(w, x) {
        var B = w.pr.bridge, dx = x - B.x;
        if (Math.abs(dx) > B.half) return w.yF + 1;
        return Math.min(w.yF + 1, deckTop(w, x) + 1);
    }
    function deckTop(w, x) {
        var B = w.pr.bridge, u = (x - B.x) / B.half;
        if (Math.abs(u) > 1) return w.yF;
        return w.yF - Math.round(B.hump * (1 - u * u));
    }

    function makePalazzo(R, w, x, pw, id) {
        var H = w.H, fh = ri(R, 14, 16);
        var maxF = clamp(Math.floor((w.yF - H * 0.22) / fh), 3, 5);
        var nf = ri(R, 3, maxF);
        var p = { x: x, w: pw, fh: fh, nf: nf, col: pick(R, CANAL_WALLS), id: id, seed: ri(R, 0, 99999),
            style: R() < 0.5 ? "goth" : (R() < 0.6 ? "round" : "square"), shut: pick(R, SHUTTERS),
            wist: R() < 0.35, flowers: R() < 0.6, altana: R() < 0.3 && pw > 26, crenel: R() < 0.3,
            chim: [], wins: [], patches: [] };
        p.top = w.yF - fh * nf - 2;                     // el piano nobile es 2 más alto
        for (var c = 0; c < ri(R, 1, 3); c++) p.chim.push({ x: x + ri(R, 2, pw - 6), h: ri(R, 3, 6) });
        for (c = 0; c < ri(R, 0, 2); c++) p.patches.push({ x: x + ri(R, 2, pw - 8), y: ri(R, p.top + 6, w.yF - 10), w: ri(R, 4, 7), h: ri(R, 3, 5) });
        // Ventanas por piso; la planta baja tiene la puerta de agua.
        var n = Math.max(1, Math.floor((pw - 4) / 8)), k = 0;
        p.door = Math.round(x + pw / 2) - 3;
        var yb = w.yF;
        for (var f = 0; f < nf; f++) {
            var h = f === 1 ? fh + 2 : fh, wy = yb - h + 3, wh = h - 6;
            if (f === 0) {
                // Ventanitas a los lados de la puerta de agua.
                for (var i = 0; i < n; i++) {
                    var gx = Math.round(x + (i + 0.5) * pw / n) - 1;
                    if (Math.abs(gx + 1 - (p.door + 3)) < 7) continue;
                    p.wins.push({ x: gx, y: wy + 2, w: 3, h: Math.max(3, wh - 3), f: 0, shape: "square", id: id * 97 + k++ });
                }
            } else if (f === 1 && pw >= 30) {
                // Piano nobile: ventanal de arcos (polífora) con balcón y ventanas sueltas a los lados.
                var g = pw >= 40 ? 4 : 3, gw = g * 4 - 1, g0 = Math.round(x + pw / 2 - gw / 2);
                for (i = 0; i < g; i++) p.wins.push({ x: g0 + i * 4, y: wy, w: 3, h: wh, f: 1, shape: p.style === "square" ? "round" : p.style, id: id * 97 + k++, group: true });
                p.balcony = { x: g0 - 2, w: gw + 4, y: wy + wh + 1 };
                if (pw - gw >= 16) {
                    p.wins.push({ x: x + 3, y: wy, w: 3, h: wh, f: 1, shape: p.style, id: id * 97 + k++ });
                    p.wins.push({ x: x + pw - 6, y: wy, w: 3, h: wh, f: 1, shape: p.style, id: id * 97 + k++ });
                }
            } else {
                for (i = 0; i < n; i++) {
                    var wx = Math.round(x + (i + 0.5) * pw / n) - 1;
                    p.wins.push({ x: wx, y: wy, w: 3, h: f === nf - 1 && nf > 3 ? Math.max(4, wh - 2) : wh, f: f, shape: p.style, id: id * 97 + k++,
                        box: p.flowers && R() < 0.5, closed: R() < 0.15 });
                }
            }
            yb -= h;
        }
        return p;
    }

    function createCanal(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y;
        var w = baseWorld(W, H, opts, "canal");
        w.noBoats = true;
        w.yF = Math.round(H * 0.58);        // pie de los palacios (orilla lejana)
        w.yW = w.yF + 3;                    // empieza el agua del canal
        w.base = w.yF;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.8);         // orilla de enfrente
        w.wBot = w.yP;
        w.ground = w.yP + 3;
        var pr = w.pr;

        // Puente sobre un río lateral: es el motivo principal.
        var B = pr.bridge = { x: Math.round(W * (0.42 + R() * 0.16)), rw: 14, half: 27, hump: 11 };
        w.hero = B.x;

        // Palacios a los dos lados del río.
        pr.pal = [];
        var id = 1, g0 = B.x - B.rw - 2, g1 = B.x + B.rw + 2;
        for (x = g0; x > -10; ) {
            var pw = ri(R, 26, 46);
            pr.pal.push(makePalazzo(R, w, x - pw, pw, id++));
            x -= pw;
        }
        for (x = g1; x < W + 10; ) {
            pw = ri(R, 26, 46);
            pr.pal.push(makePalazzo(R, w, x, pw, id++));
            x += pw;
        }
        // Lo que pasa adentro del río: dos fachadas en perspectiva y una al fondo.
        pr.rio = { x0: g0, x1: g1, top: w.yF - ri(R, 34, 46), col: pick(R, CANAL_WALLS), col2: pick(R, CANAL_WALLS) };

        // Al fondo: tejados, un campanario detrás del puente y una cúpula en otro lado.
        pr.roofs = [];
        for (x = -4; x < W + 4; x += ri(R, 8, 20)) pr.roofs.push({ x: x, w: ri(R, 10, 22), top: w.yF - Math.round(H * (0.2 + R() * 0.1)), seed: ri(R, 0, 999) });
        pr.camp = { x: B.x + ri(R, -6, 6), top: Math.round(H * (0.12 + R() * 0.04)), w: 9 };
        var domeX = B.x < W / 2 ? W * (0.72 + R() * 0.14) : W * (0.14 + R() * 0.14);
        pr.dome = { x: Math.round(domeX), r: ri(R, 11, 14), y: w.yF - Math.round(H * (0.27 + R() * 0.04)) };
        if (W > 300) pr.camp2 = { x: Math.round(domeX + (domeX < W / 2 ? 1 : -1) * ri(R, 40, 70)), top: Math.round(H * 0.2), w: 7 };

        // Postes de amarre de colores frente a algunos palacios.
        pr.poles = [];
        for (i = 0; i < pr.pal.length; i++) {
            var pp = pr.pal[i];
            if (R() < 0.45) {
                var sc = pick(R, POLES);
                pr.poles.push({ x: pp.door - 3, top: w.yF - 7, bot: w.yW + 6, col: sc });
                pr.poles.push({ x: pp.door + 9, top: w.yF - 6, bot: w.yW + 6, col: sc });
            }
        }

        // Orilla de enfrente: faroles, terrazas de café, macetones, escalinata y góndolas amarradas.
        for (x = ri(R, 18, 40); x < W - 8; x += ri(R, 84, 118)) w.lamps.push(x);
        pr.cafes = [];
        for (x = ri(R, 30, 80); x < W - 30; x += ri(R, 150, 230)) {
            var cx = x;
            for (i = 0; i < w.lamps.length; i++) if (Math.abs(w.lamps[i] - cx) < 16) cx += 22;
            pr.cafes.push({ x: cx, par: pick(R, [[200, 60, 60], [236, 232, 220], [60, 110, 80]]), pair: R() < 0.8,
                a: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) },
                b: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) } });
        }
        pr.pots = [];
        for (x = ri(R, 10, 30); x < W - 6; x += ri(R, 50, 90)) {
            var ok = true;
            for (i = 0; i < w.lamps.length; i++) if (Math.abs(w.lamps[i] - x) < 6) ok = false;
            if (ok) pr.pots.push({ x: x, col: pick(R, [[226, 60, 70], [240, 120, 170], [250, 200, 70], [180, 120, 220]]) });
        }
        pr.moored = [];
        for (x = ri(R, 20, 60); x < W - 30; x += ri(R, 110, 190)) pr.moored.push({ x: x, col: pick(R, POLES), tarp: pick(R, [[40, 70, 140], [30, 30, 40], [90, 40, 40]]) });
        pr.stairs = Math.round(W * (0.1 + R() * 0.8));

        // Glicinas en las esquinas de arriba (primer plano).
        pr.wist = [{ side: -1, seed: ri(R, 1, 1e6) }];
        if (R() < 0.7) pr.wist.push({ side: 1, seed: ri(R, 1, 1e6) });

        // Carriles: la orilla de enfrente.
        w.lanes = [];
        for (y = w.ground + 9; y < H - 2; y += 6) w.lanes.push(y);

        // Silueta contra el cielo.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.yF);
        function cover(x0, x1, top) { for (var xx = Math.max(0, x0); xx < Math.min(W, x1); xx++) if (top < w.sky[xx]) w.sky[xx] = top; }
        for (i = 0; i < pr.roofs.length; i++) cover(pr.roofs[i].x, pr.roofs[i].x + pr.roofs[i].w, pr.roofs[i].top);
        for (i = 0; i < pr.pal.length; i++) {
            var P0 = pr.pal[i];
            cover(P0.x - 1, P0.x + P0.w + 1, P0.top - 2);
            for (var c = 0; c < P0.chim.length; c++) cover(P0.chim[c].x - 2, P0.chim[c].x + 4, P0.top - 3 - P0.chim[c].h - 3);
        }
        cover(pr.camp.x - 5, pr.camp.x + 6, pr.camp.top - 12);
        if (pr.camp2) cover(pr.camp2.x - 4, pr.camp2.x + 5, pr.camp2.top - 10);
        for (x = -pr.dome.r; x <= pr.dome.r; x++) cover(pr.dome.x + x, pr.dome.x + x + 1, pr.dome.y - Math.round(Math.sqrt(pr.dome.r * pr.dome.r - x * x)) - (Math.abs(x) < 2 ? 6 : 0));

        genSky(w, R);
        w.waterLines = [];
        for (y = w.yW + 2; y < w.yP - 1; y += 2)
            for (i = 0; i < Math.round(W / 26); i++) w.waterLines.push({ x: ri(R, 0, W - 1), y: y, len: ri(R, 3, 12), light: R() < 0.5 });

        initLife(w, R);
        w.crowd = 12;
        w.critters = [];
        w.timers.gondola = 4;
        w.timers.taxi = 40;
        w.timers.far = 0;
        w.timers.couple = 6;
        w.timers.prPigeon = 6;
        pr.tog = {};
        pr.petalCols = [[176, 132, 222], [150, 104, 206], [210, 180, 240]];
        pr.wind = 3;
        pr.petalFloor = function (x, y, Rr) { return y < w.H * 0.4 ? y + 30 + Rr() * 40 : w.ground + Rr() * (w.H - w.ground - 2); };
        // Puntos iniciales de glicinas para que ya caigan pétalos durante la simulación inicial.
        for (i = 0; i < pr.wist.length; i++) {
            var side0 = pr.wist[i].side, sp0 = Math.round(Math.min(W * 0.32, H * 0.5));
            for (x = 4; x < sp0; x += 6) pr.bloom.push([side0 < 0 ? x : W - 1 - x, 10 + Math.round(x * 0.06)]);
        }
        // Una góndola ya en el agua al empezar.
        w.critters.push(makeGondola(w, R() < 0.5 ? 1 : -1, R, Math.round(W * (0.2 + R() * 0.6))));
        for (i = 0; i < 3; i++) w.pigeons.push(newPigeon(w, false, ri(R, 20, W - 20)));
        for (i = 0; i < 2; i++) w.pigeons.push(newPigeon(w, true, ri(R, 20, W - 20)));
        return w;
    }

    function makeGondola(w, dir, R, x) {
        var near = R() < 0.45;
        return { kind: "pr_gondola", x: x !== undefined ? x : (dir > 0 ? -24 : w.W + 24), y: near ? w.yP - 8 : w.yW + 13 + ri(R, 0, 3), dir: dir,
            speed: 4 + R() * 2.5, ph: R() * 6, shirt: pick(R, GONDOLIER), cush: pick(R, CUSHIONS), couple: R() < 0.8, dist: 0, turn: 0,
            a: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) },
            b: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) }, noteT: 1 + R() * 3 };
    }

    function winOn(win, P) {
        return P.night > 0.3 && hash2(win.id, Math.floor(P.hour * 2)) < occupancy(P.hour) + (win.f === 1 ? 0.15 : (win.f === 0 ? -0.15 : 0));
    }
    function winCol(win, on, P) {
        if (on) return css(WARM[Math.floor(hash2(win.id, 3) * WARM.length)]);
        return css(mix(lit([62, 74, 96], P), P.hor, 0.18 + 0.12 * (1 - P.night)));
    }
    // Vidrio de una ventana (rectángulo y punta del arco).
    function glass(ctx, win, col) {
        rect(ctx, win.x, win.y + 1, win.w, win.h - 1, col);
        if (win.shape === "square") rect(ctx, win.x, win.y, win.w, 1, col);
        else rect(ctx, win.x + 1, win.y, 1, 1, col);
    }

    function drawPalazzo(ctx, w, p, P, collect) {
        var yF = w.yF, x = p.x, pw = p.w, top = p.top, i, k;
        var wall = lit(p.col, P), wallC = css(wall), wallD = css(mul(wall, 0.86)), wallL = css(mix(wall, [255, 240, 220], 0.12));
        var stone = lit(STONE, P), stoneC = css(stone), stoneD = css(mul(stone, 0.78));
        var roof = lit([170, 84, 60], P), roofC = css(roof), roofD = css(mul(roof, 0.75));
        var sc = P.snowCover, snow = css(lit([238, 242, 250], P));
        // Chimeneas venecianas (embudo) y azotea de madera (altana).
        for (i = 0; i < p.chim.length; i++) {
            var ch = p.chim[i], cy = top - 2 - ch.h;
            rect(ctx, ch.x, cy, 2, ch.h + 1, roofC);
            rect(ctx, ch.x - 1, cy - 1, 4, 1, roofD);
            rect(ctx, ch.x - 2, cy - 3, 6, 2, roofC);
            rect(ctx, ch.x - 2, cy - 3, 6, 1, css(mix(roof, [255, 230, 200], 0.2)));
            if (sc > 0.2) rect(ctx, ch.x - 2, cy - 4, 6, 1, snow);
        }
        if (p.altana) {
            var ax = x + Math.round(pw * 0.25), aw = 10, wood = C([140, 104, 74], P);
            for (k = 0; k <= aw; k += 3) rect(ctx, ax + k, top - 7, 1, 5, wood);
            rect(ctx, ax, top - 7, aw + 1, 1, wood);
            rect(ctx, ax, top - 4, aw + 1, 1, wood);
        }
        // Tejas, cornisa y almenas decorativas.
        rect(ctx, x, top - 2, pw, 2, roofC);
        ctx.fillStyle = roofD;
        for (k = (p.seed % 2); k < pw; k += 2) ctx.fillRect(x + k, top - 1, 1, 1);
        if (sc > 0.1) rect(ctx, x, top - 3, pw, sc > 0.5 ? 2 : 1, snow);
        if (p.crenel) { ctx.fillStyle = stoneC; for (k = 1; k < pw - 1; k += 3) ctx.fillRect(x + k, top - 4, 1, 2); }
        // Muro con textura de estuco, ladrillo descubierto y sombra a la derecha.
        rect(ctx, x, top, pw, yF - top, wallC);
        ctx.fillStyle = wallD;
        for (k = 0; k < pw * (yF - top) / 22; k++) ctx.fillRect(x + Math.floor(hash2(p.seed, k) * pw), top + Math.floor(hash2(k, p.seed) * (yF - top)), 1, 1);
        rect(ctx, x + pw - 2, top, 2, yF - top, wallD);
        rect(ctx, x, top, 1, yF - top, wallL);
        var brick = lit([168, 86, 66], P), brickC = css(brick), mortar = css(mix(brick, [230, 210, 190], 0.4));
        for (i = 0; i < p.patches.length; i++) {
            var pt = p.patches[i];
            rect(ctx, pt.x, pt.y, pt.w, pt.h, brickC);
            ctx.fillStyle = mortar;
            for (var ry = 0; ry < pt.h; ry += 2) { ctx.fillRect(pt.x, pt.y + ry, pt.w, 1); ctx.fillRect(pt.x + ((ry / 2) % 2 ? 1 : 3), pt.y + ry + 1, 1, 1); }
        }
        rect(ctx, x - 1, top, pw + 2, 1, stoneC);
        rect(ctx, x - 1, top + 1, pw + 2, 1, stoneD);
        // Cornisas entre pisos.
        var yb = yF;
        for (var f = 0; f < p.nf - 1; f++) {
            yb -= f === 1 ? p.fh + 2 : p.fh;
            rect(ctx, x, yb, pw, 1, css(mix(wall, stone, 0.5)));
        }
        // Ventanas con marco de piedra; de noche algunas encendidas.
        var shut = lit(p.shut, P), shutC = css(shut), shutD = css(mul(shut, 0.75));
        for (i = 0; i < p.wins.length; i++) {
            var wi = p.wins[i], on = winOn(wi, P);
            if (wi.shape === "square") rect(ctx, wi.x - 1, wi.y - 1, wi.w + 2, wi.h + 2, stoneC);
            else {
                rect(ctx, wi.x - 1, wi.y, wi.w + 2, wi.h + 1, stoneC);
                rect(ctx, wi.x, wi.y - 1, wi.w, 1, stoneC);
                if (wi.shape === "goth") rect(ctx, wi.x + 1, wi.y - 2, 1, 1, stoneC);
            }
            if (wi.closed && !on) {
                rect(ctx, wi.x, wi.y, wi.w, wi.h, shutC);
                ctx.fillStyle = shutD;
                for (k = 1; k < wi.h; k += 2) ctx.fillRect(wi.x, wi.y + k, wi.w, 1);
            } else {
                glass(ctx, wi, winCol(wi, on, P));
                if (!on) rect(ctx, wi.x, wi.y + 1, 1, 1, css(mix(lit([170, 190, 210], P), P.hor, 0.3)));
                else if (collect && wi.y + wi.h / 2 < w.axis) {
                    var my = 2 * w.axis + 1 - Math.round(wi.y + wi.h / 2);
                    if (my < w.wBot) w.refl.push({ x: wi.x, y: my, w: 2, col: css(WARM[Math.floor(hash2(wi.id, 3) * WARM.length)]) });
                }
            }
            if (wi.shape === "square" && wi.f > 0 && !wi.group) {
                rect(ctx, wi.x - 2, wi.y, 1, wi.h, shutC);
                rect(ctx, wi.x + wi.w + 1, wi.y, 1, wi.h, shutC);
            }
            if (wi.box) {
                rect(ctx, wi.x - 1, wi.y + wi.h + 1, wi.w + 2, 1, css(lit([120, 80, 56], P)));
                ctx.fillStyle = css(lit(hash2(wi.id, 5) < 0.5 ? [226, 54, 70] : [240, 120, 170], P));
                for (k = -1; k <= wi.w; k += 2) ctx.fillRect(wi.x + k, wi.y + wi.h, 1, 1);
                ctx.fillStyle = css(lit([70, 130, 60], P));
                ctx.fillRect(wi.x, wi.y + wi.h, 1, 1);
            }
        }
        // Balcón del piano nobile con balaustres.
        if (p.balcony) {
            var bl = p.balcony;
            rect(ctx, bl.x, bl.y, bl.w, 1, stoneC);
            ctx.fillStyle = stoneD;
            for (k = 0; k < bl.w; k += 2) ctx.fillRect(bl.x + k, bl.y + 1, 1, 2);
            rect(ctx, bl.x, bl.y + 3, bl.w, 1, stoneC);
        }
        // Puerta de agua en arco, con escalón y la franja verde del agua.
        var d = p.door, dh = p.fh - 3;
        rect(ctx, d - 1, yF - dh - 1, 8, dh + 1, stoneC);
        rect(ctx, d, yF - dh - 2, 6, 1, stoneC);
        rect(ctx, d, yF - dh, 6, dh, css(lit([40, 44, 52], P)));
        rect(ctx, d + 1, yF - dh - 1, 4, 1, css(lit([40, 44, 52], P)));
        rect(ctx, d, yF - 3, 6, 3, css(mix(lit([40, 70, 80], P), w.pr.waterC, 0.5)));
        var algae = css(mix(mul(wall, 0.7), lit([60, 92, 64], P), 0.6));
        ctx.fillStyle = algae;
        for (k = 0; k < pw; k++) ctx.fillRect(x + k, yF - 2 - Math.floor(hash2(x + k, 7) * 2), 1, 2 + Math.floor(hash2(x + k, 7) * 2));
        // Farol de pared junto a la puerta.
        var lx = d + 8, ly = yF - dh;
        rect(ctx, lx - 1, ly - 1, 2, 1, css(lit([40, 40, 46], P)));
        rect(ctx, lx, ly, 2, 3, P.night > 0.35 ? "#ffe6a8" : css(lit([90, 90, 96], P)));
        if (P.night > 0.35) {
            glow(ctx, lx + 1, ly + 1, 4, "#ffd890", 0.35);
            if (collect) w.refl.push({ x: lx - 1, y: 2 * w.axis + 1 - ly, w: 3, col: "#ffe6a8" });
        }
        // Glicinas que cuelgan del balcón o de la cornisa de arriba.
        if (p.wist) {
            var gy = p.balcony ? p.balcony.y + 3 : top + 2, gx0 = p.balcony ? p.balcony.x : x + 2, gx1 = p.balcony ? p.balcony.x + p.balcony.w : x + pw - 3;
            var pa = css(lit([176, 132, 222], P)), pb = css(lit([140, 98, 200], P)), lf = css(lit([86, 136, 70], P));
            for (k = gx0; k < gx1; k++) {
                var len = 2 + Math.floor(hash2(k, p.seed) * 6);
                rect(ctx, k, gy, 1, 1, lf);
                for (var r = 1; r < len; r++) rect(ctx, k, gy + r, 1, 1, (r + k) % 2 ? pa : pb);
            }
        }
    }

    // Todo lo que queda arriba del agua (también se usa para el reflejo).
    function drawCanalAbove(ctx, w, P, collect) {
        var W = w.W, yF = w.yF, pr = w.pr, i, k, x;
        // Tejados lejanos.
        for (i = 0; i < pr.roofs.length; i++) {
            var rf = pr.roofs[i], rc = mix(lit(pick(rng(rf.seed), CANAL_WALLS), P), P.haze, 0.55);
            rect(ctx, rf.x, rf.top, rf.w, yF - rf.top, css(rc));
            rect(ctx, rf.x, rf.top - 1, rf.w, 1, css(mix(lit([160, 84, 64], P), P.haze, 0.5)));
            for (k = 2; k < rf.w - 1; k += 4)
                for (var yy = rf.top + 3; yy < yF - 4; yy += 6) {
                    var on = P.night > 0.3 && hash2(rf.seed + k, yy + Math.floor(P.hour * 2)) < occupancy(P.hour) * 0.8;
                    rect(ctx, rf.x + k, yy, 1, 2, on ? "#f0c070" : css(mul(rc, 0.8)));
                }
        }
        // Cúpula con tambor, linterna y cruz.
        var D = pr.dome, dc = mix(lit([214, 210, 200], P), P.haze, 0.4), dd = mix(lit([150, 156, 170], P), P.haze, 0.4);
        rect(ctx, D.x - D.r - 2, D.y, D.r * 2 + 5, yF - D.y, css(dc));
        for (k = -D.r; k <= D.r; k += 3) rect(ctx, D.x + k, D.y + 3, 1, 4, css(mul(dc, 0.8)));
        disc(ctx, D.x, D.y, D.r, css(dd));
        rect(ctx, D.x - D.r, D.y, D.r * 2 + 1, 1, css(dc));
        ctx.fillStyle = css(mix(dd, [255, 255, 255], 0.15));
        for (k = -D.r + 2; k < D.r - 1; k += 4) ctx.fillRect(D.x + k, D.y - Math.round(Math.sqrt(D.r * D.r - k * k)) + 1, 1, Math.round(Math.sqrt(D.r * D.r - k * k)) - 1);
        rect(ctx, D.x - 1, D.y - D.r - 4, 3, 4, css(dc));
        rect(ctx, D.x, D.y - D.r - 7, 1, 3, css(dd));
        rect(ctx, D.x - 1, D.y - D.r - 6, 3, 1, css(dd));
        // Campanarios: fuste de ladrillo, campanario con arcos y aguja verde.
        [pr.camp, pr.camp2].forEach(function (cp) {
            if (!cp) return;
            var bc = mix(lit([176, 104, 84], P), P.haze, 0.38), cw = cp.w, cx0 = cp.x - Math.floor(cw / 2), sh = css(bc);
            rect(ctx, cx0, cp.top, cw, yF - cp.top, sh);
            ctx.fillStyle = css(mul(bc, 0.85));
            for (k = 2; k < cw - 1; k += 3) ctx.fillRect(cx0 + k, cp.top + 10, 1, yF - cp.top - 12);
            var bel = css(mix(lit([226, 220, 206], P), P.haze, 0.38));
            rect(ctx, cx0 - 1, cp.top - 1, cw + 2, 2, bel);
            rect(ctx, cx0, cp.top - 7, cw, 6, bel);
            ctx.fillStyle = css(mix(lit([50, 48, 60], P), P.haze, 0.3));
            for (k = 1; k < cw - 1; k += 3) ctx.fillRect(cx0 + k, cp.top - 6, 2, 4);
            rect(ctx, cx0 - 1, cp.top - 8, cw + 2, 1, bel);
            var sp = css(mix(lit([90, 140, 120], P), P.haze, 0.38));
            for (var r = 0; r < 9; r++) { var hw = Math.floor((r + 1) * (cw / 2) / 9); rect(ctx, cp.x - hw, cp.top - 17 + r, hw * 2 + 1, 1, sp); }
            rect(ctx, cp.x, cp.top - 20, 1, 3, css(lit([220, 180, 80], P)));
        });
        // Río lateral: fachadas en perspectiva y una al fondo.
        var Rr = pr.rio, rx0 = Rr.x0, rx1 = Rr.x1, mid = (rx0 + rx1) / 2;
        var c1 = mix(lit(Rr.col, P), [30, 30, 50], 0.35), c2 = mix(lit(Rr.col2, P), [30, 30, 50], 0.2);
        rect(ctx, rx0, Rr.top + 6, rx1 - rx0, yF - Rr.top - 6, css(mix(c2, P.haze, 0.3)));
        for (k = rx0 + 3; k < rx1 - 3; k += 4)
            for (yy = Rr.top + 9; yy < yF - 4; yy += 6) {
                on = P.night > 0.3 && hash2(k, yy + 5 + Math.floor(P.hour * 2)) < occupancy(P.hour);
                rect(ctx, k, yy, 1, 2, on ? "#f2c47a" : css(mul(c2, 0.7)));
            }
        for (k = 0; k < 7; k++) {
            rect(ctx, rx0 + k, Rr.top + k, 1, yF - Rr.top - k, css(mul(c1, 0.9 - k * 0.03)));
            rect(ctx, rx1 - 1 - k, Rr.top + 2 + k, 1, yF - Rr.top - 2 - k, css(mul(c1, 0.75 - k * 0.03)));
        }
        // Tendedero cruzando el río.
        var ly = Rr.top + 14, cloth = [[240, 240, 240], [220, 90, 90], [90, 140, 220], [240, 200, 80]];
        ctx.fillStyle = css(lit([60, 60, 66], P));
        for (x = rx0 + 6; x < rx1 - 6; x++) ctx.fillRect(x, ly + Math.round(Math.sin((x - rx0 - 6) / (rx1 - rx0 - 12) * Math.PI) * 2), 1, 1);
        for (k = 0; k < 4; k++) {
            var cx = Math.round(mid - 9 + k * 5);
            rect(ctx, cx, ly + 2 + (k % 2 ? 0 : 0), 3, 3 + (k % 2), C(cloth[k], P));
        }

        if (P.fog > 0.02) fogUp(ctx, w, P, yF, Math.round(yF * 0.7), 0.5);
        // Palacios.
        for (i = 0; i < pr.pal.length; i++) drawPalazzo(ctx, w, pr.pal[i], P, collect);
        if (P.fog > 0.02) fogUp(ctx, w, P, yF, 50, 0.3);
        // Orilla lejana de piedra.
        var B = pr.bridge, st = lit(STONE, P);
        rect(ctx, 0, yF, W, 3, css(mul(st, 0.92)));
        rect(ctx, 0, yF, W, 1, css(st));
        rect(ctx, 0, yF + 2, W, 1, css(mul(st, 0.7)));
        drawBridge(ctx, w, P, collect);
    }

    function drawBridge(ctx, w, P, collect) {
        var B = w.pr.bridge, yF = w.yF, x, k, base = yF + 2;
        var brick = lit([178, 104, 82], P), brickC = css(brick), brickD = css(mul(brick, 0.82));
        var st = lit(STONE, P), stC = css(st), stD = css(mul(st, 0.8));
        var water = css(mix(w.pr.waterD, [10, 14, 24], 0.35)), dark = css(lit([34, 34, 46], P));
        for (x = B.x - B.half; x <= B.x + B.half; x++) {
            var dt = deckTop(w, x), dx = x - B.x;
            // Bóveda: abertura en arco sobre el agua del río.
            var u = dx / B.rw, arch = Math.abs(u) < 1 ? base - Math.round(7 * Math.sqrt(1 - u * u)) : base + 1;
            rect(ctx, x, dt, 1, Math.max(0, arch - dt), brickC);
            if (Math.abs(u) < 1) {
                rect(ctx, x, arch, 1, base - arch + 1, dark);
                rect(ctx, x, base - 1, 1, 2, water);
                rect(ctx, x, arch, 1, 1, stC);                 // dovelas
            }
            // Ladrillo: juntas.
            for (var y = dt + 2; y < arch - 1; y += 2) if ((x + (y >> 1)) % 4 === 0) rect(ctx, x, y, 1, 1, brickD);
            // Borde de piedra del tablero y narices de los escalones.
            rect(ctx, x, dt, 1, 1, stC);
            if (deckTop(w, x - 1) !== dt || deckTop(w, x + 1) !== dt) rect(ctx, x, dt + 1, 1, 1, stD);
        }
        // Parapeto de atrás (la gente pasa por delante).
        for (x = B.x - B.half + 1; x < B.x + B.half; x++) {
            var t = deckTop(w, x) - 6;
            rect(ctx, x, t, 1, 1, stD);
            if (x % 2 === 0) rect(ctx, x, t + 1, 1, 4, css(mul(st, 0.7)));
        }
        // Faroles en las puntas del puente.
        [-1, 1].forEach(function (s) {
            var lx = B.x + s * (B.half - 1), top = yF - 17;
            rect(ctx, lx, top, 1, 17, css(lit([40, 44, 50], P)));
            rect(ctx, lx - 1, top - 3, 3, 3, P.night > 0.35 ? "#ffe6a8" : css(lit([110, 116, 120], P)));
            rect(ctx, lx - 1, top - 4, 3, 1, css(lit([40, 44, 50], P)));
            if (P.night > 0.35) {
                glow(ctx, lx, top - 2, 5, "#ffd890", 0.32);
                if (collect) w.refl.push({ x: lx - 1, y: 2 * w.axis + 1 - (top - 2), w: 3, col: "#ffe6a8" });
            }
        });
    }

    function drawCanal(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, yP = w.yP, pr = w.pr, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        w.refl = [];
        // Agua verde de canal.
        pr.waterC = mix(P.water, [60, 118, 112], 0.35 * P.amb);
        pr.waterD = mix(P.waterDeep, [36, 80, 84], 0.3 * P.amb);
        drawCanalAbove(ctx, w, P, true);
        for (y = yW; y < yP; y += 2) rect(ctx, 0, y, W, 2, css(mix(pr.waterC, pr.waterD, (y - yW) / (yP - yW))));
        rect(ctx, 0, yW, W, 1, css(mul(pr.waterD, 0.8)));
        pr.rcOk = buildReflection(w, P, function (c) { drawCanalAbove(c, w, P, false); });
        if (!pr.rcOk) staticReflection(ctx, w, P, function (c) { drawCanalAbove(c, w, P, false); });
        ctx.globalAlpha = 0.3;
        var wl = css(mix(pr.waterC, [255, 255, 255], 0.25)), wd = css(mul(pr.waterD, 0.8));
        for (i = 0; i < w.waterLines.length; i++) { var l = w.waterLines[i]; rect(ctx, l.x, l.y, l.len, 1, l.light ? wl : wd); }
        ctx.globalAlpha = 1;
        if (P.fog > 0.02) {
            ctx.fillStyle = css(P.fogc);
            for (y = w.yF - 10; y < yP; y += 2) { ctx.globalAlpha = 0.45 * P.fog * clamp(1 - (y - w.yF) / (yP - w.yF + 10), 0.1, 1); ctx.fillRect(0, y, W, 2); }
            ctx.globalAlpha = 1;
        }

        // Orilla de enfrente: borde de piedra de Istria, escalinata al agua y empedrado.
        var sc = P.snowCover, st = lit(STONE, P), snowC = lit([236, 240, 248], P);
        rect(ctx, 0, yP, W, 3, css(st));
        rect(ctx, 0, yP + 2, W, 1, css(mul(st, 0.75)));
        var sx = pr.stairs;
        for (k = 0; k < 3; k++) rect(ctx, sx - 6 + k * 2, yP - 1 - k * 2, 14 - k * 4, 2, css(mul(st, 0.95 - k * 0.08)));
        var pave = mix(lit([140, 136, 146], P), snowC, sc * 0.7), paveC = css(pave);
        rect(ctx, 0, yP + 3, W, H - yP - 3, paveC);
        ctx.fillStyle = css(mul(pave, 0.86));
        for (var row = 0, yy = yP + 4; yy < H; yy += 5, row++) {
            ctx.fillRect(0, yy + 4, W, 1);
            for (x = (row % 2) * 5 + (row % 3); x < W; x += 10 + (row % 2)) ctx.fillRect(x, yy, 1, 4);
        }
        ctx.fillStyle = css(mix(pave, [255, 255, 255], 0.08));
        for (i = 0; i < W * (H - yP) / 60; i++) ctx.fillRect(Math.floor(hash2(i, 41) * W), yP + 4 + Math.floor(hash2(i, 42) * (H - yP - 4)), 1, 1);
        // Charcos de luz bajo los faroles.
        if (P.night > 0.4) {
            for (i = 0; i < w.lamps.length; i++) {
                ctx.globalAlpha = 0.08 * P.night;
                ell(ctx, w.lamps[i], w.ground + 9, 16, 4, "#ffe1a0");
                ctx.globalAlpha = 0.07 * P.night;
                ell(ctx, w.lamps[i], w.ground + 9, 9, 2, "#ffe1a0");
            }
            ctx.globalAlpha = 1;
        }
        // Macetones con flores.
        for (i = 0; i < pr.pots.length; i++) {
            var pt = pr.pots[i], px = pt.x, py = w.ground + 3, pot = lit([196, 150, 110], P);
            rect(ctx, px - 3, py - 4, 7, 4, css(pot));
            rect(ctx, px - 4, py - 5, 9, 1, css(mix(pot, [255, 255, 255], 0.15)));
            rect(ctx, px - 2, py - 1, 5, 1, css(mul(pot, 0.75)));
            rect(ctx, px - 3, py - 8, 7, 3, C([64, 120, 60], P));
            ctx.fillStyle = C(pt.col, P);
            for (k = -3; k <= 3; k += 2) ctx.fillRect(px + k, py - 8 - (k % 4 ? 1 : 0), 1, 1);
            if (sc > 0.2) rect(ctx, px - 3, py - 9, 7, 1, css(snowC));
        }
        // Terrazas de café: sombrilla, mesa y una pareja sentada.
        var open = P.hour >= 8 && P.hour < 23.5 && P.rain < 0.3;
        for (i = 0; i < pr.cafes.length; i++) drawCafe(ctx, w, pr.cafes[i], P, open);
        // Faroles venecianos.
        var pole = C([36, 44, 42], P);
        for (i = 0; i < w.lamps.length; i++) {
            var lx = w.lamps[i], top = w.ground + 4 - 30;
            rect(ctx, lx, top, 1, 30, pole);
            rect(ctx, lx - 1, w.ground + 1, 3, 3, pole);
            rect(ctx, lx - 2, top - 5, 5, 1, pole);
            rect(ctx, lx - 1, top - 6, 3, 1, pole);
            rect(ctx, lx - 2, top - 4, 5, 4, pole);
            rect(ctx, lx - 1, top - 4, 3, 3, P.night > 0.35 ? "#fff0c4" : css(mix(lit([190, 200, 196], P), P.hor, 0.2)));
            if (sc > 0.3) rect(ctx, lx - 2, top - 7, 5, 1, css(snowC));
            if (P.night > 0.35) {
                glow(ctx, lx, top - 2, 8, "#ffe9b0", 0.3);
                w.refl.push({ x: lx - 1, y: yP - 3, w: 3, col: "#ffe9b0" });
            }
        }
    }

    function drawSeated(ctx, x, y, dir, c, P, g) {
        // Persona sentada de 5×9 vista de lado; (x, y) es el piso bajo la silla.
        // g: 0 quieta, 1 da un trago, 2 se inclina hacia la mesa, 3 ríe echando la cabeza atrás.
        var skin = C(c.skin, P), hair = C(c.hair, P), top = C(c.top, P), leg = C([50, 52, 70], P);
        function px(cx, r, ww, hh, col) { rect(ctx, dir > 0 ? x + cx : x - cx - ww + 1, y - r, ww, hh, col); }
        var hx = g === 2 ? 1 : g === 3 ? -1 : 0, hy = g === 2 ? -1 : 0;
        px(0 + hx, 10 + hy, 3, 1, hair); px(0 + hx, 9 + hy, 1, 2, hair); px(1 + hx, 9 + hy, 2, 2, skin);
        px(0, 7, 3, 4, top);
        if (g === 1) { px(3, 7, 1, 2, top); px(3, 8, 1, 1, skin); px(4, 9, 1, 1, C([200, 60, 80], P)); }
        else { px(2, 5, 2, 1, top); px(3, 5, 1, 1, skin); }
        px(0, 3, 3, 1, leg); px(2, 2, 1, 2, leg); px(2, 0, 2, 1, C([40, 36, 44], P));
    }

    // Parejas del café (capa ambiental): platican, brindan, se ríen.
    function drawCafeCouples(ctx, w, P, t) {
        var pr = w.pr, open = P.hour >= 8 && P.hour < 23.5 && P.rain < 0.3;
        if (!open) return;
        for (var i = 0; i < pr.cafes.length; i++) {
            var c = pr.cafes[i], x = c.x, y = w.ground + 5;
            if (!c.pair) continue;
            var ga, gb;
            if (c.kiss > 0) { ga = 2; gb = 2; }
            else {
                var h = hash2(i, Math.floor(t / 3 + i * 0.5));
                ga = h < 0.5 ? 0 : h < 0.7 ? 1 : h < 0.85 ? 2 : 3;
                h = hash2(i + 40, Math.floor(t / 3.5 + i * 0.3));
                gb = h < 0.5 ? 0 : h < 0.7 ? 1 : h < 0.85 ? 2 : 3;
            }
            drawSeated(ctx, x - 6, y - 1, 1, c.a, P, ga);
            drawSeated(ctx, x + 6, y - 1, -1, c.b, P, gb);
            if (ga !== 1 && gb !== 1) rect(ctx, x - 1, y - 8, 1, 2, C([200, 60, 80], P));      // copa de vino
            rect(ctx, x + 1, y - 7, 1, 1, C([240, 240, 240], P));
        }
    }

    function drawCafe(ctx, w, c, P, open) {
        var x = c.x, y = w.ground + 5, wood = C([110, 74, 52], P), metal = C([60, 60, 70], P);
        // Mesa redonda y dos sillas.
        rect(ctx, x - 3, y - 6, 7, 1, C([236, 232, 222], P));
        rect(ctx, x, y - 5, 1, 5, metal);
        rect(ctx, x - 2, y, 5, 1, metal);
        rect(ctx, x - 8, y - 5, 1, 5, metal); rect(ctx, x - 8, y - 4, 3, 1, metal); rect(ctx, x - 6, y - 3, 1, 3, metal);
        rect(ctx, x + 8, y - 5, 1, 5, metal); rect(ctx, x + 6, y - 4, 3, 1, metal); rect(ctx, x + 6, y - 3, 1, 3, metal);
        // La pareja sentada se dibuja en la capa ambiental (drawCafeCouples) para que se mueva.
        if (open && P.hour < 19.5) {
            var pc = lit(c.par, P), pcC = css(pc), pcD = css(mul(pc, 0.8));
            rect(ctx, x, y - 22, 1, 16, metal);
            for (var r = 0; r < 4; r++) rect(ctx, x - 3 - r * 2, y - 24 + r, 7 + r * 4, 1, r === 3 ? pcD : pcC);
            ctx.fillStyle = pcD;
            for (var k = -9; k <= 9; k += 3) ctx.fillRect(x + k, y - 20, 2, 1);
        }
    }

    // Glicinas del primer plano: un tronco retorcido baja por el borde y una rama corre por arriba
    // con racimos morados que cuelgan.
    function drawWisteria(ctx, w, P, side, seed) {
        var R = rng(seed), W = w.W, span = Math.round(Math.min(W * 0.32, w.H * 0.5)), drop = Math.round(w.H * 0.42);
        function X(x) { return side < 0 ? x : W - 1 - x; }
        var vine = lit([92, 66, 50], P), vineC = css(vine), vineD = css(mul(vine, 0.7));
        var leaf = lit([88, 138, 70], P), leafC = css(leaf), leafD = css(mul(leaf, 0.72));
        var pa = css(lit([178, 134, 224], P)), pb = css(lit([146, 100, 204], P)), pc = css(lit([214, 186, 244], P)), pd = css(lit([118, 80, 176], P));
        var x, y, k;
        // Tronco por el borde y rama de arriba.
        for (y = 0; y < drop; y++) { var tx = Math.round(1 + Math.sin(y * 0.12) * 1.5); rect(ctx, X(tx), y, 1, 1, vineD); rect(ctx, X(tx + 1), y, 2, 1, vineC); }
        for (x = 0; x < span; x++) { var ty = Math.round(2 + Math.sin(x * 0.13) * 1.5 + x * 0.04); rect(ctx, X(x), ty, 1, 2, vineC); rect(ctx, X(x), ty + 2, 1, 1, vineD); }
        // Racimos colgando de la rama.
        for (x = 3; x < span; x += ri(R, 2, 4)) {
            var by = Math.round(4 + Math.sin(x * 0.13) * 1.5 + x * 0.04), len = Math.round(ri(R, 6, 16) * (1 - x / span * 0.55));
            rect(ctx, X(x - 1), by - 1, 3, 2, R() < 0.5 ? leafC : leafD);
            for (k = 0; k < len; k++) {
                var wd = k < len * 0.5 ? 2 : 1, col = k % 3 === 0 ? pc : (k % 3 === 1 ? pa : pb);
                if (k === len - 1) col = pd;
                rect(ctx, X(side < 0 ? x : x + wd - 1), by + k, wd, 1, col);
            }
            w.pr.bloom.push([X(x), by + len]);
        }
        // Racimos a lo largo del tronco.
        for (y = 8; y < drop - 6; y += ri(R, 5, 9)) {
            var bx = 3 + ri(R, 0, 2), len2 = ri(R, 4, 9);
            rect(ctx, X(bx - 1), y - 1, 3, 2, leafD);
            for (k = 0; k < len2; k++) rect(ctx, X(bx), y + k, 1, 1, k % 2 ? pa : pb);
            w.pr.bloom.push([X(bx), y + len2]);
        }
    }

    function drawCanalFront(ctx, w, P) {
        var B = w.pr.bridge, st = lit(STONE, P), stC = css(st), stD = css(mul(st, 0.82)), x;
        // Parapeto delantero del puente: tapa las piernas de quien cruza.
        for (x = B.x - B.half + 2; x < B.x + B.half - 1; x++) {
            var dt = deckTop(w, x);
            rect(ctx, x, dt - 4, 1, 1, stC);
            if (x % 2 === 0) rect(ctx, x, dt - 3, 1, 3, stD);
            rect(ctx, x, dt, 1, 2, css(lit([178, 104, 82], P)));
            rect(ctx, x, dt, 1, 1, stC);
        }
        if (P.snowCover > 0.2) for (x = B.x - B.half + 2; x < B.x + B.half - 1; x++) rect(ctx, x, deckTop(w, x) - 5, 1, 1, css(lit([238, 242, 250], P)));
        w.pr.bloom = [];
        for (var i = 0; i < w.pr.wist.length; i++) drawWisteria(ctx, w, P, w.pr.wist[i].side, w.pr.wist[i].seed);
    }

    // Postes de amarre, góndolas amarradas, ventanas que alguien tocó y velitas del café.
    function drawCanalAmbient(ctx, w, P, t) {
        var pr = w.pr, i, k, y;
        drawReflection(ctx, w, P, t, 0.85);
        // Postes de colores frente a los palacios.
        for (i = 0; i < pr.poles.length; i++) drawPole(ctx, pr.poles[i], P, t);
        // Góndolas tapadas, amarradas a la orilla de enfrente.
        for (i = 0; i < pr.moored.length; i++) {
            var m = pr.moored[i], mx = m.x, my = w.yP - 2, bob = Math.round(Math.sin(t * 1.3 + i) * 0.6);
            drawPole(ctx, { x: mx - 2, top: w.yP - 16, bot: w.yP + 1, col: m.col }, P, t);
            drawPole(ctx, { x: mx + 27, top: w.yP - 15, bot: w.yP + 1, col: m.col }, P, t);
            var hull = C([22, 22, 28], P), tarp = lit(m.tarp, P);
            rect(ctx, mx + 2, my + bob, 22, 2, hull);
            rect(ctx, mx, my - 1 + bob, 3, 1, hull); rect(ctx, mx + 23, my - 2 + bob, 2, 2, hull);
            rect(ctx, mx + 24, my - 5 + bob, 1, 3, C([200, 200, 210], P));
            rect(ctx, mx + 4, my - 2 + bob, 18, 2, css(tarp));
            rect(ctx, mx + 4, my - 2 + bob, 18, 1, css(mix(tarp, [255, 255, 255], 0.2)));
        }
        // Palacios tocados: enciende o apaga sus ventanas un rato.
        for (var key in pr.tog) {
            var tg = pr.tog[key], p = null;
            for (i = 0; i < pr.pal.length; i++) if (pr.pal[i].id === +key) p = pr.pal[i];
            if (!p) continue;
            for (k = 0; k < p.wins.length; k++) {
                var wi = p.wins[k], on = tg.on ? hash2(wi.id, 9) < 0.85 : false;
                glass(ctx, wi, winCol(wi, on, P));
                if (on && P.night > 0.3) { ctx.globalAlpha = 0.18; rect(ctx, wi.x - 1, wi.y - 1, wi.w + 2, wi.h + 2, "#ffd890"); ctx.globalAlpha = 1; }
            }
        }
        // Velitas en las mesas del café.
        if (P.night > 0.35 && P.rain < 0.3)
            for (i = 0; i < pr.cafes.length; i++) {
                var c = pr.cafes[i], f = hash2(i, Math.floor(t * (OPT.noFlash ? 0.5 : 4)));
                ctx.globalAlpha = 0.25;
                disc(ctx, c.x + 2, w.ground - 3, 3, "#ffb050");
                ctx.globalAlpha = 1;
                rect(ctx, c.x + 2, w.ground - 2, 1, 1, "#f0e8d8");
                rect(ctx, c.x + 2, w.ground - 3 - (f < 0.3 ? 1 : 0), 1, 1, f < 0.6 ? "#ffd060" : "#ffa030");
            }
        drawCafeCouples(ctx, w, P, t);
    }

    function drawPole(ctx, pl, P, t) {
        var a = css(lit(pl.col[0], P)), b = css(lit(pl.col[1], P));
        for (var y = pl.top; y < pl.bot; y++) rect(ctx, pl.x, y, 2, 1, Math.floor((y - pl.top) / 3) % 2 ? b : a);
        rect(ctx, pl.x, pl.top - 1, 2, 1, b);
        rect(ctx, pl.x + 1, pl.top, 1, pl.bot - pl.top, css(mul(lit(pl.col[1], P), 0.6)));
    }

    function stepCanal(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, pr = w.pr, i, p;
        for (i = 0; i < pr.cafes.length; i++) tickKiss(pr.cafes[i], dt);
        var B = pr.bridge;
        // Góndolas y algún taxi acuático.
        var nG = 0;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "pr_gondola") nG++;
        T.gondola -= dt;
        if (T.gondola <= 0) {
            T.gondola = 10 + R() * 18;
            if (nG < Math.max(2, Math.round(3 * W / 480)) && P.rain < 0.6) w.critters.push(makeGondola(w, R() < 0.5 ? 1 : -1, R));
        }
        T.taxi -= dt;
        if (T.taxi <= 0) {
            T.taxi = 40 + R() * 60;
            if (P.rain < 0.7 && hour >= 6.5 && hour < 23.5) {
                var td = R() < 0.5 ? 1 : -1;
                w.critters.push({ kind: "pr_taxi", x: td > 0 ? -20 : W + 20, y: w.yW + 22 + Math.floor(R() * 6), dir: td, speed: 20 + R() * 6, ph: 0, dist: 0 });
            }
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var g = w.critters[i];
            g.x += g.dir * g.speed * dt;
            g.dist += g.speed * dt;
            g.ph += dt;
            if (g.turn > 0) g.turn -= dt;
            if (g.kind === "pr_gondola" && g.couple && P.night > 0.3 && g.x > 0 && g.x < W) {
                g.noteT -= dt;
                if (g.noteT <= 0) { g.noteT = 1.2 + R() * 2; addFloater(w, g.x - g.dir * 9, g.y - 18, "note"); }
                if (R() < dt * 0.05) addFloater(w, g.x + g.dir * 2, g.y - 10);
            }
            if (g.x < -40 || g.x > W + 40) w.critters.splice(i, 1);
        }

        // Gente en la orilla lejana: camina y cruza el puente; algunas parejas se detienen arriba.
        var nF = 0;
        for (i = 0; i < w.people.length; i++) if (w.people[i].prFar) nF++;
        T.far -= dt;
        if (T.far <= 0) {
            T.far = (3 + R() * 6) / Math.max(busy(hour), 0.1);
            if (nF < Math.max(3, Math.round(5 * W / 480))) {
                var d = R() < 0.5 ? 1 : -1, x0 = d > 0 ? -8 : W + 8;
                if (R() < 0.4) { var a = spawnCouple(w, w.yF + 1, x0, d); a.prFar = a.prMate.prFar = true; }
                else { p = newPerson(w, x0, w.yF + 1, d, 6 + R() * 5, R() < 0.12); p.seed = Math.floor(R() * 1000); p.prFar = true; w.people.push(p); }
            }
        }
        for (i = 0; i < w.people.length; i++) {
            p = w.people[i];
            if (!p.prFar) continue;
            if (p.prPause > 0) {
                p.x -= p.dir * p.speed * dt;            // step() ya lo movió: lo regresa
                p.dist -= p.speed * dt;
                if (p.prMate) { p.prMate.x -= p.prMate.dir * p.prMate.speed * dt; p.prMate.dist -= p.prMate.speed * dt; }
                p.prPause -= dt;
                if (p.prPause <= 0) p.dir = p.prDir;
            } else if (p.prLead && p.prMate && !p.prPaused && Math.abs(p.x - B.x) < 2 && P.rain < 0.3) {
                p.prPaused = true;
                if (R() < 0.7) { p.prPause = 4 + R() * 5; p.prDir = p.dir; p.dir = -p.dir; addFloater(w, p.x - p.prDir * 2, p.y - 15); }
            }
            p.y = canalFeet(w, p.x);
        }
        // Las parejas de la orilla lejana caminan pegadas: la de atrás mira a su pareja si se detienen.
        for (i = 0; i < w.people.length; i++) {
            p = w.people[i];
            if (p.prFar && !p.prLead && p.prMate && p.prMate.prPause > 0) p.dir = p.prMate.prDir;
        }

        // Parejas paseando por la orilla de enfrente.
        T.couple -= dt;
        if (T.couple <= 0) {
            T.couple = 12 + R() * 18;
            if (busy(hour) > 0.3 && w.people.length < 26) {
                var cd2 = R() < 0.5 ? 1 : -1;
                spawnCouple(w, pick(R, w.lanes), cd2 > 0 ? -8 : W + 8, cd2);
            }
        }
        fixCouples(w);
        coupleHearts(w, dt);
        landPigeons(w, dt, P, 7);
        stepPetals(w, dt, Math.round(6 * Math.max(1, W / 480)));
        stepFloaters(w, dt);
        for (var key in pr.tog) { pr.tog[key].t -= dt; if (pr.tog[key].t <= 0) delete pr.tog[key]; }
    }

    // spawnCouple con dir 0: la dirección sale del lado por donde entra.
    function fixCouples(w) {
        for (var i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (p.dir === 0) {
                p.dir = p.x < 0 ? 1 : -1;
                if (p.prMate) { p.prMate.dir = p.dir; p.prMate.x = p.x - p.dir * 5; }
            }
        }
    }

    function drawGondola(ctx, g, P, t) {
        var x = Math.round(g.x), y = g.y, d = g.dir, night = P.night > 0.4;
        var hull = C([20, 20, 26], P), hullL = C([60, 60, 72], P), metal = C([214, 214, 224], P);
        function px(o, r, len, hh, col) { rect(ctx, d > 0 ? x + o : x - o - len + 1, y - r, len, hh, col); }
        // Estela y sombra.
        ctx.globalAlpha = 0.35;
        var wk = Math.floor(t * 3) % 2;
        for (var k = 0; k < 4; k++) px(-16 - k * 5 - wk, -2 - (k % 2), 3, 1, "#e8f0ff");
        ctx.globalAlpha = 0.3;
        px(-13, -1, 27, 1, css(mul(lit([20, 30, 40], P), 0.8)));
        ctx.globalAlpha = 1;
        // Casco en media luna con la proa alta y el hierro (ferro) de seis dientes.
        px(-12, 0, 25, 1, hull);
        px(-13, 1, 27, 1, hull);
        px(-14, 2, 3, 1, hull); px(12, 2, 3, 1, hull);
        px(-15, 3, 2, 1, hull); px(14, 3, 2, 1, hull);
        px(-16, 4, 2, 1, hull); px(15, 4, 2, 2, hull);
        px(-12, 1, 25, 1, hullL);
        px(16, 6, 1, 4, metal);
        for (k = 0; k < 3; k++) px(17, 6 + k, 1, 1, metal);
        px(17, 9, 1, 1, metal);
        // Asiento con cojín de terciopelo y la pareja.
        var cush = lit(g.cush, P);
        px(-2, 2, 9, 1, css(cush));
        px(-2, 3, 1, 2, C([200, 160, 70], P)); px(6, 3, 1, 2, C([200, 160, 70], P));
        if (g.couple) {
            var A = g.a, Bc = g.b;
            px(0, 6, 3, 4, C(A.top, P)); px(0, 8, 3, 2, C(A.skin, P)); px(0, 9, 3, 1, C(A.hair, P)); px(0, 8, 1, 1, C(A.hair, P));
            px(3, 5, 3, 3, C(Bc.top, P)); px(3, 7, 3, 2, C(Bc.skin, P)); px(3, 8, 3, 1, C(Bc.hair, P)); px(5, 7, 1, 2, C(Bc.hair, P));
        }
        // Farolito de la proa de noche.
        if (night) {
            px(10, 4, 1, 3, C([60, 50, 40], P));
            px(10, 5, 1, 1, "#ffe3a0");
            ctx.globalAlpha = 0.25;
            px(8, 7, 5, 5, "#ffd890");
            ctx.globalAlpha = 1;
        }
        // Gondolero de pie en la popa, camisa a rayas, sombrero de paja y remo.
        var sx = -11, sh = lit(g.shirt, P), wht = C([240, 240, 240], P), skin = C([214, 160, 120], P);
        px(sx, 5, 2, 4, C([30, 30, 36], P));                     // piernas
        px(sx, 6, 3, 1, C([30, 30, 36], P));
        for (k = 0; k < 5; k++) px(sx, 7 + k, 3, 1, k % 2 ? css(sh) : wht);
        px(sx, 12, 3, 2, skin);
        px(sx - 1, 14, 5, 1, C([226, 196, 110], P));             // sombrero
        px(sx, 15, 3, 1, C([226, 196, 110], P));
        px(sx, 14, 3, 1, css(sh));
        // Remo: el brazo empuja y el remo barre hacia atrás.
        var f = (Math.sin(g.ph * 1.6) + 1) / 2, hx = sx + 3 + Math.round(f * 2);
        px(sx + 3, 10, Math.max(1, hx - sx - 2), 1, skin);
        var bx = hx - 10 - Math.round(f * 3);
        for (k = 0; k <= 10; k++) {
            var ox = Math.round(hx + (bx - hx) * k / 10), oy = Math.round(10 - k * 1.2);
            px(ox, oy, 1, 1, C([150, 110, 70], P));
        }
        if (g.turn > 0) {
            ctx.globalAlpha = 0.6;
            px(bx - 2, -1, 5, 1, "#e8f0ff");
            ctx.globalAlpha = 1;
        }
    }

    function drawTaxi(ctx, b, P, t) {
        var x = Math.round(b.x), y = b.y, d = b.dir;
        function px(o, r, len, hh, col) { rect(ctx, d > 0 ? x + o : x - o - len + 1, y - r, len, hh, col); }
        var wood = lit([150, 92, 52], P), woodC = css(wood), woodL = css(mix(wood, [255, 230, 190], 0.3)), white = C([236, 236, 236], P);
        ctx.globalAlpha = 0.5;
        var wk = Math.floor(t * 6) % 2;
        for (var k = 0; k < 6; k++) px(-12 - k * 4 - wk, -1 - (k % 2), 4, 1, "#f0f6ff");
        px(9, -1, 4, 1, "#f0f6ff");
        ctx.globalAlpha = 1;
        px(-10, 0, 21, 2, woodC);
        px(-9, 2, 21, 1, woodL);
        px(11, 2, 2, 1, woodC);
        px(-5, 3, 10, 3, white);
        px(-4, 4, 3, 1, P.night > 0.4 ? "#ffe2a0" : C([90, 120, 160], P));
        px(0, 4, 3, 1, P.night > 0.4 ? "#ffe2a0" : C([90, 120, 160], P));
        px(-9, 3, 2, 2, C([40, 40, 48], P));
        if (P.night > 0.4) { px(12, 2, 1, 1, "#fff4c0"); px(-10, 2, 1, 1, "#ff4040"); }
    }

    function drawCanalLife(ctx, w, P, t) {
        drawPetals(ctx, w, P);
        drawFloaters(ctx, w, P);
    }

    function pokeCanal(w, x, y) {
        var i, pr = w.pr, R = Math.random;
        // Góndola: cambia de rumbo con un golpe de remo.
        for (i = 0; i < w.critters.length; i++) {
            var g = w.critters[i];
            if (Math.abs(x - g.x) < 17 && y > g.y - 16 && y < g.y + 3) {
                g.dir = -g.dir; g.turn = 0.8;
                if (g.couple) addFloater(w, g.x, g.y - 12);
                return "gondola";
            }
        }
        // Pareja del café: se acercan y sueltan un corazón.
        for (i = 0; i < pr.cafes.length; i++) {
            var cf = pr.cafes[i];
            if (cf.pair && Math.abs(x - cf.x) < 11 && y > w.ground - 8 && y < w.ground + 7) {
                cf.kiss = 2.5;
                addFloater(w, cf.x, w.ground - 8);
                return "couple";
            }
        }
        // Un palacio: se encienden (o apagan) sus ventanas.
        if (y < w.yF && y >= w.sky[clamp(Math.round(x), 0, w.W - 1)]) {
            for (i = 0; i < pr.pal.length; i++) {
                var p = pr.pal[i];
                if (x >= p.x && x < p.x + p.w && y >= p.top) {
                    var cur = pr.tog[p.id];
                    var on = cur ? !cur.on : !(w.hour >= 19 || w.hour < 6.5);
                    pr.tog[p.id] = { on: on, t: 25 };
                    return "palazzo";
                }
            }
        }
        // Glicinas: una lluvia de pétalos morados.
        for (i = 0; i < pr.bloom.length; i++) {
            var b = pr.bloom[i];
            if (Math.abs(b[0] - x) < 6 && Math.abs(b[1] - y) < 10) {
                for (var k = 0; k < 10; k++) { var bb = pr.bloom[Math.floor(R() * pr.bloom.length)]; spawnPetal(w, bb[0], bb[1], true); }
                return "wisteria";
            }
        }
        return null;
    }

    CRITTERS.pr_gondola = drawGondola;
    CRITTERS.pr_taxi = drawTaxi;

    SCENES.canal = { create: createCanal, draw: drawCanal, front: drawCanalFront, ambient: drawCanalAmbient,
        step: stepCanal, life: drawCanalLife, poke: pokeCanal };

    // =====================================================================
    // ---------- escena: paseo de cerezos ----------
    // Lago tranquilo con reflejos ondulantes, monte nevado y pagoda de tres pisos al fondo,
    // puerta torii bermellón sobre el agua, muelle de madera con banca y pareja mirando el lago,
    // paseo de cerezos en flor con pétalos que caen al viento, faroles de piedra (tōrō) y
    // guirnalda de farolillos de papel, cisnes, barcas con enamorados, carpas koi y farolillos
    // flotantes de noche.

    var SAKURA = [[255, 238, 245], [252, 206, 224], [240, 168, 200], [212, 130, 170], [164, 94, 138]];
    var BARK = [98, 66, 60];
    var BARK_L = [132, 94, 82];
    var BARK_D = [64, 42, 40];
    var VERMIL = [206, 74, 62];

    function makeSakuraTree(R, x, baseY, h, lean, hero) {
        var puffs = [], i;
        var sc = clamp(h / 76, 0.78, 1.45);
        var topX = x + Math.round(lean * h * 0.42), topY = baseY - h;
        var np = hero ? 8 : ri(R, 4, 6);
        for (i = 0; i < np; i++) {
            var a = (i / np) * Math.PI * 2 + R() * 0.6;
            var dist = (hero ? 0.32 : 0.24) * h * (0.35 + R() * 0.7);
            var rx = Math.round(((hero ? 11 : 8) + R() * (hero ? 8 : 5)) * sc);
            var ry = Math.round(rx * (0.55 + R() * 0.22));
            puffs.push({ dx: Math.round(Math.cos(a) * dist * 1.2 + lean * 4), dy: Math.round(Math.sin(a) * dist * 0.6),
                rx: rx, ry: ry, seed: ri(R, 1, 9999) });
        }
        // Copa central alta para buena silueta.
        puffs.push({ dx: Math.round(lean * 2), dy: -Math.round(h * 0.12), rx: Math.round((hero ? 16 : 11) * sc), ry: Math.round((hero ? 10 : 7) * sc), seed: ri(R, 1, 9999) });
        return { x: x, y: baseY, topX: topX, topY: topY, h: h, lean: lean, hero: !!hero, puffs: puffs, seed: ri(R, 1, 9999) };
    }

    function drawSakuraPuffs(ctx, cx, cy, puffs, P, scale) {
        var s = scale || 1, sc = P.snowCover;
        var c0 = C(SAKURA[0], P), c1 = C(SAKURA[1], P), c2 = C(SAKURA[2], P), c3 = C(SAKURA[3], P), c4 = C(SAKURA[4], P);
        var snow = C([242, 244, 252], P);
        var i, k, p;
        // Sombra inferior de toda la copa.
        for (i = 0; i < puffs.length; i++) {
            p = puffs[i];
            ell(ctx, cx + p.dx * s, cy + p.dy * s + 2, Math.max(2, Math.round(p.rx * s)), Math.max(2, Math.round(p.ry * s)), c4);
        }
        // Cuerpo rosa medio.
        for (i = 0; i < puffs.length; i++) {
            p = puffs[i];
            ell(ctx, cx + p.dx * s, cy + p.dy * s, Math.max(2, Math.round(p.rx * s)), Math.max(2, Math.round(p.ry * s)), c3);
            ell(ctx, cx + p.dx * s - 1, cy + p.dy * s - 1, Math.max(2, Math.round(p.rx * s * 0.85)), Math.max(2, Math.round(p.ry * s * 0.82)), c2);
        }
        // Luz superior y tramado de pétalos.
        for (i = 0; i < puffs.length; i++) {
            p = puffs[i];
            var px0 = Math.round(cx + p.dx * s), py0 = Math.round(cy + p.dy * s);
            var rx = Math.max(2, Math.round(p.rx * s)), ry = Math.max(2, Math.round(p.ry * s));
            ell(ctx, px0 - Math.round(rx * 0.18), py0 - Math.round(ry * 0.25), Math.max(2, Math.round(rx * 0.58)), Math.max(1, Math.round(ry * 0.52)), c1);
            ell(ctx, px0 - Math.round(rx * 0.24), py0 - Math.round(ry * 0.36), Math.max(1, Math.round(rx * 0.32)), Math.max(1, Math.round(ry * 0.28)), c0);
            if (sc > 0.25) ell(ctx, px0, py0 - Math.round(ry * 0.55), Math.max(2, Math.round(rx * 0.65)), Math.max(1, Math.round(ry * 0.3 * sc)), snow);
            var dots = Math.max(4, Math.round(rx * ry / 10));
            for (k = 0; k < dots; k++) {
                var dx = Math.round((hash2(p.seed, k * 2) * 2 - 1) * rx * 0.85);
                var dy = Math.round((hash2(p.seed, k * 2 + 1) * 2 - 1) * ry * 0.85);
                if (dx * dx / (rx * rx) + dy * dy / (ry * ry) <= 0.92)
                    rect(ctx, px0 + dx, py0 + dy, 1, 1, dy < 0 ? (k % 2 ? c0 : c1) : (k % 3 ? c3 : c4));
            }
        }
    }

    function drawSakuraTree(ctx, T, P) {
        var bx = T.x, by = T.y, tx = T.topX, ty = T.topY;
        var bk = C(BARK, P), bkL = C(BARK_L, P), bkD = C(BARK_D, P);
        var mx = Math.round((bx + tx) * 0.5 - T.lean * 2), my = Math.round((by + ty) * 0.52);
        var thick = T.hero ? 4 : 3;
        // Raíces y tronco retorcido con luz a la izquierda.
        rect(ctx, bx - 2, by - 2, thick + 3, 3, bkD);
        pixLine(ctx, bx, by, mx, my, bk, thick);
        pixLine(ctx, mx, my, tx, ty + 3, bk, Math.max(2, thick - 1));
        pixLine(ctx, bx - 1, by - 1, mx - 1, my, bkL, 1);
        pixLine(ctx, mx - 1, my, tx - 1, ty + 4, bkL, 1);
        pixLine(ctx, bx + thick - 1, by - 1, mx + thick - 2, my, bkD, 1);
        // Ramas secundarias hacia los costados.
        var br1x = tx + (T.hero ? 20 : 10) * (T.lean >= 0 ? 1 : -1), br1y = ty + Math.round(T.h * 0.2);
        var br2x = mx - (T.hero ? 14 : 8) * (T.lean >= 0 ? 1 : -1), br2y = ty + Math.round(T.h * 0.14);
        pixLine(ctx, mx, my, br1x, br1y, bk, 2);
        pixLine(ctx, mx, my, br2x, br2y, bk, 2);
        if (T.hero) pixLine(ctx, tx, ty + 5, tx + 26, ty + 10, bk, 2);
        drawSakuraPuffs(ctx, tx, ty, T.puffs, P, 1);
    }

    function drawStoneLantern(ctx, L0, P, boost) {
        var x = L0.x, y = L0.y, st = lit([194, 188, 182], P), stC = css(st), stD = css(mul(st, 0.76)), cap = C([138, 134, 140], P);
        var on = P.night > 0.3 || boost > 0;
        // Pedestal, fuste, caja de fuego y tejado de piedra (tōrō).
        rect(ctx, x - 3, y - 2, 7, 2, stD);
        rect(ctx, x - 2, y - 3, 5, 1, stC);
        rect(ctx, x - 1, y - 10, 3, 7, stC);
        rect(ctx, x + 1, y - 10, 1, 7, stD);
        rect(ctx, x - 3, y - 11, 7, 1, stC);
        rect(ctx, x - 2, y - 15, 5, 4, stD);
        rect(ctx, x - 1, y - 14, 3, 3, on ? "#ffe098" : C([80, 74, 76], P));
        rect(ctx, x - 4, y - 16, 9, 1, cap);
        rect(ctx, x - 3, y - 17, 7, 1, cap);
        rect(ctx, x - 2, y - 18, 5, 1, cap);
        rect(ctx, x, y - 19, 1, 1, cap);
        if (P.snowCover > 0.15) rect(ctx, x - 3, y - 18, 7, 1, C([240, 244, 252], P));
    }

    function createCerezos(W, H, seed, opts) {
        var R = rng(seed || 17), i, x, y;
        var w = baseWorld(W, H, opts, "cerezos");
        w.noGulls = true; w.noBoats = true;
        w.yW = Math.round(H * 0.54);
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.78);
        w.wBot = w.yP;
        w.ground = w.yP + 2;
        w.hero = Math.round(W * (0.47 + R() * 0.06));
        w.span = [0.12, 0.88];
        var pr = w.pr;

        // Monte nevado lejano (estilo Fuji), ligeramente a la derecha del centro.
        var mtX = Math.round(clamp(w.hero + W * (0.14 + R() * 0.05), W * 0.56, W * 0.84));
        pr.mt = { x: mtX, top: Math.round(H * (0.16 + R() * 0.04)), half: Math.round(Math.max(58, W * (0.19 + R() * 0.03))), seed: ri(R, 1, 9999) };

        // Dos cordilleras suaves cubiertas de bosques y manchas de cerezos.
        pr.hills = [
            makeRidge(R, W, w.yW, H * 0.14, H * 0.05, Math.round(W / 110) + 2, 0.3, 1.1),
            makeRidge(R, W, w.yW, H * 0.08, H * 0.025, Math.round(W / 80) + 2, 0.25, 0.8)
        ];
        pr.hillBlooms = [];
        for (i = 0; i < Math.round(W / 16); i++) {
            var bx = ri(R, 4, W - 5), layer = R() < 0.55 ? 1 : 0;
            pr.hillBlooms.push({ x: bx, y: pr.hills[layer][bx] + ri(R, 1, 6), r: ri(R, 2, 5), layer: layer, c: ri(R, 1, 3) });
        }

        // Pagoda de tres pisos sobre la colina derecha.
        var pgX = Math.round(clamp(w.hero + W * (0.28 + R() * 0.06), W * 0.72, W - 20));
        pr.pagoda = { x: pgX, y: pr.hills[1][clamp(pgX, 0, W - 1)] + 2 };

        // Muelle de madera que entra al lago desde la orilla izquierda-centro hacia el héroe.
        var pX0 = Math.round(Math.max(18, w.hero - Math.max(66, W * 0.19)));
        var pX1 = Math.round(Math.min(W - 44, w.hero + Math.max(18, W * 0.05)));
        var pY = Math.round(w.yW + (w.yP - w.yW) * 0.48);
        pr.pier = {
            x0: pX0, x1: pX1, y: pY,
            benchX: pX1 - 22,
            pairA: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: [66, 86, 138] },
            pairB: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: [236, 140, 166] }
        };

        // Puerta Torii bermellón erguida en el agua tranquila, más allá del muelle.
        var tX = Math.round(clamp(pX1 + Math.max(28, W * 0.08), pX1 + 24, W - 26));
        pr.torii = { x: tX, y: Math.round(w.yW + (w.yP - w.yW) * 0.30) };

        // Paseo empedrado a lo largo de toda la orilla de enfrente.
        pr.pathY = w.ground + 5;
        pr.stones = [];
        for (x = ri(R, 8, 16); x < W - 4; x += ri(R, 14, 22))
            pr.stones.push({ x: x, y: pr.pathY + ri(R, 1, 4), rx: ri(R, 4, 6), ry: 2 });

        // Cerezos en flor a lo largo del paseo (árbol héroe inclinado sobre el muelle + avenida completa).
        pr.sakura = [];
        var heroTreeX = Math.max(24, pX0 - 6);
        var heroTreeH = Math.round(clamp(H * 0.29, 58, 108));
        pr.sakura.push(makeSakuraTree(R, heroTreeX, w.yP + 3, heroTreeH, 0.72, true));
        // Árboles a la izquierda y derecha para densidad en cualquier franja vertical.
        var treeXs = [];
        for (x = heroTreeX - ri(R, 44, 62); x > -12; x -= ri(R, 42, 66)) treeXs.push(x);
        for (x = pX1 + ri(R, 30, 48); x < W + 12; x += ri(R, 44, 70)) {
            if (Math.abs(x - pr.torii.x) < 16) x += 18;
            treeXs.push(x);
        }
        // Un cerezo secundario más pequeño en el extremo izquierdo si quedó hueco.
        if (heroTreeX > 52 && treeXs.length === 0) treeXs.push(Math.round(heroTreeX * 0.4));
        for (i = 0; i < treeXs.length; i++) {
            var th = Math.round(clamp(H * (0.18 + R() * 0.08), 38, 78));
            pr.sakura.push(makeSakuraTree(R, treeXs[i], w.yP + ri(R, 2, 5), th, (R() - 0.5) * 0.55, false));
        }

        // Guirnalda de farolillos de papel del cerezo héroe al extremo del muelle.
        var hT = pr.sakura[0];
        pr.garland = { x0: hT.topX + 18, y0: hT.topY + 12, x1: pX1 - 3, y1: pY - 9, n: 7 };

        // Faroles de piedra (tōrō) a lo largo del paseo y en la entrada del muelle.
        pr.toros = [{ x: Math.max(10, pX0 - 15), y: w.yP + 5, boost: 0 }];
        for (x = ri(R, 22, 42); x < W - 12; x += ri(R, 74, 108)) {
            if (Math.abs(x - pr.toros[0].x) < 28) continue;
            if (x > pX0 - 8 && x < pX0 + 14) continue;
            pr.toros.push({ x: x, y: w.yP + ri(R, 4, 7), boost: 0 });
        }

        // Pétalos caídos fijos sobre el pasto y el sendero.
        pr.groundPetals = [];
        for (i = 0; i < Math.round(W * 0.35); i++)
            pr.groundPetals.push({ x: ri(R, 0, W - 1), y: ri(R, w.ground + 1, H - 2), c: ri(R, 0, 2) });

        // Ramas de cerezo en las esquinas superiores (primer plano) e iris/juncos abajo.
        pr.fgBranches = [
            { side: -1, y0: Math.round(H * 0.08), span: Math.round(Math.min(W * 0.25, H * 0.44)), seed: ri(R, 1, 9999) },
            { side: 1, y0: Math.round(H * 0.05), span: Math.round(Math.min(W * 0.22, H * 0.38)), seed: ri(R, 1, 9999) }
        ];
        pr.irises = [];
        var irisEnd = Math.min(Math.round(W * 0.22), pX0 - 6);
        for (x = 8; x < irisEnd; x += ri(R, 10, 18)) pr.irises.push({ x: x, h: ri(R, 12, 20), col: R() < 0.5 ? [136, 102, 214] : [112, 86, 198] });
        pr.reeds = [];
        for (x = Math.round(W * 0.84); x < W - 2; x += ri(R, 4, 7)) pr.reeds.push({ x: x, h: ri(R, 14, 28), lean: ri(R, -2, 2), cat: R() < 0.45 });

        // Puntos de floración para la caída de pétalos (listos desde el inicio de la simulación).
        for (i = 0; i < pr.sakura.length; i++) {
            var st0 = pr.sakura[i];
            for (var k = 0; k < st0.puffs.length; k++) {
                pr.bloom.push([st0.topX + st0.puffs[k].dx, st0.topY + st0.puffs[k].dy + Math.round(st0.puffs[k].ry * 0.5)]);
            }
        }
        for (i = 0; i < pr.fgBranches.length; i++) {
            var fb = pr.fgBranches[i];
            for (x = 6; x < fb.span; x += 12) pr.bloom.push([fb.side < 0 ? x : W - 1 - x, fb.y0 + 8 + Math.round(x * 0.1)]);
        }

        // Carriles del paseo.
        w.lanes = [];
        for (y = pr.pathY + 6; y < H - 2; y += 5) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        // Silueta contra el cielo: monte nevado, colinas, pagoda y torii.
        w.sky = [];
        for (x = 0; x < W; x++) {
            var sy = Math.min(pr.hills[0][x], pr.hills[1][x]);
            var u = Math.abs(x - pr.mt.x) / pr.mt.half;
            if (u < 1) {
                var my = Math.round(pr.mt.top + (w.yW - pr.mt.top) * Math.pow(u, 1.35));
                if (my < sy) sy = my;
            }
            w.sky.push(sy);
        }
        for (x = pr.pagoda.x - 10; x <= pr.pagoda.x + 10; x++) {
            if (x >= 0 && x < W) w.sky[x] = Math.min(w.sky[x], pr.pagoda.y - (Math.abs(x - pr.pagoda.x) <= 2 ? 32 : 24));
        }

        genSky(w, R);
        w.waterLines = [];
        for (y = w.yW + 2; y < w.yP - 1; y += 2)
            for (i = 0; i < Math.round(W / 28); i++) w.waterLines.push({ x: ri(R, 0, W - 1), y: y, len: ri(R, 3, 12), light: R() < 0.5 });

        initLife(w, R);
        w.crowd = 10;
        w.critters = [];
        w.timers.couple = 5;
        w.timers.pierWalk = 4;
        w.timers.rowboat = 16;
        w.timers.wLantern = 3;
        w.timers.prPigeon = 10;
        pr.petalCols = [SAKURA[0], SAKURA[1], SAKURA[2], [255, 246, 250]];
        pr.wind = 4.5;
        pr.petalFloor = function (px, py, Rr) {
            return Rr() < 0.48 ? w.yW + 4 + Rr() * (w.yP - w.yW - 6) : w.ground + Rr() * (w.H - w.ground - 2);
        };
        pr.petalWater = function (px, fl) { return fl < w.yP; };
        pr.wLanterns = [];
        pr.chimes = [];
        pr.garlandBoost = 0;

        // Pétalos iniciales ya cayendo y flotando.
        for (i = 0; i < Math.round(12 * Math.max(1, W / 480)); i++) {
            var b0 = pr.bloom[Math.floor(R() * pr.bloom.length)];
            if (b0) {
                spawnPetal(w, b0[0] + (R() - 0.5) * 40, b0[1] + R() * (w.yP - b0[1]), false);
            }
        }

        // Pareja de cisnes nadando en el lago abierto a la derecha del muelle.
        var swMin = Math.min(W - 34, pX1 + 14), swMax = W - 16;
        var swY = Math.round(w.yW + (w.yP - w.yW) * 0.62);
        var swMid = Math.round((swMin + swMax) * 0.5);
        w.critters.push({ kind: "pr_swan", x: swMid - 9, y: swY, dir: 1, speed: 2.2, minX: swMin, maxX: swMax, ph: 0.4, kiss: 0, mate: 1, heartT: 3 });
        w.critters.push({ kind: "pr_swan", x: swMid + 9, y: swY + 1, dir: -1, speed: 2.0, minX: swMin, maxX: swMax, ph: 2.1, kiss: 0, mate: 0, heartT: 5 });

        // Una barquita de remos ya surcando la franja delantera del lago.
        var rbY = Math.round(pY + (w.yP - pY) * 0.62);
        w.critters.push(makeRowboat(w, R() < 0.5 ? 1 : -1, R, Math.round(W * (0.55 + R() * 0.25)), rbY));
        return w;
    }

    function makeRowboat(w, dir, R, x, y) {
        return {
            kind: "pr_rowboat", x: x !== undefined ? x : (dir > 0 ? -20 : w.W + 20), y: y, dir: dir,
            speed: 3.5 + R() * 2, ph: R() * 6, turn: 0,
            a: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) },
            b: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) }
        };
    }

    function drawCerezosAbove(ctx, w, P, collect) {
        var W = w.W, yW = w.yW, pr = w.pr, i, x, y, k;
        // Monte nevado lejano con casquete de nieve irregular y bruma.
        var M = pr.mt;
        var rockL = mix(lit([156, 154, 196], P), P.haze, 0.36), rockR = mix(lit([122, 120, 168], P), P.haze, 0.36);
        var snowL = mix(lit([248, 246, 252], P), P.haze, 0.22), snowR = mix(lit([204, 206, 230], P), P.haze, 0.28);
        var snowLine = M.top + Math.round((yW - M.top) * 0.34);
        for (x = Math.max(0, M.x - M.half); x < Math.min(W, M.x + M.half); x++) {
            var u = Math.abs(x - M.x) / M.half;
            if (u >= 1) continue;
            var top = Math.round(M.top + (yW - M.top) * Math.pow(u, 1.35) + (hash2(x, M.seed) - 0.5) * 1.6);
            var sl = snowLine + Math.round(Math.abs(x - M.x) * 0.22 + Math.sin(x * 0.35 + M.seed) * 3);
            var left = x < M.x;
            if (top < sl) rect(ctx, x, top, 1, Math.min(yW, sl) - top, css(left ? snowL : snowR));
            if (sl < yW) rect(ctx, x, Math.max(top, sl), 1, yW - Math.max(top, sl), css(left ? rockL : rockR));
        }

        // Colinas lejanas y manchas de cerezos.
        var hillCols = [
            [mix(lit([136, 152, 178], P), P.haze, 0.42), mix(lit([112, 128, 160], P), P.haze, 0.42)],
            [mix(lit([108, 138, 134], P), P.haze, 0.24), mix(lit([84, 114, 118], P), P.haze, 0.24)]
        ];
        var sc = P.snowCover;
        for (var l = 0; l < 2; l++) {
            var R0 = pr.hills[l], cL = hillCols[l][0], cR = hillCols[l][1];
            if (sc > 0.2) { cL = mix(cL, lit([236, 240, 250], P), sc * 0.45); cR = mix(cR, lit([216, 224, 240], P), sc * 0.45); }
            for (x = 0; x < W; x++) rect(ctx, x, R0[x], 1, yW - R0[x], css(R0.face[x] > 0 ? cL : cR));
            for (i = 0; i < pr.hillBlooms.length; i++) {
                var hb = pr.hillBlooms[i];
                if (hb.layer !== l) continue;
                var hcol = mix(lit(SAKURA[hb.c], P), P.haze, l === 0 ? 0.44 : 0.26);
                ell(ctx, hb.x, hb.y, hb.r, Math.max(1, Math.round(hb.r * 0.6)), css(hcol));
            }
        }

        // Pagoda de tres pisos.
        var pg = pr.pagoda, verm = css(mix(lit(VERMIL, P), P.haze, 0.22)), roof = css(mix(lit([66, 72, 98], P), P.haze, 0.22));
        var pWin = P.night > 0.3 ? "#ffd288" : css(mix(lit([56, 48, 60], P), P.haze, 0.25));
        for (k = 0; k < 3; k++) {
            var tw = 14 - k * 3, ty = pg.y - k * 8;
            rect(ctx, pg.x - Math.floor(tw / 2) + 1, ty - 6, tw - 2, 6, verm);
            rect(ctx, pg.x - 1, ty - 5, 2, 3, pWin);
            // Tejado curvo con aleros levantados.
            rect(ctx, pg.x - Math.floor(tw / 2) - 2, ty - 7, tw + 4, 2, roof);
            rect(ctx, pg.x - Math.floor(tw / 2) - 3, ty - 8, 2, 1, roof);
            rect(ctx, pg.x + Math.floor(tw / 2) + 2, ty - 8, 2, 1, roof);
            rect(ctx, pg.x - Math.floor(tw / 2) + 1, ty - 9, tw - 2, 2, roof);
            if (sc > 0.2) rect(ctx, pg.x - Math.floor(tw / 2) - 1, ty - 9, tw + 2, 1, F([240, 244, 252], P, 0.22));
        }
        rect(ctx, pg.x, pg.y - 32, 1, 9, roof);
        rect(ctx, pg.x - 1, pg.y - 29, 3, 1, C([230, 190, 90], P));
        if (P.night > 0.3) {
            glow(ctx, pg.x, pg.y - 12, 8, "#ffc878", 0.32);
            if (collect) w.refl.push({ x: pg.x - 2, y: 2 * w.axis + 1 - (pg.y - 12), w: 4, col: "#ffd288" });
        }

        if (P.fog > 0.02) fogUp(ctx, w, P, yW, Math.round(yW * 0.65), 0.48);
    }

    function drawTorii(ctx, w, P) {
        var T = w.pr.torii, x = T.x, y = T.y;
        var v = lit(VERMIL, P), vC = css(v), vD = css(mul(v, 0.72)), cap = C([46, 46, 58], P);
        // Reflejo tenue bajo los pilares en el agua.
        ctx.globalAlpha = 0.28;
        rect(ctx, x - 8, y + 1, 2, 10, vD);
        rect(ctx, x + 7, y + 1, 2, 10, vD);
        rect(ctx, x - 11, y + 8, 23, 2, vD);
        ctx.globalAlpha = 1;
        // Pilares (hashira) con bases oscuras en el agua.
        rect(ctx, x - 8, y - 16, 2, 17, vC); rect(ctx, x - 7, y - 16, 1, 17, vD);
        rect(ctx, x + 7, y - 16, 2, 17, vC); rect(ctx, x + 8, y - 16, 1, 17, vD);
        rect(ctx, x - 9, y - 2, 4, 3, cap); rect(ctx, x + 6, y - 2, 4, 3, cap);
        // Travesaño inferior (nuki) y tablilla central.
        rect(ctx, x - 11, y - 13, 23, 2, vC);
        rect(ctx, x - 1, y - 16, 3, 4, cap);
        rect(ctx, x, y - 15, 1, 2, C([232, 196, 100], P));
        // Viga superior curva (kasagi) con remates levantados.
        rect(ctx, x - 12, y - 17, 25, 2, vC);
        rect(ctx, x - 13, y - 18, 27, 1, cap);
        rect(ctx, x - 14, y - 19, 3, 1, cap);
        rect(ctx, x + 12, y - 19, 3, 1, cap);
        if (P.snowCover > 0.15) rect(ctx, x - 12, y - 19, 25, 1, C([242, 244, 252], P));
        // Pequeño farolito ceremonial colgado del torii de noche.
        if (P.night > 0.35) {
            rect(ctx, x, y - 11, 1, 2, "#ffe29c");
            glow(ctx, x, y - 10, 4, "#ffd080", 0.3);
        }
    }

    function drawPier(ctx, w, P) {
        var pr = w.pr, B = pr.pier, x, y, k;
        var wd = lit([164, 118, 82], P), wdC = css(wd), wdL = css(mix(wd, [255, 232, 200], 0.25)), wdD = css(mul(wd, 0.68));
        var pil = C([98, 70, 54], P), pilD = C([70, 50, 40], P), rope = C([214, 194, 158], P);
        // Pilotes bajando al agua y su reflejo.
        for (x = B.x0 + 4; x <= B.x1 - 2; x += 18) {
            rect(ctx, x, B.y + 4, 3, 10, pil);
            rect(ctx, x + 2, B.y + 4, 1, 10, pilD);
            ctx.globalAlpha = 0.28;
            for (y = B.y + 15; y < Math.min(w.yP - 1, B.y + 24); y += 2) rect(ctx, x + ((y >> 1) % 2 ? 1 : -1), y, 3, 1, pilD);
            ctx.globalAlpha = 1;
        }
        // Barandal trasero de madera y cuerda (la gente pasa por delante).
        for (x = B.x0 + 6; x <= B.x1 - 4; x += 26) {
            rect(ctx, x, B.y - 8, 2, 8, pil);
            rect(ctx, x, B.y - 9, 2, 1, wdL);
        }
        for (x = B.x0 + 6; x < B.x1 - 4; x++) {
            var u = ((x - (B.x0 + 6)) % 26) / 26;
            rect(ctx, x, B.y - 7 + Math.round(2.5 * 4 * u * (1 - u)), 1, 1, rope);
        }
        // Tablero de tablas de madera.
        for (x = B.x0; x <= B.x1; x++) {
            rect(ctx, x, B.y, 1, 4, (Math.floor((x - B.x0) / 5) % 2) ? wdC : wdD);
            rect(ctx, x, B.y, 1, 1, wdL);
            rect(ctx, x, B.y + 3, 1, 1, pilD);
        }
        if (P.snowCover > 0.18) rect(ctx, B.x0, B.y - 1, B.x1 - B.x0 + 1, 1, C([240, 244, 252], P));
        // Banca al final del muelle con pareja sentada mirando el lago.
        var bx = B.benchX;
        rect(ctx, bx - 9, B.y - 4, 19, 2, wdC);
        rect(ctx, bx - 9, B.y - 4, 19, 1, wdL);
        rect(ctx, bx - 7, B.y - 2, 2, 2, pilD);
        rect(ctx, bx + 6, B.y - 2, 2, 2, pilD);
        // (La pareja se dibuja en drawCerezosAmbient para que se mueva.)
        // Cable de la guirnalda de farolillos de papel.
        var G = pr.garland, wire = C([62, 50, 56], P);
        for (k = 0; k <= 40; k++) {
            var t0 = k / 40;
            var gx = Math.round(G.x0 + (G.x1 - G.x0) * t0);
            var gy = Math.round(G.y0 + (G.y1 - G.y0) * t0 + 9 * 4 * t0 * (1 - t0));
            rect(ctx, gx, gy, 1, 1, wire);
        }
    }

    function drawCerezos(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, yP = w.yP, pr = w.pr, i, x, y;
        ctx.clearRect(0, 0, W, H);
        w.refl = [];
        // Agua del lago: tonos azul-lavanda reflejando el cielo.
        pr.waterC = mix(P.water, [118, 152, 204], 0.34 * P.amb);
        pr.waterD = mix(P.waterDeep, [64, 96, 156], 0.32 * P.amb);
        drawCerezosAbove(ctx, w, P, true);
        for (y = yW; y < yP; y += 2) rect(ctx, 0, y, W, 2, css(mix(pr.waterC, pr.waterD, (y - yW) / (yP - yW))));
        rect(ctx, 0, yW, W, 1, css(mul(pr.waterD, 0.82)));
        pr.rcOk = buildReflection(w, P, function (c) { drawCerezosAbove(c, w, P, false); });
        if (!pr.rcOk) staticReflection(ctx, w, P, function (c) { drawCerezosAbove(c, w, P, false); });
        ctx.globalAlpha = 0.28;
        var wl = css(mix(pr.waterC, [255, 255, 255], 0.3)), wd = css(mul(pr.waterD, 0.8));
        for (i = 0; i < w.waterLines.length; i++) { var l = w.waterLines[i]; rect(ctx, l.x, l.y, l.len, 1, l.light ? wl : wd); }
        ctx.globalAlpha = 1;

        // Elementos sobre el agua y orilla (torii, muelle, cerezos y faroles de piedra):
        // si hay lienzo aparte, se guardan en pr.midCache para pintarlos encima del reflejo
        // ondulante en drawCerezosAmbient sin que el reflejo los lave.
        function drawMidOverlay(c) {
            drawTorii(c, w, P);
            drawPier(c, w, P);
            for (var j = pr.sakura.length - 1; j >= 0; j--) drawSakuraTree(c, pr.sakura[j], P);
            for (j = 0; j < pr.toros.length; j++) drawStoneLantern(c, pr.toros[j], P, 0);
        }
        if (pr.rcOk) {
            if (pr.midCache === undefined) pr.midCache = offscreen(W, H);
            if (pr.midCache) {
                var mc = pr.midCache.getContext("2d");
                mc.clearRect(0, 0, W, H);
                drawMidOverlay(mc);
            }
        }
        if (!pr.rcOk || !pr.midCache) drawMidOverlay(ctx);

        if (P.fog > 0.02) {
            ctx.fillStyle = css(P.fogc);
            for (y = yW - 8; y < yP; y += 2) { ctx.globalAlpha = 0.4 * P.fog * clamp(1 - (y - yW) / (yP - yW + 10), 0.1, 1); ctx.fillRect(0, y, W, 2); }
            ctx.globalAlpha = 1;
        }

        // Orilla de enfrente: pasto con borde de piedra, sendero empedrado y pétalos caídos.
        var sc = P.snowCover, snowC = lit([238, 242, 250], P);
        var grass = mix(lit([108, 158, 96], P), snowC, sc * 0.78);
        var grassL = mix(lit([142, 190, 114], P), snowC, sc * 0.78);
        var grassD = mix(lit([76, 120, 80], P), snowC, sc * 0.72);
        var stoneB = mix(lit([184, 178, 172], P), snowC, sc * 0.65);
        rect(ctx, 0, yP, W, 2, css(stoneB));
        rect(ctx, 0, yP + 1, W, 1, css(mul(stoneB, 0.76)));
        rect(ctx, 0, yP + 2, W, H - yP - 2, css(grass));
        rect(ctx, 0, yP + 2, W, 2, css(grassL));
        // Textura de pasto.
        ctx.fillStyle = css(grassD);
        for (i = 0; i < W * (H - yP) / 36; i++)
            ctx.fillRect(Math.floor(hash2(i, 71) * W), yP + 3 + Math.floor(hash2(i, 72) * (H - yP - 3)), 1, 1);
        // Sendero de grava clara y piedras de paso.
        var pathC = mix(lit([172, 166, 162], P), snowC, sc * 0.75);
        var pathH = Math.max(12, H - pr.pathY - 5);
        rect(ctx, 0, pr.pathY, W, pathH, css(pathC));
        rect(ctx, 0, pr.pathY, W, 1, css(mul(pathC, 0.84)));
        rect(ctx, 0, pr.pathY + pathH - 1, W, 1, css(mul(pathC, 0.84)));
        for (i = 0; i < pr.stones.length; i++) {
            var s0 = pr.stones[i];
            ell(ctx, s0.x, s0.y + 3, s0.rx, s0.ry, css(mul(stoneB, 0.82)));
            ell(ctx, s0.x, s0.y + 2, s0.rx - 1, s0.ry - 1, css(mix(stoneB, [255, 255, 255], 0.14)));
        }
        // Pétalos caídos sobre el pasto y el sendero.
        if (sc < 0.5) {
            for (i = 0; i < pr.groundPetals.length; i++) {
                var gp = pr.groundPetals[i];
                rect(ctx, gp.x, gp.y, 2, 1, C(SAKURA[gp.c], P));
            }
        }
        // Charcos de luz bajo los faroles de piedra de noche.
        if (P.night > 0.35) {
            for (i = 0; i < pr.toros.length; i++) {
                ctx.globalAlpha = 0.09 * P.night;
                ell(ctx, pr.toros[i].x, pr.toros[i].y + 4, 14, 4, "#ffd890");
                ctx.globalAlpha = 0.07 * P.night;
                ell(ctx, pr.toros[i].x, pr.toros[i].y + 4, 7, 2, "#ffe6a8");
                w.refl.push({ x: pr.toros[i].x - 1, y: yP - 3, w: 3, col: "#ffd890" });
            }
            ctx.globalAlpha = 1;
        }
    }

    function drawCerezosFront(ctx, w, P) {
        var W = w.W, H = w.H, pr = w.pr, i, x, k;
        var pil = C([98, 70, 54], P), wdL = C([196, 148, 108], P), rope = C([214, 194, 158], P);
        // Barandal delantero del muelle (tapa los pies de quien pasea por él).
        var B = pr.pier;
        for (x = B.x0 + 10; x <= B.x1 - 2; x += 26) {
            rect(ctx, x, B.y - 5, 2, 6, pil);
            rect(ctx, x, B.y - 6, 2, 1, wdL);
        }
        for (x = B.x0 + 10; x < B.x1 - 2; x++) {
            var u = ((x - (B.x0 + 10)) % 26) / 26;
            rect(ctx, x, B.y - 4 + Math.round(2 * 4 * u * (1 - u)), 1, 1, rope);
        }
        // Ramas de cerezo que enmarcan las esquinas de arriba.
        var bk = C(BARK, P), bkL = C(BARK_L, P);
        for (i = 0; i < pr.fgBranches.length; i++) {
            var fb = pr.fgBranches[i], R0 = rng(fb.seed), sp = fb.span;
            var sx = fb.side < 0 ? 0 : W - 1, ex = fb.side < 0 ? sp : W - 1 - sp;
            var mx = Math.round((sx + ex) * 0.5), my = fb.y0 + 6;
            pixLine(ctx, sx, fb.y0, mx, my, bk, 3);
            pixLine(ctx, mx, my, ex, fb.y0 + 12, bk, 2);
            pixLine(ctx, sx, fb.y0 - 1, mx, my - 1, bkL, 1);
            var puffs = [];
            for (k = 0; k < 5; k++) {
                var f0 = (k + 0.3) / 5;
                var px0 = Math.round(sx + (ex - sx) * f0), py0 = Math.round(fb.y0 + f0 * 12 + (R0() - 0.5) * 6);
                puffs.push({ dx: px0 - mx, dy: py0 - my, rx: ri(R0, 8, 14), ry: ri(R0, 5, 9), seed: ri(R0, 1, 9999) });
            }
            drawSakuraPuffs(ctx, mx, my, puffs, P, 1);
        }
        // Iris morados a la izquierda y juncos a la derecha (en las esquinas inferiores).
        var leaf = C([66, 122, 74], P), leafL = C([92, 148, 86], P), catCol = C([128, 84, 56], P);
        for (i = 0; i < pr.irises.length; i++) {
            var ir = pr.irises[i], fy = H - ir.h;
            pixLine(ctx, ir.x, H, ir.x - 2, fy + 2, leaf, 1);
            pixLine(ctx, ir.x + 1, H, ir.x + 2, fy + 4, leafL, 1);
            pixLine(ctx, ir.x, H, ir.x, fy, leaf, 1);
            var fl = C(ir.col, P), flD = css(mul(lit(ir.col, P), 0.78));
            rect(ctx, ir.x - 2, fy, 5, 2, fl);
            rect(ctx, ir.x - 1, fy - 2, 3, 2, fl);
            rect(ctx, ir.x - 1, fy + 2, 3, 1, flD);
            rect(ctx, ir.x, fy, 1, 1, C([250, 220, 88], P));
        }
        for (i = 0; i < pr.reeds.length; i++) {
            var rd = pr.reeds[i], ty = H - rd.h;
            pixLine(ctx, rd.x, H, rd.x + rd.lean, ty, i % 2 ? leaf : leafL, 1);
            if (rd.cat) rect(ctx, rd.x + rd.lean - 1, ty - 4, 3, 5, catCol);
        }
    }

    function drawCerezosAmbient(ctx, w, P, t) {
        var pr = w.pr, i, k;
        drawReflection(ctx, w, P, t, 0.82);
        if (pr.rcOk && pr.midCache) ctx.drawImage(pr.midCache, 0, 0);
        // Pareja sentada en la banca del muelle.
        var PB = pr.pier;
        drawBackCouple(ctx, PB.benchX, PB.y - 3, PB.pairA, PB.pairB, P, coupleGesture(3, t, PB.kiss));

        // Guirnalda de farolillos de papel (chōchin) con suave balanceo y brillo nocturno.
        var G = pr.garland, on = P.night > 0.28 || pr.garlandBoost > 0;
        var flick = OPT.noFlash ? 0.92 : (0.86 + 0.14 * Math.sin(t * 3.1));
        for (i = 1; i <= G.n; i++) {
            var f0 = i / (G.n + 1);
            var lx = Math.round(G.x0 + (G.x1 - G.x0) * f0 + Math.sin(t * 1.4 + i) * 0.6);
            var ly = Math.round(G.y0 + (G.y1 - G.y0) * f0 + 9 * 4 * f0 * (1 - f0));
            var baseCol = i % 2 ? [232, 74, 74] : [252, 238, 220];
            var col = on ? css(mix(baseCol, [255, 214, 130], 0.55)) : C(baseCol, P);
            rect(ctx, lx - 1, ly + 1, 3, 4, col);
            rect(ctx, lx - 2, ly + 2, 5, 2, col);
            rect(ctx, lx - 1, ly, 3, 1, C([54, 40, 42], P));
            rect(ctx, lx - 1, ly + 5, 3, 1, C([54, 40, 42], P));
            if (on) {
                var a = (pr.garlandBoost > 0 ? 0.52 : 0.36 * clamp(P.night * 1.2, 0.3, 1)) * flick;
                glow(ctx, lx, ly + 3, pr.garlandBoost > 0 ? 7 : 5, i % 2 ? "#ffaa78" : "#ffe09c", a);
                // Reflejo en el lago debajo del farolillo.
                var ry = Math.min(w.yP - 2, pr.pier.y + 12 + (i % 3) * 2);
                ctx.globalAlpha = 0.22 * clamp(P.night, 0.3, 1);
                rect(ctx, lx - 1 + Math.round(Math.sin(t * 2 + i)), ry, 3, 1, i % 2 ? "#ffaa78" : "#ffe09c");
                ctx.globalAlpha = 1;
            }
        }

        // Halos cálidos de los faroles de piedra (tōrō).
        for (i = 0; i < pr.toros.length; i++) {
            var L0 = pr.toros[i];
            if (P.night > 0.3 || L0.boost > 0) {
                var fl = OPT.noFlash ? 0.92 : (0.84 + 0.16 * hash2(i, Math.floor(t * 3)));
                var a0 = (L0.boost > 0 ? 0.55 : 0.36 * P.night) * fl;
                rect(ctx, L0.x - 1, L0.y - 14, 3, 3, "#ffe8a8");
                glow(ctx, L0.x, L0.y - 13, L0.boost > 0 ? 10 : 7, "#ffd280", a0);
            }
        }

        // Farolillos flotantes sobre el agua (tōrō nagashi) de noche.
        for (i = 0; i < pr.wLanterns.length; i++) {
            var wl = pr.wLanterns[i], wx = Math.round(wl.x), wy = Math.round(wl.y + Math.sin(t * 1.6 + wl.ph) * 0.5);
            ctx.globalAlpha = 0.28;
            rect(ctx, wx - 2, wy + 2, 5, 1, "#ffd080");
            rect(ctx, wx - 1, wy + 4, 3, 1, "#ffb860");
            ctx.globalAlpha = 1;
            glow(ctx, wx, wy - 1, 5, "#ffc878", 0.34);
            rect(ctx, wx - 2, wy, 5, 1, C([120, 82, 54], P));
            rect(ctx, wx - 1, wy - 3, 3, 3, wl.col);
            rect(ctx, wx, wy - 2, 1, 1, "#fff6d8");
        }

        // Ondas doradas al tocar el torii o la pagoda.
        for (i = 0; i < pr.chimes.length; i++) {
            var ch = pr.chimes[i], rad = Math.round(3 + ch.age * 12);
            ctx.globalAlpha = clamp(1 - ch.age / 1.4, 0, 1) * 0.6;
            rect(ctx, ch.x - rad, ch.y, 1, 1, "#ffe8a0");
            rect(ctx, ch.x + rad, ch.y, 1, 1, "#ffe8a0");
            rect(ctx, ch.x, ch.y - rad, 1, 1, "#ffe8a0");
            rect(ctx, ch.x, ch.y + rad, 1, 1, "#ffe8a0");
            glow(ctx, ch.x, ch.y, Math.max(2, 7 - Math.round(ch.age * 4)), "#ffe098", 0.35 * clamp(1 - ch.age / 1.4, 0, 1));
        }
        ctx.globalAlpha = 1;

        drawWarmFireflies(ctx, w, P, t, w.yP - 4, w.H - 4, 16, 11);
    }

    function drawSwan(ctx, s, P, t) {
        var x = Math.round(s.x), y = Math.round(s.y + Math.sin(t * 1.8 + s.ph) * 0.5), d = s.dir;
        var wht = C([246, 246, 252], P), sh = C([204, 210, 226], P), bk = C([240, 146, 56], P);
        function px(o, r, len, hh, col) { rect(ctx, d > 0 ? x + o : x - o - len + 1, y - r, len, hh, col); }
        // Reflejo y estela suave.
        ctx.globalAlpha = 0.28;
        px(-4, -2, 9, 1, "#e8f0ff");
        px(-6, -1, 3, 1, "#e8f0ff");
        ctx.globalAlpha = 1;
        // Cuerpo y ala ligeramente esponjada.
        px(-4, 0, 8, 2, wht);
        px(-5, 1, 9, 1, wht);
        px(-3, 2, 6, 1, wht);
        px(-3, 0, 5, 1, sh);
        px(-5, 2, 2, 1, wht); // cola levantada
        // Cuello en S (si está junto a su pareja, se inclina más formando un corazón).
        var bow = s.kiss > 0 ? 1 : 0;
        px(3, 3, 1, 2, wht);
        px(4, 5, 1, 2, wht);
        px(3 + bow, 7, 2, 1, wht);
        px(4 + bow, 6, 2, 1, wht);
        px(6 + bow, 6 - bow, 1, 1, bk);
    }

    function drawRowboat(ctx, b, P, t) {
        var x = Math.round(b.x), y = Math.round(b.y + Math.sin(t * 1.5 + b.ph) * 0.5), d = b.dir;
        var wd = lit([146, 94, 62], P), wdC = css(wd), wdL = css(mix(wd, [255, 230, 190], 0.25)), wdD = css(mul(wd, 0.7));
        function px(o, r, len, hh, col) { rect(ctx, d > 0 ? x + o : x - o - len + 1, y - r, len, hh, col); }
        // Estela y reflejo.
        ctx.globalAlpha = 0.32;
        var wk = Math.floor(t * 3) % 2;
        for (var k = 0; k < 3; k++) px(-11 - k * 4 - wk, -1 - (k % 2), 3, 1, "#e8f0ff");
        px(-8, -1, 17, 1, wdD);
        ctx.globalAlpha = 1;
        // Casco de madera.
        px(-8, 0, 17, 2, wdC);
        px(-9, 2, 19, 1, wdL);
        px(-7, 0, 15, 1, wdD);
        // Pareja sentada en la barca.
        px(-3, 5, 3, 3, C(b.a.top, P)); px(-3, 7, 3, 2, C(b.a.skin, P)); px(-3, 8, 3, 1, C(b.a.hair, P));
        px(2, 4, 3, 3, C(b.b.top, P)); px(2, 6, 3, 2, C(b.b.skin, P)); px(2, 7, 3, 1, C(b.b.hair, P));
        // Remo que rema despacio.
        var rf = Math.round(Math.sin(b.ph * 2.2) * 2);
        pixLine(ctx, d > 0 ? x - 1 : x + 1, y - 3, d > 0 ? x - 4 + rf : x + 4 - rf, y + 1, C([184, 140, 94], P), 1);
        // Farolito cálido en la proa de noche.
        if (P.night > 0.35) {
            px(8, 3, 1, 2, C([54, 44, 42], P));
            px(8, 4, 1, 1, "#ffe4a0");
            glow(ctx, d > 0 ? x + 8 : x - 8, y - 4, 4, "#ffd488", 0.32);
        }
    }

    function stepCerezos(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, pr = w.pr, i, p;
        // Brisa suave que oscila.
        pr.wind = 3.5 + Math.sin((w.tPr = (w.tPr || 0) + dt) * 0.25) * 2.5;
        if (pr.garlandBoost > 0) pr.garlandBoost -= dt;
        tickKiss(pr.pier, dt);
        for (i = 0; i < pr.toros.length; i++) if (pr.toros[i].boost > 0) pr.toros[i].boost -= dt;
        for (i = pr.chimes.length - 1; i >= 0; i--) {
            pr.chimes[i].age += dt;
            if (pr.chimes[i].age > 1.4) pr.chimes.splice(i, 1);
        }

        // Cisnes y barcas en el lago.
        var swans = [], nBoats = 0;
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            c.ph += dt;
            if (c.kind === "pr_swan") {
                if (c.kiss > 0) c.kiss -= dt;
                else {
                    c.x += c.dir * c.speed * dt;
                    if (c.x < c.minX) { c.x = c.minX; c.dir = 1; }
                    if (c.x > c.maxX) { c.x = c.maxX; c.dir = -1; }
                }
                swans.push(c);
            } else if (c.kind === "pr_rowboat") {
                nBoats++;
                c.x += c.dir * c.speed * dt;
                if (c.turn > 0) c.turn -= dt;
                if (P.night > 0.3 && c.x > 10 && c.x < W - 10 && R() < dt * 0.04) addFloater(w, c.x, c.y - 10);
                if (c.x < -30 || c.x > W + 30) w.critters.splice(i, 1);
            }
        }
        // Si los dos cisnes se encuentran, juntan los cuellos y sueltan un corazón.
        if (swans.length >= 2) {
            var s0 = swans[0], s1 = swans[1];
            s0.heartT -= dt;
            if (Math.abs(s0.x - s1.x) < 12 && s0.kiss <= 0 && s1.kiss <= 0 && s0.heartT <= 0) {
                s0.kiss = s1.kiss = 3.5;
                s0.dir = s0.x <= s1.x ? 1 : -1;
                s1.dir = -s0.dir;
                s0.heartT = 14 + R() * 14;
                addFloater(w, (s0.x + s1.x) * 0.5, Math.min(s0.y, s1.y) - 10);
            }
        }

        // Nuevas barcas de remos.
        T.rowboat -= dt;
        if (T.rowboat <= 0) {
            T.rowboat = 22 + R() * 34;
            if (nBoats < 2 && P.rain < 0.55) {
                var bd = R() < 0.5 ? 1 : -1;
                var rbY = Math.round(pr.pier.y + (w.yP - pr.pier.y) * (0.56 + R() * 0.22));
                w.critters.push(makeRowboat(w, bd, R, undefined, rbY));
            }
        }

        // Farolillos flotantes en el lago durante el atardecer y la noche.
        T.wLantern -= dt;
        if (T.wLantern <= 0) {
            T.wLantern = 6 + R() * 10;
            if (P.night > 0.42 && P.rain < 0.3 && pr.wLanterns.length < Math.round(5 * Math.max(1, W / 480))) {
                pr.wLanterns.push({
                    x: pr.pier.x1 + 4 + R() * Math.max(20, W - pr.pier.x1 - 12),
                    y: w.yW + 8 + R() * (w.yP - w.yW - 14),
                    vx: 1.4 + R() * 1.2, ph: R() * 6,
                    col: R() < 0.5 ? "#ffe2a0" : "#ffc088"
                });
            }
        }
        for (i = pr.wLanterns.length - 1; i >= 0; i--) {
            var wl = pr.wLanterns[i];
            wl.x += wl.vx * dt;
            if (wl.x > W + 8 || P.night < 0.25) pr.wLanterns.splice(i, 1);
        }

        // Parejas que caminan hacia el muelle, se detienen a admirar el lago y vuelven.
        var nPier = 0;
        for (i = 0; i < w.people.length; i++) if (w.people[i].prPier) nPier++;
        T.pierWalk -= dt;
        if (T.pierWalk <= 0) {
            T.pierWalk = 14 + R() * 20;
            if (nPier === 0 && busy(hour) > 0.2 && P.rain < 0.4) {
                var lead = spawnCouple(w, pr.pier.y - 1, pr.pier.x0 - 4, 1);
                lead.prPier = lead.prMate.prPier = true;
                lead.prTarget = pr.pier.x1 - 36 - R() * 14;
            }
        }
        for (i = 0; i < w.people.length; i++) {
            p = w.people[i];
            if (!p.prPier) continue;
            if (p.prLead) {
                if (p.prPause > 0) {
                    p.x -= p.dir * p.speed * dt;
                    p.dist -= p.speed * dt;
                    if (p.prMate) { p.prMate.x -= p.prMate.dir * p.prMate.speed * dt; p.prMate.dist -= p.prMate.speed * dt; }
                    p.prPause -= dt;
                    if (p.prPause <= 0) {
                        p.dir = -1; p.prBack = true;
                        if (p.prMate) p.prMate.dir = -1;
                    }
                } else if (!p.prBack && p.x >= p.prTarget) {
                    p.prPause = 4 + R() * 5;
                    addFloater(w, p.x - 2, p.y - 15);
                } else if (p.prBack && p.x <= pr.pier.x0 - 4) {
                    // Baja del muelle al paseo de cerezos.
                    var lane = w.lanes[0];
                    p.prPier = false; p.y = lane;
                    if (p.prMate) { p.prMate.prPier = false; p.prMate.y = lane; }
                }
            }
        }

        // Parejas adicionales paseando por la avenida de cerezos.
        T.couple -= dt;
        if (T.couple <= 0) {
            T.couple = 10 + R() * 16;
            if (busy(hour) > 0.25 && w.people.length < 22) {
                var cd = R() < 0.5 ? 1 : -1;
                spawnCouple(w, pick(R, w.lanes), cd > 0 ? -8 : W + 8, cd);
            }
        }
        // Corazón ocasional de la pareja sentada en la banca del muelle.
        if (P.rain < 0.3 && R() < dt * 0.04) { addFloater(w, pr.pier.benchX, pr.pier.y - 15); pr.pier.kiss = 2; }

        coupleHearts(w, dt);
        landPigeons(w, dt, P, 4);
        // Lluvia continua de pétalos de cerezo (se detiene si nieva fuerte).
        var wantPetals = P.snow ? 0 : Math.round((P.rain > 0.4 ? 10 : 22) * Math.max(1, W / 480));
        stepPetals(w, dt, wantPetals);
        stepFloaters(w, dt);
    }

    // Carpas koi que saltan en el lago con ondas concéntricas (capa de vida, 12 fps: a 4 fps el
    // salto duraba dos cuadros).
    function drawKoi(ctx, w, P, t) {
        var pr = w.pr, k;
        if (P.rain < 0.35 && !P.snow) {
            var cyc = Math.floor(t / 8), ph = t % 8;
            if (ph < 2.2 && hash2(cyc, 81) < 0.72) {
                var fx = Math.round(pr.pier.x1 + 10 + hash2(cyc, 82) * Math.max(20, w.W - pr.pier.x1 - 24));
                var fy = Math.round(w.yW + 8 + hash2(cyc, 83) * Math.max(8, w.yP - w.yW - 14));
                var ring = css(mix(pr.waterC, [255, 255, 255], 0.55));
                if (ph < 0.65) {
                    var a1 = ph / 0.65, hx = fx + Math.round((a1 - 0.5) * 7), hy = fy - Math.round(Math.sin(a1 * Math.PI) * 5);
                    rect(ctx, hx - 1, hy, 3, 1, C([242, 128, 66], P));
                    rect(ctx, hx, hy, 1, 1, C([252, 240, 224], P));
                }
                for (k = 0; k < 2; k++) {
                    var rr = (ph - k * 0.4) * 5;
                    if (rr <= 0) continue;
                    ctx.globalAlpha = clamp(0.6 - rr / 14, 0, 1);
                    rect(ctx, fx - Math.round(rr), fy, 2, 1, ring);
                    rect(ctx, fx + Math.round(rr) - 1, fy, 2, 1, ring);
                    rect(ctx, fx - Math.round(rr * 0.5), fy - 1, Math.round(rr) + 1, 1, ring);
                    rect(ctx, fx - Math.round(rr * 0.5), fy + 1, Math.round(rr) + 1, 1, ring);
                }
                ctx.globalAlpha = 1;
            }
        }
    }

    function drawCerezosLife(ctx, w, P, t) {
        drawKoi(ctx, w, P, t);
        drawPetals(ctx, w, P);
        drawFloaters(ctx, w, P);
    }

    function pokeCerezos(w, x, y) {
        var i, k, pr = w.pr, R = Math.random;
        // Cisnes o barca: cambian de dirección y sueltan un corazón.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "pr_swan" && Math.abs(x - c.x) < 10 && Math.abs(y - c.y) < 10) {
                c.dir = -c.dir; c.kiss = 0;
                addFloater(w, c.x, c.y - 10);
                return "swan";
            }
            if (c.kind === "pr_rowboat" && Math.abs(x - c.x) < 14 && y > c.y - 12 && y < c.y + 4) {
                c.dir = -c.dir; c.turn = 0.8;
                addFloater(w, c.x, c.y - 10);
                return "rowboat";
            }
        }
        // Faroles de piedra (tōrō): destello cálido.
        for (i = 0; i < pr.toros.length; i++) {
            var L0 = pr.toros[i];
            if (Math.abs(x - L0.x) < 8 && y >= L0.y - 22 && y <= L0.y + 2) {
                L0.boost = 8;
                return "lantern";
            }
        }
        // Banca de la pareja en el muelle (antes que la guirnalda, que cuelga encima).
        if (Math.abs(x - pr.pier.benchX) < 11 && y >= pr.pier.y - 13 && y <= pr.pier.y + 1) {
            addFloater(w, pr.pier.benchX, pr.pier.y - 15);
            pr.pier.kiss = 2.5;
            return "couple";
        }
        // Guirnalda de farolillos de papel.
        var G = pr.garland;
        if (x >= G.x0 - 6 && x <= G.x1 + 6 && y >= Math.min(G.y0, G.y1) - 6 && y <= Math.max(G.y0, G.y1) + 16) {
            pr.garlandBoost = 8;
            addFloater(w, x, y - 4);
            return "garland";
        }
        // Copas de cerezos o ramas superiores: ráfaga de pétalos.
        for (i = 0; i < pr.sakura.length; i++) {
            var T = pr.sakura[i];
            if (Math.abs(x - T.topX) < (T.hero ? 30 : 20) && Math.abs(y - T.topY) < (T.hero ? 22 : 16)) {
                for (k = 0; k < 16; k++) spawnPetal(w, T.topX + (R() - 0.5) * 32, T.topY + (R() - 0.5) * 14, true);
                return "sakura";
            }
        }
        if (y < w.H * 0.22 && (x < pr.fgBranches[0].span + 10 || x > w.W - pr.fgBranches[1].span - 10)) {
            for (k = 0; k < 14; k++) spawnPetal(w, x + (R() - 0.5) * 20, y + (R() - 0.5) * 10, true);
            return "sakura";
        }
        // Torii o pagoda: onda dorada y nota musical.
        if (Math.abs(x - pr.torii.x) < 15 && y >= pr.torii.y - 22 && y <= pr.torii.y + 4) {
            pr.chimes.push({ x: pr.torii.x, y: pr.torii.y - 12, age: 0 });
            addFloater(w, pr.torii.x, pr.torii.y - 18, "note");
            return "torii";
        }
        if (Math.abs(x - pr.pagoda.x) < 12 && y >= pr.pagoda.y - 34 && y <= pr.pagoda.y + 2) {
            pr.chimes.push({ x: pr.pagoda.x, y: pr.pagoda.y - 14, age: 0 });
            addFloater(w, pr.pagoda.x, pr.pagoda.y - 26, "note");
            return "pagoda";
        }
        // Lago de noche o atardecer: suelta un farolillo flotante (tōrō nagashi) con onda.
        if (y > w.yW + 2 && y < w.yP - 2 && (P_night(w) > 0.3 || w.hour >= 17.5 || w.hour < 6.5)) {
            if (pr.wLanterns.length < 14) {
                pr.wLanterns.push({ x: x, y: y, vx: 1.4 + R() * 1.2, ph: R() * 6, col: R() < 0.5 ? "#ffe2a0" : "#ffc088" });
            }
            w.ripples.push({ x: x, y: y, age: 0 });
            return "water_lantern";
        }
        return null;
    }

    CRITTERS.pr_swan = drawSwan;
    CRITTERS.pr_rowboat = drawRowboat;

    SCENES.cerezos = { create: createCerezos, draw: drawCerezos, front: drawCerezosFront, ambient: drawCerezosAmbient,
        step: stepCerezos, life: drawCerezosLife, poke: pokeCerezos };

    // =====================================================================
    // ---------- escena: mirador bajo las estrellas ----------
    // Cielo protagonista lleno de estrellas, Vía Láctea, estrellas fugaces frecuentes y globos de
    // papel que ascienden de noche; valle profundo con cordilleras brumosas, río serpenteante,
    // pueblo iluminado con iglesia, carretera y tren lejano; mirador elevado con barandal, bancas
    // con parejas, manta de pícnic con telescopio y linterna, árbol grande con guirnaldas de
    // foquitos y columpio que se mece, mariposas de día y luciérnagas de noche.

    var TREE_GREENS = [[142, 186, 102], [110, 158, 88], [82, 128, 78], [58, 98, 68], [42, 74, 58]];
    var FAIRY_COLS = [[255, 224, 148], [255, 204, 112], [255, 240, 186], [255, 188, 124]];
    var BFLY_COLS = [[244, 168, 212], [252, 224, 120], [164, 216, 250], [252, 174, 132]];

    function createMirador(W, H, seed, opts) {
        var R = rng(seed || 29), i, x, y, k;
        var w = baseWorld(W, H, opts, "mirador");
        w.noWater = true; w.noGulls = true; w.noBoats = true;
        w.base = Math.round(H * 0.50);
        w.yW = w.base;
        w.axis = w.base;
        w.yP = Math.round(H * 0.72);
        w.wBot = w.yP;
        w.ground = w.yP + 3;
        w.hero = Math.round(W * (0.48 + R() * 0.06));
        w.span = [0.14, 0.86];
        var pr = w.pr;

        // Tres cordilleras brumosas cayendo hacia el valle.
        pr.ranges = [
            makeRidge(R, W, Math.round(H * 0.54), H * 0.14, H * 0.04, Math.round(W / 120) + 2, 0.44, 1.8),
            makeRidge(R, W, Math.round(H * 0.58), H * 0.10, H * 0.03, Math.round(W / 95) + 2, 0.34, 1.3),
            makeRidge(R, W, Math.round(H * 0.61), H * 0.06, H * 0.02, Math.round(W / 75) + 2, 0.26, 0.9)
        ];
        pr.valleyTop = Math.round(H * 0.58);
        pr.riverX0 = Math.round(w.hero - W * (0.04 + R() * 0.08));
        pr.riverSeed = ri(R, 1, 999);

        // Pueblo / ciudad iluminada en el valle (dos núcleos para que toda franja tenga luces).
        pr.houses = [];
        var town1 = Math.round(clamp(w.hero - W * 0.12, W * 0.14, W * 0.45));
        var town2 = Math.round(clamp(w.hero + W * 0.24, W * 0.62, W * 0.88));
        var nH1 = Math.round(W * 0.11), nH2 = Math.round(W * 0.06);
        for (i = 0; i < nH1 + nH2; i++) {
            var cx = i < nH1 ? town1 : town2, sp = i < nH1 ? W * 0.14 : W * 0.10;
            var hx = Math.round(cx + (R() + R() - 1) * sp);
            var hy = Math.round(pr.valleyTop + 4 + (R() + R()) * 0.5 * (w.yP - pr.valleyTop - 6));
            if (hx < 2 || hx > W - 8) continue;
            pr.houses.push({
                x: hx, y: hy, w: ri(R, 4, 7), h: ri(R, 3, 5),
                col: pick(R, [[228, 218, 200], [218, 194, 168], [234, 210, 186], [206, 186, 174]]),
                roof: pick(R, [[168, 86, 68], [136, 76, 72], [116, 94, 108]]),
                id: i + 1, warm: pick(R, WARM)
            });
        }
        pr.houses.sort(function (a, b) { return a.y - b.y; });
        pr.church = { x: town1 + ri(R, -10, 10), y: Math.round(pr.valleyTop + (w.yP - pr.valleyTop) * 0.42) };

        // Viaducto del tren lejano y carretera iluminada en el valle.
        pr.viaductY = Math.round(pr.valleyTop + (w.yP - pr.valleyTop) * 0.60);
        pr.roadLamps = [];
        for (i = 0; i < 16; i++) {
            var rt = i / 15;
            var rx = Math.round(W * (0.94 - rt * 0.62));
            var ry = Math.round(w.yP - 2 - rt * (w.yP - pr.valleyTop - 6) + Math.sin(rt * 5.2) * 3);
            pr.roadLamps.push({ x: rx, y: ry });
        }

        // Perfil suave de la colina del mirador.
        var crestX = Math.round(w.hero + W * 0.05);
        pr.hill = [];
        for (x = 0; x < W; x++) {
            var bump = 8 * Math.exp(-Math.pow((x - crestX) / (W * 0.28), 2));
            pr.hill.push(Math.round(w.yP + 4 - bump + Math.sin(x * 0.045 + 1.1) * 1.1));
        }

        // Árbol grande con guirnaldas de foquitos y columpio, a la derecha del centro héroe.
        var tx = Math.round(clamp(w.hero + Math.max(20, W * 0.065), W * 0.50, W - 44));
        var ty = pr.hill[clamp(tx, 0, W - 1)] + 3;
        var ts = clamp(H / 270, 0.85, 1.35);
        var th = Math.round(clamp(H * 0.19, 40, 72));
        var puffs = [];
        var cY = ty - th - Math.round(16 * ts);
        var puffSpec = [
            { dx: 0, dy: -4, rx: 22, ry: 12 }, { dx: -16, dy: 2, rx: 14, ry: 9 }, { dx: 16, dy: 0, rx: 15, ry: 10 },
            { dx: -9, dy: -9, rx: 13, ry: 8 }, { dx: 10, dy: -8, rx: 13, ry: 8 }, { dx: -24, dy: 6, rx: 10, ry: 6 },
            { dx: 24, dy: 5, rx: 11, ry: 7 }
        ];
        for (i = 0; i < puffSpec.length; i++) {
            puffs.push({ dx: Math.round(puffSpec[i].dx * ts), dy: Math.round(puffSpec[i].dy * ts),
                rx: Math.round(puffSpec[i].rx * ts), ry: Math.round(puffSpec[i].ry * ts), seed: ri(R, 1, 9999) });
        }
        // Guirnaldas de foquitos colgando por la copa.
        var bulbs = [];
        var gSpec = [
            { x0: tx - Math.round(26 * ts), x1: tx + Math.round(27 * ts), y0: cY - Math.round(7 * ts), sag: Math.round(7 * ts), n: 12 },
            { x0: tx - Math.round(29 * ts), x1: tx + Math.round(30 * ts), y0: cY + Math.round(1 * ts), sag: Math.round(8 * ts), n: 13 },
            { x0: tx - Math.round(22 * ts), x1: tx + Math.round(24 * ts), y0: cY + Math.round(8 * ts), sag: Math.round(5 * ts), n: 9 }
        ];
        for (var g = 0; g < gSpec.length; g++) {
            var gs = gSpec[g];
            for (k = 1; k <= gs.n; k++) {
                var u = k / (gs.n + 1);
                bulbs.push({
                    x: Math.round(gs.x0 + (gs.x1 - gs.x0) * u),
                    y: Math.round(gs.y0 + gs.sag * 4 * u * (1 - u)),
                    col: pick(R, FAIRY_COLS), ph: R() * 6, g: g
                });
            }
        }
        pr.tree = { x: tx, y: ty, th: th, cY: cY, ts: ts, puffs: puffs, gSpec: gSpec, bulbs: bulbs, wave: 0 };
        pr.swing = { x: tx + Math.round(13 * ts), topY: ty - Math.round(th * 0.72), len: Math.round(th * 0.56), ang: 0.04, vel: 0 };

        // Manta de pícnic con pareja de espaldas, canasta, linterna y telescopio.
        var mx = Math.round(clamp(w.hero - Math.max(22, W * 0.065), 26, tx - 30));
        var my = pr.hill[clamp(mx, 0, W - 1)] + 6;
        pr.picnic = {
            x: mx, y: my,
            a: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: [62, 92, 136] },
            b: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: [242, 198, 92] },
            teleX: mx - 14, teleY: pr.hill[clamp(mx - 14, 0, W - 1)] + 4,
            lanternBoost: 0
        };

        // Bancas del mirador y postes con farol a lo largo del barandal.
        pr.benches = [];
        pr.posts = [];
        for (x = ri(R, 28, 48); x < W - 26; x += ri(R, 76, 108)) {
            if (Math.abs(x - tx) < 34 || Math.abs(x - mx) < 32) continue;
            pr.benches.push({
                x: x, y: pr.hill[clamp(x, 0, W - 1)] + 5,
                pair: R() < 0.72,
                a: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) },
                b: { skin: rgb(pick(R, SKINS)), hair: rgb(pick(R, HAIRS)), top: rgb(pick(R, TOPS)) }
            });
        }
        for (x = ri(R, 16, 32); x < W - 18; x += ri(R, 74, 104)) {
            if (Math.abs(x - tx) < 16 || Math.abs(x - mx) < 18) continue;
            pr.posts.push({ x: x, y: pr.hill[clamp(x, 0, W - 1)] + 3, boost: 0 });
        }
        pr.fgPost = { x: W - Math.round(Math.max(14, W * 0.045)), y: H - 2, boost: 0 };

        // Flores silvestres y pasto alto del primer plano en las esquinas de abajo.
        pr.fgFlowers = [];
        for (i = 0; i < Math.round(W * 0.08); i++) {
            var leftSide = i % 2 === 0;
            var fx = leftSide ? ri(R, 4, Math.round(W * 0.24)) : ri(R, Math.round(W * 0.76), W - 5);
            pr.fgFlowers.push({ x: fx, h: ri(R, 6, 16), kind: R() < 0.4 ? 0 : (R() < 0.75 ? 1 : 2) });
        }

        // Carriles del paseo del mirador.
        w.lanes = [];
        for (y = w.ground + 11; y < H - 3; y += 6) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        // Silueta contra el cielo: cordilleras, colina y copa del árbol héroe.
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(pr.ranges[0][x], pr.ranges[1][x], pr.ranges[2][x], pr.hill[x]));
        for (i = 0; i < puffs.length; i++) {
            var pf = puffs[i], pcx = tx + pf.dx, pcy = cY + pf.dy;
            for (x = pcx - pf.rx; x <= pcx + pf.rx; x++) {
                if (x < 0 || x >= W) continue;
                var dx = (x - pcx) / pf.rx;
                var topY = Math.round(pcy - pf.ry * Math.sqrt(Math.max(0, 1 - dx * dx)));
                if (topY < w.sky[x]) w.sky[x] = topY;
            }
        }

        genSky(w, R);
        // Cielo especialmente estrellado + banda sutil de la Vía Láctea + estrellas que titilan.
        for (i = 0; i < Math.round(W * H / 750); i++)
            w.stars.push({ x: ri(R, 0, W - 1), y: ri(R, 1, Math.round(w.base * 0.88)), b: 0.25 + R() * 0.75 });
        pr.mw = [];
        for (i = 0; i < Math.round(W * 0.35); i++) {
            var mu = R(), mwx = Math.round(W * (0.08 + mu * 0.84));
            var mwy = Math.round(w.base * (0.72 - mu * 0.62) + (R() + R() - 1) * H * 0.08);
            if (mwy >= 2 && mwy < w.sky[clamp(mwx, 0, W - 1)] - 2) pr.mw.push({ x: mwx, y: mwy, a: 0.12 + R() * 0.22 });
        }
        pr.twinkle = [];
        for (i = 0; i < Math.round(W / 24); i++) {
            var stx = ri(R, 4, W - 5), sty = ri(R, 4, Math.round(w.base * 0.75));
            if (sty < w.sky[stx] - 4) pr.twinkle.push({ x: stx, y: sty, ph: R() * 6, col: R() < 0.7 ? "#fff8e8" : "#cfe0ff" });
        }

        initLife(w, R);
        w.crowd = 8;
        w.critters = [];
        w.timers.couple = 5;
        w.timers.skyLantern = 3;
        w.timers.prMeteor = 4;
        w.timers.vTrain = 8;
        w.timers.vCar = 5;
        pr.petalCols = [TREE_GREENS[0], TREE_GREENS[1], [236, 198, 120]];
        pr.wind = 2.5;
        pr.petalFloor = function (px, py, Rr) { return w.ground + Rr() * (w.H - w.ground - 2); };

        // Globos de papel (cantoya) listos para brillar en el cielo al atardecer y de noche.
        pr.skyLanterns = [];
        for (i = 0; i < Math.round(5 * Math.max(1, W / 480)); i++) {
            pr.skyLanterns.push({
                x: Math.round(W * (0.1 + R() * 0.8)),
                y: Math.round(H * (0.10 + R() * 0.36)),
                vy: 2.2 + R() * 1.8, vx: (R() - 0.35) * 2.2, ph: R() * 6,
                big: R() < 0.45, col: R() < 0.5 ? "#ffb860" : "#ffd480"
            });
        }
        // Tren del valle ya en marcha.
        pr.train = { x: Math.round(W * 0.25), dir: 1, speed: 9 };
        pr.valleyCars = [];
        pr.teleSpark = 0;
        pr.valleySpark = 0;

        // Mariposas diurnas sobre las flores del mirador.
        pr.butterflies = [];
        for (i = 0; i < 6; i++) {
            pr.butterflies.push({
                x: ri(R, 12, W - 12), y: ri(R, w.ground + 6, H - 6),
                vx: (R() - 0.5) * 14, vy: (R() - 0.5) * 6, ph: R() * 6,
                col: pick(R, BFLY_COLS)
            });
        }
        return w;
    }

    function drawMiradorTree(ctx, w, P) {
        var T = w.pr.tree, tx = T.x, ty = T.y, th = T.th, cY = T.cY, i, k;
        var bk = C([96, 70, 56], P), bkL = C([132, 98, 76], P), bkD = C([64, 46, 40], P);
        // Tronco y ramas principales.
        rect(ctx, tx - 3, ty - 2, 7, 3, bkD);
        pixLine(ctx, tx, ty, tx - 1, ty - Math.round(th * 0.55), bk, 4);
        pixLine(ctx, tx - 1, ty - Math.round(th * 0.55), tx + 1, ty - th, bk, 3);
        pixLine(ctx, tx - 1, ty - 1, tx - 2, ty - Math.round(th * 0.55), bkL, 1);
        pixLine(ctx, tx - 2, ty - Math.round(th * 0.55), tx, ty - th, bkL, 1);
        // Ramas izquierda y derecha (la derecha sostiene el columpio).
        pixLine(ctx, tx - 1, ty - Math.round(th * 0.62), tx - Math.round(22 * T.ts), ty - Math.round(th * 0.85), bk, 2);
        pixLine(ctx, tx, ty - Math.round(th * 0.68), tx + Math.round(21 * T.ts), ty - Math.round(th * 0.78), bk, 2);
        // Copa de hojas en capas.
        var g0 = C(TREE_GREENS[0], P), g1 = C(TREE_GREENS[1], P), g2 = C(TREE_GREENS[2], P), g3 = C(TREE_GREENS[3], P), g4 = C(TREE_GREENS[4], P);
        var sc = P.snowCover, snow = C([238, 242, 250], P);
        for (i = 0; i < T.puffs.length; i++) {
            var p = T.puffs[i];
            ell(ctx, tx + p.dx, cY + p.dy + 2, p.rx, p.ry, g4);
        }
        for (i = 0; i < T.puffs.length; i++) {
            p = T.puffs[i];
            ell(ctx, tx + p.dx, cY + p.dy, p.rx, p.ry, g3);
            ell(ctx, tx + p.dx - 1, cY + p.dy - 1, Math.max(2, Math.round(p.rx * 0.84)), Math.max(2, Math.round(p.ry * 0.82)), g2);
        }
        for (i = 0; i < T.puffs.length; i++) {
            p = T.puffs[i];
            var px0 = tx + p.dx, py0 = cY + p.dy;
            ell(ctx, px0 - Math.round(p.rx * 0.18), py0 - Math.round(p.ry * 0.25), Math.max(2, Math.round(p.rx * 0.54)), Math.max(1, Math.round(p.ry * 0.48)), g1);
            if (sc > 0.2) ell(ctx, px0, py0 - Math.round(p.ry * 0.52), Math.max(2, Math.round(p.rx * 0.66)), Math.max(1, Math.round(p.ry * 0.32 * sc)), snow);
            for (k = 0; k < Math.max(4, Math.round(p.rx * p.ry / 11)); k++) {
                var dx = Math.round((hash2(p.seed, k * 2) * 2 - 1) * p.rx * 0.85);
                var dy = Math.round((hash2(p.seed, k * 2 + 1) * 2 - 1) * p.ry * 0.85);
                if (dx * dx / (p.rx * p.rx) + dy * dy / (p.ry * p.ry) <= 0.9)
                    rect(ctx, px0 + dx, py0 + dy, 1, 1, dy < 0 ? (k % 2 ? g0 : g1) : g4);
            }
        }
        // Cables oscuros de las guirnaldas de foquitos.
        var wire = C([46, 56, 48], P);
        for (i = 0; i < T.gSpec.length; i++) {
            var gs = T.gSpec[i];
            for (k = 0; k <= 32; k++) {
                var u = k / 32;
                rect(ctx, Math.round(gs.x0 + (gs.x1 - gs.x0) * u), Math.round(gs.y0 + gs.sag * 4 * u * (1 - u)), 1, 1, wire);
            }
        }
    }

    function drawMirador(ctx, w, P, t) {
        var W = w.W, H = w.H, pr = w.pr, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        var sc = P.snowCover, snowC = lit([238, 242, 250], P);

        // Vía Láctea sutil en el cielo nocturno despejado.
        if (P.night > 0.42 && P.rain < 0.25) {
            var mwFade = clamp((P.night - 0.42) * 1.8, 0, 1) * (1 - P.rain * 3);
            for (i = 0; i < pr.mw.length; i++) {
                var mw = pr.mw[i];
                ctx.globalAlpha = mw.a * mwFade;
                rect(ctx, mw.x, mw.y, 1, 1, i % 3 ? "#dbe6ff" : "#f4e8ff");
            }
            ctx.globalAlpha = 1;
        }

        // Tres cordilleras lejanas en bruma azul-violeta.
        var rCols = [
            [[138, 140, 188], [116, 118, 170], 0.46],
            [[110, 122, 168], [88, 102, 152], 0.34],
            [[88, 112, 142], [70, 94, 128], 0.24]
        ];
        for (var l = 0; l < 3; l++) {
            var rg = pr.ranges[l], cL = mix(lit(rCols[l][0], P), P.haze, rCols[l][2]), cR = mix(lit(rCols[l][1], P), P.haze, rCols[l][2]);
            if (sc > 0.2) { cL = mix(cL, snowC, sc * 0.38); cR = mix(cR, snowC, sc * 0.38); }
            for (x = 0; x < W; x++) rect(ctx, x, rg[x], 1, w.yP + 8 - rg[x], css(rg.face[x] > 0 ? cL : cR));
        }

        // Fondo del valle: praderas oscuras, río plateado y carretera.
        var valTop = pr.valleyTop, valBot = w.yP + 8;
        var vf1 = mix(lit([92, 126, 94], P), P.haze, 0.24), vf2 = mix(lit([74, 106, 84], P), P.haze, 0.24);
        if (sc > 0.2) { vf1 = mix(vf1, snowC, sc * 0.55); vf2 = mix(vf2, snowC, sc * 0.55); }
        for (y = valTop; y < valBot; y += 2) {
            rect(ctx, 0, y, W, 2, css(mix(vf1, vf2, (y - valTop) / Math.max(1, valBot - valTop))));
        }
        // Parches de cultivo sutiles en el valle.
        ctx.fillStyle = css(mix(vf1, [220, 230, 190], 0.1));
        for (i = 0; i < Math.round(W / 12); i++) {
            var px0 = Math.floor(hash2(i, 91) * W), py0 = valTop + Math.floor(hash2(i, 92) * (valBot - valTop - 4));
            ctx.fillRect(px0, py0, 8 + (i % 7), 2);
        }
        // Río serpenteante que refleja el cielo/luna.
        var rivC = mix(P.water, [196, 214, 240], 0.35), rivL = mix(rivC, [255, 250, 236], 0.35 * (P.night > 0.4 ? 1 : 0.6));
        for (y = valTop; y < valBot; y++) {
            var ryu = y - valTop;
            var rx = Math.round(pr.riverX0 + Math.sin(ryu * 0.11 + pr.riverSeed) * (W * 0.11) + ryu * 0.55);
            var rw = Math.round(2 + ryu * 0.14);
            rect(ctx, rx - rw, y, rw * 2 + 1, 1, css(rivC));
            if (y % 2 === 0) rect(ctx, rx - Math.floor(rw * 0.4), y, Math.max(1, Math.floor(rw * 0.8)), 1, css(rivL));
        }

        // Viaducto ferroviario de piedra cruzando el valle.
        var vy = pr.viaductY, vst = css(mix(lit([148, 142, 146], P), P.haze, 0.24));
        rect(ctx, 0, vy, W, 2, vst);
        for (x = 4; x < W; x += 10) rect(ctx, x, vy + 2, 2, 4, vst);

        // Pueblo iluminado en el valle e iglesia con torre.
        var occ = occupancy(P.hour);
        for (i = 0; i < pr.houses.length; i++) {
            var h = pr.houses[i];
            if (h.y > pr.hill[clamp(h.x, 0, W - 1)] + 2) continue;
            var hcol = mix(lit(h.col, P), P.haze, 0.22), rcol = mix(lit(h.roof, P), P.haze, 0.22);
            rect(ctx, h.x, h.y - h.h, h.w, h.h, css(hcol));
            rect(ctx, h.x - 1, h.y - h.h - 1, h.w + 2, 1, css(rcol));
            if (P.night > 0.28 && hash2(h.id, Math.floor(P.hour * 2)) < occ + 0.18) {
                var wcol = css(h.warm);
                rect(ctx, h.x + 1 + (h.id % Math.max(1, h.w - 2)), h.y - h.h + 1, 1, 1, wcol);
                if (h.w >= 6 && hash2(h.id, 13) < 0.6) rect(ctx, h.x + h.w - 2, h.y - h.h + 1, 1, 1, wcol);
                if (P.night > 0.45) glow(ctx, h.x + Math.floor(h.w / 2), h.y - 1, 3, wcol, 0.18 * P.night);
            }
        }
        var ch = pr.church;
        var chc = css(mix(lit([226, 216, 200], P), P.haze, 0.22)), chr = css(mix(lit([136, 76, 72], P), P.haze, 0.22));
        rect(ctx, ch.x - 2, ch.y - 11, 5, 11, chc);
        for (k = 0; k < 5; k++) rect(ctx, ch.x - 2 + Math.floor(k / 2), ch.y - 12 - k, Math.max(1, 5 - k), 1, chr);
        if (P.night > 0.28) {
            rect(ctx, ch.x, ch.y - 9, 1, 2, "#ffe09c");
            glow(ctx, ch.x, ch.y - 8, 5, "#ffd080", 0.3 * P.night);
        }

        // Carretera con faroles pequeños hacia el pueblo.
        var rdC = css(mix(lit([160, 152, 148], P), P.haze, 0.25));
        for (i = 0; i < pr.roadLamps.length; i++) {
            var rl = pr.roadLamps[i];
            if (rl.y > pr.hill[clamp(rl.x, 0, W - 1)]) continue;
            rect(ctx, rl.x - 1, rl.y, 3, 1, rdC);
            if (P.night > 0.3 && i % 2 === 0) {
                rect(ctx, rl.x, rl.y - 1, 1, 1, "#ffd888");
                glow(ctx, rl.x, rl.y - 1, 3, "#ffc870", 0.2 * P.night);
            }
        }

        if (P.fog > 0.02) fogUp(ctx, w, P, w.yP + 4, Math.round(H * 0.24), 0.55);

        // Colina del mirador, pasto, sendero de terraza y barandal panorámico.
        var grass = mix(lit([98, 144, 88], P), snowC, sc * 0.78);
        var grassL = mix(lit([132, 178, 106], P), snowC, sc * 0.78);
        var grassD = mix(lit([68, 108, 74], P), snowC, sc * 0.72);
        var pathC = mix(lit([154, 148, 146], P), snowC, sc * 0.75);
        for (x = 0; x < W; x++) {
            var hy = pr.hill[x];
            rect(ctx, x, hy, 1, H - hy, css(grass));
            rect(ctx, x, hy, 1, 2, css(grassL));
        }
        ctx.fillStyle = css(grassD);
        for (i = 0; i < W * (H - w.yP) / 34; i++) {
            var gx = Math.floor(hash2(i, 101) * W);
            var gy = pr.hill[gx] + 2 + Math.floor(hash2(i, 102) * Math.max(2, H - pr.hill[gx] - 2));
            ctx.fillRect(gx, gy, 1, 1);
        }
        // Terraza / sendero panorámico donde camina la gente.
        var terrTop = w.ground + 6, terrH = Math.max(12, H - terrTop - 4);
        rect(ctx, 0, terrTop, W, terrH, css(pathC));
        rect(ctx, 0, terrTop, W, 1, css(mul(pathC, 0.82)));
        rect(ctx, 0, terrTop + terrH - 1, W, 1, css(mul(pathC, 0.84)));
        ctx.fillStyle = css(mul(pathC, 0.88));
        for (i = 0; i < W * terrH / 42; i++)
            ctx.fillRect(Math.floor(hash2(i, 105) * W), terrTop + 1 + Math.floor(hash2(i, 106) * Math.max(1, terrH - 2)), 1, 1);

        // Barandal panorámico de madera y hierro siguiendo la cresta.
        var railWood = C([122, 86, 62], P), railTop = C([158, 116, 84], P), railD = C([76, 54, 44], P);
        for (x = 0; x < W; x++) {
            var ry = pr.hill[x] - 6;
            rect(ctx, x, ry, 1, 1, railTop);
            rect(ctx, x, ry + 1, 1, 1, railWood);
            rect(ctx, x, ry + 4, 1, 1, railD);
            if (x % 12 === 0) {
                rect(ctx, x, ry, 2, 8, railWood);
                rect(ctx, x + 1, ry + 1, 1, 7, railD);
            }
            if (sc > 0.18) rect(ctx, x, ry - 1, 1, 1, css(snowC));
        }

        // Bancas del mirador con parejas admirando el valle.
        for (i = 0; i < pr.benches.length; i++) {
            var bn = pr.benches[i], bx = bn.x, by = bn.y;
            rect(ctx, bx - 9, by - 5, 19, 2, railWood);
            rect(ctx, bx - 9, by - 5, 19, 1, railTop);
            rect(ctx, bx - 9, by - 2, 19, 1, railWood);
            rect(ctx, bx - 7, by - 1, 2, 3, railD);
            rect(ctx, bx + 6, by - 1, 2, 3, railD);
        }

        // Manta de pícnic a cuadros, pareja mirando las estrellas, canasta, linterna y telescopio.
        var pc = pr.picnic, mx = pc.x, my = pc.y;
        var redC = C([218, 66, 78], P), crmC = C([246, 236, 230], P), redD = C([154, 44, 56], P);
        for (y = my - 4; y <= my + 1; y++) {
            var sh = my - y;
            for (x = mx - 13 + sh; x <= mx + 14 + sh; x++) {
                var chk = ((Math.floor((x - mx + 20) / 3) + Math.floor((y - my + 10) / 2)) % 2) === 0;
                rect(ctx, x, y, 1, 1, chk ? redC : crmC);
            }
        }
        rect(ctx, mx - 13, my + 2, 28, 1, redD);
        // (Las parejas de las bancas y del pícnic se dibujan en drawMiradorAmbient.)
        // Canasta de pícnic.
        rect(ctx, mx + 9, my - 5, 6, 4, C([192, 144, 86], P));
        rect(ctx, mx + 10, my - 5, 1, 4, C([152, 110, 64], P));
        rect(ctx, mx + 13, my - 5, 1, 4, C([152, 110, 64], P));
        pixLine(ctx, mx + 9, my - 5, mx + 12, my - 8, C([152, 110, 64], P), 1);
        pixLine(ctx, mx + 12, my - 8, mx + 14, my - 5, C([152, 110, 64], P), 1);
        // Linterna de campamento sobre la manta.
        var lnx = mx - 10, lny = my - 1;
        rect(ctx, lnx - 1, lny - 5, 4, 1, C([54, 48, 56], P));
        rect(ctx, lnx - 1, lny - 1, 4, 1, C([54, 48, 56], P));
        rect(ctx, lnx, lny - 4, 2, 3, P.night > 0.3 ? "#ffe29c" : C([190, 192, 188], P));
        // Telescopio de latón en tripié apuntando al cielo.
        var tlx = pc.teleX, tly = pc.teleY, triC = C([68, 70, 82], P), tubeC = C([224, 212, 178], P);
        pixLine(ctx, tlx, tly - 7, tlx - 3, tly, triC, 1);
        pixLine(ctx, tlx, tly - 7, tlx, tly, triC, 1);
        pixLine(ctx, tlx, tly - 7, tlx + 3, tly, triC, 1);
        pixLine(ctx, tlx - 4, tly - 5, tlx + 5, tly - 13, tubeC, 2);
        rect(ctx, tlx + 5, tly - 14, 2, 2, C([54, 56, 68], P));

        // Postes con farol a lo largo del mirador.
        for (i = 0; i < pr.posts.length; i++) {
            var ps = pr.posts[i], ptop = ps.y - 18;
            rect(ctx, ps.x, ptop, 2, 18, railWood);
            rect(ctx, ps.x + 1, ptop, 1, 18, railD);
            rect(ctx, ps.x - 3, ptop, 5, 1, railWood);
            rect(ctx, ps.x - 3, ptop + 1, 1, 2, railD);
            rect(ctx, ps.x - 4, ptop + 3, 3, 4, P.night > 0.3 ? "#ffe29c" : C([190, 196, 194], P));
            rect(ctx, ps.x - 5, ptop + 2, 5, 1, C([46, 42, 50], P));
            if (P.night > 0.35) {
                ctx.globalAlpha = 0.08 * P.night;
                ell(ctx, ps.x - 2, ps.y + 4, 13, 3, "#ffd890");
                ctx.globalAlpha = 1;
            }
        }

        // Árbol grande con guirnaldas.
        drawMiradorTree(ctx, w, P);
    }

    function drawMiradorFront(ctx, w, P) {
        var W = w.W, H = w.H, pr = w.pr, i, x;
        var g1 = C([88, 134, 80], P), g2 = C([62, 102, 70], P), g3 = C([116, 162, 92], P);
        var sc = P.snowCover, snow = C([236, 240, 250], P);
        // Matas de pasto en las esquinas inferiores (deja libre el centro para ver a la gente).
        var edge = Math.round(W * 0.22);
        for (x = 0; x < W; x += 2) {
            if (x > edge && x < W - edge) continue;
            var k0 = x <= edge ? 1 - x / edge : 1 - (W - x) / edge;
            var gh = Math.round(4 + k0 * 10 + hash2(x, 121) * 5);
            rect(ctx, x, H - gh, 2, gh, x % 4 ? g1 : g2);
            if (hash2(x, 122) < 0.65) pixLine(ctx, x, H - gh, x + (hash2(x, 123) < 0.5 ? -1 : 1), H - gh - 4, sc > 0.35 ? snow : g3, 1);
        }
        // Flores silvestres (amapolas, margaritas y dientes de león).
        if (sc < 0.45) {
            for (i = 0; i < pr.fgFlowers.length; i++) {
                var fl = pr.fgFlowers[i], fy = H - fl.h;
                pixLine(ctx, fl.x, H, fl.x, fy, g2, 1);
                if (fl.kind === 0) {
                    rect(ctx, fl.x - 1, fy - 1, 3, 2, C([226, 68, 62], P));
                    rect(ctx, fl.x, fy, 1, 1, C([58, 30, 40], P));
                } else if (fl.kind === 1) {
                    var wh = C([248, 246, 238], P);
                    rect(ctx, fl.x - 1, fy, 3, 1, wh); rect(ctx, fl.x, fy - 1, 1, 3, wh);
                    rect(ctx, fl.x, fy, 1, 1, C([248, 198, 64], P));
                } else {
                    var dn = C([236, 236, 228], P);
                    rect(ctx, fl.x - 1, fy - 1, 3, 3, dn);
                    rect(ctx, fl.x, fy, 1, 1, C([204, 204, 194], P));
                }
            }
        }
        // Poste rústico con farol en la esquina inferior derecha.
        var fp = pr.fgPost, top = fp.y - Math.round(H * 0.16);
        rect(ctx, fp.x, top, 3, fp.y - top + 2, C([114, 82, 60], P));
        rect(ctx, fp.x + 2, top, 1, fp.y - top + 2, C([82, 58, 44], P));
        rect(ctx, fp.x - 6, top + 1, 8, 2, C([114, 82, 60], P));
        rect(ctx, fp.x - 5, top + 3, 1, 2, C([46, 42, 52], P));
        rect(ctx, fp.x - 7, top + 5, 5, 5, P.night > 0.3 ? "#ffe29c" : C([198, 200, 196], P));
        rect(ctx, fp.x - 8, top + 4, 7, 1, C([46, 42, 52], P));
        if (P.night > 0.3 || fp.boost > 0) glow(ctx, fp.x - 5, top + 7, fp.boost > 0 ? 11 : 8, "#ffd488", 0.36);
    }

    function drawMiradorAmbient(ctx, w, P, t) {
        var pr = w.pr, i;
        // Parejas de las bancas y del pícnic (se mueven, nunca quedan fijas).
        for (i = 0; i < pr.benches.length; i++) {
            var bn = pr.benches[i];
            if (bn.pair && P.rain < 0.35) drawBackCouple(ctx, bn.x, bn.y - 2, bn.a, bn.b, P, coupleGesture(10 + i, t, bn.kiss));
        }
        var pcp = pr.picnic;
        if (P.rain < 0.45) drawBackCouple(ctx, pcp.x - 1, pcp.y - 2, pcp.a, pcp.b, P, coupleGesture(20, t, pcp.kiss));
        var rate = OPT.noFlash ? 0.45 : 2.4;

        // Estrellas brillantes que titilan suavemente sobre la silueta.
        if (P.night > 0.35 && P.rain < 0.25) {
            for (i = 0; i < pr.twinkle.length; i++) {
                var st = pr.twinkle[i];
                var v = 0.5 + 0.5 * Math.sin(t * rate + st.ph);
                if (v < 0.35) continue;
                ctx.globalAlpha = clamp(P.night * 1.1, 0, 1) * (1 - P.rain * 3) * v;
                skyDot(ctx, w, st.x, st.y, st.col, 1);
                if (v > 0.84) {
                    ctx.globalAlpha *= 0.45;
                    skyDot(ctx, w, st.x - 1, st.y, st.col, 1);
                    skyDot(ctx, w, st.x + 1, st.y, st.col, 1);
                    skyDot(ctx, w, st.x, st.y - 1, st.col, 1);
                    skyDot(ctx, w, st.x, st.y + 1, st.col, 1);
                }
            }
            ctx.globalAlpha = 1;
        }

        // Centelleo atmosférico de las luces lejanas del valle.
        if (P.night > 0.35) {
            var spkBoost = pr.valleySpark > 0 ? 1.5 : 1;
            for (i = 0; i < pr.houses.length; i += 2) {
                var h = pr.houses[i];
                if (h.y > pr.hill[clamp(h.x, 0, w.W - 1)]) continue;
                if (hash2(h.id, Math.floor(t * (OPT.noFlash ? 0.5 : 3))) > 0.45 * spkBoost) continue;
                ctx.globalAlpha = 0.35 * P.night;
                rect(ctx, h.x + 1, h.y - 2, 1, 1, css(h.warm));
            }
            ctx.globalAlpha = 1;
        }

        // Guirnaldas de foquitos en la copa del árbol grande.
        var T = pr.tree, on = P.night > 0.25 || T.wave > 0;
        for (i = 0; i < T.bulbs.length; i++) {
            var b = T.bulbs[i];
            if (on) {
                var pulse = OPT.noFlash ? 0.9 : (0.78 + 0.22 * Math.sin(t * 2.6 + b.ph));
                var boost = T.wave > 0 && Math.abs(((b.x - (T.x - 30)) / 60) - (1 - T.wave / 2.2)) < 0.22 ? 1.5 : 1;
                var bcol = css(mix(b.col, [255, 252, 232], boost > 1 ? 0.6 : 0.2));
                glow(ctx, b.x, b.y + 1, boost > 1 ? 4 : 3, bcol, clamp(0.32 * pulse * boost, 0, 0.75));
                rect(ctx, b.x, b.y + 1, 1, 1, bcol);
            } else {
                rect(ctx, b.x, b.y + 1, 1, 1, C([226, 222, 206], P));
            }
        }

        // Halos de la linterna de pícnic y los postes del barandal.
        var pc = pr.picnic, fl = OPT.noFlash ? 0.94 : (0.86 + 0.14 * Math.sin(t * 4.2));
        if (P.night > 0.3 || pc.lanternBoost > 0) {
            var lnx = pc.x - 10, lny = pc.y - 3;
            rect(ctx, lnx, lny - 2, 2, 3, "#ffebb0");
            glow(ctx, lnx + 1, lny - 1, pc.lanternBoost > 0 ? 11 : 7, "#ffd280", (pc.lanternBoost > 0 ? 0.56 : 0.4 * P.night) * fl);
        }
        for (i = 0; i < pr.posts.length; i++) {
            var ps = pr.posts[i];
            if (P.night > 0.3 || ps.boost > 0) {
                var py = ps.y - 13;
                rect(ctx, ps.x - 4, py, 3, 4, "#ffebb0");
                glow(ctx, ps.x - 3, py + 2, ps.boost > 0 ? 10 : 7, "#ffd488", (ps.boost > 0 ? 0.55 : 0.36 * P.night) * fl);
            }
        }

        // Destello en el telescopio cuando alguien lo toca.
        if (pr.teleSpark > 0) {
            glow(ctx, pc.teleX + 6, pc.teleY - 14, 5, "#fff8d8", clamp(pr.teleSpark, 0, 1) * 0.7);
        }

        drawWarmFireflies(ctx, w, P, t, w.yP - 2, w.H - 4, 18, 29);
    }

    function stepMirador(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, H = w.H, pr = w.pr, i, p;
        if (pr.tree.wave > 0) pr.tree.wave = Math.max(0, pr.tree.wave - dt);
        if (pr.picnic.lanternBoost > 0) pr.picnic.lanternBoost -= dt;
        tickKiss(pr.picnic, dt);
        for (i = 0; i < pr.benches.length; i++) tickKiss(pr.benches[i], dt);
        if (pr.fgPost.boost > 0) pr.fgPost.boost -= dt;
        if (pr.teleSpark > 0) pr.teleSpark -= dt;
        if (pr.valleySpark > 0) pr.valleySpark -= dt;
        for (i = 0; i < pr.posts.length; i++) if (pr.posts[i].boost > 0) pr.posts[i].boost -= dt;

        // Columpio: péndulo suave con la brisa y respuesta al toque.
        var sw = pr.swing;
        w.tSw = (w.tSw || 0) + dt;
        var breeze = Math.sin(w.tSw * 1.1) * 0.12;
        sw.vel += (-9.5 * sw.ang + breeze) * dt;
        sw.vel *= Math.pow(0.45, dt);
        sw.ang = clamp(sw.ang + sw.vel * dt, -0.58, 0.58);

        // Estrellas fugaces frecuentes en las noches despejadas del mirador.
        T.prMeteor -= dt;
        if (T.prMeteor <= 0) {
            T.prMeteor = 6 + R() * 9;
            if (P.night > 0.65 && P.rain < 0.15) {
                var dirM = R() < 0.5 ? 1 : -1;
                w.meteors.push({ x: W * (0.1 + R() * 0.8), y: 4 + R() * w.base * 0.42, vx: dirM * (68 + R() * 24), vy: 22 + R() * 18, life: 0.7 + R() * 0.35 });
            }
        }

        // Globos de papel (cantoya) subiendo suavemente por el cielo nocturno/atardecer.
        T.skyLantern -= dt;
        if (T.skyLantern <= 0) {
            T.skyLantern = 6 + R() * 10;
            if (P.night > 0.25 && P.rain < 0.25 && pr.skyLanterns.length < Math.round(7 * Math.max(1, W / 480))) {
                var lx = Math.round(W * (0.08 + R() * 0.84));
                pr.skyLanterns.push({
                    x: lx, y: Math.min(w.sky[clamp(lx, 0, W - 1)] - 2, w.base),
                    vy: 2.0 + R() * 1.8, vx: (R() - 0.35) * 2.2, ph: R() * 6,
                    big: R() < 0.45, col: R() < 0.5 ? "#ffb860" : "#ffd480"
                });
            }
        }
        for (i = pr.skyLanterns.length - 1; i >= 0; i--) {
            var sl = pr.skyLanterns[i];
            sl.ph += dt;
            sl.y -= sl.vy * dt;
            sl.x += (sl.vx + Math.sin(sl.ph * 1.2) * 1.4) * dt;
            if (sl.y < -8 || sl.x < -12 || sl.x > W + 12) pr.skyLanterns.splice(i, 1);
        }

        // Tren lejano cruzando el viaducto del valle.
        if (pr.train) {
            pr.train.x += pr.train.dir * pr.train.speed * dt;
            if (pr.train.x < -42 || pr.train.x > W + 42) pr.train = null;
        } else {
            T.vTrain -= dt;
            if (T.vTrain <= 0) {
                T.vTrain = 24 + R() * 32;
                var td = R() < 0.5 ? 1 : -1;
                pr.train = { x: td > 0 ? -36 : W + 36, dir: td, speed: 8 + R() * 3 };
            }
        }

        // Luces lejanas de autos recorriendo la carretera del valle de noche.
        T.vCar -= dt;
        if (T.vCar <= 0) {
            T.vCar = 5 + R() * 9;
            if (P.night > 0.35 && pr.valleyCars.length < 3) {
                var vd = R() < 0.5 ? 1 : -1;
                pr.valleyCars.push({ t: vd > 0 ? 0 : 1, dir: vd, speed: 0.045 + R() * 0.03 });
            }
        }
        for (i = pr.valleyCars.length - 1; i >= 0; i--) {
            var vc = pr.valleyCars[i];
            vc.t += vc.dir * vc.speed * dt;
            if (vc.t < 0 || vc.t > 1) pr.valleyCars.splice(i, 1);
        }

        // Mariposas diurnas revoloteando sobre las flores.
        if (P.amb > 0.5 && P.rain < 0.25 && !P.snow) {
            for (i = 0; i < pr.butterflies.length; i++) {
                var bf = pr.butterflies[i];
                bf.ph += dt;
                if (R() < dt * 1.2) { bf.vx = (R() - 0.5) * 16; bf.vy = (R() - 0.5) * 8; }
                bf.x += bf.vx * dt;
                bf.y += (bf.vy + Math.sin(bf.ph * 5) * 3) * dt;
                if (bf.x < 6) { bf.x = 6; bf.vx = Math.abs(bf.vx); }
                if (bf.x > W - 6) { bf.x = W - 6; bf.vx = -Math.abs(bf.vx); }
                if (bf.y < w.ground + 3) { bf.y = w.ground + 3; bf.vy = Math.abs(bf.vy); }
                if (bf.y > H - 4) { bf.y = H - 4; bf.vy = -Math.abs(bf.vy); }
            }
        }

        // Parejas que pasean por el mirador y se detienen junto al barandal a contemplar la vista.
        T.couple -= dt;
        if (T.couple <= 0) {
            T.couple = 10 + R() * 16;
            if (busy(hour) > 0.2 && w.people.length < 18) {
                var cd = R() < 0.5 ? 1 : -1;
                var lead = spawnCouple(w, pick(R, w.lanes), cd > 0 ? -8 : W + 8, cd);
                lead.prStopX = Math.round(W * (0.2 + R() * 0.6));
            }
        }
        for (i = 0; i < w.people.length; i++) {
            p = w.people[i];
            if (!p.prLead || !p.prMate) continue;
            if (p.prPause > 0) {
                p.x -= p.dir * p.speed * dt; p.dist -= p.speed * dt;
                p.prMate.x -= p.prMate.dir * p.prMate.speed * dt; p.prMate.dist -= p.prMate.speed * dt;
                p.prPause -= dt;
                if (p.prPause <= 0) p.dir = p.prDir;
            } else if (!p.prPaused && p.prStopX !== undefined && Math.abs(p.x - p.prStopX) < 2 && P.rain < 0.3) {
                p.prPaused = true;
                if (R() < 0.65) { p.prPause = 4 + R() * 5; p.prDir = p.dir; p.dir = -p.dir; addFloater(w, p.x - p.prDir * 2, p.y - 15); }
            }
        }
        // Corazón ocasional de la pareja del pícnic.
        if (P.rain < 0.35 && R() < dt * 0.045) { addFloater(w, pr.picnic.x, pr.picnic.y - 12); pr.picnic.kiss = 2; }

        coupleHearts(w, dt);
        stepPetals(w, dt, 0);
        stepFloaters(w, dt);
    }

    function drawMiradorLife(ctx, w, P, t) {
        var W = w.W, pr = w.pr, i, k;

        // Globos de papel (cantoya) flotando en el cielo (recortados con w.sky).
        if (P.night > 0.25 && P.rain < 0.35) {
            var lAlpha = clamp((P.night - 0.25) * 1.8, 0, 1) * (1 - P.rain * 2.5);
            for (i = 0; i < pr.skyLanterns.length; i++) {
                var sl = pr.skyLanterns[i], sx = Math.round(sl.x), sy = Math.round(sl.y);
                if (sx < 0 || sx >= W || sy >= w.sky[sx] - 1) continue;
                var fl = OPT.noFlash ? 0.94 : (0.86 + 0.14 * Math.sin(t * 4 + sl.ph));
                ctx.globalAlpha = 0.24 * lAlpha * fl;
                disc(ctx, sx, sy, sl.big ? 4 : 3, sl.col);
                ctx.globalAlpha = lAlpha;
                if (sl.big) {
                    skyDot(ctx, w, sx - 1, sy - 2, sl.col, 3);
                    skyDot(ctx, w, sx - 1, sy - 1, sl.col, 3);
                    skyDot(ctx, w, sx - 1, sy, "#ff9c48", 3);
                    skyDot(ctx, w, sx, sy - 1, "#fff6d0", 1);
                } else {
                    skyDot(ctx, w, sx, sy - 1, sl.col, 2);
                    skyDot(ctx, w, sx, sy, "#fff4c8", 2);
                }
            }
            ctx.globalAlpha = 1;
        }

        // Tren iluminado cruzando el viaducto del valle.
        if (pr.train) {
            var tr = pr.train, tx0 = Math.round(tr.x), ty0 = pr.viaductY - 2, td = tr.dir;
            var body = css(mix(lit([68, 74, 96], P), P.haze, 0.22));
            for (k = 0; k < 5; k++) {
                var cx = tx0 - td * k * 6;
                if (cx < -6 || cx > W + 4) continue;
                if (ty0 >= pr.hill[clamp(cx, 0, W - 1)]) continue;
                rect(ctx, cx, ty0, 5, 2, body);
                if (P.night > 0.25) {
                    rect(ctx, cx + 1, ty0, 1, 1, "#ffe090");
                    rect(ctx, cx + 3, ty0, 1, 1, "#ffe090");
                }
            }
            // Faro delantero y pequeña estela de vapor.
            var headX = td > 0 ? tx0 + 5 : tx0 - 1;
            if (P.night > 0.3 && headX >= 0 && headX < W && ty0 < pr.hill[headX]) rect(ctx, headX, ty0 + 1, 1, 1, "#fff6c8");
            ctx.globalAlpha = 0.35;
            for (k = 0; k < 3; k++) {
                var smx = Math.round(tx0 - td * (3 + k * 4));
                if (smx >= 0 && smx < W && ty0 - 2 - k < pr.hill[smx]) rect(ctx, smx, ty0 - 2 - k, 2, 1, "#dce4f4");
            }
            ctx.globalAlpha = 1;
        }

        // Autos lejanos con faritos sobre la carretera del valle.
        if (P.night > 0.35) {
            for (i = 0; i < pr.valleyCars.length; i++) {
                var vc = pr.valleyCars[i];
                var vx = Math.round(W * (0.94 - vc.t * 0.62));
                var vy = Math.round(w.yP - 2 - vc.t * (w.yP - pr.valleyTop - 6) + Math.sin(vc.t * 5.2) * 3);
                if (vx >= 1 && vx < W - 1 && vy < pr.hill[vx]) {
                    rect(ctx, vx, vy - 1, 1, 1, vc.dir > 0 ? "#fff4c0" : "#ff6060");
                    rect(ctx, vx + vc.dir, vy - 1, 1, 1, vc.dir > 0 ? "#ff6060" : "#fff4c0");
                }
            }
        }

        // Columpio que se mece bajo la rama derecha del árbol.
        var sw = pr.swing, dx = Math.round(Math.sin(sw.ang) * sw.len), dy = Math.round(Math.cos(sw.ang) * sw.len);
        var sx0 = sw.x, sy0 = sw.topY, sx1 = sx0 + dx, sy1 = sy0 + dy;
        var rope = C([208, 192, 156], P), seat = C([150, 102, 70], P), seatL = C([192, 138, 96], P);
        pixLine(ctx, sx0 - 3, sy0, sx1 - 3, sy1, rope, 1);
        pixLine(ctx, sx0 + 3, sy0 - 1, sx1 + 3, sy1, rope, 1);
        rect(ctx, sx1 - 5, sy1, 11, 2, seat);
        rect(ctx, sx1 - 5, sy1, 11, 1, seatL);

        // Mariposas de día.
        if (P.amb > 0.5 && P.rain < 0.25 && !P.snow) {
            for (i = 0; i < pr.butterflies.length; i++) {
                var bf = pr.butterflies[i], bx = Math.round(bf.x), by = Math.round(bf.y);
                var open = Math.floor(t * 9 + bf.ph) % 2 === 0;
                var bcol = C(bf.col, P);
                if (open) {
                    rect(ctx, bx - 1, by, 1, 1, bcol);
                    rect(ctx, bx + 1, by, 1, 1, bcol);
                    rect(ctx, bx, by + 1, 1, 1, C([50, 44, 52], P));
                } else {
                    rect(ctx, bx, by - 1, 1, 2, bcol);
                }
            }
        }

        drawPetals(ctx, w, P);
        drawFloaters(ctx, w, P);
    }

    function pokeMirador(w, x, y) {
        var i, k, pr = w.pr, R = Math.random;
        // Columpio o copa del árbol: empuja el columpio y prende una ola en los foquitos.
        var T = pr.tree, sw = pr.swing;
        if ((Math.abs(x - sw.x) < 12 && y >= sw.topY - 4 && y <= sw.topY + sw.len + 10) ||
            (Math.abs(x - T.x) < Math.round(34 * T.ts) && y >= T.cY - Math.round(20 * T.ts) && y <= T.y + 2)) {
            sw.vel = (x < sw.x ? 1 : -1) * 2.4;
            T.wave = 2.2;
            for (k = 0; k < 6; k++) spawnPetal(w, T.x + (R() - 0.5) * 34, T.cY + (R() - 0.5) * 14, true);
            return "swing";
        }
        // Telescopio: lanza una estrella fugaz hacia donde apunta y suelta un corazón.
        var pc = pr.picnic;
        if (Math.abs(x - pc.teleX) < 10 && y >= pc.teleY - 18 && y <= pc.teleY + 4) {
            pr.teleSpark = 1.4;
            w.meteors.push({ x: clamp(pc.teleX + 18, 12, w.W - 12), y: Math.max(8, Math.round(w.base * 0.22)), vx: 78, vy: 26, life: 0.9 });
            addFloater(w, pc.x, pc.y - 12);
            return "telescope";
        }
        // Linterna de pícnic.
        if (Math.abs(x - (pc.x - 10)) < 7 && Math.abs(y - (pc.y - 3)) < 7) {
            pc.lanternBoost = 8;
            return "lantern";
        }
        // Pareja del pícnic o bancas del mirador.
        if (Math.abs(x - pc.x) < 14 && Math.abs(y - (pc.y - 5)) < 10) {
            addFloater(w, pc.x - 2, pc.y - 12);
            addFloater(w, pc.x + 4, pc.y - 14);
            pc.kiss = 2.5;
            return "couple";
        }
        for (i = 0; i < pr.benches.length; i++) {
            var bn = pr.benches[i];
            if (Math.abs(x - bn.x) < 12 && Math.abs(y - (bn.y - 4)) < 10) {
                addFloater(w, bn.x, bn.y - 12);
                bn.kiss = 2.5;
                return "bench";
            }
        }
        // Postes con farol.
        for (i = 0; i < pr.posts.length; i++) {
            var ps = pr.posts[i];
            if (Math.abs(x - ps.x) < 8 && y >= ps.y - 22 && y <= ps.y + 4) { ps.boost = 8; return "lantern"; }
        }
        if (Math.abs(x - pr.fgPost.x) < 12 && y >= pr.fgPost.y - Math.round(w.H * 0.18)) { pr.fgPost.boost = 8; return "lantern"; }

        // Pueblo o viaducto del valle: manda el tren iluminado y aviva las luces.
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y >= pr.valleyTop - 4 && y < pr.hill[sx] - 4) {
            pr.valleySpark = 4;
            if (!pr.train) {
                var td = x < w.W * 0.5 ? 1 : -1;
                pr.train = { x: td > 0 ? -32 : w.W + 32, dir: td, speed: 12 };
            } else {
                pr.train.speed = 14;
            }
            return "valley";
        }

        // Cielo nocturno o atardecer: suelta un globo de papel (deseo) y una estrella fugaz.
        if (y < w.sky[sx] && (P_night(w) > 0.3 || w.hour >= 17.5 || w.hour < 6.5)) {
            if (pr.skyLanterns.length < 14) {
                pr.skyLanterns.push({
                    x: x, y: Math.min(w.sky[sx] - 3, Math.max(y + 10, w.base * 0.72)),
                    vy: 3.0 + R() * 1.4, vx: (R() - 0.5) * 2.5, ph: R() * 6, big: true, col: "#ffd27a"
                });
            }
            var dm = x < w.W * 0.5 ? 1 : -1;
            w.meteors.push({ x: x, y: Math.max(4, y - 6), vx: dm * 76, vy: 24, life: 0.85 });
            return "wish";
        }
        return null;
    }

    SCENES.mirador = { create: createMirador, draw: drawMirador, front: drawMiradorFront, ambient: drawMiradorAmbient,
        step: stepMirador, life: drawMiradorLife, poke: pokeMirador };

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
    CRITTERS.pr_swan = sizedCritter(CRITTERS.pr_swan, 0.9, 1.1, 0);
})();
