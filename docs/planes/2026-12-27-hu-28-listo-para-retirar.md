# HU-28 — «Listo para retirar» y código de retiro

Historia: `docs/historias/HU-28.md` (RF-1 a RF-19). Decisión: `decisiones.md`
→ «Listo para retirar y código de retiro» (27/12/2026). Issue #163. Un solo PR:
`feature/hu-28-listo-para-retirar`, `Closes #163`.

## Decisiones de diseño

- **El estado se guarda como `LISTO`.** `pedido.estado` es `varchar(15)` y
  `LISTO_PARA_RETIRAR` no entra. Así solo hay que quitar el check de antes.
- **El código, en claro en `pedido`:** el Cliente lo tiene que poder leer. Lo
  protegen que ninguna respuesta del personal lo lleva y el tope de intentos.
- **El intento se guarda aunque la entrega se rechace:** `entregar` lleva
  `noRollbackFor` solo para `CodigoNoCoincideException`.
- **«Por entregar» no es un estado:** es un filtro de la lista
  (`POR_ENTREGAR`), y la consulta recibe un conjunto de estados.
- **`POST …/entrega` recibe `codigo` o `motivoSinCodigo`.** La venta del
  mostrador pagada tarde se entrega sin ninguno, como hasta ahora.

## Tareas

1. **Entidad y arranque.** `EstadoPedido.LISTO`; en `Pedido`, el código, los
   intentos, quién y cuándo lo marcó, y el motivo sin código;
   `PedidoAlArrancar` (el check y los códigos que faltan). Pruebas en
   `PedidoTest` (RF-1, RF-17).
2. **API.** `POST /api/despacho/pedidos/{id}/listo`; `EntregaRequest`; la ficha
   con `listo`, `listoPor`, `intentosDeCodigo` y `motivoSinCodigo`;
   `PedidoResponse` con `codigoRetiro` y `listo`; el filtro. Pruebas en
   `RetiroIntegracionTest` (RF-2 a RF-16).
3. **Correo.** `enviarPedidoListo` en el puerto, el simulador y SMTP, y el texto
   de «Pedido pagado» (RF-6, RF-19).
4. **Frontend, personal.** `EntregarPedido`, un `<dialog>` con Signal Forms;
   «Marcar listo» y el filtro (RF-4, RF-8, RF-10 a RF-14).
5. **Frontend, Cliente.** El código en la página del pedido y el estado en «Mis
   pedidos» (RF-2, RF-18). La compra de `e2e/compra.spec.ts` entrega con él.
6. **Documentación:** `decisiones.md`, `CLAUDE.md`, HU-17 y HU-21.

### Lo delicado

Todo con READ_COMMITTED y `bloquear(idPedido)`, como la entrega. El correo sale
con `TrasElCommit`, así un rechazo o un error no avisan nada. Agregar `LISTO` en
cada lista con `PAGADO`: `comprometidos`, `cantidadesAbiertas`,
`CON_COMPROBANTE` y `VENDIDOS`.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR», con `/security-review`:
hay un código que no se tiene que poder leer ni adivinar.

## Resultado

*27/12/2026.* Implementada; **falta la prueba manual de Fabio**. Suites
completas: 1040 pruebas en el backend y 1108 en el frontend, con lint y build
sin avisos.

| RF | Pruebas |
|---|---|
| RF-1, RF-10, RF-11 | `PedidoTest`, `RetiroIntegracionTest`, `despacho-pedido.page.spec.ts` |
| RF-2, RF-18 | `RetiroIntegracionTest`, `pedido.page.spec.ts` |
| RF-3 | `RetiroIntegracionTest`, `NotificadorCorreoSimuladoTest` |
| RF-4, RF-5, RF-7 a RF-9, RF-12, RF-13, RF-15 | `RetiroIntegracionTest`, `despacho-pedido.page.spec.ts` |
| RF-6, RF-19 | `NotificadorCorreoSmtpTest`; RF-6 también `RetiroIntegracionTest` |
| RF-14 | `RetiroIntegracionTest`, `despacho.page.spec.ts` |
| RF-16 | `RetiroIntegracionTest`, `ReportesIntegracionTest`, `InventarioIntegracionTest` |
| RF-17 | `PedidoAlArrancarTest` y MySQL |

- **MySQL 8.4 (Docker):** sobre una base creada con `main`, quita el check de
  estados y da su código a los pedidos pagados; al reiniciar no repite nada.
  Marcar listo, equivocarse y entregar a la vez, cuatro rondas: una sola marca,
  un solo correo, una sola entrega y ningún interbloqueo.
- **Interfaz:** Cliente y personal, escritorio y celular, oscuro y claro, con
  nombres y motivos largos sin espacios. axe, sin problemas.
- **Extremo a extremo:** la compra marca listo, equivoca el código y entrega con
  el correcto. En la PC de trabajo, sin nginx, no corren tres pruebas del
  catálogo: las cubre el CI.
- **Revisión de código, una ronda** (un subagente que solo lee, también con lo
  que sobra): seis hallazgos corregidos. Con prueba, el rechazo del código que no
  se veía si se cambiaba de opción mientras se registraba. Un «Pagado» ya no le
  dice al Cliente «Ya puede retirar su pedido», porque puede no estar preparado.
- **Revisión de seguridad** (otro subagente que solo lee): nada explotable. Un
  motivo de espacios invisibles se acepta, como en los demás motivos.
