"""México Mágico: volcanes al alba, callejón colonial y cenote."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, arbol_redondo, encendido, mix, paleta_tramada, perfil,
                      rellenar_perfil, ruido, sombrear_perfil, suave)

TIERRA = (128, 90, 62)
PASTO = (84, 120, 60)


# =========================================================================================
# Volcanes al alba: Popocatépetl e Iztaccíhuatl sobre un valle de milpas con su pueblo
# =========================================================================================

def _popo(x):
    cx, top, base_y, crater = 452, 70, 236, 13
    u = abs(x - cx) - crater
    if u <= 0:
        return top + 2 + (abs(x - cx) % 5 == 0)
    span = 150 if x < cx else 160
    u = min(1.0, u / span)
    return top + (base_y - top) * (1 - (1 - u) ** 1.75)


def _izta(x, ruido):
    # Mujer dormida: cabeza, pecho, rodillas y pies, como una cresta larga y nevada.
    picos = ((52, 34, 20), (120, 52, 34), (176, 44, 22), (238, 40, 24), (292, 26, 22))
    y = 226.0
    for px_, alto, ancho in picos:
        y -= alto * math.exp(-((x - px_) / ancho) ** 2)
    y -= 34 * math.exp(-((x - 170) / 140) ** 4)
    return y + ruido


def volcanes_far(c: Capa):
    r = c.r
    ruido = perfil(r, 0, 5, 0.62)
    ruido2 = perfil(r, 0, 3, 0.7)
    izta = [_izta(x, ruido[x]) for x in range(AW)]
    popo = [_popo(x) + ruido2[x] * 0.6 for x in range(AW)]

    nieve_l, nieve_m, nieve_s = (246, 246, 252), (214, 220, 240), (166, 180, 216)
    roca_l, roca_s = (132, 108, 134), (88, 76, 112)
    bruma = (156, 176, 210)

    # Iztaccíhuatl (más lejos: más clara y azulada).
    nieve_i = [izta[x] + 12 + abs(ruido2[(x * 3) % AW]) * 4 for x in range(AW)]
    for x in range(0, 360):
        h = int(izta[x])
        if h >= 232:
            continue
        pend = izta[min(AW - 1, x + 2)] - izta[max(0, x - 2)]
        for y in range(h, 236):
            by = BAYER[y & 3][x & 3]
            t = 0.42 + pend * 0.22 + (y - h) * 0.006
            if y < nieve_i[x]:
                col = nieve_l if t * 16 < by - 3 else (nieve_m if t * 16 < by + 5 else nieve_s)
            else:
                col = roca_s if t * 16 > by + 0.5 else roca_l
            col = mix(col, bruma, 0.38 + (y - 150) / 180)
            c.pix(x, y, col)

    # Popocatépetl: nieve con lenguas que bajan por las barrancas.
    lenguas = []
    for x in range(AW):
        lenguas.append(abs(ruido[(x * 11) % AW]) * 5)
    lenguas = suave(lenguas, 1)
    barrancas = sorted(r.uniform(-0.9, 0.9) for _ in range(11))
    for x in range(250, AW):
        h = int(popo[x])
        if h >= 238:
            continue
        lado = (x - 452) / 160.0
        linea_nieve = 112 + abs(x - 452) * 0.06 + lenguas[x]
        for y in range(h, 240):
            by = BAYER[y & 3][x & 3]
            t = 0.30 + lado * 0.85 + (y - h) * 0.0015
            surco = 0
            for bk in barrancas:
                xb = 452 + bk * (y - 64) * 1.05 + math.sin(y * 0.15 + bk * 9) * 1.5
                if abs(x - xb) < 0.9:
                    surco = 1
            if y < linea_nieve + surco * 9:
                col = nieve_s if (t * 16 > by + 0.5 or surco) else (nieve_l if t < 0.2 else nieve_m)
            else:
                col = roca_s if (t * 16 > by + 0.5 or surco) else roca_l
            if surco and y >= linea_nieve + 9:
                col = mix(col, (60, 52, 84), 0.3)
            col = mix(col, bruma, max(0.0, (y - 150) / 160))
            c.pix(x, y, col)

    # Fumarola: bocanadas irregulares que suben y se van a la derecha.
    for i in range(34):
        t = i / 33
        px_ = 452 + t * 170 + r.uniform(-4, 4) * t
        py = 64 - t * 46 + math.sin(t * 6) * 4 + r.uniform(-2, 2)
        rad = 3 + t * 11 + r.uniform(0, 3)
        ralo = max(0.0, t - 0.35) * 1.2
        for y in range(int(py - rad), int(py + rad) + 1):
            for x in range(int(px_ - rad), int(px_ + rad) + 1):
                dd = ((x - px_) / rad) ** 2 + ((y - py) / (rad * 0.75)) ** 2
                if dd > 1 or not (0 <= x < AW and 0 <= y < AH):
                    continue
                if ralo * 16 > BAYER[y & 3][x & 3] + 0.5:
                    continue
                c.pix(x, y, (186, 180, 198) if y > py + rad * 0.2 else (234, 230, 238))
    # Brillo del cráter de noche.
    c.glow(452, 70, 26, (255, 110, 50), 0.55, ry=14)
    c.rect(442, 69, 21, 2, L(None, (255, 150, 80)))
    c.rect(448, 68, 9, 1, L(None, (255, 200, 120)))

    # Cerros lejanos azulados que tapan la base.
    lomas = suave(perfil(r, 226, 10, 0.55), 2)
    sombrear_perfil(c, lomas, (104, 128, 156), (88, 108, 140), borde=(126, 150, 176))


def volcanes_mid(c: Capa):
    r = c.r
    suelo = suave(perfil(r, 240, 5, 0.5), 3)
    rellenar_perfil(c, suelo, (98, 132, 74))

    # Milpas y parcelas en franjas que se ensanchan hacia el frente.
    cultivos = [(108, 150, 70), (134, 162, 74), (196, 172, 86), (176, 128, 74), (124, 90, 64),
                (88, 128, 72), (210, 190, 108)]
    y = 244
    alto = 4
    while y < AH:
        x = -r.randint(0, 40)
        while x < AW:
            w = r.randint(30, 90)
            col = mix(r.choice(cultivos), (110, 140, 80), 0.25 if y > 290 else 0.45)
            surco = mix(col, (70, 60, 44), 0.18)
            for yy in range(y, min(AH, y + alto)):
                for xx in range(max(0, x), min(AW, x + w)):
                    if yy < suelo[xx]:
                        continue
                    c.pix(xx, yy, surco if (yy - y) % 2 == 1 and alto > 4 else col)
            # Seto entre parcelas.
            for yy in range(y, min(AH, y + alto)):
                if 0 <= x < AW and yy >= suelo[x]:
                    c.pix(x, yy, (62, 94, 56))
            x += w
        for xx in range(AW):
            if r.random() < 0.5 and y >= suelo[xx]:
                c.pix(xx, y, (62, 94, 56))
        y += alto
        alto = min(14, alto + 1 + (y > 280))

    # Árboles sueltos en los linderos.
    for _ in range(26):
        x = r.randint(4, AW - 4)
        base = r.randint(250, 300)
        rad = 2 + (base - 246) // 14
        arbol_redondo(c, x, base, rad, (58, 96, 58), (86, 126, 66))

    # Camino que sube hacia el pueblo.
    for y in range(266, AH):
        t = (y - 266) / (AH - 266)
        cx = 330 + math.sin(t * 3.2) * 50 * t
        w = 2 + t * 22
        c.rect(int(cx - w / 2), y, int(w), 1, (190, 156, 112))
        if r.random() < 0.3:
            c.pix(int(cx + r.uniform(-w / 2, w / 2)), y, (160, 124, 88))

    # Cerro de la pirámide con el santuario amarillo en la cima.
    for x in range(240, 420):
        u = (x - 330) / 88
        if abs(u) >= 1:
            continue
        top = 262 - 34 * (1 - u * u) ** 0.8
        for yy in range(int(top), 266):
            by = BAYER[yy & 3][x & 3]
            col = (92, 134, 76) if (u * 0.9 + 0.3) * 16 < by else (70, 110, 66)
            c.pix(x, yy, col)
    for i in range(10):  # escalinata en zigzag
        t = i / 9
        c.rect(int(300 + (i % 2) * 40 * (1 - t)), int(262 - t * 30), int(20 + 18 * (1 - t)), 1, (196, 170, 128))
    _iglesia(c, 330, 229, (240, 196, 72), (250, 238, 210), cupula=(236, 170, 60), escala=1.0)

    # Pueblo: casitas a los lados del cerro.
    muros = [(232, 208, 168), (214, 120, 90), (244, 226, 206), (206, 96, 116), (112, 168, 196),
             (238, 192, 84), (150, 186, 120)]
    casas = []
    for _ in range(60):
        x = r.choice([r.randint(150, 290), r.randint(370, 520)])
        yb = r.randint(258, 284)
        casas.append((yb, x, r.randint(6, 12), r.randint(4, 7), r.choice(muros), r.random(), r.random()))
    casas.sort()
    for yb, x, w, h, muro, ventana_p, techo_p in casas:
        c.rect(x, yb - h, w, h, muro)
        c.rect(x, yb - h, w, 1, (172, 84, 58) if techo_p < 0.6 else mix(muro, (255, 255, 255), 0.4))
        c.rect(x + w - 2, yb - h + 1, 1, h - 1, mix(muro, (60, 40, 50), 0.25))
        c.rect(x + 1 + int(ventana_p * (w - 3)), yb - 2, 1, 2, (70, 50, 46))
        c.rect(x + 2, yb - h + 2, 1, 2 if h > 5 else 1, L((80, 70, 80), (255, 214, 120) if ventana_p > 0.2 else None))
        if w > 8:
            c.rect(x + w - 4, yb - h + 2, 1, 2 if h > 5 else 1, L((80, 70, 80), (255, 186, 96) if techo_p > 0.25 else None))
        if ventana_p > 0.5:
            c.glow(x + w / 2, yb - h / 2, 6, (255, 190, 100), 0.22)
    _iglesia(c, 470, 262, (196, 84, 70), (236, 214, 190), cupula=(70, 120, 186), escala=0.75)
    _iglesia(c, 196, 266, (232, 220, 200), (190, 170, 150), cupula=(212, 96, 60), escala=0.6)

    # Faroles del pueblo.
    for _ in range(40):
        x = r.randint(140, 530)
        y = r.randint(258, 290)
        c.foco(x, y, (255, 226, 150), r=4, fuerza=0.35)
    # Faroles a lo largo del camino.
    for i in range(9):
        t = i / 8
        y = 270 + t * 80
        cx = 330 + math.sin(t * 3.2) * 50 * t + (8 + 12 * t)
        c.rect(int(cx), int(y - 4 - 6 * t), 1, int(4 + 6 * t), (70, 60, 60))
        c.foco(int(cx), int(y - 5 - 6 * t), (255, 220, 150), r=5 + 6 * t, fuerza=0.4)
    c.glow(330, 214, 46, (255, 200, 110), 0.38)
    c.glow(470, 248, 24, (255, 190, 110), 0.32)
    c.glow(340, 272, 170, (255, 160, 80), 0.18, ry=26)


def _iglesia(c: Capa, x, base, fachada, molduras, cupula, escala=1.0):
    s = escala
    fachada = L(fachada, encendido(fachada))
    molduras = L(molduras, encendido(molduras, t=0.2))
    w = int(28 * s)
    h = int(18 * s)
    torre_w = int(7 * s)
    torre_h = int(32 * s)
    x0 = x - w // 2
    c.rect(x0, base - h, w, h, fachada)
    # Torres con campanario.
    for tx in (x0 - torre_w + 2, x0 + w - 2):
        c.rect(tx, base - torre_h, torre_w, torre_h, fachada)
        c.rect(tx, base - torre_h, torre_w, 1, molduras)
        c.rect(tx + 2, base - torre_h + 3, max(1, torre_w - 4), int(5 * s), L((70, 54, 50), (255, 214, 140)))
        c.rect(tx + 1, base - torre_h - int(4 * s), torre_w - 2, int(4 * s), molduras)
        c.pix(tx + torre_w // 2, base - torre_h - int(6 * s), molduras)
        c.pix(tx + torre_w // 2, base - torre_h - int(7 * s), molduras)
    # Cúpula con azulejo.
    cx = x + int(10 * s)
    cr = int(8 * s)
    c.ell(cx - cr, base - h - cr - 1, cx + cr, base - h + cr - 1, cupula)
    c.rect(cx - cr, base - h - 1, cr * 2 + 1, cr + 1, fachada)
    for i in range(-cr + 2, cr - 1, 3):
        c.line([(cx + i, base - h - 1), (cx + i // 2, base - h - cr + 1)], mix(cupula, (255, 255, 255), 0.35))  # azulejo
    c.rect(cx - 1, base - h - cr - 4, 2, 3, molduras)
    # Portada.
    c.rect(x - int(4 * s), base - int(11 * s), int(8 * s), int(11 * s), molduras)
    c.rect(x - int(2 * s), base - int(8 * s), max(1, int(4 * s)), int(8 * s), L((90, 60, 44), (255, 200, 120)))
    c.rect(x0, base - h, w, 1, molduras)
    c.pix(x, base - int(14 * s), L((80, 60, 60), (255, 230, 160)))


def _maguey(c: Capa, x, base, tam, quiote=False):
    r = c.r
    hojas = []
    n = 15
    for i in range(n):
        ang = math.pi * (0.06 + 0.88 * i / (n - 1)) + r.uniform(-0.08, 0.08)
        largo = tam * (0.55 + 0.45 * math.sin(ang)) * r.uniform(0.85, 1.05)
        hojas.append((abs(math.cos(ang)), ang, largo))
    hojas.sort(reverse=True)  # las laterales detrás, las verticales al frente
    for _, ang, largo in hojas:
        tx = x - math.cos(ang) * largo
        ty = base - math.sin(ang) * largo * 0.9
        nx, ny = math.sin(ang) * tam * 0.07, -math.cos(ang) * tam * 0.07
        c.poly([(x - nx, base - ny), (x + nx, base + ny), (tx, ty)], (92, 138, 128))
        c.poly([(x - nx, base - ny), (x, base), (tx, ty)], (64, 104, 104))
        c.line([(x + nx, base + ny), (tx, ty)], (196, 192, 112))
        c.pix(tx, ty, (60, 40, 30))
    if quiote:
        top = base - tam * 3.1
        c.line([(x, base - tam * 0.4), (x + 6, top)], (126, 96, 60), 2)
        for i in range(6):
            t = 0.35 + i * 0.12
            yy = base - tam * 0.4 + (top - base + tam * 0.4) * t
            xx = x + 6 * t
            for lado in (-1, 1):
                ex = xx + lado * (8 - i)
                c.line([(xx, yy), (ex, yy - 3)], (126, 96, 60))
                c.ell(ex - 3, yy - 6, ex + 3, yy - 2, (226, 196, 70))
                c.pix(ex - 1, yy - 5, (250, 230, 120))


def _nopal(c: Capa, x, base):
    r = c.r
    pencas = [(x, base - 14, 0)]
    out = []
    while pencas:
        px_, py, nivel = pencas.pop()
        out.append((px_, py, nivel))
        if nivel < 3:
            for _ in range(r.randint(1, 2)):
                pencas.append((px_ + r.randint(-14, 14), py - r.randint(16, 22), nivel + 1))
    for px_, py, nivel in out:
        c.ell(px_ - 8, py - 12, px_ + 8, py + 12, (88, 140, 76))
        c.ell(px_ - 6, py - 10, px_ + 3, py + 8, (112, 164, 86))
        for _ in range(7):
            c.pix(px_ + r.randint(-6, 6), py + r.randint(-9, 9), (232, 226, 180))
        if nivel >= 2:
            for _ in range(r.randint(1, 3)):
                ang = r.uniform(-2.4, -0.7)
                tx, ty = px_ + math.cos(ang) * 10, py + math.sin(ang) * 13
                c.ell(tx - 2, ty - 3, tx + 2, ty + 2, (206, 52, 96))
                c.pix(tx - 1, ty - 2, (246, 120, 150))
    c.rect(x - 2, base - 6, 4, 6, (110, 120, 70))


def volcanes_near(c: Capa):
    r = c.r
    suelo = suave(perfil(r, 330, 7, 0.55), 2)
    for x in range(AW):
        h = int(suelo[x])
        for y in range(h, AH):
            by = BAYER[y & 3][x & 3]
            col = PASTO if (y - h) < 3 or (y - h) * 1.2 < by else TIERRA
            if (y - h) > 10 and by > 12:
                col = (104, 72, 52)
            c.pix(x, y, col)
        if r.random() < 0.35:
            alto = r.randint(2, 6)
            c.line([(x, h), (x + r.randint(-1, 1), h - alto)], (106, 146, 70))

    # Albarrada de piedra.
    for fila in range(3):
        x = 380 + fila * 3
        while x < 540:
            w = r.randint(6, 11)
            y = int(suelo[min(AW - 1, x)]) - 6 - fila * 5
            c.rect(x, y, w - 1, 5, (150, 140, 132))
            c.rect(x, y, w - 1, 1, (188, 180, 170))
            c.rect(x + w - 2, y + 1, 1, 4, (112, 104, 100))
            x += w

    _maguey(c, 70, 350, 62, quiote=True)
    _maguey(c, 250, 352, 30)
    _maguey(c, 610, 356, 40)
    _nopal(c, 548, 340)

    # Cempasúchil y flores silvestres.
    for _ in range(70):
        x = r.randint(0, AW - 1)
        y = int(suelo[x]) + r.randint(-3, 10)
        col = r.choice([(250, 150, 30), (255, 188, 40), (240, 110, 30), (236, 90, 140), (250, 240, 220)])
        c.line([(x, y), (x, y + 4)], (70, 110, 60))
        c.rect(x - 1, y - 1, 3, 2, col)
        c.pix(x, y - 2, col)


# =========================================================================================
# Callejón colonial: cerros llenos de casitas de colores, portales, basílica y papel picado
# =========================================================================================

MUROS = [(236, 184, 72), (214, 82, 92), (92, 150, 204), (238, 140, 82), (126, 196, 160),
         (244, 214, 160), (176, 104, 176), (232, 110, 60), (250, 232, 196), (70, 118, 180)]
LUZ_CALIDA = [(255, 214, 130), (255, 190, 100), (255, 230, 170)]


def _cerro_casas(x):
    izq = 200 - 98 * math.exp(-((x - 70) / 150) ** 2)
    der = 200 - 84 * math.exp(-((x - 590) / 140) ** 2)
    return min(izq, der, 214)


def callejon_far(c: Capa):
    r = c.r
    cerro = [_cerro_casas(x) + math.sin(x * 0.09) * 2 for x in range(AW)]
    rellenar_perfil(c, cerro, (126, 128, 108))
    # Casitas en hileras escalonadas siguiendo la ladera.
    filas = list(range(96, 236, 6))
    for fy in filas:
        x = -r.randint(0, 10)
        while x < AW:
            w = r.randint(7, 13)
            h = r.randint(6, 9)
            muro = mix(r.choice(MUROS), (186, 196, 220), 0.32)
            cx = min(AW - 1, max(0, x + w // 2))
            prende = [r.random() for _ in range(3)]
            if fy - h >= cerro[cx] - 3:
                c.rect(x, fy - h, w, h + 6, muro)
                c.rect(x, fy - h, w, 1, mix(muro, (255, 255, 255), 0.35))
                c.rect(x + w - 2, fy - h + 1, 2, h + 5, mix(muro, (70, 60, 90), 0.22))
                for i, p_ in enumerate(prende):
                    vx = x + 2 + i * 4
                    if vx < x + w - 2:
                        c.rect(vx, fy - h + 3, 1, 2, L((92, 84, 104), r.choice(LUZ_CALIDA) if p_ < 0.6 else (40, 40, 70)))
            else:
                r.choice(LUZ_CALIDA)
            x += w + r.randint(-1, 1)
        if fy > 150:
            for i in range(3):
                c.glow(r.randint(0, AW), fy, r.randint(20, 40), (255, 180, 90), 0.08)
    # Árboles entre las casas.
    for _ in range(18):
        x = r.randint(0, AW)
        y = r.randint(int(cerro[min(AW - 1, x)]) + 6, 236)
        c.ell(x - 4, y - 5, x + 4, y + 2, (78, 112, 82))
        c.ell(x - 3, y - 5, x + 1, y - 1, (100, 136, 92))


def callejon_mid(c: Capa):
    r = c.r
    base = 296
    x = 0
    # Fila de casonas coloniales con portales y balcones.
    while x < AW:
        w = r.randint(46, 78)
        if 262 < x + w / 2 < 378:
            x += w
            continue
        h = r.randint(64, 96)
        muro = r.choice(MUROS)
        sombra = mix(muro, (60, 40, 70), 0.25)
        cantera = (210, 176, 150)
        top = base - h
        c.rect(x, top, w, h, muro)
        c.rect(x, top, w, 3, cantera)
        c.rect(x, top + 3, w, 1, sombra)
        c.rect(x + w - 3, top + 4, 3, h - 4, sombra)
        # Planta baja: arcos del portal o puertas de madera.
        portal = r.random() < 0.45
        n = max(2, w // 18)
        paso = w / n
        for i in range(n):
            ax = int(x + i * paso + paso / 2)
            if portal:
                c.rect(ax - 6, base - 20, 12, 20, L((70, 50, 52), (120, 70, 40)))
                c.ell(ax - 6, base - 26, ax + 5, base - 14, L((70, 50, 52), (120, 70, 40)))
                c.rect(ax - 7, base - 22, 1, 22, cantera)
                c.foco(ax, base - 12, (255, 200, 120), r=7, fuerza=0.35, tam=2)
            else:
                c.rect(ax - 4, base - 18, 8, 18, (120, 70, 44))
                c.rect(ax - 4, base - 18, 8, 1, cantera)
                c.rect(ax, base - 17, 1, 17, (90, 50, 34))
                c.rect(ax - 5, base - 20, 10, 2, cantera)
        # Pisos altos: ventanas con balcón de hierro y macetas.
        pisos = (h - 26) // 30
        for p_ in range(pisos):
            wy = base - 52 - p_ * 30
            for i in range(n):
                ax = int(x + i * paso + paso / 2)
                prendida = r.random() < 0.7
                c.rect(ax - 4, wy - 4, 9, 14, cantera)
                c.rect(ax - 3, wy - 2, 7, 12, L((56, 62, 92), r.choice(LUZ_CALIDA) if prendida else (36, 36, 64)))
                c.rect(ax, wy - 2, 1, 12, L((80, 80, 110), (200, 140, 80)))
                c.rect(ax - 6, wy + 8, 13, 1, (40, 36, 44))
                for bx in range(ax - 6, ax + 7, 2):
                    c.rect(bx, wy + 8, 1, 4, (40, 36, 44))
                c.rect(ax - 6, wy + 12, 13, 1, (40, 36, 44))
                for _ in range(3):
                    fx = ax + r.randint(-6, 5)
                    c.rect(fx, wy + 6, 2, 2, r.choice([(214, 40, 110), (240, 90, 60), (250, 200, 60)]))
                    c.pix(fx, wy + 8, (60, 110, 60))
                if prendida:
                    c.glow(ax, wy + 4, 9, (255, 190, 110), 0.25)
        x += w

    # Basílica al centro con torre y cúpula roja.
    bx = 320
    fach = L((240, 200, 96), encendido((240, 200, 96), t=0.45))
    cant = L((214, 182, 150), encendido((214, 182, 150), t=0.4))
    c.rect(bx - 54, base - 104, 108, 104, fach)
    c.rect(bx - 54, base - 106, 108, 3, cant)
    c.rect(bx + 26, base - 150, 26, 46, fach)
    c.rect(bx + 24, base - 152, 30, 3, cant)
    c.rect(bx + 28, base - 172, 22, 20, fach)
    c.rect(bx + 31, base - 168, 6, 12, L((80, 50, 40), (255, 210, 130)))
    c.rect(bx + 41, base - 168, 6, 12, L((80, 50, 40), (255, 210, 130)))
    c.ell(bx + 29, base - 186, bx + 49, base - 166, L((200, 70, 50), (210, 110, 70)))
    c.rect(bx + 38, base - 194, 2, 8, cant)
    c.rect(bx + 35, base - 191, 8, 2, cant)
    for tx in range(bx + 28, bx + 50, 4):
        c.rect(tx, base - 146, 2, 8, L((80, 50, 40), (255, 200, 120)))
    # Cúpula principal.
    c.rect(bx - 34, base - 128, 44, 24, fach)
    c.ell(bx - 36, base - 158, bx + 12, base - 110, L((196, 60, 48), (200, 100, 64)))
    c.rect(bx - 36, base - 128, 49, 20, fach)
    for i in range(-30, 10, 6):
        c.line([(bx + i, base - 129), (bx - 12 + (i + 12) // 2, base - 154)], L((236, 120, 80), (230, 150, 100)))
    c.rect(bx - 15, base - 166, 6, 9, cant)
    c.rect(bx - 13, base - 172, 2, 6, cant)
    for tx in range(bx - 30, bx + 8, 6):
        c.rect(tx, base - 124, 3, 7, L((90, 60, 50), (255, 214, 140)))
    # Portada de cantera.
    c.rect(bx - 22, base - 86, 44, 86, cant)
    c.rect(bx - 12, base - 40, 24, 40, L((110, 64, 40), (255, 190, 100)))
    c.ell(bx - 12, base - 52, bx + 11, base - 28, L((110, 64, 40), (255, 190, 100)))
    c.ell(bx - 7, base - 78, bx + 6, base - 65, L((90, 120, 160), (255, 220, 150)))
    for cx_ in (bx - 18, bx + 15):
        c.rect(cx_, base - 84, 3, 84, mix((214, 182, 150), (140, 110, 90), 0.3))
    c.glow(bx, base - 90, 90, (255, 196, 110), 0.3)
    c.glow(bx, base - 20, 40, (255, 180, 90), 0.35)

    # Faroles de pared.
    for fx in range(18, AW, 58):
        if 262 < fx < 380:
            continue
        c.rect(fx, base - 44, 5, 1, (40, 36, 44))
        c.rect(fx + 4, base - 44, 1, 3, (40, 36, 44))
        c.rect(fx + 3, base - 41, 3, 5, L((60, 60, 70), (255, 220, 140)))
        c.glow(fx + 4, base - 38, 16, (255, 196, 110), 0.45)
    # Banqueta.
    c.rect(0, base, AW, 8, (176, 160, 150))
    c.rect(0, base, AW, 1, (210, 196, 186))


def callejon_near(c: Capa):
    r = c.r
    # Empedrado.
    suelo = 304
    c.rect(0, suelo, AW, AH - suelo, (112, 98, 96))
    fila = 0
    y = suelo + 1
    while y < AH:
        alto = 3 + fila // 2
        x = -((fila * 7) % 11)
        while x < AW:
            w = r.randint(alto + 3, alto * 2 + 4)
            tono = r.choice([(150, 134, 126), (162, 146, 134), (138, 124, 120), (170, 152, 136)])
            c.ell(x + 1, y, x + w - 1, y + alto - 1, tono)
            c.rect(x + 2, y, max(1, w - 5), 1, mix(tono, (255, 255, 255), 0.25))
            x += w
        y += alto
        fila += 1

    # Marco izquierdo: casa magenta con bugambilia y balcón.
    c.rect(0, 70, 92, 240, (196, 56, 104))
    c.rect(86, 70, 6, 240, (150, 40, 84))
    c.rect(0, 64, 96, 6, (214, 182, 150))
    c.rect(18, 140, 40, 64, (214, 182, 150))
    c.rect(22, 144, 32, 58, L((60, 60, 92), (255, 196, 110)))
    c.rect(37, 144, 2, 58, L((90, 70, 80), (210, 140, 80)))
    c.glow(38, 176, 30, (255, 190, 110), 0.35)
    for bx in range(12, 66, 3):
        c.rect(bx, 196, 1, 12, (34, 30, 40))
    c.rect(12, 196, 54, 1, (34, 30, 40))
    c.rect(12, 207, 54, 2, (34, 30, 40))
    c.rect(18, 240, 46, 70, (120, 66, 42))
    c.rect(40, 240, 2, 70, (90, 48, 30))
    c.rect(14, 236, 54, 4, (214, 182, 150))
    _bugambilia(c, 0, 60, 120, 120)

    # Marco derecho: casa azul cobalto con farol de hierro.
    c.rect(560, 40, 80, 270, (58, 96, 176))
    c.rect(560, 40, 4, 270, (40, 70, 136))
    c.rect(556, 34, 84, 6, (214, 182, 150))
    c.rect(584, 120, 36, 56, (214, 182, 150))
    c.rect(588, 124, 28, 50, L((60, 60, 92), (255, 210, 130)))
    c.glow(602, 150, 26, (255, 190, 110), 0.3)
    c.rect(586, 230, 40, 80, (98, 60, 40))
    c.rect(582, 226, 48, 4, (214, 182, 150))
    for i in range(3):  # macetas
        mx = 568 + i * 26
        c.rect(mx, 296, 10, 8, (190, 96, 60))
        c.ell(mx - 3, 286, mx + 12, 298, (70, 130, 70))
        c.pix(mx + 2, 289, (250, 90, 120))
        c.pix(mx + 7, 288, (250, 200, 80))
    # Farol.
    c.rect(536, 150, 26, 2, (30, 28, 36))
    c.line([(540, 151), (556, 140)], (30, 28, 36))
    c.rect(538, 152, 1, 4, (30, 28, 36))
    c.poly([(532, 156), (544, 156), (546, 160), (530, 160)], (30, 28, 36))
    c.rect(532, 160, 12, 14, L((120, 130, 140), (255, 226, 150)))
    c.rect(537, 160, 2, 14, (30, 28, 36))
    c.rect(530, 174, 16, 2, (30, 28, 36))
    c.glow(538, 166, 44, (255, 200, 120), 0.5)
    _bugambilia(c, 548, 20, 92, 70)

    # Papel picado cruzando el callejón.
    colores = [(236, 60, 130), (250, 150, 40), (250, 214, 60), (70, 190, 120), (60, 150, 230),
               (160, 90, 220), (240, 80, 70)]
    for k, (y0, comba) in enumerate(((22, 18), (44, 22), (68, 16))):
        x0, x1 = 92, 560
        n = 22
        for i in range(n + 1):
            t = i / n
            x = x0 + (x1 - x0) * t
            y = y0 + comba * 4 * t * (1 - t)
            if i < n:
                xn = x0 + (x1 - x0) * (i + 1) / n
                yn = y0 + comba * 4 * ((i + 1) / n) * (1 - (i + 1) / n)
                c.line([(x, y), (xn, yn)], (60, 50, 60))
            if i % 1 == 0 and i < n:
                col = colores[(i + k * 3) % len(colores)]
                fx = int(x + 3)
                fy = int(y + 1)
                c.rect(fx, fy, 14, 14, col)
                # Calado: figuritas recortadas.
                for hx, hy in ((3, 3), (9, 3), (6, 6), (3, 9), (9, 9), (5, 11), (8, 11)):
                    c.pix(fx + hx, fy + hy, (0, 0, 0, 0))
                c.rect(fx + 5, fy + 4, 4, 1, (0, 0, 0, 0))
                for zx in range(0, 14, 2):
                    c.pix(fx + zx, fy + 14, col)
                c.pix(x + 1, y + 1, L(None, (255, 236, 170)))
                c.glow(x + 1, y + 2, 4, (255, 220, 150), 0.4)


def _bugambilia(c: Capa, x0, y0, w, h):
    r = c.r
    for _ in range(int(w * h / 18)):
        x = x0 + r.randint(0, w)
        y = y0 + int(h * r.random() ** 1.6)
        c.rect(x, y, 3, 2, (54, 104, 60))
    for _ in range(int(w * h / 10)):
        x = x0 + r.randint(0, w)
        y = y0 + int(h * r.random() ** 1.9)
        col = r.choice([(222, 40, 132), (240, 80, 160), (196, 30, 110), (250, 130, 190)])
        c.rect(x, y, 2, 2, col)
    for _ in range(8):  # ramas que cuelgan
        x = x0 + r.randint(0, w)
        largo = r.randint(20, 60)
        for i in range(largo):
            if r.random() < 0.7:
                c.pix(x + int(math.sin(i * 0.2) * 2), y0 + h // 2 + i, r.choice([(54, 104, 60), (222, 40, 132)]))


# =========================================================================================
# Cenote: poza turquesa con raíces colgantes, bajo una boca abierta a la selva
# =========================================================================================

PIEDRA = [(232, 214, 170), (208, 186, 140), (182, 158, 116), (150, 128, 98), (116, 98, 82), (84, 72, 66)]
MUSGO = [(70, 120, 66), (96, 146, 78), (126, 170, 92)]


def _roca(c: Capa, x, y, semilla, oscuro=0.0):
    """Piedra caliza con estratos, grietas, manchas de agua y musgo."""
    n = ruido(x, y, 28, semilla)
    w = ruido(x, y * 0.4, 14, semilla + 7)
    banda = (y + n * 18) / 11
    f = banda - math.floor(banda)
    t = 0.15 + n * 0.55 + oscuro
    if f < 0.12:
        t += 0.28  # grieta entre estratos
    elif f < 0.3:
        t -= 0.1  # borde iluminado del estrato
    t += max(0.0, ruido(x * 3, y * 0.08, 10, semilla + 3) - 0.62) * 1.4  # escurrimientos
    if w > 0.68 and oscuro < 0.4:
        return paleta_tramada(MUSGO, (w - 0.68) * 3, x, y)
    return paleta_tramada(PIEDRA, t, x, y)


def cenote_far(c: Capa):
    r = c.r
    # Pared del fondo de piedra caliza.
    borde = suave(perfil(r, 118, 12, 0.6), 2)
    for x in range(AW):
        h = int(borde[x])
        for y in range(h, 262):
            prof = max(0.0, (y - 200) / 70) * 0.35
            c.pix(x, y, _roca(c, x, y, 11, prof))
    # Selva en el borde superior.
    for _ in range(90):
        x = r.randint(-10, AW + 10)
        y = int(borde[max(0, min(AW - 1, x))]) + r.randint(-6, 6)
        rad = r.randint(6, 15)
        col = r.choice([(54, 110, 64), (70, 132, 70), (44, 92, 60), (96, 150, 76)])
        c.ell(x - rad, y - rad, x + rad, y + rad // 2, col)
        c.ell(x - rad // 2, y - rad, x + rad // 4, y - rad // 3, mix(col, (180, 220, 120), 0.3))
    for _ in range(6):  # palmas altas
        x = r.randint(20, AW - 20)
        y = int(borde[x]) - 8
        top = y - r.randint(22, 40)
        c.line([(x, y), (x + 3, top)], (120, 100, 76), 2)
        for ang in range(0, 360, 40):
            a = math.radians(ang + r.randint(-8, 8))
            c.line([(x + 3, top), (x + 3 + math.cos(a) * 14, top + math.sin(a) * 6 + 4)], (64, 126, 70), 2)
    # Cascada delgada.
    for y in range(int(borde[402]) + 6, 262):
        c.rect(400, y, 4, 1, r.choice([(220, 240, 250), (180, 220, 240), (240, 250, 255)]))
    # Agua turquesa con reflejos y cáusticas.
    for y in range(258, AH):
        t = (y - 258) / (AH - 258)
        for x in range(AW):
            col = paleta_tramada([(96, 222, 220), (52, 190, 206), (30, 144, 180), (20, 102, 150)], t * 1.1, x, y)
            n = ruido(x, y * 3, 12, 5, 2)
            if 0.47 < n < 0.53:
                col = mix(col, (210, 255, 250), 0.6)
            c.pix(x, y, col)
    c.rect(0, 258, AW, 1, (210, 250, 250))
    for x in range(0, AW):  # reflejo de la pared
        if ruido(x, 0, 6, 9) > 0.55:
            c.rect(x, 259, 1, 2 + int(ruido(x, 1, 4, 3) * 4), (150, 170, 140))
    # Bioluminiscencia de noche.
    for _ in range(46):
        x = r.randint(0, AW)
        y = r.randint(262, AH)
        c.foco(x, y, (110, 255, 230), r=r.randint(3, 9), fuerza=0.42)


def cenote_mid(c: Capa):
    r = c.r
    # Haces de sol de día; de luna de noche.
    for i in range(6):
        x0 = 150 + i * 70 + r.randint(-10, 10)
        w = r.randint(10, 22)
        for y in range(60, 300):
            t = (y - 60) / 240
            xa = x0 + t * 60
            for x in range(int(xa), int(xa + w * (1 + t))):
                if 0 <= x < AW and BAYER[y & 3][x & 3] < 6:
                    c.pix(x, y, L((255, 250, 214, 96), (150, 190, 255, 60)))
    # Raíces colgantes.
    for _ in range(26):
        x = r.randint(10, AW - 10)
        largo = r.randint(120, 290)
        fase = r.uniform(0, 6)
        for y in range(0, largo):
            xx = x + math.sin(y * 0.03 + fase) * 4
            c.pix(xx, y, (92, 74, 58))
            if r.random() < 0.18:
                lado = r.choice((-1, 1))
                c.rect(xx + lado * 2 - (lado < 0), y, 2, 2, r.choice(MUSGO))
    # Muelle de madera y escalera a la izquierda.
    c.rect(0, 254, 150, 6, (132, 92, 58))
    c.rect(0, 254, 150, 1, (176, 128, 84))
    for px_ in range(6, 150, 24):
        c.rect(px_, 260, 4, 24, (96, 66, 44))
    for i in range(6):
        c.rect(150 + i * 6, 254 + i * 4, 8, 2, (132, 92, 58))
    c.rect(0, 240, 150, 1, (110, 76, 50))
    for px_ in range(4, 150, 16):
        c.rect(px_, 240, 1, 14, (110, 76, 50))
    # Velas en el muelle.
    for vx in (20, 52, 88, 122):
        c.rect(vx, 249, 2, 5, L((236, 226, 200), (250, 240, 210)))
        c.pix(vx, 248, L(None, (255, 214, 120)))
        c.glow(vx + 1, 248, 16, (255, 190, 100), 0.5)
    # Rocas en el agua.
    for rx, ry, rw in ((260, 292, 30), (470, 302, 40), (560, 278, 24)):
        for y in range(ry - rw // 3, ry + 3):
            for x in range(rx - rw, rx + rw):
                if ((x - rx) / rw) ** 2 + ((y - ry) / (rw / 3)) ** 2 <= 1:
                    c.pix(x, y, _roca(c, x, y, 21, 0.15))
        c.rect(rx - rw + 2, ry + 2, rw * 2 - 4, 1, (200, 240, 240))


def cenote_near(c: Capa):
    r = c.r
    # Techo y paredes de roca que enmarcan la boca del cenote.
    for x in range(AW):
        u = (x - 320) / 320
        techo = 6 + 80 * abs(u) ** 2.6 + math.sin(x * 0.07) * 4 + math.sin(x * 0.23) * 2
        pared = 0.80 + 0.05 * math.sin(x * 0.0)
        for y in range(AH):
            dentro = y < techo
            if abs(u) > 0.80 + 0.06 * math.sin(y * 0.03) + 0.04 * math.sin(y * 0.11):
                dentro = True
            if not dentro:
                continue
            c.pix(x, y, _roca(c, x, y, 31, 0.42 + (0.1 if y < techo - 4 else 0)))
    # Estalactitas.
    for _ in range(34):
        x = r.randint(0, AW)
        u = (x - 320) / 320
        y0 = int(6 + 80 * abs(u) ** 2.6)
        largo = r.randint(6, 32)
        w = r.randint(2, 5)
        c.poly([(x - w, y0 - 3), (x + w, y0 - 3), (x, y0 + largo)], (124, 104, 84))
        c.line([(x - w + 1, y0 - 2), (x, y0 + largo - 2)], (176, 150, 112))
        c.pix(x, y0 + largo + 2, L((200, 240, 250), (120, 230, 220)))
    # Rocas y helechos del frente.
    for x in range(AW):
        h = 334 + math.sin(x * 0.03) * 8 + math.sin(x * 0.11) * 3
        if 200 < x < 440:
            h += 18
        for y in range(int(h), AH):
            c.pix(x, y, _roca(c, x, y, 41, 0.38 if y > h + 2 else 0.05))
    for _ in range(16):
        x = r.choice([r.randint(0, 200), r.randint(440, AW)])
        y = r.randint(322, 340)
        for i in range(7):
            a = math.pi * (0.1 + 0.8 * i / 6)
            ex = x - math.cos(a) * 16
            ey = y - math.sin(a) * 14
            c.line([(x, y), (ex, ey)], (64, 128, 70))
            for j in range(1, 6):
                t = j / 6
                c.pix(x + (ex - x) * t + 1, y + (ey - y) * t, (98, 166, 86))


ESCENAS = {
    "volcanes": ("volcanes", {"far": volcanes_far, "mid": volcanes_mid, "near": volcanes_near}),
    "callejon": ("callejon", {"far": callejon_far, "mid": callejon_mid, "near": callejon_near}),
    "cenote": ("cenote", {"far": cenote_far, "mid": cenote_mid, "near": cenote_near}),
}
