/*
 * Ecom — Arranque, navegación, búsqueda y ajustes.
 *
 * La entrada es la de SweetSuite: Ecom arranca ya con la cuenta abierta (la
 * de la empresa, con quien la representa), con el secreto que le da
 * SweetSuite (suite-puente.js).
 *
 * Las vistas se eligen por el hash: #inicio, #calendario, #tareas,
 * #cronograma, #campanas, #objetivos, #productos, #producto/<id>, #pedidos,
 * #gastos, #proveedores, #ideas, #buscar/<texto> y #ajustes/<pestaña>.
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  const U = EC.u, A = EC.almacen, esc = U.esc, $ = EC.ui.$;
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
    EC.tema.aplicar(EC.tema.actual());
    const [vista, arg] = location.hash.replace(/^#/, "").split("/");
    const v = EC.vistas[vista] ? vista : "inicio";
    $("#vista").innerHTML = EC.vistas[v].html(arg ? decodeURIComponent(arg) : undefined);
    if (EC.vistas[v].alPintar) EC.vistas[v].alPintar(arg ? decodeURIComponent(arg) : undefined);
    const pestana = { producto: "productos" }[v] || v;
    document.querySelectorAll("[data-tab]").forEach((a) => a.classList.toggle("activo", a.dataset.tab === pestana));
    document.body.className = document.body.className.replace(/\bvista-\S+/g, "").trim();
    document.body.classList.add("vista-" + v);
    // En el móvil las secciones de Ajustes son una fila que se desliza: la
    // elegida, a la vista aunque esté al final.
    const tab = document.querySelector(".aj-tab.activo");
    if (tab && !escritorio()) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    EC.inicio.resumenParaSuite();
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
      case "local": return "Guardado solo en este dispositivo. Pega tu token de GitHub para compartirlo cifrado en Ecom-Data.";
      default: return S.error || "No se ha podido sincronizar.";
    }
  }

  // ── Ajustes ──
  // Como en Solvento: lista de secciones a la izquierda y una tarjeta con su
  // título, una línea gris y el contenido. Los nombres compartidos son los
  // mismos en las dos apps (Apariencia, Sincronización, Seguridad).
  const PESTANAS = [
    ["apariencia", "Apariencia", ""],
    ["tienda", "La tienda", "Lo que es de los dos."],
    ["sincronizacion", "Sincronización", "La copia cifrada que compartís en GitHub."],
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
      const actual = EC.tema.actual();
      const propio = !EC.tema.deLaPaleta(actual);
      const elegido = EC.tema.ACENTOS.find((a) => a.color === actual);
      return `<h2>Color de acento</h2>
        <p class="seccion-desc">Elige un color de acento para botones, elementos resaltados y otros controles.</p>
        <div class="tarjeta filas"><div class="muestras" role="radiogroup" aria-label="Color de acento">
          ${EC.tema.ACENTOS.map((a) => `<button class="muestra ${a.color === actual ? "elegida" : ""}" style="--c:${a.color}"
              data-a="ajAcento" data-c="${a.color}" role="radio" aria-checked="${a.color === actual}" aria-label="${esc(a.nombre)}" title="${esc(a.nombre)}">${a.color === actual ? ICONO_OK : ""}</button>`).join("")}
          <label class="muestra ${propio ? "elegida" : ""}" style="--c:${actual}" title="Personalizado">${ICONO_PIPETA}
            <input type="color" value="${actual}" data-on="ajAcentoPrevio" data-cambio="ajAcentoPropio" aria-label="Color personalizado"></label>
        </div></div>
        <p class="nota">${propio ? "Color personalizado " + esc(actual) : esc(elegido.nombre) + (actual === EC.tema.PREDETERMINADO ? " (el de siempre)" : "")} · Guardado en tu perfil cifrado — te acompaña en todos tus dispositivos.</p>`;
    },

    tienda() {
      const d = S.doc;
      const cuenta = (c, uno, varios) => d[c].length + " " + (d[c].length === 1 ? uno : varios);
      return `<h2>Datos</h2>
        <div class="tarjeta filas">
          ${fila("Nombre de la tienda", "Sale en el inicio. Lo cambia cualquiera de los dos.",
            `<input class="campo-fila" value="${esc(d.ajustes.tienda || "")}" placeholder="Mi tienda" data-cambio="ajTienda" aria-label="Nombre de la tienda" maxlength="60">`)}
          ${fila("Quiénes sois", S.equipo.map((p) => esc(p.nombre)).join(" y ") + (S.yo ? ". Ahora entras tú, " + esc(S.yo.nombre) + ": lo que cambies queda con tu nombre." : ""), "", "apilar")}
          ${fila("Lo apuntado", [cuenta("tareas", "tarea", "tareas"), cuenta("fases", "fase", "fases"), cuenta("campanas", "campaña", "campañas"), cuenta("objetivos", "objetivo", "objetivos"),
            cuenta("productos", "producto", "productos"), cuenta("pedidos", "pedido", "pedidos"), cuenta("gastos", "gasto", "gastos"), cuenta("proveedores", "proveedor", "proveedores"), cuenta("ideas", "idea o nota", "ideas y notas")].join(" · "), "", "apilar")}
        </div>
        <h2>Pedidos</h2>
        <div class="tarjeta filas">
          ${fila("Exportar pedidos", "Una hoja CSV con todos los pedidos, para la gestoría o una hoja de cálculo.",
            `<button class="btn" data-a="exportarPedidos" ${d.pedidos.length ? "" : "disabled"}>Descargar CSV</button>`)}
          ${fila("Exportar gastos", "Lo mismo con los gastos.",
            `<button class="btn" data-a="exportarGastos" ${d.gastos.length ? "" : "disabled"}>Descargar CSV</button>`)}
        </div>
        <p class="nota">Los archivos salen <b>sin cifrar</b>: guárdalos en un sitio seguro.</p>`;
    },

    sincronizacion() {
      const [clase, texto] = ESTADOS[S.estado] || ESTADOS.local;
      const ruta = EC.github.REPO.repo + "/" + EC.github.ruta(S.usuario);
      return `<div class="seccion-cab"><span>GitHub</span><span class="punto-estado ${clase}"><i></i>${texto}</span></div>
        <p class="seccion-desc">${esc(textoEstado())}</p>
        <div class="tarjeta filas">
          ${fila("Archivo", "Repositorio privado. GitHub solo ve texto cifrado.", `<code>${esc(ruta)}</code>`, "apilar")}
          ${fila("Tu token de GitHub", S.token ? "Guardado en este dispositivo, cifrado con tu cuenta. Cada uno pega el suyo." : "Sin token, lo de este dispositivo no le llega a nadie más.",
            `<button class="btn ${S.token ? "" : "primario"}" data-a="ajToken">${S.token ? "Cambiar token" : "Pegar token"}</button>`)}
          ${fila("Autoguardado", "Cada cambio se sube solo a GitHub unos segundos después.",
            `<input type="checkbox" class="conmutador" data-cambio="ajAuto" aria-label="Autoguardado" ${A.autoguardado() ? "checked" : ""} ${S.token ? "" : "disabled"}>`)}
          ${fila("Guardar ahora", "Sube lo que haya sin subir. También con ⌘S / Ctrl+S.",
            `<button class="btn" data-a="ajGuardar" ${S.token ? "" : "disabled"}>Guardar</button>`)}
          ${fila("Sincronizar ahora", "Trae lo que haya apuntado el otro y sube lo de aquí. Se hace solo cada minuto.",
            `<button class="btn" data-a="ajSincronizar" ${S.token ? "" : "disabled"}>Sincronizar</button>`)}
        </div>
        ${EC.github.DEV ? '<p class="nota">Entorno de desarrollo: GitHub es el servidor local, con datos de prueba.</p>' : ""}`;
    },

    seguridad() {
      return `<h2>Copia de seguridad</h2>
        <div class="tarjeta filas">
          ${fila("Descargar copia", "Un archivo JSON <b>sin cifrar</b> con todo lo de la tienda. Guárdalo en un sitio seguro.", '<button class="btn" data-a="ajExportar">Descargar</button>')}
          ${fila("Importar copia", "Se mezcla con lo que ya tienes, sin borrar nada.",
            '<label class="btn">Importar<input type="file" accept="application/json,.json" data-cambio="ajImportar" hidden></label>')}
        </div>
        <h2>La cuenta</h2>
        <div class="tarjeta filas">
          ${fila("Contraseñas y clave de recuperación", S.yo && S.equipo.length > 1 ? "Para abrir Ecom hacen falta la contraseña de la empresa y la tuya. Se gestionan en la cuenta de SweetSuite." : "Son las de tu cuenta de SweetSuite, para todas tus apps.", '<button class="btn" data-a="irCuenta">Abrir</button>')}
          ${fila("Bloquear", "Vuelve a la entrada de SweetSuite. Antes se sube lo pendiente.", '<button class="btn" data-a="bloquear">Bloquear</button>')}
        </div>`;
    },
  };

  EC.vistas.ajustes = {
    html(pestana) {
      const pedida = ALIAS_AJUSTES[pestana] || pestana;
      const p = SECCIONES[pedida] ? pedida : "apariencia";
      const [, nombre, desc] = PESTANAS.find((x) => x[0] === p);
      return `<section class="cabeza"><h1>Ajustes</h1><p>Todo se guarda cifrado con la cuenta de SweetSuite.</p></section>
        <div class="aj-layout">
          <nav class="aj-nav" aria-label="Secciones de Ajustes">${PESTANAS.map(([id, n]) =>
            `<a href="#ajustes/${id}" class="aj-tab ${id === p ? "activo" : ""}">${n}</a>`).join("")}</nav>
          <div class="aj-body"><h3>${nombre}</h3>${desc ? `<p>${desc}</p>` : ""}${SECCIONES[p]()}</div>
        </div>
        <p class="version-pie">Ecom ${VERSION}</p>`;
    },
  };

  Object.assign(EC.acc, {
    exportarPedidos() {
      const M = EC.modelo, N = (v) => (v == null ? "" : String(v).replace(".", ","));
      const filas = [["Fecha", "Número", "Producto", "Unidades", "Cobrado", "Coste", "Comisiones", "Beneficio", "Estado", "Seguimiento", "Notas"]];
      S.doc.pedidos.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((p) => {
        const c = M.cuentaPedido(p);
        filas.push([p.fecha, p.numero, EC.piezas.nombreProducto(p.producto), p.cantidad || 1, N(p.precio), N(p.coste), N(p.comision), N(M.redondo(c.beneficio)), M.estado("pedidos", p.estado)[1], p.seguimiento, p.notas]);
      });
      descargarCsv(filas, "pedidos");
    },
    exportarGastos() {
      const M = EC.modelo, N = (v) => (v == null ? "" : String(v).replace(".", ","));
      const filas = [["Fecha", "Concepto", "Categoría", "Importe", "Lo pagó", "Producto", "Notas"]];
      S.doc.gastos.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((g) => {
        filas.push([g.fecha, g.concepto, (M.CATEGORIAS_GASTO.find((c) => c[0] === g.categoria) || ["", ""])[1], N(g.importe),
          g.pagado === "tienda" ? "La tienda" : M.nombreDe(S.equipo, g.pagado), EC.piezas.nombreProducto(g.producto), g.notas]);
      });
      descargarCsv(filas, "gastos");
    },
    ajTienda: (el) => A.cambiarAjustes((a) => { a.tienda = el.value.trim().slice(0, 60); }),
    ajAcento: (el) => { EC.tema.aplicar(el.dataset.c); ponerAcento(el.dataset.c); },
    // Mientras se arrastra en el selector de color solo se pinta; al soltar, se guarda
    ajAcentoPrevio: (el) => { if (EC.tema.valido(el.value)) EC.tema.aplicar(el.value); },
    ajAcentoPropio: (el) => { if (EC.tema.valido(el.value)) ponerAcento(el.value.toLowerCase()); },
    async ajSincronizar() { await A.sincronizar({ forzar: true }); if (A.pendiente()) await A.subir(); render(true); },
    ajAuto: (el) => { A.ponerAutoguardado(el.checked); EC.ui.aviso(el.checked ? "Autoguardado encendido" : "Autoguardado apagado: sube con Guardar o ⌘S"); render(true); },
    ajGuardar: () => guardarAhora(),
    irCuenta: () => EC.suite.cuenta(),
    volverSuite: () => { cerrarLateral(); EC.suite.volver(); },
    elegirApp: () => { cerrarLateral(); EC.suite.elegirApp(); },
    irApp: (el) => { cerrarLateral(); EC.suite.abrir(el.dataset.app); },
    ajToken() {
      EC.ui.hoja(`<h3>Token de GitHub</h3>
        <form class="form" id="f-token">
          <p class="suave">Para guardar lo de la tienda cifrado en <code>${esc(EC.github.REPO.repo + "/" + EC.github.ruta(S.usuario))}</code>: así lo veis los dos y en todos vuestros dispositivos. Cada uno pega su propio token.</p>
          ${ayudaToken()}
          <label>Token <input name="token" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label>
          <p class="error" id="token-error"></p>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
        </form>`);
      EC.acc._cerrar = () => EC.ui.cerrarHoja();
      $("#f-token").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = ev.target.querySelector(".primario");
        btn.disabled = true;
        try {
          await A.cambiarToken(ev.target.token.value);
          EC.ui.cerrarHoja();
          EC.ui.aviso(S.estado === "ok" ? "Conectado con GitHub" : "Token guardado");
          render(true);
          if (EC.suite.tokenGuardado) EC.suite.tokenGuardado("ecom");    // ¿cuándo caduca?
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
      a.download = "ecom-" + S.usuario + "-" + U.dia() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async ajImportar(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      try {
        const doc = JSON.parse(await f.text());
        if (!doc || !Array.isArray(doc.tareas) || !Array.isArray(doc.productos)) throw new Error("No parece una copia de Ecom");
        if (!(await EC.ui.confirmar("¿Importar esta copia?", { detalle: doc.tareas.length + " tareas, " + doc.productos.length + " productos y " + (doc.pedidos || []).length + " pedidos. Se mezclan con lo que ya hay.", si: "Importar" }))) return;
        A.importar(doc);
        EC.ui.aviso("Copia importada");
      } catch (e) {
        EC.ui.aviso(e.message || "No se ha podido leer el archivo");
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
      EC.ui.menu(S.nombre + (S.yo && S.yo.usuario !== S.usuario ? " · " + S.yo.nombre : ""), [
        { texto: "Ajustes de Ecom", fn: () => { location.hash = "#ajustes"; } },
        { texto: EC.suite.suelta ? "Tu cuenta" : "Inicio de SweetSuite", fn: () => EC.suite.volver() },
        { texto: "Bloquear", fn: () => bloquear() },
        { texto: "Cerrar sesión", fn: () => { cerrarLateral(); EC.suite.cerrarSesion(); } },
      ]);
    },
    // En el ordenador filtra según se escribe; en el móvil, al pulsar Intro,
    // para que el cajón no se cierre con la primera letra.
    buscarLateral(el) { if (escritorio()) buscar(el.value.trim()); },
  });

  // El acento es de cada uno: se guarda con su nombre
  function ponerAcento(c) {
    const yo = S.yo ? S.yo.usuario : S.usuario;
    A.cambiarAjustes((a) => { a.acentos = Object.assign({}, a.acentos, { [yo]: c }); });
  }

  // Una hoja CSV (con ; y BOM, para que Excel en español la abra bien)
  function descargarCsv(filas, nombre) {
    const celda = (v) => { const t = String(v == null ? "" : v); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const txt = "\ufeff" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    a.download = "ecom-" + nombre + "-" + U.dia() + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ── Buscar en todo: tareas, productos, campañas, proveedores, ideas… ──
  function buscar(q) {
    if (!q) { if (location.hash.indexOf("#buscar") === 0) location.hash = "#inicio"; return; }
    const h = "#buscar/" + encodeURIComponent(q);
    if (location.hash !== h) location.hash = h; else render(true);
  }
  const DONDE = [
    ["tareas", "Tareas", (x) => x.titulo + " " + (x.notas || ""), (x) => x.titulo, "editar"],
    ["productos", "Productos", (x) => x.nombre + " " + (x.categoria || "") + " " + (x.notas || ""), (x) => x.nombre, "ficha"],
    ["campanas", "Campañas", (x) => x.titulo + " " + (x.canal || "") + " " + (x.notas || ""), (x) => x.titulo, "editar"],
    ["objetivos", "Objetivos", (x) => x.titulo + " " + (x.notas || ""), (x) => x.titulo, "editar"],
    ["fases", "Fases", (x) => x.nombre + " " + (x.notas || ""), (x) => x.nombre, "editar"],
    ["pedidos", "Pedidos", (x) => (x.numero || "") + " " + (x.seguimiento || "") + " " + (x.notas || "") + " " + EC.piezas.nombreProducto(x.producto), (x) => (x.numero ? x.numero + " · " : "") + (EC.piezas.nombreProducto(x.producto) || "Pedido"), "editar"],
    ["gastos", "Gastos", (x) => x.concepto + " " + (x.notas || ""), (x) => x.concepto, "editar"],
    ["proveedores", "Proveedores", (x) => x.nombre + " " + (x.contacto || "") + " " + (x.notas || ""), (x) => x.nombre, "editar"],
    ["ideas", "Ideas y notas", (x) => x.titulo + " " + (x.texto || ""), (x) => x.titulo, "editar"],
  ];
  const sinTildes = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  EC.vistas.buscar = {
    html(q) {
      q = (q || "").trim();
      const t = sinTildes(q);
      const grupos = DONDE.map(([col, nombre, texto, titulo, como]) => [col, nombre, titulo, como, S.doc[col].filter((x) => sinTildes(texto(x)).indexOf(t) >= 0)]).filter((g) => g[4].length);
      const total = grupos.reduce((s, g) => s + g[4].length, 0);
      return `<section class="cabeza"><h1>Buscar</h1><p>${total ? total + (total === 1 ? " resultado" : " resultados") : "Nada"} para «${esc(q)}».</p></section>
        ${grupos.map(([col, nombre, titulo, como, xs]) => `<h2>${nombre}</h2><div class="tarjeta lista">${xs.slice(0, 20).map((x) => como === "ficha"
          ? `<a class="fila-lista" href="#producto/${esc(x.id)}"><span class="fl-texto"><b>${esc(titulo(x))}</b></span></a>`
          : `<button type="button" class="fila-lista" data-a="editar" data-col="${col}" data-id="${esc(x.id)}"><span class="fl-texto"><b>${esc(titulo(x))}</b></span></button>`).join("")}</div>`).join("")}`;
    },
  };

  // Bloquear: SweetSuite sube lo pendiente de cada app y vuelve a su entrada
  function bloquear() {
    cerrarLateral();
    EC.suite.bloquear();
  }

  // Guardar ya (⌘S, el botón y el estado del pie)
  async function guardarAhora() {
    if (!S.token) { EC.ui.aviso("Para subir a GitHub hace falta el token: pégalo en Ajustes"); location.hash = "#ajustes/sincronizacion"; return; }
    if (!A.pendiente()) { EC.ui.aviso("No hay nada que subir: GitHub ya tiene lo último"); return; }
    const e = await A.subirAhora();
    EC.ui.aviso(e === "ok" ? "Guardado en GitHub" : textoEstado());
  }
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "s") {
      ev.preventDefault();
      if (S.doc) guardarAhora();
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || ev.target.id !== "buscar-lateral") return;
    buscar(ev.target.value.trim());
    cerrarLateral();
  });

  function ayudaToken() {
    return `<details class="ayuda"><summary>¿Qué token?</summary>
      <p>Uno <b>fine-grained</b> de GitHub (Settings → Developer settings → Personal access tokens → Fine-grained tokens) con acceso
      <b>solo</b> al repositorio <code>${esc(EC.github.REPO.repo)}</code> y permiso <b>Contents: Read and write</b>.
      Se guarda cifrado con tu cuenta, solo en este dispositivo. Nombre sugerido: <code>${esc(S.nombre + "-" + (S.yo ? S.yo.nombre : "") + "-Ecom")}</code>.</p></details>`;
  }

  // ── Arranque desde SweetSuite ──
  // SweetSuite da el secreto de Ecom; con él se abre lo de este
  // dispositivo y, con token, lo de GitHub.
  function pantallaError(texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    $("#login").innerHTML = `<div class="entrada"><span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">Ecom</div>
      <div class="entrada-error">${esc(texto)}</div>
      <button type="button" class="entrada-boton" style="margin-top:20px" data-a="volverSuite">Volver a SweetSuite</button></div>`;
  }
  async function entrarEnSuite() {
    const s = await EC.suite.sesion("ecom");
    if (!s) { pantallaError("Esta cuenta no tiene Ecom: se abre desde la cuenta de la empresa."); return; }
    try {
      await A.entrar(s);
    } catch (e) {
      pantallaError("No se puede abrir lo de la tienda en este dispositivo: " + (e.message || e));
      return;
    }
    EC.suite.registrar("ecom", {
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
    const nombre = S.nombre || S.usuario, yo = S.yo && S.yo.usuario !== S.usuario ? S.yo.nombre : "";
    $("#avatar").textContent = (yo || nombre).charAt(0);
    $("#nombre-usuario").textContent = nombre + (yo ? " · " + yo : "");
    $("#marca-nombre").textContent = nombre;          // arriba en el móvil, como Solvento
    $("#buscar-lateral").value = "";
    if (!location.hash) history.replaceState(null, "", "#inicio");
    render(true);
    pintarEstado();
  }

  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 23h38l-2.7 30.6a4.5 4.5 0 0 1-4.5 4.1H20.2a4.5 4.5 0 0 1-4.5-4.1Z"/><path d="M21.5 27v-8a10.5 10.5 0 0 1 21 0v8h-5v-8a5.5 5.5 0 0 0-11 0v8Z"/></svg>`;

  function iniciar() {
    if (!EC.suite) return;                 // fuera de SweetSuite: suite-puente.js ya se va
    $("#marca").insertAdjacentHTML("afterbegin", LOGO);
    $("#marca-lateral").insertAdjacentHTML("afterbegin", LOGO);
    // La barra lateral lleva todas las secciones, en tres grupos; las pestañas
    // del móvil, las cinco de cada día
    const I = EC.piezas.I;
    const enlace = ([id, t]) => `<a href="#${id}" data-tab="${id}">${I[id]}${t}</a>`;
    $("#nav-lateral").innerHTML = [["inicio", "Inicio"]].map(enlace).join("")
      + '<div class="lateral-seccion">Planificar</div>' + [["calendario", "Calendario"], ["tareas", "Tareas"], ["cronograma", "Cronograma"], ["campanas", "Campañas"]].map(enlace).join("")
      + '<div class="lateral-seccion">Negocio</div>' + [["objetivos", "Objetivos"], ["productos", "Productos"], ["pedidos", "Pedidos"], ["gastos", "Gastos"], ["proveedores", "Proveedores"], ["ideas", "Ideas y notas"]].map(enlace).join("");
    document.querySelector(".tabs").innerHTML = [["inicio", "Inicio"], ["calendario", "Calendario"], ["tareas", "Tareas"], ["productos", "Productos"], ["pedidos", "Pedidos"]].map(enlace).join("");
    // SweetSuite: una sola entrada, que abre su cambiador de apps (también con ⌘K)
    $("#nav-suite").innerHTML = `<a href="#" data-a="elegirApp" title="Ir a otra app (⌘K)"><svg viewBox="0 0 24 24"><use href="#i-suite"/></svg>Cambiar de app</a>`;
    // Suelta (abierta desde apps/ecom/) no hay inicio ni otras apps
    if (EC.suite.suelta) {
      $("#nav-suite").hidden = $("#nav-suite").previousElementSibling.hidden = true;
      document.querySelectorAll('[data-a="elegirApp"]').forEach((b) => { b.hidden = true; });
    }
    $("#version").textContent = VERSION;
    entrarEnSuite();
  }

  EC.app = { render, pintarEstado, textoEstado, VERSION };
  iniciar();
})();
