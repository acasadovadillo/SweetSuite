/*
 * Biogeópolis — La ciudad: el mapa en teselas y, encima, su gente, las barcas,
 * los pájaros y el humo. Todo se pinta en un lienzo; no se guarda nada.
 */
"use strict";
const B = window.BIO;
const INK = "#3a2d27";
const L0W = B.levels[0][0], L0H = B.levels[0][1];
const F = L0W / B.W;                       // unidades de diseño -> píxeles del nivel 0
const TILE = B.tile, NLEV = B.levels.length;

// ---------- proyección isométrica (igual que el generador) ----------
function proj(x, y, z) {
  return [(B.CX + (x - y) * B.TW2) * F, (B.CY + (x + y) * B.TH2 - (z || 0) * B.ZU) * F];
}

// ---------- lienzo y cámara ----------
const cv = document.getElementById("c"), ctx = cv.getContext("2d");
let DPR = 1, VW = 0, VH = 0;
const cam = { x: 0, y: 0, z: 0.1 };       // x,y: esquina superior izquierda en px de nivel 0; z: px de pantalla por px de nivel 0
let zmin = 0.05;
const ZMAX = 1.8;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR;
  zmin = Math.min(VW / L0W, VH / L0H);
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
  const wx = cam.x + sx / cam.z, wy = cam.y + sy / cam.z;
  cam.z *= f; clampCam();
  cam.x = wx - sx / cam.z; cam.y = wy - sy / cam.z; clampCam();
}

