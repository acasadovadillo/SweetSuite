/* Un navegador sin ventana para pintar el taller: abre escena.html y ejecuta lo que se le pida. */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const NAV = [process.env.NAVEGADOR, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((r) => existsSync(r));
export async function abrir(pagina) {
  const perfil = mkdtempSync(join(tmpdir(), "biogeopolis-"));
  const nav = spawn(NAV, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${perfil}`, "--no-first-run", "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
  const f = join(perfil, "DevToolsActivePort"); const t0 = Date.now();
  while (!existsSync(f) || !readFileSync(f, "utf8").includes("/")) { if (Date.now() - t0 > 60000) throw new Error("no abre el navegador"); await new Promise((r) => setTimeout(r, 150)); }
  const [pto, ruta] = readFileSync(f, "utf8").trim().split("\n"); const ws = new WebSocket(`ws://127.0.0.1:${pto}${ruta}`); await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let n = 0; const esp = new Map(), errores = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const p = esp.get(d.id); esp.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); } else if (d.method === "Runtime.exceptionThrown") errores.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const cdp = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++n; esp.set(id, [ok, ko]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await cdp("Target.createTarget", { url: "about:blank" }); const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
  await cdp("Runtime.enable", {}, sessionId); await cdp("Page.enable", {}, sessionId); await cdp("Page.navigate", { url: pathToFileURL(pagina).href }, sessionId); await new Promise((r) => setTimeout(r, 1200));
  if (errores.length) console.log("ERRORES", errores);
  return {
    async js(codigo) { const r = await cdp("Runtime.evaluate", { expression: codigo, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    cerrar() { nav.kill(); setTimeout(() => { try { rmSync(perfil, { recursive: true, force: true }); } catch (e) { /* da igual */ } process.exit(0); }, 400); },
  };
}
export const AQUI = dirname(fileURLToPath(import.meta.url));
