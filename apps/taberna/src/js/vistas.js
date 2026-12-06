/*
 * Taberna — Las vistas de la mesa: partidas, dados, personajes, tienda y
 * diario (el mapa va en mapa.js). Todo es de la partida elegida.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const U = TB.u, A = TB.almacen, R = TB.reglas, P = TB.partida, esc = U.esc, $ = TB.ui.$;
  const S = A.S;

  const TIPOS = [["pj", "Jugador"], ["pnj", "PNJ"], ["criatura", "Criatura"]];
  const COLORES = ["#ff5c5c", "#f6b94b", "#50c99c", "#31b9b0", "#599cf3", "#a78bf7", "#f572b4", "#8795a7", "#c9853f"];
  const tipoNombre = (t) => (TIPOS.find((x) => x[0] === t) || TIPOS[0])[1];
  const iniciales = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const ficha = (p, cl) => `<span class="ficha ${cl || ""}" style="--c:${esc(p.color || "#8795a7")}" aria-hidden="true">${esc(iniciales(p.nombre))}</span>`;
  const personajes = () => P.de("personajes").slice().sort((a, b) => TIPOS.findIndex((t) => t[0] === a.tipo) - TIPOS.findIndex((t) => t[0] === b.tipo));

  // La cabecera de cada vista, con la partida y el enlace para cambiarla
  const cabeza = (titulo, texto) => `<section class="cabeza"><h1>${esc(titulo)}</h1>
    <p>${texto ? esc(texto) + " · " : ""}<a class="enlace" href="#partidas">${esc(P.actual().nombre)} ›</a></p></section>`;

  // ── Partidas ──
  TB.vistas.partidas = {
    html() {
      const xs = S.doc.partidas, vivas = xs.filter((p) => !p.archivada), act = P.actual();
      if (!vivas.length) return `<section class="cabeza"><h1>Tu primera partida</h1><p>Dale un nombre. Luego añades los personajes, la tienda y el mapa.</p></section>
        <form class="tarjeta form" id="f-partida-nueva"><label>Nombre de la partida <input name="nombre" required maxlength="60" placeholder="La cripta del rey" autocomplete="off"></label>
          <button class="btn primario">Crear partida</button></form>
        <article class="tarjeta reglas-resumen"><h3>Las reglas, en corto</h3>
          <p>Se tira <b>un dado de seis</b>. Fácil: 3 o más. Medio: 4 o más. Difícil: 5 o más.</p>
          <p>Cada personaje tiene <b>vida</b> y <b>oro</b>. En la tienda se compran objetos que curan, suman a las tiradas o dan más vida.</p></article>`;
      const fila = (p) => {
        const n = S.doc.personajes.filter((x) => x.partida === p.id && x.tipo === "pj").length, t = S.doc.tiradas.filter((x) => x.partida === p.id).length;
        return `<article class="tarjeta partida ${act && p.id === act.id ? "elegida" : ""}">
          <div class="tarjeta-cab"><h3>${esc(p.nombre)}</h3>${act && p.id === act.id ? '<span class="etiqueta">Jugando</span>' : ""}</div>
          <p class="suave">${n} ${n === 1 ? "jugador" : "jugadores"} · ${t} ${t === 1 ? "tirada" : "tiradas"} · desde el ${esc(U.fecha(p.creado))}</p>
          <div class="botones">${act && p.id === act.id ? '<a class="btn primario" href="#mapa">Ir a la mesa</a>' : `<button class="btn primario" data-a="elegirPartida" data-id="${esc(p.id)}">Jugar esta</button>`}
            <button class="btn" data-a="editarPartida" data-id="${esc(p.id)}">Cambiar nombre</button>
            <button class="btn texto-peligro" data-a="archivarPartida" data-id="${esc(p.id)}">Archivar</button></div>
        </article>`;
      };
      const archivadas = xs.filter((p) => p.archivada);
      return `<section class="cabeza"><h1>Partidas</h1><p>Cada una con sus personajes, su tienda, sus mapas y su diario.</p></section>
        ${vivas.map(fila).join("")}
        <button class="btn ancho" data-a="nuevaPartida">+ Nueva partida</button>
        ${archivadas.length ? `<h2>Archivadas</h2>${archivadas.map((p) => `<div class="tarjeta fila-arch"><span>${esc(p.nombre)}</span><button class="btn" data-a="recuperarPartida" data-id="${esc(p.id)}">Recuperar</button></div>`).join("")}` : ""}`;
    },
    alPintar() {
      const f = $("#f-partida-nueva");
      if (f) f.addEventListener("submit", (ev) => { ev.preventDefault(); crearPartida(f.nombre.value.trim()); });
    },
  };
  function crearPartida(nombre) {
    if (!nombre) return;
    const t = Date.now(), id = U.uid();
    A.cambiar((d) => {
      d.partidas.push({ id, nombre, creado: t, mod: t });
      R.TIENDA.forEach((o, i) => d.objetos.push(Object.assign({ id: U.uid(), partida: id, creado: t + i, mod: t }, o)));
      d.ajustes.partida = id; d.ajustes.mod = t;
    }, { render: false });
    location.hash = "#personajes";
    TB.app.render(true);
    TB.ui.aviso("Partida creada, con su tienda. Ahora, los personajes");
  }
  Object.assign(TB.acc, {
    elegirPartida: (el) => { A.cambiarAjustes((a) => { a.partida = el.dataset.id; }, { render: false }); location.hash = "#mapa"; TB.app.render(true); },
    nuevaPartida() {
      TB.ui.hoja(`<h3>Nueva partida</h3><form class="form" id="f-np"><label>Nombre <input name="nombre" required maxlength="60" autocomplete="off"></label>
        <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Crear</button></div></form>`);
      TB.acc._cerrar = () => TB.ui.cerrarHoja();
      $("#f-np").addEventListener("submit", (ev) => { ev.preventDefault(); TB.ui.cerrarHoja(); crearPartida(ev.target.nombre.value.trim()); });
    },
    editarPartida(el) {
      const p = S.doc.partidas.find((x) => x.id === el.dataset.id);
      TB.ui.hoja(`<h3>Cambiar nombre</h3><form class="form" id="f-ep"><label>Nombre <input name="nombre" required maxlength="60" value="${esc(p.nombre)}"></label>
        <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div></form>`);
      TB.acc._cerrar = () => TB.ui.cerrarHoja();
      $("#f-ep").addEventListener("submit", (ev) => { ev.preventDefault(); TB.ui.cerrarHoja(); A.cambiarItem("partidas", p.id, (x) => { x.nombre = ev.target.nombre.value.trim() || x.nombre; }); });
    },
    async archivarPartida(el) {
      const p = S.doc.partidas.find((x) => x.id === el.dataset.id);
      if (!(await TB.ui.confirmar("¿Archivar «" + p.nombre + "»?", { detalle: "No se borra nada: la recuperas cuando quieras.", si: "Archivar" }))) return;
      A.cambiarItem("partidas", p.id, (x) => { x.archivada = true; });
    },
    recuperarPartida: (el) => A.cambiarItem("partidas", el.dataset.id, (x) => { x.archivada = false; }),
  });

  // ── Dados ──
  let quien = "", dif = "medio", ultima = null;
  const PUNTOS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
  const cara = (n, cl) => `<svg class="cara ${cl || ""}" viewBox="0 0 100 100" role="img" aria-label="Un ${n}"><rect x="4" y="4" width="92" height="92" rx="18"/>${PUNTOS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</svg>`;
  function textoResultado(t) {
    if (t.exito == null) return t.critico ? "¡Un 6!" : t.pifia ? "Un 1…" : "";
    return (t.exito ? "Éxito" : "Fallo") + (t.critico ? " · ¡crítico!" : t.pifia ? " · pifia" : "");
  }
  function filaTirada(t) {
    const d = R.dificultad(t.dificultad);
    return `<li class="tirada ${t.exito === true ? "ok" : t.exito === false ? "mal" : ""}">
      ${cara(t.dado, "mini")}
      <span class="tirada-texto"><b>${esc(t.nombre || "Máster")}</b>${t.motivo ? " · " + esc(t.motivo) : ""}
        <small>${t.bono ? `${t.dado} + ${t.bono} = ${t.total}` : `Sacó ${t.dado}`}${d ? ` · ${d.nombre.toLowerCase()} (${d.umbral}+)` : ""} · ${esc(U.hora(t.t))}</small></span>
      <span class="tirada-res">${esc(textoResultado(t) || String(t.total))}</span></li>`;
  }
  TB.vistas.dados = {
    html() {
      const ps = personajes(), log = P.de("tiradas").slice(-60).reverse();
      if (quien && !ps.some((p) => p.id === quien)) quien = "";
      const p = ps.find((x) => x.id === quien), b = p ? R.bono(S.doc, p) : 0;
      return cabeza("Dados", "Un dado de seis")
        + `<div class="dos-col">
        <article class="tarjeta tirador">
          <span class="rotulo">¿Quién tira?</span>
          <div class="chips">${['<button class="chip ' + (!quien ? "activo" : "") + '" data-a="quienTira" data-id="" aria-pressed="' + !quien + '">Máster</button>'].concat(ps.map((x) =>
            `<button class="chip con-ficha ${x.id === quien ? "activo" : ""}" data-a="quienTira" data-id="${esc(x.id)}" aria-pressed="${x.id === quien}">${ficha(x, "peque")}${esc(x.nombre)}</button>`)).join("")}</div>
          <span class="rotulo">Dificultad</span>
          <div class="segmentado" role="group" aria-label="Dificultad">${[{ id: "", nombre: "Sin", umbral: null }].concat(R.DIFICULTADES).map((d) =>
            `<button class="${d.id === dif ? "activo" : ""}" data-a="difTira" data-id="${d.id}" aria-pressed="${d.id === dif}">${d.nombre}${d.umbral ? " " + d.umbral + "+" : ""}</button>`).join("")}</div>
          <label class="form"><span class="rotulo">Para qué (opcional)</span><input id="motivo" maxlength="60" placeholder="Abrir la puerta" autocomplete="off"></label>
          ${b ? `<p class="nota">${esc(p.nombre)} suma +${b} por sus objetos.</p>` : ""}
          <div class="resultado ${ultima ? (ultima.exito === true ? "ok" : ultima.exito === false ? "mal" : "") : "vacio"}" id="resultado" aria-live="polite">
            ${ultima ? `${cara(ultima.dado)}<div><b>${ultima.exito == null ? ultima.total : esc(textoResultado(ultima))}</b><small>${ultima.bono ? `${ultima.dado} + ${ultima.bono} = ${ultima.total}` : `Sacó ${ultima.dado}`}${ultima.umbral ? ` · necesitaba ${ultima.umbral}` : ""}</small></div>` : `${cara(6, "apagada")}<div><b>Listo</b><small>Pulsa Tirar</small></div>`}
          </div>
          <button class="btn primario grande ancho" data-a="tirar">Tirar el dado</button>
        </article>
        <div>
          <div class="seccion-cab"><span>Registro</span>${log.length ? '<button class="enlace" data-a="limpiarTiradas">Vaciar</button>' : ""}</div>
          ${log.length ? `<ul class="tarjeta registro">${log.map(filaTirada).join("")}</ul>` : '<p class="vacio">Aquí saldrá cada tirada: quién, para qué y qué sacó.</p>'}
        </div></div>`;
    },
  };
  // Tirar, con un pequeño baile del dado
  function tirar(opc) {
    const o = Object.assign({ quien, dif, motivo: ($("#motivo") || {}).value || "" }, opc);
    const p = S.doc.personajes.find((x) => x.id === o.quien);
    const t = R.tirar(o.dif, p ? R.bono(S.doc, p) : 0);
    const ap = { id: U.uid(), partida: P.actual().id, quien: p ? p.id : null, nombre: p ? p.nombre : "Máster", motivo: o.motivo.trim(), dificultad: o.dif || null, t: Date.now(), ...t };
    const caja = $("#resultado"), quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fin = () => {
      ultima = ap;
      A.anadir("tiradas", ap);
      if (navigator.vibrate) navigator.vibrate(ap.exito === false ? [30, 60, 30] : 25);
      if (opc && opc.aviso) TB.ui.aviso(`${ap.nombre}: ${ap.total}${ap.exito == null ? "" : " · " + textoResultado(ap)}`, ap.exito === false ? "var(--peligro)" : "var(--ok)");
    };
    if (!caja || quieto) return fin();
    caja.classList.add("rodando");
    let n = 0;
    const iv = setInterval(() => {
      const c = caja.querySelector(".cara");
      if (c) c.outerHTML = cara(R.d6(), "girando");
      if (++n >= 7) { clearInterval(iv); caja.classList.remove("rodando"); fin(); }
    }, 70);
  }
  Object.assign(TB.acc, {
    quienTira: (el) => { quien = el.dataset.id; TB.app.render(true); },
    difTira: (el) => { dif = el.dataset.id; TB.app.render(true); },
    tirar: () => tirar(),
    async limpiarTiradas() {
      if (!(await TB.ui.confirmar("¿Vaciar el registro de tiradas?", { detalle: "Se borran las de esta partida.", si: "Vaciar", peligro: true }))) return;
      const ids = P.de("tiradas").map((x) => x.id), t = Date.now();
      A.cambiar((d) => { d.tiradas = d.tiradas.filter((x) => ids.indexOf(x.id) < 0); ids.forEach((id) => { d.borrados[id] = t; }); });
      ultima = null;
    },
  });

  // ── Personajes ──
  let filtro = "", buscado = "";
  function tarjetaPersonaje(p) {
    const max = R.vidaMax(S.doc, p), vida = p.vida || 0, b = R.bono(S.doc, p), cae = vida <= 0;
    const objs = (p.objetos || []).map((x) => ({ x, o: R.objetoDe(S.doc, x.objeto) })).filter((y) => y.o);
    return `<article class="tarjeta personaje ${cae ? "caido" : ""}" id="p-${esc(p.id)}">
      <div class="personaje-cab">${ficha(p)}<span><b>${esc(p.nombre)}</b><small>${tipoNombre(p.tipo)}${b ? " · +" + b + " a las tiradas" : ""}${cae ? " · fuera de combate" : ""}</small></span>
        <button class="icono" data-a="editarPersonaje" data-id="${esc(p.id)}" aria-label="Editar ${esc(p.nombre)}">⋯</button></div>
      <div class="contador vida"><span class="rotulo">Vida</span>
        <button class="icono" data-a="vida" data-id="${esc(p.id)}" data-d="-1" aria-label="Quitar 1 de vida a ${esc(p.nombre)}">−</button>
        <span class="barra-vida" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${vida}" aria-label="Vida"><i style="width:${max ? Math.min(100, (vida / max) * 100) : 0}%"></i><b>${vida} / ${max}</b></span>
        <button class="icono" data-a="vida" data-id="${esc(p.id)}" data-d="1" aria-label="Dar 1 de vida a ${esc(p.nombre)}">+</button></div>
      <div class="contador oro"><span class="rotulo">Oro</span>
        <button class="icono" data-a="oro" data-id="${esc(p.id)}" data-d="-1" aria-label="Quitar 1 de oro a ${esc(p.nombre)}">−</button>
        <b class="oro-cifra">${MONEDA}${p.oro || 0}</b>
        <button class="icono" data-a="oro" data-id="${esc(p.id)}" data-d="1" aria-label="Dar 1 de oro a ${esc(p.nombre)}">+</button>
        <button class="btn" data-a="oroCantidad" data-id="${esc(p.id)}">Más…</button></div>
      ${objs.length ? `<div class="objetos">${objs.map(({ x, o }) => `<span class="objeto">${esc(o.nombre)}${(x.cantidad || 1) > 1 ? " ×" + x.cantidad : ""}${o.efecto === "curar" ? ` <button class="enlace" data-a="usarObjeto" data-id="${esc(p.id)}" data-o="${esc(o.id)}">Usar</button>` : ""}</span>`).join("")}</div>` : ""}
      ${p.notas ? `<p class="suave notas-p">${esc(p.notas)}</p>` : ""}
      <div class="botones"><button class="btn" data-a="tirarPor" data-id="${esc(p.id)}">Tirar dado</button><a class="btn" href="#tienda">Tienda</a></div>
    </article>`;
  }
  TB.vistas.personajes = {
    html() {
      const q = buscado.toLowerCase(), xs = personajes().filter((p) => (!filtro || p.tipo === filtro) && (!q || p.nombre.toLowerCase().indexOf(q) >= 0));
      return cabeza("Personajes", "Vida, oro y objetos")
        + `<div class="chips">${[["", "Todos"]].concat(TIPOS.map(([id, n]) => [id, n === "Jugador" ? "Jugadores" : n === "Criatura" ? "Criaturas" : "PNJ"])).map(([id, n]) =>
          `<button class="chip ${id === filtro ? "activo" : ""}" data-a="filtroPersonajes" data-t="${id}" aria-pressed="${id === filtro}">${n}</button>`).join("")}</div>
        <button class="btn primario ancho" data-a="nuevoPersonaje">+ Nuevo personaje</button>
        <div class="rejilla-personajes">${xs.map(tarjetaPersonaje).join("") || `<p class="vacio">${q ? "Nadie se llama así." : "Aún no hay nadie. Crea a los jugadores y, si quieres, algún PNJ o criatura."}</p>`}</div>`;
    },
  };
  const MONEDA = '<svg class="moneda" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/></svg>';
  function formPersonaje(p) {
    const x = p || { nombre: "", tipo: "pj", vidaMax: 6, oro: 10, color: COLORES[S.doc.personajes.length % COLORES.length], notas: "" };
    TB.ui.hoja(`<h3>${p ? "Editar personaje" : "Nuevo personaje"}</h3><form class="form" id="f-pj">
      <label>Nombre <input name="nombre" required maxlength="40" value="${esc(x.nombre)}" autocomplete="off" placeholder="Aria"></label>
      <label>Es <select name="tipo">${TIPOS.map(([id, n]) => `<option value="${id}" ${id === x.tipo ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="form-dos"><label>Vida máxima <input name="vidaMax" inputmode="numeric" required value="${x.vidaMax}"></label>
        <label>Oro <input name="oro" inputmode="numeric" value="${x.oro || 0}"></label></div>
      <span class="rotulo">Color de su ficha</span>
      <div class="muestras" role="radiogroup" aria-label="Color">${COLORES.map((c) => `<label class="muestra ${c === x.color ? "elegida" : ""}" style="--c:${c}"><input type="radio" name="color" value="${c}" ${c === x.color ? "checked" : ""} aria-label="${c}"></label>`).join("")}</div>
      <label>Notas <textarea name="notas" rows="2" placeholder="Clase, pasado, lo que quieras">${esc(x.notas || "")}</textarea></label>
      <div class="botones">${p ? '<button type="button" class="btn peligro" data-a="_borrar">Borrar</button>' : '<button type="button" class="btn" data-a="_cerrar">Cancelar</button>'}<button class="btn primario">Guardar</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    const f = $("#f-pj");
    f.querySelectorAll('input[name="color"]').forEach((r) => r.addEventListener("change", () => f.querySelectorAll(".muestra").forEach((m) => m.classList.toggle("elegida", m.contains(r) && r.checked))));
    TB.acc._borrar = async () => {
      if (!(await TB.ui.confirmar("¿Borrar a " + p.nombre + "?", { detalle: "Se quita también del mapa.", si: "Borrar", peligro: true }))) return;
      const t = Date.now();
      A.cambiar((d) => { d.personajes = d.personajes.filter((y) => y.id !== p.id); d.borrados[p.id] = t; d.mapas.forEach((m) => { if ((m.fichas || []).some((k) => k.personaje === p.id)) { m.fichas = m.fichas.filter((k) => k.personaje !== p.id); m.mod = t; } }); });
    };
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const vmax = Math.max(1, Math.round(U.num(f.vidaMax.value) || 1)), oro = Math.max(0, Math.round(U.num(f.oro.value) || 0));
      const datos = { nombre: f.nombre.value.trim(), tipo: f.tipo.value, vidaMax: vmax, oro, color: (f.querySelector('input[name="color"]:checked') || {}).value || x.color, notas: f.notas.value.trim() };
      if (!datos.nombre) return;
      TB.ui.cerrarHoja();
      if (p) A.cambiarItem("personajes", p.id, (y) => { const sube = vmax - y.vidaMax; Object.assign(y, datos); y.vida = R.lim((y.vida || 0) + Math.max(0, sube), 0, R.vidaMax(S.doc, y)); });
      else A.anadir("personajes", Object.assign({ id: U.uid(), partida: P.actual().id, vida: vmax, objetos: [] }, datos));
    });
  }
  const conPersonaje = (el, fn) => A.cambiarItem("personajes", el.dataset.id, fn);
  Object.assign(TB.acc, {
    filtroPersonajes: (el) => { filtro = el.dataset.t; TB.app.render(true); },
    nuevoPersonaje: () => formPersonaje(null),
    editarPersonaje: (el) => formPersonaje(S.doc.personajes.find((x) => x.id === el.dataset.id)),
    vida: (el) => conPersonaje(el, (p) => { p.vida = R.lim((p.vida || 0) + +el.dataset.d, 0, R.vidaMax(S.doc, p)); }),
    oro: (el) => conPersonaje(el, (p) => { p.oro = Math.max(0, (p.oro || 0) + +el.dataset.d); }),
    oroCantidad(el) {
      const p = S.doc.personajes.find((x) => x.id === el.dataset.id);
      TB.ui.hoja(`<h3>Oro de ${esc(p.nombre)}</h3><p class="suave">Tiene ${p.oro || 0}.</p><form class="form" id="f-oro">
        <label>Cantidad <input name="n" inputmode="numeric" required value="10" autocomplete="off"></label>
        <div class="botones"><button type="button" class="btn" data-a="_quitarOro">Quitar</button><button class="btn primario">Dar</button></div></form>`);
      const f = $("#f-oro"), n = () => Math.max(0, Math.round(U.num(f.n.value) || 0));
      TB.acc._quitarOro = () => { TB.ui.cerrarHoja(); A.cambiarItem("personajes", p.id, (y) => { y.oro = Math.max(0, (y.oro || 0) - n()); }); };
      f.addEventListener("submit", (ev) => { ev.preventDefault(); TB.ui.cerrarHoja(); A.cambiarItem("personajes", p.id, (y) => { y.oro = (y.oro || 0) + n(); }); });
    },
    usarObjeto(el) {
      let cura = 0;
      A.cambiarItem("personajes", el.dataset.id, (p) => { cura = R.usar(S.doc, p, el.dataset.o) || 0; });
      TB.ui.aviso(cura ? "+" + cura + " de vida" : "Ya tenía la vida al máximo", "var(--ok)");
    },
    tirarPor: (el) => { quien = el.dataset.id; location.hash = "#dados"; },
  });

  // ── Tienda ──
  const efectoTexto = (o) => (o.efecto === "curar" ? `Cura ${o.valor}` : o.efecto === "bono" ? `+${o.valor} a las tiradas` : o.efecto === "vida" ? `+${o.valor} de vida máxima` : "");
  TB.vistas.tienda = {
    html() {
      const xs = P.de("objetos"), pjs = personajes().filter((p) => p.tipo === "pj");
      return cabeza("Tienda", "Se paga con oro")
        + (pjs.length ? `<div class="bolsas">${pjs.map((p) => `<span class="bolsa">${ficha(p, "peque")}${esc(p.nombre)} <b>${MONEDA}${p.oro || 0}</b></span>`).join("")}</div>` : "")
        + `<div class="rejilla-tienda">${xs.map((o) => `<article class="tarjeta articulo">
            <div class="tarjeta-cab"><h3>${esc(o.nombre)}</h3><b class="precio">${MONEDA}${o.precio}</b></div>
            <p class="suave">${esc(o.desc || efectoTexto(o) || "")}</p>
            <div class="botones"><button class="btn primario" data-a="comprar" data-id="${esc(o.id)}">Comprar</button><button class="icono" data-a="editarObjeto" data-id="${esc(o.id)}" aria-label="Editar ${esc(o.nombre)}">⋯</button></div>
          </article>`).join("") || '<p class="vacio">La tienda está vacía.</p>'}</div>
        <button class="btn ancho" data-a="nuevoObjeto">+ Nuevo objeto</button>`;
    },
  };
  function formObjeto(o) {
    const x = o || { nombre: "", precio: 5, efecto: "", valor: 1, desc: "" };
    TB.ui.hoja(`<h3>${o ? "Editar objeto" : "Nuevo objeto"}</h3><form class="form" id="f-obj">
      <label>Nombre <input name="nombre" required maxlength="40" value="${esc(x.nombre)}" autocomplete="off" placeholder="Arco"></label>
      <div class="form-dos"><label>Precio (oro) <input name="precio" inputmode="numeric" required value="${x.precio}"></label>
        <label>Cuánto <input name="valor" inputmode="numeric" value="${x.valor || 0}"></label></div>
      <label>Qué hace <select name="efecto">${R.EFECTOS.map((e) => `<option value="${e.id}" ${e.id === x.efecto ? "selected" : ""}>${e.nombre}</option>`).join("")}</select></label>
      <label>Descripción <input name="desc" maxlength="80" value="${esc(x.desc || "")}" placeholder="+1 a las tiradas con arco"></label>
      <div class="botones">${o ? '<button type="button" class="btn peligro" data-a="_borrar">Quitar de la tienda</button>' : '<button type="button" class="btn" data-a="_cerrar">Cancelar</button>'}<button class="btn primario">Guardar</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    TB.acc._borrar = () => { TB.ui.cerrarHoja(); A.borrar("objetos", o.id); };
    $("#f-obj").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target, datos = { nombre: f.nombre.value.trim(), precio: Math.max(0, Math.round(U.num(f.precio.value) || 0)), efecto: f.efecto.value, valor: Math.max(0, Math.round(U.num(f.valor.value) || 0)), desc: f.desc.value.trim() };
      if (!datos.nombre) return;
      TB.ui.cerrarHoja();
      if (o) A.cambiarItem("objetos", o.id, (y) => Object.assign(y, datos)); else A.anadir("objetos", Object.assign({ id: U.uid(), partida: P.actual().id }, datos));
    });
  }
  Object.assign(TB.acc, {
    nuevoObjeto: () => formObjeto(null),
    editarObjeto: (el) => formObjeto(S.doc.objetos.find((x) => x.id === el.dataset.id)),
    comprar(el) {
      const o = S.doc.objetos.find((x) => x.id === el.dataset.id), ps = personajes();
      if (!ps.length) { TB.ui.aviso("Primero crea algún personaje"); return; }
      TB.ui.menu(`${o.nombre} · ${o.precio} de oro. ¿Para quién?`, ps.map((p) => ({
        texto: `${p.nombre} (tiene ${p.oro || 0})`,
        fn: () => {
          let error = null;
          A.cambiarItem("personajes", p.id, (y) => { error = R.comprar(S.doc, y, o); });
          TB.ui.aviso(error || `${p.nombre} compra ${o.nombre}`, error ? "var(--peligro)" : "var(--ok)");
        },
      })));
    },
  });

  // ── Diario ──
  TB.vistas.diario = {
    html() {
      const xs = P.de("diario").slice().reverse();
      return cabeza("Diario", "Lo que va pasando")
        + `<form class="tarjeta form" id="f-diario"><label><span class="rotulo">Nueva entrada · ${esc(U.fechaLarga(Date.now()))}</span>
            <textarea name="texto" rows="3" required placeholder="Los aventureros llegan a la cripta. Aria encuentra una llave…"></textarea></label>
            <button class="btn primario">Apuntar</button></form>
          ${xs.map((x) => `<article class="tarjeta entrada-diario"><div class="tarjeta-cab"><small class="suave">${esc(U.fechaLarga(x.creado))} · ${esc(U.hora(x.creado))}</small>
            <button class="icono" data-a="menuDiario" data-id="${esc(x.id)}" aria-label="Opciones">⋯</button></div><p>${esc(x.texto).replace(/\n/g, "<br>")}</p></article>`).join("")}`;
    },
    alPintar() {
      const f = $("#f-diario");
      if (f) f.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const texto = f.texto.value.trim();
        if (texto) A.anadir("diario", { id: U.uid(), partida: P.actual().id, texto });
      });
    },
  };
  TB.acc.menuDiario = (el) => {
    const x = S.doc.diario.find((y) => y.id === el.dataset.id);
    TB.ui.menu("Entrada del diario", [
      { texto: "Editar", fn: () => {
        TB.ui.hoja(`<h3>Editar entrada</h3><form class="form" id="f-ed"><textarea name="texto" rows="6" required>${esc(x.texto)}</textarea>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div></form>`);
        TB.acc._cerrar = () => TB.ui.cerrarHoja();
        $("#f-ed").addEventListener("submit", (ev) => { ev.preventDefault(); TB.ui.cerrarHoja(); A.cambiarItem("diario", x.id, (y) => { y.texto = ev.target.texto.value.trim() || y.texto; }); });
      } },
      { texto: "Borrar", peligro: true, fn: () => A.borrar("diario", x.id) },
    ]);
  };

  TB.personajes = { ficha, iniciales, tirar, buscar(t) { buscado = t; filtro = ""; if (location.hash !== "#personajes") location.hash = "#personajes"; else TB.app.render(true); } };
})();