// ---------- teselas ----------
const cache = new Map();
function tile(k, tx, ty) {
  const key = k + "/" + tx + "_" + ty;
  let im = cache.get(key);
  if (!im) {
    im = new Image(); im.decoding = "async"; im.src = "tiles/" + key + ".jpg";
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
  const [lw, lh] = B.levels[k];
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
  ecologia: ["¡Al contenedor amarillo!", "Una sola salud", "Cuidemos la charca"],
  externos: ["El viento erosiona la roca", "¡Un meandro!", "Esto es una duna barjana"],
  historia_tierra: ["¡Un ammonites!", "Los estratos de abajo son más antiguos", "4.540 millones de años…"],
  cartografia: ["Esto es una falla normal", "Mira las curvas de nivel", "¿Dónde está el norte?"],
  rocas: ["Esto raya el vidrio: cuarzo", "¡Pirita, el oro de los tontos!", "Ígnea, sedimentaria o metamórfica"],
  recursos: ["Reducir, reutilizar, reciclar", "Energía renovable ☀", "¿Cuánto queda en el yacimiento?"],
  mar: ["¡Qué arrecife tan bonito!", "El agua salada es el 97 %", "¡Una ballena!"],
  atmosfera: ["Hoy sube el CO₂", "¿Lloverá mañana?", "La capa de ozono nos protege"],
  tectonica: ["¡Ha temblado!", "Pangea se rompió", "Corteza, manto y núcleo"],
  montana: ["¡Qué frío!", "Este valle tiene forma de U", "Un bloque errático"],
  universo: ["¡Saturno!", "¿Hay vida en otros planetas?", "El Sol es una estrella"],
  volcan: ["¡Cuidado con la lava!", "El magma sube por la chimenea", "¡Erupción!"],
  vegetal: ["La fotosíntesis da oxígeno", "Las abejas polinizan", "Xilema y floema"],
  genetica: ["3 amarillos : 1 verde", "Adenina con timina", "Selección natural"],
  microbios: ["¡Lávate las manos!", "Antibióticos solo con receta", "Cortamos con CRISPR"],
  animal_fis: ["¡Muuu!", "Los rumiantes tienen 4 estómagos", "Ovíparos y vivíparos"],
  biomoleculas: ["¡ATP, energía!", "Las enzimas aceleran reacciones", "Glucosa + oxígeno"],
  habitos: ["¡Gol!", "Fruta y verdura cada día", "A dormir 9 horas"],
  cuerpo: ["El corazón late 70 veces por minuto", "206 huesos", "¡Respira hondo!"],
  salud: ["Me toca la vacuna", "Los anticuerpos nos defienden", "Dona sangre"],
  riesgos: ["¡Alerta por inundación!", "Plan de emergencia", "Cuidado, desprendimientos"],
  karst: ["¡Estalactitas!", "El agua disuelve la caliza", "Una dolina"],
  suelo: ["Horizonte A, el más fértil", "¡Lombrices!", "El suelo tarda siglos en formarse"],
  conservacion: ["¡Un lince ibérico!", "Especie amenazada", "Lo devolvemos a la naturaleza"],
  nervioso: ["¡Qué neurona tan larga!", "Cinco sentidos", "El cerebro manda"],
  reproduccion: ["Cigoto, mórula, blástula", "Respeto e igualdad", "Infórmate en el centro joven"],
  hominidos: ["¡Un cráneo de Homo antecessor!", "Atapuerca", "Caminamos sobre dos piernas"],
  hongos: ["¡No la toques, es venenosa!", "Los líquenes son simbiosis", "Micorrizas"],
  humedal: ["¡Flamencos!", "Silencio, que se asustan", "Agua dulce"],
  biotec: ["¡La oveja Dolly!", "Maíz transgénico", "PCR en marcha"],
  residuos: ["El agua sale limpia", "¡Separa los residuos!", "Depuradora"],
  microscopico: ["¡Un tardígrado!", "Las diatomeas tienen sílice", "Al microscopio"],
  calle: ["¿Vamos al volcán?", "¡Qué ciudad tan grande!", "¿Dónde está la célula?", "¡Hola!"]
};

// ---------- personas ----------
const P2 = s => new Path2D(s);
const PATHS = {
  legWalkA: P2("M-3 -22L-9 -1L-4 0L1 -18Z"), legWalkB: P2("M1 -22L8 -2L3 0L-2 -18Z"),
  legs: P2("M-6 -22L-6 -1L-1 -1L-1 -20Z M1 -20L1 -1L6 -1L6 -22Z"),
  coat: P2("M-9 -42Q-10 -30 -11 -14L11 -14Q10 -30 9 -42Q0 -46 -9 -42Z"),
  top: P2("M-8 -41Q-9 -33 -8 -27L8 -27Q9 -33 8 -41Q0 -45 -8 -41Z"),
  skirt: P2("M-8 -28L-12 -16L12 -16L8 -28Z"),
  shirt: P2("M-8 -41Q-9 -31 -8 -21L8 -21Q9 -31 8 -41Q0 -45 -8 -41Z"),
  hairLong: P2("M-9 -54Q-10 -40 -7 -36L7 -36Q10 -40 9 -54Z"),
  hairTop: P2("M-8.6 -55Q-8 -64 0 -63.5Q8 -64 8.6 -55Q4 -59 -1 -58Q-6 -57 -8.6 -55Z"),
  pony: P2("M7 -58Q14 -54 11 -45Q9 -50 6 -53Z"),
  bald: P2("M-8.4 -53Q-9 -58 -6 -59L-6 -52Z M8.4 -53Q9 -58 6 -59L6 -52Z"),
  beard: P2("M-7 -53Q-6 -44 0 -43Q6 -44 7 -53Q3 -48 0 -48Q-3 -48 -7 -53Z"),
  helmet: P2("M-10 -57Q-9 -67 0 -67Q9 -67 10 -57Z"),
  explorer: P2("M-7 -58Q-6 -66 0 -66Q6 -66 7 -58Z"),
  cap: P2("M-8 -57Q-7 -65 0 -65Q7 -65 8 -57Z"), capPeak: P2("M6 -58L14 -57L8 -55Z"),
  mouth: P2("M-1.5 -50.3Q0 -49.4 1.5 -50.3"),
  boat: P2("M-40 -6h80l-12 16h-56z")
};
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  r = Math.round(r * f); g = Math.round(g * f); b = Math.round(b * f);
  return "rgb(" + r + "," + g + "," + b + ")";
}
function circle(x, y, r, fill, stroke) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.stroke(); }
}
function fillStroke(p, fill) { ctx.fillStyle = fill; ctx.fill(p); ctx.stroke(p); }
function arm(x, y, ang, col, skin, up) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const sgn = x < 0 ? -1 : 1;
  ctx.beginPath();
  if (up) { ctx.moveTo(0, 0); ctx.quadraticCurveTo(6 * sgn, -8, 6 * sgn, -16); }
  else { ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5 * -sgn, 8, -4 * -sgn, 16); }
  ctx.lineCap = "round"; ctx.lineWidth = 6.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
  ctx.lineWidth = 1.6; ctx.strokeStyle = INK;
  circle(up ? 6 * sgn : 4 * sgn, up ? -17 : 17, 2.6, skin, true);
  ctx.restore();
}

