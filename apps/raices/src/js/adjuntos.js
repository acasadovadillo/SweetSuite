/*
 * Raíces — Las fotos y los documentos escaneados.
 *
 * No caben en el documento (lo harían enorme y lento de subir), así que van
 * aparte, cada uno en su archivo cifrado:
 *
 *   - En este dispositivo, en IndexedDB (localStorage se queda corto).
 *   - En GitHub, en Raices-Data/adjuntos/<usuario>/<id>.enc, al subir.
 *
 * El documento solo lleva la ficha de cada uno ({ id, nombre, tipo, tam }).
 * Se suben antes que el documento que los nombra, y se bajan la primera vez
 * que hacen falta en otro dispositivo. Lo que falta por subir o por borrar
 * se apunta aquí (sweetsuite_raices_adjuntos_<usuario>).
 *
 * Las fotos se reducen antes de guardarlas (640 px; los documentos, 2000 px):
 * una foto del móvil pasa de 4 MB a unos 100 KB.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const BD = "sweetsuite_raices", TABLA = "adjuntos";
  const MAX_BYTES = 12 * 1024 * 1024;

  let bdP = null;
  function bd() {
    if (!bdP) bdP = new Promise((ok) => {
      try {
        if (!window.indexedDB) return ok(null);
        const p = indexedDB.open(BD, 1);
        p.onupgradeneeded = () => p.result.createObjectStore(TABLA);
        p.onsuccess = () => ok(p.result);
        p.onerror = () => ok(null);
      } catch (e) { ok(null); }
    });
    return bdP;
  }
  async function op(modo, fn) {
    const b = await bd();
    if (!b) return null;
    return new Promise((ok, ko) => {
      const t = b.transaction(TABLA, modo), r = fn(t.objectStore(TABLA));
      t.oncomplete = () => ok(r && r.result);
      t.onerror = () => ko(t.error);
    });
  }

  const S = () => RZ.almacen.S;
  const clave = (id) => S().usuario + ":" + id;
  const kPend = () => "sweetsuite_raices_adjuntos_" + S().usuario;
  function pend() {
    try { const l = JSON.parse(localStorage.getItem(kPend())); if (l && Array.isArray(l.subir) && Array.isArray(l.borrar)) return l; } catch (e) { /* vacía */ }
    return { subir: [], borrar: [] };
  }
  function ponPend(l) {
    try { if (!l.subir.length && !l.borrar.length) localStorage.removeItem(kPend()); else localStorage.setItem(kPend(), JSON.stringify(l)); } catch (e) { /* lleno */ }
  }
  const hayPendientes = () => { if (!S().usuario) return false; const l = pend(); return !!(l.subir.length || l.borrar.length); };

  const urls = new Map();       // id → URL del blob, mientras la app está abierta
  const bajando = new Map();    // id → promesa

  // Una imagen, más pequeña y en JPEG; lo demás, tal cual
  async function preparar(archivo, max) {
    if (!/^image\//.test(archivo.type) || archivo.type === "image/gif" || archivo.type === "image/svg+xml") {
      return { bytes: new Uint8Array(await archivo.arrayBuffer()), tipo: archivo.type || "application/octet-stream" };
    }
    try {
      const img = await createImageBitmap(archivo);
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
      if (blob) return { bytes: new Uint8Array(await blob.arrayBuffer()), tipo: "image/jpeg" };
    } catch (e) { /* no se puede leer como imagen: se guarda tal cual */ }
    return { bytes: new Uint8Array(await archivo.arrayBuffer()), tipo: archivo.type || "application/octet-stream" };
  }

  // Guarda un archivo nuevo: cifrado aquí y apuntado para subir. Devuelve su ficha.
  async function anadir(archivo, { foto = false } = {}) {
    const { bytes, tipo } = await preparar(archivo, foto ? 640 : 2000);
    if (bytes.byteLength > MAX_BYTES) throw new Error("El archivo es demasiado grande (máximo 12 MB)");
    const id = RZ.u.uid();
    const blob = await S().cripto.cifrarBytes(bytes);
    await op("readwrite", (t) => t.put(JSON.stringify(blob), clave(id)));
    const l = pend(); l.subir.push(id); ponPend(l);
    urls.set(id, URL.createObjectURL(new Blob([bytes], { type: tipo })));
    const nombre = (archivo.name || "archivo").replace(/\.(heic|heif|png|webp)$/i, tipo === "image/jpeg" ? ".jpg" : "$&");
    const ficha = { id, nombre, tipo, tam: bytes.byteLength };
    RZ.almacen.anadir("adjuntos", ficha, { render: false });
    return ficha;
  }

  function quitar(id) {
    if (!id) return;
    const l = pend();
    if (l.subir.includes(id)) l.subir = l.subir.filter((x) => x !== id); else if (!l.borrar.includes(id)) l.borrar.push(id);
    ponPend(l);
    op("readwrite", (t) => t.delete(clave(id))).catch(() => {});
    if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
    RZ.almacen.borrar("adjuntos", id, { render: false });
  }

  const ficha = (id) => (S().doc ? S().doc.adjuntos.find((a) => a.id === id) : null);

  // El archivo (Blob), de aquí o, si no está, de GitHub
  async function obtener(id) {
    const f = ficha(id);
    let texto = await op("readonly", (t) => t.get(clave(id))).catch(() => null);
    if (!texto) {
      if (!S().token) return null;
      if (!bajando.has(id)) bajando.set(id, RZ.github.leer(S().token, RZ.github.rutaAdjunto(S().usuario, id)).finally(() => bajando.delete(id)));
      const r = await bajando.get(id);
      if (!r) return null;
      texto = r.texto;
      await op("readwrite", (t) => t.put(texto, clave(id))).catch(() => {});
    }
    const bytes = await RZ.almacen.descifrarBytes(JSON.parse(texto));
    return new Blob([bytes], { type: (f && f.tipo) || "application/octet-stream" });
  }
  async function url(id) {
    if (!id) return null;
    if (urls.has(id)) return urls.get(id);
    const b = await obtener(id).catch(() => null);
    if (!b) return null;
    const u = URL.createObjectURL(b);
    urls.set(id, u);
    return u;
  }

  // Las <img data-adjunto="id"> de un trozo de página, con su imagen
  function pintar(raiz) {
    (raiz || document).querySelectorAll("img[data-adjunto]:not([src])").forEach(async (img) => {
      const u = await url(img.dataset.adjunto);
      if (u && img.isConnected) { img.src = u; img.classList.add("lista"); }
      else if (img.isConnected) img.closest(".foto")?.classList.add("sin-foto");
    });
  }

  // Abrir un documento (un PDF, una imagen grande…) en otra pestaña
  async function abrir(id) {
    const u = await url(id);
    if (!u) throw new Error(S().token ? "No se encuentra el archivo" : "El archivo está en otro dispositivo: pega tu token para traerlo");
    const a = document.createElement("a");
    a.href = u; a.target = "_blank"; a.rel = "noopener";
    const f = ficha(id);
    if (f && !/^(image\/|application\/pdf)/.test(f.tipo)) a.download = f.nombre;
    a.click();
  }

  // Antes de subir el documento: los adjuntos nuevos arriba y los quitados fuera
  async function subirPendientes() {
    if (!S().token) return;
    const G = RZ.github, l = pend();
    for (const id of l.subir.slice()) {
      const texto = await op("readonly", (t) => t.get(clave(id))).catch(() => null);
      if (texto) {
        const r = G.rutaAdjunto(S().usuario, id);
        try { await G.escribir(S().token, r, texto, null, "Raíces: adjunto"); }
        catch (e) {
          if (e.code !== "CONFLICT") throw e;
          await G.escribir(S().token, r, texto, await G.leerSha(S().token, r), "Raíces: adjunto");
        }
      }
      const a = pend(); a.subir = a.subir.filter((x) => x !== id); ponPend(a);
    }
    for (const id of l.borrar.slice()) {
      await G.borrar(S().token, G.rutaAdjunto(S().usuario, id), "Raíces: quitar adjunto");
      const a = pend(); a.borrar = a.borrar.filter((x) => x !== id); ponPend(a);
    }
  }

  const tamano = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

  RZ.adjuntos = { anadir, quitar, ficha, obtener, url, pintar, abrir, subirPendientes, hayPendientes, tamano };
})();
