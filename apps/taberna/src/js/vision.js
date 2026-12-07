/*
 * Taberna — Lo que ven los personajes en el mapa, la luz, la regla y las
 * áreas. Sin pantalla (con pruebas en tools/pruebas/piezas.mjs).
 *
 *   Los muros y las puertas cerradas tapan la vista. Cada ficha de jugador ve
 *   lo que tiene en línea recta (hasta 24 casillas); si el mapa está a
 *   oscuras, solo lo que alumbra una luz (una antorcha que lleve alguien o
 *   una luz puesta en el mapa) y las casillas de al lado.
 *   Lo que se ha visto una vez queda explorado: la niebla («1») se quita.
 *
 * El mapa aquí es { ancho, alto, celdas } (un carácter por casilla, ver
 * mapa.js); las casillas van por índice: y * ancho + x.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});

  const OPACAS = "mp";   // muro y puerta cerrada
  const ALCANCE = 24;    // lo más lejos que se ve con luz
  const opaca = (m, x, y) => OPACAS.indexOf(m.celdas[y * m.ancho + x]) >= 0;
  const dentro = (m, x, y) => x >= 0 && y >= 0 && x < m.ancho && y < m.alto;
  const d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

  // ¿Se ve la casilla (x1, y1) desde (x0, y0)? Se recorre la recta entre los
  // centros: la tapan las casillas opacas de en medio (las de los extremos
  // no: un muro se ve), y no se cuela por la esquina entre dos opacas.
  // Las cuentas van en enteros, para que las rectas que pasan justo por una
  // esquina den siempre lo mismo.
  function linea(m, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, n = 4 * Math.max(Math.abs(dx), Math.abs(dy));
    let px = x0, py = y0;
    for (let i = 1; i < n; i++) {
      const cx = Math.floor(((2 * x0 + 1) * n + 2 * dx * i) / (2 * n)), cy = Math.floor(((2 * y0 + 1) * n + 2 * dy * i) / (2 * n));
      if (cx === px && cy === py) continue;
      if (cx !== px && cy !== py && opaca(m, cx, py) && opaca(m, px, cy)) return false;
      if (cx === x1 && cy === y1) return true;
      if (opaca(m, cx, cy)) return false;
      px = cx; py = cy;
    }
    return true;
  }

  // Lo que alumbran las luces: [{ x, y, radio }] → una casilla por índice (1 = con luz)
  function alumbra(m, fuentes) {
    const luz = new Uint8Array(m.ancho * m.alto);
    (fuentes || []).forEach((f) => {
      const r = Math.max(0, Math.round(f.radio || 0));
      for (let y = f.y - r; y <= f.y + r; y++) for (let x = f.x - r; x <= f.x + r; x++) {
        if (dentro(m, x, y) && d2(x, y, f.x, f.y) <= (r + 0.5) * (r + 0.5) && linea(m, f.x, f.y, x, y)) luz[y * m.ancho + x] = 1;
      }
    });
    return luz;
  }

  // Lo que ven ahora los ojos [{ x, y }]: una casilla por índice (1 = se ve)
  function visibles(m, ojos, fuentes, oscuro) {
    const w = m.ancho, h = m.alto, v = new Uint8Array(w * h), luz = oscuro ? alumbra(m, fuentes) : null;
    (ojos || []).forEach((o) => {
      if (!dentro(m, o.x, o.y)) return;
      for (let y = Math.max(0, o.y - ALCANCE); y <= Math.min(h - 1, o.y + ALCANCE); y++) {
        for (let x = Math.max(0, o.x - ALCANCE); x <= Math.min(w - 1, o.x + ALCANCE); x++) {
          const i = y * w + x, dd = d2(x, y, o.x, o.y);
          if (v[i] || dd > (ALCANCE + 0.5) * (ALCANCE + 0.5)) continue;
          if (oscuro && dd > 2 && !luz[i]) continue;   // a oscuras: lo de al lado y lo alumbrado
          if (linea(m, o.x, o.y, x, y)) v[i] = 1;
        }
      }
    });
    // Los muros que bordean lo que se ve, también (así las salas se ven enteras)
    const extra = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (v[i] || !opaca(m, x, y)) continue;
      const junto = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => dentro(m, x + a, y + b) && v[(y + b) * w + x + a] && !opaca(m, x + a, y + b));
      if (junto && (!oscuro || luz[i] || (ojos || []).some((o) => d2(x, y, o.x, o.y) <= 2))) extra.push(i);
    }
    extra.forEach((i) => { v[i] = 1; });
    // …y las esquinas, entre dos muros que ya se ven
    const esquinas = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (v[i] || !opaca(m, x, y)) continue;
      const muroVisto = (a, b) => dentro(m, x + a, y + b) && v[(y + b) * w + x + a] && opaca(m, x + a, y + b);
      if ([[1, 0], [-1, 0]].some(([a]) => muroVisto(a, 0)) && [[0, 1], [0, -1]].some(([, b]) => muroVisto(0, b)) &&
          [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => dentro(m, x + a, y + b) && v[(y + b) * w + x + a] && !opaca(m, x + a, y + b))) esquinas.push(i);
    }
    esquinas.forEach((i) => { v[i] = 1; });
    return v;
  }

  // La niebla («1» sin explorar) tras ver lo de «v»
  function explorar(niebla, v) {
    let s = "";
    for (let i = 0; i < niebla.length; i++) s += v[i] ? "0" : niebla[i];
    return s;
  }

  // La regla: lo que se anda de una casilla a otra (una diagonal cuenta 1)
  const medir = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

  // Un área desde «a» hasta «b»: «circulo» (de radio la distancia) o «cono»
  // (de 90°, hacia b). Devuelve los índices de las casillas que pilla.
  function area(forma, a, b, w, h) {
    const out = [], L = Math.sqrt(d2(a.x, a.y, b.x, b.y));
    if (forma === "cono" && !L) return out;
    const ux = (b.x - a.x) / (L || 1), uy = (b.y - a.y) / (L || 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dd = d2(x, y, a.x, a.y);
      if (dd > (L + 0.5) * (L + 0.5)) continue;
      if (forma === "cono") {
        if (!dd) continue;
        if (((x - a.x) * ux + (y - a.y) * uy) / Math.sqrt(dd) < Math.SQRT1_2 - 1e-9) continue;
      }
      out.push(y * w + x);
    }
    return out;
  }

  TB.vision = { OPACAS, ALCANCE, opaca, linea, alumbra, visibles, explorar, medir, area };
})();
