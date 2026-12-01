"""Isla Prehistórica: valle de saurios, gran portón y laguna de pterosaurios."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, encendido, mix, paleta_tramada, perfil,
                      rellenar_perfil, ruido, sombrear_perfil, suave)

# Paletas base (luz lateral desde la izquierda).
SELVA_L = (94, 152, 74)
SELVA_M = (60, 112, 62)
SELVA_S = (36, 74, 48)
SELVA_O = (22, 48, 34)
TIERRA_L = (164, 128, 86)
TIERRA_M = (128, 94, 62)
TIERRA_S = (88, 62, 42)
ROCA_PAL = [(154, 148, 140), (126, 122, 120), (98, 96, 102), (72, 72, 82), (50, 52, 62)]
MUSGO_PAL = [(72, 126, 66), (98, 154, 78), (128, 180, 94)]


# ---------------------------------------------------------------- helpers de selva

def _roca_selva(x, y, semilla, osc=0.0):
    n = ruido(x, y, 22, semilla)
    m = ruido(x, y * 0.6, 12, semilla + 5)
    estr = (y + n * 12) / 9
    f = estr - math.floor(estr)
    t = 0.16 + n * 0.52 + osc
    if f < 0.15:
        t += 0.28
    elif f < 0.30:
        t -= 0.10
    if m > 0.68 and osc < 0.45:
        return paleta_tramada(MUSGO_PAL, (m - 0.68) * 3, x, y)
    return paleta_tramada(ROCA_PAL, t, x, y)


def _palmera(c: Capa, x, base, alto, incl=0.14, escala=1.0, osc=0.0):
    """Palmera en pixel art con tronco anillado, cocos y pencas sombreadas."""
    r = c.r
    tr_l = mix((146, 112, 78), (44, 58, 52), osc)
    tr_s = mix((96, 70, 48), (30, 42, 38), osc)
    hoja_l = mix((106, 166, 78), (58, 96, 76), osc)
    hoja_m = mix((64, 120, 62), (44, 78, 64), osc)
    hoja_s = mix((38, 78, 48), (30, 56, 48), osc)
    pasos = max(12, int(alto))
    for i in range(pasos):
        t = i / max(1, pasos - 1)
        px = int(round(x + incl * alto * (t ** 1.35)))
        py = int(round(base - alto * t))
        w = max(2, int(round((4.2 - 2.0 * t) * escala)))
        c.rect(px - w // 2, py, w, 1, tr_s if i % 3 == 0 else tr_l)
        c.pix(px + w // 2, py, tr_s)
    tx = int(round(x + incl * alto))
    ty = int(round(base - alto))
    # Cocos bajo la copa.
    c.rect(tx - 2, ty + 1, 2, 2, tr_s)
    c.rect(tx + 1, ty + 1, 2, 2, tr_s)
    # Pencas arqueadas con hojuelas colgantes.
    angulos = (-165, -135, -105, -75, -45, -15, 10, 170)
    for ang in angulos:
        a = math.radians(ang + r.uniform(-7, 7))
        largo = int((22 + r.uniform(-3, 5)) * escala)
        dx, dy = math.cos(a), math.sin(a)
        for k in range(largo):
            u = k / max(1, largo - 1)
            fx = int(round(tx + dx * k))
            fy = int(round(ty + dy * k * 0.72 + (u * u) * 10 * escala))
            col_top = hoja_l if u < 0.65 else hoja_m
            c.pix(fx, fy, col_top)
            c.pix(fx, fy + 1, hoja_m)
            if k > 2 and k % 2 == 0:
                caida = max(1, int((4 - u * 2.5) * escala))
                c.rect(fx, fy + 1, 1, caida, hoja_s if u > 0.5 else hoja_m)


def _helecho(c: Capa, x, y, tam, col_l, col_m, col_s, n=7, abanico=(-165, -15)):
    """Mata de helechos pixel art con nervadura y hojuelas dentadas."""
    r = c.r
    for i in range(n):
        t = (i + 0.5) / n
        ang = math.radians(abanico[0] + (abanico[1] - abanico[0]) * t + r.uniform(-6, 6))
        largo = int(tam * (0.72 + 0.38 * math.sin(math.pi * t)) * r.uniform(0.9, 1.08))
        dx, dy = math.cos(ang), math.sin(ang)
        for k in range(largo):
            u = k / max(1, largo - 1)
            fx = int(round(x + dx * k))
            fy = int(round(y + dy * k + (u * u) * tam * 0.24))
            c.pix(fx, fy, col_l if u < 0.7 else col_m)
            if k > 2 and k % 2 == 0:
                w = max(1, int(round(math.sin(math.pi * u) * tam * 0.14)))
                nx, ny = -dy, dx
                for sgn in (-1, 1):
                    for j in range(1, w + 1):
                        px = int(round(fx + nx * j * sgn))
                        py = int(round(fy + ny * j * sgn))
                        c.pix(px, py, col_l if (sgn < 0 and j == 1) else (col_m if j < w else col_s))


def _monstera(c: Capa, x, y, ang_deg, largo, col_l, col_m, col_s):
    """Hoja grande de selva con nervadura y cortes laterales."""
    a = math.radians(ang_deg)
    dx, dy = math.cos(a), math.sin(a)
    for k in range(largo):
        u = k / max(1, largo - 1)
        fx = x + dx * k
        fy = y + dy * k + (u * u) * largo * 0.22
        w = int(round(math.sin(math.pi * u) ** 0.7 * largo * 0.22))
        nx, ny = -dy, dx
        corte = (k % 9 in (4, 5)) and 0.18 < u < 0.85
        for j in range(-w, w + 1):
            if corte and abs(j) > max(2, w // 3):
                continue
            px = int(round(fx + nx * j))
            py = int(round(fy + ny * j))
            if abs(j) <= 1:
                c.pix(px, py, col_l)
            elif j < 0:
                c.pix(px, py, col_m if abs(j) < w - 1 else col_l)
            else:
                c.pix(px, py, col_s if abs(j) > w // 2 else col_m)


def _copa_selva(c: Capa, alturas, col_l, col_m, col_s, col_o, hasta=AH):
    """Banda densa de vegetación selvática con copas redondas y sombreado Bayer."""
    r = c.r
    rellenar_perfil(c, alturas, col_s, hasta=hasta)
    for x in range(0, AW, 6):
        h = int(alturas[x])
        rad = r.randint(5, 11)
        cy = h + r.randint(-2, 4)
        c.ell(x - rad, cy - rad + 2, x + rad, cy + rad // 2 + 2, col_s)
        c.ell(x - rad + 1, cy - rad + 1, x + rad - 1, cy + rad // 3, col_m)
        c.ell(x - rad + 2, cy - rad + 1, x + rad // 3, cy - rad // 4, col_l)
    # Textura de follaje interior.
    for x in range(0, AW, 3):
        h = int(alturas[x])
        for y in range(h + 4, min(hasta, h + 38), 3):
            n = ruido(x, y, 10, 41, 2)
            if n > 0.62:
                c.rect(x, y, 2, 2, col_m)
            elif n < 0.36:
                c.rect(x, y, 2, 2, col_o)


def _flor_selva(c: Capa, x, y, col1=(232, 74, 62), col2=(248, 198, 74)):
    c.rect(x, y - 3, 1, 4, (54, 106, 56))
    c.rect(x - 1, y - 5, 3, 2, col1)
    c.pix(x, y - 6, col2)


# ---------------------------------------------------------------- dinosaurios en pixel art

def _ptero(c: Capa, x, y, esc=1.0, flip=1, ala=0.4, col_l=(118, 128, 146), col_s=(76, 84, 104)):
    """Pterosaurio en vuelo con cresta, pico y membrana sombreada."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    dy = -10 * ala
    # Ala trasera y delantera.
    c.poly([pt(-2, 0), pt(-14, dy - 3), pt(-26, dy + 1), pt(-12, 3), pt(2, 2)], col_s)
    c.poly([pt(2, -1), pt(12, dy * 0.8 - 4), pt(26, dy * 0.7 - 1), pt(11, 2), pt(-1, 2)], col_s)
    c.line([pt(-24, dy + 1), pt(-14, dy - 3), pt(0, -1), pt(12, dy * 0.8 - 4), pt(24, dy * 0.7 - 1)], col_l)
    # Cuerpo, cabeza, pico y cresta.
    c.poly([pt(-5, 0), pt(6, -2), pt(8, 1), pt(-4, 2)], col_s)
    c.poly([pt(5, -2), pt(17, -1), pt(7, 1)], col_l)
    c.poly([pt(6, -2), pt(-1, -7), pt(4, -1)], col_l)


