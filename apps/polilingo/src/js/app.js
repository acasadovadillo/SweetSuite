/*
 * Polilingo — Arranque, navegación y ajustes.
 *
 * La entrada es la de SweetSuite: Polilingo arranca ya con la cuenta abierta,
 * con el secreto que le da SweetSuite (suite-puente.js).
 *
 * Las vistas se eligen por el hash: #aprender, #tema/<tema>, #repasar,
 * #letras, #palabras, #progreso, #idiomas, #practica/… y #ajustes/<pestaña>.
 * Todo es del idioma elegido (ajustes.idioma); sin ninguno, se pide elegirlo.
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const U = PL.u, A = PL.almacen, esc = U.esc, $ = PL.ui.$;
  const S = A.S;
  const VERSION = "1.0.0";

  // ── Pintar ──
  // Si estás escribiendo en una casilla, no se repinta debajo de ti (te
  // quitaría el foco y el teclado): se espera a que salgas de ella.
  let renderPendiente = false;
  function escribiendo() {
    const a = document.activeElement;
    return a && $("#vista").contains(a) && a.matches("input:not([type=color]), textarea, select");
  }
  function render(forzar) {
    if (!S.doc) return;
    if (!forzar && escribiendo()) { renderPendiente = true; return; }
    renderPendiente = false;
    PL.tema.aplicar(PL.tema.actual());
    const [vista, arg] = location.hash.replace(/^#/, "").split("/");
    const sinIdioma = !PL.estudio.actual() && vista !== "ajustes";
    const v = sinIdioma ? "idiomas" : PL.vistas[vista] ? vista : "aprender";
    $("#vista").innerHTML = PL.vistas[v].html(arg ? decodeURIComponent(arg) : undefined);
    if (PL.vistas[v].alPintar) PL.vistas[v].alPintar(arg ? decodeURIComponent(arg) : undefined);
    document.querySelectorAll("[data-tab]").forEach((a) => a.classList.toggle("activo", a.dataset.tab === (v === "tema" ? "aprender" : v)));
    document.body.className = document.body.className.replace(/\bvista-\S+/g, "").trim();
    document.body.classList.add("vista-" + v);
    document.body.classList.toggle("sin-idioma", sinIdioma);
    // En el móvil las secciones de Ajustes son una fila que se desliza: la
    // elegida, a la vista aunque esté al final.
    const tab = document.querySelector(".aj-tab.activo");
    if (tab && !escritorio()) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    resumenParaSuite();
    // El nombre de la pestaña del alfabeto, según el idioma, y lo que toca hoy
    const L = PL.estudio.actual();
    document.querySelectorAll('[data-tab="letras"] span').forEach((e) => { e.textContent = !L || PL.estudio.tieneAlfabeto(L.id) ? "Alfabeto" : "Sonidos"; });
    const n = L ? PL.estudio.tocan(L.id).length : 0;
    document.querySelectorAll('[data-tab="repasar"] i').forEach((e) => { e.hidden = !n; e.textContent = n > 99 ? "99" : n; });
  }

  // El resumen de la tarjeta de Polilingo en el inicio de SweetSuite
  function resumenParaSuite() {
    if (!PL.suite || !PL.suite.resumen || !S.doc) return;
    const ids = PL.estudio.ORDEN.map((id) => [PL.idiomas[id].nombre, PL.estudio.cuenta(id).aprendidas, PL.estudio.tocan(id).length]).filter((x) => x[1]);
    const n = ids.reduce((s, x) => s + x[1], 0), hoy = ids.reduce((s, x) => s + x[2], 0);
    PL.suite.resumen("polilingo", { lineas: n ? [n + " aprendidas · " + ids.map((x) => x[0]).join(", "), hoy ? hoy + " por repasar hoy" : "Nada por repasar hoy"] : ["Aún sin empezar"] });
  }
  document.addEventListener("focusout", () => {
    if (renderPendiente) setTimeout(() => { if (renderPendiente && !escribiendo()) render(true); }, 50);
  });
  window.addEventListener("hashchange", () => { cerrarLateral(); render(true); window.scrollTo(0, 0); });

  // ── El cajón del móvil: la barra lateral, como en Solvento ──
  function abrirLateral() {
    $("#lateral").classList.add("abierta");
    $("#lateral-velo").hidden = false;
    document.querySelector(".hamburguesa").setAttribute("aria-expanded", "true");
  }
  function cerrarLateral() {
    const l = $("#lateral");
    if (!l || !l.classList.contains("abierta")) return;
    l.classList.remove("abierta");
    $("#lateral-velo").hidden = true;
    document.querySelector(".hamburguesa").setAttribute("aria-expanded", "false");
  }
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") cerrarLateral(); });
  const escritorio = () => window.matchMedia("(min-width: 1024px)").matches;


  // ── Estado de la sincronización ──
  // Un punto de color y una palabra («● Sincronizado»), en el pie de la barra
  // lateral; las palabras son las de Solvento para lo que es lo mismo.
  const ESTADOS = {
    ok: ["ok", "Sincronizado"],
    subiendo: ["subiendo", "Guardando…"],
    pendiente: ["pendiente", "Sin subir"],
    local: ["local", "Sin sincronizar"],
    auth: ["error", "Revisa el token"],
    error: ["error", "Error al sincronizar"],
  };
  function pintarEstado() {
    const [clase, texto] = ESTADOS[S.estado] || ESTADOS.local;
    const l = $("#estado-lateral");
    if (l) { l.className = "estado-texto " + clase; l.innerHTML = `<i></i>${texto}`; l.title = S.error || textoEstado(); }
  }
  function textoEstado() {
    switch (S.estado) {
      case "ok": return "Todo guardado y subido a GitHub, cifrado.";
      case "subiendo": return "Subiendo tus cambios a GitHub…";
      case "pendiente": return A.autoguardado()
        ? "Guardado en este dispositivo. Se subirá a GitHub en cuanto haya conexión."
        : "Guardado en este dispositivo. Súbelo con Guardar, ⌘S o al volver a SweetSuite.";
      case "local": return "Guardado solo en este dispositivo. Pega tu token de GitHub para tener una copia cifrada en Polilingo-Data.";
      default: return S.error || "No se ha podido sincronizar.";
    }
  }

  // ── Ajustes ──
  // Como en Solvento: lista de secciones a la izquierda y una tarjeta con su
  // título, una línea gris y el contenido. Los nombres compartidos son los
  // mismos en las dos apps (Apariencia, Sincronización, Seguridad).
  const PESTANAS = [
    ["apariencia", "Apariencia", ""],
    ["estudio", "Voz y lecciones", "Cómo quieres que sean los ejercicios."],
    ["sincronizacion", "Sincronización", "La copia cifrada de tu progreso en GitHub."],
    ["seguridad", "Seguridad", "Copias de tus datos y tu cuenta de SweetSuite."],
  ];
  const ALIAS_AJUSTES = {};
  const fila = (titulo, desc, control, clase) => `<div class="fila ${clase || ""}">
      <div class="fila-texto"><b>${titulo}</b>${desc ? `<span>${desc}</span>` : ""}</div>
      <div class="fila-control">${control}</div></div>`;
  const ICONO_OK = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
  const ICONO_PIPETA = '<svg viewBox="0 0 24 24"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>';

  const SECCIONES = {
    apariencia() {
      const actual = PL.tema.actual();
      const propio = !PL.tema.deLaPaleta(actual);
      const elegido = PL.tema.ACENTOS.find((a) => a.color === actual);
      return `<h2>Color de acento</h2>
        <p class="seccion-desc">Elige un color de acento para botones, elementos resaltados y otros controles.</p>
        <div class="tarjeta filas"><div class="muestras" role="radiogroup" aria-label="Color de acento">
          ${PL.tema.ACENTOS.map((a) => `<button class="muestra ${a.color === actual ? "elegida" : ""}" style="--c:${a.color}"
              data-a="ajAcento" data-c="${a.color}" role="radio" aria-checked="${a.color === actual}" aria-label="${esc(a.nombre)}" title="${esc(a.nombre)}">${a.color === actual ? ICONO_OK : ""}</button>`).join("")}
          <label class="muestra ${propio ? "elegida" : ""}" style="--c:${actual}" title="Personalizado">${ICONO_PIPETA}
            <input type="color" value="${actual}" data-on="ajAcentoPrevio" data-cambio="ajAcentoPropio" aria-label="Color personalizado"></label>
        </div></div>
        <p class="nota">${propio ? "Color personalizado " + esc(actual) : esc(elegido.nombre) + (actual === PL.tema.PREDETERMINADO ? " (el de siempre)" : "")} · Guardado en tu perfil cifrado — te acompaña en todos tus dispositivos.</p>`;
    },

    estudio() {
      const a = S.doc.ajustes, conm = (k, texto) => `<input type="checkbox" class="conmutador" data-cambio="ajEstudio" data-k="${k}" aria-label="${texto}" ${a[k] !== false ? "checked" : ""}>`;
      return `<h2>Ejercicios</h2><div class="tarjeta filas">
          ${fila("Decir las palabras solas", "Al presentarlas y al responder. Los altavoces funcionan siempre.", conm("auto", "Decir las palabras solas"))}
          ${fila("Enseñar cómo se lee", "La lectura en letras latinas del ruso, el japonés y el árabe. Apágala cuando leas con soltura.", conm("lectura", "Enseñar cómo se lee"))}
          ${fila("Ejercicios de escribir", "Escribir la respuesta en vez de elegirla.", conm("escribir", "Ejercicios de escribir"))}
          ${fila("Palabras por repaso", "Como mucho, cada vez.", `<select class="selector" data-cambio="ajPorSesion" aria-label="Palabras por repaso">${[10, 20, 30, 50].map((n) => `<option ${n === (a.porSesion || 20) ? "selected" : ""}>${n}</option>`).join("")}</select>`)}
        </div>
        <h2>Voces de este dispositivo</h2><div class="tarjeta filas">${PL.estudio.ORDEN.map((id) => {
          const v = PL.voz.de(id);
          return fila(PL.idiomas[id].nombre, v ? esc(v.name) : "Sin voz: no habrá ejercicios de escuchar.", v ? `<button type="button" class="btn" data-a="oir" data-k="${id}:saludos:f0">Probar</button>` : "");
        }).join("")}</div>
        <p class="nota">Las voces son las del sistema y no mandan nada fuera. Para añadir o mejorar una, en el Mac y el iPhone: Accesibilidad › Contenido leído › Voces.</p>`;
    },

    sincronizacion() {
      const [clase, texto] = ESTADOS[S.estado] || ESTADOS.local;
      const ruta = PL.github.REPO.repo + "/" + PL.github.ruta(S.usuario);
      return `<div class="seccion-cab"><span>GitHub</span><span class="punto-estado ${clase}"><i></i>${texto}</span></div>
        <p class="seccion-desc">${esc(textoEstado())}</p>
        <div class="tarjeta filas">
          ${fila("Archivo", "Repositorio privado. GitHub solo ve texto cifrado.", `<code>${esc(ruta)}</code>`, "apilar")}
          ${fila("Token de GitHub", S.token ? "Guardado en este dispositivo, cifrado con tu cuenta." : "Sin token, tu progreso solo está en este dispositivo.",
            `<button class="btn ${S.token ? "" : "primario"}" data-a="ajToken">${S.token ? "Cambiar token" : "Pegar token"}</button>`)}
          ${fila("Autoguardado", "Cada cambio se sube solo a GitHub unos segundos después.",
            `<input type="checkbox" class="conmutador" data-cambio="ajAuto" aria-label="Autoguardado" ${A.autoguardado() ? "checked" : ""} ${S.token ? "" : "disabled"}>`)}
          ${fila("Guardar ahora", "Sube lo que haya sin subir. También con ⌘S / Ctrl+S.",
            `<button class="btn" data-a="ajGuardar" ${S.token ? "" : "disabled"}>Guardar</button>`)}
          ${fila("Sincronizar ahora", "Trae lo de tus otros dispositivos y sube lo de este.",
            `<button class="btn" data-a="ajSincronizar" ${S.token ? "" : "disabled"}>Sincronizar</button>`)}
        </div>
        ${PL.github.DEV ? '<p class="nota">Entorno de desarrollo: GitHub es el servidor local, con datos de prueba.</p>' : ""}`;
    },

    seguridad() {
      return `<h2>Copia de seguridad</h2>
        <div class="tarjeta filas">
          ${fila("Descargar copia", "Un archivo JSON <b>sin cifrar</b> con todos tus datos. Guárdalo en un sitio seguro.", '<button class="btn" data-a="ajExportar">Descargar</button>')}
          ${fila("Importar copia", "Se mezcla con lo que ya tienes, sin borrar nada.",
            '<label class="btn">Importar<input type="file" accept="application/json,.json" data-cambio="ajImportar" hidden></label>')}
        </div>
        <h2>Tu cuenta</h2>
        <div class="tarjeta filas">
          ${fila("Contraseña y clave de recuperación", "Son las de tu cuenta de SweetSuite, para todas tus apps.", '<button class="btn" data-a="irCuenta">Abrir</button>')}
          ${fila("Bloquear", "Vuelve a la entrada de SweetSuite. Antes se sube lo pendiente.", '<button class="btn" data-a="bloquear">Bloquear</button>')}
        </div>`;
    },
  };

  PL.vistas.ajustes = {
    html(pestana) {
      const pedida = ALIAS_AJUSTES[pestana] || pestana;
      const p = SECCIONES[pedida] ? pedida : "apariencia";
      const [, nombre, desc] = PESTANAS.find((x) => x[0] === p);
      return `<section class="cabeza"><h1>Ajustes</h1><p>Todo lo tuyo se guarda cifrado con tu cuenta de SweetSuite.</p></section>
        <div class="aj-layout">
          <nav class="aj-nav" aria-label="Secciones de Ajustes">${PESTANAS.map(([id, n]) =>
            `<a href="#ajustes/${id}" class="aj-tab ${id === p ? "activo" : ""}">${n}</a>`).join("")}</nav>
          <div class="aj-body"><h3>${nombre}</h3>${desc ? `<p>${desc}</p>` : ""}${SECCIONES[p]()}</div>
        </div>
        <p class="version-pie">Polilingo ${VERSION}</p>`;
    },
  };

  Object.assign(PL.acc, {
    ajEstudio: (el) => A.cambiarAjustes((a) => { a[el.dataset.k] = el.checked; }),
    ajPorSesion: (el) => A.cambiarAjustes((a) => { a.porSesion = +el.value; }),
    ajAcento: (el) => { PL.tema.aplicar(el.dataset.c); A.cambiarAjustes((a) => { a.acento = el.dataset.c; }); },
    // Mientras se arrastra en el selector de color solo se pinta; al soltar, se guarda
    ajAcentoPrevio: (el) => { if (PL.tema.valido(el.value)) PL.tema.aplicar(el.value); },
    ajAcentoPropio: (el) => { if (PL.tema.valido(el.value)) A.cambiarAjustes((a) => { a.acento = el.value.toLowerCase(); }); },
    async ajSincronizar() { await A.sincronizar({ forzar: true }); if (A.pendiente()) await A.subir(); render(true); },
    ajAuto: (el) => { A.ponerAutoguardado(el.checked); PL.ui.aviso(el.checked ? "Autoguardado encendido" : "Autoguardado apagado: sube con Guardar o ⌘S"); render(true); },
    ajGuardar: () => guardarAhora(),
    irCuenta: () => PL.suite.cuenta(),
    volverSuite: () => { cerrarLateral(); PL.suite.volver(); },
    elegirApp: () => { cerrarLateral(); PL.suite.elegirApp(); },
    irApp: (el) => { cerrarLateral(); PL.suite.abrir(el.dataset.app); },
    ajToken() {
      PL.ui.hoja(`<h3>Token de GitHub</h3>
        <form class="form" id="f-token">
          <p class="suave">Para guardar una copia cifrada en <code>${esc(PL.github.REPO.repo + "/" + PL.github.ruta(S.usuario))}</code> y tener tu progreso en todos tus dispositivos.</p>
          ${ayudaToken()}
          <label>Token <input name="token" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label>
          <p class="error" id="token-error"></p>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
        </form>`);
      PL.acc._cerrar = () => PL.ui.cerrarHoja();
      $("#f-token").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = ev.target.querySelector(".primario");
        btn.disabled = true;
        try {
          await A.cambiarToken(ev.target.token.value);
          PL.ui.cerrarHoja();
          PL.ui.aviso(S.estado === "ok" ? "Conectado con GitHub" : "Token guardado");
          render(true);
          if (PL.suite.tokenGuardado) PL.suite.tokenGuardado("polilingo");    // ¿cuándo caduca?
        } catch (e) {
          $("#token-error").textContent = e.message;
          btn.disabled = false;
        }
      });
    },
    ajExportar() {
      const blob = new Blob([JSON.stringify(S.doc, null, 1)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "polilingo-" + S.usuario + "-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async ajImportar(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      try {
        const doc = JSON.parse(await f.text());
        if (!doc || !Array.isArray(doc.palabras)) throw new Error("No parece una copia de Polilingo");
        if (!(await PL.ui.confirmar("¿Importar esta copia?", { detalle: doc.palabras.length + " palabras. Se mezclan con las tuyas.", si: "Importar" }))) return;
        A.importar(doc);
        PL.ui.aviso("Copia importada");
      } catch (e) {
        PL.ui.aviso(e.message || "No se ha podido leer el archivo");
      } finally { el.value = ""; }
    },
    ajSalir: () => bloquear(),
    bloquear: () => bloquear(),
    irSincronizacion: () => { if (A.pendiente() && S.token) guardarAhora(); else location.hash = "#ajustes/sincronizacion"; },
    abrirLateral: () => abrirLateral(),
    cerrarLateral: () => cerrarLateral(),
    // La cuenta de la barra lateral abre su menú, como en Solvento: Ajustes,
    // entrar con otra cuenta y Bloquear.
    menuCuenta() {
      cerrarLateral();
      PL.ui.menu(S.nombre || S.usuario, [
        { texto: "Ajustes de Polilingo", fn: () => { location.hash = "#ajustes"; } },
        { texto: PL.suite.suelta ? "Tu cuenta" : "Inicio de SweetSuite", fn: () => PL.suite.volver() },
        { texto: "Bloquear", fn: () => bloquear() },
        { texto: "Cerrar sesión", fn: () => { cerrarLateral(); PL.suite.cerrarSesion(); } },
      ]);
    },
    // En el ordenador filtra según se escribe; en el móvil, al pulsar Intro,
    // para que el cajón no se cierre con la primera letra.
    buscarLateral(el) { if (escritorio()) PL.palabras.buscar(el.value.trim()); },
  });

  // Bloquear: SweetSuite sube lo pendiente de cada app y vuelve a su entrada
  function bloquear() {
    cerrarLateral();
    PL.voz.callar();
    PL.suite.bloquear();
  }

  // Guardar ya (⌘S, el botón y el estado del pie)
  async function guardarAhora() {
    if (!S.token) { PL.ui.aviso("Para subir a GitHub hace falta el token: pégalo en Ajustes"); location.hash = "#ajustes/sincronizacion"; return; }
    if (!A.pendiente()) { PL.ui.aviso("No hay nada que subir: GitHub ya tiene lo último"); return; }
    const e = await A.subirAhora();
    PL.ui.aviso(e === "ok" ? "Guardado en GitHub" : textoEstado());
  }
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "s") {
      ev.preventDefault();
      if (S.doc) guardarAhora();
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || ev.target.id !== "buscar-lateral") return;
    PL.palabras.buscar(ev.target.value.trim());
    cerrarLateral();
  });

  function ayudaToken() {
    return `<details class="ayuda"><summary>¿Qué token?</summary>
      <p>Uno <b>fine-grained</b> de GitHub (Settings → Developer settings → Personal access tokens → Fine-grained tokens) con acceso
      <b>solo</b> al repositorio <code>${esc(PL.github.REPO.repo)}</code> y permiso <b>Contents: Read and write</b>.
      Se guarda cifrado con tu cuenta, solo en este dispositivo.</p></details>`;
  }

  // ── Arranque desde SweetSuite ──
  // SweetSuite da el secreto de Polilingo; con él se abre lo de este
  // dispositivo y, con token, lo de GitHub.
  function pantallaError(texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    $("#login").innerHTML = `<div class="entrada"><span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">Polilingo</div>
      <div class="entrada-error">${esc(texto)}</div>
      <button type="button" class="entrada-boton" style="margin-top:20px" data-a="volverSuite">Volver a SweetSuite</button></div>`;
  }
  async function entrarEnSuite() {
    const s = await PL.suite.sesion("polilingo");
    if (!s) { pantallaError("Tu cuenta no tiene Polilingo."); return; }
    try {
      await A.entrar(s);
    } catch (e) {
      pantallaError("No se puede abrir tu progreso de este dispositivo: " + (e.message || e));
      return;
    }
    PL.suite.registrar("polilingo", {
      guardarAlSalir: A.guardarAlSalir,
      pendiente: () => A.pendiente(),
      alCambiarClaves: async () => { await A.refrescarClaves(); render(true); },
      llaveroCambiado: () => A.sincronizar({ forzar: true }),
    });
    arrancar();
  }

  function arrancar() {
    $("#login").hidden = true;
    $("#login").innerHTML = "";
    $("#app").hidden = false;
    const nombre = S.nombre || S.usuario;
    $("#avatar").textContent = nombre.charAt(0);
    $("#nombre-usuario").textContent = nombre;
    $("#marca-nombre").textContent = nombre;          // arriba en el móvil, como Solvento
    $("#buscar-lateral").value = "";
    if (!location.hash) history.replaceState(null, "", "#aprender");
    render(true);
    pintarEstado();
  }

  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path fill-rule="evenodd" d="M14 54V25A17 17 0 0 1 31 8h6a17 17 0 0 1 0 34H22v12a4 4 0 0 1-8 0Zm8-20h15a9 9 0 0 0 0-18h-6a9 9 0 0 0-9 9v9Z"/><circle cx="27.6" cy="25.2" r="2.3"/><circle cx="34" cy="25.2" r="2.3"/><circle cx="40.4" cy="25.2" r="2.3"/></svg>`;

  function iniciar() {
    if (!PL.suite) return;                 // fuera de SweetSuite: suite-puente.js ya se va
    $("#marca").insertAdjacentHTML("afterbegin", LOGO);
    $("#marca-lateral").insertAdjacentHTML("afterbegin", LOGO);
    // La barra lateral del ordenador lleva los mismos enlaces que las pestañas
    // del móvil, más los idiomas (que en el móvil están arriba en cada página)
    $("#nav-lateral").innerHTML = [...document.querySelectorAll(".tabs a")].map((a) => a.outerHTML).join("") +
      '<a href="#idiomas" data-tab="idiomas"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5Z"/></svg>Idiomas</a>';
    // El inicio de SweetSuite y las demás apps de la cuenta
    const ICONOS = { friki: '<path d="M12 2.5l2.3 4.4 4.6-2.1-.6 5 4.4 2-4 3 2.4 4.4-5-.6-.9 5-3.2-3.4-3.2 3.4-.9-5-5 .6 2.4-4.4-4-3 4.4-2-.6-5 4.6 2.1Z"/><path d="m12.8 8.5-3.6 4.6h3l-1 3.6 3.6-4.6h-3Z"/>', taberna: '<path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9L12 2.5Z"/><circle cx="9.5" cy="9.5" r="1.1"/><circle cx="14.5" cy="9.5" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="9.5" cy="14.5" r="1.1"/><circle cx="14.5" cy="14.5" r="1.1"/>', biogeopolis: '<path d="m12 12.5 8.5 4-8.5 4-8.5-4Z"/><path d="M12 16.5V9"/><path d="M12 9.5c0-3.6 2.2-5.7 6-6.2.2 3.8-1.9 6.2-6 6.2Z"/><path d="M12 12.5c0-2.5-1.6-4.2-4.5-4.6 0 2.8 1.6 4.6 4.5 4.6Z"/>', ironrack: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>', solvento: '<circle cx="9" cy="9" r="5.5"/><path d="M14.6 9.6a5.5 5.5 0 1 1-5 6.8"/><path d="M9 6.8v4.4M7.2 9h3.6"/>',
      agora: '<path d="M3.5 9.5 12 4.5l8.5 5"/><path d="M4.5 20h15M6.5 11v6.5M10 11v6.5M14 11v6.5M17.5 11v6.5"/>' };
    $("#nav-suite").innerHTML = `<a href="#" data-a="volverSuite"><svg viewBox="0 0 24 24"><use href="#i-suite"/></svg>Inicio</a>` +
      PL.suite.apps().filter((a) => a.id !== "polilingo").map((a) =>
        `<a href="#" data-a="irApp" data-app="${esc(a.id)}"><svg viewBox="0 0 24 24">${ICONOS[a.id] || '<use href="#i-suite"/>'}</svg>${esc(a.nombre)}</a>`).join("");
    // Suelta (abierta desde apps/polilingo/) no hay inicio ni otras apps
    if (PL.suite.suelta) {
      $("#nav-suite").hidden = $("#nav-suite").previousElementSibling.hidden = true;
      document.querySelectorAll('[data-a="elegirApp"]').forEach((b) => { b.hidden = true; });
    }
    $("#version").textContent = VERSION;
    entrarEnSuite();
  }

  PL.app = { render, pintarEstado, textoEstado, VERSION };
  iniciar();
})();
