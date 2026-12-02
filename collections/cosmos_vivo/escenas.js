// Cosmos Vivo: tres escenarios espaciales en código (motor pixel-city). Se carga DESPUÉS de scene.js, así
// que rng, ri, pick, css, lit, mix, rect, disc, ell, makeRidge, skyAt, clockDots, hash2... son globales.
//
//   saturno   Anillos del Horizonte: luna helada con Saturno enorme, base con domo, géiseres de hielo,
//             astronautas, rover, módulo que despega y aterriza, cargueros y una nave con la hora.
//   nebulosa  Nebulosa Violeta: valle alienígena bioluminiscente con observatorio de cúpula telescópica,
//             hongos y cristales gigantes, islas flotantes con cascadas de luz, nebulosa en capas con
//             galaxia y dos lunas, astronautas, criaturas alienígenas, medusas, mantas y satélites.
//   eclipse   Estación Eclipse: desierto rojo con mesetas estratificadas, eclipse total con corona
//             animada y anillo de diamante, mirador solar, observadores con telescopios, fogata,
//             camioneta camper con foquitos, árboles de Josué, camioneta de expedición y sondas.
//
// Probar: preview.html?pack=cosmos_vivo&scene=saturno&hour=21&sim=30&px=3 (live=1 para verlo moverse
// y hacer clic). Todo lo que se agrega a tablas globales (CRITTERS, VEHICLES) lleva el prefijo "cv".
(function () {
    "use strict";

    // ---------- ayudas comunes ----------

    var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    function dith(x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }
    function C(c, P) { return css(lit(c, P)); }
    function nightK(P) { return clamp((P.night - 0.2) / 0.6, 0, 1); }

    // Ruido de valor determinista en 2D (basado en hash2) para nebulosas, rocas y mesetas.
    function vnoise(x, y, sc, sd) {
        var gx = x / sc, gy = y / sc;
        var ix = Math.floor(gx), iy = Math.floor(gy);
        var fx = gx - ix, fy = gy - iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        var sx = sd * 31, sy = sd * 17;
        var a = hash2(ix + sx, iy + sy), b = hash2(ix + 1 + sx, iy + sy);
        var c = hash2(ix + sx, iy + 1 + sy), d = hash2(ix + 1 + sx, iy + 1 + sy);
        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
    function fbm(x, y, sc, sd, oct) {
        var v = 0, a = 1, s = 0;
        for (var i = 0; i < (oct || 3); i++) { v += vnoise(x, y, sc, sd + i * 13) * a; s += a; sc *= 0.5; a *= 0.5; }
        return v / s;
    }

    // Pinta corridas horizontales del mismo color: muchos menos fillRect que pixel por pixel.
    function Runs(ctx) { this.ctx = ctx; this.col = null; this.x0 = 0; this.y = 0; this.n = 0; }
    Runs.prototype.put = function (x, y, col) {
        if (col !== null && col === this.col && y === this.y && x === this.x0 + this.n) { this.n++; return; }
        this.flush();
        if (col === null) return;
        this.col = col; this.x0 = x; this.y = y; this.n = 1;
    };
    Runs.prototype.flush = function () {
        if (this.col !== null && this.n) { this.ctx.fillStyle = this.col; this.ctx.fillRect(this.x0, this.y, this.n, 1); }
        this.col = null; this.n = 0;
    };

    // Pixel de un sprite de ancho wd que mira a la derecha (dir > 0) o espejado.
    function px(ctx, X, Y, dir, wd, c, r, cw, ch, col) {
        ctx.fillStyle = col;
        ctx.fillRect(dir > 0 ? X + c : X + wd - c - cw, Y + r, cw, ch);
    }
    // Sprite de filas de texto con paleta {letra: [r, g, b]}; glow = letras que brillan solas de noche.
    function sprite2(ctx, rows, x, y, flip, pal, P, glow, nk) {
        for (var r = 0; r < rows.length; r++) {
            var row = rows[r], n = row.length;
            for (var k = 0; k < n; k++) {
                var ch = row[flip ? n - 1 - k : k];
                if (ch === ".") continue;
                var c = pal[ch];
                rect(ctx, x + k, y + r, 1, 1, glow && glow[ch] ? css(mix(lit(c, P), c, 0.4 + 0.6 * nk)) : C(c, P));
            }
        }
    }

    // Cielo con bandas y tramado (como drawSky) desde y = 0 hasta y1.
    function paintSky(ctx, w, P, y1) {
        var W = w.W, bh = 5, n = Math.ceil(y1 / bh) + 1, prev = null;
        for (var i = 0; i < n; i++) {
            var col = css(skyAt(P, clamp((i + 0.5) * bh / y1, 0, 1)));
            rect(ctx, 0, i * bh, W, bh, col);
            if (prev) { ctx.fillStyle = prev; for (var x = i % 2; x < W; x += 2) ctx.fillRect(x, i * bh, 1, 1); }
            prev = col;
        }
    }

    var STAR_COLS = ["#fff8e8", "#fff8e8", "#dce8ff", "#ffe6c0", "#ffd0b0", "#c8d8ff"];
    // Estrellas fijas (algunas grandes en cruz) y una franja de polvo estelar en diagonal (Vía Láctea).
    function genStars(w, R, ymax, dens, dustCols) {
        var W = w.W, i;
        w.cvStars = [];
        for (i = 0; i < Math.round(W * ymax / dens); i++)
            w.cvStars.push({ x: ri(R, 0, W - 1), y: ri(R, 0, ymax - 1), b: 0.25 + R() * 0.75, c: pick(R, STAR_COLS), big: R() < 0.035 });
        w.cvDust = [];
        var ax = -W * 0.1, ay = ymax * 1.05, bx = W * 1.1, by = -ymax * 0.25;
        var L = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)), nx = -(by - ay) / L, ny = (bx - ax) / L, wid = ymax * 0.22;
        for (i = 0; i < Math.round(W * ymax / 18); i++) {
            var u = R(), g = (R() + R() + R() - 1.5) / 1.5;
            var x = Math.round(ax + (bx - ax) * u + nx * g * wid), y = Math.round(ay + (by - ay) * u + ny * g * wid);
            if (x < 0 || x >= W || y < 0 || y >= ymax) continue;
            // Franja oscura de polvo a lo largo del centro.
            if (Math.abs(g + 0.15 * Math.sin(u * 9)) < 0.12 && R() < 0.8) continue;
            w.cvDust.push({ x: x, y: y, a: (0.1 + 0.35 * R()) * (1 - Math.abs(g)), c: pick(R, dustCols) });
        }
    }
    function drawStars(ctx, w, P, k) {
        if (k <= 0.02) return;
        var i, s;
        for (i = 0; i < w.cvDust.length; i++) {
            s = w.cvDust[i];
            if (s.y >= w.sky[s.x]) continue;
            ctx.globalAlpha = k * s.a;
            ctx.fillStyle = s.c;
            ctx.fillRect(s.x, s.y, 1, 1);
        }
        for (i = 0; i < w.cvStars.length; i++) {
            s = w.cvStars[i];
            if (s.y >= w.sky[s.x]) continue;
            ctx.globalAlpha = k * s.b;
            ctx.fillStyle = s.c;
            ctx.fillRect(s.x, s.y, 1, 1);
            if (s.big) {
                ctx.globalAlpha = k * s.b * 0.45;
                ctx.fillRect(s.x - 1, s.y, 1, 1); ctx.fillRect(s.x + 1, s.y, 1, 1);
                ctx.fillRect(s.x, s.y - 1, 1, 1); ctx.fillRect(s.x, s.y + 1, 1, 1);
            }
        }
        ctx.globalAlpha = 1;
    }
    // Unas cuantas estrellas que titilan (capa ambiental).
    function twinkle(ctx, w, t, k) {
        if (k <= 0.05 || !w.cvStars.length) return;
        var tick = Math.floor(t * 4), n = Math.min(14, w.cvStars.length);
        for (var i = 0; i < n; i++) {
            var s = w.cvStars[Math.floor(hash2(i, Math.floor(t / 3)) * w.cvStars.length)];
            if (s.y >= w.sky[s.x] || hash2(i, tick) < 0.5) continue;
            ctx.globalAlpha = k * 0.8;
            rect(ctx, s.x, s.y, 1, 1, "#ffffff");
            ctx.globalAlpha = k * 0.3;
            rect(ctx, s.x - 1, s.y, 3, 1, s.c); rect(ctx, s.x, s.y - 1, 1, 3, s.c);
        }
        ctx.globalAlpha = 1;
    }

    // Listas que espera el motor común aunque la escena no las use.
    function baseWorld(W, H, opts, scene) {
        var w = { W: W, H: H, opts: opts || {}, scene: scene, noGulls: true, noBoats: true, noWater: true, noSnow: true };
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        w.hero = W < H * 1.2 ? Math.round(W / 2) : Math.round(W * 0.38);
        return w;
    }

    // En el espacio no hay nubes, lluvia, neblina, aves ni aviones; solo nuestras naves (y el ovni del atajo).
    function spaceCalm(w) {
        w.rain = w.rainTarget = 0; w.snow = w.storm = false;
        w.fog = w.fogTarget = 0; w.overcast = w.overcastTarget = 0;
        w.rainbow = 0; w.wet = 0; w.bolt = null; w.flash = 0;
        w.drops.length = 0; w.splashes.length = 0;
        w.people.length = 0; w.flocks.length = 0; w.planes.length = 0; w.odd.length = 0; w.balloons.length = 0;
        if (w.flyer && w.flyer.kind !== "ufo") w.flyer = null;
        w.timers.flyer = 1e9;
        w.jets = null;
    }

    // Mundos con atmósfera propia (nebulosa y desierto del eclipse): quita fauna/aviones urbanos pero permite lluvia/tormenta real.
    function cosmosCalm(w) {
        w.snow = false; w.snowCover = 0;
        w.people.length = 0; w.flocks.length = 0; w.planes.length = 0; w.odd.length = 0; w.balloons.length = 0;
        if (w.flyer && w.flyer.kind !== "ufo") w.flyer = null;
        w.timers.flyer = 1e9;
        w.jets = null;
    }

    // ----- nave con la hora (reloj volador propio de las escenas espaciales) -----
    var SHIP = ["....tt.....", "..wwwwwwc..", "ewwwwwwwccw", "ewssssssww.", "..kkkkkkk.."];
    var SHIP_PAL = { t: [200, 70, 70], w: [226, 230, 238], c: [110, 200, 240], s: [220, 120, 50], k: [110, 116, 134], e: [120, 220, 255] };
    function stepClock(w, dt, R, cols) {
        var c = w.cvClock;
        if (c) {
            c.x += c.dir * c.sp * dt;
            if (c.dir > 0 ? c.x > w.W + 40 : c.x < -40) w.cvClock = null;
        } else {
            w.timers.cvClock -= dt;
            if (w.timers.cvClock <= 0) {
                w.timers.cvClock = 35 + R() * 45;
                if (!w.noFlyers) {
                    var d = R() < 0.5 ? 1 : -1;
                    w.cvClock = { x: d > 0 ? -36 : w.W + 36, y: Math.round(10 + R() * w.H * 0.12), dir: d, sp: 9 + R() * 4, col: pick(R, cols) };
                }
            }
        }
    }
    function drawClock(ctx, w, P, t) {
        var c = w.cvClock;
        if (!c) return;
        var d = c.dir, x = Math.round(c.x), y = Math.round(c.y + Math.sin(t * 0.8) * 1.5), nk = nightK(P);
        sprite2(ctx, SHIP, x - 5, y - 2, d < 0, SHIP_PAL, P, { e: 1, c: 1 }, nk);
        // Llama del motor que tiembla.
        var ex = d > 0 ? x - 6 : x + 6;
        rect(ctx, ex - (d > 0 ? 1 : 0), y, 2, 1, Math.floor(t * 10) % 2 ? "#9ff0ff" : "#ffffff");
        // Cable y letrero de LED con la hora.
        var pw = 21, ph = 9, tail = d > 0 ? x - 8 : x + 8, px0 = d > 0 ? tail - 4 - pw : tail + 4;
        ctx.fillStyle = C([120, 124, 140], P);
        for (var k = 0; k < 4; k++) ctx.fillRect(tail - d * k, y + (k > 0 && k < 3 ? 1 : 0), 1, 1);
        rect(ctx, px0, y - 4, pw, ph, css(mix(lit([30, 32, 46], P), [10, 12, 24], 0.5)));
        rect(ctx, px0, y - 4, pw, 1, C([150, 156, 176], P)); rect(ctx, px0, y + 4, pw, 1, C([150, 156, 176], P));
        var dots = clockDots(t), col = css(c.col);
        ctx.fillStyle = col;
        for (k = 0; k < dots.length; k++) ctx.fillRect(px0 + 2 + dots[k][0], y - 2 + dots[k][1], 1, 1);
        if (nk > 0.3) { ctx.globalAlpha = 0.15 * nk; rect(ctx, px0 - 1, y - 5, pw + 2, ph + 2, col); ctx.globalAlpha = 1; }
    }

    // Estrella fugaz desde un punto (toque en el cielo).
    function meteorAt(w, x, y, R) {
        var d = R() < 0.5 ? 1 : -1;
        w.meteors.push({ x: x - d * 30, y: Math.max(2, y - 18), vx: d * 75, vy: 42, life: 0.9 });
    }

    // ----- astronautas (también exploran la nebulosa) -----
    var SUIT_STRIPES = [[230, 110, 40], [60, 120, 220], [210, 50, 60], [240, 196, 60], [70, 170, 110]];
    function spawnAstro(w, R, x, dir) {
        var L = w.lanes, d = dir || (R() < 0.5 ? 1 : -1);
        var c = { kind: "cvAstro", x: x === undefined ? (d > 0 ? -8 : w.W + 8) : x, y: L[Math.floor(R() * L.length)], dir: d,
            speed: 4 + R() * 3, dist: R() * 10, state: "walk", tm: 6 + R() * 10, stripe: pick(R, SUIT_STRIPES), wave: 0, hop: 0,
            tool: R() < 0.35 ? "case" : (R() < 0.3 ? "flag" : null), seed: Math.floor(R() * 1000) };
        w.critters.push(c);
        return c;
    }
    function stepAstros(w, dt, hour, want, R) {
        var T = w.timers, i, n = 0;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "cvAstro") n++;
        T.cvAstro -= dt;
        if (T.cvAstro <= 0) {
            T.cvAstro = 5 + R() * 9;
            if (n < want) {
                // A veces sale por la puerta de la base.
                if (w.cvDoor && R() < 0.45) spawnAstro(w, R, w.cvDoor, R() < 0.5 ? 1 : -1);
                else spawnAstro(w, R);
            }
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (c.kind !== "cvAstro") continue;
            if (c.wave > 0) c.wave -= dt;
            if (c.hop > 0) c.hop -= dt;
            c.tm -= dt;
            if (c.state === "walk") {
                c.x += c.dir * c.speed * dt; c.dist += c.speed * dt;
                if (c.tm <= 0 && c.x > 12 && c.x < w.W - 12) { c.state = R() < 0.5 ? "look" : "work"; c.tm = 3 + R() * 6; }
            } else if (c.tm <= 0) {
                c.state = "walk"; c.tm = 8 + R() * 14;
                if (R() < 0.25) c.dir = -c.dir;
            }
            if (c.x < -14 || c.x > w.W + 14) w.critters.splice(i, 1);
        }
    }
    // Astronauta de 6×12 que mira a la derecha; con poca gravedad, camina dando saltitos.
    function drawAstro(ctx, c, P) {
        var d = c.dir, nk = nightK(P), walk = c.state === "walk";
        var bob = walk ? Math.round(Math.abs(Math.sin(c.dist * 0.35)) * 1.4) : 0;
        if (c.hop > 0) bob += Math.round(Math.sin(c.hop / 0.8 * Math.PI) * 6);
        var X = Math.round(c.x) - 3, Y = Math.round(c.y) - 11 - bob, kneel = c.state === "work" ? 2 : 0;
        if (c.cP !== P) {
            c.cP = P;
            c.cc = [C([232, 234, 240], P), C([176, 180, 194], P), C(c.stripe, P), C([96, 100, 116], P), C([150, 154, 170], P)];
        }
        var suit = c.cc[0], pack = c.cc[1], stripe = c.cc[2], boot = c.cc[3], shade = c.cc[4];
        var visor = nk > 0.4 ? css(mix([30, 40, 70], [60, 80, 130], 0.3)) : C([222, 176, 70], P);
        // Sombra en el piso.
        ctx.globalAlpha = 0.25;
        rect(ctx, X, Math.round(c.y) + 1, 6, 1, "#0a0c18");
        ctx.globalAlpha = 1;
        Y += kneel;
        px(ctx, X, Y, d, 6, 2, 0, 3, 1, suit);
        px(ctx, X, Y, d, 6, 1, 1, 3, 2, suit);
        px(ctx, X, Y, d, 6, 4, 1, 2, 2, visor);
        if (nk <= 0.4) px(ctx, X, Y, d, 6, 5, 1, 1, 1, "#fff6d8");
        px(ctx, X, Y, d, 6, 2, 3, 3, 1, shade);
        px(ctx, X, Y, d, 6, 0, 4, 1, 4, pack);
        px(ctx, X, Y, d, 6, 1, 4, 4, 3, suit);
        px(ctx, X, Y, d, 6, 1, 7, 4, 1, stripe);
        px(ctx, X, Y, d, 6, 2, 5, 2, 1, stripe);
        // Brazo: saluda, señala al cielo, trabaja con la herramienta o se balancea al caminar.
        var f = Math.floor(c.dist / 2.5) % 2;
        if (c.wave > 0) { px(ctx, X, Y, d, 6, 5, 1, 1, 4, suit); px(ctx, X, Y, d, 6, 5 + (Math.floor(c.wave * 5) % 2 ? 0 : 0), 0, 1, 1, stripe); }
        else if (c.state === "look") { px(ctx, X, Y, d, 6, 5, 2, 1, 3, suit); px(ctx, X, Y, d, 6, 6, 1, 1, 1, suit); }
        else if (c.state === "work") { px(ctx, X, Y, d, 6, 5, 5, 1, 1, suit); px(ctx, X, Y, d, 6, 6, 6, 1, 2, C([200, 200, 60], P)); }
        else px(ctx, X, Y, d, 6, 4 + f, 5, 1, 2, suit);
        if (c.tool === "case" && c.state !== "work") px(ctx, X, Y, d, 6, 1, 6, 2, 2, C([200, 200, 60], P));
        if (c.tool === "flag" && c.state === "walk") {
            px(ctx, X, Y, d, 6, 0, -5, 1, 9, C([200, 200, 210], P));
            px(ctx, X, Y, d, 6, -3, -5, 3, 2, stripe);
        }
        // Piernas.
        if (kneel) { px(ctx, X, Y, d, 6, 1, 8, 4, 1, suit); px(ctx, X, Y, d, 6, 1, 9, 2, 1, boot); px(ctx, X, Y, d, 6, 4, 9, 1, 1, boot); }
        else if (walk && f) {
            px(ctx, X, Y, d, 6, 1, 8, 2, 2, suit); px(ctx, X, Y, d, 6, 3, 8, 2, 2, suit);
            px(ctx, X, Y, d, 6, 0, 10, 2, 1, boot); px(ctx, X, Y, d, 6, 4, 10, 2, 1, boot);
        } else {
            px(ctx, X, Y, d, 6, 1, 8, 1, 2, suit); px(ctx, X, Y, d, 6, 3, 8, 1, 2, suit);
            px(ctx, X, Y, d, 6, 1, 10, 1, 1, boot); px(ctx, X, Y, d, 6, 3, 10, 2, 1, boot);
        }
        // De noche: luz del casco con su haz hacia el piso y chispas del soldador.
        if (nk > 0.4) {
            px(ctx, X, Y, d, 6, 4, 0, 1, 1, "#fff8d8");
            var hx = d > 0 ? X + 6 : X - 1, gy = Math.round(c.y);
            ctx.fillStyle = "#e8f4ff";
            for (var k = 0; k < 14; k++) {
                var y0 = Y + Math.round(k * 0.25), y1 = Math.min(gy, Y + 1 + Math.round(k * 0.75));
                ctx.globalAlpha = 0.16 * nk * (1 - k / 18);
                ctx.fillRect(hx + d * k, y0, 1, y1 - y0 + 1);
            }
            ctx.globalAlpha = 1;
        }
        if (c.state === "work" && hash2(c.seed, Math.floor(c.tm * 8)) < 0.35) {
            var sx = d > 0 ? X + 7 : X - 2;
            rect(ctx, sx, Math.round(c.y) - 1, 1, 1, "#fff4a0");
            ctx.globalAlpha = 0.4; rect(ctx, sx - 1, Math.round(c.y) - 2, 3, 3, "#ffd060"); ctx.globalAlpha = 1;
        }
    }

    function hitCritter(w, x, y, kind, half, h) {
        for (var i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (kind && c.kind !== kind) continue;
            if (Math.abs(x - c.x) <= (half || 5) && y >= c.y - (h || 13) && y <= c.y + 2) return c;
        }
        return null;
    }

    // =====================================================================================
    // ---------- escena: Anillos del Horizonte (saturno) ----------
    // Luna helada: riscos de hielo, llanura con cráteres y grietas azules de donde brotan géiseres,
    // base con domo (árboles dentro), módulos, paneles solares, torres, tanques y plataforma de
    // aterrizaje. Saturno ocupa el cielo con sus anillos; su fase y la sombra de los anillos siguen
    // la hora del día. Astronautas, rover, módulo que despega y aterriza, cargueros y nave con la hora.

    var METAL = [204, 208, 218], METAL_D = [128, 134, 152], PANEL = [36, 62, 132];
    var BUILD = { dome: 1, hab: 1, solar: 1, tower: 1, tanks: 1, green: 1, crates: 1, dish: 1, pad: 1 };

    function createSaturno(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, k;
        var w = baseWorld(W, H, opts, "saturno");
        w.crowd = 1e-9;                      // nada de paseantes: aquí caminan astronautas (w.critters)
        w.yH = Math.round(H * 0.6);          // pie de los riscos de hielo
        w.yB = Math.round(H * 0.75);         // frente de la base
        w.base = w.yW = w.axis = w.yH;
        w.yP = w.ground = w.yB;
        var r = Math.max(12, Math.round(Math.min(H * 0.14, W * 0.3)));
        w.sat = { x: w.hero, y: Math.round(H * 0.25), r: r, k: 0.27, tilt: -0.16 };
        // Titán (anaranjado, con bruma) y una lunita gris.
        var mx = w.hero + r * 3 < W - 6 ? w.hero + Math.round(r * 3) : w.hero - Math.round(r * 2.9);
        if (mx < 6) mx = Math.round(W * 0.85);
        w.moons = [{ x: mx, y: w.sat.y - Math.round(r * 0.75), r: Math.max(2, Math.round(r * 0.11)), col: [220, 160, 90], haze: true },
            { x: clamp(w.hero - Math.round(r * 2.6), 4, W - 4), y: w.sat.y + Math.round(r * 0.55), r: 1.5, col: [200, 200, 212] }];
        // Las lunas orbitan a Saturno (capa ambiental): semiejes, periodo en segundos y fase inicial.
        w.moons[0].orb = { a: r * 2.9, b: r * 0.85, per: 420, ph: mx > w.hero ? -0.25 : Math.PI + 0.25 };
        w.moons[1].orb = { a: r * 2.3, b: r * 0.65, per: 250, ph: Math.PI - 0.5 };
        w.sat.x0 = w.sat.x; w.sat.y0 = w.sat.y; w.sat.tilt0 = w.sat.tilt;

        w.ridgeFar = makeRidge(R, W, w.yH, H * 0.2, H * 0.08, Math.round(W / 140) + 2, 0.9, 3);
        w.ridge = makeRidge(R, W, w.yH, H * 0.12, H * 0.035, Math.round(W / 70) + 2, 0.7, 2.5);
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ridgeFar[x], w.ridge[x]));
        genSky(w, R);
        genStars(w, R, w.yH, 110, ["#b8c0ff", "#d8c8ff", "#ffe8d0", "#ffffff"]);

        // Llanura: cráteres y grietas azules ("rayas de tigre") con un géiser cada una.
        w.craters = [];
        for (i = 0; i < Math.round(W / 60) + 1; i++) {
            var rx = ri(R, 4, 12);
            w.craters.push({ x: ri(R, 0, W - 1), y: ri(R, w.yH + 4, w.yB - 3), rx: rx, ry: Math.max(1, Math.round(rx * 0.28)) });
        }
        w.cracks = []; w.geysers = [];
        var nc = Math.max(2, Math.round(W / 130));
        for (i = 0; i < nc; i++) {
            var len = ri(R, 40, 110), x0 = Math.round((i + 0.15 + R() * 0.5) / nc * W - len / 2), y0 = ri(R, w.yH + 4, w.yB - 7), pts = [];
            for (k = 0; k < len; k++) {
                if (R() < 0.18) y0 = clamp(y0 + (R() < 0.5 ? -1 : 1), w.yH + 3, w.yB - 4);
                pts.push([x0 + k, y0]);
            }
            w.cracks.push(pts);
            var gp = pts[Math.floor(len * (0.3 + R() * 0.4))];
            if (gp[0] > 2 && gp[0] < W - 3)
                w.geysers.push({ x: gp[0], y: gp[1], h: Math.round(H * (0.22 + R() * 0.14)), state: "idle", tm: 2 + R() * 14 + i * 6, parts: [], acc: 0, power: 1 });
        }

        // Base: el domo bajo Saturno y, a los lados, módulos, paneles, torres... Más lejos, rocas y agujas de hielo.
        w.props = []; w.lights = []; w.wins = []; w.dishes = [];
        w.occ = [];
        for (x = 0; x < W; x++) w.occ.push(w.yB);
        var dome = { kind: "dome", r: Math.max(12, Math.round(H * 0.075)), seed: ri(R, 0, 9999) };
        dome.w = dome.r * 2 + 5;
        dome.x = w.hero - Math.floor(dome.w / 2);
        dome.trees = [];
        for (k = 0; k < Math.max(2, Math.round(dome.r / 4)); k++) dome.trees.push({ dx: ri(R, -dome.r + 4, dome.r - 4), h: ri(R, 3, Math.round(dome.r * 0.55)), r: ri(R, 2, 4) });
        w.props.push(dome);
        w.cvDoor = w.hero;
        var padSide = R() < 0.5 ? -1 : 1, reach = Math.max(W * 0.3, 150);
        var KINDS = ["hab", "hab", "solar", "solar", "tower", "tanks", "green", "crates", "dish", "lamp"];
        var FAR = ["rocks", "rocks", "spire", "lamp", "crates", "spire"];
        for (var side = -1; side <= 1; side += 2) {
            var edge = side > 0 ? dome.x + dome.w : dome.x, n = 0;
            while (side > 0 ? edge < W + 6 : edge > -6) {
                var dist = Math.abs(edge - w.hero), near = dist < reach;
                var kind = side === padSide && n === 1 ? "pad" : pick(R, near ? KINDS : FAR);
                var p = { kind: kind, seed: ri(R, 0, 9999) };
                if (kind === "hab") { p.w = ri(R, 22, 32); p.stripe = pick(R, SUIT_STRIPES); }
                else if (kind === "solar") { p.n = ri(R, 3, 5); p.w = p.n * 8; }
                else if (kind === "tower") { p.w = 9; p.h = ri(R, 22, 34); }
                else if (kind === "tanks") p.w = 16;
                else if (kind === "green") p.w = 18;
                else if (kind === "crates") { p.w = ri(R, 8, 12); p.cols = [pick(R, SUIT_STRIPES), pick(R, SUIT_STRIPES), [200, 200, 206]]; }
                else if (kind === "dish") p.w = 15;
                else if (kind === "lamp") p.w = 3;
                else if (kind === "pad") p.w = 40;
                else if (kind === "rocks") {
                    p.w = ri(R, 10, 24); p.rocks = [];
                    for (k = 0; k < ri(R, 2, 4); k++) p.rocks.push({ dx: ri(R, 2, p.w - 3), r: ri(R, 2, 5) });
                } else { p.w = ri(R, 6, 12); p.h = ri(R, 10, 24); }
                var gap = near ? ri(R, 2, 7) : ri(R, 6, 26);
                p.x = side > 0 ? edge + gap : edge - gap - p.w;
                edge = side > 0 ? p.x + p.w : p.x;
                w.props.push(p);
                n++;
            }
        }
        w.props.sort(function (a, b) { return a.x - b.x; });
        for (i = 0; i < w.props.length; i++) satPropGeom(w, w.props[i], i);
        w.pad = null;
        for (i = 0; i < w.props.length; i++) if (w.props[i].kind === "pad") w.pad = { x: w.props[i].x + 20 };
        if (!w.pad) w.pad = { x: clamp(w.hero + padSide * 50, 20, W - 20) };

        w.pebbles = [];
        for (i = 0; i < Math.round(W * (H - w.yB) / 60); i++) w.pebbles.push({ x: ri(R, 0, W - 1), y: ri(R, w.yB + 2, H - 1), r: R() < 0.2 ? 2 : 1 });
        w.rocksFront = [];
        for (x = ri(R, -6, 10); x < W + 8; x += ri(R, 40, 90)) w.rocksFront.push({ x: x, r: ri(R, 4, 8) });
        w.lanes = [];
        for (var y = w.yB + 14; y < H - 3; y += 7) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        initLife(w, R);
        w.critters = [];
        w.freighters = [];
        w.lander = { x: w.pad.x, alt: 0, vy: 0, state: "parked", tm: 15 + R() * 25, flame: 0 };
        w.cvBlink = 0;
        w.cvClock = null;
        w.timers.cvAstro = 0; w.timers.cvClock = 6; w.timers.freighter = 4; w.timers.rover = 2;
        return w;
    }

    // Altura que tapa cada estructura (para ocultar los géiseres que quedan detrás) y sus luces.
    function satPropGeom(w, p, idx) {
        var yB = w.yB, top = yB, cx = p.x + Math.floor(p.w / 2), k;
        p.idx = idx;
        if (p.kind === "dome") {
            top = yB - 3 - p.r;
            w.lights.push({ x: cx, y: top - 3, col: [255, 70, 70], mode: "blink", ph: 0.3 });
            w.lights.push({ x: cx, y: yB - 9, col: [255, 236, 190], mode: "steady" });
        } else if (p.kind === "hab") {
            top = yB - 15;
            w.lights.push({ x: p.x + p.w - 5, y: yB - 19, col: [255, 255, 255], mode: "blink", ph: p.seed % 7 * 0.3 });
            for (var wx = p.x + 3; wx < p.x + p.w - 4; wx += 5) w.wins.push({ x: wx, y: yB - 12, seed: p.seed + wx });
        } else if (p.kind === "solar") {
            top = yB - 10;
            for (k = 0; k < p.n; k++) w.lights.push({ x: p.x + k * 8 + 1, y: yB - 10, col: [110, 255, 170], mode: "chase", i: idx * 7 + k });
        } else if (p.kind === "tower") {
            top = yB - p.h - 3;
            w.lights.push({ x: cx, y: yB - p.h - 3, col: [255, 60, 60], mode: "blink", ph: p.seed % 5 * 0.4 });
        } else if (p.kind === "tanks") top = yB - 15;
        else if (p.kind === "green") {
            top = yB - 10;
            w.lights.push({ x: cx, y: yB - 4, col: [255, 120, 230], mode: "grow" });
        } else if (p.kind === "crates") top = yB - 9;
        else if (p.kind === "dish") { top = yB - 16; w.dishes.push({ x: cx, y: yB - 12, ph: p.seed % 10 }); }
        else if (p.kind === "lamp") { top = yB - 14; w.lights.push({ x: p.x + 1, y: yB - 13, col: [255, 244, 210], mode: "lamp" }); }
        else if (p.kind === "pad") {
            top = yB - 1;
            for (k = 0; k < 8; k++) {
                var a = k / 8 * Math.PI * 2;
                w.lights.push({ x: Math.round(cx + Math.cos(a) * 18), y: Math.round(yB - 2 + Math.sin(a) * 3), col: [255, 200, 80], mode: "pad", i: k });
            }
        } else if (p.kind === "rocks") top = yB - 8;
        else top = yB - p.h;
        if (BUILD[p.kind] || p.kind === "spire" || p.kind === "lamp" || p.kind === "rocks")
            for (var x = p.x; x < p.x + p.w; x++) if (x >= 0 && x < w.W) w.occ[x] = Math.min(w.occ[x], top);
    }

    // Saturno tiene cielo negro de día y de noche; solo cambia la luz sobre el hielo.
    function tintSaturno(P, w) {
        var n = P.night;
        P.top = mix([5, 7, 20], [2, 2, 9], n);
        P.mid = mix([12, 15, 40], [5, 6, 20], n);
        P.hor = mix([38, 44, 86], [16, 18, 42], n);
        P.cl = mix(P.mid, P.hor, 0.5); P.cs = P.mid;
        P.amb = Math.max(P.amb, 0.5);        // de noche, Saturno ilumina el hielo
    }

    function satSun(w, hour) {
        if (hour < 5.8 || hour > 18.6) return null;
        var f = (hour - 5.8) / 12.8;
        return { x: Math.round(w.W * (0.06 + 0.88 * f)), y: Math.round(w.yH - Math.sin(Math.PI * f) * (w.yH - w.H * 0.05)) };
    }
    // Dirección del Sol vista desde Saturno: de día lo ilumina casi de frente; de noche, a contraluz (creciente).
    function sunDir(hour) {
        var h = hour < 0 ? hour + 24 : hour, a = (h - 12) / 12 * Math.PI * 0.8;
        var Lx = Math.sin(a), Ly = -0.3, Lz = Math.cos(a), n = Math.sqrt(Lx * Lx + Ly * Ly + Lz * Lz);
        return [Lx / n, Ly / n, Lz / n];
    }

    var RING_COLS = [[132, 120, 104], [230, 212, 172], [214, 194, 152], [238, 224, 190], [198, 182, 150], [210, 200, 180]];
    function ringBand(rho) {
        if (rho < 1.22) return -1;
        if (rho < 1.42) return 0;
        if (rho < 1.92) return 1 + Math.floor(hash2(Math.floor(rho * 34), 3) * 3);
        if (rho < 2.0) return -1;
        if (rho < 2.27) return rho > 2.15 && rho < 2.18 ? -1 : 4;
        if (rho > 2.33 && rho < 2.36) return 5;
        return -1;
    }
    var SAT_BANDS = [[-1, [150, 162, 178]], [-0.8, [198, 172, 124]], [-0.55, [174, 138, 96]], [-0.4, [232, 206, 152]],
        [-0.12, [246, 228, 182]], [0.1, [204, 166, 110]], [0.25, [228, 198, 142]], [0.45, [182, 148, 102]], [0.62, [208, 186, 142]], [0.8, [152, 166, 184]]];
    var LEVELS = [0.1, 0.3, 0.55, 0.8, 1.0];

    // Saturno con anillos, pixel por pixel: bandas paralelas a los anillos, terminador con tramado,
    // sombra del planeta sobre los anillos y de los anillos sobre el planeta.
    function drawRinged(ctx, w, P) {
        var S = w.sat, r = S.r, k = S.k, c = Math.sqrt(1 - k * k), ct = Math.cos(S.tilt), st = Math.sin(S.tilt);
        var L = sunDir(P.hour), Lx = L[0], Ly = L[1], Lz = L[2];
        var lp = Math.sqrt(Lx * Lx + Lz * Lz), Px = Lx / lp, Pz = Lz / lp;
        var ringLum = 0.55 + 0.45 * Math.max(0, Lz);
        var cache = {}, RA = r * 2.4, ext = Math.ceil(Math.max(r, RA * (k + Math.abs(st)))) + 2;
        var Lnr = Ly * c - Lz * k;
        function col(base, lv, cool) {
            var key = base[0] + "," + lv + "," + cool;
            if (!cache[key]) cache[key] = css(mix(mul(base, lv), [14, 16, 36], (1 - lv) * (cool ? 0.6 : 0.3)));
            return cache[key];
        }
        var runs = new Runs(ctx);
        for (var y = S.y - ext; y <= S.y + ext; y++) {
            for (var x = Math.floor(S.x - RA - 2); x <= Math.ceil(S.x + RA + 2); x++) {
                if (x < 0 || x >= w.W || y < 0) { runs.put(x, y, null); continue; }
                var dx0 = x - S.x, dy0 = y - S.y;
                var dx = dx0 * ct + dy0 * st, dy = -dx0 * st + dy0 * ct;
                var d2 = dx * dx + dy * dy, inP = d2 <= (r + 0.4) * (r + 0.4);
                var v = dy / k, rho = Math.sqrt(dx * dx + v * v) / r, rb = ringBand(rho), out = null;
                if (rb >= 0 && (v > 0 || !inP)) {
                    if (rb === 0 && dith(x, y) > 0.45) { runs.put(x, y, inP ? null : null); if (!inP) continue; }
                    else {
                        // ¿El planeta le tapa el Sol a este punto del anillo?
                        var pd = dx * Px + v * Pz, shadow = pd < 0 && dx * dx + v * v - pd * pd < r * r;
                        var lv = shadow ? 0.22 : ringLum * (0.9 + 0.18 * hash2(Math.floor(rho * 70), 9));
                        out = col(RING_COLS[rb], Math.round(lv * 10) / 10, shadow);
                    }
                }
                if (out === null && inP) {
                    var nz = Math.sqrt(Math.max(0, r * r - d2)) / r, nx = dx / r, ny = dy / r;
                    var lat = ny * c - nz * k + 0.035 * Math.sin(dx * 0.35 + ny * 9);
                    var dot = nx * Lx + ny * Ly + nz * Lz;
                    // Sombra de los anillos sobre el disco.
                    var qn = dy * c - nz * r * k;
                    if (Lnr !== 0 && dot > 0) {
                        var s = -qn / Lnr;
                        if (s > 0) {
                            var hx = dx + s * Lx, hy = dy + s * Ly, hz = nz * r + s * Lz;
                            var rs = ringBand(Math.sqrt(hx * hx + hy * hy + hz * hz) / r);
                            if (rs >= 1) dot *= 0.3;
                        }
                    }
                    var lum = (0.07 + 0.93 * Math.max(0, dot)) * (0.78 + 0.22 * nz);
                    var q = clamp(Math.round(lum * 4 + dith(x, y) - 0.5), 0, 4);
                    var base = SAT_BANDS[0][1];
                    for (var b = 0; b < SAT_BANDS.length; b++) if (lat >= SAT_BANDS[b][0]) base = SAT_BANDS[b][1];
                    if (Math.abs(lat - 0.33) < 0.05 && nx > -0.42 && nx < -0.2) base = [250, 242, 222];   // tormenta blanca
                    out = col(base, LEVELS[q], q < 2);
                }
                runs.put(x, y, out);
            }
            runs.flush();
        }
    }

    function drawSmallSun(ctx, sun) {
        ctx.globalAlpha = 0.12; disc(ctx, sun.x, sun.y, 7, "#fff4d0");
        ctx.globalAlpha = 0.3; disc(ctx, sun.x, sun.y, 4, "#fff8e0");
        ctx.globalAlpha = 0.5;
        rect(ctx, sun.x - 9, sun.y, 19, 1, "#fff8e0"); rect(ctx, sun.x, sun.y - 6, 1, 13, "#fff8e0");
        ctx.globalAlpha = 1;
        disc(ctx, sun.x, sun.y, 2, "#ffffff");
    }

    function drawIceRidge(ctx, w, P, top, d, sun) {
        var W = w.W, yH = w.yH, side = sun ? clamp((W / 2 - sun.x) / (W * 0.3), -1, 1) : 0.4;
        var base = lit(d ? [176, 190, 222] : [132, 146, 186], P);
        if (!d) base = mix(base, P.haze, 0.25);
        var light = css(mix(base, [252, 254, 255], 0.32)), dark = css(mul(base, 0.68)), mid = css(base);
        var vein = css(mul(base, 0.8)), crest = css(mix(base, [255, 255, 255], 0.55));
        for (var x = 0; x < W; x++) {
            var t0 = top[x], amt = top.face[x] * side;
            var cc = amt > 0.25 ? light : (amt < -0.25 ? dark : mid);
            rect(ctx, x, t0, 1, yH - t0, cc);
            if (amt > -0.25) rect(ctx, x, t0, 1, 1, crest);
            if (hash2(x, d + 3) < 0.22) rect(ctx, x, t0 + 2 + Math.floor(hash2(x, d + 4) * Math.max(1, yH - t0 - 4)), 1, 2 + Math.floor(hash2(x, 5) * 3), vein);
        }
    }

    function drawSaturno(ctx, w, P, t) {
        var W = w.W, H = w.H, yH = w.yH, yB = w.yB, nk = nightK(P), hour = P.hour, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        paintSky(ctx, w, P, yH + 2);
        drawStars(ctx, w, P, 0.6 + 0.4 * nk);
        var sun = satSun(w, hour);
        if (sun) drawSmallSun(ctx, sun);
        // Saturno deriva despacio por el cielo y su anillo se inclina un poco (ciclo de ~1.5 h).
        var S = w.sat;
        S.x = S.x0 + Math.round(Math.sin(t / 850) * S.r * 0.35);
        S.y = S.y0 + Math.round(Math.sin(t / 1300 + 1) * S.r * 0.12);
        S.tilt = S.tilt0 + Math.sin(t / 1100) * 0.06;
        drawRinged(ctx, w, P);
        // (Las lunas van en drawSatMoons, capa ambiental.)
        drawIceRidge(ctx, w, P, w.ridgeFar, 0, sun);
        drawIceRidge(ctx, w, P, w.ridge, 1, sun);

        // Llanura helada con escarcha, cráteres y grietas.
        for (y = yH; y < yB; y++) rect(ctx, 0, y, W, 1, css(lit(mix([150, 166, 206], [196, 208, 232], (y - yH) / (yB - yH)), P)));
        var spk = css(lit([236, 244, 255], P)), dot = css(lit([128, 144, 182], P));
        for (i = 0; i < Math.round(W * (yB - yH) / 14); i++) {
            x = Math.floor(hash2(i, 11) * W); y = yH + Math.floor(hash2(i, 12) * (yB - yH));
            rect(ctx, x, y, hash2(i, 13) < 0.5 ? 2 : 1, 1, hash2(i, 14) < 0.5 ? spk : dot);
        }
        for (i = 0; i < w.craters.length; i++) {
            var cr = w.craters[i];
            ell(ctx, cr.x, cr.y, cr.rx + 1, cr.ry + 1, css(lit([226, 234, 250], P)));
            ell(ctx, cr.x, cr.y + 1, cr.rx, cr.ry, css(lit([118, 132, 172], P)));
            ell(ctx, cr.x + 1, cr.y + 1, Math.max(1, cr.rx - 2), Math.max(1, cr.ry - 1), css(lit([150, 164, 200], P)));
        }
        var cdark = css(lit([60, 120, 196], P)), clight = css(lit([140, 200, 246], P));
        for (i = 0; i < w.cracks.length; i++)
            for (k = 0; k < w.cracks[i].length; k++) {
                var cp = w.cracks[i][k];
                rect(ctx, cp[0], cp[1], 1, 1, cdark);
                if (k % 3 !== 1) rect(ctx, cp[0], cp[1] + 1, 1, 1, clight);
            }
        for (i = 0; i < w.geysers.length; i++) {
            var g = w.geysers[i];
            ell(ctx, g.x, g.y, 4, 1, css(lit([232, 240, 255], P)));
            rect(ctx, g.x - 1, g.y, 3, 1, css(lit([40, 90, 160], P)));
        }

        // Suelo de enfrente: regolito helado con piedritas, huellas y el camino del rover.
        for (y = yB; y < H; y++) rect(ctx, 0, y, W, 1, css(lit(mix([150, 160, 192], [104, 112, 146], (y - yB) / (H - yB)), P)));
        var peb = css(lit([86, 92, 122], P)), pebL = css(lit([206, 214, 236], P));
        for (i = 0; i < w.pebbles.length; i++) {
            var pb = w.pebbles[i];
            rect(ctx, pb.x, pb.y, pb.r, 1, peb);
            rect(ctx, pb.x, pb.y - 1, 1, 1, pebL);
        }
        var trk = css(lit([112, 120, 152], P));
        ctx.fillStyle = trk;
        for (x = 0; x < W; x++) {
            ctx.fillRect(x, yB + 6, 1, 1); ctx.fillRect(x, yB + 9, 1, 1);
            if (x % 3 === 0) { ctx.fillRect(x, yB + 5, 1, 1); ctx.fillRect(x, yB + 10, 1, 1); }
        }

        // Tubos que unen las estructuras de la base.
        var tube = C(METAL_D, P), tubeL = C(METAL, P);
        for (i = 0; i + 1 < w.props.length; i++) {
            var a = w.props[i], b = w.props[i + 1];
            if (!BUILD[a.kind] || !BUILD[b.kind] || a.kind === "pad" || b.kind === "pad" || b.x - (a.x + a.w) > 12) continue;
            rect(ctx, a.x + a.w - 2, yB - 6, b.x - a.x - a.w + 4, 3, tube);
            rect(ctx, a.x + a.w - 2, yB - 6, b.x - a.x - a.w + 4, 1, tubeL);
        }
        for (i = 0; i < w.props.length; i++) drawSatProp(ctx, w, w.props[i], P, nk, hour);
        // Ventanas de los módulos según la hora.
        for (i = 0; i < w.wins.length; i++) {
            var wn = w.wins[i], on = nk > 0.3 && hash2(wn.seed, Math.floor(hour * 2)) < occupancy(hour) + 0.2;
            rect(ctx, wn.x, wn.y, 2, 2, on ? "#ffd890" : css(mix(lit([60, 80, 120], P), P.hor, 0.3)));
            if (on) rect(ctx, wn.x, wn.y, 1, 1, "#fff2c8");
        }
    }

    function drawSatProp(ctx, w, p, P, nk, hour) {
        var yB = w.yB, x = p.x, cx = p.x + Math.floor(p.w / 2), k, r, y;
        var metal = C(METAL, P), metalD = C(METAL_D, P), metalL = C([236, 238, 244], P);
        if (p.kind === "dome") {
            var R0 = p.r, yb = yB - 3;
            rect(ctx, x, yb, p.w, 3, metalD); rect(ctx, x, yb, p.w, 1, metal);
            for (var dy = 0; dy < R0; dy++) {
                var hw = Math.floor(Math.sqrt(R0 * R0 - dy * dy));
                y = yb - 1 - dy;
                var u = dy / R0;
                var glass = nk > 0.3 ? css(mix([255, 212, 150], [130, 96, 110], u * 0.8))
                    : css(mix(lit([116, 170, 150], P), mix(lit([170, 200, 236], P), [14, 18, 40], 0.35), u));
                rect(ctx, cx - hw, y, hw * 2 + 1, 1, glass);
            }
            // Árboles del invernadero dentro del domo.
            var leaf = nk > 0.3 ? css([60, 70, 60]) : C([60, 140, 84], P), leafL = nk > 0.3 ? css([90, 96, 70]) : C([110, 186, 110], P);
            for (k = 0; k < p.trees.length; k++) {
                var tr = p.trees[k], tx = cx + tr.dx, ty = yb - 1 - tr.h;
                rect(ctx, tx, ty, 1, tr.h, nk > 0.3 ? "#3a3230" : C([110, 80, 60], P));
                disc(ctx, tx, ty, tr.r, leaf);
                disc(ctx, tx - 1, ty - 1, Math.max(1, tr.r - 2), leafL);
            }
            // Armazón: paralelos y meridianos.
            for (dy = 0; dy < R0; dy++) {
                var hw2 = Math.floor(Math.sqrt(R0 * R0 - dy * dy));
                y = yb - 1 - dy;
                if (dy % 4 === 3) rect(ctx, cx - hw2, y, hw2 * 2 + 1, 1, metal);
                else {
                    ctx.fillStyle = metal;
                    for (var m = -2; m <= 2; m++) ctx.fillRect(cx + Math.round(hw2 * m / 3), y, 1, 1);
                }
                rect(ctx, cx - hw2, y, 1, 1, metalD); rect(ctx, cx + hw2, y, 1, 1, metalD);
            }
            if (nk < 0.5) {
                ctx.globalAlpha = 0.45;
                for (dy = Math.round(R0 * 0.35); dy < Math.round(R0 * 0.85); dy++) rect(ctx, cx - Math.round(R0 * 0.55) + Math.round(dy * 0.25), yb - 1 - dy, 1, 1, "#ffffff");
                ctx.globalAlpha = 1;
            }
            rect(ctx, cx - 3, yb - 7, 7, 7, metalD);
            rect(ctx, cx - 2, yb - 6, 5, 6, C([70, 76, 96], P));
            rect(ctx, cx - 1, yb - 5, 3, 2, nk > 0.3 ? "#ffe4a8" : C([120, 160, 200], P));
            rect(ctx, cx, yb - R0 - 2, 1, 2, metal);
        } else if (p.kind === "hab") {
            var y0 = yB - 15, h = 9, st = C(p.stripe, P);
            rect(ctx, x + 3, y0 + h, 1, yB - y0 - h, metalD); rect(ctx, x + p.w - 4, y0 + h, 1, yB - y0 - h, metalD);
            rect(ctx, x + 1, y0, p.w - 2, h, metal);
            rect(ctx, x, y0 + 1, 1, h - 2, metal); rect(ctx, x + p.w - 1, y0 + 1, 1, h - 2, metal);
            rect(ctx, x + 1, y0, p.w - 2, 1, metalL);
            rect(ctx, x + 1, y0 + h - 2, p.w - 2, 2, metalD);
            rect(ctx, x + 1, y0 + h - 3, p.w - 2, 1, st);
            rect(ctx, x + p.w - 5, y0 - 4, 1, 4, metalD);
            rect(ctx, x + 2, y0 + 1, 3, 1, st);
        } else if (p.kind === "solar") {
            var cell = lit(PANEL, P), refl = mix(cell, P.hor, 0.5);
            for (k = 0; k < p.n; k++) {
                var x0 = x + k * 8;
                rect(ctx, x0 + 3, yB - 5, 1, 5, metalD);
                for (r = 0; r < 4; r++) {
                    var rc = r === 0 ? refl : cell;
                    rect(ctx, x0 + (r >> 1), yB - 9 + r, 7, 1, css(rc));
                    ctx.fillStyle = css(mul(cell, 0.6));
                    for (var gx = 2; gx < 7; gx += 2) ctx.fillRect(x0 + (r >> 1) + gx, yB - 9 + r, 1, 1);
                }
                rect(ctx, x0 + 1, yB - 5, 7, 1, metal);
            }
        } else if (p.kind === "tower") {
            var tt = yB - p.h;
            rect(ctx, cx - 2, tt, 1, p.h, metalD); rect(ctx, cx + 2, tt, 1, p.h, metalD);
            ctx.fillStyle = metal;
            for (y = tt; y < yB; y++) { var q = (y - tt) % 6; ctx.fillRect(cx - 2 + Math.min(4, q), y, 1, 1); ctx.fillRect(cx + 2 - Math.min(4, q), y, 1, 1); }
            rect(ctx, cx - 3, tt, 7, 1, metal);
            ell(ctx, cx - 1, tt - 2, 3, 1, metalL);
            rect(ctx, cx, tt - 3, 1, 3, metal);
        } else if (p.kind === "tanks") {
            for (k = 0; k < 2; k++) {
                var tx2 = x + 4 + k * 8;
                rect(ctx, tx2 - 3, yB - 5, 1, 5, metalD); rect(ctx, tx2 + 3, yB - 5, 1, 5, metalD);
                disc(ctx, tx2, yB - 10, 4.5, C(k ? [230, 230, 236] : [226, 120, 50], P));
                disc(ctx, tx2 - 1, yB - 11, 2, C(k ? [250, 250, 255] : [244, 170, 100], P));
                rect(ctx, tx2 - 4, yB - 9, 9, 1, C(k ? [170, 170, 180] : [170, 80, 40], P));
            }
        } else if (p.kind === "green") {
            rect(ctx, x, yB - 2, p.w, 2, metalD);
            for (r = 0; r < 8; r++) {
                var gw = Math.floor(Math.sqrt(64 - r * r));
                rect(ctx, cx - gw, yB - 3 - r, gw * 2 + 1, 1, nk > 0.3 ? css(mix([200, 80, 190], [90, 40, 100], r / 8)) : C(mix([100, 180, 110], [170, 200, 230], r / 8), P));
            }
            ctx.fillStyle = nk > 0.3 ? "#5a2a5a" : C([60, 130, 70], P);
            for (k = -5; k <= 5; k += 2) ctx.fillRect(cx + k, yB - 5 - (k & 2 ? 1 : 0), 1, 3);
            ctx.fillStyle = metal;
            for (r = 1; r < 8; r += 3) { var gw2 = Math.floor(Math.sqrt(64 - r * r)); ctx.fillRect(cx - gw2, yB - 3 - r, gw2 * 2 + 1, 1); }
            ctx.fillRect(cx, yB - 10, 1, 8);
        } else if (p.kind === "crates") {
            for (k = 0; k < 3; k++) {
                var bx = x + (k === 2 ? 2 : k * 5), by = k === 2 ? yB - 9 : yB - 4, bc = lit(p.cols[k], P);
                rect(ctx, bx, by, 5, 4, css(bc));
                rect(ctx, bx, by, 5, 1, css(mix(bc, [255, 255, 255], 0.25)));
                rect(ctx, bx + 2, by + 1, 1, 3, css(mul(bc, 0.7)));
            }
        } else if (p.kind === "dish") {
            rect(ctx, cx - 3, yB - 2, 7, 2, metalD);
            rect(ctx, cx, yB - 10, 1, 8, metal);
        } else if (p.kind === "lamp") {
            rect(ctx, x + 1, yB - 13, 1, 13, metalD);
            rect(ctx, x, yB - 14, 3, 1, metal);
        } else if (p.kind === "pad") {
            ell(ctx, cx, yB - 1, 19, 3, metalD);
            ell(ctx, cx, yB - 2, 17, 2, C([160, 166, 184], P));
            ctx.fillStyle = C([236, 190, 60], P);
            ctx.fillRect(cx - 4, yB - 2, 9, 1); ctx.fillRect(cx - 4, yB - 3, 1, 3); ctx.fillRect(cx + 4, yB - 3, 1, 3);
        } else if (p.kind === "rocks") {
            for (k = 0; k < p.rocks.length; k++) {
                var rk = p.rocks[k];
                ell(ctx, x + rk.dx, yB - rk.r + 1, rk.r + 1, rk.r, C([120, 134, 172], P));
                ell(ctx, x + rk.dx - 1, yB - rk.r, rk.r, Math.max(1, rk.r - 1), C([200, 212, 238], P));
                rect(ctx, x + rk.dx - rk.r + 1, yB - rk.r * 2 + 1, 2, 1, C([246, 250, 255], P));
            }
        } else {
            // Aguja de hielo: cara clara y cara en sombra.
            var light = C([214, 232, 252], P), shade = C([120, 156, 210], P);
            for (r = 0; r < p.h; r++) {
                var hw3 = Math.floor((r + 1) * (p.w / 2) / p.h);
                rect(ctx, cx - hw3, yB - p.h + r, hw3 + 1, 1, light);
                rect(ctx, cx + 1, yB - p.h + r, hw3, 1, shade);
            }
            rect(ctx, cx, yB - p.h, 1, 2, "#ffffff");
        }
    }

    // Primer plano: bloques de hielo en las orillas de abajo.
    function drawSaturnoFront(ctx, w, P) {
        var H = w.H, dark = C([92, 104, 142], P), mid = C([150, 166, 204], P), hi = C([226, 236, 252], P);
        for (var i = 0; i < w.rocksFront.length; i++) {
            var r = w.rocksFront[i];
            ell(ctx, r.x, H + 1, r.r + 2, r.r, dark);
            ell(ctx, r.x - 1, H, r.r, r.r - 1, mid);
            rect(ctx, r.x - r.r + 1, H - r.r + 1, 3, 1, hi);
        }
    }

    // Capa ambiental (4 fps): luces de la base, antenas que giran, escarcha que destella, estrellas.
    // Lunas de Saturno en órbita inclinada como el anillo; detrás del planeta no se ven y bajo la
    // silueta de los riscos tampoco.
    function drawSatMoons(ctx, w, P, t) {
        var S = w.sat, L = sunDir(P.hour), ct = Math.cos(S.tilt), st = Math.sin(S.tilt);
        for (var i = 0; i < w.moons.length; i++) {
            var m = w.moons[i], o = m.orb, th = o.ph + t * Math.PI * 2 / o.per;
            var ox = o.a * Math.cos(th), oy = o.b * Math.sin(th);
            var x = Math.round(S.x + ox * ct - oy * st), y = Math.round(S.y + ox * st + oy * ct);
            var dx = x - S.x, dy = y - S.y;
            if (Math.sin(th) < 0 && dx * dx + dy * dy < (S.r + m.r) * (S.r + m.r)) continue;
            if (x < -4 || x > w.W + 4 || y >= w.sky[clamp(x, 0, w.W - 1)] - m.r) continue;
            m.x = x; m.y = y;
            if (m.haze) { ctx.globalAlpha = 0.3; disc(ctx, x, y, m.r + 1, css(mix(m.col, [255, 220, 170], 0.3))); ctx.globalAlpha = 1; }
            disc(ctx, x, y, m.r, css(mul(m.col, 0.35)));
            disc(ctx, x + Math.round(L[0] * m.r * 0.5), y, Math.max(1, m.r - 0.5), css(m.col));
        }
    }

    function drawSaturnoAmbient(ctx, w, P, t) {
        var i, nk = nightK(P), tick = Math.floor(t * 4), blink = w.cvBlink > 0, L = w.lander;
        twinkle(ctx, w, t, 0.5 + 0.5 * nk);
        drawSatMoons(ctx, w, P, t);
        if (nk < 0.5) {
            // Destellos de escarcha al sol.
            for (i = 0; i < 18; i++) {
                if (hash2(i, tick) > 0.35) continue;
                var fx = Math.floor(hash2(i, Math.floor(t / 2) + 40) * w.W), fy = w.yH + 1 + Math.floor(hash2(i, Math.floor(t / 2) + 41) * (w.yB - w.yH - 2));
                rect(ctx, fx, fy, 1, 1, "#ffffff");
            }
        }
        for (i = 0; i < w.lights.length; i++) {
            var l = w.lights[i], on, a = 1;
            if (l.mode === "blink") on = OPT.noFlash || ((t + l.ph) % 2) < 0.45;
            else if (l.mode === "chase") {
                // Se encienden al oscurecer, uno tras otro, y un pulso corre por los paneles.
                on = hash2(l.i, 7) < nk * 1.3;
                if (on && !OPT.noFlash && (tick - l.i) % 8 !== 0) a = 0.55;
            } else if (l.mode === "pad") {
                on = L.state !== "parked" ? (OPT.noFlash || (tick + l.i) % 4 < 2) : nk > 0.3;
                a = L.state !== "parked" ? 1 : 0.6;
            } else on = nk > 0.3 && hash2(i, 3) < nk * 1.4;
            if (blink) { on = OPT.noFlash || (tick + i) % 2 === 0; a = 1; }
            if (!on) continue;
            if (nk > 0.3 || blink) {
                ctx.globalAlpha = (l.mode === "lamp" ? 0.18 : 0.28) * a;
                if (l.mode === "lamp") { rect(ctx, l.x - 4, l.y + 1, 9, 2, css(l.col)); ctx.globalAlpha *= 0.6; rect(ctx, l.x - 6, w.yB - 1, 13, 2, css(l.col)); }
                else if (l.mode === "grow") ell(ctx, l.x, l.y - 3, 9, 5, css(l.col));
                else rect(ctx, l.x - 1, l.y - 1, 3, 3, css(l.col));
            }
            ctx.globalAlpha = a;
            if (l.mode !== "grow") rect(ctx, l.x, l.y, 1, 1, css(mix(l.col, [255, 255, 255], 0.35)));
            ctx.globalAlpha = 1;
        }
        // Antenas parabólicas que giran despacio.
        var metal = C(METAL, P), metalD = C(METAL_D, P);
        for (i = 0; i < w.dishes.length; i++) {
            var D = w.dishes[i], f = Math.floor(t / 1.5 + D.ph) % 6, o = [-3, -2, 0, 2, 3, 0][f];
            if (o === 0 && f === 2) { rect(ctx, D.x - 4, D.y - 2, 9, 1, metal); rect(ctx, D.x - 3, D.y - 1, 7, 1, metalD); rect(ctx, D.x, D.y - 4, 1, 2, metal); }
            else if (o === 0) { rect(ctx, D.x - 1, D.y - 5, 3, 6, metalD); rect(ctx, D.x, D.y - 5, 1, 6, metal); }
            else {
                var s = o > 0 ? 1 : -1, wd = Math.abs(o) + 2;
                for (var k = 0; k < 6; k++) rect(ctx, D.x + (s > 0 ? 0 : -wd + 1) + (k < 3 ? 0 : 0), D.y - 5 + k, wd - (k === 0 || k === 5 ? 1 : 0), 1, k < 3 ? metal : metalD);
                rect(ctx, D.x + s * (wd + 1), D.y - 3, 1, 1, metal);
            }
        }
        if (blink) {
            for (i = 0; i < w.wins.length; i++) if (OPT.noFlash || (tick + i) % 2) rect(ctx, w.wins[i].x, w.wins[i].y, 2, 2, "#fff0b0");
        }
    }

    function eruptGeyser(g, power) {
        g.state = "erupt";
        g.tm = 6 + Math.random() * 6;
        g.power = power;
    }

    function spawnFreighter(w, R, y, big) {
        var d = R() < 0.5 ? 1 : -1, far = !big && R() < 0.45;
        w.freighters.push({ x: d > 0 ? -16 : w.W + 16, y: y === undefined ? Math.round(6 + R() * w.yH * 0.55) : y, dir: d,
            sp: far ? 5 + R() * 4 : 16 + R() * 14, far: far, cols: [pick(R, SUIT_STRIPES), pick(R, SUIT_STRIPES), [200, 200, 210]], ph: R() * 6 });
    }

    function stepSaturno(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i, j;
        spaceCalm(w);
        stepAstros(w, dt, hour, Math.round((2 + 3 * busy(hour)) * Math.max(1, W / 480)), R);
        if (w.cvBlink > 0) w.cvBlink -= dt;

        // Géiseres: chorros de cristales de hielo con poca gravedad.
        var G = 26;
        for (i = 0; i < w.geysers.length; i++) {
            var g = w.geysers[i];
            g.tm -= dt;
            if (g.state === "idle") { if (g.tm <= 0) eruptGeyser(g, 0.8 + R() * 0.4); }
            else {
                var v0 = Math.sqrt(2 * G * g.h * g.power);
                g.acc += dt * 46 * g.power;
                while (g.acc >= 1 && g.parts.length < 320) {
                    g.acc -= 1;
                    g.parts.push({ x: g.x + (R() - 0.5) * 2, y: g.y - 1, vx: (R() - 0.5) * 9 * g.power, vy: -v0 * (0.7 + R() * 0.35), life: 0, max: 3 + R() * 3 });
                }
                if (g.tm <= 0) { g.state = "idle"; g.tm = 14 + R() * 26; g.acc = 0; }
            }
            for (j = g.parts.length - 1; j >= 0; j--) {
                var p = g.parts[j];
                p.vy += G * dt; p.vx *= Math.pow(0.7, dt);
                p.x += (p.vx + 1.5) * dt; p.y += p.vy * dt; p.life += dt;
                if (p.life > p.max || p.y > g.y + 1) g.parts.splice(j, 1);
            }
        }

        // Rover: avanza, se detiene a tomar muestras y sigue.
        var rover = null;
        for (i = 0; i < w.cars.length; i++) if (w.cars[i].kind === "cvRover") rover = w.cars[i];
        if (!rover) {
            T.rover -= dt;
            if (T.rover <= 0) {
                T.rover = 20 + R() * 40;
                var rd = R() < 0.5 ? 1 : -1;
                w.cars.push({ kind: "cvRover", x: rd > 0 ? -16 : W + 16, y: w.yB + 9, dir: rd, speed: 6, base: 5 + R() * 3, ph: 0, stopT: 0, next: 4 + R() * 10, flash: 0 });
            }
        } else {
            rover.ph += dt;
            if (rover.flash > 0) rover.flash -= dt;
            if (rover.stopT > 0) { rover.stopT -= dt; rover.speed = 0; }
            else {
                rover.speed = rover.base;
                rover.next -= dt;
                if (rover.next <= 0 && rover.x > 20 && rover.x < W - 20) { rover.stopT = 4 + R() * 4; rover.next = 10 + R() * 14; }
            }
        }

        // Módulo de descenso: despega, se va, vuelve y aterriza en la plataforma.
        var L = w.lander;
        L.tm -= dt;
        if (L.state === "parked") { L.flame = 0; if (L.tm <= 0) { L.state = "ignite"; L.tm = 2; } }
        else if (L.state === "ignite") { L.flame = Math.min(1, L.flame + dt); if (L.tm <= 0) { L.state = "up"; L.vy = 2; } }
        else if (L.state === "up") {
            L.vy += 14 * dt; L.alt += L.vy * dt; L.x += L.vy * 0.08 * dt * (L.drift || 1);
            if (w.yB - L.alt < -24) { L.state = "away"; L.tm = 20 + R() * 40; L.flame = 0; }
        } else if (L.state === "away") {
            if (L.tm <= 0) { L.state = "down"; L.alt = w.yB + 20; L.x = w.pad.x + (R() - 0.5) * 30; L.flame = 1; L.drift = R() < 0.5 ? 1 : -1; }
        } else if (L.state === "down") {
            var vd = Math.max(5, L.alt * 0.45);
            L.alt -= vd * dt;
            L.x += (w.pad.x - L.x) * Math.min(1, dt * 0.6);
            if (L.alt <= 0) { L.alt = 0; L.x = w.pad.x; L.state = "parked"; L.tm = 40 + R() * 60; }
        }

        // Cargueros que cruzan el cielo.
        T.freighter -= dt;
        if (T.freighter <= 0) { T.freighter = 14 + R() * 30; spawnFreighter(w, R); }
        for (i = w.freighters.length - 1; i >= 0; i--) {
            var f = w.freighters[i];
            f.x += f.dir * f.sp * dt; f.ph += dt;
            if (f.x < -30 || f.x > W + 30) w.freighters.splice(i, 1);
        }
        stepClock(w, dt, R, [[110, 230, 255], [255, 190, 90]]);
    }

    function drawFreighter(ctx, f, P, t) {
        var x = Math.round(f.x), y = Math.round(f.y + Math.sin(f.ph * 0.6)), d = f.dir, blink = Math.floor(t * 2 + f.ph) % 2 === 0;
        if (f.far) {
            rect(ctx, x - 1, y, 3, 1, C([170, 176, 196], P));
            ctx.globalAlpha = 0.4; rect(ctx, x - d * 5 - (d > 0 ? 0 : -1), y, 4, 1, "#9fdcff"); ctx.globalAlpha = 1;
            if (blink) rect(ctx, x + d, y - 1, 1, 1, "#ff5050");
            return;
        }
        var hull = lit([190, 196, 212], P);
        rect(ctx, x - 11, y - 1, 22, 3, css(hull));
        rect(ctx, x - 11, y - 1, 22, 1, css(mix(hull, [255, 255, 255], 0.3)));
        rect(ctx, x - 9, y + 2, 18, 1, css(mul(hull, 0.65)));
        for (var k = 0; k < 4; k++) rect(ctx, x - 8 + k * 4, y - 3, 3, 2, C(f.cols[k % 3], P));
        var nose = d > 0 ? x + 11 : x - 12;
        rect(ctx, nose, y, 1, 2, css(hull));
        rect(ctx, d > 0 ? x + 8 : x - 10, y, 2, 1, "#8fe0ff");
        var tail = d > 0 ? x - 12 : x + 11;
        rect(ctx, tail, y - 1, 1, 3, Math.floor(t * 8) % 2 ? "#9ff0ff" : "#ffffff");
        ctx.globalAlpha = 0.3; rect(ctx, d > 0 ? tail - 8 : tail + 1, y, 8, 1, "#9ff0ff"); ctx.globalAlpha = 1;
        rect(ctx, d > 0 ? x + 10 : x - 11, y - 2, 1, 1, blink ? "#50ff70" : C([60, 80, 60], P));
        rect(ctx, d > 0 ? x - 11 : x + 10, y - 2, 1, 1, blink ? "#ff4050" : C([80, 60, 60], P));
    }

    var LANDER = ["....ccc....", "...wwwww...", "..wwwwwww..", "..wsswssw..", "..wwwwwww..", ".kwwwwwwwk.", ".k.mmmmm.k.", "k...mmm...k", "k.........k"];
    var LANDER_PAL = { c: [120, 210, 250], w: [226, 228, 236], s: [60, 70, 100], k: [150, 156, 172], m: [80, 84, 100] };
    function drawLander(ctx, w, P, t) {
        var L = w.lander;
        if (L.state === "away") return;
        var x = Math.round(L.x) - 5, yb = w.yB - 2 - Math.round(L.alt), y = yb - 8, nk = nightK(P);
        // Polvo en la plataforma cuando el motor está cerca del piso.
        if (L.flame > 0 && L.alt < 24) {
            var k = (1 - L.alt / 24) * L.flame;
            for (var i = 0; i < 8; i++) {
                var sp = ((t * 1.7 + i / 8) % 1);
                ctx.globalAlpha = 0.35 * k * (1 - sp);
                ell(ctx, L.x + (i % 2 ? 1 : -1) * (4 + sp * 20), w.yB - 2 - sp * 4, 2 + sp * 4, 1 + sp * 2, C([210, 220, 240], P));
            }
            ctx.globalAlpha = 1;
        }
        if (L.flame > 0) {
            var fl = Math.round(3 + L.flame * 5 + hash2(Math.floor(t * 12), 3) * 3);
            ctx.globalAlpha = 0.35; rect(ctx, x + 3, yb + 1, 5, fl + 2, "#9fdcff"); ctx.globalAlpha = 1;
            rect(ctx, x + 4, yb, 3, fl, "#8fd8ff");
            rect(ctx, x + 5, yb, 1, fl + 1, "#ffffff");
            if (nk > 0.3) { ctx.globalAlpha = 0.2; disc(ctx, x + 5, yb + 3, 8, "#bfeaff"); ctx.globalAlpha = 1; }
        }
        sprite2(ctx, LANDER, x, y, false, LANDER_PAL, P, { c: 1 }, nk);
        if (Math.floor(t * 2) % 2 === 0) { rect(ctx, x, y + 7, 1, 1, "#ff4050"); rect(ctx, x + 10, y + 7, 1, 1, "#50ff70"); }
    }

    function drawSaturnoLife(ctx, w, P, t) {
        var i, j, nk = nightK(P);
        for (i = 0; i < w.freighters.length; i++) drawFreighter(ctx, w.freighters[i], P, t);
        drawClock(ctx, w, P, t);
        // Géiseres (tapados por las estructuras que tienen delante).
        var hi = css(mix(lit([240, 248, 255], P), [255, 255, 255], 0.3)), lo = css(lit([170, 200, 240], P));
        for (i = 0; i < w.geysers.length; i++) {
            var g = w.geysers[i];
            for (j = 0; j < g.parts.length; j++) {
                var p = g.parts[j], X = Math.round(p.x), Y = Math.round(p.y);
                if (X < 0 || X >= w.W || Y >= w.occ[X]) continue;
                ctx.globalAlpha = clamp((1 - p.life / p.max) * 1.2, 0, 0.9);
                ctx.fillStyle = p.life < 0.8 ? hi : lo;
                ctx.fillRect(X, Y, 1, 1);
            }
            if (g.state === "erupt") {
                ctx.globalAlpha = 0.5;
                ell(ctx, g.x + Math.round(Math.sin(t * 7) * 0.6), g.y - 2, 3 + Math.round(hash2(i, Math.floor(t * 8)) * 2), 2, hi);
            } else {
                // Vapor tenue mientras espera.
                for (j = 0; j < 3; j++) {
                    var age = (t * 0.4 + j / 3) % 1;
                    ctx.globalAlpha = 0.3 * (1 - age);
                    rect(ctx, g.x + Math.round(Math.sin(t + j * 2) * age * 2), g.y - 2 - Math.round(age * 8), 1, 1, hi);
                }
            }
            ctx.globalAlpha = 1;
        }
        drawLander(ctx, w, P, t);
    }

    // Rover de seis ruedas (mira a la derecha): mástil con cámara, panel solar y brazo para muestras.
    function drawRover(ctx, car, P) {
        var d = car.dir, x = Math.round(car.x), y = car.y, nk = nightK(P), moving = car.speed > 0;
        function bx(o, len) { return d > 0 ? x + o : x - o - len + 1; }
        var body = C([230, 230, 236], P), foil = C([214, 170, 70], P), dark = C([70, 72, 86], P), metal = C(METAL_D, P);
        if (moving) {
            ctx.globalAlpha = 0.3;
            for (var k = 0; k < 3; k++) rect(ctx, bx(-11 - k * 3, 2), y - 2 - (Math.floor(car.ph * 6 + k) % 2), 2, 1, C([210, 220, 240], P));
            ctx.globalAlpha = 1;
        }
        rect(ctx, bx(-8, 17), y - 4, 17, 1, metal);
        var wr = Math.floor(car.ph * (moving ? 6 : 0)) % 2;
        for (k = -1; k <= 1; k++) {
            disc(ctx, bx(k * 7, 1), y - 2, 1.6, dark);
            rect(ctx, bx(k * 7 + (wr ? 1 : -1), 1), y - 2, 1, 1, metal);
        }
        rect(ctx, bx(-7, 15), y - 8, 15, 4, body);
        rect(ctx, bx(-7, 15), y - 5, 15, 1, foil);
        rect(ctx, bx(-9, 19), y - 9, 19, 1, C(PANEL, P));
        rect(ctx, bx(5, 1), y - 15, 1, 6, metal);
        rect(ctx, bx(4, 3), y - 16, 3, 2, body);
        rect(ctx, bx(6, 1), y - 16, 1, 1, dark);
        rect(ctx, bx(-6, 1), y - 13, 1, 4, metal);
        rect(ctx, bx(-8, 4), y - 13, 4, 1, body);
        // Brazo con taladro cuando se detiene.
        if (!moving) {
            rect(ctx, bx(8, 3), y - 6, 3, 1, metal);
            rect(ctx, bx(10, 1), y - 5, 1, 4, metal);
            if (Math.floor(car.ph * 8) % 2) rect(ctx, bx(10, 1), y - 1, 1, 1, "#fff4a0");
        }
        if (nk > 0.3) {
            rect(ctx, bx(8, 1), y - 7, 1, 1, "#fff4d0");
            ctx.globalAlpha = 0.18 * nk;
            for (k = 0; k < 14; k++) rect(ctx, bx(9 + k, 1), y - 7 + Math.round(k * 0.35), 1, 1 + Math.round(k * 0.3), "#fff4d0");
            ctx.globalAlpha = 1;
        }
        if (Math.floor(car.ph * 1.5) % 2 === 0 || OPT.noFlash) rect(ctx, bx(-8, 1), y - 14, 1, 1, "#ff5050");
        if (car.flash > 0 && !OPT.noFlash) { ctx.globalAlpha = 0.6; rect(ctx, bx(3, 5), y - 18, 5, 4, "#ffffff"); ctx.globalAlpha = 1; }
    }

    function pokeSaturno(w, x, y) {
        var R = Math.random, i;
        var c = hitCritter(w, x, y, "cvAstro", 5, 14);
        if (c) { c.wave = 2; c.hop = 0.8; return "astronaut"; }
        for (i = 0; i < w.cars.length; i++) {
            var v = w.cars[i];
            if (v.kind === "cvRover" && Math.abs(x - v.x) < 11 && y > v.y - 17 && y < v.y + 2) { v.stopT = 4; v.flash = 0.35; return "rover"; }
        }
        var L = w.lander;
        if (Math.abs(x - w.pad.x) < 20 && y > w.yB - 16 && y < w.yB + 3 && L.state === "parked") { L.state = "ignite"; L.tm = 1.5; return "lander"; }
        if (L.state === "away" && Math.abs(x - w.pad.x) < 20 && y > w.yB - 16 && y < w.yB + 3) { L.tm = 0; return "lander"; }
        for (i = 0; i < w.geysers.length; i++) {
            var g = w.geysers[i];
            if (Math.abs(x - g.x) < 8 && y < g.y + 4 && y > g.y - g.h - 10) { eruptGeyser(g, g.state === "erupt" ? 1.5 : 1.25); return "geyser"; }
        }
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y >= w.occ[sx] && y <= w.yB) { w.cvBlink = 3; return "base"; }
        if (y < w.sky[sx]) {
            if (R() < 0.55) meteorAt(w, x, y, R);
            else spawnFreighter(w, R, Math.round(y), true);
            return "sky";
        }
        return null;
    }

    CRITTERS.cvAstro = drawAstro;
    VEHICLES.cvRover = drawRover;
    SCENES.saturno = { create: createSaturno, draw: drawSaturno, front: drawSaturnoFront, ambient: drawSaturnoAmbient,
        step: stepSaturno, life: drawSaturnoLife, tint: tintSaturno, poke: pokeSaturno };

    // =====================================================================================
    // ---------- escena: Nebulosa Violeta (nebulosa) ----------
    // Valle alienígena bioluminiscente con un observatorio de cúpula telescópica en el centro,
    // montañas de cristal violeta, cristales gigantes, islas flotantes con cascadas de luz,
    // hongos gigantes bioluminiscentes y una gran nebulosa pixel art con galaxia y dos lunas.
    // Astronautas y criaturas alienígenas caminan por el valle; medusas flotan, mantas cósmicas
    // planean y satélites junto con la nave-reloj cruzan la nebulosa.

    var NEB_MAG = [[70, 30, 110], [138, 48, 162], [216, 78, 180], [250, 146, 204], [255, 220, 242]];
    var NEB_CYN = [[24, 84, 128], [44, 152, 186], [110, 220, 224], [210, 255, 250]];
    var SHROOM_COLS = [[250, 110, 190], [120, 240, 230], [150, 130, 255], [250, 170, 90]];
    var CRYS_COLS = [[110, 240, 230], [240, 120, 220], [170, 160, 255]];
    var ALIEN_COLS = [[126, 236, 228], [246, 132, 214], [176, 156, 255], [140, 242, 184]];

    function createNebulosa(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y, k;
        var w = baseWorld(W, H, opts, "nebulosa");
        w.hero = Math.round(W * 0.5);
        w.crowd = 1e-9;
        w.rainChance = 0.08;
        w.yH = Math.round(H * 0.62);
        w.yB = Math.round(H * 0.78);
        w.base = w.yW = w.axis = w.yH;
        w.yP = w.ground = w.yB;

        // Precalcula la nebulosa en grilla pixel art con tramado Bayer (escala proporcional a H).
        w.nebSeed = ri(R, 1, 999);
        var gs = H >= 420 ? 2 : 1, gw = Math.ceil(W / gs), gh = Math.ceil((w.yH + 2) / gs);
        var grid = new Array(gw * gh), sc = 270 / H;
        for (var gy = 0; gy < gh; gy++) {
            var py = gy * gs, v = py / Math.max(1, w.yH), ny = py * sc;
            for (var gx = 0; gx < gw; gx++) {
                var px0 = gx * gs, u = px0 / Math.max(1, W), nx = px0 * sc;
                var diag = Math.abs((u - 0.5) * 0.75 + (v - 0.44) * 0.95);
                var n = fbm(nx, ny, 48, w.nebSeed, 3);
                var m = fbm(nx + 180, ny + 40, 38, w.nebSeed + 37, 3);
                var fil = 1 - Math.abs(fbm(nx, ny, 22, w.nebSeed + 71, 2) - 0.5) * 2;
                var a = (n - 0.35) * 2.35 + fil * 0.28 - v * 0.32 - diag * 0.42;
                var b = (m - 0.43) * 2.45 + fil * 0.22 - Math.abs(u - 0.66) * 0.65 - v * 0.22;
                var dv = dith(gx, gy), code = 0;
                if (a >= b && a > 0.06) {
                    var la = clamp(a * 4.4 + dv - 0.45, 0, 4.99);
                    if (a > 0.14 || dv < a * 6.5) code = 1 + Math.floor(la);
                } else if (b > 0.06) {
                    var lb = clamp(b * 3.6 + dv - 0.45, 0, 3.99);
                    if (b > 0.14 || dv < b * 6.5) code = 6 + Math.floor(lb);
                }
                grid[gy * gw + gx] = code;
            }
        }
        w.nebStep = gs; w.nebW = gw; w.nebH = gh; w.nebGrid = grid;

        // Nudos brillantes de la nebulosa que respiran despacio en la capa ambiental.
        w.nebKnots = [];
        for (i = 0; i < Math.round(W / 14); i++) {
            var kx = ri(R, 4, W - 5), ky = ri(R, 4, Math.max(6, w.yH - 12));
            var kc = grid[Math.floor(ky / gs) * gw + Math.floor(kx / gs)];
            if (kc > 0) w.nebKnots.push({ x: kx, y: ky, col: kc <= 5 ? pick(R, [[255, 190, 236], [255, 234, 248]]) : [190, 255, 252], ph: R() * 6 });
        }

        // Galaxia espiral lejana.
        var gax = Math.round(W * (W < H * 1.2 ? 0.78 : 0.84)), gay = Math.round(H * 0.14), gar = Math.max(7, Math.round(H * 0.044));
        var gpts = [];
        for (i = 0; i < 150; i++) {
            var gt = i / 150 * 3.8 * Math.PI;
            for (var arm = 0; arm < 2; arm++) {
                var gr = 1.5 + gt * (gar / 11);
                var gxx = Math.round(gax + Math.cos(gt + arm * Math.PI) * gr);
                var gyy = Math.round(gay + Math.sin(gt + arm * Math.PI) * gr * 0.44);
                if (R() < 0.72) gpts.push([gxx, gyy, gt > 6 ? 0.45 : 0.78]);
            }
        }
        w.galaxy = { x: gax, y: gay, r: gar, pts: gpts };

        // Dos lunas pixel art con cráteres (rosada grande y turquesa pequeña).
        var m1r = clamp(Math.round(H * 0.056), 7, 22), m2r = clamp(Math.round(H * 0.024), 4, 10);
        w.moons = [
            { x: Math.round(W * (W < H * 1.2 ? 0.2 : 0.18)), y: Math.round(H * 0.18), r: m1r, col: [250, 210, 230], sh: [110, 60, 130], sd: ri(R, 1, 99) },
            { x: Math.round(W * (W < H * 1.2 ? 0.34 : 0.27)), y: Math.round(H * 0.29), r: m2r, col: [180, 240, 240], sh: [40, 90, 120], sd: ri(R, 1, 99) }
        ];

        // Cordilleras de cristal violeta y silueta contra el cielo.
        w.ridgeFar = makeRidge(R, W, w.yH, H * 0.21, H * 0.08, Math.round(W / 120) + 2, 0.82, 2.8);
        w.ridge = makeRidge(R, W, w.yH, H * 0.13, H * 0.035, Math.round(W / 72) + 2, 0.7, 2.3);
        w.sky = [];
        for (x = 0; x < W; x++) w.sky.push(Math.min(w.ridgeFar[x], w.ridge[x]));
        genSky(w, R);
        genStars(w, R, w.yH, 92, ["#e8b8ff", "#b8f4ff", "#ffe0f0", "#ffffff"]);

        // Islas flotantes con cascadas de luz (sin tapar las lunas ni la galaxia).
        w.islands = [];
        var iSpecs = W < H * 1.15 ? [[0.22, 0.42, 0.072], [0.78, 0.36, 0.062]]
            : [[0.26, 0.36, 0.076], [0.71, 0.41, 0.064], [0.9, 0.29, 0.044]];
        for (i = 0; i < iSpecs.length; i++) {
            var sp = iSpecs[i], iw = clamp(Math.round(H * sp[2]), 12, 34);
            var ix = Math.round(W * sp[0]), iy = Math.round(H * sp[1]);
            var mini = [];
            for (k = 0; k < Math.max(2, Math.floor(iw / 6)); k++)
                mini.push({ dx: ri(R, -iw + 4, iw - 4), h: ri(R, 4, 8), col: pick(R, [[250, 110, 200], [120, 240, 230]]) });
            w.islands.push({ x: ix, y: iy, iw: iw, wx: ix + Math.round(iw * 0.34), mini: mini, drops: [], acc: 0, burst: 0, sd: ri(R, 1, 99) });
        }

        // Cristales gigantes en las laderas.
        w.crystals = [];
        var nc = Math.max(9, Math.round(W / 38));
        for (i = 0; i < nc; i++) {
            var cx = Math.round((i + 0.15 + R() * 0.7) / nc * W);
            if (Math.abs(cx - w.hero) < Math.max(18, H * 0.09)) continue;
            var base = Math.min(w.yB - 2, w.ridge[clamp(cx, 0, W - 1)] + ri(R, 6, Math.max(8, Math.round(H * 0.12))));
            var ch = ri(R, Math.round(H * 0.08), Math.round(H * 0.2));
            var cw = ri(R, 3, Math.max(4, Math.round(H * 0.028)));
            w.crystals.push({ x: cx, base: base, h: ch, w: cw, tilt: (R() - 0.5) * 0.45, col: pick(R, CRYS_COLS), pulse: 0 });
        }
        w.crystals.sort(function (a, b) { return a.base - b.base; });

        // Observatorio con cúpula telescópica abriéndose en w.hero.
        var or = clamp(Math.round(H * 0.068), 11, 25), obh = Math.max(7, Math.round(or * 0.62));
        var wingDir = R() < 0.5 ? 1 : -1, wingW = Math.round(or * 1.35);
        var obsWins = [];
        var wx0 = wingDir > 0 ? w.hero + or + 2 : w.hero - or - wingW + 1;
        for (k = wx0 + 2; k < wx0 + wingW - 3; k += 4) obsWins.push({ x: k, y: w.yB - Math.round(obh * 0.65), seed: ri(R, 1, 999) });
        for (k = -or + 4; k <= or - 5; k += 5) if (Math.abs(k) > 2) obsWins.push({ x: w.hero + k, y: w.yB - Math.round(obh * 0.62), seed: ri(R, 1, 999) });
        w.obs = { x: w.hero, y: w.yB, r: or, bh: obh, wingDir: wingDir, wingW: wingW, wingX: wx0,
            open: 0.6, target: 0.6, scanT: 0, angle: -0.68, wins: obsWins,
            antX: wingDir > 0 ? wx0 + wingW - 3 : wx0 + 2, antH: Math.round(or * 0.95) };
        w.cvDoor = w.hero;

        // Hongos gigantes bioluminiscentes repartidos por todo el ancho (incluidos los que enmarcan el observatorio).
        w.shrooms = [];
        var excl = or * 1.9;
        var flank = Math.round(or * 2.55);
        var fixedS = [w.hero - flank, w.hero + flank];
        for (i = 0; i < fixedS.length; i++) {
            var fx = clamp(fixedS[i], 10, W - 10);
            w.shrooms.push(makeShroom(R, fx, w.yB + ri(R, -1, 3), Math.round(H * (0.14 + R() * 0.08)), pick(R, SHROOM_COLS)));
        }
        var ns = Math.max(5, Math.round(W / 64));
        for (i = 0; i < ns; i++) {
            var sx = Math.round((i + 0.15 + R() * 0.7) / ns * W);
            if (Math.abs(sx - w.hero) < excl || Math.abs(sx - (w.hero - flank)) < 18 || Math.abs(sx - (w.hero + flank)) < 18) continue;
            w.shrooms.push(makeShroom(R, sx, w.yB + ri(R, -2, 4), Math.round(H * (0.1 + R() * 0.16)), pick(R, SHROOM_COLS)));
        }
        w.shrooms.sort(function (a, b) { return a.y - b.y; });

        // Zarcillos bioluminiscentes y balizas del sendero.
        w.tendrils = [];
        for (i = 0; i < Math.round(W / 32); i++) {
            var tx = ri(R, 4, W - 5);
            if (Math.abs(tx - w.hero) < or + 4) continue;
            w.tendrils.push({ x: tx, y: w.yB + ri(R, 1, 5), h: ri(R, Math.round(H * 0.045), Math.round(H * 0.1)), dir: R() < 0.5 ? 1 : -1, ph: R() * 6 });
        }
        w.nebLights = [];
        for (k = -3; k <= 3; k++) {
            if (k === 0) continue;
            var lx = w.hero + k * Math.round(or * 1.45);
            if (lx > 6 && lx < W - 6) w.nebLights.push({ x: lx, y: w.yB + 2, col: Math.abs(k) % 2 ? [120, 240, 236] : [250, 140, 224], i: k + 3 });
        }

        // Primer plano: mini hongos y brotes de cristal en el borde inferior.
        w.nebFront = [];
        for (x = ri(R, 4, 14); x < W - 4; x += ri(R, 26, 58)) {
            w.nebFront.push({ x: x, kind: R() < 0.55 ? "shroom" : "crystal", h: ri(R, 6, 13), r: ri(R, 4, 8), col: pick(R, SHROOM_COLS) });
        }

        w.lanes = [];
        for (y = w.yB + 10; y < H - 4; y += 7) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        initLife(w, R);
        w.critters = [];
        w.jellies = [];
        w.mantas = [];
        w.spores = [];
        w.nebProbes = [];
        w.cvClock = null;
        w.cvBlink = 0;
        w.timers.cvAstro = 2; w.timers.cvAlien = 1; w.timers.manta = 5; w.timers.nebProbe = 7;
        w.timers.cvClock = 10; w.timers.cvMeteor = 8 + R() * 14;

        // Población inicial para que la escena nazca viva desde el primer segundo.
        var nj = Math.max(5, Math.round(W / 75));
        for (i = 0; i < nj; i++) {
            w.jellies.push({ x: R() * W, y: H * (0.22 + R() * 0.36), vx: (R() < 0.5 ? 1 : -1) * (2.5 + R() * 3.5),
                ph: R() * 6.28, r: ri(R, 3, 5), col: pick(R, [[120, 244, 236], [250, 128, 212], [176, 152, 255]]), glow: 0 });
        }
        spawnAstro(w, R, clamp(w.hero - 12, 10, W - 10), -1);
        spawnAlien(w, R, clamp(w.hero + 22, 10, W - 10), 1);
        if (W > 260) spawnAlien(w, R, Math.round(W * 0.25), 1);
        return w;
    }

    function makeShroom(R, x, y, h, col) {
        var rad = clamp(Math.round(h * 0.36), 6, 26), spots = [];
        for (var i = 0; i < Math.max(3, Math.floor(rad / 3)); i++)
            spots.push({ dx: ri(R, -rad + 3, rad - 3), dy: ri(R, 2, Math.max(3, Math.round(rad * 0.45))) });
        return { x: x, y: y, h: h, rad: rad, col: col, spots: spots, lean: (R() - 0.5) * 4, pulse: 0 };
    }

    function spawnAlien(w, R, x, dir) {
        var L = w.lanes, d = dir || (R() < 0.5 ? 1 : -1);
        var c = { kind: "cvAlien", x: x === undefined ? (d > 0 ? -6 : w.W + 6) : x, y: L[Math.floor(R() * L.length)], dir: d,
            speed: 5 + R() * 3.5, dist: R() * 10, state: "walk", tm: 5 + R() * 9, col: pick(R, ALIEN_COLS), hop: 0, glow: 0, ph: R() * 6 };
        w.critters.push(c);
        return c;
    }

    function drawAlien(ctx, c, P, t) {
        var d = c.dir, nk = nightK(P), walk = c.state === "walk";
        var bob = walk ? Math.round(Math.abs(Math.sin(c.dist * 0.45))) : 0;
        if (c.hop > 0) bob += Math.round(Math.sin(c.hop / 0.7 * Math.PI) * 5);
        var X = Math.round(c.x) - 2, Y = Math.round(c.y) - 9 - bob;
        var base = c.col, body = css(mix(lit(base, P), base, 0.35 + 0.55 * nk + c.glow * 0.4));
        var hi = css(mix(base, [255, 255, 255], 0.5)), dark = css(mul(lit(base, P), 0.58));
        ctx.globalAlpha = 0.25; rect(ctx, X, Math.round(c.y) + 1, 5, 1, "#120824"); ctx.globalAlpha = 1;
        if (nk > 0.25 || c.glow > 0) {
            ctx.globalAlpha = 0.22 * Math.max(nk, c.glow);
            disc(ctx, Math.round(c.x), Y + 3, 5, hi);
            ctx.globalAlpha = 1;
        }
        // Antenas bioluminiscentes que se mecen.
        var sw = Math.round(Math.sin(t * 4 + c.ph));
        px(ctx, X, Y, d, 5, 1, 0, 1, 2, dark); px(ctx, X, Y, d, 5, 3, 0, 1, 2, dark);
        px(ctx, X, Y, d, 5, 1 + sw, -1, 1, 1, hi); px(ctx, X, Y, d, 5, 3 + sw, -1, 1, 1, hi);
        // Cabeza abombada y ojos oscuros con brillo.
        px(ctx, X, Y, d, 5, 1, 2, 3, 1, hi);
        px(ctx, X, Y, d, 5, 0, 3, 5, 2, body);
        px(ctx, X, Y, d, 5, 2, 3, 1, 1, "#120a24"); px(ctx, X, Y, d, 5, 4, 3, 1, 1, "#120a24");
        // Cuerpo y piernas.
        px(ctx, X, Y, d, 5, 1, 5, 3, 3, body);
        px(ctx, X, Y, d, 5, 2, 6, 1, 1, hi);
        var f = Math.floor(c.dist / 2) % 2;
        if (walk && f) { px(ctx, X, Y, d, 5, 0, 8, 1, 2, dark); px(ctx, X, Y, d, 5, 4, 8, 1, 2, dark); }
        else { px(ctx, X, Y, d, 5, 1, 8, 1, 2, dark); px(ctx, X, Y, d, 5, 3, 8, 1, 2, dark); }
    }

    function tintNebulosa(P, w) {
        var n = P.night, r = P.rain || 0;
        var dawn = clamp(1 - Math.abs(P.hour - 6.8) / 2, 0, 1) + clamp(1 - Math.abs(P.hour - 18.2) / 2.2, 0, 1);
        dawn = clamp(dawn, 0, 1);
        P.top = mix(mix([24, 18, 66], [7, 5, 22], n), [34, 16, 62], dawn * 0.45);
        P.mid = mix(mix([54, 36, 108], [22, 12, 54], n), [84, 36, 104], dawn * 0.5);
        P.hor = mix(mix([104, 66, 148], [46, 22, 82], n), [148, 72, 134], dawn * 0.55);
        if (r > 0) {
            P.top = mix(P.top, [22, 18, 42], r * 0.35);
            P.mid = mix(P.mid, [36, 26, 62], r * 0.35);
            P.hor = mix(P.hor, [58, 40, 82], r * 0.35);
        }
        P.cl = mix(P.mid, P.hor, 0.5); P.cs = P.mid;
        P.amb = Math.max(P.amb, 0.44);
    }

    function drawShadedMoon(ctx, m, L) {
        var r = m.r, runs = new Runs(ctx);
        for (var dy = -r; dy <= r; dy++) {
            for (var dx = -r; dx <= r; dx++) {
                var u = dx / r, v = dy / r, d2 = u * u + v * v;
                if (d2 > 1) { runs.put(m.x + dx, m.y + dy, null); continue; }
                var nz = Math.sqrt(Math.max(0, 1 - d2));
                var dot = u * L[0] + v * L[1] + nz * L[2];
                var cr = vnoise(dx + 20, dy + 20, Math.max(2, r * 0.32), m.sd);
                var base = cr > 0.62 ? mix(m.col, m.sh, 0.28) : m.col;
                var lum = clamp(dot * 0.7 + 0.35 + (dith(m.x + dx, m.y + dy) - 0.5) * 0.28, 0, 1);
                var col = lum > 0.66 ? base : (lum > 0.33 ? mix(base, m.sh, 0.5) : m.sh);
                runs.put(m.x + dx, m.y + dy, css(col));
            }
            runs.flush();
        }
    }

    function drawCrystalRidge(ctx, w, P, top, near) {
        var W = w.W, yH = w.yH;
        var c0 = lit(near ? [146, 102, 198] : [102, 70, 152], P);
        if (!near) c0 = mix(c0, P.haze, 0.28);
        var light = css(mix(c0, [224, 186, 255], 0.32)), mid = css(c0), dark = css(mul(c0, 0.64));
        var crest = css(mix(c0, [242, 214, 255], 0.52)), vein = css(mul(c0, 0.78));
        for (var x = 0; x < W; x++) {
            var t0 = top[x], f = top.face[x];
            rect(ctx, x, t0, 1, yH - t0, f > 0 ? light : (f < 0 ? dark : mid));
            if (f >= 0) rect(ctx, x, t0, 1, 1, crest);
            if (hash2(x, near + 17) < 0.24) {
                var vh = Math.max(1, yH - t0 - 3);
                rect(ctx, x, t0 + 2 + Math.floor(hash2(x, near + 23) * vh), 1, 2 + Math.floor(hash2(x, 31) * 3), vein);
            }
        }
    }

    function drawCrystal(ctx, cr, P, nk) {
        var col = mix(lit(cr.col, P), cr.col, 0.35 + 0.55 * nk);
        var cL = css(col), cD = css(mix(col, [40, 18, 76], 0.42)), cHi = css(mix(col, [255, 255, 255], 0.65));
        for (var r = 0; r < cr.h; r++) {
            var u = r / cr.h;
            var cx = Math.round(cr.x + cr.tilt * (cr.h - r));
            var hw = u < 0.2 ? Math.max(1, Math.round(cr.w * (u / 0.2))) : Math.max(1, Math.round(cr.w * (1 - (u - 0.2) * 0.25)));
            var y = cr.base - cr.h + r;
            rect(ctx, cx - hw, y, hw, 1, cL);
            rect(ctx, cx, y, Math.max(1, hw), 1, cD);
            if (r > 1 && r < cr.h - 2) rect(ctx, cx - hw + 1, y, 1, 1, cHi);
        }
        rect(ctx, Math.round(cr.x + cr.tilt * cr.h), cr.base - cr.h, 1, 2, "#ffffff");
    }

    function drawIsland(ctx, isl, P, nk) {
        var iw = isl.iw, ix = isl.x, iy = isl.y;
        var rHi = css(lit([152, 112, 194], P)), rMid = css(lit([108, 74, 150], P)), rDk = css(lit([68, 44, 108], P));
        var runs = new Runs(ctx);
        for (var dy = 0; dy < iw; dy++) {
            var hw = Math.round(iw * Math.pow(1 - dy / iw, 1.25));
            for (var dx = -hw; dx <= hw; dx++) {
                var t = 0.15 + dy / iw * 0.55 + (dx > 0 ? 0.18 : 0) + (dith(ix + dx, iy + dy) - 0.5) * 0.32;
                runs.put(ix + dx, iy + dy, t < 0.4 ? rHi : (t < 0.72 ? rMid : rDk));
            }
            runs.flush();
        }
        ell(ctx, ix, iy, iw + 1, Math.max(2, Math.round(iw * 0.14)), C([56, 176, 138], P));
        ell(ctx, ix - Math.round(iw * 0.18), iy - 1, Math.round(iw * 0.65), Math.max(1, Math.round(iw * 0.1)), css(mix(lit([122, 232, 176], P), [140, 255, 200], 0.25 * nk)));
        for (var k = 0; k < isl.mini.length; k++) {
            var m = isl.mini[k], mx = ix + m.dx, my = iy - 2;
            rect(ctx, mx, my - m.h + 2, 1, m.h - 2, C([210, 196, 232], P));
            ell(ctx, mx, my - m.h + 2, 3, 2, css(mix(lit(m.col, P), m.col, 0.35 + 0.55 * nk)));
        }
        // Nacimiento luminoso de la cascada de luz.
        rect(ctx, isl.wx - 1, iy, 3, 2, css(mix([160, 255, 250], [255, 255, 255], 0.3)));
    }

    function drawShroom(ctx, s, P, nk) {
        var top = s.y - s.h, cx = Math.round(s.x + s.lean);
        var stL = C([232, 214, 244], P), stD = C([166, 146, 202], P);
        var sw = Math.max(2, Math.round(s.rad * 0.22));
        for (var r = 0; r < s.h; r++) {
            var u = r / s.h, xx = Math.round(s.x + s.lean * (1 - u));
            var ww = Math.max(2, Math.round(sw * (0.65 + 0.55 * u)));
            rect(ctx, xx - Math.floor(ww / 2), top + r, ww, 1, stL);
            rect(ctx, xx + Math.floor(ww / 2), top + r, 1, 1, stD);
        }
        var col = mix(lit(s.col, P), s.col, 0.35 + 0.6 * nk);
        var cap = css(col), capHi = css(mix(col, [255, 255, 255], 0.35)), under = css(mix(col, [36, 16, 56], 0.45));
        var rx = s.rad, ry = Math.max(4, Math.round(s.rad * 0.56));
        for (var dy = 0; dy <= ry; dy++) {
            var hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))));
            rect(ctx, cx - hw, top - dy, hw * 2 + 1, 1, dy > ry * 0.68 ? capHi : cap);
        }
        rect(ctx, cx - rx + 1, top + 1, rx * 2 - 1, 2, under);
        // Manchas luminosas sobre el sombrero.
        var spot = nk > 0.3 ? "#ffffff" : "#fff4ec";
        for (var k = 0; k < s.spots.length; k++) {
            var sp = s.spots[k];
            if (Math.abs(sp.dx) < rx - 2) rect(ctx, cx + sp.dx, top - sp.dy, 2, 1, spot);
        }
    }

    function drawObsBase(ctx, w, P, nk, hour) {
        var o = w.obs, x = o.x, y = o.y, r = o.r, bh = o.bh;
        var wall = C([210, 206, 226], P), wallL = C([238, 236, 248], P), wallD = C([132, 126, 160], P), trim = C([92, 84, 124], P);
        // Ala de laboratorio y antena.
        var wh = Math.max(6, Math.round(bh * 0.82));
        rect(ctx, o.wingX, y - wh, o.wingW, wh, wall);
        rect(ctx, o.wingX, y - wh, o.wingW, 1, wallL);
        rect(ctx, o.wingX, y - 2, o.wingW, 2, wallD);
        rect(ctx, o.antX, y - wh - o.antH, 1, o.antH, wallD);
        rect(ctx, o.antX - 2, y - wh - Math.round(o.antH * 0.6), 5, 1, wall);
        // Tambor cilíndrico del observatorio.
        rect(ctx, x - r - 1, y - bh, r * 2 + 3, bh, wall);
        rect(ctx, x - r - 1, y - bh, Math.max(2, Math.round(r * 0.35)), bh, wallL);
        rect(ctx, x + r - Math.round(r * 0.35) + 1, y - bh, Math.max(2, Math.round(r * 0.35)) + 1, bh, wallD);
        rect(ctx, x - r - 2, y - bh - 1, r * 2 + 5, 2, trim);
        rect(ctx, x - r - 2, y - 2, r * 2 + 5, 2, trim);
        // Puerta de esclusa.
        rect(ctx, x - 3, y - 7, 7, 7, trim);
        rect(ctx, x - 2, y - 6, 5, 6, C([68, 66, 94], P));
        rect(ctx, x - 1, y - 5, 3, 2, nk > 0.25 ? "#9ef4ff" : C([120, 178, 210], P));
        // Ventanas de telemetría según occupancy(hour).
        for (var i = 0; i < o.wins.length; i++) {
            var wn = o.wins[i], on = nk > 0.2 && hash2(wn.seed, Math.floor(hour * 2)) < occupancy(hour) + 0.25;
            rect(ctx, wn.x, wn.y, 2, 2, on ? (wn.seed % 3 ? "#ffe09a" : "#8ff4ff") : C([54, 62, 100], P));
        }
    }

    // Cúpula telescópica abriéndose (capa ambiental a 4 fps para animar apertura y telescopio).
    function drawObsDome(ctx, w, P, t) {
        var o = w.obs, x = o.x, yb = o.y - o.bh - 1, r = o.r, nk = nightK(P);
        var domeL = C([234, 232, 246], P), domeM = C([192, 188, 216], P), domeD = C([120, 114, 152], P), slitC = "#161028";
        var open = o.open, slitHalf = Math.round(open * Math.max(2, r * 0.26));
        var slitCenter = x - Math.round(r * 0.18);
        for (var dy = 0; dy < r; dy++) {
            var hw = Math.floor(Math.sqrt(r * r - dy * dy));
            var y = yb - dy;
            var leftEnd = Math.max(x - hw, x - Math.round(hw * 0.35));
            var rightStart = Math.min(x + hw, x + Math.round(hw * 0.3));
            rect(ctx, x - hw, y, hw * 2 + 1, 1, domeM);
            rect(ctx, x - hw, y, Math.max(1, leftEnd - (x - hw)), 1, domeL);
            rect(ctx, rightStart, y, Math.max(1, (x + hw) - rightStart + 1), 1, domeD);
            if (dy % 4 === 2) rect(ctx, x - hw, y, hw * 2 + 1, 1, domeD);
            // Rendija de apertura de la cúpula.
            if (slitHalf > 0 && dy > 2) {
                var sx0 = Math.max(x - hw + 1, slitCenter - slitHalf);
                var sx1 = Math.min(x + hw - 1, slitCenter + slitHalf);
                if (sx1 >= sx0) {
                    rect(ctx, sx0, y, sx1 - sx0 + 1, 1, slitC);
                    if (nk > 0.25 && dy < r * 0.45) {
                        ctx.globalAlpha = 0.35 * nk;
                        rect(ctx, sx0, y, sx1 - sx0 + 1, 1, "#ffd490");
                        ctx.globalAlpha = 1;
                    }
                    // Bordes de las compuertas corredizas.
                    rect(ctx, sx0 - 1, y, 1, 1, domeL);
                    rect(ctx, sx1 + 1, y, 1, 1, domeL);
                }
            }
        }
        // Tubo del telescopio asomando por la rendija abierta.
        if (open > 0.2) {
            var len = Math.round((r * 0.55 + 4) * open);
            var tx0 = slitCenter, ty0 = yb - Math.round(r * 0.42);
            var ang = o.angle + Math.sin(t * 0.12) * 0.08;
            var dx = Math.cos(ang), dy2 = Math.sin(ang);
            var tube = C([226, 230, 244], P), tubeD = C([90, 96, 130], P);
            for (var s = 0; s <= len; s++) {
                var px0 = Math.round(tx0 + dx * s), py0 = Math.round(ty0 + dy2 * s);
                rect(ctx, px0 - 1, py0, 3, 2, tubeD);
                rect(ctx, px0, py0, 2, 1, tube);
            }
            var ex = Math.round(tx0 + dx * len), ey = Math.round(ty0 + dy2 * len);
            rect(ctx, ex, ey, 2, 1, "#9ef4ff");
            // Haz guía láser hacia la nebulosa (al escaneo por toque o suavemente de noche).
            var beam = o.scanT > 0 ? clamp(o.scanT / 1.5, 0.35, 1) : (nk > 0.45 && open > 0.85 ? 0.28 * nk : 0);
            if (beam > 0.05) {
                var blen = Math.round(w.H * (o.scanT > 0 ? 0.36 : 0.22));
                var bcol = o.scanT > 0 ? "#8ef8ff" : "#ffe6a0";
                var flick = OPT.noFlash ? 1 : (0.8 + 0.2 * Math.sin(t * 9));
                for (var bs = 2; bs < blen; bs += 2) {
                    var bx = Math.round(ex + dx * bs), by = Math.round(ey + dy2 * bs);
                    if (bx < 0 || bx >= w.W || by < 0) break;
                    ctx.globalAlpha = beam * flick * (1 - bs / blen) * 0.55;
                    rect(ctx, bx, by, 1, 1, bcol);
                }
                ctx.globalAlpha = 1;
            }
        }
    }

    function drawNebulosa(ctx, w, P, t) {
        var W = w.W, H = w.H, yH = w.yH, yB = w.yB, nk = nightK(P), hour = P.hour, i, x, y;
        ctx.clearRect(0, 0, W, H);
        paintSky(ctx, w, P, yH + 2);
        drawStars(ctx, w, P, 0.55 + 0.45 * nk);

        // Nebulosa precalculada en capas con Runs.
        var dim = (0.72 + 0.28 * nk) * (1 - (P.rain || 0) * 0.35);
        var pal = [null];
        for (i = 0; i < NEB_MAG.length; i++) pal.push(css(mix(P.mid, mul(NEB_MAG[i], dim), 0.72 + 0.22 * nk)));
        for (i = 0; i < NEB_CYN.length; i++) pal.push(css(mix(P.mid, mul(NEB_CYN[i], dim), 0.7 + 0.22 * nk)));
        var gs = w.nebStep, gw = w.nebW, gh = w.nebH, grid = w.nebGrid;
        var runs = new Runs(ctx);
        for (var gy = 0; gy < gh; gy++) {
            var py = gy * gs;
            for (var gx = 0; gx < gw; gx++) {
                var c = grid[gy * gw + gx];
                if (gs === 1) runs.put(gx, py, c ? pal[c] : null);
                else if (c) rect(ctx, gx * gs, py, gs, gs, pal[c]);
            }
            if (gs === 1) runs.flush();
        }

        // Galaxia espiral lejana.
        var g = w.galaxy;
        for (i = 0; i < g.pts.length; i++) {
            var gp = g.pts[i];
            if (gp[0] >= 0 && gp[0] < W && gp[1] >= 0 && gp[1] < w.sky[gp[0]]) {
                ctx.globalAlpha = gp[2] * (0.65 + 0.35 * nk);
                rect(ctx, gp[0], gp[1], 1, 1, "#e8dcff");
            }
        }
        ctx.globalAlpha = 1;
        ell(ctx, g.x, g.y, 2, 1, "#fff6dc");

        // Dos lunas sombreadas por el Sol.
        // Las lunas derivan despacio por el cielo (ciclos de ~50 min); van detrás de las montañas.
        var L = sunDir(hour);
        for (i = 0; i < w.moons.length; i++) {
            var mn = w.moons[i];
            if (mn.x0 === undefined) { mn.x0 = mn.x; mn.y0 = mn.y; }
            mn.x = mn.x0 + Math.round(Math.sin(t / (480 + i * 170) + i * 2) * W * 0.06);
            mn.y = mn.y0 + Math.round(Math.cos(t / (520 + i * 130) + i) * H * 0.025);
            drawShadedMoon(ctx, mn, L);
        }

        // Montañas de cristal y cristales gigantes.
        drawCrystalRidge(ctx, w, P, w.ridgeFar, 0);
        drawCrystalRidge(ctx, w, P, w.ridge, 1);
        for (i = 0; i < w.crystals.length; i++) drawCrystal(ctx, w.crystals[i], P, nk);

        // Islas flotantes.
        for (i = 0; i < w.islands.length; i++) drawIsland(ctx, w.islands[i], P, nk);

        // Valle bioluminiscente (yH..yB) y suelo cercano (yB..H).
        for (y = yH; y < yB; y++) rect(ctx, 0, y, W, 1, css(lit(mix([92, 56, 134], [122, 70, 152], (y - yH) / Math.max(1, yB - yH)), P)));
        var moss = css(mix(lit([92, 210, 174], P), [120, 250, 210], 0.3 * nk));
        for (i = 0; i < Math.round(W * (yB - yH) / 22); i++) {
            x = Math.floor(hash2(i, 51) * W); y = yH + Math.floor(hash2(i, 52) * (yB - yH));
            rect(ctx, x, y, hash2(i, 53) < 0.5 ? 2 : 1, 1, hash2(i, 54) < 0.45 ? moss : C([64, 38, 102], P));
        }
        for (y = yB; y < H; y++) rect(ctx, 0, y, W, 1, css(lit(mix([104, 62, 138], [54, 30, 84], (y - yB) / Math.max(1, H - yB)), P)));
        // Sendero luminoso frente al observatorio.
        var pathC = css(lit([130, 96, 168], P)), edgeC = css(mix(lit([96, 224, 196], P), [140, 255, 226], 0.4 * nk));
        rect(ctx, 0, yB + 5, W, 5, pathC);
        for (x = 0; x < W; x += 4) { rect(ctx, x, yB + 5, 2, 1, edgeC); rect(ctx, x + 2, yB + 10, 2, 1, edgeC); }
        // Pasto bioluminiscente en el borde yB.
        for (x = 0; x < W; x += 2) {
            if (Math.abs(x - w.hero) < w.obs.r + 3 || hash2(x, 61) > 0.48) continue;
            var gh0 = 2 + Math.floor(hash2(x, 62) * 4);
            rect(ctx, x, yB - gh0, 1, gh0, moss);
            if (nk > 0.3) rect(ctx, x, yB - gh0 - 1, 1, 1, "#a6ffdf");
        }

        // Observatorio (base) + hongos gigantes + zarcillos.
        drawObsBase(ctx, w, P, nk, hour);
        for (i = 0; i < w.shrooms.length; i++) drawShroom(ctx, w.shrooms[i], P, nk);
        var tCol = C([90, 200, 160], P);
        for (i = 0; i < w.tendrils.length; i++) {
            var td = w.tendrils[i];
            for (var s = 0; s < td.h; s++) {
                var u = s / td.h;
                var tx = Math.round(td.x + Math.sin(u * 5.5) * 2.5 * td.dir);
                rect(ctx, tx, td.y - s, 1, 1, tCol);
            }
            rect(ctx, td.x + td.dir * 2, td.y - td.h, 2, 2, nk > 0.25 ? "#a6ffe0" : moss);
        }
        // Postes de balizas del sendero.
        var postC = C(METAL_D, P);
        for (i = 0; i < w.nebLights.length; i++) rect(ctx, w.nebLights[i].x, w.nebLights[i].y - 5, 1, 5, postC);
    }

    function drawNebulosaFront(ctx, w, P) {
        var H = w.H, nk = nightK(P);
        for (var i = 0; i < w.nebFront.length; i++) {
            var f = w.nebFront[i];
            var col = mix(lit(f.col, P), f.col, 0.3 + 0.5 * nk);
            if (f.kind === "shroom") {
                rect(ctx, f.x - 1, H - f.h + 2, 2, f.h, C([148, 130, 180], P));
                ell(ctx, f.x, H - f.h + 2, f.r, Math.max(2, Math.round(f.r * 0.5)), css(col));
                rect(ctx, f.x - 1, H - f.h + 1, 2, 1, nk > 0.3 ? "#ffffff" : css(mix(col, [255, 255, 255], 0.4)));
            } else {
                for (var r = 0; r < f.h; r++) {
                    var hw = Math.max(1, Math.round((r / f.h) * 3));
                    rect(ctx, f.x - hw, H - f.h + r, hw * 2 + 1, 1, css(col));
                }
            }
        }
    }

    function drawNebulosaAmbient(ctx, w, P, t) {
        var i, nk = nightK(P), tick = Math.floor(t * 4), blink = w.cvBlink > 0;
        twinkle(ctx, w, t, 0.55 + 0.45 * nk);
        // Nudos de nebulosa que palpitan suavemente.
        for (i = 0; i < w.nebKnots.length; i++) {
            var kn = w.nebKnots[i];
            if (kn.y >= w.sky[kn.x]) continue;
            var a = (0.14 + 0.14 * Math.sin(t * 0.7 + kn.ph)) * (0.6 + 0.4 * nk);
            ctx.globalAlpha = a;
            ell(ctx, kn.x, kn.y, 4, 2, css(kn.col));
            ctx.globalAlpha = a * 1.4;
            rect(ctx, kn.x, kn.y, 1, 1, "#ffffff");
        }
        ctx.globalAlpha = 1;

        // Aura bioluminiscente de cristales y hongos (más fuerte de noche o al tocarlos).
        for (i = 0; i < w.crystals.length; i++) {
            var cr = w.crystals[i], k = Math.max(nk * 0.7, cr.pulse);
            if (k < 0.15) continue;
            ctx.globalAlpha = 0.16 * k;
            ell(ctx, Math.round(cr.x + cr.tilt * cr.h * 0.5), cr.base - Math.round(cr.h * 0.5), Math.round(cr.h * 0.45), Math.round(cr.h * 0.5), css(cr.col));
        }
        for (i = 0; i < w.shrooms.length; i++) {
            var sh = w.shrooms[i], ks = Math.max(nk * 0.85, sh.pulse);
            if (ks < 0.15) continue;
            ctx.globalAlpha = (0.18 + 0.14 * sh.pulse) * ks;
            ell(ctx, Math.round(sh.x + sh.lean), sh.y - sh.h - 1, Math.round(sh.rad * 1.45), Math.round(sh.rad * 0.9), css(sh.col));
        }
        ctx.globalAlpha = 1;

        // Cúpula telescópica animada + luz de antena + balizas.
        drawObsDome(ctx, w, P, t);
        var o = w.obs, antY = o.y - Math.max(6, Math.round(o.bh * 0.82)) - o.antH - 1;
        if (OPT.noFlash || blink || ((t + 0.4) % 2) < 0.55) {
            ctx.globalAlpha = 0.3; rect(ctx, o.antX - 1, antY - 1, 3, 3, "#ff5878"); ctx.globalAlpha = 1;
            rect(ctx, o.antX, antY, 1, 1, "#ff90a8");
        }
        for (i = 0; i < w.nebLights.length; i++) {
            var nl = w.nebLights[i], on = blink || nk > 0.25;
            if (!on) continue;
            var al = blink && !OPT.noFlash ? ((tick + nl.i) % 2 ? 1 : 0.4) : 0.85;
            ctx.globalAlpha = 0.22 * al; rect(ctx, nl.x - 1, nl.y - 7, 3, 3, css(nl.col));
            ctx.globalAlpha = al; rect(ctx, nl.x, nl.y - 6, 1, 1, css(mix(nl.col, [255, 255, 255], 0.4)));
        }
        if (blink) {
            for (i = 0; i < o.wins.length; i++) if (OPT.noFlash || (tick + i) % 2) rect(ctx, o.wins[i].x, o.wins[i].y, 2, 2, "#a8fbff");
        }
        ctx.globalAlpha = 1;
    }

    function spawnManta(w, R, y) {
        var d = R() < 0.5 ? 1 : -1;
        w.mantas.push({ x: d > 0 ? -18 : w.W + 18, y: y === undefined ? Math.round(w.H * (0.14 + R() * 0.34)) : y,
            dir: d, sp: 11 + R() * 7, ph: R() * 6, amp: 4 + R() * 4 });
    }

    function spawnSporeBurst(w, x, y, col, n, R) {
        for (var i = 0; i < n && w.spores.length < 220; i++) {
            w.spores.push({ x: x + (R() - 0.5) * 10, y: y + (R() - 0.5) * 4, vx: (R() - 0.5) * 7, vy: -(4 + R() * 9),
                life: 0, max: 2.2 + R() * 2.5, col: col, ph: R() * 6 });
        }
    }

    function stepNebulosa(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i, j, nk = nightK(P);
        cosmosCalm(w);
        if (w.cvBlink > 0) w.cvBlink -= dt;

        // Cúpula telescópica: se abre de noche o durante un escaneo al tocarla.
        var o = w.obs;
        if (o.scanT > 0) o.scanT = Math.max(0, o.scanT - dt);
        o.target = (nk > 0.3 || o.scanT > 0) ? 1 : 0.16;
        o.open += clamp(o.target - o.open, -dt * 0.45, dt * 0.45);

        // Astronautas y criaturas alienígenas.
        stepAstros(w, dt, hour, Math.max(1, Math.round((1.5 + 1.5 * busy(hour)) * Math.max(1, W / 480))), R);
        var nAlien = 0;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "cvAlien") nAlien++;
        T.cvAlien -= dt;
        if (T.cvAlien <= 0) {
            T.cvAlien = 6 + R() * 10;
            if (nAlien < Math.max(2, Math.round(3 * Math.max(1, W / 480)))) spawnAlien(w, R);
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (c.kind !== "cvAlien") continue;
            if (c.hop > 0) c.hop = Math.max(0, c.hop - dt);
            if (c.glow > 0) c.glow = Math.max(0, c.glow - dt * 0.7);
            c.tm -= dt;
            if (c.state === "walk") {
                c.x += c.dir * c.speed * dt; c.dist += c.speed * dt;
                if (c.tm <= 0 && c.x > 10 && c.x < W - 10) { c.state = "look"; c.tm = 2.5 + R() * 4.5; }
            } else if (c.tm <= 0) {
                c.state = "walk"; c.tm = 6 + R() * 11;
                if (R() < 0.35) c.dir = -c.dir;
            }
            if (c.x < -12 || c.x > W + 12) w.critters.splice(i, 1);
        }

        // Pulsos de hongos/cristales y esporas ascendentes.
        for (i = 0; i < w.shrooms.length; i++) {
            var sh = w.shrooms[i];
            if (sh.pulse > 0) sh.pulse = Math.max(0, sh.pulse - dt * 0.5);
            if (R() < dt * (0.45 + 0.55 * nk) && w.spores.length < 180)
                spawnSporeBurst(w, sh.x + sh.lean + (R() - 0.5) * sh.rad, sh.y - sh.h + 2, sh.col, 1, R);
        }
        for (i = 0; i < w.crystals.length; i++) if (w.crystals[i].pulse > 0) w.crystals[i].pulse = Math.max(0, w.crystals[i].pulse - dt * 0.5);
        for (i = w.spores.length - 1; i >= 0; i--) {
            var sp = w.spores[i];
            sp.life += dt;
            sp.x += (sp.vx + Math.sin(sp.life * 2.2 + sp.ph) * 3) * dt;
            sp.y += sp.vy * dt;
            if (sp.life > sp.max || sp.y < 2) w.spores.splice(i, 1);
        }

        // Cascadas de luz en las islas flotantes.
        for (i = 0; i < w.islands.length; i++) {
            var isl = w.islands[i];
            if (isl.burst > 0) isl.burst = Math.max(0, isl.burst - dt);
            isl.acc += dt * (isl.burst > 0 ? 32 : 12);
            while (isl.acc >= 1 && isl.drops.length < 90) {
                isl.acc -= 1;
                isl.drops.push({ x: isl.wx + (R() - 0.5) * 2.4, y: isl.y + 1, vy: 18 + R() * 14, life: 0, max: 1.6 + R() * 1.4 });
            }
            for (j = isl.drops.length - 1; j >= 0; j--) {
                var dp = isl.drops[j];
                dp.life += dt; dp.y += dp.vy * dt; dp.vy += 12 * dt;
                if (dp.life > dp.max || dp.y > w.yB) isl.drops.splice(j, 1);
            }
        }

        // Medusas espaciales flotantes.
        for (i = 0; i < w.jellies.length; i++) {
            var jl = w.jellies[i];
            jl.ph += dt * 1.5;
            if (jl.glow > 0) jl.glow = Math.max(0, jl.glow - dt * 0.6);
            jl.x += jl.vx * dt;
            jl.y += Math.sin(jl.ph) * 2.4 * dt;
            if (jl.x < -10) jl.x = W + 10;
            if (jl.x > W + 10) jl.x = -10;
            jl.y = clamp(jl.y, w.H * 0.14, w.yH - 10);
        }

        // Mantas cósmicas voladoras.
        T.manta -= dt;
        if (T.manta <= 0) { T.manta = 16 + R() * 24; if (w.mantas.length < 2) spawnManta(w, R); }
        for (i = w.mantas.length - 1; i >= 0; i--) {
            var mt = w.mantas[i];
            mt.x += mt.dir * mt.sp * dt; mt.ph += dt * 2.6;
            if (mt.x < -28 || mt.x > W + 28) w.mantas.splice(i, 1);
        }

        // Satélites / sondas orbitales.
        T.nebProbe -= dt;
        if (T.nebProbe <= 0) {
            T.nebProbe = 15 + R() * 25;
            var pd = R() < 0.5 ? 1 : -1;
            w.nebProbes.push({ x: pd > 0 ? -10 : W + 10, y: Math.round(6 + R() * w.H * 0.24), dir: pd, sp: 10 + R() * 8, ph: R() * 6 });
        }
        for (i = w.nebProbes.length - 1; i >= 0; i--) {
            var pr = w.nebProbes[i];
            pr.x += pr.dir * pr.sp * dt;
            if (pr.x < -16 || pr.x > W + 16) w.nebProbes.splice(i, 1);
        }

        // Meteoritos periódicos en la nebulosa.
        T.cvMeteor -= dt;
        if (T.cvMeteor <= 0) {
            T.cvMeteor = 14 + R() * 26;
            if (P.rain < 0.3) meteorAt(w, Math.round(W * (0.15 + R() * 0.7)), Math.round(w.H * (0.12 + R() * 0.25)), R);
        }
        stepClock(w, dt, R, [[255, 130, 224], [120, 244, 240]]);
    }

    function drawManta(ctx, m, t) {
        var x = Math.round(m.x), y = Math.round(m.y + Math.sin(m.ph * 0.5) * m.amp), d = m.dir;
        var flap = Math.round(Math.sin(m.ph) * 2);
        var body = "#7ce8dc", hi = "#d8fffc", dim = "#46a8aa";
        // Cola larga ondulante.
        for (var k = 1; k <= 7; k++) {
            var tx = x - d * (4 + k), ty = y + Math.round(Math.sin(m.ph - k * 0.6));
            ctx.globalAlpha = 1 - k * 0.1;
            rect(ctx, tx, ty, 1, 1, k % 2 ? body : dim);
        }
        ctx.globalAlpha = 1;
        // Cuerpo y alas en V ondulantes.
        rect(ctx, x - 3, y, 7, 1, body);
        rect(ctx, x + d * 3, y, 2, 1, hi);
        rect(ctx, x - 2, y - 1 + Math.min(0, flap), 5, 1, body);
        rect(ctx, x - 2, y + 1 + Math.max(0, flap), 5, 1, dim);
        rect(ctx, x - 1, y - 2 + flap, 3, 1, hi);
        rect(ctx, x - 1, y + 2 - flap, 3, 1, body);
    }

    function drawJelly(ctx, jl, P, t) {
        var x = Math.round(jl.x), y = Math.round(jl.y), r = jl.r, nk = nightK(P);
        var col = css(mix(jl.col, [255, 255, 255], 0.2 + 0.35 * jl.glow));
        var hi = "#ffffff";
        var pulse = Math.sin(jl.ph * 1.4) > 0 ? 1 : 0;
        ctx.globalAlpha = 0.22 * (0.5 + 0.5 * nk + jl.glow);
        disc(ctx, x, y, r + 3, col);
        ctx.globalAlpha = 0.82;
        ell(ctx, x, y, r + pulse, Math.max(2, r - 1), col);
        rect(ctx, x - 1, y - Math.max(1, r - 2), 2, 1, hi);
        // Tentáculos ondulantes.
        ctx.globalAlpha = 0.65;
        for (var k = -1; k <= 1; k++) {
            for (var s = 1; s <= r + 3; s++) {
                var tx = x + k * 2 + Math.round(Math.sin(jl.ph * 1.6 + s * 0.7 + k));
                rect(ctx, tx, y + s, 1, 1, s % 2 ? col : hi);
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawNebulosaLife(ctx, w, P, t) {
        var i, j, nk = nightK(P);
        // Sondas / satélites orbitales (recortados tras montañas).
        for (i = 0; i < w.nebProbes.length; i++) {
            var pr = w.nebProbes[i], px0 = Math.round(pr.x), py0 = Math.round(pr.y);
            if (px0 < 0 || px0 >= w.W || py0 >= w.sky[px0]) continue;
            rect(ctx, px0 - 3, py0, 2, 1, "#6ec8ff");
            rect(ctx, px0 + 2, py0, 2, 1, "#6ec8ff");
            rect(ctx, px0 - 1, py0 - 1, 3, 2, "#e8eef8");
            if (OPT.noFlash || Math.floor(t * 3 + pr.ph) % 2 === 0) rect(ctx, px0, py0 - 2, 1, 1, "#ff90d8");
        }
        for (i = 0; i < w.mantas.length; i++) drawManta(ctx, w.mantas[i], t);
        drawClock(ctx, w, P, t);

        // Cascadas de luz cayendo desde cada isla flotante.
        for (i = 0; i < w.islands.length; i++) {
            var isl = w.islands[i];
            for (j = 0; j < isl.drops.length; j++) {
                var dp = isl.drops[j], a = clamp((1 - dp.life / dp.max) * 0.9, 0, 0.85);
                ctx.globalAlpha = a;
                rect(ctx, Math.round(dp.x), Math.round(dp.y), 1, 2, dp.life < 0.5 ? "#e0fffc" : "#80f4f0");
            }
        }
        ctx.globalAlpha = 1;

        for (i = 0; i < w.jellies.length; i++) drawJelly(ctx, w.jellies[i], P, t);

        // Esporas bioluminiscentes ascendiendo.
        for (i = 0; i < w.spores.length; i++) {
            var sp = w.spores[i], sa = clamp((1 - sp.life / sp.max) * (0.75 + 0.25 * nk), 0, 0.95);
            ctx.globalAlpha = sa;
            rect(ctx, Math.round(sp.x), Math.round(sp.y), 1, 1, css(mix(sp.col, [255, 255, 255], 0.35)));
        }
        ctx.globalAlpha = 1;
    }

    function pokeNebulosa(w, x, y) {
        var R = Math.random, i;
        var a = hitCritter(w, x, y, "cvAstro", 5, 14);
        if (a) { a.wave = 2; a.hop = 0.8; return "astronaut"; }
        var al = hitCritter(w, x, y, "cvAlien", 5, 11);
        if (al) { al.hop = 0.7; al.glow = 1.4; spawnSporeBurst(w, al.x, al.y - 6, al.col, 10, R); return "alien"; }
        // Observatorio: abre la cúpula y dispara un escaneo láser hacia la nebulosa.
        var o = w.obs;
        if (Math.abs(x - o.x) <= o.r + o.wingW && y >= o.y - o.bh - o.r - 4 && y <= o.y + 3) {
            o.scanT = 6; w.cvBlink = 3;
            return "observatory";
        }
        // Medusas flotantes.
        for (i = 0; i < w.jellies.length; i++) {
            var jl = w.jellies[i];
            if (Math.abs(x - jl.x) < jl.r + 5 && Math.abs(y - jl.y) < jl.r + 6) {
                jl.glow = 1.6; jl.y = Math.max(w.H * 0.14, jl.y - 8);
                spawnSporeBurst(w, jl.x, jl.y, jl.col, 8, R);
                return "jelly";
            }
        }
        // Islas flotantes: sueltan cascada extra de luz.
        for (i = 0; i < w.islands.length; i++) {
            var isl = w.islands[i];
            if (Math.abs(x - isl.x) <= isl.iw + 4 && y >= isl.y - 10 && y <= isl.y + isl.iw) {
                isl.burst = 3;
                spawnSporeBurst(w, isl.wx, isl.y + 6, [130, 255, 248], 12, R);
                return "island";
            }
        }
        // Hongos gigantes: pulsan con brillo y sueltan esporas.
        for (i = 0; i < w.shrooms.length; i++) {
            var sh = w.shrooms[i];
            if (Math.abs(x - (sh.x + sh.lean)) <= sh.rad + 3 && y >= sh.y - sh.h - sh.rad && y <= sh.y + 2) {
                sh.pulse = 1.4;
                spawnSporeBurst(w, sh.x + sh.lean, sh.y - sh.h, sh.col, 14, R);
                return "mushroom";
            }
        }
        // Cristales gigantes.
        for (i = 0; i < w.crystals.length; i++) {
            var cr = w.crystals[i];
            if (Math.abs(x - cr.x) <= cr.w + 5 && y >= cr.base - cr.h - 2 && y <= cr.base + 2) {
                cr.pulse = 1.4;
                spawnSporeBurst(w, cr.x, cr.base - cr.h * 0.6, cr.col, 8, R);
                return "crystal";
            }
        }
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y < w.sky[sx]) {
            if (R() < 0.58) meteorAt(w, x, y, R);
            else spawnManta(w, R, Math.round(y));
            return "sky";
        }
        return null;
    }

    CRITTERS.cvAlien = drawAlien;
    SCENES.nebulosa = { create: createNebulosa, draw: drawNebulosa, front: drawNebulosaFront, ambient: drawNebulosaAmbient,
        step: stepNebulosa, life: drawNebulosaLife, tint: tintNebulosa, poke: pokeNebulosa };

    // =====================================================================================
    // ---------- escena: Estación Eclipse (eclipse) ----------
    // Desierto rojo con mesetas estratificadas, mirador astronómico de pilares solares,
    // árboles de Josué, telescopios, fogata y camioneta camper con foquitos bajo un gran
    // eclipse total con corona animada, protuberancias y anillo de diamante.
    // Observadores con lentes de eclipse, camioneta de expedición, sondas solares, aves
    // del desierto y la nave-reloj cruzan la totalidad.

    var WATCHER_JACKETS = [[62, 86, 152], [204, 82, 70], [234, 190, 74], [92, 142, 96], [146, 94, 168], [216, 134, 72]];
    var CAMPER_BULBS = [[255, 212, 120], [255, 136, 118], [136, 224, 255], [160, 240, 160], [255, 170, 220]];

    function createEclipse(W, H, seed, opts) {
        var R = rng(seed || 7), i, x, y, k;
        var w = baseWorld(W, H, opts, "eclipse");
        w.hero = W < H * 1.2 ? Math.round(W * 0.5) : Math.round(W * 0.56);
        w.crowd = 1e-9;
        w.rainChance = 0.06;
        w.yH = Math.round(H * 0.63);
        w.yB = Math.round(H * 0.80);
        w.base = w.yW = w.axis = w.yH;
        w.yP = w.ground = w.yB;

        // El gran eclipse total centrado sobre w.hero.
        var er = clamp(Math.round(Math.min(H * 0.082, W * 0.14)), 10, 25);
        var ey = Math.round(H * 0.25);
        var rawStr = [], str = [];
        for (i = 0; i < 64; i++) rawStr.push(0.25 + R() * 0.75);
        for (i = 0; i < 64; i++) str.push((rawStr[(i + 63) & 63] + rawStr[i] * 2 + rawStr[(i + 1) & 63]) / 4);
        var proms = [
            { a: -0.58, col: [255, 86, 112], sz: 2 },
            { a: 0.72, col: [255, 126, 110], sz: 2 },
            { a: -2.25, col: [255, 92, 124], sz: 1 },
            { a: 1.82, col: [255, 146, 118], sz: 1 }
        ];
        w.ecl = { x: w.hero, y: ey, r: er, tilt: 0.22, diamondAng: 2.32, diamondT: 0, str: str, proms: proms };

        // Venus y Júpiter visibles durante la totalidad.
        w.eclPlanets = [
            { x: clamp(w.hero - Math.round(er * 5.2), 10, W - 10), y: clamp(ey + Math.round(er * 1.5), 10, w.yH - 18), col: [255, 250, 232] },
            { x: clamp(w.hero + Math.round(er * 4.8), 10, W - 10), y: clamp(ey - Math.round(er * 1.1), 8, w.yH - 22), col: [255, 224, 186] }
        ];

        // Mesetas rojas estratificadas (dejando un paso más bajo justo debajo del eclipse).
        w.mesas = [];
        var nm = Math.max(5, Math.round(W / 86));
        for (i = 0; i < nm; i++) {
            var mx = Math.round((i + 0.18 + R() * 0.64) / nm * W);
            var nearHero = Math.abs(mx - w.hero) < Math.max(28, er * 2.2);
            var mw = ri(R, Math.round(W * 0.06), Math.round(W * 0.16));
            var mh = nearHero ? ri(R, Math.round(H * 0.06), Math.round(H * 0.11)) : ri(R, Math.round(H * 0.12), Math.round(H * 0.23));
            var top = Math.max(ey + er + 14, w.yH - mh);
            w.mesas.push({ x: mx, mw: mw, top: top, sL: 0.65 + R() * 0.45, sR: 0.65 + R() * 0.45, sd: ri(R, 1, 99) });
        }
        w.mesaTop = [];
        w.sky = [];
        for (x = 0; x < W; x++) {
            var best = w.yH;
            for (i = 0; i < w.mesas.length; i++) {
                var ms = w.mesas[i], d = Math.abs(x - ms.x) - ms.mw / 2;
                var y0 = d <= 0 ? ms.top : ms.top + (d < 6 ? d * 0.6 : Math.pow(d, 1.32) * (x < ms.x ? ms.sL : ms.sR));
                if (y0 < best) best = y0;
            }
            var yt = Math.round(best);
            w.mesaTop.push(yt);
            w.sky.push(yt);
        }
        genSky(w, R);
        genStars(w, R, w.yH, 120, ["#ffe4c4", "#dce6ff", "#fff8e8", "#ffd0b8"]);

        // Arbustos y campamentos lejanos en la llanura roja.
        w.shrubs = [];
        for (i = 0; i < Math.round(W / 12); i++) w.shrubs.push({ x: ri(R, 2, W - 3), y: ri(R, w.yH + 4, w.yB - 5), r: ri(R, 1, 3) });
        w.farFires = [
            { x: Math.round(W * 0.2), y: w.yH + Math.round((w.yB - w.yH) * 0.42), ph: R() * 6 },
            { x: Math.round(W * 0.74), y: w.yH + Math.round((w.yB - w.yH) * 0.36), ph: R() * 6 }
        ];

        // Mirador astronómico / estación solar cerca de w.hero.
        var stW = clamp(Math.round(W * 0.13), 42, 68);
        var stX = clamp(w.hero - Math.round(stW * 0.52), 12, W - stW - 12);
        var stWins = [];
        for (k = stX + 10; k < stX + stW - 10; k += 5) stWins.push({ x: k, y: w.yB - 8, seed: ri(R, 1, 999) });
        w.station = { x: stX, w: stW, y: w.yB, pilH: clamp(Math.round(H * 0.085), 14, 28), wins: stWins, dishX: stX + stW - 6 };

        // Telescopios sobre trípodes apuntando al eclipse.
        w.scopes = [];
        var sOffs = [clamp(stX - 6, 12, W - 12), stX + Math.round(stW * 0.36), stX + Math.round(stW * 0.68)];
        for (i = 0; i < sOffs.length; i++) w.scopes.push({ x: sOffs[i], y: w.yB + (i === 0 ? 2 : -1), pingT: 0 });

        // Fogata del campamento (a la izquierda del mirador).
        w.fire = { x: clamp(stX - 18, 14, W - 14), y: w.yB + 2 };

        // Camioneta camper con guirnalda de foquitos (cerca a la derecha del mirador para verse bien en vertical).
        var campX = clamp(stX + stW + 18, 26, W - 44);
        var bulbs = [];
        var poleX = campX - 16;
        for (i = 0; i < 7; i++) {
            var u = i / 6;
            bulbs.push({ x: Math.round(poleX + u * 16), y: w.yB - 14 + Math.round(Math.sin(u * Math.PI) * 3), col: pick(R, CAMPER_BULBS), i: i });
        }
        w.camper = { x: campX, y: w.yB + 1, w: 38, h: 14, poleX: poleX, bulbs: bulbs };

        // Árboles de Josué por todo el ancho sin estorbar al mirador ni la camioneta.
        w.joshuas = [];
        var nj = Math.max(5, Math.round(W / 80));
        for (i = 0; i < nj; i++) {
            var jx = Math.round((i + 0.1 + R() * 0.8) / nj * W);
            if (jx > w.fire.x - 10 && jx < campX + 46) continue;
            var jh = ri(R, Math.round(H * 0.11), Math.round(H * 0.22));
            var arms = [];
            for (k = 0; k < ri(R, 3, 5); k++) {
                var aa = -Math.PI / 2 + (k - 1.5) * 0.55 + (R() - 0.5) * 0.25;
                arms.push({ a: aa, len: Math.round(jh * (0.28 + R() * 0.18)), yOff: Math.round(jh * (0.55 + R() * 0.28)) });
            }
            w.joshuas.push({ x: jx, y: w.yB + ri(R, -1, 3), h: jh, arms: arms });
        }

        // Primer plano: rocas rojas y yucas/agaves del desierto.
        w.eclFront = [];
        for (x = ri(R, 4, 16); x < W - 4; x += ri(R, 32, 68)) {
            w.eclFront.push({ x: x, kind: R() < 0.55 ? "rock" : "agave", r: ri(R, 4, 8) });
        }

        w.lanes = [];
        for (y = w.yB + 8; y < H - 4; y += 6) w.lanes.push(y);
        if (!w.lanes.length) w.lanes.push(H - 4);

        initLife(w, R);
        w.critters = [];
        w.probes = [];
        w.hawks = [];
        w.fireSparks = [];
        w.cvClock = null;
        w.cvBlink = 0;
        w.fireBoost = 0;
        w.timers.cvWatcher = 1; w.timers.jeep = 4; w.timers.probe = 6; w.timers.hawk = 7;
        w.timers.cvClock = 12; w.timers.cvMeteor = 9 + R() * 15;

        // Observadores iniciales alrededor del mirador y la fogata.
        spawnWatcher(w, R, clamp(stX + 12, 10, W - 10), 1);
        spawnWatcher(w, R, clamp(w.fire.x + 8, 10, W - 10), -1);
        spawnWatcher(w, R, clamp(campX - 8, 10, W - 10), -1);
        return w;
    }

    function spawnWatcher(w, R, x, dir) {
        var L = w.lanes, d = dir || (R() < 0.5 ? 1 : -1);
        var c = { kind: "cvWatcher", x: x === undefined ? (d > 0 ? -8 : w.W + 8) : x, y: L[Math.floor(R() * L.length)], dir: d,
            speed: 5 + R() * 3.5, dist: R() * 10, state: R() < 0.45 ? "gaze" : "walk", tm: 4 + R() * 8,
            col: pick(R, WATCHER_JACKETS), wave: 0, flash: 0, seed: ri(R, 1, 999) };
        w.critters.push(c);
        return c;
    }

    function drawWatcher(ctx, c, P) {
        var d = c.dir, nk = nightK(P), walk = c.state === "walk", gaze = c.state === "gaze";
        var X = Math.round(c.x) - 2, Y = Math.round(c.y) - 11;
        var coat = C(c.col, P), pants = C([56, 48, 62], P), skin = C([186, 134, 102], P);
        ctx.globalAlpha = 0.28; rect(ctx, X, Math.round(c.y) + 1, 5, 1, "#1a0c14"); ctx.globalAlpha = 1;
        // Cabeza + lentes oscuros para el eclipse.
        px(ctx, X, Y, d, 5, 1, 0, 3, 3, skin);
        px(ctx, X, Y, d, 5, 1, 0, 3, 1, C([54, 42, 46], P));
        px(ctx, X, Y, d, 5, 2, 1, 3, 1, "#1c1a26");
        // Chamarra.
        px(ctx, X, Y, d, 5, 1, 3, 3, 4, coat);
        px(ctx, X, Y, d, 5, 0, 4, 1, 3, C(mul(c.col, 0.72), P));
        // Brazos: saludando, señalando al eclipse o caminando.
        var f = Math.floor(c.dist / 2.2) % 2;
        if (c.wave > 0) { px(ctx, X, Y, d, 5, 4, 0, 1, 4, coat); px(ctx, X, Y, d, 5, 4, -1, 1, 1, skin); }
        else if (gaze) { px(ctx, X, Y, d, 5, 4, 2, 1, 3, coat); px(ctx, X, Y, d, 5, 5, 1, 1, 1, skin); }
        else px(ctx, X, Y, d, 5, 3 + f, 4, 1, 2, coat);
        // Piernas.
        if (walk && f) { px(ctx, X, Y, d, 5, 0, 7, 2, 4, pants); px(ctx, X, Y, d, 5, 3, 7, 2, 4, pants); }
        else { px(ctx, X, Y, d, 5, 1, 7, 1, 4, pants); px(ctx, X, Y, d, 5, 3, 7, 1, 4, pants); }
        // De noche: linterna roja de astrónomo para no arruinar la visión nocturna.
        if (nk > 0.45 && walk) {
            var lx = d > 0 ? X + 5 : X - 1;
            rect(ctx, lx, Y + 5, 1, 1, "#ff5858");
            ctx.globalAlpha = 0.2 * nk;
            for (var k = 1; k < 8; k++) rect(ctx, lx + d * k, Y + 5 + Math.round(k * 0.4), 1, 1 + Math.round(k * 0.25), "#ff7070");
            ctx.globalAlpha = 1;
        }
        if (c.flash > 0 && !OPT.noFlash) { ctx.globalAlpha = 0.65; rect(ctx, d > 0 ? X + 4 : X - 2, Y + 1, 3, 3, "#fffef0"); ctx.globalAlpha = 1; }
    }

    // Camioneta todoterreno científica que recorre la pista del desierto.
    function drawJeep(ctx, car, P) {
        var d = car.dir, x = Math.round(car.x), y = car.y, nk = nightK(P), moving = car.speed > 0;
        function bx(o, len) { return d > 0 ? x + o : x - o - len + 1; }
        var body = C([216, 178, 128], P), trim = C([160, 78, 56], P), dark = C([52, 44, 52], P), metal = C(METAL_D, P);
        if (moving) {
            ctx.globalAlpha = 0.32;
            for (var k = 0; k < 3; k++) rect(ctx, bx(-10 - k * 3, 2), y - 1 - (Math.floor(car.ph * 6 + k) % 2), 2, 1, C([192, 122, 86], P));
            ctx.globalAlpha = 1;
        }
        // Ruedas y chasis.
        disc(ctx, bx(-5, 1), y - 1, 1.6, dark); disc(ctx, bx(5, 1), y - 1, 1.6, dark);
        rect(ctx, bx(-8, 17), y - 5, 17, 3, body);
        rect(ctx, bx(-8, 17), y - 3, 17, 1, trim);
        rect(ctx, bx(-5, 10), y - 8, 10, 3, body);
        rect(ctx, bx(-3, 7), y - 7, 7, 2, nk > 0.35 ? "#ffd490" : C([86, 106, 134], P));
        // Antena parabólica de expedición en el techo.
        rect(ctx, bx(-2, 1), y - 11, 1, 3, metal);
        rect(ctx, bx(-4, 4), y - 12, 4, 1, C(METAL, P));
        // Faros en la penumbra del eclipse.
        rect(ctx, bx(9, 1), y - 4, 1, 1, "#fff4c0");
        rect(ctx, bx(-8, 1), y - 4, 1, 1, "#ff4848");
        var beam = Math.max(0.35, nk);
        ctx.globalAlpha = 0.2 * beam;
        for (k = 0; k < 14; k++) rect(ctx, bx(10 + k, 1), y - 4 + Math.round(k * 0.22), 1, 1 + Math.round(k * 0.25), "#fff2c0");
        ctx.globalAlpha = 1;
        if (car.flash > 0 && !OPT.noFlash) { ctx.globalAlpha = 0.55; rect(ctx, bx(9, 4), y - 6, 4, 4, "#ffffff"); ctx.globalAlpha = 1; }
    }

    function tintEclipse(P, w) {
        var n = P.night, r = P.rain || 0;
        var dusk = clamp(1 - Math.abs(P.hour - 18.2) / 2.4, 0, 1) + clamp(1 - Math.abs(P.hour - 6.6) / 2.2, 0, 1);
        dusk = clamp(dusk, 0, 1);
        // La totalidad crea un cielo índigo profundo arriba y crepúsculo cobrizo en el horizonte.
        P.top = mix([12, 18, 48], [6, 8, 22], n);
        P.mid = mix(mix([44, 32, 70], [18, 20, 48], n), [74, 34, 68], dusk * 0.55);
        P.hor = mix(mix([196, 112, 74], [52, 34, 62], n), [232, 108, 76], dusk * 0.5);
        if (r > 0) {
            P.top = mix(P.top, [22, 20, 36], r * 0.4);
            P.mid = mix(P.mid, [44, 34, 48], r * 0.4);
            P.hor = mix(P.hor, [92, 66, 62], r * 0.45);
        }
        P.cl = mix(P.mid, P.hor, 0.5); P.cs = P.mid;
        P.amb = clamp(0.76 - 0.24 * n - r * 0.12, 0.46, 0.84);
    }

    // Corona solar pixel art con serpentinas ecuatoriales y tramado Bayer.
    function drawEclipseCorona(ctx, w, P) {
        var E = w.ecl, R0 = E.r, cx = E.x, cy = E.y, nk = nightK(P);
        var corCols = nk > 0.65
            ? [[246, 248, 255], [216, 224, 246], [176, 184, 218], [134, 138, 176]]
            : [[255, 252, 240], [255, 236, 190], [240, 200, 150], [186, 146, 154]];
        var rxMax = Math.ceil(R0 * 4.5), ryMax = Math.ceil(R0 * 3.3);
        var y0 = Math.max(0, cy - ryMax), y1 = Math.min(w.yH, cy + ryMax);
        var x0 = Math.max(0, cx - rxMax), x1 = Math.min(w.W - 1, cx + rxMax);
        var runs = new Runs(ctx);
        for (var y = y0; y <= y1; y++) {
            for (var x = x0; x <= x1; x++) {
                var dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy) / R0;
                if (d <= 1.0) { runs.put(x, y, null); continue; }
                var ang = Math.atan2(dy, dx);
                var idx = ((Math.floor((ang + Math.PI) / (Math.PI * 2) * 64)) & 63);
                var serp = E.str[idx];
                var ec = Math.abs(Math.cos(ang - E.tilt));
                var reach = 1.38 + serp * 1.45 + Math.pow(ec, 5) * 2.25;
                if (d >= reach) { runs.put(x, y, null); continue; }
                var tt = Math.pow((d - 1) / (reach - 1), 0.78);
                var dv = dith(x, y);
                if (tt > 0.58 && dv < (tt - 0.58) * 2.35) { runs.put(x, y, null); continue; }
                var ci = clamp(Math.floor(tt * 3.8 + dv - 0.4), 0, 3);
                runs.put(x, y, css(corCols[ci]));
            }
            runs.flush();
        }
        // Disco oscuro de la luna cubriendo el sol.
        disc(ctx, cx, cy, R0, "#0b0816");
    }

    function drawJoshua(ctx, j, P) {
        var trunk = C([108, 82, 62], P), trunkD = C([76, 56, 46], P), leaf = C([92, 118, 68], P), leafL = C([128, 152, 86], P);
        var tw = j.h > 36 ? 3 : 2;
        rect(ctx, j.x - 1, j.y - j.h, tw, j.h, trunk);
        rect(ctx, j.x + tw - 1, j.y - j.h, 1, j.h, trunkD);
        // Roseta superior del tronco.
        disc(ctx, j.x, j.y - j.h, 3, leaf);
        rect(ctx, j.x - 1, j.y - j.h - 2, 2, 1, leafL);
        for (var k = 0; k < j.arms.length; k++) {
            var a = j.arms[k], ay0 = j.y - a.yOff;
            var ex = Math.round(j.x + Math.cos(a.a) * a.len), ey = Math.round(ay0 + Math.sin(a.a) * a.len);
            var steps = Math.max(4, a.len);
            for (var s = 0; s <= steps; s++) {
                var u = s / steps;
                rect(ctx, Math.round(j.x + (ex - j.x) * u), Math.round(ay0 + (ey - ay0) * u), 2, 2, trunk);
            }
            disc(ctx, ex, ey, 3, leaf);
            rect(ctx, ex - 2, ey - 3, 1, 1, leafL); rect(ctx, ex + 2, ey - 2, 1, 1, leafL);
            rect(ctx, ex, ey - 4, 1, 1, leafL);
        }
    }

    function drawEclipse(ctx, w, P, t) {
        var W = w.W, H = w.H, yH = w.yH, yB = w.yB, nk = nightK(P), hour = P.hour, i, x, y, k;
        ctx.clearRect(0, 0, W, H);
        paintSky(ctx, w, P, yH + 2);
        // Resplandor anaranjado-cobrizo de 360° en el horizonte (sombra de la luna).
        var bandH = Math.round(H * 0.14), y0 = Math.max(0, yH - bandH);
        var gLo = mix([146, 76, 102], [58, 36, 68], nk), gHi = mix([246, 146, 86], [116, 64, 72], nk);
        var runs = new Runs(ctx);
        for (y = y0; y < yH; y++) {
            var u = (y - y0) / Math.max(1, bandH), gcol = css(mix(gLo, gHi, u));
            for (x = 0; x < W; x++) runs.put(x, y, dith(x, y) < u * 0.85 ? gcol : null);
            runs.flush();
        }
        drawStars(ctx, w, P, 0.55 + 0.45 * nk);
        // Venus y Júpiter.
        for (i = 0; i < w.eclPlanets.length; i++) {
            var pl = w.eclPlanets[i];
            if (pl.y < w.sky[pl.x]) {
                ctx.globalAlpha = 0.28; disc(ctx, pl.x, pl.y, 3, css(pl.col)); ctx.globalAlpha = 1;
                rect(ctx, pl.x, pl.y, 2, 2, css(pl.col));
            }
        }
        drawEclipseCorona(ctx, w, P);

        // Mesetas de arenisca roja estratificada con aristas iluminadas por el resplandor del horizonte.
        var mCols = [[232, 134, 84], [194, 98, 64], [148, 70, 58], [104, 50, 56]];
        var mCss = [C(mCols[0], P), C(mCols[1], P), C(mCols[2], P), C(mCols[3], P)];
        var rimC = css(mix(lit([248, 178, 116], P), [255, 188, 122], 0.35 * (1 - nk)));
        for (x = 0; x < W; x++) {
            var mt = w.mesaTop[x];
            if (mt >= yH) continue;
            var slope = (w.mesaTop[Math.min(W - 1, x + 2)] - w.mesaTop[Math.max(0, x - 2)]) * 0.08;
            for (y = mt; y < yH; y++) {
                var band = ((y - mt) >> 2) % 3;
                var lv = clamp(0.18 + (slope > 0.1 ? 0.32 : (slope < -0.1 ? -0.12 : 0)) + band * 0.09 + (dith(x, y) - 0.5) * 0.25, 0, 0.99);
                rect(ctx, x, y, 1, 1, mCss[Math.floor(lv * 4)]);
            }
            rect(ctx, x, mt, 1, 1, rimC);
        }

        // Llanura desértica (yH..yB) y suelo de la estación (yB..H) con textura de arenisca y piedritas.
        for (y = yH; y < yB; y++) rect(ctx, 0, y, W, 1, css(lit(mix([206, 134, 92], [156, 94, 68], (y - yH) / Math.max(1, yB - yH)), P)));
        var sandHi = C([226, 158, 108], P), sandLo = C([122, 68, 56], P);
        for (i = 0; i < Math.round(W * (yB - yH) / 18); i++) {
            x = Math.floor(hash2(i, 71) * W); y = yH + Math.floor(hash2(i, 72) * (yB - yH));
            rect(ctx, x, y, hash2(i, 73) < 0.5 ? 2 : 1, 1, hash2(i, 74) < 0.45 ? sandHi : sandLo);
        }
        var shC = C([112, 102, 70], P);
        for (i = 0; i < w.shrubs.length; i++) ell(ctx, w.shrubs[i].x, w.shrubs[i].y, w.shrubs[i].r, 1, shC);
        for (y = yB; y < H; y++) rect(ctx, 0, y, W, 1, css(lit(mix([184, 114, 80], [104, 58, 52], (y - yB) / Math.max(1, H - yB)), P)));
        for (i = 0; i < Math.round(W * (H - yB) / 24); i++) {
            x = Math.floor(hash2(i, 81) * W); y = yB + 1 + Math.floor(hash2(i, 82) * Math.max(1, H - yB - 2));
            rect(ctx, x, y, hash2(i, 83) < 0.4 ? 2 : 1, 1, hash2(i, 84) < 0.4 ? sandHi : sandLo);
        }
        // Pista de tierra frente al mirador.
        var trk = C([134, 78, 58], P);
        for (x = 0; x < W; x += 2) { rect(ctx, x, yB + 3, 1, 1, trk); rect(ctx, x + 1, yB + 5, 1, 1, trk); }

        // Árboles de Josué.
        for (i = 0; i < w.joshuas.length; i++) drawJoshua(ctx, w.joshuas[i], P);

        // Mirador astronómico / estación de pilares solares.
        var st = w.station, stone = C([184, 152, 134], P), stoneD = C([116, 86, 82], P), stoneL = C([226, 198, 174], P);
        rect(ctx, st.x, st.y - 4, st.w, 4, stoneD);
        rect(ctx, st.x, st.y - 5, st.w, 1, stoneL);
        // Pilares solares que enmarcan el mirador.
        rect(ctx, st.x + 2, st.y - st.pilH, 4, st.pilH - 4, stone);
        rect(ctx, st.x + 2, st.y - st.pilH, 1, st.pilH - 4, stoneL);
        rect(ctx, st.x + st.w - 6, st.y - st.pilH, 4, st.pilH - 4, stone);
        rect(ctx, st.x + st.w - 3, st.y - st.pilH, 1, st.pilH - 4, stoneD);
        // Cabina/consola de telemetría.
        rect(ctx, st.x + 8, st.y - 11, st.w - 16, 6, C([82, 76, 94], P));
        rect(ctx, st.x + 8, st.y - 11, st.w - 16, 1, C([154, 150, 170], P));
        for (i = 0; i < st.wins.length; i++) {
            var wn = st.wins[i], on = hash2(wn.seed, Math.floor(hour * 2)) < occupancy(hour) + 0.35;
            rect(ctx, wn.x, wn.y, 3, 2, on ? (wn.seed % 2 ? "#ffd884" : "#8cecff") : C([46, 52, 74], P));
        }
        // Antena de telemetría.
        rect(ctx, st.dishX, st.y - st.pilH - 5, 1, 6, C(METAL_D, P));
        ell(ctx, st.dishX, st.y - st.pilH - 6, 3, 1, C(METAL, P));

        // Telescopios sobre trípodes apuntando al eclipse.
        var trip = C([60, 58, 70], P), tube = C([232, 232, 240], P);
        for (i = 0; i < w.scopes.length; i++) {
            var sc = w.scopes[i];
            var ang = Math.atan2(w.ecl.y - (sc.y - 10), w.ecl.x - sc.x);
            var dx = Math.cos(ang), dy = Math.sin(ang);
            for (k = 0; k < 8; k++) {
                rect(ctx, sc.x - Math.round(k * 0.45), sc.y - 8 + k, 1, 1, trip);
                rect(ctx, sc.x + Math.round(k * 0.45), sc.y - 8 + k, 1, 1, trip);
            }
            rect(ctx, sc.x, sc.y - 8, 1, 8, trip);
            for (k = -3; k <= 6; k++) rect(ctx, Math.round(sc.x + dx * k), Math.round(sc.y - 10 + dy * k), 2, 2, tube);
            rect(ctx, Math.round(sc.x + dx * 7), Math.round(sc.y - 10 + dy * 7), 1, 1, "#9ef0ff");
        }

        // Piedras de la fogata.
        for (k = -4; k <= 4; k += 2) rect(ctx, w.fire.x + k, w.fire.y, 2, 1, stoneD);

        // Camioneta camper retro-científica con poste de guirnalda.
        var cm = w.camper;
        rect(ctx, cm.poleX, cm.y - 15, 1, 15, C([96, 86, 82], P));
        rect(ctx, cm.x, cm.y - cm.h - 1, cm.w, cm.h - 2, C([232, 222, 202], P));
        rect(ctx, cm.x + 1, cm.y - cm.h - 2, cm.w - 2, 1, C([248, 242, 226], P));
        rect(ctx, cm.x, cm.y - 8, cm.w, 3, C([62, 146, 156], P));
        var wGlow = "#ffd88c";
        rect(ctx, cm.x + 4, cm.y - cm.h + 1, 9, 4, wGlow);
        rect(ctx, cm.x + 25, cm.y - cm.h + 1, 10, 5, wGlow);
        disc(ctx, cm.x + 9, cm.y - 2, 3, "#262228"); disc(ctx, cm.x + 9, cm.y - 2, 1, C(METAL_D, P));
        disc(ctx, cm.x + 30, cm.y - 2, 3, "#262228"); disc(ctx, cm.x + 30, cm.y - 2, 1, C(METAL_D, P));
    }

    function drawEclipseFront(ctx, w, P) {
        var H = w.H, rDk = C([86, 46, 46], P), rMd = C([138, 76, 58], P), rHi = C([204, 130, 86], P);
        var ag = C([78, 102, 60], P), agL = C([116, 138, 78], P);
        for (var i = 0; i < w.eclFront.length; i++) {
            var f = w.eclFront[i];
            if (f.kind === "rock") {
                ell(ctx, f.x, H + 1, f.r + 2, f.r, rDk);
                ell(ctx, f.x - 1, H, f.r, Math.max(2, f.r - 1), rMd);
                rect(ctx, f.x - f.r + 1, H - f.r + 1, 3, 1, rHi);
            } else {
                for (var k = -2; k <= 2; k++) {
                    var ah = f.r + 2 - Math.abs(k);
                    for (var s = 0; s < ah; s++) rect(ctx, f.x + Math.round(k * s * 0.45), H - s, 1, 1, k < 0 ? agL : ag);
                }
            }
        }
    }

    function drawEclipseAmbient(ctx, w, P, t) {
        var i, nk = nightK(P), tick = Math.floor(t * 4), blink = w.cvBlink > 0;
        twinkle(ctx, w, t, 0.5 + 0.5 * nk);

        // Corona animada: serpentinas tenues pulsando y protuberancias cromosféricas rosadas.
        var E = w.ecl, cx = E.x, cy = E.y, R0 = E.r;
        for (i = 0; i < 12; i++) {
            var a = i / 12 * Math.PI * 2 + E.tilt;
            var ec = Math.abs(Math.cos(a - E.tilt));
            var len = R0 * (1.2 + ec * 1.9 + 0.25 * Math.sin(t * 0.9 + i));
            var al = (0.14 + 0.08 * Math.sin(t * 1.1 + i * 1.7)) * (1 - (P.rain || 0) * 0.5);
            ctx.globalAlpha = al;
            for (var s = 2; s < len; s += 2) {
                var px0 = Math.round(cx + Math.cos(a) * (R0 + s)), py0 = Math.round(cy + Math.sin(a) * (R0 + s));
                if (px0 >= 0 && px0 < w.W && py0 >= 0 && py0 < w.sky[px0]) rect(ctx, px0, py0, 1, 1, "#fff2d0");
            }
        }
        ctx.globalAlpha = 1;
        for (i = 0; i < E.proms.length; i++) {
            var pm = E.proms[i], pxp = Math.round(cx + Math.cos(pm.a) * (R0 + 0.6)), pyp = Math.round(cy + Math.sin(pm.a) * (R0 + 0.6));
            var sz = pm.sz + (E.diamondT > 0 ? 1 : 0);
            ctx.globalAlpha = 0.7 + 0.25 * Math.sin(t * 2.2 + i);
            rect(ctx, pxp - Math.floor(sz / 2), pyp - Math.floor(sz / 2), sz, sz, css(pm.col));
        }
        ctx.globalAlpha = 1;

        // Anillo de diamante y Perlas de Baily en el limbo del eclipse.
        var dx = Math.round(cx + Math.cos(E.diamondAng) * (R0 + 0.5));
        var dy = Math.round(cy + Math.sin(E.diamondAng) * (R0 + 0.5));
        var dPulse = E.diamondT > 0 ? clamp(E.diamondT / 1.8, 0.5, 1.8) : (OPT.noFlash ? 0.65 : (0.55 + 0.35 * Math.sin(t * 1.4)));
        var ray = Math.round((5 + 5 * dPulse) * (R0 / 18));
        ctx.globalAlpha = 0.24 * Math.min(1.4, dPulse);
        disc(ctx, dx, dy, Math.max(4, Math.round(ray * 0.7)), "#fff4d0");
        ctx.globalAlpha = 0.72 * Math.min(1.3, dPulse);
        rect(ctx, dx - ray, dy, ray * 2 + 1, 1, "#fffce8");
        rect(ctx, dx, dy - Math.round(ray * 0.8), 1, Math.round(ray * 1.6) + 1, "#fffce8");
        ctx.globalAlpha = 1;
        rect(ctx, dx - 1, dy - 1, 3, 3, "#ffffff");
        // Perla de Baily vecina.
        var bx = Math.round(cx + Math.cos(E.diamondAng + 0.16) * (R0 + 0.5)), by = Math.round(cy + Math.sin(E.diamondAng + 0.16) * (R0 + 0.5));
        rect(ctx, bx, by, 2, 2, "#fff2c8");

        // Campamentos lejanos con fogatita titilando.
        for (i = 0; i < w.farFires.length; i++) {
            var ff = w.farFires[i];
            ctx.globalAlpha = 0.28; disc(ctx, ff.x, ff.y, 4, "#ffa050"); ctx.globalAlpha = 1;
            rect(ctx, ff.x, ff.y, 2, 1, (OPT.noFlash || hash2(i, tick) > 0.35) ? "#ffd078" : "#ff8840");
        }

        // Fogata del campamento (usa drawFlames y drawSmoke de scene.js).
        drawSmoke(ctx, P, w.fire.x, w.fire.y - 6, t, 1, 0.55);
        drawFlames(ctx, w.fire.x, w.fire.y, t);

        // Luces del mirador y guirnalda de foquitos de la camioneta camper.
        var st = w.station;
        if (OPT.noFlash || blink || ((t + 0.2) % 2) < 0.6) {
            ctx.globalAlpha = 0.25; rect(ctx, st.dishX - 1, st.y - st.pilH - 8, 3, 3, "#ff9048"); ctx.globalAlpha = 1;
            rect(ctx, st.dishX, st.y - st.pilH - 7, 1, 1, "#ffd080");
        }
        rect(ctx, st.x + 3, st.y - st.pilH, 2, 1, "#ffd884");
        rect(ctx, st.x + st.w - 5, st.y - st.pilH, 2, 1, "#ffd884");
        if (blink) {
            for (i = 0; i < st.wins.length; i++) if (OPT.noFlash || (tick + i) % 2) rect(ctx, st.wins[i].x, st.wins[i].y, 3, 2, "#fff0b0");
        }
        var bulbs = w.camper.bulbs;
        for (i = 0; i < bulbs.length; i++) {
            var b = bulbs[i], al = blink && !OPT.noFlash ? ((tick + b.i) % 2 ? 1 : 0.35) : (0.7 + 0.3 * nk);
            ctx.globalAlpha = 0.22 * al; rect(ctx, b.x - 1, b.y - 1, 3, 3, css(b.col));
            ctx.globalAlpha = al; rect(ctx, b.x, b.y, 1, 1, css(mix(b.col, [255, 255, 255], 0.35)));
        }
        ctx.globalAlpha = 1;
    }

    function spawnProbe(w, R, y) {
        var d = R() < 0.5 ? 1 : -1;
        w.probes.push({ x: d > 0 ? -12 : w.W + 12, y: y === undefined ? Math.round(w.H * (0.1 + R() * 0.28)) : y,
            dir: d, sp: 14 + R() * 10, ph: R() * 6 });
    }

    function stepEclipse(w, dt, hour, P) {
        var R = Math.random, T = w.timers, W = w.W, i;
        cosmosCalm(w);
        if (w.cvBlink > 0) w.cvBlink -= dt;
        if (w.ecl.diamondT > 0) w.ecl.diamondT = Math.max(0, w.ecl.diamondT - dt);
        if (w.fireBoost > 0) {
            w.fireBoost = Math.max(0, w.fireBoost - dt);
            if (R() < dt * 20 && w.fireSparks.length < 60)
                w.fireSparks.push({ x: w.fire.x + (R() - 0.5) * 4, y: w.fire.y - 3, vx: (R() - 0.5) * 8, vy: -(14 + R() * 14), life: 0, max: 1.2 + R() * 0.8 });
        }
        for (i = w.fireSparks.length - 1; i >= 0; i--) {
            var fs = w.fireSparks[i];
            fs.life += dt; fs.x += fs.vx * dt; fs.y += fs.vy * dt; fs.vy += 4 * dt;
            if (fs.life > fs.max) w.fireSparks.splice(i, 1);
        }
        for (i = 0; i < w.scopes.length; i++) if (w.scopes[i].pingT > 0) w.scopes[i].pingT = Math.max(0, w.scopes[i].pingT - dt);

        // Observadores / exploradores.
        var nW = 0;
        for (i = 0; i < w.critters.length; i++) if (w.critters[i].kind === "cvWatcher") nW++;
        T.cvWatcher -= dt;
        if (T.cvWatcher <= 0) {
            T.cvWatcher = 5 + R() * 9;
            if (nW < Math.max(3, Math.round((3 + 2.5 * busy(hour)) * Math.max(1, W / 480)))) spawnWatcher(w, R);
        }
        for (i = w.critters.length - 1; i >= 0; i--) {
            var c = w.critters[i];
            if (c.kind !== "cvWatcher") continue;
            if (c.wave > 0) c.wave = Math.max(0, c.wave - dt);
            if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
            c.tm -= dt;
            if (c.state === "walk") {
                c.x += c.dir * c.speed * dt; c.dist += c.speed * dt;
                if (c.tm <= 0 && c.x > 12 && c.x < W - 12) {
                    c.state = "gaze"; c.tm = 4 + R() * 7;
                    c.dir = c.x < w.ecl.x ? 1 : -1;
                    if (R() < 0.28) c.flash = 0.25;
                }
            } else if (c.tm <= 0) {
                c.state = "walk"; c.tm = 6 + R() * 12;
                if (R() < 0.35) c.dir = -c.dir;
            }
            if (c.x < -14 || c.x > W + 14) w.critters.splice(i, 1);
        }

        // Camioneta de expedición (VEHICLES.cvJeep).
        var jeep = null;
        for (i = 0; i < w.cars.length; i++) if (w.cars[i].kind === "cvJeep") jeep = w.cars[i];
        if (!jeep) {
            T.jeep -= dt;
            if (T.jeep <= 0) {
                T.jeep = 18 + R() * 34;
                var jd = R() < 0.5 ? 1 : -1;
                w.cars.push({ kind: "cvJeep", x: jd > 0 ? -16 : W + 16, y: w.yB + 5, dir: jd, speed: 9, base: 8 + R() * 4, ph: 0, stopT: 0, next: 6 + R() * 10, flash: 0 });
            }
        } else {
            jeep.ph += dt;
            if (jeep.flash > 0) jeep.flash = Math.max(0, jeep.flash - dt);
            if (jeep.stopT > 0) { jeep.stopT -= dt; jeep.speed = 0; }
            else {
                jeep.speed = jeep.base;
                jeep.next -= dt;
                if (jeep.next <= 0 && jeep.x > 24 && jeep.x < W - 24) { jeep.stopT = 3 + R() * 4; jeep.next = 12 + R() * 16; }
            }
        }

        // Sondas solares de gran altitud.
        T.probe -= dt;
        if (T.probe <= 0) { T.probe = 14 + R() * 24; if (w.probes.length < 2) spawnProbe(w, R); }
        for (i = w.probes.length - 1; i >= 0; i--) {
            var pr = w.probes[i];
            pr.x += pr.dir * pr.sp * dt;
            if (pr.x < -20 || pr.x > W + 20) w.probes.splice(i, 1);
        }

        // Aves del desierto planeando sobre las mesetas.
        T.hawk -= dt;
        if (T.hawk <= 0) {
            T.hawk = 12 + R() * 22;
            if (w.hawks.length < 3 && P.rain < 0.3) {
                var hd = R() < 0.5 ? 1 : -1;
                w.hawks.push({ x: hd > 0 ? -12 : W + 12, y: Math.round(w.H * (0.28 + R() * 0.24)), dir: hd, sp: 9 + R() * 5, ph: R() * 6 });
            }
        }
        for (i = w.hawks.length - 1; i >= 0; i--) {
            var hk = w.hawks[i];
            hk.x += hk.dir * hk.sp * dt; hk.ph += dt;
            if (hk.x < -18 || hk.x > W + 18) w.hawks.splice(i, 1);
        }

        // Meteoritos durante la totalidad.
        T.cvMeteor -= dt;
        if (T.cvMeteor <= 0) {
            T.cvMeteor = 16 + R() * 26;
            if (P.rain < 0.3) meteorAt(w, Math.round(W * (0.15 + R() * 0.7)), Math.round(w.H * (0.1 + R() * 0.24)), R);
        }
        stepClock(w, dt, R, [[255, 214, 118], [255, 250, 236]]);
    }

    function drawEclipseLife(ctx, w, P, t) {
        var i;
        // Sondas solares cruzando la totalidad.
        for (i = 0; i < w.probes.length; i++) {
            var pr = w.probes[i], px0 = Math.round(pr.x), py0 = Math.round(pr.y + Math.sin(t + pr.ph));
            if (px0 < 0 || px0 >= w.W || py0 >= w.sky[px0]) continue;
            ctx.globalAlpha = 0.28; rect(ctx, px0 - pr.dir * 8, py0, 6, 1, "#ffd890"); ctx.globalAlpha = 1;
            rect(ctx, px0 - 4, py0, 3, 1, "#d8a848"); rect(ctx, px0 + 2, py0, 3, 1, "#d8a848");
            rect(ctx, px0 - 1, py0 - 1, 3, 2, "#eef0f8");
            if (OPT.noFlash || Math.floor(t * 3 + pr.ph) % 2 === 0) rect(ctx, px0, py0 - 2, 1, 1, "#ff6858");
        }
        drawClock(ctx, w, P, t);

        // Aves del desierto planeando.
        var hc = C([46, 32, 42], P);
        for (i = 0; i < w.hawks.length; i++) {
            var hk = w.hawks[i], hx = Math.round(hk.x), hy = Math.round(hk.y + Math.sin(hk.ph * 1.1) * 3);
            var up = Math.sin(hk.ph * 3.5) > 0.4;
            if (up) { rect(ctx, hx - 3, hy, 2, 1, hc); rect(ctx, hx - 1, hy + 1, 3, 1, hc); rect(ctx, hx + 2, hy, 2, 1, hc); }
            else { rect(ctx, hx - 3, hy + 1, 7, 1, hc); rect(ctx, hx, hy, 1, 1, hc); }
        }

        // Pulso de calibración del telescopio hacia el eclipse cuando el usuario toca uno.
        for (i = 0; i < w.scopes.length; i++) {
            var sc = w.scopes[i];
            if (sc.pingT <= 0) continue;
            var ang = Math.atan2(w.ecl.y - (sc.y - 10), w.ecl.x - sc.x);
            var dx = Math.cos(ang), dy = Math.sin(ang);
            var dist = Math.round(Math.min(w.H * 0.5, Math.sqrt((w.ecl.x - sc.x) * (w.ecl.x - sc.x) + (w.ecl.y - sc.y + 10) * (w.ecl.y - sc.y + 10)) - w.ecl.r));
            for (var s = 8; s < dist; s += 3) {
                ctx.globalAlpha = clamp(sc.pingT / 1.4, 0, 1) * (1 - s / dist) * 0.65;
                rect(ctx, Math.round(sc.x + dx * s), Math.round(sc.y - 10 + dy * s), 1, 1, "#ffe8a0");
            }
            ctx.globalAlpha = 1;
        }

        // Estallido extra del anillo de diamante si el usuario tocó el eclipse.
        if (w.ecl.diamondT > 0) {
            var E = w.ecl, dx2 = Math.round(E.x + Math.cos(E.diamondAng) * (E.r + 0.5)), dy2 = Math.round(E.y + Math.sin(E.diamondAng) * (E.r + 0.5));
            var k = clamp(E.diamondT / 3, 0, 1);
            ctx.globalAlpha = 0.25 * k;
            disc(ctx, dx2, dy2, Math.round(E.r * (0.55 + 0.45 * k)), "#fff8d8");
            ctx.globalAlpha = 1;
        }

        // Chispas de la fogata al avivarla.
        for (i = 0; i < w.fireSparks.length; i++) {
            var fs = w.fireSparks[i];
            ctx.globalAlpha = clamp(1 - fs.life / fs.max, 0, 1);
            rect(ctx, Math.round(fs.x), Math.round(fs.y), 1, 1, fs.life < 0.4 ? "#fff4b0" : "#ff9440");
        }
        ctx.globalAlpha = 1;
    }

    function pokeEclipse(w, x, y) {
        var R = Math.random, i;
        var wt = hitCritter(w, x, y, "cvWatcher", 5, 13);
        if (wt) { wt.wave = 2.2; wt.state = "gaze"; wt.tm = 4; wt.dir = wt.x < w.ecl.x ? 1 : -1; wt.flash = 0.25; return "watcher"; }
        for (i = 0; i < w.cars.length; i++) {
            var v = w.cars[i];
            if (v.kind === "cvJeep" && Math.abs(x - v.x) < 11 && y > v.y - 13 && y < v.y + 2) { v.stopT = 3.5; v.flash = 0.35; return "jeep"; }
        }
        // Eclipse: dispara el efecto Anillo de Diamante.
        var E = w.ecl, ed = Math.sqrt((x - E.x) * (x - E.x) + (y - E.y) * (y - E.y));
        if (ed <= E.r * 2.2) { E.diamondT = 3.5; return "eclipse"; }
        // Fogata: aviva llamas y suelta chispas.
        if (Math.abs(x - w.fire.x) < 10 && y >= w.fire.y - 14 && y <= w.fire.y + 4) { w.fireBoost = 3; return "fire"; }
        // Telescopios: dispara haz de medición hacia el eclipse.
        for (i = 0; i < w.scopes.length; i++) {
            var sc = w.scopes[i];
            if (Math.abs(x - sc.x) < 8 && y >= sc.y - 16 && y <= sc.y + 3) { sc.pingT = 2.2; return "telescope"; }
        }
        // Camioneta camper o mirador: parpadea guirnalda y pantallas.
        var cm = w.camper, st = w.station;
        if ((x >= cm.poleX - 2 && x <= cm.x + cm.w + 2 && y >= cm.y - cm.h - 4 && y <= cm.y + 3) ||
            (x >= st.x - 2 && x <= st.x + st.w + 2 && y >= st.y - st.pilH - 4 && y <= st.y + 3)) {
            w.cvBlink = 3; return "station";
        }
        var sx = clamp(Math.round(x), 0, w.W - 1);
        if (y < w.sky[sx]) {
            if (R() < 0.55) meteorAt(w, x, y, R);
            else spawnProbe(w, R, Math.round(y));
            return "sky";
        }
        return null;
    }

    CRITTERS.cvWatcher = drawWatcher;
    VEHICLES.cvJeep = drawJeep;
    SCENES.eclipse = { create: createEclipse, draw: drawEclipse, front: drawEclipseFront, ambient: drawEclipseAmbient,
        step: stepEclipse, life: drawEclipseLife, tint: tintEclipse, poke: pokeEclipse };
})();