def _brachio(c: Capa, x, y, esc=1.0, flip=1, luz=(132, 160, 128), med=(96, 124, 98),
             sombra=(64, 88, 72), panza=(154, 174, 142)):
    """Braquiosaurio en pixel art con volumen, patas lejanas, manchas y borde de luz."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    # Patas lejanas en sombra.
    for lx, dx in ((-24, 2), (12, 3)):
        c.poly([pt(lx - 4, -36), pt(lx + 4, -36), pt(lx + 4 + dx, 0), pt(lx - 4 + dx, 0)], sombra)
    # Cuerpo y cuello (silueta base en tono medio).
    cuerpo = [(-74, -26), (-50, -34), (-24, -44), (2, -48), (18, -52), (28, -66), (36, -94),
              (42, -114), (48, -121), (57, -120), (59, -116), (50, -113), (45, -108),
              (39, -86), (32, -62), (26, -42), (18, -32), (-2, -29), (-26, -30), (-52, -31)]
    c.poly([pt(px, py) for px, py in cuerpo], med)
    # Borde iluminado en lomo y cuello.
    lomo = [(-66, -28), (-48, -35), (-24, -44), (2, -48), (18, -52), (28, -66),
            (36, -94), (42, -114), (48, -121), (56, -120)]
    c.line([pt(px, py) for px, py in lomo], luz, w=max(1, int(round(2 * esc))))
    # Panza clara.
    c.poly([pt(-20, -32), pt(14, -33), pt(22, -42), pt(16, -31), pt(-20, -29)], panza)
    # Patas delanteras con luz izquierda y sombra derecha.
    for lx, w in ((-30, 5), (16, 5)):
        c.poly([pt(lx - w, -38), pt(lx + w, -38), pt(lx + w - 1, 0), pt(lx - w, 0)], med)
        c.line([pt(lx - w, -36), pt(lx - w, -1)], luz)
        c.line([pt(lx + w - 1, -36), pt(lx + w - 1, -1)], sombra)
        c.rect(min(pt(lx - w, -2)[0], pt(lx + w, -2)[0]), y - max(1, int(2 * esc)),
               max(2, int(w * 2 * esc)), max(1, int(2 * esc)), sombra)
    # Manchas sutiles en el costado y ojo.
    for mx, my in ((-14, -39), (-4, -41), (6, -39), (14, -44), (-26, -37)):
        px, py = pt(mx, my)
        c.rect(px, py, max(1, int(2 * esc)), max(1, int(2 * esc)), sombra)
    ex, ey = pt(51, -118)
    c.pix(ex, ey, (28, 34, 30))


def _trex(c: Capa, x, y, esc=1.0, flip=1, luz=(124, 134, 88), med=(88, 98, 66),
          sombra=(54, 62, 46), panza=(150, 146, 108), rugir=True):
    """T-Rex en pixel art con rayas dorsales, dientes blancos y ojo nocturno."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    # Pierna lejana.
    c.poly([pt(-4, -42), pt(7, -42), pt(12, -20), pt(4, -2), pt(14, 0), pt(-4, 0), pt(-1, -18)], sombra)
    # Cuerpo y cabeza.
    if rugir:
        cuerpo = [(-86, -42), (-52, -52), (-18, -60), (6, -59), (22, -58), (30, -68), (42, -72),
                  (60, -70), (67, -64), (66, -58), (47, -56), (62, -50), (59, -45), (42, -46),
                  (32, -44), (24, -38), (4, -33), (-18, -36), (-52, -44)]
    else:
        cuerpo = [(-86, -42), (-52, -52), (-18, -60), (6, -59), (22, -58), (30, -68), (42, -72),
                  (60, -70), (67, -64), (65, -55), (42, -48), (24, -38), (4, -33), (-18, -36), (-52, -44)]
    c.poly([pt(px, py) for px, py in cuerpo], med)
    # Boca abierta con interior carmesí y dientes blancos.
    if rugir:
        c.poly([pt(47, -56), pt(64, -58), pt(58, -48), pt(45, -48)], (134, 48, 52))
        for dx in (50, 54, 58, 62):
            tx, ty = pt(dx, -58)
            c.rect(tx, ty, 1, max(2, int(2 * esc)), (242, 238, 224))
        for dx in (51, 55, 59):
            tx, ty = pt(dx, -50)
            c.rect(tx, ty, 1, max(1, int(2 * esc)), (236, 230, 214))
    # Lomo iluminado y rayas atigradas.
    c.line([pt(-74, -45), pt(-48, -52), pt(-16, -60), pt(8, -59), pt(24, -58), pt(34, -69), pt(58, -70)],
           luz, w=max(1, int(round(2 * esc))))
    for rx in (-36, -24, -12, 0, 12):
        c.line([pt(rx, -58 + abs(rx) * 0.14), pt(rx - 3, -46 + abs(rx) * 0.14)], sombra, w=max(1, int(round(2 * esc))))
    # Panza clara.
    c.poly([pt(-14, -37), pt(22, -39), pt(32, -45), pt(22, -37), pt(-14, -34)], panza)
    # Pierna musculosa cercana.
    c.poly([pt(-24, -46), pt(-4, -46), pt(0, -24), pt(-12, -2), pt(2, 0), pt(-20, 0), pt(-14, -22), pt(-26, -34)], med)
    c.line([pt(-24, -45), pt(-25, -34), pt(-14, -22), pt(-19, -1)], luz)
    c.line([pt(-4, -44), pt(-1, -24), pt(-10, -2)], sombra)
    # Bracito con garras.
    c.line([pt(24, -42), pt(32, -36), pt(36, -34)], med, w=max(1, int(round(2 * esc))))
    c.pix(*pt(37, -34), (220, 214, 196))
    # Ojo (ámbar brillante de noche).
    ex, ey = pt(46, -65)
    c.rect(ex, ey, max(1, int(2 * esc)), max(1, int(1.5 * esc)), L((224, 174, 54), (255, 218, 92)))
    c.glow(ex + 1, ey + 1, int(6 * esc), (255, 195, 70), 0.55)


