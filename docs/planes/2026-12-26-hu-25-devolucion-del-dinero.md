# HU-25 — Devolución del dinero de un «Pago a devolver»

Historia: `docs/historias/HU-25.md` (RF-1 a RF-10). Decisión: `decisiones.md`
→ «Devolución del dinero» (26/12/2026). Issue #156. Un solo PR:
`feature/hu-25-devolucion-del-dinero`, `Closes #156`.

## Decisiones de diseño

- **Un estado nuevo, `PAGO_DEVUELTO`,** y no una marca sobre `PAGO_A_DEVOLVER`.
  **Motivo:** el filtro, los chips, «Mis pedidos» y los reportes ya funcionan
  por estado. El costo es el check de estados de una base MySQL existente, que
  `PedidoAlArrancar` ya sabe quitar: se amplía la condición. Entra en
  `varchar(15)`.
- **`MedioDevolucion { TRANSFERENCIA, EFECTIVO }` aparte de `MedioPago`,** que
  es cómo se cobró en el mostrador (efectivo o QR) y se muestra en el ticket.
- **En `DespachoService`,** con el bloqueo de `entregar` llevado a un método
  privado que usan los dos.
- **`EFECTIVO` con comprobante:** se descarta en la entidad, no se rechaza.

## Tareas

1. **Entidad y arranque.** `EstadoPedido.PAGO_DEVUELTO`; `MedioDevolucion`;
   `Pedido`: `devuelto`, `devueltoPor`, `medioDevolucion`,
   `comprobanteDevolucion` (60), `notaDevolucion` (200) y
   `devolverPago(Usuario, MedioDevolucion, String, String, LocalDateTime)`.
   `PedidoAlArrancar`: quita el check que no admite `PAGO_DEVUELTO`.
   Pruebas: `CobroRepositoryTest.devolverElPagoSoloDesdePagoADevolver` (RF-4,
   RF-5). El check, contra MySQL 8.4 con Docker (H2 no lo tiene): base creada
   con `main`, API nueva encima, devolución registrada.
2. **API.** `POST /api/despacho/pedidos/{id}/devolucion` con
   `DevolucionRequest(medio, comprobante, nota)`; responde
   `PedidoDespachoResponse` con los datos nuevos. `PedidoNoDevolvibleException`
   (409 `PEDIDO_NO_DEVOLVIBLE`). Pruebas, en `DevolucionIntegracionTest`:
   - `devolverPorTransferenciaGuardaTodoSinTocarElStock` (RF-4, RF-7)
   - `enEfectivoNoGuardaElComprobante` (RF-3, RF-4)
   - `datosQueNoSirvenResponden400YNoCambianNada` (RF-3)
   - `soloSeDevuelveUnPagoADevolver` (RF-5) y `unPedidoQueNoExisteResponde404`
   - `dosDevolucionesALaVezDejanUnaSola` (RF-5)
   - `soloElAdministradorRegistraYElPersonalLaVe` (RF-6, RF-7)
   - `elFiltroSeparaLoDevueltoDeLoQueFalta` (RF-8)
   - `elClienteVeLaDevolucionSinLaNotaNiQuien` (RF-9)
   - `seDevuelveUnaVentaDelMostrador` (casos límite)
   - `otroAvisoDelPagoNoCambiaLoDevuelto` (casos límite)
3. **Reportes.** `Totales` suma `devueltosCantidad` y `devueltosImporte`;
   `perdidos` deja fuera también `PAGO_DEVUELTO`; dos filas más en
   `SeccionesDelReporte`. Pruebas: `ReportesIntegracionTest.pagoDevueltoVaAparte`
   y `ExportadorExcelTest.elExcelLlevaLosPagosDevueltos` (RF-10).
