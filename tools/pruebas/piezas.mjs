/*
 * SweetSuite — Pruebas rápidas de las piezas, sin navegador (unos segundos).
 *
 *   · el llavero (src/js/llavero.js): contraseña, clave de recuperación,
 *     empresas con dos contraseñas, dos llaveros que se juntan…
 *   · la mezcla de Ironrack (apps/ironrack/src/js/almacen.js)
 *   · las de Solvento (apps/solvento/tools/pruebas/humo.js), que ya existían
 *   · las de Agora (apps/agora/tests/*.test.js): socios, cuotas, tesorería,
 *     la mezcla, SEPA, rectificativas, convocatorias…
 *
 *   node tools/pruebas/piezas.mjs
 *
 * Node trae el mismo cifrado que el navegador (WebCrypto): se cargan los
 * archivos de verdad, no copias.
 */
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const leer = (r) => readFileSync(join(RAIZ, r), "utf8");
const fallos = [];
let bien = 0;
async function prueba(nombre, fn) {
  try {
    const r = await fn();
    if (r === false) throw new Error("no se cumple");
    bien++;
    console.log("  ✓ " + nombre);
  } catch (e) {
    fallos.push(nombre);
    console.log("  ✗ " + nombre + " — " + (e && e.message ? e.message : e));
  }
}
// Que una promesa falle con ese código
async function falla(p, codigo) {
  try { await p; } catch (e) { return !codigo || e.code === codigo; }
  return false;
}

// Un «navegador» mínimo para cargar los archivos tal cual
function contexto(extra) {
  const ctx = Object.assign({
    crypto: globalThis.crypto, btoa, atob, TextEncoder, TextDecoder, console, setTimeout, clearTimeout, Date, Math, JSON,
  }, extra || {});
  ctx.window = ctx;
  return vm.createContext(ctx);
}

// ── El llavero ──────────────────────────────────────────────────────────────
console.log("\nEl llavero");
const cl = contexto();
vm.runInContext(leer("src/js/llavero.js"), cl);
const L = cl.SweetLlavero;

const { llavero, maestra, recuperacion } = await L.crear("ana", "contraseña-1");
await prueba("se crea una cuenta y se abre con su contraseña", async () =>
  L.igual(await L.abrir(llavero, "contraseña-1"), maestra));
await prueba("con otra contraseña no se abre", () => falla(L.abrir(llavero, "otra"), "BAD_PASSWORD"));
await prueba("la clave de recuperación abre aunque se escriba en minúsculas y con espacios", async () =>
  L.igual(await L.abrirConRecuperacion(llavero, recuperacion.toLowerCase().replace(/-/g, " ")), maestra));
await prueba("una clave de recuperación inventada no abre", () =>
  falla(L.abrirConRecuperacion(llavero, L.nuevaRecuperacion()), "BAD_PASSWORD"));
await prueba("cambiar la contraseña: abre la nueva, no la vieja, y los datos siguen siendo los mismos", async () => {
  const nuevo = await L.cambiarContrasena(llavero, maestra, "contraseña-2");
  return L.igual(await L.abrir(nuevo, "contraseña-2"), maestra) && (await falla(L.abrir(nuevo, "contraseña-1")));
});
await prueba("otra clave de recuperación: vale la nueva y deja de valer la vieja", async () => {
  const r = await L.cambiarRecuperacion(llavero, maestra);
  return L.igual(await L.abrirConRecuperacion(r.llavero, r.recuperacion), maestra) &&
    (await falla(L.abrirConRecuperacion(r.llavero, recuperacion)));
});
await prueba("cada app tiene su propio secreto, y siempre el mismo", async () => {
  const s1 = await L.secretoDeApp(maestra, "solvento"), s2 = await L.secretoDeApp(maestra, "ironrack");
  return s1 !== s2 && s1 === (await L.secretoDeApp(maestra, "solvento")) && s1.length > 30;
});
await prueba("una cuenta «ya la uso en otro dispositivo» no tiene clave de recuperación", async () => {
  const p = await L.crear("ana", "x", { provisional: true });
  return p.llavero.provisional === true && !p.recuperacion && !p.llavero.recuperacion;
});

console.log("\nEmpresas");
const emp = await L.crear("abies", "empresa-1", { empresa: { representante: "alberto", contrasenaRep: "personal-1" } });
await prueba("una empresa se abre con las dos contraseñas", async () =>
  L.igual(await L.abrirEmpresa(emp.llavero, "alberto", "empresa-1", "personal-1"), emp.maestra));
await prueba("con la de la empresa sola no se abre", () => falla(L.abrir(emp.llavero, "empresa-1")));
await prueba("con la de la empresa mal, no se abre", () => falla(L.abrirEmpresa(emp.llavero, "alberto", "mala", "personal-1"), "BAD_PASSWORD"));
await prueba("con la del representante mal, no se abre", () => falla(L.abrirEmpresa(emp.llavero, "alberto", "empresa-1", "mala"), "BAD_PASSWORD"));
await prueba("un representante sin entrada no entra (hace falta la clave de recuperación)", () =>
  falla(L.abrirEmpresa(emp.llavero, "otra", "empresa-1", "personal-2"), "SIN_REPRESENTANTE"));
await prueba("la clave de recuperación de la empresa da entrada a un representante nuevo", async () => {
  const m = await L.abrirConRecuperacion(emp.llavero, emp.recuperacion);
  const con = await L.conRepresentante(emp.llavero, m, "empresa-1", "otra", "personal-2");
  return L.igual(await L.abrirEmpresa(con, "otra", "empresa-1", "personal-2"), emp.maestra);
});
await prueba("quien sale de la lista de representantes pierde su entrada", async () => {
  const con = await L.conRepresentante(emp.llavero, emp.maestra, "empresa-1", "otra", "personal-2");
  const solo = L.soloRepresentantes(con, ["alberto"]);
  return Object.keys(solo.representantes).join() === "alberto";
});
await prueba("un llavero de antes de ser empresa se abre con su contraseña y se convierte", async () => {
  const viejo = await L.crear("abies", "empresa-1");
  const m = await L.abrirEmpresa(viejo.llavero, "alberto", "empresa-1", "personal-1");
  const nuevo = await L.conRepresentante(viejo.llavero, m, "empresa-1", "alberto", "personal-1");
  return nuevo.contrasena === null && L.igual(await L.abrirEmpresa(nuevo, "alberto", "empresa-1", "personal-1"), viejo.maestra);
});

console.log("\nLa llave de Tesorería (una app solo para algunos representantes)");
{
  // Alberto y Nhara tienen Solvento; Pepa es de la junta pero no.
  let ll = (await L.conRepresentante(emp.llavero, emp.maestra, "empresa-1", "nhara", "nh-1"));
  ll = await L.conRepresentante(ll, emp.maestra, "empresa-1", "pepa", "pp-1");
  const pAlb = await L.conPar(ll, "alberto", "empresa-1", "personal-1"); ll = pAlb.llavero;
  const pPepa = await L.conPar(ll, "pepa", "empresa-1", "pp-1"); ll = pPepa.llavero;
  const creada = await L.nuevaLlave(ll, "solvento", ["alberto"]); ll = creada.llavero;
  const llave = creada.llave;

  await prueba("quien la creó la abre, y su secreto no es el que sale de la maestra", async () => {
    const r = await L.abrirLlaves(ll, "solvento", "alberto", pAlb.privada);
    return L.igual(r.actual, llave) &&
      (await L.secretoDeLlave(llave, "solvento")) !== (await L.secretoDeApp(emp.maestra, "solvento"));
  });
  await prueba("quien no tiene acceso no la abre, aunque tenga la maestra", async () => {
    const r = await L.abrirLlaves(ll, "solvento", "pepa", pPepa.privada);
    return r.actual === null && r.anteriores.length === 0;
  });
  await prueba("el par se vuelve a abrir con las mismas contraseñas, y no con otras", async () => {
    const otra = await L.conPar(ll, "alberto", "empresa-1", "personal-1");
    const mal = await L.conPar(ll, "alberto", "empresa-1", "otra");
    return otra.llavero === ll && mal.llavero.pares.alberto.kid !== ll.pares.alberto.kid;
  });
  let pNh;
  await prueba("Nhara recibe acceso: entra una vez (su par) y Alberto se la entrega", async () => {
    pNh = await L.conPar(ll, "nhara", "empresa-1", "nh-1"); ll = pNh.llavero;
    const antes = await L.abrirLlaves(ll, "solvento", "nhara", pNh.privada);
    ll = await L.entregar(ll, "solvento", llave, ["alberto", "nhara"]);
    const despues = await L.abrirLlaves(ll, "solvento", "nhara", pNh.privada);
    return antes.actual === null && L.igual(despues.actual, llave);
  });
  await prueba("entregar otra vez no cambia nada", async () => (await L.entregar(ll, "solvento", llave, ["alberto", "nhara"])) === ll);
  await prueba("quitar el acceso a Nhara rota la llave: la nueva no la abre ella, y Alberto abre las dos", async () => {
    const sobran = L.sobranEn(ll, "solvento", ["alberto"]);
    const rot = await L.nuevaLlave(ll, "solvento", ["alberto"], [llave]);
    const deAlb = await L.abrirLlaves(rot.llavero, "solvento", "alberto", pAlb.privada);
    const deNh = await L.abrirLlaves(rot.llavero, "solvento", "nhara", pNh.privada);
    return sobran.join() === "nhara" && L.igual(deAlb.actual, rot.llave) && deAlb.anteriores.some((k) => L.igual(k, llave)) &&
      deNh.actual === null && L.sobranEn(rot.llavero, "solvento", ["alberto"]).length === 0;
  });
  await prueba("la clave de recuperación de la empresa también abre la llave", async () => {
    const r = await L.cambiarRecuperacion(ll, emp.maestra);
    const conRec = await L.entregar(r.llavero, "solvento", llave, ["alberto", "nhara", L.RECUPERACION]);
    const priv = await L.abrirParRecuperacion(conRec, r.recuperacion.toLowerCase());
    const mal = await L.abrirParRecuperacion(conRec, L.nuevaRecuperacion());
    return L.igual((await L.abrirLlaves(conRec, "solvento", L.RECUPERACION, priv)).actual, llave) && mal === null;
  });
  await prueba("al juntar dos llaveros no se pierde ni una llave ni una entrega", async () => {
    // En un dispositivo se entrega a Nhara; en otro, a la vez, se crea la llave de otra app
    const a1 = await L.entregar(ll, "solvento", llave, ["alberto", "nhara"]);
    const b1 = (await L.nuevaLlave(Object.assign({}, ll, { llaves: { solvento: ll.llaves.solvento.map((v) => Object.assign({}, v, { para: { alberto: v.para.alberto } })) } }), "otra", ["alberto"])).llavero;
    const unido = L.mezclarLlaves(b1, a1);
    const nh = await L.abrirLlaves(unido, "solvento", "nhara", pNh.privada);
    return L.igual(nh.actual, llave) && unido.llaves.otra.length === 1 && L.mezclarLlaves(a1, b1).llaves.solvento[0].para.nhara.ct === unido.llaves.solvento[0].para.nhara.ct;
  });
  await prueba("dos rotaciones a la vez: gana siempre la misma y la otra se sigue abriendo", async () => {
    const r1 = await L.nuevaLlave(ll, "solvento", ["alberto"], [llave]);
    const r2 = await L.nuevaLlave(ll, "solvento", ["alberto"], [llave]);
    const u1 = L.mezclarLlaves(r1.llavero, r2.llavero), u2 = L.mezclarLlaves(r2.llavero, r1.llavero);
    const x1 = await L.abrirLlaves(u1, "solvento", "alberto", pAlb.privada), x2 = await L.abrirLlaves(u2, "solvento", "alberto", pAlb.privada);
    const ambas = [r1.llave, r2.llave];
    return L.igual(x1.actual, x2.actual) && ambas.some((k) => L.igual(k, x1.actual)) &&
      ambas.every((k) => L.igual(k, x1.actual) || x1.anteriores.some((y) => L.igual(y, k)));
  });
}

console.log("\nDos llaveros de la misma cuenta");
const a = await L.crear("ana", "pw", {}), b = await L.crear("ana", "pw", { provisional: true });
await prueba("entre uno de verdad y uno provisional, gana siempre el de verdad", () =>
  L.ganador(a.llavero, b.llavero) === a.llavero && L.ganador(b.llavero, a.llavero) === a.llavero);
