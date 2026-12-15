/* Polilingo — Italiano. */
(function () {
  "use strict";
  const PL = window.PL;
  PL.idioma("it", {
    nombre: "Italiano", propio: "Italiano", sello: "è", voz: "it", alfabeto: "Los sonidos",
    articulos: /^(il|lo|la|l'|i|gli|le|un|una|uno) ?/i,
    intro: "El más cercano al español: entenderás mucho desde el primer día. El trabajo está en los artículos, las consonantes dobles y los falsos amigos.",
    textos: {
      saludos: [`ciao
arrivederci
buongiorno
buonasera
grazie
per favore | =per piacere
sì
no
scusa | =mi scusi | =scusi
a dopo | =a più tardi`, `Come stai?
Sto bene, grazie.
Piacere.
Parli spagnolo?
Non capisco.`],
      personas: [`io
tu
l'uomo
la donna
il bambino
la bambina
l'amico
il nome
il professore | =l'insegnante
lo studente`, `Mi chiamo Ana.
Come ti chiami?
Vengo dalla Spagna. | =Sono spagnolo. | =Sono spagnola.
Vivo a Madrid. | =Abito a Madrid.
Sono uno studente. | =Sono studente. | =Sono una studentessa. | =Sono studentessa.`],
      numeros: [`uno
due
tre
quattro
cinque
sei
sette
otto
nove
dieci`, `Quanti anni hai?
Ho vent'anni.
Che ora è? | =Che ore sono?
Sono le tre.
Due caffè, per favore.`],
      familia: [`la famiglia
la madre
il padre
il fratello
la sorella
il figlio
la figlia
il nonno
la nonna
il neonato | =il bebè`, `Questa è mia madre.
Ho un fratello.
Hai figli?
La mia famiglia è grande.
Mio padre è medico.`],
      comida: [`l'acqua
il pane
il caffè
il tè
il latte
la frutta
la carne
il pesce
il riso
l'uovo`, `Ho fame.
Voglio dell'acqua. | =Voglio acqua.
Mi piace il caffè.
Non mangio carne.
Il pane è buono.`],
      restaurante: [`il ristorante
il tavolo
il menù
il conto
il bicchiere
il piatto
la birra
la colazione
la cena
il cameriere`, `Un tavolo per due, per favore.
Il conto, per favore.
Che cosa mi consiglia?
Sono vegetariano. | =Sono vegetariana.
È buonissimo! | =È molto buono!`],
      ciudad: [`la strada | =la via
la città
l'albergo | =l'hotel
la stazione
l'aeroporto
la banca
il negozio
il museo
l'ospedale
il bagno`, `Dov'è il bagno?
L'albergo è vicino.
Cerco la stazione.
C'è una banca qui vicino?
Mi sono perso. | =Mi sono persa.`],
      transporte: [`il treno
l'autobus
la macchina | =l'auto | =l'automobile
l'aereo
la bicicletta
il biglietto
a destra
a sinistra
sempre dritto
lontano`, `Un biglietto, per favore.
A che ora parte il treno?
Giri a destra.
È lontano?
Vado all'aeroporto.`],
      tiempo: [`oggi
domani
ieri
adesso | =ora
il giorno
la settimana
il mese
l'anno
la mattina | =il mattino
la notte`, `Oggi è lunedì.
A domani.
Domani lavoro.
Che giorno è oggi?
Non ho tempo.`],
      casa: [`la casa
la camera | =la stanza
la cucina
la porta
la finestra
il letto
la sedia
la chiave
il telefono
il libro`, `La mia casa è piccola.
La chiave è sul tavolo.
Dov'è il mio telefono?
Apri la finestra, per favore.
Il libro è interessante.`],
      describir: [`grande
piccolo
buono
cattivo
nuovo
vecchio
caro
economico
caldo
freddo`, `È molto caro.
Il caffè è freddo.
È una buona idea.
La macchina è nuova.
La città è bella.`],
      compras: [`rosso
blu | =azzurro
verde
giallo
nero
bianco
i vestiti
la camicia
le scarpe
il cappotto`, `Quanto costa?
Mi piace il blu.
La camicia è bianca.
Cerco delle scarpe nere.
Posso pagare con la carta?`],
      verbos: [`mangiare
bere
parlare
andare
vedere
leggere
scrivere
dormire
lavorare
comprare`, `Leggo un libro.
Parlo un po' di italiano.
Lavoro in un ufficio.
Che cosa fai? | =Cosa fai?
Voglio andare al mare. | =Voglio andare in spiaggia.`],
      salud: [`il medico | =il dottore
la farmacia
la medicina
la testa
la mano
lo stomaco
il dolore
malato
l'aiuto
la polizia`, `Ho bisogno di un medico.
Mi fa male la testa. | =Ho mal di testa.
Sono malato. | =Sono malata.
Chiami la polizia.
Dov'è una farmacia?`],
    },
    notas: {
      saludos: "<b>Ciao</b> vale para llegar y para irse, pero solo con confianza. Con desconocidos: <b>buongiorno</b> y <b>arrivederci</b>. Y <b>prego</b> es «de nada», «adelante» y «dígame».",
      personas: "El tratamiento de usted es <b>Lei</b>, que también significa «ella»: <b>Lei come si chiama?</b> Delante de s + consonante, el artículo es <b>lo</b>: <b>lo studente</b>.",
      numeros: "La edad se «tiene», como en español. <b>Caffè</b> no cambia en plural, como todas las acabadas en vocal con acento: <b>un caffè, due caffè</b>.",
      familia: "El posesivo lleva artículo: <b>la mia casa</b>. Pero con un familiar en singular se quita: <b>mia madre</b>, <b>mio padre</b>. <b>La mia famiglia</b> sí lo lleva.",
      comida: "<b>Dell'acqua</b>, <b>del pane</b>: ese <b>di</b> + artículo quiere decir «algo de». En español no se traduce.",
      restaurante: "<b>La cena</b> es igual, pero la comida de mediodía es <b>il pranzo</b>. Un plato <b>buono</b> está rico; con <b>-issimo</b>, riquísimo.",
      ciudad: "<b>C'è</b> es «hay» con una cosa y <b>ci sono</b>, con varias. Aquí «hay» sí cambia.",
      transporte: "Las preposiciones se funden con el artículo: <b>a + il = al</b>, <b>a + l' = all'</b>, <b>su + il = sul</b>, <b>in + il = nel</b>.",
      tiempo: "<b>Sera</b> es la noche mientras estás despierto; <b>notte</b>, para dormir. <b>Domani</b> es mañana y <b>la mattina</b>, la mañana: aquí no se confunden.",
      casa: "El plural no lleva -s, cambia la vocal: <b>libro, libri</b>; <b>casa, case</b>; <b>chiave, chiavi</b>.",
      describir: "Solo hay un verbo para casi todo: <b>è</b>. El café <b>è freddo</b>, sin «estar». <b>Stare</b> se guarda para la salud: <b>sto bene</b>.",
      compras: "«Camisa» es <b>camicia</b>; <b>camera</b> es habitación. Los zapatos son femeninos: <b>le scarpe nere</b>.",
      verbos: "Tres familias, como en español: <b>-are</b>, <b>-ere</b>, <b>-ire</b>. El pronombre se omite igual: <b>leggo</b>, «leo».",
      salud: "Para pedir auxilio se grita <b>aiuto!</b> <b>La mano</b> es femenina, como en español, y su plural es <b>le mani</b>.",
    },
    letras: [
      { nombre: "C y G", items: [{ signo: "ci, ce", son: "chi, che", nota: "Como en «chico»", ej: "ciao", ejes: "hola" }, { signo: "chi, che", son: "ki, ke", nota: "La h la endurece", ej: "chiave", ejes: "llave" }, { signo: "gi, ge", son: "yi, ye", nota: "Como la j inglesa de «jeans»", ej: "giorno", ejes: "día" }, { signo: "ghi, ghe", son: "gui, gue", nota: "Otra vez la h", ej: "spaghetti", ejes: "espaguetis" }] },
      { nombre: "Grupos", items: [{ signo: "gli", son: "lli", nota: "La ll de quien distingue «pollo» y «poyo»", ej: "famiglia", ejes: "familia" }, { signo: "gn", son: "ñ", nota: "Nuestra ñ", ej: "bagno", ejes: "baño" }, { signo: "sci, sce", son: "shi, she", nota: "Como «shhh»", ej: "pesce", ejes: "pescado" }, { signo: "qu", son: "ku", nota: "La u siempre suena", ej: "acqua", ejes: "agua" }] },
      { nombre: "Lo que cambia", items: [{ signo: "z", son: "ts o ds", nota: "Nunca la z española", ej: "stazione", ejes: "estación" }, { signo: "v", son: "v con los dientes", nota: "No es una b: los dientes rozan el labio", ej: "verde", ejes: "verde" }, { signo: "s entre vocales", son: "s que zumba", nota: "En buena parte de Italia", ej: "casa", ejes: "casa" }, { signo: "tt, ll, nn…", son: "consonante larga", nota: "Se alarga y cambia el significado: nonno, abuelo; nono, noveno", ej: "nonno", ejes: "abuelo" }] },
    ],
    pistas: { titulo: "Falsos amigos", desc: "Parecen español, pero no dicen lo que crees.", items: [
      ["burro", "", "mantequilla"], ["salire", "", "subir; «salir» es uscire"], ["caldo", "", "caliente; el caldo es il brodo"], ["guardare", "", "mirar"], ["gamba", "", "pierna; las gambas son gamberi"], ["largo", "", "ancho; «largo» es lungo"], ["topo", "", "ratón"], ["imbarazzata", "", "avergonzada; «embarazada» es incinta"], ["autista", "", "conductor"], ["prima", "", "antes, o primera; tu prima es la cugina"], ["seta", "", "seda; las setas son funghi"], ["subito", "", "enseguida"],
    ] },
  });
})();
