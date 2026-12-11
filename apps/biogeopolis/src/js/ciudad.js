/*
 * Biogeópolis — La ciudad: el mapa en teselas y, encima, su gente, las barcas,
 * el globo, los pájaros y el humo. Todo se pinta en un lienzo; no se guarda
 * nada. El mapa y los datos los hace el taller (taller/generar.mjs).
 */
"use strict";
const B = window.BIO;
const INK = "#2b211c", LETRA = '"Chalkboard SE","Segoe Print","Comic Sans MS",system-ui,sans-serif';
const L0W = B.niveles[0][0], L0H = B.niveles[0][1];
const F = B.F;                             // unidades del mapa -> píxeles del nivel 0
const TILE = B.tesela, NLEV = B.niveles.length;
const $ = (id) => document.getElementById(id);
const uno = (l) => l[Math.floor(Math.random() * l.length)];

// ---------- lienzo y cámara ----------
const cv = $("c"), ctx = cv.getContext("2d");
let DPR = 1, VW = 0, VH = 0;
const cam = { x: 0, y: 0, z: 0.1 };       // x,y: esquina superior izquierda en px de nivel 0; z: px de pantalla por px de nivel 0
let zmin = 0.05, vuelo = null;
const ZMAX = 1.3;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR;
  zmin = Math.max(VW / L0W, VH / L0H);   // el mapa llena siempre la pantalla: sin márgenes
}
function home() {
  cam.z = Math.max(VW / L0W, VH / L0H);
  cam.x = (L0W - VW / cam.z) / 2; cam.y = (L0H - VH / cam.z) / 2;
  clampCam();
}
function clampCam() {
  cam.z = Math.max(zmin, Math.min(ZMAX, cam.z));
  const vw = VW / cam.z, vh = VH / cam.z;
  cam.x = vw >= L0W ? (L0W - vw) / 2 : Math.max(0, Math.min(L0W - vw, cam.x));
  cam.y = vh >= L0H ? (L0H - vh) / 2 : Math.max(0, Math.min(L0H - vh, cam.y));
}
function zoomAt(f, sx, sy) {
  vuelo = null;
  const wx = cam.x + sx / cam.z, wy = cam.y + sy / cam.z;
  cam.z *= f; clampCam();
  cam.x = wx - sx / cam.z; cam.y = wy - sy / cam.z; clampCam();
}
// Vuela hasta un sitio del mapa (en sus unidades)
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
function ve(x, y, z) {
  vuelo = { x0: (cam.x + VW / 2 / cam.z), y0: (cam.y + VH / 2 / cam.z), z0: cam.z, x1: x * F, y1: y * F, z1: Math.max(zmin, Math.min(ZMAX, z)), t: quieto.matches ? 1 : 0 };
}
function vuela(dt) {
  if (!vuelo) return;
  vuelo.t = Math.min(1, vuelo.t + dt / 1.1);
  const v = vuelo, k = v.t * v.t * (3 - 2 * v.t);
  cam.z = Math.exp(Math.log(v.z0) + (Math.log(v.z1) - Math.log(v.z0)) * k);
  const cx = v.x0 + (v.x1 - v.x0) * k, cy = v.y0 + (v.y1 - v.y0) * k;
  cam.x = cx - VW / 2 / cam.z; cam.y = cy - VH / 2 / cam.z;
  clampCam(); if (v.t >= 1) vuelo = null;
}

