/*
 * Biogeópolis — Los barrios del norte: el mar, las montañas, los volcanes y
 * el desierto. Cada barrio se dibuja alrededor de su centro, con `g`.
 */
"use strict";
const BARRIOS = [], SABIOS = [];
function barrio(id, X, Y, titulo, sub, f) {
  const B = { id, x: X, y: Y, titulo, sub }; BARRIOS.push(B);
  const g = { X, Y };
  // Algo suelto: su base está en (dx,dy)
  g.cosa = (dx, dy, fn) => pon(Y + dy, () => fn(X + dx, Y + dy));
  g.casa = (dx, dy, o) => g.cosa(dx, dy, (x, y) => casa(x, y, o));
  g.pl = (fn, ...l) => l.forEach(([dx, dy, ...r]) => g.cosa(dx, dy, (x, y) => fn(x, y, ...r)));
  g.quien = (dx, dy, pose, L, o = {}) => g.cosa(dx, dy, (x, y) => quien(x, y, L, Object.assign({ pose }, o)));
  g.bicho = (n, ...l) => l.forEach(([dx, dy, ...r]) => g.cosa(dx, dy, (x, y) => BICHO[n](x, y, ...r)));
  g.cartel = (dx, dy) => (B.cx = X + dx, B.cy = Y + dy + 52, g.cosa(dx, dy + 52, (x, y) => cartel(x, y, titulo.toUpperCase(), sub)));
  g.dice = (dx, dy, r, t, txt) => dice(X + dx, Y + dy, r, t, txt);
  g.sabio = (dx, dy, nombre, frase, L, pose) => SABIOS.push({ x: X + dx, y: Y + dy, nombre, frase, b: id, L, pose: pose || "pie" });
  f(g);
}
// ── Piezas grandes ──
function tubo(pts, w, col, o = {}) { linea(pts, { w: w + 4, curva: o.curva !== false }); linea(pts, { w, col, curva: o.curva !== false }); }
function rotulo(x, y, t, o = {}) { const w = t.length * 7.6 + 16; forma([[x - w / 2, y], [x + w / 2, y - 1], [x + w / 2, y - 20], [x - w / 2, y - 19]], o.col || "#fdf6e3", { w: 1.8 }); texto(t, x, y - 10, 12, o.ct || TINTA); }
// Una montaña con su cara de luz, su cara de sombra y su nieve
function montana(x, y, w, h, col, o = {}) {
  const q = (t, l) => { const p = []; for (let i = 1; i < 6; i++) p.push([x + l * w * (1 - Math.pow(1 - i / 6, 1.0)) * 0.5 * 1 + entre(-9, 9), y - h * (1 - i / 6) + entre(-8, 8)]); return p; };
  const I = q(0, -1), D = q(0, 1), pico = [x, y - h];
  forma([pico].concat(D, [[x + w / 2, y], [x, y + w * 0.12], [x - w / 2, y]], I.slice().reverse()), col, { luz: 0.4 });
  const ar = []; for (let i = 1; i < 6; i++) ar.push([x + w * 0.03 * i + entre(-10, 10), y - h * (1 - i / 6)]);
  forma([pico].concat(D, [[x + w / 2, y], [x + w * 0.16, y + w * 0.1]], ar.slice().reverse()), osc(col, 0.3), { luz: 0.5 });
  for (let i = 0; i < w / 22; i++) { const t = entre(0.35, 0.95), a = x + entre(-0.42, 0.42) * w * t, b = y - h * (1 - t); linea([[a, b], [a + entre(-8, 8), b + entre(8, 20)], [a + entre(-12, 12), b + entre(20, 34)]], { w: 1.3 }); }
  if (o.nieve) { const k = o.nieve, n = [pico]; D.forEach((d, i) => { if ((i + 1) / 6 <= k) n.push(d); }); const b = y - h * (1 - k); const m = 7, ax = x + w * 0.5 * k, bx = x - w * 0.5 * k; for (let i = 0; i <= m; i++) n.push([ax + (bx - ax) * i / m, b + (i % 2 ? -h * 0.1 : h * 0.07)]); I.slice().reverse().forEach((d, i) => { if ((5 - i) / 6 <= k) n.push(d); }); forma(n, "#fbfdfe", { w: 2 }); }
}
// Un bloque de terreno cortado, con sus capas a la vista (de abajo arriba)
function bloque(x, y, A, B, capas, o = {}) {
  let z = 0; capas.forEach(([h, col, pinta_], i) => { caja(x, y, A, B, h, col, { z, techo: i === capas.length - 1 ? o.techo || cla(col, 0.2) : 0, piedra: o.piedra || 0 }); z += h; });
  let z2 = 0; capas.forEach(([h, col, f]) => { if (f) f(marco(x, y, A, B), z2, h); z2 += h; }); return z;
}
function cristal(x, y, w, h, col, inc = 0) { forma([[x - w / 2, y], [x - w / 2 + inc * 0.7, y - h * 0.75], [x + inc, y - h], [x + w / 2 + inc * 0.7, y - h * 0.75], [x + w / 2, y]], col, { luz: 1.3 }); linea([[x + inc, y - h], [x + 1, y - h * 0.7], [x, y]], { w: 1.2 }); c && !caja_ && (c.globalAlpha = 0.5, linea([[x - w * 0.25, y - h * 0.15], [x - w * 0.25 + inc * 0.5, y - h * 0.65]], { w: 2.4, col: "#fff" }), c.globalAlpha = 1); }
function ammonites(x, y, r, col = "#d8b98a") { ovalo(x, y, r, r * 0.95, col, { w: 1.8 }); const p = []; for (let i = 0; i < 24; i++) { const t = i * 0.6, k = r * (0.95 - i / 26); p.push([x + Math.cos(t) * k, y + Math.sin(t) * k]); } linea(p, { w: 1.4, curva: true, paso: 2 }); }
function trilobite(x, y, r, col = "#b98f63") { ovalo(x, y, r * 0.68, r, col, { w: 1.7 }); arco(x, y - r * 0.3, r * 0.64, r * 0.32, 0.15, 3, { w: 1.2 }); for (const k of [0, 0.25, 0.5]) linea([[x - r * 0.6, y + r * k], [x + r * 0.6, y + r * k]], { w: 1.1 }); for (const k of [-0.22, 0.22]) linea([[x + r * k, y - r * 0.05], [x + r * k * 0.6, y + r * 0.85]], { w: 1.1 }); }
function hueso(x, y, l, a = 0) { const dx = Math.cos(a) * l / 2, dy = Math.sin(a) * l / 2; tubo([[x - dx, y - dy], [x + dx, y + dy]], 4, "#f6efdc", { curva: false }); for (const k of [-1, 1]) for (const m of [-1, 1]) ovalo(x + k * dx - m * dy / l * 7, y + k * dy + m * dx / l * 7, 3.6, 3.6, "#f6efdc", { w: 1.4 }); }
function globoAire(x, y, e, cols) { // el globo, con la cesta abajo
  for (const k of [-1, 1]) linea([[x + k * 26 * e, y - 62 * e], [x + k * 9 * e, y - 18 * e]], { w: 1.3 });
  const n = cols.length * 2, rx = 54 * e, ry = 62 * e, cy = y - 108 * e;
  forma([[x - 12 * e, cy + ry * 0.98], [x - rx * 0.75, cy + ry * 0.45], [x - rx, cy - ry * 0.1], [x - rx * 0.7, cy - ry * 0.72], [x, cy - ry], [x + rx * 0.7, cy - ry * 0.72], [x + rx, cy - ry * 0.1], [x + rx * 0.75, cy + ry * 0.45], [x + 12 * e, cy + ry * 0.98]], cols[0], { curva: true });
  for (const [k, i] of [[0.62, 1], [0.26, 0]]) forma([[x - 9 * e * k, cy + ry * 0.97], [x - rx * 0.8 * k, cy + ry * 0.4], [x - rx * k, cy - ry * 0.1], [x - rx * 0.72 * k, cy - ry * 0.74], [x, cy - ry], [x + rx * 0.72 * k, cy - ry * 0.74], [x + rx * k, cy - ry * 0.1], [x + rx * 0.8 * k, cy + ry * 0.4], [x + 9 * e * k, cy + ry * 0.97]], cols[i % cols.length], { curva: true, w: 1.5 });
  void n; quien(x, y + 14 * e, {}, { e: 0.62 * e, pose: "saluda" });
  forma([[x - 13 * e, y - 18 * e], [x + 13 * e, y - 18 * e], [x + 10 * e, y], [x - 10 * e, y]], "#b5834a"); linea([[x - 12 * e, y - 9 * e], [x + 12 * e, y - 9 * e]], { w: 1.2 });
}
function estrella(x, y, r, col = "#f0c53a", n = 5) { const p = []; for (let i = 0; i < n * 2; i++) { const t = -Math.PI / 2 + i * Math.PI / n, k = i % 2 ? r * 0.45 : r; p.push([x + Math.cos(t) * k, y + Math.sin(t) * k]); } forma(p, col, { w: 1.5 }); }
function planeta(x, y, r, col, o = {}) { if (o.anillo) arco(x, y, r * 1.9, r * 0.55, Math.PI, 6.28, { w: 4, col: "#8f7a4a" }); ovalo(x, y, r, r, col); if (o.bandas) for (const k of [-0.4, 0, 0.4]) arco(x, y + r * k, r * Math.sqrt(1 - k * k) * 0.95, r * 0.14, 0.1, 3.04, { w: 2, col: osc(col, 0.35) }); if (o.tierra) for (const [a, b, s] of [[-0.3, -0.2, 0.4], [0.3, 0.3, 0.33], [0.35, -0.45, 0.22]]) forma(mota_(x + r * a, y + r * b, r * s, 9), "#7cb350", { w: 1, curva: true }); if (o.cr) for (const [a, b, s] of [[-0.3, -0.1, 0.2], [0.3, 0.35, 0.16], [0.2, -0.4, 0.13]]) ovalo(x + r * a, y + r * b, r * s, r * s * 0.85, osc(col, 0.2), { w: 1 }); if (o.anillo) arco(x, y, r * 1.9, r * 0.55, 0, Math.PI, { w: 5, col: "#c9a96a" }); }
function cactus(x, y, e = 1) { sombra(x + 4, y, 16 * e, 5 * e); for (const [a, b, d] of [[-17, -22, -40], [16, -30, -52]]) tubo([[x, y + b * e], [x + a * e, y + b * e], [x + a * e, y + d * e]], 8 * e, "#5c9540", { curva: false }); tubo([[x, y], [x, y - 62 * e]], 13 * e, "#6aa544"); for (const k of [-3, 3]) linea([[x + k * e, y - 4], [x + k * e, y - 58 * e]], { w: 1, col: "rgba(20,50,20,.6)" }); ovalo(x, y - 66 * e, 4.5 * e, 4 * e, "#e05a8a", { w: 1.3 }); }
function humo(x, y, e = 1, col = "#e9e4dc") { [[0, 0, 12], [9, -18, 15], [-4, -38, 18], [10, -60, 21]].forEach(([a, b, r]) => forma(mota_(x + a * e, y + b * e, r * e, 14), col, { curva: true, w: 1.6 })); }
function nube(x, y, e = 1, col = "#ffffff") { forma([[x - 46 * e, y], [x - 54 * e, y - 16 * e], [x - 36 * e, y - 27 * e], [x - 20 * e, y - 43 * e], [x + 6 * e, y - 43 * e], [x + 22 * e, y - 30 * e], [x + 45 * e, y - 28 * e], [x + 54 * e, y - 9 * e], [x + 42 * e, y + 1]], col, { curva: true }); arco(x - 20 * e, y - 16 * e, 14 * e, 11 * e, 3.4, 5.4, { w: 1.3 }); arco(x + 20 * e, y - 12 * e, 13 * e, 10 * e, 3.6, 5.6, { w: 1.3 }); }

