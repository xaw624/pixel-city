"""Era Glacial: manada de mamuts, fogata en la cueva y aurora sobre el glaciar."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, mix, paleta_tramada, perfil,
                      montana, rellenar_perfil, ruido, sombrear_perfil, suave, volumen)

NIEVE_L = (244, 248, 254)
NIEVE_M = (212, 226, 244)
NIEVE_S = (162, 184, 216)
HIELO_L = (164, 224, 242)
HIELO_M = (108, 178, 214)
HIELO_S = (68, 126, 172)
PINO_L = (54, 92, 86)
PINO_S = (30, 56, 60)
ROCA_CUEVA = [(134, 114, 102), (110, 92, 84), (86, 72, 68), (64, 54, 54), (44, 38, 42)]


# ---------------------------------------------------------------- helpers glaciales

def _pico_alpino(c: Capa, picos, base_y, linea_nieve=0.48, bruma=(184, 206, 232)):
    """Cordillera alpina de picos irregulares con aristas, facetas, canaletas y nieve tramada."""
    nieve = [NIEVE_L, NIEVE_M, NIEVE_S, (128, 150, 192)]
    roca = [(150, 162, 188), (118, 130, 160), (86, 98, 132), (60, 70, 102)]
    montana(c, picos, base_y, roca, nieve, bruma=bruma, linea_nieve=linea_nieve, bruma_alto=90,
            semilla=base_y)


def _pino_nevado(c: Capa, x, base, alto, col_l=PINO_L, col_s=PINO_S, con_nieve=True):
    """Abeto nevado en pixel art con pisos dentados y gorros de nieve."""
    ancho = max(5, int(alto * 0.42))
    pisos = max(3, alto // 7)
    c.rect(x - 1, base - max(2, alto // 10), 3, max(2, alto // 10), (74, 52, 42))
    for i in range(pisos):
        y0 = base - alto + i * (alto * 0.9) / pisos
        y1 = y0 + (alto * 0.9) / pisos * 1.45
        w = ancho * (i + 1.3) / (pisos + 0.5)
        c.poly([(x, y0), (x - w / 2, y1), (x + w / 2, y1)], col_l)
        c.poly([(x, y0), (x + w / 2, y1), (x + 1, y1)], col_s)
        if con_nieve:
            yn = y0 + (y1 - y0) * 0.52
            wn = w * 0.54
            c.poly([(x, y0), (x - wn / 2, yn), (x, yn + 1), (x + wn / 2, yn)], NIEVE_L)
            c.poly([(x, y0), (x + wn / 2, yn), (x + 1, yn + 1)], NIEVE_M)


def _mamut(c: Capa, x, y, esc=1.0, flip=1, paso=0, luz=(150, 104, 70), med=(112, 74, 52),
           sombra=(76, 50, 40), colmillo=(242, 232, 204), oscuro=(50, 34, 32), plano=False):
    """Mamut lanudo con volumen y pelaje en mechones, cabeza en domo, joroba nevada y colmillos.
    Con `plano` sale de un solo tono por parte (pintura rupestre)."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    # Patas lejanas en sombra, con flecos.
    for lx, d in ((-20, -paso), (18, paso)):
        c.poly([pt(lx - 5, -30), pt(lx + 5, -30), pt(lx + 5 + d, 0), pt(lx - 5 + d, 0)], sombra if plano else oscuro)
    f = c if plano else Capa(c.noche, 7)
    # Silueta: lomo abombado, cabeza en domo, trompa colgando.
    cuerpo = [(-46, -28), (-48, -46), (-38, -60), (-16, -67), (6, -70), (18, -76), (24, -84),
              (32, -86), (40, -80), (44, -68), (47, -52), (49, -34), (51, -18), (55, -8), (50, -5),
              (45, -18), (41, -36), (34, -44), (26, -40), (24, -24), (-40, -24)]
    f.poly([pt(px, py) for px, py in cuerpo], med)
    # Mechones largos colgando de la panza y los flancos.
    for i, fx in enumerate(range(-44, 26, 4)):
        largo = (9, 6, 11, 7)[i % 4]
        f.poly([pt(fx, -27), pt(fx + 2, -27 + largo), pt(fx + 4, -27)], med)
    # Patas cercanas, gruesas, con pelo hasta el tobillo.
    for lx, d in ((-28, paso), (10, -paso)):
        f.poly([pt(lx - 7, -34), pt(lx + 7, -34), pt(lx + 6 + d, -3), pt(lx - 6 + d, -3)], med)
        f.poly([pt(lx - 7 + d, -6), pt(lx + 7 + d, -6), pt(lx + 6 + d, 0), pt(lx - 6 + d, 0)], med)
    if not plano:
        def pelaje(px_, py_):
            return (ruido(px_ * 2.6, py_ * 0.32, 5, 9, 2) - 0.5) * 0.55
        volumen(f, [luz, med, sombra, oscuro], t0=0.05, t1=0.80, vert=0.35, textura=pelaje,
                borde=mix(luz, (236, 214, 176), 0.35), sol=-1)
        c.pegar(f)
        # Mechones oscuros que marcan el pelo largo.
        for fx in range(-40, 24, 6):
            c.line([pt(fx, -40), pt(fx + 1, -29), pt(fx, -22)], oscuro)
        # Nieve en polvo sobre la joroba y la cabeza.
        c.line([pt(-30, -63), pt(-14, -67), pt(6, -70), pt(18, -76)], NIEVE_M, w=max(1, int(round(1.5 * esc))))
        c.line([pt(-22, -66), pt(-6, -68), pt(12, -73)], NIEVE_L)
        # Oreja pequeña y ojo con brillo.
        c.poly([pt(26, -66), pt(31, -70), pt(32, -60), pt(27, -58)], oscuro)
        c.pix(*pt(37, -68), (24, 20, 22))
        c.pix(*pt(36, -69), (210, 196, 170))
        # Uñas claras.
        for lx, d in ((-28, paso), (10, -paso)):
            for k in (-4, 0, 4):
                c.pix(*pt(lx + d + k, -1), (196, 182, 156))
    # Colmillo curvo de marfil (dos tonos) y colita.
    col_pts = [pt(42, -50), pt(52, -36), pt(64, -36), pt(71, -46)]
    c.line(col_pts, colmillo, w=max(1, int(round(3 * esc))))
    c.line([pt(44, -48), pt(53, -35), pt(63, -35)], (198, 184, 154), w=1)
    c.line([pt(-46, -44), pt(-52, -36), pt(-51, -27)], sombra, w=max(1, int(esc)))


