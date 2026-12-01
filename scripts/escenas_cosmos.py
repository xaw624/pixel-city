"""Cosmos Vivo: Saturno desde una luna helada, jardín bajo una nebulosa y eclipse total."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, estrellas, mix, paleta_tramada, perfil, ruido,
                      suave)


def _fijo(c):
    """Color que no cambia de noche (astros con luz propia o lejanos)."""
    return L(c, c)


def _cielo_estrellado(c: Capa, n=420, y_max=AH, colores=None):
    colores = colores or [(255, 255, 255), (220, 230, 255), (255, 236, 200), (190, 210, 255)]
    estrellas(c, n, y_max, colores)


# =========================================================================================
# Saturno desde Encélado: géiseres de hielo y una base con domo
# =========================================================================================

def _saturno(c: Capa, cx, cy, R, incl=-0.32, aplan=0.26):
    bandas = [(236, 216, 170), (214, 186, 132), (244, 228, 188), (196, 160, 110), (226, 198, 146),
              (180, 140, 96), (238, 222, 180)]
    ca, sa = math.cos(incl), math.sin(incl)
    anillos = ((1.24, 1.52, (214, 196, 160)), (1.56, 1.98, (236, 222, 190)), (2.04, 2.24, (186, 168, 140)))
    lx, ly = -0.75, -0.35

    def anillo(u, v):
        rho = math.sqrt(u * u + (v / aplan) ** 2) / R
        for a, b, col in anillos:
            if a <= rho <= b:
                f = (rho - a) / (b - a)
                if 0.45 < f < 0.5:
                    return mix(col, (120, 100, 80), 0.4)
                return mix(col, (255, 250, 230), 0.15 * math.sin(rho * 40) ** 2)
        return None

    x0, x1 = int(cx - R * 2.4), int(cx + R * 2.4)
    y0, y1 = int(cy - R * 1.3), int(cy + R * 1.3)
    for y in range(max(0, y0), min(AH, y1)):
        for x in range(max(0, x0), min(AW, x1)):
            dx, dy = x - cx, y - cy
            u = dx * ca + dy * sa
            v = -dx * sa + dy * ca
            en_planeta = dx * dx + dy * dy <= R * R
            col_anillo = anillo(u, v)
            if col_anillo and (v > 0 or not en_planeta):
                # Sombra del planeta sobre los anillos (detrás, a la derecha).
                if u > 0 and abs(v / aplan) < R * 1.0 and v < 0:
                    col_anillo = mix(col_anillo, (40, 34, 40), 0.6)
                c.pix(x, y, _fijo(col_anillo))
                continue
            if en_planeta:
                nx, ny = dx / R, dy / R
                nz = math.sqrt(max(0.0, 1 - nx * nx - ny * ny))
                luz = max(0.0, -(nx * lx + ny * ly) * 0.8 + nz * 0.55)
                lat = v / R + (ruido(x, y, 9, 5, 2) - 0.5) * 0.08
                col = bandas[int((lat + 1) * 9) % len(bandas)]
                if luz < 0.38:
                    col = mix(col, (30, 26, 44), min(1.0, (0.38 - luz) * 3.2))
                elif luz > 0.95:
                    col = mix(col, (255, 248, 230), 0.25)
                # Sombra de los anillos sobre el planeta.
                if abs(v + R * 0.08) < 3 and u < R * 0.7:
                    col = mix(col, (60, 50, 50), 0.5)
                cl = paleta_tramada([col, mix(col, (30, 26, 44), 0.25)], max(0.0, 0.5 - luz) * 0.6, x, y)
                c.pix(x, y, _fijo(cl))


def saturno_far(c: Capa):
    _cielo_estrellado(c, 520)
    # Vía Láctea: polvo de estrellas más denso en una franja diagonal.
    for _ in range(2600):
        x = c.r.randrange(AW)
        y = c.r.randrange(AH)
        d = abs((x * 0.5 - y) - 60) / 70
        if d < 1 and ruido(x, y, 18, 3) * (1 - d) > c.r.random() * 0.6 + 0.12:
            c.pix(x, y, _fijo(c.r.choice([(200, 200, 240, 170), (240, 230, 255, 200), (170, 180, 230, 140)])))
    _saturno(c, 214, 118, 58)
    # Lunas pequeñas.
    for mx, my, mr, col in ((438, 70, 5, (226, 160, 90)), (520, 128, 3, (220, 220, 230)), (96, 210, 2, (200, 200, 210))):
        c.ell(mx - mr, my - mr, mx + mr, my + mr, _fijo(col))
        c.ell(mx - mr + mr // 2 + 1, my - mr, mx + mr, my + mr, _fijo(mix(col, (30, 26, 44), 0.6)))


saturno_far.sin_noche = True


def saturno_mid(c: Capa):
    r = c.r
    # Llanura helada con horizonte curvo.
    for x in range(AW):
        h = 244 + ((x - 320) / 320) ** 2 * 12 + (ruido(x, 0, 40, 4) - 0.5) * 10
        for y in range(int(h), AH):
            n = ruido(x, y * 2, 20, 8)
            t = 0.15 + (y - h) / 260 + n * 0.35
            c.pix(x, y, paleta_tramada([(242, 248, 255), (214, 230, 246), (178, 204, 232), (140, 170, 214)], t, x, y))
        c.pix(x, int(h), (255, 255, 255))
    # Cráteres.
    for _ in range(16):
        cx = r.randint(0, AW)
        cy = r.randint(256, 300)
        rw = r.randint(5, 20)
        rh = max(2, rw // 4)
        c.ell(cx - rw, cy - rh, cx + rw, cy + rh, (150, 178, 218))
        c.ell(cx - rw + 2, cy - rh + 1, cx + rw, cy + rh, (196, 216, 240))
        c.ell(cx - rw + 2, cy - rh, cx + rw - 2, cy + rh - 2, (124, 154, 204))
    # Rayas de tigre: grietas azules que brillan de noche.
    for k in range(5):
        y = 262 + k * 9
        x = r.randint(-40, 80)
        while x < AW:
            largo = r.randint(30, 90)
            for i in range(largo):
                yy = y + math.sin((x + i) * 0.06 + k) * 3
                c.pix(x + i, yy, L((70, 150, 210), (90, 220, 255)))
                c.pix(x + i, yy + 1, (120, 180, 230))
            c.glow(x + largo / 2, y, largo / 2, (90, 220, 255), 0.22, ry=5)
            x += largo + r.randint(30, 120)
    # Géiseres de hielo.
    for gx, alto in ((438, 150), (500, 110), (556, 170)):
        base = 250
        for i in range(alto * 6):
            t = r.random() ** 0.8
            y = base - t * alto
            spread = 2 + t * alto * 0.32
            x = gx + r.gauss(0, spread * 0.5) + t * 18
            if r.random() < (1 - t) * 0.9 + 0.1:
                c.pix(x, y, L((240, 250, 255, int(255 * (1 - t * 0.7))), (180, 230, 255, int(255 * (1 - t * 0.7)))))
        c.glow(gx, base - 10, 16, (150, 220, 255), 0.4)


def saturno_near(c: Capa):
    r = c.r
    # Crestas de hielo del frente.
    perf = suave(perfil(r, 318, 16, 0.55), 1)
    lisa = suave(perf, 6)
    for x in range(AW):
        h = int(perf[x])
        lado = lisa[min(AW - 1, x + 4)] - lisa[max(0, x - 4)]
        for y in range(h, AH):
            n = ruido(x, y, 14, 12, 3)
            t = 0.2 + n * 0.45 + max(-0.15, min(0.3, lado * 0.06)) + (y - h) / 200
            c.pix(x, y, paleta_tramada([(236, 244, 255), (190, 212, 240), (140, 168, 214), (96, 120, 180)], t, x, y))
    for _ in range(9):  # agujas de hielo
        x = r.randint(0, AW)
        h = r.randint(20, 60)
        w = r.randint(5, 12)
        base = int(perf[min(AW - 1, x)]) + 4
        c.poly([(x - w, base), (x + w, base), (x + r.randint(-4, 4), base - h)], (172, 198, 236))
        c.poly([(x - w, base), (x, base), (x + r.randint(-4, 0), base - h)], (226, 238, 255))
    # Base con domo.
    dx, dy = 150, 312
    c.ell(dx - 40, dy - 34, dx + 40, dy + 30, (214, 224, 238))
    c.rect(dx - 42, dy, 84, 20, (120, 140, 170))
    c.ell(dx - 34, dy - 28, dx + 10, dy + 10, L((238, 244, 255), (150, 170, 200)))
    for i in range(-30, 31, 10):
        c.line([(dx + i, dy), (dx + i * 0.4, dy - 32)], (170, 186, 210))
    ventanas = [(-28, -8), (-14, -12), (0, -14), (14, -12), (28, -8)]
    for vx, vy in ventanas:
        c.rect(dx + vx - 2, dy + vy - 2, 5, 4, L((60, 80, 120), (255, 214, 140)))
    c.glow(dx, dy - 10, 60, (255, 200, 130), 0.3)
    c.rect(dx + 40, dy - 4, 34, 14, (190, 200, 220))
    c.rect(dx + 44, dy, 6, 4, L((60, 80, 120), (140, 230, 255)))
    c.rect(dx + 56, dy, 6, 4, L((60, 80, 120), (140, 230, 255)))
    # Antena parabólica.
    c.rect(dx - 60, dy - 36, 2, 40, (150, 160, 180))
    c.poly([(dx - 72, dy - 52), (dx - 50, dy - 40), (dx - 60, dy - 34)], (226, 232, 244))
    c.foco(dx - 59, dy - 54, (255, 80, 80), r=6, fuerza=0.6, tam=2)
    # Paneles solares.
    for i in range(3):
        px_ = dx + 90 + i * 22
        c.rect(px_ + 8, dy, 2, 12, (150, 160, 180))
        c.poly([(px_, dy - 2), (px_ + 18, dy - 6), (px_ + 18, dy + 2), (px_, dy + 6)], (50, 70, 140))
        c.line([(px_, dy + 2), (px_ + 18, dy - 2)], (110, 140, 210))
    # Vehículo explorador con faros.
    rx, ry = 470, 330
    c.rect(rx, ry - 12, 36, 10, (236, 236, 240))
    c.rect(rx + 4, ry - 18, 14, 6, (200, 206, 220))
    c.rect(rx + 6, ry - 16, 10, 3, L((60, 90, 140), (140, 220, 255)))
    for wx in (rx + 4, rx + 16, rx + 28):
        c.ell(wx - 4, ry - 4, wx + 4, ry + 4, (60, 60, 70))
        c.pix(wx, ry, (150, 150, 160))
    c.rect(rx + 36, ry - 10, 2, 3, L((240, 240, 200), (255, 255, 220)))
    for i in range(26):
        for j in range(-i // 3, i // 3 + 1):
            if BAYER[(ry - 9 + j) & 3][(rx + 38 + i) & 3] < 6 - i // 6:
                c.pix(rx + 38 + i, ry - 9 + j, L(None, (255, 250, 210, 140)))
    c.rect(rx - 2, ry - 30, 1, 18, (150, 160, 180))
    c.pix(rx - 2, ry - 31, L((255, 80, 80), (255, 80, 80)))
    # Astronauta mirando a Saturno.
    ax, ay = 300, 326
    c.rect(ax - 3, ay - 14, 7, 10, (240, 240, 244))
    c.ell(ax - 4, ay - 22, ax + 4, ay - 14, (240, 240, 244))
    c.rect(ax - 3, ay - 20, 6, 4, L((230, 170, 80), (255, 200, 120)))
    c.rect(ax - 6, ay - 13, 3, 6, (200, 204, 214))
    c.rect(ax - 3, ay - 4, 3, 6, (230, 230, 236))
    c.rect(ax + 1, ay - 4, 3, 6, (230, 230, 236))
    c.rect(ax + 4, ay - 13, 2, 8, (230, 230, 236))
    c.rect(ax + 6, ay - 28, 1, 26, (150, 150, 160))
    c.rect(ax + 7, ay - 28, 10, 6, (230, 80, 70))
    c.rect(ax + 7, ay - 26, 10, 2, (250, 250, 250))


# =========================================================================================
# Nebulosa: jardín alienígena bioluminiscente
# =========================================================================================

def nebulosa_far(c: Capa):
    _cielo_estrellado(c, 600, colores=[(255, 255, 255), (255, 210, 250), (200, 240, 255)])
    neb = [(70, 30, 110, 150), (140, 50, 160, 190), (220, 80, 180, 210), (255, 150, 200, 230),
           (255, 220, 240, 245)]
    neb2 = [(20, 80, 120, 150), (40, 150, 180, 190), (110, 220, 220, 220), (210, 255, 250, 240)]
    for y in range(0, 250):
        for x in range(AW):
            n = ruido(x, y, 70, 17, 4)
            m = ruido(x + 300, y, 50, 23, 4)
            filamento = 1 - abs(ruido(x, y, 30, 29, 3) - 0.5) * 2
            a = (n - 0.42) * 2.6 + filamento * 0.3 - y / 500
            b = (m - 0.52) * 2.8 + filamento * 0.2 - abs(x - 470) / 500
            if a > b and a > 0.05:
                col = paleta_tramada(neb, min(0.99, a), x, y)
            elif b > 0.05:
                col = paleta_tramada(neb2, min(0.99, b), x, y)
            else:
                continue
            c.pix(x, y, _fijo(col))
    # Galaxia espiral lejana.
    gx, gy = 540, 60
    for i in range(500):
        t = i / 500 * 4 * math.pi
        for brazo in (0, math.pi):
            rr = 2 + t * 2.2
            x = gx + math.cos(t + brazo) * rr
            y = gy + math.sin(t + brazo) * rr * 0.45
            if c.r.random() < 0.6:
                c.pix(x, y, _fijo((230, 220, 255, 200)))
    c.ell(gx - 3, gy - 2, gx + 3, gy + 2, _fijo((255, 250, 230)))
    # Dos lunas.
    for mx, my, mr, col, sombra in ((120, 64, 22, (250, 210, 230), (110, 60, 130)),
                                    (176, 104, 9, (180, 240, 240), (40, 90, 120))):
        for y in range(my - mr, my + mr + 1):
            for x in range(mx - mr, mx + mr + 1):
                dx, dy = (x - mx) / mr, (y - my) / mr
                if dx * dx + dy * dy > 1:
                    continue
                luz = -dx * 0.8 - dy * 0.3 + 0.3
                cr = ruido(x, y, 5, mr, 2)
                base = mix(col, sombra, 0.3) if cr > 0.62 else col
                c.pix(x, y, _fijo(paleta_tramada([base, mix(base, sombra, 0.6), sombra], 0.5 - luz * 0.6, x, y)))


nebulosa_far.sin_noche = True


def nebulosa_mid(c: Capa):
    r = c.r
    # Montañas de cristal violeta.
    perf = suave(perfil(r, 210, 34, 0.6), 1)
    lisa = suave(perf, 5)
    for x in range(AW):
        h = int(perf[x])
        pend = lisa[min(AW - 1, x + 3)] - lisa[max(0, x - 3)]
        for y in range(h, AH):
            t = 0.2 + max(-0.15, min(0.35, pend * 0.05)) + (y - h) / 220 + ruido(x, y, 16, 3, 2) * 0.2
            c.pix(x, y, paleta_tramada([(150, 110, 200), (112, 80, 170), (80, 56, 136), (56, 38, 100)], t, x, y))
    # Cristales gigantes.
    for _ in range(14):
        x = r.randint(0, AW)
        base = int(perf[min(AW - 1, x)]) + r.randint(10, 40)
        alto = r.randint(24, 80)
        w = r.randint(5, 11)
        ang = r.uniform(-0.3, 0.3)
        tx = x + ang * alto
        col = r.choice([(110, 240, 230), (240, 120, 220), (170, 160, 255)])
        c.poly([(x - w, base), (x + w, base), (tx + w * 0.5, base - alto + 8), (tx, base - alto), (tx - w * 0.5, base - alto + 8)],
               L(col, mix(col, (255, 255, 255), 0.1)))
        c.poly([(x, base), (x + w, base), (tx + w * 0.5, base - alto + 8), (tx, base - alto)],
               L(mix(col, (40, 20, 80), 0.35), mix(col, (40, 20, 80), 0.2)))
        c.line([(x - w + 2, base - 2), (tx - 1, base - alto + 3)], L(mix(col, (255, 255, 255), 0.6), (255, 255, 255)))
        c.glow(tx, base - alto * 0.5, alto * 0.6, col, 0.32)
    # Islas flotantes con cascadas de luz.
    for ix, iy, iw in ((150, 120, 46), (440, 150, 34), (560, 96, 22)):
        for y in range(iy, iy + iw):
            ancho = iw * (1 - (y - iy) / iw) ** 1.3
            for x in range(int(ix - ancho), int(ix + ancho)):
                t = 0.2 + (y - iy) / iw * 0.6 + ruido(x, y, 6, 4) * 0.3
                c.pix(x, y, paleta_tramada([(150, 110, 190), (110, 76, 150), (70, 48, 110)], t, x, y))
        c.ell(ix - iw - 2, iy - 6, ix + iw + 2, iy + 3, (60, 180, 140))
        c.ell(ix - iw + 4, iy - 7, ix + iw // 2, iy - 2, (120, 230, 170))
        for _ in range(iw // 6):
            px_ = ix + r.randint(-iw + 6, iw - 6)
            c.rect(px_, iy - 14, 2, 10, (90, 60, 120))
            c.ell(px_ - 5, iy - 20, px_ + 6, iy - 11, r.choice([(250, 110, 200), (120, 240, 230)]))
        wx = ix + iw // 3
        for y in range(iy + 2, iy + iw + 60):
            if r.random() < 0.8:
                c.pix(wx + r.randint(-1, 1), y, L((180, 255, 250, 200), (160, 255, 250, 220)))
        c.glow(wx, iy + iw + 30, 20, (140, 255, 240), 0.3)


def nebulosa_near(c: Capa):
    r = c.r
    perf = suave(perfil(r, 322, 10, 0.55), 2)
    for x in range(AW):
        h = int(perf[x])
        for y in range(h, AH):
            t = 0.1 + (y - h) / 40 + ruido(x, y, 8, 6, 2) * 0.3
            c.pix(x, y, paleta_tramada([(120, 70, 150), (84, 48, 120), (56, 30, 86)], t, x, y))
        if r.random() < 0.4:
            c.line([(x, h), (x, h - r.randint(2, 6))], (100, 220, 180))
            c.pix(x, h - 6, L(None, (160, 255, 220)))
    # Hongos gigantes bioluminiscentes.
    for hx, alto, rad, col in ((60, 120, 40, (250, 110, 190)), (190, 70, 22, (120, 240, 230)),
                               (520, 140, 46, (150, 130, 255)), (610, 60, 18, (250, 170, 90)),
                               (380, 46, 14, (250, 110, 190))):
        base = int(perf[min(AW - 1, hx)]) + 4
        tallo = (230, 210, 240)
        c.poly([(hx - 5, base), (hx + 5, base), (hx + 3, base - alto), (hx - 3, base - alto)], tallo)
        c.line([(hx + 3, base), (hx + 2, base - alto)], (180, 160, 210))
        top = base - alto
        c.ell(hx - rad, top - rad * 0.6, hx + rad, top + rad * 0.3, L(col, mix(col, (255, 255, 255), 0.15)))
        c.rect(hx - rad, top, rad * 2 + 1, int(rad * 0.3) + 1, (0, 0, 0, 0))
        c.ell(hx - rad, top - rad * 0.6, hx + rad, top + 2, L(col, mix(col, (255, 255, 255), 0.15)))
        c.rect(hx - rad + 2, top, rad * 2 - 3, 2, L(mix(col, (40, 20, 60), 0.4), mix(col, (60, 20, 80), 0.3)))
        for _ in range(rad // 3):
            sx = hx + r.randint(-rad + 4, rad - 4)
            sy = top - r.randint(2, int(rad * 0.5))
            c.rect(sx, sy, 2, 2, L((255, 250, 240), (255, 255, 255)))
        c.glow(hx, top - rad * 0.2, rad * 1.8, col, 0.4)
        for i in range(alto // 12):  # esporas
            c.foco(hx + r.randint(-rad, rad), top + r.randint(6, alto), col, r=3, fuerza=0.5)
    # Zarcillos enroscados.
    for _ in range(12):
        x = r.randint(0, AW)
        base = int(perf[min(AW - 1, x)]) + 2
        alto = r.randint(20, 50)
        for i in range(alto):
            t = i / alto
            xx = x + math.sin(t * 6) * 3 * t
            c.pix(xx, base - i, (90, 200, 160))
        rr = 4
        for i in range(30):
            a = i / 30 * 2 * math.pi
            c.pix(x + math.cos(a) * rr * (1 - i / 40), base - alto - 4 + math.sin(a) * rr * (1 - i / 40), (90, 200, 160))
        c.foco(x, base - alto - 4, (160, 255, 220), r=4, fuerza=0.5)


# =========================================================================================
# Eclipse total sobre un desierto de mesetas
# =========================================================================================

def eclipse_far(c: Capa):
    _cielo_estrellado(c, 200, y_max=200)
    cx, cy, R = 380, 104, 22
    # Corona con serpentinas.
    for y in range(cy - R * 5, cy + R * 5):
        for x in range(cx - R * 6, cx + R * 6):
            if not (0 <= x < AW and 0 <= y < AH):
                continue
            dx, dy = x - cx, y - cy
            d = math.hypot(dx, dy) / R
            if d <= 1.0:
                continue
            ang = math.atan2(dy, dx)
            serp = ruido(ang * 16 + 100, 0, 6, 77, 2)
            ecuador = max(0.0, math.cos(ang - 0.25)) ** 2 + max(0.0, -math.cos(ang - 0.25)) ** 2
            alcance = 1.35 + serp ** 1.5 * 1.6 + ecuador ** 6 * 2.4
            t = ((d - 1) / (alcance - 1)) ** 0.8
            if t >= 1:
                continue
            col = paleta_tramada([(255, 252, 240), (255, 236, 190), (240, 200, 150), (180, 150, 160)], t, x, y)
            if t > 0.65 and BAYER[y & 3][x & 3] < (t - 0.65) * 40:
                continue
            c.pix(x, y, _fijo(col))
    # Serpentinas finas.
    for k in range(18):
        a = k / 18 * 2 * math.pi + c.r.uniform(-0.1, 0.1)
        largo = R * c.r.uniform(1.8, 3.6) * (1.5 if abs(math.cos(a - 0.25)) > 0.8 else 1)
        for i in range(int(largo)):
            t = i / largo
            x = cx + math.cos(a) * (R + i)
            y = cy + math.sin(a) * (R + i)
            if BAYER[int(y) & 3][int(x) & 3] < 14 * (1 - t):
                c.pix(x, y, _fijo((255, 244, 214)))
    c.ell(cx - R, cy - R, cx + R, cy + R, _fijo((10, 8, 16)))
    # Perlas de Baily y protuberancias.
    for a, col, tam in ((2.3, (255, 255, 255), 3), (2.45, (255, 250, 220), 2), (-0.6, (255, 90, 110), 2)):
        px_ = cx + math.cos(a) * (R + 0.5)
        py = cy + math.sin(a) * (R + 0.5)
        c.rect(px_ - tam // 2, py - tam // 2, tam, tam, _fijo(col))
    c.glow(cx + math.cos(2.3) * R, cy + math.sin(2.3) * R, 12, (255, 255, 240), 0.6, solo_noche=False)
    # Venus y Júpiter.
    for vx, vy in ((220, 150), (520, 66)):
        c.rect(vx, vy, 2, 2, _fijo((255, 250, 230)))
        c.glow(vx + 1, vy + 1, 5, (255, 250, 230), 0.5, solo_noche=False)
    # Resplandor de atardecer en todo el horizonte (sombra de la luna).
    for y in range(196, 260):
        t = (y - 196) / 64
        for x in range(AW):
            if BAYER[y & 3][x & 3] < t * 14:
                c.pix(x, y, L(mix((140, 80, 110), (255, 160, 90), t), mix((120, 70, 110), (230, 130, 80), t)))


eclipse_far.sin_noche = True


def eclipse_mid(c: Capa):
    r = c.r
    # Mesetas de roca roja.
    mesas = [(40, 110, 182), (210, 60, 168), (300, 34, 200), (470, 90, 160), (590, 70, 190)]
    for mx, mw, top in mesas:
        for x in range(mx - mw // 2 - 26, mx + mw // 2 + 26):
            if not (0 <= x < AW):
                continue
            d = abs(x - mx) - mw // 2
            y0 = top if d <= 0 else top + d ** 1.4 * 1.6
            if d > 0 and d < 8:
                y0 = top + d * 0.5
            for y in range(int(y0), 262):
                banda = (y - top) // 7
                t = 0.15 + (0.4 if x > mx + mw // 4 else 0) + (banda % 3) * 0.08 + ruido(x, y, 8, 3, 2) * 0.25
                c.pix(x, y, paleta_tramada([(230, 130, 80), (196, 98, 64), (150, 70, 56), (104, 50, 52)], t, x, y))
            c.pix(x, int(y0), (246, 170, 110))
    # Llanura desértica.
    for y in range(246, AH):
        for x in range(AW):
            t = 0.2 + (y - 246) / 200 + ruido(x, y * 3, 30, 5, 2) * 0.3
            c.pix(x, y, paleta_tramada([(206, 138, 92), (176, 110, 76), (140, 86, 66)], t, x, y))
    # Arbustos.
    for _ in range(50):
        x = r.randint(0, AW)
        y = r.randint(250, 300)
        c.ell(x - 2, y - 2, x + 2, y + 1, (110, 100, 70))
    # Campamento con fogata a lo lejos.
    for fx in (120, 430):
        c.foco(fx, 268, (255, 170, 80), r=14, fuerza=0.5, tam=2)


def eclipse_near(c: Capa):
    r = c.r
    perf = suave(perfil(r, 318, 6, 0.55), 2)
    for x in range(AW):
        h = int(perf[x])
        for y in range(h, AH):
            t = 0.1 + (y - h) / 50 + ruido(x, y, 10, 9, 2) * 0.35
            c.pix(x, y, paleta_tramada([(186, 116, 80), (150, 88, 64), (110, 62, 54), (76, 44, 46)], t, x, y))
    # Árboles de Josué.
    for jx, alto in ((40, 90), (604, 110), (250, 50)):
        base = int(perf[jx]) + 3
        c.rect(jx - 2, base - alto, 5, alto, (110, 86, 64))
        for k in range(4):
            a = -math.pi / 2 + (k - 1.5) * 0.6
            ex = jx + math.cos(a) * alto * 0.4
            ey = base - alto + math.sin(a) * alto * 0.3 + alto * 0.15
            c.line([(jx, base - alto * 0.7), (ex, ey)], (110, 86, 64), 3)
            for j in range(10):
                aa = j / 10 * 2 * math.pi
                c.line([(ex, ey), (ex + math.cos(aa) * 6, ey + math.sin(aa) * 6)], (96, 120, 70))
    # Gente mirando el eclipse con telescopios.
    for px_, alto, col in ((320, 18, (60, 80, 140)), (336, 15, (200, 80, 70)), (352, 11, (240, 200, 80)),
                           (410, 17, (90, 140, 90)), (470, 18, (140, 90, 160))):
        base = int(perf[px_]) + 2
        c.rect(px_ - 2, base - alto, 5, alto - 6, col)
        c.rect(px_ - 2, base - 6, 2, 6, (60, 50, 60))
        c.rect(px_ + 1, base - 6, 2, 6, (60, 50, 60))
        c.ell(px_ - 2, base - alto - 6, px_ + 2, base - alto - 1, (150, 104, 80))
        c.rect(px_ - 2, base - alto - 4, 5, 1, (30, 30, 40))  # lentes de eclipse
        c.line([(px_ + 2, base - alto + 2), (px_ + 4, base - alto - 4)], col)
    for tx in (380, 446):
        base = int(perf[tx]) + 2
        c.line([(tx, base - 14), (tx - 5, base)], (60, 60, 70))
        c.line([(tx, base - 14), (tx + 5, base)], (60, 60, 70))
        c.line([(tx, base - 14), (tx, base)], (60, 60, 70))
        c.line([(tx - 6, base - 12), (tx + 8, base - 22)], (230, 230, 236), 3)
        c.pix(tx + 9, base - 23, L((60, 60, 70), (150, 200, 255)))
    # Camioneta camper con foquitos.
    vx = 520
    base = int(perf[vx]) + 4
    c.rect(vx, base - 22, 54, 16, (230, 220, 200))
    c.rect(vx, base - 12, 54, 4, (60, 140, 150))
    c.rect(vx + 40, base - 20, 12, 7, L((70, 90, 120), (255, 210, 140)))
    c.rect(vx + 6, base - 20, 10, 6, L((70, 90, 120), (255, 210, 140)))
    c.ell(vx + 6, base - 10, vx + 16, base, (40, 36, 40))
    c.ell(vx + 38, base - 10, vx + 48, base, (40, 36, 40))
    for i in range(9):
        fx = vx - 30 + i * 4
        fy = base - 24 + int(((i - 4) / 4) ** 2 * 6)
        c.foco(fx, fy, r.choice([(255, 210, 120), (255, 140, 120), (140, 220, 255)]), r=3, fuerza=0.6)
    c.glow(vx + 20, base - 10, 50, (255, 190, 110), 0.25)


ESCENAS = {
    "saturno": ("saturno", {"far": saturno_far, "mid": saturno_mid, "near": saturno_near}),
    "nebulosa": ("nebulosa", {"far": nebulosa_far, "mid": nebulosa_mid, "near": nebulosa_near}),
    "eclipse": ("eclipse", {"far": eclipse_far, "mid": eclipse_mid, "near": eclipse_near}),
}