await prueba("entre dos de verdad, gana siempre el mismo (el más antiguo)", async () => {
  const c = await L.crear("ana", "pw");
  c.llavero.creado = a.llavero.creado + 1;
  return L.ganador(a.llavero, c.llavero) === a.llavero && L.ganador(c.llavero, a.llavero) === a.llavero;
});
await prueba("la clave del que pierde se guarda en «anteriores» y se recupera", async () => {
  const unido = await L.conAnteriores(a.llavero, a.maestra, [a.maestra, b.maestra]);
  const ant = await L.anteriores(unido, a.maestra);
  return ant.length === 1 && L.igual(ant[0], b.maestra);
});
await prueba("las preferencias y los datos pequeños van cifrados y se leen", async () => {
  const conP = await L.conPreferencias(a.llavero, a.maestra, { acento: "#599cf3", bloqueo: 5 });
  const p = await L.preferencias(conP, a.maestra);
  const caja = await L.cifrarDato(a.maestra, { solvento: { lineas: ["Patrimonio 1.000 €"] } });
  const d = await L.descifrarDato(a.maestra, caja);
  return p.acento === "#599cf3" && p.bloqueo === 5 && d.solvento.lineas[0] === "Patrimonio 1.000 €" &&
    !JSON.stringify(conP).includes("599cf3");
});

// ── La Administración (src/js/admin.js) ─────────────────────────────────────
console.log("\nAdministración");
const ca = contexto();
vm.runInContext(leer("src/js/admin.js"), ca);
const AD = ca.SweetAdmin;
const real = JSON.parse(leer("cuentas.json"));
await prueba("la lista de cuentas de verdad es válida y tiene un solo Admin", () => {
  const e = AD.validar(real);
  if (e.length) throw new Error(e[0]);
  return real.cuentas.filter((c) => c.tipo === "admin").length === 1;
});
// Las demás, con una lista inventada: las altas y bajas de verdad no deben romperlas
const cat = {
  apps: real.apps,
  cuentas: [
    { usuario: "alberto", nombre: "Alberto", tipo: "persona", apps: ["solvento", "ironrack"] },
    { usuario: "abies", nombre: "ABIES", tipo: "organizacion", apps: ["solvento", "agora"], representantes: ["alberto"] },
    { usuario: "admin", nombre: "Admin", tipo: "admin", apps: [] },
  ],
};
await prueba("dos cuentas Admin no valen", () => {
  const otro = JSON.parse(JSON.stringify(cat)); otro.cuentas.push({ usuario: "admin2", nombre: "Otro", tipo: "admin", apps: [] });
  return AD.validar(otro).some((e) => e.includes("Admin"));
});
await prueba("dar de alta una persona; no se puede repetir usuario ni llamarse «admin»", async () => {
  const c = AD.alta(cat, { usuario: "Lucía", nombre: "Lucía", tipo: "persona", apps: ["solvento"] });
  const nueva = c.cuentas.find((x) => x.usuario === "lucia");
  return !!nueva && c.cuentas[c.cuentas.length - 1].tipo === "admin" && AD.validar(c).length === 0 &&
    (await falla(Promise.resolve().then(() => AD.alta(c, { usuario: "lucia", nombre: "Otra", tipo: "persona" })), "REPETIDA")) &&
    (await falla(Promise.resolve().then(() => AD.alta(cat, { usuario: "admin", nombre: "X", tipo: "persona" })), "ADMIN"));
});
await prueba("un representante tiene que ser una persona dada de alta", () => {
  const c = AD.alta(cat, { usuario: "club", nombre: "Club", tipo: "organizacion", apps: ["solvento"], representantes: ["nadie"] });
  return AD.validar(c).some((e) => e.includes("no es una persona"));
});
await prueba("dar de baja quita también de las empresas que representaba; al Admin no se le da de baja", async () => {
  const c = AD.baja(cat, "alberto");
  return !c.cuentas.some((x) => x.usuario === "alberto") && c.cuentas.find((x) => x.usuario === "abies").representantes.length === 0 &&
    (await falla(Promise.resolve().then(() => AD.baja(cat, "admin")), "ADMIN"));
});
await prueba("dice qué tokens crear para lo nuevo, sin tildes y solo sobre su repositorio", () => {
  let c = AD.alta(cat, { usuario: "lucia", nombre: "Lucía", tipo: "persona", apps: ["solvento"] });
  c = AD.editar(c, "abies", { representantes: ["alberto", "lucia"] });
  const t = AD.tokensQueCrear(cat, c, { solvento: { repo: "Solvento-Data" }, ironrack: { repo: "Ironrack-Data" }, agora: { repo: "Agora-Data" } });
  // ABIES tiene Solvento y Agora: su representante nuevo necesita un token para cada una
  return t.map((x) => x.nombre).sort().join() === "ABIES-Lucia-Agora,ABIES-Lucia-Solvento,Lucia-Solvento" &&
    t.every((x) => x.acceso.join() === (x.app === "Agora" ? "Agora-Data" : "Solvento-Data,Solvento-Price-Update"));
});
await prueba("una app que no guarda datos no pide token", () => {
  const con = JSON.parse(JSON.stringify(cat));
  con.apps.push({ id: "paseo", nombre: "Paseo", sinDatos: true });
  let c = AD.alta(con, { usuario: "lucia", nombre: "Lucía", tipo: "persona", apps: ["paseo", "solvento"] });
  c = AD.editar(c, "abies", { apps: ["solvento", "agora", "paseo"] });
  return AD.validar(c).length === 0 && AD.tokensQueCrear(con, c, {}).map((x) => x.nombre).join() === "Lucia-Solvento";
});
await prueba("el cargo de cada representante: solo de la lista y solo de quien representa", () => {
  let c = AD.alta(cat, { usuario: "lucia", nombre: "Lucía", tipo: "persona", apps: ["solvento"] });
  c = AD.editar(c, "abies", { representantes: ["alberto", "lucia"], cargos: { alberto: "Presidencia", lucia: "Tesorería", nadie: "Vocalía" } });
  const abies = () => c.cuentas.find((x) => x.usuario === "abies");
  const bien = JSON.stringify(abies().cargos) === '{"alberto":"Presidencia","lucia":"Tesorería"}' && AD.validar(c).length === 0;
  // Un cargo que no está en la lista no vale
  const mal = JSON.parse(JSON.stringify(c)); mal.cuentas.find((x) => x.usuario === "abies").cargos.lucia = "Jefa";
  // Al dejar de representar (o al darse de baja), su cargo se va
  const sinLucia = AD.editar(c, "abies", { representantes: ["alberto"] });
  const baja = AD.baja(c, "lucia");
  return bien && AD.validar(mal).some((e) => e.includes("no es un cargo")) &&
    JSON.stringify(sinLucia.cuentas.find((x) => x.usuario === "abies").cargos) === '{"alberto":"Presidencia"}' &&
    JSON.stringify(baja.cuentas.find((x) => x.usuario === "abies").cargos) === '{"alberto":"Presidencia"}' &&
    !AD.baja(cat, "alberto").cuentas.find((x) => x.usuario === "abies").cargos;
});
await prueba("Vicetesorería es un cargo de la lista", () => {
  const c = AD.editar(cat, "abies", { cargos: { alberto: "Vicetesorería" } });
  return AD.validar(c).length === 0 && c.cuentas.find((x) => x.usuario === "abies").cargos.alberto === "Vicetesorería";
});
await prueba("una app solo para algunos: solo de quien representa, y sale al irse", () => {
  let c = AD.alta(cat, { usuario: "nhara", nombre: "Nhara", tipo: "persona", apps: [] });
  c = AD.alta(c, { usuario: "pepa", nombre: "Pepa", tipo: "persona", apps: [] });
  c = AD.editar(c, "abies", { representantes: ["alberto", "nhara", "pepa"], accesos: { solvento: ["alberto", "nhara", "nadie"], ironrack: ["alberto"] } });
  const abies = (x) => x.cuentas.find((y) => y.usuario === "abies");
  const bien = JSON.stringify(abies(c).accesos) === '{"solvento":["alberto","nhara"]}' && AD.validar(c).length === 0;
  const sinNhara = AD.editar(c, "abies", { representantes: ["alberto", "pepa"] });
  const baja = AD.baja(c, "nhara");
  const vacia = JSON.parse(JSON.stringify(c)); abies(vacia).accesos.solvento = [];
  // Si todos la usan, la lista se queda: quien entre después no la tiene sin dársela
  const todos = AD.editar(c, "abies", { accesos: { solvento: ["alberto", "nhara", "pepa"] } });
  return bien && abies(sinNhara).accesos.solvento.join() === "alberto" && abies(baja).accesos.solvento.join() === "alberto" &&
    AD.validar(vacia).some((e) => e.includes("nadie usaría")) && abies(todos).accesos.solvento.length === 3 &&
    !abies(AD.editar(c, "abies", { accesos: {} })).accesos;
});
await prueba("los tokens de una app solo para algunos, solo para ellos", () => {
  let c = AD.alta(cat, { usuario: "nhara", nombre: "Nhara", tipo: "persona", apps: [] });
  c = AD.alta(c, { usuario: "pepa", nombre: "Pepa", tipo: "persona", apps: [] });
  c = AD.editar(c, "abies", { representantes: ["alberto", "nhara", "pepa"], accesos: { solvento: ["alberto", "nhara"] } });
  const t = AD.tokensQueCrear(cat, c, { solvento: { repo: "Solvento-Data" }, agora: { repo: "Agora-Data" } });
  return t.map((x) => x.nombre).sort().join() === "ABIES-Nhara-Agora,ABIES-Nhara-Solvento,ABIES-Pepa-Agora";
});
await prueba("cuentas.json se escribe como a mano y se vuelve a leer igual", () => {
  const txt = AD.formatear(real);
  return JSON.stringify(JSON.parse(txt)) === JSON.stringify(real) && txt.includes('\n    { "usuario": "alberto"');
});

// ── La mezcla de Ironrack ───────────────────────────────────────────────────
console.log("\nIronrack: dos dispositivos");
const nada = () => {};
const almacenLocal = new Map();
const ci = contexto({
  IR: { github: {}, app: null },
  addEventListener: nada,
  document: { addEventListener: nada, visibilityState: "visible" },
  navigator: { onLine: true },
  localStorage: { getItem: (k) => almacenLocal.get(k) ?? null, setItem: (k, v) => almacenLocal.set(k, v), removeItem: (k) => almacenLocal.delete(k) },
});
vm.runInContext(leer("apps/ironrack/src/js/almacen.js"), ci);
const A = ci.IR.almacen;
const ses = (id, mod, nombre) => ({ id, inicio: mod, fin: mod + 1, nombre: nombre || id, ejercicios: [], creado: mod, mod });
const base = A.normalizar({ sesiones: [ses("s1", 100)], rutinas: [{ id: "r1", nombre: "Pierna", ejercicios: [], creado: 100, mod: 100 }] });
await prueba("cada dispositivo apunta un entreno distinto: se quedan los dos", () => {
  const d1 = A.normalizar(JSON.parse(JSON.stringify(base))); d1.sesiones.push(ses("s2", 200));
  const d2 = A.normalizar(JSON.parse(JSON.stringify(base))); d2.sesiones.push(ses("s3", 300));
  const m = A.fusionar(d1, d2);
  return m.sesiones.map((s) => s.id).sort().join() === "s1,s2,s3";
});
await prueba("la misma rutina cambiada en los dos: gana el último cambio", () => {
  const d1 = A.normalizar(JSON.parse(JSON.stringify(base))); d1.rutinas[0] = Object.assign({}, d1.rutinas[0], { nombre: "Pierna A", mod: 200 });
  const d2 = A.normalizar(JSON.parse(JSON.stringify(base))); d2.rutinas[0] = Object.assign({}, d2.rutinas[0], { nombre: "Pierna B", mod: 300 });
  return A.fusionar(d1, d2).rutinas[0].nombre === "Pierna B" && A.fusionar(d2, d1).rutinas[0].nombre === "Pierna B";
});
await prueba("un entreno borrado en un dispositivo no vuelve desde el otro", () => {
  const d1 = A.normalizar(JSON.parse(JSON.stringify(base))); d1.sesiones = []; d1.borrados.s1 = 500;
  const d2 = A.normalizar(JSON.parse(JSON.stringify(base)));
  return A.fusionar(d1, d2).sesiones.length === 0 && A.fusionar(d2, d1).sesiones.length === 0;
});
await prueba("un entreno en curso que otro dispositivo ya terminó no sigue abierto", () => {
  const d1 = A.normalizar(JSON.parse(JSON.stringify(base))); d1.actual = { id: "s9", ejercicios: [] }; d1.actualMod = 400;
  const d2 = A.normalizar(JSON.parse(JSON.stringify(base))); d2.sesiones.push(ses("s9", 450));
  return A.fusionar(d1, d2).actual === null;
});

