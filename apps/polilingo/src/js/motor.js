/*
 * Polilingo — El motor: qué ejercicios lleva una lección, cuándo vale una
 * respuesta y cuándo toca repasar cada palabra. Sin pantalla: solo cuentas.
 *
 * El repaso es espaciado: cada acierto aleja la siguiente vez (1, 3, 7, 16, 35
 * y 90 días) y cada fallo la acerca.
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});

  const DIAS = [0, 1, 3, 7, 16, 35, 90], TOPE = DIAS.length - 1, DOMINADA = 4;
  const siguiente = (nivel, bien) => (bien ? Math.min(TOPE, nivel + 1) : Math.max(1, nivel - 2));

  function barajar(l) {
    const a = l.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ── Comparar lo escrito ──
  // Sin mayúsculas, tildes, vocales breves del árabe ni puntuación
  const limpia = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ًͯ-ٰٕ]/g, "").normalize("NFC")
    .replace(/[’'ʿʾ`´]/g, "").replace(/[.,;:!?¿¡؟،。、？！…«»"—-]+/g, " ").replace(/\s+/g, " ").trim();
  // La lectura en letras latinas admite escribir largas o breves: ohayou, ohayo
  const limpiaLectura = (t) => limpia(t).replace(/ou/g, "o").replace(/([aeiou])\1+/g, "$1").replace(/ /g, "");
  // Lo justo para no contar como error las tildes ni los apóstrofos curvos
  const exacta = (t) => String(t).toLowerCase().replace(/[’`´]/g, "'").replace(/[.,;:!?¿¡؟،。、？！…]+/g, " ").replace(/\s+/g, " ").trim();

  function distancia(a, b) {
    let f = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const g = [i];
      for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      f = g;
    }
    return f[b.length];
  }

  // ¿Vale lo escrito? { ok, casi }: «casi» si faltaba una tilde, el artículo o una letra
  function corregir(escrito, x, idioma) {
    const r = limpia(escrito);
    if (!r) return { ok: false, casi: false };
    const validas = [x.texto].concat(x.otras || []), sinArt = (t) => (x.tipo !== "f" && idioma.articulos ? limpia(exacta(t).replace(idioma.articulos, "")) : limpia(t));
    const sinEsp = idioma.sinEspacios ? (t) => limpia(t).replace(/ /g, "") : limpia;
    if (x.kana) validas.push(x.kana.join(""));
    const tal = (t) => exacta(idioma.quitar ? idioma.quitar(t) : t);
    if (validas.some((v) => tal(v) === tal(escrito) || (idioma.sinEspacios && sinEsp(v) === sinEsp(escrito)))) return { ok: true, casi: false };
    if (x.lectura && limpiaLectura(x.lectura) === limpiaLectura(escrito)) return { ok: true, casi: false };
    if (validas.some((v) => limpia(v) === r || sinArt(v) === sinArt(escrito))) return { ok: true, casi: true };
    // Una letra de más, de menos o cambiada, si no es justo otra palabra
    const otra = idioma.items.some((y) => y !== x && y.texto !== x.texto && (limpia(y.texto) === r || sinArt(y.texto) === sinArt(escrito)));
    if (!otra && !idioma.sinEspacios && validas.some((v) => limpia(v).length >= 5 && distancia(limpia(v), r) === 1)) return { ok: true, casi: true };
    if (!otra && x.lectura && limpiaLectura(x.lectura).length >= 6 && distancia(limpiaLectura(x.lectura), limpiaLectura(escrito)) === 1) return { ok: true, casi: true };
    return { ok: false, casi: false };
  }

  // ── Las fichas de una frase ──
  const signos = /[.,;:!?¿¡؟،。、？！…—]/g;
  function fichas(texto, idioma, x) {
    const l = (x && x.trozos && texto === x.texto ? x.trozos : texto.split(" ")).map((t) => t.replace(signos, "")).filter(Boolean);
    // La mayúscula de la primera delataría el principio (en inglés, «I» la lleva siempre)
    if (l.length && !/^I\b/.test(l[0])) l[0] = l[0].charAt(0).toLowerCase() + l[0].slice(1);
    return l;
  }
  const iguales = (a, b) => a.length === b.length && a.every((t, i) => limpia(t) === limpia(b[i]));
  const ordenBien = (puestas, x, idioma) => [x.texto].concat(x.otras || []).some((v) => iguales(puestas, fichas(v, idioma, x)));
  function fichasDe(x, idioma, todos) {
    const suyas = fichas(x.texto, idioma, x), hay = new Set(suyas.map(limpia));
    const extra = [];
    barajar(todos.filter((y) => y.tipo === "f" && y !== x)).some((y) => {
      fichas(y.texto, idioma, y).some((t) => { if (!hay.has(limpia(t))) { hay.add(limpia(t)); extra.push(t); return true; } return false; });
      return extra.length >= 2;
    });
    return barajar(suyas.concat(extra));
  }

  // ── Las opciones: la buena y tres que no lo sean de ninguna manera ──
  function opciones(x, candidatos, n = 4) {
    const textos = new Set([x.texto]), es = new Set([x.es]), o = [x];
    const mismo = (y) => (y.tipo === x.tipo ? 0 : 2) + (y.tema === x.tema ? 0 : 1);
    barajar(candidatos).sort((a, b) => mismo(a) - mismo(b)).some((y) => {
      if (textos.has(y.texto) || es.has(y.es) || (x.otras || []).includes(y.texto) || (y.otras || []).includes(x.texto)) return false;
      // La misma palabra con otra traducción (fille: niña e hija) tampoco vale como trampa
      if (candidatos.some((z) => z.texto === x.texto && z.es === y.es)) return false;
      textos.add(y.texto); es.add(y.es); o.push(y);
      return o.length >= n;
    });
    return barajar(o);
  }

  // ── Una lección: presentar, reconocer, recordar ──
  // op: { voz, escribir }: si hay voz en este idioma y si se quieren ejercicios de escribir
  function leccion(items, idioma, todos, op = {}) {
    const pasos = [], ops = (x) => opciones(x, todos);
    const frase = (x) => x.tipo === "f" && fichas(x.texto, idioma, x).length >= 3;
    const recuerda = (x) => (frase(x) ? { tipo: "ordena", x, fichas: fichasDe(x, idioma, todos) } : { tipo: "elige", x, al: "ext", ops: ops(x) });
    // De dos en dos: se presentan y se reconocen enseguida
    for (let i = 0; i < items.length; i += 2) {
      const par = items.slice(i, i + 2);
      par.forEach((x) => pasos.push({ tipo: "presenta", x }));
      barajar(par).forEach((x) => pasos.push({ tipo: "elige", x, al: "es", ops: ops(x) }));
    }
    const letras = items.every((x) => x.tipo === "l");
    const cortos = items.filter((x) => x.tipo !== "f");
    if (cortos.length >= 3) pasos.push({ tipo: "parejas", xs: cortos.slice(0, 5) });
    barajar(items).forEach((x) => pasos.push(recuerda(x)));
    if (!letras) barajar(items).slice(0, 3).forEach((x) => pasos.push(op.voz ? { tipo: "escucha", x, ops: ops(x) } : { tipo: "elige", x, al: "es", ops: ops(x) }));
    if (!letras && op.escribir !== false) barajar(items).slice(0, cortos.length ? 3 : 1).forEach((x) => pasos.push({ tipo: "escribe", x }));
    return pasos;
  }

  // ── El repaso: un ejercicio por palabra, más difícil cuanto mejor se sabe ──
  function repaso(lista, idioma, todos, op = {}) {
    return lista.map(({ x, nivel }) => {
      const ops = () => opciones(x, x.tipo === "l" ? op.letras || todos : todos);
      if (x.tipo === "l") return { tipo: "elige", x, al: nivel % 2 ? "es" : "ext", ops: ops() };
      if (x.tipo === "f" && nivel >= 2 && fichas(x.texto, idioma, x).length >= 3) return { tipo: "ordena", x, fichas: fichasDe(x, idioma, todos) };
      if (nivel >= 3 && x.tipo !== "f" && op.escribir !== false) return { tipo: "escribe", x };
      if (nivel === 2) return { tipo: "elige", x, al: "ext", ops: ops() };
      return op.voz && Math.random() < 0.4 ? { tipo: "escucha", x, ops: ops() } : { tipo: "elige", x, al: "es", ops: ops() };
    });
  }

  PL.motor = { DIAS, TOPE, DOMINADA, siguiente, barajar, limpia, corregir, fichas, fichasDe, ordenBien, opciones, leccion, repaso };
})();
