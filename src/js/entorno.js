/*
 * SweetSuite — En qué entorno se está y dónde vive cada cosa.
 *
 * Producción es UNA dirección: acasadovadillo.github.io. Cualquier otra
 * (localhost, la IP del Mac…) es desarrollo, y en desarrollo nada habla con
 * GitHub: el servidor de tools/dev/ hace de GitHub con datos de prueba.
 *
 * Las apps de dentro (apps/solvento, apps/ironrack, apps/agora, apps/taberna,
 * apps/polilingo, apps/raices, apps/ecom) preguntan aquí, a través de window.SweetSuite.entorno, en vez de decidirlo cada una.
 */
(function () {
  "use strict";
  const prod = location.hostname === "acasadovadillo.github.io";
  const origen = location.origin;

  const entorno = {
    prod,
    nombre: prod ? "produccion" : "desarrollo",
    // La API de contenidos de GitHub (o la que la imita en desarrollo)
    api: prod ? "https://api.github.com" : origen + "/__dev/api",
    // El repositorio privado de cada app: un archivo cifrado por cuenta y, al
    // lado, el llavero de la cuenta (<usuario>.llavero.json)
    repos: prod
      ? { solvento: { owner: "acasadovadillo", repo: "Solvento-Data", branch: "main" },
          ironrack: { owner: "acasadovadillo", repo: "Ironrack-Data", branch: "main" },
          agora: { owner: "acasadovadillo", repo: "Agora-Data", branch: "main" },
          taberna: { owner: "acasadovadillo", repo: "Taberna-Data", branch: "main" },
          polilingo: { owner: "acasadovadillo", repo: "Polilingo-Data", branch: "main" },
          raices: { owner: "acasadovadillo", repo: "Raices-Data", branch: "main" },
          ecom: { owner: "acasadovadillo", repo: "Ecom-Data", branch: "main" } }
      : { solvento: { owner: "dev", repo: "solvento-data-dev", branch: "main" },
          ironrack: { owner: "dev", repo: "ironrack-data-dev", branch: "main" },
          agora: { owner: "dev", repo: "agora-data-dev", branch: "main" },
          taberna: { owner: "dev", repo: "taberna-data-dev", branch: "main" },
          polilingo: { owner: "dev", repo: "polilingo-data-dev", branch: "main" },
          raices: { owner: "dev", repo: "raices-data-dev", branch: "main" },
          ecom: { owner: "dev", repo: "ecom-data-dev", branch: "main" } },
    // La cuenta Admin: su llavero, en un repositorio privado aparte, y la lista
    // de cuentas, que es este mismo repositorio (cuentas.json)
    admin: prod
      ? { llavero: { owner: "acasadovadillo", repo: "SweetSuite-Admin", branch: "main" },
          cuentas: { owner: "acasadovadillo", repo: "SweetSuite", branch: "main", ruta: "cuentas.json" } }
      : { llavero: { owner: "dev", repo: "sweetsuite-admin-dev", branch: "main" },
          cuentas: { owner: "dev", repo: "sweetsuite-dev", branch: "main", ruta: "cuentas.json" } },
    // Los precios públicos de Solvento (prices.json, tickers.json)
    precios: prod ? "/Solvento-Price-Update/" : "/__dev/publico/solvento/",
  };

  // Que se vea siempre dónde se está
  if (!prod) {
    document.documentElement.setAttribute("data-entorno", "desarrollo");
    document.addEventListener("DOMContentLoaded", () => {
      const b = document.createElement("div");
      b.className = "banda-entorno";
      b.textContent = "DESARROLLO · datos de prueba";
      document.body.appendChild(b);
    });
  }

  window.SweetEntorno = entorno;
})();
