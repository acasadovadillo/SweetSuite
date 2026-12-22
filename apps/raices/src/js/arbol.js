/*
 * Raíces — El árbol: tarjetas unidas por líneas, alrededor de una persona.
 *
 * Arriba, sus antepasados (padres, abuelos, bisabuelos…), cada pareja
 * centrada sobre su hijo; en su fila, sus hermanos por orden de nacimiento y
 * sus parejas; abajo, sus descendientes, cada uno con su pareja y sus hijos.
 * Cuántas generaciones se ven hacia arriba y hacia abajo se elige en la barra.
 *
 * Se calcula en dos pasos: primero el ancho que necesita cada rama (para que
 * ninguna se monte encima de otra) y luego dónde va cada tarjeta. Se pinta con
 * tarjetas (botones) colocadas a mano y las líneas en SVG, en un lienzo que se
 * arrastra y se acerca (rueda, pellizco o los botones).
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const M = RZ.modelo, esc = RZ.u.esc;

  const W = 172, H = 66, GX = 18, GY = 58;     // tarjeta, hueco entre tarjetas y entre generaciones
  const FILA = H + GY;

  // ── La disposición ──
  // Devuelve { tarjetas: [{ id, x, y, foco, mas }], lineas: [path], caja: { x0, y0, x1, y1 } }
  function disponer(d, focoId, { arriba = 3, abajo = 2 } = {}) {
    const tarjetas = [], lineas = [];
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
      const medio = yPadres + H / 2, barra = yHijos - GY / 2;
      let xBaja;
      if (cxsPadres.length === 2) {
        const [a, b] = cxsPadres;
        lineas.push(`M${a + W / 2} ${medio}H${b - W / 2}`);         // la pareja, de lado a lado
        xBaja = (a + b) / 2;
        lineas.push(`M${xBaja} ${medio}V${barra}`);
      } else {
        xBaja = cxsPadres[0];
        lineas.push(`M${xBaja} ${yPadres + H}V${barra}`);
      }
      const xs = cxsHijos.concat(xBaja);
      lineas.push(`M${Math.min(...xs)} ${barra}H${Math.max(...xs)}`);
      cxsHijos.forEach((x) => lineas.push(`M${x} ${barra}V${yHijos}`));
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
        lineas.push(`M${x - GX} ${y + H / 2}H${x}`);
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
        const yBaja = xp != null ? y + H / 2 : y + H, barra = (nivel + 1) * FILA - GY / 2;
        lineas.push(`M${xBaja} ${yBaja}V${barra}`);
        const xs = cxs.concat(xBaja);
        lineas.push(`M${Math.min(...xs)} ${barra}H${Math.max(...xs)}`);
        cxs.forEach((c) => lineas.push(`M${c} ${barra}V${(nivel + 1) * FILA}`));
      });
    }

    // La fila de la persona: hermanos mayores, ella con sus parejas, hermanos menores
    const foco = M.persona(d, focoId);
    if (!foco) return { tarjetas, lineas, caja: { x0: 0, y0: 0, x1: W, y1: H } };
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
      // Hermanos sin padres conocidos: una barra que los une
      const barra = -GY / 2;
      lineas.push(`M${Math.min(...cxsHermanos)} ${barra}H${Math.max(...cxsHermanos)}`);
      cxsHermanos.forEach((x) => lineas.push(`M${x} ${barra}V0`));
    }

    const xs = tarjetas.map((t) => t.x), ys = tarjetas.map((t) => t.y);
    return { tarjetas, lineas, caja: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + W, y1: Math.max(...ys) + H } };
  }

  // ── Pintar ──
  const foto = (p, clase = "") => p.foto
    ? `<span class="foto ${clase}"><img data-adjunto="${esc(p.foto)}" alt=""><b>${esc(M.iniciales(p))}</b></span>`
    : `<span class="foto ${clase} sin-foto"><b>${esc(M.iniciales(p))}</b></span>`;

  function tarjetaHtml(d, t, yo) {
    const p = M.persona(d, t.id);
    if (!p) return "";
    const cls = ["ficha", "sexo-" + (p.sexo || "x"), t.foco ? "foco" : "", t.hermano ? "hermano" : "", t.pareja ? "pareja" : "", M.fallecida(p) ? "fallecida" : "", p.id === yo ? "yo" : ""].filter(Boolean).join(" ");
    return `<button type="button" class="${cls}" data-a="${t.foco ? "verFicha" : "enfocar"}" data-id="${esc(p.id)}" style="left:${t.x}px;top:${t.y}px"
        aria-label="${esc(M.nombre(p))}${M.anos(p) ? ", " + esc(M.anos(p)) : ""}${t.foco ? ". Abrir su ficha" : ""}">
      ${foto(p)}<span class="ficha-texto"><b>${esc(M.nombreCorto(p))}</b><small>${esc([p.id === yo ? "Tú" : "", M.anos(p)].filter(Boolean).join(" · ") || "\u00a0")}</small></span>
      ${t.mas ? '<i class="ficha-mas" aria-hidden="true">+</i>' : ""}</button>`;
  }

  // Monta el árbol en «caja». Devuelve { centrar, zoom, destruir }.
  function montar(caja, d, focoId, opciones) {
    const { tarjetas, lineas, caja: c } = disponer(d, focoId, opciones);
    const yo = d.ajustes.yo;
    const m = 400; // margen alrededor
    const ox = -c.x0 + m, oy = -c.y0 + m, anchoL = c.x1 - c.x0 + 2 * m, altoL = c.y1 - c.y0 + 2 * m;
    caja.innerHTML = `<div class="lienzo" style="width:${anchoL}px;height:${altoL}px">
        <svg class="lineas" width="${anchoL}" height="${altoL}" aria-hidden="true"><g transform="translate(${ox} ${oy})"><path d="${lineas.join("")}"/></g></svg>
        <div class="tarjetas" style="transform:translate(${ox}px,${oy}px)">${tarjetas.map((t) => tarjetaHtml(d, t, yo)).join("")}</div>
      </div>`;
    RZ.adjuntos.pintar(caja);
    const lienzo = caja.querySelector(".lienzo");
    // La vista: desplazamiento (tx, ty) y escala k
    let k = Math.min(1, Math.max(0.35, caja.clientWidth / 760)), tx = 0, ty = 0;
    const aplicar = () => { lienzo.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; };
    // Centra la persona elegida (o la que se diga) en la caja
    function centrar(animado) {
      const t = tarjetas.find((x) => x.foco) || tarjetas[0];
      if (!t) return;
      const cx = (t.x + ox + W / 2) * k, cy = (t.y + oy + H / 2) * k;
      tx = caja.clientWidth / 2 - cx;
      ty = caja.clientHeight * 0.48 - cy;
      lienzo.classList.toggle("animado", !!animado);
      aplicar();
      if (animado) setTimeout(() => lienzo.classList.remove("animado"), 320);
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
    encajar();
    return { centrar, zoom, encajar, tarjetas };
  }

  RZ.arbol = { disponer, montar, foto, W, H };
})();
