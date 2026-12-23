/*
 * Ecom — Los formularios. Cada colección tiene su esquema (qué campos lleva
 * y de qué tipo) y un solo constructor los pinta todos en una hoja (sube
 * desde abajo en el móvil y es un diálogo en el ordenador). Guardar pasa
 * siempre por EC.almacen, que apunta quién lo hizo.
 */
(function () {
  "use strict";
  const EC = (window.EC = window.EC || {});
  const U = EC.u, A = EC.almacen, M = EC.modelo, esc = U.esc, $ = EC.ui.$;
  const S = A.S;

  // ── Los campos ──
  // t: texto, area, fecha, numero, dinero, select, segmentado, quien, producto,
  // proveedor, fase, enlace, estrellas. «dos» junta el campo con el siguiente
  // en una fila (en el ordenador).
  const estados = (col) => M.ESTADOS[col].map(([k, t]) => [k, t]);
  const ESQUEMAS = {
    tareas: {
      nuevo: "Nueva tarea", editar: "Editar tarea", borrar: "¿Borrar esta tarea?",
      campos: [
        { k: "titulo", t: "texto", etq: "Qué hay que hacer", req: true, ph: "Pedir muestras del humidificador" },
        { k: "quien", t: "quien", etq: "Quién" },
        { k: "fecha", t: "fecha", etq: "Para cuándo", dos: true },
        { k: "estado", t: "select", etq: "Estado", opciones: () => estados("tareas") },
        { k: "fase", t: "fase", etq: "Fase del lanzamiento", dos: true },
        { k: "producto", t: "producto", etq: "Producto" },
        { k: "notas", t: "area", etq: "Notas" },
      ],
      inicial: () => ({ estado: "pendiente", quien: S.yo ? S.yo.usuario : "" }),
    },
    fases: {
      nuevo: "Nueva fase", editar: "Editar fase", borrar: "¿Borrar esta fase?", detalleBorrar: "Sus tareas se quedan, sin fase.",
      campos: [
        { k: "nombre", t: "texto", etq: "Nombre", req: true, ph: "Montar la tienda" },
        { k: "inicio", t: "fecha", etq: "Empieza", req: true, dos: true },
        { k: "fin", t: "fecha", etq: "Termina", req: true },
        { k: "estado", t: "segmentado", etq: "Estado", opciones: () => estados("fases") },
        { k: "notas", t: "area", etq: "Qué incluye" },
      ],
      inicial: () => ({ estado: "pendiente", inicio: M.hoy(), fin: U.masDias(M.hoy(), 13) }),
      validar: (v) => { if (v.fin < v.inicio) throw new Error("La fase no puede terminar antes de empezar"); },
    },
    campanas: {
      nuevo: "Nueva campaña o publicación", editar: "Editar campaña", borrar: "¿Borrar esta campaña?",
      campos: [
        { k: "titulo", t: "texto", etq: "Qué sale", req: true, ph: "Vídeo del antes y después" },
        { k: "canal", t: "select", etq: "Dónde", opciones: () => M.CANALES.map((c) => [c, c]), dos: true },
        { k: "tipo", t: "select", etq: "Tipo", opciones: () => [["publicacion", "Publicación"], ["anuncio", "Anuncio de pago"], ["email", "Email"]] },
        { k: "fecha", t: "fecha", etq: "Cuándo sale", req: true, dos: true },
        { k: "estado", t: "select", etq: "Estado", opciones: () => estados("campanas") },
        { k: "producto", t: "producto", etq: "Producto", dos: true },
        { k: "presupuesto", t: "dinero", etq: "Presupuesto" },
        { k: "quien", t: "quien", etq: "Quién se encarga" },
        { k: "enlace", t: "enlace", etq: "Enlace" },
        { k: "notas", t: "area", etq: "Guion, texto o notas" },
      ],
      inicial: () => ({ estado: "idea", canal: "TikTok", tipo: "publicacion", fecha: M.hoy() }),
    },
    objetivos: {
      nuevo: "Nuevo objetivo", editar: "Editar objetivo", borrar: "¿Borrar este objetivo?",
      campos: [
        { k: "titulo", t: "texto", etq: "Objetivo", req: true, ph: "Primeras 50 ventas" },
        { k: "tipo", t: "select", etq: "Se mide por", opciones: () => M.TIPOS_OBJETIVO.map(([k, t]) => [k, t]), dos: true },
        { k: "meta", t: "numero", etq: "Meta", req: true, ph: "50" },
        { k: "actual", t: "numero", etq: "Llevamos", solo: { tipo: "manual" } },
        { k: "desde", t: "fecha", etq: "Desde", dos: true },
        { k: "hasta", t: "fecha", etq: "Hasta" },
        { k: "quien", t: "quien", etq: "De quién" },
        { k: "notas", t: "area", etq: "Notas" },
      ],
      inicial: () => { const [a, b] = M.rangoMes(M.mesDe(M.hoy())); return { tipo: "facturacion", desde: a, hasta: b, quien: "todos" }; },
      validar: (v) => { if (!(v.meta > 0)) throw new Error("La meta tiene que ser un número mayor que cero"); if (v.desde && v.hasta && v.hasta < v.desde) throw new Error("El plazo acaba antes de empezar"); },
    },
    productos: {
      nuevo: "Nuevo producto", editar: "Editar producto", borrar: "¿Borrar este producto?", detalleBorrar: "Sus pedidos se quedan, sin producto.",
      campos: [
        { k: "nombre", t: "texto", etq: "Nombre", req: true, ph: "Humidificador de llama" },
        { k: "estado", t: "select", etq: "Estado", opciones: () => estados("productos"), dos: true },
        { k: "categoria", t: "texto", etq: "Categoría", ph: "Hogar", lista: () => [...new Set(S.doc.productos.map((p) => p.categoria).filter(Boolean))] },
        { k: "coste", t: "dinero", etq: "Coste del producto", dos: true },
        { k: "envio", t: "dinero", etq: "Envío" },
        { k: "precio", t: "dinero", etq: "Precio de venta", dos: true },
        { k: "proveedor", t: "proveedor", etq: "Proveedor" },
        { k: "enlaceProveedor", t: "enlace", etq: "Enlace del proveedor" },
        { k: "enlaceTienda", t: "enlace", etq: "Enlace en la tienda" },
        { k: "notas", t: "area", etq: "Notas (competencia, ángulos, pegas…)" },
      ],
      inicial: () => ({ estado: "idea" }),
    },
    pedidos: {
      nuevo: "Nuevo pedido", editar: "Editar pedido", borrar: "¿Borrar este pedido?",
      campos: [
        { k: "producto", t: "producto", etq: "Producto", alCambiar: "rellenarPedido" },
        { k: "cantidad", t: "numero", etq: "Unidades", dos: true, ph: "1", alCambiar: "rellenarPedido" },
        { k: "fecha", t: "fecha", etq: "Fecha", req: true },
        { k: "precio", t: "dinero", etq: "Cobrado (total)", dos: true },
        { k: "coste", t: "dinero", etq: "Coste (producto y envío)" },
        { k: "comision", t: "dinero", etq: "Comisiones (pasarela, tienda)", dos: true },
        { k: "estado", t: "select", etq: "Estado", opciones: () => estados("pedidos") },
        { k: "perdida", t: "dinero", etq: "Lo que se pierde en la devolución", solo: { estado: "devuelto" } },
        { k: "numero", t: "texto", etq: "Número de pedido", ph: "#1001", dos: true },
        { k: "seguimiento", t: "texto", etq: "Seguimiento" },
        { k: "notas", t: "area", etq: "Notas" },
      ],
      inicial: () => ({ fecha: M.hoy(), cantidad: 1, estado: "pendiente", numero: siguienteNumero() }),
    },
    gastos: {
      nuevo: "Nuevo gasto", editar: "Editar gasto", borrar: "¿Borrar este gasto?",
      campos: [
        { k: "concepto", t: "texto", etq: "Concepto", req: true, ph: "Anuncios de TikTok" },
        { k: "importe", t: "dinero", etq: "Importe", req: true, dos: true },
        { k: "fecha", t: "fecha", etq: "Fecha", req: true },
        { k: "categoria", t: "select", etq: "Categoría", opciones: () => M.CATEGORIAS_GASTO, dos: true },
        { k: "pagado", t: "pagado", etq: "Lo pagó" },
        { k: "producto", t: "producto", etq: "Para el producto" },
        { k: "notas", t: "area", etq: "Notas" },
      ],
      inicial: () => ({ fecha: M.hoy(), categoria: "anuncios", pagado: S.yo ? S.yo.usuario : "" }),
      validar: (v) => { if (!(v.importe > 0)) throw new Error("Pon el importe"); },
    },
    proveedores: {
      nuevo: "Nuevo proveedor", editar: "Editar proveedor", borrar: "¿Borrar este proveedor?", detalleBorrar: "Sus productos se quedan, sin proveedor.",
      campos: [
        { k: "nombre", t: "texto", etq: "Nombre", req: true, ph: "Shenzhen Home Co." },
        { k: "plataforma", t: "select", etq: "Dónde", opciones: () => M.PLATAFORMAS.map((p) => [p, p]), dos: true },
        { k: "plazo", t: "numero", etq: "Días de envío", ph: "8" },
        { k: "web", t: "enlace", etq: "Tienda o web" },
        { k: "contacto", t: "texto", etq: "Contacto", ph: "WhatsApp, email, nombre del agente…" },
        { k: "valoracion", t: "estrellas", etq: "Valoración" },
        { k: "notas", t: "area", etq: "Notas (calidad, trato, muestras…)" },
      ],
      inicial: () => ({ plataforma: "AliExpress" }),
    },
    ideas: {
      nuevo: "Nueva idea o nota", editar: "Editar", borrar: "¿Borrar esta nota?",
      campos: [
        { k: "tipo", t: "segmentado", etq: "Tipo", opciones: () => estados("ideas") },
        { k: "titulo", t: "texto", etq: "Título", req: true, ph: "Lámpara de luna para regalo" },
        { k: "texto", t: "area", etq: "Texto", filas: 6 },
        { k: "enlace", t: "enlace", etq: "Enlace" },
      ],
      inicial: () => ({ tipo: "producto" }),
    },
  };

  // El número del pedido siguiente: el más alto más uno, con su mismo prefijo («#1028»)
  function siguienteNumero() {
    let mejor = null;
    S.doc.pedidos.forEach((p) => {
      const m = /^(.*?)(\d+)$/.exec(p.numero || "");
      if (m && (!mejor || +m[2] > mejor.n)) mejor = { pre: m[1], n: +m[2], ancho: m[2].length };
    });
    return mejor ? mejor.pre + String(mejor.n + 1).padStart(mejor.ancho, "0") : "";
  }

  // ── Pintar un campo ──
  const opcion = (k, t, v) => `<option value="${esc(k)}" ${String(v == null ? "" : v) === String(k) ? "selected" : ""}>${esc(t)}</option>`;
  const ninguno = (texto) => `<option value="">${esc(texto)}</option>`;
  function control(c, v) {
    const nombre = `name="${c.k}"`, req = c.req ? "required" : "";
    const cambio = c.alCambiar ? `data-cambio="${c.alCambiar}"` : "";
    const valor = v == null ? "" : v;
    switch (c.t) {
      case "area": return `<textarea ${nombre} rows="${c.filas || 3}" placeholder="${esc(c.ph || "")}">${esc(valor)}</textarea>`;
      case "fecha": return `<input type="date" ${nombre} value="${esc(valor)}" ${req}>`;
      case "numero": return `<input ${nombre} inputmode="decimal" value="${esc(valor)}" placeholder="${esc(c.ph || "")}" autocomplete="off" ${req} ${cambio} data-on="${c.alCambiar || ""}">`;
      case "dinero": return `<span class="campo-dinero"><input ${nombre} inputmode="decimal" value="${valor === "" ? "" : esc(String(valor).replace(".", ","))}" placeholder="0,00" autocomplete="off" ${req}><i>€</i></span>`;
      case "enlace": return `<input type="url" ${nombre} value="${esc(valor)}" placeholder="https://…" autocomplete="off" inputmode="url">`;
      case "select": return `<select ${nombre} ${cambio}>${c.opciones().map(([k, t]) => opcion(k, t, valor)).join("")}</select>`;
      case "segmentado": return `<span class="segmentado" role="radiogroup">${c.opciones().map(([k, t]) =>
        `<label><input type="radio" ${nombre} value="${esc(k)}" ${String(valor) === k ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}</span>`;
      case "quien": return `<span class="segmentado" role="radiogroup">${S.equipo.map((p) => [p.usuario, p.nombre]).concat(S.equipo.length > 1 ? [["todos", "Los dos"]] : []).map(([k, t]) =>
        `<label><input type="radio" ${nombre} value="${esc(k)}" ${String(valor) === k ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}</span>`;
      case "pagado": return `<select ${nombre}>${S.equipo.map((p) => opcion(p.usuario, p.nombre, valor)).join("")}${opcion("tienda", "La tienda (cuenta común)", valor)}</select>`;
      case "producto": return `<select ${nombre} ${cambio}>${ninguno("Ninguno")}${S.doc.productos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((p) => opcion(p.id, p.nombre, valor)).join("")}</select>`;
      case "proveedor": return `<select ${nombre}>${ninguno("Ninguno")}${S.doc.proveedores.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((p) => opcion(p.id, p.nombre, valor)).join("")}</select>`;
      case "fase": return `<select ${nombre}>${ninguno("Ninguna")}${S.doc.fases.slice().sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "")).map((f) => opcion(f.id, f.nombre, valor)).join("")}</select>`;
      case "estrellas": return `<span class="estrellas-campo" role="radiogroup">${[1, 2, 3, 4, 5].map((k) =>
        `<label title="${k} de 5"><input type="radio" ${nombre} value="${k}" ${+valor === k ? "checked" : ""}><span aria-hidden="true">★</span><b class="solo-lector">${k} de 5</b></label>`).join("")}</span>`;
      default: {
        const lista = c.lista ? c.lista() : null;
        return `<input ${nombre} value="${esc(valor)}" placeholder="${esc(c.ph || "")}" autocomplete="off" ${req} ${lista ? `list="dl-${c.k}"` : ""}>${lista ? `<datalist id="dl-${c.k}">${lista.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>` : ""}`;
      }
    }
  }
  const etiqueta = (c, html) => {
    const solo = c.solo ? `data-solo='${esc(JSON.stringify(c.solo))}'` : "";
    const grupo = ["segmentado", "quien", "estrellas"].indexOf(c.t) >= 0;
    return grupo ? `<div class="campo-grupo" ${solo}><span>${esc(c.etq)}</span>${html}</div>` : `<label ${solo}>${esc(c.etq)}${html}</label>`;
  };
  function cuerpo(esquema, v) {
    const out = [];
    const cs = esquema.campos;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.dos && cs[i + 1]) { out.push(`<div class="dos">${etiqueta(c, control(c, v[c.k]))}${etiqueta(cs[i + 1], control(cs[i + 1], v[cs[i + 1].k]))}</div>`); i++; }
      else out.push(etiqueta(c, control(c, v[c.k])));
    }
    return out.join("");
  }

  // ── Leer lo escrito ──
  function leer(esquema, f) {
    const v = {};
    esquema.campos.forEach((c) => {
      const els = f.querySelectorAll(`[name="${c.k}"]`);
      if (!els.length) return;
      let x;
      if (["segmentado", "quien", "estrellas"].indexOf(c.t) >= 0) { const m = f.querySelector(`[name="${c.k}"]:checked`); x = m ? m.value : ""; }
      else x = els[0].value.trim();
      if (c.t === "numero" || c.t === "dinero") x = x === "" ? null : U.num(x);
      if (c.t === "estrellas") x = x ? +x : null;
      if (c.req && (x === "" || x == null)) throw new Error("Falta: " + c.etq.toLowerCase());
      if (c.t === "enlace" && x && !/^https?:\/\//i.test(x)) x = "https://" + x;
      v[c.k] = x;
    });
    return v;
  }

  // Los campos que solo salen según otro (lo de «a mano» de un objetivo)
  function mostrarSegun(f) {
    f.querySelectorAll("[data-solo]").forEach((el) => {
      const regla = JSON.parse(el.dataset.solo);
      el.hidden = !Object.keys(regla).every((k) => { const c = f.querySelector(`[name="${k}"]`); return c && c.value === regla[k]; });
    });
  }

  // ── Abrir el formulario ──
  // abrir("tareas") → nueva; abrir("tareas", id) → editar; «previo» rellena
  // campos de una nueva (la fecha del día pulsado en el calendario, p. ej.).
  function abrir(col, id, previo) {
    const e = ESQUEMAS[col];
    const item = id ? S.doc[col].find((x) => x.id === id) : null;
    if (id && !item) return;
    const v = Object.assign({}, item ? {} : e.inicial(), item || {}, previo || {});
    const quien = item ? firma(item) : "";
    EC.ui.hoja(`<h3>${esc(item ? e.editar : e.nuevo)}</h3><form class="form" id="f-ec" novalidate>${cuerpo(e, v)}
        ${quien ? `<p class="firma">${quien}</p>` : ""}
        <p class="error" id="f-error" role="alert"></p>
        <div class="botones">${item ? '<button type="button" class="btn texto-peligro" data-a="_borrarItem">Borrar</button>' : ""}<span class="hueco-flex"></span>
          <button type="button" class="btn" data-a="_cerrar">Cancelar</button><button class="btn primario">${item ? "Guardar" : "Añadir"}</button></div></form>`);
    const f = $("#f-ec");
    f.dataset.col = col;
    EC.acc._cerrar = () => EC.ui.cerrarHoja();
    EC.acc._borrarItem = async () => {
      if (!(await EC.ui.confirmar(e.borrar, { detalle: e.detalleBorrar || "", si: "Borrar", peligro: true }))) return;
      A.borrar(col, id);
      EC.ui.aviso("Borrado");
    };
    mostrarSegun(f);
    f.addEventListener("change", () => mostrarSegun(f));
    // Un pedido nuevo con el producto ya elegido: lo cobrado y el coste, los suyos
    if (col === "pedidos" && !item && f.producto.value) EC.acc.rellenarPedido(f.producto);
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      try {
        const nuevo = leer(e, f);
        if (e.validar) e.validar(nuevo);
        if (item) A.cambiarItem(col, id, (x) => Object.assign(x, nuevo));
        else A.anadir(col, nuevo);
        EC.ui.cerrarHoja();
        EC.ui.aviso(item ? "Guardado" : "Añadido");
      } catch (err) {
        $("#f-error").textContent = err.message || String(err);
      }
    });
    const primero = f.querySelector("input[type=text], input:not([type]), textarea");
    if (primero && !item && window.matchMedia("(pointer: fine)").matches) setTimeout(() => primero.focus(), 60);
    return f;
  }

  // «Añadido por Hafsa · cambiado por Alberto»
  function firma(x) {
    const N = (u) => M.nombreDe(S.equipo, u) || u;
    if (!x.por || S.equipo.length < 2) return "";
    const partes = ["Añadido por " + esc(N(x.por)) + " el " + esc(U.corta(x.creado))];
    if (x.cambio && x.mod > x.creado + 1000) partes.push("cambiado por " + esc(N(x.cambio)) + " el " + esc(U.corta(x.mod)));
    return partes.join(" · ");
  }

  // Un pedido nuevo: al elegir el producto o cambiar las unidades, se rellenan
  // lo cobrado y el coste con los del producto (si no se han tocado a mano)
  EC.acc.rellenarPedido = (el) => {
    const f = el.form;
    if (!f) return;
    const p = S.doc.productos.find((x) => x.id === f.producto.value);
    if (!p) return;
    const k = U.num(f.cantidad.value) || 1;
    const poner = (campo, v) => {
      if (!(v > 0)) return;
      const i = f[campo];
      if (i.value && i.dataset.auto !== i.value) return;     // escrito a mano: no se toca
      i.value = M.redondo(v * k).toFixed(2).replace(".", ",");
      i.dataset.auto = i.value;
    };
    poner("precio", p.precio);
    poner("coste", (p.coste || 0) + (p.envio || 0));
  };

  EC.form = { ESQUEMAS, abrir, firma };
  EC.acc.nuevo = (el) => abrir(el.dataset.col, null, el.dataset.previo ? JSON.parse(el.dataset.previo) : null);
  EC.acc.editar = (el) => abrir(el.dataset.col, el.dataset.id);
})();
