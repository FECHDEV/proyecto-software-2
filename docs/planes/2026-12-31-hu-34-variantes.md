# HU-34 — Variantes de un producto

Historia: `docs/historias/HU-34.md` (RF-1 a RF-14). Decisión: `decisiones.md` →
«Variantes». Un solo PR: `feature/hu-34-variantes`.

## Decisiones de diseño

- **Tres columnas nulas en `producto`:** `id_grupo`, `variante` y `orden_variante`. Una
  base ya cargada las recibe vacías, sin arreglo al arrancar.
- **El grupo se guarda entero** (`PUT` con la lista en orden): el orden es la posición, y
  no hacen falta operaciones de agregar, quitar y mover.
- **La variante nueva nace en el grupo:** `ProductoRequest` lleva `idGrupo` y `valor`, solo
  al crear. Con dos llamadas, un fallo entre medio la dejaría suelta.
- **El catálogo, la portada y «Más de…» usan la misma consulta liviana** (`candidatos`) y
  la misma agrupación; `vitrina` desaparece.
- **Los errores del grupo son de campo** (`variantes[2].valor`), para marcar la fila.
- **Al cambiar de variante se conserva la anterior en pantalla** hasta que llega la nueva,
  sin dejar agregar al carrito mientras tanto.

## Tareas

1. **Grupo.** `GrupoVariantes`, `GrupoVariantesRepository`, `VariantesService`
   (`obtener`, `crear`, `editar`, `separar`, `sumar`), `GestionVariantesController`
   (`/api/gestion/variantes`), `Producto.ponerEnGrupo` y `sacarDelGrupo`. Pruebas en
   `VariantesIntegracionTest` (RF-1 a RF-6, y la venta simultánea).
2. **Catálogo.** `ProductoRepository.candidatos`, `TarjetasPorGrupo`, `CatalogoService`,
   `ProductoTarjetaResponse`, `ProductoDetalleResponse.variantes`. Pruebas en
   `TarjetasPorGrupoTest` y `VariantesIntegracionTest` (RF-8 a RF-13).
3. **Pantalla del grupo** `/variantes/:id`, la sección en `ProductoPage` y la variante
   nueva (`/productos/nuevo?como=N`). Pruebas en sus `spec` (RF-1 a RF-7).
4. **Tienda.** La tarjeta, el selector del detalle y el desplazamiento. Pruebas en sus
   `spec` (RF-8, RF-10, RF-13, RF-14).
5. **Documentación:** `decisiones.md`, `CLAUDE.md`, `DESIGN.md` y las notas en HU-07 y
   HU-10.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR». Hay rutas nuevas de la gestión:
seguridad.

## Resultado

*31/12/2026.* Hecho. Falta la prueba manual de Fabio.

- **Pruebas:** 1237 del backend y 1341 del frontend, lint y build sin avisos. Sobre MySQL,
  con una base cargada por la versión anterior; a 320, 390 y 1280 px y en los dos temas,
  sin desborde ni faltas de axe.
- **El navegador mostró dos fallas, corregidas:** «Grupo guardado.» desaparecía al llegar la
  lectura del grupo recién creado, y en el celular los valores se corrían de lugar si la otra
  variante tenía menos fotos.
- **La revisión de código encontró seis, corregidas:** «Agregar variante» copiaba los datos
  de antes de guardar, y arrastraba los avisos anteriores; con variantes de categorías
  distintas, «Más de…» contaba de menos y una categoría podía faltar en la portada; al sumar
  productos, la búsqueda podía decir que no quedaban; y el carrusel no volvía a medirse.
- **Seguridad:** las rutas nuevas son solo del Administrador, con prueba de los demás roles,
  y las consultas van con parámetros. Sin hallazgos.
- **`ponytail-review`:** nada para quitar.
