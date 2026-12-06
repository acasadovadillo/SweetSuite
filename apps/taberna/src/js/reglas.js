/*
 * Taberna — Las reglas: un d6, vida, oro y pocos objetos.
 *
 *   Una tirada es 1d6 (más el bono de los objetos que lleve el personaje) y
 *   supera la dificultad si llega a:  fácil 3+,  medio 4+,  difícil 5+.
 *   Un 6 del dado es un crítico y un 1, una pifia: lo pone bonito, y que
 *   signifique algo más lo decide el máster.
 *   Los objetos se compran en la tienda con oro y pueden curar vida, dar un
 *   bono a las tiradas o subir la vida máxima.
 *
 * También aquí: la partida elegida y lo de cada partida. Sin pantalla.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const U = TB.u;

  const DIFICULTADES = [
    { id: "facil", nombre: "Fácil", umbral: 3 },
    { id: "medio", nombre: "Medio", umbral: 4 },
    { id: "dificil", nombre: "Difícil", umbral: 5 },
  ];
  const dificultad = (id) => DIFICULTADES.find((d) => d.id === id) || null;

  const EFECTOS = [
    { id: "", nombre: "Nada (solo se lleva)" },
    { id: "curar", nombre: "Cura vida al usarlo (se gasta)" },
    { id: "bono", nombre: "Suma a las tiradas mientras se lleva" },
    { id: "vida", nombre: "Sube la vida máxima mientras se lleva" },
  ];

  // La tienda con la que empieza una partida (se cambia a mano)
  const TIENDA = [
    { nombre: "Poción de vida", precio: 10, efecto: "curar", valor: 2, desc: "Cura 2 de vida." },
    { nombre: "Pan y queso", precio: 2, efecto: "curar", valor: 1, desc: "Cura 1 de vida." },
    { nombre: "Antorcha", precio: 1, efecto: "", valor: 0, desc: "Para ver en la oscuridad." },
    { nombre: "Cuerda", precio: 3, efecto: "", valor: 0, desc: "Diez metros de cuerda." },
    { nombre: "Espada", precio: 15, efecto: "bono", valor: 1, desc: "+1 a las tiradas." },
    { nombre: "Escudo", precio: 12, efecto: "vida", valor: 2, desc: "+2 de vida máxima." },
    { nombre: "Amuleto de la suerte", precio: 30, efecto: "bono", valor: 1, desc: "+1 a las tiradas." },
  ];

  // El dado: un número de 1 a 6, de verdad aleatorio
  function d6() {
    const a = new Uint32Array(1);
    let x;
    do { crypto.getRandomValues(a); x = a[0]; } while (x >= 4294967292);   // sin sesgo: 4294967292 es múltiplo de 6
    return (x % 6) + 1;
  }

  // Una tirada: { dado, bono, total, umbral, exito, critico, pifia }
  function tirar(difId, bono, dado) {
    const d = dificultad(difId), v = dado || d6(), b = bono || 0, total = v + b;
    return { dado: v, bono: b, total, umbral: d ? d.umbral : null, exito: d ? total >= d.umbral : null, critico: v === 6, pifia: v === 1 };
  }

  // ── Personajes ──
  const objetoDe = (doc, id) => doc.objetos.find((o) => o.id === id);
  function bono(doc, p) {
    return (p.objetos || []).reduce((t, x) => { const o = objetoDe(doc, x.objeto); return t + (o && o.efecto === "bono" ? (o.valor || 0) * (x.cantidad || 1) : 0); }, 0);
  }
  function vidaMax(doc, p) {
    return (p.vidaMax || 0) + (p.objetos || []).reduce((t, x) => { const o = objetoDe(doc, x.objeto); return t + (o && o.efecto === "vida" ? (o.valor || 0) * (x.cantidad || 1) : 0); }, 0);
  }
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));

  // Comprar: devuelve el error, o null y hace el cambio en «p»
  function comprar(doc, p, o) {
    if ((p.oro || 0) < o.precio) return `${p.nombre} no tiene oro suficiente: le faltan ${o.precio - (p.oro || 0)}.`;
    p.oro -= o.precio;
    p.objetos = p.objetos || [];
    const ya = p.objetos.find((x) => x.objeto === o.id);
    if (ya) ya.cantidad = (ya.cantidad || 1) + 1; else p.objetos.push({ objeto: o.id, cantidad: 1 });
    return null;
  }
  // Usar algo que cura: se gasta uno
  function usar(doc, p, objetoId) {
    const x = (p.objetos || []).find((y) => y.objeto === objetoId), o = objetoDe(doc, objetoId);
    if (!x || !o || o.efecto !== "curar") return null;
    const antes = p.vida;
    p.vida = lim((p.vida || 0) + (o.valor || 0), 0, vidaMax(doc, p));
    x.cantidad = (x.cantidad || 1) - 1;
    if (x.cantidad <= 0) p.objetos = p.objetos.filter((y) => y !== x);
    return p.vida - antes;
  }

  // ── La partida elegida ──
  const doc = () => TB.almacen.S.doc;
  function actual() {
    const d = doc(), id = d.ajustes.partida;
    return d.partidas.find((p) => p.id === id && !p.archivada) || d.partidas.find((p) => !p.archivada) || null;
  }
  const de = (col) => { const p = actual(); return p ? doc()[col].filter((x) => x.partida === p.id) : []; };

  TB.reglas = { DIFICULTADES, dificultad, EFECTOS, TIENDA, d6, tirar, bono, vidaMax, comprar, usar, lim, objetoDe };
  TB.partida = { actual, de };
  TB.u.lim = lim;
  void U;
})();
