/*
 * Taberna — El mapa: una cuadrícula que se pinta casilla a casilla (suelo,
 * muro, hierba, agua…), con las fichas de los personajes, que se arrastran, y
 * la niebla, que el máster va quitando. El «modo mesa» lo enseña a pantalla
 * completa, con la niebla opaca, para la tele o la tableta en la mesa.
 *
 * Cada mapa: { ancho, alto, celdas (un carácter por casilla), niebla ("1"
 * tapada, "0" a la vista), fichas: [{ id, personaje, nombre, color, x, y }] }.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const U = TB.u, A = TB.almacen, R = TB.reglas, P = TB.partida, esc = U.esc, $ = TB.ui.$;
  const S = A.S;

  const C = 32;   // lado de una casilla, en unidades del dibujo
  const TERRENOS = [
    { id: ".", nombre: "Nada", color: "#191b21" },
    { id: "s", nombre: "Suelo", color: "#9c8f7a" },
    { id: "m", nombre: "Muro", color: "#3d3f47" },
    { id: "c", nombre: "Camino", color: "#c7a97a" },
    { id: "h", nombre: "Hierba", color: "#4f8a4a" },
    { id: "b", nombre: "Bosque", color: "#2c5a33" },
    { id: "a", nombre: "Agua", color: "#2f6fa8" },
    { id: "p", nombre: "Puerta", color: "#8a5a2e" },
    { id: "l", nombre: "Lava", color: "#c4432e" },
  ];
  const terreno = (id) => TERRENOS.find((t) => t.id === id) || TERRENOS[0];

  // Lo de este dispositivo: qué mapa, qué herramienta y qué ficha
  let zoom = 1;   // 1 = el mapa cabe a lo ancho; más, se acerca y se desplaza
  let mapaId = null, herramienta = "mover", pincel = "s", nieblaModo = "quitar", fichaSel = null, aColocar = null, mesa = false;
  const mapas = () => P.de("mapas");
  const mapaActual = () => { const xs = mapas(); return xs.find((m) => m.id === mapaId) || xs[xs.length - 1] || null; };

  // ── Dibujo ──
  // opc.publico: para la pantalla de los jugadores (niebla opaca, sin los
  // escondidos ni la vida de las criaturas)
  function svgMapa(m, borrador, opc) {
    const publico = !!(opc && opc.publico);
    const w = m.ancho, h = m.alto, celdas = (borrador || m).celdas, niebla = (borrador || m).niebla, fichas = (borrador || m).fichas || [];
    const out = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = celdas[y * w + x];
      if (t === "." || !t) continue;
      const k = terreno(t), X = x * C, Y = y * C;
      if (t === "m") out.push(`<rect x="${X}" y="${Y}" width="${C}" height="${C}" fill="${k.color}"/><rect x="${X + 2}" y="${Y + 2}" width="${C - 4}" height="${C - 4}" fill="#4a4d56"/>`);
      else if (t === "p") out.push(`<rect x="${X}" y="${Y}" width="${C}" height="${C}" fill="#9c8f7a"/><rect x="${X + 5}" y="${Y + 3}" width="${C - 10}" height="${C - 6}" rx="3" fill="${k.color}"/><circle cx="${X + C - 10}" cy="${Y + C / 2}" r="2" fill="#e8c46a"/>`);
      else if (t === "b") out.push(`<rect x="${X}" y="${Y}" width="${C}" height="${C}" fill="#4f8a4a"/><circle cx="${X + C / 2}" cy="${Y + C / 2}" r="${C * 0.42}" fill="${k.color}"/>`);
      else if (t === "a") out.push(`<rect x="${X}" y="${Y}" width="${C}" height="${C}" fill="${k.color}"/><path d="M${X + 5} ${Y + 13}q5-4 10 0t10 0M${X + 5} ${Y + 22}q5-4 10 0t10 0" stroke="#7fb3dd" stroke-width="1.6" fill="none"/>`);
      else out.push(`<rect x="${X}" y="${Y}" width="${C}" height="${C}" fill="${k.color}"/>`);
    }
    const tapada = [];
    for (let i = 0; i < w * h; i++) if (niebla[i] === "1") tapada.push(`<rect x="${(i % w) * C}" y="${Math.floor(i / w) * C}" width="${C + 0.5}" height="${C + 0.5}"/>`);
    const part = P.actual(), turno = part && part.combate && !TB.combate.situacion(S.doc, part) ? TB.combate.activo(S.doc, part) : null;
    const fichasSvg = fichas.map((f) => {
      const p = f.personaje && S.doc.personajes.find((y) => y.id === f.personaje);
      if (publico && p && R.tiene(p, "escondido")) return "";
      const nombre = p ? p.nombre : f.nombre, color = p ? p.color : f.color, cae = p && (p.vida || 0) <= 0;
      const cx = f.x * C + C / 2, cy = f.y * C + C / 2, max = p ? R.vidaMax(S.doc, p) : 0;
      const es = p ? (p.estados || []).map((id) => R.estado(id)).filter(Boolean) : [];
      const barra = p && max && !(publico && p.tipo === "criatura");
      return `<g class="ficha-mapa ${fichaSel === f.id && !publico ? "sel" : ""} ${cae ? "caida" : ""} ${turno && p && turno.id === p.id ? "turno" : ""}" data-ficha="${esc(f.id)}">
        ${turno && p && turno.id === p.id ? `<circle class="anillo-turno" cx="${cx}" cy="${cy}" r="${C * 0.5}"/>` : ""}
        <circle cx="${cx}" cy="${cy}" r="${C * 0.42}" fill="${esc(color || "#8795a7")}" stroke="#0e1015" stroke-width="2"/>
        <text x="${cx}" y="${cy + 4.5}" text-anchor="middle">${esc(TB.personajes.iniciales(nombre))}</text>
        ${barra ? `<rect x="${cx - 12}" y="${cy + C * 0.42 + 1}" width="24" height="4" rx="2" fill="#0e1015"/><rect x="${cx - 12}" y="${cy + C * 0.42 + 1}" width="${24 * Math.max(0, Math.min(1, (p.vida || 0) / max))}" height="4" rx="2" fill="${(p.vida || 0) / max > 0.34 ? "#1bc565" : "#ff5c5c"}"/>` : ""}
        ${es.map((e, i) => `<circle cx="${cx + C * 0.36 - i * 7}" cy="${cy - C * 0.36}" r="3.6" fill="${e.color}" stroke="#0e1015" stroke-width="1.4"/>`).join("")}
        ${cae ? `<path d="M${cx - 8} ${cy - 8}l16 16M${cx + 8} ${cy - 8}l-16 16" stroke="#0e1015" stroke-width="3"/>` : ""}
        <title>${esc(nombre)}</title></g>`;
    }).join("");
    return `<svg class="mapa-svg" viewBox="0 0 ${w * C} ${h * C}" role="img" aria-label="Mapa de ${w} por ${h} casillas">
      <defs><pattern id="rejilla" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C} 0H0V${C}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="1"/></pattern></defs>
      <rect width="${w * C}" height="${h * C}" fill="#14161b"/>${out.join("")}<rect width="${w * C}" height="${h * C}" fill="url(#rejilla)"/>
      ${fichasSvg}<g class="niebla"${publico ? ' fill="#0b0c10"' : ""}>${tapada.join("")}</g></svg>`;
  }

  // ── La vista ──
  TB.vistas.mapa = {
    html() {
      const xs = mapas(), m = mapaActual();
      if (m) mapaId = m.id;
      const ps = TB.partida.de("personajes"), fs = m ? m.fichas || [] : [];
      const sel = m && fs.find((f) => f.id === fichaSel), selP = sel && sel.personaje && S.doc.personajes.find((y) => y.id === sel.personaje);
      const herr = (id, nombre, icono) => `<button class="herr ${herramienta === id ? "activo" : ""}" data-a="herramienta" data-h="${id}" aria-pressed="${herramienta === id}">${icono}<span>${nombre}</span></button>`;
      return `<section class="cabeza solo-master"><h1>Mapa</h1><p>${m ? esc(m.nombre) + " · " : ""}<a class="enlace" href="#partidas">${esc(P.actual().nombre)} ›</a></p></section>
        <div class="chips solo-master">${xs.map((x) => `<button class="chip ${m && x.id === m.id ? "activo" : ""}" data-a="elegirMapa" data-id="${esc(x.id)}" aria-pressed="${m && x.id === m.id}">${esc(x.nombre)}</button>`).join("")}
          <button class="chip" data-a="nuevoMapa">+ Nuevo mapa</button>${m ? '<button class="chip" data-a="menuMapa" aria-label="Opciones del mapa">⋯</button>' : ""}</div>
        ${m ? `
        <div class="herramientas solo-master" role="toolbar" aria-label="Herramientas del mapa">
          ${herr("mover", "Mover", ICONOS.mover)}${herr("pintar", "Pintar", ICONOS.pintar)}${herr("niebla", "Niebla", ICONOS.niebla)}${herr("fichas", "Fichas", ICONOS.ficha)}
          <button class="herr" data-a="modoMesa">${ICONOS.mesa}<span>Modo mesa</span></button>
          <span class="zoom"><button class="herr" data-a="zoomMapa" data-d="-1" aria-label="Alejar" ${zoom <= 1 ? "disabled" : ""}>−</button><button class="herr" data-a="zoomMapa" data-d="1" aria-label="Acercar" ${zoom >= 3 ? "disabled" : ""}>+</button></span>
        </div>
        ${herramienta === "pintar" ? `<div class="paleta solo-master" role="radiogroup" aria-label="Terreno">${TERRENOS.map((t) => `<button class="pastilla ${t.id === pincel ? "activo" : ""}" data-a="pincel" data-t="${t.id}" role="radio" aria-checked="${t.id === pincel}"><i style="background:${t.color}"></i>${t.nombre}</button>`).join("")}</div>` : ""}
        ${herramienta === "niebla" ? `<div class="paleta solo-master"><button class="pastilla ${nieblaModo === "quitar" ? "activo" : ""}" data-a="nieblaModo" data-m="quitar">Destapar</button><button class="pastilla ${nieblaModo === "poner" ? "activo" : ""}" data-a="nieblaModo" data-m="poner">Tapar</button>
          <button class="pastilla" data-a="nieblaTodo" data-v="1">Tapar todo</button><button class="pastilla" data-a="nieblaTodo" data-v="0">Destapar todo</button></div>` : ""}
        ${herramienta === "fichas" ? `<div class="paleta solo-master">${ps.map((p) => { const ya = fs.some((f) => f.personaje === p.id); return `<button class="pastilla ${aColocar === p.id ? "activo" : ""}" data-a="aColocar" data-id="${esc(p.id)}" ${ya ? "disabled" : ""}>${TB.personajes.ficha(p, "peque")}${esc(p.nombre)}${ya ? " (ya está)" : ""}</button>`; }).join("")}
          <button class="pastilla ${aColocar === "suelta" ? "activo" : ""}" data-a="aColocar" data-id="suelta">+ Ficha suelta</button></div>
          <p class="nota solo-master">${aColocar ? "Toca una casilla para ponerla." : "Elige quién y toca una casilla."}</p>` : ""}
        ${marco(m, "editar")}
        ${sel ? `<article class="tarjeta ficha-panel">${TB.personajes.ficha(selP || sel)}<span><b>${esc(selP ? selP.nombre : sel.nombre)}</b>
            ${selP ? `<small>Vida ${selP.vida || 0} / ${R.vidaMax(S.doc, selP)} · oro ${selP.oro || 0}</small>` : "<small>Ficha suelta</small>"}</span>
          <span class="ficha-acciones">${selP ? `<button class="icono" data-a="vida" data-id="${esc(selP.id)}" data-d="-1" aria-label="Quitar 1 de vida">−</button><button class="icono" data-a="vida" data-id="${esc(selP.id)}" data-d="1" aria-label="Dar 1 de vida">+</button>
            <button class="btn" data-a="tirarFicha" data-id="${esc(selP.id)}">Tirar</button>` : ""}<button class="btn texto-peligro" data-a="quitarFicha">Quitar</button></span></article>` : ""}`
        : `<div class="tarjeta vacia"><h3>Aún no hay mapas</h3><p class="suave">Crea uno y píntalo casilla a casilla: suelo, muros, puertas, agua…</p><button class="btn primario" data-a="nuevoMapa">Nuevo mapa</button></div>`}`;
    },
    alPintar() { conectar("editar"); },
  };
  // El mapa con su marco: «editar» con las herramientas; «jugar» (la Mesa), solo mover fichas
  function marco(m, modo) {
    return `<div class="mapa-marco ${mesa ? "en-mesa" : ""} herr-${modo === "jugar" ? "mover" : herramienta}" id="mapa-marco" style="--zoom:${mesa ? 1 : zoom}">${svgMapa(m)}
      ${mesa ? `<button class="salir-mesa" data-a="modoMesa" aria-label="Salir de la pantalla completa">✕</button>` : ""}</div>`;
  }
  const ICONOS = {
    mover: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
    pintar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c4 0 6-2 6-5l9-9a2.1 2.1 0 0 0-3-3l-9 9c-3 0-5 2-5 5"/></svg>',
    niebla: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16h14M3 12h12M7 20h12M6 8a6 6 0 0 1 11.5-1.5"/></svg>',
    ficha: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    mesa: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  };

  // ── Tocar y arrastrar sobre el mapa ──
  function conectar(modo) {
    const marco = $("#mapa-marco"), svg = marco && marco.querySelector("svg"), m = mapaActual();
    const herramienta = modo === "jugar" ? "mover" : herramientaElegida();
    document.body.classList.toggle("modo-mesa", !!(mesa && m));
    if (!svg || !m) return;
    const borrador = { celdas: m.celdas, niebla: m.niebla, fichas: JSON.parse(JSON.stringify(m.fichas || [])) };
    let accion = null, cambio = false;
    const casilla = (ev) => {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform(svg.getScreenCTM().inverse());
      const x = Math.floor(q.x / C), y = Math.floor(q.y / C);
      return x >= 0 && y >= 0 && x < m.ancho && y < m.alto ? { x, y } : null;
    };
    const repintar = () => { const nuevo = svgMapa(m, borrador); svg.outerHTML = nuevo; };
    const poner = (cadena, c, v) => cadena.slice(0, c.y * m.ancho + c.x) + v + cadena.slice(c.y * m.ancho + c.x + 1);
    const aplicar = (c) => {
      if (!c) return;
      if (herramienta === "pintar") { if (borrador.celdas[c.y * m.ancho + c.x] !== pincel) { borrador.celdas = poner(borrador.celdas, c, pincel); cambio = true; } }
      else if (herramienta === "niebla") { const v = nieblaModo === "poner" ? "1" : "0"; if (borrador.niebla[c.y * m.ancho + c.x] !== v) { borrador.niebla = poner(borrador.niebla, c, v); cambio = true; } }
    };
    marco.onpointerdown = (ev) => {
      if (ev.target.closest("button")) return;
      const c = casilla(ev);
      const g = ev.target.closest("[data-ficha]");
      if (herramienta === "fichas" && c && aColocar) {
        const p = aColocar !== "suelta" && S.doc.personajes.find((y) => y.id === aColocar);
        const nueva = p ? { id: U.uid(), personaje: p.id, x: c.x, y: c.y } : { id: U.uid(), personaje: null, nombre: "Ficha", color: "#8795a7", x: c.x, y: c.y };
        A.cambiarItem("mapas", m.id, (y) => { y.fichas = (y.fichas || []).concat(nueva); });
        fichaSel = nueva.id; aColocar = null;
        return;
      }
      if (g && (herramienta === "mover" || mesa || herramienta === "fichas")) {
        accion = { tipo: "ficha", id: g.dataset.ficha, desde: c };
        fichaSel = g.dataset.ficha;
      } else if ((herramienta === "pintar" || herramienta === "niebla") && !mesa) {
        accion = { tipo: "pintar" }; aplicar(c); repintarSvg();
      } else if (fichaSel && herramienta === "mover" && modo !== "jugar") { fichaSel = null; TB.app.render(true); return; }
      if (accion) { try { marco.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ } ev.preventDefault(); }
    };
    let pendiente = false;
    function repintarSvg() { if (pendiente) return; pendiente = true; requestAnimationFrame(() => { pendiente = false; const s2 = marco.querySelector("svg"); if (s2) { s2.outerHTML = svgMapa(m, borrador); } svgVivo(); }); }
    let svgActual = svg;
    function svgVivo() { svgActual = marco.querySelector("svg"); }
    marco.onpointermove = (ev) => {
      if (!accion) return;
      const pt = svgActual.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform(svgActual.getScreenCTM().inverse());
      const c = { x: Math.floor(q.x / C), y: Math.floor(q.y / C) };
      if (c.x < 0 || c.y < 0 || c.x >= m.ancho || c.y >= m.alto) return;
      if (accion.tipo === "ficha") {
        const f = borrador.fichas.find((y) => y.id === accion.id);
        if (f && (f.x !== c.x || f.y !== c.y)) { f.x = c.x; f.y = c.y; cambio = true; repintarSvg(); }
      } else { aplicar(c); if (cambio) repintarSvg(); }
    };
    const soltar = () => {
      if (!accion) return;
      const a = accion; accion = null;
      if (cambio) {
        cambio = false;
        A.cambiarItem("mapas", m.id, (y) => { y.celdas = borrador.celdas; y.niebla = borrador.niebla; y.fichas = borrador.fichas; });
      } else if (a.tipo === "ficha" && modo === "jugar") {
        // En la mesa, tocar una ficha (sin moverla) abre lo suyo
        const f = (m.fichas || []).find((y) => y.id === a.id), p = f && f.personaje;
        fichaSel = null;
        if (p && TB.mesa) TB.mesa.hojaPersonaje(p);
        else if (f) TB.ui.menu(f.nombre || "Ficha", [{ texto: "Quitar del mapa", peligro: true, fn: () => A.cambiarItem("mapas", m.id, (y) => { y.fichas = (y.fichas || []).filter((k) => k.id !== f.id); }) }]);
      } else if (a.tipo === "ficha") TB.app.render(true);
    };
    marco.onpointerup = soltar; marco.onpointercancel = soltar;
    void repintar;
  }

  // Pone en el mapa de la mesa las fichas de personajes nuevos (las criaturas
  // que salen del bestiario), en las casillas libres más cerca del centro.
  // Se llama dentro de un A.cambiar, con su documento.
  function colocar(d, ps) {
    const m = mapaActual();
    if (!m || !ps.length) return;
    const y = d.mapas.find((x) => x.id === m.id);
    const ocupadas = new Set((y.fichas || []).map((f) => f.x + "," + f.y));
    const pisable = (t) => !/[.mal]/.test(t) || y.celdas.replace(/\./g, "") === "";
    const cx = (y.ancho - 1) / 2, cy = (y.alto - 1) / 2, huecos = [];
    for (let j = 0; j < y.alto; j++) for (let i = 0; i < y.ancho; i++) if (pisable(y.celdas[j * y.ancho + i] || ".") && !ocupadas.has(i + "," + j)) huecos.push({ x: i, y: j, d: (i - cx) ** 2 + (j - cy) ** 2 });
    huecos.sort((a, b) => a.d - b.d);
    y.fichas = (y.fichas || []).concat(ps.slice(0, huecos.length).map((p, k) => ({ id: U.uid(), personaje: p.id, x: huecos[k].x, y: huecos[k].y })));
    y.mod = Date.now();
  }

  function nuevoMapa() {
    TB.ui.hoja(`<h3>Nuevo mapa</h3><form class="form" id="f-mapa">
      <label>Nombre <input name="nombre" required maxlength="40" placeholder="La cripta" autocomplete="off"></label>
      <div class="form-dos"><label>Ancho (casillas) <input name="ancho" inputmode="numeric" value="20"></label><label>Alto <input name="alto" inputmode="numeric" value="14"></label></div>
      <label>Empieza <select name="base"><option value=".">Vacío, para pintarlo</option><option value="s">Todo suelo (una sala)</option><option value="h">Todo hierba (exterior)</option></select></label>
      <label class="fila-check"><input type="checkbox" name="niebla" checked> Empezar tapado por la niebla</label>
      <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Crear</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    $("#f-mapa").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target, w = R.lim(Math.round(U.num(f.ancho.value) || 20), 6, 48), h = R.lim(Math.round(U.num(f.alto.value) || 14), 6, 40);
      const m = { id: U.uid(), partida: P.actual().id, nombre: f.nombre.value.trim() || "Mapa", ancho: w, alto: h,
        celdas: f.base.value.repeat(w * h), niebla: (f.niebla.checked ? "1" : "0").repeat(w * h), fichas: [] };
      TB.ui.cerrarHoja();
      mapaId = m.id; herramienta = "pintar"; pincel = f.base.value === "s" ? "m" : "s";
      A.anadir("mapas", m);
    });
  }
  Object.assign(TB.acc, {
    zoomMapa: (el) => { zoom = Math.max(1, Math.min(3, zoom + 0.5 * +el.dataset.d)); TB.app.render(true); },
    herramienta: (el) => { herramienta = el.dataset.h; aColocar = null; TB.app.render(true); },
    pincel: (el) => { pincel = el.dataset.t; TB.app.render(true); },
    nieblaModo: (el) => { nieblaModo = el.dataset.m; TB.app.render(true); },
    nieblaTodo: (el) => { const m = mapaActual(); A.cambiarItem("mapas", m.id, (y) => { y.niebla = el.dataset.v.repeat(y.ancho * y.alto); }); },
    aColocar: (el) => { aColocar = aColocar === el.dataset.id ? null : el.dataset.id; TB.app.render(true); },
    elegirMapa: (el) => { mapaId = el.dataset.id; fichaSel = null; TB.app.render(true); },
    nuevoMapa: () => nuevoMapa(),
    modoMesa: () => { mesa = !mesa; fichaSel = null; if (mesa) herramienta = "mover"; TB.app.render(true); },
    quitarFicha: () => { const m = mapaActual(), id = fichaSel; fichaSel = null; A.cambiarItem("mapas", m.id, (y) => { y.fichas = (y.fichas || []).filter((f) => f.id !== id); }); },
    tirarFicha: (el) => TB.personajes.tirar({ quien: el.dataset.id, dif: "medio", motivo: "", aviso: true }),
    menuMapa() {
      const m = mapaActual();
      TB.ui.menu(m.nombre, [
        { texto: "Cambiar nombre", fn: () => {
          TB.ui.hoja(`<h3>Nombre del mapa</h3><form class="form" id="f-nm"><label>Nombre <input name="nombre" required maxlength="40" value="${esc(m.nombre)}"></label>
            <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div></form>`);
          TB.acc._cerrar = () => TB.ui.cerrarHoja();
          $("#f-nm").addEventListener("submit", (ev) => { ev.preventDefault(); TB.ui.cerrarHoja(); A.cambiarItem("mapas", m.id, (y) => { y.nombre = ev.target.nombre.value.trim() || y.nombre; }); });
        } },
        { texto: "Borrar el mapa", peligro: true, fn: async () => { if (await TB.ui.confirmar("¿Borrar «" + m.nombre + "»?", { si: "Borrar", peligro: true })) { mapaId = null; A.borrar("mapas", m.id); } } },
      ]);
    },
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && mesa) { mesa = false; TB.app.render(true); } });
  window.addEventListener("hashchange", () => { if (mesa && location.hash !== "#mapa") { mesa = false; document.body.classList.remove("modo-mesa"); } });

  function herramientaElegida() { return herramienta; }
  TB.mapa = { TERRENOS, svgMapa, marco, conectar, colocar, ICONOS, actual: () => mapaActual(), zoom: () => zoom };
})();
