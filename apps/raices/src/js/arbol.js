/*
 * Raíces — El árbol: todas las personas, alrededor de una.
 *
 * Arriba, sus antepasados (padres, abuelos, bisabuelos…), cada pareja
 * centrada sobre su hijo; en su fila, sus hermanos por orden de nacimiento y
 * sus parejas; abajo, sus descendientes, cada uno con su pareja y sus hijos.
 * Alrededor, todos los demás (tíos, primos, familia política…), y abajo del
 * todo los que aún no tienen parentesco con nadie: no se queda nadie fuera.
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
  const M = RZ.modelo, F = RZ.fechas, esc = RZ.u.esc;

  // Cada persona (ancho y alto), hueco entre personas y entre generaciones
  // (H: el medallón y una cinta de hasta cuatro líneas: nombre y apellido, y las fechas)
  const W = 150, H = 128, GX = 26, GY = 66;
  const FILA = H + GY;
  // El medallón: dónde cae su centro (desde arriba) y la mitad de su alto
  const MED_Y = 37, MED_R = 37;

  // ── La disposición ──
  // Devuelve { tarjetas: [{ id, x, y, foco, mas }], ramas: [curva], nudos: [punto], sueltos, caja: { x0, y0, x1, y1 } }
  // Cada rama es una curva [x0 y0 c1x c1y c2x c2y x1 y1]; los nudos, donde se une una pareja.
  //
  // Primero va el «núcleo»: la persona del centro con sus antepasados, sus
  // hermanos y sus descendientes (cada uno con sus parejas y sus hijos). Con
  // «todos», después se cuelga a todos los demás, para que no quede nadie
  // fuera: los tíos y los primos, las familias políticas, las otras parejas…
  // Cada grupo que falta se coloca en la fila que le toca, por fuera de lo que
  // ya está puesto (a la izquierda lo de la rama paterna, a la derecha lo de la
  // materna), con una rama hasta su pariente. Los que no tienen ningún
  // parentesco con nadie del árbol van abajo del todo, «sin enlazar todavía».

  // Una rama que baja de (x0, y0) a (x1, y1) en curva; recta, se mece un poco
  function bajar(ramas, x0, y0, x1, y1) {
    const dy = y1 - y0, s = Math.abs(x1 - x0) < 1 ? 9 : 0;
    ramas.push([x0, y0, x0 + s, y0 + dy * 0.6, x1 - s, y1 - dy * 0.6, x1, y1]);
  }
  // Una rama de lado a lado (la de una pareja), algo arqueada; «alto», cuánto sube
  const cruzar = (ramas, x0, x1, y, alto = 12) => ramas.push([x0, y, x0 + (x1 - x0) / 3, y - alto, x0 + (2 * (x1 - x0)) / 3, y - alto, x1, y]);

  // Los casados (y no separados) llevan dos alianzas en su nudo; las demás parejas, el nudo
  const casados = (f) => !!f && f.tipo !== "pareja" && !f.separacion;

  // Una rama de un pariente que queda lejos: baja hasta el hueco entre las dos
  // filas («yHueco»), va por él de lado a lado y baja hasta (x1, y1). Así no
  // atraviesa los medallones de la fila de arriba.
  function bajarLejos(ramas, x0, y0, x1, y1, yHueco) {
    if (Math.abs(x1 - x0) < W * 1.2) {
      // Cerca: si sale de entre una pareja, primero recta hasta debajo de sus cintas
      const yp = Math.min(yHueco, y1) - 14;
      if (Math.abs(x1 - x0) > 4 && yp > y0 + 16) {
        ramas.push([x0, y0, x0 + 3, y0 + (yp - y0) * 0.35, x0 - 3, y0 + (yp - y0) * 0.7, x0, yp]);
        return bajar(ramas, x0, yp, x1, y1);
      }
      return bajar(ramas, x0, y0, x1, y1);
    }
    const s = x1 > x0 ? 1 : -1, yh = Math.min(yHueco, y1), c = 30;
    // Primero recta hacia abajo (entre las cintas de la fila de arriba), luego la curva
    const yr = Math.max(y0, yh - 22);
    if (yr > y0 + 1) ramas.push([x0, y0, x0 + 4, y0 + (yr - y0) * 0.35, x0 - 4, y0 + (yr - y0) * 0.7, x0, yr]);
    ramas.push([x0, yr, x0, yh - 6, x0 + s * c * 0.3, yh, x0 + s * c, yh]);
    if (yh >= y1 - 1) { ramas.push([x0 + s * c, yh, x0 + (x1 - x0) / 3, yh + 3, x0 + (2 * (x1 - x0)) / 3, yh + 3, x1, y1]); return; }
    ramas.push([x0 + s * c, yh, x0 + (x1 - x0) / 3, yh + 3, x0 + (2 * (x1 - x0)) / 3, yh + 3, x1 - s * c, yh]);
    ramas.push([x1 - s * c, yh, x1 - s * c * 0.3, yh, x1, yh + (y1 - yh) * 0.25, x1, y1]);
  }
  // Dos de la misma fila (hermanos sin padres a la vista, o pareja que no está
  // al lado): una rama por el hueco de encima que baja a cada uno
  function unirEnFila(ramas, nudos, xa, xb, yFila, pareja, f) {
    const yh = yFila - GY / 2 - 4;
    bus(ramas, [xa, xb], yh, yFila);
    if (pareja) nudos.push([(xa + xb) / 2, yh - 3, casados(f)]);
  }

  // Hermanos sin padres a la vista: una rama por encima de todos («yb»), de la
  // que baja una a cada uno (en xs), hasta la fila en y = 0 (o «yFila»)
  function bus(ramas, xs, yb, yFila = 0) {
    const a = Math.min(...xs), b = Math.max(...xs), c = 26;
    if (b - a < 1) return bajar(ramas, a, yb, a, yFila);
    ramas.push([a, yFila, a, yb + 12, a + c * 0.3, yb, a + c, yb]);
    ramas.push([a + c, yb, a + (b - a) / 3, yb - 3, a + (2 * (b - a)) / 3, yb - 3, b - c, yb]);
    ramas.push([b - c, yb, b - c * 0.3, yb, b, yb + 12, b, yFila]);
    xs.filter((x) => x > a + 1 && x < b - 1).forEach((x) => bajar(ramas, x, yb - 2, x, yFila));
  }

  // Dónde ocupa cada fila un grupo de tarjetas: y → [x mínima, x máxima]
  function perfil(ts) {
    const m = new Map();
    ts.forEach((t) => { const e = m.get(t.y); if (!e) m.set(t.y, [t.x, t.x + W]); else { e[0] = Math.min(e[0], t.x); e[1] = Math.max(e[1], t.x + W); } });
    return m;
  }
  function mover(g, dx, dy = 0) {
    g.tarjetas.forEach((t) => { t.x += dx; t.y += dy; });
    g.ramas.forEach((r) => { for (let i = 0; i < 8; i += 2) { r[i] += dx; r[i + 1] += dy; } });
    g.nudos.forEach((n) => { n[0] += dx; n[1] += dy; });
    if (g.enlace) { g.enlace.x0 += dx; g.enlace.x1 += dx; g.enlace.y += dy; }
  }
  // Junta el grupo «g» con lo ya puesto («a»), a la izquierda (lado < 0) o a la
  // derecha: lo más cerca posible de dx0 sin pisar nada en ninguna fila
  function hueco(a, g, lado, dx0) {
    const pa = perfil(a.tarjetas);
    let dx = dx0;
    perfil(g.tarjetas).forEach(([x0, x1], y) => {
      const e = pa.get(y);
      if (e) dx = lado < 0 ? Math.min(dx, e[0] - GX - x1) : Math.max(dx, e[1] + GX - x0);
    });
    return isFinite(dx) ? dx : 0;
  }
  function pegar(a, g, lado, dx0) {
    const dx = hueco(a, g, lado, dx0);
    mover(g, dx);
    a.tarjetas.push(...g.tarjetas); a.ramas.push(...g.ramas); a.nudos.push(...g.nudos);
    return dx;
  }
  // De dónde sale la rama de los hijos de la familia «f»: del nudo de la
  // pareja si están los dos, o de debajo del padre o la madre que esté
  function salida(f, ts) {
    const cs = f.conyuges.map((c) => c && ts.find((t) => t.id === c)).filter(Boolean);
    if (!cs.length) return null;
    // (una pareja en la misma fila está siempre unida por su rama, con el nudo en medio)
    if (cs.length === 2 && cs[0].y === cs[1].y) return [(cs[0].x + cs[1].x) / 2 + W / 2, cs[0].y + H / 2 - 9];
    return [cs[0].x + W / 2, cs[0].y + H - 4];
  }

  // El núcleo: la persona, sus antepasados, sus hermanos y sus descendientes.
  // «enlace» es el punto de arriba por el que se le puede colgar de su familia.
  function nucleo(d, focoId, arriba, abajo) {
    const tarjetas = [], ramas = [], nudos = [];
    const poner = (id, x, y, extra) => { tarjetas.push(Object.assign({ id, x, y }, extra || {})); };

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
      const total = (r.p ? r.p.ancho : 0) + (r.p && r.m ? GX : 0) + (r.m ? r.m.ancho : 0);
      let x = cx - total / 2;
      const cxs = [];
      if (r.p) { cxs.push(x + r.p.ancho / 2); colocarRama(r.p, x + r.p.ancho / 2, nivel + 1); x += r.p.ancho + GX; }
      if (r.m) { cxs.push(x + r.m.ancho / 2); colocarRama(r.m, x + r.m.ancho / 2, nivel + 1); }
      unirPadres(cxs, -(nivel + 1) * FILA, [cx], y, M.padres(d, r.id).familia);
    }
    // La pareja de arriba (o el padre solo) con sus hijos de abajo
    function unirPadres(cxsPadres, yPadres, cxsHijos, yHijos, f) {
      const medio = yPadres + H / 2;
      if (cxsPadres.length === 2) {
        const [a, b] = cxsPadres, xBaja = (a + b) / 2;
        cruzar(ramas, a + W / 2 - 4, b - W / 2 + 4, medio);
        nudos.push([xBaja, medio - 9, casados(f)]);
        cxsHijos.forEach((x) => bajarLejos(ramas, xBaja, medio - 9, x, yHijos, yHijos - GY / 2));
      } else cxsHijos.forEach((x) => bajarLejos(ramas, cxsPadres[0], yPadres + H - 4, x, yHijos, yHijos - GY / 2));
    }

    // Descendientes: cada persona con sus parejas al lado y sus hijos debajo
    function bloque(id, nivel, vistos) {
      // Primero los hijos que tuvo sola (van debajo de ella) y luego los de cada
      // pareja, en el orden en que están las parejas a su derecha: así no se cruzan
      const fams = M.familiasComoConyuge(d, id).slice().sort((a, b) => (M.otro(a, id) ? 1 : 0) - (M.otro(b, id) ? 1 : 0));
      const parejas = fams.map((f) => M.otro(f, id));
      const anchoFila = W * (1 + parejas.filter(Boolean).length) + GX * parejas.filter(Boolean).length;
      const grupos = nivel < abajo ? fams.map((f) => M.hijosDe(d, f).filter((h) => !vistos.has(h)).map((h) => { vistos.add(h); return bloque(h, nivel + 1, vistos); })) : fams.map(() => []);
      const anchoHijos = grupos.flat().reduce((s, b, i) => s + b.ancho + (i ? GX : 0), 0);
      const mas = nivel === abajo && fams.some((f) => f.hijos.length);
      return { id, fams, parejas, grupos, anchoFila, ancho: Math.max(anchoFila, anchoHijos), mas };
    }
    function colocarBloque(b, cx, nivel, { xPersona = null, extra = {} } = {}) {
      const y = nivel * FILA;
      // La persona y sus parejas, en fila, centradas en cx (o la persona ya puesta en xPersona)
      let x = xPersona != null ? xPersona - W / 2 : cx - b.anchoFila / 2;
      const xP = x + W / 2;
      poner(b.id, x, y, Object.assign({ mas: b.mas }, extra));
      const xsPareja = [];
      b.parejas.forEach((pid, i) => {
        if (!pid) { xsPareja.push(null); return; }
        x += W + GX;
        xsPareja.push(x + W / 2);
        poner(pid, x, y, { pareja: true });
        cruzar(ramas, x - GX - 4, x + 4, y + H / 2);
        nudos.push([x - GX / 2, y + H / 2 - 9, casados(b.fams[i])]);
      });
      // Los hijos de cada pareja, debajo y en su orden
      const todos = b.grupos.flat();
      if (!todos.length) return xP;
      const total = todos.reduce((s, h, i) => s + h.ancho + (i ? GX : 0), 0);
      let xh = cx - total / 2;
      b.grupos.forEach((g, i) => {
        if (!g.length) return;
        // (la rama va a cada hijo, no al centro de su fila: si tiene pareja, no a sus alianzas)
        const cxs = g.map((h) => { const c = xh + h.ancho / 2; xh += h.ancho + GX; return colocarBloque(h, c, nivel + 1); });
        // De dónde baja la rama: entre la persona y esa pareja, o de la persona si va sola
        const xp = xsPareja[i];
        const xBaja = xp != null ? xp - W / 2 - GX / 2 : xP;
        const yBaja = xp != null ? y + H / 2 - 9 : y + H - 4;
        cxs.forEach((c) => bajarLejos(ramas, xBaja, yBaja, c, (nivel + 1) * FILA, (nivel + 1) * FILA - GY / 2));
      });
      return xP;
    }

    // La fila de la persona: hermanos mayores, ella con sus parejas, hermanos menores
    const foco = M.persona(d, focoId);
    if (!foco) return { tarjetas, ramas, nudos, enlace: null };
    const { padre, madre, familia } = M.padres(d, focoId);
    const hermanos = familia ? M.hijosDe(d, familia).filter((h) => h !== focoId) : [];
    const orden = familia ? M.hijosDe(d, familia) : [focoId];
    const i = orden.indexOf(focoId);
    const mayores = hermanos.filter((h) => orden.indexOf(h) < i), menores = hermanos.filter((h) => orden.indexOf(h) > i);
    const vistos = new Set([focoId, ...hermanos]);
    const b = bloque(focoId, 0, vistos);
    // La persona en x = 0, sus parejas a la derecha y sus hijos centrados debajo de la fila
    colocarBloque(b, b.anchoFila / 2, 0, { xPersona: W / 2, extra: { foco: true } });
    // Los hermanos, a los lados, cada uno con sus parejas y sus hijos, sin pisar nada
    const yo = { tarjetas, ramas, nudos };
    const cxsHermanos = [W / 2];
    const hermano = (h, lado) => {
      const g = { tarjetas: [], ramas: [], nudos: [] }, antes = [tarjetas.length, ramas.length, nudos.length];
      colocarBloque(bloque(h, 0, vistos), 0, 0, { extra: { hermano: true } });
      g.tarjetas = tarjetas.splice(antes[0]); g.ramas = ramas.splice(antes[1]); g.nudos = nudos.splice(antes[2]);
      pegar(yo, g, lado, lado < 0 ? Infinity : -Infinity);
      const t = g.tarjetas.find((x) => x.id === h);
      cxsHermanos.push(t.x + W / 2);
    };
    mayores.slice().reverse().forEach((h) => hermano(h, -1));
    menores.forEach((h) => hermano(h, 1));
    // Los padres, centrados sobre la persona
    let enlace = null;
    if (arriba > 0 && (padre || madre)) {
      const rp = padre ? rama(padre.id, 1) : null, rm = madre ? rama(madre.id, 1) : null;
      const total = (rp ? rp.ancho : 0) + (rp && rm ? GX : 0) + (rm ? rm.ancho : 0);
      let x = W / 2 - total / 2;
      const cxs = [];
      if (rp) { cxs.push(x + rp.ancho / 2); colocarRama(rp, x + rp.ancho / 2, 1); x += rp.ancho + GX; }
      if (rm) { cxs.push(x + rm.ancho / 2); colocarRama(rm, x + rm.ancho / 2, 1); }
      unirPadres(cxs, -FILA, cxsHermanos, 0, familia);
    } else if (hermanos.length) {
      // Hermanos sin padres a la vista: cuelgan de una misma rama
      const yb = -GY / 2 - 4;
      bus(ramas, cxsHermanos, yb);
      enlace = { x0: Math.min(...cxsHermanos), x1: Math.max(...cxsHermanos), y: yb };
    } else enlace = { x0: W / 2, x1: W / 2, y: 0 };
    return { tarjetas, ramas, nudos, enlace };
  }

  // El mismo árbol, pero solo con las personas de «ids» (y sus familias entre ellas)
  const recorte = (d, ids) => Object.assign({}, d, {
    personas: d.personas.filter((p) => ids.has(p.id)),
    familias: d.familias.map((f) => Object.assign({}, f, { conyuges: f.conyuges.map((c) => (ids.has(c) ? c : null)), hijos: f.hijos.filter((h) => ids.has(h)) })),
  });

  // Lo lejos que está cada persona de la del centro: un paso por cada padre,
  // hijo o pareja; dos por un hermano sin padres a la vista (como si se
  // pasara por ellos)
  function lejania(d, focoId) {
    const dist = new Map([[focoId, 0]]), cola = [[0, focoId]];
    const vecinos = (id) => {
      const v = [];
      M.familiasComoHijo(d, id).forEach((f) => {
        f.conyuges.forEach((c) => c && v.push([c, 1]));
        if (!f.conyuges.some(Boolean)) f.hijos.forEach((h) => h !== id && v.push([h, 2]));
      });
      M.familiasComoConyuge(d, id).forEach((f) => { f.conyuges.forEach((c) => c && c !== id && v.push([c, 1])); f.hijos.forEach((h) => v.push([h, 1])); });
      return v;
    };
    while (cola.length) {
      cola.sort((a, b) => a[0] - b[0]);
      const [k, id] = cola.shift();
      if (k > dist.get(id)) continue;
      vecinos(id).forEach(([o, c]) => { if (!dist.has(o) || k + c < dist.get(o)) { dist.set(o, k + c); cola.push([k + c, o]); } });
    }
    return dist;
  }

  function disponer(d, focoId, { arriba = Infinity, abajo = Infinity, todos = false } = {}) {
    const a = nucleo(d, focoId, arriba, abajo);
    let sueltos = null;
    // Las dos mitades: lo de la rama del padre (él y sus antepasados), a la
    // izquierda (-1); lo de la madre, a la derecha (1). Lo demás, en medio (0)
    const mitad = new Map(), { padre: pa, madre: ma } = M.padres(d, focoId);
    const subir = (id, lado, vistos = new Set()) => {
      if (!id || vistos.has(id)) return; vistos.add(id); mitad.set(id, lado);
      const x = M.padres(d, id); subir(x.padre && x.padre.id, lado, vistos); subir(x.madre && x.madre.id, lado, vistos);
    };
    if (pa) subir(pa.id, -1);
    if (ma) subir(ma.id, 1);
    if (todos && a.tarjetas.length) {
      const puestos = new Set(a.tarjetas.map((t) => t.id));
      const donde = (id) => a.tarjetas.find((t) => t.id === id);
      const centro = W / 2;
      // Con quién de lo ya puesto tiene parentesco (primero, de quién es hijo)
      function ancla(id) {
        for (const f of M.familiasComoHijo(d, id)) { const c = f.conyuges.find((c) => c && puestos.has(c)); if (c) return { tipo: "hijo", f, de: donde(c), fila: donde(c).y + FILA }; }
        for (const f of M.familiasComoConyuge(d, id)) { const h = f.hijos.find((h) => puestos.has(h)); if (h) return { tipo: "padre", f, de: donde(h), fila: donde(h).y - FILA }; }
        for (const f of M.familiasComoConyuge(d, id)) { const o = M.otro(f, id); if (o && puestos.has(o)) return { tipo: "pareja", f, de: donde(o), fila: donde(o).y }; }
        for (const f of M.familiasComoHijo(d, id)) { const h = f.hijos.find((h) => h !== id && puestos.has(h)); if (h) return { tipo: "hermano", de: donde(h), fila: donde(h).y }; }
        return null;
      }
      const resto = () => d.personas.filter((p) => !puestos.has(p.id));
      const grupoDe = (id, ids) => nucleo(recorte(d, ids), id, Infinity, Infinity);
      // Se cuelga primero a los parientes más cercanos: los tíos antes que los
      // tíos abuelos, y estos antes que sus hijos… Así cada grupo de hermanos
      // queda junto, al lado de su hermano, y lo más lejano va por fuera
      const lejos = lejania(d, focoId);
      // Los padres de un grupo de hermanos que acaba de colgarse (los abuelos,
      // con los tíos recién puestos) estaban centrados sobre el hijo del
      // núcleo: se llevan sobre todos sus hijos, y se vuelve a bajar la rama a
      // los que ya estaban. Solo si son lo más alto de su rama (sin padres a la
      // vista), si sus hijos de antes son todos del núcleo y si caben en su fila
      const delNucleo = new Set(puestos), recentrados = new Set();
      function recentrar(f, g) {
        if (recentrados.has(f.id)) return null;
        recentrados.add(f.id);
        const cs = f.conyuges.map((c) => c && donde(c)).filter(Boolean);
        if (!cs.length || (cs.length === 2 && cs[0].y !== cs[1].y)) return null;
        if (cs.some((c) => { const x = M.padres(d, c.id); return (x.padre && puestos.has(x.padre.id)) || (x.madre && puestos.has(x.madre.id)); })) return null;
        const nuevos = new Set(g.tarjetas.map((t) => t.id)), fila = cs[0].y;
        const hijos = f.hijos.map((h) => a.tarjetas.find((t) => t.id === h)).filter((t) => t && t.y === fila + FILA);
        const antes = hijos.filter((t) => !nuevos.has(t.id));
        if (!antes.length || antes.some((t) => !delNucleo.has(t.id))) return null;
        const x0 = Math.min(...cs.map((c) => c.x)), x1 = Math.max(...cs.map((c) => c.x)) + W;
        let dx = (Math.min(...hijos.map((t) => t.x)) + Math.max(...hijos.map((t) => t.x)) + W) / 2 - (x0 + x1) / 2;
        // Sin pisar a nadie de su fila
        a.tarjetas.forEach((t) => {
          if (t.y !== fila || cs.includes(t)) return;
          if (dx < 0 && t.x + W <= x0) dx = Math.max(dx, t.x + W + GX - x0);
          if (dx > 0 && t.x >= x1) dx = Math.min(dx, t.x - GX - x1);
        });
        if (Math.abs(dx) < 1) return null;
        // Se quitan las ramas que bajaban a los hijos de antes (se siguen desde
        // donde salían hasta que llegan a su fila)
        const sal = salida(f, a.tarjetas), fuera = new Set();
        let puntas = [sal[0] + "," + sal[1]];
        while (puntas.length) {
          const siguen = [];
          a.ramas.forEach((r, i) => {
            if (fuera.has(i) || !puntas.includes(r[0] + "," + r[1])) return;
            fuera.add(i);
            if (r[7] < fila + FILA - 0.5) siguen.push(r[6] + "," + r[7]);
          });
          puntas = siguen;
        }
        const quedan = a.ramas.filter((r, i) => !fuera.has(i));
        a.ramas.length = 0; a.ramas.push(...quedan);
        // Se mueven las tarjetas, la rama de la pareja y su nudo
        const yMedio = fila + H / 2;
        a.ramas.forEach((r) => { if (cs.length === 2 && r[1] === yMedio && r[7] === yMedio && r[0] >= x0 && r[6] <= x1) for (let i = 0; i < 8; i += 2) r[i] += dx; });
        a.nudos.forEach((n) => { if (n[1] === yMedio - 9 && n[0] > x0 && n[0] < x1) n[0] += dx; });
        cs.forEach((c) => { c.x += dx; });
        const nueva = salida(f, a.tarjetas);
        antes.forEach((t) => bajarLejos(a.ramas, nueva[0], nueva[1], t.x + W / 2, t.y, t.y - GY / 2));
        return nueva;
      }
      for (let vueltas = 0; vueltas < 5000; vueltas++) {
        const quedan = resto();
        let p = null, an = null;
        for (const x of quedan) {
          const e = ancla(x.id);
          if (e && (!p || (lejos.get(x.id) ?? Infinity) < (lejos.get(p.id) ?? Infinity))) { p = x; an = e; }
        }
        if (!p) break;
        const g = grupoDe(p.id, new Set(quedan.map((x) => x.id)));
        mover(g, 0, an.fila);
        const yoT = g.tarjetas.find((t) => t.id === p.id);
        // A qué lado va: el de la rama de la que cuelga. Los hijos de una
        // pareja, por donde está la pareja (los tíos de la rama del padre, a
        // la izquierda; los de la madre, a la derecha)
        const sal = an.tipo === "hijo" ? salida(an.f, a.tarjetas) : null;
        const ref = sal ? sal[0] : an.de.x + W / 2;
        // Una pareja o un hermano en la misma fila (o si no hay lado claro): donde quede más cerca
        const dx0 = an.de.x - yoT.x;
        const cerca = () => (Math.abs(hueco(a, g, -1, dx0) - dx0) < Math.abs(hueco(a, g, 1, dx0) - dx0) ? -1 : 1);
        // Lo que cuelga de una de las dos mitades va siempre a su lado
        const mi = mitad.get(an.de.id) || 0;
        const lado = mi || (an.tipo === "pareja" || an.tipo === "hermano" || Math.abs(ref - centro) <= 1 ? cerca() : ref < centro ? -1 : 1);
        pegar(a, g, lado, dx0);
        g.tarjetas.forEach((t) => { if (!mitad.has(t.id)) mitad.set(t.id, mi); });
        // La rama hasta su pariente, por el hueco entre las filas
        if (an.tipo === "hijo") {
          // Los padres, centrados sobre todos sus hijos (si nada se lo impide)
          const sal2 = recentrar(an.f, g) || sal;
          // Hasta la rama de los hermanos (el punto de ella más cercano) o hasta él
          const e = g.enlace, x1 = Math.min(e.x1, Math.max(e.x0, sal2[0]));
          bajarLejos(a.ramas, sal2[0], sal2[1], x1, e.y, e.y < an.fila ? e.y : an.fila - GY / 2);
        } else if (an.tipo === "padre") {
          const [x0, y0] = salida(an.f, g.tarjetas);
          bajarLejos(a.ramas, x0, y0, an.de.x + W / 2, an.de.y, an.de.y - GY / 2);
        } else {
          unirEnFila(a.ramas, a.nudos, an.de.x + W / 2, yoT.x + W / 2, yoT.y, an.tipo === "pareja", an.f);
        }
        g.tarjetas.forEach((t) => puestos.add(t.id));
      }
      // Los que no tienen parentesco con nadie del árbol: abajo, en filas
      const quedan = resto();
      if (quedan.length) {
        const pa = perfil(a.tarjetas), ys = [...pa.keys()];
        const x0 = Math.min(...[...pa.values()].map((e) => e[0])), x1 = Math.max(...[...pa.values()].map((e) => e[1]));
        const ancho = Math.max(x1 - x0, 5 * (W + GX));
        let y = Math.max(...ys) + FILA + 110, x = x0, altoFila = 0, xMax = x0;
        const yCinta = y - 112;
        while (resto().length) {
          const q = resto(), g = grupoDe(q[0].id, new Set(q.map((p) => p.id)));
          g.tarjetas.forEach((t) => puestos.add(t.id));
          const pg = [...perfil(g.tarjetas).entries()];
          const gx0 = Math.min(...pg.map(([, e]) => e[0])), gx1 = Math.max(...pg.map(([, e]) => e[1]));
          const gy0 = Math.min(...pg.map(([k]) => k)), gy1 = Math.max(...pg.map(([k]) => k));
          if (x > x0 && x + (gx1 - gx0) > x0 + ancho) { y += altoFila + GY; x = x0; altoFila = 0; }
          mover(g, x - gx0, y - gy0);
          a.tarjetas.push(...g.tarjetas); a.ramas.push(...g.ramas); a.nudos.push(...g.nudos);
          xMax = Math.max(xMax, x + gx1 - gx0);
          x += gx1 - gx0 + GX * 2;
          altoFila = Math.max(altoFila, gy1 - gy0 + H);
        }
        sueltos = { x: (x0 + xMax) / 2, y: yCinta, n: quedan.length };
      }
    }
    const { tarjetas, ramas, nudos } = a;
    if (!tarjetas.length) return { tarjetas, ramas, nudos, sueltos, linajes: [], caja: { x0: 0, y0: 0, x1: W, y1: H } };
    const ap = (p) => ((p && p.apellidos) || "").trim().split(/\s+/)[0];
    // Los cuatro linajes: el apellido de cada abuelo, en una cinta sobre él
    const linajes = [];
    [pa, ma].forEach((x) => { if (!x) return; const y = M.padres(d, x.id); [y.padre, y.madre].forEach((ab) => {
      const t = ab && tarjetas.find((t) => t.id === ab.id);
      if (t && ap(ab)) linajes.push({ x: t.x + W / 2, y: t.y, texto: ap(ab), id: ab.id });
    }); });
    // (lo más alto cuenta también las ramas)
    const xs = tarjetas.map((t) => t.x), ys = tarjetas.map((t) => t.y).concat(ramas.map((r) => Math.min(r[1], r[3], r[5], r[7]) - 8));
    // La cinta de los sueltos es más ancha que un medallón: también cuenta
    const xa = sueltos ? [sueltos.x - 170, sueltos.x + 170] : [];
    return { tarjetas, ramas, nudos, sueltos, linajes, mitad, caja: { x0: Math.min(...xs, ...xa), y0: Math.min(...ys, ...linajes.map((l) => l.y - 30)), x1: Math.max(...xs.map((x) => x + W), ...xa), y1: Math.max(...ys) + H } };
  }

  // ── Pintar ──
  const foto = (p, clase = "") => p.foto
    ? `<span class="foto ${clase}"><img data-adjunto="${esc(p.foto)}" alt=""><b>${esc(M.iniciales(p))}</b></span>`
    : `<span class="foto ${clase} sin-foto"><b>${esc(M.iniciales(p))}</b></span>`;

  // Cada persona, un medallón con su retrato (o sus iniciales) y una cinta con
  // su nombre y sus años. Al verlo, tocarla la marca (y, si ya lo está, abre su
  // ficha); al editar, la elige. El árbol no cambia: solo se mueve la vista.
  // Lo que dice la cinta: el nombre con el primer apellido y, debajo, cuándo
  // nació y cuándo murió, con su cruz (en una línea si cabe; si no, en dos).
  // La letra del nombre se achica si no cabe; la cinta crece con lo que lleve.
  const ANCHO_CINTA = W - 36;
  function cinta(p, esYo) {
    const nombre = M.nombreCorto(p);
    // (un apellido compuesto, «Fernández-Villaverde», se parte por el guion)
    const palabra = Math.max(...nombre.split(/[\s-]+/).map((x) => x.length));
    // (que quepa la palabra más larga a lo ancho y todo el nombre en dos líneas)
    const letra = Math.max(9.5, Math.min(13.5, ANCHO_CINTA / (0.6 * palabra), (2 * ANCHO_CINTA) / (0.66 * nombre.length)));
    const n = F.corta(p.nacimiento && p.nacimiento.fecha), m = F.corta(p.defuncion && p.defuncion.fecha);
    const partes = [n && "n. " + n, M.fallecida(p) && (m ? "† " + m : "†")].filter(Boolean);
    let lineas = partes.join(" · ").length <= 21 ? (partes.length ? [partes.join(" · ")] : []) : partes;
    if (esYo) lineas = lineas.length && (lineas[0] + " · Tú").length <= 21 ? ["Tú · " + lineas[0]].concat(lineas.slice(1)) : ["Tú"].concat(lineas);
    return { nombre, letra: Math.round(letra * 10) / 10, lineas };
  }
  function tarjetaHtml(d, t, yo, editar, elegido, marcado) {
    const p = M.persona(d, t.id);
    if (!p) return "";
    const cls = ["ficha", "medallon", "sexo-" + (p.sexo || "x"), t.id === marcado ? "foco" : "", t.hermano ? "hermano" : "", t.pareja ? "pareja" : "", M.fallecida(p) ? "fallecida" : "", p.id === yo ? "yo" : "", editar && p.id === elegido ? "elegido" : ""].filter(Boolean).join(" ");
    const c = cinta(p, p.id === yo);
    const accion = editar ? "elegirEnArbol" : t.id === marcado ? "verFicha" : "enfocar";
    const que = editar ? ". Elegir para editar" : t.id === marcado ? ". Abrir su ficha" : "";
    return `<button type="button" class="${cls}" data-a="${accion}" data-id="${esc(p.id)}" style="left:${t.x}px;top:${t.y}px"
        aria-label="${esc(M.nombre(p))}${M.alias(p) ? ", «" + esc(M.alias(p)) + "»" : ""}${M.anos(p) ? ", " + esc(M.anos(p)) : ""}${que}" ${editar ? `aria-pressed="${p.id === elegido}"` : ""}>
      <span class="marco">${foto(p)}</span>
      <span class="cinta"><b${c.letra < 13.5 ? ` style="font-size:${c.letra}px"` : ""}>${esc(c.nombre)}</b>${M.alias(p) ? `<small class="alias">«${esc(M.alias(p))}»</small>` : ""}${c.lineas.map((l) => `<small>${esc(l)}</small>`).join("")}</span>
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
        // (sin hojas encima de los nudos ni de las alianzas)
        if (nudos.some((n) => Math.abs(n[0] - x) < 26 && Math.abs(n[1] - y) < 20)) continue;
        hojas.push(`<use href="#rz-hoja" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${giro.toFixed(0)}) scale(${e})"/>`);
        // A veces, un brote de tres hojas pequeñas
        if (azar(semilla + 3) > 0.72) hojas.push(`<use href="#rz-brote" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(giro + lado * 20).toFixed(0)}) scale(${(e * 0.8).toFixed(2)})"/>`);
      }
    });
    const nudo = nudos.map(([x, y, anillos]) => `<use href="#${anillos ? "rz-alianzas" : "rz-nudo"}" x="${x}" y="${y}"/>`).join("");
    return `<defs>
        <path id="rz-hoja" d="M0 0C5-6 14-7 21-1C14 5 5 5 0 0Z"/>
        <g id="rz-brote"><path d="M0 0L14 0"/><use href="#rz-hoja" transform="translate(14 0) scale(.55)"/><use href="#rz-hoja" transform="translate(8 0) rotate(-50) scale(.5)"/><use href="#rz-hoja" transform="translate(8 0) rotate(50) scale(.5)"/></g>
        <g id="rz-nudo"><circle r="6.5"/><circle r="2.6" class="nudo-centro"/></g>
        <linearGradient id="rz-oro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7a8"/><stop offset=".45" stop-color="#e0bd6a"/><stop offset="1" stop-color="#9c7630"/></linearGradient>
        <g id="rz-alianzas"><g transform="scale(1.5)">
          <circle fill="none" stroke="#2a1f0c" stroke-width="4.4" cx="-5" cy="0" r="7.2"/><circle fill="none" stroke="url(#rz-oro)" stroke-width="2.5" cx="-5" cy="0" r="7.2"/>
          <circle fill="none" stroke="#2a1f0c" stroke-width="4.4" cx="5" cy="0" r="7.2"/><circle fill="none" stroke="url(#rz-oro)" stroke-width="2.5" cx="5" cy="0" r="7.2"/>
          <path fill="none" stroke="#2a1f0c" stroke-width="4.4" d="M-1.62 -6.36A7.2 7.2 0 0 1 1.36 -3.38"/><path fill="none" stroke="url(#rz-oro)" stroke-width="2.5" d="M-1.62 -6.36A7.2 7.2 0 0 1 1.36 -3.38"/>
          <path fill="none" stroke="#fff6d8" stroke-width="1" stroke-linecap="round" opacity=".85" d="M-10.64 -2.05A6 6 0 0 1 -8 -5.2M2.95 -5.64A6 6 0 0 1 7.05 -5.64"/>
        </g></g>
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
  // El apellido de cada abuelo, en una cinta pequeña colgada encima de él
  const linajeHtml = (l) => `<div class="tapiz-linaje" style="left:${l.x}px;top:${l.y - 24}px" aria-hidden="true"><span>${esc(l.texto)}</span></div>`;

  // ── Editar desde el árbol ──
  // Los botones de alrededor de la persona elegida: qué le falta y qué se le
  // puede añadir. Van en coordenadas de la pantalla, no del lienzo.
  const ICONOS = {
    mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    lapiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  };
  function editorHtml(d, id) {
    const p = M.persona(d, id);
    if (!p) return "";
    const { padre, madre } = M.padres(d, id), n = esc(M.nombreCorto(p));
    const mas = (rel, txt, donde, etq) => `<button type="button" class="ed-mas ed-${donde}" data-a="anadirPariente" data-rel="${rel}" data-de="${esc(id)}" aria-label="${etq} de ${n}">${ICONOS.mas}${txt}</button>`;
    return `${padre && madre ? "" : `<div class="ed-grupo ed-arriba">${padre ? "" : mas("padre", "Padre", "a", "Añadir el padre")}${madre ? "" : mas("madre", "Madre", "a", "Añadir la madre")}</div>`}
      ${mas("hermano", "Hermano/a", "izq", "Añadir un hermano o hermana")}
      ${mas("pareja", "Pareja", "der", "Añadir una pareja")}
      <div class="ed-grupo ed-abajo">${mas("hijo", "Hijo/a", "b", "Añadir un hijo o hija")}</div>
      <button type="button" class="ed-icono ed-lapiz" data-a="editarPersona" data-id="${esc(id)}" aria-label="Editar a ${n}" title="Editar">${ICONOS.lapiz}</button>`;
  }

  // Monta el árbol en «caja», entero y siempre igual, desde «focoId» (la raíz:
  // uno mismo). Opciones: modo («ver» o «editar»), marcado (la persona que se
  // mira, con el brillo), elegido (a quién se edita) y vista (dónde estaba la
  // vista, para no moverla al volver a pintar). Devuelve { centrar, zoom,
  // encajar, elegir, irA, estado, tarjetas }.
  function montar(caja, d, focoId, opciones = {}) {
    const editar = opciones.modo === "editar";
    const marcado = opciones.marcado || focoId;
    let elegido = editar ? opciones.elegido || marcado : null;
    const { tarjetas, ramas, nudos, sueltos, linajes, caja: c } = disponer(d, focoId, Object.assign({ todos: true }, opciones));
    const yo = d.ajustes.yo;
    const m = 1400; // margen alrededor (el paño sigue aunque se aleje mucho)
    const ox = -c.x0 + m, oy = -c.y0 + m, anchoL = c.x1 - c.x0 + 2 * m, altoL = c.y1 - c.y0 + 2 * m;
    caja.classList.add("tapiz");
    caja.classList.toggle("editando", editar);
    caja.innerHTML = `<div class="lienzo" style="width:${anchoL}px;height:${altoL}px">
        <svg class="lineas" width="${anchoL}" height="${altoL}" aria-hidden="true"><g transform="translate(${ox} ${oy})">${ramasSvg(ramas, nudos, { x: -ox, y: -oy, w: anchoL, h: altoL })}</g></svg>
        <div class="tarjetas" style="transform:translate(${ox}px,${oy}px)">${linajes.map(linajeHtml).join("")}${sueltos ? `<div class="tapiz-sueltos" style="left:${sueltos.x}px;top:${sueltos.y}px"><span>Sin enlazar todavía</span><small>${editar ? "Tócalos y añádeles un pariente: en «¿Quién?» puedes elegir a alguien que ya está" : "Aún no tienen parentesco con nadie del árbol"}</small></div>` : ""}${tarjetas.map((t) => tarjetaHtml(d, t, yo, editar, elegido, marcado)).join("")}</div>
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
    }
    // El tamaño de la caja se apunta al mover la vista: al volver a pintar, esta caja ya no está en la página
    let wc = caja.clientWidth, hc = caja.clientHeight;
    const aplicar = () => { lienzo.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; if (caja.isConnected) { wc = caja.clientWidth; hc = caja.clientHeight; } colocarEditor(); };
    function elegir(id, { mover = true } = {}) {
      elegido = id;
      caja.querySelectorAll(".medallon").forEach((b) => { const si = b.dataset.id === id; b.classList.toggle("elegido", si); b.setAttribute("aria-pressed", si); });
      if (editor) { editor.innerHTML = editorHtml(d, id); colocarEditor(); }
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
    // Centra en la caja a la persona marcada (o a «id»)
    function centrar(animado, id = marcado) {
      const t = tarjetas.find((x) => x.id === id) || tarjetas.find((x) => x.foco) || tarjetas[0];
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
      const nk = Math.min(1.6, Math.max(0.15, k * f));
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
        const nk = Math.min(1.6, Math.max(0.15, ini.k * (dist(ps[0], ps[1]) / (dist(ps0[0], ps0[1]) || 1))));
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
    // Con «entero» (el botón «Verlo entero»), todo a la vista aunque se vea pequeño
    function encajar(entero) {
      const cw = caja.clientWidth, ch = caja.clientHeight, bw = c.x1 - c.x0 + 48, bh = c.y1 - c.y0 + 48;
      const kk = Math.min(1, cw / bw, ch / bh);
      if (kk < 0.5 && !entero) { k = Math.max(0.5, Math.min(1, cw / 760)); centrar(false); return; }
      k = Math.max(0.15, kk);
      tx = cw / 2 - (ox + (c.x0 + c.x1) / 2) * k;
      ty = ch / 2 - (oy + (c.y0 + c.y1) / 2) * k;
      aplicar();
    }
    // Lleva la vista hasta alguien, solo si no se ve bien
    function irA(id, animado) {
      const t = tarjetas.find((x) => x.id === id);
      if (!t) return;
      const x0 = tx + (t.x + ox) * k, y0 = ty + (t.y + oy) * k, m = 24;
      if (x0 >= m && y0 >= m && x0 + W * k <= caja.clientWidth - m && y0 + H * k <= caja.clientHeight - m) return;
      centrar(animado, id);
    }
    const v = opciones.vista;
    // (solo si la caja mide lo mismo: al girar el móvil, se vuelve a encajar)
    if (v && isFinite(v.k) && isFinite(v.tx) && isFinite(v.ty) && v.w === caja.clientWidth && v.h === caja.clientHeight) { k = v.k; tx = v.tx; ty = v.ty; aplicar(); } else encajar();
    if (editar) elegir(elegido, { mover: !v });
    return { centrar, zoom, encajar, elegir, irA, tarjetas, estado: () => ({ k, tx, ty, w: wc, h: hc }) };
  }

  RZ.arbol = { disponer, montar, foto, cinta, W, H };
})();