// ═══ HIDROSFERA: el mar ═══
barrio("mar", 560, 620, "Hidrosfera", "1º ESO · 2º Bach Geología", (g) => {
  // El faro
  g.cosa(-470, -260, (x, y) => { for (const [a, b, e] of [[-34, 6, 1.3], [30, 12, 1.5], [-6, 20, 1.6], [58, 0, 1]]) roca(x + a, y + b, e); cilindro(x, y, 30, 46, "#f6efe2", { r2: 27 }); cilindro(x, y - 46, 27, 34, "#cf4a2f", { r2: 24, techo: 0 }); cilindro(x, y - 80, 24, 34, "#f6efe2", { r2: 21, techo: 0 }); cilindro(x, y - 114, 21, 30, "#cf4a2f", { r2: 19 }); cilindro(x, y - 144, 25, 5, "#6b5a50"); cilindro(x, y - 149, 14, 22, "#ffe9a3"); cono(x, y - 170, 20, 24, "#cf4a2f"); ventana((u, v) => [x - 8 + u, y - 66 - v], 0, 0, 13, 17); puerta((u, v) => [x - 10 + u, y + 14 - v], 0, 22, 36, "#8a5a34"); });
  g.bicho("ballena", [-290, -370, 1, 1.5]); g.cosa(-372, -428, (x, y) => { for (const [a, d] of [[-14, -26], [0, -34], [14, -26]]) linea([[x, y], [x + a * 0.5, y + d], [x + a * 1.6, y + d * 0.7]], { w: 3, curva: true, col: "#e6f5fb" }); });
  g.cosa(-40, -440, (x, y) => velero(x, y, 1.15)); g.cosa(250, -520, (x, y) => velero(x, y, 0.9, "#3f7f94")); g.cosa(-260, -120, (x, y) => velero(x, y, 0.95, "#f0c53a"));
  g.bicho("delfin", [-40, -250], [30, -225, -1], [-110, -215]);
  // Un buque oceanográfico con su sonda
  g.cosa(-110, -330, (x, y) => { estela(x, y, 92); forma([[x - 92, y - 30], [x + 96, y - 34], [x + 74, y + 8], [x - 74, y + 8]], "#3f6f8d"); linea([[x - 84, y - 12], [x + 86, y - 15]], { w: 3, col: "#f6efe2" }); forma([[x - 52, y - 30], [x - 52, y - 62], [x + 14, y - 64], [x + 14, y - 32]], "#f6efe2"); for (let i = 0; i < 4; i++) ovalo(x - 42 + i * 15, y - 47, 5, 5, "#93c6e2", { w: 1.5 }); forma([[x - 40, y - 62], [x - 40, y - 84], [x - 4, y - 85], [x - 4, y - 63]], "#f6efe2"); forma([[x - 36, y - 66], [x - 36, y - 79], [x - 9, y - 80], [x - 9, y - 66]], "#93c6e2", { w: 1.5 }); linea([[x + 44, y - 32], [x + 48, y - 92], [x + 92, y - 78]], { w: 4, col: "#cf4a2f" }); linea([[x + 92, y - 78], [x + 92, y + 2]], { w: 1.3 }); ovalo(x + 92, y + 2, 6, 5, "#f0c53a", { w: 1.5 }); quien(x + 34, y - 30, { gorro: "gorra", gc: "#f0c53a" }, { pose: "apunta", e: 0.7 }); texto("SONDA", x + 30, y - 8, 13, "#f6efe2"); });
  // Submarino y buzo
  g.cosa(-400, 40, (x, y) => { estela(x, y, 46); forma([[x - 46, y], [x - 34, y - 24], [x, y - 30], [x + 34, y - 22], [x + 46, y]], "#f0c53a", { curva: true }); for (const a of [-18, 2, 20]) ovalo(x + a, y - 14, 6, 6, "#93c6e2", { w: 1.6 }); forma([[x - 12, y - 28], [x - 8, y - 44], [x + 10, y - 44], [x + 12, y - 28]], "#f0c53a"); linea([[x + 2, y - 44], [x + 2, y - 60], [x + 14, y - 60]], { w: 3.6 }); });
  g.cosa(-150, 60, (x, y) => { estela(x, y, 22); quien(x, y + 34, { ropa: "bano", hs: "corto", gafas: 1 }, { pose: "nada", e: 0.9 }); });
  // Arrecife cerca de la orilla
  g.cosa(-300, 130, (x, y) => { c && !caja_ && (c.globalAlpha = 0.75); for (const [a, b, col] of [[-30, 0, "#e58ab0"], [-8, 6, "#e0863a"], [20, 2, "#a565a8"], [40, 8, "#e0574f"]]) { for (const t of [-0.6, 0, 0.6]) tubo([[x + a, y + b], [x + a + t * 12, y + b - 14], [x + a + t * 22, y + b - 26]], 5, col); } c && !caja_ && (c.globalAlpha = 1); });
  g.bicho("pez", [-250, 110, 1], [-226, 122, 1, "#f0c53a"], [-340, 100, -1, "#e58ab0"]);
  // La playa
  for (const [dx, dy, col, col2] of [[205, -105, "#e0574f", "#fbf4e4"], [40, 30, "#3f7f94", "#fbf4e4"], [-150, 160, "#f0c53a", "#fbf4e4"], [390, -240, "#6aa544", "#fbf4e4"], [-390, 330, "#e58ab0", "#fbf4e4"]]) g.cosa(dx, dy, (x, y) => { sombra(x + 14, y + 4, 40, 12, 0.3); forma([[x - 34, y + 8], [x + 8, y + 24], [x + 36, y + 12], [x - 8, y - 4]], uno(["#8fc1d9", "#e9b3a5", "#c7d08a"]), { w: 1.6 }); linea([[x - 2, y], [x + 4, y - 62]], { w: 3.4, col: MADERA2 }); const n = 6; for (let i = 0; i < n; i++) { const a = Math.PI + Math.PI * i / n, b = Math.PI + Math.PI * (i + 1) / n; forma([[x + 4, y - 80], [x + 4 + Math.cos(a) * 46, y - 50 + Math.sin(a) * 24 + (i ? 0 : 0)], [x + 4 + Math.cos((a + b) / 2) * 46, y - 46 + Math.sin((a + b) / 2) * 24], [x + 4 + Math.cos(b) * 46, y - 50 + Math.sin(b) * 24]], i % 2 ? col2 : col, { w: 1.7 }); } });
  for (const [dx, dy, p] of [[230, -80, "sentado"], [80, 52, "lee"], [-110, 190, "sentado"], [10, 120, "saluda"], [300, -190, "anda"], [-260, 270, "pie"], [420, -205, "lee"], [130, -20, "corre"], [-350, 345, "sentado"]]) g.quien(dx, dy, p, { ropa: "bano" });
  g.quien(-60, 135, "pesca", { gorro: "paja", gc: "#e6cf96" });
  g.cosa(300, -260, (x, y) => { forma([[x - 18, y], [x - 18, y - 22], [x - 11, y - 22], [x - 11, y - 14], [x + 11, y - 14], [x + 11, y - 22], [x + 18, y - 22], [x + 18, y]], "#d9b871"); linea([[x, y - 14], [x, y - 36]], { w: 1.6 }); forma([[x, y - 36], [x + 13, y - 31], [x, y - 26]], "#e0574f", { w: 1.4 }); });
  g.bicho("tortuga", [-30, 190], [5, 205, -1]); g.cosa(160, 30, (x, y) => estrella(x, y, 9, "#e0863a")); g.cosa(-210, 320, (x, y) => estrella(x, y, 8, "#e58ab0"));
  g.pl(palmera, [470, -120, 1.1], [250, 40, 1], [-40, 260, 1.15], [540, -300, 0.95]);
  // El embarcadero
  g.cosa(-20, 30, (x, y) => { const a = [x - 150, y - 110], v = [150, 92], w = [26, -15]; for (const t of [0.05, 0.4, 0.75]) for (const k of [0, 1]) { const q = [a[0] + v[0] * t + w[0] * k, a[1] + v[1] * t + w[1] * k]; linea([q, [q[0], q[1] + 20]], { w: 5, col: MADERA2 }); } forma([a, [a[0] + v[0], a[1] + v[1]], [a[0] + v[0] + w[0], a[1] + v[1] + w[1]], [a[0] + w[0], a[1] + w[1]]], MADERA); for (let i = 1; i < 14; i++) linea([[a[0] + v[0] * i / 14, a[1] + v[1] * i / 14], [a[0] + v[0] * i / 14 + w[0], a[1] + v[1] * i / 14 + w[1]]], { w: 1.2 }); quien(a[0] + 12, a[1] + 4, { gorro: "paja" }, { pose: "pesca", izq: 1 }); });
  g.cartel(250, 130); g.casa(380, 20, { tip: "a", A: 74, B: 62, H: 60, muro: "#dfe9ee", teja: "#4f93b8", letrero: "SOCORRISTA", lv: 34 });
  g.dice(-110, -370, 90, "Buque oceanográfico", "Con el sónar miden el fondo: el sonido baja, rebota y vuelve. Cuanto más tarda, más hondo está."); g.dice(-290, -400, 80, "La ballena", "Es un mamífero: respira aire por el espiráculo. El chorro es el vapor de su aliento."); g.dice(-300, 115, 60, "Arrecife de coral", "Los corales son animales. Viven con algas dentro que les dan alimento; si el agua se calienta, las expulsan y se blanquean."); g.dice(40, 0, 70, "Las mareas", "El mar sube y baja dos veces al día, sobre todo por la atracción de la Luna."); g.dice(-470, -340, 60, "El agua de la Tierra", "El 97 % es salada. De la dulce, casi toda está helada o bajo tierra: ríos y lagos son una gota.");
});

