"""Horizontes Zen: santuario con torii en el lago, valle del templo y dunas estrelladas.

Sustituye las capas anteriores (siluetas planas con halos suaves) por pixel art con el mismo
método que el resto de las colecciones. La vida (grullas, barcas, monjes, caravanas) la pone el
motor desde pack.json; aquí solo va lo fijo.
"""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, mix, montana, paleta_tramada, perfil, ruido,
                      sombrear_perfil, suave)
from escenas_jurasico import _palmera
from escenas_romanticos import _reflejo

CALIDA = [(255, 214, 140), (255, 196, 120), (255, 232, 180)]


# --- piezas comunes -------------------------------------------------------------------------

def _toro(c: Capa, x, base, piedra=(176, 172, 160), sombra=(128, 124, 118)):
    """Linterna de piedra (tōrō) de 8×16 con su luz cálida de noche."""
    c.rect(x - 4, base - 2, 9, 2, sombra)
    c.rect(x - 1, base - 9, 3, 7, piedra)
    c.rect(x + 1, base - 9, 1, 7, sombra)
    c.rect(x - 3, base - 11, 7, 2, piedra)
    c.rect(x - 2, base - 15, 5, 4, L((90, 86, 84), (255, 212, 130)))
    c.rect(x - 3, base - 15, 1, 4, piedra)
    c.rect(x + 3, base - 15, 1, 4, sombra)
    c.poly([(x - 5, base - 15), (x, base - 19), (x + 5, base - 15)], sombra)
    c.rect(x - 4, base - 16, 9, 1, piedra)
    c.rect(x, base - 21, 1, 2, sombra)
    c.glow(x, base - 13, 12, (255, 200, 120), 0.45)


def _tejado(c: Capa, x0, x1, y, alto, col, luz, sombra, vuelo=3):
    """Tejado oriental de alero curvo: puntas levantadas y cumbrera."""
    w = x1 - x0
    for i in range(alto):
        t = i / max(1, alto - 1)
        ins = int(round((1 - t) ** 1.6 * w * 0.28))
        a, b = x0 + ins - vuelo, x1 - ins + vuelo
        c.rect(a, y + i, b - a, 1, col)
        c.pix(a, y + i, sombra)
        c.pix(b - 1, y + i, sombra)
    c.rect(x0 + int(w * 0.28) - vuelo, y - 1, w - 2 * int(w * 0.28) + 2 * vuelo, 1, luz)
    # Puntas del alero.
    c.rect(x0 - vuelo - 2, y + alto - 3, 2, 2, col)
    c.rect(x1 + vuelo, y + alto - 3, 2, 2, col)
    c.pix(x0 - vuelo - 3, y + alto - 4, col)
    c.pix(x1 + vuelo + 2, y + alto - 4, col)
    c.rect(x0 - vuelo, y + alto, x1 - x0 + 2 * vuelo, 1, sombra)


def _copa_pino(c: Capa, cx, cy, rx, ry, osc, med, luz):
    """Nube de agujas aplanada (pino japonés), tramada y con luz arriba a la izquierda."""
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            dd = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            borde = ruido(x, y, 3, cx + cy, 1) * 0.35
            if dd > 1 - borde:
                continue
            t = 0.35 + (y - cy) / ry * 0.35 + (x - cx) / rx * 0.15 + ruido(x, y, 4, cx, 2) * 0.4
            c.pix(x, y, paleta_tramada([luz, med, osc], t, x, y))


