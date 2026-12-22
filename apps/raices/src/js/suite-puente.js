/*
 * Raíces — El puente con SweetSuite.
 *
 * Raíces vive dentro de SweetSuite: la entrada, la contraseña y la cuenta son
 * de SweetSuite, que le pasa a Raíces su secreto (window.parent.SweetSuite).
 * Abierta sola (su carpeta, apps/raices/), se va a SweetSuite con ?app=raices:
 * allí sale la entrada de Raíces, con su logo y su color, y al entrar se abre
 * solo Raíces, como una app suelta. La cuenta y los datos son los mismos.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=raices#app/raices");
    return;
  }
  RZ.suite = ss;
  // ⌘K (Ctrl+K), también con la app delante: el cambiador de apps de SweetSuite
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "k" && !ss.suelta) { ev.preventDefault(); ss.elegirApp(); }
  });
})();
