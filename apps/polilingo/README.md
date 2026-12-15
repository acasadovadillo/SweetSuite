# Polilingo

Aprender **inglés, francés, italiano, ruso, japonés y árabe** desde el español.
Vive dentro de SweetSuite (`?app=polilingo`) y usa su cuenta.

- **Aprender:** 14 temas con 10 palabras y 5 frases cada uno, en lecciones de
  pocos minutos (presentar, reconocer, escuchar, ordenar y escribir). Cada tema
  lleva una nota escrita para quien habla español.
- **Alfabeto:** cirílico, hiragana, katakana y alifato, por grupos pequeños. En
  los otros idiomas, los sonidos que cambian. Y falsos amigos o palabras que ya
  te suenan.
- **Repasar:** repaso espaciado (1, 3, 7, 16, 35 y 90 días).
- **Palabras:** buscador, palabras propias y cada palabra en los seis idiomas.
- **Voz:** la del dispositivo (`speechSynthesis`); no se manda nada fuera.

## Los archivos

| Archivo | Qué hace |
|---|---|
| `src/js/idiomas/temas.js` | Los temas en español y cómo se monta un idioma |
| `src/js/idiomas/<id>.js` | Cada idioma: textos (en el orden de los temas), notas, letras y pistas |
| `src/js/motor.js` | Ejercicios, corrección y repaso espaciado (sin pantalla) |
| `src/js/estudio.js` | Lo aprendido: niveles, lo que toca, la próxima lección |
| `src/js/vistas.js`, `practica.js` | Las páginas y los ejercicios |
| `src/js/voz.js` | La voz del dispositivo |

Lo demás (`almacen`, `cripto`, `github`, `tema`, `ui`, `suite-puente`) es lo
común de SweetSuite. Los datos van cifrados a `Polilingo-Data`
(`<usuario>-polilingo.enc`).

## Añadir un tema

Un tema más en `temas.js` (10 palabras y 5 frases) y, en cada idioma, su entrada
en `textos` y en `notas`, en el mismo orden. Las pruebas avisan si falta algo.