def _pino_jap(c: Capa, x, base, alto, osc=(30, 66, 54), med=(48, 96, 70), luz=(86, 136, 86),
              tronco=(96, 70, 56), incl=0.25):
    """Pino japonés: tronco torcido y pisos de copas planas."""
    r = c.r
    puntos = []
    for i in range(alto):
        t = i / max(1, alto - 1)
        px = x + int(round(math.sin(t * 2.4) * alto * incl))
        py = base - i
        w = 3 if t < 0.5 else 2
        c.rect(px - w // 2, py, w, 1, tronco)
        c.pix(px + w // 2, py, mix(tronco, (40, 30, 30), 0.4))
        puntos.append((px, py))
    for k in range(4):
        px, py = puntos[min(len(puntos) - 1, int(alto * (0.45 + k * 0.17)))]
        lado = -1 if k % 2 else 1
        largo = int(alto * (0.5 - k * 0.08))
        ex = px + lado * largo
        c.line([(px, py), (ex, py - 3)], tronco)
        _copa_pino(c, ex, py - 5, max(5, int(largo * 0.75)), max(3, int(alto * 0.09)), osc, med, luz)
    tx, ty = puntos[-1]
    _copa_pino(c, tx, ty - 2, max(6, int(alto * 0.32)), max(3, int(alto * 0.1)), osc, med, luz)
    r.random()


def _reflejo_de(c: Capa, fig: Capa, base, agua, fuerza=0.45, semilla=3):
    """Refleja en el agua una figura (otra capa) que se apoya en `base`."""
    kagua = c.k(agua)[:3]
    for y in range(max(0, base - 140), base):
        ry = 2 * base - y - 1
        if ry >= AH:
            continue
        d = base - y
        for x in range(AW):
            p = fig.px[x, y]
            if p[3] < 150:
                continue
            onda = int(round(math.sin(ry * 1.1 + x * 0.05) * (0.5 + d * 0.03)))
            sx = x + onda
            if not (0 <= sx < AW):
                continue
            if (d / 140) * 10 > BAYER[ry & 3][sx & 3] + 0.5 + ruido(sx, ry * 4, 7, semilla, 1) * 5:
                continue
            c.px[sx, ry] = mix(p[:3], kagua, fuerza) + (255,)


def _juncos(c: Capa, x0, x1, base, alto, col, flor=None):
    r = c.r
    for x in range(x0, x1, 2):
        h = int(alto * r.uniform(0.5, 1.0))
        inc = r.uniform(-0.25, 0.25)
        for i in range(h):
            c.pix(int(x + inc * i), base - i, col if i < h - 2 else mix(col, (240, 230, 160), 0.3))
        if flor and r.random() < 0.25:
            fx, fy = int(x + inc * h), base - h
            c.rect(fx - 1, fy - 1, 3, 2, flor)
            c.pix(fx, fy - 2, mix(flor, (255, 255, 255), 0.4))


# =========================================================================================
# Santuario de Niebla: torii rojo en el lago, santuario en la orilla y montañas con bruma
# =========================================================================================

BRUMA_T = (204, 212, 230)
AGUA_T = [(156, 196, 214), (118, 166, 198), (88, 134, 176), (64, 104, 150)]
Y_LAGO = 252


def torii_far(c: Capa):
    roca = [(186, 194, 216), (158, 168, 198), (128, 140, 178), (104, 114, 156)]
    nieve = [(246, 248, 252), (222, 228, 242), (196, 204, 228)]
    montana(c, [(150, 92, 120), (300, 70, 120), (470, 98, 110), (600, 120, 90)], Y_LAGO, roca, nieve,
            bruma=BRUMA_T, linea_nieve=0.22, bruma_alto=110, semilla=21, aspereza=0.7)
    # Colinas boscosas con bruma entre capas.
    for k, (base, amp, col_l, col_s, bru) in enumerate((
            (214, 12, (120, 150, 156), (98, 124, 140), 0.45),
            (232, 9, (92, 128, 120), (70, 104, 106), 0.25))):
        alt = suave(perfil(c.r, base, amp, 0.6, pasos=8), 3)
        sombrear_perfil(c, alt, mix(col_l, BRUMA_T, bru), mix(col_s, BRUMA_T, bru),
                        borde=mix(col_l, (230, 236, 240), 0.4), hasta=Y_LAGO)
        # Copas de árboles en la cresta.
        for x in range(0, AW, 3):
            if c.r.random() < 0.55:
                h = int(alt[x])
                c.rect(x, h - 2, 2, 2, mix(col_s, BRUMA_T, bru * 0.8))
        # Franja de neblina sobre la ladera, en escalones de tramado.
        for y in range(int(base) + 4, int(base) + 12):
            for x in range(AW):
                if c.get_a(x, y) and ((x + y * 3) % 4 == 0 or ruido(x, y, 18, 40 + k) > 0.62):
                    c.velo(x, y, BRUMA_T, 0.5)
    # Pagoda lejana en la colina de la izquierda.
    px, pb = 96, 214
    for i, w in enumerate((14, 12, 10)):
        y = pb - 7 - i * 7
        c.rect(px - w // 2 + 2, y + 2, w - 4, 5, mix((150, 80, 70), BRUMA_T, 0.45))
        c.rect(px - w // 2 + 3, y + 3, 2, 2, L(mix((80, 60, 70), BRUMA_T, 0.4), (255, 206, 130)))
        c.rect(px - w // 2 - 1, y, w + 2, 2, mix((70, 82, 96), BRUMA_T, 0.4))
    c.rect(px, pb - 30, 1, 6, mix((70, 82, 96), BRUMA_T, 0.4))


def _santuario(c: Capa, x, base):
    """Pabellón de santuario sobre la orilla: plataforma, pilares rojos, celosías y tejado."""
    rojo, rojo_s = (196, 62, 44), (140, 42, 36)
    madera, piedra = (92, 62, 48), (168, 164, 156)
    w = 112
    c.rect(x - 6, base - 4, w + 12, 4, piedra)
    c.rect(x - 6, base - 4, w + 12, 1, mix(piedra, (255, 255, 255), 0.3))
    for k in range(0, w + 12, 6):
        c.pix(x - 6 + k, base - 2, mix(piedra, (60, 60, 70), 0.4))
    c.rect(x, base - 26, w, 22, madera)
    for k in range(0, w + 1, 16):
        c.rect(x + k - 1, base - 26, 3, 22, rojo)
        c.pix(x + k - 1, base - 26, mix(rojo, (255, 220, 200), 0.3))
        c.rect(x + k + 1, base - 26, 1, 22, rojo_s)
    # Celosías de papel entre pilares (se encienden de noche).
    for k in range(0, w - 15, 16):
        prendida = c.r.random() < 0.7
        papel = L((234, 226, 204), (255, 214, 150) if prendida else (70, 70, 90))
        c.rect(x + k + 3, base - 22, 11, 14, papel)
        for gx in range(x + k + 5, x + k + 13, 3):
            c.rect(gx, base - 22, 1, 14, madera)
        c.rect(x + k + 3, base - 16, 11, 1, madera)
    c.rect(x, base - 27, w, 1, rojo_s)
    # Escalones al centro.
    c.rect(x + w // 2 - 8, base - 4, 16, 4, mix(piedra, (255, 255, 255), 0.15))
    # Tejado grande y su segundo piso.
    _tejado(c, x - 4, x + w + 4, base - 40, 13, (70, 92, 104), (130, 156, 166), (40, 54, 66), vuelo=6)
    _tejado(c, x + 30, x + w - 30, base - 52, 9, (70, 92, 104), (130, 156, 166), (40, 54, 66), vuelo=4)
    c.rect(x + 34, base - 43, w - 68, 3, rojo_s)
    # Remates dorados de la cumbrera.
    c.rect(x + 30, base - 54, 2, 2, (214, 176, 90))
    c.rect(x + w - 32, base - 54, 2, 2, (214, 176, 90))
    for k in range(0, w, 16):
        c.foco(x + k + 8, base - 25, (255, 190, 110), r=8, fuerza=0.35)


def _torii(c: Capa, cx, base):
    rojo, luz, som = (214, 58, 40), (242, 104, 70), (150, 38, 34)
    negro = (38, 34, 42)
    top = base - 116
    for px in (cx - 36, cx + 30):
        c.rect(px, top + 10, 7, base - top - 10, rojo)
        c.rect(px, top + 10, 1, base - top - 10, luz)
        c.rect(px + 5, top + 10, 2, base - top - 10, som)
        c.rect(px - 1, base - 8, 9, 8, negro)
        c.rect(px - 1, base - 8, 9, 1, mix(negro, (255, 255, 255), 0.3))
    # Kasagi (viga superior negra con puntas levantadas) y shimaki rojo.
    for i in range(4):
        sube = (3 - i)
        c.rect(cx - 56, top + i, 112, 1, negro if i < 3 else (70, 64, 70))
    for k in range(10):
        lev = (10 - k) // 3
        c.rect(cx - 58 + k, top - lev, 1, 3, negro)
        c.rect(cx + 57 - k, top - lev, 1, 3, negro)
    c.rect(cx - 52, top + 4, 104, 5, rojo)
    c.rect(cx - 52, top + 4, 104, 1, luz)
    c.rect(cx - 52, top + 8, 104, 1, som)
    # Nuki (viga baja) y placa central.
    c.rect(cx - 46, top + 26, 92, 4, rojo)
    c.rect(cx - 46, top + 26, 92, 1, luz)
    c.rect(cx - 46, top + 29, 92, 1, som)
    c.rect(cx - 5, top + 9, 11, 17, negro)
    c.rect(cx - 3, top + 11, 7, 13, (52, 48, 60))
    c.rect(cx - 1, top + 13, 3, 9, (196, 160, 80))
    # Faroles colgando a los lados (luz de noche).
    for fx in (cx - 22, cx + 16):
        c.rect(fx + 2, top + 30, 1, 6, negro)
        c.rect(fx, top + 36, 5, 7, L((232, 220, 196), (255, 210, 140)))
        c.rect(fx, top + 36, 5, 1, som)
        c.rect(fx, top + 42, 5, 1, som)
        c.glow(fx + 2, top + 39, 14, (255, 196, 120), 0.45)


def torii_mid(c: Capa):
    r = c.r
    # Orilla izquierda con el santuario y el camino de piedra (sobre el agua: se refleja).
    orilla = suave(perfil(r, Y_LAGO - 12, 3, 0.5, pasos=7), 4)
    for x in range(0, 228):
        h = int(orilla[x] + max(0, (x - 170) * 0.22))
        for y in range(h, Y_LAGO):
            t = 0.2 + (y - h) * 0.08 + ruido(x, y, 5, 3, 2) * 0.4
            c.pix(x, y, paleta_tramada([(132, 160, 104), (100, 134, 90), (78, 108, 80)], t, x, y))
        c.pix(x, h, (168, 190, 120))
    _pino_jap(c, 16, Y_LAGO - 12, 54)
    _santuario(c, 44, Y_LAGO - 10)
    _toro(c, 172, Y_LAGO - 7)
    _toro(c, 26, Y_LAGO - 9)
    # Islote con un pino a la derecha.
    for x in range(470, 600):
        u = (x - 535) / 65
        h = int(Y_LAGO - 12 * (1 - u * u) - ruido(x, 0, 6, 9) * 4)
        for y in range(h, Y_LAGO + 2):
            t = 0.15 + (x - 470) / 130 * 0.5 + ruido(x, y, 4, 12, 2) * 0.35
            c.pix(x, y, paleta_tramada([(170, 168, 160), (138, 136, 134), (104, 104, 110), (78, 80, 92)], t, x, y))
    _pino_jap(c, 530, Y_LAGO - 9, 44, incl=-0.3)
    _toro(c, 580, Y_LAGO - 5)
    # Agua con el reflejo de la orilla, el santuario y el islote.
    _reflejo(c, Y_LAGO, AGUA_T, mezcla=0.45, brillo=(232, 242, 250), semilla=5, cielo=(176, 200, 228))
    # Muro de piedra de la orilla, ya delante del agua.
    for x in range(0, 214):
        for y in range(Y_LAGO, Y_LAGO + 4):
            c.pix(x, y, paleta_tramada([(170, 166, 156), (128, 124, 120)], (y - Y_LAGO) * 0.25 + ((x // 7 + y) % 2) * 0.2, x, y))
    # Torii en el agua con su reflejo.
    fig = Capa(c.noche, semilla=77)
    _torii(fig, 320, 300)
    _reflejo_de(c, fig, 300, AGUA_T[1], semilla=8)
    c.pegar(fig)
    # Ondas alrededor de los pilares.
    for px in (287, 353):
        for k in range(-6, 7):
            if abs(k) > 3:
                c.pix(px + k, 301, L((226, 238, 246), (120, 140, 170)))
        c.rect(px - 3, 302, 7, 1, L((200, 222, 236), (90, 110, 150)))


def torii_near(c: Capa):
    r = c.r
    # Rama de pino arriba a la izquierda.
    tronco = (70, 52, 44)
    c.line([(-4, 22), (60, 34), (128, 30), (176, 42)], tronco, 3)
    c.line([(60, 34), (84, 52)], tronco, 2)
    c.line([(128, 30), (150, 14)], tronco, 2)
    for cx, cy, rx, ry in ((14, 16, 22, 9), (56, 26, 20, 8), (92, 50, 18, 7), (122, 22, 22, 8),
                           (152, 10, 16, 7), (178, 38, 16, 7)):
        _copa_pino(c, cx, cy, rx, ry, (24, 54, 46), (38, 80, 62), (70, 116, 80))
    # Arce rojo arriba a la derecha.
    c.line([(644, 10), (590, 26), (548, 22)], (84, 56, 48), 2)
    c.line([(590, 26), (574, 44)], (84, 56, 48), 1)
    for _ in range(170):
        x = r.randint(540, 640)
        y = r.randint(2, 54)
        if (x - 600) ** 2 / 3600 + (y - 26) ** 2 / 700 > 1:
            continue
        col = r.choice([(206, 64, 46), (230, 104, 60), (176, 46, 42), (240, 140, 70)])
        c.rect(x, y, 2, 2, col)
        c.pix(x + 1, y + 2, mix(col, (60, 20, 20), 0.4))
    # Rocas y juncos abajo.
    for x0, w, h in ((-10, 120, 34), (96, 60, 18), (560, 100, 30)):
        for x in range(x0, x0 + w):
            u = (x - (x0 + w / 2)) / (w / 2)
            top = int(AH - h * math.sqrt(max(0, 1 - u * u)) - ruido(x, 0, 5, x0) * 4)
            for y in range(top, AH):
                t = 0.1 + (x - x0) / w * 0.45 + (y - top) * 0.02 + ruido(x, y, 4, x0, 2) * 0.35
                c.pix(x, y, paleta_tramada([(132, 130, 128), (100, 98, 102), (72, 72, 82), (50, 52, 64)], t, x, y))
            c.pix(x, top, (168, 168, 164))
    _juncos(c, 120, 200, AH - 2, 26, (70, 112, 70), flor=(140, 96, 200))
    _juncos(c, 500, 560, AH - 2, 30, (70, 112, 70), flor=(140, 96, 200))


# =========================================================================================
# Valle del Templo: terrazas de arroz, pagoda en la colina, aldea y puente rojo
# =========================================================================================

BRUMA_V = (206, 222, 226)
Y_CAMINO = 302


def _karst(c: Capa, cx, top, w, base, luz, sombra, bruma, f):
    """Pico kárstico: torre redondeada, cara iluminada a la izquierda, bruma abajo."""
    for x in range(max(0, cx - w), min(AW, cx + w + 1)):
        u = (x - cx) / w
        h = int(top + (base - top) * (abs(u) ** 2.4) + ruido(x, 0, 4, cx) * 3)
        for y in range(h, base):
            t = 0.15 + (u + 1) * 0.32 + ruido(x, y, 5, cx, 2) * 0.3
            col = paleta_tramada([luz, mix(luz, sombra, 0.5), sombra], t, x, y)
            k = max(0.0, (y - (base - 40)) / 50) + f
            c.pix(x, y, mix(col, bruma, round(min(1.0, k) * 8) / 8))
        if 0 <= h < AH:
            c.pix(x, h, mix(mix(luz, (255, 255, 255), 0.3), bruma, f))
        # Matas en la cima y las cornisas.
        if ruido(x, 3, 3, cx) > 0.55:
            c.pix(x, h + 1, mix((70, 110, 80), bruma, f + 0.2))


def valle_far(c: Capa):
    r = c.r
    # Dos filas de picos: la de atrás más pálida.
    for fila, (n, base, f) in enumerate(((9, 214, 0.55), (7, 224, 0.3))):
        for i in range(n):
            cx = int((i + 0.5) / n * AW + r.randint(-20, 20))
            w = r.randint(18, 30)
            top = r.randint(96, 150) + fila * 22
            if 290 < cx < 370 and fila == 1:
                top += 30           # deja ver la pagoda
            _karst(c, cx, top, w, base, (150, 178, 170), (96, 124, 128), BRUMA_V, f)
    # Banda de bruma entre los picos y el valle.
    for y in range(196, 232):
        for x in range(AW):
            if c.get_a(x, y) and (y - 196) / 36 * 16 > BAYER[y & 3][x & 3] + 0.5:
                c.velo(x, y, BRUMA_V, 0.55)


def _pagoda(c: Capa, cx, base, pisos=5):
    muro, muro_s = (176, 64, 48), (128, 44, 38)
    techo, techo_l, techo_s = (60, 74, 84), (118, 140, 148), (36, 44, 56)
    y = base
    for i in range(pisos):
        w = 30 - i * 4
        h = 9 - i // 2
        c.rect(cx - w // 2, y - h, w, h, muro)
        c.rect(cx + w // 2 - 3, y - h, 3, h, muro_s)
        for k in range(-w // 2 + 3, w // 2 - 4, 5):
            c.rect(cx + k, y - h + 2, 2, 4, L((70, 50, 50), (255, 204, 130)))
        _tejado(c, cx - w // 2 - 2, cx + w // 2 + 2, y - h - 5, 5, techo, techo_l, techo_s, vuelo=4)
        if i == 0:
            for k in range(-w // 2 + 3, w // 2 - 4, 5):
                c.foco(cx + k + 1, y - h + 3, (255, 196, 120), r=6, fuerza=0.3)
        y -= h + 5
    # Aguja (sōrin) con anillos dorados.
    c.rect(cx, y - 16, 1, 16, (196, 160, 80))
    for k in range(0, 12, 3):
        c.rect(cx - 1, y - 14 + k, 3, 1, (224, 190, 100))
    c.rect(cx - 1, y - 18, 3, 2, (240, 210, 120))


def _casa(c: Capa, x, base, w, h, techo):
    pared, viga = (232, 226, 208), (86, 62, 48)
    c.rect(x, base - h, w, h, pared)
    c.rect(x, base - h, w, 1, viga)
    c.rect(x, base - 1, w, 1, viga)
    c.rect(x + w - 2, base - h, 2, h, mix(pared, (150, 140, 150), 0.4))
    for k in range(x + 3, x + w - 4, 6):
        c.rect(k, base - h + 3, 3, 3, L((90, 80, 76), c.r.choice(CALIDA)))
    c.rect(x + w // 2 - 1, base - 5, 3, 4, viga)
    _tejado(c, x - 1, x + w + 1, base - h - 5, 5, techo, mix(techo, (255, 255, 255), 0.35),
            mix(techo, (20, 20, 30), 0.4), vuelo=2)


def valle_mid(c: Capa):
    r = c.r
    # Colinas: izquierda, centro (la de la pagoda) y derecha.
    def colina(x):
        a = 196 + 40 * ((x - 0) / 300) ** 2 if x < 300 else 400
        b = 168 + ((x - 330) / 70) ** 2 * 40
        d = 200 + 40 * ((640 - x) / 290) ** 2 if x > 350 else 400
        return min(a, b, d) + math.sin(x * 0.05) * 2
    alt = [colina(x) for x in range(AW)]
    verdes = [(160, 196, 104), (134, 180, 94), (110, 158, 86), (86, 132, 76)]
    agua_t = [(176, 208, 196), (150, 192, 186)]
    for x in range(AW):
        h = int(alt[x])
        for y in range(max(0, h), AH):
            if y < 286:
                # Terrazas: curvas de nivel que siguen la colina.
                nivel = (y - h * 0.7 + math.sin(x * 0.03) * 3) / 9
                fila = nivel - math.floor(nivel)
                banda = int(math.floor(nivel))
                if fila < 0.11:
                    col = (176, 196, 112)                    # bordo de la terraza al sol
                elif fila < 0.22:
                    col = verdes[3]                          # sombra bajo el bordo
                elif (banda * 7 + x // 70) % 5 == 0:
                    col = paleta_tramada(agua_t, ruido(x, y, 6, banda), x, y)   # parcela inundada
                else:
                    t = 0.15 + ruido(x, y, 7, banda, 2) * 0.5
                    col = paleta_tramada(verdes[:3], t, x, y)
            else:
                # Campos llanos del fondo del valle, en parcelas.
                parcela = (x // 46 + (y - 286) // 12) % 3
                base_c = [verdes[0], verdes[1], (190, 196, 110)][parcela]
                t = ruido(x, y, 6, parcela, 2) * 0.5
                col = paleta_tramada([base_c, mix(base_c, verdes[3], 0.4)], t, x, y)
                if (y - 286) % 12 == 0 or x % 46 == 0:
                    col = mix(base_c, (90, 120, 70), 0.35)
            c.pix(x, y, col)
        c.pix(x, h, (196, 218, 140))
    # Río que baja serpenteando hasta el frente.
    for y in range(226, AH):
        t = (y - 226) / (AH - 226)
        cx = 334 + math.sin(t * 5.2) * 26 * t + t * 10
        w = 3 + t * 34
        for x in range(int(cx - w), int(cx + w) + 1):
            u = abs(x - cx) / w
            col = paleta_tramada([(170, 210, 226), (120, 176, 206), (90, 146, 186)], 0.2 + u * 0.6 + ruido(x, y * 3, 6, 4) * 0.3, x, y)
            if ruido(x, y * 6, 5, 9) > 0.75:
                col = (232, 244, 250)
            c.pix(x, y, col)
        c.pix(int(cx - w) - 1, y, (150, 130, 96))
        c.pix(int(cx + w) + 1, y, (150, 130, 96))
    # Camino de tierra a lo ancho (por aquí pasan los monjes) y puente rojo sobre el río.
    for x in range(AW):
        for y in range(Y_CAMINO - 2, Y_CAMINO + 3):
            c.pix(x, y, paleta_tramada([(214, 196, 150), (186, 166, 124)], 0.3 + (y - Y_CAMINO) * 0.15 + ruido(x, y, 4, 7) * 0.3, x, y))
    bx0, bx1 = 330, 400
    for x in range(bx0, bx1):
        u = (x - bx0) / (bx1 - bx0)
        arco = int(round(math.sin(u * math.pi) * 8))
        c.rect(x, Y_CAMINO - 3 - arco, 1, 3, (196, 60, 44))
        c.pix(x, Y_CAMINO - 3 - arco, (236, 100, 70))
        if x % 7 == 0:
            c.rect(x, Y_CAMINO - 9 - arco, 1, 6, (176, 50, 40))
        c.pix(x, Y_CAMINO - 9 - arco, (210, 70, 50))
        c.pix(x, Y_CAMINO + 1 - arco + 1, (120, 36, 34))
    # Aldea en las laderas, entre la pagoda y el río.
    techos = [(70, 80, 96), (96, 70, 60), (160, 130, 84)]
    for x, base, w in ((112, 258, 24), (148, 270, 20), (190, 250, 26), (230, 278, 22), (86, 284, 20),
                       (420, 262, 24), (460, 250, 22), (500, 272, 26), (548, 258, 20), (590, 280, 22)):
        _casa(c, x, base, w, 10 + (w % 4), r.choice(techos))
        if r.random() < 0.5:
            lx = x + w + 2
            c.rect(lx, base - 9, 3, 4, L((200, 60, 50), (255, 120, 80)))
            c.glow(lx + 1, base - 7, 8, (255, 140, 90), 0.4)
    # Árboles redondos sueltos.
    for _ in range(14):
        x = r.randint(20, 620)
        if 300 < x < 380:
            continue
        base = int(alt[x]) + r.randint(16, 60)
        rad = r.randint(4, 7)
        c.rect(x, base - rad, 2, rad, (90, 64, 50))
        _copa_pino(c, x + 1, base - rad - 3, rad + 2, rad, (40, 86, 60), (66, 120, 74), (112, 160, 92))
    # Pagoda en lo alto de la colina central.
    _pagoda(c, 330, 172)
    c.rect(318, 172, 26, 2, (168, 164, 156))


def valle_near(c: Capa):
    r = c.r
    # Bambú a los lados.
    for x0, x1 in ((-6, 70), (576, 646)):
        for k in range(7):
            x = r.randint(x0, x1)
            w = r.choice((3, 4))
            col = r.choice([(96, 150, 84), (120, 170, 90), (78, 126, 74)])
            for y in range(-2, AH):
                c.rect(x, y, w, 1, col if (y % 26) > 1 else mix(col, (40, 60, 40), 0.5))
                c.pix(x, y, mix(col, (220, 240, 180), 0.35))
            for y in range(r.randint(8, 30), AH - 40, 26):
                lado = 1 if r.random() < 0.5 else -1
                for j in range(r.randint(2, 4)):
                    lx = x + lado * (4 + j * 6)
                    ly = y + j * 3
                    c.line([(x + (w if lado > 0 else 0), ly - 2), (lx + lado * 8, ly + 3)], (70, 126, 70))
                    c.line([(x + (w if lado > 0 else 0), ly - 1), (lx + lado * 7, ly + 4)], (110, 160, 84))
    # Hierba y piedras al frente.
    for x in range(AW):
        h = AH - 8 - int(ruido(x, 0, 6, 5) * 6)
        for y in range(h, AH):
            c.pix(x, y, paleta_tramada([(110, 160, 84), (82, 130, 70), (60, 100, 60)], 0.2 + (y - h) * 0.08, x, y))
        if x % 3 == 0:
            c.line([(x, h), (x + r.randint(-2, 2), h - r.randint(3, 8))], (126, 176, 90))


# =========================================================================================
# Dunas Estrelladas: mar de dunas, oasis con palmeras, jaimas y una caravana en la cresta
# =========================================================================================

BRUMA_D = (240, 214, 186)
ARENA_L = [(250, 222, 166), (238, 200, 140), (222, 178, 120)]
ARENA_S = [(206, 150, 102), (180, 124, 86), (150, 100, 74), (120, 80, 66)]


def _alto_duna(x, cx, cima, ancho, base):
    """Perfil de duna: ladera larga y suave a barlovento, cresta afilada y cara corta."""
    if x <= cx:
        u = (cx - x) / ancho
        f = math.exp(-(u * 1.8) ** 2)
    else:
        u = (x - cx) / (ancho * 0.45)
        f = math.exp(-(u * 1.6) ** 2)
    return base - (base - cima) * f


def _duna(c: Capa, cx, cima, ancho, base, bruma=0.0, semilla=0):
    """Duna con ladera al sol (izquierda) y cara de avalancha en sombra, con ondas de viento.

    Solo pinta el cuerpo sobre su base (el suelo de abajo lo pone la capa) y la orilla entre sol y
    sombra baja curvándose desde la cresta, para que no quede un corte vertical."""
    alto = max(1, base - cima)
    for x in range(max(0, cx - ancho * 2), min(AW, cx + ancho)):
        h = int(_alto_duna(x, cx, cima, ancho, base))
        if h >= base:
            continue
        pend = _alto_duna(x + 2, cx, cima, ancho, base) - _alto_duna(x - 2, cx, cima, ancho, base)
        for y in range(h, min(AH, base + 2)):
            d = y - h
            v = min(1.0, max(0.0, (y - cima) / alto))
            orilla = cx - int(v ** 1.6 * ancho * 0.32 + ruido(x, y, 6, semilla + 7) * 3 * v)
            if x <= orilla:
                onda = math.sin(y * 0.9 + x * 0.22 + ruido(x, y, 14, semilla) * 5)
                t = 0.12 + d * 0.004 + max(0.0, -pend) * 0.02 + (0.3 if onda > 0.86 else 0)
                col = paleta_tramada(ARENA_L, t, x, y)
                if x == orilla and y > h:
                    col = paleta_tramada(ARENA_L, 0.02, x, y)
            else:
                t = 0.15 + min(0.6, max(0.0, pend) * 0.06 + (1 - v) * 0.1) + d * 0.003
                col = paleta_tramada(ARENA_S, t, x, y)
            if bruma:
                col = mix(col, BRUMA_D, round(bruma * 8) / 8)
            c.pix(x, y, col)
        if x <= cx:
            c.pix(x, h, mix((255, 240, 204), BRUMA_D, bruma))


def _camello(c: Capa, x, base, col=(170, 120, 76), dir=1, jinete=None, sentado=False):
    s = mix(col, (60, 40, 40), 0.35)
    def p(dx, dy, w=1, h=1, cc=col):
        c.rect(x + dx * dir if dir > 0 else x - dx - w + 1, base + dy, w, h, cc)
    if sentado:
        p(-6, -5, 12, 4); p(-3, -7, 5, 2); p(5, -8, 2, 4); p(6, -10, 3, 2); p(-6, -1, 12, 1, s)
        return
    p(-6, -12, 12, 4); p(-3, -14, 5, 2); p(-2, -15, 3, 1)
    p(6, -14, 2, 5); p(7, -17, 2, 3); p(8, -18, 3, 2); p(10, -17, 1, 1, s)
    for lx in (-5, -3, 3, 5):
        p(lx, -8, 1, 8, s if lx in (-3, 5) else col)
    p(-7, -11, 1, 4, s)
    if jinete:
        p(-1, -20, 3, 5, jinete); p(-1, -22, 3, 2, (230, 220, 200))


def dunas_far(c: Capa):
    # Mesetas y dunas lejanas con bruma cálida.
    # Mesetas: cima dispareja, acantilado con surcos y talud de derrubios hasta el llano.
    roca = [(226, 164, 120), (214, 150, 110), (190, 124, 96), (164, 104, 88)]
    for x0, w, top, sem in ((60, 90, 196, 1), (470, 110, 204, 2)):
        for x in range(x0 - 26, x0 + w + 26):
            if not 0 <= x < AW:
                continue
            e = max(x0 - x, x - (x0 + w), 0)
            cima = top + int(ruido(x, 0, 9, sem) * 3)
            if e == 0:
                h = cima
            elif e < 4:
                h = cima + e * 4
            else:
                h = top + 16 + int((e - 4) ** 1.25 * 1.6)
            if h >= 244:
                continue
            derecha = x > x0 + w * 0.6
            for y in range(h, 244):
                talud = y > top + 16 + max(0, e - 4) * 1.6 or e >= 4
                if talud:
                    t = 0.35 + ruido(x, y, 3, sem + 4) * 0.4 + (0.2 if derecha else 0)
                else:
                    franja = 0.18 if ((y - top + int(ruido(x, 0, 20, sem) * 3)) // 5) % 2 else 0
                    surco = 0.3 if ruido(x * 3, 0, 4, sem + 9) > 0.78 else 0
                    t = 0.1 + (x - x0) / w * 0.45 + franja + surco + (0.25 if e > 0 and x > x0 else 0)
                c.pix(x, y, mix(paleta_tramada(roca, t, x, y), BRUMA_D, 0.5))
            if e == 0:
                c.pix(x, h, mix((246, 200, 160), BRUMA_D, 0.4))
    for cx, cima, ancho in ((150, 214, 120), (360, 206, 140), (600, 216, 110)):
        _duna(c, cx, cima, ancho, 244, bruma=0.55, semilla=cx)
    # Llano lejano bajo las dunas (antes cada duna lo pintaba hasta abajo y dejaba bloques).
    for y in range(244, AH):
        for x in range(AW):
            t = 0.3 + (y - 244) * 0.004 + ruido(x, y, 10, 9) * 0.25
            c.pix(x, y, mix(paleta_tramada(ARENA_L, t, x, y), BRUMA_D, 0.55))


def dunas_mid(c: Capa):
    r = c.r
    _duna(c, 540, 186, 170, 300, semilla=3)
    _duna(c, 170, 222, 140, 300, semilla=5)
    # Suelo llano del oasis.
    for x in range(AW):
        for y in range(286, AH):
            c.pix(x, y, paleta_tramada(ARENA_L, 0.4 + (y - 286) * 0.01 + ruido(x, y, 8, 2) * 0.3, x, y))
    # Caravana sobre la cresta de la duna grande.
    for i, x in enumerate((452, 470, 488, 506)):
        base = int(_alto_duna(x, 540, 186, 170, 300)) + 1
        _camello(c, x, base, jinete=(60, 70, 120) if i % 2 == 0 else None)
    # Oasis: estanque, palmeras y matorrales.
    for y in range(290, 306):
        for x in range(214, 330):
            dd = ((x - 272) / 58) ** 2 + ((y - 298) / 8) ** 2
            if dd <= 1:
                col = paleta_tramada([(120, 196, 196), (80, 160, 176), (60, 128, 156)], 0.2 + dd * 0.6, x, y)
                if ruido(x, y * 5, 6, 11) > 0.75:
                    col = (220, 244, 240)
                c.pix(x, y, col)
            elif dd <= 1.3:
                c.pix(x, y, (108, 150, 80))
    for x, alto, inc in ((222, 54, -0.2), (246, 66, 0.12), (300, 48, 0.25), (322, 60, -0.1)):
        _palmera(c, x, 296, alto, incl=inc)
    for x in range(208, 340, 6):
        rr = r.randint(2, 4)
        c.ell(x - rr, 293 - rr, x + rr, 293 + 1, (86, 134, 70))
        c.pix(x - 1, 293 - rr, (130, 176, 90))
    # Jaimas con su entrada iluminada de noche y camellos echados.
    for x, w in ((396, 46), (452, 34)):
        base = 298
        for k in range(w):
            u = abs(k - w / 2) / (w / 2)
            h = int(14 - u * 6)
            col = (120, 70, 54) if (k // 4) % 2 else (150, 92, 64)
            c.rect(x + k, base - h, 1, h, col)
            c.pix(x + k, base - h, (190, 140, 100))
        c.rect(x + w // 2 - 4, base - 8, 8, 8, L((60, 40, 40), (255, 190, 110)))
        c.glow(x + w // 2, base - 4, 16, (255, 170, 90), 0.4)
    _camello(c, 504, 300, sentado=True)
    _camello(c, 528, 302, sentado=True, col=(190, 140, 90))
    # Piedras de la fogata (el fuego lo anima el motor).
    for k in (-4, -2, 0, 2, 4):
        c.rect(474 + k, 302, 2, 1, (110, 100, 96))


def dunas_near(c: Capa):
    r = c.r
    alt = suave(perfil(r, 336, 10, 0.55, pasos=7), 5)
    for x in range(AW):
        h = int(alt[x])
        for y in range(h, AH):
            t = 0.25 + (y - h) * 0.03 + ruido(x, y, 9, 4) * 0.35
            c.pix(x, y, paleta_tramada(ARENA_S, t, x, y))
        c.pix(x, h, (230, 186, 132))
    # Matas secas y piedras.
    for x in list(range(10, 150, 23)) + list(range(500, 630, 27)):
        base = int(alt[x]) + 2
        for k in range(7):
            ang = math.radians(-160 + k * 23)
            ln = r.randint(5, 10)
            c.line([(x, base), (x + math.cos(ang) * ln, base + math.sin(ang) * ln)], r.choice([(150, 120, 80), (120, 96, 66)]))
    for x, w in ((60, 14), (560, 18), (180, 8)):
        base = int(alt[x]) + 6
        c.ell(x, base - w // 2, x + w, base + 2, (132, 110, 100))
        c.ell(x + 1, base - w // 2, x + w // 2, base - 2, (170, 146, 130))


# --- registro -------------------------------------------------------------------------------

ESCENAS = {
    "torii": ("torii", {"far": torii_far, "mid": torii_mid, "near": torii_near}),
    "valle": ("valle", {"far": valle_far, "mid": valle_mid, "near": valle_near}),
    "dunas": ("dunas", {"far": dunas_far, "mid": dunas_mid, "near": dunas_near}),
}
