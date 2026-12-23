#!/usr/bin/env python3
"""
SweetSuite — servidor de DESARROLLO.

Sirve SweetSuite en http://localhost:4500 y hace de GitHub para ella, sin salir
de este ordenador (adaptado del de Solvento):

  /__dev/api/repos/<owner>/<repo>                   el repositorio: si el token llega
  /__dev/api/repos/<owner>/<repo>/contents/<ruta>  como la API de contenidos (GET, PUT y DELETE)
  /__dev/raw/<owner>/<repo>/<rama>/<ruta>           como raw.githubusercontent
  /__dev/publico/solvento/<archivo>                 prices.json y tickers.json de
                                                    ../solvento, solo para leer
  /peerjs                                           un WebSocket que imita la señalización
                                                    de PeerJS (0.peerjs.com) para Taberna

Los repositorios son carpetas de dev-data/ (que git ignora), todos privados:
  solvento-data-dev, ironrack-data-dev,
  agora-data-dev                          los de SweetSuite

Imita lo que importa de GitHub: sin token no se lee nada de un repositorio
privado (404), el sha de git, y los 401, 409 y 422 de una escritura mal hecha.
Un token con forma de real (ghp_…, github_pat_…) se rechaza: aquí vale «dev».

  python3 tools/dev/servidor.py               arranca en 127.0.0.1:4500
  python3 tools/dev/servidor.py --red         también desde la wifi (iPhone)
  python3 tools/dev/servidor.py --reiniciar   borra dev-data/ y empieza de cero
"""
import argparse
import base64
import hashlib
import json
import os
import posixpath
import shutil
import socket
import struct
import sys
import threading
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATOS = os.path.join(RAIZ, "dev-data")
SOLVENTO = os.path.abspath(os.path.join(RAIZ, "..", "solvento"))
PUERTO = 4500
LIMITE_API = 1024 * 1024

CUENTAS = None     # otra lista de cuentas en vez de cuentas.json (--cuentas)
PERMITIDOS = {"/", "/index.html", "/manifest.json", "/sw.js", "/cuentas.json", "/version.json"}
PREFIJOS = ("/src/", "/img/", "/apps/")
PUBLICOS = {"prices.json", "tickers.json"}
TOKENS_REALES = ("github_pat_", "ghp_", "gho_", "ghs_", "ghu_", "ghr_")


def crear_repositorios():
    """Una carpeta por repositorio, vacía."""
    for repo in ("solvento-data-dev", "ironrack-data-dev", "taberna-data-dev", "polilingo-data-dev", "raices-data-dev", "ecom-data-dev", "solvento-dev", "sweetsuite-dev", "sweetsuite-admin-dev"):
        os.makedirs(os.path.join(DATOS, repo), exist_ok=True)


# ── Rutas dentro de dev-data, sin escaparse ──
def ruta_datos(repo, ruta):
    if ".." in str(ruta).replace("\\", "/").split("/"):
        raise ValueError("ruta no válida")
    limpia = posixpath.normpath("/" + ruta).lstrip("/")
    if not limpia or not repo or "/" in repo or repo.startswith(".") or not repo.lower().endswith("-dev"):
        raise ValueError("ruta no válida")
    final = os.path.abspath(os.path.join(DATOS, repo, limpia))
    if not final.startswith(os.path.abspath(DATOS) + os.sep):
        raise ValueError("ruta fuera de dev-data")
    return final


def sha_git(datos):
    return hashlib.sha1(b"blob %d\0" % len(datos) + datos).hexdigest()


def apuntar(repo, ruta, mensaje, n):
    with open(os.path.join(DATOS, ".historial.log"), "a", encoding="utf-8") as f:
        f.write(f"{datetime.now(timezone.utc).isoformat(timespec='seconds')}  {repo}/{ruta}  {n} bytes  {mensaje}\n")


# ── La señalización de PeerJS, de mentira (para las invitaciones de Taberna) ──
# Como 0.peerjs.com: cada uno se apunta con su nombre, recibe OPEN y lo que le
# manden los demás (con «src»); si el destino no está, al rato EXPIRE. Cierra
# a quien mande una oferta sin SDP (el de verdad también lo hace).
GUID_WS = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
PARES = {}               # nombre -> (token, enviar)
PARES_CERROJO = threading.Lock()


