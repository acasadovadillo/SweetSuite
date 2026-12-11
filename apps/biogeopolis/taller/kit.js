/*
 * Biogeópolis — El kit: casas, plantas, piedras, puentes, barcas, bichos y
 * gente, para montar los barrios (barrios.js).
 */
"use strict";
const MURO = ["#f0e8cf", "#ece0cf", "#f3ecdf", "#e6d9c3", "#ead9cf", "#dcd9d6", "#efe3b8", "#e3d3c6"];
const TEJA = ["#c25a3f", "#b4643f", "#a9573f", "#8d5a3c", "#c86f4a", "#9a948f", "#7c4f3a"];
const MADERA = "#a0703f", MADERA2 = "#7a4f2c", PIEDRA = "#cbc3b4", HIERBA = "#79b04a", AGUA = "#54aede";

// ── Cajas: (x,y) es la esquina de delante; A va a la izquierda y B a la derecha ──
function marco(x, y, A, B) {
  const x0 = x - (A - B) * CX, y0 = y - (A + B) * CY, p = (a, b, z = 0) => [x0 + (a - b) * CX, y0 + (a + b) * CY - z];
  return { p, A, B, iz: (u, v) => p(u, B, v), de: (u, v) => p(A, B - u, v) };
}
const cuadro = (f, u, v, w, h) => [f(u, v), f(u + w, v), f(u + w, v + h), f(u, v + h)];
function caja(x, y, A, B, H, col, o = {}) {
  const m = marco(x, y, A, B), z = o.z || 0, { p, iz, de } = m;
  if (o.iz !== 0) pared(iz, A, z, H, col, o);
  if (o.de !== 0) pared(de, B, z, H, o.col2 || osc(col, 0.17), Object.assign({}, o, { der: 1 }));
  if (o.techo !== 0) forma([p(0, 0, z + H), p(A, 0, z + H), p(A, B, z + H), p(0, B, z + H)], o.techo || cla(col, 0.28), { luz: 0.5 });
  m.H = z + H; return m;
}
function pared(f, w, z, h, col, o = {}) {
  const q = forma(cuadro(f, 0, z, w, h), col, { luz: 0 });
  if (caja_) return;
  // Más oscura abajo y hacia la esquina, como con aerógrafo
  const a = f(0, z), b = f(0, z + h), g = c.createLinearGradient(0, a[1], 0, b[1]);
  g.addColorStop(0, `rgba(80,48,52,${o.der ? 0.26 : 0.2})`); g.addColorStop(0.45, "rgba(80,48,52,.03)"); g.addColorStop(1, "rgba(255,248,225,.1)");
  camino(q); c.fillStyle = g; c.fill();
  tinta(q, true, 2.2);
  const n = (o.piedra === undefined ? 0.5 : o.piedra) * w * h / 620;
  for (let i = 0; i < n; i++) piedrita(f, entre(4, w - 18), z + entre(4, h - 10));
  if (o.hiedra) hiedra(f, w * o.hiedra, z, h * 0.8);
}
function piedrita(f, u, v) {
  const w = entre(8, 14), h = entre(4.5, 7), k = R();
  linea(k < 0.35 ? [f(u, v + h), f(u, v), f(u + w, v)] : k < 0.7 ? [f(u, v + h), f(u + w, v + h), f(u + w, v)] : [f(u, v), f(u + w, v)], { w: 1.1, col: "rgba(43,33,28,.62)" });
}
function hiedra(f, u, z, h) { for (let i = 0; i < 26; i++) { const t = R(), [x, y] = f(u + (R() - 0.5) * (34 - 22 * t), z + h * t); ovalo(x, y, entre(4, 7), entre(3.5, 5.5), uno(["#5f9a3e", "#78ad4c", "#4b8236"]), { w: 1, luz: 0 }); } }
// Tejas sobre un paño: de alero (a-b) a cumbrera (d-e)
function tejas(a, b, e, d, col, o = {}) {
  forma([a, b, e, d], col, { luz: 0.9 });
  if (caja_) return;
  const P = (s, t) => { const x1 = a[0] + (b[0] - a[0]) * s, y1 = a[1] + (b[1] - a[1]) * s, x2 = d[0] + (e[0] - d[0]) * s, y2 = d[1] + (e[1] - d[1]) * s; return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; };
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), A = Math.hypot(d[0] - a[0], d[1] - a[1]), nf = Math.max(2, Math.round(A / 14)), nc = Math.max(2, Math.round(L / 15));
  for (let i = 0; i < nf; i++) for (let j = 0; j < nc; j++) {
    const s0 = (j + (i % 2) * 0.5) / nc, s1 = s0 + 1 / nc, t0 = i / nf, t1 = (i + 0.8) / nf; if (s1 > 1) continue; const k = R();
    if (k < 0.13) { camino([P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)].map((q) => mueve(...q))); c.fillStyle = R() < 0.5 ? "rgba(255,225,190,.2)" : "rgba(70,25,30,.2)"; c.fill(); }
    if (k < (o.dens || 0.55)) linea(R() < 0.6 ? [P(s0, t1), P(s0 + 0.12 / nc, t0 + 0.12 / nf), P(s1, t0 + 0.02)] : [P(s0, t0), P(s1, t0)], { w: 1.25, col: "rgba(43,25,22,.75)", paso: 4 });
  }
}
function tablas(a, b, e, d, n, col) {
  forma([a, b, e, d], col);
  for (let i = 1; i < n; i++) { const t = i / n; linea([[a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t], [b[0] + (e[0] - b[0]) * t, b[1] + (e[1] - b[1]) * t]], { w: 1.1, col: "rgba(43,25,22,.7)" }); }
}
// ── Ventanas, puertas y toldos (en la cara f) ──
function ventana(f, u, v, w, h, o = {}) {
  if (o.arco) { const n = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; n.push(f(u + w / 2 + Math.cos(t) * w / 2, v + h * 0.66 + Math.sin(t) * h * 0.34)); } const M = (k) => { const r = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; r.push(f(u + w / 2 + Math.cos(t) * (w / 2 + k), v + h * 0.66 + Math.sin(t) * (h * 0.34 + k))); } return [f(u - k, v - k), f(u + w + k, v - k)].concat(r); }; forma(M(3), o.marco || "#f7f0df", { luz: 0, w: 1.6 }); forma(M(-0.5), o.cristal || "#a5d3ea", { w: 1.4 }); }
  else { forma(cuadro(f, u - 3, v - 3, w + 6, h + 6), o.marco || "#f7f0df", { luz: 0, w: 1.6 }); forma(cuadro(f, u, v, w, h), o.cristal || uno(["#a5d3ea", "#93c6e2", "#b4dcec", "#86b6d6"]), { w: 1.4 }); }
  if (!caja_ && !o.oscura) { c.globalAlpha = 0.5; linea([f(u + w * 0.2, v + h * 0.3), f(u + w * 0.5, v + h * 0.75)], { w: 2.4, col: "#fff" }); c.globalAlpha = 1; }
  if (o.gente) { const [x, y] = f(u + w / 2, v); c.save(); camino(cuadro(f, u, v, w, h)); c.clip(); quien(x, y + 30, o.gente === true ? {} : o.gente, { suelta: 1, e: 0.8 }); c.restore(); }
  linea([f(u + w / 2, v), f(u + w / 2, v + h)], { w: 1.3 }); if (h > 22) linea([f(u, v + h * 0.55), f(u + w, v + h * 0.55)], { w: 1.2 });
  linea([f(u - 5, v - 3), f(u + w + 5, v - 3)], { w: 2.6 });
  if (o.contra) for (const k of [-1, 1]) { const a = k < 0 ? u - 3 - w * 0.5 : u + w + 3; forma(cuadro(f, a, v - 1, w * 0.5, h + 2), o.contra, { w: 1.5 }); for (let i = 1; i < 4; i++) linea([f(a + 2, v + h * i / 4), f(a + w * 0.5 - 2, v + h * i / 4)], { w: 0.9 }); }
  if (o.flor) { forma(cuadro(f, u - 3, v - 11, w + 6, 8), MADERA, { w: 1.4 }); for (let i = 0; i < 7; i++) { const [x, y] = f(u + R() * w, v - 2 + R() * 5); ovalo(x, y, 3.6, 3.2, uno(["#e0574f", "#f0c53a", "#e58ab0", "#6aa544", "#6aa544"]), { w: 0.9, luz: 0 }); } }
}
function puerta(f, u, w, h, col, o = {}) {
  const z = o.z || 0, pts = o.recta ? cuadro(f, u, z, w, h) : [f(u, z), f(u + w, z)].concat(Array.from({ length: 9 }, (_, i) => { const t = Math.PI * i / 8; return f(u + w / 2 + Math.cos(t) * w / 2, z + h * 0.68 + Math.sin(t) * h * 0.32); }));
  forma(pts, col || uno(["#8a5a34", "#3f6f7d", "#9a4535", "#5d7a48", "#6a4a7a"]), { w: 2.4 });
  for (let i = 1; i < 4; i++) linea([f(u + w * i / 4, z + 3), f(u + w * i / 4, z + h * 0.82)], { w: 1 });
  const [x, y] = f(u + w * 0.8, z + h * 0.4); ovalo(x, y, 2, 2, "#f0c53a", { w: 1, luz: 0 });
}
function toldo(f, u, v, w, sal, col, dx, dy) { // sale hacia delante (dx,dy por unidad)
  const n = Math.max(3, Math.round(w / 14));
  for (let i = 0; i < n; i++) { const a = u + w * i / n, b = u + w * (i + 1) / n, A = f(a, v), B = f(b, v), C = f(b, v - sal * 0.55), D = f(a, v - sal * 0.55), k = [dx * sal, dy * sal]; forma([A, B, [C[0] + k[0], C[1] + k[1]], [(C[0] + D[0]) / 2 + k[0], (C[1] + D[1]) / 2 + k[1] + 4], [D[0] + k[0], D[1] + k[1]]], i % 2 ? "#fbf3e2" : col, { w: 1.5 }); }
}
// ── La casa ──
function casa(x, y, o = {}) {
  const A = o.A || 96, B = o.B || 80, H = o.H || 92, rh = o.rh === undefined ? 52 : o.rh, muro = o.muro || uno(MURO), tej = o.teja || uno(TEJA), al = 9, tip = o.tip || uno(["a", "b"]);
  sombraCaja(x, y, A, B);
  const m = caja(x, y, A, B, H, muro, { techo: tip === "plano" ? cla(muro, 0.1) : 0, piedra: o.piedra, hiedra: o.hiedra }), { p, iz, de } = m;
  if (o.zoc) { pared(iz, A, 0, 16, o.zoc, { piedra: 2 }); pared(de, B, 0, 16, osc(o.zoc, 0.15), { der: 1, piedra: 2 }); }
  // Huecos
  const col = o.contra === undefined ? (R() < 0.35 ? uno(["#4f7f94", "#5d8a4a", "#a4563e", "#7a6aa0"]) : null) : o.contra;
  const pisos = Math.max(1, Math.round((H - 14) / 50)), ha = (H - 12) / pisos;
  const llena = (f, w, hayP, lado) => {
    const n = Math.max(1, Math.floor((w - 12) / (col ? 44 : 34))), pa = w / n;
    for (let k = 0; k < pisos; k++) for (let i = 0; i < n; i++) {
      if (k === 0 && hayP && i === Math.floor(n / 2)) { puerta(f, pa * (i + 0.5) - 12, 24, Math.min(46, ha * 0.95), o.cp); continue; }
      if (k === 0 && o.tienda === lado) continue;
      if (R() < 0.12 && !o.todo) continue;
      const vw = col ? 14 : 17, vh = Math.min(27, ha * 0.5);
      ventana(f, pa * (i + 0.5) - vw / 2, 12 + ha * k + ha * 0.12, vw, vh, { contra: col, flor: R() < 0.18, arco: !col && (o.arcos || R() < 0.16), gente: R() < (o.vecinos === undefined ? 0.09 : o.vecinos) });
    }
  };
  if (o.huecos !== 0) { llena(iz, A, o.puerta === "i", "i"); llena(de, B, o.puerta !== "i" && o.puerta !== 0, "d"); }
  if (o.tienda) { const f = o.tienda === "i" ? iz : de, w = o.tienda === "i" ? A : B; forma(cuadro(f, 9, 12, w * 0.5, 30), "#6f8ea0", { w: 1.8 }); for (let i = 0; i < 9; i++) { const [a, b] = f(13 + R() * (w * 0.5 - 8), 15 + R() * 12); ovalo(a, b, 3.6, 3.4, uno(CALIENTES), { w: 1, luz: 0 }); } puerta(f, 12 + w * 0.5 + 6, 22, 42, o.cp, { recta: 1 }); toldo(f, 4, 52, w - 8, 24, o.toldo || uno(["#c8402f", "#3f7f94", "#5d8a4a"]), o.tienda === "i" ? -0.5 : 0.5, 0.35); }
  // Tejado
  const ch = () => { if (o.chim === 0 || (o.chim === undefined && R() < 0.35)) return; const [a, b] = p(A * 0.35, B * 0.35, H + rh * 0.75); forma([[a - 7, b + 14], [a - 7, b - 18], [a + 7, b - 18], [a + 7, b + 14]], "#c9a491", { w: 2 }); forma([[a - 10, b - 17], [a + 10, b - 17], [a + 10, b - 23], [a - 10, b - 23]], "#b58d7a", { w: 1.8 }); };
  if (tip === "a") {
    forma([de(0, H), de(B, H), de(B / 2, H + rh)], osc(muro, 0.17), { luz: 0.6 });
    if (R() < 0.7) { const q = de(B / 2, H + rh * 0.36); ovalo(q[0], q[1], 7, 9, "#86b6d6", { w: 1.8 }); }
    forma([p(-al, -al, H - 5), p(A + al, -al, H - 5), p(A + al, B / 2, H + rh + 4), p(-al, B / 2, H + rh + 4)], osc(tej, 0.35)); ch();
    tejas(p(-al, B + al, H - 5), p(A + al, B + al, H - 5), p(A + al, B / 2, H + rh + 4), p(-al, B / 2, H + rh + 4), tej);
    linea([p(A + al, B + al, H - 5), p(A + al, B / 2, H + rh + 4), p(A + al, -al, H - 5)], { w: 4.5, col: osc(tej, 0.5) });
  } else if (tip === "b") {
    forma([iz(0, H), iz(A, H), iz(A / 2, H + rh)], muro, { luz: 0.6 });
    if (R() < 0.7) { const q = iz(A / 2, H + rh * 0.36); ovalo(q[0], q[1], 7, 9, "#93c6e2", { w: 1.8 }); }
    forma([p(-al, -al, H - 5), p(-al, B + al, H - 5), p(A / 2, B + al, H + rh + 4), p(A / 2, -al, H + rh + 4)], osc(tej, 0.2)); ch();
    tejas(p(A + al, B + al, H - 5), p(A + al, -al, H - 5), p(A / 2, -al, H + rh + 4), p(A / 2, B + al, H + rh + 4), tej);
    linea([p(A + al, B + al, H - 5), p(A / 2, B + al, H + rh + 4), p(-al, B + al, H - 5)], { w: 4.5, col: osc(tej, 0.5) });
  } else if (tip === "pico") {
    const k = p(A / 2, B / 2, H + rh); tejas(p(-al, B + al, H - 4), p(A + al, B + al, H - 4), k, k, tej); tejas(p(A + al, B + al, H - 4), p(A + al, -al, H - 4), k, k, osc(tej, 0.16));
  } else { // azotea con pretil
    const z = H + 14; pared((u, v) => p(0 + u, 0, v), A, H, 14, osc(muro, 0.25), { piedra: 0 }); pared((u, v) => p(0, u, v), B, H, 14, osc(muro, 0.1), { piedra: 0 });
    if (o.azotea) o.azotea(m, H);
    pared(iz, A, H, 14, cla(muro, 0.1), { piedra: 0 }); pared(de, B, H, 14, osc(muro, 0.12), { piedra: 0, der: 1 });
    void z;
  }
  if (o.letrero) { const f = o.lado === "d" ? de : iz, w = o.lado === "d" ? B : A, v = o.lv || H - 34, ft = Math.min(12.5, (w - 22) / o.letrero.length * 1.5), lw = Math.min(w - 6, o.letrero.length * ft * 0.7 + 14); forma(cuadro(f, w / 2 - lw / 2, v, lw, 19), o.cl || "#b0713f", { w: 2 }); const [a, b] = f(w / 2, v + 9.5); texto(o.letrero, a, b, ft, o.ctl || "#fff3d6", { m: [1, o.lado === "d" ? -0.577 : 0.577, 0, 1, 0, 0] }); }
  return m;
}
const CALIENTES = ["#e0574f", "#f0c53a", "#e58a3a", "#6aa544", "#8f4aa0", "#f4b6c2"];
function sombraCaja(x, y, A, B) { const m = marco(x, y, A, B), p = m.p; if (caja_) { mide(...p(A + 40, 0)); mide(x, y + 20); return; } c.fillStyle = "rgba(58,36,40,.2)"; camino([p(A, B), p(A + 34, B - 6), p(A + 34, -6), p(A, 0)].map((q) => mueve(...q))); c.fill(); camino([p(0, B), p(6, B + 12), p(A + 20, B + 8), p(A, B)].map((q) => mueve(...q))); c.fill(); }

