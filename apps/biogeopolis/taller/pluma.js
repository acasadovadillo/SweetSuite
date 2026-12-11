/*
 * Biogeópolis — La pluma: dibuja como a mano.
 *
 * Todo se traza en unidades del mapa. Un campo de ruido mueve un poco cada
 * punto según dónde está (así dos figuras que comparten un borde siguen
 * encajando), y la tinta engorda y adelgaza. Es siempre igual: el mapa se
 * pinta por trozos y los trozos tienen que casar.
 */
"use strict";
const TINTA = "#2b211c";
const CX = 0.866, CY = 0.5;             // la perspectiva: x hacia abajo-derecha, y hacia abajo-izquierda
let c = null;                           // el lienzo en el que se pinta
let R = Math.random;                    // el azar de cada cosa (con semilla)
let caja_ = null;                       // al medir: los límites de lo que se dibuja

function azar(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const entre = (a, b) => a + R() * (b - a);
const uno = (l) => l[Math.floor(R() * l.length)];
function h2(i, j, k) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 / 7 | 0); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1; }
function ruido(x, y, k) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(i, j, k) * (1 - a) + h2(i + 1, j, k) * a) * (1 - b) + (h2(i, j + 1, k) * (1 - a) + h2(i + 1, j + 1, k) * a) * b;
}
const mueve = (x, y) => [x + ruido(x / 64, y / 64, 1) * 2.6 + ruido(x / 13, y / 13, 2) * 0.75, y + ruido(x / 64, y / 64, 3) * 2.6 + ruido(x / 13, y / 13, 4) * 0.75];
function mide(x, y, m = 0) { if (!caja_) return; if (x - m < caja_[0]) caja_[0] = x - m; if (y - m < caja_[1]) caja_[1] = y - m; if (x + m > caja_[2]) caja_[2] = x + m; if (y + m > caja_[3]) caja_[3] = y + m; }

// ── Colores ──
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
function mez(a, b, t) { const p = rgb(a), q = rgb(b); return "#" + p.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (q[i] - v) * t))).toString(16).padStart(2, "0")).join(""); }
const osc = (h, t = 0.14) => mez(h, "#3a2433", t);
const cla = (h, t = 0.2) => mez(h, "#fff8e6", t);

// ── Puntos ──
function muestrea(pts, cerrado, curva, paso = 6) {
  const q = [], n = pts.length;
  if (curva) {
    const g = (i) => cerrado ? pts[(i % n + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < (cerrado ? n : n - 1); i++) {
      const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2), k = Math.max(2, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / paso));
      for (let s = 0; s < k; s++) {
        const t = s / k, t2 = t * t, t3 = t2 * t, f = (m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t2 + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t3);
        q.push([f(0), f(1)]);
      }
    }
    if (!cerrado) q.push(pts[n - 1]);
  } else {
    for (let i = 0; i < (cerrado ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso));
      for (let s = 0; s < k; s++) q.push([a[0] + (b[0] - a[0]) * s / k, a[1] + (b[1] - a[1]) * s / k]);
    }
    if (!cerrado) q.push(pts[n - 1]);
  }
  return q.map(([x, y]) => { mide(x, y, 4); return mueve(x, y); });
}
function camino(q, cerrado = true) { c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) c.lineTo(q[i][0], q[i][1]); if (cerrado) c.closePath(); }
// La tinta: una cinta que engorda y adelgaza
function tinta(q, cerrado, w = 2.1, col = TINTA) {
  if (caja_) return;
  const p = cerrado ? q.concat([q[0]]) : q, n = p.length;
  if (n < 2) return;
  let L = 0; const s = [0];
  for (let i = 1; i < n; i++) { L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); s.push(L); }
  const A = [], B = [], k0 = p[0][0] * 0.11 + p[0][1] * 0.07;
  for (let i = 0; i < n; i++) {
    const a = i ? p[i - 1] : cerrado ? p[n - 2] : p[0], b = i < n - 1 ? p[i + 1] : cerrado ? p[1] : p[n - 1];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    let g = w * (0.95 + 0.38 * ruido(s[i] / 24 + k0, k0 * 1.7, 9)) / 2;
    if (!cerrado) g *= Math.min(1, 0.4 + Math.min(s[i], L - s[i]) / 9);
    A.push([p[i][0] - dy * g, p[i][1] + dx * g]); B.push([p[i][0] + dy * g, p[i][1] - dx * g]);
  }
  c.fillStyle = col; camino(A.concat(B.reverse())); c.fill();
}
// Una figura: relleno, luz de arriba a la izquierda, y tinta
function forma(pts, col, o = {}) {
  const q = muestrea(pts, true, o.curva, o.paso);
  if (caja_) return q;
  if (col) {
    camino(q); c.fillStyle = col; c.fill();
    if (o.luz !== 0) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const k = o.luz || 1, g = c.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.45, y1);
      g.addColorStop(0, `rgba(255,250,225,${0.16 * k})`); g.addColorStop(0.5, "rgba(255,250,225,0)"); g.addColorStop(0.5, "rgba(70,40,60,0)"); g.addColorStop(1, `rgba(70,40,60,${0.2 * k})`);
      c.fillStyle = g; c.fill();
    }
  }
  if (o.w !== 0) tinta(q, true, o.w, o.tinta);
  return q;
}
const linea = (pts, o = {}) => tinta(muestrea(pts, false, o.curva, o.paso), false, o.w || 1.6, o.col);
const elipse = (x, y, rx, ry, n = 20, a0 = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + i / n * 6.2832) * rx, y + Math.sin(a0 + i / n * 6.2832) * ry]);
const ovalo = (x, y, rx, ry, col, o = {}) => forma(elipse(x, y, rx, ry, Math.max(8, Math.min(26, rx * 0.8 | 0))), col, Object.assign({ curva: true, paso: 3 }, o));
const arco = (x, y, rx, ry, a, b, o = {}) => linea(Array.from({ length: 9 }, (_, i) => { const t = a + (b - a) * i / 8; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; }), Object.assign({ curva: true, paso: 3 }, o));
// Sombra en el suelo
function sombra(x, y, rx, ry, a = 0.26) {
  mide(x - rx, y - ry); mide(x + rx, y + ry); if (caja_) return;
  c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx);
  g.addColorStop(0, `rgba(58,36,40,${a})`); g.addColorStop(1, "rgba(58,36,40,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 6.2832); c.fill(); c.restore();
}
function texto(t, x, y, tam, col = TINTA, o = {}) {
  if (caja_) { const a = tam * t.length * 0.32 + 4, b = o.m ? a * 0.6 + tam : tam; mide(x - a, y - b); mide(x + a, y + b); return; }
  c.save(); c.translate(x, y); if (o.m) c.transform(...o.m); if (o.giro) c.rotate(o.giro);
  c.font = `${o.peso || "bold"} ${tam}px "Chalkboard SE","Comic Sans MS",sans-serif`; c.textAlign = o.al || "center"; c.textBaseline = "middle"; c.fillStyle = col;
  if (o.borde) { c.lineJoin = "round"; c.lineWidth = o.gb || 4; c.strokeStyle = o.borde; c.strokeText(t, 0, 0); }
  c.fillText(t, 0, 0); c.restore();
}