def _stego(c: Capa, x, y, esc=1.0, flip=1, beber=False):
    """Estegosaurio con placas dorsales veteadas y púas en la cola."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    med, luz, sombra = (86, 118, 78), (126, 158, 98), (54, 78, 56)
    pl_l, pl_s = (212, 134, 72), (148, 76, 48)
    # Placas dorsales en dos tonos.
    for px, py, ph in ((-42, -24, 10), (-28, -32, 13), (-12, -40, 16), (4, -41, 15), (18, -35, 12), (30, -26, 9)):
        c.poly([pt(px - ph * 0.45, py + 3), pt(px, py - ph), pt(px + ph * 0.45, py + 3)], pl_s)
        c.poly([pt(px - ph * 0.4, py + 2), pt(px, py - ph), pt(px, py + 2)], pl_l)
    # Cuerpo.
    if beber:
        cuerpo = [(-66, -18), (-42, -28), (-14, -42), (10, -40), (28, -28), (44, -14), (52, -3),
                  (50, 2), (42, -2), (28, -14), (10, -16), (-20, -18), (-50, -18)]
    else:
        cuerpo = [(-66, -18), (-42, -28), (-14, -42), (10, -40), (28, -28), (44, -18), (52, -12),
                  (50, -7), (38, -10), (20, -16), (-20, -18), (-50, -18)]
    c.poly([pt(px, py) for px, py in cuerpo], med)
    c.line([pt(-60, -20), pt(-38, -29), pt(-14, -42), pt(10, -40), pt(28, -28)], luz)
    # Patas y púas de la cola.
    for lx in (-26, 14):
        c.poly([pt(lx - 5, -18), pt(lx + 5, -18), pt(lx + 4, 0), pt(lx - 4, 0)], med)
        c.line([pt(lx - 4, -16), pt(lx - 4, 0)], luz)
        c.line([pt(lx + 4, -16), pt(lx + 4, 0)], sombra)
    for sx, sy in ((-64, -18), (-58, -20)):
        c.line([pt(sx, sy), pt(sx - 10, sy - 8)], (220, 210, 184), w=max(1, int(esc)))


def _plesio(c: Capa, x, y, esc=1.0, flip=1):
    """Plesiosaurio asomando del agua con brillo húmedo y espuma."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    med, luz, sombra = (56, 108, 114), (106, 168, 168), (34, 72, 82)
    # Lomo emergiendo y cuello curvo.
    c.poly([pt(-28, 2), pt(-16, -6), pt(2, -5), pt(12, 2)], med)
    c.line([pt(-22, -1), pt(-14, -6), pt(0, -5)], luz)
    cuello = [(2, 2), (6, -18), (15, -38), (27, -46), (37, -44), (35, -39), (26, -40), (17, -30), (11, -12), (10, 2)]
    c.poly([pt(px, py) for px, py in cuello], med)
    c.line([pt(3, 0), pt(7, -18), pt(15, -38), pt(27, -46), pt(36, -44)], luz)
    c.line([pt(10, 0), pt(12, -16), pt(20, -34), pt(28, -40)], sombra)
    c.pix(*pt(31, -43), (20, 32, 36))
    # Espuma y ondas.
    c.rect(x - int(32 * esc), y + 1, int(48 * esc), 1, (226, 248, 250))
    for rx, dy in ((38, 4), (50, 7)):
        c.line([(x - int(rx * esc), y + dy), (x + int(rx * esc * 0.7), y + dy)], (178, 230, 232))


def _jeep(c: Capa, x, y, flip=1):
    """Todoterreno de expedición en pixel art con franja amarilla y faros nocturnos."""
    def rx(px, w):
        return (x + px) if flip > 0 else (x - px - w)
    c.rect(rx(-14, 28), y - 10, 28, 7, (194, 186, 162))  # carrocería arena
    c.rect(rx(-14, 28), y - 6, 28, 2, (196, 72, 54))  # franja roja
    c.rect(rx(-10, 14), y - 15, 14, 5, (70, 96, 114))  # parabrisas/jaula
    c.rect(rx(-11, 16), y - 16, 16, 1, (196, 72, 54))  # toldo
    c.rect(rx(-14, 28), y - 3, 28, 1, (64, 62, 60))  # chasis
    for wx in (-10, 8):
        wx0 = rx(wx, 5)
        c.rect(wx0, y - 4, 5, 5, (38, 40, 44))
        c.rect(wx0 + 1, y - 3, 3, 3, (124, 126, 128))
    # Faro delantero encendido de noche + haz tramado.
    fx = x + 14 if flip > 0 else x - 15
    c.rect(fx, y - 9, 2, 2, L((230, 224, 196), (255, 246, 190)))
    c.glow(fx + flip * 2, y - 8, 9, (255, 236, 160), 0.5)
    for k in range(1, 36):
        rad = 1 + k // 5
        hx = fx + flip * k
        for dy in range(-rad, rad + 1):
            hy = y - 8 + dy
            if 0 <= hx < AW and 0 <= hy < AH and (k / 36) * 14 < BAYER[hy & 3][hx & 3]:
                c.pix(hx, hy, L(None, (255, 236, 160, 88)))


