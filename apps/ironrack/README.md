# Ironrack

App web para apuntar los entrenos del gimnasio: ejercicios, series, repeticiones y kilos. Pensada para el móvil (se instala en la pantalla de inicio) y para funcionar sin cobertura.

- **Preparar**: un entreno nuevo, una rutina o «Repetir» abren primero Preparar, sin reloj: los ejercicios, cuántas series, las repeticiones que buscas y el descanso de cada uno (por defecto, el de la última vez). Los kilos no se piden: al entrenar salen los de la última vez. El reloj arranca al pulsar Empezar.
- **Entrenar**: cada serie muestra lo que hiciste la última vez y propone los kilos y las repeticiones. La que toca va resaltada; al marcarla con ✓ arranca el descanso de ese ejercicio y, si lo siguiente es otro, la pantalla baja hasta él.
- **Descanso**, en la cabecera del entreno: la cuenta atrás, ±15 s, Saltar y lo que viene («Press de banca · Serie 2 de 3 · 80 kg × 8»). Al terminar, pitido, vibración y en verde lo que toca. Cuenta hasta una hora de fin, así que sigue bien aunque bloquees el móvil.
- **Tipos de ejercicio**: con **kilos** (kilos × repeticiones), de **peso corporal** (repeticiones, con lastre opcional o, desde el menú ⋯, asistencia con goma, que resta) e **isométricos** (segundos: el botón ▶ de la serie cuenta, pita al llegar al objetivo y al pararlo apunta los segundos). Cada tipo tiene sus récords: 1RM y volumen, repeticiones y lastre, o segundos.
- **Calistenia**: unos 37 ejercicios más (flexiones, dominadas y sus progresiones, muscle-up, pistol, nórdico, L-sit, front lever, plancha…) y un filtro «Calistenia».
- **Ejercicios propios**: en Ejercicios, con su grupo, su material y su tipo; salen en «Tuyos».
- **Cardio**: correr, andar, senderismo, bici, natación, remo, elíptica y cinta, apuntado a mano o **importado de un GPX** (Strava, Garmin, el reloj). De cada salida: la ruta en el mapa de OpenStreetMap (acercar, alejar y arrastrar), la distancia, el tiempo en movimiento, el ritmo o la velocidad, el desnivel (con la altura suavizada), el pulso, la gráfica de altura y los parciales por kilómetro. Récords por actividad: mejores 1, 5, 10, 21 y 42 km, la más larga y la de más desnivel. La ruta se guarda simplificada y codificada dentro del documento cifrado (unos 2 kB por salida). El mapa pide las imágenes a OpenStreetMap, que ve la zona del mapa, no la ruta ni tus datos.
- **Rutinas**: plantillas con series, repeticiones, kilos objetivo y descanso. Un entreno, preparado o terminado, se puede guardar como rutina.
- **Agua**: en Entrenar, «Agua de hoy» con +250 ml, +500 ml y quitar el último vaso, y la meta que elijas (Ajustes › Entreno). Cada vaso es un apunte, así que dos dispositivos no se pisan. Si un día no apuntas nada, al día siguiente te pregunta una vez cuánta bebiste.
- **Calendario** (antes Historial): el mes día a día, con un punto si entrenaste y el agua llenando la casilla hasta la meta; al tocar un día, sus entrenos y su agua (que se puede apuntar también ahí). Debajo, los entrenos del mes; el detalle de cada uno, con su 1RM estimado por serie, para repetirlo o borrarlo.
- **Progreso**: entrenos por semana y, por ejercicio, récords (peso máximo, 1RM estimado, volumen, repeticiones) y gráfica. Al terminar un entreno avisa de los récords nuevos.
- **Ejercicios**: unos 120 en el catálogo, por grupo muscular, y los tuyos propios. En el móvil se abren desde el menú o desde Progreso (la pestaña es Cardio).

Las series de calentamiento (toca el número de la serie) no cuentan para récords ni volumen.