// ═══ MONTAÑA ═══
barrio("montana", 1580, 360, "Montaña y glaciar", "Modelado del relieve · 4º ESO", (g) => {
  g.cosa(-150, -40, (x, y) => montana(x, y, 330, 280, "#9c9aa6", { nieve: 0.62 })); g.cosa(190, -90, (x, y) => montana(x, y, 340, 270, "#a3a0aa", { nieve: 0.6 })); g.cosa(20, -20, (x, y) => montana(x, y, 290, 250, "#908f9c", { nieve: 0.55 }));
  // El glaciar
  g.cosa(20, 30, (x, y) => { forma([[x - 62, y - 128], [x - 20, y - 150], [x + 30, y - 152], [x + 76, y - 126], [x + 58, y - 78], [x + 72, y - 30], [x + 58, y + 22], [x + 72, y + 70], [x + 44, y + 108], [x + 30, y + 150], [x + 8, y + 138], [x - 14, y + 172], [x - 34, y + 146], [x - 62, y + 156], [x - 72, y + 104], [x - 92, y + 56], [x - 70, y + 4], [x - 46, y - 40], [x - 64, y - 84]], "#d5edf7", { curva: true, w: 2.2, luz: 1.4 }); for (let i = 0; i < 13; i++) { const t = i / 13, b = y - 120 + t * 250; linea([[x - 44 - t * 24, b], [x - 18 - t * 10, b + 15], [x + 10, b + 19], [x + 40, b + 8], [x + 52, b - 4]].slice(i % 3 === 0 ? 1 : 0, i % 2 ? 4 : 5), { w: 1.6, curva: true, col: "#6fb0d2" }); } for (let i = 0; i < 12; i++) { const a = x + entre(-56, 44), b = y + entre(-70, 120); linea([[a, b], [a + entre(10, 22), b + entre(3, 7)]], { w: 3.4, col: "#4f9cc4" }); } linea([[x - 30, y - 130], [x - 20, y - 40], [x - 36, y + 40], [x - 26, y + 120]], { w: 3, curva: true, col: "rgba(120,110,110,.5)" }); });
  g.cosa(20, 210, (x, y) => { for (let i = 0; i < 11; i++) roca(x - 85 + i * 16 + entre(-5, 5), y - 18 + Math.sin(i / 10 * 3.14) * 24, entre(0.4, 0.75)); });
  // Escaladores en la pared
  g.cosa(-110, -55, (x, y) => { linea([[x - 34, y - 200], [x - 26, y - 130], [x - 40, y - 60]], { w: 1.8, col: "#cf4a2f", curva: true }); quien(x - 32, y - 130, { ropa: "abrigo", cam: "#cf4a2f", gorro: "lana", gc: "#f0c53a" }, { pose: "arriba", e: 0.62 }); quien(x - 42, y - 62, { ropa: "abrigo", cam: "#3f7f94", gorro: "lana", gc: "#e0574f" }, { pose: "arriba", e: 0.62 }); });
  g.cosa(-146, -358, (x, y) => { linea([[x, y], [x, y - 30]], { w: 2 }); forma([[x, y - 30], [x + 22, y - 24], [x, y - 16]], "#cf4a2f", { w: 1.5 }); });
  // El teleférico
  g.cosa(330, 130, (x, y) => { linea([[x - 5, y - 90], [x - 120, y - 230], [x - 150, y - 310]], { w: 1.8, curva: true }); forma([[x - 8, y], [x - 5, y - 92], [x + 5, y - 92], [x + 8, y]], "#7a7f88"); linea([[x - 20, y - 90], [x + 20, y - 92]], { w: 4 }); const a = x - 74, b = y - 168; linea([[a, b - 8], [a, b + 14]], { w: 2.4 }); forma([[a - 20, b + 14], [a + 20, b + 14], [a + 22, b + 48], [a - 22, b + 48]], "#cf4a2f"); forma([[a - 15, b + 19], [a + 15, b + 19], [a + 16, b + 34], [a - 16, b + 34]], "#cfe9f5", { w: 1.6 }); });
  g.casa(-240, 130, { tip: "b", A: 84, B: 70, H: 54, rh: 60, muro: "#b5834a", teja: "#eef3f6", letrero: "REFUGIO", lv: 30, lado: "d" });
  g.cosa(-120, 170, (x, y) => { sombra(x, y, 22, 6); ovalo(x, y - 12, 18, 16, "#fff"); ovalo(x, y - 37, 13, 12, "#fff"); ojo(x - 4, y - 40); ojo(x + 4, y - 40); forma([[x + 1, y - 37], [x + 13, y - 34], [x + 1, y - 33]], "#e0863a", { w: 1.2 }); linea([[x + 15, y - 18], [x + 32, y - 32]], { w: 2.4, col: MADERA2 }); forma([[x - 9, y - 48], [x - 8, y - 62], [x + 8, y - 62], [x + 9, y - 48]], "#3a3030"); });
  g.quien(-70, 190, "anda", { ropa: "abrigo", cam: "#3f7f94", gorro: "lana", gc: "#f0c53a", mochila: "#cf4a2f" }); g.quien(-20, 260, "anda", { ropa: "abrigo", cam: "#e0863a", gorro: "lana", mochila: "#5d8a4a", prop: "prismaticos" }); g.quien(170, 150, "saluda", { ropa: "abrigo", cam: "#8f4aa0", gorro: "lana", gc: "#eef3f6" }); g.quien(200, 162, "sentado", { ropa: "abrigo", cam: "#6aa544", gorro: "lana", bufanda: "#cf4a2f" });
  g.cosa(120, 40, (x, y) => { linea([[x - 18, y + 6], [x + 26, y - 4]], { w: 2.6, col: "#cf4a2f" }); quien(x, y, { ropa: "abrigo", cam: "#f0c53a", gorro: "lana", gc: "#3f7f94" }, { pose: "corre", e: 0.85 }); });
  g.bicho("cabra", [250, 30], [285, 60, -1], [-250, 10]); g.bicho("pinguino", [105, 215], [130, 222, -1]); g.bicho("conejo", [-190, 190]);
  g.pl(pino, [-290, 60, 0.9, "#5a8a70"], [-330, 120, 1.1], [-200, 60, 0.8, "#5a8a70"], [300, 220, 1.1], [350, 190, 0.9], [250, 230, 0.8], [-300, 200, 1]);
  g.cartel(-140, 262);
  g.dice(20, 90, 90, "El glaciar", "Es un río de hielo que baja muy despacio. Arranca rocas, pule el suelo y deja valles en forma de U."); g.dice(20, 210, 60, "La morrena", "El montón de piedras que el glaciar arrastró y dejó al derretirse."); g.dice(-150, -260, 90, "El horn", "Un pico con forma de pirámide: varios glaciares lo han ido mordiendo por todos los lados."); g.dice(260, 40, 50, "La cabra montés", "Sus pezuñas se abren y agarran como ventosas. Vive donde nadie la sigue.");
});

