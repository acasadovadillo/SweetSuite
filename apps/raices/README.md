# Raíces

El **árbol genealógico** de la familia. Vive dentro de SweetSuite
(`?app=raices`) y usa su cuenta.

- **Árbol:** salen **todas las personas**, aunque solo tengan el nombre, y el
  árbol está siempre entero y es siempre el mismo: se dibuja desde uno mismo
  (o, si aún no se ha dicho quién es, desde la primera persona) y no cambia
  toques a quien toques. En el centro, uno mismo con sus antepasados arriba y sus descendientes
  abajo, con sus parejas y sus hermanos (y los hijos de estos); alrededor, en
  la fila que le toca a cada uno, los demás: tíos y primos, familia política,
  otras parejas… La familia del padre va siempre a la izquierda y la de la
  madre a la derecha, y sobre cada abuelo, una cinta roja con su apellido:
  los cuatro linajes. Se coloca primero a los parientes más cercanos (los tíos
  antes que los tíos abuelos), así cada grupo de hermanos va junto sea cual
  sea el orden en que se añadieron; los abuelos se centran sobre todos sus
  hijos, y cada rama llega al medallón de su persona, no a sus alianzas. Los que aún no tienen parentesco con nadie van abajo del todo,
  bajo la cinta «Sin enlazar todavía», y se enlazan desde el modo Editar
  (en «¿Quién?» se elige a alguien que ya está). Se arrastra y se acerca con la
  rueda o con dos dedos. El botón de las cuatro esquinas, abajo a la derecha
  del recuadro, lo abre a **pantalla completa** (en el iPhone, toda la
  ventana de la app), sin la barra lateral y con Vista previa / Editar arriba a
  la izquierda para cambiar de modo sin salir; se sale con el mismo botón o
  con Esc.
  Se dibuja como un **tapiz bordado antiguo** (fondo verde tejido, ramas con
  hojas, cada persona en un medallón dorado con su nombre en una cinta de
  pergamino). La cinta lleva siempre el nombre
  con el primer apellido y, debajo, cuándo nació («n. 14 may 1965») y, si
  ha muerto, la cruz con la fecha («† 3 feb 2024», o la cruz sola si no se
  sabe); si no cabe, la letra se achica y la cinta crece. Los casados llevan dos alianzas
  de oro cruzadas en el nudo que los une; las parejas sin casar y los
  separados, un nudo sencillo (se cambia en la unión: tipo y separación).
  Tiene dos modos:
  - **Vista previa:** al tocar a alguien se marca (brilla y sale arriba, y la
    vista va hasta él si no se ve); si ya lo está, se abre su ficha.
  - **Editar:** el árbol se edita desde el propio dibujo. Al tocar a alguien se
    elige (con un anillo de oro a trazos) y a su alrededor salen los botones:
    «+ Padre» y «+ Madre» arriba (si faltan), «+ Hermano/a» a la izquierda,
    «+ Pareja» a la derecha, «+ Hijo/a» debajo, y el lápiz para editarlo. Los botones
    van encima del lienzo, a su tamaño, aunque el árbol esté alejado, y si la
    persona queda en un borde el árbol se mueve para que se vean.
- **Personas:** buscador, orden por apellidos, nacimiento o nombre, y cada
  ficha con sus datos, su vida en una línea de tiempo, sus documentos y su
  familia. El parentesco sale en español («tu tía abuela», «tu primo segundo»).
  Cada persona puede llevar un **alias** (su mote, cómo le llamaban): sale en
  su ficha («Le llamaban «Lauri»»), en la lista y en su cinta del árbol, se
  puede buscar por él y va y viene en GEDCOM como NICK.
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
| `src/js/arbol.js`, `mapa.js` | Los dibujos: el árbol (con el modo Editar) y el mapa |
| `src/js/vistas.js`, `editar.js` | Las páginas y los formularios |

Lo demás (`almacen`, `cripto`, `github`, `tema`, `ui`, `suite-puente`) es lo
común de SweetSuite. Los datos van cifrados a `Raices-Data`
(`<usuario>-raices.enc`), y cada foto o documento en su propio archivo cifrado
(`adjuntos/<usuario>/<id>.enc`), para que el árbol no pese.
