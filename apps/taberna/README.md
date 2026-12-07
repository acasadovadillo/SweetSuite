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
- **Mapa:** una cuadrícula que se pinta casilla a casilla (suelo, muro, camino,
  hierba, bosque, agua, puerta, lava), fichas que se arrastran, niebla que se
  tapa y destapa, y el **modo mesa**: solo el mapa, a pantalla completa, con la
  niebla opaca.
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
src/js/vistas.js   partidas, dados, personajes, bestiario, tienda y diario
src/js/mapa.js     el mapa de casillas, las fichas, la niebla y el modo mesa
src/js/almacen.js  el documento, su mezcla y la sincronización (como Ironrack)
```

Las pruebas, en `tools/pruebas/piezas.mjs` (las reglas) y `navegador.mjs` (el uso real), las de SweetSuite.
