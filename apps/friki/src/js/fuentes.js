/*
 * Friki — Las fuentes: una wiki de referencia por mundo.
 *
 *   Marvel        Marvel Database (Fandom)
 *   DC            DC Database (Fandom)
 *   Star Wars     Wookieepedia (Fandom)
 *   Pokémon       WikiDex, en castellano (Bulbapedia no deja consultarla desde una web)
 *   Avatar        Avatar Wiki (Fandom), la de James Cameron
 *   Harry Potter  Harry Potter Wiki (Fandom)
 *   Tolkien       One Wiki to Rule Them All (Fandom)
 *
 * Para los nombres de aquí («Lobezno», «Trancos», «Varita de Saúco») y el
 * resumen en castellano: la Wikipedia en español en Marvel y DC, y la wiki
 * hermana en español en los demás. Las de Star Wars no tienen enlaces entre
 * idiomas: cada página en español enlaza a su gemela de Wookieepedia con un
 * interwiki «en:», que vale en los dos sentidos (iwlinks e iwbacklinks).
 *
 * Todo se pide con la API pública de MediaWiki, sin cookies ni referente: las
 * wikis ven la búsqueda, pero no quién eres en SweetSuite. Lo que devuelven se
 * guarda en memoria mientras la app está abierta, y nada más.
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});

  const FANDOM = (sub, es) => ({ api: "https://" + sub + ".fandom.com/api.php", web: "https://" + sub + ".fandom.com/wiki/", casa: "Fandom",
    es: es ? es + "/api.php" : "", esWeb: es ? es + "/wiki/" : "" });
  const WIKIS = {
    marvel: Object.assign(FANDOM("marvel"), { id: "marvel", sello: "Marvel", nombre: "Marvel Database", idioma: "en", comic: true, principal: "Earth-616" }),
    dc: Object.assign(FANDOM("dc"), { id: "dc", sello: "DC", nombre: "DC Database", idioma: "en", comic: true, principal: "Prime Earth" }),
    starwars: Object.assign(FANDOM("starwars", "https://starwars.fandom.com/es"), { id: "starwars", sello: "Star Wars", nombre: "Wookieepedia", idioma: "en", esNombre: "la Star Wars Wiki en español", interwiki: true }),
    pokemon: { id: "pokemon", sello: "Pokémon", nombre: "WikiDex", casa: "WikiDex", idioma: "es", api: "https://www.wikidex.net/api.php", web: "https://www.wikidex.net/wiki/" },
    avatar: Object.assign(FANDOM("james-camerons-avatar", "https://james-camerons-avatar.fandom.com/es"), { id: "avatar", sello: "Avatar", nombre: "Avatar Wiki", idioma: "en", esNombre: "la Avatar Wiki en español" }),
    harrypotter: Object.assign(FANDOM("harrypotter", "https://harrypotter.fandom.com/es"), { id: "harrypotter", sello: "Harry Potter", nombre: "Harry Potter Wiki", idioma: "en", esNombre: "la Harry Potter Wiki en español" }),
    tolkien: Object.assign(FANDOM("lotr", "https://esdla.fandom.com"), { id: "tolkien", sello: "Tolkien", nombre: "One Wiki to Rule Them All", idioma: "en", esNombre: "El Señor de los Anillos Wiki" }),
  };
  const ORDEN = Object.keys(WIKIS);
  const WP = { es: "https://es.wikipedia.org/w/api.php", en: "https://en.wikipedia.org/w/api.php" };

  // ── Pedir ──
  const cache = new Map();
  const ESPERA = 20000;
  async function pedir(base, params) {
    const q = new URLSearchParams(Object.assign({ format: "json", formatversion: "2", origin: "*" }, params));
    const url = base + "?" + q.toString();
    if (cache.has(url)) return cache.get(url);
    const p = (async () => {
      const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), ESPERA);
      try {
        // La Wikipedia pide que las webs digan quiénes son (si no, limita antes);
        // solo el nombre de la app, nada de la cuenta
        const headers = /\.wikipedia\.org\//.test(base) ? { "Api-User-Agent": "Friki (SweetSuite)" } : {};
        const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: ctl.signal, headers });
        if (r.status === 429) throw new Error("La wiki pide que esperes un poco: demasiadas consultas seguidas");
        if (!r.ok) throw new Error("La wiki ha contestado con un error (" + r.status + ")");
        const d = await r.json();
        if (d.error) throw new Error(d.error.code === "missingtitle" ? "Esa página no existe en la wiki" : "La wiki no lo ha entendido: " + (d.error.info || d.error.code));
        return d;
      } catch (e) {
        if (e.name === "AbortError") throw new Error("La wiki tarda demasiado en contestar");
        if (e instanceof TypeError) throw new Error("No hay conexión con la wiki");
        throw e;
      } finally { clearTimeout(reloj); }
    })();
    cache.set(url, p);
    p.catch(() => cache.delete(url));            // un fallo no se queda guardado
    return p;
  }

  // ── Nombres ──
  // «James Howlett (Earth-616)» → nombre «James Howlett» y realidad «Tierra-616»
  const REALIDADES = { "prime earth": "Tierra Prima", "new earth": "Nueva Tierra", "earth-one": "Tierra-Uno", "earth-two": "Tierra-Dos",
    "post-crisis": "Post-Crisis", "pre-crisis": "Pre-Crisis", "absolute universe": "Universo Absolute" };
  // En las otras wikis, lo de entre paréntesis solo aclara («Bill (pony)»)
  function partes(titulo, wiki) {
    // Star Wars: lo de «Leyendas» (lo de antes de Disney) va tras una barra
    const ley = String(titulo).match(/^(.*)\/(Legends|Leyendas)$/);
    if (ley) { const p = partes(ley[1], wiki); return { nombre: p.nombre, realidad: p.realidad ? p.realidad + " · Leyendas" : "Leyendas" }; }
    const m = String(titulo).match(/^(.*?)\s*\(([^()]+)\)$/);
    if (!m) return { nombre: String(titulo), realidad: "" };
    const r = m[2].trim(), k = r.toLowerCase();
    if (wiki && WIKIS[wiki] && !WIKIS[wiki].comic) return { nombre: m[1], realidad: /^(disambiguation|desambiguaci[oó]n)$/i.test(r) ? "" : r };
    return { nombre: m[1], realidad: REALIDADES[k] || r.replace(/^Earth-/i, "Tierra-") };
  }
  // Solo imágenes de las propias wikis, a un tamaño razonable
  function imagen(src, ancho) {
    const s = String(src || "");
    if (/^https:\/\/static\.wikia\.nocookie\.net\/[\w./%()\-~,!'+]+(\?[\w=&.-]*)?$/.test(s))
      return s.replace(/\/revision\/latest(\/[^?]*)?/, "/revision/latest/scale-to-width-down/" + (ancho || 320));
    if (/^https:\/\/images\.wikidexcdn\.net\/mwuploads\/[\w./%()\-~,!'+]+$/.test(s))
      return s.replace(/\/\d+px-([^/]+)$/, "/" + (ancho || 320) + "px-$1");
    if (/^https:\/\/upload\.wikimedia\.org\/[\w./%()\-~,!'+]+$/.test(s)) return s;
    return "";
  }

  const mismo = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

  const trocear = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const parecidos = (a, b) => { const x = new Set(trocear(a)); return trocear(b).some((w) => x.has(w)); };
  // Todas las palabras de lo buscado están en el título («Ojo de Halcón» no es «Ojo mágico de Alastor Moody»)
  const contiene = (titulo, q) => { const x = new Set(trocear(titulo)), ws = trocear(q); return ws.length > 0 && ws.every((w) => x.has(w)); };
  const urlDe = (web, t) => web + encodeURIComponent(String(t).replace(/ /g, "_")).replace(/%2F/g, "/");
  const mayuscula = (q) => q.charAt(0).toUpperCase() + q.slice(1);

  // ── Buscar ──
  const resultado = (wiki, p, ancho) => Object.assign({ wiki, titulo: p.title, largo: p.length || 0, imagen: imagen(p.thumbnail && p.thumbnail.source, ancho || 160) }, partes(p.title, wiki));
  async function buscarCrudo(wiki, q) {
    const d = await pedir(WIKIS[wiki].api, { action: "query", generator: "search", gsrsearch: q, gsrlimit: "12", gsrnamespace: "0",
      prop: "pageimages|info", piprop: "thumbnail", pithumbsize: "160", pilimit: "12" });
    const pages = (d.query && d.query.pages) || [];
    return pages.sort((a, b) => a.index - b.index).map((p) => resultado(wiki, p));
  }
  // La página que se llama justo así (o a la que lleva ese nombre), si existe:
  // la búsqueda de la wiki a veces no la saca («Batman» en DC)
  async function titulado(wiki, q) {
    const d = await pedir(WIKIS[wiki].api, { action: "query", titles: mayuscula(q), redirects: "1", prop: "pageimages|info", piprop: "thumbnail", pithumbsize: "160" });
    return ((d.query && d.query.pages) || []).filter((p) => !p.missing && !p.invalid && p.ns === 0).map((p) => resultado(wiki, p));
  }
  // En Marvel y DC la búsqueda pone delante versiones raras (Tierra-10005…):
  // se busca también en la realidad principal y esas van primero, empezando
  // por las que no son clones ni dobles, y de ellas la de la página más larga
  // (la del personaje es enorme: «James Howlett (Earth-616)» antes que «Wolverines»)
  const ES_PRINCIPAL = /\((Earth-616|Prime Earth|New Earth)\)$/;
  const SENCILLO = /^[^()]+\([^()]+\)$/;
  async function buscarEn(wiki, q) {
    const W = WIKIS[wiki];
    const [a, b, exacto] = await Promise.all([buscarCrudo(wiki, q), W.comic ? buscarCrudo(wiki, q + " " + W.principal).catch(() => []) : [], titulado(wiki, q).catch(() => [])]);
    const exactos = exacto.concat(a.filter((r) => mismo(r.titulo, q)));
    // De la búsqueda extra solo vale lo que se parece a lo buscado (alguna
    // palabra en común) o es una página de las grandes; lo demás es ruido
    const extra = b.filter((r) => parecidos(r.nombre, q) || r.largo > 150000).slice(0, 4);
    const principales = W.comic ? extra.concat(a).filter((r) => ES_PRINCIPAL.test(r.titulo)).sort((x, y) => (SENCILLO.test(y.titulo) - SENCILLO.test(x.titulo)) || (y.largo - x.largo)) : [];
    const vistos = new Set();
    return exactos.concat(principales, a, extra).filter((r) => !r.titulo.includes("/") && !vistos.has(r.titulo) && vistos.add(r.titulo)).slice(0, 16);
  }

  // ── Los nombres de aquí ──
  // Marvel y DC: la Wikipedia en español, si lo que se busca es de cómic
  // («Lobezno» → Wolverine)
  const DE_COMIC = /\b(Marvel|DC Comics|cómics?|historietas?|superh[ée]roe|supervillan[oa])\b/i;
  // …pero no si es de otro de los mundos (Luke Skywalker también sale en cómics)
  const DE_OTRO = /\b(Star Wars|La guerra de las galaxias|Pokémon|Harry Potter|Tolkien|Tierra Media|James Cameron)\b/i;
  async function enEspanol(q) {
    const d = await pedir(WP.es, { action: "query", generator: "search", gsrsearch: q, gsrlimit: "4", gsrnamespace: "0",
      prop: "extracts|langlinks", exintro: "1", explaintext: "1", exsentences: "2", exlimit: "4", lllang: "en", lllimit: "20" });
    const pages = ((d.query && d.query.pages) || []).sort((a, b) => a.index - b.index);
    const p = pages.find((x) => DE_COMIC.test(x.extract || "") && !DE_OTRO.test(x.extract || ""));
    if (!p) return null;
    const en = p.langlinks && p.langlinks[0] ? p.langlinks[0].title : p.title;
    if (/#|^(List|Lista) (of|de) /i.test(en)) return null;   // una lista, no la página de alguien
    return { titulo: p.title, extracto: p.extract || "", en: en.replace(/\s*\((character|comics?|DC Comics|Marvel Comics)\)$/i, ""),
      url: urlDe("https://es.wikipedia.org/wiki/", p.title) };
  }
  // Los demás: la wiki hermana en español dice cómo se llama en la original
  // («Varita de Saúco» → Elder Wand). Primero la página que se llama así (o a
  // la que lleva ese nombre); si no, la primera de la búsqueda que se le
  // parezca; y si ninguna se parece, la más larga de las tres primeras, pero
  // sin asegurarlo («Trancos» puede ser Aragorn II: lo dice su texto, no su título)
  // El nombre en inglés de una página de la wiki en español
  function enIngles(W, p) {
    if (!p) return "";
    if (W.interwiki) { const l = (p.iwlinks || []).find((x) => x.title && x.title !== "Main_Page"); return l ? l.title.replace(/_/g, " ") : ""; }
    return (p.langlinks && p.langlinks[0] && p.langlinks[0].title) || "";
  }
  async function traducir(wiki, q) {
    const W = WIKIS[wiki];
    if (!W.es) return null;
    const en = (p) => enIngles(W, p);
    const enlaces = W.interwiki ? { prop: "iwlinks", iwprefix: "en", iwlimit: "50" } : { prop: "langlinks", lllang: "en" };
    let d = await pedir(W.es, Object.assign({ action: "query", titles: mayuscula(q), redirects: "1" }, enlaces));
    let p = ((d.query && d.query.pages) || []).find((x) => !x.missing && en(x)), seguro = true;
    if (!p) {
      d = await pedir(W.es, Object.assign({ action: "query", generator: "search", gsrsearch: q, gsrlimit: "3", gsrnamespace: "0" }, enlaces, { prop: enlaces.prop + "|info" }));
      const xs = ((d.query && d.query.pages) || []).sort((a, b) => a.index - b.index).filter(en);
      // Encontrada buscando: solo es segura si se llama justo así
      p = xs.find((x) => contiene(x.title, q));
      if (p) seguro = mismo(p.title, q);
      else if (xs.length) { p = xs.slice().sort((a, b) => (b.length || 0) - (a.length || 0))[0]; seguro = false; }
    }
    return p ? { wiki, es: p.title, en: en(p), seguro, url: urlDe(W.esWeb, p.title) } : null;
  }

  // Busca en todas las wikis (o en las que se digan) y, si el nombre es el
  // de aquí, también por el de allí.
  // Devuelve { resultados: { wiki: [...] }, es, traducciones, errores }
  async function buscar(q, wikis) {
    wikis = wikis || ORDEN;
    const errores = [];
    const de = (w, t) => buscarEn(w, t).catch((e) => { errores.push(WIKIS[w].nombre + ": " + e.message); return []; });
    const comics = wikis.filter((w) => WIKIS[w].comic);
    const [es, trad, listas] = await Promise.all([
      comics.length ? enEspanol(q).catch(() => null) : null,
      Promise.all(wikis.map((w) => traducir(w, q).catch(() => null))),
      Promise.all(wikis.map((w) => de(w, q))),
    ]);
    const resultados = {};
    wikis.forEach((w, i) => { resultados[w] = listas[i]; });
    // Lo que hay que buscar también con el nombre de allí
    const otros = {};
    if (es && es.en && !mismo(es.en, q)) comics.forEach((w) => { otros[w] = es.en; });
    // Una traducción sin asegurar solo vale si la propia wiki, buscando lo
    // escrito tal cual, también saca esa página (si no, «Pikachu» acabaría
    // siendo un periódico de la Harry Potter Wiki)
    // Si algún mundo lo traduce seguro, las suposiciones de los demás sobran
    // («Estrella de la Muerte» es Death Star, no Pandora en Avatar)
    // Y si algún mundo tiene una página que se llama justo así («Pikachu»), también
    const haySegura = trad.some((t) => t && t.seguro && !mismo(t.en, q)) || Object.values(resultados).some((xs) => xs.some((r) => mismo(r.titulo, q)));
    const traducciones = trad.filter((t) => t && !mismo(t.en, q) && (t.seguro || (!haySegura && (resultados[t.wiki] || []).slice(0, 8).some((r) => mismo(r.titulo, t.en)))));
    traducciones.forEach((t) => { otros[t.wiki] = t.en; });
    await Promise.all(Object.keys(otros).map(async (w) => {
      const mas = await de(w, otros[w]), vistos = new Set();
      resultados[w] = mas.concat(resultados[w]).filter((r) => !vistos.has(r.titulo) && vistos.add(r.titulo)).slice(0, 18);
    }));
    return { resultados, es: comics.length ? es : null, traducciones, errores: [...new Set(errores)] };
  }

  // ── Una ficha ──
  async function ficha(wiki, titulo) {
    const W = WIKIS[wiki];
    if (!W) throw new Error("Esa wiki no está entre las fuentes");
    const d = await pedir(W.api, { action: "parse", page: titulo, redirects: "1", prop: "text|categories|langlinks",
      disableeditsection: "1", disablelimitreport: "1", disabletoc: "1" });
    const p = d.parse;
    const cats = (p.categories || []).map((c) => c.category);
    const f = FK.limpiar.ficha(p.text, wiki, { desambiguacion: cats.some((c) => /^(Disambig|Desambiguaci)/i.test(c)) });
    // Sin imagen en la tabla de datos (WikiDex la pone aparte): la de la página
    if (!f.imagen) { try { f.imagen = (await miniaturas(wiki, [p.title], 400))[p.title] || ""; } catch (e) { f.imagen = ""; } }
    let es = ((p.langlinks || []).find((l) => l.lang === "es") || {}).title || "";
    // Sin enlaces entre idiomas (Star Wars): la página en español que enlaza a esta
    if (!es && W.interwiki && W.es) {
      try {
        const b = await pedir(W.es, { action: "query", list: "iwbacklinks", iwblprefix: "en", iwbltitle: p.title.replace(/ /g, "_"), iwbllimit: "5" });
        const xs = ((b.query && b.query.iwbacklinks) || []).filter((x) => x.ns === 0);
        es = xs.length ? xs[0].title : "";
      } catch (e) { es = ""; }
    }
    return Object.assign(f, partes(p.title, wiki), { wiki, titulo: p.title, url: urlDe(W.web, p.title), esTitulo: es });
  }

  // El resumen en castellano: en Marvel y DC, el de la Wikipedia, a partir del
  // artículo en inglés que enlaza la propia ficha; en los demás, la entradilla
  // de la wiki hermana en español. WikiDex ya está en castellano.
  async function resumen(f) {
    const W = WIKIS[f.wiki];
    if (W.comic && f.wikipediaEn) {
      const d = await pedir(WP.en, { action: "query", titles: f.wikipediaEn, redirects: "1", prop: "langlinks", lllang: "es" });
      const p = d.query && d.query.pages && d.query.pages[0];
      const es = p && p.langlinks && p.langlinks[0] && p.langlinks[0].title;
      if (!es) return null;
      const e = await pedir(WP.es, { action: "query", titles: es, redirects: "1", prop: "extracts", exintro: "1", explaintext: "1", exsentences: "4" });
      const q = e.query && e.query.pages && e.query.pages[0];
      if (!q || !q.extract) return null;
      return { titulo: q.title, texto: q.extract, url: urlDe("https://es.wikipedia.org/wiki/", q.title), fuente: "la Wikipedia" };
    }
    if (W.es && f.esTitulo) {
      const d = await pedir(W.es, { action: "parse", page: f.esTitulo, redirects: "1", section: "0", prop: "text", disablelimitreport: "1", disableeditsection: "1" });
      const doc = new DOMParser().parseFromString(String((d.parse && d.parse.text) || ""), "text/html");
      doc.querySelectorAll("aside, table, sup, style, script, .notice, .quote, figure").forEach((x) => x.remove());
      const parrafos = [...doc.querySelectorAll("p")].map((x) => x.textContent.replace(/\s+/g, " ").trim()).filter((t) => t.length > 40);
      let texto = parrafos.slice(0, 2).join(" ");
      if (texto.length > 700) { const corte = texto.lastIndexOf(". ", 700); texto = texto.slice(0, corte > 300 ? corte + 1 : 700) + (corte > 300 ? "" : "…"); }
      if (!texto) return null;
      return { titulo: d.parse.title, texto, url: urlDe(W.esWeb, d.parse.title), fuente: W.esNombre };
    }
    return null;
  }

  // ── Al azar ──
  // En Marvel y DC una página cualquiera suele ser un cómic suelto: se buscan
  // personajes y equipos de las realidades principales, con imagen. En las
  // demás, una página con imagen y algo de texto (ni listas ni galerías).
  async function azar(wiki) {
    wiki = WIKIS[wiki] ? wiki : ORDEN[Math.floor(Math.random() * ORDEN.length)];
    const W = WIKIS[wiki];
    const vale = W.comic ? (x) => ES_PRINCIPAL.test(x.title) && x.thumbnail
      : (x) => x.thumbnail && (x.length || 0) > 6000 && !x.title.includes("/") && !/^(List|Lista|Timeline|Gallery)/i.test(x.title);
    for (let i = 0; i < 4; i++) {
      const d = await pedir(W.api, { action: "query", generator: "random", grnnamespace: "0", grnlimit: "40", prop: "pageimages|info", piprop: "thumbnail", pithumbsize: "160", pilimit: "40", _: String(Date.now() + i) });
      const pages = (d.query && d.query.pages) || [];
      const p = pages.find(vale) || (i === 3 && pages.find((x) => x.thumbnail && !x.title.includes("/")));
      if (p) return { wiki, titulo: p.title };
    }
    throw new Error("Esta vez no ha salido nada: prueba otra vez");
  }

  // Las miniaturas de varias páginas a la vez (las de una desambiguación),
  // de 50 en 50, que es lo que deja la wiki: { título: url }
  async function miniaturas(wiki, titulos, ancho) {
    const fuera = {};
    for (let i = 0; i < titulos.length; i += 50) {
      const d = await pedir(WIKIS[wiki].api, { action: "query", titles: titulos.slice(i, i + 50).join("|"), redirects: "1",
        prop: "pageimages", piprop: "thumbnail", pithumbsize: String(ancho || 160), pilimit: "50" });
      const q = d.query || {}, de = {};
      (q.normalized || []).concat(q.redirects || []).forEach((x) => { de[x.to] = (de[x.from] || x.from); });
      (q.pages || []).forEach((p) => { const src = imagen(p.thumbnail && p.thumbnail.source, ancho || 160); if (src) fuera[de[p.title] || p.title] = src; });
    }
    return fuera;
  }

  FK.fuentes = { WIKIS, ORDEN, partes, imagen, buscar, ficha, resumen, azar, miniaturas, _pedir: pedir, _cache: cache };
})();
