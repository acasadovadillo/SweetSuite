# Friki

Frikadas de **Marvel, DC, Star Wars, Pokémon, Avatar, Harry Potter y Tolkien**, sacadas
de la wiki de referencia de cada mundo. Vive dentro de SweetSuite
(`?app=friki`), solo para Alberto, y **no guarda nada**: ni token ni
repositorio (`sinDatos` en `cuentas.json`). Lo visto se olvida al cerrar.

## Las wikis

| Mundo | Wiki | Por qué esa |
|---|---|---|
| Marvel | [Marvel Database](https://marvel.fandom.com) | La más completa de la editorial |
| DC | [DC Database](https://dc.fandom.com) | Igual, para DC |
| Star Wars | [Wookieepedia](https://starwars.fandom.com) | La enciclopedia de Star Wars: el canon y, aparte, las Leyendas («/Legends»). Sus frikadas van en *Behind the scenes* |
| Pokémon | [WikiDex](https://www.wikidex.net) | La gran wiki en castellano. Bulbapedia, la de referencia en inglés, no deja consultarla desde una web (elegido con Alberto, 22/12/2026) |
| Avatar | [Avatar Wiki](https://james-camerons-avatar.fandom.com) | La de Pandora, la de James Cameron |
| Harry Potter | [Harry Potter Wiki](https://harrypotter.fandom.com) | La más completa del mundo mágico. Sus frikadas van en *Behind the scenes* |
| Tolkien | [One Wiki to Rule Them All](https://lotr.fandom.com) | Libros y películas. Tolkien Gateway, más fiel a los libros, no deja buscar desde una web (elegido con Alberto, 22/12/2026) |

Para los nombres de aquí: en Marvel y DC, la Wikipedia en español
(«Lobezno» → Wolverine), que también da el resumen «En castellano». En Avatar,
Harry Potter y Tolkien, sus hermanas en español (la Avatar Wiki y la Harry
Potter Wiki en español, y El Señor de los Anillos Wiki), por sus enlaces entre
idiomas («Varita de Saúco» → Elder Wand). WikiDex ya está en castellano.
Star Wars no tiene enlaces entre idiomas: cada página de la Star Wars Wiki en
español enlaza a su gemela de Wookieepedia con un interwiki `en:`, que se lee
con `iwlinks` (de español a inglés) e `iwbacklinks` (de inglés a español).

Las suposiciones («Trancos» *puede ser* Aragorn II) solo salen si ningún
mundo tiene una traducción segura ni una página que se llame justo así.

Si una wiki nueva no es Fandom, mira antes desde un navegador que su API
conteste con CORS (`origin=*`) y que deje buscar: no todas lo hacen.

- **Buscar:** en todos los mundos o en uno. Con «Todos», delante el mundo
  donde encaja lo buscado (una página grande que se llama así, o su nombre
  de allí); lo demás queda plegado debajo. En Marvel y DC, las versiones
  principales (Tierra-616, Tierra Prima, Nueva Tierra) van primero.
- **La ficha:** primero las **Frikadas** (*Trivia*, *Behind the scenes* o
  *Curiosidades*, según la wiki), luego los datos, las notas y la historia.
  Arriba, el resumen en castellano si lo hay. Si el nombre es de varios
  («Batman», «Boromir»), sale la lista de versiones.
- **Al azar:** una ficha cualquiera, del mundo elegido o de cualquiera.

Las fichas salen como en cada wiki (en inglés, salvo las de Pokémon) y su
licencia es CC BY-SA: cada ficha enlaza su página.

## Seguridad

El HTML de las wikis **no se pinta nunca tal cual**. `limpiar.js` lo lee con
`DOMParser`, que no ejecuta nada, y escribe texto escapado. Solo deja pasar
negritas, cursivas, listas y citas. Los enlaces internos se convierten en
enlaces de Friki. Las imágenes solo pueden venir de `static.wikia.nocookie.net`,
`upload.wikimedia.org` e `images.wikidexcdn.net`.

La política de seguridad de `index.html` solo deja hablar con esas wikis (una
prueba de `piezas.mjs` comprueba que la lista coincide con `fuentes.js`).
Las peticiones van sin cookies ni referente: las wikis ven la búsqueda, pero no
la cuenta.

## Los archivos

| Archivo | Qué hace |
|---|---|
| `src/js/fuentes.js` | Las consultas a las wikis (API de MediaWiki), los nombres y la caché en memoria |
| `src/js/limpiar.js` | Del HTML de la wiki a una ficha limpia: datos, secciones, versiones |
| `src/js/vistas.js` | Buscar, la ficha, al azar y las vistas de hoy |
| `src/js/app.js` | El arranque, las rutas y la barra lateral |

Lo demás (`tema`, `ui`, `util`, `suite-puente`) es lo común de SweetSuite.