// ---------- teselas ----------
const cache = new Map();
function tile(k, tx, ty) {
  const key = k + "/" + tx + "_" + ty;
  let im = cache.get(key);
  if (!im) {
    im = new Image(); im.decoding = "async"; im.src = "tiles/" + key + ".jpg?v=" + B.sello;
    cache.set(key, im);
    if (cache.size > 900) { const first = cache.keys().next().value; cache.delete(first); }
  }
  return im.complete && im.naturalWidth ? im : null;
}
function drawTiles() {
  const zz = cam.z * DPR;
  let k = Math.floor(Math.log2(1 / zz));
  k = Math.max(0, Math.min(NLEV - 1, k));
  const sc = Math.pow(2, k);               // px de nivel 0 por px de la tesela
  const span = TILE * sc;
  const x0 = Math.floor(cam.x / span), y0 = Math.floor(cam.y / span);
  const x1 = Math.floor((cam.x + VW / cam.z) / span), y1 = Math.floor((cam.y + VH / cam.z) / span);
  const [lw, lh] = B.niveles[k];
  const nx = Math.ceil(lw / TILE), ny = Math.ceil(lh / TILE);
  for (let ty = Math.max(0, y0); ty <= Math.min(ny - 1, y1); ty++) {
    for (let tx = Math.max(0, x0); tx <= Math.min(nx - 1, x1); tx++) {
      const dx = (tx * span - cam.x) * cam.z, dy = (ty * span - cam.y) * cam.z;
      const im = tile(k, tx, ty);
      if (im) { ctx.drawImage(im, dx, dy, im.naturalWidth * sc * cam.z + .5, im.naturalHeight * sc * cam.z + .5); continue; }
      // respaldo: un nivel más grueso mientras carga
      for (let kk = k + 1; kk < NLEV; kk++) {
        const sc2 = Math.pow(2, kk), span2 = TILE * sc2;
        const px = Math.floor(tx * span / span2), py = Math.floor(ty * span / span2);
        const im2 = tile(kk, px, py);
        if (im2) {
          const sx = (tx * span - px * span2) / sc2, sy = (ty * span - py * span2) / sc2, sw = span / sc2;
          ctx.drawImage(im2, sx, sy, Math.min(sw, im2.naturalWidth - sx), Math.min(sw, im2.naturalHeight - sy),
                        dx, dy, Math.min(sw, im2.naturalWidth - sx) * sc2 * cam.z + .5, Math.min(sw, im2.naturalHeight - sy) * sc2 * cam.z + .5);
          break;
        }
      }
    }
  }
}

// ---------- frases por barrio ----------
const SAY = {
  proyecto: ["¿Cuál es mi hipótesis?", "Hay que repetir el experimento", "¡Apunta los datos!", "Correlación no es causalidad"],
  celula: ["¡Mira la mitocondria!", "El núcleo guarda el ADN", "¿Procariota o eucariota?"],
  seres_vivos: ["¡Un vertebrado!", "Usemos la clave dicotómica", "¿A qué reino pertenece?"],
  ecologia: ["¿Quién se come a quién?", "Una sola salud", "Cuidemos la charca"],
  externos: ["El viento erosiona la roca", "¿Y si se cae el arco?", "Esto es una duna barjana"],
  historia_tierra: ["¡Un ammonites!", "Los estratos de abajo son más antiguos", "4.540 millones de años…"],
  cartografia: ["¿A qué escala está?", "Mira las curvas de nivel", "¿Dónde está el norte?"],
  rocas: ["Esto raya el vidrio: cuarzo", "¡Pirita, el oro de los tontos!", "Ígnea, sedimentaria o metamórfica"],
  recursos: ["Reducir, reutilizar, reciclar", "¡Energía renovable!", "¿Cuánto queda en el yacimiento?"],
  mar: ["¡Qué arrecife tan bonito!", "El agua salada es el 97 %", "¡Una ballena!"],
  atmosfera: ["Hoy sube el CO₂", "¿Lloverá mañana?", "La capa de ozono nos protege"],
  tectonica: ["¡Ha temblado!", "Pangea se rompió", "Corteza, manto y núcleo"],
  montana: ["¡Qué frío!", "Este valle tiene forma de U", "Un bloque errático"],
  universo: ["¡Saturno!", "¿Hay vida en otros planetas?", "El Sol es una estrella"],
  volcan: ["¡Cuidado con la lava!", "El magma sube por la chimenea", "¡Erupción!"],
  vegetal: ["La fotosíntesis da oxígeno", "Las abejas polinizan", "Xilema y floema"],
  genetica: ["Tres moradas por cada blanca", "Adenina con timina", "¡Somos gemelos!"],
  microbios: ["¡Lávate las manos!", "Antibióticos solo con receta", "Es un virus, no una bacteria"],
  animal_fis: ["¡Muuu!", "Los rumiantes tienen 4 estómagos", "Ovíparos y vivíparos"],
  biomoleculas: ["¡ATP, energía!", "Las enzimas aceleran reacciones", "Glucosa + oxígeno"],
  habitos: ["¡Gol!", "Fruta y verdura cada día", "¡Me quedan dos vueltas!"],
  cuerpo: ["El corazón late 70 veces por minuto", "206 huesos", "¡Respira hondo!"],
  salud: ["Me toca la vacuna", "Los anticuerpos nos defienden", "Dona sangre"],
  riesgos: ["¡Alerta por inundación!", "Plan de emergencia", "Cuidado, desprendimientos"],
  karst: ["¡Estalactitas!", "El agua disuelve la caliza", "¡Hay eco… eco… eco!"],
  suelo: ["Horizonte A, el más fértil", "¡Lombrices!", "El suelo tarda siglos en formarse"],
  conservacion: ["¡Un lince ibérico!", "Especie amenazada", "Lo devolvemos a la naturaleza"],
  nervioso: ["¡Qué neurona tan larga!", "Cinco sentidos", "El cerebro manda"],
  reproduccion: ["Cigoto, mórula, blástula", "Respeto e igualdad", "¡Va ganando el 6!"],
  hominidos: ["¡Mira, un bisonte!", "Atapuerca", "Caminamos sobre dos piernas"],
  hongos: ["¡No la toques, es venenosa!", "Los líquenes son simbiosis", "Micorrizas"],
  humedal: ["¡Flamencos!", "Silencio, que se asustan", "Agua dulce"],
  biotec: ["¡La oveja Dolly!", "Maíz transgénico", "PCR en marcha"],
  residuos: ["¡Al contenedor amarillo!", "¿Y esto dónde va?", "Reducir, reutilizar, reciclar"],
  microscopico: ["¡Un tardígrado!", "Las diatomeas tienen sílice", "Al microscopio"],
  polos: ["¿Y los osos?", "¡Qué rasca!", "Nueve décimas partes, debajo"],
  abisal: ["¡Mira, un calamar!", "Aquí abajo no llega la luz", "¿Eso es un kraken?"],
  selva: ["¡Un guacamayo!", "Cuidado con las hormigas", "Aquí llueve todos los días"],
  dinos: ["¡Que viene el velocirraptor!", "Las gallinas son dinosaurios", "¿Eso es un meteorito?"],
  dehesa: ["¡Son gigantes!", "Este jamón empezó en una bellota", "El corcho se saca cada nueve años"],
  espacio: ["¿Hay vida en Marte?", "Un pequeño paso…", "¿Y las patatas?"],
  clima: ["No hay planeta B", "Yo, en bici", "El CO₂ no deja de subir"],
  inmunidad: ["¡A por ese virus!", "Los anticuerpos encajan como una llave", "Este ya lo conozco"],
  nutricion: ["¡Allá voy!", "Siete metros de tobogán", "Mastica bien"],
  museo: ["¡Un mamut!", "No se toca", "¿Dónde está el autobús?"],
  calle: ["¿Vamos al volcán?", "¡Qué ciudad tan grande!", "¿Dónde está la célula?", "¡Hola!"]
};

