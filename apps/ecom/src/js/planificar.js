/*
 * Ecom — Planificar: el calendario del mes, las tareas, el cronograma de las
 * fases del lanzamiento y las campañas y publicaciones.
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  const U = EC.u, A = EC.almacen, M = EC.modelo, P = EC.piezas, esc = U.esc;
  const S = A.S;
  const I = P.I;

  const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
  const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  const opcionesQuien = () => [["", S.equipo.length > 1 ? "Los dos" : "Todo"]].concat(S.equipo.length > 1 ? S.equipo.map((p) => [p.usuario, p.nombre]) : []);
  const colorFase = (f) => M.estado("fases", f.estado)[2];
  const canalCorto = (c) => esc(c.canal || "") + (c.tipo === "anuncio" ? " · anuncio" : c.tipo === "email" ? "" : "");

  // ── Una fila de tarea (la usan el inicio, el calendario y las tareas) ──
  function filaTarea(t, { sinPersona = false } = {}) {
    const hecha = t.estado === "hecha";
    const atrasada = !hecha && t.fecha && t.fecha < M.hoy();
    const fase = t.fase && S.doc.fases.find((f) => f.id === t.fase);
    const meta = [
      t.fecha ? `<span class="${atrasada ? "tarde" : ""}">${esc(M.cuando(t.fecha))}</span>` : "",
      t.estado === "haciendo" ? P.pastilla("tareas", "haciendo") : "",
      fase ? `<span class="con-punto" style="--c:${colorFase(fase)}"><i></i>${esc(fase.nombre)}</span>` : "",
      t.producto ? `<span>${esc(P.nombreProducto(t.producto))}</span>` : "",
    ].filter(Boolean).join("");
    return `<div class="tarea ${hecha ? "hecha" : ""}">
      <input type="checkbox" class="marcar" data-cambio="marcarTarea" data-id="${esc(t.id)}" ${hecha ? "checked" : ""} aria-label="${hecha ? "Desmarcar" : "Marcar como hecha"}: ${esc(t.titulo)}">
      <button type="button" class="tarea-texto" data-a="editar" data-col="tareas" data-id="${esc(t.id)}"><b>${esc(t.titulo)}</b>${meta ? `<small>${meta}</small>` : ""}</button>
      ${sinPersona ? "" : P.persona(t.quien)}
    </div>`;
  }
  EC.acc.marcarTarea = (el) => {
    A.cambiarItem("tareas", el.dataset.id, (t) => { t.estado = el.checked ? "hecha" : "pendiente"; t.hechaEl = el.checked ? M.hoy() : null; });
    if (el.checked) EC.ui.aviso("Tarea hecha", "var(--ok)");
  };

  // Una campaña en una línea
  function filaCampana(c) {
    const d = U.fechaDe(c.fecha);
    const meta = [canalCorto(c), c.producto ? esc(P.nombreProducto(c.producto)) : "", c.presupuesto ? M.euros(c.presupuesto) : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="fila-lista" data-a="editar" data-col="campanas" data-id="${esc(c.id)}">
      <span class="dia-caja"><b>${new Date(d).getDate()}</b><small>${esc(M.MESES[new Date(d).getMonth()].slice(0, 3))}</small></span>
      <span class="fl-texto"><b>${esc(c.titulo)}</b><small>${meta}</small></span>
      ${P.pastilla("campanas", c.estado)}${P.persona(c.quien)}
    </button>`;
  }

  // ── Calendario ──
  EC.vistas.calendario = {
    html() {
      const ym = P.filtro("cal", "mes", M.mesDe(M.hoy()));
      const tipo = P.filtro("cal", "tipo", "");
      const quien = P.filtro("cal", "quien", "");
      const [desde, hasta] = M.rangoMes(ym);
      // La rejilla empieza el lunes de la semana del día 1 y acaba el domingo de la del último
      const primero = U.fechaDe(desde), ultimo = U.fechaDe(hasta);
      const ini = U.dia(U.lunes(primero));
      const fin = U.masDias(U.dia(U.lunes(ultimo)), 6);
      const tipos = tipo ? [tipo] : ["tareas", "campanas", "fases"];
      const dias = M.delRango(S.doc, ini, fin, { tipos, quien });
      const h = M.hoy();
      const celdas = [];
      for (let dd = ini; dd <= fin; dd = U.masDias(dd, 1)) {
        const cosas = (dias[dd] || []).slice().sort((a, b) => ({ fase: 0, campana: 1, tarea: 2 }[a.tipo] - { fase: 0, campana: 1, tarea: 2 }[b.tipo]));
        const fases = cosas.filter((c) => c.tipo === "fase");
        const resto = cosas.filter((c) => c.tipo !== "fase");
        const lunes = new Date(U.fechaDe(dd)).getDay() === 1;
        const visibles = resto.slice(0, 3);
        celdas.push(`<button type="button" class="cal-dia ${M.mesDe(dd) !== ym ? "fuera" : ""} ${dd === h ? "hoy" : ""}" data-a="verDia" data-dia="${dd}"
            aria-label="${esc(U.fechaLarga(U.fechaDe(dd)))}${cosas.length ? ", " + cosas.length + (cosas.length === 1 ? " cosa" : " cosas") : ""}">
          <span class="cal-num">${new Date(U.fechaDe(dd)).getDate()}</span>
          ${fases.map((f) => `<span class="cal-fase ${f.primero ? "ini" : ""} ${f.ultimo ? "fin" : ""}" style="--c:${colorFase(f.x)}">${f.primero || lunes ? esc(f.x.nombre) : "&nbsp;"}</span>`).join("")}
          ${visibles.map((c) => c.tipo === "tarea"
            ? `<span class="cal-cosa tarea ${c.x.estado === "hecha" ? "hecha" : ""}"><i class="q${c.x.quien === "todos" ? "t" : S.equipo.findIndex((p) => p.usuario === c.x.quien)}"></i>${esc(c.x.titulo)}</span>`
            : `<span class="cal-cosa campana" style="--c:${M.estado("campanas", c.x.estado)[2]}"><i></i>${esc(c.x.titulo)}</span>`).join("")}
          ${resto.length > 3 ? `<span class="cal-mas">+${resto.length - 3} más</span>` : ""}
          <span class="cal-puntos" aria-hidden="true">${resto.slice(0, 4).map((c) => `<i style="--c:${c.tipo === "tarea" ? "var(--acento)" : M.estado("campanas", c.x.estado)[2]}"></i>`).join("")}</span>
        </button>`);
      }
      // La agenda del mes, debajo
      const agenda = [];
      for (let dd = desde; dd <= hasta; dd = U.masDias(dd, 1)) {
        const cosas = (dias[dd] || []).filter((c) => c.tipo !== "fase" || c.primero);
        if (cosas.length) agenda.push({ dd, cosas });
      }
      return `${P.cabeza("Calendario", "Tareas, campañas y fases del lanzamiento, de un vistazo.", P.botonNuevo("tareas", "Tarea") + `<button class="btn" data-a="nuevo" data-col="campanas">${I.campanas}Campaña</button>`)}
        <div class="cal-barra">
          <div class="cal-mes"><button class="btn icono-btn" data-a="calMes" data-k="-1" aria-label="Mes anterior">${I.atras}</button>
            <b>${esc(M.nombreMes(ym).replace(/^./, (c) => c.toUpperCase()))}</b>
            <button class="btn icono-btn" data-a="calMes" data-k="1" aria-label="Mes siguiente">${I.adelante}</button>
            ${ym !== M.mesDe(h) ? '<button class="btn pequeno" data-a="calMes" data-k="0">Hoy</button>' : ""}</div>
          <span class="hueco-flex"></span>
          ${S.equipo.length > 1 ? P.segmentos(opcionesQuien(), quien, "calQuien") : ""}
        </div>
        ${P.chips([["", "Todo"], ["tareas", "Tareas"], ["campanas", "Campañas"], ["fases", "Fases"]], tipo, "calTipo")}
        <div class="cal" role="grid" aria-label="${esc(M.nombreMes(ym))}">
          <div class="cal-cab">${DIAS.map((d, i) => `<span title="${DIAS_LARGOS[i]}">${d}</span>`).join("")}</div>
          <div class="cal-rejilla">${celdas.join("")}</div>
        </div>
        <h2>En ${esc(M.MESES[+ym.slice(5) - 1])}</h2>
        ${agenda.length ? `<div class="agenda">${agenda.map(({ dd, cosas }) => `<div class="agenda-dia ${dd < h ? "pasado" : ""}">
            <button class="agenda-fecha ${dd === h ? "hoy" : ""}" data-a="verDia" data-dia="${dd}"><b>${new Date(U.fechaDe(dd)).getDate()}</b><small>${DIAS_LARGOS[(new Date(U.fechaDe(dd)).getDay() + 6) % 7].slice(0, 3)}</small></button>
            <div class="agenda-cosas">${cosas.map(cosaAgenda).join("")}</div></div>`).join("")}</div>`
          : `<p class="vacio">Nada este mes${tipo || quien ? " con estos filtros" : ""}.</p>`}`;
    },
  };
  function cosaAgenda(c) {
    if (c.tipo === "tarea") return filaTarea(c.x);
    if (c.tipo === "campana") return filaCampana(c.x);
    const f = c.x;
    return `<button type="button" class="fila-lista fase-fila" data-a="editar" data-col="fases" data-id="${esc(f.id)}">
      <span class="fase-marca" style="--c:${colorFase(f)}"></span>
      <span class="fl-texto"><b>Empieza: ${esc(f.nombre)}</b><small>Hasta el ${esc(U.corta(U.fechaDe(f.fin)))}</small></span>${P.pastilla("fases", f.estado)}</button>`;
  }
  EC.acc.calMes = (el) => { const k = +el.dataset.k; P.ponerFiltro("cal", "mes", k ? M.mesMas(P.filtro("cal", "mes", M.mesDe(M.hoy())), k) : M.mesDe(M.hoy())); };
  EC.acc.calTipo = (el) => P.ponerFiltro("cal", "tipo", el.dataset.v);
  EC.acc.calQuien = (el) => P.ponerFiltro("cal", "quien", el.dataset.v);
  // Un día: todo lo que cae en él y, para añadir, ya con su fecha
  EC.acc.verDia = (el) => {
    const dd = el.dataset.dia;
    const cosas = (M.delRango(S.doc, dd, dd)[dd] || []);
    EC.ui.hoja(`<h3>${esc(U.fechaLarga(U.fechaDe(dd)).replace(/^./, (c) => c.toUpperCase()))}</h3>
      ${cosas.length ? `<div class="agenda-cosas">${cosas.map(cosaAgenda).join("")}</div>` : '<p class="suave">No hay nada este día.</p>'}
      <div class="botones">
        <button class="btn" data-a="nuevo" data-col="campanas" data-previo='${esc(JSON.stringify({ fecha: dd }))}'>${I.campanas}Campaña</button>
        <button class="btn primario" data-a="nuevo" data-col="tareas" data-previo='${esc(JSON.stringify({ fecha: dd }))}'>${I.mas}Tarea</button>
      </div>`);
  };

  // ── Tareas ──
  const GRUPOS = [["atrasadas", "Atrasadas"], ["hoy", "Hoy"], ["semana", "Próximos 7 días"], ["despues", "Más adelante"], ["sinfecha", "Sin fecha"], ["hechas", "Hechas"]];
  EC.vistas.tareas = {
    html() {
      const quien = P.filtro("tareas", "quien", "");
      const ver = P.filtro("tareas", "ver", "pendientes");
      const fase = P.filtro("tareas", "fase", "");
      const lista = S.doc.tareas.filter((t) => (!quien || t.quien === quien || t.quien === "todos" || (quien === "nadie" && !t.quien))
        && (!fase || t.fase === fase) && (ver === "hechas" ? t.estado === "hecha" : t.estado !== "hecha"));
      const grupos = {};
      lista.forEach((t) => { const g = M.grupoTarea(t); (grupos[g] = grupos[g] || []).push(t); });
      Object.keys(grupos).forEach((g) => grupos[g].sort((a, b) => g === "hechas" ? (b.mod || 0) - (a.mod || 0) : (a.fecha || "9").localeCompare(b.fecha || "9") || (a.creado - b.creado)));
      const pendientes = S.doc.tareas.filter((t) => t.estado !== "hecha");
      const mias = S.yo ? pendientes.filter((t) => t.quien === S.yo.usuario || t.quien === "todos").length : 0;
      const fases = S.doc.fases.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || ""));
      return `${P.cabeza("Tareas", S.equipo.length > 1
          ? `<b>${pendientes.length}</b> por hacer${S.yo ? `, <b>${mias}</b> tuyas` : ""}. Marca la casilla cuando esté hecha.`
          : `<b>${pendientes.length}</b> por hacer.`, P.botonNuevo("tareas", "Tarea"))}
        <form class="rapida" data-form="tareaRapida"><input name="t" placeholder="Añadir una tarea y pulsar Intro…" autocomplete="off" aria-label="Añadir una tarea"><button class="btn" aria-label="Añadir">${I.mas}</button></form>
        <div class="filtros-fila">
          ${S.equipo.length > 1 ? P.segmentos([["", "Todas"]].concat(S.equipo.map((p) => [p.usuario, S.yo && p.usuario === S.yo.usuario ? "Mías" : p.nombre])), quien, "tareasQuien") : ""}
          ${P.segmentos([["pendientes", "Por hacer"], ["hechas", "Hechas"]], ver, "tareasVer")}
          ${fases.length ? `<select class="selector" data-cambio="tareasFase" aria-label="Fase"><option value="">Todas las fases</option>${fases.map((f) => `<option value="${esc(f.id)}" ${f.id === fase ? "selected" : ""}>${esc(f.nombre)}</option>`).join("")}</select>` : ""}
        </div>
        ${lista.length ? GRUPOS.filter(([g]) => grupos[g]).map(([g, t]) => `<h2 class="${g === "atrasadas" ? "tarde" : ""}">${t} <span class="cuenta">${grupos[g].length}</span></h2>
            <div class="tarjeta lista-tareas">${grupos[g].map((x) => filaTarea(x)).join("")}</div>`).join("")
          : ver === "hechas" ? '<p class="vacio">Aún no hay tareas hechas.</p>'
          : S.doc.tareas.length ? '<p class="vacio">Nada por hacer con estos filtros. 🎉</p>'
          : P.vacio("tareas", "Sin tareas todavía", "Apunta lo que hay que hacer, para quién y para cuándo. Saldrá también en el calendario.", P.botonNuevo("tareas", "Primera tarea"))}`;
    },
  };
  EC.acc.tareasQuien = (el) => P.ponerFiltro("tareas", "quien", el.dataset.v);
  EC.acc.tareasVer = (el) => P.ponerFiltro("tareas", "ver", el.dataset.v);
  EC.acc.tareasFase = (el) => P.ponerFiltro("tareas", "fase", el.value);
  document.addEventListener("submit", (ev) => {
    const f = ev.target.closest("[data-form=tareaRapida]");
    if (!f) return;
    ev.preventDefault();
    const t = f.t.value.trim();
    if (!t) return;
    const fase = P.filtro("tareas", "fase", "");
    A.anadir("tareas", { titulo: t, estado: "pendiente", quien: S.yo ? S.yo.usuario : "", fase: fase || "" });
    setTimeout(() => { const i = document.querySelector("[data-form=tareaRapida] input"); if (i) i.focus(); }, 30);
  });

  // ── Cronograma: las fases en una línea de tiempo ──
  EC.vistas.cronograma = {
    html() {
      const fases = S.doc.fases.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "") || (a.orden || 0) - (b.orden || 0));
      const botones = P.botonNuevo("fases", "Fase");
      if (!fases.length) {
        return `${P.cabeza("Cronograma", "Las fases del lanzamiento, de principio a fin.", botones)}
          ${P.vacio("cronograma", "Aún no hay fases", "Divide el lanzamiento en fases con sus fechas: investigar, proveedor, tienda, anuncios… Puedes empezar con las de un lanzamiento típico y cambiarlas a vuestro gusto.",
            `<button class="btn" data-a="nuevo" data-col="fases">Una a una</button><button class="btn primario" data-a="fasesTipicas">Empezar con las típicas</button>`)}`;
      }
      const h = M.hoy();
      // Del lunes antes de la primera al domingo después de la última
      const ini = U.dia(U.lunes(U.fechaDe(fases.reduce((m, f) => (f.inicio < m ? f.inicio : m), fases[0].inicio))));
      let fin = fases.reduce((m, f) => (f.fin > m ? f.fin : m), fases[0].fin);
      fin = U.masDias(U.dia(U.lunes(U.fechaDe(fin))), 6);
      const total = M.diasEntre(ini, fin) + 1;
      const x = (dd) => ((M.diasEntre(ini, dd) / total) * 100).toFixed(3) + "%";
      const semanas = [];
      for (let dd = ini; dd <= fin; dd = U.masDias(dd, 7)) semanas.push(dd);
      const anchoMin = Math.max(560, semanas.length * 54);
      const actual = M.faseActual(S.doc);
      return `${P.cabeza("Cronograma", actual ? `Ahora: <b>${esc(actual.nombre)}</b>, hasta el ${esc(U.corta(U.fechaDe(actual.fin)))}.` : "Las fases del lanzamiento, de principio a fin.", botones)}
        <div class="gantt tarjeta">
          <div class="gantt-nombres">
            <div class="gantt-esquina">Fase</div>
            ${fases.map((f) => { const a = M.avanceFase(S.doc, f); return `<button type="button" class="gantt-nombre" data-a="editar" data-col="fases" data-id="${esc(f.id)}"><b>${esc(f.nombre)}</b><small>${a.total ? a.hechas + " de " + a.total + " tareas" : M.estado("fases", f.estado)[1]}</small></button>`; }).join("")}
          </div>
          <div class="gantt-scroll"><div class="gantt-lienzo" style="min-width:${anchoMin}px">
            <div class="gantt-semanas">${semanas.map((dd) => {
              // La semana que pisa la etiqueta de «Hoy» se queda sin la suya
              const k = M.diasEntre(dd, h);
              return k >= 0 && k < 4 ? "" : `<span style="left:${x(dd)}">${esc(U.corta(U.fechaDe(dd)))}</span>`;
            }).join("")}</div>
            ${semanas.map((dd) => `<i class="gantt-linea" style="left:${x(dd)}"></i>`).join("")}
            ${h >= ini && h <= fin ? `<i class="gantt-hoy" style="left:${x(h)}"><span>Hoy</span></i>` : ""}
            ${fases.map((f) => {
              const a = M.avanceFase(S.doc, f);
              const ancho = (((M.diasEntre(f.inicio, f.fin) + 1) / total) * 100).toFixed(3) + "%";
              const tarde = f.estado !== "hecha" && f.fin < h;
              return `<div class="gantt-fila"><button type="button" class="gantt-barra ${f.estado} ${tarde ? "tarde" : ""}" style="left:${x(f.inicio)};width:${ancho};--c:${colorFase(f)}" data-a="editar" data-col="fases" data-id="${esc(f.id)}"
                  title="${esc(f.nombre)}: ${esc(U.corta(U.fechaDe(f.inicio)))} – ${esc(U.corta(U.fechaDe(f.fin)))}"><i style="width:${(a.fraccion * 100).toFixed(1)}%"></i><span>${M.diasEntre(f.inicio, f.fin) + 1} días</span></button></div>`;
            }).join("")}
          </div></div>
        </div>
        <p class="leyenda-gantt">${M.ESTADOS.fases.map(([k, t, c]) => `<span class="con-punto" style="--c:${c}"><i></i>${t}</span>`).join("")}<span class="con-punto" style="--c:var(--peligro)"><i></i>Fuera de plazo</span></p>
        ${fases.map((f) => {
          const ts = S.doc.tareas.filter((t) => t.fase === f.id).sort((a, b) => (a.estado === "hecha") - (b.estado === "hecha") || (a.fecha || "9").localeCompare(b.fecha || "9"));
          return `<div class="etiqueta-fila"><h2 class="etiqueta"><span class="con-punto" style="--c:${colorFase(f)}"><i></i>${esc(f.nombre)}</span> <span class="cuenta">${esc(U.corta(U.fechaDe(f.inicio)))} – ${esc(U.corta(U.fechaDe(f.fin)))}</span></h2>
              <button class="btn pequeno" data-a="nuevo" data-col="tareas" data-previo='${esc(JSON.stringify({ fase: f.id }))}'>${I.mas}Tarea</button></div>
            ${f.notas ? `<p class="suave nota-fase">${esc(f.notas)}</p>` : ""}
            ${ts.length ? `<div class="tarjeta lista-tareas">${ts.map((t) => filaTarea(t)).join("")}</div>` : ""}`;
        }).join("")}`;
    },
  };
  EC.acc.fasesTipicas = async () => {
    const desde = M.hoy();
    M.fasesTipicas(desde).forEach((f) => A.anadir("fases", f, { render: false }));
    EC.app.render(true);
    EC.ui.aviso("Seis fases creadas: cámbialas a vuestro gusto");
  };

  // ── Campañas y publicaciones ──
  EC.vistas.campanas = {
    html() {
      const ver = P.filtro("camp", "ver", "proximas");
      const canal = P.filtro("camp", "canal", "");
      const h = M.hoy();
      const canales = [...new Set(S.doc.campanas.map((c) => c.canal).filter(Boolean))];
      let lista = S.doc.campanas.filter((c) => (!canal || c.canal === canal) && (ver === "proximas" ? (c.fecha >= h || c.estado !== "publicada") : (c.fecha < h && c.estado === "publicada")));
      lista.sort((a, b) => ver === "proximas" ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha));
      // Por meses
      const meses = [];
      lista.forEach((c) => { const m = M.mesDe(c.fecha); let g = meses.find((x) => x.m === m); if (!g) meses.push(g = { m, cs: [] }); g.cs.push(c); });
      const presupuesto = lista.filter((c) => c.tipo === "anuncio").reduce((s, c) => s + (c.presupuesto || 0), 0);
      return `${P.cabeza("Campañas", "Lo que sale en cada red: publicaciones, anuncios y emails, con su fecha.", P.botonNuevo("campanas", "Campaña"))}
        <div class="filtros-fila">${P.segmentos([["proximas", "Próximas"], ["pasadas", "Publicadas"]], ver, "campVer")}</div>
        ${canales.length > 1 ? P.chips([["", "Todas"]].concat(canales.map((c) => [c, c])), canal, "campCanal") : ""}
        ${presupuesto && ver === "proximas" ? `<p class="suave">Presupuesto de los anuncios previstos: <b>${M.euros(presupuesto)}</b></p>` : ""}
        ${meses.length ? meses.map((g) => `<h2>${esc(M.nombreMes(g.m))}</h2><div class="tarjeta lista">${g.cs.map(filaCampana).join("")}</div>`).join("")
          : S.doc.campanas.length ? `<p class="vacio">${ver === "proximas" ? "No hay nada previsto." : "Aún no se ha publicado nada."}</p>`
          : P.vacio("campanas", "Sin campañas todavía", "Planifica publicaciones y anuncios: en qué red, cuándo, de qué producto y con cuánto presupuesto. Salen también en el calendario.", P.botonNuevo("campanas", "Primera campaña"))}`;
    },
  };
  EC.acc.campVer = (el) => P.ponerFiltro("camp", "ver", el.dataset.v);
  EC.acc.campCanal = (el) => P.ponerFiltro("camp", "canal", el.dataset.v);

  EC.planificar = { filaTarea, filaCampana };
})();
