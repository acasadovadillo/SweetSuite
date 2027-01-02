/*
 * SweetSuite — Pruebas de uso real, con un navegador sin ventana (un par de
 * minutos).
 *
 * Arranca el servidor de desarrollo con una carpeta de datos propia (los de
 * dev-data/ no se tocan) y abre Chrome, Brave, Edge o Chromium sin ventana.
 * Lo maneja por el protocolo de DevTools, sin instalar nada: entra, abre las
 * apps, guarda, prueba dos dispositivos a la vez, una empresa, el bloqueo…
 * Cada «dispositivo» es un perfil aparte del navegador, con su almacenamiento.
 *
 *   node tools/pruebas/navegador.mjs
 *   NAVEGADOR=/ruta/al/navegador node tools/pruebas/navegador.mjs
 *   PRUEBAS_LENTO=3 node tools/pruebas/navegador.mjs   (con el equipo cargado: esperas el triple)
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PUERTO = Number(process.env.PUERTO_PRUEBAS || 4599);
const LENTO = Number(process.env.PRUEBAS_LENTO || 1);
const URL_SUITE = `http://127.0.0.1:${PUERTO}/`;
const NAV = [
  process.env.NAVEGADOR,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].filter(Boolean).find((r) => existsSync(r));
if (!NAV) { console.error("No encuentro Chrome, Brave, Edge ni Chromium. Indica uno con NAVEGADOR=/ruta"); process.exit(1); }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const fallos = [];
let bien = 0;
// SOLO=Taberna pasa solo las pruebas cuyo nombre lo lleva (para ir rápido al arreglar)
const SOLO = process.env.SOLO || "";
async function prueba(nombre, fn) {
  if (SOLO && !nombre.includes(SOLO)) return null;
  try {
    const r = await fn();
    if (r === false) throw new Error("no se cumple");
    bien++;
    console.log("  ✓ " + nombre);
    return r;
  } catch (e) {
    fallos.push(nombre);
    console.log("  ✗ " + nombre + " — " + String(e && e.message ? e.message : e).split("\n")[0]);
    return null;
  }
}

// ── El servidor de desarrollo, con sus datos aparte ──
const datos = mkdtempSync(join(tmpdir(), "sweetsuite-pruebas-"));
const servidor = spawn(process.env.PYTHON || "python3", ["tools/dev/servidor.py", "--puerto", String(PUERTO), "--datos", datos, "--cuentas", "tools/pruebas/cuentas-prueba.json"], {
  cwd: RAIZ, stdio: ["ignore", "ignore", "pipe"],
  env: Object.assign({}, process.env, { PATH: dirname(process.execPath) + ":" + (process.env.PATH || "") }),
});
let errServidor = "";
servidor.stderr.on("data", (d) => { errServidor += d; });

// ── El navegador, sin ventana ──
const perfil = mkdtempSync(join(tmpdir(), "sweetsuite-navegador-"));
const navegador = spawn(NAV, [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${perfil}`, "--no-first-run",
  "--no-default-browser-check", "--disable-extensions", "--disable-background-timer-throttling",
  // Sin ventana, las páginas se tapan unas a otras y Chrome las da por ocultas:
  // les frena los temporizadores y no les da fotogramas (el dado de Taberna no
  // acababa de caer). Con esto, todas cuentan como visibles.
  "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
  // Las invitaciones de Taberna (WebRTC entre dos perfiles de este mismo
  // navegador): por la propia máquina, que un cortafuegos que bloquee lo que
  // entra por la red local no tumbe la prueba. Chrome solo usa esa vía si la
  // página tiene permiso de cámara y micrófono: se le da uno de mentira.
  "--allow-loopback-in-peer-connection", "--force-webrtc-ip-handling-policy=default", "--disable-features=WebRtcHideLocalIpsWithMdns",
  "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
  ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank",
], { stdio: "ignore" });

function terminar(codigo) {
  try { navegador.kill(); } catch (e) { /* ya estaba */ }
  try { servidor.kill(); } catch (e) { /* ya estaba */ }
  setTimeout(() => {
    try { rmSync(perfil, { recursive: true, force: true }); rmSync(datos, { recursive: true, force: true }); } catch (e) { /* da igual */ }
    process.exit(codigo);
  }, 500);
}

async function hastaQue(fn, ms, que) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const v = await fn(); if (v) return v; } catch (e) { /* aún no */ }
    await espera(200);
  }
  throw new Error("no llegó a tiempo: " + que);
}

// ── El protocolo de DevTools ──
let ws, nId = 0;
const pendientes = new Map();
const errores = [];
function cdp(method, params, sessionId) {
  return new Promise((ok, ko) => {
    const id = ++nId;
    pendientes.set(id, { ok, ko });
    ws.send(JSON.stringify({ id, method, params: params || {}, sessionId }));
  });
}

// Lo que tiene cada página para las pruebas: esperar a que algo pase, etc.
const AYUDA = `
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  async function hasta(fn, ms = 15000) {
    ms *= ${LENTO};
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { try { const v = await fn(); if (v) return v; } catch (e) {} await espera(100); }
    throw new Error("no llegó a tiempo: " + fn.toString().replace(/\\s+/g, " ").slice(0, 140));
  }
  const $ = (s) => document.querySelector(s);
  const marco = (id) => { const f = document.querySelector("#marco-" + id); return f && f.contentWindow; };
  // Unas finanzas de mentira: dos cuentas y tres apuntes, apuntados y guardados
  const apuntarFinanzas = async (W, nombre) => {
    const d = W.SolventoDB.state.doc;
    d.movimientos = [
      { id: "m1", fecha: "05/09/2026", tipo: "Ingreso", importe: "1800", cuenta_destino: "Banco de prueba", tipo_ingreso: "Nómina", detalle: "Nómina de " + nombre + " (ficticio)" },
      { id: "m2", fecha: "12/09/2026", tipo: "Gasto", importe: "62.4", cuenta_origen: "Banco de prueba", tipo_gasto: "Supermercado", detalle: "Compra (ficticio)" },
      { id: "m3", fecha: "20/09/2026", tipo: "Traspaso", importe: "100", cuenta_origen: "Banco de prueba", cuenta_destino: "Efectivo", detalle: "Sacar efectivo (ficticio)" },
    ];
    d.config = Object.assign(d.config || {}, { cuentas: [{ cuenta: "Banco de prueba", accent: "#0ea5e9" }, { cuenta: "Efectivo", accent: "#2d9e5f", emoji: "💵" }], activos: [] });
    await W.SolventoBoot.saveDoc();
  };
  const sinDialogo = async () => { await espera(400); if (!$("#dialogo").hidden && $('#dialogo [data-r="no"]')) $('#dialogo [data-r="no"]').click(); };
  async function entrar(usuario, pw) {
    const m = $('[data-modo="particular"]'); if (m && m.getAttribute("aria-checked") !== "true") m.click();
    await hasta(() => $("#f-entrar"));
    const f = $("#f-entrar"); f.usuario.value = usuario; f.contrasena.value = pw; f.requestSubmit();
  }
`;