const people = B.people.map((a, i) => {
  const [x, y, area, title, theme, L] = a;
  const look = { skin: L[0], hair: L[1], shirt: L[2], pants: L[3], hs: L[4], skirt: L[5], coat: L[6], walk: L[7],
                 beard: L[8], hat: L[9], glasses: L[10], prop: L[11] };
  const big = (area[2] - area[0]) * (area[3] - area[1]) > 4;
  return { x, y, area, title, theme, look, seed: i * 1.7, flip: (i % 2) === 0, mode: "idle",
           timer: Math.random() * 4, tx: x, ty: y, speed: 0.55 + Math.random() * 0.5, mobile: big && !title,
           say: null, sayT: 0, act: 0 };
});

// zonas tapadas por edificios, árboles y paneles: nadie camina por ellas
const OC = B.occ, OCB = Uint8Array.from(atob(OC.bits), ch => ch.charCodeAt(0));
function blocked(x, y) {
  const i = Math.floor((x - y - OC.A0) / OC.ST), j = Math.floor((x + y - OC.B0) / OC.ST);
  if (i < 0 || j < 0 || i >= OC.na || j >= OC.nb) return true;
  const k = i * OC.nb + j;
  return (OCB[k >> 3] >> (7 - (k & 7))) & 1;
}
function pickTarget(p) {
  const [a, b, c, d] = p.area;
  for (let n = 0; n < 12; n++) {
    const tx = a + Math.random() * (c - a), ty = b + Math.random() * (d - b);
    if (!blocked(tx, ty) && !blocked((tx + p.x) / 2, (ty + p.y) / 2)) { p.tx = tx; p.ty = ty; return true; }
  }
  p.tx = p.x; p.ty = p.y; return false;
}
const lastSay = {};
function update(p, dt) {
  p.timer -= dt;
  if (p.sayT > 0) { p.sayT -= dt; if (p.sayT <= 0) p.say = null; }
  if (p.mode === "walk") {
    const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
    const step = p.speed * dt;
    if (dist <= step) { p.x = p.tx; p.y = p.ty; p.mode = "idle"; p.timer = 1 + Math.random() * 4; return; }
    const nx = p.x + dx / dist * step, ny = p.y + dy / dist * step;
    if (blocked(nx, ny)) { p.mode = "idle"; p.timer = 0.5 + Math.random(); return; }
    p.x = nx; p.y = ny;
    const sdx = (dx - dy);                       // desplazamiento horizontal en pantalla
    if (Math.abs(sdx) > 1e-3) p.flip = sdx < 0;
    return;
  }
  if (p.timer <= 0) {
    const r = Math.random();
    if (p.mobile && r < 0.55) { pickTarget(p); p.mode = "walk"; return; }
    if (r < 0.70) { p.mode = "wave"; p.timer = 1.5 + Math.random() * 1.5; }
    else if (r < 0.85 && (p.look.coat || p.look.prop === "clipboard" || p.look.prop === "hammer")) { p.mode = "work"; p.timer = 2 + Math.random() * 3; }
    else { p.mode = "idle"; p.timer = 2 + Math.random() * 4; if (!p.mobile && Math.random() < .4) { pickTarget(p); p.mode = "walk"; } }
    if (Math.random() < 0.08) {
      const list = SAY[p.theme] || SAY.calle;
      let k = Math.floor(Math.random() * list.length);
      if (list.length > 1 && lastSay[p.theme] === k) k = (k + 1) % list.length;
      lastSay[p.theme] = k;
      p.say = list[k]; p.sayT = 3.5;
    }
  }
}

