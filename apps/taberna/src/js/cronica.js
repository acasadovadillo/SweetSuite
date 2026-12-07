/*
 * Taberna — La crónica y las sesiones, sin pantalla (las pruebas las usan
 * tal cual).
 *
 *   Cada cosa que pasa en la mesa (vida, oro, compras, caídas, estados, el
 *   combate) se apunta sola como un «suceso». Las tiradas ya se guardan
 *   aparte; la crónica de un rato son las dos cosas juntas, en orden.
 *   Tocar el − tres veces seguidas no deja tres líneas: si es lo mismo, de la
 *   misma persona y en menos de minuto y medio, se suma a la anterior.
 *
 *   Una sesión es una tarde de juego: { numero, inicio, fin }. El diario se
 *   ordena por sesiones y cada una lleva su resumen.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const R = TB.reglas;
  const JUNTAR = 90000;

  let cuenta = 0;
  const uid = () => (TB.u && TB.u.uid ? TB.u.uid() : "c" + Date.now().toString(36) + (cuenta++).toString(36));

  // ── Apuntar ──
  const ultimoDe = (xs, partida) => { for (let i = xs.length - 1; i >= 0; i--) if (xs[i].partida === partida) return xs[i]; return null; };
  function apuntar(d, s, t) {
    t = t || Date.now();
    if (s.tipo === "vida" || s.tipo === "oro") {
      const ult = ultimoDe(d.sucesos, s.partida), tir = ultimoDe(d.tiradas, s.partida);
      if (ult && ult.tipo === s.tipo && ult.quien === s.quien && (ult.por || "") === (s.por || "") && t - ult.t < JUNTAR &&
          Math.sign(ult.n) === Math.sign(s.n) && !(tir && tir.t > ult.t)) {
        ult.n += s.n; ult.t = t; ult.mod = t;
        return ult;
      }
    }
    const x = Object.assign({ id: uid(), t, creado: t, mod: t }, s);
    d.sucesos.push(x);
    return x;
  }

  // La vida de alguien sube o baja (sin pasar de 0 ni del máximo), y se
  // apunta; también si cae o se levanta. Devuelve lo que ha cambiado de verdad.
  function vida(d, p, delta, t, opc) {
    t = t || Date.now(); opc = opc || {};
    const antes = p.vida || 0;
    p.vida = R.lim(antes + delta, 0, R.vidaMax(d, p));
    p.mod = t;
    const real = p.vida - antes;
    if (real && !opc.callar) apuntar(d, { partida: p.partida, tipo: "vida", quien: p.id, nombre: p.nombre, n: real, por: opc.por || "" }, t);
    if (antes > 0 && p.vida === 0) apuntar(d, { partida: p.partida, tipo: "cae", quien: p.id, nombre: p.nombre, ptipo: p.tipo }, t);
    else if (antes === 0 && p.vida > 0) apuntar(d, { partida: p.partida, tipo: "levanta", quien: p.id, nombre: p.nombre }, t);
    return real;
  }
  function oro(d, p, delta, t, opc) {
    t = t || Date.now(); opc = opc || {};
    const antes = p.oro || 0;
    p.oro = Math.max(0, antes + delta);
    p.mod = t;
    const real = p.oro - antes;
    if (real) apuntar(d, { partida: p.partida, tipo: "oro", quien: p.id, nombre: p.nombre, n: real, por: opc.por || "" }, t);
    return real;
  }
  function ponerEstado(d, p, id, si, t) {
    t = t || Date.now();
    const ya = R.tiene(p, id);
    if (ya === !!si) return false;
    p.estados = si ? (p.estados || []).concat(id) : (p.estados || []).filter((e) => e !== id);
    p.mod = t;
    apuntar(d, { partida: p.partida, tipo: "estado", quien: p.id, nombre: p.nombre, estado: id, n: si ? 1 : -1 }, t);
    return true;
  }

  // ── Cómo se lee cada cosa ──
  function texto(s) {
    const e = s.estado && R.estado(s.estado);
    switch (s.tipo) {
      case "vida": return `${s.nombre} ${s.n < 0 ? "pierde " + -s.n : "recupera " + s.n} de vida${s.por ? " " + s.por : ""}`;
      case "oro": return `${s.nombre} ${s.n < 0 ? "gasta " + -s.n : "gana " + s.n} de oro${s.por ? " " + s.por : ""}`;
      case "compra": return `${s.nombre} compra ${s.objeto} por ${s.precio} de oro`;
      case "usa": return `${s.nombre} usa ${s.objeto}${s.n ? " y recupera " + s.n + " de vida" : ""}`;
      case "cae": return s.ptipo === "criatura" ? `${s.nombre} cae derrotado` : `${s.nombre} cae fuera de combate`;
      case "levanta": return `${s.nombre} se levanta`;
      case "estado": return e ? (s.n > 0 ? `${s.nombre}: ${e.nombre.toLowerCase()}` : `${s.nombre} ya no está ${e.nombre.toLowerCase()}`) : s.nombre;
      case "aturdido": return `${s.nombre} está aturdido y pierde el turno`;
      case "ronda": return `Ronda ${s.n}`;
      default: return s.texto || "";
    }
  }
  // Una tirada, en una línea: «Aria ataca a Goblin 1: golpe, −1»
  function textoTirada(t) {
    if (t.tipo === "ataque") {
      const que = t.dano ? (t.critico ? `¡crítico!, −${t.dano}` : `golpe, −${t.dano}`) : t.pifia ? "pifia" : "falla";
      return `${t.nombre} ataca a ${t.objetivoNombre}: ${que}${t.autoDano ? `. Se hace ${t.autoDano} de daño` : ""}`;
    }
    const d = R.dificultad(t.dificultad);
    const res = t.exito == null ? "saca " + t.total : (t.exito ? "éxito" : "fallo") + " (" + t.total + (d ? " de " + d.umbral + "+" : "") + ")";
    return `${t.nombre || "Máster"}${t.motivo ? " · " + t.motivo : ""}: ${res}${t.critico ? ", ¡un 6!" : t.pifia ? ", un 1" : ""}`;
  }

  // ── Sesiones ──
  const sesiones = (d, partida) => d.sesiones.filter((s) => s.partida === partida).sort((a, b) => a.inicio - b.inicio);
  const abierta = (d, partida) => sesiones(d, partida).find((s) => !s.fin) || null;
  function empezarSesion(d, partida, t) {
    t = t || Date.now();
    const xs = sesiones(d, partida);
    const s = { id: uid(), partida, numero: xs.reduce((m, x) => Math.max(m, x.numero || 0), 0) + 1, inicio: t, creado: t, mod: t };
    d.sesiones.push(s);
    return s;
  }
  function terminarSesion(d, s, t) { s.fin = t || Date.now(); s.mod = s.fin; return s; }

  // Lo que pasó entre dos horas (hasta null: hasta ahora), en orden
  function cronica(d, partida, desde, hasta) {
    const en = (t) => t >= (desde || 0) && (hasta == null || t <= hasta);
    return d.tiradas.filter((x) => x.partida === partida && en(x.t)).map((x) => ({ t: x.t, tirada: x }))
      .concat(d.sucesos.filter((x) => x.partida === partida && en(x.t)).map((x) => ({ t: x.t, suceso: x })))
      .sort((a, b) => a.t - b.t);
  }
  const linea = (x) => (x.tirada ? textoTirada(x.tirada) : texto(x.suceso));

  // El resumen de un rato: tiradas, críticos, golpes, quién cayó y el oro
  function resumen(d, partida, desde, hasta) {
    const xs = cronica(d, partida, desde, hasta), tir = xs.filter((x) => x.tirada).map((x) => x.tirada);
    const r = { tiradas: tir.length, criticos: tir.filter((t) => t.critico).length, pifias: tir.filter((t) => t.pifia).length,
      golpes: tir.filter((t) => t.tipo === "ataque" && t.dano > 0).length, derrotados: [], caidas: {}, oro: {}, compras: [], combates: 0 };
    xs.filter((x) => x.suceso).forEach(({ suceso: s }) => {
      if (s.tipo === "cae") { if (s.ptipo === "criatura") r.derrotados.push(s.nombre); else r.caidas[s.nombre] = (r.caidas[s.nombre] || 0) + 1; }
      else if (s.tipo === "oro") r.oro[s.nombre] = (r.oro[s.nombre] || 0) + s.n;
      else if (s.tipo === "compra") { r.oro[s.nombre] = (r.oro[s.nombre] || 0) - s.precio; r.compras.push(s.nombre + ": " + s.objeto); }
      else if (s.tipo === "combate" && s.empieza) r.combates++;
    });
    return r;
  }
  const lista = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1]);
  const signo = (n) => (n > 0 ? "+" + n : "−" + -n);
  function resumenTexto(r) {
    const out = [];
    if (r.tiradas) out.push(`${r.tiradas} ${r.tiradas === 1 ? "tirada" : "tiradas"}` + (r.criticos ? ` · ${r.criticos} ${r.criticos === 1 ? "crítico" : "críticos"}` : "") + (r.pifias ? ` · ${r.pifias} ${r.pifias === 1 ? "pifia" : "pifias"}` : ""));
    if (r.combates) out.push(`${r.combates} ${r.combates === 1 ? "combate" : "combates"}` + (r.golpes ? ` · ${r.golpes} ${r.golpes === 1 ? "golpe" : "golpes"}` : ""));
    if (r.derrotados.length) out.push("Derrotados: " + lista(r.derrotados));
    const caidas = Object.keys(r.caidas);
    if (caidas.length) out.push(lista(caidas.map((n) => n + (r.caidas[n] > 1 ? ` (${r.caidas[n]} veces)` : ""))) + (caidas.length === 1 && r.caidas[caidas[0]] === 1 ? " cayó" : " cayeron"));
    const oro = Object.keys(r.oro).filter((n) => r.oro[n]);
    if (oro.length) out.push("Oro: " + oro.map((n) => `${n} ${signo(r.oro[n])}`).join(", "));
    return out;
  }

  TB.cronica = { apuntar, vida, oro, ponerEstado, texto, textoTirada, linea, sesiones, abierta, empezarSesion, terminarSesion, cronica, resumen, resumenTexto };
})();
