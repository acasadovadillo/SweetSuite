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
    members: "Miembros",
    properties: "Propiedades", "other versions": "Otras versiones", "onboard equipment": "Equipo a bordo", origin: "Origen",
    "powers and weaknesses": "Poderes y debilidades", "known users": "Quién lo ha usado", destruction: "Destrucción",
    // Pokémon (Fandom), Avatar, Harry Potter y Tolkien
    biology: "Biología", evolution: "Evolución", etymology: "Etimología", description: "Descripción", appearance: "Aspecto",
    "physical appearance": "Aspecto", "personality and traits": "Personalidad", "magical abilities and skills": "Magia y habilidades",
    skills: "Habilidades", characteristics: "Rasgos", attire: "Ropa", "in other versions": "Otras versiones", "in adaptations": "En las adaptaciones",
    "in adaptions": "En las adaptaciones", development: "Creación", "memorable quotes": "Frases para recordar", "in the games": "En los videojuegos",
    "reception and criticism": "Acogida", age: "Edad", geography: "Geografía", "plants and lifeforms": "Flora y fauna", power: "Poder",
    "symbolism and meaning": "Simbolismo", symbolism: "Simbolismo", "ringbearers": "Portadores", "ring bearers": "Portadores", "voice actors": "Voces",
    media: "En el cine y otros medios", "in popular culture": "En la cultura popular", "known masters of the elder wand": "Sus dueños",
    character: "Carácter", pronunciation: "Pronunciación", commercials: "Anuncios", "other elder wands": "Otras varitas de saúco",
    "names and titles": "Nombres y títulos", names: "Nombres", "family tree": "Árbol familiar", inspiration: "Inspiración", legacy: "Legado",
    "portrayal in adaptations": "En las adaptaciones", "in the films": "En las películas", "in the books": "En los libros", culture: "Cultura",
    language: "Idioma", ecology: "Ecología", anatomy: "Anatomía", behavior: "Comportamiento", behaviour: "Comportamiento", "in the anime": "En el anime",
    "in the manga": "En el manga", "game locations": "Dónde encontrarlo",
    // Star Wars
    "society and culture": "Sociedad y cultura", society: "Sociedad", "non-canon history": "Historia fuera del canon", features: "Características",
    "technical specifications": "Datos técnicos", "known variants": "Variantes", "variants": "Variantes", "uses": "Usos", "construction": "Construcción",
  };
  // Las frikadas tienen otros nombres según la wiki
  const FRIKADAS = new Set(["trivia", "behind the scenes", "curiosidades", "datos curiosos"]);
  const SOBRAN = new RegExp("^(see also|links and references|references|recommended reading|footnotes|gallery|external links|related|appearances|links|" +
    "navigation|sources|notes and references|translations|translations around the world|names in other languages|merchandise|profiles|game data|" +
    "game data by generation|véase también|vease tambien|referencias|enlaces externos|imágenes|imagenes|galería|galeria|sprites|iconos|" +
    "capturas del modelo 3d|grito|en otros idiomas|anotaciones|movimientos|localización|localizacion|debilidades y resistencias|" +
    "características de combate|caracteristicas de combate|descripción pokédex|descripcion pokedex|world map|day-night cycle|índice)$", "i");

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
    // Avatar, Harry Potter y Tolkien (claves en minúscula)
    name: "Nombre", born: "Nacimiento", birth: "Nacimiento", died: "Muerte", death: "Muerte", nationality: "Nacionalidad", species: "Especie",
    race: "Raza", gender: "Género", height: "Altura", eyes: "Ojos", eye: "Ojos", skin: "Piel", hair: "Pelo", boggart: "Boggart", job: "Oficio",
    occupation: "Ocupación", loyalty: "Lealtad", othernames: "Otros nombres", alias: "Alias", title: "Título", titles: "Títulos", culture: "Cultura",
    actor: "Actor", voice: "Voz", portrayed: "Lo interpreta", age: "Edad", status: "Estado", lives: "Vive en", parent: "Padres", parents: "Padres",
    sibling: "Hermanos", mate: "Pareja", spouse: "Pareja", child: "Hijos", children: "Hijos", extended: "Familia", family: "Familia",
    affiliations: "Afiliación", affiliation: "Afiliación", bond: "Vínculo", first: "Primera aparición", last: "Última aparición", blood: "Sangre",
    house: "Casa", wand: "Varita", patronus: "Patronus", marital: "Estado civil", weapon: "Arma", weapons: "Armas", realms: "Reinos", location: "Lugar",
    type: "Tipo", owner: "Dueño", owners: "Dueños", maker: "Hecho por", made: "Hecho en", manufacturer: "Fabricante", creator: "Creado por",
    rule: "Gobierno", language: "Idioma", aliases: "Otros nombres", other: "Otros nombres", wood: "Madera", core: "Núcleo", length: "Longitud",
    founded: "Fundado", founder: "Fundador", leader: "Líder", members: "Miembros", headquarters: "Sede", purpose: "Para qué",
    // Star Wars
    homeworld: "Planeta natal", mass: "Peso", cyber: "Implantes", families: "Familia", masters: "Maestros", apprentices: "Aprendices",
    pronouns: "Pronombres", model: "Modelo", class: "Clase", era: "Era", eras: "Eras", designer: "Diseñador", modifier: "Modificado por",
    line: "Línea", "max speed": "Velocidad máxima", hyperdrive: "Hiperimpulsor", role: "Función", captains: "Capitanes", registry: "Matrícula",
    coordinates: "Cuadrícula", lengthday: "Duración del día", lengthyear: "Duración del año", diameter: "Diámetro", atmosphere: "Atmósfera",
    water: "Agua en superficie", interest: "Lugares de interés", flora: "Flora", fauna: "Fauna", demonym: "Gentilicio", cities: "Ciudades",
    headofstate: "Jefe del Estado", headofgov: "Jefe del Gobierno", commander: "Al mando", currency: "Moneda", established: "Fundado",
    value: "Valor", shape: "Forma", size: "Tamaño", material: "Material",
    cost: "Precio", width: "Anchura", armament: "Armamento", crew: "Tripulación", passengers: "Pasajeros", capacity: "Capacidad",
    affiliationowner: "Dueños", region: "Región", sector: "Sector", system: "Sistema", suns: "Soles", moons: "Lunas", climate: "Clima",
    terrain: "Terreno", population: "Población", capital: "Capital", government: "Gobierno", formed: "Fundado", dissolved: "Disuelto",
  };
  // Los primeros que se ven; el resto, al abrir «Todos los datos»
  const PRINCIPALES = ["RealName", "Name", "OfficialName", "CurrentAlias", "MainAlias", "Alignment", "Affiliation", "Reality", "Universe", "Origin",
    "Species", "PlaceOfBirth", "Identity", "Status", "Creators", "First", "Leaders",
    "othernames", "alias", "title", "born", "birth", "died", "death", "species", "race", "culture", "house", "blood", "occupation", "job", "loyalty",
    "affiliations", "portrayed", "actor", "type", "owner", "maker", "first",
    "homeworld", "affiliation", "masters", "apprentices", "manufacturer", "model", "class", "region", "terrain"];

  const limpio = (s) => String(s || "").replace(/\s+/g, " ").trim();

  // El título que enlaza un href de la propia wiki («/wiki/Logan» → «Logan»)
  function tituloDe(href) {
    const m = String(href || "").match(/^\/wiki\/([^?#]+)/);
    if (!m) return null;
    let t;
    try { t = decodeURIComponent(m[1]).replace(/_/g, " "); } catch (e) { return null; }
    if (/^(File|Image|Category|Special|Template|Help|User|User talk|Talk|MediaWiki|Forum|Board|Message Wall|Thread|Blog|Module|Media|Portal|Archivo|Imagen|Categoría|Especial|Plantilla|Ayuda|Usuario|Usuaria|Discusión|Foro|Muro|Módulo|[^:]*(Wiki|Database|WikiDex|Wikipedia)):/i.test(t)) return null;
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

  function claveSeccion(t) {
    const k = limpio(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
    return FRIKADAS.has(k) ? "trivia" : k;
  }

  // La tabla de datos de WikiDex: filas con la etiqueta (th) y el valor (td)
  function datosDeTabla(tabla, wiki) {
    const datos = [];
    if (!tabla) return { imagen: "", datos };
    tabla.querySelectorAll(":scope > tbody > tr, :scope > tr").forEach((tr) => {
      const th = tr.querySelector(":scope > th"), td = tr.querySelector(":scope > td");
      if (!th || !td) return;
      td.querySelectorAll(FUERA).forEach((x) => x.remove());
      const etiqueta = limpio(th.textContent), texto = limpio(td.textContent);
      if (!etiqueta || !texto) return;
      const html = enLinea(td, wiki).replace(/(<br>\s*){2,}/g, "<br>").replace(/^(\s|<br>)+|(\s|<br>)+$/g, "");
      datos.push({ clave: etiqueta.toLowerCase(), etiqueta, html, texto, principal: datos.length < 8 });
    });
    return { imagen: "", datos };
  }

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
    const caja = raiz.querySelector("aside.portable-infobox");
    const { imagen, datos } = caja ? datosDe(caja, wiki) : datosDeTabla(raiz.querySelector("table.datos"), wiki);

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
        enlaces.push(Object.assign({ titulo: t, texto: limpio(a.textContent) || t }, FK.fuentes.partes(t, wiki)));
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
    const limpias = [];
    secciones.filter((s) => s.clave).forEach((s) => {
      const html = s.html.replace(/<h4>[^<]*<\/h4>(?=\s*(<h4>|$))/g, "");
      if (!html.trim()) return;
      // Las secciones con la misma clave se juntan (dos de frikadas, por ejemplo)
      const ya = limpias.find((x) => x.clave === s.clave);
      if (ya) ya.html += html; else limpias.push({ clave: s.clave, titulo: s.titulo, html });
    });
    // De una desambiguación solo se queda la entradilla (lo demás es la lista)
    if (desambiguacion) return { imagen, datos: datos.slice(0, 6), secciones: limpias.slice(0, 1).filter((x) => x.clave === "intro"), enlaces, wikipediaEn, desambiguacion: true };
    return { imagen, datos, secciones: limpias, enlaces, wikipediaEn, desambiguacion: false };
  }

  FK.limpiar = { ficha, tituloDe, ETIQUETAS, SECCIONES };
})();