# =========================================================================================
# 1. Valle de los Saurios: volcán humeante, braquiosaurios, río y torre de vigilancia
# =========================================================================================

def _volcan_y(x):
    cx, top, base, crat = 434, 86, 242, 16
    u = abs(x - cx) - crat
    if u <= 0:
        return top + 2 + (abs(x - cx) % 4 == 0)
    span = 148 if x < cx else 162
    u = min(1.0, u / span)
    return top + (base - top) * (1 - (1 - u) ** 1.65)


def valle_far(c: Capa):
    r = c.r
    bruma = (158, 194, 206)
    # Cordillera tropical lejana azul-verdosa.
    picos = perfil(r, 178, 34, 0.58)
    for x in range(AW):
        # Moldear crestas en la izquierda y extrema derecha.
        picos[x] -= 32 * math.exp(-((x - 104) / 76) ** 2) + 22 * math.exp(-((x - 230) / 68) ** 2)
        picos[x] -= 28 * math.exp(-((x - 586) / 66) ** 2)
    picos = suave(picos, 1)
    sombrear_perfil(c, picos, mix((98, 146, 140), bruma, 0.42), mix((74, 114, 118), bruma, 0.42),
                    borde=mix((142, 186, 176), bruma, 0.35), hasta=252)

    # Volcán jurásico con barrancas y humo tramado.
    n1 = perfil(r, 0, 3.2, 0.65)
    barrancas = sorted(r.uniform(-0.85, 0.85) for _ in range(10))
    roca_l, roca_s = (128, 112, 118), (82, 74, 92)
    ladera_l, ladera_s = (78, 116, 86), (52, 82, 70)
    for x in range(250, AW):
        h = int(_volcan_y(x) + n1[x])
        if h >= 248:
            continue
        lado = (x - 434) / 155.0
        for y in range(h, 250):
            by = BAYER[y & 3][x & 3]
            t = 0.32 + lado * 0.82 + (y - h) * 0.0018
            surco = 0
            for bk in barrancas:
                xb = 434 + bk * (y - 80) * 1.0 + math.sin(y * 0.14 + bk * 8) * 1.4
                if abs(x - xb) < 0.95:
                    surco = 1
            if y > 168 + n1[(x * 5) % AW] * 4:
                col = ladera_s if (t * 16 > by + 0.5 or surco) else ladera_l
            else:
                col = roca_s if (t * 16 > by + 0.5 or surco) else roca_l
            if surco:
                col = mix(col, (54, 48, 66), 0.28)
            col = mix(col, bruma, max(0.0, (y - 178) / 110))
            c.pix(x, y, col)

    # Fumarola en bocanadas pixel art hacia la izquierda.
    for i in range(30):
        t = i / 29
        px = 434 - t * 145 + r.uniform(-3, 3) * t
        py = 82 - t * 38 + math.sin(t * 5) * 3 + r.uniform(-2, 2)
        rad = 3.5 + t * 10 + r.uniform(0, 2.5)
        ralo = max(0.0, t - 0.32) * 1.25
        for y in range(int(py - rad), int(py + rad) + 1):
            for x in range(int(px - rad), int(px + rad) + 1):
                dd = ((x - px) / rad) ** 2 + ((y - py) / (rad * 0.72)) ** 2
                if dd > 1 or not (0 <= x < AW and 0 <= y < AH):
                    continue
                if ralo * 16 > BAYER[y & 3][x & 3] + 0.5:
                    continue
                c.pix(x, y, (176, 174, 186) if y > py + rad * 0.2 else (228, 226, 232))

    # Brillo del cráter y venas de lava (noche).
    c.glow(434, 88, 30, (255, 110, 40), 0.6, ry=16)
    c.rect(420, 86, 28, 2, L((96, 62, 56), (255, 168, 76)))
    c.rect(426, 85, 16, 1, L(None, (255, 224, 130)))
    for venas in ([(426, 88), (414, 112), (418, 132), (398, 160)],
                  [(442, 88), (454, 114), (470, 138)]):
        c.line(venas, L((92, 60, 56), (255, 128, 44)), w=2)
        c.line(venas[:-1], L(None, (255, 210, 100)), w=1)
        for vx, vy in venas[1:]:
            c.glow(vx, vy, 10, (255, 100, 36), 0.38)

    # Pterosaurios lejanos.
    for px, py, sc, ala in ((146, 86, 0.95, 0.55), (186, 102, 0.72, -0.35), (218, 80, 0.78, 0.2)):
        _ptero(c, px, py, sc, 1, ala, col_l=(104, 116, 136), col_s=(68, 78, 102))

    # Selva lejana azulada en la base.
    lomas = suave(perfil(r, 238, 7, 0.55), 2)
    sombrear_perfil(c, lomas, mix(SELVA_M, bruma, 0.45), mix(SELVA_S, bruma, 0.45),
                    borde=mix(SELVA_L, bruma, 0.38), hasta=270)


