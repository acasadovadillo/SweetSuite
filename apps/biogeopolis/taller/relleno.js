/*
 * Biogeópolis — El relleno: donde los barrios dejan sitio, manzanas de casas
 * con sus calles, árboles, vecinos y alguna broma escondida.
 */
"use strict";
(() => {
  const r = azar(2029), en = (a, b) => a + r() * (b - a), un = (l) => l[Math.floor(r() * l.length)];
  // ── Lo que ya está puesto ──
  const CEL = 100, M = new Map();
  const mete = (b, t) => { const o = { b, t }; for (let i = Math.floor(b[0] / CEL); i <= b[2] / CEL; i++) for (let j = Math.floor(b[1] / CEL); j <= b[3] / CEL; j++) { const k = i + "," + j; (M.get(k) || M.set(k, []).get(k)).push(o); } };
  const choca = (b, f) => { for (let i = Math.floor(b[0] / CEL); i <= b[2] / CEL; i++) for (let j = Math.floor(b[1] / CEL); j <= b[3] / CEL; j++) for (const o of M.get(i + "," + j) || []) if (f(o.t) && o.b[0] < b[2] && o.b[2] > b[0] && o.b[1] < b[3] && o.b[3] > b[1]) return true; return false; };
  COSAS.forEach((o) => { midePieza(o); mete([o.b[0] + 12, o.b[1] + 12, o.b[2] - 12, o.b[3] - 8], "barrio"); });
  SABIOS.forEach((s) => mete([s.x - 22, s.y - 68, s.x + 22, s.y + 8], "barrio"));
  const dentro = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [e, f] = p[j]; if ((b > y) !== (f > y) && x < (e - a) * (y - b) / (f - b) + a) d = !d; } return d; };
  const agua_ = (x, y) => AGUAS.some((p) => dentro(p, x, y));
  const seco = (x, y, m) => { for (let i = 0; i < 8; i++) if (agua_(x + Math.cos(i * 0.785) * m, y + Math.sin(i * 0.785) * m * 0.7)) return false; return !agua_(x, y); };
  const zonaDe = (x, y) => { let z = "calle"; for (const o of ZONAS) if (dentro(o.pts, x, y)) z = o.tipo; return z; };
  const cosa = (y, f) => pon(y, f);

  // ── Manzanas de casas: una trama con calles ──
  const LET = ["PANADERÍA", "LIBROS", "CINE", "BICIS", "CAFÉ", "FLORES", "MÚSICA", "JUGUETES", "HELADOS", "CORREOS", "ZAPATOS", "PIZZA", "BIBLIOTECA", "PELUQUERÍA", "FÓSILES", "TEATRO", "SASTRE", "ÓPTICA"];
  let nl = 0; const P = 112, sitios = [];
  for (let i = -8; i < 80; i++) for (let j = -46; j < 46; j++) {
    if (((i % 3) + 3) % 3 === 2 || ((j % 4) + 4) % 4 === 3) continue;
    const x = (i - j) * P * CX + en(-5, 5), y = (i + j) * P * CY + en(-5, 5); if (x < X0 + 40 || x > X1 - 40 || y < 120 || y > H - 10) continue; sitios.push([x, y]);
  }
  const edifica = (lista, ch) => { let n = 0; for (const [x, y] of lista) {
    const z = zonaDe(x, y - 45); if (!["calle", "plaza", "losas"].includes(z)) continue;
    const A = ch ? en(62, 76) : en(76, 100), B = ch ? en(60, 74) : en(72, 96), Hc = ch ? un([50, 62, 74]) : un([64, 78, 92, 104, 120, 138]), rh = en(40, 64), tip = un(["a", "a", "b", "b", "b", "pico", "plano"]);
    const caj = [x - A * CX - 4, y - Hc - (tip === "plano" ? 14 : rh) - (A + B) * 0.4, x + B * CX + 4, y + 8];
    if (choca(caj, (t) => t === "barrio" || (ch && t === "casa"))) continue; if (ch && choca([x - A * CX - 14, y - (A + B) * 0.5 - 14, x + B * CX + 14, y + 14], () => true)) continue;
    if (![[0, 4], [-A * CX - 26, -A * 0.5], [B * CX + 26, -B * 0.5], [0, -(A + B) * 0.5 - 20], [-40, -20], [40, -20]].every(([a, b]) => seco(x + a, y + b, 24))) continue;
    if (r() < 0.1) continue;
    mete([x - A * CX, y - (A + B) * 0.5, x + B * CX, y + 4], "casa"); mete(caj, "silueta");
    const o = { A, B, H: Hc, rh: tip === "pico" ? rh + 20 : rh, tip };
    const q = r(); if (q < 0.3) o.tienda = un(["i", "d"]); if (q < 0.17) { o.letrero = LET[nl++ % LET.length]; o.lado = un(["i", "d"]); o.cl = un(["#b0713f", "#4f6f94", "#8f4a55", "#5d7a48"]); } else if (q > 0.86) o.hiedra = 0.35; else if (q > 0.76) o.zoc = "#b9a08a"; else if (q > 0.7) o.arcos = 1; o.puerta = un(["i", "d"]);
    if (tip === "plano") o.azotea = un([null, (m, h) => { const a = m.p(30, 30, h); arbol(a[0], a[1], 0.5); const b = m.p(60, 60, h); mata(b[0], b[1], 0.6, { flor: "#e0574f" }); }, (m, h) => { const a = m.p(A * 0.3, B * 0.5, h), b = m.p(A * 0.8, B * 0.5, h); for (const k of [a, b]) linea([k, [k[0], k[1] - 40]], { w: 2.4 }); linea([[a[0], a[1] - 38], [b[0], b[1] - 36]], { w: 1.4 }); for (let i = 1; i < 5; i++) { const t = i / 5, X = a[0] + (b[0] - a[0]) * t, Y = a[1] - 38 + (b[1] + 2 - a[1]) * t; forma([[X - 5, Y], [X + 5, Y + 2], [X + 6, Y + 18], [X - 5, Y + 17]], uno(["#cf4a2f", "#f0c53a", "#4f93b8", "#fdf6e3"]), { w: 1.3 }); } }, (m, h) => { const a = m.p(40, 44, h); quien(a[0], a[1], { prop: "prismaticos" }, { pose: "apunta", e: 0.85 }); }]);
    cosa(y, () => casa(x, y, o));
    // A la puerta: una maceta, un barril, un vecino
    for (const s of [[-A * 0.55, -A * 0.16 + 10], [B * 0.6, -B * 0.18 + 12]]) if (r() < 0.5) { const X = x + s[0], Y = y + s[1] + 4, f = un([barril, (a, b) => mata(a, b, 0.5, { flor: uno(["#e0574f", "#f0c53a", "#e58ab0"]) }), (a, b) => cajon(a, b), farola]); const caja2 = [X - 14, Y - 26, X + 14, Y + 4]; if (!choca(caja2, (t) => t === "casa" || t === "barrio") && seco(X, Y, 14)) { mete(caja2, "cosa"); cosa(Y, () => f(X, Y)); } }
    if (ch && ++n >= 66) return;
  } };
  edifica(sitios.sort((a, b) => a[1] - b[1]));
  edifica(Array.from({ length: 3400 }, () => [en(X0 + 60, X1 - 60), en(150, H - 12)]), 1);

  // ── Árboles, matas y piedras ──
  for (let n = 0; n < 3700; n++) {
    const x = en(X0 + 10, X1 - 10), y = en(60, H - 8), z = zonaDe(x, y), verde = z === "hierba" || z === "bosque"; if (z === "arena" || z === "lava") continue; if (!verde && r() < 0.55) continue;
    const e = z === "nieve" ? en(0.7, 1) : en(0.75, verde ? 1.2 : 1), alto = 100 * e, an = 40 * e, b = [x - an, y - alto, x + an, y + 6], pie = [x - 30 * e, y - 26, x + 30 * e, y + 14];
    if (choca(b, (t) => t === "barrio") || choca(pie, (t) => t !== "silueta") || choca(b, (t) => t === "arbol") || !seco(x, y, 26)) continue;
    mete(pie, "arbol"); const q = r(); cosa(y, () => z === "nieve" || (z === "bosque" ? q < 0.4 : q < 0.12) ? pino(x, y, e) : q > 0.86 ? cipres(x, y, e * 0.95) : arbol(x, y, e, q > 0.72 ? { fruta: "#e0574f" } : {}));
  }
  for (let n = 0; n < 1300; n++) {
    const x = en(X0 + 10, X1 - 10), y = en(40, H - 6), z = zonaDe(x, y), b = [x - 24, y - 34, x + 24, y + 8]; if (z === "arena" && x < 1500) continue; if (choca(b, (t) => t !== "silueta") || choca([x - 8, y - 12, x + 8, y + 2], (t) => t === "silueta" && r() < 0.8) || !seco(x, y, 18)) continue;
    if (r() < 0.62) continue; mete(b, "cosa"); const q = r(); cosa(y, () => z === "arena" ? cactus(x, y, 0.6) : z === "lava" || z === "roca" || z === "nieve" || q < 0.16 ? roca(x, y, 0.4 + q * 2) : q < 0.6 ? mata(x, y, 0.5 + q * 0.5, { flor: ["#e0574f", "#f0c53a", "#e58ab0", "#fff", null, null][Math.floor(q * 60) % 6] }) : q < 0.8 ? farola(x, y) : q < 0.9 ? barril(x, y) : cajon(x, y));
  }

  // ── Vecinos y escenas de calle ──
  const hueco = (x, y, a, h) => { const b = [x - a, y - h, x + a, y + 8]; return !choca([x - a, y - 24, x + a, y + 8], (t) => t !== "silueta") && !choca(b, (t) => t === "barrio" || t === "gente") && seco(x, y, a * 0.6 + 12) && x > X0 + 30 && x < X1 - 30 && y > 80 && y < H - 12; };
  const toma = (x, y, a, h) => mete([x - a, y - h, x + a, y + 8], "gente");
  const escena = (a, h, n, f) => { let k = 0; for (let t = 0; t < 800 && k < n; t++) { const x = en(X0 + 60, X1 - 60), y = en(120, H - 30); if (zonaDe(x, y) === "nieve" || !hueco(x, y, a, h)) continue; toma(x, y, a, h); cosa(y, () => f(x, y)); k++; } };
  escena(70, 80, 10, (x, y) => { quien(x - 40, y, { ropa: "rayas" }, { pose: "corre" }); ovalo(x, y - 8, 8, 8, "#fdfaf2", { w: 1.8 }); ovalo(x, y - 8, 2.6, 2.6, "#3a3436", { w: 0 }); quien(x + 42, y + 3, {}, { pose: "anda", izq: 1 }); });
  escena(60, 80, 9, (x, y) => { banco(x, y - 4); quien(x - 12, y + 3, { prop: "libro" }, { pose: "sentado" }); BICHO.perro(x + 44, y + 6); });
  escena(60, 84, 8, (x, y) => { mesa(x, y, (a, b) => { ovalo(a - 8, b, 6, 4, "#fdf6e3", { w: 1.3 }); ovalo(a + 8, b + 2, 6, 4, "#fdf6e3", { w: 1.3 }); }); quien(x - 42, y + 5, {}, { pose: "sentado" }); quien(x + 42, y + 5, {}, { pose: "sentado", izq: 1 }); });
  escena(56, 90, 6, (x, y) => { forma([[x - 8, y], [x - 20, y - 62], [x + 18, y - 64], [x + 10, y]], MADERA, { w: 1.8 }); forma([[x - 24, y - 24], [x + 20, y - 28], [x + 22, y - 70], [x - 22, y - 68]], "#fdf6e3"); forma([[x - 18, y - 32], [x - 4, y - 52], [x + 4, y - 42], [x + 14, y - 58], [x + 17, y - 34]], "#7cb350", { w: 1.3 }); ovalo(x - 10, y - 60, 5, 5, "#f0c53a", { w: 1.2 }); quien(x - 46, y + 5, { gorro: "boina", gc: "#cf4a2f", barba: 1 }, { pose: "apunta" }); });
  escena(50, 84, 7, (x, y) => { // la banda
    quien(x - 18, y, { gorro: "paja" }, { pose: "trabaja" }); forma([[x - 12, y - 32], [x + 2, y - 40], [x + 6, y - 28], [x - 4, y - 20]], "#b5713f", { curva: true, w: 1.7 }); linea([[x + 2, y - 34], [x + 24, y - 48]], { w: 3 }); for (const [a, b] of [[30, -66], [42, -78], [-34, -74]]) { ovalo(x + a, y + b, 3.6, 3, TINTA, { w: 0, luz: 0 }); linea([[x + a + 3, y + b], [x + a + 3, y + b - 14], [x + a + 9, y + b - 10]], { w: 1.6 }); } ovalo(x + 26, y + 2, 12, 5, "#3a3436", { w: 1.5 }); });
  escena(46, 80, 9, (x, y) => { quien(x - 14, y, {}, { pose: "anda" }); linea([[x - 2, y - 30], [x + 26, y - 18]], { w: 1.4 }); BICHO.perro(x + 32, y + 3, 1, uno(["#c98a4e", "#f3ede2", "#3a3436"])); });
  escena(40, 80, 8, (x, y) => { for (const k of [-19, 19]) ovalo(x + k, y - 12, 13, 13, null, { w: 2.4, luz: 0 }); linea([[x - 19, y - 12], [x - 4, y - 32], [x + 14, y - 32], [x + 19, y - 12]], { w: 3.4, col: "#3f7f94" }); linea([[x + 14, y - 32], [x + 11, y - 42], [x + 19, y - 43]], { w: 3 }); quien(x - 4, y - 14, {}, { pose: "sentado", e: 0.9, suelta: 1 }); });
  escena(34, 80, 6, (x, y) => { forma([[x - 22, y - 8], [x - 22, y - 36], [x + 20, y - 38], [x + 20, y - 8]], "#fdf6e3"); for (let i = 0; i < 4; i++) forma([[x - 26 + i * 12, y - 74], [x - 14 + i * 12, y - 74], [x - 14 + i * 12, y - 60], [x - 26 + i * 12, y - 60]], i % 2 ? "#e58ab0" : "#fdf6e3", { w: 1.4 }); linea([[x, y - 60], [x, y - 36]], { w: 2.6 }); texto("HELADOS", x - 1, y - 22, 9, "#cf4a2f"); for (const k of [-13, 11]) ovalo(x + k, y - 5, 7, 7, "#8a6040"); quien(x + 32, y + 4, { ropa: "peto", gorro: "gorra", gc: "#e58ab0" }, { pose: "apunta", izq: 1 }); });
  escena(44, 150, 5, (x, y) => { // una cometa
    quien(x - 14, y, {}, { pose: "saluda" }); linea([[x - 2, y - 58], [x + 8, y - 88], [x + 24, y - 112]], { w: 1.2, curva: true }); forma([[x + 24, y - 146], [x + 38, y - 126], [x + 22, y - 106], [x + 10, y - 128]], uno(["#e0574f", "#3f7f94", "#f0c53a"])); linea([[x + 24, y - 146], [x + 22, y - 106]], { w: 1.3 }); linea([[x + 22, y - 106], [x + 32, y - 96], [x + 24, y - 88], [x + 36, y - 80]], { w: 1.5, curva: true, col: "#cf4a2f" }); });
  escena(54, 84, 6, (x, y) => { // un puesto de fruta
    for (const k of [-34, 34]) linea([[x + k, y], [x + k, y - 64]], { w: 3.6, col: MADERA2 }); quien(x, y - 4, { ropa: "peto" }, { pose: "saluda" }); forma([[x - 38, y], [x - 38, y - 22], [x + 38, y - 22], [x + 38, y]], "#b5834a"); for (let i = 0; i < 12; i++) ovalo(x - 32 + i * 5.8, y - 25 - (i % 2) * 4, 5, 5, uno(CALIENTES), { w: 1.3 }); const col = uno(["#cf4a2f", "#3f7f94", "#5d8a4a"]); for (let i = 0; i < 6; i++) forma([[x - 42 + i * 14, y - 64], [x - 28 + i * 14, y - 64], [x - 28 + i * 14, y - 50], [x - 35 + i * 14, y - 45], [x - 42 + i * 14, y - 50]], i % 2 ? "#fdf6e3" : col, { w: 1.4 }); });
  escena(26, 72, 380, (x, y) => quien(x, y, {}, { pose: uno(["pie", "anda", "anda", "saluda", "lee", "corre", "arriba", "sentado", "apunta"]), izq: R() < 0.5 }));
  escena(24, 40, 38, (x, y) => { const n = uno(["gato", "gato", "perro", "gallina", "conejo", "caracol", "pajaro"]); BICHO[n](x, y, R() < 0.5 ? 1 : -1); });

  // ── Bromas escondidas ──
  const [nx, ny] = des([4390, 250]); cosa(ny + 1, () => { const x = nx, y = ny; estela(x - 10, y, 60); forma([[x - 4, y], [x + 2, y - 46], [x + 14, y - 66], [x + 34, y - 64], [x + 38, y - 54], [x + 22, y - 50], [x + 18, y]], "#5f9a6a", { curva: true }); ojo(x + 24, y - 59, 2); for (const [a, r_] of [[-30, 20], [-66, 14]]) forma([[x + a - r_, y], [x + a - r_ * 0.6, y - r_ * 0.8], [x + a, y - r_], [x + a + r_ * 0.6, y - r_ * 0.8], [x + a + r_, y]], "#5f9a6a", { curva: true }); });
  dice(nx, ny - 30, 60, "¿Nessie?", "Un plesiosaurio en un embalse. La ciencia dice que no: no hay pruebas, y llevamos casi un siglo mirando.");
  cosa(300, () => { const x = 1890, y = 250; quien(x, y, { piel: "#eef3f6", pelo: "#eef3f6", barba: 1, ropa: "abrigo", cam: "#eef3f6", pan: "#eef3f6", hs: "largo", prop: 0, gorro: 0, mochila: 0, zap: "#dfe6ea" }, { pose: "saluda", e: 1.25 }); });
  dice(1890, 215, 40, "El yeti", "De los que dicen haberlo visto, ninguno ha traído una muestra. Cuando se analizaron los pelos, eran de oso.");
})();