## Aspecto

Copia la estética de la app de OpenClaw para macOS, medida sobre sus capturas: fondo `#0e1015`, tarjetas `#161920` con borde `#1c1f27`, texto `#f4f4f5` y secundario `#8b8b94`, títulos de página en el color de acento, filas con conmutadores.

Comparte con Solvento la estructura —barra lateral con marca, título, cuenta, buscador y, abajo, el estado y la versión; en el móvil, la misma barra como cajón con hamburguesa y cinco pestañas abajo; Ajustes con lista de secciones y tarjeta— y también la fuente (Albert Sans), el botón principal (el acento oscurecido hasta 4,5:1 con blanco), las medidas de la barra lateral y de las etiquetas de sección, el subtítulo de página, el fondo de curvas de nivel, el aviso breve y el formato de la versión.

En **Ajustes › Apariencia** se elige el color de acento: la paleta de OpenClaw (coral, salmón, ámbar, menta, turquesa, azul, lavanda, rosa y pizarra) o cualquier otro con el cuentagotas. Se guarda en el documento cifrado, así que es el mismo en todos tus dispositivos.

## Dónde están los datos

Ironrack vive dentro de **SweetSuite** (ver el README de la raíz): la entrada, la contraseña y la clave de recuperación son las de SweetSuite, que le da a Ironrack su secreto. Con él se cifra todo lo de cada usuario (AES-256-GCM, PBKDF2-SHA256 310.000), que se guarda en el repositorio **privado** `Ironrack-Data`, un archivo por cuenta (`<usuario>-ironrack.enc`).

- El token (*fine-grained*, solo sobre `Ironrack-Data`, *Contents: Read and write*) se pega en Ajustes → Sincronización, no al entrar.
- Cada cambio se guarda al momento en el dispositivo y se sube a GitHub con el autoguardado (encendido de serie), con Guardar, con ⌘S o al volver a SweetSuite.
- **Varios dispositivos**: los documentos se fusionan elemento a elemento (gana la versión más reciente de cada entreno, rutina o ejercicio; lo borrado no resucita).
- En Ajustes se puede descargar una copia en JSON **sin cifrar**, e importarla (se fusiona, no pisa).

## Estructura

Sin build ni dependencias: HTML, CSS y JS que se sirven tal cual, dentro de SweetSuite.

```
index.html            la página (SweetSuite la abre en un marco)
manifest.json         para instalarla suelta
img/                  logo, iconos y curvas del fondo
src/css/app.css
src/js/
  suite-puente.js     el enlace con SweetSuite (abierta suelta, se va a SweetSuite con ?app=ironrack)
  util.js             formato, 1RM (Epley), volumen
  tema.js             color de acento (Ajustes › Apariencia)
  cripto.js           cifrado y sesión en memoria
  github.js           leer/escribir el bloque en Ironrack-Data
  almacen.js          el documento, fusión, copia local, sincronización, llavero
  biblioteca.js       catálogo de ejercicios (los id no se cambian nunca)
  analisis.js         historial por ejercicio, récords, semanas
  ui.js               hoja inferior, menús, selector de ejercicios, gráficas SVG
  descanso.js         temporizador
  entrenar.js, rutinas.js, historial.js, progreso.js, ejercicios.js   las vistas
  app.js              arranque desde SweetSuite, navegación y ajustes
```

Se prueba y se publica con SweetSuite (ver su README).

## Suelta

Abrir su carpeta, `apps/ironrack/` (en la web, <https://acasadovadillo.github.io/SweetSuite/apps/ironrack/>), lleva a SweetSuite con `?app=ironrack`: la entrada sale con el logo, el nombre y el color de Ironrack, y al entrar se abre solo Ironrack, sin el inicio ni las demás apps. La cuenta, la contraseña y los datos son los mismos. «Tu cuenta», en su menú, abre la contraseña y la clave de recuperación. Se puede instalar sola en el móvil (`manifest.json`).

