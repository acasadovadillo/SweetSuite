/*
 * Taberna — Las reglas: un d6, vida, oro y pocos objetos.
 *
 *   Una tirada es 1d6 (más el bono de los objetos que lleve el personaje) y
 *   supera la dificultad si llega a:  fácil 3+,  medio 4+,  difícil 5+.
 *   Un 6 del dado es un crítico y un 1, una pifia: lo pone bonito, y que
 *   signifique algo más lo decide el máster.
 *   En combate, para golpear hay que superar la defensa del otro (fácil,
 *   medio o difícil) y el golpe quita su daño (1, o lo que diga), uno más con
 *   un 6. Eso va en combate.js.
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
    { id: "luz", nombre: "Da luz en el mapa (casillas a la redonda)" },
  ];

  // La tienda con la que empieza una partida (se cambia a mano)
  const TIENDA = [
    { nombre: "Poción de vida", precio: 10, efecto: "curar", valor: 2, desc: "Cura 2 de vida." },
    { nombre: "Pan y queso", precio: 2, efecto: "curar", valor: 1, desc: "Cura 1 de vida." },
    { nombre: "Antorcha", precio: 1, efecto: "luz", valor: 4, desc: "Ilumina 4 casillas a la redonda." },
    { nombre: "Cuerda", precio: 3, efecto: "", valor: 0, desc: "Diez metros de cuerda." },
    { nombre: "Espada", precio: 15, efecto: "bono", valor: 1, desc: "+1 a las tiradas." },
    { nombre: "Escudo", precio: 12, efecto: "vida", valor: 2, desc: "+2 de vida máxima." },
    { nombre: "Amuleto de la suerte", precio: 30, efecto: "bono", valor: 1, desc: "+1 a las tiradas." },
  ];

  // Las criaturas con las que empieza el bestiario de una partida.
  // defensa: lo que hay que sacar para golpearla; dano: lo que quita su golpe.
  const BESTIARIO = [
    { nombre: "Rata gigante", vidaMax: 2, defensa: "facil", dano: 1, oro: 0, color: "#8795a7" },
    { nombre: "Goblin", vidaMax: 3, defensa: "medio", dano: 1, oro: 2, color: "#50c99c" },
    { nombre: "Lobo", vidaMax: 3, defensa: "medio", dano: 1, oro: 0, color: "#c9853f" },
    { nombre: "Esqueleto", vidaMax: 4, defensa: "medio", dano: 1, oro: 1, color: "#f4f1e8" },
    { nombre: "Bandido", vidaMax: 4, defensa: "medio", dano: 1, oro: 4, color: "#a78bf7" },
    { nombre: "Orco", vidaMax: 6, defensa: "dificil", dano: 2, oro: 5, color: "#31b9b0" },
    { nombre: "Ogro", vidaMax: 10, defensa: "dificil", dano: 2, oro: 10, color: "#ff5c5c" },
  ];

  // Los estados: se ven en la ficha; el veneno y el aturdimiento hacen algo
  // al empezar el turno (combate.js) y la bendición suma a las tiradas.
  const ESTADOS = [
    { id: "envenenado", nombre: "Envenenado", color: "#50c99c", desc: "Pierde 1 de vida al empezar su turno" },
    { id: "aturdido", nombre: "Aturdido", color: "#f6b94b", desc: "Pierde su próximo turno" },
    { id: "escondido", nombre: "Escondido", color: "#8795a7", desc: "No se le ve" },
    { id: "bendecido", nombre: "Bendecido", color: "#599cf3", desc: "+1 a las tiradas" },
  ];
  const estado = (id) => ESTADOS.find((e) => e.id === id) || null;
  const tiene = (p, id) => (p.estados || []).indexOf(id) >= 0;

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
    return (tiene(p, "bendecido") ? 1 : 0) + (p.objetos || []).reduce((t, x) => { const o = objetoDe(doc, x.objeto); return t + (o && o.efecto === "bono" ? (o.valor || 0) * (x.cantidad || 1) : 0); }, 0);
  }
  function vidaMax(doc, p) {
    return (p.vidaMax || 0) + (p.objetos || []).reduce((t, x) => { const o = objetoDe(doc, x.objeto); return t + (o && o.efecto === "vida" ? (o.valor || 0) * (x.cantidad || 1) : 0); }, 0);
  }
  // La luz que da lo que lleva (la mejor, no se suman): 0 si nada
  function luz(doc, p) {
    return (p.objetos || []).reduce((t, x) => { const o = objetoDe(doc, x.objeto); return Math.max(t, o && o.efecto === "luz" ? o.valor || 0 : 0); }, 0);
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

  TB.reglas = { DIFICULTADES, dificultad, EFECTOS, TIENDA, BESTIARIO, ESTADOS, estado, tiene, d6, tirar, bono, vidaMax, luz, comprar, usar, lim, objetoDe };
  TB.partida = { actual, de };
  TB.u.lim = lim;
  void U;
})();
