# Decisiones de implementación

Las decisiones técnicas que ya están tomadas, con su motivo, para no
reabrirlas. Las generales vienen de la plantilla del equipo (y esta, de un
proyecto anterior con el mismo stack); las del negocio de la tienda se suman
en «Decisiones del proyecto», con fecha, a medida que se toman.

**Antes de resolver una ambigüedad, buscar acá.** Empezar por el índice y leer
solo las secciones que tocan la tarea. Al agregar una decisión, sumarla al
índice.

---

## Índice

- **[Transversales](#transversales)**: [Spring Boot 4.2](#spring-boot-42) · [Variables de entorno con prefijo propio](#variables-de-entorno-con-prefijo-propio) · [Despliegue con Docker y un solo origen](#despliegue-con-docker-y-un-solo-origen) · [Base de datos: sin migraciones](#base-de-datos-sin-migraciones) · [Pago: interfaz propia con dos implementaciones](#pago-interfaz-propia-con-dos-implementaciones) · [Imágenes subidas](#imágenes-subidas) · [Buscadores y enlaces compartidos](#buscadores-y-enlaces-compartidos) · [Fuentes servidas por la tienda](#fuentes-servidas-por-la-tienda) · [Dependencias al día con Dependabot](#dependencias-al-día-con-dependabot) · [Salud de la API](#salud-de-la-api) · [Respaldos](#respaldos) · [Servidor](#servidor) · [Cobertura de las pruebas](#cobertura-de-las-pruebas)
- **[Seguridad](#seguridad)**: [`Usuario` es una sola clase con `rol` enumerado](#usuario-es-una-sola-clase-con-rol-enumerado) · [Autenticación por JWT stateless](#autenticación-por-jwt-stateless) · [Contraseñas con BCrypt](#contraseñas-con-bcrypt) · [Administrador inicial al arrancar](#administrador-inicial-al-arrancar) · [Registro](#registro) · [Inicio de sesión](#inicio-de-sesión) · [Recuperación de contraseña](#recuperación-de-contraseña) · [Verificación del correo](#verificación-del-correo) · [Datos personales](#datos-personales) · [Gestión de usuarios](#gestión-de-usuarios) · [Política de contenido](#política-de-contenido)
- **[Notificaciones](#notificaciones)**: [Envío de correo detrás de `NotificadorCorreo`](#envío-de-correo-detrás-de-notificadorcorreo) · [Gmail por SMTP, sin servidor de correo propio](#gmail-por-smtp-sin-servidor-de-correo-propio) · [Correos del pedido](#correos-del-pedido)
- **[Sistema de diseño (frontend)](#sistema-de-diseño-frontend)**: [La aplicación es un producto, no un trabajo académico](#la-aplicación-es-un-producto-no-un-trabajo-académico) · [Lo visual vive en `DESIGN.md`](#lo-visual-vive-en-designmd) · [Decisiones técnicas del frontend](#decisiones-técnicas-del-frontend) · [ESLint](#eslint)
- **[Decisiones del proyecto](#decisiones-del-proyecto)**: [Tienda propia, no marketplace](#tienda-propia-no-marketplace) · [Roles de la tienda](#roles-de-la-tienda) · [Pago con Libélula, sin facturación SIAT](#pago-con-libélula-sin-facturación-siat) · [Rediseño del frontend dentro del flujo](#rediseño-del-frontend-dentro-del-flujo) · [Rubro: ferretería, con vista 3D](#rubro-ferretería-con-vista-3d) · [Visor 3D y modelos](#visor-3d-y-modelos) · [Categorías del catálogo](#categorías-del-catálogo) · [Productos](#productos) · [Inventario](#inventario) · [Catálogo público](#catálogo-público) · [Detalle del producto](#detalle-del-producto) · [Carrito](#carrito) · [Pedidos](#pedidos) · [Pagos](#pagos) · [Reportes](#reportes) · [Exportar reportes](#exportar-reportes) · [Catálogo de demostración](#catálogo-de-demostración) · [Fotos achicadas](#fotos-achicadas) · [Venta en tienda](#venta-en-tienda) · [Descuentos](#descuentos) · [Devolución del dinero](#devolución-del-dinero) · [Devolución de productos](#devolución-de-productos) · [Cierre de caja](#cierre-de-caja) · [Listo para retirar y código de retiro](#listo-para-retirar-y-código-de-retiro) · [Volver a comprar](#volver-a-comprar) · [Envío a domicilio](#envío-a-domicilio) · [Proveedores y compras](#proveedores-y-compras) · [Datos de la tienda](#datos-de-la-tienda) · [Variantes](#variantes) · [Opiniones](#opiniones)

---

## Transversales

### Spring Boot 4.2

*24/12/2026:* el parche exacto está en `backend/pom.xml`
(hoy, 4.2.1); acá, en `CLAUDE.md` y en el README va solo la línea 4.2 (antes, 4.1).

`start.spring.io` ya no ofrece la línea 3.x. Algunos starters cambiaron de
nombre (`spring-boot-starter-webmvc` en lugar de `-web`; los de prueba están
divididos por módulo), y la mayoría de las referencias externas están escritas
para 3.x: tenerlo en cuenta al buscar ejemplos.

### Variables de entorno con prefijo propio

Todas las variables de la aplicación llevan el prefijo del proyecto
(`TIENDA_`).

**Motivo:** la máquina de desarrollo tenía `DB_USER`, `DB_PASSWORD` y `DB_URL`
de otro proyecto a nivel de sistema. Como las variables de entorno le ganan a
los valores por defecto de `application.properties`, con nombres genéricos la
aplicación se conectaba a la base equivocada sin avisar.

### Despliegue con Docker y un solo origen

`docker-compose.yml` levanta tres servicios: `base` (MySQL 8.4), `backend` (la
API) y `frontend` (nginx con el Angular compilado). nginx reenvía `/api` a la
API, así el navegador ve un solo origen: no hace falta CORS y el token viaja
igual que en desarrollo, donde lo hace `proxy.conf.json`. Los secretos van en
un `.env` que no se versiona (`.env.example` dice cuáles son).

- **Lo que se publica:** en la PC, solo `frontend` (puerto 80). La base y la
  API quedan en la red interna.
- **En la nube se suma Caddy:** `docker-compose.nube.yml` lo agrega como el
  único que publica puertos (80 y 443), pide el certificado HTTPS a Let's
  Encrypt y entrega `https://DOMINIO` a `frontend`. El dominio puede ser uno de
  sslip.io armado con la IP del servidor. La instalación la hace
  `scripts/instalar-servidor.sh`.
- **Perfil `prod`** (`application-prod.properties`): sin el SQL en los
  registros y con `server.forward-headers-strategy=native`, para que el límite
  de intentos vea la IP real del cliente y no la del proxy.
- **Los datos en volúmenes:** la base, las imágenes subidas y, en la nube, los
  certificados de Caddy. Sobreviven a rehacer las imágenes.
- **La imagen de la API no corre las pruebas:** corren en desarrollo, antes de
  cada PR y en GitHub Actions. La API corre sin privilegios de root.

*28/10/2026.* **Límites de memoria por contenedor** (`mem_limit`), para que
la tienda entre holgada en un servidor de 2 GB con la swap de
`instalar-servidor.sh`. Medido con `docker stats` en la PC, con 23 productos
y uso del Cliente y del Administrador: la API 413 MB en reposo y 546 MB
bajo uso; MySQL 442 MB, casi sin cambios; nginx 10 MB.

- **MySQL, 512 MB,** con `--performance-schema=OFF`: es diagnóstico que no se
  usa y ocupaba unos 200 MB. `innodb_buffer_pool_size` queda en sus 128 MB:
  la base de la tienda es más chica.
- **La API, 1 GB,** con `-XX:MaxRAMPercentage=70`: el montón se calcula sobre
  el límite y no sobre la RAM del servidor, y deja lugar para achicar una foto
  de 40 megapíxeles (unos 160 MB, el doble si hay que girarla). Con
  `-XX:+ExitOnOutOfMemoryError`, sin memoria el proceso termina y
  `restart: unless-stopped` lo levanta, en vez de quedar a medias.
- **nginx, 32 MB; Caddy, 128 MB.** En total, unos 1,7 GB.
- *Descartado:* hilos virtuales (con este tráfico no se notan, y en Java 21
  un hilo virtual dentro de un `synchronized` bloquea su hilo de plataforma),
  cambiar el grupo de conexiones de Hikari (10 alcanzan) y gzip en nginx (en
  el servidor público ya comprime Caddy).

*04/11/2026.* **Registros con tope:** cada contenedor guarda hasta 3 archivos
de 10 MB (`x-registros` en `docker-compose.yml`, y Caddy en
`docker-compose.nube.yml`), y Docker borra los más viejos. Sin tope, el
`json-file` de Docker crece sin fin y, con el tiempo, llena el disco del
servidor. Son 30 MB por contenedor, unos 120 MB en total. Se aplica al
recrear los contenedores (`docker compose up -d` lo hace solo).

### Base de datos: sin migraciones

El esquema lo genera Hibernate (`ddl-auto=update`), sin Flyway ni Liquibase.
IDs `Long` autoincrementales, no UUID. Las pruebas del backend corren sobre H2
en modo MySQL (perfil `test`), sin Testcontainers.

*21/10/2026 (HU-17).* **El estado del pedido es `varchar`, no `enum`.**
Hibernate creaba `pedido.estado` como `enum(...)` de MySQL, y `ddl-auto=update`
no cambia una columna que ya existe: un estado nuevo («Entregado») fallaba en
MySQL y pasaba en H2. Se mapea con `@JdbcTypeCode(SqlTypes.VARCHAR)` y, al
arrancar, `EstadoPedidoAlArrancar` (desde HU-23, `PedidoAlArrancar`) pasa la columna a `varchar(15)` solo si en
MySQL sigue siendo `enum`. Es un cambio de tipo puntual, no una migración: si
hiciera falta otro, se vuelve a decidir acá. En una base nueva Hibernate crea
además un `check` con los estados de ahora, que `ddl-auto=update` tampoco
cambia: un estado nuevo vuelve a pedir esta decisión. *29/12/2026 (HU-32):* vale
también para `movimiento_stock.tipo` y `movimiento_caja.tipo`; `PedidoAlArrancar`
les quita el `check` viejo. **Un valor nuevo en un enum guardado se prueba en MySQL
sobre una base de la versión anterior, usándolo:** que arranque no alcanza, y H2 no
lo muestra.

### Pago: interfaz propia con dos implementaciones

`IPago` (`service/pago/`) tiene un **simulador local**, que se usa por defecto
en desarrollo y pruebas, y un **adaptador del proveedor real**, por defecto en
Docker desde el 23/10/2026 (ver «Pagos»)
(`AdaptadorLibelula`, desde HU-13; ver «Pagos»). Se elige con `tienda.pago.proveedor`
(`simulador` | el nombre del proveedor), y las credenciales del adaptador van
en variables `TIENDA_PAGO_*` del `.env`.

- El circuito es el de un pago por QR: **crear el cobro** (la deuda, con su QR)
  y **consultar su resultado**. El aviso del proveedor (callback) termina en la
  misma consulta.
- **El pago se confirma consultando al sistema de pago,** nunca por lo que
  muestre o diga el cliente.
- **El nombre del proveedor aparece solo en su adaptador y en su
  configuración;** nunca en entidades, servicios, controladores ni en la API.
- **Un vencimiento, si lo hay, lo controla el sistema,** no el proveedor.
- **El manual del proveedor no se versiona** (`referencias/` está en
  `.gitignore`): el repositorio puede ser público.

### Imágenes subidas

`AlmacenImagenes` guarda imágenes en una carpeta del servidor, configurable con
`TIENDA_IMAGENES_DIRECTORIO` (un volumen en Docker).

- El backend comprueba que sea JPG, PNG o WebP **por su contenido** (los
  primeros bytes, `FormatoImagen`), no por la extensión ni por el tipo que
  declara el navegador, y que no pase de 2 MB.
- **El nombre del archivo lo genera el sistema;** el que trae la persona se
  descarta. La tabla guarda solo ese nombre, y ninguna ruta se arma con lo que
  manda el cliente.
- Se sirve desde el backend, por el registro al que pertenece.
- *22/10/2026 (HU-15).* La misma carpeta guarda los modelos 3D (`.glb`), con
  las mismas reglas de nombres. Multipart deja pasar hasta 3 MB, el límite de
  un modelo; los 2 MB de una imagen los controla el servicio.
- *28/10/2026 (caché).* **Las fotos de un producto se guardan un año en el
  navegador** (`public, immutable`), como los modelos: el nombre es nuevo con
  cada subida y nunca se reutiliza. Antes salían con el `no-store` que pone
  Spring Security y se bajaban en cada visita. **La imagen de una categoría**
  conserva su dirección al reemplazarse: va con `no-cache` y el nombre del
  archivo como `ETag`, y con el mismo responde 304 sin cuerpo.
- *28/10/2026 (HU-22).* **Cada foto de producto tiene dos versiones** en la
  misma carpeta, `<uuid>-400.jpg` y `<uuid>-1200.jpg` (detalle en «Fotos
  achicadas»). Se piden con `?ancho=400` o `?ancho=1200` en la dirección de la
  foto, con un año de caché; si la versión todavía no está, va el original
  **sin caché**, para que el navegador no lo guarde en su lugar. Se escriben
  a un temporal y se mueven de una vez, y se borran con la foto.

**Motivo:** una URL externa haría depender la imagen de un sitio ajeno, que
además vería cada visita; guardarla en la base agranda la base y sus respaldos.

### Fuentes servidas por la tienda

*28/10/2026 (`docs/planes/2026-10-28-visibilidad-y-eficiencia.md`).* Barlow,
Barlow Condensed y JetBrains Mono van en `frontend/public/fuentes`, en
`woff2` y en dos partes, como las servía Google: la latina (el español entra
entero; 7 archivos, 166 kB, porque JetBrains Mono es variable y un archivo
cubre sus dos pesos) y la latina extendida (7 más, 99 kB), con letras como
«ĩ» o «ỹ» del guaraní. Cada parte lleva su `unicode-range`: el navegador baja
la extendida solo si la página tiene alguna de esas letras. Las declara
`styles/_fuentes.scss`; `index.html` precarga Barlow 400 y Barlow Condensed
800. El nombre lleva la versión de la fuente
(`barlow-400-v13.woff2`), así que nginx los guarda un año. Las licencias SIL
Open Font van junto a los archivos.

**Motivo:** con Google Fonts la página esperaba dos conexiones a otros
dominios antes de mostrar el texto, y Google veía cada visita. Con las mismas
fuentes, las pantallas quedan iguales (comparadas píxel a píxel).

### Buscadores y enlaces compartidos

*28/10/2026 (`docs/planes/2026-10-28-visibilidad-y-eficiencia.md`).*

- **La demo no aparece en Google:** `nube/Caddyfile` manda
  `X-Robots-Tag: noindex`. Con un dominio propio se quita esa línea.
- **`robots.txt` deja recorrer la tienda,** salvo `/api/`, lo privado del
  cliente (carrito, confirmar pedido, sus pedidos y sus datos) y los enlaces
  de los correos, que llevan un token de un solo uso. No lista el
  panel: el archivo es público y solo diría dónde está.
- **La tarjeta de un enlace compartido** (WhatsApp, Facebook, Telegram, X)
  sale de las etiquetas Open Graph fijas de `index.html`, con
  `public/compartir.jpg` (1200×630). Esos bots no ejecutan JavaScript: **todo
  enlace muestra la misma tarjeta**, también el de un producto. Una tarjeta
  por producto necesita SSR.
- **`og:image` lleva la dirección completa:** nginx la completa
  (`sub_filter`) con `TIENDA_SITIO_URL`, que la imagen de nginx pone al
  arrancar (`envsubst` sobre la plantilla). Nunca con el `Host` de la
  petición, que lo manda el cliente.
- **La descripción para los buscadores** la pone `TituloYDescripcion` (la
  `TitleStrategy` de la aplicación) desde `data.descripcion` de la ruta, o la
  general de `core/marca.ts`; el detalle pone la del producto, en una línea y
  hasta 155 caracteres.

**Motivo:** `noindex` y no `Disallow: /`. Con `Disallow`, Google puede listar
la dirección igual (sin texto) y los bots de vista previa que respetan
`robots.txt` dejan de armar la tarjeta. Va en Caddy y no en `index.html`
para que valga solo en el servidor público y se quite en una línea.

*07/11/2026 (`docs/planes/2026-11-07-seo.md`).*

- **Mapa del sitio:** `GET /api/sitemap.xml`, abierto, con la portada, el
  catálogo y cada producto que el catálogo muestra (también agotado), según
  `CatalogoService`. nginx lo sirve en `/sitemap.xml` y `robots.txt` lo
  anuncia, con la dirección completa que nginx pone igual que en `og:image`.
  Las direcciones salen de `TIENDA_SITIO_URL` (la de los correos), nunca del
  `Host`. Sin fechas: la del alta no dice cuándo cambió el producto.
- **Dirección canónica** en cada página que se indexa: el origen público y el
  camino, sin la consulta, para que los filtros y las páginas del catálogo no
  cuenten como otras páginas (el mapa ya lleva cada producto). El origen sale
  de `og:image`, que nginx completa con `TIENDA_SITIO_URL`; sin él (`ng
  serve`), el de la página.
- **`noindex`, y sin canónica,** en «Página no encontrada» (`data.indexar:
  false`) y en el producto que no existe: responden 200 porque las arma el
  navegador.
- **Datos estructurados del producto** (schema.org `Product` con su `Offer`
  en BOB y si hay stock), en JSON-LD que pone el detalle y saca la
  navegación. Google los lee aunque los ponga JavaScript; la política de
  contenido no los bloquea porque no se ejecutan. `robots.txt` deja recorrer
  las fotos de los productos (`Allow: /api/productos/*/imagenes/`), que los
  datos anuncian.
- **Sin SSR por ahora:** es lo único que daría una tarjeta por producto y
  páginas legibles para los buscadores que no ejecutan JavaScript, pero
  cambia el despliegue (un servidor de Node en lugar de nginx con archivos).

**Motivo:** que Google encuentre cada producto sin seguir enlaces, no
indexe las variantes de una misma página ni las que no existen, y pueda
mostrar el precio y el stock en el resultado, sin cambiar el despliegue.

### Dependencias al día con Dependabot

*24/12/2026, Fabio:* **Dependabot se desactiva** y se borra
`.github/dependabot.yml`. Las dependencias se actualizan a mano, cuando haga
falta, respetando los topes de abajo (Java, MySQL, `three`, TypeScript, y
Angular y vitest cada uno en bloque). Lo que sigue queda como historial.

*29/10/2026.* `.github/dependabot.yml`: los lunes, Dependabot abre PRs con las
versiones nuevas de npm, Maven, las imágenes de los Dockerfile y del compose y
las acciones del CI. Cada PR pasa por el CI como cualquier otro.

- Los parches y las menores van juntos, un PR por ecosistema (Angular, en su
  propio grupo, porque sus paquetes piden la misma versión entre sí). Una
  versión mayor llega sola, para revisarla aparte.
- Sin saltos de versión mayor de Java (21) ni de MySQL (8.4 LTS), que son
  decisiones del proyecto.
- *29/10/2026, tras los primeros PRs.* Tampoco `three`, que sube a mano junto
  con `@google/model-viewer` (pide una versión fija: con otra, `npm ci` no
  instala), ni las menores y mayores de TypeScript, que siguen a lo que acepte
  Angular (22 pide `>=6.0 <6.1`).
- *29/10/2026.* Con la imagen de Docker en Node 26 (#83, LTS desde octubre),
  el CI, el README y las sesiones en la nube pasan también a Node 26: todos
  compilan con la misma. npm 11 no corre los scripts de instalación de
  `esbuild`, `lmdb`, `msgpackr-extract` y `@parcel/watcher`, que solo compilan
  un binario si no hay uno hecho; para Linux lo hay y el build anda sin ellos.
- **Motivo:** el 29/10/2026 `npm audit` marcaba 8 avisos (4 altos), casi todos
  de herramientas de desarrollo y uno, `zod`, que llega por `@angular/forms`
  pero no termina en la página. El npm 10.9 del CI, de Docker y de la sesión
  falla al rearmar el lockfile (un error interno con la dependencia opcional
  `canvas` de jsdom) y borra los campos `libc` que necesita la imagen Alpine:
  Dependabot lo rearma con su propio npm.

### Salud de la API

*29/10/2026.* La API expone `/actuator/health` (Spring Boot Actuator) y el
`healthcheck` del backend en `docker-compose.yml` la consulta con `curl` desde
adentro del contenedor. nginx solo reenvía `/api`, así que desde afuera no se
llega.

- **Solo la salud, sin detalles:** responde `{"status":"UP"}` o `DOWN`; ningún
  otro endpoint de Actuator queda expuesto. Revisa la base y el disco, **no
  Gmail** (`management.health.mail.enabled=false`): un corte del correo no hace
  mala a la API, y no se abre una conexión SMTP cada 30 s.
- **El frontend arranca recién con la API sana** (`depends_on` con
  `service_healthy`), como la API espera a la base: el sitio no abre con `/api`
  respondiendo 502.
- **Hasta 10 minutos para el primer arranque** (`start_period`), lo que espera
  `scripts/instalar-servidor.sh` mientras Hibernate crea las tablas. Mientras
  arranca pregunta cada 5 s, así que pasa a sana apenas responde; después,
  cada 30 s.
- **Docker no reinicia un contenedor enfermo:** solo lo marca `(unhealthy)` en
  `docker compose ps`. Un proceso que se cae (o se queda sin memoria, con
  `-XX:+ExitOnOutOfMemoryError`) sí se reinicia por `restart: unless-stopped`.
  Reiniciar uno colgado necesitaría otro contenedor que vigile; no hace falta
  por ahora.

### Respaldos

*04/11/2026.* `scripts/respaldar.sh` guarda la base y las imágenes subidas en
un solo archivo, `/opt/respaldos-tienda/tienda-AAAA-MM-DD_HHMMSS.tar`. En el
servidor lo corre `cron` todos los días a las 03:17 de Bolivia (07:17 UTC,
`/etc/cron.d/respaldo-tienda`). Lo instala `instalar-servidor.sh completar`,
que además hace el primer respaldo. `scripts/restaurar.sh` vuelve la tienda a
uno de esos archivos.

- **La base con `mysqldump --single-transaction`:** lee una foto fija sin
  bloquear la tienda. Un volcado sin la línea final de mysqldump cuenta como
  fallido.
- **Las imágenes con la imagen de la API,** que monta el volumen aunque la API
  esté parada. La base y las fotos no se copian en el mismo instante. Si se
  sube una foto justo en el medio, queda un archivo sin uso, sin romper nada.
- **14 días:** se borran los de más de 14 días, y solo después de que el nuevo
  salió bien. Si los respaldos empiezan a fallar, los viejos no se pierden.
- **Solo root:** los archivos tienen los datos de los clientes (`umask 077`).
- **Restaurar reemplaza todo:** borra y recrea la base `tienda_db`, vacía las
  imágenes y descomprime las del respaldo, con la API y el sitio parados.
  Antes hace un respaldo de lo actual, por si fue un error, y pide escribir
  «restaurar».
- **Una copia fuera del servidor:** los respaldos viven en el mismo disco que
  la tienda, así que solo protegen de borrar datos por error o de un problema
  de la base. Contra perder el servidor, se bajan a la PC con `scp`
  (README → «Respaldos»; la carpeta `respaldos/` está en `.gitignore`).
- *Probado* en Docker con una API de prueba con el mismo usuario sin root:
  respaldar, retención, cancelar, y restaurar la base, las fotos y los
  permisos de `tienda_app`.
- *Descartado:* subirlos solos a otro servicio (Drive, S3). Hacen falta una
  cuenta y credenciales en el servidor; se puede sumar después.

### Servidor

*04/11/2026.* `scripts/instalar-servidor.sh preparar` deja el servidor con lo
mínimo de seguridad, además del firewall (22, 80 y 443):

- **Parches de seguridad automáticos** (`unattended-upgrades`): cada día,
  solo los de Ubuntu `-security`, lo que trae el paquete por defecto. Docker,
  que viene de su propio repositorio, no se actualiza solo: lo hace quien
  administra. Si un parche pide reiniciar, como el del kernel, el servidor
  reinicia a las 08:30 UTC (04:30 en Bolivia), después del respaldo, y
  `restart: unless-stopped` vuelve a levantar la tienda.
- **SSH solo con llave:** sin contraseña ni teclado interactivo, y root solo
  con llave (`/etc/ssh/sshd_config.d/10-tienda.conf`). El archivo empieza con
  10 porque en sshd vale el primer valor: así gana al `50-cloud-init.conf` de
  algunos proveedores, que vuelve a permitir contraseñas. **Solo si root ya
  tiene una llave autorizada;** si no, lo avisa y deja todo como está, para
  no dejar a nadie afuera. La configuración se revisa con `sshd -t` antes de
  recargar, y la sesión abierta sigue.
- *Probado* en un contenedor de Ubuntu 24.04 con un `50-cloud-init.conf` que
  permite contraseñas: sin llave, sigue igual con el aviso; con llave,
  `sshd -T` muestra `passwordauthentication no`; `unattended-upgrade --dry-run`
  encuentra los parches.
- *Descartado:* fail2ban. Sin contraseñas, los intentos por SSH no tienen qué
  adivinar; solo bajaría el ruido del registro. La API ya tiene su propio
  límite de intentos de inicio de sesión.

### Cobertura de las pruebas

*05/11/2026.* **JaCoCo** en el backend (`jacoco-maven-plugin`, en cada
`./mvnw test`) y **`@vitest/coverage-v8`** en el frontend
(`ng test --coverage`). El CI corre las dos y muestra los porcentajes de líneas,
ramas y métodos o funciones en el resumen de la corrida. Los informes completos
quedan como artefactos por 14 días.

- **Sin mínimo obligatorio:** el porcentaje muestra qué falta probar, pero no
  bloquea un PR. Un mínimo empuja a escribir pruebas para llegar al número, no
  para cubrir los casos de la historia. Las pruebas siguen saliendo de los RF
  y de los casos límite (`docs/flujo-sdd.md`).
- **Al empezar** (05/11/2026): backend 97,1 % de las líneas y 89,9 % de las
  ramas (774 pruebas); frontend 95,4 % de las líneas y 89,7 % de las ramas
  (898 pruebas).
- **Lo que no se cuenta:** el código que genera Lombok, que en la versión del
  proyecto (1.18.48) lo marca con `@Generated` sin configurar nada, y JaCoCo lo
  salta; en el frontend, los `*.spec-helper.ts`, que son ayudas de las pruebas
  (`coverageExclude` en `angular.json`).
- **`vitest` y `@vitest/coverage-v8` van juntos:** cada uno pide la misma versión
  que el otro. Se suben juntos, también en las versiones mayores.

---

## Seguridad

### `Usuario` es una sola clase con `rol` enumerado

Roles **fijos**: `@Enumerated(EnumType.STRING)` sobre un campo `rol`, sin
`@Inheritance` ni subclases Java, y sin RBAC (no se crean roles ni se
configuran permisos). Son `CLIENTE`, `ADMINISTRADOR`,
`EMPLEADO` y `CONTADOR` (qué hace cada uno: «Decisiones del proyecto» → «Roles
de la tienda»).

**Motivo:** un Administrador puede cambiar el rol de un usuario existente. Con
`SINGLE_TABLE`, el discriminador fija la clase Java al insertar y JPA no deja
actualizarlo: cambiar el rol obligaría a borrar y recrear la fila, lo que
cambia el id y rompe el historial.

**El control de acceso se valida en el backend** (`SecurityConfig`). Ocultar
opciones en Angular según el rol es usabilidad, no seguridad.

*23/10/2026 (antes de publicar).* **Todo lo que escribe una cuenta la lee
bloqueada** (`findConBloqueoByIdUsuario`). `Usuario` se guarda entero (sin
`@DynamicUpdate` ni `@Version`): una lectura sin bloqueo reescribía el estado
o el rol anteriores sobre lo que un Administrador cambió al mismo tiempo. Lo
corrigen «Mis datos» (`UsuarioService.actualizarDatos`) y restablecer la
contraseña, que ahora bloquea la cuenta antes que el enlace, como verificar el
correo.

### Autenticación por JWT stateless

Spring Security con el token en el header `Authorization`.

- El token vence a las **8 horas**, **sin refresh token**: cubre una jornada.
- Se firma con HS256 y la clave de `TIENDA_JWT_SECRETO` (base64, al menos
  256 bits). No tiene valor por defecto: si falta o es corta, la aplicación no
  arranca, porque con una clave conocida cualquiera podría fabricar tokens.
- El token lleva el id del usuario (`sub`), `iat`, `exp` y `hc`, una huella de
  la contraseña: HMAC-SHA256 del hash BCrypt con la clave del token, truncado a
  16 bytes, que no permite reconstruir el hash. Desde HU-05 lleva también
  `vs`, la versión de sesión de la cuenta, que sube al desactivarla. El rol, el
  estado, la huella y la versión se comparan con la base en cada petición: si
  se desactiva una cuenta, se le cambia el rol o la contraseña, vale desde la
  siguiente petición y no recién al vencer el token. Un token sin `vs` no se
  acepta.
- Un token inválido o vencido no autentica, pero tampoco bloquea la petición:
  los endpoints públicos la atienden igual, para que un token viejo guardado en
  el frontend no impida volver a iniciar sesión.

### Contraseñas con BCrypt

A través del `PasswordEncoder` de Spring Security. Mínimo 8 caracteres y
**máximo 72 bytes en UTF-8**: BCrypt ignora lo que pasa de 72 bytes, y sin el
máximo dos contraseñas largas distintas serían equivalentes.

*21/10/2026 (auditoría, revisando la skill `spring-security-jwt`).* **Costo
12** (`tienda.contrasenas.costo-bcrypt`; 4 en las pruebas): cada intento de
adivinar una contraseña robada cuesta 4 veces más que con 10. Las guardadas con
costo 10 siguen sirviendo (el costo va dentro del hash) y pasan a 12 cuando su
dueño cambia la contraseña. No se vuelven a encriptar al iniciar sesión: el
token lleva una huella del hash y cerraría las sesiones del usuario en sus
otros dispositivos. Mientras queden cuentas con costo 10, el tiempo de
respuesta del inicio de sesión las distingue de un correo inexistente (que se
compara con costo 12); en un servidor nuevo no hay cuentas viejas.

### Administrador inicial al arrancar

`AdministradorInicial`: al arrancar, si no existe ningún usuario con rol
ADMINISTRADOR, crea uno con `TIENDA_ADMIN_CORREO` y la contraseña hasheada de
`TIENDA_ADMIN_PASSWORD`. Es idempotente y no deja un hash escrito en un
archivo versionado, como haría un `data.sql`. *23/10/2026:* el nombre y el
apellido salen de `TIENDA_ADMIN_NOMBRE` y `TIENDA_ADMIN_APELLIDO`
(opcionales; vacíos, «Administrador Inicial»), e `instalar-servidor.sh` pide
el correo, el nombre y el apellido en vez de usar `admin@mail.com`. Ningún dato
personal en el repositorio: van en el `.env`.

- Si no hay ningún administrador y faltan las variables, o no cumplen las
  reglas del registro, la aplicación **no arranca**: un despliegue sin
  administradores no se puede recuperar desde la interfaz. Si ya existe uno,
  las variables no se leen.
- Si el correo configurado ya pertenece a otra cuenta, tampoco arranca: los
  roles solo los asigna un Administrador.

### Registro

- Todo usuario que se registra por sí mismo obtiene rol **Cliente**, y la
  cuenta queda **activa**, sin confirmación por correo. *21/10/2026 (HU-20):*
  sigue entrando directo, pero con el correo sin verificar no confirma
  pedidos (ver «Verificación del correo»).
- El correo se guarda en minúsculas y sin espacios alrededor, y los duplicados
  se buscan igual: `Juan@mail.com` y `juan@mail.com` son la misma cuenta. El
  inicio de sesión lo normaliza del mismo modo.
- *08/10/2026 (HU-01).* **Al crear la cuenta, la sesión queda iniciada:** el
  registro responde con un token como el inicio de sesión, y la persona vuelve
  a la pantalla de la que venía. **Motivo:** volver a escribir la contraseña
  recién elegida era fricción antes de comprar.
- *08/10/2026 (HU-01).* **Límite de registros:** 5 cuentas creadas desde la
  misma IP en 1 hora bloquean el registro desde esa IP durante 1 hora contada
  desde la quinta (429), como el bloqueo del inicio de sesión. Solo cuentan los registros exitosos; los contadores viven en
  memoria, como los del inicio de sesión. **Motivo:** el registro es público
  y sin límite permite crear cuentas falsas en masa.
- *08/10/2026 (HU-01).* El teléfono es opcional y de texto libre; el contacto
  para la entrega se pide al confirmar el pedido (HU-12). Con la sesión
  iniciada, «Crear cuenta» lleva al inicio.

### Inicio de sesión

- Correo inexistente y contraseña incorrecta devuelven el mismo mensaje, y el
  correo inexistente también ejecuta una comparación BCrypt: así no se revela
  qué correos tienen cuenta, ni por el texto ni por la demora.
- La cuenta desactivada solo se informa cuando la contraseña es correcta.
- Una contraseña de más de 72 bytes se rechaza como incorrecta, pero se compara
  igual, para que la demora no cambie.
- **Límite de intentos:** 5 fallidos para el mismo correo desde la misma IP en
  15 minutos bloquean ese correo desde esa IP durante 15 minutos (429
  `INTENTOS_EXCEDIDOS`), aunque la contraseña sea correcta. Un inicio exitoso
  reinicia el conteo, y restablecer la contraseña también (para ese correo
  desde todas las IPs). Los correos inexistentes también cuentan. Los
  contadores viven en memoria: se pierden al reiniciar y suponen una sola
  instancia del backend.
- *29/12/2026 (revisión de seguridad, pedido de Fabio).* **También por IP:** 30
  fallidos desde la misma IP en 15 minutos, con cualquier correo, la bloquean 15
  minutos (mismo 429). **Motivo:** el límite por correo no frenaba a quien prueba
  pocas contraseñas en muchas cuentas. 30 y no 5, porque varias personas comparten
  la IP; un ingreso exitoso descuenta solo el suyo, así una cuenta propia no
  sirve para reiniciar el conteo. El inicio de sesión **no abre transacción**:
  BCrypt tarda a propósito y cada intento retenía una conexión a la base.
- *09/10/2026 (HU-02).* **Con la sesión iniciada, «Iniciar sesión» lleva al
  inicio,** como «Crear cuenta» (HU-01).
- *09/10/2026 (HU-02).* **Cuando la sesión se cierra sola** (vence el token o
  el servidor responde 401 en una ruta protegida), se va a «Iniciar sesión»
  con el aviso «Tu sesión se cerró. Inicia sesión de nuevo.» y, al volver a
  entrar, a la pantalla donde estaba. «Cerrar sesión» a pedido no muestra
  aviso. **Motivo:** sin el aviso, la persona no entiende por qué la sacaron.
- *09/10/2026 (HU-02).* El campo de la contraseña del inicio de sesión tiene
  un botón para mostrarla u ocultarla; empieza oculta.

### Recuperación de contraseña

- Mismo mensaje siempre al solicitarla, exista o no el correo.
- Token: 256 bits aleatorios (`SecureRandom`, base64url), sin relación con el
  JWT. **La base guarda su SHA-256, no el token** (tabla
  `recuperacion_contrasena`): quien lea la base no puede usar una fila recién
  creada. Vigencia: **1 hora**. Una solicitud nueva invalida las anteriores.
- Token inexistente, vencido o ya usado responden el mismo mensaje.
- **Límite de solicitudes:** 3 para el mismo correo desde la misma IP en 15
  minutos (429 `SOLICITUDES_EXCEDIDAS`): cada solicitud aceptada dispara un
  correo real.
- *09/10/2026 (HU-03).* **A una cuenta desactivada no se le envía el
  enlace,** y un enlace pedido antes de desactivarla deja de servir (responde
  como un token inválido). La solicitud responde igual que siempre. **Motivo:**
  con la cuenta desactivada, cambiar la contraseña no le sirve para entrar.
- *09/10/2026 (HU-03).* Después de restablecer se va a «Iniciar sesión» con el
  aviso, sin entrar directo: el enlace del correo no alcanza por sí solo para
  abrir una sesión.
- *09/10/2026 (HU-03).* El correo usa los colores de la marca (entonces
  grafito y amarillo de señalización; desde el 16/10/2026 la marca es la de
  `DESIGN.md`, y el correo todavía no se actualizó).

### Verificación del correo

*21/10/2026 (HU-20).* **Verificar para comprar, no para entrar** (forma
acordada el 09/10/2026 en el issue #32):

- Al registrarse, la sesión queda iniciada como siempre y llega el correo
  «Confirme su correo» con un enlace a `/verificacion`. Sin verificar se ve
  el catálogo y se arma el carrito, pero **no se confirma un pedido**; el
  backend lo rechaza aunque la petición llegue directo.
- **Las cuentas que ya existían quedan verificadas,** de cualquier rol, y
  también el Administrador inicial.
- El enlace sigue el esquema de la recuperación (token de 256 bits, la base
  guarda su SHA-256, un solo uso) y **vale 24 horas**. «Reenviar el correo»
  manda uno nuevo e invalida los anteriores, con un límite de **3 reenvíos
  por cuenta cada 15 minutos** (429). Enlace vencido, usado, inexistente o de
  una cuenta desactivada: el mismo mensaje. A una cuenta desactivada no se le
  envía.
- **El enlace funciona sin sesión** y no la inicia: muestra «Su correo quedó
  verificado» con un enlace a la tienda.
- Solo se avisa en el carrito (en lugar de «Continuar») y en «Mis
  datos», cada uno con «Reenviar el correo».
- *21/10/2026 (revisión de HU-20).* **Bloqueos: primero la cuenta, después
  sus enlaces.** Reenviar y verificar bloquean la fila de la cuenta antes de
  tocar los enlaces; verificar lee el id de la cuenta del token sin bloqueo y
  recién después trae el enlace bloqueado. En el orden contrario, un reenvío
  y una verificación a la vez se traban y uno responde 500.
- *21/10/2026 (revisión de HU-20).* **Desactivar una cuenta invalida sus
  enlaces de verificación**, así no vuelven a servir si se la reactiva.
- *27/10/2026 (revisión total, decisión de Fabio).* **Un enlace ya usado de
  un correo ya verificado responde «verificado»** mientras no venza (HU-20
  RF-17): si la respuesta se perdió, «Reintentar» decía que el enlace no
  servía. No revela nada nuevo: solo quien tiene el enlace lo abre.

**Motivo:** sin verificar, cualquiera podía comprar con un correo ajeno, y
los avisos del pedido y la recuperación irían a otra persona. Pedirlo recién
al confirmar no frena a quien solo mira la tienda; un día de vigencia alcanza
para quien lee el correo más tarde.

### Datos personales

- Se pueden modificar nombre, apellido y teléfono, con las reglas del registro.
  **El correo no se modifica:** es la identidad y el destino de la
  recuperación. El rol y el estado solo los cambia un Administrador.
- **Cambiar la contraseña exige la actual,** y una actual incorrecta cuenta en
  el límite de intentos del inicio de sesión. La respuesta trae un token nuevo:
  la huella `hc` invalida todos los anteriores, así las demás sesiones abiertas
  se cierran.
- *09/10/2026 (HU-04).* **El botón para mostrar u ocultar la contraseña va en
  todos los campos de contraseña** («Iniciar sesión», «Crear cuenta», «Elegir
  contraseña nueva» y «Mis datos»), como una pieza de `shared/`.
- *09/10/2026 (HU-04).* **El usuario no da de baja su propia cuenta:** la
  desactiva un Administrador. Borrar una cuenta con pedidos rompería el
  historial y los reportes.

### Gestión de usuarios

Solo el Administrador. Operaciones rechazadas, cada una con 409 y su propio
código:

1. Un administrador no puede modificar su propio rol.
2. Un administrador no puede desactivar su propia cuenta.
3. No se puede quitar el rol ni desactivar al **último administrador activo**.
4. No se puede cambiar el rol de una cuenta desactivada; primero hay que
   reactivarla.

- **El último administrador activo se protege con bloqueo pesimista:** si dos
  administradores se quitan el rol entre sí al mismo tiempo, la operación
  bloquea las filas de los administradores activos antes de contarlos, siempre
  en el orden administradores → cuenta afectada. Si se agota la espera, 409
  `OPERACION_SIMULTANEA`. La tabla `usuario` lleva un índice por `rol` y
  `estado` para que ese bloqueo no recorra toda la tabla.
- **Listado paginado:** 20 por página (100 como máximo), del más reciente al
  más antiguo, con filtro por rol y estado y búsqueda en correo, nombre y
  apellido. No muestra el teléfono.
- *10/10/2026 (HU-05).* **Desactivar invalida las sesiones para siempre:** la
  cuenta lleva una versión de sesión que viaja en el token y se compara en cada
  petición, como la huella de la contraseña; desactivar la incrementa, así los
  tokens emitidos antes no vuelven a valer al reactivarla. Reemplaza el riesgo
  aceptado anterior (los tokens viejos revivían hasta vencer). Al desactivar
  también se anulan los enlaces de recuperación pendientes (HU-03).
  **Consecuencia aceptada:** al desplegar este cambio, los tokens que ya
  estaban emitidos no tienen `vs` y dejan de valer: todos inician sesión una
  vez más.
- *22/10/2026 (HU-18).* **Tipo de cliente:** Público general, Contratista,
  Taller o Empresa. Toda cuenta nace «Público general»; solo el Administrador
  lo cambia, en la gestión de usuarios, y solo en cuentas con rol Cliente
  (409 en otra). El listado lo muestra y filtra por tipo. **Motivo:** los
  reportes agrupan las ventas por tipo; si lo eligiera el cliente, cualquiera
  se pondría «Empresa».

### Política de contenido

*29/10/2026.* El HTML de la tienda sale con la cabecera
`Content-Security-Policy`: si un script ajeno llega a la página (un error que
deje pasar HTML, una librería comprometida), el navegador no lo ejecuta y no
puede leer la sesión.

- **La pone nginx, no Caddy:** el Dockerfile la arma después de `ng build` con
  `frontend/scripts/politica-de-contenido.mjs`, que permite los dos scripts en
  línea del `index.html` compilado (el del tema y el que agrega Angular para la
  hoja de estilos) **por su hash**. Así coincide siempre con lo que se sirve y
  vale también en Docker en la PC y en las pruebas de extremo a extremo. Si
  `index.html` trae un manejador en un atributo (`onload=…`), la compilación
  falla en vez de servir una página rota.
- **Scripts:** de la tienda y los dos hashes. Lleva `'unsafe-eval'` porque los
  decodificadores del visor 3D (HU-16 RF-10) son WebAssembly y el de KTX2 arma
  sus funciones con `new Function`; sin eso, un modelo con texturas KTX2 no se
  ve. Un script inyectado sigue bloqueado.
- **Estilos:** `'unsafe-inline'`, porque Angular pone los estilos de los
  componentes en `<style>` y en atributos `style`. Un estilo inyectado no
  ejecuta código.
- **El resto:** imágenes, fuentes y conexiones solo de la tienda (más `data:` y
  `blob:`, que son las texturas que three saca de un `.glb`); workers de la
  tienda o `blob:` (Draco y KTX2); sin `<object>`, `<base>` ajena, formularios
  hacia afuera ni la tienda dentro de otro sitio (`frame-ancestors 'none'`). El
  enlace a la pasarela de pago es una navegación, que la política no limita.
- Las pruebas de extremo a extremo fallan si la política bloquea algo de la
  compra o del catálogo, y comprueban que un script inyectado no corre.
- *06/11/2026.* **El hash se calcula con los fines de línea en LF,** como el
  navegador, que pasa CRLF y CR a LF al leer el HTML. Un checkout en Windows
  (`core.autocrlf`) trae el `index.html` con CRLF, y el script del tema quedaba
  bloqueado en Docker en la PC; en Linux no pasaba.

---

## Notificaciones

### Envío de correo detrás de `NotificadorCorreo`

Mismo patrón que `IPago`: un **simulador** que solo escribe en el log lo que
habría enviado (incluido el token de recuperación en claro: **nunca activo en
producción**) y un **adaptador SMTP**. Se elige con
`tienda.correo.proveedor`: `simulador` (por defecto, y siempre en las
pruebas) o `smtp`.

*26/10/2026 (revisión total).* **En Docker, Gmail por defecto**
(`application-prod.properties` y `docker-compose.yml`), como el pago el
23/10: con el simulador por defecto, un servidor sin `TIENDA_CORREO_PROVEEDOR`
dejaba en el log los enlaces de recuperación, y quien leyera los logs podía
entrar a cualquier cuenta. Sin `TIENDA_CORREO_USUARIO` o
`TIENDA_CORREO_CONTRASENA` la API no arranca (`CredencialesSmtp`), y
`instalar-servidor.sh` lo avisa antes de levantar. `copiar-env-al-servidor.sh`
no deja ningún simulador (de pago ni de correo) en el servidor. El simulador
sigue por defecto fuera de Docker y en las pruebas.

**El envío no puede cambiar la respuesta de quien lo pide.** La recuperación
responde igual exista o no la cuenta, pero el correo solo sale si existe: si el
envío tardara o fallara dentro de la petición, la demora o un 500 revelarían
qué correos tienen cuenta. El adaptador SMTP envía en segundo plano (`@Async`)
y registra los fallos en el log sin propagarlos. Cada correo va en texto plano
y en HTML, y en el HTML todo dato que escribió un usuario se escapa.

*24/10/2026:* **el correo sale después del commit** (`TrasElCommit`): si la
transacción que creó el enlace se deshace, no llega un enlace que no sirve.
Sin transacción abierta, sale en el momento. Un fallo al encargar el envío
solo va al log: la cuenta o el enlace ya quedaron guardados. Los archivos que
se borran al terminar la transacción (`ArchivosAlTerminar`) usan la misma
pieza.

Cada correo nuevo es un método más de la interfaz, con su versión en el
simulador y en el adaptador.

*29/12/2026 (revisión de seguridad, pedido de Fabio).* Los correos de
verificación y de recuperación llegan a direcciones que nadie verificó:

- **Tope diario:** 5 reenvíos de la verificación por cuenta, 20 reenvíos por IP y 20
  recuperaciones por IP (429 `CORREOS_DEL_DIA_EXCEDIDOS`), además de los límites de
  15 minutos. El correo del registro lo frena el límite de registros (5 por hora).
  Van aparte porque la recuperación no pide sesión: juntos, cualquiera podía dejar
  a su conexión sin verificar cuentas. **Riesgo aceptado:** 20 pedidos falsos dejan
  a esa misma conexión sin recuperar contraseñas por un día. **Motivo:** una sola persona podía agotar los envíos diarios de Gmail, y
  sin correo nadie verifica su cuenta ni compra.
- **No llevan el nombre:** quien registraba un correo ajeno podía mandarle un
  mensaje suyo escrito como nombre.
- **El token va después de «#»** (`/restablecer#token=…`, `/verificacion#token=…`),
  no como parámetro: el navegador no manda esa parte al servidor, y antes el
  enlace quedaba en los registros de nginx, donde quien los leyera podía usarlo.

### Gmail por SMTP, sin servidor de correo propio

El adaptador SMTP envía por `smtp.gmail.com:587` con STARTTLS, con una **cuenta
de Gmail del proyecto** y una **contraseña de aplicación** (no la contraseña
de la cuenta). Usuario y contraseña van solo en el `.env`
(`TIENDA_CORREO_USUARIO`, `TIENDA_CORREO_CONTRASENA`); el `.env.example`
los deja vacíos. La marca que firma los correos sale de `TIENDA_MARCA`.

**Motivo:** un servidor de correo propio (Postfix, webmail) sumaba dos
contenedores, buzones y configuración solo para entregar dentro del propio
dominio. Gmail entrega a cualquier dirección real sin mantener nada. Gmail
manda siempre desde la cuenta autenticada, así que el remitente es esa cuenta.

### Correos del pedido

*26/10/2026 (HU-21, pedido de Fabio).* La pasarela le manda al cliente el
comprobante del cobro, pero no sabe qué compró ni cómo lo recibe. La tienda
le escribe a la cuenta que hizo el pedido en dos momentos:

- **«Pedido pagado»,** cuando el pago se confirma (también un pago tardío que
  revive el pedido): el número, la fecha del pago, cada producto con su
  cantidad, precio y subtotal, el total, quién retira, la dirección y el
  horario de retiro si están configurados, y el enlace «Ver mi pedido».
- **«Pago a devolver»,** cuando el pago llega y el pedido ya no se puede
  reservar (HU-13 RF-9): el número y el monto, y que la tienda se comunicará
  con él al teléfono del pedido para devolverle el dinero. La devolución se
  sigue haciendo fuera del sistema. *26/12/2026 (HU-25):* desde ahora se registra; sin
  otro correo.
- **A la cuenta, esté activa o desactivada** (confirmado al cerrar): el
  pedido es suyo y lo pagó.
- **Uno por pedido y por estado:** sale con la confirmación del pago, que se
  aplica una sola vez, después del commit (`TrasElCommit`). Si el envío
  falla, solo queda en el log: el pedido ya está pagado.
- Sin correos al crear, cancelar, vencer ni entregar el pedido, ni copia a la
  tienda.
- *27/12/2026 (HU-28):* se suma **«Pedido listo para retirar»,** cuando el
  personal lo marca, con el código de retiro, quién retira, la dirección, el
  horario y el enlace. «Pedido pagado» dice dónde está el código, sin escribirlo.
- *29/12/2026 (HU-31):* se suma **«Pedido en camino»,** cuando sale un pedido con
  envío. En esos pedidos no sale «Pedido listo para retirar».

**Motivo:** el comprobante de la pasarela es del dinero; el del pedido lo
tiene solo la tienda. Con la devolución fuera del sistema, el teléfono que
ya guarda el pedido alcanza para coordinarla, y el remitente no recibe
respuestas.

---

## Sistema de diseño (frontend)

### La aplicación es un producto, no un trabajo académico

En la interfaz no aparece la universidad, la materia ni la metodología: ni en
los textos, ni en el pie de página, ni en los correos. El nombre de la marca
vive en un único lugar del frontend (`core/marca.ts`) y del backend
(`TIENDA_MARCA`), para poder cambiarlo sin tocar las pantallas.

### Lo visual vive en `DESIGN.md`

*16/10/2026 (HU-09).* **Todo el sistema visual está en `DESIGN.md`:** paleta y
modos, tipografía, forma, espaciado, movimiento, texturas, componentes y las
reglas que valen para toda la interfaz (contraste medido, estado nunca solo por
color, errores junto al campo, áreas tocables, iconos Lucide). Lo escribe y lo
mantiene la skill `impeccable` a partir de lo construido; `PRODUCT.md` guarda a
quién le habla la tienda y cómo se siente. Este archivo sigue con las
decisiones técnicas y de negocio. **El mundo actual es «Letrero de ruta»** (lona
verde, amarillo cromo y lona clara), elegido en HU-09; reemplaza al grafito con
amarillo de señalización del 09/10/2026, y el encabezado translúcido con
desenfoque pasa a ser de lona sólida.

**Motivo:** con las skills de diseño, tener lo visual repartido entre este
archivo y `CLAUDE.md` duplicaba la fuente; `impeccable` lee `DESIGN.md`, y un
solo lugar por tema evita que se contradigan.

### Decisiones técnicas del frontend

- **Tres capas en `frontend/src/app/`:** `features/` (una carpeta por pantalla,
  con su componente, estilos y pruebas), `core/` (sesión, servicios HTTP,
  interceptores, guards, modelos) y `shared/` (piezas sin negocio). `core/`
  nunca importa de `features/`, y `shared/` no importa de ninguno de los dos.
- **Una pantalla por ruta, con `loadComponent`;** un servicio por área de la API.
- **Lecturas con `httpResource`, escrituras con `HttpClient`.**
- **Animaciones con CSS y `animate.enter` / `animate.leave`** de Angular
  cuando alcanzan, **sin `@angular/animations`** (deprecado); duraciones y
  curvas por tokens (`DESIGN.md`).
- **Iconos con [Lucide](https://lucide.dev)** (`@lucide/angular`, el paquete
  oficial actual; `lucide-angular` no soporta Angular 22): se importa icono por
  icono, así que el bundle solo lleva los que se usan.
  *28/12/2026:* los dibujos siguen siendo los de Lucide, pero se usan con
  `<svg appIcono="…">` (`shared/icono/`), que lleva sus trazos copiados; un
  icono nuevo se suma en `trazos.ts`. **Motivo:** en `@lucide/angular` cada
  icono repite su plantilla, unos 4 kB, y ocupaban 157 kB de los 500 del
  paquete inicial. La librería queda solo para la prueba que compara cada
  dibujo con el original.
- *14/10/2026.* **Librerías permitidas si mejoran el proyecto** (antes: sin
  librerías de componentes ni de estilos, salvo Lucide). Condiciones: que sea
  compatible con Angular 22 y esté mantenida, que se avise antes de
  instalarla, y que su aspecto se adapte a los tokens. **Motivo:** la regla
  venía de otro proyecto y limitaba el rediseño sin una razón propia.
- **Estilos solo por tokens** (`frontend/src/styles/_tokens.scss`) y
  componentes estilados con `:host`; lo angosto va centrado con el mixin
  `pagina-angosta` de `_pagina.scss`, sin `max-width` suelto.
- **Formularios nuevos con Signal Forms** (`@angular/forms/signals`, estable en
  Angular 22).
- **Interceptores funcionales:** uno agrega el token, otro traduce los errores y
  cierra la sesión ante un 401. Un 403 no cierra la sesión.
- **El token se guarda en `localStorage`,** dentro de `try/catch` (en modo
  privado puede fallar), en `core/sesion/almacen-token.ts`. **Riesgo asumido:**
  ante un XSS el token sería legible; Angular escapa el HTML por defecto y no se
  usa `bypassSecurityTrust*`.
- **Un solo diccionario traduce los códigos de error del backend**
  (`core/api/mensajes-error.ts`): el mismo error dice siempre lo mismo. El
  `detail` del backend nunca se muestra tal cual.
- **Pruebas con Vitest sobre jsdom,** sin Karma ni Jasmine, y **sin pruebas de
  extremo a extremo automatizadas:** el flujo completo se prueba a mano contra el
  backend levantado.
  *14/10/2026.* Mientras tanto, cada pantalla se revisa con `playwright-cli`
  (escritorio y celular) antes de la prueba manual. **Cuando el proyecto esté
  casi completo** (catálogo, carrito, pedido y pago estables): una **revisión
  total** del proyecto y pruebas de extremo a extremo **solo del camino
  principal** (registro → catálogo → carrito → pedido → pago simulado → mis
  pedidos), unas 10 a 15 en el CI. **Motivo:** por historia costarían de 10 a
  20 % más de trabajo cada una y se romperían con el rediseño; al final son un
  costo fijo (~4 min de CI) sobre pantallas que ya no cambian.
  *28/10/2026.* Hechas con `@playwright/test` en `frontend/e2e/`: 16 pruebas
  (sin sesión, la compra completa hasta la entrega, y celular). Corren contra la
  tienda completa de `docker-compose.yml`, levantada desde cero en un proyecto
  aparte (`tienda-e2e`) con los simuladores de pago y de correo y el catálogo de
  prueba del backend. El enlace de verificación se lee del log del simulador de
  correo. **Motivo:** prueban lo mismo que se publica (nginx, la API y MySQL),
  no un backend sobre H2; desde cero, porque el backend deja crear 5 cuentas por
  hora desde una misma conexión. En el CI, el trabajo «Extremo a extremo»
  reemplaza al de las imágenes Docker, porque las construye.
  *29/10/2026.* **Revisión de accesibilidad con axe** (`@axe-core/playwright`,
  dependencia de desarrollo): las pruebas de extremo a extremo revisan con WCAG
  2.2 AA y las buenas prácticas de axe las pantallas sin sesión (en los dos
  temas, con la foto a pantalla completa y los errores del formulario), cada
  pantalla de la compra, las de gestión y el celular, y **fallan con cualquier
  problema**, no solo los graves. La primera revisión encontró uno solo, en
  todas las pantallas: el enlace del logo se llamaba «Tienda Montero, ir al
  inicio» por un `aria-label`, distinto de lo que se ve (WCAG 2.5.3). Ahora el
  nombre sale del texto visible y «, ir al inicio» va solo para lectores.
  **Motivo:** la revisión automática no reemplaza probar con un lector de
  pantalla, pero atrapa a tiempo lo que se rompe al cambiar una pantalla.
- *20/10/2026 (auditoría).* **Un botón que espera una respuesta no se
  deshabilita:** lleva `aria-disabled` y su manejador ignora un segundo toque.
  Con `disabled` el navegador manda el foco al cuerpo de la página. `disabled`
  queda para lo que no se puede usar (sin página anterior, producto agotado).
  **`.solo-lectores` es global** (`styles.scss`), no una copia por
  componente, y **`comoErrorApi` vive en `core/modelos/error-api.ts`**, junto
  a `comoError`.
- *06/11/2026 (cierre de HU-23).* **Un importe que la pantalla calcula y el
  servidor compara se calcula en centavos enteros,** con el medio centavo
  hacia arriba como `BigDecimal` `HALF_UP` (`features/venta/venta.page.ts` →
  `centavos`). **Motivo:** con decimales de JavaScript, 4,50 × 0,69 = 3,105
  daba 3,10 y no 3,11 como el servidor, y la venta volvía siempre con
  `TOTAL_CAMBIADO`; y 85 + 8,46 daba 93,46000000000001, que rechazaba un pago
  justo.
- *28/12/2026 (defecto de HU-10).* **Al ir atrás o adelante, o al recargar, la
  página vuelve a donde estaba.** Lo hace la aplicación
  (`core/navegacion/desplazamiento.ts`) y no el navegador: anota la posición en
  la entrada del historial y, al volver, espera a que la pantalla tenga sus
  datos. Si la persona se mueve antes, no la pisa. Vale para todas las pantallas.
  **Motivo:** el navegador restaura en el acto, cuando la lista todavía no llegó
  y la página es corta, y siempre quedaba arriba. `withInMemoryScrolling` de
  Angular tampoco espera los datos, y sube al cambiar un filtro.

### ESLint

*05/11/2026.* **ESLint con angular-eslint** (`frontend/eslint.config.js`,
instalado con `ng add angular-eslint`): `npm run lint` (`ng lint`) revisa
`src/`, las pruebas e2e y `playwright.config.ts`. En el CI corre antes que las
pruebas del frontend, y un error deja el PR en rojo.

- **Las reglas recomendadas,** sin bajarlas: las de JavaScript, las de
  typescript-eslint (`recommended` y `stylistic`) y las de Angular, también las
  de **accesibilidad en las plantillas** (`templateAccessibility`), que se suman
  a axe en las pruebas e2e.
- **Ajustes propios, cada uno con su motivo en el archivo:**
  - un `_` al frente marca un parámetro sin usar a propósito, y lo que se saca
    de un objeto con `{ [id]: _, ...resto }`;
  - en las pruebas se permite `() => {}`, el simulado que no hace nada;
  - `<button appVerContrasena>` cuenta como botón con contenido: el ícono y el
    `aria-label` los pone el componente.
- **Cuatro excepciones en el código,** con su motivo al lado: dos selectores
  sin el prefijo `app` (`button[appVerContrasena]` y `input[type="file"][ocupado]`,
  atributos sobre elementos nativos), el clic en el fondo de la galería
  ampliada (con el teclado cierra Esc, como todo `<dialog>`), y un `this` en el
  simulado de la pantalla completa.
- **Lo que encontró al instalarse** (56 avisos): tres imports que sobraban en
  pantallas, y 19 `Array<T>` en pruebas pasados a `T[]`. Lo demás eran los
  ajustes y las excepciones de arriba.
- *Descartado por ahora:* Prettier (el formato ya es parejo y cambiarlo tocaría
  todos los archivos) y las reglas con tipos (`recommendedTypeChecked`), que
  hacen el lint varias veces más lento.

---

## Decisiones del proyecto

Las de la tienda, con fecha y motivo, a medida que se toman (al escribir una
historia, en un plan, en una retro). Si una cambia algo de arriba, se dice qué
reemplaza.

### Tienda propia, no marketplace

*08/10/2026.* Tienda Montero vende sus propios productos: catálogo, carrito,
pedidos, inventario y reportes. No hay vendedores externos ni comisiones.

**Motivo:** cabe en el plazo (2 meses y medio) y mantiene un solo inventario y
un solo dueño del dinero.

### Roles de la tienda

*08/10/2026.* Cuatro roles fijos (el enum `Rol`):

| Rol | Qué hace |
|---|---|
| Cliente | Compra: catálogo, carrito, pedidos propios. Es el rol de todo el que se registra solo |
| Administrador | Gestiona usuarios y roles, y todo lo de la tienda |
| Empleado | Pedidos, despacho, inventario y ventas en el mostrador (*05/11/2026*, HU-23) |
| Contador | Reportes y dinero, **solo lectura** |

El detalle de cada permiso se ajusta en las historias del backlog.

### Pago con Libélula, sin facturación SIAT

*08/10/2026.* El proveedor real es **Libélula**, detrás de `IPago`; hasta que
exista la cuenta se usa el simulador. Sin facturación electrónica del SIAT.
*20/10/2026 (HU-13):* la cuenta existe y el adaptador está hecho; desde el
23/10 es el proveedor por defecto en Docker (ver «Pagos»).

**Motivo:** el pago real depende de una cuenta que todavía no hay, y la
facturación SIAT queda fuera del alcance. El manual del proveedor y cualquier
clave ajena **nunca** entran al repositorio (público).

### Rediseño del frontend dentro del flujo

*08/10/2026.* El frontend se rediseña dentro del proyecto, no en la plantilla:
un `chore/sistema-de-diseno` en el sprint 1 (paleta de la marca, tokens de
animación, Lucide, las pantallas que ya existen), y después cada historia nace
con el diseño nuevo. Lo genérico (tokens, animaciones base, `shared/`) vuelve
a la plantilla antes de la skill `nuevo-proyecto`.

**Motivo:** el diseño depende de la marca, y las pantallas que más lo muestran
(catálogo, producto, carrito) todavía no existen.

### Rubro: ferretería, con vista 3D

*08/10/2026.* Tienda Montero es una ferretería: herramientas, hogar y jardín.
Los productos pueden tener, además de sus fotos, un **modelo 3D** que el
cliente gira, acerca, aleja y mueve (HU-15 y HU-16).

- El modelo 3D es **opcional** y se hace **fuera de la aplicación** (se
  descarga, se escanea o se modela aparte). Un producto se crea sin modelo y
  el modelo se carga después, cuando exista; sin modelo, el producto se ve
  solo con sus fotos.
- Los modelos de demostración salen de [Poly Haven](https://polyhaven.com/models),
  con licencia CC0.

**Motivo:** el rubro se eligió por los modelos 3D gratuitos que existen. Poly
Haven tiene unos 70 modelos de herramientas con licencia CC0 y calidad
realista, y el prototipo del spike (#14) los mostró con `<model-viewer>` sin
problemas.

### Visor 3D y modelos

*17/10/2026 (spike #14).* El visor del detalle del producto (HU-16) es
**`<model-viewer>`** (Google), con los modelos en **`.glb`**.

- **Por qué `<model-viewer>` y no Three.js a mano:** los dos se probaron en la
  tienda real (Angular 22) con los mismos modelos. `<model-viewer>` trae lo que
  el otro obliga a programar y probar: encuadre automático, fondo
  transparente, sombra, giro, zoom y paneo con mouse y con los dedos, aviso de
  carga, accesibilidad y la realidad aumentada (WebXR y Scene Viewer en
  Android, Quick Look en iPhone, convirtiendo a USDZ en el momento). Pesa unos
  86 kB más.
- **Peso:** 295 kB transferidos (1 040 kB sin comprimir), en un fragmento
  aparte que se carga recién al abrir el visor; la carga inicial de la tienda
  no cambia. Se integra como elemento web (`CUSTOM_ELEMENTS_SCHEMA`) con un
  `import()` dentro de `afterNextRender`.
- **Versiones:** `@google/model-viewer` 4.4.0 pide Three.js `^0.183.0`; Three.js
  se instala en la versión que pida él, no en la última.
- **Escala:** glTF mide en metros y los modelos de Poly Haven vienen en tamaño
  real (martillo de 30 cm, caja de 40 cm), así que la realidad aumentada los
  muestra en su tamaño sin ajustes.
- **Tamaño de cada modelo:** el peso está casi todo en las texturas. Se
  preparan **fuera de la aplicación** con texturas de 1k recomprimidas en
  JPEG (`npx @gltf-transform/cli jpeg entrada.glb salida.glb --quality 75`),
  sin diferencia visible: la caja pasa de 2,74 a 0,95 MB y el martillo de
  1,51 a 0,40 MB. En 4G lenta cada MB tarda unos 5 s. **Límite al subir:
  3 MB; lo recomendado, menos de 1 MB.**
- **JPEG y no WebP:** WebP achica un poco más (la caja queda en 0,82 MB), pero
  necesita la extensión `EXT_texture_webp`, y no se pudo confirmar que la
  acepten Scene Viewer (Android) ni la conversión a USDZ de Quick Look
  (iPhone). Con JPEG el modelo queda en glTF estándar.
- **Modelos de demostración probados** (Poly Haven, CC0): martillo de peña
  (`cross_pein_hammer`), llave combinada (`combination_wrench`), taladro
  (`Drill_01`), wincha (`measuring_tape_01`), caja de herramientas
  (`metal_toolbox`) y regadera (`watering_can_metal_01`). Alcanzan para la
  demo; se pueden sumar otros de Poly Haven preparándolos igual.
- **Carga a pedido:** el modelo se descarga recién con «Ver en 3D», con la foto
  principal como póster mientras carga.
- **Probado en celulares (Fabio):** la realidad aumentada funciona en Android
  con `<model-viewer>`; en un celular sin soporte el botón no aparece; en uno
  de gama baja el giro y el zoom son fluidos. **Pendiente para HU-16:** la
  realidad aumentada en iPhone y con los modelos propios servidos por HTTPS
  (Scene Viewer necesita descargarlos de una dirección pública; un archivo
  abierto desde el celular no la ofrece).

**Motivo:** el visor es un detalle del producto, no el producto: conviene la
pieza que ya resuelve los casos difíciles (realidad aumentada en dos
sistemas, gestos, accesibilidad) aunque pese un poco más, y con modelos
livianos la diferencia que se nota es la de los modelos, no la de la librería.

*22/10/2026 (HU-15).* **Carga del modelo:**

- **Un modelo `.glb` por producto,** opcional. El Administrador lo sube,
  lo reemplaza o lo quita desde el formulario del producto. Al reemplazarlo
  o quitarlo se borra el archivo anterior, como con las fotos.
- **Se comprueba por su contenido,** no por la extensión: un glTF binario
  versión 2. Hasta **3 MB**. Entre 1 y 3 MB se acepta con un aviso de que
  puede tardar en cargar en un celular con datos.
- **Vista previa con el mismo visor:** `<model-viewer>` entra en HU-15 y el
  Administrador gira el modelo en el formulario antes de que lo vean los
  clientes. HU-16 reutiliza el visor en el detalle.
- **Marca «3D»** en la lista «Productos» del Administrador, sin filtro nuevo.
- **El catálogo de demostración carga la columna `modelo_3d`** con las mismas
  reglas. Un modelo inválido hace inválida la fila, como una imagen.
- El archivo se guarda y se sirve como las imágenes («Imágenes subidas»): el
  nombre lo genera el sistema y se sirve por el producto al que pertenece.

**Motivo:** reemplazar y quitar cubren un modelo mal preparado; la vista
previa evita publicar uno roto, girado o a otra escala; el aviso de peso
sostiene la recomendación del spike sin bloquear la carga; con la
demostración, los modelos de Poly Haven quedan listos para mostrar.

*23/10/2026 (HU-16).* **El modelo en el detalle del producto:**

- **En la galería:** si el producto tiene modelo, la galería ofrece «Ver en
  3D». El modelo reemplaza a la foto grande, con la foto principal como póster
  mientras carga, y «Ver fotos» (o una miniatura) vuelve a las fotos.
- **Quieto, con la pista de gesto:** el modelo no gira solo, como los
  carruseles. Si el cliente no lo toca, aparece la mano que muestra cómo
  girarlo; con movimiento reducido, un texto en su lugar.
- **Realidad aumentada en Android y en iPhone:** WebXR o Scene Viewer en
  Android y Quick Look en iPhone (`<model-viewer>` convierte el `.glb` a USDZ
  en el momento; no se sube otro archivo). El botón «Ver en su espacio» va
  dentro del visor y aparece solo donde el dispositivo la soporta.
- **Marca «3D» en las tarjetas** del catálogo, de la portada y de «Más de…»,
  sin filtro nuevo.
- **Los decodificadores los sirve la tienda:** si un modelo viene comprimido
  con Draco, KTX2 o meshopt, sus decodificadores salen de la propia tienda
  (copiados de `three` en el build), no de los servidores de Google. Van en
  `/decodificadores/`, sin hash en el nombre, así que nginx los revalida en
  cada visita (`no-cache`) y responde 404 si falta uno. meshopt ya viene
  dentro de `<model-viewer>`: un archivo vacío de la tienda solo lo activa.

**Motivo:** en la galería, el modelo es otra forma de ver el producto y no
tapa el resto de la página; que no gire solo respeta a quien lo está mirando;
la conversión a USDZ evita pedirle al Administrador un segundo archivo; la
marca avisa antes de abrir el producto; y el navegador del cliente no le pide
nada a terceros.

*26/10/2026 (HU-16, ampliación).* **El modelo en pantalla completa:**

- **Un botón «Pantalla completa» dentro del visor,** arriba a la derecha, en
  el detalle del producto y en la vista previa del Administrador (HU-15): es
  el mismo visor.
- **La pantalla completa del navegador** sobre el visor: el modelo se sigue
  girando y acercando, y «Ver en su espacio» sigue ahí. Se sale con el mismo
  botón («Salir de pantalla completa») o con Esc.
- **Sin botón donde el navegador no la permite:** Safari del iPhone solo la da
  a los videos, así que ahí no aparece; no se imita cubriendo la ventana.
- La pantalla completa de las fotos (HU-10) sigue siendo solo de fotos.

**Motivo:** en el celular la caja de la galería es chica para mirar un
modelo. Fabio prefirió no mostrar el botón en el iPhone antes que una
imitación que deja a la vista las barras del navegador.

### Categorías del catálogo

*10/10/2026 (HU-06).* Un solo nivel, sin subcategorías. Cada categoría tiene
nombre (obligatorio, único sin importar mayúsculas ni tildes, hasta 60
caracteres: «Jardin» y «Jardín» son la misma),
descripción opcional (hasta 300) e imagen opcional (reglas de «Imágenes
subidas»; sin imagen, un ícono genérico). Se muestran en orden alfabético.
Cada producto pertenece a **una sola** categoría.

- **Una categoría con productos no se borra: se oculta.** Oculta no aparece
  en el catálogo y sus productos no se listan por ella; se puede volver a
  mostrar. Sin productos se borra del todo, con su imagen.

**Motivo:** el catálogo de demostración tiene 15 a 25 productos en 4 a 6
categorías; un nivel alcanza, y ocultar evita perder productos y el
historial de ventas por categoría.

### Productos

*10/10/2026 (HU-07).* Cada producto tiene nombre (no único), código, marca,
categoría, unidad de venta, precio en bolivianos, descripción, una ficha
técnica libre y hasta cinco imágenes.

- **El código lo genera el sistema:** las tres primeras letras de la categoría
  de alta, sin tildes y en mayúsculas, un guion y el número del producto con
  cuatro cifras («JAR-0007»). No cambia si el producto cambia de categoría.
  Del nombre solo cuentan las letras (sin espacios, cifras ni signos): «3D»
  da «D»; un nombre sin letras usa «PRD».
- **Unidad de venta de una lista fija:** unidad, metro, kilo, litro, caja, par,
  rollo (parejo para el stock y los reportes).
- **Ficha técnica:** hasta 15 pares nombre–valor, para los datos que cambian
  de una herramienta a otra sin tocar el sistema.
- **Hasta cinco imágenes; la primera es la principal.**
- **Un producto no se borra: se desactiva.** Inactivo no sale en el catálogo
  ni se compra, pero queda para pedidos y reportes. Una categoría con
  productos, activos o no, no se borra (HU-06: se oculta).
- Precio mayor que 0 y hasta 99 999,99 Bs, con dos decimales como máximo.

**Motivo:** el código automático evita repetidos e inventos; la lista fija de
unidades y la ficha libre equilibran orden y flexibilidad; desactivar en vez de
borrar protege el historial de ventas.

*22/10/2026 (HU-18).* **Costo opcional:** el Administrador puede cargar el
costo de cada producto (mayor que 0, hasta 99 999,99 Bs, dos decimales). Es
uno solo, el último cargado, sin costo promedio ni por lote. Nunca sale en el
catálogo público, el carrito ni los pedidos del cliente. Cada línea del pedido
guarda el costo al confirmar, como el precio, y el margen de los reportes se
calcula con ese. Reemplaza «sin costo de compra» de «Inventario» solo en
esto: el inventario sigue sin proveedores ni costo por movimiento.
**Motivo:** el margen de utilidad lo pide el Contador, y guardarlo en la línea
evita que un cambio de costo reescriba lo ya vendido.


### Inventario

*12/10/2026 (HU-08).* Un solo stock por producto, que se mueve solo con
movimientos registrados.

- **Cantidades según la unidad:** metro, kilo y litro admiten hasta dos
  decimales; unidad, caja, par y rollo, solo enteros.
- **Dos movimientos:** la *entrada* suma (una compra); el *ajuste* lleva la
  cantidad contada y el sistema guarda la diferencia, con un motivo de lista
  (conteo físico, daño o merma, devolución, otro). Los dos con nota opcional.
  Sin costo de compra ni proveedores.
- **El stock nunca es negativo.**
- **Un movimiento no se edita ni se borra:** un error se corrige con otro
  ajuste. Cada movimiento guarda quién lo hizo y cuándo.
- **Stock mínimo opcional por producto:** la pantalla marca «Stock bajo» y
  deja filtrar por eso; sin correos ni notificaciones.
- **Roles:** el Empleado y el Administrador registran; el Contador solo ve.
  Los productos inactivos se listan y admiten movimientos.
- **Límites:** una cantidad hasta 99 999,99 y el stock hasta 9 999 999,99;
  «Stock bajo» es stock menor o igual al mínimo; la nota admite 200
  caracteres y es obligatoria con el motivo «otro». Un producto no puede
  pasar a una unidad sin decimales si su stock o su mínimo los tienen.

*19/10/2026 (HU-12).* **Dos movimientos más, sin cargarlos a mano:**
«Reserva por pedido» resta al confirmar un pedido y «Liberación por pedido»
suma al cancelarlo o al vencer, los dos con el número de pedido y a nombre
del cliente. El stock sigue sin quedar negativo. *05/11/2026 (HU-23):* en una
venta del mostrador, a nombre de quien vendió o anuló, y la pantalla los
llama «Venta en tienda» y «Anulación de venta». *26/12/2026 (HU-26):* lo que
el cliente devuelve en buen estado suma con un movimiento «Devolución».

**Motivo:** el ajuste por cantidad contada es lo que hace quien cuenta un
estante; el historial inmutable deja rastro de cada cambio; costos y
proveedores quedan fuera porque los reportes son de ventas e ingresos.

*29/12/2026 (HU-32).* Los costos y los proveedores entran con las compras, que suman
con la misma «Entrada» y restan, al anularse, con un movimiento «Anulación»
(«Proveedores y compras»). La entrada suelta del Empleado sigue sin costo.

*27/10/2026 (revisión total, HU-08 ampliada).* **El ajuste cuenta el
estante.** El stock guardado es el *disponible*: lo reservado por pedidos
«Pendiente de pago» y lo pagado sin entregar ya se restó, pero esas unidades
siguen en el estante. Contarlas como disponibles inflaba el stock vendible y
la tienda podía cobrar productos que no tenía.

- **Comprometido:** la suma de las cantidades de un producto en pedidos
  «Pendiente de pago» y «Pagado». **En el estante** = disponible +
  comprometido.
- **El ajuste lleva lo contado en el estante;** el sistema deja el
  disponible en *contado − comprometido* y el movimiento guarda la
  diferencia, lo contado y lo comprometido de ese momento.
- **El máximo vale para el estante:** una entrada que dejaría el disponible
  más lo comprometido por encima de 9 999 999,99 se rechaza, porque lo
  contado no podría cargarse después.
- **Si lo contado es menos que lo comprometido, se rechaza:** faltan
  productos ya vendidos o reservados, y eso se resuelve aparte (cancelar o
  devolver un pedido), no con un ajuste.
- **Se ve en la ficha** (disponible, comprometido y en el estante) **y en la
  lista «Inventario»** (columna «Comprometido»).

**Motivo:** quien cuenta ve el estante, no el disponible; descontar a mano lo
comprometido es fácil de olvidar, y el sistema ya lo sabe. Reemplaza el caso
límite de HU-12 «el ajuste usa la cantidad contada como siempre».

*27/10/2026 (revisión total, decisión de Fabio).* **El cambio de unidad mira
los pedidos abiertos** (HU-08 RF-19): como con el stock y el mínimo, pasar a
una unidad sin decimales se rechaza si un pedido «Pendiente de pago» o
«Pagado» tiene el producto con decimales. Los carritos no lo bloquean: su
línea queda con «cantidad inválida» y el pedido no se confirma.

### Catálogo público

*14/10/2026 (HU-09).* La tienda es la portada para todos, con o sin sesión.

- **Portada (`/`) y catálogo (`/catalogo`):** la portada tiene carruseles
  («Destacados», «Recientes» y uno por categoría, hasta 12 productos cada uno)
  y una búsqueda; el catálogo tiene búsqueda, filtros, orden y páginas de 24.
- **Destacados:** los marca el Administrador en el producto, al crearlo o al
  editarlo; su carrusel no lleva «Ver todo». «Más vendidos» llega cuando
  existan pedidos.
- *16/10/2026.* **La búsqueda es la del encabezado,** en todas las pantallas
  (en `/catalogo` la reemplaza la del catálogo); la portada se recorre con la
  ventana del letrero y su cinta (`DESIGN.md`).
- **Solo productos activos de categorías visibles.** Sin stock se muestran
  como «Agotado», al final de cualquier orden y fuera de los carruseles;
  **nunca se muestra la cantidad en stock**.
- **Búsqueda en nombre, marca y código,** sin importar mayúsculas ni tildes;
  filtros por categoría, marca, rango de precio y «Solo disponibles»; orden
  por recientes, precio y nombre. Todo en la dirección.
- *29/12/2026 (HU-09 RF-18 a RF-22, decisión de Fabio).* **Se busca palabra por
  palabra,** en cualquier orden, en singular o plural, y también en la categoría,
  no en la descripción («madera» traería un martillo por su mango). Vale igual para
  el personal. **Las palabras equivalentes son una lista fija en el código:** una
  pantalla para editarlas merece su propia historia. **Motivo:** la frase exacta
  decía que no había productos que la tienda sí tiene.
- **Carruseles manuales:** flechas, rueda, teclado o arrastre, con freno en
  cada tarjeta; no avanzan solos.
- **El panel del personal pasa a `/panel`,** con un enlace en el encabezado;
  el personal llega ahí al iniciar sesión y el Cliente vuelve a la tienda.

**Motivo:** la portada vende y el catálogo encuentra; un carrusel que avanza
solo le quita el producto a quien lo estaba mirando; mostrar la cantidad en
stock expone el inventario a cualquiera.

*29/12/2026 (HU-09 RF-23 a RF-25, decisiones de Fabio).* En el celular, «Cerrar sesión»
pasa a «Mis datos» y «Crear cuenta» sale del encabezado: queda en la pantalla de inicio de
sesión. El cartel de la portada se mantiene, más bajo. Los filtros puestos se ven sin abrir
el panel. **Motivo:** el encabezado ocupaba 227 de 844 px y el primer precio de la portada
aparecía a 815 px. En la PC no cambia nada.

*29/12/2026 (HU-09 RF-26, HU-11 RF-16, HU-14 RF-14, decisiones de Fabio).* El panel muestra
el trabajo pendiente según el rol; «Mis pedidos», la foto y los nombres de lo comprado; y al
visitante que agrega al carrito se le explica por qué inicia sesión, pero el producto no se
agrega solo al volver. **Motivo:** había que abrir cada pedido o cada lista para saber qué
tenía, y el inicio de sesión aparecía sin explicación. El stock bajo cuenta solo productos
activos: uno inactivo no hay que reponerlo.

*30/12/2026 (HU-11 RF-17, HU-17 RF-13, HU-23 RF-40, HU-27 RF-18 y RF-19, HU-32 RF-28,
decisión de Fabio).* Quitar un producto del carrito sigue siendo inmediato, sin preguntar,
pero se puede deshacer. **Motivo:** un toque de más en la papelera perdía el producto, y
preguntar cada vez suma un paso siempre. En Compras y Caja la fila entera lleva a su ficha
con `shared/fila-tocable`, que sigue el enlace de la fila. No se estira el enlace por CSS:
WebKit no ubicaba nada respecto de un `<tr>` y no consta desde qué versión de Safari se arregló.

*30/12/2026 (HU-09 RF-27, HU-14 RF-15, HU-18 RF-28, decisiones de Fabio).* **Cambia «la
búsqueda en todas las pantallas»**: el personal la ve solo en la tienda. «Mis pedidos» pasa
del ícono al menú, con texto. En el resumen de Reportes se pliegan los días y las horas sin
ventas. **Motivo:** en «Nueva venta» había dos búsquedas y la de arriba sacaba de la venta;
el ícono solo no decía que ahí está el código de retiro; y casi todo el resumen eran ceros.

*31/12/2026 (HU-09 RF-28, HU-17 RF-14, HU-32 RF-29, decisión de Fabio).* **Cada zona con su
título:** la tienda, amarillo y en mayúsculas; el panel del personal, blanco y sobrio. La
ficha del pedido del personal pasa al del panel, y las pantallas de la cuenta, al de la
tienda. Las casillas, los radios y las listas desplegables se dibujan una sola vez, en
`styles.scss`, con los tokens. **Motivo:** había pantallas con el aspecto de la otra zona, y
los controles del navegador salían grises en el modo oscuro y distintos según la pantalla.

### Detalle del producto

*16/10/2026 (HU-10).* Cada producto que se puede listar tiene su página
pública en `/producto/:id`, con o sin sesión.

- **Muestra:** las fotos (la principal grande, miniaturas para cambiar y
  pantalla completa), nombre, marca, código, categoría (enlaza al catálogo
  filtrado), precio con su unidad, «Disponible» o «Agotado» (nunca la
  cantidad), descripción y ficha técnica. Debajo, «Más de <categoría>»: hasta
  12 disponibles de la misma categoría, sin el producto.
- **No disponible:** un producto inactivo, de una categoría oculta o que no
  existe responde 404, igual en los tres casos, y la pantalla dice que no
  está disponible, con un enlace al catálogo.
- **Sin compra todavía:** el botón para agregar al carrito llega con HU-11; el
  modelo 3D, con HU-15 y HU-16. *(23/10/2026: el modelo y la realidad aumentada, en
  «Visor 3D y modelos».)*
- **El Administrador** ve un acceso «Editar producto» (usabilidad; el permiso
  lo valida el backend).

**Motivo:** el código ayuda a pedir por teléfono o en el local; un 404 igual
para los tres casos no revela qué productos existen; un botón que todavía no
anda promete algo que la tienda no cumple.

### Carrito

*17/10/2026 (HU-11).* El carrito es del Cliente, con sesión, y se guarda en
el servidor: uno por cliente, sin vencimiento, igual en cualquier
dispositivo.

- **Solo el Cliente:** el personal no tiene carrito (403). Sin sesión,
  «Agregar al carrito» lleva a iniciar sesión y vuelve al producto, sin
  agregarlo.
- **Una línea por producto, hasta 50 líneas.** Agregar uno que ya está suma
  la cantidad.
- **Cantidad:** mayor que 0 y hasta 999 por línea; los decimales, como el
  inventario (dos en metro, kilo y litro; ninguno en el resto).
- **Stock:** un producto agotado no se agrega; la cantidad no se compara con
  el stock en el carrito, y lo que no alcance lo rechaza el pedido (HU-12).
- **Precio de hoy:** el carrito no guarda precios. Lo que se agota o deja de
  venderse queda marcado «Agotado» o «No disponible», fuera del total, hasta
  que el cliente lo quita.

**Motivo:** el carrito en el servidor se ve igual en la computadora y en el
celular, y evita juntar un carrito del navegador con otro de la cuenta;
comparar la cantidad con el stock en el carrito revelaría cuánto hay, y el
stock recién se reserva al confirmar.

### Pedidos

*19/10/2026 (HU-12).* El Cliente convierte su carrito en un pedido que se
retira en la tienda.

- **Reserva con vencimiento:** al confirmar, el stock se resta («Reserva por
  pedido»). El pedido queda «Pendiente de pago» y, si no se paga en **30
  minutos**, pasa a «Vencido» y el stock vuelve. El vencimiento lo controla
  el sistema.
- **Solo retiro en la tienda:** sin envío ni costo de envío. Se piden el
  nombre y el teléfono de quien retira (llenos con los de la cuenta,
  editables) y una nota opcional; el pedido guarda una copia. *29/12/2026
  (HU-31):* cambió: también se envía (ver «Envío a domicilio»).
- **Todo o nada:** si para alguna línea no alcanza el stock, no se confirma
  nada y el carrito marca la línea, sin revelar cuánto hay. El rechazo dice
  si alcanza, nunca cuánto; probando cantidades se podría deducir el stock,
  como en cualquier tienda que rechaza por falta de stock, y se acepta: no
  hay límite de intentos.
- **Un solo pedido pendiente de pago por cliente,** que el cliente puede
  cancelar. Al cancelar o vencer, el stock vuelve y las líneas regresan al
  carrito.
- *29/12/2026 (issue #187).* **Con 3 pedidos en línea sin pagar en 24 horas no se confirma
  otro:** sin un tope, un cliente podía retener el stock confirmando cada 30 minutos sin
  pagar nunca. Cuentan los vencidos y los cancelados, porque si no bastaría con cancelar a
  tiempo; quien cancela para corregir su pedido también suma, y se acepta. El carrito dice
  desde cuándo puede y se destraba solo: el Administrador no interviene.
- **El pedido guarda el precio de cada línea al confirmar:** desde ahí, un
  cambio de precio no lo toca.
- **No se confirma un total distinto del que vio el cliente:** si cambió un
  precio, la confirmación muestra el total nuevo.
- **Al volver al carrito,** una línea que pasaría de 999 queda en 999 y las
  que no entran en las 50 líneas no vuelven, con un aviso.
- **Dirección y horario de retiro** en `TIENDA_RETIRO_DIRECCION` y
  `TIENDA_RETIRO_HORARIO` (`.env`); sin configurar, no se muestran.
  *29/12/2026 (HU-33):* reemplazado por «Datos de la tienda».
- *19/10/2026 (revisión de HU-12).* **Lo devuelto no pasa del stock
  máximo:** si mientras el pedido esperaba el stock llegó al máximo
  (9 999 999,99, o 9 999 999 en una unidad entera), al cancelar o vencer
  queda en el máximo y la «Liberación por pedido» registra solo lo que
  volvió. Sin esto, el guardado fallaba y el pedido quedaba pendiente para
  siempre, bloqueando otro pedido del cliente. Es un caso de laboratorio: el
  máximo está muy por encima de cualquier stock real.
- *19/10/2026 (revisión de HU-12).* **Todo lo que cambia un pedido bloquea
  antes la fila de su cliente** (después, el pedido y los productos por id
  ascendente). Por eso la confirmación lee los pedidos pendientes sin
  bloquearlos: en MySQL, un `SELECT … FOR UPDATE` que no encuentra filas
  bloquea el hueco del índice y traba a dos clientes que confirman a la vez.
  El pago (HU-13) y el despacho (HU-17) siguen la misma regla. *05/11/2026
  (HU-23):* la venta del mostrador es la excepción, y bloquea primero el
  pedido (ver «Venta en tienda»).

- *21/10/2026 (HU-14).* **Mis pedidos:** la lista de todos los pedidos del
  Cliente, el más nuevo primero y de a 10 por página, con el pedido que espera
  el pago arriba (el tiempo que le queda y «Pagar») y cada estado con el color
  de su chip. Se llega desde el encabezado (junto al carrito, solo el
  Cliente), desde el panel y desde la página de cada pedido.
- *21/10/2026 (HU-17).* **La entrega:** un solo paso, de «Pagado» a
  «Entregado», sin «Listo para retirar» ni correos de aviso. Quien retira da
  el número del pedido; el Empleado compara el nombre y el teléfono guardados
  con su documento, sin código de retiro, y confirma la entrega, que no se
  deshace y guarda quién la registró y cuándo. El personal ve **todos** los
  pedidos en `/pedidos`, filtrados de entrada en «Pagado» (el pagado hace más
  tiempo primero), con filtro por estado y búsqueda por número o por nombre
  de quien retira. Registran la entrega el Empleado y el Administrador; el
  Contador solo ve, como en el inventario. Sin exportar (HU-19).
  **Motivo:** en una tienda de un solo local, el pedido pagado ya se puede
  armar en el momento; un paso intermedio y su correo no agregan nada, y
  comparar el nombre con el documento alcanza sin sumar un código.
  *27/12/2026 (HU-28):* cambió: hay un paso opcional con su correo y un código
  de retiro (ver «Listo para retirar y código de retiro»).
- *17/11/2026 (ampliación de HU-14, entrevista con Fabio).* **El comprobante
  del Cliente:** en la página de su pedido «Pagado» o «Entregado», «Ver
  comprobante» lleva a `/mis-pedidos/:id/comprobante`, con el mismo ticket del
  mostrador (HU-23): se imprime o se guarda como PDF con el navegador, con
  «No válido como factura». Lleva su nombre, el medio de pago («En línea» en
  una compra en línea, porque la tienda no sabe con qué se pagó en el sistema
  de pago; QR o efectivo en el mostrador, con lo recibido y el cambio) y, solo
  en la venta del mostrador, «Atendió». Sin comprobante para «Pago a devolver»,
  «Anulado» ni los pedidos que no se pagaron: no fueron una compra.
  **Motivo:** el cliente que compra en línea no tiene ningún papel de su
  compra, y el del mostrador puede perder el que le dieron; repetir el ticket
  que ya existe evita un segundo formato (como un PDF del servidor).

**Motivo:** el pago por QR es inmediato, así que 30 minutos alcanzan y un
pedido abandonado no bloquea el stock; retirar en la tienda evita calcular
envíos en una tienda de un solo local; todo o nada evita cobrar un pedido
distinto del que el cliente armó.

*29/12/2026 (HU-12 RF-18, crítica de diseño aprobada por Fabio).* El carrito
dice «Continuar» y la confirmación, «Confirmar e ir a pagar». **Motivo:** los
dos botones decían «Confirmar pedido», hacían cosas distintas y ninguno avisaba
que faltaba pagar.

### Pagos

*20/10/2026 (HU-13).* El Cliente paga con un QR su pedido pendiente de pago.
El circuito y el adaptador de Libélula vienen del proyecto de eventos del
mismo equipo.

- **El cobro se genera con «Pagar con QR»** en la página del pedido, uno por
  pedido: volver a pedirlo devuelve el mismo. Si el sistema de pago informa
  un error, ese cobro se descarta y se puede generar otro.
- **La tienda se entera consultando:** la página consulta cada pocos segundos
  mientras el QR está a la vista, «Ya pagué» consulta en el acto, el aviso del
  proveedor (`callback_url`) solo adelanta la consulta y una tarea revisa cada
  minuto los cobros de los pedidos pendientes y de los vencidos o cancelados
  en las últimas 24 horas (la deuda del proveedor vence por día).
- **Pagado:** el pedido queda «Pagado» con la fecha del pago; la reserva pasa
  a ser la venta, sin otro movimiento de stock. No se cancela ni vence.
- **Antes de vencer un pedido con cobro, se consulta:** si está pagado, queda
  «Pagado»; si la consulta falla, no vence y se reintenta en la próxima
  vuelta. Consultan la tarea de cada minuto y la página del pedido al llegar
  a cero; leer el carrito o el pedido no llama al sistema de pago (una
  llamada puede tardar 15 s), así que un pedido con cobro puede seguir
  «Pendiente de pago» hasta un minuto después de su hora. Los cobros se leen
  sin bloqueo y con el cliente ya bloqueado, por la misma razón que los
  pedidos pendientes al confirmar.
- **Pago tardío** (de un pedido vencido o cancelado): si todos sus productos
  siguen a la venta y alcanza el stock, se vuelve a reservar, el pedido queda
  «Pagado» y sus cantidades se restan del carrito (las líneas en cero se
  quitan). Si no, queda «Pago a devolver»: la devolución del dinero se hace
  fuera del sistema y no se registra. *26/12/2026 (HU-25):* el Administrador la registra
  («Devolución del dinero»).
- **Un pago se aplica una sola vez,** aunque lleguen a la vez la consulta, el
  aviso y la tarea; se bloquea primero el cliente, como todo lo que cambia un
  pedido. Ninguna llamada al sistema de pago se hace con filas bloqueadas.
- **Libélula** (`TIENDA_PAGO_PROVEEDOR=libelula`): la appkey y el correo fijo
  que exige en cada deuda van solo en `.env` (`TIENDA_PAGO_LIBELULA_*`); sin
  ellos la API no arranca y la appkey nunca sale en el registro. Su nombre
  queda en el adaptador y su configuración. Las pruebas usan un servidor
  falso.
- **El simulador** (por defecto fuera de Docker y en las pruebas): bajo el
  QR, «Simular pago» y «Simular error», marcados como herramienta de
  pruebas; con otro proveedor ni los botones ni su endpoint existen.
- *23/10/2026 (antes de publicar).* **En Docker, Libélula por defecto**
  (`application-prod.properties` y `docker-compose.yml`): con el simulador
  por defecto, un servidor sin `TIENDA_PAGO_PROVEEDOR` dejaba a cualquier
  cliente marcar pagado su pedido. Sin la appkey o el correo, la API no
  arranca (`instalar-servidor.sh` lo avisa antes de levantar). En Docker, el
  simulador queda para probar en la PC, con `TIENDA_PAGO_PROVEEDOR=simulador`
  en el `.env`.

- *20/10/2026 (revisión de HU-13).* **Lo que puede vencer un pedido va con
  READ_COMMITTED** (`PedidoService` y `CarritoService.ver`, además de
  `PagoService` y la conciliación): con REPEATABLE_READ, una lectura sin
  bloqueo anterior al bloqueo del cliente fija la vista y no ve un cobro
  recién guardado. **Dos hilos para las tareas programadas**
  (`spring.task.scheduling.pool.size=2`): la conciliación espera al sistema
  de pago y no demora el vencimiento, que **consulta siempre antes de
  vencer**. **Cada línea del pedido guarda cuánto volvió al carrito**
  (`cantidad_devuelta`): el pago tardío resta solo eso.

- *18/11/2026 (auditoría, issue #121, decisión de Fabio).* **La tarea de cada
  minuto mira los cobros de las últimas 48 horas,** no 24: la deuda de un
  cobro generado después de las 23:30 vence a las 23:59 del día siguiente
  (`AdaptadorLibelula.vencimiento`), y con 24 horas un pago de esa última
  media hora solo se aplicaba si llegaba el aviso. 48 horas cubre ese caso
  con margen; el costo es consultar un día más los cobros abandonados.
- *18/11/2026 (auditoría, issue #121).* **Un aviso a la vez por cobro:** si
  llegan varios avisos del mismo cobro mientras uno consulta, no se abren
  más consultas en paralelo; el que consulta hace **una vuelta más** al
  terminar, para no perder un pago que llegó durante su consulta. El aviso
  sigue respondiendo 200 en el acto. **No se limita por IP:** los avisos
  legítimos llegan siempre desde los servidores del proveedor, y un límite
  por IP frenaría justo a esos; lo que se protege es el proveedor y los
  hilos del servidor, y eso depende del cobro, no de quién avisa.
- *29/12/2026 (revisión de seguridad).* **Un cobro a la vez por cliente:**
  mientras se genera uno, otro «Pagar» responde 409 `COBRO_EN_CURSO` sin llamar al
  proveedor. **Motivo:** muchas peticiones a la vez ocupaban los hilos del
  servidor y dejaban deudas repetidas en la pasarela. Por cliente y no por pedido,
  para que nadie frene el pago de otro.
- *18/11/2026 (auditoría, issue #121).* **La dirección de vuelta de la
  pasarela** (`url_retorno`) es la página del pedido solo en línea; una venta
  del mostrador manda la portada de la tienda: quien paga frente al
  mostrador no tiene un pedido en «Mis pedidos» al que volver.

**Motivo:** el pago por QR se hace en la app del banco, así que la tienda
solo puede preguntar; consultar antes de vencer y aceptar el pago tardío
evita cobrar sin entregar, y la deuda que vence por día deja pagar un QR
después de los 30 minutos del pedido.

### Reportes

*22/10/2026 (HU-18).* `/reportes`, solo para el Contador y el Administrador
(el Empleado no), de solo lectura.

- **Venta = pedido «Pagado» o «Entregado», en la fecha del pago,** con su
  total guardado. «Pago a devolver» no suma: se muestra aparte.
  *26/12/2026 (HU-25):* «Pagos a devolver» son los que faltan y «Pagos devueltos» va
  al lado; ninguno suma.
- **Período** en hora de Bolivia: de entrada «Este mes»; atajos Hoy, Últimos
  7 días, Este mes y Mes anterior, o un rango de hasta 366 días. Se compara
  con el período anterior de igual largo. Por día hasta 62 días; más, por
  mes.
- **Secciones:** resumen (ingresos, pedidos, promedio, margen, pagos a
  devolver), ventas por día, por día de la semana y por hora, por categoría
  (la actual del producto), por tipo de cliente (el actual de la cuenta),
  productos más y menos vendidos, sin venderse, pedidos perdidos y clientes
  inactivos.
- **Margen** solo con las líneas que tienen costo guardado; lo vendido sin
  costo se muestra aparte.
- **Pedidos perdidos:** los vencidos y cancelados entre los confirmados del
  período; *05/11/2026 (HU-23):* solo los pedidos en línea. La proporción de vendidos no cuenta los que esperan el pago ni los
  «Pago a devolver», que se pagaron pero no fueron venta (revisión de código).
- *18/11/2026 (ampliación de HU-18, RF-23 a RF-27; Fabio eligió la opción B
  recortada de `docs/lista-de-cambios.md` punto 4).* **«Clientes que
  compran»:** una sección nueva con cada cuenta que compró en el período
  (venta como siempre: «Pagado» o «Entregado», en la fecha del pago), con sus
  compras, el total gastado, el ticket promedio, la primera y la última
  compra del período, cada cuántos días compra y el canal, **del mayor gasto
  al menor**. Respeta el período, el tipo y el canal: con un canal, solo lo
  de ese canal (al revés que «Clientes inactivos», que busca a quien dejó de
  comprar y mira todos). El consumidor final no tiene cuenta y no entra. La
  sección de RF-16 pasa a llamarse «Clientes inactivos». **Pendiente de
  confirmar (P1 a P5 del plan `2026-11-18-reportes-clientes.md`):** el
  nombre de las secciones, mostrar correo y teléfono, las cuentas
  desactivadas, el orden y las fechas dentro del período; está escrito con la
  recomendación. **Fuera, por el plazo:** lo que más compra cada cliente,
  clientes nuevos y los que vuelven, el ranking por cantidad y las ventas por
  Empleado. **Motivo:** el Contador veía solo a quien dejó de comprar; la
  lista de quien compra se arma con una consulta agrupada más, con los
  mismos filtros y la misma regla de venta, y cabe en el plazo.
- *28/12/2026 (HU-30, decisión de Fabio).* **«Ventas por Empleado»,** una
  sección nueva: lo que cobró cada persona en el mostrador (ventas, total,
  promedio, efectivo y QR), con las anuladas aparte. Respeta los tres filtros; el
  Empleado no ve ni lo suyo. **Clientes nuevos,** en «Clientes que compran»:
  nuevo es quien hizo en el período la primera compra de su vida, en cualquier
  canal y aunque el reporte esté filtrado por uno. Se ve cuántos son nuevos y
  cuántos ya compraban, con lo que gastó cada grupo, y se puede filtrar.
  **Motivo:** habían quedado fuera de HU-18 por el plazo; registrarse sin comprar
  no dice si la tienda vende a más gente.
- **Sin venderse:** productos activos con stock, por días desde la última
  venta o desde el alta, con el dinero inmovilizado (stock × costo, o × precio
  sin costo). **Clientes inactivos:** clientes activos que compraron alguna
  vez y no compran hace más de 30, 60 o 90 días, con nombre, correo y
  teléfono para llamarlos; la tienda no les manda correos.
- **Fuera:** crédito, descuentos y cupones y campañas por correo. Exportar
  es de HU-19 (ver «Exportar reportes»). *18/11/2026 (HU-24):* los
  descuentos entran: el resumen suma lo descontado, lo vendido con descuento
  y los pedidos con descuento (ver «Descuentos»); los cupones y el crédito
  siguen fuera.
- *18/11/2026 (auditoría, issue #121, decisión de Fabio).* **«Clientes
  inactivos» mira todos los canales:** inactivo es quien no compró nada en
  los días elegidos por **ningún** canal. Con un canal elegido (HU-23
  RF-22), la lista muestra los clientes que compraron alguna vez en ese
  canal, pero la última compra, los pedidos y el total cuentan todos los
  canales: quien compró ayer en el mostrador no aparece inactivo en «En
  línea» (HU-23 RF-36). **Motivo:** el filtro por canal volvía inactivo a
  quien seguía comprando por el otro canal, y el Contador lo llamaba sin
  motivo.
- *18/11/2026 (auditoría, issue #121, decisión de Fabio).* **«Por medio de
  pago» tiene una fila «En línea»** aparte de QR y Efectivo (HU-23 RF-35):
  de una compra en línea la tienda no sabe con qué se pagó en la página del
  proveedor (como el comprobante, que dice «En línea»), y sumarla a QR
  inflaba el QR del mostrador. QR queda solo para el QR del mostrador.

**Motivo:** el Contador necesita controlar el dinero y además saber qué
rebajar y a quién llamar; contar la venta al pagar coincide con el dinero que
entró, y el tipo y la categoría actuales evitan guardar copias que nadie
corrige.

### Exportar reportes

*22/10/2026 (HU-19).* Desde `/reportes`, el Contador o el Administrador
descargan **un archivo con todo el reporte** del período y los filtros que
tienen en pantalla, en **Excel (.xlsx) o PDF**.

- **Se arma en el backend** (`GET /api/reportes/exportar`), con las mismas
  consultas de HU-18 y el mismo control de rol. Librerías: **Apache POI**
  para el Excel y **OpenPDF** para el PDF.
- **Contenido:** todas las secciones de HU-18; las listas van **completas,
  sin paginar**, con los días elegidos en pantalla (30, 60 o 90). El Excel,
  una hoja por sección con números de verdad (no texto) y formato de
  bolivianos; el PDF, las mismas secciones una tras otra, con páginas
  numeradas.
- **Encabezado:** la marca, el período y el anterior, el tipo de cliente,
  los días de las listas, la fecha y hora de generación (Bolivia) y el
  nombre de quien lo exportó.
- **Clientes inactivos con nombre, correo y teléfono,** porque el archivo
  sirve para llamarlos, con el aviso «Contiene datos personales de
  clientes: uso interno».
- *18/11/2026 (HU-18 RF-26).* **«Clientes que compran» va al archivo** como
  una hoja más (y una sección más del PDF), completa y sin paginar, antes de
  «Clientes inactivos», con el mismo aviso de datos personales si lleva el
  contacto (P2).

**Motivo:** el Contador entrega los números (Excel para seguir trabajando,
PDF para entregar o imprimir); armarlo en el backend evita repetir los
cálculos en el navegador y deja el control de acceso donde ya está.

### Catálogo de demostración

*17/10/2026 (issue #25).* El catálogo con el que se muestra la tienda se carga
al arrancar desde una carpeta (`TIENDA_DEMO_DIRECTORIO`, en Docker de solo
lectura) con `catalogo.csv` y sus imágenes. Lo hace `CatalogoDemo`.

- **Solo una vez:** sin la variable no hace nada; con productos en la base,
  tampoco.
- **`catalogo.csv`:** una fila por producto, con
  `categoria,nombre,descripcion,precio_bs,stock_inicial,imagenes,modelo_3d,destacado,unidad`.
  Separado por comas y sin comillas: **ningún campo lleva comas**. Precio y
  stock con punto decimal; `imagenes`, archivos de la carpeta separados por
  `|`; `modelo_3d`, un archivo `.glb` de la carpeta o vacío (desde HU-15, con sus
  reglas en «Visor 3D y modelos»); `destacado`, `si` o vacío
  (sale en «Destacados» de la portada); `unidad`, `unidad`, `metro`, `kilo`,
  `litro`, `caja`, `par` o `rollo`, y vacía es `unidad`.
- **Las reglas de siempre:** categorías, productos, imágenes (2 MB, JPG, PNG o
  WebP, hasta cinco, sin repetir; desde HU-22, hasta 8000 px de lado y 40
  megapíxeles, y que se puedan abrir) y stock pasan por los mismos servicios y
  validaciones que la gestión. Una foto que no se puede achicar se informa
  antes de cargar, como las demás filas inválidas. Las categorías que faltan se crean; una fila
  de una categoría oculta es inválida, porque no se vería.
- **Todo o nada:** una fila inválida se informa en el registro con su número y
  el motivo, y no se carga nada; un fallo durante la carga la revierte entera.
  La aplicación arranca igual, con el catálogo vacío. Una variable que no
  apunta a una carpeta con `catalogo.csv` impide arrancar, aunque ya haya
  productos.
- **El stock inicial respeta la unidad:** entero, salvo en metro, kilo o
  litro, que admiten dos decimales. Marca y ficha quedan vacías.
- **El stock inicial es una entrada** a nombre de la cuenta de
  `TIENDA_ADMIN_CORREO` si es un Administrador activo, o de otro Administrador
  activo; nunca de un cliente.

**Motivo:** como la carga no se repite, saltar filas dejaría un catálogo a
medias que no se completa corrigiendo el CSV; pasar por los servicios evita
reglas duplicadas que se desfasen.

### Fotos achicadas

*28/10/2026 (HU-22, entrevista con Fabio).* Al subir una foto de producto se
guardan el original y dos versiones en **JPEG, de 400 y 1200 px de ancho**.
La tarjeta, el carrito, las miniaturas y las listas del panel usan la de 400;
el detalle elige con `srcset`; la galería a pantalla completa, el original.

- **El original se guarda:** da nitidez a pantalla completa y deja generar
  otras medidas en el futuro.
- **Las WebP también se achican.** El JDK no lee WebP ni los JPEG en CMYK;
  se suman los lectores de **TwelveMonkeys** (`imageio-webp`,
  `imageio-jpeg`), Java puro, que se enchufan a `ImageIO`. Fabio pidió la
  mejor forma aunque sume dependencias.
- **La salida es JPEG, no WebP:** escribir WebP en Java necesita código
  nativo, y en una foto de 400 px la diferencia es de pocos kB.
- **Sin agrandar:** una foto más angosta que la versión queda con su ancho.
  Se respeta la orientación EXIF, y lo transparente va en blanco (el fondo
  de las fotos de la tienda, `--app-foto`).
- **Se rechaza al subir** una foto de más de 8000 px de lado o 40 megapíxeles
  (`IMAGEN_CON_DEMASIADOS_PIXELES`): achicarla pediría más memoria de la que
  tiene la API. También una que no se puede abrir (`IMAGEN_INVALIDA`).
- **Las fotos ya subidas se achican solas al arrancar,** en segundo plano;
  mientras falte una versión se sirve el original.
- *28/10/2026 (revisión de interfaz).* **En el celular, la pantalla completa
  usa la de 1200** (pantallas hasta 859 px, con `<picture>`): ya la bajó el
  detalle, así que abrirla no gasta datos. El original queda para pantallas
  anchas. Con zoom de los dedos se ve menos detalle; Fabio lo prefirió al
  costo de hasta 2 MB por foto.
- *29/12/2026 (issue #189).* **El original se guarda sin sus datos ocultos,** y también la
  imagen de una categoría: se podía descargar sin sesión con la ubicación, la fecha y el
  celular. Se quitan bloque por bloque (`DatosOcultos`), sin volver a comprimir ni sumar
  librerías; quedan los píxeles, el perfil de color y la orientación. Las ya guardadas se
  limpian al arrancar, antes de achicar las que falten.

**Motivo:** la tarjeta mostraba a 300 px fotos de hasta 2 MB; con la versión
de 400 baja unos 30 kB. Guardar el original cuesta disco, pero no pierde
calidad ni obliga a pedirle al Administrador que vuelva a subir las fotos.

### Venta en tienda

*05/11/2026 (HU-23, entrevista con Fabio).* El Empleado y el Administrador
registran en el sistema lo que se vende en el mostrador del local: los
productos, las cantidades y el cobro. El stock baja en el momento y la venta
cuenta en los reportes junto con las en línea.

- **Efectivo o QR.** En efectivo, el Empleado anota lo recibido y el sistema
  calcula el cambio; la venta queda hecha en el acto. **Cambia la regla de
  `CLAUDE.md` → «Pago»:** el efectivo lo confirma quien recibe el dinero, no
  el sistema de pago. Con QR se usa `IPago` como en línea y se confirma
  consultando.
- **QR en el mostrador:** la venta queda «Pendiente de pago» con el stock
  reservado y el QR en la pantalla, y vence a los **10 minutos** (en línea son
  30: el cliente está parado enfrente). El Empleado puede cancelarla, por
  ejemplo para cobrar en efectivo. El pago tardío y «Pago a devolver», como
  en línea.
- **Comprador:** «Consumidor final» por defecto. Si la persona tiene cuenta
  de Cliente activa, el Empleado la busca por correo y la venta aparece en
  sus pedidos y en los reportes de clientes. Sin pedirle el correo
  verificado: está en persona.
- **Anular:** solo el Administrador, solo ventas en efectivo del mismo día
  (hora de Bolivia) y con un motivo. El stock vuelve, la venta queda
  «Anulado», no se borra y no cuenta en los reportes. Una venta con QR no se
  anula: el dinero está en el sistema de pago y su devolución va fuera del
  sistema, como «Pago a devolver». *26/12/2026 (HU-25):* eso no cambia: solo se registra
  la devolución de un «Pago a devolver». *26/12/2026:* tampoco se anula si un
  producto cambió de unidad después de la venta: 2,5 metros volverían como 2,5
  unidades. Con la unidad de antes, sí, y con el stock contado en ella: cambiar de
  unidad no lo convierte.
- **Comprobante:** la página de la venta se imprime con el navegador en
  formato de ticket, con «No válido como factura» (sin SIAT).
- **Reportes:** todos suman las dos ventas, con un filtro «Canal» (todos, en
  línea, en tienda) que respetan Excel y PDF; el resumen reparte por canal y
  por medio de pago.
- *05/11/2026 (`/sdd:analizar`, decisión de Fabio).* **Si el sistema de pago
  no genera el QR,** la venta se cancela en el acto y el stock vuelve; las
  líneas quedan en la pantalla para cobrar con QR de nuevo (otra venta) o en
  efectivo. Sin «Reintentar QR» sobre la misma venta.
- *05/11/2026 (`/sdd:analizar`, decisión de Fabio).* **«Pedidos perdidos»
  cuenta solo los pedidos en línea:** una venta del mostrador con QR que se
  cancela para cobrar en efectivo, o que vence, no es una venta perdida.
- **En «Mis pedidos»,** la venta del mostrador aparece recién pagada
  (entregada, pagada por pago tardío, con pago a devolver o anulada); nunca
  pendiente, cancelada ni vencida, que no fueron una compra del Cliente.
- **Orden de bloqueo:** una venta del mostrador bloquea el pedido, después su
  cobro y después los productos por id ascendente, y **nunca al cliente**: es
  la excepción a «todo lo que cambia un pedido bloquea antes la fila de su
  cliente» («Pedidos»). No toca el carrito ni el pedido en línea del cliente,
  y lo de en línea solo bloquea pedidos en línea de su cliente, así que ningún
  camino espera en círculo. *07/11/2026 (revisión):* al registrarla, la venta
  se inserta **antes** de bloquear los productos: la clave foránea toma un
  bloqueo compartido de la cuenta del comprador, y así queda en el mismo orden
  que en línea (cuenta, pedido, productos). El índice del pedido por cliente
  pasa a `(id_usuario, canal, estado)`.
- **Movimientos del stock:** la venta usa la «Reserva por pedido» y la
  anulación, la «Liberación por pedido», a nombre de quien vendió o anuló; la
  pantalla los nombra «Venta en tienda» y «Anulación de venta».
- **Sin cierre de caja** en esta historia: el efectivo del día se ve en los
  reportes; el arqueo, en otra historia si hay tiempo. *27/12/2026:* hecho en
  HU-27 (ver «Cierre de caja»).
- **Lo que no cambia:** precio de hoy, sin rebajas (los descuentos siguen
  fuera, ver «Reportes»); solo productos activos; el stock nunca queda
  negativo, y si el sistema dice que no alcanza pero está en el estante, se
  corrige primero con un ajuste del inventario. *18/11/2026 (HU-24):* «sin
  rebajas» deja de valer: el mostrador cobra el precio con descuento, igual
  que la tienda en línea (ver «Descuentos»); el Empleado sigue sin poder
  cambiar un precio a mano.
- *18/11/2026 (auditoría, issue #121, decisión de Fabio; **cambia lo decidido
  el 06/11/2026** en la prueba manual de HU-23).* **Cancelar una venta con QR
  consulta antes al sistema de pago:** si el pago ya llegó, la venta queda
  «Entregado» y no se cancela (HU-23 RF-31). **Y el pago que llega después
  de cancelarla queda «Pago a devolver»,** sin volver a reservar (RF-32): la
  venta vencida sigue con el pago tardío de RF-11 (Fabio: en el mostrador
  no se entrega sin ver el pago; si el QR vence, se cobra en efectivo y
  el pago tardío llega igual, la venta se deshace a mano, porque es muy
  difícil que pase). Si el sistema de pago no
  responde, se cancela igual, y un pago que llegue después queda para
  devolver. **Motivo:** el 06/11 se dejó que la cancelada reviviera como
  «Pagado»; en la auditoría se vio que, si el cliente paga con el QR justo
  cuando el Empleado cancela para cobrarle en efectivo, paga dos veces, el
  stock baja dos veces y en «Pedidos» queda un «Pagado» para entregar a
  alguien que ya se fue con la mercadería. Consultar antes evita casi todos
  esos casos; «Pago a devolver» deja visible el que se escapa, para
  devolverlo fuera del sistema como cualquier otro.
- *18/11/2026 (auditoría, issue #121).* **«Nueva venta» avisa antes de
  salir** con líneas armadas o con un cobro con QR en curso (RF-33), con el
  diálogo de los cambios sin guardar; salir con el QR a la vista no cancela
  la venta: espera el pago hasta vencer. **«Imprimir» solo en una venta
  hecha** («Entregado», «Pagado» o «Anulado», RF-34): el ticket de una venta
  pendiente, cancelada, vencida o con pago a devolver no es un comprobante.
- *18/11/2026 (auditoría, decisión de Fabio).* **Lo recibido en efectivo
  tiene el tope de Bs 999 999,99** (RF-13): una venta mayor no se cobra en
  efectivo. Se acepta: ninguna venta del mostrador de una ferretería llega a
  ese monto.

**Motivo:** la tienda tiene un local y un solo inventario: una venta del
mostrador que no se registra deja el stock y los reportes desfasados, y la
tienda puede vender en línea algo que ya se llevaron. El efectivo es como se
paga en el mostrador de una ferretería; anular solo con el Administrador, el
mismo día y con motivo, evita que quien cobró borre su propia venta.

- *18/11/2026 (ampliación de HU-23, `docs/lista-de-cambios.md` punto 2;
  decidido con Fabio el 07/11/2026).* **El comprador también se busca por
  nombre o apellido,** además del correo exacto: desde **3 letras**, hasta
  **10 resultados**, y en cada uno el nombre y el **correo enmascarado**
  (`fa***@gmail.com`: los dos primeros caracteres de la parte local, nunca
  la parte entera, y el dominio completo) para distinguir a dos clientes con
  el mismo nombre. Con el correo exacto, todo sigue como en HU-23 RF-4.
  **Por qué ahora se permite:** HU-23 RF-4 pedía el correo exacto para que
  el Empleado no pudiera recorrer la lista de clientes; pero en el mostrador
  el cliente muchas veces no sabe o no quiere dictar su correo, y sin él la
  venta queda como «Consumidor final» y no llega a sus «Mis pedidos» ni a
  los reportes de clientes. **Qué lo sigue limitando,** todo validado en el
  backend:
  - **solo nombre y apellido:** el correo nunca se busca por una parte
    (un texto con «@» va a la búsqueda exacta de siempre), así que no se
    pueden juntar correos buscando «gmail»;
  - **el correo completo no sale de la búsqueda por nombre:** el servidor lo
    manda ya enmascarado;
  - **pocas cuentas por consulta:** al menos 3 letras y como mucho 10
    resultados, sin páginas siguientes;
  - **solo Clientes activos** (como RF-4: ni el personal ni las cuentas
    desactivadas), y **solo para vender:** el Empleado y el Administrador;
    el Contador sigue sin acceso (403), como en la búsqueda por correo.

  Lo que el Empleado obtiene es lo mismo que ya ve en la ficha de cualquier
  pedido de ese cliente (HU-17: nombre y correo) y menos que la gestión de
  usuarios del Administrador. *18/11/2026, Fabio:* sin tildes ni mayúsculas
  (columna `usuario.busqueda`, como `Producto.busqueda`); el texto entero
  dentro de «nombre apellido»; el comprador elegido por nombre se muestra con
  el correo enmascarado y la venta registrada con el completo, como
  cualquier pedido; con más de 10, «escriba el apellido»; orden por nombre,
  apellido y número de cuenta.
  **Motivo:** registrar la venta a nombre del cliente es lo que la hace
  aparecer en sus pedidos y en los reportes; los límites dejan encontrar a
  quien está enfrente sin convertir la búsqueda en un listado de clientes.
- *29/12/2026 (HU-23 RF-37 a RF-39, crítica de diseño aprobada por Fabio):*
  **Enter agrega solo si la búsqueda encontró un producto;** con varios no
  elige. Con mouse o teclado el cursor vuelve a la búsqueda; en una pantalla
  táctil no. Si el efectivo no alcanza, se ve cuánto falta antes de cobrar.
  **Motivo:** en el mostrador se escribe y se cobra apurado: elegir por el
  Empleado entre varios cobraría otro producto.

### Descuentos

*18/11/2026 (HU-24, decisiones de Fabio sobre el diseño previo; lo básico,
del 07/11/2026 en `docs/lista-de-cambios.md`).* El Administrador programa
descuentos por porcentaje sobre **un producto o una categoría**, con fecha de
inicio y de fin. Se aplican solos mientras están vigentes, en la tienda en
línea y en el mostrador, y al vencer vuelve el precio normal **sin tocar el
precio del producto**.

- **Porcentaje entero de 1 a 90.** Se permite dejar un producto por debajo
  de su costo, con un aviso al Administrador al guardar (el margen negativo
  ya existe en «Reportes»).
- **Fechas:** días enteros en hora de Bolivia (el reloj de la aplicación),
  con el inicio y el fin incluidos; el inicio desde hoy y hasta 366 días de
  duración.
- **Producto y categoría a la vez: gana el mayor porcentaje.** La categoría
  es la actual del producto, como en los reportes.
- **Dos descuentos del mismo producto, o de la misma categoría, no se cruzan
  en fechas:** se rechaza al guardar. Sin bloquear filas: si dos
  Administradores a la vez colaran dos, el cálculo aplica el mayor y el
  dinero no se rompe.
- **Estados:** programado (empieza después de hoy), vigente y vencido. El
  programado se edita (porcentaje y fechas, no el producto ni la categoría) o
  se borra; el vigente solo se termina (su fin pasa a ayer, o se borra si
  empezó hoy); el vencido no se toca.
- **El cálculo:** precio × (100 − porcentaje) / 100, redondeado a centavos
  con HALF_UP y nunca menor que Bs 0,01, sobre el **precio unitario**; el
  subtotal es ese precio × cantidad, redondeado como siempre. Vive en un solo
  lugar del backend (`PrecioDeVenta` y `PreciosDeVenta`).
- **En la API pública y del mostrador, `precio` es el que se cobra;** con
  descuento, además `precioNormal` y `descuento` (el porcentaje). La gestión
  del producto sigue con su precio normal.
- **La línea del pedido guarda el precio cobrado, el precio normal, el
  porcentaje y lo descontado,** sin referencia al descuento: lo confirmado no
  cambia si el descuento vence, se edita o se termina, y el pago tardío y la
  anulación usan lo guardado. Un pedido que vuelve al carrito toma el precio
  del día, y la confirmación muestra el total nuevo («Pedidos»).
- **Dónde se ve:** precio normal tachado, precio con descuento y «−N %» en la
  tarjeta, el detalle, el carrito y el mostrador. En el ticket (mostrador y
  Cliente), «−N %» en la línea y «Usted ahorró». La página del pedido, Mis
  pedidos, Despacho y la confirmación muestran solo el precio cobrado.
- **El catálogo filtra y ordena por el precio con descuento.**
- **JSON-LD:** `price` con el precio con descuento y `priceValidUntil` con la
  fecha de fin.
- **Reportes:** lo descontado, lo vendido con descuento y los pedidos con
  descuento, en el resumen y en el Excel y el PDF, con la regla de venta de
  siempre; el margen ya sale con el descuento (usa el subtotal cobrado) y
  «Sin venderse» sigue valuando el stock con el precio normal. Solo el
  Administrador ve la pantalla de descuentos; el Contador, las cifras.
- **Fuera:** descuento por cantidad y cupones (para después); precios
  dinámicos (descartado); monto fijo, por cliente o por toda la tienda.

**Motivo:** rebajar editando el precio obliga a acordarse de volverlo atrás y
borra el rastro de la rebaja en los reportes. Guardar el precio cobrado en la
línea, como el costo, deja lo vendido igual pase lo que pase con el
descuento, y aplicar el porcentaje al precio unitario hace que el precio que
se ve, el del ticket y el total del mostrador coincidan al centavo.

### Devolución del dinero

*26/12/2026, HU-25.* Un «Pago a devolver» se registra como devuelto en el
sistema. **Cambia lo decidido en «Pagos», «Correos del pedido» y «Venta en
tienda»**, donde la devolución quedaba fuera sin dejar rastro. El dinero lo
sigue moviendo la tienda: el sistema solo lo anota.

- **Estado nuevo, «Pago devuelto»** (`PAGO_DEVUELTO`), solo desde «Pago a
  devolver», por el total y sin vuelta atrás, como la entrega y la anulación.
  `PedidoAlArrancar` quita el check de estados de una base de antes.
- **La registra solo el Administrador;** el Empleado y el Contador la ven.
- **Se anota** el medio (transferencia o efectivo), el número de comprobante
  (hasta 60 caracteres, obligatorio en transferencia; en efectivo no se
  guarda), una nota opcional (hasta 200), la fecha y quién.
- **El Cliente ve** el monto, la fecha, el medio y el comprobante; la nota y
  quién la registró son del personal. Sin correo.
- **Reportes:** «Pagos a devolver» son los que faltan y «Pagos devueltos» van
  aparte, los dos por la fecha del pago. Ninguno es venta.
- **Fuera:** devolver productos entregados (HU-26), devolver una parte y
  corregir lo registrado.

**Motivo:** sin registro no se sabía cuáles faltaban, el reporte sumaba como
pendiente lo ya devuelto y el cliente leía siempre que le devolverían el
dinero. El número de comprobante es lo que permite probarle al cliente que la
transferencia se hizo.

### Devolución de productos

*26/12/2026, HU-26, decisiones de Fabio.* Se registran las devoluciones de
productos ya entregados, en línea o del mostrador. **Cambia lo decidido en
«Venta en tienda» y «Devolución del dinero»**, donde quedaban fuera.

- **Por producto y cantidad,** en una o varias veces, hasta **7 días de
  calendario** después de la entrega. Solo el Administrador; sin vuelta atrás.
- **Se devuelve lo cobrado.** El importe sale del acumulado de la línea, así
  las partes suman el subtotal exacto.
- **El stock, según cada producto:** lo que vuelve a la venta suma con un
  movimiento «Devolución»; lo dañado queda anotado y no suma.
- **Estado «Devuelto»** solo si volvió todo; si no, sigue «Entregado». Con una
  devolución, la venta del mostrador ya no se anula.
- **Se anota** un motivo (obligatorio, hasta 200 caracteres) y el dinero como
  en «Devolución del dinero». El Cliente ve qué volvió, cuánto, cuándo, el
  medio y el comprobante; el resto es del personal. Sin correo.
- **La petición dice cuántas devoluciones tenía el pedido** al abrirlo: un
  doble envío de «1 de 3» se rechaza.
- **Reportes:** resta de los ingresos y del margen en la fecha de la
  devolución; la venta queda en la suya. Los gráficos y los rankings siguen
  siendo de lo vendido.
- `movimiento_stock.tipo` pasa de enum a varchar en una base de antes.

**Motivo:** un reporte ya entregado no tiene que cambiar por algo que pasó un
mes después, y sin registro el stock y los ingresos no eran los reales.

### Cierre de caja

*27/12/2026, HU-27, decisiones de Fabio.* Cada Empleado tiene su caja. **Cambia
lo decidido en «Venta en tienda»**, donde el arqueo quedaba fuera.

- **Una por Empleado,** una abierta a la vez; el Administrador tiene la suya si
  vende. El Contador solo ve los cierres.
- **Sin caja abierta hoy no se vende en efectivo.** Con QR, sí.
- **Suman** el monto inicial, las ventas y los ingresos; **restan** los retiros,
  las anulaciones y las devoluciones en efectivo.
- **Primero se cuenta:** el Empleado no ve lo esperado hasta cerrar. Si no
  coincide, el sistema lo dice sin el monto y pide una nota. El Administrador lo
  ve siempre.
- **Al anular o devolver en efectivo,** el Administrador elige la caja abierta de
  la que salió el dinero, o ninguna.
- **Una caja de otro día** solo se puede cerrar: su dueño o el Administrador.
- **Nada se corrige:** un movimiento se compensa con el contrario, y un cierre
  queda como está.
- **Orden de bloqueo:** la caja va después del cliente y del pedido, y antes de
  los productos. **Siempre por su clave:** buscándola y bloqueándola por el
  índice de su dueño, que el cierre cambia, MySQL terminaba en un interbloqueo
  entre vender y cerrar (H2 no lo muestra).

**Motivo:** con una caja por persona, cada diferencia tiene un responsable. Si
quien cuenta ve antes lo esperado, anota ese número y el conteo no prueba nada.

### Listo para retirar y código de retiro

*27/12/2026, HU-28, decisiones de Fabio.* **Cambia «La entrega» de «Pedidos»**
(21/10/2026), que era un solo paso, sin correo ni código.

- **«Listo para retirar» es opcional,** entre «Pagado» y «Entregado». Lo marcan
  el Empleado y el Administrador, no se deshace y envía un correo. Un «Pagado»
  también se entrega.
- **Código de retiro:** 6 números al azar, desde que se paga. Lo ve solo el
  Cliente, en la página de su pedido y en el correo de «listo». El personal lo
  escribe y el sistema dice si coincide; ninguna respuesta del personal lo lleva.
- **Sin el código,** se compara el documento y se anota un motivo obligatorio.
  Queda quién lo entregó y que fue sin código.
- **5 intentos equivocados por pedido.** Después no sirve ni el correcto: solo el
  documento con el motivo.
- **«Por entregar»** (Pagado y Listo para retirar) es la lista de entrada del
  personal, el pagado hace más tiempo primero.
- **En todo lo demás es como «Pagado»:** venta en los reportes, comprobante y
  stock comprometido.
- **La venta del mostrador no lleva código:** se entrega al cobrarla.
- Se guarda como `LISTO`: el nombre completo no entra en `varchar(15)`.

**Motivo:** el Cliente venía sin saber si su pedido estaba preparado, y el número
y el nombre los puede saber otra persona. Si el personal viera el código, no
probaría que se lo dijo el cliente.

### Volver a comprar

*27/12/2026, HU-29, decisiones de Fabio.* En la página de un pedido, «Volver a
comprar» lleva sus productos al carrito.

- **En toda compra hecha:** «Pagado», «Listo para retirar», «Entregado» y
  «Devuelto», en línea o en el mostrador a nombre del Cliente. Los cancelados y
  vencidos no lo necesitan: sus productos ya vuelven al carrito.
- **La cantidad se suma** a la que ya esté, con los topes del carrito (999 por
  línea y 50 líneas).
- **Lo agotado, lo que ya no se vende y lo que cambió de unidad no se agrega:**
  entra lo demás y un aviso nombra cada uno. El precio es el de hoy.

**Motivo:** repetir una compra obligaba a buscar cada producto otra vez. Sumar es
lo que ya hace el carrito, y agregar algo que no se puede comprar solo obligaría
a quitarlo antes de confirmar.

### Envío a domicilio

*29/12/2026, HU-31, decisiones de Fabio.* **Cambia «Solo retiro en la tienda» de
«Pedidos»** (19/10/2026). El Cliente elige al confirmar cómo lo recibe, y paga el
pedido igual que siempre: **la tienda no cobra el envío**.

- **En la ciudad, con un delivery de afuera.** Un Empleado lo llama y le da el
  paquete; el delivery le cobra al Cliente solo la carrera. Se anotan su nombre y
  su teléfono, que el Cliente ve.
- **Fuera de la ciudad, por trufi.** La encomienda la paga la tienda. Se anotan la
  empresa, dónde llega y, si hay, su teléfono.
- **Al salir, el pedido queda cerrado** («Entregado al delivery» o «Enviado por
  trufi»). Por dentro es «Entregado», y los 7 días para devolver corren desde ahí.
- **Compra mínima para el envío por trufi,** opcional: `TIENDA_ENVIO_MINIMO_TRUFI`.
  La ciudad es `TIENDA_ENVIO_CIUDAD` (Montero si no se configura): cada instalación
  pone la suya.
- **Lo que costó la encomienda** se anota como un retiro de la caja (HU-27). La
  pantalla lo recuerda; no va a los reportes.
- **Un solo correo,** «Pedido en camino», cuando sale.
- **Si el Cliente pasa antes por la tienda,** se le entrega con su código. De retiro
  a envío no se cambia después de confirmar.
- **Se recuerda la dirección** del último envío, sin una libreta de direcciones.
- **El reparto propio** (repartidores, zonas, tarifas) queda para cuando el negocio
  crezca.

**Motivo:** la tienda no tiene repartidores, y así envía sin calcular tarifas ni
seguir un viaje que no controla. Cerrar el pedido al salir evita que quede abierto
esperando que alguien avise que llegó. Sin un mínimo, la encomienda de una compra
chica costaría más que lo vendido.

### Proveedores y compras

*29/12/2026, HU-32, decisiones de Fabio.* **Cambia lo decidido en «Inventario»**,
donde los costos y los proveedores quedaban fuera.

- **Solo el Administrador** registra proveedores y compras; el Contador los ve. El
  Empleado sigue con su «Entrada» y no ve costos.
- **La compra se registra cuando llega,** en un paso: sube el stock y el costo del
  producto pasa a ser el de esa compra, no un promedio.
- **Al contado o a crédito,** con una fecha límite opcional. Se paga entera, en
  efectivo o por transferencia. «Vencida» se calcula, no se guarda.
- **En efectivo se elige la caja,** o ninguna, como en las devoluciones.
- **Las entradas sueltas de los últimos 7 días se avisan** al armar la compra, para
  no sumar dos veces. No la impiden.
- **Un error se corrige anulándola entera,** si el stock alcanza. El costo vuelve al
  de antes y el dinero, a su caja si sigue abierta hoy.
- **Un número de factura no se repite** con el mismo proveedor.
- **Editar un producto sin tocar su costo lo conserva:** una compra pudo cambiarlo
  desde que se abrió la pantalla.
- **Orden de bloqueo:** el proveedor o la compra, después la caja y después los
  productos por id.

**Motivo:** el margen de los reportes vale lo que vale el costo cargado, y escrito a
mano se olvida. El de la última compra dice cuánto cuesta reponer y se entiende sin
hacer cuentas.

### Datos de la tienda

*29/12/2026, HU-33, decisiones de Fabio.* **Cambia lo decidido en «Pedidos»**, donde la
dirección y el horario iban en el `.env`.

- **Los carga el Administrador** en «Datos de la tienda»: dirección, horario y WhatsApp,
  los tres opcionales. Las variables `TIENDA_RETIRO_*` dejan de existir.
- **El contacto es solo por WhatsApp,** un celular de Bolivia. Sin teléfono, correo ni
  redes.
- **Los ve quien compra,** en un pie de página y en `/ayuda`, además de en el pedido y en
  los correos. El personal no ve el pie.
- **Si falta la dirección o el horario, el panel avisa** al Administrador, y se sigue
  vendiendo.
- **Las dudas frecuentes están escritas en el código** (`features/ayuda/`): cuando cambia
  una regla de la compra, se cambia también ahí.
- **Una sola fila, con id fijo:** la excepción a los ids autoincrementales, para que no
  pueda haber dos.

**Motivo:** vacíos en el `.env`, nadie se enteraba de que faltaban y el cliente pagaba sin
saber a dónde ir. En una pantalla se cambian en el momento, sin reiniciar.

### Variantes

*31/12/2026 (HU-34; lo decidió Fabio).* Las medidas, colores o potencias de un mismo
producto se unen en un **grupo** (`GrupoVariantes`), que solo tiene un nombre y el dato
que las diferencia. **Cada variante sigue siendo un `Producto`.**

- **Motivo:** el carrito, los pedidos, el inventario, las compras y los reportes ya
  trabajan por producto, y siguen igual. Además sirve para lo ya cargado.
- **Un solo dato por grupo.** Con dos (medida y color) haría falta una tabla de
  combinaciones que una ferretería casi no usa.
- **La tarjeta del catálogo se arma en Java,** no en la consulta: la base devuelve una
  fila liviana por producto que cumple los filtros, ya en orden, y `TarjetasPorGrupo` deja
  una por grupo. En SQL habría que repetir los filtros y el precio con descuento dentro de
  cada comparación. Alcanza para miles de productos, igual que el buscador.
- **Las variantes pueden ser de categorías distintas.** En la portada y en «Más de…», el
  grupo sale entero en cada categoría donde tenga una disponible.
- **La representa la disponible más barata,** para que «Desde» sea un precio que se puede
  pagar hoy.
- **Al guardar un grupo se bloquean sus productos,** por id ascendente: Hibernate escribe
  la fila entera, y sin el bloqueo una venta simultánea perdería su descuento del stock.

### Opiniones

*31/12/2026 (HU-35; lo decidió Fabio).* Opina solo quien recibió el producto: 1 a 5
estrellas y un comentario opcional, una vez por producto.

- **Se publica en el acto** y el Administrador oculta la que haga falta. Con aprobación
  previa, las opiniones quedarían esperando a una persona.
- **«Ana P.» y no el nombre completo:** la página es pública y la leen los buscadores.
- **Las variantes de un grupo comparten opiniones;** separadas, casi todas quedarían vacías.
- **Cuenta un pedido entregado o devuelto.** Quien devolvió por una falla también lo usó.
- **La oculta no se cambia ni se borra** desde la cuenta del Cliente: borrarla y escribirla
  otra vez la volvería a publicar.
- **En el panel avisan solo las de 1 o 2 estrellas** sin respuesta: las demás no la
  necesitan.