// ── Cilindros, cúpulas, conos ──
function cilindro(x, y, r, h, col, o = {}) {
  const k = o.k || 0.56, pts = [], n = 14; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; pts.push([x + Math.cos(t) * r, y + Math.sin(t) * r * k]); } const r2 = o.r2 === undefined ? r : o.r2;
  for (let i = n; i >= 0; i--) { const t = Math.PI * i / n; pts.push([x + Math.cos(t) * r2, y - h + Math.sin(t) * r2 * k]); }
  const q = forma(pts, col, { luz: 0, paso: 5 });
  if (!caja_) { const g = c.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, "rgba(255,250,230,.25)"); g.addColorStop(0.4, "rgba(255,250,230,0)"); g.addColorStop(1, "rgba(60,35,50,.34)"); camino(q); c.fillStyle = g; c.fill(); tinta(q, true, 2.2); }
  if (o.piedra) for (let i = 0; i < r * h / 260 * o.piedra; i++) { const a = entre(0.3, 2.8), v = entre(6, h - 8), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * k - v; linea([[px, py], [px + 9 * Math.sin(a), py]], { w: 1.1, col: "rgba(43,33,28,.6)" }); }
  if (o.techo !== 0) ovalo(x, y - h, r2, r2 * k, o.techo || cla(col, 0.3), { luz: 0.5 });
}
function cupula(x, y, r, h, col, o = {}) { const p = []; for (let i = 0; i <= 12; i++) { const t = Math.PI + Math.PI * i / 12; p.push([x + Math.cos(t) * r, y + Math.sin(t) * h]); } for (let i = 1; i < 8; i++) { const t = Math.PI * i / 8; p.push([x + Math.cos(t) * r, y + Math.sin(t) * r * 0.5]); } forma(p, col, { luz: 1.3, paso: 4 }); if (!caja_) { c.globalAlpha = 0.55; ovalo(x - r * 0.4, y - h * 0.55, r * 0.16, h * 0.17, "#ffffff", { w: 0, luz: 0 }); c.globalAlpha = 1; } if (o.lin) for (const k of [-0.5, 0, 0.5]) arco(x, y, Math.abs(r * k) || 0.5, h, k < 0 ? Math.PI : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : 0, { w: 1.1 }); }
function cono(x, y, r, h, col) { const p = [[x, y - h]]; for (let i = 0; i <= 10; i++) { const t = Math.PI * i / 10; p.push([x + Math.cos(t) * r, y + Math.sin(t) * r * 0.5]); } forma(p, col, { luz: 1.3 }); }

