# Detalles visuales (HU-09, HU-17 y HU-32)

Requisitos: HU-09 RF-28, HU-17 RF-14 y HU-32 RF-29. Issue #201. Un solo PR:
`feature/detalles-visuales`. Sin cambios en el backend.

## Decisiones de diseño

- **Controles en un solo lugar** (`styles.scss`): casillas, radios y listas desplegables,
  con `:root` para ganarle a los estilos de campo de cada componente. Con los colores
  forzados del sistema vuelven los nativos.
- **La costura de las etiquetas** pasa a `styles/_etiqueta.scss`, paralela al corte.
- **La marca se reserva por lista** (`aTarjetas`): la tarjeta sola no sabe si otra tiene.

## Tareas

1. **Compartido:** `styles.scss`, `_tokens.scss`, `_etiqueta.scss`, `_cuenta.scss`, `_lista.scss`.
2. **Tienda:** portada, catálogo, tarjeta, detalle, carrito, pedido y cuenta.
3. **Personal:** ficha del pedido, Nueva venta, Registrar compra, Inventario, Stock, Producto y Reportes.

## Resultado

*31/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1305 del frontend, lint y build sin avisos; el backend no cambia. Sobre MySQL,
  a 320, 390 y 1280 px y en los dos temas, sin desborde ni faltas de axe.
- **La revisión de código encontró tres puntos, corregidos:** la cantidad con error de «Nueva
  venta» perdía el borde rojo, con colores forzados el dibujo podía tapar la marca nativa, y
  HU-09 tenía un texto viejo.
- **Cuatro hojas de estilo pasaban los 6 kB:** se unieron reglas repetidas.
