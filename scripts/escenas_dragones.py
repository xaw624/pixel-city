"""Reino de Dragones: castillo del dragón, nido en el volcán y bosque encantado."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, mix, montana, paleta_tramada, perfil, pino,
                      rellenar_perfil, ruido, sombrear_perfil, suave, ventanas)

PIEDRA_CAST = [(164, 154, 178), (134, 124, 152), (104, 96, 126), (76, 70, 98), (52, 48, 72)]
BASALTO = [(110, 90, 98), (86, 70, 80), (64, 52, 62), (46, 38, 48), (32, 26, 36)]
TECHO_L = (86, 106, 152)
TECHO_S = (56, 70, 112)


# ---------------------------------------------------------------- helpers de fantasía

def _roca_pal(x, y, pal, semilla, osc=0.0):
    n = ruido(x, y, 20, semilla)
    estr = (y + n * 14) / 8
    f = estr - math.floor(estr)
    t = 0.18 + n * 0.52 + osc
    if f < 0.16:
        t += 0.28
    elif f < 0.30:
        t -= 0.08
    return paleta_tramada(pal, t, x, y)


def _dragon(c: Capa, x, y, esc=1.0, flip=1, cuerpo=(164, 52, 58), luz=(214, 88, 76),
            sombra=(102, 30, 42), ala_mem=(186, 76, 68), patas=False, ala_arriba=1.0,
            fuego=False, ojo_col=(255, 224, 96)):
    """Dragón en pixel art con membrana alar, huesos, cuernos, púas dorsales y fuego."""
    def pt(px, py):
        return (x + px * esc * flip, y + py * esc)
    u = ala_arriba

    def ala(dx, dy, sc, col_m, col_h):
        pts = [(8, -5), (3, -30 * u), (-8, -54 * u), (-36, -66 * u), (-38, -50 * u),
               (-29, -41 * u), (-28, -28 * u), (-20, -23 * u), (-17, -13 * u), (-9, -9 * u), (-7, -2)]
        c.poly([pt(px * sc + dx, py * sc + dy) for px, py in pts], col_m)
        # Dedos / nervios del ala.
        p0 = pt(8 * sc + dx, -5 * sc + dy)
        for tx, ty in ((-36, -66 * u), (-29, -41 * u), (-20, -23 * u)):
            c.line([p0, pt(tx * sc + dx, ty * sc + dy)], col_h, w=max(1, int(round(1.4 * esc))))

    # Ala lejana (en sombra).
    ala(13, 1, 0.82, sombra, cuerpo)
    # Cola larga con punta en flecha.
    cola = [pt(-15, 0), pt(-40, 5), pt(-65, 1), pt(-80, -7), pt(-90, -6)]
    c.line(cola, cuerpo, w=max(2, int(round(6 * esc))))
    c.line(cola[1:], sombra, w=max(1, int(round(3 * esc))))
    c.poly([pt(-86, -5), pt(-98, -13), pt(-94, -1)], luz)
    # Cuerpo, cuello y cabeza.
    torso = [(-22, -2), (0, -9), (16, -7), (26, -14), (36, -24), (44, -27), (54, -24),
             (53, -20), (43, -18), (35, -14), (24, -3), (10, 4), (-12, 4)]
    c.poly([pt(px, py) for px, py in torso], cuerpo)
    # Lomo iluminado y panza escamada.
    c.line([pt(-18, -3), pt(0, -9), pt(16, -7), pt(26, -14), pt(36, -24), pt(52, -24)], luz)
    c.line([pt(-10, 3), pt(10, 3), pt(24, -3), pt(34, -13)], mix(luz, (244, 212, 138), 0.45))
    # Cuernos y púas dorsales.
    c.poly([pt(40, -26), pt(34, -35), pt(44, -27)], (226, 214, 188))
    c.poly([pt(38, -26), pt(29, -32), pt(40, -25)], (188, 174, 150))
    for i in range(6):
        px = -6 + i * 7
        py = -9 - i * 2.4
        c.poly([pt(px - 2, py + 1), pt(px, py - 4), pt(px + 2, py + 1)], luz)
    # Patas (si está posado).
    if patas:
        c.line([pt(5, 2), pt(10, 14), pt(7, 23)], cuerpo, w=max(2, int(round(4 * esc))))
        c.line([pt(-13, 2), pt(-17, 14), pt(-12, 23)], cuerpo, w=max(2, int(round(5 * esc))))
        for gx in (5, 9, -14, -10):
            c.pix(*pt(gx, 23), (228, 218, 194))
    # Ala cercana (membrana viva + borde superior iluminado).
    ala(0, 0, 1.0, ala_mem, luz)
    # Ojo brillante.
    ex, ey = pt(45, -24)
    c.rect(ex, ey, max(1, int(1.6 * esc)), max(1, int(1.4 * esc)), L(ojo_col, (255, 240, 130)))
    c.glow(ex, ey, max(3, int(4 * esc)), ojo_col, 0.55)
    # Brasa / chorro corto de fuego de noche si está escupiendo.
    if fuego:
        fx, fy = pt(56, -22)
        c.poly([pt(53, -22), pt(66, -25), pt(72, -21), pt(64, -17)], L(None, (255, 132, 42)))
        c.poly([pt(53, -22), pt(62, -23), pt(61, -20)], L(None, (255, 236, 138)))
        c.glow(fx + 6 * flip, fy, int(18 * esc), (255, 142, 48), 0.55)


def _arbol_seco(c: Capa, x, base, alto, col=(48, 42, 58), luz=(78, 68, 92)):
    r = c.r
    tx = x + r.randint(-5, 5)
    c.poly([(x - 5, base), (x + 5, base), (tx + 1, base - alto), (tx - 1, base - alto)], col)
    c.line([(x - 4, base), (tx - 1, base - alto)], luz)
    for i in range(5):
        t = 0.38 + i * 0.12
        bx = int(x + (tx - x) * t)
        by = int(base - alto * t)
        sgn = 1 if i % 2 else -1
        largo = int(alto * (0.28 - i * 0.03))
        mx = bx + sgn * largo // 2
        my = by - largo // 3
        ex = bx + sgn * largo
        ey = by - largo // 2 - r.randint(2, 10)
        c.line([(bx, by), (mx, my), (ex, ey)], col, w=2 if i < 2 else 1)
        c.line([(mx, my), (mx + sgn * 8, my - 10)], col)


def _hongo(c: Capa, x, base, alto, ancho, tallo_l=(232, 224, 214), tallo_s=(176, 166, 178),
           copa_l=(218, 68, 92), copa_s=(142, 36, 66), puntos=(252, 236, 226), incl=0.0, brillo=True):
    """Hongo gigante en pixel art con tallo sombreado, láminas, lunares y bioluminiscencia."""
    r = c.r
    tx = int(x + incl * alto)
    ty = int(base - alto)
    # Tallo ligeramente curvo con luz izquierda y sombra derecha.
    tw0 = max(4, ancho // 5)
    tw1 = max(3, ancho // 7)
    for i in range(alto):
        t = i / max(1, alto - 1)
        px = int(x + incl * alto * (t ** 1.3))
        py = base - i
        w = int(tw0 + (tw1 - tw0) * t)
        c.rect(px - w // 2, py, w, 1, tallo_l)
        c.rect(px + 1, py, max(1, w // 2), 1, tallo_s)
    # Láminas (branquias) debajo de la copa.
    hw = ancho // 2
    c.ell(tx - hw + 2, ty - 2, tx + hw - 2, ty + max(4, ancho // 9), (196, 176, 188))
    for gx in range(tx - hw + 4, tx + hw - 3, 4):
        c.line([(tx, ty), (gx, ty + max(3, ancho // 10))], (136, 114, 134))
    # Sombrero abombado con degradado Bayer de luz a sombra.
    ch = max(10, int(ancho * 0.42))
    for dy in range(-ch, 3):
        u = dy / max(1, ch)
        if u < -1:
            continue
        rw = int(hw * math.sqrt(max(0.0, 1 - (max(0.0, -u) ** 1.7))))
        for dx in range(-rw, rw + 1):
            px, py = tx + dx, ty + dy
            t = 0.25 + (dx / max(1, hw)) * 0.7 + (dy + ch) / (ch * 2.5)
            col = copa_s if t * 16 > BAYER[py & 3][px & 3] + 0.5 else copa_l
            c.pix(px, py, col)
    # Lunares luminosos en el sombrero.
    for _ in range(max(4, ancho // 14)):
        lx = tx + r.randint(-int(hw * 0.7), int(hw * 0.7))
        ly = ty - r.randint(3, max(4, ch - 4))
        rad = r.randint(2, max(2, ancho // 24))
        c.ell(lx - rad, ly - rad // 2 - 1, lx + rad, ly + rad // 2 + 1, L(puntos, (255, 224, 248)))
    if brillo:
        c.glow(tx, ty - ch // 3, int(hw * 1.15), (255, 110, 190), 0.34)
        c.glow(tx, ty + 4, int(hw * 0.8), (118, 224, 255), 0.24)
    return tx, ty


# =========================================================================================
# 1. Castillo del Dragón: fortaleza gótica en risco, viaducto y dragón carmesí
# =========================================================================================

def castillo_far(c: Capa):
    r = c.r
    bruma = (164, 166, 206)
    picos = ((66, 152, 136), (206, 118, 152), (506, 138, 160), (608, 166, 116))
    nieve = [(242, 240, 252), (214, 212, 238), (180, 178, 216), (146, 142, 190)]
    roca = [(138, 132, 176), (112, 106, 150), (88, 84, 126), (66, 62, 100)]
    montana(c, picos, 322, roca, nieve, bruma=bruma, linea_nieve=0.32, bruma_alto=88, semilla=7)
    # Bruma de valle en la base (evita huecos entre far y mid).
    c.rect(0, 294, AW, 34, mix((116, 112, 152), bruma, 0.4))
    # Dragón lejano planeando a la izquierda.
    _dragon(c, 116, 92, esc=0.45, flip=1, cuerpo=(96, 86, 128), luz=(132, 122, 162),
            sombra=(70, 62, 98), ala_mem=(110, 98, 142), ala_arriba=0.65, ojo_col=(220, 180, 120))


def castillo_mid(c: Capa):
    r = c.r
    # Risco principal del castillo + ladera derecha para el viaducto.
    for x in range(180, 476):
        u = (x - 328) / 148
        if abs(u) >= 1:
            continue
        top = 204 + 132 * (abs(u) ** 2.4) + math.sin(x * 0.09) * 3
        for y in range(int(top), AH):
            c.pix(x, y, _roca_pal(x, y, PIEDRA_CAST, 15, 0.28 + (0.2 if x > 365 else 0.0)))
    for x in range(512, AW):
        top = 216 + (540 - min(540, x)) * 1.6 + math.sin(x * 0.11) * 3
        for y in range(int(top), AH):
            c.pix(x, y, _roca_pal(x, y, PIEDRA_CAST, 25, 0.32))

    # Viaducto de piedra con arcos de medio punto uniendo el castillo a la ladera derecha.
    c.rect(410, 212, 138, 8, (112, 104, 134))
    c.rect(410, 212, 138, 2, (152, 144, 174))
    for i in range(4):
        ax = 426 + i * 28
        c.rect(ax - 3, 220, 6, 108, (96, 88, 118))
        c.rect(ax - 3, 220, 2, 108, (132, 124, 154))
        # Arco entre pilares.
        if i < 3:
            cx_a = ax + 14
            for dx in range(-11, 12):
                dy = int(math.sqrt(max(0, 121 - dx * dx)) * 0.65)
                c.rect(cx_a + dx, 220, 1, max(1, 9 - dy), (88, 80, 110))

    # === CASTILLO GÓTICO (motivo central en heroX=0.52) ===
    # Muralla principal con sillares y almenas.
    for y in range(172, 224):
        for x in range(236, 412):
            ladr = ((x + (y // 5) * 6) % 10 == 0) or (y % 5 == 0)
            col = (110, 102, 132) if ladr else ((146, 138, 168) if x < 360 else (118, 110, 142))
            c.pix(x, y, col)
    for mx in range(236, 412, 8):
        c.rect(mx, 166, 5, 6, (148, 140, 170))
        c.rect(mx, 166, 5, 1, (186, 178, 206))

    # Cinco torres escalonadas con tejados cónicos azules y estandartes rojos.
    torres = ((238, 110, 26), (282, 82, 24), (326, 52, 32), (374, 96, 24), (410, 126, 26))
    luces = [(255, 220, 126), (255, 194, 96), (255, 236, 168)]
    for tx, ty, tw in torres:
        x0 = tx - tw // 2
        for y in range(ty, 224):
            for x in range(x0, x0 + tw):
                en_somb = x > tx + tw // 6
                ladr = ((x + (y // 5) * 4) % 8 == 0) or (y % 5 == 0)
                col = (94, 86, 118) if ladr else ((122, 114, 146) if en_somb else (154, 146, 178))
                c.pix(x, y, col)
        # Borde de almenas bajo el tejado.
        c.rect(x0 - 2, ty - 2, tw + 4, 4, (124, 116, 148))
        # Tejado cónico con cara iluminada y cara en sombra.
        th = int(tw * 1.45)
        c.poly([(x0 - 5, ty), (tx, ty - th), (x0 + tw + 5, ty)], TECHO_L)
        c.poly([(tx, ty - th), (x0 + tw + 5, ty), (tx + 2, ty)], TECHO_S)
        c.line([(x0 - 5, ty), (tx, ty - th)], (126, 148, 196))
        # Mástil y banderín carmesí.
        c.rect(tx, ty - th - 14, 1, 14, (74, 68, 92))
        c.poly([(tx + 1, ty - th - 14), (tx + 13, ty - th - 11), (tx + 1, ty - th - 8)], (198, 56, 68))
        # Ventanas iluminadas de noche.
        ventanas(c, x0 + 5, ty + 14, tw - 10, min(90, 210 - ty), 8, 18, (64, 62, 86), luces, prob=0.65, tam=(3, 5))
        c.glow(tx, ty + 30, 14, (255, 190, 96), 0.25)

    # Ventanas de la muralla y portón arqueado con reja + antorchas.
    ventanas(c, 254, 184, 142, 18, 18, 14, (64, 62, 86), luces, prob=0.7, tam=(4, 6))
    c.poly([(314, 224), (314, 198), (326, 188), (338, 198), (338, 224)], (46, 40, 62))
    for rx in range(317, 336, 4):
        c.rect(rx, 194, 1, 30, (92, 86, 108))
    c.rect(318, 206, 16, 18, L((54, 48, 72), (255, 184, 88)))
    c.glow(326, 212, 22, (255, 176, 84), 0.5)
    for ax in (308, 344):
        c.foco(ax, 206, (255, 186, 86), r=7, fuerza=0.5)

    # Dragón carmesí sobrevolando la torre derecha con fuego de noche.
    _dragon(c, 506, 100, esc=1.16, flip=-1, fuego=True, ala_arriba=0.92)

    # Bosque de pinos oscuros y loma al pie del risco.
    loma = suave(perfil(r, 318, 7, 0.55), 2)
    sombrear_perfil(c, loma, (58, 62, 92), (38, 40, 68), borde=(84, 88, 122), hasta=AH)
    for px, h in ((22, 68), (52, 84), (84, 62), (118, 52), (546, 58), (578, 78), (612, 66)):
        pino(c, px, int(loma[px]) + 8, h, (44, 52, 80), (28, 34, 58))


def castillo_near(c: Capa):
    r = c.r
    borde = perfil(r, 342, 6, 0.55)
    borde = suave([borde[x] + 10 * math.exp(-((x - 320) / 150) ** 2) for x in range(AW)], 3)
    for x in range(AW):
        for y in range(int(borde[x]), AH):
            c.pix(x, y, _roca_pal(x, y, PIEDRA_CAST, 43, 0.55))
    # Árboles secos retorcidos y brasero en ruinas enmarcando.
    _arbol_seco(c, 42, 352, 168)
    _arbol_seco(c, 606, 350, 152)
    # Ruina con antorcha a la izquierda.
    c.rect(108, 318, 14, 34, (58, 52, 76))
    c.rect(108, 318, 4, 34, (84, 76, 106))
    c.foco(115, 315, (255, 178, 82), r=12, fuerza=0.55, tam=2)


# =========================================================================================
# 2. Nido en el Volcán: aguja de basalto, ríos de lava, dragón posado y huevos
# =========================================================================================

def nido_far(c: Capa):
    r = c.r
    bruma = (132, 102, 106)
    picos = ((86, 164, 134), (236, 144, 152), (548, 156, 156))
    roca = [(124, 100, 108), (102, 82, 92), (80, 64, 76), (60, 48, 60)]
    montana(c, picos, 334, roca, None, bruma=bruma, bruma_alto=100, semilla=11, aspereza=1.8)
    c.rect(0, 304, AW, 40, (80, 62, 72))
    # Resplandor volcánico nocturno detrás de la aguja central para recortar al dragón.
    c.glow(326, 134, 128, (255, 104, 42), 0.58, ry=92)
    for y in range(230, 326):
        t = ((y - 230) / 96) ** 1.4
        for x in range(AW):
            if t * 8 > BAYER[y & 3][x & 3] + 1:
                c.velo(x, y, L(None, (255, 96, 40)), 0.46)


def _rio_lava(c: Capa, pts, w_ini, w_fin):
    """Río de lava pixel art con orilla oscura, flujo naranja, núcleo amarillo y brillo."""
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        pasos = max(1, int(math.hypot(x1 - x0, y1 - y0)))
        for k in range(pasos):
            t = k / pasos
            g = (i + t) / (len(pts) - 1)
            px = int(x0 + (x1 - x0) * t)
            py = int(y0 + (y1 - y0) * t)
            w = int(w_ini + (w_fin - w_ini) * g)
            c.rect(px - w // 2 - 1, py, w + 2, 2, (42, 28, 34))
            c.rect(px - w // 2, py, w, 2, L((228, 84, 34), (255, 108, 36)))
            cw = max(1, w // 2)
            c.rect(px - cw // 2, py, cw, 2, L((252, 174, 58), (255, 224, 104)))
    for px, py in pts:
        c.glow(px, py, 20, (255, 112, 36), 0.42)


def nido_mid(c: Capa):
    r = c.r
    # Colinas laterales de basalto.
    for x in range(0, 190):
        top = 266 + ((x - 50) / 140) ** 2 * 64 + math.sin(x * 0.1) * 4
        for y in range(int(top), AH):
            c.pix(x, y, _roca_pal(x, y, BASALTO, 31, 0.25))
    for x in range(450, AW):
        top = 264 + ((x - 580) / 130) ** 2 * 64 + math.sin(x * 0.09) * 4
        for y in range(int(top), AH):
            c.pix(x, y, _roca_pal(x, y, BASALTO, 37, 0.25))

    # Aguja volcánica escarpada central (heroX=0.5): perfil quebrado con cornisas, arista que
    # separa la cara al sol de la cara en sombra y columnas de basalto en la parte baja.
    quiebre = perfil(r, 0, 1.0, 0.6, pasos=8)
    for x in range(180, 476):
        u = (x - 328) / 148
        if abs(u) >= 1:
            continue
        au = abs(u)
        top = 134 + 200 * (au ** 1.35) + quiebre[x] * (4 + 26 * au) + ruido(x, 0, 12, 5) * 8
        top += 10 * math.floor(au * 6 + ruido(x, 3, 20, 6) * 0.8) * au  # cornisas escalonadas
        for y in range(int(top), AH):
            arista = 340 + (y - 134) * 0.12 + (ruido(0, y, 16, 8) - 0.5) * 10
            osc = 0.36 if x > arista else 0.06
            if y > 250 and (x // 7) % 2 == 0:
                osc += 0.08  # columnas de basalto
            col = _roca_pal(x, y, BASALTO, 41, osc)
            if y == int(top) and x < arista:
                col = BASALTO[0]
            c.pix(x, y, col)

    # Ríos de lava incandescentes.
    _rio_lava(c, [(344, 146), (358, 190), (348, 236), (378, 282), (368, 358)], 5, 12)
    _rio_lava(c, [(88, 272), (108, 304), (96, 358)], 4, 8)
    _rio_lava(c, [(558, 268), (546, 304), (566, 358)], 4, 9)

    # Dragón posado en la cima con alas extendidas y ojo dorado brillante.
    _dragon(c, 324, 118, esc=1.35, flip=1, cuerpo=(58, 36, 52), luz=(120, 56, 68),
            sombra=(34, 22, 36), ala_mem=(86, 40, 54), patas=True, ala_arriba=1.08,
            ojo_col=(255, 234, 108))

    # Árboles calcinados en los flancos.
    for ax, ay, ah in ((146, 308, 56), (484, 304, 48), (522, 294, 62)):
        _arbol_seco(c, ax, ay, ah, (38, 28, 36), (72, 48, 54))


def nido_near(c: Capa):
    r = c.r
    borde = suave(perfil(r, 340, 8, 0.58), 2)
    for x in range(AW):
        for y in range(int(borde[x]), AH):
            c.pix(x, y, _roca_pal(x, y, BASALTO, 53, 0.55))
    # Peñascos en esquinas.
    for rx, ry, rad in ((58, 342, 34), (590, 336, 42)):
        c.poly([(rx - rad, ry + 20), (rx - rad // 2, ry - rad // 2), (rx, ry - int(rad * 0.7)),
                (rx + rad // 2, ry - rad // 3), (rx + rad, ry + 20)], (36, 26, 34))
        c.line([(rx - rad // 2, ry - rad // 2), (rx, ry - int(rad * 0.7))], (88, 54, 58))
    # Nido de 3 huevos de dragón escamados con vetas incandescentes de noche.
    for hx, hy in ((282, 344), (304, 348), (326, 345)):
        c.ell(hx - 7, hy - 16, hx + 7, hy + 2, (98, 62, 66))
        c.ell(hx - 5, hy - 15, hx + 1, hy - 2, (144, 88, 82))
        # Escamas y grietas de fuego nocturnas.
        for sx, sy in ((-3, -10), (1, -7), (-2, -4), (3, -11)):
            c.pix(hx + sx, hy + sy, L((64, 40, 48), (255, 164, 62)))
        c.glow(hx, hy - 7, 14, (255, 128, 48), 0.45)


# =========================================================================================
# 3. Bosque Encantado: árbol hueco con casita, hongos gigantes luminosos y dragón
# =========================================================================================

def bosque_far(c: Capa):
    r = c.r
    bruma = (158, 174, 212)
    # Dos planos de bosque antiguo: troncos con corteza (luz a la izquierda) y copas en tres tonos
    # con textura de follaje, mezclados hacia la bruma.
    for plano, (col_t, col_c, n_arb, hmin, hmax, neb) in enumerate((
            ((116, 126, 162), (108, 140, 162), 18, 130, 210, 0.42),
            ((86, 98, 136), (76, 116, 134), 13, 115, 180, 0.24))):
        t_l, t_m, t_s = (mix(mix(col_t, (214, 224, 246), 0.3), bruma, neb), mix(col_t, bruma, neb),
                         mix(mix(col_t, (40, 44, 70), 0.35), bruma, neb))
        c_l, c_m, c_s = (mix(mix(col_c, (220, 236, 236), 0.3), bruma, neb), mix(col_c, bruma, neb),
                         mix(mix(col_c, (34, 52, 70), 0.35), bruma, neb))
        for i in range(n_arb):
            x = int((i + 0.5) * (AW / n_arb) + r.randint(-14, 14))
            alto = r.randint(hmin, hmax)
            w = r.randint(8, 16)
            y0 = 310 - alto
            for xx in range(x - w // 2, x + w - w // 2):
                f = (xx - (x - w // 2)) / max(1, w - 1)
                for yy in range(y0, 310):
                    veta = ruido(xx * 2.2, yy * 0.2, 5, 70 + plano, 2)
                    tt = 0.15 + f * 0.7 + (veta - 0.5) * 0.5
                    c.pix(xx, yy, paleta_tramada([t_l, t_m, t_s], tt, xx, yy))
            # Raíces que se abren en la base.
            c.poly([(x - w // 2 - 5, 310), (x - w // 2, 296), (x + w // 2, 296), (x + w // 2 + 5, 310)], t_m)
            for _ in range(3):
                cx = x + r.randint(-20, 20)
                cy = y0 + r.randint(-12, 12)
                rx = r.randint(18, 34)
                ry = r.randint(12, 22)
                for yy in range(cy - ry, cy + ry + 1):
                    for xx in range(cx - rx, cx + rx + 1):
                        dd = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                        borde_n = ruido(xx, yy, 5, 90 + plano, 2) * 0.35
                        if dd > 0.85 + borde_n or not (0 <= xx < AW and 0 <= yy < AH):
                            continue
                        tt = 0.2 + (xx - cx) / rx * 0.3 + (yy - cy) / ry * 0.35 + \
                            (ruido(xx, yy, 4, 95 + plano, 2) - 0.5) * 0.6
                        c.pix(xx, yy, paleta_tramada([c_l, c_m, c_s], tt, xx, yy))
    # Bruma tramada entre los troncos.
    for y in range(180, 318):
        t = (y - 180) / 138
        for x in range(AW):
            if t * 11 > BAYER[y & 3][x & 3] + 1:
                c.velo(x, y, bruma, 0.42)
    # Dragón feérico surcando el cielo entre las copas.
    _dragon(c, 404, 78, esc=0.52, flip=-1, cuerpo=(84, 108, 154), luz=(132, 164, 212),
            sombra=(56, 72, 114), ala_mem=(102, 138, 186), ala_arriba=0.8, ojo_col=(140, 255, 228))


def bosque_mid(c: Capa):
    r = c.r
    # Claro cubierto de musgo y pasto.
    suelo = suave(perfil(r, 308, 6, 0.52), 2)
    sombrear_perfil(c, suelo, (76, 122, 92), (48, 84, 74), borde=(106, 158, 108), hasta=AH)
    for _ in range(90):
        gx = r.randint(0, AW - 1)
        gy = int(suelo[gx]) + r.randint(2, 40)
        c.rect(gx, gy, 2, 1, r.choice([(98, 154, 104), (62, 108, 86), (130, 182, 124)]))

    # === ÁRBOL HUECO CON CASITA Y FAROL ===
    tx = 166
    cort_l, cort_m, cort_s = (116, 94, 108), (82, 66, 86), (52, 42, 62)
    # Tronco ancho con vetas de corteza y raíces nudosas.
    for y in range(62, 326):
        t = (y - 62) / 264
        w = int(34 + 26 * (t ** 1.4))
        cx = int(tx + math.sin(t * 3.4) * 5)
        for x in range(cx - w // 2, cx + w // 2):
            veta = ruido(x * 2.5, y * 0.25, 6, 11, 2)
            col = cort_l if x < cx - w // 6 else (cort_s if x > cx + w // 6 else cort_m)
            if veta < 0.36:
                col = cort_s
            elif veta > 0.68 and x < cx:
                col = mix(col, (162, 136, 146), 0.4)
            c.pix(x, y, col)
    # Raíces extendidas sobre el musgo.
    c.line([(tx - 16, 290), (tx - 44, 314), (tx - 68, 326)], cort_m, w=10)
    c.line([(tx - 16, 288), (tx - 44, 312), (tx - 66, 324)], cort_l, w=2)
    c.line([(tx + 18, 290), (tx + 44, 312), (tx + 66, 326)], cort_s, w=9)
    # Ramas altas y copa frondosa en varios tonos.
    for ang, ln in ((-26, 98), (-154, 92), (-60, 74), (-120, 78)):
        a = math.radians(ang)
        c.line([(tx, 108), (tx + math.cos(a) * ln * 0.6, 108 + math.sin(a) * ln * 0.6 + 8),
                (tx + math.cos(a) * ln, 108 + math.sin(a) * ln)], cort_m, w=8)
    for cx, cy, rad in ((tx - 78, 56, 42), (tx + 82, 48, 46), (tx - 10, 22, 54),
                        (tx + 34, 30, 44), (tx - 38, 76, 36), (tx + 48, 78, 38)):
        c.ell(cx - rad, cy - int(rad * 0.65), cx + rad, cy + int(rad * 0.65), (46, 86, 84))
        c.ell(cx - rad + 4, cy - int(rad * 0.62), cx + rad // 2, cy + rad // 4, (68, 118, 98))
        c.ell(cx - rad + 8, cy - int(rad * 0.58), cx, cy - rad // 5, (98, 152, 112))
    # Puerta redonda/arqueada de madera, escalones y ventanita cálida.
    c.poly([(tx - 13, 240), (tx - 13, 218), (tx, 207), (tx + 13, 218), (tx + 13, 240)], (64, 44, 50))
    c.poly([(tx - 10, 240), (tx - 10, 220), (tx, 211), (tx + 10, 220), (tx + 10, 240)],
           L((122, 82, 58), (255, 210, 112)))
    c.rect(tx - 16, 240, 32, 4, (132, 118, 134))
    c.rect(tx - 12, 244, 24, 3, (104, 92, 112))
    c.glow(tx, 226, 28, (255, 198, 104), 0.52)
    # Ventanita redonda arriba.
    c.ell(tx - 6, 172, tx + 6, 184, (64, 44, 50))
    c.ell(tx - 4, 174, tx + 4, 182, L((78, 96, 118), (255, 224, 136)))
    c.glow(tx, 178, 14, (255, 206, 110), 0.45)
    # Farol feérico colgando de la rama derecha.
    lx, ly = tx + 68, 114
    c.rect(lx, 88, 1, 22, (48, 44, 60))
    c.rect(lx - 4, ly - 5, 9, 10, (56, 50, 72))
    c.rect(lx - 2, ly - 3, 5, 6, L((242, 226, 166), (255, 240, 168)))
    c.glow(lx, ly, 24, (255, 220, 128), 0.55)

    # === HONGOS GIGANTES BIOLUMINISCENTES (centro-derecha, heroX=0.52) ===
    for hx, alto, ancho, incl in ((312, 98, 86, 0.05), (382, 66, 60, -0.09), (446, 118, 98, 0.07),
                                  (532, 78, 70, -0.05), (594, 56, 52, 0.08)):
        _hongo(c, hx, 314, alto, ancho, incl=incl)
    # Honguitos dispersos + esporas brillantes de noche.
    for _ in range(28):
        mx = r.randint(12, AW - 12)
        my = int(suelo[mx]) + r.randint(2, 14)
        _hongo(c, mx, my, r.randint(8, 15), r.randint(10, 18),
               copa_l=(172, 72, 142), copa_s=(110, 44, 106), brillo=False)
    for _ in range(22):
        fx = r.randint(240, AW - 16)
        fy = r.randint(286, 336)
        c.foco(fx, fy, r.choice([(116, 255, 226), (255, 150, 224)]), r=5, fuerza=0.45)


def bosque_near(c: Capa):
    r = c.r
    borde = perfil(r, 342, 5, 0.52)
    borde = suave([borde[x] + 10 * math.exp(-((x - 320) / 150) ** 2) for x in range(AW)], 3)
    sombrear_perfil(c, borde, (38, 66, 58), (20, 38, 42), borde=(62, 104, 78), hasta=AH)
    # Hongos oscuros luminosos y helechos en las esquinas.
    for hx in (84, 558):
        _hongo(c, hx, 352, 34, 42, tallo_l=(96, 86, 112), tallo_s=(62, 54, 78),
               copa_l=(124, 42, 86), copa_s=(74, 24, 58), puntos=(226, 166, 214), brillo=True)
    # Hojas grandes de selva encantada en los bordes.
    for x0, sgn in ((-4, 1), (644, -1)):
        for k in range(5):
            ang = math.radians((-30 - k * 12) if sgn > 0 else (-150 + k * 12))
            largo = 66 + k * 8
            for j in range(largo):
                u = j / largo
                px = int(x0 + math.cos(ang) * j)
                py = int(352 - k * 16 + math.sin(ang) * j + u * u * 18)
                w = max(1, int(math.sin(math.pi * u) * 7))
                c.rect(px - w // 2, py, w, 2, (30, 56, 54) if j % 2 else (44, 80, 68))


ESCENAS = {
    "castillo_dragon": ("castillo_dragon", {"far": castillo_far, "mid": castillo_mid, "near": castillo_near}),
    "nido_volcan": ("nido_volcan", {"far": nido_far, "mid": nido_mid, "near": nido_near}),
    "bosque_encantado": ("bosque_encantado", {"far": bosque_far, "mid": bosque_mid, "near": bosque_near}),
}