// ── La escena: cada cosa se apunta y luego se pinta en orden ──
const SUELO = [], COSAS = [], PUNTOS = [];
let semilla = 1;
const apunta = (l, o) => { o.s = ++semilla * 7919; l.push(o); };
const suelo = (f, tipo = "suelo") => apunta(SUELO, { f, tipo });
const pon = (y, f) => apunta(COSAS, { f, y });
// Un sitio que se explica al tocarlo
const dice = (x, y, r, titulo, txt) => PUNTOS.push([Math.round(x), Math.round(y), r, titulo, txt]);
function midePieza(o) {
  const c0 = c; c = document.createElement("canvas").getContext("2d"); caja_ = [1e9, 1e9, -1e9, -1e9]; R = azar(o.s); o.f(); o.b = [caja_[0] - 14, caja_[1] - 14, caja_[2] + 14, caja_[3] + 14]; caja_ = null; c = c0;
}
let preparada = false;
function prepara() { if (preparada) return; preparada = true; SUELO.concat(COSAS).forEach(midePieza); COSAS.sort((a, b) => a.y - b.y); }
let motas = null, grano = null;
function patrones() {
  const hace = (t, n, f) => { const k = document.createElement("canvas"); k.width = k.height = t; const x = k.getContext("2d"); const r = azar(n); f(x, r, t); return k; };
  motas = hace(700, 5, (x, r, t) => { for (let i = 0; i < 5200; i++) { const o = r() < 0.6; x.fillStyle = o ? `rgba(60,38,30,${0.05 + r() * 0.11})` : `rgba(255,244,222,${0.05 + r() * 0.11})`; const z = 0.5 + r() * r() * 1.8; x.beginPath(); x.arc(r() * t, r() * t, z, 0, 6.3); x.fill(); } });
  grano = hace(512, 8, (x, r, t) => { const d = x.createImageData(t, t); for (let i = 0; i < d.data.length; i += 4) { const v = r() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * 10; } x.putImageData(d, 0, 0); });
}
// Pinta un trozo: x,y,ancho,alto en unidades del mapa, y los píxeles por unidad
function pinta(x, y, w, h, k, o = {}) {
  prepara(); if (!motas) patrones();
  const l = document.createElement("canvas"); l.width = Math.round(w * k); l.height = Math.round(h * k);
  c = l.getContext("2d", { willReadFrequently: !!o.mascara }); c.setTransform(k, 0, 0, k, -x * k, -y * k);
  const toca = (p) => p.b[0] < x + w && p.b[2] > x && p.b[1] < y + h && p.b[3] > y;
  const echa = (p) => { R = azar(p.s); c.save(); p.f(); c.restore(); };
  for (const p of SUELO) if (toca(p) && (!o.solo || o.solo === p.tipo)) echa(p);
  if (!o.sinCosas) for (const p of COSAS) if (toca(p)) echa(p);
  if (!o.mascara) {
    // Los bordes, algo más oscuros, y el grano del papel
    const g = c.createRadialGradient((X0 + X1) / 2, H / 2, H * 0.75, (X0 + X1) / 2, H / 2, W * 0.62); g.addColorStop(0, "rgba(60,35,40,0)"); g.addColorStop(1, "rgba(60,35,40,.13)"); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.setTransform(1, 0, 0, 1, -((x * k) % 512 + 512) % 512, -(y * k) % 512); c.fillStyle = c.createPattern(grano, "repeat"); c.fillRect(-600, -600, l.width + 1800, l.height + 1800);
  }
  return l;
}
