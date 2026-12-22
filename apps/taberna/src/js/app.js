/*
 * Taberna — Arranque, navegación y ajustes.
 *
 * La entrada es la de SweetSuite: Taberna arranca ya con la cuenta abierta,
 * con el secreto que le da SweetSuite (suite-puente.js).
 *
 * Las vistas se eligen por el hash: #mesa (para jugar), #mapa, #dados, #personajes, #tienda,
 * #diario, #partidas y #ajustes/<pestaña>. Todo es de la partida elegida
 * (ajustes.partida); sin ninguna, se pide crear la primera.
 */
(function () {
  "use strict";
  const TB = (window.TB = window.TB || {});
  const U = TB.u, A = TB.almacen, esc = U.esc, $ = TB.ui.$;
  const S = A.S;
  const VERSION = "1.4.1";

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
    TB.tema.aplicar(TB.tema.actual());
    const [vista, arg] = location.hash.replace(/^#/, "").split("/");
    const sinPartida = !TB.partida.actual() && vista !== "ajustes";
    const v = sinPartida ? "partidas" : TB.vistas[vista] ? vista : "mesa";
    $("#vista").innerHTML = TB.vistas[v].html(arg ? decodeURIComponent(arg) : undefined);
    if (TB.vistas[v].alPintar) TB.vistas[v].alPintar(arg ? decodeURIComponent(arg) : undefined);
    document.querySelectorAll("[data-tab]").forEach((a) => a.classList.toggle("activo", a.dataset.tab === v));
    document.body.className = document.body.className.replace(/\bvista-\S+/g, "").trim();
    document.body.classList.add("vista-" + v);
    document.body.classList.toggle("sin-partida", sinPartida);
    // En el móvil las secciones de Ajustes son una fila que se desliza: la
    // elegida, a la vista aunque esté al final.
    const tab = document.querySelector(".aj-tab.activo");
    if (tab && !escritorio()) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    resumenParaSuite();
    if (TB.pantalla) TB.pantalla.alPintar();     // la tele, al día
    if (TB.invitar) TB.invitar.alPintar();       // y los jugadores invitados
  }

  // El resumen de la tarjeta de Taberna en el inicio de SweetSuite
  function resumenParaSuite() {
    if (!TB.suite || !TB.suite.resumen || !S.doc) return;
    const p = TB.partida.actual();
    TB.suite.resumen("taberna", { lineas: p
      ? [p.nombre, TB.cronica.abierta(S.doc, p.id) ? "Sesión " + TB.cronica.abierta(S.doc, p.id).numero + " en marcha" : TB.partida.de("personajes").filter((x) => x.tipo === "pj").length + " personajes"]
      : ["Aún sin partidas"] });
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
      case "local": return "Guardado solo en este dispositivo. Pega tu token de GitHub para tener una copia cifrada en Taberna-Data.";
      default: return S.error || "No se ha podido sincronizar.";
    }
  }

  // ── Ajustes ──
  // Como en Solvento: lista de secciones a la izquierda y una tarjeta con su
  // título, una línea gris y el contenido. Los nombres compartidos son los
  // mismos en las dos apps (Apariencia, Sincronización, Seguridad).
  const PESTANAS = [
    ["apariencia", "Apariencia", ""],
    ["sincronizacion", "Sincronización", "La copia cifrada de tus partidas en GitHub."],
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
      const actual = TB.tema.actual();
      const propio = !TB.tema.deLaPaleta(actual);
      const elegido = TB.tema.ACENTOS.find((a) => a.color === actual);
      return `<h2>Color de acento</h2>
        <p class="seccion-desc">Elige un color de acento para botones, elementos resaltados y otros controles.</p>
        <div class="tarjeta filas"><div class="muestras" role="radiogroup" aria-label="Color de acento">
          ${TB.tema.ACENTOS.map((a) => `<button class="muestra ${a.color === actual ? "elegida" : ""}" style="--c:${a.color}"
              data-a="ajAcento" data-c="${a.color}" role="radio" aria-checked="${a.color === actual}" aria-label="${esc(a.nombre)}" title="${esc(a.nombre)}">${a.color === actual ? ICONO_OK : ""}</button>`).join("")}
          <label class="muestra ${propio ? "elegida" : ""}" style="--c:${actual}" title="Personalizado">${ICONO_PIPETA}
            <input type="color" value="${actual}" data-on="ajAcentoPrevio" data-cambio="ajAcentoPropio" aria-label="Color personalizado"></label>
        </div></div>
        <p class="nota">${propio ? "Color personalizado " + esc(actual) : esc(elegido.nombre) + (actual === TB.tema.PREDETERMINADO ? " (el de siempre)" : "")} · Guardado en tu perfil cifrado — te acompaña en todos tus dispositivos.</p>`;
    },

    sincronizacion() {
      const [clase, texto] = ESTADOS[S.estado] || ESTADOS.local;
      const ruta = TB.github.REPO.repo + "/" + TB.github.ruta(S.usuario);
      return `<div class="seccion-cab"><span>GitHub</span><span class="punto-estado ${clase}"><i></i>${texto}</span></div>
        <p class="seccion-desc">${esc(textoEstado())}</p>
        <div class="tarjeta filas">
          ${fila("Archivo", "Repositorio privado. GitHub solo ve texto cifrado.", `<code>${esc(ruta)}</code>`, "apilar")}
          ${fila("Token de GitHub", S.token ? "Guardado en este dispositivo, cifrado con tu cuenta." : "Sin token, tus partidas solo están en este dispositivo.",
            `<button class="btn ${S.token ? "" : "primario"}" data-a="ajToken">${S.token ? "Cambiar token" : "Pegar token"}</button>`)}
          ${fila("Autoguardado", "Cada cambio se sube solo a GitHub unos segundos después.",
            `<input type="checkbox" class="conmutador" data-cambio="ajAuto" aria-label="Autoguardado" ${A.autoguardado() ? "checked" : ""} ${S.token ? "" : "disabled"}>`)}
          ${fila("Guardar ahora", "Sube lo que haya sin subir. También con ⌘S / Ctrl+S.",
            `<button class="btn" data-a="ajGuardar" ${S.token ? "" : "disabled"}>Guardar</button>`)}
          ${fila("Sincronizar ahora", "Trae lo de tus otros dispositivos y sube lo de este.",
            `<button class="btn" data-a="ajSincronizar" ${S.token ? "" : "disabled"}>Sincronizar</button>`)}
        </div>
        ${TB.github.DEV ? '<p class="nota">Entorno de desarrollo: GitHub es el servidor local, con datos de prueba.</p>' : ""}`;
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

  TB.vistas.ajustes = {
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
        <p class="version-pie">Taberna ${VERSION}</p>`;
    },
  };

  Object.assign(TB.acc, {
    ajAcento: (el) => { TB.tema.aplicar(el.dataset.c); A.cambiarAjustes((a) => { a.acento = el.dataset.c; }); },
    // Mientras se arrastra en el selector de color solo se pinta; al soltar, se guarda
    ajAcentoPrevio: (el) => { if (TB.tema.valido(el.value)) TB.tema.aplicar(el.value); },
    ajAcentoPropio: (el) => { if (TB.tema.valido(el.value)) A.cambiarAjustes((a) => { a.acento = el.value.toLowerCase(); }); },
    async ajSincronizar() { await A.sincronizar({ forzar: true }); if (A.pendiente()) await A.subir(); render(true); },
    ajAuto: (el) => { A.ponerAutoguardado(el.checked); TB.ui.aviso(el.checked ? "Autoguardado encendido" : "Autoguardado apagado: sube con Guardar o ⌘S"); render(true); },
    ajGuardar: () => guardarAhora(),
    irCuenta: () => TB.suite.cuenta(),
    volverSuite: () => { cerrarLateral(); TB.suite.volver(); },
    elegirApp: () => { cerrarLateral(); TB.suite.elegirApp(); },
    irApp: (el) => { cerrarLateral(); TB.suite.abrir(el.dataset.app); },
    ajToken() {
      TB.ui.hoja(`<h3>Token de GitHub</h3>
        <form class="form" id="f-token">
          <p class="suave">Para guardar una copia cifrada en <code>${esc(TB.github.REPO.repo + "/" + TB.github.ruta(S.usuario))}</code> y tener tus partidas en todos tus dispositivos.</p>
          ${ayudaToken()}
          <label>Token <input name="token" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label>
          <p class="error" id="token-error"></p>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
        </form>`);
      TB.acc._cerrar = () => TB.ui.cerrarHoja();
      $("#f-token").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = ev.target.querySelector(".primario");
        btn.disabled = true;
        try {
          await A.cambiarToken(ev.target.token.value);
          TB.ui.cerrarHoja();
          TB.ui.aviso(S.estado === "ok" ? "Conectado con GitHub" : "Token guardado");
          render(true);
          if (TB.suite.tokenGuardado) TB.suite.tokenGuardado("taberna");    // ¿cuándo caduca?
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
      a.download = "taberna-" + S.usuario + "-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async ajImportar(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      try {
        const doc = JSON.parse(await f.text());
        if (!doc || !Array.isArray(doc.partidas)) throw new Error("No parece una copia de Taberna");
        if (!(await TB.ui.confirmar("¿Importar esta copia?", { detalle: doc.partidas.length + " partidas. Se mezclan con las tuyas.", si: "Importar" }))) return;
        A.importar(doc);
        TB.ui.aviso("Copia importada");
      } catch (e) {
        TB.ui.aviso(e.message || "No se ha podido leer el archivo");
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
      TB.ui.menu(S.nombre || S.usuario, [
        { texto: "Ajustes de Taberna", fn: () => { location.hash = "#ajustes"; } },
        { texto: TB.suite.suelta ? "Tu cuenta" : "Inicio de SweetSuite", fn: () => TB.suite.volver() },
        { texto: "Bloquear", fn: () => bloquear() },
        { texto: "Cerrar sesión", fn: () => { cerrarLateral(); TB.suite.cerrarSesion(); } },
      ]);
    },
    // En el ordenador filtra según se escribe; en el móvil, al pulsar Intro,
    // para que el cajón no se cierre con la primera letra.
    buscarLateral(el) { if (escritorio()) TB.personajes.buscar(el.value.trim()); },
  });

  // Bloquear: SweetSuite sube lo pendiente de cada app y vuelve a su entrada
  function bloquear() {
    cerrarLateral();
    if (TB.pantallaAdios) TB.pantallaAdios();    // la tele se queda en espera
    if (TB.invitar) TB.invitar.cerrar();         // y los jugadores, fuera
    TB.suite.bloquear();
  }

  // Guardar ya (⌘S, el botón y el estado del pie)
  async function guardarAhora() {
    if (!S.token) { TB.ui.aviso("Para subir a GitHub hace falta el token: pégalo en Ajustes"); location.hash = "#ajustes/sincronizacion"; return; }
    if (!A.pendiente()) { TB.ui.aviso("No hay nada que subir: GitHub ya tiene lo último"); return; }
    const e = await A.subirAhora();
    TB.ui.aviso(e === "ok" ? "Guardado en GitHub" : textoEstado());
  }
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "s") {
      ev.preventDefault();
      if (S.doc) guardarAhora();
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || ev.target.id !== "buscar-lateral") return;
    TB.personajes.buscar(ev.target.value.trim());
    cerrarLateral();
  });

  function ayudaToken() {
    return `<details class="ayuda"><summary>¿Qué token?</summary>
      <p>Uno <b>fine-grained</b> de GitHub (Settings → Developer settings → Personal access tokens → Fine-grained tokens) con acceso
      <b>solo</b> al repositorio <code>${esc(TB.github.REPO.repo)}</code> y permiso <b>Contents: Read and write</b>.
      Se guarda cifrado con tu cuenta, solo en este dispositivo.</p></details>`;
  }

  // ── Arranque desde SweetSuite ──
  // SweetSuite da el secreto de Taberna; con él se abre lo de este
  // dispositivo y, con token, lo de GitHub.
  function pantallaError(texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    $("#login").innerHTML = `<div class="entrada"><span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">Taberna</div>
      <div class="entrada-error">${esc(texto)}</div>
      <button type="button" class="entrada-boton" style="margin-top:20px" data-a="volverSuite">Volver a SweetSuite</button></div>`;
  }
  async function entrarEnSuite() {
    const s = await TB.suite.sesion("taberna");
    if (!s) { pantallaError("Tu cuenta no tiene Taberna."); return; }
    try {
      await A.entrar(s);
    } catch (e) {
      pantallaError("No se pueden abrir tus partidas de este dispositivo: " + (e.message || e));
      return;
    }
    TB.suite.registrar("taberna", {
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
    if (!location.hash) history.replaceState(null, "", "#mesa");
    render(true);
    pintarEstado();
  }

  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 54 19v26L32 58 10 45V19L32 6Zm0 7.5L16.5 22.5v19L32 50.5l15.5-9v-19L32 13.5Z"/><circle cx="25" cy="25" r="3.6"/><circle cx="39" cy="25" r="3.6"/><circle cx="32" cy="32" r="3.6"/><circle cx="25" cy="39" r="3.6"/><circle cx="39" cy="39" r="3.6"/></svg>`;

  function iniciar() {
    if (!TB.suite) return;                 // fuera de SweetSuite: suite-puente.js ya se va
    $("#marca").insertAdjacentHTML("afterbegin", LOGO);
    $("#marca-lateral").insertAdjacentHTML("afterbegin", LOGO);
    // La barra lateral del ordenador lleva los mismos enlaces que las pestañas del móvil
    // (más el Mapa, que en el móvil se abre desde la Mesa, y Partidas)
    const tabs = [...document.querySelectorAll(".tabs a")].map((a) => a.outerHTML);
    tabs.splice(1, 0, '<a href="#mapa" data-tab="mapa"><svg viewBox="0 0 24 24"><path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5L9 4Z"/><path d="M9 4v13.5M15 6.5V20"/></svg>Mapa</a>');
    $("#nav-lateral").innerHTML = tabs.join("") +
      '<a href="#partidas" data-tab="partidas"><svg viewBox="0 0 24 24"><path d="M5 4.5h10.5A3.5 3.5 0 0 1 19 8v11.5H8.5A3.5 3.5 0 0 1 5 16V4.5Z"/><path d="M5 16a3.5 3.5 0 0 1 3.5-3.5H19"/></svg>Partidas</a>';
    // El inicio de SweetSuite y las demás apps de la cuenta
    const ICONOS = { friki: '<path d="M12 2.5l2.3 4.4 4.6-2.1-.6 5 4.4 2-4 3 2.4 4.4-5-.6-.9 5-3.2-3.4-3.2 3.4-.9-5-5 .6 2.4-4.4-4-3 4.4-2-.6-5 4.6 2.1Z"/><path d="m12.8 8.5-3.6 4.6h3l-1 3.6 3.6-4.6h-3Z"/>', polilingo: '<path d="M5.5 20.5v-11a6 6 0 0 1 6-6h2a6 6 0 0 1 0 12h-8"/><path d="M9.4 9.5h.01M12.5 9.5h.01M15.6 9.5h.01"/>', biogeopolis: '<path d="m12 12.5 8.5 4-8.5 4-8.5-4Z"/><path d="M12 16.5V9"/><path d="M12 9.5c0-3.6 2.2-5.7 6-6.2.2 3.8-1.9 6.2-6 6.2Z"/><path d="M12 12.5c0-2.5-1.6-4.2-4.5-4.6 0 2.8 1.6 4.6 4.5 4.6Z"/>', ironrack: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>', solvento: '<circle cx="9" cy="9" r="5.5"/><path d="M14.6 9.6a5.5 5.5 0 1 1-5 6.8"/><path d="M9 6.8v4.4M7.2 9h3.6"/>',
      agora: '<path d="M3.5 9.5 12 4.5l8.5 5"/><path d="M4.5 20h15M6.5 11v6.5M10 11v6.5M14 11v6.5M17.5 11v6.5"/>' };
    $("#nav-suite").innerHTML = `<a href="#" data-a="volverSuite"><svg viewBox="0 0 24 24"><use href="#i-suite"/></svg>Inicio</a>` +
      TB.suite.apps().filter((a) => a.id !== "taberna").map((a) =>
        `<a href="#" data-a="irApp" data-app="${esc(a.id)}"><svg viewBox="0 0 24 24">${ICONOS[a.id] || '<use href="#i-suite"/>'}</svg>${esc(a.nombre)}</a>`).join("");
    // Suelta (abierta desde apps/taberna/) no hay inicio ni otras apps
    if (TB.suite.suelta) {
      $("#nav-suite").hidden = $("#nav-suite").previousElementSibling.hidden = true;
      document.querySelectorAll('[data-a="elegirApp"]').forEach((b) => { b.hidden = true; });
    }
    $("#version").textContent = VERSION;
    entrarEnSuite();
  }

  TB.app = { render, pintarEstado, textoEstado, VERSION };
  iniciar();
})();
