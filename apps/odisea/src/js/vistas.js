/*
 * Odisea — Las vistas: empezar, Hoy, Hábitos, Misiones, Tienda, Armario y
 * Progreso. Cada una devuelve su HTML a partir del documento y del repaso
 * (reglas.js); las acciones van por delegación (data-a).
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  const U = OD.u, A = OD.almacen, R = OD.reglas, C = OD.catalogo, esc = U.esc, $ = OD.ui.$;
  const S = A.S;
  const DIAS = ["L", "M", "X", "J", "V", "S", "D"], DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

  const ICO = {
    cuerpo: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
    mente: '<path d="M5 4.5h10.5A3.5 3.5 0 0 1 19 8v11.5H8.5A3.5 3.5 0 0 1 5 16V4.5Z"/><path d="M5 16a3.5 3.5 0 0 1 3.5-3.5H19"/>',
    social: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.3a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    dinero: '<circle cx="12" cy="12" r="8.5"/><path d="M15 9a3.5 3.5 0 1 0 0 6M7.5 11h5M7.5 13.5h5"/>',
    cuidado: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
    moneda: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/>',
    rayo: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z"/>',
    ok: '<path d="M20 6 9 17l-5-5"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    racha: '<path d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4.5-4-6-4.5-11C10 5.5 8.5 8 9 11c-1.5-.5-2-1.5-2-2.5C6 10 5.5 12 5.5 14.5A6.5 6.5 0 0 0 12 21Z"/>',
    candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  };
  const ico = (n, cl) => `<svg viewBox="0 0 24 24" class="${cl || ""}" aria-hidden="true">${ICO[n]}</svg>`;
  const sello = (ar) => `<span class="sello" style="--c:${R.area(ar).color}">${ico(ar)}</span>`;
  const monedas = (n) => `<span class="monedas">${ico("moneda")}${U.entero(n)}</span>`;
  const barra = (p, color, et) => `<span class="barra-p" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p * 100)}" aria-label="${esc(et)}"><i style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%${color ? ";background:" + color : ""}"></i></span>`;
  const frecTexto = (h) => h.frec.tipo === "semana" ? (h.frec.veces === 1 ? "1 vez por semana" : h.frec.veces + " veces por semana")
    : h.frec.dias.length === 7 ? "Cada día" : h.frec.dias.length === 5 && h.frec.dias.every((d) => d < 5) ? "De lunes a viernes" : h.frec.dias.map((d) => DIAS[d]).join(" ");
  const vivos = (d) => S.doc.habitos.filter((h) => R.vivo(h, d));
  const hecho = (id, d) => S.doc.hechos.some((x) => x.habito === id && x.dia === d);
  const autoHecho = (h, d) => h.auto === "ironrack" && S.doc.entrenos.some((e) => e.dia === d);
  const enSemana = (h, d) => { const l = U.semanaDe(d); let n = 0; for (let i = 0; i < 7; i++) { const x = U.mas(l, i); if (hecho(h.id, x) || autoHecho(h, x)) n++; } return n; };

  // ── El escenario con sus marcadores ──
  function marcadores(r) {
    return `<div class="hud">
      <div class="hud-nivel"><span class="hud-num" style="--p:${(r.parte * 100).toFixed(1)}"><b>${r.nivel}</b></span>
        <span><b>${esc(r.titulo)}</b><small>${U.entero(r.llevas)} de ${U.entero(r.hace)} para el ${r.nivel + 1}</small></span></div>
      <div class="hud-der"><span class="hud-chip" title="Monedas">${ico("moneda")}<b>${U.entero(Math.max(0, r.monedas))}</b></span>
        <span class="hud-chip ${r.energia < 30 ? "baja" : ""}" title="Energía">${ico("rayo")}<b>${Math.round(r.energia)}</b></span></div>
    </div>`;
  }
  const escena = (r, modo, pie) => `<div class="marco-avatar ${modo || ""}" data-avatar="${modo || ""}">${marcadores(r)}${pie || ""}</div>`;

  // ── Empezar ──
  const EMP = { complexion: "normal", pelo: "corto", barba: "", colorPelo: "#4a3020", habitos: null };
  const opciones = (lista, actual, acc, campo) => `<div class="chips">${lista.map(([v, n]) => `<button class="chip ${v === actual ? "activo" : ""}" data-a="${acc}" data-campo="${campo}" data-v="${esc(v)}" aria-pressed="${v === actual}">${esc(n)}</button>`).join("")}</div>`;
  const colores = (actual, acc) => `<div class="muestras pelo" role="radiogroup" aria-label="Color del pelo">${C.COLORES_PELO.map(([v, n]) => `<button class="muestra ${v === actual ? "elegida" : ""}" style="--c:${v}" data-a="${acc}" data-campo="colorPelo" data-v="${v}" role="radio" aria-checked="${v === actual}" aria-label="${n}" title="${n}"></button>`).join("")}</div>`;

  OD.vistas.empezar = {
    html(_, r) {
      if (!EMP.habitos) EMP.habitos = new Set(C.SUGERENCIAS.map((x, i) => (x.marcado ? i : -1)).filter((i) => i >= 0));
      return `<section class="cabeza"><h1>Tu personaje</h1><p>Será lo que tú hagas: se pondrá fuerte cuando entrenes y tendrá lo que ganes.</p></section>
        <div class="dos-columnas">
          <div class="marco-avatar" data-avatar=""></div>
          <div>
            <h2>Cómo empiezas</h2>
            <div class="tarjeta pila">
              <div><span class="rotulo">Complexión</span>${opciones(C.COMPLEXIONES, EMP.complexion, "empElegir", "complexion")}</div>
              <div><span class="rotulo">Pelo</span>${opciones(C.PELOS, EMP.pelo, "empElegir", "pelo")}</div>
              <div><span class="rotulo">Barba</span>${opciones(C.BARBAS, EMP.barba, "empElegir", "barba")}</div>
              <div><span class="rotulo">Color del pelo</span>${colores(EMP.colorPelo, "empElegir")}</div>
            </div>
            <h2>Tus primeros hábitos</h2>
            <p class="seccion-desc">Empieza con pocos. Luego puedes cambiarlos, quitarlos o crear los tuyos.</p>
            ${R.AREAS.map((ar) => `<div class="tarjeta grupo-sug"><span class="grupo-cab">${sello(ar.id)}<b>${ar.nombre}</b></span>
              ${C.SUGERENCIAS.map((x, i) => x.area !== ar.id ? "" : `<label class="sug"><input type="checkbox" data-cambio="empHabito" data-i="${i}" ${EMP.habitos.has(i) ? "checked" : ""}><span><b>${esc(x.nombre)}</b><small>${frecTexto(x)} · ${R.dif(x.dificultad).nombre.toLowerCase()}</small></span></label>`).join("")}</div>`).join("")}
            <button class="btn primario grande ancho" data-a="empezar">Empezar</button>
          </div>
        </div>`;
    },
    alPintar() { OD.escenario.probar({ fuerza: 0.12, avatar: { complexion: EMP.complexion, pelo: EMP.pelo, barba: EMP.barba, colorPelo: EMP.colorPelo }, puesto: { torso: "cam-gris" } }); },
  };
  Object.assign(OD.acc, {
    empElegir(el) { EMP[el.dataset.campo] = el.dataset.v; OD.app.render(true); },
    empHabito(el) { const i = +el.dataset.i; if (el.checked) EMP.habitos.add(i); else EMP.habitos.delete(i); },
    empezar() {
      const t = Date.now(), hoy = U.dia();
      OD.escenario.probar(null);
      A.cambiar((d) => {
        if (!d.hechos.length && !d.habitos.length) d.desde = hoy;
        d.avatar = { complexion: EMP.complexion, pelo: EMP.pelo, barba: EMP.barba, colorPelo: EMP.colorPelo, puesto: {}, mod: t };
        [...EMP.habitos].sort((a, b) => a - b).forEach((i, k) => {
          const x = C.SUGERENCIAS[i];
          d.habitos.push({ id: U.uid(), nombre: x.nombre, area: x.area, dificultad: x.dificultad, frec: JSON.parse(JSON.stringify(x.frec)), auto: x.auto || null, desde: hoy, orden: t + k, creado: t + k, mod: t });
        });
      }, { subirYa: true });
      location.hash = "#hoy";
      OD.escenario.gesto("celebra");
      setTimeout(() => OD.app.traerApps(), 800);
    },
  });

  // ── Hoy ──
  let diaVisto = null;
  const diaDe = () => (diaVisto && diaVisto <= U.dia() && diaVisto >= U.mas(U.dia(), -6) ? diaVisto : U.dia());
  function filaHabito(h, d, r) {
    const auto = autoHecho(h, d), si = auto || hecho(h.id, d), k = R.dif(h.dificultad);
    const racha = r.rachas[h.id] || 0, semana = h.frec.tipo === "semana" ? enSemana(h, d) : 0;
    const extra = h.frec.tipo === "semana" ? `${semana} de ${h.frec.veces} esta semana` : frecTexto(h);
    return `<div class="habito ${si ? "hecho" : ""}" style="--c:${R.area(h.area).color}">
      <button class="marcar" data-a="marcar" data-id="${esc(h.id)}" aria-pressed="${si}" aria-label="${si ? "Quitar" : "Marcar"} ${esc(h.nombre)}" ${auto ? "disabled" : ""}>${si ? ico("ok") : ""}</button>
      <button class="habito-texto" data-a="editarHabito" data-id="${esc(h.id)}" aria-label="Editar ${esc(h.nombre)}"><b>${esc(h.nombre)}</b><small>${auto ? "Hecho en Ironrack" : extra} · +${k.xp}</small></button>
      ${racha > 1 ? `<span class="racha" title="Racha">${ico("racha")}${racha}${h.frec.tipo === "semana" ? " sem" : ""}</span>` : ""}
    </div>`;
  }
  OD.vistas.hoy = {
    html(_, r) {
      const d = diaDe(), hoy = U.dia(), lista = vivos(d), f = U.fechaDe(d);
      const tocan = lista.filter((h) => R.toca(h, d)), sueltos = lista.filter((h) => h.frec.tipo === "semana"), otros = lista.filter((h) => h.frec.tipo === "dias" && !R.toca(h, d));
      const n = tocan.filter((h) => hecho(h.id, d) || autoHecho(h, d)).length;
      const semana = [...Array(7)].map((_x, i) => U.mas(hoy, i - 6));
      return `<section class="cabeza"><h1>${d === hoy ? "Hoy" : U.fechaLarga(f).replace(/^./, (c) => c.toUpperCase()).replace(/ de \d{4}$/, "")}</h1>
          <p>${tocan.length ? (n === tocan.length ? "Día redondo: todo hecho." : `Llevas ${n} de ${tocan.length}.`) : "Nada fijo para este día."} ${r.energia < 30 ? "Vas bajo de energía: un par de hábitos fáciles la suben." : ""}</p></section>
        <div class="dos-columnas">
          <div class="pegada">${escena(r, "", `<div class="hud-pie"><button class="hud-boton" data-a="posar">Posar</button><span class="hud-fuerza"><small>Fuerza</small>${barra(r.fuerza, "", "Fuerza")}<b>${Math.round(r.fuerza * 100)}</b></span></div>`)}</div>
          <div>
            <div class="dias" role="group" aria-label="Día">${semana.map((x) => { const i = r.dias[x], lleno = i && i.tocan ? i.hechosTocan / i.tocan : 0;
              return `<button class="dia ${x === d ? "activo" : ""}" data-a="verDia" data-d="${x}" aria-pressed="${x === d}" aria-label="${U.fechaLarga(U.fechaDe(x))}"><small>${DIAS[U.diaSemana(x)]}</small><span style="--p:${(lleno * 100).toFixed(0)}"><b>${+x.slice(8)}</b></span></button>`; }).join("")}</div>
            ${lista.length ? "" : `<div class="tarjeta vacia"><h3>Aún no tienes hábitos</h3><p class="suave">Crea el primero y empieza a ganar experiencia.</p><button class="btn primario" data-a="nuevoHabito">Nuevo hábito</button></div>`}
            ${tocan.length ? `<div class="habitos tarjeta">${tocan.map((h) => filaHabito(h, d, r)).join("")}</div>` : ""}
            ${sueltos.length ? `<h2>Esta semana</h2><div class="habitos tarjeta">${sueltos.map((h) => filaHabito(h, d, r)).join("")}</div>` : ""}
            ${otros.length ? `<details class="otros"><summary>Hoy no tocan (${otros.length})</summary><div class="habitos tarjeta">${otros.map((h) => filaHabito(h, d, r)).join("")}</div></details>` : ""}
            <div class="botones"><button class="btn" data-a="nuevoHabito">Nuevo hábito</button><a class="btn" href="#habitos">Todos los hábitos</a></div>
            <h2>Misiones de la semana</h2>
            <div class="tarjeta misiones">${r.misiones.map(misionFila).join("")}</div>
          </div>
        </div>`;
    },
  };
  const misionFila = (m) => `<div class="mision ${m.hecha ? "hecha" : ""}">${sello(m.area)}<div><b>${esc(m.texto)}</b>${barra(m.llevas / m.meta, R.area(m.area).color, m.texto)}</div>
      <span class="mision-dato">${m.hecha ? ico("ok") : `${m.llevas}/${m.meta}`}<small>+${m.xp} · ${monedas(m.monedas)}</small></span></div>`;

  Object.assign(OD.acc, {
    verDia(el) { diaVisto = el.dataset.d; OD.app.render(true); },
    posar() { const G = ["fuerza", "jarras", "celebra"]; posar.n = ((posar.n || 0) + 1) % G.length; OD.escenario.gesto(G[posar.n], 4000); },
    marcar(el) {
      const id = el.dataset.id, d = diaDe(), h = S.doc.habitos.find((x) => x.id === id), antes = OD.app.estado();
      if (!h) return;
      const clave = id + ":" + d;
      if (hecho(id, d)) { A.borrar("hechos", clave); return; }
      A.anadir("hechos", { id: clave, habito: id, dia: d, dif: h.dificultad, area: h.area });
      if (navigator.vibrate) navigator.vibrate(12);
      const r = OD.app.celebrar(antes);
      if (h.area === "cuerpo" && r.nivel === antes.nivel) OD.escenario.gesto("fuerza", 2200);
    },
  });
  const posar = {};

  // ── Hábitos ──
  function formHabito(h) {
    const x = h || { nombre: "", area: "cuerpo", dificultad: 2, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] }, auto: null };
    const dias = x.frec.tipo === "dias" ? x.frec.dias : [0, 1, 2, 3, 4, 5, 6], veces = x.frec.tipo === "semana" ? x.frec.veces : 3;
    OD.ui.hoja(`<h3>${h ? "Editar hábito" : "Nuevo hábito"}</h3>
      <form class="form" id="f-habito">
        <label>Nombre <input name="nombre" required maxlength="60" value="${esc(x.nombre)}" autocomplete="off" placeholder="Leer 20 minutos"></label>
        <label>Área <select name="area">${R.AREAS.map((a) => `<option value="${a.id}" ${a.id === x.area ? "selected" : ""}>${a.nombre}</option>`).join("")}</select></label>
        <label>Cuánto cuesta <select name="dificultad">${[1, 2, 3].map((n) => `<option value="${n}" ${n === x.dificultad ? "selected" : ""}>${R.dif(n).nombre} (+${R.dif(n).xp} y ${R.dif(n).monedas} monedas)</option>`).join("")}</select></label>
        <label>Cuándo <select name="tipo"><option value="dias" ${x.frec.tipo === "dias" ? "selected" : ""}>Días fijos</option><option value="semana" ${x.frec.tipo === "semana" ? "selected" : ""}>Veces por semana</option></select></label>
        <div class="campo-dias" ${x.frec.tipo === "dias" ? "" : "hidden"}>${DIAS.map((n, i) => `<label class="dia-sel" title="${DIAS_LARGOS[i]}"><input type="checkbox" name="d${i}" ${dias.indexOf(i) >= 0 ? "checked" : ""} aria-label="${DIAS_LARGOS[i]}"><span>${n}</span></label>`).join("")}</div>
        <label class="campo-veces" ${x.frec.tipo === "semana" ? "" : "hidden"}>Veces por semana <input name="veces" type="number" min="1" max="7" value="${veces}"></label>
        <label class="sug"><input type="checkbox" name="auto" ${x.auto === "ironrack" ? "checked" : ""}><span><b>Se marca solo con Ironrack</b><small>El día que terminas un entreno.</small></span></label>
        <p class="error" id="h-error"></p>
        <div class="botones">${h ? '<button type="button" class="btn peligro" data-a="_quitar">Quitar</button>' : '<button type="button" class="btn" data-a="_cerrar">Cancelar</button>'}<button class="btn primario">Guardar</button></div>
      </form>`);
    const f = $("#f-habito");
    OD.acc._cerrar = () => OD.ui.cerrarHoja();
    f.tipo.addEventListener("change", () => { const s = f.tipo.value === "semana"; f.querySelector(".campo-dias").hidden = s; f.querySelector(".campo-veces").hidden = !s; });
    OD.acc._quitar = async () => {
      const usado = S.doc.hechos.some((y) => y.habito === h.id) || (h.auto && S.doc.entrenos.length);
      if (!(await OD.ui.confirmar("¿Quitar «" + h.nombre + "»?", { detalle: usado ? "Deja de salir, pero lo que has ganado con él se queda." : "", si: "Quitar", peligro: true }))) return;
      if (usado) A.cambiarItem("habitos", h.id, (y) => { y.hasta = U.mas(U.dia(), -1); }); else A.borrar("habitos", h.id);
    };
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(), ds = DIAS.map((_n, i) => i).filter((i) => f["d" + i].checked);
      const frec = f.tipo.value === "semana" ? { tipo: "semana", veces: Math.max(1, Math.min(7, Math.round(+f.veces.value || 1))) } : { tipo: "dias", dias: ds };
      if (!nombre) return;
      if (frec.tipo === "dias" && !ds.length) { $("#h-error").textContent = "Elige al menos un día"; return; }
      const datos = { nombre, area: f.area.value, dificultad: +f.dificultad.value, frec, auto: f.auto.checked ? "ironrack" : null };
      OD.ui.cerrarHoja();
      if (h) A.cambiarItem("habitos", h.id, (y) => Object.assign(y, datos));
      else A.anadir("habitos", Object.assign({ id: U.uid(), desde: U.dia(), orden: Date.now() }, datos));
    });
    if (!h && matchMedia("(pointer: fine)").matches) setTimeout(() => f.nombre.focus(), 250);
  }
  let buscado = "";
  OD.vistas.habitos = {
    html(arg, r) {
      const hoy = U.dia(), q = buscado.toLowerCase();
      const lista = vivos(hoy).filter((h) => !q || h.nombre.toLowerCase().indexOf(q) >= 0);
      return `<section class="cabeza"><a class="volver" href="#hoy">‹ Hoy</a><h1>Hábitos</h1><p>Lo que haces a menudo. Toca uno para cambiarlo.</p></section>
        ${R.AREAS.map((a) => { const l = lista.filter((h) => h.area === a.id); return l.length ? `<h2>${a.nombre}</h2><div class="habitos tarjeta">${l.map((h) =>
          `<button class="habito fila-boton" data-a="editarHabito" data-id="${esc(h.id)}" style="--c:${a.color}">${sello(a.id)}<span class="habito-texto"><b>${esc(h.nombre)}</b><small>${frecTexto(h)} · ${R.dif(h.dificultad).nombre.toLowerCase()}${h.auto ? " · con Ironrack" : ""}</small></span>
            <span class="habito-cifras"><b>${r.veces[h.id] || 0}</b><small>veces</small></span><span class="habito-cifras"><b>${r.mejores[h.id] || 0}</b><small>mejor racha</small></span></button>`).join("")}</div>` : ""; }).join("")}
        ${lista.length ? "" : `<div class="tarjeta vacia"><p class="suave">${q ? "Nada con «" + esc(buscado) + "»." : "Aún no hay ninguno."}</p></div>`}
        <div class="botones"><button class="btn primario" data-a="nuevoHabito">Nuevo hábito</button></div>`;
    },
  };
  Object.assign(OD.acc, {
    nuevoHabito: () => formHabito(null),
    editarHabito: (el) => { const h = S.doc.habitos.find((x) => x.id === el.dataset.id); if (h) formHabito(h); },
  });

  // ── Misiones: las de la semana y los objetivos propios ──
  const fuenteTexto = (o) => o.fuente === "entrenos" ? "Entrenos de Ironrack" : o.fuente === "ahorro" ? "Ahorro de Solvento" : String(o.fuente).indexOf("habito:") === 0 ? "Veces de «" + ((S.doc.habitos.find((h) => h.id === o.fuente.slice(7)) || {}).nombre || "un hábito") + "»" : "A mano";
  const cifra = (o, n) => (o.fuente === "ahorro" ? U.euros(n) : U.entero(n) + (o.unidad ? " " + o.unidad : ""));
  OD.vistas.misiones = {
    html(_, r) {
      const abiertos = r.objetivos.filter((o) => !o.hecho), hechos = r.objetivos.filter((o) => o.hecho);
      const quedan = 7 - U.diaSemana(U.dia());
      const tarjeta = (o) => `<button class="objetivo tarjeta ${o.hecho ? "hecho" : ""}" data-a="abrirObjetivo" data-id="${esc(o.id)}">${sello(o.area)}<span class="objetivo-texto"><b>${esc(o.nombre)}</b>
          <small>${esc(fuenteTexto(o))}${o.fecha && !o.hecho ? " · antes del " + U.corta(U.fechaDe(o.fecha)) : ""}</small>${barra(o.parte, R.area(o.area).color, o.nombre)}<small>${cifra(o, Math.min(o.llevas, o.meta))} de ${cifra(o, o.meta)}</small></span>
          <span class="mision-dato">${o.hecho ? ico("ok") : Math.floor(o.parte * 100) + " %"}<small>+${o.xp} · ${monedas(o.monedas)}</small></span></button>`;
      return `<section class="cabeza"><h1>Misiones</h1><p>Tres cada semana, y las tuyas, sin prisa.</p></section>
        <h2>De la semana · ${quedan === 1 ? "acaban hoy" : "quedan " + quedan + " días"}</h2>
        <div class="tarjeta misiones">${r.misiones.map(misionFila).join("")}</div>
        <div class="seccion-cab"><span>Tus objetivos</span></div>
        ${abiertos.map(tarjeta).join("") || '<div class="tarjeta vacia"><p class="suave">Ahorrar para un viaje, correr 10 km, leer 12 libros… Ponle una cifra y Odisea lleva la cuenta.</p></div>'}
        <div class="botones"><button class="btn primario" data-a="nuevoObjetivo">Nuevo objetivo</button></div>
        ${hechos.length ? `<h2>Cumplidos</h2>${hechos.map(tarjeta).join("")}` : ""}`;
    },
  };
  function formObjetivo(o) {
    const x = o || { nombre: "", area: "mente", meta: 10, unidad: "", fuente: "manual", tamano: 2, fecha: "" };
    const hs = vivos(U.dia());
    OD.ui.hoja(`<h3>${o ? "Editar objetivo" : "Nuevo objetivo"}</h3><form class="form" id="f-obj">
      <label>Nombre <input name="nombre" required maxlength="70" value="${esc(x.nombre)}" autocomplete="off" placeholder="Leer 12 libros"></label>
      <label>Área <select name="area">${R.AREAS.map((a) => `<option value="${a.id}" ${a.id === x.area ? "selected" : ""}>${a.nombre}</option>`).join("")}</select></label>
      <label>Cómo se cuenta <select name="fuente"><option value="manual">A mano: lo sumo yo</option><option value="entrenos" ${x.fuente === "entrenos" ? "selected" : ""}>Entrenos de Ironrack</option><option value="ahorro" ${x.fuente === "ahorro" ? "selected" : ""}>Euros ahorrados (Solvento)</option>
        ${hs.map((h) => `<option value="habito:${esc(h.id)}" ${x.fuente === "habito:" + h.id ? "selected" : ""}>Veces de «${esc(h.nombre)}»</option>`).join("")}</select></label>
      <label>Meta <input name="meta" type="text" inputmode="decimal" required value="${esc(String(x.meta).replace(".", ","))}"></label>
      <label>Unidad (opcional) <input name="unidad" maxlength="12" value="${esc(x.unidad || "")}" placeholder="libros"></label>
      <label>Tamaño <select name="tamano">${[1, 2, 3].map((n) => `<option value="${n}" ${n === x.tamano ? "selected" : ""}>${R.TAMANOS[n].nombre} (+${R.TAMANOS[n].xp} y ${R.TAMANOS[n].monedas} monedas)</option>`).join("")}</select></label>
      <label>Antes de (opcional) <input name="fecha" type="date" value="${esc(x.fecha || "")}"></label>
      <p class="error" id="o-error"></p>
      <div class="botones">${o ? '<button type="button" class="btn peligro" data-a="_quitar">Quitar</button>' : '<button type="button" class="btn" data-a="_cerrar">Cancelar</button>'}<button class="btn primario">Guardar</button></div></form>`);
    const f = $("#f-obj");
    OD.acc._cerrar = () => OD.ui.cerrarHoja();
    OD.acc._quitar = async () => { if (await OD.ui.confirmar("¿Quitar «" + o.nombre + "»?", { si: "Quitar", peligro: true })) A.borrar("objetivos", o.id); };
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const meta = U.num(f.meta.value);
      if (!(meta > 0)) { $("#o-error").textContent = "La meta tiene que ser un número mayor que cero"; return; }
      const datos = { nombre: f.nombre.value.trim(), area: f.area.value, fuente: f.fuente.value, meta, unidad: f.unidad.value.trim(), tamano: +f.tamano.value, fecha: f.fecha.value || "" };
      OD.ui.cerrarHoja();
      if (o) A.cambiarItem("objetivos", o.id, (y) => Object.assign(y, datos));
      else A.anadir("objetivos", Object.assign({ id: U.uid(), desde: U.dia(), avance: 0 }, datos));
    });
  }
  Object.assign(OD.acc, {
    nuevoObjetivo: () => formObjetivo(null),
    abrirObjetivo(el) {
      const r = OD.app.estado(), o = r.objetivos.find((x) => x.id === el.dataset.id);
      if (!o) return;
      if (o.hecho) { OD.ui.hoja(`<h3>${esc(o.nombre)}</h3><p class="suave">Cumplido. +${o.xp} de experiencia y ${o.monedas} monedas.</p><div class="botones"><button class="btn primario" data-a="_cerrar">Cerrar</button></div>`); OD.acc._cerrar = () => OD.ui.cerrarHoja(); return; }
      if (o.fuente !== "manual") { formObjetivo(S.doc.objetivos.find((x) => x.id === o.id)); return; }
      OD.ui.hoja(`<h3>${esc(o.nombre)}</h3><p class="suave">Llevas ${cifra(o, o.llevas)} de ${cifra(o, o.meta)}.</p>
        <form class="form" id="f-avance"><label>Sumar <input name="n" type="text" inputmode="decimal" value="1" autocomplete="off"></label>
        <div class="botones"><button type="button" class="btn" data-a="_editar">Editar</button><button class="btn primario">Sumar</button></div></form>`);
      OD.acc._editar = () => formObjetivo(S.doc.objetivos.find((x) => x.id === o.id));
      $("#f-avance").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const n = U.num(ev.target.n.value);
        if (n == null) return;
        OD.ui.cerrarHoja();
        const antes = OD.app.estado();
        A.cambiarItem("objetivos", o.id, (y) => { y.avance = Math.max(0, (+y.avance || 0) + n); });
        OD.app.celebrar(antes);
      });
    },
  });
  // Un objetivo cumplido se queda cumplido, aunque después baje la cuenta
  function sellarObjetivos(r) {
    const faltan = r.objetivos.filter((o) => o.hecho && !o.logrado);
    if (faltan.length) setTimeout(() => A.cambiar((d) => faltan.forEach((o) => { const y = d.objetivos.find((x) => x.id === o.id); if (y && !y.logrado) { y.logrado = U.dia(); y.mod = Date.now(); } }), { render: false }), 0);
  }
  OD.vistas.misiones.alPintar = sellarObjetivos;
  OD.vistas.hoy.alPintar = sellarObjetivos;

  // ── Tienda y armario ──
  let hueco = "torso", mirando = null;
  const tengo = (id) => { const x = C.cosa(id); return x && (x.precio === 0 || S.doc.compras.some((c) => c.cosa === id)); };
  const DEFECTO = { torso: "cam-gris", piernas: "pan-chandal", pies: "zap-viejas", lugar: "barrio" };
  const puesto = (h) => (S.doc.avatar.puesto || {})[h] || DEFECTO[h] || null;
  const COLOR = (x) => x.hueco === "lugar" ? "" : (x.def && x.def.color) || "#c9ccd2";
  const mini = (x) => x.hueco === "lugar" ? `<span class="mini lugar" style='background-image:${OD.lugares.fondo(x.def)}'></span>`
    : `<span class="mini" style="--c:${COLOR(x)};--c2:${(x.def && (x.def.color2 || x.def.color)) || COLOR(x)}">${dibujo(x)}</span>`;
  const DIB = {
    torso: '<path d="M9 3 4 6l1.5 5 2.5-1v11h8V10l2.5 1L20 6l-5-3a3 3 0 0 1-6 0Z"/>', encima: '<path d="M9 3 4 6 3 17h3.5v4h11v-4H21L20 6l-5-3-3 4-3-4ZM12 7v14"/>', piernas: '<path d="M7 3h10l1.5 18h-5L12 9l-1.5 12h-5L7 3Z"/>',
    pies: '<path d="M3 17V9l4 1 3 3 7 1.5c2.5.5 4 1.5 4 3.5H3Z"/><path d="M3 20h18"/>', ojos: '<path d="M3 9h18M4 9c0 5 1.5 6.5 4 6.5S11.5 14 11.5 9M12.5 9c0 5 1 6.5 3.5 6.5S20 14 20 9"/>',
    cabeza: '<path d="M4 14a8 8 0 0 1 16 0M4 14h9c4 0 7 .5 9 2.5H4V14Z"/>', cuello: '<path d="M5 3c0 9 3 14 7 14s7-5 7-14"/><circle cx="12" cy="19" r="2"/>', muneca: '<rect x="7" y="7" width="10" height="10" rx="5"/><path d="M9 7 9.5 2.5h5L15 7M9 17l.5 4.5h5L15 17M12 10v2.5l1.5 1"/>',
    objeto: '<path d="M3 15v-3l3-1 2.5-4h7l3 4 2.5 1v3H3Z"/><circle cx="7.5" cy="16" r="2"/><circle cx="16.5" cy="16" r="2"/>',
  };
  const dibujo = (x) => `<svg viewBox="0 0 24 24" aria-hidden="true">${x.hueco === "objeto" && x.def.tipo !== "coche" ? '<path d="M12 3 4 7v10l8 4 8-4V7l-8-4ZM4 7l8 4 8-4M12 11v10"/>' : DIB[x.hueco]}</svg>`;
  const pestanas = () => `<div class="chips desliza" role="tablist">${C.HUECOS.map((h) => `<button class="chip ${h.id === hueco ? "activo" : ""}" data-a="verHueco" data-h="${h.id}" role="tab" aria-selected="${h.id === hueco}">${h.nombre}</button>`).join("")}</div>`;

  OD.vistas.tienda = {
    html(_, r) {
      const lista = C.COSAS.filter((x) => x.hueco === hueco && x.precio > 0);
      const m = mirando && C.cosa(mirando);
      const caja = m ? (() => {
        const falta = m.precio - r.monedas;
        return `<div class="probador"><span><b>${esc(m.nombre)}</b><small>${tengo(m.id) ? "Ya es tuyo" : r.nivel < m.nivel ? "Desde el nivel " + m.nivel : falta > 0 ? "Te faltan " + U.entero(falta) + " monedas" : "Te quedan " + U.entero(r.monedas - m.precio)}</small></span>
          ${tengo(m.id) ? `<button class="btn" data-a="ponerse" data-id="${m.id}">Ponérmelo</button>` : `<button class="btn primario" data-a="comprar" data-id="${m.id}" ${r.nivel < m.nivel || falta > 0 ? "disabled" : ""}>Comprar · ${U.entero(m.precio)}</button>`}</div>`;
      })() : "";
      return `<section class="cabeza"><h1>Tienda</h1><p>Toca algo para probártelo. Se compra con las monedas que ganas.</p></section>
        <div class="dos-columnas">
          <div class="pegada">${escena(r, "", caja)}</div>
          <div>${pestanas()}
            <div class="rejilla-cosas">${lista.map((x) => { const t = tengo(x.id), no = r.nivel < x.nivel;
              return `<button class="cosa ${mirando === x.id ? "activa" : ""} ${t ? "tuya" : ""} ${no ? "cerrada" : ""}" data-a="probar" data-id="${x.id}" aria-pressed="${mirando === x.id}">${mini(x)}<b>${esc(x.nombre)}</b>
                <small>${t ? "Tuyo" : no ? ico("candado") + "Nivel " + x.nivel : monedas(x.precio)}</small></button>`; }).join("")}</div>
            <div class="seccion-cab"><span>Tus caprichos de verdad</span></div>
            <p class="seccion-desc">Premios fuera del juego, al precio que tú decidas: una cena, un videojuego, una tarde libre.</p>
            <div class="tarjeta caprichos">${S.doc.caprichos.map((p) => `<div class="capricho"><button class="habito-texto" data-a="editarCapricho" data-id="${esc(p.id)}"><b>${esc(p.nombre)}</b><small>${(() => { const n = S.doc.canjes.filter((c) => c.capricho === p.id).length; return n ? "Canjeado " + n + (n === 1 ? " vez" : " veces") : "Sin canjear"; })()}</small></button>
              <button class="btn" data-a="canjear" data-id="${esc(p.id)}" ${r.monedas < p.precio ? "disabled" : ""}>${monedas(p.precio)}</button></div>`).join("") || '<p class="vacio">Aún no hay ninguno.</p>'}</div>
            <div class="botones"><button class="btn" data-a="nuevoCapricho">Nuevo capricho</button></div>
          </div></div>`;
    },
    alPintar() { const m = mirando && C.cosa(mirando); OD.escenario.probar(m ? { puesto: { [m.hueco]: m.id } } : null); },
  };
  OD.vistas.armario = {
    html(_, r) {
      const lista = C.COSAS.filter((x) => x.hueco === hueco && tengo(x.id)), a = S.doc.avatar;
      const quitable = ["encima", "ojos", "cabeza", "cuello", "muneca", "objeto"].indexOf(hueco) >= 0;
      return `<section class="cabeza"><h1>Armario</h1><p>Lo que tienes y cómo eres.</p></section>
        <div class="dos-columnas">
          <div class="pegada">${escena(r)}</div>
          <div>${pestanas()}
            <div class="rejilla-cosas">${quitable ? `<button class="cosa ${puesto(hueco) ? "" : "activa"}" data-a="quitarse" data-h="${hueco}" aria-pressed="${!puesto(hueco)}"><span class="mini nada"></span><b>Nada</b><small>&nbsp;</small></button>` : ""}
              ${lista.map((x) => `<button class="cosa ${puesto(hueco) === x.id ? "activa" : ""}" data-a="ponerse" data-id="${x.id}" aria-pressed="${puesto(hueco) === x.id}">${mini(x)}<b>${esc(x.nombre)}</b><small>${puesto(hueco) === x.id ? "Puesto" : "Tuyo"}</small></button>`).join("")}</div>
            ${!lista.length ? '<p class="nota">Aún no tienes nada de esto. Mira en la Tienda.</p>' : ""}
            <h2>Tu aspecto</h2>
            <div class="tarjeta pila">
              <div><span class="rotulo">Pelo</span>${opciones(C.PELOS, a.pelo, "aspecto", "pelo")}</div>
              <div><span class="rotulo">Barba</span>${opciones(C.BARBAS, a.barba || "", "aspecto", "barba")}</div>
              <div><span class="rotulo">Color del pelo</span>${colores(a.colorPelo, "aspecto")}</div>
            </div>
            <p class="nota">El cuerpo no se elige: es lo que entrenas. El pelo y la barba son gratis.</p>
          </div></div>`;
    },
    alPintar() { OD.escenario.probar(null); },
  };
  Object.assign(OD.acc, {
    verHueco(el) { hueco = el.dataset.h; mirando = null; OD.app.render(true); },
    probar(el) { mirando = mirando === el.dataset.id ? null : el.dataset.id; OD.app.render(true); },
    comprar(el) {
      const x = C.cosa(el.dataset.id), r = OD.app.estado();
      if (!x || tengo(x.id) || r.nivel < x.nivel || r.monedas < x.precio) return;
      mirando = null;
      A.cambiar((d) => {
        const t = Date.now();
        d.compras.push({ id: "c:" + x.id, cosa: x.id, precio: x.precio, dia: U.dia(), creado: t, mod: t });
        d.avatar.puesto = Object.assign({}, d.avatar.puesto, { [x.hueco]: x.id }); d.avatar.mod = t;
      });
      OD.ui.aviso(x.nombre + ": ya es tuyo", "var(--ok)");
      OD.escenario.gesto("celebra");
    },
    ponerse(el) { const x = C.cosa(el.dataset.id); if (!x || !tengo(x.id)) return; mirando = null; A.cambiarAvatar((a) => { a.puesto = Object.assign({}, a.puesto, { [x.hueco]: x.id }); }); },
    quitarse(el) { A.cambiarAvatar((a) => { a.puesto = Object.assign({}, a.puesto); delete a.puesto[el.dataset.h]; }); },
    aspecto(el) { A.cambiarAvatar((a) => { a[el.dataset.campo] = el.dataset.v; }); },
    nuevoCapricho: () => formCapricho(null),
    editarCapricho: (el) => formCapricho(S.doc.caprichos.find((x) => x.id === el.dataset.id)),
    async canjear(el) {
      const p = S.doc.caprichos.find((x) => x.id === el.dataset.id), r = OD.app.estado();
      if (!p || r.monedas < p.precio) return;
      if (!(await OD.ui.confirmar("¿Canjear «" + p.nombre + "»?", { detalle: "Cuesta " + U.entero(p.precio) + " monedas. Te quedarán " + U.entero(r.monedas - p.precio) + ".", si: "Canjear" }))) return;
      A.anadir("canjes", { id: U.uid(), capricho: p.id, nombre: p.nombre, precio: p.precio, dia: U.dia() });
      OD.ui.aviso("Disfrútalo: " + p.nombre, "var(--ok)");
    },
  });
  function formCapricho(p) {
    OD.ui.hoja(`<h3>${p ? "Editar capricho" : "Nuevo capricho"}</h3><form class="form" id="f-cap">
      <label>Nombre <input name="nombre" required maxlength="60" value="${esc(p ? p.nombre : "")}" autocomplete="off" placeholder="Cena fuera"></label>
      <label>Precio en monedas <input name="precio" type="text" inputmode="numeric" required value="${p ? p.precio : 200}"></label>
      <p class="nota">Con cinco hábitos al día se ganan unas 50 monedas.</p>
      <div class="botones">${p ? '<button type="button" class="btn peligro" data-a="_quitar">Quitar</button>' : '<button type="button" class="btn" data-a="_cerrar">Cancelar</button>'}<button class="btn primario">Guardar</button></div></form>`);
    OD.acc._cerrar = () => OD.ui.cerrarHoja();
    OD.acc._quitar = () => { OD.ui.cerrarHoja(); A.borrar("caprichos", p.id); };
    $("#f-cap").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const f = ev.target, nombre = f.nombre.value.trim(), precio = Math.round(U.num(f.precio.value) || 0);
      if (!nombre || precio < 1) return;
      OD.ui.cerrarHoja();
      if (p) A.cambiarItem("caprichos", p.id, (y) => Object.assign(y, { nombre, precio })); else A.anadir("caprichos", { id: U.uid(), nombre, precio });
    });
  }

  // ── Progreso ──
  OD.vistas.progreso = {
    html(_, r) {
      const hoy = U.dia(), ult = r.historia.slice(-90);
      const serie = (k, m = 1) => ult.map((x) => ({ x: U.fechaDe(x.d).getTime(), y: x[k] * m }));
      const ini = U.mas(U.semanaDe(hoy), -7 * 15), mapa = [];
      for (let i = 0; i < 16 * 7; i++) { const d = U.mas(ini, i), v = r.dias[d]; mapa.push(d > hoy ? '<i class="f"></i>' : `<i style="--n:${v ? Math.min(1, v.xp / 90).toFixed(2) : 0}" title="${U.fecha(U.fechaDe(d))}: ${v ? v.xp : 0}"></i>`); }
      const stat = (n, t, s) => `<div class="stat"><span>${t}</span><b>${n}</b>${s ? `<small>${s}</small>` : ""}</div>`;
      return `<section class="cabeza"><h1>Progreso</h1><p>Desde el ${U.fechaLarga(U.fechaDe(S.doc.desde))}.</p></section>
        <div class="stats">${stat(U.entero(r.xp), "Experiencia", "nivel " + r.nivel)}${stat(r.total, "Hábitos hechos", r.perfectos + " días redondos")}${stat(r.mejorRacha, "Mejor racha", "")}${stat(U.entero(r.ganadas), "Monedas ganadas", "")}</div>
        <h2>Atributos</h2>
        <div class="tarjeta atributos">${R.AREAS.map((a) => { const n = r.nivelArea[a.id]; return `<div class="atributo">${sello(a.id)}<span><b>${a.atributo}</b><small>${a.nombre} · ${U.entero(r.areas[a.id])} de experiencia</small></span>${barra(n.parte, a.color, a.atributo)}<b class="atributo-n">${n.nivel}</b></div>`; }).join("")}</div>
        <h2>Las últimas 16 semanas</h2>
        <div class="tarjeta"><div class="mapa" role="img" aria-label="Experiencia de cada día">${mapa.join("")}</div></div>
        <h2>Forma</h2><div class="tarjeta">${OD.ui.grafica(serie("fuerza", 100), { unidad: "fuerza" })}<p class="nota">${r.parado > 4 ? "Llevas " + r.parado + " días sin entrenar: la forma está bajando." : "Se mantiene mientras no pasen más de cuatro días parado."}</p></div>
        <h2>Energía</h2><div class="tarjeta">${OD.ui.grafica(serie("energia"), { unidad: "energía" })}</div>
        ${r.premiosMes.length ? `<h2>Meses de ahorro</h2><div class="tarjeta filas">${r.premiosMes.slice().reverse().map((m) => `<div class="fila"><div class="fila-texto"><b>${U.mes(U.fechaDe(m.id + "-01"))}</b><span>${U.euros(m.ahorro)} · ${Math.round(m.tasa * 100)} % de lo que entró</span></div><div class="fila-control"><span class="suave">+${m.xp} · ${monedas(m.monedas)}</span></div></div>`).join("")}</div>` : ""}
        <h2>Logros · ${r.logros.filter((l) => l.hecho).length} de ${r.logros.length}</h2>
        <div class="logros">${r.logros.map((l) => `<div class="tarjeta logro ${l.hecho ? "hecho" : ""}"><span class="medalla">${l.hecho ? ico("ok") : ico("candado")}</span><b>${esc(l.nombre)}</b><small>${esc(l.texto)}</small>${l.hecho ? "" : barra(l.llevas / l.meta, "", l.nombre)}</div>`).join("")}</div>`;
    },
  };

  OD.vistas.alCambiar = () => { mirando = null; buscado = ""; if (!S.doc || S.doc.avatar.mod) OD.escenario.probar(null); };
  OD.vistas.buscar = (t) => { buscado = t; if (location.hash !== "#habitos") { history.replaceState(null, "", "#habitos"); } OD.app.render(true); };
})();