// ---------- la gente ----------
// Por dónde se puede andar: una rejilla de bits
const AN = B.anda, ANB = Uint8Array.from(atob(AN.bits), (ch) => ch.charCodeAt(0));
function libre(x, y) {
  const i = Math.floor(x / AN.st), j = Math.floor(y / AN.st);
  if (i < 0 || j < 0 || i >= AN.w || j >= AN.h) return false;
  const k = j * AN.w + i;
  return (ANB[k >> 3] >> (k & 7)) & 1;
}
function caminoLibre(a, b, x, y) { const n = Math.ceil(Math.hypot(x - a, y - b) / AN.st); for (let i = 1; i <= n; i++) if (!libre(a + (x - a) * i / n, b + (y - b) * i / n)) return false; return true; }
function barrioDe(x, y) { let m = 1e9, id = "calle"; for (const b of B.barrios) { const d = Math.hypot(b.x - x, (b.y - y) * 1.3); if (d < m) { m = d; id = b.id; } } return m < 420 ? id : "calle"; }

const people = [];
for (const s of B.sabios) people.push({ x: s.x, y: s.y, sabio: s, L: Object.assign(Gente.alguien(Math.random), { mochila: 0, gorro: 0, bufanda: 0, barba: 0, gafas: 0, corto: 0, prop: 0, mc: 0 }, s.L), tema: s.b, pose: s.pose, modo: "quieto", reloj: Math.random() * 5, iz: Math.random() < 0.5, n: people.length * 1.7, fase: 0, v: 0 });
for (let k = 0; k < 30000 && people.length < 440; k++) {
  const x = Math.random() * B.W, y = Math.random() * B.H;
  if (!libre(x, y) || people.some((p) => Math.abs(p.x - x) < 24 && Math.abs(p.y - y) < 14)) continue;
  const tema = barrioDe(x, y), L = Gente.alguien(Math.random);
  if (["celula", "genetica", "biomoleculas", "microscopico", "microbios", "salud", "biotec"].includes(tema) && Math.random() < 0.5) { L.ropa = "bata"; L.mochila = 0; }
  if (["recursos", "riesgos", "karst", "residuos"].includes(tema) && Math.random() < 0.4) { L.gorro = "casco"; }
  if (tema === "montana" || tema === "polos") { L.ropa = "abrigo"; L.gorro = "lana"; L.corto = 0; }
  if (tema === "espacio" && y < 600 && x > 6080) Object.assign(L, { ropa: "abrigo", cam: "#f3efe6", pan: "#e4dfd4", zap: "#8d949c", mochila: "#c9c4ba", gorro: 0, bufanda: 0, prop: 0, escafandra: 1 });
  people.push({ x, y, L, tema, pose: "pie", modo: "quieto", reloj: Math.random() * 5, iz: Math.random() < 0.5, n: people.length * 1.7, fase: 0, v: 20 + Math.random() * 16 });
}
people.sort((a, b) => a.y - b.y);
const gestos = (L) => L.prop === "libro" || L.prop === "tabla" || L.prop === "movil" ? ["lee", "lee", "pie"] : ["pie", "pie", "saluda", "apunta"];
const lastSay = {};
function update(p, dt) {
  p.reloj -= dt;
  if (p.diceT > 0) { p.diceT -= dt; if (p.diceT <= 0) p.dice = null; }
  if (p.modo === "anda") {
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), paso = p.v * dt;
    if (d <= paso) { p.x = p.tx; p.y = p.ty; p.modo = "quieto"; p.pose = "pie"; p.reloj = 1 + Math.random() * 4; return; }
    p.x += dx / d * paso; p.y += dy / d * paso; p.fase += dt * p.v * 0.26;
    if (Math.abs(dx) > 1) p.iz = dx < 0;
    return;
  }
  if (p.reloj > 0) return;
  if (p.v && Math.random() < 0.72) {
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * 6.2832, r = 40 + Math.random() * 190, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r * 0.6;
      if (libre(x, y) && caminoLibre(p.x, p.y, x, y)) { p.tx = x; p.ty = y; p.modo = "anda"; p.pose = "anda"; return; }
    }
  }
  const l = p.sabio ? [p.sabio.pose, p.sabio.pose, "saluda"] : gestos(p.L);
  p.pose = l[Math.floor(Math.random() * l.length)]; p.reloj = 2 + Math.random() * 4;
  if (Math.random() < 0.16) {
    const list = SAY[p.tema] || SAY.calle;
    let k = Math.floor(Math.random() * list.length);
    if (list.length > 1 && lastSay[p.tema] === k) k = (k + 1) % list.length;
    lastSay[p.tema] = k;
    p.dice = list[k]; p.diceT = 3.5;
  }
}
// De lejos, cada postura se dibuja una vez y se guarda en una lámina grande
// (los lienzos pequeños van sin tarjeta gráfica, y con tanta gente se nota)
const LEJOS = 0.5, LADO = 2048, MAX_LAMINAS = 8;
const laminas = [];
let gAn = 0, gAl = 0, gE = 0, gUsadas = 0, cupo = 0;
function vaciaLaminas() {
  gE = LEJOS * Math.min(DPR, 1.5); gAn = Math.ceil(110 * gE); gAl = Math.ceil(130 * gE); gUsadas = 0;
  for (const l of laminas) l.clearRect(0, 0, LADO, LADO);
  for (const p of people) { p.guar = {}; p.ult = null; }
}
function estampa(p, clave, f, t) {
  const col = Math.floor(LADO / gAn), fil = Math.floor(LADO / gAl), n = gUsadas++, k = Math.floor(n / (col * fil));
  if (!laminas[k]) { const c = document.createElement("canvas"); c.width = c.height = LADO; laminas[k] = c.getContext("2d"); }
  const m = n % (col * fil), u = m % col * gAn, v = Math.floor(m / col) * gAl, x = laminas[k];
  x.save(); x.beginPath(); x.rect(u, v, gAn, gAl); x.clip(); x.translate(u, v); x.scale(gE, gE); x.translate(55, 115);
  Gente.persona(x, p.L, { pose: p.pose, t, f, n: p.n });
  x.restore();
  return p.guar[clave] = { c: x.canvas, u, v };
}
function pintaPersona(p, sx, sy, s, t) {
  if (s * 64 < 9) { // muy lejos: una motita
    ctx.fillStyle = p.L.cam; ctx.fillRect(sx - 7 * s, sy - 42 * s, 14 * s, 40 * s);
    ctx.fillStyle = p.L.piel; ctx.fillRect(sx - 8 * s, sy - 62 * s, 16 * s, 18 * s);
    return;
  }
  if (s < LEJOS) {
    const anda = p.pose === "anda", paso = anda ? Math.floor(p.fase / 1.5708) % 4 : p.pose === "saluda" ? Math.floor(t * 5) % 2 : 0, clave = p.pose + paso;
    let g = p.guar && p.guar[clave];
    if (!g && cupo > 0) { cupo--; g = estampa(p, clave, anda ? paso * 1.5708 : 0, p.pose === "saluda" ? 0.2 + paso * 0.39 : 0); }
    if (g) p.ult = g; else g = p.ult;
    if (!g) return;
    ctx.setTransform(p.iz ? -s * DPR : s * DPR, 0, 0, s * DPR, sx * DPR, sy * DPR);
    ctx.drawImage(g.c, g.u, g.v, gAn, gAl, -55, -115, gAn / gE, gAl / gE);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); return;
  }
  ctx.save(); ctx.translate(sx, sy); ctx.scale(p.iz ? -s : s, s);
  Gente.persona(ctx, p.L, { pose: p.pose, t, f: p.fase, n: p.n });
  ctx.restore();
}

