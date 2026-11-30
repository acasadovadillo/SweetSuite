/*
 * Odisea — El avatar en 3D.
 *
 * Un personaje propio: el cuerpo sale de los recursos libres de MakeHuman (CC0,
 * ver tools/avatar/construir.py); la piel, el pelo, la ropa y las poses se hacen
 * aquí, con three.js (MIT, src/vendor). Nada se pide a otros sitios.
 *
 * El cuerpo se mezcla entre nueve formas (músculo × peso) con dos números:
 *   fuerza  0 flojo … 1 muy fuerte
 *   peso    0 seco  … 0,5 normal … 1 con barriga
 * La ropa se saca del propio cuerpo (se separa un poco y se alisa), así que
 * crece con él. El pelo y la barba son capas finas sobre la cabeza.
 */
import * as T from "../vendor/three.module.min.js";

const TIPOS = { i16: Int16Array, u16: Uint16Array, u8: Uint8Array, i8: Int8Array };
const BASE = new URL("../modelo/", import.meta.url).href;
let carga = null;
function cargar() {
  if (!carga) {
    carga = (async () => {
      const [meta, bin] = await Promise.all([
        fetch(BASE + "cuerpo.json").then((r) => r.json()),
        fetch(BASE + "cuerpo.bin").then((r) => r.arrayBuffer()),
      ]);
      const B = {};
      Object.entries(meta.bloques).forEach(([k, b]) => { B[k] = new TIPOS[b.t](bin, b.o, b.n); });
      return { meta, B };
    })().catch((e) => { carga = null; throw e; });
  }
  return carga;
}
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const suave = (x, a, b) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const textura = (url) => new Promise((ok, mal) => new T.TextureLoader().load(url, (t) => {
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ok(t);
}, undefined, mal));