// ── Ironrack: las cuentas del cardio ───────────────────────────────────────
console.log("\nIronrack: cardio");
const cg = contexto({ IR: {} });
vm.runInContext(leer("apps/ironrack/src/js/geo.js"), cg);
const G = cg.IR.geo;
// 5 km hacia el norte en línea recta, un punto cada 10 m y cada 3 s, subiendo 50 m y bajando 30
const ruta = Array.from({ length: 501 }, (_, i) => ({ lat: 40 + (i * 10) / 111195, lon: -3.7, ele: 600 + (i < 300 ? i / 6 : 50 - (i - 300) * 0.15), t: Date.UTC(2026, 10, 28, 9) + i * 3000, fc: 150 }));
await prueba("una salida: distancia, tiempo, ritmo por km y desnivel con la altura suavizada", () => {
  const r = G.resumir(ruta);
  return Math.abs(r.distancia - 5000) < 5 && r.duracion === 1500 && r.enMovimiento === 1500 && r.parciales.length === 5 &&
    r.parciales.every((s) => Math.abs(s - 300) <= 1) && Math.abs(r.sube - 50) <= 3 && Math.abs(r.baja - 30) <= 3 && r.fc === 150 && r.perfil.length === 120;
});
await prueba("la ruta se guarda simplificada y codificada, y se lee igual", () => {
  const r = G.resumir(ruta), de = G.decodificar(r.ruta), cod = G.codificar([{ lat: 38.5, lon: -120.2 }, { lat: 40.7, lon: -120.95 }, { lat: 43.252, lon: -126.453 }]);
  return de.length === 2 && Math.abs(de[1].lat - ruta[500].lat) < 1e-5 && cod === "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
});
await prueba("el mejor 5 km de una salida más larga, y la duración escrita a mano", () => {
  const m = G.mejorEn([300, 290, 310, 280, 270, 260, 320], 5), sin = G.mejorEn([300, 290], 5);
  return m.seg === 1410 && m.desde === 1 && sin === null && G.leerDuracion("45") === 2700 && G.leerDuracion("45:30") === 2730 && G.leerDuracion("1:05:30") === 3930 && G.leerDuracion("abc") === null;
});
await prueba("parado no cuenta como en movimiento; sin hora no hay parciales", () => {
  const conParada = ruta.slice(0, 101).concat(ruta.slice(100, 201).map((p) => Object.assign({}, p, { t: p.t + 600000 })));
  conParada.splice(101, 0, Object.assign({}, ruta[100], { t: ruta[100].t + 600000 }));
  const r = G.resumir(conParada), s = G.resumir(ruta.map((p) => Object.assign({}, p, { t: null })));
  return r.duracion - r.enMovimiento >= 590 && s.parciales.length === 0 && s.duracion === 0 && Math.abs(s.distancia - 5000) < 5;
});
await prueba("el tipo de actividad de Strava o Garmin", () =>
  G.tipoDeGpx("running") === "correr" && G.tipoDeGpx("9") === "correr" && G.tipoDeGpx("cycling") === "bici" && G.tipoDeGpx("1") === "bici" && G.tipoDeGpx("hiking") === "senderismo" && G.tipoDeGpx("yoga") === "");

// ── Polilingo: los idiomas y el motor ───────────────────────────────────────
console.log("\nPolilingo: el contenido, la corrección y el repaso");
const cpl = contexto({ PL: {} });
for (const f of ["idiomas/temas", "idiomas/en", "idiomas/fr", "idiomas/it", "idiomas/ru", "idiomas/ja", "idiomas/ar", "motor"]) vm.runInContext(leer("apps/polilingo/src/js/" + f + ".js"), cpl);
const PLI = cpl.PL.idiomas, PLM = cpl.PL.motor, PLT = cpl.PL.temas;
await prueba("los seis idiomas tienen todos los temas enteros: 10 palabras, 5 frases, nota y lectura donde hace falta", () => {
  const faltas = [];
  for (const id of ["en", "fr", "it", "ru", "ja", "ar"]) for (const t of PLT) {
    const xs = PLI[id].items.filter((x) => x.tema === t.id), n = (k) => xs.filter((x) => x.tipo === k).length;
    if (n("p") !== 10 || n("f") !== 5 || !PLI[id].notas[t.id]) faltas.push(id + ":" + t.id);
    xs.forEach((x) => { if (!x.texto || !x.es || (["ru", "ja", "ar"].includes(id) && !x.lectura) || (x.trozos && x.trozos.length !== x.kana.length)) faltas.push(x.id); });
  }
  if (faltas.length) throw new Error(faltas.join(", "));
  return Object.keys(PLI).length === 6;
});
await prueba("la lectura sale bien del kana y del cirílico", () => {
  const ja = PLI.ja.romaji, ru = PLI.ru.suena;
  return ja("きっぷ") === "kippu" && ja("わたし は アナ です。") === "watashi wa ana desu" && ja("びょういん") === "byouin" && ja("コーヒー") === "koohii" && ja("てんいん") === "ten'in" &&
    ru("хорошо'") === "jarashó" && ru("окно'") === "aknó" && ru("чёрный") === "chórny";
});
await prueba("corregir: acepta lecturas, tildes y artículos que falten; no acepta otra palabra", () => {
  const x = (id, k) => PLI[id].porId[id + ":" + k], c = (t, id, k) => { const r = PLM.corregir(t, x(id, k), PLI[id]); return r.ok ? (r.casi ? "casi" : "bien") : "mal"; };
  const casos = [[c("el água", "it", "comida:p0"), "mal"], [c("l’acqua", "it", "comida:p0"), "bien"], [c("caffe", "it", "comida:p2"), "casi"], [c("pane", "it", "comida:p1"), "casi"], [c("Thanks", "en", "saludos:p4"), "bien"],
    [c("spasiba", "ru", "saludos:p4"), "bien"], [c("спасибо", "ru", "saludos:p4"), "bien"], [c("ohayo gozaimasu", "ja", "saludos:p2"), "bien"], [c("みず", "ja", "comida:p0"), "bien"], [c("水", "ja", "comida:p0"), "bien"],
    [c("ane", "ja", "familia:p3"), "mal"], [c("شكرا", "ar", "saludos:p4"), "bien"], [c("shukran", "ar", "saludos:p4"), "bien"], [c("mother", "en", "familia:p2"), "mal"], [c("brothr", "en", "familia:p3"), "casi"], [c("", "en", "familia:p3"), "mal"]];
  const mal = casos.map(([a, b], i) => (a === b ? "" : i + ": " + a + " y no " + b)).filter(Boolean);
  if (mal.length) throw new Error(mal.join("; "));
  return true;
});
await prueba("las opciones: cuatro distintas, con la buena y sin otra que también valga", () => {
  for (const id in PLI) for (const x of PLI[id].items) {
    const o = PLM.opciones(x, PLI[id].items);
    if (o.length !== 4 || !o.includes(x) || new Set(o.map((y) => y.es)).size !== 4 || new Set(o.map((y) => y.texto)).size !== 4) throw new Error(x.id);
    // «la fille» es niña e hija: la otra no puede salir como trampa
    if (o.some((y) => y !== x && PLI[id].items.some((z) => z.texto === x.texto && z.es === y.es))) throw new Error("trampa en " + x.id);
  }
  return true;
});
await prueba("toda frase se puede montar con sus fichas, y al revés no vale", () => {
  for (const id in PLI) for (const x of PLI[id].items.filter((y) => y.tipo === "f")) {
    const bien = PLM.fichas(x.texto, PLI[id], x), hay = PLM.fichasDe(x, PLI[id], PLI[id].items);
    if (!PLM.ordenBien(bien, x, PLI[id]) || !bien.every((t) => hay.includes(t)) || (bien.length > 2 && PLM.ordenBien(bien.slice().reverse(), x, PLI[id]))) throw new Error(x.id + ": " + bien.join("|"));
  }
  return true;
});
await prueba("una lección presenta antes de preguntar, y sin voz no hay ejercicios de escuchar", () => {
  for (const id in PLI) for (const voz of [true, false]) {
    const xs = PLI[id].items.slice(0, 5), pasos = PLM.leccion(xs, PLI[id], PLI[id].items, { voz, escribir: true }), vistas = new Set();
    for (const p of pasos) { if (p.tipo === "presenta") vistas.add(p.x.id); else if (p.x && !vistas.has(p.x.id)) throw new Error("sin presentar " + p.x.id); }
    if (vistas.size !== 5 || pasos.some((p) => p.tipo === "escucha") !== voz) throw new Error(id + " voz " + voz);
  }
  return true;
});
await prueba("el repaso se aleja al acertar y se acerca al fallar", () => {
  let n = 1; const dias = [];
  for (let i = 0; i < 7; i++) { dias.push(PLM.DIAS[n]); n = PLM.siguiente(n, true); }
  return dias.join() === "1,3,7,16,35,90,90" && PLM.siguiente(5, false) === 3 && PLM.siguiente(1, false) === 1;
});

