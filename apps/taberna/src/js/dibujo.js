/*
 * Taberna — El dibujo del mapa, como un mapa de rol pintado a mano.
 *
 * Por debajo el mapa sigue siendo de casillas (para mover fichas, la visión y
 * la niebla), pero se pinta orgánico: cada terreno es una mancha con los
 * bordes redondeados e irregulares (un filtro que difumina las casillas,
 * las mueve con ruido y las vuelve a cortar), rellena con su textura: losas,
 * hierba, tierra, agua con su orilla, lava. Encima, los árboles, los muros
 * con su sombra y las puertas, giradas según el muro.
 * Los caminos y los ríos a mano alzada («trazos») van en curvas suaves.
 *
 *   TB.dibujo.terreno(m, src, opc) → { defs, capas }   (trozos de SVG)
 *   TB.dibujo.trazo(puntos)        → el «d» de una curva por esos puntos
 *   TB.dibujo.simplificar(puntos, tolerancia)
 *
 * src: { celdas, trazos } (lo que se está pintando, si lo hay). opc.rapido:
 * sin el grano de encima (mientras se arrastra).
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const C = 32;

  // Un número «al azar» fijo para cada casilla (así no cambia al repintar)
  function azar(x, y, k) {
    let h = (x * 374761393 + y * 668265263 + (k || 0) * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const r1 = (n) => Math.round(n * 10) / 10;

  // ── Las texturas (cada una, un azulejo que se repite) ──
  function texturas() {
    const T = 64, sem = (i, k) => azar(i, 7, k);
    let hierba = "", tierra = "", agua = "", lava = "", losas = "", piedra = "";
    for (let i = 0; i < 26; i++) {
      const x = r1(sem(i, 1) * T), y = r1(sem(i, 2) * T), c = sem(i, 3) < 0.5 ? "#6d9a52" : "#3f6a35";
      hierba += `<path d="M${x} ${y}l1.6-5.5M${x + 2} ${y}l.2-6.5M${x + 3.5} ${y}l1.8-4.8" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>`;
    }
    for (let i = 0; i < 14; i++) hierba += `<circle cx="${r1(sem(i, 4) * T)}" cy="${r1(sem(i, 5) * T)}" r="${r1(1.5 + sem(i, 6) * 3)}" fill="${sem(i, 7) < 0.5 ? "#5e8c4b" : "#4b7840"}" opacity=".7"/>`;
    for (let i = 0; i < 22; i++) tierra += `<ellipse cx="${r1(sem(i, 8) * T)}" cy="${r1(sem(i, 9) * T)}" rx="${r1(0.8 + sem(i, 10) * 2)}" ry="${r1(0.6 + sem(i, 11) * 1.4)}" fill="${sem(i, 12) < 0.6 ? "#977a51" : "#cdb183"}"/>`;
    for (let i = 0; i < 9; i++) { const x = r1(sem(i, 13) * T), y = r1(sem(i, 14) * T); agua += `<path d="M${x} ${y}q4-3 8 0t8 0" stroke="#5d9ccf" stroke-width="1.3" fill="none" opacity=".55" stroke-linecap="round"/>`; }
    for (let i = 0; i < 8; i++) { const x = r1(sem(i, 15) * T), y = r1(sem(i, 16) * T); lava += `<path d="M${x} ${y}l${r1(sem(i, 17) * 10 - 5)} 6l${r1(sem(i, 18) * 10 - 5)} 7" stroke="#ffc14d" stroke-width="2" fill="none" stroke-linecap="round"/>`; }
    for (let i = 0; i < 5; i++) lava += `<ellipse cx="${r1(sem(i, 19) * T)}" cy="${r1(sem(i, 20) * T)}" rx="${r1(4 + sem(i, 21) * 6)}" ry="${r1(3 + sem(i, 22) * 4)}" fill="#6d1d12" opacity=".55"/>`;
    // Losas: cuatro filas, a tresbolillo
    for (let f = 0; f < 4; f++) for (let k = -1; k < 3; k++) {
      const x = k * 32 + (f % 2) * 16 + 1, w = 30, y = f * 16 + 1, tono = ["#a3957f", "#998b75", "#ab9e88", "#93866f"][Math.floor(sem(f * 4 + k + 4, 23) * 4)];
      losas += `<rect x="${x}" y="${y}" width="${w}" height="14" rx="2.5" fill="${tono}"/>`;
      if (sem(f * 4 + k + 4, 24) < 0.35) losas += `<path d="M${x + 6} ${y + 3}l5 4l3 -1" stroke="#7d715f" stroke-width=".9" fill="none"/>`;
    }
    for (let f = 0; f < 4; f++) for (let k = -1; k < 3; k++) {
      const x = k * 32 + (f % 2) * 16, y = f * 16;
      piedra += `<rect x="${x + 1}" y="${y + 1}" width="30" height="14" rx="2" fill="${sem(f * 4 + k + 4, 25) < 0.5 ? "#44474f" : "#3c3f47"}"/>`;
    }
    const pat = (id, base, dentro) => `<pattern id="${id}" width="${T}" height="${T}" patternUnits="userSpaceOnUse"><rect width="${T}" height="${T}" fill="${base}"/>${dentro}</pattern>`;
    return pat("tx-h", "#557f45", hierba) + pat("tx-c", "#b4956a", tierra) + pat("tx-a", "#2d6aa0", agua) + pat("tx-l", "#c23b22", lava) +
      pat("tx-s", "#6c6455", losas) + pat("tx-m", "#2a2c32", piedra) + pat("tx-n", "#15171c", "");
  }

  // ── Los filtros: manchas orgánicas, sombras y grano ──
  function filtros(W, H) {
    const zona = `filterUnits="userSpaceOnUse" x="${-C}" y="${-C}" width="${W + 2 * C}" height="${H + 2 * C}"`;
    const mancha = (id, borroso, mueve, extra) => `<filter id="${id}" ${zona} color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3" result="ruido"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${borroso}" result="b"/>
      <feDisplacementMap in="b" in2="ruido" scale="${mueve}" xChannelSelector="R" yChannelSelector="G" result="d"/>
      ${extra || ""}<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 24 -11"/></filter>`;
    return mancha("f-tierra", 6, 12) + mancha("f-agua", 6, 14) + mancha("f-orilla", 6, 14, `<feMorphology operator="dilate" radius="4"/>`) +
      mancha("f-hondo", 6, 14, `<feMorphology operator="erode" radius="9"/>`) + mancha("f-muro", 2.6, 5) +
      mancha("f-contorno", 2.6, 5, `<feMorphology operator="dilate" radius="2"/>`) +
      `<filter id="f-sombra" ${zona}><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity=".6"/></filter>
       <filter id="f-brillo" ${zona}><feGaussianBlur stdDeviation="5" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
       <filter id="f-grano" ${zona}><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 .9"/></filter>
       <filter id="f-borde-trazo" ${zona}><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="5" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>
       <filter id="f-niebla" ${zona}><feGaussianBlur stdDeviation="7"/></filter>
       <radialGradient id="g-copa" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#5e9a4f"/><stop offset=".6" stop-color="#3b6e36"/><stop offset="1" stop-color="#25502a"/></radialGradient>`;
  }

  // ── Los trazos a mano alzada ──
  // Una curva suave (Catmull-Rom) por los puntos [[x, y]…], en casillas
  function trazo(ps) {
    const P = ps.map(([x, y]) => [x * C, y * C]);
    if (P.length < 2) return "";
    let d = `M${r1(P[0][0])} ${r1(P[0][1])}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      d += `C${r1(p1[0] + (p2[0] - p0[0]) / 6)} ${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)} ${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])} ${r1(p2[1])}`;
    }
    return d;
  }
  // Quita los puntos que sobran (Ramer–Douglas–Peucker)
  function simplificar(ps, tol) {
    if (ps.length < 3) return ps.slice();
    const [ax, ay] = ps[0], [bx, by] = ps[ps.length - 1], L = Math.hypot(bx - ax, by - ay) || 1;
    let max = -1, k = 0;
    for (let i = 1; i < ps.length - 1; i++) {
      const dist = Math.abs((bx - ax) * (ay - ps[i][1]) - (ax - ps[i][0]) * (by - ay)) / L;
      if (dist > max) { max = dist; k = i; }
    }
    if (max <= tol) return [ps[0], ps[ps.length - 1]];
    return simplificar(ps.slice(0, k + 1), tol).slice(0, -1).concat(simplificar(ps.slice(k), tol));
  }
  function trazosSvg(lista, tipo) {
    return (lista || []).filter((t) => t.tipo === tipo).map((t) => {
      const d = trazo(t.puntos), a = (t.ancho || 1.2) * C;
      return tipo === "rio"
        ? `<path d="${d}" stroke="#7d6e4c" stroke-width="${r1(a + 9)}"/><path d="${d}" stroke="url(#tx-a)" stroke-width="${r1(a)}"/><path d="${d}" stroke="#4f8fc4" stroke-width="${r1(a * 0.28)}" opacity=".5"/>`
        : `<path d="${d}" stroke="#8b7049" stroke-width="${r1(a + 4)}" opacity=".8"/><path d="${d}" stroke="url(#tx-c)" stroke-width="${r1(a)}"/>`;
    }).join("");
  }

  // ── El terreno ──
  function terreno(m, src, opc) {
    src = src || m;
    const w = m.ancho, h = m.alto, W = w * C, H = h * C, cel = src.celdas, es = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? "." : cel[y * w + x] || ".");
    // El suelo de debajo de cada casilla: la hierba o las losas más cercanas
    const suelo = new Array(w * h).fill(null), cola = [];
    for (let i = 0; i < w * h; i++) {
      const t = cel[i];
      if (t === "h" || t === "b") suelo[i] = "h";
      else if (t === "s" || t === "p" || t === "o") suelo[i] = "s";
      if (suelo[i]) cola.push(i);
    }
    for (let q = 0; q < cola.length; q++) {
      const i = cola[q], x = i % w, y = (i - x) / w;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => {
        const X = x + a, Y = y + b, j = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || suelo[j]) return;
        if (/[cal]/.test(cel[j])) { suelo[j] = suelo[i]; cola.push(j); }
      });
    }
    // Las casillas de cada capa, como cuadrados (un poco más grandes, para que se junten)
    const caja = (i) => `<rect x="${(i % w) * C - 1}" y="${Math.floor(i / w) * C - 1}" width="${C + 2}" height="${C + 2}"/>`;
    const grupos = { h: [], s: [], c: [], a: [], l: [], m: [] };
    for (let i = 0; i < w * h; i++) {
      const t = cel[i];
      if (suelo[i]) grupos[suelo[i]].push(caja(i));
      if (t === "c" || t === "a" || t === "l" || t === "m") grupos[t].push(caja(i));
    }
    // En el agua y el camino, las diagonales sueltas también se unen
    ["a", "c"].forEach((t) => {
      for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) {
        if (es(x, y) !== t) continue;
        [[1, 1], [-1, 1]].forEach(([a, b]) => {
          if (es(x + a, y + b) === t && es(x + a, y) !== t && es(x, y + b) !== t)
            grupos[t].push(`<path d="M${x * C + C / 2} ${y * C + C / 2}L${(x + a) * C + C / 2} ${(y + b) * C + C / 2}" stroke="#fff" stroke-width="${C * 0.9}" stroke-linecap="round"/>`);
        });
      }
    });
    const mascara = (id, filtro, dentro) => dentro ? `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><g filter="url(#${filtro})" fill="#fff">${dentro}</g></mask>` : "";
    const g = (k) => grupos[k].join("");
    const defs = texturas() + filtros(W, H) +
      mascara("k-h", "f-tierra", g("h")) + mascara("k-s", "f-tierra", g("s")) + mascara("k-c", "f-tierra", g("c")) +
      mascara("k-orilla", "f-orilla", g("a")) + mascara("k-a", "f-agua", g("a")) + mascara("k-hondo", "f-hondo", g("a")) +
      mascara("k-l", "f-tierra", g("l")) + mascara("k-contorno", "f-contorno", g("m")) + mascara("k-m", "f-muro", g("m"));
    const capa = (k, relleno, extra) => grupos[k === "orilla" || k === "hondo" ? "a" : k === "contorno" ? "m" : k].length ? `<rect width="${W}" height="${H}" fill="${relleno}" mask="url(#k-${k})"${extra || ""}/>` : "";
    // Los árboles: una o dos copas por casilla de bosque, con su sombra
    let sombras = "", copas = "";
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (es(x, y) !== "b") continue;
      const n = azar(x, y, 1) < 0.35 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const cx = r1(x * C + C / 2 + (azar(x, y, 2 + k) - 0.5) * C * 0.5), cy = r1(y * C + C / 2 + (azar(x, y, 4 + k) - 0.5) * C * 0.5), r = r1(C * (n === 2 ? 0.42 : 0.58) * (0.85 + azar(x, y, 6 + k) * 0.3));
        sombras += `<ellipse cx="${r1(cx + 5)}" cy="${r1(cy + 6)}" rx="${r}" ry="${r1(r * 0.9)}"/>`;
        copas += `<circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${r1(cx - r * 0.25)}" cy="${r1(cy - r * 0.3)}" r="${r1(r * 0.35)}" fill="#6aa65a" opacity=".45" stroke="none"/>`;
      }
    }
    // Las puertas, giradas según el muro (en un muro vertical, la hoja va de arriba abajo)
    let puertas = "";
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = es(x, y);
      if (t !== "p" && t !== "o") continue;
      const vertical = (es(x, y - 1) === "m" || es(x, y + 1) === "m") && !(es(x - 1, y) === "m" && es(x + 1, y) === "m");
      const X = x * C, Y = y * C, cx = X + C / 2, cy = Y + C / 2, giro = vertical ? 90 : 0;
      puertas += `<g transform="rotate(${giro} ${cx} ${cy})"><rect x="${X - 2}" y="${cy - 9}" width="${C + 4}" height="18" fill="url(#tx-s)"/>` + (t === "p"
        ? `<rect x="${X + 1}" y="${cy - 4.5}" width="${C - 2}" height="9" rx="2" fill="#8a5a2e" stroke="#2a1a0c" stroke-width="1.5"/><path d="M${X + 9} ${cy - 4}v8M${X + 16} ${cy - 4}v8M${X + 23} ${cy - 4}v8" stroke="#5e3b1c" stroke-width="1"/><circle cx="${X + C - 7}" cy="${cy}" r="1.8" fill="#e8c46a"/>`
        : `<rect x="${X + 1}" y="${cy - 4.5 - C + 9}" width="9" height="${C - 4}" rx="2" fill="#8a5a2e" stroke="#2a1a0c" stroke-width="1.5"/>`) + `</g>`;
    }
    const trazosC = trazosSvg(src.trazos, "camino"), trazosR = trazosSvg(src.trazos, "rio");
    const capas = `<rect width="${W}" height="${H}" fill="url(#tx-n)"/>
      ${capa("h", "url(#tx-h)")}${capa("s", "url(#tx-s)")}${capa("c", "url(#tx-c)")}
      ${trazosC ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#f-borde-trazo)">${trazosC}</g>` : ""}
      ${capa("orilla", "#7d6e4c")}${capa("a", "url(#tx-a)")}${capa("hondo", "#1d4f7f", ' opacity=".55"')}
      ${trazosR ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#f-borde-trazo)">${trazosR}</g>` : ""}
      ${grupos.l.length ? `<g filter="url(#f-brillo)">${capa("l", "url(#tx-l)")}</g>` : ""}
      ${sombras ? `<g fill="#000" opacity=".35">${sombras}</g><g fill="url(#g-copa)" stroke="#1b3a1e" stroke-width="1.3">${copas}</g>` : ""}
      ${grupos.m.length ? `<g filter="url(#f-sombra)">${capa("contorno", "#0d0e11")}${capa("m", "url(#tx-m)")}</g>` : ""}
      ${puertas}
      ${opc && opc.rapido ? "" : `<rect width="${W}" height="${H}" filter="url(#f-grano)" opacity=".5" style="mix-blend-mode:multiply"/>`}`;
    return { defs, capas };
  }

  TB.dibujo = { terreno, trazo, simplificar, azar };
})();