// ── Plantas ──
const VERDE = ["#6aa544", "#5c9540", "#7cb350", "#86a84a", "#4f8a45"];
function mota_(x, y, r, n, k) { const p = [], f = R() * 6.28; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, m = r * (1 + (i % 2 ? -0.07 : 0.06) + (R() - 0.5) * 0.12); p.push([x + Math.cos(t + f) * m, y + Math.sin(t + f) * m * (k || 0.86)]); } return p; }
function copa(x, y, r, col, o = {}) {
  col = col || uno(VERDE); const n = o.n || 7, l = [];
  for (let i = 0; i < n; i++) { const t = i / n * 6.2832 + R() * 0.5, d = r * entre(0.5, 0.68); l.push(mota_(x + Math.cos(t) * d, y + Math.sin(t) * d * (o.k || 0.82), r * entre(0.42, 0.56), 16)); }
  l.push(mota_(x, y, r * 0.75, 20));
  const q = l.map((p) => muestrea(p, true, true, 4)); if (caja_) return;
  q.forEach((p) => tinta(p, true, 4.6)); q.forEach((p) => { camino(p); c.fillStyle = col; c.fill(); });
  c.save(); c.beginPath(); q.forEach((p) => { p.forEach((v, i) => i ? c.lineTo(...v) : c.moveTo(...v)); c.closePath(); }); c.clip("nonzero");
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.15, x, y, r * 1.25); g.addColorStop(0, "rgba(245,250,170,.34)"); g.addColorStop(0.45, "rgba(245,250,170,0)"); g.addColorStop(1, "rgba(25,45,50,.42)"); c.fillStyle = g; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); c.restore();
  // Hojitas
  for (let i = 0; i < r * 0.75; i++) { const t = R() * 6.28, d = Math.sqrt(R()) * r * 0.88, a = x + Math.cos(t) * d, b = y + Math.sin(t) * d * 0.85, s = entre(2.5, 4.5); arco(a, b, s, s * 0.8, 0.2, 2.7, { w: 1, col: R() < 0.7 ? "rgba(28,48,28,.6)" : "rgba(240,250,190,.55)" }); }
  if (o.fruta) for (let i = 0; i < 9; i++) { const t = R() * 6.28, d = Math.sqrt(R()) * r * 0.8; ovalo(x + Math.cos(t) * d, y + Math.sin(t) * d * 0.8, 3.6, 3.6, o.fruta, { w: 1.1 }); }
}
function arbol(x, y, e = 1, o = {}) {
  sombra(x + 8 * e, y, 40 * e, 13 * e);
  const h = entre(34, 46) * e, w = 6.5 * e;
  forma([[x - w * 1.5, y + 2], [x - w * 0.7, y - h * 0.4], [x - w * 1.6, y - h], [x + w * 1.6, y - h], [x + w * 0.8, y - h * 0.4], [x + w * 1.7, y + 2], [x, y + 4]], "#8a6040", { curva: true });
  linea([[x - 1, y - 4], [x + 1, y - h * 0.6]], { w: 1, col: "rgba(43,25,20,.7)" });
  copa(x, y - h - 18 * e, 36 * e, o.col, o);
}
function pino(x, y, e = 1, col) { sombra(x + 6 * e, y, 28 * e, 9 * e); forma([[x - 4 * e, y + 1], [x - 4 * e, y - 16 * e], [x + 4 * e, y - 16 * e], [x + 4 * e, y + 1]], "#7a5236"); col = col || uno(["#3f7a52", "#4a8758", "#35694a"]); for (let k = 0; k < 4; k++) { const w = (29 - k * 6) * e, b = y - (10 + k * 19) * e, p = [[x, b - 36 * e]]; for (let i = 0; i <= 6; i++) p.push([x + w - 2 * w * i / 6, b + (i % 2 ? -5 : 2) * e]); forma(p, mez(col, "#fff8e0", k * 0.05), { luz: 1.2 }); } }
function cipres(x, y, e = 1) { sombra(x + 5, y, 20 * e, 7 * e); forma([[x - 3, y + 1], [x - 3, y - 10], [x + 3, y - 10], [x + 3, y + 1]], "#7a5236"); const p = [[x, y - 104 * e], [x + 12 * e, y - 70 * e], [x + 17 * e, y - 36 * e], [x + 12 * e, y - 8 * e], [x, y - 5 * e], [x - 12 * e, y - 8 * e], [x - 17 * e, y - 36 * e], [x - 12 * e, y - 70 * e]]; forma(p, "#4d7d48", { curva: true, luz: 1.5 }); for (let i = 0; i < 14; i++) arco(x + entre(-10, 10) * e, y - entre(14, 85) * e, 3, 4, 0.3, 2.6, { w: 1, col: "rgba(20,40,25,.6)" }); }
function palmera(x, y, e = 1) { sombra(x + 6, y, 24 * e, 8 * e); const tx = x + 10 * e, ty = y - 62 * e; forma([[x - 5 * e, y], [x - 1 * e, y - 32 * e], [tx - 3 * e, ty], [tx + 4 * e, ty], [x + 7 * e, y - 30 * e], [x + 5 * e, y + 2]], "#a9803f", { curva: true }); for (let i = 1; i < 6; i++) linea([[x - 3 + i * 1.4, y - i * 10 * e], [x + 5 + i * 1.2, y - i * 10 * e - 2]], { w: 1.2 }); for (const a of [-2.9, -2.3, -0.2, -0.8, -1.5, 0.35, 2.8]) { const l = 36 * e, ax = tx + Math.cos(a) * l, ay = ty + Math.sin(a) * l * 0.55 + 14 * e; forma([[tx, ty], [tx + Math.cos(a) * l * 0.5, ty + Math.sin(a) * l * 0.6 - 9 * e], [ax, ay], [tx + Math.cos(a) * l * 0.5, ty + Math.sin(a) * l * 0.4 + 3 * e]], uno(["#5f9a3e", "#78ad4c", "#4b8236"]), { curva: true, w: 1.8 }); } }
function mata(x, y, e = 1, o = {}) { sombra(x + 3, y, 26 * e, 8 * e, 0.2); copa(x, y - 13 * e, 20 * e, o.col, { n: 6, k: 0.6 }); if (o.flor) for (let i = 0; i < 8; i++) ovalo(x + entre(-18, 18) * e, y - entre(4, 26) * e, 3.4, 3.2, o.flor, { w: 0.9, luz: 0 }); }
function hierbas(x, y, n = 3, col = "#5c9540") { for (let i = 0; i < n; i++) { const a = x + i * 5; linea([[a, y], [a + entre(-3, 3), y - entre(6, 12)]], { w: 1.5, col }); } }
function flor(x, y, col, e = 1) { linea([[x, y], [x + 1, y - 12 * e]], { w: 1.6, col: "#4b8236" }); for (let i = 0; i < 5; i++) ovalo(x + 1 + Math.cos(i * 1.257) * 3.4 * e, y - 14 * e + Math.sin(i * 1.257) * 3.2 * e, 2.5 * e, 2.4 * e, col, { w: 0.9, luz: 0 }); ovalo(x + 1, y - 14 * e, 1.8 * e, 1.8 * e, "#f0c53a", { w: 0, luz: 0 }); }
function parterre(x, y, A, B, cols) { const m = caja(x, y, A, B, 9, "#a0703f", { techo: "#7b5a3e", piedra: 0 }); for (let a = 10; a < A - 4; a += 13) for (let b = 9; b < B - 4; b += 13) { const q = m.p(a + entre(-3, 3), b + entre(-3, 3), 9); cols ? flor(q[0], q[1], uno(cols)) : mata(q[0], q[1] + 4, 0.36); } return m; }

