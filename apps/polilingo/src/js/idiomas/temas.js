/*
 * Polilingo — Los temas, iguales para todos los idiomas: 10 palabras y 5
 * frases cada uno, en español. Cada idioma (ar.js, ja.js…) pone las suyas en el
 * mismo orden, una por línea.
 */
(function () {
  "use strict";
  const PL = (window.PL = window.PL || {});
  const T = (id, nombre, p, f) => ({ id, nombre, palabras: p.split(";").map((x) => x.trim()), frases: f.split(";").map((x) => x.trim()) });
  PL.temas = [
    T("saludos", "Saludos", "hola; adiós; buenos días; buenas noches (al llegar); gracias; por favor; sí; no; perdón; hasta luego",
      "¿Cómo estás?; Estoy bien, gracias.; Mucho gusto.; ¿Hablas español?; No entiendo."),
    T("personas", "Presentarse", "yo; tú; el hombre; la mujer; el niño; la niña; el amigo; el nombre; el profesor; el estudiante",
      "Me llamo Ana.; ¿Cómo te llamas?; Soy de España.; Vivo en Madrid.; Soy estudiante."),
    T("numeros", "Números y horas", "uno; dos; tres; cuatro; cinco; seis; siete; ocho; nueve; diez",
      "¿Cuántos años tienes?; Tengo veinte años.; ¿Qué hora es?; Son las tres.; Dos cafés, por favor."),
    T("familia", "La familia", "la familia; la madre; el padre; el hermano; la hermana; el hijo; la hija; el abuelo; la abuela; el bebé",
      "Esta es mi madre.; Tengo un hermano.; ¿Tienes hijos?; Mi familia es grande.; Mi padre es médico."),
    T("comida", "Comida y bebida", "el agua; el pan; el café; el té; la leche; la fruta; la carne; el pescado; el arroz; el huevo",
      "Tengo hambre.; Quiero agua.; Me gusta el café.; No como carne.; El pan está rico."),
    T("restaurante", "En el restaurante", "el restaurante; la mesa; la carta; la cuenta; el vaso; el plato; la cerveza; el desayuno; la cena; el camarero",
      "Una mesa para dos, por favor.; La cuenta, por favor.; ¿Qué me recomienda?; Soy vegetariano.; ¡Está muy rico!"),
    T("ciudad", "La ciudad", "la calle; la ciudad; el hotel; la estación; el aeropuerto; el banco; la tienda; el museo; el hospital; el baño",
      "¿Dónde está el baño?; El hotel está cerca.; Busco la estación.; ¿Hay un banco por aquí?; Me he perdido."),
    T("transporte", "Moverse", "el tren; el autobús; el coche; el avión; la bicicleta; el billete; a la derecha; a la izquierda; todo recto; lejos",
      "Un billete, por favor.; ¿A qué hora sale el tren?; Gire a la derecha.; ¿Está lejos?; Voy al aeropuerto."),
    T("tiempo", "Días y tiempo", "hoy; mañana; ayer; ahora; el día; la semana; el mes; el año; la mañana; la noche",
      "Hoy es lunes.; Hasta mañana.; Mañana trabajo.; ¿Qué día es hoy?; No tengo tiempo."),
    T("casa", "La casa", "la casa; la habitación; la cocina; la puerta; la ventana; la cama; la silla; la llave; el teléfono; el libro",
      "Mi casa es pequeña.; La llave está en la mesa.; ¿Dónde está mi teléfono?; Abre la ventana, por favor.; El libro es interesante."),
    T("describir", "Describir", "grande; pequeño; bueno; malo; nuevo; viejo; caro; barato; caliente; frío",
      "Es muy caro.; El café está frío.; Es una buena idea.; El coche es nuevo.; La ciudad es bonita."),
    T("compras", "Ropa y compras", "rojo; azul; verde; amarillo; negro; blanco; la ropa; la camisa; los zapatos; el abrigo",
      "¿Cuánto cuesta?; Me gusta el azul.; La camisa es blanca.; Busco unos zapatos negros.; ¿Puedo pagar con tarjeta?"),
    T("verbos", "Lo que haces", "comer; beber; hablar; ir; ver; leer; escribir; dormir; trabajar; comprar",
      "Leo un libro.; Hablo un poco de {idioma}.; Trabajo en una oficina.; ¿Qué haces?; Quiero ir a la playa."),
    T("salud", "Salud y apuros", "el médico; la farmacia; la medicina; la cabeza; la mano; el estómago; el dolor; enfermo; la ayuda; la policía",
      "Necesito un médico.; Me duele la cabeza.; Estoy enfermo.; Llame a la policía.; ¿Dónde hay una farmacia?"),
  ];

  // Un idioma. En «textos», cada línea es: texto | lectura | es:otra traducción | =otra respuesta válida
  PL.idiomas = {};
  PL.idioma = (id, d) => {
    d.id = id;
    d.items = [];
    d.porId = {};
    PL.temas.forEach((t) => {
      const [p, f] = d.textos[t.id];
      const lista = (txt, es, tipo) => txt.trim().split("\n").forEach((l, i) => {
        const c = l.split("|").map((x) => x.trim()), x = { id: id + ":" + t.id + ":" + tipo + i, tema: t.id, tipo, texto: c[0], es: (es[i] || "").replace("{idioma}", d.nombre.toLowerCase()), otras: [] };
        c.slice(1).forEach((y) => { if (y.startsWith("es:")) x.es = y.slice(3); else if (y.startsWith("=")) x.otras.push(y.slice(1)); else if (y) x.lectura = y; });
        if (d.prepara) d.prepara(x);
        x.voz = x.voz || x.texto;
        d.items.push(x);
        d.porId[x.id] = x;
      });
      lista(p, t.palabras, "p");
      lista(f, t.frases, "f");
    });
    PL.idiomas[id] = d;
  };
})();
