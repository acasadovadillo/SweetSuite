/*
 * Friki — Arranque, navegación y ajustes.
 *
 * La entrada es la de SweetSuite: Friki arranca ya con la cuenta abierta. No
 * guarda nada (ni token ni repositorio): lo que busca y abre vive en memoria
 * y se olvida al salir.
 *
 * Las vistas se eligen por el hash: #buscar/<texto>, #ficha/<wiki>/<título>,
 * #azar, #vistas y #ajustes/<pestaña>.
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});
  const U = FK.u, esc = U.esc, $ = FK.ui.$, S = FK.S;
  const VERSION = "1.2.0";
  S.pasos = 0;

  // ── Pintar ──
  // El hash: la vista y, detrás de la primera barra, todo lo demás (un título
  // de la wiki puede llevar barras, que van codificadas)
  function ruta() {
    const h = location.hash.replace(/^#/, ""), i = h.indexOf("/");
    const vista = i < 0 ? h : h.slice(0, i);
    let arg;
    if (i >= 0) { try { arg = h.slice(i + 1).split("/").map(decodeURIComponent).join("/"); } catch (e) { arg = undefined; } }
    return [vista, arg];
  }
  function render() {
    if (!S.usuario) return;
    const [vista, arg] = ruta();
    const v = FK.vistas[vista] ? vista : "buscar";
    document.title = "Friki";
    $("#vista").innerHTML = FK.vistas[v].html(arg);
    if (FK.vistas[v].alPintar) FK.vistas[v].alPintar(arg);
    const tab = v === "ficha" ? "" : v;
    document.querySelectorAll("[data-tab]").forEach((a) => a.classList.toggle("activo", a.dataset.tab === tab));
    document.body.className = document.body.className.replace(/\bvista-\S+/g, "").trim();
    document.body.classList.add("vista-" + v);
    const t = document.querySelector(".aj-tab.activo");
    if (t && !escritorio()) t.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  window.addEventListener("hashchange", () => { S.pasos++; cerrarLateral(); render(); window.scrollTo(0, 0); });

  // Cuántas fichas se han visto (en la pestaña «Vistas»)
  function contarVistas() {
    document.querySelectorAll('[data-tab="vistas"] i').forEach((e) => { const n = S.vistas.length; e.hidden = !n; e.textContent = n > 99 ? "99" : n; });
  }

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

  // ── El estado del pie: si hay conexión con las wikis ──
  function pintarEstado() {
    const l = $("#estado-lateral");
    if (!l) return;
    const en = navigator.onLine !== false;
    l.className = "estado-texto " + (en ? "ok" : "error");
    l.innerHTML = `<i></i>${en ? "En línea" : "Sin conexión"}`;
    l.title = en ? "Las búsquedas van a las wikis por internet" : "Sin internet no se puede buscar en las wikis";
  }
  window.addEventListener("online", pintarEstado);
  window.addEventListener("offline", pintarEstado);

  // ── Ajustes ──
  const PESTANAS = [
    ["fuentes", "Fuentes", "De dónde sale lo que ves."],
    ["privacidad", "Privacidad", "Qué sale de este dispositivo y qué no."],
    ["cuenta", "Tu cuenta", ""],
  ];
  const fila = (titulo, desc, control, clase) => `<div class="fila ${clase || ""}">
      <div class="fila-texto"><b>${titulo}</b>${desc ? `<span>${desc}</span>` : ""}</div>
      <div class="fila-control">${control}</div></div>`;
  const fuera = (url, texto) => `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(texto)}</a>`;
  const SECCIONES = {
    fuentes: () => `<div class="tarjeta filas">
        ${fila("Marvel · Marvel Database", "La wiki de Marvel en Fandom: personajes, equipos, objetos y cómics de todas sus realidades.", fuera("https://marvel.fandom.com/", "Abrir"))}
        ${fila("DC · DC Database", "La de DC, igual de completa.", fuera("https://dc.fandom.com/", "Abrir"))}
        ${fila("Star Wars · Wookieepedia", "La enciclopedia de Star Wars en Fandom: el canon y, aparte, las Leyendas (lo de antes de Disney). Sus frikadas van en «Behind the scenes».", fuera("https://starwars.fandom.com/", "Abrir"))}
        ${fila("Pokémon · WikiDex", "La gran wiki de Pokémon en castellano. Bulbapedia, la de referencia en inglés, no deja consultarla desde una web.", fuera("https://www.wikidex.net/", "Abrir"))}
        ${fila("Avatar · Avatar Wiki", "La wiki de Pandora, la de James Cameron, en Fandom.", fuera("https://james-camerons-avatar.fandom.com/", "Abrir"))}
        ${fila("Harry Potter · Harry Potter Wiki", "La más completa del mundo mágico, en Fandom. Sus frikadas van en «Behind the scenes».", fuera("https://harrypotter.fandom.com/", "Abrir"))}
        ${fila("Tolkien · One Wiki to Rule Them All", "La de la Tierra Media en Fandom: libros y películas. Tolkien Gateway, la más fiel a los libros, no deja buscar desde una web.", fuera("https://lotr.fandom.com/", "Abrir"))}
      </div>
      <h2>Para los nombres de aquí</h2>
      <div class="tarjeta filas">
        ${fila("Wikipedia en español", "En Marvel y DC: «Lobezno» es Wolverine, y el resumen «En castellano».", fuera("https://es.wikipedia.org/", "Abrir"))}
        ${fila("Las wikis en español", "En Star Wars, Avatar, Harry Potter y Tolkien, sus hermanas en castellano: «Halcón Milenario» es el Millennium Falcon, «Varita de Saúco» es la Elder Wand.", "")}
      </div>
      <p class="nota">Las fichas salen como en cada wiki: en inglés, salvo las de Pokémon. Las escriben sus lectores, con fuentes citadas, y su texto tiene licencia CC BY-SA: cada ficha enlaza su original.</p>`,
    privacidad: () => `<div class="tarjeta filas">
        ${fila("Lo que buscas", "Va a esas wikis, que ven la búsqueda y tu conexión, como al visitarlas. No ven tu cuenta de SweetSuite: no se mandan cookies ni de dónde vienes.", "")}
        ${fila("Lo que se guarda", "Nada. Ni búsquedas ni fichas: lo de «Vistas» se olvida al salir de Friki.", "")}
        ${fila("Las imágenes", "Se cargan de los servidores de las wikis.", "")}
      </div>`,
    cuenta: () => `<div class="tarjeta filas">
        ${fila("Contraseña y clave de recuperación", "Son las de tu cuenta de SweetSuite, para todas tus apps.", '<button class="btn" data-a="irCuenta">Abrir</button>')}
        ${fila("Bloquear", "Vuelve a la entrada de SweetSuite.", '<button class="btn" data-a="bloquear">Bloquear</button>')}
      </div>`,
  };
  FK.vistas.ajustes = {
    html(pestana) {
      const p = SECCIONES[pestana] ? pestana : "fuentes";
      const [, nombre, desc] = PESTANAS.find((x) => x[0] === p);
      return `<section class="cabeza"><h1>Ajustes</h1><p>Friki no guarda nada: no hay token ni repositorio que configurar.</p></section>
        <div class="aj-layout">
          <nav class="aj-nav" aria-label="Secciones de Ajustes">${PESTANAS.map(([id, n]) =>
            `<a href="#ajustes/${id}" class="aj-tab ${id === p ? "activo" : ""}">${n}</a>`).join("")}</nav>
          <div class="aj-body"><h3>${nombre}</h3>${desc ? `<p>${desc}</p>` : ""}${SECCIONES[p]()}</div>
        </div>
        <p class="version-pie">Friki ${VERSION}</p>`;
    },
  };

  Object.assign(FK.acc, {
    irCuenta: () => FK.suite.cuenta(),
    volverSuite: () => { cerrarLateral(); FK.suite.volver(); },
    elegirApp: () => { cerrarLateral(); FK.suite.elegirApp(); },
    irApp: (el) => { cerrarLateral(); FK.suite.abrir(el.dataset.app); },
    bloquear: () => { cerrarLateral(); FK.suite.bloquear(); },
    abrirLateral: () => abrirLateral(),
    cerrarLateral: () => cerrarLateral(),
    menuCuenta() {
      cerrarLateral();
      FK.ui.menu(S.nombre || S.usuario, [
        { texto: "Ajustes de Friki", fn: () => { location.hash = "#ajustes"; } },
        { texto: FK.suite.suelta ? "Tu cuenta" : "Inicio de SweetSuite", fn: () => FK.suite.volver() },
        { texto: "Bloquear", fn: () => { cerrarLateral(); FK.suite.bloquear(); } },
        { texto: "Cerrar sesión", fn: () => { cerrarLateral(); FK.suite.cerrarSesion(); } },
      ]);
    },
  });
  // El buscador de la barra lateral: al pulsar Intro
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && ev.target.id === "buscar-lateral") {
      ev.preventDefault();
      FK.buscar(ev.target.value.trim());
      ev.target.value = "";
      ev.target.blur();
      cerrarLateral();
    }
    // «/» lleva al buscador, como en tantas webs
    if (ev.key === "/" && !ev.metaKey && !ev.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && S.usuario) {
      const i = document.querySelector("#f-buscar input") || $("#buscar-lateral");
      if (i && i.offsetParent) { ev.preventDefault(); i.focus(); i.select(); }
    }
  });

  // ── Arranque desde SweetSuite ──
  function pantallaError(texto) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    $("#login").innerHTML = `<div class="entrada"><span class="entrada-logo">${LOGO}</span><div class="entrada-titulo">Friki</div>
      <div class="entrada-error">${esc(texto)}</div>
      <button type="button" class="entrada-boton" style="margin-top:20px" data-a="volverSuite">Volver a SweetSuite</button></div>`;
  }
  async function entrarEnSuite() {
    const s = await FK.suite.sesion("friki");
    if (!s) { pantallaError("Tu cuenta no tiene Friki."); return; }
    S.usuario = s.usuario;
    S.nombre = s.nombre;
    $("#login").hidden = true;
    $("#app").hidden = false;
    const nombre = S.nombre || S.usuario;
    $("#avatar").textContent = nombre.charAt(0);
    $("#nombre-usuario").textContent = nombre;
    $("#marca-nombre").textContent = nombre;
    if (!location.hash) history.replaceState(null, "", "#buscar");
    render();
    pintarEstado();
  }

  // Un estallido de cómic con un rayo dentro
  const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path fill-rule="evenodd" d="M32 3l6.2 11.6L50 8.3l-1.4 13.2 12.2 5.3-10.5 8.1 6.6 11.5-13.1-1.6L41.6 58 32 49.1 22.4 58l-2.2-13.2-13.1 1.6 6.6-11.5L3.2 26.8l12.2-5.3L14 8.3l11.8 6.3L32 3Zm2.6 14.4-12.4 18.2h8.4l-2.8 13 12.4-18.4h-8.6l3-12.8Z"/></svg>`;

  function iniciar() {
    if (!FK.suite) return;                 // fuera de SweetSuite: suite-puente.js ya se va
    $("#marca").insertAdjacentHTML("afterbegin", LOGO);
    $("#marca-lateral").insertAdjacentHTML("afterbegin", LOGO);
    $("#nav-lateral").innerHTML = [...document.querySelectorAll(".tabs a")].filter((a) => a.dataset.tab !== "ajustes").map((a) => a.outerHTML).join("");
    const ICONOS = { taberna: '<path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9L12 2.5Z"/><circle cx="9.5" cy="9.5" r="1.1"/><circle cx="14.5" cy="9.5" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="9.5" cy="14.5" r="1.1"/><circle cx="14.5" cy="14.5" r="1.1"/>',
      ironrack: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>', solvento: '<circle cx="9" cy="9" r="5.5"/><path d="M14.6 9.6a5.5 5.5 0 1 1-5 6.8"/><path d="M9 6.8v4.4M7.2 9h3.6"/>',
      agora: '<path d="M3.5 9.5 12 4.5l8.5 5"/><path d="M4.5 20h15M6.5 11v6.5M10 11v6.5M14 11v6.5M17.5 11v6.5"/>',
      polilingo: '<path d="M5.5 20.5v-11a6 6 0 0 1 6-6h2a6 6 0 0 1 0 12h-8"/><path d="M9.4 9.5h.01M12.5 9.5h.01M15.6 9.5h.01"/>' };
    $("#nav-suite").innerHTML = `<a href="#" data-a="volverSuite"><svg viewBox="0 0 24 24"><use href="#i-suite"/></svg>Inicio</a>` +
      FK.suite.apps().filter((a) => a.id !== "friki").map((a) =>
        `<a href="#" data-a="irApp" data-app="${esc(a.id)}"><svg viewBox="0 0 24 24">${ICONOS[a.id] || '<use href="#i-suite"/>'}</svg>${esc(a.nombre)}</a>`).join("");
    if (FK.suite.suelta) {
      $("#nav-suite").hidden = $("#nav-suite").previousElementSibling.hidden = true;
      document.querySelectorAll('[data-a="elegirApp"]').forEach((b) => { b.hidden = true; });
    }
    $("#version").textContent = VERSION;
    entrarEnSuite();
  }

  FK.app = { render, contarVistas, VERSION };
  iniciar();
})();
