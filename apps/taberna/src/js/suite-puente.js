/*
 * Taberna — El puente con SweetSuite.
 *
 * Taberna vive dentro de SweetSuite: la entrada, la contraseña y la cuenta son
 * de SweetSuite, que le pasa a Taberna su secreto (window.parent.SweetSuite).
 * Abierta sola (su carpeta, apps/taberna/), se va a SweetSuite con ?app=taberna:
 * allí sale la entrada de Taberna, con su logo y su color, y al entrar se abre
 * solo Taberna, como una app suelta. La cuenta y los datos son los mismos.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=taberna#app/taberna");
    return;
  }
  TB.suite = ss;
  // ⌘K (Ctrl+K), también con la app delante: el cambiador de apps de SweetSuite
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "k" && !ss.suelta) { ev.preventDefault(); ss.elegirApp(); }
  });
})();
