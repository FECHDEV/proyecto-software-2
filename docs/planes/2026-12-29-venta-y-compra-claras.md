# Venta y compra más claras (HU-23 y HU-12)

Historias: `HU-23.md` (RF-37 a RF-39) y `HU-12.md` (RF-18). Issue #181. Un solo PR:
`feature/hu-23-venta-y-compra-claras`. Solo frontend.

## Decisiones de diseño

- **Enter espera la respuesta:** busca sin el retraso de 300 ms y elige cuando llega; si se
  sigue escribiendo, se olvida.
- **El foco se mueve solo con puntero fino** (`pointer: fine`).
- **Los resultados quedan a la vista al tocarlos:** se puede agregar otro de la misma
  búsqueda. Solo Enter limpia.

## Tareas

1. **Venta:** `busqueda-de-productos.*` y `venta.page.*`, con sus pruebas en
   `venta.page.spec.ts` (RF-37 a RF-39).
2. **Compra:** los textos del carrito y de la confirmación, con `carrito.page.spec.ts`,
   `confirmacion.page.spec.ts` y `compra.spec.ts` (RF-18).

## Resultado

*29/12/2026.* Implementado; falta la prueba manual de Fabio. 1275 pruebas en el
frontend, con lint y build sin avisos; el backend no cambia. Probado en el navegador
(venta en escritorio, celular y 320 px; compra a 320 px), con axe sin faltas.

La revisión de código sumó: reintentar con Enter después de un corte de red, no mover la
página al tocar un resultado, ignorar Enter apretado, y borrar los avisos viejos cuando
cambia la venta.
