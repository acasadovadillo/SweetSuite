# Odisea

Tu vida como una aventura, dentro de SweetSuite: hábitos, niveles, monedas y un
personaje en 3D que se pone fuerte cuando entrenas y se compra cosas con lo que
ganas. El plan y las decisiones, en `ODISEA.md` (en la carpeta de apps).

Abrir su carpeta, `apps/odisea/`, lleva a SweetSuite con `?app=odisea`: abre solo
Odisea, con la misma cuenta y los mismos datos. Suelta no trae lo de Ironrack ni
lo de Solvento (no las ve): lo que ya se trajo sigue contando.

## Estructura

```
index.html        la página (SweetSuite la abre en un marco)
src/js/
  suite-puente.js el enlace con SweetSuite
  reglas.js       las reglas del juego: funciones puras, con pruebas
  almacen.js      el documento, su mezcla y la sincronización (como Ironrack)
  catalogo.js     la tienda, los hábitos sugeridos y los aspectos
  lugares.js      los fondos, dibujados en SVG
  avatar.js       el personaje en 3D (módulo; three.js en src/vendor)
  escenario.js    el lienzo del personaje, que va de vista en vista
  vistas.js       las pantallas · app.js: arranque, ajustes y otras apps
src/modelo/       el cuerpo: posiciones, formas, pesos, piel y relieve
tools/avatar/     construir.py, que rehace src/modelo desde MakeHuman
```

## El personaje

Nueve formas (músculo × peso) que se mezclan con dos números: `fuerza` (0 a 1) y
`peso` (0 a 1). La ropa se separa del cuerpo y se alisa, así que crece con él;
el borde se recorta en el sombreador. El pelo y la barba son 18 capas finas. Sin
WebGL sale el lugar sin el personaje y todo lo demás funciona.

Licencias: cuerpo, formas, esqueleto y ojos, de
[MakeHuman](https://github.com/makehumancommunity/makehuman) (recursos CC0);
[three.js](https://threejs.org) 0.160.1 (MIT, `src/vendor/three-LICENSE.txt`).

## Pruebas

Las reglas y la mezcla, en `tools/pruebas/piezas.mjs`; el uso real, en
`tools/pruebas/navegador.mjs` (las dos, de SweetSuite).