4. **Frontend, personal.** Modelos, `DespachoService.devolver`, mensaje del
   error nuevo; la ficha con `RegistrarDevolucion`, un `<dialog>` con Signal
   Forms, y el resultado (RF-1 a RF-3, RF-5, RF-7); el filtro (RF-8).
   Pruebas:  
   `despacho-pedido.page.spec.ts` (RF-1 y RF-6 por rol, RF-5, RF-7, respuesta
   que llega con otro pedido abierto) y `despacho.page.spec.ts` (RF-8).
5. **Frontend, Cliente y reportes.** La página del pedido (RF-9); «Pagos
   devueltos» en el resumen (RF-10); el movimiento de inventario de una venta
   del mostrador devuelta sigue diciendo «Venta en tienda».
   Pruebas en `pedido.page.spec.ts` (RF-9), `mis-pedidos.page.spec.ts`,
   `reportes-resumen.spec.ts` (RF-10) e `inventario.spec.ts`.
6. **Documentación:** notas con fecha en `decisiones.md`, HU-13, HU-17, HU-18,
   HU-21 y HU-23; requisitos.

### Lo delicado: la transacción

```java
@Transactional(isolation = Isolation.READ_COMMITTED)
public PedidoDespachoResponse devolver(Long idPedido, Long idAdministrador, DevolucionRequest datos) {
	Pedido pedido = bloquear(idPedido); // el cliente y después el pedido; en el mostrador, solo el pedido
	if (pedido.getEstado() != EstadoPedido.PAGO_A_DEVOLVER) {
		throw new PedidoNoDevolvibleException();
	}
	pedido.devolverPago(usuarioRepository.getReferenceById(idAdministrador), datos.medio(), datos.comprobante(),
			datos.nota(), LocalDateTime.now(clock));
	return PedidoDespachoResponse.from(pedido);
}
```

En `SecurityConfig`, **antes** de la regla general de `/api/despacho/**`:

```java
.requestMatchers(HttpMethod.POST, "/api/despacho/pedidos/*/devolucion").hasRole("ADMINISTRADOR")
```

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR» para una historia con
pantallas y dinero.

## Resultado

*26/12/2026.* Cerrada. Suites completas: 978 pruebas en el backend y 1049 en el
frontend, con lint y build sin avisos.

| RF | Pruebas |
|---|---|
| RF-1, RF-2 | `despacho-pedido.page.spec.ts` |
| RF-3 a RF-7 | `DevolucionIntegracionTest`, `despacho-pedido.page.spec.ts`; RF-4 y RF-5, también `CobroRepositoryTest` |
| RF-8 | `DevolucionIntegracionTest`, `despacho.page.spec.ts` |
| RF-9 | `DevolucionIntegracionTest`, `pedido.page.spec.ts` |
| RF-10 | `ReportesIntegracionTest`, `ExportadorExcelTest`, `ExportadorPdfTest`, `reportes-resumen.spec.ts` |

- **MySQL 8.4 (Docker):** sobre una base creada con la versión de `main`, la API
  nueva quita el check de estados al arrancar, agrega las columnas y registra
  la devolución. Dos peticiones a la vez: una 200 y otra 409.
- **Interfaz:** revisada en el navegador, sin subagente aparte: escritorio y
  celular en oscuro, escritorio en claro, con un comprobante de 60 letras y una
  nota de 200 sin espacios. axe sin problemas en los dos temas.
- **`/code-review`, dos rondas:** la primera, dos hallazgos corregidos con
  prueba. El tope del campo recortaba sin avisar un comprobante pegado más
  largo, y «Cancelar» cerraba el diálogo con el envío en curso, que se
  registraba igual. La segunda, sobre esas correcciones, sin hallazgos.
- **Seguridad:** un subagente sobre el backend, no el comando
  `/security-review`; sin hallazgos.
- **Prueba manual:** hecha y confirmada por Fabio el 26/12/2026.
- **Distinto de lo planeado:** el diálogo no tiene su propio archivo de
  pruebas; se prueba desde la ficha.