function bubble(text, x, y) {
  ctx.font = "bold 14px " + LETRA;
  const w = ctx.measureText(text).width + 20, h = 28;
  const bx = Math.max(6, Math.min(VW - w - 6, x - w / 2)), by = y - h - 8;
  ctx.fillStyle = "#fffaf0"; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h - 1); ctx.lineTo(x, by + h + 7); ctx.lineTo(x + 5, by + h - 1); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x, by + h + 7); ctx.lineTo(x + 5, by + h); ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, bx + w / 2, by + h / 2 + 1);
}

// ---------- el velero y el globo ----------
const P2 = (d) => new Path2D(d);
const VEL = [["M-34 -12L36 -14L24 5L-24 5Z", "#a9773f"], ["M4 -88L38 -28L4 -22Z", "#fbf4e4"], ["M-3 -80L-28 -26L-3 -22Z", "#6aa544"]].map(([d, col]) => [P2(d), col]);
const GLOBO = [["M-12 -47C-70 -90 -66 -170 0 -170C66 -170 70 -90 12 -47Z", "#3f7f94"], ["M-8 -47C-40 -90 -38 -170 0 -170C38 -170 40 -90 8 -47Z", "#f3ecdf"], ["M-4 -47C-14 -90 -13 -170 0 -170C13 -170 14 -90 4 -47Z", "#f0c53a"]].map(([d, col]) => [P2(d), col]), CESTA = P2("M-13 -18L13 -18L10 2L-10 2Z");
const pasajero = Gente.alguien(Math.random);
function aPantalla(x, y) { return [(x * F - cam.x) * cam.z, (y * F - cam.y) * cam.z]; }
function pintaVelero(t) {
  const k = (Math.sin(t * 0.05) + 1) / 2, iz = Math.cos(t * 0.05) < 0, s = cam.z * F, [sx, sy] = aPantalla(640 - B.x0 + 330 * k, 330 - 180 * k);
  if (sx < -90 || sy < -10 || sx > VW + 90 || sy > VH + 120) return;
  ctx.save(); ctx.translate(sx, sy + Math.sin(t * 1.8) * 1.6 * s); ctx.scale(iz ? -s : s, s); ctx.rotate(Math.sin(t * 1.3) * 0.03);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(1, -92); ctx.stroke();
  for (const [d, col] of VEL) { ctx.fillStyle = col; ctx.fill(d); ctx.stroke(d); }
  ctx.restore();
}
function pintaGlobo(t) {
  const L = B.W + 500, x = (t * 16 + 1700) % L - 250, y = 1180 + Math.sin(t * 0.11) * 420, s = cam.z * F * 1.2, [sx, sy] = aPantalla(x, y);
  if (sx < -120 * s || sx > VW + 120 * s || sy < -20 * s || sy > VH + 260 * s) return;
  ctx.globalAlpha = 0.16; ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(sx + 30 * s, sy + 90 * s, 40 * s, 14 * s, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(sx, sy + Math.sin(t * 0.9) * 4 * s); ctx.scale(s, s); ctx.rotate(Math.sin(t * 0.7) * 0.03);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = "round";
  for (const [d, col] of GLOBO) { ctx.fillStyle = col; ctx.fill(d); ctx.stroke(d); }
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-11, -48); ctx.lineTo(-11, -18); ctx.moveTo(11, -48); ctx.lineTo(11, -18); ctx.stroke();
  ctx.save(); ctx.scale(0.5, 0.5); ctx.translate(0, 10); Gente.persona(ctx, pasajero, { pose: "saluda", t, n: 1 }); ctx.restore();
  ctx.lineWidth = 2; ctx.fillStyle = "#b5834a"; ctx.fill(CESTA); ctx.stroke(CESTA);
  ctx.restore();
}

