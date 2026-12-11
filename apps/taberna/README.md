# Taberna

Partidas de rol en la mesa, dentro de SweetSuite: el máster lleva todo en su
dispositivo (y, si quiere, el mapa en la tele con el «modo mesa»).

## Las reglas

- Se tira **un dado de seis**, más el bono de los objetos que lleve el personaje.
  Supera la dificultad si llega a: **fácil 3+**, **medio 4+**, **difícil 5+**.
  Un 6 sale como crítico y un 1 como pifia; lo que signifique, lo decide el máster.
- Cada personaje (jugador, PNJ o criatura) tiene **vida** y **oro**. A 0 de vida
  queda fuera de combate.
- **Combate:** cada uno tira 1d6 de iniciativa y se juega por turnos. Para
  golpear hay que pasar la **defensa** del otro (fácil, medio o difícil) y el
  golpe quita su **daño** (1, o lo que diga), uno más con un 6. Con un 1, según
  la partida: solo falla, o además se hace 1 de daño. Al empezar su turno, el
  **envenenado** pierde 1 de vida y el **aturdido** pierde el turno; el
  **bendecido** suma 1 a las tiradas.
- Al terminar el combate, el oro de las criaturas caídas se **reparte** entre
  los jugadores que siguen en pie.
- En la **tienda** se compran objetos con oro: los que curan se gastan al
  usarlos; otros suman a las tiradas o dan más vida máxima mientras se llevan.
  Cada partida empieza con una tienda de siete objetos que se puede cambiar.

## Lo que hay

- **Mesa:** lo de jugar en una pantalla. El mapa (para mover fichas), el grupo
  con su vida y su dado, y los dados con lo último que ha pasado. Con combate,
  el orden de turnos con **Atacar** y **Siguiente**, quién se une a medias, y
  al terminar, el botín. Tocar a alguien (en la lista o en el mapa) abre su
  vida, su oro, sus **estados** y lo que lleva. En el móvil, el turno va arriba.
- **Pantalla de los jugadores:** desde la Mesa se abre otra ventana del mismo
  navegador para la tele o un segundo monitor: el mapa con la niebla opaca, a
  quién le toca, el grupo con su vida y cada tirada en grande, con su sonido.
  No ve la vida de las criaturas, ni a los escondidos, ni lo que tapa la
  niebla. No abre los datos ni sabe la contraseña: solo escucha a la Mesa
  (un `BroadcastChannel`, que no sale del navegador), y al bloquear o cerrar
  Taberna se queda en espera. No sirve para otro aparato (una tablet aparte).
- **Jugadores invitados (en su móvil):** en Partidas o en la Mesa,
  **Invitar** crea un enlace para pasarlo por el grupo de WhatsApp. Quien lo
  abre pone su nombre de verdad, se hace un personaje (nombre, color y quién
  es) y pide entrar; el máster lo **acepta** o lo **rechaza** arriba en
  Personajes. Ya dentro ve solo esa partida: su ficha (vida, oro, objetos,
  estados), el mapa, la lista como en la tele y las tiradas, y puede **tirar
  su dado** (la tirada la hace la Taberna del máster y sale en el registro con
  su nombre). Al volver con el mismo enlace se le reconoce sin preguntar.
  Además, desde su móvil:
  - **Ve solo lo que ve su personaje:** si el mapa tiene visión, su mapa se
    calcula con sus ojos (y las luces); lo demás, en penumbra o tapado, y no
    ve a quien está fuera de su vista, aunque sea del grupo.
  - **Mueve su ficha:** la toca y toca adónde va. Solo a una casilla pisable,
    libre y que vea o ya esté explorada; en combate, solo en su turno. No hay
    límite de casillas: eso lo vigila el máster.
  - **En su turno:** «¡Te toca!» con a quién puede atacar (los que luchan, en
    pie y a la vista, primero los del otro bando) y **Terminar mi turno**. El
    ataque se resuelve como el de la Mesa.
  - **Usa** lo que cura (en combate, en su turno) y **pide en la tienda**: el
    pedido sale en la Mesa, en «Los jugadores», y el máster lo **vende** (se
    paga con su oro y se apunta en la crónica) o dice que no.
  - **A solas con el máster:** se escriben mensajes que solo ven los dos. El
    máster los manda desde la hoja del personaje (**Escribirle**) y ve los que
    le llegan en la Mesa; se guardan los 30 últimos de cada uno, con la partida.
  - En la hoja de invitar, el máster decide si pueden **mover su ficha** y
    **pedir en la tienda**. Todo lo decide la Taberna del máster: el móvil
    solo pide.
  - **Sin servidor propio:** cada móvil habla **directamente** con la
    Taberna del máster (WebRTC), así que solo se puede entrar mientras el
    máster la tenga abierta; al bloquear o cerrar, se quedan esperando y
    vuelven solos. Para encontrarse usan el servicio público y gratuito de
    PeerJS (`0.peerjs.com`), que solo pasa unas notas **cifradas con la clave
    del enlace** (lo de tras la `#`, que no llega a ningún servidor): no puede
    leerlas ni hacerse pasar por el máster. El resto va cifrado de punta a
    punta por el propio WebRTC.
  - Quien tenga el enlace puede pedir entrar, pero solo entra si se le acepta;
    **Cambiar el enlace** deja sin valor el de antes y **Dejar de invitar** lo
    apaga. Cada jugador guarda en su navegador un id y un secreto; aquí solo
    queda su huella, así que nadie puede entrar haciéndose pasar por otro. Si
    alguien cambia de móvil, al aceptarlo se le puede pasar su personaje.
  - En una red muy cerrada (algunas de empresa o de datos móviles) la
    conexión directa puede no salir: hace falta un servidor de reenvío (TURN),
    que no tenemos.
