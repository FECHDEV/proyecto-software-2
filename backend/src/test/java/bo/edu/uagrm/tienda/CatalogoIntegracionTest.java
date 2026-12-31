package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.entity.Descuento;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.DescuentoRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;
import bo.edu.uagrm.tienda.service.FormatoModeloTest;

// HU-09: la API pública del catálogo, sin sesión
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CatalogoIntegracionTest {

	private static final String PRODUCTOS = "/api/productos";

	@Autowired
	private MockMvcTester mvc;

	@Autowired
	private AdministradorInicial administradorInicial;

	@Autowired
	private MovimientoStockRepository movimientoRepository;

	@Autowired
	private ProductoRepository productoRepository;

	@Autowired
	private CategoriaRepository categoriaRepository;

	@Autowired
	private DescuentoRepository descuentoRepository;

	@Autowired
	private UsuarioRepository usuarioRepository;

	@Autowired
	private Clock clock;

	private String admin;
	private Integer herramientas;
	private Integer jardin;

	@BeforeEach
	void preparar() throws Exception {
		// La H2 es compartida y otro contexto pudo recrearla sin el administrador inicial
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		MvcTestResult sesion = mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"admin@tienda.test\",\"contrasena\":\"clave-admin-pruebas\"}").exchange();
		admin = JsonPath.read(sesion.getResponse().getContentAsString(), "$.token");
		herramientas = id(enviar("/api/gestion/categorias", "{\"nombre\":\"Herramientas\"}"), "$.idCategoria");
		jardin = id(enviar("/api/gestion/categorias", "{\"nombre\":\"Jardín\"}"), "$.idCategoria");
	}

	@AfterEach
	void limpiar() {
		movimientoRepository.deleteAll();
		descuentoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
	}

	private MvcTestResult enviar(String uri, String cuerpo, Object... variables) {
		return mvc.post().uri(uri, variables).header(HttpHeaders.AUTHORIZATION, "Bearer " + admin)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
	}

	private static Integer id(MvcTestResult resultado, String ruta) throws Exception {
		assertThat(resultado.getResponse().getStatus()).isLessThan(300);
		return JsonPath.read(resultado.getResponse().getContentAsString(), ruta);
	}

	// Un producto con su stock; con stock 0 queda agotado
	private Integer producto(String nombre, String marca, Integer categoria, String precio, int stock,
			boolean destacado) throws Exception {
		Integer idProducto = id(enviar("/api/gestion/productos", """
				{"nombre":"%s","marca":%s,"idCategoria":%d,"unidad":"UNIDAD","precio":%s,"destacado":%b}"""
				.formatted(nombre, marca == null ? "null" : "\"" + marca + "\"", categoria, precio, destacado)),
				"$.idProducto");
		if (stock > 0) {
			assertThat(enviar("/api/inventario/{id}/entradas", "{\"cantidad\":%d}".formatted(stock), idProducto))
					.hasStatus(HttpStatus.CREATED);
		}
		return idProducto;
	}

	private MvcTestResult get(String uri, Object... variables) {
		return mvc.get().uri(uri, variables).exchange();
	}

	private static List<String> nombres(MvcTestResult resultado, String ruta) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), ruta);
	}

	// --- HU-24: el precio con descuento en el catálogo y el detalle ---

	private LocalDate hoy() {
		return LocalDate.now(clock);
	}

	// Directo en la base: la gestión de descuentos se prueba en DescuentosIntegracionTest
	private void descuentoDeProducto(Integer idProducto, int porcentaje, LocalDate inicio, LocalDate fin) {
		descuentoRepository.save(Descuento.deProducto(productoRepository.findById(idProducto.longValue()).orElseThrow(),
				porcentaje, inicio, fin, usuarioRepository.findByCorreo("admin@tienda.test").orElseThrow(),
				LocalDateTime.now(clock)));
	}

	private void descuentoDeCategoria(Integer idCategoria, int porcentaje, LocalDate inicio, LocalDate fin) {
		descuentoRepository.save(Descuento.deCategoria(
				categoriaRepository.findById(idCategoria.longValue()).orElseThrow(), porcentaje, inicio, fin,
				usuarioRepository.findByCorreo("admin@tienda.test").orElseThrow(), LocalDateTime.now(clock)));
	}

	// HU-24 RF-13, escenario «Filtrar por precio»: el rastrillo de Bs 100 con −15 % entra en «hasta 90»
	@Test
	void filtroHastaNoventaIncluyeElDeCienConQuince() throws Exception {
		Integer rastrillo = producto("Rastrillo", null, jardin, "100.00", 3, false);
		producto("Pala", null, jardin, "95.00", 3, false);
		descuentoDeProducto(rastrillo, 15, hoy(), hoy().plusDays(2));

		assertThat(nombres(get(PRODUCTOS + "?precioMax=90"), "$.contenido[*].nombre")).containsExactly("Rastrillo");
		assertThat(nombres(get(PRODUCTOS + "?precioMin=90"), "$.contenido[*].nombre")).containsExactly("Pala");
	}

	// HU-24 RF-13: el orden por precio usa el precio con descuento, en los dos sentidos; el de la categoría también
	@Test
	void ordenPorPrecioUsaElPrecioConDescuento() throws Exception {
		producto("Pala", null, jardin, "95.00", 3, false);
		producto("Rastrillo", null, jardin, "100.00", 3, false);
		producto("Martillo", null, herramientas, "120.00", 3, false);
		descuentoDeCategoria(herramientas, 50, hoy(), hoy().plusDays(2));
		descuentoDeProducto(id(get(PRODUCTOS + "?q=rastrillo"), "$.contenido[0].idProducto"), 10, hoy(),
				hoy().plusDays(2));

		assertThat(nombres(get(PRODUCTOS + "?orden=PRECIO_ASC"), "$.contenido[*].nombre"))
				.containsExactly("Martillo", "Rastrillo", "Pala");
		assertThat(nombres(get(PRODUCTOS + "?orden=PRECIO_DESC"), "$.contenido[*].nombre"))
				.containsExactly("Pala", "Rastrillo", "Martillo");
	}

	// HU-24 RF-8, RF-13: la consulta redondea como PrecioDeVenta (4,50 al −15 % es 3,83) y respeta el piso de 0,01
	@Test
	void laConsultaRedondeaIgualQuePrecioDeVenta() throws Exception {
		Integer cable = producto("Cable", null, herramientas, "4.50", 3, false);
		Integer clavo = producto("Clavo", null, herramientas, "0.01", 3, false);
		descuentoDeProducto(cable, 15, hoy(), hoy().plusDays(2));
		descuentoDeProducto(clavo, 90, hoy(), hoy().plusDays(2));

		assertThat(nombres(get(PRODUCTOS + "?precioMin=3.83&precioMax=3.83"), "$.contenido[*].nombre"))
				.containsExactly("Cable");
		assertThat(nombres(get(PRODUCTOS + "?precioMin=3.84"), "$.contenido[*].nombre")).doesNotContain("Cable");
		assertThat(nombres(get(PRODUCTOS + "?precioMax=0.01"), "$.contenido[*].nombre")).containsExactly("Clavo");
	}

	// HU-24 RF-13 (regresión de HU-09): con el orden por precio, los agotados siguen al final y el conteo no cambia
	@Test
	void agotadosAlFinalYConteoConElOrdenPorPrecio() throws Exception {
		producto("Pala", null, jardin, "10.00", 0, false);
		Integer rastrillo = producto("Rastrillo", null, jardin, "100.00", 3, false);
		producto("Azada", null, jardin, "50.00", 3, false);
		descuentoDeProducto(rastrillo, 60, hoy(), hoy().plusDays(2));

		MvcTestResult resultado = get(PRODUCTOS + "?orden=PRECIO_ASC");

		assertThat(nombres(resultado, "$.contenido[*].nombre")).containsExactly("Rastrillo", "Azada", "Pala");
		assertThat(resultado).bodyJson().extractingPath("$.totalElementos").isEqualTo(3);
	}

	// HU-24 RF-12: precio es lo que se cobra; con descuento, también el normal y el porcentaje
	@Test
	void tarjetaYDetalleConDescuentoDanCobradoNormalYPorcentaje() throws Exception {
		Integer pala = producto("Pala", null, jardin, "100.00", 3, true);
		descuentoDeProducto(pala, 15, hoy(), hoy().plusDays(2));

		MvcTestResult catalogo = get(PRODUCTOS);
		assertThat(catalogo).bodyJson().extractingPath("$.contenido[0].precio").isEqualTo(85.0);
		assertThat(catalogo).bodyJson().extractingPath("$.contenido[0].precioNormal").isEqualTo(100.0);
		assertThat(catalogo).bodyJson().extractingPath("$.contenido[0].descuento").isEqualTo(15);

		MvcTestResult detalle = get(PRODUCTOS + "/{id}", pala);
		assertThat(detalle).bodyJson().extractingPath("$.precio").isEqualTo(85.0);
		assertThat(detalle).bodyJson().extractingPath("$.precioNormal").isEqualTo(100.0);
		assertThat(detalle).bodyJson().extractingPath("$.descuento").isEqualTo(15);

		MvcTestResult portada = get(PRODUCTOS + "/portada");
		assertThat(portada).bodyJson().extractingPath("$.destacados[0].precio").isEqualTo(85.0);
	}

	// HU-24 RF-12, RF-9: el de la categoría también, y gana el mayor
	@Test
	void elDeLaCategoriaYElDelProductoGanaElMayor() throws Exception {
		Integer pala = producto("Pala", null, jardin, "100.00", 3, false);
		Integer rastrillo = producto("Rastrillo", null, jardin, "40.00", 3, false);
		descuentoDeCategoria(jardin, 10, hoy(), hoy().plusDays(2));
		descuentoDeProducto(pala, 25, hoy(), hoy().plusDays(2));

		assertThat(get(PRODUCTOS + "/{id}", pala)).bodyJson().extractingPath("$.descuento").isEqualTo(25);
		assertThat(get(PRODUCTOS + "/{id}", rastrillo)).bodyJson().extractingPath("$.precio").isEqualTo(36.0);
	}

	// HU-24 RF-12: sin descuento, el precio de siempre y los campos nuevos nulos
	@Test
	void sinDescuentoPrecioNormalYDescuentoNulos() throws Exception {
		Integer pala = producto("Pala", null, jardin, "100.00", 3, false);

		MvcTestResult detalle = get(PRODUCTOS + "/{id}", pala);

		assertThat(detalle).bodyJson().extractingPath("$.precio").isEqualTo(100.0);
		assertThat(detalle).bodyJson().extractingPath("$.precioNormal").isNull();
		assertThat(detalle).bodyJson().extractingPath("$.descuento").isNull();
		assertThat(detalle).bodyJson().extractingPath("$.finDescuento").isNull();
	}

	// HU-24 RF-12: el catálogo no muestra el costo ni quién creó el descuento
	@Test
	void noExponeElCostoNiQuienCreoElDescuento() throws Exception {
		Integer pala = producto("Pala", null, jardin, "100.00", 3, false);
		descuentoDeProducto(pala, 15, hoy(), hoy().plusDays(2));

		String detalle = get(PRODUCTOS + "/{id}", pala).getResponse().getContentAsString();
		String catalogo = get(PRODUCTOS).getResponse().getContentAsString();

		assertThat(detalle).doesNotContain("costo", "creadoPor", "admin@tienda.test");
		assertThat(catalogo).doesNotContain("costo", "creadoPor", "admin@tienda.test");
	}

	// HU-24 RF-10: el día después del fin vuelve el precio normal; uno que todavía no empezó tampoco se aplica
	@Test
	void alDiaSiguienteDelFinVuelveElPrecioNormal() throws Exception {
		Integer pala = producto("Pala", null, jardin, "100.00", 3, false);
		descuentoDeProducto(pala, 15, hoy().minusDays(5), hoy().minusDays(1));
		descuentoDeProducto(pala, 30, hoy().plusDays(1), hoy().plusDays(3));

		MvcTestResult detalle = get(PRODUCTOS + "/{id}", pala);

		assertThat(detalle).bodyJson().extractingPath("$.precio").isEqualTo(100.0);
		assertThat(detalle).bodyJson().extractingPath("$.descuento").isNull();
	}

	// HU-24 RF-14: el detalle trae el último día del descuento, para la validez del precio en los buscadores
	@Test
	void elDetalleTraeElFinDelDescuento() throws Exception {
		Integer pala = producto("Pala", null, jardin, "100.00", 3, false);
		descuentoDeProducto(pala, 15, hoy(), hoy().plusDays(4));

		assertThat(get(PRODUCTOS + "/{id}", pala)).bodyJson().extractingPath("$.finDescuento")
				.isEqualTo(hoy().plusDays(4).toString());
	}

	// Caso límite: el descuento de una categoría oculta queda guardado; sus productos no se listan
	@Test
	void categoriaOcultaConDescuentoNoSeLista() throws Exception {
		producto("Pala", null, jardin, "100.00", 3, false);
		descuentoDeCategoria(jardin, 15, hoy(), hoy().plusDays(2));
		assertThat(mvc.put().uri("/api/gestion/categorias/{id}/visible", jardin)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"visible\":false}").exchange()).hasStatus(HttpStatus.OK);

		assertThat(nombres(get(PRODUCTOS), "$.contenido[*].nombre")).isEmpty();
		assertThat(descuentoRepository.count()).isEqualTo(1);
	}

	// HU-09 RF-1
	@Test
	void catalogoSinSesionResponde200() throws Exception {
		producto("Pala", null, jardin, "50.00", 3, false);

		MvcTestResult resultado = get(PRODUCTOS);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(nombres(resultado, "$.contenido[*].nombre")).containsExactly("Pala");
		assertThat(get(PRODUCTOS + "/portada")).hasStatus(HttpStatus.OK);
		assertThat(get(PRODUCTOS + "/marcas")).hasStatus(HttpStatus.OK);
	}

	// HU-09 RF-1: un token vencido o basura no corta la tienda
	@Test
	void conTokenVencidoResponde200() {
		assertThat(mvc.get().uri(PRODUCTOS).header(HttpHeaders.AUTHORIZATION, "Bearer token.vencido.basura")
				.exchange()).hasStatus(HttpStatus.OK);
	}

	// HU-09 RF-3, RF-4
	@Test
	void portadaArmaDestacadosRecientesYCategoriasConHastaDoce() throws Exception {
		for (int i = 1; i <= 13; i++) {
			producto("Herramienta %02d".formatted(i), null, herramientas, "10.00", 2, i == 1);
		}
		producto("Pala", null, jardin, "50.00", 3, false);

		MvcTestResult portada = get(PRODUCTOS + "/portada");

		assertThat(portada).hasStatus(HttpStatus.OK);
		assertThat(nombres(portada, "$.destacados[*].nombre")).containsExactly("Herramienta 01");
		assertThat(nombres(portada, "$.recientes[*].nombre")).hasSize(12).startsWith("Pala", "Herramienta 13");
		assertThat(nombres(portada, "$.categorias[*].nombre")).containsExactly("Herramientas", "Jardín");
		assertThat(nombres(portada, "$.categorias[0].productos[*].nombre")).hasSize(12)
				.startsWith("Herramienta 13").doesNotContain("Herramienta 01");
		assertThat(nombres(portada, "$.categorias[1].productos[*].nombre")).containsExactly("Pala");
	}

	// HU-09 RF-3, RF-4
	@Test
	void portadaSinDestacadosNoTraeLaSeccion() throws Exception {
		producto("Pala", null, jardin, "50.00", 3, false);

		assertThat(nombres(get(PRODUCTOS + "/portada"), "$.destacados")).isEmpty();
	}

	// HU-09 RF-3, RF-7
	@Test
	void portadaOmiteCategoriasSinDisponibles() throws Exception {
		producto("Taladro", null, herramientas, "420.00", 0, true);
		producto("Pala", null, jardin, "50.00", 3, false);

		MvcTestResult portada = get(PRODUCTOS + "/portada");

		assertThat(nombres(portada, "$.destacados")).isEmpty();
		assertThat(nombres(portada, "$.recientes[*].nombre")).containsExactly("Pala");
		assertThat(nombres(portada, "$.categorias[*].nombre")).containsExactly("Jardín");
	}

	// HU-09 RF-11, RF-12
	@Test
	void listaDe24ConTotalYPaginaMasAllaVacia() throws Exception {
		for (int i = 1; i <= 25; i++) {
			producto("Producto %02d".formatted(i), null, jardin, "10.00", 1, false);
		}

		MvcTestResult primera = get(PRODUCTOS);
		assertThat(primera).bodyJson().extractingPath("$.contenido").asArray().hasSize(24);
		assertThat(primera).bodyJson().extractingPath("$.totalElementos").isEqualTo(25);
		assertThat(primera).bodyJson().extractingPath("$.totalPaginas").isEqualTo(2);
		assertThat(get(PRODUCTOS + "?pagina=1")).bodyJson().extractingPath("$.contenido").asArray().hasSize(1);
		assertThat(get(PRODUCTOS + "?pagina=7")).bodyJson().extractingPath("$.contenido").asArray().isEmpty();
	}

	// HU-09 RF-15
	@Test
	void tarjetaNoExponeStockNiDatosDeGestion() throws Exception {
		producto("Pala", "Truper", jardin, "50.00", 3, true);
		producto("Azada", null, jardin, "40.00", 0, false);

		MvcTestResult resultado = get(PRODUCTOS + "?orden=NOMBRE");

		Map<String, Object> tarjeta = JsonPath.read(resultado.getResponse().getContentAsString(), "$.contenido[0]");
		assertThat(tarjeta).containsOnlyKeys("idProducto", "nombre", "marca", "precio", "precioNormal", "descuento",
				"unidad", "imagenPrincipal", "disponible", "conModelo",
				"variantes", "dato", "desde");
		assertThat(tarjeta).containsEntry("nombre", "Pala").containsEntry("disponible", true);
		assertThat(nombres(resultado, "$.contenido[*].disponible")).isEqualTo(List.of(true, false));
		assertThat(resultado.getResponse().getContentAsString()).doesNotContain("stock", "activo", "destacado",
				"fechaAlta");
	}

	// HU-09 RF-13, RF-14
	@Test
	void parametrosInvalidosResponden400() {
		for (String consulta : List.of("pagina=abc", "orden=xyz", "categoria=abc", "precioMin=1,2,3", "precioMin=-1",
				"precioMax=100000", "precioMin=1.234", "precioMin=200&precioMax=100", "q=" + "a".repeat(101))) {
			assertThat(get(PRODUCTOS + "?" + consulta)).as(consulta).hasStatus(HttpStatus.BAD_REQUEST);
		}
		assertThat(get(PRODUCTOS + "?pagina=-3")).hasStatus(HttpStatus.OK);
		// Una página tan alta que su desplazamiento no entra en un int: vacía, no 500
		assertThat(get(PRODUCTOS + "?pagina=100000000")).bodyJson().extractingPath("$.contenido").asArray().isEmpty();
		assertThat(get(PRODUCTOS + "?q=" + "a".repeat(100))).hasStatus(HttpStatus.OK);
	}

	// HU-09 RF-2, RF-12
	@Test
	void categoriaInexistenteUOcultaDevuelveVacio() throws Exception {
		producto("Pala", null, jardin, "50.00", 3, false);
		assertThat(mvc.put().uri("/api/gestion/categorias/{id}/visible", jardin)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"visible\":false}").exchange()).hasStatus(HttpStatus.OK);

		for (Object categoria : List.of(jardin, 999_999)) {
			MvcTestResult resultado = get(PRODUCTOS + "?categoria={id}", categoria);
			assertThat(resultado).hasStatus(HttpStatus.OK);
			assertThat(nombres(resultado, "$.contenido")).isEmpty();
		}
	}

	// HU-09 RF-8, RF-9
	@Test
	void buscaSinTildesYFiltraPorMarca() throws Exception {
		producto("Martillo de carpintería", "Truper", herramientas, "85.00", 3, false);
		producto("Regadera", "Tramontina", jardin, "35.00", 3, false);

		assertThat(nombres(get(PRODUCTOS + "?q= MARTÍLLO  de "), "$.contenido[*].nombre"))
				.containsExactly("Martillo de carpintería");
		assertThat(nombres(get(PRODUCTOS + "?marca=TRAMONTINA"), "$.contenido[*].nombre")).containsExactly("Regadera");
		assertThat(nombres(get(PRODUCTOS + "?q=%25"), "$.contenido")).isEmpty();
	}

	// HU-09 RF-18: la categoría cuenta, con el nombre que tiene ahora; y se combina con los filtros
	@Test
	void buscaPorPalabrasYPorLaCategoria() throws Exception {
		producto("Taladro atornillador inalámbrico", null, herramientas, "480.00", 3, false);
		producto("Maceta de barro", null, jardin, "30.00", 3, false);

		assertThat(nombres(get(PRODUCTOS + "?q=inalambricos taladro"), "$.contenido[*].nombre"))
				.containsExactly("Taladro atornillador inalámbrico");
		assertThat(nombres(get(PRODUCTOS + "?q=jardin macetas"), "$.contenido[*].nombre"))
				.containsExactly("Maceta de barro");
		assertThat(nombres(get(PRODUCTOS + "?q=maceta&categoria={id}", herramientas), "$.contenido")).isEmpty();

		assertThat(mvc.put().uri("/api/gestion/categorias/{id}", jardin)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"nombre\":\"Patio\"}").exchange()).hasStatus(HttpStatus.OK);
		assertThat(nombres(get(PRODUCTOS + "?q=patio"), "$.contenido[*].nombre")).containsExactly("Maceta de barro");
		assertThat(nombres(get(PRODUCTOS + "?q=jardin"), "$.contenido")).isEmpty();
	}

	// HU-09 RF-21: el personal busca igual, y cada pantalla sigue listando los suyos
	@Test
	void elPersonalBuscaIgualQueElCatalogo() throws Exception {
		producto("Destornillador plano", null, herramientas, "18.00", 3, false);
		desactivar(producto("Destornillador estrella", null, herramientas, "18.00", 0, false));

		for (String uri : List.of("/api/gestion/productos?texto=", "/api/inventario?texto=")) {
			assertThat(nombres(conSesion(uri + "desarmadores"), "$.contenido[*].nombre")).as(uri)
					.containsExactlyInAnyOrder("Destornillador plano", "Destornillador estrella");
			assertThat(nombres(conSesion(uri + "desarmador plano"), "$.contenido[*].nombre")).as(uri)
					.containsExactly("Destornillador plano");
			assertThat(nombres(conSesion(uri + " "), "$.contenido")).as(uri).hasSize(2);
		}
		assertThat(nombres(conSesion("/api/ventas/productos?texto=desarmadores"), "$[*].nombre"))
				.containsExactly("Destornillador plano");
		assertThat(nombres(conSesion("/api/compras/productos?texto=desarmadores"), "$[*].nombre"))
				.containsExactly("Destornillador estrella", "Destornillador plano");
	}

	private MvcTestResult conSesion(String uri) {
		return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).exchange();
	}

	// HU-09 RF-9
	@Test
	void marcasDelCatalogo() throws Exception {
		producto("Pala", "Truper", jardin, "50.00", 3, false);
		producto("Regadera", "Tramontina", jardin, "35.00", 0, false);

		assertThat(nombres(get(PRODUCTOS + "/marcas"), "$")).containsExactly("Tramontina", "Truper");
	}

	// --- HU-10: detalle del producto ---

	private void desactivar(Integer idProducto) {
		assertThat(mvc.put().uri("/api/gestion/productos/{id}/activo", idProducto)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"activo\":false}").exchange()).hasStatus(HttpStatus.OK);
	}

	// HU-10 RF-1, RF-2
	@Test
	void detalleSinSesionConTodosLosDatos() throws Exception {
		Integer taladro = id(enviar("/api/gestion/productos", """
				{"nombre":"Taladro percutor 750 W","marca":"Bosch","descripcion":"Para concreto.","idCategoria":%d,
				 "unidad":"UNIDAD","precio":420.00,
				 "ficha":[{"nombre":"Potencia","valor":"750 W"},{"nombre":"Mandril","valor":"13 mm"}]}""".formatted(herramientas)),
				"$.idProducto");

		MvcTestResult resultado = get(PRODUCTOS + "/{id}", taladro);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		String json = resultado.getResponse().getContentAsString();
		assertThat((String) JsonPath.read(json, "$.nombre")).isEqualTo("Taladro percutor 750 W");
		assertThat((String) JsonPath.read(json, "$.marca")).isEqualTo("Bosch");
		assertThat((String) JsonPath.read(json, "$.codigo")).startsWith("HER-");
		assertThat((Integer) JsonPath.read(json, "$.idCategoria")).isEqualTo(herramientas);
		assertThat((String) JsonPath.read(json, "$.categoria")).isEqualTo("Herramientas");
		assertThat((Double) JsonPath.read(json, "$.precio")).isEqualTo(420.0);
		assertThat((String) JsonPath.read(json, "$.unidad")).isEqualTo("UNIDAD");
		assertThat((String) JsonPath.read(json, "$.descripcion")).isEqualTo("Para concreto.");
		assertThat(nombres(resultado, "$.ficha[*].nombre")).containsExactly("Potencia", "Mandril");
		assertThat(nombres(resultado, "$.ficha[*].valor")).containsExactly("750 W", "13 mm");
		assertThat(nombres(resultado, "$.imagenes")).isEmpty();
	}

	// HU-10 RF-4
	@Test
	void detalleNoExponeStockNiDatosDeGestion() throws Exception {
		Integer pala = producto("Pala", "Truper", jardin, "50.00", 3, true);
		producto("Rastrillo", null, jardin, "40.00", 2, true);

		String json = get(PRODUCTOS + "/{id}", pala).getResponse().getContentAsString();

		assertThat(nombres(get(PRODUCTOS + "/{id}", pala), "$.relacionados[*].nombre")).containsExactly("Rastrillo");

		Map<String, Object> detalle = JsonPath.read(json, "$");
		assertThat(detalle).containsOnlyKeys("idProducto", "codigo", "nombre", "marca", "idCategoria", "categoria",
				"precio", "precioNormal", "descuento", "finDescuento", "unidad", "descripcion", "ficha", "imagenes",
				"disponible", "modelo", "variantes", "opiniones",
				"relacionados");
		// Del modelo, solo el archivo: su peso es de la gestión (HU-16 RF-1)
		assertThat(json).doesNotContain("stock", "activo", "destacado", "fechaAlta", "peso");
	}

	// HU-10 RF-4
	@Test
	void detalleDiceSiHayStock() throws Exception {
		Integer pala = producto("Pala", null, jardin, "50.00", 3, false);
		Integer azada = producto("Azada", null, jardin, "40.00", 0, false);

		assertThat((Boolean) JsonPath.read(get(PRODUCTOS + "/{id}", pala).getResponse().getContentAsString(),
				"$.disponible")).isTrue();
		MvcTestResult agotada = get(PRODUCTOS + "/{id}", azada);
		assertThat(agotada).hasStatus(HttpStatus.OK);
		assertThat((Boolean) JsonPath.read(agotada.getResponse().getContentAsString(), "$.disponible")).isFalse();
	}

	// HU-10 RF-7
	@Test
	void relacionadosDeLaCategoriaSinElProductoNiAgotados() throws Exception {
		Integer taladro = producto("Taladro", null, herramientas, "420.00", 3, false);
		producto("Martillo", null, herramientas, "85.00", 3, false);
		producto("Sierra", null, herramientas, "120.00", 0, false);
		producto("Pala", null, jardin, "50.00", 3, false);

		assertThat(nombres(get(PRODUCTOS + "/{id}", taladro), "$.relacionados[*].nombre")).containsExactly("Martillo");
	}

	// HU-10 RF-7
	@Test
	void relacionadosHastaDoce() throws Exception {
		Integer taladro = producto("Taladro", null, herramientas, "420.00", 3, false);
		for (int i = 0; i < 13; i++) {
			producto("Llave " + i, null, herramientas, "10.00", 1, false);
		}

		List<String> relacionados = nombres(get(PRODUCTOS + "/{id}", taladro), "$.relacionados[*].nombre");

		assertThat(relacionados).hasSize(12).doesNotContain("Taladro").first().isEqualTo("Llave 12");
	}

	// --- HU-16: el modelo 3D en el catálogo público ---

	private String subirModelo(Integer idProducto) throws Exception {
		MvcTestResult subido = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
				.multipart(HttpMethod.PUT, "/api/gestion/productos/{id}/modelo", idProducto)
				.file(new MockMultipartFile("modelo", "martillo.glb", "model/gltf-binary", FormatoModeloTest.glb(256)))
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin));
		assertThat(subido).hasStatus(HttpStatus.OK);
		return JsonPath.read(subido.getResponse().getContentAsString(), "$.modelo.archivo");
	}

	// HU-16 RF-1
	@Test
	void detalleTraeElModeloSiTiene() throws Exception {
		Integer martillo = producto("Martillo", null, herramientas, "85.00", 3, false);
		String archivo = subirModelo(martillo);

		MvcTestResult resultado = get(PRODUCTOS + "/{id}", martillo);

		assertThat((String) JsonPath.read(resultado.getResponse().getContentAsString(), "$.modelo")).isEqualTo(archivo);
		assertThat(get(PRODUCTOS + "/{id}/modelo/{archivo}", martillo, archivo)).hasStatus(HttpStatus.OK);
	}

	// HU-16 RF-1
	@Test
	void detalleSinModeloTraeNull() throws Exception {
		Integer pala = producto("Pala", null, jardin, "50.00", 3, false);

		Map<String, Object> detalle = JsonPath.read(get(PRODUCTOS + "/{id}", pala).getResponse().getContentAsString(),
				"$");

		assertThat(detalle).containsEntry("modelo", null);
	}

	// HU-16 RF-2: el catálogo, la portada y «Más de…» del detalle
	@Test
	void tarjetasDicenSiTienenModelo() throws Exception {
		Integer martillo = producto("Martillo", null, herramientas, "85.00", 3, true);
		Integer llave = producto("Llave", null, herramientas, "30.00", 3, true);
		subirModelo(martillo);

		MvcTestResult catalogo = get(PRODUCTOS + "?orden=NOMBRE");
		assertThat(nombres(catalogo, "$.contenido[*].nombre")).containsExactly("Llave", "Martillo");
		assertThat(nombres(catalogo, "$.contenido[*].conModelo")).isEqualTo(List.of(false, true));

		MvcTestResult portada = get(PRODUCTOS + "/portada");
		assertThat(nombres(portada, "$.destacados[?(@.nombre == 'Martillo')].conModelo")).isEqualTo(List.of(true));
		assertThat(nombres(portada, "$.destacados[?(@.nombre == 'Llave')].conModelo")).isEqualTo(List.of(false));

		assertThat(nombres(get(PRODUCTOS + "/{id}", llave), "$.relacionados[*].conModelo")).isEqualTo(List.of(true));
	}

	// HU-10 RF-8: los tres casos responden igual
	@Test
	void inactivoOcultoEInexistenteResponden404() throws Exception {
		Integer rastrillo = producto("Rastrillo", null, jardin, "40.00", 3, false);
		desactivar(rastrillo);
		Integer taladro = producto("Taladro", null, herramientas, "420.00", 3, false);
		assertThat(mvc.put().uri("/api/gestion/categorias/{id}/visible", herramientas)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"visible\":false}").exchange()).hasStatus(HttpStatus.OK);

		for (Object idProducto : List.of(rastrillo, taladro, 999_999)) {
			MvcTestResult resultado = get(PRODUCTOS + "/{id}", idProducto);
			assertThat(resultado).as("producto %s", idProducto).hasStatus(HttpStatus.NOT_FOUND);
			String json = resultado.getResponse().getContentAsString();
			assertThat((String) JsonPath.read(json, "$.codigo")).isEqualTo("PRODUCTO_NO_ENCONTRADO");
			assertThat((String) JsonPath.read(json, "$.detail")).isEqualTo("No existe el producto indicado.");
		}
	}

	// HU-10 RF-9: un id que no es un número no llega a la base
	@Test
	void idQueNoEsNumeroResponde400() {
		for (String id : List.of("abc", "1.5", "99999999999999999999")) {
			assertThat(get(PRODUCTOS + "/" + id)).as(id).hasStatus(HttpStatus.BAD_REQUEST);
		}
		assertThat(get(PRODUCTOS + "/-1")).hasStatus(HttpStatus.NOT_FOUND);
	}

	// --- Buscadores (plan 2026-11-07-seo) ---

	// El mapa del sitio: la portada, el catálogo y cada producto que el catálogo muestra, también agotado; ni los
	// desactivados ni los de una categoría oculta. Sin sesión y con la dirección pública del sitio
	@Test
	void mapaDelSitioConLosProductosPublicos() throws Exception {
		Integer martillo = producto("Martillo", null, herramientas, "85.00", 3, false);
		Integer agotado = producto("Serrucho", null, herramientas, "60.00", 0, false);
		Integer desactivado = producto("Taladro", null, herramientas, "400.00", 2, false);
		desactivar(desactivado);
		Integer oculto = producto("Pala", null, jardin, "50.00", 3, false);
		assertThat(mvc.put().uri("/api/gestion/categorias/{id}/visible", jardin)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"visible\":false}").exchange()).hasStatus(HttpStatus.OK);

		MvcTestResult mapa = get("/api/sitemap.xml");

		assertThat(mapa).hasStatus(HttpStatus.OK);
		assertThat(mapa.getResponse().getContentType()).startsWith("application/xml");
		String xml = mapa.getResponse().getContentAsString();
		assertThat(xml).startsWith("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
				.contains("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">")
				.contains("<loc>http://localhost:4200/</loc>", "<loc>http://localhost:4200/catalogo</loc>",
						"<loc>http://localhost:4200/ayuda</loc>",
						"<loc>http://localhost:4200/producto/" + martillo + "</loc>",
						"<loc>http://localhost:4200/producto/" + agotado + "</loc>")
				.doesNotContain("/producto/" + desactivado + "<", "/producto/" + oculto + "<");
	}
}