// ---------- pájaros ----------
const birds = [];
for (let k = 0; k < 8; k++) birds.push({ x: Math.random() * L0W, y: Math.random() * L0H * .8, vx: (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 60), vy: -10 + Math.random() * 20, n: 3 + Math.floor(Math.random() * 4) });
function drawBirds(t, dt) {
  ctx.strokeStyle = INK; ctx.lineCap = "round";
  for (const b of birds) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -500) b.x = L0W + 400; if (b.x > L0W + 500) b.x = -400;
    if (b.y < -300) b.y = L0H; if (b.y > L0H + 300) b.y = 0;
    const s = cam.z * F * 0.8;
    for (let i = 0; i < b.n; i++) {
      const bx = (b.x - i * 60 * Math.sign(b.vx) - cam.x) * cam.z, by = (b.y + (i % 2) * 30 + i * 10 - cam.y) * cam.z;
      if (bx < -50 || by < -50 || bx > VW + 50 || by > VH + 50) continue;
      const f = Math.sin(t * 10 + i + b.x * 0.01) * 6;
      ctx.lineWidth = Math.max(1, 2.5 * s);
      ctx.beginPath(); ctx.moveTo(bx - 14 * s, by - f * s); ctx.quadraticCurveTo(bx - 7 * s, by - 8 * s, bx, by);
      ctx.quadraticCurveTo(bx + 7 * s, by - 8 * s, bx + 14 * s, by - f * s); ctx.stroke();
    }
  }
}

