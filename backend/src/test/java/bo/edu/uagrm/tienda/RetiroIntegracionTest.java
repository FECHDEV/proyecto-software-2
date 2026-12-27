package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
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
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.transaction.PlatformTransactionManager;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.PedidoIntegracionTest.RelojDePrueba;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Pedido;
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
import bo.edu.uagrm.tienda.service.CorreoDelPedido;
import bo.edu.uagrm.tienda.service.NotificadorCorreo;
import bo.edu.uagrm.tienda.service.VencimientoPedidos;
import bo.edu.uagrm.tienda.service.pago.EstadoDelCobro;
import bo.edu.uagrm.tienda.service.pago.SimuladorDePago;

// HU-28: «Listo para retirar» y el código de retiro, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RetiroIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String PEDIDOS = "/api/pedidos";
	private static final String DESPACHO = "/api/despacho/pedidos";
	private static final List<String> CORREOS = List.of("ana.hu28@mail.com", "beto.hu28@mail.com",
			"emp.hu28@mail.com", "emp2.hu28@mail.com", "conta.hu28@mail.com");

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

	@MockitoSpyBean
	private NotificadorCorreo notificador;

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

	@Autowired
	private PlatformTransactionManager transacciones;

	@Autowired
	private VencimientoPedidos vencimiento;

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
		ana = cuentaCon("ana.hu28@mail.com", "Ana", null);
		empleado = cuentaCon("emp.hu28@mail.com", "Eva", "EMPLEADO");
		contador = cuentaCon("conta.hu28@mail.com", "Carlos", "CONTADOR");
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

	private Integer pagado(String token, String nombreRetira) throws Exception {
		Integer idPedido = pedido(token, nombreRetira);
		assertThat(post(PEDIDOS + "/{id}/cobro", token, "", idPedido)).hasStatus(HttpStatus.OK);
		var cobro = cobroRepository.findAll().stream()
				.filter(c -> c.getPedido().getIdPedido().equals(Long.valueOf(idPedido))).findFirst().orElseThrow();
		simulador.forzar(cobro.getReferencia(), EstadoDelCobro.PAGADO);
		conciliacion.conciliar(cobro.getIdCobro());
		return idPedido;
	}

	private BigDecimal stockDelMartillo() {
		return productoRepository.findById(Long.valueOf(martillo)).orElseThrow().getStock();
	}

	private EstadoPedido estado(Integer idPedido) {
		return pedidoRepository.findById(Long.valueOf(idPedido)).orElseThrow().getEstado();
	}

	// La página del pedido del Cliente, el único lugar de la API con el código
	private String codigo(Integer idPedido) throws Exception {
		return JsonPath.read(get(PEDIDOS + "/{id}", ana, idPedido).getResponse().getContentAsString(),
				"$.codigoRetiro");
	}

	// Otro código válido de 6 números
	private String equivocado(Integer idPedido) throws Exception {
		return codigo(idPedido).equals("000000") ? "000001" : "000000";
	}

	private MvcTestResult marcarListo(String token, Integer idPedido) {
		return post(DESPACHO + "/{id}/listo", token, "", idPedido);
	}

	private MvcTestResult entregarConCodigo(String token, Integer idPedido, String codigo) {
		return post(DESPACHO + "/{id}/entrega", token, "{\"codigo\":\"%s\"}".formatted(codigo), idPedido);
	}

	private MvcTestResult entregarSinCodigo(String token, Integer idPedido, String motivo) {
		return post(DESPACHO + "/{id}/entrega", token, "{\"motivoSinCodigo\":\"%s\"}".formatted(motivo), idPedido);
	}

	private Pedido guardado(Integer idPedido) {
		return pedidoRepository.findById(Long.valueOf(idPedido)).orElseThrow();
	}

	private static List<Integer> ids(MvcTestResult resultado) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), "$.contenido[*].idPedido");
	}

	// --- El código ---

	// HU-28 RF-1, RF-2: nace con el pago, son 6 números, y el Cliente deja de verlo al retirar
	@Test
	void elClienteVeSuCodigoDesdeQuePagaHastaQueRetira() throws Exception {
		Integer pendiente = pedido(ana, "Ana Paz");
		assertThat(codigo(pendiente)).isNull();
		assertThat(post(PEDIDOS + "/{id}/cancelacion", ana, "", pendiente)).hasStatus(HttpStatus.OK);
		lineaRepository.deleteAll();
		Integer idPedido = pagado(ana, "Ana Paz");

		String codigo = codigo(idPedido);

		assertThat(codigo).matches("\\d{6}");
		assertThat(marcarListo(empleado, idPedido)).hasStatus(HttpStatus.OK);
		assertThat(codigo(idPedido)).isEqualTo(codigo);
		assertThat(entregarConCodigo(empleado, idPedido, codigo)).hasStatus(HttpStatus.OK);
		assertThat(codigo(idPedido)).isNull();
	}

	// HU-28 RF-3: ninguna respuesta del personal lo lleva
	@Test
	void elPersonalNoVeElCodigo() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		String entreComillas = "\"" + codigo(idPedido) + "\"";

		for (MvcTestResult resultado : List.of(get(DESPACHO, empleado), get(DESPACHO + "/{id}", admin, idPedido),
				marcarListo(empleado, idPedido), entregarConCodigo(empleado, idPedido, equivocado(idPedido)),
				entregarConCodigo(empleado, idPedido, codigo(idPedido)), get(DESPACHO + "/{id}", contador, idPedido))) {
			assertThat(resultado.getResponse().getContentAsString()).doesNotContain(entreComillas)
					.doesNotContain("codigoRetiro");
		}
	}

	// --- Marcar listo ---

	// HU-28 RF-4 a RF-6, RF-18: queda quién y cuándo, y sale el correo a la cuenta con el código
	@Test
	void marcarListoGuardaQuienYAvisaAlCliente() throws Exception {
		Integer idPedido = pagado(ana, "José Pérez");

		MvcTestResult resultado = marcarListo(empleado, idPedido);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.estado").isEqualTo("LISTO");
		assertThat(resultado).bodyJson().extractingPath("$.listo").isNotNull();
		assertThat(resultado).bodyJson().extractingPath("$.listoPor").isEqualTo("Eva Paz");
		ArgumentCaptor<CorreoDelPedido> correo = ArgumentCaptor.forClass(CorreoDelPedido.class);
		verify(notificador).enviarPedidoListo(correo.capture(), eq(codigo(idPedido)));
		assertThat(correo.getValue().correo()).isEqualTo("ana.hu28@mail.com");
		assertThat(correo.getValue().nombreRetira()).isEqualTo("José Pérez");
		assertThat(correo.getValue().numero()).isEqualTo(idPedido.longValue());
		MvcTestResult suPedido = get(PEDIDOS + "/{id}", ana, idPedido);
		assertThat(suPedido).bodyJson().extractingPath("$.estado").isEqualTo("LISTO");
		assertThat(suPedido).bodyJson().extractingPath("$.listo").isNotNull();
		assertThat(get(PEDIDOS, ana)).bodyJson().extractingPath("$.pagina.contenido[0].estado").isEqualTo("LISTO");
	}

	// HU-28 RF-7: sin pagar, ya listo o ya entregado no se marca ni avisa otra vez
	@Test
	void soloSeMarcaListoUnPedidoPagado() throws Exception {
		Integer listo = pagado(ana, "Ana Paz");
		assertThat(marcarListo(empleado, listo)).hasStatus(HttpStatus.OK);
		Integer entregado = pagado(ana, "Ana Paz");
		assertThat(entregarSinCodigo(empleado, entregado, "Sin teléfono")).hasStatus(HttpStatus.OK);
		Integer pendiente = pedido(ana, "Ana Paz");

		for (Integer idPedido : List.of(listo, entregado, pendiente)) {
			EstadoPedido antes = estado(idPedido);
			MvcTestResult resultado = marcarListo(empleado, idPedido);
			assertThat(resultado).hasStatus(HttpStatus.CONFLICT);
			assertThat(resultado).bodyJson().extractingPath("$.codigo").isEqualTo("PEDIDO_NO_PREPARABLE");
			assertThat(estado(idPedido)).isEqualTo(antes);
		}
		verify(notificador, times(1)).enviarPedidoListo(any(), any());
		assertThat(post(DESPACHO + "/999999/listo", empleado, "")).hasStatus(HttpStatus.NOT_FOUND);
	}

	// HU-28 RF-6, RF-7: dos a la vez, una sola lo marca y sale un solo correo
	@Test
	void dosMarcasALaVezEnvianUnSoloCorreo() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");

		List<Object> estados = aLaVez(() -> marcarListo(empleado, idPedido).getResponse().getStatus(),
				() -> marcarListo(admin, idPedido).getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(200, 409);
		verify(notificador, times(1)).enviarPedidoListo(any(), any());
	}

	// --- La entrega ---

	// HU-28 RF-8, RF-9: con el código, desde «Pagado» o desde «Listo para retirar»; con espacios también sirve
	@Test
	void conElCodigoSeEntrega() throws Exception {
		Integer pagado = pagado(ana, "Ana Paz");
		String codigo = codigo(pagado);

		MvcTestResult resultado = entregarConCodigo(empleado, pagado,
				" " + codigo.substring(0, 3) + " " + codigo.substring(3) + " ");

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.estado").isEqualTo("ENTREGADO");
		assertThat(resultado).bodyJson().extractingPath("$.entregadoPor").isEqualTo("Eva Paz");
		assertThat(resultado).bodyJson().extractingPath("$.motivoSinCodigo").isNull();
		Integer listo = pagado(ana, "Ana Paz");
		assertThat(marcarListo(empleado, listo)).hasStatus(HttpStatus.OK);
		assertThat(entregarConCodigo(admin, listo, codigo(listo))).hasStatus(HttpStatus.OK);
		assertThat(estado(listo)).isEqualTo(EstadoPedido.ENTREGADO);
	}

	// HU-28 RF-10, RF-11: el intento se guarda aunque se rechace, y después del quinto no sirve ni el correcto
	@Test
	void cincoCodigosEquivocadosBloqueanElCodigo() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		assertThat(get(DESPACHO + "/{id}", empleado, idPedido)).bodyJson().extractingPath("$.intentosDeCodigo")
				.isEqualTo(5);

		for (int quedan = 4; quedan >= 0; quedan--) {
			MvcTestResult resultado = entregarConCodigo(empleado, idPedido, equivocado(idPedido));
			assertThat(resultado).hasStatus(HttpStatus.CONFLICT);
			assertThat(resultado).bodyJson().extractingPath("$.codigo").isEqualTo("CODIGO_NO_COINCIDE");
			assertThat(resultado).bodyJson().extractingPath("$.intentosDeCodigo").isEqualTo(quedan);
			assertThat(get(DESPACHO + "/{id}", empleado, idPedido)).bodyJson().extractingPath("$.intentosDeCodigo")
					.isEqualTo(quedan);
		}

		MvcTestResult bloqueado = entregarConCodigo(empleado, idPedido, codigo(idPedido));
		assertThat(bloqueado).hasStatus(HttpStatus.CONFLICT);
		assertThat(bloqueado).bodyJson().extractingPath("$.codigo").isEqualTo("CODIGO_BLOQUEADO");
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGADO);
		assertThat(entregarSinCodigo(empleado, idPedido, "Mostró su documento")).hasStatus(HttpStatus.OK);
	}

	// HU-28 RF-10: dos equivocados a la vez cuentan los dos
	@Test
	void dosCodigosEquivocadosALaVezCuentanLosDos() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		String equivocado = equivocado(idPedido);

		aLaVez(() -> entregarConCodigo(empleado, idPedido, equivocado).getResponse().getStatus(),
				() -> entregarConCodigo(admin, idPedido, equivocado).getResponse().getStatus());

		assertThat(guardado(idPedido).intentosDeCodigo()).isEqualTo(3);
	}

	// HU-28 RF-12: con el motivo, y la ficha lo dice; el Cliente no lo ve
	@Test
	void sinElCodigoSeEntregaConUnMotivo() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");

		MvcTestResult resultado = entregarSinCodigo(empleado, idPedido, "  Perdió el teléfono  ");

		assertThat(resultado).hasStatus(HttpStatus.OK);
		MvcTestResult ficha = get(DESPACHO + "/{id}", contador, idPedido);
		assertThat(ficha).bodyJson().extractingPath("$.motivoSinCodigo").isEqualTo("Perdió el teléfono");
		assertThat(ficha).bodyJson().extractingPath("$.entregadoPor").isEqualTo("Eva Paz");
		assertThat(get(PEDIDOS + "/{id}", ana, idPedido).getResponse().getContentAsString())
				.doesNotContain("Perdi");
	}

	// HU-28 RF-13: sin nada, con los dos, un código que no son 6 números o un motivo largo: 400 en su campo, sin
	// gastar un intento
	@Test
	void unaEntregaSinCodigoNiMotivoSeRechazaEnSuCampo() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		Map<String, String> casos = Map.of("", "codigo", "{}", "codigo", "{\"codigo\":\" \"}", "codigo",
				"{\"motivoSinCodigo\":\"  \"}", "codigo", "{\"codigo\":\"12345\"}", "codigo",
				"{\"codigo\":\"12345a\"}", "codigo", "{\"codigo\":\"123456\",\"motivoSinCodigo\":\"x\"}",
				"motivoSinCodigo", "{\"motivoSinCodigo\":\"%s\"}".formatted("a".repeat(201)), "motivoSinCodigo");

		casos.forEach((cuerpo, campo) -> {
			MvcTestResult resultado = post(DESPACHO + "/{id}/entrega", empleado, cuerpo, idPedido);
			assertThat(resultado).as(cuerpo).hasStatus(HttpStatus.BAD_REQUEST);
			assertThat(resultado).as(cuerpo).bodyJson().extractingPath("$.errores[0].campo").isEqualTo(campo);
		});
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGADO);
		assertThat(guardado(idPedido).intentosDeCodigo()).isEqualTo(5);
	}

	// HU-28 (caso límite): entregar y marcar listo a la vez se esperan, y termina entregado
	@Test
	void entregarMientrasOtroMarcaListoLoDejaEntregado() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		String codigo = codigo(idPedido);

		aLaVez(() -> entregarConCodigo(empleado, idPedido, codigo).getResponse().getStatus(),
				() -> marcarListo(admin, idPedido).getResponse().getStatus());

		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.ENTREGADO);
	}

	// HU-28 RF-7, RF-13: la venta del mostrador pagada tarde no tiene código, no se marca lista y se entrega sin más
	@Test
	void laVentaDelMostradorPagadaTardeNoLlevaCodigo() throws Exception {
		Integer venta = new VentasDePrueba(pedidoRepository, productoRepository, usuarioRepository,
				movimientoRepository, cobroRepository, simulador, reloj, transacciones)
				.conQr("ana.hu28@mail.com", "emp.hu28@mail.com", Map.of(martillo, "2")).intValue();
		var cobro = cobroRepository.findAll().stream()
				.filter(c -> c.getPedido().getIdPedido().equals(Long.valueOf(venta))).findFirst().orElseThrow();
		reloj.avanzar(Duration.ofMinutes(11));
		vencimiento.vencer();
		simulador.forzar(cobro.getReferencia(), EstadoDelCobro.PAGADO);
		conciliacion.conciliar(cobro.getIdCobro());
		assertThat(estado(venta)).isEqualTo(EstadoPedido.PAGADO);

		assertThat(codigo(venta)).isNull();
		assertThat(marcarListo(empleado, venta)).hasStatus(HttpStatus.CONFLICT);
		verify(notificador, never()).enviarPedidoListo(any(), any());
		assertThat(post(DESPACHO + "/{id}/entrega", empleado, "", venta)).hasStatus(HttpStatus.OK);
	}

	// --- La lista y los permisos ---

	// HU-28 RF-14: sin filtro o con uno que no existe, «Por entregar», el pagado hace más tiempo primero
	@Test
	void porEntregarJuntaPagadosYListos() throws Exception {
		Integer pagado = pagado(ana, "Ana Paz");
		Integer listo = pagado(ana, "Ana Paz");
		assertThat(marcarListo(empleado, listo)).hasStatus(HttpStatus.OK);
		Integer nuevo = pagado(ana, "Ana Paz");
		Integer entregado = pagado(ana, "Ana Paz");
		assertThat(entregarSinCodigo(empleado, entregado, "Sin teléfono")).hasStatus(HttpStatus.OK);

		for (String consulta : List.of("", "?estado=POR_ENTREGAR", "?estado=xx")) {
			assertThat(ids(get(DESPACHO + consulta, empleado))).as(consulta).containsExactly(pagado, listo, nuevo);
		}
		assertThat(ids(get(DESPACHO + "?estado=PAGADO", empleado))).containsExactly(pagado, nuevo);
		assertThat(ids(get(DESPACHO + "?estado=LISTO", empleado))).containsExactly(listo);
		assertThat(ids(get(DESPACHO + "?estado=TODOS", empleado))).containsExactly(entregado, nuevo, listo, pagado);
	}

	// HU-28 RF-15
	@Test
	void elContadorYElClienteNoMarcanNiEntregan() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		String codigo = codigo(idPedido);

		for (String token : List.of(contador, ana)) {
			assertThat(marcarListo(token, idPedido)).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(entregarConCodigo(token, idPedido, codigo)).hasStatus(HttpStatus.FORBIDDEN);
		}
		assertThat(mvc.post().uri(DESPACHO + "/{id}/listo", idPedido).exchange())
				.hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGADO);
	}

	// HU-28 RF-16: tiene comprobante, como «Pagado» (los reportes y lo comprometido, en sus pruebas)
	@Test
	void unPedidoListoTieneComprobante() throws Exception {
		Integer idPedido = pagado(ana, "Ana Paz");
		assertThat(marcarListo(empleado, idPedido)).hasStatus(HttpStatus.OK);

		assertThat(get(PEDIDOS + "/{id}/comprobante", ana, idPedido)).hasStatus(HttpStatus.OK);
	}
}
