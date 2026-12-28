# HU-30 — Ventas por Empleado y clientes nuevos

Historia: `docs/historias/HU-30.md` (RF-1 a RF-10). Decisión: `decisiones.md` →
«Reportes» (28/12/2026). Issue #169. Un solo PR:
`feature/hu-30-ventas-por-empleado`, `Closes #169`.

## Decisiones de diseño

- **«Ventas por Empleado» no se pagina:** es una fila por persona del personal.
- **Los nuevos se separan en Java:** la base da los clientes que ya habían comprado
  antes del período y el servicio marca al resto. Sirve igual en H2 y en MySQL.
- **Las cifras de los grupos van en su propia ruta,** como las de «Pedidos
  perdidos»: no cambian al pasar de página ni al filtrar.
- **`grupo` es `NUEVOS` o `RECURRENTES`;** otro valor, todos, como el canal.
- **El canal se respeta también en «Ventas por Empleado»,** como en «Pedidos
  perdidos»: así el archivo no contradice su encabezado.

## Tareas

1. **API de ventas por Empleado.** `ReportesRepository.porEmpleado` →
   `EmpleadoFila`; `ReportesService.empleados` → `List<VentasDeEmpleado>`;
   `GET /api/reportes/empleados`. Pruebas en `ReportesEmpleadosIntegracionTest`:
   cifras y orden (RF-2, RF-4), anuladas (RF-3), solo anuladas, estados que no
   son venta, consumidor final, filtros (RF-5), cuadre con el resumen, cuenta
   desactivada (RF-4) y acceso (RF-1).
2. **API de clientes nuevos.** `ReportesRepository.compraronAntes`,
   `ClienteQueCompra.nuevo`, el parámetro `grupo` y
   `GET /api/reportes/compradores/resumen` → `ResumenDeCompradores`. Pruebas en
   `ReportesCompradoresIntegracionTest` (RF-1, RF-6 a RF-8 y sus casos límite).
3. **Archivo** (RF-9). `ReporteCompleto` y `SeccionesDelReporte`. Pruebas en
   `ExportadorExcelTest`, `ExportadorPdfTest` y las de integración.
4. **Frontend.** Sección `empleados` (`ReportesEmpleados`), y las cifras, la marca
   y el filtro en `ReportesCompradores`. Pruebas en `reportes-listas.spec.ts`,
   `reportes.page.spec.ts`, `reportes.spec.ts` y `reportes.service.spec.ts`
   (RF-2 a RF-8, RF-10).
5. **Documentación:** `decisiones.md` y las notas en HU-18.

Solo lectura: sin bloqueos, transacciones de escritura ni dinero que cambie.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR», con seguridad: rutas nuevas
con datos de clientes y del personal.

## Resultado

*28/12/2026.* Implementada y probada a mano por Fabio. Suites completas:
1069 pruebas en el backend y 1172 en el frontend, con lint y build sin avisos.

| RF | Pruebas |
|---|---|
| RF-1 | `ReportesEmpleadosIntegracionTest`, `ReportesCompradoresIntegracionTest` |
| RF-2 a RF-5 | `ReportesEmpleadosIntegracionTest`, `reportes-listas.spec.ts`, `reportes.page.spec.ts` |
| RF-6 a RF-8 | `ReportesCompradoresIntegracionTest`, `reportes-listas.spec.ts`, `reportes.page.spec.ts`, `reportes.spec.ts` |
| RF-9 | `ExportadorExcelTest`, `ExportadorPdfTest`, `reportes.service.spec.ts` |
| RF-10 | `reportes-listas.spec.ts` |

- **MySQL 8.4 (Docker):** las consultas, el acceso por rol, el PDF y el Excel, con
  24 clientes, importes de siete cifras y ventas en el borde del período.
- **Interfaz:** celular claro, 320 px y escritorio oscuro, con nombres muy largos.
  axe, sin problemas; sin desborde ni errores en la consola.
- **Revisión de código, seguridad y lo que sobra, una ronda** (un subagente que
  solo lee): sin hallazgos de seguridad. Con un filtro puesto, los textos de lista
  vacía decían que no hubo ventas o clientes: ahora nombran el filtro, también en
  el archivo. Al cambiar de filtro con la lista vacía se dice «Cargando…». Los
  estilos repetidos pasaron a `_reporte.scss`.
- **Arreglo de paso:** en «Pedidos perdidos», cambiar el canal no volvía a pedir
  las cifras de arriba y quedaban las del anterior. Con prueba.
- **`ponytail-review` (subagente), después del merge:** nueve hallazgos, ninguno
  grave, corregidos en otro PR. De HU-30: el archivo decía que ningún cliente
  compró aunque fuera por el filtro, las cantidades salían sin separador de miles,
  y se quitó repetición de estilos y de «Reintentar». De antes, con el visto bueno
  de Fabio: ninguna sección ni hoja dice que no hubo nada si fue por un filtro, el
  mensaje de lista vacía espera a la respuesta, el contacto de «Clientes inactivos»
  tiene 44 px en el celular y un filtro nuevo ya no hay que sumarlo a mano.
