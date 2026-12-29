# HU-33 — Datos de la tienda, contacto y ayuda

Historia: `docs/historias/HU-33.md` (RF-1 a RF-11). Decisión: `decisiones.md` → «Datos
de la tienda». Un solo PR: `feature/hu-33-datos-de-la-tienda`.

## Decisiones de diseño

- **Una fila única:** `DatosTienda` lleva siempre el id 1, puesto por el código y no por
  la base. Es la excepción a los ids autoincrementales: así no puede haber dos.
- **`GET /api/tienda` es público y `PUT /api/gestion/tienda`, del Administrador,** bajo la
  regla que ya protege `/api/gestion/**`.
- **Se leen de la base en cada pedido y en cada correo:** es una lectura por clave, y así
  un cambio rige en el momento.
- **El `.env` pierde las dos variables,** sin copiarlas a la base: el panel avisa si faltan.
- **El pie va en el marco de la aplicación** y pide los datos una sola vez por visita.

## Tareas

1. **API.** `DatosTienda`, `DatosTiendaRepository`, `DatosTiendaService` (`ver`,
   `guardar`), `TiendaController`; `PedidoService` y
   `NotificadorCorreoSmtp` leen de ahí. Pruebas en `DatosTiendaIntegracionTest` (RF-1 a
   RF-3), `PedidoIntegracionTest`, `NotificadorCorreoSmtpTest` y
   `CatalogoIntegracionTest` (RF-11).
2. **Pantalla del Administrador** `/datos-de-la-tienda` y el aviso del panel. Pruebas en
   `datos-tienda.page.spec.ts` y `panel.page.spec.ts` (RF-1, RF-2, RF-4, RF-5).
3. **Pie, ayuda y pedido.** `PieDePagina`, `AyudaPage` y el enlace en `PedidoPage`. Pruebas
   en sus `spec` y en `app.component.spec.ts` (RF-6 a RF-10).
4. **Documentación:** `decisiones.md`, `README.md`, `.env.example`, `CLAUDE.md`,
   `PRODUCT.md` y la nota en HU-12.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR». Hay una ruta pública nueva y un
dato que termina en un enlace: seguridad.

## Resultado

*29/12/2026.* Implementada; falta la prueba manual de Fabio. Suites completas: 1192
pruebas en el backend y 1268 en el frontend, con lint y build sin avisos. RF-1 a RF-11
con prueba, salvo que el pie no se imprime (RF-6), comprobado en el navegador. Probado en
MySQL sobre una base de la versión anterior y en el navegador (escritorio, celular y
320 px, en los dos temas), con axe sin faltas.

Cambios de las revisiones (código, seguridad y `ponytail-review`):

- Dos primeros guardados a la vez daban un error 500: el segundo se guarda encima.
- La ayuda decía mal desde cuándo corre el plazo de devolución de un envío y no aclaraba
  que hace falta una cuenta para usar el carrito.
- El WhatsApp pegado desde una página (con espacio duro) se rechazaba.
- Mientras se guarda, los campos no se editan: se perdía lo escrito en ese momento.

Se dejó `GET /api/pedidos/retiro`, aunque repite parte de `GET /api/tienda`: así la
confirmación del pedido muestra la dirección de ese momento, y no la del comienzo de la
visita.
