/*
 * Polilingo — Ruso. La sílaba tónica se marca con un apóstrofo tras la vocal
 * (приве'т) y se enseña con una tilde; la pronunciación aproximada sale sola.
 */
(function () {
  "use strict";
  const PL = window.PL;
  const VOC = "аеёиоуыэюя";
  const L = { а: "a", б: "b", в: "v", г: "g", д: "d", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "j", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", е: "ye", ё: "yo" };
  const TIL = { a: "á", e: "é", i: "í", o: "ó", u: "ú", y: "ý" };
  // «c» es el texto con apóstrofos. La o sin acento suena a; la e tras consonante, e.
  function suena(c) {
    return c.toLowerCase().split(" ").map((p) => {
      const n = [...p].filter((x) => VOC.includes(x)).length;
      let o = "";
      for (let i = 0; i < p.length; i++) {
        const x = p[i], ant = p[i - 1] === "'" ? p[i - 2] : p[i - 1];
        if (x === "'") continue;
        if (!(x in L)) { o += x === "—" ? "" : x; continue; }
        const ton = p[i + 1] === "'" || x === "ё" || n === 1, blanda = i > 0 && !VOC.includes(ant) && ant !== "ь" && ant !== "ъ";
        let r = L[x];
        if (x === "о" && !ton) r = "a";
        if (x === "е" && blanda) r = "e";
        if (x === "ё" && "жшчщ".includes(ant)) r = "o";
        if (x === "и" && "жшц".includes(ant)) r = "y";
        if (ton && n > 1) r = r.replace(/[aeiou]$|^y$/, (v) => TIL[v]);
        o += r;
      }
      return o;
    }).join(" ").replace(/ +/g, " ").replace(/yy/g, "y").replace(/\.$/, "").trim();
  }
  const le = (signo, son, nota, ej, ejes) => ({ signo, son, nota, ej: ej && ej.replace(/'/g, "́"), ejes });
  PL.idioma("ru", {
    nombre: "Ruso", propio: "Русский", sello: "Я", voz: "ru", alfabeto: "El cirílico", suena,
    intro: "El alfabeto se aprende en unas tardes y después se lee casi como se escribe. La tilde que verás aquí marca la sílaba fuerte: en los textos rusos no se pone.",
    quitar: (t) => t.replace(/́/g, ""),
    prepara(x) { const c = x.texto; x.texto = c.replace(/'/g, "́"); x.lectura = x.lectura || suena(c); x.voz = c.replace(/'/g, ""); },
    textos: {
      saludos: [`приве'т
до свида'ния
до'брое у'тро
до'брый ве'чер
спаси'бо
пожа'луйста | pazhálsta
да
нет | nyet
извини'те | =прости'те
пока' | es:hasta luego (a un amigo)`, `Как дела'?
У меня' всё хорошо', спаси'бо. | u menyá vsyo jarashó, spasíba
О'чень прия'тно.
Вы говори'те по-испа'нски?
Я не понима'ю.`],
      personas: [`я
ты
мужчи'на | muschína
же'нщина
ма'льчик
де'вочка
друг
и'мя
учи'тель
студе'нт`, `Меня' зову'т А'на.
Как тебя' зову'т?
Я из Испа'нии.
Я живу' в Мадри'де.
Я студе'нт. | =Я студентка.`],
      numeros: [`оди'н
два
три
четы'ре
пять
шесть
семь
во'семь
де'вять
де'сять`, `Ско'лько тебе' лет?
Мне два'дцать лет. | mnye dvátsat lyet
Кото'рый час? | katóry chas?
Три часа'.
Два ко'фе, пожа'луйста. | dva kófe, pazhálsta`],
      familia: [`семья'
мать | =ма'ма
оте'ц | =па'па
брат
сестра'
сын
дочь
де'душка
ба'бушка
малы'ш`, `Э'то моя' мать.
У меня' есть брат.
У тебя' есть де'ти?
Моя' семья' больша'я.
Мой оте'ц — врач.`],
      comida: [`вода'
хлеб
ко'фе
чай
молоко'
фрукт
мя'со
ры'ба
рис
яйцо'`, `Я хочу' есть.
Я хочу' воды'.
Мне нра'вится ко'фе. | mnye nrávitsa kófe
Я не ем мя'со.
Хлеб вку'сный.`],
      restaurante: [`рестора'н
стол | =сто'лик
меню'
счёт | schot
стака'н
таре'лка
пи'во
за'втрак
у'жин
официа'нт | afitsiánt`, `Сто'лик на двои'х, пожа'луйста. | stólik na dvaíj, pazhálsta
Счёт, пожа'луйста. | schot, pazhálsta
Что вы посове'туете? | shto vy pasavétuyete?
Я вегетариа'нец. | =Я вегетарианка.
О'чень вку'сно!`],
      ciudad: [`у'лица
го'род
гости'ница | =оте'ль
вокза'л
аэропо'рт
банк
магази'н
музе'й
больни'ца
туале'т`, `Где туале'т?
Гости'ница ря'дом.
Я ищу' вокза'л.
Здесь есть банк? | zdyes yest bank?
Я заблуди'лся. | ya zabludílsa | =Я заблудилась.`],
      transporte: [`по'езд
авто'бус
маши'на
самолёт
велосипе'д
биле'т
напра'во
нале'во
пря'мо
далеко'`, `Оди'н биле'т, пожа'луйста. | adín bilét, pazhálsta
Во ско'лько отхо'дит по'езд?
Поверни'те напра'во.
Э'то далеко'?
Я е'ду в аэропо'рт.`],
      tiempo: [`сего'дня | sevódnya
за'втра
вчера'
сейча'с
день
неде'ля
ме'сяц
год
у'тро
ночь`, `Сего'дня понеде'льник. | sevódnya panedélnik
До за'втра.
За'втра я рабо'таю.
Како'й сего'дня день? | kakóy sevódnya dyen?
У меня' нет вре'мени.`],
      casa: [`дом
ко'мната
ку'хня
дверь
окно'
крова'ть
стул
ключ
телефо'н
кни'га`, `Мой дом ма'ленький.
Ключ на столе'.
Где мой телефо'н?
Откро'йте окно', пожа'луйста. | atkróyte aknó, pazhálsta
Кни'га интере'сная.`],
      describir: [`большо'й
ма'ленький
хоро'ший
плохо'й
но'вый
ста'рый
дорого'й
дешёвый
горя'чий
холо'дный`, `Э'то о'чень до'рого.
Ко'фе холо'дный.
Э'то хоро'шая иде'я.
Маши'на но'вая.
Го'род краси'вый.`],
      compras: [`кра'сный
си'ний
зелёный
жёлтый
чёрный
бе'лый
оде'жда
руба'шка
ту'фли | =о'бувь
пальто'`, `Ско'лько э'то сто'ит?
Мне нра'вится си'ний. | mnye nrávitsa síniy
Руба'шка бе'лая.
Я ищу' чёрные ту'фли.
Мо'жно заплати'ть ка'ртой? | mózhna zaplatít kártay?`],
      verbos: [`есть | yest
пить
говори'ть
идти'
ви'деть
чита'ть
писа'ть
спать
рабо'тать
покупа'ть`, `Я чита'ю кни'гу.
Я немно'го говорю' по-ру'сски.
Я рабо'таю в о'фисе.
Что ты де'лаешь? | shto ty délayesh?
Я хочу' пойти' на пляж.`],
      salud: [`врач
апте'ка
лека'рство
голова'
рука'
желу'док
боль
больно'й
по'мощь
поли'ция | palítsiya`, `Мне ну'жен врач.
У меня' боли'т голова'.
Я бо'лен. | =Я больна.
Вы'зовите поли'цию. | výzavite palítsiyu
Где здесь апте'ка? | gde zdyes aptyéka?`],
    },
    notas: {
      saludos: "<b>Приве́т</b> es para amigos; con los demás, <b>здра́вствуйте</b> (zdrástvuyte). <b>Пожа́луйста</b> es «por favor» y también «de nada».",
      personas: "En presente no hay verbo «ser»: <b>я студе́нт</b>, «yo estudiante». Tampoco hay artículos: ni «el» ni «un».",
      numeros: "El «uno» cambia de género: <b>оди́н, одна́, одно́</b>. Y tras el número el nombre cambia de final: <b>час</b>, <b>три часа́</b>, <b>пять часо́в</b>.",
      familia: "«Tengo» se dice <b>у меня́ есть</b>, «junto a mí hay». La raya de <b>Мой оте́ц — врач</b> ocupa el sitio del verbo «ser».",
      comida: "<b>Есть</b> es «comer» y también «hay». <b>Я хочу́ есть</b>: «quiero comer», es decir, «tengo hambre».",
      restaurante: "<b>Официа́нт</b> es el camarero, pero no se le llama así en voz alta: basta con <b>извини́те!</b>",
      ciudad: "<b>Магази́н</b> no es un almacén ni una revista: es cualquier tienda. Y <b>вокза́л</b> es la estación grande; la del metro es <b>ста́нция</b>.",
      transporte: "Ir tiene dos verbos: <b>идти́</b>, a pie, y <b>е́хать</b>, en algo con ruedas. Al aeropuerto se va con <b>я е́ду</b>.",
      tiempo: "<b>Сего́дня</b> se escribe con г, pero suena «sevódnya». Los días van con minúscula, como en español.",
      casa: "<b>Дом</b> es la casa y el edificio. «En la mesa» es <b>на столе́</b>: el final cambia según la función. Son los casos, y se aprenden poco a poco, con frases.",
      describir: "El adjetivo concuerda: <b>но́вый</b> con masculino, <b>но́вая</b> con femenino, <b>но́вое</b> con neutro. El género se ve en el final: consonante, <b>-а</b> u <b>-о</b>.",
      compras: "El ruso tiene dos azules: <b>си́ний</b>, oscuro, y <b>голубо́й</b>, celeste. Para ellos son colores distintos, como para ti el rojo y el rosa.",
      verbos: "Casi todos los infinitivos acaban en <b>-ть</b>. En presente: <b>я чита́ю, ты чита́ешь, он чита́ет</b>. Muchos verbos van por parejas, según si la acción se termina o no.",
      salud: "Para pedir auxilio se grita <b>помоги́те!</b> Una mujer dice <b>я больна́</b>. <b>Рука́</b> es la mano y también el brazo.",
    },
    letras: [
      { nombre: "Iguales", nota: "Se escriben y suenan como las nuestras.", items: [le("А а", "a", "", "а'ист", "cigüeña"), le("К к", "k", "", "кот", "gato"), le("М м", "m", "", "ма'ма", "mamá"), le("О о", "o", "Sin acento suena «a»", "дом", "casa"), le("Т т", "t", "", "том", "tomo"), le("Е е", "ye", "", "ель", "abeto")] },
      { nombre: "Las que engañan", nota: "Las conoces, pero suenan a otra cosa.", items: [le("В в", "v", "No es una b", "вода'", "agua"), le("Н н", "n", "No es una h", "нос", "nariz"), le("Р р", "r", "No es una p", "рот", "boca"), le("С с", "s", "No es una c", "сок", "zumo"), le("У у", "u", "No es una y", "у'тро", "mañana"), le("Х х", "j", "Nuestra j de «jamón»", "хлеб", "pan")] },
      { nombre: "Con aire griego", items: [le("Г г", "g", "La gamma: siempre «gue»", "год", "año"), le("Д д", "d", "La delta", "да", "sí"), le("Л л", "l", "La lambda", "лимо'н", "limón"), le("П п", "p", "La pi", "парк", "parque"), le("Ф ф", "f", "La fi", "фрукт", "fruta"), le("Б б", "b", "Ojo: la otra, В, es la v", "банк", "banco")] },
      { nombre: "Nuevas vocales", items: [le("И и", "i", "Parece una N al revés", "и'мя", "nombre"), le("Й й", "y breve", "Como la y de «hoy»", "чай", "té"), le("Ы ы", "i hacia atrás", "Di «i» con la lengua retirada", "сын", "hijo"), le("Э э", "e", "Nuestra e", "э'то", "esto"), le("Ё ё", "yo", "Siempre lleva el acento", "ёлка", "árbol de Navidad"), le("Ю ю", "yu", "", "юг", "sur"), le("Я я", "ya", "No es una R al revés", "я", "yo")] },
      { nombre: "Los silbidos", items: [le("Ж ж", "zh", "La «ye» de Buenos Aires, con zumbido", "жена'", "esposa"), le("З з", "z", "Una s que zumba; parece un 3", "за'втра", "mañana"), le("Ц ц", "ts", "Como en «tse-tsé»", "центр", "centro"), le("Ч ч", "ch", "Nuestra ch", "час", "hora"), le("Ш ш", "sh", "Como «shhh»", "шко'ла", "escuela"), le("Щ щ", "sch", "Una «sh» más larga y suave", "борщ", "sopa de remolacha")] },
      { nombre: "Los signos", nota: "No suenan: cambian a la letra anterior.", items: [le("Ь ь", "signo blando", "Ablanda: л es «l» y ль tira a «ll»", "соль", "sal"), le("Ъ ъ", "signo duro", "Separa: hace una pequeña pausa", "объе'кт", "objeto")] },
    ],
    pistas: { titulo: "Te van a sonar", desc: "En cuanto leas el alfabeto, entenderás un montón de palabras. Y tres que engañan.", items: [
      ["ресторан", "restarán", "restaurante"], ["такси", "taksí", "taxi"], ["паспорт", "páspart", "pasaporte"], ["телефон", "telefón", "teléfono"], ["музыка", "múzyka", "música"], ["шоколад", "shakalád", "chocolate"], ["университет", "universityét", "universidad"], ["проблема", "prabléma", "problema"], ["спорт", "sport", "deporte"], ["магазин", "magazín", "ojo: tienda"], ["фамилия", "famíliya", "ojo: apellido; la familia es семья"], ["артист", "artíst", "ojo: actor o intérprete; el pintor es художник"],
    ] },
  });
})();
