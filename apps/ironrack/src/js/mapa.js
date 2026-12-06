/*
 * Ironrack — El mapa de una ruta, con las teselas de OpenStreetMap.
 *
 * Hecho aquí, sin librerías: las imágenes de OpenStreetMap (256 px cada una,
 * en la proyección de Mercator) colocadas en una caja, la ruta encima en SVG,
 * y acercar, alejar y arrastrar. OpenStreetMap ve qué zona del mapa se pide
 * (no la ruta ni tus datos), y pide que se diga de dónde sale el mapa.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});

  const TESELA = 256, MAX_Z = 18, MIN_Z = 2;
  const URL_TESELA = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  const aPx = (p, z) => {
    const n = TESELA * Math.pow(2, z), s = Math.sin((p.lat * Math.PI) / 180);
    return [((p.lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
  };

  // El zoom en el que la ruta cabe en la caja, con margen
  function encajar(puntos, an, al) {
    for (let z = 17; z >= MIN_Z; z--) {
      const px = puntos.map((p) => aPx(p, z));
      const xs = px.map((q) => q[0]), ys = px.map((q) => q[1]);
      if (Math.max(...xs) - Math.min(...xs) <= an - 48 && Math.max(...ys) - Math.min(...ys) <= al - 48) {
        return { z, cx: (Math.max(...xs) + Math.min(...xs)) / 2 / Math.pow(2, z), cy: (Math.max(...ys) + Math.min(...ys)) / 2 / Math.pow(2, z) };
      }
    }
    return { z: MIN_Z, cx: 128, cy: 128 };
  }

  // Monta el mapa en «caja» (un div vacío con alto). Devuelve { destruir }.
  function montar(caja, puntos) {
    if (!caja || puntos.length < 2) return null;
    caja.classList.add("mapa");
    caja.innerHTML = `<div class="mapa-teselas"></div><svg class="mapa-ruta" aria-hidden="true"></svg>
      <div class="mapa-botones"><button type="button" class="icono" data-z="1" aria-label="Acercar">+</button><button type="button" class="icono" data-z="-1" aria-label="Alejar">−</button></div>
      <a class="mapa-credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>`;
    const teselas = caja.querySelector(".mapa-teselas"), svg = caja.querySelector("svg");
    let an = caja.clientWidth || 320, al = caja.clientHeight || 260;
    // El centro se guarda a zoom 0 (en px de la tesela 0), para cambiar de zoom sin perderlo
    let { z, cx, cy } = encajar(puntos, an, al);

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
      const px = puntos.map((p) => { const q = aPx(p, z); return [(q[0] - x0).toFixed(1), (q[1] - y0).toFixed(1)]; });
      const ini = px[0], fin = px[px.length - 1];
      svg.setAttribute("viewBox", `0 0 ${an} ${al}`);
      svg.innerHTML = `<polyline points="${px.map((q) => q.join(",")).join(" ")}" class="ruta-sombra"/>
        <polyline points="${px.map((q) => q.join(",")).join(" ")}" class="ruta-linea"/>
        <circle cx="${ini[0]}" cy="${ini[1]}" r="6" class="ruta-inicio"/><circle cx="${fin[0]}" cy="${fin[1]}" r="6" class="ruta-fin"/>`;
      caja.querySelectorAll("[data-z]").forEach((b) => { b.disabled = +b.dataset.z > 0 ? z >= MAX_Z : z <= MIN_Z; });
    }
    function zoom(d) { z = Math.max(MIN_Z, Math.min(MAX_Z, z + d)); pintar(); }
    caja.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); zoom(+b.dataset.z); }));

    // Arrastrar para mover
    let arr = null;
    caja.addEventListener("pointerdown", (ev) => {
      if (ev.target.closest("button, a")) return;
      arr = { x: ev.clientX, y: ev.clientY, cx, cy };
      try { caja.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
    });
    caja.addEventListener("pointermove", (ev) => {
      if (!arr) return;
      const f = Math.pow(2, z);
      cx = arr.cx - (ev.clientX - arr.x) / f; cy = arr.cy - (ev.clientY - arr.y) / f;
      pintar();
    });
    ["pointerup", "pointercancel"].forEach((n) => caja.addEventListener(n, () => { arr = null; }));
    caja.addEventListener("dblclick", () => zoom(1));
    const ro = "ResizeObserver" in window ? new ResizeObserver(() => pintar()) : null;
    if (ro) ro.observe(caja);
    pintar();
    return { destruir: () => { if (ro) ro.disconnect(); } };
  }

  // Una miniatura de la ruta, sin mapa, para las listas
  function miniatura(puntos, an = 64, al = 64) {
    if (!puntos || puntos.length < 2) return "";
    const px = puntos.map((p) => aPx(p, 16)), xs = px.map((q) => q[0]), ys = px.map((q) => q[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
    const k = Math.min((an - 8) / w, (al - 8) / h), dx = (an - w * k) / 2, dy = (al - h * k) / 2;
    const paso = Math.max(1, Math.floor(px.length / 150));
    const pts = px.filter((_, i) => i % paso === 0 || i === px.length - 1).map((q) => ((q[0] - x0) * k + dx).toFixed(1) + "," + ((q[1] - y0) * k + dy).toFixed(1)).join(" ");
    return `<svg class="mini-ruta" viewBox="0 0 ${an} ${al}" aria-hidden="true"><polyline points="${pts}"/></svg>`;
  }

  IR.mapa = { montar, miniatura };
})();
