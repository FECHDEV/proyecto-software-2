# HU-31 — Envío a domicilio

Historia: `docs/historias/HU-31.md` (RF-1 a RF-19). Decisión: `decisiones.md`
→ «Envío a domicilio» (29/12/2026). Issue #172. Un solo PR:
`feature/hu-31-envio-a-domicilio`, `Closes #172`.

## Decisiones de diseño

- **`TipoEnvio` (`DELIVERY`, `TRUFI`), nulo si se retira.** Los pedidos de antes y
  los del mostrador ya quedan bien: columna nueva opcional, sin nada al arrancar.
- **Sin estado nuevo.** Al salir queda `ENTREGADO`, así los reportes, el
  comprobante, la recompra y las devoluciones no cambian. Que salió lo dice
  `transporte`; «Entregado al delivery» es solo cómo se lee.
- **Un solo `destino`** (dirección o localidad) y tres datos de la salida:
  `transporte` (el delivery o la empresa), `transporteTelefono` y `lugarDeLlegada`.
- **La última dirección sale del último pedido de ese tipo:** no se agrega nada a
  la cuenta.

## Tareas

1. **Entidad y configuración.** `TipoEnvio`; `Pedido.conEnvio(tipo, destino)`,
   `admiteEnvio()` y `enviar(quien, transporte, telefono, lugar, fecha)`;
   `EnvioProperties(ciudad, minimoTrufi)`. Pruebas en `PedidoTest` (RF-10, RF-13).
2. **API.** `GET /api/pedidos/envio` → `OpcionesDeEnvioResponse(ciudad, minimoTrufi,
   ultimaDireccion, ultimaLocalidad)`; `envio` y `destino` en
   `ConfirmacionRequest`; `POST /api/despacho/pedidos/{id}/envio` con
   `SalidaRequest(transporte, telefono, lugar)`; `EnvioResponse` en el pedido y la ficha;
   `envio` y `enviado` en las dos listas; `PedidoNoEnviableException`. Pruebas en
   `EnvioIntegracionTest` (RF-1, RF-3 a RF-16, RF-19).
3. **Correo.** `enviarPedidoEnCamino`, y «Pedido pagado» de un envío. Pruebas en
   `NotificadorCorreoSmtpTest` (RF-11, RF-18).
4. **Frontend, Cliente.** La elección en la confirmación; el envío en la página del
   pedido; `nombreDelEstado(pedido)` en las listas (RF-1 a RF-7, RF-12, RF-15).
5. **Frontend, personal.** `EnviarPedido`, un `<dialog>` como `EntregarPedido`
   (RF-7 a RF-10, RF-14, RF-17).
6. **Documentación:** `decisiones.md`, `CLAUDE.md`, `PRODUCT.md`, README,
   `.env.example`, `docker-compose.yml`, HU-12, HU-17, HU-21 y HU-28.

### Lo delicado

La salida va con READ_COMMITTED y `bloquear(idPedido)`, como la entrega, y el
correo con `TrasElCommit`: el segundo que llega ya lo ve entregado. El mínimo se
compara en el servidor con el total del servidor, después de `TOTAL_CAMBIADO`.
`/api/pedidos/envio` devuelve la dirección solo de la cuenta del token.

## Revisiones

Las de `docs/flujo-sdd.md`, con `/security-review` (direcciones y teléfonos) y
`ponytail-review` antes del PR.

## Resultado

*29/12/2026.* Implementada y probada a mano por Fabio. Suites completas:
1087 pruebas en el backend y 1198 en el frontend, con lint y build sin avisos.

| RF | Pruebas |
|---|---|
| RF-1, RF-3 a RF-6 | `EnvioIntegracionTest`, `confirmacion.page.spec.ts`, `pedidos.service.spec.ts` |
| RF-2 | `confirmacion.page.spec.ts`, `pedido.page.spec.ts` |
| RF-7, RF-8, RF-10, RF-15 | `EnvioIntegracionTest`, `pedido.page.spec.ts`, `despacho-pedido.page.spec.ts`, `despacho.page.spec.ts`, `mis-pedidos.page.spec.ts` |
| RF-9, RF-14 | `EnvioIntegracionTest`, `despacho-pedido.page.spec.ts`, `despacho.service.spec.ts` |
| RF-11 | `EnvioIntegracionTest`, `NotificadorCorreoSmtpTest`, `NotificadorCorreoSimuladoTest` |
| RF-12 | `EnvioIntegracionTest`, `pedido.page.spec.ts` |
| RF-13 | `EnvioIntegracionTest`, `PedidoTest`, `despacho-pedido.page.spec.ts` |
| RF-16, RF-19 | `EnvioIntegracionTest` |
| RF-17 | `despacho-pedido.page.spec.ts` |
| RF-18 | `NotificadorCorreoSmtpTest` |

- **De extremo a extremo:** `compra.spec.ts` suma un pedido con delivery, de la
  confirmación al teléfono de quien lo lleva.
- **MySQL 8.4 (Docker):** una base de la versión anterior, con un pedido pagado,
  arranca con la nueva y ese pedido queda como retiro. Cuatro salidas, una entrega y
  un «listo» a la vez, cuatro veces: siempre una sola salida y un solo correo.
- **Interfaz:** celular y escritorio oscuros y 320 px claro, con nombres y
  direcciones muy largos. axe, sin problemas; sin desborde y con blancos de 44 px.
- **Revisión de código y seguridad, una ronda** (un subagente que solo lee): nada
  de seguridad. Corregido: la dirección escrita se podía cambiar sola por la del
  último envío, un envío que se retiró en la tienda se seguía leyendo como envío,
  el error del mínimo quedaba al cambiar de opción, el lector de pantalla no leía
  el recordatorio de la caja, y textos que solo hablaban de retirar.
- **`ponytail-review` antes del PR, solo del backend:** `campoInvalido` estaba copiado en cuatro servicios y pasó a
  un constructor de `CamposInvalidosException`; se quitó un `strip` repetido y se
  sumó la prueba de «no cargan las opciones» con un envío ya elegido.
- **`ponytail-review` completa (subagente), después del merge:** siete hallazgos,
  ninguno grave, corregidos en otro PR. Las listas decían «Envío» en un pedido que
  se retiró en la tienda; el icono de «sin stock» de la confirmación había quedado
  en 24 px; el foco del mínimo del trufi iba a «Lo retiro en la tienda»; una prueba
  para el total igual al mínimo; estilos sin uso; `CamposInvalidosException` de una
  sola forma en todos lados, y `DialogoDeFicha`, la base de los cuatro diálogos de la
  ficha, que repetían cómo se registra, se rechaza y se cierra.