def valle_mid(c: Capa):
    r = c.r
    # Pradera y selva media.
    horiz = suave(perfil(r, 250, 5, 0.52), 2)
    _copa_selva(c, horiz, SELVA_L, SELVA_M, SELVA_S, SELVA_O, hasta=AH)

    # Río turquesa serpenteante que atraviesa el valle.
    for y in range(266, AH):
        t = (y - 266) / (AH - 266)
        cx = 290 + math.sin(t * 3.4 + 0.6) * 58 * (0.4 + t)
        w = 14 + t * 56
        x0, x1 = int(cx - w / 2), int(cx + w / 2)
        for x in range(max(0, x0), min(AW, x1)):
            col = paleta_tramada([(102, 204, 206), (62, 166, 180), (42, 126, 152)], t * 0.95, x, y)
            if ruido(x, y * 3, 10, 12, 2) > 0.63:
                col = mix(col, (220, 250, 248), 0.55)
            c.pix(x, y, col)
        # Orillas de tierra y piedras.
        c.rect(x0 - 3, y, 3, 1, TIERRA_L)
        c.rect(x1, y, 3, 1, TIERRA_S)
        if y % 3 == 0:
            c.pix(x0 - 4, y, SELVA_L)
            c.pix(x1 + 3, y, SELVA_S)

    # Manada de braquiosaurios cruzando la pradera (el mayor cerca de heroX=0.45).
    _brachio(c, 122, 272, 0.54, 1)
    _brachio(c, 266, 294, 1.02, 1)
    _brachio(c, 372, 298, 0.72, -1)

    # Palmeras en las orillas.
    for px, py, alto, incl, sc in ((48, 286, 56, 0.14, 0.95), (78, 292, 66, -0.1, 1.05),
                                   (168, 276, 44, 0.12, 0.8), (448, 284, 58, -0.12, 0.95),
                                   (482, 280, 48, 0.14, 0.85), (596, 288, 62, -0.14, 1.0)):
        _palmera(c, px, py, alto, incl, sc)

    # Torre de vigilancia de guardabosques con escalera, antena y baliza.
    hx, hy = 528, 274
    c.rect(hx - 14, hy - 34, 3, 36, TIERRA_S)
    c.rect(hx + 12, hy - 34, 3, 36, TIERRA_S)
    c.line([(hx - 12, hy - 32), (hx + 12, hy - 2)], TIERRA_M)
    c.line([(hx + 12, hy - 32), (hx - 12, hy - 2)], TIERRA_S)
    # Escalera lateral.
    c.rect(hx + 16, hy - 34, 1, 36, TIERRA_L)
    for ry in range(hy - 32, hy, 4):
        c.rect(hx + 13, ry, 4, 1, TIERRA_L)
    # Cabina de madera + barandal + techo.
    c.rect(hx - 18, hy - 35, 38, 2, TIERRA_L)
    c.rect(hx - 18, hy - 41, 38, 1, TIERRA_M)
    for bx in range(hx - 18, hx + 21, 5):
        c.rect(bx, hy - 41, 1, 6, TIERRA_M)
    c.rect(hx - 14, hy - 54, 28, 19, (152, 118, 82))
    c.rect(hx + 10, hy - 54, 4, 19, (112, 84, 58))
    c.poly([(hx - 20, hy - 54), (hx, hy - 66), (hx + 20, hy - 54)], (118, 72, 54))
    c.poly([(hx, hy - 66), (hx + 20, hy - 54), (hx + 2, hy - 54)], (86, 52, 42))
    # Ventanas cálidas + antena + baliza roja.
    for wx in (hx - 11, hx - 1, hx + 6):
        c.rect(wx, hy - 50, 6, 7, L((74, 102, 118), (255, 224, 134)))
        c.glow(wx + 3, hy - 46, 12, (255, 196, 100), 0.42)
    c.rect(hx, hy - 78, 1, 12, (140, 146, 154))
    c.foco(hx, hy - 79, (255, 76, 62), r=7, fuerza=0.55)

    # Todoterreno de expedición junto al camino en la derecha.
    _jeep(c, 474, 304, flip=-1)

    # Matorral medio más cercano para asentar el frente.
    frente = suave(perfil(r, 314, 6, 0.55), 2)
    _copa_selva(c, frente, SELVA_M, SELVA_S, SELVA_O, (16, 36, 26), hasta=AH)
    for _ in range(18):
        fx = r.randint(10, AW - 10)
        fy = int(frente[fx]) + r.randint(4, 18)
        _flor_selva(c, fx, fy)


def valle_near(c: Capa):
    r = c.r
    # Bordes oscuros y rocas con musgo en la base.
    borde = [344 + 8 * math.exp(-((x - 320) / 140) ** 2) for x in range(AW)]
    ru = perfil(r, 0, 5, 0.5)
    borde = suave([borde[x] + ru[x] for x in range(AW)], 2)
    for x in range(AW):
        for y in range(min(AH, int(borde[x])), AH):
            c.pix(x, y, _roca_selva(x, y, 71, 0.45))
    # Helechos y hojas de monstera enmarcando las esquinas.
    _helecho(c, 22, 354, 62, (74, 128, 62), (44, 88, 48), (24, 52, 34), n=8, abanico=(-130, -10))
    _helecho(c, 110, 358, 42, (66, 118, 58), (38, 78, 44), (20, 44, 30), n=6, abanico=(-155, -25))
    _helecho(c, 616, 354, 64, (74, 128, 62), (44, 88, 48), (24, 52, 34), n=8, abanico=(-170, -50))
    _helecho(c, 526, 358, 40, (66, 118, 58), (38, 78, 44), (20, 44, 30), n=6, abanico=(-155, -25))
    _monstera(c, -6, 286, -24, 86, (68, 124, 58), (40, 82, 46), (22, 48, 32))
    _monstera(c, 646, 280, -156, 88, (68, 124, 58), (40, 82, 46), (22, 48, 32))
    for fx, fy in ((54, 346), (92, 350), (558, 348), (596, 344)):
        _flor_selva(c, fx, fy)
    # Luciérnagas bajas de noche.
    for _ in range(10):
        lx = r.choice([r.randint(14, 160), r.randint(480, 626)])
        ly = r.randint(304, 346)
        c.foco(lx, ly, (198, 255, 130), r=4, fuerza=0.4)


# =========================================================================================
# 2. El Gran Portón: portón de madera con antorchas, cerca eléctrica y T-Rex
# =========================================================================================

def porton_far(c: Capa):
    r = c.r
    bruma = (166, 202, 206)
    # Picos kársticos selváticos al fondo.
    picos = ((76, 116, 56, 0.48), (196, 148, 52, 0.52), (452, 126, 60, 0.48), (566, 108, 64, 0.44),
             (32, 166, 54, 0.25), (320, 178, 74, 0.34), (506, 168, 62, 0.28))
    for px, py, hw, neb in picos:
        for x in range(max(0, px - hw), min(AW, px + hw + 1)):
            u = (x - px) / hw
            h = int(py + (270 - py) * (abs(u) ** 1.75) + math.sin(x * 0.17) * 3)
            for y in range(max(0, h), 280):
                by = BAYER[y & 3][x & 3]
                t = 0.35 + u * 0.75 + (y - h) * 0.002
                base_col = (74, 114, 86) if y < h + 18 else (102, 122, 124)
                somb_col = (50, 82, 68) if y < h + 18 else (72, 88, 96)
                col = somb_col if t * 16 > by + 0.5 else base_col
                col = mix(col, bruma, min(0.85, neb + max(0.0, (y - 190) / 140)))
                c.pix(x, y, col)
    # Pterosaurios lejanos.
    _ptero(c, 146, 74, 0.85, 1, 0.45, (92, 110, 126), (62, 76, 94))
    _ptero(c, 492, 68, 0.7, -1, -0.2, (92, 110, 126), (62, 76, 94))


