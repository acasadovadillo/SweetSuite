/*
 * Odisea — Utilidades comunes: formato de números y fechas, identificadores,
 * escape de HTML y días («2026-11-25», en la hora de aquí).
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // En el móvil el teclado decimal puede escribir coma o punto: valen los dos.
  const num = (v) => {
    if (v == null || v === "") return null;
    const n = parseFloat(String(v).replace(",", "."));
    return isFinite(n) ? n : null;
  };

  const nf1 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
  const n0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
  const entero = (n) => n0.format(Math.round(n || 0));
  const decimal = (n) => nf1.format(n);
  const euros = (n) => n0.format(Math.round(n || 0)) + " €";

  const fFecha = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short" });
  const fFechaLarga = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fHora = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" });
  const fMes = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" });
  const fCorta = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
  const fecha = (t) => fFecha.format(t);
  const fechaLarga = (t) => fFechaLarga.format(t);
  const hora = (t) => fHora.format(t);
  const mes = (t) => { const s = fMes.format(t); return s.charAt(0).toUpperCase() + s.slice(1); };
  const corta = (t) => fCorta.format(t);

  const dos = (n) => String(n).padStart(2, "0");
  // El día de una fecha, en la hora de aquí: «2026-11-25»
  const dia = (t) => { const d = new Date(t == null ? Date.now() : t); return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); };
  // Mediodía: sumar días no tropieza con el cambio de hora
  const fechaDe = (dd) => { const [a, m, d] = dd.split("-").map(Number); return new Date(a, m - 1, d, 12); };
  const mas = (dd, n) => { const f = fechaDe(dd); f.setDate(f.getDate() + n); return dia(f); };
  const semanaDe = (dd) => mas(dd, -diaSemana(dd));              // su lunes
  const diaSemana = (dd) => (fechaDe(dd).getDay() + 6) % 7;      // 0 lunes … 6 domingo
  const entre = (a, b) => Math.round((fechaDe(b) - fechaDe(a)) / 86400000);

  OD.u = {
    esc, uid, num, entero, decimal, euros, fecha, fechaLarga, hora, mes, corta,
    dia, fechaDe, mas, semanaDe, diaSemana, entre,
  };
})();