// ---------- el humo del volcán y las chimeneas, y el chorro de la ballena ----------
const parts = [];
const emit = [["humo", 2900, 218], ["vapor", 4613, 2200], ["vapor", 4648, 2216], ["chorro", 188, 196], ["fogata", 200, 1494]].map(([tipo, x, y]) => ({ tipo, x: x - B.x0, y, t: Math.random() * 5 }));
function updEmit(dt) {
  for (const e of emit) {
    e.t += dt; const pon = (o) => parts.push(Object.assign({ x: e.x, y: e.y, vx: 0, vy: 0, g: 0, r: 5, gr: 0, edad: 0, vida: 1, col: "#fff" }, o)), al = (n) => (Math.random() - .5) * n;
    if (e.tipo === "humo" && Math.random() < dt * 2.6) pon({ x: e.x + al(50), vx: 8 + Math.random() * 12, vy: -24 - Math.random() * 14, r: 10, gr: 8, vida: 5.5, col: uno(["#8a807c", "#a59c96", "#6f6664"]) });
    if (e.tipo === "humo" && Math.random() < dt * 5) pon({ x: e.x + al(60), vx: al(60), vy: -90 - Math.random() * 50, g: 130, r: 3.4, vida: 1.6, col: uno(["#e0542a", "#f9b53a"]), fino: 1 });
    if (e.tipo === "vapor" && Math.random() < dt * 1.4) pon({ vx: 8 + Math.random() * 6, vy: -18, r: 7, gr: 6, vida: 4, col: "#f6f3ec" });
    if (e.tipo === "fogata" && Math.random() < dt * 1.2) pon({ vx: 3 + al(4), vy: -16, r: 3, gr: 3.5, vida: 3, col: "#b5aca5" });
    if (e.tipo === "chorro" && e.t % 8 < 1.3 && Math.random() < dt * 34) pon({ vx: al(34), vy: -84 - Math.random() * 20, g: 120, r: 2.6, gr: 1, vida: 1.2, col: "#e6f6fd", fino: 1 });
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.edad += dt;
    if (q.edad > q.vida) { parts.splice(i, 1); continue; }
    q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.gr * dt;
  }
}

