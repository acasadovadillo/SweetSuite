/*
 * Taberna — El mapa: una cuadrícula que se pinta casilla a casilla (suelo,
 * muro, hierba, agua…), con las fichas de los personajes, que se arrastran, y
 * la niebla, que el máster va quitando. El «modo mesa» lo enseña a pantalla
 * completa, con la niebla opaca, para la tele o la tableta en la mesa.
 *
 * Cada mapa: { ancho, alto, celdas (un carácter por casilla), niebla ("1"
 * tapada, "0" a la vista), fichas: [{ id, personaje, nombre, color, x, y }],
 * vision (las fichas de los jugadores destapan lo que ven), oscuro (solo se ve
 * con luz), luces: [{ id, x, y, radio }], notas: [{ id, x, y, texto }] (solo
 * para el máster), trazos: [{ id, tipo: camino|rio, ancho, puntos }] (a mano
 * alzada, en casillas con decimales; de adorno), sinRejilla }. Lo que se ve
 * lo calcula vision.js; cómo se pinta, dibujo.js.
 *
 * En la Mesa, además de mover: medir, un área (círculo o cono) y señalar una
 * casilla. Eso no se guarda: se ve aquí y en la pantalla de los jugadores.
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
    { id: "o", nombre: "Puerta abierta", color: "#8a5a2e" },
    { id: "l", nombre: "Lava", color: "#c4432e" },
  ];
  const terreno = (id) => TERRENOS.find((t) => t.id === id) || TERRENOS[0];

  // Lo de este dispositivo: qué mapa, qué herramienta y qué ficha
  let zoom = 1;   // 1 = el mapa cabe a lo ancho; más, se acerca y se desplaza
  let mapaId = null, herramienta = "mover", pincel = "s", nieblaModo = "quitar", fichaSel = null, aColocar = null, mesa = false, radioLuz = 4;
  // Los trazos a mano alzada: camino o río, su grosor, y si se dibuja o se borra
  let trazoTipo = "camino", trazoAncho = 1.1, trazoBorrar = false;
  // En la Mesa: la herramienta (mover, medir, area, senal), la forma del área
  // y lo que se está midiendo o el área puesta: { tipo: regla|area, forma, mapa, a, b }
  let mesaHerr = "mover", formaArea = "circulo", capa = null;
  const mapas = () => P.de("mapas");
  const mapaActual = () => { const xs = mapas(); return xs.find((m) => m.id === mapaId) || xs[xs.length - 1] || null; };

  // ── Lo que ven los jugadores ──
  // Ojos: las fichas de los jugadores. Luz: las del mapa y quien lleve algo
  // que alumbre. «src» es lo que se está moviendo (el borrador), si lo hay.
  // «ojo»: solo lo que ve ese personaje (la pantalla de un jugador invitado);
  // si no está en el mapa, lo de todos.
  function vistaDe(m, src, ojo) {
    if (!m.vision || !S.doc) return null;
    src = src || m;
    if (ojo && !(src.fichas || []).some((f) => f.personaje === ojo)) ojo = null;
    const ojos = [], fuentes = (m.luces || []).slice();
    (src.fichas || []).forEach((f) => {
      const p = f.personaje && S.doc.personajes.find((y) => y.id === f.personaje);
      if (!p) return;
      if (ojo ? p.id === ojo : p.tipo === "pj") ojos.push({ x: f.x, y: f.y });
      const r = R.luz(S.doc, p);
      if (r) fuentes.push({ x: f.x, y: f.y, radio: r });
    });
    return TB.vision.visibles({ ancho: m.ancho, alto: m.alto, celdas: src.celdas }, ojos, fuentes, !!m.oscuro);
  }
  // Quita la niebla de lo que se ve ahora (dentro de un cambio del mapa «y»)
  function explorarEn(y) { const v = vistaDe(y); if (v) y.niebla = TB.vision.explorar(y.niebla, v); }
  // Si lo que se ve no está explorado (alguien compró una antorcha, cambió
  // un muro…), se explora; una vez, tras pintar
  let alDiaPendiente = false;
  function alDia(m) {
    if (!m || !m.vision || alDiaPendiente) return;
    const v = vistaDe(m);
    if (!v || TB.vision.explorar(m.niebla, v) === m.niebla) return;
    alDiaPendiente = true;
    setTimeout(() => { alDiaPendiente = false; A.cambiarItem("mapas", m.id, explorarEn); }, 0);
  }

  // ── Dibujo ──
  // opc.publico: para la pantalla de los jugadores (niebla opaca, sin los
  // escondidos ni la vida de las criaturas). opc.ojo: el mapa de un jugador
  // invitado, con solo lo que ve su personaje (y su ficha marcada)
  let memoDib = { k: null, v: null };
  function svgMapa(m, borrador, opc) {
    const publico = !!(opc && opc.publico), ojo = (opc && opc.ojo) || null;
    const w = m.ancho, h = m.alto, celdas = (borrador || m).celdas, niebla = (borrador || m).niebla, fichas = (borrador || m).fichas || [];
    // El terreno, pintado (dibujo.js); mientras se arrastra, sin el grano.
    // Sin borrador se guarda el último (cada jugador invitado tiene su mapa)
    let dib;
    if (borrador) dib = TB.dibujo.terreno(m, { celdas, trazos: borrador.trazos || [] }, { rapido: true });
    else {
      const k = m.id + "|" + w + "x" + h + "|" + celdas + "|" + JSON.stringify(m.trazos || []);
      if (memoDib.k !== k) memoDib = { k, v: TB.dibujo.terreno(m, { celdas, trazos: m.trazos || [] }, { rapido: false }) };
      dib = memoDib.v;
    }
    // La niebla: lo no explorado; y en penumbra, lo explorado que ahora no se ve
    const v = vistaDe(m, borrador, ojo), tapada = [], penumbra = [];
    // (las del borde, alargadas hacia fuera: así el difuminado no deja ver el filo)
    const caja = (i) => { const x = i % w, y = Math.floor(i / w), x0 = x ? x * C - 1 : -C, y0 = y ? y * C - 1 : -C, x1 = x === w - 1 ? (x + 2) * C : (x + 1) * C + 1, y1 = y === h - 1 ? (y + 2) * C : (y + 1) * C + 1;
      return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`; };
    for (let i = 0; i < w * h; i++) { if (niebla[i] === "1") tapada.push(caja(i)); else if (v && !v[i]) penumbra.push(caja(i)); }
    const part = P.actual(), turno = part && part.combate && !TB.combate.situacion(S.doc, part) ? TB.combate.activo(S.doc, part) : null;
    const fichasSvg = fichas.map((f) => {
      const p = f.personaje && S.doc.personajes.find((y) => y.id === f.personaje);
      if (publico && p && R.tiene(p, "escondido")) return "";
      // Los jugadores no ven a quien está fuera de su vista (ellos sí se ven;
      // en el mapa de uno solo, solo él)
      if (publico && v && !v[f.y * w + f.x] && !(p && (ojo ? p.id === ojo : p.tipo === "pj"))) return "";
      const nombre = p ? p.nombre : f.nombre, color = p ? p.color : f.color, cae = p && (p.vida || 0) <= 0;
      const cx = f.x * C + C / 2, cy = f.y * C + C / 2, max = p ? R.vidaMax(S.doc, p) : 0;
      const es = p ? (p.estados || []).map((id) => R.estado(id)).filter(Boolean) : [];
      const barra = p && max && !(publico && p.tipo === "criatura");
      return `<g class="ficha-mapa ${fichaSel === f.id && !publico ? "sel" : ""} ${cae ? "caida" : ""} ${turno && p && turno.id === p.id ? "turno" : ""} ${ojo && p && p.id === ojo ? "mia" : ""}" data-ficha="${esc(f.id)}">
        ${turno && p && turno.id === p.id ? `<circle class="anillo-turno" cx="${cx}" cy="${cy}" r="${C * 0.5}"/>` : ""}
        <circle class="disco" cx="${cx}" cy="${cy}" r="${C * 0.42}" fill="${esc(color || "#8795a7")}" stroke="#0e1015" stroke-width="2"/>
        <text x="${cx}" y="${cy + 4.5}" text-anchor="middle">${esc(TB.personajes.iniciales(nombre))}</text>
        ${barra ? `<rect x="${cx - 12}" y="${cy + C * 0.42 + 1}" width="24" height="4" rx="2" fill="#0e1015"/><rect x="${cx - 12}" y="${cy + C * 0.42 + 1}" width="${24 * Math.max(0, Math.min(1, (p.vida || 0) / max))}" height="4" rx="2" fill="${(p.vida || 0) / max > 0.34 ? "#1bc565" : "#ff5c5c"}"/>` : ""}
        ${es.map((e, i) => `<circle cx="${cx + C * 0.36 - i * 7}" cy="${cy - C * 0.36}" r="3.6" fill="${e.color}" stroke="#0e1015" stroke-width="1.4"/>`).join("")}
        ${cae ? `<path d="M${cx - 8} ${cy - 8}l16 16M${cx + 8} ${cy - 8}l-16 16" stroke="#0e1015" stroke-width="3"/>` : ""}
        <title>${esc(nombre)}</title></g>`;
    }).join("");
    return `<svg class="mapa-svg" viewBox="0 0 ${w * C} ${h * C}" style="overflow:hidden" role="img" aria-label="Mapa de ${w} por ${h} casillas">
      <defs>${dib.defs}<clipPath id="k-recorte"><rect width="${w * C}" height="${h * C}"/></clipPath><pattern id="rejilla" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C} 0H0V${C}" fill="none" stroke="rgba(14,12,8,.3)" stroke-width=".8"/></pattern></defs>
      <g clip-path="url(#k-recorte)">${dib.capas}${m.sinRejilla ? "" : `<rect width="${w * C}" height="${h * C}" fill="url(#rejilla)"/>`}
      <g filter="url(#f-sombra)">${fichasSvg}</g><g class="penumbra" filter="url(#f-niebla)">${penumbra.join("")}</g><g class="niebla" filter="url(#f-niebla)"${publico ? ' fill="#0b0c10"' : ""}>${tapada.join("")}</g></g>
      ${publico ? "" : marcasSvg(m)}${capaSvg(m)}</svg>`;
  }
  // Lo que solo ve el máster: las luces y las notas
  function marcasSvg(m) {
    const luces = (m.luces || []).map((l) => {
      const cx = l.x * C + C / 2, cy = l.y * C + C / 2;
      return `<g class="luz-mapa">${herramienta === "luces" && !mesa && location.hash === "#mapa" ? `<circle class="radio-luz" cx="${cx}" cy="${cy}" r="${(l.radio + 0.5) * C}"/>` : ""}
        <path class="llama" d="M${cx} ${cy - 9}c4 5 7 7.5 7 11.5a7 7 0 0 1-14 0c0-3.5 2.5-5 2.5-8 2 1 3 3 3 5 1-2 1.5-5 1.5-8.5z"/><title>Luz de ${l.radio} casillas</title></g>`;
    }).join("");
    const notas = (m.notas || []).map((n) => `<g class="nota-mapa"><rect x="${n.x * C + C - 15}" y="${n.y * C + 2}" width="13" height="13" rx="3"/><path d="M${n.x * C + C - 12} ${n.y * C + 6.5}h7M${n.x * C + C - 12} ${n.y * C + 10.5}h5"/><title>${esc(n.texto)}</title></g>`).join("");
    return luces + notas;
  }
  // La regla o el área de la Mesa (también en la tele)
  function capaSvg(m) {
    if (!capa || capa.mapa !== m.id) return "";
    const pc = (c) => [c.x * C + C / 2, c.y * C + C / 2];
    const [ax, ay] = pc(capa.a), [bx, by] = pc(capa.b);
    if (capa.tipo === "regla") {
      const n = TB.vision.medir(capa.a, capa.b), txt = n === 1 ? "1 casilla" : n + " casillas", ancho = txt.length * 8 + 16;
      return `<g class="capa-regla"><line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}"/><circle cx="${ax}" cy="${ay}" r="5"/><circle cx="${bx}" cy="${by}" r="5"/>
        <g class="etiqueta"><rect x="${bx + 10}" y="${by - 26}" width="${ancho}" height="22" rx="6"/><text x="${bx + 10 + ancho / 2}" y="${by - 10}" text-anchor="middle">${txt}</text></g></g>`;
    }
    const idx = TB.vision.area(capa.forma, capa.a, capa.b, m.ancho, m.alto);
    return `<g class="capa-area">${idx.map((i) => `<rect x="${(i % m.ancho) * C + 1}" y="${Math.floor(i / m.ancho) * C + 1}" width="${C - 2}" height="${C - 2}" rx="4"/>`).join("")}<circle cx="${ax}" cy="${ay}" r="6"/></g>`;
  }
  // Quién queda dentro del área puesta
  function enArea(m) {
    if (!capa || capa.tipo !== "area" || capa.mapa !== m.id) return [];
    const idx = new Set(TB.vision.area(capa.forma, capa.a, capa.b, m.ancho, m.alto));
    return (m.fichas || []).filter((f) => idx.has(f.y * m.ancho + f.x)).map((f) => f.personaje && S.doc.personajes.find((p) => p.id === f.personaje)).filter(Boolean);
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
          ${herr("mover", "Mover", ICONOS.mover)}${herr("pintar", "Pintar", ICONOS.pintar)}${herr("niebla", "Niebla y visión", ICONOS.niebla)}${herr("fichas", "Fichas", ICONOS.ficha)}${herr("trazar", "Caminos y ríos", ICONOS.trazo)}${herr("luces", "Luces", ICONOS.luz)}${herr("notas", "Notas", ICONOS.nota)}
          <button class="herr" data-a="modoMesa">${ICONOS.mesa}<span>Modo mesa</span></button>
          <span class="zoom"><button class="herr" data-a="zoomMapa" data-d="-1" aria-label="Alejar" ${zoom <= 1 ? "disabled" : ""}>−</button><button class="herr" data-a="zoomMapa" data-d="1" aria-label="Acercar" ${zoom >= 3 ? "disabled" : ""}>+</button></span>
        </div>
        ${herramienta === "pintar" ? `<div class="paleta solo-master" role="radiogroup" aria-label="Terreno">${TERRENOS.map((t) => `<button class="pastilla ${t.id === pincel ? "activo" : ""}" data-a="pincel" data-t="${t.id}" role="radio" aria-checked="${t.id === pincel}"><i style="background:${t.color}"></i>${t.nombre}</button>`).join("")}
          <button class="pastilla interruptor" data-a="opcionMapa" data-o="sinRejilla" aria-pressed="${!m.sinRejilla}">${m.sinRejilla ? "" : "✓ "}Cuadrícula</button></div>` : ""}
        ${herramienta === "trazar" ? `<div class="paleta solo-master">${[["camino", "Camino"], ["rio", "Río"]].map(([t, n]) => `<button class="pastilla ${!trazoBorrar && trazoTipo === t ? "activo" : ""}" data-a="trazoTipo" data-t="${t}" aria-pressed="${!trazoBorrar && trazoTipo === t}"><i style="background:${t === "rio" ? "#2d6aa0" : "#b4956a"}"></i>${n}</button>`).join("")}
          ${[[0.7, "Fino"], [1.1, "Normal"], [1.8, "Ancho"]].map(([a, n]) => `<button class="pastilla ${trazoAncho === a ? "activo" : ""}" data-a="trazoAncho" data-v="${a}" aria-pressed="${trazoAncho === a}">${n}</button>`).join("")}
          <button class="pastilla ${trazoBorrar ? "activo" : ""}" data-a="trazoBorrar" aria-pressed="${trazoBorrar}">Borrar trazos</button>
          ${(m.trazos || []).length ? '<button class="pastilla" data-a="trazoDeshacer">Deshacer el último</button>' : ""}</div>
          <p class="nota solo-master">${trazoBorrar ? "Toca un camino o un río para borrarlo." : "Dibuja con el dedo o el ratón: el trazo se suaviza solo. Son de adorno: no tapan la vista ni cortan el paso."}</p>` : ""}
        ${herramienta === "niebla" ? `<div class="paleta solo-master"><button class="pastilla ${nieblaModo === "quitar" ? "activo" : ""}" data-a="nieblaModo" data-m="quitar">Destapar</button><button class="pastilla ${nieblaModo === "poner" ? "activo" : ""}" data-a="nieblaModo" data-m="poner">Tapar</button>
          <button class="pastilla" data-a="nieblaTodo" data-v="1">Tapar todo</button><button class="pastilla" data-a="nieblaTodo" data-v="0">Destapar todo</button>
          <button class="pastilla interruptor" data-a="opcionMapa" data-o="vision" aria-pressed="${!!m.vision}">${m.vision ? "✓ " : ""}Los jugadores descubren el mapa</button>
          <button class="pastilla interruptor" data-a="opcionMapa" data-o="oscuro" aria-pressed="${!!m.oscuro}">${m.oscuro ? "✓ " : ""}A oscuras</button></div>
          <p class="nota solo-master">${m.vision ? `Las fichas de los jugadores quitan la niebla de lo que ven; los muros y las puertas cerradas tapan.${m.oscuro ? " A oscuras solo se ve con luz: una antorcha o una luz del mapa." : ""} En penumbra, lo ya visto.` : "Quita la niebla a mano, o deja que la quiten los jugadores al moverse."}</p>` : ""}
        ${herramienta === "luces" ? `<div class="paleta solo-master" role="radiogroup" aria-label="Lo que alumbra">${[2, 4, 6].map((r) => `<button class="pastilla ${radioLuz === r ? "activo" : ""}" data-a="radioLuz" data-r="${r}" role="radio" aria-checked="${radioLuz === r}">${r} casillas</button>`).join("")}</div>
          <p class="nota solo-master">Toca una casilla para poner o quitar una luz: una antorcha en la pared, una hoguera…${m.oscuro ? "" : " Se notan con el mapa a oscuras."}</p>` : ""}
        ${herramienta === "notas" ? `<p class="nota solo-master">Toca una casilla para apuntar lo que hay: una trampa, un cofre, un secreto. Solo las ves tú.</p>` : ""}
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
    return `<div class="mapa-marco ${mesa ? "en-mesa" : ""} herr-${modo === "jugar" ? mesaHerr : herramienta}" id="mapa-marco" style="--zoom:${mesa ? 1 : zoom}">${svgMapa(m)}
      ${mesa ? `<button class="salir-mesa" data-a="modoMesa" aria-label="Salir de la pantalla completa">✕</button>` : ""}</div>`;
  }
  const ICONOS = {
    mover: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
    pintar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c4 0 6-2 6-5l9-9a2.1 2.1 0 0 0-3-3l-9 9c-3 0-5 2-5 5"/></svg>',
    niebla: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16h14M3 12h12M7 20h12M6 8a6 6 0 0 1 11.5-1.5"/></svg>',
    ficha: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    mesa: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
    regla: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17 17 3l4 4L7 21l-4-4ZM7 13l2 2M10 10l2 2M13 7l2 2"/></svg>',
    area: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.6"/></svg>',
    senal: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="8"/></svg>',
    nota: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v11l-5 5H5V4ZM14 20v-5h5M8.5 9h7M8.5 12.5h4"/></svg>',
    trazo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c2-6 7-3 9-8s5-6 7-8"/></svg>',
    luz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 4 6.5 6.5 6.5 11a6.5 6.5 0 0 1-13 0c0-3 2-4.5 2-7.5 2 1 3 3 3 5 1-2 1.5-5 1.5-8.5Z"/></svg>',
  };

  // ── La barra de la Mesa: mover, medir, área y señalar ──
  function barraMesa() {
    const b = (id, nombre, icono) => `<button class="herr ${mesaHerr === id ? "activo" : ""}" data-a="herrMesa" data-h="${id}" aria-pressed="${mesaHerr === id}" aria-label="${nombre}">${icono}<span>${nombre}</span></button>`;
    const ayuda = { medir: "Arrastra para medir: la tele también lo ve.", senal: "Toca una casilla: parpadea aquí y en la tele.", area: "Arrastra desde el centro. Se queda hasta que la quites." }[mesaHerr];
    return `<div class="herr-mesa solo-master" role="toolbar" aria-label="Herramientas de la mesa">${b("mover", "Mover", ICONOS.mover)}${b("medir", "Medir", ICONOS.regla)}${b("area", "Área", ICONOS.area)}${b("senal", "Señalar", ICONOS.senal)}
      ${mesaHerr === "area" ? `<span class="formas" role="radiogroup" aria-label="Forma">${[["circulo", "Círculo"], ["cono", "Cono"]].map(([f, n]) => `<button class="pastilla ${formaArea === f ? "activo" : ""}" data-a="formaArea" data-f="${f}" role="radio" aria-checked="${formaArea === f}">${n}</button>`).join("")}</span>` : ""}</div>
      ${ayuda ? `<p class="nota solo-master ayuda-mesa">${ayuda}</p>` : ""}`;
  }
  // Debajo del mapa: a quién pilla el área, y quitarle vida a todos
  function panelMesa(m) {
    if (!m || !capa || capa.tipo !== "area" || capa.mapa !== m.id) return "";
    const ps = enArea(m), r = Math.round(Math.hypot(capa.b.x - capa.a.x, capa.b.y - capa.a.y));
    return `<article class="tarjeta panel-area solo-master"><span><b>${capa.forma === "cono" ? "Cono de " + r : "Círculo de radio " + r} ${r === 1 ? "casilla" : "casillas"}</b>
        <small>${ps.length ? "Pilla a " + esc(ps.map((p) => p.nombre).join(", ")) : "No pilla a nadie"}</small></span>
      <span class="ficha-acciones">${ps.length ? [1, 2, 3].map((n) => `<button class="btn" data-a="danoArea" data-d="${n}" aria-label="Quitar ${n} de vida a todos">−${n}</button>`).join("") : ""}<button class="btn" data-a="quitarArea">Quitar</button></span></article>`;
  }

  // La tele, al día mientras se arrastra (como mucho unas 8 veces por segundo)
  let tTele = 0, tTeleT = null;
  function enviarTele() {
    if (!TB.pantalla) return;
    const t = Date.now();
    clearTimeout(tTeleT);
    if (t - tTele < 120) { tTeleT = setTimeout(enviarTele, 130); return; }
    tTele = t; TB.pantalla.enviar();
    if (TB.invitar) TB.invitar.enviar();
  }

  // Notas del máster: verla, cambiarla o borrarla
  function abrirNota(m, n, c) {
    TB.ui.hoja(`<h3>${n ? "Nota" : "Nueva nota"}</h3><p class="suave">Solo la ves tú: no sale en la pantalla de los jugadores.</p><form class="form" id="f-nota">
      <label>Qué hay aquí <textarea name="texto" rows="4" maxlength="600" required placeholder="Una trampa de foso: difícil 5+ para verla">${n ? esc(n.texto) : ""}</textarea></label>
      <div class="botones">${n ? '<button type="button" class="btn texto-peligro" data-a="_borrarNota">Borrar</button>' : ""}<button type="button" class="btn" data-a="_cerrar">Cerrar</button><button class="btn primario">Guardar</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    TB.acc._borrarNota = () => { TB.ui.cerrarHoja(); A.cambiarItem("mapas", m.id, (y) => { y.notas = (y.notas || []).filter((k) => k.id !== n.id); }); };
    $("#f-nota").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const texto = ev.target.texto.value.trim();
      TB.ui.cerrarHoja();
      if (!texto) return;
      A.cambiarItem("mapas", m.id, (y) => {
        y.notas = y.notas || [];
        const ya = n && y.notas.find((k) => k.id === n.id);
        if (ya) ya.texto = texto; else y.notas.push({ id: U.uid(), x: c.x, y: c.y, texto });
      });
    });
  }

  // ── Tocar y arrastrar sobre el mapa ──
  function conectar(modo) {
    const marco = $("#mapa-marco"), svg = marco && marco.querySelector("svg"), m = mapaActual();
    const util = modo === "jugar" ? mesaHerr : "";
    const herramienta = modo === "jugar" ? "mover" : herramientaElegida();
    document.body.classList.toggle("modo-mesa", !!(mesa && m));
    if (!svg || !m) return;
    const borrador = { celdas: m.celdas, niebla: m.niebla, fichas: JSON.parse(JSON.stringify(m.fichas || [])), trazos: JSON.parse(JSON.stringify(m.trazos || [])) };
    // El punto exacto (en casillas, con decimales), para los trazos
    const punto = (ev, s) => {
      const pt = (s || svg).createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform((s || svg).getScreenCTM().inverse());
      return [Math.round(Math.max(0, Math.min(m.ancho, q.x / C)) * 100) / 100, Math.round(Math.max(0, Math.min(m.alto, q.y / C)) * 100) / 100];
    };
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
      // En la Mesa: medir, un área o señalar
      if ((util === "medir" || util === "area") && c) {
        capa = { tipo: util === "medir" ? "regla" : "area", forma: formaArea, mapa: m.id, a: c, b: c };
        accion = { tipo: "capa" };
        repintarSvg(); enviarTele();
        try { marco.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
        ev.preventDefault();
        return;
      }
      if (util === "senal") {
        if (c) { TB.efectos.senal(marco.querySelector("svg"), c.x * C + C / 2, c.y * C + C / 2); if (TB.pantalla) TB.pantalla.senal(c.x * C + C / 2, c.y * C + C / 2); }
        return;
      }
      const g = ev.target.closest("[data-ficha]");
      const celda = c ? m.celdas[c.y * m.ancho + c.x] : "", nota = c && (m.notas || []).find((n) => n.x === c.x && n.y === c.y);
      // Luces y notas (en el editor)
      if (!mesa && herramienta === "luces" && c) {
        A.cambiarItem("mapas", m.id, (y) => {
          const ls = y.luces || [], ya = ls.find((l) => l.x === c.x && l.y === c.y);
          y.luces = ya ? ls.filter((l) => l !== ya) : ls.concat({ id: U.uid(), x: c.x, y: c.y, radio: radioLuz });
          explorarEn(y);
        });
        return;
      }
      if (!mesa && herramienta === "notas" && c) { abrirNota(m, nota, c); return; }
      // Caminos y ríos: dibujar uno, o borrar el que se toque
      if (!mesa && herramienta === "trazar") {
        const p = punto(ev);
        if (trazoBorrar) {
          const t = trazoCerca(m.trazos || [], p);
          if (t) A.cambiarItem("mapas", m.id, (y) => { y.trazos = (y.trazos || []).filter((k) => k.id !== t.id); });
          return;
        }
        borrador.trazos.push({ id: U.uid(), tipo: trazoTipo, ancho: trazoAncho, puntos: [p] });
        accion = { tipo: "trazo" };
        try { marco.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
        ev.preventDefault();
        return;
      }
      // Sin ficha debajo: una puerta se abre o se cierra; una nota se lee
      if (!g && c && (herramienta === "mover" || mesa)) {
        if (celda === "p" || celda === "o") {
          const i = c.y * m.ancho + c.x;
          A.cambiarItem("mapas", m.id, (y) => { y.celdas = y.celdas.slice(0, i) + (celda === "p" ? "o" : "p") + y.celdas.slice(i + 1); explorarEn(y); });
          return;
        }
        if (nota && !mesa) { abrirNota(m, nota, c); return; }
      }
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
      if (accion.tipo === "trazo") {
        const t = borrador.trazos[borrador.trazos.length - 1], p = punto(ev, svgActual), u = t.puntos[t.puntos.length - 1];
        if (Math.hypot(p[0] - u[0], p[1] - u[1]) >= 0.2) { t.puntos.push(p); cambio = true; repintarSvg(); }
        return;
      }
      const pt = svgActual.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform(svgActual.getScreenCTM().inverse());
      const c = { x: Math.floor(q.x / C), y: Math.floor(q.y / C) };
      if (c.x < 0 || c.y < 0 || c.x >= m.ancho || c.y >= m.alto) return;
      if (accion.tipo === "capa") {
        if (capa && (capa.b.x !== c.x || capa.b.y !== c.y)) { capa.b = c; repintarSvg(); enviarTele(); }
        return;
      }
      if (accion.tipo === "ficha") {
        const f = borrador.fichas.find((y) => y.id === accion.id);
        if (f && (f.x !== c.x || f.y !== c.y)) { f.x = c.x; f.y = c.y; cambio = true; repintarSvg(); }
      } else { aplicar(c); if (cambio) repintarSvg(); }
    };
    const soltar = () => {
      if (!accion) return;
      const a = accion; accion = null;
      if (a.tipo === "trazo") {
        const t = borrador.trazos[borrador.trazos.length - 1];
        cambio = false;
        if (t.puntos.length < 2) { borrador.trazos.pop(); repintarSvg(); return; }
        t.puntos = TB.dibujo.simplificar(t.puntos, 0.12);
        A.cambiarItem("mapas", m.id, (y) => { y.trazos = (y.trazos || []).concat(t); });
        return;
      }
      if (a.tipo === "capa") {
        // La regla se va sola al rato; el área se queda (y abajo, a quién pilla)
        if (capa && capa.tipo === "regla") { const esta = capa; setTimeout(() => { if (capa === esta) { capa = null; TB.app.render(true); } }, 2500); }
        else TB.app.render(true);
        return;
      }
      if (cambio) {
        cambio = false;
        A.cambiarItem("mapas", m.id, (y) => { y.celdas = borrador.celdas; y.niebla = borrador.niebla; y.fichas = borrador.fichas; explorarEn(y); });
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
    alDia(m);
  }

  // El trazo que pasa cerca de p (a menos de su medio ancho y un poco)
  function trazoCerca(ts, p) {
    const seg = (a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
      return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
    };
    for (let k = ts.length - 1; k >= 0; k--) {
      const t = ts[k];
      for (let i = 0; i < t.puntos.length - 1; i++) if (seg(t.puntos[i], t.puntos[i + 1]) <= (t.ancho || 1.1) / 2 + 0.35) return t;
    }
    return null;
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

  // Un jugador invitado mueve su ficha (invitar.js). Devuelve el error, o
  // null si se ha movido. Solo a una casilla pisable, libre y que vea o ya
  // esté explorada (sin límite de casillas: eso lo vigila el máster).
  function moverJugador(pjId, x, y) {
    const m = mapaActual(), p = S.doc.personajes.find((k) => k.id === pjId);
    if (!m || !p) return "No hay mapa";
    const f = (m.fichas || []).find((k) => k.personaje === pjId);
    if (!f) return "Tu ficha no está en este mapa";
    x = Math.floor(+x); y = Math.floor(+y);
    if (!(x >= 0 && y >= 0 && x < m.ancho && y < m.alto)) return "Esa casilla no está en el mapa";
    if (f.x === x && f.y === y) return null;
    const i = y * m.ancho + x, t = m.celdas[i] || ".";
    if (/[.mp]/.test(t) && m.celdas.replace(/\./g, "") !== "") return t === "p" ? "La puerta está cerrada" : "Por ahí no se puede pasar";
    if ((m.fichas || []).some((k) => k.x === x && k.y === y)) return "Esa casilla está ocupada";
    const v = vistaDe(m, null, pjId);
    if ((m.niebla || "")[i] === "1" && !(v && v[i])) return "No ves esa casilla";
    A.cambiarItem("mapas", m.id, (z) => { const g = (z.fichas || []).find((k) => k.id === f.id); if (g) { g.x = x; g.y = y; } explorarEn(z); });
    return null;
  }

  function nuevoMapa() {
    TB.ui.hoja(`<h3>Nuevo mapa</h3><form class="form" id="f-mapa">
      <label>Nombre <input name="nombre" required maxlength="40" placeholder="La cripta" autocomplete="off"></label>
      <div class="form-dos"><label>Ancho (casillas) <input name="ancho" inputmode="numeric" value="20"></label><label>Alto <input name="alto" inputmode="numeric" value="14"></label></div>
      <label>Empieza <select name="base"><option value=".">Vacío, para pintarlo</option><option value="s">Todo suelo (una sala)</option><option value="h">Todo hierba (exterior)</option></select></label>
      <label class="fila-check"><input type="checkbox" name="niebla" checked> Empezar tapado por la niebla</label>
      <label class="fila-check"><input type="checkbox" name="vision" checked> Los jugadores lo descubren al moverse (los muros tapan la vista)</label>
      <label class="fila-check"><input type="checkbox" name="oscuro"> A oscuras: solo se ve con luz</label>
      <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Crear</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    $("#f-mapa").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target, w = R.lim(Math.round(U.num(f.ancho.value) || 20), 6, 48), h = R.lim(Math.round(U.num(f.alto.value) || 14), 6, 40);
      const m = { id: U.uid(), partida: P.actual().id, nombre: f.nombre.value.trim() || "Mapa", ancho: w, alto: h,
        celdas: f.base.value.repeat(w * h), niebla: (f.niebla.checked ? "1" : "0").repeat(w * h), fichas: [],
        vision: f.vision.checked, oscuro: f.oscuro.checked, luces: [], notas: [], trazos: [] };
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
    opcionMapa: (el) => { const m = mapaActual(), o = el.dataset.o; A.cambiarItem("mapas", m.id, (y) => { y[o] = !y[o]; explorarEn(y); }); },
    trazoTipo: (el) => { trazoTipo = el.dataset.t; trazoBorrar = false; TB.app.render(true); },
    trazoAncho: (el) => { trazoAncho = +el.dataset.v; trazoBorrar = false; TB.app.render(true); },
    trazoBorrar: () => { trazoBorrar = !trazoBorrar; TB.app.render(true); },
    trazoDeshacer: () => { const m = mapaActual(); A.cambiarItem("mapas", m.id, (y) => { y.trazos = (y.trazos || []).slice(0, -1); }); },
    radioLuz: (el) => { radioLuz = +el.dataset.r; TB.app.render(true); },
    herrMesa: (el) => { mesaHerr = el.dataset.h; if (capa && capa.tipo === "regla") capa = null; TB.app.render(true); },
    formaArea: (el) => { formaArea = el.dataset.f; if (capa && capa.tipo === "area") capa.forma = formaArea; TB.app.render(true); },
    quitarArea: () => { capa = null; TB.app.render(true); },
    danoArea: (el) => {
      const m = mapaActual(), ids = enArea(m).map((p) => p.id), n = +el.dataset.d, t = Date.now();
      A.cambiar((d) => ids.forEach((id) => { const p = d.personajes.find((x) => x.id === id); if (p) TB.cronica.vida(d, p, -n, t); }));
      TB.ui.aviso(`−${n} de vida a ${ids.length === 1 ? "1" : ids.length}`);
    },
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
  TB.mapa = { TERRENOS, svgMapa, marco, conectar, colocar, moverJugador, ICONOS, barraMesa, panelMesa, vistaDe, C, actual: () => mapaActual(), zoom: () => zoom };
})();
