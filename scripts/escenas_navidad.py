"""Navidad Mágica: posada en la plaza, cabaña en el bosque nevado y tren navideño sobre el viaducto."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, encendido, mix, montana, nocturno, paleta_tramada,
                      perfil, ruido, suave, volumen)

# --- paleta común ------------------------------------------------------------------------------

NIEVE = [(248, 251, 255), (226, 236, 250), (196, 212, 238), (158, 178, 218), (124, 142, 192)]
PINO = [(104, 160, 108), (70, 132, 90), (46, 104, 76), (32, 78, 62), (22, 54, 48)]
PINO_BORDE = (150, 200, 128)
ROJO, ROJO_L, ROJO_S = (206, 42, 56), (240, 92, 86), (138, 24, 46)
VERDE, VERDE_S = (52, 132, 80), (30, 86, 60)
DORADO, DORADO_L, DORADO_S = (236, 186, 72), (255, 230, 140), (170, 118, 46)
MADERA = [(200, 138, 88), (168, 108, 66), (132, 82, 50), (96, 58, 40), (70, 42, 34)]
PIEDRA = [(206, 196, 186), (176, 166, 160), (146, 136, 136), (114, 106, 112), (86, 80, 92)]
CANTERA = (214, 182, 150)
FOCOS = [(255, 72, 72), (90, 230, 120), (255, 214, 80), (96, 170, 255), (255, 140, 214)]
CALIDA = [(255, 214, 130), (255, 192, 104), (255, 232, 176)]
PIEL = [(232, 186, 148), (196, 140, 104), (150, 100, 72)]


def _cat(x0, y0, x1, y1, comba, n):
    """Puntos de un cable colgado (parábola) entre dos apoyos."""
    return [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n + comba * 4 * (i / n) * (1 - i / n))
            for i in range(n + 1)]


def _foco_color(c: Capa, x, y, tono, r=5, fuerza=0.5, alto=2):
    """Foquito de serie: se ve de su color de día y se enciende con halo de noche."""
    c.rect(x, y, 1, alto, L(mix(tono, (70, 60, 60), 0.25), mix(tono, (255, 255, 255), 0.35)))
    c.glow(x + 0.5, y + alto / 2, r, tono, fuerza)


def _serie(c: Capa, x0, y0, x1, y1, comba, paso=8, cable=(46, 58, 50), colores=FOCOS, r=5, desfase=0):
    largo = math.hypot(x1 - x0, y1 - y0)
    n = max(2, int(largo / paso))
    pts = _cat(x0, y0, x1, y1, comba, n * 4)
    for a, b in zip(pts, pts[1:]):
        c.line([a, b], cable)
    for i in range(1, n):
        x, y = pts[i * 4]
        _foco_color(c, int(x), int(y) + 1, colores[(i + desfase) % len(colores)], r=r)


def _estrella(c: Capa, cx, cy, R, col, sombra, puntas=5):
    pts = []
    for i in range(puntas * 2):
        a = -math.pi / 2 + i * math.pi / puntas
        rr = R if i % 2 == 0 else R * 0.45
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    c.poly(pts, col)
    # Media estrella en sombra (la luz viene de la izquierda).
    c.poly([(cx, cy)] + [p for p in pts if p[0] > cx + 0.5] + [(cx, cy + R * 0.45)], sombra)


def _esfera(c: Capa, x, y, col, rad=2):
    noche = L(col, mix(nocturno(col), col, 0.55))
    c.ell(x - rad, y - rad, x + rad, y + rad, noche)
    if rad >= 2:
        c.pix(x + rad - 1, y + rad - 1, L(mix(col, (0, 0, 0), 0.35), mix(nocturno(col), (0, 0, 0), 0.2)))
    c.pix(x - rad + 1, y - rad + 1, L(mix(col, (255, 255, 255), 0.7), mix(col, (255, 255, 255), 0.4)))


def _moño(c: Capa, x, y, col=ROJO, sombra=ROJO_S):
    c.poly([(x, y), (x - 4, y - 3), (x - 4, y + 2)], col)
    c.poly([(x, y), (x + 4, y - 3), (x + 4, y + 2)], sombra)
    c.line([(x, y), (x - 2, y + 5)], col)
    c.line([(x, y), (x + 2, y + 5)], sombra)
    c.pix(x, y, mix(col, (255, 255, 255), 0.3))


def _corona(c: Capa, cx, cy, rad):
    """Corona de pino con esferitas rojas y moño."""
    for a in range(0, 360, 12):
        t = math.radians(a)
        x = cx + math.cos(t) * rad
        y = cy + math.sin(t) * rad
        c.rect(x - 1, y - 1, 3, 3, VERDE if math.cos(t) < 0.3 else VERDE_S)
    for a in range(0, 360, 30):
        t = math.radians(a)
        c.pix(cx + math.cos(t) * (rad + 1), cy + math.sin(t) * (rad + 1), (120, 180, 110))
    for a in (40, 150, 260):
        t = math.radians(a)
        c.pix(cx + math.cos(t) * rad, cy + math.sin(t) * rad, L(ROJO_L, (255, 110, 100)))
    _moño(c, int(cx), int(cy + rad))


def _regalo(c: Capa, x, base, w, h, col, liston):
    c.rect(x, base - h, w, h, col)
    c.rect(x + w - max(1, w // 3), base - h, max(1, w // 3), h, mix(col, (30, 20, 50), 0.3))
    c.rect(x, base - h, w, 1, mix(col, (255, 255, 255), 0.3))
    c.rect(x + w // 2, base - h, 1, h, liston)
    c.rect(x, base - h + h // 2, w, 1, liston)
    c.pix(x + w // 2 - 1, base - h - 1, liston)
    c.pix(x + w // 2 + 1, base - h - 1, liston)


def _persona(c: Capa, x, base, ropa, alto=16, piel=PIEL[0], gorro=None, bufanda=None,
             pelo=(56, 38, 32), pantalon=(54, 56, 82), flip=1):
    """Persona de pixel art (de frente o de tres cuartos), 12–18 pixeles de alto."""
    sombra = mix(ropa, (30, 20, 50), 0.35)
    c.rect(x - 2, base - 5, 2, 5, pantalon)
    c.rect(x + 1, base - 5, 2, 5, mix(pantalon, (0, 0, 0), 0.25))
    c.rect(x - 2, base - 1, 2, 1, (40, 32, 34))
    c.rect(x + 1, base - 1, 2, 1, (40, 32, 34))
    cuerpo = alto - 10
    c.rect(x - 3, base - 5 - cuerpo, 7, cuerpo + 1, ropa)
    c.rect(x + 2 if flip > 0 else x - 3, base - 5 - cuerpo, 2, cuerpo + 1, sombra)
    c.rect(x - 4, base - 4 - cuerpo, 1, cuerpo - 1, ropa)
    c.rect(x + 4, base - 4 - cuerpo, 1, cuerpo - 1, sombra)
    cab = base - alto
    c.rect(x - 2, cab, 5, 5, piel)
    c.pix(x + 1 if flip > 0 else x - 1, cab + 2, (40, 30, 30))
    c.rect(x - 2, cab, 5, 1, pelo)
    c.pix(x - 2 if flip > 0 else x + 2, cab + 1, pelo)
    if bufanda:
        c.rect(x - 3, cab + 5, 7, 2, bufanda)
        c.rect(x - 2 if flip > 0 else x + 2, cab + 7, 1, 3, bufanda)
    if gorro:
        c.rect(x - 2, cab - 2, 5, 3, gorro)
        c.rect(x - 3, cab, 7, 1, (240, 240, 240))
        c.pix(x, cab - 3, (250, 250, 250))


def _nochebuena(c: Capa, x, y, esc=1.0, giro=0.0):
    """Nochebuena: hojas verdes, brácteas rojas en estrella con nervadura y centro amarillo."""
    for i in range(5):
        a = giro + 0.3 + i * 2 * math.pi / 5
        tx, ty = x + math.cos(a) * 9 * esc, y + math.sin(a) * 7 * esc
        nx, ny = -math.sin(a) * 3 * esc, math.cos(a) * 3 * esc
        c.poly([(x, y), (x + (tx - x) * 0.5 + nx, y + (ty - y) * 0.5 + ny), (tx, ty),
                (x + (tx - x) * 0.5 - nx, y + (ty - y) * 0.5 - ny)], VERDE_S if math.cos(a) > 0 else VERDE)
    for i in range(7):
        a = giro + i * 2 * math.pi / 7
        tx, ty = x + math.cos(a) * 7 * esc, y + math.sin(a) * 5.5 * esc
        nx, ny = -math.sin(a) * 2.2 * esc, math.cos(a) * 2.2 * esc
        col = ROJO if math.cos(a - 2.4) < 0.2 else ROJO_S
        c.poly([(x, y), (x + (tx - x) * 0.45 + nx, y + (ty - y) * 0.45 + ny), (tx, ty),
                (x + (tx - x) * 0.45 - nx, y + (ty - y) * 0.45 - ny)], col)
        if math.cos(a - 2.4) < -0.3:
            c.line([(x, y), (x + (tx - x) * 0.7, y + (ty - y) * 0.7)], ROJO_L)
    c.rect(x - 1, y - 1, 3, 2, (250, 214, 70))
    c.pix(x, y, (120, 160, 60))


def _maceta_nochebuenas(c: Capa, x, base, w, n):
    r = c.r
    c.poly([(x - w // 2, base - 16), (x + w // 2, base - 16), (x + w // 2 - 4, base), (x - w // 2 + 4, base)],
           (190, 96, 62))
    c.poly([(x + w // 6, base - 16), (x + w // 2, base - 16), (x + w // 2 - 4, base), (x + w // 6, base)],
           (150, 72, 52))
    c.rect(x - w // 2 - 2, base - 19, w + 4, 4, (214, 120, 80))
    c.rect(x - w // 2 - 2, base - 19, w + 4, 1, (236, 156, 110))
    for i in range(n):
        fx = x - w // 2 + 6 + (w - 12) * i / max(1, n - 1) + r.randint(-2, 2)
        fy = base - 24 - r.randint(0, 10) - (6 if 0 < i < n - 1 else 0)
        _nochebuena(c, fx, fy, r.uniform(0.85, 1.15), r.uniform(0, 6.3))


def _pinata(c: Capa, x, y, R, cuerpo, colores):
    """Piñata de estrella de siete picos con flecos de papel de china."""
    for i in range(7):
        a = -math.pi / 2 + i * 2 * math.pi / 7
        tx, ty = x + math.cos(a) * R * 1.9, y + math.sin(a) * R * 1.9
        nx, ny = -math.sin(a) * R * 0.42, math.cos(a) * R * 0.42
        col = colores[i % len(colores)]
        c.poly([(x + math.cos(a) * R * 0.7 + nx, y + math.sin(a) * R * 0.7 + ny), (tx, ty),
                (x + math.cos(a) * R * 0.7 - nx, y + math.sin(a) * R * 0.7 - ny)], col)
        c.line([(x + math.cos(a) * R * 0.8 + nx * 0.4, y + math.sin(a) * R * 0.8 + ny * 0.4), (tx, ty)],
               mix(col, (30, 20, 40), 0.3))
        # Flecos en la punta.
        for k in range(-1, 2):
            c.line([(tx, ty), (tx + k * 1.5, ty + 3 + abs(k))], mix(col, (255, 255, 255), 0.35))
    c.ell(x - R, y - R, x + R, y + R, cuerpo)
    c.ell(x + R * 0.1, y - R * 0.6, x + R, y + R, mix(cuerpo, (40, 20, 50), 0.3))
    c.rect(x - R, y - 1, 2 * R + 1, 2, colores[1])
    c.pix(x - R // 2, y - R // 2, mix(cuerpo, (255, 255, 255), 0.6))


def _monito_nieve(c: Capa, x, base, esc=1.0):
    """Muñeco de nieve con bufanda roja, sombrero y brazos de rama."""
    bolas = ((0, 11), (-19, 8), (-33, 6))
    for dy, rad in bolas:
        cy = base + dy * esc - rad * esc
        rr = rad * esc
        c.ell(x - rr, cy - rr, x + rr, cy + rr, NIEVE[1])
        c.ell(x - rr * 0.1, cy - rr * 0.7, x + rr, cy + rr, NIEVE[2])
        c.ell(x - rr * 0.75, cy - rr * 0.8, x + rr * 0.2, cy + rr * 0.15, NIEVE[0])
        c.pix(x + rr * 0.5, cy + rr * 0.6, NIEVE[3])
    cab = base - 33 * esc - 6 * esc
    c.pix(x - 2 * esc, cab - 1, (30, 30, 40))
    c.pix(x + 2 * esc, cab - 1, (30, 30, 40))
    c.poly([(x, cab + 1), (x + 7 * esc, cab + 2), (x, cab + 2.5)], (240, 120, 40))
    for k in range(-2, 3):
        c.pix(x + k * 1.6 * esc, cab + 4 * esc - abs(k) * 0.5, (40, 36, 44))
    pecho = base - 19 * esc - 8 * esc
    for k in range(3):
        c.pix(x, pecho - 3 * esc + k * 3 * esc, (40, 36, 44))
    # Bufanda.
    c.rect(x - 6 * esc, cab + 6 * esc, 12 * esc, 3 * esc, ROJO)
    c.rect(x + 2 * esc, cab + 8 * esc, 3 * esc, 7 * esc, ROJO_S)
    for k in range(0, int(12 * esc), 3):
        c.pix(x - 6 * esc + k, cab + 7 * esc, (250, 230, 220))
    # Sombrero.
    c.rect(x - 7 * esc, cab - 6 * esc, 14 * esc, 2, (36, 34, 46))
    c.rect(x - 4 * esc, cab - 15 * esc, 9 * esc, 10 * esc, (36, 34, 46))
    c.rect(x - 4 * esc, cab - 9 * esc, 9 * esc, 2, ROJO)
    c.rect(x - 4 * esc, cab - 15 * esc, 2, 10 * esc, (64, 62, 80))
    # Brazos.
    by = pecho - 2 * esc
    c.line([(x - 7 * esc, by), (x - 18 * esc, by - 9 * esc)], MADERA[3])
    c.line([(x - 14 * esc, by - 6 * esc), (x - 17 * esc, by - 3 * esc)], MADERA[3])
    c.line([(x + 7 * esc, by), (x + 17 * esc, by - 4 * esc)], MADERA[3])
    c.line([(x + 13 * esc, by - 2 * esc), (x + 15 * esc, by - 7 * esc)], MADERA[3])


def _pino_nevado(c: Capa, x, base, alto, luces=0, nieve=True, pal=None):
    """Abeto con pisos dentados, gorros de nieve y, si se pide, una serie de foquitos."""
    pal = pal or (PINO[2], PINO[3])
    r = c.r
    ancho = max(5, int(alto * 0.44))
    pisos = max(3, min(11, alto // 9))
    c.rect(x - 1, base - max(2, alto // 10), 3, max(2, alto // 10), MADERA[3])
    for i in range(pisos):
        y0 = base - alto + i * (alto * 0.9) / pisos
        y1 = y0 + (alto * 0.9) / pisos * 1.5
        w = ancho * (i + 1.3) / (pisos + 0.5)
        c.poly([(x, y0), (x - w / 2, y1), (x + w / 2, y1)], pal[0])
        c.poly([(x, y0), (x + w / 2, y1), (x + 1, y1)], pal[1])
        for k in range(int(w // 3)):
            c.pix(x - w / 2 + k * 3 + 1, y1, pal[0] if k * 3 < w / 2 else pal[1])
        if nieve:
            yn = y0 + (y1 - y0) * 0.55
            wn = w * 0.62
            c.poly([(x, y0), (x - wn / 2, yn), (x - wn / 4, yn - 1), (x, yn + 1), (x + wn / 2, yn)], NIEVE[0])
            c.poly([(x, y0), (x + wn / 2, yn), (x + 1, yn + 1)], NIEVE[2])
    for k in range(luces):
        t = (k + 0.5) / luces
        py = base - alto + 6 + t * alto * 0.82
        hw = ancho * 0.5 * (py - (base - alto)) / alto
        px = x + (r.random() * 2 - 1) * hw * 0.8
        _foco_color(c, int(px), int(py), FOCOS[k % len(FOCOS)], r=4, fuerza=0.55, alto=1)
    return ancho


def _arbol_navidad(c: Capa, x, base, alto, ancho=None, n_esferas=40, n_focos=60, semilla=3):
    """Gran árbol de Navidad: pisos dentados con volumen, guirnaldas doradas, esferas,
    foquitos que se encienden de noche y estrella en la punta."""
    r = c.r
    ancho = int(ancho or alto * 0.6)
    tr = max(4, ancho // 10)
    c.rect(x - tr // 2, base - alto // 9, tr, alto // 9, MADERA[2])
    c.rect(x + tr // 2 - max(1, tr // 3), base - alto // 9, max(1, tr // 3), alto // 9, MADERA[4])
    f = Capa(c.noche, semilla)
    pisos = max(4, alto // 24)
    copa = alto * 0.9
    paso = copa / pisos
    fondos = []
    for i in range(pisos):
        y0 = base - alto + i * paso * 0.9
        y1 = base - alto + (i + 1) * paso + paso * 0.3
        hw = ancho / 2 * (i + 1.25) / (pisos + 0.25)
        n = max(3, int(hw / 5))
        pts = [(x, y0)]
        for k in range(2 * n + 1):
            u = 1 - k / n                      # 1 (derecha) → -1 (izquierda)
            xx = x + hw * u
            yy = y1 - 4 * (1 - abs(u)) - (0 if k % 2 == 0 else 3 + r.randint(0, 1))
            pts.append((xx, yy))
        f.poly(pts, PINO[1])
        fondos.append(y1 - 4)

    def agujas(px_, py_):
        t = (ruido(px_ * 1.8, py_ * 1.1, 4, semilla + 30, 2) - 0.5) * 0.55
        for yb in fondos[:-1]:
            if 0 <= py_ - yb < 4:  # sombra bajo el piso de arriba
                t += 0.32
        return t

    volumen(f, PINO, t0=0.04, t1=0.86, vert=0.12, textura=agujas, borde=PINO_BORDE)
    c.pegar(f)

    def dentro(px_, py_):
        return all(f.get_a(int(px_ + dx), int(py_ + dy)) for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2)))

    # Guirnaldas doradas en diagonal.
    for i in range(1, pisos):
        yb = fondos[i] - paso * 0.55
        hw = ancho / 2 * (i + 1.25) / (pisos + 0.25)
        pts = _cat(x - hw, yb - paso * 0.2, x + hw, yb + paso * 0.25, 5, int(hw * 2))
        for k, (gx, gy) in enumerate(pts):
            if f.get_a(int(gx), int(gy)):
                c.pix(gx, gy, L(DORADO_L if k % 3 == 0 else DORADO, mix(DORADO, (255, 230, 150), 0.3)))
                c.pix(gx, gy + 1, L(DORADO_S, mix(DORADO_S, nocturno(DORADO_S), 0.4)))
    # Esferas.
    puestas = 0
    for _ in range(n_esferas * 4):
        px_ = x + r.uniform(-ancho / 2, ancho / 2)
        py_ = r.uniform(base - alto + paso, base - alto + copa)
        col = r.choice([ROJO, (226, 180, 60), (70, 120, 210), (220, 220, 236), (176, 60, 150)])
        if puestas < n_esferas and dentro(px_, py_ + 2):
            _esfera(c, int(px_), int(py_), col, 2 if alto > 120 else 1)
            puestas += 1
    # Foquitos.
    puestos = 0
    for _ in range(n_focos * 4):
        px_ = x + r.uniform(-ancho / 2, ancho / 2)
        py_ = r.uniform(base - alto + paso * 0.6, base - alto + copa)
        tono = r.choice(FOCOS + [(255, 236, 170)] * 2)
        if puestos < n_focos and dentro(px_, py_):
            _foco_color(c, int(px_), int(py_), tono, r=5 if alto > 120 else 3, fuerza=0.55, alto=1)
            puestos += 1
    # Estrella.
    R = max(5, alto // 18)
    sy = base - alto - R // 2
    _estrella(c, x, sy, R, L(DORADO, (255, 232, 120)), L(DORADO_S, (240, 190, 80)))
    c.pix(x - 1, sy - 1, L(DORADO_L, (255, 255, 220)))
    c.glow(x, sy, R * 4, (255, 220, 120), 0.6)
    c.glow(x, sy, alto * 0.7, (255, 200, 120), 0.14)
    c.glow(x, base - alto * 0.45, ancho * 0.75, (255, 190, 120), 0.12, ry=alto * 0.55)


def _suelo_nieve(c: Capa, perf, semilla, hasta=AH, osc=0.0, pal=None):
    """Nieve con montoncitos y ondas: claro en las caras que miran a la izquierda."""
    pal = pal or NIEVE[:3]
    for x in range(AW):
        h = int(round(perf[x]))
        for y in range(max(0, h), hasta):
            a = ruido(x - 3, y * 3, 30, semilla, 3)
            b = ruido(x + 3, y * 3, 30, semilla, 3)
            t = 0.16 + (a - b) * 3.2 + (y - h) * 0.0025 + osc
            if y - h < 2:
                t -= 0.3
            c.pix(x, y, paleta_tramada(pal, t, x, y))


def _bruma(c: Capa, y0, y1, col, fuerza, semilla):
    for y in range(y0, y1):
        d = abs(y - (y0 + y1) / 2) / ((y1 - y0) / 2)
        for x in range(AW):
            f = (1 - d * d) * max(0.0, ruido(x, y * 2, 50, semilla, 3) - 0.3) * 1.6
            f = round(min(fuerza, f) * 5) / 5
            if f > 0 and BAYER[y & 3][x & 3] < 15:
                c.velo(x, y, col, f)


# =========================================================================================
# 1. Posada en la Plaza: plaza colonial con el gran árbol, puestos de ponche y piñatas
# =========================================================================================

MUROS = [(236, 184, 72), (214, 82, 92), (92, 150, 204), (238, 140, 82), (126, 196, 160),
         (244, 214, 160), (176, 104, 176)]


def plaza_far(c: Capa):
    r = c.r
    bruma = (196, 206, 230)
    # Cerro con casitas escalonadas y foquitos en las azoteas.
    cerro = [178 - 48 * math.exp(-((x - 90) / 160) ** 2) - 40 * math.exp(-((x - 560) / 150) ** 2)
             + math.sin(x * 0.07) * 2 for x in range(AW)]
    for x in range(AW):
        for y in range(int(cerro[x]), AH):
            c.pix(x, y, paleta_tramada([(150, 160, 150), (130, 140, 136)], ruido(x, y, 12, 4) * 1.2, x, y))
    for fy in range(130, 300, 6):
        x = -r.randint(0, 10)
        while x < AW:
            w = r.randint(7, 13)
            h = r.randint(6, 9)
            muro = mix(r.choice(MUROS), bruma, 0.45)
            cx = min(AW - 1, max(0, x + w // 2))
            prende = [r.random() for _ in range(3)]
            serie = r.random() < 0.3
            if fy - h >= cerro[cx] - 3:
                c.rect(x, fy - h, w, h + 6, muro)
                c.rect(x, fy - h, w, 1, mix(muro, (255, 255, 255), 0.35))
                c.rect(x + w - 2, fy - h + 1, 2, h + 5, mix(muro, (80, 70, 110), 0.22))
                for i, p_ in enumerate(prende):
                    vx = x + 2 + i * 4
                    if vx < x + w - 2:
                        c.rect(vx, fy - h + 3, 1, 2, L(mix((92, 84, 104), bruma, 0.3),
                                                       CALIDA[i] if p_ < 0.55 else (40, 40, 70)))
                if serie:
                    for k in range(0, w, 2):
                        tono = FOCOS[(k // 2 + fy) % len(FOCOS)]
                        c.pix(x + k, fy - h, L(mix(tono, bruma, 0.5), tono))
                        c.glow(x + k + 0.5, fy - h + 0.5, 2.5, tono, 0.4)
            x += w + r.randint(-1, 1)
    # Catedral de dos torres, a la izquierda.
    cx, base = 150, 236
    fach = L(mix((232, 196, 150), bruma, 0.3), encendido(mix((232, 196, 150), bruma, 0.3), t=0.45))
    mold = L(mix(CANTERA, bruma, 0.2), encendido(mix(CANTERA, bruma, 0.2), t=0.35))
    som = L(mix((190, 150, 120), bruma, 0.3), encendido(mix((150, 120, 110), bruma, 0.3), t=0.3))
    c.rect(cx - 40, base - 56, 80, 56, fach)
    c.poly([(cx - 22, base - 56), (cx, base - 70), (cx + 22, base - 56)], fach)
    for tx in (cx - 46, cx + 30):
        c.rect(tx, base - 92, 16, 92, fach)
        c.rect(tx + 11, base - 92, 5, 92, som)
        c.rect(tx - 1, base - 94, 18, 2, mold)
        c.rect(tx + 2, base - 108, 12, 14, fach)
        c.rect(tx + 10, base - 108, 4, 14, som)
        c.rect(tx + 5, base - 106, 5, 9, L((80, 70, 80), (255, 214, 140)))
        c.rect(tx + 1, base - 110, 14, 2, mold)
        c.ell(tx + 3, base - 120, tx + 13, base - 108, mold)
        c.rect(tx + 7, base - 126, 2, 6, mold)
        c.rect(tx + 5, base - 124, 6, 1, mold)
        c.rect(tx + 5, base - 84, 5, 10, L((80, 70, 80), (255, 206, 130)))
        # Foquitos que bajan por las aristas de la torre.
        for k in range(0, 92, 4):
            tono = FOCOS[(k // 4) % len(FOCOS)]
            c.pix(tx, base - 92 + k, L(None, tono))
            c.pix(tx + 15, base - 92 + k, L(None, tono))
        c.glow(tx + 8, base - 100, 18, (255, 210, 130), 0.3)
    c.rect(cx - 10, base - 30, 20, 30, mold)
    c.rect(cx - 6, base - 24, 12, 24, L((96, 70, 60), (255, 196, 110)))
    c.ell(cx - 6, base - 30, cx + 5, base - 18, L((96, 70, 60), (255, 196, 110)))
    c.ell(cx - 5, base - 50, cx + 4, base - 41, L((90, 120, 160), (255, 220, 150)))
    c.glow(cx, base - 40, 60, (255, 196, 110), 0.22)
    # Bruma baja entre el cerro y la plaza.
    _bruma(c, 222, 262, L((232, 236, 248), (150, 160, 210)), 0.5, 77)


def _portal(c: Capa, x, w, top, base, muro, semilla):
    """Casona con portales: arcos en la planta baja, balcones con guirnaldas y foquitos en la cornisa."""
    r = c.r
    sombra = mix(muro, (60, 40, 70), 0.28)
    c.rect(x, top, w, base - top, muro)
    for y in range(top + 4, base):
        for xx in range(x, x + w):
            if ruido(xx, y, 7, semilla, 2) > 0.68:
                c.pix(xx, y, mix(muro, (255, 255, 255), 0.12))
    c.rect(x + w - 4, top + 4, 4, base - top - 4, sombra)
    c.rect(x - 1, top, w + 2, 4, CANTERA)
    c.rect(x - 1, top + 4, w + 2, 1, sombra)
    # Pretil con remates.
    for px_ in range(x + 2, x + w - 2, 12):
        c.rect(px_, top - 6, 4, 6, CANTERA)
        c.rect(px_ + 1, top - 8, 2, 2, CANTERA)
    n = max(2, w // 22)
    paso = w / n
    # Planta baja: arcada con locales iluminados.
    c.rect(x, base - 36, w, 2, CANTERA)
    for i in range(n):
        ax = int(x + i * paso + paso / 2)
        prende = r.random() < 0.8
        tono = r.choice(CALIDA)
        c.rect(ax - 8, base - 24, 16, 24, L((70, 50, 52), tono if prende else (60, 44, 50)))
        c.ell(ax - 8, base - 32, ax + 7, base - 16, L((70, 50, 52), tono if prende else (60, 44, 50)))
        c.rect(ax - 8, base - 8, 16, 8, L((96, 72, 64), mix(tono, (120, 70, 40), 0.5)))
        c.rect(ax - 10, base - 34, 2, 34, CANTERA)
        c.rect(ax + 8, base - 34, 2, 34, mix(CANTERA, (120, 90, 80), 0.3))
        if prende:
            c.glow(ax, base - 14, 18, tono, 0.35)
    # Piso alto: ventanas con balcón y guirnalda con moño rojo.
    wy = top + 16
    for i in range(n):
        ax = int(x + i * paso + paso / 2)
        prende = r.random() < 0.7
        tono = r.choice(CALIDA)
        c.rect(ax - 5, wy - 4, 11, 22, CANTERA)
        c.rect(ax - 4, wy - 2, 9, 19, L((56, 62, 92), tono if prende else (36, 36, 64)))
        c.rect(ax, wy - 2, 1, 19, L((80, 80, 110), (200, 140, 80)))
        c.rect(ax - 7, wy + 14, 15, 1, (40, 36, 44))
        for bx in range(ax - 7, ax + 8, 2):
            c.rect(bx, wy + 14, 1, 5, (40, 36, 44))
        c.rect(ax - 7, wy + 19, 15, 1, (40, 36, 44))
        for k, (gx, gy) in enumerate(_cat(ax - 8, wy + 14, ax + 8, wy + 14, 4, 16)):
            c.rect(gx, gy, 1, 2, VERDE if k % 2 else VERDE_S)
        c.pix(ax - 3, wy + 17, L(ROJO_L, (255, 120, 100)))
        c.pix(ax + 3, wy + 17, L((240, 200, 80), (255, 230, 140)))
        _moño(c, ax, wy + 14)
        if prende:
            c.glow(ax, wy + 6, 10, tono, 0.28)
    # Foquitos en la cornisa.
    for k in range(x + 1, x + w - 1, 4):
        _foco_color(c, k, top + 5, FOCOS[(k // 4) % len(FOCOS)], r=3, fuerza=0.5, alto=1)


def _puesto(c: Capa, x, base, toldo, producto):
    """Puesto de ponche o buñuelos: toldo de rayas con holanes, mostrador, ollas y vendedor."""
    w = 40
    c.rect(x, base - 40, 2, 40, MADERA[3])
    c.rect(x + w - 2, base - 40, 2, 40, MADERA[3])
    # Vendedor detrás del mostrador.
    _persona(c, x + 26, base - 6, (150, 70, 110), alto=20, piel=PIEL[1], gorro=None, bufanda=None,
             pelo=(30, 26, 30))
    c.rect(x - 2, base - 20, w + 4, 20, MADERA[1])
    c.rect(x - 2, base - 20, w + 4, 2, MADERA[0])
    for k in range(x, x + w + 2, 6):
        c.rect(k, base - 17, 1, 17, MADERA[3])
    c.rect(x + w - 2, base - 18, 4, 18, MADERA[3])
    if producto == "ponche":
        c.ell(x + 2, base - 30, x + 20, base - 18, (176, 92, 56))
        c.rect(x + 3, base - 28, 16, 2, (214, 120, 80))
        c.ell(x + 4, base - 30, x + 18, base - 26, L((200, 110, 60), (230, 140, 70)))
        for k in range(3):  # vapor
            c.pix(x + 7 + k * 4, base - 33 - (k % 2), (236, 236, 240))
            c.pix(x + 8 + k * 4, base - 35 - (k % 2), (236, 236, 240))
        for j in range(3):
            c.rect(x + 24 + j * 4, base - 24, 3, 4, (176, 92, 56))
    else:
        for j in range(4):
            c.ell(x + 2 + j * 7, base - 25, x + 9 + j * 7, base - 21, (226, 176, 96))
            c.pix(x + 4 + j * 7, base - 24, (246, 220, 150))
        c.rect(x + 2, base - 21, 28, 1, (240, 240, 240))
    # Toldo de rayas con holanes.
    for k in range(0, w + 8, 4):
        col = toldo if (k // 4) % 2 == 0 else (244, 240, 232)
        c.poly([(x - 4 + k, base - 52), (x + k, base - 52), (x + k + 1, base - 42), (x - 4 + k + 1, base - 42)], col)
        c.ell(x - 4 + k, base - 44, x + k, base - 40, col)
    c.rect(x - 4, base - 53, w + 8, 1, mix(toldo, (40, 20, 30), 0.4))
    # Foquitos colgando del toldo.
    for k in range(2, w, 6):
        _foco_color(c, x + k, base - 39, (255, 226, 150), r=6, fuerza=0.5)
    c.glow(x + w // 2, base - 26, 30, (255, 200, 120), 0.3)


def plaza_mid(c: Capa):
    r = c.r
    base = 292
    # Piso de la plaza (cantera).
    for y in range(base - 2, 322):
        for x in range(AW):
            fila = (y - base) // 6
            junta = (y - base) % 6 == 0 or (x + fila * 9) % 22 == 0
            t = 0.15 + ruido(x, y, 9, 5, 2) * 0.4 + (0.45 if junta else 0)
            c.pix(x, y, paleta_tramada([(222, 200, 176), (198, 176, 156), (166, 146, 134), (132, 116, 112)], t, x, y))
    # Casonas con portales a los lados.
    _portal(c, -6, 116, 196, base, (196, 72, 84), 11)
    _portal(c, 108, 104, 210, base, (236, 186, 80), 12)
    _portal(c, 428, 108, 206, base, (92, 150, 204), 13)
    _portal(c, 534, 112, 192, base, (126, 190, 150), 14)
    # Gran árbol al centro con regalos al pie.
    _arbol_navidad(c, 320, base, 196, ancho=118, n_esferas=46, n_focos=80)
    for gx, gw, gh, col, lis in ((276, 12, 10, (70, 120, 210), DORADO), (290, 10, 7, ROJO, (250, 250, 250)),
                                 (344, 14, 9, (80, 170, 110), ROJO), (360, 9, 12, (176, 60, 150), DORADO_L),
                                 (300, 8, 6, (240, 200, 80), ROJO), (332, 10, 8, (240, 240, 244), ROJO)):
        _regalo(c, gx, base + 1, gw, gh, col, lis)
    # Puestos de ponche y buñuelos.
    _puesto(c, 212, base + 2, (210, 50, 60), "ponche")
    _puesto(c, 390, base + 2, (52, 132, 80), "bunuelos")
    # Paseantes.
    gente = [(62, (70, 90, 160), ROJO), (88, (200, 90, 60), None), (166, (90, 150, 120), (240, 220, 90)),
             (196, (230, 200, 90), None), (264, (140, 80, 150), (250, 250, 250)), (382, (60, 120, 170), ROJO),
             (452, (200, 70, 90), (90, 160, 110)), (478, (120, 110, 160), None), (560, (220, 150, 70), ROJO),
             (604, (80, 90, 120), (240, 220, 90))]
    for i, (gx, ropa, buf) in enumerate(gente):
        gy = base + 4 + (i * 7) % 12
        _persona(c, gx, gy, ropa, alto=r.choice([15, 16, 17]), piel=r.choice(PIEL),
                 gorro=ROJO if i % 4 == 1 else None, bufanda=buf, flip=1 if i % 2 else -1)
    # Niño y niña chiquitos con su farolito de posada.
    for kx in (240, 418):
        _persona(c, kx, base + 14, (240, 200, 90), alto=11, piel=PIEL[1], bufanda=ROJO)
        c.rect(kx + 4, base + 1, 1, 5, (60, 50, 50))
        c.rect(kx + 3, base + 5, 3, 3, L((240, 200, 110), (255, 220, 140)))
        c.glow(kx + 4, base + 6, 10, (255, 210, 120), 0.5)


def plaza_near(c: Capa):
    r = c.r
    # Losas grandes del frente.
    suelo = 322
    for y in range(suelo, AH):
        fila = (y - suelo) // 9
        for x in range(AW):
            junta = (y - suelo) % 9 == 0 or (x + fila * 17) % 34 == 0
            t = 0.2 + ruido(x, y, 10, 6, 2) * 0.4 + (0.45 if junta else 0) + (y - suelo) * 0.004
            c.pix(x, y, paleta_tramada([(196, 176, 158), (170, 150, 138), (140, 124, 118), (108, 96, 98)], t, x, y))
    c.rect(0, suelo, AW, 1, (226, 206, 186))
    # Jardineras de nochebuenas en las esquinas.
    _maceta_nochebuenas(c, 40, 352, 56, 4)
    _maceta_nochebuenas(c, 98, 358, 40, 3)
    _maceta_nochebuenas(c, 548, 358, 44, 3)
    _maceta_nochebuenas(c, 606, 352, 60, 4)
    # Farol de hierro con dos brazos y corona.
    fx = 150
    hierro = (40, 38, 48)
    c.rect(fx - 4, 344, 10, 8, hierro)
    c.rect(fx - 1, 200, 4, 146, hierro)
    c.rect(fx, 200, 1, 146, (80, 78, 96))
    c.rect(fx - 3, 300, 8, 3, hierro)
    for lado in (-1, 1):
        c.line([(fx + 1, 214), (fx + 1 + lado * 14, 206), (fx + 1 + lado * 18, 212)], hierro, w=2)
        lx = fx + 1 + lado * 18
        c.poly([(lx - 6, 214), (lx + 6, 214), (lx + 4, 210), (lx - 4, 210)], hierro)
        c.rect(lx - 5, 214, 11, 14, L((190, 200, 200), (255, 226, 150)))
        c.rect(lx, 214, 1, 14, hierro)
        c.rect(lx - 6, 228, 13, 2, hierro)
        c.glow(lx, 221, 46, (255, 206, 120), 0.5)
    _corona(c, fx + 1, 246, 8)
    # Niña con luz de bengala.
    nx, ny = 196, 346
    _persona(c, nx, ny, (90, 160, 200), alto=22, piel=PIEL[0], gorro=ROJO, bufanda=(250, 250, 250), pelo=(110, 60, 40))
    c.line([(nx + 5, ny - 13), (nx + 11, ny - 22)], (150, 150, 150))
    bx, by = nx + 11, ny - 22
    for a in range(0, 360, 30):
        t = math.radians(a)
        largo = 4 + (a // 30) % 3 * 2
        c.line([(bx, by), (bx + math.cos(t) * largo, by + math.sin(t) * largo)], L((255, 236, 170), (255, 246, 200)))
    c.pix(bx, by, (255, 255, 255))
    c.glow(bx, by, 26, (255, 220, 140), 0.6)
    # Banca de hierro y cantera.
    bx0 = 452
    c.rect(bx0, 330, 56, 4, MADERA[1])
    c.rect(bx0, 316, 56, 3, MADERA[1])
    c.rect(bx0, 322, 56, 3, MADERA[1])
    c.rect(bx0, 330, 56, 1, MADERA[0])
    for lx in (bx0 + 2, bx0 + 50):
        c.rect(lx, 314, 4, 30, hierro)
    c.line([(bx0 + 2, 344), (bx0 - 2, 348)], hierro, w=2)
    c.line([(bx0 + 54, 344), (bx0 + 58, 348)], hierro, w=2)
    # Taza de ponche y cobija olvidadas en la banca.
    c.rect(bx0 + 10, 324, 5, 6, (176, 92, 56))
    c.rect(bx0 + 15, 326, 1, 2, (176, 92, 56))
    c.pix(bx0 + 12, 322, (236, 236, 240))
    for k in range(18):
        c.rect(bx0 + 28 + k, 327 + (k % 4 == 0), 1, 3, ROJO if (k // 3) % 2 else (250, 240, 220))
    # Serie de foquitos y piñatas cruzando la plaza (marco de arriba).
    _serie(c, 0, 34, AW, 30, 40, paso=9, r=6)
    pts = _cat(0, 6, AW, 4, 36, 64)
    for a, b in zip(pts, pts[1:]):
        c.line([a, b], (60, 50, 60))
    for i, (px_, R, cuerpo, cols) in enumerate(((60, 6, (240, 200, 70), [(236, 60, 130), (250, 150, 40), (60, 150, 230)]),
                                                (180, 5, (236, 60, 130), [(250, 214, 60), (70, 190, 120), (160, 90, 220)]),
                                                (462, 5, (60, 150, 230), [(250, 150, 40), (236, 60, 130), (250, 214, 60)]),
                                                (584, 7, (250, 150, 40), [(160, 90, 220), (70, 190, 120), (240, 80, 70)]))):
        k = int(px_ / AW * 64)
        ax, ay = pts[k]
        cuelga = 14 + i % 2 * 8
        c.line([(ax, ay), (ax, ay + cuelga)], (90, 80, 80))
        _pinata(c, int(ax), int(ay + cuelga + R * 2), R, cuerpo, cols)


# =========================================================================================
# 2. Cabaña en el Bosque: cabaña de troncos nevada, muñeco de nieve, trineo y venado
# =========================================================================================

def cabana_far(c: Capa):
    r = c.r
    bruma = (200, 214, 238)
    roca = [(156, 166, 196), (124, 134, 168), (94, 104, 142), (68, 76, 112)]
    montana(c, [(96, 104, 150), (250, 132, 120), (430, 92, 170), (600, 128, 130)], 270, roca,
            [NIEVE[0], NIEVE[1], NIEVE[2], (140, 160, 204)], bruma=bruma, linea_nieve=0.5, bruma_alto=90,
            semilla=410)
    # Bosque lejano en hileras, más claro cuanto más lejos.
    for fila, (y0, alto, t) in enumerate(((246, 22, 0.55), (262, 28, 0.35), (280, 34, 0.15))):
        pal = (mix(PINO[3], bruma, t), mix(PINO[4], bruma, t))
        x = -r.randint(0, 8)
        while x < AW + 10:
            a = alto + r.randint(-6, 6)
            _pino_nevado(c, x, y0 + r.randint(0, 6) + a // 2, a, pal=pal)
            x += r.randint(7, 13)
        c.rect(0, y0 + alto // 2 + 4, AW, AH, mix(NIEVE[2], bruma, t))
    for y in range(300, AH):
        for x in range(AW):
            c.pix(x, y, paleta_tramada([NIEVE[1], NIEVE[2]], 0.3 + ruido(x, y * 3, 30, 412) * 0.6, x, y))
    # Casitas con humo y ventanas en la ladera de enfrente.
    for hx in (40, 540, 600):
        c.rect(hx, 286, 14, 8, (150, 118, 100))
        c.poly([(hx - 2, 287), (hx + 7, 280), (hx + 16, 287)], NIEVE[0])
        c.rect(hx + 3, 289, 2, 2, L((90, 90, 110), (255, 210, 140)))
        c.rect(hx + 9, 289, 2, 2, L((90, 90, 110), (255, 200, 120)))
        c.glow(hx + 7, 290, 10, (255, 200, 120), 0.35)
    _bruma(c, 250, 300, L((236, 242, 252), (150, 166, 214)), 0.55, 413)


def _cabana(c: Capa, cx, base):
    r = c.r
    w = 128
    x0, x1 = cx - w // 2, cx + w // 2
    top = base - 46
    pico = top - 46

    def tronco(x, y, dy, oscuro=0.0):
        t = (0.08, 0.2, 0.34, 0.52, 0.86)[dy] + (ruido(x * 0.35, y, 7, 5) - 0.5) * 0.35 + oscuro
        return paleta_tramada(MADERA, t, x, y)

    # Muros de troncos (con el lado derecho en sombra).
    for y in range(top, base, 5):
        for x in range(x0, x1):
            for dy in range(min(5, base - y)):
                c.pix(x, y + dy, tronco(x, y + dy, dy, 0.18 if x > x1 - 14 else 0.0))
        for ex in (x0 - 4, x1):
            c.ell(ex, y, ex + 4, y + 4, MADERA[1])
            c.pix(ex + 2, y + 2, MADERA[3])
            c.pix(ex + 1, y + 1, MADERA[0])
    # Hastial de troncos.
    for y in range(pico, top):
        half = (y - pico) / (top - pico) * (w / 2)
        dy = (y - pico) % 5
        for x in range(int(cx - half), int(cx + half) + 1):
            c.pix(x, y, tronco(x, y, dy, 0.1))
    # Ventanita redonda del tapanco.
    c.ell(cx - 7, top - 24, cx + 7, top - 10, MADERA[3])
    c.ell(cx - 5, top - 22, cx + 5, top - 12, L((90, 110, 150), (255, 206, 130)))
    c.rect(cx, top - 22, 1, 11, MADERA[3])
    c.rect(cx - 5, top - 17, 11, 1, MADERA[3])
    c.glow(cx, top - 17, 14, (255, 200, 120), 0.35)
    # Chimenea de piedra con humo.
    chx = cx + 34
    for y in range(pico - 18, top + 4):
        for x in range(chx, chx + 14):
            piedra = ((x - chx + (y // 4) * 3) % 7 == 0) or y % 4 == 0
            t = 0.2 + ruido(x, y, 4, 9) * 0.4 + (0.4 if piedra else 0) + (0.2 if x > chx + 9 else 0)
            c.pix(x, y, paleta_tramada(PIEDRA, t, x, y))
    c.rect(chx - 2, pico - 22, 18, 4, NIEVE[1])
    c.rect(chx - 2, pico - 22, 18, 1, NIEVE[0])
    c.rect(chx + 10, pico - 20, 6, 2, NIEVE[2])
    _humo(c, [(chx + 7 + math.sin(i * 0.7) * 3 + i * 1.5, pico - 28 - i * 7, 3 + i * 0.7) for i in range(11)])
    # Techo de dos aguas: vigas y nieve gruesa con carámbanos.
    alero = 16
    for lado in (-1, 1):
        xa, ya = cx, pico - 6
        xb, yb = cx + lado * (w / 2 + alero), top + 10
        c.line([(xa, ya + 3), (xb, yb + 3)], MADERA[4], w=4)
        c.line([(xa, ya + 1), (xb, yb + 1)], MADERA[2], w=2)
        n = int(abs(xb - xa))
        for i in range(n + 1):
            x = xa + lado * i
            y = ya + (yb - ya) * i / n
            grosor = 6 + int(ruido(x, 0, 6, 21) * 4)
            for k in range(grosor):
                t = 0.1 + k / grosor * 0.6 + (0.3 if lado > 0 else 0)
                c.pix(x, y - k + 1, paleta_tramada(NIEVE[:4], t, int(x), int(y - k)))
            c.pix(x, y - grosor + 1, NIEVE[0])
            if i % 5 == 2 and i > 8:
                largo = r.randint(2, 7)
                for k in range(largo):
                    c.pix(x, y + 4 + k, L((206, 232, 250) if k < largo - 1 else (240, 250, 255), (120, 150, 200)))
        # Serie de foquitos bajo el alero.
        for i in range(6, n, 7):
            x = xa + lado * i
            y = ya + (yb - ya) * i / n + 5
            _foco_color(c, int(x), int(y), FOCOS[(i // 7 + (lado > 0)) % len(FOCOS)], r=5, fuerza=0.55)
    # Puerta con corona y farol.
    c.rect(cx - 10, base - 32, 20, 32, MADERA[3])
    c.rect(cx - 9, base - 31, 18, 31, (140, 60, 50))
    for k in range(cx - 8, cx + 9, 4):
        c.rect(k, base - 31, 1, 31, (110, 44, 42))
    c.pix(cx + 6, base - 15, DORADO)
    _corona(c, cx, base - 22, 5)
    c.rect(cx - 13, base - 34, 26, 2, MADERA[4])
    for lx in (cx - 18, cx + 15):
        c.rect(lx, base - 30, 3, 6, (40, 38, 48))
        c.rect(lx, base - 28, 3, 4, L((200, 200, 190), (255, 224, 140)))
        c.glow(lx + 1, base - 26, 20, (255, 206, 120), 0.5)
    # Ventanas con cortinas, jardinera nevada y luz cálida.
    for vx in (cx - 50, cx + 22):
        c.rect(vx - 2, base - 36, 32, 24, MADERA[4])
        c.rect(vx, base - 34, 28, 20, L((80, 100, 140), (255, 200, 120)))
        c.rect(vx, base - 34, 28, 6, L((110, 130, 170), (255, 220, 150)))
        c.rect(vx, base - 34, 4, 20, L((200, 70, 70), (210, 90, 70)))
        c.rect(vx + 24, base - 34, 4, 20, L((200, 70, 70), (210, 90, 70)))
        c.rect(vx + 13, base - 34, 2, 20, MADERA[4])
        c.rect(vx, base - 25, 28, 2, MADERA[4])
        c.rect(vx - 3, base - 12, 34, 4, MADERA[2])
        c.rect(vx - 3, base - 14, 34, 2, NIEVE[0])
        c.pix(vx + 6, base - 20, L(None, (255, 120, 90)))
        c.glow(vx + 14, base - 24, 30, (255, 190, 110), 0.45)
        _moño(c, vx + 14, base - 38)
    # Escalón y nieve amontonada contra los muros.
    c.rect(cx - 14, base - 2, 28, 3, PIEDRA[2])
    for x in range(x0 - 6, x1 + 6):
        h = 3 + int(ruido(x, 0, 8, 31) * 5)
        if cx - 14 <= x <= cx + 14:
            continue
        for k in range(h):
            c.pix(x, base - k, paleta_tramada(NIEVE[:3], 0.2 + k / h * 0.3 + (0.3 if x > x1 - 14 else 0), x, base - k))


def _trineo(c: Capa, x, base):
    rojo = [ROJO_L, ROJO, ROJO_S]
    # Patines curvos.
    c.line([(x, base), (x + 46, base)], DORADO_S, w=2)
    c.line([(x + 46, base), (x + 52, base - 4), (x + 50, base - 9), (x + 46, base - 8)], DORADO_S, w=2)
    for px_ in (x + 8, x + 22, x + 36):
        c.rect(px_, base - 8, 2, 8, DORADO_S)
    # Caja con respaldo curvo.
    for y in range(base - 22, base - 7):
        for xx in range(x + 2, x + 46):
            if y < base - 16 and xx > x + 14:
                continue
            c.pix(xx, y, paleta_tramada(rojo, 0.2 + (xx - x) / 60 + (y - base + 22) / 30, xx, y))
    c.ell(x - 2, base - 30, x + 12, base - 16, ROJO)
    c.ell(x + 2, base - 26, x + 10, base - 18, ROJO_S)
    c.rect(x + 2, base - 9, 44, 2, DORADO)
    c.rect(x + 14, base - 17, 32, 1, DORADO)
    # Regalos apilados.
    _regalo(c, x + 16, base - 16, 12, 11, (70, 120, 210), DORADO_L)
    _regalo(c, x + 29, base - 16, 10, 8, (80, 170, 110), ROJO)
    _regalo(c, x + 21, base - 27, 9, 7, (240, 200, 80), ROJO)
    _regalo(c, x + 36, base - 16, 8, 13, (176, 60, 150), (250, 250, 250))


def _venado(c: Capa, x, base, flip=-1):
    def pt(px_, py_):
        return (x + px_ * flip, base + py_)
    luz, med, osc, panza = (190, 140, 96), (158, 110, 74), (112, 76, 54), (236, 220, 196)
    c.line([pt(-12, -14), pt(-13, 0)], osc, w=2)
    c.line([pt(10, -14), pt(11, 0)], osc, w=2)
    c.poly([pt(-16, -24), pt(-6, -27), pt(10, -26), pt(16, -24), pt(15, -15), pt(10, -12), pt(-12, -12), pt(-17, -17)], med)
    c.line([pt(-14, -25), pt(10, -27)], luz)
    c.poly([pt(-10, -13), pt(8, -13), pt(6, -11), pt(-8, -11)], panza)
    c.line([pt(-10, -13), pt(-9, 0)], med, w=2)
    c.line([pt(12, -14), pt(14, 0)], med, w=2)
    c.poly([pt(12, -24), pt(17, -36), pt(21, -37), pt(18, -24)], med)
    c.poly([pt(17, -38), pt(25, -36), pt(26, -33), pt(18, -33)], med)
    c.pix(*pt(26, -34), (40, 30, 30))
    c.pix(*pt(21, -36), (30, 24, 24))
    c.poly([pt(16, -38), pt(13, -41), pt(16, -40)], osc)
    for lado in (0, 1):
        bx, by = pt(18 + lado * 2, -39)
        c.line([(bx, by), (bx - 3 * flip, by - 9)], (226, 206, 170))
        c.line([(bx - 1 * flip, by - 4), (bx - 6 * flip, by - 6)], (226, 206, 170))
        c.line([(bx - 2 * flip, by - 7), (bx + 1 * flip, by - 11)], (226, 206, 170))
    c.rect(*pt(-17, -22), 2, 3, panza)
    for k in range(4):
        c.pix(*pt(-6 + k * 4, -21 + (k % 2)), panza)


def cabana_mid(c: Capa):
    r = c.r
    perf = suave(perfil(r, 284, 6, 0.5), 6)
    _suelo_nieve(c, perf, 51)
    # Pinos decorados y sin decorar alrededor del claro.
    for px_, alto, luces in ((26, 120, 0), (66, 96, 0), (110, 70, 0), (556, 104, 0), (604, 132, 0), (636, 90, 0)):
        _pino_nevado(c, px_, int(perf[min(AW - 1, px_)]) + 4, alto, luces=luces)
    _pino_nevado(c, 418, int(perf[418]) + 4, 92, luces=22)
    for gx, gw, gh, col, lis in ((402, 9, 7, ROJO, DORADO_L), (430, 11, 8, (70, 120, 210), (250, 250, 250))):
        _regalo(c, gx, int(perf[418]) + 4, gw, gh, col, lis)
    _cabana(c, 270, int(perf[270]) + 2)
    # Leña apilada bajo un tejadillo.
    lx, lb = 162, int(perf[170]) + 2
    for fila in range(4):
        for k in range(6 - fila % 2):
            ex = lx + k * 5 + (fila % 2) * 2
            ey = lb - 5 - fila * 5
            c.ell(ex, ey, ex + 4, ey + 4, MADERA[1])
            c.pix(ex + 2, ey + 2, MADERA[3])
            c.pix(ex + 1, ey + 1, MADERA[0])
    c.rect(lx - 2, lb - 24, 34, 2, MADERA[3])
    c.rect(lx - 2, lb - 27, 34, 3, NIEVE[0])
    # Muñeco de nieve, trineo y venado.
    _monito_nieve(c, 112, int(perf[112]) + 6, 1.0)
    _trineo(c, 448, int(perf[470]) + 4)
    _venado(c, 520, int(perf[520]) + 4)
    # Huellas del camino que baja de la puerta.
    for k in range(14):
        hx = 270 + int(math.sin(k * 0.5) * 6) + (2 if k % 2 else -2)
        hy = int(perf[270]) + 6 + k * 5
        c.rect(hx, hy, 2, 1, NIEVE[3])
        c.pix(hx, hy + 1, NIEVE[2])


def cabana_near(c: Capa):
    r = c.r
    perf = suave(perfil(r, 334, 10, 0.55), 4)
    _suelo_nieve(c, perf, 61, osc=0.05)
    # Cerca de troncos con nieve encima.
    postes = list(range(150, 520, 52))
    for i, px_ in enumerate(postes):
        b = int(perf[px_]) + 6
        c.rect(px_, b - 30, 5, 30, MADERA[2])
        c.rect(px_ + 3, b - 30, 2, 30, MADERA[3])
        c.rect(px_ - 1, b - 33, 7, 3, NIEVE[0])
        if i + 1 < len(postes):
            nx = postes[i + 1]
            nb = int(perf[nx]) + 6
            for ry in (22, 12):
                c.line([(px_ + 4, b - ry), (nx, nb - ry)], MADERA[1], w=3)
                c.line([(px_ + 4, b - ry - 1), (nx, nb - ry - 1)], MADERA[0])
                c.line([(px_ + 4, b - ry - 2), (nx, nb - ry - 2)], NIEVE[0])
    # Cardenal rojo en la cerca.
    gx = postes[2] + 20
    gy = int(perf[gx]) + 6 - 25
    c.ell(gx - 4, gy - 6, gx + 4, gy, ROJO)
    c.poly([(gx + 1, gy - 7), (gx + 3, gy - 11), (gx + 4, gy - 6)], ROJO)
    c.rect(gx + 4, gy - 5, 2, 2, (250, 170, 60))
    c.pix(gx + 3, gy - 6, (30, 20, 20))
    c.line([(gx - 4, gy - 3), (gx - 9, gy - 1)], ROJO_S, w=2)
    c.rect(gx - 2, gy - 4, 4, 2, ROJO_S)
    # Farol en su poste con la base nevada.
    fx = 520
    fb = int(perf[fx]) + 8
    c.rect(fx, fb - 70, 3, 70, (40, 38, 48))
    c.rect(fx - 5, fb - 82, 13, 12, L((200, 206, 206), (255, 220, 140)))
    c.rect(fx - 6, fb - 84, 15, 2, (40, 38, 48))
    c.poly([(fx - 6, fb - 84), (fx + 1, fb - 90), (fx + 8, fb - 84)], (40, 38, 48))
    c.rect(fx - 6, fb - 91, 15, 2, NIEVE[0])
    c.rect(fx - 6, fb - 70, 15, 2, (40, 38, 48))
    c.rect(fx + 1, fb - 82, 1, 12, (40, 38, 48))
    _moño(c, fx + 1, fb - 66)
    c.glow(fx + 1, fb - 76, 50, (255, 206, 120), 0.5)
    # Pinos grandes nevados enmarcando.
    _pino_nevado(c, 18, AH + 30, 340)
    _pino_nevado(c, 626, AH + 26, 300)


# =========================================================================================
# 3. Tren Navideño: tren de vapor con foquitos cruzando el viaducto sobre el pueblo nevado
# =========================================================================================

def tren_far(c: Capa):
    r = c.r
    bruma = (196, 208, 236)
    roca = [(160, 166, 196), (128, 134, 170), (98, 104, 144), (72, 78, 116)]
    montana(c, [(70, 110, 140), (230, 76, 170), (410, 118, 130), (570, 84, 160)], 262, roca,
            [NIEVE[0], NIEVE[1], NIEVE[2], (140, 160, 204)], bruma=bruma, linea_nieve=0.44, bruma_alto=96,
            semilla=520)
    loma = suave(perfil(r, 250, 8, 0.5), 4)
    for x in range(AW):
        for y in range(int(loma[x]), AH):
            c.pix(x, y, paleta_tramada([mix(NIEVE[1], bruma, 0.3), mix(NIEVE[2], bruma, 0.3)],
                                       0.3 + ruido(x, y * 3, 30, 521) * 0.6, x, y))
    # Bosque del valle.
    for fila, (y0, alto, t) in enumerate(((256, 20, 0.5), (276, 26, 0.3), (300, 30, 0.12))):
        pal = (mix(PINO[3], bruma, t), mix(PINO[4], bruma, t))
        x = -r.randint(0, 8)
        while x < AW + 10:
            a = alto + r.randint(-5, 5)
            _pino_nevado(c, x, y0 + r.randint(0, 8) + a // 2, a, pal=pal)
            x += r.randint(8, 16)
    for y in range(318, AH):
        for x in range(AW):
            c.pix(x, y, paleta_tramada([NIEVE[1], NIEVE[2], NIEVE[3]], 0.2 + ruido(x, y * 3, 26, 522) * 0.7, x, y))
    _bruma(c, 240, 300, L((236, 242, 252), (150, 166, 214)), 0.5, 523)


def _vagon(c: Capa, x, yd, w, cuerpo, franja):
    r = c.r
    alto = 30
    top = yd - 10 - alto
    pal = [mix(cuerpo, (255, 255, 255), 0.25), cuerpo, mix(cuerpo, (30, 10, 40), 0.35)]
    for y in range(top, yd - 10):
        for xx in range(x, x + w):
            c.pix(xx, y, paleta_tramada(pal, 0.2 + (y - top) / alto * 0.9, xx, y))
    c.rect(x, yd - 16, w, 2, franja)
    c.rect(x, top + 4, w, 1, franja)
    # Techo redondeado con nieve.
    c.rect(x - 2, top - 3, w + 4, 3, (60, 56, 70))
    c.rect(x + 2, top - 6, w - 4, 3, (74, 70, 86))
    c.rect(x + 3, top - 8, w - 6, 2, NIEVE[0])
    c.rect(x + 1, top - 5, w - 2, 1, NIEVE[1])
    for k in range(x + 5, x + w - 5, 9):
        c.rect(k, top - 7, r.randint(2, 5), 2, NIEVE[2])
    # Ventanas iluminadas con siluetas de pasajeros.
    for wx in range(x + 6, x + w - 10, 12):
        prende = r.random() < 0.9
        tono = r.choice(CALIDA)
        pasajero = r.random() < 0.5
        c.rect(wx - 1, top + 7, 10, 12, franja)
        c.rect(wx, top + 8, 8, 10, L((110, 140, 176), tono if prende else (40, 46, 70)))
        c.rect(wx, top + 8, 8, 2, L((170, 196, 220), mix(tono, (255, 255, 255), 0.3) if prende else (40, 46, 70)))
        if pasajero:
            c.rect(wx + 3, top + 12, 3, 3, L((80, 80, 100), (120, 70, 50)))
            c.rect(wx + 2, top + 15, 5, 3, L((80, 80, 100), (120, 70, 50)))
        if prende:
            c.glow(wx + 4, top + 13, 14, tono, 0.4)
    # Serie de foquitos en el borde del techo.
    for k in range(x + 2, x + w - 1, 5):
        _foco_color(c, k, top - 1, FOCOS[(k // 5) % len(FOCOS)], r=4, fuerza=0.55, alto=1)
    # Bogies.
    for bx in (x + 14, x + w - 14):
        c.rect(bx - 10, yd - 10, 20, 4, (40, 38, 48))
        for wx in (bx - 6, bx + 6):
            c.ell(wx - 4, yd - 9, wx + 4, yd - 1, (60, 56, 64))
            c.pix(wx, yd - 5, (150, 150, 160))
    c.rect(x + w, yd - 16, 6, 3, (40, 38, 48))


def _humo(c: Capa, bocanadas):
    """Humo en pixel art: cada bocanada con cara clara arriba a la izquierda y sombra abajo;
    las últimas se rompen en jirones tramados."""
    r = c.r
    pts = []
    for i, (bx, by, rad) in enumerate(bocanadas):
        for _ in range(3):
            pts.append((bx + r.uniform(-rad, rad) * 0.6, by + r.uniform(-rad, rad) * 0.5,
                        rad * r.uniform(0.55, 0.9), i / max(1, len(bocanadas) - 1)))
    for capa_ in range(3):
        for px_, py_, rad, t in pts:
            if t > 0.75:
                if capa_:
                    continue
                for y in range(int(py_ - rad), int(py_ + rad) + 1):
                    for x in range(int(px_ - rad), int(px_ + rad) + 1):
                        if ((x - px_) ** 2 + (y - py_) ** 2 <= rad * rad
                                and (t - 0.75) * 64 < BAYER[y & 3][x & 3] + 1):
                            c.pix(x, y, (196, 202, 220))
                continue
            if capa_ == 0:
                c.ell(px_ - rad, py_ - rad, px_ + rad, py_ + rad, (190, 196, 216))
            elif capa_ == 1:
                c.ell(px_ - rad, py_ - rad, px_ + rad * 0.6, py_ + rad * 0.5, (222, 226, 238))
            else:
                c.ell(px_ - rad * 0.8, py_ - rad * 0.9, px_ + rad * 0.1, py_ - rad * 0.1, (244, 246, 252))


def _locomotora(c: Capa, x, yd):
    """Locomotora de vapor mirando a la izquierda: verde con bandas doradas y ruedas rojas."""
    caldera = [(84, 156, 112), (52, 120, 86), (34, 88, 66), (22, 60, 48)]
    # Quitapiedras.
    c.poly([(x - 6, yd - 2), (x + 10, yd - 2), (x + 10, yd - 14)], ROJO)
    for k in range(3):
        c.line([(x - 4 + k * 4, yd - 2), (x + 10, yd - 12 + k * 3)], ROJO_S)
    # Caldera cilíndrica.
    for y in range(yd - 38, yd - 14):
        for xx in range(x + 8, x + 70):
            c.pix(xx, y, paleta_tramada(caldera, 0.05 + abs(y - (yd - 32)) / 14, xx, y))
    c.rect(x + 6, yd - 38, 12, 24, (40, 44, 52))
    c.rect(x + 6, yd - 38, 2, 24, (70, 76, 88))
    for bx in (x + 30, x + 48, x + 66):
        c.rect(bx, yd - 38, 2, 24, DORADO)
        c.rect(bx + 1, yd - 38, 1, 24, DORADO_S)
    # Chimenea, domo y campana.
    c.rect(x + 18, yd - 52, 8, 14, (40, 44, 52))
    c.rect(x + 16, yd - 56, 12, 4, (40, 44, 52))
    c.rect(x + 16, yd - 56, 12, 1, (90, 96, 108))
    c.rect(x + 16, yd - 58, 12, 2, NIEVE[0])
    c.ell(x + 38, yd - 46, x + 50, yd - 36, DORADO)
    c.ell(x + 44, yd - 44, x + 50, yd - 37, DORADO_S)
    c.rect(x + 55, yd - 44, 4, 6, DORADO)
    # Faro delantero y haz de luz hacia la izquierda.
    c.rect(x + 6, yd - 46, 10, 8, (40, 44, 52))
    c.rect(x + 6, yd - 45, 3, 6, L((230, 236, 220), (255, 250, 210)))
    ly = yd - 42
    for i in range(170):
        xx = x + 6 - i
        half = 2 + i * 0.12
        for y in range(int(ly - half), int(ly + half) + 1):
            if 0 <= xx < AW and 0 <= y < AH:
                fuerza = (1 - i / 170) * (1 - abs(y - ly) / (half + 1))
                if fuerza * 16 > BAYER[y & 3][xx & 3] + 2:
                    c.pix(xx, y, L(None, (255, 246, 200, int(80 + 110 * fuerza))))
    c.glow(x + 7, ly, 18, (255, 240, 190), 0.7)
    # Corona al frente de la caldera.
    _corona(c, x + 12, yd - 26, 4)
    # Cabina roja.
    for y in range(yd - 56, yd - 14):
        for xx in range(x + 70, x + 98):
            c.pix(xx, y, paleta_tramada([ROJO_L, ROJO, ROJO_S], 0.2 + (xx - x - 70) / 40 + (y - yd + 56) / 80, xx, y))
    c.rect(x + 66, yd - 60, 36, 4, (40, 38, 48))
    c.rect(x + 67, yd - 63, 34, 3, NIEVE[0])
    c.rect(x + 76, yd - 50, 14, 14, L((110, 140, 176), (255, 200, 110)))
    c.rect(x + 76, yd - 50, 14, 1, DORADO)
    c.rect(x + 74, yd - 34, 18, 1, DORADO)
    c.glow(x + 83, yd - 43, 20, (255, 170, 80), 0.5)
    for k in range(x + 68, x + 100, 5):
        _foco_color(c, k, yd - 57, FOCOS[(k // 5) % len(FOCOS)], r=4, fuerza=0.55, alto=1)
    # Ténder con carbón.
    c.rect(x + 102, yd - 40, 40, 26, (34, 88, 66))
    c.rect(x + 102, yd - 40, 40, 2, DORADO)
    c.rect(x + 102, yd - 20, 40, 2, DORADO)
    for k in range(40):
        c.pix(x + 102 + k, yd - 41 - (k * 7 % 3), (40, 38, 44))
        c.pix(x + 102 + k, yd - 42 - (k * 5 % 2), NIEVE[1] if k % 6 < 3 else (60, 58, 64))
    for k in range(x + 104, x + 140, 5):
        _foco_color(c, k, yd - 38, FOCOS[(k // 5 + 2) % len(FOCOS)], r=4, fuerza=0.55, alto=1)
    # Ruedas motrices rojas con bielas.
    c.rect(x + 6, yd - 14, 96, 4, (40, 38, 48))
    for wx, rad in ((x + 14, 4), (x + 30, 8), (x + 50, 8), (x + 70, 8), (x + 90, 5)):
        c.ell(wx - rad, yd - 2 - rad * 2, wx + rad, yd - 2, ROJO)
        c.ell(wx - rad + 2, yd - rad * 2, wx + rad - 2, yd - 4, ROJO_S)
        c.pix(wx, yd - 2 - rad, DORADO_L)
        if rad > 6:
            c.line([(wx - rad + 2, yd - 2 - rad), (wx + rad - 2, yd - 2 - rad)], ROJO)
            c.line([(wx, yd - 2 * rad), (wx, yd - 4)], ROJO)
    c.line([(x + 26, yd - 8), (x + 74, yd - 8)], (200, 200, 210), w=2)
    for wx in (x + 112, x + 132):
        c.ell(wx - 5, yd - 12, wx + 5, yd - 2, (60, 56, 64))
    # Penacho de humo que se va hacia atrás: bocanadas encimadas que crecen y se deshacen.
    _humo(c, [(x + 22 + i * 9, yd - 62 - 26 * (1 - math.exp(-i / 4)), 4 + min(9, i * 1.4)) for i in range(18)])


def tren_mid(c: Capa):
    r = c.r
    yd = 186
    # Viaducto de piedra con arcos.
    for y in range(yd, AH):
        for x in range(AW):
            bloque = (y - yd) % 6 == 0 or (x + ((y - yd) // 6) * 5) % 12 == 0
            t = 0.15 + ruido(x, y, 8, 61, 2) * 0.4 + (0.35 if bloque else 0) + (y - yd) * 0.0012
            c.pix(x, y, paleta_tramada(PIEDRA, t, x, y))
    claro = (0, 0, 0, 0)
    pilas = list(range(-30, AW + 60, 92))
    for a, b in zip(pilas, pilas[1:]):
        x0, x1 = a + 10, b - 10
        cx = (x0 + x1) / 2
        rad = (x1 - x0) / 2
        arranque = yd + 24 + rad
        for x in range(int(x0), int(x1) + 1):
            if not (0 <= x < AW):
                continue
            dx = (x - cx) / rad
            ytop = arranque - rad * math.sqrt(max(0.0, 1 - dx * dx))
            for y in range(int(ytop), AH):
                c.px[x, y] = claro
            # Dovelas del arco y sombra en el intradós.
            for k in range(4):
                yy = int(ytop) - 1 - k
                if yy >= yd:
                    c.pix(x, yy, PIEDRA[1] if k == 3 or (x % 5 == 0) else PIEDRA[3] if k < 2 else PIEDRA[2])
        for y in range(int(arranque - rad * 0.4), AH):
            for x in (int(x0), int(x0) + 1):
                c.pix(x, y, PIEDRA[1])
            for x in range(int(x1) - 3, int(x1) + 1):
                c.pix(x, y, PIEDRA[3])
    # Pretil y cornisa con nieve.
    c.rect(0, yd, AW, 3, PIEDRA[0])
    c.rect(0, yd + 3, AW, 2, PIEDRA[3])
    c.rect(0, yd + 14, AW, 2, PIEDRA[1])
    c.rect(0, yd + 16, AW, 1, PIEDRA[3])
    for x in range(AW):
        h = 1 + int(ruido(x, 0, 6, 62) * 3)
        c.rect(x, yd - h, 1, h, NIEVE[0])
        if x % 31 == 7:
            for k in range(r.randint(2, 6)):
                c.pix(x, yd + 17 + k, L((206, 232, 250), (120, 150, 200)))
    # Vías.
    c.rect(0, yd - 2, AW, 2, (70, 66, 74))
    c.rect(0, yd - 2, AW, 1, (170, 170, 184))
    # Faroles del viaducto con foquitos entre ellos.
    for fx in pilas:
        if 0 <= fx < AW:
            c.rect(fx, yd - 22, 2, 20, (40, 38, 48))
            c.rect(fx - 2, yd - 28, 6, 6, L((210, 210, 200), (255, 226, 150)))
            c.rect(fx - 3, yd - 29, 8, 1, (40, 38, 48))
            c.rect(fx - 3, yd - 31, 8, 2, NIEVE[0])
            c.glow(fx + 1, yd - 25, 22, (255, 210, 130), 0.5)
    for a, b in zip(pilas, pilas[1:]):
        _serie(c, a + 2, yd + 17, b, yd + 17, 10, paso=7, r=4, desfase=a)
    # El tren: locomotora y vagones rojo/verde.
    lx = 196
    _locomotora(c, lx, yd - 2)
    x = lx + 146
    for i in range(4):
        _vagon(c, x, yd - 2, 88, ROJO if i % 2 == 0 else (40, 110, 76), DORADO)
        x += 96


def _casa_nevada(c: Capa, x, base, w, h, muro, techo, semilla, corona=False, serie=True):
    r = c.r
    sombra = mix(muro, (50, 40, 80), 0.3)
    c.rect(x, base - h, w, h, muro)
    for y in range(base - h, base):
        for xx in range(x, x + w):
            if ruido(xx, y, 6, semilla, 2) > 0.7:
                c.pix(xx, y, mix(muro, (255, 255, 255), 0.12))
    c.rect(x + w - 5, base - h, 5, h, sombra)
    # Ventanas con marco blanco y luz.
    n = max(1, (w - 10) // 18)
    for i in range(n):
        vx = x + 8 + i * ((w - 16) // n) + ((w - 16) // n - 10) // 2
        for vy in range(base - h + 8, base - 18, 22):
            prende = r.random() < 0.75
            tono = r.choice(CALIDA)
            c.rect(vx - 1, vy - 1, 12, 14, (240, 236, 228))
            c.rect(vx, vy, 10, 12, L((80, 100, 140), tono if prende else (36, 40, 66)))
            c.rect(vx + 5, vy, 1, 12, (240, 236, 228))
            c.rect(vx, vy + 5, 10, 1, (240, 236, 228))
            c.rect(vx - 2, vy + 12, 14, 2, NIEVE[0])
            if prende:
                c.glow(vx + 5, vy + 6, 16, tono, 0.4)
    # Techo de dos aguas cubierto de nieve.
    alero = 6
    pico = base - h - w * 0.45
    c.poly([(x - alero, base - h + 2), (x + w / 2, pico), (x + w + alero, base - h + 2)], techo)
    c.poly([(x - alero, base - h - 2), (x + w / 2, pico - 4), (x + w + alero, base - h - 2),
            (x + w + alero, base - h + 1), (x + w / 2, pico + 1), (x - alero, base - h + 1)], NIEVE[1])
    for xx in range(int(x - alero), int(x + w + alero)):
        t = abs(xx - (x + w / 2)) / (w / 2 + alero)
        ytop = pico - 4 + (base - h - 2 - pico + 4) * t
        for yy in range(int(ytop), int(base - h + 2)):
            c.pix(xx, yy, paleta_tramada(NIEVE[:4], 0.1 + (yy - ytop) / 14 + (0.35 if xx > x + w / 2 else 0), xx, yy))
        if xx % 6 == 3:
            for k in range(1 + (xx * 7) % 4):
                c.pix(xx, base - h + 2 + k, L((206, 232, 250), (120, 150, 200)))
    if serie:
        for xx in range(int(x - alero + 2), int(x + w + alero - 1), 5):
            _foco_color(c, xx, base - h + 3, FOCOS[(xx // 5 + semilla) % len(FOCOS)], r=5, fuerza=0.55)
    if corona:
        _corona(c, x + w / 2, base - h - w * 0.16, 5)


def tren_near(c: Capa):
    r = c.r
    perf = suave(perfil(r, 330, 8, 0.5), 4)
    _suelo_nieve(c, perf, 71)
    # Casas del pueblo enmarcando a los lados.
    _casa_nevada(c, -10, 352, 70, 60, (196, 72, 84), (110, 50, 60), 3, corona=True)
    _casa_nevada(c, 66, 360, 60, 46, (236, 200, 120), (120, 80, 60), 4)
    _casa_nevada(c, 508, 360, 56, 44, (110, 160, 200), (60, 80, 110), 5)
    _casa_nevada(c, 568, 352, 80, 64, (130, 190, 150), (60, 100, 80), 6, corona=True)
    # Pinitos con foquitos y farol del andén.
    _pino_nevado(c, 150, int(perf[150]) + 10, 62, luces=14)
    _pino_nevado(c, 470, int(perf[470]) + 12, 70, luces=16)
    _pino_nevado(c, 186, int(perf[186]) + 8, 34)
    fx = 424
    fb = int(perf[fx]) + 8
    c.rect(fx, fb - 58, 3, 58, (40, 38, 48))
    c.rect(fx - 4, fb - 68, 11, 10, L((200, 206, 206), (255, 220, 140)))
    c.rect(fx - 5, fb - 70, 13, 2, (40, 38, 48))
    c.rect(fx - 5, fb - 72, 13, 2, NIEVE[0])
    c.glow(fx + 1, fb - 63, 40, (255, 206, 120), 0.5)
    # Niños con trineo mirando pasar el tren.
    k1, k2 = 268, 284
    _persona(c, k1, int(perf[k1]) + 10, (60, 120, 190), alto=18, piel=PIEL[0], gorro=ROJO, bufanda=(240, 220, 90))
    _persona(c, k2, int(perf[k2]) + 10, (200, 70, 90), alto=15, piel=PIEL[2], gorro=(80, 170, 110), bufanda=(250, 250, 250))
    sx, sb = 300, int(perf[300]) + 10
    c.rect(sx, sb - 5, 24, 3, MADERA[1])
    c.line([(sx - 2, sb - 1), (sx + 24, sb - 1), (sx + 27, sb - 4)], (120, 130, 150), w=1)
    c.line([(sx, sb - 2), (sx - 4, sb - 8)], (120, 90, 60))
    _monito_nieve(c, 360, int(perf[360]) + 10, 0.7)


ESCENAS = {
    "plaza_navidad": ("plaza_navidad", {"far": plaza_far, "mid": plaza_mid, "near": plaza_near}),
    "cabana_nevada": ("cabana_nevada", {"far": cabana_far, "mid": cabana_mid, "near": cabana_near}),
    "tren_navideno": ("tren_navideno", {"far": tren_far, "mid": tren_mid, "near": tren_near}),
}