def ws_marco(texto, codigo=1):
    datos = texto.encode("utf-8") if isinstance(texto, str) else texto
    n = len(datos)
    cab = bytes([0x80 | codigo])
    if n < 126:
        cab += bytes([n])
    elif n < 65536:
        cab += bytes([126]) + struct.pack(">H", n)
    else:
        cab += bytes([127]) + struct.pack(">Q", n)
    return cab + datos


def ws_leer(r):
    """Un mensaje entero (junta los fragmentos): (código, datos) o None si se corta."""
    trozos, codigo = [], None
    while True:
        cab = r.read(2)
        if len(cab) < 2:
            return None
        fin, op, enmasc, n = cab[0] & 0x80, cab[0] & 0x0F, cab[1] & 0x80, cab[1] & 0x7F
        if n == 126:
            n = struct.unpack(">H", r.read(2))[0]
        elif n == 127:
            n = struct.unpack(">Q", r.read(8))[0]
        if n > 8 * 1024 * 1024:
            return None
        mascara = r.read(4) if enmasc else b""
        datos = bytearray(r.read(n))
        if enmasc:
            for i in range(len(datos)):
                datos[i] ^= mascara[i % 4]
        if op >= 8:                       # control: close, ping, pong
            return op, bytes(datos)
        if op:
            codigo = op
        trozos.append(bytes(datos))
        if fin:
            return codigo, b"".join(trozos)


def senal_valida(m):
    p = m.get("payload") or {}
    if m.get("type") in ("OFFER", "ANSWER"):
        sdp = p.get("sdp") if isinstance(p, dict) else None
        return isinstance(sdp, dict) and str(sdp.get("sdp", "")).startswith("v=0") and bool(p.get("connectionId"))
    if m.get("type") == "CANDIDATE":
        c = p.get("candidate") if isinstance(p, dict) else None
        return isinstance(c, dict) and isinstance(c.get("candidate"), str)
    return m.get("type") in ("LEAVE", "HEARTBEAT")


def senal_mandar(m, origen, enviar_origen, intento=0):
    with PARES_CERROJO:
        destino = PARES.get(m.get("dst"))
    if destino:
        try:
            destino[1](json.dumps(m))
        except OSError:
            pass
    elif intento == 0:
        threading.Timer(2.5, senal_mandar, (m, origen, enviar_origen, 1)).start()
    else:
        try:
            enviar_origen(json.dumps({"type": "EXPIRE", "src": m.get("dst"), "dst": origen}))
        except OSError:
            pass


