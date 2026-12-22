/*
 * Friki — Las fuentes: la Marvel Database y la DC Database (las wikis de
 * Fandom, las más completas de cada editorial) y la Wikipedia en español, para
 * los nombres de aquí («Lobezno» es Wolverine) y un resumen en castellano.
 *
 * Todo se pide con la API pública de MediaWiki, sin cookies ni referente: las
 * wikis ven la búsqueda, pero no quién eres en SweetSuite. Lo que devuelven se
 * guarda en memoria mientras la app está abierta, y nada más.
 */
(function () {
  "use strict";
  const FK = (window.FK = window.FK || {});

  const WIKIS = {
    marvel: { id: "marvel", editorial: "Marvel", nombre: "Marvel Database", api: "https://marvel.fandom.com/api.php", web: "https://marvel.fandom.com/wiki/" },
    dc: { id: "dc", editorial: "DC", nombre: "DC Database", api: "https://dc.fandom.com/api.php", web: "https://dc.fandom.com/wiki/" },
  };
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
        const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: ctl.signal });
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
  function partes(titulo) {
    const m = String(titulo).match(/^(.*?)\s*\(([^()]+)\)$/);
    if (!m) return { nombre: String(titulo), realidad: "" };
    const r = m[2].trim(), k = r.toLowerCase();
    return { nombre: m[1], realidad: REALIDADES[k] || r.replace(/^Earth-/i, "Tierra-") };
  }
  // Solo imágenes de las propias wikis, a un tamaño razonable
  function imagen(src, ancho) {
    const s = String(src || "");
    if (/^https:\/\/static\.wikia\.nocookie\.net\/[\w./%()\-~,!'+]+(\?[\w=&.-]*)?$/.test(s))
      return s.replace(/\/revision\/latest(\/[^?]*)?/, "/revision/latest/scale-to-width-down/" + (ancho || 320));
    if (/^https:\/\/upload\.wikimedia\.org\/[\w./%()\-~,!'+]+$/.test(s)) return s;
    return "";
  }

  const mismo = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

  // ── Buscar ──
  async function buscarCrudo(wiki, q) {
    const d = await pedir(WIKIS[wiki].api, { action: "query", generator: "search", gsrsearch: q, gsrlimit: "12", gsrnamespace: "0",
      prop: "pageimages|info", piprop: "thumbnail", pithumbsize: "160", pilimit: "12" });
    const pages = (d.query && d.query.pages) || [];
    return pages.sort((a, b) => a.index - b.index).map((p) => Object.assign({ wiki, titulo: p.title, largo: p.length || 0, imagen: imagen(p.thumbnail && p.thumbnail.source, 160) }, partes(p.title)));
  }
  // La página que se llama justo así (o a la que lleva ese nombre), si existe:
  // la búsqueda de la wiki a veces no la saca («Batman» en DC)
  async function titulado(wiki, q) {
    const d = await pedir(WIKIS[wiki].api, { action: "query", titles: q.charAt(0).toUpperCase() + q.slice(1), redirects: "1", prop: "pageimages|info", piprop: "thumbnail", pithumbsize: "160" });
    return ((d.query && d.query.pages) || []).filter((p) => !p.missing && !p.invalid && p.ns === 0)
      .map((p) => Object.assign({ wiki, titulo: p.title, largo: p.length || 0, imagen: imagen(p.thumbnail && p.thumbnail.source, 160) }, partes(p.title)));
  }
  // La búsqueda de la wiki pone delante versiones raras (Tierra-10005…): se
  // busca también en la realidad principal y esas van primero, empezando por
  // las que no son clones ni dobles, y de ellas la de la página más larga (la
  // del personaje es enorme: «James Howlett (Earth-616)» antes que «Wolverines»)
  const PRINCIPAL_DE = { marvel: "Earth-616", dc: "Prime Earth" };
  const ES_PRINCIPAL = /\((Earth-616|Prime Earth|New Earth)\)$/;
  const SENCILLO = /^[^()]+\([^()]+\)$/;
  const trocear = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  async function buscarEn(wiki, q) {
    const [a, b, exacto] = await Promise.all([buscarCrudo(wiki, q), buscarCrudo(wiki, q + " " + PRINCIPAL_DE[wiki]).catch(() => []), titulado(wiki, q).catch(() => [])]);
    const exactos = exacto.concat(a.filter((r) => mismo(r.titulo, q)));
    // De la búsqueda extra solo vale lo que se parece a lo buscado (alguna
    // palabra en común) o es una página de las grandes; lo demás es ruido
    const palabras = new Set(trocear(q)), parecido = (r) => trocear(r.nombre).some((w) => palabras.has(w));
    const extra = b.filter((r) => parecido(r) || r.largo > 150000).slice(0, 4);
    const principales = extra.concat(a).filter((r) => ES_PRINCIPAL.test(r.titulo)).sort((x, y) => (SENCILLO.test(y.titulo) - SENCILLO.test(x.titulo)) || (y.largo - x.largo));
    const vistos = new Set();
    return exactos.concat(principales, a, extra).filter((r) => !r.titulo.includes("/") && !vistos.has(r.titulo) && vistos.add(r.titulo)).slice(0, 16);
  }

  // La Wikipedia en español, para los nombres de aquí: si lo que se busca es
  // un personaje de cómic, dice cómo se llama en inglés («Lobezno» → Wolverine)
  const DE_COMIC = /\b(Marvel|DC Comics|cómics?|historietas?|superh[ée]roe|supervillan[oa])\b/i;
  async function enEspanol(q) {
    const d = await pedir(WP.es, { action: "query", generator: "search", gsrsearch: q, gsrlimit: "4", gsrnamespace: "0",
      prop: "extracts|langlinks", exintro: "1", explaintext: "1", exsentences: "2", exlimit: "4", lllang: "en", lllimit: "20" });
    const pages = ((d.query && d.query.pages) || []).sort((a, b) => a.index - b.index);
    const p = pages.find((x) => DE_COMIC.test(x.extract || ""));
    if (!p) return null;
    const en = p.langlinks && p.langlinks[0] ? p.langlinks[0].title : p.title;
    return { titulo: p.title, extracto: p.extract || "", en: en.replace(/\s*\((character|comics?|DC Comics|Marvel Comics)\)$/i, ""),
      url: "https://es.wikipedia.org/wiki/" + encodeURIComponent(p.title.replace(/ /g, "_")) };
  }

  // Busca en las dos wikis (o en una) y, si el nombre es el de aquí, también
  // por el de allí. Devuelve { resultados: {marvel, dc}, es, errores }
  async function buscar(q, wikis) {
    wikis = wikis || ["marvel", "dc"];
    const errores = [];
    const de = (w, t) => buscarEn(w, t).catch((e) => { errores.push(WIKIS[w].nombre + ": " + e.message); return []; });
    const [es, ...listas] = await Promise.all([enEspanol(q).catch(() => null)].concat(wikis.map((w) => de(w, q))));
    const resultados = {};
    wikis.forEach((w, i) => { resultados[w] = listas[i]; });
    if (es && es.en && !mismo(es.en, q)) {
      const otras = await Promise.all(wikis.map((w) => de(w, es.en)));
      wikis.forEach((w, i) => {
        const vistos = new Set(), todo = otras[i].concat(resultados[w]);
        resultados[w] = todo.filter((r) => !vistos.has(r.titulo) && vistos.add(r.titulo)).slice(0, 18);
      });
    }
    return { resultados, es, errores: [...new Set(errores)] };
  }

  // ── Una ficha ──
  async function ficha(wiki, titulo) {
    if (!WIKIS[wiki]) throw new Error("Esa wiki no está entre las fuentes");
    const d = await pedir(WIKIS[wiki].api, { action: "parse", page: titulo, redirects: "1", prop: "text|categories",
      disableeditsection: "1", disablelimitreport: "1", disabletoc: "1" });
    const p = d.parse;
    const cats = (p.categories || []).map((c) => c.category);
    const f = FK.limpiar.ficha(p.text, wiki, { desambiguacion: cats.some((c) => /^Disambig/i.test(c)) });
    return Object.assign(f, partes(p.title), { wiki, titulo: p.title, url: WIKIS[wiki].web + encodeURIComponent(p.title.replace(/ /g, "_")).replace(/%2F/g, "/") });
  }

  // El resumen en castellano de la Wikipedia, a partir del artículo en inglés
  // que enlaza la propia ficha
  async function resumen(tituloEn) {
    const d = await pedir(WP.en, { action: "query", titles: tituloEn, redirects: "1", prop: "langlinks", lllang: "es" });
    const p = d.query && d.query.pages && d.query.pages[0];
    const es = p && p.langlinks && p.langlinks[0] && p.langlinks[0].title;
    if (!es) return null;
    const e = await pedir(WP.es, { action: "query", titles: es, redirects: "1", prop: "extracts", exintro: "1", explaintext: "1", exsentences: "4" });
    const q = e.query && e.query.pages && e.query.pages[0];
    if (!q || !q.extract) return null;
    return { titulo: q.title, texto: q.extract, url: "https://es.wikipedia.org/wiki/" + encodeURIComponent(q.title.replace(/ /g, "_")) };
  }

  // ── Al azar ──
  // Una página cualquiera de la wiki suele ser un cómic suelto; se buscan
  // personajes y equipos de las realidades principales, con imagen.
  async function azar(wiki) {
    wiki = wiki || (Math.random() < 0.5 ? "marvel" : "dc");
    for (let i = 0; i < 4; i++) {
      const d = await pedir(WIKIS[wiki].api, { action: "query", generator: "random", grnnamespace: "0", grnlimit: "40", prop: "pageimages", piprop: "thumbnail", pithumbsize: "160", pilimit: "40", _: String(Date.now() + i) });
      const pages = (d.query && d.query.pages) || [];
      const p = pages.find((x) => ES_PRINCIPAL.test(x.title) && x.thumbnail) || (i === 3 && pages.find((x) => x.thumbnail && /\)$/.test(x.title)));
      if (p) return { wiki, titulo: p.title };
    }
    throw new Error("Esta vez no ha salido nada: prueba otra vez");
  }

  // Las miniaturas de varias páginas a la vez (las de una desambiguación),
  // de 50 en 50, que es lo que deja la wiki: { título: url }
  async function miniaturas(wiki, titulos) {
    const fuera = {};
    for (let i = 0; i < titulos.length; i += 50) {
      const d = await pedir(WIKIS[wiki].api, { action: "query", titles: titulos.slice(i, i + 50).join("|"), redirects: "1",
        prop: "pageimages", piprop: "thumbnail", pithumbsize: "160", pilimit: "50" });
      const q = d.query || {}, de = {};
      (q.normalized || []).concat(q.redirects || []).forEach((x) => { de[x.to] = (de[x.from] || x.from); });
      (q.pages || []).forEach((p) => { const src = imagen(p.thumbnail && p.thumbnail.source, 160); if (src) fuera[de[p.title] || p.title] = src; });
    }
    return fuera;
  }

  FK.fuentes = { WIKIS, partes, imagen, buscar, ficha, resumen, azar, miniaturas, _pedir: pedir, _cache: cache };
})();
