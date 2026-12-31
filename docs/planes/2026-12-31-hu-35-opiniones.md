# HU-35 — Opiniones de clientes

Historia: `docs/historias/HU-35.md` (RF-1 a RF-15). Decisión: `decisiones.md` →
«Opiniones». Un solo PR: `feature/hu-35-opiniones`.

## Decisiones de diseño

- **Una tabla `opinion`,** única por usuario y producto. No toca las que ya existen.
- **El permiso se calcula** de los pedidos en cada envío; no se guarda.
- **El detalle del producto trae solo el promedio y la cantidad;** la lista se pide aparte y
  por páginas.
- **Opinar es una pantalla,** `/opinar/:id`, a la que llegan el pedido y el producto.
- **Guardar y ocultar bloquean la opinión:** Hibernate escribe la fila entera, y sin el
  bloqueo un cambio del Cliente la volvería a mostrar.

## Tareas

1. **API.** `Opinion`, `OpinionRepository`, `OpinionService`, `OpinionesController`
   (`/api/opiniones`, solo Cliente), `GestionOpinionesController`
   (`/api/gestion/opiniones`), la lista pública en `ProductosController`, el resumen en
   `ProductoDetalleResponse` y el aviso en `PendientesService`. Pruebas en
   `OpinionesIntegracionTest`.
2. **Tienda.** `Estrellas` (`shared/`), la sección del detalle, `/opinar/:id`, los enlaces
   del pedido y los datos para buscadores. Pruebas en sus `spec`.
3. **Gestión.** `/opiniones` y el aviso del panel. Pruebas en sus `spec`.
4. **Documentación:** `decisiones.md`, `CLAUDE.md`, `DESIGN.md`, `/ayuda` y la nota en
   HU-10.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR». Hay rutas nuevas y datos de personas a
la vista: seguridad.

## Resultado

*31/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1250 del backend y 1375 del frontend, lint y build sin avisos. Sobre MySQL,
  con una base creada por la versión anterior; a 320, 390 y 1280 px y en los dos temas, sin
  desborde ni faltas de axe.
- **La revisión de código encontró seis, corregidas:** en la gestión, guardar una respuesta
  podía cerrar otra, «Siguiente» salteaba opiniones después de responder, y cambiar de filtro
  o de página perdía una respuesta a medias; al opinar, se perdía lo escrito mientras
  guardaba; la lista pública podía quedar vacía y sin botones; y con una sola variante a la
  venta no decía cuál se había comprado.
- **Seguridad:** solo opina el Cliente sobre lo que recibió y solo modera el Administrador,
  con prueba de los demás roles; la lista pública no trae datos de la cuenta. Sin hallazgos.
- **`ponytail-review`:** nada para quitar.
