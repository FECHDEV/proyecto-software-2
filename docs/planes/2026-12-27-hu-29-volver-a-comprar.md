# HU-29 — Volver a comprar un pedido

Historia: `docs/historias/HU-29.md` (RF-1 a RF-11). Decisión: `decisiones.md` →
«Volver a comprar» (27/12/2026). Issue #165. Un solo PR:
`feature/hu-29-volver-a-comprar`, `Closes #165`.

## Decisiones de diseño

- **`POST /api/carrito/pedidos/{idPedido}`,** en una sola transacción: desde el
  navegador serían hasta 50 peticiones y podrían quedar a medias. Está bajo
  `/api/carrito/**`, que ya es solo del Cliente (RF-10).
- **Responde el carrito y los avisos** (`RecompraResponse`): cuántos se agregaron
  y, por cada caso, el nombre y el motivo. Así el encabezado se actualiza sin
  pedirlo otra vez.
- **Qué es una compra hecha sale de `PedidoService`,** la misma regla del
  comprobante (`CON_COMPROBANTE`).
- **La unidad se compara con la que guardó la línea del pedido** (RF-3).
- **El resultado va en la página del pedido:** no hay que pasar avisos entre
  pantallas, y al reemplazar el botón evita sumar dos veces.

## Tareas

1. **API.** `CarritoService.volverAComprar`, `RecompraResponse` y la ruta.
   Pruebas en `RecompraIntegracionTest` (RF-1 a RF-11).
2. **Frontend.** `CarritoService.volverAComprar` y el botón con su resultado en
   `PedidoPage` (RF-1, RF-2, RF-6, RF-7, RF-9). Pruebas en
   `carrito.service.spec.ts` y `pedido.page.spec.ts`.
3. **Extremo a extremo.** `compra.spec.ts` vuelve a comprar el pedido entregado.
4. **Documentación:** `decisiones.md` y la nota en HU-14.

### Lo delicado

Bloquear la fila del cliente **antes** de leer el carrito, como `agregar`: dos
pestañas suman las dos y el tope de 50 se cuenta bien.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR». Es una ruta nueva: revisar
también que no se pueda usar el pedido de otro cliente (RF-9).

## Resultado

*27/12/2026.* Implementada; **falta la prueba manual de Fabio**. Suites
completas: 1052 pruebas en el backend y 1114 en el frontend, con lint y build
sin avisos.

| RF | Pruebas |
|---|---|
| RF-1, RF-6, RF-7 | `RecompraIntegracionTest`, `pedido.page.spec.ts`; el encabezado, `carrito.service.spec.ts` |
| RF-2 a RF-5, RF-8 a RF-11 | `RecompraIntegracionTest` |

- **MySQL 8.4 (Docker):** cuatro «Volver a comprar» y tres «Agregar al carrito» a
  la vez, cinco rondas: cuentan todas las sumas y no hay interbloqueos.
- **Interfaz:** celular claro y escritorio oscuro, con un producto agotado y un
  nombre muy largo que ya no se vende. axe, sin problemas.
- **Extremo a extremo:** la compra termina volviendo a comprar el pedido
  entregado.
- **Revisión de código y seguridad, una ronda** (un subagente que solo lee): sin
  errores. Se reforzó la prueba de RF-7, se sumó la de dos pestañas a la vez y el
  carrito por producto quedó una sola vez (`porProducto`), también para HU-12 y
  HU-13.
