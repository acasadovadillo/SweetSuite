/*
 * Polilingo — Las vistas: elegir idioma, Aprender, un tema, el alfabeto,
 * Palabras y Progreso. Las lecciones y el repaso están en practica.js.
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const { esc } = PL.u, U = PL.u, A = PL.almacen, E = PL.estudio, M = PL.motor, $ = PL.ui.$;
  const S = A.S;

  const svg = (d, c) => `<svg viewBox="0 0 24 24" ${c ? `class="${c}"` : ""} aria-hidden="true">${d}</svg>`;
  const I = {
    altavoz: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
    lento: svg('<circle cx="12" cy="12.5" r="8"/><path d="M12 8v4.5l3 2"/>'),
    flecha: svg('<path d="m9 5 7 7-7 7"/>', "flecha"),
    abajo: svg('<path d="m6 9 6 6 6-6"/>'),
    ok: svg('<path d="M20 6 9 17l-5-5"/>'),
    atras: svg('<path d="M15 5l-7 7 7 7"/>'),
    mas: svg('<path d="M12 5v14M5 12h14"/>'),
  };

  // ── Texto en otro idioma ──
  // En japonés, la lectura en kana va encima de los kanji (furigana)
  function ext(x, id, clase = "") {
    const L = PL.idiomas[id];
    const dentro = x.trozos ? x.trozos.map((t, i) => (t === x.kana[i] ? esc(t) : `<ruby>${esc(t)}<rt>${esc(x.kana[i])}</rt></ruby>`)).join("") : esc(x.texto);
    return `<span class="ext ext-${id} ${clase}" lang="${id}"${L.dir ? ' dir="rtl"' : ""}>${dentro}</span>`;
  }
  const verLectura = () => S.doc.ajustes.lectura !== false;
  const lectura = (x, clase = "") => (x.lectura && verLectura() ? `<span class="lectura ${clase}">${esc(x.lectura)}</span>` : "");
  // El botón de oírlo (nada si este dispositivo no tiene voz en ese idioma)
  const oir = (x, id, clase = "") => (PL.voz.hay(id) ? `<button type="button" class="icono oir ${clase}" data-a="oir" data-k="${esc(x.id)}" aria-label="Escuchar ${esc(x.es)}" title="Escuchar">${I.altavoz}</button>` : "");
  const puntos = (p) => { const n = p ? p.nivel : 0; return `<span class="nivel" role="img" aria-label="${n ? "Nivel " + n + " de " + M.TOPE : "Sin aprender"}" title="${n ? "Nivel " + n + " de " + M.TOPE : "Sin aprender"}">${Array.from({ length: M.TOPE }, (_, i) => `<i class="${i < n ? "si" : ""}"></i>`).join("")}</span>`; };
  const barra = (n, de, texto) => `<div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="${de}" aria-valuenow="${n}" aria-label="${esc(texto)}"><i style="width:${de ? (100 * n) / de : 0}%"></i></div>`;
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);

  // La cabecera de cada página, con el idioma que se estudia a la derecha
  function cabeza(titulo, texto) {
    const L = E.actual();
    return `<section class="cabeza con-idioma"><h1>${titulo}</h1>
      <a class="idioma-btn" href="#idiomas" aria-label="Estudias ${esc(L.nombre)}. Cambiar de idioma" title="Cambiar de idioma"><b lang="${L.id}">${L.sello}</b>${esc(L.nombre)}${I.abajo}</a>${texto ? `<p>${texto}</p>` : ""}</section>`;
  }

  // ── Elegir idioma: seis saludos ──
  PL.vistas.idiomas = {
    html() {
      const hay = E.actual();
      return `<section class="cabeza"><h1>${hay ? "Idiomas" : "¿Qué idioma quieres aprender?"}</h1>
        <p>${hay ? "Cada uno guarda su progreso: puedes cambiar cuando quieras." : "Puedes llevar varios a la vez y cambiar cuando quieras. Cada uno guarda su progreso."}</p></section>
        <div class="saludos">${E.ORDEN.map((id) => {
          const L = PL.idiomas[id], x = L.items[0], c = E.cuenta(id);
          return `<button type="button" class="saludo ${hay && hay.id === id ? "elegido" : ""}" data-a="ponIdioma" data-id="${id}" ${hay && hay.id === id ? 'aria-current="true"' : ""}>
            <span class="saludo-voz ext-${id}" lang="${id}"${L.dir ? ' dir="rtl"' : ""}>${esc(x.texto)}</span>
            <span class="saludo-nombre">${esc(L.nombre)}</span>
            <span class="saludo-pie">${c.aprendidas ? c.aprendidas + " de " + c.total + " aprendidas" : x.lectura ? "se lee «" + esc(x.lectura) + "»" : esc(L.propio)}</span></button>`;
        }).join("")}</div>`;
    },
  };

  // ── Aprender ──
  PL.vistas.aprender = {
    html() {
      const L = E.actual(), c = E.cuenta(L.id), h = E.hechas(), tocan = E.tocan(L.id).length, p = E.proxima(L.id);
      const conAlfabeto = E.tieneAlfabeto(L.id) && c.letras < E.letras[L.id].length;
      const sigue = p ? `<a class="tarjeta sigue" href="#practica/leccion/${L.id}:${p.tema.id}:${p.parte}">
          <span class="sigue-sello" lang="${L.id}" aria-hidden="true">${L.sello}</span>
          <span class="sigue-texto"><small>${c.aprendidas ? "Sigue por aquí" : "Empieza por aquí"}</small><b>${esc(p.tema.nombre)}</b><span>${E.PARTES[p.parte]}</span></span>
          <span class="btn primario">${c.aprendidas ? "Continuar" : "Empezar"}</span></a>`
        : `<div class="tarjeta"><h3>Has hecho las 42 lecciones</h3><p class="suave">Ahora toca que no se olviden: sigue con el repaso y añade tus propias palabras en <a class="enlace" href="#palabras">Palabras</a>.</p></div>`;
      return `${cabeza(esc(L.nombre), esc(L.intro))}
        ${sigue}
        ${tocan || conAlfabeto ? `<div class="tarjeta filas">
          ${tocan ? `<a class="fila enlace-fila" href="#practica/repaso"><div class="fila-texto"><b>Repasar ${plural(tocan, "palabra", "palabras")}</b><span>Te tocan hoy, antes de que se olviden.</span></div>${I.flecha}</a>` : ""}
          ${conAlfabeto ? `<a class="fila enlace-fila" href="#letras"><div class="fila-texto"><b>${esc(L.alfabeto)}</b><span>${c.letras ? c.letras + " de " + c.totalLetras + " signos aprendidos." : "Aprenderlo pronto hace que todo lo demás cueste menos."}</span></div>${I.flecha}</a>` : ""}
        </div>` : ""}
        <h2>Temas</h2>
        <div class="temas">${PL.temas.map((t) => {
          const n = [0, 1, 2].map((i) => h.has(L.id + ":" + t.id + ":" + i)), x = L.items.find((y) => y.tema === t.id);
          const van = n.filter(Boolean).length;
          return `<a class="tarjeta tema" href="#tema/${t.id}"><span class="tema-texto"><b>${esc(t.nombre)}</b><span class="ext-${L.id}" lang="${L.id}"${L.dir ? ' dir="rtl"' : ""}>${esc(x.texto)}</span></span>
            <span class="tramos" role="img" aria-label="${van} de 3 lecciones hechas">${n.map((si) => `<i class="${si ? "si" : ""}"></i>`).join("")}</span></a>`;
        }).join("")}</div>`;
    },
  };

  // ── Un tema: sus lecciones, la nota y todo lo que se aprende ──
  function fila(x, id, p, sinNivel) {
    return `<li class="pal">${oir(x, id)}<button type="button" class="pal-texto" data-a="verPalabra" data-k="${esc(x.id)}">
      ${ext(x, id)}${lectura(x)}<span class="pal-es">${esc(x.es)}</span></button>${sinNivel ? "" : puntos(p)}</li>`;
  }
  PL.vistas.tema = {
    html(idt) {
      const L = E.actual(), t = PL.temas.find((y) => y.id === idt) || PL.temas[0], h = E.hechas(), niv = E.niveles();
      const xs = L.items.filter((x) => x.tema === t.id), sig = [0, 1, 2].find((i) => !h.has(L.id + ":" + t.id + ":" + i));
      return `<a class="volver" href="#aprender">${I.atras}Temas</a>
        ${cabeza(esc(t.nombre))}
        <div class="tarjeta filas">${E.PARTES.map((n, i) => {
          const si = h.has(L.id + ":" + t.id + ":" + i), xs2 = E.deLeccion(L.id, t.id, i);
          return `<div class="fila"><div class="fila-texto"><b>${n}${si ? `<em class="hecha">${I.ok}Hecha</em>` : ""}</b><span>${esc(xs2.slice(0, i === 2 ? 2 : 5).map((x) => x.es.replace(/\.$/, "")).join(", "))}${i === 2 ? "…" : ""}</span></div>
            <div class="fila-control"><a class="btn ${i === sig ? "primario" : ""}" href="#practica/leccion/${L.id}:${t.id}:${i}" aria-label="${si ? "Repetir" : "Empezar"}: ${n}">${si ? "Repetir" : "Empezar"}</a></div></div>`;
        }).join("")}</div>
        <h2>Para saber más</h2><p class="nota-tema">${L.notas[t.id]}</p>
        <h2>Palabras</h2><ul class="lista-pal">${xs.filter((x) => x.tipo === "p").map((x) => fila(x, L.id, niv.get(x.id))).join("")}</ul>
        <h2>Frases</h2><ul class="lista-pal">${xs.filter((x) => x.tipo === "f").map((x) => fila(x, L.id, niv.get(x.id))).join("")}</ul>
        ${avisoVoz(L)}`;
    },
  };
  const avisoVoz = (L) => (PL.voz.hay(L.id) ? "" : `<p class="nota">Este dispositivo no tiene voz en ${esc(L.nombre.toLowerCase())}, así que no hay altavoces ni ejercicios de escuchar. Se añade en los ajustes del sistema: en el Mac y el iPhone, en Accesibilidad › Contenido leído › Voces.</p>`);

  // ── El alfabeto (o los sonidos) y las palabras que engañan ──
  let parteLetras = "letras";
  PL.vistas.letras = {
    html() {
      const L = E.actual(), niv = E.niveles(), practica = E.tieneAlfabeto(L.id), todas = E.letras[L.id];
      const sel = `<div class="segmentado" role="group" aria-label="Qué ver"><button type="button" class="${parteLetras === "letras" ? "activo" : ""}" aria-pressed="${parteLetras === "letras"}" data-a="parteLetras" data-p="letras">${esc(L.alfabeto)}</button><button type="button" class="${parteLetras === "pistas" ? "activo" : ""}" aria-pressed="${parteLetras === "pistas"}" data-a="parteLetras" data-p="pistas">${esc(L.pistas.titulo)}</button></div>`;
      if (parteLetras === "pistas") return `${cabeza(esc(L.pistas.titulo), esc(L.pistas.desc))}${sel}
        <ul class="lista-pal pistas">${L.pistas.items.map(([t, lec, es], i) => `<li class="pal">${PL.voz.hay(L.id) ? `<button type="button" class="icono oir" data-a="oirTexto" data-t="${esc(t)}" aria-label="Escuchar ${esc(t)}" title="Escuchar">${I.altavoz}</button>` : ""}<span class="pal-texto"><span class="ext ext-${L.id}" lang="${L.id}"${L.dir ? ' dir="rtl"' : ""}>${esc(t)}</span>${lec ? `<span class="lectura">${esc(lec)}</span>` : ""}<span class="pal-es">${esc(es)}</span></span></li>`).join("")}</ul>`;
      let grupo = "", n = 0;
      return `${cabeza(esc(L.alfabeto), practica ? "Toca un signo para oírlo. Se practican por grupos pequeños y luego vuelven en el repaso." : "Lo que cambia respecto al español. Toca una tarjeta para oír el ejemplo.")}${sel}
        ${L.letras.map((g, gi) => {
          const xs = todas.slice(n, n + g.items.length); n += g.items.length;
          const titulo = g.grupo && g.grupo !== grupo ? `<h3 class="grupo-letras">${esc((grupo = g.grupo))}</h3>` : "";
          const sabe = xs.filter((x) => niv.get(x.id)).length;
          return `${titulo}<div class="seccion-cab"><span>${esc(g.nombre)}</span>${practica ? `<a class="enlace" href="#practica/letras/${gi}">${sabe === xs.length ? "Practicar otra vez" : "Practicar"}</a>` : ""}</div>
            ${g.nota ? `<p class="seccion-desc">${esc(g.nota)}</p>` : ""}
            <div class="${practica ? "letras letras-" + L.id : "sonidos"}">${xs.map((x) => practica
              ? `<button type="button" class="letra ${niv.get(x.id) ? "sabida" : ""}" data-a="verLetra" data-k="${esc(x.id)}"><span class="ext-${L.id}" lang="${L.id}">${esc(x.texto)}</span><small>${esc(x.es)}</small></button>`
              : `<button type="button" class="tarjeta sonido" data-a="oir" data-k="${esc(x.id)}"><b>${esc(x.texto)}</b><span>${esc(x.es)}</span><small>${esc(x.nota)}</small><em><span lang="${L.id}">${esc(x.ej)}</span> · ${esc(x.ejes)}</em></button>`).join("")}</div>`;
        }).join("")}${avisoVoz(L)}`;
    },
  };

  // ── Palabras: buscar en todo el idioma ──
  let filtro = "todas", busca = "";
  const FILTROS = [["todas", "Todas"], ["aprendidas", "Aprendidas"], ["cuestan", "Las que cuestan"], ["mias", "Mías"]];
  function lista() {
    const L = E.actual(), niv = E.niveles(), q = M.limpia(busca);
    const xs = E.todas(L.id).filter((x) => {
      const p = niv.get(x.id);
      if (filtro === "aprendidas" && !(p && p.nivel)) return false;
      if (filtro === "cuestan" && !(p && (p.fallos || 0) >= 1 && p.nivel < M.DOMINADA)) return false;
      if (filtro === "mias" && !x.mia) return false;
      return !q || [x.texto, x.es, x.lectura || "", x.kana ? x.kana.join("") : ""].some((t) => M.limpia(t).includes(q));
    });
    if (xs.length) return `<p class="nota cuantas">${plural(xs.length, "resultado", "resultados")}</p><ul class="lista-pal">${xs.map((x) => fila(x, L.id, niv.get(x.id))).join("")}</ul>`;
    const por = { aprendidas: "Aún no has aprendido ninguna. Empieza una lección y aparecerán aquí.", cuestan: "Ninguna se te resiste. Aquí salen las que falles.", mias: "Aquí van las palabras que añadas tú. Entran solas en el repaso." };
    return `<p class="vacio">${q ? "Nada con «" + esc(busca) + "». Prueba en español o en " + esc(L.nombre.toLowerCase()) + "." : por[filtro] || ""}</p>`;
  }
  PL.vistas.palabras = {
    html() {
      return `${cabeza("Palabras", "Toca una palabra para verla en los seis idiomas.")}
        <div class="buscar-fila"><input type="search" class="buscador" id="busca-pal" data-on="buscaPal" value="${esc(busca)}" placeholder="Buscar en español o en ${esc(E.actual().nombre.toLowerCase())}…" aria-label="Buscar palabras" autocomplete="off">
          <button type="button" class="btn" data-a="nuevaPalabra">${I.mas}Añadir</button></div>
        <div class="chips desliza">${FILTROS.map(([f, n]) => `<button type="button" class="chip ${f === filtro ? "activo" : ""}" aria-pressed="${f === filtro}" data-a="filtroPal" data-f="${f}">${n}</button>`).join("")}</div>
        <div id="lista-pal">${lista()}</div>`;
    },
  };

  // ── Progreso: lo hecho, sin rachas ni presión ──
  PL.vistas.progreso = {
    html() {
      const ids = E.ORDEN, c = Object.fromEntries(ids.map((id) => [id, E.cuenta(id)]));
      const suma = (k) => ids.reduce((s, id) => s + c[id][k], 0);
      const ms = S.doc.sesiones.reduce((s, x) => s + (x.ms || 0), 0), ult = S.doc.sesiones.slice(-6).reverse();
      const NOM = { leccion: "Lección", repaso: "Repaso", letras: "Alfabeto" };
      return `<section class="cabeza"><h1>Progreso</h1><p>Lo que llevas en todos tus idiomas.</p></section>
        <div class="stats"><div class="stat"><span>Aprendidas</span><b>${suma("aprendidas")}</b><small>palabras y frases</small></div>
          <div class="stat"><span>Dominadas</span><b>${suma("dominadas")}</b><small>ya muy sabidas</small></div>
          <div class="stat"><span>Tiempo</span><b>${ms ? U.duracion(ms) : "0 min"}</b><small>${plural(S.doc.sesiones.length, "sesión", "sesiones")}</small></div></div>
        <h2>Por idioma</h2>
        <div class="tarjeta filas">${ids.map((id) => {
          const L = PL.idiomas[id], n = c[id], t = E.tocan(id).length;
          return `<button type="button" class="fila fila-idioma" data-a="ponIdioma" data-id="${id}"><b class="sello" lang="${id}">${L.sello}</b>
            <div class="fila-texto"><b>${esc(L.nombre)}</b><span>${n.aprendidas} de ${n.total}${E.tieneAlfabeto(id) ? " · " + n.letras + " de " + n.totalLetras + " signos" : ""}${t ? " · " + t + " por repasar" : ""}</span>${barra(Math.min(n.aprendidas, n.total), n.total, L.nombre)}</div></button>`;
        }).join("")}</div>
        ${ult.length ? `<h2>Últimas sesiones</h2><div class="tarjeta filas">${ult.map((s) => `<div class="fila"><div class="fila-texto"><b>${NOM[s.tipo] || "Sesión"} de ${esc((PL.idiomas[s.idioma] || { nombre: "" }).nombre.toLowerCase())}</b><span>${esc(U.fecha(s.t))} · ${U.duracion(s.ms)}</span></div><div class="fila-control suave">${s.bien} de ${s.total}</div></div>`).join("")}</div>` : ""}`;
    },
  };

  // ── Una palabra, en los seis idiomas ──
  function verPalabra(k) {
    const id = k.split(":")[0], x = E.cosa(k), p = E.niveles().get(k);
    if (!x) return;
    const hermanas = x.mia ? [] : E.ORDEN.filter((o) => o !== id).map((o) => [o, PL.idiomas[o].porId[o + k.slice(k.indexOf(":"))]]).filter((h) => h[1]);
    const hoy = U.dia();
    PL.ui.hoja(`<div class="ficha"><div class="ficha-grande">${ext(x, id, "grande")}${x.lectura ? `<span class="lectura">${esc(x.lectura)}</span>` : ""}<span class="pal-es">${esc(x.es)}</span></div>
      ${PL.voz.hay(id) ? `<div class="botones"><button type="button" class="btn" data-a="oir" data-k="${esc(k)}">${I.altavoz}Escuchar</button><button type="button" class="btn" data-a="oirLento" data-k="${esc(k)}">${I.lento}Despacio</button></div>` : ""}
      <p class="nota ficha-nivel">${puntos(p)} ${p && p.nivel ? (p.toca <= hoy ? "Te toca repasarla hoy." : "La repasas el " + esc(U.corta(U.fechaDe(p.toca))) + ".") : "Aún no la has aprendido."}</p>
      ${hermanas.length ? `<h2>En los otros idiomas</h2><ul class="lista-pal">${hermanas.map(([o, y]) => `<li class="pal">${oir(y, o) || `<b class="sello" lang="${o}">${PL.idiomas[o].sello}</b>`}<span class="pal-texto">${ext(y, o)}${lectura(y)}<span class="pal-es">${esc(PL.idiomas[o].nombre)}${y.es !== x.es ? ": " + esc(y.es) : ""}</span></span></li>`).join("")}</ul>` : ""}
      ${x.mia ? `<div class="botones"><button type="button" class="btn texto-peligro" data-a="quitarPalabra" data-k="${esc(k)}">Quitar esta palabra</button></div>` : ""}
      <div class="botones"><button type="button" class="btn" data-a="_cerrarVelo">Cerrar</button></div></div>`);
  }
  function verLetra(k) {
    const id = k.split(":")[0], x = E.cosa(k);
    if (!x) return;
    PL.voz.decir(x.voz, id);
    PL.ui.hoja(`<div class="ficha"><div class="ficha-grande">${ext(x, id, "grande")}<span class="lectura">${esc(x.es)}</span>${x.nota ? `<span class="pal-es">${esc(x.nota)}</span>` : ""}</div>
      ${x.formas ? `<h2>Según su sitio en la palabra</h2><div class="formas">${x.formas.map((f, i) => `<span><b class="ext-ar" lang="ar" dir="rtl">${esc(f)}</b><small>${(x.formas.length === 3 ? ["Al principio", "En medio", "Al final"] : ["Suelta", "Unida a la anterior"])[i]}</small></span>`).join("")}</div>` : ""}
      ${x.ej ? `<p class="nota centro">Como en <b class="ext-${id}" lang="${id}">${esc(x.ej)}</b>, «${esc(x.ejes)}».</p>` : ""}
      <div class="botones">${PL.voz.hay(id) ? `<button type="button" class="btn" data-a="oir" data-k="${esc(k)}">${I.altavoz}Escuchar</button>` : ""}<button type="button" class="btn" data-a="_cerrarVelo">Cerrar</button></div></div>`);
  }

  Object.assign(PL.acc, {
    ponIdioma(el) { A.cambiarAjustes((a) => { a.idioma = el.dataset.id; }, { render: false }); filtro = "todas"; busca = ""; parteLetras = "letras"; if (location.hash === "#aprender") PL.app.render(true); else location.hash = "#aprender"; },
    oir: (el) => { const x = E.cosa(el.dataset.k); if (x) PL.voz.decir(x.voz, el.dataset.k.split(":")[0]); },
    oirLento: (el) => { const x = E.cosa(el.dataset.k); if (x) PL.voz.decir(x.voz, el.dataset.k.split(":")[0], true); },
    oirTexto: (el) => PL.voz.decir(el.dataset.t, E.actual().id),
    parteLetras: (el) => { parteLetras = el.dataset.p; PL.app.render(true); },
    verPalabra: (el) => verPalabra(el.dataset.k),
    verLetra: (el) => verLetra(el.dataset.k),
    filtroPal: (el) => { filtro = el.dataset.f; PL.app.render(true); },
    buscaPal: (el) => { busca = el.value; $("#lista-pal").innerHTML = lista(); },
    nuevaPalabra() {
      const L = E.actual();
      PL.ui.hoja(`<h3>Añadir una palabra</h3><form class="form" id="f-palabra">
        <label>En ${esc(L.nombre.toLowerCase())}<input name="texto" required maxlength="120" lang="${L.id}"${L.dir ? ' dir="rtl"' : ""} autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        ${E.tieneAlfabeto(L.id) ? `<label>Cómo se lee, en letras latinas (si quieres)<input name="lectura" maxlength="120" autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ""}
        <label>En español<input name="es" required maxlength="120" autocomplete="off"></label>
        <div class="botones"><button type="button" class="btn" data-a="_cerrarVelo">Cancelar</button><button class="btn primario">Añadir</button></div></form>`);
      $("#f-palabra").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const f = ev.target, texto = f.texto.value.trim(), es = f.es.value.trim();
        if (!texto || !es) return;
        const id = L.id + ":m:" + U.uid(), t = Date.now();
        PL.ui.cerrarHoja();
        A.cambiar((d) => {
          d.propias.push({ id, idioma: L.id, texto, lectura: f.lectura ? f.lectura.value.trim() : "", es, creado: t, mod: t });
          d.palabras.push({ id, nivel: 0, toca: U.dia(), fallos: 0, creado: t, mod: t });
        });
        PL.ui.aviso("Añadida: te tocará en el próximo repaso");
      });
    },
    async quitarPalabra(el) {
      const k = el.dataset.k;
      if (!(await PL.ui.confirmar("¿Quitar esta palabra?", { detalle: "Se borra también lo que llevas aprendido de ella.", si: "Quitar", peligro: true }))) return;
      A.borrar("palabras", k, { render: false });
      A.borrar("propias", k);
    },
  });

  PL.piezas = { I, svg, ext, lectura, verLectura, oir, puntos, barra, plural, cabeza, avisoVoz };
  PL.palabras = { buscar(q) { busca = q; filtro = "todas"; if (location.hash === "#palabras") PL.app.render(true); else location.hash = "#palabras"; } };
})();
