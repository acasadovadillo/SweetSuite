/*
 * Taberna — La mesa: todo lo de jugar en una pantalla.
 *
 *   El mapa (para mover fichas; pintarlo va en #mapa), el grupo con su vida y
 *   su oro, y los dados con lo último que ha pasado. Si hay combate, en vez
 *   del grupo sale el orden de turnos, con Atacar y Siguiente turno.
 *   La sesión se empieza y se termina aquí; al terminarla sale su resumen y
 *   lo que escribas va al diario.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const U = TB.u, A = TB.almacen, R = TB.reglas, P = TB.partida, C = TB.cronica, K = TB.combate, esc = U.esc, $ = TB.ui.$;
  const S = A.S;

  let dif = "medio";   // la dificultad de las tiradas de la mesa (en este dispositivo)
  const per = (id) => S.doc.personajes.find((p) => p.id === id) || null;
  const fichaDe = (p, cl) => TB.personajes.ficha(p, cl);
  const enPie = K.enPie;
  const DADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="12" cy="12" r="1.2"/></svg>';
  const TELE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M7 10.5c1.5-2 3.5-2 5 0s3.5 2 5 0"/></svg>';
  const SONIDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>';
  const SIN_SONIDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/></svg>';
  const ESPADAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 17.5 21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4M5 21l-2-2"/></svg>';
  const defensaTexto = (p) => { const d = R.dificultad(p.defensa || "medio"); return d.nombre.toLowerCase() + " " + d.umbral + "+"; };
  const estadosHtml = (p) => (p.estados || []).map((id) => { const e = R.estado(id); return e ? `<span class="estado" style="--c:${e.color}" title="${esc(e.desc)}">${esc(e.nombre)}</span>` : ""; }).join("");

  // Una fila de la mesa: ficha, nombre, vida con − y +, y su dado
  function fila(p, opc) {
    opc = opc || {};
    const max = R.vidaMax(S.doc, p), v = p.vida || 0, cae = v <= 0, b = R.bono(S.doc, p);
    const pct = max ? Math.min(100, (v / max) * 100) : 0;
    return `<li class="fila-mesa ${opc.activo ? "activo" : ""} ${cae ? "caido" : ""}">
      ${opc.ini != null ? `<span class="ini" title="Iniciativa">${opc.ini}</span>` : ""}
      <button class="fila-mesa-quien" data-a="hojaPersonaje" data-id="${esc(p.id)}" aria-label="${esc(p.nombre)}: vida, estados y objetos">${fichaDe(p, "media")}
        <span><b>${esc(p.nombre)}</b><small>${opc.activo ? '<em class="su-turno">Su turno</em>' : cae ? (p.tipo === "criatura" ? "Derrotado" : "Fuera de combate") : esc(p.tipo === "criatura" ? "Defensa " + defensaTexto(p) : TB.personajes.tipoNombre(p.tipo)) + (b ? " · +" + b : "")}</small>
        ${(p.estados || []).length ? `<span class="estados">${estadosHtml(p)}</span>` : ""}</span></button>
      <span class="vida-mesa">
        <button class="icono" data-a="vida" data-id="${esc(p.id)}" data-d="-1" aria-label="Quitar 1 de vida a ${esc(p.nombre)}">−</button>
        <span class="barra-vida peque" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v}" aria-label="Vida de ${esc(p.nombre)}"><i style="width:${pct}%"></i><b>${v}/${max}</b></span>
        <button class="icono" data-a="vida" data-id="${esc(p.id)}" data-d="1" aria-label="Dar 1 de vida a ${esc(p.nombre)}">+</button>
      </span>
      ${opc.sinDado ? "" : `<button class="icono dado-fila" data-a="tirarMesa" data-id="${esc(p.id)}" aria-label="Tirar por ${esc(p.nombre)}" ${cae ? "disabled" : ""}>${DADO}</button>`}
    </li>`;
  }

  // ── Sin combate: el grupo ──
  function panelGrupo() {
    const ps = TB.personajes.lista().filter((p) => p.tipo !== "criatura" || enPie(p));
    return `<section class="tarjeta panel-mesa">
      <div class="tarjeta-cab"><h3>El grupo</h3><button class="btn primario" data-a="empezarCombate">${ESPADAS}Combate</button></div>
      ${ps.length ? `<ul class="lista-mesa">${ps.map((p) => fila(p)).join("")}</ul>` : `<p class="vacio">Aún no hay personajes. <a class="enlace" href="#personajes">Créalos</a>.</p>`}
    </section>`;
  }

  // ── Con combate: el orden de turnos ──
  function panelCombate(part) {
    const c = part.combate, act = K.activo(S.doc, part), sit = K.situacion(S.doc, part);
    const filas = c.orden.map((o, i) => { const p = per(o.id); return p ? fila(p, { ini: o.ini, activo: i === c.turno && !sit }) : ""; }).join("");
    return `<section class="tarjeta panel-mesa combate">
      <div class="tarjeta-cab"><h3>${ESPADAS}Combate · ronda ${c.ronda}</h3><button class="btn" data-a="terminarCombate">Terminar</button></div>
      ${sit ? `<div class="fin-combate ${sit}"><b>${sit === "victoria" ? "¡Victoria!" : "El grupo ha caído"}</b>
          <span>${sit === "victoria" ? "Han caído todas las criaturas." : "Ninguno de los jugadores sigue en pie."}</span>
          <button class="btn primario" data-a="terminarCombate">${sit === "victoria" ? "Repartir el botín" : "Terminar el combate"}</button></div>`
        : act ? `<div class="turno"><span class="turno-quien">${fichaDe(act, "media")}<span><small>Le toca a</small><b>${esc(act.nombre)}</b></span></span>
          <div class="turno-botones"><button class="btn primario" data-a="atacar">Atacar</button><button class="btn" data-a="tirarMesa" data-id="${esc(act.id)}">Tirar</button><button class="btn" data-a="siguienteTurno">Siguiente ›</button></div></div>` : ""}
      <ol class="lista-mesa orden">${filas}</ol>
      <button class="enlace unir" data-a="unirCombate">+ Se une alguien</button>
    </section>`;
  }

  // ── Los dados y lo último ──
  function panelDados(part) {
    const ult = C.cronica(S.doc, part.id, 0, null).slice(-6).reverse();
    const suena = TB.pantalla.sonidoActivo();
    return `<section class="tarjeta panel-mesa dados-mesa">
      <div class="dados-cab"><div class="segmentado" role="group" aria-label="Dificultad de las tiradas">${[{ id: "", nombre: "Sin" }].concat(R.DIFICULTADES).map((d) =>
        `<button class="${d.id === dif ? "activo" : ""}" data-a="difMesa" data-id="${d.id}" aria-pressed="${d.id === dif}">${d.nombre}${d.umbral ? " " + d.umbral + "+" : ""}</button>`).join("")}</div>
        <button class="icono boton-sonido" data-a="sonidoMesa" aria-pressed="${suena}" aria-label="${suena ? "Quitar el sonido de los dados" : "Poner el sonido de los dados"}" title="${suena ? "Sonido de los dados: sí" : "Sonido de los dados: no"}">${suena ? SONIDO : SIN_SONIDO}</button></div>
      <div class="resultado compacto ${TB.personajes.claseResultado()}" id="resultado" aria-live="polite">${TB.personajes.resultadoHtml()}</div>
      <button class="btn ancho" data-a="tirarMesa" data-id="">${DADO}Tira el máster</button>
      ${ult.length ? `<span class="rotulo">Lo último</span><ol class="lo-ultimo">${ult.map((x) => `<li><time>${esc(U.hora(x.t))}</time>${esc(C.linea(x))}</li>`).join("")}</ol>
        <a class="enlace" href="#diario">Toda la crónica ›</a>` : ""}
    </section>`;
  }

  // Invitar a los jugadores (invitar.js): cuántos hay conectados, y si alguien pide entrar
  function botonInvitar(part) {
    if (!TB.invitar) return "";
    const n = part.invitacion && part.invitacion.activa ? TB.invitar.conectados(part.id).length : 0, pend = (part.solicitudes || []).length;
    return `<button class="btn btn-invitar ${n ? "conectada" : ""}" data-a="invitar" data-id="${esc(part.id)}" title="Un enlace para el grupo de WhatsApp: cada jugador ve su ficha y la mesa en su móvil">${INVITAR}${n ? `${n} ${n === 1 ? "jugador" : "jugadores"}` : "Invitar"}${pend ? `<span class="globo" aria-label="${pend} piden entrar">${pend}</span>` : ""}</button>`;
  }
  const INVITAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M19 8v6M16 11h6"/></svg>';

  TB.vistas.mesa = {
    html() {
      const part = P.actual(), ses = C.abierta(S.doc, part.id), m = TB.mapa.actual();
      const mapas = P.de("mapas");
      return `<section class="cabeza solo-master"><h1>Mesa</h1><p><a class="enlace" href="#partidas">${esc(part.nombre)} ›</a></p></section>
        <div class="barra-sesion solo-master ${ses ? "viva" : ""}">
          <button class="btn btn-pantalla ${TB.pantalla.conectada() ? "conectada" : ""}" data-a="abrirPantalla" title="Una ventana para la tele o el segundo monitor: el mapa con la niebla, a quién le toca y las tiradas en grande">${TELE}${TB.pantalla.conectada() ? "Pantalla conectada" : "Pantalla de los jugadores"}</button>${botonInvitar(part)}${ses
          ? `<span class="punto-vivo" aria-hidden="true"></span><span><b>Sesión ${ses.numero}</b> · desde las ${esc(U.hora(ses.inicio))} · ${esc(U.duracion(Date.now() - ses.inicio))}</span><button class="btn" data-a="terminarSesion">Terminar sesión</button>`
          : `<span>Empieza la sesión y lo que pase se apuntará solo en el diario.</span><button class="btn primario" data-a="empezarSesion">Empezar sesión</button>`}</div>
        <div class="mesa ${part.combate ? "en-combate" : ""}">
          <div class="mesa-mapa">${m ? `
            <div class="mapa-barra solo-master">
              ${mapas.length > 1 ? `<div class="chips desliza">${mapas.map((x) => `<button class="chip ${x.id === m.id ? "activo" : ""}" data-a="elegirMapa" data-id="${esc(x.id)}" aria-pressed="${x.id === m.id}">${esc(x.nombre)}</button>`).join("")}</div>` : `<span class="mapa-nombre">${esc(m.nombre)}</span>`}
              <span class="mapa-botones"><button class="herr" data-a="zoomMapa" data-d="-1" aria-label="Alejar" ${TB.mapa.zoom() <= 1 ? "disabled" : ""}>−</button><button class="herr" data-a="zoomMapa" data-d="1" aria-label="Acercar" ${TB.mapa.zoom() >= 3 ? "disabled" : ""}>+</button>
                <button class="herr" data-a="modoMesa" aria-label="Pantalla completa">${TB.mapa.ICONOS.mesa}</button><a class="herr" href="#mapa" aria-label="Editar el mapa">${TB.mapa.ICONOS.pintar}</a></span>
            </div>${TB.mapa.barraMesa()}${TB.mapa.marco(m, "jugar")}${TB.mapa.panelMesa(m)}`
            : `<div class="tarjeta vacia"><h3>Sin mapa</h3><p class="suave">Se puede jugar sin él. Si quieres uno, píntalo casilla a casilla.</p><a class="btn" href="#mapa">Crear un mapa</a></div>`}
          </div>
          <div class="mesa-principal solo-master">${TB.invitar ? TB.invitar.htmlJugadores(part) : ""}${part.combate ? panelCombate(part) : panelGrupo()}</div>
          <div class="mesa-dados solo-master">${panelDados(part)}</div>
        </div>`;
    },
    alPintar() { TB.mapa.conectar("jugar"); },
  };

  // ── La hoja de un personaje: vida, oro, estados y objetos ──
  function hojaPersonaje(id) {
    const p = per(id);
    if (!p) return;
    const max = R.vidaMax(S.doc, p), objs = (p.objetos || []).map((x) => ({ x, o: R.objetoDe(S.doc, x.objeto) })).filter((y) => y.o);
    TB.ui.hoja(`<div class="hoja-pj-cab">${fichaDe(p)}<span><h3>${esc(p.nombre)}</h3><small class="suave">${esc(TB.personajes.tipoNombre(p.tipo))} · defensa ${esc(defensaTexto(p))} · daño ${p.dano || 1}${R.bono(S.doc, p) ? " · +" + R.bono(S.doc, p) + " a las tiradas" : ""}</small></span></div>
      <div class="contador vida"><span class="rotulo">Vida</span>
        <button class="icono" data-a="hVida" data-id="${esc(p.id)}" data-d="-1" aria-label="Quitar 1 de vida">−</button>
        <span class="barra-vida" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${p.vida || 0}" aria-label="Vida"><i style="width:${max ? Math.min(100, ((p.vida || 0) / max) * 100) : 0}%"></i><b>${p.vida || 0} / ${max}</b></span>
        <button class="icono" data-a="hVida" data-id="${esc(p.id)}" data-d="1" aria-label="Dar 1 de vida">+</button></div>
      <div class="contador oro"><span class="rotulo">Oro</span>
        <button class="icono" data-a="hOro" data-id="${esc(p.id)}" data-d="-1" aria-label="Quitar 1 de oro">−</button>
        <b class="oro-cifra">${TB.personajes.MONEDA}${p.oro || 0}</b>
        <button class="icono" data-a="hOro" data-id="${esc(p.id)}" data-d="1" aria-label="Dar 1 de oro">+</button></div>
      <span class="rotulo">Estados</span>
      <div class="chips">${R.ESTADOS.map((e) => { const si = R.tiene(p, e.id); return `<button class="chip estado-chip ${si ? "activo" : ""}" style="--c:${e.color}" data-a="hEstado" data-id="${esc(p.id)}" data-e="${e.id}" aria-pressed="${si}" title="${esc(e.desc)}"><i></i>${esc(e.nombre)}</button>`; }).join("")}</div>
      ${objs.length ? `<span class="rotulo">Lleva</span><div class="objetos">${objs.map(({ x, o }) => `<span class="objeto">${esc(o.nombre)}${(x.cantidad || 1) > 1 ? " ×" + x.cantidad : ""}${o.efecto === "curar" ? ` <button class="enlace" data-a="hUsar" data-id="${esc(p.id)}" data-o="${esc(o.id)}">Usar</button>` : ""}</span>`).join("")}</div>` : ""}
      <div class="botones"><button class="btn" data-a="_cerrar">Cerrar</button>${TB.invitar ? TB.invitar.botonSecretos(p) : ""}<button class="btn primario" data-a="hTirar" data-id="${esc(p.id)}" ${enPie(p) ? "" : "disabled"}>Tirar el dado</button></div>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
  }
  const enHoja = (fn) => (el) => { fn(el); hojaPersonaje(el.dataset.id); };

  // ── Tirar y atacar, con el baile del dado ──
  function tirarMesa(id) {
    TB.personajes.tirar({ quien: id || "", dif, motivo: "", aviso: !$("#resultado") || document.body.classList.contains("modo-mesa") });
  }
  function atacar(atacanteId, objetivoId) {
    TB.personajes.rodar(() => {
      let t = null, antes = null, sit = null;
      A.cambiar((d) => {
        const part = d.partidas.find((x) => x.id === P.actual().id);
        antes = K.situacion(d, part);
        t = K.atacar(d, part, atacanteId, objetivoId, Date.now());
        sit = K.situacion(d, part);
        TB.personajes.ponerUltima(t);
      });
      TB.pantalla.alTirar(t);
      if (navigator.vibrate) navigator.vibrate(t.dano ? 25 : [30, 60, 30]);
      if (sit && sit !== antes) TB.ui.aviso(sit === "victoria" ? "¡Victoria! Han caído todas las criaturas" : "El grupo ha caído", sit === "victoria" ? "var(--ok)" : "var(--peligro)");
      else if (!$("#resultado") || document.body.classList.contains("modo-mesa")) TB.ui.aviso(C.textoTirada(t), t.dano ? "var(--ok)" : "var(--peligro)");
    });
  }
  function avisarEventos(ev, part) {
    const act = K.activo(S.doc, part);
    const partes = ev.filter((e) => e.tipo !== "ronda").map((e) => (e.tipo === "veneno" ? `${e.nombre} pierde 1 por el veneno${e.cae ? " y cae" : ""}` : `${e.nombre} está aturdido y pierde el turno`));
    const ronda = ev.filter((e) => e.tipo === "ronda").pop();
    TB.ui.aviso([ronda ? "Ronda " + ronda.n : "", ...partes, act && enPie(act) ? "Le toca a " + act.nombre : ""].filter(Boolean).join(". "));
  }
  const partidaDe = (d) => d.partidas.find((x) => x.id === P.actual().id);
  function siguienteTurno() {
    let ev = [];
    A.cambiar((d) => { ev = K.siguiente(d, partidaDe(d), Date.now()); });
    avisarEventos(ev, P.actual());
  }

  // ── Empezar y terminar el combate ──
  function formCombate(unir) {
    const part = P.actual(), enCombate = part.combate ? part.combate.orden.map((o) => o.id) : [];
    const ps = TB.personajes.lista().filter((p) => enPie(p) && enCombate.indexOf(p.id) < 0), bes = P.de("bestiario");
    TB.ui.hoja(`<h3>${unir ? "Se une al combate" : "Empezar combate"}</h3><form class="form" id="f-combate">
      ${ps.length ? `<span class="rotulo">${unir ? "Quién se une" : "Quién lucha"}</span>
      <div class="lista-check">${ps.map((p) => `<label class="fila-check">${fichaDe(p, "peque")}<input type="checkbox" name="p" value="${esc(p.id)}" ${!unir && p.tipo !== "pnj" ? "checked" : ""}><span>${esc(p.nombre)} <small class="suave">${esc(TB.personajes.tipoNombre(p.tipo))} · ${p.vida || 0}/${R.vidaMax(S.doc, p)}</small></span></label>`).join("")}</div>` : ""}
      ${bes.length ? `<span class="rotulo">Del bestiario</span>
      <div class="lista-bestiario">${bes.map((b) => `<label class="fila-num"><span>${esc(b.nombre)} <small class="suave">${b.vidaMax} de vida · ${esc(defensaTexto(b))}${b.oro ? " · " + b.oro + " de oro" : ""}</small></span>
        <select name="b-${esc(b.id)}" aria-label="Cuántos ${esc(b.nombre)}">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${n}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
      ${unir ? "" : `<label>Si alguien saca un 1 al atacar <select name="pifia"><option value="nada">Solo falla</option><option value="dano" ${(part.reglas || {}).pifia === "dano" ? "selected" : ""}>Falla y se hace 1 de daño</option></select></label>`}
      <p class="error" id="combate-error"></p>
      <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Tirar iniciativa</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    $("#f-combate").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target, ids = [...f.querySelectorAll('input[name="p"]:checked')].map((x) => x.value);
      const saca = bes.map((b) => ({ b, n: +(f["b-" + b.id] || {}).value || 0 })).filter((x) => x.n > 0);
      if (!ids.length && !saca.length) { $("#combate-error").textContent = "Elige a alguien."; return; }
      TB.ui.cerrarHoja();
      let eventos = [], sesionNueva = null, nuevos = [];
      A.cambiar((d) => {
        const p = partidaDe(d), t = Date.now();
        saca.forEach(({ b, n }) => { nuevos = nuevos.concat(K.sacar(d, p, b, n, t)); });
        TB.mapa.colocar(d, nuevos);
        const todos = ids.concat(nuevos.map((x) => x.id));
        if (unir) { K.unir(d, p, todos, t); return; }
        if (!C.abierta(d, p.id)) sesionNueva = C.empezarSesion(d, p.id, t);
        p.reglas = Object.assign({}, p.reglas, { pifia: f.pifia.value });
        eventos = K.empezar(d, p, todos, t);
      });
      if (unir) { TB.ui.aviso(nuevos.length + ids.length === 1 ? "Se une al combate" : "Se unen al combate"); return; }
      const part2 = P.actual(), act = K.activo(S.doc, part2);
      TB.ui.aviso((sesionNueva ? `Empieza la sesión ${sesionNueva.numero}. ` : "") + "¡A luchar!" + (act ? " Le toca a " + act.nombre : ""));
      void eventos;
    });
  }
  function terminarCombate() {
    const part = P.actual(), sit = K.situacion(S.doc, part), b = K.botin(S.doc, part);
    const caidas = part.combate.orden.map((o) => per(o.id)).filter((p) => p && p.tipo === "criatura" && !enPie(p) && p.de);
    const nombres = (ids) => ids.map((id) => (per(id) || {}).nombre).filter(Boolean).join(", ");
    TB.ui.hoja(`<h3>Terminar el combate</h3><form class="form" id="f-fin">
      <p class="suave">${sit === "victoria" ? "Victoria: han caído todas las criaturas." : sit === "derrota" ? "El grupo ha caído." : "El combate se deja a medias: lo que ha pasado queda en la crónica."}</p>
      ${b.total ? `<div class="botin"><b>Botín: ${b.total} de oro</b><small>De ${esc(nombres(b.de))}. ${esc(b.reparto.map((x) => x.nombre + " +" + x.oro).join(", "))}</small></div>
        <label class="fila-check"><input type="checkbox" name="repartir" checked> Repartir el botín</label>` : ""}
      ${caidas.length ? `<label class="fila-check"><input type="checkbox" name="quitar" checked> Quitar a ${esc(caidas.map((p) => p.nombre).join(", "))} del mapa y de la lista</label>` : ""}
      <div class="botones"><button type="button" class="btn" data-a="_cerrar">Seguir luchando</button><button class="btn primario">Terminar combate</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    $("#f-fin").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target;
      TB.ui.cerrarHoja();
      let fin = null;
      A.cambiar((d) => { fin = K.terminar(d, partidaDe(d), { repartir: !!(f.repartir && f.repartir.checked), quitarCaidas: !!(f.quitar && f.quitar.checked) }, Date.now()); });
      TB.ui.aviso(fin && fin.repartido ? `Fin del combate. Botín: ${fin.botin.reparto.map((x) => x.nombre + " +" + x.oro).join(", ")}` : "Fin del combate", "var(--ok)");
    });
  }

  // ── Sesiones ──
  function terminarSesion() {
    const part = P.actual(), s = C.abierta(S.doc, part.id);
    if (!s) return;
    const lineas = C.resumenTexto(C.resumen(S.doc, part.id, s.inicio, null));
    TB.ui.hoja(`<h3>Terminar la sesión ${s.numero}</h3><form class="form" id="f-ses">
      <p class="suave">${esc(U.fechaLarga(s.inicio))} · ${esc(U.duracion(Date.now() - s.inicio))}</p>
      ${lineas.length ? `<ul class="resumen-sesion">${lineas.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : '<p class="suave">No se ha apuntado nada todavía.</p>'}
      <label>Lo que ha pasado, para el diario <textarea name="texto" rows="4" placeholder="Los aventureros limpiaron la cripta y encontraron un mapa del reino…"></textarea></label>
      ${part.combate ? '<p class="nota">El combate sigue abierto: lo puedes terminar luego.</p>' : ""}
      <div class="botones"><button type="button" class="btn" data-a="_cerrar">Seguir jugando</button><button class="btn primario">Terminar sesión</button></div></form>`);
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    $("#f-ses").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const texto = ev.target.texto.value.trim();
      TB.ui.cerrarHoja();
      A.cambiar((d) => {
        const t = Date.now(), ses = d.sesiones.find((x) => x.id === s.id);
        if (texto) d.diario.push({ id: U.uid(), partida: part.id, sesion: s.id, texto, creado: t, mod: t });
        C.terminarSesion(d, ses, t + 1);
      });
      TB.ui.aviso(`Sesión ${s.numero} terminada. Está en el diario`, "var(--ok)");
    });
  }

  Object.assign(TB.acc, {
    difMesa: (el) => { dif = el.dataset.id; TB.app.render(true); },
    tirarMesa: (el) => tirarMesa(el.dataset.id),
    hojaPersonaje: (el) => hojaPersonaje(el.dataset.id),
    hVida: enHoja((el) => TB.acc.vida(el)),
    hOro: enHoja((el) => TB.acc.oro(el)),
    hUsar: enHoja((el) => TB.acc.usarObjeto(el)),
    hEstado: enHoja((el) => A.cambiar((d) => { const p = d.personajes.find((x) => x.id === el.dataset.id); C.ponerEstado(d, p, el.dataset.e, !R.tiene(p, el.dataset.e), Date.now()); })),
    hTirar: (el) => { TB.ui.cerrarHoja(); tirarMesa(el.dataset.id); },
    empezarSesion: () => {
      let s = null;
      A.cambiar((d) => { s = C.empezarSesion(d, P.actual().id, Date.now()); });
      TB.ui.aviso(`Empieza la sesión ${s.numero}. ¡Buena partida!`, "var(--ok)");
    },
    terminarSesion: () => terminarSesion(),
    empezarCombate: () => formCombate(false),
    unirCombate: () => formCombate(true),
    terminarCombate: () => terminarCombate(),
    siguienteTurno: () => siguienteTurno(),
    atacar() {
      const part = P.actual(), a = K.activo(S.doc, part);
      if (!a) return;
      const enemigo = (o) => (a.tipo === "criatura") !== (o.tipo === "criatura");
      const xs = part.combate.orden.map((o) => per(o.id)).filter((o) => o && o.id !== a.id && enPie(o)).sort((x, y) => enemigo(y) - enemigo(x));
      if (!xs.length) { TB.ui.aviso("No queda nadie a quien atacar"); return; }
      TB.ui.menu(`¿A quién ataca ${a.nombre}?`, xs.map((o) => ({
        texto: `${o.nombre} · vida ${o.vida || 0}/${R.vidaMax(S.doc, o)} · ${defensaTexto(o)}`,
        fn: () => atacar(a.id, o.id),
      })));
    },
  });

  TB.mesa = { hojaPersonaje, atacar, siguienteTurno, defensaTexto };
})();