class Manejador(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=RAIZ, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("  %s\n" % (fmt % args))

    def _json(self, codigo, obj):
        cuerpo = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def _bytes(self, codigo, datos, tipo="text/plain; charset=utf-8"):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)

    def _token(self):
        t = (self.headers.get("Authorization") or "")
        for p in ("Bearer ", "token "):
            t = t.replace(p, "")
        return t.strip()

    def _token_valido(self):
        t = self._token()
        return bool(t) and t != "malo" and not t.startswith(TOKENS_REALES)

    def _api(self):
        partes = unquote(urlparse(self.path).path).split("/")
        if len(partes) < 8 or partes[3] != "repos" or partes[6] != "contents":
            return None
        return partes[5], "/".join(partes[7:])

    def _senal(self):
        q = parse_qs(urlparse(self.path).query)
        nombre, token = (q.get("id") or [""])[0], (q.get("token") or [""])[0]
        clave = self.headers.get("Sec-WebSocket-Key", "")
        if (q.get("key") or [""])[0] != "peerjs" or not nombre or not clave or len(nombre) > 64:
            return self._bytes(400, b"400")
        acepta = base64.b64encode(hashlib.sha1((clave + GUID_WS).encode()).digest()).decode()
        self.send_response(101)
        self.send_header("Upgrade", "websocket")
        self.send_header("Connection", "Upgrade")
        self.send_header("Sec-WebSocket-Accept", acepta)
        super().end_headers()
        self.close_connection = True
        cerrojo = threading.Lock()

        def enviar(texto, codigo=1):
            with cerrojo:
                self.wfile.write(ws_marco(texto, codigo))
                self.wfile.flush()

        with PARES_CERROJO:
            ya = PARES.get(nombre)
            libre = not ya or ya[0] == token
            if libre:
                PARES[nombre] = (token, enviar)
        if not libre:
            enviar(json.dumps({"type": "ID-TAKEN", "payload": {"msg": "ID is taken"}}))
            enviar(struct.pack(">H", 1000), 8)
            return
        try:
            enviar(json.dumps({"type": "OPEN"}))
            while True:
                r = ws_leer(self.rfile)
                if not r or r[0] == 8:
                    break
                if r[0] == 9:
                    enviar(r[1], 10)
                    continue
                if r[0] != 1:
                    continue
                try:
                    m = json.loads(r[1])
                except ValueError:
                    break
                if not isinstance(m, dict) or not senal_valida(m):
                    enviar(struct.pack(">H", 1000), 8)
                    break
                if m["type"] == "HEARTBEAT":
                    continue
                m["src"] = nombre
                senal_mandar(m, nombre, enviar)
        except (OSError, ValueError):
            pass
        finally:
            with PARES_CERROJO:
                if PARES.get(nombre, (None, None))[1] is enviar:
                    del PARES[nombre]

    def do_GET(self):
        p = unquote(urlparse(self.path).path)
        if p == "/peerjs" and (self.headers.get("Upgrade") or "").lower() == "websocket":
            return self._senal()
        if p.startswith("/__dev/publico/solvento/"):
            nombre = p.rsplit("/", 1)[-1]
            f = os.path.join(SOLVENTO, nombre)
            if nombre not in PUBLICOS or not os.path.isfile(f):
                return self._bytes(404, b"404: Not Found")
            return self._bytes(200, open(f, "rb").read(), "application/json; charset=utf-8")
        if p.startswith("/__dev/api/"):
            partes = p.split("/")
            if len(partes) == 6 and partes[3] == "repos":
                repo = partes[5]
                if not self._token_valido():
                    return self._json(404 if self._token() != "malo" else 401, {"message": "Not Found"})
                return self._json(200, {"name": repo, "full_name": f"{partes[4]}/{repo}", "private": True,
                                        "permissions": {"pull": True, "push": True}})
            dest = self._api()
            if not dest:
                return self._json(404, {"message": "Not Found"})
            repo, ruta = dest
            if self._token() == "malo":
                return self._json(401, {"message": "Bad credentials"})
            if not self._token_valido():
                return self._json(404, {"message": "Not Found"})
            try:
                f = ruta_datos(repo, ruta)
            except ValueError:
                return self._json(400, {"message": "ruta no válida"})
            if not os.path.isfile(f):
                return self._json(404, {"message": "Not Found"})
            datos = open(f, "rb").read()
            if "application/vnd.github.raw" in (self.headers.get("Accept") or ""):
                return self._bytes(200, datos, "application/octet-stream")
            grande = len(datos) > LIMITE_API
            return self._json(200, {"name": os.path.basename(f), "path": ruta, "sha": sha_git(datos),
                                    "size": len(datos), "encoding": "none" if grande else "base64",
                                    "content": "" if grande else base64.b64encode(datos).decode()})
        if p.startswith("/__dev/raw/"):
            partes = p.split("/")
            if len(partes) < 7:
                return self._bytes(404, b"404: Not Found")
            try:
                f = ruta_datos(partes[4], "/".join(partes[6:]))
            except ValueError:
                return self._bytes(404, b"404: Not Found")
            # Los repositorios de las apps (solvento-dev, sweetsuite-dev) son públicos, como los de verdad
            if partes[4].lower() not in ("solvento-dev", "sweetsuite-dev") and not self._token_valido():
                return self._bytes(404, b"404: Not Found")
            if not os.path.isfile(f):
                return self._bytes(404, b"404: Not Found")
            return self._bytes(200, open(f, "rb").read())
        if p == "/cuentas.json" and CUENTAS:
            return self._bytes(200, open(CUENTAS, "rb").read(), "application/json; charset=utf-8")
        if p in PERMITIDOS or p.startswith(PREFIJOS):
            if ".." in p.split("/") or "/tools/" in p:
                return self._bytes(404, b"404: Not Found")
            return super().do_GET()
        return self._bytes(404, b"404: Not Found")

    def do_HEAD(self):
        return self.do_GET()

    def do_PUT(self):
        p = unquote(urlparse(self.path).path)
        if not p.startswith("/__dev/api/"):
            return self._json(405, {"message": "Method Not Allowed"})
        dest = self._api()
        if not dest:
            return self._json(404, {"message": "Not Found"})
        repo, ruta = dest
        if not self._token():
            return self._json(401, {"message": "Requires authentication"})
        if not self._token_valido():
            return self._json(401 if self._token() == "malo" else 403, {"message": "En desarrollo vale el token «dev», no uno real."})
        try:
            f = ruta_datos(repo, ruta)
            largo = int(self.headers.get("Content-Length") or 0)
            cuerpo = json.loads(self.rfile.read(largo) or b"{}")
            nuevo = base64.b64decode(cuerpo.get("content", ""))
        except (ValueError, json.JSONDecodeError):
            return self._json(400, {"message": "petición no válida"})
        existe = os.path.isfile(f)
        if existe:
            actual = sha_git(open(f, "rb").read())
            if not cuerpo.get("sha"):
                return self._json(422, {"message": "\"sha\" wasn't supplied."})
            if cuerpo["sha"] != actual:
                return self._json(409, {"message": f"{ruta} does not match {cuerpo['sha']}"})
        os.makedirs(os.path.dirname(f), exist_ok=True)
        tmp = f + ".tmp"
        with open(tmp, "wb") as out:
            out.write(nuevo)
        os.replace(tmp, f)
        apuntar(repo, ruta, cuerpo.get("message", ""), len(nuevo))
        return self._json(200 if existe else 201, {
            "content": {"name": os.path.basename(f), "path": ruta, "sha": sha_git(nuevo)},
            "commit": {"message": cuerpo.get("message", "")},
        })

    def do_DELETE(self):
        p = unquote(urlparse(self.path).path)
        if not p.startswith("/__dev/api/"):
            return self._json(405, {"message": "Method Not Allowed"})
        dest = self._api()
        if not dest:
            return self._json(404, {"message": "Not Found"})
        repo, ruta = dest
        if not self._token():
            return self._json(401, {"message": "Requires authentication"})
        if not self._token_valido():
            return self._json(401 if self._token() == "malo" else 403, {"message": "En desarrollo vale el token «dev», no uno real."})
        try:
            f = ruta_datos(repo, ruta)
            largo = int(self.headers.get("Content-Length") or 0)
            cuerpo = json.loads(self.rfile.read(largo) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self._json(400, {"message": "petición no válida"})
        if not os.path.isfile(f):
            return self._json(404, {"message": "Not Found"})
        if cuerpo.get("sha") != sha_git(open(f, "rb").read()):
            return self._json(409, {"message": f"{ruta} does not match {cuerpo.get('sha')}"})
        os.remove(f)
        apuntar(repo, ruta, cuerpo.get("message", ""), 0)
        return self._json(200, {"content": None, "commit": {"message": cuerpo.get("message", "")}})


def main():
    ap = argparse.ArgumentParser(description="Servidor de desarrollo de SweetSuite")
    ap.add_argument("--red", action="store_true", help="escuchar también en la wifi (para el iPhone)")
    ap.add_argument("--puerto", type=int, default=PUERTO)
    ap.add_argument("--reiniciar", action="store_true", help="borrar dev-data/ y empezar de cero")
    ap.add_argument("--datos", help="otra carpeta en vez de dev-data/ (las pruebas automáticas usan una propia)")
    ap.add_argument("--cuentas", help="otra lista de cuentas en vez de cuentas.json (las pruebas automáticas usan la suya)")
    args = ap.parse_args()

    global DATOS, CUENTAS
    if args.cuentas:
        CUENTAS = os.path.abspath(args.cuentas)
    if args.datos:
        DATOS = os.path.abspath(args.datos)

    if args.reiniciar and os.path.isdir(DATOS):
        shutil.rmtree(DATOS)
    os.makedirs(DATOS, exist_ok=True)
    crear_repositorios()

    host = "0.0.0.0" if args.red else "127.0.0.1"
    srv = ThreadingHTTPServer((host, args.puerto), Manejador)
    print(f"SweetSuite · DESARROLLO en http://localhost:{args.puerto}" + ("  (también en la wifi)" if args.red else ""))
    print(f"  datos: {DATOS}")
    print("  token de GitHub para probar: «dev» (y «malo» para probar uno que no vale)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
