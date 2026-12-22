# Friki

Frikadas de **Marvel y DC**, sacadas de sus wikis. Vive dentro de SweetSuite
(`?app=friki`), solo para Alberto, y **no guarda nada**: ni token ni
repositorio (`sinDatos` en `cuentas.json`). Lo visto se olvida al cerrar.

- **Buscar:** en la [Marvel Database](https://marvel.fandom.com) y la
  [DC Database](https://dc.fandom.com), las wikis más completas de cada
  editorial. Vale el nombre de aquí: la Wikipedia en español dice cómo se
  llama en inglés («Lobezno» → Wolverine). Las versiones principales
  (Tierra-616, Tierra Prima, Nueva Tierra) van primero.
- **La ficha:** primero las **Frikadas** (la sección *Trivia* de la wiki),
  luego los datos, las notas y la historia. Arriba, el resumen en castellano
  de la Wikipedia si la ficha enlaza su artículo. Si el nombre es de varios
  («Batman», «Hawkeye»), sale la lista de versiones.
- **Al azar:** una ficha cualquiera de las realidades principales.

El texto de las wikis está en inglés y su licencia es CC BY-SA: cada ficha
enlaza su página.

## Seguridad

El HTML de las wikis **no se pinta nunca tal cual**. `limpiar.js` lo lee con
`DOMParser`, que no ejecuta nada, y escribe texto escapado. Solo deja pasar
negritas, cursivas, listas y citas. Los enlaces internos se convierten en
enlaces de Friki. Las imágenes solo pueden venir de `static.wikia.nocookie.net`
y `upload.wikimedia.org`.

La política de seguridad de `index.html` solo deja hablar con las cuatro wikis.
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
