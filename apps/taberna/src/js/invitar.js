/*
 * Taberna — Invitar a los jugadores, desde el lado del máster.
 *
 * Cada partida puede tener un enlace de invitación (Partidas › Invitar, o
 * el botón de la Mesa) para mandarlo por el grupo de WhatsApp. Quien lo abre
 * (unirse.html) pone su nombre de verdad, se hace un personaje y pide entrar;
 * el máster lo acepta o lo rechaza en Personajes. Ya dentro, ve solo esa
 * partida: su ficha, el mapa como en la tele, a quién le toca y las tiradas,
 * y puede tirar su dado (la tirada la hace esta app, no su móvil).
 *
 * No hay servidor: los jugadores hablan directamente con esta ventana
 * (red.js), así que solo pueden entrar mientras el máster tenga Taberna
 * abierta. Nada de lo que llega se guarda sin más: una petición se queda
 * en «solicitudes» de la partida hasta que el máster dice que sí.
 *
 * En la partida:
 *   invitacion  { sala, clave, activa }        el enlace (la clave, solo aquí)
 *   solicitudes [{ id, jugador, hash, nombreReal, nombre, color, notas, t }]
 *   rechazados  [id de jugador]
 *   permisos    { mover, tienda }               lo que dejan hacer (sí, si no se dice)
 *   pedidos     [{ id, pj, objeto, t }]         compras que esperan al máster
 *   secretos    [{ id, pj, de: master|jugador, texto, t, leido }]
 * Ya dentro, cada jugador mueve su ficha (en combate, en su turno), ve solo
 * lo que ve su personaje, ataca y termina su turno, usa lo que cura, pide en
 * la tienda (el máster vende o no) y se escribe con el máster a solas.
 * Todo lo decide esta app: el móvil solo pide.
 * Y en el personaje aceptado: jugador { id, nombre, hash }. El jugador
 * guarda en su navegador su id y un secreto (su «hash» es lo único que se
 * queda aquí): así, al volver, se le reconoce y nadie más puede ser él.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const U = TB.u, A = TB.almacen, R = TB.reglas, P = TB.partida, K = TB.combate, N = TB.red, esc = U.esc, $ = TB.ui.$;
  const S = A.S;

  const COLORES = ["#ff5c5c", "#f6b94b", "#50c99c", "#31b9b0", "#599cf3", "#a78bf7", "#f572b4", "#8795a7", "#c9853f"];
  const MAX_SOLICITUDES = 20, MAX_PEDIDOS = 4, MAX_SECRETOS = 30;
  const permiso = (part, k) => !part.permisos || part.permisos[k] !== false;
  const per = (id) => S.doc.personajes.find((p) => p.id === id) || null;
  const anfitriones = new Map();     // partida → { sala, clave, red, estado }
  let cerrado = false;

  // ── El enlace ──
  const enlaceDe = (inv) => new URL("unirse.html", location.href.split("#")[0]).href + `#s=${inv.sala}&k=${inv.clave}`;
  const partidaDe = (id) => S.doc && S.doc.partidas.find((p) => p.id === id && !p.archivada);
  const texto = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

  // ── Mantener abiertas las salas de las partidas que invitan ──
  function sincronizar() {
    if (!N || !N.disponible() || !S.doc || cerrado) return;
    const quiero = new Map();
    S.doc.partidas.forEach((p) => {
      const inv = p.invitacion;
      if (!p.archivada && inv && inv.activa && N.salaValida(inv.sala) && N.claveValida(inv.clave)) quiero.set(p.id, inv);
    });
    anfitriones.forEach((h, id) => {
      const inv = quiero.get(id);
      if (!inv || inv.sala !== h.sala || inv.clave !== h.clave) { h.red.cerrar({ t: "adios" }); anfitriones.delete(id); }
    });
    quiero.forEach((inv, id) => {
      if (anfitriones.has(id)) return;
      const h = { sala: inv.sala, clave: inv.clave, estado: "conectando", red: null };
      h.red = N.anfitrion({ sala: inv.sala, clave: inv.clave, max: 16,
        alEstado: (e) => { h.estado = e; refrescarHoja(); },
        alEntrar: (en) => entra(id, en) });
      anfitriones.set(id, h);
    });
  }
  function cerrar() {
    anfitriones.forEach((h) => h.red.cerrar({ t: "adios" }));
    anfitriones.clear();
  }
  const enlaces = (partidaId) => { const h = anfitriones.get(partidaId); return h ? h.red.enlaces() : []; };
  const conectados = (partidaId) => enlaces(partidaId).filter((en) => en.datos.pj);
  const conectado = (p) => !!(p.jugador && conectados(p.partida).some((en) => en.datos.pj === p.id));

  // ── Un jugador llega ──
  function entra(partidaId, en) {
    const part = partidaDe(partidaId);
    if (!part) { en.cerrar({ t: "adios" }); return; }
    en.datos = { partida: partidaId, jugador: null, hash: null, pj: null, estado: null, ult: {}, antes: {} };
    en.enviar({ t: "hola", partida: { id: part.id, nombre: part.nombre }, acento: TB.tema.actual() });
    en.alMensaje = (m) => { mensaje(en, m).catch(() => { /* mensaje malo: nada */ }); };
    en.alSalir = () => { refrescarHoja(); if (en.datos.pj) repintar(); };
  }

  async function mensaje(en, m) {
    const d = en.datos, part = partidaDe(d.partida);
    if (!part || !S.doc) return;
    if (m.t === "soy" || m.t === "pido") {
      const id = texto(m.id, 40), secreto = String(m.secreto || "");
      if (!/^[0-9a-f]{16,40}$/.test(id) || secreto.length < 16 || secreto.length > 100) return;
      d.jugador = id;
      d.hash = await N.huella(secreto);
      if (m.t === "pido") pedir(en, part, m);
      ponerAlDia(en, true);
    } else if (ACCIONES[m.t]) {
      // Lo que hace un jugador ya dentro: solo en la partida que se juega, y
      // sin prisas (cada cosa, como mucho una vez cada poco)
      if (!d.pj) return;
      const p = per(d.pj), espera = ESPERA[m.t] || 300;
      if (!p || Date.now() - (d.ult[m.t] || 0) < espera) return;
      d.ult[m.t] = Date.now();
      const actual = P.actual();
      if (m.t !== "escribo" && m.t !== "anulo" && (!actual || actual.id !== d.partida)) { avisar(en, "El máster está ahora en otra partida"); return; }
      const error = ACCIONES[m.t](en, part, p, m);
      if (error) avisar(en, error);
      enviarPronto();
    }
  }
  const avisar = (en, txt) => en.enviar({ t: "aviso", texto: txt });
  const ESPERA = { tiro: 1500, ataco: 1500, paso: 1500, escribo: 1000, compro: 1000, muevo: 250 };
  // ¿Está en combate y le toca a otro?
  function turnoDe(part) { return part.combate && !K.situacion(S.doc, part) ? K.activo(S.doc, part) : null; }
  function esperaTurno(part, p) {
    if (!part.combate || K.situacion(S.doc, part)) return null;
    if (!part.combate.orden.some((o) => o.id === p.id)) return null;     // no lucha: libre
    const act = turnoDe(part);
    return act && act.id === p.id ? null : "Espera tu turno";
  }
  // A quién puede atacar: los que luchan, en pie, a la vista; primero los del otro bando
  function objetivosDe(part, p) {
    const act = turnoDe(part);
    if (!act || act.id !== p.id) return [];
    const m = TB.mapa.actual(), v = m ? TB.mapa.vistaDe(m, null, p.id) : null;
    const veo = (o) => {
      if (!v) return true;
      const f = (m.fichas || []).find((k) => k.personaje === o.id);
      return !f || !!v[f.y * m.ancho + f.x];
    };
    const enemigo = (o) => (o.tipo === "criatura") !== (p.tipo === "criatura");
    return part.combate.orden.map((o) => per(o.id)).filter((o) => o && o.id !== p.id && K.enPie(o) && !R.tiene(o, "escondido") && veo(o))
      .sort((a, b) => enemigo(b) - enemigo(a));
  }
  const ACCIONES = {
    tiro(en, part, p, m) {
      const dif = R.dificultad(m.dif) ? m.dif : "";
      TB.personajes.tirar({ quien: p.id, dif, motivo: texto(m.motivo, 60), aviso: true });
    },
    muevo(en, part, p, m) {
      if (!permiso(part, "mover")) return "El máster mueve las fichas";
      if (!K.enPie(p)) return "Estás fuera de combate";
      const t = esperaTurno(part, p);
      if (t) return t;
      return TB.mapa.moverJugador(p.id, m.x, m.y);
    },
    ataco(en, part, p, m) {
      const o = objetivosDe(part, p).find((x) => x.id === m.objetivo);
      if (!o) return turnoDe(part) && turnoDe(part).id === p.id ? "No puedes atacar a ese" : "Espera tu turno";
      TB.mesa.atacar(p.id, o.id);
    },
    paso(en, part, p) {
      const act = turnoDe(part);
      if (!act || act.id !== p.id) return "No es tu turno";
      TB.mesa.siguienteTurno();
    },
    uso(en, part, p, m) {
      const o = R.objetoDe(S.doc, m.objeto);
      if (!o || o.efecto !== "curar" || !(p.objetos || []).some((x) => x.objeto === o.id)) return "No llevas eso";
      const t = esperaTurno(part, p);
      if (t) return t;
      let cura = 0;
      A.cambiar((d) => {
        const y = d.personajes.find((k) => k.id === p.id), ahora = Date.now(), antes = y.vida || 0;
        cura = R.usar(d, y, o.id) || 0;
        y.mod = ahora;
        TB.cronica.apuntar(d, { partida: y.partida, tipo: "usa", quien: y.id, nombre: y.nombre, objeto: o.nombre, n: cura }, ahora);
        if (antes === 0 && y.vida > 0) TB.cronica.apuntar(d, { partida: y.partida, tipo: "levanta", quien: y.id, nombre: y.nombre }, ahora);
      });
      TB.ui.aviso(`${p.nombre} usa ${o.nombre}${cura ? ": +" + cura + " de vida" : ""}`, "var(--ok)");
      avisar(en, cura ? `+${cura} de vida` : "Ya tenías la vida al máximo");
    },
    compro(en, part, p, m) {
      if (!permiso(part, "tienda")) return "La tienda está cerrada";
      const o = S.doc.objetos.find((x) => x.id === m.objeto && x.partida === part.id);
      if (!o) return "Eso ya no está en la tienda";
      const mios = (part.pedidos || []).filter((x) => x.pj === p.id);
      if (mios.some((x) => x.objeto === o.id)) return "Ya lo has pedido";
      if (mios.length >= MAX_PEDIDOS) return "Espera a que el máster conteste lo que ya has pedido";
      A.cambiarItem("partidas", part.id, (x) => { x.pedidos = (x.pedidos || []).concat({ id: U.uid(), pj: p.id, objeto: o.id, t: Date.now() }); });
      TB.ui.aviso(`${p.nombre} quiere comprar ${o.nombre}: en la Mesa`);
      avisar(en, "Pedido: el máster te dirá");
    },
    anulo(en, part, p, m) {
      if (!(part.pedidos || []).some((x) => x.id === m.pedido && x.pj === p.id)) return null;
      A.cambiarItem("partidas", part.id, (x) => { x.pedidos = (x.pedidos || []).filter((k) => k.id !== m.pedido); });
    },
    escribo(en, part, p, m) {
      const t = texto(m.texto, 300);
      if (!t) return null;
      secreto(part.id, p.id, "jugador", t);
      TB.ui.aviso(`${p.nombre} te escribe: «${t.length > 60 ? t.slice(0, 58) + "…" : t}»`);
    },
  };
  // Un mensaje a solas (se guardan los últimos de cada uno)
  function secreto(partidaId, pjId, de, txt) {
    A.cambiarItem("partidas", partidaId, (x) => {
      const xs = (x.secretos || []).concat({ id: U.uid(), pj: pjId, de, texto: txt, t: Date.now(), leido: de === "master" || hojaSecretos === pjId });
      const suyos = xs.filter((k) => k.pj === pjId);
      x.secretos = suyos.length > MAX_SECRETOS ? xs.filter((k) => k.pj !== pjId || suyos.indexOf(k) >= suyos.length - MAX_SECRETOS) : xs;
    });
    refrescarSecretos();
  }

  // Una petición para entrar: se queda pendiente hasta que el máster diga
  function pedir(en, part, m) {
    const d = en.datos, pj = m.personaje || {};
    const nombreReal = texto(m.nombreReal, 40), nombre = texto(pj.nombre, 40);
    if (!nombreReal || !nombre) return;
    const color = COLORES.indexOf(pj.color) >= 0 ? pj.color : COLORES[0], notas = texto(pj.notas, 300);
    if (S.doc.personajes.some((p) => p.partida === part.id && p.jugador && p.jugador.id === d.jugador)) {   // ese id ya juega (y no es él)
      en.enviar({ t: "aviso", texto: "No se puede pedir así: dile al máster que quieres entrar" });
      return;
    }
    const ya = (part.solicitudes || []).find((x) => x.jugador === d.jugador);
    if (ya && ya.hash !== d.hash) return;
    if (!ya && (part.solicitudes || []).length >= MAX_SOLICITUDES) { en.enviar({ t: "aviso", texto: "Hay demasiadas peticiones sin contestar: avisa al máster" }); return; }
    A.cambiarItem("partidas", part.id, (p) => {
      p.solicitudes = (p.solicitudes || []).filter((x) => x.jugador !== d.jugador);
      p.solicitudes.push({ id: U.uid(), jugador: d.jugador, hash: d.hash, nombreReal, nombre, color, notas, t: Date.now() });
      p.rechazados = (p.rechazados || []).filter((x) => x !== d.jugador);
    });
    TB.ui.aviso(`${nombreReal} pide entrar con «${nombre}»`);
  }

  // ── Lo que se le manda a cada uno ──
  // Su estado: nuevo (que se haga un personaje), pendiente, aceptado o rechazado
  function estadoDe(en) {
    const d = en.datos, part = partidaDe(d.partida);
    if (!part || !d.jugador) return { estado: "nuevo" };
    const p = S.doc.personajes.find((x) => x.partida === part.id && x.jugador && x.jugador.id === d.jugador);
    if (p) return p.jugador.hash === d.hash ? { estado: "aceptado", p } : { estado: "nuevo" };
    const s = (part.solicitudes || []).find((x) => x.jugador === d.jugador);
    if (s) return s.hash === d.hash ? { estado: "pendiente", s } : { estado: "nuevo" };
    if ((part.rechazados || []).indexOf(d.jugador) >= 0) return { estado: "rechazado" };
    return { estado: "nuevo" };
  }
  function fichaDe(p, part) {
    const doc = S.doc, def = R.dificultad(p.defensa || "medio"), act = turnoDe(part), leToca = !!(act && act.id === p.id);
    const jugando = P.actual() && P.actual().id === part.id, m = jugando ? TB.mapa.actual() : null;
    const enMapa = !!(m && (m.fichas || []).some((f) => f.personaje === p.id));
    const mover = !jugando || !enMapa ? "" : !permiso(part, "mover") ? "El máster mueve las fichas" : !K.enPie(p) ? "Estás fuera de combate" : esperaTurno(part, p) || "si";
    const objetoDe = (id) => doc.objetos.find((o) => o.id === id);
    return { nombre: p.nombre, color: p.color || "#8795a7", iniciales: TB.personajes.iniciales(p.nombre), vida: p.vida || 0, max: R.vidaMax(doc, p), oro: p.oro || 0,
      defensa: def ? `${def.nombre.toLowerCase()} ${def.umbral}+` : "", dano: p.dano || 1, bono: R.bono(doc, p), notas: p.notas || "", cae: !K.enPie(p),
      leToca, jugador: p.jugador.nombre, mover, enCombate: !!(part.combate && !K.situacion(doc, part) && part.combate.orden.some((o) => o.id === p.id)),
      estados: (p.estados || []).map(R.estado).filter(Boolean).map((e) => ({ nombre: e.nombre, color: e.color })),
      objetos: (p.objetos || []).map((x) => ({ o: R.objetoDe(doc, x.objeto), n: x.cantidad || 1 })).filter((y) => y.o)
        .map((y) => ({ id: y.o.id, nombre: y.o.nombre, cantidad: y.n, usar: y.o.efecto === "curar" })),
      objetivos: jugando && leToca ? objetivosDe(part, p).map((o) => ({ id: o.id, nombre: o.nombre, color: o.color || "#8795a7", defensa: TB.mesa.defensaTexto(o),
        enemigo: (o.tipo === "criatura") !== (p.tipo === "criatura") })) : [],
      tienda: permiso(part, "tienda") ? doc.objetos.filter((o) => o.partida === part.id).map((o) => ({ id: o.id, nombre: o.nombre, precio: o.precio || 0, desc: o.desc || TB.personajes.efectoTexto(o) })) : null,
      pedidos: (part.pedidos || []).filter((x) => x.pj === p.id).map((x) => { const o = objetoDe(x.objeto); return o ? { id: x.id, objeto: o.id, nombre: o.nombre, precio: o.precio || 0 } : null; }).filter(Boolean),
      secretos: (part.secretos || []).filter((x) => x.pj === p.id).map((x) => ({ id: x.id, de: x.de, texto: x.texto, t: x.t })) };
  }
  // Manda lo que haya cambiado (y todo si «forzar»)
  function ponerAlDia(en, forzar, mesa) {
    const d = en.datos, part = partidaDe(d.partida);
    if (!part || !en.abierto) return;
    const e = estadoDe(en), antes = d.pj;
    d.pj = e.estado === "aceptado" ? e.p.id : null;
    if (d.pj !== antes) repintar();
    const tu = { t: "tu", estado: e.estado, partida: { id: part.id, nombre: part.nombre }, acento: TB.tema.actual() };
    if (e.s) tu.solicitud = { nombre: e.s.nombre, color: e.s.color, notas: e.s.notas, nombreReal: e.s.nombreReal };
    if (e.p) tu.ficha = fichaDe(e.p, part);
    mandar(en, "tu", tu, forzar);
    if (!d.pj) return;
    // La mesa, como la tele (solo la de la partida que se está jugando)
    const actual = P.actual();
    if (!actual || actual.id !== part.id) { mandar(en, "mesa", { t: "mesa", fuera: true }, forzar); en.datos.antes.mapa = null; return; }
    const m = mesa || mesaPublica();
    if (!m) return;
    // Su mapa: con solo lo que ve su personaje, y su ficha marcada
    const mapa = TB.mapa.actual();
    let svg = m.svg;
    if (mapa) { try { svg = TB.mapa.svgMapa(mapa, null, { publico: true, ojo: d.pj }); } catch (err) { /* el de todos */ } }
    mandar(en, "mapa", { t: "mapa", svg }, forzar);
    mandar(en, "mesa", m.mesa, forzar);
  }
  // Repintar la app (sin quitar el foco: render espera si se está escribiendo)
  let tRepintar = null;
  function repintar() { clearTimeout(tRepintar); tRepintar = setTimeout(() => { if (TB.app && S.doc) TB.app.render(); }, 60); }
  function mandar(en, clave, obj, forzar) {
    const txt = JSON.stringify(obj);
    if (!forzar && en.datos.antes[clave] === txt) return;
    en.datos.antes[clave] = txt;
    en.enviar(obj);
  }
  function mesaPublica() {
    let e;
    try { e = TB.pantalla.estado(); } catch (err) { return null; }
    if (e.vacio) return null;
    const svg = e.mapa ? e.mapa.svg : "";
    return { svg, mesa: Object.assign({ t: "mesa" }, e, { mapa: e.mapa ? { nombre: e.mapa.nombre } : null }) };
  }

  // Cada vez que se pinta la app, todos al día
  function alPintar() {
    if (!S.doc) return;
    cerrado = false;
    sincronizar();
    enviar();
    refrescarHoja();
    refrescarSecretos();
  }
  // Todos al día (y desde el mapa, al arrastrar la regla o un área: como mucho cada 350 ms)
  let tEnvio = 0, tEnvioT = null;
  function enviar() {
    if (!S.doc) return;
    clearTimeout(tEnvioT);
    let mesa;
    tEnvio = Date.now();
    anfitriones.forEach((h, id) => h.red.enlaces().forEach((en) => {
      if (!en.datos || !en.datos.partida) return;
      if (en.datos.pj && P.actual() && P.actual().id === id && mesa === undefined) mesa = mesaPublica();
      ponerAlDia(en, false, mesa);
    }));
  }
  function enviarPronto() {
    if (!anfitriones.size) return;
    const falta = 350 - (Date.now() - tEnvio);
    if (falta <= 0) enviar(); else { clearTimeout(tEnvioT); tEnvioT = setTimeout(enviar, falta); }
  }
  // Las tiradas y las señales, al momento a los de la partida que se juega
  function aTodos(obj) {
    const p = P.actual();
    if (!p) return;
    conectados(p.id).forEach((en) => en.enviar(obj));
  }
  const alTirar = (desc) => aTodos({ t: "tirada", desc });
  const senal = (cx, cy) => aTodos({ t: "senal", cx, cy });

  // ── La hoja de invitar ──
  let hojaDe = null;
  function textoEstado(h) {
    if (!N || !N.disponible()) return ["mal", "Este navegador no puede recibir jugadores."];
    if (!h) return ["", "Sin enlace"];
    if (h.estado === "abierta") return ["ok", "Abierta: pueden entrar mientras tengas Taberna abierta"];
    if (h.estado === "ocupada") return ["aviso", "Abierta en otro dispositivo: los jugadores entran por allí"];
    if (h.estado === "caida" || h.estado === "error") return ["aviso", "Sin conexión con el servicio de invitaciones; se reintenta sola"];
    return ["aviso", "Conectando…"];
  }
  function htmlHoja(part) {
    const inv = part.invitacion;
    if (!inv || !inv.activa) {
      return `<h3>Invitar a «${esc(part.nombre)}»</h3>
        <p class="suave">Crea un enlace y pásalo por el grupo de WhatsApp. Cada uno pone su nombre, se hace un personaje y te pide entrar; tú lo aceptas en Personajes. Luego, desde su móvil, ven su ficha y lo que ve su personaje en el mapa, mueven su ficha, tiran, atacan en su turno, piden en la tienda y te escriben a solas.</p>
        <p class="suave">Van directos a este dispositivo, sin pasar por ningún servidor: solo pueden entrar mientras tengas Taberna abierta.</p>
        <div class="botones"><button type="button" class="btn" data-a="_cerrar">Ahora no</button><button type="button" class="btn primario" data-a="crearInvitacion" data-id="${esc(part.id)}">Crear el enlace</button></div>`;
    }
    const h = anfitriones.get(part.id), [cl, txt] = textoEstado(h), url = enlaceDe(inv);
    const dentro = S.doc.personajes.filter((p) => p.partida === part.id && p.jugador);
    const pend = (part.solicitudes || []).length;
    return `<h3>Invitar a «${esc(part.nombre)}»</h3>
      <p class="estado-invitacion ${cl}"><span class="punto" aria-hidden="true"></span>${esc(txt)}</p>
      <label class="form"><span class="rotulo">El enlace</span><input id="enlace-invitacion" readonly value="${esc(url)}" aria-label="Enlace de invitación"></label>
      <div class="botones"><button type="button" class="btn" data-a="copiarInvitacion" data-id="${esc(part.id)}">Copiar</button>${navigator.share ? `<button type="button" class="btn primario" data-a="compartirInvitacion" data-id="${esc(part.id)}">Compartir…</button>` : ""}</div>
      ${pend ? `<p><a class="enlace" href="#personajes" data-a="_cerrar">${pend === 1 ? "Una persona pide" : pend + " personas piden"} entrar ›</a></p>` : ""}
      <span class="rotulo">Desde su móvil pueden</span>
      <div class="chips permisos">${[["mover", "Mover su ficha"], ["tienda", "Pedir en la tienda"]].map(([k, n]) => `<button type="button" class="pastilla interruptor" data-a="permisoJugadores" data-id="${esc(part.id)}" data-k="${k}" aria-pressed="${permiso(part, k)}">${permiso(part, k) ? "✓ " : ""}${n}</button>`).join("")}</div>
      <span class="rotulo">Jugadores</span>
      ${dentro.length ? `<ul class="lista-jugadores">${dentro.map((p) => `<li>${TB.personajes.ficha(p, "peque")}<span><b>${esc(p.nombre)}</b><small>${esc(p.jugador.nombre)}</small></span>${conectado(p) ? '<span class="en-linea">Conectado</span>' : '<span class="suave">Fuera</span>'}</li>`).join("")}</ul>` : '<p class="suave">Aún no ha entrado nadie.</p>'}
      <p class="suave nota">Quien tenga el enlace puede pedir entrar, pero solo entra si lo aceptas. Si se ha ido a quien no debía, cámbialo: el de antes deja de valer.</p>
      <div class="botones"><button type="button" class="btn" data-a="cambiarInvitacion" data-id="${esc(part.id)}">Cambiar el enlace</button><button type="button" class="btn texto-peligro" data-a="dejarInvitar" data-id="${esc(part.id)}">Dejar de invitar</button></div>`;
  }
  function abrirHoja(id) {
    const part = partidaDe(id);
    if (!part) return;
    hojaDe = id;
    TB.ui.hoja(`<div id="hoja-invitar">${htmlHoja(part)}</div>`, { onCerrar: () => { hojaDe = null; } });
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
  }
  function refrescarHoja() {
    const caja = document.getElementById("hoja-invitar"), part = hojaDe && partidaDe(hojaDe);
    if (!caja || !part) return;
    const foco = document.activeElement && caja.contains(document.activeElement) ? document.activeElement.dataset.a : null;
    caja.innerHTML = htmlHoja(part);
    if (foco) { const b = caja.querySelector(`[data-a="${foco}"]`); if (b) b.focus(); }
  }
  const nueva = () => ({ sala: N.nuevaSala(), clave: N.nuevaClave(), activa: true });

  // ── Lo que el máster hace con las peticiones ──
  function aceptar(partidaId, solId) {
    const part = partidaDe(partidaId), s = part && (part.solicitudes || []).find((x) => x.id === solId);
    if (!s) return;
    const igual = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
    const suyo = S.doc.personajes.find((p) => p.partida === part.id && p.jugador && (igual(p.jugador.nombre, s.nombreReal) || igual(p.nombre, s.nombre)));
    if (suyo) {
      TB.ui.menu(`${suyo.jugador.nombre} ya lleva a ${suyo.nombre}`, [
        { texto: `Es ${s.nombreReal} en otro móvil: pasarle a ${suyo.nombre}`, fn: () => pasar(part.id, s.id, suyo.id) },
        { texto: `Entra con ${s.nombre}, un personaje nuevo`, fn: () => crear(part.id, s.id) },
      ]);
      return;
    }
    crear(part.id, s.id);
  }
  // Su personaje de siempre, ahora desde este otro móvil (el de antes deja de valer)
  function pasar(partidaId, solId, pjId) {
    const part = partidaDe(partidaId), s = part && (part.solicitudes || []).find((x) => x.id === solId);
    if (!s) return;
    const t = Date.now();
    A.cambiar((d) => {
      const x = d.partidas.find((y) => y.id === part.id), p = d.personajes.find((y) => y.id === pjId);
      x.solicitudes = (x.solicitudes || []).filter((y) => y.id !== solId);
      x.mod = t;
      if (p) { p.jugador = { id: s.jugador, nombre: s.nombreReal, hash: s.hash }; p.mod = t; }
    });
    TB.ui.aviso(`${s.nombreReal} vuelve a llevar a su personaje`, "var(--ok)");
  }
  function crear(partidaId, solId) {
    const part = partidaDe(partidaId), s = part && (part.solicitudes || []).find((x) => x.id === solId);
    if (!s) return;
    const t = Date.now(), p = { id: U.uid(), partida: part.id, tipo: "pj", nombre: s.nombre, color: s.color, notas: s.notas, vidaMax: 6, vida: 6, oro: 10, defensa: "medio", dano: 1,
      objetos: [], estados: [], jugador: { id: s.jugador, nombre: s.nombreReal, hash: s.hash }, creado: t, mod: t };
    A.cambiar((d) => {
      const x = d.partidas.find((y) => y.id === part.id);
      x.solicitudes = (x.solicitudes || []).filter((y) => y.id !== solId);
      x.mod = t;
      d.personajes.push(p);
      if (P.actual() && P.actual().id === part.id) TB.mapa.colocar(d, [p]);
    });
    TB.ui.aviso(`${s.nombre} ya está en la partida`, "var(--ok)");
  }
  function rechazar(partidaId, solId) {
    A.cambiarItem("partidas", partidaId, (x) => {
      const s = (x.solicitudes || []).find((y) => y.id === solId);
      x.solicitudes = (x.solicitudes || []).filter((y) => y.id !== solId);
      if (s) x.rechazados = (x.rechazados || []).filter((y) => y !== s.jugador).concat(s.jugador).slice(-50);
    });
  }
  // Las peticiones, arriba en Personajes
  function htmlSolicitudes() {
    const part = P.actual(), xs = part ? part.solicitudes || [] : [];
    if (!xs.length) return "";
    return `<section class="solicitudes"><div class="seccion-cab"><span>Piden entrar</span></div>
      ${xs.map((s) => `<article class="tarjeta solicitud">
        <div class="personaje-cab">${TB.personajes.ficha(s)}<span><b>${esc(s.nombre)}</b><small>Lo llevaría ${esc(s.nombreReal)} · ${esc(U.hora(s.t))}</small></span></div>
        ${s.notas ? `<p class="suave notas-p">${esc(s.notas)}</p>` : ""}
        <div class="botones"><button class="btn texto-peligro" data-a="rechazarJugador" data-id="${esc(s.id)}">Rechazar</button><button class="btn primario" data-a="aceptarJugador" data-id="${esc(s.id)}">Aceptar</button></div>
      </article>`).join("")}</section>`;
  }

  // ── Lo que piden los jugadores, en la Mesa: compras y mensajes sin leer ──
  function aPj(pjId, obj) {
    const p = per(pjId);
    if (p) conectados(p.partida).filter((en) => en.datos.pj === pjId).forEach((en) => en.enviar(obj));
  }
  function htmlJugadores(part) {
    if (!part) return "";
    const ped = (part.pedidos || []).map((x) => ({ x, p: per(x.pj), o: S.doc.objetos.find((k) => k.id === x.objeto) })).filter((y) => y.p && y.o);
    const sinLeer = {};
    (part.secretos || []).forEach((x) => { if (x.de === "jugador" && !x.leido) (sinLeer[x.pj] = sinLeer[x.pj] || []).push(x); });
    const msgs = Object.keys(sinLeer).map((id) => ({ p: per(id), xs: sinLeer[id] })).filter((y) => y.p);
    if (!ped.length && !msgs.length) return "";
    return `<section class="tarjeta panel-mesa piden-jugadores" aria-label="Lo que piden los jugadores">
      <div class="tarjeta-cab"><h3>Los jugadores</h3></div>
      <ul class="lista-piden">
        ${ped.map(({ x, p, o }) => `<li>${TB.personajes.ficha(p, "peque")}<span><b>${esc(p.nombre)} quiere ${esc(o.nombre)}</b><small>${o.precio || 0} de oro · tiene ${p.oro || 0}</small></span>
          <span class="acciones-pide"><button class="btn" data-a="negarPedido" data-id="${esc(x.id)}">No</button><button class="btn primario" data-a="venderPedido" data-id="${esc(x.id)}" ${(p.oro || 0) < (o.precio || 0) ? "disabled title=\"No le llega el oro\"" : ""}>Vender</button></span></li>`).join("")}
        ${msgs.map(({ p, xs }) => `<li>${TB.personajes.ficha(p, "peque")}<span><b>${esc(p.nombre)} te escribe</b><small>«${esc(xs[xs.length - 1].texto)}»</small></span>
          <span class="acciones-pide"><button class="btn primario" data-a="abrirSecretos" data-id="${esc(p.id)}">${xs.length > 1 ? "Leer " + xs.length : "Contestar"}</button></span></li>`).join("")}
      </ul></section>`;
  }
  function venderPedido(id) {
    const part = P.actual(), x = part && (part.pedidos || []).find((k) => k.id === id);
    if (!x) return;
    let error = null, nombre = "", objeto = "";
    A.cambiar((d) => {
      const y = d.partidas.find((k) => k.id === part.id), p = d.personajes.find((k) => k.id === x.pj), o = d.objetos.find((k) => k.id === x.objeto), t = Date.now();
      y.pedidos = (y.pedidos || []).filter((k) => k.id !== id);
      y.mod = t;
      if (!p || !o) { error = "Ya no está"; return; }
      nombre = p.nombre; objeto = o.nombre;
      error = R.comprar(d, p, o);
      if (!error) { p.mod = t; TB.cronica.apuntar(d, { partida: p.partida, tipo: "compra", quien: p.id, nombre: p.nombre, objeto: o.nombre, precio: o.precio }, t); }
    });
    TB.ui.aviso(error || `${nombre} compra ${objeto}`, error ? "var(--peligro)" : "var(--ok)");
    aPj(x.pj, { t: "aviso", texto: error ? "No te llega el oro para " + objeto : `Ya tienes ${objeto}` });
  }
  function negarPedido(id) {
    const part = P.actual(), x = part && (part.pedidos || []).find((k) => k.id === id);
    if (!x) return;
    const o = S.doc.objetos.find((k) => k.id === x.objeto);
    A.cambiarItem("partidas", part.id, (y) => { y.pedidos = (y.pedidos || []).filter((k) => k.id !== id); });
    aPj(x.pj, { t: "aviso", texto: `El máster no te vende ${o ? o.nombre : "eso"}` });
  }

  // ── A solas con un jugador ──
  let hojaSecretos = null;
  function htmlSecretos(p) {
    const part = partidaDe(p.partida), xs = ((part && part.secretos) || []).filter((x) => x.pj === p.id);
    return xs.length ? xs.map((x) => `<li class="${x.de === "master" ? "mio" : ""}"><p>${esc(x.texto)}</p><time>${x.de === "master" ? "Tú" : esc(p.nombre)} · ${esc(U.hora(x.t))}</time></li>`).join("")
      : `<li class="vacio-secretos suave">Aún no os habéis escrito. Lo que mandes aquí solo lo ve ${esc(p.jugador ? p.jugador.nombre : p.nombre)} en su móvil.</li>`;
  }
  function abrirSecretos(pjId) {
    const p = per(pjId);
    if (!p || !p.jugador) return;
    hojaSecretos = p.id;
    leer(p);
    TB.ui.hoja(`<h3>A solas con ${esc(p.nombre)}</h3>
      <p class="suave">Lo lleva ${esc(p.jugador.nombre)}${conectado(p) ? " · conectado" : " · no está conectado: lo verá al entrar"}.</p>
      <ol class="secretos" id="lista-secretos" aria-live="polite">${htmlSecretos(p)}</ol>
      <form class="form" id="f-secreto"><label>Mensaje <textarea name="texto" rows="2" maxlength="300" required placeholder="Algo que solo vea ${esc(p.nombre)}"></textarea></label>
        <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cerrar</button><button class="btn primario">Mandar</button></div></form>`, { onCerrar: () => { hojaSecretos = null; } });
    TB.acc._cerrar = () => TB.ui.cerrarHoja();
    const lista = $("#lista-secretos");
    if (lista) lista.scrollTop = lista.scrollHeight;
    $("#f-secreto").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target, t = texto(f.texto.value, 300);
      if (!t) return;
      f.texto.value = "";
      secreto(p.partida, p.id, "master", t);
      enviarPronto();
    });
  }
  function leer(p) {
    const part = partidaDe(p.partida);
    if (part && (part.secretos || []).some((x) => x.pj === p.id && x.de === "jugador" && !x.leido))
      A.cambiarItem("partidas", part.id, (y) => { y.secretos = (y.secretos || []).map((x) => (x.pj === p.id && !x.leido ? Object.assign({}, x, { leido: true }) : x)); });
  }
  function refrescarSecretos() {
    const lista = document.getElementById("lista-secretos"), p = hojaSecretos && per(hojaSecretos);
    if (!lista || !p) return;
    lista.innerHTML = htmlSecretos(p);
    lista.scrollTop = lista.scrollHeight;
    leer(p);
  }
  // En la hoja del personaje: el botón para escribirle (con los sin leer)
  function botonSecretos(p) {
    if (!p || !p.jugador) return "";
    const part = partidaDe(p.partida), n = ((part && part.secretos) || []).filter((x) => x.pj === p.id && x.de === "jugador" && !x.leido).length;
    return `<button class="btn" data-a="abrirSecretos" data-id="${esc(p.id)}">Escribirle${n ? `<span class="globo" aria-label="${n} sin leer">${n}</span>` : ""}</button>`;
  }

  Object.assign(TB.acc, {
    permisoJugadores(el) {
      const k = el.dataset.k;
      A.cambiarItem("partidas", el.dataset.id, (p) => { p.permisos = Object.assign({ mover: true, tienda: true }, p.permisos || {}); p.permisos[k] = !p.permisos[k]; });
      refrescarHoja();
    },
    venderPedido: (el) => venderPedido(el.dataset.id),
    negarPedido: (el) => negarPedido(el.dataset.id),
    abrirSecretos: (el) => abrirSecretos(el.dataset.id),
    invitar: (el) => abrirHoja((el && el.dataset.id) || (P.actual() || {}).id),
    crearInvitacion(el) {
      if (!N || !N.disponible()) { TB.ui.aviso("Este navegador no puede recibir jugadores", "var(--peligro)"); return; }
      A.cambiarItem("partidas", el.dataset.id, (p) => { p.invitacion = nueva(); });
      refrescarHoja();
    },
    async copiarInvitacion(el) {
      const part = partidaDe(el.dataset.id);
      if (!part || !part.invitacion) return;
      try { await navigator.clipboard.writeText(enlaceDe(part.invitacion)); TB.ui.aviso("Enlace copiado: pégalo en el grupo"); }
      catch (e) { const i = $("#enlace-invitacion"); if (i) { i.focus(); i.select(); } TB.ui.aviso("Cópialo a mano: ya está seleccionado"); }
    },
    async compartirInvitacion(el) {
      const part = partidaDe(el.dataset.id);
      if (!part || !part.invitacion) return;
      try { await navigator.share({ title: part.nombre, text: `Únete a «${part.nombre}» en Taberna`, url: enlaceDe(part.invitacion) }); } catch (e) { /* cancelado */ }
    },
    async cambiarInvitacion(el) {
      const id = el.dataset.id;
      if (!(await TB.ui.confirmar("¿Cambiar el enlace?", { detalle: "El de ahora deja de valer y los que estén conectados se desconectan. Los que ya juegan entran con el nuevo como siempre.", si: "Cambiar" }))) { abrirHoja(id); return; }
      A.cambiarItem("partidas", id, (p) => { p.invitacion = nueva(); });
      abrirHoja(id);
    },
    async dejarInvitar(el) {
      const id = el.dataset.id;
      if (!(await TB.ui.confirmar("¿Dejar de invitar?", { detalle: "El enlace deja de valer y se desconecta a todos. Sus personajes se quedan.", si: "Dejar de invitar", peligro: true }))) { abrirHoja(id); return; }
      A.cambiarItem("partidas", id, (p) => { p.invitacion = null; p.solicitudes = []; });
    },
    aceptarJugador: (el) => aceptar(P.actual().id, el.dataset.id),
    rechazarJugador: async (el) => {
      const part = P.actual(), s = (part.solicitudes || []).find((x) => x.id === el.dataset.id);
      if (!s || !(await TB.ui.confirmar(`¿Rechazar a ${s.nombreReal}?`, { detalle: "Se le dirá que no. Si era un error, puede volver a pedirlo.", si: "Rechazar", peligro: true }))) return;
      rechazar(part.id, s.id);
    },
  });

  window.addEventListener("pagehide", cerrar);
  TB.invitar = { alPintar, enviar: enviarPronto, alTirar, senal, cerrar, htmlSolicitudes, htmlJugadores, botonSecretos, conectados, conectado, enlaceDe, abrirHoja, anfitriones };
})();