// ── Raíces: las fechas, los parentescos y el GEDCOM ────────────────────────
console.log("\nRaíces: las fechas, los parentescos y el GEDCOM");
const crz = contexto({ RZ: {} });
for (const f of ["util", "fechas", "modelo", "gedcom", "arbol"]) vm.runInContext(leer("apps/raices/src/js/" + f + ".js"), crz);
const RZF = crz.RZ.fechas, RZM = crz.RZ.modelo, RZG = crz.RZ.gedcom;
const rzDoc = () => ({ personas: [], familias: [], fuentes: [], lugares: [], adjuntos: [], ajustes: { yo: null, mod: 0 } });
await prueba("las fechas se escriben como se dicen y se guardan en corto", () => {
  const casos = [["12/3/1890", "1890-03-12"], ["12 de marzo de 1890", "1890-03-12"], ["marzo de 1890", "1890-03"], ["1890", "1890"], ["hacia 1890", "~1890"],
    ["h. 1890", "~1890"], ["antes de 1900", "<1900"], ["después de 1950", ">1950"], ["entre 1950 y 1955", "1950/1955"], ["", ""], ["en la guerra", "en la guerra"]];
  const mal = casos.filter(([a, b]) => RZF.leer(a) !== b).map(([a, b]) => a + " → " + RZF.leer(a) + " y no " + b);
  if (mal.length) throw new Error(mal.join("; "));
  return RZF.mostrar("1890-03-12") === "12 de marzo de 1890" && RZF.mostrar("~1890") === "hacia 1890" && RZF.anoCorto("~1890") === "h. 1890" && RZF.orden("<1900") < RZF.orden("1900-01-02");
});
await prueba("las fechas van y vuelven del GEDCOM", () => {
  const casos = [["1890-03-12", "12 MAR 1890"], ["1890-03", "MAR 1890"], ["~1890", "ABT 1890"], ["<1900", "BEF 1900"], [">1950", "AFT 1950"], ["1950/1955", "BET 1950 AND 1955"]];
  const mal = casos.filter(([a, b]) => RZF.aGedcom(a) !== b || RZF.deGedcom(b) !== a).map(([a]) => a);
  if (mal.length) throw new Error(mal.join(", "));
  return RZF.deGedcom("EST 1890") === "~1890" && RZF.deGedcom("CAL 1890") === "~1890";
});
await prueba("los parentescos se llaman como en español", () => {
  const d = RZG.leer(leer("tools/pruebas/ejemplo-raices.ged"));
  const por = (n) => d.personas.find((p) => p.nombre === n).id, yo = por("Lucía");
  // Una prima hermana y un sobrino
  const nueva = (nombre, sexo) => RZM.nuevaPersona(d, { nombre, sexo });
  const prima = nueva("Sara", "m"); RZM.ponerHijo(d, por("Teresa"), prima.id);
  const sobrino = nueva("Leo", "h"); RZM.ponerHijo(d, por("Pablo"), sobrino.id);
  const esperado = { Lucía: "Tú", Pablo: "Tu hermano", Javier: "Tu marido", Elena: "Tu hija", Antonio: "Tu padre", Carmen: "Tu madre", José: "Tu abuelo",
    Josefa: "Tu abuela", Juan: "Tu bisabuelo", Manuel: "Tu bisabuelo", Teresa: "Tu tía", Sara: "Tu prima hermana", Leo: "Tu sobrino" };
  const mal = Object.entries(esperado).filter(([n, r]) => RZM.parentesco(d, yo, por(n)) !== r).map(([n, r]) => n + ": " + RZM.parentesco(d, yo, por(n)) + " y no " + r);
  if (mal.length) throw new Error(mal.join("; "));
  return RZM.parentesco(d, por("Elena"), por("Teresa")) === "Tu tía abuela" && RZM.parentesco(d, por("Leo"), por("Elena")) === "Tu prima hermana";
});
await prueba("no se puede ser tu propio abuelo ni tener tres padres", () => {
  const d = RZG.leer(leer("tools/pruebas/ejemplo-raices.ged")), por = (n) => d.personas.find((p) => p.nombre === n).id;
  const falla = (fn) => { try { fn(); return false; } catch (e) { return e.codigo === "PARENTESCO" || /padre|madre|bucle|antepasad|descendiente/i.test(e.message); } };
  const otro = RZM.nuevaPersona(d, { nombre: "Otro", sexo: "h" });
  return falla(() => RZM.ponerPadre(d, por("Antonio"), por("Lucía"))) && falla(() => RZM.ponerPadre(d, por("Lucía"), otro.id));
});
await prueba("un GEDCOM entra y sale sin perder a nadie, con lugares, notas y fuentes", () => {
  const d = RZG.leer(leer("tools/pruebas/ejemplo-raices.ged"));
  const v = RZG.leer(RZG.escribir(d, { usuario: "prueba" })), jo = (x) => x.personas.find((p) => p.nombre === "Josefa");
  const josé = v.personas.find((p) => p.nombre === "José"), fuente = v.fuentes[0];
  return d.personas.length === 14 && v.personas.length === 14 && v.familias.length === 6 && d.lugares.filter((l) => l.lat != null).length === 2 &&
    jo(v).notas === jo(d).notas && jo(v).defuncion.fecha === "2020-01-17" && v.personas.find((p) => p.nombre === "Isabel").nacimiento.fecha === "<1903" &&
    fuente.titulo === "Partida de bautismo de José Martín Pérez" && fuente.personas.includes(josé.id) &&
    v.personas.find((p) => p.nombre === "Francisco").eventos.some((e) => e.tipo === "residencia" && e.fecha === "1952/1958" && /Buenos Aires/.test(e.lugar));
});
await prueba("el árbol: ningún medallón pisa a otro, todos cuelgan de una rama y salen los antepasados pedidos", () => {
  const d = RZG.leer(leer("tools/pruebas/ejemplo-raices.ged")), por = (n) => d.personas.find((p) => p.nombre === n).id;
  for (const [arriba, abajo] of [[3, 2], [1, 0], [6, 4]]) {
    const { tarjetas, ramas } = crz.RZ.arbol.disponer(d, por("Lucía"), { arriba, abajo });
    const ancho = crz.RZ.arbol.W;
    for (let i = 0; i < tarjetas.length; i++) for (let j = i + 1; j < tarjetas.length; j++) {
      const a = tarjetas[i], b = tarjetas[j];
      if (a.y === b.y && Math.abs(a.x - b.x) < ancho) throw new Error(arriba + "/" + abajo + ": se pisan " + a.id + " y " + b.id);
    }
    // Cada persona (menos las de más arriba) cuelga de una rama
    if (ramas.length < tarjetas.length - 2) throw new Error(arriba + "/" + abajo + ": faltan ramas");
    const ids = new Set(tarjetas.map((t) => t.id)), deben = arriba >= 3 ? ["Juan", "Isabel", "Manuel", "Elena"] : ["Antonio", "Carmen"];
    if (deben.some((n) => !ids.has(por(n)))) throw new Error(arriba + "/" + abajo + ": falta alguien");
  }
  return true;
});

await prueba("el árbol con todos: salen tíos, primos, parejas de los hermanos y los sueltos, sin pisarse y sin repetir a nadie", () => {
  const d = RZG.leer(leer("tools/pruebas/ejemplo-raices.ged")), RM = crz.RZ.modelo, por = (n) => d.personas.find((p) => p.nombre === n).id;
  const np = (nombre, sexo) => RM.nuevaPersona(d, { nombre, apellidos: "", sexo }).id;
  const luis = np("Luis", "h"); RM.ponerHermano(d, por("Antonio"), luis);
  const rosario = np("Rosario", "m"); RM.ponerPareja(d, luis, rosario);
  RM.ponerHijo(d, luis, np("Marcos", "h"));
  const ana = np("Ana", "m"); RM.ponerPareja(d, por("Pablo"), ana);
  RM.ponerHijo(d, por("Pablo"), np("Nora", "m"));
  // Otra pareja de un bisabuelo, con un hijo; y dos sin parentesco, solo con el nombre
  const otra = np("Dolores", "m"); RM.ponerPareja(d, por("Juan"), otra);
  RM.ponerHijo(d, otra, np("Ramón", "h"));
  np("Tomás", ""); np("Aurora", "");
  const r = crz.RZ.arbol.disponer(d, por("Lucía"), { todos: true });
  const ids = r.tarjetas.map((t) => t.id);
  if (new Set(ids).size !== ids.length) throw new Error("hay alguien repetido");
  const faltan = d.personas.filter((p) => !ids.includes(p.id)).map((p) => p.nombre);
  if (faltan.length) throw new Error("faltan: " + faltan.join(", "));
  const W = crz.RZ.arbol.W;
  for (let i = 0; i < r.tarjetas.length; i++) for (let j = i + 1; j < r.tarjetas.length; j++) {
    const a = r.tarjetas[i], b = r.tarjetas[j];
    if (a.y === b.y && Math.abs(a.x - b.x) < W) throw new Error("se pisan " + a.id + " y " + b.id);
  }
  // El tío en la fila del padre, el primo en la de Lucía; los sueltos, abajo del todo con su cinta
  const fila = (n) => r.tarjetas.find((t) => t.id === por(n)).y;
  const abajo = Math.max(...r.tarjetas.filter((t) => ![por("Tomás"), por("Aurora")].includes(t.id)).map((t) => t.y));
  return fila("Luis") === fila("Antonio") && fila("Marcos") === fila("Lucía") && fila("Nora") === fila("Elena") &&
    fila("Tomás") > abajo && fila("Aurora") > abajo && !!r.sueltos && r.sueltos.n === 2 &&
    RM.parentesco(d, por("Lucía"), por("Marcos")) === "Tu primo hermano";
});

await prueba("el árbol: ninguna rama pasa por encima de un medallón ni de su nombre (tíos por su lado, hermanos sin padres, hijos de dos parejas)", () => {
  const RM = crz.RZ.modelo, Wd = crz.RZ.arbol.W;
  // Una familia como la de Alberto: los tíos de la rama del padre, la hermana de la abuela, primos
  const d = { personas: [], familias: [], lugares: [], fuentes: [], documentos: [], ajustes: {} };
  const np = (nombre, sexo) => RM.nuevaPersona(d, { nombre, apellidos: "", sexo }).id;
  const yo = np("Alberto", "h"); d.ajustes.yo = yo;
  const pa = np("Laurentino", "h"), ma = np("María José", "m"); RM.ponerPadre(d, yo, pa); RM.ponerPadre(d, yo, ma);
  const ab = np("Abuelo", "h"), aba = np("Isabel", "m"); RM.ponerPadre(d, pa, ab); RM.ponerPadre(d, pa, aba);
  const tia = np("María del Carmen", "m"); RM.ponerHermano(d, aba, tia); RM.ponerPareja(d, tia, np("Carlos", "h"));
  const gu = np("Guadalupe", "m"); RM.ponerHijo(d, ab, gu); RM.ponerPareja(d, gu, np("José", "h"));
  RM.ponerHijo(d, gu, np("Mario", "h")); RM.ponerHijo(d, gu, np("Paula", "m"));
  const ic = np("Isabel C.", "m"); RM.ponerHijo(d, ab, ic); RM.ponerPareja(d, ic, np("Francisco José", "h")); RM.ponerHijo(d, ic, np("Miguel", "h"));
  RM.ponerHijo(d, ab, np("Francisco", "h"));
  // Y uno con hijos de dos parejas: uno solo y otro con su mujer
  const lu = np("Luis", "h"); RM.ponerHijo(d, ab, lu); const ro = np("Rosario", "m"); RM.ponerPareja(d, lu, ro);
  RM.ponerHijo(d, lu, np("Marcos", "h")); const to = np("Tomás", "h"); RM.ponerPadre(d, to, lu);
  const d2 = RZG.leer(leer("tools/pruebas/ejemplo-raices.ged"));
  for (const [doc, raiz] of [[d, yo], [d2, d2.personas.find((p) => p.nombre === "Lucía").id]]) {
    const r = crz.RZ.arbol.disponer(doc, raiz, { todos: true });
    if (r.tarjetas.length !== doc.personas.length) throw new Error("falta alguien");
    const punto = (q, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * q[k] + 3 * u * u * t * q[2 + k] + 3 * u * t * t * q[4 + k] + t * t * t * q[6 + k]); };
    for (const q of r.ramas) for (let t = 0.1; t <= 0.9; t += 0.05) {
      const [x, y] = punto(q, t);
      const pisa = r.tarjetas.find((c) => (Math.abs(x - (c.x + Wd / 2)) < 30 && y > c.y + 6 && y < c.y + 70) || (x > c.x + 30 && x < c.x + Wd - 30 && y > c.y + 74 && y < c.y + 106));
      if (pisa) throw new Error("una rama pasa por encima de " + doc.personas.find((p) => p.id === pisa.id).nombre + " en " + Math.round(x) + "," + Math.round(y));
    }
    // Los tíos de la rama del padre, a la izquierda de él
    if (doc === d) { const x = (id) => r.tarjetas.find((c) => c.id === id).x; if (!(x(gu) < x(pa) && x(ic) < x(pa))) throw new Error("los tíos no están del lado del padre"); }
  }
  return true;
});

await prueba("el árbol: cada grupo de hermanos va junto (aunque se añadieran en otro orden), los abuelos sobre todos sus hijos y cada rama llega al medallón de su persona, no a las alianzas", () => {
  const RM = crz.RZ.modelo, Wd = crz.RZ.arbol.W;
  const d = { personas: [], familias: [], lugares: [], fuentes: [], documentos: [], ajustes: {} };
  const np = (nombre, sexo) => RM.nuevaPersona(d, { nombre, apellidos: "", sexo }).id;
  const yo = np("Alberto", "h"); d.ajustes.yo = yo;
  const pa = np("Laurentino", "h"), ma = np("María José", "m"); RM.ponerPadre(d, yo, pa); RM.ponerPadre(d, yo, ma);
  const ab = np("Abuelo", "h"), aba = np("Isabel", "m"); RM.ponerPadre(d, pa, ab); RM.ponerPadre(d, pa, aba);
  // Primero las hermanas de la abuela y sus hijos (con pareja y nietos); luego, los tíos
  const de = np("Demetria", "m"); RM.ponerHermano(d, aba, de);
  const mf = np("María del Carmen", "m"); RM.ponerHermano(d, aba, mf); RM.ponerPareja(d, mf, np("Carlos", "h"));
  RM.ponerHermano(d, aba, np("Dámaso", "h"));
  const mm = np("María del Carmen M.", "m"); RM.ponerHijo(d, mf, mm); RM.ponerPareja(d, mm, np("Joaquín", "h"));
  RM.ponerHijo(d, mm, np("Jorge", "h")); RM.ponerHijo(d, mf, np("Marina", "m")); RM.ponerHijo(d, mf, np("Carlos M.", "h"));
  const gu = np("Guadalupe", "m"); RM.ponerHijo(d, ab, gu); RM.ponerPareja(d, gu, np("José", "h")); RM.ponerHijo(d, gu, np("Mario", "h"));
  const ic = np("Isabel C.", "m"); RM.ponerHijo(d, ab, ic); RM.ponerPareja(d, ic, np("Francisco José", "h")); RM.ponerHijo(d, ic, np("Miguel", "h"));
  const fc = np("Francisco", "h"); RM.ponerHijo(d, ab, fc);
  const r = crz.RZ.arbol.disponer(d, yo, { todos: true });
  const t = (id) => r.tarjetas.find((c) => c.id === id), nom = (id) => d.personas.find((p) => p.id === id).nombre;
  // En la fila del padre, entre sus hermanos no se mete nadie que no sea de ellos (sus parejas)
  const hermanos = [gu, ic, fc, pa], suyos = new Set(hermanos.concat(hermanos.flatMap((h) => RM.familiasComoConyuge(d, h).map((f) => RM.otro(f, h)).filter(Boolean))));
  const xs = hermanos.map((h) => t(h).x), a0 = Math.min(...xs), a1 = Math.max(...xs);
  const intruso = r.tarjetas.find((c) => c.y === t(pa).y && c.x > a0 && c.x < a1 && !suyos.has(c.id));
  if (intruso) throw new Error(nom(intruso.id) + " se mete entre los hermanos del padre");
  // Los abuelos, centrados sobre sus cuatro hijos
  const cAbuelos = (t(ab).x + t(aba).x + Wd) / 2, cHijos = (a0 + a1 + Wd) / 2;
  if (Math.abs(cAbuelos - cHijos) > 1) throw new Error("los abuelos no están sobre sus hijos: " + Math.round(cAbuelos) + " / " + Math.round(cHijos));
  // Toda rama que llega a la fila de una persona, por encima de su medallón, llega a su centro
  for (const q of r.ramas) {
    const c = r.tarjetas.find((c) => Math.abs(q[7] - c.y) < 0.5 && q[6] > c.x - 1 && q[6] < c.x + Wd + 1);
    if (c && Math.abs(q[6] - (c.x + Wd / 2)) > 1) throw new Error("la rama a " + nom(c.id) + " no llega a su medallón (" + Math.round(q[6] - c.x - Wd / 2) + ")");
  }
  return true;
});

