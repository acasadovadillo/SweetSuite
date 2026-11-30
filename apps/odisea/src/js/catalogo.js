/*
 * Odisea — Lo que hay en la tienda, los lugares y las sugerencias.
 *
 * Cada cosa: id, hueco (dónde va), nombre, precio, nivel (desde cuál se puede
 * comprar) y «def», lo que entiende el avatar (avatar.js). Lo de precio 0 se
 * tiene desde el principio.
 */
(function () {
  "use strict";
  const OD = (window.OD = window.OD || {});

  const HUECOS = [
    { id: "torso", nombre: "Arriba" },
    { id: "encima", nombre: "Por encima" },
    { id: "piernas", nombre: "Abajo" },
    { id: "pies", nombre: "Calzado" },
    { id: "ojos", nombre: "Gafas" },
    { id: "cabeza", nombre: "Gorras" },
    { id: "cuello", nombre: "Cadenas" },
    { id: "muneca", nombre: "Relojes" },
    { id: "lugar", nombre: "Lugares" },
    { id: "objeto", nombre: "Caprichos" },
  ];
  const c = (id, hueco, nombre, precio, nivel, def) => ({ id, hueco, nombre, precio, nivel, def });
  const COSAS = [
    // Arriba
    c("cam-gris", "torso", "Camiseta gris", 0, 1, { prenda: "camiseta", color: "#8d9096" }),
    c("cam-blanca", "torso", "Camiseta blanca", 60, 1, { prenda: "camiseta", color: "#ece8df" }),
    c("cam-negra", "torso", "Camiseta negra", 60, 1, { prenda: "camiseta", color: "#1d1f24" }),
    c("tirantes-b", "torso", "Tirantes blanca", 90, 2, { prenda: "tirantes", color: "#efece4" }),
    c("cam-rayas", "torso", "Camiseta marinera", 120, 2, { prenda: "camiseta", color: "#eeeae0", dibujo: 2, color2: "#27406b" }),
    c("tirantes-n", "torso", "Tirantes de entrenar", 150, 3, { prenda: "tirantes", color: "#20242b", dibujo: 4, color2: "#e8734a" }),
    c("polo-verde", "torso", "Polo verde", 180, 4, { prenda: "polo", color: "#2f6f55" }),
    c("hawai-azul", "torso", "Camisa tropical noche", 320, 5, { prenda: "camiseta", color: "#16324f", dibujo: 1, color2: "#f29cb7", color3: "#58b7a4" }),
    c("hawai-rosa", "torso", "Camisa tropical atardecer", 420, 7, { prenda: "camiseta", color: "#e0607e", dibujo: 1, color2: "#ffd27a", color3: "#3c9aa8" }),
    c("sin-torso", "torso", "A pecho descubierto", 500, 8, null),
    // Por encima
    c("sud-granate", "encima", "Sudadera granate", 200, 3, { prenda: "sudadera", color: "#6b2632", rugoso: 0.95 }),
    c("sud-crema", "encima", "Sudadera crema", 240, 4, { prenda: "sudadera", color: "#d9cdb6", rugoso: 0.95 }),
    c("chaq-vaquera", "encima", "Cazadora vaquera", 480, 6, { prenda: "chaqueta", color: "#46638a", dibujo: 3, color2: "#9fb5cf" }),
    c("chaq-cuero", "encima", "Cazadora de cuero", 1200, 10, { prenda: "chaqueta", color: "#17130f", rugoso: 0.38 }),
    c("chaq-roja", "encima", "Cazadora coral", 1500, 13, { prenda: "chaqueta", color: "#c9403f", rugoso: 0.5 }),
    // Abajo
    c("pan-chandal", "piernas", "Pantalón gris", 0, 1, { prenda: "pantalon", color: "#54585f" }),
    c("ban-azul", "piernas", "Bermudas azules", 70, 1, { prenda: "banador", color: "#2f4d78" }),
    c("vaq-azul", "piernas", "Vaqueros", 140, 2, { prenda: "pantalon", color: "#3b5578", dibujo: 3, color2: "#9fb5cf" }),
    c("ban-tropical", "piernas", "Bañador tropical", 220, 4, { prenda: "banador", color: "#2d6f7a", dibujo: 1, color2: "#f2c14e", color3: "#e8734a" }),
    c("vaq-negro", "piernas", "Vaqueros negros", 200, 4, { prenda: "pantalon", color: "#1e2026", dibujo: 3, color2: "#4a4d55" }),
    c("chino", "piernas", "Chinos arena", 260, 5, { prenda: "pantalon", color: "#b59b74" }),
    c("pan-lino", "piernas", "Pantalón de lino", 520, 9, { prenda: "pantalon", color: "#e7dfcf" }),
    // Calzado
    c("zap-viejas", "pies", "Zapatillas de siempre", 0, 1, { prenda: "calzado", color: "#6d7178", color2: "#d7d7d7", color3: "#8b8f96", dibujo: 5 }),
    c("zap-blancas", "pies", "Zapatillas blancas", 160, 2, { prenda: "calzado", color: "#e4e4e2", color2: "#ffffff", color3: "#d23c3c", dibujo: 5, rugoso: 0.6 }),
    c("zap-negras", "pies", "Zapatillas negras", 220, 3, { prenda: "calzado", color: "#1b1d22", color2: "#f2f2f2", color3: "#ffffff", dibujo: 5 }),
    c("zap-running", "pies", "Zapatillas de correr", 380, 6, { prenda: "calzado", color: "#31b9b0", color2: "#ffffff", color3: "#f6b94b", dibujo: 5, rugoso: 0.6 }),
    c("botas", "pies", "Botas", 520, 8, { prenda: "calzado", color: "#4a2f1d", color2: "#1d1510", color3: "#4a2f1d", dibujo: 5, rugoso: 0.5 }),
    c("descalzo", "pies", "Descalzo", 40, 1, null),
    // Accesorios
    c("gaf-negras", "ojos", "Gafas de sol", 180, 2, { tipo: "gafas", color: "#15110f" }),
    c("gaf-doradas", "ojos", "Gafas doradas", 600, 8, { tipo: "gafas", color: "#4a3016", color2: "#d9a93f" }),
    c("gaf-rosa", "ojos", "Gafas de espejo", 900, 11, { tipo: "gafas", color: "#b8467e", color2: "#e9e9ee" }),
    c("gorra-negra", "cabeza", "Gorra negra", 130, 2, { tipo: "gorra", color: "#1b1e24" }),
    c("gorra-coral", "cabeza", "Gorra coral", 180, 3, { tipo: "gorra", color: "#c8483f" }),
    c("gorra-turq", "cabeza", "Gorra turquesa", 240, 5, { tipo: "gorra", color: "#2a9d95" }),
    c("cad-plata", "cuello", "Cadena de plata", 450, 5, { tipo: "cadena", color: "#cfd3da" }),
    c("cad-oro", "cuello", "Cadena de oro", 1400, 10, { tipo: "cadena", color: "#e8b84a" }),
    c("rel-digital", "muneca", "Reloj deportivo", 200, 3, { tipo: "reloj", color: "#2a2d33", correa: "#16181c" }),
    c("rel-acero", "muneca", "Reloj de acero", 900, 8, { tipo: "reloj", color: "#c9ccd2" }),
    c("rel-oro", "muneca", "Reloj de oro", 3200, 15, { tipo: "reloj", color: "#e0b04a", color2: "#1d3a2c" }),
    // Lugares
    c("barrio", "lugar", "El barrio", 0, 1, "barrio"),
    c("gimnasio", "lugar", "El gimnasio", 300, 3, "gimnasio"),
    c("playa", "lugar", "La playa", 600, 5, "playa"),
    c("neon", "lugar", "La avenida de noche", 1100, 8, "neon"),
    c("puerto", "lugar", "El puerto", 2200, 12, "puerto"),
    c("atico", "lugar", "El ático", 5000, 18, "atico"),
    // Caprichos
    c("monopatin", "objeto", "Monopatín", 250, 3, { tipo: "monopatin", color: "#e8734a" }),
    c("mancuernas", "objeto", "Mancuernas", 350, 4, { tipo: "mancuernas" }),
    c("altavoz", "objeto", "Altavoz", 400, 5, { tipo: "altavoz" }),
    c("surf", "objeto", "Tabla de surf", 700, 6, { tipo: "surf", color: "#f4efe2", color2: "#e0607e" }),
    c("palmera", "objeto", "Palmera", 800, 7, { tipo: "palmera" }),
    c("utilitario", "objeto", "Coche de segunda mano", 2500, 10, { tipo: "coche", color: "#7d8fa3", alto: 1 }),
    c("descapotable", "objeto", "Descapotable", 6000, 16, { tipo: "coche", color: "#2a9d95", alto: 0 }),
    c("deportivo", "objeto", "Deportivo", 10000, 22, { tipo: "coche", color: "#c8303a", alto: 0.55 }),
    c("lancha", "objeto", "Lancha", 16000, 28, { tipo: "lancha", color: "#f1efe9", color2: "#16324f" }),
  ];
  const cosa = (id) => COSAS.find((x) => x.id === id);

  // Para empezar: hábitos de cada área
  const SUGERENCIAS = [
    { nombre: "Entrenar", area: "cuerpo", dificultad: 3, frec: { tipo: "semana", veces: 4 }, auto: "ironrack", marcado: true },
    { nombre: "Andar media hora", area: "cuerpo", dificultad: 1, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] } },
    { nombre: "Estirar", area: "cuerpo", dificultad: 1, frec: { tipo: "dias", dias: [0, 2, 4] } },
    { nombre: "Leer 20 minutos", area: "mente", dificultad: 2, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] }, marcado: true },
    { nombre: "Estudiar un rato", area: "mente", dificultad: 3, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4] } },
    { nombre: "Diez minutos en silencio", area: "mente", dificultad: 1, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] } },
    { nombre: "Quedar con alguien", area: "social", dificultad: 2, frec: { tipo: "semana", veces: 2 }, marcado: true },
    { nombre: "Llamar a la familia", area: "social", dificultad: 1, frec: { tipo: "semana", veces: 2 }, marcado: true },
    { nombre: "Conocer a alguien nuevo", area: "social", dificultad: 3, frec: { tipo: "semana", veces: 1 } },
    { nombre: "Apuntar los gastos", area: "dinero", dificultad: 1, frec: { tipo: "semana", veces: 1 }, marcado: true },
    { nombre: "Día sin gastar de más", area: "dinero", dificultad: 2, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4] } },
    { nombre: "Dormir 7 horas", area: "cuidado", dificultad: 2, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] }, marcado: true },
    { nombre: "Beber agua", area: "cuidado", dificultad: 1, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] } },
    { nombre: "Comer casero", area: "cuidado", dificultad: 2, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4] } },
    { nombre: "Sin móvil en la cama", area: "cuidado", dificultad: 2, frec: { tipo: "dias", dias: [0, 1, 2, 3, 4, 5, 6] } },
  ];

  const PELOS = [["rapado", "Rapado"], ["corto", "Corto"], ["tupe", "Tupé"], ["melena", "Melena"]];
  const BARBAS = [["", "Afeitado"], ["corta", "Corta"], ["larga", "Larga"]];
  const COLORES_PELO = [["#17120f", "Negro"], ["#4a3020", "Castaño"], ["#7a5230", "Castaño claro"], ["#b98d4f", "Rubio"], ["#8a3b1e", "Pelirrojo"], ["#9a9a9c", "Canoso"]];
  const COMPLEXIONES = [["delgada", "Delgado"], ["normal", "Normal"], ["barriga", "Con barriga"]];

  OD.catalogo = { HUECOS, COSAS, cosa, SUGERENCIAS, PELOS, BARBAS, COLORES_PELO, COMPLEXIONES };
})();