def porton_mid(c: Capa):
    r = c.r
    cx = 320
    # Muro de selva a los lados, bajando un poco a la derecha para recortar al T-Rex.
    alt = []
    for x in range(AW):
        y = 196 + math.sin(x * 0.015) * 18 + ruido(x, 10, 26, 22) * 20
        if 220 < x < 420:
            y += 65 * math.exp(-((x - 320) / 80) ** 2)
        if 420 <= x <= 590:
            y += 42 * math.exp(-((x - 510) / 72) ** 2)
        alt.append(y)
    _copa_selva(c, alt, SELVA_L, SELVA_M, SELVA_S, SELVA_O, hasta=AH)

    # T-Rex rugiendo detrás de la cerca, a la derecha.
    _trex(c, 558, 300, esc=1.75, flip=-1, rugir=True)

    # Palmeras enmarcando la selva (sin tapar al T-Rex).
    for px, py, alto, incl, sc in ((36, 286, 128, 0.14, 1.15), (104, 288, 108, -0.1, 1.05),
                                   (164, 286, 86, 0.12, 0.92), (618, 288, 122, -0.14, 1.15)):
        _palmera(c, px, py, alto, incl, sc)

    # Cerca eléctrica de seguridad a ambos lados del portón.
    for side in (-1, 1):
        for i in range(6):
            px = cx + side * (114 + i * 38)
            ytop = 236 + i * 3
            c.rect(px - 2, ytop, 4, 80, (96, 102, 106))
            c.rect(px - 2, ytop, 1, 80, (136, 144, 148))
            c.rect(px - 4, ytop, 8, 3, (74, 78, 84))
            # Luz roja de alerta arriba de cada poste.
            c.foco(px, ytop - 2, (255, 62, 50), r=5, fuerza=0.55)
            # Letrero amarillo de peligro (sin texto) en postes alternos.
            if i % 2 == 1:
                c.rect(px - 3, ytop + 16, 7, 5, (236, 198, 62))
                c.rect(px - 2, ytop + 18, 5, 1, (48, 44, 40))
        for k in range(5):
            y0 = 244 + k * 14
            c.line([(cx + side * 108, y0), (cx + side * 320, y0 + 14)], (152, 160, 166))

    # Matorral bajo delante de la cerca.
    bajo = suave(perfil(r, 298, 6, 0.55), 2)
    for x in range(AW):
        if 210 < x < 430:
            bajo[x] = 326
    _copa_selva(c, bajo, SELVA_M, SELVA_S, SELVA_O, (14, 34, 24), hasta=AH)

    # Camino de terracería con huellas de llantas y charcos.
    for y in range(298, AH):
        t = (y - 298) / (AH - 298)
        hw = 78 + t * 135
        x0, x1 = int(cx - hw), int(cx + hw)
        for x in range(max(0, x0), min(AW, x1)):
            u = abs(x - cx) / max(1, hw)
            col = paleta_tramada([TIERRA_L, TIERRA_M, TIERRA_S], 0.15 + u * 0.55 + ruido(x, y, 8, 19) * 0.25, x, y)
            if 0.30 < u < 0.40 or 0.54 < u < 0.64:
                col = mix(col, TIERRA_S, 0.35)  # rodada
            c.pix(x, y, col)
        # Borde de piedra junto al camino.
        c.rect(x0 - 2, y, 3, 1, (104, 104, 108))
        c.rect(x1, y, 3, 1, (76, 76, 84))
    # Charcos que reflejan las antorchas de noche.
    for px, py, rx, ry in ((286, 336, 18, 4), (362, 344, 22, 5)):
        c.ell(px - rx, py - ry, px + rx, py + ry, L((110, 152, 174), (110, 74, 50)))
        c.line([(px - rx + 4, py), (px + rx - 4, py)], L((168, 210, 226), (220, 150, 76)))

    # === GRAN PORTÓN DE MADERA Y PIEDRA (motivo central en heroX=0.5) ===
    mad_l, mad_m, mad_s, mad_o = (146, 102, 66), (114, 78, 52), (82, 56, 38), (54, 38, 28)
    # Puertas dobles entabladas con bisagras de hierro y travesaños.
    for side in (-1, 1):
        xa, xb = (cx - 74, cx - 3) if side < 0 else (cx + 3, cx + 74)
        c.rect(xa, 158, xb - xa, 146, mad_m)
        for tx in range(xa + 4, xb, 8):
            c.rect(tx, 158, 1, 146, mad_s)
            c.rect(tx + 1, 158, 1, 146, mad_l)
        # Travesaños horizontales y diagonales.
        for ty in (176, 276):
            c.rect(xa, ty, xb - xa, 6, mad_s)
            c.rect(xa, ty, xb - xa, 1, mad_l)
            for rx in range(xa + 8, xb - 4, 16):
                c.rect(rx, ty + 2, 2, 2, (164, 158, 146))
        if side < 0:
            c.line([(xa + 3, 182), (xb - 3, 276)], mad_s, w=4)
            c.line([(xa + 3, 181), (xb - 3, 275)], mad_l, w=1)
        else:
            c.line([(xb - 3, 182), (xa + 3, 276)], mad_s, w=4)
            c.line([(xb - 3, 181), (xa + 3, 275)], mad_l, w=1)
        # Bisagras de hierro junto a los pilares.
        hx0 = xa if side < 0 else xb - 10
        for hy in (178, 278):
            c.rect(hx0, hy, 10, 4, (58, 60, 66))
    # Rendija oscura entre hojas.
    c.rect(cx - 3, 158, 6, 146, (26, 36, 30))

    # Pilares macizos con base de piedra, anillos de madera, techito de teja y brasero.
    for side in (-1, 1):
        px = cx + side * 98
        # Base de mampostería de piedra.
        for y in range(268, 308):
            for x in range(px - 26, px + 26):
                c.pix(x, y, _roca_selva(x, y, 51, 0.1 + (0.2 if x > px + 6 else 0.0)))
        c.rect(px - 27, 266, 54, 3, (148, 142, 132))
        # Fuste de troncos verticales.
        c.rect(px - 22, 88, 44, 180, mad_m)
        for tx in range(px - 18, px + 20, 9):
            c.rect(tx, 88, 2, 180, mad_s)
            c.rect(tx - 1, 88, 1, 180, mad_l)
        c.rect(px + 14, 88, 8, 180, mad_o)
        # Cincho de hierro con remaches.
        for cy in (118, 162, 206, 248):
            c.rect(px - 24, cy, 48, 5, mad_o)
            c.rect(px - 24, cy, 48, 1, (124, 96, 72))
            for rx in range(px - 18, px + 20, 12):
                c.pix(rx, cy + 2, (186, 174, 150))
        # Enredaderas trepando el pilar.
        for _ in range(18):
            vx = px + r.randint(-22, 22)
            vy = r.randint(150, 290)
            c.rect(vx, vy, 2, 2, r.choice(MUSGO_PAL))
        # Techito piramidal con tejas.
        c.poly([(px - 31, 90), (px, 64), (px + 31, 90)], (118, 70, 52))
        c.poly([(px, 64), (px + 31, 90), (px + 4, 90)], (82, 48, 40))
        c.line([(px - 31, 90), (px, 64)], (158, 102, 74))
        c.rect(px - 26, 88, 52, 4, mad_o)
        # Soporte de hierro y brasero de fuego.
        c.rect(px - 2, 50, 4, 16, (54, 56, 62))
        c.poly([(px - 9, 48), (px + 9, 48), (px + 5, 55), (px - 5, 55)], (48, 50, 56))
        c.rect(px - 8, 47, 16, 1, (108, 110, 118))
        # Flama viva (más intensa de noche).
        c.poly([(px - 6, 47), (px - 3, 35), (px, 28), (px + 3, 37), (px + 6, 47)],
               L((234, 118, 42), (255, 138, 44)))
        c.poly([(px - 3, 47), (px, 34), (px + 3, 47)], L((252, 206, 98), (255, 232, 134)))
        c.glow(px, 40, 36, (255, 150, 58), 0.65)
        c.glow(px, 84, 34, (255, 146, 64), 0.25)

    # Dintel macizo + letrero colgante con espiral de amonita (sin texto real).
    c.rect(cx - 76, 108, 152, 16, mad_m)
    c.rect(cx - 76, 108, 152, 2, mad_l)
    c.rect(cx - 76, 122, 152, 3, mad_o)
    for sx in (-42, 42):
        c.rect(cx + sx, 125, 2, 7, (58, 60, 66))
    c.rect(cx - 58, 131, 116, 24, mad_o)
    c.rect(cx - 55, 133, 110, 20, (132, 94, 62))
    c.rect(cx - 54, 134, 108, 1, (168, 128, 86))
    # Espiral dorada de amonita al centro + líneas talladas a los lados.
    for i in range(65):
        t = i / 64 * 4.1 * math.pi
        rad = 1.2 + t * 0.65
        sx = int(round(cx + math.cos(t) * rad))
        sy = int(round(143 + math.sin(t) * rad * 0.88))
        c.rect(sx, sy, 2, 2, L((238, 184, 72), (255, 224, 120)))
    c.glow(cx, 143, 28, (255, 196, 104), 0.35)
    for k in range(3):
        c.rect(cx - 48, 138 + k * 4, 24 - k * 2, 2, mad_o)
        c.rect(cx + 24 + k * 2, 138 + k * 4, 24 - k * 2, 2, mad_o)