function drawPerson(p, sx, sy, s, t) {
  const L = p.look;
  if (s * 66 < 14) {                                    // muy lejos: figura mínima
    ctx.fillStyle = L.shirt; ctx.fillRect(sx - 4 * s, sy - 42 * s, 8 * s, 22 * s);
    ctx.fillStyle = L.skin; ctx.fillRect(sx - 3.5 * s, sy - 60 * s, 7 * s, 8 * s);
    return;
  }
  const walking = p.mode === "walk";
  const ph = walking ? Math.sin(t * 10 * p.speed + p.seed) : 0;
  ctx.save();
  ctx.translate(sx, sy - (walking ? Math.abs(ph) * 1.6 * s : 0));
  ctx.scale(p.flip ? -s : s, s);
  ctx.lineJoin = "round"; ctx.lineWidth = 1.6; ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.ellipse(0, 1, 13, 4.5, 0, 0, 6.2832); ctx.fillStyle = INK; ctx.fill(); ctx.globalAlpha = 1;
  // piernas
  if (walking) {
    for (const [hx, a, col] of [[-3.5, ph * 0.45, L.pants], [3.5, -ph * 0.45, shade(L.pants, .85)]]) {
      ctx.save(); ctx.translate(hx, -22); ctx.rotate(a);
      ctx.beginPath(); ctx.rect(-2.6, 0, 5.2, 21); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2a2220"; ctx.fillRect(-3.5, 19, 8, 3.2);
      ctx.restore();
    }
  } else {
    fillStroke(PATHS.legs, L.pants);
    ctx.fillStyle = "#2a2220"; ctx.fillRect(-8, -2, 7, 3); ctx.fillRect(1, -2, 7, 3);
  }
  // cuerpo
  if (L.coat) {
    fillStroke(PATHS.coat, "#fbfbf7");
    ctx.beginPath(); ctx.moveTo(-3, -42); ctx.lineTo(0, -34); ctx.lineTo(3, -42); ctx.fillStyle = L.shirt; ctx.fill();
  } else if (L.skirt) { fillStroke(PATHS.top, L.shirt); fillStroke(PATHS.skirt, shade(L.shirt, .8)); }
  else fillStroke(PATHS.shirt, L.shirt);
  // brazos
  const sc = L.coat ? "#fbfbf7" : shade(L.shirt, .88);
  const swing = walking ? -ph * 0.5 : 0;
  arm(-8, -40, swing, sc, L.skin, false);
  if (p.mode === "wave") arm(8, -40, Math.sin(t * 9 + p.seed) * 0.35, sc, L.skin, true);
  else if (p.mode === "work") arm(8, -40, -0.6 + Math.sin(t * 7 + p.seed) * 0.35, sc, L.skin, false);
  else arm(8, -40, -swing, sc, L.skin, false);
  // cabeza
  ctx.fillStyle = L.skin; ctx.fillRect(-2.5, -46, 5, 5);
  if (L.hs === "long") fillStroke(PATHS.hairLong, L.hair);
  circle(0, -54, 8.5, L.skin, true);
  if (L.hs === "short" || L.hs === "long" || L.hs === "pony" || L.hs === "bun") fillStroke(PATHS.hairTop, L.hair);
  if (L.hs === "curly") for (const [cx, cy] of [[-6, -60], [0, -63], [6, -60], [-8, -55], [8, -55]]) circle(cx, cy, 4, L.hair, true);
  if (L.hs === "bun") circle(0, -65, 4.2, L.hair, true);
  if (L.hs === "pony") fillStroke(PATHS.pony, L.hair);
  if (L.hs === "bald") { ctx.fillStyle = L.hair; ctx.fill(PATHS.bald); }
  // cara (parpadea de vez en cuando)
  const blink = ((t + p.seed) % 4.3) < 0.13;
  ctx.fillStyle = INK;
  if (blink) { ctx.fillRect(-3.6, -54.3, 2.4, 0.9); ctx.fillRect(1.4, -54.3, 2.4, 0.9); }
  else { circle(2.5, -54, 1.2, INK); circle(-2.5, -54, 1.2, INK); }
  ctx.lineWidth = 1; ctx.stroke(PATHS.mouth);
  if (L.glasses) { ctx.beginPath(); ctx.arc(-2.6, -54, 2.4, 0, 6.28); ctx.moveTo(5, -54); ctx.arc(2.6, -54, 2.4, 0, 6.28); ctx.stroke(); }
  ctx.lineWidth = 1.6;
  if (L.beard) fillStroke(PATHS.beard, L.hair);
  if (L.hat === "helmet") { fillStroke(PATHS.helmet, "#f2c230"); ctx.beginPath(); ctx.rect(-11, -58, 22, 2.5); ctx.fillStyle = "#f2c230"; ctx.fill(); ctx.stroke(); }
  else if (L.hat === "explorer") { fillStroke(PATHS.explorer, "#c9a86a"); ctx.beginPath(); ctx.ellipse(0, -58, 13, 3, 0, 0, 6.28); ctx.fillStyle = "#c9a86a"; ctx.fill(); ctx.stroke(); }
  else if (L.hat === "cap") { fillStroke(PATHS.cap, L.shirt); fillStroke(PATHS.capPeak, L.shirt); }
  // objetos
  const pr = L.prop;
  if (pr === "book") { ctx.beginPath(); ctx.rect(-17, -30, 9, 11); ctx.fillStyle = "#c0392b"; ctx.fill(); ctx.stroke(); }
  else if (pr === "clipboard") { ctx.beginPath(); ctx.rect(-19, -33, 10, 13); ctx.fillStyle = "#f6efe0"; ctx.fill(); ctx.stroke(); }
  else if (pr === "magnifier") { ctx.beginPath(); ctx.moveTo(12, -24); ctx.lineTo(16, -31); ctx.lineWidth = 2.2; ctx.stroke(); ctx.lineWidth = 1.6; circle(18, -35, 5, "#cfeaf6", true); }
  else if (pr === "hammer") { ctx.beginPath(); ctx.moveTo(12, -24); ctx.lineTo(18, -40); ctx.strokeStyle = "#7a4e2e"; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.rect(14, -44, 9, 4); ctx.fillStyle = "#8a8f96"; ctx.fill(); ctx.stroke(); }
  else if (pr === "flask") { ctx.beginPath(); ctx.moveTo(14, -34); ctx.lineTo(16, -34); ctx.lineTo(16, -29); ctx.lineTo(20, -21); ctx.lineTo(10, -21); ctx.lineTo(14, -29); ctx.closePath(); ctx.fillStyle = "#9be0b8"; ctx.fill(); ctx.stroke(); }
  else if (pr === "binoculars") { ctx.beginPath(); ctx.rect(-6, -58, 12, 6); ctx.fillStyle = "#3a3a3a"; ctx.fill(); ctx.stroke(); }
  else if (pr === "net") { ctx.beginPath(); ctx.moveTo(12, -24); ctx.lineTo(24, -50); ctx.strokeStyle = "#7a4e2e"; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(26, -55, 6, 7, 0, 0, 6.28); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fill(); ctx.stroke(); }
  else if (pr === "balloon") {
    const bx = 18 + Math.sin(t * 1.3 + p.seed) * 2, by = -88 + Math.cos(t * 1.1 + p.seed) * 2;
    ctx.beginPath(); ctx.moveTo(14, -57); ctx.lineTo(bx, by + 8); ctx.lineWidth = 1; ctx.stroke(); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(bx, by, 7, 9, 0, 0, 6.28); ctx.fillStyle = ["#e74c3c", "#3498db", "#f1c40f"][Math.floor(p.seed) % 3]; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function bubble(text, x, y) {
  ctx.font = "700 13px 'Open Sans', system-ui, sans-serif";
  const w = ctx.measureText(text).width + 16, h = 24;
  const bx = x - w / 2, by = y - h - 8;
  ctx.fillStyle = "#fffaf0"; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h - 1); ctx.lineTo(x, by + h + 7); ctx.lineTo(x + 5, by + h - 1); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x, by + h + 7); ctx.lineTo(x + 5, by + h); ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, by + h / 2 + 1);
}

