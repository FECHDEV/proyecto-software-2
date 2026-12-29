# Mejoras de uso (HU-09, HU-11 y HU-14)

Requisitos: HU-14 RF-14, HU-09 RF-26 y HU-11 RF-16. Issue #185. Un solo PR:
`feature/hu-14-mejoras-de-uso`.

## Decisiones de diseño

- **Las líneas de la página de pedidos se leen en una consulta** y no una por pedido
  (`PedidoRepository.lineasDe`); las fotos, por lotes, como en la gestión.
- **`GET /api/panel/pendientes`** cuenta en el servidor según el rol de la base; lo que no le
  toca a quien pregunta viene nulo. El Cliente recibe 403.
- **Cada cantidad coincide con la lista a la que lleva:** mismos estados y mismos filtros.
- **El motivo viaja en `?aviso=`,** como los avisos que ya tenía el inicio de sesión: solo
  una clave conocida muestra texto.

## Tareas

1. **«Mis pedidos»:** `PedidoResumenResponse`, `PedidoRepository`, `mis-pedidos.page.*`.
2. **Panel:** `PanelController`, `PendientesService`, `panel.service.ts`, `panel.page.*`.
3. **Visitante:** `agregar-al-carrito.ts`, `inicio-sesion.page.*`, `registro.page.*`.

## Resultado

*29/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1195 del backend y 1285 del frontend, lint y build sin avisos. Sobre MySQL, en
  iPhone 15, 320 y 1280 px y en los dos temas, sin faltas de axe; cada cantidad del panel,
  igual a las filas de su lista.
- **La revisión de código y seguridad encontró dos puntos menores, corregidos:** el aviso al
  visitante se perdía al recargar o volver atrás, y ninguna prueba comprobaba que el nombre
  es el del momento de confirmar.
