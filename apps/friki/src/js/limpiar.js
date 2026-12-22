/*
 * Friki — De la página de la wiki a una ficha limpia.
 *
 * El HTML de la wiki no se pinta nunca tal cual: se lee con DOMParser (que no
 * ejecuta nada) y de él se saca solo texto, negritas, cursivas, listas y los
 * enlaces a otras páginas de la misma wiki, que pasan a ser enlaces de Friki.
 * Todo el texto sale escapado. Fuera quedan imágenes sueltas, tablas, notas al
 * pie, navegadores y cualquier enlace a otro sitio.
 *
 * La ficha: { imagen, datos: [{ clave, etiqueta, html, texto }],
 *   secciones: [{ clave, titulo, html }], enlaces (si es de desambiguación),
 *   wikipediaEn (el artículo de la Wikipedia en inglés, si lo enlaza) }
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});
  const { esc } = FK.u;

  // Lo que no se lee nunca
  const FUERA = "aside, .toc, #toc, .navbox, .navfaces, table, figure, .thumb, .gallery, .wikia-gallery, sup.reference, .reference, .references, " +
    ".mw-references-wrap, .mw-editsection, style, script, noscript, .notice, .Talk-Notice, .md-seealso, .disambiguation_logo, .disambiguation_toc, " +
    "img, audio, video, iframe, object, .mw-empty-elt, .error";
  const BLOQUES = new Set(["P", "UL", "OL", "DL", "BLOCKQUOTE"]);
  const TITULOS = new Set(["H2", "H3", "H4", "H5"]);

  // Títulos de sección: los de siempre, en castellano; los que sobran, fuera
  const SECCIONES = {
    trivia: "Frikadas", notes: "Notas", overview: "Resumen", history: "Historia", historytext: "Historia", biography: "Historia",
    personality: "Personalidad", attributes: "Atributos", "powers and abilities": "Poderes y habilidades", powers: "Poderes",
    abilities: "Habilidades", weaknesses: "Debilidades", paraphernalia: "Equipo", equipment: "Equipo", weapons: "Armas",
    transportation: "Transporte", capabilities: "Capacidades", relationships: "Relaciones", "creation and development": "Creación",
    "in other media": "En otros medios", "alternate realities": "Otras realidades", "alternate versions": "Otras versiones",
    members: "Miembros", "behind the scenes": "Entre bastidores",
    properties: "Propiedades", "other versions": "Otras versiones", "onboard equipment": "Equipo a bordo", origin: "Origen",
    "powers and weaknesses": "Poderes y debilidades", "known users": "Quién lo ha usado", destruction: "Destrucción",
  };
  const SOBRAN = /^(see also|links and references|references|recommended reading|footnotes|gallery|external links|related|appearances|links|navigation)$/i;

  // Las etiquetas de la tabla de datos, por la clave de la wiki (data-source)
  const ETIQUETAS = {
    Name: "Nombre", RealName: "Nombre real", OfficialName: "Nombre oficial", CurrentAlias: "Alias actual", MainAlias: "Alias", Aliases: "Otros alias",
    Codenames: "Nombres en clave", Nicknames: "Apodos", Titles: "Títulos", Affiliation: "Afiliación", Relatives: "Familia", Alignment: "Bando",
    MaritalStatus: "Estado civil", Gender: "Género", Height: "Altura", Weight: "Peso", Eyes: "Ojos", Hair: "Pelo", UnusualFeatures: "Rasgos",
    Origin: "Origen", Reality: "Realidad", Universe: "Universo", PlaceOfBirth: "Nacido en", PlaceOfDeath: "Murió en", CauseOfDeath: "Causa de la muerte",
    Status: "Estado", Identity: "Identidad", Citizenship: "Nacionalidad", Occupation: "Ocupación", Education: "Estudios", BaseOfOperations: "Base",
    Creators: "Creadores", First: "Primera aparición", Last: "Última aparición", Death: "Muerte", Leaders: "Líderes", CurrentMembers: "Miembros",
    FormerMembers: "Antiguos miembros", Allies: "Aliados", Enemies: "Enemigos", PlaceOfFormation: "Fundado en", Pets: "Mascotas", HostOf: "Huésped de",
    Species: "Especie", Powers: "Poderes", VehicleType: "Tipo", CurrentOwner: "Dueño", Dimensions: "Medidas", Location: "Lugar", Population: "Población",
    Galaxy: "Galaxia", StarSystem: "Sistema", Planet: "Planeta", Country: "País", Type: "Tipo", Model: "Modelo", Version: "Versión", Creator: "Creador",
    Owner: "Dueño", Users: "Usuarios", Material: "Material", Publisher: "Editorial", Writer: "Guion", Penciler: "Dibujo", ReleaseDate: "Publicado",
  };
  // Los primeros que se ven; el resto, al abrir «Todos los datos»
  const PRINCIPALES = ["RealName", "Name", "OfficialName", "CurrentAlias", "MainAlias", "Alignment", "Affiliation", "Reality", "Universe", "Origin",
    "Species", "PlaceOfBirth", "Identity", "Status", "Creators", "First", "Leaders"];

  const limpio = (s) => String(s || "").replace(/\s+/g, " ").trim();

  // El título que enlaza un href de la propia wiki («/wiki/Logan» → «Logan»)
  function tituloDe(href) {
    const m = String(href || "").match(/^\/wiki\/([^?#]+)/);
    if (!m) return null;
    let t;
    try { t = decodeURIComponent(m[1]).replace(/_/g, " "); } catch (e) { return null; }
    if (/^(File|Image|Category|Special|Template|Help|User|User talk|Talk|Marvel Database|DC Database|MediaWiki|Forum|Board|Message Wall|Thread|Blog|Module|Media|Archivo|Categoría):/i.test(t)) return null;
    return t.slice(0, 200);
  }
  const enlace = (wiki, t, texto) => `<a href="#ficha/${wiki}/${encodeURIComponent(t)}">${texto}</a>`;

  // Texto con formato: lo de dentro de un bloque
  function enLinea(n, wiki) {
    if (n.nodeType === 3) return esc(n.data);
    if (n.nodeType !== 1 || n.matches(FUERA)) return "";
    const dentro = () => [...n.childNodes].map((c) => enLinea(c, wiki)).join("");
    switch (n.tagName) {
      case "BR": return "<br>";
      case "B": case "STRONG": { const t = dentro(); return t.trim() ? `<b>${t}</b>` : t; }
      case "I": case "EM": case "CITE": { const t = dentro(); return t.trim() ? `<i>${t}</i>` : t; }
      case "A": {
        const t = dentro(), destino = tituloDe(n.getAttribute("href"));
        return destino && t.trim() ? enlace(wiki, destino, t) : t;
      }
      case "UL": case "OL": return " " + [...n.children].filter((c) => c.tagName === "LI").map((c) => enLinea(c, wiki)).join(" · ") + " ";
      default: return dentro();
    }
  }
  // Un bloque entero (párrafo, lista, cita)
  function bloque(n, wiki) {
    if (n.tagName === "UL" || n.tagName === "OL") {
      const items = [...n.children].filter((c) => c.tagName === "LI").map((li) => {
        const sub = [...li.children].filter((c) => (c.tagName === "UL" || c.tagName === "OL") && !c.matches(FUERA));
        const propio = [...li.childNodes].filter((c) => !sub.includes(c)).map((c) => enLinea(c, wiki)).join("").trim();
        return (propio || sub.length) ? `<li>${propio}${sub.map((s) => bloque(s, wiki)).join("")}</li>` : "";
      }).join("");
      return items ? `<${n.tagName.toLowerCase()}>${items}</${n.tagName.toLowerCase()}>` : "";
    }
    if (n.tagName === "DL") {
      return [...n.children].map((c) => {
        const t = enLinea(c, wiki).trim();
        return !t ? "" : c.tagName === "DT" ? `<p><b>${t}</b></p>` : `<p class="sangria">${t}</p>`;
      }).join("");
    }
    const t = enLinea(n, wiki).trim();
    if (!t) return "";
    return n.tagName === "BLOCKQUOTE" ? `<blockquote>${t}</blockquote>` : `<p>${t}</p>`;
  }

  function claveSeccion(t) { return limpio(t).toLowerCase().replace(/[^a-z ]/g, "").trim(); }

  // La tabla de datos (el «portable infobox» de Fandom)
  function datosDe(aside, wiki) {
    if (!aside) return { imagen: "", datos: [] };
    const img = aside.querySelector(".pi-image img, figure img");
    const src = img ? img.getAttribute("data-src") || img.getAttribute("src") : "";
    const datos = [];
    aside.querySelectorAll(".pi-item.pi-data").forEach((d) => {
      const clave = d.getAttribute("data-source") || "";
      const lab = d.querySelector(".pi-data-label"), val = d.querySelector(".pi-data-value");
      if (!val) return;
      val.querySelectorAll(FUERA).forEach((x) => x.remove());
      const html = enLinea(val, wiki).replace(/(<br>\s*){2,}/g, "<br>").replace(/^(\s|<br>)+|(\s|<br>)+$/g, "");
      const texto = limpio(val.textContent);
      if (!texto) return;
      datos.push({ clave, etiqueta: ETIQUETAS[clave] || limpio(lab && lab.textContent) || clave, html, texto, principal: PRINCIPALES.includes(clave) });
    });
    // Sin repetidos (algunas wikis ponen dos veces «First»)
    const vistos = new Set();
    return { imagen: FK.fuentes.imagen(src, 400), datos: datos.filter((d) => !vistos.has(d.etiqueta + d.texto) && vistos.add(d.etiqueta + d.texto)) };
  }

  function ficha(html, wiki, { desambiguacion } = {}) {
    const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    const raiz = doc.querySelector(".mw-parser-output") || doc.body;
    const { imagen, datos } = datosDe(raiz.querySelector("aside.portable-infobox"), wiki);

    // El artículo de la Wikipedia en inglés del propio personaje: el que va en
    // la sección final de enlaces («Links»), no los que salen en el texto (una
    // batalla, un actor…). Si no hay, mejor sin resumen que con uno equivocado.
    let wikipediaEn = "";
    const finales = [...raiz.querySelectorAll("h2")].filter((h) => /^\s*(links|external links|links and references)\s*$/i.test(h.textContent));
    const wp = [...raiz.querySelectorAll('a[href^="https://en.wikipedia.org/wiki/"], a[href^="http://en.wikipedia.org/wiki/"]')]
      .find((x) => finales.some((h) => h.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING));
    if (wp) { try { wikipediaEn = decodeURIComponent(wp.getAttribute("href").split("/wiki/")[1].split("#")[0]).replace(/_/g, " "); } catch (e) { wikipediaEn = ""; } }

    // En las de desambiguación lo que vale es «¿cuál de ellos?»: el primer
    // enlace de cada punto de la lista y el de cada pie de la galería; los
    // demás enlaces del texto (Gotham City, Robin…) no son versiones
    const enlaces = [];
    if (desambiguacion) {
      const vistos = new Set();
      raiz.querySelectorAll("li, .lightbox-caption, .wikia-gallery-item .caption").forEach((x) => {
        if (x.closest(".navbox, .toc, .reference, .references, .mw-references-wrap, .portable-infobox")) return;
        const a = x.querySelector("a[href^='/wiki/']");
        const t = a && tituloDe(a.getAttribute("href"));
        if (!t || t.includes("/") || vistos.has(t) || enlaces.length >= 80) return;
        vistos.add(t);
        enlaces.push(Object.assign({ titulo: t, texto: limpio(a.textContent) || t }, FK.fuentes.partes(t)));
      });
    }

    // El texto, en orden, partido por los títulos de nivel 2
    raiz.querySelectorAll(FUERA).forEach((x) => x.remove());
    const secciones = [];
    let actual = { clave: "intro", titulo: "", partes: [] };
    const cerrar = () => { if (actual.partes.join("").trim()) secciones.push({ clave: actual.clave, titulo: actual.titulo, html: actual.partes.join("") }); };
    const andar = (n) => {
      for (const c of n.children) {
        if (TITULOS.has(c.tagName)) {
          const t = limpio(c.textContent);
          if (!t) continue;
          if (c.tagName === "H2") {
            cerrar();
            const k = claveSeccion(t);
            actual = { clave: SOBRAN.test(t) ? null : k, titulo: SECCIONES[k] || t, partes: [] };
          } else if (actual.clave) actual.partes.push(`<h4>${esc(t)}</h4>`);
        } else if (BLOQUES.has(c.tagName)) {
          if (actual.clave) actual.partes.push(bloque(c, wiki));
        } else if (c.children.length) andar(c);
      }
    };
    andar(raiz);
    cerrar();
    // Sin subtítulos vacíos (los que van seguidos de otro o al final)
    const limpias = secciones.filter((s) => s.clave).map((s) => ({ clave: s.clave, titulo: s.titulo, html: s.html.replace(/<h4>[^<]*<\/h4>(?=\s*(<h4>|$))/g, "") }))
      .filter((s) => s.html.trim());
    // De una desambiguación solo se queda la entradilla (lo demás es la lista)
    if (desambiguacion) return { imagen, datos: datos.slice(0, 6), secciones: limpias.slice(0, 1).filter((x) => x.clave === "intro"), enlaces, wikipediaEn, desambiguacion: true };
    return { imagen, datos, secciones: limpias, enlaces, wikipediaEn, desambiguacion: false };
  }

  FK.limpiar = { ficha, tituloDe, ETIQUETAS, SECCIONES };
})();