// ---------- barcas ----------
const boats = [];
for (const c of B.canalsX) for (let k = 0; k < 7; k++) boats.push({ ax: "y", c: c + (k % 2 ? .9 : -.9), p: -230 + k * 70, v: (k % 2 ? 1 : -1) * (0.6 + Math.random() * .4), look: people[k * 37 % people.length].look });
for (const c of B.canalsY) for (let k = 0; k < 7; k++) boats.push({ ax: "x", c: c + (k % 2 ? .9 : -.9), p: -230 + k * 70, v: (k % 2 ? 1 : -1) * (0.6 + Math.random() * .4), look: people[k * 53 % people.length].look });
function updBoat(b, dt) { b.p += b.v * dt; if (b.p > 250 || b.p < -250) b.v = -b.v; }
function drawBoat(b, t) {
  const x = b.ax === "y" ? b.c : b.p, y = b.ax === "y" ? b.p : b.c;
  const [X, Y] = proj(x, y, -0.7);
  const s = cam.z * F;
  const sx = (X - cam.x) * cam.z, sy = (Y - cam.y) * cam.z + Math.sin(t * 2 + b.p) * 1.5 * s;
  if (sx < -100 || sy < -100 || sx > VW + 100 || sy > VH + 100) return;
  ctx.save(); ctx.translate(sx, sy); ctx.scale(s, s);
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.fillStyle = "#b07a4a"; ctx.fill(PATHS.boat); ctx.stroke(PATHS.boat);
  ctx.beginPath(); ctx.moveTo(-30, 4); ctx.lineTo(-52, 12 + Math.sin(t * 3) * 4); ctx.lineWidth = 3; ctx.strokeStyle = "#7a4e2e"; ctx.stroke();
  ctx.restore();
  drawPerson({ look: b.look, mode: "work", seed: b.p, flip: b.v < 0, speed: 1 }, sx, sy - 2 * s, s * .9, t);
}

