/*
 * Odisea — Piezas de interfaz compartidas: la hoja que sube desde abajo
 * (menús, confirmaciones, formularios) y los avisos breves. Las acciones de toda la app se declaran en OD.acc y se disparan
 * por delegación con data-a="nombre" (clic) y data-on="nombre" (teclear).
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  const { esc } = OD.u;
  OD.acc = OD.acc || {};
  OD.vistas = OD.vistas || {};

  const $ = (s, r) => (r || document).querySelector(s);

  // ── Hoja inferior ──
  let alCerrar = null, veces = 0;
  function hoja(html, { onCerrar } = {}) {
    if (alCerrar) { const f = alCerrar; alCerrar = null; f(); }
    const h = $("#hoja");
    h.innerHTML = '<div class="hoja-asa"></div>' + html;
    $("#velo").hidden = false;
    h.hidden = false;
    // Se abre en el fotograma siguiente (para la animación), salvo que ya se haya cerrado
    const vez = ++veces;
    requestAnimationFrame(() => { if (vez === veces) { h.classList.add("abierta"); $("#velo").classList.add("abierto"); } });
    alCerrar = onCerrar || null;
    return h;
  }
  function cerrarHoja() {
    veces++;
    const h = $("#hoja");
    h.classList.remove("abierta");
    $("#velo").classList.remove("abierto");
    setTimeout(() => { if (!h.classList.contains("abierta")) { h.hidden = true; $("#velo").hidden = true; h.innerHTML = ""; } }, 200);
    if (alCerrar) { const f = alCerrar; alCerrar = null; f(); }
  }

  function confirmar(texto, { detalle = "", si = "Aceptar", no = "Cancelar", peligro = false } = {}) {
    return new Promise((ok) => {
      let respondido = false;
      const fin = (v) => { if (!respondido) { respondido = true; ok(v); } };
      hoja(`<h3>${esc(texto)}</h3>${detalle ? `<p class="suave">${esc(detalle)}</p>` : ""}
        <div class="botones">
          <button class="btn" data-a="_no">${esc(no)}</button>
          <button class="btn ${peligro ? "peligro" : "primario"}" data-a="_si">${esc(si)}</button>
        </div>`, { onCerrar: () => fin(false) });
      OD.acc._si = () => { fin(true); cerrarHoja(); };
      OD.acc._no = () => cerrarHoja();
    });
  }

  // Menú de opciones: [{ texto, fn, peligro }]
  function menu(titulo, opciones) {
    hoja(`<h3>${esc(titulo)}</h3><div class="menu">${opciones.map((o, i) =>
      `<button class="opcion ${o.peligro ? "peligro" : ""}" data-a="_menu" data-i="${i}">${esc(o.texto)}</button>`).join("")}</div>`);
    OD.acc._menu = (el) => { cerrarHoja(); opciones[+el.dataset.i].fn(); };
  }

  let tAviso = null;
  // El mismo aviso que Solvento: arriba, con un punto del color que se pida
  // (el del acento si no se pide ninguno) y tres segundos.
  function aviso(texto, color) {
    const a = $("#aviso");
    a.textContent = texto;
    a.style.setProperty("--punto", color || "var(--acento)");
    a.hidden = false;
    a.classList.add("visible");
    clearTimeout(tAviso);
    tAviso = setTimeout(() => { a.classList.remove("visible"); setTimeout(() => { a.hidden = true; }, 250); }, 3000);
  }

  // ── Delegación de eventos ──
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-a]");
    if (!el || el.disabled) return;
    const fn = OD.acc[el.dataset.a];
    if (!fn) return;
    ev.preventDefault();
    fn(el, ev);
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target.closest("[data-on]");
    if (el && OD.acc[el.dataset.on]) OD.acc[el.dataset.on](el, ev);
  });
  document.addEventListener("change", (ev) => {
    const el = ev.target.closest("[data-cambio]");
    if (el && OD.acc[el.dataset.cambio]) OD.acc[el.dataset.cambio](el, ev);
  });
  OD.acc._cerrarVelo = () => cerrarHoja();
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("#hoja").hidden) cerrarHoja(); });

  // ── Gráfica de línea en SVG ──
  // El SVG se estira al ancho de la tarjeta, y con él sus textos: en pantalla
  // ancha se dibuja con más anchura interna para que los ejes no salgan enormes.
  const anchoGrafica = () => (window.innerWidth >= 700 ? 680 : 340);

  // puntos: [{ x: tiempo, y: valor }]
  function grafica(puntos, { unidad = "kg", alto = 180 } = {}) {
    if (!puntos.length) return '<p class="vacio">Sin datos todavía.</p>';
    const W = anchoGrafica(), H = W > 340 ? Math.round(alto * 1.25) : alto, izq = 38, der = 10, arr = 12, abj = 24;
    const xs = puntos.map((p) => p.x), ys = puntos.map((p) => p.y);
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (x0 === x1) { x0 -= 86400000; x1 += 86400000; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const marg = (y1 - y0) * 0.15 || Math.max(1, y1 * 0.1);
    y0 = Math.max(0, y0 - marg); y1 += marg;
    const px = (x) => izq + ((x - x0) / (x1 - x0)) * (W - izq - der);
    const py = (y) => arr + (1 - (y - y0) / (y1 - y0)) * (H - arr - abj);
    const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
    const linea = puntos.map((p, i) => (i ? "L" : "M") + px(p.x).toFixed(1) + " " + py(p.y).toFixed(1)).join(" ");
    const area = linea + ` L${px(puntos[puntos.length - 1].x).toFixed(1)} ${H - abj} L${px(puntos[0].x).toFixed(1)} ${H - abj} Z`;
    const ult = puntos[puntos.length - 1];
    return `<svg class="grafica" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución">
      ${ticks.map((t) => `<line x1="${izq}" x2="${W - der}" y1="${py(t).toFixed(1)}" y2="${py(t).toFixed(1)}" class="rejilla"/>
        <text x="${izq - 6}" y="${(py(t) + 3).toFixed(1)}" text-anchor="end" class="eje">${Math.round(t)}</text>`).join("")}
      <path d="${area}" class="area"/>
      <path d="${linea}" class="linea"/>
      ${puntos.length <= 40 ? puntos.map((p) => `<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.y).toFixed(1)}" r="2.6" class="punto"/>`).join("") : ""}
      <circle cx="${px(ult.x).toFixed(1)}" cy="${py(ult.y).toFixed(1)}" r="4.5" class="punto ultimo"/>
      <text x="${izq}" y="${H - 6}" class="eje">${OD.u.corta(puntos[0].x)}</text>
      <text x="${W - der}" y="${H - 6}" text-anchor="end" class="eje">${OD.u.corta(ult.x)}</text>
      <text x="${W - der}" y="10" text-anchor="end" class="eje">${esc(unidad)}</text>
    </svg>`;
  }

  // Barras simples: [{ etiqueta, valor }]
  function barras(datos, { alto = 120 } = {}) {
    const W = anchoGrafica(), H = W > 340 ? Math.round(alto * 1.25) : alto, abj = 18, max = Math.max(1, ...datos.map((d) => d.valor));
    const ancho = (W - 4) / datos.length;
    return `<svg class="grafica" viewBox="0 0 ${W} ${H}" role="img" aria-label="Por semana">
      ${datos.map((d, i) => {
        const h = ((H - abj - 14) * d.valor) / max;
        const x = 2 + i * ancho + ancho * 0.18, w = ancho * 0.64, y = H - abj - h;
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(h, d.valor ? 2 : 0).toFixed(1)}" rx="3" class="barra ${i === datos.length - 1 ? "actual" : ""}"/>
          ${d.valor ? `<text x="${(x + w / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" class="eje">${d.valor}</text>` : ""}
          ${d.etiqueta ? `<text x="${(x + w / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" class="eje">${esc(d.etiqueta)}</text>` : ""}`;
      }).join("")}
    </svg>`;
  }

  OD.ui = { $, hoja, cerrarHoja, confirmar, menu, aviso, grafica, barras };
})();
