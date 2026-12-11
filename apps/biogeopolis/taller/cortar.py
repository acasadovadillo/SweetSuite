"""Biogeópolis — Junta los trozos pintados y corta las teselas de cada nivel."""
import os
import sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
origen, destino, an, al, niveles, lado = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:7])
mapa = Image.new("RGB", (an, al))
for f in os.listdir(origen):
    x, y = map(int, f[:-4].split("_"))
    mapa.paste(Image.open(os.path.join(origen, f)).convert("RGB"), (x, y))
total = 0
for k in range(niveles):
    if k:
        mapa = mapa.resize(((mapa.width + 1) // 2, (mapa.height + 1) // 2), Image.LANCZOS)
    d = os.path.join(destino, str(k))
    os.makedirs(d)
    for ty in range(0, mapa.height, lado):
        for tx in range(0, mapa.width, lado):
            r = os.path.join(d, f"{tx // lado}_{ty // lado}.jpg")
            mapa.crop((tx, ty, min(tx + lado, mapa.width), min(ty + lado, mapa.height))).save(r, quality=80, optimize=True, progressive=True)
            total += os.path.getsize(r)
    print("Nivel", k, mapa.size)
print("Teselas:", round(total / 1e6, 1), "MB")
