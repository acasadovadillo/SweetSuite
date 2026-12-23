/*
 * Ecom — Las cuentas de la tienda, sin pantalla: estados, dinero, márgenes,
 * beneficio de un periodo, el avance de los objetivos y qué cae cada día en
 * el calendario. Todo son funciones puras sobre el documento (EC.almacen).
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});

  // ── Los estados de cada cosa, con su nombre y su color ──
  // Los colores son los de la paleta de OpenClaw: se leen bien en los dos temas.
  const ESTADOS = {
    tareas: [["pendiente", "Por hacer", "#8795a7"], ["haciendo", "En marcha", "#599cf3"], ["hecha", "Hecha", "#1bc565"]],
    fases: [["pendiente", "Por empezar", "#8795a7"], ["haciendo", "En marcha", "#599cf3"], ["hecha", "Terminada", "#1bc565"]],
    campanas: [["idea", "Idea", "#8795a7"], ["preparando", "Preparando", "#f6b94b"], ["programada", "Programada", "#599cf3"], ["publicada", "Publicada", "#1bc565"]],
    productos: [["idea", "Idea", "#8795a7"], ["investigando", "Investigando", "#a78bf7"], ["probando", "Probando", "#599cf3"], ["ganador", "Ganador", "#1bc565"], ["descartado", "Descartado", "#ff5c5c"]],
    pedidos: [["pendiente", "Pendiente", "#f6b94b"], ["enviado", "Enviado", "#599cf3"], ["entregado", "Entregado", "#1bc565"], ["devuelto", "Devuelto", "#ff5c5c"]],
    ideas: [["producto", "Producto", "#ff8067"], ["nota", "Nota", "#8795a7"], ["reunion", "Reunión", "#31b9b0"]],
  };
  const estado = (col, k) => (ESTADOS[col] || []).find((e) => e[0] === k) || (ESTADOS[col] || [])[0] || [k, k, "#8795a7"];

  const CANALES = ["TikTok", "Instagram", "Facebook", "YouTube", "Pinterest", "Meta Ads", "TikTok Ads", "Google Ads", "Email", "Otro"];
  const CATEGORIAS_GASTO = [["anuncios", "Anuncios"], ["suscripciones", "Suscripciones"], ["muestras", "Muestras"], ["tienda", "Tienda y dominio"], ["otros", "Otros"]];
  const PLATAFORMAS = ["AliExpress", "CJdropshipping", "Alibaba", "Zendrop", "Spocket", "Temu", "Proveedor local", "Otro"];
  const TIPOS_OBJETIVO = [
    ["facturacion", "Facturación", "€"], ["beneficio", "Beneficio", "€"], ["pedidos", "Pedidos", "pedidos"],
    ["unidades", "Unidades vendidas", "unidades"], ["manual", "Otro (lo apuntáis a mano)", ""],
  ];

  // ── Dinero ──
  const nfE = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
  const nfE2 = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const n = (v) => (typeof v === "number" && isFinite(v) ? v : 0);
  const redondo = (v) => Math.round(n(v) * 100) / 100;
  // Sin céntimos si es redondo (1.250 €); con ellos si los tiene (12,90 €)
  const euros = (v) => (Math.abs(n(v) % 1) > 0.004 ? nfE2 : nfE).format(redondo(v));
  const pct = (v) => (isFinite(v) ? Math.round(v * 100) + " %" : "—");

  // ── Productos ──
  // Lo que cuesta poner uno en casa del cliente y lo que queda
  function margen(p) {
    const coste = n(p.coste) + n(p.envio);
    const precio = n(p.precio);
    const eur = precio - coste;
    return { coste, precio, eur, pct: precio > 0 ? eur / precio : NaN, sabe: precio > 0 && coste > 0 };
  }
  // El ROAS con el que no se gana ni se pierde: precio / margen
  const roasEquilibrio = (p) => { const m = margen(p); return m.eur > 0 ? m.precio / m.eur : NaN; };

  // ── Fechas (días «2026-12-23», en la hora de aquí) ──
  const hoy = () => EC.u.dia();
  const mesDe = (dd) => String(dd || "").slice(0, 7);
  const enRango = (dd, desde, hasta) => !!dd && (!desde || dd >= desde) && (!hasta || dd <= hasta);
  function rangoMes(ym) {
    const [a, m] = ym.split("-").map(Number);
    const ult = new Date(a, m, 0).getDate();
    return [ym + "-01", ym + "-" + String(ult).padStart(2, "0")];
  }
  const mesMas = (ym, k) => { const [a, m] = ym.split("-").map(Number); const d = new Date(a, m - 1 + k, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const nombreMes = (ym) => { const [a, m] = ym.split("-").map(Number); return MESES[m - 1] + " de " + a; };
  const diasEntre = (a, b) => Math.round((EC.u.fechaDe(b) - EC.u.fechaDe(a)) / 864e5);
  // «hoy», «mañana», «ayer», «en 3 días», «hace 2 días» o la fecha
  function cuando(dd) {
    if (!dd) return "Sin fecha";
    const k = diasEntre(hoy(), dd);
    if (k === 0) return "Hoy";
    if (k === 1) return "Mañana";
    if (k === -1) return "Ayer";
    if (k > 1 && k < 7) return "En " + k + " días";
    if (k < -1 && k > -7) return "Hace " + -k + " días";
    return EC.u.corta(EC.u.fechaDe(dd));
  }

  // ── Pedidos y beneficio ──
  // Un pedido: lo cobrado menos lo que cuesta (producto y envío) y la comisión
  function cuentaPedido(p) {
    const ingreso = p.estado === "devuelto" ? 0 : n(p.precio);
    const coste = n(p.coste) + n(p.comision) + (p.estado === "devuelto" ? n(p.perdida) : 0);
    return { ingreso, coste, beneficio: ingreso - coste };
  }

  // Lo de un periodo: pedidos, unidades, facturación, costes, gastos y beneficio
  function periodo(d, desde, hasta) {
    const pedidos = d.pedidos.filter((p) => enRango(p.fecha, desde, hasta));
    const validos = pedidos.filter((p) => p.estado !== "devuelto");
    const gastos = d.gastos.filter((g) => enRango(g.fecha, desde, hasta));
    let facturacion = 0, costes = 0;
    pedidos.forEach((p) => { const c = cuentaPedido(p); facturacion += c.ingreso; costes += c.coste; });
    const totalGastos = gastos.reduce((s, g) => s + n(g.importe), 0);
    const anuncios = gastos.filter((g) => g.categoria === "anuncios").reduce((s, g) => s + n(g.importe), 0);
    const r = {
      pedidos: validos.length, devueltos: pedidos.length - validos.length,
      unidades: validos.reduce((s, p) => s + (n(p.cantidad) || 1), 0),
      facturacion: redondo(facturacion), costes: redondo(costes), gastos: redondo(totalGastos), anuncios: redondo(anuncios),
    };
    r.beneficio = redondo(r.facturacion - r.costes - r.gastos);
    r.roas = r.anuncios > 0 ? r.facturacion / r.anuncios : NaN;
    r.ticket = r.pedidos ? r.facturacion / r.pedidos : 0;
    return r;
  }

  // Lo que ha puesto cada uno en gastos (para cuadrar cuentas entre los dos)
  function pagadoPor(d, equipo, desde, hasta) {
    const out = equipo.map((p) => ({ usuario: p.usuario, nombre: p.nombre, total: 0 }));
    let comun = 0;
    d.gastos.filter((g) => enRango(g.fecha, desde, hasta)).forEach((g) => {
      const x = out.find((p) => p.usuario === g.pagado);
      if (x) x.total += n(g.importe); else comun += n(g.importe);
    });
    out.forEach((x) => { x.total = redondo(x.total); });
    return { personas: out, comun: redondo(comun) };
  }

  // Un producto: sus pedidos y lo que ha dejado
  function ventasDe(d, productoId) {
    const ps = d.pedidos.filter((p) => p.producto === productoId);
    const r = { pedidos: 0, unidades: 0, facturacion: 0, beneficio: 0 };
    ps.forEach((p) => {
      const c = cuentaPedido(p);
      if (p.estado !== "devuelto") { r.pedidos++; r.unidades += n(p.cantidad) || 1; }
      r.facturacion += c.ingreso; r.beneficio += c.beneficio;
    });
    const gastos = d.gastos.filter((g) => g.producto === productoId).reduce((s, g) => s + n(g.importe), 0);
    r.beneficio = redondo(r.beneficio - gastos);
    r.facturacion = redondo(r.facturacion);
    return r;
  }

  // ── Objetivos ──
  // Los automáticos se calculan con los pedidos y gastos de su periodo; los
  // demás llevan el valor que se apunte a mano.
  function avance(d, o) {
    const tipo = TIPOS_OBJETIVO.find((t) => t[0] === o.tipo) || TIPOS_OBJETIVO[4];
    let valor;
    if (o.tipo === "manual") valor = n(o.actual);
    else {
      const p = periodo(d, o.desde, o.hasta);
      valor = { facturacion: p.facturacion, beneficio: p.beneficio, pedidos: p.pedidos, unidades: p.unidades }[o.tipo];
    }
    const meta = n(o.meta);
    const fraccion = meta > 0 ? Math.max(0, valor / meta) : 0;
    const h = hoy();
    // ¿Va a tiempo? Lo hecho frente a lo que ha pasado del plazo
    let ritmo = null;
    if (o.desde && o.hasta && h >= o.desde && h <= o.hasta && meta > 0) {
      const total = Math.max(1, diasEntre(o.desde, o.hasta) + 1), pasados = diasEntre(o.desde, h) + 1;
      ritmo = fraccion >= pasados / total ? "bien" : fraccion >= (pasados / total) * 0.7 ? "justo" : "lento";
    }
    const conseguido = meta > 0 && valor >= meta;
    const terminado = o.hasta && h > o.hasta;
    return { valor, meta, fraccion, unidad: tipo[2], tipo, ritmo, conseguido, terminado };
  }
  const valorObjetivo = (v, unidad) => (unidad === "€" ? euros(v) : (Math.round(v * 100) / 100).toLocaleString("es-ES") + (unidad ? " " + unidad : ""));

  // ── Calendario ──
  // Lo que cae cada día de un rango: tareas (por su fecha), campañas (por la
  // suya) y fases (todos los días que duran). «quien» filtra por responsable.
  function delRango(d, desde, hasta, { tipos = ["tareas", "campanas", "fases"], quien = "" } = {}) {
    const dias = {};
    const poner = (dd, x) => { (dias[dd] = dias[dd] || []).push(x); };
    const deQuien = (x) => !quien || !x.quien || x.quien === quien || x.quien === "todos";
    if (tipos.indexOf("tareas") >= 0) d.tareas.forEach((t) => { if (enRango(t.fecha, desde, hasta) && deQuien(t)) poner(t.fecha, { tipo: "tarea", x: t }); });
    if (tipos.indexOf("campanas") >= 0) d.campanas.forEach((c) => { if (enRango(c.fecha, desde, hasta) && deQuien(c)) poner(c.fecha, { tipo: "campana", x: c }); });
    if (tipos.indexOf("fases") >= 0) d.fases.forEach((f) => {
      if (!f.inicio || !f.fin || f.fin < desde || f.inicio > hasta) return;
      let dd = f.inicio < desde ? desde : f.inicio;
      const fin = f.fin > hasta ? hasta : f.fin;
      while (dd <= fin) { poner(dd, { tipo: "fase", x: f, primero: dd === f.inicio, ultimo: dd === f.fin }); dd = EC.u.masDias(dd, 1); }
    });
    return dias;
  }

  // Las tareas por hacer, en grupos: atrasadas, hoy, esta semana, más adelante y sin fecha
  function grupoTarea(t) {
    if (t.estado === "hecha") return "hechas";
    if (!t.fecha) return "sinfecha";
    const k = diasEntre(hoy(), t.fecha);
    return k < 0 ? "atrasadas" : k === 0 ? "hoy" : k <= 7 ? "semana" : "despues";
  }

  // La fase en la que estáis: la que está en marcha o, si no, la que toca por fechas
  function faseActual(d) {
    const h = hoy();
    const fs = d.fases.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || ""));
    return fs.find((f) => f.estado === "haciendo") || fs.find((f) => enRango(h, f.inicio, f.fin) && f.estado !== "hecha") || null;
  }
  // Cuánto lleva hecha una fase: sus tareas hechas sobre el total
  function avanceFase(d, f) {
    const ts = d.tareas.filter((t) => t.fase === f.id);
    const hechas = ts.filter((t) => t.estado === "hecha").length;
    return { total: ts.length, hechas, fraccion: f.estado === "hecha" ? 1 : ts.length ? hechas / ts.length : 0 };
  }

  // Las fases de un lanzamiento típico, para no empezar de cero
  function fasesTipicas(desde) {
    const m = EC.u.masDias;
    const F = [
      ["Investigar productos", 0, 13, "Buscar productos con tirón (TikTok, Amazon, AliExpress), mirar la competencia y elegir 3 o 4 para probar."],
      ["Proveedor y muestras", 10, 24, "Comparar proveedores, pedir muestras, comprobar calidad y plazos de envío."],
      ["Montar la tienda", 14, 34, "Tienda, dominio, fichas de producto, fotos, políticas, pagos y envíos."],
      ["Contenido y creatividades", 28, 41, "Vídeos y fotos para los anuncios y las redes."],
      ["Lanzar anuncios", 42, 55, "Primeras campañas con poco presupuesto, medir y quitar lo que no funcione."],
      ["Analizar y escalar", 56, 83, "Subir presupuesto en lo que da beneficio, nuevos ángulos y productos."],
    ];
    return F.map(([nombre, a, b, notas], i) => ({ nombre, inicio: m(desde, a), fin: m(desde, b), estado: i === 0 ? "haciendo" : "pendiente", notas, orden: i }));
  }

  // ── Personas ──
  const nombreDe = (equipo, u) => (u === "todos" ? "Los dos" : ((equipo.find((p) => p.usuario === u) || {}).nombre || ""));
  const inicial = (equipo, u) => (u === "todos" ? "2" : (nombreDe(equipo, u) || "?").charAt(0).toUpperCase());

  EC.modelo = {
    ESTADOS, estado, CANALES, CATEGORIAS_GASTO, PLATAFORMAS, TIPOS_OBJETIVO,
    euros, pct, redondo, margen, roasEquilibrio,
    hoy, mesDe, enRango, rangoMes, mesMas, nombreMes, diasEntre, cuando, MESES,
    cuentaPedido, periodo, pagadoPor, ventasDe, avance, valorObjetivo,
    delRango, grupoTarea, faseActual, avanceFase, fasesTipicas, nombreDe, inicial,
  };
})();
