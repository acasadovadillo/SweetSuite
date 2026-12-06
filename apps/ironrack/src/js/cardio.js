/*
 * Ironrack — Cardio: correr, andar, bici, nadar… apuntado a mano o importado
 * de un GPX (Strava, Garmin, el reloj), con su ruta en el mapa, el desnivel,
 * los parciales por kilómetro y los récords.
 *
 * Cada salida es un elemento de doc.cardio; la ruta va dentro, simplificada
 * y codificada (geo.js), así que se sincroniza y se mezcla como lo demás.
 * Las vistas: #cardio (la lista) y #cardio/<id> (una salida).
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});
  const U = IR.u, A = IR.almacen, G = IR.geo, esc = U.esc;
  const S = A.S;

  // ritmo: min/km (o por 100 m nadando, por 500 m remando); velocidad: km/h
  const ACTIVIDADES = [
    { id: "correr", nombre: "Correr", mide: "ritmo", por: 1000 },
    { id: "andar", nombre: "Andar", mide: "ritmo", por: 1000 },
    { id: "senderismo", nombre: "Senderismo", mide: "ritmo", por: 1000 },
    { id: "bici", nombre: "Bici", mide: "velocidad" },
    { id: "natacion", nombre: "Natación", mide: "ritmo", por: 100 },
    { id: "remo", nombre: "Remo", mide: "ritmo", por: 500 },
    { id: "eliptica", nombre: "Elíptica", mide: "tiempo" },
    { id: "cinta", nombre: "Cinta", mide: "ritmo", por: 1000 },
    { id: "otro", nombre: "Otro", mide: "tiempo" },
  ];
  const act = (id) => ACTIVIDADES.find((a) => a.id === id) || ACTIVIDADES[ACTIVIDADES.length - 1];
  const ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="14.5" cy="4.5" r="2"/><path d="m8 21 3-6 3 2.5V22M6.5 11.5 9 8l4 1 2.5 3.5H19M11 15l2-5"/></svg>';

  // ── Formatos ──
  const km = (m) => (m >= 100000 ? Math.round(m / 1000) : (m / 1000).toFixed(m >= 10000 ? 1 : 2)).toString().replace(".", ",") + " km";
  const hms = (s) => {
    s = Math.round(s || 0);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, dos = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${dos(m)}:${dos(x)}` : `${m}:${dos(x)}`;
  };
  const tiempo = (c) => c.enMovimiento || c.duracion || 0;
  function ritmo(c) {
    const a = act(c.tipo), t = tiempo(c);
    if (!c.distancia || !t) return "";
    if (a.mide === "velocidad") return (c.distancia / t * 3.6).toFixed(1).replace(".", ",") + " km/h";
    if (a.mide === "ritmo") return hms(t / (c.distancia / a.por)) + (a.por === 1000 ? " /km" : a.por === 100 ? " /100 m" : " /500 m");
    return "";
  }
  const nombreDelDia = (tipo, t) => {
    const h = new Date(t).getHours(), cuando = h < 12 ? "de mañana" : h < 20 ? "de tarde" : "de noche";
    return ({ correr: "Carrera", andar: "Paseo", senderismo: "Ruta", bici: "Salida en bici", natacion: "Natación", remo: "Remo", eliptica: "Elíptica", cinta: "Cinta" }[tipo] || "Cardio") + " " + cuando;
  };

  // ── Récords ──
  const DISTANCIAS = [[1, "1 km"], [5, "5 km"], [10, "10 km"], [21, "Media maratón (21 km)"], [42, "Maratón (42 km)"]];
  function records(tipo) {
    const xs = S.doc.cardio.filter((c) => c.tipo === tipo);
    const r = { larga: null, desnivel: null, tiempos: [] };
    xs.forEach((c) => {
      if (c.distancia && (!r.larga || c.distancia > r.larga.distancia)) r.larga = c;
      if (c.sube && (!r.desnivel || c.sube > r.desnivel.sube)) r.desnivel = c;
    });
    if (act(tipo).mide === "ritmo" && act(tipo).por === 1000) {
      DISTANCIAS.forEach(([k, nombre]) => {
        let mejor = null;
        xs.forEach((c) => { const m = G.mejorEn(c.parciales, k); if (m && (!mejor || m.seg < mejor.seg)) mejor = { seg: m.seg, c }; });
        if (mejor) r.tiempos.push({ nombre, k, ...mejor });
      });
    }
    return r;
  }

  // ── Lista ──
  function tarjeta(c) {
    const ruta = c.ruta ? G.decodificar(c.ruta) : null;
    return `<a class="tarjeta enlace-tarjeta cardio-tarjeta" href="#cardio/${esc(c.id)}">
      ${ruta ? IR.mapa.miniatura(ruta) : `<span class="mini-ruta sin">${ICONO}</span>`}
      <span class="cardio-texto"><b>${esc(c.nombre || nombreDelDia(c.tipo, c.inicio))}</b>
        <small>${esc(act(c.tipo).nombre)} · ${esc(U.fecha(c.inicio))}</small>
        <span class="cardio-cifras">${c.distancia ? `<span><b>${km(c.distancia)}</b></span>` : ""}<span><b>${hms(tiempo(c))}</b></span>${ritmo(c) ? `<span>${ritmo(c)}</span>` : ""}${c.sube ? `<span>↑ ${c.sube} m</span>` : ""}</span></span>
    </a>`;
  }

  function lista() {
    const xs = S.doc.cardio.slice().sort((a, b) => b.inicio - a.inicio);
    const mes = new Date(); mes.setDate(1); mes.setHours(0, 0, 0, 0);
    const delMes = xs.filter((c) => c.inicio >= mes.getTime());
    const tipos = [...new Set(xs.map((c) => c.tipo))];
    let mesActual = "";
    const filas = xs.map((c) => { const m = U.mes(c.inicio); return (m !== mesActual ? `<h2>${esc((mesActual = m))}</h2>` : "") + tarjeta(c); }).join("");
    const rec = (t) => {
      const r = records(t), a = act(t);
      const items = [
        ...r.tiempos.map((x) => `<a class="stat" href="#cardio/${esc(x.c.id)}"><b>${hms(x.seg)}</b><span>${esc(x.nombre)}</span><small>${esc(U.corta(x.c.inicio))}</small></a>`),
        r.larga ? `<a class="stat" href="#cardio/${esc(r.larga.id)}"><b>${km(r.larga.distancia)}</b><span>La más larga</span><small>${esc(U.corta(r.larga.inicio))}</small></a>` : "",
        r.desnivel ? `<a class="stat" href="#cardio/${esc(r.desnivel.id)}"><b>${r.desnivel.sube} m</b><span>Más desnivel</span><small>${esc(U.corta(r.desnivel.inicio))}</small></a>` : "",
      ].filter(Boolean);
      return items.length ? `<article class="tarjeta"><div class="tarjeta-cab"><h3>${esc(a.nombre)}</h3></div><div class="stats rejilla2 records-cardio">${items.join("")}</div></article>` : "";
    };
    return `<section class="cabeza"><h1>Cardio</h1><p>Tus salidas, con su ruta, su desnivel y tus récords.</p></section>
      <div class="botones">
        <button class="btn primario" data-a="cardioNuevo">Apuntar a mano</button>
        <label class="btn">Importar GPX<input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" data-cambio="cardioGpx" hidden></label>
      </div>
      <p class="nota">El GPX se descarga de Strava (en la actividad, ⋯ › Exportar GPX), de Garmin Connect o de la app de tu reloj.</p>
      ${xs.length ? `<div class="stats">
        <div class="stat"><b>${km(delMes.reduce((t, c) => t + (c.distancia || 0), 0))}</b><span>este mes</span></div>
        <div class="stat"><b>${hms(delMes.reduce((t, c) => t + tiempo(c), 0))}</b><span>tiempo este mes</span></div>
        <div class="stat"><b>${delMes.length}</b><span>${delMes.length === 1 ? "salida" : "salidas"} este mes</span></div>
      </div>
      ${tipos.map(rec).join("") ? `<h2>Récords</h2>${tipos.map(rec).join("")}` : ""}
      ${filas}` : '<p class="vacio">Aún no hay nada. Apunta tu primera salida o importa un GPX.</p>'}`;
  }

  // ── Una salida ──
  function perfilSvg(perfil) {
    if (!perfil || perfil.length < 2) return "";
    const W = window.innerWidth >= 700 ? 680 : 340, H = W > 340 ? 170 : 130, izq = 36, der = 8, arr = 10, abj = 22;
    const xs = perfil.map((p) => p[0]), ys = perfil.map((p) => p[1]);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); if (y1 - y0 < 20) { y0 -= 10; y1 += 10; }
    const x1 = Math.max(...xs) || 1;
    const px = (x) => izq + (x / x1) * (W - izq - der), py = (y) => arr + (1 - (y - y0) / (y1 - y0)) * (H - arr - abj);
    const linea = perfil.map((p, i) => (i ? "L" : "M") + px(p[0]).toFixed(1) + " " + py(p[1]).toFixed(1)).join(" ");
    return `<svg class="grafica" viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil de altura: de ${Math.round(Math.min(...ys))} a ${Math.round(Math.max(...ys))} metros">
      ${[y0, (y0 + y1) / 2, y1].map((t) => `<line x1="${izq}" x2="${W - der}" y1="${py(t).toFixed(1)}" y2="${py(t).toFixed(1)}" class="rejilla"/><text x="${izq - 5}" y="${(py(t) + 3).toFixed(1)}" text-anchor="end" class="eje">${Math.round(t)}</text>`).join("")}
      <path d="${linea} L${px(x1)} ${H - abj} L${izq} ${H - abj} Z" class="area"/><path d="${linea}" class="linea"/>
      <text x="${izq}" y="${H - 6}" class="eje">0</text><text x="${W - der}" y="${H - 6}" text-anchor="end" class="eje">${km(x1)}</text>
      <text x="${W - der}" y="9" text-anchor="end" class="eje">m</text></svg>`;
  }
  function parcialesHtml(c) {
    if (!c.parciales || c.parciales.length < 2) return "";
    const max = Math.max(...c.parciales), min = Math.min(...c.parciales);
    return `<h2>Parciales</h2><article class="tarjeta parciales">${c.parciales.map((s, i) => `<div class="parcial ${s === min ? "mejor" : ""}">
      <span>Km ${i + 1}</span><span class="parcial-barra"><i style="width:${(30 + 70 * (min / s)).toFixed(0)}%"></i></span><b>${hms(s)}</b></div>`).join("")}
      ${c.distancia % 1000 > 50 ? `<p class="nota">Y ${km(c.distancia % 1000).replace(" km", "")} km más al final.</p>` : ""}</article>`;
  }
  function detalle(id) {
    const c = S.doc.cardio.find((x) => x.id === id);
    if (!c) return '<p class="vacio">Esta salida ya no existe.</p><a class="btn ancho" href="#cardio">Volver</a>';
    const a = act(c.tipo), stat = (v, t) => (v ? `<div class="stat"><b>${v}</b><span>${t}</span></div>` : "");
    return `<a class="volver" href="#cardio">‹ Cardio</a>
      <section class="cabeza"><h1>${esc(c.nombre || nombreDelDia(c.tipo, c.inicio))}</h1>
        <p class="suave">${esc(a.nombre)} · ${esc(U.fechaLarga(c.inicio))} · ${esc(U.hora(c.inicio))}${c.origen === "gpx" ? " · desde un GPX" : ""}</p></section>
      ${c.ruta ? '<div id="mapa-cardio" class="mapa-caja"></div>' : ""}
      <div class="stats rejilla3">
        ${stat(c.distancia ? km(c.distancia) : "", "distancia")}
        ${stat(hms(tiempo(c)), c.enMovimiento ? "en movimiento" : "tiempo")}
        ${stat(ritmo(c), a.mide === "velocidad" ? "velocidad media" : "ritmo medio")}
        ${stat(c.sube ? c.sube + " m" : "", "desnivel positivo")}
        ${stat(c.baja ? c.baja + " m" : "", "desnivel negativo")}
        ${stat(c.fc ? c.fc + " ppm" : "", "pulso medio")}
        ${stat(c.enMovimiento && c.duracion > c.enMovimiento + 60 ? hms(c.duracion) : "", "tiempo total")}
      </div>
      ${c.perfil && c.perfil.length > 1 ? `<h2>Altura</h2><article class="tarjeta">${perfilSvg(c.perfil)}</article>` : ""}
      ${parcialesHtml(c)}
      ${c.notas ? `<p class="notas">${esc(c.notas)}</p>` : ""}
      <button class="btn ancho" data-a="cardioEditar" data-id="${esc(c.id)}">Cambiar datos o notas</button>
      <button class="btn ancho texto-peligro" data-a="cardioBorrar" data-id="${esc(c.id)}">Borrar</button>`;
  }

  let mapaVivo = null;
  IR.vistas.cardio = {
    html: (id) => (id ? detalle(id) : lista()),
    alPintar(id) {
      if (mapaVivo) { mapaVivo.destruir(); mapaVivo = null; }
      const c = id && S.doc.cardio.find((x) => x.id === id);
      const caja = document.getElementById("mapa-cardio");
      if (c && c.ruta && caja) mapaVivo = IR.mapa.montar(caja, G.decodificar(c.ruta));
    },
  };

  // ── Apuntar a mano o cambiar datos ──
  function formulario(c) {
    const x = c || { tipo: "correr", inicio: Date.now() - 3600000, duracion: null, distancia: null, sube: null, fc: null, nombre: "", notas: "" };
    const f = new Date(x.inicio), dos = (n) => String(n).padStart(2, "0");
    const local = `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(f.getHours())}:${dos(f.getMinutes())}`;
    const conRuta = c && c.ruta;
    IR.ui.hoja(`<h3>${c ? "Cambiar datos" : "Apuntar cardio"}</h3>
      <form class="form" id="f-cardio">
        <label>Actividad <select name="tipo">${ACTIVIDADES.map((a) => `<option value="${a.id}" ${a.id === x.tipo ? "selected" : ""}>${a.nombre}</option>`).join("")}</select></label>
        <label>Nombre (opcional) <input name="nombre" maxlength="60" value="${esc(x.nombre || "")}" placeholder="${esc(nombreDelDia(x.tipo, x.inicio))}"></label>
        <label>Cuándo <input name="cuando" type="datetime-local" value="${local}" required></label>
        <div class="form-dos">
          <label>Duración <input name="duracion" inputmode="text" placeholder="45:00 o 1:05:30" value="${x.duracion ? hms(x.enMovimiento || x.duracion) : ""}" required ${conRuta ? "readonly" : ""}></label>
          <label>Distancia (km) <input name="distancia" inputmode="decimal" placeholder="–" value="${x.distancia ? String(x.distancia / 1000).replace(".", ",") : ""}" ${conRuta ? "readonly" : ""}></label>
        </div>
        <div class="form-dos">
          <label>Desnivel + (m) <input name="sube" inputmode="numeric" placeholder="–" value="${x.sube || ""}" ${conRuta ? "readonly" : ""}></label>
          <label>Pulso medio <input name="fc" inputmode="numeric" placeholder="–" value="${x.fc || ""}"></label>
        </div>
        ${conRuta ? '<p class="nota">La duración, la distancia y el desnivel salen de la ruta.</p>' : ""}
        <label>Notas <textarea name="notas" rows="2" placeholder="Cómo ha ido, por dónde…">${esc(x.notas || "")}</textarea></label>
        <p class="error" id="cardio-error"></p>
        <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
      </form>`);
    IR.acc._cerrar = () => IR.ui.cerrarHoja();
    const fm = IR.ui.$("#f-cardio");
    fm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const inicio = new Date(fm.cuando.value).getTime(), dur = conRuta ? null : G.leerDuracion(fm.duracion.value);
      const dist = U.num(fm.distancia.value), sube = U.num(fm.sube.value), fc = U.num(fm.fc.value);
      const error = (t) => { IR.ui.$("#cardio-error").textContent = t; };
      if (!isFinite(inicio)) return error("Pon la fecha y la hora");
      if (!conRuta && !dur) return error("Escribe la duración: 45:00 son 45 minutos; 1:05:30, una hora y cinco");
      const datos = { tipo: fm.tipo.value, nombre: fm.nombre.value.trim(), inicio, notas: fm.notas.value.trim(), fc: fc > 0 ? Math.round(fc) : null };
      if (!conRuta) Object.assign(datos, { duracion: dur, enMovimiento: 0, distancia: dist > 0 ? Math.round(dist * 1000) : 0, sube: sube > 0 ? Math.round(sube) : 0 });
      IR.ui.cerrarHoja();
      if (c) A.cambiarItem("cardio", c.id, (y) => Object.assign(y, datos));
      else {
        const nueva = Object.assign({ id: U.uid(), origen: "mano", baja: 0, parciales: [], ruta: "", perfil: [] }, datos);
        A.anadir("cardio", nueva, { render: false });
        location.hash = "#cardio/" + nueva.id;
      }
    });
  }

  // ── Importar un GPX ──
  async function importar(texto) {
    const g = G.leerGpx(texto), r = G.resumir(g.puntos);
    const tipo = G.tipoDeGpx(g.tipo) || "correr";
    const inicio = r.inicio || Date.now();
    const igual = S.doc.cardio.find((c) => Math.abs((c.inicio || 0) - inicio) < 60000 && Math.abs((c.distancia || 0) - r.distancia) < 200);
    if (igual && !(await IR.ui.confirmar("Esta salida ya está", { detalle: (igual.nombre || act(igual.tipo).nombre) + " · " + U.fecha(igual.inicio) + ". ¿Importarla otra vez?", si: "Importar igual" }))) return null;
    const c = { id: U.uid(), origen: "gpx", tipo, nombre: g.nombre, notas: "", inicio, duracion: r.duracion, enMovimiento: r.enMovimiento,
      distancia: r.distancia, sube: r.sube, baja: r.baja, fc: r.fc, parciales: r.parciales, ruta: r.ruta, perfil: r.perfil };
    A.anadir("cardio", c, { render: false });
    location.hash = "#cardio/" + c.id;
    IR.ui.aviso("Importado: " + km(c.distancia) + (r.duracion ? " en " + hms(r.enMovimiento || r.duracion) : ""), "var(--ok)");
    if (!r.duracion) setTimeout(() => formulario(c), 400);
    return c;
  }

  Object.assign(IR.acc, {
    cardioNuevo: () => formulario(null),
    cardioEditar: (el) => formulario(S.doc.cardio.find((x) => x.id === el.dataset.id)),
    async cardioGpx(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      try { await importar(await f.text()); } catch (e) { IR.ui.aviso(e.message || "No se ha podido leer el GPX", "var(--peligro)"); }
      finally { el.value = ""; }
    },
    async cardioBorrar(el) {
      const c = S.doc.cardio.find((x) => x.id === el.dataset.id);
      if (!c || !(await IR.ui.confirmar("¿Borrar esta salida?", { detalle: (c.nombre || act(c.tipo).nombre) + " · " + U.fecha(c.inicio) + ". No se puede deshacer.", si: "Borrar", peligro: true }))) return;
      A.borrar("cardio", c.id, { render: false });
      location.hash = "#cardio";
    },
  });

  IR.cardio = { nombreDelDia, ACTIVIDADES, act, km, hms, ritmo, tiempo, tarjeta, records, importar, ICONO };
})();