await prueba("el árbol: los casados llevan dos alianzas en su nudo; las parejas y los separados, el nudo de siempre", () => {
  const RM = crz.RZ.modelo;
  const d = { personas: [], familias: [], lugares: [], fuentes: [], documentos: [], ajustes: {} };
  const np = (nombre, sexo) => RM.nuevaPersona(d, { nombre, apellidos: "", sexo }).id;
  const yo = np("Yo", "h"); d.ajustes.yo = yo;
  const pa = np("Padre", "h"), ma = np("Madre", "m"); RM.ponerPadre(d, yo, pa); RM.ponerPadre(d, yo, ma);
  const her = np("Hermana", "m"); RM.ponerHermano(d, yo, her); RM.ponerPareja(d, her, np("Cuñado", "h"));
  RM.ponerPareja(d, yo, np("Novia", "m"));
  const ab = np("Abuelo", "h"); RM.ponerPadre(d, pa, ab);
  const ex = np("Tío", "h"); RM.ponerHijo(d, ab, ex);
  RM.ponerPareja(d, ex, np("Exmujer", "m"));
  const fam = (a) => d.familias.find((f) => f.conyuges.includes(a) && f.conyuges.filter(Boolean).length === 2);
  fam(yo).tipo = "pareja";
  fam(ex).separacion = "1990";
  const r = crz.RZ.arbol.disponer(d, yo, { todos: true });
  const con = r.nudos.filter((n) => n[2]).length, sin = r.nudos.filter((n) => !n[2]).length;
  // Casados: los padres y la hermana con su marido. Sin alianzas: yo con mi novia y el tío separado
  if (con !== 2 || sin !== 2) throw new Error("alianzas " + con + ", nudos " + sin);
  return true;
});

await prueba("Raíces: el alias (el mote) se limpia, se busca y pasa por GEDCOM (NICK)", () => {
  const RM = crz.RZ.modelo;
  const d = { personas: [], familias: [], lugares: [], fuentes: [], documentos: [], ajustes: {} };
  const p = RM.nuevaPersona(d, { nombre: "Laurentino", apellidos: "Casado", sexo: "h", alias: " «Lauri» " });
  d.ajustes.yo = p.id;
  if (RM.alias(p) !== "Lauri" || !RM.buscable(p).includes("Lauri")) throw new Error("alias " + RM.alias(p));
  if (RM.alias({ nombre: "X" }) !== "") throw new Error("sin alias");
  const ged = RZG.escribir(d, { usuario: "prueba" });
  if (!/2 NICK «?Lauri/.test(ged)) throw new Error("no sale NICK");
  const v = RZG.leer(ged).personas[0];
  if (RM.alias(v) !== "Lauri") throw new Error("no vuelve: " + v.alias);
  // Un GEDCOM de fuera, con el NICK en el nombre
  const w = RZG.leer("0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Josefa /Herrero/\n2 NICK la Pepa\n0 TRLR\n").personas[0];
  if (w.alias !== "la Pepa") throw new Error("NICK de fuera: " + w.alias);
  return true;
});

await prueba("Raíces: la cinta lleva nombre y primer apellido, nacimiento y defunción con su cruz, y se adapta si no cabe", () => {
  const c = crz.RZ.arbol.cinta, F = crz.RZ.fechas;
  if (F.corta("1965-06-11") !== "11 jun 1965" || F.corta("1965-06") !== "jun 1965" || F.corta("~1890") !== "h. 1890" || F.corta("1880/1890") !== "h. 1880") throw new Error("fechas cortas");
  const p = (x) => Object.assign({ nombre: "", apellidos: "", nacimiento: { fecha: "" }, defuncion: { fecha: "" }, fallecida: false }, x);
  const a = c(p({ nombre: "Laurentino", apellidos: "Casado Fariñas", nacimiento: { fecha: "1965" }, defuncion: { fecha: "2024" }, fallecida: true }));
  if (a.nombre !== "Laurentino Casado" || a.lineas.join("|") !== "n. 1965 · † 2024" || a.letra !== 13.5) throw new Error("corta: " + JSON.stringify(a));
  const b = c(p({ nombre: "José", apellidos: "Martín", nacimiento: { fecha: "1925-03-12" }, defuncion: { fecha: "2004-11-03" }, fallecida: true }));
  if (b.lineas.join("|") !== "n. 12 mar 1925|† 3 nov 2004") throw new Error("dos líneas: " + b.lineas.join("|"));
  const e = c(p({ nombre: "Isabel", apellidos: "Fariñas", fallecida: true }));
  if (e.lineas.join("|") !== "†") throw new Error("solo la cruz: " + e.lineas.join("|"));
  const v = c(p({ nombre: "Lucía", apellidos: "Martín", nacimiento: { fecha: "1990-05-14" } }), true);
  if (v.lineas.join("|") !== "Tú · n. 14 may 1990") throw new Error("tú: " + v.lineas.join("|"));
  const l = c(p({ nombre: "Bartolomé", apellidos: "Constantinopolitano" })), m = c(p({ nombre: "Maximiliano", apellidos: "Fernández-Villaverde" }));
  if (!(l.letra < 13.5 && l.letra >= 9.5 && m.letra < 13.5 && m.letra > l.letra - 3)) throw new Error("letra: " + l.letra + " " + m.letra);
  return true;
});

await prueba("Raíces: la familia del padre a la izquierda y la de la madre a la derecha, con el apellido de los cuatro abuelos (y sin lemas)", () => {
  const RM = crz.RZ.modelo;
  const d = { personas: [], familias: [], lugares: [], fuentes: [], documentos: [], ajustes: {} };
  const np = (nombre, apellidos, sexo) => RM.nuevaPersona(d, { nombre, apellidos, sexo }).id;
  const yo = np("Alberto", "Casado Vadillo", "h"); d.ajustes.yo = yo;
  const pa = np("Laurentino", "Casado Fariñas", "h"), ma = np("María José", "Vadillo Baeza", "m"); RM.ponerPadre(d, yo, pa); RM.ponerPadre(d, yo, ma);
  const ab = np("Laurentino", "Casado Araújo", "h"), aba = np("Isabel", "Fariñas Esteban", "m"); RM.ponerPadre(d, pa, ab); RM.ponerPadre(d, pa, aba);
  const am = np("Francisco", "Vadillo Gil", "h"), ama = np("Elena", "Baeza Ruiz", "m"); RM.ponerPadre(d, ma, am); RM.ponerPadre(d, ma, ama);
  // Tíos, primos y tíos abuelos de las dos ramas, con sus parejas
  const tp = np("Guadalupe", "Casado Fariñas", "m"); RM.ponerHijo(d, ab, tp); RM.ponerPareja(d, tp, np("José", "Muñoz", "h")); const pp = np("Mario", "Muñoz Casado", "h"); RM.ponerHijo(d, tp, pp);
  const tap = np("María del Carmen", "Fariñas Esteban", "m"); RM.ponerHermano(d, aba, tap);
  const tm = np("Rosa", "Vadillo Baeza", "m"); RM.ponerHijo(d, am, tm); RM.ponerPareja(d, tm, np("Andrés", "Gil", "h")); const pm = np("Lucas", "Gil Vadillo", "h"); RM.ponerHijo(d, tm, pm);
  const tam = np("Ramón", "Baeza Ruiz", "h"); RM.ponerHermano(d, ama, tam);
  const r = crz.RZ.arbol.disponer(d, yo, { todos: true });
  const x = (id) => r.tarjetas.find((t) => t.id === id).x, cx = x(yo);
  const izq = [pa, ab, aba, tp, pp, tap].filter((id) => !(x(id) < cx)), der = [ma, am, ama, tm, pm, tam].filter((id) => !(x(id) > cx));
  if (izq.length || der.length) throw new Error("de lado: " + izq.concat(der).map((id) => d.personas.find((p) => p.id === id).nombre).join(", "));
  // Lo de la madre, todo a la derecha de lo del padre
  if (Math.max(...[pa, ab, aba, tp, pp, tap].map(x)) >= Math.min(...[ma, am, ama, tm, pm, tam].map(x))) throw new Error("las dos mitades se mezclan");
  const linajes = r.linajes.map((l) => l.texto).join("|");
  if (linajes !== "Casado|Fariñas|Vadillo|Baeza") throw new Error("linajes: " + linajes);
  // Sin abuelos, ninguna cinta de linaje; y ya no hay lemas «Familia …»
  const solo = { personas: [], familias: [], lugares: [], fuentes: [], documentos: [], ajustes: {} };
  const s1 = RM.nuevaPersona(solo, { nombre: "Ana", apellidos: "Prieto López", sexo: "m" }).id;
  const r2 = crz.RZ.arbol.disponer(solo, s1, { todos: true });
  return !r2.linajes.length && !("lemas" in r);
});