// ── Una pieza del modelo: su forma según fuerza y peso ──
class Pieza {
  constructor(meta, B, n) {
    this.n = n; this.meta = meta;
    const e = 1 / meta.escala, d = 1 / (meta.escala * 4);
    this.v = meta.piezas[n].v; this.vu = meta.piezas[n].vu;
    this.base = Float32Array.from(B[n + ".pos"], (x) => x * e);
    this.formas = {};
    meta.formas.forEach((k) => { this.formas[k] = Float32Array.from(B[`${n}.f.${k}`], (x) => x * d); });
    this.inv = B[n + ".inv"]; this.uv = B[n + ".uv"]; this.tri = B[n + ".tri"];
    this.hi = B[n + ".hi"]; this.hw = B[n + ".hw"];
    this.m = {};
    ["brazo", "pierna", "pelo", "barba"].forEach((k) => {
      const a = B[`${n}.m.${k}`];
      if (a) this.m[k] = Float32Array.from(a, (x) => x / 255 * 1.4);
    });
    // triángulos por posición (sin los cortes de la uv)
    this.tp = Uint32Array.from(this.tri, (i) => this.inv[i]);
    this.P = new Float32Array(this.v * 3); this.N = new Float32Array(this.v * 3);
  }
  vecinos() {
    if (this._vec) return this._vec;
    const s = Array.from({ length: this.v }, () => new Set());
    for (let i = 0; i < this.tp.length; i += 3) {
      const a = this.tp[i], b = this.tp[i + 1], c = this.tp[i + 2];
      s[a].add(b).add(c); s[b].add(a).add(c); s[c].add(a).add(b);
    }
    return (this._vec = s.map((x) => Uint32Array.from(x)));
  }
  mezclar(fuerza, peso) {
    const eje = (x) => (x < 0.5 ? [1 - 2 * x, 2 * x, 0] : [0, 2 - 2 * x, 2 * x - 1]);
    const m = eje(lim(fuerza, 0, 1)), w = eje(lim(peso, 0, 1));
    const N3 = ["min", "average", "max"], extra = fuerza > 1 ? fuerza - 1 : 0;
    this.P.set(this.base);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const f = this.formas[N3[i] + "-" + N3[j]], k = m[i] * w[j] * (i === 2 ? 1 + extra : 1);
      if (f && k > 1e-4) for (let q = 0; q < f.length; q++) this.P[q] += f[q] * k;
    }
    normales(this.P, this.tp, this.N);
  }
}
function normales(P, tp, N) {
  N.fill(0);
  for (let i = 0; i < tp.length; i += 3) {
    const a = tp[i] * 3, b = tp[i + 1] * 3, c = tp[i + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
  }
}
// Alisar posiciones entre vecinos (solo los vértices de «lista»)
function alisar(P, vec, lista, dentro, veces, k = 0.5) {
  const Q = new Float32Array(P.length);
  for (let n = 0; n < veces; n++) {
    Q.set(P);
    for (const i of lista) {
      let x = 0, y = 0, z = 0, c = 0;
      for (const j of vec[i]) if (dentro[j]) { x += Q[j * 3]; y += Q[j * 3 + 1]; z += Q[j * 3 + 2]; c++; }
      if (c < 3) continue;
      P[i * 3] += (x / c - Q[i * 3]) * k; P[i * 3 + 1] += (y / c - Q[i * 3 + 1]) * k; P[i * 3 + 2] += (z / c - Q[i * 3 + 2]) * k;
    }
  }
}

// ── La ropa ──
// «dentro»: distancia (dm) hasta el borde de la prenda; negativa, fuera.
function prendas(q) {
  const cintura = q.cadera[1] + 1.02, L = 5.2, LP = 9.0;
  const cuello = (p, baja) => (q.nuca[1] - 0.02 - baja - (p[2] - q.nuca[2]) * (0.42 + baja * 0.35)) - p[1];
  return {
    camiseta: { capa: 2, sep: 0.12, alisa: 22, dentro: (p, b) => Math.min(cuello(p, 0.0), (0.335 - b) * L, p[1] - (cintura - 0.50)), holgura: (p) => 0.09 * suave(cintura + 2.2 - p[1], 0, 2) },
    tirantes: { capa: 2, sep: 0.10, alisa: 16, dentro: (p, b) => Math.min(Math.max(cuello(p, 0.62), Math.abs(p[0]) - 0.78), 1.30 + 0.22 * Math.max(0, 14.2 - p[1]) - Math.abs(p[0]) - b * 5, p[1] - (cintura - 0.45)), holgura: (p) => 0.08 * suave(cintura + 2.2 - p[1], 0, 2) },
    polo: { capa: 2, sep: 0.13, alisa: 22, dentro: (p, b) => Math.min(cuello(p, -0.22), (0.36 - b) * L, p[1] - (cintura - 0.42)), holgura: (p) => 0.08 * suave(cintura + 2.2 - p[1], 0, 2) },
    sudadera: { capa: 2, sep: 0.19, alisa: 24, dentro: (p, b) => Math.min(cuello(p, -0.25), (0.97 - b) * L, p[1] - (cintura - 0.45)), holgura: (p, b) => 0.06 + 0.06 * suave(b, 0.2, 0.7) },
    chaqueta: { capa: 3, sep: 0.24, alisa: 12, dentro: (p, b) => Math.min(cuello(p, -0.30), (0.96 - b) * L, p[1] - (cintura - 0.30), p[2] > 0 && b < 0.02 ? Math.abs(p[0]) - (0.42 + 0.02 * (14 - p[1])) : 9), holgura: (p) => 0.08 * suave(cintura + 2.2 - p[1], 0, 2) },
    banador: { capa: 1, sep: 0.14, alisa: 12, dentro: (p, b, r) => Math.min(cintura - 0.30 - p[1], (0.33 - r) * LP, 4 - b * 9), holgura: (p, b, r) => 0.16 * suave(r, 0, 0.3) },
    pantalon: { capa: 1, sep: 0.11, alisa: 18, dentro: (p, b, r) => Math.min(cintura - 0.22 - p[1], (1.0 - r) * LP, 4 - b * 9), holgura: (p, b, r) => 0.09 * suave(r, 0, 0.3) + 0.15 * suave(r, 0.45, 0.8) },
    calzoncillo: { capa: 0, sep: 0.045, alisa: 3, dentro: (p, b, r) => Math.min(cintura - 0.5 - p[1], (0.13 - r) * LP, 4 - b * 9), holgura: () => 0 },
  };
}

export const CATALOGO_PRENDAS = ["camiseta", "tirantes", "polo", "sudadera", "chaqueta", "banador", "pantalon", "calzoncillo"];

export async function crear(lienzo, opciones = {}) {
  const { meta, B } = await cargar();
  const q = meta.puntos;
  const rend = new T.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, preserveDrawingBuffer: !!opciones.captura });
  rend.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rend.outputColorSpace = T.SRGBColorSpace;
  rend.toneMapping = T.ACESFilmicToneMapping;
  rend.toneMappingExposure = 1.0;
  rend.shadowMap.enabled = true; rend.shadowMap.type = T.PCFSoftShadowMap;

  const escena = new T.Scene();
  const camara = new T.PerspectiveCamera(26, 1, 1, 400);
  const giro = new T.Group(); escena.add(giro);

  // Luces: sol bajo y cálido, relleno frío y contraluz
  const hemi = new T.HemisphereLight(0xffd9c0, 0x40304a, 0.75); escena.add(hemi);
  const sol = new T.DirectionalLight(0xffe0bd, 2.5); sol.position.set(9, 24, 18); sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024); sol.shadow.radius = 5; sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.06;
  Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 20, bottom: -4, near: 1, far: 70 });
  escena.add(sol);
  const contra = new T.DirectionalLight(0xff8a6b, 1.7); contra.position.set(-14, 12, -16); escena.add(contra);
  const relleno = new T.DirectionalLight(0x86b4ff, 0.45); relleno.position.set(-14, 8, 12); escena.add(relleno);

  // Un entorno sencillo para los reflejos (cielo, horizonte y suelo)
  (() => {
    const pm = new T.PMREMGenerator(rend), s = new T.Scene();
    const g = new T.SphereGeometry(50, 24, 16), col = [];
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 50, c = new T.Color();
      if (y > 0) c.lerpColors(new T.Color(1.0, 0.72, 0.56), new T.Color(0.34, 0.44, 0.72), Math.min(1, y * 1.6));
      else c.lerpColors(new T.Color(0.55, 0.4, 0.36), new T.Color(0.12, 0.1, 0.12), Math.min(1, -y * 2));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    escena.environment = pm.fromScene(s, 0.04).texture;
  })();

  // ── Esqueleto ──
  const huesos = meta.huesos.map((h) => { const b = new T.Bone(); b.name = h.n; return b; });
  const H = {};
  meta.huesos.forEach((h, i) => {
    H[h.n] = huesos[i];
    const p = h.p >= 0 ? meta.huesos[h.p].c : [0, 0, 0];
    huesos[i].position.set(h.c[0] - p[0], h.c[1] - p[1], h.c[2] - p[2]);
    if (h.p >= 0) huesos[h.p].add(huesos[i]);
  });
  const centro = (n) => new T.Vector3().fromArray(meta.huesos.find((h) => h.n === n).c);
  const cuerpoG = new T.Group(); giro.add(cuerpoG);
  cuerpoG.add(huesos[0]);
  cuerpoG.updateMatrixWorld(true);
  const esqueleto = new T.Skeleton(huesos);

  const cuerpo = new Pieza(meta, B, "cuerpo"), mallas = new Pieza(meta, B, "mallas");
  const pest = new Pieza(meta, B, "pestanas"), ojos = new Pieza(meta, B, "ojos");
  const [tPiel, tOjo, tMusc] = await Promise.all([textura(BASE + "piel.webp"), textura(BASE + "ojos.webp"), textura(BASE + "musculo.webp")]);
  tMusc.colorSpace = T.NoColorSpace; tMusc.needsUpdate = true;

  function malla(pieza, material, sombra = true) {
    const g = new T.BufferGeometry(), n = pieza.vu;
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute("uv", new T.BufferAttribute(Float32Array.from(pieza.uv, (x) => x / 65535), 2));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { si[i * 4 + k] = pieza.hi[pieza.inv[i] * 4 + k]; sw[i * 4 + k] = pieza.hw[pieza.inv[i] * 4 + k] / 255; }
    g.setAttribute("skinIndex", new T.BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new T.BufferAttribute(sw, 4));
    g.setIndex(new T.BufferAttribute(Uint32Array.from(pieza.tri), 1));
    const m = new T.SkinnedMesh(g, material);
    m.bind(esqueleto, new T.Matrix4());
    m.frustumCulled = false; m.castShadow = sombra; m.receiveShadow = true;
    cuerpoG.add(m);
    return m;
  }
  function volcar(m, pieza, P = pieza.P, N = pieza.N) {
    const p = m.geometry.attributes.position.array, n = m.geometry.attributes.normal.array;
    for (let i = 0; i < pieza.vu; i++) {
      const j = pieza.inv[i] * 3;
      p[i * 3] = P[j]; p[i * 3 + 1] = P[j + 1]; p[i * 3 + 2] = P[j + 2];
      n[i * 3] = N[j]; n[i * 3 + 1] = N[j + 1]; n[i * 3 + 2] = N[j + 2];
    }
    m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.needsUpdate = true;
  }

  // ── Materiales ──
  const uDef = { value: 0 };
  const matPiel = new T.MeshPhysicalMaterial({ map: tPiel, bumpMap: tMusc, bumpScale: 0, vertexColors: true, roughness: 0.56, envMapIntensity: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.55, specularIntensity: 0.55 });
  // La piel deja pasar algo de luz roja en el borde de la sombra
  matPiel.onBeforeCompile = (s) => {
    s.uniforms.uDef = uDef;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uDef;").replace("#include <color_fragment>", `#include <color_fragment>
      { float hd = texture2D(bumpMap, vBumpMapUv).r - 0.502; diffuseColor.rgb *= 1.0 + uDef * hd * vec3(1.0, 1.35, 1.45); }`).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl = dot(normal, directionalLights[0].direction);
        float sss = smoothstep(-0.35, 0.05, nl) * (1.0 - smoothstep(0.05, 0.45, nl));
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.55, 0.14, 0.07) * sss * 0.32; }
      #endif`);
  };
  const matOjo = new T.MeshPhysicalMaterial({ map: tOjo, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.8 });
  const matPest = new T.MeshStandardMaterial({ color: 0x1a120d, roughness: 1, side: T.DoubleSide, transparent: true, opacity: 0.75 });

  const mCuerpo = malla(cuerpo, matPiel), mOjos = malla(ojos, matOjo, false), mPest = malla(pest, matPest, false);

  // Ropa: un material por prenda, con el corte liso en el borde
  const cosidas = {};
  function matTela(def) {
    const m = new T.MeshPhysicalMaterial({ color: def.color || "#ffffff", roughness: def.rugoso ?? 0.88, metalness: 0, side: T.DoubleSide,
      envMapIntensity: def.rugoso < 0.6 ? 0.9 : 0.35, sheen: def.rugoso < 0.6 ? 0 : 0.25, sheenRoughness: 0.7, vertexColors: true });
    m.onBeforeCompile = (s) => {
      s.uniforms.uDib = { value: def.dibujo || 0 };
      s.uniforms.uC2 = { value: new T.Color(def.color2 || "#ffffff") };
      s.uniforms.uC3 = { value: new T.Color(def.color3 || def.color2 || "#ffffff") };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float borde; attribute vec3 reposo; varying float vBorde; varying vec3 vRep;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBorde = borde; vRep = reposo;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying float vBorde; varying vec3 vRep; uniform float uDib; uniform vec3 uC2; uniform vec3 uC3;
        float rz(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        // Una hoja de palmera estampada
        float hoja(vec2 p, float a){ float c = cos(a), s = sin(a); p = mat2(c, -s, s, c) * p; float r = length(p);
          float t = atan(p.y, p.x); float l = 0.55 * (0.45 + 0.55 * abs(cos(t * 3.5))) ; return smoothstep(0.0, 0.06, l - r); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
        if (vBorde < 0.0) discard;
        float costura = smoothstep(0.05, 0.065, vBorde) * (1.0 - smoothstep(0.08, 0.095, vBorde));
        diffuseColor.rgb *= 1.0 - 0.22 * costura;
        float trama = sin(vRep.x * 190.0) * sin(vRep.y * 190.0 + vRep.z * 190.0);
        diffuseColor.rgb *= 1.0 + 0.035 * trama;
        if (uDib > 0.5 && uDib < 1.5) { // estampado tropical
          vec2 p = vec2(atan(vRep.x, vRep.z) * 1.9, vRep.y) * 1.05; vec2 c = floor(p); vec2 f = fract(p) - 0.5;
          float a = rz(c) * 6.28; vec2 d = (vec2(rz(c + 3.1), rz(c + 7.7)) - 0.5) * 0.35;
          float h = hoja(f - d, a); diffuseColor.rgb = mix(diffuseColor.rgb, rz(c + 1.7) > 0.5 ? uC2 : uC3, h * 0.92); }
        if (uDib > 1.5 && uDib < 2.5) { float r = step(0.5, fract(vRep.y * 1.55)); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, r); } // rayas
        if (uDib > 2.5 && uDib < 3.5) { // vaquero: desgaste y tejido
          float w = smoothstep(0.0, 1.0, fract(vRep.y * 6.0 + vRep.x * 2.0)); diffuseColor.rgb *= 0.97 + 0.05 * w;
          float des = exp(-pow((vRep.y - 7.2) / 1.5, 2.0)) * smoothstep(0.1, 0.9, vRep.z); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, des * 0.35); }
        if (uDib > 3.5 && uDib < 4.5) { // franja en el pecho
          float b = smoothstep(12.35, 12.38, vRep.y) * (1.0 - smoothstep(12.95, 12.98, vRep.y)); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, b); }
        if (uDib > 4.5 && uDib < 5.5) { // zapatilla: suela y puntera
          diffuseColor.rgb = mix(uC2, diffuseColor.rgb, smoothstep(0.17, 0.19, vRep.y));
          float b = smoothstep(0.02, 0.0, abs(vRep.z - 0.55 - vRep.y * 0.35) - 0.07) * step(0.4, vRep.y) * step(vRep.y, 0.95); diffuseColor.rgb = mix(diffuseColor.rgb, uC3, b); }
        if (uDib > 5.5) { // cremallera y canalé
          float b = step(abs(vRep.x), 0.035) * step(0.0, vRep.z); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, b); }`);
    };
    m.customProgramCacheKey = () => "tela";
    return m;
  }
  function vestir(hueco, def) {
    const ant = cosidas[hueco];
    if (ant) { cuerpoG.remove(ant.m); ant.m.geometry.dispose(); ant.m.material.dispose(); delete cosidas[hueco]; }
    if (!def) return;
    const pieza = def.prenda === "calzado" ? mallas : cuerpo;
    const m = malla(pieza, matTela(def));
    const n = pieza.vu, rep = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) rep[i * 3 + k] = pieza.base[pieza.inv[i] * 3 + k];
    m.geometry.setAttribute("reposo", new T.BufferAttribute(rep, 3));
    m.geometry.setAttribute("borde", new T.BufferAttribute(new Float32Array(n), 1));
    cosidas[hueco] = { m, def, pieza };
  }
  const P0 = prendas(q);
  P0.calzado = { capa: 1, sep: 0.10, alisa: 9, dentro: (p) => (p[1] > 3 ? -2 : 1.02 - p[1] + 0.10 * (p[2] - 0.4)), holgura: (p) => 0.05 * suave(0.5 - p[1], 0, 0.5) };
  ["camiseta", "tirantes", "polo", "sudadera", "chaqueta"].forEach((k) => { P0[k].lisos = [[q.pezon, 0.42], [q.ombligo, 0.35]]; });
  ["pantalon", "banador"].forEach((k) => { P0[k].lisos = [[[0.25, q.cadera[1] - 0.15, q.cadera[2] + 0.9], 0.85]]; });
  const PIE_ALTO = 0.10;

  const capaZona = (p) => (["camiseta", "tirantes", "polo", "sudadera", "chaqueta"].indexOf(p) >= 0 ? "arriba" : "abajo");

  // Cose cada prenda sobre el cuerpo de ahora
  function coser() {
    const tapa = new Float32Array(cuerpo.v).fill(-9), hechas = [];
    const orden = Object.values(cosidas).sort((a, b) => P0[a.def.prenda].capa - P0[b.def.prenda].capa);
    orden.forEach(({ m, def, pieza }) => {
      const pr = P0[def.prenda], vec = pieza.vecinos();
      const borde = new Float32Array(pieza.v), dentro = new Uint8Array(pieza.v), lista = [];
      const p = [0, 0, 0];
      for (let i = 0; i < pieza.v; i++) {
        p[0] = pieza.base[i * 3]; p[1] = pieza.base[i * 3 + 1]; p[2] = pieza.base[i * 3 + 2];
        borde[i] = pr.dentro(p, pieza.m.brazo ? pieza.m.brazo[i] : 0, pieza.m.pierna ? pieza.m.pierna[i] : 0);
        if (borde[i] > -0.9) { dentro[i] = 1; lista.push(i); }
      }
      // El borde se mide sobre la tela ya alisada: así el corte sale recto
      const R = Float32Array.from(pieza.base), E = new Float32Array(pieza.v * 3);
      for (const i of lista) { E[i * 3] = pieza.m.brazo ? pieza.m.brazo[i] : 0; E[i * 3 + 1] = pieza.m.pierna ? pieza.m.pierna[i] : 0; }
      alisar(R, vec, lista, dentro, pr.alisa); alisar(E, vec, lista, dentro, pr.alisa);
      for (const i of lista) {
        p[0] = R[i * 3]; p[1] = R[i * 3 + 1]; p[2] = R[i * 3 + 2];
        borde[i] = pr.dentro(p, E[i * 3], E[i * 3 + 1]);
      }
      const P = Float32Array.from(pieza.P), N = new Float32Array(P.length), sep = new Float32Array(pieza.v);
      for (const i of lista) {
        p[0] = pieza.base[i * 3]; p[1] = pieza.base[i * 3 + 1]; p[2] = pieza.base[i * 3 + 2];
        sep[i] = pr.sep + pr.holgura(p, pieza.m.brazo ? pieza.m.brazo[i] : 0, pieza.m.pierna ? pieza.m.pierna[i] : 0);
        for (let k = 0; k < 3; k++) P[i * 3 + k] += pieza.N[i * 3 + k] * sep[i];
      }
      alisar(P, vec, lista, dentro, pr.alisa);
      // La tela no marca los detalles del cuerpo: más lisa ahí
      if (pr.lisos) pr.lisos.forEach(([c, r]) => {
        const zona = lista.filter((i) => Math.hypot(Math.abs(pieza.base[i * 3]) - c[0], pieza.base[i * 3 + 1] - c[1], (pieza.base[i * 3 + 2] - c[2]) * 0.6) < r);
        alisar(P, vec, zona, dentro, 90, 0.6);
      });
      alisar(P, vec, lista, dentro, 2, 0.4);
      // Que no se meta en el cuerpo al alisar
      for (const i of lista) {
        let d = 0;
        for (let k = 0; k < 3; k++) d += (P[i * 3 + k] - pieza.P[i * 3 + k]) * pieza.N[i * 3 + k];
        const min = sep[i] * (borde[i] < 0.25 ? 0.42 : 0.08);
        if (d < min) for (let k = 0; k < 3; k++) P[i * 3 + k] += pieza.N[i * 3 + k] * (min - d);
      }
      if (def.prenda === "calzado") for (const i of lista) {   // suela plana
        const y = P[i * 3 + 1];
        if (y < 0.12) P[i * 3 + 1] = -PIE_ALTO + Math.max(0, y) * 0.5;
      }
      normales(P, pieza.tp, N);
      volcar(m, pieza, P, N);
      if (def.prenda === "calzado") { m.geometry.attributes.reposo.array.set(m.geometry.attributes.position.array); m.geometry.attributes.reposo.needsUpdate = true; }
      const b = m.geometry.attributes.borde.array;
      for (let i = 0; i < pieza.vu; i++) b[i] = borde[pieza.inv[i]];
      m.geometry.attributes.borde.needsUpdate = true;
      // Solo los triángulos con algo dentro
      const tri = [];
      for (let i = 0; i < pieza.tri.length; i += 3) {
        const a = pieza.tri[i], c = pieza.tri[i + 1], d = pieza.tri[i + 2];
        if (b[a] > 0 || b[c] > 0 || b[d] > 0) tri.push(a, c, d);
      }
      m.geometry.setIndex(tri);
      if (pieza === cuerpo) hechas.push({ m, tri, borde, capa: pr.capa, zona: capaZona(def.prenda) });
      if (pieza === cuerpo) for (let i = 0; i < cuerpo.v; i++) tapa[i] = Math.max(tapa[i], borde[i]);
      else for (let i = 0; i < cuerpo.v; i++) if (cuerpo.base[i * 3 + 1] < 0.86) tapa[i] = 1;
    });
    // Lo de debajo no se dibuja donde lo tapa lo de encima (la camiseta, bajo la cazadora)
    hechas.forEach((x) => {
      const enc = hechas.filter((y) => y.capa > x.capa && y.zona === x.zona);
      if (!enc.length) return;
      const cubre = (i) => enc.some((y) => y.borde[cuerpo.inv[i]] > 0.12), tri = [];
      for (let i = 0; i < x.tri.length; i += 3) if (!(cubre(x.tri[i]) && cubre(x.tri[i + 1]) && cubre(x.tri[i + 2]))) tri.push(x.tri[i], x.tri[i + 1], x.tri[i + 2]);
      x.m.geometry.setIndex(tri);
    });
    // El cuerpo no se dibuja donde lo tapa la ropa
    const tri = [];
    for (let i = 0; i < cuerpo.tri.length; i += 3) {
      const a = cuerpo.tri[i], b = cuerpo.tri[i + 1], c = cuerpo.tri[i + 2];
      if (tapa[cuerpo.inv[a]] > 0.04 && tapa[cuerpo.inv[b]] > 0.04 && tapa[cuerpo.inv[c]] > 0.04) continue;
      tri.push(a, b, c);
    }
    mCuerpo.geometry.setIndex(tri);
  }

  // Sombras de los músculos: lo hundido, más oscuro y más rojo
  function hundidos(fuerza, peso) {
    const vec = cuerpo.vecinos(), h = new Float32Array(cuerpo.v), def = 0.55 + 0.75 * lim(fuerza, 0, 1) * (1 - 0.6 * peso);
    for (let i = 0; i < cuerpo.v; i++) {
      let x = 0, y = 0, z = 0, l = 0; const v = vec[i];
      for (const j of v) {
        const dx = cuerpo.P[j * 3] - cuerpo.P[i * 3], dy = cuerpo.P[j * 3 + 1] - cuerpo.P[i * 3 + 1], dz = cuerpo.P[j * 3 + 2] - cuerpo.P[i * 3 + 2];
        x += dx; y += dy; z += dz; l += Math.hypot(dx, dy, dz);
      }
      h[i] = (x * cuerpo.N[i * 3] + y * cuerpo.N[i * 3 + 1] + z * cuerpo.N[i * 3 + 2]) / (l || 1);
    }
    for (let n = 0; n < 3; n++) { const c = Float32Array.from(h); for (let i = 0; i < cuerpo.v; i++) { let s = 0; for (const j of vec[i]) s += c[j]; h[i] = c[i] * 0.4 + 0.6 * s / vec[i].length; } }
    const col = mCuerpo.geometry.attributes.color.array;
    for (let i = 0; i < cuerpo.vu; i++) {
      const j = cuerpo.inv[i], cara = cuerpo.base[j * 3 + 1] > q.cabeza[1] - 0.6, k = lim(h[j] * (cara ? 1.7 : 3.6 * def), -0.35, 0.55);
      col[i * 3] = 1 - k * 0.62; col[i * 3 + 1] = 1 - k * 0.88; col[i * 3 + 2] = 1 - k * 0.95;
    }
    mCuerpo.geometry.attributes.color.needsUpdate = true;
  }

  // ── Pelo y barba: capas ──
  const CAPAS = 18;
  let capas = {};
  function pelo(cual, mascara, def) {
    if (capas[cual]) { cuerpoG.remove(capas[cual].m); capas[cual].m.geometry.dispose(); capas[cual].m.material.dispose(); delete capas[cual]; }
    if (!def) return;
    const masc = cuerpo.m[mascara], tri = [];
    for (let i = 0; i < cuerpo.tp.length; i += 3) if (masc[cuerpo.tp[i]] > 0.02 || masc[cuerpo.tp[i + 1]] > 0.02 || masc[cuerpo.tp[i + 2]] > 0.02) tri.push(cuerpo.tp[i], cuerpo.tp[i + 1], cuerpo.tp[i + 2]);
    const mapa = new Map(), ids = [];
    tri.forEach((i) => { if (!mapa.has(i)) { mapa.set(i, ids.length); ids.push(i); } });
    const n = ids.length, g = new T.BufferGeometry(), N = CAPAS;
    const at = { position: 3, normal: 3, capa: 1, masca: 1, hebra: 3, skinWeight: 4 };
    Object.entries(at).forEach(([k, d]) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * N * d), d)));
    g.setAttribute("skinIndex", new T.BufferAttribute(new Uint16Array(n * N * 4), 4));
    const idx = [];
    for (let c = 0; c < N; c++) {
      ids.forEach((i, j) => {
        const o = c * n + j;
        g.attributes.capa.array[o] = (c + 0.35) / N;
        g.attributes.masca.array[o] = masc[i];
        for (let k = 0; k < 3; k++) g.attributes.hebra.array[o * 3 + k] = cuerpo.base[i * 3 + k];
        for (let k = 0; k < 4; k++) { g.attributes.skinIndex.array[o * 4 + k] = cuerpo.hi[i * 4 + k]; g.attributes.skinWeight.array[o * 4 + k] = cuerpo.hw[i * 4 + k] / 255; }
      });
      tri.forEach((i) => idx.push(c * n + mapa.get(i)));
    }
    g.setIndex(idx);
    const mat = new T.MeshStandardMaterial({ color: def.color, roughness: 0.6, envMapIntensity: 0.55, alphaToCoverage: true });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uDen = { value: def.densidad || 34 }; s.uniforms.uLleno = { value: def.lleno ?? 1 };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float capa, masca; attribute vec3 hebra; varying float vCapa, vMasca; varying vec3 vHebra;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCapa = capa; vMasca = masca; vHebra = hebra;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying float vCapa, vMasca; varying vec3 vHebra; uniform float uDen, uLleno;
        vec3 r3(vec3 p){ return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vHebra * uDen; vec3 c = floor(p); float mejor = 9.0; float azar = 0.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
          vec3 o = vec3(float(i), float(j), float(k)); vec3 r = r3(c + o); float d = length(o + r - fract(p)); if (d < mejor) { mejor = d; azar = r.x; } }
        float alto = (0.45 + 0.55 * azar) * smoothstep(0.02, 0.85, vMasca);
        float radio = mix(0.80, 0.26, vCapa / max(alto, 0.01)) * uLleno * smoothstep(0.0, 0.5, vMasca); float aa = fwidth(mejor) * 0.9 + 0.02;
        diffuseColor.a = 1.0 - smoothstep(radio - aa, radio + aa, mejor);
        if (vCapa > alto || diffuseColor.a < 0.05) discard;
        if (vMasca < 0.06 + 0.22 * azar) discard;
        diffuseColor.rgb *= (0.55 + 0.75 * vCapa) * (0.8 + 0.4 * azar);`);
    };
    mat.customProgramCacheKey = () => "pelo";
    const m = new T.SkinnedMesh(g, mat); m.bind(esqueleto, new T.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = cual === "pelo";
    cuerpoG.add(m);
    capas[cual] = { m, ids, def, n };
  }
  function peinar() {
    Object.values(capas).forEach(({ m, ids, def, n }) => {
      const P = m.geometry.attributes.position.array, Nn = m.geometry.attributes.normal.array;
      ids.forEach((i, j) => {
        const bx = cuerpo.base[i * 3], by = cuerpo.base[i * 3 + 1], bz = cuerpo.base[i * 3 + 2];
        const [largo, dx, dy, dz] = def.forma(bx, by, bz, q);
        for (let c = 0; c < CAPAS; c++) {
          const o = (c * n + j) * 3, t = (c + 0.35) / CAPAS, t2 = t * t;
          for (let k = 0; k < 3; k++) {
            P[o + k] = cuerpo.P[i * 3 + k] + cuerpo.N[i * 3 + k] * (0.004 + largo * t) + [dx, dy, dz][k] * t2;
            Nn[o + k] = cuerpo.N[i * 3 + k] * 0.8 + [dx, dy, dz][k] * 0.4;
          }
        }
      });
      m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.normal.needsUpdate = true;
    });
  }
  const PEINADOS = {
    rapado: { lleno: 1, densidad: 46, forma: () => [0.035, 0, 0, 0] },
    corto: { lleno: 1, densidad: 30, forma: (x, y, z, q) => { const a = suave(y, q.ojo[1] + 0.15, q.ojo[1] + 0.95); return [0.06 + 0.17 * a, 0, 0.03 * a, 0.10 * a]; } },
    tupe: { lleno: 1.02, densidad: 27, forma: (x, y, z, q) => { const a = suave(y, q.ojo[1] + 0.25, q.ojo[1] + 0.95), f = suave(z, 0.2, 1.5); return [0.055 + 0.20 * a + 0.22 * a * f, x * 0.06 * a, 0.10 * a * f, -0.30 * a * f - 0.06 * a]; } },
    melena: { lleno: 1.05, densidad: 24, forma: (x, y, z, q) => { const a = suave(y, q.ojo[1] - 0.2, q.ojo[1] + 0.9); const at = suave(-z, -0.4, 0.8); return [0.20 + 0.22 * a, Math.sign(x) * 0.05, -0.30 - 0.15 * at, -0.22]; } },
  };
  const BARBAS = {
    corta: { lleno: 0.9, densidad: 56, forma: () => [0.045, 0, -0.02, 0] },
    larga: { lleno: 1, densidad: 34, forma: (x, y, z, q) => [0.14, 0, -0.10, 0.02] },
  };

  // ── Accesorios rígidos, colgados de un hueso ──
  const colgados = {};
  function colgar(hueco, hueso, grupo) {
    if (colgados[hueco]) { colgados[hueco].parent.remove(colgados[hueco]); delete colgados[hueco]; }
    if (!grupo) return;
    grupo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const c = centro(hueso); grupo.position.sub(c);
    H[hueso].add(grupo); colgados[hueco] = grupo;
  }
  const metal = (c, r = 0.28) => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, envMapIntensity: 1.6 });
  const ACCES = {
    gafas: (d) => {
      const g = new T.Group(), y = q.ojo[1] + 0.01, z = q.ojo[2] + 0.42;
      const forma = new T.Shape(); forma.moveTo(-0.24, 0.13); forma.lineTo(0.24, 0.13); forma.quadraticCurveTo(0.29, -0.02, 0.17, -0.18); forma.quadraticCurveTo(0, -0.25, -0.16, -0.18); forma.quadraticCurveTo(-0.28, -0.04, -0.24, 0.13);
      const lente = new T.ExtrudeGeometry(forma, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
      const mL = new T.MeshPhysicalMaterial({ color: d.color || "#15110f", roughness: 0.08, metalness: 0.1, clearcoat: 0.6, envMapIntensity: 0.55 }), mM = metal(d.color2 || "#2a2a2c", 0.35);
      [-1, 1].forEach((s) => {
        const l = new T.Mesh(lente, mL); l.position.set(s * 0.315, y, z - 0.04); l.rotation.y = s * 0.22; g.add(l);
        const a = new T.Vector3(s * 0.57, y + 0.10, z - 0.13), b = new T.Vector3(s * 0.83, y + 0.02, 0.22);
        const p = new T.Mesh(new T.BoxGeometry(0.03, 0.055, a.distanceTo(b)), mM); p.position.copy(a).lerp(b, 0.5); p.lookAt(b); g.add(p);
      });
      const barra = new T.Mesh(new T.BoxGeometry(1.12, 0.035, 0.03), mM); barra.position.set(0, y + 0.125, z - 0.03); g.add(barra);
      const puente = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.2, 8), mM); puente.rotation.z = Math.PI / 2; puente.position.set(0, y + 0.09, z + 0.0); g.add(puente);
      return ["head", g];
    },
    gorra: (d) => {
      const g = new T.Group(), m = new T.MeshStandardMaterial({ color: d.color || "#1d232c", roughness: 0.85, envMapIntensity: 0.3 });
      const cy = q.ojo[1] + 0.42, cz = 0.42;
      const copa = new T.Mesh(new T.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), m); copa.scale.set(0.86, 0.92, 1.07); copa.position.set(0, cy, cz); copa.rotation.x = -0.06; g.add(copa);
      const v = new T.Shape(); v.absellipse(0, 0, 0.74, 0.80, 0, Math.PI, false); v.absellipse(0, 0, 0.74, 0.30, Math.PI, 0, true);
      const vis = new T.Mesh(new T.ExtrudeGeometry(v, { depth: 0.035, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, curveSegments: 24 }), m);
      const pv = vis.geometry.attributes.position; for (let i = 0; i < pv.count; i++) pv.setZ(i, pv.getZ(i) + pv.getX(i) ** 2 * 0.28); vis.geometry.computeVertexNormals();
      vis.rotation.x = Math.PI / 2 + 0.14; vis.position.set(0, cy + 0.07, cz + 0.78); g.add(vis);
      const bot = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), m); bot.position.set(0, cy + 0.92, cz - 0.05); g.add(bot);
      return ["head", g];
    },
    cadena: (d) => {
      const g = new T.Group(), m = metal(d.color || "#e8b84a", 0.22), n = 86;
      const es = new T.TorusGeometry(0.045, 0.017, 6, 10), im = new T.InstancedMesh(es, m, n), o = new T.Object3D();
      const pecho = superficie();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = Math.sin(a) * 0.84, f = Math.cos(a);
        const y = q.nuca[1] - 0.10 - (f > 0 ? 1.02 * Math.pow(f, 1.4) : 0.0) - 0.25 * (1 - Math.abs(f)) + (f < 0 ? -f * 0.12 : 0);
        o.position.set(x, y, pecho(x, y, f)); o.rotation.set(0, a, (i % 2) * Math.PI / 2); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      }
      g.add(im); return ["spine01", g];
    },
    reloj: (d) => {
      const g = new T.Group(), c = centro("wrist.L"), dir = c.clone().sub(centro("lowerarm01.L")).normalize();
      const r = new T.Group(); const aro = new T.Mesh(new T.TorusGeometry(0.315, 0.07, 10, 30), d.correa ? new T.MeshStandardMaterial({ color: d.correa, roughness: 0.7 }) : metal(d.color || "#c9ccd2")); aro.scale.set(1, 1, 1.7); r.add(aro);
      const caja = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 0.10, 28), metal(d.color || "#c9ccd2")); caja.rotation.z = Math.PI / 2; caja.position.x = 0.36; r.add(caja);
      const esf = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.11, 28), new T.MeshPhysicalMaterial({ color: d.color2 || "#10151d", roughness: 0.15, clearcoat: 1 })); esf.rotation.z = Math.PI / 2; esf.position.x = 0.362; r.add(esf);
      r.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir); r.position.copy(c).addScaledVector(dir, -0.16); g.add(r);
      return ["lowerarm02.L", g];
    },
  };
  // Profundidad del pecho o de la espalda a esa altura, con la ropa
  function superficie() {
    const sep = cosidas.torso ? 0.2 : 0.05;
    return (x, y, f) => {
      let z = f >= 0 ? -9 : 9;
      for (let i = 0; i < cuerpo.v; i++) {
        if (Math.abs(cuerpo.P[i * 3] - x) < 0.14 && Math.abs(cuerpo.P[i * 3 + 1] - y) < 0.14 && cuerpo.m.brazo[i] < 0.02) {
          const w = cuerpo.P[i * 3 + 2]; if (f >= 0 ? w > z : w < z) z = w;
        }
      }
      if (Math.abs(z) > 8) return f * 0.6;
      return z + (f >= 0 ? sep : -sep);
    };
  }

  // ── Poses: hacia dónde apunta cada hueso (lado izquierdo; el derecho, en espejo) ──
  const v3 = (x, y, z) => new T.Vector3(x, y, z).normalize();
  const HIJO = { "upperarm01": "lowerarm01", "lowerarm01": "wrist", "upperleg01": "lowerleg01", "lowerleg01": "foot" };
  const POSES = {
    reposo: { upperarm01: v3(0.27, -0.96, -0.08), lowerarm01: v3(0.10, -0.95, 0.30), upperleg01: v3(0.075, -1, 0.02), lowerleg01: v3(0.05, -1, -0.04), giro: 0.75 },
    fuerza: { upperarm01: v3(0.97, 0.16, 0.10), lowerarm01: v3(-0.42, 0.88, 0.12), upperleg01: v3(0.20, -1, 0.02), lowerleg01: v3(0.12, -1, -0.04), muneca: -0.6 },
    celebra: { upperarm01: v3(0.55, 0.80, 0.10), lowerarm01: v3(0.16, 0.97, 0.10), upperleg01: v3(0.16, -1, 0.02), lowerleg01: v3(0.1, -1, -0.04) },
    cansado: { giro: 0.75, upperarm01: v3(0.24, -0.96, 0.14), lowerarm01: v3(0.06, -0.9, 0.44), upperleg01: v3(0.07, -1, 0.05), lowerleg01: v3(0.05, -1, -0.08), espalda: 0.16, cabeza: 0.28 },
    jarras: { upperarm01: v3(0.62, -0.74, -0.26), lowerarm01: v3(-0.66, -0.58, 0.48), upperleg01: v3(0.15, -1, 0.02), lowerleg01: v3(0.1, -1, -0.04) },
  };
  const SIGNO = -1;
  let pose = "reposo", desde = null, tPose = 1;
  const Q0 = {}; // la rotación de cada hueso ahora
  function objetivo(nombre, tiempo) {
    const p = POSES[nombre], out = {}, mundo = {};
    const rot = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
    const resp = Math.sin(tiempo * 1.7) * 0.5 + 0.5, bal = Math.sin(tiempo * 0.55);
    const esp = p.espalda || 0;
    out.root = rot(0, 0, bal * 0.008);
    out.spine04 = rot(esp * 0.6 - resp * 0.006, 0, -bal * 0.012);
    out.spine02 = rot(esp * 0.8 - resp * 0.014, bal * 0.02, 0);
    out.spine01 = rot(esp * 0.4 - resp * 0.010, 0, 0);
    out.neck01 = rot((p.cabeza || 0) * 0.5, Math.sin(tiempo * 0.37) * 0.05, 0);
    out.head = rot((p.cabeza || 0) * 0.5 + resp * 0.01, Math.sin(tiempo * 0.31) * 0.09, Math.sin(tiempo * 0.43) * 0.015);
    meta.huesos.forEach((h) => {
      const mp = h.p >= 0 ? mundo[meta.huesos[h.p].n] : new T.Quaternion();
      const [b, l] = h.n.split(".");
      if (HIJO[b]) {
        const a = centro(h.n), d = centro(HIJO[b] + "." + l).sub(a).normalize();
        const t = p[b].clone(); if (l === "R") t.x *= -1;
        if (b === "upperarm01") { t.y -= resp * 0.012; t.normalize(); }
        const w = new T.Quaternion().setFromUnitVectors(d, t);
        mundo[h.n] = w; out[h.n] = mp.clone().invert().multiply(w);
      } else {
        if (b === "clavicle" && nombre === "fuerza") out[h.n] = rot(0, 0, l === "L" ? 0.16 : -0.16);
        if (b === "clavicle" && nombre === "celebra") out[h.n] = rot(0, 0, l === "L" ? 0.30 : -0.30);
        if ((b === "lowerarm02" || b === "wrist") && p.giro) {
          const e = centro("wrist." + l).sub(centro("lowerarm01." + l)).normalize();
          out[h.n] = new T.Quaternion().setFromAxisAngle(e, (l === "L" ? 1 : -1) * p.giro * 0.5 * SIGNO);
        }
        if (b === "foot") out[h.n] = mp.clone().invert().multiply(rot(0, l === "L" ? 0.10 : -0.10, 0));
        out[h.n] = out[h.n] || new T.Quaternion();
        mundo[h.n] = mp.clone().multiply(out[h.n]);
      }
    });
    return out;
  }
  function posar(tiempo, dt) {
    const obj = objetivo(pose, tiempo);
    if (tPose < 1) tPose = Math.min(1, tPose + dt * 1.9);
    const k = suave(tPose, 0, 1);
    meta.huesos.forEach((h) => {
      const b = H[h.n];
      if (desde && k < 1) b.quaternion.slerpQuaternions(desde[h.n], obj[h.n], k); else b.quaternion.copy(obj[h.n]);
    });
    // El pie más bajo, en el suelo
    H.root.position.y = centro("root").y;
  }
  function ponerPose(n, ms) {
    if (!POSES[n]) return;
    desde = {}; meta.huesos.forEach((h) => { desde[h.n] = H[h.n].quaternion.clone(); });
    pose = n; tPose = 0;
    clearTimeout(ponerPose.t);
    if (ms) ponerPose.t = setTimeout(() => ponerPose(estado.pose || "reposo"), ms);
  }

  // ── El suelo ──
  const suelo = new T.Mesh(new T.CircleGeometry(60, 64), new T.ShadowMaterial({ opacity: 0.38 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -PIE_ALTO; suelo.receiveShadow = true; escena.add(suelo);

  // ── Los caprichos: detrás o al lado, sin girar con él ──
  const objG = new T.Group(); escena.add(objG);
  const col = (c, r = 0.7, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, envMapIntensity: 0.6 }, o));
  const caja = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
  const cil = (r, h, m, x = 0, y = 0, z = 0, n = 32, r2 = r) => { const b = new T.Mesh(new T.CylinderGeometry(r, r2, h, n), m); b.position.set(x, y, z); return b; };
  const extr = (puntos, prof, m, bisel = 0.12) => {
    const f = new T.Shape(); puntos.forEach((p, i) => (i === 0 ? f.moveTo(p[0], p[1]) : p.length === 4 ? f.quadraticCurveTo(p[0], p[1], p[2], p[3]) : f.lineTo(p[0], p[1]))); f.closePath();
    const g = new T.ExtrudeGeometry(f, { depth: prof, bevelEnabled: true, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 4, curveSegments: 18 }); g.translate(0, 0, -prof / 2);
    return new T.Mesh(g, m);
  };
  // Una sombra blanda en el suelo, para lo que queda lejos del foco
  const mancha = (a, b) => { const m = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(a, b, 1); m.position.y = 0.06; m.renderOrder = -1; return m; };
  const OBJETOS = {
    monopatin: (d) => { const g = new T.Group(); const t = extr([[-3.6, 0.75], [-3, 0.35, -2.6, 0.35], [2.6, 0.35], [3, 0.35, 3.6, 0.75], [3.55, 0.9], [3, 0.52, 2.6, 0.52], [-2.6, 0.52], [-3, 0.52, -3.55, 0.9]], 1.7, col(d.color, 0.5), 0.05); g.add(t);
      [-2.1, 2.1].forEach((x) => [-0.75, 0.75].forEach((z) => { const r = cil(0.27, 0.34, col("#f2efe6", 0.4), x, 0.1, z); r.rotation.x = Math.PI / 2; g.add(r); })); g.position.set(5.6, 0.1, 1.2); g.rotation.y = -0.9; return g; },
    mancuernas: () => { const g = new T.Group(); [[4.6, 1.4, 0.4], [6.2, 0.2, -0.3]].forEach(([x, z, a]) => { const m = new T.Group(); const b = cil(0.12, 2.0, col("#c9ccd2", 0.25, { metalness: 1 })); b.rotation.z = Math.PI / 2; m.add(b); [-1, -0.72, 0.72, 1].forEach((k) => { const q0 = cil(k * k > 0.8 ? 0.5 : 0.62, 0.26, col("#1a1c21", 0.5), k, 0, 0, 6); q0.rotation.z = Math.PI / 2; m.add(q0); }); m.position.set(x, 0.5, z); m.rotation.y = a; g.add(m); }); return g; },
    altavoz: () => { const g = new T.Group(); g.add(caja(3.2, 5.4, 2.4, col("#1a1c21", 0.75), 0, 2.7, 0)); [[1.5, 1.15], [3.9, 0.75]].forEach(([y, r]) => { const a = cil(r, 0.2, col("#3a3d45", 0.5), 0, y, 1.2); a.rotation.x = Math.PI / 2; g.add(a); const c0 = cil(r * 0.78, 0.22, col("#0c0d10", 0.35), 0, y, 1.24, 32, r * 0.3); c0.rotation.x = Math.PI / 2; g.add(c0); }); g.position.set(6, 0, -2.5); g.rotation.y = -0.45; return g; },
    surf: (d) => { const g = new T.Group(); const t = extr([[0, 0], [1.75, 1.2, 1.75, 6.5], [1.6, 13.5, 0, 18], [-1.6, 13.5, -1.75, 6.5], [-1.75, 1.2, 0, 0]], 0.28, col(d.color, 0.25), 0.1); g.add(t); g.add(caja(0.42, 16.2, 0.06, col(d.color2, 0.4), 0, 8.6, 0.26)); g.add(caja(3.3, 0.5, 0.06, col(d.color2, 0.4), 0, 5.4, 0.26)); g.position.set(5.4, 0, -3); g.rotation.set(-0.10, -0.25, -0.06); return g; },
    palmera: () => { const g = new T.Group(), tr = col("#7a5a3c", 0.9), ho = col("#2f7a4b", 0.7, { side: T.DoubleSide }); let x = 0; for (let i = 0; i < 12; i++) { const c0 = cil(0.42 - i * 0.012, 1.5, tr, x, 0.75 + i * 1.4, 0, 12, 0.5 - i * 0.012); c0.rotation.z = -0.05; g.add(c0); x += 0.07 * (i / 4); }
      for (let i = 0; i < 11; i++) { const h = new T.PlaneGeometry(7, 1.25, 14, 2), p = h.attributes.position; for (let k = 0; k < p.count; k++) { const u = (p.getX(k) + 3.5) / 7, v = p.getY(k) / 0.62; p.setY(k, v * 0.62 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05)) * (0.75 + 0.25 * Math.abs(Math.sin(u * 30)))); p.setZ(k, 1.5 * u - 3.4 * u * u - Math.abs(v) * 0.3); p.setX(k, u * 6.4); } h.computeVertexNormals(); const m = new T.Mesh(h, ho); m.rotation.x = -Math.PI / 2; const r = new T.Group(); r.add(m); r.rotation.y = i * 0.571; r.rotation.z = (i % 3) * 0.12; r.position.set(x, 17.1, 0); g.add(r); } g.position.set(6.4, 0, -6); return g; },
    coche: (d) => { const g = new T.Group(), m = new T.MeshPhysicalMaterial({ color: d.color, roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }), n = col("#131418", 0.4), cr = col("#d7dade", 0.15, { metalness: 1 }), v = new T.MeshPhysicalMaterial({ color: "#1c2733", roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6 });
      g.add(extr([[-21, 3], [-21.2, 6.4, -18.5, 7.2], [-10, 8.0], [11, 8.0], [19, 7.4, 21, 5.6], [21.2, 3], [20, 2.2], [-20, 2.2]], 16, m, 0.5));
      if (d.alto > 0.2) { const k = d.alto; g.add(extr([[-12.5, 7.9], [-9, 12.2 * (0.8 + 0.2 * k), -5, 12.6 * (0.82 + 0.18 * k)], [3, 12.6 * (0.82 + 0.18 * k)], [7, 12.0 * (0.8 + 0.2 * k), 10.8, 7.9]], 13.6, v, 0.4)); g.add(extr([[-6.5, 12.3 * (0.82 + 0.18 * k)], [3.4, 12.3 * (0.82 + 0.18 * k)], [3.0, 13.0 * (0.82 + 0.18 * k)], [-5.6, 13.0 * (0.82 + 0.18 * k)]], 13.4, m, 0.35)); }
      else { const pb = caja(0.3, 3.8, 13, v, 6.6, 9.6, 0); pb.rotation.z = 0.5; g.add(pb); [-4, 0.5].forEach((x) => [-3.6, 3.6].forEach((z) => g.add(caja(1.3, 3.6, 4.2, col("#e7dccb", 0.7), x, 9.2, z)))); g.add(caja(14, 0.4, 13, n, -2, 8.3, 0)); }
      [-13, 13].forEach((x) => [-8.4, 8.4].forEach((z) => { const r = cil(3.1, 1.9, n, x, 2.9, z, 40); r.rotation.x = Math.PI / 2; g.add(r); const l = cil(2.0, 2.0, cr, x, 2.9, z, 10); l.rotation.x = Math.PI / 2; g.add(l); }));
      [-6, 6].forEach((z) => { g.add(caja(0.4, 1.2, 2.4, col("#fff6dd", 0.1, { emissive: "#ffe9b0", emissiveIntensity: 0.8 }), 21.2, 5.2, z)); g.add(caja(0.4, 1.0, 2.6, col("#c21f2a", 0.2, { emissive: "#a01018", emissiveIntensity: 0.6 }), -21.4, 5.6, z)); });
      g.add(caja(42, 0.35, 0.3, cr, 0, 4.4, 8.55)); g.position.set(8, -1.8, -44); g.rotation.y = -0.85; g.add(mancha(26, 11)); return g; },
    lancha: (d) => { const g = new T.Group(), m = new T.MeshPhysicalMaterial({ color: d.color, roughness: 0.2, clearcoat: 1 }); g.add(extr([[-20, 2], [-21, 8.5], [14, 8.8], [26, 9.2], [20, 4, 12, 1.2], [-16, 1.0]], 11, m, 0.8)); g.add(extr([[-20.4, 5.2], [-20.7, 6.6], [23.4, 7.4], [22.6, 6.0]], 12.9, col(d.color2, 0.3), 0.05)); g.add(caja(16, 2.6, 8, col("#e7dccb", 0.7), -6, 9.6, 0)); const pb = caja(0.3, 4, 9, new T.MeshPhysicalMaterial({ color: "#22313d", roughness: 0.05, clearcoat: 1 }), 5.5, 11, 0); pb.rotation.z = 0.55; g.add(pb); g.position.set(6, -0.8, -58); g.rotation.y = -0.6; return g; },
  };
  function objeto(d) {
    while (objG.children.length) objG.remove(objG.children[0]);
    if (!d || !OBJETOS[d.tipo]) return;
    const g = OBJETOS[d.tipo](d); g.position.y -= PIE_ALTO;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    objG.add(g);
  }
  function luz(l) {
    sol.color.set(l.sol); sol.intensity = l.fuerza; contra.color.set(l.contra); contra.intensity = l.contraF; hemi.color.set(l.cielo);
  }

  // ── El estado ──
  const estado = { fuerza: 0.2, peso: 0.6, pelo: "corto", barba: "sombra", colorPelo: "#4a3020", ropa: {}, acces: {}, objeto: null, pose: "reposo" };
  function poner(nuevo) {
    if (nuevo.objeto !== undefined && JSON.stringify(nuevo.objeto) !== JSON.stringify(estado.objeto)) objeto(nuevo.objeto);
    if (nuevo.luz) luz(nuevo.luz);
    const cambioRopa = nuevo.ropa && JSON.stringify(nuevo.ropa) !== JSON.stringify(estado.ropa);
    const gorraAntes = !!(estado.acces && estado.acces.cabeza), gorra = nuevo.acces ? !!nuevo.acces.cabeza : gorraAntes;
    const cambioPelo = gorra !== gorraAntes || ["pelo", "barba", "colorPelo"].some((k) => nuevo[k] !== undefined && nuevo[k] !== estado[k]) || !capas.listo;
    const antes = Object.keys(estado.ropa);
    Object.assign(estado, nuevo);
    [cuerpo, mallas, pest, ojos].forEach((p) => p.mezclar(estado.fuerza, estado.peso));
    volcar(mCuerpo, cuerpo); volcar(mOjos, ojos); volcar(mPest, pest);
    hundidos(estado.fuerza, estado.peso);
    const defi = lim((estado.fuerza - 0.15) / 0.85, 0, 1.2) * lim(1.35 - estado.peso * 1.5, 0.05, 1);
    uDef.value = defi * 0.75; matPiel.bumpScale = defi * 9;
    if (cambioRopa) {
      antes.forEach((h) => { if (!estado.ropa[h]) vestir(h, null); });
      Object.entries(estado.ropa).forEach(([h, d]) => vestir(h, d));
    }
    if (cosidas.piernas) vestir("interior", null);
    else if (!cosidas.interior) vestir("interior", { prenda: "calzoncillo", color: "#23262d" });
    coser();
    if (cambioPelo) {
            const P = PEINADOS[gorra ? "rapado" : estado.pelo], Bb = BARBAS[estado.barba];
      pelo("pelo", "pelo", P && { ...P, color: estado.colorPelo });
      pelo("barba", "barba", Bb && { ...Bb, color: estado.colorPelo });
      Object.defineProperty(capas, "listo", { value: true, enumerable: false, configurable: true });
    }
    peinar();
    Object.keys(colgados).forEach((h) => colgar(h, "head", null));
    Object.entries(estado.acces || {}).forEach(([h, d]) => { if (d && ACCES[d.tipo]) { const [hu, g] = ACCES[d.tipo](d); colgar(h, hu, g); } });
    sucio = true;
  }

  // ── Cámara y giro con el dedo ──
  let angulo = opciones.angulo ?? 0.35, velo = 0, zoom = opciones.zoom ?? 0, sucio = true;
  function encuadrar() {
    const an = lienzo.clientWidth || 300, al = lienzo.clientHeight || 400;
    rend.setSize(an, al, false);
    camara.aspect = an / al;
    const chico = al < 560, alto = chico ? 23.4 : 20.4, cuerpoY = chico ? 8.75 : 8.85, d = (alto / 2) / Math.tan(T.MathUtils.degToRad(camara.fov / 2)) / Math.min(1, camara.aspect / 0.46);
    const D = T.MathUtils.lerp(d, 13, zoom), y = T.MathUtils.lerp(cuerpoY, q.ojo[1] - 0.8, zoom);
    camara.position.set(0, y + 0.6, D); camara.lookAt(0, y, 0);
    camara.updateProjectionMatrix();
  }
  let dedo = null;
  lienzo.style.touchAction = "pan-y";
  lienzo.addEventListener("pointerdown", (e) => { dedo = { x: e.clientX }; velo = 0; try { lienzo.setPointerCapture(e.pointerId); } catch (x) { /* nada */ } });
  lienzo.addEventListener("pointermove", (e) => { if (!dedo) return; const d = e.clientX - dedo.x; dedo.x = e.clientX; angulo += d * 0.011; velo = d * 0.011; });
  ["pointerup", "pointercancel"].forEach((n) => lienzo.addEventListener(n, () => { dedo = null; }));
  const ro = new ResizeObserver(() => { encuadrar(); pintar(0); }); ro.observe(lienzo);

  // ── Bucle: parado si no se ve ──
  const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let vivo = true, visible = true, ult = 0, t = 0;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((l) => { visible = l[0].isIntersecting; }) : null;
  if (io) io.observe(lienzo);
  function pintar(dt) {
    t += quieto ? 0 : dt;
    if (!dedo) { angulo += velo; velo *= 0.92; }
    giro.rotation.y = angulo;
    posar(t, quieto ? 1 : dt);
    rend.render(escena, camara);
  }
  function bucle(ms) {
    if (!vivo) return;
    requestAnimationFrame(bucle);
    if (!visible || document.hidden) { ult = ms; return; }
    const dt = Math.min(0.05, (ms - ult) / 1000); ult = ms;
    pintar(dt);
  }
  poner({});
  encuadrar();
  requestAnimationFrame(bucle);

  return {
    poner, pose: ponerPose, estado,
    mirar: (a, z) => { if (a != null) angulo = a; if (z != null) { zoom = z; encuadrar(); } velo = 0; pintar(0); },
    escena, giro,
    pintar,
    destruir() { vivo = false; ro.disconnect(); if (io) io.disconnect(); rend.dispose(); },
  };
}
