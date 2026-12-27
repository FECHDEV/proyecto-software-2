# HU-27 — Cierre de caja

Historia: `docs/historias/HU-27.md` (RF-1 a RF-17). Decisión: `decisiones.md` →
«Cierre de caja» (27/12/2026). Issue #161. Un solo PR:
`feature/hu-27-cierre-de-caja`, `Closes #161`.

## Decisiones de diseño

- **Dos tablas nuevas,** `caja` y `movimiento_caja`. Todo lo que mueve efectivo
  deja un movimiento (`VENTA`, `ANULACION`, `DEVOLUCION`, `INGRESO`, `RETIRO`)
  con monto positivo; el signo lo da el tipo. **Motivo:** lo esperado es una
  sola suma, y `pedido` y `devolucion` no cambian.
- **Lo esperado se guarda al cerrar;** mientras está abierta se calcula.
- **El servidor oculta lo esperado,** no la pantalla: al Empleado con la caja
  abierta le llegan nulos (RF-9).
- **`idCaja` nulo = «No salió de una caja».** La pantalla obliga a elegir; con
  transferencia se ignora.

## Tareas

1. **Entidades y servicio.** `Caja` (`abrir`, `anotar`, `esperado`, `cerrar`,
   `esDe(LocalDate)`), `MovimientoCaja`, `TipoMovimientoCaja`; `CajaRepository`;
   `CajaService`. Pruebas: `CajaTest` (RF-8, RF-10).
2. **API** (`CajaController`, `/api/cajas`): `GET /mia`, `GET /abiertas`
   (Administrador), `GET` (lista), `GET /{id}`, `POST` (abrir),
   `POST /{id}/movimientos`, `POST /{id}/cierre`. Errores: `CAJA_YA_ABIERTA`,
   `CAJA_SIN_ABRIR`, `CAJA_SIN_CERRAR`, `CAJA_CERRADA`, `CAJA_NO_DISPONIBLE`,
   `CAJA_NO_COINCIDE` (409) y `CAJA_NO_ENCONTRADA` (404). Pruebas en
   `CajaIntegracionTest` (RF-1 a RF-16).
3. **Venta, anulación y devoluciones.** `VentaTiendaService.registrar` y
   `anular`, `DespachoService.devolver` y `devolverProductos`; `idCaja` en sus
   peticiones. Las pruebas de HU-23 a HU-26 que venden en efectivo abren caja.
4. **Frontend, caja.** `CajasService`, `/caja` (la propia y la lista) y
   `/caja/:id` (RF-1, RF-2, RF-5, RF-9 a RF-17).
5. **Frontend, resto.** «Nueva venta» (RF-3) y la elección de caja al anular y
   en los dos diálogos de devolución (RF-6, RF-7).
6. **Extremo a extremo y documentación:** abrir la caja antes de vender;
   HU-23, HU-25, HU-26, `CLAUDE.md` y `decisiones.md`.

### Lo delicado: bloqueos

Con READ_COMMITTED, la caja se bloquea **después del pedido y antes de los
productos**, siempre:

- vender: comprador (clave foránea) → pedido nuevo → caja → productos;
- anular y devolver: (cliente) → pedido → caja → productos;
- anotar y cerrar: solo la caja;
- abrir: la cuenta de quien abre, y ahí se mira si ya tiene una abierta.

Vender y cerrar se esperan en la caja: la venta entra antes del cierre o no
encuentra caja. Nadie toma un producto y después espera una caja.

## Revisiones

Las de `docs/flujo-sdd.md` → «Revisión antes del PR» para una historia con
pantallas y dinero.

## Resultado

*27/12/2026.* Los 17 RF hechos; prueba manual confirmada por Fabio.

- **Suites:** 1016 pruebas del backend y 1096 del frontend en verde; lint y
  build sin avisos. El backend se hizo con la prueba primero; las pantallas,
  con las pruebas después.
- **MySQL 8.4:** las tablas nuevas se crean solas sobre una base de `main`, y
  una venta de antes se anula igual. Vender y cerrar a la vez terminaba en un
  interbloqueo que H2 no muestra; se arregló bloqueando la caja por su clave.
  Después, sin ninguno: seis carreras de ocho ventas contra un cierre, y seis
  devoluciones contra seis ventas al mismo cliente.
- **Navegador:** `venta` y `celular` de extremo a extremo en verde contra esta
  tienda, con axe; capturas en escritorio y celular, y axe en modo claro.
- **`/code-review` (una ronda):** cinco hallazgos corregidos. Los que más
  importaban: si la caja elegida se cierra mientras tanto, se elige otra sin
  perder lo cargado; y sin respuesta del servidor no se invita a repetir un
  retiro, que quedaría anotado dos veces.
- **`/security-review`:** sin nada grave. Baja, sin corregir porque sería una
  regla nueva: probando cierres sin nota, uno por uno, un Empleado puede
  adivinar lo esperado; los intentos fallidos no dejan rastro.
- **`ponytail-review`:** se quitó repetición de textos, topes y estilos. Quedó
  quién hizo cada movimiento, aunque no se muestra: es el rastro.
- **De paso:** en los diálogos de devolución, el campo se encogía al aparecer
  su error.
