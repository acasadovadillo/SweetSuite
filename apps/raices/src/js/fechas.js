/*
 * Raíces — Las fechas de la genealogía.
 *
 * En los papeles viejos casi nunca está el día exacto: «hacia 1890», «antes
 * de 1900», «entre 1880 y 1890» o solo el año. Por eso una fecha se guarda
 * como texto, en una forma corta que se ordena y se pasa a GEDCOM:
 *
 *   1890-03-12   el día          ~1890   hacia (aproximada)
 *   1890-03      el mes          <1900   antes de
 *   1890         el año          >1880   después de
 *   1880/1890    entre dos fechas (cada una, de cualquiera de las tres primeras formas)
 *
 * Lo que no se entiende se guarda tal cual, como texto libre: nunca se pierde
 * lo que se escribió. Al escribir vale como se diría: «12/3/1890», «12 de marzo
 * de 1890», «marzo de 1890», «h. 1890», «antes de 1900», «entre 1880 y 1890».
 */
(function () {
  "use strict";
  const RZ = (window.RZ = window.RZ || {});

  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const GED = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const dos = (n) => String(n).padStart(2, "0");
  const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const diasDelMes = (a, m) => new Date(a, m, 0).getDate();

  // «1890-03-12», «1890-03» o «1890»: ¿es una fecha simple válida?
  function simple(s) {
    const m = /^(\d{3,4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s || "");
    if (!m) return null;
    const a = +m[1], mes = m[2] ? +m[2] : 0, d = m[3] ? +m[3] : 0;
    if (mes && (mes < 1 || mes > 12)) return null;
    if (d && (d < 1 || d > diasDelMes(a, mes))) return null;
    return { a, m: mes, d };
  }
  const deSimple = ({ a, m, d }) => String(a) + (m ? "-" + dos(m) + (d ? "-" + dos(d) : "") : "");

  // Una fecha suelta escrita a mano, sin prefijos: devuelve la forma corta o null
  function leerSimple(t) {
    t = sinAcentos(t).replace(/\s+/g, " ").trim().replace(/\.$/, "");
    if (!t) return null;
    let m;
    if ((m = /^(\d{3,4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(t))) return valida(+m[1], m[2] ? +m[2] : 0, m[3] ? +m[3] : 0);
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{3,4})$/.exec(t))) return valida(+m[3], +m[2], +m[1]);
    if ((m = /^(\d{1,2})[/.-](\d{3,4})$/.exec(t))) return valida(+m[2], +m[1], 0);
    const mes = (x) => { const i = MESES.findIndex((n) => n === x || (x.length >= 3 && n.startsWith(x))); return i >= 0 ? i + 1 : (x === "setiembre" ? 9 : 0); };
    if ((m = /^(\d{1,2}) (?:de )?([a-z]+)\.? (?:de |del )?(\d{3,4})$/.exec(t)) && mes(m[2])) return valida(+m[3], mes(m[2]), +m[1]);
    if ((m = /^([a-z]+)\.? (?:de |del )?(\d{3,4})$/.exec(t)) && mes(m[1])) return valida(+m[2], mes(m[1]), 0);
    return null;
  }
  function valida(a, m, d) {
    const s = deSimple({ a, m, d });
    return simple(s) ? s : null;
  }

  // Lo que se escribe en el formulario → la forma corta (o el texto tal cual)
  function leer(texto) {
    const t = String(texto == null ? "" : texto).trim();
    if (!t) return "";
    if (normal(t)) return t;
    const n = sinAcentos(t).replace(/\s+/g, " ");
    let m;
    if ((m = /^entre (.+?) y (.+)$/.exec(n))) {
      const a = leerSimple(m[1]), b = leerSimple(m[2]);
      if (a && b) return a + "/" + b;
    }
    if ((m = /^(?:hacia|h\.|c\.|ca\.|circa|aprox\.?|aproximadamente|sobre|alrededor de|~)\s*(.+)$/.exec(n))) { const a = leerSimple(m[1]); if (a) return "~" + a; }
    if ((m = /^(?:antes de(?:l)?|ant\.|<)\s*(.+)$/.exec(n))) { const a = leerSimple(m[1]); if (a) return "<" + a; }
    if ((m = /^(?:despues de(?:l)?|desp\.|>)\s*(.+)$/.exec(n))) { const a = leerSimple(m[1]); if (a) return ">" + a; }
    return leerSimple(n) || t;
  }

  // ¿Está ya en la forma corta?
  function normal(s) {
    if (!s) return false;
    if (/^[~<>]/.test(s)) return !!simple(s.slice(1));
    const p = s.split("/");
    if (p.length === 2) return !!(simple(p[0]) && simple(p[1]));
    return !!simple(s);
  }

  function mostrarSimple(s) {
    const x = simple(s);
    if (!x) return s;
    if (x.d) return x.d + " de " + MESES[x.m - 1] + " de " + x.a;
    if (x.m) return MESES[x.m - 1] + " de " + x.a;
    return String(x.a);
  }
  // La forma corta → como se lee («12 de marzo de 1890», «hacia 1890»…)
  function mostrar(s) {
    if (!s) return "";
    if (!normal(s)) return s;
    if (s[0] === "~") return "hacia " + mostrarSimple(s.slice(1));
    if (s[0] === "<") return "antes de " + mostrarSimple(s.slice(1));
    if (s[0] === ">") return "después de " + mostrarSimple(s.slice(1));
    if (s.includes("/")) { const [a, b] = s.split("/"); return "entre " + mostrarSimple(a) + " y " + mostrarSimple(b); }
    return mostrarSimple(s);
  }

  // El año (para «1890–1965», ordenar y contar edades); null si no hay
  function ano(s) {
    if (!s) return null;
    const m = /(\d{3,4})/.exec(s);
    return m ? +m[1] : null;
  }
  // El año como se pone en el árbol: «1890», «~1890», «<1900»
  function anoCorto(s) {
    const a = ano(s);
    if (a == null) return "";
    return (normal(s) && /^[~<>]/.test(s) ? (s[0] === "~" ? "h. " : s[0] === "<" ? "a. " : "d. ") : normal(s) && s.includes("/") ? "h. " : "") + a;
  }
  // La fecha entera pero corta, para las cintas del árbol: «14 may 1965»,
  // «may 1965», «1965», «h. 1890», «a. 1900»… (lo que no se entiende, su año)
  function corta(s) {
    if (!s) return "";
    if (!normal(s) || s.includes("/")) return anoCorto(s);
    const pre = s[0] === "~" ? "h. " : s[0] === "<" ? "a. " : s[0] === ">" ? "d. " : "";
    const x = simple(pre ? s.slice(1) : s);
    const mes = (m) => MESES[m - 1].slice(0, 3);
    return pre + (x.d ? x.d + " " + mes(x.m) + " " + x.a : x.m ? mes(x.m) + " " + x.a : String(x.a));
  }
  // Para ordenar: año, mes y día (lo que falte, a cero)
  function orden(s) {
    if (!s) return Infinity;
    const base = normal(s) ? s.replace(/^[~<>]/, "").split("/")[0] : null;
    const x = base && simple(base);
    if (x) return x.a * 10000 + x.m * 100 + x.d;
    const a = ano(s);
    return a == null ? Infinity : a * 10000;
  }
  // Mes y día exactos (para los aniversarios), o null
  function mesDia(s) {
    if (!s || !normal(s) || /^[~<>]/.test(s) || s.includes("/")) return null;
    const x = simple(s);
    return x && x.d ? { m: x.m, d: x.d, a: x.a } : null;
  }

  // ── GEDCOM ──
  function gedSimple(s) {
    const x = simple(s);
    if (!x) return s;
    return (x.d ? x.d + " " : "") + (x.m ? GED[x.m - 1] + " " : "") + x.a;
  }
  function aGedcom(s) {
    if (!s) return "";
    if (!normal(s)) return "(" + s.replace(/[()]/g, "") + ")";
    if (s[0] === "~") return "ABT " + gedSimple(s.slice(1));
    if (s[0] === "<") return "BEF " + gedSimple(s.slice(1));
    if (s[0] === ">") return "AFT " + gedSimple(s.slice(1));
    if (s.includes("/")) { const [a, b] = s.split("/"); return "BET " + gedSimple(a) + " AND " + gedSimple(b); }
    return gedSimple(s);
  }
  function deGedSimple(t) {
    const m = /^(?:(\d{1,2}) )?(?:([A-Z]{3}) )?(\d{3,4})$/.exec(t.trim().toUpperCase());
    if (!m) return null;
    const mes = m[2] ? GED.indexOf(m[2]) + 1 : 0;
    if (m[2] && !mes) return null;
    if (m[1] && !mes) return null;
    return valida(+m[3], mes, m[1] ? +m[1] : 0);
  }
  function deGedcom(t) {
    t = String(t || "").trim();
    if (!t) return "";
    const u = t.toUpperCase().replace(/\s+/g, " ").replace(/^@#DGREGORIAN@ /, "");
    let m;
    if ((m = /^\((.*)\)$/.exec(t))) return m[1].trim();
    if ((m = /^(?:BET|FROM) (.+?) (?:AND|TO) (.+)$/.exec(u))) { const a = deGedSimple(m[1]), b = deGedSimple(m[2]); if (a && b) return a + "/" + b; }
    if ((m = /^(?:ABT|CAL|EST|INT) (.+)$/.exec(u))) { const a = deGedSimple(m[1]); if (a) return "~" + a; }
    if ((m = /^(?:BEF|TO) (.+)$/.exec(u))) { const a = deGedSimple(m[1]); if (a) return "<" + a; }
    if ((m = /^(?:AFT|FROM) (.+)$/.exec(u))) { const a = deGedSimple(m[1]); if (a) return ">" + a; }
    return deGedSimple(u) || t;
  }

  RZ.fechas = { leer, mostrar, normal, ano, anoCorto, corta, orden, mesDia, aGedcom, deGedcom, MESES, sinAcentos };
})();
