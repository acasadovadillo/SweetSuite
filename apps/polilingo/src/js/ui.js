/*
 * Polilingo — Piezas de interfaz compartidas: la hoja que sube desde abajo
 * (menús, confirmaciones, formularios) y los avisos breves. Las acciones de toda la app se declaran en PL.acc y se disparan
 * por delegación con data-a="nombre" (clic) y data-on="nombre" (teclear).
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const { esc } = PL.u;
  PL.acc = PL.acc || {};
  PL.vistas = PL.vistas || {};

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
      PL.acc._si = () => { fin(true); cerrarHoja(); };
      PL.acc._no = () => cerrarHoja();
    });
  }

  // Menú de opciones: [{ texto, fn, peligro }]
  function menu(titulo, opciones) {
    hoja(`<h3>${esc(titulo)}</h3><div class="menu">${opciones.map((o, i) =>
      `<button class="opcion ${o.peligro ? "peligro" : ""}" data-a="_menu" data-i="${i}">${esc(o.texto)}</button>`).join("")}</div>`);
    PL.acc._menu = (el) => { cerrarHoja(); opciones[+el.dataset.i].fn(); };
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
    const fn = PL.acc[el.dataset.a];
    if (!fn) return;
    ev.preventDefault();
    fn(el, ev);
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target.closest("[data-on]");
    if (el && PL.acc[el.dataset.on]) PL.acc[el.dataset.on](el, ev);
  });
  document.addEventListener("change", (ev) => {
    const el = ev.target.closest("[data-cambio]");
    if (el && PL.acc[el.dataset.cambio]) PL.acc[el.dataset.cambio](el, ev);
  });
  PL.acc._cerrarVelo = () => cerrarHoja();
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("#hoja").hidden) cerrarHoja(); });

  PL.ui = { $, hoja, cerrarHoja, confirmar, menu, aviso };
})();
