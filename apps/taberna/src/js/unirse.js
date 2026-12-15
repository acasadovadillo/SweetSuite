/*
 * Taberna — La página del jugador invitado (unirse.html).
 *
 * Se abre con el enlace que manda el máster: …/unirse.html#s=<sala>&k=<clave>.
 * Lo de tras la «#» no sale nunca del móvil: con eso se busca la Taberna
 * del máster y se le habla cifrado (red.js).
 *
 *   1. Tu nombre (el de verdad) y 2. tu personaje: se le manda al máster.
 *   3. En espera hasta que te acepte (o no).
 *   4. Dentro: tu ficha, tu dado y la mesa (el mapa con lo que ve tu
 *      personaje, a quién le toca y las tiradas). Mueves tu ficha tocándola
 *      y tocando adónde va; en tu turno, atacas y lo terminas; usas lo que
 *      cura, pides en la tienda y te escribes con el máster a solas. Aquí
 *      solo se pide: lo decide la Taberna del máster, que lo manda pintado.
 *
 * Lo único que se guarda en este navegador, por partida: quién eres
 * («taberna_jugador_<partida>» = { id, secreto, nombreReal }). Con eso, al
 * volver, el máster te reconoce. No es una contraseña de nada más.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const N = TB.red, esc = TB.u.esc;
  const $ = (s) => document.querySelector(s);
  const COLOR = /^#[0-9a-f]{6}$/i;
  const color = (c, def) => (COLOR.test(String(c)) ? c : def);
  const COLORES = ["#ff5c5c", "#f6b94b", "#50c99c", "#31b9b0", "#599cf3", "#a78bf7", "#f572b4", "#8795a7", "#c9853f"];
  const DIFICULTADES = [["", "Sin"], ["facil", "Fácil 3+"], ["medio", "Medio 4+"], ["dificil", "Difícil 5+"]];
  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 54 19v26L32 58 10 45V19L32 6Zm0 7.5L16.5 22.5v19L32 50.5l15.5-9v-19L32 13.5Z"/><circle cx="25" cy="25" r="3.6"/><circle cx="39" cy="25" r="3.6"/><circle cx="32" cy="32" r="3.6"/><circle cx="25" cy="39" r="3.6"/><circle cx="39" cy="39" r="3.6"/></svg>`;
  const ALTAVOZ = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${on ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5M21 9.5l-5 5"/>'}</svg>`;
  const MONEDA = '<svg class="moneda" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/></svg>';
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o bloqueado */ } },
  };

  // ── Estado ──
  const S = { sala: null, clave: null, red: null, en: null, partida: null, yo: null, estado: null, paso: "nombre", nombreReal: "", pj: null,
    ficha: null, mesa: null, svg: "", dif: "", sonido: false, zoom: 1, dentro: false, conexion: "conectando", tocaba: false, activoAntes: null,
    sel: false, objetivo: null, vistos: null };

  // ── Arranque: el enlace ──
  function leerEnlace() {
    const q = new URLSearchParams(location.hash.replace(/^#/, ""));
    const s = q.get("s"), k = q.get("k");
    return N.salaValida(s) && N.claveValida(k) ? { s, k } : null;
  }
  function iniciar() {
    TB.tema.aplicar(TB.tema.PREDETERMINADO);       // la entrada, siempre en el ámbar
    const e = leerEnlace();
    if (!e) { pantalla("error", "Este enlace no está completo. Pide al máster que te lo vuelva a mandar."); return; }
    if (!N.disponible()) { pantalla("error", "Este navegador no puede conectarse a la partida. Prueba con Safari o Chrome al día."); return; }
    S.sala = e.s; S.clave = e.k;
    const ultimo = ls.get("taberna_jugador_nombre");
    if (typeof ultimo === "string") S.nombreReal = ultimo.slice(0, 40);
    pantalla("conectando");
    conectar();
  }
  function conectar() {
    S.red = N.invitado({ sala: S.sala, clave: S.clave, alEstado, alEntrar });
  }

  // ── La conexión ──
  function alEstado(e) {
    S.conexion = e;
    if (S.dentro) { pintarConexion(); return; }
    if (e === "sinMaster") pantalla("sinMaster");
    else if ((e === "conectando" || e === "caido") && (!S.estado || S.estado === "adios")) pantalla("conectando");
  }
  function alEntrar(en) {
    S.en = en;
    S.saludado = false;
    en.alSalir = () => { if (S.en === en) S.en = null; if (S.dentro) pintarConexion(); };
    en.alMensaje = mensaje;
    pintarConexion();
    // Conectado, pero el máster no dice qué partida es: se corta y se vuelve a llamar
    setTimeout(() => { if (S.en === en && !S.saludado) en.cerrar(); }, 5000);
  }
  const enviar = (m) => (S.en ? S.en.enviar(m) : false);

  // Qué partida es, y quién soy yo si ya jugaba
  function saludo(m) {
    if (!m.partida || typeof m.partida.id !== "string") return false;
    S.saludado = true;
    S.partida = { id: m.partida.id.slice(0, 40), nombre: String(m.partida.nombre || "La partida").slice(0, 60) };
    S.yo = ls.get("taberna_jugador_" + S.partida.id);
    if (S.yo && S.yo.id && S.yo.secreto) enviar({ t: "soy", id: S.yo.id, secreto: S.yo.secreto });
    else if (!S.estado || S.estado === "adios") { S.estado = "nuevo"; pantalla(S.paso); }
    return true;
  }
  function mensaje(m) {
    if (m.t === "hola") saludo(m);
    else if (m.t === "tu") {
      // Si el «hola» se ha perdido, sirve este, que también dice la partida. El
      // máster aún no sabe quién soy: su «nuevo» no cuenta hasta que conteste
      if (!S.saludado && (!saludo(m) || m.estado === "nuevo")) return;
      S.acento = color(m.acento, TB.tema.PREDETERMINADO);
      const antes = S.estado;
      S.estado = m.estado;
      if (m.partida && m.partida.nombre) S.partida.nombre = String(m.partida.nombre).slice(0, 60);
      if (m.estado === "aceptado") { S.ficha = m.ficha || null; entrar(); return; }
      salirDelJuego();
      if (m.estado === "pendiente") { S.pj = m.solicitud || S.pj; pantalla("pendiente"); }
      else if (m.estado === "rechazado") pantalla("rechazado");
      else if (m.estado === "nuevo" && antes !== "nuevo") {
        if (!S.nombreReal && S.yo && S.yo.nombreReal) S.nombreReal = String(S.yo.nombreReal).slice(0, 40);
        pantalla(S.nombreReal ? "personaje" : "nombre");
      }
    } else if (m.t === "mesa" && S.dentro) {
      S.mesa = m;
      pintarMesa();
    } else if (m.t === "mapa" && S.dentro) {
      S.svg = typeof m.svg === "string" ? m.svg : "";
      pintarMapa();
    } else if (m.t === "tirada" && m.desc && S.dentro) {
      tirada(m.desc);
    } else if (m.t === "senal" && S.dentro) {
      const svg = $("#mapa-jugador svg");
      if (svg) TB.efectos.senal(svg, +m.cx, +m.cy);
    } else if (m.t === "aviso") {
      aviso(String(m.texto || "").slice(0, 120));
    } else if (m.t === "adios") {
      S.estado = "adios";
      if (S.dentro) { S.conexion = "adios"; pintarConexion(); }
    }
  }

  // ── Antes de entrar ──
  function pantalla(cual, texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    TB.tema.aplicar(TB.tema.PREDETERMINADO);
    S.paso = cual === "nombre" || cual === "personaje" ? cual : S.paso;
    const nombrePartida = S.partida ? esc(S.partida.nombre) : "Taberna";
    const cab = (titulo, sub) => `<span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">${titulo}</div>${sub ? `<div class="entrada-sub">${sub}</div>` : ""}`;
    let h = "";
    if (cual === "error") h = cab("Taberna") + `<div class="entrada-error">${esc(texto)}</div>`;
    else if (cual === "conectando") h = cab("Taberna", "Entrando en la partida…") + '<span class="girando" aria-hidden="true"></span>';
    else if (cual === "sinMaster") h = cab(nombrePartida, "El máster no tiene Taberna abierta ahora mismo.") +
      `<p class="entrada-texto">En cuanto la abra, entras solo: deja esta página abierta.</p><button type="button" class="entrada-boton secundario" data-a="reintentar">Probar otra vez</button>`;
    else if (cual === "nombre") h = cab(nombrePartida, "Te han invitado a jugar. ¿Cómo te llamas?") +
      `<form id="f-nombre" class="entrada-form" autocomplete="on"><input name="nombre" required maxlength="40" placeholder="Tu nombre" autocomplete="given-name" aria-label="Tu nombre" value="${esc(S.nombreReal)}">
        <p class="entrada-texto">El de verdad, para que el máster sepa quién eres.</p>
        <button class="entrada-boton">Seguir</button></form>`;
    else if (cual === "personaje") {
      const pj = S.pj || {}, c = color(pj.color, COLORES[Math.floor(Math.random() * COLORES.length)]);
      h = cab("Tu personaje", `Hola, ${esc(S.nombreReal)}. ¿Con quién vas a jugar?`) +
        `<form id="f-pj" class="entrada-form"><input name="nombre" required maxlength="40" placeholder="Nombre del personaje" autocomplete="off" aria-label="Nombre del personaje" value="${esc(pj.nombre || "")}">
          <span class="rotulo">Color de su ficha</span>
          <div class="muestras" role="radiogroup" aria-label="Color de su ficha">${COLORES.map((x) => `<label class="muestra ${x === c ? "elegida" : ""}" style="--c:${x}"><input type="radio" name="color" value="${x}" ${x === c ? "checked" : ""} aria-label="Color ${x}"></label>`).join("")}</div>
          <textarea name="notas" rows="3" maxlength="300" placeholder="Quién es (opcional): clase, pasado, lo que quieras" aria-label="Quién es">${esc(pj.notas || "")}</textarea>
          <button class="entrada-boton">Pedir entrar</button>
          <button type="button" class="enlace entrada-volver" data-a="cambiarNombre">‹ Cambiar tu nombre</button></form>`;
    } else if (cual === "pendiente") {
      const pj = S.pj || {};
      h = cab(nombrePartida, "Esperando a que el máster te acepte…") +
        `<div class="tarjeta tarjeta-espera">${fichaHtml({ nombre: pj.nombre, color: pj.color })}<span><b>${esc(pj.nombre || "")}</b><small>${esc(pj.nombreReal || S.nombreReal)}</small></span></div>
        <p class="entrada-texto">Puedes dejar esta página abierta: en cuanto te acepte, entras.</p>
        <button type="button" class="enlace entrada-volver" data-a="editarPeticion">Cambiar el personaje</button>`;
    } else if (cual === "rechazado") h = cab(nombrePartida, "El máster no te ha dejado entrar.") +
      `<p class="entrada-texto">Si crees que es un error, díselo y vuelve a pedirlo.</p><button type="button" class="entrada-boton secundario" data-a="otraVez">Pedirlo otra vez</button>`;
    $("#pantalla").innerHTML = h;
    alPintarPantalla(cual);
  }
  function alPintarPantalla(cual) {
    const f = $("#f-nombre") || $("#f-pj");
    if (!f) return;
    if (!matchMedia("(pointer: coarse)").matches || cual === "personaje") { const i = f.querySelector("input"); if (i && !i.value) i.focus(); }
    f.querySelectorAll('input[name="color"]').forEach((r) => r.addEventListener("change", () => f.querySelectorAll(".muestra").forEach((m) => m.classList.toggle("elegida", m.contains(r) && r.checked))));
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (cual === "nombre") {
        S.nombreReal = f.nombre.value.trim().slice(0, 40);
        if (!S.nombreReal) return;
        ls.set("taberna_jugador_nombre", S.nombreReal);
        pantalla("personaje");
      } else pedir(f);
    });
  }
  function pedir(f) {
    const nombre = f.nombre.value.trim().slice(0, 40);
    if (!nombre || !S.partida) return;
    if (!S.en) { aviso("Sin conexión con el máster: espera un momento"); return; }
    S.yo = S.yo && S.yo.id && S.yo.secreto ? S.yo : { id: N.hex(8), secreto: N.hex(24) };
    S.yo.nombreReal = S.nombreReal;
    ls.set("taberna_jugador_" + S.partida.id, S.yo);
    S.pj = { nombre, color: (f.querySelector('input[name="color"]:checked') || {}).value || COLORES[0], notas: f.notas.value.trim().slice(0, 300), nombreReal: S.nombreReal };
    enviar({ t: "pido", id: S.yo.id, secreto: S.yo.secreto, nombreReal: S.nombreReal, personaje: S.pj });
    const b = $("#pantalla .entrada-boton");
    b.disabled = true;
    setTimeout(() => { if (document.contains(b)) b.disabled = false; }, 5000);
  }

  // ── Dentro ──
  function entrar() {
    if (!S.dentro) {
      S.dentro = true;
      $("#login").hidden = true;
      $("#pantalla").innerHTML = "";
      $("#app").hidden = false;
      $("#marca").innerHTML = LOGO;
      $("#b-sonido").innerHTML = ALTAVOZ(S.sonido);
      $("#juego").innerHTML = `<section class="tarjeta mi-turno" id="mi-turno" aria-label="Tu turno" hidden></section>
        <div class="juego">
          <div class="juego-lado">
            <section class="tarjeta mi-ficha" id="mi-ficha" aria-label="Tu personaje"></section>
            <section class="tarjeta tirar-jugador" aria-label="Tirar el dado">
              <span class="rotulo">Dificultad</span>
              <div class="segmentado" role="group" aria-label="Dificultad" id="difs"></div>
              <input id="motivo" maxlength="60" placeholder="Para qué (opcional)" autocomplete="off" aria-label="Para qué tiras">
              <button type="button" class="btn primario grande ancho" data-a="tirar" id="b-tirar">Tirar el dado</button>
              <div class="tv-ultima" id="ultima" aria-live="polite"></div>
            </section>
          </div>
          <section class="juego-mesa" aria-label="La mesa">
            <div class="seccion-cab"><span id="mesa-titulo">La mesa</span><span class="zoom-jugador"><button type="button" class="herr" data-a="zoom" data-d="-1" aria-label="Alejar el mapa">−</button><button type="button" class="herr" data-a="zoom" data-d="1" aria-label="Acercar el mapa">+</button></span></div>
            <div class="mapa-jugador en-mesa" id="mapa-jugador"></div>
            <p class="ayuda-mover" id="ayuda-mover" aria-live="polite"></p>
            <header class="tv-cab" id="mesa-cab"></header>
            <ol class="tv-lista" id="mesa-lista"></ol>
          </section>
          <div class="juego-extra">
            <section class="tarjeta secretos-jugador" aria-label="Con el máster, a solas">
              <span class="rotulo">Con el máster, a solas</span>
              <ol class="secretos" id="mis-secretos" aria-live="polite"></ol>
              <form id="f-escribir" class="escribir"><input name="texto" maxlength="300" placeholder="Escribe al máster" autocomplete="off" aria-label="Mensaje para el máster" required><button class="btn primario">Mandar</button></form>
            </section>
            <section class="tarjeta tienda-jugador" id="mi-tienda" aria-label="La tienda" hidden></section>
          </div>
        </div>`;
      $("#f-escribir").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const i = ev.target.texto, t = i.value.trim().slice(0, 300);
        if (!t) return;
        if (!enviar({ t: "escribo", texto: t })) { aviso("Sin conexión con el máster"); return; }
        i.value = "";
      });
      $("#mapa-jugador").addEventListener("click", tocarMapa);
      pintarDifs();
      pintarMapa();
    }
    TB.tema.aplicar(S.acento || TB.tema.PREDETERMINADO);
    $("#titulo-partida").textContent = S.partida ? S.partida.nombre : "";
    document.title = (S.partida ? S.partida.nombre + " · " : "") + "Taberna";
    pintarFicha();
    pintarConexion();
  }
  function salirDelJuego() {
    if (!S.dentro) return;
    S.dentro = false; S.mesa = null; S.svg = ""; S.ficha = null; S.sel = false; S.objetivo = null; S.vistos = null;
    $("#app").hidden = true;
    $("#juego").innerHTML = "";
  }
  function pintarConexion() {
    const el = $("#estado-conexion");
    if (!el) return;
    const [cl, txt] = S.en && S.conexion !== "adios" ? ["ok", "Conectado"] : S.conexion === "adios" ? ["mal", "El máster ha cerrado la mesa"] : S.conexion === "sinMaster" ? ["mal", "El máster no está: esperando…"] : ["aviso", "Reconectando…"];
    el.className = "estado-conexion " + cl;
    el.textContent = txt;
    const b = $("#b-tirar");
    if (b) b.disabled = !S.en;
  }

  const fichaHtml = (x, cl) => `<span class="ficha ${cl || ""}" style="--c:${color(x.color, "#8795a7")}" aria-hidden="true">${esc(x.iniciales || String(x.nombre || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase())}</span>`;
  function pintarFicha() {
    const f = S.ficha, caja = $("#mi-ficha");
    if (!f || !caja) return;
    const pct = f.max ? Math.max(0, Math.min(100, (f.vida / f.max) * 100)) : 0;
    caja.className = "tarjeta mi-ficha " + (f.cae ? "caido" : "");
    caja.innerHTML = `<div class="personaje-cab">${fichaHtml(f, "grande")}<span><b>${esc(f.nombre)}</b><small>${esc(f.jugador || "")} · defensa ${esc(f.defensa)} · daño ${esc(f.dano)}${f.bono ? " · +" + esc(f.bono) + " a las tiradas" : ""}${f.cae ? " · fuera de combate" : ""}</small>
        ${(f.estados || []).length ? `<span class="estados">${f.estados.map((e) => `<span class="estado" style="--c:${color(e.color, "#8795a7")}">${esc(e.nombre)}</span>`).join("")}</span>` : ""}</span></div>
      <div class="contador vida"><span class="rotulo">Vida</span><span class="barra-vida" role="meter" aria-valuemin="0" aria-valuemax="${esc(f.max)}" aria-valuenow="${esc(f.vida)}" aria-label="Vida"><i style="width:${pct}%"></i><b>${esc(f.vida)} / ${esc(f.max)}</b></span></div>
      <div class="contador oro"><span class="rotulo">Oro</span><b class="oro-cifra">${MONEDA}${esc(f.oro)}</b></div>
      ${(f.objetos || []).length ? `<div class="objetos">${f.objetos.map((o) => `<span class="objeto">${esc(o.nombre)}${o.cantidad > 1 ? " ×" + esc(o.cantidad) : ""}${o.usar ? ` <button type="button" class="enlace" data-a="usar" data-id="${esc(o.id)}">Usar</button>` : ""}</span>`).join("")}</div>` : '<p class="suave nada">Aún no llevas nada.</p>'}
      ${f.notas ? `<p class="suave notas-p">${esc(f.notas)}</p>` : ""}`;
    // ¡Te toca!
    const toca = !!f.leToca;
    if (toca && !S.tocaba) { banner("¡Te toca, " + f.nombre + "!"); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); S.objetivo = null; }
    S.tocaba = toca;
    pintarTurno();
    pintarTienda();
    pintarSecretos();
    pintarAyuda();
  }

  // ── Tu turno: a quién atacar, y terminarlo ──
  function pintarTurno() {
    const f = S.ficha, caja = $("#mi-turno");
    if (!caja) return;
    caja.hidden = !(f && f.leToca);
    if (caja.hidden) { caja.innerHTML = ""; return; }
    const xs = f.objetivos || [];
    if (S.objetivo && !xs.some((o) => o.id === S.objetivo)) S.objetivo = null;
    const sel = xs.find((o) => o.id === S.objetivo), atacando = Date.now() - (S.atacando || 0) < 1600;
    caja.innerHTML = `<h2>¡Te toca!</h2>
      ${xs.length ? `<span class="rotulo">Atacar a</span>
        <div class="objetivos" role="radiogroup" aria-label="A quién atacas">${xs.map((o) => `<button type="button" class="objetivo ${o.id === S.objetivo ? "activo" : ""} ${o.enemigo ? "" : "amigo"}" role="radio" aria-checked="${o.id === S.objetivo}" data-a="objetivo" data-id="${esc(o.id)}">${fichaHtml(o)}<span><b>${esc(o.nombre)}</b><small>defensa ${esc(o.defensa)}${o.enemigo ? "" : " · de los tuyos"}</small></span></button>`).join("")}</div>
        <button type="button" class="btn primario grande ancho" data-a="atacar" ${sel && !atacando ? "" : "disabled"}>${atacando ? "Atacando…" : sel ? "Atacar a " + esc(sel.nombre) : "Elige a quién atacas"}</button>`
        : '<p class="suave">No ves a nadie a quien atacar.</p>'}
      <p class="suave nota-turno">${f.mover === "si" ? "También puedes moverte, tirar el dado o usar algo." : "También puedes tirar el dado o usar algo."}</p>
      <button type="button" class="btn ancho" data-a="paso">Terminar mi turno</button>`;
  }

  // ── La tienda: se pide y el máster vende (o no) ──
  function pintarTienda() {
    const f = S.ficha, caja = $("#mi-tienda");
    if (!caja) return;
    const xs = (f && f.tienda) || null;
    caja.hidden = !xs || !xs.length;
    if (caja.hidden) { caja.innerHTML = ""; return; }
    const pedidos = f.pedidos || [];
    caja.innerHTML = `<span class="rotulo">Tienda</span><ul class="lista-tienda">${xs.map((o) => {
      const ped = pedidos.find((x) => x.objeto === o.id), falta = (o.precio || 0) - (f.oro || 0);
      return `<li><span><b>${esc(o.nombre)}</b><small>${esc(o.desc || "")}</small></span><b class="precio">${MONEDA}${esc(o.precio)}</b>
        ${ped ? `<button type="button" class="btn pedido" data-a="anular" data-id="${esc(ped.id)}" title="Anular el pedido">Pedido ✕</button>`
          : `<button type="button" class="btn" data-a="pedir" data-id="${esc(o.id)}" ${falta > 0 ? `disabled title="Te faltan ${esc(falta)} de oro"` : ""}>${falta > 0 ? "Te faltan " + esc(falta) : "Pedir"}</button>`}</li>`;
    }).join("")}</ul>${pedidos.length ? '<p class="suave nota">Lo pedido espera a que el máster te lo venda.</p>' : ""}`;
  }

  // ── A solas con el máster ──
  function pintarSecretos() {
    const f = S.ficha, lista = $("#mis-secretos");
    if (!f || !lista) return;
    const xs = f.secretos || [];
    const nuevos = S.vistos ? xs.filter((x) => x.de === "master" && !S.vistos.has(x.id)) : [];
    S.vistos = new Set(xs.map((x) => x.id));
    const txt = JSON.stringify(xs.map((x) => x.id));
    if (lista.dataset.ids !== txt) {
      lista.dataset.ids = txt;
      lista.innerHTML = xs.length ? xs.map((x) => `<li class="${x.de === "jugador" ? "mio" : ""}"><p>${esc(x.texto)}</p><time>${x.de === "jugador" ? "Tú" : "El máster"} · ${esc(hora(x.t))}</time></li>`).join("")
        : '<li class="vacio-secretos suave">Lo que os escribáis aquí solo lo veis el máster y tú.</li>';
      lista.scrollTop = lista.scrollHeight;
    }
    if (nuevos.length) { banner("El máster te ha escrito"); if (navigator.vibrate) navigator.vibrate([40, 30, 40]); if (S.sonido) TB.efectos.rodar(); }
  }
  const hora = (t) => { const d = new Date(+t || 0); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };

  // ── Mover tu ficha: tócala y toca adónde va ──
  function pintarAyuda() {
    const el = $("#ayuda-mover"), f = S.ficha;
    if (!el) return;
    const mover = f && S.svg ? f.mover : "";
    if (mover !== "si") S.sel = false;
    el.textContent = !mover ? "" : mover === "si" ? (S.sel ? "Ahora toca la casilla adonde va" : "Toca tu ficha para moverla") : mover;
    el.classList.toggle("activa", mover === "si" && S.sel);
    const g = document.querySelector("#mapa-jugador .ficha-mapa.mia");
    if (g) g.classList.toggle("sel", S.sel);
  }
  function tocarMapa(ev) {
    const f = S.ficha, svg = $("#mapa-jugador svg");
    if (!f || f.mover !== "si" || !svg) return;
    if (ev.target.closest(".ficha-mapa.mia")) { S.sel = !S.sel; pintarAyuda(); return; }
    if (!S.sel) return;
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const q = pt.matrixTransform(ctm.inverse()), x = Math.floor(q.x / 32), y = Math.floor(q.y / 32);
    S.sel = false;
    pintarAyuda();
    if (!enviar({ t: "muevo", x, y })) aviso("Sin conexión con el máster");
  }
  function pintarDifs() {
    $("#difs").innerHTML = DIFICULTADES.map(([id, n]) => `<button type="button" class="${id === S.dif ? "activo" : ""}" data-a="dif" data-id="${id}" aria-pressed="${id === S.dif}">${n}</button>`).join("");
  }

  function fila(x) {
    const pct = x.max ? Math.max(0, Math.min(100, (x.vida / x.max) * 100)) : 0, mio = S.ficha && x.nombre === S.ficha.nombre;
    return `<li class="${x.activo ? "activo" : ""} ${x.cae ? "caido" : ""} ${mio ? "mio" : ""}">
      ${x.ini != null ? `<span class="ini">${esc(x.ini)}</span>` : ""}${fichaHtml(x)}
      <span class="quien"><b>${esc(x.nombre)}${mio ? " <small class=\"tu\">(tú)</small>" : ""}</b>
        ${x.cae ? `<small>${x.tipo === "criatura" ? "Derrotado" : "Fuera de combate"}</small>` : x.activo ? '<small class="le-toca">Le toca</small>' : ""}</span>
      ${x.max ? `<span class="vida-lista" role="meter" aria-valuemin="0" aria-valuemax="${esc(x.max)}" aria-valuenow="${esc(x.vida)}" aria-label="Vida de ${esc(x.nombre)}"><i style="width:${pct}%"></i><b>${esc(x.vida)} / ${esc(x.max)}</b></span>` : ""}
    </li>`;
  }
  function pintarMesa() {
    const e = S.mesa;
    if (!e || !$("#mesa-cab")) return;
    if (e.fuera) {
      $("#mesa-cab").innerHTML = '<p class="suave">El máster está ahora en otra partida. Tu ficha sigue al día.</p>';
      $("#mesa-lista").innerHTML = "";
      S.svg = ""; pintarMapa();
      return;
    }
    const c = e.combate;
    $("#mesa-titulo").textContent = e.mapa ? e.mapa.nombre : "La mesa";
    $("#mesa-cab").innerHTML = `${e.sesion ? `<small>Sesión ${esc(e.sesion)}</small>` : ""}` + (c
      ? (c.situacion ? `<h2 class="${c.situacion === "victoria" ? "victoria" : "derrota"}">${c.situacion === "victoria" ? "¡Victoria!" : "El grupo ha caído"}</h2>`
        : `<span class="ronda">Combate · ronda ${esc(c.ronda)}</span>${c.activo ? `<h2>Le toca a <em>${esc(c.activo)}</em></h2>` : ""}`)
      : "<h2>El grupo</h2>");
    $("#mesa-lista").innerHTML = (e.lista || []).map(fila).join("");
    if (e.ultima && !$("#ultima").innerHTML) $("#ultima").innerHTML = ultimaHtml(e.ultima);
    const activo = c && !c.situacion ? c.activo : null;
    if (activo && activo !== S.activoAntes && S.activoAntes !== null && !(S.ficha && S.ficha.leToca)) banner("Le toca a " + activo);
    S.activoAntes = activo || "";
  }
  function pintarMapa() {
    const caja = $("#mapa-jugador");
    if (!caja) return;
    caja.hidden = !S.svg;
    caja.innerHTML = S.svg;
    caja.style.setProperty("--zoom", S.zoom);
    pintarAyuda();
  }
  const ultimaHtml = (d) => `<span class="rotulo">Última tirada</span><div class="ultima ${esc(d.clase || "")} ${d.critico ? "critico" : d.pifia ? "pifia" : ""}">
    <span class="dado-peque">${esc(d.dado)}</span><span><b>${esc(d.titulo)}</b><small>${esc(d.detalle || "")}</small></span></div>`;
  function tirada(d) {
    if (S.sonido) TB.efectos.sonar(d);
    TB.efectos.mostrar(d, { rodar: true, dura: 2600 });
    $("#ultima").innerHTML = ultimaHtml(d);
  }

  // ── Avisos ──
  let tAviso = null, tBanner = null;
  function aviso(texto) {
    const a = $("#aviso");
    a.textContent = texto;
    a.hidden = false;
    a.classList.add("visible");
    clearTimeout(tAviso);
    tAviso = setTimeout(() => { a.classList.remove("visible"); setTimeout(() => { a.hidden = true; }, 250); }, 3000);
  }
  function banner(texto) {
    const b = $("#banner");
    b.textContent = texto;
    b.hidden = false;
    b.classList.add("visible");
    clearTimeout(tBanner);
    tBanner = setTimeout(() => { b.classList.remove("visible"); setTimeout(() => { b.hidden = true; }, 300); }, 2600);
  }

  // ── Los botones ──
  const ACC = {
    reintentar: () => { pantalla("conectando"); if (S.red) S.red.reintentar(); },
    cambiarNombre: () => pantalla("nombre"),
    editarPeticion: () => pantalla("personaje"),
    otraVez: () => pantalla("personaje"),
    dif: (el) => { S.dif = el.dataset.id; pintarDifs(); },
    tirar() {
      if (!enviar({ t: "tiro", dif: S.dif, motivo: ($("#motivo").value || "").trim() })) { aviso("Sin conexión con el máster"); return; }
      $("#motivo").value = "";
      const b = $("#b-tirar");
      b.disabled = true;
      setTimeout(() => { b.disabled = !S.en; }, 1600);
      if (S.sonido) TB.efectos.rodar();
    },
    objetivo: (el) => { S.objetivo = el.dataset.id; pintarTurno(); },
    atacar() {
      if (!S.objetivo) return;
      if (!enviar({ t: "ataco", objetivo: S.objetivo })) { aviso("Sin conexión con el máster"); return; }
      S.objetivo = null;
      S.atacando = Date.now();
      if (S.sonido) TB.efectos.rodar();
      pintarTurno();
      setTimeout(pintarTurno, 1700);
    },
    paso: () => { if (!enviar({ t: "paso" })) aviso("Sin conexión con el máster"); },
    usar: (el) => { if (!enviar({ t: "uso", objeto: el.dataset.id })) aviso("Sin conexión con el máster"); },
    pedir: (el) => { if (!enviar({ t: "compro", objeto: el.dataset.id })) aviso("Sin conexión con el máster"); else el.disabled = true; },
    anular: (el) => { if (!enviar({ t: "anulo", pedido: el.dataset.id })) aviso("Sin conexión con el máster"); else el.disabled = true; },
    zoom: (el) => {
      S.zoom = Math.max(1, Math.min(3, S.zoom + (+el.dataset.d) * 0.5));
      $("#mapa-jugador").style.setProperty("--zoom", S.zoom);
    },
  };
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-a]");
    if (!el || !ACC[el.dataset.a]) return;
    ev.preventDefault();
    ACC[el.dataset.a](el);
  });
  $("#b-sonido").addEventListener("click", () => {
    S.sonido = !S.sonido;
    if (S.sonido) { TB.efectos.audio(); TB.efectos.rodar(); }
    const b = $("#b-sonido");
    b.innerHTML = ALTAVOZ(S.sonido);
    b.setAttribute("aria-pressed", String(S.sonido));
  });
  window.addEventListener("pagehide", () => { if (S.red) S.red.cerrar(); });

  iniciar();
})();
