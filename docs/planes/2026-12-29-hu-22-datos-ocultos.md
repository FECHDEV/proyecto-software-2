# Quitar los datos ocultos de las fotos (HU-22)

Requisitos: HU-22 RF-13 y RF-14. Issue #189. Un solo PR: `feature/hu-22-datos-ocultos`.

## Decisiones de diseño

- **Bloque por bloque y sin volver a comprimir:** la imagen queda idéntica. Se guarda la lista
  de lo que queda, no de lo que se va: un bloque desconocido se descarta.
- **La orientación se escribe de nuevo,** sola, en un EXIF mínimo: sin ella, una foto en
  vertical se vería acostada.
- **Las ya guardadas se limpian en el hilo del arranque** que ya achicaba las faltantes, con
  el mismo nombre: las direcciones no cambian.

## Tareas

1. **Limpiar:** `DatosOcultos`, `ProductoService`, `CategoriaService`, `CatalogoDemo`.
2. **Las que ya están:** `FotosPorLimpiar`, `AlmacenImagenes.reemplazar`, `VersionesAlArrancar`.

## Resultado

*29/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1213 del backend. Sobre MySQL y en Chromium, seis fotos (JPEG, PNG y WebP;
  giradas, en CMYK y con puntos de reinicio) se ven igual antes y después, píxel por píxel, y
  ninguna conserva datos. Una guardada antes quedó limpia al reiniciar, con el mismo nombre.
- **La revisión encontró cuatro puntos, corregidos:** un PNG girado quedaba acostado (sus
  versiones ya salían así desde HU-22), un JPEG con relleno entre los puntos de reinicio se
  rechazaba, un producto ilegible cortaba el recorrido y sobrevivía la miniatura del encabezado.
