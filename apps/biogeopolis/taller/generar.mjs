/*
 * Biogeópolis — Pinta la ciudad entera y la deja lista para la app:
 *   node taller/generar.mjs        (hace falta Chrome, y Python con Pillow)
 *   node taller/generar.mjs --datos   (solo src/js/datos.js, sin el mapa)
 * Escribe tiles/ (el mapa en teselas) y src/js/datos.js.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { abrir, AQUI } from "./navegador.mjs";

const F = 2.5, BLOQUE = 2048, TESELA = 512;
const soloDatos = process.argv.includes("--datos");
const app = join(AQUI, ".."), tmp = mkdtempSync(join(tmpdir(), "biogeopolis-mapa-"));
const n = await abrir(join(AQUI, "escena.html"));
const { W, H, X0 } = await n.js("({ W, H, X0 })");
const AN = W * F, AL = H * F;
if (!soloDatos) for (let y = 0; y < AL; y += BLOQUE) for (let x = 0; x < AN; x += BLOQUE) {
  const w = Math.min(BLOQUE, AN - x), h = Math.min(BLOQUE, AL - y);
  const d = await n.js(`pinta(${X0 + x / F},${y / F},${w / F},${h / F},${F}).toDataURL("image/png")`);
  writeFileSync(join(tmp, `${x}_${y}.png`), Buffer.from(d.split(",")[1], "base64"));
}
if (!soloDatos) console.log("Pintada:", AN, "x", AL);

// Por dónde se puede andar: suelo a la vista, seco, y sin nada delante
const ST = 8;
const mascara = await n.js(`(() => {
  const ST = ${ST}, w = W / ST, h = H / ST, k = 2 / ST, w2 = w * 2, h2 = h * 2;
  const px = (o) => pinta(X0, 0, W, H, k, Object.assign({ mascara: true }, o)).getContext("2d").getImageData(0, 0, w2, h2).data;
  const a = px({ sinCosas: true }), b = px({}), g = px({ sinCosas: true, solo: "agua" });
  // El hielo de los polos flota en el mar, pero se pisa
  const hielo = ZONAS.find((z) => z.tipo === "nieve" && z.pts[0][0] < 0).pts, pisa = new Path2D(); hielo.forEach(([x, y], i) => i ? pisa.lineTo(x, y) : pisa.moveTo(x, y)); const lz = document.createElement("canvas").getContext("2d");
  const libre = new Uint8Array(w * h).fill(1);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = (y * w2 + x) * 4; if ((g[i + 3] > 30 && !lz.isPointInPath(pisa, X0 + x * ST / 2, y * ST / 2)) || Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 26) libre[(y >> 1) * w + (x >> 1)] = 0; }
  // Un margen para los pies
  const l2 = libre.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!libre[y * w + x]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) l2[Y * w + X] = 0; }
  // Ni delante de un cartel: taparía el rótulo
  const carteles = BARRIOS.filter((b) => b.cx).map((b) => [b.cx - X0, b.cy, Math.max(b.titulo.length * 11.2, b.sub.length * 6.6) / 2 + 30]).concat([[2500 - X0, 3290, 360]]);
  for (const [cx, cy, m] of carteles) for (let y = cy - 46; y < cy + 56; y += ST / 2) for (let x = cx - m; x < cx + m; x += ST / 2) { const q = Math.floor(y / ST) * w + Math.floor(x / ST); if (q >= 0 && q < l2.length) l2[q] = 0; }
  // Nadie detrás de algo: saldría pintado por encima
  const cb = new Map(); for (const o of COSAS) for (let i = Math.floor(o.b[0] / 200); i <= o.b[2] / 200; i++) for (let j = Math.floor(o.b[1] / 200); j <= o.b[3] / 200; j++) { const q = i + "," + j; (cb.get(q) || cb.set(q, []).get(q)).push(o); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (l2[y * w + x]) {
    const px = (x + 0.5) * ST, py = (y + 0.5) * ST;
    if (px < 30 || py < 80 || px > W - 30 || py > H - 10) { l2[y * w + x] = 0; continue; }
    const ax = px + X0; let mal = false; for (const yy of [py, py - 60]) for (const o of cb.get(Math.floor(ax / 200) + "," + Math.floor(yy / 200)) || []) if (o.y > py + 1 && o.b[0] + 18 < ax + 12 && o.b[2] - 18 > ax - 12 && o.b[1] + 18 < py && o.b[3] > py - 60) mal = true;
    if (mal) l2[y * w + x] = 0;
  }
  let s = ""; const by = new Uint8Array(Math.ceil(w * h / 8)); l2.forEach((v, i) => { if (v) by[i >> 3] |= 1 << (i & 7); }); by.forEach((v) => s += String.fromCharCode(v));
  const cerca = (X, Y) => { let m = 1e9, r = [X, Y]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (l2[y * w + x]) { const d = Math.hypot((x + 0.5) * ST - X, (y + 0.5) * ST - Y); if (d < m) { m = d; r = [Math.round((x + 0.5) * ST), Math.round((y + 0.5) * ST)]; } } return [r, m]; };
  const oc = []; const sabios = SABIOS.map((p) => { const [[x, y], m] = cerca(p.x - X0, p.y); for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const q = (Math.floor(y / ST) + j) * w + Math.floor(x / ST) + i; if (q >= 0 && q < l2.length) l2[q] = 0; } oc.push(m); return { x, y, nombre: p.nombre, frase: p.frase, b: p.b, L: p.L, pose: p.pose }; });
  return { w, h, bits: btoa(s), libres: l2.reduce((t, v) => t + v, 0) / l2.length, sabios, lejos: Math.max(...oc) };
})()`);
console.log("Se puede andar por el", Math.round(mascara.libres * 100) + " %; el sabio que más se ha movido,", Math.round(mascara.lejos));
const { barrios, puntos } = await n.js("({ barrios: BARRIOS.map((b) => ({ id: b.id, x: b.x - X0, y: b.y, titulo: b.titulo, sub: b.sub })), puntos: PUNTOS.map(([x, ...r]) => [x - X0, ...r]) })");

const niveles = []; for (let a = AN, b = AL; ; a = Math.ceil(a / 2), b = Math.ceil(b / 2)) { niveles.push([a, b]); if (a <= 800) break; }
// El sello cambia con cada mapa, para que el navegador no mezcle teselas viejas
const sello = Math.round(Date.now() / 1000).toString(36);
const datos = { sello, W, H, F, x0: X0, tesela: TESELA, niveles, anda: { st: ST, w: mascara.w, h: mascara.h, bits: mascara.bits }, barrios, sabios: mascara.sabios, puntos };
writeFileSync(join(app, "src/js/datos.js"), "/* Biogeópolis — Lo hace taller/generar.mjs: no se toca a mano */\nwindow.BIO=" + JSON.stringify(datos) + ";\n");

if (!soloDatos) {
  rmSync(join(app, "tiles"), { recursive: true, force: true }); mkdirSync(join(app, "tiles"));
  execFileSync("python3", [join(AQUI, "cortar.py"), tmp, join(app, "tiles"), String(AN), String(AL), String(niveles.length), String(TESELA)], { stdio: "inherit" });
}
rmSync(tmp, { recursive: true, force: true });
n.cerrar();