// ═══ KARST ═══
barrio("karst", 2180, 400, "Karst", "Modelado del relieve · 4º ESO", (g) => {
  g.cosa(0, 30, (x, y) => { // un macizo de caliza abierto: se ve la cueva
    sombra(x + 20, y + 10, 210, 50);
    forma([[x - 200, y], [x - 214, y - 110], [x - 176, y - 206], [x - 96, y - 246], [x - 20, y - 222], [x + 50, y - 252], [x + 140, y - 222], [x + 196, y - 140], [x + 204, y - 20], [x + 120, y + 34], [x - 90, y + 36]], "#d8d0bd", { curva: true, w: 2.8 });
    for (let i = 0; i < 24; i++) { const a = x + entre(-180, 170), b = y - entre(10, 220); linea([[a, b], [a + entre(10, 26), b + entre(-3, 4)]], { w: 1.3, col: "rgba(43,33,28,.6)" }); }
    for (let i = 0; i < 5; i++) linea([[x - 196 + i * 6, y - 60 - i * 34], [x - 60, y - 178 - i * 12], [x + 60, y - 170 - i * 16], [x + 186 - i * 6, y - 110 - i * 24]].slice(0, 2 + i % 3), { w: 1.4, curva: true, col: 'rgba(43,33,28,.5)' });
    forma([[x - 150, y + 12], [x - 176, y - 40], [x - 130, y - 84], [x - 140, y - 118], [x - 88, y - 142], [x - 30, y - 132], [x + 24, y - 150], [x + 66, y - 128], [x + 96, y - 92], [x + 78, y - 58], [x + 116, y - 62], [x + 170, y - 92], [x + 190, y - 70], [x + 164, y - 34], [x + 150, y + 4], [x + 30, y + 26]], "#4a3d44", { curva: true, luz: 0.4 });
    forma([[x - 120, y + 14], [x - 60, y - 12], [x + 20, y - 16], [x + 110, y - 20], [x + 146, y - 2], [x + 60, y + 20], [x - 40, y + 23]], "#4f9cc4", { curva: true, w: 1.8 }); olas(x - 80, y - 8, 160, 20, 8);
    for (const [a, l, w] of [[-118, 42, 14], [-92, 60, 16], [-64, 34, 12], [-34, 70, 18], [0, 40, 13], [34, 62, 17], [68, 34, 12], [160, 22, 10]]) { const b = y - 140 + Math.abs(a + 10) * 0.28; forma([[x + a - w / 2, b - 6], [x + a + w / 2, b - 6], [x + a, b + l]], "#e6d6b8", { w: 1.8 }); linea([[x + a, b], [x + a, b + l * 0.6]], { w: 1, col: "rgba(120,90,60,.6)" }); }
    for (const [a, l, w] of [[-100, 34, 16], [-36, 26, 14], [78, 40, 18], [112, 24, 12]]) forma([[x + a - w / 2, y + 4], [x + a, y + 4 - l], [x + a + w / 2, y + 4]], "#dcc9a6", { w: 1.8 });
    forma([[x - 12, y - 136], [x + 10, y - 136], [x + 6, y - 70], [x + 12, y + 2], [x - 14, y + 2], [x - 6, y - 70]], "#e6d6b8", { curva: true, w: 1.8 });
    linea([[x + 46, y - 252], [x + 46, y - 60]], { w: 1.6, col: "#cf4a2f" }); quien(x + 46, y - 64, { ropa: "peto", cam: "#e0863a", gorro: "casco", gc: "#f0c53a" }, { pose: "arriba", e: 0.62 });
    forma([[x - 78, y + 8], [x - 70, y + 16], [x - 28, y + 16], [x - 22, y + 6]], "#e0863a", { w: 1.7 }); quien(x - 52, y + 14, { ropa: "peto", gorro: "casco", gc: "#cf4a2f" }, { pose: "sentado", e: 0.6 });
    forma([[x + 22, y - 250], [x + 46, y - 238], [x + 74, y - 250], [x + 66, y - 222], [x + 46, y - 212], [x + 28, y - 224]], "#6a5a58", { curva: true, w: 2 });
    for (const [a, b] of [[-120, -100], [-70, -96], [56, -86]]) { forma([[x + a - 12, y + b], [x + a - 6, y + b - 6], [x + a, y + b - 1], [x + a + 6, y + b - 6], [x + a + 12, y + b], [x + a, y + b + 5]], "#1f181b", { w: 1 }); }
  });
  g.pl(mata, [-150, -185, 0.8], [140, -172, 0.7], [-60, -208, 0.6]); g.pl(arbol, [-250, 70, 0.9], [270, 40, 1]); g.pl(roca, [230, 100, 1.3, "#d8d0bd"], [-180, 110, 1, "#d8d0bd"], [-220, 130, 0.7, "#d8d0bd"]);
  g.quien(190, 90, "apunta", { gorro: "casco", gc: "#cf4a2f", ropa: "peto" }); g.quien(40, 126, "lee", { prop: "tabla", gorro: "explorador" }); g.quien(120, 130, "anda", { mochila: "#cf4a2f", gorro: "casco", gc: "#f0c53a" });
  g.cartel(-160, 112);
  g.dice(-60, -70, 70, "Estalactitas y estalagmitas", "Las estalactitas cuelgan del techo; las estalagmitas crecen desde el suelo. Crecen gota a gota: más o menos un milímetro cada diez años."); g.dice(46, -220, 40, "La sima", "El agua de lluvia lleva dióxido de carbono y disuelve la caliza por las grietas hasta abrir un pozo."); g.dice(20, 20, 60, "El río subterráneo", "En el karst casi no hay ríos a la vista: el agua se cuela y corre por dentro.");
});

// ═══ ROCAS ═══
barrio("rocas", 2420, 780, "Rocas y minerales", "1º y 3º ESO · 2º Bach Geología", (g) => {
  g.casa(-110, -70, { tip: "plano", A: 150, B: 100, H: 96, muro: "#ece0cf", letrero: "MUSEO DE MINERALES", lv: 64, puerta: "d", azotea: (m, H) => { [[40, 40, 16, 74, "#a565c8", -6], [58, 44, 20, 96, "#b97fd6", 6], [80, 50, 15, 60, "#8f4aa0", 10], [100, 60, 14, 48, "#c69ae0", -8]].forEach(([a, b, w, h, col, i]) => { const q = m.p(a, b, H); cristal(q[0], q[1], w, h, col, i); }); } });
  g.cosa(130, -30, (x, y) => { // la geoda
    sombra(x, y, 70, 20); ovalo(x, y - 50, 64, 56, "#8d7a6c"); for (let i = 0; i < 14; i++) linea([[x + entre(-55, 55), y - entre(10, 90)], [x + entre(-55, 55), y - entre(10, 90)]], { w: 0 }); ovalo(x + 6, y - 50, 48, 43, "#e9ddf2", { w: 2 }); for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) { const t = i / 16 * 6.28 + k * 0.2, r = 1 - k * 0.24; const a = x + 6 + Math.cos(t) * 46 * r, b = y - 50 + Math.sin(t) * 41 * r; forma([[a - Math.sin(t) * 7, b + Math.cos(t) * 7], [a + Math.sin(t) * 7, b - Math.cos(t) * 7], [a - Math.cos(t) * 18, b - Math.sin(t) * 16]], ["#b97fd6", "#9a5cc0", "#7c3fa3"][k], { w: 1.2 }); } });
  // La noria del ciclo de las rocas
  g.cosa(20, 120, (x, y) => { sombra(x, y, 66, 18); linea([[x - 40, y], [x, y - 92], [x + 40, y]], { w: 7, col: MADERA2 }); arco(x, y - 92, 64, 64, 0, 6.28, { w: 6, col: "#a9773f" }); for (let i = 0; i < 6; i++) linea([[x, y - 92], [x + Math.cos(i * 1.047) * 64, y - 92 + Math.sin(i * 1.047) * 64]], { w: 3.4, col: "#a9773f" }); [["#5a4f55", "MAGMA", -1.57], ["#d9b871", "SEDIM.", 0.52], ["#8fa0a8", "METAM.", 2.62]].forEach(([col, t, a]) => { const p = [x + Math.cos(a) * 64, y - 92 + Math.sin(a) * 64]; linea([p, [p[0], p[1] + 12]], { w: 2 }); roca(p[0], p[1] + 32, 1, col); rotulo(p[0], p[1] + 52, t); }); ovalo(x, y - 92, 8, 8, "#cf4a2f"); });
  g.cosa(-130, 70, (x, y) => mesa(x, y, (a, b) => { cristal(a - 14, b + 2, 9, 22, "#86c6e0", -2); cristal(a + 2, b + 5, 8, 16, "#e58ab0", 3); ovalo(a + 16, b, 7, 5, "#f0c53a", { w: 1.5 }); }));
  g.quien(-95, 88, "apunta", { ropa: "bata", prop: "lupa" }); g.quien(-165, 82, "lee", { gafas: 1 }); g.quien(120, 40, "trabaja", { gorro: "casco", gc: "#f0c53a", ropa: "peto" }); g.quien(190, 10, "arriba", {}); g.quien(90, 150, "saluda", { prop: "globo" });
  g.pl(roca, [180, 60, 1.2, "#c98f76"], [212, 74, 0.8, "#5a4f55"], [-30, 160, 0.7, "#8fa0a8"], [160, 110, 0.6, "#d9b871"]);
  g.cartel(-60, 160);
  g.sabio(-30, 60, "Nicolás Steno", "Entendió que las capas de abajo son más antiguas que las de arriba: la superposición de los estratos.", { hs: "melena", ropa: "abrigo", cam: "#3a3a44", pelo: "#4a2f22", prop: "libro" });
  g.dice(130, -50, 64, "La geoda", "Por fuera, una piedra sin gracia. Por dentro, un hueco donde el agua fue dejando cristales de cuarzo amatista."); g.dice(20, 30, 70, "El ciclo de las rocas", "Magmáticas, sedimentarias y metamórficas: con tiempo, calor o erosión, unas se convierten en otras."); g.dice(-130, 40, 40, "¿Roca o mineral?", "El granito es una roca: está hecho de tres minerales, cuarzo, feldespato y mica.");
});

