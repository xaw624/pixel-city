"""Herramientas de pixel art para las capas de las colecciones de Yoli.

Cada capa se pinta a 640×360 pixeles de arte y se escala ×2 sin suavizado (1280×720).
Una misma función de dibujo se corre dos veces: de día y de noche. De noche los colores
normales se oscurecen hacia azul (`nocturno`) y los colores `L(dia, noche)` son luces que
cambian (ventanas, faroles). Para que las dos pasadas coincidan pixel por pixel, el azar
(`capa.r`) se consume igual en ambas: nunca pidas números al azar dentro de un `if capa.noche`.
"""

from __future__ import annotations

import math
import random

from PIL import Image, ImageDraw

AW, AH = 640, 360
ESCALA = 2

BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
]


def hexc(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def mix(a, b, t):
    t = 0.0 if t < 0 else (1.0 if t > 1 else t)
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def nocturno(c):
    r, g, b = c[0], c[1], c[2]
    return (int(r * 0.40 + 10), int(g * 0.44 + 14), int(b * 0.58 + 36))


def encendido(c, calido=(255, 196, 120), t=0.35):
    """Color de una superficie iluminada por reflectores de noche."""
    m = mix(c, calido, t)
    return (int(m[0] * 0.86), int(m[1] * 0.80), int(m[2] * 0.70))


class L:
    """Color de luz: `dia` y `noche` se usan tal cual (None = no se pinta en ese modo)."""

    __slots__ = ("dia", "noche")

    def __init__(self, dia, noche):
        self.dia = dia
        self.noche = noche


class Capa:
    def __init__(self, noche: bool, semilla: int):
        self.noche = noche
        self.im = Image.new("RGBA", (AW, AH), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.px = self.im.load()
        self.r = random.Random(semilla)

    # --- color -------------------------------------------------------------------------
    def k(self, col):
        if col is None:
            return None
        if isinstance(col, L):
            c = col.noche if self.noche else col.dia
            if c is None:
                return None
            return tuple(c[:3]) + ((c[3],) if len(c) > 3 else (255,))
        c = nocturno(col) if self.noche else col
        return tuple(c[:3]) + ((col[3],) if len(col) > 3 else (255,))

    # --- primitivas --------------------------------------------------------------------
    def rect(self, x, y, w, h, col):
        c = self.k(col)
        if c is None or w <= 0 or h <= 0:
            return
        self.d.rectangle([int(x), int(y), int(x + w - 1), int(y + h - 1)], fill=c)

    def poly(self, pts, col):
        c = self.k(col)
        if c is None:
            return
        self.d.polygon([(int(round(a)), int(round(b))) for a, b in pts], fill=c)

    def ell(self, x0, y0, x1, y1, col):
        c = self.k(col)
        if c is None:
            return
        self.d.ellipse([int(x0), int(y0), int(x1), int(y1)], fill=c)

    def line(self, pts, col, w=1):
        c = self.k(col)
        if c is None:
            return
        self.d.line([(int(round(a)), int(round(b))) for a, b in pts], fill=c, width=w)

    def pix(self, x, y, col):
        c = self.k(col)
        if c is None:
            return
        x, y = int(x), int(y)
        if 0 <= x < AW and 0 <= y < AH:
            self.px[x, y] = c

    def velo(self, x, y, col, fuerza):
        """Mezcla un velo (bruma, luz) sobre lo pintado; en hueco deja el velo semitransparente."""
        c = self.k(col)
        x, y = int(x), int(y)
        if c is None or not (0 <= x < AW and 0 <= y < AH):
            return
        actual = self.px[x, y]
        if actual[3] == 0:
            self.px[x, y] = c[:3] + (int(255 * fuerza),)
        else:
            m = mix(actual, c, fuerza)
            self.px[x, y] = m + (actual[3],)

    def get_a(self, x, y):
        if 0 <= x < AW and 0 <= y < AH:
            return self.px[x, y][3]
        return 0

    def dither(self, x0, y0, x1, y1, c1, c2, fn, solo_pintado=False):
        """Rellena el rectángulo con c1/c2 según fn(x, y) en [0, 1] y la matriz de Bayer.
        Con solo_pintado, solo toca pixeles ya opacos (sombreado sobre una forma)."""
        k1, k2 = self.k(c1), self.k(c2)
        x0, y0 = max(0, int(x0)), max(0, int(y0))
        x1, y1 = min(AW, int(x1)), min(AH, int(y1))
        px = self.px
        for y in range(y0, y1):
            by = BAYER[y & 3]
            for x in range(x0, x1):
                if solo_pintado and px[x, y][3] == 0:
                    continue
                t = fn(x, y)
                if t is None:
                    continue
                c = k2 if t * 16 > by[x & 3] + 0.5 else k1
                if c is not None:
                    px[x, y] = c

    def vgrad(self, x0, y0, x1, y1, paradas, solo_pintado=False):
        """Degradado vertical tramado entre varias paradas de color."""
        n = len(paradas) - 1
        h = max(1, y1 - y0)

        def tramo(y):
            u = (y - y0) / h * n
            i = min(n - 1, max(0, int(u)))
            return i, u - i

        k = [self.k(c) for c in paradas]
        px = self.px
        for y in range(max(0, int(y0)), min(AH, int(y1))):
            i, t = tramo(y)
            by = BAYER[y & 3]
            for x in range(max(0, int(x0)), min(AW, int(x1))):
                if solo_pintado and px[x, y][3] == 0:
                    continue
                px[x, y] = k[i + 1] if t * 16 > by[x & 3] + 0.5 else k[i]

    def glow(self, cx, cy, r, col, fuerza=0.55, solo_noche=True, ry=None):
        """Halo de luz con alfa en escalones (se ve pixelado, no difuminado)."""
        if solo_noche and not self.noche:
            return
        ry = ry or r
        x0, y0 = int(cx - r), int(cy - ry)
        w, h = int(2 * r) + 2, int(2 * ry) + 2
        if x0 + w <= 0 or y0 + h <= 0 or x0 >= AW or y0 >= AH:
            return
        g = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        gp = g.load()
        c = tuple(col[:3])
        for y in range(h):
            for x in range(w):
                dd = ((x + x0 - cx) / r) ** 2 + ((y + y0 - cy) / ry) ** 2
                if dd >= 1:
                    continue
                a = fuerza * (1 - math.sqrt(dd)) ** 1.6
                a = math.floor(a * 6) / 6
                if a <= 0:
                    continue
                gp[x, y] = c + (int(a * 255),)
        # Recorta al lienzo.
        sx, sy = max(0, -x0), max(0, -y0)
        g = g.crop((sx, sy, min(w, AW - x0), min(h, AH - y0)))
        if g.width <= 0 or g.height <= 0:
            return
        self.im.alpha_composite(g, (x0 + sx, y0 + sy))
        self.px = self.im.load()
        self.d = ImageDraw.Draw(self.im)

    def foco(self, x, y, col, r=4, fuerza=0.45, tam=1):
        """Luz puntual nocturna: pixel encendido y su halo."""
        self.rect(x, y, tam, tam, L(None, col))
        self.glow(x + tam / 2, y + tam / 2, r, col, fuerza)

    def pegar(self, otra: "Capa"):
        self.im.alpha_composite(otra.im)
        self.px = self.im.load()
        self.d = ImageDraw.Draw(self.im)

    def final(self) -> Image.Image:
        return self.im.resize((AW * ESCALA, AH * ESCALA), Image.NEAREST)


# --- terreno ------------------------------------------------------------------------------

def perfil(r: random.Random, base, amp, rugosidad=0.55, ancho=AW, pasos=8, extremos=None):
    """Perfil 1D con desplazamiento de punto medio. Devuelve una lista de alturas (y) por x."""
    n = 2 ** pasos
    pts = [0.0] * (n + 1)
    if extremos:
        pts[0], pts[n] = extremos
    else:
        pts[0] = r.uniform(-1, 1) * amp
        pts[n] = r.uniform(-1, 1) * amp
    paso = n
    escala = amp
    while paso > 1:
        mitad = paso // 2
        for i in range(mitad, n, paso):
            pts[i] = (pts[i - mitad] + pts[i + mitad]) / 2 + r.uniform(-1, 1) * escala
        escala *= rugosidad
        paso = mitad
    out = []
    for x in range(ancho):
        u = x / (ancho - 1) * n
        i = min(n - 1, int(u))
        t = u - i
        out.append(base + pts[i] * (1 - t) + pts[i + 1] * t)
    return out


def suave(xs, radio=2):
    out = []
    n = len(xs)
    for i in range(n):
        a = max(0, i - radio)
        b = min(n, i + radio + 1)
        out.append(sum(xs[a:b]) / (b - a))
    return out


def rellenar_perfil(capa: Capa, alturas, col, hasta=AH):
    for x, h in enumerate(alturas):
        capa.rect(x, int(round(h)), 1, hasta - int(round(h)), col)


def sombrear_perfil(capa: Capa, alturas, luz, sombra, borde=None, hasta=AH, sol=-1):
    """Pinta un cerro con cara iluminada y cara en sombra según la pendiente y luz lateral."""
    n = len(alturas)
    for x in range(n):
        h = int(round(alturas[x]))
        izq = alturas[max(0, x - 3)]
        der = alturas[min(n - 1, x + 3)]
        pend = (der - izq) * sol  # >0: la cara mira al sol
        t = 0.5 - pend * 0.12
        for y in range(h, hasta):
            if not (0 <= y < AH):
                continue
            tt = t + (y - h) * 0.004
            by = BAYER[y & 3][x & 3]
            capa.pix(x, y, sombra if tt * 16 > by + 0.5 else luz)
        if borde is not None and 0 <= h < AH:
            capa.pix(x, h, borde)


# --- elementos reutilizables --------------------------------------------------------------

def pino(capa: Capa, x, base, alto, col, col2=None):
    ancho = max(3, alto // 2)
    pisos = max(2, alto // 5)
    for i in range(pisos):
        y0 = base - alto + i * alto / pisos
        w = ancho * (i + 1.4) / (pisos + 0.4)
        capa.poly([(x, y0), (x - w / 2, y0 + alto / pisos * 1.5), (x + w / 2, y0 + alto / pisos * 1.5)], col)
        if col2 is not None:
            capa.poly([(x, y0), (x + w / 2, y0 + alto / pisos * 1.5), (x + 1, y0 + alto / pisos * 1.5)], col2)
    capa.rect(x - 1, base - 1, 2, 2, (60, 40, 30))


def arbol_redondo(capa: Capa, x, base, rad, col, luz, tronco=(84, 58, 40)):
    capa.rect(x - 1, base - rad, 2, rad, tronco)
    r = capa.r
    for _ in range(5):
        dx = r.randint(-rad // 2, rad // 2)
        dy = r.randint(-rad // 3, rad // 4)
        rr = r.randint(rad * 2 // 3, rad)
        capa.ell(x + dx - rr, base - rad * 2 + dy - rr // 2, x + dx + rr, base - rad * 2 + dy + rr, col)
    capa.ell(x - rad // 2 - 1, base - rad * 2 - rad // 2, x + rad // 3, base - rad * 2 + rad // 4, luz)


def estrellas(capa: Capa, n, y_max, colores, y_min=0):
    r = capa.r
    for _ in range(n):
        x = r.randrange(AW)
        y = r.randrange(y_min, y_max)
        c = r.choice(colores)
        capa.pix(x, y, L(c, c))
        if r.random() < 0.06:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                capa.pix(x + dx, y + dy, L(c[:3] + (150,), c[:3] + (150,)))


def ventanas(capa: Capa, x, y, w, h, paso_x, paso_y, vidrio, luz, prob=0.55, tam=(2, 2)):
    r = capa.r
    for yy in range(y, y + h - tam[1] + 1, paso_y):
        for xx in range(x, x + w - tam[0] + 1, paso_x):
            prendida = r.random() < prob
            tono = r.choice(luz) if isinstance(luz, list) else luz
            capa.rect(xx, yy, tam[0], tam[1], L(vidrio, tono if prendida else nocturno(vidrio)))


# --- ruido 2D (valor interpolado, determinista) ----------------------------------------------

def _hash2(ix, iy, semilla):
    h = (ix * 374761393 + iy * 668265263 + semilla * 2147483647) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def ruido(x, y, escala=16.0, semilla=0, octavas=3):
    """Ruido de valor en [0, 1] con varias octavas."""
    total = 0.0
    amp = 1.0
    norma = 0.0
    for o in range(octavas):
        fx = x / escala
        fy = y / escala
        ix, iy = math.floor(fx), math.floor(fy)
        tx, ty = fx - ix, fy - iy
        tx = tx * tx * (3 - 2 * tx)
        ty = ty * ty * (3 - 2 * ty)
        s = semilla + o * 101
        a = _hash2(ix, iy, s)
        b = _hash2(ix + 1, iy, s)
        c = _hash2(ix, iy + 1, s)
        d = _hash2(ix + 1, iy + 1, s)
        total += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty)
        norma += amp
        amp *= 0.5
        escala /= 2
    return total / norma


def paleta_tramada(paleta, t, x, y):
    """Elige un color de la paleta para t en [0, 1] con tramado de Bayer entre vecinos."""
    t = 0.0 if t < 0 else (0.999 if t >= 1 else t)
    u = t * (len(paleta) - 1)
    i = int(u)
    f = u - i
    if i + 1 < len(paleta) and f * 16 > BAYER[y & 3][x & 3] + 0.5:
        return paleta[i + 1]
    return paleta[i]


# --- montañas y volumen ----------------------------------------------------------------------

def montana(capa: Capa, picos, base_y, roca, nieve=None, bruma=None, linea_nieve=0.45,
            bruma_alto=80, sol=-1, semilla=0, aspereza=1.0):
    """Cordillera de picos irregulares (no triángulos): hombros, dientes en la cresta, una arista
    principal que separa la cara al sol de la cara en sombra, facetas, canaletas y nieve tramada.

    picos: (x_cima, y_cima, medio_ancho), del fondo hacia el frente. roca y nieve son paletas de
    claro a oscuro (3–5 tonos). Sin `nieve` todo es roca. La bruma se mezcla en los últimos
    `bruma_alto` pixeles sobre base_y."""
    r = capa.r
    rug = perfil(r, 0, 1.0, 0.62, pasos=9)
    # Cada pico lleva un hombro (pico secundario) delante, a un lado: la cordillera deja de ser
    # una fila de triángulos y gana planos.
    lista = []
    for idx, (px, py, hw) in enumerate(picos):
        lado = 1 if idx % 2 else -1
        lista.append((px, py, hw, lado, 0.0))
        alto = base_y - py
        lista.append((px + int(lado * hw * r.uniform(0.40, 0.55)), py + int(alto * r.uniform(0.30, 0.42)),
                      int(hw * r.uniform(0.50, 0.62)), -lado, 0.08))
    for idx, (px, py, hw, lado, extra_bruma) in enumerate(lista):
        alto = base_y - py
        s = semilla + idx * 37
        hombro_f = r.uniform(1.6, 2.8)
        for x in range(max(0, px - hw), min(AW, px + hw + 1)):
            u = (x - px) / hw
            au = min(1.0, abs(u))
            forma = 1 - (1 - au) ** 1.6
            hombro = 0.22 * math.sin(au * math.pi * hombro_f + idx) * au * (1 - au)
            dientes = rug[(x * 3 + idx * 97) % AW] * (2.5 + 12 * au) * aspereza
            h = int(py + alto * (forma + hombro) + dientes)
            if h >= base_y:
                continue
            lim = py + alto * linea_nieve + (ruido(x, 0, 18, s + 2) - 0.5) * alto * 0.3
            for y in range(max(0, h), base_y):
                d = y - py
                arista = px + lado * d * 0.16 + (ruido(0, y, 14, s) - 0.5) * 14
                en_sombra = (x > arista) if sol < 0 else (x < arista)
                faceta = (x - arista) / max(8.0, d * 0.45 + 6) + (ruido(x, y, 9, s + 1, 2) - 0.5) * 0.9
                t = 0.66 if en_sombra else 0.12
                t += (math.floor(faceta) & 1) * 0.13 + (y - h) * 0.0015
                if nieve is not None:
                    # Roca en la arista, en canaletas verticales y, bajo la línea de nieve, casi toda.
                    espina = abs(x - arista) < 1.5 + d * 0.035 and ruido(x, y, 6, s + 5, 2) > 0.42
                    canal = ruido(x * 3.2, y * 0.16, 9, s + 4, 2)
                    rocoso = ruido(x * 1.4, y * 0.45, 10, s + 3, 2)
                    if y < lim:
                        es_roca = espina or canal > 0.70 or rocoso > 0.76
                    else:
                        es_roca = espina or rocoso > 0.40 or canal > 0.62
                else:
                    es_roca = True
                    # Sin nieve: estratos de roca que siguen la ladera.
                    e = ((y + ruido(x, y, 20, s + 6) * 14) / 7) % 1
                    t += 0.24 if e < 0.14 else (-0.10 if e < 0.28 else 0.0)
                col = paleta_tramada(roca if es_roca else nieve, t, x, y)
                if bruma is not None:
                    f = max(0.0, (y - (base_y - bruma_alto)) / (bruma_alto * 1.3)) + extra_bruma
                    col = mix(col, bruma, round(min(1.0, f) * 8) / 8)  # bruma en escalones
                capa.pix(x, y, col)
            if 0 <= h < AH and ((x <= px + 2) if sol < 0 else (x >= px - 2)):
                tope = (nieve or roca)[0]
                capa.pix(x, h, tope if bruma is None else mix(tope, bruma, 0.1 + extra_bruma))


def volumen(capa: Capa, paleta, t0=0.12, t1=0.78, vert=0.30, textura=None, borde=None, sol=-1):
    """Sombrea con volumen una forma pintada sola en una capa temporal: cara al sol clara,
    la contraria oscura, un poco más oscura abajo, todo tramado sobre `paleta` (clara → oscura).
    `textura(x, y)` suma a t (pelaje, escamas). `borde` pinta el contorno que mira al sol y hacia
    arriba. Después se pega con `capa_destino.pegar(capa)` y se dibujan los detalles encima."""
    px = capa.px
    fil, col = {}, {}
    for y in range(AH):
        for x in range(AW):
            if px[x, y][3]:
                a, b = fil.get(y, (x, x))
                fil[y] = (min(a, x), max(b, x))
                a, b = col.get(x, (y, y))
                col[x] = (min(a, y), max(b, y))
    for y, (xa, xb) in fil.items():
        for x in range(xa, xb + 1):
            if not px[x, y][3]:
                continue
            fx = (x - xa) / max(1, xb - xa)
            if sol > 0:
                fx = 1 - fx
            ya, yb = col[x]
            fy = (y - ya) / max(1, yb - ya)
            t = t0 + (t1 - t0) * fx + vert * (fy - 0.5)
            if textura is not None:
                t += textura(x, y)
            c = paleta_tramada(paleta, t, x, y)
            if borde is not None:
                arriba = y == 0 or not px[x, y - 1][3]
                lado = (x == 0 or not px[x - 1, y][3]) if sol < 0 else (x == AW - 1 or not px[x + 1, y][3])
                if arriba or lado:
                    c = borde
            capa.pix(x, y, c)
