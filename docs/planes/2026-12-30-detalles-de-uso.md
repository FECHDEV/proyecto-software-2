# Detalles de uso (HU-11, HU-17, HU-23, HU-27 y HU-32)

Requisitos: HU-11 RF-17, HU-17 RF-13, HU-23 RF-40, HU-27 RF-18 y RF-19, HU-32 RF-28.
Issue #195. Un solo PR: `feature/detalles-de-uso`. Sin cambios en el backend.

## Decisiones de diseño

- **«Deshacer» usa el mismo `agregar` del detalle,** con las reglas de siempre. Solo se
  ofrece si la línea se podía comprar y no está ya en el carrito: agregar suma, y repetirlo
  tras una respuesta perdida duplicaría la cantidad.
- **La fila tocable sigue el enlace que ya tiene,** así vale lo mismo para el teclado, para
  abrir en otra pestaña y para el lector de pantalla.

## Tareas

1. **Carrito:** `carrito.page.*`, `producto-quitado.*`.
2. **Venta:** `venta.page.*`.
3. **Caja:** `ficha-de-caja.*`.
4. **Listas y teléfono:** `shared/fila-tocable/`, `caja.page.*`, `compras.page.*`,
   `despacho-pedido.page.*`.

## Resultado

*30/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1300 del frontend, lint y build sin avisos; el backend no cambia. Sobre MySQL,
  a 320 y 1280 px, sin desborde ni faltas de axe.
- **La revisión de código encontró seis puntos.** Cinco se corrigieron: un segundo toque en
  «Deshacer» tras una respuesta perdida, el aviso que aparecía después de otro cambio, los
  botones de cobrar que se movían al irse el aviso, el foco en la cantidad marcada y dos avisos
  juntos en el cobro. El sexto quedó como caso límite en HU-11: deshacer lo que ya volvió desde
  otro dispositivo suma.
