/*
 * Odisea — Las reglas del juego.
 *
 * Todo sale de repasar, día a día, lo que hay apuntado: no se guarda ningún
 * marcador. Así, si dos dispositivos apuntan cosas distintas, al juntarse el
 * resultado es siempre el mismo. Son funciones puras, sin pantalla: las pruebas
 * (tools/pruebas/piezas.mjs de SweetSuite) las usan tal cual.
 *
 *   experiencia  sube el nivel, y el de cada área
 *   monedas      se ganan con lo hecho y se gastan en la tienda
 *   energía      0 a 100: sube los días que cumples y baja un poco los que no
 *   forma        lo fuerte que está el avatar: sube al entrenar y, tras unos
 *                días parado, se va perdiendo despacio
 *
 * Fallar corta la racha y baja la energía; nunca quita nivel ni lo comprado.
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  const U = OD.u;

  const AREAS = [
    { id: "cuerpo", nombre: "Cuerpo", color: "#ff5c5c", atributo: "Fuerza" },
    { id: "mente", nombre: "Mente", color: "#a78bf7", atributo: "Cabeza" },
    { id: "social", nombre: "Gente", color: "#f6b94b", atributo: "Carisma" },
    { id: "dinero", nombre: "Dinero", color: "#50c99c", atributo: "Bolsillo" },
    { id: "cuidado", nombre: "Cuidado", color: "#599cf3", atributo: "Equilibrio" },
  ];
  const area = (id) => AREAS.find((a) => a.id === id) || AREAS[4];

  const DIFICULTAD = {
    1: { nombre: "Fácil", xp: 10, monedas: 5, forma: 0.3 },
    2: { nombre: "Normal", xp: 18, monedas: 9, forma: 0.6 },
    3: { nombre: "Difícil", xp: 30, monedas: 15, forma: 1 },
  };
  const dif = (n) => DIFICULTAD[n] || DIFICULTAD[2];
  const TAMANOS = {
    1: { nombre: "Pequeño", xp: 120, monedas: 80 },
    2: { nombre: "Mediano", xp: 300, monedas: 220 },
    3: { nombre: "Grande", xp: 800, monedas: 600 },
  };

  // ── Niveles ──
  const paraSubir = (n) => Math.round(80 * Math.pow(n, 1.35));   // de n a n+1
  function nivelDe(xp) {
    let n = 1, queda = xp;
    while (queda >= paraSubir(n) && n < 200) { queda -= paraSubir(n); n++; }
    return { nivel: n, llevas: Math.round(queda), hace: paraSubir(n), parte: queda / paraSubir(n) };
  }
  const TITULOS = [[1, "Recién llegado"], [3, "En marcha"], [6, "Constante"], [10, "Con ritmo"], [15, "De confianza"], [20, "Imparable"], [30, "Referente"], [40, "Leyenda"]];
  const titulo = (n) => TITULOS.filter((t) => n >= t[0]).pop()[1];

  // ── Hábitos ──
  // frec: { tipo: "dias", dias: [0…6] } (0 es lunes) o { tipo: "semana", veces: 3 }
  const toca = (h, d) => h.frec.tipo === "dias" && h.frec.dias.indexOf(U.diaSemana(d)) >= 0;
  const vivo = (h, d) => (h.desde || "0000") <= d && (!h.hasta || d <= h.hasta);

  // ── Las misiones de la semana: tres, las mismas en todos tus dispositivos ──
  const semilla = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const POZO = [
    { id: "cuerpo3", pide: "area", area: "cuerpo", texto: "Mueve el cuerpo 3 días", meta: 3, cuenta: (s) => s.diasDe.cuerpo.size, xp: 70, monedas: 40 },
    { id: "mente4", pide: "area", area: "mente", texto: "Cuatro ratos para la cabeza", meta: 4, cuenta: (s) => s.porArea.mente, xp: 60, monedas: 35 },
    { id: "social2", pide: "area", area: "social", texto: "Dos planes con gente", meta: 2, cuenta: (s) => s.porArea.social, xp: 60, monedas: 40 },
    { id: "dinero2", pide: "area", area: "dinero", texto: "Dos gestos con tu dinero", meta: 2, cuenta: (s) => s.porArea.dinero, xp: 50, monedas: 40 },
    { id: "cuidado5", pide: "area", area: "cuidado", texto: "Cinco veces te has cuidado", meta: 5, cuenta: (s) => s.porArea.cuidado, xp: 60, monedas: 35 },
    { id: "areas4", pide: "cuatro", area: "mente", texto: "Algo de cuatro áreas distintas", meta: 4, cuenta: (s) => AREAS.filter((a) => s.porArea[a.id] > 0).length, xp: 80, monedas: 45 },
    { id: "perfectos2", pide: "dias", area: "cuidado", texto: "Dos días con todo hecho", meta: 2, cuenta: (s) => s.perfectos, xp: 80, monedas: 50 },
    { id: "quince", area: "cuerpo", texto: "Quince hábitos en total", meta: 15, cuenta: (s) => s.total, xp: 90, monedas: 50 },
  ];
  // Solo las que se pueden hacer con las áreas de tus hábitos
  function misionesDe(lunes, areas, hayDias) {
    const valen = POZO.filter((m) => (m.pide === "area" ? areas.has(m.area) : m.pide === "cuatro" ? areas.size >= 4 : m.pide === "dias" ? hayDias : true));
    const orden = valen.map((m) => [semilla(lunes + m.id), m]).sort((a, b) => a[0] - b[0]);
    return orden.slice(0, 3).map((x) => x[1]);
  }
  const semanaVacia = () => ({ porArea: { cuerpo: 0, mente: 0, social: 0, dinero: 0, cuidado: 0 }, diasDe: { cuerpo: new Set() }, perfectos: 0, total: 0, porHabito: {} });

  // ── El ahorro de un mes ya cerrado (lo cuenta Solvento) ──
  // Hasta un 40 % de lo que entra: ahorrar más no da más, para no jugar con ello
  function premioMes(m) {
    if (!(m.ingresos > 0) || !(m.ahorro > 0)) return { xp: 0, monedas: 0, tasa: m.ingresos > 0 ? m.ahorro / m.ingresos : 0 };
    const tasa = m.ahorro / m.ingresos, t = Math.min(0.4, tasa);
    return { xp: Math.round(t * 600), monedas: Math.round(t * 500), tasa };
  }
  const premioEntreno = (e) => ({ xp: Math.round(30 + Math.min(40, (e.minutos || 0) * 0.5)), monedas: 15 });

  // ── El repaso ──
  function calcular(doc, hoy) {
    const HAB = new Map(doc.habitos.map((h) => [h.id, h]));
    const porDia = new Map(), dame = (d) => { if (!porDia.has(d)) porDia.set(d, { hechos: new Map(), entrenos: [] }); return porDia.get(d); };
    doc.hechos.forEach((x) => { if (HAB.has(x.habito) && x.dia <= hoy) dame(x.dia).hechos.set(x.habito, x); });
    doc.entrenos.forEach((e) => { if (e.dia <= hoy) dame(e.dia).entrenos.push(e); });
    const auto = doc.habitos.filter((h) => h.auto === "ironrack");
    const desde = doc.desde <= hoy ? doc.desde : hoy;

    const R = {
      xp: 0, monedas: 0, ganadas: 0, energia: 70, F: 0, C: 0,
      areas: {}, rachas: {}, mejores: {}, veces: {}, total: 0, perfectos: 0, entrenos: 0, misionesHechas: 0,
      dias: {}, semana: null, misiones: [], premiosMes: [], objetivos: [], logros: [], historia: [],
    };
    AREAS.forEach((a) => { R.areas[a.id] = 0; });
    const dar = (xp, mon, ar) => { R.xp += xp; R.monedas += mon; R.ganadas += mon; if (ar) R.areas[ar] += xp; };

    // Antes de empezar solo cuenta la forma: lo entrenado los tres últimos meses
    let parado = 0;
    for (let d = U.mas(desde, -90); d < desde; d = U.mas(d, 1)) {
      const n = (porDia.get(d) || { entrenos: [] }).entrenos.length;
      parado = n ? 0 : parado + 1;
      R.F += n;
      if (parado > 4) R.F *= 0.985;
    }

    const meses = doc.meses.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
    let sem = null, lunes = null;
    const areasDe = (d) => new Set(doc.habitos.filter((h) => vivo(h, d)).map((h) => h.area));
    const cerrarSemana = () => {
      if (!sem) return;
      doc.habitos.forEach((h) => {
        if (h.frec.tipo !== "semana" || !vivo(h, U.mas(lunes, 6))) return;
        const ok = (sem.porHabito[h.id] || 0) >= h.frec.veces;
        R.rachas[h.id] = ok ? (R.rachas[h.id] || 0) + 1 : 0;
        R.mejores[h.id] = Math.max(R.mejores[h.id] || 0, R.rachas[h.id]);
        // Una semana a medias quita un poco de energía; cumplida, da
        R.energia = lim(R.energia + (ok ? 5 : -4 * (1 - (sem.porHabito[h.id] || 0) / h.frec.veces)), 0, 100);
      });
    };

    let n = 0;
    for (let d = desde; d <= hoy && n < 4000; d = U.mas(d, 1), n++) {
      const l = U.semanaDe(d);
      if (l !== lunes) {
        cerrarSemana();
        lunes = l; sem = semanaVacia();
        sem.misiones = misionesDe(l, areasDe(d), doc.habitos.some((h) => h.frec.tipo === "dias" && vivo(h, d)));
        sem.dadas = new Set();
      }
      const dia = porDia.get(d) || { hechos: new Map(), entrenos: [] };
      const hechos = new Map(dia.hechos);
      let cuerpo = 0, cuidado = 0, xpDia = 0, monDia = 0;
      const apuntar = (xp, mon, ar) => { dar(xp, mon, ar); xpDia += xp; monDia += mon; };

      // Los entrenos de Ironrack dan su premio, y marcan el hábito de entrenar
      dia.entrenos.forEach((e) => {
        const p = premioEntreno(e);
        apuntar(p.xp, p.monedas, "cuerpo");
        cuerpo += 1; R.entrenos++;
        sem.diasDe.cuerpo.add(d);
      });
      if (dia.entrenos.length) auto.forEach((h) => { if (vivo(h, d)) hechos.set(h.id, { habito: h.id, dia: d, auto: true }); });

      // El hábito que toca y no se ha hecho corta su racha (hoy aún hay tiempo)
      const tocan = doc.habitos.filter((h) => vivo(h, d) && toca(h, d));
      tocan.forEach((h) => { if (!hechos.has(h.id) && d < hoy) R.rachas[h.id] = 0; });

      const factor = R.energia >= 70 ? 1.1 : R.energia < 30 ? 0.75 : 1;
      hechos.forEach((x, id) => {
        // Lo que valía el día que se hizo: cambiar el hábito después no quita nada
        const h = HAB.get(id), k = dif(x.dif || h.dificultad), ar = x.area || h.area;
        if (toca(h, d)) R.rachas[id] = (R.rachas[id] || 0) + 1;
        R.mejores[id] = Math.max(R.mejores[id] || 0, R.rachas[id] || 0);
        R.veces[id] = (R.veces[id] || 0) + 1;
        R.total++;
        sem.total++; sem.porArea[ar]++; sem.porHabito[id] = (sem.porHabito[id] || 0) + 1;
        if (ar === "cuerpo") sem.diasDe.cuerpo.add(d);
        if (x.auto) return;                        // ya ha dado lo suyo el entreno
        const extra = 1 + Math.min(0.5, Math.floor((R.rachas[id] || 0) / 7) * 0.1);
        apuntar(Math.round(k.xp * extra), Math.round(k.monedas * extra * factor), ar);
        if (ar === "cuerpo") cuerpo += k.forma;
        if (ar === "cuidado") cuidado += k.forma;
      });

      // Energía
      const hechosDeHoy = tocan.filter((h) => hechos.has(h.id)).length, p = tocan.length ? hechosDeHoy / tocan.length : 0;
      if (tocan.length) {
        if (p === 1) { R.perfectos++; sem.perfectos++; apuntar(10, 5, null); }
        R.energia += 12 * p - (d < hoy ? 10 * (1 - p) : 0);
      } else if (d < hoy) R.energia += (60 - R.energia) * 0.05;
      R.energia = lim(R.energia, 0, 100);

      // Forma
      parado = cuerpo > 0 ? 0 : parado + 1;
      R.F += cuerpo; R.C += cuidado;
      if (parado > 4 && d < hoy) R.F *= 0.985;
      if (d < hoy) R.C *= 0.995;

      // Misiones de la semana: se premian el día que se completan
      sem.misiones.forEach((m) => {
        if (sem.dadas.has(m.id) || m.cuenta(sem) < m.meta) return;
        sem.dadas.add(m.id); R.misionesHechas++;
        apuntar(m.xp, m.monedas, m.area);
      });

      // El mes cerrado se premia el primer día del siguiente
      if (d.slice(8) === "01") {
        const ym = U.mas(d, -1).slice(0, 7), m = meses.find((x) => x.id === ym);
        if (m && ym >= desde.slice(0, 7)) {
          const pr = premioMes(m);
          R.premiosMes.push(Object.assign({ id: ym, ahorro: m.ahorro }, pr));
          apuntar(pr.xp, pr.monedas, "dinero");
        }
      }
      R.dias[d] = { hechos: hechos.size, tocan: tocan.length, hechosTocan: hechosDeHoy, xp: xpDia, monedas: monDia, entrenos: dia.entrenos.length };
      R.historia.push({ d, xp: R.xp, energia: R.energia, fuerza: fuerzaDe(R.F) });
    }
    R.semana = sem; R.lunes = lunes;
    R.misiones = sem ? sem.misiones.map((m) => ({ id: m.id, texto: m.texto, area: m.area, meta: m.meta, llevas: Math.min(m.meta, m.cuenta(sem)), hecha: sem.dadas.has(m.id), xp: m.xp, monedas: m.monedas })) : [];

    // Objetivos: cuentan desde que se crearon
    R.objetivos = doc.objetivos.map((o) => {
      const t = TAMANOS[o.tamano] || TAMANOS[2], ini = o.desde || desde;
      let llevas = +o.avance || 0;
      if (o.fuente === "entrenos") llevas = doc.entrenos.filter((e) => e.dia >= ini && e.dia <= hoy).length;
      else if (o.fuente === "ahorro") llevas = Math.max(0, meses.filter((m) => m.id >= ini.slice(0, 7)).reduce((s, m) => s + (+m.ahorro || 0), 0));
      else if (String(o.fuente).indexOf("habito:") === 0) { const id = o.fuente.slice(7); llevas = doc.hechos.filter((x) => x.habito === id && x.dia >= ini && x.dia <= hoy).length; }
      const hecho = !!o.logrado || llevas >= o.meta;
      if (hecho) dar(t.xp, t.monedas, o.area);
      return Object.assign({}, o, { llevas, hecho, parte: lim(llevas / (o.meta || 1), 0, 1), xp: t.xp, monedas: t.monedas });
    });
    doc.compras.forEach((c) => { R.monedas -= +c.precio || 0; });
    doc.canjes.forEach((c) => { R.monedas -= +c.precio || 0; });

    Object.assign(R, nivelDe(R.xp));
    R.titulo = titulo(R.nivel);
    R.fuerza = fuerzaDe(R.F);
    R.peso = pesoDe(doc.avatar.complexion, R.F, R.C);
    R.parado = parado;
    R.mejorRacha = Math.max(0, ...Object.values(R.mejores));
    R.nivelArea = {};
    AREAS.forEach((a) => { R.nivelArea[a.id] = nivelDe(R.areas[a.id] * 2); });
    R.logros = LOGROS.map((l) => ({ id: l.id, nombre: l.nombre, texto: l.texto, meta: l.meta, llevas: Math.min(l.meta, l.cuenta(R, doc)), hecho: l.cuenta(R, doc) >= l.meta }));
    return R;
  }
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  // Unos 35 entrenos seguidos, la mitad del camino; unos 100, casi todo
  const fuerzaDe = (F) => 1 - Math.exp(-F / 50);
  const PARTIDA = { delgada: 0.15, normal: 0.5, barriga: 0.9 };
  function pesoDe(complexion, F, C) {
    const p0 = PARTIDA[complexion] ?? 0.5, k = 1 - Math.exp(-(F + 0.4 * C) / 40);
    return p0 + (0.32 - p0) * k;
  }

  const LOGROS = [
    { id: "primero", nombre: "El primer paso", texto: "Marca tu primer hábito", meta: 1, cuenta: (r) => r.total },
    { id: "diez", nombre: "Cogiendo carrerilla", texto: "50 hábitos hechos", meta: 50, cuenta: (r) => r.total },
    { id: "quinientos", nombre: "Ya es costumbre", texto: "500 hábitos hechos", meta: 500, cuenta: (r) => r.total },
    { id: "racha7", nombre: "Una semana entera", texto: "Racha de 7 en un hábito", meta: 7, cuenta: (r) => r.mejorRacha },
    { id: "racha30", nombre: "Un mes sin fallar", texto: "Racha de 30 en un hábito", meta: 30, cuenta: (r) => r.mejorRacha },
    { id: "racha100", nombre: "Cien de cien", texto: "Racha de 100 en un hábito", meta: 100, cuenta: (r) => r.mejorRacha },
    { id: "perfecto10", nombre: "Días redondos", texto: "10 días con todo hecho", meta: 10, cuenta: (r) => r.perfectos },
    { id: "entreno10", nombre: "Agujetas", texto: "10 entrenos en Ironrack", meta: 10, cuenta: (r) => r.entrenos },
    { id: "entreno50", nombre: "Hierro", texto: "50 entrenos en Ironrack", meta: 50, cuenta: (r) => r.entrenos },
    { id: "fuerte", nombre: "Mírate", texto: "Llega al 60 % de fuerza", meta: 60, cuenta: (r) => Math.floor(r.fuerza * 100) },
    { id: "ahorro3", nombre: "Hucha", texto: "Tres meses ahorrando el 10 % o más", meta: 3, cuenta: (r) => r.premiosMes.filter((m) => m.tasa >= 0.1).length },
    { id: "misiones10", nombre: "Misión cumplida", texto: "10 misiones de la semana", meta: 10, cuenta: (r) => r.misionesHechas },
    { id: "compras5", nombre: "De tiendas", texto: "Compra 5 cosas", meta: 5, cuenta: (r, d) => d.compras.length },
    { id: "nivel10", nombre: "Doble cifra", texto: "Llega al nivel 10", meta: 10, cuenta: (r) => r.nivel },
    { id: "objetivo1", nombre: "Dicho y hecho", texto: "Cumple un objetivo tuyo", meta: 1, cuenta: (r) => r.objetivos.filter((o) => o.hecho).length },
  ];

  OD.reglas = { AREAS, area, DIFICULTAD, dif, TAMANOS, nivelDe, paraSubir, titulo, toca, vivo, calcular, premioMes, premioEntreno, fuerzaDe, pesoDe, misionesDe, LOGROS };
})();
