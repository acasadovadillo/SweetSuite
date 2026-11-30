/*
 * Ironrack — Temporizador de descanso entre series.
 *
 * Se arranca solo al marcar una serie, con el descanso de ese ejercicio, y va
 * en la cabecera del entreno: la cuenta atrás y, al acabar, lo que toca
 * («Serie 3 de 4 · Press banca», «80 kg × 10»). Cuenta hasta una HORA de fin, no hacia
 * atrás segundo a segundo: si el móvil bloquea la pantalla o la app pasa a
 * segundo plano, al volver marca lo que de verdad queda. Es cosa de este
 * dispositivo, así que vive en localStorage y no en el documento.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});
  const U = IR.u;
  const CLAVE = "sweetsuite_ironrack_descanso";

  let T = { fin: 0, total: 0, avisado: false, sig: null };
  try { T = Object.assign(T, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch (e) { /* sin guardar */ }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(T)); } catch (e) { /* nada */ } };

  // El sonido necesita que el AudioContext nazca de un toque del usuario; el
  // de marcar la serie sirve.
  let audio = null;
  function desbloquear() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
    } catch (e) { audio = null; }
  }
  function pitar() {
    if (!audio || !IR.almacen.S.doc || IR.almacen.S.doc.ajustes.sonido === false) return;
    [0, 0.22, 0.44].forEach((t, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, audio.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18);
      o.connect(g).connect(audio.destination);
      o.start(audio.currentTime + t);
      o.stop(audio.currentTime + t + 0.2);
    });
  }

  // sig: { donde, peso }, lo que toca después
  function iniciar(seg, sig) {
    desbloquear();
    T = { fin: Date.now() + seg * 1000, total: seg * 1000, avisado: false, sig: sig || null };
    guardar();
    pintar();
  }
  function sumar(seg) {
    if (!T.fin) return;
    T.fin = Math.max(Date.now() + 1000, T.fin + seg * 1000);
    T.total = Math.max(T.total + seg * 1000, 1000);
    T.avisado = false;
    guardar();
    pintar();
  }
  function parar() {
    T = { fin: 0, total: 0, avisado: false, sig: null };
    guardar();
    pintar();
  }

  function pintar() {
    const el = document.getElementById("descanso");
    if (!el) return;
    const a = IR.almacen.S.doc && IR.almacen.S.doc.actual;
    if (!T.fin || !a || a.preparando) { el.hidden = true; return; }
    const queda = T.fin - Date.now();
    if (queda <= 0 && !T.avisado) {
      T.avisado = true;
      guardar();
      pitar();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
    // Pasado un rato del final, se quita solo
    if (queda < -30000) { parar(); return; }
    const fraccion = T.total ? Math.max(0, Math.min(1, queda / T.total)) : 0;
    el.hidden = false;
    el.classList.toggle("terminado", queda <= 0);
    // Los botones se crean una vez: rehacerlos cuatro veces por segundo se
    // comería algún toque.
    if (!el.firstChild) {
      el.innerHTML = `<div class="descanso-barra"></div>
        <div class="descanso-fila">
          <div class="descanso-tiempo"><small></small><b></b></div>
          <div class="descanso-sig"><small></small><b></b><span></span></div>
          <button class="icono" data-a="descansoMenos" aria-label="Quitar 15 segundos">−15</button>
          <button class="icono" data-a="descansoMas" aria-label="Añadir 15 segundos">+15</button>
          <button class="btn" data-a="descansoSaltar"></button>
        </div>
        <p class="solo-lector" aria-live="polite"></p>`;
    }
    const sig = T.sig || {};
    el.querySelector(".descanso-barra").style.transform = "scaleX(" + fraccion.toFixed(4) + ")";
    el.querySelector(".descanso-tiempo small").textContent = queda > 0 ? "Descanso" : "¡Ya!";
    el.querySelector(".descanso-tiempo b").textContent = queda > 0 ? U.reloj(queda + 999) : "00:00";
    // Lo que viene: el ejercicio y, debajo, la serie y lo que se propone
    el.querySelector(".descanso-sig small").textContent = queda > 0 ? "Luego" : "Ahora";
    el.querySelector(".descanso-sig b").textContent = sig.ej || "La siguiente serie";
    el.querySelector(".descanso-sig span").textContent = [sig.serie, sig.peso].filter(Boolean).join(" · ");
    el.querySelectorAll(".icono").forEach((b) => { b.hidden = queda <= 0; });
    el.querySelector("[data-a=descansoSaltar]").textContent = queda > 0 ? "Saltar" : "Cerrar";
    // Al lector de pantalla, solo el final (no cada segundo)
    const lector = el.querySelector(".solo-lector"), dicho = queda > 0 ? "" : "Descanso terminado. Ahora: " + [sig.ej, sig.serie, sig.peso].filter(Boolean).join(", ");
    if (lector.textContent !== dicho) lector.textContent = dicho;
  }

  setInterval(pintar, 250);

  Object.assign(IR.acc, {
    descansoMas: () => sumar(15),
    descansoMenos: () => sumar(-15),
    descansoSaltar: () => parar(),
  });

  IR.descanso = { iniciar, parar, pintar, desbloquear, pitar };
})();
