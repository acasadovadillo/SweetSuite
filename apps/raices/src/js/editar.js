/*
 * Raíces — Los formularios: personas, parentescos, hechos, uniones,
 * documentos y lugares. Todos son hojas (suben desde abajo en el móvil y son
 * un diálogo en el ordenador), y todo cambio pasa por RZ.almacen.cambiar.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const U = RZ.u, A = RZ.almacen, M = RZ.modelo, F = RZ.fechas, esc = U.esc, $ = RZ.ui.$;
  const S = A.S;
  const I = () => RZ.piezas.I;

  // ── Piezas de formulario ──
  const campo = (etq, html, clase = "") => `<label class="${clase}">${etq}${html}</label>`;
  const texto = (name, valor, extra = "") => `<input name="${name}" value="${esc(valor || "")}" autocomplete="off" ${extra}>`;
  // Una fecha: se escribe como se diría y debajo se ve cómo se ha entendido
  const fecha = (name, etq, valor) => campo(etq, `<input name="${name}" value="${esc(F.mostrar(valor) || "")}" autocomplete="off" placeholder="12/3/1890, hacia 1890, antes de 1900…" data-on="verFecha">
      <small class="fecha-ve" data-ve="${name}">${valor ? "" : "&nbsp;"}</small>`);
  const lugar = (name, etq, valor) => campo(etq, `<input name="${name}" value="${esc(valor || "")}" autocomplete="off" list="rz-lugares" placeholder="Pueblo, provincia, país">`);
  const datalistLugares = () => `<datalist id="rz-lugares">${M.lugaresUsados(S.doc).map((l) => `<option value="${esc(l.nombre)}">`).join("")}</datalist>`;
  const sexo = (valor) => `<fieldset class="segmentado" aria-label="Sexo"><legend>Sexo</legend>${[["h", "Hombre"], ["m", "Mujer"], ["", "No se sabe"]].map(([k, t]) =>
    `<label><input type="radio" name="sexo" value="${k}" ${(valor || "") === k ? "checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>`;
  const leerFecha = (v) => F.leer(v);

  RZ.acc.verFecha = (el) => {
    const ve = el.form && el.form.querySelector(`[data-ve="${el.name}"]`);
    if (!ve) return;
    const v = el.value.trim(), f = leerFecha(v);
    ve.textContent = !v ? "\u00a0" : F.normal(f) ? "Se guarda: " + F.mostrar(f) : "No la entiendo como fecha: se guarda tal cual";
    ve.classList.toggle("dudosa", !!v && !F.normal(f));
  };

  // Abre una hoja con un formulario y llama a «enviar(form)» al guardar
  function formulario(titulo, cuerpo, enviar, { pie = "", boton = "Guardar" } = {}) {
    RZ.ui.hoja(`<h3>${titulo}</h3><form class="form" id="f-rz" novalidate>${cuerpo}
        <p class="error" id="f-error" role="alert"></p>
        <div class="botones">${pie}<span class="hueco-flex"></span><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">${boton}</button></div></form>`);
    RZ.acc._cerrar = () => RZ.ui.cerrarHoja();
    const f = $("#f-rz");
    f.querySelectorAll("[data-on=verFecha]").forEach((i) => RZ.acc.verFecha(i));
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const btn = f.querySelector(".primario");
      btn.disabled = true;
      try {
        await enviar(f);
        RZ.ui.cerrarHoja();
      } catch (e) {
        $("#f-error").textContent = e.message || String(e);
        btn.disabled = false;
      }
    });
    const primero = f.querySelector("input:not([type=hidden]):not([type=radio]):not([type=file]), select, textarea");
    if (primero && window.matchMedia("(pointer: fine)").matches) setTimeout(() => primero.focus(), 60);
    return f;
  }

  // ── Personas ──
  const REL = {
    padre: { titulo: "el padre", sexo: "h" }, madre: { titulo: "la madre", sexo: "m" },
    pareja: { titulo: "una pareja", sexo: "" }, hijo: { titulo: "un hijo o hija", sexo: "" }, hermano: { titulo: "un hermano o hermana", sexo: "" },
  };
  const primerApellido = (p) => (p && p.apellidos || "").trim().split(/\s+/)[0] || "";
  const segundoApellido = (p) => (p && p.apellidos || "").trim().split(/\s+/).slice(1).join(" ");
  // Los apellidos que lo normal es que tenga (como se ponen en España)
  function apellidosSugeridos(rel, de, familiaId) {
    const d = S.doc, p = M.persona(d, de);
    if (!p) return "";
    if (rel === "padre") return primerApellido(p);
    if (rel === "madre") return segundoApellido(p);
    if (rel === "hermano") return p.apellidos || "";
    if (rel === "hijo") {
      const f = familiaId ? M.familia(d, familiaId) : M.familiasComoConyuge(d, de)[0];
      const otro = f ? M.persona(d, M.otro(f, de)) : null;
      const [h, m] = p.sexo === "m" ? [otro, p] : [p, otro];
      return [primerApellido(h), primerApellido(m)].filter(Boolean).join(" ");
    }
    return "";
  }

  function formPersona({ id = null, rel = null, de = null, familia = null, yo = false } = {}) {
    const d = S.doc, p = id ? M.persona(d, id) : null;
    const base = M.persona(d, de);
    const r = rel && REL[rel];
    const titulo = p ? "Editar a " + esc(M.nombreCorto(p)) : r ? `Añadir ${r.titulo} de ${esc(M.nombreCorto(base))}` : yo ? "Empieza por ti" : "Añadir una persona";
    // Al añadir un pariente se puede elegir a alguien que ya está
    const candidatos = r ? d.personas.filter((x) => x.id !== de).sort((a, b) => M.nombre(a).localeCompare(M.nombre(b), "es")) : [];
    const v = p || { nombre: "", apellidos: r ? apellidosSugeridos(rel, de, familia) : "", alias: "", sexo: r ? r.sexo : "", nacimiento: {}, defuncion: {}, fallecida: false, ocupacion: "", notas: "" };
    const familias = rel === "hijo" ? M.familiasComoConyuge(d, de) : [];
    const cuerpo = `${datalistLugares()}
      ${candidatos.length ? campo("¿Quién?", `<select name="existente" class="selector" data-cambio="verExistente"><option value="">Una persona nueva</option>${candidatos.map((x) => `<option value="${esc(x.id)}">${esc(M.nombre(x))}${M.anos(x) ? " (" + esc(M.anos(x)) + ")" : ""}</option>`).join("")}</select>`) : ""}
      ${familias.length > 1 ? campo("Con", `<select name="familia" class="selector">${familias.map((f) => { const o = M.persona(d, M.otro(f, de)); return `<option value="${esc(f.id)}" ${f.id === familia ? "selected" : ""}>${o ? esc(M.nombre(o)) : "Pareja desconocida"}</option>`; }).join("")}</select>`) : ""}
      <div class="campos-nuevos">
        <div class="dos">${campo("Nombre", texto("nombre", v.nombre, 'autocapitalize="words"'))}${campo("Apellidos", texto("apellidos", v.apellidos, 'autocapitalize="words"'))}</div>
        ${campo("Alias", texto("alias", M.alias(v), 'placeholder="Su mote o cómo le llamaban: Lauri, el Chato, la Nena…" autocapitalize="words"'))}
        ${sexo(v.sexo)}
        <div class="dos">${fecha("nac_fecha", "Nacimiento", v.nacimiento.fecha)}${lugar("nac_lugar", "Lugar de nacimiento", v.nacimiento.lugar)}</div>
        <label class="casilla"><input type="checkbox" name="fallecida" data-cambio="verFallecida" ${M.fallecida(v) ? "checked" : ""}> Ha fallecido</label>
        <div class="dos defuncion" ${M.fallecida(v) ? "" : "hidden"}>${fecha("def_fecha", "Defunción", v.defuncion.fecha)}${lugar("def_lugar", "Lugar de defunción", v.defuncion.lugar)}</div>
        ${campo("Oficio", texto("ocupacion", v.ocupacion, 'placeholder="Labrador, maestra, ferroviario…"'))}
        ${campo("Notas", `<textarea name="notas" rows="3" placeholder="Lo que se cuenta de esta persona">${esc(v.notas || "")}</textarea>`)}
        ${p ? "" : campo("Foto", '<input type="file" name="foto" accept="image/*">')}
      </div>`;
    const pie = p ? `<button type="button" class="btn peligro" data-a="borrarPersona" data-id="${esc(p.id)}">Borrar</button>` : "";
    formulario(titulo, cuerpo, async (f) => {
      const existente = f.existente && f.existente.value;
      const datos = {
        nombre: f.nombre.value.trim(), apellidos: f.apellidos.value.trim(), alias: M.alias({ alias: f.alias.value }), sexo: f.sexo.value,
        nacimiento: { fecha: leerFecha(f.nac_fecha.value), lugar: f.nac_lugar.value.trim() },
        fallecida: f.fallecida.checked,
        defuncion: f.fallecida.checked ? { fecha: leerFecha(f.def_fecha.value), lugar: f.def_lugar.value.trim() } : { fecha: "", lugar: "" },
        ocupacion: f.ocupacion.value.trim(), notas: f.notas.value.trim(),
      };
      if (!existente && !datos.nombre && !datos.apellidos) throw new Error("Pon al menos el nombre o los apellidos");
      const archivo = f.foto && f.foto.files && f.foto.files[0];
      const ficha = !existente && archivo ? await RZ.adjuntos.anadir(archivo, { foto: true }) : null;
      let nuevoId = existente || null;
      cambiarSeguro((doc) => {
        if (p) { const x = M.persona(doc, p.id); Object.assign(x, datos); M.tocar(x); return; }
        if (!existente) { const x = M.nuevaPersona(doc, Object.assign(datos, { foto: ficha ? ficha.id : null })); nuevoId = x.id; }
        if (yo || (!doc.ajustes.yo && doc.personas.length === 1)) { doc.ajustes.yo = nuevoId; doc.ajustes.mod = Date.now(); }
        if (r) relacionar(doc, rel, de, nuevoId, f.familia ? f.familia.value : familia);
      });
      RZ.ui.aviso(p ? "Guardado" : existente ? "Parentesco añadido" : "Añadida " + (datos.nombre || datos.apellidos));
      if (!p && !r) location.hash = "#persona/" + nuevoId;
    }, { pie });
  }
  // El parentesco entre «de» y la persona nueva (o elegida)
  function relacionar(doc, rel, de, id, familiaId) {
    if (rel === "padre" || rel === "madre") M.ponerPadre(doc, de, id);
    else if (rel === "pareja") M.ponerPareja(doc, de, id);
    else if (rel === "hijo") M.ponerHijo(doc, de, id, familiaId);
    else if (rel === "hermano") M.ponerHermano(doc, de, id);
  }
  // Probar el parentesco antes de guardar nada: los errores salen en el formulario
  const _cambiar = A.cambiar;
  function cambiarSeguro(fn, opc) {
    const copia = JSON.parse(JSON.stringify(S.doc));
    fn(copia);               // si falla, lanza aquí y no se toca nada
    return _cambiar(fn, opc);
  }

  Object.assign(RZ.acc, {
    nuevaPersona: (el) => formPersona({ yo: el && el.dataset && el.dataset.yo === "1" }),
    editarPersona: (el) => formPersona({ id: el.dataset.id }),
    anadirPariente: (el) => formPersona({ rel: el.dataset.rel, de: el.dataset.de, familia: el.dataset.fam || null }),
    verExistente: (el) => { const c = el.form.querySelector(".campos-nuevos"); if (c) c.hidden = !!el.value; },
    verFallecida: (el) => { const c = el.form.querySelector(".defuncion"); if (c) c.hidden = !el.checked; },
    async borrarPersona(el) {
      const p = M.persona(S.doc, el.dataset.id);
      if (!p) return;
      RZ.ui.cerrarHoja();
      await new Promise((ok) => setTimeout(ok, 220));
      if (!(await RZ.ui.confirmar("¿Borrar a " + M.nombre(p) + "?", { detalle: "Se quita del árbol con sus parentescos. Sus documentos se quedan.", si: "Borrar", peligro: true }))) return;
      if (p.foto) RZ.adjuntos.quitar(p.foto);
      A.cambiar((d) => M.borrarPersona(d, p.id), { render: false });
      location.hash = "#personas";
      RZ.ui.aviso("Borrada");
    },
    async quitarParentesco(el) {
      const d = S.doc, p = M.persona(d, el.dataset.id), o = M.persona(d, el.dataset.otro), t = el.dataset.tipo;
      if (!p || !o) return;
      const que = { padre: `${M.nombreCorto(o)} deja de ser ${o.sexo === "m" ? "madre" : "padre"} de ${M.nombreCorto(p)}`, hijo: `${M.nombreCorto(o)} deja de ser ${o.sexo === "m" ? "hija" : "hijo"} de ${M.nombreCorto(p)}`, hermano: `${M.nombreCorto(o)} deja de ser ${o.sexo === "m" ? "hermana" : "hermano"} de ${M.nombreCorto(p)}` }[t];
      if (!(await RZ.ui.confirmar("¿Quitar este parentesco?", { detalle: que + ". Las dos personas siguen en el árbol.", si: "Quitar", peligro: true }))) return;
      A.cambiar((doc) => {
        if (t === "padre") M.quitarPadre(doc, p.id, o.id);
        else if (t === "hijo") M.quitarHijo(doc, p.id, o.id);
        else if (t === "hermano") M.quitarHermano(doc, p.id, o.id);
      });
    },
    async cambiarFoto(el) {
      const p = M.persona(S.doc, el.dataset.id);
      if (!p) return;
      const elegir = () => {
        const i = document.createElement("input");
        i.type = "file"; i.accept = "image/*";
        i.addEventListener("change", async () => {
          const a = i.files && i.files[0];
          if (!a) return;
          try {
            const ficha = await RZ.adjuntos.anadir(a, { foto: true });
            const vieja = p.foto;
            A.cambiarItem("personas", p.id, (x) => { x.foto = ficha.id; });
            if (vieja) RZ.adjuntos.quitar(vieja);
            RZ.ui.aviso("Foto puesta");
          } catch (e) { RZ.ui.aviso(e.message); }
        });
        i.click();
      };
      if (!p.foto) return elegir();
      RZ.ui.menu("La foto de " + M.nombreCorto(p), [
        { texto: "Cambiar la foto", fn: elegir },
        { texto: "Quitar la foto", peligro: true, fn: () => { const v = p.foto; A.cambiarItem("personas", p.id, (x) => { x.foto = null; }); RZ.adjuntos.quitar(v); } },
      ]);
    },
    menuPersona(el) {
      const d = S.doc, p = M.persona(d, el.dataset.id);
      if (!p) return;
      RZ.ui.menu(M.nombre(p), [
        d.ajustes.yo === p.id ? { texto: "Ya eres tú (dejar de serlo)", fn: () => A.cambiarAjustes((a) => { a.yo = null; }) }
          : { texto: "Esta persona soy yo", fn: () => { A.cambiarAjustes((a) => { a.yo = p.id; }); RZ.ui.aviso("Los parentescos se cuentan ahora desde " + M.nombreCorto(p)); } },
        { texto: "Añadir un documento", fn: () => formDocumento({ persona: p.id }) },
        { texto: "Borrar a " + M.nombreCorto(p), peligro: true, fn: () => RZ.acc.borrarPersona({ dataset: { id: p.id } }) },
      ]);
    },
  });

  // ── Hechos de la vida ──
  function formEvento(pid, evId) {
    const p = M.persona(S.doc, pid);
    if (!p) return;
    const e = evId ? (p.eventos || []).find((x) => x.id === evId) : null;
    const v = e || { tipo: "residencia", fecha: "", lugar: "", nota: "" };
    formulario(e ? "Editar un hecho" : "Añadir un hecho de " + esc(M.nombreCorto(p)), `${datalistLugares()}
        ${campo("Qué", `<select name="tipo" class="selector">${M.TIPOS_EVENTO.map(([k, t]) => `<option value="${k}" ${k === v.tipo ? "selected" : ""}>${t}</option>`).join("")}</select>`)}
        <div class="dos">${fecha("fecha", "Cuándo", v.fecha)}${lugar("lugar", "Dónde", v.lugar)}</div>
        ${campo("Detalle", texto("nota", v.nota, 'placeholder="El oficio, el barco, el colegio…"'))}`,
      async (f) => {
        const datos = { tipo: f.tipo.value, fecha: leerFecha(f.fecha.value), lugar: f.lugar.value.trim(), nota: f.nota.value.trim() };
        A.cambiarItem("personas", pid, (x) => {
          x.eventos = x.eventos || [];
          if (e) Object.assign(x.eventos.find((y) => y.id === e.id), datos);
          else x.eventos.push(Object.assign({ id: U.uid() }, datos));
        });
      }, { pie: e ? '<button type="button" class="btn peligro" data-a="borrarEvento">Borrar</button>' : "" });
    RZ.acc.borrarEvento = () => { A.cambiarItem("personas", pid, (x) => { x.eventos = x.eventos.filter((y) => y.id !== evId); }); RZ.ui.cerrarHoja(); };
  }
  RZ.acc.nuevoEvento = (el) => formEvento(el.dataset.id);
  RZ.acc.editarEvento = (el) => formEvento(el.dataset.id, el.dataset.ev);

  // ── Uniones ──
  RZ.acc.editarFamilia = (el) => {
    const d = S.doc, f = M.familia(d, el.dataset.fam), pid = el.dataset.id;
    if (!f) return;
    const o = M.persona(d, M.otro(f, pid)), p = M.persona(d, pid);
    formulario("La unión de " + esc(M.nombreCorto(p)) + (o ? " y " + esc(M.nombreCorto(o)) : ""), `${datalistLugares()}
        <fieldset class="segmentado" aria-label="Tipo de unión"><legend>Tipo</legend>${[["matrimonio", "Matrimonio"], ["pareja", "Pareja"]].map(([k, t]) => `<label><input type="radio" name="tipo" value="${k}" ${f.tipo === k ? "checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>
        <div class="dos">${fecha("fecha", "Boda o unión", f.fecha)}${lugar("lugar", "Dónde", f.lugar)}</div>
        ${fecha("separacion", "Separación o divorcio", F.normal(f.separacion) ? f.separacion : "")}
        <label class="casilla"><input type="checkbox" name="separados" ${f.separacion ? "checked" : ""}> Se separaron</label>`,
      async (fm) => {
        const sep = leerFecha(fm.separacion.value) || (fm.separados.checked ? "sí" : "");
        A.cambiarItem("familias", f.id, (x) => { x.tipo = fm.tipo.value; x.fecha = leerFecha(fm.fecha.value); x.lugar = fm.lugar.value.trim(); x.separacion = sep; });
      }, { pie: o ? '<button type="button" class="btn peligro" data-a="quitarUnion">Deshacer la unión</button>' : "" });
    RZ.acc.quitarUnion = async () => {
      RZ.ui.cerrarHoja();
      await new Promise((ok) => setTimeout(ok, 220));
      if (!(await RZ.ui.confirmar("¿Deshacer la unión?", { detalle: M.nombreCorto(o) + " deja de ser pareja de " + M.nombreCorto(p) + ". Los hijos siguen siendo de " + M.nombreCorto(p) + ".", si: "Deshacer", peligro: true }))) return;
      A.cambiar((doc) => M.quitarPareja(doc, f.id, o.id));
    };
  };

  // ── Documentos ──
  function formDocumento({ id = null, persona = null } = {}) {
    const d = S.doc, s = id ? d.fuentes.find((x) => x.id === id) : null;
    const v = s || { titulo: "", tipo: "nacimiento", fecha: "", lugar: "", cita: "", notas: "", personas: persona ? [persona] : [], archivo: null };
    const elegidos = new Set(v.personas);
    const adj = v.archivo && RZ.adjuntos.ficha(v.archivo);
    const todos = d.personas.slice().sort((a, b) => M.nombre(a).localeCompare(M.nombre(b), "es"));
    const f = formulario(s ? "Editar el documento" : "Añadir un documento", `${datalistLugares()}
        ${campo("Título", texto("titulo", v.titulo, 'placeholder="Partida de bautismo de Josefa"'))}
        <div class="dos">${campo("Tipo", `<select name="tipo" class="selector">${RZ.piezas.TIPOS_DOC.map(([k, t]) => `<option value="${k}" ${k === v.tipo ? "selected" : ""}>${t}</option>`).join("")}</select>`)}${fecha("fecha", "Fecha", v.fecha)}</div>
        ${lugar("lugar", "Lugar", v.lugar)}
        <div class="campo-personas"><span>Quién sale</span>
          <div class="chips" id="doc-elegidos"></div>
          <select class="selector" data-cambio="docPersona" aria-label="Añadir a alguien"><option value="">Añadir a alguien…</option>${todos.map((p) => `<option value="${esc(p.id)}">${esc(M.nombre(p))}</option>`).join("")}</select>
        </div>
        ${campo("Dónde está el original", texto("cita", v.cita, 'placeholder="Archivo parroquial de…, libro 12, folio 34"'))}
        ${campo("Archivo (foto o PDF)", `${adj ? `<span class="adjunto-actual">${esc(adj.nombre)} · ${esc(RZ.adjuntos.tamano(adj.tam))} <label class="casilla"><input type="checkbox" name="quitarArchivo"> Quitar</label></span>` : ""}<input type="file" name="archivo" accept="image/*,application/pdf">`)}
        ${campo("Notas", `<textarea name="notas" rows="3" placeholder="Qué dice, la transcripción…">${esc(v.notas || "")}</textarea>`)}`,
      async (fm) => {
        const a = fm.archivo.files && fm.archivo.files[0];
        const nueva = a ? await RZ.adjuntos.anadir(a) : null;
        let archivo = v.archivo;
        if ((nueva || (fm.quitarArchivo && fm.quitarArchivo.checked)) && archivo) { RZ.adjuntos.quitar(archivo); archivo = null; }
        if (nueva) archivo = nueva.id;
        const datos = { titulo: fm.titulo.value.trim(), tipo: fm.tipo.value, fecha: leerFecha(fm.fecha.value), lugar: fm.lugar.value.trim(),
          cita: fm.cita.value.trim(), notas: fm.notas.value.trim(), personas: [...elegidos], archivo };
        if (!datos.titulo) datos.titulo = RZ.piezas.tipoDoc(datos.tipo) + (datos.personas[0] ? " de " + M.nombreCorto(M.persona(d, datos.personas[0])) : "");
        if (s) A.cambiarItem("fuentes", s.id, (x) => Object.assign(x, datos));
        else { const n = Object.assign({ id: U.uid() }, datos); A.anadir("fuentes", n, { render: false }); location.hash = "#documento/" + n.id; RZ.app.render(true); }
      }, { pie: s ? '<button type="button" class="btn peligro" data-a="borrarDocumento">Borrar</button>' : "" });
    const pintarElegidos = () => {
      $("#doc-elegidos").innerHTML = [...elegidos].map((pid) => { const p = M.persona(d, pid); return p ? `<button type="button" class="chip activo" data-a="docQuitar" data-id="${esc(pid)}" aria-label="Quitar a ${esc(M.nombre(p))}">${esc(M.nombre(p))} ×</button>` : ""; }).join("") || '<small class="suave">Nadie todavía</small>';
    };
    pintarElegidos();
    RZ.acc.docPersona = (el) => { if (el.value) elegidos.add(el.value); el.value = ""; pintarElegidos(); };
    RZ.acc.docQuitar = (el) => { elegidos.delete(el.dataset.id); pintarElegidos(); };
    RZ.acc.borrarDocumento = async () => {
      RZ.ui.cerrarHoja();
      await new Promise((ok) => setTimeout(ok, 220));
      if (!(await RZ.ui.confirmar("¿Borrar este documento?", { detalle: v.archivo ? "También su archivo." : "", si: "Borrar", peligro: true }))) return;
      if (v.archivo) RZ.adjuntos.quitar(v.archivo);
      A.borrar("fuentes", s.id, { render: false });
      location.hash = "#documentos";
    };
    return f;
  }
  RZ.acc.nuevoDocumento = (el) => formDocumento({ persona: el && el.dataset ? el.dataset.persona || null : null });
  RZ.acc.editarDocumento = (el) => formDocumento({ id: el.dataset.id });

  // ── Lugares ──
  RZ.acc.verLugar = (el) => {
    const d = S.doc, k = el.dataset.k;
    const l = M.lugaresUsados(d).find((x) => M.claveLugar(x.nombre) === k);
    if (!l) return;
    const dato = l.datos;
    const hechos = l.hechos.slice().sort((a, b) => F.orden(a.fecha) - F.orden(b.fecha));
    RZ.ui.hoja(`<h3>${esc(l.nombre)}</h3>
      <form class="form" id="f-lugar">
        <div class="mapa-elegir" id="mapa-elegir"></div>
        <p class="suave pequeno-izq">${dato && dato.lat != null ? "Toca el mapa para moverlo." : "Búscalo o toca el mapa donde está."}</p>
        <div class="buscar-lugar"><input name="q" value="${esc(l.nombre)}" autocomplete="off" aria-label="Buscar el lugar"><button type="button" class="btn" data-a="buscarLugar">Buscar</button></div>
        <div class="resultados" id="lugar-resultados"></div>
        <div class="dos">${campo("Latitud", `<input name="lat" inputmode="decimal" value="${dato && dato.lat != null ? dato.lat : ""}" autocomplete="off">`)}${campo("Longitud", `<input name="lon" inputmode="decimal" value="${dato && dato.lon != null ? dato.lon : ""}" autocomplete="off">`)}</div>
        <p class="nota">Buscar le pregunta el nombre del lugar a OpenStreetMap (nada más). Si prefieres no hacerlo, toca el mapa.</p>
        <p class="error" id="f-error" role="alert"></p>
        <div class="botones"><span class="hueco-flex"></span><button type="button" class="btn" data-a="_cerrar">Cerrar</button><button class="btn primario">Guardar</button></div>
      </form>
      ${hechos.length ? `<h4 class="etiqueta">Lo que pasó aquí</h4><div class="lista">${hechos.map((h) => { const p = M.persona(d, h.quien); return p ? `<a class="persona-fila" href="#persona/${esc(p.id)}">${RZ.arbol.foto(p)}<span class="pf-texto"><b>${esc(M.nombre(p))}</b><small>${esc([h.que, F.mostrar(h.fecha)].filter(Boolean).join(" · "))}</small></span></a>` : ""; }).join("")}</div>` : ""}`);
    RZ.acc._cerrar = () => RZ.ui.cerrarHoja();
    const f = $("#f-lugar");
    const mapa = RZ.mapa.montar($("#mapa-elegir"), [], {
      elegido: dato && dato.lat != null ? { lat: dato.lat, lon: dato.lon } : null,
      alElegir: (p) => { f.lat.value = p.lat; f.lon.value = p.lon; },
    });
    RZ.acc.buscarLugar = async () => {
      const q = f.q.value.trim();
      if (!q) return;
      const caja = $("#lugar-resultados");
      caja.innerHTML = '<p class="suave">Buscando…</p>';
      try {
        const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=es&q=" + encodeURIComponent(q), { headers: { Accept: "application/json" } });
        if (!r.ok) throw new Error("OpenStreetMap respondió " + r.status);
        const xs = await r.json();
        caja.innerHTML = xs.length ? xs.map((x, i) => `<button type="button" class="opcion" data-a="elegirResultado" data-i="${i}">${esc(x.display_name)}</button>`).join("") : '<p class="suave">No lo encuentro. Prueba con la provincia, o toca el mapa.</p>';
        RZ.acc.elegirResultado = (b) => {
          const x = xs[+b.dataset.i];
          f.lat.value = (+x.lat).toFixed(5); f.lon.value = (+x.lon).toFixed(5);
          mapa.ir({ lat: +x.lat, lon: +x.lon });
          caja.innerHTML = "";
        };
      } catch (e) { caja.innerHTML = `<p class="error">No se ha podido buscar: ${esc(e.message)}</p>`; }
    };
    f.q.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); RZ.acc.buscarLugar(); } });
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const lat = U.num(f.lat.value), lon = U.num(f.lon.value);
      if ((lat == null) !== (lon == null) || (lat != null && (Math.abs(lat) > 90 || Math.abs(lon) > 180))) { $("#f-error").textContent = "Revisa la latitud y la longitud"; return; }
      if (dato) A.cambiarItem("lugares", dato.id, (x) => { x.lat = lat; x.lon = lon; });
      else A.anadir("lugares", { id: U.uid(), nombre: l.nombre, lat, lon });
      RZ.ui.cerrarHoja();
      RZ.ui.aviso(lat != null ? "Situado en el mapa" : "Guardado");
    });
  };

  // ── Elegir a una persona (para el árbol) ──
  RZ.acc.elegirPersona = (el) => {
    const d = S.doc, ir = el.dataset.ir || "arbol";
    const todos = d.personas.slice().sort((a, b) => M.nombre(a).localeCompare(M.nombre(b), "es"));
    RZ.ui.hoja(`<h3>Ir a…</h3><label class="rz-buscar">${I().buscar}<input type="search" id="elegir-q" placeholder="Busca por nombre" autocomplete="off" aria-label="Buscar"></label>
      <div class="lista elegir-lista" id="elegir-lista"></div>`);
    const pintar = () => {
      const q = F.sinAcentos($("#elegir-q").value.trim());
      const xs = todos.filter((p) => !q || F.sinAcentos(M.buscable(p)).includes(q)).slice(0, 60);
      $("#elegir-lista").innerHTML = (d.ajustes.yo && !q ? `<button type="button" class="persona-fila" data-a="irPersona" data-id="${esc(d.ajustes.yo)}">${RZ.arbol.foto(M.persona(d, d.ajustes.yo))}<span class="pf-texto"><b>Tú</b><small>${esc(M.nombre(M.persona(d, d.ajustes.yo)))}</small></span></button>` : "") +
        xs.map((p) => `<button type="button" class="persona-fila" data-a="irPersona" data-id="${esc(p.id)}">${RZ.arbol.foto(p)}<span class="pf-texto"><b>${esc(M.nombre(p))}</b><small>${esc(M.anos(p) || "\u00a0")}</small></span></button>`).join("");
      RZ.adjuntos.pintar($("#elegir-lista"));
    };
    $("#elegir-q").addEventListener("input", pintar);
    $("#elegir-q").addEventListener("keydown", (ev) => { if (ev.key === "Enter") { const b = $("#elegir-lista .persona-fila"); if (b) b.click(); } });
    pintar();
    if (window.matchMedia("(pointer: fine)").matches) setTimeout(() => $("#elegir-q").focus(), 60);
    RZ.acc.irPersona = (b) => { RZ.ui.cerrarHoja(); location.hash = "#" + ir + "/" + b.dataset.id; };
  };

  // ── GEDCOM ──
  RZ.acc.importarGedcom = async (el) => {
    const a = el.files && el.files[0];
    if (!a) return;
    try {
      const bytes = new Uint8Array(await a.arrayBuffer());
      let txt;
      try { txt = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch (e) { txt = new TextDecoder("windows-1252").decode(bytes); }
      const r = RZ.gedcom.leer(txt);
      if (!r.personas.length) throw new Error("No hay personas en este archivo");
      const d = S.doc;
      if (!(await RZ.ui.confirmar("¿Importar este árbol?", {
        detalle: `${r.personas.length} personas, ${r.familias.length} familias, ${r.fuentes.length} fuentes y ${r.lugares.length} lugares con coordenadas.` +
          (d.personas.length ? " Se añaden a las que ya tienes (si alguien estaba, saldrá dos veces)." : ""), si: "Importar",
      }))) return;
      A.cambiar((doc) => {
        doc.personas.push(...r.personas); doc.familias.push(...r.familias); doc.fuentes.push(...r.fuentes);
        r.lugares.forEach((l) => { if (!M.lugar(doc, l.nombre)) doc.lugares.push(l); });
      }, { subirYa: true });
      RZ.ui.aviso(r.personas.length + " personas importadas");
      location.hash = "#personas";
    } catch (e) {
      RZ.ui.aviso(e.message || "No se ha podido leer el archivo");
    } finally { el.value = ""; }
  };

  RZ.editar = { formPersona, formDocumento, formEvento, apellidosSugeridos, relacionar, cambiarSeguro };
})();
