/*
 * Polilingo — La voz: la del propio dispositivo (speechSynthesis). Solo las
 * locales: las «Google …» de Chrome mandan el texto a sus servidores. Si no hay voz en un idioma, los ejercicios de escuchar
 * se cambian por otros y los altavoces no salen.
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const s = window.speechSynthesis || null;
  let voces = [];
  // Las de broma de macOS (Trinoids, Burbujas…) y las más robóticas, al final
  const RARAS = /eloquence|compact|espeak|albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i;
  const nota = (v) => (/premium|enhanced|mejorad|siri|natural|neural/i.test(v.name) ? 4 : 0) + (v.default ? 1 : 0) - (RARAS.test(v.name + " " + v.voiceURI) ? 10 : 0) + (/^(en-GB|fr-FR|it-IT|ru-RU|ja-JP|ar-(SA|001))/i.test(v.lang.replace("_", "-")) ? 2 : 0);
  function cargar() {
    if (!s) return;
    const n = s.getVoices() || [], antes = voces.length;
    voces = n.filter((v) => v.localService);
    if (!antes && voces.length && PL.app) PL.app.render();
  }
  if (s) { cargar(); if (s.addEventListener) s.addEventListener("voiceschanged", cargar); else s.onvoiceschanged = cargar; }

  const de = (id) => voces.filter((v) => v.lang.toLowerCase().replace("_", "-").split("-")[0] === id).sort((a, b) => nota(b) - nota(a))[0] || null;
  function decir(texto, id, lento) {
    const v = de(id);
    if (!s || !v || !texto) return false;
    s.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = v; u.lang = v.lang; u.rate = lento ? 0.55 : 0.9;
    s.speak(u);
    return true;
  }
  const callar = () => { if (s) s.cancel(); };
  PL.voz = { de, hay: (id) => !!de(id), decir, callar };
})();