function drawParts() {
  const s = cam.z * F; ctx.strokeStyle = INK;
  for (const q of parts) {
    const [sx, sy] = aPantalla(q.x, q.y), r = q.r * s;
    if (sx < -r || sy < -r || sx > VW + r || sy > VH + r) continue;
    const a = Math.max(0, 1 - q.edad / q.vida); ctx.globalAlpha = a * .85;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(.7, r), 0, 6.2832); ctx.fillStyle = q.col; ctx.fill();
    if (!q.fino && r > 4) { ctx.globalAlpha = a * a * .7; ctx.lineWidth = Math.max(.8, 1.6 * s); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
}

// ---------- lo que se explica al tocarlo ----------
const punto = (x, y) => { // x,y en pantalla
  const ux = (x / cam.z + cam.x) / F, uy = (y / cam.z + cam.y) / F; let r = null, m = 1e9;
  for (const p of people) if (p.sabio) { const d = Math.hypot(p.x - ux, p.y - 32 - uy); if (d < 36 && d < m) { m = d; r = { titulo: p.sabio.nombre, txt: p.sabio.frase, x: p.x, y: p.y - 70 }; } }
  if (r) return r;
  for (const [a, b, rad, t, txt] of B.puntos) { const d = Math.hypot(a - ux, b - uy); if (d < rad && d / rad < m) { m = d / rad; r = { titulo: t, txt, x: a, y: b }; } }
  return r;
};
const ficha = $("ficha");
let abierta = null;
function abreFicha(p) {
  abierta = p; $("f-titulo").textContent = p.titulo; $("f-texto").textContent = p.txt; ficha.hidden = false;
}
function cierraFicha() { abierta = null; ficha.hidden = true; }
$("f-cerrar").onclick = cierraFicha;

// ---------- el menú de barrios ----------
const barrios = B.barrios.filter((b) => b.titulo).sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));
const lista = $("barrios");
for (const b of barrios) {
  const li = document.createElement("li"), bt = document.createElement("button"), su = document.createElement("small");
  bt.textContent = b.titulo; su.textContent = b.sub; bt.append(su);
  bt.onclick = () => { menu(false); ve(b.x, b.y, Math.max(0.24, Math.min(0.42, VW / 2400))); cv.focus(); };
  li.append(bt); $("l-barrios").append(li);
}
function menu(v) { lista.hidden = !v; $("b-barrios").setAttribute("aria-expanded", v); if (v) { cierraFicha(); lista.querySelector("button").focus(); } }
$("b-barrios").onclick = () => menu(lista.hidden);

