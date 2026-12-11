# Biogeópolis

La ciudad de la Biología y la Geología: un mapa isométrico, animado, para
pasear por sus barrios (la célula, los volcanes, el karst, la genética…) con
su gente y sus científicos. Dentro de SweetSuite.

- **No guarda nada.** Ni datos, ni token, ni repositorio: en `cuentas.json`
  lleva `"sinDatos": true`, y SweetSuite no le pide ninguno.
- `tiles/<nivel>/<x>_<y>.jpg`: el mapa en teselas de 512 px. El nivel 0 es el
  más grande (28.086 × 19.866 px) y cada uno siguiente mide la mitad.
- `src/js/datos.js`: la gente, por dónde puede andar, los canales y el humo.
- `src/js/ciudad.js`: lo que se mueve. Se para mientras no se ve.
- **Sin conexión** se ve lo que ya se haya visto con esta versión: las teselas
  (unos 68 MB) no se bajan todas de golpe.
- Controles: rueda o pellizco, arrastrar, doble clic, `+`, `−` y las flechas.
