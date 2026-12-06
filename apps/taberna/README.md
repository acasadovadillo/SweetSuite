# Taberna

Partidas de rol en la mesa, dentro de SweetSuite: el máster lleva todo en su
dispositivo (y, si quiere, el mapa en la tele con el «modo mesa»).

## Las reglas

- Se tira **un dado de seis**, más el bono de los objetos que lleve el personaje.
  Supera la dificultad si llega a: **fácil 3+**, **medio 4+**, **difícil 5+**.
  Un 6 sale como crítico y un 1 como pifia; lo que signifique, lo decide el máster.
- Cada personaje (jugador, PNJ o criatura) tiene **vida** y **oro**. A 0 de vida
  queda fuera de combate.
- En la **tienda** se compran objetos con oro: los que curan se gastan al
  usarlos; otros suman a las tiradas o dan más vida máxima mientras se llevan.
  Cada partida empieza con una tienda de siete objetos que se puede cambiar.

## Lo que hay

- **Partidas:** cada una con sus personajes, su tienda, sus mapas, sus tiradas y su diario.
- **Dados:** quién tira, la dificultad, para qué, y el registro de tiradas.
- **Personajes:** vida y oro con − y +, sus objetos y «Usar» en lo que cura.
- **Tienda:** comprar para un personaje (avisa si no le llega el oro) y editar los objetos.
- **Mapa:** una cuadrícula que se pinta casilla a casilla (suelo, muro, camino,
  hierba, bosque, agua, puerta, lava), fichas que se arrastran, niebla que se
  tapa y destapa, y el **modo mesa**: solo el mapa, a pantalla completa, con la
  niebla opaca.
- **Diario:** lo que va pasando en cada sesión.

Los datos van cifrados en el repositorio privado `Taberna-Data`
(`<usuario>-taberna.enc`), como en las demás apps.

## Estructura

```
src/js/reglas.js   el dado, la dificultad, la vida, el oro y la tienda (sin pantalla, con pruebas)
src/js/vistas.js   partidas, dados, personajes, tienda y diario
src/js/mapa.js     el mapa de casillas, las fichas, la niebla y el modo mesa
src/js/almacen.js  el documento, su mezcla y la sincronización (como Ironrack)
```

Las pruebas, en `tools/pruebas/piezas.mjs` (las reglas) y `navegador.mjs` (el uso real), las de SweetSuite.