// ---------- bucle ----------
let paused = false, showNames = false, last = performance.now(), T = Math.random() * 200;
let mouse = { x: -1, y: -1 };
const tip = $("tip"), zoomLbl = $("zoom");
// Detrás de otra app de SweetSuite el marco sigue vivo: ahí no se pinta, que gasta batería
const marco = (() => { try { return window.frameElement; } catch (e) { return null; } })();
let zoomTxt = "";
function frame(now) {
  if (marco && !marco.classList.contains("activo")) { last = now; requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  vuela(dt);
  if (!paused) { T += dt; for (const p of people) update(p, dt); people.sort((a, b) => a.y - b.y); updEmit(dt); }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = "#a08a74"; ctx.fillRect(0, 0, VW, VH);
  drawTiles();
  pintaVelero(T);
  const s = cam.z * F, vis = [];
  for (const p of people) {
    const [sx, sy] = aPantalla(p.x, p.y);
    if (sx < -60 || sx > VW + 60 || sy < -10 || sy > VH + 110 * s + 20) continue;
    p.sx = sx; p.sy = sy; vis.push(p);
  }
  // Las estampas nuevas se reparten entre fotogramas; si se llenan las láminas, se empieza de cero
  if (s < LEJOS && (gE !== LEJOS * Math.min(DPR, 1.5) || gUsadas + 60 > MAX_LAMINAS * Math.floor(LADO / gAn) * Math.floor(LADO / gAl))) vaciaLaminas();
  cupo = 60;
  for (const p of vis) pintaPersona(p, p.sx, p.sy, s, T);
  drawParts();
  // Dónde hay algo que contar: un punto que late
  if (s > 0.55) for (const [x, y] of B.puntos) {
    const [sx, sy] = aPantalla(x, y); if (sx < -20 || sy < -20 || sx > VW + 20 || sy > VH + 20) continue;
    const r = 6 + Math.sin(T * 3 + x) * 1.3;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fillStyle = "#fdf6e3"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#b8371f"; ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, 6.2832); ctx.fillStyle = "#b8371f"; ctx.fill();
  }
  drawBirds(T, paused ? 0 : dt);
  pintaGlobo(T);
  if (s * 64 > 30) for (const p of vis) if (p.dice) bubble(p.dice, p.sx, p.sy - 68 * s);
  if (showNames) for (const p of vis) if (p.sabio) bubble(p.sabio.nombre, p.sx, p.sy - 68 * s);
  // ratón
  const h = mouse.x >= 0 && !drag ? punto(mouse.x, mouse.y) : null;
  cv.classList.toggle("toca", !!h);
  if (h) { tip.style.display = "block"; tip.textContent = h.titulo; tip.style.left = Math.min(mouse.x + 14, VW - tip.offsetWidth - 8) + "px"; tip.style.top = (mouse.y + 16) + "px"; }
  else tip.style.display = "none";
  const pct = Math.round(cam.z / Math.max(VW / L0W, VH / L0H) * 100) + " %";
  if (pct !== zoomTxt) zoomLbl.textContent = zoomTxt = pct;
  requestAnimationFrame(frame);
}

// ---------- interacción ----------
let drag = null, pinch = null;
cv.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); vuelo = null; if (!lista.hidden) menu(false); drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, lejos: 0 }; cv.classList.add("drag"); });
cv.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") { mouse.x = e.clientX; mouse.y = e.clientY; }
  if (drag && pinch) drag.lejos = 99;
  if (drag && !pinch) { drag.lejos = Math.max(drag.lejos, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); cam.x = drag.cx - (e.clientX - drag.x) / cam.z; cam.y = drag.cy - (e.clientY - drag.y) / cam.z; clampCam(); }
});
cv.addEventListener("pointerup", (e) => {
  if (drag && drag.lejos < 6) { const p = punto(e.clientX, e.clientY); if (p && p.titulo !== (abierta || {}).titulo) abreFicha(p); else cierraFicha(); }
  drag = null; cv.classList.remove("drag");
});
cv.addEventListener("pointercancel", () => { drag = null; cv.classList.remove("drag"); });
cv.addEventListener("pointerleave", () => { mouse.x = -1; });
cv.addEventListener("dblclick", (e) => zoomAt(2, e.clientX, e.clientY));
cv.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    const [a, b] = e.touches;
    pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: cam.z };
  }
}, { passive: true });
cv.addEventListener("touchmove", (e) => {
  if (pinch && e.touches.length === 2) {
    const [a, b] = e.touches;
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2;
    zoomAt(pinch.z * d / pinch.d / cam.z, mx, my);
  }
}, { passive: true });
cv.addEventListener("touchend", (e) => { if (e.touches.length < 2) { pinch = null; if (e.touches.length) { drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, cx: cam.x, cy: cam.y, lejos: 99 }; } } });
$("zin").onclick = () => zoomAt(1.6, VW / 2, VH / 2);
$("zout").onclick = () => zoomAt(1 / 1.6, VW / 2, VH / 2);
$("home").onclick = () => { vuelo = null; home(); };
$("pause").onclick = (e) => { paused = !paused; e.target.setAttribute("aria-pressed", paused); e.target.textContent = paused ? "Seguir" : "Pausa"; };
$("names").onclick = (e) => { showNames = !showNames; e.target.setAttribute("aria-pressed", showNames); };
addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if (!lista.hidden) { menu(false); $("b-barrios").focus(); } else cierraFicha(); return; }
  if (!lista.hidden && lista.contains(document.activeElement)) return;
  const k = 120 / cam.z;
  if (e.key === "+" || e.key === "=") zoomAt(1.3, VW / 2, VH / 2);
  else if (e.key === "-") zoomAt(1 / 1.3, VW / 2, VH / 2);
  else if (e.key === "ArrowLeft") { cam.x -= k; clampCam(); }
  else if (e.key === "ArrowRight") { cam.x += k; clampCam(); }
  else if (e.key === "ArrowUp") { cam.y -= k; clampCam(); }
  else if (e.key === "ArrowDown") { cam.y += k; clampCam(); }
});
addEventListener("resize", () => { if (!innerWidth || !innerHeight) return; const cxw = cam.x + VW / 2 / cam.z, cyw = cam.y + VH / 2 / cam.z; resize(); cam.x = cxw - VW / 2 / cam.z; cam.y = cyw - VH / 2 / cam.z; clampCam(); });
resize(); home();
window.BG = { cam, people, ve, punto };       // para las pruebas
requestAnimationFrame(frame);
