# Biogeópolis

La ciudad de la Biología y la Geología: un mapa ilustrado y animado para
pasear por sus 45 barrios (la célula, el volcán, el karst, la genética…), con
su gente, sus científicos y cosas que tocar. Dentro de SweetSuite.

- **No guarda nada.** Ni datos, ni token, ni repositorio: en `cuentas.json`
  lleva `"sinDatos": true`, y SweetSuite no le pide ninguno.
- `tiles/<nivel>/<x>_<y>.jpg`: el mapa en teselas de 512 px. El nivel 0 es el
  más grande (17.000 × 8.500 px) y cada uno siguiente mide la mitad.
- `src/js/datos.js`: los barrios, los científicos, lo que se explica al
  tocarlo y por dónde puede andar la gente. **Lo hace el taller**: no se toca.
- `src/js/gente.js`: cómo se dibuja una persona (aquí y en el taller).
- `src/js/ciudad.js`: lo que se mueve. Se para mientras no se ve.
- **Sin conexión** se ve lo que ya se haya visto con esta versión: las teselas
  (unos 28 MB) no se bajan todas de golpe.
- Controles: rueda o pellizco, arrastrar, doble clic, tocar, `+`, `−` y las
  flechas.

## El taller

La ciudad está dibujada por código, en `taller/`: `pluma.js` (el trazo),
`kit.js` (casas, árboles, bichos…), `suelo.js` (el terreno), `norte.js`,
`centro.js`, `sur.js` y
`lados.js` (los barrios) y `relleno.js` (las calles). Para
cambiarla se toca ahí y se vuelve a pintar (unos 3 minutos; hacen falta Chrome
y Python con Pillow):

    node taller/generar.mjs

Para mirar un trozo: `node taller/vista.mjs x y ancho alto escala salida.jpg`.

El aire es el de **Matemápolis**, de Lola Morales (@lolamenting): el estilo,
nada más. Su dibujo es CC BY-NC-ND y aquí no hay nada copiado de él.
