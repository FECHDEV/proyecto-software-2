# Límite a las reservas sin pagar (HU-12)

Requisitos: HU-12 RF-19 y RF-20. Issue #187. Un solo PR:
`feature/hu-12-reservas-sin-pagar`.

## Decisiones de diseño

- **Se cuenta sobre los pedidos que ya existen,** sin tabla ni columna nueva: los 3 últimos
  vencidos o cancelados del cliente, por la fecha en que se confirmaron.
- **Se revisa con la cuenta bloqueada** y después de vencer el pedido anterior, que también
  cuenta: dos confirmaciones a la vez no pasan el límite.
- **La hora que ve el cliente es la que vale:** el servidor la manda redondeada al minuto
  siguiente.

## Tareas

1. **Servidor:** `PedidoRepository`, `PedidoService.confirmaDesde`, `CarritoResponse`.
2. **Pantallas:** `carrito.page.*`, `confirmacion.page.*`, `ayuda.page.html`.

## Resultado

*29/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1197 del backend y 1289 del frontend, lint y build sin avisos. Sobre MySQL, con
  tres pedidos cancelados, el cuarto se rechaza; el carrito y la confirmación, en iPhone 15,
  320 y 1280 px y en los dos temas, sin faltas de axe ni desbordes.
- **La revisión de código y seguridad no encontró cómo saltarse el límite.** Corregido: el foco
  se perdía cuando el motivo reemplazaba al formulario (también con el correo sin verificar), y
  una prueba de HU-14 cancelaba 12 pedidos seguidos con el mismo cliente.
