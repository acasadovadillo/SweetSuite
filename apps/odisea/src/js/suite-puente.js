/*
 * Odisea — El puente con SweetSuite.
 *
 * Odisea vive dentro de SweetSuite: la entrada, la contraseña y la cuenta son
 * de SweetSuite, que le pasa a Odisea su secreto (window.parent.SweetSuite).
 * Abierta sola (su carpeta, apps/odisea/), se va a SweetSuite con ?app=odisea:
 * allí sale la entrada de Odisea, con su logo y su color, y al entrar se abre
 * solo Odisea, como una app suelta. La cuenta y los datos son los mismos.
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=odisea#app/odisea");
    return;
  }
  OD.suite = ss;
})();
