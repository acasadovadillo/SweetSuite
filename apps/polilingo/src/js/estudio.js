/*
 * Polilingo — Lo que llevas aprendido: de cada palabra, su nivel y el día en
 * que toca repasarla. Cada cosa tiene su identificador: «ja:saludos:p0» (la
 * palabra), «ru:l:Ж ж» (una letra) o «fr:m:…» (una palabra tuya).
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const A = PL.almacen, U = PL.u, M = PL.motor;
  const doc = () => A.S.doc;

  const ORDEN = ["en", "fr", "it", "ru", "ja", "ar"];
  const actual = () => PL.idiomas[doc().ajustes.idioma] || null;

  // Las letras de cada alfabeto, como si fueran palabras
  const letras = {};
  ORDEN.forEach((id) => {
    const L = PL.idiomas[id];
    letras[id] = L.letras.flatMap((g, n) => g.items.map((c) => ({
      id: id + ":l:" + c.signo, tipo: "l", tema: (g.grupo || "") + n, grupo: g.grupo || "", texto: c.signo, es: c.son, nota: c.nota || "", ej: c.ej, ejes: c.ejes, formas: c.formas,
      voz: c.ej ? c.ej.replace(/́/g, "") : c.signo, otras: [],
    })));
  });
  // Solo se practican los alfabetos que no son el nuestro
  const tieneAlfabeto = (id) => ["ru", "ja", "ar"].includes(id);

  const propias = (id) => doc().propias.filter((p) => p.idioma === id).map((p) => ({ id: p.id, tipo: "p", tema: "mias", mia: true, texto: p.texto, lectura: p.lectura || "", es: p.es, voz: p.texto, otras: [] }));
  const todas = (id) => PL.idiomas[id].items.concat(propias(id));
  function cosa(k) {
    const [id, clase] = k.split(":");
    if (!PL.idiomas[id]) return null;
    if (clase === "l") return letras[id].find((x) => x.id === k) || null;
    if (clase === "m") return propias(id).find((x) => x.id === k) || null;
    return PL.idiomas[id].porId[k] || null;
  }

  const niveles = () => new Map(doc().palabras.map((p) => [p.id, p]));
  // Lo que toca hoy en un idioma, lo más atrasado primero
  function tocan(id, hoy = U.dia()) {
    return doc().palabras.filter((p) => p.id.startsWith(id + ":") && p.toca <= hoy).sort((a, b) => (a.toca < b.toca ? -1 : a.toca > b.toca ? 1 : a.nivel - b.nivel))
      .map((p) => ({ x: cosa(p.id), nivel: p.nivel })).filter((p) => p.x);
  }
  function cuenta(id) {
    const n = { aprendidas: 0, dominadas: 0, letras: 0, total: PL.idiomas[id].items.length, totalLetras: letras[id].length };
    doc().palabras.forEach((p) => {
      if (!p.id.startsWith(id + ":") || p.nivel < 1) return;
      if (p.id.split(":")[1] === "l") { n.letras++; return; }
      n.aprendidas++; if (p.nivel >= M.DOMINADA) n.dominadas++;
    });
    return n;
  }

  // ── Las lecciones: tres por tema (cinco palabras, otras cinco y las frases) ──
  const PARTES = ["Palabras 1–5", "Palabras 6–10", "Frases"];
  function deLeccion(id, tema, parte) {
    const xs = PL.idiomas[id].items.filter((x) => x.tema === tema);
    return parte === 2 ? xs.filter((x) => x.tipo === "f") : xs.filter((x) => x.tipo === "p").slice(parte * 5, parte * 5 + 5);
  }
  const hechas = () => new Set(doc().lecciones.map((l) => l.id));
  function proxima(id) {
    const h = hechas();
    for (const t of PL.temas) for (let p = 0; p < 3; p++) if (!h.has(id + ":" + t.id + ":" + p)) return { tema: t, parte: p };
    return null;
  }

  // ── Al terminar: cada palabra a su nivel ──
  // En una lección, lo nuevo entra en el nivel 1 y toca mañana. Lo que ya se
  // sabía solo cambia si le tocaba, para que repetir no lo aleje de más.
  function apuntar({ idioma, tipo, leccion, vistos, fallados, bien, total, ms }) {
    const hoy = U.dia(), t = Date.now();
    A.cambiar((d) => {
      const m = new Map(d.palabras.map((p) => [p.id, p]));
      vistos.forEach((k) => {
        const mal = fallados.has(k), p = m.get(k);
        if (!p) { d.palabras.push({ id: k, nivel: 1, toca: U.masDias(hoy, 1), fallos: mal ? 1 : 0, creado: t, mod: t }); return; }
        if (p.toca > hoy && !mal) return;
        p.nivel = p.nivel ? M.siguiente(p.nivel, !mal) : 1;
        p.toca = U.masDias(hoy, M.DIAS[p.nivel]);
        if (mal) p.fallos = (p.fallos || 0) + 1;
        p.mod = t;
      });
      if (leccion) {
        const l = d.lecciones.find((x) => x.id === leccion);
        if (l) { l.veces = (l.veces || 1) + 1; l.mod = t; } else d.lecciones.push({ id: leccion, veces: 1, creado: t, mod: t });
      }
      d.sesiones.push({ id: U.uid(), t, idioma, tipo, bien, total, ms: Math.min(ms, 3600000), creado: t, mod: t });
    });
  }

  PL.estudio = { ORDEN, PARTES, actual, letras, tieneAlfabeto, propias, todas, cosa, niveles, tocan, cuenta, deLeccion, hechas, proxima, apuntar };
})();
