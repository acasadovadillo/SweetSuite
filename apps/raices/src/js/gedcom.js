/*
 * Raíces — GEDCOM, el formato de siempre de la genealogía.
 *
 * Es el que exportan e importan MyHeritage, FamilySearch, Ancestry, Geni,
 * Gramps o RootsMagic. Un archivo .ged son líneas «nivel [@id@] ETIQUETA
 * valor»: INDI es una persona, FAM una familia (HUSB, WIFE y CHIL), SOUR una
 * fuente. Aquí se lee lo que Raíces sabe guardar (nombres, sexo, nacimiento,
 * bautismo, defunción, entierro, residencias, ocupación, notas, bodas,
 * fuentes y las coordenadas de los lugares) y se escribe GEDCOM 5.5.1 en UTF-8.
 * Las fotos y los documentos escaneados no viajan en el .ged: se quedan aquí.
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});
  const F = RZ.fechas;

  // ── Leer ──
  // Las líneas en árbol: { tag, id, valor, hijos }
  function arbolDe(texto) {
    const raiz = { hijos: [] }, pila = [raiz];
    String(texto).replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).forEach((linea) => {
      const m = /^\s*(\d+)\s+(?:(@[^@]+@)\s+)?(\S+)(?: (.*))?$/.exec(linea);
      if (!m) return;
      const nivel = +m[1], nodo = { tag: m[3].toUpperCase(), id: m[2] || null, valor: m[4] == null ? "" : m[4], hijos: [] };
      // CONT y CONC continúan el valor de la línea de arriba
      if ((nodo.tag === "CONT" || nodo.tag === "CONC") && pila[nivel]) {
        pila[nivel].valor += (nodo.tag === "CONT" ? "\n" : "") + nodo.valor;
        return;
      }
      while (pila.length > nivel + 1) pila.pop();
      const padre = pila[pila.length - 1];
      if (!padre) return;
      padre.hijos.push(nodo);
      pila[nivel + 1] = nodo;
      pila.length = nivel + 2;
    });
    return raiz.hijos;
  }
  const hijo = (n, tag) => n.hijos.find((h) => h.tag === tag) || null;
  const valor = (n, tag) => { const h = n && hijo(n, tag); return h ? h.valor.trim() : ""; };
  const todos = (n, tag) => n.hijos.filter((h) => h.tag === tag);

  // Un .ged → { personas, familias, fuentes, lugares } con ids nuevos
  function leer(texto) {
    const nodos = arbolDe(texto);
    if (!nodos.some((n) => n.tag === "HEAD") && !nodos.some((n) => n.tag === "INDI")) throw new Error("No parece un archivo GEDCOM");
    const nuevoId = () => RZ.u.uid() + Math.random().toString(36).slice(2, 5);
    const ids = new Map(), idDe = (x) => { if (!x) return null; if (!ids.has(x)) ids.set(x, nuevoId()); return ids.get(x); };
    const lugares = new Map();
    const notasGlobales = new Map(nodos.filter((n) => n.tag === "NOTE" && n.id).map((n) => [n.id, n.valor]));
    const nota = (n) => todos(n, "NOTE").map((x) => (/^@.+@$/.test(x.valor) ? notasGlobales.get(x.valor) || "" : x.valor)).filter(Boolean).join("\n\n");
    const hecho = (n) => {
      if (!n) return { fecha: "", lugar: "" };
      const plac = hijo(n, "PLAC"), lugar = plac ? plac.valor.trim() : "";
      if (plac) {
        const map = hijo(plac, "MAP");
        const coord = (t) => { const v = valor(map, t); if (!v) return null; const x = parseFloat(v.replace(/^[NSEW]/i, "")); return /^[SW]/i.test(v) ? -x : x; };
        if (map && coord("LATI") != null && coord("LONG") != null) lugares.set(RZ.modelo.claveLugar(lugar), { nombre: lugar, lat: coord("LATI"), lon: coord("LONG") });
      }
      return { fecha: F.deGedcom(valor(n, "DATE")), lugar };
    };
    const ahora = Date.now();
    const personas = [], familias = [], fuentes = [];
    const citas = new Map(); // id de fuente GEDCOM → personas que la citan

    nodos.filter((n) => n.tag === "SOUR" && n.id).forEach((n) => {
      fuentes.push({ id: idDe(n.id), titulo: valor(n, "TITL") || valor(n, "ABBR") || "Fuente sin título", tipo: "otro", fecha: "", lugar: "",
        cita: [valor(n, "AUTH"), valor(n, "PUBL"), valor(n, "REPO") && !/^@/.test(valor(n, "REPO")) ? valor(n, "REPO") : ""].filter(Boolean).join(" · "),
        notas: [valor(n, "TEXT"), nota(n)].filter(Boolean).join("\n\n"), personas: [], archivo: null, creado: ahora, mod: ahora });
    });

    nodos.filter((n) => n.tag === "INDI").forEach((n) => {
      const nm = hijo(n, "NAME");
      let nombre = "", apellidos = "";
      if (nm) {
        nombre = valor(nm, "GIVN"); apellidos = valor(nm, "SURN");
        if (!nombre && !apellidos) {
          const m = /^(.*?)\s*\/(.*)\/\s*(.*)$/.exec(nm.valor);
          if (m) { nombre = (m[1] + " " + m[3]).trim(); apellidos = m[2].trim(); }
          else nombre = nm.valor.trim();
        }
        // Los dos apellidos de aquí a veces van uno en SURN y otro detrás
        if (!valor(nm, "GIVN") && !valor(nm, "SURN")) { /* ya está */ }
      }
      // El mote: NICK, dentro del nombre (lo normal) o suelto
      const alias = ((nm && valor(nm, "NICK")) || valor(n, "NICK") || "").trim();
      const sexo = { M: "h", F: "m" }[valor(n, "SEX").toUpperCase()] || "";
      const nac = hecho(hijo(n, "BIRT")), def = hecho(hijo(n, "DEAT"));
      const eventos = [];
      const ev = (tag, tipo, nodo) => { const h = hecho(nodo); const ex = tag === "OCCU" || tag === "EDUC" ? nodo.valor.trim() : ""; eventos.push({ id: nuevoId(), tipo, fecha: h.fecha, lugar: h.lugar, nota: [ex, nota(nodo)].filter(Boolean).join(" · ") }); };
      todos(n, "BAPM").concat(todos(n, "CHR")).forEach((x) => ev(x.tag, "bautismo", x));
      todos(n, "RESI").forEach((x) => ev("RESI", "residencia", x));
      todos(n, "EDUC").forEach((x) => ev("EDUC", "estudios", x));
      todos(n, "EMIG").concat(todos(n, "IMMI")).forEach((x) => ev(x.tag, "emigracion", x));
      todos(n, "MILI").forEach((x) => ev("MILI", "servicio", x));
      todos(n, "BURI").concat(todos(n, "CREM")).forEach((x) => ev(x.tag, "entierro", x));
      todos(n, "EVEN").forEach((x) => ev("EVEN", "otro", x));
      const occu = todos(n, "OCCU");
      const id = idDe(n.id);
      personas.push({ id, nombre, apellidos, alias, sexo, nacimiento: nac, defuncion: def,
        fallecida: !!hijo(n, "DEAT") || !!def.fecha, ocupacion: occu.map((o) => o.valor.trim()).filter(Boolean).join(", "),
        notas: nota(n), foto: null, eventos: eventos.filter((e) => e.fecha || e.lugar || e.nota || e.tipo === "entierro"), creado: ahora, mod: ahora });
      // Las fuentes citadas en la persona o en sus hechos
      const citar = (nodo) => nodo.hijos.forEach((h) => { if (h.tag === "SOUR" && /^@.+@$/.test(h.valor)) { if (!citas.has(h.valor)) citas.set(h.valor, new Set()); citas.get(h.valor).add(id); } citar(h); });
      citar(n);
    });

    const existe = new Set(personas.map((p) => p.id));
    nodos.filter((n) => n.tag === "FAM").forEach((n) => {
      const c = (tag) => { const v = valor(n, tag); const id = v && ids.get(v); return id && existe.has(id) ? id : null; };
      const marr = hecho(hijo(n, "MARR"));
      const hijos = todos(n, "CHIL").map((h) => ids.get(h.valor.trim())).filter((x) => x && existe.has(x));
      const conyuges = [c("HUSB"), c("WIFE")];
      if (conyuges.filter(Boolean).length + hijos.length < 2) return;
      familias.push({ id: idDe(n.id), conyuges, hijos, tipo: hijo(n, "MARR") || !hijo(n, "_UST") ? "matrimonio" : "pareja", fecha: marr.fecha, lugar: marr.lugar,
        separacion: F.deGedcom(valor(hijo(n, "DIV"), "DATE")) || (hijo(n, "DIV") ? "sí" : ""), creado: ahora, mod: ahora });
    });
    citas.forEach((quienes, sid) => { const f = fuentes.find((x) => x.id === ids.get(sid)); if (f) f.personas = [...quienes]; });
    return { personas, familias, fuentes, lugares: [...lugares.values()].map((l) => Object.assign({ id: nuevoId(), creado: ahora, mod: ahora }, l)) };
  }

  // ── Escribir ──
  function escribir(d, { usuario } = {}) {
    const L = [], num = new Map();
    const xref = (pref, id) => { const k = pref + id; if (!num.has(k)) num.set(k, "@" + pref + (num.size + 1) + "@"); return num.get(k); };
    const linea = (nivel, tag, valor) => {
      if (valor == null || valor === "") { L.push(nivel + " " + tag); return; }
      const partes = String(valor).split("\n");
      L.push(nivel + " " + tag + " " + partes[0]);
      partes.slice(1).forEach((p) => L.push((nivel + 1) + " CONT " + p));
    };
    const hecho = (nivel, tag, h, extra) => {
      if (!h || !(h.fecha || h.lugar || extra)) return;
      linea(nivel, tag, extra === true ? "Y" : "");
      if (h.fecha) linea(nivel + 1, "DATE", F.aGedcom(h.fecha));
      if (h.lugar) {
        linea(nivel + 1, "PLAC", h.lugar);
        const l = RZ.modelo.lugar(d, h.lugar);
        if (l && l.lat != null && l.lon != null) {
          linea(nivel + 2, "MAP");
          linea(nivel + 3, "LATI", (l.lat < 0 ? "S" : "N") + Math.abs(l.lat).toFixed(5));
          linea(nivel + 3, "LONG", (l.lon < 0 ? "W" : "E") + Math.abs(l.lon).toFixed(5));
        }
      }
    };
    const hoy = new Date();
    linea(0, "HEAD");
    linea(1, "SOUR", "RAICES"); linea(2, "NAME", "Raíces (SweetSuite)"); linea(2, "VERS", RZ.app ? RZ.app.VERSION : "1");
    linea(1, "DATE", hoy.getDate() + " " + ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][hoy.getMonth()] + " " + hoy.getFullYear());
    linea(1, "GEDC"); linea(2, "VERS", "5.5.1"); linea(2, "FORM", "LINEAGE-LINKED");
    linea(1, "CHAR", "UTF-8");
    linea(1, "LANG", "Spanish");
    linea(1, "SUBM", "@U1@");
    linea(0, "@U1@ SUBM"); linea(1, "NAME", usuario || "Raíces");
    const EVENTO = { bautismo: "BAPM", residencia: "RESI", estudios: "EDUC", emigracion: "EMIG", servicio: "MILI", entierro: "BURI", trabajo: "OCCU", otro: "EVEN" };
    d.personas.forEach((p) => {
      linea(0, xref("I", p.id) + " INDI");
      linea(1, "NAME", ((p.nombre || "") + " /" + (p.apellidos || "") + "/").trim());
      if (p.nombre) linea(2, "GIVN", p.nombre);
      if (p.apellidos) linea(2, "SURN", p.apellidos);
      if ((p.alias || "").trim()) linea(2, "NICK", p.alias.trim());
      if (p.sexo) linea(1, "SEX", p.sexo === "h" ? "M" : "F");
      hecho(1, "BIRT", p.nacimiento);
      if (p.defuncion && (p.defuncion.fecha || p.defuncion.lugar)) hecho(1, "DEAT", p.defuncion);
      else if (p.fallecida) linea(1, "DEAT", "Y");
      if (p.ocupacion) linea(1, "OCCU", p.ocupacion);
      (p.eventos || []).forEach((e) => {
        const tag = EVENTO[e.tipo] || "EVEN";
        if (tag === "OCCU" || tag === "EDUC") { linea(1, tag, e.nota || ""); if (e.fecha) linea(2, "DATE", F.aGedcom(e.fecha)); if (e.lugar) linea(2, "PLAC", e.lugar); return; }
        hecho(1, tag, e, true);
        if (tag === "EVEN") linea(2, "TYPE", "Otro");
        if (e.nota) linea(2, "NOTE", e.nota);
      });
      if (p.notas) linea(1, "NOTE", p.notas);
      RZ.modelo.familiasComoConyuge(d, p.id).forEach((f) => linea(1, "FAMS", xref("F", f.id)));
      RZ.modelo.familiasComoHijo(d, p.id).forEach((f) => linea(1, "FAMC", xref("F", f.id)));
      d.fuentes.filter((s) => s.personas.includes(p.id)).forEach((s) => linea(1, "SOUR", xref("S", s.id)));
    });
    d.familias.forEach((f) => {
      linea(0, xref("F", f.id) + " FAM");
      const [a, b] = f.conyuges.map((c) => RZ.modelo.persona(d, c));
      // HUSB y WIFE por el sexo si se sabe; si no, por el orden
      let h = a, m = b;
      if ((a && a.sexo === "m") || (b && b.sexo === "h")) { h = b; m = a; }
      if (h) linea(1, "HUSB", xref("I", h.id));
      if (m) linea(1, "WIFE", xref("I", m.id));
      f.hijos.filter((x) => RZ.modelo.persona(d, x)).forEach((x) => linea(1, "CHIL", xref("I", x)));
      if (f.tipo !== "pareja" || f.fecha || f.lugar) hecho(1, "MARR", f, f.tipo !== "pareja");
      if (f.separacion) { linea(1, "DIV", F.normal(f.separacion) ? "" : "Y"); if (F.normal(f.separacion)) linea(2, "DATE", F.aGedcom(f.separacion)); }
    });
    d.fuentes.forEach((s) => {
      linea(0, xref("S", s.id) + " SOUR");
      linea(1, "TITL", s.titulo || "Fuente");
      if (s.cita) linea(1, "PUBL", s.cita);
      const texto = [s.fecha ? "Fecha: " + F.mostrar(s.fecha) : "", s.lugar ? "Lugar: " + s.lugar : "", s.notas].filter(Boolean).join("\n");
      if (texto) linea(1, "TEXT", texto);
    });
    linea(0, "TRLR");
    return L.join("\n") + "\n";
  }

  RZ.gedcom = { leer, escribir, arbolDe };
})();
