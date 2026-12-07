/*
 * Taberna — La pantalla de los jugadores, desde el lado del máster.
 *
 * La pantalla (jugadores.html) es otra ventana del MISMO navegador, para
 * llevarla a la tele o a un segundo monitor. No abre tus datos ni sabe tu
 * contraseña: solo escucha lo que le manda esta ventana por un
 * BroadcastChannel (que no sale del navegador ni del sitio) y lo pinta.
 *
 *   La pantalla saluda («hola») y late cada 2 s; a cada latido se le manda
 *   cómo está la mesa: el mapa (con la niebla opaca y sin los escondidos),
 *   el orden de turnos o el grupo, y la última tirada.
 *   Cada tirada se le manda aparte, para que la enseñe en grande, y lo mismo
 *   al señalar una casilla.
 *   Al cerrar Taberna o bloquear, se le dice «adiós» y se queda en espera.
 *
 * Lo que los jugadores no ven: la vida de las criaturas (solo si caen), los
 * personajes escondidos, lo que tapa la niebla, las criaturas que quedan
 * fuera de su vista (si el mapa la usa) y las notas y luces del máster.
 *
 * Aquí también va el sonido de la app y el dado en grande de los críticos.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const A = TB.almacen, R = TB.reglas, P = TB.partida, C = TB.cronica, K = TB.combate;
  const S = A.S;

  const canal = "BroadcastChannel" in window ? new BroadcastChannel("taberna-pantalla") : null;
  let visto = 0, sonidoFuera = false, ultima = null, antes = "", cerrada = false;
  const conectada = () => Date.now() - visto < 6500;
  const sonidoActivo = () => !S.doc || S.doc.ajustes.sonido !== false;

  // ── Cómo se cuenta una tirada, para el dado en grande ──
  function describir(t) {
    if (t.tipo === "ataque") return { dado: t.dado, critico: t.critico, pifia: t.pifia, clase: t.dano ? "ok" : "mal",
      titulo: t.dano ? (t.critico ? "¡Crítico!" : "¡Golpe!") : t.pifia ? "Pifia" : "Falla",
      detalle: `${t.nombre} ataca a ${t.objetivoNombre}${t.dano ? ` · −${t.dano}${t.cae ? ", y cae" : ""}` : ""}` };
    const d = R.dificultad(t.dificultad);
    return { dado: t.dado, critico: t.critico, pifia: t.pifia, clase: t.exito === true ? "ok" : t.exito === false ? "mal" : "",
      titulo: t.exito == null ? (t.critico ? "¡Un 6!" : String(t.total)) : t.exito ? (t.critico ? "¡Crítico!" : "Éxito") : t.pifia ? "Pifia" : "Fallo",
      detalle: `${t.nombre || "Máster"}${t.motivo ? " · " + t.motivo : ""}${t.bono ? ` · ${t.dado} + ${t.bono} = ${t.total}` : ""}${d ? ` · ${d.nombre.toLowerCase()} ${d.umbral}+` : ""}` };
  }

  // ── Lo que ve la tele (y los jugadores invitados, invitar.js) ──
  function estado() {
    const part = S.doc && P.actual();
    if (!part) return { vacio: true };
    const d = S.doc, m = TB.mapa.actual(), c = part.combate, sit = c ? K.situacion(d, part) : null, act = c && !sit ? K.activo(d, part) : null;
    const visible = (p) => !R.tiene(p, "escondido");
    const item = (p, ini, activo) => ({ nombre: p.nombre, iniciales: TB.personajes.iniciales(p.nombre), color: p.color || "#8795a7", tipo: p.tipo,
      vida: p.tipo === "criatura" ? null : p.vida || 0, max: p.tipo === "criatura" ? null : R.vidaMax(d, p), cae: !K.enPie(p), activo: !!activo, ini: ini == null ? null : ini,
      estados: (p.estados || []).map(R.estado).filter(Boolean).filter((e) => e.id !== "escondido").map((e) => ({ nombre: e.nombre, color: e.color })) });
    const lista = c
      ? c.orden.map((o, i) => { const p = d.personajes.find((x) => x.id === o.id); return p && visible(p) ? item(p, o.ini, act && act.id === p.id) : null; }).filter(Boolean)
      : TB.personajes.lista().filter((p) => p.tipo !== "criatura" && visible(p)).map((p) => item(p));
    const ses = C.abierta(d, part.id);
    return { partida: part.nombre, acento: TB.tema.actual(), sesion: ses ? ses.numero : null,
      mapa: m ? { nombre: m.nombre, svg: TB.mapa.svgMapa(m, null, { publico: true }) } : null,
      combate: c ? { ronda: c.ronda, activo: act && visible(act) ? act.nombre : null, situacion: sit } : null,
      lista, ultima };
  }
  // Si nada ha cambiado, solo un «sigo aquí» (la tele se pone en espera si
  // pasa un rato sin oír a la Mesa)
  function enviar(forzar) {
    if (!canal || !conectada() || cerrada) return;
    let e;
    try { e = estado(); } catch (err) { return; }
    const txt = JSON.stringify(e);
    if (!forzar && txt === antes) { canal.postMessage({ tipo: "vivo" }); return; }
    antes = txt;
    canal.postMessage(Object.assign({ tipo: "estado" }, e));
  }
  // Cada vez que se pinta la app, la tele se pone al día (y vuelve tras bloquear)
  function alPintar() { cerrada = false; enviar(); }
  if (canal) {
    canal.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.tipo !== "hola" && m.tipo !== "latido") return;
      const estaba = conectada();
      visto = Date.now();
      sonidoFuera = !!m.sonido;
      enviar(m.tipo === "hola");
      if (!estaba && TB.app && location.hash.indexOf("#mesa") === 0) TB.app.render();
    };
    // Si la pantalla se cierra, la Mesa deja de decir «conectada»
    let conectadaAntes = false;
    setInterval(() => { const ahora = conectada(); if (ahora !== conectadaAntes) { conectadaAntes = ahora; if (TB.app && S.doc && location.hash.indexOf("#mesa") === 0) TB.app.render(); } }, 3000);
    const adios = () => { cerrada = true; antes = ""; try { canal.postMessage({ tipo: "adios" }); } catch (e) { /* nada */ } };
    window.addEventListener("pagehide", adios);
    TB.pantallaAdios = adios;
  }

  // ── Las tiradas: sonido, el dado en grande y la tele ──
  // Al empezar a rodar suena el dado (si la tele no tiene el sonido, que lo pone ella)
  function rodando() {
    if (sonidoActivo() && !(conectada() && sonidoFuera)) TB.efectos.rodar();
  }
  function alTirar(t) {
    const desc = describir(t);
    ultima = desc;
    if (sonidoActivo() && !(conectada() && sonidoFuera)) TB.efectos.sonar(desc, true);
    if ((desc.critico || desc.pifia) && t.tipo !== "iniciativa") TB.efectos.mostrar(desc, { dura: 1800 });
    if (canal && conectada() && !cerrada) { canal.postMessage({ tipo: "tirada", desc }); enviar(); }
    if (TB.invitar) TB.invitar.alTirar(desc);
  }

  // Señalar una casilla (en unidades del dibujo del mapa)
  function senal(cx, cy) {
    if (canal && conectada() && !cerrada) canal.postMessage({ tipo: "senal", cx, cy });
    if (TB.invitar) TB.invitar.senal(cx, cy);
  }

  function abrir() {
    const w = window.open("jugadores.html", "taberna-jugadores", "popup=yes,width=1280,height=760");
    if (!w) { TB.ui.aviso("El navegador no ha dejado abrir la ventana: permite las ventanas emergentes de este sitio", "var(--peligro)"); return; }
    try { w.opener = null; } catch (e) { /* nada */ }
    TB.ui.aviso("Llévala a la tele o al otro monitor y ponla a pantalla completa");
  }

  TB.pantalla = { conectada, enviar, alPintar, rodando, alTirar, describir, abrir, estado, sonidoActivo, senal };
  Object.assign(TB.acc, {
    abrirPantalla: () => abrir(),
    sonidoMesa: () => A.cambiarAjustes((a) => { a.sonido = !sonidoActivo(); }),
  });
})();