// ═══ VOLCÁN ═══
barrio("volcan", 2900, 440, "Volcán", "Energía interna de la Tierra · 3º ESO", (g) => {
  g.cosa(0, 80, (x, y) => {
    sombra(x + 20, y + 10, 250, 60);
    const F = [[x - 250, y - 6], [x - 170, y - 96], [x - 110, y - 200], [x - 66, y - 296], [x - 46, y - 304], [x, y - 288], [x + 48, y - 306], [x + 66, y - 296], [x + 112, y - 200], [x + 176, y - 96], [x + 256, y - 6], [x + 120, y + 42], [x - 110, y + 44]];
    forma(F, "#8a6a60", { w: 2.8 });
    // La mitad abierta: capas de coladas y la chimenea
    forma([[x, y - 288], [x + 48, y - 306], [x + 66, y - 296], [x + 112, y - 200], [x + 176, y - 96], [x + 256, y - 6], [x + 120, y + 42], [x, y + 30]], "#b98a6c", { luz: 0.7 });
    for (let i = 1; i < 7; i++) linea([[x + 14, y - 290 + i * 34], [x + 60 + i * 12, y - 260 + i * 40], [x + 70 + i * 28, y - 226 + i * 38]], { w: 6, col: i % 2 ? "#8a5a48" : "#d0a07c", curva: true });
    forma([[x - 12, y - 290], [x + 14, y - 290], [x + 18, y - 160], [x + 26, y - 60], [x + 74, y - 30], [x + 88, y + 8], [x + 30, y + 28], [x - 14, y + 24], [x - 12, y - 60]], "#ef7a2e", { curva: true, w: 2.4 }); forma([[x - 4, y - 280], [x + 8, y - 280], [x + 12, y - 140], [x + 18, y - 40], [x + 56, y - 16], [x + 50, y + 10], [x + 10, y + 12], [x, y - 60]], "#f9c53a", { curva: true, w: 0 });
    // El cráter y las coladas
    ovalo(x, y - 298, 60, 17, "#4a3236"); ovalo(x, y - 295, 46, 11, "#ef7a2e", { w: 1.6 }); ovalo(x - 4, y - 296, 28, 6, "#f9d25a", { w: 0 });
    for (const pts of [[[x - 42, y - 296], [x - 62, y - 250], [x - 58, y - 190], [x - 92, y - 130], [x - 86, y - 70], [x - 130, y - 10], [x - 120, y + 30]], [[x - 14, y - 290], [x - 26, y - 230], [x - 18, y - 180], [x - 36, y - 120], [x - 28, y - 80]]]) { tubo(pts, 21, "#e0542a"); linea(pts, { w: 8, col: "#f9b53a", curva: true }); }
    for (let i = 0; i < 22; i++) { const t = R(), a = x - 60 - t * 150 * R(), b = y - 280 + t * 260; linea([[a, b], [a - 8, b + entre(10, 22)]], { w: 1.4 }); }
    for (const [a, b] of [[-40, -336], [-10, -362], [26, -342], [54, -372], [-64, -366]]) ovalo(x + a, y + b, entre(4, 8), entre(4, 8), uno(["#4a3236", "#e0542a"]), { w: 1.6 });
  });
  g.cosa(-120, 124, (x, y) => { ovalo(x, y, 72, 22, "#e0542a"); ovalo(x + 4, y, 50, 13, "#f9b53a", { w: 1.4 }); });
  g.quien(-206, 150, "apunta", { ropa: "bata", cam: "#c9ccd2", gorro: "casco", gc: "#c9ccd2" }); g.quien(-30, 160, "corre", {}); g.quien(8, 172, "corre", { mochila: "#f0c53a" }); g.quien(-70, 178, "saluda", { prop: "helado" });
  g.cosa(-196, 110, (x, y) => { linea([[x + 14, y - 28], [x + 52, y - 6]], { w: 2, col: MADERA2 }); ovalo(x + 54, y - 6, 6, 5, "#fff", { w: 1.5 }); quien(x, y, { gorro: "paja", ropa: "rayas" }, { pose: "sentado" }); });
  g.quien(210, 150, "arriba", { prop: "movil" }); g.quien(170, 170, "lee", { prop: "tabla", gorro: "explorador" });
  g.casa(260, 130, { tip: "a", A: 70, B: 64, H: 58, muro: "#e6d9c3", letrero: "I. VULCANO", lv: 32 });
  g.pl(roca, [-250, 90, 1.2, "#5a4a48"], [-230, 60, 0.8, "#5a4a48"], [240, 40, 0.9, "#5a4a48"], [120, 130, 0.8, "#5a4a48"], [90, 150, 0.5, "#5a4a48"]);
  g.cartel(-190, 190);
  g.dice(40, -20, 60, "La cámara magmática", "Aquí abajo se junta el magma. Cuando sube y sale, pierde los gases y pasa a llamarse lava."); g.dice(0, -220, 70, "El cráter", "Con lava fluida sale tranquila; con lava espesa y mucho gas, explota."); g.dice(-110, 110, 50, "La colada", "La lava sale a unos 1.000 °C. No es buen sitio para tostar nubes de azúcar."); g.dice(110, -60, 50, "Estratovolcán", "Se ha hecho por capas: una de cenizas, una de lava, una de cenizas, una de lava…");
});

// ═══ HISTORIA DE LA TIERRA ═══
barrio("historia_tierra", 2960, 900, "Historia de la Tierra", "4º ESO · 1º Bachillerato", (g) => {
  g.cosa(0, 30, (x, y) => { // la torre de los estratos
    sombraCaja(x, y, 150, 120);
    const z = bloque(x, y, 150, 120, [[48, "#8d6f6a", (m, z0) => { for (let i = 0; i < 7; i++) { const q = m.iz(12 + i * 19, z0 + entre(10, 34)); ovalo(q[0], q[1], 5, 4, "#c9b0a0", { w: 1.2 }); } const q = m.iz(75, z0 + 22); texto("PRECÁMBRICO", q[0], q[1], 13, "#fff3d6", { m: [1, 0.577, 0, 1, 0, 0] }); }],
      [58, "#b98f63", (m, z0) => { for (const [f, u, v] of [[m.iz, 24, 18], [m.iz, 118, 36], [m.de, 30, 24], [m.de, 92, 40]]) { const q = f(u, z0 + v); trilobite(q[0], q[1], 12, "#7a5a44"); } const q = m.iz(72, z0 + 30); texto("PALEOZOICO", q[0], q[1], 13, "#fff3d6", { m: [1, 0.577, 0, 1, 0, 0] }); }],
      [62, "#d3b483", (m, z0) => { for (const [f, u, v, r] of [[m.iz, 22, 34, 14], [m.de, 26, 28, 16], [m.iz, 128, 18, 10]]) { const q = f(u, z0 + v); ammonites(q[0], q[1], r, "#f0e0bd"); } const q = m.de(80, z0 + 32); hueso(q[0], q[1], 34, -0.5); hueso(q[0] + 8, q[1] + 16, 24, 0.4); const t = m.iz(74, z0 + 40); texto("MESOZOICO", t[0], t[1], 13, "#5a3a2a", { m: [1, 0.577, 0, 1, 0, 0] }); }],
      [34, "#e3d5b3", (m, z0) => { const t = m.iz(74, z0 + 17); texto("CENOZOICO", t[0], t[1], 13, "#5a3a2a", { m: [1, 0.577, 0, 1, 0, 0] }); }]], { techo: "#9fb06a" });
    const m = marco(x, y, 150, 120); let q = m.p(50, 50, z); arbol(q[0], q[1], 0.6); q = m.p(105, 80, z); BICHO.elefante(q[0], q[1], -1); q = m.p(38, 100, z); quien(q[0], q[1], { prop: "prismaticos" }, { e: 0.8 });
    // Escalera apoyada
    const a = m.de(96, 0), b = m.de(60, 150); for (const k of [0, 12]) linea([[a[0] + k, a[1] + 8], [b[0] + k, b[1]]], { w: 3.4, col: MADERA }); for (let i = 1; i < 14; i++) { const t = i / 14; linea([[a[0] + (b[0] - a[0]) * t, a[1] + 8 + (b[1] - a[1] - 8) * t], [a[0] + 12 + (b[0] - a[0]) * t, a[1] + 8 + (b[1] - a[1] - 8) * t]], { w: 2.4, col: MADERA2 }); } quien(a[0] + (b[0] - a[0]) * 0.6 + 6, a[1] + (b[1] - a[1]) * 0.55, { gorro: "explorador", prop: "lupa" }, { e: 0.7, pose: "arriba" });
  });
  // El tiranosaurio que se asoma
  g.cosa(-185, 70, (x, y) => { sombra(x, y, 62, 16); const col = "#7f9a4e"; forma([[x - 100, y - 50], [x - 50, y - 70], [x - 8, y - 98], [x + 18, y - 136], [x + 44, y - 150], [x + 78, y - 142], [x + 86, y - 126], [x + 52, y - 118], [x + 80, y - 108], [x + 48, y - 102], [x + 38, y - 72], [x + 22, y - 36], [x - 14, y - 32], [x - 50, y - 50]], col, { curva: true, w: 2.6 }); for (const a of [-14, 14]) forma([[x + a - 12, y - 44], [x + a + 12, y - 44], [x + a + 5, y - 22], [x + a + 16, y], [x + a - 9, y], [x + a - 4, y - 20]], a < 0 ? osc(col) : col, { w: 2 }); linea([[x + 32, y - 84], [x + 48, y - 80], [x + 46, y - 72]], { w: 4 }); ovalo(x + 46, y - 136, 4, 4, "#fff6c9", { w: 1.4 }); ojo(x + 47, y - 136, 1.8); for (let i = 0; i < 5; i++) forma([[x + 54 + i * 6, y - 121], [x + 58 + i * 6, y - 121], [x + 56 + i * 6, y - 113]], "#fff", { w: 0.9, luz: 0 }); for (let i = 0; i < 7; i++) arco(x - 20 + i * 7, y - 84 + i * -4, 5, 4, 0.2, 2.8, { w: 1.1 }); });
  g.quien(-70, 96, "corre", { prop: "movil" }); g.quien(-240, 110, "lee", { prop: "tabla" });
  // La excavación
  g.cosa(96, 100, (x, y) => { forma([[x - 74, y], [x, y - 42], [x + 74, y], [x, y + 42]], "#b89563"); forma([[x - 56, y + 2], [x, y - 28], [x + 56, y + 2], [x, y + 33]], "#a07c4c", { w: 1.6 }); hueso(x - 10, y + 2, 46, 0.5); hueso(x + 16, y + 8, 26, -0.4); for (let i = 0; i < 5; i++) arco(x - 8 + i * 8, y - 2 + i * 3, 4, 10, -1.6, 1.6, { w: 2.4, col: "#f6efdc" }); for (const [a, b] of [[-74, 0], [0, -42], [74, 0], [0, 42]]) linea([[x + a, y + b], [x + a, y + b - 16]], { w: 3, col: MADERA2 }); linea([[x - 74, y - 14], [x, y + 28], [x + 74, y - 14]], { w: 1.4, col: "#cf4a2f" }); quien(x + 18, y - 4, { gorro: "explorador" }, { pose: "trabaja", e: 0.85, izq: 1 }); quien(x - 34, y + 6, { gorro: "paja", prop: "lupa" }, { pose: "sentado", e: 0.85 }); });
  g.cosa(160, -20, (x, y) => { ammonites(x, y - 34, 34, "#d8b98a"); forma([[x - 26, y], [x - 20, y - 8], [x + 20, y - 8], [x + 26, y]], "#b9afa3"); });
  g.cartel(-30, 160); g.pl(palmera, [-260, 60, 0.9], [-130, 10, 0.8]); g.pl(mata, [-220, 100, 0.8], [190, 80, 0.7]);
  g.sabio(60, 170, "William Smith", "Hizo el primer mapa geológico de un país, guiándose por los fósiles de cada capa.", { hs: "raya", ropa: "abrigo", cam: "#6a5a44", pelo: "#8a8078", prop: "tabla" });
  g.dice(0, -90, 80, "La torre de los estratos", "Cada capa es una página. Abajo, lo más antiguo: casi toda la historia de la Tierra cabe en el Precámbrico."); g.dice(-160, -10, 80, "El tiranosaurio", "Vivió hace 66 millones de años, más cerca de nosotros que de los estegosaurios."); g.dice(96, 100, 60, "La excavación", "Un fósil es cualquier resto o huella: huesos, conchas, pisadas… y hasta cacas (coprolitos).");
});

