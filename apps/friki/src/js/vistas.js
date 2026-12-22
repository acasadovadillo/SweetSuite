/*
 * Friki — Las vistas: buscar, la ficha, al azar y las vistas de hoy.
 *
 * #buscar/<texto>         busca en las dos wikis (y en la Wikipedia en español)
 * #ficha/<wiki>/<título>  una página de la wiki, limpia
 * #azar                   una ficha cualquiera de las realidades principales
 * #vistas                 las fichas abiertas desde que se abrió Friki
 *
 * Nada de esto se guarda: vive en memoria (FK.S) y se pierde al salir.
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});
  const { esc, num } = FK.u, F = FK.fuentes;
  FK.vistas = FK.vistas || {};
  FK.acc = FK.acc || {};
  const S = (FK.S = FK.S || { q: "", filtro: "todo", busqueda: null, buscando: null, vistas: [] });
  const $ = (s) => document.querySelector(s);

  const SUGERENCIAS = ["Lobezno", "Krypto", "Howard the Duck", "Ojo de Halcón", "Bat-Shark Repellent", "Jarvis", "Mjolnir", "Kilowog", "Ego the Living Planet", "Aquaman"];
  const FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const editorial = (w) => `<span class="sello-ed sello-${w}">${esc(F.WIKIS[w].editorial)}</span>`;

  // Una tarjeta de resultado (también en «Vistas» y en las desambiguaciones)
  function tarjeta(r) {
    const ini = esc((r.nombre || r.titulo).replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase() || "?");
    return `<a class="resultado" href="#ficha/${r.wiki}/${encodeURIComponent(r.titulo)}">
        ${r.imagen ? `<img src="${esc(r.imagen)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="sin-imagen" aria-hidden="true">${ini}</span>`}
        <span class="resultado-texto"><b>${esc(r.nombre || r.titulo)}</b>
          <small>${editorial(r.wiki)}${r.realidad ? `<span>${esc(r.realidad)}</span>` : ""}</small></span></a>`;
  }

  // ── Buscar ──
  function cabezaBuscar() {
    return `<section class="cabeza"><h1>Buscar</h1>
        <p>Personajes, equipos, objetos y frikadas de la Marvel Database y la DC Database. Vale el nombre de aquí: «Lobezno», «Ojo de Halcón».</p></section>
      <form class="busca-wiki" id="f-buscar" role="search">
        <label class="campo-buscar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" name="q" value="${esc(S.q)}" placeholder="¿Qué buscas?" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Qué buscas" enterkeyhint="search"></label>
        <button class="btn primario">Buscar</button>
      </form>
      <div class="segmentado filtro" role="group" aria-label="Dónde">${[["todo", "Las dos"], ["marvel", "Marvel"], ["dc", "DC"]].map(([k, t]) =>
        `<button type="button" data-a="filtro" data-k="${k}" aria-pressed="${S.filtro === k}" class="${S.filtro === k ? "activo" : ""}">${t}</button>`).join("")}</div>
      <div id="resultados" aria-live="polite"></div>`;
  }
  function pintarResultados() {
    const caja = $("#resultados");
    if (!caja) return;
    if (S.buscando) { caja.innerHTML = `<p class="cargando"><span class="girando" aria-hidden="true"></span>Buscando «${esc(S.buscando)}» en las wikis…</p>`; return; }
    const b = S.busqueda;
    if (!b) {
      caja.innerHTML = `<div class="seccion-cab"><span>Por ejemplo</span></div>
        <div class="chips">${SUGERENCIAS.map((s) => `<a class="chip" href="#buscar/${encodeURIComponent(s)}">${esc(s)}</a>`).join("")}</div>
        <a class="tarjeta azar-grande" href="#azar"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-azar"/></svg>
          <span><b>Sorpréndeme</b><small>Una ficha al azar de Tierra-616, Tierra Prima o Nueva Tierra</small></span></a>`;
      return;
    }
    const wikis = S.filtro === "todo" ? ["marvel", "dc"] : [S.filtro];
    let h = "";
    if (b.es) h += `<div class="tarjeta pista"><p>${b.es.en && b.es.en.toLowerCase() !== b.q.toLowerCase()
        ? `«${esc(b.q)}» es <b>${esc(b.es.en)}</b> en los cómics originales.` : `<b>${esc(b.es.titulo)}</b>, según la Wikipedia:`}</p>
      <p class="suave">${esc(b.es.extracto)}</p><a class="enlace-fuera" href="${esc(b.es.url)}" target="_blank" rel="noopener noreferrer">Wikipedia ${FLECHA}</a></div>`;
    for (const w of wikis) {
      const xs = b.resultados[w] || [];
      h += `<div class="seccion-cab"><span>${esc(F.WIKIS[w].nombre)}</span><span>${xs.length ? num(xs.length) : ""}</span></div>`;
      h += xs.length ? `<div class="resultados">${xs.map(tarjeta).join("")}</div>` : `<p class="vacio">Nada en la ${esc(F.WIKIS[w].nombre)}.</p>`;
    }
    if (b.errores.length) h += `<p class="error-fuente">${b.errores.map(esc).join("<br>")}</p>`;
    caja.innerHTML = h;
  }
  async function buscar(q) {
    q = String(q || "").trim().slice(0, 120);
    S.q = q;
    if (!q) { S.busqueda = null; pintarResultados(); return; }
    if (S.busqueda && S.busqueda.q === q && !S.busqueda.errores.length) { pintarResultados(); return; }
    S.buscando = q;
    pintarResultados();
    const r = await F.buscar(q);
    if (S.buscando !== q) return;               // ya se busca otra cosa
    S.buscando = null;
    S.busqueda = Object.assign({ q }, r);
    pintarResultados();
  }
  FK.vistas.buscar = {
    html: (q) => { if (q != null) S.q = q; return cabezaBuscar(); },
    alPintar(q) {
      $("#f-buscar").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const t = ev.target.q.value.trim();
        ev.target.q.blur();
        if (location.hash !== "#buscar/" + encodeURIComponent(t)) location.hash = t ? "#buscar/" + encodeURIComponent(t) : "#buscar";
        else buscar(t);
      });
      if (q) buscar(q); else { S.busqueda = null; pintarResultados(); }
      if (!q && window.matchMedia("(min-width: 1024px)").matches) $("#f-buscar").q.focus();
    },
  };
  FK.acc.filtro = (el) => {
    S.filtro = el.dataset.k;
    document.querySelectorAll('[data-a="filtro"]').forEach((b) => { const si = b.dataset.k === S.filtro; b.classList.toggle("activo", si); b.setAttribute("aria-pressed", si); });
    pintarResultados();
  };
  FK.buscar = (q) => { location.hash = q ? "#buscar/" + encodeURIComponent(q) : "#buscar"; };

  // ── La ficha ──
  const ORDEN = ["trivia", "notes", "overview", "intro", "history", "historytext", "biography", "personality", "powers and abilities", "attributes",
    "powers", "abilities", "weaknesses", "paraphernalia", "equipment", "weapons", "transportation"];
  const peso = (k) => { const i = ORDEN.indexOf(k); return i < 0 ? 50 : i; };
  const ABIERTAS = new Set(["trivia", "notes", "overview", "intro"]);

  function htmlFicha(f) {
    const alias = f.datos.find((d) => d.clave === "CurrentAlias" || d.clave === "MainAlias");
    const principales = f.datos.filter((d) => d.principal), resto = f.datos.filter((d) => !d.principal);
    const dl = (xs) => `<dl class="datos">${xs.map((d) => `<div><dt>${esc(d.etiqueta)}</dt><dd><span class="valor${d.texto.length > 220 ? " largo" : ""}">${d.html}</span>${
      d.texto.length > 220 ? '<button type="button" class="enlace mas" data-a="verValor">Ver todo</button>' : ""}</dd></div>`).join("")}</dl>`;
    const secciones = f.secciones.slice().sort((a, b) => peso(a.clave) - peso(b.clave));
    const friki = secciones.filter((s) => s.clave === "trivia"), otras = secciones.filter((s) => s.clave !== "trivia");
    let h = `<header class="ficha-cab">
        ${f.imagen ? `<img class="ficha-img" src="${esc(f.imagen)}" alt="${esc(f.nombre)}" referrerpolicy="no-referrer" decoding="async">` : ""}
        <div class="ficha-titulo">
          <div class="ficha-sellos">${editorial(f.wiki)}${f.realidad ? `<span class="realidad">${esc(f.realidad)}</span>` : ""}</div>
          <h1>${esc(f.nombre)}</h1>
          ${alias && alias.texto !== f.nombre ? `<p class="alias">${esc(alias.texto)}</p>` : ""}
          <div class="ficha-botones">
            <a class="btn" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">Ver en la wiki ${FLECHA}</a>
            <a class="btn" href="#azar">Otra al azar</a>
          </div>
        </div></header>
      <div id="en-castellano"></div>`;
    if (f.desambiguacion) {
      h += f.secciones.map((x) => `<section class="tarjeta"><div class="texto">${x.html}</div></section>`).join("");
      h += `<div class="seccion-cab"><span>Hay varios con este nombre</span><span>${num(f.enlaces.length)}</span></div>
        <div class="resultados">${f.enlaces.map((e) => tarjeta(Object.assign({ wiki: f.wiki }, e))).join("")}</div>`;
    } else {
      h += friki.map((s) => `<section class="tarjeta frikadas"><h2><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-rayo"/></svg>Frikadas</h2><div class="texto">${s.html}</div></section>`).join("");
      if (f.datos.length) h += `<section class="tarjeta"><h2 class="tarjeta-titulo">Datos</h2>${dl(principales.length ? principales : f.datos.slice(0, 8))}
        ${principales.length && resto.length ? `<details class="mas-datos"><summary>Todos los datos (${num(resto.length)} más)</summary>${dl(resto)}</details>` : ""}</section>`;
      h += otras.map((s) => `<details class="tarjeta seccion" ${ABIERTAS.has(s.clave) ? "open" : ""}><summary><h2>${esc(s.titulo || "Resumen")}</h2></summary><div class="texto">${s.html}</div></details>`).join("");
      if (!friki.length && !otras.length && !f.datos.length) h += `<p class="vacio">Esta página de la wiki no tiene texto que enseñar aquí. Ábrela en la wiki para verla entera.</p>`;
    }
    h += `<p class="fuente">Fuente: <a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(F.WIKIS[f.wiki].nombre)}</a> (Fandom), con licencia CC BY-SA. El texto está en inglés, como en la wiki.</p>`;
    return h;
  }
  // El resumen de la Wikipedia en castellano, cuando llega
  async function pintarCastellano(f) {
    if (!f.wikipediaEn) return;
    let r = null;
    try { r = await F.resumen(f.wikipediaEn); } catch (e) { r = null; }
    const caja = $("#en-castellano");
    if (!r || !caja || caja.dataset.para !== f.titulo) return;
    caja.innerHTML = `<section class="tarjeta castellano"><h2 class="tarjeta-titulo">En castellano</h2><p>${esc(r.texto)}</p>
      <a class="enlace-fuera" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.titulo)} en la Wikipedia ${FLECHA}</a></section>`;
  }
  function apuntarVista(f) {
    S.vistas = [{ wiki: f.wiki, titulo: f.titulo, nombre: f.nombre, realidad: f.realidad, imagen: FK.fuentes.imagen(f.imagen, 160) || f.imagen }]
      .concat(S.vistas.filter((v) => !(v.wiki === f.wiki && v.titulo === f.titulo))).slice(0, 40);
    FK.app.contarVistas();
  }
  FK.vistas.ficha = {
    html: () => `<a class="volver" href="#buscar${S.q ? "/" + encodeURIComponent(S.q) : ""}" data-a="volver">‹ Volver</a>
      <div id="ficha"><p class="cargando"><span class="girando" aria-hidden="true"></span>Abriendo la ficha…</p></div>`,
    async alPintar(arg) {
      const i = String(arg || "").indexOf("/"), wiki = i > 0 ? arg.slice(0, i) : "", titulo = i > 0 ? arg.slice(i + 1) : "";
      const caja = $("#ficha");
      caja.dataset.para = wiki + "/" + titulo;
      try {
        const f = await F.ficha(wiki, titulo);
        if (caja.dataset.para !== wiki + "/" + titulo || !document.contains(caja)) return;
        caja.innerHTML = htmlFicha(f);
        $("#en-castellano").dataset.para = f.titulo;
        document.title = f.nombre + " · Friki";
        apuntarVista(f);
        pintarCastellano(f);
        if (f.desambiguacion) ponerMiniaturas(caja, f);
      } catch (e) {
        if (!document.contains(caja)) return;
        caja.innerHTML = `<div class="tarjeta fallo"><h2 class="tarjeta-titulo">No se ha podido abrir</h2><p>${esc(e.message || e)}</p>
          <button type="button" class="btn" data-a="reintentar">Probar otra vez</button></div>`;
      }
    },
  };
  FK.acc.verValor = (el) => { const v = el.previousElementSibling; v.classList.toggle("abierto"); el.textContent = v.classList.contains("abierto") ? "Ver menos" : "Ver todo"; };
  // Volver: atrás si se llegó desde otra vista de Friki; si se entró directo, a Buscar
  FK.acc.volver = (el) => { if (S.pasos > 1) history.back(); else location.hash = el.getAttribute("href"); };
  FK.acc.reintentar = () => FK.app.render(true);

  // Las fotos de la lista de versiones, cuando llegan (si no, se quedan las iniciales)
  async function ponerMiniaturas(caja, f) {
    let fotos;
    try { fotos = await F.miniaturas(f.wiki, f.enlaces.map((e) => e.titulo)); } catch (e) { return; }
    if (!document.contains(caja)) return;
    caja.querySelectorAll(".resultado").forEach((a) => {
      const t = decodeURIComponent((a.getAttribute("href") || "").split("/").slice(2).join("/")), src = fotos[t], hueco = a.querySelector(".sin-imagen");
      if (!src || !hueco) return;
      const img = document.createElement("img");
      Object.assign(img, { src, alt: "", loading: "lazy", decoding: "async", referrerPolicy: "no-referrer" });
      hueco.replaceWith(img);
    });
  }

  // ── Al azar ──
  FK.vistas.azar = {
    html: () => `<section class="cabeza"><h1>Al azar</h1><p>Una ficha cualquiera de Tierra-616, Tierra Prima o Nueva Tierra.</p></section>
      <div id="azar"><p class="cargando"><span class="girando" aria-hidden="true"></span>Buscando una frikada…</p></div>`,
    async alPintar() {
      const caja = $("#azar"), marca = String(Date.now());
      caja.dataset.vez = marca;
      try {
        const r = await F.azar(S.filtro === "todo" ? null : S.filtro);
        if (caja.dataset.vez === marca && document.contains(caja)) location.replace("#ficha/" + r.wiki + "/" + encodeURIComponent(r.titulo));
      } catch (e) {
        if (document.contains(caja)) caja.innerHTML = `<div class="tarjeta fallo"><p>${esc(e.message || e)}</p><button type="button" class="btn" data-a="reintentar">Probar otra vez</button></div>`;
      }
    },
  };

  // ── Vistas de hoy ──
  FK.vistas.vistas = {
    html: () => `<section class="cabeza"><h1>Vistas</h1><p>Las fichas que has abierto desde que entraste. Al salir de Friki se olvidan: no se guarda nada.</p></section>
      ${S.vistas.length ? `<div class="resultados">${S.vistas.map(tarjeta).join("")}</div>` : '<p class="vacio">Todavía ninguna. Busca algo o prueba con una al azar.</p>'}`,
  };
})();
