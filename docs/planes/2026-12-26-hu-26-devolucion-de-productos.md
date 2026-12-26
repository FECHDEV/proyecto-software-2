# HU-26 — Devolución de productos ya entregados

Historia: `docs/historias/HU-26.md` (RF-1 a RF-14). Decisión: `decisiones.md`
→ «Devolución de productos» (26/12/2026). Issue #158. Un solo PR:
`feature/hu-26-devolucion-de-productos`, `Closes #158`.

## Decisiones de diseño

- **Dos tablas nuevas,** `devolucion` y `linea_devolucion`: hay varias por
  pedido. Lo de HU-25 sigue en `pedido`: es otra cosa (un pago sin venta).
- **`devolucionesVistas` en la petición:** cuántas tenía el pedido al abrir la
  ficha. Si cambió, 409. **Motivo:** devolver 1 de 3 dos veces es válido, así
  que el estado no alcanza para frenar un doble envío.
- **El importe, por acumulado:** `redondeo(precio × devuelto después) −
  redondeo(precio × devuelto antes)`. Así las partes suman el subtotal exacto.
- **`DEVUELTO` cuenta como vendido** en `ReportesService.VENDIDOS`: la venta no
  se mueve de su fecha, y lo que resta es la devolución, en la suya.
- **Movimiento `DEVOLUCION` nuevo.** En MySQL `movimiento_stock.tipo` es un
  enum que no lo admite: pasa a varchar al arrancar, como `pedido.estado`.

## Tareas

1. **Entidades y arranque.** `Devolucion`, `LineaDevolucion`,
   `EstadoPedido.DEVUELTO`, `TipoMovimiento.DEVOLUCION`,
   `MovimientoStock.devolucion(...)`, `Pedido.devolverProductos(...)`,
   `Pedido.anular` sin devoluciones; `PedidoAlArrancar`. Pruebas: el importe
   por partes (RF-5); el arranque, contra MySQL 8.4 con Docker.
2. **API.** `POST /api/despacho/pedidos/{id}/devoluciones` con
   `DevolucionProductosRequest(devolucionesVistas, lineas[idProducto, cantidad,
   vuelveALaVenta], motivo, medio, comprobante)`; responde la ficha.
   `ProductosNoDevolviblesException` (409 `PRODUCTOS_NO_DEVOLVIBLES`). Pruebas
   en `DevolucionProductosIntegracionTest` (RF-1, RF-3 a RF-13).
3. **Reportes.** `ReportesRepository.devoluciones`; `Totales` suma `vendido`,
   `devolucionesCantidad` y `devolucionesImporte`, e `ingresos` y `margen`
   quedan netos. Pruebas en `ReportesIntegracionTest` y los exportadores
   (RF-14).
4. **Frontend, personal.** `DevolverProductos`, un `<dialog>` con Signal Forms;
   la lista de devoluciones y el filtro (RF-1 a RF-3, RF-8, RF-11).
5. **Frontend, resto.** Página del pedido (RF-12), comprobantes (RF-13),
   resumen de reportes (RF-14) e historial de stock (RF-6).
6. **Documentación:** `decisiones.md`, `CLAUDE.md`, HU-08, HU-18 y HU-23.

### Lo delicado: la transacción

Con READ_COMMITTED: `bloquear(idPedido)` (el cliente y después el pedido; en el
mostrador, solo el pedido) → revisar estado, plazo y `devolucionesVistas` →
validar las líneas → bloquear los productos que vuelven a la venta por id
ascendente → stock, movimientos, devolución y estado. En `SecurityConfig`, la
regla del Administrador **antes** de la general de `/api/despacho/**`.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR» para una historia con
pantallas y dinero.

## Resultado

*26/12/2026.* Implementada; falta la prueba manual de Fabio. Suites completas:
992 pruebas en el backend y 1063 en el frontend, con lint y build sin avisos.

| RF | Pruebas |
|---|---|
| RF-1 a RF-5, RF-7 a RF-9, RF-11 | `despacho-pedido.page.spec.ts` y, salvo RF-2, `DevolucionProductosIntegracionTest` |
| RF-6 | `DevolucionProductosIntegracionTest`, `inventario.spec.ts` |
| RF-10 | `DevolucionProductosIntegracionTest` |
| RF-12 | `DevolucionProductosIntegracionTest`, `pedido.page.spec.ts` |
| RF-13 | `DevolucionProductosIntegracionTest`, `comprobante.page.spec.ts`, `ticket.spec.ts` |
| RF-14 | `ReportesIntegracionTest`, `ExportadorExcelTest`, `ExportadorPdfTest`, `reportes-resumen.spec.ts` |

- **MySQL 8.4 (Docker):** sobre una base creada con `main`, la API nueva pasa
  `movimiento_stock.tipo` a varchar y quita el check de estados; al reiniciar
  no repite nada. Cuatro envíos iguales a la vez: una 200 y tres 409.
- **Interfaz:** revisada en el navegador, sin subagente aparte: personal en
  escritorio oscuro y celular claro, Cliente en celular oscuro, con nombres,
  motivo y comprobante largos sin espacios. axe encontró un `<li>` con rol de
  grupo, corregido; después, sin problemas en lo que se volvió a abrir.
- **`/code-review`, dos rondas:** la primera, dos hallazgos corregidos con
  prueba. Un producto que cambió de unidad después de la entrega sumaba metros
  como unidades, y la pantalla de venta daba por cancelado un QR pagado y ya
  devuelto. La segunda, sobre las correcciones, sin hallazgos.
- **`/security-review`:** con un solo subagente, sobre el backend; sin hallazgos.
  Antes, otro subagente había llegado a lo mismo.
- **`web-design-guidelines`:** un hallazgo corregido con prueba. Sin ninguna
  cantidad, el mensaje salía debajo de toda la lista y el foco iba al primer
  producto: con muchos no se veía. Ahora va encima.
- **`/simplify`, sin sus cuatro subagentes:** tres repeticiones unificadas sin
  cambiar comportamiento. El tope del stock que vuelve, copiado en tres
  servicios (`InventarioService.stockConLoQueVuelve`); las reglas del dinero de
  los dos diálogos (`reglas-del-dinero.ts`, `hastaCaracteres`); y los estilos de
  cada devolución (`styles/_devoluciones.scss`). Suites completas otra vez en
  verde.
- **`ponytail-review` (subagente), después de abrir el PR:** siete hallazgos,
  cuatro corregidos. Con todo devuelto en el período anterior, la pantalla, el
  Excel y el PDF decían «sin ventas antes» (con prueba); los productos y los
  clientes que compran no avisaban que no restan las devoluciones (con prueba);
  un `flush` de más; y la fórmula del subtotal repetida.
- **Sin corregir, para decidir:** anular una venta del mostrador (HU-23) suma mal
  el stock si el producto cambió de unidad ese mismo día. Los otros dos son
  unificar más: guardar el movimiento del stock que vuelve, en tres servicios, y
  los dos diálogos de devolución. Se dejan hasta que haya que tocarlos.
- **Extremo a extremo:** no se corrió en local; lo corre el CI.
- **Distinto de lo planeado:** no hubo TDD, las pruebas se escribieron después
  del código. El rechazo por cambio de unidad se agregó en la revisión.