// ═══ TECTÓNICA ═══
barrio("tectonica", 3510, 400, "Tectónica de placas", "Terremotos · 3º y 4º ESO · Bachillerato", (g) => {
  // Dos bloques y la falla: media casa arriba y media abajo
  g.cosa(-70, 0, (x, y) => { const z = bloque(x, y, 120, 130, [[30, "#8d6f6a"], [26, "#c98f6a"], [34, "#b98f63"], [28, "#d9b871"]], { techo: "#a3ab6c", piedra: 0.4 }); const m = marco(x, y, 120, 130); const q = m.p(116, 104, z); casa(q[0] - 4, q[1], { A: 60, B: 60, H: 58, rh: 36, tip: "b", muro: "#f0e8cf", chim: 0 }); arbol(...m.p(30, 36, z), 0.7); quien(...m.p(40, 116, z), {}, { pose: "corre" }); });
  g.cosa(62, 74, (x, y) => { const z = bloque(x, y, 122, 132, [[18, "#8d6f6a"], [26, "#c98f6a"], [34, "#b98f63"]], { techo: "#a3ab6c", piedra: 0.4 }); const m = marco(x, y, 122, 132); casa(...m.p(60, 60, z), { A: 46, B: 54, H: 60, rh: 36, tip: "b", muro: "#f0e8cf" }); quien(...m.p(104, 90, z), { prop: "bolsa" }, { pose: "arriba" }); pino(...m.p(40, 112, z), 0.7); mata(...m.p(108, 40, z), 0.7); linea([m.p(0, 60, z), m.p(30, 66, z), m.p(44, 58, z)], { w: 3 }); });
  g.cosa(-60, 50, (x, y) => { linea([[x + 20, y - 120], [x + 8, y - 96], [x + 24, y - 72]], { w: 4, col: "#4a3236" }); });
  // El puzle de Pangea
  g.cosa(170, 130, (x, y) => { forma([[x - 96, y], [x, y - 55], [x + 96, y], [x, y + 55]], "#54aede"); olas(x - 50, y - 24, 80, 44, 6); for (const [a, b, r, col] of [[-30, -12, 22, "#d9b871"], [4, -22, 20, "#7cb350"], [-22, 12, 18, "#e0863a"], [10, 6, 19, "#c98f6a"], [44, 2, 17, "#b5a5d6"], [26, 24, 13, "#e58ab0"]]) forma(mota_(x + a, y + b, r, 10, 0.6), col, { curva: true, w: 1.8 }); texto("PANGEA", x + 2, y + 2, 13, TINTA); });
  // El sismógrafo
  g.cosa(-150, 110, (x, y) => { sombra(x, y, 46, 12); caja(x, y + 4, 60, 34, 12, "#8a6040", { piedra: 0 }); cilindro(x + 8, y - 12, 15, 40, "#fdf6e3"); const p = []; for (let i = 0; i < 18; i++) p.push([x - 6 + i * 1.6, y - 30 + (i % 2 ? -1 : 1) * (i > 6 && i < 13 ? 11 : 3)]); linea(p, { w: 1.4, col: "#cf4a2f", paso: 3 }); linea([[x - 34, y - 8], [x - 34, y - 66], [x - 6, y - 34]], { w: 3 }); ovalo(x - 34, y - 66, 5, 5, "#f0c53a", { w: 1.5 }); });
  g.quien(-110, 132, "apunta", { ropa: "bata" }); g.quien(90, 150, "sentado", { prop: "libro" }); g.quien(240, 60, "corre", {});
  g.cartel(-20, 186); g.pl(roca, [-210, 60, 1], [-190, 80, 0.6], [260, 90, 0.8]);
  g.sabio(150, 190, "Alfred Wegener", "Vio que los continentes encajan como un puzle y propuso la deriva continental. Le creyeron cuando ya había muerto.", { hs: "corto", ropa: "abrigo", cam: "#4f7f94", gorro: "lana", gc: "#8a6a4a" }); g.sabio(230, 160, "Marie Tharp", "Dibujó el fondo del océano y descubrió el valle de la dorsal: allí se separan las placas.", { hs: "melena", ropa: "falda", cam: "#8f4aa0", pelo: "#7a3f22", prop: "tabla" });
  g.sabio(-190, 130, "Charles Richter", "Inventó la escala que mide la energía de los terremotos: cada grado libera unas 32 veces más.", { hs: "raya", ropa: "abrigo", gafas: 1, cam: "#7a7f88" });
  g.dice(-10, -20, 70, "La falla", "El terreno se rompe y un lado se mueve respecto al otro. La casa pillada en medio ya no es una casa: son dos."); g.dice(170, 120, 60, "Pangea", "Hace 250 millones de años había un solo continente. Se rompió, y los trozos se siguen moviendo a la velocidad a la que crecen las uñas."); g.dice(-150, 70, 45, "El sismógrafo", "El tambor se mueve con el suelo y la aguja se queda quieta: así se dibuja el terremoto.");
});

// ═══ RIESGOS ═══
barrio("riesgos", 4130, 470, "Riesgos geológicos", "3º y 4º ESO · 2º Bach Geología", (g) => {
  // La presa
  g.cosa(50, -40, (x, y) => { const p = []; const N = 10; for (let i = 0; i <= N; i++) { const t = i / N; p.push([x - 130 + t * 210, y - 60 + t * 96 - Math.sin(t * 3.14) * -26]); } forma(p.concat(p.slice().reverse().map(([a, b]) => [a + 4, b - 92])), "#d5cfc4", { w: 2.8 }); forma(p.map(([a, b]) => [a + 4, b - 92]).concat(p.slice().reverse().map(([a, b]) => [a + 22, b - 103])), "#e9e4da"); for (let i = 1; i < N; i++) linea([p[i], [p[i][0] + 4, p[i][1] - 90]], { w: 1.3, col: "rgba(43,33,28,.5)" }); for (const i of [3, 5, 7]) { const [a, b] = p[i]; forma([[a - 7, b - 56], [a + 9, b - 52], [a + 8, b - 34], [a - 8, b - 38]], "#4f93b8", { w: 1.6 }); forma([[a - 5, b - 44], [a + 6, b - 42], [a + 12, b + 14], [a - 12, b + 8]], "#bfe6f5", { w: 1.6 }); for (const k of [-4, 2]) linea([[a + k, b - 34], [a + k, b + 4]], { w: 1.4, col: "#5fb0dc" }); } for (const i of [2, 6, 9]) quien(p[i][0] + 14, p[i][1] - 94, {}, { e: 0.62, pose: i === 6 ? "saluda" : "anda" }); });
  // El talud, con su malla
  g.cosa(-150, 40, (x, y) => { montana(x, y, 170, 150, "#a08f7c"); for (let i = 0; i < 8; i++) { linea([[x - 66 + i * 12, y - 10], [x - 26 + i * 8, y - 92]], { w: 1.1, col: "#f0f0ea" }); linea([[x - 70 + i * 4, y - 12 - i * 11], [x + 18 + i * 3, y - 6 - i * 11]], { w: 1.1, col: "#f0f0ea" }); } for (const [a, b, e] of [[60, -4, 0.8], [84, 10, 0.6], [44, 12, 0.5]]) roca(x + a, y + b, e); });
  g.cosa(-40, 60, (x, y) => { linea([[x, y], [x, y - 40]], { w: 4, col: "#7a7f88" }); forma([[x, y - 78], [x + 24, y - 40], [x - 24, y - 40]], "#fdf6e3", { tinta: "#cf4a2f", w: 6 }); roca(x + 3, y - 46, 0.4); });
  // Bomberos
  g.casa(200, 130, { tip: "plano", A: 104, B: 84, H: 74, muro: "#cf5a45", letrero: "BOMBEROS", lv: 50, cl: "#fdf6e3", ctl: "#b0301f", puerta: "d" });
  g.cosa(130, 210, (x, y) => { sombra(x, y, 60, 14); caja(x + 24, y, 92, 34, 34, "#d8432f", { z: 7, piedra: 0 }); forma([[x + 4, y - 22], [x + 4, y - 40], [x + 20, y - 49], [x + 20, y - 32]], "#a5d3ea", { w: 1.6 }); for (const [a, b] of [[-34, -32], [8, -9], [34, -8]]) { ovalo(x + a, y + b, 10, 11, "#3a3436"); ovalo(x + a, y + b, 4, 4.5, "#cfd2d6", { w: 1.2 }); } linea([[x - 60, y - 70], [x + 20, y - 34]], { w: 4, col: "#cfd2d6" }); linea([[x - 52, y - 76], [x + 26, y - 40]], { w: 4, col: "#cfd2d6" }); });
  for (const [a, b, p] of [[210, 210, "corre"], [50, 226, "apunta"]]) g.quien(a, b, p, { ropa: "abrigo", cam: "#3a3f55", gorro: "casco", gc: "#cf4a2f" });
  // La regla de las inundaciones y el cartel de la zona inundable
  g.cosa(-200, 130, (x, y) => { forma([[x - 8, y], [x - 8, y - 92], [x + 8, y - 92], [x + 8, y]], "#fdf6e3"); for (let i = 0; i < 9; i++) linea([[x - 8, y - 8 - i * 10], [x + (i % 2 ? 0 : 6), y - 8 - i * 10]], { w: 1.6, col: i > 5 ? "#cf4a2f" : TINTA }); rotulo(x + 2, y - 94, "1982", { col: "#cfe9f5" }); rotulo(x + 2, y - 58, "2019", { col: "#cfe9f5" }); });
  g.quien(-150, 140, "arriba", { mochila: "#f0c53a" }); g.pl(pino, [-260, 90, 0.9], [-290, 130, 1.1], [-230, 60, 0.8]);
  g.cartel(60, 262);
  g.dice(10, -60, 80, "La presa", "Guarda el agua y frena las crecidas. Pero lo que más salva no es el muro, sino no construir donde el río se desborda."); g.dice(-150, -20, 70, "El deslizamiento", "Llueve, el agua empapa el terreno y la ladera se viene abajo. La malla y los árboles la sujetan."); g.dice(-200, 90, 45, "Hasta aquí llegó", "Riesgo = peligro × exposición × vulnerabilidad. Las marcas de otras inundaciones ayudan a no olvidarlo.");
});

