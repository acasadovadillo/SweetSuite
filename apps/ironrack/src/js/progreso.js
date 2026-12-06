/*
 * Ironrack — Progreso: un resumen general (entrenos por semana y ejercicios
 * con historial) y, para cada ejercicio, sus récords y su evolución.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});
  const U = IR.u, A = IR.almacen, esc = U.esc;
  const S = A.S;
  const An = IR.analisis;

  // Qué se dibuja en la gráfica de un ejercicio (se recuerda entre visitas)
  const METRICAS = {
    e1rm: { nombre: "1RM estimado", unidad: "kg", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => U.e1rm(s.kg, s.reps))) },
    peso: { nombre: "Peso máximo", unidad: "kg", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => s.kg || 0)) },
    volumen: { nombre: "Volumen", unidad: "kg", valor: (series) => U.volSeries(series) },
    reps: { nombre: "Reps máximas", unidad: "reps", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => s.reps || 0)) },
  };
  // Con peso corporal o en un isométrico se miden otras cosas
  const METRICAS_OTRAS = {
    corporal: {
      repsMax: { nombre: "Más repeticiones", unidad: "reps", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => s.reps || 0)) },
      total: { nombre: "Total de la sesión", unidad: "reps", valor: (series) => U.efectivas(series).reduce((t, s) => t + (s.reps || 0), 0) },
      lastre: { nombre: "Lastre máximo", unidad: "kg", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => s.kg || 0)) },
    },
    iso: {
      segMax: { nombre: "Más segundos", unidad: "s", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => IR.bib.seg(s) || 0)) },
      total: { nombre: "Total de la sesión", unidad: "s", valor: (series) => U.efectivas(series).reduce((t, s) => t + (IR.bib.seg(s) || 0), 0) },
      lastre: { nombre: "Lastre máximo", unidad: "kg", valor: (series) => Math.max(0, ...U.efectivas(series).map((s) => s.kg || 0)) },
    },
  };
  const metricasDe = (t) => (t === "kg" ? METRICAS : METRICAS_OTRAS[t]);
  let metrica = "e1rm";

  function resumen() {
    const sem = An.porSemana(12);
    const usados = An.usados();
    return `<section class="cabeza"><h1>Progreso</h1><p>Cuánto entrenas y cómo evolucionan tus marcas en cada ejercicio. Todos los ejercicios, y los tuyos, en <a class="enlace" href="#ejercicios">Ejercicios</a>.</p></section>
      <article class="tarjeta">
        <div class="tarjeta-cab"><h3>Entrenos por semana</h3><small class="suave">12 semanas</small></div>
        ${IR.ui.barras(sem.map((d, i) => ({ valor: d.valor, etiqueta: i % 3 === 2 || i === sem.length - 1 ? U.corta(d.desde) : "" })))}
      </article>
      <h2>Tus ejercicios</h2>
      ${usados.length ? usados.map((x) => {
        const r = An.records(x.id), t = IR.bib.tipo(x.id);
        const [dato, que] = t === "kg" ? (r.e1rm ? [U.kg(Math.round(r.e1rm.v)) + " kg", "1RM est."] : ["", ""])
          : t === "iso" ? (r.segMax ? [r.segMax.v + " s", "récord"] : ["", ""]) : r.repsMax ? [r.repsMax.v + " reps", "récord"] : ["", ""];
        return `<a class="fila-ej" href="#progreso/${esc(x.id)}">
          <span><b>${esc(IR.bib.nombre(x.id))}</b><small>${x.sesiones} ${x.sesiones === 1 ? "sesión" : "sesiones"} · última ${esc(U.fecha(x.ultima))}</small></span>
          <span class="dato">${dato}<small>${que}</small></span></a>`;
      }).join("") : '<p class="vacio">Cuando termines entrenos verás aquí la evolución de cada ejercicio.</p>'}`;
  }

  function ejercicio(id) {
    const info = IR.bib.ejercicio(id);
    const h = An.historialDe(id), t = IR.bib.tipo(id);
    const r = An.recordsDe(h, t), M = metricasDe(t);
    const mk = M[metrica] ? metrica : Object.keys(M)[0], m = M[mk];
    const puntos = h.map(({ ses, series }) => ({ x: ses.inicio, y: Math.round(m.valor(series) * 10) / 10 })).filter((p) => p.y > 0);
    const rec = (titulo, valor, t) => `<div class="stat"><b>${valor}</b><span>${titulo}</span>${t ? `<small>${esc(U.corta(t))}</small>` : ""}</div>`;
    return `<a class="volver" href="#progreso">‹ Progreso</a>
      <section class="cabeza"><h1>${esc(info.nombre)}</h1>
        <p class="suave">${esc(info.grupo)} · ${esc(info.equipo)}${t === "iso" ? " · isométrico" : ""}${info.propio ? ' · <button class="enlace" data-a="editarEjPropio" data-id="' + esc(id) + '">Editar</button>' : ""}</p></section>
      ${h.length ? `
      <div class="stats rejilla2">${t === "kg" ? `
        ${rec("Peso máximo", r.pesoMax ? U.kg(r.pesoMax.kg) + " kg × " + r.pesoMax.reps : "–", r.pesoMax && r.pesoMax.t)}
        ${rec("1RM estimado", r.e1rm ? U.kg(Math.round(r.e1rm.v * 10) / 10) + " kg" : "–", r.e1rm && r.e1rm.t)}
        ${rec("Mejor volumen", r.volSesion ? U.volumen(r.volSesion.v) : "–", r.volSesion && r.volSesion.t)}
        ${rec("Más repeticiones", r.repsMax ? r.repsMax.reps + " × " + U.kg(r.repsMax.kg) + " kg" : "–", r.repsMax && r.repsMax.t)}` : `
        ${t === "iso" ? rec("Más tiempo", r.segMax ? IR.bib.serieTexto("iso", { kg: r.segMax.kg, seg: r.segMax.v }) : "–", r.segMax && r.segMax.t)
          : rec("Más repeticiones", r.repsMax ? IR.bib.serieTexto("corporal", { kg: r.repsMax.kg, reps: r.repsMax.v }) : "–", r.repsMax && r.repsMax.t)}
        ${rec("Más lastre", r.lastreMax ? IR.bib.serieTexto(t, t === "iso" ? { kg: r.lastreMax.kg, seg: r.lastreMax.v } : { kg: r.lastreMax.kg, reps: r.lastreMax.v }) : "–", r.lastreMax && r.lastreMax.t)}
        ${rec("Mejor sesión", r.total ? r.total.v + (t === "iso" ? " s" : " reps") : "–", r.total && r.total.t)}
        ${rec("Sesiones", String(r.sesiones), null)}`}
      </div>
      <article class="tarjeta">
        <div class="chips">${Object.keys(M).map((k) =>
          `<button class="chip ${k === mk ? "activo" : ""}" data-a="metrica" data-m="${k}">${M[k].nombre}</button>`).join("")}</div>
        ${IR.ui.grafica(puntos, { unidad: m.unidad })}
      </article>
      <h2>Sesiones</h2>
      ${h.slice().reverse().map(({ ses, series }) => `<a class="tarjeta enlace-tarjeta compacta" href="#historial/${esc(ses.id)}">
        <div class="tarjeta-cab"><b>${esc(U.fecha(ses.inicio))}</b><small class="suave">${esc(ses.nombre)}</small></div>
        <p class="series-linea">${series.map((s) => `<span class="${s.tipo === "cal" ? "cal" : ""}">${t === "kg" ? U.kg(s.kg) + "×" + s.reps : esc(IR.bib.serieTexto(t, s))}</span>`).join("")}</p>
      </a>`).join("")}`
      : '<p class="vacio">Todavía no has hecho este ejercicio. Cuando lo apuntes en un entreno verás aquí tus récords y su gráfica.</p>'}`;
  }

  IR.vistas.progreso = { html: (id) => (id ? ejercicio(id) : resumen()) };

  Object.assign(IR.acc, {
    metrica(el) { metrica = el.dataset.m; IR.app.render(true); },
    async editarEjPropio(el) {
      const id = el.dataset.id;
      const ej = S.doc.ejercicios.find((x) => x.id === id);
      if (!ej) return;
      const r = await IR.ui.formEjercicio(ej);
      if (!r) return;
      if (r.borrar) {
        const usos = An.historialDe(id).length;
        const ok = await IR.ui.confirmar("¿Borrar «" + ej.nombre + "»?", {
          detalle: usos ? "Aparece en " + usos + " entrenos: seguirán ahí, pero como «Ejercicio borrado»." : "No lo has usado en ningún entreno.",
          si: "Borrar", peligro: true });
        if (!ok) return;
        A.borrar("ejercicios", id, { render: false });
        location.hash = "#ejercicios";
        return;
      }
      A.cambiarItem("ejercicios", id, (x) => Object.assign(x, r));
    },
  });
})();
