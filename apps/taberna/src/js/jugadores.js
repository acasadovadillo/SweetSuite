/*
 * Taberna — La pantalla de los jugadores (jugadores.html).
 *
 * Una ventana para la tele: el mapa con la niebla opaca, a quién le toca, el
 * grupo o el orden de turnos y cada tirada en grande, con su sonido. No tiene
 * datos propios ni guarda nada: lo pinta todo a partir de lo que le manda la
 * Mesa por el BroadcastChannel «taberna-pantalla» (ver pantalla.js).
 * El sonido necesita un toque en esta ventana (los navegadores no dejan sonar
 * una página sin que se la toque).
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COLOR = /^#[0-9a-f]{6}$/i;
  const color = (c, def) => (COLOR.test(String(c)) ? c : def);

  if (!("BroadcastChannel" in window)) { $("#espera-texto").textContent = "Este navegador no puede hacer de pantalla de los jugadores."; return; }
  const canal = new BroadcastChannel("taberna-pantalla");
  let sonido = false, enEspera = true, ultimoVisto = 0, antes = null, activoAntes = null, sitAntes = null, mapaAntes = "";

  // ── Hablar con la Mesa ──
  // En espera se dice «hola», para que la Mesa mande todo otra vez
  const latir = (tipo) => canal.postMessage({ tipo: tipo || (enEspera ? "hola" : "latido"), sonido });
  latir("hola");
  setInterval(() => latir(), 2000);
  setInterval(() => { if (Date.now() - ultimoVisto > 7000) esperar(); }, 1500);
  canal.onmessage = (ev) => {
    const m = ev.data || {};
    if (m.tipo === "estado") { ultimoVisto = Date.now(); if (m.vacio) esperar(); else pintar(m); }
    else if (m.tipo === "vivo") { if (!enEspera) ultimoVisto = Date.now(); }
    else if (m.tipo === "tirada" && m.desc) { ultimoVisto = Date.now(); tirada(m.desc); }
    else if (m.tipo === "senal" && !enEspera) TB.efectos.senal($("#tv-mapa svg"), +m.cx, +m.cy);
    else if (m.tipo === "adios") { ultimoVisto = 0; esperar(); }
  };

  function esperar() {
    enEspera = true; antes = null; mapaAntes = ""; activoAntes = null; sitAntes = null;
    $("#tv").hidden = true;
    $("#espera").hidden = false;
    TB.efectos.ocultar();
  }

  // ── Pintar ──
  const ficha = (x) => `<span class="ficha" style="--c:${color(x.color, "#8795a7")}" aria-hidden="true">${esc(x.iniciales)}</span>`;
  function fila(x) {
    const pct = x.max ? Math.max(0, Math.min(100, (x.vida / x.max) * 100)) : 0;
    return `<li class="${x.activo ? "activo" : ""} ${x.cae ? "caido" : ""}">
      ${x.ini != null ? `<span class="ini">${esc(x.ini)}</span>` : ""}${ficha(x)}
      <span class="quien"><b>${esc(x.nombre)}</b>
        ${x.cae ? `<small>${x.tipo === "criatura" ? "Derrotado" : "Fuera de combate"}</small>` : x.activo ? "<small class=\"le-toca\">Le toca</small>" : ""}
        ${x.estados && x.estados.length ? `<span class="estados">${x.estados.map((e) => `<span class="estado" style="--c:${color(e.color, "#8795a7")}">${esc(e.nombre)}</span>`).join("")}</span>` : ""}</span>
      ${x.max ? `<span class="vida" role="meter" aria-valuemin="0" aria-valuemax="${esc(x.max)}" aria-valuenow="${esc(x.vida)}" aria-label="Vida de ${esc(x.nombre)}"><i style="width:${pct}%"></i><b>${esc(x.vida)} / ${esc(x.max)}</b></span>` : ""}
    </li>`;
  }
  function pintar(e) {
    const txt = JSON.stringify(e);
    if (txt === antes) return;
    antes = txt;
    enEspera = false;
    $("#espera").hidden = true;
    $("#tv").hidden = false;
    document.documentElement.style.setProperty("--acento", color(e.acento, "#f6b94b"));
    // El mapa solo se cambia si ha cambiado (así no parpadea)
    const svg = e.mapa ? e.mapa.svg : "";
    if (svg !== mapaAntes) {
      mapaAntes = svg;
      $("#tv-mapa").innerHTML = e.mapa ? svg : `<div class="sin-mapa"><h2>${esc(e.partida)}</h2></div>`;
    }
    const c = e.combate;
    $("#tv-cab").innerHTML = `<small>${esc(e.partida)}${e.sesion ? " · sesión " + esc(e.sesion) : ""}</small>` + (c
      ? (c.situacion ? `<h2 class="${c.situacion}">${c.situacion === "victoria" ? "¡Victoria!" : "El grupo ha caído"}</h2>`
        : `<span class="ronda">Combate · ronda ${esc(c.ronda)}</span>${c.activo ? `<h2>Le toca a <em>${esc(c.activo)}</em></h2>` : ""}`)
      : "<h2>El grupo</h2>");
    $("#tv-lista").innerHTML = (e.lista || []).map(fila).join("");
    if (e.ultima) $("#tv-ultima").innerHTML = ultimaHtml(e.ultima);
    // Cambio de turno y final del combate: un aviso grande arriba
    const activo = c && !c.situacion ? c.activo : null, sit = c ? c.situacion : null;
    if (sit && sit !== sitAntes) banner(sit === "victoria" ? "¡Victoria!" : "El grupo ha caído", sit === "victoria" ? "ok" : "mal");
    else if (activo && activo !== activoAntes && activoAntes !== undefined) banner("Le toca a " + activo, "");
    activoAntes = activo; sitAntes = sit;
  }
  const ultimaHtml = (d) => `<span class="rotulo">Última tirada</span><div class="ultima ${esc(d.clase || "")} ${d.critico ? "critico" : d.pifia ? "pifia" : ""}">
    <span class="dado-peque">${esc(d.dado)}</span><span><b>${esc(d.titulo)}</b><small>${esc(d.detalle || "")}</small></span></div>`;

  let tBanner = null;
  function banner(texto, clase) {
    const b = $("#banner");
    b.textContent = texto;
    b.className = "banner visible " + (clase || "");
    b.hidden = false;
    clearTimeout(tBanner);
    tBanner = setTimeout(() => { b.classList.remove("visible"); setTimeout(() => { b.hidden = true; }, 300); }, 2600);
  }

  function tirada(d) {
    if (sonido) TB.efectos.sonar(d);
    TB.efectos.mostrar(d, { rodar: true, dura: 3400 });
    $("#tv-ultima").innerHTML = ultimaHtml(d);
  }

  // ── Botones: sonido y pantalla completa (se esconden si no se mueve el ratón) ──
  $("#b-sonido").addEventListener("click", () => {
    sonido = !sonido;
    if (sonido) { TB.efectos.audio(); TB.efectos.rodar(); }
    $("#b-sonido").textContent = sonido ? "Sonido activado" : "Activar sonido";
    $("#b-sonido").setAttribute("aria-pressed", String(sonido));
    latir();
  });
  $("#b-completa").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener("fullscreenchange", () => { $("#b-completa").textContent = document.fullscreenElement ? "Salir de pantalla completa" : "Pantalla completa"; });
  let tRaton = null;
  const despertar = () => { document.body.classList.add("raton"); clearTimeout(tRaton); tRaton = setTimeout(() => document.body.classList.remove("raton"), 3000); };
  ["mousemove", "pointerdown", "keydown", "focusin"].forEach((t) => document.addEventListener(t, despertar));
  despertar();
  window.addEventListener("pagehide", () => canal.close());
})();
