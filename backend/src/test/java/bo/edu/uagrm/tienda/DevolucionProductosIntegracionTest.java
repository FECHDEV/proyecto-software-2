package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.PedidoIntegracionTest.RelojDePrueba;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.CobroRepository;
import bo.edu.uagrm.tienda.repository.LineaCarritoRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;
import bo.edu.uagrm.tienda.service.ConciliacionDePagos;
import bo.edu.uagrm.tienda.service.pago.EstadoDelCobro;
import bo.edu.uagrm.tienda.service.pago.SimuladorDePago;

// HU-26: el Administrador registra los productos que volvieron de un pedido entregado, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DevolucionProductosIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String PEDIDOS = "/api/pedidos";
	private static final String DESPACHO = "/api/despacho/pedidos";
	private static final String EFECTIVO = "\"medio\":\"EFECTIVO\"";
	private static final List<String> CORREOS = List.of("ana.hu26@mail.com", "beto.hu26@mail.com",
			"emp.hu26@mail.com", "conta.hu26@mail.com");

	@TestConfiguration
	static class ConReloj {

		@Bean
		@Primary
		RelojDePrueba relojDePrueba() {
			return new RelojDePrueba();
		}
	}

	@Autowired
	private MockMvcTester mvc;

	@Autowired
	private AdministradorInicial administradorInicial;

	@Autowired
	private RelojDePrueba reloj;

	@Autowired
	private SimuladorDePago simulador;

	@Autowired
	private ConciliacionDePagos conciliacion;

	@Autowired
	private CobroRepository cobroRepository;

	@Autowired
	private LineaCarritoRepository lineaRepository;

	@Autowired
	private MovimientoStockRepository movimientoRepository;

	@Autowired
	private PedidoRepository pedidoRepository;

	@Autowired
	private ProductoRepository productoRepository;

	@Autowired
	private CategoriaRepository categoriaRepository;

	@Autowired
	private UsuarioRepository usuarioRepository;

	// HU-23: las ventas del mostrador de prueba
	@Autowired
	private org.springframework.transaction.PlatformTransactionManager transacciones;

	private String admin;
	private String ana;
	private String empleado;
	private String contador;
	private Integer herramientas;
	private Integer martillo;

	@BeforeEach
	void preparar() throws Exception {
		// La H2 es compartida y otro contexto pudo recrearla sin el administrador inicial
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token(ADMIN, CLAVE_ADMIN);
		ana = cuentaCon("ana.hu26@mail.com", "Ana", null);
		empleado = cuentaCon("emp.hu26@mail.com", "Eva", "EMPLEADO");
		contador = cuentaCon("conta.hu26@mail.com", "Carlos", "CONTADOR");
		herramientas = id(post("/api/gestion/categorias", admin, "{\"nombre\":\"Herramientas\"}"), "$.idCategoria");
		martillo = id(post("/api/gestion/productos", admin, """
				{"nombre":"Martillo","idCategoria":%d,"unidad":"UNIDAD","precio":85.50}""".formatted(herramientas)),
				"$.idProducto");
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":500}", martillo))
				.hasStatus(HttpStatus.CREATED);
	}

	@AfterEach
	void limpiar() {
		reloj.reiniciar();
		lineaRepository.deleteAll();
		movimientoRepository.deleteAll();
		cobroRepository.deleteAll();
		pedidoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
		CORREOS.forEach(correo -> usuarioRepository.findByCorreo(correo).ifPresent(usuarioRepository::delete));
	}

	// --- Ayudantes ---

	private String token(String correo, String contrasena) throws Exception {
		MvcTestResult sesion = mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"%s\",\"contrasena\":\"%s\"}".formatted(correo, contrasena)).exchange();
		assertThat(sesion).hasStatus(HttpStatus.OK);
		return JsonPath.read(sesion.getResponse().getContentAsString(), "$.token");
	}

	// Con rol, se vuelve a iniciar sesión: el token del registro es de Cliente
	private String cuentaCon(String correo, String nombre, String rol) throws Exception {
		MvcTestResult registro = mvc.post().uri("/api/auth/registro").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nombre\":\"%s\",\"apellido\":\"Paz\",\"correo\":\"%s\",\"contrasena\":\"secreta12\"}"
						.formatted(nombre, correo))
				.exchange();
		assertThat(registro).hasStatus(HttpStatus.CREATED);
		verificarCorreo(correo);
		if (rol == null) {
			return JsonPath.read(registro.getResponse().getContentAsString(), "$.token");
		}
		Integer idUsuario = JsonPath.read(registro.getResponse().getContentAsString(), "$.usuario.idUsuario");
		assertThat(mvc.put().uri("/api/usuarios/{id}/rol", idUsuario)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"rol\":\"%s\"}".formatted(rol)).exchange()).hasStatus(HttpStatus.OK);
		return token(correo, "secreta12");
	}

	// Para confirmar hace falta el correo verificado (HU-20 RF-6); el enlace se prueba en VerificacionCorreoIntegracionTest
	private void verificarCorreo(String correo) {
		Usuario usuario = usuarioRepository.findByCorreo(correo).orElseThrow();
		usuario.marcarCorreoVerificado();
		usuarioRepository.save(usuario);
	}

	private MvcTestResult post(String uri, String token, String cuerpo, Object... variables) {
		return mvc.post().uri(uri, variables).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
	}

	private MvcTestResult get(String uri, String token, Object... variables) {
		return mvc.get().uri(uri, variables).header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange();
	}

	private static Integer id(MvcTestResult resultado, String ruta) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), ruta);
	}

	// Un pedido de 2 martillos (Bs 171) a nombre de quien se indica; un minuto después del anterior
	private Integer pedido(String token, String nombreRetira) throws Exception {
		reloj.avanzar(Duration.ofMinutes(1));
		assertThat(post("/api/carrito/lineas", token, "{\"idProducto\":%d,\"cantidad\":2}".formatted(martillo)))
				.hasStatus(HttpStatus.OK);
		MvcTestResult confirmado = post(PEDIDOS, token, """
				{"nombreRetira":"%s","telefonoRetira":"70000000","nota":"Paso a la tarde","totalEsperado":171}"""
				.formatted(nombreRetira));
		assertThat(confirmado).hasStatus(HttpStatus.CREATED);
		return id(confirmado, "$.idPedido");
	}

	private BigDecimal stockDelMartillo() {
		return productoRepository.findById(Long.valueOf(martillo)).orElseThrow().getStock();
	}

	private EstadoPedido estado(Integer idPedido) {
		return pedidoRepository.findById(Long.valueOf(idPedido)).orElseThrow().getEstado();
	}

	// Un pedido de Ana con 2 martillos (Bs 171), pagado y entregado
	private Integer entregado() throws Exception {
		Integer idPedido = pedido(ana, "Ana Paz");
		assertThat(post(PEDIDOS + "/{id}/cobro", ana, "", idPedido)).hasStatus(HttpStatus.OK);
		pagar(idPedido);
		assertThat(post(DESPACHO + "/{id}/entrega", empleado, "{\"motivoSinCodigo\":\"Con documento\"}", idPedido)).hasStatus(HttpStatus.OK);
		return idPedido;
	}

	private Long pagar(Integer idPedido) {
		var cobro = cobroRepository.findAll().stream()
				.filter(c -> c.getPedido().getIdPedido().equals(Long.valueOf(idPedido))).findFirst().orElseThrow();
		simulador.forzar(cobro.getReferencia(), EstadoDelCobro.PAGADO);
		conciliacion.conciliar(cobro.getIdCobro());
		return cobro.getIdCobro();
	}

	private String linea(Integer producto, String cantidad, boolean vuelve) {
		return "{\"idProducto\":%d,\"cantidad\":%s,\"vuelveALaVenta\":%s}".formatted(producto, cantidad, vuelve);
	}

	private String cuerpo(int vistas, String lineas, String motivo, String pago) {
		return "{\"devolucionesVistas\":%d,\"lineas\":[%s],\"motivo\":\"%s\",%s}".formatted(vistas, lineas, motivo,
				pago);
	}

	private String martillos(int vistas, String cantidad, boolean vuelve) {
		return cuerpo(vistas, linea(martillo, cantidad, vuelve), "No le servía", EFECTIVO);
	}

	private MvcTestResult devolver(String token, Integer idPedido, String cuerpo) {
		return post(DESPACHO + "/{id}/devoluciones", token, cuerpo, idPedido);
	}

	private void rechaza(MvcTestResult resultado, String codigo) {
		assertThat(resultado).hasStatus(HttpStatus.CONFLICT);
		assertThat(resultado).bodyJson().extractingPath("$.codigo").isEqualTo(codigo);
	}

	// --- Registrar ---

	// HU-26 RF-4 a RF-7, RF-11: vuelve uno, a la venta; el otro después, dañado
	@Test
	void porPartesSumaSoloLoSanoYAlFinalQuedaDevuelto() throws Exception {
		Integer idPedido = entregado();
		BigDecimal stock = stockDelMartillo();

		MvcTestResult una = devolver(admin, idPedido, cuerpo(0, linea(martillo, "1", true), " No le servía ",
				"\"medio\":\"TRANSFERENCIA\",\"comprobante\":\" 778812 \""));

		assertThat(una).hasStatus(HttpStatus.OK);
		assertThat(una).bodyJson().extractingPath("$.estado").isEqualTo("ENTREGADO");
		assertThat(una).bodyJson().extractingPath("$.devoluciones[0].total").isEqualTo(85.5);
		assertThat(una).bodyJson().extractingPath("$.devoluciones[0].motivo").isEqualTo("No le servía");
		assertThat(una).bodyJson().extractingPath("$.devoluciones[0].comprobante").isEqualTo("778812");
		assertThat(una).bodyJson().extractingPath("$.devoluciones[0].registradaPor").asString().isNotBlank();
		assertThat(una).bodyJson().extractingPath("$.devoluciones[0].lineas[0].vuelveALaVenta").isEqualTo(true);
		assertThat(stockDelMartillo()).isEqualByComparingTo(stock.add(BigDecimal.ONE));
		MvcTestResult historial = get("/api/inventario/{id}/movimientos", admin, martillo);
		assertThat(historial).bodyJson().extractingPath("$.contenido[0].tipo").isEqualTo("DEVOLUCION");
		assertThat(historial).bodyJson().extractingPath("$.contenido[0].idPedido").isEqualTo(idPedido);

		MvcTestResult otra = devolver(admin, idPedido, martillos(1, "1", false));

		assertThat(otra).hasStatus(HttpStatus.OK);
		assertThat(otra).bodyJson().extractingPath("$.estado").isEqualTo("DEVUELTO");
		assertThat(otra).bodyJson().extractingPath("$.devolvible").isEqualTo(false);
		assertThat(stockDelMartillo()).isEqualByComparingTo(stock.add(BigDecimal.ONE));
		rechaza(devolver(admin, idPedido, martillos(2, "1", true)), "PRODUCTOS_NO_DEVOLVIBLES");
		// HU-26 RF-11: el filtro
		assertThat(ids(get(DESPACHO + "?estado=DEVUELTO", contador))).containsExactly(idPedido);
	}

	// HU-26 RF-5: 0,33 + 0,33 + 0,34 kg a Bs 9,99 suman los Bs 9,99 cobrados, aunque cambie el precio del producto
	@Test
	void lasPartesSumanElSubtotalExacto() throws Exception {
		Integer clavos = id(post("/api/gestion/productos", admin, """
				{"nombre":"Clavos","idCategoria":%d,"unidad":"KILO","precio":9.99}""".formatted(herramientas)),
				"$.idProducto");
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":10}", clavos))
				.hasStatus(HttpStatus.CREATED);
		Integer venta = ventas().enEfectivo(null, "emp.hu26@mail.com", Map.of(clavos, "1")).intValue();
		var producto = productoRepository.findById(Long.valueOf(clavos)).orElseThrow();
		BigDecimal suma = BigDecimal.ZERO;
		int vistas = 0;
		for (String parte : List.of("0.33", "0.33", "0.34")) {
			MvcTestResult resultado = devolver(admin, venta,
					cuerpo(vistas, linea(clavos, parte, true), "Sobró", EFECTIVO));
			assertThat(resultado).hasStatus(HttpStatus.OK);
			Double importe = JsonPath.read(resultado.getResponse().getContentAsString(),
					"$.devoluciones[" + vistas++ + "].total");
			suma = suma.add(BigDecimal.valueOf(importe));
		}
		assertThat(suma).isEqualByComparingTo(producto.getPrecio());
		assertThat(estado(venta)).isEqualTo(EstadoPedido.DEVUELTO);
	}

	// HU-26 (revisión de código): el producto cambió de unidad después de la entrega. No suma metros como unidades; sin
	// volver a la venta, sí se registra
	@Test
	void unProductoQueCambioDeUnidadNoVuelveALaVenta() throws Exception {
		Integer cable = id(post("/api/gestion/productos", admin, """
				{"nombre":"Cable","idCategoria":%d,"unidad":"METRO","precio":4}""".formatted(herramientas)),
				"$.idProducto");
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":12.5}", cable))
				.hasStatus(HttpStatus.CREATED);
		Integer venta = ventas().enEfectivo(null, "emp.hu26@mail.com", Map.of(cable, "2.5")).intValue();
		assertThat(mvc.put().uri("/api/gestion/productos/{id}", cable)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"nombre":"Cable","idCategoria":%d,"unidad":"UNIDAD","precio":4}""".formatted(herramientas))
				.exchange()).hasStatus(HttpStatus.OK);

		MvcTestResult rechazada = devolver(admin, venta, cuerpo(0, linea(cable, "2.5", true), "Sobró", EFECTIVO));

		assertThat(rechazada).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(rechazada).bodyText().contains("otra unidad");
		assertThat(productoRepository.findById(Long.valueOf(cable)).orElseThrow().getStock()).isEqualByComparingTo("10");
		assertThat(devolver(admin, venta, cuerpo(0, linea(cable, "2.5", false), "Sobró", EFECTIVO)))
				.hasStatus(HttpStatus.OK);
	}

	// HU-26 RF-3
	@Test
	void datosQueNoSirvenResponden400YNoCambianNada() throws Exception {
		Integer idPedido = entregado();
		BigDecimal stock = stockDelMartillo();
		String una = linea(martillo, "1", true);

		for (String cuerpo : List.of("{}", cuerpo(0, "", "Motivo", EFECTIVO), martillos(0, "0", true),
				martillos(0, "-1", true), martillos(0, "3", true), martillos(0, "0.5", true),
				cuerpo(0, una + "," + una, "Motivo", EFECTIVO),
				cuerpo(0, linea(999999, "1", true), "Motivo", EFECTIVO),
				cuerpo(0, "{\"idProducto\":%d,\"cantidad\":1}".formatted(martillo), "Motivo", EFECTIVO),
				cuerpo(0, una, "   ", EFECTIVO), cuerpo(0, una, "a".repeat(201), EFECTIVO),
				cuerpo(0, una, "Motivo", "\"medio\":null"), cuerpo(0, una, "Motivo", "\"medio\":\"TRANSFERENCIA\""),
				cuerpo(0, una, "Motivo",
						"\"medio\":\"TRANSFERENCIA\",\"comprobante\":\"%s\"".formatted("1".repeat(61))))) {
			assertThat(devolver(admin, idPedido, cuerpo)).as(cuerpo).hasStatus(HttpStatus.BAD_REQUEST);
		}
		assertThat(stockDelMartillo()).isEqualByComparingTo(stock);
		assertThat(get(DESPACHO + "/{id}", admin, idPedido)).bodyJson().extractingPath("$.devoluciones").asArray()
				.isEmpty();
	}

	// HU-26 RF-1, RF-8: el séptimo día entero entra; el octavo no
	@Test
	void despuesDeSieteDiasNoSeAcepta() throws Exception {
		Integer idPedido = entregado();
		reloj.avanzar(Duration.ofDays(7));
		admin = token(ADMIN, CLAVE_ADMIN); // la sesión también venció
		assertThat(get(DESPACHO + "/{id}", admin, idPedido)).bodyJson().extractingPath("$.devolvible")
				.isEqualTo(true);
		assertThat(devolver(admin, idPedido, martillos(0, "1", true))).hasStatus(HttpStatus.OK);

		reloj.avanzar(Duration.ofDays(1));
		admin = token(ADMIN, CLAVE_ADMIN);

		assertThat(get(DESPACHO + "/{id}", admin, idPedido)).bodyJson().extractingPath("$.devolvible")
				.isEqualTo(false);
		rechaza(devolver(admin, idPedido, martillos(1, "1", true)), "PRODUCTOS_NO_DEVOLVIBLES");
	}

	// HU-26 RF-8: sin entregar no hay nada que devolver
	@Test
	void soloDeUnPedidoEntregado() throws Exception {
		Integer idPedido = pedido(ana, "Ana Paz");
		rechaza(devolver(admin, idPedido, martillos(0, "1", true)), "PRODUCTOS_NO_DEVOLVIBLES");
		assertThat(devolver(admin, 999999, martillos(0, "1", true))).hasStatus(HttpStatus.NOT_FOUND);
	}

	// HU-26 RF-8: «1 de 2» dos veces a la vez entraría entero; la segunda dice cuántas había visto
	@Test
	void unDobleEnvioRegistraUnaSola() throws Exception {
		Integer idPedido = entregado();
		BigDecimal stock = stockDelMartillo();

		List<Object> estados = aLaVez(
				() -> devolver(admin, idPedido, martillos(0, "1", true)).getResponse().getStatus(),
				() -> devolver(admin, idPedido, martillos(0, "1", true)).getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(200, 409);
		assertThat(stockDelMartillo()).isEqualByComparingTo(stock.add(BigDecimal.ONE));
		rechaza(devolver(admin, idPedido, martillos(0, "1", true)), "DEVOLUCION_DESACTUALIZADA");
	}

	// HU-26 RF-9, RF-11
	@Test
	void soloElAdministradorRegistraYElPersonalLaVe() throws Exception {
		Integer idPedido = entregado();
		for (String token : List.of(empleado, contador, ana)) {
			assertThat(devolver(token, idPedido, martillos(0, "1", true))).hasStatus(HttpStatus.FORBIDDEN);
		}
		assertThat(mvc.post().uri(DESPACHO + "/{id}/devoluciones", idPedido).contentType(MediaType.APPLICATION_JSON)
				.content(martillos(0, "1", true)).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);

		assertThat(devolver(admin, idPedido, martillos(0, "1", true))).hasStatus(HttpStatus.OK);
		for (String token : List.of(empleado, contador)) {
			assertThat(get(DESPACHO + "/{id}", token, idPedido)).bodyJson()
					.extractingPath("$.devoluciones[0].motivo").isEqualTo("No le servía");
		}
	}

	// HU-26 RF-10: también si volvió solo una parte
	@Test
	void unaVentaConDevolucionNoSeAnula() throws Exception {
		Integer venta = ventas().enEfectivo(null, "emp.hu26@mail.com", Map.of(martillo, "2")).intValue();
		assertThat(get("/api/ventas/{id}", admin, venta)).bodyJson().extractingPath("$.anulable").isEqualTo(true);

		assertThat(devolver(admin, venta, martillos(0, "1", true))).hasStatus(HttpStatus.OK);

		BigDecimal stock = stockDelMartillo();
		assertThat(get("/api/ventas/{id}", admin, venta)).bodyJson().extractingPath("$.anulable").isEqualTo(false);
		assertThat(get("/api/ventas/{id}", admin, venta)).bodyJson().extractingPath("$.devuelto").isEqualTo(85.5);
		assertThat(post("/api/ventas/{id}/anulacion", admin, "{\"motivo\":\"Error\"}", venta))
				.hasStatus(HttpStatus.CONFLICT);
		assertThat(stockDelMartillo()).isEqualByComparingTo(stock);
	}

	// --- Lo que ve el Cliente ---

	// HU-26 RF-12, RF-13: qué volvió y cuánto, sin el motivo, el estado del producto ni quién; y su comprobante
	@Test
	void elClienteVeQueVolvioSinLoDelPersonal() throws Exception {
		Integer idPedido = entregado();
		assertThat(devolver(admin, idPedido, martillos(0, "2", false))).hasStatus(HttpStatus.OK);

		MvcTestResult pedido = get(PEDIDOS + "/{id}", ana, idPedido);

		assertThat(pedido).bodyJson().extractingPath("$.estado").isEqualTo("DEVUELTO");
		assertThat(pedido).bodyJson().extractingPath("$.devoluciones[0]").asMap()
				.containsOnlyKeys("fecha", "medio", "comprobante", "total", "lineas").containsEntry("total", 171.0);
		assertThat(pedido).bodyJson().extractingPath("$.devoluciones[0].lineas[0]").asMap()
				.containsOnlyKeys("idProducto", "nombre", "unidad", "cantidad", "importe");
		assertThat(pedido).bodyText().doesNotContain("No le servía", "registradaPor", "vuelveALaVenta");
		assertThat(get(PEDIDOS + "/{id}/comprobante", ana, idPedido)).bodyJson().extractingPath("$.devuelto")
				.isEqualTo(171.0);
	}

	// HU-26 RF-12, RF-13: una compra en el mostrador a su nombre se sigue viendo con todo devuelto
	@Test
	void elClienteSigueViendoSuCompraEnTiendaDevuelta() throws Exception {
		Integer venta = ventas().enEfectivo("ana.hu26@mail.com", "emp.hu26@mail.com", Map.of(martillo, "1"))
				.intValue();
		assertThat(devolver(admin, venta, martillos(0, "1", true))).hasStatus(HttpStatus.OK);
		assertThat(get(PEDIDOS + "/{id}", ana, venta)).bodyJson().extractingPath("$.estado").isEqualTo("DEVUELTO");
	}

	private static List<Integer> ids(MvcTestResult resultado) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), "$.contenido[*].idPedido");
	}

	private VentasDePrueba ventas() {
		return new VentasDePrueba(pedidoRepository, productoRepository, usuarioRepository, movimientoRepository,
				cobroRepository, simulador, reloj, transacciones);
	}
}