// Un «dispositivo»: un perfil aparte del navegador (con su almacenamiento)
async function dispositivo({ movil = false } = {}) {
  const { browserContextId } = await cdp("Target.createBrowserContext");
  const { targetId } = await cdp("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
  await cdp("Runtime.enable", {}, sessionId);
  if (movil) await cdp("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true }, sessionId);
  else await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  const d = {
    sesion: sessionId,
    ctx: browserContextId,
    async js(codigo, ms = 90000 * LENTO) {
      const r = await Promise.race([
        cdp("Runtime.evaluate", { expression: `(async () => { ${AYUDA}\n${codigo}\n})()`, awaitPromise: true, returnByValue: true }, sessionId),
        espera(ms).then(() => { throw new Error("la página no contestó en " + ms / 1000 + " s"); }),
      ]);
      if (r.exceptionDetails) {
        const ex = r.exceptionDetails.exception;
        throw new Error((ex && (ex.description || ex.value)) || r.exceptionDetails.text);
      }
      return r.result.value;
    },
    async abrir(url) {
      await cdp("Page.navigate", { url }, sessionId);
      await espera(300);
      await hastaQue(() => d.js(`return document.readyState === "complete" && !!window.SweetSuite && !!document.querySelector("#entrada:not([hidden])")`, 5000), 20000, "que cargue SweetSuite");
    },
  };
  return d;
}

async function main() {
  // Esperar al servidor y al navegador
  await hastaQue(async () => (await fetch(URL_SUITE + "cuentas.json")).ok, 60000, "el servidor de desarrollo").catch((e) => {
    throw new Error(e.message + (errServidor ? "\n" + errServidor.slice(-400) : ""));
  });
  const ruta = await hastaQue(() => existsSync(join(perfil, "DevToolsActivePort")) && readFileSync(join(perfil, "DevToolsActivePort"), "utf8").trim().split("\n"), 60000, "el navegador");
  ws = new WebSocket(`ws://127.0.0.1:${ruta[0]}${ruta[1]}`);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pendientes.has(d.id)) {
      const p = pendientes.get(d.id);
      pendientes.delete(d.id);
      if (d.error) p.ko(new Error(d.error.message)); else p.ok(d.result);
    } else if (d.method === "Runtime.exceptionThrown") {
      errores.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text);
    }
  };
  console.log(`\nCon ${NAV.split("/").pop()}, sin ventana`);

  // ── Dispositivo A ──
  const A = await dispositivo();
  await A.abrir(URL_SUITE);
  const codigo = await prueba("se crea una cuenta, se enseña la clave de recuperación y se entra", () => A.js(`
    await entrar("alberto", "prueba-1234");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "prueba-1234"; c.requestSubmit();
    const cod = await hasta(() => $("#codigo-rec") && $("#codigo-rec").textContent.replace(/\\s/g, ""), 20000);
    $("#c-guardada").click(); $("#b-seguir").click();
    await hasta(() => location.hash === "#inicio" && document.querySelectorAll(".app-tarjeta").length === 2);
    return cod;`));

  await prueba("Ironrack: con el token, un entreno nuevo se sube a GitHub al volver al inicio", () => A.js(`
    location.hash = "#app/ironrack";
    const W = await hasta(() => { const w = marco("ironrack"); return w && w.IR && w.IR.almacen && w.IR.almacen.S.doc && w; });
    const Al = W.IR.almacen;
    await Al.cambiarToken("dev"); await sinDialogo();
    Al.ponerAutoguardado(false);
    Al.anadir("sesiones", { id: "prueba-1", nombre: "Prueba", inicio: Date.now(), fin: Date.now() + 1000, ejercicios: [] });
    const pendiente = Al.pendiente();
    location.hash = "#inicio";
    await hasta(() => !Al.pendiente(), 60000);
    Al.ponerAutoguardado(true);
    const r = await fetch("/__dev/api/repos/dev/ironrack-data-dev/contents/alberto-ironrack.enc", { headers: { Authorization: "Bearer dev" } });
    return pendiente && r.ok;`));

  await prueba("Solvento: con el token empieza vacío, y lo que se apunta se sube", () => A.js(`
    location.hash = "#app/solvento";
    const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.document.getElementById("boot-overlay").style.display === "none" && w; }, 30000);
    const d = W.document;
    d.getElementById("sync-token").value = "dev"; d.getElementById("sync-save-token").click();
    await hasta(() => d.getElementById("sync-status").textContent.includes("empieza vacío"), 30000);
    await sinDialogo();
    await apuntarFinanzas(W, "Alberto");
    await hasta(async () => (await fetch("/__dev/api/repos/dev/solvento-data-dev/contents/alberto-solvento.enc", { headers: { Authorization: "Bearer dev" } })).ok, 30000);
    return true;`));

  await prueba("el inicio enseña el resumen de cada app", () => A.js(`
    location.hash = "#inicio";
    await hasta(() => $('[data-resumen-app="solvento"]').textContent.includes("Patrimonio") &&
      $('[data-resumen-app="ironrack"]').textContent.includes("esta semana"));
    return true;`));

  // ── Dispositivo B: la misma cuenta, a la vez ──
  const B = await dispositivo();
  await B.abrir(URL_SUITE);
  await prueba("otro dispositivo trae la cuenta de GitHub al pegar el token", () => B.js(`
    await entrar("alberto", "prueba-1234");
    await hasta(() => $("#b-yalauso")); $("#b-yalauso").click();
    await hasta(() => location.hash === "#inicio");
    location.hash = "#app/solvento";
    const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.document.getElementById("boot-overlay").style.display === "none" && w; }, 30000);
    W.document.getElementById("sync-token").value = "dev"; W.document.getElementById("sync-save-token").click();
    await hasta(() => W.SolventoDB.state.doc && W.SolventoDB.state.doc.movimientos.length === 3, 40000);
    await sinDialogo();
    return true;`));

  await prueba("dos dispositivos guardan a la vez y los dos acaban con todo", async () => {
    const mov = (id) => `{ id: "${id}", fecha: "29/10/2026", tipo: "Gasto", importe: "5", cuenta_origen: "Banco de prueba", tipo_gasto: "Prueba", detalle: "${id}" }`;
    await A.js(`location.hash = "#app/solvento"; const W = marco("solvento"); W.SolventoDB.state.doc.movimientos.push(${mov("desde-A")}); await W.SolventoBoot.saveDoc();
      await hasta(() => W.document.getElementById("sn-estado").textContent.includes("Sincronizado"), 20000); return true;`);
    await B.js(`const W = marco("solvento"); W.SolventoDB.state.doc.movimientos.push(${mov("desde-B")}); await W.SolventoBoot.saveDoc();
      await hasta(() => W.document.getElementById("sn-estado").textContent.includes("Sincronizado"), 20000); return true;`);
    const enA = await A.js(`location.hash = "#inicio"; await espera(500); location.hash = "#app/solvento";
      const W = marco("solvento"); return await hasta(() => { const ids = W.SolventoDB.state.doc.movimientos.map((m) => m.id); return ids.includes("desde-A") && ids.includes("desde-B") && ids.length; }, 20000);`);
    const enB = await B.js(`const W = marco("solvento"); return W.SolventoDB.state.doc.movimientos.length;`);
    if (enA !== 5 || enB !== 5) throw new Error(`A tiene ${enA} y B tiene ${enB}; debían ser 5`);
    return true;
  });

  // ── Una empresa ──
  const E = await dispositivo();
  await E.abrir(URL_SUITE);
  await prueba("Caja: al pulsar una cuenta se abre su página, con solo sus apuntes y el saldo tras cada uno", () => A.js(`
    location.hash = "#app/solvento";
    const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.SolventoDB.state.doc && w; }, 30000);
    const d = W.document;
    W.v2Tab("caja");
    const fila = await hasta(() => [...d.querySelectorAll("#v2-page-caja tr.cta-fila")].find((f) => f.textContent.includes("Banco de prueba")));
    fila.click();
    const pg = await hasta(() => { const p = d.getElementById("v2-page-cuenta"); return p.classList.contains("active") && p.querySelector(".cta-libro") && p; });
    // Solo los de esa cuenta: los tres de mentira y los dos de los dos dispositivos (el traspaso a Efectivo sale como salida)
    const filas = [...pg.querySelectorAll(".cta-libro tr.table-row")];
    const saldoCaja = W.SolventoModel.computeSaldos(W.SolventoDB.state.doc.movimientos, W.SolventoDB.state.doc.inversiones).saldos.find((s) => s.cuenta === "Banco de prueba").saldo;
    const ultimo = filas[0].querySelector('td[title="Saldo después de este apunte"]').textContent;
    const cabecera = pg.querySelector(".section-subtitle").textContent;
    // En el menú sigue marcada Caja, y se vuelve a ella
    const enCaja = d.querySelector('#sidebar .sn-item[data-page="caja"]').classList.contains("active");
    // «＋ Movimiento» sale con la cuenta puesta
    W.v2CuentaMov();
    const origen = await hasta(() => d.getElementById("m-origen") && d.getElementById("form-modal").style.display !== "none" && d.getElementById("m-origen").value);
    d.getElementById("form-modal").style.display = "none";
    pg.querySelector(".cta-volver").click();
    await hasta(() => d.getElementById("v2-page-caja").classList.contains("active"));
    if (filas.length !== 5) throw new Error(filas.length + " apuntes; debían ser 5");
    if (ultimo !== cabecera || Math.abs(saldoCaja - 1627.6) > 0.005) throw new Error("saldo " + ultimo + " / " + cabecera + " / " + saldoCaja);
    return enCaja && origen === "Banco de prueba";`));

  await prueba("empresa: quien no es representante no pasa del segundo paso", () => E.js(`
    $('[data-modo="empresa"]').click();
    await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.empresa.value = "abies"; f.contrasena.value = "empresa-1234"; f.requestSubmit();
    await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "hafsa"; f.contrasena.value = "x"; f.requestSubmit();
    return await hasta(() => $(".entrada-error").textContent.includes("no es representante"));`));
  await prueba("empresa: se crea con su representante y cada cambio queda firmado", () => E.js(`
    const f = $("#f-rep"); f.usuario.value = "alberto"; f.contrasena.value = "prueba-1234"; f.requestSubmit();
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "empresa-1234"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000);
    localStorage.setItem("pruebas_rec_abies", $("#codigo-rec").textContent);   // la clave de recuperación de ABIES, para más adelante
    $("#c-guardada").click(); $("#b-seguir").click();
    await hasta(() => location.hash === "#inicio"); location.hash = "#app/solvento";   // ABIES tiene Solvento y Agora
    const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.document.getElementById("boot-overlay").style.display === "none" && w; }, 40000);
    W.document.getElementById("sync-token").value = "dev"; W.document.getElementById("sync-save-token").click();
    await hasta(() => W.document.getElementById("sync-status").textContent.includes("empieza vacío"), 30000);
    await sinDialogo();
    await apuntarFinanzas(W, "ABIES");
    const reg = await hasta(() => (W.SolventoDB.state.doc.registro || [])[0], 30000);
    return reg.nombre === "Alberto" && $("#nombre-usuario").textContent === "ABIES · Alberto";`));
  await prueba("empresa: con una contraseña mal no se abre", () => E.js(`
    await window.SweetSuite.bloquear();
    await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.contrasena.value = "empresa-1234"; f.requestSubmit();
    await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "alberto"; f.contrasena.value = "mala"; f.requestSubmit();
    await hasta(() => $(".entrada-error").textContent.includes("no es correcta"), 20000);
    f = $("#f-rep"); f.contrasena.value = "prueba-1234"; f.requestSubmit();
    await hasta(() => location.hash === "#inicio", 20000); location.hash = "#app/solvento";
    return true;`));

  await prueba("Agora: ABIES entra con el cargo de su representante y lo guardado sigue al volver", () => E.js(`
    location.hash = "#app/agora";
    const abierta = () => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; };
    let W = await hasta(abierta, 40000);
    const datos = W.WA.Sesion.datos;
    await datos.escribir("asociacion", Object.assign({}, await datos.leer("asociacion"), { nombre: "ABIES de prueba" }));
    const cargo = W.WA.Sesion.firma === "Alberto · Presidencia" && W.WA.Sesion.puedeEditar("socios");
    await window.SweetSuite.bloquear();
    await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.contrasena.value = "empresa-1234"; f.requestSubmit();
    await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "alberto"; f.contrasena.value = "prueba-1234"; f.requestSubmit();
    await hasta(() => location.hash === "#inicio", 20000); location.hash = "#app/agora";
    W = await hasta(abierta, 40000);
    return cargo && (await W.WA.Sesion.datos.leer("asociacion")).nombre === "ABIES de prueba";`));

  await prueba("Agora: con el token se sube a Agora-Data, con sus adjuntos aparte", () => E.js(`
    const W = marco("agora");
    await W.WA.Nube.cambiarToken("dev"); await sinDialogo();
    const datos = W.WA.Sesion.datos;
    const ficha = await datos.guardarArchivo({ nombre: "estatutos.txt", tipoMime: "text/plain", categoria: "Estatutos", fecha: "2026-10-29" }, new TextEncoder().encode("Estatutos de prueba"));
    await W.WA.Sesion.esperar(); await W.WA.Nube.subir();
    const api = (r) => fetch("/__dev/api/repos/dev/agora-data-dev/contents/" + r, { headers: { Authorization: "Bearer dev" } });
    const ok = (await api("abies-agora.enc")).ok && (await api("adjuntos/" + ficha.id + ".enc")).ok && (await api("abies.llavero.json")).ok;
    window.__adjunto = ficha.id;
    return ok && W.WA.Nube.estado === "ok" && !W.WA.Nube.pendiente();`));

  // Otro dispositivo de ABIES: dos miembros de la junta a la vez
  const F = await dispositivo();
  await F.abrir(URL_SUITE);
  const adjunto = await E.js(`return window.__adjunto;`);
  await prueba("Agora: otro dispositivo trae lo de la junta al pegar su token, adjuntos incluidos", () => F.js(`
    $('[data-modo="empresa"]').click();
    await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.empresa.value = "abies"; f.contrasena.value = "empresa-1234"; f.requestSubmit();
    await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "alberto"; f.contrasena.value = "prueba-1234"; f.requestSubmit();
    await hasta(() => $("#b-yalauso")); $("#b-yalauso").click();
    await hasta(() => location.hash === "#inicio"); location.hash = "#app/agora";
    let W = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
    await W.WA.Nube.cambiarToken("dev"); await sinDialogo();
    // (si las claves de la cuenta cambian, Agora vuelve a entrar con las de GitHub)
    W = await hasta(async () => { const w = marco("agora"); return w.WA.Sesion.modo === "abierta" &&
      (await w.WA.Sesion.datos.leer("asociacion")).nombre === "ABIES de prueba" && w; }, 40000);
    const bytes = await W.WA.Sesion.datos.leerArchivo(${JSON.stringify(adjunto)});
    return new TextDecoder().decode(bytes) === "Estatutos de prueba";`));

  await prueba("Agora: dos representantes guardan a la vez y los dos acaban con todo", async () => {
    const alta = (quien) => `const W = marco("agora");
      await W.WA.Sesion.datos.guardar("socios", { nombre: "Socio ${quien}", apellidos: "Prueba", fechaAlta: "2026-10-29" });
      await W.WA.Sesion.esperar(); return true;`;
    await E.js(alta("de E"));
    await F.js(alta("de F"));
    // Los dos suben a la vez: el segundo choca, trae lo del otro, mezcla y vuelve a subir
    await Promise.all([E.js(`await marco("agora").WA.Nube.subir(); return true;`), F.js(`await marco("agora").WA.Nube.subir(); return true;`)]);
    const nombres = `const W = marco("agora"); await W.WA.Nube.sincronizar({ forzar: true });
      return (await W.WA.Sesion.datos.listar("socios")).map((s) => s.nombre).sort().join(",");`;
    const enE = await E.js(nombres), enF = await F.js(nombres);
    if (enE !== "Socio de E,Socio de F" || enF !== enE) throw new Error("E tiene «" + enE + "» y F «" + enF + "»");
    // Lo que uno borra desaparece en el otro, también su adjunto en GitHub
    await F.js(`const W = marco("agora"); await W.WA.Sesion.datos.borrarArchivo(${JSON.stringify(adjunto)}); await W.WA.Sesion.esperar(); await W.WA.Nube.subir(); return true;`);
    return await E.js(`const W = marco("agora"); await W.WA.Nube.sincronizar({ forzar: true });
      const r = await fetch("/__dev/api/repos/dev/agora-data-dev/contents/adjuntos/" + ${JSON.stringify(adjunto)} + ".enc", { headers: { Authorization: "Bearer dev" } });
      const sinAdjunto = r.status === 404 && !(await W.WA.Sesion.datos.listar("documentos")).length;
      // Y en el inicio de SweetSuite, el resumen de Agora
      location.hash = "#inicio";
      await hasta(() => $('[data-resumen-app="agora"]').textContent.includes("socios activos"));
      location.hash = "#app/agora";
      return sinAdjunto;`);
  });

  await prueba("Agora: Presidencia trae la copia de antes y le llega al resto de la junta", async () => {
    const traida = await E.js(`
      const WA = marco("agora").WA;
      // Una copia como las de «ABIES · Gestión», con su cuenta de administración de entonces
      const est = await WA.Cuentas.crear({ contrasenaArchivo: "archivo-antes", contrasenaAdmin: "admin-antes",
        doc: WA.Esquema.documentoVacio(new Date("2025-01-10T10:00:00Z")) }, 1000);
      est.doc.asociacion.nif = "G11111111";
      est.doc.socios = [{ id: "antes-1", numero: 7, nombre: "Socia", apellidos: "De antes", fechaAlta: "2025-02-01",
        creado: "2025-02-01T10:00:00.000Z", modificado: "2025-02-01T10:00:00.000Z" }];
      const lectura = WA.Copia.leer(JSON.stringify(WA.Copia.sobreBoveda(await WA.Cuentas.sellar(est), {})));
      let mal = false;
      try { await WA.Sesion.traerCopia(lectura, { nombre: "ABIES", cargo: "Administración", contrasena: "mala", contrasenaArchivo: "archivo-antes" }); }
      catch (e) { mal = e.codigo === "ACCESO"; }
      const r = await WA.Sesion.traerCopia(lectura, { nombre: "ABIES", cargo: "Administración", contrasena: "admin-antes", contrasenaArchivo: "archivo-antes" });
      await WA.Sesion.esperar(); await WA.Nube.subir();
      return mal && r.socios === 1 && WA.Nube.estado === "ok";`);
    if (!traida) throw new Error("no se trajo la copia en E");
    return F.js(`const W = marco("agora"); await W.WA.Nube.sincronizar({ forzar: true });
      return (await W.WA.Sesion.datos.leer("asociacion")).nif === "G11111111" &&
        (await W.WA.Sesion.datos.listar("socios")).some((s) => s.id === "antes-1");`);
  });

  await prueba("Agora: remesa SEPA, rectificativa y convocatoria con su acta", () => E.js(`
    const W = marco("agora"), WA = W.WA, d = WA.Sesion.datos, ir = async (h) => { W.location.hash = h; await espera(500); };
    await ir("#/asociacion");
    await d.escribir("asociacion", Object.assign(await d.leer("asociacion"), { nombre: "ABIES", nif: "G12345678", iban: "ES9121000418450200051332",
      identificadorAcreedor: WA.Sepa.identificadorAcreedor("G12345678") }));
    await ir("#/socios");
    const s = await d.guardar("socios", { numero: 9, nombre: "Ana", apellidos: "Domiciliada", fechaAlta: "2020-01-01", formaPago: "Domiciliación",
      iban: "ES9121000418450200051332", mandatoReferencia: "ABIES-0009", mandatoFecha: "2024-01-01" });
    await ir("#/cuotas");
    const q = await d.guardar("cuotas", { socioId: s.id, socioNumero: 9, socioNombre: "Ana Domiciliada", periodo: "2026", concepto: "Cuota socio · año 2026", importe: 2400, estado: "pendiente" });
    const sel = WA.Sepa.seleccionar([q], await d.listar("socios"), "2026-12-01");
    const xml = WA.Sepa.fichero({ asociacion: await d.leer("asociacion"), incluidas: sel.incluidas, fechaCobro: "2026-12-01" });
    await ir("#/facturas");
    const f = await d.guardar("facturas", { tipo: "emitida", estado: "emitida", numero: "2026-0001", fecha: "2026-10-01", tercero: { nombre: "Cliente" },
      lineas: [{ concepto: "Taller", cantidad: 1, precio: 10000, tratamiento: "sujeto", tipoIva: 21 }] });
    const r = await d.guardar("facturas", WA.Facturas.rectificativa(f, "Error de importe", "2026-10-29"));
    await ir("#/facturas/ver/" + r.id);
    const rect = await hasta(() => W.document.querySelector("h1").textContent.includes("rectificativa"));
    await ir("#/actas/convocatoria-nueva/junta");
    const form = await hasta(() => W.document.getElementById("conv")); form.elements.lugar.value = "Local"; form.requestSubmit();
    await hasta(() => W.location.hash.indexOf("#/actas/convocatoria/") === 0);
    const conv = (await d.listar("convocatorias"))[0];
    await ir("#/actas/desde/" + conv.id);
    (await hasta(() => W.document.getElementById("acta"))).requestSubmit();
    await hasta(async () => (await d.listar("convocatorias"))[0].actaId);
    return xml.includes("<NbOfTxs>1</NbOfTxs><CtrlSum>24.00</CtrlSum>") && rect && (await d.listar("actas")).some((a) => a.convocatoriaId === conv.id);`));

  await prueba("se bloquea solo tras un rato sin usarla", () => E.js(`
    const real = Date.now; Date.now = () => real() + 16 * 60000;
    document.dispatchEvent(new Event("visibilitychange"));
    // (antes de bloquear, Solvento sube lo pendiente: con el ordenador cargado tarda)
    try { await hasta(() => !$("#entrada").hidden, 60000); } finally { Date.now = real; }
    return $("#aviso").textContent.includes("bloqueado");`));

  await prueba("la política de contenido no deja conectar con otros sitios", () => A.js(`
    const W = marco("solvento");
    let salio = false; try { await W.fetch("https://example.com/?robado=1"); salio = true; } catch (e) {}
    return !salio;`));

  // ── En tamaño de móvil ──
  const M = await dispositivo({ movil: true });
  await M.abrir(URL_SUITE);
  await prueba("en el móvil: la lanzadera en rejilla, como el iPhone, y el cambiador desde una app", () => M.js(`
    await entrar("ana-no-existe", "x"); await hasta(() => $(".entrada-error").textContent.includes("incorrectos"));
    await entrar("paula", "paula-1234");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "paula-1234"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.document.getElementById("boot-overlay").style.display === "none" && w; }, 30000);
    location.hash = "#inicio"; await espera(300);
    const rejilla = getComputedStyle($(".lz-apps")).display === "grid" && getComputedStyle($(".lz-reloj")).display === "none";
    location.hash = "#app/solvento"; await espera(300);
    W.SolventoBoot.elegirApp();
    const ir = await hasta(() => !$("#dialogo").hidden && $("#dialogo").querySelectorAll("[data-ir]").length);
    return rejilla && ir === 3 && $("#dialogo").classList.contains("cambiador");`));
  await prueba("en un iPhone, Solvento deja sitio a la hora y a la cámara: la barra, el contenido y el cajón", async () => {
    await cdp("Emulation.setSafeAreaInsetsOverride", { insets: { top: 47, bottom: 34, left: 0, right: 0 } }, M.sesion);
    const r = await M.js(`
      const W = marco("solvento"), d = W.document, cs = (el) => W.getComputedStyle(el);
      const barra = d.querySelector(".navbar");
      await hasta(() => barra.getBoundingClientRect().height === 111);
      return barra.querySelector(".navbar-brand").getBoundingClientRect().top >= 47 && parseFloat(cs(d.body).paddingTop) >= 111 &&
        parseFloat(cs(d.getElementById("sidebar")).paddingTop) >= 47 + 14;`);
    await cdp("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: 0, left: 0, right: 0 } }, M.sesion);
    return r;
  });

  // ── Un tercer dispositivo con otra contraseña: la pide, y vale la clave de recuperación ──
  const C = await dispositivo();
  await C.abrir(URL_SUITE);
  await prueba("otro dispositivo con otra contraseña: la pide, y vale la clave de recuperación", () => C.js(`
    await entrar("alberto", "otra-clave-9");
    await hasta(() => $("#b-yalauso")); $("#b-yalauso").click();
    await hasta(() => location.hash === "#inicio");
    location.hash = "#app/ironrack";
    const W = await hasta(() => { const w = marco("ironrack"); return w && w.IR && w.IR.almacen && w.IR.almacen.S.doc && w; });
    const p = W.IR.almacen.cambiarToken("dev");
    await hasta(() => $("#f-clave"), 20000);
    $("#f-clave").clave.value = ${JSON.stringify(codigo || "")}; $("#f-clave").requestSubmit();
    await p; await sinDialogo();
    return await hasta(() => W.IR.almacen.S.doc.sesiones.some((s) => s.id === "prueba-1"), 30000);`));

  // ── La cuenta Admin ──
  const AdM = await dispositivo();
  await AdM.abrir(URL_SUITE);
  await prueba("el Admin da de alta a una persona y esa persona ya puede entrar", () => AdM.js(`
    await entrar("admin", "admin-1234");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "admin-1234"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    await hasta(() => $('[data-adm="token"]'), 20000); $('[data-adm="token"]').click();
    await hasta(() => $("#f-token-admin")); $("#f-token-admin").token.value = "dev"; $("#f-token-admin").requestSubmit();
    await hasta(() => $('[data-adm="nueva"]'), 30000); await sinDialogo();
    $('[data-adm="nueva"][data-tipo="persona"]').click();
    await hasta(() => $("#f-cuenta")); const f = $("#f-cuenta");
    f.usuario.value = "lucia"; f.nombre.value = "Lucía"; f.querySelector('input[name="app"][value="ironrack"]').checked = true;
    f.querySelector('input[name="app"][value="solvento"]').checked = true; f.requestSubmit();
    await hasta(() => $('[data-adm="guardar"]')); $('[data-adm="guardar"]').click();
    await hasta(() => !$("#dialogo").hidden && $("#dialogo").textContent.includes("Lucia-Ironrack"), 20000);
    $('#dialogo [data-r="ok"]').click();
    return true;`));
  await prueba("el Admin elige el cargo de un representante de ABIES en Agora", () => AdM.js(`
    $('[data-adm="editar"][data-u="abies"]').click();
    await hasta(() => $("#f-cuenta")); const f = $("#f-cuenta");
    const sel = f.querySelector('select[name="cargo-alberto"]');
    const seVe = !sel.hidden && !sel.disabled && sel.value === "Presidencia";
    sel.value = "Tesorería"; f.requestSubmit();
    await hasta(() => $('[data-adm="guardar"]')); $('[data-adm="guardar"]').click();
    await hasta(() => !$('[data-adm="guardar"]') && !$(".admin-cambios"), 20000);
    return seVe && document.body.textContent.includes("Alberto (Tesorería)");`));
  await prueba("…y en Agora ese cargo decide qué edita", async () => {
    await E.abrir(URL_SUITE);
    return E.js(`
      $('[data-modo="empresa"]').click();
      await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.empresa.value = "abies"; f.contrasena.value = "empresa-1234"; f.requestSubmit();
      await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "alberto"; f.contrasena.value = "prueba-1234"; f.requestSubmit();
      await hasta(() => location.hash === "#inicio", 20000); location.hash = "#app/agora";
      const W = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
      return W.WA.Sesion.firma === "Alberto · Tesorería" && !W.WA.Sesion.puedeEditar("socios") && W.WA.Sesion.puedeEditar("cuotas");`);
  });
  // ── La llave de Tesorería: Solvento de ABIES, solo para algunos (TESORERIA.md) ──
  const entrarAbies = (rep, pw) => `
    $('[data-modo="empresa"]').click();
    await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.empresa.value = "abies"; f.contrasena.value = "empresa-1234"; f.requestSubmit();
    await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "${rep}"; f.contrasena.value = "${pw}"; f.requestSubmit();
    await hasta(() => location.hash === "#inicio" || location.hash.indexOf("#app") === 0 || $("#b-rec-empresa"), 30000);`;
  const editarAbies = (que) => AdM.js(`
    $('[data-adm="editar"][data-u="abies"]').click();
    await hasta(() => $("#f-cuenta")); const f = $("#f-cuenta");
    const marcar = (el, v) => { if (el.checked !== v) { el.checked = v; el.dispatchEvent(new Event("change", { bubbles: true })); } };
    ${que}
    f.requestSubmit();
    await hasta(() => $('[data-adm="guardar"]')); $('[data-adm="guardar"]').click();
    await hasta(() => !$('[data-adm="guardar"]') && !$(".admin-cambios"), 20000);
    return document.body.textContent;`);
  await prueba("el Admin deja Solvento de ABIES solo para Alberto y suma a Hafsa a la junta", async () => {
    const txt = await editarAbies(`
      marcar(f.querySelector('input[name="rep"][value="hafsa"]'), true);
      f.querySelector('select[name="cargo-hafsa"]').value = "Vocalía";
      marcar(await hasta(() => f.querySelector('.acc-solo[data-app="solvento"]')), true);
      marcar(await hasta(() => f.querySelector('.acc-rep[data-app="solvento"][value="hafsa"]')), false);`);
    return txt.includes("Solvento, solo Alberto");
  });
  const recAbies = await E.js(`return localStorage.getItem("pruebas_rec_abies");`);
  await prueba("Alberto abre Solvento de ABIES: sus datos pasan a su propia llave", async () => {
    await E.abrir(URL_SUITE);
    return E.js(`${entrarAbies("alberto", "prueba-1234")}
      location.hash = "#app/solvento";
      const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.SolventoDB.state.doc && (w.SolventoDB.state.doc.registro || []).length && w; }, 40000);
      const s = await window.SweetSuite.sesion("solvento");
      // Lo de GitHub acaba cifrado con la llave, y ya no con lo que sale de la maestra
      const remoto = async () => { const r = await fetch("/__dev/api/repos/dev/solvento-data-dev/contents/abies-solvento.enc", { headers: { Authorization: "Bearer dev" } });
        return JSON.parse(decodeURIComponent(escape(atob((await r.json()).content.replace(/\\s/g, ""))))); };
      const abre = async (pw) => { try { await W.SolventoCrypto.decryptDoc(await remoto(), pw); return true; } catch (e) { return false; } };
      await hasta(async () => await abre(s.secreto), 40000);
      const ll = await (await fetch("/__dev/api/repos/dev/solvento-data-dev/contents/abies.llavero.json", { headers: { Authorization: "Bearer dev" } })).json();
      const llavero = JSON.parse(decodeURIComponent(escape(atob(ll.content.replace(/\\s/g, "")))));
      return !(await abre(s.anteriores[0])) && Object.keys(llavero.llaves.solvento[0].para).sort().join() === "@recuperacion,alberto";`);
  });
  await prueba("Hafsa entra en ABIES (con la clave de recuperación): Agora sí, Solvento ni lo ve ni lo abre", () => E.js(`
    await window.SweetSuite.bloquear();
    ${entrarAbies("hafsa", "hafsa-1234")}
    await hasta(() => $("#b-rec-empresa")); $("#b-rec-empresa").click();
    await hasta(() => $("#f-rec-empresa")); const fr = $("#f-rec-empresa");
    fr.codigo.value = ${JSON.stringify(recAbies)}; fr.contrasena.value = "hafsa-1234"; fr.pwEmpresa.value = "empresa-1234"; fr.repetir.value = "empresa-1234";
    fr.requestSubmit();
    // Con una sola app, entra directa en ella
    await hasta(() => location.hash === "#app/agora", 30000);
    const apps = window.SweetSuite.apps().map((a) => a.id).join();
    location.hash = "#app/solvento"; await espera(500);
    return apps === "agora" && location.hash === "#inicio" && !marco("solvento") && (await window.SweetSuite.sesion("solvento")) === null;`));
  await prueba("Hafsa recibe acceso: lo ve, pero se abre solo cuando Alberto le da la llave", async () => {
    await editarAbies(`marcar(await hasta(() => f.querySelector('.acc-rep[data-app="solvento"][value="hafsa"]')), true);`);
    await E.abrir(URL_SUITE);
    const antes = await E.js(`${entrarAbies("hafsa", "hafsa-1234")}
      const ve = window.SweetSuite.apps().some((a) => a.id === "solvento");
      location.hash = "#app/solvento";
      await hasta(() => !$("#dialogo").hidden && $("#dialogo").textContent.includes("aún no se abre"));
      $('#dialogo [data-r="ok"]').click();
      const r = [ve, !marco("solvento"), (await window.SweetSuite.sesion("solvento")) === null];
      if (r.some((x) => !x)) throw new Error("antes: " + r.join());
      return true;`);
    await E.abrir(URL_SUITE);
    await E.js(`${entrarAbies("alberto", "prueba-1234")} return true;`);   // al entrar, Alberto se la entrega
    await E.abrir(URL_SUITE);
    return antes && E.js(`${entrarAbies("hafsa", "hafsa-1234")}
      location.hash = "#app/solvento";
      const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.SolventoDB.state.doc && (w.SolventoDB.state.doc.registro || []).length && w; }, 40000);
      return true;`);
  });
  await prueba("quitarle el acceso rota la llave: lo nuevo ya no lo abre", async () => {
    const vieja = await E.js(`return (await window.SweetSuite.sesion("solvento")).secreto;`);
    await editarAbies(`marcar(f.querySelector('.acc-rep[data-app="solvento"][value="hafsa"]'), false);`);
    await E.abrir(URL_SUITE);
    return E.js(`${entrarAbies("alberto", "prueba-1234")}
      const s = await window.SweetSuite.sesion("solvento");
      const ll = JSON.parse(localStorage.getItem("sweetsuite_llavero_abies"));
      const actual = ll.llaves.solvento.slice().sort((a, b) => b.version - a.version)[0];
      return s.secreto !== ${JSON.stringify(vieja)} && s.anteriores.includes(${JSON.stringify(vieja)}) && !actual.para.hafsa;`);
  });

  // ── El dinero de Agora, a Solvento (TESORERIA.md, fase 3) ──
  await prueba("Tesorería lleva el dinero de Agora a Solvento, que lo trae sin repetir y se lo dice a Agora", () => E.js(`
    location.hash = "#app/agora";
    const A = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
    const datos = A.WA.Sesion.datos;
    const p = await datos.guardar("proyectos", { nombre: "Huerto escolar", tipo: "subvencion", importeConcedido: 300000, presupuesto: {}, fechaInicio: "2026-01-01" });
    await datos.guardar("movimientos", { fecha: "2026-03-01", cuentaId: "banco", tipo: "gasto", importe: 4500, categoriaId: "material", proyectoId: p.id, concepto: "Semillas" });
    await datos.guardar("facturas", { tipo: "recibida", estado: "emitida", numero: "V-7", fecha: "2026-02-27", tercero: { nombre: "Vivero" },
      lineas: [{ concepto: "Semillas", cantidad: 1, precio: 4500, tratamiento: "exento", tipoIva: 0 }], categoriaId: "material" });
    await A.WA.Sesion.esperar();
    A.location.hash = "#/ajustes/seguridad";
    const b = await hasta(() => A.document.getElementById("a-solvento"));
    b.click();
    await hasta(() => A.document.querySelector('[data-valor="aceptar"]')); A.document.querySelector('[data-valor="aceptar"]').click();
    // Se abre Solvento con lo que va a traer
    await hasta(() => location.hash === "#app/solvento");
    const S = await hasta(() => { const w = marco("solvento"); const m = w && w.document.getElementById("form-modal");
      return m && m.style.display === "flex" && m.textContent.includes("Traer de Agora") && w; }, 40000);
    S.document.getElementById("ff-form").requestSubmit();
    const doc = await hasta(() => { const d = S.SolventoDB.state.doc; return (d.subvenciones || []).some((s) => s.nombre === "Huerto escolar") && d; }, 20000);
    const mov = doc.movimientos.find((m) => m.origen === "agora" && m.detalle === "Semillas");
    const ok = mov && mov.centro === "Subvenciones > Huerto escolar" && doc.facturas.some((f) => f.numero === "V-7") && doc.config.entidad.nombre;
    // Agora se apunta que ya se llevó
    const apuntado = await hasta(async () => ((await datos.leer("config")).dineroEnSolvento || {}).fecha, 20000);
    // Otra vez: nada nuevo
    location.hash = "#app/agora"; await espera(300);
    A.location.hash = "#/ajustes/seguridad";
    (await hasta(() => A.document.getElementById("a-solvento"))).click();
    await hasta(() => A.document.querySelector('[data-valor="aceptar"]')); A.document.querySelector('[data-valor="aceptar"]').click();
    await hasta(() => { const m = S.document.getElementById("form-modal"); return location.hash === "#app/solvento" && m.style.display === "flex" && m.textContent.includes("Nada nuevo"); }, 20000);
    S.document.getElementById("ff-form").requestSubmit();
    const n = S.SolventoDB.state.doc.movimientos.filter((m) => m.origen === "agora").length;
    return ok && !!apuntado && n === doc.movimientos.filter((m) => m.origen === "agora").length;`));

  await prueba("cobrar una cuota en Agora apunta su ingreso en Solvento, y deshacer el pago lo quita", () => E.js(`
    location.hash = "#app/agora";
    const A = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
    const S = marco("solvento");
    const datos = A.WA.Sesion.datos;
    const q = await datos.guardar("cuotas", { socioId: "", socioNumero: 9, socioNombre: "Lola Prueba", concepto: "Cuota 2026", periodo: "anual-2026",
      importe: 2500, estado: "pendiente", pago: null, historial: [] });
    await datos.guardar("cuotas", A.WA.Cuotas.registrarPago(q, { fecha: "2026-10-30", forma: "Bizum", cuentaId: "banco", referencia: "" }));
    const id = "agora-cuota:" + q.id;
    const m = await hasta(() => S.SolventoDB.state.doc.movimientos.find((x) => x.id === id), 30000);
    const huella = await hasta(async () => ((await datos.leer("config")).cobrosEnSolvento || {}).huella, 20000);
    const bien = m.tipo === "Ingreso" && m.importe === "25.00" && m.tipo_ingreso === "Cuotas de socios" && m.fecha === "30/10/2026";
    // Deshacer el pago: el ingreso sale de Solvento
    await datos.guardar("cuotas", A.WA.Cuotas.deshacerPago(await datos.obtener("cuotas", q.id)));
    await hasta(() => !S.SolventoDB.state.doc.movimientos.some((x) => x.id === id), 30000);
    const otra = await hasta(async () => { const h = ((await datos.leer("config")).cobrosEnSolvento || {}).huella; return h && h !== huella && h; }, 20000);
    return bien && !!otra;`));

  await prueba("…también con Solvento cerrado: SweetSuite lo abre por detrás para apuntarlo", async () => {
    await E.abrir(URL_SUITE);
    return E.js(`${entrarAbies("alberto", "prueba-1234")}
      location.hash = "#app/agora";
      const A = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
      const sinSolvento = !marco("solvento");
      const datos = A.WA.Sesion.datos;
      const q = await datos.guardar("cuotas", { socioId: "", socioNumero: 10, socioNombre: "Paco Prueba", concepto: "Cuota 2026", periodo: "anual-2026",
        importe: 1800, estado: "pendiente", pago: null, historial: [] });
      await datos.guardar("cuotas", A.WA.Cuotas.registrarPago(q, { fecha: "2026-10-31", forma: "Efectivo", cuentaId: "caja", referencia: "" }));
      const S = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.SolventoDB.state.doc &&
        w.SolventoDB.state.doc.movimientos.some((x) => x.id === "agora-cuota:" + q.id) && w; }, 40000);
      return sinSolvento && location.hash === "#app/agora" && !$("#marco-solvento").classList.contains("activo");`);
  });
  await prueba("Solvento de ABIES enseña lo traído de Agora: facturas, IVA, subvenciones y cuentas del ejercicio", () => E.js(`
    location.hash = "#app/solvento";
    const S = await hasta(() => { const w = marco("solvento"); return w && w.SolventoDB && w.SolventoDB.state.doc && w; }, 40000);
    const PAGS = ["facturas", "iva", "subvenciones", "ejercicio"], pag = (id) => S.document.getElementById("v2-page-" + id);
    const menu = PAGS.every((id) => S.document.querySelector('.sn-item[data-page="' + id + '"]'));
    S.v2Tab("facturas"); S.v2FacturasTipo("recibida");
    const fac = await hasta(() => pag("facturas").textContent.includes("V-7"));
    S.v2Tab("iva");
    const iva = await hasta(() => pag("iva").textContent.includes("IVA"));
    S.v2Tab("subvenciones");
    const sub = await hasta(() => pag("subvenciones").textContent.includes("Huerto escolar"));
    S.v2Tab("ejercicio"); S.v2EjAnio(2026);
    const ej = await hasta(() => pag("ejercicio").textContent.includes("Cuotas"));
    const raro = PAGS.filter((id) => /NaN|undefined/.test(pag(id).textContent));
    if (raro.length) throw new Error("sale NaN o undefined en " + raro.join());
    location.hash = "#app/agora";
    return menu && fac && iva && sub && ej;`));

  // ── Agora, solo socios (TESORERIA.md, fase 5) ──
  await prueba("con el dinero en Solvento, Agora no enseña Tesorería ni Facturas, y Tesorería no admite socios", () => E.js(`
    const A = marco("agora"), doc = A.document;
    A.location.hash = "#/inicio";
    await hasta(() => doc.querySelector('nav a[href="#/socios"]') && !doc.querySelector('nav a[href="#/tesoreria"]'));
    const menu = ["tesoreria", "facturas", "iva", "proyectos"].every((id) => !doc.querySelector('nav a[href="#/' + id + '"]'));
    A.location.hash = "#/tesoreria";
    const aviso = await hasta(() => doc.querySelector("h1") && doc.querySelector("h1").textContent === "Ahora está en Solvento");
    A.location.hash = "#/socios/admisiones";
    const lectura = await hasta(() => doc.getElementById("a-nueva") && doc.querySelector(".franja-lectura"));
    await A.WA.Nube.subir();
    return menu && !!aviso && !!lectura;`));
  await prueba("…y Secretaría admite una solicitud: da de alta al socio", async () => {
    await editarAbies(`f.querySelector('select[name="cargo-hafsa"]').value = "Secretaría";`);
    await E.abrir(URL_SUITE);
    return E.js(`${entrarAbies("hafsa", "hafsa-1234")}
      location.hash = "#app/agora";
      const A = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
      const doc = A.document, d = A.WA.Sesion.datos;
      await A.WA.Nube.sincronizar({ forzar: true });
      A.location.hash = "#/socios/admisiones";
      (await hasta(() => doc.getElementById("a-nueva") && !doc.querySelector(".franja-lectura") && doc.getElementById("a-nueva"))).click();
      const fs = await hasta(() => doc.querySelector("dialog[open] form"));
      fs.elements.nombre.value = "Irene"; fs.elements.apellidos.value = "Prueba Admitida"; fs.elements.email.value = "irene@ejemplo.org";
      doc.querySelector('dialog[open] [data-valor="enviar"]').click();
      const fila = await hasta(() => [...doc.querySelectorAll("#a-lista tbody tr")].find((tr) => tr.textContent.includes("Irene")));
      const pendiente = fila.textContent.includes("Pendiente") && doc.querySelector(".pestanas .contador");
      const antes = (await d.listar("socios")).length;
      fila.querySelector('[data-accion="admitir"]').click();
      (await hasta(() => doc.querySelector('dialog[open] [data-valor="enviar"]'))).click();
      // Si ya se emitieron las cuotas del año, pregunta por la suya: ahora no
      await hasta(() => { const c = doc.querySelector("dialog[open]"); if (c && c.textContent.includes("Cuota del periodo actual")) c.querySelector('[data-valor="cancelar"]').click();
        return A.location.hash.startsWith("#/socios/ficha/"); }, 20000);
      const socios = await d.listar("socios"), nuevo = socios.find((x) => x.nombre === "Irene");
      const sol = (await d.listar("solicitudes")).find((x) => x.nombre === "Irene");
      const sinDinero = !doc.querySelector('nav a[href="#/tesoreria"]');
      return !!pendiente && sinDinero && socios.length === antes + 1 && nuevo.email === "irene@ejemplo.org" &&
        sol.estado === "admitida" && sol.socioId === nuevo.id && A.location.hash === "#/socios/ficha/" + nuevo.id;`);
  });
  // Como quedará ABIES: Alberto en Tesorería y Nhara (aquí Hafsa) en Vicetesorería, los dos con Solvento
  await prueba("Vicetesorería, con acceso a Solvento: recibe la llave y su cuota cobrada sale en Solvento al pegar su token", async () => {
    await editarAbies(`f.querySelector('select[name="cargo-hafsa"]').value = "Vicetesorería";
      marcar(await hasta(() => f.querySelector('.acc-rep[data-app="solvento"][value="hafsa"]')), true);`);
    await E.abrir(URL_SUITE);
    await E.js(`${entrarAbies("alberto", "prueba-1234")} return true;`);   // al entrar, Alberto le da la llave
    await E.abrir(URL_SUITE);
    return E.js(`${entrarAbies("hafsa", "hafsa-1234")}
      location.hash = "#app/agora";
      const A = await hasta(() => { const w = marco("agora"); return w && w.WA && w.WA.Sesion && w.WA.Sesion.modo === "abierta" && w; }, 40000);
      const datos = A.WA.Sesion.datos;
      await A.WA.Nube.sincronizar({ forzar: true });
      const puede = A.WA.Sesion.puedeEditar("cuotas") && A.WA.Cobros.puedeCobrar(await datos.leer("config"));
      const q = await datos.guardar("cuotas", { socioId: "", socioNumero: 11, socioNombre: "Rosa Prueba", concepto: "Cuota 2026", periodo: "anual-2026",
        importe: 3000, estado: "pendiente", pago: null, historial: [] });
      await datos.guardar("cuotas", A.WA.Cuotas.registrarPago(q, { fecha: "2026-11-02", forma: "Bizum", cuentaId: "banco", referencia: "" }));
      // Aún no ha pegado su token de Solvento: Solvento la deja esperando y Agora lo dice
      const id = "agora-cuota:" + q.id;
      await hasta(() => A.document.getElementById("avisos").textContent.includes("cuando pegues tu token de Solvento"), 30000);
      const S = marco("solvento"), esta = () => S.SolventoDB.state.doc.movimientos.some((x) => x.id === id);
      const antes = esta();
      // Lo pega: se apunta, junto con lo de Alberto (la lista entera)
      location.hash = "#app/solvento";
      S.document.getElementById("sync-token").value = "dev"; S.document.getElementById("sync-save-token").click();
      await hasta(esta, 30000);
      await hasta(async () => ((await datos.leer("config")).cobrosEnSolvento || {}).huella === (await A.WA.Cobros.estado(), A.WA.Traspaso.huella(A.WA.Traspaso.cobros({
        config: await datos.leer("config"), movimientos: await datos.listar("movimientos"), cuotas: await datos.listar("cuotas"),
        actividades: await datos.listar("actividades"), proyectos: await datos.listar("proyectos") }))), 20000);
      const todas = S.SolventoDB.state.doc.movimientos.filter((x) => String(x.id).startsWith("agora-cuota:")).length;
      return puede && !antes && todas >= 2;`);
  });
  await prueba("…y quien no es Admin no ve la Administración, y abre el Solvento que le ha dado", async () => {
    await AdM.abrir(URL_SUITE);
    return AdM.js(`
      await entrar("lucia", "lucia-1234");
      await hasta(() => $("#b-nueva")); $("#b-nueva").click();
      await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "lucia-1234"; c.requestSubmit();
      await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
      await hasta(() => location.hash === "#inicio" || marco("ironrack"), 20000);
      const sinAdmin = !document.querySelector("[data-adm]") && !window.SweetSuite.apps().some((a) => a.id === "admin");
      // Solvento la abre aunque no esté en su perfil.json: su archivo sale de la cuenta
      location.hash = "#app/solvento";
      const W = await hasta(() => { const w = marco("solvento"); return w && w.SolventoPerfil && w.SolventoPerfil.actual().usuario === "lucia" && w; }, 30000);
      await espera(500);
      const a = W.SolventoPerfil.actual().almacen;
      return sinAdmin && a.path === "lucia-solvento.enc" && a.repo === "solvento-data-dev" && a.privado === true &&
        !W.document.body.textContent.includes("no tiene Solvento");`);
  });

  // ── Ironrack: preparar el entreno ──
  const Ir = await dispositivo();
  await Ir.abrir(URL_SUITE);
  await prueba("Ironrack: se prepara sin reloj; al empezar, el descanso de cada ejercicio sale arriba con lo que toca", () => Ir.js(`
    await entrar("olmo", "olmo-12345");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "olmo-12345"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const W = await hasta(() => { const w = marco("ironrack"); return w && w.IR && w.IR.almacen && w.IR.almacen.S.doc && w; }, 30000), d = W.document, Al = W.IR.almacen;
    W.location.hash = "#entrenar"; await espera(300);
    (await hasta(() => d.querySelector('[data-a="empezarVacio"]'))).click();
    await hasta(() => d.querySelector('[data-a="comenzar"]'));
    const sinReloj = !d.querySelector("[data-reloj]") && Al.S.doc.actual.preparando && !Al.S.doc.actual.inicio && d.querySelector('[data-a="comenzar"]').disabled;
    d.querySelector('[data-a="anadirEj"]').click();
    (await hasta(() => d.querySelector('.fila-ej[data-id="press-banca"]'))).click();
    d.querySelector('.fila-ej[data-id="dominadas"]').click();
    d.querySelector('[data-a="_anadirElegidos"]').click();
    await hasta(() => Al.S.doc.actual.ejercicios.length === 2 && d.querySelector("#hoja").hidden);
    d.querySelector('[data-a="seriesPrep"][data-i="0"][data-d="-1"]').click();
    const sel = d.querySelector('[data-cambio="descansoPrep"][data-i="0"]'); sel.value = "120"; sel.dispatchEvent(new Event("change", { bubbles: true }));
    const r = d.querySelector('[data-on="repsPrep"][data-i="0"]'); r.value = "6"; r.dispatchEvent(new Event("input", { bubbles: true }));
    d.querySelector('[data-a="comenzar"]').click();
    await hasta(() => d.querySelector("[data-reloj]") && d.querySelector(".serie.toca"));
    const a = Al.S.doc.actual, banca = a.ejercicios[0];
    const preparado = !a.preparando && a.inicio > 0 && banca.series.length === 2 && banca.descanso === 120 && banca.series.every((x) => x.obj.reps === 6);
    d.querySelector('.serie.toca input.kg').value = "60"; d.querySelector('.serie.toca input.kg').dispatchEvent(new Event("input", { bubbles: true }));
    d.querySelector(".serie.toca .ok").click();
    const bar = await hasta(() => { const x = d.querySelector("#descanso:not([hidden])"); return x && x.textContent.includes("Serie 2 de 2") && x; });
    const t = JSON.parse(localStorage.getItem("sweetsuite_ironrack_descanso"));
    const ok = preparado && sinReloj && Math.abs(t.total - 120000) < 10 && bar.textContent.includes("Press de banca") && bar.textContent.includes("60 kg × 6") && d.querySelector(".serie.toca") && d.querySelector(".sesion-cab #descanso");
    // Terminar: se guarda con su descanso, que la próxima vez se propone solo
    W.IR.descanso.parar();
    d.querySelector('[data-a="terminar"]').click(); (await hasta(() => d.querySelector('[data-a="_guardarSesion"]'))).click();
    await hasta(() => !Al.S.doc.actual);
    return ok && Al.S.doc.sesiones[0].ejercicios[0].descanso === 120 && W.IR.entrenar.descansoDe("press-banca") === 120;`));

  await prueba("Ironrack: un isométrico se cuenta en segundos con ▶, el peso corporal lleva lastre y los propios eligen su tipo", () => Ir.js(`
    const W = marco("ironrack"), d = W.document, Al = W.IR.almacen;
    W.location.hash = "#entrenar"; await espera(300);
    (await hasta(() => d.querySelector('[data-a="empezarVacio"]'))).click();
    await hasta(() => d.querySelector('[data-a="comenzar"]'));
    d.querySelector('[data-a="anadirEj"]').click();
    (await hasta(() => d.querySelector('.chip[data-g="Calistenia"]'))).click();
    await hasta(() => d.querySelector('.fila-ej[data-id="plancha"]') && !d.querySelector('.fila-ej[data-id="press-banca"]'));
    d.querySelector('.fila-ej[data-id="plancha"]').click(); d.querySelector('.fila-ej[data-id="dominadas"]').click();
    d.querySelector('[data-a="_anadirElegidos"]').click();
    await hasta(() => Al.S.doc.actual.ejercicios.length === 2 && d.querySelector("#hoja").hidden);
    const etiquetas = [...d.querySelectorAll(".campo > span")].map((x) => x.textContent).join();
    d.querySelector('[data-a="comenzar"]').click();
    (await hasta(() => d.querySelector('[data-a="cronoSerie"]'))).click();
    await hasta(() => d.querySelector(".crono-tiempo")); await espera(1300);
    d.querySelector('[data-a="pararCrono"]').click();
    await hasta(() => Al.S.doc.actual.ejercicios[0].series[0].hecha);
    const plancha = Al.S.doc.actual.ejercicios[0].series[0];
    const dom = Al.S.doc.actual.ejercicios[1], caja = d.querySelector("#ej-" + dom.uid + " input.kg");
    caja.value = "7,5"; caja.dispatchEvent(new Event("input", { bubbles: true }));
    const reps = d.querySelector("#ej-" + dom.uid + " input.reps"); reps.value = "6"; reps.dispatchEvent(new Event("input", { bubbles: true }));
    d.querySelector("#ej-" + dom.uid + " .ok").click();
    await hasta(() => dom.series[0].hecha);
    W.IR.descanso.parar();
    d.querySelector('[data-a="terminar"]').click(); (await hasta(() => d.querySelector('[data-a="_guardarSesion"]'))).click();
    await hasta(() => !Al.S.doc.actual); W.IR.ui.cerrarHoja();
    const ses = Al.S.doc.sesiones[0], [p, x] = ses.ejercicios;
    // Un ejercicio propio, isométrico
    W.location.hash = "#ejercicios"; (await hasta(() => d.querySelector('[data-a="nuevoEj"]'))).click();
    const f = await hasta(() => d.querySelector("#f-ej")); f.nombre.value = "Pino libre"; f.tipo.value = "iso"; f.requestSubmit();
    await hasta(() => Al.S.doc.ejercicios.length === 1);
    (await hasta(() => d.querySelector('.chip[data-g="Tuyos"]'))).click();
    await hasta(() => d.querySelector("#lista-bib").textContent.includes("Pino libre"));
    return etiquetas.includes("Segundos") && etiquetas.includes("Reps") && plancha.seg >= 1 && plancha.reps == null &&
      p.series[0].seg >= 1 && x.series[0].kg === 7.5 && x.series[0].reps === 6 && W.IR.bib.tipo(Al.S.doc.ejercicios[0].id) === "iso" &&
      W.IR.analisis.records("dominadas").lastreMax.kg === 7.5 && W.IR.analisis.records("plancha").segMax.v === p.series[0].seg;`));

  await prueba("Ironrack: el agua se suma vaso a vaso, se pregunta la de ayer una vez y el calendario enseña fuerza y agua", () => Ir.js(`
    const W = marco("ironrack"), d = W.document, Al = W.IR.almacen, U = W.IR.u, hoy = U.dia(), ayer = U.masDias(hoy, -1);
    W.location.hash = "#entrenar"; await espera(300);
    (await hasta(() => d.querySelector('[data-a="aguaMas"][data-ml="500"]'))).click();
    (await hasta(() => d.querySelector('[data-a="aguaMas"][data-ml="250"]'))).click();
    (await hasta(() => d.querySelector('[data-a="aguaMas"][data-ml="250"]'))).click();
    await hasta(() => W.IR.agua.total(hoy) === 1000);
    d.querySelector('[data-a="aguaQuitar"]').click();
    await hasta(() => W.IR.agua.total(hoy) === 750);
    // La pregunta de ayer: la cuenta tiene que venir de antes
    Al.cambiar((x) => { x.creado = Date.now() - 864e5 * 5; }, { render: false });
    localStorage.removeItem("sweetsuite_ironrack_agua_preguntado_" + Al.S.usuario);
    W.IR.agua.preguntar();
    (await hasta(() => d.querySelector('[data-a="_aguaAyer"][data-ml="1500"]'))).click();
    await hasta(() => W.IR.agua.total(ayer) === 1500 && d.querySelector("#hoja").hidden);
    W.IR.agua.preguntar(); await espera(300);
    const noRepite = d.querySelector("#hoja").hidden;
    W.location.hash = "#historial";
    const celda = await hasta(() => d.querySelector('.cal-dia[data-d="' + hoy + '"]'));
    const fuerza = !!celda.querySelector(".m-fuerza"), agua = !!celda.querySelector(".cal-agua");
    const ayerCelda = d.querySelector('.cal-dia[data-d="' + ayer + '"]');
    if (ayerCelda) ayerCelda.click();
    return noRepite && fuerza && agua && (!ayerCelda || (await hasta(() => d.querySelector("#vista").textContent.includes("1,5 L"))));`));

  await prueba("Ironrack: el cardio se importa de un GPX con su mapa de OpenStreetMap, se apunta a mano y sale en el calendario", () => Ir.js(`
    const W = marco("ironrack"), d = W.document, Al = W.IR.almacen;
    // Un GPX pequeño: 2,1 km hacia el este, un punto cada 21 m y cada 6 s
    const t0 = Date.now() - 3 * 3600e3;
    const pts = Array.from({ length: 101 }, (_, i) => '<trkpt lat="40.4153" lon="' + (-3.6845 + i * 21 / 84750).toFixed(7) + '"><ele>' + (650 + i / 5) + '</ele><time>' + new Date(t0 + i * 6000).toISOString() + '</time></trkpt>').join("");
    const gpx = '<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Prueba</name><type>running</type><trkseg>' + pts + '</trkseg></trk></gpx>';
    W.location.hash = "#cardio"; await espera(300);
    const c = await W.IR.cardio.importar(gpx);
    const img = await hasta(() => d.querySelector(".mapa-teselas img"));
    const bienGpx = c.tipo === "correr" && c.nombre === "Prueba" && Math.abs(c.distancia - 2100) < 40 && c.duracion === 600 && c.parciales.length === 2 && c.sube >= 15 &&
      img.src.indexOf("https://tile.openstreetmap.org/") === 0 && img.src.endsWith(".png") && d.querySelector(".mapa-credito") && d.querySelector(".ruta-linea");
    // Otra vez el mismo: avisa y no lo repite
    W.IR.cardio.importar(gpx); (await hasta(() => d.querySelector('[data-a="_no"]'))).click(); await espera(300);
    const sinRepetir = Al.S.doc.cardio.length === 1;
    // A mano
    W.location.hash = "#cardio"; (await hasta(() => d.querySelector('[data-a="cardioNuevo"]'))).click();
    const f = await hasta(() => d.querySelector("#f-cardio"));
    // Hoy a las 0:00 (lo que propone, «hace una hora», entre las 0:00 y la 1:00 cae en ayer)
    f.tipo.value = "bici"; f.cuando.value = W.IR.u.dia() + "T00:00"; f.duracion.value = "1:00:00"; f.distancia.value = "30"; f.requestSubmit();
    await hasta(() => Al.S.doc.cardio.length === 2);
    const bici = Al.S.doc.cardio.find((x) => x.tipo === "bici");
    W.location.hash = "#cardio/" + bici.id; await hasta(() => d.querySelector("#vista").textContent.includes("30,0 km/h"));
    W.location.hash = "#historial";
    const celda = await hasta(() => d.querySelector('.cal-dia[data-d="' + W.IR.u.dia() + '"] .m-cardio'));
    return bienGpx && sinRepetir && bici.duracion === 3600 && bici.distancia === 30000 && !!celda;`));

  // ── Taberna ──
  const Tb = await dispositivo();
  await Tb.abrir(URL_SUITE);
  await prueba("Taberna: se crea la partida con su tienda, se compra con oro, se tira el dado y se mueve una ficha en el mapa", () => Tb.js(`
    await entrar("nora", "nora-12345");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "nora-12345"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const W = await hasta(() => { const w = marco("taberna"); return w && w.TB && w.TB.almacen && w.TB.almacen.S.doc && w; }, 30000), d = W.document, Al = W.TB.almacen;
    const f = await hasta(() => d.querySelector("#f-partida-nueva")); f.nombre.value = "Prueba"; f.requestSubmit();
    await hasta(() => W.location.hash === "#personajes");
    const tienda = Al.S.doc.objetos.length;
    d.querySelector('[data-a="nuevoPersonaje"]').click(); const g = await hasta(() => d.querySelector("#f-pj"));
    g.nombre.value = "Aria"; g.vidaMax.value = "8"; g.oro.value = "20"; g.requestSubmit(); await hasta(() => Al.S.doc.personajes.length === 1);
    W.location.hash = "#tienda";
    const espada = Al.S.doc.objetos.find((o) => o.nombre === "Espada");
    (await hasta(() => d.querySelector('[data-a="comprar"][data-id="' + espada.id + '"]'))).click();
    (await hasta(() => d.querySelector('[data-a="_menu"]'))).click();
    const aria = await hasta(() => { const p = Al.S.doc.personajes[0]; return p.oro === 5 && p; });
    W.location.hash = "#dados";
    (await hasta(() => d.querySelector('[data-a="quienTira"][data-id="' + aria.id + '"]'))).click();
    (await hasta(() => d.querySelector('[data-a="difTira"][data-id="dificil"]'))).click();
    (await hasta(() => d.querySelector('[data-a="tirar"]'))).click();
    const t = await hasta(() => Al.S.doc.tiradas[0]);
    const dado = t.dado >= 1 && t.dado <= 6 && t.bono === 1 && t.total === t.dado + 1 && t.umbral === 5 && t.exito === (t.total >= 5) && t.nombre === "Aria";
    // Un mapa con Aria, y arrastrarla dos casillas
    W.location.hash = "#mapa"; (await hasta(() => d.querySelector('[data-a="nuevoMapa"]'))).click();
    const fm = await hasta(() => d.querySelector("#f-mapa")); fm.nombre.value = "Sala"; fm.base.value = "s"; fm.requestSubmit();
    const m = await hasta(() => Al.S.doc.mapas[0]);
    Al.cambiarItem("mapas", m.id, (y) => { y.fichas = [{ id: "f1", personaje: aria.id, x: 2, y: 2 }]; });
    (await hasta(() => d.querySelector('[data-a="herramienta"][data-h="mover"]'))).click();
    const ficha = await hasta(() => d.querySelector('[data-ficha="f1"] circle')), svg = d.querySelector(".mapa-svg"), r = svg.getBoundingClientRect(), k = r.width / (m.ancho * 32), q = ficha.getBoundingClientRect();
    ficha.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: q.x + q.width / 2, clientY: q.y + q.height / 2, pointerId: 1 }));
    const marco2 = d.querySelector("#mapa-marco"), px = r.x + 4.5 * 32 * k, py = r.y + 2.5 * 32 * k;
    marco2.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: px, clientY: py, pointerId: 1 })); await espera(80);
    marco2.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: px, clientY: py, pointerId: 1 }));
    await hasta(() => Al.S.doc.mapas[0].fichas[0].x === 4);
    return tienda === 7 && dado && aria.objetos.length === 1 && Al.S.doc.mapas[0].fichas[0].y === 2;`));

  await prueba("Taberna: en la mesa se juega una sesión con un combate (iniciativa, ataque, botín) y queda en el diario", () => Tb.js(`
    const W = marco("taberna"), d = W.document, Al = W.TB.almacen, K = W.TB.combate;
    W.location.hash = "#mesa"; (await hasta(() => d.querySelector('[data-a="empezarSesion"]'))).click();
    await hasta(() => W.TB.cronica.abierta(Al.S.doc, W.TB.partida.actual().id));
    // Un combate contra un goblin del bestiario
    (await hasta(() => d.querySelector('[data-a="empezarCombate"]'))).click();
    const f = await hasta(() => d.querySelector("#f-combate")), gob = Al.S.doc.bestiario.find((b) => b.nombre === "Goblin");
    f["b-" + gob.id].value = "1"; f.requestSubmit();
    const p = await hasta(() => W.TB.partida.actual().combate && W.TB.partida.actual());
    const goblin = Al.S.doc.personajes.find((x) => x.nombre === "Goblin 1");
    const enMapa = Al.S.doc.mapas[0].fichas.some((x) => x.personaje === goblin.id);
    // Ataca quien tenga el turno
    (await hasta(() => d.querySelector('[data-a="atacar"]'))).click(); (await hasta(() => d.querySelector('[data-a="_menu"]'))).click();
    const ataque = await hasta(() => Al.S.doc.tiradas.find((t) => t.tipo === "ataque"));
    // El goblin cae a golpe de «−»: victoria, y su oro va a Aria
    const oroAntes = Al.S.doc.personajes.find((x) => x.nombre === "Aria").oro;
    for (let i = 0; i < 4; i++) { const b = d.querySelector('[data-a="vida"][data-id="' + goblin.id + '"][data-d="-1"]'); if (b) b.click(); await espera(60); }
    await hasta(() => K.situacion(Al.S.doc, W.TB.partida.actual()) === "victoria");
    d.querySelector('[data-a="terminarCombate"]').click(); const ff = await hasta(() => d.querySelector("#f-fin")); ff.requestSubmit();
    await hasta(() => !W.TB.partida.actual().combate);
    const aria = Al.S.doc.personajes.find((x) => x.nombre === "Aria"), sinGoblin = !Al.S.doc.personajes.some((x) => x.id === goblin.id);
    // Se termina la sesión con una nota: el diario la enseña con su resumen
    d.querySelector('[data-a="terminarSesion"]').click(); const fs = await hasta(() => d.querySelector("#f-ses"));
    fs.texto.value = "Aria limpia la sala"; fs.requestSubmit();
    W.location.hash = "#diario"; const ses = await hasta(() => d.querySelector(".sesion-diario"));
    const txt = ses.textContent;
    return enMapa && ataque.objetivo && (ataque.quien === goblin.id || ataque.objetivo === goblin.id) && aria.oro === oroAntes + 2 && sinGoblin &&
      txt.includes("Sesión 1") && txt.includes("Aria limpia la sala") && txt.includes("Derrotados: Goblin 1") && txt.includes("Empieza el combate");`));

  await prueba("Taberna: la pantalla de los jugadores, en otra ventana, ve la mesa sin secretos, la tirada en grande y se queda en espera al bloquear", async () => {
    // La tele: otra pestaña del mismo navegador (el mismo perfil que la Mesa)
    const { targetId } = await cdp("Target.createTarget", { url: URL_SUITE + "apps/taberna/jugadores.html", browserContextId: Tb.ctx });
    const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
    await cdp("Runtime.enable", {}, sessionId);
    const tv = async (codigo) => {
      const r = await cdp("Runtime.evaluate", { expression: `(async () => { ${AYUDA}\n${codigo}\n})()`, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      return r.result.value;
    };
    await hastaQue(() => tv(`return document.readyState === "complete" && !!window.TB && !!window.TB.efectos`).catch(() => false), 20000, "que cargue la pantalla");
    // Aria se esconde: ni en la lista ni en el mapa de la tele
    const conectada = await Tb.js(`
      const W = marco("taberna"), d = W.document, Al = W.TB.almacen;
      W.location.hash = "#mesa";
      const aria = Al.S.doc.personajes.find((x) => x.nombre === "Aria");
      Al.cambiar((dd) => { const p = dd.personajes.find((x) => x.id === aria.id); W.TB.cronica.ponerEstado(dd, p, "escondido", true, Date.now()); });
      await hasta(() => W.TB.pantalla.conectada());
      return (await hasta(() => { const b = d.querySelector(".btn-pantalla.conectada"); return b && b.textContent.trim(); })) === "Pantalla conectada";`);
    const oculta = await tv(`
      await hasta(() => $("#espera").hidden && $("#tv-cab").textContent.includes("Prueba"));
      return !$("#tv-lista").textContent.includes("Aria") && !$("#tv-mapa").textContent.includes("Aria") && !document.querySelectorAll("#tv-mapa .ficha-mapa").length && !!$("#tv-mapa .mapa-svg");`);
    // Vuelve a la vista: sale en la tele; una tirada se ve en grande allí
    await Tb.js(`
      const W = marco("taberna"), Al = W.TB.almacen, aria = Al.S.doc.personajes.find((x) => x.nombre === "Aria");
      Al.cambiar((dd) => { const p = dd.personajes.find((x) => x.id === aria.id); W.TB.cronica.ponerEstado(dd, p, "escondido", false, Date.now()); });
      await espera(300);
      W.TB.pantalla.alTirar({ tipo: "tirada", dado: 6, total: 6, exito: null, critico: true, nombre: "Aria", motivo: "Abrir la puerta" });
      W.TB.efectos.ocultar(); return 1;`);
    const vista = await tv(`
      await hasta(() => $("#tv-lista").textContent.includes("Aria") && document.querySelectorAll("#tv-mapa .ficha-mapa").length === 1);
      const e = await hasta(() => { const x = $(".efecto.revelado"); return x && x.textContent.includes("¡Un 6!") && x; });
      return e.textContent.includes("Aria · Abrir la puerta") && e.classList.contains("critico") && $("#tv-ultima").textContent.includes("¡Un 6!");`);
    // Bloquear la app: la tele se queda en espera
    const espera2 = await Tb.js(`marco("taberna").TB.pantallaAdios(); return 1;`).then(() => tv(`return !!(await hasta(() => !$("#espera").hidden, 5000));`));
    await cdp("Target.closeTarget", { targetId });
    if (!(conectada && oculta && vista && espera2)) throw new Error("conectada " + conectada + ", oculta " + oculta + ", vista " + vista + ", espera " + espera2);
    return true;
  });

  await prueba("Taberna: en la Mesa, la puerta se abre al tocarla y se descubre la otra sala; el área dice a quién pilla", () => Tb.js(`
    const W = marco("taberna"), d = W.document, Al = W.TB.almacen;
    W.location.hash = "#mapa"; (await hasta(() => d.querySelector('[data-a="nuevoMapa"]'))).click();
    const fm = await hasta(() => d.querySelector("#f-mapa")); fm.nombre.value = "Dos salas"; fm.ancho.value = "12"; fm.alto.value = "7"; fm.base.value = "s"; fm.requestSubmit();
    const m = await hasta(() => Al.S.doc.mapas.find((x) => x.nombre === "Dos salas"));
    const aria = Al.S.doc.personajes.find((x) => x.nombre === "Aria");
    const celdas = ["mmmmmmmmmmmm", "mssssmsssssm", "mssssmsssssm", "msssspsssssm", "mssssmsssssm", "mssssmsssssm", "mmmmmmmmmmmm"].join("");
    Al.cambiarItem("mapas", m.id, (y) => { y.celdas = celdas; y.niebla = "1".repeat(84); y.fichas = [{ id: "fa", personaje: aria.id, x: 2, y: 3 }]; });
    W.location.hash = "#mesa";
    const explorada = (x, y) => Al.S.doc.mapas.find((k) => k.id === m.id).niebla[y * 12 + x] === "0";
    await hasta(() => d.querySelector("#mapa-marco .mapa-svg") && explorada(3, 3));
    const antes = !explorada(8, 3);
    const toca = (x, y, tipo) => { const svg = d.querySelector("#mapa-marco .mapa-svg"), r = svg.getBoundingClientRect(), k = r.width / (12 * 32);
      const px = r.x + (x + 0.5) * 32 * k, py = r.y + (y + 0.5) * 32 * k;
      (tipo === "pointerdown" ? svg : d.querySelector("#mapa-marco")).dispatchEvent(new PointerEvent(tipo, { bubbles: true, clientX: px, clientY: py, pointerId: 1 })); };
    toca(5, 3, "pointerdown"); toca(5, 3, "pointerup");
    await hasta(() => explorada(8, 3) && Al.S.doc.mapas.find((k) => k.id === m.id).celdas[3 * 12 + 5] === "o");
    const tapada = !explorada(7, 1);
    // Un círculo alrededor de Aria
    d.querySelector('[data-a="herrMesa"][data-h="area"]').click();
    await hasta(() => d.querySelector('[data-a="formaArea"]'));
    toca(2, 3, "pointerdown"); toca(3, 3, "pointermove"); await espera(100); toca(3, 3, "pointerup");
    const panel = await hasta(() => d.querySelector(".panel-area"));
    const texto = panel.textContent;
    d.querySelector('[data-a="quitarArea"]').click(); d.querySelector('[data-a="herrMesa"][data-h="mover"]').click();
    return antes && tapada && texto.includes("Círculo de radio 1") && texto.includes("Pilla a Aria");`));

  let Jug = null;       // el móvil del jugador, que luego vuelve
  await prueba("Taberna: el máster invita con un enlace; el jugador pone su nombre, se hace un personaje, lo aceptan, ve su ficha y la mesa, tira su dado, pide en la tienda y se escribe con el máster", async () => {
    const enlace = await Tb.js(`
      const W = marco("taberna"), d = W.document, Al = W.TB.almacen;
      W.location.hash = "#mesa";
      (await hasta(() => d.querySelector('.barra-sesion [data-a="invitar"]'))).click();
      (await hasta(() => d.querySelector('[data-a="crearInvitacion"]'))).click();
      await hasta(() => d.querySelector(".estado-invitacion.ok"), 20000);
      return d.querySelector("#enlace-invitacion").value;`);
    if (!/\/apps\/taberna\/unirse\.html#s=[0-9a-f]{16}&k=[\w-]{22}$/.test(enlace)) throw new Error("enlace " + enlace);
    const J = Jug = await dispositivo({ movil: true });
    await cdp("Page.navigate", { url: enlace }, J.sesion);
    const pedido = await J.js(`
      const f = await hasta(() => $("#f-nombre"), 30000); f.nombre.value = "Lucía"; f.requestSubmit();
      const g = await hasta(() => $("#f-pj")); g.nombre.value = "Brisa"; g.notas.value = "Ladrona"; g.requestSubmit();
      await hasta(() => /Esperando a que el máster/.test($("#pantalla").textContent), 15000); return true;`);
    const aceptado = await Tb.js(`
      const W = marco("taberna"), d = W.document, Al = W.TB.almacen;
      W.TB.ui.cerrarHoja();
      const part = await hasta(() => Al.S.doc.partidas.find((p) => (p.solicitudes || []).length), 15000);
      const s = part.solicitudes[0];
      W.location.hash = "#personajes";
      (await hasta(() => d.querySelector('[data-a="aceptarJugador"]'))).click();
      const p = await hasta(() => Al.S.doc.personajes.find((x) => x.nombre === "Brisa"));
      return s.nombreReal === "Lucía" && !("secreto" in s) && p.jugador.nombre === "Lucía" && p.tipo === "pj" && !(Al.S.doc.partidas.find((x) => x.id === part.id).solicitudes || []).length;`);
    const dentro = await J.js(`
      await hasta(() => !$("#app").hidden && $("#mi-ficha b"), 15000);
      await hasta(() => $("#mesa-lista li") && $("#mapa-jugador svg"), 15000);
      const ficha = $("#mi-ficha b").textContent === "Brisa" && $("#mi-ficha .barra-vida b").textContent === "6 / 6";
      $('[data-a="dif"][data-id="facil"]').click(); $("#motivo").value = "Trepar"; $("#b-tirar").click();
      await hasta(() => /Brisa · Trepar/.test($("#ultima").textContent), 10000);
      return ficha;`);
    const tirada = await Tb.js(`const Al = marco("taberna").TB.almacen, t = Al.S.doc.tiradas[Al.S.doc.tiradas.length - 1];
      const bri = Al.S.doc.personajes.find((x) => x.nombre === "Brisa"); Al.cambiarItem("personajes", bri.id, (y) => { y.vida = 3; });
      return t.nombre === "Brisa" && t.motivo === "Trepar" && t.dificultad === "facil";`);
    const alDia = await J.js(`return !!(await hasta(() => $("#mi-ficha .barra-vida b").textContent === "3 / 6", 10000));`);
    // Pide en la tienda y escribe al máster; el máster le vende y le contesta a solas
    const pide = await J.js(`
      const b = await hasta(() => !$("#mi-tienda").hidden && $('#mi-tienda [data-a="pedir"]:not([disabled])'), 10000); b.click();
      await hasta(() => $('#mi-tienda [data-a="anular"]'), 10000);
      const f = $("#f-escribir"); f.texto.value = "¿Hay trampas?"; f.requestSubmit(); return true;`);
    const vende = await Tb.js(`
      const W = marco("taberna"), d = W.document, Al = W.TB.almacen, part = () => W.TB.partida.actual();
      await hasta(() => (part().pedidos || []).length && (part().secretos || []).some((x) => x.de === "jugador"), 10000);
      W.location.hash = "#mesa";
      (await hasta(() => d.querySelector('.piden-jugadores [data-a="venderPedido"]'))).click();
      const bri = Al.S.doc.personajes.find((x) => x.nombre === "Brisa");
      W.TB.mesa.hojaPersonaje(bri.id); (await hasta(() => d.querySelector('#hoja [data-a="abrirSecretos"]'))).click();
      const f = await hasta(() => d.querySelector("#f-secreto")); f.texto.value = "Ninguna que veas"; f.requestSubmit();
      await hasta(() => (part().secretos || []).length === 2); W.TB.ui.cerrarHoja();
      return (bri.objetos || []).length === 1 && !(part().pedidos || []).length && part().secretos.every((x) => x.leido);`);
    const contesta = await J.js(`return !!(await hasta(() => /Ninguna que veas/.test($("#mis-secretos").textContent) && $("#mi-ficha .objetos"), 10000));`);
    // Al volver (otra vez el enlace), se le reconoce sin preguntar nada
    await cdp("Page.reload", {}, J.sesion);
    const vuelve = await J.js(`await hasta(() => !$("#app").hidden && $("#mi-ficha b"), 30000); return !$("#f-nombre") && !$("#f-pj");`);
    // Bloquear: el jugador se queda esperando
    const fuera = await Tb.js(`marco("taberna").TB.invitar.cerrar(); return 1;`).then(() => J.js(`return !!(await hasta(() => /cerrado|no está|Reconectando/.test($("#estado-conexion").textContent), 10000));`));
    // Y la invitación se apaga
    await Tb.js(`const W = marco("taberna"), Al = W.TB.almacen; Al.cambiarItem("partidas", W.TB.partida.actual().id, (p) => { p.invitacion = null; }); return 1;`);
    if (!(pedido && aceptado && dentro && tirada && alDia && pide && vende && contesta && vuelve && fuera)) throw new Error(JSON.stringify({ pedido, aceptado, dentro, tirada, alDia, pide, vende, contesta, vuelve, fuera }));
    return true;
  });

  // Una página que pierde mensajes a propósito en su primera conexión:
  //   hola   no le llega el saludo del máster (sí lo demás)
  //   tarde  el canal avisa de que está abierto cuando ya han llegado mensajes
  //   todo   no le llega nada: tiene que volver a conectar ella
  const perder = (modo) => `(() => {
    const modo = "${modo}", P = RTCDataChannel.prototype, crear = RTCPeerConnection.prototype.createDataChannel, n = new WeakMap();
    const m = Object.getOwnPropertyDescriptor(P, "onmessage"), o = Object.getOwnPropertyDescriptor(P, "onopen");
    window.__canales = 0;
    RTCPeerConnection.prototype.createDataChannel = function (...a) { const c = crear.apply(this, a); n.set(c, ++window.__canales); return c; };
    const fuera = (c, d) => n.get(c) === 1 && (modo === "todo" || (modo === "hola" && String(d).includes('"t":"hola"')));
    Object.defineProperty(P, "onmessage", { configurable: true, get() { return m.get.call(this); }, set(f) { m.set.call(this, f && ((ev) => { if (!fuera(this, ev.data)) f.call(this, ev); })); } });
    Object.defineProperty(P, "onopen", { configurable: true, get() { return o.get.call(this); }, set(f) { o.set.call(this, f && ((ev) => { if (modo === "tarde" && n.get(this) === 1) setTimeout(() => f.call(this, ev), 700); else f.call(this, ev); })); } });
  })();`;
  await prueba("Taberna: si se pierde el saludo del máster, el jugador entra igual (nuevo o de vuelta)", async () => {
    const enlace = await Tb.js(`
      const W = marco("taberna"), d = W.document;
      W.location.hash = "#mesa"; W.TB.app.render(true);
      (await hasta(() => d.querySelector('.barra-sesion [data-a="invitar"]'))).click();
      (await hasta(() => d.querySelector('[data-a="crearInvitacion"]'))).click();
      await hasta(() => d.querySelector(".estado-invitacion.ok"), 20000);
      const url = d.querySelector("#enlace-invitacion").value; W.TB.ui.cerrarHoja(); return url;`);
    // El máster repinta la app de vez en cuando, como al jugar
    const mover = () => Tb.js(`const W = marco("taberna"); for (let i = 0; i < 16; i++) { W.TB.app.render(); await espera(500); } return 1;`);
    const sale = {};
    for (const [modo, canales] of [["tarde", 1], ["hola", 1], ["todo", 2]]) {
      const N = await dispositivo({ movil: true });
      await cdp("Page.enable", {}, N.sesion);
      await cdp("Page.addScriptToEvaluateOnNewDocument", { source: perder(modo) }, N.sesion);
      await cdp("Page.navigate", { url: enlace }, N.sesion);
      const [, r] = await Promise.all([modo === "hola" ? mover() : 1, N.js(`try { await hasta(() => $("#f-nombre"), 25000); return window.__canales; } catch (e) { return "atascado: " + $("#pantalla").textContent.trim().slice(0, 60); }`)]);
      if (r !== canales) sale["nuevo, " + modo] = r;
      await cdp("Target.disposeBrowserContext", { browserContextId: N.ctx });
    }
    // Quien ya jugaba vuelve a su ficha, sin que le pregunten nada
    await cdp("Page.enable", {}, Jug.sesion);
    await cdp("Page.addScriptToEvaluateOnNewDocument", { source: perder("hola") }, Jug.sesion);
    await cdp("Page.navigate", { url: "about:blank" }, Jug.sesion);
    await cdp("Page.navigate", { url: enlace }, Jug.sesion);
    const [, v] = await Promise.all([mover(), Jug.js(`let pregunta = false; const ojo = setInterval(() => { if ($("#f-nombre") || $("#f-pj")) pregunta = true; }, 30);
      try { await hasta(() => !$("#app").hidden && $("#mi-ficha b"), 25000); clearInterval(ojo); return pregunta ? "le pregunta" : window.__canales; } catch (e) { return "atascado: " + $("#pantalla").textContent.trim().slice(0, 60); }`)]);
    if (v !== 1) sale["de vuelta"] = v;
    await Tb.js(`const W = marco("taberna"), Al = W.TB.almacen; Al.cambiarItem("partidas", W.TB.partida.actual().id, (p) => { p.invitacion = null; }); return 1;`);
    if (Object.keys(sale).length) throw new Error(JSON.stringify(sale));
    return true;
  });

  // ── Polilingo ──
  const Po = await dispositivo();
  await Po.abrir(URL_SUITE);
  await prueba("Polilingo: se elige idioma, se hace una lección entera fallando dos veces y queda para mañana", () => Po.js(`
    await entrar("lola", "lola-12345");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "lola-12345"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const W = await hasta(() => { const w = marco("polilingo"); return w && w.PL && w.PL.almacen && w.PL.almacen.S.doc && w; }, 30000), d = W.document, Al = W.PL.almacen, Q = (s) => d.querySelector(s);
    (await hasta(() => Q('[data-a="ponIdioma"][data-id="ja"]'))).click();
    (await hasta(() => Q("a.sigue"))).click();
    await hasta(() => Q(".ejercicio"));
    const P = () => W.PL.practica.estado(); let fallos = 0, vueltas = 0;
    while (!P().fin) {
      if (++vueltas > 60) throw new Error("no acaba");
      const p = P().pasos[P().i];
      if (p.tipo === "presenta") { Q("#seguir").click(); continue; }
      if (p.ops) { const mal = fallos < 2 && !p.otra; if (mal) fallos++; Q('[data-a="elegir"][data-i="' + p.ops.findIndex((o) => (mal ? o !== p.x : o === p.x)) + '"]').click(); if (P().res.ok === mal) throw new Error("corrige al revés"); }
      else if (p.tipo === "escribe") { const i = Q("#f-escribe").r; i.value = p.x.lectura; i.dispatchEvent(new W.Event("input", { bubbles: true })); Q("#f-escribe").requestSubmit(); if (!P().res.ok) throw new Error("no acepta " + p.x.lectura); }
      else if (p.tipo === "parejas") p.xs.forEach((x) => { Q('[data-lado="es"][data-k="' + x.id + '"]').click(); Q('[data-lado="ext"][data-k="' + x.id + '"]').click(); });
      Q("#seguir").click();
    }
    const D = Al.S.doc, man = W.PL.u.masDias(W.PL.u.dia(), 1);
    return D.palabras.length === 5 && D.palabras.every((p) => p.nivel === 1 && p.toca === man) && D.lecciones[0].id === "ja:saludos:0" && P().fin.bien === P().fin.total - 2 && D.sesiones.length === 1 && /Lección terminada/.test(d.body.textContent);`));
  await prueba("Polilingo: el progreso se sube cifrado con el token, y al día siguiente toca repasar", async () => {
    const r = await Po.js(`
      const W = marco("polilingo"), Al = W.PL.almacen, d = W.document;
      W.location.hash = "#ajustes/sincronizacion"; (await hasta(() => d.querySelector('[data-a="ajToken"]'))).click();
      const f = await hasta(() => d.querySelector("#f-token")); f.token.value = "token-de-prueba"; f.requestSubmit();
      await hasta(() => Al.S.estado === "ok" && !Al.pendiente(), 20000);
      Al.cambiar((x) => x.palabras.forEach((p) => { p.toca = W.PL.u.dia(); p.mod = Date.now(); }));
      W.location.hash = "#repasar"; await hasta(() => /5\\s*te tocan hoy/.test(d.querySelector("#vista").textContent));
      const aviso = [...d.querySelectorAll('[data-tab="repasar"] i')].every((i) => i.textContent === "5" && !i.hidden);
      const enc = await (await fetch("/__dev/api/repos/dev/polilingo-data-dev/contents/lola-polilingo.enc", { headers: { Authorization: "Bearer token-de-prueba" } })).json();
      return aviso && atob(enc.content.replace(/\\s/g, ""));`);
    const b = JSON.parse(r);
    return !!b.salt && !/saludos|palabras/.test(r);
  });

  // ── Raíces ──
  const Rz = await dispositivo();
  await Rz.abrir(URL_SUITE);
  await prueba("Raíces: se empieza por uno mismo y, en el árbol en modo Editar, se añade la madre con sus botones", () => Rz.js(`
    await entrar("rosa", "rosa-12345");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "rosa-12345"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const W = await hasta(() => { const w = marco("raices"); return w && w.RZ && w.RZ.almacen && w.RZ.almacen.S.doc && w; }, 30000), d = W.document, Al = W.RZ.almacen, Q = (s) => d.querySelector(s);
    const rellenar = async (datos) => {
      const f = await hasta(() => Q("#hoja:not([hidden]) form"));
      for (const [k, v] of Object.entries(datos)) { const i = f.querySelector('[name="' + k + '"]' + (k === "sexo" ? '[value="' + v + '"]' : "")); if (k === "sexo") i.checked = true; else { i.value = v; i.dispatchEvent(new W.Event("input", { bubbles: true })); } }
      f.requestSubmit(); await hasta(() => Q("#hoja").hidden);
    };
    (await hasta(() => Q('[data-a="nuevaPersona"][data-yo="1"]'))).click();
    await rellenar({ nombre: "Rosa", apellidos: "Prieto Gil", sexo: "m", nac_fecha: "12 de marzo de 1990" });
    const yo = Al.S.doc.personas[0];
    W.location.hash = "#arbol/" + yo.id;
    // En la vista previa no hay botones de editar; en Editar salen alrededor de la persona elegida
    await hasta(() => Q("#arbol-caja .medallon.foco"));
    const previa = !Q("#arbol-caja .editor") && Q("#arbol-caja .medallon.foco").dataset.a === "verFicha";
    (await hasta(() => Q('[data-a="modoArbol"][data-v="editar"]'))).click();
    (await hasta(() => Q('#arbol-caja .editor [data-a="anadirPariente"][data-rel="madre"]'))).click();
    const ap = (await hasta(() => Q('#hoja form [name="apellidos"]'))).value;
    await rellenar({ nombre: "Pilar", apellidos: "Gil Sanz", nac_fecha: "hacia 1960" });
    const madre = Al.S.doc.personas.find((p) => p.nombre === "Pilar");
    await hasta(() => d.querySelectorAll("#arbol-caja .medallon").length === 2);
    // Sigue en Editar; al tocar a la madre, el lápiz es el suyo
    Q('#arbol-caja .medallon[data-id="' + madre.id + '"]').click();
    const lapiz = await hasta(() => Q('#arbol-caja .editor [data-a="editarPersona"][data-id="' + madre.id + '"]'));
    const sinMadre = !Q('#arbol-caja .editor [data-rel="madre"]') || Q('#arbol-caja .editor [data-rel="madre"]').dataset.de === madre.id;
    return previa && !!lapiz && sinMadre && Q("#arbol-caja").classList.contains("editando") &&
      Al.S.doc.ajustes.yo === yo.id && yo.nacimiento.fecha === "1990-03-12" && madre.sexo === "m" && madre.nacimiento.fecha === "~1960" && ap === "Gil" &&
      W.RZ.modelo.parentesco(Al.S.doc, yo.id, madre.id) === "Tu madre" && /Tú/.test(Q("#arbol-caja .medallon.foco").textContent);`));
  await prueba("Raíces: se importa un GEDCOM, el árbol sale entero y fijo (también a pantalla completa), y las fotos y los documentos suben cifrados", async () => {
    const r = await Rz.js(`
      const W = marco("raices"), Al = W.RZ.almacen, d = W.document, Q = (s) => d.querySelector(s);
      const ged = new W.File([${JSON.stringify(readFileSync(join(RAIZ, "tools/pruebas/ejemplo-raices.ged"), "utf8"))}], "familia.ged", { type: "text/plain" });
      const va = W.RZ.acc.importarGedcom({ files: [ged], value: "x" });
      (await hasta(() => Q('#hoja:not([hidden]) [data-a="_si"]'))).click(); await va;
      const cv = d.createElement("canvas"); cv.width = cv.height = 200; cv.getContext("2d").fillRect(20, 20, 80, 80);
      const png = await new Promise((ok) => cv.toBlob(ok, "image/png"));
      const foto = await W.RZ.adjuntos.anadir(new W.File([png], "cara.png", { type: "image/png" }), { foto: true });
      const lucia = Al.S.doc.personas.find((p) => p.nombre === "Lucía");
      Al.cambiar((x) => { x.personas.find((p) => p.id === lucia.id).foto = foto.id; });
      W.location.hash = "#ajustes/sincronizacion"; (await hasta(() => Q('[data-a="ajToken"]'))).click();
      const f = await hasta(() => Q("#f-token")); f.token.value = "token-de-prueba"; f.requestSubmit();
      await hasta(() => Al.S.estado === "ok" && !Al.pendiente() && !W.RZ.adjuntos.hayPendientes(), 30000);
      const api = (r) => fetch("/__dev/api/repos/dev/raices-data-dev/contents/" + r, { headers: { Authorization: "Bearer token-de-prueba" } }).then((x) => x.json());
      const doc = atob((await api("rosa-raices.enc")).content.replace(/\\s/g, "")), img = atob((await api("adjuntos/rosa/" + foto.id + ".enc")).content.replace(/\\s/g, ""));
      W.location.hash = "#arbol/" + lucia.id; await hasta(() => d.querySelectorAll("#arbol-caja .medallon").length === Al.S.doc.personas.length);
      // Al tocar a otra persona, el árbol no cambia: solo se marca y la vista va hasta ella
      const sitio = () => [...d.querySelectorAll("#arbol-caja .medallon")].map((b) => b.dataset.id + "@" + b.style.left + "," + b.style.top).sort().join("|");
      // (la prueba de antes lo dejó en Editar: se vuelve a la vista previa)
      Q('[data-a="modoArbol"][data-v="ver"]').click();
      await hasta(() => !Q("#arbol-caja.editando") && d.querySelectorAll("#arbol-caja .medallon").length === Al.S.doc.personas.length);
      const antes = sitio(), juan = Al.S.doc.personas.find((p) => p.nombre === "Juan");
      Q('#arbol-caja .medallon[data-id="' + juan.id + '"]').click();
      await hasta(() => Q("#arbol-caja .medallon.foco") && Q("#arbol-caja .medallon.foco").dataset.id === juan.id);
      const fijo = sitio() === antes && d.querySelectorAll("#arbol-caja .medallon").length === Al.S.doc.personas.length;
      // La pantalla completa: el recuadro ocupa toda la ventana, con todos dentro, y Esc la cierra
      const alto = Q("#arbol-caja").clientHeight;
      Q('[data-a="pantallaArbol"]').click();
      await hasta(() => Q(".arbol-marco.completo") && Q("#arbol-caja").clientHeight === W.innerHeight && d.querySelectorAll("#arbol-caja .medallon").length === Al.S.doc.personas.length);
      // …sin la barra lateral, y con Vista previa / Editar dentro, sin salir de ella
      if (W.getComputedStyle(Q(".lateral")).display !== "none") throw new Error("la barra lateral sale en pantalla completa");
      Q('.arbol-modo-completo [data-v="editar"]').click();
      await hasta(() => Q(".arbol-marco.completo") && Q('.arbol-modo-completo [data-v="editar"].activo') && Q("#arbol-caja .medallon.editable, #arbol-caja .ed-mas, #arbol-caja [data-a^='ed']"));
      Q('.arbol-modo-completo [data-v="ver"]').click();
      await hasta(() => Q(".arbol-marco.completo") && Q('.arbol-modo-completo [data-v="ver"].activo'));
      d.dispatchEvent(new W.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await hasta(() => !Q(".arbol-marco.completo") && Q("#arbol-caja").clientHeight === alto);
      const completa = true;
      return JSON.stringify({ n: Al.S.doc.personas.length, foto: foto.tipo, doc, img, fijo, completa });`);
    const o = JSON.parse(r), doc = JSON.parse(o.doc), img = JSON.parse(o.img);
    return o.fijo && o.completa && o.n === 16 && o.foto === "image/jpeg" && !!doc.salt && !!img.salt && !/Lucía|Martín|personas/.test(o.doc) && !/JFIF/.test(o.img);
  });

  // ── Ecom: una tienda de dos (una empresa con dos representantes) ──
  const Ea = await dispositivo(), Eb = await dispositivo({ movil: true });
  await Ea.abrir(URL_SUITE);
  const entrarTienda = (rep, pw) => `
    $('[data-modo="empresa"]').click();
    await hasta(() => $("#f-empresa")); let f = $("#f-empresa"); f.empresa.value = "tienda"; f.contrasena.value = "tienda-1234"; f.requestSubmit();
    await hasta(() => $("#f-rep")); f = $("#f-rep"); f.usuario.value = "${rep}"; f.contrasena.value = "${pw}"; f.requestSubmit();`;
  await prueba("Ecom: Alberto crea la tienda, le apunta una tarea a Hafsa con el formulario y sube cifrado", () => Ea.js(`
    ${entrarTienda("alberto", "prueba-1234")}
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "tienda-1234"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000);
    localStorage.setItem("pruebas_rec_tienda", $("#codigo-rec").textContent);
    $("#c-guardada").click(); $("#b-seguir").click();
    // Con una sola app, entra directa en ella
    const W = await hasta(() => { const w = marco("ecom"); return w && w.EC && w.EC.almacen && w.EC.almacen.S.doc && w; }, 30000), d = W.document, Al = W.EC.almacen, Q = (s) => d.querySelector(s);
    W.location.hash = "#tareas";
    (await hasta(() => Q('.cabeza [data-a="nuevo"][data-col="tareas"]'))).click();
    const fo = await hasta(() => Q("#hoja:not([hidden]) #f-ec"));
    fo.titulo.value = "Pedir muestras del humidificador"; fo.querySelector('[name="quien"][value="hafsa"]').checked = true; fo.fecha.value = W.EC.u.dia();
    fo.requestSubmit(); await hasta(() => Q("#hoja").hidden);
    const t = Al.S.doc.tareas[0];
    W.location.hash = "#ajustes/sincronizacion"; (await hasta(() => Q('[data-a="ajToken"]'))).click();
    const ft = await hasta(() => Q("#f-token")); ft.token.value = "token-de-prueba"; ft.requestSubmit();
    await hasta(() => Al.S.estado === "ok" && !Al.pendiente(), 30000);
    await sinDialogo();
    const r = await fetch("/__dev/api/repos/dev/ecom-data-dev/contents/tienda-ecom.enc", { headers: { Authorization: "Bearer token-de-prueba" } });
    const txt = atob((await r.json()).content.replace(/\\s/g, ""));
    W.location.hash = "#inicio"; await hasta(() => /Lo de Hafsa/.test(d.body.textContent));
    return t.quien === "hafsa" && t.por === "alberto" && !!JSON.parse(txt).salt && !/humidificador|Hafsa|tareas/i.test(txt)
      && /Pedir muestras/.test(d.querySelector(".dos-col").textContent) && $("#nombre-usuario").textContent === "Tienda de prueba · Alberto";`));
  const recTienda = await Ea.js(`return localStorage.getItem("pruebas_rec_tienda");`);
  await prueba("Ecom: Hafsa entra desde su móvil, ve la tarea de Alberto y lo que apunta le llega a él", async () => {
    await Eb.abrir(URL_SUITE);
    const deHafsa = await Eb.js(`
      // La primera vez en su móvil: «la tienda ya usa SweetSuite en otro dispositivo»,
      // y al pegar su token, la clave de recuperación de la tienda la deja entrar
      ${entrarTienda("hafsa", "hafsa-1234")}
      await hasta(() => $("#b-yalauso")); $("#b-yalauso").click();
      const W = await hasta(() => { const w = marco("ecom"); return w && w.EC && w.EC.almacen && w.EC.almacen.S.doc && w; }, 30000), Al = W.EC.almacen;
      const va = Al.cambiarToken("token-de-prueba");
      const fc = await hasta(() => !$("#dialogo").hidden && $("#f-clave"), 30000);
      fc.clave.value = ${JSON.stringify(recTienda)}; fc.requestSubmit();
      await va; await sinDialogo();
      await hasta(() => Al.S.doc.tareas.some((t) => t.titulo === "Pedir muestras del humidificador"), 30000);
      // Lo suyo, en su inicio: «Lo tuyo esta semana»
      W.location.hash = "#inicio"; await hasta(() => /Lo tuyo esta semana/.test(W.document.body.textContent));
      const mio = /Pedir muestras/.test(W.document.querySelector(".col-inicio").textContent);
      // Apunta un pedido y lo marca hecho
      Al.anadir("pedidos", { fecha: W.EC.u.dia(), precio: 29.95, coste: 12.3, comision: 1.12, cantidad: 1, estado: "pendiente", numero: "#1001" });
      W.EC.acc.marcarTarea({ dataset: { id: Al.S.doc.tareas[0].id }, checked: true });
      await Al.subirAhora();
      await hasta(() => Al.S.estado === "ok" && !Al.pendiente(), 30000);
      return mio && Al.S.yo.usuario === "hafsa";`);
    const deAlberto = await Ea.js(`
      const W = marco("ecom"), Al = W.EC.almacen;
      await Al.sincronizar({ forzar: true });
      await hasta(() => Al.S.doc.pedidos.length === 1, 30000);
      const t = Al.S.doc.tareas[0], p = Al.S.doc.pedidos[0];
      return t.estado === "hecha" && t.cambio === "hafsa" && t.por === "alberto" && p.por === "hafsa" && W.EC.modelo.periodo(Al.S.doc, "", "").pedidos === 1;`);
    return deHafsa && deAlberto;
  });

  // ── Una app que no guarda datos (Friki) ──
  const Sd = await dispositivo();
  await Sd.abrir(URL_SUITE);
  await prueba("una app sin datos (Friki) se abre sin token, y no se le pide ni token ni repositorio", () => Sd.js(`
    await entrar("vega", "vega-12345");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "vega-12345"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const tarjeta = await hasta(() => $('.app-tarjeta[data-app="friki"]'));
    const estado = await hasta(() => $('[data-estado-app="friki"]').textContent);
    tarjeta.click();
    const F = await hasta(() => { const w = marco("friki"); return w && w.FK && w.FK.S && w.FK.S.usuario && w; }, 30000);
    location.hash = "#inicio"; await hasta(() => $("#marcos").classList.contains("oculto"));
    // Ni token ni repositorio por ninguna parte (los de Taberna, sí)
    location.hash = "#cuenta/acerca"; await hasta(() => /taberna-data-dev/.test($("#vista").textContent));
    const acerca = $("#vista").textContent;
    location.hash = "#cuenta/seguridad"; await hasta(() => /Token de Taberna/.test($("#vista").textContent));
    return estado === "No guarda datos" && !/friki-data/i.test(acerca) && !/Token de Friki/.test($("#vista").textContent);`));

  await prueba("la lanzadera busca entre tus apps (Friki sin datos), y ⌘K abre el cambiador también desde dentro de una app", () => Sd.js(`
    // El buscador del inicio: «fri» deja solo Friki, y Enter la abre
    location.hash = "#inicio";
    const t = await hasta(() => $("#lz-texto")); t.value = "fri"; t.dispatchEvent(new Event("input"));
    const vistas = [...document.querySelectorAll(".lz-apps .app-tarjeta")].filter((b) => !b.hidden).map((b) => b.dataset.app).join();
    t.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await hasta(() => location.hash === "#app/friki" && !$("#marcos").classList.contains("oculto") && marco("friki").FK);
    // ⌘K dentro de Friki: el cambiador, con Friki marcada
    const F = marco("friki");
    F.document.dispatchEvent(new F.KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }));
    const d = await hasta(() => !$("#dialogo").hidden && $("#dialogo").classList.contains("cambiador") && $("#dialogo"));
    const marcada = d.querySelector('[aria-current="true"]').textContent.trim();
    // «tab» y Enter: a Taberna
    const c = d.querySelector("#cz-texto"); c.value = "tab"; c.dispatchEvent(new Event("input"));
    const quedan = [...d.querySelectorAll(".cz-item")].filter((b) => !b.hidden).length;
    c.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await hasta(() => location.hash === "#app/taberna" && $("#dialogo").hidden);
    location.hash = "#inicio"; await hasta(() => $("#marcos").classList.contains("oculto"));
    return vistas === "friki" && marcada === "Friki" && quedan === 1;`));

  // ── Friki ──
  // Las wikis se sustituyen por respuestas fijas: la prueba no depende de
  // internet, y la ficha trae HTML con trampas (scripts, onerror, javascript:)
  const Fk = await dispositivo();
  await Fk.abrir(URL_SUITE);
  await prueba("Friki: busca «Lobezno» como Wolverine, la ficha sale limpia y en una desambiguación salen las versiones", () => Fk.js(`
    await entrar("tony", "tony-12345");
    await hasta(() => $("#b-nueva")); $("#b-nueva").click();
    await hasta(() => $("#f-crear")); const c = $("#f-crear"); c.repetir.value = "tony-12345"; c.requestSubmit();
    await hasta(() => $("#c-guardada"), 30000); $("#c-guardada").click(); $("#b-seguir").click();
    const W = await hasta(() => { const w = marco("friki"); return w && w.FK && w.FK.S && w.FK.S.usuario && w; }, 30000), d = W.document;
    const IMG = "https://static.wikia.nocookie.net/marveldatabase/images/a/ab/Logan.jpg/revision/latest?cb=1";
    const MALO = '<div class="mw-parser-output"><aside class="portable-infobox"><figure class="pi-item pi-image"><img src="' + IMG + '"></figure>'
      + '<div class="pi-item pi-data" data-source="CurrentAlias"><h3 class="pi-data-label">Current Alias</h3><div class="pi-data-value">Wolverine</div></div>'
      + '<div class="pi-item pi-data" data-source="RealName"><h3 class="pi-data-label">Real Name</h3><div class="pi-data-value">James Howlett</div></div></aside>'
      + '<p>Logan is a <b>mutant</b>.<script>window.__malo = 1<' + '/script></p><h2>Trivia</h2><ul><li>Friend of <a href="/wiki/Jean_Grey_(Earth-616)">Jean Grey</a>'
      + '<img src="x" onerror="window.__malo = 2"></li><li onclick="window.__malo = 3">Likes <a href="javascript:window.__malo = 4">beer</a> and <a href="https://malo.example/x">this</a>.</li></ul>'
      + '<h2>Links</h2><ul><li><a href="https://en.wikipedia.org/wiki/Wolverine_(character)">James Howlett on Wikipedia</a></li></ul></div>';
    const DESAMB = '<div class="mw-parser-output"><p>Batman is the protector of <a href="/wiki/Gotham_City">Gotham City</a>.</p><ul>'
      + '<li><a href="/wiki/Bruce_Wayne_(New_Earth)">Bruce Wayne</a>, of <a href="/wiki/Robin">Robin</a> fame</li><li><a href="/wiki/Dick_Grayson_(Prime_Earth)">Dick Grayson</a></li>'
      + '<li><a href="/wiki/Batman/Gallery">Gallery</a></li></ul></div>';
    const pedidas = new Set();
    const respuesta = (url) => {
      const u = new URL(url), p = Object.fromEntries(u.searchParams);
      pedidas.add(u.host);
      if (u.host === "es.wikipedia.org" && p.generator === "search" && p.gsrsearch === "Lobezno")
        return { query: { pages: [{ title: "Lobezno", index: 1, extract: "Lobezno es un superhéroe de Marvel Comics.", langlinks: [{ title: "Wolverine (character)" }] }] } };
      if (u.host === "en.wikipedia.org") return { query: { pages: [{ title: p.titles, langlinks: [{ title: "Lobezno" }] }] } };
      if (u.host === "es.wikipedia.org") return { query: { pages: [{ title: "Lobezno", extract: "Lobezno (en inglés Wolverine) es un personaje de Marvel." }] } };
      if (p.action === "parse" && p.page === "James Howlett (Earth-616)") return { parse: { title: p.page, text: MALO, categories: [] } };
      if (p.action === "parse" && p.page === "Batman") return { parse: { title: p.page, text: DESAMB, categories: [{ category: "Disambiguation_Pages" }] } };
      if (p.prop === "pageimages" && p.titles) return { query: { pages: p.titles.split("|").map((t) => ({ title: t, thumbnail: { source: IMG } })) } };
      if (p.prop === "pageimages|info" && p.titles) return { query: { pages: [{ title: p.titles, missing: true }] } };
      if (u.host === "marvel.fandom.com" && p.gsrsearch === "Wolverine") return { query: { pages: [{ title: "Wolverine", index: 1 }, { title: "James Howlett (Earth-10005)", index: 2 }] } };
      if (u.host === "marvel.fandom.com" && p.gsrsearch === "Wolverine Earth-616") return { query: { pages: [{ title: "James Howlett (Earth-616)", index: 1, length: 900000, thumbnail: { source: IMG } }] } };
      return {};
    };
    W.fetch = async (url) => ({ ok: true, status: 200, json: async () => respuesta(url) });
    W.FK.fuentes._cache.clear();
    // Buscar con el nombre de aquí
    W.location.hash = "#buscar/Lobezno";
    await hasta(() => d.querySelector("#resultados .resultado"), 10000);
    const pista = d.querySelector(".pista").textContent, primeros = [...d.querySelectorAll("#resultados .resultado b")].slice(0, 3).map((b) => b.textContent).join(",");
    // La ficha, sin nada de lo malo
    W.location.hash = "#ficha/marvel/" + encodeURIComponent("James Howlett (Earth-616)");
    await hasta(() => d.querySelector("#ficha .frikadas") && d.querySelector(".castellano"), 10000);
    await espera(300);
    const f = d.querySelector("#ficha");
    const limpia = W.__malo === undefined && !f.querySelector("script, [onerror], [onclick], a[href^='javascript']") && !/malo\\.example/.test(f.innerHTML)
      && [...f.querySelectorAll("img")].every((i) => i.src.startsWith("https://static.wikia.nocookie.net/"))
      && [...f.querySelectorAll("a")].every((a) => /^(#|https:\\/\\/(marvel\\.fandom\\.com|es\\.wikipedia\\.org)\\/)/.test(a.getAttribute("href")));
    const interno = !!f.querySelector('.frikadas a[href^="#ficha/marvel/Jean%20Grey"]');
    const datos = [...f.querySelectorAll(".datos dt")].map((x) => x.textContent).join(",");
    const castellano = d.querySelector(".castellano").textContent.includes("en inglés Wolverine");
    // Una desambiguación: solo las versiones, con su foto
    W.location.hash = "#ficha/dc/Batman";
    await hasta(() => d.querySelectorAll("#ficha .resultado img").length === 2, 10000);
    const versiones = [...d.querySelectorAll("#ficha .resultado b")].map((b) => b.textContent).join(",");
    const vistas = d.querySelector('[data-tab="vistas"] i').textContent;
    const hosts = [...pedidas].every((h) => ["marvel.fandom.com", "dc.fandom.com", "es.wikipedia.org", "en.wikipedia.org", "www.wikidex.net",
      "james-camerons-avatar.fandom.com", "harrypotter.fandom.com", "lotr.fandom.com", "esdla.fandom.com", "starwars.fandom.com"].includes(h));
    const csp = /connect-src https:\\/\\/marvel\\.fandom\\.com/.test(d.querySelector('meta[http-equiv="Content-Security-Policy"]').content);
    const r = { pista: /Wolverine/.test(pista), primeros, limpia, interno, datos, castellano, versiones, vistas, hosts, csp };
    const bien = r.pista && primeros === "Wolverine,James Howlett,James Howlett" && limpia && interno && /Alias actual/.test(datos) && castellano
      && versiones === "Bruce Wayne,Dick Grayson" && vistas === "2" && hosts && csp;
    if (!bien) throw new Error(JSON.stringify(r));
    return true;`));

  await prueba("Friki: «Varita de Saúco» lleva a la Elder Wand de la Harry Potter Wiki, y la ficha de Pikachu sale de WikiDex con sus datos y curiosidades", () => Fk.js(`
    const W = marco("friki"), d = W.document;
    const IMG = "https://static.wikia.nocookie.net/harrypotter/images/a/ab/Wand.jpg/revision/latest?cb=1";
    const VARITA = '<div class="mw-parser-output"><aside class="portable-infobox"><figure class="pi-item pi-image"><img src="' + IMG + '"></figure>'
      + '<div class="pi-item pi-data" data-source="owner"><h3 class="pi-data-label">Owner(s)</h3><div class="pi-data-value">Antioch Peverell</div></div></aside>'
      + '<p>The Elder Wand was one of the three Deathly Hallows.</p><h2>Behind the scenes</h2><ul><li>Its core is a Thestral tail hair.</li></ul></div>';
    const PIKACHU = '<div class="mw-parser-output"><table class="datos resalto"><tr><th>Generación</th><td>Primera</td></tr><tr><th>Categoría</th><td>Ratón</td></tr></table>'
      + '<p>Pikachu es un Pokémon de tipo eléctrico.</p><h2><span class="mw-headline">Curiosidades</span></h2><ul><li>La proteína pikachurina debe su nombre a Pikachu.</li></ul></div>';
    const respuesta = (url) => {
      const u = new URL(url), p = Object.fromEntries(u.searchParams), es = u.pathname.startsWith("/es/");
      if (u.host === "harrypotter.fandom.com" && es && p.titles === "Varita de Saúco") return { query: { pages: [{ title: "Varita de Saúco", langlinks: [{ title: "Elder Wand" }] }] } };
      if (u.host === "harrypotter.fandom.com" && es && p.action === "parse") return { parse: { title: "Varita de Saúco", text: '<p>La Varita de Saúco es la varita más poderosa que ha existido.</p>' } };
      if (u.host === "harrypotter.fandom.com" && p.gsrsearch === "Elder Wand") return { query: { pages: [{ title: "Elder Wand", index: 1, length: 90000, thumbnail: { source: IMG } }] } };
      if (u.host === "harrypotter.fandom.com" && p.action === "parse") return { parse: { title: "Elder Wand", text: VARITA, categories: [], langlinks: [{ lang: "es", title: "Varita de Saúco" }] } };
      if (u.host === "www.wikidex.net" && p.action === "parse") return { parse: { title: "Pikachu", text: PIKACHU, categories: [] } };
      if (p.prop === "pageimages" && p.titles) return { query: { pages: p.titles.split("|").map((t) => ({ title: t, thumbnail: { source: IMG } })) } };
      return {};
    };
    W.fetch = async (url) => ({ ok: true, status: 200, json: async () => respuesta(url) });
    W.FK.fuentes._cache.clear();
    W.location.hash = "#buscar/" + encodeURIComponent("Varita de Saúco");
    await hasta(() => d.querySelector("#resultados .resultado"), 10000);
    const pista = d.querySelector(".pista").textContent.replace(/\\s+/g, " ");
    const primero = d.querySelector("#resultados > .seccion-cab").textContent;
    const nada = (d.querySelector(".nada-en") || {}).textContent || "";
    W.location.hash = "#ficha/harrypotter/" + encodeURIComponent("Elder Wand");
    await hasta(() => d.querySelector("#ficha .frikadas") && d.querySelector(".castellano"), 10000);
    const hp = { frikada: d.querySelector(".frikadas").textContent.includes("Thestral"), castellano: d.querySelector(".castellano").textContent.includes("más poderosa"),
      enEspanol: d.querySelector(".castellano a").textContent.includes("Harry Potter Wiki en español"), ingles: d.querySelector(".fuente").textContent.includes("en inglés"),
      datos: [...d.querySelectorAll("#ficha .datos dt")].map((x) => x.textContent).join(",") };
    W.location.hash = "#ficha/pokemon/Pikachu";
    await hasta(() => d.querySelector("#ficha .frikadas") && d.querySelector("#ficha .datos"), 10000);
    await espera(300);
    const pk = { frikada: d.querySelector(".frikadas").textContent.includes("pikachurina"), datos: [...d.querySelectorAll("#ficha .datos dt")].map((x) => x.textContent).join(","),
      ingles: d.querySelector(".fuente").textContent.includes("en inglés"), sello: d.querySelector(".ficha-sellos").textContent, castellano: !!d.querySelector(".castellano") };
    const r = { pista, primero, nada, hp, pk };
    const bien = /«Varita de Saúco» es Elder Wand/.test(pista) && /^Harry Potter/.test(primero) && /Marvel/.test(nada)
      && hp.frikada && hp.castellano && hp.enEspanol && hp.ingles && /Dueño/.test(hp.datos)
      && pk.frikada && pk.datos === "Generación,Categoría" && !pk.ingles && /Pokémon/.test(pk.sello) && !pk.castellano;
    if (!bien) throw new Error(JSON.stringify(r));
    return true;`));

  await prueba("Friki: «Halcón Milenario» lleva al Millennium Falcon de Wookieepedia por su interwiki, y su ficha trae el resumen de la wiki en español", () => Fk.js(`
    const W = marco("friki"), d = W.document;
    const IMG = "https://static.wikia.nocookie.net/starwars/images/a/ab/Falcon.jpg/revision/latest?cb=1";
    const HALCON = '<div class="mw-parser-output"><aside class="portable-infobox"><figure class="pi-item pi-image"><img src="' + IMG + '"></figure>'
      + '<div class="pi-item pi-data" data-source="manufacturer"><h3 class="pi-data-label">Manufacturer</h3><div class="pi-data-value">Corellian Engineering Corporation</div></div></aside>'
      + '<p>The Millennium Falcon was a light freighter.</p><h2>Behind the scenes</h2><p>Its design was derived from a hamburger with an olive beside it.</p></div>';
    const respuesta = (url) => {
      const u = new URL(url), p = Object.fromEntries(u.searchParams), es = u.pathname.startsWith("/es/");
      if (u.host !== "starwars.fandom.com") return {};
      if (es && p.titles === "Halcón Milenario" && p.prop === "iwlinks") return { query: { pages: [{ title: "Halcón Milenario", iwlinks: [{ prefix: "en", title: "Main_Page" }, { prefix: "en", title: "Millennium_Falcon" }] }] } };
      if (es && p.list === "iwbacklinks" && p.iwbltitle === "Millennium_Falcon") return { query: { iwbacklinks: [{ ns: 0, title: "Halcón Milenario" }] } };
      if (es && p.action === "parse") return { parse: { title: "Halcón Milenario", text: "<p>El Halcón Milenario era un carguero ligero corelliano YT-1300.</p>" } };
      if (p.gsrsearch === "Millennium Falcon") return { query: { pages: [{ title: "Millennium Falcon", index: 1, length: 300000, thumbnail: { source: IMG } }] } };
      if (p.action === "parse") return { parse: { title: "Millennium Falcon", text: HALCON, categories: [] } };
      return {};
    };
    W.fetch = async (url) => ({ ok: true, status: 200, json: async () => respuesta(url) });
    W.FK.fuentes._cache.clear();
    W.location.hash = "#buscar/" + encodeURIComponent("Halcón Milenario");
    await hasta(() => d.querySelector("#resultados .resultado"), 10000);
    const pista = d.querySelector(".pista").textContent.replace(/\\s+/g, " "), primero = d.querySelector("#resultados > .seccion-cab").textContent;
    W.location.hash = "#ficha/starwars/" + encodeURIComponent("Millennium Falcon");
    await hasta(() => d.querySelector("#ficha .frikadas") && d.querySelector(".castellano"), 10000);
    const r = { pista, primero, frikada: d.querySelector(".frikadas").textContent.includes("hamburger"), castellano: d.querySelector(".castellano").textContent.includes("carguero ligero"),
      datos: [...d.querySelectorAll("#ficha .datos dt")].map((x) => x.textContent).join(",") };
    const bien = /«Halcón Milenario» es Millennium Falcon/.test(pista) && /^Star Wars/.test(primero) && r.frikada && r.castellano && r.datos === "Fabricante";
    if (!bien) throw new Error(JSON.stringify(r));
    return true;`));

  // ── Una app suelta: su carpeta (apps/ironrack/) ──
  const G = await dispositivo();
  await G.abrir(URL_SUITE + "apps/ironrack/");
  await prueba("una app suelta: su carpeta abre su entrada y solo esa app", () => G.js(`
    const entrada = location.search === "?app=ironrack" && $(".entrada-titulo").textContent === "Ironrack" && !!$(".entrada-suite");
    // Paula no tiene Ironrack: no pasa
    await entrar("paula", "paula-1234");
    await hasta(() => $("#b-yalauso")); $("#b-yalauso").click();
    await hasta(() => $(".entrada-error").textContent.includes("no tiene Ironrack"));
    // Alberto sí: entra directo en Ironrack, sin inicio ni otras apps
    await entrar("alberto", "prueba-1234");
    await hasta(() => $("#b-yalauso")); $("#b-yalauso").click();
    const W = await hasta(() => { const w = marco("ironrack"); return w && w.IR && w.IR.almacen && w.IR.almacen.S.doc && w; }, 40000);
    await espera(300);
    return entrada && window.SweetSuite.suelta === "ironrack" && window.SweetSuite.apps().map((a) => a.id).join() === "ironrack" &&
      document.title === "Ironrack" && !marco("solvento") && $("#b-ir").hidden && $("#marca").getAttribute("href") === "#app/ironrack" && W.document.getElementById("nav-suite").hidden;`));

  await prueba("ninguna página ha dado errores de JavaScript", () => {
    if (errores.length) throw new Error(errores.length + ": " + errores[0].split("\n")[0]);
    return true;
  });
}

main().then(() => {
  console.log("");
  if (fallos.length) { console.log(`✗ Navegador: ${fallos.length} fallan, ${bien} bien`); terminar(1); }
  else { console.log(`✓ Navegador: todo bien (${bien})`); terminar(0); }
}).catch((e) => {
  console.log("\n✗ No se pudieron hacer las pruebas: " + (e && e.message ? e.message : e));
  terminar(1);
});