// ── Piedras y muebles ──
function roca(x, y, e = 1, col = "#b5aca0") { sombra(x + 4 * e, y, 24 * e, 8 * e); const p = []; for (let i = 0; i < 8; i++) { const t = Math.PI + Math.PI * i / 7; p.push([x + Math.cos(t) * 20 * e * entre(0.85, 1.1), y + Math.sin(t) * 22 * e * entre(0.75, 1.1)]); } p.push([x + 8 * e, y + 5 * e], [x - 10 * e, y + 5 * e]); forma(p, col, { luz: 1.5 }); linea([[x - 4 * e, y - 15 * e], [x + 2 * e, y - 7 * e], [x - 1 * e, y]], { w: 1.2 }); linea([[x + 2 * e, y - 7 * e], [x + 11 * e, y - 9 * e]], { w: 1.2 }); }
function valla(pts, col = "#b08450") { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26)); for (const h of [8, 16]) forma([[a[0], a[1] - h], [b[0], b[1] - h], [b[0], b[1] - h - 4], [a[0], a[1] - h - 4]], col, { w: 1.4 }); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; forma([[x - 2.5, y + 1], [x - 2.5, y - 24], [x + 2.5, y - 24], [x + 2.5, y + 1]], osc(col, 0.12), { w: 1.4 }); } } }
function banco(x, y, o = {}) { const s = o.s || 1; sombra(x + 4, y, 34, 10, 0.2); const m = marco(x, y, s > 0 ? 50 : 16, s > 0 ? 16 : 50); for (const [a, b] of s > 0 ? [[4, 14], [46, 14]] : [[14, 4], [14, 46]]) { const q = m.p(a, b); linea([q, [q[0], q[1] - 14]], { w: 3.4 }); } const Q = (z, k) => [m.p(0, 0, z), m.p(m.A, 0, z), m.p(m.A, m.B, z), m.p(0, m.B, z)]; forma(Q(14), "#a9773f", { w: 1.8 }); if (s > 0) tablas(m.p(0, 0, 18), m.p(50, 0, 18), m.p(50, 0, 34), m.p(0, 0, 34), 3, "#b5834a"); else tablas(m.p(0, 0, 18), m.p(0, 50, 18), m.p(0, 50, 34), m.p(0, 0, 34), 3, "#b5834a"); }
function mesa(x, y, f) { sombra(x, y, 38, 13, 0.22); cilindro(x, y - 1, 4, 22, "#8a6040", { techo: 0 }); cilindro(x, y - 22, 30, 4, "#b5834a", { techo: "#c99a5c" }); if (f) f(x, y - 27); }
function farola(x, y) { sombra(x + 4, y, 13, 5); linea([[x, y], [x, y - 74]], { w: 4, col: "#3c3f45" }); linea([[x - 6, y], [x + 6, y]], { w: 5, col: "#3c3f45" }); forma([[x - 6, y - 76], [x + 6, y - 76], [x + 8, y - 90], [x - 8, y - 90]], "#ffe9a3", { w: 1.8 }); forma([[x - 9, y - 90], [x + 9, y - 90], [x, y - 99]], "#3c3f45", { w: 1.6 }); }
function barril(x, y, col = MADERA) { sombra(x + 3, y, 18, 6, 0.2); cilindro(x, y - 5, 13, 26, col); arco(x, y - 13, 13, 7, 0, 3.14, { w: 1.8 }); arco(x, y - 23, 13, 7, 0, 3.14, { w: 1.8 }); }
function cajon(x, y, cols) { const m = caja(x, y, 26, 20, 14, "#b5834a", { techo: "#7b5a3e", piedra: 0 }); for (let i = 0; i < 9; i++) { const q = m.p(entre(4, 22), entre(4, 16), 16); ovalo(q[0], q[1], 4, 3.8, uno(cols || CALIENTES), { w: 1.1 }); } }
function poste(x, y, t, o = {}) { // flecha de madera
  linea([[x, y], [x, y - 44]], { w: 4.4, col: MADERA2 }); const w = t.length * 7 + 18, s = o.s || 1; forma([[x - w / 2 * s, y - 36], [x + w / 2 * s, y - 38], [x + (w / 2 + 12) * s, y - 48], [x + w / 2 * s, y - 59], [x - w / 2 * s, y - 56]], "#c08a4c", { w: 2 }); texto(t, x + 2, y - 47, 12.5, TINTA, { giro: -0.03 });
}
// El cartel de un barrio
function cartel(x, y, t, sub) {
  const w = Math.max(t.length * 11.2, (sub || "").length * 6.6) + 34, h = sub ? 50 : 36, a = entre(-0.018, 0.018);
  sombra(x, y, w * 0.4, 8, 0.16); for (const k of [-0.36, 0.36]) forma([[x + w * k - 3.5, y], [x + w * k - 3.5, y - 34], [x + w * k + 3.5, y - 34], [x + w * k + 3.5, y]], "#c9c3ba", { w: 1.8 });
  const g = (px, py) => [x + px - py * a, y - 30 + py + px * a], T = (m) => [[-w / 2 + m, 0 - m], [w / 2 - m, 0 - m], [w / 2 - m, -h + m], [-w / 2 + m, -h + m]].map((q) => g(...q));
  forma(T(0), "#cf4a2f", { w: 2.6 }); forma(T(5), "#fdf6e3", { w: 1.4, luz: 0.4 });
  const [tx, ty] = g(0, sub ? -h + 20 : -h / 2); texto(t, tx, ty, 17, TINTA, { giro: a }); if (sub) { const [sx, sy] = g(0, -13.5); texto(sub, sx, sy, 10.5, "#a8371f", { giro: a }); }
}
// Un puente arqueado, de a a b (sobre el agua)
function puente(a, b, o = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), s = Math.abs(dy) < Math.abs(dx) ? 1 : 1, alto = o.alto || 30, an = o.an || 50, col = o.col || "#a9773f";
  // ancho: en la otra dirección del suelo
  const va = Math.sign(dy / dx) > 0 ? [-CX * an, CY * an] : [CX * an, CY * an], n = 12, P = (t, l, z) => [a[0] + dx * t + va[0] * l, a[1] + dy * t + va[1] * l - Math.sin(Math.PI * t) * alto - z];
  mide(...a, 60); mide(...b, 60);
  if (!caja_) { c.fillStyle = "rgba(30,40,70,.22)"; camino([0, 0.25, 0.5, 0.75, 1].map((t) => [a[0] + dx * t, a[1] + dy * t + 14]).concat([1, 0].map((t) => [a[0] + dx * t + va[0], a[1] + dy * t + va[1] + 14]))); c.fill(); }
  const bar = (l) => { const t = Array.from({ length: n + 1 }, (_, i) => i / n); if (o.piedra) { forma(t.map((k) => P(k, l, -2)).concat(t.slice().reverse().map((k) => P(k, l, 16))), col, { luz: 0.6 }); for (let i = 0; i < 9; i++) { const k = R(), q = P(k, l, entre(1, 11)); linea([q, [q[0] + dx / L * 9, q[1] + dy / L * 9]], { w: 1.1 }); } } else { for (let i = 0; i <= 6; i++) { const q = P(i / 6, l, 0), r = P(i / 6, l, 22); linea([q, r], { w: 3.6, col: osc(col, 0.3) }); } const q = t.map((k) => P(k, l, 23)), r = t.map((k) => P(k, l, 28)); forma(q.concat(r.reverse()), cla(col, 0.1), { w: 1.6 }); } };
  bar(0);
  const t = Array.from({ length: n + 1 }, (_, i) => i / n); forma(t.map((k) => P(k, 0, 0)).concat(t.slice().reverse().map((k) => P(k, 1, 0))), o.piedra ? cla(col, 0.25) : col, { luz: 0.5 });
  const nt = Math.round(L / 11); for (let i = 1; i < nt; i++) linea([P(i / nt, 0.02, 0), P(i / nt, 0.98, 0)], { w: 1.1, col: "rgba(43,25,22,.75)" });
  // el canto
  forma(t.map((k) => P(k, 1, 0)).concat(t.slice().reverse().map((k) => P(k, 1, -9 - (o.piedra ? 8 : 0)))), osc(col, 0.22), { luz: 0.5 });
  if (o.gente) o.gente((k, l) => P(k, l, 0));
  bar(1);
}
// Un barco de vela y una barca
function velero(x, y, e = 1, col = "#c8402f") { estela(x, y, 44 * e); forma([[x - 34 * e, y - 12 * e], [x + 36 * e, y - 14 * e], [x + 24 * e, y + 5 * e], [x - 24 * e, y + 5 * e]], "#a9773f"); linea([[x, y - 12 * e], [x + 2, y - 92 * e]], { w: 3.4, col: MADERA2 }); forma([[x + 4 * e, y - 88 * e], [x + 38 * e, y - 28 * e], [x + 4 * e, y - 22 * e]], "#fbf4e4", { luz: 1.2 }); forma([[x - 3 * e, y - 80 * e], [x - 28 * e, y - 26 * e], [x - 3 * e, y - 22 * e]], col); }
function estela(x, y, w) { if (!caja_) { c.globalAlpha = 0.35; ovalo(x, y + 5, w, w * 0.16, "#2f7fb8", { w: 0, luz: 0 }); c.globalAlpha = 1; } for (const k of [-1, 1]) linea([[x + k * w * 0.4, y + 7], [x + k * w * 0.95, y + 5]], { w: 1.8, col: "#eaf7fd" }); }
function olas(x, y, w, h, n) { for (let i = 0; i < n; i++) { const a = x + R() * w, b = y + R() * h, s = entre(7, 16); linea([[a, b], [a + s * 0.5, b - 4], [a + s, b], [a + s * 1.5, b - 3], [a + s * 2, b]], { w: 1.6, curva: true, col: R() < 0.6 ? "rgba(240,250,255,.8)" : "rgba(30,90,150,.5)" }); } }

