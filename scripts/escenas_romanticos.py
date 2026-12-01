"""Paisajes Románticos: canal al atardecer, paseo de cerezos y mirador bajo las estrellas."""

from __future__ import annotations

import math

from arte_lib import (AH, AW, BAYER, Capa, L, mix, paleta_tramada, perfil, rellenar_perfil, ruido,
                      sombrear_perfil, suave)

CALIDA = [(255, 214, 140), (255, 196, 120), (255, 232, 180)]
HIERRO = (44, 38, 52)


# --- ayudas comunes -------------------------------------------------------------------------

def _borrar(c: Capa, x, y):
    if 0 <= x < AW and 0 <= y < AH:
        c.px[x, y] = (0, 0, 0, 0)


def _reflejo(c: Capa, y0, pal, x0=0, x1=AW, mezcla=0.5, brillo=(244, 238, 250), semilla=7, cielo=None):
    """Agua con el reflejo de lo ya pintado arriba de `y0` (ondulado y mezclado con el agua).
    Se escribe directo en los pixeles: lo de arriba ya trae sus colores de día o de noche."""
    px = c.px
    kp = [c.k(p) for p in pal]
    kb = c.k(brillo)
    kc = c.k(cielo) if cielo else None
    alto = AH - y0
    media = kp[1][:3]
    brillo_ref = mix(kb[:3], media, 0.35)
    cielo_ref = mix(kc[:3], media, 0.4) if kc else None
    for y in range(y0, AH):
        d = y - y0
        t = d / alto
        for x in range(x0, x1):
            base = paleta_tramada(kp, t, x, y)
            col = base[:3]
            onda = math.sin(y * 1.3 + math.sin(x * 0.07) * 2) * (0.6 + d * 0.05)
            sx = min(AW - 1, max(0, int(x + onda)))
            sy = 2 * y0 - y - 1
            # Paleta corta: cada color de arriba da un solo tono reflejado, y el reflejo se
            # desvanece con tramado (no con mezclas continuas).
            if sy >= 0 and t * 8 <= BAYER[y & 3][x & 3] + 0.5:
                s = px[sx, sy]
                if s[3] > 150:
                    col = mix(s[:3], media, mezcla)
                elif kc is not None:
                    col = cielo_ref
            n = ruido(x, y * 5, 9, semilla, 2)
            if n > 0.74:
                col = brillo_ref
            elif n < 0.24:
                col = kp[-1][:3]
            px[x, y] = tuple(col) + (255,)


def _textura(c: Capa, x0, y0, x1, y1, pal, escala=6, semilla=1, dentro=None, sombra=None):
    """Rellena con una paleta tramada y ruido (estuco, piedra, pasto)."""
    for y in range(max(0, y0), min(AH, y1)):
        for x in range(max(0, x0), min(AW, x1)):
            if dentro and not dentro(x, y):
                continue
            t = ruido(x, y, escala, semilla, 2) * 0.55
            if sombra:
                t += sombra(x, y)
            c.pix(x, y, paleta_tramada(pal, t, x, y))


def _pareja_sentada(c: Capa, x, base, ropa1=(70, 80, 130), ropa2=(200, 90, 110),
                    pelo1=(50, 36, 34), pelo2=(120, 60, 44), de_espaldas=True):
    """Dos figuras sentadas muy juntas, con las cabezas inclinadas una hacia la otra."""
    # Él (izquierda) y ella (derecha).
    c.rect(x, base - 8, 6, 8, ropa1)
    c.rect(x + 5, base - 7, 1, 7, mix(ropa1, (20, 20, 40), 0.3))
    c.rect(x + 1, base - 13, 4, 5, (226, 182, 150))
    c.rect(x + 1, base - 13, 4, 2 if de_espaldas else 1, pelo1)
    if de_espaldas:
        c.rect(x + 1, base - 13, 4, 4, pelo1)
    c.rect(x + 7, base - 7, 6, 7, ropa2)
    c.rect(x + 7, base - 7, 1, 7, mix(ropa2, (255, 255, 255), 0.2))
    c.rect(x + 7, base - 12, 4, 5, (232, 190, 160))
    c.rect(x + 7, base - 12, 4, 4 if de_espaldas else 2, pelo2)
    c.rect(x + 10, base - 10, 2, 6, pelo2)  # cabello largo
    c.rect(x + 5, base - 6, 3, 2, ropa1)  # brazo sobre el hombro


def _farol(c: Capa, x, y, alto, poste=HIERRO, luz=(255, 214, 140), radio=26):
    c.rect(x, y - alto, 2, alto, poste)
    c.rect(x - 2, y - alto - 1, 6, 1, poste)
    c.rect(x - 2, y - alto - 8, 6, 7, L((214, 220, 214), luz))
    c.rect(x - 2, y - alto - 8, 6, 1, poste)
    c.rect(x, y - alto - 8, 2, 7, L((150, 150, 150), mix(luz, (255, 255, 255), 0.5)))
    c.poly([(x - 3, y - alto - 8), (x + 1, y - alto - 12), (x + 5, y - alto - 8)], poste)
    c.glow(x + 1, y - alto - 4, radio, luz, 0.5)


# =========================================================================================
# Canal al atardecer: puente de piedra, góndola con una pareja y faroles sobre el agua
# =========================================================================================

BRUMA_CANAL = (226, 196, 214)
AGUA_CANAL = [(118, 168, 172), (84, 138, 152), (60, 108, 132), (42, 80, 110)]
Y_CANAL = 252


