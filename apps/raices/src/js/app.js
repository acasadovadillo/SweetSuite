/*
 * Raíces — Arranque, navegación y ajustes.
 *
 * La entrada es la de SweetSuite: Raíces arranca ya con la cuenta abierta,
 * con el secreto que le da SweetSuite (suite-puente.js).
 *
 * Las vistas se eligen por el hash: #arbol/<id>, #abanico/<id>, #personas,
 * #persona/<id>, #lugares, #documentos, #documento/<id> y #ajustes/<pestaña>.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const U = RZ.u, A = RZ.almacen, esc = U.esc, $ = RZ.ui.$;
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
    RZ.tema.aplicar(RZ.tema.actual());
    const [vista, arg] = location.hash.replace(/^#/, "").split("/");
    const v = RZ.vistas[vista] ? vista : "arbol";
    $("#vista").innerHTML = RZ.vistas[v].html(arg ? decodeURIComponent(arg) : undefined);
    if (RZ.vistas[v].alPintar) RZ.vistas[v].alPintar(arg ? decodeURIComponent(arg) : undefined);
    RZ.adjuntos.pintar($("#vista"));
    const pestana = { persona: "personas", documento: "documentos" }[v] || v;
    document.querySelectorAll("[data-tab]").forEach((a) => a.classList.toggle("activo", a.dataset.tab === pestana));
    document.body.className = document.body.className.replace(/\bvista-\S+/g, "").trim();
    document.body.classList.add("vista-" + v);
    // En el móvil las secciones de Ajustes son una fila que se desliza: la
    // elegida, a la vista aunque esté al final.
    const tab = document.querySelector(".aj-tab.activo");
    if (tab && !escritorio()) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    resumenParaSuite();
  }

  // El resumen de la tarjeta de Raíces en el inicio de SweetSuite
  function resumenParaSuite() {
    if (!RZ.suite || !RZ.suite.resumen || !S.doc) return;
    const d = S.doc, M = RZ.modelo, F = RZ.fechas, n = d.personas.length;
    if (!n) { RZ.suite.resumen("raices", { lineas: ["Aún sin nadie en el árbol"] }); return; }
    const lineas = [n + (n === 1 ? " persona" : " personas") + " · " + M.generaciones(d) + " generaciones"];
    // El aniversario más cercano (hoy o en los próximos 30 días)
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    let mejor = null;
    d.personas.forEach((p) => {
      [["nacimiento", "nació"], ["defuncion", "murió"]].forEach(([k, verbo]) => {
        const md = F.mesDia(p[k] && p[k].fecha);
        if (!md) return;
        let f = new Date(hoy.getFullYear(), md.m - 1, md.d);
        if (f < hoy) f = new Date(hoy.getFullYear() + 1, md.m - 1, md.d);
        const dias = Math.round((f - hoy) / 864e5);
        if (dias <= 30 && (!mejor || dias < mejor.dias || (dias === mejor.dias && k === "nacimiento"))) mejor = { dias, p, verbo, a: md.a, f };
      });
    });
    if (mejor) {
      const cuando = mejor.dias === 0 ? "Hoy" : mejor.dias === 1 ? "Mañana" : "El " + mejor.f.getDate() + " de " + F.MESES[mejor.f.getMonth()];
      lineas.push(cuando + ": " + M.nombreCorto(mejor.p) + " " + mejor.verbo + " en " + mejor.a);
    }
    RZ.suite.resumen("raices", { lineas });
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
      case "local": return "Guardado solo en este dispositivo. Pega tu token de GitHub para tener una copia cifrada en Raices-Data.";
      default: return S.error || "No se ha podido sincronizar.";
    }
  }

  // ── Ajustes ──
  // Como en Solvento: lista de secciones a la izquierda y una tarjeta con su
  // título, una línea gris y el contenido. Los nombres compartidos son los
  // mismos en las dos apps (Apariencia, Sincronización, Seguridad).
  const PESTANAS = [
    ["apariencia", "Apariencia", ""],
    ["gedcom", "Importar y exportar", "Tu árbol en GEDCOM, el formato de MyHeritage, FamilySearch, Ancestry o Geni."],
    ["sincronizacion", "Sincronización", "La copia cifrada de tu árbol en GitHub."],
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
      const actual = RZ.tema.actual();
      const propio = !RZ.tema.deLaPaleta(actual);
      const elegido = RZ.tema.ACENTOS.find((a) => a.color === actual);
      return `<h2>Color de acento</h2>
        <p class="seccion-desc">Elige un color de acento para botones, elementos resaltados y otros controles.</p>
        <div class="tarjeta filas"><div class="muestras" role="radiogroup" aria-label="Color de acento">
          ${RZ.tema.ACENTOS.map((a) => `<button class="muestra ${a.color === actual ? "elegida" : ""}" style="--c:${a.color}"
              data-a="ajAcento" data-c="${a.color}" role="radio" aria-checked="${a.color === actual}" aria-label="${esc(a.nombre)}" title="${esc(a.nombre)}">${a.color === actual ? ICONO_OK : ""}</button>`).join("")}
          <label class="muestra ${propio ? "elegida" : ""}" style="--c:${actual}" title="Personalizado">${ICONO_PIPETA}
            <input type="color" value="${actual}" data-on="ajAcentoPrevio" data-cambio="ajAcentoPropio" aria-label="Color personalizado"></label>
        </div></div>
        <p class="nota">${propio ? "Color personalizado " + esc(actual) : esc(elegido.nombre) + (actual === RZ.tema.PREDETERMINADO ? " (el de siempre)" : "")} · Guardado en tu perfil cifrado — te acompaña en todos tus dispositivos.</p>
        <h2>El árbol</h2>
        <p class="seccion-desc">Cómo se dibuja el árbol.</p>
        <div class="tarjeta filas">
          ${fila("Estilo", "Como un tapiz bordado antiguo, o con tarjetas sencillas.",
            `<div class="segmentado" role="radiogroup" aria-label="Estilo del árbol">${[["tapiz", "Tapiz antiguo"], ["moderno", "Moderno"]].map(([k, t]) => {
              const si = (S.doc.ajustes.estiloArbol || "tapiz") === k;
              return `<button type="button" class="${si ? "activo" : ""}" data-a="ajEstiloArbol" data-v="${k}" role="radio" aria-checked="${si}">${t}</button>`;
            }).join("")}</div>`)}
        </div>`;
    },

    gedcom() {
      const d = S.doc;
      return `<h2>Traer un árbol</h2>
        <div class="tarjeta filas">
          ${fila("Importar GEDCOM", "Un archivo .ged exportado de otra web o programa de genealogía. Las personas se añaden a las que ya tienes.",
            '<label class="btn primario">Importar<input type="file" accept=".ged,.gedcom,text/plain" data-cambio="importarGedcom" hidden></label>')}
        </div>
        <h2>Llevártelo</h2>
        <div class="tarjeta filas">
          ${fila("Exportar GEDCOM", `${d.personas.length} personas, ${d.familias.length} familias y ${d.fuentes.length} fuentes, en GEDCOM 5.5.1. Las fotos y los archivos de los documentos no van dentro: se quedan aquí.`,
            `<button class="btn" data-a="exportarGedcom" ${d.personas.length ? "" : "disabled"}>Descargar .ged</button>`)}
        </div>
        <p class="nota">El archivo sale <b>sin cifrar</b>: guárdalo en un sitio seguro y piensa a quién se lo das, porque lleva nombres, fechas y lugares de personas vivas.</p>`;
    },

    sincronizacion() {
      const [clase, texto] = ESTADOS[S.estado] || ESTADOS.local;
      const ruta = RZ.github.REPO.repo + "/" + RZ.github.ruta(S.usuario);
      return `<div class="seccion-cab"><span>GitHub</span><span class="punto-estado ${clase}"><i></i>${texto}</span></div>
        <p class="seccion-desc">${esc(textoEstado())}</p>
        <div class="tarjeta filas">
          ${fila("Archivo", "Repositorio privado. GitHub solo ve texto cifrado.", `<code>${esc(ruta)}</code>`, "apilar")}
          ${fila("Token de GitHub", S.token ? "Guardado en este dispositivo, cifrado con tu cuenta." : "Sin token, tu árbol solo está en este dispositivo.",
            `<button class="btn ${S.token ? "" : "primario"}" data-a="ajToken">${S.token ? "Cambiar token" : "Pegar token"}</button>`)}
          ${fila("Autoguardado", "Cada cambio se sube solo a GitHub unos segundos después.",
            `<input type="checkbox" class="conmutador" data-cambio="ajAuto" aria-label="Autoguardado" ${A.autoguardado() ? "checked" : ""} ${S.token ? "" : "disabled"}>`)}
          ${fila("Guardar ahora", "Sube lo que haya sin subir. También con ⌘S / Ctrl+S.",
            `<button class="btn" data-a="ajGuardar" ${S.token ? "" : "disabled"}>Guardar</button>`)}
          ${fila("Sincronizar ahora", "Trae lo de tus otros dispositivos y sube lo de este.",
            `<button class="btn" data-a="ajSincronizar" ${S.token ? "" : "disabled"}>Sincronizar</button>`)}
        </div>
        ${RZ.github.DEV ? '<p class="nota">Entorno de desarrollo: GitHub es el servidor local, con datos de prueba.</p>' : ""}`;
    },

    seguridad() {
      return `<h2>Copia de seguridad</h2>
        <div class="tarjeta filas">
          ${fila("Descargar copia", "Un archivo JSON <b>sin cifrar</b> con todo tu árbol (sin las fotos ni los archivos). Guárdalo en un sitio seguro.", '<button class="btn" data-a="ajExportar">Descargar</button>')}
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

  RZ.vistas.ajustes = {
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
        <p class="version-pie">Raíces ${VERSION}</p>`;
    },
  };

  Object.assign(RZ.acc, {
    exportarGedcom() {
      const txt = RZ.gedcom.escribir(S.doc, { usuario: S.nombre || S.usuario });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain;charset=utf-8" }));
      a.download = "raices-" + S.usuario + "-" + new Date().toISOString().slice(0, 10) + ".ged";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    ajEstiloArbol: (el) => A.cambiarAjustes((a) => { a.estiloArbol = el.dataset.v === "moderno" ? "moderno" : "tapiz"; }),
    ajAcento: (el) => { RZ.tema.aplicar(el.dataset.c); A.cambiarAjustes((a) => { a.acento = el.dataset.c; }); },
    // Mientras se arrastra en el selector de color solo se pinta; al soltar, se guarda
    ajAcentoPrevio: (el) => { if (RZ.tema.valido(el.value)) RZ.tema.aplicar(el.value); },
    ajAcentoPropio: (el) => { if (RZ.tema.valido(el.value)) A.cambiarAjustes((a) => { a.acento = el.value.toLowerCase(); }); },
    async ajSincronizar() { await A.sincronizar({ forzar: true }); if (A.pendiente()) await A.subir(); render(true); },
    ajAuto: (el) => { A.ponerAutoguardado(el.checked); RZ.ui.aviso(el.checked ? "Autoguardado encendido" : "Autoguardado apagado: sube con Guardar o ⌘S"); render(true); },
    ajGuardar: () => guardarAhora(),
    irCuenta: () => RZ.suite.cuenta(),
    volverSuite: () => { cerrarLateral(); RZ.suite.volver(); },
    elegirApp: () => { cerrarLateral(); RZ.suite.elegirApp(); },
    irApp: (el) => { cerrarLateral(); RZ.suite.abrir(el.dataset.app); },
    ajToken() {
      RZ.ui.hoja(`<h3>Token de GitHub</h3>
        <form class="form" id="f-token">
          <p class="suave">Para guardar una copia cifrada en <code>${esc(RZ.github.REPO.repo + "/" + RZ.github.ruta(S.usuario))}</code> y tener tu árbol en todos tus dispositivos (las fotos y los documentos van al lado, cifrados igual).</p>
          ${ayudaToken()}
          <label>Token <input name="token" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label>
          <p class="error" id="token-error"></p>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
        </form>`);
      RZ.acc._cerrar = () => RZ.ui.cerrarHoja();
      $("#f-token").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = ev.target.querySelector(".primario");
        btn.disabled = true;
        try {
          await A.cambiarToken(ev.target.token.value);
          RZ.ui.cerrarHoja();
          RZ.ui.aviso(S.estado === "ok" ? "Conectado con GitHub" : "Token guardado");
          render(true);
          if (RZ.suite.tokenGuardado) RZ.suite.tokenGuardado("raices");    // ¿cuándo caduca?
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
      a.download = "raices-" + S.usuario + "-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async ajImportar(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      try {
        const doc = JSON.parse(await f.text());
        if (!doc || !Array.isArray(doc.personas)) throw new Error("No parece una copia de Raíces");
        if (!(await RZ.ui.confirmar("¿Importar esta copia?", { detalle: doc.personas.length + " personas. Se mezclan con las tuyas.", si: "Importar" }))) return;
        A.importar(doc);
        RZ.ui.aviso("Copia importada");
      } catch (e) {
        RZ.ui.aviso(e.message || "No se ha podido leer el archivo");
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
      RZ.ui.menu(S.nombre || S.usuario, [
        { texto: "Ajustes de Raíces", fn: () => { location.hash = "#ajustes"; } },
        { texto: RZ.suite.suelta ? "Tu cuenta" : "Inicio de SweetSuite", fn: () => RZ.suite.volver() },
        { texto: "Bloquear", fn: () => bloquear() },
        { texto: "Cerrar sesión", fn: () => { cerrarLateral(); RZ.suite.cerrarSesion(); } },
      ]);
    },
    // En el ordenador filtra según se escribe; en el móvil, al pulsar Intro,
    // para que el cajón no se cierre con la primera letra.
    buscarLateral(el) { if (escritorio()) RZ.personas.buscar(el.value.trim()); },
  });

  // Bloquear: SweetSuite sube lo pendiente de cada app y vuelve a su entrada
  function bloquear() {
    cerrarLateral();
    RZ.suite.bloquear();
  }

  // Guardar ya (⌘S, el botón y el estado del pie)
  async function guardarAhora() {
    if (!S.token) { RZ.ui.aviso("Para subir a GitHub hace falta el token: pégalo en Ajustes"); location.hash = "#ajustes/sincronizacion"; return; }
    if (!A.pendiente()) { RZ.ui.aviso("No hay nada que subir: GitHub ya tiene lo último"); return; }
    const e = await A.subirAhora();
    RZ.ui.aviso(e === "ok" ? "Guardado en GitHub" : textoEstado());
  }
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "s") {
      ev.preventDefault();
      if (S.doc) guardarAhora();
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || ev.target.id !== "buscar-lateral") return;
    RZ.personas.buscar(ev.target.value.trim());
    cerrarLateral();
  });

  function ayudaToken() {
    return `<details class="ayuda"><summary>¿Qué token?</summary>
      <p>Uno <b>fine-grained</b> de GitHub (Settings → Developer settings → Personal access tokens → Fine-grained tokens) con acceso
      <b>solo</b> al repositorio <code>${esc(RZ.github.REPO.repo)}</code> y permiso <b>Contents: Read and write</b>.
      Se guarda cifrado con tu cuenta, solo en este dispositivo.</p></details>`;
  }

  // ── Arranque desde SweetSuite ──
  // SweetSuite da el secreto de Raíces; con él se abre lo de este
  // dispositivo y, con token, lo de GitHub.
  function pantallaError(texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    $("#login").innerHTML = `<div class="entrada"><span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">Raíces</div>
      <div class="entrada-error">${esc(texto)}</div>
      <button type="button" class="entrada-boton" style="margin-top:20px" data-a="volverSuite">Volver a SweetSuite</button></div>`;
  }
  async function entrarEnSuite() {
    const s = await RZ.suite.sesion("raices");
    if (!s) { pantallaError("Tu cuenta no tiene Raíces."); return; }
    try {
      await A.entrar(s);
    } catch (e) {
      pantallaError("No se puede abrir tu árbol de este dispositivo: " + (e.message || e));
      return;
    }
    RZ.suite.registrar("raices", {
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
    if (!location.hash) history.replaceState(null, "", "#arbol");
    render(true);
    pintarEstado();
  }

  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="22" r="15"/><circle cx="19.5" cy="28.5" r="10.5"/><circle cx="44.5" cy="28.5" r="10.5"/><path d="M29 33h6v12h-6z"/><path d="M29 44c0 5-4.6 8.6-11.6 11.6a2 2 0 0 0 1.2 3.8c4.8-1 8.6-3 10.4-5.6V59a3 3 0 0 0 6 0v-5.2c1.8 2.6 5.6 4.6 10.4 5.6a2 2 0 0 0 1.2-3.8C39.6 52.6 35 49 35 44Z"/></svg>`;

  function iniciar() {
    if (!RZ.suite) return;                 // fuera de SweetSuite: suite-puente.js ya se va
    $("#marca").insertAdjacentHTML("afterbegin", LOGO);
    $("#marca-lateral").insertAdjacentHTML("afterbegin", LOGO);
    // La barra lateral del ordenador lleva los mismos enlaces que las pestañas del móvil
    $("#nav-lateral").innerHTML = [...document.querySelectorAll(".tabs a")].map((a) => a.outerHTML).join("");
    // SweetSuite: una sola entrada, que abre su cambiador de apps (también con ⌘K)
    $("#nav-suite").innerHTML = `<a href="#" data-a="elegirApp" title="Ir a otra app (⌘K)"><svg viewBox="0 0 24 24"><use href="#i-suite"/></svg>Cambiar de app</a>`;
    // Suelta (abierta desde apps/raices/) no hay inicio ni otras apps
    if (RZ.suite.suelta) {
      $("#nav-suite").hidden = $("#nav-suite").previousElementSibling.hidden = true;
      document.querySelectorAll('[data-a="elegirApp"]').forEach((b) => { b.hidden = true; });
    }
    $("#version").textContent = VERSION;
    entrarEnSuite();
  }

  RZ.app = { render, pintarEstado, textoEstado, VERSION };
  iniciar();
})();
