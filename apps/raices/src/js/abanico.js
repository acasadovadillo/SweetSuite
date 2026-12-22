/*
 * Raíces — El abanico de antepasados.
 *
 * La persona en el centro y, en cada anillo, una generación más: sus padres,
 * sus cuatro abuelos, sus ocho bisabuelos… La rama del padre a la izquierda y
 * la de la madre a la derecha, abierto por abajo (240°), como los abanicos de
 * siempre. Los huecos de quien aún no se conoce se ven punteados, y tocarlos
 * añade a esa persona.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const M = RZ.modelo, esc = RZ.u.esc;

  const ABRE = 240;                       // grados que ocupa
  const R0 = 62;                           // radio del círculo del centro
  const ANCHOS = [70, 70, 66, 60, 54, 48, 44]; // ancho de cada anillo

  const rad = (g) => ((g - 90) * Math.PI) / 180;   // 0° arriba, en el sentido del reloj
  const punto = (r, g) => [r * Math.cos(rad(g)), r * Math.sin(rad(g))];
  function sector(r1, r2, g1, g2) {
    const [a, b] = punto(r2, g1), [c, e] = punto(r2, g2), [f, h] = punto(r1, g2), [i, j] = punto(r1, g1);
    const grande = g2 - g1 > 180 ? 1 : 0;
    return `M${a.toFixed(1)} ${b.toFixed(1)}A${r2} ${r2} 0 ${grande} 1 ${c.toFixed(1)} ${e.toFixed(1)}L${f.toFixed(1)} ${h.toFixed(1)}A${r1} ${r1} 0 ${grande} 0 ${i.toFixed(1)} ${j.toFixed(1)}Z`;
  }
  // Recorta un texto a lo que quepa (más o menos) en «px»
  const cabe = (t, px, tam) => { const n = Math.max(1, Math.floor(px / (tam * 0.56))); return t.length > n ? t.slice(0, Math.max(1, n - 1)) + "…" : t; };

  function svg(d, focoId, generaciones = 5) {
    const foco = M.persona(d, focoId);
    if (!foco) return "";
    // Los antepasados por posición: en la generación g, el i-ésimo (0 = el más paterno)
    let fila = [{ p: foco, hijo: null }];
    const anillos = [];
    for (let g = 1; g <= generaciones; g++) {
      const sig = [];
      fila.forEach((x) => {
        if (!x || !x.p) { sig.push(null, null); return; }
        const { padre, madre } = M.padres(d, x.p.id);
        sig.push({ p: padre, hijo: x.p, rol: "padre" }, { p: madre, hijo: x.p, rol: "madre" });
      });
      anillos.push(sig);
      fila = sig;
    }
    let r = R0, html = "";
    const inicio = -ABRE / 2;
    anillos.forEach((sig, gi) => {
      const ancho = ANCHOS[gi] || 40, r2 = r + ancho, n = sig.length, paso = ABRE / n;
      sig.forEach((x, i) => {
        if (!x) return;  // la rama de alguien que no está: nada
        const g1 = inicio + i * paso, g2 = g1 + paso, gm = (g1 + g2) / 2;
        const lado = i < n / 2 ? "paterna" : "materna";
        if (!x.p) {
          html += `<path class="hueco" d="${sector(r + 2, r2 - 2, g1 + 0.6, g2 - 0.6)}" data-a="anadirPariente" data-rel="${x.rol}" data-de="${esc(x.hijo.id)}"><title>Añadir ${x.rol === "padre" ? "el padre" : "la madre"} de ${esc(M.nombre(x.hijo))}</title></path>`;
          if (gi < 3) { const [tx, ty] = punto((r + r2) / 2, gm); html += `<text class="mas" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">+</text>`; }
          return;
        }
        const p = x.p;
        html += `<path class="seg ${lado} g${Math.min(gi, 4)} sexo-${p.sexo || "x"}" d="${sector(r + 1, r2 - 1, g1 + 0.3, g2 - 0.3)}" data-a="enfocarAbanico" data-id="${esc(p.id)}"><title>${esc(M.nombre(p))}${M.anos(p) ? " · " + esc(M.anos(p)) : ""}</title></path>`;
        const largo = ((2 * Math.PI * ((r + r2) / 2)) * paso) / 360;
        if (largo >= 40 && gi < 3) {
          // Texto a lo largo del arco: dos líneas, el nombre y los años
          const [tx, ty] = punto((r + r2) / 2, gm);
          let rot = gm; if (gm > 90 || gm < -90) rot = gm + 180;
          html += `<text class="nombre" transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${rot.toFixed(1)})"><tspan x="0" dy="-0.2em">${esc(cabe(M.nombreCorto(p), largo - 8, 11.5))}</tspan><tspan x="0" dy="1.25em" class="anos">${esc(cabe(M.anos(p), largo - 8, 10))}</tspan></text>`;
        } else if (largo >= 9) {
          // Texto de dentro afuera, a lo ancho del anillo
          const [tx, ty] = punto((r + r2) / 2, gm);
          let rot = gm - 90; if (gm < 0) rot = gm + 90;
          html += `<text class="nombre fino" transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${rot.toFixed(1)})">${esc(cabe(p.nombre || M.nombreCorto(p), ancho - 8, 9.5))}</text>`;
        }
      });
      r = r2;
    });
    const R = r + 6;
    const alto = R + Math.max(R0 + 40, Math.cos(((ABRE / 2) * Math.PI) / 180) * -R + 10);
    return `<svg class="abanico-svg" viewBox="${-R} ${-R} ${2 * R} ${alto}" role="img" aria-label="Abanico de antepasados de ${esc(M.nombre(foco))}">
      ${html}
      <circle class="centro sexo-${foco.sexo || "x"}" r="${R0 - 2}" data-a="verFicha" data-id="${esc(foco.id)}"><title>${esc(M.nombre(foco))}: abrir su ficha</title></circle>
      <text class="nombre centro-texto" y="-4"><tspan x="0">${esc(cabe(foco.nombre || M.nombreCorto(foco), 104, 13))}</tspan><tspan x="0" dy="1.3em" class="anos">${esc(cabe(M.anos(foco), 104, 10.5))}</tspan></text>
    </svg>`;
  }

  // Cuántos antepasados se conocen hasta esa generación, y cuántos podría haber
  function cuenta(d, focoId, generaciones) {
    let fila = [focoId], conocidos = 0, posibles = 0;
    for (let g = 1; g <= generaciones; g++) {
      const sig = [];
      fila.forEach((id) => { const { padre, madre } = id ? M.padres(d, id) : {}; sig.push(padre ? padre.id : null, madre ? madre.id : null); });
      conocidos += sig.filter(Boolean).length;
      posibles += sig.length;
      fila = sig;
    }
    return { conocidos, posibles };
  }

  RZ.abanico = { svg, cuenta };
})();
