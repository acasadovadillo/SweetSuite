/*
 * Friki — Utilidades comunes: el escape de HTML y los números.
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);

  // Un número con separador de miles («12.345»)
  const nf = new Intl.NumberFormat("es-ES");
  const num = (n) => nf.format(n);

  FK.u = { esc, num };
})();
