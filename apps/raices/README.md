# Raíces

El **árbol genealógico** de la familia. Vive dentro de SweetSuite
(`?app=raices`) y usa su cuenta.

- **Árbol:** la persona en el centro, sus antepasados arriba (hasta 6
  generaciones) y sus descendientes abajo (hasta 4), con sus parejas y sus
  hermanos. Se arrastra, se acerca con la rueda o con dos dedos, y al tocar a
  alguien pasa al centro.
  Se dibuja como un **tapiz bordado antiguo** (fondo verde tejido, ramas con
  hojas, cada persona en un medallón dorado con su nombre en una cinta de
  pergamino y el lema «Familia …» arriba) o, si se prefiere, con tarjetas
  sencillas: se elige en Ajustes › Apariencia.
- **Abanico:** los antepasados en semicírculo, la rama paterna a la izquierda y
  la materna a la derecha. Los huecos punteados son los que faltan, y al
  tocarlos se añaden.
- **Personas:** buscador, orden por apellidos, nacimiento o nombre, y cada
  ficha con sus datos, su vida en una línea de tiempo, sus documentos y su
  familia. El parentesco sale en español («tu tía abuela», «tu primo segundo»).
- **Lugares:** los sitios del árbol en un mapa de OpenStreetMap. Se sitúan a
  mano o buscándolos en Nominatim, solo al pulsar «Buscar».
- **Documentos:** partidas, fotos, cartas o censos, con su archivo (foto o PDF)
  y las personas que salen en ellos.
- **GEDCOM:** se importa el árbol de MyHeritage, FamilySearch, Ancestry o Geni
  y se exporta en GEDCOM 5.5.1, desde Ajustes.

Las fechas se escriben como se dicen («12 de marzo de 1890», «hacia 1890»,
«antes de 1900», «entre 1950 y 1955») y se guardan en corto.

## Los archivos

| Archivo | Qué hace |
|---|---|
| `src/js/fechas.js` | Leer, guardar y enseñar fechas, y pasarlas a GEDCOM |
| `src/js/modelo.js` | Personas y familias: padres, parejas, hijos, hermanos y el parentesco (sin pantalla) |
| `src/js/gedcom.js` | Importar y exportar GEDCOM |
| `src/js/adjuntos.js` | Las fotos y los documentos: cifrados, en IndexedDB y en el repositorio |
| `src/js/arbol.js`, `abanico.js`, `mapa.js` | Los dibujos: el árbol, el abanico y el mapa |
| `src/js/vistas.js`, `editar.js` | Las páginas y los formularios |

Lo demás (`almacen`, `cripto`, `github`, `tema`, `ui`, `suite-puente`) es lo
común de SweetSuite. Los datos van cifrados a `Raices-Data`
(`<usuario>-raices.enc`), y cada foto o documento en su propio archivo cifrado
(`adjuntos/<usuario>/<id>.enc`), para que el árbol no pese.