def canal_far(c: Capa):
    r = c.r
    # Tejados lejanos de la ciudad, entre la bruma rosada.
    paredes = [(236, 196, 160), (226, 170, 150), (240, 214, 180), (214, 150, 136), (230, 186, 186)]
    techo = (176, 96, 76)
    x = 120
    while x < 520:
        w = r.randint(14, 30)
        top = r.randint(184, 210)
        col = mix(r.choice(paredes), BRUMA_CANAL, 0.45)
        c.rect(x, top, w, 246 - top, col)
        c.rect(x + w - 3, top, 3, 246 - top, mix(col, (150, 110, 140), 0.25))
        c.rect(x - 1, top - 3, w + 2, 3, mix(techo, BRUMA_CANAL, 0.4))
        for wy in range(top + 6, 236, 7):
            for wx in range(x + 3, x + w - 4, 5):
                if r.random() < 0.7:
                    prendida = r.random() < 0.5
                    c.rect(wx, wy, 2, 3, L(mix(col, (110, 90, 120), 0.45), r.choice(CALIDA) if prendida else (40, 40, 70)))
        if r.random() < 0.35:  # chimenea de embudo
            cx = x + r.randint(3, max(4, w - 6))
            c.rect(cx, top - 9, 3, 6, mix(techo, BRUMA_CANAL, 0.35))
            c.rect(cx - 1, top - 11, 5, 2, mix(techo, BRUMA_CANAL, 0.35))
        x += w + r.randint(-3, 1)

    # Cúpula grande con su tambor y linterna.
    cx, base = 250, 196
    piedra = mix((232, 222, 210), BRUMA_CANAL, 0.35)
    sombra = mix((170, 160, 176), BRUMA_CANAL, 0.3)
    c.rect(cx - 26, base - 18, 52, 22, piedra)
    for k in range(-22, 23, 6):
        c.rect(cx + k, base - 15, 2, 8, L(sombra, (255, 206, 140)))
    for y in range(base - 52, base - 17):
        for xx in range(cx - 30, cx + 31):
            dd = ((xx - cx) / 30) ** 2 + ((y - (base - 18)) / 34) ** 2
            if dd <= 1:
                t = 0.2 + (xx - cx) / 60 + (1 - dd) * -0.15
                c.pix(xx, y, paleta_tramada([mix((210, 220, 226), BRUMA_CANAL, 0.3), mix((170, 184, 200), BRUMA_CANAL, 0.3),
                                             mix((130, 140, 170), BRUMA_CANAL, 0.3)], t, xx, y))
    for k in (-18, -6, 6, 18):  # costillas
        for y in range(base - 50, base - 18):
            dy = (y - (base - 18)) / 34
            xx = cx + k * math.sqrt(max(0.0, 1 - dy * dy))
            c.pix(xx, y, sombra)
    c.rect(cx - 4, base - 62, 8, 10, piedra)
    c.rect(cx - 1, base - 70, 2, 8, sombra)
    c.rect(cx - 3, base - 66, 6, 1, sombra)
    c.foco(cx, base - 58, (255, 220, 160), r=6, fuerza=0.5)

    # Campanario esbelto.
    tx, top = 418, 96
    ladrillo = mix((196, 110, 90), BRUMA_CANAL, 0.35)
    c.rect(tx, top, 16, 248 - top, ladrillo)
    c.rect(tx + 12, top, 4, 248 - top, mix(ladrillo, (120, 80, 110), 0.3))
    for y in range(top + 8, 240, 5):
        c.rect(tx + 2, y, 10, 1, mix(ladrillo, (150, 90, 100), 0.25))
    c.rect(tx - 2, top - 16, 20, 16, piedra)
    for k in range(3):
        c.rect(tx + 1 + k * 5, top - 13, 3, 9, L(sombra, (255, 200, 130)))
    c.glow(tx + 8, top - 9, 16, (255, 200, 130), 0.4)
    c.rect(tx - 3, top - 18, 22, 2, sombra)
    c.poly([(tx - 1, top - 18), (tx + 8, top - 44), (tx + 17, top - 18)], mix((110, 150, 130), BRUMA_CANAL, 0.35))
    c.rect(tx + 7, top - 50, 2, 6, sombra)
    c.foco(tx + 8, top - 51, (255, 90, 90), r=4, fuerza=0.55)

    # Laguna lejana bajo el puente.
    for y in range(244, 262):
        for x in range(100, 540):
            col = paleta_tramada([mix((190, 200, 220), BRUMA_CANAL, 0.3), (150, 176, 196), (120, 156, 176)], (y - 244) / 18, x, y)
            if ruido(x, y * 5, 8, 3, 2) > 0.7:
                col = (236, 230, 244)
            c.pix(x, y, col)
    for y in range(246, 262, 2):
        w = 3 + (y - 246) // 3
        c.rect(330 - w // 2 + int(math.sin(y) * 2), y, w, 1, L(None, (255, 230, 190, 170)))


def _fachada(c: Capa, x, w, top, col, persianas, lado_sombra, semilla, ventanas=True):
    r = c.r
    sombra = mix(col, (90, 60, 100), 0.3)
    luz = mix(col, (255, 246, 230), 0.25)

    def sombra_fn(xx, yy):
        s = 0.0
        if lado_sombra > 0 and xx > x + w - 10:
            s = 0.35
        if lado_sombra < 0 and xx < x + 10:
            s = 0.35
        return s + (0.25 if yy > Y_CANAL - 14 else 0)

    _textura(c, x, top, x + w, Y_CANAL, [luz, col, sombra, mix(sombra, (60, 90, 80), 0.3)], escala=7, semilla=semilla,
             sombra=sombra_fn)
    # Línea de humedad verdosa sobre el agua.
    c.rect(x, Y_CANAL - 6, w, 2, mix(sombra, (70, 110, 90), 0.4))
    # Cornisa y tejado.
    c.rect(x - 2, top - 2, w + 4, 3, (236, 226, 214))
    c.rect(x - 2, top - 7, w + 4, 5, (170, 90, 72))
    for k in range(x - 2, x + w + 2, 3):
        c.rect(k, top - 7, 1, 5, (140, 72, 60))
    if r.random() < 0.8:
        cx = x + r.randint(6, w - 10)
        c.rect(cx, top - 18, 4, 11, (190, 110, 90))
        c.poly([(cx - 3, top - 22), (cx + 7, top - 22), (cx + 4, top - 18), (cx, top - 18)], (170, 96, 80))
    if not ventanas:
        return
    # Ventanas en arco con persianas, balcones con flores.
    for wy in range(top + 12, Y_CANAL - 40, 30):
        for wx in range(x + 8, x + w - 16, 22):
            prendida = r.random() < 0.6
            tono = r.choice(CALIDA)
            vid = L((70, 84, 110), tono if prendida else (34, 36, 66))
            c.rect(wx - 1, wy - 1, 12, 20, (238, 228, 214))
            c.rect(wx, wy + 4, 10, 15, vid)
            c.ell(wx, wy, wx + 9, wy + 8, vid)
            c.rect(wx + 4, wy + 2, 2, 17, (238, 228, 214))
            if r.random() < 0.6:
                c.rect(wx - 5, wy + 3, 4, 16, persianas)
                c.rect(wx + 11, wy + 3, 4, 16, persianas)
                for k in range(wy + 4, wy + 19, 2):
                    c.rect(wx - 5, k, 4, 1, mix(persianas, (20, 30, 30), 0.25))
                    c.rect(wx + 11, k, 4, 1, mix(persianas, (20, 30, 30), 0.25))
            if prendida:
                c.glow(wx + 5, wy + 10, 14, tono, 0.28)
            if r.random() < 0.5:  # jardinera
                c.rect(wx - 2, wy + 19, 14, 3, (160, 84, 64))
                for _ in range(10):
                    fx = wx - 2 + r.randint(0, 13)
                    fy = wy + 16 + r.randint(0, 3)
                    c.pix(fx, fy, r.choice([(230, 60, 80), (250, 120, 150), (70, 130, 70), (90, 150, 80)]))
    # Farol de pared.
    if r.random() < 0.7:
        fx = x + (w - 12 if lado_sombra < 0 else 8)
        c.rect(fx, Y_CANAL - 46, 6, 2, HIERRO)
        c.rect(fx + (4 if lado_sombra < 0 else 0), Y_CANAL - 52, 4, 6, L((210, 210, 200), (255, 214, 140)))
        c.glow(fx + 2, Y_CANAL - 49, 15, (255, 214, 140), 0.42)


def canal_mid(c: Capa):
    r = c.r
    # Edificios que flanquean el canal.
    _fachada(c, 0, 92, 58, (222, 140, 132), (70, 120, 100), 0, 11)
    _fachada(c, 92, 88, 84, (232, 186, 110), (60, 100, 120), 1, 12)
    _fachada(c, 470, 82, 74, (238, 170, 140), (80, 120, 90), -1, 13)
    _fachada(c, 552, 88, 46, (190, 84, 80), (60, 110, 100), 0, 14)

    # Puente de piedra con su arco.
    piedra = [(240, 226, 206), (220, 202, 182), (190, 172, 160), (150, 136, 134)]

    def tablero(x):
        return 202 + 14 * ((x - 320) / 150) ** 2

    def dentro(x, y):
        return y >= tablero(x)

    _textura(c, 168, 188, 472, Y_CANAL, piedra, escala=5, semilla=21, dentro=dentro,
             sombra=lambda x, y: (y - tablero(x)) / 120)
    cx, cy, rx, ry = 320, Y_CANAL, 96, 40
    for y in range(cy - ry - 8, cy):
        for x in range(cx - rx - 10, cx + rx + 11):
            dd = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if dd < 1:
                _borrar(c, x, y)
            elif dd < 1.24 and y >= tablero(x):
                ang = math.atan2(y - cy, x - cx)
                dov = int((ang + math.pi) * 16) % 2
                c.pix(x, y, (246, 236, 220) if dov else (206, 188, 170))
    # Sombra bajo el intradós.
    for y in range(cy - ry, cy):
        for x in range(cx - rx, cx + rx):
            dd = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if 0.86 < dd < 1:
                c.pix(x, y, (120, 108, 120))
    # Pretil con balaustres.
    for x in range(168, 472):
        t = int(tablero(x))
        c.pix(x, t - 1, (246, 238, 226))
        c.pix(x, t - 9, (246, 238, 226))
        c.pix(x, t - 10, (220, 206, 190))
        if x % 5 in (0, 1):
            c.rect(x, t - 8, 1, 7, (226, 212, 196) if x % 5 == 0 else (190, 172, 160))
    for fx in (178, 458):
        _farol(c, fx, int(tablero(fx)) - 10, 22, radio=30)
    # Pareja asomada al pretil, a la izquierda del centro.
    px_ = 268
    t = int(tablero(px_))
    c.rect(px_, t - 20, 5, 12, (60, 70, 120))
    c.rect(px_ + 1, t - 25, 4, 5, (226, 182, 150))
    c.rect(px_ + 1, t - 25, 4, 2, (50, 36, 34))
    c.rect(px_ + 6, t - 19, 5, 11, (210, 80, 100))
    c.rect(px_ + 6, t - 24, 4, 5, (232, 190, 160))
    c.rect(px_ + 6, t - 24, 4, 2, (130, 66, 44))
    c.rect(px_ + 9, t - 23, 2, 7, (130, 66, 44))

    # Agua del canal con el reflejo de todo lo de arriba.
    _reflejo(c, Y_CANAL, AGUA_CANAL, mezcla=0.45, cielo=(200, 186, 214), semilla=5)

    # Postes de amarre a rayas con su reflejo.
    for bx in (150, 162, 486, 498, 600):
        for y in range(206, Y_CANAL + 4):
            franja = ((y - 206) // 6) % 2
            c.rect(bx, y, 4, 1, (60, 90, 150) if franja else (240, 240, 236))
            c.pix(bx + 3, y, (40, 60, 110) if franja else (200, 200, 206))
        c.rect(bx - 1, 203, 6, 3, (60, 90, 150))
        for y in range(Y_CANAL + 4, Y_CANAL + 38):
            if (y // 2) % 3:
                dx = int(math.sin(y * 0.9) * 1.5)
                c.rect(bx + dx, y, 4, 1, (70, 96, 140, 200) if ((y - Y_CANAL) // 6) % 2 else (190, 200, 210, 170))

    # Góndola con la pareja y el gondolero.
    gx, gy = 340, 290
    largo = 96
    for i in range(largo):
        u = i / (largo - 1)
        alto = 4 + int(10 * max(0.0, u - 0.88) / 0.12) + int(6 * max(0.0, 0.08 - u) / 0.08)
        top = gy - 2 - int(2 * math.sin(u * math.pi)) - alto + 4
        c.rect(gx + i, top, 1, gy + 3 - top, (24, 22, 30))
        if 0.05 < u < 0.92:
            c.pix(gx + i, gy - 1, (90, 80, 70))
    # Hierro de proa.
    c.rect(gx + largo - 2, gy - 18, 3, 6, (220, 220, 224))
    for k in range(4):
        c.rect(gx + largo - 6, gy - 16 + k * 2, 4, 1, (220, 220, 224))
    # Asiento y pareja.
    c.rect(gx + 30, gy - 6, 24, 4, (170, 40, 60))
    c.rect(gx + 30, gy - 6, 24, 1, (220, 90, 100))
    _pareja_sentada(c, gx + 34, gy - 5, de_espaldas=False)
    # Gondolero en la popa.
    ox = gx + 10
    c.rect(ox, gy - 26, 6, 10, (240, 240, 236))
    for k in range(gy - 25, gy - 16, 2):
        c.rect(ox, k, 6, 1, (40, 50, 90))
    c.rect(ox, gy - 16, 6, 10, (30, 30, 40))
    c.rect(ox + 1, gy - 31, 4, 5, (226, 182, 150))
    c.rect(ox - 2, gy - 33, 10, 2, (230, 210, 140))
    c.rect(ox, gy - 35, 6, 2, (230, 210, 140))
    c.rect(ox, gy - 33, 6, 1, (180, 40, 50))
    c.line([(ox + 8, gy - 26), (ox + 28, gy + 14)], (140, 100, 70))
    # Farolito de la góndola.
    c.rect(gx + 70, gy - 14, 1, 8, HIERRO)
    c.rect(gx + 68, gy - 18, 5, 5, L((220, 210, 190), (255, 210, 130)))
    c.glow(gx + 70, gy - 15, 24, (255, 200, 120), 0.55)
    # Reflejo de la góndola.
    for y in range(gy + 4, gy + 14):
        if y % 2 == 0:
            dx = int(math.sin(y * 1.1) * 2)
            c.rect(gx + 6 + dx, y, largo - 12 - (y - gy) * 2, 1, (30, 34, 50, 190))
    # Estela.
    for k in range(6):
        c.rect(gx - 10 - k * 9, gy + 2 + k % 2, 6, 1, (220, 230, 240, 200))


def canal_near(c: Capa):
    r = c.r
    # Barandal de hierro forjado del balcón.
    y0, y1 = 318, 352
    c.rect(0, y0, AW, 3, HIERRO)
    c.rect(0, y0, AW, 1, (96, 86, 100))
    c.rect(0, y1, AW, 2, HIERRO)
    for x in range(6, AW, 16):
        c.rect(x, y0 + 3, 2, y1 - y0 - 3, HIERRO)
        # Volutas.
        for a in range(0, 360, 20):
            ang = math.radians(a)
            c.pix(x + 8 + math.cos(ang) * 4, y0 + 12 + math.sin(ang) * 4, HIERRO)
            c.pix(x + 8 + math.cos(ang) * 4, y0 + 24 + math.sin(ang) * 4, HIERRO)
        c.pix(x + 8, y0 + 12, HIERRO)
        c.pix(x + 8, y0 + 24, HIERRO)
    _textura(c, 0, y1 + 2, AW, AH, [(186, 160, 150), (160, 134, 130), (120, 100, 106)], escala=4, semilla=8)

    # Macetas con geranios sobre el barandal.
    for mx in (40, 600):
        c.rect(mx - 16, y0 - 14, 32, 14, (190, 100, 72))
        c.rect(mx - 17, y0 - 14, 34, 3, (216, 126, 92))
        c.rect(mx + 10, y0 - 11, 5, 11, (160, 80, 60))
        for _ in range(60):
            a = r.uniform(0, math.pi)
            d = r.uniform(0, 22)
            c.rect(mx + math.cos(a) * d * 1.2, y0 - 14 - math.sin(a) * d * 0.9, 3, 2, r.choice([(60, 110, 60), (84, 136, 70)]))
        for _ in range(14):
            fx = mx + r.randint(-20, 20)
            fy = y0 - 16 - r.randint(0, 16)
            col = r.choice([(230, 50, 70), (250, 90, 120), (240, 140, 170)])
            c.ell(fx - 3, fy - 2, fx + 3, fy + 3, col)
            c.pix(fx, fy, mix(col, (255, 255, 255), 0.5))

    # Vela en un candelero sobre el barandal.
    vx = 548
    c.rect(vx - 5, y0 - 2, 12, 2, (200, 170, 100))
    c.rect(vx - 1, y0 - 12, 4, 10, (244, 236, 214))
    c.rect(vx, y0 - 16, 2, 4, L((250, 200, 110), (255, 230, 150)))
    c.pix(vx, y0 - 17, L(None, (255, 250, 210)))
    c.glow(vx + 1, y0 - 14, 30, (255, 190, 110), 0.6)
    # Dos copas.
    for gx_ in (520, 530):
        c.rect(gx_, y0 - 12, 5, 5, L((230, 236, 240), (200, 160, 140)))
        c.rect(gx_ + 1, y0 - 10, 3, 3, (160, 30, 60))
        c.rect(gx_ + 2, y0 - 7, 1, 5, (230, 236, 240))
        c.rect(gx_, y0 - 2, 5, 1, (230, 236, 240))

    # Glicinas que cuelgan de las esquinas de arriba.
    lilas = [(236, 214, 246), (206, 170, 232), (170, 130, 210), (126, 96, 170)]
    for lado in (0, 1):
        for i in range(9):
            bx = (r.randint(0, 130) if lado == 0 else AW - r.randint(0, 120))
            largo = r.randint(30, 80)
            tallo = [(bx, 0)]
            for k in range(1, largo, 4):
                tallo.append((bx + math.sin(k * 0.12 + i) * 4, k))
            c.line(tallo, (110, 86, 70))
            # Hojas.
            for k in range(0, largo, 7):
                hx = bx + math.sin(k * 0.12 + i) * 4
                c.ell(hx - 5, k, hx, k + 3, r.choice([(90, 140, 80), (110, 160, 90)]))
                c.ell(hx + 1, k + 3, hx + 6, k + 6, r.choice([(90, 140, 80), (70, 120, 70)]))
            # Racimo al final.
            ex, ey = tallo[-1]
            alto = r.randint(16, 28)
            for y in range(int(ey) - 4, int(ey) + alto):
                u = (y - ey + 4) / (alto + 4)
                ancho = 6 * (1 - u) + 1
                for x in range(int(ex - ancho), int(ex + ancho) + 1):
                    if r.random() < 0.8:
                        t = u * 0.7 + (x - ex) / 30 + r.random() * 0.25
                        c.pix(x, y, paleta_tramada(lilas, t, x, y))


# =========================================================================================
# Paseo de cerezos: muelle sobre el lago, banca con una pareja y farolillos
# =========================================================================================

BRUMA_LAGO = (220, 210, 236)
ROSAS = [(255, 236, 242), (252, 206, 222), (240, 170, 200), (214, 130, 170), (160, 90, 136)]
AGUA_LAGO = [(178, 196, 226), (140, 170, 210), (104, 140, 190), (76, 110, 164)]
Y_LAGO = 238


def _copa_cerezo(c: Capa, cx, cy, rx, ry, semilla, bruma=None, fuerza=0.0):
    pal = [mix(p, bruma, fuerza) for p in ROSAS] if bruma else ROSAS
    for y in range(int(cy - ry * 1.3), int(cy + ry * 1.3)):
        for x in range(int(cx - rx * 1.3), int(cx + rx * 1.3)):
            n = ruido(x, y, 10, semilla, 3)
            dd = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if dd > 1 + (n - 0.5) * 1.1:
                continue
            t = 0.12 + (y - cy) / ry * 0.32 + (x - cx) / rx * 0.12 + (n - 0.5) * 0.6
            if ruido(x, y, 3, semilla + 9, 1) > 0.78:
                t += 0.25
            c.pix(x, y, paleta_tramada(pal, t, x, y))


def _tronco(c: Capa, pts, grosor, col, luz):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        c.line([(x0, y0), (x1, y1)], col, grosor)
        c.line([(x0 - grosor // 3, y0), (x1 - grosor // 3, y1)], luz, max(1, grosor // 3))


def cerezos_far(c: Capa):
    r = c.r
    # Montaña nevada muy lejana.
    for x in range(300, AW):
        u = abs(x - 486) / 170
        if u >= 1:
            continue
        top = 112 + 120 * u ** 1.4 + (ruido(x, 0, 6, 2) - 0.5) * 3
        for y in range(int(top), Y_LAGO):
            nieve = y < 136 + abs(x - 486) * 0.25 + ruido(x, y, 4, 3) * 8
            t = 0.3 + (x - 486) / 260 + (y - top) / 300
            col = paleta_tramada([(250, 248, 252), (222, 222, 240), (190, 192, 220)] if nieve
                                 else [(170, 166, 204), (146, 142, 186), (124, 120, 170)], t, x, y)
            c.pix(x, y, mix(col, BRUMA_LAGO, 0.35))
    # Colinas con cerezos en flor.
    for base, amp, luz, sombra, s in ((206, 16, (150, 170, 190), (130, 150, 178), 1),
                                      (222, 12, (120, 150, 150), (100, 130, 140), 2)):
        perf = suave(perfil(r, base, amp, 0.55), 3)
        sombrear_perfil(c, perf, mix(luz, BRUMA_LAGO, 0.3), mix(sombra, BRUMA_LAGO, 0.3),
                        borde=mix(luz, (255, 255, 255), 0.3), hasta=Y_LAGO)
        for _ in range(26):
            x = r.randint(0, AW - 1)
            y = int(perf[x]) + r.randint(1, 8)
            rad = r.randint(3, 6)
            for yy in range(y - rad, y + rad // 2):
                for xx in range(x - rad, x + rad):
                    if ((xx - x) / rad) ** 2 + ((yy - y) / (rad * 0.7)) ** 2 < 1 and 0 <= xx < AW and yy < Y_LAGO:
                        c.pix(xx, yy, mix(r.choice(ROSAS[1:4]), BRUMA_LAGO, 0.3 if s == 2 else 0.45))
    # Pagoda de tres pisos al pie de la montaña, a la derecha.
    px_, base = 604, 220
    bermellon = mix((206, 84, 70), BRUMA_LAGO, 0.35)
    teja = mix((70, 76, 100), BRUMA_LAGO, 0.35)
    for k in range(3):
        ancho = 20 - k * 4
        y = base - k * 13
        c.rect(px_ - ancho // 2 + 2, y - 9, ancho - 4, 9, bermellon)
        c.rect(px_ - 2, y - 7, 4, 5, L(mix((60, 50, 60), BRUMA_LAGO, 0.3), (255, 210, 140)))
        c.poly([(px_ - ancho // 2 - 5, y - 9), (px_ - ancho // 2, y - 13), (px_ + ancho // 2, y - 13),
                (px_ + ancho // 2 + 5, y - 9)], teja)
    c.rect(px_ - 1, base - 50, 2, 12, teja)
    c.foco(px_, base - 20, (255, 200, 130), r=10, fuerza=0.4)
    # Lago con el reflejo de la montaña y las colinas.
    _reflejo(c, Y_LAGO, AGUA_LAGO, mezcla=0.5, cielo=(214, 206, 236), semilla=17)
    # Reflejo de la luna.
    for y in range(Y_LAGO + 4, AH, 3):
        w = 3 + (y - Y_LAGO) // 8
        c.rect(520 - w // 2 + int(math.sin(y * 0.7) * 3), y, w, 1, L(None, (230, 236, 255, 150)))


def cerezos_mid(c: Capa):
    r = c.r
    # Orilla de la izquierda con pasto y sendero.
    orilla = [Y_LAGO + 22 + max(0.0, (x - 150) * 1.1) ** 1.08 + (ruido(x, 0, 12, 4) - 0.5) * 4 for x in range(AW)]
    for x in range(0, AW):
        h = int(orilla[x])
        if h >= AH:
            break
        for y in range(h, AH):
            t = 0.12 + (y - h) / 90 + ruido(x, y, 7, 5, 2) * 0.3
            c.pix(x, y, paleta_tramada([(150, 196, 120), (116, 168, 104), (90, 140, 94), (68, 110, 84)], t, x, y))
        c.pix(x, h, (176, 214, 140))
    for k, (sx, sy) in enumerate(((20, 330), (52, 318), (84, 308), (112, 296), (138, 286))):  # piedras de paso
        c.ell(sx - 9, sy - 3, sx + 9, sy + 3, (206, 200, 196))
        c.ell(sx - 9, sy - 2, sx + 9, sy + 3, (170, 164, 166))
        c.ell(sx - 8, sy - 3, sx + 7, sy + 1, (214, 208, 204))

    # Muelle de madera que entra al lago.
    dy = 270
    for x in range(120, 412):
        c.rect(x, dy, 1, 6, (176, 128, 90) if (x // 9) % 2 else (160, 114, 80))
        c.pix(x, dy, (206, 160, 116))
        c.pix(x, dy + 5, (110, 76, 60))
    for x in range(130, 412, 28):
        c.rect(x, dy + 6, 4, 22, (110, 80, 62))
        c.rect(x + 3, dy + 6, 1, 22, (84, 60, 50))
        for y in range(dy + 30, dy + 52, 2):  # reflejo del pilote
            c.rect(x + int(math.sin(y) * 1.5), y, 4, 1, (70, 70, 100, 170))
    for x in range(120, 412, 2):  # reflejo del tablero
        c.rect(x + int(math.sin(x * 0.3) * 1), dy + 29, 2, 1, (90, 76, 100, 170))
    for x in range(140, 412, 56):  # barandal de cuerda
        c.rect(x, dy - 14, 3, 14, (130, 94, 70))
        c.rect(x, dy - 15, 3, 1, (170, 130, 96))
    for x in range(140, 396):
        u = ((x - 140) % 56) / 56
        c.pix(x, dy - 12 + 3 * 4 * u * (1 - u), (214, 196, 160))

    # Banca al final del muelle con la pareja de espaldas mirando el lago.
    bx = 326
    c.rect(bx, dy - 8, 34, 3, (150, 100, 70))
    c.rect(bx + 2, dy - 5, 2, 5, (90, 66, 50))
    c.rect(bx + 30, dy - 5, 2, 5, (90, 66, 50))
    _pareja_sentada(c, bx + 10, dy - 6, ropa1=(70, 90, 140), ropa2=(240, 150, 170))

    # Linterna de piedra en la orilla.
    lx, ly = 112, int(orilla[112]) + 2
    piedra = (196, 190, 184)
    c.rect(lx - 8, ly - 4, 16, 4, piedra)
    c.rect(lx - 2, ly - 20, 4, 16, piedra)
    c.rect(lx - 7, ly - 24, 14, 4, piedra)
    c.rect(lx - 5, ly - 32, 10, 8, piedra)
    c.rect(lx - 3, ly - 30, 6, 5, L((90, 80, 80), (255, 200, 120)))
    c.poly([(lx - 11, ly - 32), (lx, ly - 40), (lx + 11, ly - 32)], (130, 126, 130))
    c.rect(lx - 1, ly - 43, 2, 3, (130, 126, 130))
    c.glow(lx, ly - 28, 22, (255, 196, 120), 0.5)

    # Cerezo grande que se inclina sobre el muelle.
    _tronco(c, [(80, int(orilla[80]) + 4), (84, 250), (100, 210), (130, 184), (176, 160)], 9,
            (96, 64, 60), (130, 92, 80))
    _tronco(c, [(100, 210), (70, 178), (52, 150)], 5, (96, 64, 60), (130, 92, 80))
    _tronco(c, [(130, 184), (180, 196), (236, 188)], 4, (96, 64, 60), (130, 92, 80))
    _copa_cerezo(c, 120, 140, 96, 50, 31)
    _copa_cerezo(c, 220, 168, 50, 26, 32)
    _copa_cerezo(c, 40, 120, 46, 36, 33)
    # Pétalos caídos en el pasto y flotando en el agua.
    for _ in range(140):
        x = r.randint(0, 420)
        y = r.randint(Y_LAGO + 26, AH - 1)
        c.pix(x, y, r.choice(ROSAS[:3]))

    # Guirnalda de farolillos de papel del cerezo al último poste.
    x0, y0, x1, y1 = 236, 190, 392, dy - 15
    n = 60
    for i in range(n + 1):
        t = i / n
        c.pix(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 14 * 4 * t * (1 - t), (70, 56, 60))
    for i in range(1, 8):
        t = i / 8
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t + 14 * 4 * t * (1 - t)
        col = (230, 70, 70) if i % 2 else (250, 240, 226)
        c.ell(x - 3, y + 1, x + 3, y + 8, L(col, mix(col, (255, 200, 120), 0.5)))
        c.rect(x - 2, y + 1, 5, 1, (60, 40, 40))
        c.rect(x - 2, y + 8, 5, 1, (60, 40, 40))
        c.glow(x, y + 5, 14, (255, 170, 110), 0.5)

    # Cisnes que juntan los cuellos sobre el agua.
    for sx, lado in ((486, 1), (506, -1)):
        c.ell(sx - 7, 286, sx + 7, 293, (246, 246, 250))
        c.rect(sx - 6 * lado - 1, 284, 5, 3, (246, 246, 250))
        for k in range(10):
            c.rect(sx + lado * (3 + int(math.sin(k / 9 * 2.2) * 4)), 286 - k, 2, 1, (246, 246, 250))
        c.rect(sx + lado * 5 - (1 if lado < 0 else 0), 276, 3, 2, (246, 246, 250))
        c.pix(sx + lado * 7 + (0 if lado > 0 else 1), 277, (240, 150, 60))
        for y in range(295, 302, 2):
            c.rect(sx - 6 + int(math.sin(y) * 1.5), y, 12, 1, (220, 226, 240, 160))

    # Barquita amarrada.
    c.poly([(420, 288), (462, 288), (456, 296), (426, 296)], (150, 96, 70))
    c.rect(420, 288, 42, 1, (190, 130, 90))
    c.line([(420, 290), (410, dy + 6)], (214, 196, 160))


def cerezos_near(c: Capa):
    r = c.r
    # Ramas de cerezo que enmarcan las esquinas de arriba.
    _tronco(c, [(0, 22), (40, 30), (90, 24), (130, 40)], 5, (80, 54, 54), (110, 76, 70))
    _tronco(c, [(40, 30), (70, 54)], 3, (80, 54, 54), (110, 76, 70))
    _tronco(c, [(AW, 12), (590, 26), (540, 22), (500, 36)], 5, (80, 54, 54), (110, 76, 70))
    _tronco(c, [(590, 26), (566, 52)], 3, (80, 54, 54), (110, 76, 70))
    for cx, cy, rx, ry, s in ((30, 18, 40, 18, 41), (96, 38, 34, 16, 42), (70, 58, 18, 12, 43),
                              (612, 10, 36, 16, 44), (540, 30, 34, 14, 45), (566, 56, 16, 10, 46)):
        _copa_cerezo(c, cx, cy, rx, ry, s)
    # Pasto e iris en la esquina de abajo a la izquierda; juncos a la derecha.
    perf = suave(perfil(r, 336, 8, 0.6), 2)
    for x in range(AW):
        if 150 < x < 500:
            continue
        h = int(perf[x]) + int(max(0, x - 96) * 0.7) + int(max(0, 556 - x) * 0.7)
        if h >= AH:
            continue
        for y in range(h, AH):
            t = 0.15 + (y - h) / 30 + ruido(x, y, 5, 47, 2) * 0.3
            c.pix(x, y, paleta_tramada([(110, 160, 96), (84, 130, 86), (62, 100, 74)], t, x, y))
        if r.random() < 0.7:
            c.line([(x, h), (x + r.randint(-2, 2), h - r.randint(3, 10))], (124, 176, 104))
    for ix in (24, 46, 70, 104, 128):
        base = int(perf[ix])
        alto = r.randint(24, 38)
        for k in range(3):
            c.line([(ix + k * 2 - 2, base), (ix + k * 3 - 4, base - alto + k * 4)], (70, 130, 80))
        fy = base - alto - 4
        c.poly([(ix - 4, fy + 6), (ix, fy), (ix + 4, fy + 6)], (130, 100, 210))
        c.poly([(ix - 6, fy + 5), (ix, fy + 10), (ix + 6, fy + 5)], (100, 80, 190))
        c.pix(ix, fy + 6, (250, 220, 80))
    for jx in range(540, AW, 6):
        base = int(perf[jx])
        alto = r.randint(30, 60)
        c.line([(jx, base), (jx + r.randint(-3, 3), base - alto)], (90, 120, 70))
        if r.random() < 0.5:
            c.rect(jx - 1, base - alto - 6, 3, 8, (130, 90, 60))
    # Pétalos sueltos.
    for _ in range(50):
        c.rect(r.randint(0, AW - 1), r.randint(60, AH - 1), 2, 1, r.choice(ROSAS[:3]))


# =========================================================================================
# Mirador bajo las estrellas: árbol con foquitos, manta de pícnic y el valle iluminado
# =========================================================================================

BRUMA_VALLE = (176, 186, 222)


def mirador_far(c: Capa):
    r = c.r
    for base, amp, luz, sombra, f in ((150, 30, (150, 150, 200), (126, 128, 184), 0.45),
                                      (176, 26, (120, 130, 180), (98, 110, 164), 0.35),
                                      (200, 18, (96, 120, 150), (80, 102, 138), 0.25)):
        perf = suave(perfil(r, base, amp, 0.58), 2)
        sombrear_perfil(c, perf, mix(luz, BRUMA_VALLE, f), mix(sombra, BRUMA_VALLE, f),
                        borde=mix(luz, (255, 255, 255), 0.25), hasta=300)
    # Fondo del valle con campos y un río que serpentea.
    for y in range(214, 300):
        for x in range(AW):
            n = ruido(x, y * 2, 18, 61, 2)
            col = paleta_tramada([(126, 160, 110), (104, 140, 100), (86, 120, 92)], n, x, y)
            if (int(x * 0.05 + y * 0.6) % 9 == 0) and n > 0.4:
                col = (150, 170, 100)
            c.pix(x, y, mix(col, BRUMA_VALLE, 0.25))
    for y in range(214, 300):
        cx = 300 + math.sin(y * 0.07) * 120 + (y - 214) * 0.8
        w = 2 + (y - 214) * 0.12
        for x in range(int(cx - w), int(cx + w) + 1):
            c.pix(x, y, paleta_tramada([(220, 230, 246), (170, 196, 226), (130, 160, 200)], abs(x - cx) / (w + 1), x, y))
    # Pueblo con sus luces en el valle.
    for _ in range(70):
        x = int(r.gauss(200, 46))
        y = int(r.gauss(250, 12))
        if not (0 <= x < AW and 214 < y < 296):
            continue
        w = r.randint(5, 9)
        c.rect(x, y - 4, w, 4, mix(r.choice([(236, 226, 206), (226, 200, 170), (240, 216, 190)]), BRUMA_VALLE, 0.25))
        c.rect(x - 1, y - 6, w + 2, 2, mix(r.choice([(176, 90, 70), (150, 80, 70)]), BRUMA_VALLE, 0.25))
        if r.random() < 0.7:
            tono = r.choice(CALIDA)
            c.rect(x + 1 + r.randint(0, w - 3), y - 3, 1, 2, L(None, tono))
            c.glow(x + w // 2, y - 2, 5, tono, 0.4)
    # Torre de la iglesia del pueblo.
    c.rect(214, 216, 7, 20, mix((236, 220, 200), BRUMA_VALLE, 0.25))
    c.poly([(213, 216), (217, 206), (222, 216)], mix((150, 80, 70), BRUMA_VALLE, 0.25))
    c.foco(217, 222, (255, 214, 150), r=7, fuerza=0.5)
    # Carretera con faroles hacia el pueblo.
    for i in range(30):
        t = i / 29
        x = 640 - t * 400
        y = 296 - t * 40 + math.sin(t * 5) * 6
        c.rect(x, y, 3, 1, mix((200, 190, 180), BRUMA_VALLE, 0.25))
        if i % 3 == 0:
            c.foco(x, y - 2, (255, 200, 130), r=4, fuerza=0.5)


def mirador_mid(c: Capa):
    r = c.r
    # Colina del mirador.
    perf = [262 - 34 * math.exp(-((x - 430) / 210) ** 2) + (ruido(x, 0, 14, 70) - 0.5) * 6 for x in range(AW)]
    for x in range(AW):
        h = int(perf[x])
        for y in range(h, AH):
            t = 0.1 + (y - h) / 110 + ruido(x, y, 7, 71, 2) * 0.3
            c.pix(x, y, paleta_tramada([(130, 176, 104), (104, 150, 96), (80, 124, 86), (60, 98, 76)], t, x, y))
        c.pix(x, h, (160, 200, 120))
        if r.random() < 0.5:
            c.line([(x, h), (x + r.randint(-1, 1), h - r.randint(2, 5))], (150, 194, 114))
    # Árbol grande con columpio y foquitos.
    tx = 436
    base = int(perf[tx]) + 4
    _tronco(c, [(tx, base), (tx - 2, base - 40), (tx + 4, base - 74)], 12, (100, 72, 56), (134, 100, 76))
    _tronco(c, [(tx - 2, base - 50), (tx - 50, base - 68), (tx - 80, base - 70)], 5, (100, 72, 56), (134, 100, 76))
    _tronco(c, [(tx + 2, base - 60), (tx + 50, base - 84)], 5, (100, 72, 56), (134, 100, 76))
    verdes = [(150, 196, 110), (118, 168, 96), (88, 136, 84), (66, 106, 74), (50, 80, 64)]
    for cx, cy, rx, ry, s in ((tx, base - 110, 86, 46, 72), (tx - 66, base - 86, 40, 24, 73), (tx + 62, base - 96, 44, 28, 74)):
        for y in range(int(cy - ry * 1.3), int(cy + ry * 1.3)):
            for x in range(int(cx - rx * 1.3), int(cx + rx * 1.3)):
                n = ruido(x, y, 9, s, 3)
                dd = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if dd > 1 + (n - 0.5) * 1.0:
                    continue
                t = 0.15 + (y - cy) / ry * 0.35 + (x - cx) / rx * 0.15 + (n - 0.5) * 0.6
                c.pix(x, y, paleta_tramada(verdes, t, x, y))
    # Foquitos en guirnaldas que cruzan la copa.
    for k, (y0, caida) in enumerate(((base - 128, 16), (base - 104, 20), (base - 80, 14))):
        x0, x1 = tx - 90 + k * 12, tx + 96 - k * 10
        for i in range(0, 61):
            t = i / 60
            x = x0 + (x1 - x0) * t
            y = y0 + caida * 4 * t * (1 - t)
            c.pix(x, y, (60, 70, 56))
            if i % 4 == 2:
                tono = r.choice(CALIDA)
                c.rect(x, y + 1, 2, 2, L((236, 230, 206), tono))
                c.glow(x + 1, y + 2, 7, tono, 0.55)
    # Columpio de la rama de la derecha (sigue la inclinación de la rama).
    sx = tx + 22
    for k in (0, 18):
        c.line([(sx + k, base - 70 - k // 2), (sx + k, base - 24)], (210, 196, 160))
    c.rect(sx - 3, base - 24, 25, 3, (150, 100, 70))
    c.rect(sx - 3, base - 24, 25, 1, (190, 134, 92))

    # Manta de pícnic con la pareja mirando el valle y las estrellas.
    mx = 322
    my = int(perf[mx + 30]) + 6
    for y in range(my - 6, my + 1):
        for x in range(mx + (my - y), mx + 66 + (my - y)):
            cuadro = ((x - mx) // 6 + (y - my) // 2) % 2
            c.pix(x, y, (230, 70, 80) if cuadro else (250, 240, 236))
    c.rect(mx, my + 1, 66, 1, (170, 50, 60))
    _pareja_sentada(c, mx + 18, my - 4, ropa1=(60, 90, 130), ropa2=(240, 200, 90))
    # Canasta y linterna.
    c.rect(mx + 46, my - 12, 12, 8, (196, 150, 90))
    for k in range(mx + 46, mx + 58, 3):
        c.rect(k, my - 12, 1, 8, (160, 116, 70))
    c.line([(mx + 47, my - 12), (mx + 52, my - 18), (mx + 57, my - 12)], (160, 116, 70))
    c.rect(mx + 6, my - 13, 6, 8, L((200, 200, 190), (255, 210, 130)))
    c.rect(mx + 5, my - 14, 8, 1, HIERRO)
    c.rect(mx + 5, my - 5, 8, 1, HIERRO)
    c.rect(mx + 8, my - 17, 2, 3, HIERRO)
    c.glow(mx + 9, my - 9, 22, (255, 200, 120), 0.5)
    # Telescopio en su tripié apuntando al cielo.
    tx2 = mx - 18
    tb = int(perf[tx2]) + 2
    for dx in (-6, 0, 6):
        c.line([(tx2, tb - 14), (tx2 + dx, tb)], (70, 70, 80))
    c.line([(tx2 - 8, tb - 10), (tx2 + 10, tb - 26)], (220, 220, 230), 3)
    c.rect(tx2 + 9, tb - 28, 3, 3, (60, 60, 70))


def mirador_near(c: Capa):
    r = c.r
    # Pasto alto y flores silvestres en las esquinas de abajo.
    perf = suave(perfil(r, 330, 10, 0.6), 2)
    for x in range(AW):
        centro = 180 < x < 460
        h = int(perf[x]) + (int(18 - abs(x - 320) / 8) if centro else 0)
        for y in range(h, AH):
            t = 0.2 + (y - h) / 26 + ruido(x, y, 5, 81, 2) * 0.3
            c.pix(x, y, paleta_tramada([(96, 140, 90), (72, 112, 80), (54, 86, 68), (40, 64, 56)], t, x, y))
        if not centro or r.random() < 0.3:
            alto = r.randint(6, 30) if not centro else r.randint(2, 8)
            c.line([(x, h), (x + r.randint(-4, 4), h - alto)], r.choice([(110, 160, 96), (90, 140, 86), (130, 170, 100)]))
    for _ in range(46):
        x = r.choice([r.randint(0, 170), r.randint(470, AW - 1)])
        y = int(perf[x]) - r.randint(6, 30)
        tallo = y + r.randint(8, 20)
        c.line([(x, tallo), (x, y)], (80, 130, 80))
        tipo = r.random()
        if tipo < 0.4:  # amapola
            c.ell(x - 3, y - 2, x + 3, y + 2, (230, 70, 60))
            c.pix(x, y, (60, 30, 40))
        elif tipo < 0.75:  # margarita
            for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (-1, -1), (1, 1), (1, -1), (-1, 1)):
                c.pix(x + dx, y + dy, (250, 250, 244))
            c.pix(x, y, (250, 200, 60))
        else:  # diente de león
            for a in range(0, 360, 40):
                c.pix(x + math.cos(math.radians(a)) * 3, y + math.sin(math.radians(a)) * 3, (236, 236, 230))
            c.pix(x, y, (210, 210, 200))
    # Poste de madera con un farolito, a la derecha.
    px_ = 590
    pb = int(perf[px_]) + 6
    c.rect(px_, pb - 64, 6, 64, (120, 86, 64))
    c.rect(px_ + 4, pb - 64, 2, 64, (96, 68, 52))
    c.rect(px_ - 10, pb - 62, 14, 2, (120, 86, 64))
    c.rect(px_ - 9, pb - 60, 1, 4, HIERRO)
    c.rect(px_ - 12, pb - 56, 7, 8, L((210, 210, 200), (255, 214, 140)))
    c.rect(px_ - 13, pb - 57, 9, 1, HIERRO)
    c.glow(px_ - 9, pb - 52, 30, (255, 206, 130), 0.55)


ESCENAS = {
    "canal": ("canal", {"far": canal_far, "mid": canal_mid, "near": canal_near}),
    "cerezos": ("cerezos", {"far": cerezos_far, "mid": cerezos_mid, "near": cerezos_near}),
    "mirador": ("mirador", {"far": mirador_far, "mid": mirador_mid, "near": mirador_near}),
}
