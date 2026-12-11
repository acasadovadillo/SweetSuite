/*
 * Biogeópolis — El puente con SweetSuite.
 *
 * Biogeópolis vive dentro de SweetSuite. No guarda nada, así que no pide ni el
 * secreto de la cuenta ni un token. Abierta sola (su carpeta,
 * apps/biogeopolis/), se va a SweetSuite con ?app=biogeopolis: allí sale su
 * entrada y, al entrar, se abre solo la ciudad.
 */
(function () {
  "use strict";
  let ss = null;
  try { ss = window.parent !== window ? window.parent.SweetSuite || null : null; } catch (e) { ss = null; }
  if (!ss) {
    location.replace("../../?app=biogeopolis#app/biogeopolis");
    return;
  }
  // El botón de volver: al inicio o, abierta suelta, a la cuenta
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("volver");
    if (ss.suelta) b.textContent = "Tu cuenta";
    b.onclick = () => ss.volver();
  });
})();
