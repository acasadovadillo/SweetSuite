/*
 * Odisea — Arranque, navegación y ajustes.
 *
 * La entrada es la de SweetSuite: Odisea arranca ya con la cuenta abierta, con
 * el secreto que le da SweetSuite (suite-puente.js). Las vistas (vistas.js) se
 * eligen por el hash: #hoy, #misiones, #tienda, #armario, #progreso, #habitos,
 * #ajustes/<pestaña>. El avatar (escenario.js) es siempre el mismo lienzo, que
 * se coloca en el hueco que deje cada vista.
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  const U = OD.u, A = OD.almacen, esc = U.esc, $ = OD.ui.$;
  const S = A.S;
  const VERSION = "1.0.0";

  // ── Pintar ──
  let renderPendiente = false;
  function escribiendo() {
    const a = document.activeElement;
    return a && $("#vista").contains(a) && a.matches("input:not([type=color]), textarea, select");
  }
  // El estado del juego, repasado una vez por pintado
  let E = null;
  const estado = () => E || (E = OD.reglas.calcular(S.doc, U.dia()));

  function render(forzar) {
    if (!S.doc) return;
    if (!forzar && escribiendo()) { renderPendiente = true; return; }
    renderPendiente = false;
    E = null;
    OD.tema.aplicar(OD.tema.actual());
    const nueva = !S.doc.avatar.mod;                 // aún sin empezar
    const [vista, arg] = location.hash.replace(/^#/, "").split("/");
    const v = nueva && vista !== "ajustes" ? "empezar" : OD.vistas[vista] ? vista : "hoy";
    OD.escenario.recoger();
    const alto = window.scrollY;
    $("#vista").innerHTML = OD.vistas[v].html(arg ? decodeURIComponent(arg) : undefined, estado());
    const grupo = v === "habitos" ? "hoy" : v;
    document.querySelectorAll("[data-tab]").forEach((a) => {
      a.classList.toggle("activo", a.dataset.tab === grupo);
      if (a.dataset.tab === grupo) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.body.className = document.body.className.replace(/\bvista-\S+/g, "").trim();
    document.body.classList.add("vista-" + v);
    const hueco = document.querySelector("[data-avatar]");
    if (hueco) OD.escenario.poner(hueco, hueco.dataset.avatar);
    if (OD.vistas[v].alPintar) OD.vistas[v].alPintar(estado());
    window.scrollTo(0, alto);
    const tab = document.querySelector(".aj-tab.activo");
    if (tab && !escritorio()) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    resumenParaSuite();
  }

  // Lo que se ha ganado desde la última vez que se miró: avisos y gesto del avatar
  function celebrar(antes) {
    E = null;
    const r = estado(), dx = r.xp - antes.xp, dm = r.monedas - antes.monedas;
    const piezas = [];
    if (dx > 0) piezas.push("+" + U.entero(dx) + " de experiencia");
    if (dm > 0) piezas.push("+" + U.entero(dm) + " monedas");
    const nuevos = r.logros.filter((l) => l.hecho && !antes.logros.find((x) => x.id === l.id).hecho);
    const mis = r.misiones.filter((m) => m.hecha && !(antes.misiones.find((x) => x.id === m.id) || {}).hecha);
    if (r.nivel > antes.nivel) { subida(r); return r; }
    if (nuevos.length) { OD.ui.aviso("Logro: " + nuevos[0].nombre, "var(--aviso)"); OD.escenario.gesto("celebra"); return r; }
    if (mis.length) { OD.ui.aviso("Misión cumplida: " + mis[0].texto, "var(--ok)"); OD.escenario.gesto("celebra"); return r; }
    if (piezas.length) OD.ui.aviso(piezas.join(" · "), "var(--ok)");
    return r;
  }
  function subida(r) {
    const abre = OD.catalogo.COSAS.filter((x) => x.nivel === r.nivel && x.precio > 0).slice(0, 4);
    OD.escenario.gesto("celebra");
    OD.ui.hoja(`<div class="subida"><span class="subida-num">${r.nivel}</span><h3>Nivel ${r.nivel} · ${esc(r.titulo)}</h3>
      ${abre.length ? `<p class="suave">Ya puedes comprar: ${abre.map((x) => esc(x.nombre)).join(", ")}.</p>` : '<p class="suave">Sigue así.</p>'}
      <div class="botones">${abre.length ? '<button class="btn" data-a="irTienda">Ver la tienda</button>' : ""}<button class="btn primario" data-a="_cerrar">Seguir</button></div></div>`);
    OD.acc._cerrar = () => OD.ui.cerrarHoja();
  }

  // El resumen de la tarjeta de Odisea en el inicio de SweetSuite
  function resumenParaSuite() {
    if (!OD.suite || !OD.suite.resumen || !S.doc) return;
    const r = estado(), d = r.dias[U.dia()] || { tocan: 0, hechosTocan: 0 };
    OD.suite.resumen("odisea", { lineas: S.doc.avatar.mod
      ? [`Nivel ${r.nivel} · ${r.titulo}`, d.tocan ? `Hoy: ${d.hechosTocan} de ${d.tocan}` : "Hoy no toca nada fijo"]
      : ["Crea tu personaje"] });
  }
  document.addEventListener("focusout", () => {
    if (renderPendiente) setTimeout(() => { if (renderPendiente && !escribiendo()) render(true); }, 50);
  });
  window.addEventListener("hashchange", () => { cerrarLateral(); OD.vistas.alCambiar(); render(true); window.scrollTo(0, 0); });
  // A medianoche, otro día
  let diaVisto = U.dia();
  setInterval(() => { if (U.dia() !== diaVisto) { diaVisto = U.dia(); render(); } }, 30000);

  // ── El cajón del móvil ──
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
      case "local": return "Guardado solo en este dispositivo. Pega tu token de GitHub para tener una copia cifrada en Odisea-Data.";
      default: return S.error || "No se ha podido sincronizar.";
    }
  }

  // ── Ajustes ──
  const PESTANAS = [
    ["juego", "Juego", "Las apps que cuentan para tu personaje."],
    ["apariencia", "Apariencia", ""],
    ["sincronizacion", "Sincronización", "La copia cifrada de tu Odisea en GitHub."],
    ["seguridad", "Seguridad", "Copias de tus datos y tu cuenta de SweetSuite."],
  ];
  const fila = (titulo, desc, control, clase) => `<div class="fila ${clase || ""}">
      <div class="fila-texto"><b>${titulo}</b>${desc ? `<span>${desc}</span>` : ""}</div>
      <div class="fila-control">${control}</div></div>`;
  const ICONO_OK = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
  const ICONO_PIPETA = '<svg viewBox="0 0 24 24"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>';

  const SECCIONES = {
    juego() {
      const tiene = (id) => OD.suite.apps().some((a) => a.id === id);
      const aj = S.doc.ajustes;
      const con = (id, nombre, desc, veces) => fila(nombre, tiene(id) ? desc + (veces ? ` <b>${veces}</b>` : "") : "Tu cuenta no tiene esta app, o Odisea está abierta suelta.",
        `<input type="checkbox" class="conmutador" data-cambio="ajFuente" data-app="${id}" aria-label="Contar ${nombre}" ${aj["sin_" + id] ? "" : "checked"} ${tiene(id) ? "" : "disabled"}>`);
      return `<h2>Otras apps</h2>
        <div class="tarjeta filas">
          ${con("ironrack", "Entrenos de Ironrack", "Cada entreno terminado da experiencia, monedas y fuerza.", S.doc.entrenos.length ? S.doc.entrenos.length + " traídos." : "")}
          ${con("solvento", "Ahorro de Solvento", "Cada mes cerrado premia lo que has ahorrado, hasta un 40 % de lo que entra.", S.doc.meses.length ? S.doc.meses.length + " meses traídos." : "")}
          ${fila("Traer ahora", "Se hace solo al abrir Odisea.", '<button class="btn" data-a="traerApps">Traer</button>')}
        </div>
        <p class="nota">De Ironrack solo llegan la fecha y la duración de cada entreno. De Solvento, lo que entra y lo que ahorras cada mes: ni cuentas ni movimientos.</p>
        <h2>Cómo se juega</h2>
        <div class="tarjeta reglas">
          <p><b>Experiencia.</b> Fácil 10, normal 18, difícil 30. Cada 7 de racha, un 10 % más (hasta el 50 %).</p>
          <p><b>Monedas.</b> Fácil 5, normal 9, difícil 15. Con la energía por encima de 70, un 10 % más; por debajo de 30, un 25 % menos.</p>
          <p><b>Energía.</b> Sube los días que cumples y baja un poco los que no. Fallar corta la racha, pero nunca quita nivel ni lo comprado.</p>
          <p><b>Forma.</b> Entrenar y los hábitos de Cuerpo te ponen fuerte. Tras cuatro días parado se va perdiendo un 1,5 % al día.</p>
        </div>`;
    },
    apariencia() {
      const actual = OD.tema.actual();
      const propio = !OD.tema.deLaPaleta(actual);
      const elegido = OD.tema.ACENTOS.find((a) => a.color === actual);
      return `<h2>Color de acento</h2>
        <p class="seccion-desc">Elige un color de acento para botones, elementos resaltados y otros controles.</p>
        <div class="tarjeta filas"><div class="muestras" role="radiogroup" aria-label="Color de acento">
          ${OD.tema.ACENTOS.map((a) => `<button class="muestra ${a.color === actual ? "elegida" : ""}" style="--c:${a.color}"
              data-a="ajAcento" data-c="${a.color}" role="radio" aria-checked="${a.color === actual}" aria-label="${esc(a.nombre)}" title="${esc(a.nombre)}">${a.color === actual ? ICONO_OK : ""}</button>`).join("")}
          <label class="muestra ${propio ? "elegida" : ""}" style="--c:${actual}" title="Personalizado">${ICONO_PIPETA}
            <input type="color" value="${actual}" data-on="ajAcentoPrevio" data-cambio="ajAcentoPropio" aria-label="Color personalizado"></label>
        </div></div>
        <p class="nota">${propio ? "Color personalizado " + esc(actual) : esc(elegido.nombre) + (actual === OD.tema.PREDETERMINADO ? " (el de siempre)" : "")} · Guardado en tu perfil cifrado — te acompaña en todos tus dispositivos. El tema claro u oscuro es el de SweetSuite.</p>`;
    },
    sincronizacion() {
      const [clase, texto] = ESTADOS[S.estado] || ESTADOS.local;
      const ruta = OD.github.REPO.repo + "/" + OD.github.ruta(S.usuario);
      return `<div class="seccion-cab"><span>GitHub</span><span class="punto-estado ${clase}"><i></i>${texto}</span></div>
        <p class="seccion-desc">${esc(textoEstado())}</p>
        <div class="tarjeta filas">
          ${fila("Archivo", "Repositorio privado. GitHub solo ve texto cifrado.", `<code>${esc(ruta)}</code>`, "apilar")}
          ${fila("Token de GitHub", S.token ? "Guardado en este dispositivo, cifrado con tu cuenta." : "Sin token, tu Odisea solo está en este dispositivo.",
            `<button class="btn ${S.token ? "" : "primario"}" data-a="ajToken">${S.token ? "Cambiar token" : "Pegar token"}</button>`)}
          ${fila("Autoguardado", "Cada cambio se sube solo a GitHub unos segundos después.",
            `<input type="checkbox" class="conmutador" data-cambio="ajAuto" aria-label="Autoguardado" ${A.autoguardado() ? "checked" : ""} ${S.token ? "" : "disabled"}>`)}
          ${fila("Guardar ahora", "Sube lo que haya sin subir. También con ⌘S / Ctrl+S.",
            `<button class="btn" data-a="ajGuardar" ${S.token ? "" : "disabled"}>Guardar</button>`)}
          ${fila("Sincronizar ahora", "Trae lo de tus otros dispositivos y sube lo de este.",
            `<button class="btn" data-a="ajSincronizar" ${S.token ? "" : "disabled"}>Sincronizar</button>`)}
        </div>
        ${OD.github.DEV ? '<p class="nota">Entorno de desarrollo: GitHub es el servidor local, con datos de prueba.</p>' : ""}`;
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
        </div>
        <p class="nota">El cuerpo del avatar viene de MakeHuman (CC0) y se dibuja con three.js (MIT). Nada se pide a otros sitios.</p>`;
    },
  };

  OD.vistas.ajustes = {
    html(pestana) {
      const p = SECCIONES[pestana] ? pestana : "juego";
      const [, nombre, desc] = PESTANAS.find((x) => x[0] === p);
      return `<section class="cabeza"><h1>Ajustes</h1><p>Todo lo tuyo se guarda cifrado con tu cuenta de SweetSuite.</p></section>
        <div class="aj-layout">
          <nav class="aj-nav" aria-label="Secciones de Ajustes">${PESTANAS.map(([id, n]) =>
            `<a href="#ajustes/${id}" class="aj-tab ${id === p ? "activo" : ""}">${n}</a>`).join("")}</nav>
          <div class="aj-body"><h3>${nombre}</h3>${desc ? `<p>${desc}</p>` : ""}${SECCIONES[p]()}</div>
        </div>
        <p class="version-pie">Odisea ${VERSION}</p>`;
    },
  };

  Object.assign(OD.acc, {
    ajFuente: (el) => A.cambiarAjustes((a) => { a["sin_" + el.dataset.app] = !el.checked; }, { render: false }),
    traerApps: () => traerApps(true),
    ajAcento: (el) => { OD.tema.aplicar(el.dataset.c); A.cambiarAjustes((a) => { a.acento = el.dataset.c; }); },
    ajAcentoPrevio: (el) => { if (OD.tema.valido(el.value)) OD.tema.aplicar(el.value); },
    ajAcentoPropio: (el) => { if (OD.tema.valido(el.value)) A.cambiarAjustes((a) => { a.acento = el.value.toLowerCase(); }); },
    async ajSincronizar() { await A.sincronizar({ forzar: true }); if (A.pendiente()) await A.subir(); render(true); },
    ajAuto: (el) => { A.ponerAutoguardado(el.checked); OD.ui.aviso(el.checked ? "Autoguardado encendido" : "Autoguardado apagado: sube con Guardar o ⌘S"); render(true); },
    ajGuardar: () => guardarAhora(),
    irCuenta: () => OD.suite.cuenta(),
    irTienda: () => { OD.ui.cerrarHoja(); location.hash = "#tienda"; },
    volverSuite: () => { cerrarLateral(); OD.suite.volver(); },
    elegirApp: () => { cerrarLateral(); OD.suite.elegirApp(); },
    irApp: (el) => { cerrarLateral(); OD.suite.abrir(el.dataset.app); },
    ajToken() {
      OD.ui.hoja(`<h3>Token de GitHub</h3>
        <form class="form" id="f-token">
          <p class="suave">Para guardar una copia cifrada en <code>${esc(OD.github.REPO.repo + "/" + OD.github.ruta(S.usuario))}</code> y tener tu Odisea en todos tus dispositivos.</p>
          <details class="ayuda"><summary>¿Qué token?</summary>
            <p>Uno <b>fine-grained</b> de GitHub (Settings → Developer settings → Personal access tokens → Fine-grained tokens) con acceso
            <b>solo</b> al repositorio <code>${esc(OD.github.REPO.repo)}</code> y permiso <b>Contents: Read and write</b>.
            Se guarda cifrado con tu cuenta, solo en este dispositivo.</p></details>
          <label>Token <input name="token" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label>
          <p class="error" id="token-error"></p>
          <div class="botones"><button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">Guardar</button></div>
        </form>`);
      OD.acc._cerrar = () => OD.ui.cerrarHoja();
      $("#f-token").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = ev.target.querySelector(".primario");
        btn.disabled = true;
        try {
          await A.cambiarToken(ev.target.token.value);
          OD.ui.cerrarHoja();
          OD.ui.aviso(S.estado === "ok" ? "Conectado con GitHub" : "Token guardado");
          render(true);
          if (OD.suite.tokenGuardado) OD.suite.tokenGuardado("odisea");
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
      a.download = "odisea-" + S.usuario + "-" + U.dia() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async ajImportar(el) {
      const f = el.files && el.files[0];
      if (!f) return;
      try {
        const doc = JSON.parse(await f.text());
        if (!doc || !Array.isArray(doc.habitos) || !Array.isArray(doc.hechos)) throw new Error("No parece una copia de Odisea");
        if (!(await OD.ui.confirmar("¿Importar esta copia?", { detalle: doc.habitos.length + " hábitos y " + doc.hechos.length + " apuntes. Se mezclan con los tuyos.", si: "Importar" }))) return;
        A.importar(doc);
        OD.ui.aviso("Copia importada");
      } catch (e) {
        OD.ui.aviso(e.message || "No se ha podido leer el archivo");
      } finally { el.value = ""; }
    },
    bloquear: () => bloquear(),
    irSincronizacion: () => { if (A.pendiente() && S.token) guardarAhora(); else location.hash = "#ajustes/sincronizacion"; },
    abrirLateral: () => abrirLateral(),
    cerrarLateral: () => cerrarLateral(),
    menuCuenta() {
      cerrarLateral();
      OD.ui.menu(S.nombre || S.usuario, [
        { texto: "Ajustes de Odisea", fn: () => { location.hash = "#ajustes"; } },
        { texto: OD.suite.suelta ? "Tu cuenta" : "Inicio de SweetSuite", fn: () => OD.suite.volver() },
        { texto: "Bloquear", fn: () => bloquear() },
        { texto: "Cerrar sesión", fn: () => { cerrarLateral(); OD.suite.cerrarSesion(); } },
      ]);
    },
    buscarLateral(el) { if (escritorio()) OD.vistas.buscar(el.value.trim()); },
  });

  function bloquear() {
    cerrarLateral();
    OD.suite.bloquear();
  }
  async function guardarAhora() {
    if (!S.token) { OD.ui.aviso("Para subir a GitHub hace falta el token: pégalo en Ajustes"); location.hash = "#ajustes/sincronizacion"; return; }
    if (!A.pendiente()) { OD.ui.aviso("No hay nada que subir: GitHub ya tiene lo último"); return; }
    const e = await A.subirAhora();
    OD.ui.aviso(e === "ok" ? "Guardado en GitHub" : textoEstado());
  }
  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && String(ev.key).toLowerCase() === "s") {
      ev.preventDefault();
      if (S.doc) guardarAhora();
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" || ev.target.id !== "buscar-lateral") return;
    OD.vistas.buscar(ev.target.value.trim());
    cerrarLateral();
  });

  // ── Lo que cuentan las otras apps ──
  // SweetSuite las abre por detrás y les pide solo lo justo; si la cuenta no
  // tiene alguna, o Odisea está suelta, no se pide.
  let trayendo = null;
  function traerApps(avisar) {
    if (!S.doc || !S.doc.avatar.mod || !OD.suite.pedir) return Promise.resolve();
    if (!trayendo) {
      // Cada una a su ritmo: si una tarda o no puede, la otra no espera
      trayendo = Promise.all([traerDe("ironrack", deIronrack), traerDe("solvento", deSolvento)])
        .then((n) => n[0] + n[1]).finally(() => { trayendo = null; });
    }
    return trayendo.then((n) => { if (avisar && !n) OD.ui.aviso("Ya estaba todo traído"); });
  }
  async function traerDe(app, leer) {
    if (S.doc.ajustes["sin_" + app] || !OD.suite.apps().some((a) => a.id === app)) return 0;
    const usuario = S.usuario;
    let r = null;
    try { r = await OD.suite.pedir("odisea", app); } catch (e) { /* otra vez será */ }
    if (!r || S.usuario !== usuario || !S.doc) return 0;
    const { col, lista, fuera } = leer(r);
    const igual = (a, b) => a && Object.keys(b).every((k) => a[k] === b[k]);
    const cambian = lista.filter((x) => !igual(S.doc[col].find((y) => y.id === x.id), x));
    if (!cambian.length && !fuera.length) return 0;
    const antes = OD.reglas.calcular(S.doc, U.dia()), t = Date.now();
    A.cambiar((d) => {
      cambian.forEach((x) => { d[col] = d[col].filter((y) => y.id !== x.id); d[col].push(Object.assign({ mod: t, creado: t }, x)); delete d.borrados[x.id]; });
      fuera.forEach((id) => { d[col] = d[col].filter((x) => x.id !== id); d.borrados[id] = t; });
    });
    celebrar(antes);
    return cambian.length + fuera.length;
  }
  function deIronrack(r) {
    const lista = (r.entrenos || []).map((e) => ({ id: "ironrack:" + e.id, dia: U.dia(e.inicio), minutos: Math.max(0, Math.min(300, Math.round(((e.fin || e.inicio) - e.inicio) / 60000))) }));
    // Un entreno borrado en Ironrack también se va de aquí
    return { col: "entrenos", lista, fuera: r.completo ? S.doc.entrenos.filter((x) => !lista.some((y) => y.id === x.id)).map((x) => x.id) : [] };
  }
  function deSolvento(r) {
    return { col: "meses", fuera: [], lista: (r.meses || []).filter((m) => /^\d{4}-\d{2}$/.test(m.ym)).map((m) => ({ id: m.ym, ingresos: Math.round(+m.ingresos || 0), ahorro: Math.round(+m.ahorro || 0) })) };
  }

  // ── Arranque desde SweetSuite ──
  function pantallaError(texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    $("#login").innerHTML = `<div class="entrada"><span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">Odisea</div>
      <div class="entrada-error">${esc(texto)}</div>
      <button type="button" class="entrada-boton" style="margin-top:20px" data-a="volverSuite">Volver a SweetSuite</button></div>`;
  }
  async function entrarEnSuite() {
    const s = await OD.suite.sesion("odisea");
    if (!s) { pantallaError("Tu cuenta no tiene Odisea."); return; }
    try {
      await A.entrar(s);
    } catch (e) {
      pantallaError("No se puede abrir tu Odisea de este dispositivo: " + (e.message || e));
      return;
    }
    OD.suite.registrar("odisea", {
      guardarAlSalir: A.guardarAlSalir,
      pendiente: () => A.pendiente(),
      alCambiarClaves: async () => { await A.refrescarClaves(); render(true); },
      llaveroCambiado: () => A.sincronizar({ forzar: true }),
      alVolver: () => traerApps(),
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
    $("#marca-nombre").textContent = nombre;
    $("#buscar-lateral").value = "";
    if (!location.hash) history.replaceState(null, "", "#hoy");
    render(true);
    pintarEstado();
    setTimeout(() => traerApps(), 1200);
  }

  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 8 18v14c0 13.5 10 23 24 27 14-4 24-13.5 24-27V18L32 5Zm0 9.5 15.5 8.3V32c0 8.7-6.2 15-15.5 18.3C22.7 47 16.5 40.7 16.5 32v-9.2L32 14.5Z"/><path d="m32 21 3.5 7.3 8 1-5.9 5.5 1.5 7.9L32 38.8l-7.1 3.9 1.5-7.9-5.9-5.5 8-1L32 21Z"/></svg>`;

  function iniciar() {
    if (!OD.suite) return;                 // fuera de SweetSuite: suite-puente.js ya se va
    $("#marca").insertAdjacentHTML("afterbegin", LOGO);
    $("#marca-lateral").insertAdjacentHTML("afterbegin", LOGO);
    $("#nav-lateral").innerHTML = [...document.querySelectorAll(".tabs a")].map((a) => a.outerHTML).join("");
    const ICONOS = { solvento: '<circle cx="9" cy="9" r="5.5"/><path d="M14.6 9.6a5.5 5.5 0 1 1-5 6.8"/><path d="M9 6.8v4.4M7.2 9h3.6"/>',
      ironrack: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
      agora: '<path d="M3.5 9.5 12 4.5l8.5 5"/><path d="M4.5 20h15M6.5 11v6.5M10 11v6.5M14 11v6.5M17.5 11v6.5"/>' };
    $("#nav-suite").innerHTML = `<a href="#" data-a="volverSuite"><svg viewBox="0 0 24 24"><use href="#i-suite"/></svg>Inicio</a>` +
      OD.suite.apps().filter((a) => a.id !== "odisea").map((a) =>
        `<a href="#" data-a="irApp" data-app="${esc(a.id)}"><svg viewBox="0 0 24 24">${ICONOS[a.id] || '<use href="#i-suite"/>'}</svg>${esc(a.nombre)}</a>`).join("");
    if (OD.suite.suelta) {
      $("#nav-suite").hidden = $("#nav-suite").previousElementSibling.hidden = true;
      document.querySelectorAll('[data-a="elegirApp"]').forEach((b) => { b.hidden = true; });
    }
    $("#version").textContent = VERSION;
    entrarEnSuite();
  }

  OD.app = { render, pintarEstado, textoEstado, estado, celebrar, traerApps, VERSION };
  iniciar();
})();
