/*
 * Raíces — Las vistas: el árbol, las personas y la ficha de cada
 * una, los lugares y los documentos.
 *
 * Cada vista es { html(arg), alPintar(arg) } y se elige por el hash
 * (#arbol/<id>, #personas, #persona/<id>, #lugares,
 * #documentos, #documento/<id>). Lo que se toca dispara una acción de RZ.acc
 * (data-a); los formularios están en editar.js.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const U = RZ.u, A = RZ.almacen, M = RZ.modelo, F = RZ.fechas, esc = U.esc, $ = RZ.ui.$;
  const S = A.S;

  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    arbol: svg('<path d="M8 15a3.5 3.5 0 0 1-2-6.4 3 3 0 0 1 3-4.1 3 3 0 0 1 6 0 3 3 0 0 1 3 4.1 3.5 3.5 0 0 1-2 6.4Z"/><path d="M12 15v7M12 19.5 9 22M12 19.5l3 2.5"/>'),
    personas: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-3.6 3.3-5.5 6.5-5.5s5.8 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.3 14.8c1.7.8 2.8 2.5 3.2 5.2"/>'),
    lugares: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>'),
    documentos: svg('<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-10L14 3.5Z"/><path d="M14 3.5v5h5M8.5 13h7M8.5 16.5h5"/>'),
    mas: svg('<path d="M12 5v14M5 12h14"/>'),
    menos: svg('<path d="M5 12h14"/>'),
    centrar: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>'),
    ampliar: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    reducir: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
    editar: svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>'),
    ojo: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'),
    buscar: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    mas3: svg('<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>'),
    clip: svg('<path d="m20.5 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l8-8"/>'),
    abrir: svg('<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'),
    volver: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
  };
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
  const cabeza = (titulo, texto, extra = "") => `<section class="cabeza"><div><h1>${titulo}</h1>${texto ? `<p>${texto}</p>` : ""}</div>${extra}</section>`;
  const foto = (p, clase) => RZ.arbol.foto(p, clase);
  // Una persona en una lista: foto, nombre y años; lleva a su ficha
  // (con «accion», un botón al lado del enlace: nunca uno dentro de otro)
  const filaPersona = (p, extra = "", accion = "") => {
    if (!p) return "";
    const dentro = `${foto(p)}<span class="pf-texto"><b>${esc(M.nombre(p))}${M.alias(p) ? ` <i class="alias">«${esc(M.alias(p))}»</i>` : ""}</b><small>${esc([M.anos(p), extra].filter(Boolean).join(" · ") || "\u00a0")}</small></span>`;
    return accion ? `<div class="persona-fila con-accion"><a class="pf-enlace" href="#persona/${esc(p.id)}">${dentro}</a>${accion}</div>`
      : `<a class="persona-fila" href="#persona/${esc(p.id)}">${dentro}</a>`;
  };
  const hecho = (h) => [F.mostrar(h && h.fecha), h && h.lugar].filter(Boolean).join(" · ");

  // ¿A quién se mira? El del hash, el último, «yo» o el primero
  let ultimo = null;
  function foco(arg) {
    const d = S.doc;
    const id = [arg, ultimo, d.ajustes.yo, d.personas[0] && d.personas[0].id].find((x) => x && M.persona(d, x));
    if (id) ultimo = id;
    return id || null;
  }
  const ajuste = (k, def) => (S.doc.ajustes[k] != null ? S.doc.ajustes[k] : def);
  // Desde quién se dibuja el árbol: siempre uno mismo (o, si aún no está, el
  // primero). Así el árbol es siempre el mismo, toques a quien toques.
  const raizArbol = () => [S.doc.ajustes.yo, S.doc.personas[0] && S.doc.personas[0].id].find((x) => x && M.persona(S.doc, x)) || null;

  // ── Vacío: el primer paso ──
  const bienvenida = () => `${cabeza("Tu árbol", "Empieza por ti y ve subiendo: tus padres, tus abuelos, sus padres…")}
    <div class="tarjeta bienvenida">
      <span class="bienvenida-icono">${I.arbol}</span>
      <p class="bienvenida-titulo">Aún no hay nadie</p>
      <p class="suave">Añade a la primera persona (lo normal es empezar por ti) o trae el árbol que ya tengas en MyHeritage, FamilySearch, Ancestry o Geni con un archivo GEDCOM.</p>
      <div class="botones"><button class="btn primario" data-a="nuevaPersona" data-yo="1">${I.mas}Empezar por mí</button>
        <label class="btn">Importar GEDCOM<input type="file" accept=".ged,.gedcom,text/plain" data-cambio="importarGedcom" hidden></label></div>
    </div>`;

  // ── El árbol ──
  // Dos modos: «ver» (la vista previa: tocar a alguien lo pone en el centro)
  // y «editar» (tocar a alguien lo elige y salen los botones para editarlo o
  // añadirle familia). El modo y la persona elegida duran lo que la sesión.
  let vistaArbol = null, modoArbol = "ver", elegidoArbol = null, claveArbol = "", marcadoArbol = null, completoArbol = false;
  // Vista previa / Editar (arriba, y también dentro de la pantalla completa)
  const modos = () => `<div class="segmentado modo-arbol" role="radiogroup" aria-label="Modo del árbol">${[["ver", I.ojo + "Vista previa"], ["editar", I.editar + "Editar"]].map(([k, t]) =>
    `<button type="button" class="${modoArbol === k ? "activo" : ""}" data-a="modoArbol" data-v="${k}" role="radio" aria-checked="${modoArbol === k}">${t}</button>`).join("")}</div>`;
  RZ.vistas.arbol = {
    html(arg) {
      const d = S.doc, id = foco(arg);
      if (!id) return bienvenida();
      const p = M.persona(d, id);
      const rel = M.parentesco(d, d.ajustes.yo, id);
      return `<div class="arbol-cab">
          <button type="button" class="arbol-quien" data-a="elegirPersona" data-ir="arbol">${foto(p)}<span><b>${esc(M.nombre(p))}</b><small>${esc([rel, M.anos(p)].filter(Boolean).join(" · ") || "Toca para buscar a otra persona")}</small></span>${I.buscar}</button>
          <div class="arbol-controles">
            ${modos()}
            <button type="button" class="icono" data-a="centrarArbol" aria-label="Verlo entero" title="Verlo entero">${I.centrar}</button>
            <a class="btn" href="#persona/${esc(id)}">Ficha</a></div>
        </div>
        <div class="arbol-marco${completoArbol ? " completo" : ""}">
        ${completoArbol ? `<div class="arbol-modo-completo">${modos()}</div>` : ""}
        <div class="arbol-caja" id="arbol-caja" tabindex="0" aria-label="El árbol de la familia entero. Arrastra para moverte; con la rueda o pellizcando, acercas y alejas."></div>
        <div class="arbol-zoom"><button type="button" class="icono" data-a="pantallaArbol" aria-label="${completoArbol ? "Salir de la pantalla completa" : "Pantalla completa"}" title="${completoArbol ? "Salir de la pantalla completa (Esc)" : "Pantalla completa"}">${completoArbol ? I.reducir : I.ampliar}</button><button type="button" class="icono" data-a="zoomArbol" data-f="1.2" aria-label="Acercar">${I.mas}</button><button type="button" class="icono" data-a="zoomArbol" data-f="0.83" aria-label="Alejar">${I.menos}</button></div>
        </div>
        <p class="nota arbol-ayuda">${modoArbol === "editar"
          ? "Toca a alguien para elegirlo: a su alrededor salen los botones para añadirle padre, madre, pareja, hermanos o hijos, y el lápiz para editarlo."
          : "Salen todas las personas, siempre con el árbol entero. Toca a alguien para marcarlo; tócalo otra vez para ver su ficha. Para añadir o cambiar a alguien, pasa a <b>Editar</b>."}</p>`;
    },
    alPintar(arg) {
      const id = foco(arg), raiz = raizArbol(), caja = $("#arbol-caja");
      if (!id || !raiz || !caja) return;
      // El árbol es siempre el mismo: al volver a pintarlo (al tocar a alguien,
      // al añadir a alguien, al sincronizar) la vista no salta; solo se mueve
      // hasta la persona marcada si no se ve
      const clave = [raiz, modoArbol].join("|"), vista = clave === claveArbol && vistaArbol ? vistaArbol.estado() : null;
      if (elegidoArbol && !M.persona(S.doc, elegidoArbol)) elegidoArbol = null;
      vistaArbol = RZ.arbol.montar(caja, S.doc, raiz, { modo: modoArbol, marcado: id, elegido: elegidoArbol || id, vista });
      if (id !== marcadoArbol || !vista) vistaArbol.irA(id, !!vista);
      claveArbol = clave; marcadoArbol = id;
    },
  };

  // ── Las personas ──
  let busca = "", orden = "apellidos", apellido = "";
  function apellidosFrecuentes(d) {
    const m = new Map();
    d.personas.forEach((p) => { const a = (p.apellidos || "").split(/\s+/)[0]; if (a) m.set(a, (m.get(a) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es")).slice(0, 10);
  }
  RZ.vistas.personas = {
    html() {
      const d = S.doc;
      if (!d.personas.length) return bienvenida();
      const q = F.sinAcentos(busca);
      let xs = d.personas.filter((p) => (!q || F.sinAcentos(M.buscable(p) + " " + (p.nacimiento.lugar || "") + " " + (p.ocupacion || "")).includes(q)) &&
        (!apellido || (p.apellidos || "").split(/\s+/)[0] === apellido));
      const cmp = orden === "nacimiento" ? (a, b) => F.orden(a.nacimiento.fecha) - F.orden(b.nacimiento.fecha) || M.nombre(a).localeCompare(M.nombre(b), "es")
        : orden === "nombre" ? (a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es") || (a.apellidos || "").localeCompare(b.apellidos || "", "es")
          : (a, b) => (a.apellidos || "~").localeCompare(b.apellidos || "~", "es") || (a.nombre || "").localeCompare(b.nombre || "", "es");
      xs = xs.sort(cmp);
      const ap = apellidosFrecuentes(d);
      const yo = d.ajustes.yo;
      return `${cabeza("Personas", `${plural(d.personas.length, "persona", "personas")} · ${plural(M.generaciones(d), "generación", "generaciones")}`,
          `<button class="btn primario" data-a="nuevaPersona">${I.mas}Añadir persona</button>`)}
        <div class="lista-cab">
          <label class="rz-buscar">${I.buscar}<input type="search" id="buscar-personas" placeholder="Nombre, alias, lugar u oficio…" value="${esc(busca)}" data-on="buscarPersonas" aria-label="Buscar personas" autocomplete="off"></label>
          <select class="selector" data-cambio="ordenPersonas" aria-label="Ordenar">${[["apellidos", "Por apellidos"], ["nombre", "Por nombre"], ["nacimiento", "Por nacimiento"]].map(([k, t]) => `<option value="${k}" ${k === orden ? "selected" : ""}>${t}</option>`).join("")}</select>
        </div>
        ${ap.length > 1 ? `<div class="chips" role="group" aria-label="Apellidos">${ap.map(([a, n]) => `<button type="button" class="chip ${a === apellido ? "activo" : ""}" data-a="filtroApellido" data-k="${esc(a)}" aria-pressed="${a === apellido}">${esc(a)} <small>${n}</small></button>`).join("")}</div>` : ""}
        <div class="tarjeta lista" id="lista-personas">${xs.length ? xs.map((p) => filaPersona(p, [p.id === yo ? "Tú" : M.parentesco(d, yo, p.id), p.nacimiento.lugar].filter(Boolean).join(" · "))).join("") : '<p class="vacio">Nadie con eso.</p>'}</div>`;
    },
  };

  // ── La ficha de una persona ──
  RZ.vistas.persona = {
    html(id) {
      const d = S.doc, p = M.persona(d, id);
      if (!p) return `${cabeza("No está", "Esta persona ya no está en el árbol.")}<a class="btn" href="#personas">Ver las personas</a>`;
      ultimo = p.id;
      const yo = d.ajustes.yo, rel = M.parentesco(d, yo, p.id);
      const { padre, madre } = M.padres(d, p.id);
      const parejas = M.parejas(d, p.id), hermanos = M.hermanos(d, p.id);
      const sinPareja = M.familiasComoConyuge(d, p.id).filter((f) => !M.otro(f, p.id));
      const quitar = (tipo, otroId, fam) => `<button type="button" class="icono quitar" data-a="quitarParentesco" data-tipo="${tipo}" data-id="${esc(p.id)}" data-otro="${esc(otroId)}" ${fam ? `data-fam="${esc(fam)}"` : ""} aria-label="Quitar este parentesco" title="Quitar este parentesco">${I.mas3}</button>`;
      const hueco = (rel2, texto) => `<button type="button" class="persona-fila hueco" data-a="anadirPariente" data-rel="${rel2}" data-de="${esc(p.id)}"><span class="foto sin-foto"><b>${I.mas}</b></span><span class="pf-texto"><b>${texto}</b></span></button>`;
      // La vida, por orden: nacimiento, hechos, bodas, hijos y defunción
      const vida = [];
      if (p.nacimiento.fecha || p.nacimiento.lugar) vida.push({ f: p.nacimiento.fecha, t: "Nacimiento", l: p.nacimiento.lugar });
      (p.eventos || []).forEach((e) => vida.push({ f: e.fecha, t: M.nombreEvento(e.tipo), l: e.lugar, n: e.nota, ev: e.id }));
      parejas.forEach(({ familia: f, pareja }) => { if (f.fecha || f.lugar) vida.push({ f: f.fecha, t: (f.tipo === "pareja" ? "Unión con " : "Boda con ") + (pareja ? M.nombreCorto(pareja) : "?"), l: f.lugar, fam: f.id }); });
      M.hijos(d, p.id).forEach((h) => { if (h.nacimiento.fecha) vida.push({ f: h.nacimiento.fecha, t: "Nace " + (h.sexo === "m" ? "su hija " : h.sexo === "h" ? "su hijo " : "") + M.nombreCorto(h), l: h.nacimiento.lugar, suave: true }); });
      if (M.fallecida(p)) vida.push({ f: p.defuncion.fecha, t: "Defunción", l: p.defuncion.lugar, fin: true });
      vida.sort((a, b) => (a.fin ? 1 : 0) - (b.fin ? 1 : 0) || F.orden(a.f) - F.orden(b.f));
      const edad = (() => {
        const n = F.ano(p.nacimiento.fecha); if (n == null) return "";
        const m = M.fallecida(p) ? F.ano(p.defuncion.fecha) : new Date().getFullYear();
        if (m == null) return "";
        const e = m - n; return e >= 0 && e < 130 ? (M.fallecida(p) ? "Vivió unos " : "") + e + " años" : "";
      })();
      const docs = d.fuentes.filter((s) => s.personas.includes(p.id));
      return `<section class="ficha-cab">
          <button type="button" class="ficha-foto" data-a="cambiarFoto" data-id="${esc(p.id)}" aria-label="${p.foto ? "Cambiar la foto" : "Poner una foto"}">${foto(p, "grande")}<i>${I.editar}</i></button>
          <div class="ficha-titulo"><h1>${esc(M.nombre(p))}</h1>
            ${M.alias(p) ? `<p class="ficha-alias">${M.fallecida(p) ? "Le llamaban" : "Le llaman"} «${esc(M.alias(p))}»</p>` : ""}
            <p>${[rel && `<span class="chip activo">${esc(rel)}</span>`, esc(M.anos(p)), edad && esc(edad), p.ocupacion && esc(p.ocupacion)].filter(Boolean).join(" <span class='sep'>·</span> ")}</p>
            <div class="botones"><button class="btn primario" data-a="editarPersona" data-id="${esc(p.id)}">${I.editar}Editar</button>
              <a class="btn" href="#arbol/${esc(p.id)}">${I.arbol}Árbol</a>
              <button class="btn icono-btn" data-a="menuPersona" data-id="${esc(p.id)}" aria-label="Más opciones">${I.mas3}</button></div>
          </div>
        </section>
        <div class="ficha-cuerpo">
          <div class="col">
            <h2 class="etiqueta">Datos</h2>
            <div class="tarjeta filas">
              <div class="fila"><div class="fila-texto"><b>Nacimiento</b><span>${esc(hecho(p.nacimiento)) || "Sin datos"}</span></div></div>
              ${M.fallecida(p) ? `<div class="fila"><div class="fila-texto"><b>Defunción</b><span>${esc(hecho(p.defuncion)) || "Sin datos"}</span></div></div>` : ""}
              ${p.notas ? `<div class="fila"><div class="fila-texto"><b>Notas</b><span class="notas-texto">${esc(p.notas)}</span></div></div>` : ""}
            </div>
            <div class="etiqueta-fila"><h2 class="etiqueta">Su vida</h2><button class="btn pequeno" data-a="nuevoEvento" data-id="${esc(p.id)}">${I.mas}Añadir</button></div>
            <div class="tarjeta">${vida.length ? `<ol class="vida">${vida.map((v) => `<li class="${v.suave ? "suave" : ""}">
                <span class="vida-fecha">${esc(F.mostrar(v.f) || "¿?")}</span><span class="vida-que"><b>${esc(v.t)}</b>${v.l ? `<small>${esc(v.l)}</small>` : ""}${v.n ? `<small>${esc(v.n)}</small>` : ""}</span>
                ${v.ev ? `<button type="button" class="icono" data-a="editarEvento" data-id="${esc(p.id)}" data-ev="${esc(v.ev)}" aria-label="Editar">${I.editar}</button>` : v.fam ? `<button type="button" class="icono" data-a="editarFamilia" data-fam="${esc(v.fam)}" data-id="${esc(p.id)}" aria-label="Editar">${I.editar}</button>` : ""}</li>`).join("")}</ol>`
                : '<p class="vacio">Aún nada. Añade dónde vivió, en qué trabajó, si emigró…</p>'}</div>
            <div class="etiqueta-fila"><h2 class="etiqueta">Documentos</h2><button class="btn pequeno" data-a="nuevoDocumento" data-persona="${esc(p.id)}">${I.mas}Añadir</button></div>
            <div class="tarjeta lista">${docs.length ? docs.map(filaDocumento).join("") : '<p class="vacio">Partidas, actas, censos, fotos antiguas…</p>'}</div>
          </div>
          <div class="col">
            <h2 class="etiqueta">Padres</h2>
            <div class="tarjeta lista">
              ${padre ? filaPersona(padre, "Padre", quitar("padre", padre.id)) : hueco("padre", "Añadir el padre")}
              ${madre ? filaPersona(madre, "Madre", quitar("padre", madre.id)) : hueco("madre", "Añadir la madre")}
            </div>
            <div class="etiqueta-fila"><h2 class="etiqueta">Parejas e hijos</h2><button class="btn pequeno" data-a="anadirPariente" data-rel="pareja" data-de="${esc(p.id)}">${I.mas}Pareja</button></div>
            ${parejas.filter((x) => x.pareja).map(({ familia: f, pareja }) => `<div class="tarjeta lista familia">
                ${filaPersona(pareja, [f.tipo === "pareja" ? "Pareja" : "Matrimonio", F.mostrar(f.fecha), f.separacion ? "separados" : ""].filter(Boolean).join(" · "),
                  `<button type="button" class="icono quitar" data-a="editarFamilia" data-fam="${esc(f.id)}" data-id="${esc(p.id)}" aria-label="Editar la unión" title="Editar la unión">${I.editar}</button>`)}
                <div class="hijos">${M.hijosDe(d, f).map((h) => filaPersona(M.persona(d, h), "", quitar("hijo", h))).join("")}
                  <button type="button" class="persona-fila hueco" data-a="anadirPariente" data-rel="hijo" data-de="${esc(p.id)}" data-fam="${esc(f.id)}"><span class="foto sin-foto"><b>${I.mas}</b></span><span class="pf-texto"><b>Añadir un hijo o hija</b></span></button></div>
              </div>`).join("")}
            ${sinPareja.length || !parejas.some((x) => x.pareja) ? `<div class="tarjeta lista familia">
                ${sinPareja.length && parejas.some((x) => x.pareja) ? '<p class="suave pequeno-izq">Con pareja desconocida</p>' : ""}
                <div class="hijos">${sinPareja.flatMap((f) => M.hijosDe(d, f)).map((h) => filaPersona(M.persona(d, h), "", quitar("hijo", h))).join("")}
                  <button type="button" class="persona-fila hueco" data-a="anadirPariente" data-rel="hijo" data-de="${esc(p.id)}" ${sinPareja[0] ? `data-fam="${esc(sinPareja[0].id)}"` : ""}><span class="foto sin-foto"><b>${I.mas}</b></span><span class="pf-texto"><b>Añadir un hijo o hija</b></span></button></div>
              </div>` : ""}
            <div class="etiqueta-fila"><h2 class="etiqueta">Hermanos</h2><button class="btn pequeno" data-a="anadirPariente" data-rel="hermano" data-de="${esc(p.id)}">${I.mas}Añadir</button></div>
            <div class="tarjeta lista">${hermanos.length ? hermanos.map((h) => filaPersona(h, "", quitar("hermano", h.id))).join("") : '<p class="vacio">Sin hermanos en el árbol.</p>'}</div>
          </div>
        </div>`;
    },
  };

  // ── Los lugares ──
  let mapaLugares = null;
  RZ.vistas.lugares = {
    html() {
      const d = S.doc, ls = M.lugaresUsados(d);
      const situados = ls.filter((l) => l.datos && l.datos.lat != null);
      return `${cabeza("Lugares", ls.length ? `${plural(ls.length, "lugar", "lugares")} en tu árbol; ${situados.length === ls.length ? "todos en el mapa" : plural(situados.length, "situado", "situados") + " en el mapa"}.` : "Los pueblos y ciudades de tu familia.")}
        <div class="mapa-lugares" id="mapa-lugares"></div>
        ${ls.length ? `<div class="tarjeta lista">${ls.map((l) => {
            const gente = new Set(l.hechos.map((h) => h.quien)).size;
            return `<button type="button" class="lugar-fila" data-a="verLugar" data-k="${esc(M.claveLugar(l.nombre))}">
              <span class="lugar-icono ${l.datos && l.datos.lat != null ? "situado" : ""}">${I.lugares}</span>
              <span class="pf-texto"><b>${esc(l.nombre)}</b><small>${[plural(gente, "persona", "personas"), plural(l.hechos.length, "hecho", "hechos"), l.datos && l.datos.lat != null ? "" : "sin situar"].filter(Boolean).join(" · ")}</small></span></button>`;
          }).join("")}</div>` : '<div class="tarjeta"><p class="vacio">Cuando pongas dónde nació, vivió o se casó alguien, el lugar saldrá aquí. Luego lo sitúas en el mapa.</p></div>'}`;
    },
    alPintar() {
      const d = S.doc, caja = $("#mapa-lugares");
      if (!caja) return;
      const ls = M.lugaresUsados(d).filter((l) => l.datos && l.datos.lat != null);
      mapaLugares = RZ.mapa.montar(caja, ls.map((l) => ({ lat: l.datos.lat, lon: l.datos.lon, nombre: l.nombre, n: new Set(l.hechos.map((h) => h.quien)).size, clave: M.claveLugar(l.nombre) })),
        { alTocar: (k) => RZ.acc.verLugar({ dataset: { k } }) });
    },
  };

  // ── Los documentos ──
  const TIPOS_DOC = [["nacimiento", "Partida de nacimiento"], ["bautismo", "Partida de bautismo"], ["matrimonio", "Acta de matrimonio"], ["defuncion", "Acta de defunción"],
    ["censo", "Censo o padrón"], ["militar", "Expediente militar"], ["foto", "Fotografía"], ["carta", "Carta o diario"], ["otro", "Otro"]];
  const tipoDoc = (t) => (TIPOS_DOC.find((x) => x[0] === t) || TIPOS_DOC[TIPOS_DOC.length - 1])[1];
  function filaDocumento(s) {
    const d = S.doc, quienes = s.personas.map((x) => M.persona(d, x)).filter(Boolean);
    const adj = s.archivo && RZ.adjuntos.ficha(s.archivo);
    const img = adj && /^image\//.test(adj.tipo);
    return `<a class="doc-fila" href="#documento/${esc(s.id)}">
      <span class="doc-icono">${img ? `<img data-adjunto="${esc(s.archivo)}" alt="">` : I.documentos}</span>
      <span class="pf-texto"><b>${esc(s.titulo || tipoDoc(s.tipo))}</b><small>${esc([tipoDoc(s.tipo), F.mostrar(s.fecha), quienes.map(M.nombreCorto).join(", ")].filter(Boolean).join(" · "))}</small></span>
      ${adj ? `<span class="doc-clip" title="Con archivo">${I.clip}</span>` : ""}</a>`;
  }
  let filtroDoc = "";
  RZ.vistas.documentos = {
    html() {
      const d = S.doc;
      const xs = d.fuentes.filter((s) => !filtroDoc || s.tipo === filtroDoc).slice().sort((a, b) => F.orden(a.fecha) - F.orden(b.fecha) || (a.titulo || "").localeCompare(b.titulo || "", "es"));
      const usados = TIPOS_DOC.filter(([k]) => d.fuentes.some((s) => s.tipo === k));
      return `${cabeza("Documentos", d.fuentes.length ? `${plural(d.fuentes.length, "documento", "documentos")} y fuentes: de dónde sale cada dato.` : "Las partidas, las actas, los censos y las fotos antiguas: de dónde sale cada dato.",
          `<button class="btn primario" data-a="nuevoDocumento">${I.mas}Añadir documento</button>`)}
        ${usados.length > 1 ? `<div class="chips" role="group" aria-label="Tipo">${usados.map(([k, t]) => `<button type="button" class="chip ${k === filtroDoc ? "activo" : ""}" data-a="filtroDoc" data-k="${k}" aria-pressed="${k === filtroDoc}">${t}</button>`).join("")}</div>` : ""}
        <div class="tarjeta lista">${xs.length ? xs.map(filaDocumento).join("") : '<p class="vacio">Aún no hay documentos. Escanea o fotografía una partida y añádela: se guarda cifrada.</p>'}</div>`;
    },
  };
  RZ.vistas.documento = {
    html(id) {
      const d = S.doc, s = d.fuentes.find((x) => x.id === id);
      if (!s) return `${cabeza("No está", "Este documento ya no está.")}<a class="btn" href="#documentos">Ver los documentos</a>`;
      const adj = s.archivo && RZ.adjuntos.ficha(s.archivo);
      const quienes = s.personas.map((x) => M.persona(d, x)).filter(Boolean);
      return `<a class="volver" href="#documentos">${I.volver}Documentos</a>
        ${cabeza(esc(s.titulo || tipoDoc(s.tipo)), esc([tipoDoc(s.tipo), F.mostrar(s.fecha), s.lugar].filter(Boolean).join(" · ")),
          `<div class="botones"><button class="btn primario" data-a="editarDocumento" data-id="${esc(s.id)}">${I.editar}Editar</button></div>`)}
        <div class="ficha-cuerpo">
          <div class="col">
            ${adj ? `<div class="tarjeta doc-vista">${/^image\//.test(adj.tipo) ? `<button type="button" class="doc-imagen" data-a="abrirAdjunto" data-id="${esc(adj.id)}" aria-label="Abrir la imagen"><img data-adjunto="${esc(adj.id)}" alt="${esc(s.titulo)}"></button>` : ""}
              <div class="fila"><div class="fila-texto"><b>${esc(adj.nombre)}</b><span>${esc(RZ.adjuntos.tamano(adj.tam))}, cifrado</span></div><div class="fila-control"><button class="btn" data-a="abrirAdjunto" data-id="${esc(adj.id)}">${I.abrir}Abrir</button></div></div></div>`
              : '<div class="tarjeta"><p class="vacio">Sin archivo. Puedes añadir una foto o un PDF del documento al editarlo.</p></div>'}
          </div>
          <div class="col">
            <h2 class="etiqueta">Quién sale</h2>
            <div class="tarjeta lista">${quienes.length ? quienes.map((p) => filaPersona(p)).join("") : '<p class="vacio">Nadie todavía.</p>'}</div>
            ${s.cita ? `<h2 class="etiqueta">Dónde está</h2><div class="tarjeta"><p class="notas-texto">${esc(s.cita)}</p></div>` : ""}
            ${s.notas ? `<h2 class="etiqueta">Notas</h2><div class="tarjeta"><p class="notas-texto">${esc(s.notas)}</p></div>` : ""}
          </div>
        </div>`;
    },
  };

  // La pantalla completa: el recuadro del árbol ocupa toda la pantalla. Donde
  // se puede (el ordenador, el iPad, Android), también a pantalla completa de
  // verdad, sin la barra del navegador; en el iPhone, toda la ventana de la app
  function pantallaArbol(si) {
    if (si === completoArbol) return;
    completoArbol = si;
    document.documentElement.classList.toggle("arbol-completo", si);
    const raiz = document.documentElement;
    if (si && raiz.requestFullscreen && !document.fullscreenElement) raiz.requestFullscreen().catch(() => {});
    if (!si && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    RZ.app.render(true);
    // El recuadro cambia de tamaño: se vuelve a ver el árbol entero
    requestAnimationFrame(() => requestAnimationFrame(() => { if (vistaArbol) vistaArbol.encajar(true); const b = $('[data-a="pantallaArbol"]'); if (b) b.focus(); }));
  }
  // Al salir con Esc o con el gesto del sistema, o al irse a otra pantalla
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && completoArbol) pantallaArbol(false); });
  // (antes que nadie: si hay una hoja abierta, Esc la cierra a ella y nada más)
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && completoArbol && !document.querySelector(".hoja.abierta")) pantallaArbol(false); }, true);
  window.addEventListener("hashchange", () => { if (completoArbol && !/^#arbol/.test(location.hash || "#arbol")) pantallaArbol(false); });

  Object.assign(RZ.acc, {
    pantallaArbol: () => pantallaArbol(!completoArbol),
    centrarArbol: () => vistaArbol && vistaArbol.encajar(true),
    zoomArbol: (el) => vistaArbol && vistaArbol.zoom(+el.dataset.f),
    enfocar: (el) => { elegidoArbol = el.dataset.id; location.hash = "#arbol/" + el.dataset.id; },
    modoArbol: (el) => { modoArbol = el.dataset.v === "editar" ? "editar" : "ver"; elegidoArbol = null; RZ.app.render(true); },
    elegirEnArbol: (el) => { elegidoArbol = el.dataset.id; if (vistaArbol) vistaArbol.elegir(elegidoArbol); },
    verFicha: (el) => { location.hash = "#persona/" + el.dataset.id; },
    buscarPersonas: (el) => {
      busca = el.value;
      // Solo la lista: así no se pierde el foco al escribir
      const tmp = document.createElement("div");
      tmp.innerHTML = RZ.vistas.personas.html();
      const nueva = tmp.querySelector("#lista-personas"), vieja = $("#lista-personas");
      if (nueva && vieja) { vieja.replaceWith(nueva); RZ.adjuntos.pintar(nueva); }
    },
    ordenPersonas: (el) => { orden = el.value; RZ.app.render(true); },
    filtroApellido: (el) => { apellido = apellido === el.dataset.k ? "" : el.dataset.k; RZ.app.render(true); },
    filtroDoc: (el) => { filtroDoc = filtroDoc === el.dataset.k ? "" : el.dataset.k; RZ.app.render(true); },
    async abrirAdjunto(el) {
      try { await RZ.adjuntos.abrir(el.dataset.id); } catch (e) { RZ.ui.aviso(e.message); }
    },
  });

  RZ.piezas = { I, svg, plural, cabeza, filaPersona, TIPOS_DOC, tipoDoc, foco: (id) => { if (id) ultimo = id; return ultimo; } };
  RZ.personas = { buscar(q) { busca = q; apellido = ""; if (location.hash === "#personas") RZ.app.render(true); else location.hash = "#personas"; } };
})();
