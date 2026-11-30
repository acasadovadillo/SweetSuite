/*
 * Odisea — Los lugares: el fondo detrás del avatar, dibujado aquí en SVG.
 * El horizonte queda al 74 % de la altura: ahí pisa el avatar.
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  const W = 1200, H = 900, S = 640;
  const az = (n) => { let h = (n * 2654435761) >>> 0; return () => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 1) >>> 0; return (h >>> 8) / 16777216; }; };
  const grad = (id, paradas, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${paradas.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ""}/>`).join("")}</linearGradient>`;
  const rect = (x, y, w, h, f, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`;

  function palmera(x, y, alto, color, incl = 0.12) {
    const cx = x + alto * incl, cy = y - alto, hojas = [];
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (0.02 + i * 0.12), l = alto * (0.40 + 0.06 * Math.sin(i * 2.3)), ex = cx + Math.cos(a) * l, ey = cy + Math.sin(a) * l * 0.55 + l * 0.32 * Math.abs(Math.cos(a));
      const mx = cx + Math.cos(a) * l * 0.55, my = cy + Math.sin(a) * l * 0.85 - l * 0.12;
      hojas.push(`<path d="M${cx} ${cy}Q${mx} ${my} ${ex} ${ey}Q${mx} ${my + l * 0.17} ${cx} ${cy}Z"/>`);
    }
    const g = alto * 0.028;
    return `<g fill="${color}"><path d="M${x - g} ${y}Q${x + alto * incl * 0.2} ${y - alto * 0.5} ${cx - g * 0.6} ${cy}L${cx + g * 0.6} ${cy}Q${x + alto * incl * 0.2 + g * 2} ${y - alto * 0.5} ${x + g} ${y}Z"/>${hojas.join("")}</g>`;
  }
  function edificios(sem, base, color, min, max, ventana, p = 0.35) {
    const r = az(sem); let x = -20, out = "";
    while (x < W) {
      const w = 60 + r() * 90, h = min + r() * (max - min);
      out += rect(x, base - h, w, h + 2, color);
      if (ventana) for (let vy = base - h + 16; vy < base - 22; vy += 22) for (let vx = x + 10; vx < x + w - 14; vx += 18) if (r() < p) out += rect(vx, vy, 8, 11, ventana, `opacity="${(0.35 + r() * 0.6).toFixed(2)}"`);
      x += w + r() * 14;
    }
    return out;
  }
  const sol = (x, y, r, c1, c2) => `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="url(#halo)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#sol)"/>` ;
  const defSol = (c1, c2) => grad("sol", [[0, c1], [1, c2]]) + `<radialGradient id="halo"><stop offset="0" stop-color="${c1}" stop-opacity=".55"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/></radialGradient>`;
  function nubes(sem, color, y0, y1, n = 7) {
    const r = az(sem); let o = "";
    for (let i = 0; i < n; i++) { const x = r() * W, y = y0 + r() * (y1 - y0), w = 120 + r() * 260; o += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${8 + r() * 12}" fill="${color}" opacity="${(0.10 + r() * 0.22).toFixed(2)}"/>`; }
    return o;
  }
  function brillos(sem, x, color, n = 34) {
    const r = az(sem); let o = "";
    for (let i = 0; i < n; i++) { const y = S + 4 + r() * 70, w = 10 + r() * 80 * (1 - (y - S) / 120); o += rect(x - w / 2 + (r() - 0.5) * 130, y, w, 2.2, color, `opacity="${(0.15 + r() * 0.5).toFixed(2)}" rx="1"`); }
    return o;
  }

  const L = {
    barrio: () => grad("c", [[0, "#5d7fb5"], [0.6, "#b9c4d6"], [1, "#e9d9c4"]]).replace(/^/, "<defs>") + grad("s", [[0, "#8d8a88"], [1, "#4f4d50"]]) + "</defs>" +
      rect(0, 0, W, H, "url(#c)") + nubes(3, "#ffffff", 60, 300) + edificios(11, S, "#a59a92", 120, 250, "#e8e3d8", 0.5) + edificios(5, S, "#7c726e", 60, 170, "#d9cfbf", 0.45) +
      rect(0, S - 34, W, 36, "#6f6a66") + rect(0, S, W, H - S, "url(#s)") + rect(0, S, W, 10, "#b3aea7") + [0, 1, 2, 3, 4].map((i) => rect(60 + i * 260, S + 110, 120, 8, "#d8d3c4", 'opacity=".55"')).join(""),
    gimnasio: () => "<defs>" + grad("c", [[0, "#20242d"], [1, "#363b47"]]) + grad("s", [[0, "#2a2c31"], [1, "#15161a"]]) + grad("luz", [[0, "#fff", 0.35], [1, "#fff", 0]]) + "</defs>" +
      rect(0, 0, W, H, "url(#c)") + [0, 1, 2, 3].map((i) => `<path d="M${130 + i * 290} 0h120l90 ${S}h-300z" fill="url(#luz)" opacity=".35"/>` + rect(130 + i * 290, 0, 120, 10, "#f4f1e6")).join("") +
      rect(60, 250, 1080, 300, "#4b5362") + rect(72, 262, 1056, 276, "#2c313c") + rect(72, 262, 1056, 276, "#8fa6c9", 'opacity=".13"') + rect(0, S - 14, W, 16, "#f572b4", 'opacity=".75"') +
      [120, 250, 380, 800, 930, 1060].map((x) => `<g fill="#101217"><rect x="${x - 4}" y="470" width="8" height="170"/><circle cx="${x}" cy="540" r="44"/><circle cx="${x}" cy="540" r="14" fill="#3a3f4a"/><circle cx="${x}" cy="610" r="30"/></g>`).join("") +
      rect(0, S, W, H - S, "url(#s)"),
    playa: () => "<defs>" + grad("c", [[0, "#3a4a86"], [0.38, "#b4638c"], [0.68, "#f08a6b"], [0.9, "#ffc98a"]]) + grad("m", [[0, "#e58f7c"], [0.5, "#8c5c86"], [1, "#54507f"]]) + grad("s", [[0, "#d9a878"], [1, "#a8744f"]]) + defSol("#fff1c9", "#ffb06b") + "</defs>" +
      rect(0, 0, W, H, "url(#c)") + nubes(8, "#ffd9c0", 120, 460, 9) + sol(820, S - 92, 72) + rect(0, S - 60, W, 74, "url(#m)") + brillos(4, 820, "#fff0cf").replace(/y="(\d+\.?\d*)"/g, (m, y) => `y="${(+y - 58).toFixed(1)}"`) +
      `<path d="M0 ${S}Q300 ${S - 10} 600 ${S + 4}T1200 ${S - 2}V${H}H0Z" fill="url(#s)"/><path d="M0 ${S}Q300 ${S - 10} 600 ${S + 4}T1200 ${S - 2}" fill="none" stroke="#fff3df" stroke-width="5" opacity=".7"/>` +
      palmera(110, S + 30, 430, "#3a2340", 0.16) + palmera(230, S + 14, 300, "#4a2b48", -0.1) + palmera(1110, S + 26, 380, "#3a2340", -0.14),
    neon: () => "<defs>" + grad("c", [[0, "#0d1030"], [0.55, "#3a1c55"], [0.85, "#a3386f"], [1, "#e8637a"]]) + grad("s", [[0, "#3b2346"], [1, "#100d1c"]]) + grad("r", [[0, "#ff4fa0", 0.55], [1, "#ff4fa0", 0]]) + grad("t", [[0, "#31d7d0", 0.5], [1, "#31d7d0", 0]]) + "</defs>" +
      rect(0, 0, W, H, "url(#c)") + edificios(21, S, "#231538", 180, 420, "#ffd48a", 0.30) + edificios(9, S, "#150e28", 90, 260, "#7ff0e6", 0.22) +
      rect(150, 330, 120, 10, "#ff4fa0") + rect(150, 350, 80, 10, "#31d7d0") + rect(930, 290, 14, 190, "#ff4fa0") + rect(955, 320, 14, 130, "#f6b94b") + `<circle cx="1075" cy="380" r="48" fill="none" stroke="#31d7d0" stroke-width="8"/>` +
      palmera(70, S + 20, 360, "#0a0716", 0.1) + palmera(1130, S + 20, 400, "#0a0716", -0.1) + rect(0, S, W, H - S, "url(#s)") + rect(120, S, 180, 200, "url(#r)") + rect(900, S, 200, 220, "url(#t)") + rect(0, S, W, 6, "#ff4fa0", 'opacity=".55"'),
    puerto: () => "<defs>" + grad("c", [[0, "#2f7fc0"], [0.6, "#9fd3ea"], [1, "#eaf6f4"]]) + grad("m", [[0, "#2aa5b5"], [1, "#12617f"]]) + grad("s", [[0, "#b08a63"], [1, "#6d5038"]]) + "</defs>" +
      rect(0, 0, W, H, "url(#c)") + nubes(14, "#ffffff", 80, 360, 9) + edificios(31, S - 60, "#c9d8df", 40, 120, "#8fb2c4", 0.4) + rect(0, S - 62, W, 70, "url(#m)") +
      [[130, 1], [390, 0.8], [760, 0.9], [1020, 1.15]].map(([x, k]) => `<g transform="translate(${x} ${S - 34}) scale(${k})"><path d="M-70 0H74L54 26H-52Z" fill="#f7f5ef"/><path d="M-70 0H74l-4 6H-66Z" fill="#c8483f"/><rect x="-34" y="-20" width="62" height="20" rx="4" fill="#e4e9ec"/><path d="M0 -20V-190L58 -30H6Z" fill="#fff" opacity=".92"/><path d="M-4 -24V-170L-46 -34Z" fill="#f2efe6" opacity=".9"/></g>`).join("") +
      rect(0, S, W, H - S, "url(#s)") + [...Array(14)].map((_, i) => `<path d="M${i * 100 - 60} ${H}L${330 + i * 42} ${S}" stroke="#4d3826" stroke-width="3" opacity=".5"/>`).join(""),
    atico: () => "<defs>" + grad("c", [[0, "#241a4d"], [0.45, "#8c3f7d"], [0.78, "#f0766f"], [1, "#ffc48a"]]) + grad("s", [[0, "#e9e2d8"], [1, "#a89f96"]]) + grad("a", [[0, "#5fe0da"], [1, "#1c8fa0"]]) + defSol("#ffe9c0", "#ff9d73") + "</defs>" +
      rect(0, 0, W, H, "url(#c)") + nubes(17, "#ffcfb8", 120, 380, 8) + sol(330, S - 150, 64) + edificios(41, S, "#5b2f63", 70, 260, "#ffd48a", 0.4) + edificios(44, S, "#3a1f4c", 40, 150, "#ffe3ad", 0.4) +
      rect(0, S - 78, W, 78, "#bfe9f0", 'opacity=".20"') + rect(0, S - 82, W, 6, "#f3efe9") + [...Array(9)].map((_, i) => rect(i * 150, S - 82, 4, 82, "#f3efe9", 'opacity=".7"')).join("") +
      rect(0, S, W, H - S, "url(#s)") + `<path d="M700 ${S + 24}H1260V${S + 96}H760Z" fill="url(#a)"/><path d="M700 ${S + 24}H1260" stroke="#fff" stroke-width="6" opacity=".8"/>` + palmera(80, S + 34, 260, "#2a1638", 0.12),
  };
  const cache = {};
  // El SVG como fondo (data:). «medio» si no se conoce
  function fondo(id) {
    const k = L[id] ? id : "barrio";
    if (!cache[k]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${L[k]()}</svg>`;
      cache[k] = `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}")`;
    }
    return cache[k];
  }
  // La luz de cada lugar, para el avatar
  const LUZ = {
    barrio: { sol: "#fff1dc", contra: "#cfe0ff", cielo: "#dfeaff", fuerza: 2.3, contraF: 0.9 },
    gimnasio: { sol: "#f6f1ff", contra: "#f572b4", cielo: "#b9c4dd", fuerza: 2.2, contraF: 1.3 },
    playa: { sol: "#ffd7a8", contra: "#ff7d6b", cielo: "#ffcfc0", fuerza: 2.5, contraF: 1.9 },
    neon: { sol: "#ffb6da", contra: "#31d7d0", cielo: "#9a7ad0", fuerza: 1.8, contraF: 2.4 },
    puerto: { sol: "#fff6e6", contra: "#bfe9ff", cielo: "#e4f5ff", fuerza: 2.7, contraF: 0.9 },
    atico: { sol: "#ffcf9e", contra: "#ff7aa0", cielo: "#f2bcd0", fuerza: 2.4, contraF: 2.0 },
  };
  OD.lugares = { fondo, LUZ, ids: Object.keys(L) };
})();
