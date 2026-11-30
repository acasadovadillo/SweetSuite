/*
 * Odisea — El escenario: el avatar sobre su lugar, con sus marcadores.
 *
 * Hay un solo lienzo 3D, que se mueve de una vista a otra. Si el navegador no
 * tiene WebGL, se queda el lugar sin el personaje y todo lo demás funciona.
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});
  const U = OD.u, C = OD.catalogo;
  let caja = null, av = null, cargando = null, fallo = false, prueba = null, ultimo = "";

  function montar() {
    if (caja) return caja;
    caja = document.createElement("div");
    caja.className = "escenario";
    caja.innerHTML = '<canvas class="escenario-lienzo" role="img" aria-label="Tu personaje. Arrastra para girarlo"></canvas><p class="escenario-aviso" hidden></p>';
    return caja;
  }
  // Se guarda fuera de la vista mientras esta se vuelve a pintar
  function recoger() {
    if (caja && caja.parentElement && caja.parentElement.id !== "almacen-escenario") document.getElementById("almacen-escenario").appendChild(caja);
  }
  function poner(hueco, modo) {
    const c = montar();
    hueco.prepend(c);
    c.dataset.modo = modo || "";
    pintar();
    if (!av && !fallo) arrancar(); else if (av) requestAnimationFrame(() => av.mirar(null, modo === "cara" ? 1 : 0));
  }
  async function arrancar() {
    if (cargando) return cargando;
    const aviso = caja.querySelector(".escenario-aviso");
    aviso.hidden = false; aviso.textContent = "Preparando a tu personaje…";
    cargando = (async () => {
      try {
        const M = await import("./avatar.js");
        av = await M.crear(caja.querySelector("canvas"), { captura: true, zoom: caja.dataset.modo === "cara" ? 1 : 0 });
        ultimo = ""; pintar();
        aviso.hidden = true;
        caja.classList.add("listo");
      } catch (e) {
        fallo = true;
        aviso.textContent = "Este navegador no puede dibujar a tu personaje en 3D. Lo demás funciona igual.";
      }
    })();
    return cargando;
  }

  // Lo que lleva puesto: lo del documento, o lo que se está probando
  function aspecto() {
    const doc = OD.almacen.S.doc, r = OD.app.estado(), a = doc.avatar;
    const puesto = Object.assign({ torso: "cam-gris", piernas: "pan-chandal", pies: "zap-viejas", lugar: "barrio" }, a.puesto || {}, prueba && prueba.puesto);
    const def = (h) => { const x = puesto[h] && C.cosa(puesto[h]); return x ? x.def : null; };
    const ropa = {}, acces = {};
    ["torso", "encima", "piernas", "pies"].forEach((h) => { const d = def(h); if (d) ropa[h] = d; });
    ["ojos", "cabeza", "cuello", "muneca"].forEach((h) => { const d = def(h); if (d) acces[h] = d; });
    if (ropa.encima && ropa.encima.prenda === "sudadera") delete ropa.torso;
    const lugar = def("lugar") || "barrio";
    const b = Object.assign({}, a, prueba && prueba.avatar);
    return {
      fuerza: prueba && prueba.fuerza != null ? prueba.fuerza : r.fuerza,
      peso: prueba && prueba.avatar && prueba.avatar.complexion ? OD.reglas.pesoDe(prueba.avatar.complexion, 0, 0) : r.peso,
      pelo: b.pelo || "corto", barba: b.barba || "", colorPelo: b.colorPelo || "#4a3020",
      ropa, acces, objeto: def("objeto"), lugar, luz: OD.lugares.LUZ[lugar],
      pose: r.energia < 30 && !prueba ? "cansado" : "reposo",
    };
  }
  function pintar() {
    if (!caja) return;
    const x = aspecto(), firma = JSON.stringify(x);
    caja.style.backgroundImage = OD.lugares.fondo(x.lugar);
    if (!av || firma === ultimo) return;
    const pose = av.estado.pose;
    ultimo = firma;
    av.poner(x);
    if (pose !== x.pose) av.pose(x.pose);
  }
  OD.escenario = {
    poner, recoger, pintar,
    gesto: (n, ms) => { if (av) av.pose(n, ms || 2600); },
    // Probarse algo sin comprarlo (null: volver a lo suyo)
    probar(p) { prueba = p; pintar(); },
    probando: () => prueba,
    get avatar() { return av; },
    get fallo() { return fallo; },
  };
})();
