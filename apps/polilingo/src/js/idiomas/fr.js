/* Polilingo — Francés. */
(function () {
  "use strict";
  const PL = window.PL;
  PL.idioma("fr", {
    nombre: "Francés", propio: "Français", sello: "ç", voz: "fr", alfabeto: "Los sonidos",
    articulos: /^(le|la|l'|les|un|une|des) ?/i,
    intro: "Leído se parece mucho al español; oído, no tanto. Escucha cada palabra antes de mirarla escrita: el final casi nunca se pronuncia.",
    textos: {
      saludos: [`salut
au revoir
bonjour
bonsoir
merci
s'il vous plaît | =s'il te plaît
oui
non
pardon | =désolé | =excusez-moi
à plus tard | =à bientôt`, `Comment ça va ? | =Ça va ?
Je vais bien, merci. | =Ça va bien, merci.
Enchanté. | =Enchantée.
Tu parles espagnol ? | =Parlez-vous espagnol ?
Je ne comprends pas.`],
      personas: [`je | =moi
tu | =toi
l'homme
la femme
le garçon
la fille
l'ami
le nom | =le prénom
le professeur
l'étudiant`, `Je m'appelle Ana.
Comment tu t'appelles ? | =Comment t'appelles-tu ?
Je viens d'Espagne.
J'habite à Madrid.
Je suis étudiant. | =Je suis étudiante.`],
      numeros: [`un
deux
trois
quatre
cinq
six
sept
huit
neuf
dix`, `Quel âge as-tu ? | =Tu as quel âge ?
J'ai vingt ans.
Quelle heure est-il ? | =Il est quelle heure ?
Il est trois heures.
Deux cafés, s'il vous plaît.`],
      familia: [`la famille
la mère
le père
le frère
la sœur
le fils
la fille | es:la hija
le grand-père
la grand-mère
le bébé`, `C'est ma mère.
J'ai un frère.
Tu as des enfants ?
Ma famille est grande.
Mon père est médecin.`],
      comida: [`l'eau
le pain
le café
le thé
le lait
le fruit | =les fruits
la viande
le poisson
le riz
l'œuf`, `J'ai faim.
Je veux de l'eau.
J'aime le café.
Je ne mange pas de viande.
Le pain est bon.`],
      restaurante: [`le restaurant
la table
la carte
l'addition
le verre
l'assiette
la bière
le petit-déjeuner
le dîner
le serveur`, `Une table pour deux, s'il vous plaît.
L'addition, s'il vous plaît.
Qu'est-ce que vous me conseillez ?
Je suis végétarien. | =Je suis végétarienne.
C'est très bon !`],
      ciudad: [`la rue
la ville
l'hôtel
la gare
l'aéroport
la banque
le magasin
le musée
l'hôpital
les toilettes`, `Où sont les toilettes ?
L'hôtel est tout près.
Je cherche la gare.
Il y a une banque par ici ?
Je suis perdu. | =Je suis perdue.`],
      transporte: [`le train
le bus
la voiture
l'avion
le vélo
le billet
à droite
à gauche
tout droit
loin`, `Un billet, s'il vous plaît.
À quelle heure part le train ?
Tournez à droite.
C'est loin ?
Je vais à l'aéroport.`],
      tiempo: [`aujourd'hui
demain
hier
maintenant
le jour
la semaine
le mois
l'année | =l'an
le matin
la nuit`, `Aujourd'hui, c'est lundi.
À demain.
Demain, je travaille.
Quel jour sommes-nous ?
Je n'ai pas le temps.`],
      casa: [`la maison
la chambre
la cuisine
la porte
la fenêtre
le lit
la chaise
la clé | =la clef
le téléphone
le livre`, `Ma maison est petite.
La clé est sur la table.
Où est mon téléphone ?
Ouvre la fenêtre, s'il te plaît.
Le livre est intéressant.`],
      describir: [`grand
petit
bon
mauvais
nouveau | =neuf
vieux
cher
pas cher | =bon marché
chaud
froid`, `C'est très cher.
Le café est froid.
C'est une bonne idée.
La voiture est neuve.
La ville est belle. | =La ville est jolie.`],
      compras: [`rouge
bleu
vert
jaune
noir
blanc
les vêtements
la chemise
les chaussures
le manteau`, `Ça coûte combien ? | =Combien ça coûte ?
J'aime le bleu.
La chemise est blanche.
Je cherche des chaussures noires.
Je peux payer par carte ?`],
      verbos: [`manger
boire
parler
aller
voir
lire
écrire
dormir
travailler
acheter`, `Je lis un livre.
Je parle un peu français.
Je travaille dans un bureau.
Qu'est-ce que tu fais ?
Je veux aller à la plage.`],
      salud: [`le médecin
la pharmacie
le médicament
la tête
la main
l'estomac
la douleur
malade
l'aide
la police`, `J'ai besoin d'un médecin.
J'ai mal à la tête.
Je suis malade.
Appelez la police.
Où est la pharmacie ? | es:¿Dónde está la farmacia?`],
    },
    notas: {
      saludos: "Di <b>bonjour</b> siempre al entrar en una tienda o un bar: no hacerlo queda mal. Y es <b>vous</b> con quien no conoces; <b>tu</b>, con amigos.",
      personas: "El sujeto es obligatorio: <b>je suis</b>, nunca solo «suis». <b>Je</b> solo acompaña a un verbo; «yo» a secas es <b>moi</b>.",
      numeros: "Hasta 69 es fácil. Luego se suma y se multiplica: 70 es <b>soixante-dix</b> (60+10), 80 es <b>quatre-vingts</b> (4×20) y 90, <b>quatre-vingt-dix</b>.",
      familia: "<b>Fille</b> es «hija» y también «niña». El posesivo concuerda con lo poseído, como en español, pero también en singular: <b>mon père, ma mère</b>.",
      comida: "Lo que no se cuenta lleva <b>du</b>, <b>de la</b> o <b>de l'</b>: <b>je veux de l'eau</b>. Y en negativo se queda en <b>de</b>: <b>pas de viande</b>.",
      restaurante: "<b>La carte</b> es la carta y <b>le menu</b>, el menú del día. Pide <b>une carafe d'eau</b>: es agua del grifo y no se cobra.",
      ciudad: "<b>Il y a</b> es «hay». Para preguntar basta con subir el tono al final: <b>il y a une banque ?</b>",
      transporte: "<b>Droite</b> (derecha) y <b>droit</b> (recto) se diferencian en una t que suena: «druat» y «drua».",
      tiempo: "<b>Matin</b> es la parte del día; <b>demain</b>, el día siguiente. Las negaciones van en dos piezas, <b>ne… pas</b>, aunque al hablar el <b>ne</b> se pierde.",
      casa: "<b>Chez</b> es una palabra muy útil que nos falta: <b>chez moi</b> es «en mi casa» y <b>chez le médecin</b>, «en el médico».",
      describir: "Ser y estar son el mismo verbo: <b>être</b>. El adjetivo suele ir detrás, pero los más corrientes (<b>grand, petit, bon, beau</b>) van delante.",
      compras: "El femenino se hace con <b>-e</b>, y muchas veces solo se nota en que suena la última consonante: <b>vert</b> (ver), <b>verte</b> (vert).",
      verbos: "En los verbos en <b>-er</b>, <b>je parle, tu parles, il parle</b> e <b>ils parlent</b> suenan exactamente igual. Por eso hace falta el pronombre.",
      salud: "Para pedir auxilio se grita <b>au secours !</b> «Me duele» es <b>j'ai mal à…</b>: «tengo mal en».",
    },
    letras: [
      { nombre: "Vocales", items: [{ signo: "u", son: "entre u e i", nota: "Pon boca de «u» y di «i»", ej: "rue", ejes: "calle" }, { signo: "ou", son: "u", nota: "Nuestra u de siempre", ej: "rouge", ejes: "rojo" }, { signo: "eau, au", son: "o", nota: "Tres letras, una o", ej: "eau", ejes: "agua" }, { signo: "ai", son: "e abierta", nota: "No suena la i", ej: "lait", ejes: "leche" }, { signo: "oi", son: "ua", nota: "Como en «cuatro»", ej: "trois", ejes: "tres" }, { signo: "eu, œu", son: "entre o y e", nota: "Pon boca de «o» y di «e»", ej: "deux", ejes: "dos" }] },
      { nombre: "Por la nariz", items: [{ signo: "an, en", son: "a por la nariz", nota: "La n no se pronuncia", ej: "restaurant", ejes: "restaurante" }, { signo: "on", son: "o por la nariz", nota: "La n no se pronuncia", ej: "bonjour", ejes: "buenos días" }, { signo: "in, ain", son: "e abierta por la nariz", nota: "Escrita con i, pero no suena a i", ej: "pain", ejes: "pan" }] },
      { nombre: "Consonantes", items: [{ signo: "ch", son: "sh", nota: "Como «shhh»", ej: "chambre", ejes: "habitación" }, { signo: "j, ge, gi", son: "y porteña", nota: "Como la «ye» de Buenos Aires, pero con zumbido", ej: "jour", ejes: "día" }, { signo: "r", son: "r de garganta", nota: "Atrás, como una g suave", ej: "rue", ejes: "calle" }, { signo: "gn", son: "ñ", nota: "Nuestra ñ", ej: "montagne", ejes: "montaña" }, { signo: "ç", son: "s", nota: "Siempre s", ej: "français", ejes: "francés" }, { signo: "-s, -t, -d al final", son: "no suena", nota: "La mayoría de las finales son mudas", ej: "petit", ejes: "pequeño" }] },
    ],
    pistas: { titulo: "Falsos amigos", desc: "Parecen español, pero no dicen lo que crees.", items: [
      ["constipé", "", "estreñido; «constipado» es enrhumé"], ["nombre", "", "número; tu nombre es ton prénom"], ["entendre", "", "oír; «entender» es comprendre"], ["gâteau", "", "pastel; el gato es le chat"], ["sol", "", "suelo; el sol es le soleil"], ["salir", "", "ensuciar; «salir» es sortir"], ["quitter", "", "dejar, marcharse; «quitar» es enlever"], ["carte", "", "carta de comer o mapa; la de escribir es une lettre"], ["subir", "", "sufrir, padecer; «subir» es monter"], ["col", "", "cuello de la ropa; la col es le chou"], ["équipage", "", "tripulación; el equipaje son les bagages"], ["demander", "", "preguntar o pedir"],
    ] },
  });
})();
