/*
 * Ironrack — Las cuentas del cardio, sin pantalla (las pruebas las usan tal cual).
 *
 *   leerGpx(texto)      los puntos de un GPX (Strava, Garmin, el reloj…)
 *   resumir(puntos)     distancia, tiempos, desnivel, parciales y la ruta
 *                       comprimida, lista para guardar en una actividad
 *
 * La ruta no se guarda entera: se simplifica (lo que no se ve en el mapa
 * sobra) y se codifica como una polilínea (el formato de los mapas, a 1e-5
 * grados). La altura se guarda como un perfil de unos 120 puntos. Así una
 * salida ocupa unos pocos kB en el documento cifrado.
 */
(function () {
  "use strict";
  const IR = (window.IR = window.IR || {});

  const R = 6371008.8;
  const rad = (g) => (g * Math.PI) / 180;
  function distancia(a, b) {
    const dφ = rad(b.lat - a.lat), dλ = rad(b.lon - a.lon);
    const h = Math.sin(dφ / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dλ / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // ── GPX ──
  // { nombre, tipo, puntos: [{ lat, lon, ele, t (ms), fc }] }
  function leerGpx(texto) {
    const doc = new DOMParser().parseFromString(texto, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("El archivo no es un GPX válido");
    const pts = [...doc.getElementsByTagName("trkpt"), ...(doc.getElementsByTagName("trkpt").length ? [] : doc.getElementsByTagName("rtept"))];
    const hijo = (n, nombre) => { for (const c of n.getElementsByTagName("*")) if (c.localName === nombre) return c.textContent; return null; };
    const puntos = pts.map((p) => {
      const ele = parseFloat(hijo(p, "ele")), t = hijo(p, "time"), fc = parseFloat(hijo(p, "hr"));
      return { lat: parseFloat(p.getAttribute("lat")), lon: parseFloat(p.getAttribute("lon")), ele: isFinite(ele) ? ele : null, t: t ? Date.parse(t) : null, fc: isFinite(fc) ? fc : null };
    }).filter((p) => isFinite(p.lat) && isFinite(p.lon));
    if (puntos.length < 2) throw new Error("El GPX no tiene una ruta (hacen falta al menos dos puntos)");
    const trk = doc.getElementsByTagName("trk")[0];
    const nombre = trk ? hijo(trk, "name") : hijo(doc.documentElement, "name");
    const tipo = trk ? hijo(trk, "type") : null;
    return { nombre: nombre ? nombre.trim() : "", tipo: tipo ? tipo.trim().toLowerCase() : "", puntos };
  }
  // Lo que Strava o Garmin ponen en <type>, a nuestras actividades
  function tipoDeGpx(t) {
    t = String(t || "");
    // Strava pone a veces un número: 9 es correr y 1, bici
    if (/run|carrera|correr/.test(t) || t === "9") return "correr";
    if (/ride|bik|cycl|bici/.test(t) || t === "1") return "bici";
    if (/hik|sender/.test(t)) return "senderismo";
    if (/walk|andar|camin/.test(t)) return "andar";
    if (/swim|nata/.test(t)) return "natacion";
    if (/row|remo/.test(t)) return "remo";
    return "";
  }

  // ── Altura: suavizada, y solo cuentan los cambios de más de 3 m ──
  function desnivel(eles) {
    const v = eles.filter((e) => e != null);
    if (v.length < 2) return { sube: 0, baja: 0 };
    const k = 2, s = v.map((_, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(v.length - 1, i + k); j++) { t += v[j]; n++; } return t / n; });
    let sube = 0, baja = 0, ref = s[0];
    for (const e of s) {
      if (e - ref >= 3) { sube += e - ref; ref = e; }
      else if (ref - e >= 3) { baja += ref - e; ref = e; }
    }
    return { sube: Math.round(sube), baja: Math.round(baja) };
  }

  // ── Simplificar (Douglas-Peucker sobre metros) ──
  function simplificar(puntos, tol) {
    if (puntos.length < 3) return puntos.slice();
    const lat0 = rad(puntos[0].lat), m = puntos.map((p) => [rad(p.lon) * Math.cos(lat0) * R, rad(p.lat) * R]);
    const quedan = new Uint8Array(puntos.length); quedan[0] = quedan[puntos.length - 1] = 1;
    const pila = [[0, puntos.length - 1]];
    while (pila.length) {
      const [a, b] = pila.pop();
      let max = 0, idx = -1;
      const [ax, ay] = m[a], [bx, by] = m[b], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      for (let i = a + 1; i < b; i++) {
        const t = l2 ? Math.max(0, Math.min(1, ((m[i][0] - ax) * dx + (m[i][1] - ay) * dy) / l2)) : 0;
        const d = Math.hypot(m[i][0] - (ax + t * dx), m[i][1] - (ay + t * dy));
        if (d > max) { max = d; idx = i; }
      }
      if (max > tol) { quedan[idx] = 1; pila.push([a, idx], [idx, b]); }
    }
    return puntos.filter((_, i) => quedan[i]);
  }

  // ── Polilínea codificada (el formato de los mapas) ──
  function codificar(puntos) {
    let out = "", pLat = 0, pLon = 0;
    const num = (v) => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 0x20) { out += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
    for (const p of puntos) {
      const lat = Math.round(p.lat * 1e5), lon = Math.round(p.lon * 1e5);
      num(lat - pLat); num(lon - pLon); pLat = lat; pLon = lon;
    }
    return out;
  }
  function decodificar(s) {
    const out = []; let i = 0, lat = 0, lon = 0;
    const num = () => { let r = 0, d = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << d; d += 5; } while (b >= 0x20); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < s.length) { lat += num(); lon += num(); out.push({ lat: lat / 1e5, lon: lon / 1e5 }); }
    return out;
  }

  /*
   * Todo lo de una salida, desde sus puntos:
   *   distancia (m), duracion y enMovimiento (s), sube y baja (m), fc media,
   *   parciales (segundos de cada km entero), ruta (polilínea) y perfil
   *   ([[metros, altura], …]).
   */
  function resumir(puntos) {
    const conT = puntos.every((p) => p.t != null);
    let d = 0, mov = 0, fcT = 0, fcN = 0;
    const acum = [0], parciales = [];
    let kmSig = 1000, tKm = conT ? puntos[0].t : 0;
    for (let i = 1; i < puntos.length; i++) {
      const a = puntos[i - 1], b = puntos[i], tramo = distancia(a, b);
      d += tramo; acum.push(d);
      if (conT) {
        const dt = (b.t - a.t) / 1000;
        // En movimiento: más de 0,5 m/s y sin un salto de más de dos minutos
        if (dt > 0 && dt < 120 && tramo / dt > 0.5) mov += dt;
        while (d >= kmSig && tramo > 0) {
          const f = (kmSig - (d - tramo)) / tramo, tCruce = a.t + f * (b.t - a.t);
          parciales.push(Math.round((tCruce - tKm) / 1000));
          tKm = tCruce; kmSig += 1000;
        }
      }
      if (b.fc) { fcT += b.fc; fcN++; }
    }
    const { sube, baja } = desnivel(puntos.map((p) => p.ele));
    // El perfil: ~120 alturas repartidas por la distancia
    const perfil = [];
    if (puntos.some((p) => p.ele != null)) {
      const n = Math.min(120, puntos.length), paso = d / Math.max(1, n - 1);
      let j = 0;
      for (let k = 0; k < n; k++) {
        const objetivo = k * paso;
        while (j < puntos.length - 1 && acum[j + 1] < objetivo) j++;
        const e = puntos[j].ele;
        if (e != null) perfil.push([Math.round(objetivo), Math.round(e)]);
      }
    }
    // Tolerancia según el tamaño: que no pase de unos 700 puntos
    let tol = 4, simple = simplificar(puntos, tol);
    while (simple.length > 700 && tol < 60) { tol *= 1.6; simple = simplificar(puntos, tol); }
    return {
      distancia: Math.round(d), sube, baja,
      duracion: conT ? Math.round((puntos[puntos.length - 1].t - puntos[0].t) / 1000) : 0,
      enMovimiento: conT ? Math.round(mov) : 0,
      inicio: conT ? puntos[0].t : null,
      fc: fcN ? Math.round(fcT / fcN) : null,
      parciales, perfil, ruta: codificar(simple),
    };
  }

  // Lo mejor en una distancia de km enteros, con los parciales: [segundos, desde el km]
  function mejorEn(parciales, km) {
    if (!parciales || parciales.length < km) return null;
    let t = 0, mejor = Infinity, desde = 0;
    for (let i = 0; i < parciales.length; i++) {
      t += parciales[i];
      if (i >= km) t -= parciales[i - km];
      if (i >= km - 1 && t < mejor) { mejor = t; desde = i - km + 1; }
    }
    return { seg: mejor, desde };
  }

  // Duración escrita a mano: «45», «45:30», «1:05:30» → segundos
  function leerDuracion(txt) {
    const p = String(txt || "").trim().replace(",", ".").split(":").map(Number);
    if (!p.length || p.some((x) => !isFinite(x) || x < 0)) return null;
    const s = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60;
    return s > 0 ? Math.round(s) : null;
  }

  IR.geo = { distancia, leerGpx, tipoDeGpx, desnivel, simplificar, codificar, decodificar, resumir, mejorEn, leerDuracion };
})();
