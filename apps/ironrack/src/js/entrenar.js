/*
 * Ironrack — Entrenar: preparar una sesión (vacía, desde una rutina o repitiendo
 * una anterior) y apuntar series mientras se entrena.
 *
 * Primero se prepara, sin reloj: los ejercicios, sus series, las repeticiones
 * que se buscan y el descanso de cada uno (actual.preparando). El reloj arranca
 * al pulsar Empezar. Los kilos no se piden al preparar: al entrenar salen los
 * de la última vez.
 *
 * La sesión en curso vive en doc.actual y se guarda con cada cambio, así que
 * cerrar la app a mitad de entreno no pierde nada. Al terminar pasa a
 * doc.sesiones solo con las series marcadas como hechas.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});
  const U = IR.u, A = IR.almacen, esc = U.esc;
  const S = A.S;

  // ── Crear la sesión ──
  const serieVacia = (obj) => ({ kg: null, reps: null, hecha: false, tipo: "normal", obj: obj || null });

  function nombreDelDia() {
    const h = new Date().getHours();
    return h < 12 ? "Entreno de mañana" : h < 20 ? "Entreno de tarde" : "Entreno de noche";
  }

  // Los descansos que se pueden elegir, en segundos
  const DESCANSOS = [45, 60, 90, 120, 150, 180, 240, 300];
  const textoDescanso = (seg) => (seg < 60 ? seg + " s" : (seg % 60 ? Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0") : seg / 60) + " min");
  // El de la última vez en ese ejercicio; si no, el de Ajustes
  function descansoDe(ejId) {
    for (const ses of S.doc.sesiones) {
      const e = ses.ejercicios.find((x) => x.ej === ejId && x.descanso);
      if (e) return e.descanso;
    }
    return S.doc.ajustes.descanso || 90;
  }
  const descansoEj = (ej) => ej.descanso || S.doc.ajustes.descanso || 90;
  // Qué se cuenta en cada serie: repeticiones o, en un isométrico, segundos
  const tipoEj = (ej) => IR.bib.tipo(ej.ej);
  const campo = (ej) => (tipoEj(ej) === "iso" ? "seg" : "reps");
  const valorDe = (s, c) => (c === "seg" ? IR.bib.seg(s) : s.reps);
  // ¿Asistencia (los kilos restan)? Lo elegido; si no, lo de la última vez
  const asistDe = (ej) => (ej.asistencia != null ? !!ej.asistencia : U.efectivas(IR.analisis.previo(ej.ej)).some((s) => s.kg < 0));
  // Lo que se busca en un ejercicio: las repeticiones del plan de su primera serie
  // (o los segundos, en un isométrico)
  const repsObjetivo = (ej) => { const c = campo(ej), s = ej.series.find((x) => x.tipo !== "cal" && x.obj && x.obj[c] != null); return s ? s.obj[c] : null; };
  const nuevoEj = (id, n, objetivo) => {
    const c = IR.bib.tipo(id) === "iso" ? "seg" : "reps";
    return { uid: U.uid(), ej: id, descanso: descansoDe(id),
      series: Array.from({ length: n }, () => serieVacia(objetivo != null ? { [c]: objetivo } : null)) };
  };

  // Preparar: la sesión existe, pero sin reloj
  async function empezar({ nombre, rutina = null, ejercicios = [] }) {
    if (S.doc.actual) {
      const ok = await IR.ui.confirmar("Ya tienes un entreno en curso", { detalle: "Termínalo o descártalo antes de empezar otro.", si: "Ir al entreno", no: "Cerrar" });
      if (ok) location.hash = "#entrenar";
      return;
    }
    const actual = { id: U.uid(), nombre: nombre || "", inicio: null, preparando: true, rutina, notas: "", ejercicios };
    A.cambiar((d) => { d.actual = actual; d.actualMod = Date.now(); }, { render: false });
    location.hash = "#entrenar";
    IR.app.render(true);
    window.scrollTo(0, 0);
  }

  // En la rutina, «reps» es el objetivo: repeticiones o, en un isométrico, segundos
  const desdeRutina = (r) => r.ejercicios.map((x) => ({
    uid: U.uid(), ej: x.ej, descanso: x.descanso || descansoDe(x.ej),
    series: Array.from({ length: Math.max(1, x.series || 1) }, () => serieVacia({ kg: x.kg, [IR.bib.tipo(x.ej) === "iso" ? "seg" : "reps"]: x.reps })),
  }));

  const desdeSesion = (ses) => ses.ejercicios.map((e) => ({
    uid: U.uid(), ej: e.ej, descanso: e.descanso || descansoDe(e.ej),
    series: e.series.map((s) => Object.assign(serieVacia(IR.bib.tipo(e.ej) === "iso" ? { kg: s.kg, seg: IR.bib.seg(s) } : { kg: s.kg, reps: s.reps }), { tipo: s.tipo || "normal" })),
  }));

  function empezarRutina(id) {
    const r = S.doc.rutinas.find((x) => x.id === id);
    if (r) empezar({ nombre: r.nombre, rutina: r.id, ejercicios: desdeRutina(r) });
  }
  function repetirSesion(id) {
    const s = S.doc.sesiones.find((x) => x.id === id);
    if (s) empezar({ nombre: s.nombre, rutina: s.rutina || null, ejercicios: desdeSesion(s) });
  }

  // ── Lo que se propone en cada casilla ──
  // Kilos: los de la última vez en esa serie, si no los del plan, si no los de
  // la serie de arriba. Repeticiones: las del plan primero, que es lo que se
  // quiere hacer hoy.
  //
  // La serie «de la última vez» se busca entre las del mismo tipo: la primera
  // efectiva de hoy se compara con la primera efectiva de entonces, no con el
  // calentamiento que la precedía.
  function previaDe(ej, j, previos) {
    const cal = (s) => s.tipo === "cal";
    const esCal = cal(ej.series[j]);
    const k = ej.series.slice(0, j).filter((s) => cal(s) === esCal).length;
    return previos.filter((s) => cal(s) === esCal)[k];
  }
  function sugerencia(ej, j, previos) {
    const s = ej.series[j], p = previaDe(ej, j, previos) || {}, o = s.obj || {};
    const arriba = j > 0 ? valorO(ej, j - 1, previos) : {};
    const c = campo(ej), pv = p.kg !== undefined || p.reps !== undefined ? valorDe(p, c) : null;
    return {
      kg: p.kg != null ? p.kg : o.kg != null ? o.kg : arriba.kg,
      [c]: o[c] != null ? o[c] : pv != null ? pv : arriba[c],
    };
  }
  function valorO(ej, j, previos) {
    const s = ej.series[j], sug = sugerencia(ej, j, previos), c = campo(ej);
    return { kg: s.kg != null ? s.kg : sug.kg, [c]: s[c] != null ? s[c] : sug[c] };
  }


  // ── Vista ──
  function htmlInicio() {
    const d = S.doc;
    const ultima = d.sesiones[0];
    const estaSemana = d.sesiones.filter((s) => s.inicio >= U.lunes(Date.now())).length;
    const racha = IR.analisis.racha();
    const rutinas = d.rutinas.map((r) => {
      const usadas = d.sesiones.filter((s) => s.rutina === r.id);
      return `<article class="tarjeta">
        <div class="tarjeta-cab"><h3>${esc(r.nombre)}</h3><a class="enlace" href="#rutinas/${esc(r.id)}">Editar</a></div>
        <p class="suave">${r.ejercicios.map((x) => esc(IR.bib.nombre(x.ej))).join(" · ") || "Sin ejercicios"}</p>
        <div class="tarjeta-pie">
          <small class="suave">${usadas.length ? "Última vez: " + U.fecha(usadas[0].inicio) : "Aún sin estrenar"}</small>
          <button class="btn primario" data-a="empezarRutina" data-id="${esc(r.id)}" ${r.ejercicios.length ? "" : "disabled"}>Empezar</button>
        </div></article>`;
    }).join("");

    // Sin token todo funciona, pero solo en este dispositivo: se recuerda aquí,
    // donde se ve, y no en la entrada, que ya pide bastante.
    const sinGitHub = S.token ? "" : `<article class="tarjeta aviso-github">
        <div><b>Tus entrenos están solo en este dispositivo</b>
        <p class="suave">Pega tu token de GitHub en Ajustes para tener una copia cifrada en Ironrack-Data y verlos en tus otros dispositivos.</p></div>
        <a class="btn primario" href="#ajustes">Ajustes</a>
      </article>`;

    return `<section class="cabeza">
        <h1>Entrenar</h1>
        <p class="suave">${esc(U.fechaLarga(Date.now()))}</p>
      </section>
      ${sinGitHub}
      <div class="stats">
        <div class="stat"><b>${estaSemana}</b><span>esta semana</span></div>
        <div class="stat"><b>${racha}</b><span>${racha === 1 ? "semana seguida" : "semanas seguidas"}</span></div>
        <div class="stat"><b>${d.sesiones.length}</b><span>entrenos</span></div>
      </div>
      <div class="botones inicio-botones">
        <button class="btn primario grande" data-a="empezarVacio">Nuevo entreno</button>
        <a class="btn grande" href="#cardio">${IR.cardio.ICONO}Cardio</a>
      </div>
      ${IR.agua.tarjeta(U.dia())}
      <h2>Tus rutinas</h2>
      ${rutinas || `<article class="tarjeta vacia"><p>Guarda tus rutinas (Push, Pull, Pierna…) para empezar con todo ya puesto.</p>
        <button class="btn" data-a="nuevaRutina">Crear rutina</button></article>`}
      ${ultima ? `<h2>Último entreno</h2>
        <article class="tarjeta">
          <a class="tarjeta-cab enlace-tarjeta" href="#historial/${esc(ultima.id)}"><h3>${esc(ultima.nombre)}</h3><small class="suave">${esc(U.fecha(ultima.inicio))}</small></a>
          <p class="suave">${ultima.ejercicios.map((e) => esc(IR.bib.nombre(e.ej))).join(" · ")}</p>
          <div class="tarjeta-pie"><small class="suave">${U.duracion(ultima.fin - ultima.inicio)} · ${U.volumen(U.volSesion(ultima))}</small>
          <button class="btn" data-a="repetirSesion" data-id="${esc(ultima.id)}">Repetir</button></div>
        </article>` : ""}`;
  }

  // El cronómetro de un isométrico: en memoria, de la serie que se está aguantando
  let crono = null;          // { uid, is, inicio, avisado }
  const ICONO_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  const ICONO_PARAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>';

  // Al llegar a los segundos que se buscan, un pitido (y se sigue contando)
  setInterval(() => {
    if (!crono || crono.avisado || !S.doc || !S.doc.actual) return;
    const ej = S.doc.actual.ejercicios.find((e) => e.uid === crono.uid);
    const s = ej && ej.series[crono.is], obj = s && s.obj && s.obj.seg;
    if (obj && Date.now() - crono.inicio >= obj * 1000) {
      crono.avisado = true;
      IR.descanso.pitar();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
  }, 250);

  // «Anterior», corto: 80 × 8, +10 × 8, 8, 45 s, +5 · 45 s
  function antTexto(t, p) {
    if (!p) return "–";
    const lastre = p.kg ? (p.kg > 0 ? "+" : "−") + U.kg(Math.abs(p.kg)) : "";
    if (t === "iso") return (lastre ? lastre + " · " : "") + IR.bib.seg(p) + " s";
    if (t === "corporal") return lastre ? lastre + " × " + p.reps : String(p.reps);
    return `${U.kg(p.kg)} × ${p.reps}`;
  }

  function htmlSerie(ej, ie, j, previos, numero, toca) {
    const s = ej.series[j], t = tipoEj(ej), c = campo(ej);
    const sug = sugerencia(ej, j, previos);
    const p = previaDe(ej, j, previos);
    const cal = s.tipo === "cal";
    // El lastre se escribe sin signo; con asistencia se guarda en negativo
    const kgVer = (v) => (v == null ? null : t === "kg" ? v : Math.abs(v));
    const kgPh = sug.kg != null ? U.kg(kgVer(sug.kg)) : t === "kg" ? "kg" : "0";
    const corriendo = crono && crono.uid === ej.uid && crono.is === j;
    const etiqueta = t === "kg" ? "Kilos" : asistDe(ej) ? "Asistencia en kilos" : "Lastre en kilos";
    let boton;
    if (t === "iso" && !s.hecha && corriendo) boton = `<button class="ok crono-on" data-a="pararCrono" data-ie="${ie}" data-is="${j}" aria-label="Parar y apuntar">${ICONO_PARAR}</button>`;
    else if (t === "iso" && !s.hecha && s.seg == null) boton = `<button class="ok crono" data-a="cronoSerie" data-ie="${ie}" data-is="${j}" aria-label="Empezar a contar">${ICONO_PLAY}</button>`;
    else boton = `<button class="ok" data-a="hecha" data-ie="${ie}" data-is="${j}" aria-label="${s.hecha ? "Desmarcar" : "Marcar hecha"}">✓</button>`;
    const valor = corriendo
      ? `<span class="crono-tiempo" data-reloj="${crono.inicio}" aria-live="off">${U.reloj(Date.now() - crono.inicio)}</span>`
      : `<input class="reps" inputmode="numeric" enterkeyhint="done" data-on="valorSerie" data-ie="${ie}" data-is="${j}" data-campo="${c}"
        value="${s[c] != null ? s[c] : ""}" placeholder="${sug[c] != null ? sug[c] : c === "seg" ? "s" : "reps"}" aria-label="${c === "seg" ? "Segundos" : "Repeticiones"}">`;
    return `<div class="serie ${s.hecha ? "hecha" : ""} ${cal ? "cal" : ""} ${toca ? "toca" : ""} ${corriendo ? "corriendo" : ""}" ${toca ? 'id="serie-toca"' : ""}>
      <button class="n" data-a="menuSerie" data-ie="${ie}" data-is="${j}" aria-label="Opciones de la serie">${cal ? "C" : numero}</button>
      <span class="ant">${antTexto(t, p)}</span>
      <input class="kg" inputmode="decimal" enterkeyhint="next" data-on="valorSerie" data-ie="${ie}" data-is="${j}" data-campo="kg"
        value="${s.kg != null && (t === "kg" || s.kg !== 0 || s.hecha) ? esc(String(kgVer(s.kg)).replace(".", ",")) : ""}" placeholder="${esc(kgPh)}" aria-label="${etiqueta}">
      ${valor}
      ${boton}
    </div>`;
  }

  function htmlEjercicio(ej, ie, sig) {
    const info = IR.bib.ejercicio(ej.ej);
    const previos = IR.analisis.previo(ej.ej);
    let n = 0;
    const filas = ej.series.map((s, j) => htmlSerie(ej, ie, j, previos, s.tipo === "cal" ? 0 : ++n, sig && sig.ie === ie && sig.is === j)).join("");
    return `<article class="ej ${sig && sig.ie === ie ? "en-curso" : ""}" id="ej-${esc(ej.uid)}">
      <header>
        <a class="ej-nombre" href="#progreso/${esc(ej.ej)}">${esc(info.nombre)}</a>
        <button class="chip-descanso" data-a="descansoEj" data-ie="${ie}" aria-label="Descanso: ${textoDescanso(descansoEj(ej))}. Cambiar">${RELOJ}${textoDescanso(descansoEj(ej))}</button>
        <button class="icono" data-a="menuEj" data-ie="${ie}" aria-label="Opciones del ejercicio">⋯</button>
      </header>
      <div class="series">
        <div class="serie cab"><span>Serie</span><span>Anterior</span><span>${tipoEj(ej) === "kg" ? "Kg" : asistDe(ej) ? "Asist." : "Lastre"}</span><span>${campo(ej) === "seg" ? "Seg" : "Reps"}</span><span></span></div>
        ${filas}
      </div>
      <button class="btn fantasma ancho" data-a="masSerie" data-ie="${ie}">+ Añadir serie</button>
    </article>`;
  }

  function meta(a) {
    let hechas = 0, total = 0, vol = 0;
    a.ejercicios.forEach((e) => e.series.forEach((s) => {
      total++;
      if (s.hecha) { hechas++; vol += U.volSeries([s]); }
    }));
    return { hechas, total, vol };
  }
  const textoMeta = (m) => `${m.hechas} de ${m.total} series · ${U.volumen(m.vol)}`;

  const RELOJ = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/></svg>';

  // La serie que toca: la primera sin hacer, de arriba abajo
  function siguiente(a, desde) {
    const lista = [];
    a.ejercicios.forEach((e, ie) => e.series.forEach((s, is) => lista.push({ ie, is, s })));
    const i0 = desde ? lista.findIndex((x) => x.ie === desde.ie && x.is === desde.is) + 1 : 0;
    return lista.slice(i0).find((x) => !x.s.hecha) || lista.find((x) => !x.s.hecha) || null;
  }
  // «Serie 3 de 4 · Press banca», y lo que se propone para ella
  function textoSiguiente(a, x) {
    if (!x) return null;
    const ej = a.ejercicios[x.ie], efectivas = ej.series.filter((s) => s.tipo !== "cal");
    const cal = x.s.tipo === "cal", n = efectivas.indexOf(x.s) + 1;
    const v = valorO(ej, x.is, IR.analisis.previo(ej.ej)), t = tipoEj(ej);
    const peso = t === "kg" ? (v.kg != null && v.reps != null ? U.kg(v.kg) + " kg × " + v.reps : v.reps != null ? v.reps + " reps" : "")
      : t === "iso" ? (v.seg != null ? IR.bib.serieTexto("iso", { kg: v.kg || 0, seg: v.seg }) : "")
      : v.reps != null ? IR.bib.serieTexto("corporal", { kg: v.kg || 0, reps: v.reps }) : "";
    const serie = cal ? "Calentamiento" : "Serie " + n + " de " + efectivas.length;
    return { ej: IR.bib.nombre(ej.ej), serie, donde: serie + " · " + IR.bib.nombre(ej.ej), peso };
  }

  function htmlActual() {
    const a = S.doc.actual;
    if (a.preparando) return htmlPreparar(a);
    const sig = siguiente(a), t = textoSiguiente(a, sig);
    return `<section class="sesion-cab">
        <input class="titulo-sesion" value="${esc(a.nombre)}" data-on="nombreSesion" aria-label="Nombre del entreno" maxlength="60">
        <div class="fila-meta">
          <span class="reloj" data-reloj="${a.inicio}">${U.reloj(Date.now() - a.inicio)}</span>
          <span class="suave" id="meta-actual">${t ? esc(t.donde) : "Todo hecho"}</span>
          <button class="btn primario" data-a="terminar">Terminar</button>
        </div>
        <div id="descanso" class="descanso" hidden></div>
      </section>
      ${a.ejercicios.map((e, ie) => htmlEjercicio(e, ie, sig)).join("") || '<p class="vacio">Añade el primer ejercicio para empezar.</p>'}
      <p class="suave centro pequeno" id="volumen-actual">${textoMeta(meta(a))}</p>
      <button class="btn ancho" data-a="anadirEj">+ Añadir ejercicio</button>
      <button class="btn ancho texto-peligro" data-a="descartar">Descartar entreno</button>`;
  }

  // ── Preparar: ejercicios, series, repeticiones y descanso; sin reloj ──
  function htmlPreparar(a) {
    const total = a.ejercicios.reduce((t, e) => t + e.series.filter((s) => s.tipo !== "cal").length, 0);
    return `<section class="cabeza"><h1>Preparar entreno</h1><p>Elige qué vas a hacer. El reloj empieza cuando pulses Empezar.</p></section>
      <input class="titulo-sesion" value="${esc(a.nombre)}" placeholder="${esc(nombreDelDia())}" data-on="nombreSesion" aria-label="Nombre del entreno" maxlength="60">
      ${a.ejercicios.map((e, i) => {
        const prev = U.efectivas(IR.analisis.previo(e.ej)), ult = prev[prev.length - 1];
        const n = e.series.filter((s) => s.tipo !== "cal").length, reps = repsObjetivo(e), iso = campo(e) === "seg";
        return `<article class="ej editor-ej" id="ej-${esc(e.uid)}">
          <header><span class="ej-nombre">${esc(IR.bib.nombre(e.ej))}</span>
            <span class="acciones-ej">
              <button class="icono" data-a="moverPrep" data-i="${i}" data-d="-1" ${i ? "" : "disabled"} aria-label="Subir">↑</button>
              <button class="icono" data-a="moverPrep" data-i="${i}" data-d="1" ${i < a.ejercicios.length - 1 ? "" : "disabled"} aria-label="Bajar">↓</button>
              <button class="icono" data-a="quitarPrep" data-i="${i}" aria-label="Quitar">✕</button>
            </span></header>
          <div class="objetivos">
            <div class="campo"><span>Series</span>
              <div class="paso">
                <button class="icono" data-a="seriesPrep" data-i="${i}" data-d="-1" ${n > 1 ? "" : "disabled"} aria-label="Menos series">−</button>
                <b>${n}</b>
                <button class="icono" data-a="seriesPrep" data-i="${i}" data-d="1" aria-label="Más series">+</button>
              </div></div>
            <label class="campo"><span>${iso ? "Segundos" : "Reps"}</span><input inputmode="numeric" value="${reps != null ? reps : ""}" placeholder="–" data-on="repsPrep" data-i="${i}" aria-label="${iso ? "Segundos" : "Repeticiones"} de ${esc(IR.bib.nombre(e.ej))}"></label>
            <label class="campo"><span>Descanso</span><select class="selector" data-cambio="descansoPrep" data-i="${i}" aria-label="Descanso de ${esc(IR.bib.nombre(e.ej))}">${DESCANSOS.map((d) =>
              `<option value="${d}" ${d === descansoEj(e) ? "selected" : ""}>${textoDescanso(d)}</option>`).join("")}</select></label>
          </div>
          <p class="suave pequeno-izq">${ult ? "La última vez: " + IR.bib.serieTexto(tipoEj(e), ult) + " · " + U.fecha(IR.analisis.historialDe(e.ej).slice(-1)[0].ses.inicio) : "Primera vez: los kilos, al entrenar."}</p>
        </article>`;
      }).join("") || '<p class="vacio">Añade los ejercicios que vas a hacer.</p>'}
      <button class="btn ancho" data-a="anadirEj">+ Añadir ejercicios</button>
      <button class="btn primario grande ancho" data-a="comenzar" ${a.ejercicios.length ? "" : "disabled"}>Empezar${total ? " · " + total + (total === 1 ? " serie" : " series") : ""}</button>
      <div class="botones">
        ${a.ejercicios.length && !a.rutina ? '<button class="btn" data-a="prepComoRutina">Guardar como rutina</button>' : ""}
        <button class="btn texto-peligro" data-a="descartar">Descartar</button>
      </div>`;
  }

  IR.vistas.entrenar = { html: () => (S.doc.actual ? htmlActual() : htmlInicio()) };


  // Marcar (o desmarcar) una serie hecha. Lo que no se ha escrito se toma de lo
  // propuesto en la casilla.
  function marcar(ie, is) {
    const ej = S.doc.actual.ejercicios[ie], s = ej.series[is], c = campo(ej);
    if (s.hecha) { A.cambiarActual(() => { s.hecha = false; }); return; }
    const v = valorO(ej, is, IR.analisis.previo(ej.ej));
    if (!v[c]) { IR.ui.aviso(c === "seg" ? "Escribe los segundos, o pulsa ▶ para contarlos" : "Escribe las repeticiones"); return; }
    A.cambiarActual(() => {
      s.kg = v.kg != null ? v.kg : 0;
      s[c] = v[c];
      s.hecha = true;
    });
    const a = S.doc.actual, sig = siguiente(a, { ie, is });
    // El descanso es el de este ejercicio; la barra dice lo que viene
    if (s.tipo !== "cal" && sig) IR.descanso.iniciar(descansoEj(ej), textoSiguiente(a, sig));
    else if (!sig) { IR.descanso.parar(); IR.ui.aviso("¡Todo hecho! Pulsa Terminar para guardarlo", "var(--ok)"); }
    // Si lo siguiente es otro ejercicio, se baja hasta él
    if (sig && sig.ie !== ie) {
      const el2 = document.getElementById("ej-" + a.ejercicios[sig.ie].uid);
      if (el2) setTimeout(() => el2.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
    }
  }

  // ── Acciones ──
  const serieDe = (el) => S.doc.actual.ejercicios[+el.dataset.ie].series[+el.dataset.is];

  Object.assign(IR.acc, {
    empezarVacio: () => empezar({}),
    empezarRutina: (el) => empezarRutina(el.dataset.id),
    repetirSesion: (el) => repetirSesion(el.dataset.id),

    nombreSesion(el) {
      A.cambiarActual((a) => { a.nombre = el.value; }, { render: false });
    },

    valorSerie(el) {
      const campo = el.dataset.campo, ej = S.doc.actual.ejercicios[+el.dataset.ie];
      let v = U.num(el.value);
      if (v != null && (campo === "reps" || campo === "seg")) v = Math.max(0, Math.round(v));
      if (v != null && v < 0) v = null;
      // Con asistencia, los kilos restan
      if (v != null && campo === "kg" && tipoEj(ej) !== "kg" && asistDe(ej)) v = -v;
      A.cambiarActual(() => { serieDe(el)[campo] = v; }, { render: false });
      const m = IR.ui.$("#volumen-actual");
      if (m) m.textContent = textoMeta(meta(S.doc.actual));
    },

    hecha(el) { marcar(+el.dataset.ie, +el.dataset.is); },
    // El isométrico: ▶ empieza a contar y ■ para y apunta los segundos
    cronoSerie(el) {
      const ej = S.doc.actual.ejercicios[+el.dataset.ie];
      IR.descanso.desbloquear();
      IR.descanso.parar();
      crono = { uid: ej.uid, is: +el.dataset.is, inicio: Date.now(), avisado: false };
      IR.app.render(true);
    },
    pararCrono(el) {
      if (!crono) return;
      const ie = +el.dataset.ie, is = +el.dataset.is, seg = Math.max(1, Math.round((Date.now() - crono.inicio) / 1000));
      crono = null;
      A.cambiarActual((a) => { a.ejercicios[ie].series[is].seg = seg; }, { render: false });
      marcar(ie, is);
    },

    masSerie(el) {
      const ej = S.doc.actual.ejercicios[+el.dataset.ie];
      const ult = ej.series[ej.series.length - 1];
      const obj = ult ? valorO(ej, ej.series.length - 1, IR.analisis.previo(ej.ej)) : null;
      A.cambiarActual(() => { ej.series.push(serieVacia(obj)); });
    },

    menuSerie(el) {
      const ie = +el.dataset.ie, is = +el.dataset.is;
      const s = serieDe(el);
      IR.ui.menu("Serie", [
        { texto: s.tipo === "cal" ? "Marcar como serie efectiva" : "Marcar como calentamiento",
          fn: () => A.cambiarActual(() => { s.tipo = s.tipo === "cal" ? "normal" : "cal"; }) },
        { texto: "Borrar esta serie", peligro: true,
          fn: () => A.cambiarActual((a) => { a.ejercicios[ie].series.splice(is, 1); }) },
      ]);
    },

    menuEj(el) {
      const ie = +el.dataset.ie;
      const a = S.doc.actual;
      const ej = a.ejercicios[ie];
      const mover = (d) => A.cambiarActual((x) => { const [e] = x.ejercicios.splice(ie, 1); x.ejercicios.splice(ie + d, 0, e); });
      const ops = [{ texto: "Ver progreso", fn: () => { location.hash = "#progreso/" + ej.ej; } }];
      // Peso corporal e isométricos: lastre (suma) o asistencia con goma (resta)
      if (tipoEj(ej) !== "kg") ops.push({ texto: asistDe(ej) ? "Apuntar lastre (kilos que sumas)" : "Apuntar asistencia (goma, kilos que restan)", fn: () => A.cambiarActual(() => {
        ej.asistencia = !asistDe(ej);
        ej.series.forEach((s) => { if (s.kg) s.kg = ej.asistencia ? -Math.abs(s.kg) : Math.abs(s.kg); });
      }) });
      ops.push({ texto: "Descanso: " + textoDescanso(descansoEj(ej)), fn: () => IR.acc.descansoEj(el) });
      if (ie > 0) ops.push({ texto: "Subir", fn: () => mover(-1) });
      if (ie < a.ejercicios.length - 1) ops.push({ texto: "Bajar", fn: () => mover(1) });
      ops.push({ texto: "Cambiar por otro ejercicio", fn: async () => {
        const [id] = await IR.ui.elegirEjercicios({ titulo: "Cambiar por…", multiple: false });
        if (id) A.cambiarActual(() => { ej.ej = id; });
      } });
      ops.push({ texto: "Quitar ejercicio", peligro: true, fn: async () => {
        if (ej.series.some((s) => s.hecha) && !(await IR.ui.confirmar("¿Quitar " + IR.bib.nombre(ej.ej) + "?", { detalle: "Se pierden sus series hechas.", si: "Quitar", peligro: true }))) return;
        A.cambiarActual((x) => { x.ejercicios.splice(ie, 1); });
      } });
      IR.ui.menu(IR.bib.nombre(ej.ej), ops);
    },

    async anadirEj() {
      const ids = await IR.ui.elegirEjercicios();
      if (!ids.length) return;
      const nuevos = ids.map((id) => {
        const prev = U.efectivas(IR.analisis.previo(id)), iso = IR.bib.tipo(id) === "iso";
        const ult = prev[prev.length - 1];
        return nuevoEj(id, Math.max(1, prev.length || 3), ult ? (iso ? IR.bib.seg(ult) : ult.reps) : iso ? 30 : 10);
      });
      A.cambiarActual((a) => { a.ejercicios.push(...nuevos); });
      const ult = document.getElementById("ej-" + nuevos[0].uid);
      if (ult) ult.scrollIntoView({ behavior: "smooth", block: "start" });
    },

    // Preparar
    comenzar() {
      if (!S.doc.actual || !S.doc.actual.ejercicios.length) return;
      IR.descanso.desbloquear();                  // para que luego suene el pitido
      A.cambiarActual((a) => { a.preparando = false; a.inicio = Date.now(); if (!a.nombre.trim()) a.nombre = nombreDelDia(); });
      window.scrollTo(0, 0);
    },
    seriesPrep(el) {
      A.cambiarActual((a) => {
        const e = a.ejercicios[+el.dataset.i], efectivas = e.series.filter((s) => s.tipo !== "cal");
        if (+el.dataset.d > 0) { const u = efectivas[efectivas.length - 1]; e.series.push(serieVacia(u && u.obj ? Object.assign({}, u.obj) : { reps: repsObjetivo(e) })); }
        else if (efectivas.length > 1) e.series.splice(e.series.lastIndexOf(efectivas[efectivas.length - 1]), 1);
      });
    },
    repsPrep(el) {
      let v = U.num(el.value);
      v = v != null && v > 0 ? Math.round(v) : null;
      A.cambiarActual((a) => { const e = a.ejercicios[+el.dataset.i], c = campo(e); e.series.forEach((s) => { if (s.tipo !== "cal") s.obj = Object.assign({}, s.obj, { [c]: v }); }); }, { render: false });
    },
    descansoPrep(el) { A.cambiarActual((a) => { a.ejercicios[+el.dataset.i].descanso = +el.value; }, { render: false }); },
    moverPrep(el) {
      A.cambiarActual((a) => { const i = +el.dataset.i, [e] = a.ejercicios.splice(i, 1); a.ejercicios.splice(i + +el.dataset.d, 0, e); });
    },
    quitarPrep(el) { A.cambiarActual((a) => { a.ejercicios.splice(+el.dataset.i, 1); }); },
    prepComoRutina() {
      const a = S.doc.actual;
      const r = IR.rutinas.crear(a.nombre.trim() || "Nueva rutina", a.ejercicios.map((e) => {
        const ef = e.series.filter((s) => s.tipo !== "cal");
        return { ej: e.ej, series: Math.max(1, ef.length), reps: repsObjetivo(e), kg: null, descanso: descansoEj(e) };
      }), { abrir: false });
      A.cambiarActual((x) => { x.rutina = r.id; });
      IR.ui.aviso("Rutina «" + r.nombre + "» guardada");
    },
    // El descanso de un ejercicio, también a mitad de entreno
    descansoEj(el) {
      const ie = +el.dataset.ie, ej = S.doc.actual.ejercicios[ie];
      IR.ui.menu("Descanso · " + IR.bib.nombre(ej.ej), DESCANSOS.map((d) => ({
        texto: textoDescanso(d) + (d === descansoEj(ej) ? "  ✓" : ""),
        fn: () => A.cambiarActual((a) => { a.ejercicios[ie].descanso = d; }),
      })));
    },

    async descartar() {
      const prep = S.doc.actual && S.doc.actual.preparando;
      if (!(await IR.ui.confirmar("¿Descartar este entreno?", { detalle: prep ? "Se pierde lo que has preparado." : "No se guardará nada de esta sesión.", si: "Descartar", peligro: true }))) return;
      A.cambiar((d) => { d.actual = null; d.actualMod = Date.now(); });
      IR.descanso.parar();
    },

    terminar() {
      const a = S.doc.actual;
      const m = meta(a);
      if (!m.hechas) {
        IR.ui.confirmar("No has marcado ninguna serie", { detalle: "Marca con ✓ las series que hagas. ¿Descartas el entreno?", si: "Descartar", no: "Seguir", peligro: true })
          .then((ok) => { if (ok) { A.cambiar((d) => { d.actual = null; d.actualMod = Date.now(); }); IR.descanso.parar(); } });
        return;
      }
      const sinMarcar = m.total - m.hechas;
      IR.ui.hoja(`<h3>Terminar entreno</h3>
        <div class="stats">
          <div class="stat"><b>${U.duracion(Date.now() - a.inicio)}</b><span>duración</span></div>
          <div class="stat"><b>${m.hechas}</b><span>series</span></div>
          <div class="stat"><b>${U.volumen(m.vol)}</b><span>volumen</span></div>
        </div>
        ${sinMarcar ? `<p class="suave">${sinMarcar === 1 ? "La serie sin marcar no se guarda." : "Las " + sinMarcar + " series sin marcar no se guardan."}</p>` : ""}
        <label class="form">Notas <textarea id="notas-fin" rows="2" placeholder="Cómo te has sentido, molestias…">${esc(a.notas || "")}</textarea></label>
        <div class="botones">
          <button class="btn" data-a="_seguir">Seguir entrenando</button>
          <button class="btn primario" data-a="_guardarSesion">Guardar entreno</button>
        </div>`);
      IR.acc._seguir = () => IR.ui.cerrarHoja();
      IR.acc._guardarSesion = () => guardarSesion(IR.ui.$("#notas-fin").value.trim());
    },
  });

  function guardarSesion(notas) {
    const a = S.doc.actual;
    const ahora = Date.now();
    const ses = {
      id: a.id, nombre: a.nombre.trim() || nombreDelDia(), inicio: a.inicio, fin: ahora, rutina: a.rutina || null, notas,
      ejercicios: a.ejercicios
        .map((e) => ({ ej: e.ej, descanso: descansoEj(e), series: e.series.filter((s) => s.hecha).map((s) => (campo(e) === "seg"
          ? { kg: s.kg || 0, seg: s.seg, tipo: s.tipo === "cal" ? "cal" : "normal" }
          : { kg: s.kg || 0, reps: s.reps, tipo: s.tipo === "cal" ? "cal" : "normal" })) }))
        .filter((e) => e.series.length),
      creado: ahora, mod: ahora,
    };
    const prs = IR.analisis.prsDeSesion(ses);
    A.cambiar((d) => {
      d.sesiones.push(ses);
      d.sesiones.sort((x, y) => y.inicio - x.inicio);
      d.actual = null;
      d.actualMod = ahora;
    }, { subirYa: true });
    IR.descanso.parar();
    IR.ui.hoja(`<h3>¡Entreno guardado! 💪</h3>
      <div class="stats">
        <div class="stat"><b>${U.duracion(ses.fin - ses.inicio)}</b><span>duración</span></div>
        <div class="stat"><b>${U.nSeries(ses)}</b><span>series</span></div>
        <div class="stat"><b>${U.volumen(U.volSesion(ses))}</b><span>volumen</span></div>
      </div>
      ${prs.length ? `<h4>🏆 Récords nuevos</h4><ul class="prs">${prs.map((p) =>
        `<li><b>${esc(p.nombre)}</b><span>${esc(p.tipo)}: ${esc(p.valor)}</span></li>`).join("")}</ul>` : ""}
      <div class="botones">
        ${ses.rutina ? "" : '<button class="btn" data-a="_comoRutina">Guardar como rutina</button>'}
        <button class="btn primario" data-a="_verSesion">Ver resumen</button>
      </div>`);
    IR.acc._verSesion = () => { IR.ui.cerrarHoja(); location.hash = "#historial/" + ses.id; };
    IR.acc._comoRutina = () => { IR.ui.cerrarHoja(); IR.rutinas.desdeSesion(ses); };
  }

  IR.entrenar = { empezar, empezarRutina, repetirSesion, DESCANSOS, textoDescanso, descansoDe };
})();
