// Cuartos (Cozy Rooms): tres interiores acogedores en código para el motor pixel-city.
// Se carga DESPUÉS de scene.js y usa sus globales (rng, ri, pick, clamp, rgb, css, mix, mul, lit,
// rect, disc, ell, hash2, palette, occupancy, sunPos, moonPos, genSky, initLife, P_night, today,
// OPT, SCENES...).
//
//   estudio_alto      Loft de ladrillo con ventanal de acero a la ciudad (edificios con ventanas
//                     que se encienden, tren elevado, autos, aviones, palomas en la cornisa).
//                     Escritorio con monitor y laptop, lámpara de arquitecto, librero, sillón de
//                     lectura, tornamesa, sofá y puerta. Vida: quien trabaja (teclea, toma café, se
//                     estira, se levanta a regar o a cambiar el disco), una visita que entra y sale,
//                     gato grande y gatito con estambre.
//   recamara_plantas  Recámara con ventanal en arco a tejados y árboles, cortinas, foquitos, cama
//                     tejida, buró con reloj de la hora real, repisas de macetas, pecera con peces
//                     de dos tamaños. Vida: quien lee en la cama (o duerme de madrugada), se levanta
//                     a regar, a dar de comer a los peces o a jugar con el perro; perro grande,
//                     cachorro, gato, pájaros y ardilla afuera.
//   sala_chimenea     Sala con chimenea de piedra al centro, dos ventanas al jardín (pinos, cerca,
//                     farol, comedero de pájaros, venados, búho y luciérnagas), dos sillones, piano,
//                     librero, reloj de péndulo. Vida: dos personas que platican, tejen, leen, toman
//                     té, atizan el fuego o tocan el piano; perro grande junto al fuego y gatito.
//
// Todo se dibuja en "pixeles base" (los de un lienzo de 270 líneas) con x relativa a w.hero, y se
// escala por w.u = H / 270 al pintar: el mismo cuarto se ve igual a 216, 270, 360 o 540 líneas. Si
// el lienzo es más angosto que 16:9 (teléfono) el cuarto queda centrado en w.hero; si es más ancho,
// los costados se llenan con relleno (plantas, repisas, cuadros).
// Probar: preview.html?pack=cuartos&scene=estudio_alto&hour=21&sim=30
(function () {
    "use strict";

    // ======================================================================================
    // 1. Escala, color y dibujo en pixeles base
    // ======================================================================================

    function nk(P) { return clamp((P.night - 0.18) / 0.65, 0, 1); }

    function bx(w, x) { return Math.round(w.hx + x * w.u); }
    function by(w, y) { return Math.round(y * w.u); }
    function ax(w, px) { return (px - w.hx) / w.u; }   // pixel real -> x base
    function ay(w, py) { return py / w.u; }

    // Rectángulo en coordenadas base (sin huecos entre piezas vecinas al escalar).
    function br(ctx, w, x, y, ww, hh, col) {
        var x0 = Math.round(w.hx + x * w.u), x1 = Math.round(w.hx + (x + ww) * w.u);
        var y0 = Math.round(y * w.u), y1 = Math.round((y + hh) * w.u);
        if (x1 <= x0) x1 = x0 + 1;
        if (y1 <= y0) y1 = y0 + 1;
        ctx.fillStyle = col;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    // Rectángulo relativo a un origen que mira a la derecha (d = 1) o a la izquierda (d = -1).
    function pr(ctx, w, ox, oy, d, dx, dy, ww, hh, col) {
        br(ctx, w, d > 0 ? ox + dx : ox - dx - ww, oy + dy, ww, hh, col);
    }
    function bel(ctx, w, cx, cy, rx, ry, col) {
        ell(ctx, w.hx + cx * w.u, cy * w.u, Math.max(0.5, rx * w.u), Math.max(0.5, ry * w.u), col);
    }
    function bdi(ctx, w, cx, cy, r, col) {
        disc(ctx, w.hx + cx * w.u, cy * w.u, Math.max(0.5, r * w.u), col);
    }

    // Línea entera (Bresenham) con grosor, centrada en el trazo.
    function lineaPix(ctx, x0, y0, x1, y1, col, g) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        g = Math.max(1, Math.round(g || 1));
        var o = Math.floor((g - 1) / 2);
        ctx.fillStyle = col;
        var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
        for (var n = 0; n < 900; n++) {
            ctx.fillRect(x0 - o, y0 - o, g, g);
            if (x0 === x1 && y0 === y1) break;
            var e2 = err * 2;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }
    function bln(ctx, w, x0, y0, x1, y1, g, col) {
        lineaPix(ctx, w.hx + x0 * w.u, y0 * w.u, w.hx + x1 * w.u, y1 * w.u, col, Math.max(1, Math.round((g || 1) * w.u)));
    }

    // Tono interior: luz fresca de la ventana de día; penumbra azulada de noche, entibiada por
    // lámparas y fuego (calidez 0..1).
    function colorCuarto(c, P, calidez) {
        var n = nk(P);
        var dia = mix(c, mix(c, P.hor, 0.14), (1 - n) * 0.4);
        var penumbra = mix(mul(c, 0.38), [36, 30, 52], 0.32);
        var base = mix(dia, penumbra, n * 0.86);
        if (P.rain > 0.1 && n < 0.6) base = mix(base, [92, 98, 120], P.rain * 0.14 * (1 - n));
        if (calidez > 0) base = mix(base, mul(mix(c, [255, 196, 126], 0.45), 1.04), clamp(calidez, 0, 0.8));
        return base;
    }
    function CC(c, P, cal) { return css(colorCuarto(c, P, cal || 0)); }
    function CL(c, P) { return css(lit(c, P)); }

    // Ventanas lejanas encendidas con el mismo ritmo pausado de la ciudad.
    function winOn(id, t, occ) {
        return occ > 0 && hash2(id, Math.floor((t + id * 37) / (70 + (id % 11) * 35))) < occ;
    }

    // Fuente 3x5 para relojes.
    var FONT = {
        "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
        "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"],
        "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"],
        "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"],
        "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"],
        ":": ["0", "1", "0", "1", "0"]
    };
    function textoBase(ctx, w, s, x, y, col) {
        var cx = x;
        for (var i = 0; i < s.length; i++) {
            var g = FONT[s.charAt(i)];
            if (g) for (var r = 0; r < 5; r++) for (var c = 0; c < g[r].length; c++)
                if (g[r].charAt(c) === "1") br(ctx, w, cx + c, y + r, 1, 1, col);
            cx += g ? g[0].length + 1 : 4;
        }
    }
    function horaTexto(hour) {
        var h = Math.floor(hour) % 24, m = Math.floor((hour - Math.floor(hour)) * 60);
        if (OPT.clock12) h = h % 12 || 12;
        return (h < 10 ? (OPT.clock12 ? " " : "0") : "") + h + ":" + (m < 10 ? "0" : "") + m;
    }

    // Halos de luz en escalones (alfa fija por anillo, sin degradado continuo).
    function halo(ctx, w, cx, cy, r, col, a) {
        if (a <= 0.005 || r < 1) return;
        var pasos = [1, 0.66, 0.36];
        ctx.fillStyle = col;
        for (var i = 0; i < pasos.length; i++) {
            ctx.globalAlpha = clamp(a * 0.34, 0, 0.5);
            disc(ctx, w.hx + cx * w.u, cy * w.u, Math.max(1, r * pasos[i] * w.u), col);
        }
        ctx.globalAlpha = 1;
    }
    function haloE(ctx, w, cx, cy, rx, ry, col, a) {
        if (a <= 0.005) return;
        var pasos = [1, 0.64, 0.34];
        for (var i = 0; i < pasos.length; i++) {
            ctx.globalAlpha = clamp(a * 0.34, 0, 0.5);
            ell(ctx, w.hx + cx * w.u, cy * w.u, Math.max(1, rx * pasos[i] * w.u), Math.max(1, ry * pasos[i] * w.u), col);
        }
        ctx.globalAlpha = 1;
    }
    // Cono de lámpara en dos trapecios de alfa fija (bordes duros).
    function cono(ctx, w, xc, y0, a0, y1, a1, col, a) {
        if (a <= 0.005 || y1 <= y0) return;
        ctx.fillStyle = col;
        var Y0 = by(w, y0), Y1 = by(w, y1);
        for (var k = 0; k < 2; k++) {
            ctx.globalAlpha = clamp(a * (k ? 0.5 : 0.3), 0, 0.4);
            var sh = k ? 0.6 : 1;
            for (var py = Y0; py < Y1; py++) {
                var f = (py - Y0) / Math.max(1, Y1 - Y0);
                var hw = (a0 + (a1 - a0) * f) * 0.5 * sh * w.u;
                var cx = w.hx + xc * w.u;
                ctx.fillRect(Math.round(cx - hw), py, Math.max(1, Math.round(cx + hw) - Math.round(cx - hw)), 1);
            }
        }
        ctx.globalAlpha = 1;
    }

    // Estructura mínima con todas las listas que recorre scene.js.
    function mundoBase(W, H, opts, id) {
        var w = {
            W: W, H: H, opts: opts || {}, scene: id,
            windows: [], antennas: [], signs: [], tvs: [], leds: [], screens: [], ads: [], bigAds: [], refl: [],
            layers: [[], [], []], lamps: [], benches: [], trees: [], hedge: [], critters: [],
            noWater: true, noBoats: true, noGulls: true, crowd: 0
        };
        w.u = H / 270;
        w.hx = Math.round(W / 2);
        w.hero = w.hx;
        w.halfB = W / 2 / w.u;            // medio ancho visible en pixeles base (240 en 16:9)
        w.vents = [];
        w.flot = [];
        w.yPisoB = 186;                     // línea pared-piso en y base
        w.yP = w.ground = by(w, 186);
        return w;
    }

    // ======================================================================================
    // 2. Ventanas: recorte del exterior, clima en el vidrio y efectos del motor
    // ======================================================================================

    // b: {x0, x1, y0, y1} en base; arcH = altura del arco; mx = parteluces verticales (x base) de
    // grosor mg; my = travesaños (y base).
    function agregarVentana(w, b) {
        var V = { b: b, x0: bx(w, b.x0), x1: bx(w, b.x1) - 1, y0: by(w, b.y0), y1: by(w, b.y1) - 1 };
        if (b.arcH) {
            V.topY = [];
            var cx = (V.x0 + V.x1) / 2, rx = Math.max(1, (V.x1 - V.x0) / 2), hA = by(w, b.arcH);
            for (var x = V.x0; x <= V.x1; x++) {
                var dx = (x - cx) / rx;
                V.topY.push(Math.round(V.y0 + hA * (1 - Math.sqrt(Math.max(0, 1 - dx * dx)))));
            }
        }
        V.mull = [];
        var mg = b.mg || 2;
        (b.mx || []).forEach(function (xm) { V.mull.push([bx(w, xm), bx(w, xm + mg) - 1]); });
        w.vents.push(V);
        return V;
    }
    function ventanaEn(w, x) {
        for (var i = 0; i < w.vents.length; i++) { var V = w.vents[i]; if (x >= V.x0 && x <= V.x1) return V; }
        return null;
    }
    function topeV(V, x) { return V.topY ? V.topY[clamp(Math.round(x), V.x0, V.x1) - V.x0] : V.y0; }
    function enCristal(w, x, y, m) {
        m = m || 0;
        var V = ventanaEn(w, x);
        if (!V || x < V.x0 + m || x > V.x1 - m) return false;
        return y >= topeV(V, x) + m && y <= V.y1 - m;
    }
    // Rectángulo (pixeles reales) recortado a los cristales.
    function rectV(ctx, w, x, y, rw, rh, col) {
        x = Math.round(x); y = Math.round(y); rw = Math.round(rw); rh = Math.round(rh);
        ctx.fillStyle = col;
        for (var i = 0; i < w.vents.length; i++) {
            var V = w.vents[i];
            var x0 = Math.max(V.x0, x), x1 = Math.min(V.x1 + 1, x + rw);
            if (x1 <= x0) continue;
            var y1 = Math.min(V.y1 + 1, y + rh);
            if (!V.topY) {
                var y0 = Math.max(V.y0, y);
                if (y1 > y0) ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
            } else {
                for (var cx = x0; cx < x1; cx++) {
                    var yy = Math.max(V.topY[cx - V.x0], y);
                    if (y1 > yy) ctx.fillRect(cx, yy, 1, y1 - yy);
                }
            }
        }
    }
    function brV(ctx, w, x, y, ww, hh, col) {
        var x0 = bx(w, x), y0 = by(w, y);
        rectV(ctx, w, x0, y0, Math.max(1, bx(w, x + ww) - x0), Math.max(1, by(w, y + hh) - y0), col);
    }
    // Solo donde se ve cielo (arriba de la silueta exterior w.sky).
    function rectCielo(ctx, w, x, y, rw, rh, col) {
        x = Math.round(x); y = Math.round(y);
        ctx.fillStyle = col;
        for (var cx = Math.max(0, x); cx < Math.min(w.W, x + rw); cx++) {
            var V = ventanaEn(w, cx);
            if (!V) continue;
            var y0 = Math.max(y, topeV(V, cx)), y1 = Math.min(y + rh, w.sky[cx]);
            if (y1 > y0) ctx.fillRect(cx, y0, 1, y1 - y0);
        }
    }
    function elV(ctx, w, cx, cy, rx, ry, col) {
        // Elipse base recortada a los cristales (copas de árboles, arbustos).
        var n = Math.floor(ry * w.u), RX = rx * w.u, RY = ry * w.u + 0.5, CX = w.hx + cx * w.u, CY = cy * w.u;
        for (var dy = -n; dy <= n; dy++) {
            var hw = Math.floor(RX * Math.sqrt(Math.max(0, 1 - dy * dy / (RY * RY))));
            rectV(ctx, w, Math.round(CX) - hw, Math.round(CY) + dy, hw * 2 + 1, 1, col);
        }
    }

    // Columna x sobre un parteluz (para que la lluvia del motor no caiga encima del marco).
    function enParteluz(V, x) {
        for (var i = 0; i < V.mull.length; i++) if (x >= V.mull[i][0] - 1 && x <= V.mull[i][1] + 1) return V.mull[i];
        return null;
    }

    // Silueta del exterior: sky[x] = tope de lo que tapa el cielo en esa columna (0 fuera de ventanas).
    function iniciarCielo(w) {
        w.sky = [];
        for (var x = 0; x < w.W; x++) {
            var V = ventanaEn(w, x);
            w.sky.push(V ? V.y1 : 0);
        }
    }
    function subirCielo(w, x0, x1, top) {
        for (var x = Math.max(0, Math.round(x0)); x < Math.min(w.W, Math.round(x1)); x++)
            if (w.sky[x] > 0 && top < w.sky[x]) w.sky[x] = Math.max(top, topeV(ventanaEn(w, x), x));
    }

    // Gotas que resbalan en el vidrio cuando llueve.
    function iniciarGotas(w, R) {
        w.gotas = [];
        for (var i = 0; i < w.vents.length; i++) {
            var V = w.vents[i], n = Math.max(6, Math.round((V.x1 - V.x0) / (7 * w.u)));
            for (var k = 0; k < n; k++) {
                var gx = V.x0 + 2 + R() * Math.max(2, V.x1 - V.x0 - 4);
                w.gotas.push({ v: i, x: gx, y: topeV(V, gx) + R() * (V.y1 - topeV(V, gx)), vel: 3 + R() * 8, pausa: R() * 2, l: R() < 0.4 ? 3 : 2 });
            }
        }
    }
    function pasoGotas(w, dt) {
        if (!w.gotas || w.rain <= 0.05 || w.snow) return;
        var R = Math.random;
        for (var i = 0; i < w.gotas.length; i++) {
            var g = w.gotas[i], V = w.vents[g.v];
            if (g.pausa > 0) { g.pausa -= dt; g.y += g.vel * 0.08 * dt * w.u; }
            else {
                g.y += g.vel * (0.6 + w.rain) * dt * w.u;
                g.x += Math.sin(g.y * 0.3 + i) * 0.8 * dt;
                if (R() < 0.4 * dt) g.pausa = 0.3 + R();
            }
            if (g.y > V.y1 - 2) {
                g.x = V.x0 + 2 + R() * Math.max(2, V.x1 - V.x0 - 4);
                g.y = topeV(V, g.x) + 1 + R() * 6 * w.u;
                g.vel = 3 + R() * 9;
            }
        }
    }
    function dibujarGotas(ctx, w, P) {
        if (!w.gotas || w.rain <= 0.05 || w.snow) return;
        var n = Math.round(w.gotas.length * clamp(w.rain * 1.2, 0.25, 1));
        var cE = css(mix(P.cl, [196, 220, 250], 0.5)), cB = css(mix([246, 250, 255], P.hor, 0.15));
        var L = Math.max(1, Math.round(w.u));
        for (var i = 0; i < n; i++) {
            var g = w.gotas[i], gx = Math.round(g.x), gy = Math.round(g.y);
            var V = w.vents[g.v];
            if (gx < V.x0 + 1 || gx > V.x1 - 1 || gy < topeV(V, gx) + g.l * L || enParteluz(V, gx)) continue;
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = cE;
            ctx.fillRect(gx, gy - g.l * L, L, g.l * L);
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = cB;
            ctx.fillRect(gx, gy, L, L);
        }
        ctx.globalAlpha = 1;
    }

    // Nieve acumulada en el alféizar exterior y escarcha en las esquinas del vidrio.
    function dibujarNieveVentanas(ctx, w, P) {
        var niv = w.snow && w.rain > 0.1 ? Math.max(0.4, w.snowCover || 0) : (w.snowCover || 0);
        if (niv <= 0.06) return;
        var cN = css(lit([240, 244, 252], P)), cS = css(lit([196, 208, 230], P));
        for (var i = 0; i < w.vents.length; i++) {
            var V = w.vents[i], g = Math.max(1, Math.round((1 + niv * 3) * w.u));
            for (var x = V.x0; x <= V.x1; x++) {
                var h = Math.max(1, Math.round(g * (0.6 + 0.4 * Math.sin(x * 0.21 / w.u) + hash2(x, 91) * 0.35)));
                ctx.fillStyle = cN;
                ctx.fillRect(x, V.y1 - h + 1, 1, h);
                ctx.fillStyle = cS;
                ctx.fillRect(x, V.y1, 1, 1);
            }
            // Escarcha: triángulos tramados en las esquinas de abajo.
            ctx.globalAlpha = clamp(niv * 0.6, 0, 0.55);
            ctx.fillStyle = cN;
            var tam = Math.round(10 * w.u * niv + 3);
            for (var dx = 0; dx < tam; dx++) for (var dy = 0; dy < tam - dx; dy++) {
                if ((dx + dy) % 2) continue;
                if (enCristal(w, V.x0 + dx, V.y1 - dy, 0)) ctx.fillRect(V.x0 + dx, V.y1 - dy, 1, 1);
                if (enCristal(w, V.x1 - dx, V.y1 - dy, 0)) ctx.fillRect(V.x1 - dx, V.y1 - dy, 1, 1);
            }
            ctx.globalAlpha = 1;
        }
    }

    // Reflejo del vidrio: dos diagonales tenues y nítidas por hoja (fijo).
    function reflejosVidrio(ctx, w, P) {
        ctx.fillStyle = "#ffffff";
        for (var i = 0; i < w.vents.length; i++) {
            var V = w.vents[i], ancho = V.x1 - V.x0, alto = V.y1 - V.y0;
            ctx.globalAlpha = 0.07 + 0.04 * (1 - nk(P));
            for (var k = 0; k < 3; k++) {
                var x0 = V.x0 + Math.round(ancho * (0.12 + k * 0.33)), g = Math.round((k === 1 ? 3 : 2) * w.u);
                for (var d = 0; d < alto * 0.5; d++) {
                    var px = x0 + Math.round(d * 0.8), py = V.y1 - Math.round(alto * 0.15) - d;
                    if (enCristal(w, px, py, 1) && enCristal(w, px + g, py, 1)) ctx.fillRect(px, py, g, 1);
                }
            }
        }
        ctx.globalAlpha = 1;
    }

    // Mancha de sol (o de luna) en el piso: la forma de la ventana proyectada, con la sombra de
    // sus travesaños, en un solo tono de alfa fija y borde tramado.
    function parcheLuz(ctx, w, P) {
        var velo = Math.max(P.rain, (P.overcast || 0) * 0.85);
        if (velo > 0.5 || P.fog > 0.5) return;
        var sol = sunPos(w, P.hour), luna = sol ? null : moonPos(w, P.hour);
        var f = sol || luna;
        if (!f) return;
        var k = (1 - velo * 1.6) * (1 - P.fog);
        var a = sol ? (0.12 + 0.1 * sol.low) * k : 0.045 * nk(P) * k;
        if (a < 0.02) return;
        var col = sol ? css(mix([255, 244, 206], [255, 178, 112], clamp(sol.low * 1.2, 0, 1))) : "#bcd0ff";
        var bajo = sol ? sol.low : 0.6;
        for (var i = 0; i < w.vents.length; i++) {
            var V = w.vents[i], B = V.b;
            var y0 = w.yPisoB + 3, prof = Math.round((B.y1 - B.y0) * (0.18 + 0.42 * bajo));
            var cxV = (V.x0 + V.x1) / 2;
            var sesgo = clamp((cxV - f.x) / w.W, -0.6, 0.6) * 1.6;       // pixeles base por fila
            var travs = B.my || [];
            for (var r = 0; r < prof; r++) {
                var fy = r / prof;                     // 0 = pie de la ventana, 1 = dintel
                var yb = B.y1 - fy * (B.y1 - B.y0);
                var enTrav = false;
                for (var q = 0; q < travs.length; q++) if (Math.abs(yb - travs[q]) < 1.6) enTrav = true;
                if (enTrav) continue;
                var off = r * sesgo, x0 = B.x0 + 2 + off, x1 = B.x1 - 2 + off;
                ctx.globalAlpha = clamp(a, 0, 0.3);
                var py = by(w, y0 + r), ph = Math.max(1, by(w, y0 + r + 1) - py);
                var X0 = bx(w, x0), X1 = bx(w, x1);
                // Tramos sin parteluces; el borde (dos pixeles a cada lado, primera y última fila) va tramado.
                ctx.fillStyle = col;
                var bordeFila = r === 0 || r === prof - 1, ini = -1;
                for (var xx = X0; xx <= X1; xx++) {
                    var libre = xx < X1 && !(V.mull.length && enParteluzProy(V, w, xx - Math.round(off * w.u)));
                    if (libre && ini < 0) ini = xx;
                    if ((!libre || xx === X1) && ini >= 0) {
                        var fin = xx;
                        if (bordeFila) { for (var q2 = ini; q2 < fin; q2++) if ((q2 + py) % 2 === 0) ctx.fillRect(q2, py, 1, ph); }
                        else {
                            for (var q3 = ini; q3 < Math.min(fin, X0 + 2); q3++) if ((q3 + py) % 2 === 0) ctx.fillRect(q3, py, 1, ph);
                            for (var q4 = Math.max(ini, X1 - 2); q4 < fin; q4++) if ((q4 + py) % 2 === 0) ctx.fillRect(q4, py, 1, ph);
                            var a0 = Math.max(ini, X0 + 2), a1 = Math.min(fin, X1 - 2);
                            if (a1 > a0) ctx.fillRect(a0, py, a1 - a0, ph);
                        }
                        ini = -1;
                    }
                }
            }
        }
        ctx.globalAlpha = 1;
    }
    function enParteluzProy(V, w, x) {
        for (var i = 0; i < V.mull.length; i++) if (x >= V.mull[i][0] - 1 && x <= V.mull[i][1] + 1) return true;
        return false;
    }

    // Confina al hueco de las ventanas lo que el motor común dibuja afuera (lluvia, estrellas fugaces,
    // relámpagos, fuegos artificiales) y apaga lo que no cabe en un interior (gente, autos, palomas,
    // relojes voladores). Se llama al final de cada step.
    function recortarExterior(w) {
        var R = Math.random, i, j, nV = w.vents.length;
        w.people.length = 0; w.timers.person = 1e9;
        w.pigeons.length = 0; w.timers.pigeon = 1e9;
        w.odd.length = 0; w.timers.odd = 1e9;
        w.gulls.length = 0; w.timers.gull = 1e9;
        w.boats.length = 0; w.timers.boat = 1e9;
        w.cars.length = 0; w.timers.car = 1e9;
        w.planes.length = 0; w.timers.plane = 1e9;
        w.balloons.length = 0; w.timers.balloon = 1e9;
        w.flyer = null; w.timers.flyer = 1e9;
        w.jets = null;
        w.timers.flock = 1e9;

        function dentro(x, y, m) { return enCristal(w, x, y, m); }
        function alAzar() { return w.vents[Math.floor(R() * nV)]; }

        for (i = w.flocks.length - 1; i >= 0; i--) {
            var fl = w.flocks[i];
            for (j = fl.birds.length - 1; j >= 0; j--) {
                var bxx = fl.x + fl.birds[j].dx, byy = fl.y + fl.birds[j].dy;
                if (!dentro(bxx, byy, 3) || byy >= w.sky[clamp(Math.round(bxx), 0, w.W - 1)] - 1) fl.birds.splice(j, 1);
            }
            if (!fl.birds.length) w.flocks.splice(i, 1);
        }
        for (i = w.meteors.length - 1; i >= 0; i--) {
            var m = w.meteors[i];
            if (!ventanaEn(w, m.x)) { var Vm = alAzar(); m.x = Vm.x0 + 4 + R() * Math.max(4, Vm.x1 - Vm.x0 - 8); }
            var Vq = ventanaEn(w, m.x);
            if (m.y < topeV(Vq, m.x) + 2) m.y = topeV(Vq, m.x) + 2 + R() * 6;
            if (m.y > Vq.y1) w.meteors.splice(i, 1);
        }
        for (i = 0; i < w.sats.length; i++) {
            var s = w.sats[i], Vs = ventanaEn(w, s.x) || w.vents[0];
            if (s.y < Vs.y0 + 3) s.y = Vs.y0 + 4;
        }
        for (i = 0; i < w.rockets.length; i++) {
            var rk = w.rockets[i];
            if (!ventanaEn(w, rk.x)) { var Vr = alAzar(); rk.x = Vr.x0 + 8 + R() * Math.max(4, Vr.x1 - Vr.x0 - 16); }
            var Vk = ventanaEn(w, rk.x);
            if (rk.ty < topeV(Vk, rk.x) + 8) rk.ty = topeV(Vk, rk.x) + 8;
        }
        for (i = w.sparks.length - 1; i >= 0; i--) {
            var sp = w.sparks[i];
            if (!dentro(sp.x, sp.y, 2)) w.sparks.splice(i, 1);
        }
        if (w.bolt && w.bolt.pts && w.bolt.pts.length) {
            if (!w.bolt.movido) {
                var Vb = alAzar(), x0 = w.bolt.pts[0][0];
                var dest = Vb.x0 + 6 + R() * Math.max(4, Vb.x1 - Vb.x0 - 12), dx = dest - x0;
                for (i = 0; i < w.bolt.pts.length; i++) w.bolt.pts[i][0] += dx;
                for (i = 0; i < w.bolt.branch.length; i++) w.bolt.branch[i][0] += dx;
                w.bolt.movido = true;
            }
            w.bolt.pts = w.bolt.pts.filter(function (p) { return dentro(p[0], p[1], 1); });
            w.bolt.branch = w.bolt.branch.filter(function (p) { return dentro(p[0], p[1], 1); });
        }

        // Lluvia y nieve: densidad según el área de vidrio, siempre dentro del cristal y fuera de
        // los parteluces; el chapoteo cae en el alféizar.
        var area = 0;
        for (i = 0; i < nV; i++) area += (w.vents[i].x1 - w.vents[i].x0) * (w.vents[i].y1 - w.vents[i].y0);
        var maxG = Math.round(w.drops.length * clamp(area / (w.W * w.H) * 1.6, 0.15, 0.8));
        if (w.drops.length > maxG && w.rain > 0) w.drops.length = maxG;
        for (i = 0; i < w.drops.length; i++) {
            var dp = w.drops[i], V = ventanaEn(w, dp.x);
            if (!V || dp.x < V.x0 + 1 || dp.x > V.x1 - 1) {
                V = w.vents[i % nV];
                dp.x = V.x0 + 2 + ((Math.abs(dp.x) * 13.37 + i * 7.1) % Math.max(4, V.x1 - V.x0 - 4));
            }
            var mm = enParteluz(V, dp.x);
            if (mm) dp.x = mm[1] + 2 + (i % 3);
            if (dp.x > V.x1 - 1) dp.x = V.x0 + 2;
            dp.floor = V.y1 - 1;
            var techo = topeV(V, dp.x) + 1;
            if (dp.y < techo) dp.y = techo + R() * 6;
            else if (dp.y > V.y1 - (dp.snow ? 2 : 4)) {
                if (!dp.snow && w.splashes.length < 24) w.splashes.push({ x: dp.x, y: V.y1 - 1, life: 0.2 });
                dp.y = techo + R() * 4;
            }
        }
        for (i = w.splashes.length - 1; i >= 0; i--) {
            var sp2 = w.splashes[i];
            if (!ventanaEn(w, sp2.x)) w.splashes.splice(i, 1);
        }
    }

    // ======================================================================================
    // 3. Texturas de cuarto: piso, paredes, zócalo, tapetes, plantas
    // ======================================================================================

    // Piso de duela: tablones que se ensanchan hacia el frente, vetas y juntas alternadas.
    function pisoDuela(ctx, w, P, col, cal) {
        var W = w.W, H = w.H, y = by(w, w.yPisoB), fila = 0;
        while (y < H) {
            var hT = Math.max(2, Math.round((3 + fila * 0.55) * w.u));
            var paso = Math.max(10, Math.round((26 + fila * 5) * w.u)), des = (fila * 37) % paso;
            for (var x = -des, k = 0; x < W; x += paso, k++) {
                var v = (hash2(k + fila * 13, fila * 7 + 3) - 0.5) * 0.16;
                rect(ctx, x, y, paso, Math.min(hT, H - y), CC(mul(col, 1 + v - fila * 0.006), P, cal));
                rect(ctx, x, y, 1, Math.min(hT, H - y), CC(mul(col, 0.7), P, cal * 0.5));
                // Veta: un trazo corto más oscuro.
                if (hash2(k, fila) < 0.5 && hT > 3) rect(ctx, x + Math.round(paso * 0.3), y + Math.round(hT * 0.5), Math.round(paso * 0.25), 1, CC(mul(col, 0.86), P, cal));
            }
            rect(ctx, 0, y, W, 1, CC(mul(col, 0.72), P, cal * 0.5));
            y += hT;
            fila++;
        }
        rect(ctx, 0, by(w, w.yPisoB), W, Math.max(1, Math.round(w.u)), CC(mul(col, 0.55), P, 0));
    }

    // Pared de ladrillo visto en el rango x base [x0, x1), y base [y0, y1).
    function paredLadrillo(ctx, w, P, x0, x1, y0, y1, col, cal) {
        if (x1 <= x0 || y1 <= y0) return;
        br(ctx, w, x0, y0, x1 - x0, y1 - y0, CC(mul(col, 0.74), P, cal * 0.7));   // junta
        // Hiladas alineadas a una cuadrícula absoluta: varias regiones empatan entre sí.
        var fila = Math.floor(y0 / 4);
        for (var y = fila * 4; y < y1; y += 4, fila++) {
            var off = (fila % 2) * 5;
            var ya = Math.max(y0, y), yb = Math.min(y1, y + 3);
            if (yb <= ya) continue;
            for (var x = Math.floor((x0 + off) / 10) * 10 - off; x < x1; x += 10) {
                var xa = Math.max(x0, x), xb = Math.min(x1, x + 9);
                if (xb <= xa) continue;
                var h = hash2(Math.floor(x + 1000), fila * 31);
                var c = h < 0.18 ? mix(col, [236, 186, 150], 0.2) : (h < 0.34 ? mul(col, 0.86) : (h > 0.94 ? mix(col, [120, 110, 110], 0.35) : col));
                br(ctx, w, xa, ya, xb - xa, yb - ya, CC(c, P, cal));
                if (h > 0.5 && h < 0.6 && ya === y) br(ctx, w, xa + 1, y, Math.min(3, xb - xa - 1), 1, CC(mix(c, [255, 230, 200], 0.18), P, cal));
            }
        }
    }

    // Zócalo de madera sobre la línea del piso.
    function zocalo(ctx, w, P, x0, x1, col, cal, alto) {
        var yb = w.yPisoB, h = alto || 6;
        br(ctx, w, x0, yb - h, x1 - x0, h, CC(col, P, cal));
        br(ctx, w, x0, yb - h, x1 - x0, 1, CC(mix(col, [255, 250, 240], 0.28), P, cal));
        br(ctx, w, x0, yb - 1, x1 - x0, 1, CC(mul(col, 0.7), P, cal));
    }

    // Tapete en perspectiva (trapecio) con orilla, franjas y flecos.
    function tapete(ctx, w, P, cx, y0, y1, anchoAtras, anchoFrente, cols, cal, tipo) {
        var Y0 = by(w, y0), Y1 = by(w, y1);
        for (var py = Y0; py < Y1; py++) {
            var f = (py - Y0) / Math.max(1, Y1 - Y0), fb = (ay(w, py) - y0) / Math.max(1, y1 - y0);
            var hw = (anchoAtras + (anchoFrente - anchoAtras) * f) * 0.5;
            var X0 = bx(w, cx - hw), X1 = bx(w, cx + hw);
            var c = cols[0];
            var borde = fb < 0.1 || fb > 0.9;
            if (!borde) {
                if (tipo === "rayas") c = Math.floor(fb * 9) % 2 ? cols[1] : cols[2];
                else if (tipo === "redondo") c = Math.abs(fb - 0.5) < 0.18 ? cols[2] : cols[1];
                else c = Math.floor(fb * 6) % 3 === 1 ? cols[2] : cols[1];
            }
            ctx.fillStyle = CC(c, P, cal);
            ctx.fillRect(X0, py, X1 - X0, 1);
            if (!borde) {
                ctx.fillStyle = CC(cols[0], P, cal);
                var ob = Math.max(1, Math.round(3 * w.u * (0.7 + f * 0.4)));
                ctx.fillRect(X0, py, ob, 1);
                ctx.fillRect(X1 - ob, py, ob, 1);
                // Rombos en el centro.
                if (tipo !== "redondo" && tipo !== "rayas") {
                    var cxp = bx(w, cx), rr = Math.round(Math.abs(fb - 0.5) * (X1 - X0) * 0.5);
                    ctx.fillStyle = CC(cols[3] || cols[0], P, cal);
                    ctx.fillRect(cxp - rr - 1, py, 2, 1);
                    ctx.fillRect(cxp + rr - 1, py, 2, 1);
                }
            }
        }
        // Flecos en el frente.
        var cF = CC(mix(cols[1], [250, 240, 220], 0.5), P, cal);
        var hwF = anchoFrente * 0.5;
        for (var xx = cx - hwF + 1; xx < cx + hwF - 1; xx += 2) br(ctx, w, xx, y1, 1, 2, cF);
    }

    // Tapete ovalado en anillos de color con flecos.
    function tapeteOval(ctx, w, P, cx, cy, rx, ry, cols, cal) {
        for (var i = 0; i < 4; i++) {
            var f = 1 - i * 0.2;
            bel(ctx, w, cx, cy, rx * f, ry * f, CC(cols[i % cols.length], P, cal));
        }
        var cF = CC(mix(cols[1], [250, 240, 220], 0.4), P, cal);
        for (var a = 0; a < 40; a++) {
            var an = a / 40 * Math.PI * 2;
            br(ctx, w, cx + Math.cos(an) * (rx + 1), cy + Math.sin(an) * (ry + 1), 1, 1, cF);
        }
    }

    // Deja transparente el hueco de los cristales (para pintar el exterior después de la pared).
    function limpiarCristal(ctx, w) {
        for (var i = 0; i < w.vents.length; i++) {
            var V = w.vents[i];
            if (!V.topY) ctx.clearRect(V.x0, V.y0, V.x1 - V.x0 + 1, V.y1 - V.y0 + 1);
            else for (var x = V.x0; x <= V.x1; x++) ctx.clearRect(x, V.topY[x - V.x0], 1, V.y1 - V.topY[x - V.x0] + 1);
        }
    }

    // Vapor de una taza: pixeles que suben y se desvanecen en escalones.
    function vapor(ctx, w, x, y, P, t, fuerte, semilla) {
        var n = fuerte ? 8 : 4, col = css(mix(lit([236, 238, 244], P), [255, 246, 232], nk(P) * 0.4));
        ctx.fillStyle = col;
        for (var k = 0; k < n; k++) {
            var fase = (t * 0.45 + k / n + (semilla || 0) * 0.17) % 1;
            var dx = Math.round(Math.sin(t * 2 + fase * 5 + k) * 1.6 * fase * w.u);
            var dy = Math.round(fase * (fuerte ? 18 : 10) * w.u);
            ctx.globalAlpha = fase < 0.5 ? 0.55 : 0.28;
            ctx.fillRect(bx(w, x) + dx, by(w, y) - dy, Math.max(1, Math.round(w.u)), Math.max(1, Math.round(w.u)));
        }
        ctx.globalAlpha = 1;
    }

    // Planta en maceta (base en x, y; escala e). tipos: monstera, ficus, helecho, sanse, cactus, pothos.
    // vaiven desplaza las puntas (para la brisa o un toque).
    function planta(ctx, w, P, x, y, e, tipo, colMaceta, cal, vaiven) {
        var sw = vaiven || 0;
        var hoja = colorCuarto([70, 140, 84], P, cal * 0.7);
        var cH = css(hoja), cHD = css(mul(hoja, 0.7)), cHL = css(mix(hoja, [200, 240, 150], 0.3));
        var cT = css(mul(hoja, 0.6));
        var mac = colorCuarto(colMaceta || [190, 104, 72], P, cal);
        var cM = css(mac), cML = css(mix(mac, [255, 246, 230], 0.2)), cMD = css(mul(mac, 0.74));
        var i;
        if (tipo === "monstera" || tipo === "ficus") {
            var tallos = tipo === "monstera"
                ? [[-11, -30, 5], [-4, -40, 6], [6, -36, 6], [12, -26, 5], [0, -24, 5], [-8, -19, 4], [9, -17, 4]]
                : [[0, -44, 4], [-6, -38, 4], [6, -36, 4], [-4, -30, 4], [5, -27, 4], [-6, -22, 4], [4, -20, 4], [0, -33, 4]];
            if (tipo === "ficus") bln(ctx, w, x, y - 8 * e, x, y - 42 * e, 1.6 * e, cT);
            for (i = 0; i < tallos.length; i++) {
                var T = tallos[i], tx = x + (T[0] + sw * (0.6 + i * 0.12)) * e, ty = y + T[1] * e;
                if (tipo === "monstera") bln(ctx, w, x + T[0] * 0.15 * e, y - 9 * e, tx, ty + 2 * e, 0.9 * e, cHD);
                var r = T[2] * e;
                bel(ctx, w, tx, ty, r * (tipo === "monstera" ? 1.15 : 0.75), r * (tipo === "monstera" ? 0.8 : 1), i % 2 ? cH : cHD);
                bel(ctx, w, tx - r * 0.25, ty - r * 0.25, r * 0.6, r * 0.45, cHL);
                if (tipo === "monstera") {
                    br(ctx, w, tx + r * 0.2, ty - r * 0.15, Math.max(1, r * 0.5), 1, cHD);
                    br(ctx, w, tx - r * 0.7, ty + r * 0.1, Math.max(1, r * 0.4), 1, cHD);
                } else bln(ctx, w, tx, ty - r * 0.6, tx, ty + r * 0.6, 0.5, cHD);
            }
            br(ctx, w, x - 9 * e, y - 11 * e, 18 * e, 3 * e, cML);
            br(ctx, w, x - 8 * e, y - 8 * e, 16 * e, 8 * e, cM);
            br(ctx, w, x + 3 * e, y - 8 * e, 4 * e, 8 * e, cMD);
            br(ctx, w, x - 7 * e, y - 6 * e, 1 * e, 4 * e, cML);
        } else if (tipo === "sanse") {
            for (i = -3; i <= 3; i++) {
                var h = 14 + ((i * 7 + 21) % 5) * 2.4;
                var sx = x + i * 1.6 * e + sw * 0.3 * (i + 3) / 6;
                br(ctx, w, sx, y - (6 + h) * e, 1.6 * e, h * e, i % 2 ? cH : cHD);
                br(ctx, w, sx, y - (6 + h) * e, 1.6 * e, 1, CC([214, 208, 100], P, cal));
                br(ctx, w, sx, y - (6 + h * 0.6) * e, 1.6 * e, 1, cHL);
            }
            br(ctx, w, x - 6 * e, y - 7 * e, 12 * e, 2 * e, cML);
            br(ctx, w, x - 5 * e, y - 5 * e, 10 * e, 5 * e, cM);
            br(ctx, w, x + 2 * e, y - 5 * e, 3 * e, 5 * e, cMD);
        } else if (tipo === "helecho" || tipo === "pothos") {
            var nH = tipo === "helecho" ? 9 : 7;
            for (i = 0; i < nH; i++) {
                var an = -1.25 + i * (2.5 / (nH - 1));
                var L = (tipo === "helecho" ? 13 : 10) * (1 - Math.abs(an) * 0.18);
                var ex = x + Math.sin(an) * L * e + sw * 0.5, ey = y - 6 * e - Math.cos(an) * L * e * 0.8 + (Math.abs(an) > 0.9 ? 3 * e : 0);
                bln(ctx, w, x, y - 6 * e, ex, ey, 1.1 * e, i % 2 ? cH : cHD);
                bel(ctx, w, ex, ey, 1.3 * e, 1 * e, cHL);
                if (tipo === "pothos" && Math.abs(an) > 0.8) {
                    // Guías que cuelgan por fuera de la maceta.
                    for (var g = 1; g < 5; g++) bel(ctx, w, ex + Math.sign(an) * 1 * e, ey + g * 3 * e, 1.4 * e, 1.1 * e, g % 2 ? cH : cHD);
                }
            }
            br(ctx, w, x - 6 * e, y - 7 * e, 12 * e, 2 * e, cML);
            br(ctx, w, x - 5 * e, y - 5 * e, 10 * e, 5 * e, cM);
            br(ctx, w, x + 2 * e, y - 5 * e, 3 * e, 5 * e, cMD);
        } else if (tipo === "cactus") {
            br(ctx, w, x - 2 * e, y - 16 * e, 4 * e, 12 * e, cH);
            br(ctx, w, x + 1 * e, y - 16 * e, 1 * e, 12 * e, cHD);
            br(ctx, w, x - 5 * e, y - 12 * e, 2 * e, 5 * e, cH);
            br(ctx, w, x - 5 * e, y - 8 * e, 3 * e, 2 * e, cH);
            br(ctx, w, x + 3 * e, y - 14 * e, 2 * e, 4 * e, cHD);
            br(ctx, w, x - 1 * e, y - 17 * e, 2 * e, 1 * e, CC([244, 120, 150], P, cal));
            br(ctx, w, x - 4 * e, y - 5 * e, 8 * e, 5 * e, cM);
            br(ctx, w, x + 1 * e, y - 5 * e, 3 * e, 5 * e, cMD);
        } else {
            // Suculenta redonda.
            bel(ctx, w, x, y - 6 * e, 4 * e, 2.6 * e, cHD);
            bel(ctx, w, x, y - 7 * e, 2.6 * e, 1.8 * e, cH);
            br(ctx, w, x - 0.5 * e, y - 9 * e, 1 * e, 1 * e, cHL);
            br(ctx, w, x - 3.5 * e, y - 4 * e, 7 * e, 4 * e, cM);
            br(ctx, w, x + 1 * e, y - 4 * e, 2.5 * e, 4 * e, cMD);
        }
    }

    // Guía colgante de pothos que se mece (ambient).
    function guiaColgante(ctx, w, P, x, y, largo, cal, t, sem) {
        var hoja = colorCuarto([70, 148, 88], P, cal * 0.6);
        var cH = css(hoja), cHD = css(mul(hoja, 0.72)), cT = css(mul(hoja, 0.62));
        var px = x, py = y, n = Math.max(2, Math.round(largo / 3));
        for (var i = 0; i < n; i++) {
            var f = (i + 1) / n;
            var nx = x + Math.sin(sem * 3 + i * 0.9) * 1.2 + Math.sin(t * 0.9 + sem) * f * 1.4;
            var ny = y + (i + 1) * 3;
            bln(ctx, w, px, py, nx, ny, 0.6, cT);
            bel(ctx, w, nx + (i % 2 ? 1.3 : -1.3), ny, 1.4, 1.1, i % 3 ? cH : cHD);
            px = nx; py = ny;
        }
    }

    // Libros en una repisa: lista precalculada en create con rng.
    var PAL_LIBROS = [[200, 76, 72], [70, 120, 186], [222, 172, 74], [80, 150, 106], [152, 96, 166], [222, 124, 86], [232, 224, 206], [88, 152, 170], [64, 70, 92]];
    function generarRepisa(R, ancho, altoMax) {
        var it = [], x = 1;
        while (x < ancho - 2) {
            var r = R();
            if (r < 0.1 && ancho - x > 9) { it.push({ k: "planta", x: x + 3, tipo: pick(R, ["suculenta", "cactus", "pothos"]) }); x += 8; }
            else if (r < 0.17 && ancho - x > 8) { it.push({ k: "frasco", x: x, col: pick(R, PAL_LIBROS) }); x += 6; }
            else if (r < 0.24 && ancho - x > 10) {
                // Libros acostados.
                var n = ri(R, 2, 4), cols = [];
                for (var q = 0; q < n; q++) cols.push(pick(R, PAL_LIBROS));
                it.push({ k: "pila", x: x, w: ri(R, 7, 9), cols: cols }); x += 10;
            } else {
                var lw = ri(R, 2, 3), lh = ri(R, Math.max(5, altoMax - 5), altoMax);
                it.push({ k: "libro", x: x, w: lw, h: lh, col: pick(R, PAL_LIBROS), inc: R() < 0.06 });
                x += lw;
            }
        }
        return it;
    }
    function dibujarRepisa(ctx, w, P, x0, ySup, items, cal) {
        for (var i = 0; i < items.length; i++) {
            var it = items[i], x = x0 + it.x;
            if (it.k === "libro") {
                var c = CC(it.col, P, cal);
                br(ctx, w, x, ySup - it.h, it.w, it.h, c);
                br(ctx, w, x, ySup - it.h + 1, it.w, 1, CC(mix(it.col, [255, 255, 255], 0.35), P, cal));
                br(ctx, w, x, ySup - 2, it.w, 1, CC(mul(it.col, 0.7), P, cal));
                if (it.w > 2) br(ctx, w, x + it.w - 1, ySup - it.h, 1, it.h, CC(mul(it.col, 0.78), P, cal));
            } else if (it.k === "pila") {
                for (var q = 0; q < it.cols.length; q++) {
                    br(ctx, w, x + (q % 2), ySup - (q + 1) * 2, it.w - 1, 2, CC(it.cols[q], P, cal));
                    br(ctx, w, x + (q % 2), ySup - (q + 1) * 2, it.w - 1, 1, CC(mix(it.cols[q], [255, 255, 255], 0.3), P, cal));
                }
            } else if (it.k === "frasco") {
                br(ctx, w, x, ySup - 6, 4, 6, CC(mix(it.col, [230, 236, 240], 0.45), P, cal));
                br(ctx, w, x + 1, ySup - 7, 2, 1, CC([120, 90, 70], P, cal));
                br(ctx, w, x, ySup - 5, 1, 4, CC([250, 252, 255], P, cal));
            } else if (it.k === "planta") {
                planta(ctx, w, P, x, ySup, 0.55, it.tipo, [196, 110, 78], cal, 0);
            }
        }
    }

    // Cuadro en la pared con marco. tipo: paisaje, abstracto, ciudad, botanico, foto, retrato.
    function cuadro(ctx, w, P, x, y, ww, hh, tipo, cal, semilla) {
        var cMar = CC([62, 46, 40], P, cal), cPap = CC([238, 230, 214], P, cal);
        br(ctx, w, x - 1, y - 1, ww + 2, hh + 2, cMar);
        br(ctx, w, x - 1, y - 1, ww + 2, 1, CC([110, 84, 66], P, cal));
        br(ctx, w, x, y, ww, hh, cPap);
        var ix = x + 2, iy = y + 2, iw = ww - 4, ih = hh - 4;
        if (tipo === "paisaje") {
            br(ctx, w, ix, iy, iw, ih, CC([150, 190, 220], P, cal));
            br(ctx, w, ix, iy + ih * 0.55, iw, ih * 0.45, CC([96, 140, 96], P, cal));
            for (var k = 0; k < iw; k++) {
                var hm = Math.round((Math.sin(k * 0.35 + semilla) * 0.5 + 0.5) * ih * 0.3);
                br(ctx, w, ix + k, iy + ih * 0.55 - hm, 1, hm, CC([118, 126, 160], P, cal));
            }
            br(ctx, w, ix + iw * 0.7, iy + 2, 2, 2, CC([255, 230, 150], P, cal));
        } else if (tipo === "abstracto") {
            br(ctx, w, ix, iy, iw, ih, CC([232, 214, 190], P, cal));
            bdi(ctx, w, ix + iw * 0.35, iy + ih * 0.4, Math.min(iw, ih) * 0.28, CC([222, 112, 82], P, cal));
            br(ctx, w, ix + iw * 0.5, iy + ih * 0.3, iw * 0.4, ih * 0.5, CC([62, 104, 150], P, cal));
            br(ctx, w, ix + 1, iy + ih * 0.75, iw * 0.7, 2, CC([230, 178, 72], P, cal));
        } else if (tipo === "ciudad") {
            br(ctx, w, ix, iy, iw, ih, CC([238, 150, 110], P, cal));
            for (var b = 0; b < iw; b += 3) {
                var hb = Math.round(ih * (0.3 + hash2(b, semilla) * 0.5));
                br(ctx, w, ix + b, iy + ih - hb, 3, hb, CC([70, 60, 96], P, cal));
            }
        } else if (tipo === "botanico") {
            br(ctx, w, ix, iy, iw, ih, CC([244, 238, 222], P, cal));
            var cx = ix + iw / 2;
            bln(ctx, w, cx, iy + ih - 1, cx, iy + 2, 0.6, CC([80, 120, 80], P, cal));
            for (var h2 = 0; h2 < 4; h2++) {
                bel(ctx, w, cx + (h2 % 2 ? 2.4 : -2.4), iy + 4 + h2 * (ih - 6) / 4, 2.2, 1.3, CC([96, 150, 96], P, cal));
            }
        } else if (tipo === "foto") {
            br(ctx, w, ix, iy, iw, ih, CC([178, 196, 214], P, cal));
            bdi(ctx, w, ix + iw * 0.35, iy + ih * 0.45, 2, CC([230, 196, 170], P, cal));
            bdi(ctx, w, ix + iw * 0.65, iy + ih * 0.45, 2, CC([200, 150, 120], P, cal));
            br(ctx, w, ix + iw * 0.2, iy + ih * 0.65, iw * 0.6, ih * 0.35, CC([120, 110, 150], P, cal));
        } else if (tipo === "retrato") {
            br(ctx, w, ix, iy, iw, ih, CC([90, 70, 60], P, cal));
            br(ctx, w, ix, iy, iw, ih * 0.4, CC([120, 96, 80], P, cal));
            bel(ctx, w, ix + iw / 2, iy + ih * 0.38, iw * 0.2, ih * 0.16, CC([226, 190, 160], P, cal));
            bel(ctx, w, ix + iw / 2, iy + ih * 0.26, iw * 0.24, ih * 0.1, CC([70, 50, 40], P, cal));
            bel(ctx, w, ix + iw / 2, iy + ih * 0.9, iw * 0.4, ih * 0.3, CC([60, 70, 100], P, cal));
        } else {
            // Póster de música: disco con etiqueta.
            br(ctx, w, ix, iy, iw, ih, CC([40, 44, 60], P, cal));
            bdi(ctx, w, ix + iw / 2, iy + ih * 0.42, Math.min(iw, ih) * 0.34, CC([22, 22, 28], P, cal));
            bdi(ctx, w, ix + iw / 2, iy + ih * 0.42, Math.min(iw, ih) * 0.12, CC([226, 96, 86], P, cal));
            br(ctx, w, ix + 2, iy + ih - 3, iw - 4, 1, CC([226, 180, 80], P, cal));
        }
    }

    // Flotantes (notas, corazones, zetas, hojitas) que suben y se desvanecen.
    var SPR = {
        nota: ["..##", "..##", "..#.", "..#.", "###.", "##.."],
        corazon: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
        z: ["####", "..#.", ".#..", "####"],
        hoja: [".##.", "####", ".##.", "..#."],
        chispa: [".#.", "###", ".#."]
    };
    function flotar(w, tipo, x, y, col) {
        if (w.flot.length > 30) return;
        w.flot.push({ k: tipo, x: x, y: y, vx: (Math.random() - 0.5) * 4, vy: tipo === "hoja" ? 5 : -7, edad: 0, vida: tipo === "z" ? 2.6 : 2.2, ph: Math.random() * 6, col: col });
    }
    function pasoFlot(w, dt) {
        for (var i = w.flot.length - 1; i >= 0; i--) {
            var f = w.flot[i];
            f.edad += dt;
            f.x += (f.vx + Math.sin(f.edad * 2.5 + f.ph) * 2.5) * dt;
            f.y += f.vy * dt;
            if (f.edad > f.vida) w.flot.splice(i, 1);
        }
    }
    function dibujarFlot(ctx, w, P) {
        for (var i = 0; i < w.flot.length; i++) {
            var f = w.flot[i], s = SPR[f.k];
            ctx.globalAlpha = f.edad > f.vida - 0.6 ? 0.45 : 0.95;
            var col = f.col || (f.k === "corazon" ? "#ff6e8a" : (f.k === "z" ? "#e8eeff" : (f.k === "hoja" ? "#5aa860" : "#ffe08a")));
            for (var r = 0; r < s.length; r++) for (var c = 0; c < s[r].length; c++)
                if (s[r].charAt(c) === "#") br(ctx, w, Math.round(f.x) + c, Math.round(f.y) + r, 1, 1, col);
        }
        ctx.globalAlpha = 1;
    }

    // Burbujita de charla con un símbolo (puntos, nota, corazón, taza).
    function burbuja(ctx, w, x, y, t, tipo) {
        br(ctx, w, x - 5, y - 7, 11, 7, "#4a4058");
        br(ctx, w, x - 4, y - 6, 9, 5, "#fff8ee");
        br(ctx, w, x - 1, y, 2, 1, "#4a4058");
        br(ctx, w, x, y - 1, 1, 1, "#fff8ee");
        if (tipo === "corazon") { br(ctx, w, x - 2, y - 5, 2, 1, "#e85a78"); br(ctx, w, x + 1, y - 5, 2, 1, "#e85a78"); br(ctx, w, x - 2, y - 4, 5, 1, "#e85a78"); br(ctx, w, x - 1, y - 3, 3, 1, "#e85a78"); br(ctx, w, x, y - 2, 1, 1, "#e85a78"); }
        else if (tipo === "nota") { br(ctx, w, x, y - 6, 1, 4, "#5a4a74"); br(ctx, w, x - 2, y - 3, 3, 2, "#5a4a74"); br(ctx, w, x + 1, y - 6, 2, 1, "#5a4a74"); }
        else if (tipo === "sol") { br(ctx, w, x - 1, y - 5, 3, 3, "#f0b040"); br(ctx, w, x - 3, y - 4, 1, 1, "#f0b040"); br(ctx, w, x + 3, y - 4, 1, 1, "#f0b040"); }
        else {
            var n = Math.floor(t * 3) % 3 + 1;
            for (var i = 0; i < n; i++) br(ctx, w, x - 3 + i * 3, y - 4, 1, 1, "#6a5a7a");
        }
    }

    // ======================================================================================
    // 4. Gente de perfil (esqueleto con cinemática inversa) y de espaldas
    // ======================================================================================

    var PIELES = [[244, 208, 180], [226, 178, 142], [194, 138, 102], [150, 100, 72], [112, 74, 56]];
    var PELOS = [[38, 30, 40], [80, 50, 36], [132, 82, 48], [196, 150, 84], [66, 62, 70], [150, 56, 42]];
    var ROPA_ARRIBA = [[214, 120, 92], [92, 132, 186], [232, 196, 104], [108, 166, 128], [176, 112, 172], [232, 226, 214], [194, 84, 92], [86, 96, 120]];
    var ROPA_ABAJO = [[58, 66, 96], [70, 62, 58], [96, 110, 140], [150, 130, 104], [48, 50, 60], [120, 70, 74]];

    function nuevaPersona(R, extra) {
        var p = {
            x: 0, y: 230, d: 1, esc: 0.94 + R() * 0.1,
            piel: pick(R, PIELES), pelo: pick(R, PELOS), top: pick(R, ROPA_ARRIBA), bot: pick(R, ROPA_ABAJO),
            zap: pick(R, [[60, 52, 58], [232, 228, 220], [150, 90, 64], [200, 80, 80]]),
            peinado: pick(R, ["corto", "largo", "chongo", "rizado", "corto"]), lentes: R() < 0.3,
            pose: "parado", brazo: null, dist: 0, cola: [], acc: null, fuera: false, saludo: 0, alto: 18,
            vel: 20, seed: Math.floor(R() * 999), mira: 0
        };
        for (var k in extra) p[k] = extra[k];
        return p;
    }

    // Rodilla o codo: dos huesos de largo L1 y L2 desde a hasta (casi) b. adelante = dobla hacia +x.
    function ik(a, b, L1, L2, adelante) {
        var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.sqrt(dx * dx + dy * dy);
        var dmax = L1 + L2 - 0.05;
        if (d > dmax) { dx *= dmax / d; dy *= dmax / d; d = dmax; }
        if (d < 0.5) d = 0.5;
        var base = Math.atan2(dx, dy);
        var c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), ang = Math.acos(c);
        var k = base + (adelante ? ang : -ang);
        return [[a[0] + Math.sin(k) * L1, a[1] + Math.cos(k) * L1], [a[0] + dx, a[1] + dy]];
    }

    // Puntos del cuerpo en coordenadas locales (mirando a +x, pies en y = 0).
    function poseHumano(p, t) {
        var o = {}, ph, lean = 0.03, hip, pies, manos = null;
        var pose = p.pose;
        if (pose === "camina") {
            ph = p.dist * 0.21;
            var s1 = Math.sin(ph), c1 = Math.cos(ph);
            hip = [0, -31 + Math.abs(s1) * 0.9 - 0.6];
            pies = [[6 * s1 + 0.5, -2 - Math.max(0, c1) * 2.6], [-6 * s1 + 0.5, -2 - Math.max(0, -c1) * 2.6]];
            lean = 0.07;
            o.swing = s1;
        } else if (pose === "sentado") {
            hip = [0, -p.alto - 1];
            pies = [[12, -2], [10, -2]];
            lean = p.recargado ? -0.12 : 0.04;
        } else if (pose === "cama") {
            hip = [0, -p.alto - 1];
            pies = [[27, -p.alto], [26, -p.alto + 1]];
            lean = -0.3;
        } else if (pose === "agachado") {
            hip = [-3, -17];
            pies = [[4, -2], [-1, -2]];
            lean = 0.75;
        } else {
            hip = [0, -31];
            pies = [[1.2, -2], [-1, -2]];
            var resp = Math.sin(t * 1.7 + p.seed) > 0.4 ? 0.4 : 0;
            hip[1] += resp * 0.2;
        }
        var torso = 21;
        var sh = [hip[0] + Math.sin(lean) * torso, hip[1] - Math.cos(lean) * torso];
        var cab = [sh[0] + Math.sin(lean) * 3 + 1, sh[1] - Math.cos(lean) * 3 - 5.5];
        if (p.cabeceo) cab[1] += p.cabeceo;
        // Manos según la actividad.
        var b = p.saludo > 0 ? "saludo" : p.brazo;
        var near, far;
        if (pose === "camina" && !b) {
            near = [sh[0] - 5 * o.swing + 1.5, sh[1] + 19];
            far = [sh[0] + 5 * o.swing - 1, sh[1] + 19];
        } else if (pose === "sentado" || pose === "cama") {
            near = [sh[0] + 9, sh[1] + 15];
            far = [sh[0] + 7, sh[1] + 16];
        } else if (pose === "agachado") {
            near = [sh[0] + 9, sh[1] + 14];
            far = [sh[0] + 6, sh[1] + 15];
        } else {
            near = [sh[0] + 1.5, sh[1] + 19.5];
            far = [sh[0] - 1, sh[1] + 19.5];
        }
        var osc = Math.sin(t * 5 + p.seed);
        if (b === "saludo") near = [sh[0] + 6 + Math.round(Math.sin(t * 9)) * 1.5, sh[1] - 15];
        else if (b === "regar") near = [sh[0] + 14, sh[1] + 6];
        else if (b === "libro") { near = [sh[0] + 10, sh[1] + 7]; far = [sh[0] + 9, sh[1] + 9]; }
        else if (b === "celular") { near = [sh[0] + 8, sh[1] + 5]; far = [sh[0] + 7, sh[1] + 7]; }
        else if (b === "taza") {
            var sorbo = Math.sin(t * 0.7 + p.seed) > 0.75;
            near = sorbo ? [cab[0] + 4.5, cab[1] + 3.5] : [sh[0] + 9, sh[1] + 11];
            o.sorbo = sorbo;
        } else if (b === "tejer") { near = [sh[0] + 9 + osc, sh[1] + 10]; far = [sh[0] + 8 - osc, sh[1] + 11]; }
        else if (b === "charla") near = [sh[0] + 10 + osc * 1.5, sh[1] + 6 + Math.cos(t * 3.7 + p.seed) * 2];
        else if (b === "atizar") { near = [sh[0] + 13, sh[1] + 13 + osc]; far = [sh[0] + 11, sh[1] + 12 + osc]; }
        else if (b === "piano") { near = [sh[0] + 13, sh[1] + 8 + (Math.sin(t * 11) > 0 ? 1 : 0)]; far = [sh[0] + 11, sh[1] + 8 + (Math.sin(t * 13 + 1) > 0 ? 1 : 0)]; }
        else if (b === "cargar") { near = [sh[0] + 9, sh[1] + 10]; far = [sh[0] + 8, sh[1] + 11]; }
        else if (b === "estirar") { near = [sh[0] + 2, sh[1] - 19]; far = [sh[0] + 0, sh[1] - 19]; }
        else if (b === "acariciar") near = [sh[0] + 13 + osc * 2, sh[1] + 18];
        else if (b === "mirar") { near = [sh[0] - 2, sh[1] + 12]; far = [sh[0] - 3, sh[1] + 12]; }
        o.hip = hip; o.sh = sh; o.cab = cab; o.pies = pies; o.manos = [near, far]; o.lean = lean; o.b = b;
        return o;
    }

    function dibujarPersona(ctx, w, p, P, t, cal) {
        if (p.fuera) return;
        var o = poseHumano(p, t), d = p.d, s = p.esc, ox = p.x, oy = p.y;
        function X(v) { return ox + d * v * s; }
        function Y(v) { return oy + v * s; }
        function seg(a, b, g, col) { bln(ctx, w, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), g * s, col); }
        var cPiel = CC(p.piel, P, cal), cPielD = CC(mul(p.piel, 0.82), P, cal);
        var cTop = CC(p.top, P, cal), cTopD = CC(mul(p.top, 0.74), P, cal), cTopL = CC(mix(p.top, [255, 250, 240], 0.22), P, cal);
        var cBot = CC(p.bot, P, cal), cBotD = CC(mul(p.bot, 0.72), P, cal);
        var cZap = CC(p.zap, P, cal), cPelo = CC(p.pelo, P, cal * 0.7), cPeloL = CC(mix(p.pelo, [255, 240, 220], 0.2), P, cal * 0.7);
        var acostado = p.pose === "cama";

        function pierna(i, cB, cZ) {
            var r = ik(o.hip, o.pies[i], 15, 14, true), rod = r[0], tob = r[1];
            seg(o.hip, rod, 5.4, cB);
            seg(rod, tob, 4.4, cB);
            if (!acostado) {
                var zx = d > 0 ? X(tob[0]) - s : X(tob[0]) - 4 * s;
                br(ctx, w, zx, Y(tob[1]), 5 * s, 2 * s, cZ);
            }
        }
        function brazo(i, cT, cP) {
            var r = ik(o.sh, o.manos[i], 11, 10.5, false), cod = r[0], man = r[1];
            seg(o.sh, cod, 3.2, cT);
            seg(cod, man, 2.8, p.mangaCorta ? cP : cT);
            bdi(ctx, w, X(man[0]), Y(man[1]), 1.3 * s, cP);
            return man;
        }
        // Lejos: brazo y pierna más oscuros.
        brazo(1, cTopD, cPielD);
        pierna(1, cBotD, CC(mul(p.zap, 0.75), P, cal));
        // Torso: más ancho en los hombros.
        seg(o.hip, o.sh, 9, cTop);
        var pecho = [o.sh[0] + Math.sin(o.lean) * -5, o.sh[1] + Math.cos(o.lean) * 5];
        seg(pecho, o.sh, 10, cTop);
        seg([o.hip[0] + 3.5, o.hip[1] - 1], [o.sh[0] + 3.5, o.sh[1] + 2], 1, cTopL);
        pierna(0, cBot, cZap);
        // Cuello y cabeza.
        seg([o.sh[0] + 0.5, o.sh[1]], [o.cab[0] - 0.5, o.cab[1] + 3], 3, cPielD);
        var cx = o.cab[0], cy = o.cab[1];
        var largo = p.peinado === "largo", riz = p.peinado === "rizado";
        bel(ctx, w, X(cx - 1.2), Y(cy - 0.6), (riz ? 6 : 5) * s, (riz ? 6.2 : 5.6) * s, cPelo);
        if (largo) br(ctx, w, d > 0 ? X(cx - 5) : X(cx - 0.5), Y(cy), 4.5 * s, 10 * s, cPelo);
        bel(ctx, w, X(cx + 0.9), Y(cy + 0.7), 4 * s, 4.7 * s, cPiel);
        bel(ctx, w, X(cx + 0.2), Y(cy - 3.6), 4.6 * s, 2 * s, cPelo);
        br(ctx, w, X(cx - 1) - (d > 0 ? 0 : s), Y(cy - 2.5), s, s, cPeloL);
        if (p.peinado === "chongo") bdi(ctx, w, X(cx - 3.4), Y(cy - 5), 2.2 * s, cPelo);
        if (p.gorro) { bel(ctx, w, X(cx - 0.4), Y(cy - 3.8), 5.2 * s, 2.8 * s, CC(p.gorro, P, cal)); br(ctx, w, X(cx - 5) - (d > 0 ? 0 : 0), Y(cy - 2), 10 * s, 1.4 * s, CC(mul(p.gorro, 0.75), P, cal)); }
        // Oreja, ojo (parpadea), nariz y chapita.
        pr(ctx, w, X(cx), Y(cy), d, -1 * s, 0, s, 2 * s, cPielD);
        var parp = hash2(p.seed, Math.floor(t * 2.3)) < 0.08 || p.dormido;
        var cOjo = CC([34, 28, 40], P, 0);
        if (parp) pr(ctx, w, X(cx), Y(cy), d, 1.8 * s, 0.2 * s, 2 * s, Math.max(0.5, 0.6 * s), cOjo);
        else pr(ctx, w, X(cx), Y(cy), d, 2.2 * s, -0.6 * s, s, 1.6 * s, cOjo);
        if (p.lentes) { pr(ctx, w, X(cx), Y(cy), d, 1.2 * s, -1.4 * s, 3.4 * s, 0.8 * s, CC([40, 36, 44], P, 0)); }
        pr(ctx, w, X(cx), Y(cy), d, 4.6 * s, 0.4 * s, s, s, cPiel);
        pr(ctx, w, X(cx), Y(cy), d, 2.4 * s, 2 * s, s, s, CC(mix(p.piel, [240, 120, 120], 0.35), P, cal));
        // Brazo cercano y lo que lleva en la mano.
        var man = brazo(0, cTop, cPiel), mx = X(man[0]), my = Y(man[1]);
        var b = o.b;
        if (b === "regar") {
            var cLat = CC([212, 176, 86], P, cal);
            pr(ctx, w, mx, my, d, -1 * s, -1 * s, 5 * s, 4 * s, cLat);
            pr(ctx, w, mx, my, d, 4 * s, -2 * s, 4 * s, 1 * s, cLat);
            for (var g = 0; g < 3; g++) {
                var fy = ((t * 3 + g / 3) % 1) * 12;
                pr(ctx, w, mx, my, d, 8 * s + (g % 2), -1 + fy, 1, 1, "#9cd4ff");
            }
        } else if (b === "libro") {
            pr(ctx, w, mx, my, d, -1, -6 * s, 2 * s, 7 * s, CC(p.libro || [180, 70, 70], P, cal));
            pr(ctx, w, mx, my, d, 1 * s, -6 * s, 2 * s, 7 * s, CC([240, 232, 214], P, cal));
        } else if (b === "celular") {
            pr(ctx, w, mx, my, d, 0, -4 * s, 2 * s, 4 * s, "#22202a");
            pr(ctx, w, mx, my, d, 1 * s, -3.6 * s, 1, 3 * s, nk(P) > 0.4 ? "#bfe0ff" : "#6a8ab0");
        } else if (b === "taza" || b === "cargar") {
            pr(ctx, w, mx, my, d, -1 * s, -4 * s, 4 * s, 4 * s, CC(p.taza || [236, 230, 220], P, cal));
            pr(ctx, w, mx, my, d, 3 * s, -3 * s, 1, 2 * s, CC(p.taza || [236, 230, 220], P, cal));
        } else if (b === "tejer") {
            bln(ctx, w, mx - 3 * d, my - 4, mx + 4 * d, my + 1, 0.6, CC([200, 200, 210], P, cal));
            bln(ctx, w, mx - 2 * d, my + 1, mx + 5 * d, my - 3, 0.6, CC([200, 200, 210], P, cal));
            pr(ctx, w, mx, my, d, -1 * s, 0, 5 * s, 4 * s, CC(p.estambre || [200, 80, 96], P, cal));
        } else if (b === "atizar") {
            bln(ctx, w, mx, my, mx + 10 * d, my + 12, 0.8, CC([60, 56, 60], P, 0));
        }
        if (p.saludo > 0 && p.corazon) { /* reservado */ }
    }

    // Persona sentada de espaldas (silla de escritorio): cabeza, hombros y brazos; la silla la tapa.
    function dibujarEspalda(ctx, w, p, P, t, cal, silla) {
        var x = p.x, y = p.y - p.alto, s = p.esc;
        var cPiel = CC(p.piel, P, cal), cTop = CC(p.top, P, cal), cTopD = CC(mul(p.top, 0.78), P, cal);
        var cPelo = CC(p.pelo, P, cal * 0.7), cPeloL = CC(mix(p.pelo, [255, 240, 220], 0.18), P, cal * 0.7);
        var st = p.saludo > 0 ? "saludo" : p.brazo;
        var bob = st === "teclear" && Math.floor(t * 2.1) % 2 ? 0.6 : 0;
        // Torso trapecio.
        for (var k = 0; k < 20; k++) {
            var hw = 7.8 - k * 0.1;
            br(ctx, w, x - hw * s, y - (21 - k) * s, hw * 2 * s, s + 0.5, k < 3 ? cTopD : cTop);
        }
        br(ctx, w, x - 0.5, y - 21 * s, 1, 18 * s, cTopD);
        // Brazos.
        function brazo(lado, hx, hy) {
            var sh = [x + lado * 7 * s, y - 19 * s];
            var r = ik([0, 0], [(hx - sh[0]) / s * lado, (hy - sh[1]) / s], 10, 10, true);
            var cod = [sh[0] + lado * r[0][0] * s, sh[1] + r[0][1] * s];
            bln(ctx, w, sh[0], sh[1], cod[0], cod[1], 3.2 * s, cTop);
            bln(ctx, w, cod[0], cod[1], hx, hy, 2.8 * s, cTop);
            bdi(ctx, w, hx, hy, 1.3 * s, cPiel);
        }
        var tec = Math.floor(t * 8 + p.seed) % 2;
        if (st === "estirar") { brazo(-1, x - 5 * s, y - 42 * s); brazo(1, x + 5 * s, y - 42 * s); }
        else if (st === "saludo") { brazo(1, x + 11 * s + Math.round(Math.sin(t * 9)) * 1.5, y - 36 * s); }
        else if (st === "taza") {
            var sorbo = Math.sin(t * 0.8 + p.seed) > 0.4;
            brazo(1, x + (sorbo ? 5 : 9) * s, y - (sorbo ? 27 : 12) * s);
            if (sorbo) {
                br(ctx, w, x + 3 * s, y - 31 * s, 4 * s, 4 * s, CC(p.taza || [236, 230, 220], P, cal));
            }
        } else if (st === "teclear") {
            brazo(-1, x - 6 * s, y - (16 + tec) * s);
            brazo(1, x + 6 * s, y - (17 - tec) * s);
        } else {
            brazo(-1, x - 8 * s, y - 6 * s);
            brazo(1, x + 8 * s, y - 6 * s);
        }
        // Cabeza: de espaldas, o de perfil cuando voltea (mira = -1/1).
        var hy = y - 27 * s + bob, m = p.saludo > 0 ? 1 : p.mira;
        br(ctx, w, x - 1.5 * s, y - 23 * s, 3 * s, 3 * s, CC(mul(p.piel, 0.82), P, cal));
        bel(ctx, w, x, hy, 5.4 * s, 6 * s, cPelo);
        if (m) {
            bel(ctx, w, x + m * 2.6 * s, hy + 0.8 * s, 3.4 * s, 4.4 * s, cPiel);
            br(ctx, w, x + m * 3.4 * s - (m < 0 ? s : 0), hy - 0.6 * s, s, 1.4 * s, CC([34, 28, 40], P, 0));
            br(ctx, w, x + m * 5.6 * s - (m < 0 ? s : 0), hy + 0.8 * s, s, s, cPiel);
            bel(ctx, w, x + m * 1.6 * s, hy - 3.6 * s, 4.2 * s, 2 * s, cPelo);
        } else {
            br(ctx, w, x - 5.8 * s, hy, 1.2 * s, 2 * s, cPiel);
            br(ctx, w, x + 4.6 * s, hy, 1.2 * s, 2 * s, cPiel);
            br(ctx, w, x - 2 * s, hy - 4.5 * s, 2 * s, 1, cPeloL);
        }
        if (p.peinado === "chongo") bdi(ctx, w, x, hy - 6 * s, 2.3 * s, cPelo);
        if (p.peinado === "largo") br(ctx, w, x - 4.6 * s, hy, 9.2 * s, 8 * s, cPelo);
        // Audífonos de diadema.
        if (p.audifonos) {
            var cA = CC(p.audifonos, P, cal);
            bln(ctx, w, x - 5.6 * s, hy - 1 * s, x - 3 * s, hy - 6.4 * s, 1.2 * s, cA);
            bln(ctx, w, x - 3 * s, hy - 6.4 * s, x + 3 * s, hy - 6.4 * s, 1.2 * s, cA);
            bln(ctx, w, x + 3 * s, hy - 6.4 * s, x + 5.6 * s, hy - 1 * s, 1.2 * s, cA);
            br(ctx, w, x - 7 * s, hy - 1.5 * s, 2 * s, 4 * s, cA);
            br(ctx, w, x + 5 * s, hy - 1.5 * s, 2 * s, 4 * s, cA);
        }
    }

    // Avanza la cola de acciones de una persona.
    //   {a: "ir", x, y}                caminar hasta ahí
    //   {a: "pose", pose, brazo, t, d} quedarse haciendo algo
    //   {a: "sentar", s: asiento, brazo, t}  asiento = {x, y, alto, d, pose, espalda}
    //   {a: "salir", t}               desaparece t segundos (fuera del cuarto)
    //   {a: "fn", f}                  llama f(w, p)
    function pasoPersona(w, p, dt) {
        if (p.saludo > 0) p.saludo -= dt;
        if (!p.acc) {
            if (!p.cola.length && p.plan) p.plan(w, p);
            p.acc = p.cola.shift() || null;
            if (!p.acc) return;
            p.acc.r = p.acc.t || 0;
        }
        var a = p.acc;
        if (a.a === "ir") {
            p.fuera = false;
            p.asiento = null;
            var dx = a.x - p.x, dy = a.y - p.y, dist = Math.sqrt(dx * dx + dy * dy), v = p.vel * dt;
            p.pose = "camina"; p.brazo = a.brazo || null;
            if (Math.abs(dx) > 0.6) p.d = dx > 0 ? 1 : -1;
            if (dist <= v) {
                p.x = a.x; p.y = a.y; p.pose = "parado"; p.brazo = null;
                if (a.d) p.d = a.d;
                p.acc = null;
            } else {
                p.x += dx / dist * v; p.y += dy / dist * v; p.dist += v;
            }
        } else if (a.a === "pose") {
            p.pose = a.pose || "parado"; p.brazo = a.brazo || null;
            if (a.d) p.d = a.d;
            a.r -= dt;
            if (a.r <= 0) { p.acc = null; p.brazo = null; }
        } else if (a.a === "sentar") {
            var S = a.s;
            p.x = S.x; p.y = S.y; p.d = S.d; p.alto = S.alto; p.pose = S.pose || "sentado";
            p.recargado = !!S.recargado; p.asiento = S; p.brazo = a.brazo || null;
            a.r -= dt;
            if (a.r <= 0) { p.acc = null; p.brazo = null; }
        } else if (a.a === "salir") {
            p.fuera = true; p.asiento = null;
            a.r -= dt;
            if (a.r <= 0) { p.acc = null; if (a.x !== undefined) { p.x = a.x; p.y = a.y; } }
        } else if (a.a === "fn") {
            a.f(w, p);
            p.acc = null;
        } else p.acc = null;
    }
    function tocaPersona(w, p, bx0, by0) {
        if (p.fuera) return false;
        var alto = p.pose === "sentado" || p.pose === "cama" ? 48 : 68;
        var cx = p.x + (p.pose === "sentado" ? p.d * 4 : 0);
        return Math.abs(bx0 - cx) < 9 && by0 > p.y - alto * p.esc - 3 && by0 < p.y + 3;
    }

    // ======================================================================================
    // 5. Gatos y perros de tamaño variable (s = 1 adulto, ~0.55 cría)
    // ======================================================================================

    function dibujarGato(ctx, w, c, P, t, cal) {
        var s = c.s, d = c.d, ox = c.x, oy = c.y - (c.h || 0);
        function X(v) { return ox + d * v * s; }
        function Y(v) { return oy + v * s; }
        function E(x, y, rx, ry, col) { bel(ctx, w, X(x), Y(y), rx * s, ry * s, col); }
        function Q(x, y, ww, hh, col) { pr(ctx, w, ox, oy, d, x * s, y * s, ww * s, hh * s, col); }
        function L(x0, y0, x1, y1, g, col) { bln(ctx, w, X(x0), Y(y0), X(x1), Y(y1), g * s, col); }
        var base = colorCuarto(c.col, P, cal);
        var cP = css(base), cD = css(mul(base, 0.72)), cL = css(mix(base, [255, 246, 230], 0.3));
        var cB = c.pecho ? CC(c.pecho, P, cal) : cL;
        var noche = nk(P) > 0.45;
        var parp = hash2(c.seed, Math.floor(t * 2.6)) < 0.09;
        var cOjo = parp ? cD : (noche ? "#d8f070" : "#3c4c30");
        var resp = Math.sin(t * 2 + c.seed) > 0.2 ? 0.45 : 0;
        var flick = Math.sin(t * 2.3 + c.seed * 0.7);
        var st = c.st;
        function orejas(hx, hy) { Q(hx - 2.4, hy - 3.6, 1.4, 1.6, cP); Q(hx + 0.8, hy - 3.6, 1.4, 1.6, cP); Q(hx - 2.2, hy - 4.4, 0.8, 0.9, cD); Q(hx + 1, hy - 4.4, 0.8, 0.9, cD); }
        function cara(hx, hy, cerrado) {
            if (cerrado) Q(hx + 0.6, hy - 0.3, 1.6, 0.6, cD);
            else Q(hx + 1, hy - 0.8, 1, 1.2, cOjo);
            Q(hx + 3, hy + 0.2, 0.9, 0.9, "#e89aa6");
        }
        if (st === "dormir") {
            E(0, -3.3, 6.6, 3.3 + resp, cP);
            E(-1, -5.2, 4.6, 1.2, cL);
            if (c.rayas) { Q(-2, -6.4, 1, 1.4, cD); Q(1, -6.4, 1, 1.4, cD); }
            E(4.6, -3.4, 3, 2.6, cP);
            orejas(4.6, -2.4);
            cara(4.2, -3.2, true);
            L(-6, -0.8, 2.5, -0.5, 1.6, cD);
            if (flick > 0.7) Q(2.5, -1.6, 1.2, 1.2, cD);
        } else if (st === "pan") {
            E(0, -4, 6, 4, cP);
            E(-1, -6.6, 4, 1.2, cL);
            E(5, -7, 3.2, 2.8, cP);
            orejas(5.2, -6);
            cara(5, -7, parp || Math.sin(t * 0.5 + c.seed) > 0.5);
            L(-5.5, -0.8, -9, -0.8 - (flick > 0.6 ? 1 : 0), 1.4, cD);
        } else if (st === "sentado" || st === "acicalar" || st === "manotazo") {
            E(-1.5, -3.3, 5, 3.3, cP);
            E(1, -7.5, 3.4, 5, cP);
            E(2.2, -7, 1.8, 3.6, cB);
            var hy = -13.5, hx = 1.8;
            if (st === "acicalar") { var lam = Math.floor(t * 4) % 2; hy += 1 + lam; hx += 0.6; L(2.6, -6, 4.2, hy + 2, 1.6, cP); }
            if (st === "manotazo") { var pa = Math.sin(t * 9 + c.seed) > 0 ? 1 : 0; L(2.6, -5, 5.5 + pa * 2, -3 - pa * 2, 1.4, cP); }
            E(hx, hy, 3.4, 3, cP);
            orejas(hx, hy);
            cara(hx, hy, st === "acicalar");
            L(2.6, -4, 2.6, 0, 1.6, cP);
            if (c.rayas) { Q(-3, -5.6, 1, 1.6, cD); Q(-0.6, -9, 1, 1.4, cD); }
            L(-5, -0.8, -9, -0.8, 1.5, cD);
            L(-9, -0.8, -10.4, -2.4 - Math.max(0, flick) * 2, 1.4, cD);
        } else if (st === "estirar") {
            E(-3, -7, 4.6, 3.2, cP);
            E(3, -4.4, 4.6, 2.6, cP);
            L(5, -2.6, 11, -0.6, 1.6, cP);
            L(-5, -5, -5, 0, 1.6, cP); L(-3, -5, -3, 0, 1.6, cD);
            E(9, -5, 3.2, 2.8, cP);
            orejas(9, -4.2);
            cara(9, -5, true);
            L(-7, -9, -9, -15, 1.4, cD);
        } else if (st === "acechar") {
            var men = Math.sin(t * 10) > 0 ? 0.6 : 0;
            E(0, -3, 6.5, 2.4, cP);
            E(-4 + men, -4.6, 3.2, 2.4, cP);
            E(6.2, -4.6, 3.2, 2.8, cP);
            orejas(6.4, -3.8);
            cara(6.2, -4.6, false);
            L(-6, -3.5, -11, -2 + Math.sin(t * 6) * 1.5, 1.3, cD);
            L(3, -1.6, 5, 0, 1.4, cP); L(-3, -1.6, -3, 0, 1.4, cD);
        } else {
            // Caminando, corriendo o saltando.
            var ph = (c.dist || 0) * (c.corre ? 0.5 : 0.36);
            var a1 = Math.sin(ph) * (c.corre ? 2.6 : 1.8), a2 = -a1;
            if (c.salto) { a1 = 2.5; a2 = -2.5; }
            L(4.5, -4, 4.5 + a1, 0, 1.5, cD); L(-4.5, -4, -4.5 + a2, 0, 1.5, cD);
            E(0, -6, 7.5, 3.2, cP);
            E(4.5, -6.5, 3, 3.4, cP);
            E(-1, -8.4, 5, 1, cL);
            if (c.rayas) { Q(-3, -9.2, 1, 2, cD); Q(0, -9.4, 1, 2, cD); Q(3, -9.2, 1, 2, cD); }
            L(4.5, -4, 4.5 - a1, 0, 1.5, cP); L(-4.5, -4, -4.5 - a2, 0, 1.5, cP);
            E(8, -9.5, 3.4, 3, cP);
            orejas(8, -8.6);
            cara(8, -9.5, false);
            var cola = c.corre ? -10 : -14.5;
            L(-7, -7, -10, -11, 1.5, cD);
            L(-10, -11, -9.5 + flick, cola, 1.4, cD);
        }
    }

    function dibujarPerro(ctx, w, g, P, t, cal) {
        var s = g.s, d = g.d, ox = g.x, oy = g.y;
        function X(v) { return ox + d * v * s; }
        function Y(v) { return oy + v * s; }
        function E(x, y, rx, ry, col) { bel(ctx, w, X(x), Y(y), rx * s, ry * s, col); }
        function Q(x, y, ww, hh, col) { pr(ctx, w, ox, oy, d, x * s, y * s, ww * s, hh * s, col); }
        function L(x0, y0, x1, y1, gg, col) { bln(ctx, w, X(x0), Y(y0), X(x1), Y(y1), gg * s, col); }
        var base = colorCuarto(g.col, P, cal);
        var cP = css(base), cD = css(mul(base, 0.7)), cL = css(mix(base, [255, 246, 226], 0.32));
        var cO = CC(g.oreja || mul(g.col, 0.62), P, cal), cN = "#241e26";
        var hk = g.cria ? 1.25 : 1;     // las crías tienen la cabeza más grande
        var parp = hash2(g.seed, Math.floor(t * 2.4)) < 0.08;
        var resp = Math.sin(t * 1.8 + g.seed) > 0.2 ? 0.5 : 0;
        var colaV = g.feliz > 0 ? 13 : 3.5;
        var ca = Math.sin(t * colaV + g.seed);
        var st = g.st;
        function cabeza(hx, hy, cerrado, alta) {
            E(hx, hy, 4.2 * hk, 3.8 * hk, cP);
            Q(hx + 1.6 * hk, hy - 0.4 * hk, 5 * hk, 3.2 * hk, cP);
            Q(hx + 1.6 * hk, hy + 1.6 * hk, 5 * hk, 1.2 * hk, cL);
            Q(hx + 6.2 * hk, hy - 0.4 * hk, 1.4 * hk, 1.4 * hk, cN);
            if (cerrado) Q(hx + 0.8 * hk, hy - 1 * hk, 2 * hk, 0.6 * hk, cD);
            else Q(hx + 1.2 * hk, hy - 1.6 * hk, 1, 1.2 * hk, cN);
            if (g.orejaArriba) L(hx - 1.6 * hk, hy - 2.6 * hk, hx - 1 * hk, hy - 6.4 * hk, 2.2 * hk, cO);
            else { L(hx - 1.6 * hk, hy - 2.8 * hk, hx - 2.6 * hk + (alta ? 0 : 0.6), hy + 3 * hk, 2.6 * hk, cO); }
            if (g.feliz > 0 && !cerrado) Q(hx + 3.4 * hk, hy + 2.6 * hk, 1.4 * hk, 1.6 * hk, "#e2707e");
        }
        if (st === "echado" || st === "dormir") {
            var dorm = st === "dormir";
            L(-13, -1.6, -19, -1.6 - (g.feliz > 0 ? Math.round(ca) * 1.5 : 0), 2, cD);
            E(-9, -5.5, 4.8, 4.5 + resp * 0.5, cP);
            E(-1, -5, 11, 4.4 + resp, cP);
            E(-1, -8.4, 8, 1, cL);
            L(6, -2, 16, -1.6, 2.8, cP);
            Q(15, -2.6, 2.4, 1.6, cL);
            if (dorm) cabeza(11, -5.6, true, false);
            else cabeza(10.5, -11 + (Math.sin(t * 0.6 + g.seed) > 0.8 ? 1 : 0), parp, true);
            if (g.collar) Q(7, -8.6, 2.2, 3, CC(g.collar, P, cal));
        } else if (st === "sentado") {
            L(-9, -1.6, -14, -1.6 - Math.round(ca) * (g.feliz > 0 ? 1.5 : 0.5), 2, cD);
            E(-4, -6, 6.5, 5.5, cP);
            E(0, -12, 5.5, 7.5, cP);
            E(3, -12, 3.6, 6, cL);
            L(4, -8, 4.5, -1.6, 3, cP);
            Q(3.5, -2.6, 3, 1.6, cL);
            if (g.collar) Q(1.6, -18, 4, 1.6, CC(g.collar, P, cal));
            cabeza(4.5, -23.5, parp, true);
        } else if (st === "reverencia") {
            L(-8, -11, -12 + ca * 1.5, -17, 2, cD);
            E(-6, -11.5, 5, 4.5, cP);
            E(1, -8.5, 7, 4, cP);
            E(5, -6, 4.5, 3.6, cL);
            L(-6, -9, -6, -1.6, 3, cP);
            L(6, -3, 14, -1.6, 2.6, cP);
            cabeza(11, -8, false, true);
        } else {
            // De pie o caminando (con pasos alternados).
            var ph = (g.dist || 0) * (g.corre ? 0.42 : 0.28);
            var a1 = Math.sin(ph) * (g.corre ? 3.4 : 2.4);
            L(7, -10, 7 + a1, -1.6, 3, cD); L(-7, -10, -7 - a1, -1.6, 3, cD);
            var ang = g.feliz > 0 ? ca * 0.9 : ca * 0.3;
            L(-10.5, -16, -10.5 - Math.cos(ang) * 4.5, -16 - 4.5 - Math.sin(ang) * 3, 2.2, cD);
            E(-7, -14.5, 4.2, 4.8, cP);
            E(0, -14, 10.5, 5.2, cP);
            E(7, -13, 4, 5.5, cP);
            E(6.5, -11, 2.6, 3.6, cL);
            E(-1, -18.4, 7, 1.1, cL);
            L(7, -10, 7 - a1, -1.6, 3, cP); L(-7, -10, -7 + a1, -1.6, 3, cP);
            L(8, -15, 11, -20, 4.5, cP);
            if (g.collar) Q(8.6, -19.6, 3.4, 1.6, CC(g.collar, P, cal));
            cabeza(12.5, -21.5, parp, true);
        }
    }

    // Plan genérico de mascota: alterna estados y camina a puntos del piso. c.lugares = [{x, y, h}].
    function pasoGato(w, c, dt, R) {
        if (c.feliz > 0) c.feliz -= dt;
        c.tm -= dt;
        if (c.salta) {
            var J = c.salta;
            J.f += dt / J.dur;
            var f = Math.min(1, J.f);
            c.x = J.x0 + (J.x1 - J.x0) * f;
            c.h = J.h0 + (J.h1 - J.h0) * f + Math.sin(f * Math.PI) * (6 + Math.abs(J.h1 - J.h0) * 0.4);
            c.salto = true;
            if (f >= 1) { c.salta = null; c.salto = false; c.h = J.h1; c.st = J.st || "sentado"; c.tm = J.tm || (1.5 + R() * 2); }
            return;
        }
        if (c.meta) {
            var M = c.meta, dx = M.x - c.x, dy = M.y - c.y, dist = Math.sqrt(dx * dx + dy * dy);
            var v = (c.corre ? 34 : 13) * dt;
            if (c.h > 0.5 && (Math.abs(dx) > 3 || M.h < 0.5)) {
                // Baja de un salto al piso antes de caminar.
                c.salta = { x0: c.x, x1: c.x + (dx > 0 ? 6 : -6), h0: c.h, h1: 0, f: 0, dur: 0.45 };
                c.d = dx > 0 ? 1 : -1;
                c.st = "camina";
                return;
            }
            c.st = "camina";
            if (Math.abs(dx) > 0.5) c.d = dx > 0 ? 1 : -1;
            if (dist <= v) {
                c.x = M.x; c.y = M.y;
                if (M.h > 0.5) c.salta = { x0: c.x, x1: c.x, h0: 0, h1: M.h, f: 0, dur: 0.5, st: M.st, tm: M.tm };
                c.meta = null; c.corre = false;
                c.st = M.st || "sentado"; c.tm = M.tm || (3 + R() * 4);
            } else { c.x += dx / dist * v; c.y += dy / dist * v; c.dist = (c.dist || 0) + v; }
            return;
        }
        if (c.tm > 0) return;
        if (c.plan) { c.plan(w, c, R); return; }
        var r = R();
        if (c.st === "dormir" && r < 0.5) { c.st = "estirar"; c.tm = 2.2; }
        else if (r < 0.3) { c.st = "dormir"; c.tm = 10 + R() * 14; }
        else if (r < 0.48) { c.st = "acicalar"; c.tm = 3 + R() * 2; }
        else if (r < 0.62) { c.st = "pan"; c.tm = 5 + R() * 5; }
        else if (r < 0.75) { c.st = "sentado"; c.tm = 3 + R() * 4; }
        else if (c.lugares && c.lugares.length) {
            var L = pick(R, c.lugares);
            c.meta = { x: L.x, y: L.y, h: L.h || 0, st: L.st };
        } else { c.st = "sentado"; c.tm = 3; }
    }

    // Pelota o estambre que rueda por el piso (rebota en los límites).
    function pasoPelota(b, dt) {
        b.x += b.vx * dt;
        b.vx *= Math.pow(0.25, dt);
        b.rot += b.vx * dt * 0.4;
        if (b.x < b.min) { b.x = b.min; b.vx = Math.abs(b.vx) * 0.6; }
        if (b.x > b.max) { b.x = b.max; b.vx = -Math.abs(b.vx) * 0.6; }
        if (b.alto > 0 || b.vy) { b.alto += b.vy * dt; b.vy -= 90 * dt; if (b.alto <= 0) { b.alto = 0; b.vy = Math.abs(b.vy) > 12 ? -b.vy * 0.4 : 0; } }
    }
    function dibujarPelota(ctx, w, b, P, cal) {
        var y = b.y - (b.alto || 0);
        bdi(ctx, w, b.x, y - b.r, b.r, CC(b.col, P, cal));
        if (b.estambre) {
            var cD = CC(mul(b.col, 0.7), P, cal);
            var a = b.rot;
            bln(ctx, w, b.x - Math.cos(a) * b.r, y - b.r - Math.sin(a) * b.r, b.x + Math.cos(a) * b.r, y - b.r + Math.sin(a) * b.r, 0.6, cD);
            bln(ctx, w, b.x - Math.sin(a) * b.r, y - b.r + Math.cos(a) * b.r * 0.6, b.x + Math.sin(a) * b.r, y - b.r - Math.cos(a) * b.r * 0.6, 0.6, cD);
            if (b.hilo) bln(ctx, w, b.x, y - 1, b.hilo[0], b.hilo[1], 0.5, CC(b.col, P, cal));
        } else {
            br(ctx, w, b.x - b.r * 0.4, y - b.r * 1.5, 1, 1, "#ffffff");
        }
    }

    // Ordena por profundidad (y) y dibuja: lista de {y, f}.
    function dibujarOrdenado(lista) {
        lista.sort(function (a, b) { return a.y - b.y; });
        for (var i = 0; i < lista.length; i++) lista[i].f();
    }

    // Pajarito exterior (gorrión o paloma) en px reales, recortado a las ventanas.
    function dibujarPajaro(ctx, w, b, P, t) {
        var s = b.s, d = b.d, x = b.x, y = b.y;
        var cP = CL(b.col, P), cD = CL(mul(b.col, 0.65), P);
        function Q(dx, dy, ww, hh, col) { var X0 = bx(w, d > 0 ? x + dx * s : x - (dx + ww) * s); rectV(ctx, w, X0, by(w, y + dy * s), Math.max(1, Math.round(ww * s * w.u)), Math.max(1, Math.round(hh * s * w.u)), col); }
        if (b.vuela) {
            var al = Math.floor(t * 10 + b.ph) % 2;
            Q(-2, -2, 5, 2, cP);
            Q(2, -3, 2, 2, cP);
            Q(-1, al ? -5 : -1, 3, 2, cD);
            Q(4, -2, 1, 1, "#e0a040");
        } else {
            var pico = b.picotea && Math.floor(t * 4 + b.ph) % 2;
            Q(-2, -3, 5, 3, cP);
            Q(-3, -3, 2, 1, cD);
            Q(1, pico ? -3 : -5, 3, 3, cP);
            Q(3, pico ? -2 : -4, 1, 1, "#20202a");
            Q(4, pico ? -1 : -4, 1, 1, "#e0a040");
            Q(-1, -2, 3, 1, cD);
            Q(0, 0, 1, 1, "#c08060"); Q(2, 0, 1, 1, "#c08060");
        }
    }
    // Pájaros que bajan a una cornisa o rama (px base), picotean, saltan y se van volando.
    function pasoPajaros(w, lista, dt, R, percha) {
        for (var i = lista.length - 1; i >= 0; i--) {
            var b = lista[i];
            b.tm -= dt;
            if (b.vuela) {
                b.x += b.vx * dt; b.y += b.vy * dt;
                if (b.llega && Math.abs(b.x - b.tx) < 2) { b.vuela = false; b.y = b.ty; b.tm = 4 + R() * 8; b.llega = false; }
                if (b.x < -w.halfB - 30 || b.x > w.halfB + 30 || b.y < -20) lista.splice(i, 1);
            } else {
                b.picotea = Math.sin(b.tm * 3 + b.ph) > 0.3;
                if (R() < 0.3 * dt) { b.d = -b.d; }
                if (R() < 0.2 * dt) b.x += b.d * 3;
                if (b.tm <= 0 || b.asusta) {
                    b.vuela = true; b.vx = (R() < 0.5 ? -1 : 1) * (30 + R() * 20); b.vy = -14 - R() * 10; b.d = b.vx > 0 ? 1 : -1;
                }
            }
        }
        if (percha && lista.length < percha.max && R() < percha.ritmo * dt) {
            var dir = R() < 0.5 ? 1 : -1, tx = percha.x0 + R() * (percha.x1 - percha.x0);
            lista.push({ x: tx - dir * 40, y: percha.y - 22, tx: tx, ty: percha.y, vx: dir * 30, vy: 22 / (40 / 30), d: dir, vuela: true, llega: true,
                s: R() < 0.35 ? 1.3 : 0.9, col: pick(R, percha.cols), ph: R() * 6, tm: 0 });
        }
    }

    // Perro: camina a metas del piso y alterna estados; g.plan decide qué sigue.
    function pasoPerro(w, g, dt, R) {
        if (g.feliz > 0) g.feliz -= dt;
        if (g.meta) {
            var M = g.meta, dx = M.x - g.x, dy = M.y - g.y, dist = Math.sqrt(dx * dx + dy * dy);
            var v = (g.corre ? 36 : 15) * dt * (g.cria ? 1.1 : 1);
            g.st = "camina";
            if (Math.abs(dx) > 0.5) g.d = dx > 0 ? 1 : -1;
            if (dist <= v) { g.x = M.x; g.y = M.y; g.meta = null; g.corre = false; g.st = M.st || "sentado"; g.tm = M.tm || (3 + R() * 3); if (M.d) g.d = M.d; }
            else { g.x += dx / dist * v; g.y += dy / dist * v; g.dist = (g.dist || 0) + v; }
            return;
        }
        g.tm -= dt;
        if (g.tm > 0) return;
        if (g.plan) { g.plan(w, g, R); return; }
        var r = R();
        if (r < 0.4) { g.st = "dormir"; g.tm = 12 + R() * 12; }
        else if (r < 0.7) { g.st = "echado"; g.tm = 6 + R() * 8; }
        else { g.st = "sentado"; g.tm = 3 + R() * 3; }
    }

    // ======================================================================================
    // 6. Escena: Estudio en las Alturas (estudio_alto)
    // ======================================================================================

    var PAL_FUNDAS = [[228, 86, 82], [76, 144, 214], [244, 196, 74], [96, 178, 128], [192, 108, 198], [240, 236, 224]];

    function crearEstudio(W, H, seed, opts) {
        var R = rng(seed || 101), i, x;
        var w = mundoBase(W, H, opts, "estudio_alto");
        var hb = w.halfB;

        // Ventanal de acero de 4 x 3 hojas.
        var V = agregarVentana(w, { x0: -118, x1: 118, y0: 28, y1: 148, mx: [-60, -1, 58], mg: 2, my: [67, 107] });
        w.yW = V.y1; w.base = V.y1 - by(w, 10); w.axis = w.base;
        w.span = [clamp(V.x0 / W + 0.03, 0.02, 0.45), clamp(V.x1 / W - 0.03, 0.55, 0.98)];

        // Edificios afuera en tres planos (x, y en base).
        w.edif = [];
        var capas = [
            { tope: [56, 98], ancho: [10, 20], col: [130, 136, 168], gap: [0, 3], vw: 1, vh: 1, sx: 3, sy: 3 },
            { tope: [44, 92], ancho: [14, 26], col: [104, 112, 146], gap: [1, 5], vw: 2, vh: 2, sx: 4, sy: 4 },
            { tope: [36, 74], ancho: [22, 36], col: [86, 92, 122], gap: [6, 22], vw: 2, vh: 3, sx: 5, sy: 6 }
        ];
        var id = 1;
        for (var c = 0; c < 3; c++) {
            var C = capas[c];
            x = -126 - ri(R, 0, 12);
            while (x < 128) {
                var bw = ri(R, C.ancho[0], C.ancho[1]), top = ri(R, C.tope[0], C.tope[1]);
                var tono = [C.col[0] + ri(R, -14, 16), C.col[1] + ri(R, -12, 14), C.col[2] + ri(R, -10, 16)];
                if (c === 2 && R() < 0.4) tono = mix(tono, pick(R, [[150, 96, 84], [170, 140, 110], [120, 130, 120]]), 0.45);
                var ed = { x: x, w: bw, top: top, cap: c, col: tono, wins: [], corona: c > 0 && bw > 16 && R() < 0.35, tinaco: c === 2 && R() < 0.45, ant: null };
                for (var wy = top + 3; wy < 146; wy += C.vh + C.sy - (c === 0 ? 1 : 0)) {
                    for (var wx = x + 2; wx + C.vw <= x + bw - 2; wx += C.vw + C.sx - (c === 0 ? 1 : 0)) {
                        if (c === 0 && R() < 0.35) continue;
                        ed.wins.push({ x: wx, y: wy, w: C.vw, h: C.vh, id: id++, cal: R() < 0.7 });
                    }
                }
                if (c >= 1 && R() < 0.35) ed.ant = { x: x + Math.round(bw * (0.3 + R() * 0.4)), h: ri(R, 6, 14), ph: R() * 3 };
                if (c === 1 && !ed.ant && bw > 20 && R() < 0.3) ed.anuncio = { col: pick(R, [[230, 90, 110], [80, 200, 220], [250, 200, 80]]), ph: R() * 6 };
                w.edif.push(ed);
                x += bw + ri(R, C.gap[0], C.gap[1]);
            }
        }
        iniciarCielo(w);
        for (i = 0; i < w.edif.length; i++) {
            var e = w.edif[i];
            subirCielo(w, bx(w, e.x), bx(w, e.x + e.w), by(w, e.top - (e.corona ? 3 : 0) - (e.tinaco ? 6 : 0)));
        }

        // Muebles (coordenadas base; x relativa al centro).
        w.estante = { x0: -236, x1: -186, top: 70, pie: 196, repisas: [] };
        for (i = 0; i < 5; i++) w.estante.repisas.push(generarRepisa(R, 46, i === 4 ? 13 : 16));
        w.escritorio = { x0: -82, x1: 50, y: 177, pie: 212, lampara: true, tema: ri(R, 0, 3), vapor: 0 };
        w.credenza = { x0: 56, x1: 112, top: 182, pie: 210, funda: ri(R, 0, PAL_FUNDAS.length - 1), giro: 0, notas: 0, musica: true };
        w.sofa = { x0: 126, x1: 198, asiento: 196, pie: 214 };
        w.puerta = { x0: 206, x1: 238, top: 100, abierta: 0 };
        w.lamparaPie = { x: -174, on: true };
        w.colgantes = { on: true, xs: [-162, -40, 158] };
        w.guitarra = { x: 168, y: 96, vib: 0 };
        w.cuadros = [
            { x: 132, y: 104, w: 18, h: 22, tipo: "poster", sem: 3 },
            { x: 132, y: 132, w: 18, h: 12, tipo: "foto", sem: 5 },
            { x: -150, y: 64, w: 26, h: 20, tipo: "ciudad", sem: 7 },
            { x: -150, y: 92, w: 12, h: 16, tipo: "abstracto", sem: 2 },
            { x: -134, y: 92, w: 12, h: 16, tipo: "botanico", sem: 4 },
            { x: 184, y: 62, w: 14, h: 14, tipo: "reloj", sem: 0 }
        ];
        // Relleno para pantallas más anchas que 16:9.
        w.relleno = [];
        for (x = 246; x < hb + 20; x += 40) {
            w.relleno.push({ x: x, tipo: "planta", e: 1.2 + R() * 0.4, p: pick(R, ["monstera", "ficus", "sanse"]) });
            w.relleno.push({ x: -x, tipo: "estante", items: generarRepisa(R, 26, 12) });
        }

        // Gente.
        var trab = nuevaPersona(R, { audifonos: pick(R, [[232, 226, 214], [224, 96, 96], [80, 170, 210]]), taza: [240, 236, 228] });
        trab.silla = { x: -38, y: 214, alto: 20, d: 1, espalda: true };
        trab.x = -38; trab.y = 214; trab.asiento = trab.silla; trab.pose = "sentado"; trab.alto = 20;
        trab.plan = planTrabajador;
        var vis = nuevaPersona(R, { libro: pick(R, PAL_LIBROS), taza: [214, 120, 92] });
        while (vis.top === trab.top) vis.top = pick(R, ROPA_ARRIBA);
        vis.fuera = true; vis.x = 222; vis.y = 196;
        vis.cola.push({ a: "salir", t: 6 + R() * 10 });
        vis.plan = planVisita;
        w.gente = [trab, vis];
        w.trab = trab; w.vis = vis;

        // Gato grande y gatito con su estambre.
        w.gato = { x: 98, y: 210, h: 28, d: -1, s: 1.3, col: pick(R, [[214, 132, 70], [70, 66, 74], [200, 196, 188]]), rayas: true, st: "dormir", tm: 8, seed: ri(R, 1, 99),
            lugares: [{ x: 98, y: 210, h: 28 }, { x: 186, y: 214, h: 18, st: "dormir" }, { x: -96, y: 226, h: 0, st: "pan" }, { x: 30, y: 236, h: 0 }] };
        w.gatito = { x: -10, y: 234, h: 0, d: 1, s: 0.68, col: pick(R, [[238, 232, 222], [232, 168, 100], [60, 56, 62]]), pecho: [250, 248, 244], st: "sentado", tm: 2, seed: ri(R, 1, 99), dist: 0 };
        w.gatito.plan = planGatito;
        w.estambre = { x: 10, y: 236, r: 2.6, vx: 0, rot: 0, min: -96, max: 60, col: [220, 88, 104], estambre: true, alto: 0, vy: 0 };
        w.mascotas = [w.gato, w.gatito];
        // Puntos que también usan ambient, life y poke (antes del primer dibujo).
        w.mon = { x: -27, y: 141, w: 38, h: 24 };
        w.lap = { x: 19, y: 163, w: 20, h: 12 };
        w.taza = { x: 44, y: 169 };
        w.lampEsc = { x: -65, y: 144 };

        // Exterior vivo.
        w.tren = { activo: false, x: 0, d: 1, tm: 4 + R() * 6 };
        w.autos = [];
        for (i = 0; i < 7; i++) w.autos.push({ x: -120 + R() * 240, d: i % 2 ? 1 : -1, v: 10 + R() * 8 });
        w.avion = { x: -140, y: 40, d: 1, v: 7 };
        w.palomas = [];
        w.parvada = null;

        genSky(w, R);
        initLife(w, R);
        iniciarGotas(w, R);
        w.rainChance = 0.25;
        recortarExterior(w);
        return w;
    }

    function planTrabajador(w, p) {
        var R = Math.random, S = p.silla, r = R();
        if (!p.asiento || p.asiento !== S) {
            p.cola.push({ a: "ir", x: S.x + 10, y: 222 }, { a: "ir", x: S.x, y: S.y });
        }
        if (r < 0.14) {
            // Se levanta a cambiar el disco.
            p.cola.push({ a: "sentar", s: S, brazo: "teclear", t: 4 + R() * 6 },
                { a: "ir", x: S.x + 12, y: 222 }, { a: "ir", x: 70, y: 222, d: 1 },
                { a: "pose", brazo: "cargar", t: 2.5, d: 1 },
                { a: "fn", f: function (w) { var C = w.credenza; C.funda = (C.funda + 1) % PAL_FUNDAS.length; C.notas = 3; C.musica = true; } },
                { a: "pose", brazo: "charla", t: 2, d: -1 });
        } else if (r < 0.26) {
            // Riega la costilla de Adán junto al radiador.
            p.cola.push({ a: "sentar", s: S, brazo: "teclear", t: 3 + R() * 5 },
                { a: "ir", x: S.x - 10, y: 224 }, { a: "ir", x: -78, y: 224, d: -1 },
                { a: "pose", brazo: "regar", t: 4.5, d: -1 },
                { a: "fn", f: function (w) { w.riego = 3; } });
        } else if (r < 0.34 && w.gato.h < 1) {
            // Se agacha a acariciar al gato si anda en el piso.
            p.cola.push({ a: "ir", x: w.gato.x - w.gato.d * 0 + (w.gato.x > S.x ? -12 : 12), y: Math.min(250, w.gato.y + 2) },
                { a: "fn", f: function (w, p) { p.d = w.gato.x > p.x ? 1 : -1; w.gato.feliz = 4; w.gato.st = "sentado"; w.gato.tm = 4; flotar(w, "corazon", w.gato.x - 3, w.gato.y - 22); } },
                { a: "pose", pose: "agachado", brazo: "acariciar", t: 3.5 });
        } else if (r < 0.5) p.cola.push({ a: "sentar", s: S, brazo: "taza", t: 5 + R() * 4 });
        else if (r < 0.6) p.cola.push({ a: "sentar", s: S, brazo: "estirar", t: 2.4 });
        else if (r < 0.7) p.cola.push({ a: "sentar", s: S, brazo: null, t: 3 + R() * 3, mira: 1 });
        else p.cola.push({ a: "sentar", s: S, brazo: "teclear", t: 8 + R() * 10 });
    }

    function planVisita(w, p) {
        var R = Math.random, r = R(), h = w.hour || 12;
        if (h >= 23.5 || h < 7) { p.cola.push({ a: "salir", t: 60 }); return; }
        var entra = [{ a: "fn", f: function (w) { w.puerta.abierta = 1.6; } }, { a: "ir", x: 222, y: 200 }, { a: "ir", x: 200, y: 232 }];
        var sale = [{ a: "ir", x: 222, y: 204 }, { a: "fn", f: function (w) { w.puerta.abierta = 1.4; } }, { a: "ir", x: 222, y: 198 },
            { a: "salir", t: 25 + R() * 30, x: 222, y: 198 }];
        var lista = entra.slice();
        // Le lleva café a quien trabaja y platican.
        lista.push({ a: "ir", x: -14, y: 232, brazo: "cargar" },

            { a: "pose", brazo: "charla", t: 5 + R() * 3, d: -1 },
            { a: "fn", f: function (w) { w.escritorio.vapor = 3; } });
        if (r < 0.5) lista.push({ a: "ir", x: 150, y: 230 }, { a: "ir", x: 152, y: 214 },
            { a: "sentar", s: { x: 152, y: 214, alto: 18, d: -1, recargado: true }, brazo: R() < 0.5 ? "libro" : "celular", t: 18 + R() * 14 },
            { a: "ir", x: 160, y: 232 });
        else lista.push({ a: "ir", x: -130, y: 230 }, { a: "ir", x: -150, y: 214 },
            { a: "sentar", s: { x: -150, y: 214, alto: 17, d: 1, recargado: true }, brazo: "libro", t: 18 + R() * 14 },
            { a: "ir", x: -120, y: 232 });
        p.cola = lista.concat(sale);
    }

    function planGatito(w, c, R) {
        var b = w.estambre, dx = b.x - c.x, r = R();
        if (Math.abs(dx) > 7 && r < 0.75) { c.meta = { x: b.x - (dx > 0 ? 5 : -5), y: b.y, h: 0, st: r < 0.35 ? "acechar" : "manotazo", tm: 0.8 + R() }; c.corre = R() < 0.5; return; }
        if (Math.abs(dx) <= 7) {
            if (c.st === "acechar") { c.salta = { x0: c.x, x1: b.x, h0: 0, h1: 0, f: 0, dur: 0.4 }; c.d = dx > 0 ? 1 : -1; b.vx = c.d * (30 + R() * 30); b.vy = 25; c.tm = 0.6; return; }
            b.vx = (R() < 0.5 ? -1 : 1) * (24 + R() * 26); c.st = "manotazo"; c.tm = 0.7; return;
        }
        if (r < 0.88) { c.st = "sentado"; c.tm = 1.5 + R() * 2; }
        else { c.meta = { x: w.gato.x + (w.gato.h > 1 ? 0 : 12), y: w.gato.h > 1 ? w.gato.y + 8 : w.gato.y, h: 0, st: "sentado", tm: 4 }; }
    }

    function matizEstudio(P) {
        var n = P.night;
        P.top = mix(P.top, [26, 24, 64], 0.2 * n);
        P.hor = mix(P.hor, [190, 116, 140], 0.14 * n);
    }

    function dibujarEstudio(ctx, w, P, t) {
        var W = w.W, H = w.H, V = w.vents[0], B = V.b, N = nk(P), i, j;
        ctx.clearRect(0, 0, W, H);
        var cal = N * 0.22;
        var hb = w.halfB + 2;
        var occ = occupancy(P.hour) * clamp(P.night * 1.7, 0, 1);

        // --- Exterior: ciudad en tres planos, autopista y viaducto del tren.
        for (i = 0; i < w.edif.length; i++) {
            var e = w.edif[i];
            var neb = e.cap === 0 ? 0.42 : (e.cap === 1 ? 0.2 : 0.04);
            var ce = mix(lit(e.col, P), P.haze, neb + P.fog * 0.4);
            if (e.cap === 1 && i % 7 === 3) {
                // La autopista pasa entre el plano medio y el cercano.
            }
            brV(ctx, w, e.x, e.top, e.w, 150 - e.top, css(ce));
            brV(ctx, w, e.x + e.w - 2, e.top, 2, 150 - e.top, css(mul(ce, 0.8)));
            brV(ctx, w, e.x, e.top, 1, 150 - e.top, css(mix(ce, [255, 255, 255], 0.12)));
            if (e.corona) brV(ctx, w, e.x + 3, e.top - 3, e.w - 6, 3, css(mul(ce, 0.92)));
            if (e.tinaco) {
                brV(ctx, w, e.x + 4, e.top - 6, 6, 5, css(mix(lit([122, 86, 66], P), P.haze, neb)));
                brV(ctx, w, e.x + 4, e.top - 7, 6, 1, css(mul(ce, 0.6)));
                brV(ctx, w, e.x + 5, e.top - 1, 1, 1, css(mul(ce, 0.6)));
                brV(ctx, w, e.x + 8, e.top - 1, 1, 1, css(mul(ce, 0.6)));
            }
            if (e.ant) brV(ctx, w, e.ant.x, e.top - e.ant.h, 1, e.ant.h, css(mul(ce, 0.7)));
            if (P.snowCover > 0.12) brV(ctx, w, e.x, e.top, e.w, 1, CL([236, 240, 250], P));
            var cOff = css(mul(ce, 0.6));
            for (j = 0; j < e.wins.length; j++) {
                var wn = e.wins[j];
                var on = winOn(wn.id, t, occ * (e.cap === 0 ? 0.7 : 1));
                brV(ctx, w, wn.x, wn.y, wn.w, wn.h, on ? css(mix(wn.cal ? [255, 214, 136] : [186, 224, 255], P.haze, neb * 0.6)) : cOff);
            }
            if (e.cap === 1 && e === w.edif[w.edif.length - 1]) { /* nada */ }
        }
        // Autopista lejana (los autos pasan en la capa de vida).
        brV(ctx, w, B.x0, 131, B.x1 - B.x0, 5, CL([70, 72, 88], P));
        brV(ctx, w, B.x0, 131, B.x1 - B.x0, 1, CL([140, 140, 150], P));
        // Viaducto del tren elevado.
        var cVia = CL([58, 60, 76], P);
        brV(ctx, w, B.x0, 126, B.x1 - B.x0, 3, cVia);
        brV(ctx, w, B.x0, 125, B.x1 - B.x0, 1, CL([96, 98, 112], P));
        for (var px = B.x0 + 6; px < B.x1; px += 30) brV(ctx, w, px, 129, 3, 20, cVia);
        reflejosVidrio(ctx, w, P);

        // --- Techo: losa, vigas, ducto plateado.
        br(ctx, w, -hb, 0, hb * 2, 14, CC([70, 66, 72], P, cal * 0.5));
        for (var vx = -hb + 20; vx < hb; vx += 64) {
            br(ctx, w, vx, 0, 7, 14, CC([96, 66, 48], P, cal * 0.5));
            br(ctx, w, vx, 0, 1, 14, CC([130, 92, 66], P, cal * 0.5));
        }
        br(ctx, w, -hb, 4, hb * 2, 7, CC([168, 174, 184], P, cal * 0.4));
        br(ctx, w, -hb, 4, hb * 2, 1, CC([220, 224, 232], P, cal * 0.4));
        br(ctx, w, -hb, 10, hb * 2, 1, CC([120, 124, 134], P, cal * 0.4));
        for (var dx2 = -hb + 8; dx2 < hb; dx2 += 22) br(ctx, w, dx2, 4, 1, 7, CC([132, 136, 146], P, cal * 0.4));
        br(ctx, w, -hb, 13, hb * 2, 1, CC([46, 42, 50], P, 0));

        // --- Muros de ladrillo alrededor del ventanal.
        var lad = [164, 92, 72];
        var f = 4;
        paredLadrillo(ctx, w, P, -hb, B.x0 - f, 14, 186, lad, cal);
        paredLadrillo(ctx, w, P, B.x1 + f, hb, 14, 186, lad, cal);
        paredLadrillo(ctx, w, P, B.x0 - f, B.x1 + f, 14, B.y0 - f, lad, cal);
        paredLadrillo(ctx, w, P, B.x0 - f, B.x1 + f, B.y1 + 4, 186, lad, cal);
        // Marco de acero, parteluces y travesaños.
        var cM = CC([40, 44, 56], P, cal * 0.3), cML = CC([86, 92, 108], P, cal * 0.3);
        br(ctx, w, B.x0 - f, B.y0 - f, B.x1 - B.x0 + 2 * f, f, cM);
        br(ctx, w, B.x0 - f, B.y0 - f, f, B.y1 - B.y0 + f, cM);
        br(ctx, w, B.x1, B.y0 - f, f, B.y1 - B.y0 + f, cM);
        br(ctx, w, B.x0 - f, B.y0 - f, B.x1 - B.x0 + 2 * f, 1, cML);
        for (i = 0; i < B.mx.length; i++) { br(ctx, w, B.mx[i], B.y0, 2, B.y1 - B.y0, cM); br(ctx, w, B.mx[i], B.y0, 1, B.y1 - B.y0, cML); }
        for (i = 0; i < B.my.length; i++) { br(ctx, w, B.x0, B.my[i], B.x1 - B.x0, 2, cM); br(ctx, w, B.x0, B.my[i], B.x1 - B.x0, 1, cML); }
        // Remaches y manija de la hoja que abre.
        for (i = 0; i < B.mx.length; i++) for (j = 0; j < B.my.length; j++) br(ctx, w, B.mx[i], B.my[j], 2, 2, cML);
        br(ctx, w, -4, 86, 1, 4, cML);
        // Alféizar de concreto.
        br(ctx, w, B.x0 - 7, B.y1, B.x1 - B.x0 + 14, 4, CC([176, 170, 164], P, cal));
        br(ctx, w, B.x0 - 7, B.y1, B.x1 - B.x0 + 14, 1, CC([222, 216, 208], P, cal));
        br(ctx, w, B.x0 - 6, B.y1 + 4, B.x1 - B.x0 + 12, 1, CC([92, 60, 50], P, 0));

        // --- Piso y zócalo.
        pisoDuela(ctx, w, P, [134, 90, 60], cal);
        zocalo(ctx, w, P, -hb, hb, [72, 52, 44], cal, 5);
        tapete(ctx, w, P, -16, 214, 242, 156, 184, [[52, 70, 96], [70, 94, 126], [222, 206, 172], [214, 154, 70]], cal, "rombos");
        parcheLuz(ctx, w, P);

        // --- Relleno de los costados en pantallas anchas.
        for (i = 0; i < w.relleno.length; i++) {
            var rl = w.relleno[i];
            if (rl.tipo === "planta") planta(ctx, w, P, rl.x, 214, rl.e, rl.p, [214, 206, 196], cal, 0);
            else {
                br(ctx, w, rl.x - 14, 100, 28, 3, CC([110, 74, 50], P, cal));
                dibujarRepisa(ctx, w, P, rl.x - 13, 100, rl.items, cal);
                cuadro(ctx, w, P, rl.x - 8, 120, 16, 20, "paisaje", cal, i);
            }
        }

        // --- Cuadros y reloj de pared.
        for (i = 0; i < w.cuadros.length; i++) {
            var q = w.cuadros[i];
            if (q.tipo === "reloj") {
                bdi(ctx, w, q.x, q.y, 7, CC([46, 40, 44], P, cal));
                bdi(ctx, w, q.x, q.y, 6, CC([242, 236, 222], P, cal));
                for (var k = 0; k < 12; k += 3) br(ctx, w, q.x + Math.round(Math.sin(k / 6 * Math.PI) * 5), q.y - Math.round(Math.cos(k / 6 * Math.PI) * 5), 1, 1, CC([60, 50, 50], P, cal));
            } else cuadro(ctx, w, P, q.x, q.y, q.w, q.h, q.tipo, cal, q.sem);
        }

        // --- Librero alto.
        var L = w.estante, mad = [104, 70, 48];
        br(ctx, w, L.x0, L.top, L.x1 - L.x0, L.pie - L.top, CC(mul(mad, 0.62), P, cal));
        br(ctx, w, L.x0, L.top, 3, L.pie - L.top, CC(mad, P, cal));
        br(ctx, w, L.x1 - 3, L.top, 3, L.pie - L.top, CC(mad, P, cal));
        br(ctx, w, L.x0 - 1, L.top - 2, L.x1 - L.x0 + 2, 3, CC(mix(mad, [240, 220, 190], 0.2), P, cal));
        for (i = 0; i < 5; i++) {
            var ys = L.top + 24 + i * 24;
            br(ctx, w, L.x0 + 2, ys, L.x1 - L.x0 - 4, 2, CC(mad, P, cal));
            br(ctx, w, L.x0 + 2, ys, L.x1 - L.x0 - 4, 1, CC(mix(mad, [255, 236, 210], 0.22), P, cal));
            dibujarRepisa(ctx, w, P, L.x0 + 3, ys, L.repisas[i], cal);
        }
        planta(ctx, w, P, L.x0 + 36, L.top - 2, 0.8, "pothos", [226, 220, 210], cal, 0);
        br(ctx, w, L.x0 + 6, L.top - 9, 5, 7, CC([86, 130, 164], P, cal));
        br(ctx, w, L.x0 + 7, L.top - 11, 3, 2, CC([86, 130, 164], P, cal));

        // --- Lámpara de pie (la pantalla se enciende en ambient).
        var lp = w.lamparaPie;
        br(ctx, w, lp.x - 5, 213, 10, 2, CC([44, 42, 48], P, cal));
        br(ctx, w, lp.x, 124, 1, 90, CC([60, 58, 64], P, cal));
        for (var r0 = 0; r0 < 13; r0++) br(ctx, w, lp.x - 5 - r0 * 0.3, 111 + r0, 10 + r0 * 0.6, 1, CC([232, 214, 178], P, cal));
        br(ctx, w, lp.x - 9, 123, 18, 1, CC([180, 150, 110], P, cal));

        // --- Sillón de lectura (de perfil, mirando a la derecha) y mesita.
        var cS = [176, 98, 62], cSD = mul(cS, 0.74), cSL = mix(cS, [255, 232, 200], 0.2);
        br(ctx, w, -168, 166, 9, 44, CC(cSD, P, cal));
        br(ctx, w, -168, 166, 9, 2, CC(cSL, P, cal));
        br(ctx, w, -164, 196, 30, 10, CC(cS, P, cal));
        br(ctx, w, -164, 196, 30, 2, CC(cSL, P, cal));
        br(ctx, w, -160, 188, 24, 4, CC(cSD, P, cal));
        br(ctx, w, -138, 188, 4, 18, CC(cSD, P, cal));
        br(ctx, w, -165, 206, 2, 8, CC([60, 40, 30], P, cal));
        br(ctx, w, -137, 206, 2, 8, CC([60, 40, 30], P, cal));
        br(ctx, w, -160, 191, 10, 5, CC([228, 214, 186], P, cal));   // cojín
        br(ctx, w, -128, 196, 12, 2, CC([92, 64, 46], P, cal));
        br(ctx, w, -123, 198, 2, 16, CC([70, 48, 36], P, cal));
        br(ctx, w, -127, 192, 8, 2, CC([70, 120, 160], P, cal));
        br(ctx, w, -126, 190, 7, 2, CC([224, 170, 80], P, cal));

        // --- Radiador bajo el ventanal y costilla de Adán.
        var cR = [196, 200, 206];
        for (i = 0; i < 6; i++) {
            br(ctx, w, -116 + i * 4, 162, 3, 22, CC(mul(cR, i % 2 ? 0.9 : 1), P, cal));
            br(ctx, w, -116 + i * 4, 162, 1, 22, CC(mix(cR, [255, 255, 255], 0.3), P, cal));
        }
        br(ctx, w, -117, 166, 25, 2, CC(mul(cR, 0.8), P, cal));
        br(ctx, w, -117, 180, 25, 2, CC(mul(cR, 0.8), P, cal));
        br(ctx, w, -92, 176, 3, 2, CC([200, 60, 50], P, cal));

        dibujarEscritorio(ctx, w, P, cal);
        dibujarCredenza(ctx, w, P, cal);
        planta(ctx, w, P, -86, 222, 1.25, "monstera", [214, 206, 196], cal, 0);

        // --- Sofá frente a la pared derecha.
        var Sf = w.sofa, cF = [72, 108, 112], cFD = mul(cF, 0.74), cFL = mix(cF, [230, 250, 240], 0.2);
        br(ctx, w, Sf.x0 + 4, 172, Sf.x1 - Sf.x0 - 8, 24, CC(cFD, P, cal));
        br(ctx, w, Sf.x0 + 4, 172, Sf.x1 - Sf.x0 - 8, 2, CC(cF, P, cal));
        for (i = 0; i < 2; i++) {
            var cx0 = Sf.x0 + 9 + i * 31;
            br(ctx, w, cx0, 175, 29, 20, CC(cF, P, cal));
            br(ctx, w, cx0, 175, 29, 1, CC(cFL, P, cal));
            br(ctx, w, cx0 + 14, 177, 1, 16, CC(cFD, P, cal));
        }
        br(ctx, w, Sf.x0 + 6, 196, Sf.x1 - Sf.x0 - 12, 8, CC(cF, P, cal));
        br(ctx, w, Sf.x0 + 6, 196, Sf.x1 - Sf.x0 - 12, 1, CC(cFL, P, cal));
        br(ctx, w, Sf.x0 + 6, 204, Sf.x1 - Sf.x0 - 12, 6, CC(cFD, P, cal));
        br(ctx, w, Sf.x0, 184, 8, 26, CC(cF, P, cal));
        br(ctx, w, Sf.x1 - 8, 184, 8, 26, CC(cF, P, cal));
        br(ctx, w, Sf.x0, 184, 8, 2, CC(cFL, P, cal));
        br(ctx, w, Sf.x1 - 8, 184, 8, 2, CC(cFL, P, cal));
        br(ctx, w, Sf.x0 + 2, 210, 2, 4, CC([50, 36, 30], P, cal));
        br(ctx, w, Sf.x1 - 4, 210, 2, 4, CC([50, 36, 30], P, cal));
        br(ctx, w, Sf.x0 + 12, 186, 12, 10, CC([232, 196, 104], P, cal));
        br(ctx, w, Sf.x0 + 12, 186, 12, 1, CC([252, 224, 150], P, cal));
        br(ctx, w, Sf.x1 - 30, 188, 10, 8, CC([214, 112, 92], P, cal));
        // Cobija doblada sobre el brazo.
        br(ctx, w, Sf.x1 - 9, 182, 10, 12, CC([226, 220, 206], P, cal));
        for (i = 0; i < 4; i++) br(ctx, w, Sf.x1 - 9, 184 + i * 3, 10, 1, CC([190, 80, 80], P, cal));

        // Mesa de centro baja frente al sofá con revistas, taza y suculenta; puf.
        br(ctx, w, 136, 228, 50, 3, CC([150, 108, 72], P, cal));
        br(ctx, w, 136, 228, 50, 1, CC([196, 150, 106], P, cal));
        br(ctx, w, 139, 231, 2, 8, CC([60, 50, 46], P, cal));
        br(ctx, w, 181, 231, 2, 8, CC([60, 50, 46], P, cal));
        br(ctx, w, 142, 226, 12, 2, CC([220, 110, 90], P, cal));
        br(ctx, w, 144, 225, 11, 1, CC([90, 130, 180], P, cal));
        br(ctx, w, 162, 223, 4, 5, CC([240, 236, 228], P, cal));
        planta(ctx, w, P, 175, 228, 0.55, "suculenta", [70, 72, 82], cal, 0);
        bel(ctx, w, 112, 240, 9, 5, CC([200, 150, 80], P, cal));
        bel(ctx, w, 112, 237, 9, 3, CC([226, 180, 110], P, cal));

        // Repisa con plantitas sobre el sofá y guitarra colgada.
        br(ctx, w, 154, 142, 30, 2, CC([110, 74, 50], P, cal));
        planta(ctx, w, P, 160, 142, 0.6, "pothos", [230, 226, 214], cal, 0);
        planta(ctx, w, P, 172, 142, 0.55, "cactus", [196, 110, 78], cal, 0);
        br(ctx, w, 178, 136, 4, 6, CC([200, 170, 120], P, cal));
        dibujarGuitarra(ctx, w, P, cal);

        // --- Puerta de entrada.
        var Pu = w.puerta;
        br(ctx, w, Pu.x0 - 3, Pu.top - 3, Pu.x1 - Pu.x0 + 6, 186 - Pu.top + 3, CC([226, 220, 206], P, cal));
        br(ctx, w, Pu.x0, Pu.top, Pu.x1 - Pu.x0, 186 - Pu.top, CC([60, 70, 84], P, cal));
        br(ctx, w, Pu.x0 + 3, Pu.top + 4, Pu.x1 - Pu.x0 - 6, 34, CC([70, 82, 98], P, cal));
        br(ctx, w, Pu.x0 + 3, Pu.top + 44, Pu.x1 - Pu.x0 - 6, 34, CC([70, 82, 98], P, cal));
        br(ctx, w, Pu.x0 + 3, Pu.top + 4, Pu.x1 - Pu.x0 - 6, 1, CC([96, 108, 124], P, cal));
        br(ctx, w, Pu.x0 + 3, Pu.top + 44, Pu.x1 - Pu.x0 - 6, 1, CC([96, 108, 124], P, cal));
        br(ctx, w, Pu.x0 + 4, Pu.top + 44, 2, 4, CC([214, 180, 90], P, cal));
        // Tapete de bienvenida y perchero.
        br(ctx, w, Pu.x0 - 2, 188, Pu.x1 - Pu.x0 + 4, 4, CC([150, 110, 70], P, cal));
        br(ctx, w, Pu.x0 - 12, 120, 2, 66, CC([70, 50, 40], P, cal));
        br(ctx, w, Pu.x0 - 16, 120, 10, 2, CC([70, 50, 40], P, cal));
        br(ctx, w, Pu.x0 - 17, 122, 5, 22, CC([186, 96, 70], P, cal));
        br(ctx, w, Pu.x0 - 10, 122, 4, 16, CC([60, 80, 110], P, cal));
        br(ctx, w, Pu.x0 - 18, 118, 7, 3, CC([60, 56, 60], P, cal));

        // Cables y contacto.
        dibujarCableB(ctx, w, 8, 183, 30, 186, 6, CC([30, 30, 36], P, 0));
        br(ctx, w, 30, 180, 4, 5, CC([230, 226, 216], P, cal));
        // Lámparas colgantes: cables y pantallas (el foco se enciende en ambient).
        for (i = 0; i < w.colgantes.xs.length; i++) {
            var cx = w.colgantes.xs[i], largo = i === 1 ? 22 : 36;
            br(ctx, w, cx, 14, 1, largo, CC([30, 28, 34], P, 0));
            br(ctx, w, cx - 5, 14 + largo, 11, 3, CC([40, 46, 44], P, cal));
            br(ctx, w, cx - 3, 13 + largo, 7, 1, CC([40, 46, 44], P, cal));
            br(ctx, w, cx - 5, 14 + largo, 11, 1, CC([90, 100, 96], P, cal));
        }
    }

    // Cable colgante en base entre (x0, y0) y (x1, y1) con comba.
    function dibujarCableB(ctx, w, x0, y0, x1, y1, comba, col) {
        var px = x0, py = y0;
        for (var i = 1; i <= 12; i++) {
            var f = i / 12, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * comba;
            bln(ctx, w, px, py, x, y, 1, col);
            px = x; py = y;
        }
    }

    function dibujarGuitarra(ctx, w, P, cal) {
        var G = w.guitarra, x = G.x, y = G.y;
        br(ctx, w, x - 3, y - 2, 6, 2, CC([60, 50, 46], P, cal));
        br(ctx, w, x - 1, y, 2, 24, CC([84, 54, 38], P, cal));
        br(ctx, w, x - 2, y - 5, 4, 5, CC([60, 40, 30], P, cal));
        bel(ctx, w, x, y + 32, 7, 6, CC([200, 66, 58], P, cal));
        bel(ctx, w, x, y + 42, 9, 7, CC([200, 66, 58], P, cal));
        bel(ctx, w, x - 2, y + 40, 5, 4, CC([226, 98, 84], P, cal));
        br(ctx, w, x - 4, y + 34, 8, 3, CC([236, 230, 214], P, cal));
        br(ctx, w, x - 3, y + 42, 6, 2, CC([40, 36, 40], P, cal));
        br(ctx, w, x - 1, y + 46, 3, 2, CC([220, 200, 120], P, cal));
        br(ctx, w, x, y + 1, 1, 44, CC([230, 228, 220], P, cal * 0.5));
    }

    function dibujarEscritorio(ctx, w, P, cal) {
        var E = w.escritorio, mad = [168, 118, 76], cM = CC(mad, P, cal), cMD = CC(mul(mad, 0.72), P, cal), cML = CC(mix(mad, [255, 240, 214], 0.25), P, cal);
        var cMet = CC([40, 40, 46], P, cal);
        // Patas de horquilla.
        bln(ctx, w, E.x0 + 4, 183, E.x0 + 2, E.pie, 1, cMet);
        bln(ctx, w, E.x0 + 4, 183, E.x0 + 7, E.pie, 1, cMet);
        // Cajonera.
        br(ctx, w, 22, 183, 26, E.pie - 183, cM);
        for (var k = 0; k < 3; k++) {
            br(ctx, w, 24, 185 + k * 9, 22, 8, cMD);
            br(ctx, w, 24, 185 + k * 9, 22, 1, cM);
            br(ctx, w, 32, 188 + k * 9, 6, 1, CC([214, 190, 140], P, cal));
        }
        // Cubierta.
        br(ctx, w, E.x0, E.y, E.x1 - E.x0, 4, cM);
        br(ctx, w, E.x0, E.y, E.x1 - E.x0, 1, cML);
        br(ctx, w, E.x0, E.y + 4, E.x1 - E.x0, 1, cMD);
        // Brazo del monitor y monitor principal (la imagen va en life).
        var cC = CC([30, 32, 40], P, cal), cBase = CC([70, 74, 86], P, cal);
        br(ctx, w, -8, 166, 3, 11, cBase);
        br(ctx, w, -14, 176, 15, 1, cBase);
        br(ctx, w, -28, 140, 40, 27, cC);
        br(ctx, w, -28, 140, 40, 1, CC([70, 74, 90], P, cal));
        w.mon = { x: -27, y: 141, w: 38, h: 24 };
        br(ctx, w, 9, 141, 3, 3, CC([250, 220, 90], P, cal));   // notita
        br(ctx, w, 9, 145, 3, 3, CC([250, 140, 170], P, cal));
        // Laptop abierta.
        br(ctx, w, 18, 162, 22, 15, CC([170, 174, 184], P, cal));
        br(ctx, w, 16, 176, 26, 2, CC([196, 200, 208], P, cal));
        w.lap = { x: 19, y: 163, w: 20, h: 12 };
        // Teclado, libreta, taza, plantita y bocina.
        br(ctx, w, -54, 175, 24, 2, CC([224, 222, 216], P, cal));
        br(ctx, w, -54, 175, 24, 1, CC([250, 250, 246], P, cal));
        br(ctx, w, -24, 175, 4, 2, CC([224, 222, 216], P, cal));
        br(ctx, w, -76, 175, 14, 2, CC([236, 226, 196], P, cal));
        br(ctx, w, -66, 174, 1, 3, CC([60, 90, 160], P, cal));
        br(ctx, w, 42, 170, 5, 7, CC([228, 92, 76], P, cal));
        br(ctx, w, 47, 172, 1, 3, CC([228, 92, 76], P, cal));
        br(ctx, w, 42, 170, 5, 1, CC([80, 46, 30], P, cal));
        w.taza = { x: 44, y: 169 };
        br(ctx, w, -40, 166, 6, 11, CC([44, 44, 52], P, cal));
        bdi(ctx, w, -37, 171, 2, CC([90, 90, 100], P, cal));
        planta(ctx, w, P, 14, 177, 0.5, "suculenta", [236, 230, 220], cal, 0);
        // Lámpara de arquitecto (cabeza sobre la libreta).
        var cL = CC([226, 182, 84], P, cal);
        br(ctx, w, -80, 175, 7, 2, cBase);
        bln(ctx, w, -77, 175, -84, 152, 1.2, cL);
        bln(ctx, w, -84, 152, -66, 140, 1.2, cL);
        br(ctx, w, -70, 140, 9, 4, cL);
        br(ctx, w, -69, 144, 7, 1, CC(mul([226, 182, 84], 0.7), P, cal));
        w.lampEsc = { x: -65, y: 144 };
    }

    function dibujarCredenza(ctx, w, P, cal) {
        var C = w.credenza, mad = [120, 80, 54], cM = CC(mad, P, cal), cMD = CC(mul(mad, 0.66), P, cal), cML = CC(mix(mad, [255, 236, 210], 0.22), P, cal);
        br(ctx, w, C.x0, C.top, C.x1 - C.x0, C.pie - C.top - 3, cM);
        br(ctx, w, C.x0, C.top, C.x1 - C.x0, 1, cML);
        br(ctx, w, C.x0 + 2, C.top + 3, 26, C.pie - C.top - 9, cMD);
        // Discos de vinilo en el nicho.
        for (var k = 0; k < 11; k++) br(ctx, w, C.x0 + 3 + k * 2.2, C.top + 6 + (k % 3), 2, C.pie - C.top - 15 - (k % 3), CC(PAL_FUNDAS[(k * 7 + 3) % PAL_FUNDAS.length], P, cal));
        br(ctx, w, C.x0 + 30, C.top + 3, 23, C.pie - C.top - 9, cM);
        br(ctx, w, C.x0 + 30, C.top + 3, 1, C.pie - C.top - 9, cMD);
        br(ctx, w, C.x0 + 41, C.top + 3, 1, C.pie - C.top - 9, cMD);
        br(ctx, w, C.x0 + 38, C.top + 12, 1, 3, cML);
        br(ctx, w, C.x0 + 43, C.top + 12, 1, 3, cML);
        br(ctx, w, C.x0 + 3, C.pie - 3, 2, 3, cMD);
        br(ctx, w, C.x1 - 5, C.pie - 3, 2, 3, cMD);
        // Tornamesa (el plato gira en life) y bocina.
        br(ctx, w, C.x0 + 3, C.top - 4, 24, 4, CC([50, 48, 58], P, cal));
        br(ctx, w, C.x0 + 3, C.top - 4, 24, 1, CC([96, 94, 108], P, cal));
        br(ctx, w, C.x0 + 30, C.top - 16, 9, 16, CC([60, 50, 46], P, cal));
        bdi(ctx, w, C.x0 + 34.5, C.top - 6, 2.5, CC([30, 28, 32], P, cal));
        bdi(ctx, w, C.x0 + 34.5, C.top - 12, 1.5, CC([30, 28, 32], P, cal));
        // Cojín del gato.
        br(ctx, w, C.x0 + 40, C.top - 3, 16, 3, CC([200, 120, 120], P, cal));
        br(ctx, w, C.x0 + 40, C.top - 3, 16, 1, CC([234, 160, 156], P, cal));
    }

    function frenteEstudio(ctx, w, P) {
        var N = nk(P), cal = N * 0.18, hb = w.halfB;
        // Planta grande en la esquina de abajo a la izquierda y cajón de discos a la derecha.
        planta(ctx, w, P, -228, w.H / w.u + 6, 1.9, "monstera", [70, 72, 82], cal, 0);
        var x0 = 208;
        br(ctx, w, x0, 250, 30, 22, CC([150, 108, 70], P, cal));
        br(ctx, w, x0, 250, 30, 1, CC([200, 160, 116], P, cal));
        for (var k = 0; k < 8; k++) br(ctx, w, x0 + 2 + k * 3.4, 242 + (k % 3), 3, 9, CC(PAL_FUNDAS[(k * 5 + 1) % PAL_FUNDAS.length], P, cal));
        br(ctx, w, x0 + 2, 258, 26, 1, CC([110, 78, 50], P, cal));
    }

    function ambienteEstudio(ctx, w, P, t) {
        var N = nk(P), i;
        limpiarFuera(ctx, w);
        // Balizas de las antenas.
        for (i = 0; i < w.edif.length; i++) {
            var e = w.edif[i];
            if (e.ant && (OPT.noFlash || (t * 0.8 + e.ant.ph) % 2 < 1.1)) {
                if (N > 0.3) { ctx.globalAlpha = 0.3; brV(ctx, w, e.ant.x - 1, e.top - e.ant.h - 1, 3, 3, "#ff4848"); ctx.globalAlpha = 1; }
                brV(ctx, w, e.ant.x, e.top - e.ant.h, 1, 1, N > 0.3 ? "#ff5a5a" : "#c84848");
            }
            if (e.anuncio && N > 0.3) {
                var k = Math.floor(t * (OPT.noFlash ? 0.3 : 1) + e.anuncio.ph) % 3;
                brV(ctx, w, e.x + 3, e.top + 4, e.w - 6, 5, css(mix(e.anuncio.col, [255, 255, 255], k === 0 ? 0.3 : 0)));
                brV(ctx, w, e.x + 5, e.top + 6, (e.w - 10) * (k + 1) / 3, 1, "#fff6e0");
            }
        }
        dibujarNieveVentanas(ctx, w, P);
        // Guías del pothos del librero.
        var L = w.estante;
        guiaColgante(ctx, w, P, L.x0 + 41, L.top - 2, 26, N * 0.2, t, 1.3);
        guiaColgante(ctx, w, P, L.x0 + 31, L.top - 1, 16, N * 0.2, t, 2.1);
        guiaColgante(ctx, w, P, 163, 142, 14, N * 0.2, t, 0.7);
        // Reloj de pared con la hora real.
        var q = w.cuadros[5], hr = P.hour;
        var am = (hr % 12) / 12 * Math.PI * 2, an = (hr % 1) * Math.PI * 2;
        var cH = CC([40, 34, 40], P, 0);
        bln(ctx, w, q.x, q.y, q.x + Math.sin(am) * 3, q.y - Math.cos(am) * 3, 1, cH);
        bln(ctx, w, q.x, q.y, q.x + Math.sin(an) * 4.6, q.y - Math.cos(an) * 4.6, 1, cH);
        // Luces: lámpara del escritorio, lámpara de pie y colgantes.
        var E = w.escritorio;
        if (E.lampara) {
            var aL = 0.25 + 0.55 * N;
            br(ctx, w, -69, 144, 7, 1, "#fff4c8");
            cono(ctx, w, -65, 145, 6, 176, 34, "#ffd890", aL);
            haloE(ctx, w, -62, 177, 26, 4, "#ffd890", aL * 0.8);
            if (N > 0.2) halo(ctx, w, -65, 142, 12, "#ffe2a0", aL * 0.7);
        }
        if (w.lamparaPie.on && N > 0.15) {
            var lp = w.lamparaPie;
            for (var r0 = 2; r0 < 12; r0++) br(ctx, w, lp.x - 5 - r0 * 0.3 + 1, 111 + r0, 8 + r0 * 0.6, 1, "#ffe6b0");
            halo(ctx, w, lp.x, 118, 20, "#ffd08a", 0.55 * N);
            haloE(ctx, w, lp.x + 8, 214, 30, 6, "#ffd590", 0.5 * N);
        }
        if (w.colgantes.on && N > 0.15) {
            for (i = 0; i < w.colgantes.xs.length; i++) {
                var cx = w.colgantes.xs[i], yb = 14 + (i === 1 ? 22 : 36) + 3;
                br(ctx, w, cx - 2, yb, 5, 2, "#fff0c0");
                halo(ctx, w, cx, yb + 2, 15, "#ffcf88", 0.5 * N);
            }
        }
        // Resplandor del monitor en la pared y sobre quien trabaja.
        var colM = ["#7cc8ff", "#7cf0b0", "#e080ff", "#ffb070"][E.tema];
        haloE(ctx, w, -8, 152, 34, 18, colM, 0.12 + 0.3 * N);
        if (w.credenza.musica && N > 0.3) halo(ctx, w, 67, 174, 6, "#ff9080", 0.3 * N);
    }

    function limpiarFuera(ctx, w) {
        // Borra lo que el motor dibujó en la capa de ambiente fuera de los cristales.
        var W = w.W, H = w.H, i;
        var top = H, bot = 0;
        for (i = 0; i < w.vents.length; i++) { top = Math.min(top, w.vents[i].y0); bot = Math.max(bot, w.vents[i].y1); }
        ctx.clearRect(0, 0, W, top);
        ctx.clearRect(0, bot + 1, W, H - bot - 1);
        var x = 0;
        var vs = w.vents.slice().sort(function (a, b) { return a.x0 - b.x0; });
        for (i = 0; i < vs.length; i++) {
            var V = vs[i];
            ctx.clearRect(x, top, V.x0 - x, bot - top + 1);
            ctx.clearRect(V.x0, top, V.x1 - V.x0 + 1, V.y0 - top);
            ctx.clearRect(V.x0, V.y1 + 1, V.x1 - V.x0 + 1, bot - V.y1);
            if (V.topY) for (var cx = V.x0; cx <= V.x1; cx++) { var ty = V.topY[cx - V.x0]; if (ty > V.y0) ctx.clearRect(cx, V.y0, 1, ty - V.y0); }
            x = V.x1 + 1;
        }
        ctx.clearRect(x, top, W - x, bot - top + 1);
    }

    function pasoEstudio(w, dt, hour, P) {
        var R = Math.random, i;
        w.hour = hour;
        var C = w.credenza;
        if (C.musica) C.giro += dt * 3.5;
        if (C.notas > 0) C.notas -= dt;
        if (C.musica && R() < (C.notas > 0 ? 3 : 0.35) * dt) flotar(w, "nota", C.x0 + 14 + (R() - 0.5) * 6, C.top - 10, pick(R, ["#ffe08a", "#ffb0c8", "#a8e0ff"]));
        if (w.escritorio.vapor > 0) w.escritorio.vapor -= dt;
        if (w.guitarra.vib > 0) w.guitarra.vib -= dt;
        if (w.puerta.abierta > 0) w.puerta.abierta -= dt;
        if (w.riego > 0) { w.riego -= dt; if (R() < 2 * dt) flotar(w, "hoja", -86 + R() * 14, 186); }
        if (w.golpe) { w.golpe.e += dt; if (w.golpe.e > 0.7) w.golpe = null; }
        pasoFlot(w, dt);
        pasoGotas(w, dt);
        for (i = 0; i < w.gente.length; i++) pasoPersona(w, w.gente[i], dt);
        var tb = w.trab, vs = w.vis;
        var charla = !vs.fuera && vs.acc && vs.acc.brazo === "charla";
        tb.mira = charla || (tb.acc && tb.acc.mira) ? 1 : 0;
        // Mascotas.
        pasoGato(w, w.gato, dt, R);
        pasoGato(w, w.gatito, dt, R);
        var b = w.estambre;
        pasoPelota(b, dt);
        b.hilo = null;
        // El gatito junto al gato grande: el grande lo acicala.
        if (Math.abs(w.gatito.x - w.gato.x) < 16 && w.gato.h < 1 && w.gatito.h < 1 && w.gatito.st === "sentado" && w.gato.st !== "dormir" && R() < 0.4 * dt) {
            w.gato.st = "acicalar"; w.gato.tm = 3; w.gato.d = w.gatito.x > w.gato.x ? 1 : -1;
        }
        // Tren, autos, avión.
        var T = w.tren;
        if (T.activo) {
            T.x += T.d * 38 * dt;
            if (T.x * T.d > 220) { T.activo = false; T.tm = 10 + R() * 18; }
        } else if ((T.tm -= dt) <= 0) { T.activo = true; T.d = R() < 0.5 ? 1 : -1; T.x = -T.d * 200; }
        for (i = 0; i < w.autos.length; i++) {
            var a = w.autos[i];
            a.x += a.d * a.v * dt;
            if (a.x > 124) a.x = -124; if (a.x < -124) a.x = 124;
        }
        var Av = w.avion;
        Av.x += Av.d * Av.v * dt;
        if (Av.x * Av.d > 140) { Av.d = R() < 0.5 ? 1 : -1; Av.x = -Av.d * 140; Av.y = 34 + R() * 26; }
        // Palomas en la cornisa del ventanal y parvadas.
        pasoPajaros(w, w.palomas, dt, R, { x0: -110, x1: 110, y: 148, max: 3, ritmo: hour > 6 && hour < 19.5 && w.rain < 0.4 ? 0.06 : 0, cols: [[150, 150, 168], [120, 116, 130], [180, 170, 160]] });
        pasoParvada(w, dt, R, hour);
        recortarExterior(w);
    }

    // Parvada que cruza el cielo por el ventanal (base).
    function pasoParvada(w, dt, R, hour) {
        var F = w.parvada;
        if (F) {
            F.x += F.d * 22 * dt;
            if (F.x * F.d > w.halfB + 40) w.parvada = null;
        } else if (hour > 6 && hour < 19 && R() < 0.012 * dt * 12) {
            var d = R() < 0.5 ? 1 : -1, n = ri(R, 4, 8), aves = [];
            for (var i = 0; i < n; i++) aves.push({ dx: -i * 5 - R() * 3, dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3 + R() * 2, ph: R() * 6 });
            w.parvada = { x: -d * (w.halfB + 30), y: 40 + R() * 30, d: d, aves: aves };
        }
    }
    function dibujarParvada(ctx, w, P, t) {
        var F = w.parvada;
        if (!F) return;
        var col = css(mix(P.cs, [24, 24, 40], 0.6)), s = Math.max(1, Math.round(w.u));
        for (var i = 0; i < F.aves.length; i++) {
            var a = F.aves[i], x = bx(w, F.x + a.dx * F.d), y = by(w, F.y + a.dy + Math.sin(t * 2 + a.ph));
            var up = Math.floor(t * 5 + a.ph) % 2;
            rectCielo(ctx, w, x, y + (up ? 0 : s), s, s, col);
            rectCielo(ctx, w, x + s, y + (up ? s : 0), s, s, col);
            rectCielo(ctx, w, x + 2 * s, y + (up ? 0 : s), s, s, col);
        }
    }

    function vidaEstudio(ctx, w, P, t) {
        var N = nk(P), cal = N * 0.25, i;
        var V = w.vents[0];
        // --- Exterior: avión, parvada, tren, autos, palomas.
        var Av = w.avion;
        if (N > 0.4) {
            if (OPT.noFlash || Math.floor(t * 1.6) % 2 === 0) rectCielo(ctx, w, bx(w, Av.x), by(w, Av.y), 1, 1, "#ff6060");
            rectCielo(ctx, w, bx(w, Av.x - Av.d * 2), by(w, Av.y), 1, 1, "#ffffff");
        } else {
            var cAv = css(mix(P.cl, [90, 94, 116], 0.55));
            rectCielo(ctx, w, bx(w, Av.x - 3), by(w, Av.y), Math.round(7 * w.u), Math.max(1, Math.round(w.u)), cAv);
            rectCielo(ctx, w, bx(w, Av.x - Av.d * 2), by(w, Av.y - 1), Math.max(1, Math.round(w.u)), Math.max(1, Math.round(w.u)), cAv);
        }
        dibujarParvada(ctx, w, P, t);
        for (i = 0; i < w.autos.length; i++) {
            var a = w.autos[i];
            var ca = a.d > 0 ? (N > 0.3 ? "#fff2c0" : CL([220, 220, 230], P)) : (N > 0.3 ? "#ff5050" : CL([190, 70, 70], P));
            brV(ctx, w, a.x, a.d > 0 ? 132 : 134, 3, 1, ca);
        }
        if (w.tren.activo) {
            var T = w.tren;
            for (var v = 0; v < 3; v++) {
                var x0 = T.x - T.d * v * 27 - 13;
                brV(ctx, w, x0, 118, 26, 8, CL([190, 196, 210], P));
                brV(ctx, w, x0, 118, 26, 1, CL([230, 234, 240], P));
                brV(ctx, w, x0, 124, 26, 1, CL([200, 80, 70], P));
                for (var k = 0; k < 5; k++) brV(ctx, w, x0 + 2 + k * 5, 120, 3, 3, N > 0.35 ? "#ffe29a" : CL([80, 110, 150], P));
            }
        }
        for (i = 0; i < w.palomas.length; i++) dibujarPajaro(ctx, w, w.palomas[i], P, t);
        dibujarGotas(ctx, w, P);
        if (w.golpe) {
            var g = w.golpe, rr = Math.round(g.e * 14 * w.u);
            ctx.globalAlpha = 0.7 * (1 - g.e / 0.7);
            rectV(ctx, w, g.x - rr, g.y, 2, 1, "#e8f4ff"); rectV(ctx, w, g.x + rr, g.y, 2, 1, "#e8f4ff");
            rectV(ctx, w, g.x, g.y - rr, 1, 2, "#e8f4ff"); rectV(ctx, w, g.x, g.y + rr, 1, 2, "#e8f4ff");
            ctx.globalAlpha = 1;
        }

        // --- Pantallas, tornamesa, vapor, cuerdas.
        dibujarPantallas(ctx, w, P, t);
        var C = w.credenza, cxT = C.x0 + 14, cyT = C.top - 5;
        bel(ctx, w, cxT, cyT, 9, 1.6, "#1c1a22");
        bel(ctx, w, cxT, cyT, 3, 0.8, CC(PAL_FUNDAS[C.funda], P, cal));
        var gx = cxT + Math.cos(C.giro) * 6;
        br(ctx, w, gx, cyT - 1, 1, 1, "#d0c8f0");
        bln(ctx, w, C.x0 + 25, C.top - 9, C.x0 + (C.musica ? 19 : 24), C.top - 6, 0.8, CC([200, 200, 210], P, cal));
        if (!(w.trab.brazo === "taza" && !w.trab.fuera)) vapor(ctx, w, w.taza.x, w.taza.y, P, t, w.escritorio.vapor > 0, 3);
        if (w.guitarra.vib > 0) {
            var vb = Math.sin(t * 30) > 0 ? 1 : -1;
            br(ctx, w, w.guitarra.x + vb * 0.6, w.guitarra.y + 2, 1, 40, "#fff4c8");
        }
        // Puerta abierta (alguien entra o sale).
        if (w.puerta.abierta > 0) {
            var Pu = w.puerta;
            br(ctx, w, Pu.x0, Pu.top, Pu.x1 - Pu.x0, 186 - Pu.top, CC([28, 24, 34], P, 0));
            br(ctx, w, Pu.x0, Pu.top, 6, 186 - Pu.top, CC([70, 82, 98], P, cal));
            br(ctx, w, Pu.x0 + 6, Pu.top, 1, 186 - Pu.top, CC([40, 46, 58], P, cal));
        }

        // --- Seres vivos ordenados por profundidad.
        var lista = [], tb = w.trab;
        lista.push({ y: tb.y, f: function () {
            if (tb.asiento && tb.asiento.espalda) { dibujarEspalda(ctx, w, tb, P, t, cal + 0.08); dibujarSilla(ctx, w, tb.silla, P, cal); }
            else { dibujarSilla(ctx, w, tb.silla, P, cal); }
        } });
        if (!(tb.asiento && tb.asiento.espalda)) lista.push({ y: tb.y + 0.1, f: function () { dibujarPersona(ctx, w, tb, P, t, cal + 0.08); } });
        var vs = w.vis;
        lista.push({ y: vs.asiento ? vs.y + 2 : vs.y, f: function () { dibujarPersona(ctx, w, vs, P, t, cal + 0.08); } });
        lista.push({ y: w.gato.y, f: function () { dibujarGato(ctx, w, w.gato, P, t, cal); } });
        lista.push({ y: w.gatito.y, f: function () { dibujarGato(ctx, w, w.gatito, P, t, cal); } });
        lista.push({ y: w.estambre.y - 0.5, f: function () { dibujarPelota(ctx, w, w.estambre, P, cal); } });
        dibujarOrdenado(lista);
        dibujarFlot(ctx, w, P);
        if (tb.mira && !vs.fuera && vs.acc && vs.acc.brazo === "charla") burbuja(ctx, w, vs.x - 2, vs.y - 74, t, "puntos");
    }

    // Silla de escritorio vista por detrás (respaldo de malla, pistón, estrella con ruedas).
    function dibujarSilla(ctx, w, S, P, cal) {
        var x = S.x, y = S.y, cS = CC([40, 44, 54], P, cal), cS2 = CC([60, 66, 80], P, cal), cMet = CC([140, 146, 160], P, cal);
        br(ctx, w, x - 11, y - 2, 22, 2, cS);
        br(ctx, w, x - 12, y, 3, 2, cS);
        br(ctx, w, x + 9, y, 3, 2, cS);
        br(ctx, w, x - 1, y, 2, 2, cS);
        br(ctx, w, x - 1, y - 12, 2, 10, cMet);
        br(ctx, w, x - 10, y - 15, 20, 3, cS);
        br(ctx, w, x - 9, y - 34, 18, 19, cS);
        br(ctx, w, x - 8, y - 33, 16, 17, cS2);
        for (var k = 0; k < 4; k++) br(ctx, w, x - 8, y - 31 + k * 4, 16, 1, cS);
        br(ctx, w, x - 9, y - 34, 18, 1, CC([90, 96, 112], P, cal));
    }

    function dibujarPantallas(ctx, w, P, t) {
        var M = w.mon, tema = w.escritorio.tema, i;
        br(ctx, w, M.x, M.y, M.w, M.h, tema === 2 ? "#1e1230" : "#121a26");
        if (tema === 0) {
            var cols = ["#78dcff", "#ffd478", "#9ef09e", "#ff92b2", "#c6a2ff"], sc = Math.floor(t * 2.2);
            for (i = 0; i < 11; i++) {
                var idL = i + sc, ind = Math.floor(hash2(idL, 5) * 3) * 2, lg = 4 + Math.floor(hash2(idL, 9) * 22);
                br(ctx, w, M.x + 2 + ind, M.y + 2 + i * 2, Math.min(lg, M.w - 4 - ind), 1, cols[idL % cols.length]);
            }
            if (OPT.noFlash || Math.floor(t * 3) % 2) br(ctx, w, M.x + 20, M.y + 21, 2, 1, "#ffffff");
        } else if (tema === 1) {
            br(ctx, w, M.x, M.y + 17, M.w, 7, "#3c8c64");
            br(ctx, w, M.x, M.y + 17, M.w, 1, "#74d090");
            for (i = 0; i < 4; i++) br(ctx, w, M.x + ((i * 11 - t * 8) % M.w + M.w) % M.w, M.y + 5 + (i % 2) * 3, 5, 2, "#e8f0ff");
            var jx = M.x + 8, jy = M.y + 13 - Math.round(Math.abs(Math.sin(t * 4)) * 6);
            br(ctx, w, jx, jy, 3, 4, "#ffd864");
            br(ctx, w, M.x + ((30 - t * 14) % M.w + M.w) % M.w, M.y + 14, 3, 3, "#e05050");
        } else if (tema === 2) {
            bdi(ctx, w, M.x + M.w / 2, M.y + 11, 6, "#ff6ea8");
            for (i = 0; i < 3; i++) br(ctx, w, M.x + M.w / 2 - 6, M.y + 9 + i * 2.6, 13, 1, "#1e1230");
            br(ctx, w, M.x, M.y + 15, M.w, 9, "#3a1e5c");
            for (i = 0; i < 4; i++) br(ctx, w, M.x, M.y + 16 + ((i * 2 + t * 3) % 8), M.w, 1, "#c050d0");
        } else {
            var txt = horaTexto(P.hour);
            textoBase(ctx, w, txt, M.x + 8, M.y + 8, "#9ee8ff");
            br(ctx, w, M.x + 4, M.y + 18, Math.round((P.hour % 1) * (M.w - 8)), 2, "#5aa0c0");
        }
        // Laptop: ecualizador.
        var Lp = w.lap;
        br(ctx, w, Lp.x, Lp.y, Lp.w, Lp.h, "#141824");
        for (i = 0; i < 6; i++) {
            var amp = w.credenza.musica ? 0.25 + 0.7 * Math.abs(Math.sin(t * (3 + (i % 3)) + i * 1.3)) : 0.1;
            var hgt = Math.max(1, Math.round(amp * (Lp.h - 2)));
            br(ctx, w, Lp.x + 1 + i * 3, Lp.y + Lp.h - 1 - hgt, 2, hgt, amp > 0.75 ? "#ff7888" : (amp > 0.45 ? "#ffd86e" : "#64f0b4"));
        }
    }

    function toqueEstudio(w, px, py) {
        var x = ax(w, px), y = ay(w, py), R = Math.random, i;
        var gt = w.gatito, ga = w.gato, b = w.estambre;
        if (Math.abs(x - gt.x) < 7 && y > gt.y - 10 - gt.h && y < gt.y + 3 - gt.h) {
            gt.salta = { x0: gt.x, x1: gt.x + (R() < 0.5 ? -8 : 8), h0: 0, h1: 0, f: 0, dur: 0.45 };
            b.vx = (R() < 0.5 ? -1 : 1) * 40; b.vy = 30;
            flotar(w, "corazon", gt.x - 3, gt.y - 16);
            return "gatito";
        }
        if (Math.abs(x - b.x) < 5 && Math.abs(y - b.y) < 6) { b.vx = (x < b.x ? 1 : -1) * 50; b.vy = 34; gt.meta = { x: b.x, y: b.y, h: 0, st: "acechar", tm: 0.8 }; gt.corre = true; return "estambre"; }
        if (Math.abs(x - ga.x) < 11 && y > ga.y - ga.h - 20 && y < ga.y - ga.h + 3) {
            ga.feliz = 3;
            if (ga.st === "dormir" || ga.st === "pan") { ga.st = "estirar"; ga.tm = 2.2; }
            else { ga.st = "acicalar"; ga.tm = 2.5; }
            flotar(w, "corazon", ga.x - 3, ga.y - ga.h - 24);
            return "gato";
        }
        var gente = [w.vis, w.trab];
        for (i = 0; i < gente.length; i++) {
            var p = gente[i];
            var hit = p.asiento && p.asiento.espalda ? (Math.abs(x - p.x) < 10 && y > p.y - 56 && y < p.y - 14) : tocaPersona(w, p, x, y);
            if (hit) { p.saludo = 2.4; flotar(w, "corazon", p.x - 3, p.y - 76); return "persona"; }
        }
        if (Math.abs(x - w.lampEsc.x) < 8 && Math.abs(y - w.lampEsc.y) < 8) { w.escritorio.lampara = !w.escritorio.lampara; return "lampara"; }
        var M = w.mon;
        if (x > M.x - 2 && x < M.x + M.w + 2 && y > M.y - 2 && y < M.y + M.h + 2) { w.escritorio.tema = (w.escritorio.tema + 1) % 4; return "monitor"; }
        if (Math.abs(x - 45) < 6 && y > 164 && y < 179) { w.escritorio.vapor = 4; return "taza"; }
        var C = w.credenza;
        if (x > C.x0 && x < C.x0 + 40 && y > C.top - 18 && y < C.top + 4) {
            if (C.musica && C.notas > 0) C.musica = false;
            else { C.musica = true; C.funda = (C.funda + 1) % PAL_FUNDAS.length; C.notas = 3; }
            return "tornamesa";
        }
        if (Math.abs(x - w.guitarra.x) < 9 && y > w.guitarra.y - 5 && y < w.guitarra.y + 50) {
            w.guitarra.vib = 1.6;
            for (i = 0; i < 4; i++) flotar(w, "nota", w.guitarra.x - 6 + R() * 12, w.guitarra.y + 30 - i * 4, "#ffd890");
            return "guitarra";
        }
        if (Math.abs(x - w.lamparaPie.x) < 9 && y > 108 && y < 214) { w.lamparaPie.on = !w.lamparaPie.on; return "lampara_pie"; }
        for (i = 0; i < w.colgantes.xs.length; i++) if (Math.abs(x - w.colgantes.xs[i]) < 7 && y > 14 && y < 56) { w.colgantes.on = !w.colgantes.on; return "colgantes"; }
        if (x > w.puerta.x0 && x < w.puerta.x1 && y > w.puerta.top && y < 186) {
            w.puerta.abierta = 1;
            if (w.vis.fuera && w.vis.acc && w.vis.acc.a === "salir") w.vis.acc.r = 0;
            return "puerta";
        }
        if ((x > -112 && x < -60 && y > 150 && y < 222) || (x > -246 && x < -200 && y > 230)) {
            w.riego = 1.5; for (i = 0; i < 3; i++) flotar(w, "hoja", x - 4 + R() * 8, y - 6);
            return "planta";
        }
        if (enCristal(w, px, py, 1)) {
            for (i = 0; i < w.palomas.length; i++) w.palomas[i].asusta = true;
            w.golpe = { x: Math.round(px), y: Math.round(py), e: 0 };
            if (P_night(w) > 0.45 && py < w.sky[clamp(Math.round(px), 0, w.W - 1)]) {
                w.meteors.push({ x: px, y: py, vx: (px < w.W / 2 ? 1 : -1) * 70, vy: 26, life: 0.8 });
                return "estrella";
            }
            if (!w.parvada) { w.parvada = { x: -w.halfB - 20, y: 44 + R() * 20, d: 1, aves: [] }; for (i = 0; i < 6; i++) w.parvada.aves.push({ dx: -i * 5, dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3, ph: R() * 6 }); }
            return "ventana";
        }
        return null;
    }

    SCENES.estudio_alto = {
        create: crearEstudio, draw: dibujarEstudio, front: frenteEstudio, ambient: ambienteEstudio,
        step: pasoEstudio, life: vidaEstudio, tint: matizEstudio, poke: toqueEstudio
    };

    // ======================================================================================
    // 7. Escena: Recámara con Plantas (recamara_plantas)
    // ======================================================================================

    function crearRecamara(W, H, seed, opts) {
        var R = rng(seed || 202), i, x;
        var w = mundoBase(W, H, opts, "recamara_plantas");
        var hb = w.halfB;

        var V = agregarVentana(w, { x0: -88, x1: 88, y0: 30, y1: 146, arcH: 26, mx: [-1], mg: 2, my: [98] });
        w.yW = V.y1; w.base = V.y1 - by(w, 8); w.axis = w.base;
        w.span = [clamp(V.x0 / W + 0.04, 0.02, 0.45), clamp(V.x1 / W - 0.04, 0.55, 0.98)];

        // Exterior: lomas, dos hileras de casas con tejas, árbol grande con rama.
        w.lomas = [];
        for (x = -92; x <= 92; x++) w.lomas.push(Math.round(104 + Math.sin(x * 0.045 + 1.3) * 5 + Math.sin(x * 0.11) * 2));
        w.casas = [];
        var id = 1;
        for (var fila = 0; fila < 2; fila++) {
            x = -100 + ri(R, 0, 8);
            while (x < 100) {
                var cw = fila ? ri(R, 22, 32) : ri(R, 12, 18);
                var c = {
                    x: x, w: cw, fila: fila,
                    base: fila ? 150 : 130, muro: fila ? ri(R, 18, 24) : ri(R, 9, 13), techo: fila ? ri(R, 9, 13) : ri(R, 5, 8),
                    col: pick(R, [[232, 214, 186], [222, 176, 150], [196, 210, 196], [236, 200, 160], [210, 190, 214], [240, 232, 222]]),
                    teja: pick(R, [[176, 84, 62], [156, 76, 58], [140, 90, 70], [96, 92, 104]]),
                    chim: R() < 0.55 ? ri(R, 3, cw - 6) : -1, wins: []
                };
                var nv = fila ? (cw > 26 ? 2 : 1) : 1;
                for (var k = 0; k < nv; k++) c.wins.push({ x: x + Math.round(cw * (nv === 1 ? 0.5 : (k ? 0.72 : 0.28))) - (fila ? 2 : 1), id: id++, cal: R() < 0.8 });
                w.casas.push(c);
                x += cw + ri(R, fila ? 2 : 0, fila ? 8 : 3);
            }
        }
        w.humo = [];
        for (i = 0; i < w.casas.length; i++) if (w.casas[i].chim >= 0 && w.casas[i].fila === 1) w.humo.push(i);
        iniciarCielo(w);
        for (x = -92; x <= 92; x++) subirCielo(w, bx(w, x), bx(w, x + 1), by(w, w.lomas[x + 92]));
        for (i = 0; i < w.casas.length; i++) {
            var cs = w.casas[i];
            subirCielo(w, bx(w, cs.x), bx(w, cs.x + cs.w), by(w, cs.base - cs.muro - cs.techo * 0.6));
        }
        w.arbol = { x: -66, copas: [[-74, 54, 22, 18], [-52, 46, 18, 15], [-86, 78, 16, 16], [-40, 66, 16, 13], [-64, 84, 18, 12], [-18, 92, 10, 7]], rama: { x0: -46, y0: 108, x1: 16, y1: 102 } };
        w.arbol2 = { copas: [[80, 76, 16, 18], [66, 90, 12, 12], [88, 104, 12, 14]] };
        function subirCopas(lst) { for (var q = 0; q < lst.length; q++) { var C = lst[q]; subirCielo(w, bx(w, C[0] - C[2]), bx(w, C[0] + C[2]), by(w, C[1] - C[3] * 0.8)); } }
        subirCopas(w.arbol.copas); subirCopas(w.arbol2.copas);

        // Muebles.
        w.cama = { x0: -50, x1: 50, colchon: 194, pie: 214 };
        w.buro = { x0: -84, x1: -56, top: 186, lamp: true, lampOn: true };
        w.escalera = { x0: -152, x1: -112, pisos: [] };
        for (i = 0; i < 4; i++) {
            var pl = [];
            for (k = 0; k < 3; k++) pl.push({ dx: 5 + k * 11 + ri(R, -1, 1), tipo: pick(R, ["pothos", "helecho", "suculenta", "cactus", "sanse", "pothos"]), e: 0.75 + R() * 0.2, col: pick(R, [[196, 108, 74], [232, 226, 214], [120, 160, 150], [214, 170, 110]]) });
            w.escalera.pisos.push(pl);
        }
        w.comoda = { x0: 62, x1: 112, top: 182 };
        w.pecera = { x0: 66, x1: 108, y0: 152, y1: 178, luz: true, alimento: 0 };
        w.peces = [];
        var colsP = [[255, 140, 60], [255, 210, 80], [90, 180, 255], [240, 90, 120], [250, 250, 250]];
        for (i = 0; i < 5; i++) w.peces.push({ x: 72 + R() * 30, y: 158 + R() * 14, d: R() < 0.5 ? 1 : -1, v: 4 + R() * 5, s: i === 0 ? 1.8 : (i === 1 ? 1.4 : 0.9), col: pick(R, colsP), ph: R() * 6, tx: 0, ty: 0 });
        w.burbujas = [];
        w.puerta = { x0: 204, x1: 236, top: 100, abierta: 0 };
        w.foquitos = [];
        var tramos = [[-hb - 4, -118, 18, 30, 8], [-118, 118, 18, 16, 6], [118, hb + 4, 18, 30, 8]];
        for (i = 0; i < tramos.length; i++) {
            var T = tramos[i];
            for (x = T[0] + 3; x < T[1]; x += 7) {
                var f = (x - T[0]) / (T[1] - T[0]);
                w.foquitos.push({ x: x, y: T[2] + Math.sin(f * Math.PI) * T[4] + (i === 1 ? -4 : 0), col: pick(R, [[255, 214, 120], [255, 190, 110], [255, 230, 170]]), ph: R() * 6 });
            }
        }
        w.foqModo = 1;      // 0 apagados, 1 fijos, 2 titilan
        w.colgantes = [{ x: -100, largo: 34 }, { x: -208, largo: 26 }, { x: 150, largo: 30 }];
        w.relleno = [];
        for (x = 246; x < hb + 20; x += 38) {
            w.relleno.push({ x: x, p: pick(R, ["monstera", "ficus", "sanse", "helecho"]), e: 1.1 + R() * 0.5 });
            w.relleno.push({ x: -x, p: pick(R, ["monstera", "ficus", "sanse", "helecho"]), e: 1.1 + R() * 0.5 });
        }

        // Gente: quien vive aquí y alguien que a veces trae el desayuno.
        var yo = nuevaPersona(R, { libro: pick(R, PAL_LIBROS), top: pick(R, [[232, 196, 104], [176, 112, 172], [108, 166, 128], [232, 226, 214]]), bot: [120, 140, 170], zap: [236, 230, 222] });
        w.enCama = { x: -28, y: 214, alto: 20, d: 1, pose: "cama" };
        yo.x = -28; yo.y = 214; yo.asiento = w.enCama; yo.pose = "cama"; yo.alto = 20;
        yo.plan = planRecamara;
        var vis = nuevaPersona(R, { taza: [240, 236, 228], top: [92, 132, 186] });
        vis.fuera = true; vis.x = 220; vis.y = 196;
        vis.cola.push({ a: "salir", t: 30 + R() * 40 });
        vis.plan = planVisitaRecamara;
        w.gente = [yo, vis];
        w.yo = yo; w.vis2 = vis;

        // Perro grande en su cama, cachorro con su juguete y gato en la cama.
        w.perro = { x: 168, y: 234, d: -1, s: 1.4, col: pick(R, [[214, 162, 96], [70, 58, 52], [226, 214, 196]]), collar: [200, 60, 70], st: "dormir", tm: 10, seed: ri(R, 1, 99) };
        w.perro.plan = planPerroRecamara;
        w.cachorro = { x: 110, y: 246, d: 1, s: 0.66, cria: true, col: pick(R, [[236, 206, 160], [200, 150, 100], [240, 236, 226]]), oreja: [150, 96, 60], collar: [70, 140, 210], st: "sentado", tm: 2, seed: ri(R, 1, 99) };
        w.cachorro.plan = planCachorro;
        w.juguete = { x: 90, y: 248, r: 2.4, vx: 0, rot: 0, min: -120, max: 196, col: [240, 90, 90], alto: 0, vy: 0 };
        w.gato = { x: 30, y: 214, h: 20, d: -1, s: 1.2, col: pick(R, [[60, 56, 64], [210, 140, 80], [236, 230, 220]]), st: "pan", tm: 6, seed: ri(R, 1, 99),
            lugares: [{ x: 30, y: 214, h: 20, st: "dormir" }, { x: -20, y: 214, h: 0 }, { x: 10, y: 214, h: 20, st: "pan" }] };

        // Exterior vivo: pájaros en la rama y ardilla.
        w.aves = [];
        w.ardilla = { x: -40, d: 1, st: "quieta", tm: 4, visible: true };

        genSky(w, R);
        initLife(w, R);
        iniciarGotas(w, R);
        w.rainChance = 0.25;
        recortarExterior(w);
        return w;
    }

    function dormidaHora(h) { return h >= 23.5 || h < 6.3; }

    function planRecamara(w, p) {
        var R = Math.random, S = w.enCama, r = R(), h = w.hour || 12;
        var aCama = [{ a: "ir", x: -6, y: 226 }, { a: "ir", x: -14, y: 214 }];
        var enCama = p.asiento === S;
        if (dormidaHora(h)) {
            if (!enCama) p.cola = aCama.slice();
            p.cola.push({ a: "sentar", s: S, t: 20 + R() * 20, dormir: true });
            if (R() < 0.15) p.cola.push({ a: "sentar", s: S, brazo: "celular", t: 4 });
            return;
        }
        var lista = [];
        if (r < 0.16) {
            lista.push({ a: "ir", x: -6, y: 226 }, { a: "ir", x: -110, y: 226, d: -1 }, { a: "pose", brazo: "regar", t: 4, d: -1 },
                { a: "fn", f: function (w) { w.riego = 2.5; } }, { a: "ir", x: -170, y: 228, d: 1 }, { a: "pose", brazo: "regar", t: 3, d: -1 });
        } else if (r < 0.3) {
            lista.push({ a: "ir", x: -6, y: 226 }, { a: "ir", x: 56, y: 222, d: 1 }, { a: "pose", brazo: "cargar", t: 1.5, d: 1 },
                { a: "fn", f: function (w) { w.pecera.alimento = 6; } }, { a: "pose", t: 4, d: 1 });
        } else if (r < 0.42) {
            lista.push({ a: "ir", x: -6, y: 226 },
                { a: "fn", f: function (w, p) { p.cola.unshift({ a: "ir", x: w.perro.x - 18 * w.perro.d * -1 + (w.perro.x > 0 ? -16 : 16), y: w.perro.y + 2 }); } },
                { a: "fn", f: function (w, p) { p.d = w.perro.x > p.x ? 1 : -1; w.perro.feliz = 5; w.perro.st = "echado"; w.perro.tm = 6; w.cachorro.meta = { x: p.x + p.d * 6, y: p.y + 8, st: "reverencia", tm: 2 }; flotar(w, "corazon", w.perro.x - 3, w.perro.y - 26); } },
                { a: "pose", pose: "agachado", brazo: "acariciar", t: 4 });
        } else if (r < 0.52) {
            lista.push({ a: "ir", x: -6, y: 226 }, { a: "ir", x: 10, y: 222, d: 1 }, { a: "pose", brazo: "estirar", t: 2.5 }, { a: "pose", t: 3, d: -1 });
        }
        if (lista.length) { p.cola = lista.concat(aCama); return; }
        if (!enCama) p.cola = aCama.slice();
        p.cola.push({ a: "sentar", s: S, brazo: h > 19 || h < 9 ? (R() < 0.6 ? "libro" : "celular") : pick(R, ["libro", "taza", "celular", "libro"]), t: 12 + R() * 14 });
    }

    function planVisitaRecamara(w, p) {
        var R = Math.random, h = w.hour || 12;
        if (dormidaHora(h)) { p.cola.push({ a: "salir", t: 60 }); return; }
        p.cola.push({ a: "fn", f: function (w) { w.puerta.abierta = 1.5; } }, { a: "ir", x: 220, y: 200 }, { a: "ir", x: 190, y: 236 },
            { a: "ir", x: 26, y: 232, brazo: "cargar" }, { a: "pose", brazo: "charla", t: 6, d: -1 },
            { a: "fn", f: function (w) { if (w.yo.asiento) { w.yo.cola = []; w.yo.acc = { a: "sentar", s: w.enCama, brazo: "taza", t: 14, r: 14 }; } w.perro.meta = { x: 44, y: 238, st: "sentado", d: -1 }; } },
            { a: "pose", brazo: "charla", t: 4, d: -1 },
            { a: "ir", x: 196, y: 236 }, { a: "ir", x: 220, y: 204 }, { a: "fn", f: function (w) { w.puerta.abierta = 1.4; } }, { a: "ir", x: 220, y: 198 },
            { a: "salir", t: 60 + R() * 60, x: 220, y: 198 });
    }

    function planPerroRecamara(w, g, R) {
        var r = R(), casa = { x: 168, y: 234 };
        if (Math.abs(g.x - casa.x) > 4) { g.meta = { x: casa.x, y: casa.y, st: "echado", d: -1, tm: 6 }; return; }
        if (r < 0.45) { g.st = "dormir"; g.tm = 14 + R() * 14; }
        else if (r < 0.75) { g.st = "echado"; g.tm = 6 + R() * 8; }
        else if (r < 0.88) { g.st = "sentado"; g.tm = 4 + R() * 3; }
        else { g.meta = { x: 40 + R() * 40, y: 240, st: "sentado", tm: 4 }; }
    }

    function planCachorro(w, g, R) {
        var j = w.juguete, dx = j.x - g.x, r = R();
        if (Math.abs(dx) > 8 && r < 0.6) { g.meta = { x: j.x - (dx > 0 ? 7 : -7), y: j.y, st: "reverencia", tm: 0.8 }; g.corre = R() < 0.6; return; }
        if (Math.abs(dx) <= 8 && r < 0.8) { j.vx = (R() < 0.5 ? -1 : 1) * (30 + R() * 30); j.vy = 20; g.feliz = 2; g.st = "camina"; g.tm = 0.3; return; }
        if (r < 0.9) { g.meta = { x: w.perro.x - w.perro.d * 0 + (g.x < w.perro.x ? -24 : 24), y: w.perro.y + 6, st: "reverencia", tm: 1.6 }; w.perro.feliz = 3; return; }
        g.st = "sentado"; g.tm = 2 + R() * 2;
    }

    function matizRecamara(P) {
        var n = P.night;
        P.hor = mix(P.hor, [214, 150, 140], 0.1 * n);
    }

    function dibujarRecamara(ctx, w, P, t) {
        var W = w.W, H = w.H, V = w.vents[0], B = V.b, N = nk(P), i, j, x;
        ctx.clearRect(0, 0, W, H);
        var cal = N * 0.32, hb = w.halfB + 2;
        var occ = occupancy(P.hour) * clamp(P.night * 1.7, 0, 1);

        // --- Techo, papel tapiz y lambrín.
        br(ctx, w, -hb, 0, hb * 2, 12, CC([236, 228, 214], P, cal * 0.5));
        br(ctx, w, -hb, 10, hb * 2, 2, CC([206, 194, 176], P, cal * 0.5));
        br(ctx, w, -hb, 12, hb * 2, 1, CC([150, 136, 120], P, cal * 0.3));
        var tap = [174, 196, 168], tapD = [140, 170, 138], cTap = CC(tap, P, cal), cTapD = CC(tapD, P, cal), cTapL = CC(mix(tap, [255, 250, 230], 0.25), P, cal);
        br(ctx, w, -hb, 13, hb * 2, 137, cTap);
        for (var yy = 18, fi = 0; yy < 146; yy += 12, fi++) {
            for (x = Math.floor(-hb / 14) * 14 + (fi % 2) * 7; x < hb; x += 14) {
                br(ctx, w, x, yy, 1, 1, cTapD);
                br(ctx, w, x - 1, yy + 1, 1, 1, cTapD);
                br(ctx, w, x + 1, yy + 1, 1, 1, cTapD);
                br(ctx, w, x, yy + 2, 1, 1, cTapD);
                br(ctx, w, x, yy + 1, 1, 1, CC([236, 170, 160], P, cal));
                br(ctx, w, x + 4, yy + 6, 1, 1, cTapL);
            }
        }
        var lam = [232, 226, 212], cLam = CC(lam, P, cal), cLamD = CC(mul(lam, 0.84), P, cal);
        br(ctx, w, -hb, 150, hb * 2, 36, cLam);
        for (x = Math.floor(-hb / 5) * 5; x < hb; x += 5) br(ctx, w, x, 153, 1, 33, cLamD);
        br(ctx, w, -hb, 150, hb * 2, 3, CC([246, 242, 232], P, cal));
        br(ctx, w, -hb, 153, hb * 2, 1, cLamD);

        limpiarCristal(ctx, w);
        exteriorRecamara(ctx, w, P, t, occ);

        // --- Ventanal en arco: marco blanco, parteluz, alféizar con macetitas.
        var cM = CC([244, 240, 232], P, cal), cMD = CC([196, 190, 182], P, cal);
        for (x = B.x0 - 4; x < B.x1 + 4; x++) {
            var px = bx(w, x), Vt = ventanaEn(w, clamp(px, V.x0, V.x1));
            var top = ay(w, topeV(V, clamp(px, V.x0, V.x1)));
            br(ctx, w, x, top - 4, 1, 4, cM);
        }
        br(ctx, w, B.x0 - 4, 30 + 22, 4, B.y1 - 52, cM);
        br(ctx, w, B.x1, 30 + 22, 4, B.y1 - 52, cM);
        br(ctx, w, -1, 30, 2, B.y1 - 30, cM);
        br(ctx, w, B.x0, 98, B.x1 - B.x0, 2, cM);
        br(ctx, w, B.x0, 99, B.x1 - B.x0, 1, cMD);
        br(ctx, w, B.x0 - 8, B.y1, B.x1 - B.x0 + 16, 4, CC([206, 168, 124], P, cal));
        br(ctx, w, B.x0 - 8, B.y1, B.x1 - B.x0 + 16, 1, CC([236, 206, 166], P, cal));
        br(ctx, w, B.x0 - 7, B.y1 + 4, B.x1 - B.x0 + 14, 1, CC([120, 96, 76], P, 0));
        var pots = [[-78, "suculenta"], [-62, "cactus"], [52, "pothos"], [70, "sanse"], [82, "suculenta"]];
        for (i = 0; i < pots.length; i++) planta(ctx, w, P, pots[i][0], B.y1, 0.6, pots[i][1], i % 2 ? [232, 226, 214] : [196, 108, 74], cal, 0);
        // Barra y cortinas de lino con pliegues y alzapaños.
        br(ctx, w, -122, 22, 244, 2, CC([150, 110, 70], P, cal));
        bdi(ctx, w, -123, 23, 2.2, CC([150, 110, 70], P, cal));
        bdi(ctx, w, 123, 23, 2.2, CC([150, 110, 70], P, cal));
        var cort = [236, 214, 196];
        for (var lado = -1; lado <= 1; lado += 2) {
            for (var yc = 24; yc < 184; yc++) {
                var ancho = yc < 112 ? 22 - (yc - 24) * 0.05 : (yc < 124 ? 14 : 14 + (yc - 124) * 0.12);
                var xi = lado < 0 ? -116 : 116 - ancho;
                br(ctx, w, xi, yc, ancho, 1, CC(cort, P, cal));
                for (var pl = 3; pl < ancho - 1; pl += 5) br(ctx, w, xi + pl, yc, 1, 1, CC(mul(cort, 0.84), P, cal));
            }
            br(ctx, w, lado < 0 ? -118 : 102, 114, 16, 3, CC([190, 120, 96], P, cal));
        }

        // --- Piso.
        pisoDuela(ctx, w, P, [190, 146, 104], cal);
        br(ctx, w, -hb, 182, hb * 2, 4, CC([214, 206, 192], P, cal));
        tapeteOval(ctx, w, P, 0, 230, 70, 13, [[196, 120, 96], [236, 222, 196], [120, 150, 130], [214, 170, 110]], cal);
        parcheLuz(ctx, w, P);

        // --- Relleno lateral, macetas colgantes (las guías van en ambient), cuadros.
        for (i = 0; i < w.relleno.length; i++) planta(ctx, w, P, w.relleno[i].x, 216, w.relleno[i].e, w.relleno[i].p, [214, 170, 110], cal, 0);
        for (i = 0; i < w.colgantes.length; i++) {
            var cg = w.colgantes[i];
            bln(ctx, w, cg.x - 4, 13 + cg.largo, cg.x, 13, 0.6, CC([210, 196, 170], P, cal));
            bln(ctx, w, cg.x + 4, 13 + cg.largo, cg.x, 13, 0.6, CC([210, 196, 170], P, cal));
            planta(ctx, w, P, cg.x, 13 + cg.largo + 6, 0.7, "pothos", [232, 226, 214], cal, 0);
        }
        cuadro(ctx, w, P, -182, 64, 18, 24, "botanico", cal, 1);
        cuadro(ctx, w, P, -158, 70, 14, 18, "botanico", cal, 2);
        cuadro(ctx, w, P, -230, 70, 16, 20, "paisaje", cal, 3);
        cuadro(ctx, w, P, 128, 70, 20, 16, "paisaje", cal, 4);
        cuadro(ctx, w, P, 154, 66, 14, 20, "abstracto", cal, 5);
        cuadro(ctx, w, P, 124, 104, 14, 12, "foto", cal, 6);
        cuadro(ctx, w, P, 144, 100, 12, 16, "botanico", cal, 7);
        cuadro(ctx, w, P, 166, 96, 16, 20, "foto", cal, 8);

        // --- Espejo de cuerpo entero y ficus en canasta.
        br(ctx, w, -240, 112, 14, 76, CC([150, 110, 70], P, cal));
        br(ctx, w, -238, 114, 10, 72, CC(mix(P.hor, [200, 214, 226], 0.5), P, cal * 0.5));
        bln(ctx, w, -236, 130, -230, 120, 1, CC([240, 246, 252], P, cal * 0.5));
        planta(ctx, w, P, -196, 222, 1.5, "ficus", [196, 160, 110], cal, 0);
        for (i = 0; i < 4; i++) br(ctx, w, -208, 212 + i * 2.5, 24, 1, CC([160, 120, 80], P, cal));

        // --- Escalera-repisa de plantas.
        var E = w.escalera, cE = CC([176, 134, 92], P, cal), cED = CC([130, 96, 64], P, cal);
        bln(ctx, w, E.x0, 214, E.x0 + 6, 110, 1.6, cE);
        bln(ctx, w, E.x1, 214, E.x1 - 6, 110, 1.6, cE);
        for (i = 0; i < 4; i++) {
            var ys = 130 + i * 22, ins3 = (3 - i) * 1.4;
            br(ctx, w, E.x0 + 1 + (6 - i * 1.5), ys, E.x1 - E.x0 - 2 - (6 - i * 1.5) * 2, 2, cE);
            br(ctx, w, E.x0 + 1 + (6 - i * 1.5), ys + 2, E.x1 - E.x0 - 2 - (6 - i * 1.5) * 2, 1, cED);
            for (j = 0; j < E.pisos[i].length; j++) {
                var pq = E.pisos[i][j];
                planta(ctx, w, P, E.x0 + pq.dx + 1, ys, pq.e, pq.tipo, pq.col, cal, 0);
            }
        }

        // --- Buró con lámpara, reloj, libros y vaso.
        var Bu = w.buro, cB = CC([168, 120, 80], P, cal), cBD = CC([124, 88, 58], P, cal);
        br(ctx, w, Bu.x0, Bu.top, Bu.x1 - Bu.x0, 24, cB);
        br(ctx, w, Bu.x0, Bu.top, Bu.x1 - Bu.x0, 1, CC([214, 170, 120], P, cal));
        br(ctx, w, Bu.x0 + 2, Bu.top + 4, Bu.x1 - Bu.x0 - 4, 8, cBD);
        br(ctx, w, Bu.x0 + 8, Bu.top + 7, 4, 1, CC([230, 200, 150], P, cal));
        br(ctx, w, Bu.x0 + 2, Bu.top + 14, Bu.x1 - Bu.x0 - 4, 8, cBD);
        br(ctx, w, Bu.x0 + 4, Bu.top + 16, 12, 2, CC([90, 130, 170], P, cal));
        br(ctx, w, Bu.x0 + 3, Bu.top + 18, 14, 2, CC([200, 90, 80], P, cal));
        br(ctx, w, Bu.x0 + 1, Bu.top + 24, 2, 4, cBD);
        br(ctx, w, Bu.x1 - 3, Bu.top + 24, 2, 4, cBD);
        // Lámpara (la pantalla se ilumina en ambient), reloj digital y vaso.
        br(ctx, w, Bu.x0 + 3, Bu.top - 3, 6, 3, CC([120, 160, 150], P, cal));
        br(ctx, w, Bu.x0 + 5, Bu.top - 12, 2, 9, CC([120, 160, 150], P, cal));
        for (var r1 = 0; r1 < 9; r1++) br(ctx, w, Bu.x0 + 1 - r1 * 0.35, Bu.top - 21 + r1, 10 + r1 * 0.7, 1, CC([240, 226, 196], P, cal));
        br(ctx, w, Bu.x0 + 9, Bu.top - 8, 19, 8, CC([60, 56, 64], P, cal));
        br(ctx, w, Bu.x0 + 10, Bu.top - 7, 17, 6, CC([30, 30, 36], P, 0));

        // --- Cama: cabecera de madera tejida, piecera, colchón (la cobija va en life).
        var Cm = w.cama, cMad = [150, 104, 70], cMadD = mul(cMad, 0.72);
        br(ctx, w, Cm.x0 - 6, 156, 7, 58, CC(cMad, P, cal));
        br(ctx, w, Cm.x0 - 6, 156, 7, 2, CC(mix(cMad, [255, 236, 210], 0.3), P, cal));
        for (yy = 160; yy < 190; yy += 3) br(ctx, w, Cm.x0 - 5, yy, 5, 1, CC(cMadD, P, cal));
        br(ctx, w, Cm.x1 - 1, 176, 6, 38, CC(cMad, P, cal));
        br(ctx, w, Cm.x1 - 1, 176, 6, 2, CC(mix(cMad, [255, 236, 210], 0.3), P, cal));
        br(ctx, w, Cm.x0, 196, Cm.x1 - Cm.x0, 10, CC([244, 240, 232], P, cal));
        br(ctx, w, Cm.x0, 204, Cm.x1 - Cm.x0, 6, CC(cMad, P, cal));
        br(ctx, w, Cm.x0, 204, Cm.x1 - Cm.x0, 1, CC(mix(cMad, [255, 236, 210], 0.25), P, cal));
        br(ctx, w, Cm.x0 + 2, 210, 3, 4, CC(cMadD, P, cal));
        br(ctx, w, Cm.x1 - 6, 210, 3, 4, CC(cMadD, P, cal));
        // Almohadas.
        br(ctx, w, Cm.x0 + 1, 184, 16, 11, CC([246, 244, 238], P, cal));
        br(ctx, w, Cm.x0 + 1, 184, 16, 1, CC([255, 255, 255], P, cal));
        br(ctx, w, Cm.x0 + 3, 182, 13, 7, CC([206, 170, 150], P, cal));
        br(ctx, w, Cm.x0 + 3, 182, 13, 1, CC([230, 200, 180], P, cal));

        // --- Cómoda y pecera (el agua y los peces van en life).
        var Co = w.comoda, cC = CC([226, 216, 196], P, cal), cCD = CC([190, 178, 158], P, cal);
        br(ctx, w, Co.x0, Co.top, Co.x1 - Co.x0, 30, cC);
        br(ctx, w, Co.x0, Co.top, Co.x1 - Co.x0, 1, CC([250, 246, 236], P, cal));
        for (i = 0; i < 3; i++) {
            br(ctx, w, Co.x0 + 2, Co.top + 3 + i * 9, Co.x1 - Co.x0 - 4, 8, cCD);
            br(ctx, w, Co.x0 + 2, Co.top + 3 + i * 9, Co.x1 - Co.x0 - 4, 1, cC);
            br(ctx, w, Co.x0 + 14, Co.top + 6 + i * 9, 3, 2, CC([200, 160, 90], P, cal));
            br(ctx, w, Co.x1 - 17, Co.top + 6 + i * 9, 3, 2, CC([200, 160, 90], P, cal));
        }
        br(ctx, w, Co.x0 + 2, Co.top + 30, 3, 2, cCD);
        br(ctx, w, Co.x1 - 5, Co.top + 30, 3, 2, cCD);
        var Pe = w.pecera;
        br(ctx, w, Pe.x0 - 2, Pe.y0 - 3, Pe.x1 - Pe.x0 + 4, 3, CC([50, 54, 64], P, cal));
        br(ctx, w, Pe.x0 - 2, Pe.y1, Pe.x1 - Pe.x0 + 4, 4, CC([50, 54, 64], P, cal));
        br(ctx, w, Pe.x0 - 2, Pe.y0, 2, Pe.y1 - Pe.y0, CC([50, 54, 64], P, cal));
        br(ctx, w, Pe.x1, Pe.y0, 2, Pe.y1 - Pe.y0, CC([50, 54, 64], P, cal));

        // --- Pantuflas, puf tejido y platos del perro.
        br(ctx, w, -26, 220, 6, 2, CC([236, 200, 200], P, cal));
        br(ctx, w, -18, 221, 6, 2, CC([236, 200, 200], P, cal));
        br(ctx, w, -26, 219, 3, 1, CC([255, 236, 236], P, cal));
        br(ctx, w, -18, 220, 3, 1, CC([255, 236, 236], P, cal));
        bel(ctx, w, -122, 238, 12, 7, CC([214, 180, 120], P, cal));
        bel(ctx, w, -122, 235, 12, 4, CC([236, 206, 150], P, cal));
        for (var kk = -10; kk <= 10; kk += 4) br(ctx, w, -122 + kk, 233, 1, 9, CC([190, 150, 96], P, cal));
        bel(ctx, w, 136, 246, 4, 1.6, CC([70, 120, 170], P, cal));
        bel(ctx, w, 136, 245, 3, 0.8, CC([150, 200, 230], P, cal));
        bel(ctx, w, 146, 247, 4, 1.6, CC([200, 80, 70], P, cal));
        bel(ctx, w, 146, 246, 3, 0.8, CC([150, 100, 60], P, cal));

        // --- Cama del perro y puerta.
        bel(ctx, w, 170, 236, 26, 7, CC([140, 90, 70], P, cal));
        bel(ctx, w, 170, 236, 21, 5, CC([214, 190, 160], P, cal));
        bel(ctx, w, 170, 234, 21, 3, CC([230, 210, 186], P, cal));
        planta(ctx, w, P, 128, 218, 1.35, "monstera", [70, 72, 82], cal, 0);
        var Pu = w.puerta;
        br(ctx, w, Pu.x0 - 3, Pu.top - 3, Pu.x1 - Pu.x0 + 6, 86, CC([246, 242, 232], P, cal));
        br(ctx, w, Pu.x0, Pu.top, Pu.x1 - Pu.x0, 86, CC([214, 196, 170], P, cal));
        br(ctx, w, Pu.x0 + 3, Pu.top + 4, Pu.x1 - Pu.x0 - 6, 34, CC([226, 210, 186], P, cal));
        br(ctx, w, Pu.x0 + 3, Pu.top + 44, Pu.x1 - Pu.x0 - 6, 34, CC([226, 210, 186], P, cal));
        br(ctx, w, Pu.x0 + 4, Pu.top + 44, 2, 4, CC([200, 170, 90], P, cal));
        br(ctx, w, Pu.x0 + 6, Pu.top + 12, 20, 12, CC([196, 70, 70], P, cal));   // bata colgada
        br(ctx, w, Pu.x0 + 8, Pu.top + 24, 16, 26, CC([196, 70, 70], P, cal));
        br(ctx, w, Pu.x0 + 15, Pu.top + 12, 2, 38, CC([160, 50, 54], P, cal));
    }


    function exteriorRecamara(ctx, w, P, t, occ) {
        var V = w.vents[0], i, j, x;
        // --- Exterior.
        for (x = -92; x <= 92; x++) {
            var yl = w.lomas[x + 92];
            brV(ctx, w, x, yl, 1, 150 - yl, css(mix(lit([110, 150, 120], P), P.haze, 0.3 + P.fog * 0.4)));
            if ((x + 200) % 9 === 0) brV(ctx, w, x, yl + 3, 2, 2, css(mix(lit([80, 120, 90], P), P.haze, 0.3)));
        }
        for (i = 0; i < w.casas.length; i++) {
            var c = w.casas[i], neb = c.fila ? 0.05 : 0.28, mT = c.base - c.muro;
            var cm = mix(lit(c.col, P), P.haze, neb + P.fog * 0.3), ct = mix(lit(c.teja, P), P.haze, neb + P.fog * 0.3);
            brV(ctx, w, c.x, mT, c.w, c.muro, css(cm));
            brV(ctx, w, c.x + c.w - 2, mT, 2, c.muro, css(mul(cm, 0.84)));
            // Techo a dos aguas visto de frente (filas de teja).
            for (var r = 0; r < c.techo; r++) {
                var f = r / c.techo, ins = Math.round((1 - f) * c.w * 0.42);
                brV(ctx, w, c.x - 1 + ins, mT - c.techo + r, c.w + 2 - ins * 2, 1, css(r % 2 ? mul(ct, 0.86) : ct));
            }
            if (P.snowCover > 0.1) for (r = 0; r < Math.min(c.techo, 1 + Math.round(P.snowCover * 2)); r++) {
                var ins2 = Math.round((1 - r / c.techo) * c.w * 0.42);
                brV(ctx, w, c.x - 1 + ins2, mT - c.techo + r, c.w + 2 - ins2 * 2, 1, CL([238, 242, 250], P));
            }
            if (c.chim >= 0) { brV(ctx, w, c.x + c.chim, mT - c.techo - 2, 3, c.techo - 1, css(mul(ct, 0.75))); }
            for (j = 0; j < c.wins.length; j++) {
                var wn = c.wins[j], on = winOn(wn.id, t, occ);
                var ww = c.fila ? 4 : 2, wh = c.fila ? 5 : 3, wy = mT + Math.round(c.muro * 0.3);
                if (c.fila) brV(ctx, w, wn.x - 1, wy - 1, ww + 2, wh + 2, css(mul(cm, 0.7)));
                brV(ctx, w, wn.x, wy, ww, wh, on ? css(mix(wn.cal ? [255, 210, 130] : [190, 220, 255], P.haze, neb)) : css(mix(lit([70, 80, 100], P), P.haze, neb)));
                if (c.fila && wh > 3) brV(ctx, w, wn.x, wy + 2, ww, 1, css(mul(cm, 0.7)));
            }
            if (c.fila && c.w > 24) { brV(ctx, w, c.x + Math.round(c.w * 0.5) - 2, c.base - 7, 4, 7, css(mix(lit([110, 70, 54], P), P.haze, neb))); }
        }
        // Árbol grande con rama (copa en escalones de tono) y arbolito a la derecha.
        var cT = css(lit([92, 66, 50], P));
        brV(ctx, w, -84, 60, 7, 90, cT);
        brV(ctx, w, -84, 60, 2, 90, css(lit([120, 90, 70], P)));
        var Ra = w.arbol.rama;
        bln2V(ctx, w, Ra.x0 - 30, Ra.y0 + 6, Ra.x0, Ra.y0, 3, cT);
        bln2V(ctx, w, Ra.x0, Ra.y0, Ra.x1, Ra.y1, 2, cT);
        bln2V(ctx, w, Ra.x1 - 12, Ra.y1 + 1, Ra.x1 - 4, Ra.y1 - 6, 1, cT);
        var nieveCopa = P.snowCover > 0.15;
        function copas(lst, base) {
            for (var q = 0; q < lst.length; q++) {
                var C = lst[q];
                elV(ctx, w, C[0], C[1], C[2], C[3], css(lit(mul(base, 0.78), P)));
                elV(ctx, w, C[0] - C[2] * 0.15, C[1] - C[3] * 0.18, C[2] * 0.8, C[3] * 0.72, css(lit(base, P)));
                elV(ctx, w, C[0] - C[2] * 0.3, C[1] - C[3] * 0.4, C[2] * 0.4, C[3] * 0.3, css(lit(mix(base, [210, 240, 150], 0.3), P)));
                if (nieveCopa) elV(ctx, w, C[0] - C[2] * 0.1, C[1] - C[3] * 0.7, C[2] * 0.6, C[3] * 0.22, CL([236, 242, 250], P));
                for (var h2 = 0; h2 < 6; h2++) brV(ctx, w, C[0] - C[2] * 0.6 + hash2(q, h2) * C[2] * 1.2, C[1] - C[3] * 0.4 + hash2(h2, q) * C[3] * 0.9, 2, 1, css(lit(mul(base, 0.66), P)));
            }
        }
        copas(w.arbol.copas, [76, 140, 80]);
        copas(w.arbol2.copas, [92, 150, 88]);
        reflejosVidrio(ctx, w, P);

    }

    // Línea base recortada a los cristales.
    function bln2V(ctx, w, x0, y0, x1, y1, g, col) {
        var n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * w.u));
        var G = Math.max(1, Math.round(g * w.u));
        for (var i = 0; i <= n; i++) {
            var f = i / n;
            rectV(ctx, w, bx(w, x0 + (x1 - x0) * f) - Math.floor(G / 2), by(w, y0 + (y1 - y0) * f) - Math.floor(G / 2), G, G, col);
        }
    }

    function frenteRecamara(ctx, w, P) {
        var cal = nk(P) * 0.2, hb = w.halfB, H = w.H / w.u;
        planta(ctx, w, P, -226, H + 4, 1.7, "helecho", [196, 108, 74], cal, 0);
        // Canasta con cobijas y un juguete en la esquina derecha.
        var x0 = 204;
        br(ctx, w, x0, 250, 32, 22, CC([190, 150, 100], P, cal));
        for (var k = 0; k < 6; k++) br(ctx, w, x0, 252 + k * 3, 32, 1, CC([150, 110, 70], P, cal));
        bel(ctx, w, x0 + 10, 249, 9, 4, CC([200, 220, 236], P, cal));
        bel(ctx, w, x0 + 22, 248, 8, 4, CC([236, 190, 120], P, cal));
    }

    function ambienteRecamara(ctx, w, P, t) {
        var N = nk(P), i;
        limpiarFuera(ctx, w);
        dibujarNieveVentanas(ctx, w, P);
        // Guías de pothos (macetas colgantes y escalera) mecidas por el aire.
        for (i = 0; i < w.colgantes.length; i++) {
            var cg = w.colgantes[i];
            guiaColgante(ctx, w, P, cg.x - 5, 13 + cg.largo + 4, 18 + i * 4, N * 0.2, t, i * 1.7);
            guiaColgante(ctx, w, P, cg.x + 5, 13 + cg.largo + 4, 12 + i * 3, N * 0.2, t, i * 2.3 + 1);
        }
        var E = w.escalera;
        for (i = 0; i < 4; i++) for (var j = 0; j < E.pisos[i].length; j++) {
            var pq = E.pisos[i][j];
            if (pq.tipo === "pothos") guiaColgante(ctx, w, P, E.x0 + pq.dx + 3, 128 + i * 22, 10 + i * 2, N * 0.2, t, i + j);
        }
        // Foquitos en guirnalda.
        var cCab = CC([70, 60, 56], P, 0);
        for (i = 0; i < w.foquitos.length; i++) {
            var f = w.foquitos[i];
            if (i > 0 && Math.abs(w.foquitos[i - 1].x - f.x) < 9) bln(ctx, w, w.foquitos[i - 1].x, w.foquitos[i - 1].y, f.x, f.y, 0.6, cCab);
            var on = w.foqModo > 0 && (w.foqModo === 1 || OPT.noFlash || Math.sin(t * 1.3 + f.ph * 3) > -0.3);
            br(ctx, w, f.x, f.y + 1, 1, 2, on ? (N > 0.25 ? css(f.col) : CC(f.col, P, 0.3)) : CC([220, 214, 200], P, 0));
            if (on && N > 0.25) { ctx.globalAlpha = 0.18 * N; bdi(ctx, w, f.x + 0.5, f.y + 2, 3.5, css(f.col)); ctx.globalAlpha = 0.3 * N; bdi(ctx, w, f.x + 0.5, f.y + 2, 1.8, css(f.col)); ctx.globalAlpha = 1; }
        }
        // Reloj del buró con la hora real.
        var Bu = w.buro;
        textoBase(ctx, w, horaTexto(P.hour), Bu.x0 + 10, Bu.top - 6, "#7cf0b0");
        // Lámpara del buró (se apaga cuando la persona duerme).
        if (Bu.lampOn) {
            for (var r1 = 1; r1 < 9; r1++) br(ctx, w, Bu.x0 + 2 - r1 * 0.35, Bu.top - 21 + r1, 8 + r1 * 0.7, 1, N > 0.2 ? "#ffe8b8" : "#fff2d8");
            if (N > 0.15) {
                halo(ctx, w, Bu.x0 + 6, Bu.top - 16, 22, "#ffd48c", 0.6 * N);
                cono(ctx, w, Bu.x0 + 6, Bu.top - 12, 14, Bu.top, 26, "#ffd590", 0.3 * N);
            }
        }
        // Resplandor de la pecera.
        if (w.pecera.luz && N > 0.2) haloE(ctx, w, 87, 168, 32, 20, "#6ad0ff", 0.25 * N);
    }

    function pasoRecamara(w, dt, hour, P) {
        var R = Math.random, i;
        w.hour = hour;
        pasoFlot(w, dt);
        pasoGotas(w, dt);
        if (w.riego > 0) { w.riego -= dt; if (R() < 2 * dt) flotar(w, "hoja", -150 + R() * 40, 160); }
        if (w.puerta.abierta > 0) w.puerta.abierta -= dt;
        if (w.golpe) { w.golpe.e += dt; if (w.golpe.e > 0.7) w.golpe = null; }
        // Quien vive aquí: duerme de madrugada (apaga la lámpara), lee de noche.
        var yo = w.yo;
        for (i = 0; i < w.gente.length; i++) pasoPersona(w, w.gente[i], dt);
        yo.dormido = !!(yo.acc && yo.acc.dormir);
        w.buro.lampOn = w.buro.lamp && !yo.dormido;
        if (yo.dormido && R() < 0.5 * dt) flotar(w, "z", -40, 176);
        // Peces.
        var Pe = w.pecera;
        if (Pe.alimento > 0) Pe.alimento -= dt;
        for (i = 0; i < w.peces.length; i++) {
            var f = w.peces[i];
            if (Pe.alimento > 0) { f.tx = 76 + (i * 7) % 26; f.ty = Pe.y0 + 3; }
            else if (!f.tx || R() < 0.15 * dt || Math.abs(f.x - f.tx) < 1) { f.tx = Pe.x0 + 4 + R() * (Pe.x1 - Pe.x0 - 8); f.ty = Pe.y0 + 4 + R() * (Pe.y1 - Pe.y0 - 9); }
            var dx = f.tx - f.x, dy = f.ty - f.y;
            var v = f.v * (f.prisa > 0 ? 4 : (Pe.alimento > 0 ? 2.2 : 1));
            if (f.prisa > 0) f.prisa -= dt;
            if (Math.abs(dx) > 0.3) { f.d = dx > 0 ? 1 : -1; f.x += clamp(dx, -v * dt, v * dt); }
            f.y += clamp(dy, -v * 0.6 * dt, v * 0.6 * dt);
        }
        if (R() < 1.4 * dt) w.burbujas.push({ x: 100 + R() * 4, y: Pe.y1 - 2, v: 6 + R() * 6 });
        for (i = w.burbujas.length - 1; i >= 0; i--) { var b = w.burbujas[i]; b.y -= b.v * dt; b.x += Math.sin(b.y) * 0.1; if (b.y < Pe.y0 + 2 || b.y > Pe.y1 - 3) w.burbujas.splice(i, 1); }
        if (Pe.alimento > 0 && R() < 3 * dt) w.burbujas.push({ x: 76 + R() * 26, y: Pe.y0 + 2, v: -3, comida: true });
        // Mascotas.
        pasoPerro(w, w.perro, dt, R);
        pasoPerro(w, w.cachorro, dt, R);
        pasoPelota(w.juguete, dt);
        pasoGato(w, w.gato, dt, R);
        if (w.cachorro.st === "reverencia" && Math.abs(w.cachorro.x - w.perro.x) < 30) w.perro.feliz = Math.max(w.perro.feliz || 0, 1);
        // Exterior: pájaros en la rama y ardilla.
        var Ra = w.arbol.rama;
        pasoPajaros(w, w.aves, dt, R, { x0: Ra.x0 + 6, x1: Ra.x1 - 4, y: Ra.y0 - 4, max: 4, ritmo: hour > 6 && hour < 19.5 && w.rain < 0.4 ? 0.1 : 0, cols: [[150, 110, 90], [110, 120, 150], [200, 120, 90], [140, 140, 150]] });
        for (i = 0; i < w.aves.length; i++) if (!w.aves[i].vuela) w.aves[i].y = Ra.y0 + (Ra.y1 - Ra.y0) * (w.aves[i].x - Ra.x0) / (Ra.x1 - Ra.x0) - 1;
        var A = w.ardilla;
        A.tm -= dt;
        if (A.st === "corre") {
            A.x += A.d * 26 * dt;
            if (A.x > Ra.x1 - 2 || A.x < Ra.x0 - 26) { A.d = -A.d; A.st = "quieta"; A.tm = 1 + R() * 3; }
            if (A.x < Ra.x0 - 24) A.visible = R() < 0.6;
        } else if (A.tm <= 0) { A.st = R() < 0.6 ? "corre" : "come"; A.tm = 2 + R() * 3; if (A.st === "corre" && R() < 0.5) A.d = -A.d; A.visible = true; }
        recortarExterior(w);
    }

    function vidaRecamara(ctx, w, P, t) {
        var N = nk(P), cal = N * 0.34, i;
        // --- Exterior: humo de chimeneas, pájaros, ardilla, gotas en el vidrio.
        for (i = 0; i < w.humo.length; i++) {
            var c = w.casas[w.humo[i]], hx = c.x + c.chim + 1.5, hy = c.base - c.muro - c.techo - 3;
            for (var k = 0; k < 5; k++) {
                var age = (t * 0.15 + k / 5 + i * 0.3) % 1;
                ctx.globalAlpha = age < 0.5 ? 0.45 : 0.22;
                var r = 1 + age * 3;
                var cx = hx + age * age * 10 + Math.sin(t + k) * age, cy = hy - age * 26;
                elV(ctx, w, cx, cy, r, r * 0.8, CL([226, 226, 232], P));
            }
            ctx.globalAlpha = 1;
        }
        var Ra = w.arbol.rama, A = w.ardilla;
        if (A.visible) {
            var ay0 = Ra.y0 + (Ra.y1 - Ra.y0) * clamp((A.x - Ra.x0) / (Ra.x1 - Ra.x0), 0, 1) - 1;
            var cA = CL([170, 104, 64], P), cAD = CL([120, 70, 44], P), d = A.d;
            var salto = A.st === "corre" ? Math.abs(Math.sin(t * 14)) * 1.5 : 0;
            var yA = ay0 - salto;
            function Q(dx, dy, ww, hh, col) { brV(ctx, w, d > 0 ? A.x + dx : A.x - dx - ww, yA + dy, ww, hh, col); }
            Q(-3, -4, 7, 4, cA);
            Q(2, -6, 4, 3, cA);
            Q(5, -5, 1, 1, "#20202a");
            Q(3, -7, 1, 1, cAD);
            Q(-7, -9 + (A.st === "come" ? 0 : 1), 4, 6, cAD);
            Q(-6, -10, 3, 3, cA);
            if (A.st === "come") Q(4, -3, 2, 2, CL([130, 90, 50], P));
        }
        for (i = 0; i < w.aves.length; i++) dibujarPajaro(ctx, w, w.aves[i], P, t);
        dibujarGotas(ctx, w, P);
        if (w.golpe) {
            var g = w.golpe, rr = Math.round(g.e * 14 * w.u);
            ctx.globalAlpha = 0.7 * (1 - g.e / 0.7);
            rectV(ctx, w, g.x - rr, g.y, 2, 1, "#e8f4ff"); rectV(ctx, w, g.x + rr, g.y, 2, 1, "#e8f4ff");
            rectV(ctx, w, g.x, g.y - rr, 1, 2, "#e8f4ff"); rectV(ctx, w, g.x, g.y + rr, 1, 2, "#e8f4ff");
            ctx.globalAlpha = 1;
        }

        // --- Pecera: agua, plantas que ondulan, peces de dos tamaños, burbujas.
        var Pe = w.pecera, agua = Pe.luz ? (N > 0.3 ? [60, 150, 200] : [120, 190, 220]) : [50, 80, 110];
        br(ctx, w, Pe.x0, Pe.y0 + 2, Pe.x1 - Pe.x0, Pe.y1 - Pe.y0 - 2, CC(agua, P, 0.1));
        br(ctx, w, Pe.x0, Pe.y0 + 2, Pe.x1 - Pe.x0, 1, CC(mix(agua, [255, 255, 255], 0.4), P, 0.1));
        br(ctx, w, Pe.x0, Pe.y1 - 3, Pe.x1 - Pe.x0, 3, CC([214, 196, 150], P, 0.1));
        for (i = 0; i < 4; i++) {
            var px0 = Pe.x0 + 4 + i * 10, sw = Math.sin(t * 1.5 + i) * 1.2;
            for (var s = 0; s < 4; s++) br(ctx, w, px0 + Math.round(sw * s / 4), Pe.y1 - 4 - s * 3, 2, 3, CC(i % 2 ? [60, 160, 90] : [90, 190, 110], P, 0.1));
        }
        br(ctx, w, Pe.x1 - 12, Pe.y1 - 7, 6, 4, CC([150, 140, 150], P, 0.1));
        for (i = 0; i < w.peces.length; i++) {
            var f = w.peces[i], fs = f.s, fd = f.d;
            var cf = CC(f.col, P, 0.15), cfd = CC(mul(f.col, 0.7), P, 0.15);
            var cola = Math.sin(t * 8 + f.ph) > 0 ? 1 : 0;
            br(ctx, w, f.x - 2 * fs, f.y - 1 * fs, 4 * fs, 2 * fs, cf);
            br(ctx, w, f.x - 1 * fs, f.y - 1.5 * fs, 2 * fs, 1, cf);
            br(ctx, w, fd > 0 ? f.x - 4 * fs : f.x + 2 * fs, f.y - (1 + cola * 0.5) * fs, 2 * fs, (2 + cola) * fs * 0.7, cfd);
            br(ctx, w, fd > 0 ? f.x + 1 * fs : f.x - 2 * fs, f.y - 0.6 * fs, 1, 1, "#18161e");
        }
        for (i = 0; i < w.burbujas.length; i++) {
            var b = w.burbujas[i];
            br(ctx, w, b.x, b.y, 1, 1, b.comida ? "#c08050" : "#e8f8ff");
        }
        br(ctx, w, Pe.x0, Pe.y0 + 2, 1, Pe.y1 - Pe.y0 - 5, "#ffffff");

        // --- Puerta abierta.
        if (w.puerta.abierta > 0) {
            var Pu = w.puerta;
            br(ctx, w, Pu.x0, Pu.top, Pu.x1 - Pu.x0, 86, CC([40, 34, 40], P, 0));
            br(ctx, w, Pu.x0, Pu.top, 5, 86, CC([214, 196, 170], P, cal));
        }

        // --- Seres vivos por profundidad.
        var lista = [], yo = w.yo, Cm = w.cama;
        lista.push({ y: 213, f: function () {
            if (yo.dormido && !yo.fuera) {
                // Dormida: cabeza en la almohada; la cobija respira.
                var cPelo = CC(yo.pelo, P, cal * 0.7), cPiel = CC(yo.piel, P, cal);
                bel(ctx, w, Cm.x0 + 11, 186, 5.4, 4.6, cPelo);
                bel(ctx, w, Cm.x0 + 13, 187.5, 3.6, 3.4, cPiel);
                br(ctx, w, Cm.x0 + 14, 187, 2, 1, CC([60, 40, 50], P, 0));
            } else if (yo.asiento === w.enCama && !yo.fuera) dibujarPersona(ctx, w, yo, P, t, cal + 0.1);
            dibujarCobija(ctx, w, P, t, cal, yo.dormido, yo.asiento === w.enCama && !yo.fuera);
        } });
        if (!(yo.asiento === w.enCama)) lista.push({ y: yo.y, f: function () { dibujarPersona(ctx, w, yo, P, t, cal + 0.1); } });
        var vs = w.vis2;
        lista.push({ y: vs.y, f: function () { dibujarPersona(ctx, w, vs, P, t, cal + 0.1); } });
        lista.push({ y: w.gato.h > 1 ? 213.5 : w.gato.y, f: function () { dibujarGato(ctx, w, w.gato, P, t, cal); } });
        lista.push({ y: w.perro.y, f: function () { dibujarPerro(ctx, w, w.perro, P, t, cal); } });
        lista.push({ y: w.cachorro.y, f: function () { dibujarPerro(ctx, w, w.cachorro, P, t, cal); } });
        lista.push({ y: w.juguete.y - 0.5, f: function () { dibujarPelota(ctx, w, w.juguete, P, cal); } });
        dibujarOrdenado(lista);
        dibujarFlot(ctx, w, P);
        if (!vs.fuera && vs.acc && vs.acc.brazo === "charla") burbuja(ctx, w, vs.x - 2, vs.y - 74, t, Math.floor(t / 3) % 2 ? "corazon" : "sol");
    }

    // Cobija de retazos sobre la cama; si alguien está acostado, cubre las piernas o el cuerpo.
    function dibujarCobija(ctx, w, P, t, cal, dormido, ocupada) {
        var Cm = w.cama, x0 = Cm.x0 + (dormido ? 15 : 12), x1 = Cm.x1 - 1;
        var resp = dormido && Math.sin(t * 1.4) > 0 ? 1 : 0;
        var top = dormido ? 186 - resp : (ocupada ? 188 : 191);
        var cols = [[214, 110, 90], [236, 200, 120], [120, 160, 140], [236, 226, 210], [150, 120, 170]];
        for (var x = x0, k = 0; x < x1; x += 6, k++) {
            for (var y = top, j = 0; y < 204; y += 5, j++) {
                var c = cols[(k * 3 + j * 2) % cols.length];
                br(ctx, w, x, y, Math.min(6, x1 - x), Math.min(5, 204 - y), CC(c, P, cal));
            }
        }
        br(ctx, w, x0, top, x1 - x0, 1, CC([250, 240, 226], P, cal));
        br(ctx, w, x0, 203, x1 - x0, 3, CC([200, 96, 80], P, cal));
        if (dormido) bel(ctx, w, x0 + 18, top + 1, 14, 3, CC([214, 110, 90], P, cal));
    }

    function toqueRecamara(w, px, py) {
        var x = ax(w, px), y = ay(w, py), R = Math.random, i;
        var yo = w.yo;
        if (!yo.fuera && ((yo.asiento === w.enCama && x > -50 && x < -10 && y > 160 && y < 200) || (yo.asiento !== w.enCama && tocaPersona(w, yo, x, y)))) {
            if (yo.dormido) { yo.acc = null; yo.cola = [{ a: "sentar", s: w.enCama, brazo: "estirar", t: 2.5 }, { a: "sentar", s: w.enCama, brazo: "celular", t: 6 }]; }
            else yo.saludo = 2.4;
            flotar(w, "corazon", yo.x - 3, (yo.asiento === w.enCama ? 162 : yo.y - 74));
            return "persona";
        }
        if (!w.vis2.fuera && tocaPersona(w, w.vis2, x, y)) { w.vis2.saludo = 2.4; return "persona"; }
        var pe = w.perro, ca = w.cachorro;
        if (Math.abs(x - ca.x) < 9 && y > ca.y - 16 && y < ca.y + 3) {
            ca.st = "reverencia"; ca.tm = 1.5; ca.feliz = 3; w.juguete.vx = (R() < 0.5 ? -1 : 1) * 50; w.juguete.vy = 30;
            flotar(w, "corazon", ca.x - 3, ca.y - 20);
            return "cachorro";
        }
        if (Math.abs(x - pe.x) < 26 && y > pe.y - 30 && y < pe.y + 4) {
            pe.feliz = 4;
            if (pe.st === "dormir") { pe.st = "echado"; pe.tm = 5; } else { pe.st = "sentado"; pe.tm = 4; }
            flotar(w, "corazon", pe.x - 3, pe.y - 32);
            return "perro";
        }
        var ga = w.gato;
        if (Math.abs(x - ga.x) < 12 && y > ga.y - ga.h - 22 && y < ga.y - ga.h + 3) {
            ga.feliz = 3; ga.st = ga.st === "dormir" ? "estirar" : "acicalar"; ga.tm = 2.4;
            flotar(w, "corazon", ga.x - 3, ga.y - ga.h - 24);
            return "gato";
        }
        if (Math.abs(x - ca.x) < 4 || (Math.abs(x - w.juguete.x) < 5 && Math.abs(y - w.juguete.y) < 6)) { w.juguete.vx = (x < w.juguete.x ? 1 : -1) * 50; w.juguete.vy = 34; ca.meta = { x: w.juguete.x, y: w.juguete.y, st: "reverencia", tm: 1 }; ca.corre = true; return "juguete"; }
        var Pe = w.pecera;
        if (x > Pe.x0 - 2 && x < Pe.x1 + 2 && y > Pe.y0 - 4 && y < Pe.y1 + 2) {
            for (i = 0; i < w.peces.length; i++) { w.peces[i].prisa = 1.5; w.peces[i].tx = Pe.x0 + 4 + R() * (Pe.x1 - Pe.x0 - 8); }
            for (i = 0; i < 8; i++) w.burbujas.push({ x: x + (R() - 0.5) * 6, y: Math.min(Pe.y1 - 3, y), v: 8 + R() * 8 });
            return "pecera";
        }
        var Bu = w.buro;
        if (x > Bu.x0 - 3 && x < Bu.x0 + 12 && y > Bu.top - 24 && y < Bu.top) { Bu.lamp = !Bu.lamp; Bu.lampOn = Bu.lamp && !w.yo.dormido; return "lampara"; }
        if (y < 36 && y > 12) { w.foqModo = (w.foqModo + 1) % 3; return "foquitos"; }
        if (enCristal(w, px, py, 1)) {
            for (i = 0; i < w.aves.length; i++) w.aves[i].asusta = true;
            w.ardilla.st = "corre"; w.ardilla.tm = 2; w.ardilla.visible = true;
            w.golpe = { x: Math.round(px), y: Math.round(py), e: 0 };
            if (P_night(w) > 0.45 && py < w.sky[clamp(Math.round(px), 0, w.W - 1)]) {
                w.meteors.push({ x: px, y: py, vx: (px < w.W / 2 ? 1 : -1) * 70, vy: 26, life: 0.8 });
                return "estrella";
            }
            return "ventana";
        }
        if ((x > -156 && x < -108 && y > 100 && y < 214) || (x > -218 && x < -176 && y > 150 && y < 224) || (x > 110 && x < 146 && y > 160 && y < 222)) {
            for (i = 0; i < 3; i++) flotar(w, "hoja", x - 4 + R() * 8, y - 8);
            w.riego = 1;
            return "planta";
        }
        if (x > w.puerta.x0 && x < w.puerta.x1 && y > w.puerta.top && y < 186) {
            w.puerta.abierta = 1;
            if (w.vis2.fuera && w.vis2.acc && w.vis2.acc.a === "salir" && !dormidaHora(w.hour)) w.vis2.acc.r = 0;
            return "puerta";
        }
        return null;
    }

    SCENES.recamara_plantas = {
        create: crearRecamara, draw: dibujarRecamara, front: frenteRecamara, ambient: ambienteRecamara,
        step: pasoRecamara, life: vidaRecamara, tint: matizRecamara, poke: toqueRecamara
    };

    // ======================================================================================
    // 8. Escena: Sala con Chimenea (sala_chimenea)
    // ======================================================================================

    function navidad(w) {
        if (w.noSeason) return false;
        var d = today(w), m = d.getMonth(), dd = d.getDate();
        return m === 11 || (m === 0 && dd <= 6);
    }

    function crearSala(W, H, seed, opts) {
        var R = rng(seed || 303), i, x;
        var w = mundoBase(W, H, opts, "sala_chimenea");
        var hb = w.halfB;

        agregarVentana(w, { x0: -148, x1: -72, y0: 40, y1: 140, mx: [-111], mg: 2, my: [88] });
        agregarVentana(w, { x0: 72, x1: 148, y0: 40, y1: 140, mx: [109], mg: 2, my: [88] });
        w.yW = by(w, 140); w.base = by(w, 132); w.axis = w.base;
        w.span = [clamp(bx(w, -148) / W, 0.02, 0.45), clamp(bx(w, 148) / W, 0.55, 0.98)];

        // Jardín: cerro lejano, pinos de varios tamaños, cerca, farol y comedero.
        w.cerro = [];
        for (x = -160; x <= 160; x++) w.cerro.push(Math.round(92 + Math.sin(x * 0.03 + 0.7) * 7 + Math.sin(x * 0.09 + 2) * 3));
        w.pinos = [];
        x = -160;
        while (x < 160) {
            var lejos = R() < 0.55;
            w.pinos.push({ x: x, base: lejos ? 112 : 124 + ri(R, 0, 6), h: lejos ? ri(R, 16, 26) : ri(R, 30, 52), lejos: lejos });
            x += lejos ? ri(R, 6, 14) : ri(R, 18, 34);
        }
        w.pinos.sort(function (a, b) { return a.lejos === b.lejos ? 0 : (a.lejos ? -1 : 1); });
        iniciarCielo(w);
        for (x = -160; x <= 160; x++) subirCielo(w, bx(w, x), bx(w, x + 1), by(w, w.cerro[x + 160]));
        for (i = 0; i < w.pinos.length; i++) { var pn = w.pinos[i]; subirCielo(w, bx(w, pn.x - 2), bx(w, pn.x + 3), by(w, pn.base - pn.h)); }
        w.farol = { x: -96, y: 126 };
        w.comedero = { x: 98, y: 102 };
        subirCielo(w, bx(w, -97), bx(w, -94), by(w, 104));
        w.buho = { x: 0, y: 0, pino: null, tm: 0 };
        for (i = 0; i < w.pinos.length; i++) { var q = w.pinos[i]; if (!q.lejos && q.x > 116 && q.x < 144 && !w.buho.pino) w.buho.pino = q; }
        if (!w.buho.pino) w.buho.pino = { x: 132, base: 128, h: 44 };
        w.venados = null;
        w.timers2 = { venado: 20 + R() * 30 };
        w.luciernagas = [];
        for (i = 0; i < 14; i++) w.luciernagas.push({ x: -150 + R() * 300, y: 118 + R() * 18, ph: R() * 6, v: 2 + R() * 3 });
        w.aves = [];

        // Interior.
        w.chimenea = { x0: -40, x1: 40, boca: [-20, 20, 150, 186], fuego: 1, aviva: 0, chispas: [] };
        w.sillones = [{ x0: -98, x1: -56, d: 1 }, { x0: 56, x1: 98, d: -1 }];
        w.estante = { x0: -238, x1: -188, top: 72, repisas: [] };
        for (i = 0; i < 5; i++) w.estante.repisas.push(generarRepisa(R, 46, 15));
        w.lampara = { x: -174, on: true };
        w.apliques = { on: true };
        w.piano = { x0: 176, x1: 234, top: 146, notas: 0 };
        w.reloj = { x: 161 };
        w.tetera = { x: -109, y: 188 };
        w.tazaMesa = { x: -7, y: 231 };
        w.velas = [[-35, 115], [-30, 111], [33, 113]];
        w.relojRepisa = { x: 0, y: 116 };
        w.relleno = [];
        for (x = 248; x < hb + 20; x += 40) {
            w.relleno.push({ x: x, p: pick(R, ["monstera", "ficus", "sanse"]), e: 1.2 + R() * 0.4 });
            w.relleno.push({ x: -x, p: pick(R, ["monstera", "ficus", "sanse"]), e: 1.2 + R() * 0.4 });
        }

        // Dos personas en los sillones.
        var A = nuevaPersona(R, { estambre: pick(R, [[200, 80, 96], [90, 140, 200], [230, 190, 80]]), taza: [236, 226, 210], libro: pick(R, PAL_LIBROS) });
        var B = nuevaPersona(R, { taza: [180, 90, 80], libro: pick(R, PAL_LIBROS) });
        while (B.top === A.top) B.top = pick(R, ROPA_ARRIBA);
        while (B.peinado === A.peinado) B.peinado = pick(R, ["corto", "largo", "chongo", "rizado"]);
        A.sillon = { x: -80, y: 216, alto: 18, d: 1, recargado: true };
        B.sillon = { x: 80, y: 216, alto: 18, d: -1, recargado: true };
        A.x = A.sillon.x; A.y = 216; A.asiento = A.sillon; A.pose = "sentado"; A.alto = 18; A.recargado = true;
        B.x = B.sillon.x; B.y = 216; B.d = -1; B.asiento = B.sillon; B.pose = "sentado"; B.alto = 18; B.recargado = true;
        A.plan = planSalaA; B.plan = planSalaB;
        w.A = A; w.B = B; w.gente = [A, B];

        // Perro grande junto al fuego, gatito con el estambre, gato.
        w.perro = { x: -8, y: 214, d: 1, s: 1.5, col: pick(R, [[170, 110, 66], [226, 214, 196], [60, 52, 50]]), oreja: null, collar: [60, 120, 80], st: "dormir", tm: 12, seed: ri(R, 1, 99) };
        w.perro.plan = planPerroSala;
        w.gatito = { x: -40, y: 236, h: 0, d: 1, s: 0.64, col: pick(R, [[226, 170, 110], [240, 236, 228], [70, 64, 70]]), pecho: [250, 248, 244], rayas: true, st: "sentado", tm: 2, seed: ri(R, 1, 99) };
        w.gatito.plan = planGatitoSala;
        w.estambre = { x: -48, y: 238, r: 2.6, vx: 0, rot: 0, min: -120, max: 40, col: A.estambre, estambre: true, alto: 0, vy: 0 };
        w.gato = { x: 220, y: 214, h: 68, d: -1, s: 1.25, col: pick(R, [[70, 66, 74], [214, 132, 70], [236, 230, 220]]), st: "dormir", tm: 14, seed: ri(R, 1, 99),
            lugares: [{ x: 220, y: 214, h: 68, st: "dormir" }, { x: 30, y: 200, h: 0, st: "pan" }, { x: -120, y: 226, h: 0 }] };

        genSky(w, R);
        initLife(w, R);
        iniciarGotas(w, R);
        w.rainChance = 0.25;
        recortarExterior(w);
        return w;
    }

    function planSalaA(w, p) {
        var R = Math.random, S = p.sillon, r = R();
        var volver = [{ a: "ir", x: -64, y: 226 }, { a: "ir", x: S.x, y: S.y }];
        if (p.asiento !== S) p.cola = volver.slice();
        if (r < 0.14 && w.chimenea.fuego < 1.2) {
            p.cola = [{ a: "ir", x: -64, y: 226 }, { a: "ir", x: -34, y: 206, d: 1 },
                { a: "pose", pose: "agachado", brazo: "atizar", t: 3, d: 1 },
                { a: "fn", f: function (w) { w.chimenea.aviva = 6; for (var k = 0; k < 10; k++) chispa(w, true); } },
                { a: "pose", t: 1.5, d: 1 }].concat(volver);
            return;
        }
        if (r < 0.24) {
            p.cola = [{ a: "ir", x: -64, y: 226 },
                { a: "fn", f: function (w, p) { var g = w.perro; p.cola.unshift({ a: "ir", x: g.x - g.d * 14 - 4, y: g.y + 4 }); } },
                { a: "fn", f: function (w, p) { p.d = w.perro.x > p.x ? 1 : -1; w.perro.feliz = 5; if (w.perro.st === "dormir") { w.perro.st = "echado"; w.perro.tm = 6; } flotar(w, "corazon", w.perro.x, w.perro.y - 30); } },
                { a: "pose", pose: "agachado", brazo: "acariciar", t: 4 }].concat(volver);
            return;
        }
        var br0 = r < 0.6 ? "tejer" : (r < 0.75 ? "taza" : (r < 0.88 ? "charla" : "libro"));
        p.cola.push({ a: "sentar", s: S, brazo: br0, t: 10 + R() * 12 });
    }

    function planSalaB(w, p) {
        var R = Math.random, S = p.sillon, r = R();
        var volver = [{ a: "ir", x: 64, y: 226 }, { a: "ir", x: S.x, y: S.y }];
        if (p.asiento !== S) p.cola = volver.slice();
        if (r < 0.16) {
            var banco = { x: 204, y: 222, alto: 14, d: 1, espalda: true };
            p.cola = [{ a: "ir", x: 64, y: 228 }, { a: "ir", x: 190, y: 228 }, { a: "ir", x: 204, y: 222 },
                { a: "sentar", s: banco, brazo: "teclear", t: 14 + R() * 10 },
                { a: "ir", x: 190, y: 230 }].concat(volver);
            return;
        }
        if (r < 0.26) {
            p.cola = [{ a: "ir", x: 64, y: 226 }, { a: "ir", x: 112, y: 214, d: 1 }, { a: "pose", brazo: "mirar", t: 6, d: 1 },
                { a: "fn", f: function (w) { for (var k = 0; k < w.aves.length; k++) w.aves[k].asusta = R() < 0.3; } },
                { a: "pose", t: 2, d: -1 }].concat(volver);
            return;
        }
        var br0 = r < 0.5 ? "libro" : (r < 0.7 ? "taza" : (r < 0.88 ? "charla" : "celular"));
        p.cola.push({ a: "sentar", s: S, brazo: br0, t: 10 + R() * 12 });
    }

    function planPerroSala(w, g, R) {
        var r = R(), casa = { x: -8, y: 214 };
        if (Math.abs(g.x - casa.x) > 4) { g.meta = { x: casa.x, y: casa.y, st: "echado", d: 1, tm: 5 }; return; }
        if (r < 0.5) { g.st = "dormir"; g.tm = 14 + R() * 14; }
        else if (r < 0.78) { g.st = "echado"; g.tm = 6 + R() * 8; }
        else if (r < 0.88) { g.st = "sentado"; g.tm = 4; }
        else { var B = w.B; g.meta = { x: B.x - (B.d > 0 ? -16 : 16), y: Math.max(222, B.y + 6), st: "sentado", tm: 5, d: B.x > g.x ? 1 : -1 }; g.feliz = 3; }
    }

    function planGatitoSala(w, c, R) {
        var b = w.estambre, dx = b.x - c.x, r = R();
        if (Math.abs(dx) > 7 && r < 0.7) { c.meta = { x: b.x - (dx > 0 ? 5 : -5), y: b.y, h: 0, st: r < 0.3 ? "acechar" : "manotazo", tm: 0.8 + R() }; c.corre = R() < 0.4; return; }
        if (Math.abs(dx) <= 7) {
            if (c.st === "acechar") { c.salta = { x0: c.x, x1: b.x, h0: 0, h1: 0, f: 0, dur: 0.4 }; c.d = dx > 0 ? 1 : -1; b.vx = c.d * (26 + R() * 26); b.vy = 24; c.tm = 0.6; return; }
            b.vx = (R() < 0.5 ? -1 : 1) * (20 + R() * 22); c.st = "manotazo"; c.tm = 0.7; return;
        }
        c.st = "sentado"; c.tm = 1.5 + R() * 2;
    }

    function chispa(w, fuerte) {
        var R = Math.random, Ch = w.chimenea;
        Ch.chispas.push({ x: -10 + R() * 20, y: 176, vx: (R() - 0.5) * 8, vy: -(14 + R() * (fuerte ? 26 : 12)), vida: 0.8 + R() * 0.8 });
    }

    function matizSala(P) {
        var n = P.night;
        P.top = mix(P.top, [20, 26, 56], 0.15 * n);
    }

    function dibujarSala(ctx, w, P, t) {
        var W = w.W, H = w.H, N = nk(P), i, j, x;
        ctx.clearRect(0, 0, W, H);
        var hb = w.halfB + 2;
        var cal = N * 0.24;
        function calX(xx) { return cal + N * 0.2 * clamp(1 - Math.abs(xx) / 120, 0, 1); }   // el fuego entibia el centro

        // --- Techo de madera con vigas.
        br(ctx, w, -hb, 0, hb * 2, 14, CC([150, 104, 70], P, cal * 0.6));
        for (x = Math.floor(-hb / 6) * 6; x < hb; x += 6) br(ctx, w, x, 0, 1, 14, CC([120, 82, 56], P, cal * 0.6));
        for (x = -hb + 26; x < hb; x += 70) { br(ctx, w, x, 0, 10, 16, CC([90, 60, 42], P, cal * 0.5)); br(ctx, w, x, 0, 2, 16, CC([120, 84, 60], P, cal * 0.5)); }
        br(ctx, w, -hb, 14, hb * 2, 2, CC([90, 60, 42], P, cal * 0.5));

        // --- Muros: aplanado cálido y lambrín de madera.
        var mur = [226, 202, 164];
        for (x = -hb; x < hb; x += 8) br(ctx, w, x, 16, 8, 136, CC(mul(mur, 1 + (hash2(Math.floor(x + 500), 3) - 0.5) * 0.04), P, calX(x)));
        for (i = 0; i < 260; i++) br(ctx, w, -hb + hash2(i, 7) * hb * 2, 20 + hash2(i, 9) * 128, 1, 1, CC(mul(mur, 0.92), P, cal));
        var lam = [124, 82, 54];
        for (x = -hb; x < hb; x += 4) br(ctx, w, x, 152, 4, 34, CC(lam, P, calX(x)));
        for (x = Math.floor(-hb / 24) * 24; x < hb; x += 24) {
            br(ctx, w, x + 3, 158, 18, 22, CC(mul(lam, 0.86), P, calX(x)));
            br(ctx, w, x + 3, 158, 18, 1, CC(mul(lam, 0.7), P, calX(x)));
            br(ctx, w, x + 3, 179, 18, 1, CC(mix(lam, [255, 230, 200], 0.2), P, calX(x)));
        }
        br(ctx, w, -hb, 150, hb * 2, 3, CC(mix(lam, [255, 230, 200], 0.18), P, cal));

        // --- Cristales y jardín afuera.
        limpiarCristal(ctx, w);
        exteriorSala(ctx, w, P, t);
        reflejosVidrio(ctx, w, P);
        // Marcos de madera, parteluces, alféizares y cortinas a cuadros.
        for (i = 0; i < w.vents.length; i++) {
            var B = w.vents[i].b, cM = CC([96, 64, 44], P, cal), cML = CC([140, 98, 68], P, cal);
            br(ctx, w, B.x0 - 4, B.y0 - 4, B.x1 - B.x0 + 8, 4, cM);
            br(ctx, w, B.x0 - 4, B.y0 - 4, 4, B.y1 - B.y0 + 4, cM);
            br(ctx, w, B.x1, B.y0 - 4, 4, B.y1 - B.y0 + 4, cM);
            br(ctx, w, B.x0 - 4, B.y0 - 4, B.x1 - B.x0 + 8, 1, cML);
            br(ctx, w, B.mx[0], B.y0, 2, B.y1 - B.y0, cM);
            br(ctx, w, B.x0, B.my[0], B.x1 - B.x0, 2, cM);
            br(ctx, w, B.x0 - 7, B.y1, B.x1 - B.x0 + 14, 4, CC([168, 120, 82], P, cal));
            br(ctx, w, B.x0 - 7, B.y1, B.x1 - B.x0 + 14, 1, CC([210, 166, 120], P, cal));
            br(ctx, w, B.x0 - 6, B.y1 + 4, B.x1 - B.x0 + 12, 1, CC([80, 54, 40], P, 0));
            // Cenefa y cortinas recogidas.
            var cR = [176, 60, 56];
            br(ctx, w, B.x0 - 10, B.y0 - 10, B.x1 - B.x0 + 20, 8, CC(cR, P, cal));
            for (x = B.x0 - 10; x < B.x1 + 10; x += 4) { br(ctx, w, x, B.y0 - 10, 1, 8, CC(mul(cR, 0.75), P, cal)); br(ctx, w, x + 2, B.y0 - 3, 2, 1, CC(mul(cR, 0.75), P, cal)); }
            br(ctx, w, B.x0 - 10, B.y0 - 6, B.x1 - B.x0 + 20, 1, CC([230, 210, 180], P, cal));
            for (var lado = -1; lado <= 1; lado += 2) {
                for (var yc = B.y0 - 2; yc < 150; yc++) {
                    var an = yc < 96 ? 9 - (yc - B.y0) * 0.04 : (yc < 104 ? 5 : 5 + (yc - 104) * 0.12);
                    var xi = lado < 0 ? B.x0 - 10 : B.x1 + 10 - an;
                    br(ctx, w, xi, yc, an, 1, CC((Math.floor(yc / 4) % 2) ? cR : mul(cR, 0.82), P, cal));
                    if (an > 4) br(ctx, w, xi + an * 0.5, yc, 1, 1, CC([230, 210, 180], P, cal));
                }
                br(ctx, w, lado < 0 ? B.x0 - 11 : B.x1 + 4, 98, 7, 3, CC([214, 170, 80], P, cal));
            }
        }

        // --- Piso, tapete persa.
        pisoDuela(ctx, w, P, [120, 78, 50], cal);
        for (x = -hb; x < hb; x += 4) {
            var k2 = clamp(1 - Math.abs(x) / 90, 0, 1) * N * 0.5;
            if (k2 > 0.02) { ctx.globalAlpha = k2 * 0.35; br(ctx, w, x, 186, 4, 40, "#ff9a50"); ctx.globalAlpha = 1; }
        }
        tapetePersa(ctx, w, P, 0, 204, 252, 196, 236, calX(0));
        parcheLuz(ctx, w, P);

        // --- Relleno lateral.
        for (i = 0; i < w.relleno.length; i++) planta(ctx, w, P, w.relleno[i].x, 216, w.relleno[i].e, w.relleno[i].p, [176, 110, 74], cal, 0);

        // --- Chimenea de piedra.
        dibujarChimenea(ctx, w, P, cal, calX);

        // --- Librero, lámpara de pie, cuadros.
        var L = w.estante, mad = [98, 62, 42];
        br(ctx, w, L.x0, L.top, L.x1 - L.x0, 140, CC(mul(mad, 0.6), P, cal));
        br(ctx, w, L.x0, L.top, 3, 140, CC(mad, P, cal));
        br(ctx, w, L.x1 - 3, L.top, 3, 140, CC(mad, P, cal));
        br(ctx, w, L.x0 - 2, L.top - 3, L.x1 - L.x0 + 4, 4, CC(mix(mad, [240, 220, 190], 0.2), P, cal));
        for (i = 0; i < 5; i++) {
            var ys = L.top + 24 + i * 24;
            br(ctx, w, L.x0 + 2, ys, L.x1 - L.x0 - 4, 2, CC(mad, P, cal));
            br(ctx, w, L.x0 + 2, ys, L.x1 - L.x0 - 4, 1, CC(mix(mad, [255, 236, 210], 0.2), P, cal));
            dibujarRepisa(ctx, w, P, L.x0 + 3, ys, L.repisas[i], cal);
        }
        br(ctx, w, L.x0 + 2, L.top + 124, L.x1 - L.x0 - 4, 14, CC(mul(mad, 0.8), P, cal));
        br(ctx, w, L.x0 + 22, L.top + 129, 6, 2, CC([214, 180, 100], P, cal));
        planta(ctx, w, P, L.x0 + 12, L.top - 3, 0.7, "pothos", [226, 220, 210], cal, 0);
        br(ctx, w, L.x0 + 30, L.top - 12, 8, 9, CC([180, 140, 90], P, cal));
        bdi(ctx, w, L.x0 + 34, L.top - 14, 3, CC([200, 196, 186], P, cal));
        var lp = w.lampara;
        br(ctx, w, lp.x - 5, 213, 10, 2, CC([60, 46, 36], P, cal));
        br(ctx, w, lp.x, 120, 1, 94, CC([80, 60, 44], P, cal));
        for (var r0 = 0; r0 < 14; r0++) br(ctx, w, lp.x - 6 - r0 * 0.3, 106 + r0, 12 + r0 * 0.6, 1, CC([214, 150, 96], P, cal));
        cuadro(ctx, w, P, -178, 40, 22, 28, "retrato", cal, 1);
        cuadro(ctx, w, P, -60, 40, 12, 16, "botanico", cal, 6);
        cuadro(ctx, w, P, 50, 44, 12, 14, "foto", cal, 7);
        cuadro(ctx, w, P, 186, 64, 26, 20, "paisaje", cal, 2);
        cuadro(ctx, w, P, 216, 92, 14, 18, "foto", cal, 3);

        // --- Sillones de perfil, mesitas y piano, reloj de péndulo.
        for (i = 0; i < 2; i++) dibujarSillon(ctx, w, P, w.sillones[i], calX(w.sillones[i].x0));
        // Mesitas laterales con tetera y libros.
        br(ctx, w, -116, 196, 14, 2, CC([110, 72, 48], P, cal));
        br(ctx, w, -110, 198, 2, 16, CC([90, 60, 40], P, cal));
        br(ctx, w, -116, 212, 14, 2, CC([90, 60, 40], P, cal));
        bel(ctx, w, -109, 192, 4, 3, CC([236, 232, 222], P, cal));
        br(ctx, w, -105, 191, 3, 1, CC([236, 232, 222], P, cal));
        br(ctx, w, -110, 188, 2, 1, CC([236, 232, 222], P, cal));
        w.tetera = { x: -109, y: 188 };
        br(ctx, w, 102, 196, 14, 2, CC([110, 72, 48], P, cal));
        br(ctx, w, 108, 198, 2, 16, CC([90, 60, 40], P, cal));
        br(ctx, w, 102, 212, 14, 2, CC([90, 60, 40], P, cal));
        br(ctx, w, 104, 193, 10, 3, CC([70, 110, 150], P, cal));
        br(ctx, w, 105, 191, 8, 2, CC([200, 90, 70], P, cal));
        dibujarPiano(ctx, w, P, cal);
        dibujarRelojPendulo(ctx, w, P, cal);
        // Mesa de centro con juego de té y ajedrez.
        br(ctx, w, -30, 236, 60, 3, CC([120, 80, 52], P, calX(0)));
        br(ctx, w, -30, 236, 60, 1, CC([170, 120, 80], P, calX(0)));
        br(ctx, w, -27, 239, 3, 9, CC([90, 60, 40], P, calX(0)));
        br(ctx, w, 24, 239, 3, 9, CC([90, 60, 40], P, calX(0)));
        for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) br(ctx, w, 4 + i * 2.5, 233 + j * 0.75, 2.5, 1, (i + j) % 2 ? CC([236, 226, 206], P, calX(0)) : CC([80, 56, 40], P, calX(0)));
        br(ctx, w, 6, 230, 1, 3, CC([240, 236, 226], P, calX(0)));
        br(ctx, w, 11, 230, 1, 3, CC([40, 34, 34], P, calX(0)));
        bel(ctx, w, -16, 233, 4, 2, CC([236, 232, 222], P, calX(0)));
        br(ctx, w, -18, 230, 4, 3, CC([236, 232, 222], P, calX(0)));
        br(ctx, w, -8, 232, 3, 4, CC([214, 120, 92], P, calX(0)));
        w.tazaMesa = { x: -7, y: 231 };
    }

    function exteriorSala(ctx, w, P, t) {
        var i, x, cov = P.snowCover || 0;
        for (x = -160; x <= 160; x++) {
            var yc = w.cerro[x + 160];
            brV(ctx, w, x, yc, 1, 30, css(mix(lit(cov > 0.3 ? [200, 210, 226] : [96, 126, 120], P), P.haze, 0.35 + P.fog * 0.4)));
        }
        var cPasto = cov > 0.3 ? [226, 232, 242] : [104, 150, 90];
        brV(ctx, w, -160, 112, 320, 30, css(lit(cPasto, P)));
        for (i = 0; i < 80; i++) brV(ctx, w, -150 + hash2(i, 3) * 300, 114 + hash2(i, 5) * 26, 2, 1, css(lit(mul(cPasto, 0.88), P)));
        for (i = 0; i < w.pinos.length; i++) {
            var p = w.pinos[i], neb = p.lejos ? 0.3 : 0;
            var cP = mix(lit([52, 104, 76], P), P.haze, neb + P.fog * 0.3), cPD = mul(cP, 0.78);
            brV(ctx, w, p.x - 1, p.base - 4, 3, 4, css(mix(lit([90, 62, 46], P), P.haze, neb)));
            var cap = Math.max(3, Math.round(p.h / 7));
            for (var c = 0; c < cap; c++) {
                var y0 = p.base - 4 - (c + 1) * (p.h - 4) / cap, alto = (p.h - 4) / cap + 3;
                var anc0 = (cap - c) / cap * p.h * 0.34 + 2;
                for (var r = 0; r < alto; r++) {
                    var an = anc0 * (r + 1) / alto;
                    brV(ctx, w, p.x - an, y0 + r, an, 1, css(cP));
                    brV(ctx, w, p.x, y0 + r, an + 1, 1, css(cPD));
                }
                if (cov > 0.2) brV(ctx, w, p.x - anc0 * 0.6, y0 + alto - 2, anc0 * 1.2, 1, CL([236, 242, 250], P));
            }
            brV(ctx, w, p.x, p.base - p.h - 1, 1, 2, css(cP));
        }
        // Cerca de madera.
        var cCe = lit([150, 110, 76], P);
        brV(ctx, w, -160, 122, 320, 2, css(cCe));
        brV(ctx, w, -160, 128, 320, 2, css(cCe));
        for (x = -158; x < 160; x += 9) { brV(ctx, w, x, 118, 3, 22, css(cCe)); brV(ctx, w, x, 118, 3, 1, css(mix(cCe, [255, 255, 255], 0.2))); if (cov > 0.3) brV(ctx, w, x, 117, 3, 1, CL([240, 244, 252], P)); }
        // Farol y comedero de pájaros.
        var F = w.farol;
        brV(ctx, w, F.x, 106, 2, 34, CL([40, 40, 46], P));
        brV(ctx, w, F.x - 2, 100, 6, 6, CL([40, 40, 46], P));
        brV(ctx, w, F.x - 1, 101, 4, 4, nk(P) > 0.3 ? "#ffe2a0" : CL([200, 210, 220], P));
        var Cd = w.comedero;
        brV(ctx, w, Cd.x, Cd.y, 2, 40, CL([110, 80, 56], P));
        brV(ctx, w, Cd.x - 6, Cd.y - 2, 14, 2, CL([150, 70, 60], P));
        brV(ctx, w, Cd.x - 4, Cd.y, 10, 5, CL([200, 170, 120], P));
        brV(ctx, w, Cd.x - 5, Cd.y + 5, 12, 1, CL([110, 80, 56], P));
        if (cov > 0.3) brV(ctx, w, Cd.x - 6, Cd.y - 3, 14, 1, CL([240, 244, 252], P));
    }

    function tapetePersa(ctx, w, P, cx, y0, y1, a0, a1, cal) {
        tapete(ctx, w, P, cx, y0, y1, a0, a1, [[120, 40, 44], [150, 56, 56], [196, 140, 80], [40, 56, 90]], cal, "rombos");
        // Medallón central y esquinas.
        bel(ctx, w, cx, (y0 + y1) / 2, 22, 8, CC([40, 56, 90], P, cal));
        bel(ctx, w, cx, (y0 + y1) / 2, 16, 5.5, CC([196, 140, 80], P, cal));
        bel(ctx, w, cx, (y0 + y1) / 2, 8, 2.6, CC([150, 56, 56], P, cal));
    }

    function dibujarChimenea(ctx, w, P, cal, calX) {
        var Ch = w.chimenea, i, j, x, y;
        var piedra = [150, 140, 130];
        // Pecho de piedra hasta el techo.
        br(ctx, w, Ch.x0, 16, Ch.x1 - Ch.x0, 170, CC(mul(piedra, 0.62), P, calX(0)));
        for (y = 16, j = 0; y < 186; j++) {
            var hy = 5 + Math.floor(hash2(j, 11) * 3);
            for (x = Ch.x0 + 1 - (j % 2) * 4; x < Ch.x1 - 1;) {
                var ww = 7 + Math.floor(hash2(x + 300, j) * 6);
                var xa = Math.max(Ch.x0 + 1, x), xb = Math.min(Ch.x1 - 1, x + ww - 1);
                var tono = mul(piedra, 0.86 + hash2(j, x + 99) * 0.28);
                if (hash2(x, j * 3) < 0.15) tono = mix(tono, [176, 150, 120], 0.4);
                if (xb > xa) {
                    br(ctx, w, xa, y + 1, xb - xa, hy - 1, CC(tono, P, calX(0)));
                    br(ctx, w, xa, y + 1, xb - xa, 1, CC(mix(tono, [255, 250, 240], 0.2), P, calX(0)));
                }
                x += ww;
            }
            y += hy;
        }
        // Boca de la chimenea con arco, ladrillo refractario y rejilla.
        var b = Ch.boca;
        br(ctx, w, b[0] - 4, b[2] - 6, b[1] - b[0] + 8, b[3] - b[2] + 6, CC([96, 70, 60], P, calX(0)));
        for (x = b[0]; x < b[1]; x++) {
            var dx = (x - (b[0] + b[1]) / 2) / ((b[1] - b[0]) / 2), arco = Math.round(4 * (1 - Math.sqrt(Math.max(0, 1 - dx * dx))));
            br(ctx, w, x, b[2] + arco, 1, b[3] - b[2] - arco, CC([30, 22, 24], P, 0));
        }
        for (y = b[2] + 6; y < b[3]; y += 4) br(ctx, w, b[0] + 1, y, b[1] - b[0] - 2, 1, CC([54, 34, 30], P, 0));
        br(ctx, w, b[0] + 3, b[3] - 4, b[1] - b[0] - 6, 2, CC([50, 46, 50], P, 0));
        for (x = b[0] + 4; x < b[1] - 3; x += 4) br(ctx, w, x, b[3] - 6, 1, 6, CC([50, 46, 50], P, 0));
        // Hogar de piedra que sale al piso.
        br(ctx, w, Ch.x0 - 6, 186, Ch.x1 - Ch.x0 + 12, 8, CC([130, 122, 116], P, calX(0)));
        br(ctx, w, Ch.x0 - 6, 186, Ch.x1 - Ch.x0 + 12, 1, CC([190, 180, 170], P, calX(0)));
        br(ctx, w, Ch.x0 - 6, 193, Ch.x1 - Ch.x0 + 12, 1, CC([80, 72, 70], P, 0));
        // Repisa de madera con velas, reloj, fotos y florero.
        br(ctx, w, Ch.x0 - 8, 124, Ch.x1 - Ch.x0 + 16, 6, CC([110, 70, 46], P, calX(0)));
        br(ctx, w, Ch.x0 - 8, 124, Ch.x1 - Ch.x0 + 16, 1, CC([170, 116, 76], P, calX(0)));
        br(ctx, w, Ch.x0 - 6, 130, 4, 3, CC([90, 58, 40], P, calX(0)));
        br(ctx, w, Ch.x1 + 2, 130, 4, 3, CC([90, 58, 40], P, calX(0)));
        br(ctx, w, -36, 116, 3, 8, CC([240, 232, 210], P, calX(0)));
        br(ctx, w, -31, 112, 3, 12, CC([240, 232, 210], P, calX(0)));
        w.velas = [[-35, 115], [-30, 111], [33, 113]];
        br(ctx, w, 32, 114, 3, 10, CC([240, 232, 210], P, calX(0)));
        br(ctx, w, -6, 110, 12, 14, CC([110, 70, 46], P, calX(0)));
        bdi(ctx, w, 0, 116, 4.5, CC([236, 228, 206], P, calX(0)));
        w.relojRepisa = { x: 0, y: 116 };
        cuadro(ctx, w, P, -24, 114, 8, 10, "foto", calX(0), 4);
        cuadro(ctx, w, P, 13, 112, 9, 12, "foto", calX(0), 5);
        br(ctx, w, 25, 117, 5, 7, CC([60, 110, 140], P, calX(0)));
        bln(ctx, w, 27, 117, 24, 106, 0.6, CC([110, 80, 60], P, calX(0)));
        bln(ctx, w, 28, 117, 31, 108, 0.6, CC([110, 80, 60], P, calX(0)));
        br(ctx, w, 23, 105, 2, 2, CC([220, 90, 90], P, calX(0)));
        br(ctx, w, 30, 107, 2, 2, CC([240, 220, 230], P, calX(0)));
        // Pintura sobre la repisa.
        cuadro(ctx, w, P, -24, 56, 48, 36, "paisaje", calX(0), 9);
        // Apliques de pared a los lados.
        for (i = -1; i <= 1; i += 2) {
            br(ctx, w, i * 33 - 1, 76, 3, 8, CC([60, 50, 40], P, calX(0)));
            br(ctx, w, i * 33 - 3, 70, 7, 6, CC([236, 214, 170], P, calX(0)));
        }
        // Herramientas del fuego y canasta de leña.
        br(ctx, w, 48, 172, 1, 22, CC([40, 38, 42], P, cal));
        br(ctx, w, 45, 194, 7, 2, CC([40, 38, 42], P, cal));
        br(ctx, w, 50, 176, 1, 18, CC([60, 56, 60], P, cal));
        br(ctx, w, 47, 170, 3, 2, CC([150, 120, 60], P, cal));
        br(ctx, w, -58, 198, 16, 12, CC([150, 110, 70], P, cal));
        for (i = 0; i < 3; i++) br(ctx, w, -58, 200 + i * 4, 16, 1, CC([110, 80, 50], P, cal));
        for (i = 0; i < 3; i++) { bel(ctx, w, -54 + i * 4, 196, 2.2, 2.2, CC([130, 86, 56], P, cal)); bdi(ctx, w, -54 + i * 4, 196, 1, CC([200, 160, 110], P, cal)); }
        // En diciembre: guirnalda y calcetines.
        if (navidad(w)) {
            for (x = Ch.x0 - 8; x < Ch.x1 + 8; x += 2) br(ctx, w, x, 129 + Math.round(Math.abs(Math.sin(x * 0.25)) * 3), 2, 2, CC([40, 110, 60], P, calX(0)));
            var cols = [[200, 50, 50], [40, 120, 70], [220, 200, 180]];
            for (i = 0; i < 3; i++) {
                var sx = -24 + i * 22;
                br(ctx, w, sx, 132, 6, 3, CC([240, 240, 236], P, calX(0)));
                br(ctx, w, sx, 135, 6, 9, CC(cols[i], P, calX(0)));
                br(ctx, w, sx - (i % 2 ? -2 : 3), 141, 7, 4, CC(cols[i], P, calX(0)));
            }
        }
    }

    function dibujarSillon(ctx, w, P, S, cal) {
        var d = S.d, x = d > 0 ? S.x0 : S.x1;
        var c = [86, 110, 74], cD = mul(c, 0.72), cL = mix(c, [240, 250, 220], 0.2);
        function Q(dx, dy, ww, hh, col) { pr(ctx, w, x, 0, d, dx, dy, ww, hh, col); }
        Q(0, 158, 12, 50, CC(cD, P, cal));
        Q(1, 156, 10, 4, CC(c, P, cal));
        Q(0, 160, 2, 46, CC(cL, P, cal));
        Q(8, 196, 32, 10, CC(c, P, cal));
        Q(8, 196, 32, 2, CC(cL, P, cal));
        Q(10, 186, 28, 6, CC(cD, P, cal));
        Q(36, 186, 6, 20, CC(cD, P, cal));
        Q(36, 186, 6, 1, CC(cL, P, cal));
        Q(2, 206, 2, 10, CC([70, 46, 32], P, cal));
        Q(38, 206, 2, 10, CC([70, 46, 32], P, cal));
        Q(10, 188, 8, 8, CC([230, 214, 170], P, cal));
        // Cobija sobre el respaldo.
        Q(0, 166, 12, 12, CC([200, 120, 70], P, cal));
        for (var k = 0; k < 4; k++) Q(0, 167 + k * 3, 12, 1, CC([236, 200, 150], P, cal));
    }

    function dibujarPiano(ctx, w, P, cal) {
        var Pi = w.piano, c = [56, 36, 32], cL = mix(c, [255, 230, 200], 0.2);
        br(ctx, w, Pi.x0, Pi.top, Pi.x1 - Pi.x0, 214 - Pi.top, CC(c, P, cal));
        br(ctx, w, Pi.x0, Pi.top, Pi.x1 - Pi.x0, 2, CC(cL, P, cal));
        br(ctx, w, Pi.x0 + 4, Pi.top + 6, Pi.x1 - Pi.x0 - 8, 24, CC(mul(c, 0.8), P, cal));
        br(ctx, w, Pi.x0 + 4, Pi.top + 6, Pi.x1 - Pi.x0 - 8, 1, CC(cL, P, cal));
        // Partitura y teclado.
        br(ctx, w, Pi.x0 + 20, Pi.top + 10, 18, 14, CC([240, 234, 220], P, cal));
        for (var k = 0; k < 4; k++) br(ctx, w, Pi.x0 + 22, Pi.top + 13 + k * 3, 14, 1, CC([120, 110, 110], P, cal));
        br(ctx, w, Pi.x0 - 2, 184, Pi.x1 - Pi.x0 + 4, 3, CC(c, P, cal));
        br(ctx, w, Pi.x0 + 1, 187, Pi.x1 - Pi.x0 - 2, 3, CC([244, 240, 232], P, cal));
        for (var x = Pi.x0 + 2; x < Pi.x1 - 2; x += 3) if (x % 7 !== 0) br(ctx, w, x, 187, 1, 2, CC([30, 26, 30], P, cal));
        br(ctx, w, Pi.x0 + 2, 194, 3, 20, CC(mul(c, 0.8), P, cal));
        br(ctx, w, Pi.x1 - 5, 194, 3, 20, CC(mul(c, 0.8), P, cal));
        // Vela, metrónomo y plantita encima.
        br(ctx, w, Pi.x0 + 6, Pi.top - 8, 3, 8, CC([240, 232, 210], P, cal));
        br(ctx, w, Pi.x0 + 14, Pi.top - 9, 6, 9, CC([150, 100, 60], P, cal));
        planta(ctx, w, P, Pi.x0 + 30, Pi.top, 0.6, "pothos", [226, 220, 210], cal, 0);
        // Banco.
        br(ctx, w, 190, 206, 28, 3, CC([70, 46, 36], P, cal));
        br(ctx, w, 192, 209, 2, 13, CC([60, 40, 32], P, cal));
        br(ctx, w, 214, 209, 2, 13, CC([60, 40, 32], P, cal));
    }

    function dibujarRelojPendulo(ctx, w, P, cal) {
        var x = w.reloj.x, c = [110, 70, 44];
        br(ctx, w, x - 7, 108, 14, 106, CC(c, P, cal));
        br(ctx, w, x - 8, 104, 16, 6, CC(mul(c, 0.8), P, cal));
        br(ctx, w, x - 5, 100, 10, 4, CC(mul(c, 0.8), P, cal));
        bdi(ctx, w, x, 118, 5, CC([236, 226, 200], P, cal));
        br(ctx, w, x - 4, 128, 8, 60, CC([40, 30, 28], P, cal));
        br(ctx, w, x - 4, 128, 1, 60, CC([90, 70, 60], P, cal));
        br(ctx, w, x - 8, 210, 16, 4, CC(mul(c, 0.7), P, cal));
    }

    function frenteSala(ctx, w, P) {
        var cal = nk(P) * 0.25, hb = w.halfB, H = w.H / w.u;
        planta(ctx, w, P, -226, H + 4, 1.9, "ficus", [150, 96, 70], cal, 0);
        // Canasta del tejido con bolas de estambre.
        var x0 = 208;
        br(ctx, w, x0, 252, 28, 20, CC([170, 120, 74], P, cal));
        for (var k = 0; k < 5; k++) br(ctx, w, x0, 254 + k * 3, 28, 1, CC([130, 90, 56], P, cal));
        bdi(ctx, w, x0 + 7, 250, 4, CC([90, 140, 200], P, cal));
        bdi(ctx, w, x0 + 16, 249, 4, CC([230, 190, 80], P, cal));
        bdi(ctx, w, x0 + 23, 251, 3.5, CC([200, 80, 96], P, cal));
        bln(ctx, w, x0 + 10, 244, x0 + 26, 252, 0.6, CC([200, 200, 210], P, cal));
    }

    function ambienteSala(ctx, w, P, t) {
        var N = nk(P), i;
        limpiarFuera(ctx, w);
        dibujarNieveVentanas(ctx, w, P);
        // Farol del jardín.
        if (N > 0.3) { ctx.globalAlpha = 1; brV(ctx, w, w.farol.x - 1, 101, 4, 4, "#ffe6a8"); haloV(ctx, w, w.farol.x + 1, 103, 10, "#ffd890", 0.5 * N); }
        // Guía del pothos del librero y del piano.
        guiaColgante(ctx, w, P, w.estante.x0 + 16, w.estante.top - 3, 22, N * 0.2, t, 0.4);
        guiaColgante(ctx, w, P, w.piano.x0 + 34, w.piano.top - 1, 14, N * 0.2, t, 2.4);
        // Reloj de la repisa y reloj de péndulo con la hora real.
        var hr = P.hour, am = (hr % 12) / 12 * Math.PI * 2, an = (hr % 1) * Math.PI * 2;
        var R0 = w.relojRepisa, cH = "#3a2e2e";
        bln(ctx, w, R0.x, R0.y, R0.x + Math.sin(am) * 2.4, R0.y - Math.cos(am) * 2.4, 0.8, cH);
        bln(ctx, w, R0.x, R0.y, R0.x + Math.sin(an) * 3.6, R0.y - Math.cos(an) * 3.6, 0.8, cH);
        var xr = w.reloj.x;
        bln(ctx, w, xr, 118, xr + Math.sin(am) * 2.8, 118 - Math.cos(am) * 2.8, 0.8, cH);
        bln(ctx, w, xr, 118, xr + Math.sin(an) * 4, 118 - Math.cos(an) * 4, 0.8, cH);
        // Luces: velas, apliques, lámpara de pie.
        var parp = OPT.noFlash ? 0 : 1;
        for (i = 0; i < w.velas.length; i++) {
            var v = w.velas[i], fl = parp * (Math.sin(t * 7 + i * 2) > 0.3 ? 1 : 0);
            br(ctx, w, v[0] + 1, v[1] - 3 - fl, 1, 3 + fl, "#ffd060");
            br(ctx, w, v[0] + 1, v[1] - 1, 1, 1, "#fff6c0");
            if (N > 0.2) halo(ctx, w, v[0] + 1, v[1] - 2, 5, "#ffc060", 0.5 * N);
        }
        if (w.apliques.on) for (i = -1; i <= 1; i += 2) {
            br(ctx, w, i * 33 - 2, 71, 5, 4, N > 0.2 ? "#fff0c8" : "#f6ecd8");
            if (N > 0.2) halo(ctx, w, i * 33, 72, 14, "#ffd890", 0.5 * N);
        }
        if (w.lampara.on && N > 0.15) {
            var lp = w.lampara;
            for (var r0 = 2; r0 < 13; r0++) br(ctx, w, lp.x - 5 - r0 * 0.3, 106 + r0, 10 + r0 * 0.6, 1, "#ffd8a0");
            halo(ctx, w, lp.x, 112, 22, "#ffc880", 0.55 * N);
            haloE(ctx, w, lp.x + 6, 214, 30, 6, "#ffd090", 0.5 * N);
        }
        // Resplandor del fuego en piso, muros y techo (en escalones, titila salvo con noFlash).
        var Ch = w.chimenea, k = Ch.fuego * (Ch.aviva > 0 ? 1.4 : 1);
        var tit = OPT.noFlash ? 1 : 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3);
        var aF = (0.25 + 0.55 * N) * k * tit;
        haloE(ctx, w, 0, 200, 76 * tit, 18, "#ff9a48", aF * 0.8);
        halo(ctx, w, 0, 168, 40 * tit, "#ffb060", aF * 0.6);
    }

    // Halo recortado a las ventanas.
    function haloV(ctx, w, cx, cy, r, col, a) {
        var pasos = [1, 0.6];
        for (var i = 0; i < pasos.length; i++) {
            ctx.globalAlpha = a * 0.35;
            elV(ctx, w, cx, cy, r * pasos[i], r * pasos[i], col);
        }
        ctx.globalAlpha = 1;
    }

    function pasoSala(w, dt, hour, P) {
        var R = Math.random, i;
        w.hour = hour;
        w.tt = (w.tt || 0) + dt;
        pasoFlot(w, dt);
        pasoGotas(w, dt);
        if (w.golpe) { w.golpe.e += dt; if (w.golpe.e > 0.7) w.golpe = null; }
        var Ch = w.chimenea;
        if (Ch.aviva > 0) Ch.aviva -= dt;
        if (R() < (Ch.aviva > 0 ? 9 : 2.5) * dt) chispa(w, Ch.aviva > 0);
        for (i = Ch.chispas.length - 1; i >= 0; i--) {
            var c = Ch.chispas[i];
            c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 6 * dt; c.vida -= dt;
            if (c.vida <= 0 || c.y < Ch.boca[2] + 1 || c.x < Ch.boca[0] + 1 || c.x > Ch.boca[1] - 1) Ch.chispas.splice(i, 1);
        }
        if (w.piano.notas > 0) w.piano.notas -= dt;
        for (i = 0; i < w.gente.length; i++) pasoPersona(w, w.gente[i], dt);
        var A = w.A, B = w.B;
        // Platican: si uno está en "charla", el otro voltea y a veces se ríe.
        if (B.acc && B.acc.brazo === "teclear" && R() < 2.5 * dt) flotar(w, "nota", 196 + R() * 16, 168, pick(R, ["#ffe08a", "#ffb0c8", "#a8e0ff"]));
        if (A.asiento === A.sillon && B.asiento === B.sillon && (A.brazo === "charla" || B.brazo === "charla") && R() < 0.15 * dt) flotar(w, "corazon", 0, 176);
        // Estambre: si A teje, el hilo va de sus manos a la bola.
        pasoPerro(w, w.perro, dt, R);
        pasoGato(w, w.gatito, dt, R);
        pasoGato(w, w.gato, dt, R);
        pasoPelota(w.estambre, dt);
        // Exterior: venados, búho, luciérnagas, pájaros del comedero.
        var noche = P_night(w) > 0.5;
        w.timers2.venado -= dt;
        if (!w.venados && w.timers2.venado <= 0) {
            var d = R() < 0.5 ? 1 : -1;
            w.venados = { x: -d * 170, d: d, alto: 0, tm: 0, paso: 0, pausa: 0 };
            w.timers2.venado = 50 + R() * 70;
        }
        if (w.venados) {
            var V = w.venados;
            if (V.pausa > 0) V.pausa -= dt;
            else { V.x += V.d * 9 * dt; V.paso += 9 * dt; if (R() < 0.08 * dt) V.pausa = 2 + R() * 3; }
            if (V.x * V.d > 175) w.venados = null;
        }
        var Bh = w.buho;
        Bh.tm -= dt;
        if (Bh.tm <= 0) { Bh.gira = R() < 0.5 ? (R() < 0.5 ? -1 : 1) : 0; Bh.tm = 1.5 + R() * 4; }
        var m = w.month, calido = m >= 4 && m <= 8;
        for (i = 0; i < w.luciernagas.length; i++) {
            var L = w.luciernagas[i];
            L.x += Math.sin(L.ph + w.tt * 0.7 + i) * L.v * dt;
            L.y += Math.cos(L.ph * 1.3 + w.tt * 0.9) * 1.5 * dt;
            if (L.y < 112) L.y = 112; if (L.y > 138) L.y = 138;
        }
        w.luciOn = calido && noche && w.rain < 0.2;
        var Cd = w.comedero;
        pasoPajaros(w, w.aves, dt, R, { x0: Cd.x - 4, x1: Cd.x + 6, y: Cd.y - 2, max: 3, ritmo: hour > 6.5 && hour < 18.5 && w.rain < 0.5 ? 0.15 : 0, cols: [[200, 60, 50], [110, 120, 160], [150, 120, 90]] });
        recortarExterior(w);
    }

    function vidaSala(ctx, w, P, t) {
        var N = nk(P), cal = N * 0.32, i;
        // --- Exterior.
        if (w.venados) {
            var V = w.venados;
            dibujarVenado(ctx, w, P, t, V.x, 130, V.d, 1, V.pausa > 0, V.paso);
            dibujarVenado(ctx, w, P, t, V.x - V.d * 18, 131, V.d, 0.62, V.pausa > 0, V.paso + 1.3);
        }
        if (N > 0.45 && w.buho.pino) {
            var pn = w.buho.pino, bxh = pn.x + 2, byh = pn.base - pn.h * 0.55;
            var cB = CL([150, 120, 90], P), cBD = CL([100, 80, 60], P);
            brV(ctx, w, bxh - 2, byh - 6, 5, 6, cB);
            brV(ctx, w, bxh - 2, byh - 9, 5, 4, cB);
            brV(ctx, w, bxh - 2, byh - 10, 1, 1, cBD); brV(ctx, w, bxh + 2, byh - 10, 1, 1, cBD);
            var parp = hash2(7, Math.floor(t * 2)) < 0.1;
            var g = w.buho.gira || 0;
            if (!parp) { brV(ctx, w, bxh - 1 + g, byh - 8, 1, 1, "#ffd040"); brV(ctx, w, bxh + 1 + g, byh - 8, 1, 1, "#ffd040"); }
            brV(ctx, w, bxh - 1, byh - 4, 3, 1, cBD);
        }
        if (w.luciOn) for (i = 0; i < w.luciernagas.length; i++) {
            var L = w.luciernagas[i];
            if (Math.sin(t * 1.7 + L.ph * 3) < 0.2) continue;
            brV(ctx, w, L.x, L.y, 1, 1, "#e8ff80");
            ctx.globalAlpha = 0.3; brV(ctx, w, L.x - 1, L.y - 1, 3, 3, "#d8ff60"); ctx.globalAlpha = 1;
        }
        for (i = 0; i < w.aves.length; i++) dibujarPajaro(ctx, w, w.aves[i], P, t);
        dibujarGotas(ctx, w, P);
        if (w.golpe) {
            var gg = w.golpe, rr = Math.round(gg.e * 14 * w.u);
            ctx.globalAlpha = 0.7 * (1 - gg.e / 0.7);
            rectV(ctx, w, gg.x - rr, gg.y, 2, 1, "#e8f4ff"); rectV(ctx, w, gg.x + rr, gg.y, 2, 1, "#e8f4ff");
            ctx.globalAlpha = 1;
        }

        // --- Fuego, chispas, vapor, péndulo.
        dibujarFuego(ctx, w, P, t);
        var Ch = w.chimenea;
        for (i = 0; i < Ch.chispas.length; i++) {
            var c = Ch.chispas[i];
            if (!OPT.noFlash && c.vida < 0.3 && Math.floor(t * 12 + i) % 2) continue;
            br(ctx, w, c.x, c.y, 1, 1, c.vida > 0.6 ? "#fff0a0" : "#ff9a40");
        }
        vapor(ctx, w, w.tetera.x, w.tetera.y - 1, P, t, false, 1);
        vapor(ctx, w, w.tazaMesa.x + 1, w.tazaMesa.y - 1, P, t, false, 4);
        var xr = w.reloj.x, ang = Math.sin(t * Math.PI) * 0.07;
        var cPe = CC([214, 176, 90], P, cal);
        bln(ctx, w, xr, 130, xr + Math.sin(ang) * 40, 130 + Math.cos(ang) * 40, 0.8, cPe);
        bdi(ctx, w, xr + Math.sin(ang) * 44, 130 + Math.cos(ang) * 44, 3, cPe);

        // --- Seres vivos por profundidad.
        var lista = [], A = w.A, B = w.B;
        [A, B].forEach(function (p) {
            if (p.asiento && p.asiento.espalda) lista.push({ y: p.y, f: function () { dibujarEspalda(ctx, w, p, P, t, cal + 0.1); br(ctx, w, 190, 206, 28, 3, CC([70, 46, 36], P, cal)); } });
            else lista.push({ y: p.asiento ? p.y - 1 : p.y, f: function () { dibujarPersona(ctx, w, p, P, t, cal + 0.15); } });
        });
        lista.push({ y: w.perro.y, f: function () { dibujarPerro(ctx, w, w.perro, P, t, cal + 0.15); } });
        lista.push({ y: w.gatito.y, f: function () { dibujarGato(ctx, w, w.gatito, P, t, cal + 0.1); } });
        lista.push({ y: w.gato.h > 1 ? 150 : w.gato.y, f: function () { dibujarGato(ctx, w, w.gato, P, t, cal + 0.1); } });
        var e = w.estambre;
        if (A.brazo === "tejer" && A.asiento === A.sillon) {
            var o = poseHumano(A, t);
            e.hilo = [A.x + A.d * o.manos[0][0] * A.esc, A.y + o.manos[0][1] * A.esc];
        } else e.hilo = null;
        lista.push({ y: e.y - 0.5, f: function () { dibujarPelota(ctx, w, e, P, cal); } });
        dibujarOrdenado(lista);
        dibujarFlot(ctx, w, P);
        if (A.asiento === A.sillon && B.asiento === B.sillon) {
            if (A.brazo === "charla") burbuja(ctx, w, A.x + 6, A.y - 58, t, "puntos");
            else if (B.brazo === "charla") burbuja(ctx, w, B.x - 6, B.y - 58, t, Math.floor(t / 2) % 2 ? "puntos" : "nota");
        }
    }

    function dibujarFuego(ctx, w, P, t) {
        var Ch = w.chimenea, b = Ch.boca, k = Ch.fuego * (Ch.aviva > 0 ? 1.35 : 1);
        // Leños.
        br(ctx, w, b[0] + 4, b[3] - 9, b[1] - b[0] - 8, 4, CC([96, 62, 40], P, 0.3));
        br(ctx, w, b[0] + 7, b[3] - 12, b[1] - b[0] - 16, 4, CC([110, 70, 44], P, 0.3));
        br(ctx, w, b[0] + 4, b[3] - 9, 2, 4, CC([200, 160, 110], P, 0.3));
        // Lenguas de fuego por columna.
        var cols = ["#b02818", "#f05a20", "#ffa030", "#ffe070", "#fff6d0"];
        var velo = OPT.noFlash ? 0.5 : 1;
        for (var x = b[0] + 3; x < b[1] - 3; x++) {
            var cx = (x - (b[0] + b[1]) / 2) / ((b[1] - b[0]) / 2);
            var h = (1 - cx * cx) * 22 * k + (Math.sin(x * 1.7 + t * 9 * velo) + Math.sin(x * 0.8 - t * 6 * velo)) * 3 * k;
            h = Math.max(2, Math.min(b[3] - b[2] - 6, h));
            var y0 = b[3] - 10;
            for (var c = 0; c < cols.length; c++) {
                var hc = h * (1 - c * 0.2);
                if (hc < 1) break;
                br(ctx, w, x, y0 - hc, 1, hc, cols[c]);
            }
        }
        // Brasas.
        for (var i = 0; i < 8; i++) br(ctx, w, b[0] + 4 + i * 4, b[3] - 5, 2, 1, Math.sin(t * 3 + i) > 0 ? "#ff7020" : "#c03818");
    }

    function dibujarVenado(ctx, w, P, t, x, y, d, s, quieto, paso) {
        var c = CL([170, 120, 80], P), cD = CL([120, 84, 56], P), cL = CL([236, 220, 200], P);
        function Q(dx, dy, ww, hh, col) { brV(ctx, w, d > 0 ? x + dx * s : x - (dx + ww) * s, y + dy * s, Math.max(0.6, ww * s), Math.max(0.6, hh * s), col); }
        var a = quieto ? 0 : Math.sin(paso * 0.9) * 1.6;
        Q(-6 + a, -7, 1.5, 7, cD); Q(4 - a, -7, 1.5, 7, cD);
        Q(-7, -13, 14, 6, c);
        Q(-7, -9, 14, 1, cL);
        Q(-6 - a, -7, 1.5, 7, c); Q(5 + a, -7, 1.5, 7, c);
        Q(-8, -13, 2, 2, cL);
        var cab = quieto && Math.sin(t * 0.8) > 0.3 ? 4 : 0;   // baja la cabeza a comer
        Q(5, -18 + cab, 3, 6, c);
        Q(6, -21 + cab, 5, 4, c);
        Q(10, -20 + cab, 2, 2, cD);
        Q(6, -23 + cab, 1, 2, cD); Q(8, -23 + cab, 1, 2, cD);
        if (s > 0.8) { Q(6, -27 + cab, 1, 4, cD); Q(5, -27 + cab, 3, 1, cD); Q(9, -26 + cab, 1, 3, cD); }
        if (s < 0.8) { Q(-4, -12, 1, 1, cL); Q(0, -11, 1, 1, cL); Q(-2, -12, 1, 1, cL); }
    }

    function toqueSala(w, px, py) {
        var x = ax(w, px), y = ay(w, py), R = Math.random, i;
        var gente = [w.A, w.B];
        for (i = 0; i < gente.length; i++) {
            var p = gente[i];
            var hit = p.asiento && p.asiento.espalda ? (Math.abs(x - p.x) < 10 && y > p.y - 52 && y < p.y - 10) : tocaPersona(w, p, x, y);
            if (hit) {
                p.saludo = 2.4;
                flotar(w, "corazon", p.x - 3, p.y - (p.asiento ? 58 : 76));
                if (p.asiento && p.asiento.espalda) w.piano.notas = 2;
                return "persona";
            }
        }
        var g = w.perro;
        if (Math.abs(x - g.x) < 28 && y > g.y - 32 && y < g.y + 4) {
            g.feliz = 4;
            if (g.st === "dormir") { g.st = "echado"; g.tm = 5; } else { g.st = "sentado"; g.tm = 4; }
            flotar(w, "corazon", g.x, g.y - 34);
            return "perro";
        }
        var gt = w.gatito, e = w.estambre;
        if (Math.abs(x - gt.x) < 8 && y > gt.y - 14 && y < gt.y + 3) {
            gt.salta = { x0: gt.x, x1: gt.x + (R() < 0.5 ? -8 : 8), h0: 0, h1: 0, f: 0, dur: 0.45 };
            e.vx = (R() < 0.5 ? -1 : 1) * 40; e.vy = 30;
            flotar(w, "corazon", gt.x - 3, gt.y - 16);
            return "gatito";
        }
        if (Math.abs(x - e.x) < 5 && Math.abs(y - e.y) < 6) { e.vx = (x < e.x ? 1 : -1) * 50; e.vy = 34; gt.meta = { x: e.x, y: e.y, h: 0, st: "acechar", tm: 0.8 }; gt.corre = true; return "estambre"; }
        var ga = w.gato;
        if (Math.abs(x - ga.x) < 12 && y > ga.y - ga.h - 22 && y < ga.y - ga.h + 3) {
            ga.feliz = 3; ga.st = ga.st === "dormir" ? "estirar" : "acicalar"; ga.tm = 2.4;
            flotar(w, "corazon", ga.x - 3, ga.y - ga.h - 24);
            return "gato";
        }
        var Ch = w.chimenea;
        if (x > Ch.boca[0] - 4 && x < Ch.boca[1] + 4 && y > Ch.boca[2] - 6 && y < 196) {
            Ch.aviva = 5;
            for (i = 0; i < 14; i++) chispa(w, true);
            return "fuego";
        }
        if (x > w.piano.x0 && x < w.piano.x1 && y > w.piano.top && y < 214) {
            for (i = 0; i < 5; i++) flotar(w, "nota", w.piano.x0 + 10 + R() * 36, 176 - i * 3, pick(R, ["#ffe08a", "#ffb0c8", "#a8e0ff"]));
            w.piano.notas = 2;
            return "piano";
        }
        if (Math.abs(x - w.lampara.x) < 9 && y > 104 && y < 214) { w.lampara.on = !w.lampara.on; return "lampara"; }
        if (Math.abs(Math.abs(x) - 33) < 5 && y > 66 && y < 86) { w.apliques.on = !w.apliques.on; return "apliques"; }
        if (Math.abs(x - w.reloj.x) < 9 && y > 100 && y < 214) { for (i = 0; i < 2; i++) flotar(w, "nota", w.reloj.x - 3, 110 - i * 5, "#f0e0c0"); return "reloj"; }
        if (enCristal(w, px, py, 1)) {
            for (i = 0; i < w.aves.length; i++) w.aves[i].asusta = true;
            w.golpe = { x: Math.round(px), y: Math.round(py), e: 0 };
            if (!w.venados && R() < 0.5) { var d = x < 0 ? 1 : -1; w.venados = { x: -d * 170, d: d, tm: 0, paso: 0, pausa: 0 }; }
            if (P_night(w) > 0.45 && py < w.sky[clamp(Math.round(px), 0, w.W - 1)]) {
                w.meteors.push({ x: px, y: py, vx: (px < w.W / 2 ? 1 : -1) * 70, vy: 26, life: 0.8 });
                return "estrella";
            }
            return "ventana";
        }
        return null;
    }

    SCENES.sala_chimenea = {
        create: crearSala, draw: dibujarSala, front: frenteSala, ambient: ambienteSala,
        step: pasoSala, life: vidaSala, tint: matizSala, poke: toqueSala
    };
})();
