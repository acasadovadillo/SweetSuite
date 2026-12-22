/*
 * Friki — El puente con SweetSuite.
 *
 * Friki vive dentro de SweetSuite: la entrada, la contraseña y la cuenta son
 * de SweetSuite. No guarda nada, así que no pide ni secreto ni token.
 * Abierta sola (su carpeta, apps/friki/), se va a SweetSuite con ?app=friki:
 * allí sale la entrada de Friki, con su logo y su color, y al entrar se abre
 * solo Friki, como una app suelta.
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=friki#app/friki");
    return;
  }
  FK.suite = ss;
  // ⌘K (Ctrl+K), también con la app delante: el cambiador de apps de SweetSuite
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "k" && !ss.suelta) { ev.preventDefault(); ss.elegirApp(); }
  });
})();