// ── Gente quieta ──
function quien(x, y, L, o = {}) {
  mide(x, y, 78 * (o.e || 1)); if (caja_) return;
  const l = Object.assign(Gente.alguien(R), L || {}); if (!L || L.prop === undefined) { if (o.pose === "pesca") l.prop = "cana"; else if (o.pose === "trabaja") l.prop = l.ropa === "bata" ? "matraz" : l.gorro === "casco" ? "martillo" : l.gorro === "paja" ? uno(["pala", "regadera"]) : l.prop; } c.save(); c.translate(x, y); const e = o.e || 1; c.scale(o.izq ? -e : e, e); if (o.giro) c.rotate(o.giro); Gente.persona(c, l, { pose: o.pose || "pie", f: o.f === undefined ? R() * 6 : o.f }); c.restore();
}
const persona = (x, y, L, o) => pon(y, () => quien(x, y, L, o));

// ── Bichos ──
const ojo = (x, y, r = 1.5) => ovalo(x, y, r, r, TINTA, { w: 0, luz: 0 });
function pata(x, y, h, col, w = 4) { linea([[x, y - h], [x, y]], { w: w + 2.2 }); linea([[x, y - h], [x, y - 1]], { w, col }); }
const BICHO = {
  pato(x, y, k = 1, col = "#f0c53a") { forma([[x - 12 * k, y - 8], [x - 4 * k, y - 3], [x + 8 * k, y - 3], [x + 12 * k, y - 9], [x, y - 11]], col, { curva: true, w: 1.6 }); ovalo(x + 9 * k, y - 15, 5.5, 5.5, col, { w: 1.6 }); forma([[x + 13 * k, y - 16], [x + 20 * k, y - 14], [x + 13 * k, y - 12]], "#e0863a", { w: 1.3 }); ojo(x + 10 * k, y - 16, 1.2); },
  perro(x, y, k = 1, col = "#c98a4e") { sombra(x, y, 22, 6, 0.2); for (const a of [-12, -7, 8, 12]) pata(x + a * k, y, 12, osc(col), 4); forma([[x - 15 * k, y - 18], [x, y - 21], [x + 14 * k, y - 19], [x + 14 * k, y - 8], [x - 14 * k, y - 8]], col, { curva: true, w: 1.8 }); linea([[x - 15 * k, y - 16], [x - 23 * k, y - 27]], { w: 4.6, col: TINTA }); linea([[x - 15 * k, y - 16], [x - 22 * k, y - 26]], { w: 2.6, col }); forma([[x + 9 * k, y - 29], [x + 20 * k, y - 31], [x + 28 * k, y - 22], [x + 20 * k, y - 17], [x + 10 * k, y - 19]], col, { curva: true, w: 1.8 }); forma([[x + 10 * k, y - 30], [x + 6 * k, y - 19], [x + 13 * k, y - 21]], osc(col, 0.3), { curva: true, w: 1.5 }); ojo(x + 19 * k, y - 25); ojo(x + 27 * k, y - 23, 2); },
  gato(x, y, k = 1, col = "#8fa6b8") { sombra(x, y, 14, 5, 0.2); forma([[x - 8 * k, y], [x - 9 * k, y - 14], [x, y - 20], [x + 8 * k, y - 14], [x + 9 * k, y]], col, { curva: true, w: 1.8 }); linea([[x - 8 * k, y - 2], [x - 18 * k, y - 6], [x - 16 * k, y - 18]], { w: 3.4, curva: true }); forma([[x - 8, y - 22], [x - 9, y - 35], [x - 3, y - 30], [x + 3, y - 30], [x + 9, y - 35], [x + 8, y - 22], [x, y - 18]], col, { w: 1.8 }); ojo(x - 3, y - 25); ojo(x + 4, y - 25); },
  vaca(x, y, k = 1) { sombra(x, y, 36, 10, 0.22); for (const a of [-20, -12, 12, 20]) pata(x + a * k, y, 16, "#f3ede2", 6); forma([[x - 27 * k, y - 36], [x, y - 40], [x + 25 * k, y - 36], [x + 26 * k, y - 16], [x, y - 11], [x - 26 * k, y - 15]], "#f7f2e8", { curva: true }); for (const [a, b, r] of [[-12, -30, 8], [8, -24, 9], [-18, -20, 5]]) ovalo(x + a * k, y + b, r, r * 0.75, "#3a3030", { w: 0, luz: 0 }); forma([[x + 20 * k, y - 46], [x + 34 * k, y - 47], [x + 41 * k, y - 34], [x + 33 * k, y - 28], [x + 22 * k, y - 33]], "#f7f2e8", { curva: true, w: 1.9 }); ovalo(x + 37 * k, y - 34, 6, 4.5, "#eeb9ae", { w: 1.4 }); ojo(x + 29 * k, y - 41, 1.8); linea([[x + 22 * k, y - 47], [x + 18 * k, y - 54]], { w: 3 }); ovalo(x - 2 * k, y - 11, 6, 4, "#eeb9ae", { w: 1.4 }); },
  oveja(x, y, k = 1) { sombra(x, y, 24, 7, 0.2); for (const a of [-9, 9]) pata(x + a, y, 10, "#4a3d3a", 4); copa(x, y - 19, 17, "#f4efe4", { n: 7, k: 0.7 }); ovalo(x + 16 * k, y - 22, 6.5, 8, "#4a3d3a", { w: 1.6 }); ovalo(x + 18 * k, y - 24, 1.4, 1.4, "#fff", { w: 0, luz: 0 }); },
  cerdo(x, y, k = 1) { sombra(x, y, 24, 7, 0.2); for (const a of [-12, -4, 6, 13]) pata(x + a * k, y, 9, "#eeb0a4", 5); ovalo(x, y - 17, 21, 13, "#f2b9ae"); ovalo(x + 18 * k, y - 20, 10, 10, "#f2b9ae", { w: 1.8 }); ovalo(x + 26 * k, y - 19, 4.5, 5.5, "#e79a8f", { w: 1.5 }); ojo(x + 20 * k, y - 24); arco(x - 22 * k, y - 22, 4, 4, 0, 5, { w: 1.6 }); },
  gallina(x, y, k = 1, col = "#fbf3e2") { sombra(x, y, 11, 4, 0.18); linea([[x - 2, y], [x - 2, y - 7]], { w: 1.6, col: "#d98a2e" }); linea([[x + 3, y], [x + 3, y - 7]], { w: 1.6, col: "#d98a2e" }); forma([[x - 13 * k, y - 20], [x - 5 * k, y - 14], [x + 4 * k, y - 16], [x + 6 * k, y - 25], [x + 11 * k, y - 24], [x + 10 * k, y - 10], [x, y - 5], [x - 10 * k, y - 8]], col, { curva: true, w: 1.6 }); ovalo(x + 8 * k, y - 28, 2.6, 2.4, "#d8432f", { w: 1, luz: 0 }); forma([[x + 11 * k, y - 23], [x + 16 * k, y - 21], [x + 11 * k, y - 19]], "#e0863a", { w: 1 }); ojo(x + 8 * k, y - 22, 1.1); },
  conejo(x, y, k = 1, col = "#f0ebe2") { sombra(x, y, 13, 4, 0.18); ovalo(x, y - 9, 11, 9, col, { w: 1.7 }); ovalo(x + 9 * k, y - 19, 7, 6.5, col, { w: 1.7 }); for (const d of [4, 9]) forma([[x + d * k, y - 23], [x + (d - 3) * k, y - 39], [x + (d + 3) * k, y - 38], [x + (d + 4) * k, y - 23]], col, { curva: true, w: 1.6 }); ojo(x + 11 * k, y - 20, 1.3); ovalo(x - 11 * k, y - 8, 4, 4, "#fff", { w: 1.3 }); },
  rana(x, y, k = 1) { ovalo(x, y - 6, 11, 7, "#6fae45", { w: 1.7 }); for (const d of [-5, 5]) { ovalo(x + d, y - 13, 4, 4, "#86c25a", { w: 1.4 }); ojo(x + d, y - 13.5, 1.5); } arco(x, y - 6, 6, 3, 0.2, 2.9, { w: 1.3 }); },
  tortuga(x, y, k = 1) { sombra(x, y, 20, 6, 0.2); for (const a of [-10, 9]) ovalo(x + a, y - 2, 5, 3.5, "#8fae5a", { w: 1.4 }); ovalo(x + 19 * k, y - 9, 6, 5, "#8fae5a", { w: 1.6 }); ojo(x + 21 * k, y - 10, 1.2); cupula(x, y - 3, 16, 17, "#8a7a44"); for (const a of [-6, 5]) ovalo(x + a, y - 11, 4, 3, "#a89553", { w: 1.1, luz: 0 }); },
  flamenco(x, y, k = 1) { linea([[x, y], [x, y - 26]], { w: 2, col: "#c25a6a" }); linea([[x + 4, y - 26], [x + 8, y - 14], [x + 1, y - 12]], { w: 2, col: "#c25a6a" }); forma([[x - 14 * k, y - 34], [x, y - 40], [x + 11 * k, y - 34], [x + 4 * k, y - 25], [x - 8 * k, y - 25]], "#f29aa8", { curva: true, w: 1.8 }); linea([[x + 9 * k, y - 33], [x + 17 * k, y - 42], [x + 8 * k, y - 54], [x + 14 * k, y - 62]], { w: 6, curva: true }); linea([[x + 9 * k, y - 33], [x + 17 * k, y - 42], [x + 8 * k, y - 54], [x + 14 * k, y - 62]], { w: 3.4, curva: true, col: "#f29aa8" }); ovalo(x + 15 * k, y - 63, 5, 4, "#f29aa8", { w: 1.5 }); forma([[x + 18 * k, y - 65], [x + 25 * k, y - 59], [x + 18 * k, y - 60]], "#3a3030", { w: 1 }); },
  ciervo(x, y, k = 1, col = "#b07a48") { sombra(x, y, 26, 7, 0.2); for (const a of [-13, -8, 9, 14]) pata(x + a * k, y, 22, osc(col), 3.6); forma([[x - 18 * k, y - 33], [x, y - 36], [x + 15 * k, y - 34], [x + 16 * k, y - 20], [x - 16 * k, y - 19]], col, { curva: true, w: 1.8 }); forma([[x + 9 * k, y - 32], [x + 15 * k, y - 52], [x + 24 * k, y - 52], [x + 32 * k, y - 46], [x + 24 * k, y - 43], [x + 18 * k, y - 25]], col, { w: 1.8 }); ojo(x + 23 * k, y - 48); for (const d of [0, 6]) linea([[x + (17 + d) * k, y - 52], [x + (13 + d * 2) * k, y - 66], [x + (8 + d * 3) * k, y - 73]], { w: 2.2, col: "#7a5236" }); },
  lince(x, y, k = 1) { const col = "#d2a060"; sombra(x, y, 24, 7, 0.2); for (const a of [-13, -7, 8, 13]) pata(x + a * k, y, 14, col, 4.6); forma([[x - 18 * k, y - 25], [x, y - 28], [x + 15 * k, y - 26], [x + 15 * k, y - 12], [x - 16 * k, y - 11]], col, { curva: true, w: 1.8 }); for (let i = 0; i < 9; i++) ojo(x + entre(-14, 10), y - entre(14, 25), 1.4); linea([[x - 17 * k, y - 23], [x - 23 * k, y - 27]], { w: 4.5, col: "#3a2a22" }); forma([[x + 9 * k, y - 25], [x + 9 * k, y - 43], [x + 14 * k, y - 37], [x + 20 * k, y - 37], [x + 25 * k, y - 43], [x + 25 * k, y - 25], [x + 17 * k, y - 20]], col, { w: 1.8 }); for (const d of [9, 25]) linea([[x + d * k, y - 43], [x + d * k, y - 49]], { w: 1.8 }); ojo(x + 14 * k, y - 30); ojo(x + 21 * k, y - 30); },
  elefante(x, y, k = 1) { const col = "#a7a5ad"; sombra(x, y, 50, 13, 0.22); for (const a of [-26, -12, 14, 28]) { forma([[x + a - 7, y], [x + a - 8, y - 30], [x + a + 8, y - 30], [x + a + 7, y]], osc(col, 0.08)); } forma([[x - 36 * k, y - 60], [x, y - 74], [x + 32 * k, y - 64], [x + 36 * k, y - 28], [x, y - 22], [x - 36 * k, y - 26]], col, { curva: true }); forma([[x + 24 * k, y - 78], [x + 46 * k, y - 80], [x + 60 * k, y - 62], [x + 62 * k, y - 34], [x + 68 * k, y - 20], [x + 58 * k, y - 18], [x + 51 * k, y - 36], [x + 44 * k, y - 44], [x + 28 * k, y - 46]], col, { curva: true }); ovalo(x + 24 * k, y - 60, 14, 19, cla(col, 0.12)); ojo(x + 47 * k, y - 64, 2); forma([[x + 50 * k, y - 46], [x + 64 * k, y - 38], [x + 52 * k, y - 41]], "#fff8ec", { w: 1.5 }); },
  jirafa(x, y, k = 1) { const col = "#ecc267"; sombra(x, y, 34, 9, 0.2); for (const a of [-14, -8, 12, 18]) pata(x + a * k, y, 42, col, 5); forma([[x - 20 * k, y - 60], [x + 18 * k, y - 68], [x + 24 * k, y - 42], [x - 18 * k, y - 40]], col, { curva: true }); forma([[x + 8 * k, y - 60], [x + 30 * k, y - 132], [x + 40 * k, y - 130], [x + 24 * k, y - 54]], col); forma([[x + 28 * k, y - 142], [x + 42 * k, y - 144], [x + 58 * k, y - 130], [x + 52 * k, y - 124], [x + 32 * k, y - 126]], col, { curva: true }); for (let i = 0; i < 9; i++) { const t = R(); ovalo(x + (14 + 18 * t) * k + entre(-3, 3), y - 58 - 66 * t, 3.4, 4, "#a5662e", { w: 0, luz: 0 }); } for (let i = 0; i < 7; i++) ovalo(x + entre(-14, 14) * k, y - entre(46, 60), 4, 4, "#a5662e", { w: 0, luz: 0 }); for (const d of [32, 38]) linea([[x + d * k, y - 142], [x + (d - 1) * k, y - 153]], { w: 2.6 }); ojo(x + 43 * k, y - 137, 1.8); },
  pinguino(x, y, k = 1) { sombra(x, y, 10, 4, 0.18); ovalo(x, y - 15, 9, 15, "#38404e", { w: 1.7 }); ovalo(x + 3 * k, y - 13, 5.5, 11, "#fbf6ea", { w: 1, luz: 0 }); forma([[x + 7 * k, y - 25], [x + 14 * k, y - 23], [x + 7 * k, y - 21]], "#e0863a", { w: 1.1 }); ovalo(x + 4 * k, y - 25, 1.5, 1.5, "#fff", { w: 0, luz: 0 }); },
  ballena(x, y, k = 1, e = 1) { estela(x, y, 62 * e); forma([[x - 56 * k * e, y], [x - 40 * k * e, y - 30 * e], [x, y - 40 * e], [x + 34 * k * e, y - 24 * e], [x + 56 * k * e, y - 18 * e], [x + 64 * k * e, y - 40 * e], [x + 76 * k * e, y - 36 * e], [x + 70 * k * e, y - 10 * e], [x + 50 * k * e, y]], "#5f7f97", { curva: true }); forma([[x - 54 * k * e, y - 4], [x - 30 * k * e, y - 13 * e], [x - 6 * k * e, y - 2], [x - 30 * k * e, y + 1]], "#dfe7ea", { curva: true, w: 1.4 }); ojo(x - 34 * k * e, y - 19 * e, 2.4 * e); },
  delfin(x, y, k = 1) { estela(x, y, 26); forma([[x - 24 * k, y], [x - 14 * k, y - 20], [x + 6 * k, y - 24], [x + 22 * k, y - 12], [x + 32 * k, y - 10], [x + 22 * k, y - 4], [x + 4 * k, y - 12], [x - 12 * k, y]], "#7f9fb5", { curva: true, w: 1.8 }); forma([[x - 4 * k, y - 23], [x - 12 * k, y - 34], [x + 5 * k, y - 24]], "#7f9fb5", { w: 1.6 }); ojo(x + 18 * k, y - 13, 1.4); },
  pez(x, y, k = 1, col = "#e0863a") { forma([[x + 11 * k, y], [x, y - 6], [x - 9 * k, y - 1], [x - 16 * k, y - 6], [x - 16 * k, y + 5], [x - 9 * k, y + 1], [x, y + 6]], col, { w: 1.5 }); ojo(x + 6 * k, y - 1, 1.2); },
  caracol(x, y, k = 1) { forma([[x - 12 * k, y], [x + 14 * k, y], [x + 16 * k, y - 10], [x + 10 * k, y - 5], [x - 10 * k, y - 4]], "#e3c295", { curva: true, w: 1.6 }); ovalo(x - 1 * k, y - 9, 9, 8.5, "#b5713f", { w: 1.8 }); arco(x - 1 * k, y - 9, 4.5, 4.5, 0, 5, { w: 1.4 }); linea([[x + 15 * k, y - 9], [x + 18 * k, y - 16]], { w: 1.4 }); },
  mariposa(x, y, k = 1, col = "#e0863a") { for (const [a, b, r] of [[-6, -4, 6], [6, -4, 6], [-4, 4, 4], [4, 4, 4]]) ovalo(x + a, y + b, r, r * 0.85, col, { w: 1.4 }); linea([[x, y - 7], [x, y + 6]], { w: 2.6 }); },
  abeja(x, y, k = 1) { ovalo(x - 2, y - 6, 5, 4, "#e6f3f8", { w: 1.1, luz: 0 }); ovalo(x, y, 7, 5, "#f0c53a", { w: 1.5 }); linea([[x - 2, y - 4], [x - 2, y + 4]], { w: 2 }); linea([[x + 2, y - 4], [x + 2, y + 4]], { w: 2 }); },
  buho(x, y, k = 1) { ovalo(x, y - 14, 10, 14, "#a5713f", { w: 1.8 }); for (const d of [-4, 4]) { ovalo(x + d, y - 19, 4.2, 4.2, "#fff3c9", { w: 1.4 }); ojo(x + d, y - 19, 1.6); } forma([[x - 2, y - 15], [x + 2, y - 15], [x, y - 11]], "#e0863a", { w: 1.1 }); },
  pajaro(x, y, k = 1, col = "#4f93b8") { forma([[x - 11 * k, y - 7], [x, y - 13], [x + 8 * k, y - 14], [x + 11 * k, y - 8], [x + 4 * k, y - 2], [x - 5 * k, y - 3]], col, { curva: true, w: 1.6 }); forma([[x + 11 * k, y - 11], [x + 16 * k, y - 9], [x + 11 * k, y - 7]], "#f0c53a", { w: 1.1 }); ojo(x + 7 * k, y - 10, 1.2); },
  cabra(x, y, k = 1) { const col = "#b39a80"; sombra(x, y, 22, 6, 0.2); for (const a of [-11, -6, 8, 12]) pata(x + a * k, y, 15, osc(col), 3.8); forma([[x - 15 * k, y - 26], [x, y - 29], [x + 13 * k, y - 27], [x + 13 * k, y - 14], [x - 14 * k, y - 13]], col, { curva: true, w: 1.8 }); forma([[x + 9 * k, y - 37], [x + 18 * k, y - 38], [x + 26 * k, y - 30], [x + 19 * k, y - 25], [x + 10 * k, y - 25]], col, { curva: true, w: 1.8 }); linea([[x + 12 * k, y - 37], [x + 4 * k, y - 50], [x - 4 * k, y - 48]], { w: 4, curva: true, col: "#5f4a3c" }); ojo(x + 18 * k, y - 32); },
};
const bicho = (n, x, y, ...r) => pon(y, () => BICHO[n](x, y, ...r));
const planta = (f, x, y, ...r) => pon(y, () => f(x, y, ...r));