- **Sonido:** el dado rodando, un acorde con el crítico y un tono que se hunde
  con la pifia, generados en el navegador (sin archivos). Se quita con el
  altavoz de los dados; si la tele tiene el sonido puesto, suena allí. El
  crítico y la pifia salen también en grande en la Mesa.
- **Sesiones:** se empiezan y terminan en la Mesa (o solas al empezar un
  combate). Al terminar sale su resumen y lo que escribas va al diario.
- **Partidas:** cada una con sus personajes, su tienda, su bestiario, sus mapas, sus tiradas y su diario.
- **Dados:** quién tira, la dificultad, para qué, y el registro de tiradas.
- **Personajes:** vida y oro con − y +, defensa y daño, sus objetos y «Usar» en lo que cura.
- **Bestiario:** las criaturas que se repiten (rata, goblin, lobo, esqueleto,
  bandido, orco, ogro… y las tuyas). Al empezar un combate se sacan las que
  hagan falta, numeradas (Goblin 1, Goblin 2…), y se ponen solas en el mapa.
- **Tienda:** comprar para un personaje (avisa si no le llega el oro) y editar los objetos.
- **Mapa:** se pinta casilla a casilla (suelo, muro, camino, hierba, bosque,
  agua, puerta, puerta abierta, lava), pero se ve como un mapa de rol pintado
  a mano: cada terreno es una mancha de bordes curvos e irregulares con su
  textura (losas, hierba, tierra, agua con su orilla, lava), los árboles con
  su sombra, los muros con contorno y sombra, y las puertas giradas según el
  muro. La cuadrícula es tenue y se puede quitar. Fichas que se arrastran,
  niebla de bordes difuminados que se tapa y destapa, y el **modo mesa**: solo
  el mapa, a pantalla completa, con la niebla opaca.
  - **Caminos y ríos a mano alzada:** se dibujan con el dedo o el ratón (fino,
    normal o ancho) y se suavizan solos. Son de adorno: no tapan la vista ni
    cortan el paso. Se borran tocándolos.
  - **Visión:** si el mapa la usa, las fichas de los jugadores quitan solas
    la niebla de lo que ven; los muros y las puertas cerradas tapan la vista.
    Lo ya visto que ahora no se ve queda en penumbra, y en la pantalla de los
    jugadores no salen las criaturas que quedan fuera de su vista.
  - **Luz:** un mapa **a oscuras** solo deja ver lo de al lado y lo
    alumbrado: las **luces** del mapa (antorchas en la pared, hogueras) y lo
    que lleve cada uno (la Antorcha de la tienda alumbra 4 casillas; un
    objeto nuevo puede «dar luz»).
  - **Puertas:** en la Mesa, una puerta se abre o se cierra al tocarla.
  - **Notas:** lo que hay en una casilla (una trampa, un cofre, un secreto),
    solo para el máster.
  - **En la Mesa:** además de mover, **medir** (arrastrando; una diagonal es
    una casilla), un **área** (círculo o cono) que dice a quién pilla y le
    quita vida a todos de una vez, y **señalar** una casilla, que parpadea
    también en la tele. La regla y el área se ven en la tele.
- **Diario:** por sesiones, cada una con su resumen (tiradas, críticos,
  derrotados, quién cayó, el oro de cada uno), lo que escribió el máster y la
  **crónica**, que se apunta sola: tiradas, golpes, vida, oro, compras, estados.

Los datos van cifrados en el repositorio privado `Taberna-Data`
(`<usuario>-taberna.enc`), como en las demás apps.

## Estructura

```
src/js/reglas.js   el dado, la dificultad, la vida, el oro, la tienda, el bestiario y los estados (sin pantalla, con pruebas)
src/js/cronica.js  la crónica y las sesiones (sin pantalla, con pruebas)
src/js/combate.js  iniciativa, turnos, ataques, botín y sacar criaturas (sin pantalla, con pruebas)
src/js/mesa.js     la Mesa: mapa, grupo o combate, dados y sesiones
src/js/pantalla.js la pantalla de los jugadores, desde la Mesa: qué se le manda y el sonido de las tiradas
src/js/efectos.js  el sonido de los dados (Web Audio) y el dado en grande
jugadores.html     la pantalla de los jugadores (con src/js/jugadores.js y src/css/jugadores.css)
src/js/red.js      la conexión directa máster ↔ jugadores: la señalización cifrada y los mensajes (sin pantalla)
src/js/invitar.js  invitar desde el máster: el enlace, las peticiones, aceptar, lo que se le manda a cada jugador y lo que piden (mover, atacar, usar, comprar, mensajes)
unirse.html        la página del jugador invitado (con src/js/unirse.js y src/css/unirse.css)
src/js/vistas.js   partidas, dados, personajes, bestiario, tienda y diario
src/js/mapa.js     el mapa de casillas, las fichas, la niebla, las luces, las notas, el modo mesa y las herramientas de la Mesa
src/js/vision.js   lo que ven los personajes, la luz, la regla y las áreas (sin pantalla, con pruebas)
src/js/dibujo.js   cómo se pinta el mapa: manchas, texturas, árboles, muros, puertas y trazos (con pruebas)
src/js/almacen.js  el documento, su mezcla y la sincronización (como Ironrack)
```

Las pruebas, en `tools/pruebas/piezas.mjs` (las reglas) y `navegador.mjs` (el uso real), las de SweetSuite. En
desarrollo, `tools/dev/servidor.py` imita también el servicio de PeerJS (en
`/peerjs`), así que las invitaciones se prueban sin internet; para usar el de
verdad desde `localhost`, pon `localStorage.taberna_senal = "nube"`.
