/*
 * Raíces — Las personas y sus parentescos.
 *
 * Como en GEDCOM, los parentescos no van en cada persona sino en las
 * FAMILIAS: una familia es una pareja (dos «cónyuges», o uno solo si el otro
 * no se conoce) y sus hijos. Así, los padres de alguien son la pareja de la
 * familia donde es hijo; sus parejas, las de las familias donde es cónyuge; y
 * sus hermanos, los otros hijos de la familia de sus padres.
 *
 *   persona: { id, nombre, apellidos, alias (su mote, cómo le llamaban), sexo ("h", "m" o ""), nacimiento: { fecha, lugar },
 *              defuncion: { fecha, lugar }, fallecida, ocupacion, notas, foto (id de un adjunto),
 *              eventos: [{ id, tipo, fecha, lugar, nota }] }
 *   familia: { id, conyuges: [a, b] (cualquiera puede ser null), hijos: [ids], tipo ("matrimonio" o "pareja"),
 *              fecha, lugar (de la boda), separacion }
 *
 * Las funciones de consulta reciben el documento; las de cambiar, también, y
 * lo cambian (se llaman dentro de RZ.almacen.cambiar).
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const F = RZ.fechas;

  const TIPOS_EVENTO = [
    ["bautismo", "Bautismo"], ["residencia", "Residencia"], ["estudios", "Estudios"], ["trabajo", "Trabajo"],
    ["emigracion", "Emigración"], ["servicio", "Servicio militar"], ["entierro", "Entierro"], ["otro", "Otro"],
  ];
  const nombreEvento = (t) => (TIPOS_EVENTO.find((x) => x[0] === t) || [t, "Otro"])[1];

  // ── Consultas ──
  const persona = (d, id) => (id ? d.personas.find((p) => p.id === id) || null : null);
  const familia = (d, id) => d.familias.find((f) => f.id === id) || null;
  const nombre = (p) => (p ? [p.nombre, p.apellidos].filter(Boolean).join(" ").trim() || "Sin nombre" : "");
  // Su mote, cómo le llamaban («el Chato», «Lauri»), sin comillas
  const alias = (p) => (p && p.alias ? String(p.alias).trim().replace(/^[«"'“]+|[»"'”]+$/g, "").trim() : "");
  // Lo que se mira al buscar a alguien: su nombre y su alias
  const buscable = (p) => (p ? nombre(p) + " " + alias(p) : "");
  const nombreCorto = (p) => (p ? [p.nombre, (p.apellidos || "").split(/\s+/)[0]].filter(Boolean).join(" ").trim() || "Sin nombre" : "");
  const iniciales = (p) => {
    const n = (p && p.nombre || "").trim(), a = (p && p.apellidos || "").trim();
    return ((n[0] || "") + (a[0] || "")).toUpperCase() || "?";
  };
  const fallecida = (p) => !!(p && (p.fallecida || (p.defuncion && (p.defuncion.fecha || p.defuncion.lugar))));
  // «1890–1965», «n. 1990», «1890–?», o «» si no hay nada
  function anos(p) {
    if (!p) return "";
    const n = F.anoCorto(p.nacimiento && p.nacimiento.fecha), m = F.anoCorto(p.defuncion && p.defuncion.fecha);
    if (n && m) return n + "–" + m;
    if (n) return fallecida(p) ? n + "–?" : "n. " + n;
    if (m) return "†" + m;
    return fallecida(p) ? "†" : "";
  }

  const familiasComoHijo = (d, id) => d.familias.filter((f) => f.hijos.includes(id));
  const familiasComoConyuge = (d, id) => d.familias.filter((f) => f.conyuges.includes(id));
  const otro = (f, id) => f.conyuges.find((c) => c && c !== id) || null;
  // Padre y madre (por el sexo; si no se sabe, por el orden): { padre, madre, familia }
  function padres(d, id) {
    const f = familiasComoHijo(d, id)[0];
    if (!f) return { padre: null, madre: null, familia: null };
    const [a, b] = f.conyuges.map((c) => persona(d, c));
    let padre = a, madre = b;
    if ((a && a.sexo === "m") || (b && b.sexo === "h")) { padre = b; madre = a; }
    return { padre: padre || null, madre: madre || null, familia: f };
  }
  const parejas = (d, id) => familiasComoConyuge(d, id).map((f) => ({ familia: f, pareja: persona(d, otro(f, id)) }));
  const porNacimiento = (d) => (a, b) => F.orden(persona(d, a)?.nacimiento?.fecha) - F.orden(persona(d, b)?.nacimiento?.fecha);
  const hijosDe = (d, f) => f.hijos.filter((h) => persona(d, h)).slice().sort(porNacimiento(d));
  function hijos(d, id) {
    const out = [];
    familiasComoConyuge(d, id).forEach((f) => hijosDe(d, f).forEach((h) => { if (!out.includes(h)) out.push(h); }));
    return out.map((h) => persona(d, h));
  }
  function hermanos(d, id) {
    const out = [];
    familiasComoHijo(d, id).forEach((f) => f.hijos.forEach((h) => { if (h !== id && !out.includes(h) && persona(d, h)) out.push(h); }));
    return out.sort(porNacimiento(d)).map((h) => persona(d, h));
  }

  // Cuántas generaciones hay por encima de alguien (él cuenta como una)
  function generacionesArriba(d, id, vistos = new Set()) {
    if (!id || vistos.has(id)) return 0;
    vistos.add(id);
    const { padre, madre } = padres(d, id);
    return 1 + Math.max(generacionesArriba(d, padre && padre.id, vistos), generacionesArriba(d, madre && madre.id, vistos));
  }
  // Las generaciones del árbol entero: la cadena más larga de padres a hijos
  function generaciones(d) {
    const memo = new Map();
    const prof = (id, pila) => {
      if (memo.has(id)) return memo.get(id);
      if (pila.has(id)) return 0;
      pila.add(id);
      const { padre, madre } = padres(d, id);
      const n = 1 + Math.max(padre ? prof(padre.id, pila) : 0, madre ? prof(madre.id, pila) : 0);
      pila.delete(id);
      memo.set(id, n);
      return n;
    };
    return d.personas.reduce((m, p) => Math.max(m, prof(p.id, new Set())), 0);
  }

  // ¿Quién es esta persona para «yo»? (padre, abuela, tío, prima…), o ""
  function parentesco(d, yo, id) {
    if (!yo || !id || yo === id) return yo === id ? "Tú" : "";
    // Antepasados de cada uno con la distancia
    const subir = (x) => {
      const m = new Map([[x, 0]]), cola = [x];
      while (cola.length) {
        const c = cola.shift(), { padre, madre } = padres(d, c);
        [padre, madre].forEach((p) => { if (p && !m.has(p.id)) { m.set(p.id, m.get(c) + 1); cola.push(p.id); } });
      }
      return m;
    };
    const A = subir(yo), B = subir(id);
    let mejor = null;
    A.forEach((da, x) => { if (B.has(x)) { const db = B.get(x); if (!mejor || da + db < mejor[0] + mejor[1]) mejor = [da, db]; } });
    const p = persona(d, id), s = p && p.sexo, g = (h, m, x) => (s === "h" ? h : s === "m" ? m : x);
    if (!mejor) {
      if (parejas(d, yo).some((x) => x.pareja && x.pareja.id === id)) return g("Tu marido", "Tu mujer", "Tu pareja");
      return "";
    }
    const [a, b] = mejor;
    const bis = (n) => (n <= 0 ? "" : n === 1 ? "bis" : n === 2 ? "tatara" : "tras" + "tatara".repeat(n - 2));
    if (b === 0) { // antepasado directo
      if (a === 1) return g("Tu padre", "Tu madre", "Tu padre o madre");
      if (a === 2) return g("Tu abuelo", "Tu abuela", "Tu abuelo o abuela");
      return g("Tu " + bis(a - 2) + "abuelo", "Tu " + bis(a - 2) + "abuela", "Tu " + bis(a - 2) + "abuelo o abuela");
    }
    if (a === 0) { // descendiente directo
      if (b === 1) return g("Tu hijo", "Tu hija", "Tu hijo o hija");
      if (b === 2) return g("Tu nieto", "Tu nieta", "Tu nieto o nieta");
      return g("Tu " + bis(b - 2) + "nieto", "Tu " + bis(b - 2) + "nieta", "Tu " + bis(b - 2) + "nieto o nieta");
    }
    if (a === 1 && b === 1) return g("Tu hermano", "Tu hermana", "Tu hermano o hermana");
    if (b === 1) return a === 2 ? g("Tu tío", "Tu tía", "Tu tío o tía") : g("Tu tío " + bis(a - 3) + "abuelo", "Tu tía " + bis(a - 3) + "abuela", "Tu tío o tía " + bis(a - 3) + "abuelos");
    if (a === 1) return b === 2 ? g("Tu sobrino", "Tu sobrina", "Tu sobrino o sobrina") : g("Tu sobrino " + bis(b - 3) + "nieto", "Tu sobrina " + bis(b - 3) + "nieta", "Tu sobrino o sobrina " + bis(b - 3) + "nietos");
    if (a === b) {
      const grado = ["hermano", "segundo", "tercero", "cuarto"][a - 2];
      if (!grado) return "Pariente lejano";
      const primo = "Tu primo " + grado, prima = "Tu prima " + (grado === "hermano" ? "hermana" : grado.replace(/o$/, "a"));
      return g(primo, prima, primo + " o " + prima.slice(3));
    }
    return "Pariente lejano";
  }

  // ── Cambios (sobre el documento, dentro de almacen.cambiar) ──
  const ahora = () => Date.now();
  const tocar = (x) => { x.mod = ahora(); return x; };
  function nuevaPersona(d, datos) {
    const p = Object.assign({ id: RZ.u.uid(), nombre: "", apellidos: "", alias: "", sexo: "", nacimiento: { fecha: "", lugar: "" }, defuncion: { fecha: "", lugar: "" },
      fallecida: false, ocupacion: "", notas: "", foto: null, eventos: [], creado: ahora() }, datos);
    d.personas.push(tocar(p));
    return p;
  }
  function nuevaFamilia(d, conyuges, hijos) {
    const f = { id: RZ.u.uid(), conyuges: [conyuges[0] || null, conyuges[1] || null], hijos: hijos || [], tipo: "matrimonio", fecha: "", lugar: "", separacion: "", creado: ahora() };
    d.familias.push(tocar(f));
    return f;
  }
  const error = (msg) => { const e = new Error(msg); e.code = "PARENTESCO"; return e; };
  // ¿Sería «a» antepasado de sí mismo si se le pone a «b» de padre?
  function seriaBucle(d, hijo, padre) {
    const vistos = new Set(), cola = [hijo];
    while (cola.length) {
      const x = cola.shift();
      if (x === padre) return true;
      if (vistos.has(x)) continue;
      vistos.add(x);
      hijos(d, x).forEach((h) => cola.push(h.id));
    }
    return false;
  }

  // Pone a «padreId» de padre o madre de «hijoId»
  function ponerPadre(d, hijoId, padreId) {
    if (hijoId === padreId) throw error("Nadie puede ser su propio padre");
    if (seriaBucle(d, hijoId, padreId)) throw error("Sería antepasado de sí mismo");
    const f = familiasComoHijo(d, hijoId)[0];
    if (!f) {
      // ¿El padre ya tiene una familia sin hijos ni pareja? Mejor una nueva, con el hijo
      nuevaFamilia(d, [padreId, null], [hijoId]);
      return;
    }
    if (f.conyuges.includes(padreId)) return;
    const hueco = f.conyuges.indexOf(null);
    if (hueco < 0) throw error("Ya tiene padre y madre");
    f.conyuges[hueco] = padreId;
    tocar(f);
  }
  // Une a dos personas como pareja (si no lo estaban ya)
  function ponerPareja(d, a, b) {
    if (a === b) throw error("Nadie puede ser su propia pareja");
    const ya = d.familias.find((f) => f.conyuges.includes(a) && f.conyuges.includes(b));
    if (ya) return ya;
    // Si «a» tiene una familia con hijos y sin el otro cónyuge, se completa esa
    const sola = familiasComoConyuge(d, a).find((f) => f.conyuges.includes(null));
    if (sola) { sola.conyuges[sola.conyuges.indexOf(null)] = b; return tocar(sola); }
    return nuevaFamilia(d, [a, b], []);
  }
  // Pone a «hijoId» de hijo de «padreId» (en «familiaId», si tiene varias parejas)
  function ponerHijo(d, padreId, hijoId, familiaId) {
    if (hijoId === padreId) throw error("Nadie puede ser su propio hijo");
    if (seriaBucle(d, hijoId, padreId)) throw error("Sería antepasado de sí mismo");
    const suya = familiasComoHijo(d, hijoId)[0];
    const fams = familiasComoConyuge(d, padreId);
    const f = (familiaId && fams.find((x) => x.id === familiaId)) || (fams.length === 1 ? fams[0] : null);
    if (suya) {
      // Ya tiene familia de padres: se pone ahí al padre, si cabe
      if (suya.conyuges.includes(padreId)) return;
      if (f && f !== suya && !suya.conyuges.some(Boolean)) {
        // Su familia era solo de hermanos: se pasan todos a la del padre
        suya.hijos.forEach((h) => { if (!f.hijos.includes(h)) f.hijos.push(h); });
        d.familias = d.familias.filter((x) => x !== suya);
        d.borrados[suya.id] = ahora();
        tocar(f);
        return;
      }
      return ponerPadre(d, hijoId, padreId);
    }
    if (f) { f.hijos.push(hijoId); tocar(f); return; }
    nuevaFamilia(d, [padreId, null], [hijoId]);
  }
  // Pone a «b» de hermano de «a» (en la familia de sus padres; si no la hay, una sin padres)
  function ponerHermano(d, a, b) {
    if (a === b) return;
    const f = familiasComoHijo(d, a)[0];
    const fb = familiasComoHijo(d, b)[0];
    if (f && fb && f !== fb) throw error("Ya tiene otros padres");
    if (f) { if (!f.hijos.includes(b)) { f.hijos.push(b); tocar(f); } return; }
    if (fb) { if (!fb.hijos.includes(a)) { fb.hijos.push(a); tocar(fb); } return; }
    nuevaFamilia(d, [null, null], [a, b]);
  }
  // Deshacer un parentesco
  function quitarPadre(d, hijoId, padreId) {
    familiasComoHijo(d, hijoId).forEach((f) => {
      const i = f.conyuges.indexOf(padreId);
      if (i >= 0) { f.conyuges[i] = null; tocar(f); }
    });
    limpiar(d);
  }
  function quitarPareja(d, familiaId, id) {
    const f = familia(d, familiaId);
    if (!f) return;
    const i = f.conyuges.indexOf(id);
    if (i >= 0) { f.conyuges[i] = null; tocar(f); }
    limpiar(d);
  }
  function quitarHijo(d, padreId, hijoId) {
    familiasComoConyuge(d, padreId).forEach((f) => { if (f.hijos.includes(hijoId)) { f.hijos = f.hijos.filter((h) => h !== hijoId); tocar(f); } });
    limpiar(d);
  }
  function quitarHermano(d, a, b) {
    familiasComoHijo(d, a).forEach((f) => { if (f.hijos.includes(b) && !f.conyuges.some(Boolean)) { f.hijos = f.hijos.filter((h) => h !== b); tocar(f); } });
    limpiar(d);
  }
  // Fuera las familias que ya no unen a nadie
  function limpiar(d) {
    d.familias = d.familias.filter((f) => {
      const n = f.conyuges.filter(Boolean).length + f.hijos.length;
      if (n >= 2) return true;
      d.borrados[f.id] = ahora();
      return false;
    });
  }
  function borrarPersona(d, id) {
    d.personas = d.personas.filter((p) => p.id !== id);
    d.borrados[id] = ahora();
    d.familias.forEach((f) => {
      if (f.conyuges.includes(id) || f.hijos.includes(id)) {
        f.conyuges = f.conyuges.map((c) => (c === id ? null : c));
        f.hijos = f.hijos.filter((h) => h !== id);
        tocar(f);
      }
    });
    d.fuentes.forEach((s) => { if (s.personas.includes(id)) { s.personas = s.personas.filter((x) => x !== id); tocar(s); } });
    if (d.ajustes.yo === id) { d.ajustes.yo = null; d.ajustes.mod = ahora(); }
    limpiar(d);
  }

  // ── Lugares ──
  const claveLugar = (s) => F.sinAcentos(s).replace(/[^a-z0-9ñ]+/g, " ").trim();
  const lugar = (d, nombreLugar) => { const k = claveLugar(nombreLugar); return k ? d.lugares.find((l) => claveLugar(l.nombre) === k) || null : null; };
  // Todos los lugares que salen en el árbol, con quién y qué pasó en cada uno
  function lugaresUsados(d) {
    const m = new Map();
    const apuntar = (nombreLugar, quien, que, fecha) => {
      const k = claveLugar(nombreLugar);
      if (!k) return;
      if (!m.has(k)) m.set(k, { nombre: nombreLugar.trim(), hechos: [] });
      m.get(k).hechos.push({ quien, que, fecha });
    };
    d.personas.forEach((p) => {
      if (p.nacimiento?.lugar) apuntar(p.nacimiento.lugar, p.id, "Nacimiento", p.nacimiento.fecha);
      if (p.defuncion?.lugar) apuntar(p.defuncion.lugar, p.id, "Defunción", p.defuncion.fecha);
      (p.eventos || []).forEach((e) => { if (e.lugar) apuntar(e.lugar, p.id, nombreEvento(e.tipo), e.fecha); });
    });
    d.familias.forEach((f) => { if (f.lugar) f.conyuges.filter(Boolean).forEach((c) => apuntar(f.lugar, c, f.tipo === "pareja" ? "Unión" : "Boda", f.fecha)); });
    d.lugares.forEach((l) => { const k = claveLugar(l.nombre); if (!m.has(k)) m.set(k, { nombre: l.nombre, hechos: [] }); });
    return [...m.values()].map((x) => Object.assign(x, { datos: lugar(d, x.nombre) })).sort((a, b) => b.hechos.length - a.hechos.length || a.nombre.localeCompare(b.nombre, "es"));
  }

  RZ.modelo = {
    TIPOS_EVENTO, nombreEvento,
    persona, familia, nombre, nombreCorto, alias, buscable, iniciales, fallecida, anos,
    familiasComoHijo, familiasComoConyuge, otro, padres, parejas, hijos, hijosDe, hermanos,
    generacionesArriba, generaciones, parentesco,
    nuevaPersona, nuevaFamilia, ponerPadre, ponerPareja, ponerHijo, ponerHermano,
    quitarPadre, quitarPareja, quitarHijo, quitarHermano, borrarPersona, limpiar, tocar,
    claveLugar, lugar, lugaresUsados,
  };
})();
