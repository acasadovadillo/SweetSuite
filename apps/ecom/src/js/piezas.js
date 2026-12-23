/*
 * Ecom — Piezas que usan todas las vistas: los iconos, la etiqueta de un
 * estado, la inicial de quien se encarga, las barras de avance, las cabeceras
 * de página y el «aún no hay nada».
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  const M = EC.modelo, esc = EC.u.esc;
  const S = () => EC.almacen.S;

  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    mas: svg('<path d="M12 5v14M5 12h14"/>'),
    inicio: svg('<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1Z"/>'),
    calendario: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    tareas: svg('<path d="m4 7 2 2 3.5-3.5M4 15.5l2 2 3.5-3.5"/><path d="M13 7.5h7M13 16h7"/>'),
    cronograma: svg('<path d="M4 4v16h16"/><rect x="7" y="6.5" width="7" height="3" rx="1.5"/><rect x="10" y="11" width="8" height="3" rx="1.5"/><rect x="8" y="15.5" width="5" height="2.6" rx="1.3"/>'),
    campanas: svg('<path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1Z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.8 6a8.5 8.5 0 0 1 0 12"/>'),
    objetivos: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
    productos: svg('<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>'),
    pedidos: svg('<path d="M6 7h12l-1 13H7Z"/><path d="M9 9.5V6a3 3 0 0 1 6 0v3.5"/>'),
    gastos: svg('<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M7 15h3"/>'),
    proveedores: svg('<path d="M3 17V7h11v10"/><path d="M14 10h4l3 3.5V17h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
    ideas: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>'),
    atras: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    adelante: svg('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>'),
    enlace: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    fijar: svg('<path d="M9 4h6l-1 6 3 3H7l3-3Z"/><path d="M12 16v5"/>'),
    flecha: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  };

  // La etiqueta de un estado, con su punto de color
  const pastilla = (col, k) => { const [, t, c] = M.estado(col, k); return `<span class="pastilla" style="--c:${c}"><i></i>${esc(t)}</span>`; };
  // La inicial de quien se encarga, en su color (el primero en el acento)
  function persona(u, { grande = false } = {}) {
    if (!u) return "";
    const eq = S().equipo;
    // Los dos: sus dos iniciales, una encima de la otra
    if (u === "todos") return `<span class="iniciales" title="Los dos" aria-label="Los dos">${eq.slice(0, 2).map((p, k) => `<span class="inicial ${grande ? "grande" : ""} p${k}" aria-hidden="true">${esc(p.nombre.charAt(0).toUpperCase())}</span>`).join("")}</span>`;
    const i = eq.findIndex((p) => p.usuario === u);
    const nombre = M.nombreDe(eq, u);
    return `<span class="inicial ${grande ? "grande" : ""} p${u === "todos" ? "t" : i < 0 ? "x" : i}" title="${esc(nombre)}" aria-label="${esc(nombre)}">${esc(M.inicial(eq, u))}</span>`;
  }
  const barra = (fraccion, clase = "") => `<span class="barra ${clase}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(1, fraccion) * 100)}"><i style="width:${Math.min(100, Math.max(0, fraccion * 100)).toFixed(1)}%"></i></span>`;
  const cabeza = (titulo, texto, botones = "") => `<section class="cabeza"><div><h1>${titulo}</h1>${texto ? `<p>${texto}</p>` : ""}</div>${botones ? `<div class="botones">${botones}</div>` : ""}</section>`;
  const botonNuevo = (col, texto, previo) => `<button class="btn primario" data-a="nuevo" data-col="${col}" ${previo ? `data-previo='${esc(JSON.stringify(previo))}'` : ""}>${I.mas}${esc(texto)}</button>`;
  const vacio = (icono, titulo, texto, boton = "") => `<div class="bienvenida tarjeta"><span class="bienvenida-icono">${I[icono]}</span><p class="bienvenida-titulo">${titulo}</p><p class="suave">${texto}</p>${boton ? `<div class="botones">${boton}</div>` : ""}</div>`;
  // Chips de filtro: [[valor, texto]], el elegido y la acción
  const chips = (opciones, elegido, accion, extra = "") => `<div class="chips desliza" role="group">${opciones.map(([k, t]) =>
    `<button class="chip ${k === elegido ? "activo" : ""}" data-a="${accion}" data-v="${esc(k)}" aria-pressed="${k === elegido}" ${extra}>${esc(t)}</button>`).join("")}</div>`;
  const segmentos = (opciones, elegido, accion) => `<div class="segmentado" role="group">${opciones.map(([k, t]) =>
    `<button class="${k === elegido ? "activo" : ""}" data-a="${accion}" data-v="${esc(k)}" aria-pressed="${k === elegido}">${esc(t)}</button>`).join("")}</div>`;
  // Lo que se recuerda de cada vista (filtros y meses) mientras dura la sesión
  const filtros = {};
  const filtro = (vista, k, def) => (filtros[vista + "." + k] != null ? filtros[vista + "." + k] : def);
  const ponerFiltro = (vista, k, v) => { filtros[vista + "." + k] = v; EC.app.render(true); };
  const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return url; } };
  // Solo enlaces web: nada de javascript: ni otros esquemas
  const enlaceExterno = (url, texto) => url && /^https?:\/\//i.test(url) ? `<a class="enlace-ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${I.enlace}${esc(texto || host(url))}</a>` : "";
  const nombreProducto = (id) => { const p = id && S().doc.productos.find((x) => x.id === id); return p ? p.nombre : ""; };

  EC.piezas = { I, pastilla, persona, barra, cabeza, botonNuevo, vacio, chips, segmentos, filtro, ponerFiltro, enlaceExterno, nombreProducto };
})();
