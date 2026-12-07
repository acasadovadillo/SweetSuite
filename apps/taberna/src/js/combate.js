/*
 * Taberna — El combate, sin pantalla (las pruebas lo usan tal cual).
 *
 *   Empezar: cada uno tira 1d6 de iniciativa y se ordenan de mayor a menor
 *   (con empate, antes los jugadores; luego, al azar).
 *   Turnos: «siguiente» pasa al próximo que siga en pie. Al empezar su turno,
 *   el envenenado pierde 1 de vida y el aturdido pierde el turno (y se le pasa).
 *   Atacar: 1d6 + el bono del atacante contra la defensa del otro (fácil 3+,
 *   medio 4+, difícil 5+). Si pasa, le quita su daño (1, o lo que diga), y uno
 *   más con un 6. Con un 1, según las reglas de la partida: solo falla, o
 *   además se hace 1 de daño.
 *   Terminar: el oro de las criaturas caídas se reparte entre los jugadores en
 *   pie, y las del bestiario que han caído se pueden quitar.
 *
 * El combate vive en la partida: { ronda, turno, orden: [{ id, ini }], inicio }.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const R = TB.reglas, C = TB.cronica;

  let cuenta = 0;
  const uid = () => (TB.u && TB.u.uid ? TB.u.uid() : "k" + Date.now().toString(36) + (cuenta++).toString(36));
  const per = (d, id) => d.personajes.find((p) => p.id === id) || null;
  const enPie = (p) => !!p && (p.vida || 0) > 0;
  const ORDEN_TIPO = { pj: 0, pnj: 1, criatura: 2 };

  function iniciativa(ps, tira) {
    tira = tira || R.d6;
    return ps.map((p) => ({ p, ini: tira(), azar: Math.random() }))
      .sort((a, b) => b.ini - a.ini || (ORDEN_TIPO[a.p.tipo] || 0) - (ORDEN_TIPO[b.p.tipo] || 0) || a.azar - b.azar)
      .map(({ p, ini }) => ({ id: p.id, ini }));
  }

  // Pasa el turno al siguiente del orden (y de ronda al dar la vuelta)
  function avanzar(d, partida, t, eventos) {
    const c = partida.combate;
    c.turno++;
    if (c.turno >= c.orden.length) {
      c.turno = 0; c.ronda++;
      C.apuntar(d, { partida: partida.id, tipo: "ronda", n: c.ronda }, t);
      eventos.push({ tipo: "ronda", n: c.ronda });
    }
  }
  // Deja el turno en alguien que pueda jugar, con lo que le pase al empezar
  function prepararTurno(d, partida, t, eventos) {
    const c = partida.combate;
    for (let vueltas = 0; vueltas < c.orden.length * 3 + 1; vueltas++) {
      if (!c.orden.some((o) => enPie(per(d, o.id)))) return eventos;
      const p = per(d, c.orden[c.turno].id);
      if (!enPie(p)) { avanzar(d, partida, t, eventos); continue; }
      if (R.tiene(p, "envenenado")) {
        C.vida(d, p, -1, t, { por: "por el veneno" });
        eventos.push({ tipo: "veneno", id: p.id, nombre: p.nombre, cae: !enPie(p) });
        if (!enPie(p)) { avanzar(d, partida, t, eventos); continue; }
      }
      if (R.tiene(p, "aturdido")) {
        p.estados = p.estados.filter((e) => e !== "aturdido"); p.mod = t;
        C.apuntar(d, { partida: partida.id, tipo: "aturdido", quien: p.id, nombre: p.nombre }, t);
        eventos.push({ tipo: "aturdido", id: p.id, nombre: p.nombre });
        avanzar(d, partida, t, eventos);
        continue;
      }
      return eventos;
    }
    return eventos;
  }

  function empezar(d, partida, ids, t, tira) {
    t = t || Date.now();
    const ps = ids.map((id) => per(d, id)).filter(Boolean);
    const orden = iniciativa(ps, tira);
    partida.combate = { ronda: 1, turno: 0, orden, inicio: t };
    partida.mod = t;
    C.apuntar(d, { partida: partida.id, tipo: "combate", empieza: true,
      texto: "Empieza el combate. Iniciativa: " + orden.map((o) => per(d, o.id).nombre + " " + o.ini).join(", ") }, t);
    return prepararTurno(d, partida, t, []);
  }
  function siguiente(d, partida, t) {
    t = t || Date.now();
    if (!partida.combate) return [];
    const ev = [];
    avanzar(d, partida, t, ev);
    partida.mod = t;
    return prepararTurno(d, partida, t, ev);
  }
  // Alguien se une a un combate ya empezado: tira iniciativa y entra en su
  // sitio del orden, sin cambiar a quién le toca ahora
  function unir(d, partida, ids, t, tira) {
    t = t || Date.now();
    const c = partida.combate;
    if (!c) return [];
    const nuevos = iniciativa(ids.map((id) => per(d, id)).filter((p) => p && !c.orden.some((o) => o.id === p.id)), tira);
    const ahora = c.orden[c.turno];
    nuevos.forEach((n) => { let i = c.orden.findIndex((o) => o.ini < n.ini); if (i < 0) i = c.orden.length; c.orden.splice(i, 0, n); });
    c.turno = c.orden.indexOf(ahora);
    partida.mod = t;
    if (nuevos.length) C.apuntar(d, { partida: partida.id, tipo: "combate", texto: "Se unen al combate: " + nuevos.map((o) => per(d, o.id).nombre + " " + o.ini).join(", ") }, t);
    return nuevos;
  }

  // A quién le toca
  function activo(d, partida) {
    const c = partida && partida.combate;
    return c && c.orden[c.turno] ? per(d, c.orden[c.turno].id) : null;
  }

  function atacar(d, partida, atacanteId, objetivoId, t, dado) {
    t = t || Date.now();
    const a = per(d, atacanteId), o = per(d, objetivoId), reglas = partida.reglas || {};
    const def = o.defensa || "medio";
    const tr = R.tirar(def, R.bono(d, a), dado);
    const dano = tr.exito ? Math.max(1, a.dano || 1) + (tr.critico ? 1 : 0) : 0;
    if (dano) C.vida(d, o, -dano, t, { callar: true });
    let autoDano = 0;
    if (tr.pifia && reglas.pifia === "dano") autoDano = -C.vida(d, a, -1, t, { por: "por su pifia" });
    if (R.tiene(a, "escondido")) { a.estados = a.estados.filter((e) => e !== "escondido"); a.mod = t; }   // al atacar, se le ve
    const tirada = Object.assign({ id: uid(), partida: partida.id, tipo: "ataque", quien: a.id, nombre: a.nombre, objetivo: o.id, objetivoNombre: o.nombre,
      dificultad: def, motivo: "", t, creado: t, mod: t, dano, autoDano, cae: dano > 0 && !enPie(o) }, tr);
    d.tiradas.push(tirada);
    return tirada;
  }

  // ¿Ha acabado? «victoria» si han caído todas las criaturas, «derrota» si
  // han caído todos los jugadores; si no, null.
  function situacion(d, partida) {
    const c = partida && partida.combate;
    if (!c) return null;
    const ps = c.orden.map((o) => per(d, o.id)).filter(Boolean);
    const cri = ps.filter((p) => p.tipo === "criatura"), pjs = ps.filter((p) => p.tipo === "pj");
    if (cri.length && cri.every((p) => !enPie(p))) return "victoria";
    if (pjs.length && pjs.every((p) => !enPie(p))) return "derrota";
    return null;
  }
  // El oro de las criaturas caídas, a partes iguales entre los jugadores en
  // pie (lo que sobra, uno a uno por orden)
  function botin(d, partida) {
    const c = partida && partida.combate;
    if (!c) return { total: 0, de: [], reparto: [] };
    const ps = c.orden.map((o) => per(d, o.id)).filter(Boolean);
    const caidas = ps.filter((p) => p.tipo === "criatura" && !enPie(p) && (p.oro || 0) > 0);
    const total = caidas.reduce((s, p) => s + (p.oro || 0), 0);
    const pjs = ps.filter((p) => p.tipo === "pj" && enPie(p));
    const base = pjs.length ? Math.floor(total / pjs.length) : 0, resto = pjs.length ? total % pjs.length : 0;
    return { total: pjs.length ? total : 0, de: caidas.map((p) => p.id),
      reparto: pjs.map((p, i) => ({ id: p.id, nombre: p.nombre, oro: base + (i < resto ? 1 : 0) })).filter((x) => x.oro > 0) };
  }
  function terminar(d, partida, opc, t) {
    t = t || Date.now(); opc = opc || {};
    const c = partida.combate;
    if (!c) return null;
    const sit = situacion(d, partida), b = botin(d, partida);
    const repartido = !!(opc.repartir && b.total);
    if (repartido) {
      b.reparto.forEach((x) => C.oro(d, per(d, x.id), x.oro, t, { por: "del botín" }));
      b.de.forEach((id) => { const p = per(d, id); p.oro = 0; p.mod = t; });
    }
    let quitadas = [];
    if (opc.quitarCaidas) {
      quitadas = c.orden.map((o) => per(d, o.id)).filter((p) => p && p.tipo === "criatura" && !enPie(p) && p.de).map((p) => p.id);
      d.personajes = d.personajes.filter((p) => quitadas.indexOf(p.id) < 0);
      quitadas.forEach((id) => { d.borrados[id] = t; });
      d.mapas.forEach((m) => { if ((m.fichas || []).some((f) => quitadas.indexOf(f.personaje) >= 0)) { m.fichas = m.fichas.filter((f) => quitadas.indexOf(f.personaje) < 0); m.mod = t; } });
    }
    C.apuntar(d, { partida: partida.id, tipo: "combate", texto: "Termina el combate" + (sit === "victoria" ? ": victoria" : sit === "derrota" ? ": el grupo ha caído" : "") +
      (repartido ? `. Botín: ${b.total} de oro` : "") }, t);
    partida.combate = null;
    partida.mod = t;
    return { sit, botin: b, repartido, quitadas };
  }

  // Sacar criaturas del bestiario: «Goblin 1», «Goblin 2»… (sigue la cuenta)
  function sacar(d, partida, plantilla, n, t) {
    t = t || Date.now();
    const ya = d.personajes.filter((p) => p.partida === partida.id && p.de === plantilla.id);
    let k = ya.reduce((m, p) => Math.max(m, +((String(p.nombre).match(/ (\d+)$/) || [0, 0])[1])), 0);
    const nuevos = [];
    for (let i = 0; i < n; i++) {
      k++;
      const p = { id: uid(), partida: partida.id, tipo: "criatura", nombre: plantilla.nombre + " " + k, vidaMax: plantilla.vidaMax, vida: plantilla.vidaMax,
        oro: plantilla.oro || 0, defensa: plantilla.defensa || "medio", dano: plantilla.dano || 1, color: plantilla.color || "#8795a7", de: plantilla.id,
        objetos: [], estados: [], notas: "", creado: t + i, mod: t };
      d.personajes.push(p);
      nuevos.push(p);
    }
    return nuevos;
  }

  TB.combate = { iniciativa, empezar, unir, siguiente, activo, atacar, situacion, botin, terminar, sacar, enPie };
})();
