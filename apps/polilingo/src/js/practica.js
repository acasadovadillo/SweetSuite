/*
 * Polilingo — Practicar: las lecciones, el alfabeto y el repaso, de ejercicio
 * en ejercicio. Lo que se falla vuelve al final hasta que sale.
 *
 *   #practica/leccion/<idioma>:<tema>:<parte> · #practica/letras/<grupo> · #practica/repaso
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const { esc } = PL.u, U = PL.u, A = PL.almacen, E = PL.estudio, M = PL.motor, $ = PL.ui.$;
  const { I, ext, lectura, plural } = PL.piezas;
  const aj = () => A.S.doc.ajustes;
  let P = null;

  // ── Empezar ──
  function preparar(clave) {
    const [que, ...r] = clave.split("/"), arg = r.join("/");
    const op = (id) => ({ voz: PL.voz.hay(id), escribir: aj().escribir !== false });
    let L = E.actual(), pasos, titulo, volver = "#aprender", leccion = null, xs;
    if (que === "leccion") {
      const [id, tema, parte] = arg.split(":"), t = PL.temas.find((x) => x.id === tema);
      if (!PL.idiomas[id] || !t || !E.PARTES[parte]) return null;
      L = PL.idiomas[id]; leccion = arg; volver = "#tema/" + tema; titulo = t.nombre + " · " + E.PARTES[parte];
      xs = E.deLeccion(id, tema, +parte);
      pasos = M.leccion(xs, L, L.items, op(id));
    } else if (que === "letras") {
      const g = L.letras[+arg];
      if (!g || !E.tieneAlfabeto(L.id)) return null;
      volver = "#letras"; titulo = (g.grupo ? g.grupo + " · " : "") + g.nombre;
      const ini = L.letras.slice(0, +arg).reduce((s, x) => s + x.items.length, 0);
      xs = E.letras[L.id].slice(ini, ini + g.items.length);
      pasos = M.leccion(xs, L, E.letras[L.id].filter((x) => x.grupo === (g.grupo || "")), op(L.id));
    } else {
      const l = E.tocan(L.id).slice(0, aj().porSesion || 20);
      titulo = "Repaso"; volver = "#repasar"; xs = l.map((p) => p.x);
      pasos = M.repaso(l, L, E.todas(L.id), Object.assign(op(L.id), { letras: E.letras[L.id] }));
    }
    if (!pasos.length) return null;
    return { clave, tipo: que, L, titulo, volver, leccion, xs, pasos, i: 0, fase: "pregunta", res: null, vistos: new Set(), fallados: new Set(), bien: 0, total: 0, t0: Date.now(), fin: null, puestas: [], escrito: "", par: null, hechas: [], mal: null };
  }
  const paso = () => P.pasos[P.i];
  // Al llegar a un ejercicio, la voz lo dice (si no, estropearía la respuesta)
  function alLlegar() {
    const p = paso();
    if (!p) return;
    if (p.tipo === "escucha" || (aj().auto !== false && (p.tipo === "presenta" || (p.tipo === "elige" && p.al === "es" && p.x.tipo !== "l")))) PL.voz.decir(p.x.voz, P.L.id);
  }

  // ── Pintar ──
  const grande = (x, conLectura) => `<div class="pregunta-ext">${ext(x, P.L.id, "grande")}${conLectura ? lectura(x) : ""}</div>`;
  const altavoz = (x, gordo) => (PL.voz.hay(P.L.id) ? `<div class="altavoces"><button type="button" class="${gordo ? "altavoz-gordo" : "icono oir"}" data-a="oir" data-k="${esc(x.id)}" aria-label="Escuchar" title="Escuchar (espacio)">${I.altavoz}</button><button type="button" class="icono oir" data-a="oirLento" data-k="${esc(x.id)}" aria-label="Escuchar despacio" title="Escuchar despacio">${I.lento}</button></div>` : "");
  const resuelto = () => P.fase === "resuelto";

  function opcionesHtml(p) {
    return `<div class="opciones ${p.x.tipo === "l" ? "de-letras" : ""}" role="group" aria-label="Respuestas">${p.ops.map((o, i) => {
      const c = !resuelto() ? "" : o === p.x ? "buena" : P.res.elegida === i ? "mala" : "apagada";
      const t = p.al === "ext" ? ext(o, P.L.id) + (o.tipo === "l" ? "" : lectura(o)) : `<span>${esc(o.es)}</span>`;
      return `<button type="button" class="respuesta ${c}" data-a="elegir" data-i="${i}" ${resuelto() ? "disabled" : ""}><kbd>${i + 1}</kbd><span class="respuesta-texto">${t}</span></button>`;
    }).join("")}</div>`;
  }
  const PINTA = {
    presenta: (p) => `<p class="orden">${p.x.tipo === "l" ? "Signo nuevo" : p.x.tipo === "f" ? "Frase nueva" : "Palabra nueva"}</p>
      <div class="tarjeta presenta">${grande(p.x, p.x.tipo !== "l")}<p class="significa">${esc(p.x.es)}</p>${p.x.nota ? `<p class="suave">${esc(p.x.nota)}</p>` : ""}${p.x.ej ? `<p class="suave">Como en <b class="ext-${P.L.id}" lang="${P.L.id}">${esc(p.x.ej)}</b>, «${esc(p.x.ejes)}».</p>` : ""}${altavoz(p.x)}</div>`,
    elige: (p) => (p.al === "es"
      ? `<p class="orden">${p.x.tipo === "l" ? "¿Cómo suena?" : "¿Qué significa?"}</p>${grande(p.x, p.x.tipo !== "l")}${p.x.tipo === "l" ? "" : altavoz(p.x)}${opcionesHtml(p)}`
      : `<p class="orden">${p.x.tipo === "l" ? "¿Qué signo suena así?" : "¿Cómo se dice?"}</p><p class="pregunta-es">${esc(p.x.es)}</p>${opcionesHtml(p)}`),
    escucha: (p) => `<p class="orden">Escucha. ¿Qué significa?</p>${resuelto() ? grande(p.x, true) : ""}${altavoz(p.x, true)}${opcionesHtml(Object.assign(p, { al: "es" }))}`,
    ordena: (p) => {
      const dir = P.L.dir ? ' dir="rtl"' : "", f = (i, a) => `<button type="button" class="ficha-pal ext-${P.L.id}" data-a="${a}" data-i="${i}" ${resuelto() ? "disabled" : ""}>${esc(p.fichas[i])}</button>`;
      return `<p class="orden">Ordena la frase</p><p class="pregunta-es">${esc(p.x.es)}</p>
        <div class="hueco ${resuelto() ? (P.res.ok ? "buena" : "mala") : ""}" lang="${P.L.id}"${dir} aria-label="Tu frase">${P.puestas.map((i) => f(i, "quitaFicha")).join("")}</div>
        <div class="fichas" lang="${P.L.id}"${dir}>${p.fichas.map((_, i) => (P.puestas.includes(i) ? `<span class="ficha-pal vacia ext-${P.L.id}" aria-hidden="true">${esc(p.fichas[i])}</span>` : f(i, "ponFicha"))).join("")}</div>`;
    },
    escribe: (p) => `<p class="orden">Escríbelo en ${esc(P.L.nombre.toLowerCase())}</p><p class="pregunta-es">${esc(p.x.es)}</p>
      <form id="f-escribe" class="form"><input name="r" class="escribe" value="${esc(P.escrito)}" ${resuelto() ? "disabled" : ""} aria-label="Tu respuesta" placeholder="${E.tieneAlfabeto(P.L.id) ? "Con sus letras o con las nuestras" : "Tu respuesta"}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></form>`,
    parejas: (p) => {
      const col = (l, lado) => `<div>${l.map((x) => {
        const c = P.hechas.includes(x.id) ? "hecha" : P.par && P.par.lado === lado && P.par.id === x.id ? "elegida" : P.mal && P.mal[lado] === x.id ? "mala" : "";
        return `<button type="button" class="respuesta ${c}" data-a="pareja" data-lado="${lado}" data-k="${esc(x.id)}" ${P.hechas.includes(x.id) ? "disabled" : ""}>${lado === "ext" ? ext(x, P.L.id) : `<span>${esc(x.es)}</span>`}</button>`;
      }).join("")}</div>`;
      p.izq = p.izq || M.barajar(p.xs); p.der = p.der || M.barajar(p.xs);
      return `<p class="orden">Une las parejas</p><div class="parejas">${col(p.izq, "ext")}${col(p.der, "es")}</div>`;
    },
  };

  // Abajo: comprobar, o cómo ha ido y seguir
  function pie(p) {
    if (resuelto() && P.res.ok !== null) {
      const r = P.res, buena = p.x ? `${ext(p.x, P.L.id)}${p.x.tipo === "l" ? `<span class="pal-es">${esc(p.x.es)}</span>` : lectura(p.x)}` : "";
      return `<div class="pie-practica ${r.ok ? "bien" : "mal"}"><div class="veredicto" role="status"><b>${r.ok ? (r.casi ? "Bien, pero fíjate:" : "Correcto") : "Es así:"}</b>${!r.ok || r.casi || p.tipo === "escribe" ? `<span class="pal-texto">${buena}</span>` : ""}</div>
        <button type="button" class="btn primario grande" id="seguir" data-a="seguir">Continuar</button></div>`;
    }
    if (p.tipo === "presenta") return `<div class="pie-practica"><button type="button" class="btn primario grande" id="seguir" data-a="seguir">Continuar</button></div>`;
    if (p.tipo === "ordena") return `<div class="pie-practica"><button type="button" class="btn grande" data-a="noLoSe">No lo sé</button><button type="button" class="btn primario grande" data-a="comprobar" ${P.puestas.length ? "" : "disabled"}>Comprobar</button></div>`;
    if (p.tipo === "escribe") return `<div class="pie-practica"><button type="button" class="btn grande" data-a="noLoSe">No lo sé</button><button type="submit" form="f-escribe" class="btn primario grande">Comprobar</button></div>`;
    if (p.tipo === "parejas") return P.hechas.length === p.xs.length ? `<div class="pie-practica"><button type="button" class="btn primario grande" id="seguir" data-a="seguir">Continuar</button></div>` : "";
    return `<div class="pie-practica"><button type="button" class="btn grande" data-a="noLoSe">No lo sé</button></div>`;
  }

  function final() {
    const f = P.fin, sig = P.tipo === "leccion" ? E.proxima(P.L.id) : null, quedan = P.tipo === "repaso" ? E.tocan(P.L.id).length : 0;
    const fall = P.xs.filter((x) => P.fallados.has(x.id));
    return `<section class="final"><h1>${P.tipo === "leccion" ? "Lección terminada" : P.tipo === "letras" ? "Grupo terminado" : "Repaso terminado"}</h1>
      <p class="suave">${f.bien} de ${f.total} a la primera, en ${U.duracion(f.ms)}. ${P.tipo === "repaso" ? (quedan ? "Te quedan " + plural(quedan, "palabra", "palabras") + " para hoy." : "Por hoy no te toca nada más.") : "Mañana volverán en el repaso."}</p>
      ${fall.length ? `<h2>Para fijarte</h2><ul class="lista-pal">${fall.map((x) => `<li class="pal">${PL.piezas.oir(x, P.L.id)}<span class="pal-texto">${ext(x, P.L.id)}${lectura(x)}<span class="pal-es">${esc(x.es)}</span></span></li>`).join("")}</ul>` : ""}
      ${P.leccion && P.leccion.endsWith(":2") ? `<h2>Para saber más</h2><p class="nota-tema">${P.L.notas[P.leccion.split(":")[1]]}</p>` : ""}
      <div class="botones"><a class="btn grande" href="${P.volver}">Terminar</a>
        ${sig ? `<a class="btn primario grande" href="#practica/leccion/${P.L.id}:${sig.tema.id}:${sig.parte}">Siguiente lección</a>` : quedan ? `<button type="button" class="btn primario grande" data-a="otroRepaso">Seguir repasando</button>` : ""}</div></section>`;
  }

  PL.vistas.practica = {
    html(arg) {
      const clave = location.hash.replace(/^#practica\//, "") || arg || "repaso";
      if (!P || P.clave !== decodeURIComponent(clave)) {
        P = preparar(decodeURIComponent(clave));
        if (P) alLlegar();
      }
      if (!P) return `<section class="cabeza"><h1>Nada que practicar</h1><p>No te toca ninguna palabra ahora mismo.</p></section><a class="btn" href="#aprender">Ir a Aprender</a>`;
      if (P.fin) return final();
      const p = paso();
      return `<div class="practica"><div class="practica-cab"><button type="button" class="icono" data-a="salirPractica" aria-label="Salir" title="Salir">${PL.piezas.svg('<path d="M6 6l12 12M18 6 6 18"/>')}</button>${PL.piezas.barra(P.i, P.pasos.length, "Avance de la lección")}<span class="practica-titulo">${esc(P.titulo)}</span></div>
        <div class="ejercicio ejercicio-${p.tipo}" data-paso="${P.i}">${PINTA[p.tipo](p)}</div>${pie(p)}</div>`;
    },
    alPintar() {
      if (!P || P.fin) return;
      const f = $("#f-escribe");
      if (f) {
        f.r.addEventListener("input", () => { P.escrito = f.r.value; });
        f.addEventListener("submit", (ev) => { ev.preventDefault(); if (!resuelto() && P.escrito.trim()) responder(M.corregir(P.escrito, paso().x, P.L)); });
        if (!resuelto()) f.r.focus({ preventScroll: true });
      }
      const s = $("#seguir");
      if (s && window.matchMedia("(pointer: fine)").matches) s.focus({ preventScroll: true, focusVisible: false });
    },
  };

  // ── Responder ──
  function responder(r) {
    const p = paso();
    P.fase = "resuelto"; P.res = r;
    P.vistos.add(p.x.id);
    if (!p.otra) { P.total++; if (r.ok) P.bien++; }
    if (!r.ok) {
      P.fallados.add(p.x.id);
      // Vuelve al final, hasta que salga
      const q = Object.assign({}, p, { otra: true });
      if (q.ops) q.ops = M.barajar(q.ops);
      if (q.fichas) q.fichas = M.barajar(q.fichas);
      P.pasos.push(q);
    }
    if (p.tipo !== "escucha" && aj().auto !== false && p.x.tipo !== "l" && !(p.tipo === "elige" && p.al === "es" && r.ok)) PL.voz.decir(p.x.voz, P.L.id);
    PL.app.render(true);
  }
  function seguir() {
    const p = paso();
    if (p.tipo === "presenta") P.vistos.add(p.x.id);
    P.i++; P.fase = "pregunta"; P.res = null; P.puestas = []; P.escrito = ""; P.par = null; P.hechas = []; P.mal = null;
    if (P.i < P.pasos.length) { PL.app.render(true); window.scrollTo(0, 0); alLlegar(); return; }
    P.fin = { bien: P.bien, total: P.total, ms: Date.now() - P.t0 };
    PL.voz.callar();
    E.apuntar({ idioma: P.L.id, tipo: P.tipo, leccion: P.leccion, vistos: P.vistos, fallados: P.fallados, bien: P.bien, total: P.total, ms: P.fin.ms });
    window.scrollTo(0, 0);
  }

  Object.assign(PL.acc, {
    elegir(el) { if (resuelto()) return; const i = +el.dataset.i, p = paso(); responder({ ok: p.ops[i] === p.x, elegida: i }); },
    noLoSe: () => { if (!resuelto()) responder({ ok: false }); },
    seguir,
    ponFicha(el) { P.puestas.push(+el.dataset.i); PL.app.render(true); },
    quitaFicha(el) { P.puestas = P.puestas.filter((i) => i !== +el.dataset.i); PL.app.render(true); },
    comprobar() { const p = paso(); responder({ ok: M.ordenBien(P.puestas.map((i) => p.fichas[i]), p.x, P.L) }); },
    pareja(el) {
      const lado = el.dataset.lado, id = el.dataset.k, x = paso().xs.find((y) => y.id === id);
      if (lado === "ext" && aj().auto !== false && x.tipo !== "l") PL.voz.decir(x.voz, P.L.id);
      if (!P.par || P.par.lado === lado) { P.par = { lado, id }; P.mal = null; }
      else {
        const otro = paso().xs.find((y) => y.id === P.par.id);
        if (otro === x) { P.hechas.push(id); P.mal = null; }
        else P.mal = { [lado]: id, [P.par.lado]: P.par.id };
        P.par = null;
      }
      PL.app.render(true);
    },
    otroRepaso: () => { P = null; PL.app.render(true); },
    async salirPractica() {
      if (P && P.i > 2 && !(await PL.ui.confirmar("¿Salir sin terminar?", { detalle: "Lo que has hecho en esta lección no se guardará.", si: "Salir", no: "Seguir" }))) return;
      const v = P ? P.volver : "#aprender";
      P = null; location.hash = v;
    },
  });
  // Al irse a otra página, la lección a medias se deja
  window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#practica")) { P = null; PL.voz.callar(); } });

  // Con el teclado: 1–4 eligen, Intro sigue, espacio lo repite
  document.addEventListener("keydown", (ev) => {
    if (!P || P.fin || !document.body.classList.contains("vista-practica") || !$("#hoja").hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (ev.target.matches("input, textarea")) return;
    const p = paso();
    if (/^[1-4]$/.test(ev.key) && p.ops && !resuelto() && p.ops[ev.key - 1]) { ev.preventDefault(); responder({ ok: p.ops[ev.key - 1] === p.x, elegida: ev.key - 1 }); return; }
    if (ev.key === "Enter" && !ev.target.closest("button, a")) { const b = $(".pie-practica .primario"); if (b && !b.disabled) { ev.preventDefault(); b.click(); } return; }
    if (ev.key === " " && p.x && !ev.target.closest("button:not(#seguir)") && (p.tipo !== "elige" || p.al === "es" || resuelto())) { ev.preventDefault(); PL.voz.decir(p.x.voz, P.L.id); }
  });

  // ── Repasar ──
  PL.vistas.repasar = {
    html() {
      const L = E.actual(), l = E.tocan(L.id), n = Math.min(l.length, aj().porSesion || 20), otros = E.ORDEN.filter((id) => id !== L.id).map((id) => [id, E.tocan(id).length]).filter((o) => o[1]);
      const hoy = U.dia(), fut = A.S.doc.palabras.filter((p) => p.id.startsWith(L.id + ":") && p.toca > hoy), dias = [1, 2, 3, 4, 5, 6, 7].map((d) => [U.masDias(hoy, d), d]).map(([dd, d]) => [dd, d, fut.filter((p) => p.toca === dd).length]).filter((d) => d[2]);
      const cuando = (dd, d) => (d === 1 ? "Mañana" : U.fecha(U.fechaDe(dd)).replace(/^./, (c) => c.toUpperCase()));
      return `${PL.piezas.cabeza("Repasar", "Cada palabra vuelve justo antes de que se te olvide: al día siguiente, a los 3, a los 7, a los 16…")}
        ${l.length ? `<div class="tarjeta hoy"><div><b class="hoy-num">${l.length}</b><span>${l.length === 1 ? "palabra te toca" : "te tocan"} hoy</span></div><a class="btn primario grande" href="#practica/repaso">Repasar ${n}</a></div>`
          : `<div class="tarjeta"><h3>${fut.length ? "Por hoy no te toca nada" : "Aún no hay nada que repasar"}</h3><p class="suave">${fut.length ? "Si tienes ganas, sigue con una lección nueva." : "Lo que aprendas en las lecciones aparecerá aquí al día siguiente."}</p><a class="btn" href="#aprender">Ir a Aprender</a></div>`}
        ${dias.length ? `<h2>Próximos días</h2><div class="tarjeta filas">${dias.map(([dd, d, c]) => `<div class="fila baja"><div class="fila-texto"><b>${esc(cuando(dd, d))}</b></div><div class="fila-control suave">${plural(c, "palabra", "palabras")}</div></div>`).join("")}</div>` : ""}
        ${otros.length ? `<h2>En tus otros idiomas</h2><div class="tarjeta filas">${otros.map(([id, c]) => `<button type="button" class="fila fila-idioma" data-a="repasarEn" data-id="${id}"><b class="sello" lang="${id}">${PL.idiomas[id].sello}</b><div class="fila-texto"><b>${esc(PL.idiomas[id].nombre)}</b><span>${plural(c, "palabra", "palabras")} para hoy</span></div>${I.flecha}</button>`).join("")}</div>` : ""}`;
    },
  };
  PL.acc.repasarEn = (el) => { A.cambiarAjustes((a) => { a.idioma = el.dataset.id; }, { render: false }); P = null; location.hash = "#practica/repaso"; };

  PL.practica = { estado: () => P };
})();
