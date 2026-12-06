/*
 * Ironrack — Calendario: cada mes, día a día, la fuerza, el cardio y el agua; al tocar un día, lo de ese día. Debajo, los entrenos del
 * mes. El detalle de cada entreno, con sus series, para repetirlo o borrarlo.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});
  const U = IR.u, A = IR.almacen, esc = U.esc;
  const S = A.S;

  // El mes que se mira («2026-11») y el día elegido; se quedan mientras dura la sesión
  let mesVisto = null, diaVisto = null;
  const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
  const mesDe = (dd) => dd.slice(0, 7);
  const sesionesDe = (dd) => S.doc.sesiones.filter((s) => U.dia(s.inicio) === dd);
  const cardioDe = (dd) => S.doc.cardio.filter((c) => U.dia(c.inicio) === dd);

  function tarjetaSesion(s) {
    const ejs = s.ejercicios;
    return `<a class="tarjeta enlace-tarjeta" href="#historial/${esc(s.id)}">
        <div class="tarjeta-cab"><h3>${esc(s.nombre)}</h3><small class="suave">${esc(U.fecha(s.inicio))}</small></div>
        <ul class="resumen-ej">${ejs.slice(0, 4).map((e) =>
          `<li><span>${U.efectivas(e.series).length} × ${esc(IR.bib.nombre(e.ej))}</span><small>${mejorSerie(e.ej, e.series)}</small></li>`).join("")}
          ${ejs.length > 4 ? `<li class="suave">y ${ejs.length - 4} más</li>` : ""}</ul>
        <div class="tarjeta-pie suave"><small>⏱ ${U.duracion(s.fin - s.inicio)}</small><small>${U.volumen(U.volSesion(s))}</small></div>
      </a>`;
  }

  function lista() {
    const hoy = U.dia();
    const ym = mesVisto || mesDe(hoy);
    const [a, m] = ym.split("-").map(Number);
    const primero = ym + "-01", nDias = new Date(a, m, 0).getDate();
    const hueco = (new Date(a, m - 1, 1).getDay() + 6) % 7;
    const sel = diaVisto && mesDe(diaVisto) === ym ? diaVisto : mesDe(hoy) === ym ? hoy : null;
    const meta = IR.agua.meta();
    const delMes = S.doc.sesiones.filter((s) => mesDe(U.dia(s.inicio)) === ym);
    const cardioMes = S.doc.cardio.filter((c) => mesDe(U.dia(c.inicio)) === ym);
    const celdas = [];
    for (let i = 0; i < hueco; i++) celdas.push('<span class="cal-vacio"></span>');
    let diasAgua = 0, mlMes = 0, diasConAgua = 0;
    for (let d = 1; d <= nDias; d++) {
      const dd = U.masDias(primero, d - 1), ses = sesionesDe(dd), car = cardioDe(dd), ml = IR.agua.total(dd);
      const kmDia = car.reduce((t, c) => t + (c.distancia || 0), 0);
      if (ml >= meta) diasAgua++;
      if (IR.agua.hay(dd)) { mlMes += ml; diasConAgua++; }
      const futuro = dd > hoy, p = Math.min(1, ml / meta);
      const etiqueta = U.fechaLarga(U.fechaDe(dd)) + (ses.length ? ", " + (ses.length === 1 ? "1 entreno" : ses.length + " entrenos") : "") + (car.length ? ", cardio" + (kmDia ? " " + IR.cardio.km(kmDia) : "") : "") + (ml ? ", " + U.litros(ml) + " de agua" : "");
      celdas.push(`<button class="cal-dia ${dd === hoy ? "hoy" : ""} ${dd === sel ? "elegido" : ""} ${futuro ? "futuro" : ""}" data-a="verDiaCal" data-d="${dd}" aria-pressed="${dd === sel}" aria-label="${esc(etiqueta)}" ${futuro ? "disabled" : ""}>
        <b>${d}</b>
        <span class="cal-marcas">${ses.length ? '<i class="m-fuerza"></i>' : ""}${car.length ? '<i class="m-cardio"></i>' : ""}</span>
        ${kmDia ? `<span class="cal-km">${(kmDia / 1000).toFixed(kmDia >= 10000 ? 0 : 1).replace(".", ",")}</span>` : ""}
        ${ml ? `<span class="cal-agua" style="--p:${(p * 100).toFixed(0)}%"></span>` : ""}
      </button>`);
    }
    const nombreMes = U.mes(U.fechaDe(primero));
    const siguiente = ym < mesDe(hoy);
    const diaPanel = sel ? (() => {
      const ses = sesionesDe(sel);
      return `<h2>${esc(U.fechaLarga(U.fechaDe(sel)).replace(/ de \d{4}$/, ""))}</h2>
        ${ses.map(tarjetaSesion).join("") + cardioDe(sel).map(IR.cardio.tarjeta).join("") || `<p class="vacio">${sel === hoy ? "Hoy aún no has entrenado." : "Ese día no entrenaste."}</p>`}
        ${IR.agua.tarjeta(sel)}`;
    })() : "";
    return `<section class="cabeza"><h1>Calendario</h1><p>La fuerza, el cardio y el agua, día a día.</p></section>
      <article class="tarjeta calendario">
        <div class="cal-cab">
          <button class="icono" data-a="mesCal" data-d="-1" aria-label="Mes anterior">‹</button>
          <b>${esc(nombreMes)}</b>
          <button class="icono" data-a="mesCal" data-d="1" aria-label="Mes siguiente" ${siguiente ? "" : "disabled"}>›</button>
        </div>
        <div class="cal-rejilla" role="group" aria-label="${esc(nombreMes)}">
          ${DIAS.map((x) => `<span class="cal-semana">${x}</span>`).join("")}
          ${celdas.join("")}
        </div>
        <div class="cal-leyenda"><span><i class="m-fuerza"></i>Fuerza</span><span><i class="m-cardio"></i>Cardio (km)</span><span><i class="cal-agua-ley"></i>Agua (llena: meta)</span></div>
      </article>
      <div class="stats">
        <div class="stat"><b>${delMes.length}</b><span>${delMes.length === 1 ? "entreno" : "entrenos"}</span></div>
        <div class="stat"><b>${IR.cardio.km(cardioMes.reduce((t, c) => t + (c.distancia || 0), 0))}</b><span>de cardio (${cardioMes.length} ${cardioMes.length === 1 ? "salida" : "salidas"})</span></div>
        <div class="stat"><b>${diasAgua}</b><span>días con la meta de agua</span></div>
        <div class="stat"><b>${diasConAgua ? U.litros(mlMes / diasConAgua) : "–"}</b><span>de agua al día</span></div>
      </div>
      ${diaPanel}
      ${delMes.length ? `<h2>Entrenos de ${esc(nombreMes.toLowerCase())}</h2>${delMes.map(tarjetaSesion).join("")}` : ""}`;
  }

  // La serie que mejor resume el ejercicio: la de más 1RM estimado con kilos;
  // con peso corporal, la de más lastre y repeticiones; en un isométrico, la más larga
  function mejorSerie(ejId, series) {
    const t = IR.bib.tipo(ejId);
    const valor = (s) => (t === "kg" ? U.e1rm(s.kg, s.reps) : (s.kg || 0) * 1000 + (t === "iso" ? IR.bib.seg(s) : s.reps));
    let m = null;
    U.efectivas(series).forEach((s) => { if (!m || valor(s) > valor(m)) m = s; });
    return m ? IR.bib.serieTexto(t, m) : "";
  }

  function detalle(id) {
    const s = S.doc.sesiones.find((x) => x.id === id);
    if (!s) return '<p class="vacio">Este entreno ya no existe.</p><a class="btn ancho" href="#historial">Volver</a>';
    return `<a class="volver" href="#historial">‹ Calendario</a>
      <section class="cabeza"><h1>${esc(s.nombre)}</h1>
        <p class="suave">${esc(U.fechaLarga(s.inicio))} · ${esc(U.hora(s.inicio))}–${esc(U.hora(s.fin))}</p></section>
      <div class="stats">
        <div class="stat"><b>${U.duracion(s.fin - s.inicio)}</b><span>duración</span></div>
        <div class="stat"><b>${U.nSeries(s)}</b><span>series</span></div>
        <div class="stat"><b>${U.volumen(U.volSesion(s))}</b><span>volumen</span></div>
      </div>
      ${s.notas ? `<p class="notas">${esc(s.notas)}</p>` : ""}
      ${s.ejercicios.map((e) => {
        let n = 0;
        const t = IR.bib.tipo(e.ej), lastre = (kg) => (kg ? (kg > 0 ? "+" : "−") + U.kg(Math.abs(kg)) : "–");
        const cab = t === "kg" ? "<th>Kg</th><th>Reps</th><th>1RM est.</th>" : t === "iso" ? "<th>Lastre</th><th>Segundos</th>" : "<th>Lastre</th><th>Reps</th>";
        const celdas = (x) => (t === "kg" ? `<td>${U.kg(x.kg)}</td><td>${x.reps}</td><td class="suave">${x.tipo === "cal" ? "" : U.kg(Math.round(U.e1rm(x.kg, x.reps) * 10) / 10)}</td>`
          : `<td>${lastre(x.kg)}</td><td>${t === "iso" ? IR.bib.seg(x) + " s" : x.reps}</td>`);
        return `<article class="ej">
          <header><a class="ej-nombre" href="#progreso/${esc(e.ej)}">${esc(IR.bib.nombre(e.ej))}</a></header>
          <table class="tabla-series"><thead><tr><th>Serie</th>${cab}</tr></thead><tbody>
          ${e.series.map((x) => `<tr class="${x.tipo === "cal" ? "cal" : ""}"><td>${x.tipo === "cal" ? "C" : ++n}</td>${celdas(x)}</tr>`).join("")}
          </tbody></table></article>`;
      }).join("")}
      <button class="btn primario ancho" data-a="repetirSesion" data-id="${esc(s.id)}">Repetir este entreno</button>
      <button class="btn ancho" data-a="renombrarSesion" data-id="${esc(s.id)}">Cambiar nombre o notas</button>
      <button class="btn ancho texto-peligro" data-a="borrarSesion" data-id="${esc(s.id)}">Borrar entreno</button>`;
  }

  IR.vistas.historial = { html: (id) => (id ? detalle(id) : lista()) };

  Object.assign(IR.acc, {
    verDiaCal(el) { diaVisto = el.dataset.d; IR.app.render(true); },
    mesCal(el) {
      const [a, m] = (mesVisto || mesDe(U.dia())).split("-").map(Number), f = new Date(a, m - 1 + +el.dataset.d, 1);
      mesVisto = f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0");
      if (mesVisto > mesDe(U.dia())) mesVisto = mesDe(U.dia());
      diaVisto = null;
      IR.app.render(true);
    },
    async borrarSesion(el) {
      const s = S.doc.sesiones.find((x) => x.id === el.dataset.id);
      if (!s || !(await IR.ui.confirmar("¿Borrar este entreno?", { detalle: s.nombre + " · " + U.fecha(s.inicio) + ". No se puede deshacer.", si: "Borrar", peligro: true }))) return;
      A.borrar("sesiones", s.id, { render: false, subirYa: true });
      location.hash = "#historial";
    },
    renombrarSesion(el) {
      const s = S.doc.sesiones.find((x) => x.id === el.dataset.id);
      if (!s) return;
      IR.ui.hoja(`<h3>Editar entreno</h3>
        <form class="form" id="f-ses">
          <label>Nombre <input name="nombre" value="${esc(s.nombre)}" maxlength="60" required></label>
          <label>Notas <textarea name="notas" rows="3">${esc(s.notas || "")}</textarea></label>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
        </form>`);
      IR.acc._cerrar = () => IR.ui.cerrarHoja();
      IR.ui.$("#f-ses").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const f = ev.target;
        A.cambiarItem("sesiones", s.id, (x) => { x.nombre = f.nombre.value.trim() || x.nombre; x.notas = f.notas.value.trim(); });
        IR.ui.cerrarHoja();
      });
    },
  });
})();