// ═══ UNIVERSO ═══
barrio("universo", 4590, 480, "Universo", "4º ESO · Ciencias Generales", (g) => {
  g.cosa(-20, 20, (x, y) => { sombra(x + 10, y + 8, 120, 34); cilindro(x, y, 88, 74, "#f0e8cf", { piedra: 0.6 }); const N = 5; for (let i = 0; i < N; i++) { const t = Math.PI * (0.18 + 0.64 * i / (N - 1)), a = x + Math.cos(t) * 88, b = y + Math.sin(t) * 49 - 24; if (i === 2) { forma([[a - 15, b + 26], [a - 15, b - 12], [a, b - 24], [a + 15, b - 12], [a + 15, b + 26]], "#4f5f9a"); } else forma([[a - 9, b], [a - 9, b - 26], [a + 9, b - 26], [a + 9, b]], "#93c6e2", { w: 1.8 }); } cupula(x, y - 74, 90, 92, "#7f93c9", { lin: 1 }); forma([[x + 4, y - 118], [x + 40, y - 150], [x + 64, y - 128], [x + 30, y - 94]], "#2f3450"); forma([[x + 20, y - 112], [x + 92, y - 178], [x + 108, y - 160], [x + 38, y - 96]], "#e9e4da"); ovalo(x + 100, y - 169, 9, 12, "#93c6e2", { w: 1.8 }); estrella(x - 40, y - 120, 9); estrella(x - 58, y - 92, 6); texto("OBSERVATORIO", x, y - 62, 14, "#3a2f55"); });
  // El sistema solar, en postes
  [[-250, -60, 34, "#f9c53a", {}, 60], [-196, 20, 9, "#b5a08a", { cr: 1 }, 40], [-170, 60, 13, "#e0b26a", {}, 46], [-136, 96, 15, "#54aede", { tierra: 1 }, 50], [-92, 120, 11, "#d0602f", { cr: 1 }, 42], [-30, 140, 27, "#d9b48a", { bandas: 1 }, 56], [48, 130, 21, "#e3cf95", { anillo: 1 }, 56], [110, 100, 16, "#9fd6dd", {}, 48], [160, 60, 16, "#5a7fd0", {}, 48]].forEach(([a, b, r, col, o, h], i) => g.cosa(a, b, (x, y) => { sombra(x, y, r * 0.8, r * 0.28); linea([[x, y], [x, y - h]], { w: 3.4, col: "#7a7f88" }); if (!i) for (let k = 0; k < 12; k++) linea([[x + Math.cos(k * 0.524) * 39, y - h + Math.sin(k * 0.524) * 39], [x + Math.cos(k * 0.524) * 50, y - h + Math.sin(k * 0.524) * 50]], { w: 3.4, col: "#e0863a" }); planeta(x, y - h, r, col, o); }));
  // El cohete
  g.cosa(150, -80, (x, y) => { sombra(x, y, 44, 14); for (const k of [-1, 1]) forma([[x + k * 20, y - 60], [x + k * 46, y - 18], [x + k * 44, y], [x + k * 18, y - 22]], "#cf4a2f"); forma([[x - 22, y - 12], [x - 28, y - 80], [x - 20, y - 138], [x, y - 178], [x + 20, y - 138], [x + 28, y - 80], [x + 22, y - 12]], "#f6efe2", { curva: true, luz: 1.4 }); forma([[x - 19, y - 140], [x - 10, y - 162], [x, y - 178], [x + 10, y - 162], [x + 19, y - 140]], "#cf4a2f"); ovalo(x, y - 104, 12, 12, "#93c6e2"); ovalo(x, y - 64, 8, 8, "#93c6e2", { w: 1.7 }); forma([[x - 5, y - 50], [x - 5, y], [x + 5, y], [x + 5, y - 50]], "#cf4a2f"); });
  g.cosa(80, -20, (x, y) => { sombra(x, y, 16, 6); quien(x, y, { ropa: "peto", cam: "#f0f0f0", pan: "#e4e6ea", hs: "corto" }, { pose: "saluda" }); if (!caja_) { c.globalAlpha = 0.55; ovalo(x + 1, y - 50, 17, 17, "#d7eef7"); c.globalAlpha = 1; } arco(x + 1, y - 50, 17, 17, 0, 6.28, { w: 2 }); });
  g.quien(-210, 130, "apunta", { prop: "prismaticos" }); g.quien(-60, 60, "lee", {}); g.quien(20, 180, "arriba", {}); g.quien(190, 110, "anda", { ropa: "bata" }); g.quien(-230, 60, "sentado", { prop: "libro", hs: "melena" });
  g.pl(arbol, [-300, 40, 0.8], [230, 20, 1], [240, 170, 0.9]); g.cartel(60, 222);
  g.dice(-20, -60, 90, "El observatorio", "Mirar lejos es mirar al pasado: la luz de las estrellas que ves salió de ellas hace años, o siglos."); g.dice(-136, 46, 30, "La Tierra", "A 150 millones de kilómetros del Sol: ni tanto calor que hierva el agua, ni tanto frío que se hiele."); g.dice(-250, -110, 45, "El Sol", "Una estrella mediana. Dentro cabrían 1.300.000 Tierras."); g.dice(150, -160, 60, "El cohete", "Para escapar de la Tierra hay que ir a 11 kilómetros por segundo.");
});

// ═══ RECURSOS ═══
barrio("recursos", 3760, 930, "Recursos y energía", "2º Bach Geología y CC. Ambientales", (g) => {
  g.cosa(-90, -20, (x, y) => { montana(x - 10, y, 240, 170, "#a08f7c"); forma([[x - 40, y + 6], [x - 40, y - 46], [x - 20, y - 64], [x + 8, y - 64], [x + 26, y - 46], [x + 26, y + 10]], "#2f2629"); for (const k of [-42, 28]) forma([[x + k - 6, y + 8], [x + k - 6, y - 54], [x + k + 6, y - 54], [x + k + 6, y + 8]], MADERA); forma([[x - 56, y - 52], [x + 42, y - 52], [x + 42, y - 66], [x - 56, y - 66]], MADERA); rotulo(x - 7, y - 72, "MINA"); });
  g.cosa(-70, 60, (x, y) => { for (const k of [0, 16]) linea([[x - 24 + k, y - 70], [x - 6 + k * 1.2, y - 20], [x + 40 + k, y + 20]], { w: 2.4, curva: true, col: "#5a5658" }); sombra(x + 10, y, 30, 8); forma([[x - 22, y - 34], [x + 30, y - 30], [x + 22, y - 4], [x - 14, y - 8]], "#8a8f98"); for (let i = 0; i < 7; i++) ovalo(x - 14 + i * 6, y - 36 + entre(-3, 3), 6, 5, uno(["#3a3436", "#c98f3a", "#5a4f55"]), { w: 1.3 }); for (const a of [-8, 18]) ovalo(x + a, y - 3, 6, 6, "#4a4548"); });
  g.quien(-20, 70, "empuja", { gorro: "casco", gc: "#f0c53a", ropa: "peto" }, { izq: 1 }); g.quien(-160, 40, "trabaja", { gorro: "casco", gc: "#f0c53a", ropa: "peto" });
  // Molinos, placas y petróleo
  for (const [a, b, e] of [[90, -60, 1], [170, -20, 1.15], [235, -80, 0.9]]) g.cosa(a, b, (x, y) => { sombra(x, y, 20, 6); forma([[x - 6 * e, y], [x - 3 * e, y - 130 * e], [x + 3 * e, y - 130 * e], [x + 6 * e, y]], "#f6f2ea"); const f = R() * 2; for (let i = 0; i < 3; i++) { const t = f + i * 2.094, dx = Math.cos(t), dy = Math.sin(t); forma([[x - dy * 3, y - 130 * e + dx * 3], [x + dx * 24 * e - dy * 7 * e, y - 130 * e + dy * 24 * e + dx * 7 * e], [x + dx * 62 * e, y - 130 * e + dy * 62 * e], [x + dy * 3, y - 130 * e - dx * 3]], "#fbf8f1", { w: 1.8 }); } ovalo(x, y - 130 * e, 5, 5, "#cf4a2f", { w: 1.6 }); });
  for (const [a, b] of [[60, 80], [112, 110], [130, 60]]) g.cosa(a, b, (x, y) => { sombra(x, y, 34, 10); linea([[x, y], [x, y - 20]], { w: 4 }); forma([[x - 36, y - 18], [x + 6, y + 2], [x + 32, y - 30], [x - 10, y - 50]], "#3f5f9a"); for (const t of [0.33, 0.66]) { linea([[x - 36 + 42 * t, y - 18 + 20 * t], [x - 10 + 42 * t, y - 50 + 20 * t]], { w: 1.2, col: "#cfe0f5" }); linea([[x - 36 + 26 * t, y - 18 - 32 * t], [x + 6 + 26 * t, y + 2 - 32 * t]], { w: 1.2, col: "#cfe0f5" }); } });
  g.cosa(210, 100, (x, y) => { sombra(x, y, 50, 14); forma([[x - 20, y], [x, y - 62], [x + 8, y - 62], [x + 26, y]], "#5a5658"); forma([[x - 56, y - 84], [x + 44, y - 46], [x + 40, y - 36], [x - 58, y - 72]], "#e0863a"); forma([[x - 66, y - 92], [x - 46, y - 88], [x - 50, y - 60], [x - 70, y - 64]], "#e0863a"); linea([[x - 62, y - 62], [x - 62, y]], { w: 2.4 }); forma([[x + 34, y - 50], [x + 52, y - 42], [x + 50, y - 14], [x + 32, y - 20]], "#5a5658"); cilindro(x - 62, y, 9, 10, "#5a5658"); });
  g.pl(barril, [150, 140, "#3a3436"], [172, 150, "#3a3436"], [160, 160, "#cf4a2f"]); g.quien(10, 130, "lee", { gorro: "casco", gc: "#6aa544", prop: "tabla" }); g.quien(90, 150, "saluda", {});
  g.cartel(-240, 110);
  g.dice(-90, -50, 70, "La mina", "Todo lo metálico salió de una. Un móvil lleva más de 30 minerales distintos."); g.dice(160, -130, 70, "Los aerogeneradores", "Energía renovable: el viento no se gasta. El petróleo de aquí al lado tardó millones de años en formarse."); g.dice(210, 60, 50, "El petróleo", "Restos de plancton enterrados y cocidos a fuego lento. Se gasta un millón de veces más deprisa de lo que se forma.");
});

