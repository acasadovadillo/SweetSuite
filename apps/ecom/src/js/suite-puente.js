/*
 * Ecom — El puente con SweetSuite.
 *
 * Ecom vive dentro de SweetSuite: la entrada, la contraseña y la cuenta son
 * de SweetSuite, que le pasa a Ecom su secreto (window.parent.SweetSuite).
 * Abierta sola (su carpeta, apps/ecom/), se va a SweetSuite con ?app=ecom:
 * allí sale la entrada de Ecom, con su logo y su color, y al entrar se abre
 * solo Ecom, como una app suelta. La cuenta y los datos son los mismos.
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=ecom#app/ecom");
    return;
  }
  EC.suite = ss;
  // ⌘K (Ctrl+K), también con la app delante: el cambiador de apps de SweetSuite
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "k" && !ss.suelta) { ev.preventDefault(); ss.elegirApp(); }
  });
})();
