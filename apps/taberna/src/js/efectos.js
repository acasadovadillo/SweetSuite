/*
 * Taberna — El sonido de los dados y la animación de los críticos.
 *
 * Lo usan la app (en un crítico o una pifia) y la pantalla de los jugadores
 * (en cada tirada). No hay archivos de audio: todo se genera en el navegador
 * con Web Audio, unos golpes de ruido filtrado (el dado rodando), un acorde
 * que sube (crítico) y un tono que se hunde (pifia).
 *
 *   TB.efectos.sonar(desc)          el dado y, si toca, el crítico o la pifia
 *   TB.efectos.rodar()              solo el dado rodando
 *   TB.efectos.mostrar(desc, opc)   el dado en grande, a pantalla completa
 *   TB.efectos.senal(svg, cx, cy)   señalar una casilla del mapa
 *
 * «desc» es una tirada ya contada: { dado, titulo, detalle, clase, critico, pifia }.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const quieto = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Sonido ──
  let ctx = null;
  function audio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function golpe(c, t, dur, frec, vol) {
    const n = Math.max(1, Math.floor(c.sampleRate * dur)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = frec; f.Q.value = 1.4; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(c.destination);
    s.start(t);
  }
  function nota(c, t, frec, dur, tipo, vol, hasta) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo || "triangle";
    o.frequency.setValueAtTime(frec, t);
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  // El dado: siete golpes cada vez más separados y uno sordo al pararse
  function rodar(retraso) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + (retraso || 0) + 0.01;
    [0, 0.06, 0.12, 0.19, 0.27, 0.36, 0.47].forEach((x, i) => golpe(c, t + x, 0.045, 1700 + Math.random() * 2000, 0.55 - i * 0.05));
    golpe(c, t + 0.6, 0.09, 650, 0.5);
  }
  function critico(retraso) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + (retraso || 0);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(c, t + i * 0.085, f, 0.55, "triangle", 0.16));
    nota(c, t + 0.34, 1567.98, 0.7, "sine", 0.07);
  }
  function pifia(retraso) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + (retraso || 0);
    nota(c, t, 233, 0.32, "sawtooth", 0.06, 196);
    nota(c, t + 0.3, 196, 0.32, "sawtooth", 0.06, 165);
    nota(c, t + 0.6, 165, 0.7, "sawtooth", 0.07, 82);
  }
  // Con «yaRodado», el dado ya sonó al empezar: solo lo del final
  function sonar(desc, yaRodado) {
    if (!yaRodado) rodar();
    const tras = yaRodado ? 0 : 0.7;
    if (desc.critico) critico(tras);
    else if (desc.pifia) pifia(tras);
  }

  // ── El dado en grande ──
  const PUNTOS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
  const cara = (n, cl) => `<svg class="cara-grande ${cl || ""}" viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="18"/>${(PUNTOS[n] || PUNTOS[6]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</svg>`;
  let capa = null, tFin = null, iv = null;
  function ocultar() {
    clearTimeout(tFin); clearInterval(iv);
    if (capa) capa.classList.remove("visible", "revelado");
  }
  // opc: { rodar: el dado da vueltas antes (la tele), dura: ms a la vista }
  function mostrar(desc, opc) {
    opc = opc || {};
    if (!capa) {
      capa = document.createElement("div");
      capa.className = "efecto";
      capa.setAttribute("role", "status");
      capa.setAttribute("aria-live", "polite");
      capa.addEventListener("click", ocultar);
      document.body.appendChild(capa);
    }
    clearTimeout(tFin); clearInterval(iv);
    capa.className = "efecto visible " + (desc.critico ? "critico" : desc.pifia ? "pifia" : desc.clase || "");
    const final = () => {
      clearInterval(iv);
      capa.innerHTML = `<div class="efecto-caja">${cara(desc.dado)}<b>${esc(desc.titulo)}</b>${desc.detalle ? `<span>${esc(desc.detalle)}</span>` : ""}</div>`;
      capa.classList.add("revelado");
      tFin = setTimeout(ocultar, opc.dura || 2200);
    };
    if (opc.rodar && !quieto()) {
      capa.classList.remove("revelado");
      // Por tiempo y no por vueltas: si el navegador frena los relojes, se ve igual
      const t0 = Date.now();
      const vuelta = () => { capa.innerHTML = `<div class="efecto-caja">${cara(1 + Math.floor(Math.random() * 6), "girando")}<b class="rodando">&nbsp;</b></div>`; };
      vuelta();
      iv = setInterval(() => { if (Date.now() - t0 >= 700) final(); else vuelta(); }, 80);
    } else final();
  }

  // Señalar una casilla: unos anillos que se abren en el mapa (svg), en (cx, cy)
  function senal(svg, cx, cy) {
    if (!svg) return;
    const ns = "http://www.w3.org/2000/svg", g = document.createElementNS(ns, "g");
    g.setAttribute("class", "senal");
    for (let i = 0; i < 3; i++) {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", cx); c.setAttribute("cy", cy); c.setAttribute("r", 16);
      c.style.animationDelay = i * 0.35 + "s";
      g.appendChild(c);
    }
    svg.appendChild(g);
    setTimeout(() => g.remove(), 2400);
  }

  TB.efectos = { audio, rodar, sonar, mostrar, ocultar, senal };
})();
