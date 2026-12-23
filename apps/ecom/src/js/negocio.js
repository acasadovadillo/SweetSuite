/*
 * Ecom — El negocio: objetivos, productos (y la ficha de cada uno), pedidos
 * con las cuentas del mes, gastos con lo que ha puesto cada uno, proveedores
 * e ideas y notas.
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  const U = EC.u, A = EC.almacen, M = EC.modelo, P = EC.piezas, esc = U.esc;
  const S = A.S;
  const I = P.I;

  const mayus = (s) => s.replace(/^./, (c) => c.toUpperCase());
  // El margen, en verde, ámbar o rojo según lo sano que sea
  const claseMargen = (m) => !m.sabe ? "" : m.pct >= 0.3 ? "bien" : m.pct >= 0.15 ? "justo" : "mal";
  const textoMargen = (m) => m.sabe ? `<span class="margen ${claseMargen(m)}">${M.euros(m.eur)} · ${M.pct(m.pct)}</span>` : '<span class="suave">Sin precio o coste</span>';
  // La barra de meses de pedidos y gastos (comparten el mes elegido)
  function barraMes(ym) {
    return `<div class="cal-mes"><button class="btn icono-btn" data-a="mesNegocio" data-k="-1" aria-label="Mes anterior">${I.atras}</button>
      <b>${esc(mayus(M.nombreMes(ym)))}</b>
      <button class="btn icono-btn" data-a="mesNegocio" data-k="1" aria-label="Mes siguiente">${I.adelante}</button>
      ${ym !== M.mesDe(M.hoy()) ? '<button class="btn pequeno" data-a="mesNegocio" data-k="0">Este mes</button>' : ""}</div>`;
  }
  const mesNegocio = () => P.filtro("negocio", "mes", M.mesDe(M.hoy()));
  EC.acc.mesNegocio = (el) => { const k = +el.dataset.k; P.ponerFiltro("negocio", "mes", k ? M.mesMas(mesNegocio(), k) : M.mesDe(M.hoy())); };

  // ── Objetivos ──
  function tarjetaObjetivo(o) {
    const a = M.avance(S.doc, o);
    const plazo = o.desde || o.hasta ? [o.desde ? U.corta(U.fechaDe(o.desde)) : "", o.hasta ? U.corta(U.fechaDe(o.hasta)) : ""].join(" – ") : "Sin plazo";
    const ritmo = a.conseguido ? '<span class="ritmo bien">Conseguido 🎉</span>'
      : a.terminado ? '<span class="ritmo mal">Se acabó el plazo</span>'
      : a.ritmo === "bien" ? '<span class="ritmo bien">Vais bien de ritmo</span>'
      : a.ritmo === "justo" ? '<span class="ritmo justo">Vais un poco justos</span>'
      : a.ritmo === "lento" ? '<span class="ritmo mal">Hay que apretar</span>' : "";
    return `<button type="button" class="tarjeta objetivo" data-a="editar" data-col="objetivos" data-id="${esc(o.id)}">
      <span class="obj-cab"><b>${esc(o.titulo)}</b>${P.persona(o.quien)}</span>
      <span class="obj-valor"><b>${esc(M.valorObjetivo(a.valor, a.unidad))}</b> de ${esc(M.valorObjetivo(a.meta, a.unidad))}</span>
      ${P.barra(a.fraccion, a.conseguido ? "llena" : a.ritmo === "lento" || a.terminado ? "lenta" : "")}
      <span class="obj-pie"><span>${esc(plazo)} · ${esc(a.tipo[1].replace(/ \(.*\)$/, ""))}${o.tipo === "manual" ? "" : " (automático)"}</span>${ritmo}</span>
    </button>`;
  }
  EC.vistas.objetivos = {
    html() {
      const ver = P.filtro("obj", "ver", "curso");
      const h = M.hoy();
      const lista = S.doc.objetivos.filter((o) => (ver === "curso" ? !(o.hasta && o.hasta < h) : o.hasta && o.hasta < h))
        .sort((a, b) => (a.hasta || "9").localeCompare(b.hasta || "9"));
      return `${P.cabeza("Objetivos", "Las metas de facturación, beneficio o ventas se calculan solas con los pedidos y los gastos de su plazo.", P.botonNuevo("objetivos", "Objetivo"))}
        <div class="filtros-fila">${P.segmentos([["curso", "En curso"], ["pasados", "Terminados"]], ver, "objVer")}</div>
        ${lista.length ? `<div class="rejilla">${lista.map(tarjetaObjetivo).join("")}</div>`
          : S.doc.objetivos.length ? `<p class="vacio">${ver === "curso" ? "No hay objetivos en curso." : "Aún no ha terminado ninguno."}</p>`
          : P.vacio("objetivos", "Sin objetivos todavía", "Poned metas con plazo: facturar 1.000 € este mes, llegar a 50 pedidos, tener la tienda lista… y veréis si vais a tiempo.", P.botonNuevo("objetivos", "Primer objetivo"))}`;
    },
  };
  EC.acc.objVer = (el) => P.ponerFiltro("obj", "ver", el.dataset.v);

  // ── Productos ──
  function tarjetaProducto(p) {
    const m = M.margen(p), v = M.ventasDe(S.doc, p.id);
    const prov = p.proveedor && S.doc.proveedores.find((x) => x.id === p.proveedor);
    return `<a class="tarjeta producto" href="#producto/${esc(p.id)}">
      <span class="prod-cab"><b>${esc(p.nombre)}</b>${P.pastilla("productos", p.estado)}</span>
      <span class="prod-datos">
        <span><small>Precio</small>${p.precio ? M.euros(p.precio) : "—"}</span>
        <span><small>Margen</small>${textoMargen(m)}</span>
        <span><small>Pedidos</small>${v.pedidos}</span>
      </span>
      ${p.categoria || prov ? `<span class="prod-pie">${[p.categoria, prov && prov.nombre].filter(Boolean).map(esc).join(" · ")}</span>` : ""}
    </a>`;
  }
  EC.vistas.productos = {
    html() {
      const estado = P.filtro("prod", "estado", "");
      const busca = P.filtro("prod", "busca", "");
      const cuenta = (k) => S.doc.productos.filter((p) => p.estado === k).length;
      const lista = S.doc.productos.filter((p) => (estado ? p.estado === estado : p.estado !== "descartado")
        && (!busca || (p.nombre + " " + (p.categoria || "")).toLowerCase().indexOf(busca.toLowerCase()) >= 0));
      const orden = M.ESTADOS.productos.map((e) => e[0]);
      lista.sort((a, b) => orden.indexOf(b.estado) - orden.indexOf(a.estado) || a.nombre.localeCompare(b.nombre, "es"));
      return `${P.cabeza("Productos", "De la idea al ganador: coste, precio, margen y cómo se venden.", P.botonNuevo("productos", "Producto"))}
        ${S.doc.productos.length ? P.chips([["", "Todos"]].concat(M.ESTADOS.productos.map(([k, t]) => [k, t + " " + cuenta(k)])), estado, "prodEstado") : ""}
        ${lista.length ? `<div class="rejilla">${lista.map(tarjetaProducto).join("")}</div>`
          : S.doc.productos.length ? '<p class="vacio">Ningún producto con este filtro.</p>'
          : P.vacio("productos", "Sin productos todavía", "Apunta los candidatos con su coste, envío y precio: Ecom calcula el margen y el ROAS con el que empezáis a ganar.", P.botonNuevo("productos", "Primer producto"))}`;
    },
  };
  EC.acc.prodEstado = (el) => P.ponerFiltro("prod", "estado", el.dataset.v);

  // La ficha de un producto
  EC.vistas.producto = {
    html(id) {
      const p = S.doc.productos.find((x) => x.id === id);
      if (!p) return `<a class="volver" href="#productos">${I.atras}Productos</a><p class="vacio">Este producto ya no está.</p>`;
      const m = M.margen(p), v = M.ventasDe(S.doc, p.id), roas = M.roasEquilibrio(p);
      const prov = p.proveedor && S.doc.proveedores.find((x) => x.id === p.proveedor);
      const tareas = S.doc.tareas.filter((t) => t.producto === p.id && t.estado !== "hecha");
      const campanas = S.doc.campanas.filter((c) => c.producto === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);
      const pedidos = S.doc.pedidos.filter((x) => x.producto === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);
      return `<a class="volver" href="#productos">${I.atras}Productos</a>
        ${P.cabeza(esc(p.nombre), [M.estado("productos", p.estado)[1], p.categoria, prov && prov.nombre].filter(Boolean).map(esc).join(" · "),
          `<button class="btn" data-a="editar" data-col="productos" data-id="${esc(p.id)}">Editar</button>
           <button class="btn primario" data-a="nuevo" data-col="pedidos" data-previo='${esc(JSON.stringify({ producto: p.id }))}'>${I.mas}Pedido</button>`)}
        <div class="stats cuatro">
          <div class="stat"><span>Precio</span><b>${p.precio ? M.euros(p.precio) : "—"}</b></div>
          <div class="stat"><span>Coste y envío</span><b>${m.coste ? M.euros(m.coste) : "—"}</b></div>
          <div class="stat"><span>Margen</span><b class="margen ${claseMargen(m)}">${m.sabe ? M.euros(m.eur) : "—"}</b><small>${m.sabe ? M.pct(m.pct) + " del precio" : ""}</small></div>
          <div class="stat"><span>ROAS mínimo</span><b>${isFinite(roas) ? roas.toFixed(2).replace(".", ",") : "—"}</b><small>${isFinite(roas) ? "para no perder" : ""}</small></div>
        </div>
        <div class="stats">
          <div class="stat"><span>Pedidos</span><b>${v.pedidos}</b><small>${v.unidades} unidades</small></div>
          <div class="stat"><span>Facturado</span><b>${M.euros(v.facturacion)}</b></div>
          <div class="stat"><span>Beneficio</span><b class="${v.beneficio < 0 ? "negativo" : ""}">${M.euros(v.beneficio)}</b><small>con sus gastos</small></div>
        </div>
        ${p.enlaceProveedor || p.enlaceTienda || (prov && prov.web) ? `<div class="enlaces">${P.enlaceExterno(p.enlaceProveedor, "Proveedor")}${P.enlaceExterno(p.enlaceTienda, "En la tienda")}${prov ? P.enlaceExterno(prov.web, prov.nombre) : ""}</div>` : ""}
        ${p.notas ? `<h2>Notas</h2><div class="notas">${esc(p.notas)}</div>` : ""}
        <div class="etiqueta-fila"><h2 class="etiqueta">Tareas</h2><button class="btn pequeno" data-a="nuevo" data-col="tareas" data-previo='${esc(JSON.stringify({ producto: p.id }))}'>${I.mas}Tarea</button></div>
        ${tareas.length ? `<div class="tarjeta lista-tareas">${tareas.map((t) => EC.planificar.filaTarea(t)).join("")}</div>` : '<p class="suave">Nada pendiente.</p>'}
        <div class="etiqueta-fila"><h2 class="etiqueta">Campañas</h2><button class="btn pequeno" data-a="nuevo" data-col="campanas" data-previo='${esc(JSON.stringify({ producto: p.id }))}'>${I.mas}Campaña</button></div>
        ${campanas.length ? `<div class="tarjeta lista">${campanas.map((c) => EC.planificar.filaCampana(c)).join("")}</div>` : '<p class="suave">Ninguna todavía.</p>'}
        ${pedidos.length ? `<h2>Últimos pedidos</h2><div class="tarjeta lista">${pedidos.map(filaPedido).join("")}</div>` : ""}
        ${EC.form.firma(p) ? `<p class="firma">${EC.form.firma(p)}</p>` : ""}`;
    },
  };

  // ── Pedidos y las cuentas del mes ──
  function filaPedido(p) {
    const c = M.cuentaPedido(p);
    const nombre = P.nombreProducto(p.producto) || "Sin producto";
    return `<button type="button" class="fila-lista" data-a="editar" data-col="pedidos" data-id="${esc(p.id)}">
      <span class="dia-caja"><b>${new Date(U.fechaDe(p.fecha)).getDate()}</b><small>${esc(M.MESES[new Date(U.fechaDe(p.fecha)).getMonth()].slice(0, 3))}</small></span>
      <span class="fl-texto"><b>${esc(nombre)}${(p.cantidad || 1) > 1 ? ` <span class="suave">× ${p.cantidad}</span>` : ""}</b><small>${[p.numero, p.estado !== "devuelto" && p.precio ? "Cobrado " + M.euros(p.precio) : ""].filter(Boolean).map(esc).join(" · ")}</small></span>
      <span class="importe ${c.beneficio < 0 ? "negativo" : "positivo"}">${c.beneficio >= 0 ? "+" : ""}${M.euros(c.beneficio)}</span>
      ${P.pastilla("pedidos", p.estado)}
    </button>`;
  }
  EC.vistas.pedidos = {
    html() {
      const ym = mesNegocio(), [desde, hasta] = M.rangoMes(ym);
      const estado = P.filtro("ped", "estado", "");
      const r = M.periodo(S.doc, desde, hasta);
      const lista = S.doc.pedidos.filter((p) => M.enRango(p.fecha, desde, hasta) && (!estado || p.estado === estado)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado);
      return `${P.cabeza("Pedidos", "Cada venta con lo que cuesta, y las cuentas del mes.", P.botonNuevo("pedidos", "Pedido"))}
        <div class="cal-barra">${barraMes(ym)}</div>
        <div class="stats cuatro">
          <div class="stat"><span>Pedidos</span><b>${r.pedidos}</b><small>${r.devueltos ? r.devueltos + (r.devueltos === 1 ? " devuelto" : " devueltos") : r.unidades + " unidades"}</small></div>
          <div class="stat"><span>Facturación</span><b>${M.euros(r.facturacion)}</b><small>${r.pedidos ? "Ticket medio " + M.euros(r.ticket) : ""}</small></div>
          <div class="stat"><span>Beneficio</span><b class="${r.beneficio < 0 ? "negativo" : "positivo"}">${M.euros(r.beneficio)}</b><small>${r.facturacion > 0 ? M.pct(r.beneficio / r.facturacion) + " de margen" : ""}</small></div>
          <div class="stat"><span>ROAS</span><b>${isFinite(r.roas) ? r.roas.toFixed(2).replace(".", ",") : "—"}</b><small>${r.anuncios ? M.euros(r.anuncios) + " en anuncios" : "Sin gasto en anuncios"}</small></div>
        </div>
        <details class="tarjeta cuentas"><summary>Las cuentas de ${esc(M.MESES[+ym.slice(5) - 1])}</summary>
          <ul class="cuentas-lista">
            <li><span>Facturación</span><b>${M.euros(r.facturacion)}</b></li>
            <li><span>Coste de los pedidos (producto, envío y comisiones)</span><b>−${M.euros(r.costes)}</b></li>
            <li><span>Gastos (anuncios, suscripciones, muestras…)</span><b>−${M.euros(r.gastos)}</b></li>
            <li class="total"><span>Beneficio</span><b class="${r.beneficio < 0 ? "negativo" : "positivo"}">${M.euros(r.beneficio)}</b></li>
          </ul></details>
        ${S.doc.pedidos.length ? P.chips([["", "Todos"]].concat(M.ESTADOS.pedidos.map(([k, t]) => [k, t])), estado, "pedEstado") : ""}
        ${lista.length ? `<div class="tarjeta lista">${lista.map(filaPedido).join("")}</div>`
          : S.doc.pedidos.length ? `<p class="vacio">Ningún pedido en ${esc(M.MESES[+ym.slice(5) - 1])}${estado ? " con este estado" : ""}.</p>`
          : P.vacio("pedidos", "Sin pedidos todavía", "Apunta cada venta: el producto, lo cobrado y lo que cuesta. Con los gastos, sale el beneficio real del mes.", P.botonNuevo("pedidos", "Primer pedido"))}`;
    },
  };
  EC.acc.pedEstado = (el) => P.ponerFiltro("ped", "estado", el.dataset.v);

  // ── Gastos ──
  function filaGasto(g) {
    const cat = (M.CATEGORIAS_GASTO.find((c) => c[0] === g.categoria) || ["", "Otros"])[1];
    const pagado = g.pagado === "tienda" ? "La tienda" : M.nombreDe(S.equipo, g.pagado);
    return `<button type="button" class="fila-lista" data-a="editar" data-col="gastos" data-id="${esc(g.id)}">
      <span class="dia-caja"><b>${new Date(U.fechaDe(g.fecha)).getDate()}</b><small>${esc(M.MESES[new Date(U.fechaDe(g.fecha)).getMonth()].slice(0, 3))}</small></span>
      <span class="fl-texto"><b>${esc(g.concepto)}</b><small>${[cat, g.producto ? P.nombreProducto(g.producto) : "", pagado ? "Lo pagó " + pagado : ""].filter(Boolean).map(esc).join(" · ")}</small></span>
      <span class="importe">${M.euros(g.importe)}</span>
    </button>`;
  }
  EC.vistas.gastos = {
    html() {
      const ym = mesNegocio(), [desde, hasta] = M.rangoMes(ym);
      const cat = P.filtro("gas", "cat", "");
      const lista = S.doc.gastos.filter((g) => M.enRango(g.fecha, desde, hasta) && (!cat || g.categoria === cat)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado);
      const delMes = S.doc.gastos.filter((g) => M.enRango(g.fecha, desde, hasta));
      const total = delMes.reduce((s, g) => s + (g.importe || 0), 0);
      const porCat = M.CATEGORIAS_GASTO.map(([k, t]) => [k, t, delMes.filter((g) => g.categoria === k).reduce((s, g) => s + (g.importe || 0), 0)]).filter((x) => x[2] > 0);
      const pagos = M.pagadoPor(S.doc, S.equipo, desde, hasta);
      const todos = M.pagadoPor(S.doc, S.equipo, "", "");
      return `${P.cabeza("Gastos", "Anuncios, suscripciones, muestras… y quién ha puesto el dinero.", P.botonNuevo("gastos", "Gasto"))}
        <div class="cal-barra">${barraMes(ym)}</div>
        <div class="stats">
          <div class="stat"><span>Gastado</span><b>${M.euros(total)}</b><small>${delMes.length} ${delMes.length === 1 ? "gasto" : "gastos"}</small></div>
          ${pagos.personas.map((p) => `<div class="stat"><span>Ha puesto ${esc(p.nombre)}</span><b>${M.euros(p.total)}</b><small>${M.euros(todos.personas.find((x) => x.usuario === p.usuario).total)} en total</small></div>`).join("")}
        </div>
        ${porCat.length ? `<div class="tarjeta reparto">${porCat.map(([k, t, v]) => `<div class="reparto-fila"><span>${esc(t)}</span>${P.barra(total ? v / total : 0)}<b>${M.euros(v)}</b></div>`).join("")}</div>` : ""}
        ${S.equipo.length > 1 && todos.personas.length === 2 && (todos.personas[0].total || todos.personas[1].total) ? (() => {
          const [a, b] = todos.personas, dif = Math.abs(a.total - b.total) / 2;
          return dif >= 0.01 ? `<p class="suave cuadrar">Contando todos los gastos, para ir a medias ${esc((a.total < b.total ? a : b).nombre)} le debe <b>${M.euros(dif)}</b> a ${esc((a.total < b.total ? b : a).nombre)}.</p>`
            : '<p class="suave cuadrar">Vais exactamente a medias.</p>';
        })() : ""}
        ${S.doc.gastos.length ? P.chips([["", "Todos"]].concat(M.CATEGORIAS_GASTO), cat, "gasCat") : ""}
        ${lista.length ? `<div class="tarjeta lista">${lista.map(filaGasto).join("")}</div>`
          : S.doc.gastos.length ? `<p class="vacio">Ningún gasto en ${esc(M.MESES[+ym.slice(5) - 1])}${cat ? " de esta categoría" : ""}.</p>`
          : P.vacio("gastos", "Sin gastos todavía", "Apunta lo que cuesta la tienda: anuncios, Shopify y sus apps, muestras, el dominio… y quién lo pagó, para cuadrar cuentas entre los dos.", P.botonNuevo("gastos", "Primer gasto"))}`;
    },
  };
  EC.acc.gasCat = (el) => P.ponerFiltro("gas", "cat", el.dataset.v);

  // ── Proveedores ──
  const estrellas = (n) => n ? `<span class="estrellas" aria-label="${n} de 5">${"★".repeat(n)}<span class="apagadas">${"★".repeat(5 - n)}</span></span>` : "";
  EC.vistas.proveedores = {
    html() {
      const lista = S.doc.proveedores.slice().sort((a, b) => (b.valoracion || 0) - (a.valoracion || 0) || a.nombre.localeCompare(b.nombre, "es"));
      return `${P.cabeza("Proveedores", "Con quién trabajáis, sus plazos y qué tal va.", P.botonNuevo("proveedores", "Proveedor"))}
        ${lista.length ? `<div class="rejilla">${lista.map((p) => {
          const prods = S.doc.productos.filter((x) => x.proveedor === p.id);
          return `<div class="tarjeta proveedor">
            <button type="button" class="prov-cab" data-a="editar" data-col="proveedores" data-id="${esc(p.id)}"><b>${esc(p.nombre)}</b>${estrellas(p.valoracion)}</button>
            <span class="prov-datos">${[p.plataforma, p.plazo ? p.plazo + " días de envío" : "", prods.length ? prods.length + (prods.length === 1 ? " producto" : " productos") : ""].filter(Boolean).map(esc).join(" · ")}</span>
            ${p.contacto ? `<span class="prov-contacto">${esc(p.contacto)}</span>` : ""}
            ${p.web ? `<span>${P.enlaceExterno(p.web)}</span>` : ""}
            ${prods.length ? `<span class="prov-prods">${prods.map((x) => `<a class="chip" href="#producto/${esc(x.id)}">${esc(x.nombre)}</a>`).join("")}</span>` : ""}
          </div>`;
        }).join("")}</div>`
          : P.vacio("proveedores", "Sin proveedores todavía", "Guarda cada proveedor con su plataforma, plazo de envío, contacto y una valoración. Luego se elige en cada producto.", P.botonNuevo("proveedores", "Primer proveedor"))}`;
    },
  };

  // ── Ideas y notas ──
  EC.vistas.ideas = {
    html() {
      const tipo = P.filtro("ideas", "tipo", "");
      const lista = S.doc.ideas.filter((x) => !tipo || x.tipo === tipo).sort((a, b) => (b.fijada ? 1 : 0) - (a.fijada ? 1 : 0) || b.creado - a.creado);
      return `${P.cabeza("Ideas y notas", "Ideas de producto, notas sueltas y lo que habláis en las reuniones.", P.botonNuevo("ideas", "Nota"))}
        ${S.doc.ideas.length ? P.chips([["", "Todas"]].concat(M.ESTADOS.ideas.map(([k, t]) => [k, t])), tipo, "ideasTipo") : ""}
        ${lista.length ? `<div class="notas-rejilla">${lista.map((x) => `<div class="tarjeta nota-tarjeta ${x.fijada ? "fijada" : ""}">
            <div class="nota-cab">${P.pastilla("ideas", x.tipo)}<span class="hueco-flex"></span>
              <button class="icono ${x.fijada ? "activo" : ""}" data-a="fijarIdea" data-id="${esc(x.id)}" aria-pressed="${!!x.fijada}" aria-label="${x.fijada ? "Soltar" : "Fijar arriba"}" title="${x.fijada ? "Soltar" : "Fijar arriba"}">${I.fijar}</button></div>
            <button type="button" class="nota-cuerpo" data-a="editar" data-col="ideas" data-id="${esc(x.id)}"><b>${esc(x.titulo)}</b>${x.texto ? `<span>${esc(x.texto)}</span>` : ""}</button>
            ${x.enlace ? P.enlaceExterno(x.enlace) : ""}
            <div class="nota-pie">${P.persona(x.por)}<small>${esc(U.corta(x.creado))}</small><span class="hueco-flex"></span>
              ${x.tipo === "producto" ? (x.producto && S.doc.productos.some((p) => p.id === x.producto)
                ? `<a class="btn pequeno" href="#producto/${esc(x.producto)}">Ver producto</a>`
                : `<button class="btn pequeno" data-a="ideaAProducto" data-id="${esc(x.id)}">${I.flecha}A productos</button>`) : ""}</div>
          </div>`).join("")}</div>`
          : S.doc.ideas.length ? '<p class="vacio">Nada de este tipo.</p>'
          : P.vacio("ideas", "Sin ideas todavía", "Apunta aquí cualquier idea de producto en cuanto la veáis, y las notas de vuestras reuniones. Una idea de producto pasa a Productos con un botón.", P.botonNuevo("ideas", "Primera idea"))}`;
    },
  };
  EC.acc.ideasTipo = (el) => P.ponerFiltro("ideas", "tipo", el.dataset.v);
  EC.acc.fijarIdea = (el) => A.cambiarItem("ideas", el.dataset.id, (x) => { x.fijada = !x.fijada; });
  EC.acc.ideaAProducto = (el) => {
    const x = S.doc.ideas.find((i) => i.id === el.dataset.id);
    if (!x) return;
    const p = A.anadir("productos", { nombre: x.titulo, estado: "idea", notas: x.texto || "", enlaceProveedor: x.enlace || "" }, { render: false });
    A.cambiarItem("ideas", x.id, (i) => { i.producto = p.id; }, { render: false });
    location.hash = "#producto/" + p.id;
    EC.ui.aviso("Ya está en Productos");
  };

  EC.negocio = { tarjetaObjetivo, tarjetaProducto, filaPedido, textoMargen };
})();