def porton_near(c: Capa):
    r = c.r
    # Marco de selva densa en las cuatro esquinas (centro libre para el portón).
    _monstera(c, -8, 56, 22, 108, (64, 118, 56), (38, 78, 44), (20, 46, 30))
    _monstera(c, -6, 22, 8, 92, (58, 110, 52), (34, 70, 40), (18, 42, 28))
    _monstera(c, 648, 48, 158, 112, (64, 118, 56), (38, 78, 44), (20, 46, 30))
    _monstera(c, 646, 86, 174, 88, (58, 110, 52), (34, 70, 40), (18, 42, 28))
    # Lianas colgando a los lados.
    for lx in (24, 58, 586, 616):
        largo = r.randint(90, 170)
        for y in range(0, largo):
            xx = int(lx + math.sin(y * 0.06) * 3)
            c.pix(xx, y, (44, 68, 42))
            if y % 7 == 0:
                c.rect(xx + 1, y, 2, 2, (74, 128, 62))
    # Helechos frondosos abajo.
    _helecho(c, 12, 358, 86, (72, 126, 60), (42, 84, 46), (22, 48, 32), n=10, abanico=(-120, -6))
    _helecho(c, 628, 358, 86, (72, 126, 60), (42, 84, 46), (22, 48, 32), n=10, abanico=(-174, -60))
    c.rect(0, 352, AW, 8, (18, 38, 26))
    for fx, fy in ((46, 344), (82, 350), (560, 348), (602, 342)):
        _flor_selva(c, fx, fy)


# =========================================================================================
# 3. Laguna de Pterosaurios: cascada, plesiosaurio, estegosaurios y bioluminiscencia
# =========================================================================================

