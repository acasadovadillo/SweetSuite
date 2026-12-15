/* Polilingo — Inglés. */
(function () {
  "use strict";
  const PL = window.PL;
  PL.idioma("en", {
    nombre: "Inglés", propio: "English", sello: "w", voz: "en", alfabeto: "Los sonidos",
    articulos: /^(the|an|a|to) /i,
    intro: "La gramática del principio es sencilla: sin géneros y con pocos finales. Lo difícil es que no se lee como se escribe, así que apóyate en el audio.",
    textos: {
      saludos: [`hello | =hi
goodbye | =bye
good morning
good evening
thank you | =thanks
please
yes
no
sorry | =excuse me
see you later`, `How are you?
I'm fine, thank you. | =I'm fine, thanks. | =I'm well, thank you.
Nice to meet you.
Do you speak Spanish?
I don't understand.`],
      personas: [`I
you
man
woman
boy
girl
friend
name
teacher
student`, `My name is Ana. | =I'm Ana.
What's your name?
I'm from Spain.
I live in Madrid.
I'm a student.`],
      numeros: [`one
two
three
four
five
six
seven
eight
nine
ten`, `How old are you?
I'm twenty years old. | =I'm twenty.
What time is it?
It's three o'clock. | =It's three.
Two coffees, please.`],
      familia: [`family
mother
father
brother
sister
son
daughter
grandfather
grandmother
baby`, `This is my mother.
I have a brother.
Do you have children? | =Do you have any children?
My family is big.
My father is a doctor.`],
      comida: [`water
bread
coffee
tea
milk
fruit
meat
fish
rice
egg`, `I'm hungry.
I want water. | =I want some water.
I like coffee.
I don't eat meat.
The bread is good. | =The bread is tasty.`],
      restaurante: [`restaurant
table
menu
bill | =check
glass
plate | =dish
beer
breakfast
dinner
waiter`, `A table for two, please.
The bill, please.
What do you recommend?
I'm a vegetarian. | =I'm vegetarian.
It's delicious! | =It's very good!`],
      ciudad: [`street
city | =town
hotel
station
airport
bank
shop | =store
museum
hospital
bathroom | =toilet`, `Where is the bathroom?
The hotel is near here. | =The hotel is nearby.
I'm looking for the station.
Is there a bank near here?
I'm lost.`],
      transporte: [`train
bus
car
plane
bike | =bicycle
ticket
on the right | =to the right
on the left | =to the left
straight ahead
far`, `A ticket, please.
What time does the train leave?
Turn right.
Is it far?
I'm going to the airport.`],
      tiempo: [`today
tomorrow
yesterday
now
day
week
month
year
morning
night`, `Today is Monday.
See you tomorrow.
I work tomorrow. | =Tomorrow I work. | =I'm working tomorrow.
What day is it today?
I don't have time.`],
      casa: [`house | =home
room | =bedroom
kitchen
door
window
bed
chair
key
phone | =telephone
book`, `My house is small.
The key is on the table.
Where is my phone?
Open the window, please.
The book is interesting.`],
      describir: [`big | =large
small | =little
good
bad
new
old
expensive
cheap
hot
cold`, `It's very expensive.
The coffee is cold.
It's a good idea.
The car is new.
The city is beautiful. | =The city is pretty.`],
      compras: [`red
blue
green
yellow
black
white
clothes
shirt
shoes
coat`, `How much is it? | =How much does it cost?
I like blue.
The shirt is white.
I'm looking for black shoes.
Can I pay by card?`],
      verbos: [`eat
drink
speak | =talk
go
see
read
write
sleep
work
buy`, `I'm reading a book.
I speak a little English.
I work in an office.
What are you doing? | =What do you do?
I want to go to the beach.`],
      salud: [`doctor
pharmacy | =chemist's
medicine
head
hand
stomach
pain
ill | =sick
help
police`, `I need a doctor.
My head hurts. | =I have a headache.
I'm ill. | =I'm sick.
Call the police.
Where is there a pharmacy? | =Where is the pharmacy?`],
    },
    notas: {
      saludos: "<b>Excuse me</b> es para llamar la atención o pasar; <b>sorry</b>, para disculparte después. <b>Good night</b> solo se dice al despedirse o irse a dormir.",
      personas: "El sujeto no se puede quitar: <b>I live</b>, nunca «live». Y las profesiones llevan artículo: <b>I'm a student</b>, «soy un estudiante».",
      numeros: "La edad no se tiene, se es: <b>I'm twenty</b>, «soy veinte». Un clásico de los errores.",
      familia: "«Tu padre y tu madre» son <b>parents</b>; <b>relatives</b> son los parientes. «Hermanos», si hay chicos y chicas, es <b>brothers and sisters</b>.",
      comida: "El hambre tampoco se tiene: <b>I'm hungry</b>. Igual con la sed (<b>thirsty</b>), el frío (<b>cold</b>) y el calor (<b>hot</b>). Al hablar en general no hay artículo: <b>I like coffee</b>.",
      restaurante: "Pide con <b>can I have…?</b> o <b>I'd like…</b>; <b>I want</b> suena seco. La cuenta es <b>bill</b> en el Reino Unido y <b>check</b> en Estados Unidos.",
      ciudad: "«Hay» es <b>there is</b> con una cosa y <b>there are</b> con varias. En pregunta se le da la vuelta: <b>is there…?</b>",
      transporte: "Para lo que está pasando o ya está decidido: <b>I'm going</b>. La <b>-ing</b> es nuestro «-ando», pero se usa mucho más.",
      tiempo: "Los días y los meses van con mayúscula: <b>Monday, May</b>. Con días se usa <b>on</b>; con meses, <b>in</b>; con horas, <b>at</b>.",
      casa: "<b>House</b> es el edificio y <b>home</b>, tu hogar. «En casa» es <b>at home</b>. «En la mesa» es <b>on</b>: encima, tocando.",
      describir: "El adjetivo va delante y no cambia nunca: <b>a new car, two new cars</b>. Sin género y sin plural.",
      compras: "<b>Clothes</b> es siempre plural y se dice casi como <b>close</b>: una sola sílaba.",
      verbos: "Solo cambia con él o ella, que añade <b>-s</b>: <b>I work, she works</b>. Para preguntar o negar hace falta <b>do</b>: <b>do you work?</b>, <b>I don't work</b>.",
      salud: "Para pedir auxilio se grita <b>help!</b> Y cuidado: <b>I'm constipated</b> es estar estreñido. Lo tuyo es <b>a cold</b>.",
    },
    letras: [
      { nombre: "Vocales", items: [{ signo: "ee, ea", son: "i larga", nota: "Alárgala: «sheep» es oveja y «ship», barco", ej: "sleep", ejes: "dormir" }, { signo: "i corta", son: "entre i y e", nota: "Relajada, sin estirar los labios", ej: "fish", ejes: "pescado" }, { signo: "oo", son: "u larga", nota: "Casi siempre", ej: "room", ejes: "habitación" }, { signo: "u corta", son: "a breve", nota: "Suena a «a»", ej: "bus", ejes: "autobús" }, { signo: "vocal sin acento", son: "e apagada", nota: "Casi no se oye: es el sonido más común del inglés", ej: "doctor", ejes: "médico" }] },
      { nombre: "Consonantes", items: [{ signo: "th (three)", son: "z de «zapato»", nota: "La lengua entre los dientes", ej: "three", ejes: "tres" }, { signo: "th (this)", son: "d de «cada»", nota: "Igual, pero con voz", ej: "mother", ejes: "madre" }, { signo: "sh", son: "sh", nota: "Como «shhh», no «ch»", ej: "shop", ejes: "tienda" }, { signo: "h", son: "j muy suave", nota: "Solo aire, sin raspar", ej: "hotel", ejes: "hotel" }, { signo: "w", son: "u", nota: "Empieza como «huevo»", ej: "water", ejes: "agua" }] },
      { nombre: "Trampas", items: [{ signo: "s- + consonante", son: "s sin e delante", nota: "«Spain», no «espain»", ej: "street", ejes: "calle" }, { signo: "kn-", son: "n", nota: "La k no suena", ej: "knife", ejes: "cuchillo" }, { signo: "-ight", son: "ait", nota: "La gh es muda", ej: "night", ejes: "noche" }, { signo: "v", son: "v con los dientes", nota: "No es una b: «very», no «berry»", ej: "seven", ejes: "siete" }] },
    ],
    pistas: { titulo: "Falsos amigos", desc: "Parecen español, pero no dicen lo que crees.", items: [
      ["embarrassed", "", "avergonzado; «embarazada» es pregnant"], ["actually", "", "en realidad; «actualmente» es currently"], ["library", "", "biblioteca; la librería es a bookshop"], ["carpet", "", "alfombra; la carpeta es a folder"], ["exit", "", "salida; «éxito» es success"], ["realise", "", "darse cuenta; «realizar» es to carry out"], ["sensible", "", "sensato; «sensible» es sensitive"], ["assist", "", "ayudar; «asistir» es to attend"], ["rope", "", "cuerda; la ropa son clothes"], ["soap", "", "jabón; la sopa es soup"], ["large", "", "grande; «largo» es long"], ["pretend", "", "fingir; «pretender» es to intend"],
    ] },
  });
})();
