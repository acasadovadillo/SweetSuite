/*
 * Polilingo — El puente con SweetSuite.
 *
 * Polilingo vive dentro de SweetSuite: la entrada, la contraseña y la cuenta son
 * de SweetSuite, que le pasa a Polilingo su secreto (window.parent.SweetSuite).
 * Abierta sola (su carpeta, apps/polilingo/), se va a SweetSuite con ?app=polilingo:
 * allí sale la entrada de Polilingo, con su logo y su color, y al entrar se abre
 * solo Polilingo, como una app suelta. La cuenta y los datos son los mismos.
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=polilingo#app/polilingo");
    return;
  }
  PL.suite = ss;
  // ⌘K (Ctrl+K), también con la app delante: el cambiador de apps de SweetSuite
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "k" && !ss.suelta) { ev.preventDefault(); ss.elegirApp(); }
  });
})();
