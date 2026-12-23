/*
 * Ecom — El inicio: cómo va el mes, lo que os toca a cada uno esta semana,
 * los objetivos en curso, la fase en la que estáis y lo próximo que sale.
 * Con la tienda aún vacía, tres pasos para empezar.
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  const U = EC.u, A = EC.almacen, M = EC.modelo, P = EC.piezas, esc = U.esc;
  const S = A.S;
  const I = P.I;

  const saludo = () => { const h = new Date().getHours(); return h < 6 ? "Buenas noches" : h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches"; };
  const vacia = (d) => EC.almacen.COLECCIONES.every((c) => !d[c].length);

  // Lo de cada uno para los próximos 7 días (y lo atrasado)
  function tareasDe(u) {
    const lim = U.masDias(M.hoy(), 7);
    return S.doc.tareas.filter((t) => t.estado !== "hecha" && (t.quien === u || t.quien === "todos") && (!t.fecha || t.fecha <= lim))
      .sort((a, b) => (a.fecha || "9").localeCompare(b.fecha || "9")).slice(0, 6);
  }

  EC.vistas.inicio = {
    html() {
      const d = S.doc, h = M.hoy(), ym = M.mesDe(h);
      const nombre = S.yo ? S.yo.nombre : S.nombre;
      const fechaHoy = U.fechaLarga(Date.now());
      if (vacia(d)) {
        return `${P.cabeza(esc(saludo()) + ", " + esc(nombre), esc(fechaHoy.replace(/^./, (c) => c.toUpperCase())))}
          <div class="tarjeta bienvenida-ecom">
            <span class="bienvenida-icono">${I.pedidos}</span>
            <p class="bienvenida-titulo">Vuestra tienda, organizada</p>
            <p class="suave">${S.equipo.length > 1 ? esc(S.equipo.map((p) => p.nombre).join(" y ")) + ": todo lo que apuntéis aquí lo veis los dos, cifrado." : "Todo lo que apuntes aquí se guarda cifrado."} Tres pasos para empezar:</p>
            <div class="pasos">
              <button class="paso-ec" data-a="fasesTipicas">${I.cronograma}<b>Planificar el lanzamiento</b><small>Seis fases típicas con fechas, para cambiar a vuestro gusto</small></button>
              <button class="paso-ec" data-a="nuevo" data-col="productos">${I.productos}<b>Apuntar un producto</b><small>Con coste, envío y precio sale el margen</small></button>
              <button class="paso-ec" data-a="nuevo" data-col="objetivos">${I.objetivos}<b>Poner un objetivo</b><small>Facturación, pedidos o beneficio, con plazo</small></button>
            </div>
          </div>`;
      }
      const [desde, hasta] = M.rangoMes(ym);
      const r = M.periodo(d, desde, hasta);
      const pendientes = d.tareas.filter((t) => t.estado !== "hecha");
      const atrasadas = pendientes.filter((t) => t.fecha && t.fecha < h).length;
      const probando = d.productos.filter((p) => p.estado === "probando").length;
      const ganadores = d.productos.filter((p) => p.estado === "ganador").length;
      const objetivos = d.objetivos.filter((o) => !(o.hasta && o.hasta < h)).sort((a, b) => (a.hasta || "9").localeCompare(b.hasta || "9")).slice(0, 4);
      const campanas = d.campanas.filter((c) => c.fecha >= h && c.estado !== "publicada").sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 4);
      const fase = M.faseActual(d);
      // Primero yo y luego el otro
      const equipo = S.yo ? [S.yo].concat(S.equipo.filter((p) => p.usuario !== S.yo.usuario)) : S.equipo;
      const columnas = equipo.map((p, i) => {
        const ts = tareasDe(p.usuario);
        const titulo = S.equipo.length < 2 ? "Esta semana" : i === 0 ? "Lo tuyo esta semana" : "Lo de " + esc(p.nombre);
        return `<div class="col-inicio"><div class="etiqueta-fila"><h2 class="etiqueta">${titulo}</h2>
            <button class="btn pequeno" data-a="nuevo" data-col="tareas" data-previo='${esc(JSON.stringify({ quien: p.usuario }))}'>${I.mas}Tarea</button></div>
          ${ts.length ? `<div class="tarjeta lista-tareas">${ts.map((t) => EC.planificar.filaTarea(t, { sinPersona: true })).join("")}</div>` : '<p class="tarjeta vacio pequeno-vacio">Nada para estos días.</p>'}</div>`;
      });
      return `${P.cabeza(esc(saludo()) + ", " + esc(nombre), esc(fechaHoy.replace(/^./, (c) => c.toUpperCase())) + (d.ajustes.tienda ? " · " + esc(d.ajustes.tienda) : ""))}
        <div class="stats cuatro">
          <a class="stat enlace-stat" href="#pedidos"><span>Beneficio de ${esc(M.MESES[+ym.slice(5) - 1])}</span><b class="${r.beneficio < 0 ? "negativo" : "positivo"}">${M.euros(r.beneficio)}</b><small>${M.euros(r.facturacion)} facturado</small></a>
          <a class="stat enlace-stat" href="#pedidos"><span>Pedidos del mes</span><b>${r.pedidos}</b><small>${r.unidades} unidades</small></a>
          <a class="stat enlace-stat" href="#tareas"><span>Tareas por hacer</span><b>${pendientes.length}</b><small class="${atrasadas ? "tarde" : ""}">${atrasadas ? atrasadas + (atrasadas === 1 ? " atrasada" : " atrasadas") : "Ninguna atrasada"}</small></a>
          <a class="stat enlace-stat" href="#productos"><span>Productos probando</span><b>${probando}</b><small>${ganadores} ${ganadores === 1 ? "ganador" : "ganadores"}</small></a>
        </div>
        ${fase ? (() => { const a = M.avanceFase(d, fase); const quedan = M.diasEntre(h, fase.fin); return `<a class="tarjeta fase-actual" href="#cronograma">
            <span class="fa-cab"><span class="etiqueta-mini">Fase actual</span><b>${esc(fase.nombre)}</b></span>
            ${P.barra(a.fraccion)}
            <small>${a.total ? a.hechas + " de " + a.total + " tareas hechas · " : ""}${quedan > 1 ? "quedan " + quedan + " días" : quedan === 1 ? "acaba mañana" : quedan === 0 ? "acaba hoy" : "fuera de plazo desde hace " + -quedan + (quedan === -1 ? " día" : " días")}</small></a>`; })() : ""}
        <div class="dos-col">${columnas.join("")}</div>
        ${objetivos.length ? `<div class="etiqueta-fila"><h2 class="etiqueta">Objetivos</h2><a class="btn pequeno" href="#objetivos">Ver todos</a></div>
          <div class="rejilla">${objetivos.map(EC.negocio.tarjetaObjetivo).join("")}</div>` : ""}
        ${campanas.length ? `<div class="etiqueta-fila"><h2 class="etiqueta">Próximas campañas</h2><a class="btn pequeno" href="#campanas">Ver todas</a></div>
          <div class="tarjeta lista">${campanas.map((c) => EC.planificar.filaCampana(c)).join("")}</div>` : ""}`;
    },
  };

  // El resumen de la tarjeta de Ecom en el inicio de SweetSuite
  function resumenParaSuite() {
    if (!EC.suite || !EC.suite.resumen || !S.doc) return;
    const d = S.doc, h = M.hoy();
    if (vacia(d)) { EC.suite.resumen("ecom", { lineas: ["Aún sin nada apuntado"] }); return; }
    const mias = S.yo ? tareasDe(S.yo.usuario).length : 0;
    const [desde, hasta] = M.rangoMes(M.mesDe(h));
    const r = M.periodo(d, desde, hasta);
    const lineas = [];
    if (S.yo) lineas.push(mias ? mias + (mias === 1 ? " tarea tuya" : " tareas tuyas") + " esta semana" : "Nada tuyo esta semana");
    lineas.push(r.pedidos + (r.pedidos === 1 ? " pedido" : " pedidos") + " · " + M.euros(r.beneficio) + " de beneficio en " + M.MESES[+h.slice(5, 7) - 1]);
    EC.suite.resumen("ecom", { lineas });
  }

  EC.inicio = { resumenParaSuite };
})();