// ═══ RELIEVE: el desierto ═══
barrio("externos", 4440, 960, "Relieve y agentes externos", "3º y 4º ESO · 2º Bach Geología", (g) => {
  g.cosa(-150, -10, (x, y) => { sombra(x, y, 60, 18); forma([[x - 26, y + 4], [x - 16, y - 60], [x - 70, y - 84], [x - 78, y - 120], [x - 30, y - 142], [x + 46, y - 138], [x + 78, y - 112], [x + 62, y - 82], [x + 18, y - 60], [x + 30, y + 4]], "#c98658", { curva: true, w: 2.6 }); for (let i = 0; i < 4; i++) linea([[x - 70 + i * 4, y - 112 + i * 10], [x + 66 - i * 4, y - 108 + i * 8]], { w: 1.5, col: "rgba(90,45,25,.6)", curva: true }); quien(x + 4, y - 138, {}, { pose: "sentado", e: 0.8 }); });
  g.cosa(60, -70, (x, y) => { // un arco natural
    sombra(x, y, 110, 24); forma([[x - 112, y], [x - 108, y - 90], [x - 70, y - 144], [x, y - 158], [x + 72, y - 140], [x + 110, y - 84], [x + 116, y + 2], [x + 58, y + 4], [x + 52, y - 54], [x + 24, y - 84], [x - 12, y - 88], [x - 44, y - 62], [x - 52, y + 4]], "#d39662", { curva: true, w: 2.6 }); for (const k of [-100, -84, 64, 82, 98]) for (let i = 0; i < 4; i++) linea([[x + k, y - 14 - i * 22], [x + k + 14, y - 13 - i * 22]], { w: 1.2, col: "rgba(90,45,25,.6)" }); });
  g.cosa(200, 10, (x, y) => { for (const [a, b, h, w] of [[-40, 0, 120, 24], [0, 14, 150, 28], [38, 0, 100, 22]]) { forma([[x + a - w, y + b], [x + a - w * 0.5, y + b - h * 0.8], [x + a + w * 0.5, y + b - h * 0.8], [x + a + w, y + b]], "#dcae78"); for (let i = 1; i < 5; i++) linea([[x + a - w * (1 - i * 0.1) + 3, y + b - h * 0.16 * i], [x + a + w * (1 - i * 0.1) - 3, y + b - h * 0.16 * i]], { w: 1.2, col: "rgba(90,45,25,.55)" }); forma([[x + a - w * 0.9, y + b - h * 0.8], [x + a - w * 0.6, y + b - h], [x + a + w * 0.7, y + b - h * 1.02], [x + a + w * 0.95, y + b - h * 0.78]], "#8d6a55"); } });
  for (const [a, b, w] of [[-60, 90, 110], [110, 130, 130], [-190, 130, 90]]) g.cosa(a, b, (x, y) => { forma([[x - w, y], [x - w * 0.4, y - w * 0.24], [x, y - w * 0.36], [x + w * 0.5, y - w * 0.16], [x + w, y], [x, y + w * 0.1]], "#e9cf8f", { curva: true, w: 2 }); linea([[x, y - w * 0.35], [x + w * 0.1, y - w * 0.16], [x - w * 0.1, y + w * 0.08]], { w: 1.4, curva: true }); for (let i = 0; i < 4; i++) arco(x + w * 0.4, y - 4 - i * 5, w * 0.3, 4, 0.2, 2.9, { w: 1, col: "rgba(120,80,30,.5)" }); });
  g.pl(cactus, [-230, 40, 0.9], [140, 80, 0.8], [250, 110, 1], [0, 30, 0.6]);
  g.cosa(-40, 50, (x, y) => { // el camello
    sombra(x, y, 40, 10); for (const a of [-22, -14, 14, 22]) pata(x + a, y, 34, "#d3a561", 5); forma([[x - 34, y - 48], [x - 22, y - 56], [x - 12, y - 84], [x - 2, y - 58], [x + 10, y - 86], [x + 20, y - 58], [x + 32, y - 48], [x + 28, y - 30], [x - 28, y - 30]], "#d9b06c", { curva: true }); forma([[x + 22, y - 44], [x + 40, y - 48], [x + 46, y - 84], [x + 66, y - 84], [x + 68, y - 72], [x + 56, y - 70], [x + 50, y - 34], [x + 30, y - 30]], "#d9b06c", { curva: true }); ojo(x + 56, y - 78); arco(x - 2, y - 46, 6, 6, 0, 6, { w: 0 }); quien(x + 3, y - 46, { gorro: "explorador", ropa: "camiseta" }, { pose: "sentado", e: 0.85, suelta: 1 }); });
  g.quien(-110, 60, "saluda", { gorro: "explorador", prop: "prismaticos" }); g.quien(60, 60, "anda", { bufanda: "#cf4a2f", gorro: "paja" }); g.quien(90, 72, "apunta", { gorro: "explorador" }); g.quien(160, 160, "sentado", {});
  g.cartel(-60, 186);
  g.dice(-150, -90, 70, "La seta de piedra", "El viento lanza arena, pero la arena pesa y no sube mucho: por eso desgasta sobre todo el pie."); g.dice(60, -120, 80, "El arco", "Agua que se cuela, se hiela y empuja; viento que lija… La roca blanda cae y la dura se queda."); g.dice(200, -70, 60, "Chimeneas de hadas", "Una roca dura hace de sombrero y protege de la lluvia el barro que tiene debajo."); g.dice(-60, 80, 60, "La duna", "Avanza: el viento sube los granos por el lado suave y los deja caer por el empinado.");
});

// ═══ ATMÓSFERA ═══
barrio("atmosfera", 1180, 860, "Atmósfera y clima", "1º ESO · 2º Bach Geología", (g) => {
  g.casa(-60, -10, { tip: "plano", A: 110, B: 96, H: 112, muro: "#dfe6e9", letrero: "EL TIEMPO", lv: 80, azotea: (m, H) => { const q = m.p(50, 50, H); linea([q, [q[0], q[1] - 60]], { w: 3.4 }); linea([[q[0] - 20, q[1] - 50], [q[0] + 20, q[1] - 50]], { w: 3 }); forma([[q[0] - 14, q[1] - 62], [q[0] + 4, q[1] - 74], [q[0] + 18, q[1] - 66], [q[0] + 4, q[1] - 58]], "#cf4a2f", { w: 1.8 }); const s = m.p(80, 30, H); ovalo(s[0], s[1] - 24, 20, 14, "#f0ece2"); linea([[s[0], s[1]], [s[0], s[1] - 24]], { w: 4 }); } });
  g.cosa(50, 0, (x, y) => globoAire(x, y - 230, 1.15, ["#cf4a2f", "#f3ecdf"]));
  g.cosa(-210, -40, (x, y) => { nube(x, y - 150, 1.1, "#9fa6b5"); for (let i = 0; i < 14; i++) { const a = x + entre(-44, 44), b = y - entre(30, 138); linea([[a, b], [a - 3, b + 11]], { w: 2, col: "#4f93b8" }); } quien(x, y + 6, { ropa: "abrigo", cam: "#f0c53a", gorro: "lana", gc: "#f0c53a", serio: 1 }, {}); ovalo(x, y + 10, 26, 7, "#8fc1d9", { w: 1.6 }); });
  g.quien(-160, 20, "saluda", { prop: "helado", gorro: "paja" });
  g.cosa(180, 90, (x, y) => { // garita meteorológica
    for (const k of [-16, 16]) linea([[x + k, y], [x + k * 0.8, y - 30]], { w: 3.6 }); caja(x, y - 24, 34, 30, 34, "#fbf8f1", { piedra: 0 }); for (let i = 0; i < 5; i++) { linea([[x - 28, y - 46 + i * 6 + 0], [x - 2, y - 31 + i * 6]], { w: 1.2 }); } });
  g.cosa(30, 100, (x, y) => { sombra(x, y, 28, 8); cilindro(x, y, 12, 46, "#e6f3f8"); cilindro(x, y, 12, 22, "#5fb0dc", { techo: "#8fc9e6" }); linea([[x - 16, y - 46], [x + 16, y - 46]], { w: 3 }); rotulo(x, y - 52, "40 l/m²"); });
  g.cosa(-70, 110, (x, y) => { linea([[x, y], [x, y - 96]], { w: 4, col: "#7a7f88" }); ovalo(x + 6, y - 92, 7, 12, "#cf4a2f"); forma([[x + 6, y - 104], [x + 34, y - 98], [x + 56, y - 92], [x + 34, y - 86], [x + 6, y - 80]], "#cf4a2f"); forma([[x + 20, y - 101], [x + 34, y - 98], [x + 34, y - 86], [x + 20, y - 83]], "#fbf8f1", { w: 1.5 }); });
  g.quien(140, 120, "apunta", { ropa: "bata", prop: "tabla" }); g.quien(0, 130, "lee", {}); g.quien(230, 120, "arriba", { prop: "globo" }); g.pl(arbol, [-260, 60, 0.9], [270, 60, 1]); g.cartel(-160, 160);
  g.dice(50, -330, 80, "El globo sonda", "A 10 kilómetros de altura acaba la troposfera, la capa donde pasa todo el tiempo que hace."); g.dice(-210, -130, 60, "La nube", "No es vapor: son gotitas de agua o cristales de hielo tan pequeños que flotan."); g.dice(30, 60, 40, "El pluviómetro", "Un litro por metro cuadrado es lo mismo que un milímetro de altura de agua."); g.dice(-70, 30, 45, "¿Tiempo o clima?", "El tiempo es lo que hace hoy. El clima, lo que suele hacer: se mira en 30 años.");
});
