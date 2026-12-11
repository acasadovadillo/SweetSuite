/* Una vista del mapa: node vista.mjs x y ancho alto escala salida.png */
import { writeFileSync } from "node:fs"; import { join } from "node:path"; import { abrir, AQUI } from "./navegador.mjs";
const n = await abrir(join(AQUI, "escena.html"));
const a = process.argv.slice(2);
try { for (let i = 0; i + 5 < a.length; i += 6) { const t = Date.now(); const d = await n.js(`pinta(${a[i]},${a[i + 1]},${a[i + 2]},${a[i + 3]},${a[i + 4]}).toDataURL("image/jpeg",0.9)`); writeFileSync(a[i + 5], Buffer.from(d.split(",")[1], "base64")); console.log(a[i + 5], Date.now() - t, "ms"); } } catch (e) { console.log(e.message); }
n.cerrar();
