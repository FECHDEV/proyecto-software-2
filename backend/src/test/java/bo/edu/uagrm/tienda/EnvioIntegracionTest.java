package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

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
import bo.edu.uagrm.tienda.service.pago.EstadoDelCobro;
import bo.edu.uagrm.tienda.service.pago.SimuladorDePago;

// El mínimo del trufi es justo el total de pagado(): «o más» lo incluye (RF-5).
// HU-31: el envío con delivery o por trufi, de punta a punta
@SpringBootTest(properties = { "tienda.envio.ciudad=Montero", "tienda.envio.minimo-trufi=171" })
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EnvioIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String PEDIDOS = "/api/pedidos";
	private static final String DESPACHO = "/api/despacho/pedidos";
	private static final List<String> CORREOS = List.of("ana.hu31@mail.com", "beto.hu31@mail.com",
			"emp.hu31@mail.com", "emp2.hu31@mail.com", "conta.hu31@mail.com");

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
		ana = cuentaCon("ana.hu31@mail.com", "Ana", null);
		empleado = cuentaCon("emp.hu31@mail.com", "Eva", "EMPLEADO");
		contador = cuentaCon("conta.hu31@mail.com", "Carlos", "CONTADOR");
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

	private MvcTestResult confirmar(int cantidad, String total, String envio) {
		reloj.avanzar(Duration.ofMinutes(1));
		assertThat(post("/api/carrito/lineas", ana, "{\"idProducto\":%d,\"cantidad\":%d}".formatted(martillo, cantidad)))
				.hasStatus(HttpStatus.OK);
		return post(PEDIDOS, ana, "{\"nombreRetira\":\"Ana Paz\",\"telefonoRetira\":\"70000000\",\"totalEsperado\":%s%s}"
				.formatted(total, envio));
	}

	private static String con(String tipo, String destino) {
		return ",\"envio\":\"%s\",\"destino\":\"%s\"".formatted(tipo, destino);
	}

	// Dos martillos (Bs 171), ya pagados
	private Integer pagado(String envio) throws Exception {
		MvcTestResult confirmado = confirmar(2, "171", envio);
		assertThat(confirmado).hasStatus(HttpStatus.CREATED);
		return pagar(id(confirmado, "$.idPedido"));
	}

	private Integer pagar(Integer idPedido) {
		assertThat(post(PEDIDOS + "/{id}/cobro", ana, "", idPedido)).hasStatus(HttpStatus.OK);
		var cobro = cobroRepository.findAll().stream()
				.filter(c -> c.getPedido().getIdPedido().equals(Long.valueOf(idPedido))).findFirst().orElseThrow();
		simulador.forzar(cobro.getReferencia(), EstadoDelCobro.PAGADO);
		conciliacion.conciliar(cobro.getIdCobro());
		return idPedido;
	}

	private EstadoPedido estado(Integer idPedido) {
		return pedidoRepository.findById(Long.valueOf(idPedido)).orElseThrow().getEstado();
	}

	// La página del pedido del Cliente, el único lugar de la API con el código
	private String codigo(Integer idPedido) throws Exception {
		return JsonPath.read(get(PEDIDOS + "/{id}", ana, idPedido).getResponse().getContentAsString(),
				"$.codigoRetiro");
	}

	private MvcTestResult marcarListo(String token, Integer idPedido) {
		return post(DESPACHO + "/{id}/listo", token, "", idPedido);
	}

	private MvcTestResult entregarConCodigo(String token, Integer idPedido, String codigo) {
		return post(DESPACHO + "/{id}/entrega", token, "{\"codigo\":\"%s\"}".formatted(codigo), idPedido);
	}

	private Pedido guardado(Integer idPedido) {
		return pedidoRepository.findById(Long.valueOf(idPedido)).orElseThrow();
	}

	private MvcTestResult enviar(String token, Integer idPedido, String datos) {
		return post(DESPACHO + "/{id}/envio", token, datos, idPedido);
	}

	private static final String CALLE = "Calle Sucre 45, portón verde";
	private static final String LUIS = "{\"transporte\":\" Luis Rojas \",\"telefono\":\"71234567\",\"lugar\":\"no va\"}";
	private static final String TRANS = "{\"transporte\":\"Trans Norte\",\"lugar\":\"Av. Principal, frente a la plaza\"}";

	// --- Confirmar ---

	// HU-31 RF-1, RF-4, RF-6: la ciudad y el mínimo, y lo último de cada tipo
	@Test
	void lasOpcionesTraenElUltimoDestinoDeCadaTipo() throws Exception {
		assertThat(get(PEDIDOS + "/envio", ana)).hasStatus(HttpStatus.OK).bodyJson().isStrictlyEqualTo(
				"{\"ciudad\":\"Montero\",\"minimoTrufi\":171,\"ultimaDireccion\":null,\"ultimaLocalidad\":null}");
		pagado(con("DELIVERY", "Otra calle"));
		pagado(con("DELIVERY", CALLE));
		pagado(con("TRUFI", "Yapacaní"));
		pagado("");

		assertThat(get(PEDIDOS + "/envio", ana)).bodyJson().satisfies(opciones -> {
			assertThat(opciones).extractingPath("$.ultimaDireccion").isEqualTo(CALLE);
			assertThat(opciones).extractingPath("$.ultimaLocalidad").isEqualTo("Yapacaní");
		});
		// Lo de otra cuenta no se ve
		String beto = cuentaCon("beto.hu31@mail.com", "Beto", null);
		assertThat(get(PEDIDOS + "/envio", beto)).bodyJson().extractingPath("$.ultimaDireccion").isNull();
	}

	// HU-31 RF-1, RF-7: el destino queda en el pedido, en la ficha y en las listas
	@Test
	void elEnvioSeVeEnElPedidoYEnLaLista() throws Exception {
		Integer idPedido = pagado(con("DELIVERY", "  " + CALLE + " "));

		assertThat(get(PEDIDOS + "/{id}", ana, idPedido)).bodyJson().extractingPath("$.envio.destino").isEqualTo(CALLE);
		assertThat(get(DESPACHO + "/{id}", contador, idPedido)).bodyJson().extractingPath("$.envio.tipo")
				.isEqualTo("DELIVERY");
		assertThat(get(DESPACHO, empleado)).bodyJson().satisfies(lista -> {
			assertThat(lista).extractingPath("$.contenido[0].envio").isEqualTo("DELIVERY");
			assertThat(lista).extractingPath("$.contenido[0].enviado").isEqualTo(false);
		});
	}

	// HU-31 RF-3, caso límite: con retiro, el destino se ignora
	@Test
	void unRetiroNoTieneEnvioAunqueTraigaDestino() throws Exception {
		Integer idPedido = pagado(",\"destino\":\"Calle Sucre\"");

		assertThat(guardado(idPedido).getDestino()).isNull();
		assertThat(get(PEDIDOS + "/{id}", ana, idPedido)).bodyJson().extractingPath("$.envio").isNull();
	}

	// HU-31 RF-3: sin destino, demasiado largo o con un tipo que no existe no se confirma nada
	@Test
	void unEnvioSinDestinoValidoNoSeConfirma() throws Exception {
		for (String envio : List.of(",\"envio\":\"DELIVERY\"", con("TRUFI", "   "), con("DELIVERY", "x".repeat(201)))) {
			assertThat(confirmar(1, "85.5", envio)).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
					.extractingPath("$.errores[0].campo").isEqualTo("destino");
		}
		assertThat(confirmar(1, "85.5", con("DRON", CALLE))).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(pedidoRepository.count()).isZero();
	}

	// HU-31 RF-5: el mínimo es solo del trufi, y un total viejo se avisa antes
	@Test
	void elTrufiPideUnaCompraMinima() throws Exception {
		assertThat(confirmar(1, "85.5", con("TRUFI", "Yapacaní"))).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
				.satisfies(error -> {
					assertThat(error).extractingPath("$.errores[0].campo").isEqualTo("envio");
					assertThat(error).extractingPath("$.errores[0].mensaje").asString().contains("Bs 171,00");
				});
		assertThat(pedidoRepository.count()).isZero();
		// Ya con dos en el carrito
		assertThat(post(PEDIDOS, ana, "{\"nombreRetira\":\"Ana\",\"telefonoRetira\":\"7\",\"totalEsperado\":1%s}"
				.formatted(con("TRUFI", "Yapacaní")))).hasStatus(HttpStatus.CONFLICT).bodyJson()
				.extractingPath("$.codigo").isEqualTo("TOTAL_CAMBIADO");
		assertThat(post(PEDIDOS, ana, "{\"nombreRetira\":\"Ana\",\"telefonoRetira\":\"7\",\"totalEsperado\":85.5%s}"
				.formatted(con("DELIVERY", CALLE)))).hasStatus(HttpStatus.CREATED);
	}

	// --- La salida ---

	// HU-31 RF-9 a RF-12, RF-19: con delivery queda entregado, el Cliente ve quién lo lleva y sale un correo
	@Test
	void seLoLlevaElDelivery() throws Exception {
		Integer idPedido = pagado(con("DELIVERY", CALLE));

		assertThat(enviar(empleado, idPedido, LUIS)).hasStatus(HttpStatus.OK).bodyJson()
				.extractingPath("$.entregadoPor").isEqualTo("Eva Paz");

		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.ENTREGADO);
		assertThat(get(PEDIDOS + "/{id}", ana, idPedido)).bodyJson().satisfies(pedido -> {
			assertThat(pedido).extractingPath("$.envio.transporte").isEqualTo("Luis Rojas");
			assertThat(pedido).extractingPath("$.envio.telefono").isEqualTo("71234567");
			assertThat(pedido).extractingPath("$.envio.lugar").isNull(); // solo por trufi
			assertThat(pedido).extractingPath("$.codigoRetiro").isNull();
		});
		assertThat(get(PEDIDOS, ana)).bodyJson().satisfies(mios -> {
			assertThat(mios).extractingPath("$.pagina.contenido[0].enviado").isEqualTo(true);
			assertThat(mios).extractingPath("$.pagina.contenido[0].envio").isEqualTo("DELIVERY");
		});
		assertThat(get(PEDIDOS + "/{id}/comprobante", ana, idPedido)).hasStatus(HttpStatus.OK);
		ArgumentCaptor<CorreoDelPedido> correo = ArgumentCaptor.forClass(CorreoDelPedido.class);
		verify(notificador, times(1)).enviarPedidoEnCamino(correo.capture());
		assertThat(correo.getValue().correo()).isEqualTo("ana.hu31@mail.com");
		assertThat(correo.getValue().envio().transporte()).isEqualTo("Luis Rojas");
	}

	// HU-31 RF-8 a RF-10: por trufi, desde listo, que no envía el correo de «listo para retirar»
	@Test
	void listoParaEnviarNoAvisaYSalePorTrufi() throws Exception {
		Integer idPedido = pagado(con("TRUFI", "Yapacaní"));

		assertThat(marcarListo(empleado, idPedido)).hasStatus(HttpStatus.OK);
		verify(notificador, never()).enviarPedidoListo(any(), any());

		assertThat(enviar(admin, idPedido, TRANS)).hasStatus(HttpStatus.OK).bodyJson()
				.extractingPath("$.envio.lugar").isEqualTo("Av. Principal, frente a la plaza");
		assertThat(guardado(idPedido).getTransporteTelefono()).isNull();
	}

	// HU-31 RF-14: lo obligatorio de cada tipo, en su campo
	@Test
	void laSalidaSinSusDatosSeRechazaEnSuCampo() throws Exception {
		Integer delivery = pagado(con("DELIVERY", CALLE));
		Integer trufi = pagado(con("TRUFI", "Yapacaní"));

		Map<String, String> deDelivery = Map.of("{\"telefono\":\"7\"}", "transporte", "{\"transporte\":\"Luis\"}",
				"telefono", "{\"transporte\":\"Luis\",\"telefono\":\"%s\"}".formatted("7".repeat(21)), "telefono");
		deDelivery.forEach((datos, campo) -> assertThat(enviar(empleado, delivery, datos))
				.hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.errores[0].campo").isEqualTo(campo));
		assertThat(enviar(empleado, trufi, "{\"transporte\":\"Trans Norte\",\"lugar\":\" \"}"))
				.hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.errores[0].campo").isEqualTo("lugar");
		assertThat(estado(delivery)).isEqualTo(EstadoPedido.PAGADO);
		verify(notificador, never()).enviarPedidoEnCamino(any());
	}

	// HU-31 RF-13: el de retiro, el que no se pagó y el que ya salió
	@Test
	void soloSaleUnPedidoConEnvioPagado() throws Exception {
		Integer retiro = pagado("");
		Integer salio = pagado(con("DELIVERY", CALLE));
		assertThat(enviar(empleado, salio, LUIS)).hasStatus(HttpStatus.OK);
		Integer pendiente = id(confirmar(2, "171", con("DELIVERY", CALLE)), "$.idPedido");

		for (Integer idPedido : List.of(retiro, salio, pendiente)) {
			assertThat(enviar(empleado, idPedido, LUIS)).hasStatus(HttpStatus.CONFLICT).bodyJson()
					.extractingPath("$.codigo").isEqualTo("PEDIDO_NO_ENVIABLE");
		}
		verify(notificador, times(1)).enviarPedidoEnCamino(any());
	}

	// HU-31 RF-15: pasa a buscarlo antes de que salga
	@Test
	void conEnvioTambienSeRetiraConElCodigo() throws Exception {
		Integer idPedido = pagado(con("DELIVERY", CALLE));

		assertThat(entregarConCodigo(empleado, idPedido, codigo(idPedido))).hasStatus(HttpStatus.OK);

		assertThat(get(PEDIDOS, ana)).bodyJson().extractingPath("$.pagina.contenido[0].enviado").isEqualTo(false);
		assertThat(enviar(empleado, idPedido, LUIS)).hasStatus(HttpStatus.CONFLICT);
		verify(notificador, never()).enviarPedidoEnCamino(any());
	}

	// HU-31 RF-11, RF-13, caso límite: dos a la vez
	@Test
	void dosSalidasALaVezEnvianUnSoloCorreo() throws Exception {
		Integer idPedido = pagado(con("DELIVERY", CALLE));

		List<Object> estados = aLaVez(() -> enviar(empleado, idPedido, LUIS).getResponse().getStatus(),
				() -> enviar(admin, idPedido, LUIS).getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(200, 409);
		verify(notificador, times(1)).enviarPedidoEnCamino(any());
	}

	// HU-31 RF-16
	@Test
	void elContadorYElClienteNoEnvian() throws Exception {
		Integer idPedido = pagado(con("DELIVERY", CALLE));

		assertThat(enviar(contador, idPedido, LUIS)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(enviar(ana, idPedido, LUIS)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(estado(idPedido)).isEqualTo(EstadoPedido.PAGADO);
	}
}
