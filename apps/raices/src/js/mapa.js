/*
 * Raíces — El mapa de los lugares, con las teselas de OpenStreetMap.
 *
 * Como el de las rutas de Ironrack, sin librerías: las imágenes de
 * OpenStreetMap (256 px cada una, en la proyección de Mercator) colocadas en
 * una caja, los lugares encima como puntos con su número, y acercar, alejar y
 * arrastrar. OpenStreetMap solo ve qué zona del mapa se pide, no tus datos.
 *
 * montar(caja, puntos, { alElegir, alTocar }): con alElegir, tocar el mapa
 * devuelve la latitud y la longitud de ese punto (para situar un lugar).
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});

  const TESELA = 256, MAX_Z = 18, MIN_Z = 2;
  const URL_TESELA = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  const aPx = (p, z) => {
    const n = TESELA * Math.pow(2, z), s = Math.sin((Math.max(-85, Math.min(85, p.lat)) * Math.PI) / 180);
    return [((p.lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
  };
  const dePx = (x, y, z) => {
    const n = TESELA * Math.pow(2, z);
    const lon = (x / n) * 360 - 180, m = Math.PI - (2 * Math.PI * y) / n;
    return { lat: (180 / Math.PI) * Math.atan(0.5 * (Math.exp(m) - Math.exp(-m))), lon };
  };

  // El zoom en el que caben todos los puntos, con margen (y no más de 12: una ciudad)
  function encajar(puntos, an, al) {
    if (!puntos.length) return { z: 4, ...centro0({ lat: 40.2, lon: -3.7 }, 4) };
    for (let z = puntos.length === 1 ? 11 : 12; z >= MIN_Z; z--) {
      const px = puntos.map((p) => aPx(p, z));
      const xs = px.map((q) => q[0]), ys = px.map((q) => q[1]);
      if (Math.max(...xs) - Math.min(...xs) <= an - 140 && Math.max(...ys) - Math.min(...ys) <= al - 120) {
        return { z, cx: (Math.max(...xs) + Math.min(...xs)) / 2 / Math.pow(2, z), cy: (Math.max(...ys) + Math.min(...ys)) / 2 / Math.pow(2, z) };
      }
    }
    return { z: MIN_Z, cx: 128, cy: 128 };
  }
  const centro0 = (p, z) => { const q = aPx(p, z); return { cx: q[0] / Math.pow(2, z), cy: q[1] / Math.pow(2, z) }; };

  // puntos: [{ lat, lon, n, nombre, clave }]
  function montar(caja, puntos, { alElegir = null, alTocar = null, elegido = null } = {}) {
    if (!caja) return null;
    caja.classList.add("mapa");
    if (alElegir) caja.classList.add("eligiendo");
    caja.innerHTML = `<div class="mapa-teselas"></div><div class="mapa-puntos"></div>
      <div class="mapa-botones"><button type="button" class="icono" data-z="1" aria-label="Acercar">+</button><button type="button" class="icono" data-z="-1" aria-label="Alejar">−</button></div>
      <a class="mapa-credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>`;
    const teselas = caja.querySelector(".mapa-teselas"), capa = caja.querySelector(".mapa-puntos");
    let an = caja.clientWidth || 320, al = caja.clientHeight || 260;
    let marca = elegido;
    let { z, cx, cy } = encajar(marca ? [marca] : puntos, an, al);

    function pintar() {
      an = caja.clientWidth || an; al = caja.clientHeight || al;
      const f = Math.pow(2, z), x0 = cx * f - an / 2, y0 = cy * f - al / 2, n = Math.pow(2, z);
      const html = [];
      for (let tx = Math.floor(x0 / TESELA); tx <= Math.floor((x0 + an) / TESELA); tx++) {
        for (let ty = Math.floor(y0 / TESELA); ty <= Math.floor((y0 + al) / TESELA); ty++) {
          if (ty < 0 || ty >= n) continue;
          const x = ((tx % n) + n) % n;
          html.push(`<img src="${URL_TESELA(z, x, ty)}" alt="" draggable="false" loading="lazy" style="left:${Math.round(tx * TESELA - x0)}px;top:${Math.round(ty * TESELA - y0)}px">`);
        }
      }
      teselas.innerHTML = html.join("");
      const esc = RZ.u.esc;
      capa.innerHTML = puntos.map((p) => {
        const q = aPx(p, z);
        return `<button type="button" class="mapa-punto" data-clave="${esc(p.clave || "")}" style="left:${(q[0] - x0).toFixed(1)}px;top:${(q[1] - y0).toFixed(1)}px"
          title="${esc(p.nombre)}" aria-label="${esc(p.nombre)}${p.n ? ", " + p.n : ""}">${p.n > 1 ? p.n : ""}</button>`;
      }).join("") + (marca ? (() => { const q = aPx(marca, z); return `<i class="mapa-marca" style="left:${(q[0] - x0).toFixed(1)}px;top:${(q[1] - y0).toFixed(1)}px"></i>`; })() : "");
      caja.querySelectorAll("[data-z]").forEach((b) => { b.disabled = +b.dataset.z > 0 ? z >= MAX_Z : z <= MIN_Z; });
    }
    function zoom(d) { z = Math.max(MIN_Z, Math.min(MAX_Z, z + d)); pintar(); }
    caja.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); zoom(+b.dataset.z); }));

    // Arrastrar para mover; tocar sin arrastrar, para elegir o abrir un punto
    let arr = null;
    caja.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest(".mapa-botones, a")) return;
      arr = { x: ev.clientX, y: ev.clientY, cx, cy, movido: false, punto: ev.target.closest(".mapa-punto") };
      try { caja.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
    });
    caja.addEventListener("pointermove", (ev) => {
      if (!arr) return;
      if (Math.abs(ev.clientX - arr.x) + Math.abs(ev.clientY - arr.y) > 5) arr.movido = true;
      if (!arr.movido) return;
      const f = Math.pow(2, z);
      cx = arr.cx - (ev.clientX - arr.x) / f; cy = arr.cy - (ev.clientY - arr.y) / f;
      pintar();
    });
    caja.addEventListener("pointerup", (ev) => {
      const a = arr; arr = null;
      if (!a || a.movido) return;
      if (a.punto && alTocar) return alTocar(a.punto.dataset.clave);
      if (alElegir) {
        const r = caja.getBoundingClientRect(), f = Math.pow(2, z);
        const p = dePx(cx * f - an / 2 + (ev.clientX - r.left), cy * f - al / 2 + (ev.clientY - r.top), z);
        marca = { lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5) };
        pintar();
        alElegir(marca);
      }
    });
    caja.addEventListener("pointercancel", () => { arr = null; });
    caja.addEventListener("wheel", (ev) => { if (!ev.ctrlKey && Math.abs(ev.deltaY) < 30) return; ev.preventDefault(); zoom(ev.deltaY < 0 ? 1 : -1); }, { passive: false });
    caja.addEventListener("dblclick", () => { if (!alElegir) zoom(1); });
    const ro = "ResizeObserver" in window ? new ResizeObserver(() => pintar()) : null;
    if (ro) ro.observe(caja);
    pintar();
    return {
      destruir: () => { if (ro) ro.disconnect(); },
      ir: (p) => { marca = p; z = Math.max(z, 10); ({ cx, cy } = centro0(p, z)); pintar(); },
    };
  }

  RZ.mapa = { montar };
})();
