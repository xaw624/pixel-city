// Colección descargable en código: Océano (motor pixel-city v2).
// Registra tres escenarios en SCENES:
//   - arrecife: arrecife de coral poco profundo con la superficie y el cielo arriba. Cabezo de coral
//     con mesa, cerebros, cuernos de ciervo, abanicos y anémona con peces payaso; cardúmenes que
//     giran juntos, tortugas (adulta y cría), raya águila y raya de arena, pulpo que cambia de color,
//     mero con su pez limpiador, cangrejos, caballitos de mar, almejas gigantes, tiburón de arrecife
//     que asusta a los cardúmenes, buzos, esnorquelista y bote de buceo anclado.
//   - mar_abierto: mar abierto con rayos de sol que se mueven. Ballena jorobada con su cría (motivo
//     principal) que sube a respirar y sopla, bola de sardinas cazada por delfines que saltan,
//     mantarrayas, medusas, tortuga, jureles, bosque de kelp en las orillas y lancha de avistamiento.
//   - naufragio: galeón hundido en el fondo con su cofre del tesoro. Morena en un ojo de buey, rape
//     con su linterna, peces linterna, medusas, jureles que rodean el mástil, mero, cangrejos y buzos
//     con lámpara.
// De noche bajo el agua todo se oscurece y aparece la bioluminiscencia: plancton que se enciende al
// pasar algo (o al tocarlo), medusas y peces linterna que brillan. La lluvia y la tormenta se notan
// en la superficie (gotas, anillos, oleaje) y en la luz.
(function () {
    "use strict";

    // ---------- paletas ----------

    var OC_BIO = [110, 236, 255];          // plancton y medusas de noche
    var OC_BIO2 = [150, 255, 200];
    var OC_LAMP = [255, 244, 204];         // lámparas de buzo
    var OC_SAND = [226, 206, 156];
    var OC_ROCK = [150, 128, 132];
    var OC_CORALS = [[244, 112, 140], [252, 150, 86], [182, 110, 206], [250, 208, 86], [96, 204, 184], [236, 92, 78],
        [124, 172, 240], [204, 230, 120]];
    var OC_TIPS = [[255, 226, 236], [255, 236, 190], [240, 220, 255], [255, 250, 210], [220, 255, 246], [255, 214, 200],
        [220, 236, 255], [244, 255, 214]];
    var OC_WETSUIT = [[232, 196, 52], [60, 150, 230], [236, 90, 80], [90, 200, 150], [240, 140, 50]];

    // ---------- utilidades ----------

    function ocProfile(R, W, base, amp, f1, f2) {
        var out = [], p1 = R() * 6.28, p2 = R() * 6.28, p3 = R() * 6.28;
        for (var x = 0; x < W; x++)
            out.push(Math.round(base + Math.sin(x * f1 + p1) * amp * 0.55 + Math.sin(x * f2 + p2) * amp * 0.3
                + Math.sin(x * f2 * 2.3 + p3) * amp * 0.15));
        return out;
    }

    // Línea de pixeles (Bresenham) de grosor wd.
    function ocLine(ctx, x0, y0, x1, y1, col, wd) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        wd = wd || 1;
        ctx.fillStyle = col;
        var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        var err = dx - dy, off = Math.floor(wd / 2), n = 0;
        while (n++ < 400) {
            ctx.fillRect(x0 - off, y0 - off, wd, wd);
            if (x0 === x1 && y0 === y1) break;
            var e2 = err * 2;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }

    // Luz bajo el agua para una paleta (se calcula una vez cada vez que cambia la paleta, ~30 s).
    // top/bot: color del agua arriba y abajo; A: luz que reciben los objetos; day: 0 noche .. 1 día.
    function ocL(w, P) {
        if (P.ocL && P.ocL.scene === w.scene) return P.ocL;
        var day = clamp(1 - P.night, 0, 1), dp = w.ocDeep;
        var dTop = mix([58, 184, 198], [26, 96, 156], dp), dBot = mix([18, 92, 134], [4, 20, 50], dp);
        var nTop = mix([14, 38, 74], [8, 22, 48], dp), nBot = mix([5, 14, 36], [2, 6, 18], dp);
        var top = mix(nTop, dTop, day), bot = mix(nBot, dBot, day);
        // Al amanecer y al atardecer la luz que entra es cálida.
        var warm = clamp(1 - Math.abs(P.night - 0.42) / 0.42, 0, 1) * (1 - P.rain);
        top = mix(top, mul(P.hor, 0.85), 0.32 * warm * (1 - dp * 0.6));
        bot = mix(bot, mul(P.hor, 0.4), 0.07 * warm);
        // Lluvia o cielo cubierto: luz gris y apagada.
        var veil = clamp(P.rain + (P.overcast || 0) * 0.6, 0, 1);
        var gray = mul([98, 114, 126], 0.3 + 0.7 * day);
        top = mix(top, gray, 0.34 * veil);
        bot = mix(bot, mul(gray, 0.35), 0.22 * veil);
        if (w.storm && P.rain > 0.3) { top = mul(top, 0.86); bot = mul(bot, 0.86); }
        var A = (0.44 + 0.56 * day) * (1 - 0.2 * veil) * (1 - 0.3 * dp);
        var L = { scene: w.scene, day: day, top: top, bot: bot, A: A, warm: warm, veil: veil, m: {} };
        L.fog = mix(top, bot, 0.42);
        L.night = mix([10, 26, 60], [4, 10, 30], dp);
        P.ocL = L;
        return L;
    }

    // Color de un objeto bajo el agua: el agua se come primero el rojo, la luz depende de la hora y
    // lo lejano (f) se pierde en el azul del agua.
    function ocC(w, P, c, f) {
        var L = ocL(w, P), a = w.ocAbs;
        var k = [c[0] * (1 - 0.45 * a), c[1] * (1 - 0.08 * a), Math.min(255, c[2] * (1 + 0.08 * a) + 12 * a)];
        k = mul(k, L.A);
        k = mix(k, L.night, 0.3 * (1 - L.day));
        return mix(k, L.fog, clamp((f || 0) + w.ocHaze, 0, 1));
    }
    function ocT(w, P, c, f) {
        var L = ocL(w, P), key = c[0] + "," + c[1] + "," + c[2] + "," + (f || 0);
        var m = L.m[key];
        if (!m) m = L.m[key] = css(ocC(w, P, c, f));
        return m;
    }
    // Colores de un bicho, recalculados solo cuando cambia la paleta.
    function ocPal(w, a, P, list) {
        if (a.cP !== P) {
            a.cP = P;
            a.cc = [];
            for (var i = 0; i < list.length; i++) a.cc.push(list[i] ? ocT(w, P, list[i], a.fog) : null);
        }
        return a.cc;
    }
    function ocNight(w) { return w.ocN || 0; }
    // Brillo propio (bioluminiscencia, lámparas): no depende de la luz del agua.
    function glow(ctx, x, y, r, col, a) {
        ctx.globalAlpha = a;
        disc(ctx, x, y, r, col);
        ctx.globalAlpha = 1;
    }

    // ---------- mundo común ----------

    function ocInit(w, yW, hasSky) {
        var W = w.W, H = w.H, x;
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        w.critters = [];
        w.noSnow = true; w.noGulls = true; w.noBoats = true; w.noWater = true; w.crowd = 0.01;
        w.ocSkyOK = hasSky;
        w.yW = yW;                                                           // línea del agua
        w.yH = hasSky ? yW - Math.max(5, Math.round(H * 0.026)) : 0;         // horizonte
        // El motor reparte sol, luna, estrellas y nubes según w.base; sin cielo visible solo debe ser > 0.
        w.base = hasSky ? w.yH : Math.round(H * 0.3);
        w.axis = w.base;
        w.yP = H - 4;
        w.ground = H - 4;
        w.lanes = [H - 3];
        // Silueta contra el cielo: el horizonte del mar (o nada, si no se ve el cielo).
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(w.yH);
        w.oc = [];
        w.ocSchools = [];
        w.ocBub = [];
        w.ocFx = [];
        w.ocClams = [];
        w.ocT = 0;
        w.ocN = 0;
        w.ocTick = 0;
        w.ocS = clamp(H / 270, 0.8, 1.6);    // escala de los motivos grandes
        w.ocHaze = 0.04;
        w.ocSurge = 1;
    }

    function ocFinish(w, R) {
        genSky(w, R);
        initLife(w, R);
        w.month = today(w).getMonth();
        w.rainChance = 0.2;
    }

    // Lo que el motor común haría fuera de lugar bajo el agua: nadie camina por el fondo, la lluvia
    // y la nieve se detienen en la superficie y lo que vuela no baja del horizonte.
    function ocStepCommon(w, dt, hour, P) {
        var R = Math.random, i;
        w.people.length = 0;
        w.odd.length = 0;
        w.pigeons.length = 0;
        w.balloons.length = 0;
        if (w.fog > 0.45) w.fog = 0.45;
        if (!w.ocSkyOK) {
            w.flyer = null; w.timers.flyer = 30; w.jets = null;
            w.planes.length = 0; w.flocks.length = 0; w.rockets.length = 0; w.sparks.length = 0;
            w.show = 0; w.fog = 0;
        } else if (w.flyer) {
            var f = w.flyer;
            if (f.kind === "balloon" && f.y > f.ty) f.y = f.ty;
            if (f.kind !== "ufo" && f.y > w.yH - 14) f.y = w.yH - 14;
        }
        var lo = w.yH + 1, hi = w.yW;
        for (i = 0; i < w.drops.length; i++) {
            var dp = w.drops[i];
            if (!w.ocSkyOK) dp.floor = -6;
            else if (dp.floor < lo || dp.floor > hi + 1) dp.floor = lo + R() * (hi - lo);
        }
        // Noche según la hora (la tormenta oscurece, pero no despierta la bioluminiscencia).
        var hn = hour >= 20 || hour < 5 ? 1 : (hour >= 18.5 ? (hour - 18.5) / 1.5 : (hour < 6.5 ? (6.5 - hour) / 1.5 : 0));
        w.ocN = Math.max(hn, P.rain * 0.25);
        // Marejada: con lluvia y tormenta las plantas se mecen más.
        w.ocSurge = 1 + P.rain * 0.6 + (w.storm && P.rain > 0.3 ? 1.2 : 0);
    }

    // ---------- agua, superficie, rayos de sol ----------

    // Columna de agua de y0 hacia abajo: franjas con tramado entre ellas, como el cielo del motor.
    function ocDrawWater(ctx, w, P, y0) {
        var L = ocL(w, P), W = w.W, H = w.H, bh = Math.max(3, Math.round(H / 60)), prev = null, n = 0;
        for (var y = y0; y < H; y += bh, n++) {
            var d = (y + bh / 2 - y0) / Math.max(1, H - y0);
            var col = css(mix(L.top, L.bot, Math.pow(clamp(d, 0, 1), 0.85)));
            rect(ctx, 0, y, W, bh, col);
            if (prev) {
                ctx.fillStyle = prev;
                for (var x = n % 2; x < W; x += 2) ctx.fillRect(x, y, 1, 1);
            }
            prev = col;
        }
    }

    // Mar visto desde arriba entre el horizonte y la línea del agua.
    function ocDrawSeaBand(ctx, w, P) {
        var y0 = w.yH, n = w.yW - w.yH, W = w.W;
        var near = mix(P.waterDeep, [20, 70, 110], 0.25 * (1 - P.night)), far = mix(P.water, P.hor, 0.35);
        for (var r = 0; r < n; r++) {
            var col = css(mix(far, near, r / Math.max(1, n - 1)));
            rect(ctx, 0, y0 + r, W, 1, col);
        }
        rect(ctx, 0, y0, W, 1, css(mix(P.hor, P.water, 0.3)));
    }

    // Altura de la ola en la columna x (pixeles por encima de la línea del agua).
    function ocWave(w, x, t) {
        var A = 0.55 + w.rain * 0.9 + (w.storm && w.rain > 0.3 ? 1.4 : 0);
        return A * (Math.sin(x * 0.19 + t * 1.4) + 0.55 * Math.sin(x * 0.071 - t * 0.83 + 1.3));
    }

    // Superficie (capa ambiental): crestas, espuma con tormenta, brillo del sol en el mar lejano,
    // la cara de abajo del agua que refleja la luz y los anillos de la lluvia vistos desde abajo.
    function ocDrawSurface(ctx, w, P, t) {
        var W = w.W, yW = w.yW, L = ocL(w, P), x, h;
        var body = css(L.top), crest = css(mix(L.top, [255, 255, 255], 0.3 + 0.25 * L.day));
        var foam = css(lit([236, 242, 246], P)), under = css(mix(L.top, [255, 255, 255], 0.16 + 0.3 * L.day));
        var storm = w.storm && P.rain > 0.3, tick = Math.floor(t * 4);
        // Ondas que se desplazan en el mar lejano.
        ctx.fillStyle = css(mix(P.water, [255, 255, 255], 0.3));
        var bandH = yW - w.yH;
        for (var i = 0; i < Math.round(W / 14); i++) {
            var ry = w.yH + 1 + (i * 3) % Math.max(1, bandH - 1);
            var rx = (hash2(i, 1) * W + t * (2 + hash2(i, 3) * 4) * (i % 2 ? 1 : -1)) % W;
            if (rx < 0) rx += W;
            ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 1.5 + i);
            ctx.fillRect(Math.round(rx), ry, 2 + Math.round(hash2(i, 2) * 5), 1);
        }
        ctx.globalAlpha = 1;
        // Brillo del sol o de la luna sobre el mar, si se ven.
        var sun = sunPos(w, P.hour), moon = moonPos(w, P.hour), src = sun || moon;
        if (src && src.y < w.yH && L.veil < 0.6) {
            var gc = sun ? css(mix([255, 246, 214], [255, 170, 110], sun.low)) : "#f4f1dc";
            for (var y = w.yH + 1; y < yW; y++) {
                var ww = Math.round((sun ? 2 : 1) + hash2(y, tick) * (sun ? 6 : 3));
                ctx.globalAlpha = (sun ? 0.6 : 0.45) * (1 - L.veil);
                rect(ctx, src.x - Math.floor(ww / 2) + Math.round(hash2(y + 77, tick) * 4 - 2), y, ww, 1, gc);
            }
            ctx.globalAlpha = 1;
        }
        // Crestas: el agua sube sobre la línea.
        for (x = 0; x < W; x++) {
            h = Math.round(ocWave(w, x, t));
            if (h > 1) { ctx.fillStyle = body; ctx.fillRect(x, yW - h + 1, 1, h - 1); }
            ctx.fillStyle = storm && h >= 2 && hash2(x >> 1, tick) < 0.6 ? foam : crest;
            ctx.fillRect(x, yW - Math.max(0, h), 1, 1);
        }
        // Cara de abajo de la superficie: un espejo que tiembla.
        ctx.fillStyle = under;
        for (x = 0; x < W; x += 2) {
            var v = Math.sin(x * 0.31 + t * 2.1) + Math.sin(x * 0.13 - t * 1.3);
            ctx.globalAlpha = 0.35 + 0.2 * v;
            ctx.fillRect(x, yW + 1 + (v > 0.6 ? 1 : 0), 2, 1);
        }
        ctx.globalAlpha = 1;
        // Lluvia vista desde abajo: anillos que se abren bajo la superficie.
        if (P.rain > 0.05) {
            var nr = Math.round(W / 10 * P.rain);
            ctx.fillStyle = under;
            for (i = 0; i < nr; i++) {
                var cyc = Math.floor(t * 2 + hash2(i, 9) * 4), age = (t * 2 + hash2(i, 9) * 4) % 1;
                var cx = Math.round(hash2(i, cyc) * W), rr = 1 + Math.round(age * 4);
                ctx.globalAlpha = 0.55 * (1 - age);
                ctx.fillRect(cx - rr, yW + 2, 1, 1);
                ctx.fillRect(cx + rr, yW + 2, 1, 1);
                ctx.fillRect(cx - rr + 1, yW + 3, rr * 2 - 1, 1);
            }
            ctx.globalAlpha = 1;
        }
    }

    // Techo de agua visto desde muy abajo (naufragio): la superficie tiembla lejos, con su luz.
    function ocDrawCeiling(ctx, w, P, t, h) {
        var W = w.W, L = ocL(w, P), x;
        ctx.fillStyle = css(mix(L.top, [255, 255, 255], 0.12 + 0.25 * L.day));
        for (var r = 0; r < 3; r++)
            for (x = 0; x < W; x += 2) {
                var v = Math.sin(x * 0.11 + t * 0.9 + r * 2) + Math.sin(x * 0.047 - t * 0.6 + r);
                if (v < 0.5) continue;
                ctx.globalAlpha = clamp((v - 0.5) * 0.4, 0, 0.5) * (0.35 + 0.65 * L.day) * (1 - r * 0.25);
                ctx.fillRect(x, 1 + r * Math.max(2, Math.round(h * 0.3)), 2, 1);
            }
        ctx.globalAlpha = 1;
        if (P.rain > 0.05) {
            var nr = Math.round(W / 14 * P.rain);
            for (var i = 0; i < nr; i++) {
                var cyc = Math.floor(t * 2 + hash2(i, 9) * 4), age = (t * 2 + hash2(i, 9) * 4) % 1;
                var cx = Math.round(hash2(i, cyc) * W), rr = 1 + Math.round(age * 3);
                ctx.globalAlpha = 0.4 * (1 - age) * (0.4 + 0.6 * L.day);
                ctx.fillRect(cx - rr, 1, rr * 2 + 1, 1);
            }
            ctx.globalAlpha = 1;
        }
    }

    // Rayos de luz que bajan desde la superficie y se mecen despacio; de día del sol (cálidos al
    // atardecer), de noche, débiles, de la luna. Se inclinan alejándose de la fuente de luz.
    function ocInitRays(w, R, n) {
        w.ocRays = [];
        for (var i = 0; i < n; i++)
            w.ocRays.push({ x: (i + 0.2 + R() * 0.6) / n * (w.W + 60) - 30, w: ri(R, 3, 8), ph: R() * 6.28, sw: 6 + R() * 14, len: 0.55 + R() * 0.45 });
    }
    function ocDrawRays(ctx, w, P, t, y0, y1, k0) {
        var L = ocL(w, P), sun = sunPos(w, P.hour), moon = moonPos(w, P.hour), k, col, src;
        if (sun && L.day > 0.15) { src = sun; k = L.day * (1 - 0.85 * L.veil); col = mix([255, 250, 220], [255, 186, 120], Math.max(sun.low, L.warm * 0.8)); }
        else if (moon && P.night > 0.7) { src = moon; k = 0.35 * (1 - L.veil); col = [196, 214, 255]; }
        else return;
        k *= k0 || 1;
        if (k < 0.04) return;
        var tilt = -clamp((src.x - w.W / 2) / w.W, -0.6, 0.6) * 0.8, len = y1 - y0, cs = css(col);
        ctx.fillStyle = cs;
        for (var i = 0; i < w.ocRays.length; i++) {
            var r = w.ocRays[i], bx = r.x + Math.sin(t * 0.11 + r.ph) * r.sw, br = 0.55 + 0.45 * Math.sin(t * 0.37 + r.ph * 3);
            var rl = len * r.len, st = w.H > 400 ? 4 : (w.H > 300 ? 3 : 2);
            for (var y = 0; y < rl; y += st) {
                var u = y / rl;
                ctx.globalAlpha = 0.16 * k * br * Math.pow(1 - u, 1.4);
                ctx.fillRect(Math.round(bx + y * tilt), y0 + y, Math.round(r.w * (1 + u * 0.7)), st);
            }
        }
        ctx.globalAlpha = 1;
    }

    // Cáusticas: la red de luz que dibujan las olas sobre la arena.
    function ocCaustics(ctx, w, P, t, floor, rows, k0) {
        var L = ocL(w, P), k = L.day * (1 - 0.8 * L.veil) * (k0 || 1);
        if (k < 0.12) return;
        ctx.fillStyle = css(mix(L.top, [255, 255, 236], 0.65));
        for (var x = 0; x < w.W; x += 2) {
            var y = floor[x];
            for (var r = 0; r < rows; r += 2) {
                var v = Math.sin(x * 0.42 + r * 0.9 + t * 1.6) + Math.sin(x * 0.23 - r * 1.3 - t * 1.1);
                if (v > 1.3) {
                    ctx.globalAlpha = k * 0.4 * (1 - r / rows);
                    ctx.fillRect(x, y + r + 1, 2, 1);
                }
            }
        }
        ctx.globalAlpha = 1;
    }

    // ---------- bioluminiscencia: plancton en una rejilla ----------
    // Cada celda tiene a lo más un punto de plancton; brilla (g) cuando algo pasa cerca o lo tocas
    // y se apaga en un par de segundos. Solo de noche.
    function ocPlankInit(w, R, y0, y1) {
        var cs = 4, cols = Math.ceil(w.W / cs), rows = Math.max(1, Math.ceil((y1 - y0) / cs));
        var pk = { cs: cs, cols: cols, rows: rows, y0: y0, g: [], px: [], py: [], act: [] };
        for (var i = 0; i < cols * rows; i++) {
            pk.g.push(0);
            pk.px.push(R() < 0.6 ? ri(R, 0, cs - 1) : -1);
            pk.py.push(ri(R, 0, cs - 1));
        }
        w.ocPk = pk;
    }
    // Enciende las celdas alrededor de (x, y); solo se recorren las encendidas (lista act).
    function ocExcite(w, x, y, a, r) {
        var pk = w.ocPk;
        if (!pk || w.ocN < 0.3) return;
        r = r || 0;
        if (OPT.noFlash) a *= 0.7;
        var c0 = Math.max(0, Math.floor((x - r) / pk.cs)), c1 = Math.min(pk.cols - 1, Math.floor((x + r) / pk.cs));
        var r0 = Math.max(0, Math.floor((y - r - pk.y0) / pk.cs)), r1 = Math.min(pk.rows - 1, Math.floor((y + r - pk.y0) / pk.cs));
        for (var rr = r0; rr <= r1; rr++)
            for (var cc = c0; cc <= c1; cc++) {
                var k = rr * pk.cols + cc;
                if (pk.px[k] < 0 || pk.g[k] >= a) continue;
                if (pk.g[k] === 0) pk.act.push(k);
                pk.g[k] = a;
            }
    }
    function ocStepPlank(w, dt) {
        var pk = w.ocPk;
        if (!pk) return;
        var g = pk.g, act = pk.act, f = Math.pow(0.55, dt), i, k;
        if (w.ocN < 0.3) { for (i = 0; i < act.length; i++) g[act[i]] = 0; act.length = 0; return; }
        for (i = act.length - 1; i >= 0; i--) {
            k = act[i];
            g[k] *= f;
            if (g[k] < 0.03) { g[k] = 0; act[i] = act[act.length - 1]; act.pop(); }
        }
        // Chispas sueltas: un punto aquí y allá se enciende solo.
        var n = g.length, spont = n * 0.02 * dt * (OPT.noFlash ? 0.5 : 1);
        while (spont > Math.random()) {
            k = Math.floor(Math.random() * n);
            if (pk.px[k] >= 0 && g[k] < 0.3) { if (g[k] === 0) act.push(k); g[k] = 0.3 + Math.random() * 0.25; }
            spont -= 1;
        }
    }
    function ocDrawPlank(ctx, w) {
        var pk = w.ocPk, nf = clamp((w.ocN - 0.3) / 0.5, 0, 1);
        if (!pk || nf <= 0) return;
        var c1 = css(OC_BIO), c2 = css(mix(OC_BIO, [255, 255, 255], 0.6)), g = pk.g, cols = pk.cols, cs = pk.cs, act = pk.act;
        for (var i = 0; i < act.length; i++) {
            var k = act[i], v = g[k];
            if (v < 0.05) continue;
            var x = (k % cols) * cs + pk.px[k], y = pk.y0 + Math.floor(k / cols) * cs + pk.py[k];
            if (v > 0.5) {
                ctx.globalAlpha = 0.22 * v * nf;
                ctx.fillStyle = c1;
                ctx.fillRect(x - 1, y - 1, 3, 3);
            }
            ctx.globalAlpha = Math.min(1, v * 1.25) * nf;
            ctx.fillStyle = v > 0.75 && !OPT.noFlash ? c2 : c1;
            ctx.fillRect(x, y, 1, 1);
        }
        ctx.globalAlpha = 1;
    }

    // ---------- burbujas y efectos ----------

    function ocBubble(w, x, y, n, spread, big, top) {
        var R = Math.random;
        for (var i = 0; i < n && w.ocBub.length < 180; i++)
            w.ocBub.push({ x: x + (R() - 0.5) * (spread || 2), y: y + R() * (spread || 2) * 0.6, v: 7 + R() * 8 + (big ? 3 : 0),
                r: big ? ri(R, 1, 2) : (R() < 0.75 ? 0 : 1), ph: R() * 6.28, top: top === undefined ? w.yW + 2 : top });
    }
    function ocStepBub(w, dt) {
        for (var i = w.ocBub.length - 1; i >= 0; i--) {
            var b = w.ocBub[i];
            b.v = Math.min(b.v + dt * 5, 28);
            b.y -= b.v * dt;
            b.ph += dt * 5;
            b.x += Math.sin(b.ph) * dt * 4;
            if (w.ocN > 0.3 && Math.random() < 0.2) ocExcite(w, b.x, b.y, 0.35);
            if (b.y < b.top) {
                if (w.ocSkyOK && b.r > 0) ocFx(w, "ring", b.x, w.yW + 1, 0, 0, 0.8);
                w.ocBub.splice(i, 1);
            }
        }
    }
    function ocDrawBub(ctx, w, P) {
        var L = ocL(w, P), c = css(mix(L.top, [255, 255, 255], 0.45 + 0.25 * L.day)), hi = css(mix(L.top, [255, 255, 255], 0.85));
        ctx.globalAlpha = 0.5 + 0.35 * L.day;
        for (var i = 0; i < w.ocBub.length; i++) {
            var b = w.ocBub[i], x = Math.round(b.x), y = Math.round(b.y);
            if (b.r === 0) rect(ctx, x, y, 1, 1, c);
            else if (b.r === 1) { rect(ctx, x, y, 2, 2, c); rect(ctx, x, y, 1, 1, hi); }
            else {
                ctx.fillStyle = c;
                ctx.fillRect(x, y - 1, 2, 1); ctx.fillRect(x, y + 2, 2, 1);
                ctx.fillRect(x - 1, y, 1, 2); ctx.fillRect(x + 2, y, 1, 2);
                rect(ctx, x, y, 1, 1, hi);
            }
        }
        ctx.globalAlpha = 1;
    }

    // Efectos sueltos: tinta de pulpo, monedas, soplido de ballena, salpicaduras, arena, anillos.
    function ocFx(w, k, x, y, vx, vy, life, c) {
        if (w.ocFx.length > 220) return null;
        var f = { k: k, x: x, y: y, vx: vx || 0, vy: vy || 0, life: life, max: life, c: c };
        w.ocFx.push(f);
        return f;
    }
    function ocStepFx(w, dt) {
        for (var i = w.ocFx.length - 1; i >= 0; i--) {
            var f = w.ocFx[i];
            f.life -= dt;
            if (f.life <= 0) { w.ocFx.splice(i, 1); continue; }
            if (f.k === "spray" || f.k === "drop" || f.k === "coin") {
                f.vy += (f.k === "coin" ? (f.y > w.yW ? 30 : 60) : 60) * dt;
                if (f.k === "coin") f.vx *= Math.pow(0.4, dt);
                if ((f.k === "spray" || f.k === "drop") && f.y > w.yW && f.vy > 0) f.life = 0;
                if (f.k === "coin" && f.floor && f.y >= f.floor) { f.y = f.floor; f.vy = 0; f.vx = 0; }
            } else if (f.k === "ink" || f.k === "sand") { f.vx *= Math.pow(0.3, dt); f.vy *= Math.pow(0.3, dt); f.vy -= (f.k === "sand" ? -1 : 1) * dt; }
            f.x += f.vx * dt;
            f.y += f.vy * dt;
        }
    }
    function ocDrawFx(ctx, w, P, t) {
        var L = ocL(w, P);
        for (var i = 0; i < w.ocFx.length; i++) {
            var f = w.ocFx[i], u = f.life / f.max, x = Math.round(f.x), y = Math.round(f.y);
            if (f.k === "ink") {
                var r = 2 + (1 - u) * 7;
                ctx.globalAlpha = 0.5 * u;
                disc(ctx, x, y, r, css(mix(L.bot, [10, 8, 20], 0.7)));
                ctx.globalAlpha = 0.6 * u;
                disc(ctx, x + 1, y + 1, r * 0.55, "#0a0814");
            } else if (f.k === "sand") {
                ctx.globalAlpha = 0.45 * u;
                disc(ctx, x, y, 1 + (1 - u) * 4, ocT(w, P, OC_SAND, 0.2));
            } else if (f.k === "spray") {
                ctx.globalAlpha = 0.75 * u;
                rect(ctx, x, y, 1, 2, css(lit([236, 242, 250], P)));
            } else if (f.k === "drop") {
                ctx.globalAlpha = 0.85;
                rect(ctx, x, y, 1, 1, css(mix(L.top, [255, 255, 255], 0.6)));
            } else if (f.k === "ring") {
                var rr = Math.round((1 - u) * 4) + 1;
                ctx.globalAlpha = 0.7 * u;
                rect(ctx, x - rr, y - 1, 1, 1, css(mix(L.top, [255, 255, 255], 0.6)));
                rect(ctx, x + rr, y - 1, 1, 1, css(mix(L.top, [255, 255, 255], 0.6)));
            } else if (f.k === "coin") {
                ctx.globalAlpha = 1;
                rect(ctx, x, y, 1, 1, Math.floor(t * 8 + i) % 3 === 0 && !OPT.noFlash ? "#fff4c0" : css(ocC(w, P, OC_GOLD_A, 0)));
            } else if (f.k === "spark") {
                ctx.globalAlpha = u;
                rect(ctx, x, y, 1, 1, "#ffffff");
                if (u > 0.5) { ctx.globalAlpha = u * 0.5; rect(ctx, x - 1, y, 3, 1, "#ffffff"); rect(ctx, x, y - 1, 1, 3, "#ffffff"); }
            }
        }
        ctx.globalAlpha = 1;
    }
    var OC_GOLD_A = [255, 206, 84];

    // ---------- peces ----------

    // Pez chico de cardumen (3 a 6 pixeles): lomo, vientre, ojo y una cola que coletea.
    function ocMini(ctx, x, y, d, n, cb, cl, ce, wag) {
        x = Math.round(x); y = Math.round(y);
        var x0 = x - Math.floor(n / 2), head = d > 0 ? x0 + n - 1 : x0, tail = d > 0 ? x0 : x0 + n - 1;
        ctx.fillStyle = cb;
        ctx.fillRect(d > 0 ? x0 + 1 : x0, y, n - 1, 1);
        if (n >= 4) ctx.fillRect(d > 0 ? x0 + 2 : x0 + 1, y - 1, n - 3, 1);
        if (wag) ctx.fillRect(tail, y, 1, 1);
        else { ctx.fillRect(tail, y - 1, 1, 1); ctx.fillRect(tail, y + 1, 1, 1); }
        if (n >= 4) { ctx.fillStyle = cl; ctx.fillRect(d > 0 ? x0 + 2 : x0 + 1, y + 1, n - 3, 1); }
        ctx.fillStyle = ce;
        ctx.fillRect(head - d * (n >= 5 ? 1 : 0), y, 1, 1);
    }

    // Pez de perfil paramétrico. cc: [lomo, cuerpo, vientre, aletas, ojo, marcas, blanco del ojo].
    // st: tall (cuerpo alto), fork (cola en horquilla), bars (n franjas), bands (posiciones 0..1),
    // spots (semilla de manchas), dorsal/anal (alto de las aletas), belly (proporción de abajo).
    function ocFish(ctx, x, y, d, L, h, cc, wag, st) {
        st = st || {};
        x = Math.round(x); y = Math.round(y);
        var bl = Math.max(3, Math.round(L * 0.8)), tl = Math.max(1, L - bl);
        var hx = x + d * Math.floor(L / 2), i, u, p, top, bot;
        var box = [hx, y, hx, y];
        for (i = 0; i < bl; i++) {
            u = i / (bl - 1);
            if (st.tall) p = Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * u)), 0.7) * (u < 0.55 ? 1 : 1 - (u - 0.55) * 1.1);
            else p = u < 0.3 ? 0.55 + 0.45 * Math.sin(u / 0.3 * Math.PI / 2) : 1 - 0.66 * Math.pow((u - 0.3) / 0.7, 1.3);
            var hh = Math.max(0.6, h * p);
            top = Math.round(y - hh);
            bot = Math.round(y + hh * (st.belly || 0.9));
            var cx = hx - d * i, n = bot - top + 1;
            var nb = Math.max(1, Math.round(n * 0.36)), nl = n >= 3 ? Math.max(1, Math.round(n * 0.28)) : 0;
            ctx.fillStyle = cc[0]; ctx.fillRect(cx, top, 1, nb);
            if (n - nb - nl > 0) { ctx.fillStyle = cc[1]; ctx.fillRect(cx, top + nb, 1, n - nb - nl); }
            if (nl) { ctx.fillStyle = cc[2]; ctx.fillRect(cx, bot - nl + 1, 1, nl); }
            if (cc[5]) {
                var mark = false;
                if (st.bars) mark = u > 0.12 && u < 0.92 && Math.floor(u * st.bars * 2) % 2 === 1;
                if (st.bands) for (var b = 0; b < st.bands.length; b++) if (Math.abs(u - st.bands[b]) < 0.6 / bl + 0.04) mark = true;
                if (mark) { ctx.fillStyle = cc[5]; ctx.fillRect(cx, top + (st.bands ? 0 : 1), 1, Math.max(1, n - (st.bands ? 0 : 2))); }
                else if (st.spots && n > 3 && hash2(i * 7 + st.spots, 3) < 0.45) {
                    ctx.fillStyle = cc[5];
                    ctx.fillRect(cx, top + 1 + Math.floor(hash2(i, st.spots) * (n - 2)), 1, 1);
                }
            }
            if (st.dorsal && u > 0.22 && u < 0.78) {
                var dh = Math.max(1, Math.round(st.dorsal * Math.sin((u - 0.22) / 0.56 * Math.PI)));
                ctx.fillStyle = cc[3]; ctx.fillRect(cx, top - dh, 1, dh);
                if (top - dh < box[1]) box[1] = top - dh;
            }
            if (st.anal && u > 0.45 && u < 0.82) { ctx.fillStyle = cc[3]; ctx.fillRect(cx, bot + 1, 1, st.anal); }
            if (top < box[1]) box[1] = top;
            if (bot > box[3]) box[3] = bot;
        }
        // Cola: dos lóbulos que se abren hacia atrás y coletean.
        var tw = Math.round(wag);
        ctx.fillStyle = cc[3];
        for (i = 0; i < tl; i++) {
            var sp = 1 + Math.round((i + 1) / tl * h * (st.tall ? 0.75 : 0.85));
            var tx = hx - d * (bl + i), ty = y + Math.round(tw * (i + 1) / tl);
            if (st.fork && i === tl - 1 && sp > 2) { ctx.fillRect(tx, ty - sp + 1, 1, sp - 1); ctx.fillRect(tx, ty + 1, 1, sp - 1); }
            else ctx.fillRect(tx, ty - sp + 1, 1, sp * 2 - 1);
        }
        var ex = hx - d * Math.max(1, Math.round(bl * 0.15)), ey = y - Math.max(0, Math.round(h * 0.3));
        if (L >= 13 && cc[6]) { ctx.fillStyle = cc[6]; ctx.fillRect(d > 0 ? ex - 1 : ex, ey, 2, 1); }
        ctx.fillStyle = cc[4];
        ctx.fillRect(ex, ey, 1, 1);
        var xa = hx - d * (L - 1);
        return [Math.min(hx, xa), box[1], Math.max(hx, xa), box[3]];
    }

    // Cuerpo por columnas a lo largo de una columna vertebral (ballena, delfín, tiburón).
    // ang: inclinación (+ hocico arriba); fx: hacia dónde mira (|fx| < 1 mientras da la vuelta);
    // prof(u) -> [alto arriba, alto abajo] (u: 0 hocico .. 1 cola); und(u): ondulación vertical;
    // cols: [lomo, costado, vientre, borde de luz]; pleat: pliegues en la garganta.
    function ocBody(ctx, cx, cy, L, ang, fx, prof, und, cols, pleat) {
        var ca = Math.cos(ang), sa = Math.sin(ang), lastX = null, box = [1e9, 1e9, -1e9, -1e9];
        for (var i = 0; i <= L; i++) {
            var u = i / L, s = (0.5 - u) * L;
            var x = Math.round(cx + s * ca * fx);
            if (x === lastX) continue;
            lastX = x;
            var y = cy - s * sa + (und ? und(u) : 0), pr = prof(u);
            var top = Math.round(y - pr[0]), bot = Math.round(y + pr[1]), n = bot - top + 1;
            if (n < 1) continue;
            var nb = Math.max(1, Math.round(n * 0.42)), nl = n >= 3 ? Math.round(n * 0.3) : 0;
            ctx.fillStyle = cols[0]; ctx.fillRect(x, top, 1, nb);
            if (n - nb - nl > 0) { ctx.fillStyle = cols[1]; ctx.fillRect(x, top + nb, 1, n - nb - nl); }
            if (nl > 0) {
                ctx.fillStyle = cols[2]; ctx.fillRect(x, bot - nl + 1, 1, nl);
                if (pleat && u < 0.45 && nl > 2) { ctx.fillStyle = cols[1]; for (var r = bot - nl + 2; r < bot; r += 2) ctx.fillRect(x, r, 1, 1); }
            }
            if (cols[3] && n > 2) { ctx.fillStyle = cols[3]; ctx.fillRect(x, top, 1, 1); }
            if (x < box[0]) box[0] = x;
            if (x > box[2]) box[2] = x;
            if (top < box[1]) box[1] = top;
            if (bot > box[3]) box[3] = bot;
        }
        return box;
    }
    // Punto sobre la columna vertebral (para aletas, ojos, soplos).
    function ocSpine(cx, cy, L, ang, fx, u, und) {
        var s = (0.5 - u) * L;
        return [cx + s * Math.cos(ang) * fx, cy - s * Math.sin(ang) + (und ? und(u) : 0)];
    }

    // ---------- bichos: movimiento común ----------

    function ocAgent(w, k, x, y, o) {
        var R = Math.random;
        var a = { k: k, x: x, y: y, vx: 0, vy: 0, dir: R() < 0.5 ? 1 : -1, ph: R() * 6.28, tm: 0, tx: x, ty: y,
            hx: x, hy: y, rx: 40, ry: 10, sp: 6, turn: 0.8, z: 0.5, sc: 1, boost: 0, flip: 0, fog: 0,
            y0: w.yW + 6, y1: w.H - 10, hb: null };
        for (var key in o) if (o.hasOwnProperty(key)) a[key] = o[key];
        w.oc.push(a);
        return a;
    }

    // Nada hacia un punto al azar de su zona; cambia de rumbo cada tanto.
    function ocWander(w, a, dt) {
        var R = Math.random;
        a.tm -= dt;
        var dx = a.tx - a.x, dy = a.ty - a.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (a.tm <= 0 || dd < 2) {
            a.tx = clamp(a.hx + (R() * 2 - 1) * a.rx, -12, w.W + 12);
            a.ty = clamp(a.hy + (R() * 2 - 1) * a.ry, a.y0, a.y1);
            a.tm = 5 + R() * 9;
            dx = a.tx - a.x; dy = a.ty - a.y;
            dd = Math.sqrt(dx * dx + dy * dy);
        }
        dd = dd || 1;
        var sp = a.sp * (a.boost > 0 ? 3 : 1) * (dd < 10 ? 0.4 + dd / 17 : 1) * (a.slow || 1);
        var k = Math.min(1, dt * a.turn * (a.boost > 0 ? 3 : 1));
        a.vx += (dx / dd * sp - a.vx) * k;
        a.vy += (dy / dd * sp * 0.55 - a.vy) * k;
        a.x += a.vx * dt;
        a.y = clamp(a.y + a.vy * dt, a.y0, a.y1);
        ocFace(a, dt);
    }
    function ocFace(a, dt) {
        if ((a.vx > 0.5 && a.dir < 0) || (a.vx < -0.5 && a.dir > 0)) { a.dir = -a.dir; a.flip = 0.35; }
        if (a.flip > 0) a.flip -= dt;
        if (a.boost > 0) a.boost -= dt;
        a.ph += dt * (1 + Math.abs(a.vx) * 0.12);
    }
    // Sale disparado lejos de (x, y).
    function ocFlee(w, a, x, y, s) {
        var dx = a.x - x, dy = a.y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (Math.abs(dx) < 1) dx = Math.random() < 0.5 ? -1 : 1;
        a.tx = clamp(a.x + (dx > 0 ? 1 : -1) * (s || 50), -12, w.W + 12);
        a.ty = clamp(a.y + dy / d * 20, a.y0, a.y1);
        a.tm = 2 + Math.random() * 2;
        a.boost = 1.4;
    }
    // Ancho aparente mientras se voltea (se encoge y se vuelve a abrir).
    function ocFlipK(a) { return a.flip > 0 ? 0.45 + 0.55 * Math.abs(Math.cos(a.flip / 0.35 * Math.PI)) : 1; }

    // ---------- cardúmenes ----------
    // Los peces siguen a un centro que pasea; cada uno guarda su lugar en la formación con retraso.
    // Al voltear el cardumen la formación se espeja poco a poco y todos giran juntos.
    function ocSchool(w, R, o) {
        var s = { x: o.x, y: o.y, hx: o.x, hy: o.y, rx: o.rx, ry: o.ry, tx: o.x, ty: o.y, tm: 0, vx: 0, vy: 0, dir: 1, face: 1,
            sp: o.sp || 8, n: o.n, z: o.z === undefined ? 0.5 : o.z, fog: o.fog || 0, scatter: 0, y0: o.y0, y1: o.y1,
            fish: [], glow: !!o.glow, cols: o.cols, ball: o.ball || 0, shine: !!o.shine, cP: null, night: o.night || 1, big: o.big || null,
            bh: o.bh || 0.18, bst: o.bst || { fork: true } };
        for (var i = 0; i < o.n; i++) {
            var a = R() * Math.PI * 2, r = Math.sqrt(R());
            var f = { ox: Math.cos(a) * r * o.sx, oy: Math.sin(a) * r * o.sy, x: 0, y: 0, dir: 1, ph: R() * 6.28, lag: 1 + R() * 1.6,
                bx: 0, by: 0, n: o.len - (R() < (o.kids === undefined ? 0.25 : o.kids) ? 1 : 0), ang: a, rad: 0.12 + r * 0.88 };
            f.x = s.x + f.ox; f.y = s.y + f.oy;
            s.fish.push(f);
        }
        w.ocSchools.push(s);
        return s;
    }
    function ocStepSchool(w, s, dt, t) {
        var R = Math.random, i;
        s.tm -= dt;
        var dx = s.tx - s.x, dy = s.ty - s.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (s.tm <= 0 || dd < 4) {
            var calm = w.ocN > 0.6 ? s.night : 1;
            s.tx = clamp(s.hx + (R() * 2 - 1) * s.rx * calm, -30, w.W + 30);
            s.ty = clamp(s.hy + (R() * 2 - 1) * s.ry * calm, s.y0, s.y1);
            s.tm = 4 + R() * 7;
            dx = s.tx - s.x; dy = s.ty - s.y;
            dd = Math.sqrt(dx * dx + dy * dy);
        }
        dd = dd || 1;
        var sp = s.sp * (1 + s.scatter * 2) * (w.ocN > 0.6 ? 0.55 + 0.45 * s.night : 1) * (dd < 12 ? 0.4 + dd / 20 : 1);
        var k = Math.min(1, dt * 0.9);
        s.vx += (dx / dd * sp - s.vx) * k;
        s.vy += (dy / dd * sp * 0.5 - s.vy) * k;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.vx > 0.8) s.dir = 1; else if (s.vx < -0.8) s.dir = -1;
        s.face += clamp(s.dir - s.face, -dt * 1.5, dt * 1.5);
        s.scatter = Math.max(0, s.scatter - dt * 0.35);
        var spread = 1 + s.scatter * 2.4, kf = dt * 2.2, ex = w.ocN > 0.3 && !(s.only && w.ocN < 0.45), tick = w.ocTick;
        for (i = 0; i < s.fish.length; i++) {
            var f = s.fish[i], gx, gy;
            if (s.ball) {
                // Bola de sardinas: giran en círculo alrededor del centro.
                f.ang += dt * (0.5 + f.lag * 0.25) * (i % 7 === 0 ? -1 : 1);
                gx = s.x + Math.cos(f.ang) * f.rad * s.ball * spread;
                gy = s.y + Math.sin(f.ang) * f.rad * s.ball * 0.6 * spread;
            } else {
                gx = s.x + f.ox * s.face * spread;
                gy = s.y + f.oy * spread + Math.sin(t * 1.3 + f.ph) * 1.5;
            }
            gx += f.bx; gy += f.by;
            var ox = f.x;
            f.x += (gx - f.x) * Math.min(1, kf * f.lag);
            f.y += (gy - f.y) * Math.min(1, kf * f.lag);
            f.y = clamp(f.y, s.y0 - 6, w.H - 2);
            var damp = Math.pow(0.35, dt);
            f.bx *= damp; f.by *= damp;
            var vx = (f.x - ox) / dt;
            if (vx > 1.2) f.dir = 1; else if (vx < -1.2) f.dir = -1;
            if (ex && (i & 3) === (tick & 3)) ocExcite(w, f.x, f.y, 0.55);
        }
    }
    // Asusta al cardumen desde (x, y): se abre, los cercanos salen disparados y el centro se aleja.
    function ocScare(w, s, x, y, k) {
        var R = Math.random;
        s.scatter = Math.max(s.scatter, k);
        var side = s.x >= x ? 1 : -1;
        s.tx = clamp(s.x + side * (50 + R() * 40), -30, w.W + 30);
        s.ty = clamp(s.y + (s.y > y ? 1 : -1) * 12, s.y0, s.y1);
        s.tm = 3 + R() * 2;
        for (var i = 0; i < s.fish.length; i++) {
            var f = s.fish[i], dx = f.x - x, dy = f.y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
            if (d < 28) { f.bx += dx / d * (28 - d) * 1.2 * k; f.by += dy / d * (28 - d) * 0.8 * k; }
        }
    }
    function ocDrawSchool(ctx, w, s, P, t) {
        if (s.only === "night" && w.ocN < 0.45) return;
        if (s.cP !== P) {
            s.cP = P;
            s.cc = [ocT(w, P, s.cols[0], s.fog), ocT(w, P, s.cols[1], s.fog), ocT(w, P, s.cols[2], s.fog)];
            if (s.big) s.bc = [ocT(w, P, s.big[0], s.fog), ocT(w, P, s.big[1], s.fog), ocT(w, P, s.big[2], s.fog), ocT(w, P, s.big[3], s.fog), ocT(w, P, [20, 20, 26], s.fog)];
        }
        var i, f, n = ocNight(w), shine = s.shine && !OPT.noFlash && n < 0.5, tk = Math.floor(t * 3);
        for (i = 0; i < s.fish.length; i++) {
            f = s.fish[i];
            if (s.big) ocFish(ctx, f.x, f.y, f.dir, f.n, Math.max(1, f.n * s.bh), s.bc, Math.sin(t * 7 + f.ph) * 0.8, s.bst);
            else ocMini(ctx, f.x, f.y, f.dir, f.n, s.cc[0], s.cc[1], s.cc[2], Math.floor(t * 6 + f.ph) % 2);
            if (shine && hash2(i + s.n * 31, tk) < 0.03) rect(ctx, f.x, f.y, 1, 1, "#ffffff");
        }
        if (s.glow && n > 0.3) {
            // Peces linterna: fotóforos azules en la panza.
            var gc = css(OC_BIO), a = clamp((n - 0.3) * 2, 0, 1);
            for (i = 0; i < s.fish.length; i++) {
                f = s.fish[i];
                var on = OPT.noFlash || hash2(i, Math.floor(t * 1.5 + f.ph)) > 0.15;
                if (!on) continue;
                ctx.globalAlpha = 0.25 * a;
                ctx.fillStyle = gc;
                ctx.fillRect(Math.round(f.x) - 2, Math.round(f.y), 4, 2);
                ctx.globalAlpha = a;
                ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) + 1, 2, 1);
            }
            ctx.globalAlpha = 1;
        }
    }

    // ---------- bichos ----------
    // Cada tipo tiene step (simulación), draw (capa de vida) y poke (toque). draw guarda en a.hb la
    // caja que ocupa para el toque.
    var OC_K = {};

    function ocSeek(a, tx, ty, sp, dt, turn) {
        var dx = tx - a.x, dy = ty - a.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
        var s = sp * (dd < 8 ? dd / 8 : 1), k = Math.min(1, dt * (turn || 3));
        a.vx += (dx / dd * s - a.vx) * k;
        a.vy += (dy / dd * s - a.vy) * k;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        ocFace(a, dt);
        return dd;
    }
    function ocWalkY(w, x) { return w.ocWalk[clamp(Math.round(x), 0, w.W - 1)]; }

    // Pez suelto: loro, mariposa, ángel, jurel...
    OC_K.fish = {
        step: function (w, a, dt) {
            ocWander(w, a, dt);
            if (w.ocN > 0.3 && Math.random() < 0.5) ocExcite(w, a.x - a.dir * a.L / 2, a.y, 0.6, 1);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, a.cols);
            var L = Math.max(3, Math.round(a.L * ocFlipK(a)));
            a.hb = ocFish(ctx, a.x, a.y + Math.sin(a.ph * 0.8) * 0.6, a.dir, L, a.h, c,
                Math.sin(t * (a.L > 12 ? 4 : 7) + a.ph) * (a.L > 12 ? 1.2 : 1), a.st);
            if (a.mouth > 0.3) rect(ctx, a.dir > 0 ? a.hb[2] - 1 : a.hb[0], Math.round(a.y) + 1, 2, 1, "#120e10");
        },
        poke: function (w, a, x, y) { ocFlee(w, a, x, y, 60); ocBubble(w, a.x, a.y, 2, 2); }
    };

    // Mero: grande, lento, abre la boca cuando lo limpian.
    OC_K.grouper = {
        step: function (w, a, dt) {
            ocWander(w, a, dt);
            a.mouth = Math.max(0, (a.mouth || 0) - dt * 0.8);
            if (w.ocN > 0.3 && Math.random() < 0.4) ocExcite(w, a.x - a.dir * a.L / 2, a.y, 0.6, 2);
        },
        draw: OC_K.fish.draw,
        poke: function (w, a, x, y) {
            ocFlee(w, a, x, y, 40);
            for (var i = 0; i < w.oc.length; i++) if (w.oc[i].host === a) w.oc[i].hide = 2;
        }
    };

    // Pez limpiador: le da vueltas al mero y se mete a su boca.
    OC_K.cleaner = {
        step: function (w, a, dt) {
            var R = Math.random, h = a.host;
            a.tm -= dt;
            a.th += dt * a.w;
            if (a.tm <= 0) {
                a.tm = 1 + R() * 3;
                a.mode = R() < 0.4 ? "mouth" : "orbit";
                a.w = (R() < 0.5 ? -1 : 1) * (1.2 + R());
            }
            var gx, gy;
            if (a.hide > 0) { a.hide -= dt; gx = h.x - h.dir * h.L * 0.7; gy = h.y + h.h + 3; }
            else if (a.mode === "mouth") {
                gx = h.x + h.dir * (h.L * 0.5 + 1); gy = h.y + 1;
                if (Math.abs(a.x - gx) < 3) h.mouth = 1;
            } else {
                gx = h.x + h.dir * h.L * 0.1 + Math.cos(a.th) * h.L * 0.5;
                gy = h.y + Math.sin(a.th) * (h.h + 2);
            }
            var ox = a.x;
            a.x += (gx - a.x) * Math.min(1, dt * 3.5);
            a.y += (gy - a.y) * Math.min(1, dt * 3.5);
            var vx = (a.x - ox) / dt;
            if (vx > 2) a.dir = 1; else if (vx < -2) a.dir = -1;
            a.ph += dt * 3;
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[70, 150, 240], [24, 24, 36], [200, 230, 250], [70, 150, 240], [10, 10, 20]]);
            a.hb = ocFish(ctx, a.x, a.y, a.dir, 6, 1, c, Math.sin(t * 9 + a.ph) * 0.8, null);
        },
        poke: function (w, a) { a.hide = 2.5; }
    };

    // Payasos en su anémona: salen a dar vueltas cortas y se esconden si algo los asusta.
    OC_K.clown = {
        step: function (w, a, dt) {
            var R = Math.random, an = a.home;
            a.tm -= dt;
            if (a.hide > 0) { a.hide -= dt; if (a.tm <= 0) { a.tm = 0.4; a.tx = an.x + (R() - 0.5) * 4; a.ty = an.y + 1; } }
            else if (a.tm <= 0) {
                a.tm = 0.6 + R() * 1.8;
                a.tx = an.x + (R() * 2 - 1) * an.rx;
                a.ty = an.y - 1 - R() * an.ry;
            }
            ocSeek(a, a.tx, a.ty, a.sp, dt, 4);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[236, 96, 30], [250, 130, 40], [252, 150, 60], [30, 26, 30], [16, 16, 20], [250, 250, 250]]);
            a.hb = ocFish(ctx, a.x, a.y, a.dir, a.L, a.L > 5 ? 1.6 : 1, c, Math.sin(t * 9 + a.ph) * 0.8, { bands: [0.15, 0.5, 0.85] });
        },
        poke: function (w, a) {
            for (var i = 0; i < w.oc.length; i++) if (w.oc[i].home === a.home) { w.oc[i].hide = 3; w.oc[i].tm = 0; }
        }
    };

    // Tortuga marina: rema con las aletas y, si hay cielo, sube a respirar de vez en cuando.
    function ocFlipper(ctx, x, y, d, len, ang, col, wd) {
        var ex = x - d * Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
        ocLine(ctx, x, y, ex, ey, col, wd);
        if (wd > 1) ocLine(ctx, x - d * 2, y + 1, x - d * Math.cos(ang) * len * 0.55, y + Math.sin(ang) * len * 0.55 + 1, col, 1);
    }
    OC_K.turtle = {
        step: function (w, a, dt) {
            var R = Math.random;
            if (w.ocSkyOK) {
                a.breath -= dt;
                if (a.breath <= 0 && !a.up) { a.up = true; a.tx = clamp(a.x + a.dir * 40, 10, w.W - 10); }
            }
            if (a.up) {
                var dd = ocSeek(a, a.tx, w.yW + 4, a.sp, dt, 0.8);
                if (a.y < w.yW + 6) {
                    a.air = (a.air || 0) + dt;
                    if (a.air > 3) { a.up = false; a.air = 0; a.breath = 70 + R() * 90; a.tm = 0; ocBubble(w, a.x + a.dir * 6, a.y, 4, 2, true); }
                } else if (dd < 3) a.tx = clamp(a.x + a.dir * 20, 10, w.W - 10);
            } else ocWander(w, a, dt);
            if (w.ocN > 0.3 && Math.random() < 0.5) ocExcite(w, a.x + (Math.random() - 0.5) * 14 * a.sc, a.y + 3, 0.8);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[86, 72, 44], [146, 120, 70], [204, 178, 110], [132, 148, 100], [80, 96, 66], [222, 208, 154], [20, 20, 24]]);
            var s = a.sc, x = Math.round(a.x), y = Math.round(a.y), d = a.dir, k = ocFlipK(a);
            var rx = Math.max(3, Math.round(8 * s * k)), ry = Math.max(2, Math.round(4 * s));
            var sw = Math.sin(a.ph * 1.3), big = s > 0.7 ? 2 : 1;
            ocFlipper(ctx, x + d * Math.round(rx * 0.45), y, d, Math.round(8 * s), 0.3 + sw * 0.75, c[4], big);
            rect(ctx, d > 0 ? x - rx - 2 : x + rx, y + 1 + (Math.floor(a.ph * 2) % 2), 3, big, c[4]);
            ell(ctx, x, y - 1, rx, ry, c[0]);
            ell(ctx, x - d, y - 2, Math.max(1, rx - 1), Math.max(1, ry - 1), c[1]);
            ctx.fillStyle = c[0];
            for (var q = -rx + 2; q <= rx - 2; q += 3) ctx.fillRect(x + q, y - ry + 1 + (Math.abs(q) % 2), 1, Math.max(1, ry - 1));
            rect(ctx, x - d * Math.round(rx * 0.3) - 1, y - ry - 1, 3, 1, c[2]);
            rect(ctx, x - rx + 1, y + ry - 1, rx * 2 - 1, 1, c[5]);
            var hx = x + d * (rx + 2), hy = y - 1 + Math.round(Math.sin(a.ph * 0.6) * 0.7);
            rect(ctx, d > 0 ? x + rx - 1 : x - rx, hy, 2, 2, c[3]);
            rect(ctx, hx - 1, hy - 1, 3, 3, c[3]);
            if (big > 1) rect(ctx, hx + d * 2, hy, 1, 2, c[3]);
            rect(ctx, hx + d, hy - 1, 1, 1, c[6]);
            ocFlipper(ctx, x + d * Math.round(rx * 0.25), y + 1, d, Math.round(10 * s), 0.25 + sw * 0.8, c[3], big);
            a.hb = [x - rx - 3, y - ry - 2, x + rx + 4, y + ry + 5];
        },
        poke: function (w, a, x, y) { a.up = false; ocFlee(w, a, x, y, 50); ocBubble(w, a.x + a.dir * 8, a.y - 1, 3, 2); }
    };

    // Raya vista un poco desde arriba: alas que suben y bajan, cola larga; la de arena se posa.
    OC_K.ray = {
        step: function (w, a, dt) {
            ocWander(w, a, dt);
            if (a.sand && a.y >= a.y1 - 0.5 && Math.abs(a.vx) > 2 && Math.random() < dt * 0.8) ocFx(w, "sand", a.x - a.dir * a.L * 0.4, a.y + 2, 0, 0, 1.4);
            if (w.ocN > 0.3 && Math.random() < 0.5) ocExcite(w, a.x + (Math.random() - 0.5) * a.L, a.y + (Math.random() - 0.5) * a.span * 0.7, 0.8);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, a.cols);
            var L = Math.max(5, Math.round(a.L * ocFlipK(a))), d = a.dir, x = Math.round(a.x), y = Math.round(a.y);
            var fl = Math.sin(a.ph * a.flap), S = a.span, x0 = x + d * Math.floor(L / 2), box = [x, y, x, y];
            for (var i = 0; i < L; i++) {
                var u = i / (L - 1), pk = 0.4 + 0.04 * fl, bw = S * 0.12, hs;
                if (u < pk) hs = Math.pow(Math.sin(u / pk * Math.PI / 2), 0.8) * S / 2;
                else if (u < pk + 0.2) hs = S / 2 - (S / 2 - bw) * Math.pow((u - pk) / 0.2, 0.55);
                else hs = bw * (1 - 0.6 * (u - pk - 0.2) / (1 - pk - 0.2));
                hs = Math.max(0.6, hs);
                var cx = x0 - d * i, lift = fl * hs * 0.5;
                var top = Math.round(y - hs * 0.55 - lift * 0.5), bot = Math.round(y + hs * 0.85 - lift);
                ctx.fillStyle = c[0]; ctx.fillRect(cx, top, 1, bot - top + 1);
                ctx.fillStyle = c[1]; ctx.fillRect(cx, bot, 1, 1);
                if (bot - top > 3 && a.spots && hash2(i * 5, a.seed) < 0.45) {
                    ctx.fillStyle = c[2];
                    ctx.fillRect(cx, top + 1 + Math.floor(hash2(i, a.seed + 1) * (bot - top - 2)), 1, 1);
                }
                if (a.manta && u > 0.18 && u < 0.36 && bot - top > 4) { ctx.fillStyle = c[2]; ctx.fillRect(cx, top + 1, 1, 2); }
                if (top < box[1]) box[1] = top;
                if (bot > box[3]) box[3] = bot;
            }
            ctx.fillStyle = c[3];
            ctx.fillRect(Math.min(x0, x0 - d * (L - 1)), y, L, 1);
            if (a.manta) { rect(ctx, x0 + d, y - 2, 1, 2, c[0]); rect(ctx, x0 + d, y + 1, 1, 2, c[0]); }
            else rect(ctx, x0 + d, y, 1, 1, c[0]);
            var tl = Math.round(L * (a.manta ? 0.45 : 1.1));
            ctx.fillStyle = c[1];
            for (var k = 0; k < tl; k++) ctx.fillRect(x0 - d * (L + k), y + Math.round(Math.sin(t * 2 - k * 0.25) * Math.min(1.5, k * 0.12)), 1, 1);
            box[0] = Math.min(x0, x0 - d * (L + tl)); box[2] = Math.max(x0 + d, x0 - d * (L + tl));
            a.hb = box;
        },
        poke: function (w, a, x, y) {
            ocFlee(w, a, x, y, 70);
            a.ty = clamp(a.y - 25, a.y0, a.y1);
            if (a.sand) ocFx(w, "sand", a.x, a.y + 2, 0, 0, 1.6);
        }
    };

    // Medusa: la campana pulsa y la empuja hacia arriba; luego se deja caer. De noche brilla.
    OC_K.jelly = {
        step: function (w, a, dt, t) {
            a.pt -= dt;
            if (a.pt <= 0) { a.pt = a.per * (0.8 + Math.random() * 0.4); a.vy -= a.kick; a.pulse = 0.7; }
            a.pulse = Math.max(0, a.pulse - dt);
            a.vy = clamp(a.vy + 2.2 * dt, -9, 2.5);
            a.vx = Math.sin(t * 0.07 + a.ph) * 1.6 + (a.drift || 0);
            a.x += a.vx * dt;
            a.y += a.vy * dt;
            if (a.y < a.y0) { a.y = a.y0; a.vy = 0.5; a.pt = Math.max(a.pt, 1.5); }
            if (a.y > a.y1) a.pt = Math.min(a.pt, 0.1);
            if (a.x < -20) a.x = w.W + 18; else if (a.x > w.W + 20) a.x = -18;
            if (a.lit > 0) a.lit -= dt;
            if (w.ocN > 0.3 && Math.random() < 0.3) ocExcite(w, a.x, a.y + a.r, 0.45);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, a.cols);
            var n = ocNight(w), x = Math.round(a.x), y = Math.round(a.y);
            var con = a.pulse > 0 ? Math.sin(a.pulse / 0.7 * Math.PI) : 0;
            var rx = Math.round(a.r * (1 - 0.22 * con)), ry = Math.max(1, Math.round(a.r * 0.75 * (1 + 0.2 * con)));
            var gl = Math.max(clamp((n - 0.3) * 2, 0, 1) * (a.dim || 1), a.lit > 0 ? Math.min(1, a.lit) * (OPT.noFlash ? 0.5 : 1) : 0);
            var gc = css(a.glow || OC_BIO), i, j, k;
            if (gl > 0) glow(ctx, x, y - Math.round(ry * 0.4), a.r + 2, gc, 0.14 * gl * (OPT.noFlash ? 1 : 0.75 + 0.25 * con));
            var nt = Math.max(3, Math.round(a.r * 0.9)), tl = Math.round(a.r * a.tent);
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = gl > 0.5 ? gc : c[3];
            for (j = 0; j < nt; j++) {
                var tx = x - rx + 1 + j * (rx * 2 - 2) / Math.max(1, nt - 1);
                for (k = 0; k < tl; k += 2)
                    ctx.fillRect(Math.round(tx + Math.sin(t * 2 + k * 0.32 + j * 1.7) * (k / tl) * 1.8 - a.vx * k * 0.05), y + 1 + k, 1, 2);
            }
            ctx.fillStyle = c[2];
            for (k = 0; k < tl * 0.5; k++) {
                ctx.fillRect(Math.round(x - 1 + Math.sin(t * 1.5 + k * 0.4)), y + 1 + k, 1, 1);
                ctx.fillRect(Math.round(x + 1 + Math.sin(t * 1.5 + k * 0.4 + 2)), y + 1 + k, 1, 1);
            }
            ctx.globalAlpha = 0.75;
            var hw0 = rx;
            for (i = 0; i <= ry; i++) {
                var q = i / (ry + 0.4), hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - q * q)));
                ctx.fillStyle = i === 0 ? c[1] : c[0];
                ctx.fillRect(x - hw, y - i, hw * 2 + 1, 1);
                if (i === 0) hw0 = hw;
            }
            ctx.globalAlpha = 0.9;
            if (a.r >= 4) {
                rect(ctx, x - Math.round(rx * 0.45), y - Math.round(ry * 0.45), 2, 1, c[2]);
                rect(ctx, x + Math.round(rx * 0.45) - 1, y - Math.round(ry * 0.45), 2, 1, c[2]);
            }
            rect(ctx, x - Math.round(rx * 0.35), y - ry + 1, 1, 1, c[1]);
            ctx.globalAlpha = 1;
            if (gl > 0) {
                ctx.globalAlpha = gl;
                ctx.fillStyle = gc;
                for (i = -hw0; i <= hw0; i += 2) ctx.fillRect(x + i, y, 1, 1);
                ctx.globalAlpha = 1;
            }
            a.hb = [x - a.r - 1, y - a.r - 1, x + a.r + 1, y + tl];
        },
        poke: function (w, a) { a.pt = 0; a.lit = 2.5; ocExcite(w, a.x, a.y, 1, 8); }
    };

    // Cangrejo: camina de lado por el fondo, levanta las pinzas y corre si lo tocas.
    OC_K.crab = {
        step: function (w, a, dt) {
            var R = Math.random;
            a.tm -= dt;
            if (a.tm <= 0) {
                a.tm = 1.5 + R() * 4;
                a.mv = R() < 0.6 ? (R() < 0.5 ? -1 : 1) : 0;
                if (a.x < a.hx - a.rx) a.mv = 1;
                if (a.x > a.hx + a.rx) a.mv = -1;
                a.run = false;
            }
            a.x = clamp(a.x + a.mv * (a.run ? 16 : 3 + 2 * a.sc) * dt, 2, w.W - 3);
            a.y = a.walk ? a.walk(a.x) : ocWalkY(w, a.x);
            if (a.mv) a.ph += dt * (a.run ? 14 : 7);
            if (a.raise > 0) a.raise -= dt;
            if (w.ocN > 0.3 && a.mv && Math.random() < 0.3) ocExcite(w, a.x, a.y - 2, 0.5);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, a.cols || [[214, 84, 56], [170, 60, 44], [244, 140, 100], [24, 20, 20]]);
            var x = Math.round(a.x), y = Math.round(a.y), big = a.sc >= 0.8, f = Math.floor(a.ph) % 2;
            var bw = big ? 7 : 4, bh = big ? 3 : 2, x0 = x - Math.floor(bw / 2), top = y - bh - 1, l;
            ctx.fillStyle = c[1];
            for (l = 0; l < bw; l += 2) {
                ctx.fillRect(x0 + l, y - 1, 1, 1);
                ctx.fillRect(x0 + l + ((l / 2 + f) % 2 ? 1 : -1), y, 1, 1);
            }
            rect(ctx, x0, top, bw, bh, c[0]);
            rect(ctx, x0 + 1, top, bw - 2, 1, c[2]);
            var up = a.raise > 0 ? 2 : (Math.sin(a.ph * 0.7 + t * 0.6) > 0.6 ? 1 : 0);
            if (big) {
                rect(ctx, x - 2, top - 2, 1, 2, c[1]); rect(ctx, x + 2, top - 2, 1, 2, c[1]);
                rect(ctx, x - 2, top - 2, 1, 1, c[3]); rect(ctx, x + 2, top - 2, 1, 1, c[3]);
                rect(ctx, x0 - 1, top - up, 1, 2, c[1]); rect(ctx, x0 + bw, top - up, 1, 2, c[1]);
                rect(ctx, x0 - 3, top - 1 - up, 2, 2, c[0]); rect(ctx, x0 + bw + 1, top - 1 - up, 2, 2, c[0]);
                if (up === 2) { rect(ctx, x0 - 3, top - 2 - up, 1, 1, c[0]); rect(ctx, x0 + bw + 2, top - 2 - up, 1, 1, c[0]); }
            } else {
                rect(ctx, x - 1, top - 1, 1, 1, c[3]); rect(ctx, x + 1, top - 1, 1, 1, c[3]);
                rect(ctx, x0 - 1, top - up, 1, 1, c[0]); rect(ctx, x0 + bw, top - up, 1, 1, c[0]);
            }
            a.hb = [x0 - 4, top - 4, x0 + bw + 3, y + 1];
        },
        poke: function (w, a, x) {
            a.run = true; a.mv = x < a.x ? 1 : -1; a.tm = 1.6; a.raise = 2;
            ocFx(w, "sand", a.x, a.y - 1, 0, 0, 1.2);
        }
    };

    // Caballito de mar: flota erguido, sube y baja despacio y la aleta de la espalda vibra.
    var SH_BIG = ["..kk...", ".kkkk..", ".kkekss", "..kkk..", ".fkkl..", "fkkkl..", ".fkkl..", "..kkl..", "...kl..", "...k...", "..k.k..", "...k..."];
    var SH_SMALL = [".kk..", "kkess", ".kk..", "fkl..", ".kl..", "..k..", ".k.k.", "..k.."];
    function ocId(c) { return c; }
    OC_K.seahorse = {
        step: function (w, a, dt) {
            var R = Math.random;
            a.tm -= dt;
            if (a.tm <= 0) { a.tm = 3 + R() * 5; a.tx = a.hx + (R() * 2 - 1) * a.rx; a.ty = a.hy + (R() * 2 - 1) * a.ry; }
            a.x += clamp(a.tx - a.x, -2 * dt, 2 * dt) * (a.boost > 0 ? 4 : 1);
            a.y += clamp(a.ty - a.y, -1.5 * dt, 1.5 * dt);
            if (Math.abs(a.tx - a.x) > 1) a.dir = a.tx > a.x ? 1 : -1;
            if (a.boost > 0) a.boost -= dt;
            a.ph += dt;
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [a.col, mix(a.col, [20, 20, 30], 0.6), mix(a.col, [255, 255, 255], 0.35), mix(a.col, [255, 255, 255], 0.6)]);
            var rows = a.sc >= 0.8 ? SH_BIG : SH_SMALL, x = Math.round(a.x) - 3, y = Math.round(a.y + Math.sin(a.ph * 1.3) * 1.2);
            var fin = Math.floor(t * 12) % 2 ? c[3] : c[2];
            sprite(ctx, rows, x, y, a.dir < 0, { k: c[0], e: c[1], s: c[0], l: c[2], f: fin }, ocId);
            a.hb = [x - 1, y - 1, x + rows[0].length + 1, y + rows.length + 1];
        },
        poke: function (w, a, x) { a.tx = a.x + (x < a.x ? 10 : -10); a.boost = 1.5; a.tm = 3; }
    };

    // Pulpo: descansa sobre una roca cambiando de color, camina con los brazos, y si lo tocas
    // suelta tinta y sale disparado.
    OC_K.octo = {
        step: function (w, a, dt) {
            var R = Math.random;
            a.tm -= dt;
            a.ph += dt;
            if (a.st === "jet") {
                a.x += a.vx * dt; a.y += a.vy * dt;
                var dmp = Math.pow(0.4, dt);
                a.vx *= dmp; a.vy *= dmp;
                if (a.tm <= 0) { a.st = "crawl"; a.tm = 8; a.tx = clamp(a.x, a.hx - a.rx, a.hx + a.rx); }
            } else if (a.st === "crawl") {
                var gy = ocWalkY(w, a.x);
                a.y += clamp(gy - a.y, -8 * dt, 8 * dt);
                if (Math.abs(a.y - gy) < 1.5) {
                    var dx = a.tx - a.x;
                    a.x += clamp(dx, -3 * dt, 3 * dt);
                    if (Math.abs(dx) > 0.5) a.dir = dx > 0 ? 1 : -1;
                    a.y = ocWalkY(w, a.x);
                    if (Math.abs(dx) < 1 || a.tm <= 0) { a.st = "rest"; a.tm = 8 + R() * 14; }
                }
            } else if (a.tm <= 0) {
                a.st = "crawl"; a.tm = 15;
                a.tx = clamp(a.hx + (R() * 2 - 1) * a.rx, 4, w.W - 4);
            }
            if (w.ocN > 0.3 && a.st !== "rest" && R() < 0.5) ocExcite(w, a.x, a.y - 3, 0.7, 2);
        },
        draw: function (ctx, w, a, P, t) {
            var s = a.sc, x = Math.round(a.x), y = Math.round(a.y), d = a.dir, j, k;
            // Camuflaje: va del color de la roca al rojo y al morado, con manchas que cambian.
            var ph = a.ph * 0.25, kc = 0.5 + 0.5 * Math.sin(ph);
            var vivid = a.st === "jet" ? [236, 226, 214] : mix([214, 70, 54], [150, 70, 150], 0.5 + 0.5 * Math.sin(ph * 0.37));
            var base = mix(a.rock, vivid, a.st === "jet" ? 0.9 : kc);
            var c0 = css(ocC(w, P, base, a.fog)), c1 = css(ocC(w, P, mul(base, 0.7), a.fog)), c2 = css(ocC(w, P, mix(base, [255, 240, 230], 0.35), a.fog));
            var eye = css(ocC(w, P, [240, 220, 150], a.fog)), pupil = "#141018";
            if (a.st === "jet") {
                var mx = x + d * 2;
                ctx.fillStyle = c1;
                for (j = 0; j < 5; j++) for (k = 0; k < 9 * s; k++) ctx.fillRect(mx - d * (Math.round(3 * s) + k), y - 2 + j + Math.round(Math.sin(t * 6 + k * 0.6 + j) * 0.6), 1, 1);
                ell(ctx, mx, y, Math.round(4 * s), Math.round(2.5 * s), c0);
                rect(ctx, mx + d * Math.round(3 * s), y - 1, 1, 1, c2);
                rect(ctx, x, y - 2, 1, 1, eye);
                a.hb = [x - 12, y - 5, x + 8, y + 5];
                return;
            }
            // Brazos sobre el fondo, enroscados en la punta.
            for (j = 0; j < 6; j++) {
                var side = j % 2 ? d : -d, reach = (4 + (j >> 1) * 2.5) * s;
                ctx.fillStyle = j < 2 ? c1 : c0;
                for (k = 0; k <= reach; k++) {
                    var py = y - 1 + Math.round(Math.sin(t * 1.1 + j * 1.7 + k * 0.45) * (k / reach) * 1.4);
                    if (k > reach * 0.72) py -= Math.round((k - reach * 0.72) * 0.9 * (0.6 + 0.4 * Math.sin(t * 0.8 + j)));
                    var px = x + side * (1 + k) + (a.st === "crawl" ? Math.round(Math.sin(t * 3 + j) * 0.6) : 0);
                    ctx.fillRect(px, py, 1, k < reach * 0.4 && s >= 0.9 ? 2 : 1);
                }
            }
            rect(ctx, x - Math.round(3 * s), y - Math.round(3 * s), Math.round(6 * s) + 1, Math.round(3 * s), c0);
            var mxx = x - d * Math.round(2 * s), myy = y - Math.round(7 * s) + Math.round(Math.sin(t * 0.7 + a.ph) * 0.6);
            ell(ctx, mxx, myy, Math.round(3.4 * s), Math.round(4 * s), c0);
            rect(ctx, mxx - d * Math.round(1 * s) - 1, myy - Math.round(3 * s), 2, 1, c2);
            ctx.fillStyle = c1;
            var tk = Math.floor(a.ph / 2);
            for (k = 0; k < 6; k++) ctx.fillRect(mxx + Math.round((hash2(k, tk) - 0.5) * 5 * s), myy + Math.round((hash2(k + 9, tk) - 0.4) * 6 * s), 1, 1);
            rect(ctx, x + d * Math.round(1 * s), y - Math.round(4 * s), 2, 1, eye);
            rect(ctx, x + d * Math.round(1 * s) + (d > 0 ? 1 : 0), y - Math.round(4 * s), 1, 1, pupil);
            a.hb = [x - 10 * s, y - 12 * s, x + 10 * s, y + 1];
        },
        poke: function (w, a, x) {
            if (a.st === "jet") return;
            ocFx(w, "ink", a.x, a.y - 5 * a.sc, 0, -2, 3.5);
            ocFx(w, "ink", a.x - 3, a.y - 3, -3, -1, 3);
            a.st = "jet"; a.tm = 1.6;
            a.dir = x < a.x ? 1 : -1;
            a.vx = a.dir * 34; a.vy = -14;
        }
    };

    // Tiburón: cruza despacio; los cardúmenes le abren paso.
    function ocSharkProf(h) {
        return function (u) {
            var top = u < 0.14 ? h * 0.95 * Math.pow(u / 0.14, 0.6) : (u < 0.42 ? h : h * (1 - 0.72 * Math.pow((u - 0.42) / 0.5, 1.1)));
            if (u > 0.92) top = h * 0.25;
            return [Math.max(0.5, top), Math.max(0.5, top * 0.85)];
        };
    }
    OC_K.shark = {
        step: function (w, a, dt) {
            var R = Math.random;
            a.x += a.dir * a.sp * (a.boost > 0 ? 2.4 : 1) * dt;
            a.tm -= dt;
            if (a.tm <= 0) { a.tm = 4 + R() * 6; a.ty = clamp(a.y + (R() - 0.5) * 30, a.y0, a.y1); }
            a.vy = (a.ty - a.y) * 0.25;
            a.y += a.vy * dt;
            a.ph += dt * (a.boost > 0 ? 6 : 3);
            if (a.boost > 0) a.boost -= dt;
            if ((a.dir > 0 && a.x > w.W + a.L) || (a.dir < 0 && a.x < -a.L)) a.dead = true;
            if (w.ocN > 0.3 && R() < 0.7) ocExcite(w, a.x + (R() - 0.5) * a.L, a.y + (R() - 0.5) * a.h * 2, 0.8);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, a.cols);
            var L = a.L, h = a.h, d = a.dir, ang = clamp(-a.vy * 0.05, -0.2, 0.2), ph = a.ph;
            var und = function (u) { return Math.sin(ph * 1.2 - u * 3) * u * u * 0.8; };
            var x = a.x, y = a.y, p, i;
            p = ocSpine(x, y, L, ang, d, 0.3, und);
            ocLine(ctx, p[0], p[1] + h * 0.6, p[0] - d * h * 1.6, p[1] + h * 1.9, c[0], 1);
            var box = ocBody(ctx, x, y, L, ang, d, a.prof, und, [c[0], c[1], c[2], null]);
            p = ocSpine(x, y, L, ang, d, 0.38, und);
            var ptop = Math.round(p[1] - h), hd = Math.round(h * 1.5);
            for (i = 0; i < hd; i++) {
                var x1 = Math.round(p[0] + d * (2 - i * 0.7)), x2 = Math.round(p[0] - d * (3 + i * 0.15));
                rect(ctx, Math.min(x1, x2), ptop - i, Math.abs(x1 - x2) + 1, 1, i >= hd - 2 && a.tips ? c[3] : c[0]);
            }
            p = ocSpine(x, y, L, ang, d, 0.8, und);
            rect(ctx, Math.round(p[0]), Math.round(p[1] - h * 0.55) - 1, 1, 1, c[0]);
            p = ocSpine(x, y, L, ang, d, 1, und);
            var beat = Math.sin(ph * 1.2 - 3) * 0.35;
            ocLine(ctx, p[0], p[1], p[0] - d * h * 1.5, p[1] - h * 2.2 + beat * h, c[0], 2);
            ocLine(ctx, p[0], p[1], p[0] - d * h * 0.9, p[1] + h * 1.2 + beat * h, c[1], 1);
            if (a.tips) rect(ctx, Math.round(p[0] - d * h * 1.5), Math.round(p[1] - h * 2.2 + beat * h), 1, 1, c[3]);
            p = ocSpine(x, y, L, ang, d, 0.3, und);
            ocLine(ctx, p[0], p[1] + h * 0.7, p[0] - d * h * 1.4, p[1] + h * 2.1, c[0], 2);
            if (a.tips) rect(ctx, Math.round(p[0] - d * h * 1.4), Math.round(p[1] + h * 2.1), 1, 1, c[3]);
            p = ocSpine(x, y, L, ang, d, 0.08, und);
            rect(ctx, Math.round(p[0]), Math.round(p[1] - h * 0.25), 1, 1, "#0c0c12");
            for (i = 0; i < 3; i++) {
                p = ocSpine(x, y, L, ang, d, 0.18 + i * 0.03, und);
                rect(ctx, Math.round(p[0]), Math.round(p[1] - h * 0.3), 1, Math.max(1, Math.round(h * 0.6)), c[0]);
            }
            box[1] -= hd; box[3] += Math.round(h * 2);
            a.hb = box;
        },
        poke: function (w, a) { a.boost = 3; a.ty = clamp(a.y - 20, a.y0, a.y1); }
    };

    // Buzo: patalea con las aletas, suelta burbujas al respirar y de noche (o en lo hondo) lleva
    // lámpara. Se detiene a mirar, saluda si lo tocas; el compañero lo sigue.
    OC_K.diver = {
        step: function (w, a, dt, t) {
            var R = Math.random;
            a.bt -= dt;
            if (a.bt <= 0) { a.bt = 2.8 + R() * 1.6; ocBubble(w, a.x + a.dir * 6, a.y - 2, 3 + ri(R, 0, 3), 2, R() < 0.5); }
            if (a.wave > 0) a.wave -= dt;
            if (a.stop > 0) {
                a.stop -= dt;
                a.vx *= Math.pow(0.3, dt);
                a.x += a.vx * dt;
                a.y += Math.sin(t * 0.8 + a.ph) * 0.8 * dt;
            } else if (a.buddy && !a.buddy.dead) {
                var b = a.buddy;
                ocSeek(a, b.x - b.dir * 18, b.y + 6, a.sp * 1.4, dt, 1.2);
                a.dir = Math.abs(a.vx) > 0.8 ? (a.vx > 0 ? 1 : -1) : b.dir;
            } else {
                if (a.buddy) a.buddy = null;
                a.vx += (a.dir * a.sp - a.vx) * Math.min(1, dt);
                a.x += a.vx * dt;
                a.y += clamp(a.ty - a.y, -4 * dt, 4 * dt);
                a.tm -= dt;
                if (a.tm <= 0) {
                    a.tm = 5 + R() * 8;
                    a.ty = clamp(a.hy + (R() - 0.5) * a.ry * 2, a.y0, a.y1);
                    if (R() < 0.35 && a.x > 20 && a.x < w.W - 20) a.stop = 3 + R() * 4;
                }
                if ((a.dir > 0 && a.x > w.W + 30) || (a.dir < 0 && a.x < -30)) a.dead = true;
            }
            a.y = clamp(a.y, w.yW + 4, w.H - 8);
            a.ph += dt * (a.stop > 0 ? 1.5 : 4);
            if (w.ocN > 0.3 && R() < 0.8) ocExcite(w, a.x - a.dir * 13, a.y + (R() - 0.5) * 4, 0.9, 1);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[34, 38, 50], a.col, [226, 194, 64], [150, 220, 240], a.fin, [90, 94, 104], [230, 182, 140]]);
            var x = Math.round(a.x), y = Math.round(a.y), d = a.dir;
            function R(o, yy, wd, ht, col) { rect(ctx, d > 0 ? x + o : x - o - wd + 1, yy, wd, ht, col); }
            var k1 = Math.round(Math.sin(a.ph * 2)), k2 = -k1;
            R(-10, y - 1 + (k1 > 0 ? 1 : 0), 5, 1, c[0]);
            R(-10, y + (k2 > 0 ? 1 : 0), 5, 1, c[0]);
            R(-14, y - 1 + k1 * 2, 4, 1, c[4]); R(-13, y + k1 * 2 - 1, 2, 1, c[4]);
            R(-14, y + 1 + k2 * 2, 4, 1, c[4]); R(-13, y + k2 * 2 + 1, 2, 1, c[4]);
            R(-5, y - 1, 8, 3, c[0]);
            R(-3, y, 4, 1, c[1]);
            R(-4, y - 3, 6, 2, c[2]);
            R(2, y - 3, 1, 1, c[5]);
            R(3, y - 2, 3, 3, c[0]);
            R(5, y - 2, 1, 2, c[3]);
            R(6, y, 1, 1, c[5]);
            var lamp = a.lamp && (w.ocN > 0.35 || w.ocDeep > 0.5);
            if (a.wave > 0) { R(2, y - 5, 1, 3, c[0]); R(2 + Math.floor(a.wave * 5) % 2, y - 6, 1, 1, c[6]); }
            else if (lamp || a.stop > 0) { R(3, y + 1, 3, 1, c[0]); R(6, y + 1, 2, 1, c[5]); }
            else R(-1, y + 2, 4, 1, c[0]);
            if (lamp) {
                var lx = d > 0 ? x + 8 : x - 8, ly = y + 1, tilt = 0.12 + Math.sin(t * 0.4 + a.ph * 0.1) * 0.22;
                var strength = clamp(w.ocN * 1.2, w.ocDeep > 0.5 ? 0.45 : 0, 1);
                ctx.fillStyle = css(OC_LAMP);
                for (var k = 2; k < 40; k++) {
                    var sp = 1 + k * 0.34, cy = ly + k * tilt;
                    ctx.globalAlpha = 0.17 * (1 - k / 40) * strength;
                    ctx.fillRect(lx + d * k, Math.round(cy - sp * 0.5), 1, Math.round(sp));
                }
                ctx.globalAlpha = 1;
                rect(ctx, lx, ly, 1, 1, "#fffbe8");
            }
            a.hb = [x - 15, y - 6, x + 15, y + 4];
        },
        poke: function (w, a) { a.wave = 2; a.stop = Math.max(a.stop || 0, 2); ocBubble(w, a.x + a.dir * 6, a.y - 2, 8, 3, true); }
    };

    // Esnorquelista: flota boca abajo en la superficie con el tubo afuera; si lo tocas se sumerge.
    OC_K.snork = {
        step: function (w, a, dt) {
            if (a.dive > 0) {
                a.dive -= dt;
                var dy = a.dive > 2.5 ? w.yW + 22 : w.yW + 3;
                a.y += clamp(dy - a.y, -14 * dt, 14 * dt);
                if (Math.random() < dt * 2) ocBubble(w, a.x + a.dir * 5, a.y - 1, 1, 1);
            } else a.y += clamp(w.yW + 3 - a.y, -10 * dt, 10 * dt);
            a.x += a.dir * a.sp * dt;
            a.ph += dt * 3;
            if ((a.dir > 0 && a.x > w.W + 25) || (a.dir < 0 && a.x < -25)) a.dead = true;
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[40, 44, 60], a.col, [230, 182, 140], [150, 220, 240], a.fin]);
            var x = Math.round(a.x), y = Math.round(a.y), d = a.dir;
            function R(o, yy, wd, ht, col) { rect(ctx, d > 0 ? x + o : x - o - wd + 1, yy, wd, ht, col); }
            var k = Math.round(Math.sin(a.ph * 2));
            R(-11, y + k, 4, 1, c[4]); R(-11, y + 1 - k, 4, 1, c[4]);
            R(-7, y, 3, 2, c[2]);
            R(-4, y - 1, 7, 3, c[1]);
            R(3, y - 2, 3, 3, c[2]);
            R(3, y - 2, 3, 1, c[0]);
            R(5, y - 1, 1, 1, c[3]);
            R(1, y + 2, 5, 1, c[2]);
            R(3, y - 5, 1, 3, css(lit([240, 120, 40], P)));
            a.hb = [x - 12, y - 6, x + 7, y + 3];
        },
        poke: function (w, a) { if (!(a.dive > 0)) { a.dive = 5; ocFx(w, "ring", a.x, w.yW + 1, 0, 0, 0.8); } }
    };

    // Morena en su agujero: asoma, abre y cierra la boca (así respira) y se mete si la tocas.
    OC_K.eel = {
        step: function (w, a, dt) {
            var R = Math.random;
            a.tm -= dt;
            if (a.hidden > 0) { a.hidden -= dt; a.te = 0; }
            else if (a.tm <= 0) { a.tm = 3 + R() * 6; a.te = R() < 0.8 ? 0.55 + R() * 0.45 : 0.15; }
            a.e += clamp(a.te - a.e, -dt * (a.hidden > 0 ? 3 : 0.5), dt * 0.45);
            a.ph += dt;
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[96, 110, 52], [140, 150, 70], [58, 64, 34], [230, 220, 120], [16, 16, 16], [210, 200, 170]]);
            var len = Math.round(a.len * a.e), d = a.dir, i;
            if (len < 2) { a.hb = [a.x - 3, a.y - 3, a.x + 3, a.y + 3]; return; }
            var py = a.y;
            for (i = 0; i <= len; i++) {
                var px = a.x + d * i;
                py = a.y + Math.round(Math.sin(i * 0.35 - t * 1.4) * Math.min(1, i / 5) * 1.3);
                rect(ctx, px, py - 1, 1, 3, c[0]);
                rect(ctx, px, py - 1, 1, 1, c[2]);
                if (hash2(i, 4) < 0.35) rect(ctx, px, py, 1, 1, c[1]);
            }
            var hx = a.x + d * (len + 1), open = Math.sin(t * 1.8 + a.ph) > 0.2 ? 1 : 0;
            rect(ctx, d > 0 ? hx : hx - 2, py - 1, 3, 2, c[0]);
            rect(ctx, d > 0 ? hx : hx - 2, py + 1 + open, 3, 1, c[1]);
            if (open) rect(ctx, d > 0 ? hx + 1 : hx - 2, py + 1, 2, 1, "#120c0c");
            rect(ctx, hx, py - 1, 1, 1, c[3]);
            a.hb = [Math.min(a.x, hx) - 3, py - 4, Math.max(a.x, hx) + 3, py + 4];
        },
        poke: function (w, a) { if (a.e > 0.2) { a.hidden = 6; ocBubble(w, a.x, a.y, 3, 2); return true; } return false; }
    };

    // Rape: pez abisal con su linterna en la frente. De vez en cuando un pez se acerca a la luz y ¡zas!
    OC_K.angler = {
        step: function (w, a, dt) {
            var R = Math.random;
            ocWander(w, a, dt);
            if (a.snap > 0) a.snap -= dt;
            if (a.lit > 0) a.lit -= dt;
            var lx = a.x + a.dir * 7 * a.sc, ly = a.y - 6 * a.sc;
            if (!a.prey) {
                a.pt -= dt;
                if (a.pt <= 0) { a.pt = 25 + R() * 30; var sd = R() < 0.5 ? -1 : 1; a.prey = { x: lx + sd * 40, y: ly + (R() - 0.5) * 16, dir: -sd }; }
            } else {
                var p = a.prey, dx = lx + a.dir * 2 - p.x, dy = ly - p.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
                p.x += dx / dd * 5 * dt; p.y += dy / dd * 5 * dt;
                p.dir = dx > 0 ? 1 : -1;
                if (dd < 3) { a.prey = null; a.snap = 0.5; ocBubble(w, lx, ly, 3, 2); }
            }
            if (w.ocN > 0.3 && R() < 0.3) ocExcite(w, lx, ly, 0.6, 2);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[58, 48, 60], [86, 72, 84], [36, 28, 40], [240, 236, 220], [180, 150, 120]]);
            var s = a.sc, x = Math.round(a.x), y = Math.round(a.y), d = a.dir, r = Math.round(5 * s);
            var open = a.snap > 0 ? 2 : (Math.sin(t * 0.9 + a.ph) > 0.7 ? 1 : 0);
            var tw = Math.round(Math.sin(t * 3 + a.ph));
            rect(ctx, d > 0 ? x - r - 3 : x + r + 1, y - 2 + tw, 3, 4, c[0]);
            disc(ctx, x, y, r, c[0]);
            disc(ctx, x - d, y + 1, r - 1, c[1]);
            rect(ctx, x - d * Math.round(r * 0.2), y + Math.round(r * 0.6), 3, 2, c[2]);
            var mx = d > 0 ? x + r - 3 : x - r, my = y + 1;
            rect(ctx, mx, my, 4, 1 + open, "#0e0a10");
            ctx.fillStyle = c[3];
            for (var i = 0; i < 4; i += 2) { ctx.fillRect(mx + i, my, 1, 1); ctx.fillRect(mx + i + 1, my + open, 1, 1); }
            rect(ctx, x + d * Math.round(r * 0.3), y - Math.round(r * 0.45), 1, 1, c[4]);
            var lx = x + d * Math.round(7 * s), ly = y - Math.round(6 * s);
            ocLine(ctx, x + d * 2, y - r, x + d * 4, ly - 2, c[2], 1);
            ocLine(ctx, x + d * 4, ly - 2, lx, ly, c[2], 1);
            var pul = OPT.noFlash ? 0.85 : 0.65 + 0.35 * Math.sin(t * 2.2 + a.ph);
            var lg = Math.max(0.35, clamp(w.ocN * 1.3, 0, 1)) * pul + (a.lit > 0 ? 0.5 : 0);
            glow(ctx, lx, ly, 4, css(OC_BIO2), 0.18 * lg);
            glow(ctx, lx, ly, 2, css(OC_BIO2), 0.35 * lg);
            rect(ctx, lx, ly, 1, 1, "#f4fff8");
            if (a.prey) {
                var p = a.prey;
                ocMini(ctx, p.x, p.y, p.dir, 4, css(ocC(w, P, [170, 180, 200], a.fog)), css(ocC(w, P, [210, 220, 230], a.fog)), "#101018", Math.floor(t * 6) % 2);
            }
            a.hb = [x - r - 3, ly - 3, x + r + 3, y + r + 1];
        },
        poke: function (w, a) { a.lit = 2; a.snap = 0.5; ocExcite(w, a.x, a.y, 1, 8); }
    };

    // Almeja gigante: abre la concha y enseña su manto de colores; si la tocas se cierra, suelta
    // burbujas y a veces enseña una perla.
    function ocStepClam(w, c, dt) {
        var R = Math.random;
        c.tm -= dt;
        if (c.snap > 0) {
            c.snap -= dt;
            c.to = 0;
            if (c.snap <= 0) {
                c.to = 1;
                ocBubble(w, c.x, c.y - 4, 7, 4, true);
                if (R() < 0.5) { c.pearl = 9; ocFx(w, "spark", c.x, c.y - 4, 0, 0, 1); }
            }
        } else if (c.tm <= 0) { c.tm = 5 + R() * 9; c.to = c.to > 0.5 && R() < 0.3 ? 0.25 : 1; }
        c.open += clamp(c.to - c.open, -dt * 5, dt * 0.7);
        if (c.pearl > 0) c.pearl -= dt;
    }
    function ocDrawClam(ctx, w, c, P) {
        if (c.cP !== P) {
            c.cP = P;
            c.cc = [ocT(w, P, [176, 168, 150], c.fog), ocT(w, P, [120, 112, 104], c.fog), ocT(w, P, c.col, c.fog), ocT(w, P, mix(c.col, [255, 255, 255], 0.5), c.fog),
                ocT(w, P, mul(c.col, 0.6), c.fog)];
        }
        var x = Math.round(c.x), y = Math.round(c.y), hw = c.s, i, cc = c.cc;
        var gap = Math.round(c.open * (c.s > 4 ? 3 : 2));
        // Concha de abajo: un tazón con el borde ondulado.
        ell(ctx, x, y - 1, hw, 2, cc[1]);
        rect(ctx, x - hw, y - 2, hw * 2 + 1, 2, cc[0]);
        ctx.fillStyle = cc[1];
        for (i = -hw + 1; i < hw; i += 3) ctx.fillRect(x + i, y - 1, 1, 2);
        // Manto de colores con puntos claros, entre las dos conchas.
        if (gap > 0) {
            rect(ctx, x - hw, y - 2 - gap, hw * 2 + 1, gap, cc[2]);
            rect(ctx, x - hw, y - 3, hw * 2 + 1, 1, cc[4]);
            ctx.fillStyle = cc[3];
            for (i = -hw + 1; i < hw; i += 2) ctx.fillRect(x + i, y - 2 - gap + ((i + hw) % 4 ? 0 : 1), 1, 1);
            if (c.pearl > 0 && gap >= 2) { rect(ctx, x - 1, y - 2 - gap, 3, 2, "#f4f0ec"); rect(ctx, x - 1, y - 2 - gap, 1, 1, "#ffffff"); }
        }
        // Concha de arriba: zigzag.
        var ty = y - 3 - gap;
        rect(ctx, x - hw + 1, ty - 1, hw * 2 - 1, 1, cc[0]);
        ctx.fillStyle = cc[0];
        for (i = -hw; i <= hw; i += 2) ctx.fillRect(x + i, ty, 1, 1);
        ctx.fillStyle = cc[1];
        for (i = -hw + 1; i < hw; i += 2) ctx.fillRect(x + i, ty, 1, 1);
        c.hb = [x - hw - 1, ty - 2, x + hw + 1, y + 1];
    }

    // Salpicadura en la superficie (delfines, buzos que se echan al agua).
    function ocSplash(w, x, n) {
        var R = Math.random;
        for (var i = 0; i < n; i++) ocFx(w, "drop", x + (R() - 0.5) * 5, w.yW - 1, (R() - 0.5) * 30, -(18 + R() * 30), 1.4);
        ocFx(w, "ring", x, w.yW + 1, 0, 0, 0.9);
    }

    // Aleta larga (pectoral de ballena): gruesa en la base y delgada en la punta.
    function ocPec(ctx, x, y, d, len, ang, col, wd) {
        var ex = Math.cos(ang), ey = Math.sin(ang), x1 = x - d * ex * len * 0.4, y1 = y + ey * len * 0.4;
        var x2 = x - d * ex * len * 0.72, y2 = y + ey * len * 0.72, x3 = x - d * ex * len, y3 = y + ey * len;
        ocLine(ctx, x, y, x1, y1, col, wd);
        ocLine(ctx, x1, y1, x2, y2, col, Math.max(1, wd - 1));
        ocLine(ctx, x2, y2, x3, y3, col, 1);
    }

    // Ballena jorobada (y su cría): cuerpo por columnas, aletas pectorales blancas y largas, cola
    // que sube y baja. Se da la vuelta despacio en los extremos de su zona y sube a respirar.
    function ocWhaleProf(L) {
        var h = L * 0.115;
        return function (u) {
            var top, bot, v;
            if (u < 0.08) { v = u / 0.08; top = h * (0.42 + 0.5 * v); bot = h * (0.55 + 0.6 * v); }
            else if (u < 0.36) { v = (u - 0.08) / 0.28; top = h * (0.92 + 0.08 * v); bot = h * (1.15 + 0.08 * v); }
            else { v = Math.min(1, (u - 0.36) / 0.54); top = h * (1 - 0.84 * Math.pow(v, 1.2)); bot = h * (1.23 - 1.08 * Math.pow(v, 1.05)); }
            if (u > 0.9) { top = h * 0.15; bot = h * 0.14; }
            return [top, bot];
        };
    }
    OC_K.whale = {
        step: function (w, a, dt, t) {
            var R = Math.random, k, p, u, pr;
            var m = a.mom;
            if (m) {
                // La cría sigue a su mamá (arriba y un poco adelante) y a ratos juega a su alrededor.
                a.tm -= dt;
                if (a.tm <= 0) { a.tm = 8 + R() * 10; a.tox = -0.15 + R() * 0.5; a.toy = -(1.4 + R() * 0.9); }
                a.ox += (a.tox - a.ox) * Math.min(1, dt * 0.25);
                a.oy += (a.toy - a.oy) * Math.min(1, dt * 0.25);
                var gx = m.x + m.fx * m.L * a.ox, gy = m.mode === "cruise" ? m.y + m.h * a.oy : m.y - m.h * 0.2 - 2;
                var oy = a.y;
                a.x += (gx - a.x) * Math.min(1, dt * 0.5);
                a.y += (gy - a.y) * Math.min(1, dt * 0.5);
                a.y = Math.max(a.y, w.yW + a.h * 0.6);
                a.vy = (a.y - oy) / dt;
                a.fx += clamp(m.fx - a.fx, -dt / 4, dt / 4);
                a.ang = clamp(-a.vy * 0.08, -0.25, 0.25);
                a.ph += dt * 1.3;
                if (m.mode === "blow" && m.btm < 3 && m.btm > 2.5 && !a.blew) { a.blew = true; ocSpout(w, a, 0.6); }
                if (m.mode !== "blow") a.blew = false;
            } else {
                if (a.turning) {
                    a.fx += a.tdir * dt / 2.2;
                    if ((a.tdir < 0 && a.fx <= -1) || (a.tdir > 0 && a.fx >= 1)) { a.fx = a.tdir; a.turning = false; }
                } else if ((a.fx > 0 && a.x > a.hx + a.rx) || (a.fx < 0 && a.x < a.hx - a.rx)) { a.turning = true; a.tdir = a.fx > 0 ? -1 : 1; }
                a.x += a.fx * a.sp * (a.boost > 0 ? 1.8 : 1) * dt;
                a.bt -= dt;
                if (a.mode === "cruise" && a.bt <= 0 && w.ocSkyOK && !a.turning) a.mode = "up";
                var ty = a.mode === "cruise" ? a.cy + Math.sin(t * 0.05 + a.ph * 0.1) * a.L * 0.08 : w.yW + a.h * 0.55;
                if (a.mode === "up" && a.y < w.yW + a.h * 1.05) { a.mode = "blow"; a.btm = 4.5; }
                if (a.mode === "blow") {
                    a.btm -= dt;
                    if (a.btm < 4 && !a.blew) { a.blew = true; ocSpout(w, a, 1); }
                    if (a.btm <= 0) { a.mode = "cruise"; a.bt = 70 + R() * 80; a.blew = false; }
                }
                a.vy += ((ty - a.y) * 0.12 - a.vy) * Math.min(1, dt * 0.6);
                a.y += a.vy * dt;
                a.ang = clamp(-a.vy * 0.07, -0.22, 0.22);
                a.ph += dt * (a.boost > 0 ? 2 : 1);
                if (a.boost > 0) a.boost -= dt;
            }
            // De noche el plancton se enciende a lo largo del cuerpo: la ballena deja una estela de luz.
            if (w.ocN > 0.3) for (k = 0; k < Math.round(a.L / 12); k++) {
                u = R();
                p = ocSpine(a.x, a.y, a.L, a.ang, a.fx, u, null);
                pr = a.prof(u);
                ocExcite(w, p[0], p[1] - pr[0] - 2, 1, 1);
                ocExcite(w, p[0], p[1] + pr[1] + 2, 1, 1);
            }
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, a.cols);
            var L = a.L, fx = (a.fx >= 0 ? 1 : -1) * Math.max(0.2, Math.abs(a.fx)), d = fx >= 0 ? 1 : -1, ang = a.ang, ph = a.ph, x = a.x, y = a.y, h = a.h, p, k;
            var amp = L * 0.035 * (a.boost > 0 ? 1.6 : 1), afx = Math.max(0.15, Math.abs(fx));
            var und = function (u) { return Math.sin(ph * 0.9 - u * 2.6) * Math.pow(u, 2.5) * amp; };
            var fl = Math.sin(ph * 0.45) * 0.35, wd = L > 60 ? 3 : 2;
            p = ocSpine(x, y, L, ang, fx, 0.3, und);
            ocPec(ctx, p[0] + fx * 2, p[1] + h * 0.5, d, L * (0.08 + 0.22 * afx), 0.42 + fl * 0.7, c[1], wd);
            var box = ocBody(ctx, x, y, L, ang, fx, a.prof, und, [c[0], c[1], c[2], c[3]], true);
            // Joroba y aleta dorsal pequeña.
            p = ocSpine(x, y, L, ang, fx, 0.64, und);
            var top = a.prof(0.64)[0];
            rect(ctx, Math.round(p[0]) - 1, Math.round(p[1] - top) - 1, 3, 1, c[0]);
            rect(ctx, Math.round(p[0] - d * (L > 60 ? 1 : 0)), Math.round(p[1] - top) - 2, L > 60 ? 2 : 1, 1, c[0]);
            // Cola.
            p = ocSpine(x, y, L, ang, fx, 1, und);
            var span = L * 0.15, back = L * 0.07 * afx + 1, beat = Math.cos(ph * 0.9 - 2.6) * 0.45;
            var tu = p[1] - span * (0.55 + beat * 0.35), tb = p[1] + span * (0.5 - beat * 0.35);
            for (k = 0; k < 3; k++) {
                var q0 = ocSpine(x, y, L, ang, fx, 0.93 + k * 0.035, und);
                ocLine(ctx, q0[0], q0[1], p[0] - fx * back, tu, c[0], 1);
                ocLine(ctx, q0[0], q0[1], p[0] - fx * back, tb, c[1], 1);
            }
            rect(ctx, Math.round(p[0] - fx * back), Math.round(p[1] - span * (0.55 + beat * 0.35)), 1, 1, c[4]);
            rect(ctx, Math.round(p[0] - fx * back), Math.round(p[1] + span * (0.5 - beat * 0.35)), 1, 1, c[4]);
            // Cabeza: tubérculos, boca y ojo.
            for (k = 0; k < 5; k++) {
                var uu = 0.02 + k * 0.03, q = ocSpine(x, y, L, ang, fx, uu, und);
                rect(ctx, Math.round(q[0]), Math.round(q[1] - a.prof(uu)[0]), 1, 1, c[3]);
                if (k % 2 === 0) rect(ctx, Math.round(q[0]), Math.round(q[1] - a.prof(uu)[0] * 0.4), 1, 1, c[6]);
            }
            for (k = 0; k <= 10; k++) {
                var um = k * 0.02, qm = ocSpine(x, y, L, ang, fx, um, und);
                rect(ctx, Math.round(qm[0]), Math.round(qm[1] + h * 0.18 + k * 0.08), 1, 1, c[5]);
            }
            var qe = ocSpine(x, y, L, ang, fx, 0.21, und);
            rect(ctx, Math.round(qe[0]) - 1, Math.round(qe[1] + h * 0.05), 3, 1, c[1]);
            rect(ctx, Math.round(qe[0]), Math.round(qe[1] + h * 0.05), 1, 1, c[5]);
            // Aleta pectoral de este lado: blanca y muy larga.
            p = ocSpine(x, y, L, ang, fx, 0.28, und);
            ocPec(ctx, p[0], p[1] + h * 0.65, d, L * (0.1 + 0.22 * afx), 0.52 - fl * 0.7, c[4], wd);
            box[1] -= 3; box[3] += Math.round(L * 0.2);
            a.hb = box;
        },
        poke: function (w, a) {
            // Suelta un chorro de burbujas, coletea fuerte y la cría se le acerca.
            var p = ocSpine(a.x, a.y, a.L, a.ang, a.fx, 0.2, null);
            ocBubble(w, p[0], p[1] - a.h * 0.5, 14, 6, true);
            a.boost = 4;
            if (a.mom) { a.tox = 0.05; a.toy = -1.3; a.tm = 8; }
            for (var i = 0; i < w.oc.length; i++) if (w.oc[i].mom === a) { w.oc[i].tox = 0.1; w.oc[i].toy = -1.3; w.oc[i].tm = 8; }
            if (w.ocSkyOK && a.y - a.h < w.yW + 20) ocSpout(w, a, 1);
        }
    };
    // Soplido: una columna de rocío sobre el agua, desde el espiráculo.
    function ocSpout(w, a, k) {
        var p = ocSpine(a.x, a.y, a.L, a.ang, a.fx, 0.2, null), R = Math.random;
        if (p[1] - a.h > w.yW + 6) { ocBubble(w, p[0], p[1] - a.h, 8, 4, true); return; }
        for (var i = 0; i < Math.round(26 * k); i++)
            ocFx(w, "spray", p[0] + (R() - 0.5) * 3, w.yW - 1, (R() - 0.5) * 8, -(26 + R() * 26) * Math.sqrt(k), 1.1 + R() * 0.8);
        ocFx(w, "ring", p[0], w.yW + 1, 0, 0, 1);
    }

    // Delfines: un grupo que pasea, caza la bola de sardinas y juega a saltar fuera del agua.
    function ocDolphinProf(L) {
        var h = L * 0.13;
        return function (u) {
            var top, bot, v;
            if (u < 0.09) { top = h * 0.3; bot = h * 0.28; }
            else if (u < 0.2) { v = (u - 0.09) / 0.11; top = h * (0.3 + 0.7 * v); bot = h * (0.28 + 0.62 * v); }
            else if (u < 0.45) { top = h; bot = h * 0.92; }
            else { v = Math.min(1, (u - 0.45) / 0.45); top = h * (1 - 0.8 * Math.pow(v, 1.2)); bot = h * (0.92 - 0.76 * v); }
            if (u > 0.9) { top = h * 0.18; bot = h * 0.15; }
            return [top, bot];
        };
    }
    OC_K.dolphin = {
        step: function (w, a, dt, t) {
            var R = Math.random, pod = a.pod;
            if (a.lead) {
                pod.tm -= dt;
                if (pod.tm <= 0) {
                    pod.mode = pod.mode === "cruise" ? (pod.ball && R() < 0.55 ? "hunt" : "play") : "cruise";
                    pod.tm = pod.mode === "cruise" ? 10 + R() * 12 : (pod.mode === "hunt" ? 8 : 10);
                    pod.rt = 0;
                }
                pod.rt -= dt;
                if (pod.mode === "hunt") { pod.tx = pod.ball.x; pod.ty = pod.ball.y; }
                else if (pod.mode === "play") { pod.ty = w.yW + 5; if (pod.rt <= 0 || Math.abs(pod.tx - a.x) < 15) { pod.tx = clamp(a.x + a.dir * (60 + R() * 60), -20, w.W + 20); pod.rt = 6; } }
                else if (pod.rt <= 0 || Math.abs(pod.tx - a.x) < 15) {
                    pod.tx = R() * w.W; pod.ty = w.yW + (w.H - w.yW) * (0.15 + R() * 0.5); pod.rt = 8 + R() * 6;
                }
            }
            if (a.air) {
                a.vy += 75 * dt;
                a.x += a.vx * dt;
                a.y += a.vy * dt;
                if (a.y > w.yW + 1 && a.vy > 0) { a.air = false; a.cool = 3 + R() * 4; ocSplash(w, a.x, 9); ocBubble(w, a.x, w.yW + 5, 6, 4, true); }
            } else {
                ocSeek(a, pod.tx + a.ox, clamp(pod.ty + a.oy, w.yW + 3, w.H - 14), a.sp * (pod.mode === "hunt" ? 1.4 : 1), dt, 1.3);
                if (a.y < w.yW + 3) { a.y = w.yW + 3; a.vy = Math.max(a.vy, 0); }
                if (a.cool > 0) a.cool -= dt;
                if (pod.mode === "play" && w.ocSkyOK && a.cool <= 0 && a.y < w.yW + 10 && a.vy < 2 && R() < dt * 2) {
                    a.air = true; a.vy = -(30 + R() * 14); a.vx = a.dir * (20 + R() * 8);
                    ocSplash(w, a.x, 6);
                }
                if (pod.mode === "hunt" && pod.ball) {
                    var dx = pod.ball.x - a.x, dy = pod.ball.y - a.y;
                    if (dx * dx + dy * dy < 30 * 30) ocScare(w, pod.ball, a.x, a.y, 1);
                }
            }
            var tang = clamp(Math.atan2(-a.vy, Math.abs(a.vx) + 0.01), -0.9, 0.9);
            a.ang += (tang - a.ang) * Math.min(1, dt * 5);
            if (a.air && Math.abs(a.vx) > 1) a.dir = a.vx > 0 ? 1 : -1;
            a.ph += dt * 3;
            if (w.ocN > 0.3 && !a.air) ocExcite(w, a.x - a.dir * a.L * 0.4, a.y, 0.95, 1);
        },
        draw: function (ctx, w, a, P, t) {
            var c = ocPal(w, a, P, [[72, 88, 108], [128, 144, 160], [212, 216, 222], [104, 120, 138], [16, 16, 22]]);
            if (a.air) c = [css(lit([72, 88, 108], P)), css(lit([128, 144, 160], P)), css(lit([212, 216, 222], P)), css(lit([104, 120, 138], P)), "#101016"];
            var L = Math.max(6, Math.round(a.L * ocFlipK(a))), d = a.dir, h = L * 0.13, ph = a.ph, ang = a.ang;
            var und = function (u) { return Math.sin(ph * 2.2 - u * 3) * u * u * 1.2; };
            var box = ocBody(ctx, a.x, a.y, L, ang, d, a.prof, und, [c[0], c[1], c[2], null]);
            var p = ocSpine(a.x, a.y, L, ang, d, 0.46, und), hd = Math.max(2, Math.round(h * 1.3)), i;
            for (i = 0; i < hd; i++) {
                var x1 = Math.round(p[0] + d * (1.5 - i * 0.9)), x2 = Math.round(p[0] - d * (2 + i * 0.4));
                rect(ctx, Math.min(x1, x2), Math.round(p[1] - h) - 1 - i, Math.abs(x1 - x2) + 1, 1, c[0]);
            }
            p = ocSpine(a.x, a.y, L, ang, d, 1, und);
            var beat = Math.cos(ph * 2.2 - 3) * 0.6;
            ocLine(ctx, p[0], p[1], p[0] - d * h * 1.3, p[1] - h * 0.8 + beat, c[0], 1);
            ocLine(ctx, p[0], p[1], p[0] - d * h * 1.3, p[1] + h * 0.8 + beat, c[0], 1);
            p = ocSpine(a.x, a.y, L, ang, d, 0.3, und);
            ocLine(ctx, p[0], p[1] + h * 0.6, p[0] - d * h * 1.2, p[1] + h * 1.5, c[0], 1);
            p = ocSpine(a.x, a.y, L, ang, d, 0.15, und);
            rect(ctx, Math.round(p[0]), Math.round(p[1] - h * 0.1), 1, 1, c[4]);
            box[1] -= hd;
            a.hb = box;
        },
        poke: function (w, a) {
            ocBubble(w, a.x + a.dir * a.L * 0.3, a.y - 2, 6, 3, true);
            if (w.ocSkyOK && !a.air && a.y < w.yW + 30) { a.pod.mode = "play"; a.pod.tm = 10; a.cool = 0; }
            a.boost = 1.5;
        }
    };

    // Bote: arriba con la luz del cielo y abajo, el casco bajo el agua. La gente camina por la
    // cubierta, mira el agua y saluda; de noche se encienden la cabina y la luz del mástil.
    OC_K.boat = {
        step: function (w, a, dt, t) {
            var R = Math.random, i;
            if (a.follow) {
                var f = a.follow, gx = clamp(f.x - (f.fx >= 0 ? 1 : -1) * a.L * 1.2, a.L * 0.6, w.W - a.L * 0.6);
                a.vx += (clamp((gx - a.x) * 0.15, -4, 4) - a.vx) * Math.min(1, dt * 0.3);
                a.x += a.vx * dt;
                if (Math.abs(a.vx) > 1.2) a.dir = a.vx > 0 ? 1 : -1;
                if (f.mode === "blow" && !a.cheer) { a.cheer = true; for (i = 0; i < a.ppl.length; i++) if (R() < 0.8) a.ppl[i].wave = 1.5 + R() * 2; }
                if (f.mode !== "blow") a.cheer = false;
            } else a.x = a.ax + Math.sin(w.ocT * 0.05 + a.ph) * 4;
            var night = w.ocN > 0.5;
            for (i = 0; i < a.ppl.length; i++) {
                var p = a.ppl[i];
                p.tm -= dt;
                if (p.tm <= 0) {
                    p.tm = 2 + R() * 6;
                    var r = R();
                    if (r < 0.4) p.tx = a.deck0 + R() * (a.deck1 - a.deck0);
                    else if (r < 0.6 && !night) p.wave = 1.2 + R();
                    else p.ld = -p.ld;
                }
                if (p.tx !== null) {
                    var dx = p.tx - p.ox;
                    if (Math.abs(dx) > 0.6) { p.ox += (dx > 0 ? 1 : -1) * 5 * dt; p.dist += 5 * dt; p.ld = dx > 0 ? 1 : -1; }
                    else p.tx = null;
                }
                if (p.wave > 0) p.wave -= dt;
                p.hide = night && i >= a.nightPpl;
                // Con lluvia sacan el paraguas (y no saludan).
                p.umbrella = w.rain > 0.3 && !p.kid ? p.umb : null;
                if (p.umbrella) p.wave = 0;
            }
            if (a.divers) {
                a.dv -= dt;
                if (a.dv <= 0) { a.dv = 70 + R() * 90; if (w.ocN < 0.5 && w.rain < 0.5) ocBackroll(w, a); }
            }
        },
        draw: function (ctx, w, a, P, t) {
            var d = a.dir, x = Math.round(a.x), wl = w.yW - Math.round(ocWave(w, a.x, t) * 0.6), L2 = Math.floor(a.L / 2), night = P.night > 0.45;
            if (a.cP !== P) {
                a.cP = P;
                a.cc = { hull: css(lit(a.hull, P)), stripe: css(lit(a.stripe, P)), boot: css(lit([176, 56, 48], P)),
                    rail: css(lit([206, 210, 216], P)), cab: css(lit([238, 238, 232], P)), cabS: css(lit([200, 202, 204], P)), roof: css(lit(a.roof, P)),
                    win: night ? "#ffd890" : css(lit([58, 88, 128], P)), mast: css(lit([96, 100, 110], P)),
                    under: ocT(w, P, [150, 54, 46], 0), underS: ocT(w, P, [112, 42, 38], 0), tank: css(lit([226, 194, 64], P)),
                    flag: css(lit([214, 40, 40], P)), white: css(lit([244, 244, 244], P)) };
            }
            var c = a.cc, k, r;
            function R(o, yy, wd, ht, col) { rect(ctx, d > 0 ? x + o : x - o - wd + 1, yy, wd, ht, col); }
            // Casco bajo el agua.
            for (r = 0; r < 4; r++) R(-L2 + 2 + r * 2, wl + r, a.L - 6 - r * 5, 1, r ? c.underS : c.under);
            // Casco sobre el agua con la proa lanzada hacia adelante.
            for (r = 1; r <= 5; r++) R(-L2, wl - r, a.L - 2 + Math.max(0, r - 2), 1, r === 1 ? c.boot : (r === 3 ? c.stripe : c.hull));
            // Cabina, techo, ventanas y mástil.
            var cb0 = a.cab0, ch = a.cabH, cy = wl - 6 - ch;
            R(cb0, cy, a.cabW, ch, c.cab);
            R(cb0, cy, 1, ch, c.cabS);
            R(cb0 - 1, cy - 1, a.cabW + 2, 1, c.roof);
            if (a.canopy) { R(a.canopy[0], cy - 1, a.canopy[1], 1, c.roof); R(a.canopy[0], cy, 1, ch, c.mast); }
            for (k = cb0 + 2; k < cb0 + a.cabW - 2; k += 4) R(k, cy + 2, 2, 2, c.win);
            var mx = cb0 + 3, mtop = cy - 1 - a.mastH;
            R(mx, mtop, 1, a.mastH, c.mast);
            if (a.flag) {
                var fw = Math.floor(t * 3) % 2;
                R(mx + 1, mtop, 5, 3, c.flag);
                R(mx + 1, mtop, 1, 1, c.white); R(mx + 2 + fw, mtop + 1, 2, 1, c.white); R(mx + 5, mtop + 2, 1, 1, c.white);
                if (fw) R(mx + 5, mtop + 3, 1, 1, c.flag);
            }
            if (a.tanks) for (k = 0; k < 3; k++) R(-L2 + 3 + k * 3, wl - 9, 2, 3, c.tank);
            // Gente en cubierta.
            for (k = 0; k < a.ppl.length; k++) {
                var p = a.ppl[k];
                if (p.hide) continue;
                p.x = x + d * p.ox; p.y = wl - 6; p.dir = d * p.ld;
                drawPerson(ctx, p, P);
            }
            // Borda y pasamanos (tapan las piernas de la gente).
            R(-L2, wl - 6, a.L + 2, 1, c.rail);
            R(-L2, wl - 8, a.L + 1, 1, c.rail);
            for (k = -L2; k < L2; k += 5) R(k, wl - 8, 1, 2, c.rail);
            R(-L2 - 1, wl - 6, 1, 9, c.rail);
            for (k = 0; k < 3; k++) R(-L2 - 2, wl - 4 + k * 3, 1, 1, c.rail);
            // Luces de noche: cabina, mástil y su reflejo bajo el agua.
            if (night) {
                var lx = d > 0 ? x + mx : x - mx;
                glow(ctx, lx, mtop - 1, 3, "#fff6d8", 0.25 * P.night);
                rect(ctx, lx, mtop - 1, 1, 1, "#fffbe8");
                glow(ctx, d > 0 ? x + cb0 + a.cabW / 2 : x - cb0 - a.cabW / 2, cy + 3, a.cabW * 0.6, "#ffd890", 0.12 * P.night);
                ctx.fillStyle = "#ffd890";
                for (k = 0; k < 4; k++) {
                    ctx.globalAlpha = 0.25 * (1 - k / 4) * P.night;
                    ctx.fillRect(Math.round((d > 0 ? x + cb0 : x - cb0 - a.cabW) + Math.sin(t * 2 + k) * 2), wl + 4 + k * 2, a.cabW, 1);
                }
                ctx.globalAlpha = 1;
            }
            // Cabo del ancla hasta el fondo.
            if (a.anchor) {
                var bx = d > 0 ? x + L2 - 3 : x - L2 + 3, by = wl + 2, ax = a.anchor[0], ay = a.anchor[1];
                ctx.fillStyle = ocT(w, P, [190, 180, 150], 0.05);
                for (k = 0; k <= 1; k += 2 / Math.max(10, Math.abs(ay - by))) {
                    ctx.fillRect(Math.round(bx + (ax - bx) * k), Math.round(by + (ay - by) * k + Math.sin(k * Math.PI) * 6), 1, 1);
                }
            }
            a.hb = [x - L2 - 2, mtop - 2, x + L2 + 3, wl + 4];
        },
        poke: function (w, a) {
            for (var i = 0; i < a.ppl.length; i++) a.ppl[i].wave = 1.5 + Math.random();
            if (a.divers && w.ocN < 0.6) ocBackroll(w, a);
        }
    };
    // Un buzo se echa al agua de espaldas desde la popa del bote.
    function ocBackroll(w, a) {
        var R = Math.random, n = 0;
        for (var i = 0; i < w.oc.length; i++) if (w.oc[i].k === "diver") n++;
        if (n >= 3) return;
        var x = a.x - a.dir * (a.L / 2 + 2);
        ocSplash(w, x, 8);
        var dv = ocAgent(w, "diver", x, w.yW + 3, { dir: R() < 0.5 ? 1 : -1, sp: 4 + R() * 2, z: 0.62, bt: 0.5, tm: 6, stop: 0,
            ty: w.yW + (w.H - w.yW) * (0.35 + R() * 0.2), hy: w.yW + (w.H - w.yW) * 0.42, ry: (w.H - w.yW) * 0.12,
            y0: w.yW + 10, y1: w.H - 30, lamp: true, col: OC_WETSUIT[ri(R, 0, OC_WETSUIT.length - 1)], fin: OC_WETSUIT[ri(R, 0, OC_WETSUIT.length - 1)] });
        ocBubble(w, x, w.yW + 4, 10, 6, true);
        return dv;
    }
    function ocPerson(w, R, ox, kid) {
        var p = newPerson(w, 0, 0, 1, 0, kid);
        p.ox = ox; p.ld = R() < 0.5 ? 1 : -1; p.tm = R() * 4; p.tx = null; p.wave = 0; p.dist = R() * 12; p.seed = ri(R, 0, 999);
        p.umbrella = null;
        p.umb = rgb(pick(R, UMBRELLAS));
        return p;
    }

    // ---------- plantas (capa ambiental: se mecen) ----------

    function ocSway(w, t, x, ph) { return Math.sin(t * 0.8 + x * 0.045 + ph) * w.ocSurge; }

    // Pasto marino: hojas delgadas que se mecen desde la base.
    function ocDrawGrass(ctx, w, P, t, list) {
        var cols = [ocT(w, P, [70, 150, 80], 0.08), ocT(w, P, [110, 180, 90], 0.08), ocT(w, P, [52, 118, 72], 0.08)];
        for (var i = 0; i < list.length; i++) {
            var g = list[i], s = ocSway(w, t, g.x, g.ph) * 2.2;
            ctx.fillStyle = cols[g.c];
            for (var k = 0; k < g.h; k++) {
                var u = k / g.h;
                ctx.fillRect(Math.round(g.x + s * u * u + g.lean * k), g.y - k, 1, 1);
            }
        }
    }

    // Kelp: tallo largo con hojas y flotadores; arriba se extiende bajo la superficie.
    function ocDrawKelp(ctx, w, P, t, list) {
        for (var i = 0; i < list.length; i++) {
            var g = list[i], cS = ocT(w, P, [120, 96, 40], g.fog), cL = ocT(w, P, [176, 140, 56], g.fog), cB = ocT(w, P, [196, 160, 70], g.fog);
            var amp = 3 + g.h * 0.04, px = g.x, k, sg = w.H > 400 ? 4 : 3;
            for (k = 0; k < g.h; k++) {
                if (k % sg) continue;
                var u = k / g.h, x = Math.round(g.x + Math.sin(t * 0.55 + g.ph + u * 2.2) * amp * u * w.ocSurge + g.lean * k);
                var y = g.y - k;
                ctx.fillStyle = cS;
                ctx.fillRect(x, y - sg + 1, g.wd, sg);
                if ((k / sg) % 2 === g.off % 2 && k > 3 && hash2(g.x, k) < 0.8) {
                    var side = hash2(k, g.x + 7) < 0.5 ? 1 : -1, ll = 2 + Math.round(hash2(i, k) * 5);
                    var sw = Math.round(Math.sin(t * 0.9 + k * 0.3 + g.ph) * 1.2 * w.ocSurge);
                    ctx.fillStyle = cL;
                    ctx.fillRect(side > 0 ? x + g.wd : x - ll, y - 1 + (sw > 0 ? 1 : 0), ll, 1);
                    if (ll > 3) ctx.fillRect(side > 0 ? x + g.wd + 1 : x - ll + 1, y + (sw > 0 ? 1 : 0), ll - 2, 1);
                    ctx.fillStyle = cB;
                    ctx.fillRect(side > 0 ? x + g.wd : x - 1, y, 1, 1);
                }
                px = x;
            }
            if (g.canopy) {
                ctx.fillStyle = cL;
                var cw = g.canopy, top = g.y - g.h;
                for (k = -cw; k <= cw; k++) ctx.fillRect(px + k, top + Math.round(Math.sin(t * 1.1 + k * 0.5 + g.ph) * 0.6), 1, 1);
                ctx.fillStyle = cS;
                for (k = -cw; k <= cw; k += 3) ctx.fillRect(px + k, top + 1, 1, 1);
            }
        }
    }

    // Abanico de mar (gorgonia): red de ramitas que se mece; la punta se mueve más.
    function ocMakeFan(R, x, y, h, wd) {
        var pts = [], seg = [[0, 0, -Math.PI / 2, h * 0.45, 0]], k = 0;
        while (seg.length && k++ < 60) {
            var s = seg.shift(), ex = s[0] + Math.cos(s[2]) * s[3], ey = s[1] + Math.sin(s[2]) * s[3], n = Math.max(2, Math.round(s[3]));
            for (var i = 0; i <= n; i++) {
                var px = s[0] + (ex - s[0]) * i / n, py = s[1] + (ey - s[1]) * i / n;
                pts.push([Math.round(px * wd), Math.round(py), clamp(-py / h, 0, 1)]);
            }
            if (s[4] < 4) {
                seg.push([ex, ey, s[2] - 0.45 - R() * 0.3, s[3] * 0.72, s[4] + 1]);
                seg.push([ex, ey, s[2] + 0.45 + R() * 0.3, s[3] * 0.72, s[4] + 1]);
            }
        }
        return { x: x, y: y, pts: pts, ph: R() * 6.28 };
    }
    function ocDrawFans(ctx, w, P, t, list) {
        for (var i = 0; i < list.length; i++) {
            var f = list[i], s = ocSway(w, t, f.x, f.ph) * 1.6;
            ctx.fillStyle = ocT(w, P, f.col, f.fog || 0);
            for (var k = 0; k < f.pts.length; k++) {
                var p = f.pts[k];
                ctx.fillRect(f.x + p[0] + Math.round(s * p[2] * p[2]), f.y + p[1], 1, 1);
            }
        }
    }

    // Anémona: tentáculos en abanico que ondean; la grande es la casa de los payasos.
    function ocDrawAnem(ctx, w, P, t, list) {
        for (var i = 0; i < list.length; i++) {
            var a = list[i], cb = ocT(w, P, a.col, a.fog || 0), ct = ocT(w, P, a.tip, a.fog || 0), cs = ocT(w, P, mul(a.col, 0.7), a.fog || 0);
            rect(ctx, a.x - Math.round(a.r * 0.45), a.y - 2, Math.round(a.r * 0.9) + 1, 3, cs);
            for (var j = 0; j < a.n; j++) {
                var ang = -Math.PI / 2 + (j / (a.n - 1) - 0.5) * 2.6 + Math.sin(t * 1.3 + j * 0.8 + a.x) * 0.16 * w.ocSurge;
                var len = a.r * (0.75 + 0.25 * hash2(j, a.x));
                ctx.fillStyle = cb;
                for (var k = 1; k <= len; k++) {
                    var bend = Math.sin(t * 1.1 + j + k * 0.4) * 0.25 * (k / len);
                    var px = Math.round(a.x + Math.cos(ang + bend) * k), py = Math.round(a.y - 2 + Math.sin(ang + bend) * k * 0.8);
                    if (k > len - 1.5) ctx.fillStyle = ct;
                    ctx.fillRect(px, py, 1, 1);
                }
            }
        }
    }

    // Coral blando: tallos con bolitas de pólipos que se mecen.
    function ocDrawSoft(ctx, w, P, t, list) {
        for (var i = 0; i < list.length; i++) {
            var s = list[i], sw = ocSway(w, t, s.x, s.ph) * 1.3, c = ocT(w, P, s.col, s.fog || 0), cl = ocT(w, P, mix(s.col, [255, 255, 255], 0.35), s.fog || 0);
            for (var k = 0; k < s.bl.length; k++) {
                var b = s.bl[k], dx = Math.round(sw * b[3]);
                ocLine(ctx, s.x, s.y, s.x + b[0] + dx, s.y + b[1], c, 1);
                disc(ctx, s.x + b[0] + dx, s.y + b[1], b[2], c);
                rect(ctx, s.x + b[0] + dx - 1, s.y + b[1] - b[2], 1, 1, cl);
            }
        }
    }
    function ocMakeSoft(R, x, y, h, col) {
        var bl = [];
        for (var k = 0; k < 4; k++) bl.push([ri(R, -4, 4), -ri(R, Math.round(h * 0.4), h), ri(R, 1, 3), 0.6 + R() * 0.4]);
        return { x: x, y: y, col: col, ph: R() * 6.28, bl: bl };
    }

    // Estrellas de mar: se arrastran muy despacio de un lado a otro.
    function ocDrawStars(ctx, w, P, t, list) {
        for (var i = 0; i < list.length; i++) {
            var s = list[i], x = Math.round(s.x + Math.sin(t * 0.004 + s.ph) * s.r), y = ocWalkY(w, x);
            var c = ocT(w, P, s.col, 0), cl = ocT(w, P, mix(s.col, [255, 255, 255], 0.3), 0), cu = Math.floor(t / 3 + s.ph) % 5;
            rect(ctx, x - 1, y - 2, 3, 2, c);
            rect(ctx, x, y - 4, 1, 2 - (cu === 0 ? 1 : 0), c);
            rect(ctx, x - 3, y - 2, 2, 1, c); rect(ctx, x + 2, y - 2, 2, 1, c);
            rect(ctx, x - 2, y, 1, 1, c); rect(ctx, x + 2, y, 1, 1, c);
            rect(ctx, x, y - 2, 1, 1, cl);
        }
    }

    // ---------- paso, vida y toque comunes ----------

    function ocStepAll(w, dt, P) {
        var i, j, t;
        w.ocT += dt;
        t = w.ocT;
        w.ocTick++;
        for (i = w.oc.length - 1; i >= 0; i--) {
            var a = w.oc[i];
            OC_K[a.k].step(w, a, dt, t);
            if (a.dead) w.oc.splice(i, 1);
        }
        for (i = 0; i < w.ocSchools.length; i++) ocStepSchool(w, w.ocSchools[i], dt, t);
        for (i = 0; i < w.ocClams.length; i++) ocStepClam(w, w.ocClams[i], dt);
        // Depredadores (y el puntero del ratón): los cardúmenes cercanos se abren.
        for (i = 0; i < w.oc.length; i++) {
            var p = w.oc[i];
            if (!p.pred) continue;
            for (j = 0; j < w.ocSchools.length; j++) {
                var s = w.ocSchools[j], dx = s.x - p.x, dy = s.y - p.y;
                if (dx * dx + dy * dy < p.scare * p.scare && s.scatter < 0.5) ocScare(w, s, p.x, p.y, 0.9);
            }
            for (j = 0; j < w.oc.length; j++) {
                var q = w.oc[j];
                if (q.prey && Math.abs(q.x - p.x) < p.scare * 0.7 && Math.abs(q.y - p.y) < 25 && !(q.boost > 0)) ocFlee(w, q, p.x, p.y, 50);
            }
        }
        var cur = w.cursor;
        if (cur && cur.y > w.yW + 2)
            for (j = 0; j < w.ocSchools.length; j++) {
                var sc = w.ocSchools[j];
                if (sc.scatter < 0.3 && Math.abs(sc.x - cur.x) < 18 && Math.abs(sc.y - cur.y) < 12) ocScare(w, sc, cur.x, cur.y, 0.6);
            }
        ocStepBub(w, dt);
        ocStepFx(w, dt);
        ocStepPlank(w, dt);
    }

    function ocLife(ctx, w, P, t) {
        var list = w.ocList || (w.ocList = []), i;
        list.length = 0;
        for (i = 0; i < w.oc.length; i++) list.push(w.oc[i]);
        for (i = 0; i < w.ocSchools.length; i++) list.push(w.ocSchools[i]);
        for (i = 0; i < w.ocClams.length; i++) list.push(w.ocClams[i]);
        list.sort(function (a, b) { return a.z - b.z; });
        ocDrawPlank(ctx, w);
        for (i = 0; i < list.length; i++) {
            var it = list[i];
            if (it.fish) ocDrawSchool(ctx, w, it, P, t);
            else if (it.clam) ocDrawClam(ctx, w, it, P);
            else OC_K[it.k].draw(ctx, w, it, P, t);
        }
        ocDrawBub(ctx, w, P);
        ocDrawFx(ctx, w, P, t);
    }

    // Toque: primero lo más cercano (bichos, almejas), luego los cardúmenes y al final el agua.
    function ocPoke(w, x, y) {
        var i, j;
        var list = w.oc.slice().sort(function (a, b) { return b.z - a.z; });
        for (i = 0; i < list.length; i++) {
            var a = list[i], hb = a.hb;
            if (!hb || x < hb[0] - 1 || x > hb[2] + 1 || y < hb[1] - 1 || y > hb[3] + 1) continue;
            var K = OC_K[a.k];
            if (K.poke && K.poke(w, a, x, y) !== false) return "ocean";
        }
        for (i = 0; i < w.ocClams.length; i++) {
            var c = w.ocClams[i], cb = c.hb;
            if (cb && x >= cb[0] - 2 && x <= cb[2] + 2 && y >= cb[1] - 3 && y <= cb[3] + 2) {
                if (!(c.snap > 0)) c.snap = 0.7;
                return "clam";
            }
        }
        if (w.ocPokeExtra) { var took = w.ocPokeExtra(w, x, y); if (took) return took; }
        for (i = 0; i < w.ocSchools.length; i++) {
            var s = w.ocSchools[i];
            for (j = 0; j < s.fish.length; j++) {
                var f = s.fish[j];
                if (Math.abs(f.x - x) < 7 && Math.abs(f.y - y) < 6) { ocScare(w, s, x, y, 1); return "school"; }
            }
        }
        if (y > w.yW + 2) {
            if (P_night(w) > 0.5) ocExcite(w, x, y, 1, 12);
            ocBubble(w, x, y, 4, 3);
            return "water";
        }
        return null;
    }

    // ---------- corales duros y rocas (capa fija) ----------

    // Coral cerebro: cúpula con surcos que serpentean.
    function ocBrain(ctx, w, P, x, y, r, col, f) {
        var ry = Math.max(2, Math.round(r * 0.75)), c = ocT(w, P, col, f), cs = ocT(w, P, mul(col, 0.66), f), cl = ocT(w, P, mix(col, [255, 255, 255], 0.3), f);
        for (var dy = 0; dy <= ry; dy++) {
            var q = dy / (ry + 0.5), hw = Math.round(r * Math.sqrt(1 - q * q)), yy = y - dy;
            rect(ctx, x - hw, yy, hw * 2 + 1, 1, c);
            ctx.fillStyle = cs;
            for (var dx = -hw; dx <= hw; dx++) {
                var v = Math.sin(dx * 0.9 + Math.sin(dy * 1.3 + x) * 2.2 + dy * 0.6);
                if (v > 0.55) ctx.fillRect(x + dx, yy, 1, 1);
            }
            if (dy > ry * 0.45) rect(ctx, x - hw, yy, Math.max(1, Math.round(hw * 0.6)), 1, cl);
            rect(ctx, x + hw, yy, 1, 1, cs);
        }
        rect(ctx, x - r, y, r * 2 + 1, 1, cs);
    }
    // Ramas de cuerno de ciervo: segmentos que se bifurcan, con puntas claras.
    function ocBranches(R, h) {
        var segs = [], st = [[0, 0, -Math.PI / 2 + (R() - 0.5) * 0.5, h * 0.45, 0]], n = 0;
        while (st.length && n++ < 40) {
            var s = st.pop(), ex = s[0] + Math.cos(s[2]) * s[3], ey = s[1] + Math.sin(s[2]) * s[3];
            segs.push([s[0], s[1], ex, ey, s[4]]);
            if (s[4] < 2) {
                st.push([ex, ey, s[2] - 0.35 - R() * 0.4, s[3] * 0.72, s[4] + 1]);
                st.push([ex, ey, s[2] + 0.35 + R() * 0.4, s[3] * 0.72, s[4] + 1]);
            }
        }
        return segs;
    }
    function ocStag(ctx, w, P, x, y, segs, ci, f) {
        var c = ocT(w, P, OC_CORALS[ci], f), cl = ocT(w, P, OC_TIPS[ci], f), cs = ocT(w, P, mul(OC_CORALS[ci], 0.7), f);
        for (var i = 0; i < segs.length; i++) {
            var s = segs[i];
            ocLine(ctx, x + s[0] + 1, y + s[1], x + s[2] + 1, y + s[3], cs, s[4] ? 1 : 2);
            ocLine(ctx, x + s[0], y + s[1], x + s[2], y + s[3], c, s[4] ? 1 : 2);
            if (s[4] === 2) rect(ctx, Math.round(x + s[2]), Math.round(y + s[3]), 1, 1, cl);
        }
    }
    // Coral mesa: un plato ancho sobre un tallo.
    function ocTable(ctx, w, P, x, y, wd, ci, f) {
        var c = ocT(w, P, OC_CORALS[ci], f), cl = ocT(w, P, OC_TIPS[ci], f), cs = ocT(w, P, mul(OC_CORALS[ci], 0.6), f);
        var hw = Math.round(wd / 2), sh = Math.max(3, Math.round(wd * 0.22));
        rect(ctx, x - 1, y - sh, 3, sh, cs);
        rect(ctx, x - hw + 1, y - sh - 1, hw * 2 - 1, 1, cs);
        rect(ctx, x - hw, y - sh - 2, hw * 2 + 1, 1, c);
        rect(ctx, x - hw + 1, y - sh - 3, hw * 2 - 1, 1, c);
        rect(ctx, x - hw + 2, y - sh - 4, hw * 2 - 3, 1, cl);
        ctx.fillStyle = cl;
        for (var i = -hw + 2; i < hw - 1; i += 3) ctx.fillRect(x + i, y - sh - 3, 1, 1);
        ctx.fillStyle = cs;
        for (i = -hw + 1; i < hw; i += 4) ctx.fillRect(x + i, y - sh, 1, 1);
    }
    // Esponjas de tubo: tubos con la boca oscura y el borde claro.
    function ocTubes(ctx, w, P, x, y, h, ci, f, seed) {
        var c = ocT(w, P, OC_CORALS[ci], f), cl = ocT(w, P, OC_TIPS[ci], f), cs = ocT(w, P, mul(OC_CORALS[ci], 0.6), f), hole = ocT(w, P, [30, 20, 30], f);
        for (var i = 0; i < 3; i++) {
            var tx = x + (i - 1) * 4 + (i === 1 ? 0 : 1), th = Math.round(h * (0.6 + 0.4 * hash2(seed, i)) * (i === 1 ? 1 : 0.75));
            rect(ctx, tx - 1, y - th, 3, th, c);
            rect(ctx, tx + 1, y - th, 1, th, cs);
            rect(ctx, tx - 1, y - th, 3, 1, cl);
            rect(ctx, tx, y - th, 1, 1, hole);
        }
    }
    // Coral lechuga: platos ondulados apilados.
    function ocPlates(ctx, w, P, x, y, wd, ci, f) {
        var c = ocT(w, P, OC_CORALS[ci], f), cl = ocT(w, P, OC_TIPS[ci], f), cs = ocT(w, P, mul(OC_CORALS[ci], 0.65), f);
        for (var i = 0; i < 3; i++) {
            var hw = Math.round(wd / 2 * (1 - i * 0.22)), yy = y - 2 - i * 3, ox = (i % 2 ? 2 : -1);
            ell(ctx, x + ox, yy, hw, 1, cs);
            rect(ctx, x + ox - hw + 1, yy - 1, hw * 2 - 1, 1, c);
            rect(ctx, x + ox - hw + 2, yy - 2, hw * 2 - 4, 1, cl);
        }
    }
    // Coral de pilares: columnas redondeadas con pólipos.
    function ocPillars(ctx, w, P, x, y, h, ci, f, seed) {
        var c = ocT(w, P, OC_CORALS[ci], f), cl = ocT(w, P, OC_TIPS[ci], f), cs = ocT(w, P, mul(OC_CORALS[ci], 0.7), f);
        for (var i = 0; i < 4; i++) {
            var px = x + (i - 1.5) * 3.2, ph = Math.round(h * (0.5 + 0.5 * hash2(seed + i, 7)));
            rect(ctx, Math.round(px) - 1, y - ph, 3, ph, c);
            rect(ctx, Math.round(px) + 1, y - ph + 1, 1, ph - 1, cs);
            rect(ctx, Math.round(px), y - ph - 1, 1, 1, cl);
            ctx.fillStyle = cl;
            for (var k = 2; k < ph; k += 3) ctx.fillRect(Math.round(px) - 1 + (k % 2), y - ph + k, 1, 1);
        }
    }
    // Coral estrella: roca redonda llena de puntitos.
    function ocBoulder(ctx, w, P, x, y, r, ci, f) {
        var c = ocT(w, P, OC_CORALS[ci], f), cl = ocT(w, P, OC_TIPS[ci], f), cs = ocT(w, P, mul(OC_CORALS[ci], 0.62), f);
        var ry = Math.max(2, Math.round(r * 0.8));
        ell(ctx, x, y, r, ry, cs);
        ell(ctx, x - 1, y - 1, r - 1, ry - 1, c);
        ctx.fillStyle = cl;
        for (var dy = -ry + 1; dy < 0; dy += 2) for (var dx = -r + 2; dx < r - 1; dx += 2) if (hash2(dx * 3 + x, dy) < 0.5) ctx.fillRect(x + dx, y + dy, 1, 1);
        rect(ctx, x - r, y, r * 2 + 1, ry + 1, cs);
    }
    function ocCoralItem(ctx, w, P, it, f) {
        if (it.k === "brain") ocBrain(ctx, w, P, it.x, it.y, it.s, OC_CORALS[it.ci], f);
        else if (it.k === "stag") ocStag(ctx, w, P, it.x, it.y, it.br, it.ci, f);
        else if (it.k === "table") ocTable(ctx, w, P, it.x, it.y, it.s, it.ci, f);
        else if (it.k === "tube") ocTubes(ctx, w, P, it.x, it.y, it.s, it.ci, f, it.seed);
        else if (it.k === "plate") ocPlates(ctx, w, P, it.x, it.y, it.s, it.ci, f);
        else if (it.k === "pillar") ocPillars(ctx, w, P, it.x, it.y, it.s, it.ci, f, it.seed);
        else ocBoulder(ctx, w, P, it.x, it.y, it.s, it.ci, f);
    }

    // Cabezo de roca caliza con su contorno irregular; la luz viene de arriba a la izquierda.
    function ocHead(w, R, cx, rx, ry, z) {
        cx = Math.round(cx); rx = Math.round(rx);
        var base = w.floor[clamp(cx, 0, w.W - 1)] + 3;
        var h = { x: cx, rx: rx, ry: ry, base: base, top: [], x0: cx - rx, z: z, items: [], p1: R() * 6.28, p2: R() * 6.28, seed: ri(R, 0, 9999) };
        for (var dx = -rx; dx <= rx; dx++) {
            var v = Math.max(0, 1 - (dx / (rx + 0.5)) * (dx / (rx + 0.5)));
            h.top.push(Math.round(base - ry * Math.pow(v, 0.5) * (1 + 0.06 * Math.sin(dx * 0.21 + h.p1) + 0.03 * Math.sin(dx * 0.73 + h.p2))));
        }
        return h;
    }
    function ocHeadTop(h, x) { var i = Math.round(x) - h.x0; return i >= 0 && i < h.top.length ? h.top[i] : 1e9; }
    function ocDrawHead(ctx, w, P, h, f) {
        var rock = h.rock || [168, 144, 128];
        var rL = ocT(w, P, mix(rock, [255, 240, 220], 0.25), f), rM = ocT(w, P, rock, f), rS = ocT(w, P, mul(rock, 0.74), f), rO = ocT(w, P, mul(rock, 0.52), f);
        var alg = [ocT(w, P, [226, 120, 150], f), ocT(w, P, [110, 156, 90], f), ocT(w, P, [176, 110, 190], f), ocT(w, P, [222, 176, 96], f)];
        var sh = ocT(w, P, mul(OC_SAND, 0.62), f);
        ell(ctx, h.x + 3, h.base, h.rx + 5, 3, sh);
        for (var i = 0; i < h.top.length; i++) {
            var x = h.x0 + i, top = h.top[i], dx = x - h.x, right = dx > h.rx * 0.3;
            if (x < 0 || x >= w.W) continue;
            var hgt = h.base - top + 1, lo = Math.round(hgt * 0.35);
            rect(ctx, x, top, 1, hgt, right ? rS : rM);
            rect(ctx, x, h.base - lo, 1, lo + 1, right ? rO : rS);
            rect(ctx, x, top, 1, right ? 1 : 2, right ? rM : rL);
            // Algas coralinas y huecos, en manchas de 2×2.
            for (var y = top + 3 - ((top + 3) & 1); y < h.base - 1; y += 2) {
                var hv = hash2((x >> 1) * 13 + h.seed, y >> 1);
                if (y <= top + 2) continue;
                if (hv < 0.05) rect(ctx, x, y, 1, 2, rO);
                else if (hv > 0.93 && hash2(x >> 3, (y >> 3) + h.seed) < 0.35) rect(ctx, x, y, 1, 2, alg[Math.floor(hash2(x >> 3, (y >> 3) + h.seed * 3) * 4)]);
            }
        }
        for (i = 0; i < h.items.length; i++) ocCoralItem(ctx, w, P, h.items[i], f);
    }
    // Corales por todo el cabezo: una fila en la cima y otra en la ladera, de atrás hacia adelante.
    function ocNewCoral(R, x, y, S, low) {
        var r = R(), ci = ri(R, 0, OC_CORALS.length - 1), k;
        if (low) k = r < 0.35 ? "brain" : r < 0.55 ? "boulder" : r < 0.78 ? "plate" : "tube";
        else k = r < 0.24 ? "brain" : r < 0.48 ? "stag" : r < 0.6 ? "tube" : r < 0.72 ? "plate" : r < 0.86 ? "pillar" : "boulder";
        var it = { k: k, x: x, y: y, ci: ci, seed: ri(R, 0, 9999) };
        var z = Math.min(S, 1.3);
        if (k === "brain") it.s = Math.round(ri(R, 5, 10) * z);
        else if (k === "stag") it.br = ocBranches(R, ri(R, 11, 19) * z);
        else if (k === "tube") it.s = Math.round(ri(R, 8, 14) * z);
        else if (k === "plate") it.s = Math.round(ri(R, 9, 15) * z);
        else if (k === "pillar") it.s = Math.round(ri(R, 8, 15) * z);
        else it.s = Math.round(ri(R, 4, 7) * z);
        return it;
    }
    function ocCover(w, R, h, S) {
        var step = Math.max(6, Math.round(9 * Math.min(S, 1.3)));
        for (var dx = -h.rx + 3; dx <= h.rx - 2; dx += ri(R, step - 2, step + 3)) {
            var x = h.x + dx, top = ocHeadTop(h, x), hgt = h.base - top;
            if (hgt < 4) continue;
            h.items.push(ocNewCoral(R, x, top + 2, S, false));
            if (hgt > 12 && R() < 0.8) h.items.push(ocNewCoral(R, x + ri(R, -3, 3), top + Math.round(hgt * (0.42 + R() * 0.15)), S, true));
            if (hgt > 26 && R() < 0.7) h.items.push(ocNewCoral(R, x + ri(R, -3, 3), top + Math.round(hgt * (0.75 + R() * 0.1)), S, true));
        }
        h.items.sort(function (a, b) { return (a.k === "table" ? -1e3 : a.y) - (b.k === "table" ? -1e3 : b.y); });
    }

    // Arena con ondas, conchas y piedritas.
    function ocDrawSand(ctx, w, P, floor, col, f) {
        var W = w.W, H = w.H, c = ocT(w, P, col, f), cl = ocT(w, P, mix(col, [255, 255, 255], 0.25), f), cs = ocT(w, P, mul(col, 0.8), f), cd = ocT(w, P, mul(col, 0.62), f);
        var x, y;
        for (x = 0; x < W; x++) {
            rect(ctx, x, floor[x], 1, H - floor[x], c);
            rect(ctx, x, floor[x], 1, 1, cl);
        }
        ctx.fillStyle = cs;
        for (y = 2; y < H; y += 3)
            for (x = 0; x < W; x++)
                if (y > floor[x] + 1 && (x + Math.round(Math.sin(y * 0.7) * 3) + y * 2) % 9 < 3) ctx.fillRect(x, y, 1, 1);
        for (x = 0; x < W; x += 3) {
            var hv = hash2(x, 77);
            if (hv < 0.12) { y = floor[x] + 2 + Math.floor(hash2(x, 78) * (H - floor[x] - 3)); rect(ctx, x, y, 2, 1, hv < 0.05 ? cl : cd); }
        }
    }

    // ---------- escena: arrecife de coral ----------

    function createArrecife(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, h;
        var w = { W: W, H: H, opts: opts || {}, scene: "arrecife" };
        ocInit(w, Math.max(52, Math.round(H * 0.2)), true);
        w.ocDeep = 0; w.ocAbs = 0.22;
        var S = w.ocS, yW = w.yW, k = Math.min(2.2, W * H / (480 * 270));
        w.hero = Math.round(W * 0.5);
        w.floor = ocProfile(R, W, H * 0.885, H * 0.022, 0.021, 0.063);
        w.far = [ocProfile(R, W, H * 0.6, H * 0.06, 0.017, 0.05), ocProfile(R, W, H * 0.71, H * 0.05, 0.025, 0.08)];
        w.farBumps = [];
        for (i = 0; i < 2; i++) for (x = ri(R, 0, 10); x < W; x += ri(R, 8, 18)) w.farBumps.push({ d: i, x: x, r: ri(R, 2, 5) });
        // Cabezos: el grande en el centro (motivo principal) y otros repartidos a los lados.
        w.heads = [];
        var hero = ocHead(w, R, w.hero, Math.max(30, Math.min(W * 0.2, H * 0.32)), H * 0.21, 0.5);
        hero.hero = true;
        w.heads.push(hero);
        var gap = Math.round(48 * S);
        for (x = ri(R, -6, 14); x < W + 20; x += ri(R, gap, gap + Math.round(30 * S))) {
            if (Math.abs(x - w.hero) < hero.rx + 14 * S) continue;
            var hr = ocHead(w, R, x, ri(R, 14, 28) * S, ri(R, 9, 20) * S, R() < 0.4 ? 0.35 : 0.45);
            hr.rock = pick(R, [[168, 144, 128], [150, 136, 140], [176, 156, 120]]);
            w.heads.push(hr);
        }
        w.heads.sort(function (a, b) { return a.z - b.z; });
        // Encima del cabezo principal, un gran coral mesa; todos los cabezos se cubren de coral.
        var htop = ocHeadTop(hero, hero.x);
        hero.items.push({ k: "table", x: hero.x + Math.round(hero.rx * 0.12), y: htop + 3, s: Math.round(Math.min(hero.rx * 1.1, 34 * S)), ci: 6 });
        for (i = 0; i < w.heads.length; i++) ocCover(w, R, w.heads[i], S);
        // Superficie por la que caminan cangrejos, pulpo y estrellas de mar.
        w.ocWalk = [];
        for (x = 0; x < W; x++) {
            var wy = w.floor[x];
            for (i = 0; i < w.heads.length; i++) wy = Math.min(wy, ocHeadTop(w.heads[i], x));
            w.ocWalk.push(wy);
        }
        // Plantas que se mecen: abanicos, corales blandos, anémonas y pasto marino.
        w.fans = []; w.softs = []; w.anems = []; w.grass = []; w.ocStars = [];
        for (i = 0; i < w.heads.length; i++) {
            h = w.heads[i];
            if (R() < 0.75 || h.hero) {
                var fx = Math.round(h.x + (R() < 0.5 ? -1 : 1) * h.rx * (0.35 + R() * 0.4));
                var fan = ocMakeFan(R, fx, ocHeadTop(h, fx) + 2, ri(R, 12, 22) * S, 0.9 + R() * 0.4);
                fan.col = pick(R, [[200, 70, 150], [236, 110, 70], [170, 90, 210], [240, 200, 80]]);
                fan.fog = h.z < 0.4 ? 0.15 : 0;
                w.fans.push(fan);
            }
            if (R() < 0.6) {
                var sx = Math.round(h.x + (R() - 0.5) * h.rx);
                var sc = ocMakeSoft(R, sx, ocHeadTop(h, sx) + 1, ri(R, 5, 10), pick(R, [[240, 150, 190], [250, 200, 120], [200, 160, 240], [140, 220, 200]]));
                sc.fog = h.z < 0.4 ? 0.15 : 0;
                w.softs.push(sc);
            }
        }
        var ax = Math.round(hero.x - hero.rx * 0.32);
        w.anem = { x: ax, y: ocHeadTop(hero, ax) + 3, r: Math.round(9 * Math.min(S, 1.2)), n: 15, col: [190, 120, 200], tip: [250, 210, 240], rx: 7, ry: 7 };
        w.anems.push(w.anem);
        for (i = 0; i < w.heads.length; i++) {
            h = w.heads[i];
            if (h.hero || R() > 0.35) continue;
            var anx = Math.round(h.x + (R() - 0.5) * h.rx * 0.6);
            w.anems.push({ x: anx, y: ocHeadTop(h, anx) + 3, r: ri(R, 4, 6), n: 9, col: pick(R, [[120, 200, 150], [240, 150, 90], [200, 120, 200]]), tip: [250, 240, 220], fog: h.z < 0.4 ? 0.15 : 0 });
        }
        w.grassAt = [];
        for (x = ri(R, 4, 30); x < W; x += ri(R, 30, 70)) {
            if (w.ocWalk[x] < w.floor[x] - 1) continue;
            w.grassAt.push(x);
            for (i = 0; i < ri(R, 6, 12); i++) {
                var gx = clamp(x + ri(R, -7, 7), 0, W - 1);
                w.grass.push({ x: gx, y: w.floor[gx] + 1, h: ri(R, 5, 12), c: ri(R, 0, 2), ph: R() * 6.28, lean: (R() - 0.5) * 0.15 });
            }
        }
        for (i = 0; i < Math.max(2, Math.round(W / 180)); i++)
            w.ocStars.push({ x: ri(R, 10, W - 10), ph: R() * 6.28, r: ri(R, 3, 8), col: pick(R, [[236, 96, 60], [220, 60, 90], [150, 90, 200], [240, 170, 60]]) });
        // Ancla del bote, en la arena.
        w.boatX = Math.round(W * (W < 200 ? 0.3 : 0.27));
        w.anchorX = clamp(w.boatX + 34, 6, W - 6);
        w.anchorY = w.floor[w.anchorX];

        ocInitRays(w, R, Math.round(W / 55) + 3);
        ocPlankInit(w, R, yW + 3, H - 2);
        ocFinish(w, R);

        // ---- vida ----
        var midY = yW + (htop - yW) * 0.5, low = hero.base - hero.ry * 0.4;
        // Cardúmenes: cromis azules sobre el cabezo, antias naranjas, cirujanos amarillos y sardinas arriba.
        ocSchool(w, R, { x: hero.x, y: htop - 12, rx: Math.max(14, hero.rx * 0.7), ry: 6, sx: 10, sy: 5, n: Math.max(9, Math.round(14 * k)), len: 5, sp: 6,
            cols: [[86, 160, 224], [176, 226, 240], [16, 24, 40]], y0: yW + 12, y1: htop - 4, z: 0.55, night: 0.25 });
        ocSchool(w, R, { x: W * 0.2, y: midY + 18, rx: W * 0.16, ry: 10, sx: 9, sy: 5, n: Math.max(8, Math.round(12 * k)), len: 5, sp: 7,
            cols: [[250, 126, 120], [255, 190, 160], [60, 20, 30]], y0: yW + 16, y1: H * 0.8, z: 0.45, fog: 0.06, night: 0.3 });
        ocSchool(w, R, { x: W * 0.78, y: midY + 10, rx: W * 0.14, ry: 10, sx: 12, sy: 6, n: Math.max(5, Math.round(7 * k)), len: 7, sp: 6,
            cols: [[250, 214, 50], [255, 236, 120], [30, 30, 30]], big: [[236, 196, 40], [252, 216, 56], [255, 236, 130], [240, 236, 220]], bh: 0.42, bst: { tall: true, dorsal: 1, anal: 1 },
            y0: yW + 16, y1: H * 0.8, z: 0.6, night: 0.3, kids: 0.3 });
        ocSchool(w, R, { x: W * 0.5, y: yW + 22, rx: W * 0.42, ry: 8, sx: 26, sy: 7, n: Math.max(16, Math.round(30 * k)), len: 4, sp: 10, shine: true,
            cols: [[96, 120, 150], [214, 222, 232], [20, 24, 36]], y0: yW + 8, y1: midY, z: 0.3, fog: 0.08, night: 0.6 });
        // Tortugas: adulta y cría.
        ocAgent(w, "turtle", W * 0.3, midY, { hx: W * 0.32, hy: midY, rx: Math.max(30, W * 0.32), ry: 18, sp: 5, sc: 1, z: 0.65, breath: 20 + R() * 40, turn: 0.6 });
        ocAgent(w, "turtle", W * 0.68, midY + 20, { hx: W * 0.7, hy: midY + 14, rx: Math.max(24, W * 0.28), ry: 14, sp: 6, sc: 0.55, z: 0.42, fog: 0.06, breath: 50 + R() * 40 });
        // Raya águila y raya de arena.
        ocAgent(w, "ray", W * 0.6, yW + (htop - yW) * 0.35, { hx: W * 0.55, hy: yW + (htop - yW) * 0.4, rx: W * 0.45, ry: 14, sp: 6, L: Math.round(15 * Math.min(S, 1.3)), span: Math.round(22 * Math.min(S, 1.3)), flap: 1.2, spots: true, seed: 3,
            cols: [[58, 66, 88], [36, 42, 58], [236, 240, 244], [84, 94, 116]], z: 0.35, fog: 0.08, turn: 0.5 });
        var sandY = H;
        for (x = Math.round(W * 0.05); x < W * 0.95; x++) sandY = Math.min(sandY, w.floor[x]);
        ocAgent(w, "ray", W * 0.4, sandY - 2, { hx: W * 0.5, hy: sandY - 2, rx: W * 0.45, ry: 0, y0: sandY - 3, y1: sandY - 2, sp: 4, L: 11, span: 11, flap: 1.6, sand: true, seed: 8,
            cols: [[150, 130, 104], [110, 96, 80], [180, 160, 130], [168, 150, 120]], z: 0.82 });
        // Pulpo sobre un cabezo de un lado.
        var oh = null;
        for (i = 0; i < w.heads.length; i++) if (!w.heads[i].hero && (!oh || Math.abs(w.heads[i].x - W * 0.22) < Math.abs(oh.x - W * 0.22))) oh = w.heads[i];
        if (!oh) oh = hero;
        var ox = Math.round(oh.hero ? oh.x + oh.rx * 0.6 : oh.x);
        ocAgent(w, "octo", ox, ocWalkY(w, ox), { hx: ox, rx: Math.max(10, oh.rx * 0.6), sc: 1, st: "rest", tm: 6, rock: OC_ROCK, z: 0.7 });
        // Mero con dos peces limpiadores junto al cabezo principal.
        var g = ocAgent(w, "grouper", hero.x + hero.rx * 0.62, low, { hx: hero.x + hero.rx * 0.62, hy: low, rx: 12, ry: 4, sp: 3, L: Math.round(22 * Math.min(S, 1.3)), h: 4.5 * Math.min(S, 1.3), z: 0.72, turn: 0.5,
            cols: [[104, 70, 58], [146, 100, 78], [200, 168, 138], [118, 80, 64], [20, 16, 16], [214, 188, 150], [220, 210, 180]], st: { spots: 7, dorsal: 2, anal: 1 } });
        for (i = 0; i < 2; i++) ocAgent(w, "cleaner", g.x, g.y, { host: g, th: i * 3, w: 1.5, mode: "orbit", z: 0.73, tm: i });
        // Payasos en la anémona.
        for (i = 0; i < 3; i++) ocAgent(w, "clown", w.anem.x, w.anem.y - 3, { home: w.anem, L: i < 2 ? 6 : 4, sp: 9, z: 0.68, tm: i * 0.5 });
        // Cangrejos y caballitos de mar.
        var cx = [W * 0.15, W * 0.52, W * 0.85];
        for (i = 0; i < cx.length; i++) ocAgent(w, "crab", cx[i], ocWalkY(w, cx[i]), { hx: cx[i], rx: Math.max(20, W * 0.1), sc: i === 1 ? 0.6 : 1, mv: 0, z: 0.8 + i * 0.01 });
        for (i = 0; i < Math.min(2, w.grassAt.length); i++) {
            var sxh = w.grassAt[i === 0 ? 0 : w.grassAt.length - 1];
            ocAgent(w, "seahorse", sxh, w.floor[sxh] - 12, { hx: sxh, hy: w.floor[sxh] - 12, rx: 6, ry: 3, sc: i ? 0.6 : 1, col: i ? [236, 140, 70] : [236, 200, 70], z: 0.78, tx: sxh, ty: w.floor[sxh] - 12 });
        }
        // Peces sueltos repartidos: loro, mariposas, ángel.
        var strips = W > 360 ? [0.06, 0.19, 0.31, 0.44, 0.56, 0.69, 0.81, 0.94] : [0.12, 0.37, 0.63, 0.88];
        var singles = [
            { L: 15, h: 3.6, cols: [[50, 150, 140], [80, 196, 170], [240, 160, 180], [236, 110, 150], [16, 16, 24], [250, 200, 220], [230, 240, 230]], st: { dorsal: 1, bands: [0.25] }, sp: 5 },
            { L: 7, h: 3, cols: [[244, 214, 60], [250, 236, 210], [250, 240, 230], [244, 200, 50], [12, 12, 12], [24, 24, 30]], st: { tall: true, bands: [0.14], dorsal: 1 }, sp: 6 },
            { L: 10, h: 4.6, cols: [[40, 70, 180], [60, 100, 210], [240, 200, 60], [250, 210, 60], [12, 12, 20], [120, 200, 250]], st: { tall: true, dorsal: 2, anal: 2, bars: 3 }, sp: 5 },
            { L: 7, h: 3, cols: [[244, 214, 60], [250, 236, 210], [250, 240, 230], [244, 200, 50], [12, 12, 12], [24, 24, 30]], st: { tall: true, bands: [0.14], dorsal: 1 }, sp: 6 }
        ];
        for (i = 0; i < strips.length; i++) {
            var sp = singles[i % singles.length], fx2 = W * strips[i];
            ocAgent(w, "fish", fx2, midY + 10 + i * 6, { hx: fx2, hy: midY + 14, rx: Math.max(16, W * 0.1), ry: 16, sp: sp.sp, L: sp.L, h: sp.h, cols: sp.cols, st: sp.st, z: 0.5 + i * 0.03, prey: true });
        }
        // Medusas lunares que van a la deriva cerca de la superficie (de noche brillan).
        for (i = 0; i < Math.max(2, Math.round(3 * W / 480)); i++) {
            var jr = [5, 3, 4][i % 3];
            ocAgent(w, "jelly", W * (0.12 + 0.76 * R()), yW + 14 + R() * (htop - yW) * 0.4, { r: jr, tent: 2.4, per: 1.6 + R(), kick: 4 + jr * 0.4, pt: R() * 2, pulse: 0,
                y0: yW + 8, y1: htop - 10, cols: [[214, 226, 248], [250, 250, 255], [236, 160, 206], [196, 214, 240]], z: 0.4 + i * 0.05, fog: 0.04 });
        }
        // Almejas gigantes al pie de los cabezos.
        var clamX = [hero.x + Math.round(hero.rx * 0.15), W * 0.08, W * 0.9];
        for (i = 0; i < clamX.length; i++) {
            var clx = Math.round(clamX[i]);
            w.ocClams.push({ clam: true, x: clx, y: w.floor[clamp(clx, 0, W - 1)] + 1, s: i === 0 ? 6 : 4, col: pick(R, [[60, 120, 230], [70, 200, 180], [150, 80, 210]]), open: 1, to: 1, tm: R() * 5, z: 0.79, fog: 0 });
        }
        // Bote de buceo anclado, buzos y esnorquelista.
        var boat = ocAgent(w, "boat", w.boatX, yW, { ax: w.boatX, dir: 1, L: 46, hull: [236, 236, 230], stripe: [40, 96, 180], roof: [70, 120, 170], cab0: -12, cabW: 15, cabH: 6, mastH: 8,
            flag: true, tanks: true, divers: true, dv: 30 + R() * 40, deck0: 3, deck1: 18, z: 0.95, anchor: [w.anchorX, w.anchorY], nightPpl: 1 });
        boat.ppl = [ocPerson(w, R, 6, false), ocPerson(w, R, 14, false)];
        boat.ppl[1].top = [236, 120, 40];
        w.timers.diver = 20 + R() * 30;
        w.timers.snork = 5;
        w.timers.shark = 40 + R() * 60;
        var d0 = ocDiver(w, R, W * 0.65, yW + (H - yW) * 0.4, -1);
        var d1 = ocDiver(w, R, W * 0.65 + 18, yW + (H - yW) * 0.4 + 6, -1);
        d1.buddy = d0;
        return w;
    }

    function ocDiver(w, R, x, y, dir) {
        return ocAgent(w, "diver", x, y, { dir: dir, sp: 4 + R() * 2, z: 0.62, bt: R() * 3, tm: 6, stop: 0, ty: y, hy: y, ry: (w.H - w.yW) * 0.12,
            y0: w.yW + 10, y1: w.H - 30, lamp: true, col: OC_WETSUIT[ri(R, 0, OC_WETSUIT.length - 1)], fin: OC_WETSUIT[ri(R, 0, OC_WETSUIT.length - 1)] });
    }

    function drawArrecife(ctx, w, P, t) {
        var W = w.W, H = w.H, i, x;
        ctx.clearRect(0, 0, W, H);
        ocDrawSeaBand(ctx, w, P);
        ocDrawWater(ctx, w, P, w.yW);
        // Arrecife lejano: dos franjas que se pierden en el azul.
        for (var d = 0; d < 2; d++) {
            var f = d ? 0.42 : 0.62, prof = w.far[d], c = ocT(w, P, [128, 110, 140], f), cl = ocT(w, P, [170, 150, 170], f);
            for (x = 0; x < W; x++) { rect(ctx, x, prof[x], 1, H - prof[x], c); rect(ctx, x, prof[x], 1, 1, cl); }
            for (i = 0; i < w.farBumps.length; i++) {
                var b = w.farBumps[i];
                if (b.d !== d) continue;
                ell(ctx, b.x, prof[clamp(b.x, 0, W - 1)] + 1, b.r, Math.max(1, Math.round(b.r * 0.7)), c);
                rect(ctx, b.x - 1, prof[clamp(b.x, 0, W - 1)] + 1 - Math.round(b.r * 0.7), 2, 1, cl);
            }
        }
        ocDrawSand(ctx, w, P, w.floor, OC_SAND, 0);
        for (i = 0; i < w.heads.length; i++) ocDrawHead(ctx, w, P, w.heads[i], w.heads[i].z < 0.4 ? 0.14 : 0);
        // Ancla en la arena.
        var ac = ocT(w, P, [70, 72, 80], 0), axx = w.anchorX, ay = w.anchorY;
        rect(ctx, axx, ay - 7, 1, 7, ac); rect(ctx, axx - 2, ay - 6, 5, 1, ac);
        rect(ctx, axx - 3, ay - 1, 7, 1, ac); rect(ctx, axx - 3, ay - 2, 1, 1, ac); rect(ctx, axx + 3, ay - 2, 1, 1, ac);
        rect(ctx, axx - 1, ay - 9, 3, 2, ac);
    }

    // Primer plano: corales grandes en las esquinas de abajo que enmarcan.
    function drawArrecifeFront(ctx, w, P) {
        var W = w.W, H = w.H, S = w.ocS;
        ocBrain(ctx, w, P, Math.round(W * 0.03), H + 2, Math.round(20 * S), [214, 150, 90], 0);
        ocBoulder(ctx, w, P, Math.round(W * 0.03) + Math.round(24 * S), H + 1, Math.round(8 * S), 0, 0);
        if (!w.frontStag) { var R = rng(99); w.frontStag = ocBranches(R, 26 * S); w.frontStag2 = ocBranches(R, 18 * S); }
        ocStag(ctx, w, P, Math.round(W * 0.96), H + 1, w.frontStag, 2, 0);
        ocStag(ctx, w, P, Math.round(W * 0.96) - Math.round(14 * S), H + 1, w.frontStag2, 7, 0);
        ocTubes(ctx, w, P, Math.round(W * 0.96) + 6, H + 1, Math.round(14 * S), 3, 0, 5);
    }

    function drawArrecifeAmbient(ctx, w, P, t) {
        ocDrawSurface(ctx, w, P, t);
        ocDrawRays(ctx, w, P, t, w.yW + 2, w.H, 1);
        ocCaustics(ctx, w, P, t, w.floor, 8, 1);
        ocDrawGrass(ctx, w, P, t, w.grass);
        ocDrawFans(ctx, w, P, t, w.fans);
        ocDrawSoft(ctx, w, P, t, w.softs);
        ocDrawAnem(ctx, w, P, t, w.anems);
        ocDrawStars(ctx, w, P, t, w.ocStars);
    }

    function stepArrecife(w, dt, hour, P) {
        var R = Math.random, T = w.timers, i, n = 0, day = P.night < 0.4;
        ocStepCommon(w, dt, hour, P);
        // Buzos: de día salen del bote; de noche pasan con lámpara.
        T.diver -= dt;
        for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "diver") n++;
        if (T.diver <= 0) {
            T.diver = 50 + R() * 70;
            if (n < 2) {
                var d = R() < 0.5 ? 1 : -1, y = w.yW + (w.H - w.yW) * (0.3 + R() * 0.25);
                var a = ocDiver(w, R, d > 0 ? -20 : w.W + 20, y, d);
                if (R() < 0.6) { var b = ocDiver(w, R, a.x - d * 18, y + 6, d); b.buddy = a; }
            }
        }
        // Esnorquelista solo de día y sin lluvia fuerte.
        T.snork -= dt;
        if (T.snork <= 0) {
            T.snork = 40 + R() * 60;
            var has = false;
            for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "snork") has = true;
            if (!has && day && hour > 8 && hour < 17.5 && w.rain < 0.4) {
                var sd = R() < 0.5 ? 1 : -1;
                ocAgent(w, "snork", sd > 0 ? -15 : w.W + 15, w.yW + 3, { dir: sd, sp: 3 + R() * 2, z: 0.9, col: OC_WETSUIT[ri(R, 0, 4)], fin: OC_WETSUIT[ri(R, 0, 4)] });
            }
        }
        // Tiburón de puntas negras que a veces cruza.
        T.shark -= dt;
        if (T.shark <= 0) {
            T.shark = 60 + R() * 90;
            var sh = false;
            for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "shark") sh = true;
            if (!sh) {
                var dd = R() < 0.5 ? 1 : -1, big = R() < 0.7, L = Math.round((big ? 34 : 22) * Math.min(w.ocS, 1.3));
                ocAgent(w, "shark", dd > 0 ? -L : w.W + L, w.yW + (w.H - w.yW) * (0.3 + R() * 0.3), { dir: dd, sp: big ? 11 : 13, L: L, h: L * 0.11,
                    prof: ocSharkProf(L * 0.11), tips: true, pred: true, scare: 55, ty: w.yW + (w.H - w.yW) * 0.4, y0: w.yW + 14, y1: w.H * 0.75, z: 0.58,
                    cols: [[106, 118, 130], [150, 160, 170], [226, 230, 232], [20, 20, 26]] });
            }
        }
        ocStepAll(w, dt, P);
    }

    SCENES.arrecife = {
        create: createArrecife,
        draw: drawArrecife,
        front: drawArrecifeFront,
        ambient: drawArrecifeAmbient,
        step: stepArrecife,
        life: ocLife,
        poke: ocPoke
    };

    // ---------- escena: mar abierto con ballena ----------

    // Roca del fondo con esponjas y abanicos oscuros (lo que se alcanza a ver del fondo).
    function ocDrawFloorRock(ctx, w, P, floor, rock, f) {
        var W = w.W, H = w.H, c = ocT(w, P, rock, f), cl = ocT(w, P, mix(rock, [255, 255, 255], 0.2), f), cs = ocT(w, P, mul(rock, 0.7), f);
        for (var x = 0; x < W; x++) {
            rect(ctx, x, floor[x], 1, H - floor[x], c);
            rect(ctx, x, floor[x], 1, 1, cl);
            if (x > 0 && floor[x] < floor[x - 1] - 1) rect(ctx, x, floor[x], 1, floor[x - 1] - floor[x], cl);
            for (var y = floor[x] + 3; y < H; y += 3) if (hash2(x >> 1, y >> 1) < 0.18) rect(ctx, x, y, 1, 2, cs);
        }
    }

    function createMarAbierto(W, H, seed, opts) {
        var R = rng(seed || 11), i, x;
        var w = { W: W, H: H, opts: opts || {}, scene: "mar_abierto" };
        ocInit(w, Math.max(52, Math.round(H * 0.19)), true);
        w.ocDeep = 0.3; w.ocAbs = 0.3;
        var S = w.ocS, yW = w.yW, k = Math.min(2.2, W * H / (480 * 270));
        w.hero = Math.round(W * 0.5);
        w.far = ocProfile(R, W, H * 0.84, H * 0.07, 0.011, 0.037);
        w.floor = ocProfile(R, W, H * 0.95, H * 0.03, 0.02, 0.07);
        // El fondo sube en las orillas, donde crece el bosque de kelp.
        for (x = 0; x < W; x++) {
            var e = Math.min(x, W - 1 - x) / (W * 0.18);
            if (e < 1) w.floor[x] -= Math.round((1 - e) * (1 - e) * H * 0.07);
        }
        w.ocWalk = w.floor;
        // Kelp: tallos cercanos en las orillas y otros lejanos, pálidos, por todo el ancho.
        w.kelpFar = []; w.kelp = [];
        for (x = ri(R, 2, 14); x < W; x += Math.round(ri(R, 22, 44) * S))
            w.kelpFar.push({ x: x, y: w.far[x] + 2, h: Math.round((w.far[x] - yW) * (0.35 + R() * 0.4)), wd: 1, ph: R() * 6.28, lean: (R() - 0.5) * 0.06, off: ri(R, 0, 4), fog: 0.55 });
        var nk = Math.max(3, Math.round(W / 130));
        for (i = 0; i < nk * 2; i++) {
            var left = i < nk, kx = Math.round(left ? R() * W * 0.15 : W - 1 - R() * W * 0.15);
            var top = yW + ri(R, 4, 14);
            w.kelp.push({ x: kx, y: w.floor[kx] + 1, h: w.floor[kx] - top, wd: R() < 0.5 ? 2 : 1, ph: R() * 6.28, lean: (left ? 1 : -1) * R() * 0.04, off: ri(R, 0, 4),
                canopy: R() < 0.6 ? ri(R, 3, 7) : 0, fog: R() < 0.4 ? 0.18 : 0 });
        }
        w.kelp.sort(function (a, b) { return b.fog - a.fog; });
        // Abanicos y esponjas sobre la roca.
        w.fans = []; w.softs = [];
        for (x = ri(R, 10, 40); x < W; x += ri(R, 40, 80)) {
            var fan = ocMakeFan(R, x, w.floor[x] + 1, ri(R, 9, 16) * S, 0.9 + R() * 0.3);
            fan.col = pick(R, [[200, 80, 120], [220, 140, 70], [160, 100, 190]]);
            fan.fog = 0.2;
            w.fans.push(fan);
            if (R() < 0.6) { var sc = ocMakeSoft(R, x + ri(R, 8, 16), w.floor[clamp(x + 12, 0, W - 1)] + 1, ri(R, 5, 9), pick(R, [[230, 160, 110], [200, 150, 230]])); sc.fog = 0.2; w.softs.push(sc); }
        }
        ocInitRays(w, R, Math.round(W / 55) + 4);
        ocPlankInit(w, R, yW + 3, H - 2);
        ocFinish(w, R);

        // ---- vida ----
        var L = Math.round(Math.min(W * 0.62, H * 0.5)), cy = yW + (H - yW) * 0.47, wrx = Math.max(6, W * 0.15);
        var mom = ocAgent(w, "whale", w.hero - wrx * 0.9, cy, { L: L, h: L * 0.115, prof: ocWhaleProf(L), fx: 1, mode: "cruise", bt: 25 + R() * 35, cy: cy,
            hx: w.hero, rx: wrx, sp: 3.2, ang: 0, z: 0.5,
            cols: [[46, 56, 74], [72, 84, 102], [184, 190, 196], [96, 110, 128], [206, 212, 216], [20, 22, 30], [150, 156, 160]] });
        var cl = Math.round(L * 0.42);
        ocAgent(w, "whale", mom.x + L * 0.2, cy - mom.h * 1.6, { L: cl, h: cl * 0.115, prof: ocWhaleProf(cl), fx: 1, mom: mom, ox: 0.2, oy: -1.6, tox: 0.2, toy: -1.6, tm: 6,
            ang: 0, z: 0.53, cols: [[72, 82, 100], [98, 110, 128], [204, 210, 214], [124, 136, 154], [216, 222, 226], [20, 22, 30], [174, 180, 184]] });
        // Bola de sardinas y delfines que la cazan.
        var ball = ocSchool(w, R, { x: W * 0.22, y: yW + (H - yW) * 0.3, rx: W * 0.14, ry: 10, sx: 1, sy: 1, n: Math.max(30, Math.round(48 * k)), len: 4, sp: 4,
            ball: Math.round(16 * Math.min(S, 1.3)), shine: true, cols: [[90, 116, 146], [214, 224, 234], [20, 24, 36]], y0: yW + 16, y1: H * 0.7, z: 0.45, night: 0.6 });
        var pod = { mode: "cruise", tm: 6 + R() * 8, tx: W * 0.7, ty: yW + 20, rt: 0, ball: ball };
        var offs = [[0, 0, 20], [-14, 6, 19], [-8, -6, 12]];
        for (i = 0; i < 3; i++) {
            var dl = Math.round(offs[i][2] * Math.min(S, 1.2));
            ocAgent(w, "dolphin", W * 0.8 + offs[i][0], yW + 24 + offs[i][1], { pod: pod, lead: i === 0, ox: offs[i][0], oy: offs[i][1], L: dl, prof: ocDolphinProf(dl),
                sp: 16 + R() * 4, ang: 0, cool: R() * 3, z: 0.6 + i * 0.01, pred: true, scare: 30, dir: -1 });
        }
        // Mantarrayas (adulta y joven).
        ocAgent(w, "ray", W * 0.75, yW + (H - yW) * 0.62, { hx: W * 0.7, hy: yW + (H - yW) * 0.62, rx: W * 0.3, ry: 14, sp: 5, L: Math.round(20 * Math.min(S, 1.3)), span: Math.round(36 * Math.min(S, 1.3)),
            flap: 0.8, manta: true, seed: 5, cols: [[34, 38, 52], [20, 22, 30], [216, 222, 230], [58, 64, 80]], z: 0.42, fog: 0.08, turn: 0.4 });
        ocAgent(w, "ray", W * 0.3, yW + (H - yW) * 0.7, { hx: W * 0.3, hy: yW + (H - yW) * 0.68, rx: W * 0.25, ry: 12, sp: 6, L: 12, span: 21,
            flap: 1, manta: true, seed: 6, cols: [[40, 44, 58], [24, 26, 34], [216, 222, 230], [64, 70, 86]], z: 0.38, fog: 0.16, turn: 0.5 });
        // Medusas de varios tamaños a la deriva.
        var nj = clamp(Math.round(7 * W / 480), 4, 10);
        for (i = 0; i < nj; i++) {
            var jr = [7, 4, 3, 6, 5, 3, 8, 4][i % 8], nettle = i % 3 === 1;
            ocAgent(w, "jelly", W * (i + 0.5) / nj + (R() - 0.5) * 20, yW + 16 + R() * (H - yW) * 0.6, { r: jr, tent: nettle ? 3.2 : 2.2, per: 1.5 + R(), kick: 3.5 + jr * 0.4,
                pt: R() * 2, pulse: 0, y0: yW + 10, y1: H * 0.85, z: 0.3 + (jr / 8) * 0.3, fog: jr < 5 ? 0.12 : 0.03,
                cols: nettle ? [[236, 150, 90], [252, 200, 150], [240, 110, 80], [236, 170, 120]] : [[214, 226, 248], [250, 250, 255], [236, 160, 206], [196, 214, 240]],
                glow: nettle ? [255, 170, 120] : OC_BIO });
        }
        // Tortuga, jureles y peces linterna (solo de noche suben hasta aquí).
        ocAgent(w, "turtle", W * 0.65, yW + (H - yW) * 0.3, { hx: W * 0.6, hy: yW + (H - yW) * 0.35, rx: W * 0.35, ry: 20, sp: 5, sc: 1, z: 0.55, breath: 30 + R() * 30, turn: 0.6 });
        ocSchool(w, R, { x: W * 0.78, y: yW + (H - yW) * 0.55, rx: W * 0.18, ry: 14, sx: 18, sy: 7, n: Math.max(6, Math.round(9 * k)), len: 9, sp: 9,
            cols: [[120, 140, 160], [200, 210, 220], [20, 20, 30]], big: [[70, 96, 124], [160, 180, 196], [214, 222, 230], [120, 140, 160]], bh: 0.2, bst: { fork: true, dorsal: 1 },
            y0: yW + 20, y1: H * 0.8, z: 0.4, fog: 0.1, kids: 0.3 });
        w.lantern = ocSchool(w, R, { x: W * 0.4, y: yW + (H - yW) * 0.55, rx: W * 0.35, ry: 20, sx: 30, sy: 14, n: Math.max(14, Math.round(22 * k)), len: 4, sp: 6, glow: true,
            cols: [[40, 50, 70], [70, 80, 100], [180, 200, 220]], y0: yW + 20, y1: H * 0.85, z: 0.35, night: 1 });
        w.lantern.only = "night";
        // Lancha de avistamiento que sigue a la ballena de lejos.
        var boat = ocAgent(w, "boat", w.hero - L * 0.9, yW, { follow: mom, dir: 1, L: 56, hull: [240, 240, 236], stripe: [36, 150, 160], roof: [50, 130, 150], cab0: -17, cabW: 22, cabH: 7, mastH: 6,
            flag: false, canopy: [6, 16], deck0: 6, deck1: 24, z: 0.95, nightPpl: 1, vx: 0 });
        boat.ppl = [ocPerson(w, R, 8, false), ocPerson(w, R, 13, true), ocPerson(w, R, 17, false), ocPerson(w, R, 22, false)];
        w.timers.shark = 70 + R() * 80;
        return w;
    }

    function drawMarAbierto(ctx, w, P, t) {
        var W = w.W, H = w.H, x;
        ctx.clearRect(0, 0, W, H);
        ocDrawSeaBand(ctx, w, P);
        ocDrawWater(ctx, w, P, w.yW);
        // Fondo lejano que se pierde en el azul y roca cercana.
        var c = ocT(w, P, [90, 96, 120], 0.62), cl = ocT(w, P, [130, 136, 156], 0.6);
        for (x = 0; x < W; x++) { rect(ctx, x, w.far[x], 1, H - w.far[x], c); rect(ctx, x, w.far[x], 1, 1, cl); }
        ocDrawFloorRock(ctx, w, P, w.floor, [118, 104, 100], 0.25);
    }

    function drawMarAbiertoFront(ctx, w, P) {
        var W = w.W, H = w.H, S = w.ocS, c = ocT(w, P, [96, 84, 82], 0), cl = ocT(w, P, [140, 124, 116], 0);
        // Rocas oscuras en las esquinas de abajo.
        ell(ctx, Math.round(W * 0.02), H + 3, Math.round(22 * S), Math.round(12 * S), c);
        ell(ctx, Math.round(W * 0.02) - 2, H + 1, Math.round(18 * S), Math.round(9 * S), cl);
        ell(ctx, Math.round(W * 0.02) + 1, H + 3, Math.round(17 * S), Math.round(8 * S), c);
        ell(ctx, Math.round(W * 0.985), H + 4, Math.round(26 * S), Math.round(14 * S), c);
        ell(ctx, Math.round(W * 0.985) - 3, H + 2, Math.round(21 * S), Math.round(10 * S), cl);
        ell(ctx, Math.round(W * 0.985), H + 4, Math.round(20 * S), Math.round(9 * S), c);
        ocBrain(ctx, w, P, Math.round(W * 0.985) - Math.round(14 * S), H - Math.round(6 * S), Math.round(6 * S), [220, 150, 100], 0);
    }

    function drawMarAbiertoAmbient(ctx, w, P, t) {
        ocDrawSurface(ctx, w, P, t);
        ocDrawKelp(ctx, w, P, t, w.kelpFar);
        ocDrawRays(ctx, w, P, t, w.yW + 2, w.H, 1.35);
        ocCaustics(ctx, w, P, t, w.floor, 5, 0.45);
        ocDrawFans(ctx, w, P, t, w.fans);
        ocDrawSoft(ctx, w, P, t, w.softs);
        ocDrawKelp(ctx, w, P, t, w.kelp);
    }

    function stepMarAbierto(w, dt, hour, P) {
        var R = Math.random, T = w.timers, i;
        ocStepCommon(w, dt, hour, P);
        // Los peces linterna suben de noche desde lo hondo y bajan al amanecer.
        var ln = w.lantern;
        ln.hy = w.ocN > 0.45 ? w.yW + (w.H - w.yW) * 0.5 : w.H + 40;
        if (w.ocN <= 0.45) { ln.tx = ln.x; ln.ty = w.H + 40; ln.tm = 5; ln.y += (w.H + 40 - ln.y) * Math.min(1, dt * 0.2); }
        // A veces cruza un tiburón azul.
        T.shark -= dt;
        if (T.shark <= 0) {
            T.shark = 90 + R() * 120;
            var sh = false;
            for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "shark") sh = true;
            if (!sh) {
                var dd = R() < 0.5 ? 1 : -1, L = Math.round(36 * Math.min(w.ocS, 1.3));
                ocAgent(w, "shark", dd > 0 ? -L : w.W + L, w.yW + (w.H - w.yW) * (0.55 + R() * 0.2), { dir: dd, sp: 12, L: L, h: L * 0.1, prof: ocSharkProf(L * 0.1),
                    tips: false, pred: true, scare: 60, ty: w.yW + (w.H - w.yW) * 0.6, y0: w.yW + 30, y1: w.H * 0.85, z: 0.36, fog: 0.1,
                    cols: [[56, 96, 150], [100, 140, 190], [220, 226, 232], [40, 60, 90]] });
            }
        }
        ocStepAll(w, dt, P);
    }

    SCENES.mar_abierto = {
        create: createMarAbierto,
        draw: drawMarAbierto,
        front: drawMarAbiertoFront,
        ambient: drawMarAbiertoAmbient,
        step: stepMarAbierto,
        life: ocLife,
        poke: ocPoke
    };

    // ---------- escena: barco hundido ----------

    // Galeón recostado en el fondo: cubierta con arrufo, castillo de popa, castillo de proa y el casco
    // redondeado que se hunde en la arena. u va de -1 (popa) a 1 (proa).
    function ocWU(wr, x) { return (x - wr.x) / (wr.L / 2) * wr.dir; }
    function ocWDeck(wr, x) { var u = ocWU(wr, x); return wr.dy + (x - wr.x) * wr.tilt - u * u * wr.H * 0.12; }
    function ocWTop(wr, x) {
        var u = ocWU(wr, x);
        return Math.round(ocWDeck(wr, x) - (u < -0.62 ? wr.H * 0.34 : 0) - (u > 0.72 ? wr.H * 0.13 : 0));
    }
    function ocWBot(wr, x) {
        var u = ocWU(wr, x), s = u > 0 ? Math.sqrt(Math.max(0, 1 - u * u * u)) : (u > -0.85 ? 1 : 1 - (-u - 0.85) / 0.15 * 0.3);
        return Math.round(ocWDeck(wr, x) + wr.H * s);
    }

    function createNaufragio(W, H, seed, opts) {
        var R = rng(seed || 13), i, x;
        var w = { W: W, H: H, opts: opts || {}, scene: "naufragio" };
        ocInit(w, 0, false);
        w.ocDeep = 0.72; w.ocAbs = 0.45; w.ocHaze = 0.06;
        var S = w.ocS, k = Math.min(2.2, W * H / (480 * 270)), Sc = Math.min(S, 1.3);
        w.hero = Math.round(W * 0.5);
        w.ceil = Math.max(8, Math.round(H * 0.05));
        w.floor = ocProfile(R, W, H * 0.84, H * 0.025, 0.02, 0.07);
        w.far = ocProfile(R, W, H * 0.6, H * 0.1, 0.01, 0.032);
        for (x = 0; x < W; x++) {
            var e = Math.min(x, W - 1 - x) / (W * 0.22);
            if (e < 1) w.far[x] -= Math.round((1 - e) * (1 - e) * H * 0.3);
        }
        // El barco, en el centro (motivo principal).
        var WL = Math.round(Math.max(Math.min(W * 0.66, H * 1.1), Math.min(W * 0.95, H * 0.5))), HH = Math.round(WL * 0.2);
        var wr = { x: w.hero, L: WL, H: HH, dir: R() < 0.5 ? 1 : -1, tilt: (R() < 0.5 ? 1 : -1) * 0.04 };
        wr.dy = Math.round(H * 0.84 - HH * 0.82);
        w.wreck = wr;
        // Arena amontonada contra el casco.
        for (x = 0; x < W; x++) {
            var m = 1 - Math.abs(x - wr.x) / (WL * 0.62);
            if (m > 0) w.floor[x] -= Math.round(Math.pow(m, 1.5) * HH * 0.22);
        }
        // Portas de cañón, hueco roto y mástiles.
        wr.ports = [];
        for (var u = -0.5; u < 0.62; u += 14 / (WL / 2)) wr.ports.push(Math.round(wr.x + u * wr.dir * WL / 2));
        wr.hole = [Math.round(wr.x + wr.dir * WL * -0.12), Math.round(wr.x + wr.dir * WL * 0.04)];
        if (wr.hole[0] > wr.hole[1]) wr.hole = [wr.hole[1], wr.hole[0]];
        wr.main = Math.round(wr.x - wr.dir * WL * 0.06);
        wr.fore = Math.round(wr.x + wr.dir * WL * 0.32);
        wr.foreA = 0.95;                                  // el trinquete caído, inclinado hacia la proa
        wr.foreL = Math.round(HH * 1.7);
        var fdy = ocWDeck(wr, wr.fore);
        wr.foreTip = [wr.fore + wr.dir * Math.cos(wr.foreA) * wr.foreL, fdy - Math.sin(wr.foreA) * wr.foreL];
        wr.yard = [wr.fore + wr.dir * Math.cos(wr.foreA) * wr.foreL * 0.72, fdy - Math.sin(wr.foreA) * wr.foreL * 0.72];
        wr.mainTop = Math.round(ocWDeck(wr, wr.main) - Math.min(Math.max(HH * 1.8, H * 0.3), H * 0.55));
        // Esponjas y corales que crecen sobre el casco.
        wr.seed = ri(R, 0, 9999);
        wr.growth = [];
        for (i = 0; i < Math.round(WL / 7); i++) {
            var gx = Math.round(wr.x + (R() - 0.5) * WL * 0.9), gu = R();
            wr.growth.push({ x: gx, oy: Math.round(HH * (0.08 + gu * 0.75)), r: ri(R, 1, 3), col: pick(R, [[214, 120, 80], [170, 110, 190], [226, 190, 90], [110, 150, 100], [220, 150, 170]]) });
        }
        // Cofre del tesoro en la arena, frente al casco.
        var cx = Math.round(wr.x + wr.dir * WL * 0.14), cw = Math.round(22 * Sc), ch = Math.round(12 * Sc);
        w.chest = { x: cx, y: w.floor[clamp(cx, 0, W - 1)] + 2, w: cw, h: ch, lid: 0, snap: 0 };
        w.coins = [];
        for (i = 0; i < Math.round(10 * Sc); i++) {
            var qx = cx + ri(R, -cw, cw + 6) * (R() < 0.5 ? 1 : -1);
            w.coins.push([qx, w.floor[clamp(qx, 0, W - 1)] + ri(R, 1, 4)]);
        }
        w.props = [];
        var px = clamp(Math.round(wr.x - wr.dir * WL * 0.62), 8, W - 8);
        w.props.push({ k: "anchor", x: px, y: w.floor[px] + 2 });
        px = clamp(Math.round(wr.x + wr.dir * WL * 0.58), 6, W - 6);
        w.props.push({ k: "cannon", x: px, y: w.floor[px] + 2, d: wr.dir });
        for (i = 0; i < 3; i++) { px = clamp(Math.round(wr.x + (R() - 0.5) * WL * 1.4), 4, W - 4); w.props.push({ k: R() < 0.6 ? "amphora" : "barrel", x: px, y: w.floor[px] + 2, tilt: R() < 0.5 }); }
        // Plantas: algas en la arena, abanicos y corales blandos en la cubierta, anémonas en la borda.
        w.kelp = [];
        for (x = ri(R, 4, 20); x < W; x += ri(R, 26, 60)) {
            if (Math.abs(x - wr.x) < WL * 0.55) continue;
            w.kelp.push({ x: x, y: w.floor[x] + 1, h: Math.round(H * (0.18 + R() * 0.25)), wd: 1, ph: R() * 6.28, lean: (R() - 0.5) * 0.08, off: ri(R, 0, 4), fog: R() < 0.4 ? 0.15 : 0, canopy: 0 });
        }
        w.grass = [];
        for (x = 0; x < W; x += ri(R, 3, 9)) {
            if (hash2(x >> 4, 3) < 0.45) continue;
            w.grass.push({ x: x, y: w.floor[x] + 1, h: ri(R, 3, 8), c: ri(R, 0, 2), ph: R() * 6.28, lean: (R() - 0.5) * 0.15 });
        }
        w.fans = []; w.softs = []; w.anems = [];
        for (i = 0; i < Math.max(2, Math.round(WL / 50)); i++) {
            var dx2 = Math.round(wr.x + (R() - 0.5) * WL * 0.8);
            if (Math.abs(dx2 - wr.main) < 5) dx2 += 8;
            var dtop = ocWTop(wr, dx2);
            if (R() < 0.5) { var fan = ocMakeFan(R, dx2, dtop, ri(R, 8, 15) * Sc, 0.9); fan.col = pick(R, [[210, 80, 120], [230, 150, 70], [170, 100, 210]]); w.fans.push(fan); }
            else w.softs.push(ocMakeSoft(R, dx2, dtop, ri(R, 5, 9), pick(R, [[240, 150, 190], [250, 200, 120], [200, 160, 240]])));
            if (R() < 0.6) w.anems.push({ x: dx2 + 6, y: ocWTop(wr, dx2 + 6) + 1, r: ri(R, 3, 5), n: 8, col: pick(R, [[240, 160, 90], [150, 210, 170], [220, 120, 200]]), tip: [255, 240, 220] });
        }
        // Vela rota que cuelga del trinquete.
        w.sail = { x: wr.yard[0], y: wr.yard[1], w: Math.round(HH * 0.9), h: Math.round(HH * 0.8), seed: ri(R, 0, 999) };
        w.ocWalk = w.floor;
        ocInitRays(w, R, Math.round(W / 50) + 3);
        ocPlankInit(w, R, 2, H - 2);
        ocFinish(w, R);
        w.rainChance = 0.15;

        // ---- vida ----
        var midY = wr.dy - HH * 0.6;
        // Morena en una porta cerca del centro.
        var port = wr.ports[0];
        for (i = 0; i < wr.ports.length; i++) if (Math.abs(wr.ports[i] - wr.x) < Math.abs(port - wr.x) && (wr.ports[i] < wr.hole[0] - 3 || wr.ports[i] > wr.hole[1] + 3)) port = wr.ports[i];
        wr.eelPort = port;
        ocAgent(w, "eel", port, Math.round(ocWDeck(wr, port) + HH * 0.3) + 1, { dir: port > wr.x ? 1 : -1, len: Math.round(12 * Sc), e: 0.5, te: 0.8, tm: 3, z: 0.7 });
        // Rapes: uno grande junto a la popa y uno chico al otro lado.
        var ax = clamp(Math.round(wr.x - wr.dir * WL * 0.5), 10, W - 10), ax2 = clamp(Math.round(wr.x + wr.dir * WL * 0.45), 10, W - 10);
        ocAgent(w, "angler", ax, w.floor[ax] - 9, { hx: ax, hy: w.floor[ax] - 10, rx: 14, ry: 3, sp: 1.5, sc: 1, z: 0.78, pt: 8 + R() * 10 });
        ocAgent(w, "angler", ax2, w.floor[ax2] - 7, { hx: ax2, hy: w.floor[ax2] - 8, rx: 10, ry: 3, sp: 1.2, sc: 0.6, z: 0.76, pt: 20 + R() * 10 });
        // Jureles que giran alrededor del mástil mayor.
        ocSchool(w, R, { x: wr.main, y: wr.mainTop + 8, rx: 6, ry: 4, sx: 1, sy: 1, n: Math.max(8, Math.round(12 * k)), len: 8, sp: 3,
            ball: Math.round(22 * Sc), cols: [[120, 140, 160], [200, 210, 220], [20, 20, 30]], big: [[80, 100, 126], [160, 178, 196], [214, 222, 230], [120, 140, 160]],
            bh: 0.2, bst: { fork: true }, y0: 14, y1: wr.dy, z: 0.4, kids: 0.3 });
        // Peces linterna arriba (de noche brillan) y medusas abisales.
        ocSchool(w, R, { x: W * 0.3, y: H * 0.25, rx: W * 0.3, ry: 14, sx: 24, sy: 10, n: Math.max(12, Math.round(18 * k)), len: 4, sp: 6, glow: true,
            cols: [[50, 60, 80], [80, 90, 110], [190, 210, 230]], y0: w.ceil + 6, y1: H * 0.5, z: 0.3, fog: 0.05 });
        var nj = Math.max(3, Math.round(5 * W / 480));
        for (i = 0; i < nj; i++) {
            var jr = [6, 3, 4, 7, 3][i % 5], red = i % 2 === 0;
            ocAgent(w, "jelly", W * (i + 0.5) / nj + (R() - 0.5) * 16, w.ceil + 10 + R() * H * 0.4, { r: jr, tent: red ? 1.6 : 3, per: 1.8 + R(), kick: 3 + jr * 0.4,
                pt: R() * 2, pulse: 0, y0: w.ceil + 6, y1: wr.dy - 10, z: 0.25 + jr * 0.03, fog: 0.04,
                cols: red ? [[180, 40, 70], [236, 90, 110], [120, 20, 50], [200, 70, 100]] : [[200, 170, 240], [240, 220, 255], [170, 120, 220], [190, 170, 240]],
                glow: red ? [255, 90, 150] : [170, 140, 255] });
        }
        // Mero que entra y sale del hueco del casco.
        var hx = (wr.hole[0] + wr.hole[1]) / 2;
        ocAgent(w, "grouper", hx, wr.dy + HH * 0.45, { hx: hx, hy: wr.dy + HH * 0.42, rx: Math.max(14, WL * 0.18), ry: 6, sp: 3, L: Math.round(24 * Sc), h: 5 * Sc, z: 0.66, turn: 0.4,
            cols: [[70, 60, 50], [104, 90, 72], [150, 140, 116], [84, 72, 60], [16, 14, 12], [140, 128, 100], [200, 190, 160]], st: { spots: 11, dorsal: 2, anal: 1 } });
        // Barracuda solitaria.
        ocAgent(w, "fish", W * 0.2, H * 0.4, { hx: W * 0.5, hy: H * 0.38, rx: W * 0.45, ry: 16, sp: 6, L: Math.round(20 * Sc), h: 2, z: 0.45, turn: 0.5,
            cols: [[90, 110, 130], [176, 190, 204], [214, 222, 230], [110, 130, 150], [12, 12, 16], [60, 76, 96], [210, 210, 200]], st: { fork: true, dorsal: 1, bars: 6 } });
        // Cangrejos: uno grande en la cubierta y chicos en la arena.
        var deckWalk = function (xx) { return ocWTop(wr, clamp(xx, wr.x - WL * 0.45, wr.x + WL * 0.45)); };
        ocAgent(w, "crab", wr.x + WL * 0.2, deckWalk(wr.x + WL * 0.2), { hx: wr.x, rx: WL * 0.3, sc: 1, mv: 0, z: 0.45, walk: deckWalk,
            cols: [[200, 110, 70], [150, 80, 50], [236, 160, 110], [20, 16, 16]] });
        var cxs = [W * 0.1, cx + cw + 8, W * 0.9];
        for (i = 0; i < cxs.length; i++) ocAgent(w, "crab", cxs[i], w.floor[clamp(Math.round(cxs[i]), 0, W - 1)], { hx: cxs[i], rx: 24, sc: i === 1 ? 0.6 : 0.9, mv: 0, z: 0.85 });
        // Almejas junto al cofre.
        var cl1 = clamp(cx - cw - 10, 4, W - 4);
        w.ocClams.push({ clam: true, x: cl1, y: w.floor[cl1] + 2, s: 5, col: [90, 110, 220], open: 1, to: 1, tm: R() * 5, z: 0.83, fog: 0 });
        cl1 = clamp(Math.round(W * 0.78), 4, W - 4);
        w.ocClams.push({ clam: true, x: cl1, y: w.floor[cl1] + 2, s: 4, col: [160, 80, 200], open: 1, to: 1, tm: R() * 5, z: 0.83, fog: 0 });
        // Buzos que exploran el barco con su lámpara.
        var d0 = ocDiver(w, R, W * 0.2, midY, 1);
        d0.y0 = w.ceil + 10; d0.y1 = wr.dy + HH * 0.3;
        var d1 = ocDiver(w, R, W * 0.2 - 18, midY + 6, 1);
        d1.buddy = d0;
        w.timers.diver = 60 + R() * 60;
        w.timers.shark = 80 + R() * 80;
        w.ocPokeExtra = ocPokeChest;
        return w;
    }

    function ocPokeChest(w, x, y) {
        var c = w.chest, R = Math.random;
        if (Math.abs(x - c.x) > c.w / 2 + 3 || y < c.y - c.h - 8 || y > c.y + 2) return null;
        if (c.snap > 0) return "chest";
        c.snap = 1.2;
        for (var i = 0; i < 9; i++) {
            var f = ocFx(w, "coin", c.x + (R() - 0.5) * c.w * 0.6, c.y - c.h, (R() - 0.5) * 30, -(20 + R() * 25), 3 + R() * 2);
            if (f) f.floor = w.floor[clamp(Math.round(f.x), 0, w.W - 1)] + 2 + Math.round(R() * 2);
        }
        ocBubble(w, c.x, c.y - c.h, 8, 6, true);
        for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "diver" && !w.oc[i].buddy) { w.oc[i].wave = 1.5; }
        return "chest";
    }

    function ocDrawWreck(ctx, w, P) {
        var wr = w.wreck, L2 = Math.round(wr.L / 2), x, y, i;
        var pl = ocT(w, P, [118, 92, 64], 0), pd = ocT(w, P, [80, 62, 44], 0), plt = ocT(w, P, [156, 126, 88], 0), wale = ocT(w, P, [58, 44, 32], 0);
        var inside = ocT(w, P, [22, 18, 22], 0), rib = ocT(w, P, [92, 72, 52], 0);
        var enc = [ocT(w, P, [214, 120, 80], 0), ocT(w, P, [170, 110, 190], 0), ocT(w, P, [214, 214, 196], 0), ocT(w, P, [100, 140, 90], 0)];
        var glass = ocT(w, P, [40, 46, 60], 0);
        // Mástil caído (detrás del casco) y su verga.
        var fdy = ocWDeck(wr, wr.fore);
        ocLine(ctx, wr.fore, fdy, wr.foreTip[0], wr.foreTip[1], pd, 3);
        ocLine(ctx, wr.fore - 1, fdy, wr.foreTip[0] - 1, wr.foreTip[1], pl, 1);
        var ya = wr.foreA + Math.PI / 2, yl = wr.H * 0.55;
        ocLine(ctx, wr.yard[0] - wr.dir * Math.cos(ya) * yl, wr.yard[1] + Math.sin(ya) * yl * 0.5, wr.yard[0] + wr.dir * Math.cos(ya) * yl, wr.yard[1] - Math.sin(ya) * yl * 0.5, pd, 2);
        // Casco.
        for (x = wr.x - L2; x <= wr.x + L2; x++) {
            if (x < 0 || x >= w.W) continue;
            var top = ocWTop(wr, x), bot = ocWBot(wr, x), deck = Math.round(ocWDeck(wr, x)), u = ocWU(wr, x);
            if (bot <= top) continue;
            for (y = top; y <= bot; y++) {
                var col = pl, r = y - top;
                if (r === 0) col = plt;
                else if ((y - deck + 300) % 3 === 0) col = pd;
                if (Math.abs(y - (deck + Math.round(wr.H * 0.18))) < 1 || Math.abs(y - (deck + Math.round(wr.H * 0.5))) < 1) col = wale;
                if (hash2(x * 7 + wr.seed, y) < 0.025) col = enc[2];
                rect(ctx, x, y, 1, 1, col);
            }
            // Barandal de la borda.
            if ((x & 3) === 0) rect(ctx, x, top - 2, 1, 2, pd);
            rect(ctx, x, top - 3, 1, 1, pl);
            // Hueco roto con las cuadernas a la vista.
            if (x >= wr.hole[0] && x <= wr.hole[1]) {
                var e0 = Math.round(deck + wr.H * (0.16 + 0.12 * hash2(x, 5))), e1 = Math.round(deck + wr.H * (0.68 + 0.14 * hash2(x, 6)));
                if (x === wr.hole[0] || x === wr.hole[1]) { e0 += 3; e1 -= 3; }
                rect(ctx, x, e0, 1, e1 - e0, inside);
                if ((x - wr.hole[0]) % 5 === 2) rect(ctx, x, e0, 1, e1 - e0, rib);
                rect(ctx, x, e0, 1, 1, plt);
            }
            // Ventanas del castillo de popa.
            if (u < -0.66 && u > -0.92 && Math.round((u + 0.66) * 40) % 4 === 0) {
                rect(ctx, x, top + 3, 2, 4, glass);
                rect(ctx, x, top + 2, 2, 1, plt);
            }
        }
        for (i = 0; i < wr.growth.length; i++) {
            var g = wr.growth[i], gy = Math.round(ocWDeck(wr, g.x)) + g.oy;
            if (g.x >= wr.hole[0] - 1 && g.x <= wr.hole[1] + 1 && g.oy > wr.H * 0.15 && g.oy < wr.H * 0.8) continue;
            if (gy > ocWBot(wr, g.x) - 1) continue;
            ell(ctx, g.x, gy, g.r + 1, g.r, ocT(w, P, mul(g.col, 0.7), 0));
            ell(ctx, g.x - 1, gy - 1, g.r, Math.max(1, g.r - 1), ocT(w, P, g.col, 0));
            rect(ctx, g.x - 1, gy - g.r, 1, 1, ocT(w, P, mix(g.col, [255, 255, 255], 0.4), 0));
        }
        // Portas de cañón (la de la morena queda abierta y oscura).
        for (i = 0; i < wr.ports.length; i++) {
            var px = wr.ports[i], py = Math.round(ocWDeck(wr, px) + wr.H * 0.3);
            if (px >= wr.hole[0] - 2 && px <= wr.hole[1] + 2) continue;
            rect(ctx, px - 2, py - 2, 5, 5, plt);
            rect(ctx, px - 1, py - 1, 3, 3, inside);
            if (px !== wr.eelPort && i % 3 === 1) rect(ctx, px + wr.dir * 2, py, 3, 1, ocT(w, P, [60, 62, 66], 0));
        }
        // Palo mayor roto, con su cofa astillada.
        var mdy = Math.round(ocWDeck(wr, wr.main));
        rect(ctx, wr.main - 1, wr.mainTop, 3, mdy - wr.mainTop, pd);
        rect(ctx, wr.main - 1, wr.mainTop, 1, mdy - wr.mainTop, pl);
        rect(ctx, wr.main - 1, wr.mainTop - 2, 1, 2, pd); rect(ctx, wr.main + 1, wr.mainTop - 1, 1, 1, pd);
        rect(ctx, wr.main - 5, wr.mainTop + Math.round(wr.H * 0.5), 11, 2, pd);
        var cofa = wr.mainTop + Math.round(wr.H * 0.18);
        rect(ctx, wr.main - 4, cofa, 9, 3, pd); rect(ctx, wr.main - 4, cofa, 9, 1, pl);
        rect(ctx, wr.main - 7, Math.round(mdy - (mdy - wr.mainTop) * 0.55), 15, 2, pd);
        // Jarcias: cabos del palo a la borda.
        ctx.fillStyle = ocT(w, P, [140, 120, 90], 0.1);
        var tops = [wr.x - wr.dir * L2 * 0.6, wr.x + wr.dir * L2 * 0.3];
        for (i = 0; i < 2; i++) {
            var ex = tops[i], ey = ocWTop(wr, Math.round(ex)) - 2, sx = wr.main, sy = wr.mainTop + 3, n = Math.max(6, Math.abs(ex - sx) / 2);
            for (var j = 0; j <= n; j += 1) ctx.fillRect(Math.round(sx + (ex - sx) * j / n), Math.round(sy + (ey - sy) * j / n + Math.sin(j / n * Math.PI) * 4), 1, 1);
        }
        // Bauprés.
        var bx = wr.x + wr.dir * L2, by = ocWTop(wr, bx - wr.dir) + 1;
        ocLine(ctx, bx - wr.dir * 2, by, bx + wr.dir * wr.H * 0.6, by - wr.H * 0.4, pd, 2);
    }

    function ocDrawProps(ctx, w, P) {
        var i, iron = ocT(w, P, [66, 68, 74], 0), ironL = ocT(w, P, [104, 106, 112], 0), clay = ocT(w, P, [180, 110, 70], 0), clayS = ocT(w, P, [130, 76, 50], 0);
        var wood = ocT(w, P, [120, 90, 60], 0), woodS = ocT(w, P, [80, 60, 42], 0);
        for (i = 0; i < w.props.length; i++) {
            var p = w.props[i], x = p.x, y = p.y;
            if (p.k === "anchor") {
                ocLine(ctx, x - 9, y - 1, x + 6, y - 14, iron, 2);
                ocLine(ctx, x - 12, y - 4, x - 6, y + 1, iron, 2);
                rect(ctx, x - 12, y - 5, 2, 2, ironL);
                ocLine(ctx, x + 2, y - 13, x + 9, y - 8, iron, 1);
                disc(ctx, x + 7, y - 16, 2, iron);
                rect(ctx, x + 6, y - 17, 1, 1, ironL);
            } else if (p.k === "cannon") {
                rect(ctx, x - 8, y - 4, 15, 3, iron);
                rect(ctx, x - 8, y - 4, 15, 1, ironL);
                rect(ctx, p.d > 0 ? x + 7 : x - 9, y - 4, 2, 4, iron);
                rect(ctx, p.d > 0 ? x - 10 : x + 7, y - 5, 3, 5, iron);
            } else if (p.k === "amphora") {
                if (p.tilt) { ell(ctx, x, y - 2, 6, 2, clay); rect(ctx, x + 6, y - 3, 3, 1, clayS); rect(ctx, x - 5, y - 4, 8, 1, clayS); }
                else { ell(ctx, x, y - 5, 3, 4, clay); rect(ctx, x - 1, y - 11, 2, 3, clay); rect(ctx, x - 2, y - 9, 1, 2, clayS); rect(ctx, x + 1, y - 9, 1, 2, clayS); rect(ctx, x + 1, y - 7, 2, 4, clayS); }
            } else {
                rect(ctx, x - 4, y - 8, 8, 8, wood);
                rect(ctx, x - 4, y - 6, 8, 1, woodS); rect(ctx, x - 4, y - 2, 8, 1, woodS);
                rect(ctx, x + 2, y - 8, 2, 8, woodS);
            }
        }
        // Cofre: caja de madera con herrajes, desbordando monedas y joyas.
        var c = w.chest, x0 = c.x - Math.round(c.w / 2), top = c.y - c.h;
        var gold = ocT(w, P, [240, 196, 80], 0), goldL = ocT(w, P, [255, 236, 150], 0), goldS = ocT(w, P, [180, 130, 50], 0);
        ell(ctx, c.x, top, Math.round(c.w / 2) + 1, 4, goldS);
        ell(ctx, c.x - 1, top - 1, Math.round(c.w / 2), 3, gold);
        ctx.fillStyle = goldL;
        for (i = 1; i < c.w - 1; i += 2) ctx.fillRect(x0 + i, top - 3 + Math.round(Math.abs(i - c.w / 2) / c.w * 4) + (i % 4 ? 0 : 1), 1, 1);
        rect(ctx, x0 + c.w - 2, top + 2, 3, 1, gold); rect(ctx, x0 - 2, top + 3, 2, 1, gold);
        rect(ctx, x0 + 3, top - 2, 1, 1, ocT(w, P, [230, 50, 60], 0));
        rect(ctx, x0 + c.w - 4, top - 1, 1, 1, ocT(w, P, [60, 200, 120], 0));
        rect(ctx, c.x, top - 3, 1, 1, ocT(w, P, [80, 120, 240], 0));
        rect(ctx, x0, top + 1, c.w, c.h - 1, wood);
        rect(ctx, x0, top + 1, c.w, 1, woodS);
        rect(ctx, x0, top + 1, 2, c.h - 1, goldS); rect(ctx, x0 + c.w - 2, top + 1, 2, c.h - 1, goldS);
        rect(ctx, x0, top + Math.round(c.h * 0.6), c.w, 1, goldS);
        rect(ctx, c.x - 1, top + 2, 3, 3, gold);
        rect(ctx, c.x, top + 3, 1, 1, woodS);
        // Copa y monedas regadas.
        rect(ctx, x0 + c.w + 3, c.y - 5, 3, 2, gold); rect(ctx, x0 + c.w + 4, c.y - 3, 1, 2, gold); rect(ctx, x0 + c.w + 3, c.y - 1, 3, 1, gold);
        for (i = 0; i < w.coins.length; i++) rect(ctx, w.coins[i][0], w.coins[i][1], 2, 1, i % 3 ? gold : goldL);
    }

    function drawNaufragio(ctx, w, P, t) {
        var W = w.W, H = w.H, x;
        ctx.clearRect(0, 0, W, H);
        ocDrawWater(ctx, w, P, 0);
        var L = ocL(w, P);
        // Techo de agua: más claro arriba.
        for (var r = 0; r < w.ceil; r++) {
            ctx.globalAlpha = 0.5 * (1 - r / w.ceil) * (0.35 + 0.65 * L.day);
            rect(ctx, 0, r, W, 1, css(mix(L.top, [255, 255, 255], 0.25)));
        }
        ctx.globalAlpha = 1;
        // Paredes de roca lejanas.
        var c = ocT(w, P, [96, 92, 110], 0.6), cl = ocT(w, P, [130, 126, 140], 0.6);
        for (x = 0; x < W; x++) { rect(ctx, x, w.far[x], 1, H - w.far[x], c); rect(ctx, x, w.far[x], 1, 1, cl); }
        ocDrawWreck(ctx, w, P);
        ocDrawSand(ctx, w, P, w.floor, [196, 186, 156], 0);
        ocDrawProps(ctx, w, P);
    }

    function drawNaufragioFront(ctx, w, P) {
        var W = w.W, H = w.H, S = w.ocS, c = ocT(w, P, [84, 78, 84], 0), cl = ocT(w, P, [120, 112, 116], 0);
        ell(ctx, Math.round(W * 0.015), H + 3, Math.round(20 * S), Math.round(11 * S), c);
        ell(ctx, Math.round(W * 0.015) - 2, H + 1, Math.round(16 * S), Math.round(8 * S), cl);
        ell(ctx, Math.round(W * 0.015) + 1, H + 3, Math.round(15 * S), Math.round(7 * S), c);
        ell(ctx, Math.round(W * 0.985), H + 3, Math.round(24 * S), Math.round(12 * S), c);
        ell(ctx, Math.round(W * 0.985) - 3, H + 1, Math.round(19 * S), Math.round(9 * S), cl);
        ell(ctx, Math.round(W * 0.985), H + 3, Math.round(18 * S), Math.round(8 * S), c);
        ocTubes(ctx, w, P, Math.round(W * 0.985) - Math.round(12 * S), H - Math.round(6 * S), Math.round(10 * S), 1, 0, 3);
    }

    // Vela rota que ondea, brillos en el oro y algas.
    function drawNaufragioAmbient(ctx, w, P, t) {
        var L = ocL(w, P), i, k;
        ocDrawCeiling(ctx, w, P, t, w.ceil);
        ocDrawRays(ctx, w, P, t, 2, w.H, 0.55);
        ocCaustics(ctx, w, P, t, w.floor, 4, 0.35);
        var s = w.sail, cloth = ocT(w, P, [200, 190, 160], 0.1), clothS = ocT(w, P, [150, 140, 120], 0.1);
        // Por filas: la tela en tramos (abajo está rota en jirones) y los pliegues más oscuros.
        for (k = 0; k < s.h; k++) {
            var u = k / s.h, sw = Math.round(Math.sin(t * 0.7 + u * 2.5) * 3 * u * w.ocSurge);
            var x0 = Math.round(s.x - s.w / 2 + sw + u * 4), wd = Math.round(s.w * (1 - u * 0.45)), yy = Math.round(s.y) + 2 + k;
            if (u <= 0.7) rect(ctx, x0, yy, wd, 1, cloth);
            else {
                var run = -1;
                for (var j = 0; j <= wd; j++) {
                    var on = j < wd && hash2((j >> 1) + s.seed, 1) >= (u - 0.7) * 2.6;
                    if (on && run < 0) run = j;
                    else if (!on && run >= 0) { rect(ctx, x0 + run, yy, j - run, 1, cloth); run = -1; }
                }
            }
            ctx.fillStyle = clothS;
            for (j = 2; j < wd - 1; j += 6) if (u <= 0.7 || hash2((j >> 1) + s.seed, 1) >= (u - 0.7) * 2.6) ctx.fillRect(x0 + j, yy, 2, 1);
        }
        ocDrawKelp(ctx, w, P, t, w.kelp);
        ocDrawGrass(ctx, w, P, t, w.grass);
        ocDrawFans(ctx, w, P, t, w.fans);
        ocDrawSoft(ctx, w, P, t, w.softs);
        ocDrawAnem(ctx, w, P, t, w.anems);
        // Destellos del oro (de noche, solo si una lámpara anda cerca).
        var c = w.chest, lamp = false;
        for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "diver" && Math.abs(w.oc[i].x - c.x) < 50) lamp = true;
        if (L.day > 0.3 || lamp) {
            var n = OPT.noFlash ? 1 : 3, tk = Math.floor(t * 4);
            for (i = 0; i < n; i++) {
                var gx = c.x - Math.round(c.w / 2) + Math.floor(hash2(i, tk) * c.w), gy = c.y - c.h - 2 + Math.floor(hash2(i + 5, tk) * 3);
                ctx.globalAlpha = OPT.noFlash ? 0.6 : 1;
                rect(ctx, gx, gy, 1, 1, "#fff6d0");
                if (!OPT.noFlash) { ctx.globalAlpha = 0.4; rect(ctx, gx - 1, gy, 3, 1, "#fff6d0"); rect(ctx, gx, gy - 1, 1, 3, "#fff6d0"); }
            }
            ctx.globalAlpha = 1;
        }
        // Calabaza en la cubierta en la semana de Halloween.
        if (!w.noSeason && season(w).halloween) {
            var wr = w.wreck, hx = Math.round(wr.x - wr.dir * wr.L * 0.3);
            drawPumpkin(ctx, hx, ocWTop(wr, hx), P, t, 5);
        }
    }

    function stepNaufragio(w, dt, hour, P) {
        var R = Math.random, T = w.timers, i, n = 0;
        ocStepCommon(w, dt, hour, P);
        // Tapa del cofre: se cierra de golpe y se vuelve a abrir.
        var c = w.chest;
        if (c.snap > 0) { c.snap -= dt; c.lid = c.snap > 0.6 ? Math.min(1, c.lid + dt * 6) : Math.max(0, c.lid - dt * 2.5); }
        else c.lid = Math.max(0, c.lid - dt * 2.5);
        // Buzos que llegan a explorar el barco.
        T.diver -= dt;
        for (i = 0; i < w.oc.length; i++) if (w.oc[i].k === "diver") {
            n++;
            var dv = w.oc[i];
            if (!dv.buddy && !dv.looked && Math.abs(dv.x - c.x) < 6) { dv.looked = true; dv.stop = 5; dv.ty = c.y - c.h - 14; }
        }
        if (T.diver <= 0) {
            T.diver = 60 + R() * 80;
            if (n < 2) {
                var d = R() < 0.5 ? 1 : -1, y = w.wreck.dy - w.wreck.H * (0.2 + R() * 0.5);
                var a = ocDiver(w, R, d > 0 ? -20 : w.W + 20, y, d);
                a.y0 = w.ceil + 10; a.y1 = w.wreck.dy + w.wreck.H * 0.3;
                if (R() < 0.7) { var b = ocDiver(w, R, a.x - d * 18, y + 6, d); b.buddy = a; }
            }
        }
        // A veces pasa un tiburón por arriba y los peces se esconden.
        T.shark -= dt;
        if (T.shark <= 0) {
            T.shark = 100 + R() * 120;
            var dd = R() < 0.5 ? 1 : -1, L = Math.round(34 * Math.min(w.ocS, 1.3));
            ocAgent(w, "shark", dd > 0 ? -L : w.W + L, w.H * 0.25, { dir: dd, sp: 10, L: L, h: L * 0.11, prof: ocSharkProf(L * 0.11), tips: false, pred: true, scare: 55,
                ty: w.H * 0.28, y0: w.ceil + 14, y1: w.H * 0.45, z: 0.28, fog: 0.15, cols: [[90, 96, 104], [130, 136, 144], [200, 204, 208], [40, 40, 50]] });
        }
        ocStepAll(w, dt, P);
    }

    function drawNaufragioLife(ctx, w, P, t) {
        ocLife(ctx, w, P, t);
        // Tapa del cofre (abierta hacia atrás, o cerrada durante el golpe).
        var c = w.chest, x0 = c.x - Math.round(c.w / 2), top = c.y - c.h;
        var wood = ocT(w, P, [128, 96, 64], 0), woodS = ocT(w, P, [86, 64, 44], 0), band = ocT(w, P, [180, 130, 50], 0);
        if (c.lid > 0.5) {
            rect(ctx, x0 - 1, top - 3, c.w + 2, 4, wood);
            rect(ctx, x0 - 1, top - 3, c.w + 2, 1, woodS);
            rect(ctx, x0 + 1, top - 3, 2, 4, band); rect(ctx, x0 + c.w - 3, top - 3, 2, 4, band);
        } else {
            var lh = Math.round(c.h * 0.8 * (1 - c.lid * 1.6)), lx = x0 + 2;
            if (lh > 0) {
                rect(ctx, lx, top - 2 - lh, c.w - 2, lh, wood);
                rect(ctx, lx, top - 2 - lh, c.w - 2, 1, woodS);
                rect(ctx, lx + 1, top - 2 - lh, 2, lh, band); rect(ctx, lx + c.w - 6, top - 2 - lh, 2, lh, band);
            }
        }
    }

    SCENES.naufragio = {
        create: createNaufragio,
        draw: drawNaufragio,
        front: drawNaufragioFront,
        ambient: drawNaufragioAmbient,
        step: stepNaufragio,
        life: drawNaufragioLife,
        poke: ocPoke
    };
})();