def _smilodon(c: Capa, x, y, esc=1.0, flip=1):
    """Tigre dientes de sable en pixel art con pelaje leonado, manchas y colmillos."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    luz, med, sombra, panza = (212, 166, 108), (174, 126, 78), (114, 78, 52), (232, 206, 162)
    # Patas lejanas.
    c.line([pt(-24, -22), pt(-28, -10), pt(-25, 0)], sombra, w=max(2, int(4 * esc)))
    c.line([pt(14, -22), pt(16, -10), pt(14, 0)], sombra, w=max(2, int(4 * esc)))
    # Cuerpo felino musculoso.
    cuerpo = [(-32, -26), (-18, -32), (4, -31), (18, -36), (25, -42), (34, -45), (42, -43),
              (45, -39), (42, -35), (34, -33), (26, -28), (18, -22), (4, -19), (-20, -19), (-30, -22)]
    c.poly([pt(px, py) for px, py in cuerpo], med)
    c.line([pt(-28, -28), pt(-14, -32), pt(6, -31), pt(22, -40), pt(34, -45), pt(42, -43)], luz, w=max(1, int(2 * esc)))
    c.poly([pt(-18, -21), pt(16, -21), pt(22, -26), pt(14, -19), pt(-18, -19)], panza)
    # Patas cercanas y cola corta.
    c.line([pt(-20, -20), pt(-18, -9), pt(-21, 0)], med, w=max(2, int(5 * esc)))
    c.line([pt(20, -23), pt(22, -10), pt(21, 0)], med, w=max(2, int(5 * esc)))
    c.line([pt(-32, -26), pt(-38, -22), pt(-39, -16)], sombra, w=max(2, int(3 * esc)))
    # Oreja, manchas sutiles, colmillo de sable y ojo nocturno.
    c.poly([pt(28, -43), pt(31, -49), pt(34, -44)], sombra)
    for mx, my in ((-14, -26), (-4, -25), (6, -27), (-22, -24)):
        c.pix(*pt(mx, my), sombra)
    c.line([pt(40, -36), pt(41, -27)], (246, 242, 232), w=max(1, int(1.5 * esc)))
    ex, ey = pt(36, -42)
    c.pix(ex, ey, L((54, 44, 34), (255, 224, 118)))
    c.glow(ex, ey, 4, (255, 210, 100), 0.55)


def _roca_cueva(x, y, semilla, osc=0.0):
    n = ruido(x, y, 24, semilla)
    estr = (y + n * 16) / 10
    f = estr - math.floor(estr)
    t = 0.2 + n * 0.48 + osc
    if f < 0.14:
        t += 0.28
    elif f < 0.28:
        t -= 0.08
    return paleta_tramada(ROCA_CUEVA, t, x, y)


def _fogata(c: Capa, cx, cy, esc=1.0):
    """Fogata pixel art con piedras, leños, brasas, flamas L y chispas."""
    # Círculo de piedras.
    for i in range(7):
        a = math.pi * (i / 6)
        px = int(cx + math.cos(a) * 20 * esc)
        py = int(cy + math.sin(a) * 5 * esc)
        c.ell(px - int(4 * esc), py - int(3 * esc), px + int(4 * esc), py + int(2 * esc), (118, 106, 98))
        c.pix(px - 1, py - 1, (164, 152, 140))
    # Leños cruzados y brasas encendidas.
    c.line([(cx - 16 * esc, cy + 2), (cx + 14 * esc, cy - 6 * esc)], (94, 62, 42), w=max(2, int(4 * esc)))
    c.line([(cx + 16 * esc, cy + 2), (cx - 14 * esc, cy - 6 * esc)], (74, 48, 34), w=max(2, int(4 * esc)))
    for bx in range(int(cx - 10 * esc), int(cx + 11 * esc), 3):
        c.pix(bx, int(cy - 1), L((220, 90, 36), (255, 130, 48)))
    # Flamas por capas (siempre encendidas, con halo grande de noche).
    c.poly([(cx - 12 * esc, cy - 1), (cx - 9 * esc, cy - 16 * esc), (cx - 3 * esc, cy - 30 * esc),
            (cx + 3 * esc, cy - 18 * esc), (cx + 8 * esc, cy - 25 * esc), (cx + 12 * esc, cy - 8 * esc),
            (cx + 11 * esc, cy - 1)], L((238, 108, 38), (255, 128, 42)))
    c.poly([(cx - 7 * esc, cy - 1), (cx - 3 * esc, cy - 18 * esc), (cx + 2 * esc, cy - 21 * esc),
            (cx + 7 * esc, cy - 1)], L((252, 186, 66), (255, 214, 96)))
    c.poly([(cx - 3 * esc, cy - 1), (cx, cy - 11 * esc), (cx + 3 * esc, cy - 1)], (255, 246, 194))
    c.glow(cx, cy - 12 * esc, int(52 * esc), (255, 150, 60), 0.55)
    c.glow(cx, cy - 8 * esc, int(22 * esc), (255, 210, 110), 0.5)
    # Chispas subiendo.
    for dx, dy in ((-8, -34), (5, -40), (-2, -48), (11, -30), (-12, -26)):
        c.foco(int(cx + dx * esc), int(cy + dy * esc), (255, 214, 108), r=2, fuerza=0.5)


# =========================================================================================
# 1. Manada de Mamuts: cordillera, glaciar, manada cruzando la tundra y campamento
# =========================================================================================

def mamuts_far(c: Capa):
    r = c.r
    _pico_alpino(c, [(110, 128, 156), (278, 162, 132), (452, 112, 168), (598, 148, 140)], 308, linea_nieve=0.46)
    # Lengua de glaciar que baja serpenteando del pico mayor: bordes irregulares, ojivas (bandas
    # curvas) y grietas transversales, con nieve encima en la parte alta.
    for y in range(176, 290):
        t = (y - 176) / 114
        hw = 5 + 34 * t ** 0.8 + (ruido(0, y, 6, 81) - 0.5) * 6
        cx = 446 + math.sin(t * 3.1 + 0.4) * 14 * t
        for x in range(int(cx - hw), int(cx + hw) + 1):
            if not (0 <= x < AW):
                continue
            u = (x - cx) / max(1.0, hw)
            if abs(u) > 0.92 + (ruido(x, y, 4, 82) - 0.5) * 0.3:
                continue
            arco = y - 10 * (1 - u * u) * t
            ojiva = (arco / 9) % 1
            tt = 0.18 + abs(u) * 0.45 + (0.25 if u > 0.15 else 0) + (0.22 if ojiva < 0.22 else 0)
            col = paleta_tramada([HIELO_L, HIELO_M, HIELO_S], tt, x, y)
            if ojiva < 0.08 and abs(u) < 0.8 and ruido(x, y, 5, 83) > 0.4:
                col = (52, 98, 150)
            if t < 0.35 and ruido(x, y * 1.5, 7, 84) > 0.48 - t:
                col = NIEVE_L if u < 0.1 else NIEVE_M
            c.pix(x, y, col)
    # Valle nevado lejano y pinos en el horizonte.
    loma = suave(perfil(r, 274, 4, 0.5), 2)
    rellenar_perfil(c, loma, NIEVE_M, hasta=320)
    for i in range(22):
        px = 14 + i * 29 + r.randint(-8, 8)
        _pino_nevado(c, px, int(loma[max(0, min(AW - 1, px))]) + 4, r.randint(16, 28),
                     (68, 96, 112), (46, 70, 88), con_nieve=True)


def mamuts_mid(c: Capa):
    r = c.r
    # Tundra nevada con lomas suaves y sombras azules tramadas.
    suelo = suave(perfil(r, 284, 7, 0.52), 3)
    sombrear_perfil(c, suelo, NIEVE_L, NIEVE_M, borde=(252, 254, 255), hasta=AH)
    # Sombra azulada de relieve en el fondo del valle.
    for y in range(304, AH):
        for x in range(AW):
            n = ruido(x, y * 2.5, 22, 6, 2)
            if n > 0.58 and (n - 0.58) * 32 > BAYER[y & 3][x & 3]:
                c.pix(x, y, NIEVE_S)

    # Arroyo helado zigzagueando por la tundra.
    for y in range(296, AH):
        t = (y - 296) / (AH - 296)
        cx = 230 + math.sin(t * 4.0 + 1.2) * 46 * t
        w = 4 + t * 18
        for x in range(int(cx - w / 2), int(cx + w / 2)):
            if 0 <= x < AW:
                c.pix(x, y, HIELO_L if (x + y) % 5 == 0 else HIELO_M)

    # Manada de 4 mamuts lanudos cruzando (el líder en torno a heroX=0.42).
    for i, (mx, sc) in enumerate(((162, 1.05), (258, 0.88), (336, 0.68), (398, 0.52))):
        my = int(suelo[mx]) + 10 + (12 if i == 0 else 6)
        _mamut(c, mx, my, esc=sc, flip=1, paso=3 if i % 2 else -3)
        # Sombra en la nieve bajo el mamut.
        c.ell(mx - int(36 * sc), my - 2, mx + int(34 * sc), my + 3, NIEVE_S)

    # Campamento prehistórico a la derecha: tipis de piel y fogata cálida.
    for tx, tw, th in ((494, 18, 22), (522, 22, 26), (546, 15, 18)):
        ty = int(suelo[tx]) + 8
        c.poly([(tx - tw // 2, ty), (tx, ty - th), (tx + tw // 2, ty)], (152, 114, 84))
        c.poly([(tx, ty - th), (tx + tw // 2, ty), (tx + 2, ty)], (110, 80, 62))
        c.line([(tx - 3, ty - th - 4), (tx + 2, ty - th + 4)], (86, 62, 46))
        c.line([(tx + 3, ty - th - 4), (tx - 2, ty - th + 4)], (86, 62, 46))
        # Puerta del tipi iluminada desde dentro de noche.
        c.poly([(tx - 3, ty), (tx, ty - 7), (tx + 3, ty)], L((62, 44, 36), (255, 186, 94)))
    _fogata(c, 509, int(suelo[509]) + 10, esc=0.42)

    # Bosquecillo de pinos nevados a los lados.
    for px, h in ((20, 56), (48, 72), (76, 48), (568, 52), (596, 68), (624, 58)):
        _pino_nevado(c, px, int(suelo[px]) + 14, h)


def mamuts_near(c: Capa):
    r = c.r
    # Bancos de nieve altos en las esquinas (bajada suave al centro).
    borde = perfil(r, 336, 8, 0.55)
    borde = suave([borde[x] + 13 * math.exp(-((x - 320) / 145) ** 2) for x in range(AW)], 3)
    sombrear_perfil(c, borde, NIEVE_L, NIEVE_S, borde=(255, 255, 255), hasta=AH)
    # Matas de pasto seco de tundra asomando entre la nieve.
    for i in range(42):
        x = r.randint(6, 210) if i % 2 else r.randint(430, 634)
        y = int(borde[x]) + r.randint(1, 10)
        h = r.randint(8, 22)
        c.line([(x, y), (x + r.randint(-5, 5), y - h)], r.choice([(168, 134, 82), (134, 102, 62), (196, 166, 110)]))
    # Dos grandes pinos nevados enmarcando las esquinas.
    _pino_nevado(c, 16, 356, 168, (34, 62, 62), (20, 40, 46))
    _pino_nevado(c, 620, 354, 186, (34, 62, 62), (20, 40, 46))


# =========================================================================================
# 2. Fogata en la Cueva: refugio prehistórico con pinturas rupestres mirando al valle
# =========================================================================================

def cueva_far(c: Capa):
    r = c.r
    _pico_alpino(c, [(196, 148, 146), (376, 120, 166), (506, 158, 136)], 308, linea_nieve=0.48)
    loma = suave(perfil(r, 286, 5, 0.5), 2)
    rellenar_perfil(c, loma, NIEVE_M, hasta=324)
    for i in range(14):
        px = 136 + i * 28 + r.randint(-6, 6)
        _pino_nevado(c, px, int(loma[px]) + 3, r.randint(14, 24), (66, 94, 110), (44, 68, 86))


def cueva_mid(c: Capa):
    r = c.r
    # Valle nevado exterior con pinos y un mamut lejano.
    suelo = suave(perfil(r, 298, 5, 0.5), 2)
    sombrear_perfil(c, suelo, NIEVE_L, NIEVE_M, hasta=AH)
    for px, h in ((178, 52), (206, 66), (416, 58), (448, 72), (476, 48)):
        _pino_nevado(c, px, int(suelo[px]) + 8, h)
    _mamut(c, 314, int(suelo[314]) + 10, esc=0.46, flip=1)

    # Suelo rocoso dentro de la boca de la cueva + piel + fogata central.
    piso = suave(perfil(r, 328, 4, 0.55), 2)
    for x in range(AW):
        for y in range(int(piso[x]), AH):
            # Luz cálida de la fogata sobre las piedras del suelo (fundido suave).
            dist = abs(x - 320) / 150.0
            col = _roca_cueva(x, y, 61, 0.25)
            if dist < 1:
                f = (1 - dist) ** 1.6
                col = L(mix(col, (196, 136, 86), f * 0.25),
                        mix(nocturno_hielo(col), (236, 142, 68), f * 0.62))
            c.pix(x, y, col)
    # Piel cosida a la izquierda y lanzas de sílex a la derecha.
    c.poly([(114, 344), (144, 330), (186, 334), (196, 350), (124, 354)], (146, 106, 72))
    c.line([(122, 342), (146, 333), (182, 336)], (184, 144, 102))
    for lx0, ly0, lx1, ly1 in ((502, 352, 542, 212), (514, 352, 550, 224)):
        c.line([(lx0, ly0), (lx1, ly1)], (126, 90, 62), w=2)
        c.poly([(lx1 - 3, ly1 + 8), (lx1 + 2, ly1 - 7), (lx1 + 5, ly1 + 9)], (196, 200, 208))
    # Fogata protagonista al centro (heroX=0.5).
    _fogata(c, 320, 344, esc=1.15)


def cueva_near(c: Capa):
    r = c.r
    # Arco de roca caliza enmarcando la boca (centro amplio y despejado, como el cenote).
    for x in range(AW):
        u = (x - 320) / 320
        techo = 24 + 135 * (abs(u) ** 2.4) + math.sin(x * 0.06) * 5 + math.sin(x * 0.19) * 2
        for y in range(AH):
            dentro = y < techo
            if abs(u) > 0.72 + 0.05 * math.sin(y * 0.03) + 0.03 * math.sin(y * 0.11):
                dentro = True
            if not dentro:
                continue
            borde = (abs(y - techo) < 5) or (abs(abs(u) - 0.72) < 0.025)
            col = _roca_cueva(x, y, 73, 0.18 if borde else 0.38)
            c.pix(x, y, col)
    # Estalactitas y carámbanos de hielo colgando del arco.
    for _ in range(28):
        x = r.randint(40, AW - 40)
        u = (x - 320) / 320
        y0 = int(24 + 135 * (abs(u) ** 2.4))
        if y0 > 180:
            continue
        largo = r.randint(8, 30)
        w = r.randint(2, 5)
        c.poly([(x - w, y0 - 2), (x + w, y0 - 2), (x, y0 + largo)], (96, 82, 76))
        c.line([(x - w + 1, y0 - 1), (x, y0 + largo - 1)], (146, 128, 114))
        if r.random() < 0.45:
            c.line([(x, y0 + largo - 2), (x, y0 + largo + r.randint(4, 10))], HIELO_L)
    # Pinturas rupestres en ocre y carbón en las paredes laterales.
    ocre = (198, 106, 58)
    ocre_l = (232, 148, 84)
    _mamut(c, 58, 178, esc=0.42, flip=1, luz=ocre_l, med=ocre, sombra=(142, 72, 44), colmillo=ocre_l,
           plano=True)
    # Cazadores rupestres bajo el mamut.
    for k in range(3):
        cx = 36 + k * 20
        c.line([(cx, 224), (cx + 2, 212)], ocre, w=1)
        c.rect(cx + 1, 208, 3, 3, ocre_l)
        c.line([(cx - 5, 218), (cx + 10, 214)], ocre_l)
        c.line([(cx, 224), (cx - 3, 232)], ocre)
        c.line([(cx + 1, 224), (cx + 4, 232)], ocre)
    # Manos en negativo/positivo en la pared derecha.
    for hx, hy in ((566, 178), (596, 194), (578, 222)):
        c.ell(hx - 5, hy - 6, hx + 5, hy + 6, ocre)
        for k in range(5):
            a = math.radians(-150 + k * 30)
            c.line([(hx, hy), (hx + math.cos(a) * 12, hy + math.sin(a) * 12)], ocre_l, w=2)
    # Resplandor cálido de la fogata sobre las paredes con pinturas de noche.
    c.glow(72, 196, 56, (255, 142, 58), 0.25)
    c.glow(574, 196, 56, (255, 142, 58), 0.25)


# =========================================================================================
# 3. Aurora sobre el Glaciar: cortinas pixel art de aurora, lago helado y dientes de sable
# =========================================================================================

def aurora_far(c: Capa):
    # Cortinas de aurora boreal en pixel art tramado (motivo principal nocturno de la escena).
    bandas = (
        ((72, 255, 180), (42, 204, 186), 54, 18, 0.85),
        ((106, 220, 255), (176, 114, 255), 24, 16, 0.58),
    )
    for idx, (c_bot, c_top, y0, amp, fmax) in enumerate(bandas):
        for x in range(AW):
            yc = y0 + math.sin(x * 0.011 + idx * 1.3) * amp + math.sin(x * 0.029 + idx) * 6
            alto = 64 + math.sin(x * 0.02 + idx * 2.1) * 24
            pliegue = 0.52 + 0.48 * math.sin(x * 0.065 + idx * 1.7)
            for y in range(max(0, int(yc)), min(210, int(yc + alto))):
                u = max(0.0, min(1.0, (y - yc) / max(1, alto)))  # 0 arriba, 1 abajo (borde brillante)
                intens = fmax * pliegue * (u ** 1.35 if u < 0.85 else (1 - u) / 0.15)
                if intens * 16 > BAYER[y & 3][x & 3] + 1:
                    col = mix(c_top, c_bot, u)
                    c.pix(x, y, L(None, col + (210 if u > 0.65 else 155,)))

    # Cordillera ártica alta delante de la aurora.
    _pico_alpino(c, [(74, 144, 134), (240, 108, 158), (414, 142, 140), (570, 116, 156)], 312,
                 linea_nieve=0.54, bruma=(174, 198, 228))


def aurora_mid(c: Capa):
    r = c.r
    # Lago congelado con grietas y reflejo de la aurora de noche.
    for y in range(280, AH):
        t = (y - 280) / (AH - 280)
        for x in range(AW):
            col = paleta_tramada([HIELO_L, HIELO_M, (92, 152, 196)], t * 0.85, x, y)
            if ruido(x * 0.5, y * 2.5, 14, 33, 2) > 0.66:
                col = mix(col, NIEVE_L, 0.45)
            # Reflejo verdoso/violeta de la aurora sobre el hielo de noche.
            onda = 0.5 + 0.5 * math.sin(x * 0.03 + y * 0.12)
            if onda * 10 > BAYER[y & 3][x & 3] + 2:
                col = L(col, mix(nocturno_hielo(col), (72, 238, 178), 0.38))
            c.pix(x, y, col)
    c.rect(0, 280, AW, 1, NIEVE_L)
    # Grietas limpias en el hielo.
    for gx, gy in ((110, 300), (260, 326), (480, 308)):
        c.line([(gx, gy), (gx + 28, gy + 8), (gx + 54, gy + 5)], NIEVE_L)
        c.line([(gx + 28, gy + 8), (gx + 40, gy + 20)], HIELO_S)

    # Bloques de hielo facetados flotando.
    for bx, bw, bh in ((90, 34, 28), (122, 20, 18), (256, 30, 22), (512, 42, 34), (552, 24, 18)):
        c.poly([(bx - bw // 2, 318), (bx - bw // 3, 318 - bh), (bx + bw // 6, 318 - int(bh * 1.15)), (bx + bw // 2, 318)], HIELO_L)
        c.poly([(bx + bw // 6, 318 - int(bh * 1.15)), (bx + bw // 2, 318), (bx + bw // 10, 318)], HIELO_M)
        c.line([(bx - bw // 3, 318 - bh), (bx + bw // 6, 318 - int(bh * 1.15))], NIEVE_L)
        c.rect(bx - bw // 2, 318, bw, 1, NIEVE_L)

    # Risco granítico escarpado coronado de nieve + tigre dientes de sable (heroX=0.6).
    risco = [(312, 326), (332, 292), (354, 270), (374, 262), (424, 261), (446, 276), (464, 300), (476, 326)]
    c.poly(risco, (108, 118, 140))
    c.poly([(404, 261), (424, 261), (446, 276), (464, 300), (476, 326), (414, 326)], (74, 84, 108))
    c.poly([(352, 272), (374, 260), (424, 259), (442, 272), (414, 275), (382, 269)], NIEVE_L)
    c.line([(352, 272), (382, 269), (414, 275), (442, 272)], NIEVE_M)
    _smilodon(c, 392, 262, esc=0.95, flip=1)

    for px, h in ((24, 84), (56, 68), (586, 74), (618, 92)):
        _pino_nevado(c, px, 336, h)


def nocturno_hielo(col):
    return (int(col[0] * 0.4 + 10), int(col[1] * 0.44 + 14), int(col[2] * 0.58 + 36))


def aurora_near(c: Capa):
    r = c.r
    borde = perfil(r, 340, 6, 0.55)
    borde = suave([borde[x] + 11 * math.exp(-((x - 320) / 145) ** 2) for x in range(AW)], 3)
    sombrear_perfil(c, borde, NIEVE_L, NIEVE_S, borde=(255, 255, 255), hasta=AH)
    _pino_nevado(c, 8, 358, 224, (30, 56, 60), (18, 36, 44))
    _pino_nevado(c, 632, 358, 232, (30, 56, 60), (18, 36, 44))


ESCENAS = {
    "manada_mamuts": ("manada_mamuts", {"far": mamuts_far, "mid": mamuts_mid, "near": mamuts_near}),
    "fogata_cueva": ("fogata_cueva", {"far": cueva_far, "mid": cueva_mid, "near": cueva_near}),
    "aurora_glaciar": ("aurora_glaciar", {"far": aurora_far, "mid": aurora_mid, "near": aurora_near}),
}
