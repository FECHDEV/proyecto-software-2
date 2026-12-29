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
import bo.edu.uagrm.tienda.repository.CajaRepository;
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

// HU-25: el Administrador registra la devolución del dinero de un «Pago a devolver», de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DevolucionIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String PEDIDOS = "/api/pedidos";
	private static final String DESPACHO = "/api/despacho/pedidos";
	private static final List<String> CORREOS = List.of("ana.hu25@mail.com", "beto.hu25@mail.com",
			"emp.hu25@mail.com", "admin2.hu25@mail.com", "conta.hu25@mail.com");

	@TestConfiguration
	static class ConReloj {

		@Bean
		@Primary
		RelojDePrueba relojDePrueba() {
			return new RelojDePrueba();
		}
	}

	@Autowired
	private CajaRepository cajaRepository;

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
		ana = cuentaCon("ana.hu25@mail.com", "Ana", null);
		empleado = cuentaCon("emp.hu25@mail.com", "Eva", "EMPLEADO");
		contador = cuentaCon("conta.hu25@mail.com", "Carlos", "CONTADOR");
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
		cajaRepository.deleteAll();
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

	// Un pedido de Ana por Bs 171, cancelado y pagado después sin stock: «Pago a devolver»
	private Integer aDevolver() throws Exception {
		Integer idPedido = pedido(ana, "Ana Paz");
		assertThat(post(PEDIDOS + "/{id}/cobro", ana, "", idPedido)).hasStatus(HttpStatus.OK);
		assertThat(post(PEDIDOS + "/{id}/cancelacion", ana, "", idPedido)).hasStatus(HttpStatus.OK);
		lineaRepository.deleteAll();
		assertThat(post("/api/inventario/{id}/ajustes", admin, "{\"contada\":0,\"motivo\":\"CONTEO\"}", martillo))
				.hasStatus(HttpStatus.CREATED);
		pagar(idPedido);
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGO_A_DEVOLVER);
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":500}", martillo))
				.hasStatus(HttpStatus.CREATED);
		return idPedido;
	}

	private Long pagar(Integer idPedido) {
		var cobro = cobroRepository.findAll().stream()
				.filter(c -> c.getPedido().getIdPedido().equals(Long.valueOf(idPedido))).findFirst().orElseThrow();
		simulador.forzar(cobro.getReferencia(), EstadoDelCobro.PAGADO);
		conciliacion.conciliar(cobro.getIdCobro());
		return cobro.getIdCobro();
	}

	// HU-09 RF-26: un listo también está por entregar; uno sin pagar o ya devuelto, no cuenta
	@Test
	void elPanelCuentaLosPedidosPorAtender() throws Exception {
		Integer devuelto = aDevolver();
		assertThat(devolver(admin, devuelto, transferencia("778", "null"))).hasStatus(HttpStatus.OK);
		aDevolver();
		Integer pagado = pedido(ana, "Ana Paz");
		assertThat(post(PEDIDOS + "/{id}/cobro", ana, "", pagado)).hasStatus(HttpStatus.OK);
		assertThat(get("/api/panel/pendientes", empleado)).bodyJson().extractingPath("$.pedidosPorEntregar").isEqualTo(0);
		pagar(pagado);
		assertThat(get("/api/panel/pendientes", empleado)).bodyJson().extractingPath("$.pedidosPorEntregar").isEqualTo(1);
		assertThat(post(DESPACHO + "/{id}/listo", empleado, "", pagado)).hasStatus(HttpStatus.OK);

		assertThat(get("/api/panel/pendientes", empleado)).bodyJson().extractingPath("$.pedidosPorEntregar").isEqualTo(1);
		assertThat(get("/api/panel/pendientes", contador)).bodyJson().extractingPath("$.pagosADevolver").isEqualTo(1);
	}

	private static String transferencia(String comprobante, String nota) {
		return "{\"medio\":\"TRANSFERENCIA\",\"comprobante\":\"%s\",\"nota\":\"%s\"}".formatted(comprobante, nota);
	}

	private MvcTestResult devolver(String token, Integer idPedido, String cuerpo) {
		return post(DESPACHO + "/{id}/devolucion", token, cuerpo, idPedido);
	}

	private static List<Integer> ids(MvcTestResult resultado) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), "$.contenido[*].idPedido");
	}

	// --- Registrar ---

	// HU-25 RF-4, RF-7: queda devuelto con todo lo anotado, sin los espacios de alrededor y sin mover el stock
	@Test
	void devolverPorTransferenciaGuardaTodoSinTocarElStock() throws Exception {
		Integer idPedido = aDevolver();
		BigDecimal stock = stockDelMartillo();
		long movimientos = movimientoRepository.count();

		MvcTestResult resultado = devolver(admin, idPedido, transferencia(" 778812 ", " Cuenta de su esposa "));

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.estado").isEqualTo("PAGO_DEVUELTO");
		MvcTestResult ficha = get(DESPACHO + "/{id}", admin, idPedido);
		assertThat(ficha).bodyJson().extractingPath("$.estado").isEqualTo("PAGO_DEVUELTO");
		assertThat(ficha).bodyJson().extractingPath("$.devuelto").isNotNull();
		assertThat(ficha).bodyJson().extractingPath("$.devueltoPor").asString().isNotBlank();
		assertThat(ficha).bodyJson().extractingPath("$.medioDevolucion").isEqualTo("TRANSFERENCIA");
		assertThat(ficha).bodyJson().extractingPath("$.comprobanteDevolucion").isEqualTo("778812");
		assertThat(ficha).bodyJson().extractingPath("$.notaDevolucion").isEqualTo("Cuenta de su esposa");
		assertThat(ficha).bodyJson().extractingPath("$.total").isEqualTo(171.0);
		assertThat(stockDelMartillo()).isEqualByComparingTo(stock);
		assertThat(movimientoRepository.count()).isEqualTo(movimientos);
	}

	// HU-25 RF-3, RF-4: en efectivo no hace falta comprobante, y si llega no se guarda; una nota vacía es sin nota
	@Test
	void enEfectivoNoGuardaElComprobante() throws Exception {
		Integer idPedido = aDevolver();

		MvcTestResult resultado = devolver(admin, idPedido,
				"{\"medio\":\"EFECTIVO\",\"comprobante\":\"123\",\"nota\":\"  \"}");

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.medioDevolucion").isEqualTo("EFECTIVO");
		assertThat(resultado).bodyJson().extractingPath("$.comprobanteDevolucion").isNull();
		assertThat(resultado).bodyJson().extractingPath("$.notaDevolucion").isNull();
	}

	// HU-25 RF-3
	@Test
	void datosQueNoSirvenResponden400YNoCambianNada() throws Exception {
		Integer idPedido = aDevolver();

		for (String cuerpo : List.of("{}", "{\"medio\":\"CHEQUE\",\"comprobante\":\"1\"}",
				"{\"medio\":\"TRANSFERENCIA\"}", transferencia("   ", ""), transferencia("1".repeat(61), ""),
				transferencia("1", "a".repeat(201)))) {
			assertThat(devolver(admin, idPedido, cuerpo)).as(cuerpo).hasStatus(HttpStatus.BAD_REQUEST);
		}
		MvcTestResult sinComprobante = devolver(admin, idPedido, "{\"medio\":\"TRANSFERENCIA\"}");
		assertThat(sinComprobante).bodyJson().extractingPath("$.codigo").isEqualTo("DATOS_INVALIDOS");
		assertThat(sinComprobante).bodyText().contains("\"comprobante\"");

		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGO_A_DEVOLVER);
		assertThat(devolver(admin, idPedido, transferencia("1".repeat(60), "a".repeat(200)))).hasStatus(HttpStatus.OK);
	}

	// HU-25 RF-5: pendiente, cancelado o ya devuelto: 409 sin cambios. Y lo devuelto no se entrega (casos límite)
	@Test
	void soloSeDevuelveUnPagoADevolver() throws Exception {
		Integer devuelto = aDevolver();
		assertThat(devolver(admin, devuelto, transferencia("778812", ""))).hasStatus(HttpStatus.OK);
		Integer cancelado = pedido(ana, "Ana Paz");
		assertThat(post(PEDIDOS + "/{id}/cancelacion", ana, "", cancelado)).hasStatus(HttpStatus.OK);
		lineaRepository.deleteAll();
		Integer pendiente = pedido(ana, "Ana Paz");

		for (Integer idPedido : List.of(devuelto, cancelado, pendiente)) {
			EstadoPedido antes = estado(idPedido);
			MvcTestResult resultado = devolver(admin, idPedido, transferencia("999", "Otra"));
			assertThat(resultado).hasStatus(HttpStatus.CONFLICT);
			assertThat(resultado).bodyJson().extractingPath("$.codigo").isEqualTo("PEDIDO_NO_DEVOLVIBLE");
			assertThat(estado(idPedido)).isEqualTo(antes);
		}
		assertThat(get(DESPACHO + "/{id}", admin, devuelto)).bodyJson().extractingPath("$.comprobanteDevolucion")
				.isEqualTo("778812");
		assertThat(post(DESPACHO + "/{id}/entrega", empleado, "", devuelto)).hasStatus(HttpStatus.CONFLICT);
	}

	@Test
	void unPedidoQueNoExisteResponde404() {
		assertThat(post(DESPACHO + "/999999/devolucion", admin, transferencia("1", ""))).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(post(DESPACHO + "/abc/devolucion", admin, transferencia("1", ""))).hasStatus(HttpStatus.NOT_FOUND);
	}

	// HU-25 RF-5: dos Administradores a la vez, una sola entra
	@Test
	void dosDevolucionesALaVezDejanUnaSola() throws Exception {
		Integer idPedido = aDevolver();
		String otro = cuentaCon("admin2.hu25@mail.com", "Otto", "ADMINISTRADOR");

		List<Object> estados = aLaVez(
				() -> devolver(admin, idPedido, transferencia("111", "")).getResponse().getStatus(),
				() -> devolver(otro, idPedido, transferencia("222", "")).getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(200, 409);
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGO_DEVUELTO);
	}

	// HU-25 RF-6, RF-7
	@Test
	void soloElAdministradorRegistraYElPersonalLaVe() throws Exception {
		Integer idPedido = aDevolver();

		for (String token : List.of(empleado, contador, ana)) {
			assertThat(devolver(token, idPedido, transferencia("1", ""))).hasStatus(HttpStatus.FORBIDDEN);
		}
		assertThat(mvc.post().uri(DESPACHO + "/{id}/devolucion", idPedido).contentType(MediaType.APPLICATION_JSON)
				.content(transferencia("1", "")).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGO_A_DEVOLVER);

		assertThat(devolver(admin, idPedido, transferencia("778812", ""))).hasStatus(HttpStatus.OK);
		for (String token : List.of(empleado, contador)) {
			assertThat(get(DESPACHO + "/{id}", token, idPedido)).bodyJson().extractingPath("$.comprobanteDevolucion")
					.isEqualTo("778812");
		}
	}

	// --- Dónde se ve ---

	// HU-25 RF-8
	@Test
	void elFiltroSeparaLoDevueltoDeLoQueFalta() throws Exception {
		Integer devuelto = aDevolver();
		Integer falta = aDevolver();
		assertThat(devolver(admin, devuelto, transferencia("1", ""))).hasStatus(HttpStatus.OK);

		assertThat(ids(get(DESPACHO + "?estado=PAGO_A_DEVOLVER", contador))).containsExactly(falta);
		assertThat(ids(get(DESPACHO + "?estado=PAGO_DEVUELTO", contador))).containsExactly(devuelto);
	}

	// HU-25 RF-9: el Cliente ve cuándo, cómo y el comprobante; ni la nota ni quién
	@Test
	void elClienteVeLaDevolucionSinLaNotaNiQuien() throws Exception {
		Integer idPedido = aDevolver();
		assertThat(get(PEDIDOS + "/{id}", ana, idPedido)).bodyJson().extractingPath("$.devolucion").isNull();
		assertThat(devolver(admin, idPedido, transferencia("778812", "Cuenta de su esposa"))).hasStatus(HttpStatus.OK);

		MvcTestResult pedido = get(PEDIDOS + "/{id}", ana, idPedido);

		assertThat(pedido).bodyJson().extractingPath("$.estado").isEqualTo("PAGO_DEVUELTO");
		assertThat(pedido).bodyJson().extractingPath("$.devolucion").asMap()
				.containsOnlyKeys("fecha", "medio", "comprobante").containsEntry("medio", "TRANSFERENCIA")
				.containsEntry("comprobante", "778812");
		assertThat(pedido).bodyText().doesNotContain("esposa", "devueltoPor");
		assertThat(get(PEDIDOS, ana)).bodyJson().extractingPath("$.pagina.contenido[*].estado").asArray()
				.containsExactly("PAGO_DEVUELTO");
	}

	// HU-27 RF-6, RF-7: en efectivo, sale de la caja elegida; si ya se cerró, no se registra
	@Test
	void enEfectivoRestaDeLaCajaElegida() throws Exception {
		Integer venta = ventas().conQr(null, "emp.hu25@mail.com", Map.of(martillo, "2")).intValue();
		assertThat(post("/api/ventas/{id}/cancelacion", empleado, "", venta)).hasStatus(HttpStatus.OK);
		pagar(venta);
		Integer cerrada = abrirCaja();
		assertThat(post("/api/cajas/{id}/cierre", empleado, "{\"contado\":500}", cerrada)).hasStatus(HttpStatus.OK);
		String datos = "{\"medio\":\"EFECTIVO\",\"idCaja\":%d}";

		assertThat(devolver(admin, venta, datos.formatted(cerrada))).bodyJson().extractingPath("$.codigo")
				.isEqualTo("CAJA_NO_DISPONIBLE");
		assertThat(estado(venta)).isEqualTo(EstadoPedido.PAGO_A_DEVOLVER);

		Integer abierta = abrirCaja();
		assertThat(devolver(admin, venta, datos.formatted(abierta))).hasStatus(HttpStatus.OK);
		MvcTestResult caja = get("/api/cajas/{id}", admin, abierta);
		double total = pedidoRepository.findById(venta.longValue()).orElseThrow().getTotal().doubleValue();
		assertThat(caja).bodyJson().extractingPath("$.totales.devoluciones").isEqualTo(total);
		assertThat(caja).bodyJson().extractingPath("$.totales.esperado").isEqualTo(500 - total);
	}

	private Integer abrirCaja() throws Exception {
		MvcTestResult abierta = post("/api/cajas", empleado, "{\"montoInicial\":500}");
		assertThat(abierta).hasStatus(HttpStatus.CREATED);
		return JsonPath.read(abierta.getResponse().getContentAsString(), "$.idCaja");
	}

	// HU-25 (casos límite): una venta del mostrador cancelada y pagada después, de consumidor final o de un Cliente,
	// que la sigue viendo en «Mis pedidos»
	@Test
	void seDevuelveUnaVentaDelMostrador() throws Exception {
		for (String comprador : java.util.Arrays.asList(null, "ana.hu25@mail.com")) {
			Integer venta = ventas().conQr(comprador, "emp.hu25@mail.com", Map.of(martillo, "2")).intValue();
			assertThat(post("/api/ventas/{id}/cancelacion", empleado, "", venta)).hasStatus(HttpStatus.OK);
			pagar(venta);
			assertThat(estado(venta)).isEqualTo(EstadoPedido.PAGO_A_DEVOLVER);

			assertThat(devolver(admin, venta, "{\"medio\":\"EFECTIVO\"}")).hasStatus(HttpStatus.OK);

			assertThat(estado(venta)).isEqualTo(EstadoPedido.PAGO_DEVUELTO);
			if (comprador != null) {
				assertThat(get(PEDIDOS + "/{id}", ana, venta)).bodyJson().extractingPath("$.devolucion.medio")
						.isEqualTo("EFECTIVO");
			}
		}
	}

	// HU-25 (casos límite): el sistema de pago informa otra vez el mismo pago
	@Test
	void otroAvisoDelPagoNoCambiaLoDevuelto() throws Exception {
		Integer idPedido = aDevolver();
		assertThat(devolver(admin, idPedido, transferencia("1", ""))).hasStatus(HttpStatus.OK);

		pagar(idPedido);

		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGO_DEVUELTO);
	}

	private VentasDePrueba ventas() {
		return new VentasDePrueba(pedidoRepository, productoRepository, usuarioRepository, movimientoRepository,
				cobroRepository, simulador, reloj, transacciones);
	}
}
