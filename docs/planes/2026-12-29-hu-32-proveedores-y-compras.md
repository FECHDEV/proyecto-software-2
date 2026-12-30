# HU-32 — Proveedores y compras

Historia: `docs/historias/HU-32.md` (RF-1 a RF-27). Decisión: `decisiones.md` →
«Proveedores y compras» (29/12/2026). Issue #175. Un solo PR:
`feature/hu-32-proveedores-y-compras`, `Closes #175`.

## Decisiones de diseño

- **El estado no se guarda entero.** `EstadoCompra` es `POR_PAGAR`, `PAGADA` o
  `ANULADA`; «Vencida» sale de comparar la fecha límite con hoy, sin tarea
  programada.
- **Una compra suma con `ENTRADA`** y la compra al lado; la entrada suelta es la que
  no la tiene. La anulación es un tipo nuevo, `ANULACION`. La columna ya es
  `varchar(10)`, pero una base creada antes tiene un `check` con los tipos de
  entonces: `PedidoAlArrancar` lo quita, y el de la caja también.
- **Cada línea guarda el costo que el producto tenía antes.** Con eso se deshace.
- **La caja, en su propio movimiento:** `COMPRA` resta y `REINTEGRO` suma, con la
  compra en lugar del pedido.
- **Se reutiliza** `MedioDevolucion` (efectivo o transferencia), `CajaService.
  paraDevolver`, `reglasDelDinero` y `CajaDeSalida`.

## Tareas

1. **Entidades.** `Proveedor` (nombre con clave única, como `Categoria`); `Compra`
   con `registrar`, `agregarLinea`, `pagar`, `anular`, `vencida(hoy)`; `LineaCompra`
   (producto, nombre, unidad, cantidad, costo, costo anterior).
2. **API de proveedores.** `GET/POST /api/proveedores`, `PUT /{id}`,
   `PUT /{id}/activo` (RF-1 a RF-4, RF-26).
3. **API de compras.** `GET /api/compras?proveedor&estado&pagina`, `GET /{id}`,
   `GET /productos?texto`, `POST`, `POST /{id}/pago`, `POST /{id}/anulacion`.
   Todo lo del backend se prueba en una sola clase, `ComprasIntegracionTest`: las
   reglas dependen de la base, y separarlas repetía la preparación.
4. **Reportes.** `GET /api/reportes/compras` y la sección al exportar
   (RF-24, RF-25).
5. **Pantallas.** `/proveedores`, `/compras`, `/compras/nueva`, `/compras/:id`; la
   sección «Compras» de los reportes; el historial de stock y la ficha de la caja.
   Lo que ya usaba el despacho y ahora también las compras pasa a `core/formularios/`:
   `reglas-del-dinero.ts` y `dialogo-de-registro.ts`.
6. **Documentación:** `decisiones.md`, `CLAUDE.md`, README, HU-08, HU-18, HU-19 y
   HU-27.

### Lo delicado

READ_COMMITTED y siempre en este orden: **el proveedor o la compra, la caja y los
productos por id ascendente.** Es el de las ventas, así que nadie espera en círculo.

- **Registrar** bloquea el proveedor: con él bloqueado se revisa que esté activo y
  que la factura no se repita.
- **Pagar y anular** bloquean la compra: el segundo ya la ve pagada o anulada.
- **Anular** busca, con el producto bloqueado, la compra siguiente en pie de ese
  producto. Si no hay y el costo sigue siendo el de esta, lo devuelve. Si hay, y
  partía del costo de esta, pasa a partir del de antes: así, anular en cualquier
  orden termina en el costo correcto.

## Revisiones

Las de `docs/flujo-sdd.md`, con `/security-review` (dinero y costos) y la
`ponytail-review` de todo (backend, pantallas y pruebas) antes del PR.

## Resultado

*29/12/2026.* Implementada; falta la prueba manual de Fabio. Suites completas:
1127 pruebas en el backend y 1235 en el frontend, con lint y build sin avisos.

| RF | Pruebas |
|---|---|
| RF-1 a RF-4 | `ComprasIntegracionTest`, `proveedores.page.spec.ts`, `compras.service.spec.ts` |
| RF-5 a RF-9 | `ComprasIntegracionTest`, `compras.page.spec.ts`, `producto.page.spec.ts` (RF-6) |
| RF-10 a RF-17 | `ComprasIntegracionTest`, `compras.page.spec.ts` |
| RF-18 a RF-23 | `ComprasIntegracionTest`, `compras.page.spec.ts` |
| RF-24, RF-25 | `ComprasIntegracionTest`, `ExportadorExcelTest`, `reportes-listas.spec.ts`, `reportes.page.spec.ts`, `reportes.service.spec.ts` |
| RF-26 | `ComprasIntegracionTest`, `app.routes.spec.ts`, `compras.page.spec.ts`, `proveedores.page.spec.ts` |
| RF-27 | `ComprasIntegracionTest`, `stock.page.spec.ts`, `caja.page.spec.ts` |

- **MySQL 8.4 (Docker), sobre una base de la versión anterior con una caja abierta:**
  la primera vez, pagar en efectivo y anular fallaban con 500, porque los `check` de
  `movimiento_caja` y `movimiento_stock` no admitían los tipos nuevos. Corregido en
  `PedidoAlArrancar` y repetido sobre esa misma base. Tres vueltas de compras con la
  misma factura, pagos y anulaciones a la vez, y compras con los productos en orden
  inverso: entra una sola de cada una, sin bloqueos en círculo, y el stock, los
  costos y la caja terminan como empezaron.
- **Interfaz:** celular y escritorio oscuros y 320 px claro, con nombres e importes
  larguísimos. axe, sin problemas. Corregido: el aviso de «no se puede anular»
  desbordaba a 320 px.
- **Revisión de código y seguridad** (subagente que solo lee): nada de seguridad.
  Corregido, además del `check`: guardar un producto abierto antes de la compra
  pisaba su costo; una fecha límite a medias frenaba el registro sin decir por qué;
  el filtro callaba si fallaban los proveedores; cancelar o salir mientras se guarda,
  y el aviso de entradas sueltas para el lector de pantalla. Se sumaron las pruebas
  que faltaban (total máximo, caja de otro día, pagar y anular a la vez).
- **`ponytail-review` completa** (backend, pantallas y pruebas): quince hallazgos.
  Diez corregidos acá: un DTO repetido, un método de más, los estilos de las fichas,
  la capa `DialogoDeFicha` y ayudas repetidas. Quedan cinco para otro PR, porque
  tocan pantallas de otras historias: la paginación «después de la última», `limpio`
  en los DTO, los campos del dinero de las devoluciones y dos grupos de estilos. *30/12/2026:* hechos.
- **`/security-review`** (dedicada, un subagente): sin hallazgos altos ni medios.
- **Auditoría de `impeccable`,** a mano con su guía, sin su programa: axe en los dos
  temas, teclado, títulos y blancos táctiles. Corregido: el teléfono del proveedor
  medía 24 px de alto y pasa a 44.
- **Para decidir:** el Empleado ve el número y el importe de la compra en su caja ya
  cerrada y la cantidad en el historial de stock; con un solo producto, de ahí sale
  el costo.