def laguna_far(c: Capa):
    r = c.r
    bruma = (154, 198, 212)
    # Montañas lejanas a la derecha.
    picos = perfil(r, 176, 28, 0.56)
    for x in range(AW):
        picos[x] -= 44 * math.exp(-((x - 366) / 74) ** 2) + 54 * math.exp(-((x - 506) / 80) ** 2)
    picos = suave(picos, 1)
    sombrear_perfil(c, picos, mix((102, 146, 148), bruma, 0.38), mix((74, 114, 124), bruma, 0.38),
                    borde=mix((148, 190, 186), bruma, 0.32), hasta=286)

    # Acantilado estratificado a la izquierda con selva en la cima.
    borde_x = [int(210 + math.sin(y * 0.05) * 8 + (y - 70) * 0.16) for y in range(AH)]
    cima = suave(perfil(r, 76, 8, 0.58), 2)
    for y in range(60, 290):
        xmax = borde_x[y]
        for x in range(0, min(AW, xmax)):
            if y < cima[x]:
                continue
            osc = 0.25 if x > xmax - 18 else 0.0
            c.pix(x, y, _roca_selva(x, y, 31, osc))
    # Selva coronando el acantilado.
    for x in range(0, 224, 6):
        cy = int(cima[x]) + r.randint(-3, 3)
        rad = r.randint(6, 12)
        c.ell(x - rad, cy - rad, x + rad, cy + rad // 2, SELVA_S)
        c.ell(x - rad + 1, cy - rad, x + rad - 1, cy + rad // 4, SELVA_M)
        c.ell(x - rad + 2, cy - rad, x + rad // 3, cy - rad // 3, SELVA_L)
    for px, py, alto in ((36, 76, 26), (92, 72, 32), (168, 78, 24)):
        _palmera(c, px, py, alto, 0.12, 0.55)

    # Cascada blanca y celeste cayendo al lago con espuma en la base.
    cx0 = 148
    for y in range(int(cima[cx0]) + 4, 282):
        w = 18 + int(math.sin(y * 0.12) * 2)
        for x in range(cx0, cx0 + w):
            n = ruido(x * 2, y * 0.35, 6, 8, 2)
            col = (242, 250, 255) if n > 0.58 else ((192, 232, 244) if n > 0.38 else (142, 206, 224))
            c.pix(x, y, col)
    # Bruma de espuma tramada en la caída.
    for y in range(268, 288):
        for x in range(cx0 - 16, cx0 + 36):
            dd = ((x - (cx0 + 9)) / 26) ** 2 + ((y - 280) / 10) ** 2
            if dd < 1 and (1 - dd) * 16 > BAYER[y & 3][x & 3] + 1:
                c.pix(x, y, (238, 248, 254))

    # Bandada de pterosaurios planeando.
    for px, py, sc, ala, fl in ((306, 74, 1.15, 0.6, 1), (350, 96, 0.85, -0.3, 1), (386, 68, 0.78, 0.35, 1),
                                (492, 114, 0.72, 0.15, -1), (528, 100, 0.62, 0.75, -1), (260, 112, 0.65, -0.45, 1)):
        _ptero(c, px, py, sc, fl, ala, col_l=(104, 118, 134), col_s=(62, 74, 94))


def laguna_mid(c: Capa):
    r = c.r
    # Laguna turquesa con degradado tramado y cáusticas de sol.
    for y in range(280, AH):
        t = (y - 280) / (AH - 280)
        for x in range(AW):
            col = paleta_tramada([(92, 208, 212), (52, 174, 192), (34, 134, 166), (22, 94, 132)], t * 1.05, x, y)
            n = ruido(x, y * 3.5, 12, 14, 2)
            if 0.48 < n < 0.53:
                col = mix(col, (220, 252, 252), 0.65)
            # Reflejo blanco de la cascada.
            if 138 < x < 176 and y < 332 and (1 - (y - 280) / 52) * 12 > BAYER[y & 3][x & 3]:
                col = mix(col, (232, 248, 252), 0.55)
            c.pix(x, y, col)
    c.rect(0, 280, AW, 1, (206, 244, 246))

    # Orilla derecha cubierta de pasto, palmeras y estegosaurios (pendiente suave hacia el lago).
    for x in range(366, AW):
        u = min(1.0, (x - 366) / 60.0)
        h = int(312 - 42 * (max(0.0, (x - 366) / 274) ** 0.72) + math.sin(x * 0.05) * 3)
        grosor = int(6 + 34 * (u ** 0.7))
        for y in range(h, min(AH, h + grosor)):
            col = SELVA_L if y < h + 4 else (SELVA_M if y < h + 14 else SELVA_S)
            if y > h + grosor - 10:
                col = TIERRA_M
            c.pix(x, y, col)
        c.pix(x, min(AH - 1, h + grosor), (210, 244, 244))

    # Dos estegosaurios en la orilla (uno bebiendo) y plesiosaurio en la laguna.
    _stego(c, 480, 290, esc=1.0, flip=-1, beber=True)
    _stego(c, 578, 278, esc=0.66, flip=1, beber=False)
    _plesio(c, 282, 306, esc=1.05, flip=1)

    for px, py, alto, incl, sc in ((504, 278, 86, -0.1, 1.0), (546, 274, 108, 0.12, 1.1),
                                   (618, 272, 94, -0.14, 1.05)):
        _palmera(c, px, py, alto, incl, sc)

    # Orilla izquierda baja con arbustos.
    for x in range(0, 210):
        h = int(316 + (x / 210) * 18 + math.sin(x * 0.08) * 3)
        for y in range(h, AH):
            c.pix(x, y, SELVA_M if y < h + 6 else SELVA_S)

    # Bioluminiscencia turquesa en la laguna de noche.
    for _ in range(38):
        bx = r.randint(10, AW - 10)
        by = r.randint(286, 352)
        c.foco(bx, by, (108, 255, 228), r=r.randint(3, 8), fuerza=0.45)


def laguna_near(c: Capa):
    r = c.r
    # Rocas musgosas en la base de las esquinas.
    for x in range(AW):
        if 170 < x < 470:
            continue
        h = int(342 + math.sin(x * 0.07) * 4)
        for y in range(h, AH):
            c.pix(x, y, _roca_selva(x, y, 81, 0.42))
    # Tules / espadañas y helechos en las orillas.
    for i in range(34):
        x = r.randint(4, 145) if i % 2 else r.randint(495, 636)
        alto = r.randint(34, 78)
        inclin = r.randint(-8, 8)
        c.line([(x, 360), (x + inclin // 2, 360 - alto // 2), (x + inclin, 360 - alto)], (36, 76, 46))
        if i % 4 == 0:
            c.rect(x + inclin - 1, 360 - alto + 6, 3, 9, (108, 66, 44))
            c.rect(x + inclin - 1, 360 - alto + 6, 1, 8, (146, 94, 62))
    _helecho(c, 42, 358, 56, (68, 124, 60), (40, 82, 46), (22, 48, 32), n=8)
    _helecho(c, 594, 358, 58, (68, 124, 60), (40, 82, 46), (22, 48, 32), n=8)
    # Nenúfares en el agua cercana.
    for nx, ny in ((198, 348), (222, 352), (434, 350)):
        c.ell(nx - 8, ny - 2, nx + 8, ny + 2, (58, 114, 64))
        c.pix(nx, ny - 2, (242, 162, 194))


ESCENAS = {
    "valle_saurios": ("valle_saurios", {"far": valle_far, "mid": valle_mid, "near": valle_near}),
    "gran_porton": ("gran_porton", {"far": porton_far, "mid": porton_mid, "near": porton_near}),
    "laguna_pterosaurios": ("laguna_pterosaurios", {"far": laguna_far, "mid": laguna_mid, "near": laguna_near}),
}