// ---------- pájaros ----------
const birds = [];
for (let k = 0; k < 9; k++) birds.push({ x: Math.random() * L0W, y: Math.random() * L0H * .8, vx: (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 60), vy: -10 + Math.random() * 20, n: 3 + Math.floor(Math.random() * 4) });
function drawBirds(t, dt) {
  ctx.strokeStyle = INK; ctx.lineCap = "round";
  for (const b of birds) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -500) b.x = L0W + 400; if (b.x > L0W + 500) b.x = -400;
    if (b.y < -300) b.y = L0H; if (b.y > L0H + 300) b.y = 0;
    const s = cam.z * F * 1.2;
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

// ---------- humo, vapor, géiser, fuente y ballenas ----------
const parts = [];
const emit = B.emitters.map(e => ({ kind: e[0], x: e[1] * F, y: e[2] * F, t: Math.random() * 5 }));
function updEmit(dt) {
  for (const e of emit) {
    e.t += dt;
    if (e.kind === "smoke" && Math.random() < dt * 3) parts.push({ x: e.x + (Math.random() - .5) * 40, y: e.y - 20, vx: 20 + Math.random() * 30, vy: -60 - Math.random() * 30, r: 30, gr: 30, life: 6, age: 0, col: "#cfc8c1" });
    if (e.kind === "steam" && Math.random() < dt * 2.5) parts.push({ x: e.x, y: e.y - 20, vx: 30 + Math.random() * 20, vy: -45, r: 26, gr: 28, life: 5, age: 0, col: "#f6f6f6" });
    if (e.kind === "fountain" && Math.random() < dt * 40) { const a = Math.random() * 6.28; parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * 70, vy: -190, g: 380, r: 9, gr: 0, life: 0.9, age: 0, col: "#bfe8f7" }); }
    const cyc = e.t % 9;
    if (e.kind === "geyser" && cyc < 3 && Math.random() < dt * 40) parts.push({ x: e.x + (Math.random() - .5) * 14, y: e.y, vx: (Math.random() - .5) * 40, vy: -420 - Math.random() * 120, g: 320, r: 7, gr: 4, life: 2.4, age: 0, col: "#ffffff" });
    const cw = e.t % 8;
    if (e.kind === "spout" && cw < 1.2 && Math.random() < dt * 30) parts.push({ x: e.x, y: e.y, vx: (Math.random() - .5) * 60, vy: -200, g: 260, r: 5, gr: 2, life: 1.2, age: 0, col: "#e6f6fd" });
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.age += dt;
    if (q.age > q.life) { parts.splice(i, 1); continue; }
    q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.gr * dt;
  }
}
function drawParts() {
  ctx.lineWidth = 1.5; ctx.strokeStyle = INK;
  for (const q of parts) {
    const sx = (q.x - cam.x) * cam.z, sy = (q.y - cam.y) * cam.z, r = q.r * cam.z;
    if (sx < -r || sy < -r || sx > VW + r || sy > VH + r) continue;
    ctx.globalAlpha = Math.max(0, 1 - q.age / q.life) * .9;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(.8, r), 0, 6.2832); ctx.fillStyle = q.col; ctx.fill();
    if (q.r > 12) ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---------- bucle ----------
let paused = false, showNames = false, last = performance.now(), T = 0;
let mouse = { x: -1, y: -1 }, hovered = null;
const tip = document.getElementById("tip"), zoomLbl = document.getElementById("zoom");
// Detrás de otra app de SweetSuite el marco sigue vivo: ahí no se pinta, que gasta batería
const marco = (() => { try { return window.frameElement; } catch (e) { return null; } })();
function frame(now) {
  if (marco && !marco.classList.contains("activo")) { last = now; requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) { T += dt; for (const p of people) update(p, dt); for (const b of boats) updBoat(b, dt); updEmit(dt); }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = "#d3c8b3"; ctx.fillRect(0, 0, VW, VH);
  drawTiles();
  for (const b of boats) drawBoat(b, T);
  // personas visibles, de atrás adelante
  const s = cam.z * F, vis = [];
  for (const p of people) {
    const [X, Y] = proj(p.x, p.y, 0);
    const sx = (X - cam.x) * cam.z, sy = (Y - cam.y) * cam.z;
    if (sx < -60 || sx > VW + 60 || sy < -10 || sy > VH + 120 * s + 20) continue;
    p.sx = sx; p.sy = sy; vis.push(p);
  }
  vis.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  for (const p of vis) drawPerson(p, p.sx, p.sy, s, T);
  drawParts();
  drawBirds(T, paused ? 0 : dt);
  // bocadillos y nombres
  if (s * 66 > 34) for (const p of vis) if (p.say) bubble(p.say, p.sx, p.sy - 72 * s);
  if (showNames) for (const p of vis) if (p.title) bubble(p.title, p.sx, p.sy - 72 * s);
  // ratón
  hovered = null;
  if (mouse.x >= 0) {
    let best = 1e9;
    for (const p of vis) {
      const dx = p.sx - mouse.x, dy = (p.sy - 36 * s) - mouse.y;
      const d = dx * dx + dy * dy, lim = Math.max(10, 36 * s);
      if (d < lim * lim && d < best) { best = d; hovered = p; }
    }
  }
  if (hovered && hovered.title) {
    tip.style.display = "block"; tip.textContent = hovered.title;
    tip.style.left = (mouse.x + 14) + "px"; tip.style.top = (mouse.y + 14) + "px";
  } else tip.style.display = "none";
  zoomLbl.textContent = Math.round(cam.z / Math.max(VW / L0W, VH / L0H) * 100) + " %";
  requestAnimationFrame(frame);
}

// ---------- interacción ----------
let drag = null, pinch = null;
cv.addEventListener("wheel", e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; cv.classList.add("drag"); });
cv.addEventListener("pointermove", e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (drag && !pinch) { cam.x = drag.cx - (e.clientX - drag.x) / cam.z; cam.y = drag.cy - (e.clientY - drag.y) / cam.z; clampCam(); }
});
cv.addEventListener("pointerup", () => { drag = null; cv.classList.remove("drag"); });
cv.addEventListener("pointerleave", () => { mouse.x = -1; });
cv.addEventListener("dblclick", e => zoomAt(2, e.clientX, e.clientY));
cv.addEventListener("touchstart", e => {
  if (e.touches.length === 2) {
    const [a, b] = e.touches;
    pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: cam.z };
  }
}, { passive: true });
cv.addEventListener("touchmove", e => {
  if (pinch && e.touches.length === 2) {
    const [a, b] = e.touches;
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2;
    zoomAt(pinch.z * d / pinch.d / cam.z, mx, my);
  }
}, { passive: true });
cv.addEventListener("touchend", e => { if (e.touches.length < 2) pinch = null; });
document.getElementById("zin").onclick = () => zoomAt(1.6, VW / 2, VH / 2);
document.getElementById("zout").onclick = () => zoomAt(1 / 1.6, VW / 2, VH / 2);
document.getElementById("home").onclick = home;
document.getElementById("pause").onclick = e => { paused = !paused; e.target.setAttribute("aria-pressed", paused); e.target.textContent = paused ? "Seguir" : "Pausa"; };
document.getElementById("names").onclick = e => { showNames = !showNames; e.target.setAttribute("aria-pressed", showNames); };
addEventListener("keydown", e => {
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
window.BG = { cam, people };       // para las pruebas
requestAnimationFrame(frame);
