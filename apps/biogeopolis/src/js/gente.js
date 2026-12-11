/*
 * Biogeópolis — La gente. Dibuja a una persona con los pies en (0,0), de unas
 * 64 unidades de alto y mirando a la derecha. Lo usan el mapa (los que están
 * quietos, en taller/) y la ciudad (los que andan).
 */
"use strict";
const Gente = (() => {
  const INK = "#2b211c";
  let x = null;
  const sombrea = (h, f) => { const n = parseInt(h.slice(1), 16); return `rgb(${(n >> 16) * f | 0},${(n >> 8 & 255) * f | 0},${(n & 255) * f | 0})`; };
  // Una curva cerrada que pasa por los puntos
  function suave(p) {
    const n = p.length; x.beginPath();
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!i) { const z = p[n - 1]; x.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } x.quadraticCurveTo(a[0], a[1], mx, my); }
    x.closePath();
  }
  function poli(p, col, w = 1.7) { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fillStyle = col; x.fill(); if (w) { x.lineWidth = w; x.stroke(); } }
  function mancha(p, col, w = 1.7) { suave(p); x.fillStyle = col; x.fill(); if (w) { x.lineWidth = w; x.stroke(); } }
  function bola(a, b, r, col, w = 1.6, ry) { x.beginPath(); x.ellipse(a, b, r, ry || r, 0, 0, 6.2832); x.fillStyle = col; x.fill(); if (w) { x.lineWidth = w; x.stroke(); } }
  // Un brazo o una pierna: dos tramos con la articulación redonda
  function miembro(p, w, col, col2, hasta = 1) {
    const va = (t) => { x.beginPath(); x.moveTo(p[0][0], p[0][1]); x.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]); };
    x.lineCap = "round"; va(); x.strokeStyle = INK; x.lineWidth = w + 3; x.stroke(); x.strokeStyle = col; x.lineWidth = w; x.stroke();
    if (col2) { // el resto, de otro color (piel bajo la manga o el pantalón corto)
      x.beginPath(); let k = 0; for (let t = hasta; t <= 1.001; t += (1 - hasta) / 4) { const u = 1 - t, a = u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], b = u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1]; k++ ? x.lineTo(a, b) : x.moveTo(a, b); }
      x.lineCap = "butt"; x.strokeStyle = col2; x.lineWidth = w; x.stroke(); x.lineCap = "round";
    }
    x.strokeStyle = INK;
  }
  const PELO = {
    corto: [[-11, 4], [-13, -5], [-7, -14], [3, -14], [11, -9], [10, -4], [5, -6.5], [1, -9], [-3, -4], [-7, 2]],
    melena: [[-11, 12], [-15, 2], [-13, -9], [-4, -15], [6, -14], [12, -8], [9, -6], [3, -9], [-3, -8], [-7, -2], [-8, 4], [-5, 11]],
    largo: [[-9, 24], [-15, 22], [-16, 0], [-12, -10], [-3, -15], [7, -13], [12, -7], [8, -6], [2, -9], [-4, -7], [-7, 2], [-5, 22]],
    calvo: [[-11, 5], [-13, -1], [-10, -5], [-7, -2], [-6, 4]],
    raya: [[-11, 4], [-13, -6], [-6, -13], [2, -13], [12, -10], [9, -5], [0, -8], [-5, -3], [-7, 3]],
  };
  function cabeza(L, parp) {
    x.save(); x.translate(1, -52);
    const P = L.pelo, hs = L.hs;
    // Lo de detrás de la cabeza
    if (hs === "coleta") mancha([[-8, -6], [-17, -6], [-23, 5], [-18, 13], [-14, 4], [-9, 0]], P);
    if (hs === "largo") mancha([[-9, -8], [-16, 4], [-14, 24], [-2, 25], [7, 22], [9, 4], [4, -10]], sombrea(P, 0.85));
    if (hs === "trenzas") { miembro([[-8, 0], [-14, 8], [-13, 18]], 4.5, P); }
    if (hs === "peluca") for (const [a, b] of [[-9, 10], [-11, 3], [-10, -5], [-5, -11], [2, -12], [8, -9]]) bola(a, b, 5.5, P);
    if (hs === "afro") for (const [a, b] of [[-11, 2], [-13, -6], [-8, -13], [0, -16], [8, -13], [11, -6]]) bola(a, b, 6.5, P);
    if (hs === "rizo") for (const [a, b] of [[-10, 8], [-12, 1], [-11, -6]]) bola(a, b, 5, P);
    // La cabeza
    mancha([[-9.5, -4], [-5, -11], [4, -11.5], [10, -6], [9.5, 2], [6, 9.5], [-1, 10], [-8, 5]], L.piel);
    x.globalAlpha = 0.45; bola(2.5, 4, 2.8, "#e0705f", 0, 1.9); x.globalAlpha = 1;
    // La nariz, las orejas, los ojos
    x.beginPath(); x.moveTo(8.6, -2); x.quadraticCurveTo(14, 0.5, 12.4, 3); x.quadraticCurveTo(10.5, 4.4, 8.4, 3.4); x.fillStyle = L.piel; x.fill(); x.lineWidth = 1.5; x.stroke();
    bola(-6.5, 1.5, 2.3, L.piel, 1.4, 2.8);
    x.fillStyle = INK; x.strokeStyle = INK; x.lineWidth = 1.3;
    if (parp) { x.beginPath(); x.moveTo(0.8, -1.5); x.lineTo(3.6, -1.5); x.moveTo(6, -1.5); x.lineTo(8.4, -1.5); x.stroke(); }
    else { bola(2.4, -1.6, 1.25, INK, 0); bola(7.2, -1.6, 1.25, INK, 0); }
    x.beginPath(); x.moveTo(0.8, -5); x.quadraticCurveTo(2.4, -6, 4, -5); x.moveTo(6.4, -5.2); x.quadraticCurveTo(7.6, -5.8, 8.8, -4.8); x.lineWidth = 1.1; x.stroke();
    x.beginPath(); x.moveTo(2.8, 5.6); x.quadraticCurveTo(5.4, L.serio ? 5.2 : 8, 7.8, 5.4); x.lineWidth = 1.3; x.stroke();
    if (L.gafas) { x.lineWidth = 1.2; x.beginPath(); x.arc(2, -1.2, 3.4, 0, 6.3); x.moveTo(11.5, -1.2); x.arc(8.4, -1.2, 3.1, 0, 6.3); x.moveTo(-1.4, -1.2); x.lineTo(-6, -0.5); x.stroke(); }
    if (L.barba) mancha(L.barba === 2 ? [[-7, 1], [-6, 10], [-1, 19], [6, 19], [10, 10], [9, 4.5], [5, 8], [1, 5]] : [[-6, 2], [-4, 9], [2, 13], [8, 10], [9, 4.5], [5, 8], [0, 5]], P);
    if (L.bigote) mancha([[2, 4], [9, 3.4], [11, 6], [6, 5.8], [1, 7]], P, 1.2);
    // El pelo de delante
    if (PELO[hs]) mancha(PELO[hs], P);
    if (hs === "coleta" || hs === "mono" || hs === "trenzas") mancha(PELO.raya, P);
    if (hs === "mono") bola(-7, -15, 5.5, P);
    if (hs === "trenzas") miembro([[7, -4], [12, 6], [9, 16]], 4, P);
    if (hs === "punta") poli([[-11, 3], [-15, -4], [-10, -6], [-13, -14], [-5, -12], [-2, -19], [2, -12], [8, -17], [8, -10], [13, -9], [9, -5], [3, -7], [-3, -5], [-7, 2]], P);
    if (hs === "rizo" || hs === "afro") for (const [a, b] of [[-8, -7], [-3, -11], [4, -11], [8.5, -8]]) bola(a, b, hs === "afro" ? 5.5 : 4.6, P);
    if (hs === "peluca") for (const [a, b] of [[-7, -7], [-1, -10], [5, -10]]) bola(a, b, 4.2, P);
    // Gorros
    const G = L.gorro, gc = L.gc || "#c8402f";
    if (G === "paja") { mancha([[-19, -5], [-8, -9], [8, -9], [19, -5], [8, -2.5], [-8, -2.5]], "#e9c877"); mancha([[-9, -7], [-8, -16], [0, -19], [8, -16], [9, -7], [0, -5]], "#e9c877"); }
    if (G === "explorador") { mancha([[-17, -6], [-8, -8.5], [8, -8.5], [16, -6], [8, -3.5], [-8, -3.5]], "#b99a63"); mancha([[-9, -7], [-9, -16], [0, -18], [9, -15], [9, -7], [0, -5]], "#c9ab74"); }
    if (G === "casco") { mancha([[-11, -5], [-11, -14], [0, -19], [10, -14], [11, -5], [0, -7]], "#f0c53a"); x.beginPath(); x.moveTo(0, -17); x.lineTo(1, -7); x.stroke(); }
    if (G === "gorra") { mancha([[-11, -4], [-11, -13], [-1, -17], [9, -13], [11, -6], [0, -7]], gc); mancha([[6, -8], [18, -7], [18, -4.5], [7, -4.5]], gc); }
    if (G === "lana") { mancha([[-12, -3], [-12, -13], [-1, -19], [10, -13], [11, -5], [0, -7]], gc); bola(-1, -19, 3.5, "#fff8ec"); }
    if (G === "boina") mancha([[-13, -7], [-14, -13], [-2, -17], [11, -13], [11, -7], [0, -9]], gc);
    if (G === "chistera") { poli([[-8, -9], [-9, -27], [8, -27], [7, -9]], "#39435c"); mancha([[-15, -9], [0, -12], [14, -9], [0, -5]], "#39435c"); }
    if (G === "bano") mancha([[-11, 0], [-12, -10], [-2, -14], [9, -11], [10, -5], [0, -6], [-7, 1]], gc);
    x.restore();
  }
  function persona(ctx, L, o = {}) {
    x = ctx; const t = o.t || 0, pose = o.pose || "pie", f = o.f || 0;
    x.save(); x.lineJoin = "round"; x.lineCap = "round"; x.strokeStyle = INK; x.lineWidth = 1.7;
    const sent = pose === "sentado", an = pose === "anda", baja = sent ? 11 : 0;
    if (!sent && pose !== "nada") { x.globalAlpha = 0.2; x.fillStyle = "#3a2428"; x.beginPath(); x.ellipse(2, 0, 15, 5, 0, 0, 6.3); x.fill(); x.globalAlpha = 1; }
    if (an) x.translate(0, -Math.abs(Math.sin(f)) * 1.6);
    if (pose === "nada") { x.beginPath(); x.rect(-40, -90, 90, 66); x.clip(); x.translate(0, -2 + Math.sin(t * 2) * 1.2); }
    const tp = L.ropa || "camiseta", larga = tp === "bata" || tp === "abrigo" || tp === "tunica", falda = tp === "vestido" || tp === "falda";
    const pan = falda || tp === "tunica" || tp === "bano" ? L.piel : L.pan, corto = L.corto && !larga && !falda ? L.piel : null;
    const zap = L.zap || "#3b2c28", cam = tp === "bano" ? L.piel : L.cam, manga = (L.mc || tp === "vestido" || tp === "tunica") ? L.piel : null;
    const colM = tp === "bata" ? "#fbf8ef" : cam;
    const pie = (a, b) => { x.fillStyle = zap; x.beginPath(); x.moveTo(a - 3.5, b - 3.4); x.quadraticCurveTo(a + 3, b - 5, a + 7, b - 0.8); x.quadraticCurveTo(a + 8, b + 1.4, a + 4, b + 1.4); x.lineTo(a - 3.2, b + 1.2); x.quadraticCurveTo(a - 5, b - 1, a - 3.5, b - 3.4); x.fill(); x.lineWidth = 1.4; x.stroke(); };
    const pierna = (cx, fx, fy, kx) => { const hy = -25 + baja; miembro([[cx, hy], sent ? [cx + 15, hy - 1.5] : [(cx + fx) / 2 + (kx || 1.5), (hy + fy) / 2 + 1], [fx, fy - 2]], 5.4, pan, corto, 0.45); pie(fx, fy); };
    const brazo = (sx, hx, hy, ex, ey) => { miembro([[sx, -38], [ex, ey], [hx, hy]], 4.6, colM, manga, 0.45); bola(hx, hy, 2.7, L.piel, 1.4); };
    // El brazo de atrás
    x.save(); x.translate(0, baja);
    if (L.mochila) mancha([[-7, -40], [-16, -39], [-18, -28], [-15, -22], [-7, -23]], L.mochila);
    const s = Math.sin(f);
    if (pose === "arriba") brazo(5, 13, -62, 13, -46); else if (pose === "empuja") brazo(5, 19, -33, 10, -32); else if (an) brazo(5, 7 + s * 8, -22, 8 + s * 2, -30); else if (pose === "lee") brazo(5, 14, -30, 10, -28); else brazo(5, 10, -23, 11, -32);
    x.restore();
    // Las piernas
    if (sent) { pierna(3, 13, 1); pierna(-2, 9, 2); }
    else if (an) { const p = (k) => [Math.sin(f + k) * 10, -Math.max(0, Math.cos(f + k)) * 5]; const a = p(3.14), b = p(0); pierna(2, 1 + a[0], a[1], 3); pierna(-1, b[0], b[1], 3); }
    else if (pose === "corre") { pierna(2, 15, -3, 5); pierna(-1, -14, -7, 4); }
    else { pierna(3, 5, 0); pierna(-3, -4, 1); }
    // El cuerpo
    x.save(); x.translate(0, baja);
    const fin = tp === "tunica" ? -3 : larga ? -12 : -22, an2 = sent && (larga || falda) ? -20 : fin;
    if (tp === "bata") { mancha([[-8, -41], [0, -43], [8, -41], [9, -28], [9.5, an2], [0, an2 + 1.5], [-10, an2], [-9.5, -28]], "#fbf8ef"); poli([[-2.5, -42], [2, -27], [5.5, -42]], L.cam, 1.3); x.beginPath(); x.moveTo(2, -27); x.lineTo(2.5, an2); x.lineWidth = 1.2; x.stroke(); }
    else if (larga) mancha([[-8, -41], [0, -43], [8, -41], [9, -28], [10, an2], [0, an2 + 1.5], [-11, an2], [-9.5, -28]], L.cam);
    else if (falda) { mancha([[-7, -32], [7, -32], [13, sent ? -20 : -13], [0, sent ? -18 : -10.5], [-12, sent ? -20 : -13]], tp === "vestido" ? L.cam : L.pan); mancha([[-7.5, -41], [0, -43], [7.5, -41], [7, -29], [-7, -29]], L.cam); if (tp === "vestido") { x.beginPath(); x.moveTo(-6, -30); x.lineTo(6.5, -30); x.lineWidth = 1.2; x.stroke(); } }
    else {
      mancha([[-8, -40.5], [0, -43], [8, -40.5], [8.5, -30], [7.5, -21], [0, -20], [-7.5, -21], [-8.5, -30]], cam);
      if (tp === "peto") { poli([[-5, -33], [6, -33], [7.5, -20.5], [-7, -20.5]], L.pan, 1.4); x.beginPath(); x.moveTo(-5, -33); x.lineTo(-6, -41); x.moveTo(6, -33); x.lineTo(6, -41); x.lineWidth = 2.4; x.strokeStyle = L.pan; x.stroke(); x.strokeStyle = INK; }
      if (tp === "rayas") { x.strokeStyle = L.ray || "#fff8ec"; x.lineWidth = 2; for (const k of [-37, -32.5, -28]) { x.beginPath(); x.moveTo(-7, k); x.quadraticCurveTo(0, k + 1.5, 7.2, k); x.stroke(); } x.strokeStyle = INK; }
      if (tp === "sudadera") { x.lineWidth = 1.2; x.beginPath(); x.moveTo(-3, -25); x.lineTo(-1.5, -30); x.lineTo(5, -30); x.lineTo(6.5, -25); x.stroke(); }
      if (tp === "bano") poli([[-7.5, -27], [8, -27], [7.5, -19.5], [-7, -19.5]], L.pan, 1.4);
    }
    if (L.bufanda) mancha([[-7, -43], [0, -44], [8, -43], [8, -38.5], [0, -37.5], [-8, -38.5]], L.bufanda);
    cabeza(L, (t * 0.9 + (o.n || 0)) % 4.3 < 0.14 && t > 0);
    // El brazo de delante y lo que lleva
    const pr = L.prop;
    const mano = pose === "saluda" ? [13, -60 + Math.sin(t * 8) * 2, 17, -44] : pose === "arriba" ? [-12, -63, -14, -46] : pose === "apunta" ? [24, -44, 12, -36] : pose === "lee" ? [11, -27, -2, -24] : pose === "trabaja" ? [15, -30 + Math.sin(t * 6) * 2, 4, -26] : pose === "empuja" ? [17, -30, 2, -27] : pose === "pesca" ? [13, -32, 3, -26] : an ? [-5 - s * 9, -22, -8 - s * 3, -30] : sent ? [7, -22, -8, -27] : [-9, -22, -12, -31];
    brazo(-5, mano[0], mano[1], mano[2], mano[3]);
    const [hx, hy] = mano;
    x.save(); x.translate(hx, hy); x.lineWidth = 1.5;
    if (pr === "libro") { poli([[-5, -6], [2, -4], [2, 5], [-5, 3]], "#c8402f"); poli([[2, -4], [9, -6], [9, 3], [2, 5]], "#fff8ec"); }
    else if (pr === "tabla") poli([[-4, -7], [7, -8], [8, 6], [-3, 7]], "#f6ecd2");
    else if (pr === "lupa") { x.lineWidth = 2.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(5, -6); x.stroke(); x.globalAlpha = 0.85; bola(8.5, -10.5, 5, "#cfeaf6", 1.8); x.globalAlpha = 1; }
    else if (pr === "martillo") { x.lineWidth = 4; x.beginPath(); x.moveTo(-1, 3); x.lineTo(5, -14); x.stroke(); x.lineWidth = 2; x.strokeStyle = "#a9793f"; x.stroke(); x.strokeStyle = INK; x.lineWidth = 1.5; poli([[-1, -17], [11, -13], [10, -9.5], [-1.5, -13]], "#8d949c"); }
    else if (pr === "matraz") { poli([[-2, -10], [2, -10], [2, -4], [7, 5], [-7, 5], [-2, -4]], "#dff1ee"); poli([[-3.5, -1], [3.5, -1], [7, 5], [-7, 5]], L.liq || "#5fc08a", 1); }
    else if (pr === "cana") { x.lineWidth = 1.8; x.beginPath(); x.moveTo(-3, 4); x.quadraticCurveTo(22, -24, 40, -26); x.stroke(); x.lineWidth = 0.8; x.beginPath(); x.moveTo(40, -26); x.lineTo(43, 22); x.stroke(); bola(43, 23, 2.4, "#c8402f", 1); }
    else if (pr === "globo") { const gx = 5 + Math.sin(t * 1.3 + (o.n || 0)) * 2; x.lineWidth = 0.9; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(-3, -20, gx, -36); x.stroke(); bola(gx, -47, 9, L.gl || "#e04f3f", 1.6, 11); x.globalAlpha = 0.5; bola(gx - 3, -51, 2, "#ffffff", 0, 3); x.globalAlpha = 1; }
    else if (pr === "red") { if (hx < 0) x.scale(-1, 1); x.lineWidth = 2.2; x.beginPath(); x.moveTo(-2, 4); x.lineTo(11, -22); x.stroke(); mancha([[6, -24], [18, -24], [22, -36], [14, -44], [6, -34]], "rgba(255,255,255,.65)"); }
    else if (pr === "bolsa") mancha([[-4, 1], [4, 1], [7, 13], [0, 15], [-7, 13]], L.bc || "#d9a441");
    else if (pr === "helado") { poli([[-2.5, -2], [3, -2], [0.5, 6]], "#d9a35c"); bola(0.2, -4.5, 4, "#f4b6c2"); }
    else if (pr === "regadera") { poli([[-6, 2], [5, 2], [5, 12], [-6, 12]], "#4f93b8"); x.lineWidth = 2.4; x.beginPath(); x.moveTo(5, 9); x.lineTo(13, 1); x.stroke(); }
    else if (pr === "pala") { x.lineWidth = 2.4; x.beginPath(); x.moveTo(-3, -12); x.lineTo(4, 16); x.stroke(); mancha([[0, 14], [8, 12], [9, 22], [4, 25], [1, 21]], "#8d949c"); }
    else if (pr === "pelota") bola(0, 4, 7, "#f3efe4");
    else if (pr === "movil") poli([[-2, -6], [4, -7], [5, 2], [-1, 3]], "#3a4250");
    else if (pr === "flor") { x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 2); x.lineTo(3, -10); x.stroke(); for (let k = 0; k < 5; k++) bola(3 + Math.cos(k * 1.257) * 3.4, -12 + Math.sin(k * 1.257) * 3.4, 2.4, "#e86fa0", 0.9); bola(3, -12, 1.8, "#f0c53a", 0); }
    x.restore();
    if (L.escafandra) { x.globalAlpha = 0.4; bola(2, -53, 18, "#cfeaf6", 2, 17); x.globalAlpha = 1; x.lineWidth = 2; x.strokeStyle = "#fff"; x.beginPath(); x.ellipse(-2, -53, 13, 12, 0, 3.4, 4.5); x.stroke(); x.strokeStyle = INK; x.lineWidth = 1.5; }
    if (pr === "prismaticos") { poli([[4, -55], [17, -55], [17, -49.5], [4, -49.5]], "#3a4250"); }
    x.restore();
    x.restore();
  }
  // Una persona cualquiera
  const PIEL = ["#f6cfae", "#f2bd97", "#e8ac83", "#c98a5e", "#a1683f", "#6f4529", "#f8d9c0"], PEL = ["#3a2a22", "#231a18", "#6b4226", "#a5652f", "#d8a546", "#efc968", "#c24e2c", "#8d8780", "#e8e2d6", "#3f6fa8", "#8f4aa0", "#e0608f"];
  const CAM = ["#c8402f", "#e0863a", "#f0c53a", "#4f9a4a", "#2f8f95", "#3f78b8", "#7a4ea3", "#e58aa5", "#f4ecd8", "#55606e", "#8fb8a0", "#d9694f", "#9cc2dc"], PAN = ["#39557f", "#5f4a3c", "#2f3a4a", "#8a6a48", "#6d7f5a", "#b9a27c", "#7a3f3a", "#4d4d57"];
  function alguien(r) {
    const u = (l) => l[Math.floor(r() * l.length)];
    const L = { piel: u(PIEL), pelo: PEL[Math.min(PEL.length - 1, Math.floor(r() * r() * 14))], cam: u(CAM), pan: u(PAN) };
    L.hs = u(["corto", "corto", "melena", "largo", "mono", "coleta", "rizo", "afro", "punta", "raya", "trenzas", "calvo"]);
    L.ropa = u(["camiseta", "camiseta", "sudadera", "rayas", "peto", "vestido", "falda", "abrigo"]);
    if (["corto", "calvo", "punta"].includes(L.hs) && (L.ropa === "vestido" || L.ropa === "falda")) L.ropa = "sudadera";
    if (r() < 0.35) L.mc = true; if (r() < 0.28) L.corto = true; if (r() < 0.2) L.gafas = true;
    if ((L.hs === "corto" || L.hs === "calvo" || L.hs === "raya") && r() < 0.35) L.barba = 1;
    if (r() < 0.16) { L.gorro = u(["gorra", "lana", "paja", "boina", "explorador"]); L.gc = u(CAM); }
    if (r() < 0.25) L.mochila = u(CAM); if (r() < 0.12) L.bufanda = u(CAM);
    const q = r(); if (q < 0.4) L.prop = u(["libro", "tabla", "lupa", "globo", "bolsa", "helado", "movil", "flor", "red", "prismaticos"]);
    L.zap = u(["#3b2c28", "#7a3a2e", "#f1ead9", "#39557f", "#c8402f"]);
    return L;
  }
  return { persona, alguien, PIEL, PEL, CAM, PAN };
})();
if (typeof module !== "undefined") module.exports = Gente;
