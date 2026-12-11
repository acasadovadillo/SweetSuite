/*
 * Biogeópolis — El terreno: el mar, la playa, el río con su isla, y las zonas
 * de hierba, nieve, arena y roca.
 */
"use strict";
const X0 = -1000, X1 = 5800, W = X1 - X0, H = 3400;   // el mapa va de X0 a X1
const ZONAS = [];
const TONO = { hierba: "#a3ab6c", bosque: "#8f9d5f", nieve: "#eef3f6", arena: "#e6cf96", roca: "#a5978a", lava: "#85746c", plaza: "#c8b79d", losas: "#b9ac9c" };
// Todo el terreno se tuerce igual, para que nada quede de regla y todo siga casando
const des = ([x, y]) => [x + ruido(x / 190, y / 190, 21) * 46 + ruido(x / 70, y / 70, 22) * 14, y + ruido(x / 190, y / 190, 23) * 34 + ruido(x / 70, y / 70, 24) * 10];
const tuerce = (pts, curva = true) => { const a = caja_; caja_ = null; const q = muestrea(pts, true, curva, 24).map(des); caja_ = a; return q; };
const rasga = (pts) => pts.map(([x, y]) => [x + ruido(x / 26, y / 26, 31) * 13, y + ruido(x / 26, y / 26, 32) * 9]);
// Un suelo con borde de tinta, más oscuro hacia los bordes
function zona(tipo, pts, o = {}) {
  if (!o.recta) pts = rasga(tuerce(pts)); ZONAS.push({ tipo, pts });
  suelo(() => {
    if (o.alto) { const q = muestrea(pts.map(([x, y]) => [x, y + o.alto]), true, o.recta ? 0 : 1, 12); if (!caja_) { camino(q); c.fillStyle = osc(TONO[tipo], 0.35); c.fill(); tinta(q, true, 2.4); } }
    const q = muestrea(pts, true, o.recta ? 0 : 1, 12); if (caja_) return;
    camino(q); c.fillStyle = o.col || TONO[tipo]; c.fill(); if (o.w) tinta(q, true, o.w); else if (tipo === "nieve") tinta(q, true, 1.6, "rgba(43,33,28,.4)");
    c.save(); camino(q); c.clip(); const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    const mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, r = Math.max(b[2] - b[0], (b[3] - b[1]) * 1.5) * 0.62, g = c.createRadialGradient(mx, my, r * 0.2, mx, my, r); g.addColorStop(0, "rgba(255,250,200,.14)"); g.addColorStop(0.6, "rgba(60,50,40,0)"); g.addColorStop(1, "rgba(50,50,40,.1)"); c.fillStyle = g; c.fillRect(b[0] - 40, b[1] - 40, b[2] - b[0] + 80, b[3] - b[1] + 80);
    c.fillStyle = c.createPattern(motas, "repeat"); c.fillRect(b[0] - 40, b[1] - 40, b[2] - b[0] + 80, b[3] - b[1] + 80);
    const n = (b[2] - b[0]) * (b[3] - b[1]) / 2600;
    for (let i = 0; i < n; i++) { const x = entre(b[0], b[2]), y = entre(b[1], b[3]); if (tipo === "hierba" || tipo === "bosque") linea([[x, y], [x + entre(-2, 2), y - entre(4, 8)]], { w: 1.1, col: R() < 0.7 ? "rgba(40,80,30,.4)" : "rgba(220,240,150,.5)" }); else if (tipo === "arena") arco(x, y, entre(6, 16), 3, 3.4, 6, { w: 1, col: "rgba(140,100,50,.35)" }); else if (tipo === "roca" || tipo === "lava") { if (R() < 0.4) linea([[x, y], [x + entre(5, 16), y + entre(-6, 6)], [x + entre(16, 26), y + entre(-4, 8)]], { w: 1, col: "rgba(43,33,28,.35)" }); } else if (tipo === "plaza" || tipo === "losas") { if (R() < 0.45) { const s = entre(12, 22); linea([[x - s, y], [x, y + s * 0.577], [x + s, y]], { w: 1, col: "rgba(43,33,28,.28)" }); } } }
    c.restore();
  });
}
// ── La base: tierra de calle, con manchas y losas sueltas ──
suelo(() => { mide(X0, 0); mide(X1, H); if (caja_) return; c.fillStyle = "#b7a189"; c.fillRect(X0 - 20, -20, W + 40, H + 40); c.fillStyle = c.createPattern(motas, "repeat"); c.fillRect(X0 - 20, -20, W + 40, H + 40);
  for (let i = 0; i < 340; i++) { const x = X0 + R() * W, y = R() * H, r = entre(60, 260); c.save(); c.translate(x, y); c.scale(1, 0.5); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); const k = R() < 0.5 ? "255,240,215" : "90,60,60"; g.addColorStop(0, `rgba(${k},.1)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fill(); c.restore(); } });
for (let i = 0; i < 340; i++) suelo(() => { const x = X0 + R() * W, y = R() * H, s = entre(16, 30); for (let k = 0; k < 5; k++) { const a = x + entre(-60, 60), b = y + entre(-36, 36); linea([[a - s, b], [a - s * 0.2, b + s * 0.5], [a + s, b - 3]], { w: 1, col: "rgba(60,40,32,.3)" }); if (R() < 0.6) linea([[a - s, b], [a - s * 0.1, b - s * 0.5], [a + s * 0.8, b - s * 0.25]], { w: 1, col: "rgba(60,40,32,.26)" }); } });

// ── El mar y la playa ──
zona("arena", [[-1080, -60], [1430, -60], [1300, 150], [1150, 290], [1030, 410], [850, 510], [730, 640], [540, 740], [420, 880], [230, 970], [-20, 1085], [-260, 1140], [-500, 1210], [-760, 1310], [-1080, 1420]]);
const MAR = [[-1090, -80], [1260, -80], [1150, 110], [1010, 220], [900, 340], [720, 420], [600, 560], [420, 640], [300, 780], [140, 860], [-40, 930], [-260, 985], [-500, 1050], [-760, 1150], [-1090, 1270]];
const AGUAS = [];
function agua(pts, o = {}) {
  pts = tuerce(pts);
  AGUAS.push(pts);
  suelo(() => {
    const q = muestrea(pts, true, true, 12); if (caja_) return;
    if (!o.dulce) { c.save(); c.translate(10, 14); camino(q); c.fillStyle = "rgba(250,252,250,.75)"; c.fill(); c.restore(); c.save(); c.translate(5, 7); camino(q); c.fillStyle = "#a9dcee"; c.fill(); c.restore(); }
    camino(q); c.fillStyle = o.col || AGUA; c.fill(); tinta(q, true, o.dulce ? 2.4 : 1.6, o.dulce ? TINTA : "rgba(40,90,130,.55)");
    c.save(); camino(q); c.clip(); const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    if (!o.dulce) { const g = c.createLinearGradient(900, 420, 250, 60); g.addColorStop(0, "rgba(160,225,240,.5)"); g.addColorStop(0.4, "rgba(60,150,210,0)"); g.addColorStop(1, "rgba(25,75,140,.5)"); c.fillStyle = g; c.fillRect(-1100, -100, 2600, 1500); }
    c.fillStyle = c.createPattern(motas, "repeat"); c.globalAlpha = 0.5; c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); c.globalAlpha = 1;
    for (let i = 0; i < (b[2] - b[0]) * (b[3] - b[1]) / 16000; i++) { const x = entre(b[0], b[2]), y = entre(b[1], b[3]); c.save(); c.globalAlpha = 0.18; c.fillStyle = R() < 0.5 ? "#bfe8f7" : "#1f6fae"; c.beginPath(); c.ellipse(x, y, entre(30, 90), entre(5, 13), 0.1, 0, 6.3); c.fill(); c.restore(); }
    olas(b[0], b[1], b[2] - b[0], b[3] - b[1], (b[2] - b[0]) * (b[3] - b[1]) / 5200); c.restore();
  }, "agua");
}
agua(MAR);

// ── Las zonas ──
zona("nieve", [[1290, 180], [1420, 20], [1620, -50], [1980, -50], [1960, 150], [1830, 330], [1800, 500], [1660, 640], [1460, 620], [1300, 480], [1240, 320]]);
zona("roca", [[2010, 150], [2180, 20], [2420, 60], [2480, 260], [2420, 480], [2220, 560], [2030, 480], [1960, 300]]);
zona("lava", [[2560, 360], [2640, 180], [2880, 60], [3120, 160], [3200, 380], [3120, 560], [2900, 640], [2660, 560]]);
zona("roca", [[3260, 300], [3420, 140], [3640, 160], [3780, 320], [3720, 500], [3500, 580], [3300, 480]]);
zona("hierba", [[3840, 120], [3980, -60], [4960, -60], [5000, 320], [4900, 660], [4700, 800], [4420, 720], [4260, 560], [3960, 440]]);
zona("arena", [[4010, 1040], [4120, 860], [4380, 790], [4640, 820], [4860, 830], [5010, 960], [4980, 1160], [4800, 1260], [4560, 1270], [4250, 1260], [4080, 1180]]);
zona("losas", [[3540, 960], [3680, 830], [3900, 790], [4010, 900], [3960, 1080], [3760, 1140], [3580, 1080]]);
zona("hierba", [[3520, 1300], [3660, 1180], [3920, 1200], [4040, 1320], [3960, 1460], [3720, 1500], [3540, 1420]]);
zona("bosque", [[4060, 1420], [4220, 1310], [4480, 1310], [4800, 1320], [4960, 1420], [4960, 1600], [4800, 1700], [4560, 1720], [4260, 1660], [4080, 1560]]);
zona("hierba", [[440, 1230], [620, 1090], [880, 1070], [1080, 1180], [1060, 1370], [860, 1480], [580, 1460], [430, 1360]]);
zona("hierba", [[1200, 1180], [1380, 1040], [1660, 1060], [1800, 1180], [1740, 1380], [1520, 1480], [1260, 1420], [1160, 1300]]);
zona("roca", [[-40, 1240], [200, 1200], [420, 1300], [520, 1480], [420, 1640], [200, 1720], [-40, 1700], [-150, 1580], [-160, 1370]]);
zona("hierba", [[980, 1640], [1200, 1530], [1520, 1560], [1700, 1680], [1640, 1860], [1420, 1960], [1120, 1920], [960, 1790]]);
zona("bosque", [[20, 1790], [240, 1740], [560, 1720], [840, 1820], [900, 2000], [760, 2200], [480, 2300], [160, 2280], [-40, 2260], [-130, 2110], [-120, 1910]]);
zona("hierba", [[-1080, 2560], [-800, 2490], [-480, 2470], [-160, 2540], [240, 2480], [560, 2560], [860, 2700], [980, 2900], [860, 3120], [560, 3220], [320, 3300], [200, 3460], [-1080, 3460]]);
zona("hierba", [[1000, 2760], [1240, 2600], [1560, 2640], [1660, 2820], [1640, 3060], [1420, 3200], [1120, 3180], [960, 3000]]);
zona("hierba", [[1740, 2780], [1960, 2640], [2280, 2720], [2380, 2900], [2280, 3120], [2000, 3220], [1780, 3120], [1700, 2940]]);
zona("hierba", [[3020, 1700], [3180, 1560], [3440, 1540], [3640, 1660], [3620, 1860], [3400, 1960], [3140, 1920], [3010, 1820]]);
zona("plaza", [[3700, 1800], [3860, 1640], [4100, 1660], [4190, 1820], [4080, 1990], [3860, 2020], [3720, 1940]]);
zona("losas", [[2080, 2330], [2280, 2180], [2560, 2240], [2640, 2400], [2500, 2560], [2220, 2560], [2080, 2460]]);
zona("plaza", [[2480, 2010], [2680, 1870], [2960, 1920], [3050, 2070], [2920, 2210], [2640, 2200]]);
zona("losas", [[4220, 2440], [4380, 2280], [4660, 2260], [4860, 2320], [4930, 2470], [4860, 2620], [4600, 2700], [4320, 2640]]);
zona("plaza", [[3140, 2760], [3340, 2600], [3640, 2640], [3740, 2800], [3640, 2980], [3360, 3020], [3180, 2920]]);
zona("hierba", [[3820, 2960], [3980, 2800], [4320, 2800], [4520, 2940], [4480, 3140], [4240, 3240], [3940, 3180], [3820, 3080]]);
zona("hierba", [[1900, 1450], [2080, 1310], [2400, 1180], [2700, 1300], [2900, 1440], [2760, 1580], [2400, 1740], [2080, 1590]]);

// Los lados
zona("nieve", [[-930, 260], [-850, 130], [-630, 80], [-430, 120], [-340, 240], [-350, 400], [-450, 500], [-660, 540], [-850, 490], [-940, 380]], { alto: 18 });
zona("bosque", [[-1080, 1600], [-860, 1500], [-560, 1490], [-310, 1570], [-220, 1720], [-300, 1890], [-560, 1980], [-860, 1970], [-1080, 1930]], { col: "#84985a" });
zona("hierba", [[-960, 2110], [-700, 2040], [-420, 2060], [-240, 2160], [-260, 2330], [-480, 2430], [-760, 2440], [-960, 2360], [-1020, 2230]]);
zona("lava", [[5080, -60], [5880, -60], [5880, 600], [5640, 680], [5340, 660], [5120, 560], [5040, 300]], { col: "#c08a68" });
zona("arena", [[5120, 880], [5280, 810], [5420, 850], [5440, 1000], [5330, 1110], [5160, 1080]], { col: "#cdb48a" });
zona("hierba", [[5090, 1440], [5280, 1330], [5560, 1310], [5880, 1360], [5880, 1800], [5600, 1860], [5280, 1830], [5110, 1680]]);
zona("plaza", [[5060, 2080], [5240, 1950], [5560, 1930], [5880, 1980], [5880, 2460], [5560, 2510], [5220, 2470], [5070, 2300]]);
zona("hierba", [[5020, 2860], [5160, 2700], [5460, 2620], [5880, 2660], [5880, 3220], [5540, 3270], [5200, 3220], [5040, 3060]]);

// ── El río ──
const cinta = (pts, w) => { pts = pts.slice(); const q = [], n = pts.length; const g = (i) => pts[Math.max(0, Math.min(n - 1, i))]; for (let i = 0; i < n - 1; i++) { const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2); for (let s = 0; s < 8; s++) { const t = s / 8, t2 = t * t, t3 = t2 * t, f = (m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t2 + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t3); q.push([f(0), f(1)]); } } q.push(pts[n - 1]); for (let i = 0; i < q.length; i++) q[i] = des(q[i]); const A = [], B = []; q.forEach(([x, y], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), k = w / 2 * (1 + 0.1 * ruido(x / 90, y / 90, 6)); A.push([x - dy / l * k, y + dx / l * k]); B.push([x + dy / l * k, y - dx / l * k]); }); const tapa = (i, j) => { const [x, y] = q[i], [a, b] = q[j], t0 = Math.atan2(y - b, x - a); return Array.from({ length: 7 }, (_, k) => { const t = t0 + Math.PI / 2 - Math.PI * (k + 1) / 8; return [x + Math.cos(t) * w / 2, y + Math.sin(t) * w / 2]; }); }; const n2 = q.length - 1; return A.concat(tapa(n2, n2 - 1), B.reverse(), tapa(0, 1)); };
const RIO = [
  cinta([[1540, 585], [1700, 690], [1860, 790], [2070, 890], [2240, 1000], [2400, 1085]], 100),
  cinta([[2400, 1085], [2200, 1170], [1960, 1290], [1790, 1440], [1950, 1600], [2180, 1730], [2400, 1835]], 104),
  cinta([[2400, 1085], [2620, 1180], [2860, 1300], [3010, 1440], [2870, 1600], [2620, 1730], [2400, 1835]], 104),
  cinta([[4190, 420], [3960, 600], [3700, 740], [3480, 870], [3250, 980], [3060, 1130], [2860, 1280]], 96),
  cinta([[2400, 1835], [2200, 1960], [1960, 2080], [1740, 2220], [1480, 2360], [1200, 2530], [960, 2650], [700, 2780], [520, 2880]], 112),
  cinta([[320, 3040], [160, 3150], [20, 3250], [-180, 3290], [-420, 3250], [-660, 3280], [-880, 3330], [-1110, 3360]], 100),
];
const CHARCA = [[130, 2940], [260, 2810], [480, 2770], [680, 2830], [740, 2950], [640, 3070], [420, 3120], [220, 3080]];
const LAGO = [[4060, 300], [4150, 180], [4330, 120], [4500, 150], [4520, 270], [4380, 350], [4200, 430], [4090, 400]];
AGUAS.push(...RIO);
suelo(() => {
  const qs = RIO.map((p) => muestrea(p, true, true, 10)); if (caja_) return;
  qs.forEach((q) => tinta(q, true, 5)); qs.forEach((q) => { camino(q); c.fillStyle = "#b9afa3"; c.fill(); });
  qs.forEach((q) => { c.save(); camino(q); c.clip(); // el muro de la orilla, y el agua más abajo
    for (let i = 0; i < q.length; i += 5) { const [x, y] = q[i]; linea([[x, y], [x + entre(-2, 2), y + 24]], { w: 1.1, col: "rgba(43,33,28,.45)" }); }
    const dy = 23; qs.forEach((r) => tinta(r.map(([x, y]) => [x, y + dy]), true, 4)); qs.forEach((r) => { camino(r.map(([x, y]) => [x, y + dy])); c.fillStyle = AGUA; c.fill(); });
    for (const r of qs) { const s = r.map(([x, y]) => [x, y + dy]); c.save(); camino(s); c.clip(); for (let i = 0; i < s.length; i += 2) { const [x, y] = s[i]; c.globalAlpha = 0.2; c.fillStyle = i % 4 ? "#1f6fae" : "#c4ecf9"; c.beginPath(); c.ellipse(x + entre(-50, 50), y + entre(-30, 30), entre(20, 60), entre(4, 9), entre(-0.5, 0.5), 0, 6.3); c.fill(); } c.globalAlpha = 1; for (let i = 0; i < s.length; i += 2) { const [x, y] = s[i]; olas(x - 60, y - 40, 100, 80, 1); } c.restore(); }
    c.restore(); });
}, "agua");
agua(CHARCA, { dulce: 1 });
agua(LAGO, { dulce: 1 });
suelo(() => olas(1900, 1230, 300, 160, 12), "suelo");
