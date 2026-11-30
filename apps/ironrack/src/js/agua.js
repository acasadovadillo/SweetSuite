/*
 * Ironrack — El agua de cada día.
 *
 * Cada vaso es un apunte ({ dia, ml }) en doc.agua, y el agua de un día es la
 * suma: dos dispositivos que apuntan a la vez no se pisan. La meta la pone cada
 * uno en Ajustes. Si ayer no se apuntó nada, al abrir la app se pregunta una vez
 * (en cada dispositivo, una vez al día); «No me acuerdo» deja un apunte vacío
 * para que no se vuelva a preguntar.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});
  const U = IR.u, A = IR.almacen, esc = U.esc;
  const S = A.S;

  const meta = () => (S.doc.ajustes.metaAgua > 0 ? S.doc.ajustes.metaAgua : 2000);
  const apuntes = (dia) => S.doc.agua.filter((x) => x.dia === dia);
  const total = (dia) => Math.max(0, apuntes(dia).reduce((t, x) => t + (x.ml || 0), 0));
  const hay = (dia) => apuntes(dia).length > 0;

  function anadir(dia, ml) {
    A.anadir("agua", { id: U.uid(), dia, ml });
    if (navigator.vibrate) navigator.vibrate(10);
  }
  function quitarUltimo(dia) {
    const ult = apuntes(dia).filter((x) => x.ml > 0).sort((a, b) => (b.creado || 0) - (a.creado || 0))[0];
    if (ult) A.borrar("agua", ult.id);
  }

  const GOTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c3 3.900 6 7.200 6 10.500a6 6 0 0 1-12 0c0-3.300 3-6.600 6-10.500Z"/></svg>'.replace(/(\d)\.(\d)00/g, "$1.$2");

  // La tarjeta: lo bebido ese día, la meta y los botones
  function tarjeta(dia, { titulo } = {}) {
    const ml = total(dia), m = meta(), p = Math.min(1, ml / m), hoy = dia === U.dia();
    const vasos = Math.max(1, Math.round(m / 250)), llenos = Math.min(vasos, Math.floor(ml / 250));
    return `<article class="tarjeta agua">
      <div class="tarjeta-cab"><h3>${GOTA}${esc(titulo || (hoy ? "Agua de hoy" : "Agua"))}</h3>
        <span class="agua-cifra"><b>${U.litros(ml)}</b> de ${U.litros(m)}</span></div>
      <div class="agua-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${ml}" aria-label="Agua bebida"><i style="width:${(p * 100).toFixed(1)}%"></i></div>
      ${vasos <= 16 ? `<div class="agua-vasos" aria-hidden="true">${Array.from({ length: vasos }, (_, i) => `<span class="${i < llenos ? "lleno" : ""}"></span>`).join("")}</div>` : ""}
      <div class="botones agua-botones">
        <button class="btn" data-a="aguaMas" data-dia="${dia}" data-ml="250">+ 250 ml</button>
        <button class="btn" data-a="aguaMas" data-dia="${dia}" data-ml="500">+ 500 ml</button>
        <button class="icono" data-a="aguaQuitar" data-dia="${dia}" aria-label="Quitar el último vaso" title="Quitar el último" ${ml > 0 ? "" : "disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
      </div>
      ${ml >= m ? '<p class="agua-ok">Meta cumplida</p>' : ""}
    </article>`;
  }

  // ¿Se pregunta por lo de ayer? Una vez al día en cada dispositivo
  const clavePregunta = () => "sweetsuite_ironrack_agua_preguntado_" + S.usuario;
  function tocaPreguntar() {
    if (!S.doc || S.doc.ajustes.preguntarAgua === false || S.doc.actual) return false;
    const ayer = U.masDias(U.dia(), -1);
    let ya = null;
    try { ya = localStorage.getItem(clavePregunta()); } catch (e) { /* sin guardar */ }
    if (ya === U.dia() || hay(ayer)) return false;
    // Ni el primer día de la cuenta en este dispositivo, ni con una hoja abierta
    return U.dia(S.doc.creado) <= ayer && IR.ui.$("#hoja").hidden;
  }
  function preguntar() {
    if (!tocaPreguntar()) return;
    try { localStorage.setItem(clavePregunta(), U.dia()); } catch (e) { /* nada */ }
    const ayer = U.masDias(U.dia(), -1), nombre = new Intl.DateTimeFormat("es-ES", { weekday: "long" }).format(U.fechaDe(ayer));
    const OPC = [500, 1000, 1500, 2000, 2500, 3000];
    IR.ui.hoja(`<h3>¿Cuánta agua bebiste ayer?</h3>
      <p class="suave">El ${esc(nombre)} no apuntaste nada. Tu meta es ${U.litros(meta())}.</p>
      <div class="agua-opciones">${OPC.map((ml) => `<button class="btn" data-a="_aguaAyer" data-ml="${ml}">${U.litros(ml)}${ml === 3000 ? " o más" : ""}</button>`).join("")}</div>
      <div class="botones"><button class="btn" data-a="_aguaNada">No me acuerdo</button></div>`);
    IR.acc._aguaAyer = (el) => { IR.ui.cerrarHoja(); A.anadir("agua", { id: U.uid(), dia: ayer, ml: +el.dataset.ml }); IR.ui.aviso("Apuntado: " + U.litros(+el.dataset.ml) + " el " + nombre); };
    IR.acc._aguaNada = () => { IR.ui.cerrarHoja(); A.anadir("agua", { id: U.uid(), dia: ayer, ml: 0, nada: true }); };
  }

  Object.assign(IR.acc, {
    aguaMas: (el) => anadir(el.dataset.dia, +el.dataset.ml),
    aguaQuitar: (el) => quitarUltimo(el.dataset.dia),
  });

  IR.agua = { meta, total, hay, anadir, quitarUltimo, tarjeta, preguntar, GOTA };
})();
