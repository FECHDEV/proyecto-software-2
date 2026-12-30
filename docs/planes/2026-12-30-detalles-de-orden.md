# Detalles de orden (HU-09, HU-14 y HU-18)

Requisitos: HU-09 RF-27, HU-14 RF-15 y HU-18 RF-28. Issue #199. Un solo PR:
`feature/detalles-de-orden`. Sin cambios en el backend.

## Decisiones de diseño

- **La búsqueda se decide por lo que es tienda** (inicio, productos y ayuda) y no por una
  lista de módulos: una pantalla nueva del personal queda sin ella sin tocar nada.
- **Plegar es de la tabla compartida** (`plegar`), y la usan solo las de fecha y hora; la
  semana son siete filas y se lee mejor completa.

## Tareas

1. **Encabezado:** `app.component.*`.
2. **Reportes:** `reportes-resumen.*`, `tabla-de-ventas.*`.

## Resultado

*30/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1304 del frontend, lint y build sin avisos; el backend no cambia. Sobre MySQL,
  a 320, 390, 640, 700 y 1280 px y en los dos temas, sin desborde ni faltas de axe.
- **La revisión de código encontró cuatro puntos leves, corregidos:** al recargar una pantalla
  del personal la búsqueda aparecía un instante, el botón de plegar decía su estado dos veces,
  y HU-09 y HU-14 tenían textos viejos.
