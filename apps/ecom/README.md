# Ecom

La **tienda de dropshipping** de Alberto y Hafsa, organizada entre los dos.
Vive dentro de SweetSuite (`?app=ecom`) y es de una **cuenta de empresa**
(`ecom` en `cuentas.json`) con los dos de representantes: cada uno entra con
la empresa y su propio usuario, los dos ven y editan lo mismo, y cada cosa
lleva quién la añadió y quién la cambió.

- **Inicio:** el beneficio y los pedidos del mes, las tareas por hacer, la fase
  en la que estáis, lo de cada uno para esta semana, los objetivos en curso y
  las próximas campañas. Con la tienda vacía, tres pasos para empezar.
- **Planificar:**
  - **Calendario:** el mes con las tareas, las campañas y las fases, con
    filtro por tipo y por persona, y la agenda del mes debajo. Al tocar un día
    se ve lo suyo y se añade algo con esa fecha.
  - **Tareas:** con responsable (Alberto, Hafsa o los dos), fecha, fase y
    producto, en grupos (atrasadas, hoy, próximos 7 días…), con una casilla
    para marcarlas y un campo para añadir rápido.
  - **Cronograma:** las fases del lanzamiento en una línea de tiempo, con el
    avance de sus tareas y la línea de hoy. Se puede empezar con seis fases
    típicas (investigar, proveedor, tienda, contenido, anuncios, escalar).
  - **Campañas:** publicaciones, anuncios y emails, con red, fecha, estado,
    producto y presupuesto.
- **Negocio:**
  - **Objetivos:** de facturación, beneficio, pedidos o unidades (se calculan
    solos con los pedidos y gastos de su plazo) o a mano, y si vais a tiempo.
  - **Productos:** de la idea al ganador, con coste, envío, precio, margen y
    el ROAS mínimo para no perder; cada uno con su ficha, sus ventas, tareas y
    campañas.
  - **Pedidos:** cada venta con lo cobrado, el coste y las comisiones, y las
    cuentas del mes (facturación, costes, gastos y beneficio).
  - **Gastos:** por categorías, con quién lo pagó y cuánto le debe uno al otro
    para ir a medias.
  - **Proveedores** y **Ideas y notas** (ideas de producto, que pasan a
    Productos con un botón, notas y reuniones).

Los pedidos y los gastos se exportan en CSV desde Ajustes › La tienda.

## Los archivos

| Archivo | Qué hace |
|---|---|
| `src/js/modelo.js` | Las cuentas, sin pantalla: estados, margen, beneficio de un periodo, objetivos, calendario y fases |
| `src/js/formularios.js` | Un esquema por colección y un solo constructor de formularios |
| `src/js/piezas.js` | Iconos, pastillas de estado, iniciales, barras y cabeceras |
| `src/js/inicio.js`, `planificar.js`, `negocio.js` | Las páginas |

Lo demás (`almacen`, `cripto`, `github`, `tema`, `ui`, `suite-puente`) es lo
común de SweetSuite. Los datos van cifrados a `Ecom-Data`
(`<empresa>-ecom.enc`, con el llavero de la empresa al lado). Cada
representante pega su propio token. Los cambios de los dos se juntan cosa a
cosa, y mientras la app está a la vista se trae lo del otro cada minuto.
