"""Lo-Fi Nocturno: azotea en la ciudad, estación de tren rural y faro entre la bruma."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, arbol_redondo, encendido, mix, paleta_tramada,
                      perfil, ruido, sombrear_perfil, suave)

VENTANA_LUZ = [(255, 214, 140), (255, 190, 120), (255, 236, 190), (180, 220, 255), (255, 160, 190)]


def _ventanas(c: Capa, x, y, w, h, px_, py, tam=(2, 2), vidrio=(70, 80, 120), prob=0.55, luces=None):
    r = c.r
    luces = luces or VENTANA_LUZ
    for yy in range(y, y + h - tam[1] + 1, py):
        for xx in range(x, x + w - tam[0] + 1, px_):
            prendida = r.random() < prob
            tono = r.choice(luces)
            c.rect(xx, yy, tam[0], tam[1], L(vidrio, tono if prendida else (30, 32, 60)))


# =========================================================================================
# Azotea: noche tranquila sobre los techos de la ciudad
# =========================================================================================

def azotea_far(c: Capa):
    r = c.r
    x = 0
    while x < AW:
        w = r.randint(16, 40)
        h = r.randint(50, 150) if not (420 < x < 520) else r.randint(30, 70)
        col = r.choice([(150, 150, 196), (166, 156, 204), (136, 146, 190), (176, 170, 210)])
        top = 262 - h
        c.rect(x, top, w, h + 20, col)
        c.rect(x + w - 3, top, 3, h + 20, mix(col, (80, 80, 130), 0.3))
        if r.random() < 0.3:  # corona escalonada
            c.rect(x + 3, top - 6, w - 6, 6, col)
            c.rect(x + w // 2 - 1, top - 16, 2, 10, col)
            c.foco(x + w // 2 - 1, top - 17, (255, 90, 110), r=4, fuerza=0.6)
        _ventanas(c, x + 2, top + 4, w - 6, h - 4, 3, 4, tam=(1, 2), vidrio=mix(col, (90, 100, 150), 0.5), prob=0.4)
        x += w + r.randint(-2, 3)
    # Torre de radio con su luz roja.
    tx = 470
    for y in range(40, 262):
        ancho = 2 + (y - 40) * 0.07
        if y % 6 == 0:
            c.rect(tx - ancho, y, ancho * 2 + 1, 1, (120, 116, 160))
        c.pix(tx - ancho, y, (120, 116, 160))
        c.pix(tx + ancho, y, (120, 116, 160))
        if y % 6 < 3:
            c.pix(tx - ancho + (y % 6) * ancho / 3 * 2, y, (120, 116, 160))
    for ly in (38, 100, 160):
        c.foco(tx, ly, (255, 70, 90), r=7, fuerza=0.7, tam=2)
    c.glow(320, 250, 340, (255, 170, 140), 0.18, ry=40)


def azotea_mid(c: Capa):
    r = c.r
    edificios = [(0, 90, 140, (178, 106, 98)), (90, 70, 190, (120, 120, 160)), (160, 110, 168, (196, 150, 120)),
                 (270, 80, 200, (110, 140, 150)), (350, 120, 150, (164, 98, 120)), (470, 90, 182, (210, 176, 140)),
                 (560, 80, 160, (120, 110, 160))]
    for x, w, top, col in edificios:
        sombra = mix(col, (40, 30, 60), 0.3)
        c.rect(x, top, w, 300 - top, col)
        c.rect(x, top, w, 3, mix(col, (255, 255, 255), 0.2))
        c.rect(x + w - 4, top + 3, 4, 300 - top, sombra)
        # Ladrillo insinuado.
        for y in range(top + 6, 300, 4):
            for xx in range(x + ((y // 4) % 2) * 4, x + w - 4, 8):
                if r.random() < 0.25:
                    c.rect(xx, y, 3, 1, sombra)
        # Ventanas grandes con cortinas.
        for wy in range(top + 12, 286, 22):
            for wx in range(x + 8, x + w - 16, 20):
                prendida = r.random() < 0.6
                tono = r.choice(VENTANA_LUZ)
                cortina = r.random() < 0.5
                c.rect(wx - 1, wy - 1, 12, 16, mix(col, (255, 255, 255), 0.25))
                c.rect(wx, wy, 10, 14, L((70, 80, 120), tono if prendida else (34, 36, 66)))
                if cortina:
                    c.rect(wx, wy, 3, 14, L((220, 200, 210), mix(tono, (200, 80, 90), 0.3) if prendida else (50, 40, 70)))
                c.rect(wx + 4, wy, 1, 14, L((110, 110, 140), (60, 50, 60)))
                c.rect(wx, wy + 6, 10, 1, L((110, 110, 140), (60, 50, 60)))
                c.rect(wx - 2, wy + 14, 14, 2, mix(col, (255, 255, 255), 0.3))
                if prendida:
                    c.glow(wx + 5, wy + 7, 12, tono, 0.22)
                if r.random() < 0.3:  # aire acondicionado
                    c.rect(wx + 11, wy + 8, 6, 5, (196, 196, 206))
                    c.rect(wx + 12, wy + 9, 4, 1, (130, 130, 140))
        # Tinaco o tanque de madera.
        if r.random() < 0.7:
            tx = x + r.randint(6, max(7, w - 24))
            c.rect(tx + 2, top - 6, 1, 6, (70, 60, 70))
            c.rect(tx + 14, top - 6, 1, 6, (70, 60, 70))
            c.rect(tx, top - 24, 17, 18, (150, 104, 76))
            for i in range(3):
                c.rect(tx, top - 20 + i * 6, 17, 1, (90, 66, 56))
            c.poly([(tx - 1, top - 24), (tx + 8, top - 32), (tx + 18, top - 24)], (110, 80, 64))
    # Tendedero con ropa entre dos edificios.
    for i in range(16):
        t = i / 15
        x = 166 + t * 100
        y = 196 + 10 * 4 * t * (1 - t)
        c.pix(x, y, (60, 50, 70))
        if i % 2 == 0 and 0 < i < 15:
            col = r.choice([(240, 120, 140), (120, 200, 220), (250, 230, 160), (240, 240, 250)])
            c.rect(x - 2, y + 1, 5, r.randint(6, 10), col)
    # Letrero de neón: una taza de café.
    nx, ny = 380, 166
    c.rect(nx - 4, ny - 4, 44, 30, (40, 30, 50))
    neon = L((200, 110, 160), (255, 110, 200))
    c.rect(nx + 6, ny + 4, 18, 1, neon)
    c.rect(nx + 6, ny + 4, 1, 14, neon)
    c.rect(nx + 23, ny + 4, 1, 14, neon)
    c.rect(nx + 7, ny + 17, 16, 1, neon)
    c.rect(nx + 24, ny + 8, 5, 1, neon)
    c.rect(nx + 28, ny + 8, 1, 6, neon)
    c.rect(nx + 24, ny + 13, 5, 1, neon)
    vapor = L((140, 200, 210), (110, 240, 255))
    for k in range(3):
        for j in range(6):
            c.pix(nx + 10 + k * 5 + (1 if j % 3 == 1 else 0), ny - 2 - j, vapor)
    c.glow(nx + 18, ny + 10, 34, (255, 110, 200), 0.38)


def azotea_near(c: Capa):
    r = c.r
    # Piso y pretil de la azotea.
    c.rect(0, 316, AW, AH - 316, (130, 112, 120))
    for y in range(318, AH, 6):
        c.rect(0, y, AW, 1, (110, 94, 104))
        for x in range((y // 6 % 2) * 10, AW, 20):
            c.rect(x, y, 1, 6, (110, 94, 104))
    c.rect(0, 296, AW, 20, (176, 150, 150))
    c.rect(0, 296, AW, 2, (210, 186, 180))
    c.rect(0, 314, AW, 2, (120, 100, 110))
    # Gato sentado en el pretil mirando la ciudad.
    gx, gy = 404, 296
    c.ell(gx - 6, gy - 12, gx + 6, gy, (40, 36, 50))
    c.ell(gx - 4, gy - 20, gx + 4, gy - 11, (40, 36, 50))
    c.poly([(gx - 4, gy - 18), (gx - 3, gy - 23), (gx - 1, gy - 19)], (40, 36, 50))
    c.poly([(gx + 4, gy - 18), (gx + 3, gy - 23), (gx + 1, gy - 19)], (40, 36, 50))
    for i in range(10):
        c.pix(gx + 6 + i, gy - 1 + int(math.sin(i * 0.5) * 2), (40, 36, 50))
    # Macetas con plantas.
    for mx, alto, tipo in ((24, 40, "monstera"), (70, 26, "cactus"), (560, 34, "monstera"), (612, 50, "palma")):
        c.rect(mx - 9, 296, 18, 16, (196, 108, 76))
        c.rect(mx - 10, 296, 20, 3, (220, 132, 96))
        if tipo == "cactus":
            c.rect(mx - 3, 296 - alto, 7, alto, (90, 150, 100))
            c.rect(mx - 9, 286 - alto // 2, 5, 3, (90, 150, 100))
            c.rect(mx - 9, 278 - alto // 2, 3, 10, (90, 150, 100))
            c.pix(mx, 294 - alto, (250, 120, 160))
        else:
            for i in range(9):
                a = math.pi * (0.1 + 0.8 * i / 8)
                ex = mx - math.cos(a) * alto * 0.7
                ey = 296 - math.sin(a) * alto
                c.line([(mx, 296), (ex, ey)], (60, 110, 70))
                hoja = 7 if tipo == "monstera" else 4
                c.ell(ex - hoja, ey - hoja // 2, ex + hoja, ey + hoja // 2, r.choice([(70, 140, 90), (90, 160, 96)]))
    # Silla, mesita, tocadiscos y taza.
    c.rect(150, 300, 30, 4, (210, 180, 120))
    c.rect(152, 270, 4, 34, (180, 150, 100))
    c.rect(152, 270, 24, 4, (210, 180, 120))
    for lx in (152, 176):
        c.rect(lx, 304, 2, 22, (150, 120, 80))
    c.rect(200, 300, 40, 4, (120, 90, 80))
    c.rect(204, 304, 3, 22, (100, 76, 70))
    c.rect(233, 304, 3, 22, (100, 76, 70))
    c.rect(204, 290, 26, 10, (220, 120, 100))
    c.ell(208, 290, 222, 296, (40, 36, 40))
    c.pix(215, 293, (240, 200, 80))
    c.rect(232, 293, 5, 7, (240, 240, 230))
    c.foco(212, 286, (255, 200, 130), r=10, fuerza=0.3)
    # Antena de televisión.
    c.rect(100, 200, 2, 96, (90, 90, 110))
    for i, w in enumerate((24, 18, 14, 10)):
        c.rect(101 - w // 2, 204 + i * 8, w, 1, (90, 90, 110))
    # Foquitos colgantes.
    postes = [(0, 60), (130, 90), (300, 70), (470, 96), (640, 64)]
    for (x0, y0), (x1, y1) in zip(postes, postes[1:]):
        n = 10
        for i in range(n * 4 + 1):
            t = i / (n * 4)
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t + 22 * 4 * t * (1 - t)
            c.pix(x, y, (60, 50, 60))
        for i in range(1, n):
            t = i / n
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t + 22 * 4 * t * (1 - t)
            tono = r.choice([(255, 220, 150), (255, 190, 120), (255, 240, 200)])
            c.rect(x, y + 1, 2, 3, L((230, 226, 210), tono))
            c.glow(x + 1, y + 3, 7, tono, 0.55)
    for x0, y0 in postes[1:-1]:
        c.rect(x0, y0, 2, 296 - y0, (90, 76, 80))


# =========================================================================================
# Estación: tren local en un andén de pueblo, entre montañas
# =========================================================================================

def estacion_far(c: Capa):
    r = c.r
    capas_m = [(170, 26, (150, 176, 196), (130, 156, 184)), (196, 22, (112, 150, 160), (96, 132, 150)),
               (220, 14, (88, 128, 120), (72, 110, 108))]
    for base, amp, luz, sombra in capas_m:
        perf = suave(perfil(r, base, amp, 0.58), 2)
        sombrear_perfil(c, perf, luz, sombra, borde=mix(luz, (255, 255, 255), 0.2))
    # Arrozales en terrazas al pie de las montañas.
    for y in range(236, AH):
        for x in range(AW):
            terr = (y + int(math.sin(x * 0.02) * 4)) % 7
            col = (124, 176, 110) if terr else (90, 140, 96)
            if ruido(x, y, 20, 4) > 0.65 and terr:
                col = (160, 200, 140)
            c.pix(x, y, col)
    # Casitas del pueblo con luces.
    for _ in range(22):
        x = r.randint(0, AW)
        y = r.randint(226, 256)
        w = r.randint(8, 14)
        c.rect(x, y - 5, w, 5, (226, 220, 206))
        c.poly([(x - 2, y - 5), (x + w // 2, y - 9), (x + w + 2, y - 5)], r.choice([(90, 100, 130), (150, 80, 70), (80, 110, 110)]))
        c.rect(x + 2, y - 3, 2, 2, L((90, 90, 110), (255, 210, 140)))
        c.glow(x + 3, y - 2, 6, (255, 200, 120), 0.3)


def estacion_mid(c: Capa):
    r = c.r
    # Andén.
    c.rect(0, 270, AW, 18, (176, 168, 160))
    c.rect(0, 270, AW, 2, (220, 210, 196))
    c.rect(0, 272, AW, 2, (236, 200, 80))
    c.rect(0, 286, AW, 2, (120, 112, 110))
    # Edificio de la estación.
    sx = 40
    c.rect(sx, 214, 170, 56, (236, 226, 206))
    c.rect(sx + 164, 214, 6, 56, (200, 188, 170))
    c.poly([(sx - 12, 216), (sx + 20, 192), (sx + 150, 192), (sx + 182, 216)], (88, 104, 140))
    for i in range(0, 194, 4):
        c.line([(sx - 12 + i, 216), (sx + 20 + i * 0.67, 192)], (70, 84, 120))
    c.rect(sx - 14, 216, 198, 3, (60, 70, 100))
    # Reloj redondo.
    c.ell(sx + 76, 196, sx + 94, 214, (250, 250, 244))
    c.ell(sx + 76, 196, sx + 94, 214, None)
    c.line([(sx + 85, 205), (sx + 85, 199)], (40, 40, 50))
    c.line([(sx + 85, 205), (sx + 90, 207)], (40, 40, 50))
    c.glow(sx + 85, 205, 12, (255, 250, 220), 0.4)
    # Ventanilla, puerta y ventanas.
    for vx in (sx + 12, sx + 40, sx + 118, sx + 142):
        c.rect(vx, 228, 16, 16, L((90, 110, 140), (255, 214, 150)))
        c.rect(vx + 7, 228, 2, 16, (180, 170, 160))
        c.glow(vx + 8, 236, 16, (255, 200, 130), 0.3)
    c.rect(sx + 72, 226, 26, 44, L((110, 80, 60), (255, 200, 130)))
    c.rect(sx + 84, 226, 2, 44, (90, 66, 50))
    c.glow(sx + 85, 250, 26, (255, 200, 130), 0.3)
    # Máquinas expendedoras.
    for i, col in enumerate(((210, 60, 70), (60, 120, 200))):
        mx = 228 + i * 18
        c.rect(mx, 236, 16, 34, col)
        c.rect(mx + 2, 239, 12, 18, L((230, 236, 240), (230, 250, 255)))
        for j in range(3):
            for k in range(3):
                c.rect(mx + 3 + k * 4, 241 + j * 5, 2, 3, r.choice([(240, 90, 80), (80, 180, 240), (250, 210, 80), (110, 200, 120)]))
        c.rect(mx + 3, 260, 10, 4, (40, 40, 50))
        c.glow(mx + 8, 250, 22, (210, 240, 255), 0.45)
    # Banca.
    c.rect(300, 258, 34, 3, (150, 100, 70))
    c.rect(300, 252, 34, 2, (150, 100, 70))
    c.rect(302, 261, 2, 9, (60, 60, 70))
    c.rect(330, 261, 2, 9, (60, 60, 70))
    # Postes de luz del andén.
    for lx in (20, 280, 360, 620):
        c.rect(lx, 214, 2, 56, (70, 74, 90))
        c.rect(lx - 4, 212, 10, 3, (70, 74, 90))
        c.rect(lx - 3, 215, 8, 2, L((230, 230, 220), (255, 240, 200)))
        c.glow(lx + 1, 220, 30, (255, 236, 190), 0.4)
    # Tren local detenido.
    tx = 380
    for k in range(2):
        x0 = tx + k * 132
        c.rect(x0, 216, 128, 46, (236, 230, 214))
        c.rect(x0, 250, 128, 8, (70, 150, 120))
        c.rect(x0, 246, 128, 2, (240, 180, 60))
        c.rect(x0, 214, 128, 3, (170, 170, 176))
        for wx in range(x0 + 8, x0 + 120, 16):
            prendida = r.random() < 0.85
            c.rect(wx, 224, 12, 14, L((90, 120, 150), (255, 226, 160) if prendida else (40, 46, 70)))
            c.rect(wx, 224, 12, 1, (60, 70, 90))
        c.rect(x0 + 56, 222, 14, 32, L((150, 160, 170), (255, 220, 150)))
        c.rect(x0 + 62, 222, 2, 32, (90, 90, 100))
        c.glow(x0 + 64, 232, 70, (255, 214, 150), 0.25, ry=18)
        for wx in (x0 + 16, x0 + 30, x0 + 98, x0 + 112):
            c.ell(wx - 5, 258, wx + 5, 268, (50, 50, 60))
    c.poly([(tx + 40, 214), (tx + 60, 200), (tx + 80, 214)], None)
    c.line([(tx + 50, 214), (tx + 60, 204), (tx + 70, 214)], (60, 60, 70))
    c.line([(tx + 52, 204), (tx + 68, 204)], (60, 60, 70))
    # Postes y cables de luz.
    for px_ in (150, 370, 600):
        c.rect(px_, 150, 3, 120, (110, 90, 80))
        c.rect(px_ - 10, 156, 23, 2, (110, 90, 80))
    for k, dy in enumerate((156, 164)):
        for x in range(AW):
            y = dy + 6 * math.sin(((x - 150) % 225) / 225 * math.pi)
            if k == 0 or x % 1 == 0:
                c.pix(x, y, (60, 56, 70))


def estacion_near(c: Capa):
    r = c.r
    # Vías del frente.
    c.rect(0, 300, AW, AH - 300, (126, 112, 104))
    for y in range(300, AH):
        for x in range(AW):
            if ruido(x, y, 3, 5, 1) > 0.6:
                c.pix(x, y, (150, 136, 124))
    for x in range(-4, AW, 14):
        c.rect(x, 314, 9, 22, (110, 80, 60))
        c.rect(x, 314, 9, 2, (140, 106, 80))
    for ry in (316, 332):
        c.rect(0, ry, AW, 3, (170, 170, 180))
        c.rect(0, ry, AW, 1, (220, 220, 230))
    # Señal de cruce con luces rojas.
    cx = 560
    c.rect(cx, 180, 4, 136, (240, 240, 240))
    for y in range(180, 316, 10):
        c.rect(cx, y, 4, 5, (40, 40, 44))
    c.line([(cx - 18, 186), (cx + 22, 206)], (250, 220, 40), 4)
    c.line([(cx - 18, 206), (cx + 22, 186)], (250, 220, 40), 4)
    c.rect(cx - 16, 214, 36, 4, (40, 40, 44))
    for lx in (cx - 14, cx + 12):
        c.ell(lx - 4, 218, lx + 4, 226, (40, 40, 44))
        c.ell(lx - 2, 220, lx + 2, 224, L((140, 40, 40), (255, 60, 50)))
        c.glow(lx, 222, 16, (255, 60, 50), 0.6)
    # Hortensias.
    for hx, col in ((30, (110, 140, 230)), (70, (190, 130, 220)), (110, (120, 170, 240)), (480, (230, 130, 180)),
                    (620, (130, 150, 240))):
        for _ in range(60):
            a = r.uniform(0, math.pi)
            d = r.uniform(0, 24)
            x = hx + math.cos(a) * d * 1.3
            y = 304 - math.sin(a) * d
            c.rect(x, y, 3, 2, r.choice([(60, 120, 80), (80, 140, 90)]))
        for _ in range(7):
            fx = hx + r.randint(-22, 22)
            fy = 296 - r.randint(0, 18)
            c.ell(fx - 5, fy - 4, fx + 5, fy + 4, col)
            for _ in range(6):
                c.pix(fx + r.randint(-4, 4), fy + r.randint(-3, 3), mix(col, (255, 255, 255), 0.4))
    # Cerca y bicicleta recargada.
    for fx in range(150, 440, 22):
        c.rect(fx, 278, 3, 26, (150, 120, 90))
    c.rect(150, 284, 292, 2, (150, 120, 90))
    c.rect(150, 294, 292, 2, (150, 120, 90))
    bx = 300
    for wx in (bx, bx + 28):
        c.ell(wx - 10, 286, wx + 10, 306, (40, 40, 50))
        c.ell(wx - 8, 288, wx + 8, 304, (0, 0, 0, 0))
        c.pix(wx, 296, (40, 40, 50))
    c.line([(bx, 296), (bx + 12, 280), (bx + 26, 280), (bx + 28, 296)], (60, 150, 160), 2)
    c.line([(bx + 12, 280), (bx + 14, 296), (bx, 296)], (60, 150, 160), 2)
    c.rect(bx + 8, 276, 8, 2, (60, 50, 50))
    c.line([(bx + 26, 280), (bx + 26, 274), (bx + 30, 274)], (60, 60, 70), 2)
    c.rect(bx + 30, 278, 8, 6, (190, 150, 100))


# =========================================================================================
# Faro entre la bruma
# =========================================================================================

def faro_far(c: Capa):
    r = c.r
    # Islas lejanas.
    for ix, iw, ih in ((80, 70, 14), (520, 110, 20), (610, 40, 8)):
        for x in range(ix - iw, ix + iw):
            if 0 <= x < AW:
                h = 228 - ih * (1 - ((x - ix) / iw) ** 2)
                c.rect(x, int(h), 1, 230 - int(h), (130, 150, 180))
    # Mar.
    for y in range(228, AH):
        t = (y - 228) / (AH - 228)
        for x in range(AW):
            col = paleta_tramada([(150, 186, 214), (96, 150, 196), (60, 110, 170), (40, 80, 140)], t * 1.1, x, y)
            n = ruido(x, y * 4, 10, 6, 2)
            if n > 0.66:
                col = mix(col, (230, 246, 255), 0.55)
            elif n < 0.3:
                col = mix(col, (30, 60, 110), 0.25)
            c.pix(x, y, col)
    c.rect(0, 228, AW, 1, (200, 220, 236))
    # Velero y carguero.
    vx = 470
    c.poly([(vx, 222), (vx + 14, 222), (vx + 11, 226), (vx + 3, 226)], (240, 240, 244))
    c.poly([(vx + 7, 202), (vx + 7, 221), (vx - 2, 221)], (250, 250, 250))
    c.poly([(vx + 8, 206), (vx + 8, 221), (vx + 15, 221)], (230, 120, 100))
    c.foco(vx + 7, 202, (255, 220, 150), r=4, fuerza=0.5)
    sx = 190
    c.rect(sx, 222, 60, 5, (90, 70, 90))
    c.rect(sx + 44, 214, 12, 8, (230, 230, 230))
    for i in range(5):
        c.rect(sx + 4 + i * 8, 217, 7, 5, r.choice([(200, 80, 60), (60, 120, 170), (220, 180, 60)]))
    c.foco(sx + 50, 216, (255, 230, 170), r=5, fuerza=0.5, tam=2)
    c.foco(sx + 2, 221, (255, 60, 60), r=3, fuerza=0.5)
    # Reflejo de la luna (la luna del cielo va a la derecha).
    for y in range(232, AH, 3):
        w = 4 + (y - 232) // 6
        x0 = 486 - w // 2 + int(math.sin(y) * 3)
        c.rect(x0, y, w, 1, L(None, (220, 230, 255, 150)))


def faro_mid(c: Capa):
    r = c.r
    # Cabo rocoso: acantilado a la izquierda, ladera con peñascos a la derecha.
    for x in range(AW):
        if x < 250:
            u = (250 - x) / 190
            top = 150 + (230 * max(0.0, u - 0.55) ** 1.1 if u > 0.55 else 0)
        else:
            u = (x - 250) / 230
            top = 150 + 140 * max(0.0, u - 0.18) ** 1.25
        top += (ruido(x, 0, 10, 3) - 0.5) * 8
        if top >= 296:
            continue
        for y in range(int(top), 300):
            n = ruido(x, y, 12, 9, 3)
            veta = ruido(x * 0.6, y * 2.2, 10, 13, 2)
            cara = 0.32 * max(0.0, min(1.0, (x - 236) / 50 + (n - 0.5) * 1.5))
            t = 0.08 + n * 0.45 + cara + (y - top) / 380 + (0.18 if veta > 0.66 else 0)
            c.pix(x, y, paleta_tramada([(186, 174, 160), (150, 140, 134), (116, 108, 114), (84, 78, 94), (62, 58, 76)], t, x, y))
        for y in range(int(top), int(top) + 6):
            if ruido(x, y, 6, 31) > 0.35 and BAYER[y & 3][x & 3] < 14 - (y - int(top)) * 3:
                c.pix(x, y, paleta_tramada([(130, 180, 100), (96, 150, 90), (70, 120, 80)], (y - top) / 6, x, y))
    for bx, by, bw in ((380, 270, 18), (420, 284, 12), (460, 290, 9), (60, 286, 14), (30, 292, 8)):
        for y in range(by - bw // 2, by + 4):
            for x in range(bx - bw, bx + bw):
                if ((x - bx) / bw) ** 2 + ((y - by) / (bw / 2)) ** 2 <= 1:
                    n = ruido(x, y, 5, 44)
                    c.pix(x, y, paleta_tramada([(170, 160, 150), (120, 112, 116), (80, 74, 90)], n * 0.6 + (0.3 if x > bx else 0), x, y))
    # Espuma de las olas al pie del cabo.
    for _ in range(160):
        x = r.randint(40, 470)
        y = r.randint(276, 300)
        c.rect(x, y, r.randint(2, 6), 1, (240, 248, 255))
    for y in range(282, 304):
        for x in range(0, AW):
            if ruido(x, y * 3, 8, 21, 2) > 0.7:
                c.pix(x, y, (230, 244, 255))
    # Casa del guardafaros.
    hx = 278
    c.rect(hx, 128, 52, 26, (240, 236, 228))
    c.poly([(hx - 4, 128), (hx + 26, 112), (hx + 56, 128)], (190, 70, 60))
    c.rect(hx + 40, 106, 6, 14, (150, 70, 60))
    for wx in (hx + 6, hx + 22, hx + 38):
        c.rect(wx, 134, 8, 9, L((80, 110, 150), (255, 210, 140)))
        c.glow(wx + 4, 138, 12, (255, 200, 130), 0.35)
    c.rect(hx + 22, 144, 8, 10, (90, 70, 60))
    # Faro.
    fx, base, alto = 224, 152, 92
    for y in range(base - alto, base):
        t = (y - (base - alto)) / alto
        w = 8 + t * 6
        franja = ((y - (base - alto)) // 13) % 2 == 1
        col = (210, 60, 60) if franja else (244, 242, 236)
        c.rect(fx - w, y, w * 2, 1, col)
        c.rect(fx + w * 0.5, y, w * 0.5, 1, mix(col, (80, 70, 100), 0.3))
    top = base - alto
    c.rect(fx - 12, top - 3, 24, 3, (60, 60, 70))
    for x in range(fx - 12, fx + 12, 3):
        c.rect(x, top - 7, 1, 4, (60, 60, 70))
    c.rect(fx - 12, top - 7, 24, 1, (60, 60, 70))
    c.rect(fx - 7, top - 18, 14, 11, L((220, 236, 240), (255, 250, 210)))
    c.rect(fx - 1, top - 18, 2, 11, (60, 60, 70))
    c.poly([(fx - 9, top - 18), (fx, top - 27), (fx + 9, top - 18)], (190, 60, 60))
    c.rect(fx, top - 31, 1, 4, (60, 60, 70))
    ly = top - 12
    # Haz de luz y halo.
    for lado in (-1, 1):
        largo = 360
        for i in range(largo):
            x = fx + lado * (8 + i)
            half = 2 + i * 0.09
            for y in range(int(ly - half), int(ly + half) + 1):
                if 0 <= x < AW and 0 <= y < AH:
                    fuerza = (1 - i / largo) * (1 - abs(y - ly) / (half + 1))
                    if fuerza * 16 > BAYER[y & 3][x & 3] + 2:
                        c.pix(x, y, L(None, (255, 246, 200, int(90 + 120 * fuerza))))
    c.glow(fx, ly, 40, (255, 240, 190), 0.7)
    c.glow(fx, ly, 120, (255, 220, 160), 0.18)
    # Bruma: bancos suaves que se enredan en el cabo y sobre el agua.
    for banda, (yc, alto_b) in enumerate(((196, 18), (246, 24), (276, 14))):
        for y in range(yc - alto_b, yc + alto_b):
            d = abs(y - yc) / alto_b
            for x in range(AW):
                n = ruido(x, y * 2, 60, 50 + banda, 3)
                f = (1 - d * d) * max(0.0, n - 0.35) * 1.6
                if f <= 0:
                    continue
                f = min(0.7, f)
                f = round(f * 5) / 5
                if f > 0 and BAYER[y & 3][x & 3] < 15:
                    c.velo(x, y, L((238, 242, 250), (150, 170, 214)), f)


def faro_near(c: Capa):
    r = c.r
    # Ladera de pasto del frente.
    perf = suave(perfil(r, 320, 14, 0.55), 3)
    for x in range(AW):
        h = int(perf[x])
        for y in range(h, AH):
            t = 0.1 + (y - h) / 50 + ruido(x, y, 8, 4, 2) * 0.35
            c.pix(x, y, paleta_tramada([(140, 186, 110), (108, 156, 92), (80, 124, 80), (60, 96, 70)], t, x, y))
        if r.random() < 0.6:
            c.line([(x, h), (x + r.randint(-1, 1), h - r.randint(2, 7))], (150, 196, 116))
    # Flores silvestres.
    for _ in range(90):
        x = r.randint(0, AW - 1)
        y = int(perf[x]) + r.randint(0, 30)
        c.rect(x, y, 2, 2, r.choice([(250, 250, 240), (250, 214, 80), (230, 120, 170), (170, 150, 240)]))
    # Cerca de postes con cuerda.
    postes = list(range(330, AW + 20, 46))
    for i, px_ in enumerate(postes):
        base = int(perf[min(AW - 1, px_)]) + 6
        c.rect(px_, base - 30, 5, 30, (130, 100, 76))
        c.rect(px_, base - 30, 5, 2, (160, 126, 96))
        if i + 1 < len(postes):
            nx = postes[i + 1]
            nb = int(perf[min(AW - 1, nx)]) + 6
            for k in range(40):
                t = k / 39
                x = px_ + 4 + (nx - px_ - 4) * t
                y = base - 24 + (nb - base) * t + 4 * 4 * t * (1 - t)
                c.pix(x, y, (200, 186, 150))
    # Gaviota en un poste.
    gx = postes[2] + 2
    gy = int(perf[min(AW - 1, gx)]) + 6 - 30
    c.ell(gx - 4, gy - 7, gx + 6, gy, (244, 244, 248))
    c.rect(gx + 4, gy - 10, 4, 4, (244, 244, 248))
    c.pix(gx + 8, gy - 8, (240, 180, 60))
    c.rect(gx - 5, gy - 6, 6, 2, (150, 160, 176))
    # Banca de madera mirando al mar.
    bx = 120
    by = int(perf[bx]) + 2
    c.rect(bx, by - 10, 46, 3, (150, 104, 70))
    c.rect(bx, by - 18, 46, 2, (150, 104, 70))
    c.rect(bx, by - 14, 46, 2, (150, 104, 70))
    for lx in (bx + 3, bx + 40):
        c.rect(lx, by - 18, 3, 18, (110, 76, 56))
    # Farolito junto a la banca.
    c.rect(bx + 60, by - 46, 2, 46, (60, 60, 70))
    c.rect(bx + 56, by - 54, 10, 8, L((210, 220, 220), (255, 230, 160)))
    c.rect(bx + 55, by - 56, 12, 2, (60, 60, 70))
    c.glow(bx + 61, by - 50, 30, (255, 220, 150), 0.5)


ESCENAS = {
    "azotea": ("azotea", {"far": azotea_far, "mid": azotea_mid, "near": azotea_near}),
    "estacion": ("estacion", {"far": estacion_far, "mid": estacion_mid, "near": estacion_near}),
    "faro_bruma": ("faro", {"far": faro_far, "mid": faro_mid, "near": faro_near}),
}
