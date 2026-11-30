#!/usr/bin/env python3
"""
Odisea — Construye el cuerpo del avatar (src/modelo/) desde MakeHuman.

El cuerpo, sus formas (músculo y peso), el esqueleto y los ojos son los recursos
libres de MakeHuman (CC0, https://github.com/makehumancommunity/makehuman,
LICENSE.ASSETS.md). La piel, el pelo, la ropa y las poses son de aquí: el
programa de MakeHuman (AGPL) no se usa.

    python3 tools/avatar/construir.py <carpeta con los .obj, .target y .mhskel>

Solo hace falta para rehacer el modelo; la app usa lo que deja en src/modelo/:
    cuerpo.json   qué hay en el binario, los huesos y los materiales
    cuerpo.bin    posiciones, formas, pesos y máscaras (enteros de 16 y 8 bits)
    piel.webp     la piel, pintada sobre el mapa UV
    ojos.webp     el iris
Necesita numpy, scipy y Pillow.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ORIGEN = sys.argv[1]
DESTINO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "modelo")
os.makedirs(DESTINO, exist_ok=True)
rng = np.random.default_rng(7)

# ── Leer ──
def leer_obj(nombre):
    V, VT, F, g = [], [], {}, None
    for linea in open(os.path.join(ORIGEN, nombre)):
        p = linea.split()
        if not p: continue
        if p[0] == "v": V.append([float(x) for x in p[1:4]])
        elif p[0] == "vt": VT.append([float(x) for x in p[1:3]])
        elif p[0] == "g": g = p[1]
        elif p[0] == "f":
            F.setdefault(g, []).append([tuple(int(x) - 1 for x in q.split("/")[:2]) for q in p[1:]])
    return np.array(V), np.array(VT), F

V0, VT0, CARAS = leer_obj("base.obj")
def forma(nombre):
    D = np.zeros_like(V0)
    for linea in open(os.path.join(ORIGEN, nombre + ".target")):
        p = linea.split()
        if len(p) == 4 and p[0] != "#": D[int(p[0])] = [float(x) for x in p[1:]]
    return D

# ── Las formas: músculo (poco, medio, mucho) × peso (poco, medio, mucho) ──
base = V0 + forma("caucasian-male-young") + forma("u-average-average")
FORMAS = {}
for m in ("min", "average", "max"):
    for w in ("min", "average", "max"):
        ideal = {"min": -0.25, "average": 0.15, "max": 0.75}[m]
        pr = forma(f"p-{m}-{w}-ideal") * max(ideal, 0)
        if ideal < 0: pr = forma(f"p-{m}-{w}-uncommon") * -ideal
        # Más allá de lo que da MakeHuman: para el juego, que se note
        MUSC = ["upperarm-muscle", "upperarm-shoulder-muscle", "lowerarm-muscle", "upperleg-muscle", "lowerleg-muscle"]
        mas = {"min": ("decr", [.5, .5, .4, .35, .3]), "average": ("incr", [.12, .12, .1, .1, .1]), "max": ("incr", [1.0, .95, .7, .7, .6])}[m]
        ex = sum(forma(f"{l}-{k}-{mas[0]}") * p for l in "lr" for k, p in zip(MUSC, mas[1]))
        tr = {"min": [("torso-muscle-pectoral-decr", .5), ("torso-muscle-dorsi-decr", .5), ("torso-vshape-decr", .25), ("neck-scale-horiz-decr", .25)],
              "average": [("torso-muscle-pectoral-incr", .2)],
              "max": [("torso-muscle-pectoral-incr", .95), ("torso-muscle-dorsi-incr", .8), ("torso-vshape-incr", .45), ("neck-scale-horiz-incr", .55), ("neck-scale-depth-incr", .35)]}[m]
        tr += {"min": [("stomach-tone-incr", .35 if m != "min" else .1), ("head-fat-decr", .35)], "average": [("stomach-tone-incr", .6)] if m == "max" else [],
               "max": [("stomach-pregnant-incr", {"min": .50, "average": .30, "max": .10}[m]), ("head-fat-incr", .7), ("neck-double-incr", .6)]}[w]
        ex = ex + sum(forma(k) * p for k, p in tr)
        # La cara: mandíbula marcada
        ex = ex + forma("chin-prominent-incr") * .35 + forma("chin-width-incr") * .30 + forma("head-rectangular") * .25
        FORMAS[m + "-" + w] = V0 + forma("caucasian-male-young") + forma(f"u-{m}-{w}") + pr + ex
base = FORMAS["average-average"]

# ── El esqueleto, reducido ──
esq = json.load(open(os.path.join(ORIGEN, "default.mhskel")))
pesos = json.load(open(os.path.join(ORIGEN, "default_weights.mhw")))["weights"]
nodo = lambda j, P=base: P[esq["joints"][j]].mean(0)
QUEDAN = ["root", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "head"]
for l in ("L", "R"):
    QUEDAN += [h + "." + l for h in ("clavicle", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist", "upperleg01", "lowerleg01", "foot")]
padre_de = {h: d["parent"] for h, d in esq["bones"].items()}
def reducido(h):
    while h not in QUEDAN: h = padre_de[h]
    return h
orden, indice = [], {}
while len(orden) < len(QUEDAN):
    for h in QUEDAN:
        if h in indice: continue
        p = padre_de[h]
        p = reducido(p) if p else None
        if p is None or p in indice: indice[h] = len(orden); orden.append((h, p))
HUESOS = [{"n": h, "p": indice[p] if p else -1, "c": [round(float(x), 4) for x in nodo(h + "____head")]} for h, p in orden]

W = np.zeros((len(V0), len(orden)))
for h, lista in pesos.items():
    k = indice[reducido(h)]
    for v, w in lista: W[int(v), k] += w

# ── Los dedos, relajados: se doblan aquí una vez y la mano va con la muñeca ──
def rotacion(eje, ang):
    eje = eje / np.linalg.norm(eje); K = np.array([[0, -eje[2], eje[1]], [eje[2], 0, -eje[0]], [-eje[1], eje[0], 0]])
    return np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
M = {}
def matriz(h):
    if h in M: return M[h]
    p = padre_de[h]; Mp = matriz(p) if p else np.eye(4)
    L = np.eye(4)
    if h.startswith("finger"):
        lado = h[-1]; d, j = int(h[6]), int(h[8])
        c = nodo(h + "____head"); t = nodo(h + "____tail")
        # la normal de la palma, con los nudillos del índice y del meñique
        a, b, mu = nodo(f"finger2-1.{lado}____head"), nodo(f"finger5-1.{lado}____head"), nodo(f"wrist.{lado}____head")
        normal = np.cross(a - mu, b - mu); normal *= 1 if lado == "L" else -1
        eje = np.cross(t - c, normal)
        grados = ({1: 4, 2: 10, 3: 12}[j] if d == 1 else {1: 14, 2: 22, 3: 16}[j] + (d - 2) * 2)
        ang = np.radians(grados)
        R = rotacion(eje, ang)
        L[:3, :3] = R; L[:3, 3] = c - R @ c
    M[h] = Mp @ L
    return M[h]
afin = np.zeros((len(V0), 4, 4)); suma = np.zeros(len(V0))
for h, lista in pesos.items():
    m = matriz(h)
    for v, w in lista: afin[int(v)] += w * m; suma[int(v)] += w
sin = suma < 1e-6
afin[sin] = np.eye(4); suma[sin] = 1
afin /= suma[:, None, None]
def mano(P): return np.einsum("nij,nj->ni", afin[:, :3, :3], P) + afin[:, :3, 3]
base_o = base.copy()
base = mano(base)
FORMAS = {k: mano(v) for k, v in FORMAS.items()}

# ── Las mallas ──
CUERPO = CARAS["body"]
MALLAS = CARAS["helper-tights"]
PEST = [f for k in CARAS if "eyelashes-1" in k for f in CARAS[k]]   # solo las de arriba

def montar(caras, VT):
    """Vértices únicos por (posición, uv); triángulos; y el índice de posición de cada uno."""
    mapa, lista, tri = {}, [], []
    for f in caras:
        ids = []
        for q in f:
            if q not in mapa: mapa[q] = len(lista); lista.append(q)
            ids.append(mapa[q])
        for k in range(1, len(ids) - 1): tri.append([ids[0], ids[k], ids[k + 1]])
    pos = np.array([a for a, _ in lista]); uv = np.array([VT[b] for _, b in lista])
    return pos, uv, np.array(tri)

pos_c, uv_c, tri_c = montar(CUERPO, VT0)
pos_m, uv_m, tri_m = montar(MALLAS, VT0)
pos_p, uv_p, tri_p = montar(PEST, VT0)

# Ojos: cada vértice cuelga de tres del cuerpo
Ve, VTe, Fe = leer_obj("high-poly.obj")
lineas = open(os.path.join(ORIGEN, "high-poly.mhclo")).read().split("verts 0\n")[1].split("\n")
amarre = []
escala = {}
for l in open(os.path.join(ORIGEN, "high-poly.mhclo")):
    p = l.split()
    if p and p[0] in ("x_scale", "y_scale", "z_scale"): escala[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
for l in lineas:
    p = l.split()
    if len(p) >= 9 and p[0].isdigit(): amarre.append([float(x) for x in p])
    elif len(p) == 1 and p[0].isdigit(): amarre.append([float(p[0]), float(p[0]), float(p[0]), 1, 0, 0, 0, 0, 0])
    if len(amarre) == len(Ve): break
amarre = np.array(amarre); ia = amarre[:, :3].astype(int)
def ojos(P):
    s = np.array([abs(P[escala[e][0]][i] - P[escala[e][1]][i]) / escala[e][2] for i, e in enumerate("xyz")])
    return (P[ia] * amarre[:, 3:6, None]).sum(1) + amarre[:, 6:9] * s
# (sin la córnea, que en la textura es transparente)
caras_e = [f for k in Fe for f in Fe[k] if not all(VTe[b][0] > .86 and VTe[b][1] < .14 for _, b in f)]
pos_e, uv_e, tri_e = montar(caras_e, VTe)

# ── Las máscaras del cuerpo, en la forma media ──
lado_x = np.abs(base[:, 0])
def proyec(a, b, P): d = b - a; return ((P - a) @ d) / (d @ d)
hombro, codo, muneca = nodo("upperarm01.L____head"), nodo("lowerarm01.L____head"), nodo("wrist.L____head")
cadera, rodilla, tobillo = nodo("upperleg01.L____head"), nodo("lowerleg01.L____head"), nodo("foot.L____head")
Pm = base.copy(); Pm[:, 0] = lado_x
idx = lambda *n: [indice[x + "." + l] for x in n for l in ("L", "R")]
es_brazo = W[:, idx("upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist")].sum(1)
es_pierna = W[:, idx("upperleg01", "lowerleg01", "foot")].sum(1)
ta = np.where(W[:, idx("lowerarm01", "lowerarm02", "wrist")].sum(1) > 0.5,
              0.5 + 0.5 * proyec(codo, muneca, Pm), 0.5 * proyec(hombro, codo, Pm))
tp = np.where(Pm[:, 1] < rodilla[1], 0.5 + 0.5 * proyec(rodilla, tobillo, Pm), 0.5 * proyec(cadera, rodilla, Pm))
brazo = np.where(es_brazo > 0.12, np.clip(ta, 0, 1.4), 0)
pierna = np.where((es_pierna > 0.1) | (Pm[:, 1] < cadera[1]), np.clip(tp, 0, 1.4), 0)

ojo = nodo("eye.L____head"); cabeza = nodo("head____head")
boca = np.array([0, 0, 0.0])
labio = np.zeros(len(V0))
def suave(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

np.savez(os.path.join(ORIGEN, "medidas.npz"), base=base, ojo=ojo, cabeza=cabeza, es_brazo=es_brazo, es_pierna=es_pierna)

# El pelo: del nacimiento en la frente hacia atrás, por encima y detrás de la oreja
x, y, z = lado_x, base[:, 1], base[:, 2]
ey, ez = ojo[1], ojo[2]                      # altura y profundidad de los ojos
# línea: alta en la frente, baja en la sien y hasta la nuca
linea = np.interp(z, [-1.2, -0.3, 0.1, 0.45, 0.62, 0.8, 1.15, 1.7],
                     [ey - 0.78, ey - 0.75, ey - 0.35, ey - 0.02, ey + 0.16, ey + 0.46, ey + 0.66, ey + 0.80])
en_cabeza = (W[:, indice["head"]] + W[:, indice["neck02"]]) > 0.5
# la oreja no lleva pelo
OREJA_C = np.array([0.80, ey - 0.12, 0.28])
d_oreja = np.sqrt(((x - OREJA_C[0]) / 0.22) ** 2 + ((y - OREJA_C[1]) / 0.40) ** 2 + ((z - OREJA_C[2]) / 0.36) ** 2)
pelo = suave(y - linea, -0.07, 0.30) * en_cabeza * suave(d_oreja, 0.85, 1.15)
# La barba: patilla, mandíbula, perilla y bigote (la boca, entre 7,40 y 7,64)
BOCA_Y, BOCA_Z = ey - 0.72, ez + 0.25
arriba = np.interp(z, [0.15, 0.40, 0.62, 0.85, 1.05, 1.25, 1.45, 1.60], [ey - 0.22, ey - 0.40, ey - 0.62, ey - 0.70, ey - 0.64, ey - 0.56, ey - 0.50, ey - 0.49])
abajo = np.interp(z, [0.15, 0.5, 0.8, 1.1, 1.4], [ey - 0.62, ey - 1.00, ey - 1.22, ey - 1.28, ey - 1.30])
d_boca = np.sqrt((x / 0.25) ** 2 + ((y - BOCA_Y) / 0.135) ** 2)
barba = suave(arriba - y, -0.02, 0.16) * suave(y - abajo, -0.05, 0.30) * suave(z, 0.12, 0.34) * suave(d_boca, 0.9, 1.25)
barba *= np.where((z < 0.95), 1, 1 - 0.55 * np.exp(-((x - 0.42) / 0.13) ** 2) * np.exp(-((y - (ey - 0.80)) / 0.16) ** 2))
barba *= en_cabeza

MASC = {"brazo": brazo, "pierna": pierna, "pelo": pelo, "barba": barba}

# ── Cuantizar y escribir ──
bloques, bin_ = {}, bytearray()
def meter(nombre, arr, tipo):
    while len(bin_) % 4: bin_.append(0)
    a = np.asarray(arr, dtype=tipo)
    bloques[nombre] = {"o": len(bin_), "n": int(a.size), "t": {np.int16: "i16", np.uint16: "u16", np.uint8: "u8", np.int8: "i8"}[tipo]}
    bin_.extend(a.tobytes())
ESC_P = 1800.0          # 1/1800 dm: la coronilla (17,6 dm) cabe en 16 bits
NOMBRES = [k for k in FORMAS if k != "average-average"]
centro_y = base[pos_c][:, 1].min()
def sin_suelo(P): return P - np.array([0, centro_y, 0])

def cuatro(Wx):
    ord_ = np.argsort(-Wx, axis=1)[:, :4]
    w = np.take_along_axis(Wx, ord_, 1); w[w.sum(1) == 0, 0] = 1
    w = w / w.sum(1, keepdims=True)
    q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    return ord_, q

piezas = {}
def pieza(nombre, pos, uv, tri, dar, Wx, masc=None):
    P = dar(base)
    # las posiciones se guardan sin repetir (los vértices partidos por la uv comparten posición)
    unicos, inv = np.unique(pos, return_inverse=True)
    meter(nombre + ".pos", np.round(sin_suelo(P[unicos]) * ESC_P), np.int16)
    for k in NOMBRES:
        meter(nombre + ".f." + k, np.round((dar(FORMAS[k]) - P)[unicos] * ESC_P * 4), np.int16)
    meter(nombre + ".inv", inv, np.uint16)
    meter(nombre + ".uv", np.round(np.clip(uv, 0, 1) * 65535), np.uint16)
    meter(nombre + ".tri", tri, np.uint16)
    hi, hw = cuatro(Wx[unicos])
    meter(nombre + ".hi", hi, np.uint8); meter(nombre + ".hw", hw, np.uint8)
    for k, m in (masc or {}).items(): meter(nombre + ".m." + k, np.round(np.clip(m[unicos], 0, 1.4) / 1.4 * 255), np.uint8)
    piezas[nombre] = {"v": int(len(unicos)), "vu": int(len(pos)), "t": int(len(tri))}

pieza("cuerpo", pos_c, uv_c, tri_c, lambda P: P, W, MASC)
pieza("mallas", pos_m, uv_m, tri_m, lambda P: P, W, {"pierna": pierna})
pieza("pestanas", pos_p, uv_p, tri_p, lambda P: P, W)
We = np.zeros((len(Ve), len(orden))); We[:, indice["head"]] = 1
pieza("ojos", pos_e, uv_e, tri_e, ojos, We)

for h in HUESOS: h["c"][1] = round(h["c"][1] - centro_y, 4)
puntos = {"ojo": ojo, "cabeza": cabeza, "hombro": hombro, "codo": codo, "muneca": muneca, "cadera": cadera, "rodilla": rodilla, "tobillo": tobillo,
          "nuca": nodo("neck01____head"), "pezon": np.abs(nodo("breast.L____tail")), "ombligo": np.array([0, 2.53, 1.36]), "coronilla": nodo("head____tail")}
puntos = {k: [round(float(a), 3) for a in (v - np.array([0, centro_y, 0]))] for k, v in puntos.items()}
json.dump({"escala": ESC_P, "formas": NOMBRES, "huesos": HUESOS, "piezas": piezas, "bloques": bloques, "puntos": puntos},
          open(os.path.join(DESTINO, "cuerpo.json"), "w"), separators=(",", ":"), ensure_ascii=False)
open(os.path.join(DESTINO, "cuerpo.bin"), "wb").write(bytes(bin_))
print("cuerpo.bin", len(bin_) // 1024, "KB", piezas, puntos)

# ── La piel, pintada sobre el mapa UV ──
N = 1536
LL = np.zeros((N, N, 3)); HAY = np.zeros((N, N), bool); MK = np.zeros((N, N, 3))
uvp = uv_c * [N - 1, N - 1]; uvp[:, 1] = N - 1 - uvp[:, 1]
atr = np.stack([pelo, barba, es_brazo], 1)
for t in tri_c:
    a, b, c = uvp[t]
    x0, x1 = int(max(0, np.floor(min(a[0], b[0], c[0])) - 1)), int(min(N - 1, np.ceil(max(a[0], b[0], c[0])) + 1))
    y0, y1 = int(max(0, np.floor(min(a[1], b[1], c[1])) - 1)), int(min(N - 1, np.ceil(max(a[1], b[1], c[1])) + 1))
    d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(d) < 1e-9: continue
    yy, xx = np.mgrid[y0:y1 + 1, x0:x1 + 1]
    l1 = ((b[1] - c[1]) * (xx - c[0]) + (c[0] - b[0]) * (yy - c[1])) / d
    l2 = ((c[1] - a[1]) * (xx - c[0]) + (a[0] - c[0]) * (yy - c[1])) / d
    l3 = 1 - l1 - l2
    m = (l1 > -0.08) & (l2 > -0.08) & (l3 > -0.08)
    if not m.any(): continue
    L = np.stack([l1[m], l2[m], l3[m]], 1)
    LL[yy[m], xx[m]] = L @ base[pos_c[t]]
    MK[yy[m], xx[m]] = L @ atr[pos_c[t]]
    HAY[yy[m], xx[m]] = True
# rellenar los bordes
_, (iy, ix) = ndimage.distance_transform_edt(~HAY, return_indices=True)
LL = LL[iy, ix]; MK = MK[iy, ix]
X, Y, Z = np.abs(LL[..., 0]), LL[..., 1], LL[..., 2]
Xs = LL[..., 0]

def ruido(escala, sem, oct=3):
    r = np.random.default_rng(sem); out = np.zeros((N, N)); amp = 1
    for o in range(oct):
        G = r.random((48, 48, 48))
        c = np.stack([(LL[..., i] * escala * 2 ** o) % 47 for i in range(3)])
        out += amp * ndimage.map_coordinates(G, c, order=1, mode="wrap"); amp *= 0.5
    return (out - out.mean()) / out.std()
piel = np.array([190, 138, 106.0])
C = np.ones((N, N, 3)) * piel
C *= (1 + 0.012 * ruido(1.3, 1)[..., None]) 
C *= (1 + 0.016 * ruido(11, 2, 2)[..., None])
C *= (1 + 0.016 * np.random.default_rng(3).standard_normal((N, N))[..., None])
def mancha(centro, radios, color, fuerza, b=1.6):
    global C
    d = np.sqrt(((X - centro[0]) / radios[0]) ** 2 + ((Y - centro[1]) / radios[1]) ** 2 + ((Z - centro[2]) / radios[2]) ** 2)
    k = np.exp(-(d ** 2) * b)[..., None] * fuerza
    C = C * (1 - k) + np.array(color, float) * k
rojo = [186, 108, 84]
mancha([0.0, ey - 0.50, 1.75], [0.22, 0.22, 0.3], rojo, .26)          # nariz
mancha([0.55, ey - 0.48, 1.2], [0.35, 0.28, 0.4], rojo, .20)          # mejillas
mancha([0.85, ey - 0.12, 0.2], [0.2, 0.4, 0.4], rojo, .40)            # orejas
for n, r in (("lowerarm01", .55), ("wrist", .4)):
    mancha(np.abs(nodo(n + ".L____head")), [r, r, r], [176, 112, 88], .25)
mancha(rodilla, [.6, .5, .7], [176, 116, 92], .22)
fr = [f for f in range(2, 6)]
for d in fr: mancha(np.abs(nodo(f"finger{d}-1.L____head")), [.14, .14, .14], [176, 104, 84], .30)

# Pecho: las areolas, en lo más saliente del pecho
pecho = (lado_x > 0.5) & (lado_x < 1.6) & (base[:, 1] > 3.6) & (base[:, 1] < 5.4) & (es_brazo < 0.1)
pez = nodo("breast.L____tail")
pez = np.array([abs(pez[0]), pez[1], pez[2]])
d = np.sqrt((X - pez[0]) ** 2 + (Y - pez[1]) ** 2 + (Z - pez[2]) ** 2)
k = (1 - suave(d, 0.11, 0.17))[..., None] * 0.8
C = C * (1 - k) + np.array([140, 84, 68]) * k

# Labios
labs = suave(1.0 - np.sqrt((X / 0.235) ** 2 + ((Y - (BOCA_Y + 0.0)) / (0.115 - 0.10 * np.clip(X / 0.235, 0, 1) ** 2)) ** 2), 0.0, 0.25) * (Z > 1.25)
k = labs[..., None] * 0.62
C = C * (1 - k) + np.array([166, 92, 82]) * k
# Cejas: pelos cortos sobre el arco
t = np.clip((X - 0.10) / 0.43, 0, 1)
eje_y = ey + 0.175 + 0.085 * np.sin(np.clip(t, 0, 1) * 2.1) - 0.030 * t
grosor = 0.066 * (1 - 0.62 * t) * suave(X, 0.085, 0.14) * (1 - suave(X, 0.50, 0.58))
hebras = 0.5 + 0.5 * np.sin((X * 1.0 - (Y - ey) * 0.9) * 210 + ruido(14, 9, 1) * 1.6)
cej = suave(grosor - np.abs(Y - eje_y), -0.012, 0.03) * (Z > 0.75) * (0.60 + 0.40 * hebras)
k = (cej * 0.88)[..., None]
C = C * (1 - k) + np.array([44, 28, 19]) * k
# La raíz del pelo y la sombra de la barba, en la piel
pu = np.random.default_rng(5).random((N, N))
k = (suave(MK[..., 0], 0.05, 0.7) * 0.66)[..., None]
C = C * (1 - k) + np.array([62, 42, 32]) * k
k = (suave(MK[..., 1], 0.05, 0.8) * (0.14 + 0.24 * (pu > 0.55)))[..., None]
C = C * (1 - k) + np.array([70, 58, 54]) * k
# La uña y la planta, más claras; las ojeras, algo más oscuras
mancha([0.30, ey - 0.16, 1.3], [0.22, 0.07, 0.3], [156, 104, 86], .30)

img = Image.fromarray(np.clip(C, 0, 255).astype(np.uint8))
img.save(os.path.join(ORIGEN, "piel-base.png"))
np.savez_compressed(os.path.join(ORIGEN, "mapa.npz"), LL=LL.astype(np.float32), HAY=HAY, MK=MK.astype(np.float32), C=C.astype(np.float32))
img.save(os.path.join(DESTINO, "piel.webp"), quality=82)
o = Image.open(os.path.join(ORIGEN, "brown_eye.png")).convert("RGB"); print("ojo", o.size)
o.resize((256, 256), Image.LANCZOS).save(os.path.join(DESTINO, "ojos.webp"), quality=85)

# ── La definición: los surcos entre músculos, como relieve (128 = liso) ──
# La app la enseña más o menos según la fuerza y el peso.
R = np.zeros((N, N))
sv = lambda v, a, b: suave(v, a, b)
surco = lambda d, ancho: np.exp(-(d / ancho) ** 2)
tr = (1 - sv(MK[..., 2], 0.05, 0.3))
frente = tr * sv(Z, 0.25, 0.65)
espalda = tr * sv(-Z, -0.15, 0.2)
OMB = 2.53
R -= 0.75 * surco(X, 0.05) * frente * sv(Y, 1.5, 2.2) * (1 - sv(Y, 4.15, 4.4))                    # línea alba
for yy, f in ((OMB + 0.03, .75), (3.12, 1.0), (3.70, .95)):                                        # tabletas
    R -= f * surco(Y - yy - 0.10 * X, 0.065) * frente * (1 - sv(X, 0.50, 0.66))
R += 0.45 * frente * surco(X - 0.32, 0.22) * (np.exp(-((Y - 2.83) / 0.2) ** 2) + np.exp(-((Y - 3.41) / 0.2) ** 2) + np.exp(-((Y - 3.95) / 0.17) ** 2))
R -= 0.85 * surco(X - (0.66 + 0.05 * (Y - 2.5)), 0.075) * frente * sv(Y, 1.2, 1.9) * (1 - sv(Y, 3.7, 4.1))   # borde del recto
R -= 0.55 * surco(Y - (4.28 - 0.85 * X), 0.085) * frente * (1 - sv(X, 0.75, 1.1)) * sv(X, 0.05, 0.2)          # arco de las costillas
R -= 0.9 * surco(Y - (4.36 + 0.22 * np.clip(X - 0.75, 0, 2) ** 2), 0.085) * frente * sv(X, 0.10, 0.3) * (1 - sv(X, 1.35, 1.65))  # bajo el pecho
R -= 0.8 * surco(X, 0.07) * frente * sv(Y, 4.2, 4.5) * (1 - sv(Y, 5.5, 5.9))                       # esternón
R -= 0.45 * np.cos((Y + 0.75 * X) * 2 * np.pi / 0.40) * tr * surco(X - 1.28, 0.20) * sv(Z, -0.1, 0.3) * sv(Y, 3.0, 3.3) * (1 - sv(Y, 4.1, 4.4))  # serratos
dl = np.abs((X - 1.18) * (0.72 - 1.95) - (Y - 1.95) * (0.42 - 1.18)) / np.hypot(0.72 - 1.95, 0.42 - 1.18)
R -= 0.8 * surco(dl, 0.08) * frente * sv(Y, 0.75, 0.95) * (1 - sv(Y, 1.8, 2.05))                   # la uve de la cadera
R -= 0.8 * surco(X, 0.08) * espalda * sv(Y, 1.6, 2.2) * (1 - sv(Y, 5.4, 6.0))                      # la columna
R += 0.4 * surco(X - 0.30, 0.17) * espalda * sv(Y, 1.8, 2.3) * (1 - sv(Y, 3.4, 4.0))
R -= 0.6 * surco(X - (0.62 + 0.28 * (5.5 - Y)), 0.09) * espalda * sv(Y, 4.0, 4.3) * (1 - sv(Y, 5.2, 5.6))     # omóplato
R -= 0.45 * surco(Y - (3.35 + 0.9 * (X - 0.4)), 0.11) * espalda * sv(X, 0.35, 0.5) * (1 - sv(X, 1.1, 1.4))   # dorsal
pier = sv(1.0 - Y, 0, 0.6) * sv(Z, 0.1, 0.45)
R -= 0.55 * surco(X - (1.50 + 0.04 * Y), 0.10) * pier * sv(Y, -2.4, -1.6) * (1 - sv(Y, -0.4, 0.5))  # cuádriceps
R -= 0.5 * surco(X - (1.02 + 0.16 * (-Y) * 0.25), 0.09) * pier * sv(Y, -2.7, -2.1) * (1 - sv(Y, -1.0, 0.0))
R -= 0.45 * surco(X - 1.62, 0.07) * sv(0.1 - Z, 0, 0.3) * sv(Y, -6.0, -5.0) * (1 - sv(Y, -4.0, -3.4))          # gemelos
# el deltoides y el bíceps: en el brazo, a lo largo
P3 = np.stack([X, Y, Z], -1); d = codo - hombro; ld = np.linalg.norm(d); u = d / ld
tb = ((P3 - hombro) @ u) / ld
lado = P3 - hombro - ((P3 - hombro) @ u)[..., None] * u
fr = lado[..., 2]                                        # hacia delante
ex = lado @ np.array([u[1] * -1, u[0], 0])               # hacia fuera
bra = sv(MK[..., 2], 0.5, 0.9) * (tb < 1.05)
R -= 0.7 * surco(tb - (0.40 + 0.12 * np.abs(fr)), 0.045) * bra * sv(ex, -0.05, 0.15)
R -= 0.6 * surco(fr, 0.06) * bra * sv(tb, 0.42, 0.5) * (1 - sv(tb, 0.85, 1.0))
R = ndimage.gaussian_filter(R, 1.6)
Image.fromarray(np.clip(128 + R * 92, 0, 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(os.path.join(DESTINO, "musculo.webp"), quality=88)