// ── Friki: los nombres y las imágenes ──────────────────────────────────────
console.log("\nFriki: los nombres de las wikis y las imágenes que se dejan pasar");
const cfk = contexto({ FK: {}, URLSearchParams, AbortController });
for (const f of ["util", "fuentes"]) vm.runInContext(leer("apps/friki/src/js/" + f + ".js"), cfk);
const FKF = cfk.FK.fuentes;
await prueba("la realidad sale del título y en castellano", () => {
  const v = (t) => { const p = FKF.partes(t); return p.nombre + "|" + p.realidad; };
  return v("James Howlett (Earth-616)") === "James Howlett|Tierra-616" && v("Bruce Wayne (Prime Earth)") === "Bruce Wayne|Tierra Prima"
    && v("Krypto (New Earth)") === "Krypto|Nueva Tierra" && v("Wolverine (Logan) (Earth-90126)") === "Wolverine (Logan)|Tierra-90126" && v("Mjolnir") === "Mjolnir|";
});
await prueba("en los otros mundos el paréntesis se queda tal cual, y no hay «realidad» de desambiguación", () => {
  const v = (t, w) => { const p = FKF.partes(t, w); return p.nombre + "|" + p.realidad; };
  return v("Boromir (disambiguation)", "tolkien") === "Boromir|" && v("Aragorn II", "tolkien") === "Aragorn II|"
    && v("Pikachu (Pokémon)", "pokemon") === "Pikachu|Pokémon" && v("Neytiri", "avatar") === "Neytiri|"
    && v("Luke Skywalker/Legends", "starwars") === "Luke Skywalker|Leyendas" && v("Millennium Falcon (novel)/Legends", "starwars") === "Millennium Falcon|novel · Leyendas";
});
await prueba("los siete mundos, cada uno con su wiki, su sello y su web", () => {
  const malos = FKF.ORDEN.filter((w) => { const W = FKF.WIKIS[w]; return !W.sello || !W.nombre || !/^https:\/\//.test(W.api) || !/^https:\/\//.test(W.web) || !/^(es|en)$/.test(W.idioma); });
  if (malos.length) throw new Error(malos.join(", "));
  return FKF.ORDEN.join(",") === "marvel,dc,starwars,pokemon,avatar,harrypotter,tolkien";
});
await prueba("la política de seguridad deja hablar con todas las wikis, y con nada más", () => {
  const csp = leer("apps/friki/index.html").match(/connect-src ([^;]+)/)[1].split(/\s+/);
  const hosts = new Set();
  for (const w of FKF.ORDEN) { const W = FKF.WIKIS[w]; for (const u of [W.api, W.es]) if (u) hosts.add(new URL(u).origin); }
  hosts.add("https://es.wikipedia.org"); hosts.add("https://en.wikipedia.org");
  const faltan = [...hosts].filter((h) => !csp.includes(h)), sobran = csp.filter((h) => !hosts.has(h));
  if (faltan.length || sobran.length) throw new Error("faltan " + faltan.join(" ") + " · sobran " + sobran.join(" "));
  return true;
});
await prueba("solo pasan las imágenes de las wikis, y a un tamaño razonable", () => {
  const ok = FKF.imagen("https://static.wikia.nocookie.net/marveldatabase/images/3/35/Wolverine.jpg/revision/latest?cb=2026", 160);
  return ok === "https://static.wikia.nocookie.net/marveldatabase/images/3/35/Wolverine.jpg/revision/latest/scale-to-width-down/160?cb=2026"
    && FKF.imagen("https://upload.wikimedia.org/wikipedia/commons/a/ab/X.png") !== ""
    && FKF.imagen("https://images.wikidexcdn.net/mwuploads/wikidex/thumb/7/77/latest/20150621181250/Pikachu.png/160px-Pikachu.png", 400)
      === "https://images.wikidexcdn.net/mwuploads/wikidex/thumb/7/77/latest/20150621181250/Pikachu.png/400px-Pikachu.png"
    && FKF.imagen("https://images.wikidexcdn.net.malo.com/a.png") === ""
    && ["http://static.wikia.nocookie.net/a.jpg", "https://static.wikia.nocookie.net.malo.com/a.jpg", "https://malo.com/a.jpg", "javascript:alert(1)",
      "https://static.wikia.nocookie.net/a.jpg\"onerror=\"x", "data:image/png;base64,AAAA", "", null].every((x) => FKF.imagen(x) === "");
});

// ── Ecom: márgenes, beneficio, objetivos, calendario y dos a la vez ────────
console.log("\nEcom: márgenes, beneficio, objetivos, calendario y dos a la vez");
const cec = contexto({ EC: {}, setInterval() {}, navigator: { onLine: false },
  document: { addEventListener() {}, visibilityState: "visible" }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
cec.addEventListener = () => {};
for (const f of ["util", "modelo", "almacen"]) vm.runInContext(leer("apps/ecom/src/js/" + f + ".js"), cec);
const ECM = cec.EC.modelo, ECA = cec.EC.almacen, ECU = cec.EC.u;
cec.EC.app = { render() {}, pintarEstado() {} };
await prueba("el margen y el ROAS con el que no se pierde", () => {
  const m = ECM.margen({ coste: 8.4, envio: 3.9, precio: 29.95 });
  const r = ECM.roasEquilibrio({ coste: 8.4, envio: 3.9, precio: 29.95 });
  return Math.abs(m.eur - 17.65) < 1e-9 && Math.abs(m.pct - 17.65 / 29.95) < 1e-9 && m.sabe && Math.abs(r - 29.95 / 17.65) < 1e-9
    && !ECM.margen({ precio: 10 }).sabe && isNaN(ECM.roasEquilibrio({ coste: 20, precio: 10 }))
    && ECM.euros(1250).replace(/\s/g, " ") === "1250 €" && ECM.euros(12.9).replace(/\s/g, " ") === "12,90 €" && ECM.euros(-3.5).replace(/\s/g, " ") === "-3,50 €";
});
const ecDoc = () => Object.assign(ECA.nuevo(), {
  pedidos: [
    { id: "a", fecha: "2026-12-02", precio: 50, coste: 20, comision: 2, estado: "entregado", cantidad: 2 },
    { id: "b", fecha: "2026-12-10", precio: 30, coste: 12, comision: 1, estado: "devuelto", perdida: 5, cantidad: 1 },
    { id: "c", fecha: "2026-11-30", precio: 99, coste: 10, comision: 0, estado: "entregado" },
  ],
  gastos: [
    { id: "g1", fecha: "2026-12-05", importe: 10, categoria: "anuncios", pagado: "alberto" },
    { id: "g2", fecha: "2026-12-06", importe: 4, categoria: "muestras", pagado: "hafsa" },
    { id: "g3", fecha: "2026-11-06", importe: 100, categoria: "anuncios", pagado: "hafsa" },
  ],
});
await prueba("el beneficio del mes: pedidos, devoluciones y gastos", () => {
  const r = ECM.periodo(ecDoc(), "2026-12-01", "2026-12-31");
  // 50 cobrados − (20+2) − (12+1+5 de la devolución) − 14 de gastos
  return r.pedidos === 1 && r.devueltos === 1 && r.unidades === 2 && r.facturacion === 50 && r.costes === 40 && r.gastos === 14 && r.beneficio === -4
    && r.anuncios === 10 && r.roas === 5;
});
await prueba("lo que ha puesto cada uno en gastos", () => {
  const eq = [{ usuario: "alberto", nombre: "Alberto" }, { usuario: "hafsa", nombre: "Hafsa" }];
  const mes = ECM.pagadoPor(ecDoc(), eq, "2026-12-01", "2026-12-31"), todo = ECM.pagadoPor(ecDoc(), eq, "", "");
  return mes.personas[0].total === 10 && mes.personas[1].total === 4 && todo.personas[1].total === 104 && ECM.nombreDe(eq, "todos") === "Los dos";
});
await prueba("los objetivos se calculan solos y dicen si vais a tiempo", () => {
  const d = ecDoc(), h = ECM.hoy();
  const auto = ECM.avance(d, { tipo: "facturacion", meta: 100, desde: "2026-12-01", hasta: "2026-12-31" });
  const mano = ECM.avance(d, { tipo: "manual", meta: 10, actual: 10 });
  // Un plazo que empezó hace 9 días y acaba dentro de 10, sin nada hecho: hay que apretar
  const lento = ECM.avance(d, { tipo: "pedidos", meta: 10, desde: ECU.masDias(h, -9), hasta: ECU.masDias(h, 10) });
  return auto.valor === 50 && auto.fraccion === 0.5 && auto.unidad === "€" && mano.conseguido && lento.ritmo === "lento"
    && ECM.valorObjetivo(1500, "€") === ECM.euros(1500) && ECM.valorObjetivo(7, "pedidos") === "7 pedidos";
});
await prueba("el calendario: cada cosa en su día, las fases todos los que duran, y el filtro de quién", () => {
  const d = Object.assign(ECA.nuevo(), {
    tareas: [{ id: "t1", titulo: "A", fecha: "2026-12-03", quien: "alberto" }, { id: "t2", titulo: "B", fecha: "2026-12-03", quien: "hafsa" }, { id: "t3", titulo: "C", fecha: "2026-12-04", quien: "todos" }],
    campanas: [{ id: "c1", titulo: "V", fecha: "2026-12-04", quien: "hafsa" }],
    fases: [{ id: "f1", nombre: "F", inicio: "2026-11-29", fin: "2026-12-02" }],
  });
  const todo = ECM.delRango(d, "2026-12-01", "2026-12-07"), mio = ECM.delRango(d, "2026-12-01", "2026-12-07", { quien: "alberto" });
  return todo["2026-12-03"].length === 2 && todo["2026-12-04"].length === 2 && todo["2026-12-01"][0].tipo === "fase" && todo["2026-12-02"][0].ultimo
    && !todo["2026-12-01"][0].primero && !todo["2026-11-30"] && mio["2026-12-03"].length === 1 && mio["2026-12-04"].length === 1;
});
await prueba("las fases típicas: seis, en orden, la primera en marcha", () => {
  const f = ECM.fasesTipicas("2027-01-04");
  return f.length === 6 && f[0].inicio === "2027-01-04" && f[0].estado === "haciendo" && f.every((x, i) => x.fin >= x.inicio && (!i || x.inicio >= f[i - 1].inicio));
});
await prueba("dos a la vez: se junta lo de los dos, gana el último cambio de cada cosa y lo borrado no vuelve", () => {
  const base = Object.assign(ECA.nuevo(), { tareas: [{ id: "x", titulo: "Común", mod: 1, creado: 1 }, { id: "y", titulo: "Se borra", mod: 1, creado: 1 }] });
  const alberto = JSON.parse(JSON.stringify(base)), hafsa = JSON.parse(JSON.stringify(base));
  alberto.tareas.push({ id: "a", titulo: "De Alberto", mod: 5, creado: 5 });
  alberto.tareas[0] = Object.assign({}, alberto.tareas[0], { titulo: "Cambiada por Alberto", mod: 3 });
  hafsa.tareas[0] = Object.assign({}, hafsa.tareas[0], { titulo: "Cambiada por Hafsa", mod: 4 });
  hafsa.productos.push({ id: "p", nombre: "De Hafsa", mod: 6, creado: 6 });
  hafsa.tareas = hafsa.tareas.filter((t) => t.id !== "y"); hafsa.borrados.y = 7;
  const j = ECA.fusionar(alberto, hafsa), k = ECA.fusionar(hafsa, alberto);
  const ver = (d) => d.tareas.map((t) => t.titulo).join("|");
  return ver(j) === ver(k) && ver(j) === "Cambiada por Hafsa|De Alberto" && j.productos.length === 1 && j.borrados.y === 7;
});
await prueba("cada cosa lleva quién la añadió y quién la cambió", () => {
  Object.assign(ECA.S, { usuario: "tienda", yo: { usuario: "hafsa", nombre: "Hafsa" }, doc: ECA.nuevo(), token: null });
  const t = ECA.anadir("tareas", { titulo: "Probar" }, { render: false });
  ECA.S.yo = { usuario: "alberto", nombre: "Alberto" };
  ECA.cambiarItem("tareas", t.id, (x) => { x.estado = "hecha"; }, { render: false });
  const x = ECA.S.doc.tareas[0];
  return !!x.id && x.por === "hafsa" && x.cambio === "alberto" && x.estado === "hecha";
});

// ── El acento como texto en el tema claro ──────────────────────────────────
console.log("\nEl acento en el tema claro");
for (const [app, NS] of [["taberna", "TB"], ["ironrack", "IR"], ["polilingo", "PL"], ["raices", "RZ"], ["ecom", "EC"]]) {
  await prueba(app + ": cualquier acento se lee a 4,5:1 como texto, también sobre su fondo suave", () => {
    const puesto = {};
    const raiz = { style: { setProperty: (k, v) => { puesto[k] = v; } }, setAttribute() {} };
    const ventana = { addEventListener() {} };
    const c = vm.createContext({ window: ventana, document: { documentElement: raiz }, localStorage: { getItem: () => null, removeItem() {} } });
    ventana[NS] = c[NS] = {};
    vm.runInContext(leer("apps/" + app + "/src/js/tema.js"), c);
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (v) => { const [r, g, b] = v.map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contraste = (x, y) => { const [m, n] = [lum(x), lum(y)].sort((p, q) => q - p); return (m + 0.05) / (n + 0.05); };
    const T = ventana[NS].tema, malos = [];
    for (const ac of T.ACENTOS.map((x) => x.color).concat("#ffff00", "#ffffff")) {
      T.aplicar(ac);
      const tinta = rgb(puesto["--tinta-clara"]), suave = rgb(ac).map((x) => x * 0.105 + 255 * 0.895);
      for (const fondo of [[255, 255, 255], rgb("#f6f6f7"), suave]) if (contraste(tinta, fondo) < 4.5) malos.push(ac + " " + contraste(tinta, fondo).toFixed(2));
    }
    if (malos.length) throw new Error(malos.join(", "));
    return /--acento-tinta: var\(--tinta-clara\)/.test(leer("apps/" + app + "/src/css/app.css"));
  });
}

// ── Taberna: las reglas ─────────────────────────────────────────────────────
console.log("\nTaberna: el dado, la vida, el oro y la tienda");
const ct = contexto({ TB: { u: {} }, crypto: globalThis.crypto });
vm.runInContext(leer("apps/taberna/src/js/reglas.js"), ct);
const TR = ct.TB.reglas;
await prueba("la dificultad: fácil 3+, medio 4+, difícil 5+; el bono de los objetos suma", () => {
  const ok = (d, dado, b) => TR.tirar(d, b, dado).exito;
  return ok("facil", 3) && !ok("facil", 2) && ok("medio", 4) && !ok("medio", 3) && ok("dificil", 5) && !ok("dificil", 4) && ok("dificil", 4, 1) &&
    TR.tirar("", 0, 2).exito === null && TR.tirar("medio", 0, 6).critico && TR.tirar("medio", 0, 1).pifia;
});
await prueba("el dado es un d6 de verdad: del 1 al 6, y todos salen", () => {
  const n = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6000; i++) n[TR.d6()]++;
  return n[0] === 0 && n.slice(1).every((x) => x > 850 && x < 1150);
});
await prueba("comprar gasta oro y no deja comprar sin él; la poción cura sin pasar del máximo y se gasta", () => {
  const doc = { objetos: [{ id: "poc", nombre: "Poción", precio: 10, efecto: "curar", valor: 2 }, { id: "esp", nombre: "Espada", precio: 15, efecto: "bono", valor: 1 }, { id: "esc", nombre: "Escudo", precio: 12, efecto: "vida", valor: 2 }] };
  const p = { nombre: "Aria", oro: 30, vida: 3, vidaMax: 6, objetos: [] };
  const e1 = TR.comprar(doc, p, doc.objetos[0]), e2 = TR.comprar(doc, p, doc.objetos[1]), e3 = TR.comprar(doc, p, doc.objetos[2]);
  const bono = TR.bono(doc, p), max = TR.vidaMax(doc, p);
  const cura = TR.usar(doc, p, "poc");
  const q = { nombre: "Lucan", oro: 5, vida: 6, vidaMax: 6, objetos: [] };
  return e1 === null && e2 === null && e3 !== null && e3.includes("le faltan 7") && p.oro === 5 && bono === 1 && max === 6 &&
    cura === 2 && p.vida === 5 && !p.objetos.some((x) => x.objeto === "poc") && TR.comprar(doc, q, doc.objetos[0]).includes("le faltan 5");
});


console.log("\nTaberna: el combate, la crónica y las sesiones");
vm.runInContext(leer("apps/taberna/src/js/cronica.js"), ct);
vm.runInContext(leer("apps/taberna/src/js/combate.js"), ct);
const TC = ct.TB.combate, TK = ct.TB.cronica;
const mesa = () => {
  const d = { personajes: [], objetos: [], mapas: [], tiradas: [], sucesos: [], sesiones: [], borrados: {} };
  const pj = (id, nombre, tipo, vida, extra) => { const p = Object.assign({ id, partida: "P", nombre, tipo, vidaMax: vida, vida, oro: 0, objetos: [], estados: [] }, extra || {}); d.personajes.push(p); return p; };
  const part = { id: "P", nombre: "Prueba" };
  return { d, pj, part };
};
await prueba("la iniciativa ordena de mayor a menor; con empate, antes los jugadores; los turnos saltan a los caídos y cuentan rondas", () => {
  const { d, pj, part } = mesa();
  pj("a", "Aria", "pj", 6); pj("g", "Goblin 1", "criatura", 3, { de: "b1", oro: 2 }); pj("l", "Lucan", "pj", 6);
  const tiradas = { a: 3, g: 5, l: 5 };
  let i = 0; const orden = ["a", "g", "l"];
  TC.empezar(d, part, orden, 1000, () => tiradas[orden[i++]]);
  const ord = part.combate.orden.map((o) => o.id).join();
  const primero = TC.activo(d, part).id;
  d.personajes[0].vida = 0;   // Aria cae: tras Goblin va Lucan, luego vuelve a Lucan (ronda 2) saltando a Aria
  TC.siguiente(d, part, 2000); const segundo = TC.activo(d, part).id;
  const ev = TC.siguiente(d, part, 3000);
  return ord === "l,g,a" && primero === "l" && segundo === "g" && TC.activo(d, part).id === "l" && part.combate.ronda === 2 && ev.some((e) => e.tipo === "ronda" && e.n === 2);
});
await prueba("el envenenado pierde 1 al empezar su turno; el aturdido pierde el turno y se le pasa", () => {
  const { d, pj, part } = mesa();
  const a = pj("a", "Aria", "pj", 6, { estados: ["envenenado"] }), g = pj("g", "Goblin 1", "criatura", 3, { estados: ["aturdido"] });
  let k = 0; TC.empezar(d, part, ["a", "g"], 1000, () => [6, 2][k++]);
  const vidaA = a.vida;
  const ev = TC.siguiente(d, part, 2000);   // le toca al goblin, aturdido: vuelve Aria (ronda 2) y pierde otro
  return vidaA === 5 && ev.some((e) => e.tipo === "aturdido") && TC.activo(d, part).id === "a" && a.vida === 4 && !g.estados.length &&
    d.sucesos.some((s) => TK.texto(s) === "Goblin 1 está aturdido y pierde el turno") && d.sucesos.some((s) => TK.texto(s) === "Aria pierde 1 de vida por el veneno");
});
await prueba("atacar: hay que pasar la defensa del otro; el golpe quita su daño y uno más con un 6; la pifia, según las reglas", () => {
  const { d, pj, part } = mesa();
  const a = pj("a", "Aria", "pj", 6), g = pj("g", "Orco 1", "criatura", 6, { defensa: "dificil", dano: 2 });
  const falla = TC.atacar(d, part, "a", "g", 1000, 4), golpe = TC.atacar(d, part, "a", "g", 1100, 5), crit = TC.atacar(d, part, "a", "g", 1200, 6);
  const orco = TC.atacar(d, part, "g", "a", 1300, 4);   // Aria: defensa medio, el orco quita 2
  const pifiaSin = TC.atacar(d, part, "a", "g", 1400, 1);
  part.reglas = { pifia: "dano" }; const pifiaCon = TC.atacar(d, part, "a", "g", 1500, 1);
  return !falla.exito && falla.dano === 0 && golpe.dano === 1 && crit.dano === 2 && g.vida === 3 && orco.dano === 2 && a.vida === 3 &&
    pifiaSin.autoDano === 0 && pifiaCon.autoDano === 1 && TK.textoTirada(crit) === "Aria ataca a Orco 1: ¡crítico!, −2" && d.tiradas.length === 6;
});
await prueba("al caer la última criatura es victoria; el botín se reparte entre los que siguen en pie y se quitan las caídas del bestiario", () => {
  const { d, pj, part } = mesa();
  pj("a", "Aria", "pj", 6); pj("l", "Lucan", "pj", 6); pj("m", "Mira", "pj", 6, { vida: 0 });
  pj("g1", "Goblin 1", "criatura", 1, { de: "b", oro: 2 }); pj("g2", "Goblin 2", "criatura", 1, { de: "b", oro: 3 }); pj("j", "Jefe", "criatura", 1, { oro: 0 });
  d.mapas.push({ id: "m1", partida: "P", fichas: [{ id: "f1", personaje: "g1", x: 1, y: 1 }, { id: "f2", personaje: "a", x: 2, y: 2 }] });
  TC.empezar(d, part, ["a", "l", "m", "g1", "g2", "j"], 1000, () => 3);
  const antes = TC.situacion(d, part);
  ["g1", "g2", "j"].forEach((id, i) => TC.atacar(d, part, "a", id, 2000 + i, 6));
  const b = TC.botin(d, part), sit = TC.situacion(d, part);
  const fin = TC.terminar(d, part, { repartir: true, quitarCaidas: true }, 3000);
  const aria = d.personajes.find((p) => p.id === "a"), lucan = d.personajes.find((p) => p.id === "l");
  return antes === null && sit === "victoria" && b.total === 5 && aria.oro + lucan.oro === 5 && Math.abs(aria.oro - lucan.oro) === 1 && fin.quitadas.slice().sort().join() === "g1,g2" &&
    !d.personajes.some((p) => p.id === "g1") && d.personajes.some((p) => p.id === "j") && d.mapas[0].fichas.length === 1 && d.borrados.g1 === 3000 && part.combate === null;
});
await prueba("del bestiario salen criaturas numeradas que siguen la cuenta", () => {
  const { d, part } = mesa();
  const pl = { id: "b", nombre: "Goblin", vidaMax: 3, defensa: "medio", dano: 1, oro: 2 };
  TC.sacar(d, part, pl, 2, 1000); const mas = TC.sacar(d, part, pl, 1, 2000);
  return d.personajes.map((p) => p.nombre).join() === "Goblin 1,Goblin 2,Goblin 3" && mas[0].vida === 3 && mas[0].tipo === "criatura" && mas[0].de === "b";
});
await prueba("la crónica junta los toques seguidos; la sesión numera y resume tiradas, caídas y oro", () => {
  const { d, pj, part } = mesa();
  const a = pj("a", "Aria", "pj", 6, { oro: 10 }), g = pj("g", "Goblin 1", "criatura", 2);
  const s1 = TK.empezarSesion(d, "P", 1000); TK.terminarSesion(d, s1, 1500);
  const s2 = TK.empezarSesion(d, "P", 2000);
  TK.vida(d, a, -1, 2100); TK.vida(d, a, -1, 2200); TK.vida(d, a, -1, 2300);
  TK.oro(d, a, 7, 2400);
  TC.atacar(d, part, "a", "g", 2500, 6);
  TK.vida(d, a, -1, 2600);   // tras una tirada ya no se junta
  TK.vida(d, a, -9, 2700);
  TK.apuntar(d, { partida: "P", tipo: "compra", quien: "a", nombre: "Aria", objeto: "Espada", precio: 5 }, 2800);
  const lineas = TK.cronica(d, "P", s2.inicio, null).map(TK.linea);
  const r = TK.resumenTexto(TK.resumen(d, "P", s2.inicio, null));
  return s2.numero === 2 && TK.abierta(d, "P") === s2 && lineas[0] === "Aria pierde 3 de vida" && lineas[1] === "Aria gana 7 de oro" && lineas[2] === "Aria ataca a Goblin 1: ¡crítico!, −2" &&
    lineas[3] === "Goblin 1 cae derrotado" && lineas[4] === "Aria pierde 3 de vida" && lineas[5] === "Aria cae fuera de combate" && lineas[6] === "Aria compra Espada por 5 de oro" &&
    r[0] === "1 tirada · 1 crítico" && r.includes("Derrotados: Goblin 1") && r.includes("Aria cayó") && r.includes("Oro: Aria +2");
});

console.log("\nTaberna: la pantalla de los jugadores");
// pantalla.js con lo justo alrededor (sin BroadcastChannel no abre canal)
const tele = { doc: null, partida: null, mapa: null };
Object.assign(ct.TB, {
  almacen: { S: tele, cambiarAjustes() {} }, acc: {}, ui: { aviso() {} }, tema: { actual: () => "#f6b94b" },
  partida: { actual: () => tele.partida },
  mapa: { actual: () => tele.mapa, svgMapa: (m, b, o) => (o && o.publico ? "<svg publico>" : "<svg>") },
  personajes: { iniciales: (n) => n.slice(0, 1), lista: () => tele.doc.personajes },
});
vm.runInContext(leer("apps/taberna/src/js/pantalla.js"), ct);
const TP = ct.TB.pantalla;
await prueba("cada tirada se cuenta para el dado en grande: golpe, crítico, pifia y tirada con dificultad", () => {
  const golpe = TP.describir({ tipo: "ataque", dado: 6, critico: true, dano: 2, cae: true, nombre: "Aria", objetivoNombre: "Goblin 1" });
  const falla = TP.describir({ tipo: "ataque", dado: 1, pifia: true, dano: 0, nombre: "Lucan", objetivoNombre: "Goblin 2" });
  const t = TP.describir({ tipo: "tirada", dado: 3, bono: 1, total: 4, dificultad: "medio", exito: true, nombre: "Mira", motivo: "Saltar" });
  const libre = TP.describir({ tipo: "tirada", dado: 5, total: 5, exito: null });
  return golpe.titulo === "¡Crítico!" && golpe.clase === "ok" && golpe.detalle === "Aria ataca a Goblin 1 · −2, y cae" &&
    falla.titulo === "Pifia" && falla.clase === "mal" && t.titulo === "Éxito" && t.detalle === "Mira · Saltar · 3 + 1 = 4 · medio 4+" &&
    libre.titulo === "5" && libre.detalle === "Máster";
});
await prueba("la tele no ve a los escondidos, ni la vida de las criaturas, y el mapa le llega sin secretos", () => {
  const { d, pj, part } = mesa();
  d.ajustes = {};
  pj("a", "Aria", "pj", 6, { estados: ["envenenado"] }); pj("g1", "Goblin 1", "criatura", 3); pj("g2", "Goblin 2", "criatura", 3, { estados: ["escondido"] });
  tele.doc = d; tele.partida = part; tele.mapa = { nombre: "La cripta" };
  const fuera = TP.estado();
  TC.empezar(d, part, ["a", "g1", "g2"], 1000, () => 3);
  const e = TP.estado();
  const g = e.lista.find((x) => x.nombre === "Goblin 1"), a = e.lista.find((x) => x.nombre === "Aria");
  tele.partida = null; const vacio = TP.estado();
  tele.doc = null;
  return fuera.combate === null && fuera.lista.map((x) => x.nombre).join() === "Aria" && e.lista.length === 2 && !e.lista.some((x) => x.nombre === "Goblin 2") &&
    g.vida === null && g.max === null && a.vida === 5 && a.max === 6 && a.activo && a.estados[0].nombre === "Envenenado" && e.mapa.svg === "<svg publico>" &&
    e.combate.ronda === 1 && e.combate.activo && !JSON.stringify(e).includes("escondido") && vacio.vacio === true;
});

console.log("\nTaberna: la visión, la luz, la regla y las áreas");
vm.runInContext(leer("apps/taberna/src/js/vision.js"), ct);
const TV = ct.TB.vision;
// Dos salas (x 1–4 y x 6–10) con un muro en x = 5 y una puerta en (5, 3)
const salas = (puerta) => ({ ancho: 12, alto: 7, celdas: ["mmmmmmmmmmmm", "mssssmsssssm", "mssssmsssssm", "mssss" + puerta + "sssssm", "mssssmsssssm", "mssssmsssssm", "mmmmmmmmmmmm"].join("") });
const ve = (v, x, y) => !!v[y * 12 + x];
await prueba("los muros y la puerta cerrada tapan la vista; abierta, se ve la otra sala; la sala se ve entera, esquinas incluidas", () => {
  const cerrada = TV.visibles(salas("p"), [{ x: 2, y: 3 }], [], false), abierta = TV.visibles(salas("o"), [{ x: 2, y: 3 }], [], false);
  const sala = [1, 2, 3, 4].every((x) => [1, 2, 3, 4, 5].every((y) => ve(cerrada, x, y)));
  return sala && ve(cerrada, 0, 0) && ve(cerrada, 5, 6) && ve(cerrada, 5, 3) && !ve(cerrada, 7, 3) && !ve(cerrada, 10, 1) &&
    ve(abierta, 7, 3) && ve(abierta, 10, 3) && !ve(abierta, 7, 1) && TV.linea(salas("p"), 2, 3, 4, 3) && !TV.linea(salas("p"), 2, 3, 7, 3);
});
await prueba("a oscuras: lo de al lado y lo alumbrado; lo visto queda explorado (la niebla se quita y no vuelve)", () => {
  const m = salas("o"), sin = TV.visibles(m, [{ x: 2, y: 3 }], [], true), con = TV.visibles(m, [{ x: 2, y: 3 }], [{ x: 2, y: 3, radio: 2 }], true);
  const lejos = TV.visibles(m, [{ x: 2, y: 3 }], [{ x: 9, y: 3, radio: 1 }], true);   // una luz en la otra sala, vista por la puerta
  const n0 = "1".repeat(84), n1 = TV.explorar(n0, sin), n2 = TV.explorar(n1, TV.visibles(m, [{ x: 9, y: 3 }], [], true));
  const cuenta = (v) => v.reduce((t, x) => t + x, 0);
  return cuenta(sin) === 9 && ve(sin, 3, 4) && !ve(sin, 4, 3) && ve(con, 4, 3) && ve(con, 1, 1) && !ve(con, 2, 0) &&
    ve(lejos, 9, 3) && ve(lejos, 8, 3) && !ve(lejos, 7, 1) && n1.split("").filter((x) => x === "0").length === 9 && n2[3 * 12 + 2] === "0" && n2[3 * 12 + 9] === "0";
});
await prueba("la regla cuenta casillas (una diagonal es 1); el círculo y el cono de 90° pillan lo suyo", () => {
  const circulo = TV.area("circulo", { x: 5, y: 5 }, { x: 6, y: 5 }, 12, 12), cono = TV.area("cono", { x: 2, y: 3 }, { x: 5, y: 3 }, 12, 7);
  const en = (xs, x, y, w) => xs.indexOf(y * w + x) >= 0;
  return TV.medir({ x: 1, y: 1 }, { x: 4, y: 3 }) === 3 && TV.medir({ x: 2, y: 2 }, { x: 2, y: 2 }) === 0 && circulo.length === 9 &&
    en(cono, 5, 3, 12) && en(cono, 4, 1, 12) && !en(cono, 2, 3, 12) && !en(cono, 1, 3, 12) && !en(cono, 3, 1, 12) && TV.area("cono", { x: 1, y: 1 }, { x: 1, y: 1 }, 5, 5).length === 0;
});
await prueba("la antorcha da luz a 4 casillas; con dos cosas que alumbran vale la mejor, no se suman", () => {
  const doc = { objetos: [{ id: "an", efecto: "luz", valor: 4 }, { id: "fa", efecto: "luz", valor: 6 }, { id: "es", efecto: "bono", valor: 1 }] };
  const antorcha = TR.TIENDA.find((o) => o.nombre === "Antorcha");
  return TR.luz(doc, { objetos: [{ objeto: "an", cantidad: 3 }] }) === 4 && TR.luz(doc, { objetos: [{ objeto: "an" }, { objeto: "fa" }] }) === 6 &&
    TR.luz(doc, { objetos: [{ objeto: "es" }] }) === 0 && antorcha.efecto === "luz" && antorcha.valor === 4;
});

console.log("\nTaberna: el dibujo del mapa");
vm.runInContext(leer("apps/taberna/src/js/dibujo.js"), ct);
const TD = ct.TB.dibujo;
await prueba("un trazo a mano se simplifica y se dibuja como una curva suave que pasa por sus puntos", () => {
  const recta = Array.from({ length: 30 }, (_, i) => [i / 10, 2]), curva = Array.from({ length: 40 }, (_, i) => [i / 4, 3 + Math.sin(i / 6) * 2]);
  const s1 = TD.simplificar(recta, 0.12), s2 = TD.simplificar(curva, 0.12), d = TD.trazo([[0, 0], [1, 1], [2, 0]]);
  return s1.length === 2 && s2.length > 4 && s2.length < 20 && s2[0] === curva[0] && s2[s2.length - 1] === curva[39] &&
    d.startsWith("M0 0C") && d.includes(" 32 32C") && d.endsWith(" 64 0") && TD.trazo([[1, 1]]) === "";
});
await prueba("el terreno sale en manchas por capas (solo las que hay), con árboles, puertas giradas según el muro y los trazos", () => {
  const m = { ancho: 6, alto: 4, celdas: "mmpmmm" + "hhcbbh" + "aahhhh" + "mpmhhh" };
  const t = TD.terreno(m, { celdas: m.celdas, trazos: [{ tipo: "rio", ancho: 1, puntos: [[0, 0], [3, 2]] }] }, { rapido: true });
  const v = TD.terreno({ ancho: 3, alto: 3, celdas: "sms" + "pss" + "msm" }, null, {});   // puerta con muro debajo: va de arriba abajo
  const giros = (x) => (x.capas.match(/rotate\((\d+)/g) || []).map((r) => r.slice(7));
  return t.defs.includes('id="k-h"') && t.defs.includes('id="k-a"') && t.defs.includes('id="k-m"') && !t.defs.includes('id="k-l"') && t.defs.includes('id="k-s"') &&
    (t.capas.match(/url\(#g-copa\)/g) || []).length === 1 && t.capas.includes("stroke=\"url(#tx-a)\"") && !t.capas.includes("f-grano") && v.capas.includes("f-grano") &&
    giros(t).join() === "0,0" && giros(v).join() === "90" && TD.azar(3, 4, 1) === TD.azar(3, 4, 1) && TD.azar(3, 4, 1) !== TD.azar(4, 3, 1);
});

console.log("\nTaberna: las invitaciones (la parte sin WebRTC)");
const cr = contexto({ location: { hostname: "localhost", host: "localhost:4500", protocol: "http:" }, localStorage: { getItem: () => null } });
vm.runInContext(leer("apps/taberna/src/js/red.js"), cr);
const TRed = cr.TB.red;
await prueba("el enlace lleva una sala y una clave al azar, con la forma que se espera", () => {
  const salas = new Set(Array.from({ length: 50 }, () => TRed.nuevaSala())), claves = new Set(Array.from({ length: 50 }, () => TRed.nuevaClave()));
  return salas.size === 50 && claves.size === 50 && [...salas].every(TRed.salaValida) && [...claves].every(TRed.claveValida) &&
    !TRed.salaValida("ABC") && !TRed.salaValida("0123456789abcdeg") && !TRed.claveValida("corta") && !TRed.claveValida("a".repeat(21) + "=") &&
    TRed.idMaster("0123456789abcdef") === "taberna-0123456789abcdef";
});
await prueba("del secreto del jugador solo se guarda su huella: siempre la misma, distinta para cada secreto", async () => {
  const a = await TRed.huella("secreto-de-lucia-1234"), b = await TRed.huella("secreto-de-lucia-1234"), c = await TRed.huella("secreto-de-otro-9999");
  return a === b && a !== c && a.length === 43 && !a.includes("lucia");
});
await prueba("la nota de relleno para el servicio es un SDP sin nada de verdad (sin IP ni huella reales)", () =>
  TRed.FIJO.startsWith("v=0\r\n") && TRed.FIJO.includes("webrtc-datachannel") && /fingerprint:sha-256 (AB:){31}AB/.test(TRed.FIJO) && !/a=candidate/.test(TRed.FIJO));

// ── Solvento ────────────────────────────────────────────────────────────────
console.log("\nSolvento");
const r = spawnSync(process.execPath, ["tools/pruebas/humo.js"], { cwd: join(RAIZ, "apps/solvento"), encoding: "utf8" });
const lineas = (r.stdout || "").split("\n");
const ok = lineas.filter((l) => l.includes("✓")).length, mal = lineas.filter((l) => l.includes("✗"));
if (r.status === 0 && !mal.length) { bien++; console.log(`  ✓ las ${ok} pruebas de Solvento (cuentas, mezcla, entorno)`); }
else {
  fallos.push("Solvento");
  console.log(`  ✗ Solvento: ${mal.length} fallan`);
  mal.forEach((l) => console.log("    " + l.trim()));
  if (r.stderr) console.log(r.stderr.split("\n").slice(0, 5).join("\n"));
}

// Las de la contabilidad de una asociación (facturas, IVA, subvenciones,
// cuentas del ejercicio y extractos), con node --test como las de Agora
const pruebasSolvento = readdirSync(join(RAIZ, "apps/solvento/tests")).filter((f) => f.endsWith(".test.js")).sort().map((f) => join("tests", f));
const rs = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...pruebasSolvento], { cwd: join(RAIZ, "apps/solvento"), encoding: "utf8" });
const cuentaS = (que) => +(((rs.stdout || "").match(new RegExp("^# " + que + " (\\d+)", "m")) || [])[1] || 0);
if (rs.status === 0 && cuentaS("pass") > 0 && !cuentaS("fail")) { bien++; console.log(`  ✓ las ${cuentaS("pass")} pruebas de la contabilidad de una asociación (${pruebasSolvento.length} archivos)`); }
else {
  fallos.push("Solvento: contabilidad");
  console.log(`  ✗ Solvento, contabilidad: ${cuentaS("fail")} fallan`);
  (rs.stdout || "").split("\n").filter((l) => /^\s*not ok/.test(l)).slice(0, 10).forEach((l) => console.log("    " + l.trim()));
}

// ── Agora ───────────────────────────────────────────────────────────────────
console.log("\nAgora");
const dirAgora = join(RAIZ, "apps/agora");
const pruebasAgora = readdirSync(join(dirAgora, "tests")).filter((f) => f.endsWith(".test.js")).sort().map((f) => join("tests", f));
const ra = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...pruebasAgora], { cwd: dirAgora, encoding: "utf8" });
const cuenta = (que) => +(((ra.stdout || "").match(new RegExp("^# " + que + " (\\d+)", "m")) || [])[1] || 0);
if (ra.status === 0 && cuenta("pass") > 0 && !cuenta("fail")) { bien++; console.log(`  ✓ las ${cuenta("pass")} pruebas de Agora (${pruebasAgora.length} archivos)`); }
else {
  fallos.push("Agora");
  console.log(`  ✗ Agora: ${cuenta("fail")} fallan`);
  (ra.stdout || "").split("\n").filter((l) => /^\s*not ok/.test(l)).slice(0, 10).forEach((l) => console.log("    " + l.trim()));
  if (ra.stderr) console.log(ra.stderr.split("\n").slice(0, 5).join("\n"));
}

console.log("");
if (fallos.length) { console.log(`✗ Piezas: ${fallos.length} fallan, ${bien} bien`); process.exit(1); }
console.log(`✓ Piezas: todo bien (${bien})`);
