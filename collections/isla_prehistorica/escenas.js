// Colección descargable en código: Isla Prehistórica (motor pixel-city v2).
// Registra tres escenarios en SCENES:
//   - valle_saurios: volcán humeante con lava, selva exuberante, río turquesa, torre de vigilancia,
//     nido de huevos, braquiosaurios y velociraptores.
//   - ruinas_selva: arco antiguo de piedra cubierto de raíces y musgo, glifo luminoso, antorchas,
//     T-Rex patrullando, triceratops, exploradores y todoterreno safari con faros.
//   - laguna_pterosaurios: acantilados basálticos con cascada animada, laguna reflectante,
//     bandadas de pterosaurios, plesiosaurio emergiendo, estegosaurios y flora bioluminiscente.
(function () {
    "use strict";

    // ---------- paletas y utilidades locales ----------

    var SELVA_L = [96, 154, 74];
    var SELVA_M = [60, 112, 62];
    var SELVA_S = [36, 74, 48];
    var SELVA_O = [22, 48, 34];
    var TIERRA_L = [164, 128, 86];
    var TIERRA_M = [128, 94, 62];
    var TIERRA_S = [88, 62, 42];
    var ROCA_L = [148, 142, 136];
    var ROCA_M = [110, 108, 112];
    var ROCA_S = [74, 74, 84];
    var ROCA_O = [48, 50, 62];
    var MUSGO_L = [124, 178, 92];
    var MUSGO_M = [76, 130, 68];
    var PIEDRA_L = [212, 198, 166];
    var PIEDRA_M = [174, 160, 132];
    var PIEDRA_S = [132, 122, 104];
    var PIEDRA_O = [88, 82, 74];
    var HONGO_CYAN = [118, 255, 224];
    var HONGO_VIO = [168, 140, 255];

    var EXP_TOPS = ["#c4b07e", "#768a5c", "#b88a56", "#8c9c74", "#d0be92", "#687a52"];
    var EXP_BOTS = ["#4e4638", "#5c503e", "#3d4638", "#685840"];
    var EXP_PACKS = ["#8c623a", "#5c7048", "#a47440", "#765438"];
    var FLOR_COLS = [[236, 76, 66], [248, 200, 74], [240, 118, 168], [250, 138, 60]];

    // Línea entera de pixel art (Bresenham) usando fillRect.
    function ipLine(ctx, x0, y0, x1, y1, col, w) {
        if (!isFinite(x0) || !isFinite(y0) || !isFinite(x1) || !isFinite(y1)) return;
        x0 = Math.round(x0); y0 = Math.round(y0);
        x1 = Math.round(x1); y1 = Math.round(y1);
        w = Math.max(1, Math.round(w || 1));
        ctx.fillStyle = col;
        var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
        var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        var err = dx - dy, off = Math.floor(w / 2);
        while (true) {
            ctx.fillRect(x0 - off, y0 - off, w, w);
            if (x0 === x1 && y0 === y1) break;
            var e2 = err * 2;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }

    // Mezcla un color base con iluminación ambiental y neblina atmosférica.
    function ipCol(c, P, haze) {
        var k = lit(c, P);
        if (haze) k = mix(k, P.haze, haze);
        return k;
    }

    // Perfil suave de terreno/selva generado únicamente con R.
    function ipMakeProfile(R, W, base, amp, freq1, freq2) {
        var out = [], p1 = R() * 6.28, p2 = R() * 6.28, p3 = R() * 6.28;
        for (var x = 0; x < W; x++) {
            var y = base + Math.sin(x * freq1 + p1) * amp * 0.55
                + Math.sin(x * freq2 + p2) * amp * 0.3
                + Math.sin(x * (freq2 * 2.1) + p3) * amp * 0.15;
            out.push(Math.round(y));
        }
        return out;
    }

    // Inicializa los arreglos comunes que espera el motor de scene.js.
    function ipInitCommon(w) {
        w.windows = []; w.antennas = []; w.signs = []; w.tvs = []; w.leds = []; w.screens = [];
        w.ads = []; w.bigAds = []; w.refl = []; w.layers = [[], [], []];
        w.lamps = []; w.benches = []; w.trees = []; w.hedge = [];
        w.critters = [];
    }

    // Tinte tropical sutil para el cielo y el ambiente de la isla.
    function ipTintTropical(P, w) {
        var day = 1 - P.night;
        if (day > 0.05) {
            P.hor = mix(P.hor, [186, 232, 224], 0.14 * day * (1 - P.rain * 0.6));
            P.mid = mix(P.mid, [118, 196, 206], 0.08 * day * (1 - P.rain * 0.6));
        } else {
            P.hor = mix(P.hor, [24, 58, 66], 0.22 * P.night);
        }
        // Si el volcán está en erupción, tiñe el horizonte con un resplandor cálido.
        if (w && w.erupt > 0) {
            var e = clamp(w.erupt / 6, 0, 1);
            P.hor = mix(P.hor, [255, 118, 52], 0.28 * e);
            P.cs = mix(P.cs, [140, 60, 44], 0.22 * e);
        }
    }

    // Viste a las personas generadas por el motor como exploradores de expedición.
    function ipStyleExplorers(w, maxPeople, xMin, xMax) {
        var i;
        if (maxPeople !== undefined && w.people.length > maxPeople) {
            w.people.length = maxPeople;
        }
        for (i = 0; i < w.people.length; i++) {
            var p = w.people[i];
            if (!p._ipStyled) {
                var r1 = hash2(p.seed || i, 11), r2 = hash2(p.seed || i, 17);
                p.top = rgb(EXP_TOPS[Math.floor(r1 * EXP_TOPS.length)]);
                p.bottom = rgb(EXP_BOTS[Math.floor(r2 * EXP_BOTS.length)]);
                p.hat = !p.kid;
                p.pack = !p.kid && r1 < 0.8 ? rgb(EXP_PACKS[Math.floor(r2 * EXP_PACKS.length)]) : null;
                p.bike = false;
                p.skate = false;
                p.dog = null;
                p.phone = false;
                if (w.hour >= 19 || w.hour < 6.2) p.torch = r2 < 0.72;
                p._ipStyled = true;
            }
            if (xMin !== undefined && xMax !== undefined) {
                if (p.x < xMin) { p.x = xMin; p.dir = 1; }
                else if (p.x > xMax) { p.x = xMax; p.dir = -1; }
            }
        }
    }

    // ---------- dibujo de vegetación tropical y elementos de selva ----------

    // Banda densa de vegetación selvática con copas redondas y textura interior.
    function ipDrawCanopy(ctx, profile, yBot, cL, cM, cS, cO, P, haze, seed) {
        var W = profile.length, x, y;
        var colL = css(ipCol(cL, P, haze));
        var colM = css(ipCol(cM, P, haze));
        var colS = css(ipCol(cS, P, haze));
        var colO = css(ipCol(cO, P, haze));
        for (x = 0; x < W; x++) {
            var h = profile[x];
            if (h < yBot) rect(ctx, x, h, 1, yBot - h, colS);
        }
        for (x = 0; x < W; x += 6) {
            var hy = profile[x];
            var rad = 4 + Math.floor(hash2(x, seed + 1) * 6);
            var cy = hy + Math.floor(hash2(x, seed + 2) * 4) - 1;
            ell(ctx, x, cy + 1, rad, Math.max(2, Math.round(rad * 0.65)), colS);
            ell(ctx, x - 1, cy, Math.max(2, rad - 1), Math.max(2, Math.round(rad * 0.55)), colM);
            ell(ctx, x - 2, cy - 1, Math.max(1, Math.round(rad * 0.55)), Math.max(1, Math.round(rad * 0.32)), colL);
        }
        for (x = 0; x < W; x += 4) {
            var top = profile[x] + 4;
            var lim = Math.min(yBot, top + 34);
            for (y = top; y < lim; y += 3) {
                var n = hash2(x * 3 + seed, y * 5 + seed);
                if (n > 0.72) rect(ctx, x, y, 2, 2, colM);
                else if (n < 0.24) rect(ctx, x, y, 2, 2, colO);
            }
        }
    }

    // Palmera jurásica en pixel art con tronco anillado, cocos y pencas arqueadas.
    function ipDrawPalm(ctx, p, P, haze) {
        var trL = css(ipCol([144, 110, 76], P, haze));
        var trD = css(ipCol([92, 68, 46], P, haze));
        var lfL = css(ipCol([108, 166, 78], P, haze));
        var lfM = css(ipCol([64, 120, 62], P, haze));
        var lfS = css(ipCol([38, 78, 48], P, haze));
        var sc = p.sc || 1, h = Math.max(14, Math.round(p.h));
        var i, k, st;
        for (i = 0; i <= h; i++) {
            var u = i / h;
            var px = Math.round(p.x + p.lean * h * u * u);
            var py = Math.round(p.y - i);
            var wd = Math.max(2, Math.round((3.6 - 1.6 * u) * sc));
            rect(ctx, px - Math.floor(wd / 2), py, wd, 1, i % 3 === 0 ? trD : trL);
            rect(ctx, px + Math.floor(wd / 2), py, 1, 1, trD);
        }
        var tx = Math.round(p.x + p.lean * h), ty = Math.round(p.y - h);
        rect(ctx, tx - 2, ty + 1, 2, 2, trD);
        rect(ctx, tx + 1, ty + 1, 2, 2, trD);
        var angs = [-2.85, -2.35, -1.85, -1.25, -0.75, -0.28, 0.15, 2.95];
        for (k = 0; k < angs.length; k++) {
            var a = angs[k] + (hash2(p.seed || 7, k) - 0.5) * 0.22;
            var len = Math.max(7, Math.round((15 + hash2(p.seed || 7, k + 20) * 6) * sc));
            var dx = Math.cos(a), dy = Math.sin(a);
            for (st = 0; st < len; st++) {
                var v = st / Math.max(1, len - 1);
                var fx = Math.round(tx + dx * st);
                var fy = Math.round(ty + dy * st * 0.72 + v * v * 7 * sc);
                rect(ctx, fx, fy, 1, 1, v < 0.6 ? lfL : lfM);
                rect(ctx, fx, fy + 1, 1, 1, lfM);
                if (st > 2 && st % 2 === 0) {
                    var drop = Math.max(1, Math.round((3.5 - v * 2.2) * sc));
                    rect(ctx, fx, fy + 2, 1, drop, v > 0.5 ? lfS : lfM);
                }
            }
        }
    }

    // Helecho gigante en abanico (ideal para primer plano y sotobosque).
    function ipDrawFern(ctx, x, y, size, n, a0, a1, P, darkK) {
        var f = darkK || 1;
        var cL = css(mul(lit([84, 142, 66], P), f));
        var cM = css(mul(lit([48, 96, 52], P), f));
        var cS = css(mul(lit([26, 56, 36], P), f));
        for (var i = 0; i < n; i++) {
            var t = (i + 0.5) / n;
            var ang = a0 + (a1 - a0) * t;
            var len = Math.round(size * (0.72 + 0.34 * Math.sin(Math.PI * t)));
            var dx = Math.cos(ang), dy = Math.sin(ang);
            for (var k = 0; k < len; k++) {
                var u = k / Math.max(1, len - 1);
                var fx = Math.round(x + dx * k);
                var fy = Math.round(y + dy * k + u * u * size * 0.24);
                rect(ctx, fx, fy, 1, 1, u < 0.65 ? cL : cM);
                if (k > 2 && k % 2 === 0) {
                    var w = Math.max(1, Math.round(Math.sin(Math.PI * u) * size * 0.14));
                    var nx = -dy, ny = dx;
                    for (var s = -1; s <= 1; s += 2) {
                        for (var j = 1; j <= w; j++) {
                            rect(ctx, Math.round(fx + nx * j * s), Math.round(fy + ny * j * s), 1, 1,
                                s < 0 && j === 1 ? cL : (j < w ? cM : cS));
                        }
                    }
                }
            }
        }
    }

    // Hoja grande tipo monstera para enmarcar esquinas del primer plano.
    function ipDrawMonstera(ctx, x, y, angRad, len, P) {
        var cL = css(lit([68, 124, 58], P));
        var cM = css(lit([40, 82, 46], P));
        var cS = css(lit([22, 48, 32], P));
        var dx = Math.cos(angRad), dy = Math.sin(angRad), nx = -dy, ny = dx;
        for (var k = 0; k < len; k++) {
            var u = k / Math.max(1, len - 1);
            var fx = x + dx * k, fy = y + dy * k + u * u * len * 0.22;
            var w = Math.round(Math.pow(Math.sin(Math.PI * u), 0.7) * len * 0.22);
            var cut = (k % 7 === 3 || k % 7 === 4) && u > 0.18 && u < 0.85;
            for (var j = -w; j <= w; j++) {
                if (cut && Math.abs(j) > Math.max(2, Math.floor(w / 3))) continue;
                var px = Math.round(fx + nx * j), py = Math.round(fy + ny * j);
                var col = Math.abs(j) <= 1 ? cL : (j < 0 ? (Math.abs(j) < w - 1 ? cM : cL) : (Math.abs(j) > w / 2 ? cS : cM));
                rect(ctx, px, py, 1, 1, col);
            }
        }
    }

    // Flores tropicales bajas.
    function ipDrawFlowers(ctx, list, P) {
        var stem = css(lit([50, 102, 54], P));
        for (var i = 0; i < list.length; i++) {
            var f = list[i];
            rect(ctx, f.x, f.y - 2, 1, 3, stem);
            rect(ctx, f.x - 1, f.y - 3, 3, 1, css(lit(f.col, P)));
            rect(ctx, f.x, f.y - 4, 1, 1, css(lit([250, 224, 110], P)));
        }
    }

    // Luciérnagas tropicales nocturnas (salen cualquier noche sin lluvia).
    function ipDrawFireflies(ctx, w, P, t, y0, y1, coreCol, glowCol) {
        if (P.night < 0.45 || P.rain > 0.25) return;
        var n = Math.max(12, Math.round(w.W / 24));
        var rate = OPT.noFlash ? 0.35 : 1.4;
        var aBase = clamp((P.night - 0.45) * 1.8, 0, 1);
        for (var i = 0; i < n; i++) {
            if (!OPT.noFlash && hash2(i, Math.floor(t * rate + i)) < 0.38) continue;
            var lx = Math.round((hash2(i, 71) * w.W + Math.sin(t * 0.35 + i * 1.7) * 10 + w.W) % w.W);
            var ly = Math.round(y0 + hash2(i, 73) * Math.max(8, y1 - y0) + Math.sin(t * 0.55 + i * 2.1) * 3);
            ctx.globalAlpha = 0.28 * aBase;
            rect(ctx, lx - 1, ly - 1, 3, 3, glowCol || "#c8ff78");
            ctx.globalAlpha = 0.9 * aBase;
            rect(ctx, lx, ly, 1, 1, coreCol || "#eeffb8");
        }
        ctx.globalAlpha = 1;
    }

    // Neblina baja tropical que se arrastra despacio sobre la selva y el agua.
    function ipDrawTropicalMist(ctx, w, P, t, y0, y1, extra) {
        var dawn = (P.hour >= 5 && P.hour < 8.5) || (P.hour >= 17.5 && P.hour < 20.5) ? 0.28 : 0.1;
        var amt = clamp(P.fog + P.rain * 0.35 + dawn + (extra || 0), 0, 0.9);
        if (amt < 0.08) return;
        var col = css(mix(P.fogc, [216, 242, 236], 0.25));
        ctx.fillStyle = col;
        var n = Math.max(8, Math.round(w.W / 44));
        for (var i = 0; i < n; i++) {
            var len = 34 + Math.round(hash2(i, 81) * 64);
            var my = Math.round(y0 + hash2(i, 82) * Math.max(6, y1 - y0));
            var mx = (hash2(i, 83) * (w.W + len) + t * (1.2 + hash2(i, 84) * 2.2)) % (w.W + len) - len;
            ctx.globalAlpha = amt * 0.11;
            ctx.fillRect(Math.round(mx) + 6, my - 1, len - 12, 1);
            ctx.globalAlpha = amt * 0.17;
            ctx.fillRect(Math.round(mx), my, len, 1);
            ctx.globalAlpha = amt * 0.09;
            ctx.fillRect(Math.round(mx) + 8, my + 1, len - 16, 1);
        }
        ctx.globalAlpha = 1;
    }

    // Mariposas tropicales de día cerca de la vegetación baja.
    function ipDrawButterflies(ctx, w, P, t) {
        if (P.night > 0.35 || P.rain > 0.2 || !w.ipFlies) return;
        for (var i = 0; i < w.ipFlies.length; i++) {
            var b = w.ipFlies[i];
            var bx = Math.round(b.x + Math.sin(t * b.sp + b.ph) * b.rx);
            var by = Math.round(b.y + Math.cos(t * b.sp * 1.4 + b.ph) * b.ry);
            var open = Math.floor(t * 7 + b.ph) % 2 === 0;
            var col = css(lit(b.col, P));
            if (open) {
                rect(ctx, bx - 1, by, 1, 1, col);
                rect(ctx, bx + 1, by, 1, 1, col);
                rect(ctx, bx, by + 1, 1, 1, "#2a2420");
            } else {
                rect(ctx, bx, by - 1, 1, 2, col);
            }
        }
    }

    // Ondas de rugido en pixel art (al tocar un dinosaurio).
    function ipDrawRoarWave(ctx, x, y, dir, age, col) {
        if (age <= 0) return;
        var u = 1 - clamp(age / 1.4, 0, 1);
        for (var k = 0; k < 2; k++) {
            var r = Math.round((u * 14) - k * 5);
            if (r < 2 || r > 15) continue;
            ctx.globalAlpha = clamp(1 - r / 16, 0, 0.85);
            var rx = Math.round(x + dir * r);
            rect(ctx, rx, Math.round(y) - 2, 1, 5, col || "#fff2c6");
            rect(ctx, rx - dir, Math.round(y) - 3, 1, 1, col || "#fff2c6");
            rect(ctx, rx - dir, Math.round(y) + 3, 1, 1, col || "#fff2c6");
        }
        ctx.globalAlpha = 1;
    }

    // ---------- pterosaurios animados (compartidos por las 3 escenas) ----------

    function ipSpawnPteros(w, R, count, yMin, yMax, scMin, scMax) {
        w.ipPteros = [];
        for (var i = 0; i < count; i++) {
            var dir = R() < 0.5 ? 1 : -1;
            var sc = scMin + R() * (scMax - scMin);
            w.ipPteros.push({
                x: R() * w.W,
                y: yMin + R() * (yMax - yMin),
                baseY: yMin + R() * (yMax - yMin),
                dir: dir,
                speed: (10 + R() * 10) * (0.7 + sc * 0.4),
                sc: sc,
                ph: R() * 6.28,
                flap: R() < 0.5 ? 1.5 : 0,
                nextFlap: 2 + R() * 5,
                dive: 0,
                colL: [112 + ri(R, -10, 14), 118 + ri(R, -8, 12), 134 + ri(R, -10, 12)],
                colS: [68 + ri(R, -8, 10), 76 + ri(R, -8, 10), 96 + ri(R, -8, 10)]
            });
        }
    }

    function ipStepPteros(w, dt, P, yMin, yMax) {
        if (!w.ipPteros) return;
        var R = Math.random;
        for (var i = 0; i < w.ipPteros.length; i++) {
            var pt = w.ipPteros[i];
            var boost = pt.dive > 0 ? 1.85 : 1;
            if (pt.dive > 0) pt.dive = Math.max(0, pt.dive - dt);
            pt.ph += dt * (pt.flap > 0 ? 7.5 : 1.4);
            pt.x += pt.dir * pt.speed * boost * dt;
            var dy = Math.sin(pt.ph * 0.8) * (pt.dive > 0 ? 5 : 2.2) + (pt.dive > 0 ? Math.sin(pt.dive * 3) * 6 : 0);
            pt.y = clamp(pt.baseY + dy, yMin, yMax);
            if (pt.flap > 0) {
                pt.flap -= dt;
            } else {
                pt.nextFlap -= dt;
                if (pt.nextFlap <= 0) { pt.flap = 1.2 + R() * 1.4; pt.nextFlap = 3.5 + R() * 6; }
            }
            if (pt.dir > 0 && pt.x > w.W + 26) {
                pt.x = -22;
                pt.baseY = yMin + R() * (yMax - yMin);
            } else if (pt.dir < 0 && pt.x < -26) {
                pt.x = w.W + 22;
                pt.baseY = yMin + R() * (yMax - yMin);
            }
        }
    }

    function ipDrawPtero(ctx, pt, P, t) {
        var x = Math.round(pt.x), y = Math.round(pt.y), d = pt.dir, sc = pt.sc;
        var cL = css(ipCol(pt.colL, P, 0.25));
        var cS = css(ipCol(pt.colS, P, 0.25));
        var beak = css(ipCol([168, 146, 108], P, 0.18));
        var flap = pt.flap > 0 ? Math.sin(pt.ph * 1.6) : 0.15 * Math.sin(t * 1.8 + pt.ph);
        var wLen = Math.max(4, Math.round(9 * sc));
        var wy = Math.round(-4 * sc * flap);

        // Alas en V o planeando (membrana sombreada + borde superior iluminado).
        ipLine(ctx, x - d * wLen, y + wy, x - d * Math.round(wLen * 0.4), y + Math.round(wy * 0.5) - 1, cL, 1);
        ipLine(ctx, x - d * Math.round(wLen * 0.4), y + Math.round(wy * 0.5) - 1, x, y, cL, 1);
        ipLine(ctx, x, y, x + d * Math.round(wLen * 0.35), y + Math.round(wy * 0.6) - 1, cL, 1);
        ipLine(ctx, x + d * Math.round(wLen * 0.35), y + Math.round(wy * 0.6) - 1, x + d * wLen, y + Math.round(wy * 0.8), cL, 1);

        // Membrana inferior.
        ipLine(ctx, x - d * (wLen - 1), y + wy + 1, x, y + 1, cS, Math.max(1, Math.round(sc * 1.4)));
        ipLine(ctx, x, y + 1, x + d * (wLen - 1), y + Math.round(wy * 0.8) + 1, cS, Math.max(1, Math.round(sc * 1.2)));

        // Cuerpo, cresta craneal hacia atrás y pico hacia adelante.
        var bl = Math.max(3, Math.round(5 * sc));
        rect(ctx, x - Math.floor(bl / 2), y, bl, Math.max(1, Math.round(2 * sc)), cS);
        // Cresta.
        ipLine(ctx, x + d * Math.round(2 * sc), y - 1, x - d * Math.round(2 * sc), y - Math.max(2, Math.round(3 * sc)), cL, 1);
        // Pico.
        ipLine(ctx, x + d * Math.round(2 * sc), y, x + d * Math.round(6.5 * sc), y + 1, beak, 1);
    }

    // ---------- dinosaurios registrados en CRITTERS (prefijo ip*) ----------

    // 1) Braquiosaurio: saurópodo majestuoso con cuello largo animado y rugido.
    function ipDrawBrachio(ctx, c, P, t) {
        var sc = c.sc || 1, d = c.dir;
        var x = Math.round(c.x), y = Math.round(c.y);
        var haze = c.haze || 0;
        var cL = css(ipCol([134, 162, 126], P, haze));
        var cM = css(ipCol([94, 122, 96], P, haze));
        var cS = css(ipCol([62, 86, 70], P, haze));
        var cBelly = css(ipCol([156, 174, 140], P, haze));
        var eye = "#1c2420";

        var stepPh = c.state === "walk" ? Math.sin(c.dist * 0.55) : 0;
        var legA = Math.round(stepPh * 2.2 * sc);
        var legB = -legA;
        var roar = c.roar > 0 ? Math.sin(clamp(c.roar / 1.4, 0, 1) * Math.PI) : 0;
        var sway = Math.sin(t * 1.1 + c.ph) * 2.2 * sc;
        var eat = c.state === "eat" ? Math.sin(t * 2.4 + c.ph) * 2.5 * sc : 0;

        function px(ox) { return Math.round(x + ox * sc * d); }
        function py(oy) { return Math.round(y + oy * sc); }

        var legW = Math.max(2, Math.round(3 * sc));
        var legH = Math.max(6, Math.round(12 * sc));

        // Sombra en el piso.
        ctx.globalAlpha = 0.22;
        ell(ctx, x, y, Math.round(13 * sc), Math.max(1, Math.round(2 * sc)), "#101814");
        ctx.globalAlpha = 1;

        // Patas lejanas (en sombra).
        rect(ctx, px(-7) - Math.floor(legW / 2) + legB, py(-11), legW, legH, cS);
        rect(ctx, px(5) - Math.floor(legW / 2) + legA, py(-12), legW, legH + 1, cS);

        // Cola larga que se mece suavemente.
        var tailY = py(-9) + Math.round(Math.sin(t * 1.4 + c.ph) * 1.5 * sc);
        ipLine(ctx, px(-10), py(-12), px(-19), py(-10), cM, Math.max(2, Math.round(3 * sc)));
        ipLine(ctx, px(-19), py(-10), px(-27), tailY, cM, Math.max(1, Math.round(2 * sc)));
        ipLine(ctx, px(-10), py(-13), px(-22), py(-11), cL, 1);

        // Torso voluminoso con lomo iluminado y panza clara.
        ell(ctx, px(-1), py(-14), Math.round(11 * sc), Math.round(5.5 * sc), cM);
        ell(ctx, px(4), py(-16), Math.round(6.5 * sc), Math.round(4.5 * sc), cM);
        ell(ctx, px(-1), py(-11), Math.round(8.5 * sc), Math.max(2, Math.round(2.4 * sc)), cBelly);
        ipLine(ctx, px(-10), py(-16), px(7), py(-19), cL, Math.max(1, Math.round(1.6 * sc)));

        // Manchas en el costado.
        var sp = Math.max(1, Math.round(1.5 * sc));
        rect(ctx, px(-5), py(-15), sp, sp, cS);
        rect(ctx, px(0), py(-16), sp, sp, cS);
        rect(ctx, px(4), py(-14), sp, sp, cS);

        // Patas cercanas (luz y sombra).
        var bx1 = px(-9) - Math.floor(legW / 2) + legA;
        var bx2 = px(7) - Math.floor(legW / 2) + legB;
        rect(ctx, bx1, py(-12), legW, legH + 1, cM);
        rect(ctx, d > 0 ? bx1 : bx1 + legW - 1, py(-12), 1, legH, cL);
        rect(ctx, bx2, py(-14), legW, legH + 3, cM);
        rect(ctx, d > 0 ? bx2 : bx2 + legW - 1, py(-14), 1, legH + 2, cL);

        // Cuello largo articulado (se alza al rugir y se estira al comer).
        var nx0 = px(7), ny0 = py(-18);
        var nx1 = Math.round(px(12) + sway * 0.6 + d * eat * 0.4);
        var ny1 = Math.round(py(-28) - roar * 3 * sc);
        var hx = Math.round(px(15) + sway + d * eat);
        var hy = Math.round(py(-37) - roar * 5 * sc + (c.state === "eat" ? 2 * sc : 0));
        var nw = Math.max(2, Math.round(3.6 * sc));
        ipLine(ctx, nx0, ny0, nx1, ny1, cM, nw);
        ipLine(ctx, nx1, ny1, hx, hy, cM, Math.max(2, Math.round(2.6 * sc)));
        ipLine(ctx, nx0 - d, ny0 - 1, hx - d, hy - 1, cL, 1);

        // Cabeza con cresta nasal, boca y ojo.
        var headW = Math.max(4, Math.round(5.5 * sc)), headH = Math.max(2, Math.round(3 * sc));
        rect(ctx, d > 0 ? hx - 1 : hx - headW + 1, hy - Math.round(1.5 * sc), headW, headH, cM);
        rect(ctx, d > 0 ? hx - 1 : hx - headW + 2, hy - Math.round(2.2 * sc), Math.max(2, Math.round(2.5 * sc)), 1, cL);
        rect(ctx, hx + d * Math.round(1.5 * sc), hy - 1, 1, 1, eye);
        if (roar > 0.2) {
            // Boca abierta y ondas de rugido.
            rect(ctx, hx + d * Math.round(2 * sc), hy + 1, Math.max(2, Math.round(2.5 * sc)), 1, "#c85a4a");
            ipDrawRoarWave(ctx, hx + d * Math.round(5 * sc), hy, d, c.roar, "#ffe8a0");
        }
    }

    // 2) Velociraptor / Compsognathus ágil entre helechos.
    function ipDrawRaptor(ctx, c, P, t) {
        var d = c.dir, x = Math.round(c.x), y = Math.round(c.y) - Math.round((c.jump || 0) * 6);
        var cL = css(lit([164, 134, 72], P));
        var cM = css(lit([122, 92, 52], P));
        var cS = css(lit([76, 56, 36], P));
        var crest = css(lit([212, 84, 52], P));
        var stride = c.state === "run" ? Math.floor(c.dist * 1.4) % 2 : (c.state === "walk" ? Math.floor(c.dist * 0.8) % 2 : 0);

        function rx(ox, w) { return d > 0 ? x + ox : x - ox - w + 1; }
        // Cola horizontal rígida.
        rect(ctx, rx(-8, 6), y - 5, 6, 1, cM);
        rect(ctx, rx(-10, 3), y - 6, 3, 1, cL);
        // Cuerpo inclinado.
        rect(ctx, rx(-2, 5), y - 6, 5, 3, cM);
        rect(ctx, rx(-2, 4), y - 6, 4, 1, cL);
        rect(ctx, rx(-1, 1), y - 5, 1, 1, cS);
        rect(ctx, rx(1, 1), y - 5, 1, 1, cS);
        // Cuello, cabeza con hocico y cresta de plumas.
        rect(ctx, rx(2, 2), y - 8, 2, 2, cM);
        rect(ctx, rx(3, 4), y - 9, 4, 2, cL);
        rect(ctx, rx(2, 2), y - 10, 2, 1, crest);
        rect(ctx, rx(4, 1), y - 9, 1, 1, P.night > 0.5 ? "#ffe060" : "#1c1814");
        // Piernas rápidas.
        if (stride) {
            rect(ctx, rx(-2, 2), y - 3, 2, 2, cS); rect(ctx, rx(-3, 2), y - 1, 2, 1, cS);
            rect(ctx, rx(2, 1), y - 3, 1, 2, cM); rect(ctx, rx(3, 2), y - 1, 2, 1, cM);
        } else {
            rect(ctx, rx(-1, 1), y - 3, 1, 3, cS);
            rect(ctx, rx(1, 2), y - 3, 2, 2, cM); rect(ctx, rx(1, 2), y - 1, 2, 1, cM);
        }
    }

    // 3) T-Rex depredador de las ruinas (con mandíbula animada, ojos brillantes de noche y rugido).
    function ipDrawTrex(ctx, c, P, t) {
        var sc = c.sc || 1, d = c.dir;
        var x = Math.round(c.x), y = Math.round(c.y);
        var cL = css(lit([136, 118, 80], P));
        var cM = css(lit([96, 84, 58], P));
        var cS = css(lit([60, 54, 40], P));
        var cStripe = css(lit([52, 46, 36], P));
        var cBelly = css(lit([154, 142, 108], P));
        var night = P.night > 0.45;
        var roar = c.roar > 0 ? Math.sin(clamp(c.roar / 1.6, 0, 1) * Math.PI) : 0;
        var walkPh = c.state === "patrol" ? Math.sin(c.dist * 0.45) : 0;
        var bob = c.state === "patrol" ? Math.abs(Math.round(walkPh * 1.2 * sc)) : 0;
        var legA = Math.round(walkPh * 3 * sc), legB = -legA;

        function px(ox) { return Math.round(x + ox * sc * d); }
        function py(oy) { return Math.round(y + oy * sc - bob); }

        // Sombra pesada.
        ctx.globalAlpha = 0.28;
        ell(ctx, x, y + 1, Math.round(12 * sc), Math.max(2, Math.round(2.5 * sc)), "#0e120e");
        ctx.globalAlpha = 1;

        // Pierna lejana.
        var lw = Math.max(3, Math.round(4 * sc));
        rect(ctx, px(-1) - Math.floor(lw / 2) + legB, py(-11), lw, Math.round(6 * sc), cS);
        rect(ctx, px(-1) - Math.floor(lw / 2) + legB + d, py(-5), Math.max(2, Math.round(2.5 * sc)), Math.round(5 * sc), cS);
        rect(ctx, px(-1) + legB, y - 1, Math.round(4 * sc), 1, cS);

        // Cola poderosa contrapesando.
        var tw = Math.sin(t * 1.8 + c.ph) * 2 * sc;
        ipLine(ctx, px(-6), py(-13), px(-16), py(-14), cM, Math.max(3, Math.round(4.5 * sc)));
        ipLine(ctx, px(-16), py(-14), px(-25), Math.round(py(-12) + tw), cM, Math.max(2, Math.round(2.5 * sc)));
        ipLine(ctx, px(-6), py(-15), px(-18), py(-15), cL, 1);

        // Torso musculoso con rayas atigradas y panza clara.
        ell(ctx, px(0), py(-14), Math.round(9 * sc), Math.round(5.5 * sc), cM);
        ell(ctx, px(1), py(-11), Math.round(6.5 * sc), Math.max(2, Math.round(2.4 * sc)), cBelly);
        ipLine(ctx, px(-7), py(-17), px(6), py(-19), cL, Math.max(1, Math.round(1.6 * sc)));
        for (var s = -5; s <= 4; s += 3) {
            rect(ctx, px(s), py(-18), Math.max(1, Math.round(1.5 * sc)), Math.round(3.5 * sc), cStripe);
        }

        // Pierna cercana con garra.
        rect(ctx, px(-3) - Math.floor(lw / 2) + legA, py(-12), lw, Math.round(7 * sc), cM);
        rect(ctx, px(-3) + legA, py(-12), 1, Math.round(6 * sc), cL);
        rect(ctx, px(-2) - Math.floor(lw / 2) + legA, py(-5), Math.max(2, Math.round(2.5 * sc)), Math.round(5 * sc), cM);
        rect(ctx, d > 0 ? px(-2) + legA : px(-5) + legA, y - 1, Math.round(5 * sc), 1, cS);

        // Brazos pequeños.
        ipLine(ctx, px(6), py(-13), px(9), py(-11), cS, Math.max(1, Math.round(1.4 * sc)));

        // Cuello grueso y cabeza masiva (se levanta y abre mandíbula al rugir).
        var headUp = Math.round(roar * 3 * sc);
        var hx = px(10), hy = py(-21) - headUp;
        ipLine(ctx, px(5), py(-16), hx - d * Math.round(2 * sc), hy + Math.round(2 * sc), cM, Math.max(3, Math.round(4.5 * sc)));
        // Cráneo superior.
        var hw = Math.max(7, Math.round(10 * sc)), hh = Math.max(4, Math.round(4.5 * sc));
        var hx0 = d > 0 ? hx - Math.round(3 * sc) : hx - hw + Math.round(3 * sc);
        rect(ctx, hx0, hy - Math.round(2.5 * sc), hw, hh, cM);
        rect(ctx, hx0, hy - Math.round(2.5 * sc), hw, 1, cL);
        // Ojo ámbar (brilla de noche).
        var ex = px(10), ey = hy - Math.round(1.2 * sc);
        if (night || roar > 0.2) {
            ctx.globalAlpha = 0.35;
            rect(ctx, ex - 1, ey - 1, 3, 3, "#ff9830");
            ctx.globalAlpha = 1;
            rect(ctx, ex, ey, 1, 1, "#ffe868");
        } else {
            rect(ctx, ex, ey, 1, 1, "#d88a24");
        }
        // Mandíbula inferior y dientes.
        var jawDrop = Math.round(roar * 3.5 * sc);
        var jw = Math.max(6, Math.round(8 * sc));
        var jx0 = d > 0 ? hx - Math.round(2 * sc) : hx - jw + Math.round(2 * sc);
        if (roar > 0.15) {
            // Interior rojo de la boca y dientes blancos.
            rect(ctx, d > 0 ? hx : hx - Math.round(5 * sc), hy + Math.round(1.5 * sc), Math.round(5 * sc), Math.max(2, jawDrop), "#8e2c2c");
            for (var tk = 0; tk < 3; tk++) {
                rect(ctx, px(11 + tk * 2), hy + Math.round(1.8 * sc), 1, 1, "#f0ecdc");
            }
            ipDrawRoarWave(ctx, px(18), hy + 1, d, c.roar, "#ffd278");
        }
        rect(ctx, jx0, hy + Math.round(2 * sc) + jawDrop, jw, Math.max(2, Math.round(2 * sc)), cS);
    }

    // 4) Triceratops pastando en el claro de las ruinas.
    function ipDrawTrice(ctx, c, P, t) {
        var sc = c.sc || 1, d = c.dir;
        var x = Math.round(c.x), y = Math.round(c.y);
        var cL = css(lit([168, 150, 108], P));
        var cM = css(lit([130, 114, 82], P));
        var cS = css(lit([84, 72, 54], P));
        var frL = css(lit([214, 132, 74], P));
        var frM = css(lit([174, 96, 56], P));
        var frS = css(lit([122, 64, 44], P));
        var horn = css(lit([234, 224, 196], P));
        var step = c.state === "walk" ? Math.round(Math.sin(c.dist * 0.6) * 1.5 * sc) : 0;
        var graze = c.state === "graze" ? 2 * sc : 0;
        var shake = c.roar > 0 ? Math.round(Math.sin(t * 24) * 1.5) : 0;

        function px(ox) { return Math.round(x + ox * sc * d); }
        function py(oy) { return Math.round(y + oy * sc); }

        ctx.globalAlpha = 0.24;
        ell(ctx, x, y, Math.round(11 * sc), Math.max(1, Math.round(2 * sc)), "#101410");
        ctx.globalAlpha = 1;

        // Patas lejanas.
        var lw = Math.max(2, Math.round(3 * sc));
        rect(ctx, px(-6) - 1 - step, py(-6), lw, Math.round(6 * sc), cS);
        rect(ctx, px(4) - 1 + step, py(-6), lw, Math.round(6 * sc), cS);

        // Cola y cuerpo robusto.
        ipLine(ctx, px(-8), py(-8), px(-15), py(-5), cM, Math.max(2, Math.round(2.4 * sc)));
        ell(ctx, px(-1), py(-9), Math.round(9 * sc), Math.round(5 * sc), cM);
        ell(ctx, px(-1), py(-11), Math.round(7 * sc), Math.max(2, Math.round(2.5 * sc)), cL);

        // Patas cercanas.
        rect(ctx, px(-4) - 1 + step, py(-7), lw, Math.round(7 * sc), cM);
        rect(ctx, px(5) - 1 - step, py(-7), lw, Math.round(7 * sc), cM);

        // Gola/escudo colorido con manchas.
        var gy = py(-11) + Math.round(graze * 0.5) + shake;
        ell(ctx, px(7), gy - Math.round(2 * sc), Math.round(3.5 * sc), Math.round(4.8 * sc), frM);
        rect(ctx, px(6), gy - Math.round(6 * sc), Math.max(1, Math.round(1.6 * sc)), Math.round(5 * sc), frL);
        rect(ctx, px(7), gy - Math.round(4 * sc), 1, 1, frS);
        rect(ctx, px(8), gy - Math.round(2 * sc), 1, 1, frS);

        // Cabeza, pico y 3 cuernos de marfil.
        var hy = py(-8) + Math.round(graze) + shake;
        ell(ctx, px(11), hy, Math.round(4 * sc), Math.round(2.5 * sc), cM);
        rect(ctx, px(10), hy - 1, 1, 1, "#201a16");
        ipLine(ctx, px(9), hy - Math.round(2 * sc), px(16), hy - Math.round(5 * sc), horn, Math.max(1, Math.round(1.4 * sc)));
        ipLine(ctx, px(13), hy - Math.round(1 * sc), px(15), hy - Math.round(3 * sc), horn, 1);
        if (c.roar > 0) ipDrawRoarWave(ctx, px(17), hy - 1, d, c.roar, "#ffd898");
    }

    // 5) Estegosaurio en la orilla de la laguna (placas dorsales anaranjadas y púas en la cola).
    function ipDrawStego(ctx, c, P, t) {
        var sc = c.sc || 1, d = c.dir;
        var x = Math.round(c.x), y = Math.round(c.y);
        var cL = css(lit([126, 158, 98], P));
        var cM = css(lit([86, 118, 78], P));
        var cS = css(lit([52, 76, 54], P));
        var plL = css(lit([214, 134, 70], P));
        var plS = css(lit([148, 76, 48], P));
        var spike = css(lit([226, 216, 188], P));
        var step = c.state === "walk" ? Math.round(Math.sin(c.dist * 0.6) * 1.5 * sc) : 0;
        var drink = c.state === "drink" ? 1 : 0;
        var wag = c.roar > 0 ? Math.sin(t * 22) * 3 * sc : Math.sin(t * 1.2 + c.ph) * 0.8 * sc;

        function px(ox) { return Math.round(x + ox * sc * d); }
        function py(oy) { return Math.round(y + oy * sc); }

        ctx.globalAlpha = 0.22;
        ell(ctx, x, y, Math.round(10 * sc), Math.max(1, Math.round(2 * sc)), "#0e1612");
        ctx.globalAlpha = 1;

        // Placas dorsales en dos tonos (en fila sobre el lomo arqueado).
        var plates = [[-9, -7, 3], [-5, -10, 4], [-1, -12, 5], [3, -12, 4.5], [7, -10, 3.5]];
        for (var i = 0; i < plates.length; i++) {
            var pl = plates[i], ph = Math.max(2, Math.round(pl[2] * sc));
            var bx = px(pl[0]), by = py(pl[1]);
            for (var r = 0; r < ph; r++) {
                var hw = Math.max(0, Math.round((1 - r / ph) * ph * 0.45));
                rect(ctx, bx - hw, by - r, hw * 2 + 1, 1, plS);
                rect(ctx, bx - hw, by - r, Math.max(1, hw), 1, plL);
            }
        }

        // Patas lejanas.
        var lw = Math.max(2, Math.round(2.6 * sc));
        rect(ctx, px(-6) - 1 - step, py(-6), lw, Math.round(6 * sc), cS);
        rect(ctx, px(4) - 1 + step, py(-5), lw, Math.round(5 * sc), cS);

        // Cola con púas (thagomizer).
        var tx = px(-16), ty = Math.round(py(-6) + wag);
        ipLine(ctx, px(-7), py(-8), tx, ty, cM, Math.max(2, Math.round(2.4 * sc)));
        ipLine(ctx, tx, ty, tx - d * Math.round(3 * sc), ty - Math.round(3 * sc), spike, 1);
        ipLine(ctx, tx + d * Math.round(2 * sc), ty - 1, tx - d * Math.round(1 * sc), ty - Math.round(4 * sc), spike, 1);

        // Cuerpo arqueado.
        ell(ctx, px(-1), py(-8), Math.round(8.5 * sc), Math.round(4.6 * sc), cM);
        ipLine(ctx, px(-8), py(-9), px(6), py(-10), cL, 1);

        // Patas cercanas.
        rect(ctx, px(-4) - 1 + step, py(-6), lw, Math.round(6 * sc), cM);
        rect(ctx, px(5) - 1 - step, py(-5), lw, Math.round(5 * sc), cM);

        // Cuello y cabeza pequeña (baja si está bebiendo en la orilla).
        var hx = px(12), hy = drink ? py(-2) : py(-6);
        ipLine(ctx, px(6), py(-8), hx, hy, cM, Math.max(2, Math.round(2.2 * sc)));
        rect(ctx, d > 0 ? hx - 1 : hx - Math.round(3 * sc), hy - 1, Math.max(3, Math.round(3.5 * sc)), Math.max(2, Math.round(2 * sc)), cM);
        rect(ctx, hx + d, hy - 1, 1, 1, "#1c241c");
        if (c.roar > 0) ipDrawRoarWave(ctx, hx + d * 4, hy, d, c.roar, "#ffe8a0");
    }

    // ---------- vehículo todoterreno safari registrado en VEHICLES.ipJeep ----------

    function ipDrawJeep(ctx, car, P) {
        var d = car.dir, x = Math.round(car.x);
        var bounce = Math.floor((car.ph || 0) * 0.4) % 2;
        var y = Math.round(car.y) - bounce;
        var c = lit(car.col, P), body = css(c), hi = css(mix(c, [255, 255, 230], 0.25)), dark = css(mul(c, 0.68));
        var stripe = css(lit(car.stripe || [210, 74, 52], P));
        var cage = css(lit([56, 58, 60], P));
        var tire = "#181a1e", rim = css(lit([186, 180, 152], P));
        var night = P.night > 0.35 || P.rain > 0.5;
        var glass = night ? "#2b384c" : css(mix([146, 194, 224], P.hor, 0.3));
        var honk = car.honk > 0;

        function bx(o, len) { return d > 0 ? x + o : x - o - len + 1; }

        // Sombra bajo el chasis.
        ctx.globalAlpha = 0.3;
        rect(ctx, bx(-10, 21), car.y, 21, 1, "#0d120e");
        ctx.globalAlpha = 1;

        // Carrocería principal y franja safari.
        rect(ctx, bx(-9, 19), y - 6, 19, 4, body);
        rect(ctx, bx(-9, 19), y - 6, 19, 1, hi);
        rect(ctx, bx(-9, 19), y - 4, 19, 1, stripe);
        rect(ctx, bx(-9, 19), y - 3, 19, 1, dark);

        // Jaula antivuelco, parabrisas y conductor con sombrero.
        rect(ctx, bx(-8, 12), y - 10, 12, 1, cage);
        rect(ctx, bx(-8, 1), y - 10, 1, 4, cage);
        rect(ctx, bx(-2, 1), y - 10, 1, 4, cage);
        rect(ctx, bx(3, 1), y - 10, 1, 4, cage);
        rect(ctx, bx(4, 2), y - 9, 2, 3, glass);
        // Conductor.
        rect(ctx, bx(0, 2), y - 8, 2, 2, css(lit(car.skin || [214, 168, 130], P)));
        rect(ctx, bx(-1, 4), y - 9, 4, 1, css(lit([184, 150, 96], P)));

        // Llanta de refacción trasera y defensa delantera.
        rect(ctx, bx(-11, 2), y - 7, 2, 4, tire);
        rect(ctx, bx(10, 1), y - 4, 1, 2, cage);

        // Ruedas todoterreno grandes.
        disc(ctx, bx(-6, 1), y - 2, 2.5, tire);
        rect(ctx, bx(-6, 1), y - 2, 1, 1, rim);
        disc(ctx, bx(6, 1), y - 2, 2.5, tire);
        rect(ctx, bx(6, 1), y - 2, 1, 1, rim);

        // Faros delanteros, faro de techo y haz de luz en la noche o lluvia.
        if (night || honk) {
            rect(ctx, bx(9, 1), y - 5, 1, 2, "#fff8cc");
            rect(ctx, bx(3, 1), y - 11, 1, 1, "#fff4b0");
            rect(ctx, bx(-9, 1), y - 5, 1, 2, "#ff4038");
            var beamLen = honk ? 34 : 26;
            ctx.fillStyle = "#fff4be";
            for (var k = 1; k < beamLen; k++) {
                var spread = 1 + Math.floor(k * 0.16);
                ctx.globalAlpha = (honk ? 0.28 : 0.18) * (1 - k / beamLen);
                ctx.fillRect(bx(10 + k, 1), y - 5 - Math.floor(spread / 2), 1, spread + 1);
            }
            ctx.globalAlpha = 1;
        }
        if (honk) {
            ipDrawRoarWave(ctx, bx(12, 1), y - 8, d, car.honk, "#ffe878");
        }
    }

    // Registramos critters y vehículo con prefijo ip*.
    CRITTERS.ipBrachio = ipDrawBrachio;
    CRITTERS.ipRaptor = ipDrawRaptor;
    CRITTERS.ipTrex = ipDrawTrex;
    CRITTERS.ipTrice = ipDrawTrice;
    CRITTERS.ipStego = ipDrawStego;
    VEHICLES.ipJeep = ipDrawJeep;

    // =========================================================================
    // ESCENA 1: VALLE DE LOS SAURIOS (valle_saurios)
    // =========================================================================

    function valleVolcanoY(w, x) {
        var v = w.volcano;
        var u = Math.abs(x - v.cx) - v.crater;
        if (u <= 0) return v.top + 2 + (Math.abs(x - v.cx) % 4 === 0 ? 1 : 0);
        var span = x < v.cx ? v.spanL : v.spanR;
        u = Math.min(1, u / span);
        return v.top + (v.base - v.top) * (1 - Math.pow(1 - u, 1.65));
    }

    function valleRiverSpan(w, y) {
        var t = clamp((y - w.yW) / Math.max(1, w.H - w.yW), 0, 1);
        var cx = w.riverX + Math.sin(t * 3.3 + 0.6) * w.W * 0.08 * (0.45 + t);
        var rw = Math.max(8, w.W * (0.025 + t * 0.095));
        return { x0: Math.round(cx - rw / 2), x1: Math.round(cx + rw / 2), cx: cx, t: t };
    }

    function createValle(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = {
            W: W, H: H, opts: opts || {}, scene: "valle_saurios",
            noSnow: true, noGulls: true, noBoats: true, noWater: true,
            crowd: 3
        };
        w.yW = Math.round(H * 0.62);
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.74);
        w.ground = Math.round(H * 0.78);
        w.hero = Math.round(W * 0.48);
        ipInitCommon(w);

        // Cordillera tropical lejana.
        w.ridge = makeRidge(R, W, w.yW + 6, H * 0.24, H * 0.11, Math.round(W / 120) + 3, 0.48, 1.4);

        // Volcán jurásico cerca del centro-derecha (visible en teléfono centrado en hero).
        var vcx = Math.round(W * 0.56);
        w.volcano = {
            cx: vcx,
            top: Math.round(H * 0.22),
            base: w.yW + 8,
            crater: Math.max(5, Math.round(W * 0.024)),
            spanL: Math.round(W * 0.22),
            spanR: Math.round(W * 0.24),
            gullies: []
        };
        for (i = 0; i < 8; i++) w.volcano.gullies.push(-0.8 + i * 0.23 + (R() - 0.5) * 0.08);
        // Venas de lava en la ladera del volcán.
        w.lavaVeins = [
            [[vcx - w.volcano.crater * 0.5, w.volcano.top + 3], [vcx - w.volcano.crater * 1.4, Math.round(H * 0.32)],
                [vcx - w.volcano.crater * 1.1, Math.round(H * 0.40)], [vcx - w.volcano.crater * 2.2, Math.round(H * 0.48)]],
            [[vcx + w.volcano.crater * 0.5, w.volcano.top + 3], [vcx + w.volcano.crater * 1.5, Math.round(H * 0.34)],
                [vcx + w.volcano.crater * 2.4, Math.round(H * 0.43)]]
        ];

        // Silueta contra el cielo (cordillera + volcán).
        w.sky = [];
        for (x = 0; x < W; x++) {
            var vy = Math.round(valleVolcanoY(w, x));
            w.sky.push(Math.min(w.ridge[x], vy < w.yW ? vy : w.yW));
        }

        // Perfiles de selva lejana, media y frente.
        w.farJungle = ipMakeProfile(R, W, w.yW - 2, 5, 0.025, 0.07);
        w.midJungle = ipMakeProfile(R, W, Math.round(H * 0.67), 5, 0.02, 0.06);
        w.lowJungle = ipMakeProfile(R, W, Math.round(H * 0.87), 4, 0.03, 0.08);
        w.riverX = Math.round(W * 0.43);

        // Palmeras distribuidas por el valle (sin tapar el río ni al braquiosaurio central).
        w.palms = [];
        var palmFracs = [0.06, 0.13, 0.24, 0.64, 0.72, 0.86, 0.94];
        for (i = 0; i < palmFracs.length; i++) {
            var px = Math.round(W * palmFracs[i] + (R() - 0.5) * 14);
            w.palms.push({
                x: px,
                y: Math.round(H * (0.76 + R() * 0.05)),
                h: Math.round(H * (0.14 + R() * 0.08)),
                lean: (i % 2 === 0 ? 1 : -1) * (0.09 + R() * 0.07),
                sc: 0.75 + R() * 0.3,
                seed: ri(R, 1, 9999)
            });
        }

        // Torre de vigilancia de guardabosques a la derecha.
        w.tower = {
            x: Math.round(W * 0.79),
            y: Math.round(H * 0.75)
        };

        // Nido con huevos moteados cerca del claro central-izquierdo.
        w.nest = {
            x: Math.round(W * 0.34),
            y: Math.round(H * 0.83),
            wiggle: 0
        };

        // Flores exóticas en el matorral bajo.
        w.flowers = [];
        for (i = 0; i < Math.max(12, Math.round(W / 24)); i++) {
            var fx = ri(R, 8, W - 8);
            w.flowers.push({ x: fx, y: Math.min(H - 5, w.lowJungle[fx] + ri(R, 4, 16)), col: pick(R, FLOR_COLS) });
        }

        // Carriles de exploradores (sendero firme).
        w.lanes = [Math.round(H * 0.82), Math.round(H * 0.88)];

        genSky(w, R);
        initLife(w, R);
        w.month = today(w).getMonth();

        // Manada de braquiosaurios (el mayor cerca de hero).
        var bScale = clamp(H / 270, 0.8, 1.35);
        w.critters.push({
            kind: "ipBrachio", x: Math.round(W * 0.47), y: Math.round(H * 0.80),
            dir: 1, sc: 1.05 * bScale, state: "walk", tm: 4, dist: 0, ph: R() * 6, roar: 0, haze: 0
        });
        w.critters.push({
            kind: "ipBrachio", x: Math.round(W * 0.61), y: Math.round(H * 0.82),
            dir: -1, sc: 0.76 * bScale, state: "eat", tm: 6, dist: 0, ph: R() * 6, roar: 0, haze: 0
        });
        w.critters.push({
            kind: "ipBrachio", x: Math.round(W * 0.22), y: Math.round(H * 0.75),
            dir: 1, sc: 0.58 * bScale, state: "walk", tm: 5, dist: 0, ph: R() * 6, roar: 0, haze: 0.16
        });

        // Velociraptores ágiles correteando entre los helechos.
        for (i = 0; i < 3; i++) {
            w.critters.push({
                kind: "ipRaptor", x: Math.round(W * (0.28 + i * 0.22)), y: Math.round(H * (0.85 + (i % 2) * 0.04)),
                dir: i % 2 ? -1 : 1, state: "walk", tm: 1 + R() * 2, dist: 0, jump: 0,
                sc: [1.1, 0.9, 0.75][i]          // manada de tamaños distintos (sin tocar la semilla)
            });
        }

        // Pterosaurios planeando en el cielo y mariposas tropicales.
        ipSpawnPteros(w, R, 4, Math.round(H * 0.10), Math.round(H * 0.34), 0.65, 1.15);
        w.ipFlies = [];
        for (i = 0; i < 5; i++) {
            w.ipFlies.push({
                x: Math.round(W * (0.15 + R() * 0.7)), y: Math.round(H * (0.82 + R() * 0.11)),
                rx: 8 + R() * 14, ry: 3 + R() * 4, sp: 0.8 + R() * 0.8, ph: R() * 6.28, col: pick(R, FLOR_COLS)
            });
        }

        // Estado de erupción volcánica.
        w.erupt = 0;
        w.lavaBombs = [];
        w.timers.erupt = 180 + R() * 240;
        return w;
    }

    function drawValle(ctx, w, P, t) {
        var W = w.W, H = w.H, x, y, i;
        ctx.clearRect(0, 0, W, H);

        // 1) Cordillera tropical lejana con bruma.
        var rL = css(ipCol([118, 162, 152], P, 0.45));
        var rM = css(ipCol([84, 128, 124], P, 0.48));
        var rS = css(ipCol([60, 96, 102], P, 0.48));
        for (x = 0; x < W; x++) {
            var ry = w.ridge[x];
            if (ry < w.yW + 6) {
                var face = w.ridge.face ? w.ridge.face[x] : 0;
                rect(ctx, x, ry, 1, w.yW + 6 - ry, face > 0 ? rM : rS);
                rect(ctx, x, ry, 1, 2, face > 0 ? rL : rM);
            }
        }

        // 2) Volcán jurásico con barrancas, falda selvática y venas de lava.
        var v = w.volcano;
        var rockL = ipCol([126, 110, 116], P, 0.22), rockS = ipCol([76, 68, 86], P, 0.24);
        var slopeL = ipCol([74, 112, 82], P, 0.24), slopeS = ipCol([46, 76, 64], P, 0.26);
        var xMin = Math.max(0, v.cx - v.spanL - v.crater);
        var xMax = Math.min(W - 1, v.cx + v.spanR + v.crater);
        var vegLine = Math.round(v.top + (v.base - v.top) * 0.52);

        for (x = xMin; x <= xMax; x++) {
            var h = Math.round(valleVolcanoY(w, x));
            if (h >= v.base) continue;
            var rightSide = x > v.cx + 2;
            var rTop = Math.min(v.base, vegLine + Math.round(Math.sin(x * 0.15) * 3));
            if (h < rTop) {
                rect(ctx, x, h, 1, rTop - h, css(rightSide ? rockS : rockL));
            }
            if (rTop < v.base) {
                rect(ctx, x, rTop, 1, v.base - rTop, css(rightSide ? slopeS : slopeL));
            }
            // Barrancas y textura rocosa.
            for (y = h + 2; y < v.base; y += 3) {
                var dist = (y - v.top);
                for (i = 0; i < v.gullies.length; i++) {
                    var gx = v.cx + v.gullies[i] * dist * 0.92;
                    if (Math.abs(x - gx) < 1.1) {
                        rect(ctx, x, y, 1, 2, css(mul(y < rTop ? rockS : slopeS, 0.78)));
                        break;
                    }
                }
            }
        }

        // Cráter y venas de lava (más brillantes de noche o en erupción).
        var lavaGlow = clamp(P.night * 0.95 + (w.erupt > 0 ? 0.9 : 0.22), 0.2, 1);
        var lavaCol = css(mix(lit([102, 58, 48], P), [255, 134, 46], lavaGlow));
        var lavaHot = css(mix([255, 150, 56], [255, 232, 130], lavaGlow));
        rect(ctx, v.cx - v.crater, v.top + 1, v.crater * 2, 2, lavaCol);
        if (lavaGlow > 0.45) rect(ctx, v.cx - Math.floor(v.crater * 0.6), v.top + 1, Math.max(2, Math.round(v.crater * 1.2)), 1, lavaHot);
        for (i = 0; i < w.lavaVeins.length; i++) {
            var vn = w.lavaVeins[i];
            for (var k = 0; k < vn.length - 1; k++) {
                ipLine(ctx, vn[k][0], vn[k][1], vn[k + 1][0], vn[k + 1][1], lavaCol, 2);
                if (lavaGlow > 0.5 && k < vn.length - 2) ipLine(ctx, vn[k][0], vn[k][1], vn[k + 1][0], vn[k + 1][1], lavaHot, 1);
            }
        }

        // 3) Selva lejana azulada y pradera media del valle.
        ipDrawCanopy(ctx, w.farJungle, w.yP, SELVA_M, SELVA_S, [30, 62, 48], [22, 44, 38], P, 0.36, 13);
        ipDrawCanopy(ctx, w.midJungle, H, SELVA_L, SELVA_M, SELVA_S, SELVA_O, P, 0.08, 29);

        // 4) Río turquesa serpenteante con orillas de tierra.
        var wLight = ipCol([98, 200, 204], P, 0.05);
        var wMid = ipCol([58, 160, 176], P, 0.05);
        var wDeep = ipCol([38, 122, 148], P, 0.05);
        var bankL = css(lit(TIERRA_L, P)), bankS = css(lit(TIERRA_S, P));
        var foam = css(mix(wLight, [232, 250, 250], 0.55));
        for (y = w.yW + 8; y < H; y++) {
            var sp = valleRiverSpan(w, y);
            var col = mix(wLight, sp.t > 0.5 ? wDeep : wMid, sp.t);
            if (P.night > 0.4) col = mix(col, [42, 76, 98], 0.35 * P.night);
            rect(ctx, sp.x0, y, Math.max(1, sp.x1 - sp.x0), 1, css(col));
            rect(ctx, sp.x0 - 2, y, 2, 1, bankL);
            rect(ctx, sp.x1, y, 2, 1, bankS);
            if (hash2(y, 91) > 0.64) {
                var fx = sp.x0 + Math.floor(hash2(y, 97) * Math.max(1, sp.x1 - sp.x0 - 3));
                rect(ctx, fx, y, 3, 1, foam);
            }
        }

        // 5) Palmeras en las orillas.
        for (i = 0; i < w.palms.length; i++) ipDrawPalm(ctx, w.palms[i], P, 0.05);

        // 6) Torre de vigilancia de guardabosques.
        drawWatchTower(ctx, w.tower, P, t);

        // 7) Nido de huevos moteados.
        drawEggNest(ctx, w.nest, P, 0);

        // 8) Matorral bajo y flores tropicales.
        ipDrawCanopy(ctx, w.lowJungle, H, SELVA_M, SELVA_S, SELVA_O, [14, 32, 22], P, 0, 53);
        ipDrawFlowers(ctx, w.flowers, P);
    }

    function drawWatchTower(ctx, T, P, t) {
        var x = T.x, y = T.y;
        var woodL = css(lit([156, 120, 84], P));
        var woodM = css(lit([122, 90, 60], P));
        var woodD = css(lit([84, 60, 40], P));
        var roofL = css(lit([126, 74, 54], P));
        var roofD = css(lit([86, 50, 38], P));
        // Pilotes y crucetas.
        rect(ctx, x - 10, y - 24, 2, 26, woodD);
        rect(ctx, x + 8, y - 24, 2, 26, woodD);
        ipLine(ctx, x - 9, y - 22, x + 8, y - 2, woodM, 1);
        ipLine(ctx, x + 8, y - 22, x - 9, y - 2, woodD, 1);
        // Escalera lateral.
        rect(ctx, x + 11, y - 24, 1, 26, woodL);
        for (var ry = y - 22; ry < y; ry += 3) rect(ctx, x + 9, ry, 3, 1, woodL);
        // Plataforma y barandal.
        rect(ctx, x - 13, y - 25, 26, 2, woodL);
        rect(ctx, x - 13, y - 29, 26, 1, woodM);
        for (var bx = x - 13; bx <= x + 12; bx += 4) rect(ctx, bx, y - 29, 1, 4, woodM);
        // Cabina y techo a dos aguas.
        rect(ctx, x - 9, y - 38, 18, 13, woodL);
        rect(ctx, x + 6, y - 38, 3, 13, woodD);
        for (var r = 0; r < 9; r++) {
            var hw = Math.round((r + 2) * 14 / 9);
            rect(ctx, x - hw, y - 47 + r, hw * 2, 1, roofL);
            rect(ctx, x + 1, y - 47 + r, hw - 1, 1, roofD);
        }
        // Ventanas (se encienden según occupancy y noche).
        var litWin = P.night > 0.25 && occupancy(P.hour) > 0.22;
        var winCol = litWin ? "#ffe08a" : css(mix(lit([76, 108, 126], P), P.hor, 0.3));
        rect(ctx, x - 7, y - 35, 4, 5, winCol);
        rect(ctx, x - 1, y - 35, 4, 5, winCol);
        rect(ctx, x + 4, y - 35, 3, 5, winCol);
        if (litWin) {
            ctx.globalAlpha = 0.22 * P.night;
            ell(ctx, x, y - 33, 14, 7, "#ffcb68");
            ctx.globalAlpha = 1;
        }
        // Antena.
        rect(ctx, x, y - 56, 1, 9, css(lit([140, 148, 156], P)));
    }

    function drawEggNest(ctx, N, P, wiggle) {
        var x = N.x, y = N.y;
        ell(ctx, x, y, 10, 3, css(lit(TIERRA_M, P)));
        rect(ctx, x - 8, y - 1, 16, 1, css(lit(TIERRA_L, P)));
        var shell = css(lit([228, 216, 188], P));
        var hi = css(lit([246, 240, 224], P));
        var spot = css(lit([146, 122, 92], P));
        var offs = [-5, 0, 5];
        for (var i = 0; i < offs.length; i++) {
            var dx = wiggle ? Math.round(Math.sin(wiggle * 18 + i * 2) * 1.4) : 0;
            var ex = x + offs[i] + dx, ey = y - 3 - (i === 1 ? 1 : 0);
            ell(ctx, ex, ey, 2, 3, shell);
            rect(ctx, ex - 1, ey - 2, 1, 1, hi);
            rect(ctx, ex + 1, ey, 1, 1, spot);
        }
        if (wiggle > 0.2) {
            // Cabecita de cría asomando del huevo central.
            var dy = Math.round(Math.sin(clamp(wiggle / 2.2, 0, 1) * Math.PI) * 3);
            rect(ctx, x - 1, y - 8 - dy, 3, 2, css(lit([128, 168, 104], P)));
            rect(ctx, x + 1, y - 8 - dy, 1, 1, "#182018");
        }
    }

    function drawValleFront(ctx, w, P) {
        var W = w.W, H = w.H, x, y;
        var rockS = css(lit(ROCA_S, P)), rockO = css(lit(ROCA_O, P)), moss = css(lit(MUSGO_M, P));
        // Rocas musgosas en las esquinas inferiores (deja despejado el centro).
        for (x = 0; x < W; x++) {
            if (x > W * 0.24 && x < W * 0.76) continue;
            var dist = x < W * 0.5 ? x / (W * 0.24) : (W - 1 - x) / (W * 0.24);
            var rh = Math.round((1 - dist) * 12 + Math.sin(x * 0.14) * 2);
            if (rh <= 0) continue;
            y = H - rh;
            rect(ctx, x, y, 1, rh, hash2(x, 61) > 0.45 ? rockO : rockS);
            if (hash2(x, 67) > 0.55) rect(ctx, x, y, 1, 2, moss);
        }
        // Helechos gigantes y hojas de monstera enmarcando los bordes.
        var fs = Math.round(clamp(H * 0.17, 28, 56));
        ipDrawFern(ctx, 12, H - 2, fs, 7, -2.2, -0.2, P, 0.88);
        ipDrawFern(ctx, Math.round(W * 0.15), H, Math.round(fs * 0.65), 5, -2.6, -0.5, P, 0.8);
        ipDrawFern(ctx, W - 12, H - 2, fs, 7, -2.95, -0.95, P, 0.88);
        ipDrawFern(ctx, Math.round(W * 0.85), H, Math.round(fs * 0.65), 5, -2.6, -0.5, P, 0.8);
        ipDrawMonstera(ctx, -4, Math.round(H * 0.80), -0.35, Math.round(fs * 1.15), P);
        ipDrawMonstera(ctx, W + 4, Math.round(H * 0.79), -2.78, Math.round(fs * 1.15), P);
    }

    function drawValleAmbient(ctx, w, P, t) {
        var v = w.volcano, i;
        var eruptK = clamp(w.erupt / 5, 0, 1);

        // Resplandor pulsante del cráter del volcán (noche o erupción).
        if (P.night > 0.25 || eruptK > 0) {
            var pulse = OPT.noFlash ? 0.85 : (0.75 + 0.25 * Math.sin(t * 2.4));
            var gA = clamp((P.night * 0.45 + eruptK * 0.55) * pulse, 0, 0.75);
            ctx.globalAlpha = gA * 0.45;
            ell(ctx, v.cx, v.top + 2, Math.round(v.crater * 2.8 + eruptK * 14), Math.round(v.crater * 1.3 + eruptK * 8), "#ff6c24");
            ctx.globalAlpha = gA * 0.7;
            ell(ctx, v.cx, v.top + 1, Math.round(v.crater * 1.4 + eruptK * 6), Math.round(v.crater * 0.7 + eruptK * 3), "#ffc45a");
            ctx.globalAlpha = 1;
        }

        // Fumarola continua de humo que sube y deriva hacia la izquierda.
        var smokeCol = css(mix(lit([204, 202, 212], P), [255, 130, 68], eruptK * 0.45 + P.night * 0.16));
        var nPuffs = eruptK > 0 ? 16 : 11;
        for (i = 0; i < nPuffs; i++) {
            var age = (t * (eruptK > 0 ? 0.19 : 0.09) + i / nPuffs) % 1;
            var px = v.cx - age * w.W * 0.18 + Math.sin(t * 0.9 + i) * 3 * age;
            var py = v.top - age * w.H * (eruptK > 0 ? 0.24 : 0.16);
            var rad = 2.5 + age * (eruptK > 0 ? 11 : 7.5);
            ctx.globalAlpha = (1 - age) * (eruptK > 0 ? 0.55 : 0.36);
            ell(ctx, px, py, rad, Math.max(1.5, rad * 0.65), smokeCol);
        }
        ctx.globalAlpha = 1;

        // Baliza roja de la torre de vigilancia (respeta OPT.noFlash).
        var bx = w.tower.x, by = w.tower.y - 57;
        var blink = OPT.noFlash ? true : ((t % 2) < 0.8);
        if (blink) {
            if (P.night > 0.3) {
                ctx.globalAlpha = 0.35;
                disc(ctx, bx, by, 3, "#ff483a");
                ctx.globalAlpha = 1;
            }
            rect(ctx, bx, by, 1, 1, P.night > 0.3 ? "#ff5c4a" : "#c84a40");
        }

        // Brillo animado de corriente y reflejo de lava en el río.
        var tick = Math.floor(t * 4);
        var glint = css(mix(lit([168, 240, 242], P), [255, 160, 90], P.night * 0.35 + eruptK * 0.45));
        for (i = 0; i < 18; i++) {
            var ry = Math.round(w.yW + 12 + hash2(i, 41) * (w.H - w.yW - 18));
            var sp = valleRiverSpan(w, ry);
            var rw = Math.max(2, sp.x1 - sp.x0 - 4);
            var rx = sp.x0 + 2 + Math.floor(((hash2(i, 43) * rw + tick * 0.7) % rw));
            ctx.globalAlpha = 0.32 + 0.18 * Math.sin(t * 2 + i);
            rect(ctx, rx, ry, Math.min(5, Math.max(2, Math.round(sp.t * 6))), 1, glint);
        }
        ctx.globalAlpha = 1;

        // Neblina tropical baja y luciérnagas nocturnas.
        ipDrawTropicalMist(ctx, w, P, t, w.yW - 8, w.yP + 8, 0.06);
        ipDrawFireflies(ctx, w, P, t, w.yP + 4, w.H - 6, "#f4ffb4", "#b8ff72");
    }

    function stepValle(w, dt, hour, P) {
        var R = Math.random, i, j;
        ipStyleExplorers(w, 3);
        ipStepPteros(w, dt, P, Math.round(w.H * 0.08), Math.round(w.H * 0.34));

        // Erupción volcánica: natural muy esporádica o disparada por toque.
        w.timers.erupt -= dt;
        if (w.timers.erupt <= 0 && w.erupt <= 0) {
            w.timers.erupt = 240 + R() * 300;
            if (R() < 0.35) w.erupt = 5.5;
        }
        if (w.erupt > 0) {
            w.erupt = Math.max(0, w.erupt - dt);
            if (R() < dt * 9) {
                var v = w.volcano;
                w.lavaBombs.push({
                    x: v.cx + (R() - 0.5) * v.crater * 1.4,
                    y: v.top,
                    vx: (R() - 0.5) * 44,
                    vy: -(32 + R() * 36),
                    life: 1.4 + R() * 0.9
                });
            }
        }
        for (i = w.lavaBombs.length - 1; i >= 0; i--) {
            var b = w.lavaBombs[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.vy += 42 * dt;
            b.life -= dt;
            if (b.life <= 0 || b.y > w.yW + 10) w.lavaBombs.splice(i, 1);
        }
        if (w.nest.wiggle > 0) w.nest.wiggle = Math.max(0, w.nest.wiggle - dt);

        // Simulación de braquiosaurios y velociraptores.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            c.tm -= dt;
            if (c.roar > 0) c.roar = Math.max(0, c.roar - dt);
            if (c.kind === "ipBrachio") {
                if (c.tm <= 0) {
                    var r = R();
                    c.state = r < 0.55 ? "walk" : (r < 0.85 ? "eat" : "stand");
                    if (R() < 0.3) c.dir = -c.dir;
                    c.tm = 4 + R() * 7;
                }
                if (c.state === "walk") {
                    var sp = 2.8 * (c.sc || 1);
                    c.x += c.dir * sp * dt;
                    c.dist += sp * dt;
                    if (c.x < 24 || c.x > w.W - 24) { c.dir = -c.dir; c.x = clamp(c.x, 24, w.W - 24); }
                }
            } else if (c.kind === "ipRaptor") {
                if (c.jump > 0) c.jump = Math.max(0, c.jump - dt * 2.2);
                if (c.state === "run") {
                    c.x += c.dir * 26 * dt;
                    c.dist += 26 * dt;
                    if (c.tm <= 0) { c.state = "idle"; c.tm = 1 + R() * 2; }
                } else if (c.state === "walk") {
                    c.x += c.dir * 9 * dt;
                    c.dist += 9 * dt;
                    if (c.tm <= 0) { c.state = R() < 0.5 ? "idle" : "walk"; if (R() < 0.45) c.dir = -c.dir; c.tm = 1.2 + R() * 3; }
                } else if (c.tm <= 0) {
                    c.state = R() < 0.65 ? "walk" : "run";
                    if (R() < 0.5) c.dir = -c.dir;
                    c.tm = c.state === "run" ? 1 + R() * 1.2 : 2 + R() * 3;
                }
                if (c.x < 10 || c.x > w.W - 10) { c.dir = -c.dir; c.x = clamp(c.x, 10, w.W - 10); }
                for (j = 0; j < w.people.length; j++) {
                    var q = w.people[j];
                    if (c.state !== "run" && Math.abs(q.x - c.x) < 18 && Math.abs(q.y - c.y) < 12) {
                        c.state = "run"; c.dir = q.x < c.x ? 1 : -1; c.tm = 1.4; c.jump = 0.6;
                    }
                }
            }
        }
    }

    function drawValleLife(ctx, w, P, t) {
        var i;
        // Bombas de lava de la erupción (detrás o sobre el cráter).
        for (i = 0; i < w.lavaBombs.length; i++) {
            var b = w.lavaBombs[i];
            ctx.globalAlpha = clamp(b.life, 0, 1);
            rect(ctx, b.x - b.vx * 0.04, b.y - b.vy * 0.04, 2, 2, "#ff6820");
            rect(ctx, b.x, b.y, 2, 2, "#ffd868");
            rect(ctx, b.x, b.y, 1, 1, "#fff8d0");
        }
        ctx.globalAlpha = 1;

        // Pterosaurios planeando.
        for (i = 0; i < w.ipPteros.length; i++) ipDrawPtero(ctx, w.ipPteros[i], P, t);

        // Nido sacudiéndose si fue tocado.
        if (w.nest.wiggle > 0) drawEggNest(ctx, w.nest, P, w.nest.wiggle);

        // Mariposas tropicales de día.
        ipDrawButterflies(ctx, w, P, t);
    }

    function pokeValle(w, x, y) {
        var i, v = w.volcano;
        // 1) Volcán → erupción!
        var vy = valleVolcanoY(w, x);
        if (Math.abs(x - v.cx) < v.spanL * 0.75 && y >= v.top - 16 && y <= v.base && y >= vy - 10) {
            w.erupt = 7.5;
            for (i = 0; i < 10; i++) {
                w.lavaBombs.push({
                    x: v.cx + (Math.random() - 0.5) * v.crater * 1.6,
                    y: v.top,
                    vx: (Math.random() - 0.5) * 52,
                    vy: -(38 + Math.random() * 38),
                    life: 1.5 + Math.random() * 0.9
                });
            }
            for (i = 0; i < w.critters.length; i++) {
                if (w.critters[i].kind === "ipRaptor") {
                    w.critters[i].state = "run"; w.critters[i].tm = 2; w.critters[i].jump = 0.8;
                }
            }
            return "volcano";
        }
        // 2) Braquiosaurios y raptores.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "ipBrachio") {
                var sc = c.sc || 1;
                if (Math.abs(x - c.x) <= 22 * sc && y >= c.y - 42 * sc && y <= c.y + 4) {
                    c.roar = 1.4;
                    c.state = "stand";
                    c.tm = 3;
                    for (var k = 0; k < w.ipPteros.length; k++) w.ipPteros[k].dive = 2.2;
                    return "brachio";
                }
            } else if (c.kind === "ipRaptor") {
                if (Math.abs(x - c.x) <= 10 && y >= c.y - 12 && y <= c.y + 2) {
                    c.dir = x < c.x ? 1 : -1;
                    c.state = "run"; c.tm = 1.8; c.jump = 1;
                    return "raptor";
                }
            }
        }
        // 3) Nido de huevos.
        if (Math.abs(x - w.nest.x) <= 14 && Math.abs(y - w.nest.y + 2) <= 10) {
            w.nest.wiggle = 2.4;
            return "nest";
        }
        // 4) Río serpenteante → ondas.
        if (y >= w.yW + 8 && y < w.H) {
            var sp = valleRiverSpan(w, y);
            if (x >= sp.x0 - 2 && x <= sp.x1 + 2) {
                w.ripples.push({ x: x, y: y, age: 0 });
                return "river";
            }
        }
        return null;
    }

    // =========================================================================
    // ESCENA 2: RUINAS DE LA SELVA (ruinas_selva)
    // =========================================================================

    function createRuinas(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = {
            W: W, H: H, opts: opts || {}, scene: "ruinas_selva",
            noSnow: true, noGulls: true, noBoats: true, noWater: true,
            crowd: 4
        };
        w.yW = Math.round(H * 0.62);
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.78);
        w.ground = w.yP;
        w.hero = Math.round(W * 0.50);
        ipInitCommon(w);

        // Picos kársticos selváticos al fondo.
        w.karst = [
            { x: Math.round(W * 0.12), top: Math.round(H * 0.28), hw: Math.round(W * 0.10), neb: 0.45 },
            { x: Math.round(W * 0.30), top: Math.round(H * 0.38), hw: Math.round(W * 0.09), neb: 0.50 },
            { x: Math.round(W * 0.71), top: Math.round(H * 0.32), hw: Math.round(W * 0.11), neb: 0.46 },
            { x: Math.round(W * 0.89), top: Math.round(H * 0.26), hw: Math.round(W * 0.11), neb: 0.42 },
            { x: Math.round(W * 0.50), top: Math.round(H * 0.45), hw: Math.round(W * 0.13), neb: 0.34 }
        ];

        // Silueta del portal de piedra (en el centro hero; escala bien en vertical y 16:9).
        var ro = Math.round(clamp(Math.min(H * 0.31, W * 0.42), 34, 92));
        var riR = Math.round(ro * 0.62);
        var cyA = Math.round(H * 0.48);
        var baseA = Math.round(H * 0.78);
        w.arch = { cx: w.hero, cy: cyA, ro: ro, ri: riR, base: baseA, glyphPulse: 0 };

        // Silueta contra el cielo: picos kársticos + arco central.
        w.sky = [];
        for (x = 0; x < W; x++) {
            var sy = w.yW;
            for (i = 0; i < w.karst.length; i++) {
                var k = w.karst[i], u = Math.abs(x - k.x) / Math.max(1, k.hw);
                if (u < 1) {
                    var kh = Math.round(k.top + (w.yW + 10 - k.top) * Math.pow(u, 1.7));
                    if (kh < sy) sy = kh;
                }
            }
            var dx = x - w.arch.cx;
            if (Math.abs(dx) <= ro) {
                var ay = Math.round(cyA - Math.sqrt(Math.max(0, ro * ro - dx * dx)));
                if (ay < sy) sy = ay;
            }
            w.sky.push(clamp(sy, 4, w.yW));
        }

        // Muro de selva con claro central para el arco y derecho para el triceratops.
        w.jungleWall = [];
        for (x = 0; x < W; x++) {
            var y = H * 0.54 + Math.sin(x * 0.02) * 10 + (hash2(x >> 2, 19) - 0.5) * 10;
            y += H * 0.16 * Math.exp(-Math.pow((x - w.hero) / (W * 0.16), 2));
            y += H * 0.09 * Math.exp(-Math.pow((x - W * 0.78) / (W * 0.13), 2));
            w.jungleWall.push(Math.round(y));
        }
        w.lowBrush = ipMakeProfile(R, W, Math.round(H * 0.80), 4, 0.03, 0.09);

        // Palmeras enmarcando la selva.
        w.palms = [
            { x: Math.round(W * 0.06), y: Math.round(H * 0.77), h: Math.round(H * 0.30), lean: 0.13, sc: 1.05, seed: 101 },
            { x: Math.round(W * 0.17), y: Math.round(H * 0.78), h: Math.round(H * 0.25), lean: -0.09, sc: 0.95, seed: 102 },
            { x: Math.round(W * 0.27), y: Math.round(H * 0.76), h: Math.round(H * 0.20), lean: 0.10, sc: 0.82, seed: 103 },
            { x: Math.round(W * 0.92), y: Math.round(H * 0.78), h: Math.round(H * 0.29), lean: -0.12, sc: 1.05, seed: 104 }
        ];

        // Columnas rotas a la izquierda del portal.
        w.columns = [
            { x: Math.max(18, w.arch.cx - ro - 46), base: baseA + 6, h: Math.round(H * 0.18), w: 12, seed: 301 },
            { x: Math.max(36, w.arch.cx - ro - 22), base: baseA + 8, h: Math.round(H * 0.10), w: 11, seed: 302 }
        ];

        // Antorchas / braseros de piedra flanqueando el portal.
        w.torches = [
            { x: w.arch.cx - riR - Math.round((ro - riR) * 0.45), y: baseA - 18 },
            { x: w.arch.cx + riR + Math.round((ro - riR) * 0.45), y: baseA - 18 },
            { x: w.columns[0].x, y: w.columns[0].base - w.columns[0].h - 3 },
            { x: Math.min(W - 24, w.arch.cx + ro + 28), y: baseA - 6 }
        ];

        // Hongos bioluminiscentes al pie de los pilares.
        w.mushrooms = [
            { x: w.arch.cx - ro - 3, y: baseA + 2 }, { x: w.arch.cx - ro + 5, y: baseA + 4 },
            { x: w.arch.cx - riR + 2, y: baseA + 2 }, { x: w.arch.cx + riR - 2, y: baseA + 2 },
            { x: w.arch.cx + ro - 5, y: baseA + 3 }, { x: w.arch.cx + ro + 4, y: baseA + 4 },
            { x: w.arch.cx - 8, y: baseA + 7 }, { x: w.arch.cx + 12, y: baseA + 8 }
        ];

        // Charcos reflectantes en la calzada.
        w.puddles = [
            { x: w.arch.cx - 24, y: Math.round(H * 0.89), rx: 14, ry: 3 },
            { x: w.arch.cx + 28, y: Math.round(H * 0.93), rx: 16, ry: 3 }
        ];

        // Lianas de primer plano.
        w.vines = [];
        var vineX = [Math.round(W * 0.04), Math.round(W * 0.09), Math.round(W * 0.91), Math.round(W * 0.96)];
        for (i = 0; i < vineX.length; i++) w.vines.push({ x: vineX[i], len: Math.round(H * (0.26 + R() * 0.22)), ph: R() * 6 });

        // Flores tropicales en el borde inferior.
        w.flowers = [];
        for (i = 0; i < 8; i++) {
            var left = i < 4;
            w.flowers.push({
                x: left ? ri(R, 14, Math.round(W * 0.2)) : ri(R, Math.round(W * 0.8), W - 14),
                y: H - ri(R, 4, 10), col: pick(R, FLOR_COLS)
            });
        }

        w.lanes = [Math.round(H * 0.83), Math.round(H * 0.88), Math.round(H * 0.93)];
        w.roadY = Math.round(H * 0.91);

        genSky(w, R);
        initLife(w, R);
        w.month = today(w).getMonth();
        w.rainChance = 0.36;

        // T-Rex patrullando junto al portal (en hero!).
        var dScale = clamp(H / 270, 0.82, 1.3);
        w.critters.push({
            kind: "ipTrex", x: w.hero + Math.round(W * 0.04), y: Math.round(H * 0.81),
            dir: -1, sc: 1.05 * dScale, state: "patrol", tm: 4, dist: 0, ph: R() * 6, roar: 0
        });

        // Triceratops pastando en el claro a la derecha.
        w.critters.push({
            kind: "ipTrice", x: Math.round(W * 0.81), y: Math.round(H * 0.84),
            dir: -1, sc: 1.0 * dScale, state: "graze", tm: 5, dist: 0, ph: R() * 6, roar: 0
        });

        // Vehículo safari inicial en escena para que haya vida pronto.
        w.timers.jeep = 10 + R() * 14;
        w.cars.push({
            kind: "ipJeep", x: Math.round(W * 0.24), y: w.roadY, dir: 1, speed: 15,
            col: rgb("#5c7448"), stripe: rgb("#d85a3c"), skin: rgb(pick(R, SKINS)), ph: 0, honk: 0
        });

        // Pterosaurios altos y loros/murciélagos de selva.
        ipSpawnPteros(w, R, 3, Math.round(H * 0.08), Math.round(H * 0.28), 0.6, 0.95);
        w.parrots = [];
        for (i = 0; i < 4; i++) {
            w.parrots.push({
                x: R() * W, y: Math.round(H * (0.28 + R() * 0.24)),
                dir: R() < 0.5 ? 1 : -1, speed: 16 + R() * 8, ph: R() * 6.28,
                col: pick(R, [[226, 62, 54], [62, 168, 212], [238, 188, 52], [68, 186, 86]])
            });
        }
        w.ipFlies = [];
        for (i = 0; i < 5; i++) {
            w.ipFlies.push({
                x: Math.round(W * (0.25 + R() * 0.5)), y: Math.round(H * (0.74 + R() * 0.16)),
                rx: 8 + R() * 12, ry: 3 + R() * 4, sp: 0.9 + R() * 0.8, ph: R() * 6.28, col: pick(R, FLOR_COLS)
            });
        }
        return w;
    }

    function ipDrawAshlar(ctx, x0, y0, x1, y1, P, darkK, seed) {
        var bw = x1 - x0, bh = y1 - y0;
        if (bw <= 0 || bh <= 0) return;
        var base = darkK > 0.15 ? PIEDRA_S : PIEDRA_M;
        var hi = css(lit(darkK > 0.15 ? PIEDRA_M : PIEDRA_L, P));
        var lo = css(lit(PIEDRA_O, P));
        var moss = css(lit(MUSGO_M, P));
        rect(ctx, x0, y0, bw, bh, css(lit(base, P)));
        rect(ctx, x0, y0, bw, 1, hi);
        rect(ctx, x0, y0, 1, bh, hi);
        rect(ctx, x0, y1 - 1, bw, 1, lo);
        rect(ctx, x1 - 1, y0, 1, bh, lo);
        for (var y = y0 + 1; y < y1 - 1; y += 2) {
            for (var x = x0 + 1; x < x1 - 1; x += 3) {
                var n = hash2(x + seed, y * 3 + seed);
                if (n > 0.78) rect(ctx, x, y, 2, 1, moss);
                else if (n < 0.22) rect(ctx, x, y, 2, 1, lo);
            }
        }
    }

    function drawRuinas(ctx, w, P, t) {
        var W = w.W, H = w.H, x, y, i;
        ctx.clearRect(0, 0, W, H);

        // 1) Picos kársticos selváticos envueltos en bruma.
        for (i = 0; i < w.karst.length; i++) {
            var k = w.karst[i];
            var kL = css(ipCol([92, 128, 108], P, k.neb));
            var kS = css(ipCol([62, 92, 86], P, k.neb));
            var rL = css(ipCol([102, 118, 122], P, k.neb));
            var rS = css(ipCol([72, 86, 94], P, k.neb));
            for (x = Math.max(0, k.x - k.hw); x <= Math.min(W - 1, k.x + k.hw); x++) {
                var u = (x - k.x) / Math.max(1, k.hw);
                var h = Math.round(k.top + (w.yW + 12 - k.top) * Math.pow(Math.abs(u), 1.7));
                var right = u > 0.1;
                var topH = Math.min(14, w.yW + 12 - h);
                rect(ctx, x, h, 1, topH, right ? kS : kL);
                if (h + topH < w.yW + 12) rect(ctx, x, h + topH, 1, w.yW + 12 - (h + topH), right ? rS : rL);
            }
        }

        // 2) Selva trasera y palmeras.
        ipDrawCanopy(ctx, w.jungleWall, H, SELVA_L, SELVA_M, SELVA_S, SELVA_O, P, 0.12, 31);
        for (i = 0; i < w.palms.length; i++) ipDrawPalm(ctx, w.palms[i], P, 0.08);
        ipDrawCanopy(ctx, w.lowBrush, H, SELVA_M, SELVA_S, SELVA_O, [14, 32, 22], P, 0.04, 47);

        // 3) Calzada de losas antiguas con pasto entre juntas y charcos.
        var cx = w.arch.cx, roadTop = w.yP;
        var stL = css(lit(PIEDRA_M, P)), stM = css(lit(PIEDRA_S, P)), stD = css(lit(PIEDRA_O, P));
        var grM = css(lit(SELVA_M, P)), dirt = css(lit(TIERRA_S, P));
        for (y = roadTop; y < H; y++) {
            var f = (y - roadTop) / Math.max(1, H - roadTop);
            var hw = Math.round(W * (0.13 + f * 0.25));
            var x0 = Math.max(0, cx - hw), x1 = Math.min(W, cx + hw);
            var rowStep = Math.max(4, Math.round(4 + f * 7));
            var row = Math.floor((y - roadTop) / rowStep);
            var fy = ((y - roadTop) % rowStep) === 0;
            rect(ctx, x0, y, x1 - x0, 1, fy ? (y % 2 ? grM : dirt) : stM);
            if (!fy) {
                var colW = Math.max(8, Math.round(12 + f * 18));
                var off = (row % 2) * Math.floor(colW / 2);
                for (x = x0; x < x1; x++) {
                    var lx = (x - cx + off + 400) % colW;
                    if (lx === 0) rect(ctx, x, y, 1, 1, grM);
                    else if (lx === 1) rect(ctx, x, y, 1, 1, stL);
                    else if (hash2(Math.floor((x + off) / colW), row) < 0.35) rect(ctx, x, y, 1, 1, stD);
                }
            }
        }
        // Charcos (reflejan cielo y se ven más brillantes con lluvia).
        var pCol = css(mix(lit([96, 136, 158], P), P.hor, 0.35));
        var pHi = css(mix(lit([168, 212, 224], P), P.hor, 0.25));
        for (i = 0; i < w.puddles.length; i++) {
            var pd = w.puddles[i];
            ell(ctx, pd.x, pd.y, pd.rx, pd.ry, pCol);
            rect(ctx, pd.x - pd.rx + 4, pd.y, Math.max(4, pd.rx * 2 - 8), 1, pHi);
        }

        // 4) Columnas rotas a la izquierda del portal y tambor caído.
        for (i = 0; i < w.columns.length; i++) {
            var col = w.columns[i], cx0 = col.x - Math.floor(col.w / 2);
            var cy = col.base;
            while (cy > col.base - col.h) {
                var sh = Math.min(10, cy - (col.base - col.h));
                ipDrawAshlar(ctx, cx0, cy - sh, cx0 + col.w, cy, P, i * 0.1, col.seed + cy);
                for (var sx = cx0 + 2; sx < cx0 + col.w - 2; sx += 3) rect(ctx, sx, cy - sh + 1, 1, sh - 2, stD);
                cy -= sh;
            }
        }
        // Tambor de columna caído en el suelo.
        var drx = w.columns[1].x + 16, dry = w.arch.base + 5;
        ell(ctx, drx, dry, 10, 4, stM);
        ell(ctx, drx - 6, dry, 4, 4, stL);
        ell(ctx, drx - 6, dry, 2, 2, stD);

        // 5) GRAN PORTAL / ARCO DE PIEDRA ANTIGUO (hero).
        var A = w.arch, ro = A.ro, riR = A.ri, cyA = A.cy;
        // Pilares de sillares con zócalo.
        for (var side = -1; side <= 1; side += 2) {
            var xa = side < 0 ? cx - ro : cx + riR;
            var xb = side < 0 ? cx - riR : cx + ro;
            var dk = side > 0 ? 0.28 : 0;
            ipDrawAshlar(ctx, xa - 3, A.base - 10, xb + 3, A.base + 4, P, dk, 200 + side);
            var rowI = 0;
            for (var y0 = cyA; y0 < A.base - 10; y0 += 10) {
                var y1 = Math.min(A.base - 10, y0 + 10);
                var mid = Math.floor((xa + xb) / 2) + (rowI % 2 ? 3 : -3);
                ipDrawAshlar(ctx, xa, y0, mid, y1, P, dk, 220 + rowI * 7 + side);
                ipDrawAshlar(ctx, mid, y0, xb, y1, P, dk, 250 + rowI * 7 + side);
                rowI++;
            }
        }
        // Dovelas de medio punto del arco.
        var mossC = css(lit(MUSGO_L, P));
        for (y = cyA - ro; y <= cyA; y++) {
            for (x = cx - ro; x <= cx + ro; x++) {
                var dx = x - cx, dy = y - cyA, rr = Math.sqrt(dx * dx + dy * dy);
                if (rr < riR || rr > ro) continue;
                var ang = Math.atan2(-dy, dx);
                // Muesca de dovela caída arriba a la derecha.
                if (rr > ro - 8 && ang > 0.52 && ang < 0.76) continue;
                var fa = (ang / Math.PI * 11) % 1;
                var pcol = x < cx ? stL : stM;
                if (fa < 0.06 || rr < riR + 1.4) pcol = stD;
                else if (rr > ro - 1.2 && x < cx) pcol = css(lit(PIEDRA_L, P));
                else if (hash2(x >> 1, y >> 1) > 0.84) pcol = mossC;
                rect(ctx, x, y, 1, 1, pcol);
            }
        }
        // Dovela caída al pie del pilar derecho.
        ipDrawAshlar(ctx, cx + riR + 2, A.base - 3, cx + riR + 18, A.base + 5, P, 0.1, 410);

        // Clave saliente con espiral de amonita tallada.
        var kx = cx, ky = cyA - ro + 2;
        ipDrawAshlar(ctx, kx - 8, ky - 5, kx + 8, ky + 14, P, 0, 500);
        var glCol = P.night > 0.35 || A.glyphPulse > 0 ? css(HONGO_CYAN) : stD;
        for (i = 0; i < 32; i++) {
            var gt = i / 31 * 3.5 * Math.PI;
            var gr = 1 + gt * 0.42;
            rect(ctx, Math.round(kx + Math.cos(gt) * gr), Math.round(ky + 5 + Math.sin(gt) * gr * 0.9), 1, 1, glCol);
        }

        // Raíces de higuerón abrazando el arco y el pilar izquierdo + copa arriba.
        var rootL = css(lit([148, 122, 92], P)), rootM = css(lit([108, 88, 66], P)), rootS = css(lit([72, 58, 46], P));
        for (var rk = 0; rk < 4; rk++) {
            var radR = ro - 2 - rk * 6;
            var aStart = Math.PI * (0.54 + rk * 0.04);
            var prevX = null, prevY = null;
            for (i = 0; i <= 12; i++) {
                var a = aStart + (Math.PI - aStart) * (i / 12);
                var rx = Math.round(cx + Math.cos(a) * radR), ry = Math.round(cyA - Math.sin(a) * radR);
                if (prevX !== null) {
                    ipLine(ctx, prevX, prevY, rx, ry, rootS, rk % 2 ? 2 : 3);
                    ipLine(ctx, prevX - 1, prevY - 1, rx - 1, ry - 1, rk % 2 ? rootM : rootL, 1);
                }
                prevX = rx; prevY = ry;
            }
            for (y = cyA; y < A.base + 2; y += 6) {
                var nx = Math.round(cx - radR + Math.sin(y * 0.08 + rk) * 2);
                ipLine(ctx, prevX, prevY, nx, y, rootS, rk % 2 ? 2 : 3);
                ipLine(ctx, prevX - 1, prevY, nx - 1, y, rk % 2 ? rootM : rootL, 1);
                prevX = nx; prevY = y;
            }
        }
        // Copa del higuerón arriba a la izquierda del arco.
        var cS = css(lit(SELVA_S, P)), cM = css(lit(SELVA_M, P)), cL = css(lit(SELVA_L, P));
        var puffs = [[-ro * 0.78, cyA - ro + 2, 18], [-ro * 0.45, cyA - ro - 8, 20], [-ro * 0.14, cyA - ro - 4, 14]];
        for (i = 0; i < puffs.length; i++) {
            var pf = puffs[i];
            ell(ctx, cx + pf[0], pf[1], pf[2], Math.round(pf[2] * 0.65), cS);
            ell(ctx, cx + pf[0] - 2, pf[1] - 2, Math.round(pf[2] * 0.78), Math.round(pf[2] * 0.5), cM);
            ell(ctx, cx + pf[0] - 4, pf[1] - 4, Math.round(pf[2] * 0.48), Math.round(pf[2] * 0.3), cL);
        }

        // Lianas colgando del intradós.
        var vineC = css(lit([42, 74, 44], P));
        var lianas = [-Math.round(riR * 0.68), -Math.round(riR * 0.25), Math.round(riR * 0.18), Math.round(riR * 0.56)];
        for (i = 0; i < lianas.length; i++) {
            var lx = cx + lianas[i];
            var ly0 = Math.round(cyA - Math.sqrt(Math.max(0, riR * riR - lianas[i] * lianas[i])));
            var llen = 18 + (i % 2) * 14;
            for (y = ly0; y < ly0 + llen; y++) {
                var vx = Math.round(lx + Math.sin(y * 0.12 + i) * 1.5);
                rect(ctx, vx, y, 1, 1, vineC);
                if (y % 5 === 0) rect(ctx, vx - 1, y, 3, 1, mossC);
            }
        }

        // 6) Soportes de antorchas / braseros de piedra.
        for (i = 0; i < w.torches.length; i++) {
            var tr = w.torches[i];
            rect(ctx, tr.x - 1, tr.y, 3, 7, stD);
            rect(ctx, tr.x - 2, tr.y - 1, 5, 2, stM);
            rect(ctx, tr.x - 1, tr.y - 2, 3, 1, "#382820");
        }

        // 7) Hongos bioluminiscentes al pie de los pilares.
        var stem = css(lit([204, 212, 194], P));
        var capDay = css(lit([164, 200, 186], P));
        var capNight = css(HONGO_CYAN);
        for (i = 0; i < w.mushrooms.length; i++) {
            var m = w.mushrooms[i];
            rect(ctx, m.x, m.y - 2, 1, 2, stem);
            rect(ctx, m.x - 1, m.y - 3, 3, 1, P.night > 0.35 || A.glyphPulse > 0 ? capNight : capDay);
        }
    }

    function drawRuinasFront(ctx, w, P) {
        var W = w.W, H = w.H, i, y;
        var fs = Math.round(clamp(H * 0.22, 34, 68));
        // Hojas grandes de monstera arriba en las esquinas.
        ipDrawMonstera(ctx, -6, Math.round(H * 0.16), 0.36, Math.round(fs * 1.1), P);
        ipDrawMonstera(ctx, -4, Math.round(H * 0.06), 0.14, Math.round(fs * 0.9), P);
        ipDrawMonstera(ctx, W + 6, Math.round(H * 0.14), Math.PI - 0.36, Math.round(fs * 1.1), P);
        ipDrawMonstera(ctx, W + 4, Math.round(H * 0.24), Math.PI - 0.1, Math.round(fs * 0.85), P);

        // Lianas laterales.
        var vC = css(lit([42, 68, 40], P)), lC = css(lit([74, 128, 62], P));
        for (i = 0; i < w.vines.length; i++) {
            var v = w.vines[i];
            for (y = 0; y < v.len; y++) {
                var vx = Math.round(v.x + Math.sin(y * 0.07 + v.ph) * 2.5);
                rect(ctx, vx, y, 1, 1, vC);
                if (y % 6 === 0) rect(ctx, vx + 1, y, 2, 2, lC);
            }
        }

        // Helechos frondosos abajo y borde oscuro de selva.
        ipDrawFern(ctx, 10, H - 1, fs, 8, -2.0, -0.1, P, 0.85);
        ipDrawFern(ctx, W - 10, H - 1, fs, 8, -3.05, -1.15, P, 0.85);
        rect(ctx, 0, H - 4, W, 4, css(lit([18, 38, 26], P)));
        ipDrawFlowers(ctx, w.flowers, P);
    }

    function drawRuinasAmbient(ctx, w, P, t) {
        var i, A = w.arch;
        var litTorches = P.night > 0.25 || P.rain > 0.45 || A.glyphPulse > 0;

        // Antorchas encendidas con llamas vivas y resplandor cálido en la piedra.
        if (litTorches) {
            var boost = A.glyphPulse > 0 ? 1.3 : 1;
            for (i = 0; i < w.torches.length; i++) {
                var tr = w.torches[i];
                drawFlames(ctx, tr.x, tr.y - 1, t + i * 1.7);
                ctx.globalAlpha = clamp(0.14 * boost * (0.4 + 0.6 * P.night), 0, 0.28);
                disc(ctx, tr.x, tr.y - 4, 12, "#ffa848");
                ctx.globalAlpha = 1;
            }
        }

        // Brillo mágico del glifo de amonita y de los hongos al anochecer (o al tocar).
        var glow = Math.max(clamp((P.night - 0.3) * 1.4, 0, 1), clamp(A.glyphPulse / 3, 0, 1));
        if (glow > 0.05) {
            var pulse = OPT.noFlash ? 0.88 : (0.76 + 0.24 * Math.sin(t * 2.2));
            var kx = A.cx, ky = A.cy - A.ro + 7;
            ctx.globalAlpha = 0.32 * glow * pulse;
            disc(ctx, kx, ky, 13, css(HONGO_CYAN));
            ctx.globalAlpha = 0.65 * glow * pulse;
            disc(ctx, kx, ky, 5, "#b8fff0");
            for (i = 0; i < w.mushrooms.length; i++) {
                var m = w.mushrooms[i];
                var mp = OPT.noFlash ? 0.85 : (0.7 + 0.3 * Math.sin(t * 1.8 + i));
                ctx.globalAlpha = 0.34 * glow * mp;
                disc(ctx, m.x, m.y - 3, 4, css(HONGO_CYAN));
                ctx.globalAlpha = 0.9 * glow;
                rect(ctx, m.x - 1, m.y - 3, 3, 1, "#b8fff0");
            }
            ctx.globalAlpha = 1;
        }

        // Reflejos cálidos/lluvia en los charcos.
        if (litTorches || w.rain > 0.15) {
            var tick = Math.floor(t * 4);
            for (i = 0; i < w.puddles.length; i++) {
                var pd = w.puddles[i];
                if (litTorches) {
                    ctx.globalAlpha = 0.28;
                    rect(ctx, pd.x - 4 + (tick % 3) - 1, pd.y, 7, 1, "#ffc874");
                }
                if (w.rain > 0.15) {
                    var rx = pd.x + Math.round((hash2(tick, i * 13) - 0.5) * pd.rx * 1.4);
                    ctx.globalAlpha = 0.5;
                    rect(ctx, rx - 2, pd.y, 5, 1, "#d8f0ff");
                }
            }
            ctx.globalAlpha = 1;
        }

        ipDrawTropicalMist(ctx, w, P, t, w.yW - 14, w.yP, 0.08);
        ipDrawFireflies(ctx, w, P, t, w.yP - 18, w.H - 8, "#d4fff0", "#76ffd8");
    }

    function stepRuinas(w, dt, hour, P) {
        var R = Math.random, i, j;
        ipStyleExplorers(w, 4);
        ipStepPteros(w, dt, P, Math.round(w.H * 0.06), Math.round(w.H * 0.28));
        if (w.arch.glyphPulse > 0) w.arch.glyphPulse = Math.max(0, w.arch.glyphPulse - dt);

        // Loros de día / murciélagos de noche entre las copas.
        for (i = 0; i < w.parrots.length; i++) {
            var pr = w.parrots[i];
            pr.x += pr.dir * pr.speed * dt;
            pr.ph += dt * 9;
            if (pr.dir > 0 && pr.x > w.W + 14) { pr.x = -12; pr.y = Math.round(w.H * (0.24 + R() * 0.26)); }
            else if (pr.dir < 0 && pr.x < -14) { pr.x = w.W + 12; pr.y = Math.round(w.H * (0.24 + R() * 0.26)); }
        }

        // Vehículo todoterreno safari periódico por la calzada.
        w.timers.jeep -= dt;
        if (w.timers.jeep <= 0) {
            w.timers.jeep = 26 + R() * 34;
            if (w.cars.length < 1) {
                var jd = R() < 0.5 ? 1 : -1;
                w.cars.push({
                    kind: "ipJeep", x: jd > 0 ? -18 : w.W + 18, y: w.roadY, dir: jd,
                    speed: 14 + R() * 6,
                    col: rgb(pick(R, ["#5c7448", "#b29c68", "#4e6456", "#9a764c"])),
                    stripe: rgb(pick(R, ["#d85a3c", "#e4b848", "#c84848"])),
                    skin: rgb(pick(R, SKINS)), ph: 0, honk: 0
                });
            }
        }
        for (i = 0; i < w.cars.length; i++) {
            var car = w.cars[i];
            car.ph = (car.ph || 0) + dt * car.speed;
            if (car.honk > 0) car.honk = Math.max(0, car.honk - dt);
        }

        // T-Rex y Triceratops.
        var minTx = Math.max(18, w.arch.cx - w.arch.ro - 14);
        var maxTx = Math.max(minTx + 8, Math.min(w.W - 18, w.arch.cx + w.arch.ro + 14));
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            c.tm -= dt;
            if (c.roar > 0) c.roar = Math.max(0, c.roar - dt);
            if (c.kind === "ipTrex") {
                if (c.tm <= 0) {
                    var r = R();
                    if (r < 0.58) { c.state = "patrol"; c.tm = 4 + R() * 6; }
                    else if (r < 0.82) { c.state = "watch"; c.tm = 2.5 + R() * 3.5; }
                    else { c.state = "watch"; c.roar = 1.5; c.tm = 2.5; }
                    if (R() < 0.35) c.dir = -c.dir;
                }
                if (c.state === "patrol") {
                    c.x += c.dir * 5.2 * dt;
                    c.dist += 5.2 * dt;
                    if (c.x < minTx || c.x > maxTx) { c.dir = -c.dir; c.x = clamp(c.x, minTx, maxTx); }
                }
                // Si pasa el jeep cerca, lo mira y a veces ruge.
                for (j = 0; j < w.cars.length; j++) {
                    if (Math.abs(w.cars[j].x - c.x) < 28 && c.roar <= 0 && R() < dt * 0.9) {
                        c.dir = w.cars[j].x > c.x ? 1 : -1;
                        c.roar = 1.4;
                        c.state = "watch";
                        c.tm = 2.2;
                    }
                }
            } else if (c.kind === "ipTrice") {
                var trMax = Math.max(24, w.W - 18), trMin = Math.min(trMax - 8, Math.round(w.W * 0.66));
                if (c.tm <= 0) {
                    c.state = R() < 0.6 ? "graze" : "walk";
                    if (R() < 0.4) c.dir = -c.dir;
                    c.tm = 3 + R() * 6;
                }
                if (c.state === "walk") {
                    c.x += c.dir * 3.2 * dt;
                    c.dist += 3.2 * dt;
                    if (c.x < trMin || c.x > trMax) { c.dir = -c.dir; c.x = clamp(c.x, trMin, trMax); }
                }
            }
        }
    }

    function drawRuinasLife(ctx, w, P, t) {
        var i;
        for (i = 0; i < w.ipPteros.length; i++) ipDrawPtero(ctx, w.ipPteros[i], P, t);

        // Loros tropicales de día o murciélagos de noche.
        var night = P.night > 0.55;
        for (i = 0; i < w.parrots.length; i++) {
            var pr = w.parrots[i], px = Math.round(pr.x), py = Math.round(pr.y + Math.sin(pr.ph * 0.5) * 2);
            var up = Math.floor(pr.ph) % 2 === 0;
            var col = night ? "#222430" : css(lit(pr.col, P));
            if (up) {
                rect(ctx, px - 2, py - 1, 2, 1, col);
                rect(ctx, px, py, 2, 1, col);
                rect(ctx, px + 2, py - 1, 2, 1, col);
            } else {
                rect(ctx, px - 2, py + 1, 2, 1, col);
                rect(ctx, px, py, 2, 1, col);
                rect(ctx, px + 2, py + 1, 2, 1, col);
            }
            if (!night) rect(ctx, px - pr.dir * 2, py + 1, 2, 1, css(lit([244, 206, 68], P)));
        }

        ipDrawButterflies(ctx, w, P, t);
    }

    function pokeRuinas(w, x, y) {
        var i;
        // 1) T-Rex → gran rugido feroz!
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (c.kind === "ipTrex") {
                var sc = c.sc || 1;
                if (Math.abs(x - c.x) <= 20 * sc && y >= c.y - 28 * sc && y <= c.y + 4) {
                    c.roar = 1.6;
                    c.state = "watch";
                    c.tm = 2.8;
                    for (var k = 0; k < w.parrots.length; k++) w.parrots[k].speed = 28;
                    return "trex";
                }
            } else if (c.kind === "ipTrice") {
                if (Math.abs(x - c.x) <= 18 && y >= c.y - 18 && y <= c.y + 4) {
                    c.roar = 1.2;
                    c.state = "walk";
                    c.dir = x < c.x ? 1 : -1;
                    c.tm = 2.5;
                    return "trice";
                }
            }
        }
        // 2) Vehículo safari → claxon y destello de faros.
        for (i = 0; i < w.cars.length; i++) {
            var car = w.cars[i];
            if (Math.abs(x - car.x) <= 14 && y >= car.y - 13 && y <= car.y + 3) {
                car.honk = 1.3;
                car.speed = Math.min(24, car.speed + 4);
                return "jeep";
            }
        }
        // 3) Portal de piedra / glifo / antorchas → enciende antorchas y destella el glifo!
        var A = w.arch;
        var dx = x - A.cx, dy = y - A.cy, rr = Math.sqrt(dx * dx + dy * dy);
        var onArch = (rr >= A.ri - 6 && rr <= A.ro + 8 && y <= A.cy + 4)
            || (y > A.cy && y <= A.base + 6 && Math.abs(dx) <= A.ro + 8 && Math.abs(dx) >= A.ri - 8);
        if (onArch) {
            A.glyphPulse = 4.5;
            return "ruins";
        }
        return null;
    }

    // =========================================================================
    // ESCENA 3: LAGUNA DE PTEROSAURIOS (laguna_pterosaurios)
    // =========================================================================

    function lagunaShoreY(w, x) {
        if (x < w.shoreStart) return w.H + 10;
        var u = (x - w.shoreStart) / Math.max(1, w.W - w.shoreStart);
        return Math.round(w.yW + 18 - Math.pow(u, 0.72) * (w.H * 0.12) + Math.sin(x * 0.05) * 2);
    }

    function createLaguna(W, H, seed, opts) {
        var R = rng(seed || 7), i, x;
        var w = {
            W: W, H: H, opts: opts || {}, scene: "laguna_pterosaurios",
            noSnow: true, noGulls: true, noBoats: true,
            crowd: 0.01,                       // evita peatones sobre el agua; solo 2 exploradores en la orilla derecha
            span: [0.35, 0.90]                 // sol y luna recorren la zona abierta sobre la laguna
        };
        w.yW = Math.round(H * 0.66);           // superficie de la laguna
        w.base = w.yW;
        w.axis = w.yW - 1;
        w.yP = Math.round(H * 0.92);
        w.wBot = Math.round(H * 0.96);
        w.ground = Math.round(H * 0.84);
        w.hero = Math.round(W * 0.44);
        ipInitCommon(w);

        // Montañas tropicales lejanas a la derecha.
        w.ridge = makeRidge(R, W, w.yW + 2, H * 0.25, H * 0.11, Math.round(W / 110) + 2, 0.55, 1.4);

        // Acantilado basáltico a la izquierda (x = 0 .. cliffEdge).
        var cliffW = Math.round(W * 0.34);
        w.cliff = {
            edge: cliffW,
            top: ipMakeProfile(R, cliffW + 18, Math.round(H * 0.22), 5, 0.04, 0.11),
            fallX: Math.round(cliffW * 0.68),
            fallW: Math.max(8, Math.round(W * 0.032)),
            surge: 0
        };

        // Silueta contra el cielo (acantilado + montañas).
        w.sky = [];
        for (x = 0; x < W; x++) {
            var sy = w.ridge[x];
            if (x < cliffW) {
                var cy = w.cliff.top[x];
                if (cy < sy) sy = cy;
            }
            w.sky.push(clamp(sy, 6, w.yW));
        }

        // Palmeras coronando el acantilado y en la orilla derecha.
        w.cliffPalms = [
            { x: Math.round(cliffW * 0.18), y: w.cliff.top[Math.round(cliffW * 0.18)] + 2, h: Math.round(H * 0.09), lean: 0.12, sc: 0.52, seed: 201 },
            { x: Math.round(cliffW * 0.44), y: w.cliff.top[Math.round(cliffW * 0.44)] + 2, h: Math.round(H * 0.11), lean: -0.08, sc: 0.56, seed: 202 },
            { x: Math.round(cliffW * 0.84), y: w.cliff.top[Math.round(cliffW * 0.84)] + 2, h: Math.round(H * 0.08), lean: 0.14, sc: 0.48, seed: 203 }
        ];

        w.shoreStart = Math.round(W * 0.58);
        w.shorePalms = [
            { x: Math.round(W * 0.78), y: lagunaShoreY(w, Math.round(W * 0.78)) + 2, h: Math.round(H * 0.23), lean: -0.10, sc: 0.92, seed: 210 },
            { x: Math.round(W * 0.86), y: lagunaShoreY(w, Math.round(W * 0.86)) + 2, h: Math.round(H * 0.28), lean: 0.12, sc: 1.02, seed: 211 },
            { x: Math.round(W * 0.95), y: lagunaShoreY(w, Math.round(W * 0.95)) + 2, h: Math.round(H * 0.25), lean: -0.13, sc: 0.96, seed: 212 }
        ];

        // Plantas y flores bioluminiscentes en las orillas (brillan al anochecer).
        w.bioPlants = [];
        for (i = 0; i < 14; i++) {
            var bx = i < 5 ? ri(R, 8, Math.round(W * 0.26)) : ri(R, w.shoreStart + 10, W - 10);
            var by = i < 5 ? Math.round(H * (0.86 + R() * 0.08)) : lagunaShoreY(w, bx) + ri(R, 1, 8);
            w.bioPlants.push({
                x: bx, y: Math.min(H - 6, by),
                col: i % 3 === 0 ? HONGO_VIO : HONGO_CYAN,
                ph: R() * 6.28, h: ri(R, 3, 6)
            });
        }

        // Nenúfares en la laguna cercana.
        w.lilies = [
            { x: Math.round(W * 0.30), y: Math.round(H * 0.92) },
            { x: Math.round(W * 0.35), y: Math.round(H * 0.94) },
            { x: Math.round(W * 0.66), y: Math.round(H * 0.93) },
            { x: Math.round(W * 0.72), y: Math.round(H * 0.95) }
        ];

        // Tules/espadañas de primer plano a izquierda y derecha.
        w.reeds = [];
        for (i = 0; i < 24; i++) {
            var left = i % 2 === 0;
            w.reeds.push({
                x: left ? ri(R, 4, Math.round(W * 0.20)) : ri(R, Math.round(W * 0.80), W - 4),
                h: Math.round(H * (0.10 + R() * 0.13)),
                lean: ri(R, -5, 5),
                cat: i % 3 === 0
            });
        }

        // Carriles en la orilla derecha firme.
        w.lanes = [lagunaShoreY(w, Math.round(W * 0.76)) + 5, lagunaShoreY(w, Math.round(W * 0.86)) + 6];

        genSky(w, R);
        initLife(w, R);
        w.month = today(w).getMonth();

        // Bandada protagonista de pterosaurios planeando por el cielo.
        ipSpawnPteros(w, R, 7, Math.round(H * 0.08), Math.round(H * 0.40), 0.62, 1.3);

        // Plesiosaurio emergiendo en la laguna (cerca de hero).
        var pScale = clamp(H / 270, 0.85, 1.35);
        w.plesio = {
            x: Math.round(W * 0.44),
            y: Math.round(H * 0.78),
            dir: 1, sc: pScale, ph: R() * 6,
            sub: 0, state: "swim", tm: 6, leap: 0, splashes: []
        };

        // Estegosaurios en la orilla derecha (uno bebiendo en la orilla, otro caminando).
        var stX1 = Math.round(W * 0.72), stX2 = Math.round(W * 0.88);
        w.critters.push({
            kind: "ipStego", x: stX1, y: lagunaShoreY(w, stX1) + 4,
            dir: -1, sc: 1.0 * pScale, state: "drink", tm: 5, dist: 0, ph: R() * 6, roar: 0
        });
        w.critters.push({
            kind: "ipStego", x: stX2, y: lagunaShoreY(w, stX2) + 3,
            dir: 1, sc: 0.72 * pScale, state: "walk", tm: 4, dist: 0, ph: R() * 6, roar: 0
        });

        w.ipFlies = [];
        for (i = 0; i < 4; i++) {
            w.ipFlies.push({
                x: Math.round(W * (0.68 + R() * 0.26)), y: Math.round(H * (0.72 + R() * 0.14)),
                rx: 7 + R() * 10, ry: 3 + R() * 4, sp: 0.8 + R() * 0.8, ph: R() * 6.28, col: pick(R, FLOR_COLS)
            });
        }
        return w;
    }

    function drawLagunaBackdrop(ctx, w, P) {
        var W = w.W, yW = w.yW, x, y, i;
        // Montañas lejanas a la derecha.
        var mL = css(ipCol([118, 162, 162], P, 0.38));
        var mM = css(ipCol([82, 126, 134], P, 0.40));
        var mS = css(ipCol([58, 94, 108], P, 0.40));
        for (x = 0; x < W; x++) {
            var ry = w.ridge[x];
            if (ry < yW) {
                var face = w.ridge.face ? w.ridge.face[x] : 0;
                rect(ctx, x, ry, 1, yW - ry, face > 0 ? mM : mS);
                rect(ctx, x, ry, 1, 2, face > 0 ? mL : mM);
            }
        }

        // Acantilado basáltico estratificado en columnas verticales a la izquierda.
        var C = w.cliff;
        var bL = css(ipCol([120, 118, 122], P, 0.12));
        var bM = css(ipCol([84, 84, 92], P, 0.12));
        var bS = css(ipCol([56, 58, 68], P, 0.14));
        var bO = css(ipCol([38, 40, 50], P, 0.14));
        var moss = css(ipCol(MUSGO_M, P, 0.10));
        for (x = 0; x < C.edge + 12; x++) {
            var topY = C.top[clamp(x, 0, C.top.length - 1)];
            var edgeFade = x > C.edge - 10 ? Math.round((x - (C.edge - 10)) * 5) : 0;
            var y0 = topY + edgeFade;
            if (y0 >= yW) continue;
            // Columnas hexagonales de basalto (bandas verticales alternadas).
            var colIdx = Math.floor(x / 5);
            var inEdge = (x % 5 === 0);
            var isShade = x > C.edge - 16 || (colIdx % 3 === 2);
            var colC = inEdge ? bO : (isShade ? bS : (colIdx % 2 ? bM : bL));
            rect(ctx, x, y0, 1, yW - y0, colC);
            // Estratos horizontales y musgo.
            for (y = y0 + 4; y < yW; y += 9) {
                if (hash2(colIdx, y) < 0.35) rect(ctx, x, y, 1, 1, bO);
                else if (hash2(colIdx + 7, y) > 0.78 && !isShade) rect(ctx, x, y, 1, 2, moss);
            }
        }

        // Selva y palmeras coronando el acantilado.
        var cL = css(ipCol(SELVA_L, P, 0.10)), cM = css(ipCol(SELVA_M, P, 0.10)), cS = css(ipCol(SELVA_S, P, 0.10));
        for (x = 0; x < C.edge + 2; x += 6) {
            var cy = C.top[clamp(x, 0, C.top.length - 1)];
            var rad = 5 + Math.floor(hash2(x, 89) * 5);
            ell(ctx, x, cy, rad, Math.round(rad * 0.6), cS);
            ell(ctx, x - 1, cy - 1, Math.max(2, rad - 1), Math.round(rad * 0.45), cM);
            ell(ctx, x - 2, cy - 2, Math.max(1, Math.round(rad * 0.5)), Math.max(1, Math.round(rad * 0.25)), cL);
        }
        for (i = 0; i < w.cliffPalms.length; i++) ipDrawPalm(ctx, w.cliffPalms[i], P, 0.10);

        // Cuerpo base de la cascada (la animación viva va en drawLagunaLife).
        var fx = C.fallX, fw = C.fallW, fTop = C.top[clamp(fx, 0, C.top.length - 1)] + 2;
        rect(ctx, fx, fTop, fw, yW - fTop, css(lit([142, 206, 224], P)));
        rect(ctx, fx + 2, fTop, Math.max(2, fw - 4), yW - fTop, css(lit([196, 234, 246], P)));
    }

    function drawLaguna(ctx, w, P, t) {
        var W = w.W, H = w.H, yW = w.yW, x, y, i;
        ctx.clearRect(0, 0, W, H);
        drawLagunaBackdrop(ctx, w, P);

        // Laguna turquesa con degradado y reflejo invertido del acantilado y montañas.
        var lagTop = mix(lit([82, 198, 204], P), P.water, 0.35);
        var lagMid = mix(lit([44, 152, 174], P), P.water, 0.3);
        var lagBot = mix(lit([22, 94, 128], P), P.waterDeep, 0.35);
        for (y = yW; y < H; y += 2) {
            var u = (y - yW) / Math.max(1, H - yW);
            var col = u < 0.5 ? mix(lagTop, lagMid, u * 2) : mix(lagMid, lagBot, (u - 0.5) * 2);
            rect(ctx, 0, y, W, 2, css(col));
        }

        // Reflejo invertido del paisaje sobre el agua.
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, yW, W, H - yW);
        ctx.clip();
        ctx.globalAlpha = 0.32;
        ctx.translate(0, 2 * w.axis + 1);
        ctx.scale(1, -1);
        drawLagunaBackdrop(ctx, w, P);
        ctx.restore();

        // Veladura de agua y cáusticas sutiles.
        ctx.globalAlpha = 0.35 + 0.15 * P.night;
        for (y = yW; y < H; y += 2) {
            var u2 = (y - yW) / Math.max(1, H - yW);
            rect(ctx, 0, y, W, 2, css(mix(lagTop, lagBot, u2)));
        }
        ctx.globalAlpha = 1;
        rect(ctx, 0, yW, W, 1, css(mix(lagTop, [224, 248, 250], 0.45)));

        // Reflejo blanco de la cascada en el agua.
        var C = w.cliff;
        for (y = yW + 2; y < Math.min(H, yW + 34); y += 2) {
            var rf = 1 - (y - yW) / 34;
            ctx.globalAlpha = rf * 0.45;
            rect(ctx, C.fallX - 4, y, C.fallW + 8, 1, css(lit([230, 248, 252], P)));
        }
        ctx.globalAlpha = 1;

        // Orilla derecha de pasto suave, palmeras y plantas bioluminiscentes.
        var gL = css(lit(SELVA_L, P)), gM = css(lit(SELVA_M, P)), gS = css(lit(SELVA_S, P));
        var earth = css(lit(TIERRA_M, P)), edgeFoam = css(lit([204, 240, 242], P));
        for (x = w.shoreStart; x < W; x++) {
            var shY = lagunaShoreY(w, x);
            var u3 = clamp((x - w.shoreStart) / 48, 0, 1);
            var thick = Math.round(5 + 26 * Math.pow(u3, 0.7));
            rect(ctx, x, shY, 1, Math.min(3, thick), gL);
            if (thick > 3) rect(ctx, x, shY + 3, 1, Math.min(9, thick - 3), gM);
            if (thick > 12) rect(ctx, x, shY + 12, 1, Math.max(1, thick - 17), gS);
            if (thick > 6) rect(ctx, x, shY + thick - 5, 1, 5, earth);
            rect(ctx, x, Math.min(H - 1, shY + thick), 1, 1, edgeFoam);
        }
        for (i = 0; i < w.shorePalms.length; i++) ipDrawPalm(ctx, w.shorePalms[i], P, 0.04);

        // Orilla baja izquierda con arbustos.
        for (x = 0; x < Math.round(W * 0.28); x++) {
            var lh = Math.round(H * 0.87 + (x / (W * 0.28)) * 14 + Math.sin(x * 0.09) * 2);
            if (lh < H) {
                rect(ctx, x, lh, 1, Math.min(4, H - lh), gM);
                if (lh + 4 < H) rect(ctx, x, lh + 4, 1, H - lh - 4, gS);
            }
        }

        // Plantas bioluminiscentes (tallos + brotes que brillan de noche).
        var stem = css(lit([46, 98, 66], P));
        for (i = 0; i < w.bioPlants.length; i++) {
            var bp = w.bioPlants[i];
            rect(ctx, bp.x, bp.y - bp.h, 1, bp.h, stem);
            var bCol = P.night > 0.3 ? css(bp.col) : css(lit(mix(bp.col, [90, 150, 120], 0.5), P));
            rect(ctx, bp.x - 1, bp.y - bp.h - 1, 3, 2, bCol);
        }

        // Nenúfares flotando en la laguna.
        var pad = css(lit([56, 114, 66], P)), padL = css(lit([84, 146, 82], P));
        var flower = css(lit([244, 158, 194], P));
        for (i = 0; i < w.lilies.length; i++) {
            var li = w.lilies[i];
            ell(ctx, li.x, li.y, 7, 2, pad);
            rect(ctx, li.x - 4, li.y - 1, 4, 1, padL);
            rect(ctx, li.x, li.y - 2, 2, 1, flower);
        }
    }

    function drawLagunaFront(ctx, w, P) {
        var W = w.W, H = w.H, x, i;
        var rockS = css(lit(ROCA_S, P)), rockO = css(lit(ROCA_O, P)), moss = css(lit(MUSGO_M, P));
        // Rocas basálticas musgosas en las esquinas inferiores.
        for (x = 0; x < W; x++) {
            if (x > W * 0.24 && x < W * 0.76) continue;
            var h = Math.round(H - 9 + Math.sin(x * 0.08) * 3);
            rect(ctx, x, h, 1, H - h, hash2(x, 77) > 0.45 ? rockO : rockS);
            if (hash2(x, 83) > 0.58) rect(ctx, x, h, 1, 2, moss);
        }

        // Tules / espadañas en las orillas.
        var reedC = css(lit([36, 76, 46], P)), reedL = css(lit([56, 104, 58], P));
        var catD = css(lit([108, 66, 44], P)), catL = css(lit([148, 96, 64], P));
        for (i = 0; i < w.reeds.length; i++) {
            var rd = w.reeds[i];
            ipLine(ctx, rd.x, H, rd.x + rd.lean, H - rd.h, i % 2 ? reedC : reedL, 1);
            if (rd.cat) {
                rect(ctx, rd.x + rd.lean - 1, H - rd.h + 4, 3, 7, catD);
                rect(ctx, rd.x + rd.lean - 1, H - rd.h + 4, 1, 6, catL);
            }
        }

        // Helechos en las esquinas.
        var fs = Math.round(clamp(H * 0.16, 26, 52));
        ipDrawFern(ctx, 18, H - 1, fs, 7, -2.3, -0.3, P, 0.88);
        ipDrawFern(ctx, W - 18, H - 1, fs, 7, -2.85, -0.85, P, 0.88);
    }

    function drawLagunaAmbient(ctx, w, P, t) {
        var i, C = w.cliff;
        // Bioluminiscencia nocturna en la laguna y en las plantas de la orilla.
        var bioK = clamp((P.night - 0.28) * 1.45 + (C.surge > 0 ? 0.45 : 0), 0, 1);
        if (bioK > 0.04) {
            var n = Math.max(16, Math.round(w.W / 18));
            for (i = 0; i < n; i++) {
                var bx = Math.round((hash2(i, 121) * w.W + Math.sin(t * 0.25 + i) * 6 + w.W) % w.W);
                var by = Math.round(w.yW + 4 + hash2(i, 123) * (w.H - w.yW - 10));
                if (bx > w.shoreStart + 10 && by < lagunaShoreY(w, bx) + 18) continue;
                var pulse = OPT.noFlash ? 0.8 : (0.55 + 0.45 * Math.sin(t * 1.8 + i * 1.3));
                ctx.globalAlpha = 0.24 * bioK * pulse;
                ell(ctx, bx, by, 5, 1.5, "#60ffe2");
                ctx.globalAlpha = 0.72 * bioK * pulse;
                rect(ctx, bx - 1, by, 3, 1, "#b4fff2");
            }
            for (i = 0; i < w.bioPlants.length; i++) {
                var bp = w.bioPlants[i];
                var pp = OPT.noFlash ? 0.85 : (0.65 + 0.35 * Math.sin(t * 2.1 + bp.ph));
                ctx.globalAlpha = 0.34 * bioK * pp;
                disc(ctx, bp.x, bp.y - bp.h - 1, 5, css(bp.col));
                ctx.globalAlpha = 0.9 * bioK;
                rect(ctx, bp.x - 1, bp.y - bp.h - 1, 3, 2, "#d8fff8");
            }
            ctx.globalAlpha = 1;
        }

        // Peces prehistóricos saltando en la laguna.
        if (P.amb > 0.35 && P.rain < 0.35) {
            var cyc = Math.floor(t / 6), ph = t % 6;
            if (ph < 2.0 && hash2(cyc, 131) < 0.72) {
                var fx = Math.round(w.W * (0.14 + hash2(cyc, 132) * 0.42));
                var fy = Math.round(w.yW + 10 + hash2(cyc, 133) * (w.H - w.yW - 24));
                var ring = css(mix(P.water, [240, 255, 255], 0.6));
                if (ph < 0.55) {
                    var a = ph / 0.55;
                    rect(ctx, Math.round(fx + (a - 0.5) * 8) - 1, Math.round(fy - Math.sin(a * Math.PI) * 6), 3, 1, css(lit([142, 186, 174], P)));
                }
                for (var k = 0; k < 2; k++) {
                    var rr = (ph - k * 0.38) * 5;
                    if (rr <= 0) continue;
                    ctx.globalAlpha = clamp(0.6 - rr / 14, 0, 1);
                    ell(ctx, fx, fy, Math.round(rr), Math.max(1, Math.round(rr * 0.3)), ring);
                }
                ctx.globalAlpha = 1;
            }
        }

        ipDrawTropicalMist(ctx, w, P, t, w.yW - 10, w.yW + 14, 0.06);
        ipDrawFireflies(ctx, w, P, t, w.yW - 6, w.H - 10, "#ccfffa", "#68ffd8");
    }

    function stepLaguna(w, dt, hour, P) {
        var R = Math.random, i;
        // Solo 2 exploradores en la orilla derecha observando la laguna.
        ipStyleExplorers(w, 2, w.shoreStart + 14, w.W - 14);
        ipStepPteros(w, dt, P, Math.round(w.H * 0.07), Math.round(w.H * 0.40));

        if (w.cliff.surge > 0) w.cliff.surge = Math.max(0, w.cliff.surge - dt);

        // Plesiosaurio nadando, asomando el cuello y saltando al tocarlo.
        var pl = w.plesio;
        pl.ph += dt * 1.8;
        pl.tm -= dt;
        if (pl.leap > 0) {
            pl.leap = Math.max(0, pl.leap - dt);
            if (R() < dt * 14) {
                pl.splashes.push({
                    x: pl.x + (R() - 0.5) * 16, y: pl.y,
                    vx: (R() - 0.5) * 26, vy: -(18 + R() * 22), life: 0.7 + R() * 0.4
                });
            }
        } else {
            if (pl.tm <= 0) {
                var r = R();
                pl.state = r < 0.65 ? "swim" : (r < 0.88 ? "look" : "dive");
                if (R() < 0.4) pl.dir = -pl.dir;
                pl.tm = pl.state === "dive" ? 3 + R() * 2.5 : 4 + R() * 6;
            }
            var targetSub = pl.state === "dive" ? 1 : 0;
            pl.sub += clamp(targetSub - pl.sub, -dt * 0.65, dt * 0.65);
            if (pl.state === "swim") {
                pl.x += pl.dir * 4.5 * dt;
                var minPx = Math.round(w.W * 0.28), maxPx = Math.max(minPx + 20, w.shoreStart - 22);
                if (pl.x < minPx || pl.x > maxPx) { pl.dir = -pl.dir; pl.x = clamp(pl.x, minPx, maxPx); }
            }
        }
        for (i = pl.splashes.length - 1; i >= 0; i--) {
            var sp = pl.splashes[i];
            sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 48 * dt; sp.life -= dt;
            if (sp.life <= 0) pl.splashes.splice(i, 1);
        }

        // Estegosaurios en la orilla derecha.
        var stMax = Math.max(28, w.W - 14), stMin = Math.min(stMax - 8, w.shoreStart + 14);
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            c.tm -= dt;
            if (c.roar > 0) c.roar = Math.max(0, c.roar - dt);
            if (c.tm <= 0) {
                c.state = c.x < stMin + 24 && R() < 0.55 ? "drink" : (R() < 0.55 ? "walk" : "stand");
                if (R() < 0.4) c.dir = -c.dir;
                c.tm = 3.5 + R() * 6;
            }
            if (c.state === "walk") {
                c.x += c.dir * 3.0 * dt;
                c.dist += 3.0 * dt;
                if (c.x < stMin || c.x > stMax) { c.dir = -c.dir; c.x = clamp(c.x, stMin, stMax); }
                c.y = lagunaShoreY(w, Math.round(c.x)) + 4;
            }
        }
    }

    function drawPlesio(ctx, pl, P, t) {
        var sc = pl.sc || 1, d = pl.dir;
        var x = Math.round(pl.x), y = Math.round(pl.y);
        var cL = css(lit([106, 170, 170], P));
        var cM = css(lit([56, 110, 116], P));
        var cS = css(lit([32, 70, 82], P));
        var foam = css(mix(lit([226, 248, 250], P), [110, 255, 228], P.night * 0.45));

        var leapArc = pl.leap > 0 ? Math.sin(clamp(pl.leap / 1.5, 0, 1) * Math.PI) : 0;
        var em = clamp(1 - pl.sub + leapArc * 0.65, 0, 1.65);
        if (em < 0.08) {
            // Solo burbujas/ondas cuando está sumergido.
            ctx.globalAlpha = 0.45;
            rect(ctx, x - 6, y, 12, 1, foam);
            ctx.globalAlpha = 1;
            return;
        }

        function px(ox) { return Math.round(x + ox * sc * d); }
        function py(oy) { return Math.round(y + oy * sc); }

        var bob = Math.round(Math.sin(pl.ph) * 1.2 * sc) - Math.round(leapArc * 10 * sc);

        // Lomo húmedo emergiendo.
        var bodyH = Math.max(2, Math.round(4 * sc * Math.min(1.2, em)));
        ell(ctx, px(-4), py(-1) + bob, Math.round(9 * sc), bodyH, cM);
        ipLine(ctx, px(-10), py(-2) + bob, px(2), py(-3) + bob, cL, 1);

        // Aletas visibles durante el salto!
        if (leapArc > 0.25) {
            ipLine(ctx, px(-1), py(1) + bob, px(-5), py(5) + bob, cS, Math.max(2, Math.round(2.4 * sc)));
            ipLine(ctx, px(2), py(1) + bob, px(6), py(4) + bob, cM, Math.max(2, Math.round(2 * sc)));
        }

        // Cuello largo en S y cabeza mirando alrededor.
        var neckH = Math.round(18 * sc * em);
        var sway = Math.round(Math.sin(pl.ph * 0.8) * 2.5 * sc);
        var nx0 = px(2), ny0 = py(-1) + bob;
        var nx1 = Math.round(px(5) + sway * 0.5), ny1 = ny0 - Math.round(neckH * 0.55);
        var hx = Math.round(px(10) + sway), hy = ny0 - neckH;
        ipLine(ctx, nx0, ny0, nx1, ny1, cM, Math.max(2, Math.round(3 * sc)));
        ipLine(ctx, nx1, ny1, hx, hy, cM, Math.max(2, Math.round(2.2 * sc)));
        ipLine(ctx, nx0 - d, ny0 - 1, hx - d, hy - 1, cL, 1);

        // Cabeza alargada y ojo.
        rect(ctx, d > 0 ? hx - 1 : hx - Math.round(4 * sc), hy - 1, Math.max(4, Math.round(5 * sc)), Math.max(2, Math.round(2.2 * sc)), cM);
        rect(ctx, d > 0 ? hx : hx - Math.round(3 * sc), hy - 1, Math.max(2, Math.round(3 * sc)), 1, cL);
        rect(ctx, hx + d * Math.round(1.5 * sc), hy - 1, 1, 1, "#142024");

        // Espuma y ondas concéntricas en la línea del agua.
        var fW = Math.round((18 + leapArc * 12) * sc);
        rect(ctx, x - Math.floor(fW / 2), y + 1, fW, 1, foam);
        ctx.globalAlpha = 0.55;
        rect(ctx, x - Math.floor(fW * 0.7), y + 3, Math.round(fW * 1.4), 1, foam);
        ctx.globalAlpha = 0.32;
        rect(ctx, x - Math.floor(fW * 0.9), y + 5, Math.round(fW * 1.8), 1, foam);
        ctx.globalAlpha = 1;

        // Salpicón de gotas durante el salto.
        for (var i = 0; i < pl.splashes.length; i++) {
            var sp = pl.splashes[i];
            ctx.globalAlpha = clamp(sp.life * 1.4, 0, 1);
            rect(ctx, sp.x, sp.y, 1, 2, foam);
        }
        ctx.globalAlpha = 1;
    }

    function drawLagunaLife(ctx, w, P, t) {
        var i, C = w.cliff;
        // 1) Cascada animada a 12 fps (hilos cayendo + bruma de espuma viva en la base).
        var fx = C.fallX, fw = C.fallW;
        var fTop = C.top[clamp(fx, 0, C.top.length - 1)] + 2;
        var surge = C.surge > 0 ? 1 : 0;
        var fSpeed = surge ? 38 : 22;
        var cHi = css(mix(lit([242, 252, 255], P), [140, 255, 236], P.night * 0.35 + surge * 0.25));
        var cMid = css(lit([188, 232, 246], P));
        var spanH = Math.max(8, w.yW - fTop);
        for (i = 0; i < Math.max(6, Math.round(fw * 0.8)); i++) {
            var sx = fx + (i * 2) % Math.max(1, fw - 1);
            var seg = 5 + Math.floor(hash2(i, 151) * 8);
            var sy = fTop + Math.floor((t * fSpeed + hash2(i, 153) * spanH) % spanH);
            rect(ctx, sx, sy, 1 + (i % 3 === 0 ? 1 : 0), Math.min(seg, w.yW - sy), i % 2 === 0 ? cHi : cMid);
        }
        // Espuma saltarina en la base de la cascada.
        var mistR = Math.round(fw * (surge ? 1.55 : 1.05));
        for (i = 0; i < (surge ? 14 : 9); i++) {
            var mPh = (t * 2.4 + i * 0.7) % 1;
            var mx = fx + Math.floor(fw / 2) + Math.round((hash2(i, 161) - 0.5) * mistR * 2);
            var my = w.yW - Math.round(mPh * (surge ? 10 : 5));
            ctx.globalAlpha = (1 - mPh) * 0.7;
            disc(ctx, mx, my, 1.5 + (1 - mPh) * (surge ? 2.5 : 1.6), cHi);
        }
        ctx.globalAlpha = 1;

        // 2) Bandada de pterosaurios planeando en el cielo.
        for (i = 0; i < w.ipPteros.length; i++) ipDrawPtero(ctx, w.ipPteros[i], P, t);

        // 3) Plesiosaurio emergiendo en la laguna.
        drawPlesio(ctx, w.plesio, P, t);

        // 4) Mariposas de día en la orilla derecha.
        ipDrawButterflies(ctx, w, P, t);
    }

    function pokeLaguna(w, x, y) {
        var i, pl = w.plesio, C = w.cliff;
        // 1) Plesiosaurio → gran salto con salpicón y ondas!
        if (Math.abs(x - pl.x) <= 24 * pl.sc && y >= pl.y - 30 * pl.sc && y <= pl.y + 10) {
            pl.sub = 0;
            pl.leap = 1.6;
            pl.state = "look";
            pl.tm = 6;
            w.ripples.push({ x: pl.x, y: pl.y + 1, age: 0 });
            for (i = 0; i < 12; i++) {
                pl.splashes.push({
                    x: pl.x + (Math.random() - 0.5) * 14, y: pl.y,
                    vx: (Math.random() - 0.5) * 34, vy: -(22 + Math.random() * 24), life: 0.8 + Math.random() * 0.4
                });
            }
            return "plesio";
        }
        // 2) Estegosaurios en la orilla.
        for (i = 0; i < w.critters.length; i++) {
            var c = w.critters[i];
            if (Math.abs(x - c.x) <= 18 && y >= c.y - 18 && y <= c.y + 4) {
                c.roar = 1.3;
                c.state = "stand";
                c.tm = 3;
                return "stego";
            }
        }
        // 3) Cascada → gran rocío y bioluminiscencia.
        if (x >= C.fallX - 10 && x <= C.fallX + C.fallW + 10 && y >= C.top[clamp(C.fallX, 0, C.top.length - 1)] && y <= w.yW + 10) {
            C.surge = 4.0;
            w.ripples.push({ x: C.fallX + Math.floor(C.fallW / 2), y: w.yW + 3, age: 0 });
            return "waterfall";
        }
        // 4) Pterosaurios → picado en bandada.
        for (i = 0; i < w.ipPteros.length; i++) {
            var pt = w.ipPteros[i];
            if (Math.abs(x - pt.x) <= 16 && Math.abs(y - pt.y) <= 12) {
                for (var k = 0; k < w.ipPteros.length; k++) {
                    w.ipPteros[k].dive = 2.6;
                    w.ipPteros[k].flap = 2.4;
                }
                return "ptero";
            }
        }
        // 5) Laguna → ondas y despertar del plesiosaurio si está cerca.
        if (y >= w.yW + 1 && y < w.H && (x < w.shoreStart || y > lagunaShoreY(w, Math.round(x)) + 16)) {
            w.ripples.push({ x: x, y: y, age: 0 });
            if (Math.abs(x - pl.x) < 48) { pl.sub = 0; pl.leap = 1.2; }
            return "lagoon";
        }
        return null;
    }

    // ---------- registro en la tabla global SCENES ----------

    SCENES.valle_saurios = {
        create: createValle,
        draw: drawValle,
        front: drawValleFront,
        ambient: drawValleAmbient,
        step: stepValle,
        life: drawValleLife,
        tint: ipTintTropical,
        poke: pokeValle
    };

    SCENES.ruinas_selva = {
        create: createRuinas,
        draw: drawRuinas,
        front: drawRuinasFront,
        ambient: drawRuinasAmbient,
        step: stepRuinas,
        life: drawRuinasLife,
        tint: ipTintTropical,
        poke: pokeRuinas
    };

    SCENES.laguna_pterosaurios = {
        create: createLaguna,
        draw: drawLaguna,
        front: drawLagunaFront,
        ambient: drawLagunaAmbient,
        step: stepLaguna,
        life: drawLagunaLife,
        tint: ipTintTropical,
        poke: pokeLaguna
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

    // Tamaños variados: braquiosaurios, estegosaurios y demás ya dibujan con c.sc; el raptor no.
    CRITTERS.ipRaptor = sizedCritter(CRITTERS.ipRaptor, 0.8, 1.2, 0);
})();
