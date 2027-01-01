/*
 * Raíces — El árbol: tarjetas unidas por líneas, alrededor de una persona.
 *
 * Arriba, sus antepasados (padres, abuelos, bisabuelos…), cada pareja
 * centrada sobre su hijo; en su fila, sus hermanos por orden de nacimiento y
 * sus parejas; abajo, sus descendientes, cada uno con su pareja y sus hijos.
 * Cuántas generaciones se ven hacia arriba y hacia abajo se elige en la barra.
 *
 * Se calcula en dos pasos: primero el ancho que necesita cada rama (para que
 * ninguna se monte encima de otra) y luego dónde va cada persona. Se pinta
 * como un tapiz bordado antiguo: fondo verde tejido, ramas con hojas en SVG y
 * cada persona en un medallón (un botón) con su nombre en una cinta de
 * pergamino, en un lienzo que se arrastra y se acerca (rueda, pellizco o los
 * botones).
 *
 * Con «modo: editar», tocar a alguien lo elige y a su alrededor salen los
 * botones para editarlo y para añadirle padre, madre, pareja, hijos o
 * hermanos. Esos botones no van en el lienzo sino encima, a su tamaño: así se
 * pueden pulsar aunque el árbol esté alejado.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const M = RZ.modelo, esc = RZ.u.esc;

  // Cada persona (ancho y alto), hueco entre personas y entre generaciones
  const W = 150, H = 112, GX = 26, GY = 70;
  const FILA = H + GY;
  // El medallón: dónde cae su centro (desde arriba) y la mitad de su alto
  const MED_Y = 37, MED_R = 37;

  // ── La disposición ──
  // Devuelve { tarjetas: [{ id, x, y, foco, mas }], ramas: [curva], nudos: [punto], caja: { x0, y0, x1, y1 } }
  // Cada rama es una curva [x0 y0 c1x c1y c2x c2y x1 y1]; los nudos, donde se une una pareja.
  function disponer(d, focoId, { arriba = 3, abajo = 2 } = {}) {
    const tarjetas = [], ramas = [], nudos = [];
    // Una rama que baja de (x0, y0) a (x1, y1) en curva; recta, se mece un poco
    const bajar = (x0, y0, x1, y1) => {
      const dy = y1 - y0, s = Math.abs(x1 - x0) < 1 ? 9 : 0;
      ramas.push([x0, y0, x0 + s, y0 + dy * 0.6, x1 - s, y1 - dy * 0.6, x1, y1]);
    };
    // Una rama de lado a lado (la de una pareja), algo arqueada
    const cruzar = (x0, x1, y) => ramas.push([x0, y, x0 + (x1 - x0) / 3, y - 12, x0 + (2 * (x1 - x0)) / 3, y - 12, x1, y]);
    const yaPuesta = new Set();
    const poner = (id, x, y, extra) => { tarjetas.push(Object.assign({ id, x, y }, extra || {})); yaPuesta.add(id + "@" + x + "," + y); };

    // Antepasados: el ancho de cada rama
    function rama(id, nivel) {
      if (!id || nivel > arriba) return null;
      const { padre, madre } = M.padres(d, id);
      const p = nivel < arriba && padre ? rama(padre.id, nivel + 1) : null;
      const m = nivel < arriba && madre ? rama(madre.id, nivel + 1) : null;
      const ancho = Math.max(W, (p ? p.ancho : 0) + (p && m ? GX : 0) + (m ? m.ancho : 0));
      const mas = nivel === arriba && !!(padre || madre);
      return { id, p, m, ancho, mas };
    }
    // Coloca la rama con su centro en cx, en la fila «nivel» (1 = padres)
    function colocarRama(r, cx, nivel) {
      const y = -nivel * FILA;
      poner(r.id, cx - W / 2, y, { mas: r.mas });
      if (!r.p && !r.m) return;
      const yHijo = y, total = (r.p ? r.p.ancho : 0) + (r.p && r.m ? GX : 0) + (r.m ? r.m.ancho : 0);
      let x = cx - total / 2;
      const cxs = [];
      if (r.p) { cxs.push(x + r.p.ancho / 2); colocarRama(r.p, x + r.p.ancho / 2, nivel + 1); x += r.p.ancho + GX; }
      if (r.m) { cxs.push(x + r.m.ancho / 2); colocarRama(r.m, x + r.m.ancho / 2, nivel + 1); }
      unirPadres(cxs, -(nivel + 1) * FILA, [cx], yHijo);
    }
    // La pareja de arriba (o el padre solo) con sus hijos de abajo
    function unirPadres(cxsPadres, yPadres, cxsHijos, yHijos) {
      const medio = yPadres + H / 2;
      let xBaja;
      if (cxsPadres.length === 2) {
        const [a, b] = cxsPadres;
        xBaja = (a + b) / 2;
        cruzar(a + W / 2 - 4, b - W / 2 + 4, medio);
        nudos.push([xBaja, medio - 9]);
        cxsHijos.forEach((x) => bajar(xBaja, medio - 9, x, yHijos));
      } else {
        xBaja = cxsPadres[0];
        cxsHijos.forEach((x) => bajar(xBaja, yPadres + H - 4, x, yHijos));
      }
    }

    // Descendientes: cada persona con sus parejas al lado y sus hijos debajo
    function bloque(id, nivel, vistos) {
      const fams = M.familiasComoConyuge(d, id);
      const parejas = fams.map((f) => M.otro(f, id));
      const anchoFila = W * (1 + parejas.filter(Boolean).length) + GX * parejas.filter(Boolean).length;
      const grupos = nivel < abajo ? fams.map((f) => M.hijosDe(d, f).filter((h) => !vistos.has(h)).map((h) => { vistos.add(h); return bloque(h, nivel + 1, vistos); })) : fams.map(() => []);
      const anchoHijos = grupos.flat().reduce((s, b, i) => s + b.ancho + (i ? GX : 0), 0);
      const mas = nivel === abajo && fams.some((f) => f.hijos.length);
      return { id, fams, parejas, grupos, anchoFila, ancho: Math.max(anchoFila, anchoHijos), mas };
    }
    function colocarBloque(b, cx, nivel, { sinPersona = false, xPersona = null } = {}) {
      const y = nivel * FILA;
      // La persona y sus parejas, en fila, centradas en cx (o la persona ya puesta en xPersona)
      let x = xPersona != null ? xPersona - W / 2 : cx - b.anchoFila / 2;
      const xP = x + W / 2;
      if (!sinPersona) poner(b.id, x, y, { mas: b.mas });
      const xsPareja = [];
      b.parejas.forEach((pid) => {
        if (!pid) { xsPareja.push(null); return; }
        x += W + GX;
        xsPareja.push(x + W / 2);
        poner(pid, x, y, { pareja: true });
        cruzar(x - GX - 4, x + 4, y + H / 2);
        nudos.push([x - GX / 2, y + H / 2 - 9]);
      });
      // Los hijos de cada pareja, debajo y en su orden
      const todos = b.grupos.flat();
      if (!todos.length) return;
      const total = todos.reduce((s, h, i) => s + h.ancho + (i ? GX : 0), 0);
      let xh = cx - total / 2;
      b.grupos.forEach((g, i) => {
        if (!g.length) return;
        const cxs = g.map((h) => { const c = xh + h.ancho / 2; xh += h.ancho + GX; colocarBloque(h, c, nivel + 1); return c; });
        // De dónde baja la línea: entre la persona y esa pareja, o de la persona si va sola
        const xp = xsPareja[i];
        const xBaja = xp != null ? xp - W / 2 - GX / 2 : xP;
        const yBaja = xp != null ? y + H / 2 : y + H;
        cxs.forEach((c) => bajar(xBaja, xp != null ? yBaja - 9 : yBaja - 4, c, (nivel + 1) * FILA));
      });
    }

    // La fila de la persona: hermanos mayores, ella con sus parejas, hermanos menores
    const foco = M.persona(d, focoId);
    if (!foco) return { tarjetas, ramas, nudos, caja: { x0: 0, y0: 0, x1: W, y1: H } };
    const { padre, madre, familia } = M.padres(d, focoId);
    const hermanos = familia ? M.hijosDe(d, familia).filter((h) => h !== focoId) : [];
    const orden = familia ? M.hijosDe(d, familia) : [focoId];
    const i = orden.indexOf(focoId);
    const mayores = hermanos.filter((h) => orden.indexOf(h) < i), menores = hermanos.filter((h) => orden.indexOf(h) > i);
    const vistos = new Set([focoId]);
    const b = bloque(focoId, 0, vistos);
    // La persona en x = 0, sus parejas a la derecha y sus hijos centrados debajo de la fila
    colocarBloque(b, b.anchoFila / 2, 0, { xPersona: W / 2 });
    tarjetas.find((t) => t.id === focoId).foco = true;
    // Los hermanos, a los lados de la fila
    const izq = 0, der = b.anchoFila;
    const cxsHermanos = [W / 2];
    mayores.slice().reverse().forEach((h, k) => { const x = izq - (k + 1) * (W + GX); poner(h, x, 0, { hermano: true }); cxsHermanos.push(x + W / 2); });
    menores.forEach((h, k) => { const x = der + GX + k * (W + GX); poner(h, x, 0, { hermano: true }); cxsHermanos.push(x + W / 2); });
    // Los padres, centrados sobre la persona
    if (arriba > 0 && (padre || madre)) {
      const rp = padre ? rama(padre.id, 1) : null, rm = madre ? rama(madre.id, 1) : null;
      const total = (rp ? rp.ancho : 0) + (rp && rm ? GX : 0) + (rm ? rm.ancho : 0);
      let x = W / 2 - total / 2;
      const cxs = [];
      if (rp) { cxs.push(x + rp.ancho / 2); colocarRama(rp, x + rp.ancho / 2, 1); x += rp.ancho + GX; }
      if (rm) { cxs.push(x + rm.ancho / 2); colocarRama(rm, x + rm.ancho / 2, 1); }
      unirPadres(cxs, -FILA, cxsHermanos, 0);
    } else if (hermanos.length) {
      // Hermanos sin padres conocidos: nacen de una misma rama
      const xm = (Math.min(...cxsHermanos) + Math.max(...cxsHermanos)) / 2;
      cxsHermanos.forEach((x) => bajar(xm, -GY + 8, x, 0));
    }

    const xs = tarjetas.map((t) => t.x), ys = tarjetas.map((t) => t.y);
    return { tarjetas, ramas, nudos, caja: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + W, y1: Math.max(...ys) + H } };
  }

  // ── Pintar ──
  const foto = (p, clase = "") => p.foto
    ? `<span class="foto ${clase}"><img data-adjunto="${esc(p.foto)}" alt=""><b>${esc(M.iniciales(p))}</b></span>`
    : `<span class="foto ${clase} sin-foto"><b>${esc(M.iniciales(p))}</b></span>`;

  // Cada persona, un medallón con su retrato (o sus iniciales) y una cinta con
  // su nombre y sus años. Al verlo, tocarla la pone en el centro (y, si ya lo
  // está, abre su ficha); al editar, la elige.
  function tarjetaHtml(d, t, yo, editar, elegido) {
    const p = M.persona(d, t.id);
    if (!p) return "";
    const cls = ["ficha", "medallon", "sexo-" + (p.sexo || "x"), t.foco ? "foco" : "", t.hermano ? "hermano" : "", t.pareja ? "pareja" : "", M.fallecida(p) ? "fallecida" : "", p.id === yo ? "yo" : "", editar && p.id === elegido ? "elegido" : ""].filter(Boolean).join(" ");
    const anos = [p.id === yo ? "Tú" : "", M.anos(p)].filter(Boolean).join(" · ");
    const accion = editar ? "elegirEnArbol" : t.foco ? "verFicha" : "enfocar";
    const que = editar ? ". Elegir para editar" : t.foco ? ". Abrir su ficha" : "";
    return `<button type="button" class="${cls}" data-a="${accion}" data-id="${esc(p.id)}" style="left:${t.x}px;top:${t.y}px"
        aria-label="${esc(M.nombre(p))}${M.anos(p) ? ", " + esc(M.anos(p)) : ""}${que}" ${editar ? `aria-pressed="${p.id === elegido}"` : ""}>
      <span class="marco">${foto(p)}</span>
      <span class="cinta"><b>${esc(M.nombreCorto(p))}</b>${anos ? `<small>${esc(anos)}</small>` : ""}</span>
      ${t.mas ? '<i class="ficha-mas" aria-hidden="true">+</i>' : ""}</button>`;
  }

  // Un número que parece al azar pero sale siempre igual (para que las hojas
  // no bailen cada vez que se pinta)
  const azar = (n) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  // El punto y la dirección de una curva [x0 y0 c1x c1y c2x c2y x1 y1] en t
  function enCurva(r, t) {
    const [x0, y0, ax, ay, bx, by, x1, y1] = r, u = 1 - t;
    const x = u * u * u * x0 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x1;
    const y = u * u * u * y0 + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y1;
    const dx = 3 * u * u * (ax - x0) + 6 * u * t * (bx - ax) + 3 * t * t * (x1 - bx);
    const dy = 3 * u * u * (ay - y0) + 6 * u * t * (by - ay) + 3 * t * t * (y1 - by);
    return { x, y, a: Math.atan2(dy, dx) };
  }
  // Las ramas, sus hojas y los nudos de las parejas, en SVG
  // El bordado del fondo: ramas y hojas en verde, tono sobre tono, que se repiten
  const FONDO = `<pattern id="rz-fondo" width="260" height="260" patternUnits="userSpaceOnUse">
      <path class="fondo-rama" d="M-10 200C40 170 60 120 110 110S190 60 270 40M60 140C70 100 50 70 20 50M150 96C170 130 210 140 240 170M110 110C120 160 160 190 150 270M20 -10C40 30 30 60 0 80M200 260C210 230 240 220 270 225"/>
      <g class="fondo-hojas"><use href="#rz-hoja" transform="translate(60 140) rotate(-110) scale(1.1)"/><use href="#rz-hoja" transform="translate(40 75) rotate(-150)"/>
        <use href="#rz-hoja" transform="translate(150 96) rotate(30) scale(1.2)"/><use href="#rz-hoja" transform="translate(200 140) rotate(60)"/>
        <use href="#rz-hoja" transform="translate(130 180) rotate(100) scale(1.1)"/><use href="#rz-hoja" transform="translate(230 50) rotate(-40)"/>
        <use href="#rz-hoja" transform="translate(25 35) rotate(200) scale(.9)"/><use href="#rz-hoja" transform="translate(150 235) rotate(70)"/>
        <use href="#rz-hoja" transform="translate(90 113) rotate(-60) scale(.9)"/><use href="#rz-hoja" transform="translate(225 225) rotate(-20) scale(.9)"/></g>
    </pattern>`;
  function ramasSvg(ramas, nudos, fondo) {
    const dCurva = ramas.map((r) => `M${r[0]} ${r[1]}C${r[2]} ${r[3]} ${r[4]} ${r[5]} ${r[6]} ${r[7]}`).join("");
    const hojas = [];
    ramas.forEach((r, i) => {
      const largo = Math.hypot(r[6] - r[0], r[7] - r[1]);
      const n = Math.max(1, Math.floor(largo / 34));
      for (let k = 1; k <= n; k++) {
        const semilla = i * 31 + k * 7;
        const t = Math.min(0.92, Math.max(0.08, (k - 0.3 + azar(semilla) * 0.6) / (n + 0.4)));
        const { x, y, a } = enCurva(r, t);
        const lado = (k + i) % 2 ? 1 : -1;
        const giro = (a * 180) / Math.PI + lado * (42 + azar(semilla + 1) * 30);
        const e = (0.75 + azar(semilla + 2) * 0.5).toFixed(2);
        hojas.push(`<use href="#rz-hoja" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${giro.toFixed(0)}) scale(${e})"/>`);
        // A veces, un brote de tres hojas pequeñas
        if (azar(semilla + 3) > 0.72) hojas.push(`<use href="#rz-brote" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(giro + lado * 20).toFixed(0)}) scale(${(e * 0.8).toFixed(2)})"/>`);
      }
    });
    const nudo = nudos.map(([x, y]) => `<use href="#rz-nudo" x="${x}" y="${y}"/>`).join("");
    return `<defs>
        <path id="rz-hoja" d="M0 0C5-6 14-7 21-1C14 5 5 5 0 0Z"/>
        <g id="rz-brote"><path d="M0 0L14 0"/><use href="#rz-hoja" transform="translate(14 0) scale(.55)"/><use href="#rz-hoja" transform="translate(8 0) rotate(-50) scale(.5)"/><use href="#rz-hoja" transform="translate(8 0) rotate(50) scale(.5)"/></g>
        <g id="rz-nudo"><circle r="6.5"/><circle r="2.6" class="nudo-centro"/></g>
        ${FONDO}
      </defs>
      <rect class="fondo" x="${fondo.x}" y="${fondo.y}" width="${fondo.w}" height="${fondo.h}" fill="url(#rz-fondo)"/>
      <path class="rama-sombra" d="${dCurva}"/>
      <path class="rama" d="${dCurva}"/>
      <path class="rama-corteza" d="${dCurva}"/>
      <path class="rama-luz" d="${dCurva}"/>
      <g class="hojas">${hojas.join("")}</g>
      <g class="nudos">${nudo}</g>`;
  }
  // El lema de arriba, en una cinta grande: «Familia Prieto»
  function lemaHtml(d, focoId, x, y) {
    const p = M.persona(d, focoId), ap = ((p && p.apellidos) || "").trim().split(/\s+/)[0];
    return `<div class="tapiz-lema" style="left:${x}px;top:${y}px" aria-hidden="true"><span>${esc(ap ? "Familia " + ap : "Nuestra familia")}</span></div>`;
  }

  // ── Editar desde el árbol ──
  // Los botones de alrededor de la persona elegida: qué le falta y qué se le
  // puede añadir. Van en coordenadas de la pantalla, no del lienzo.
  const ICONOS = {
    mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    lapiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
    centro: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/></svg>',
  };
  function editorHtml(d, id, foco) {
    const p = M.persona(d, id);
    if (!p) return "";
    const { padre, madre } = M.padres(d, id), n = esc(M.nombreCorto(p));
    const mas = (rel, txt, donde, etq) => `<button type="button" class="ed-mas ed-${donde}" data-a="anadirPariente" data-rel="${rel}" data-de="${esc(id)}" aria-label="${etq} de ${n}">${ICONOS.mas}${txt}</button>`;
    return `${padre && madre ? "" : `<div class="ed-grupo ed-arriba">${padre ? "" : mas("padre", "Padre", "a", "Añadir el padre")}${madre ? "" : mas("madre", "Madre", "a", "Añadir la madre")}</div>`}
      ${mas("hermano", "Hermano/a", "izq", "Añadir un hermano o hermana")}
      ${mas("pareja", "Pareja", "der", "Añadir una pareja")}
      <div class="ed-grupo ed-abajo">${mas("hijo", "Hijo/a", "b", "Añadir un hijo o hija")}</div>
      <button type="button" class="ed-icono ed-lapiz" data-a="editarPersona" data-id="${esc(id)}" aria-label="Editar a ${n}" title="Editar">${ICONOS.lapiz}</button>
      ${id === foco ? "" : `<button type="button" class="ed-icono ed-centro" data-a="enfocar" data-id="${esc(id)}" aria-label="Poner a ${n} en el centro" title="Poner en el centro">${ICONOS.centro}</button>`}`;
  }

  // Monta el árbol en «caja». Opciones: arriba y abajo (generaciones), modo
  // («ver» o «editar»), elegido (a quién se edita) y vista (dónde estaba la
  // vista, para no moverla al volver a pintar). Devuelve { centrar, zoom,
  // encajar, elegir, estado, tarjetas }.
  function montar(caja, d, focoId, opciones = {}) {
    const editar = opciones.modo === "editar";
    let elegido = editar ? opciones.elegido || focoId : null;
    const { tarjetas, ramas, nudos, caja: c } = disponer(d, focoId, opciones);
    const yo = d.ajustes.yo;
    // El lema va encima de todo: la caja crece hacia arriba para que quepa
    const fi = tarjetas.find((x) => x.foco);
    if (fi) c.y0 -= 120;
    const m = 400; // margen alrededor
    const ox = -c.x0 + m, oy = -c.y0 + m, anchoL = c.x1 - c.x0 + 2 * m, altoL = c.y1 - c.y0 + 2 * m;
    caja.classList.add("tapiz");
    caja.classList.toggle("editando", editar);
    caja.innerHTML = `<div class="lienzo" style="width:${anchoL}px;height:${altoL}px">
        <svg class="lineas" width="${anchoL}" height="${altoL}" aria-hidden="true"><g transform="translate(${ox} ${oy})">${ramasSvg(ramas, nudos, { x: -ox, y: -oy, w: anchoL, h: altoL })}</g></svg>
        <div class="tarjetas" style="transform:translate(${ox}px,${oy}px)">${fi ? lemaHtml(d, focoId, fi.x + W / 2, c.y0 + 28) : ""}${tarjetas.map((t) => tarjetaHtml(d, t, yo, editar, elegido)).join("")}</div>
      </div>
      ${editar ? '<p class="ed-aviso">Editando · toca a alguien</p><div class="editor" role="group" aria-label="Editar a la persona elegida"></div>' : ""}`;
    RZ.adjuntos.pintar(caja);
    const lienzo = caja.querySelector(".lienzo"), editor = caja.querySelector(".editor");
    // La vista: desplazamiento (tx, ty) y escala k
    let k = Math.min(1, Math.max(0.35, caja.clientWidth / 760)), tx = 0, ty = 0;
    // Los botones del editor, alrededor del medallón de la persona elegida
    function colocarEditor() {
      if (!editor) return;
      const t = elegido && tarjetas.find((x) => x.id === elegido);
      editor.hidden = !t;
      if (!t) return;
      const sx = tx + (t.x + ox + W / 2) * k, sy = ty + (t.y + oy + MED_Y) * k, r = MED_R * k + 6, abajo = ty + (t.y + oy + H) * k;
      const pon = (sel, x, y) => { const e = editor.querySelector(sel); if (e) { e.style.left = x + "px"; e.style.top = y + "px"; } };
      pon(".ed-arriba", sx, sy - r - 8);
      pon(".ed-izq", sx - r - 6, sy);
      pon(".ed-der", sx + r + 6, sy);
      pon(".ed-abajo", sx, abajo + 8);
      pon(".ed-lapiz", sx + r * 0.78, sy - r * 0.78);
      pon(".ed-centro", sx - r * 0.78, sy - r * 0.78);
    }
    const aplicar = () => { lienzo.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; colocarEditor(); };
    function elegir(id, { mover = true } = {}) {
      elegido = id;
      caja.querySelectorAll(".medallon").forEach((b) => { const si = b.dataset.id === id; b.classList.toggle("elegido", si); b.setAttribute("aria-pressed", si); });
      if (editor) { editor.innerHTML = editorHtml(d, id, focoId); colocarEditor(); }
      if (mover) aLaVista(id);
    }
    // Si la persona elegida o sus botones se salen por un lado, el árbol se mueve lo justo
    // (y si no caben, quedan centrados)
    function aLaVista(id) {
      if (!editor || editor.hidden || !tarjetas.some((x) => x.id === id)) return;
      const rc = caja.getBoundingClientRect(), m = 10;
      const rs = [...editor.querySelectorAll("button")].map((b) => b.getBoundingClientRect()).filter((q) => q.width);
      const med = caja.querySelector('.medallon[data-id="' + CSS.escape(id) + '"]');
      if (med) rs.push(med.getBoundingClientRect());
      if (!rs.length) return;
      const x0 = Math.min(...rs.map((q) => q.left)) - rc.left, x1 = Math.max(...rs.map((q) => q.right)) - rc.left;
      const y0 = Math.min(...rs.map((q) => q.top)) - rc.top, y1 = Math.max(...rs.map((q) => q.bottom)) - rc.top;
      const cw = rc.width, ch = rc.height;
      const encaja = (a, b, lado) => (b - a > lado - 2 * m ? (lado - (a + b)) / 2 : a < m ? m - a : b > lado - m ? lado - m - b : 0);
      const dx = encaja(x0, x1, cw), dy = encaja(y0 - 34, y1, ch);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      tx += dx; ty += dy;
      lienzo.classList.add("animado"); if (editor) editor.classList.add("animado");
      aplicar();
      setTimeout(() => { lienzo.classList.remove("animado"); if (editor) editor.classList.remove("animado"); }, 320);
    }
    // Centra la persona del centro en la caja
    function centrar(animado) {
      const t = tarjetas.find((x) => x.foco) || tarjetas[0];
      if (!t) return;
      const cx = (t.x + ox + W / 2) * k, cy = (t.y + oy + H / 2) * k;
      tx = caja.clientWidth / 2 - cx;
      ty = caja.clientHeight * 0.48 - cy;
      lienzo.classList.toggle("animado", !!animado);
      if (editor) editor.classList.toggle("animado", !!animado);
      aplicar();
      if (animado) setTimeout(() => { lienzo.classList.remove("animado"); if (editor) editor.classList.remove("animado"); }, 320);
    }
    function zoom(f, px, py) {
      const nk = Math.min(1.6, Math.max(0.25, k * f));
      if (px == null) { px = caja.clientWidth / 2; py = caja.clientHeight / 2; }
      tx = px - ((px - tx) * nk) / k; ty = py - ((py - ty) * nk) / k; k = nk;
      aplicar();
    }
    // Arrastrar (un dedo o el ratón) y pellizcar (dos dedos)
    const dedos = new Map();
    let ini = null, movido = false;
    caja.addEventListener("pointerdown", (ev) => {
      if (ev.button > 0) return;
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      movido = false;
      ini = { tx, ty, k, dedos: new Map(dedos) };
    });
    caja.addEventListener("pointermove", (ev) => {
      if (!dedos.has(ev.pointerId) || !ini) return;
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      const ps = [...dedos.values()], ps0 = [...ini.dedos.values()];
      if (ps.length === 1 && ps0.length === 1) {
        const dx = ps[0].x - ps0[0].x, dy = ps[0].y - ps0[0].y;
        if (!movido && Math.abs(dx) + Math.abs(dy) < 6) return;
        if (!movido) { movido = true; try { caja.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ } }
        tx = ini.tx + dx; ty = ini.ty + dy; aplicar();
      } else if (ps.length >= 2 && ps0.length >= 2) {
        movido = true;
        const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
        const r = caja.getBoundingClientRect();
        const mx = (ps[0].x + ps[1].x) / 2 - r.left, my = (ps[0].y + ps[1].y) / 2 - r.top;
        const nk = Math.min(1.6, Math.max(0.25, ini.k * (dist(ps[0], ps[1]) / (dist(ps0[0], ps0[1]) || 1))));
        const mx0 = (ps0[0].x + ps0[1].x) / 2 - r.left, my0 = (ps0[0].y + ps0[1].y) / 2 - r.top;
        tx = mx - ((mx0 - ini.tx) * nk) / ini.k; ty = my - ((my0 - ini.ty) * nk) / ini.k; k = nk;
        aplicar();
      }
    });
    const soltar = (ev) => {
      dedos.delete(ev.pointerId);
      ini = dedos.size ? { tx, ty, k, dedos: new Map(dedos) } : null;
    };
    caja.addEventListener("pointerup", soltar);
    caja.addEventListener("pointercancel", soltar);
    // Tras arrastrar, el clic que llega al soltar no abre la tarjeta
    caja.addEventListener("click", (ev) => { if (movido) { ev.stopPropagation(); ev.preventDefault(); movido = false; } }, true);
    caja.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      const r = caja.getBoundingClientRect();
      if (ev.ctrlKey || ev.metaKey) zoom(Math.exp(-ev.deltaY / 200), ev.clientX - r.left, ev.clientY - r.top);
      else { tx -= ev.deltaX; ty -= ev.deltaY; aplicar(); }
    }, { passive: false });
    // Al abrir: todo el árbol a la vista si cabe sin hacerse ilegible; si no, la persona en el centro
    function encajar() {
      const cw = caja.clientWidth, ch = caja.clientHeight, bw = c.x1 - c.x0 + 48, bh = c.y1 - c.y0 + 48;
      const kk = Math.min(1, cw / bw, ch / bh);
      if (kk < 0.5) { k = Math.max(0.5, Math.min(1, cw / 760)); centrar(false); return; }
      k = kk;
      tx = cw / 2 - (ox + (c.x0 + c.x1) / 2) * k;
      ty = ch / 2 - (oy + (c.y0 + c.y1) / 2) * k;
      aplicar();
    }
    const v = opciones.vista;
    if (v && isFinite(v.k) && isFinite(v.tx) && isFinite(v.ty)) { k = v.k; tx = v.tx; ty = v.ty; aplicar(); } else encajar();
    if (editar) elegir(elegido, { mover: !v });
    return { centrar, zoom, encajar, elegir, tarjetas, estado: () => ({ k, tx, ty }) };
  }

  RZ.arbol = { disponer, montar, foto, W, H };
})();
