package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.IntStream;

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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.PrecioDeVenta;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.GrupoVariantesRepository;
import bo.edu.uagrm.tienda.repository.OpinionRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;

// HU-35: las opiniones de los clientes
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OpinionesIntegracionTest {

	private static final String GESTION = "/api/gestion/opiniones";
	private static final String CLAVE = "clave-de-prueba";
	private static final LocalDateTime AYER = LocalDateTime.of(2026, 12, 30, 10, 0);

	@Autowired
	private MockMvcTester mvc;
	@Autowired
	private AdministradorInicial administradorInicial;
	@Autowired
	private OpinionRepository opinionRepository;
	@Autowired
	private PedidoRepository pedidoRepository;
	@Autowired
	private ProductoRepository productoRepository;
	@Autowired
	private GrupoVariantesRepository grupoRepository;
	@Autowired
	private CategoriaRepository categoriaRepository;
	@Autowired
	private UsuarioRepository usuarioRepository;
	@Autowired
	private PasswordEncoder passwordEncoder;

	private String admin;
	private Integer herramientas;
	private Integer martillo;
	private Usuario ana;
	private String tokenAna;

	@BeforeEach
	void preparar() throws Exception {
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token("admin@tienda.test", "clave-admin-pruebas");
		herramientas = leer(enviar(HttpMethod.POST, "/api/gestion/categorias", admin, "{\"nombre\":\"Herramientas\"}"),
				"$.idCategoria");
		martillo = producto("Martillo");
		ana = cliente("Ana María", "Paz Gutiérrez");
		tokenAna = token(ana.getCorreo(), CLAVE);
	}

	@AfterEach
	void limpiar() {
		opinionRepository.deleteAll();
		pedidoRepository.deleteAll();
		productoRepository.deleteAll();
		grupoRepository.deleteAll();
		categoriaRepository.deleteAll();
		usuarioRepository.deleteAll(usuarioRepository.findAll().stream()
				.filter(usuario -> usuario.getCorreo().endsWith("@opina.test")).toList());
	}

	private Usuario cliente(String nombre, String apellido) {
		return usuarioRepository.save(Usuario.registrarCliente(nombre, apellido,
				"c" + System.nanoTime() + "@opina.test", passwordEncoder.encode(CLAVE), null, AYER));
	}

	private String token(String correo, String contrasena) throws Exception {
		return leer(mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"%s\",\"contrasena\":\"%s\"}".formatted(correo, contrasena)).exchange(), "$.token");
	}

	private MvcTestResult enviar(HttpMethod metodo, String uri, String token, String cuerpo) {
		return mvc.method(metodo).uri(uri).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
	}

	private static <T> T leer(MvcTestResult resultado, String ruta) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), ruta);
	}

	private Integer producto(String nombre) throws Exception {
		return leer(enviar(HttpMethod.POST, "/api/gestion/productos", admin, """
				{"nombre":"%s","idCategoria":%d,"unidad":"UNIDAD","precio":50}""".formatted(nombre, herramientas)),
				"$.idProducto");
	}

	private Pedido pagado(Usuario cliente, Integer idProducto) {
		Producto producto = productoRepository.findById(idProducto.longValue()).orElseThrow();
		Pedido pedido = Pedido.confirmar(cliente, "Ana Paz", "70000000", null, AYER, AYER.plusMinutes(30));
		pedido.agregarLinea(producto, BigDecimal.ONE, PrecioDeVenta.sinDescuento(producto.getPrecio()));
		pedido.pagar(AYER);
		return pedidoRepository.save(pedido);
	}

	private void recibido(Usuario cliente, Integer idProducto) {
		Pedido pedido = pagado(cliente, idProducto);
		pedido.entregar(cliente, AYER);
		pedidoRepository.save(pedido);
	}

	private MvcTestResult opinar(String token, Integer idProducto, int estrellas, String comentario) {
		return enviar(HttpMethod.PUT, "/api/opiniones/" + idProducto, token,
				"{\"estrellas\":%d,\"comentario\":\"%s\"}".formatted(estrellas, comentario));
	}

	private MvcTestResult ver(String token, String uri) {
		return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange();
	}

	private MvcTestResult publicas(Integer idProducto) {
		return mvc.get().uri("/api/productos/" + idProducto + "/opiniones").exchange();
	}

	private Object resumen(Integer idProducto) throws Exception {
		return leer(mvc.get().uri("/api/productos/" + idProducto).exchange(), "$.opiniones");
	}

	private Long unica() {
		return opinionRepository.findAll().getFirst().getIdOpinion();
	}

	private MvcTestResult ocultar(boolean oculta) {
		return enviar(HttpMethod.PUT, GESTION + "/" + unica() + "/oculta", admin, "{\"oculta\":" + oculta + "}");
	}

	private MvcTestResult responder(String respuesta) {
		return enviar(HttpMethod.PUT, GESTION + "/" + unica() + "/respuesta", admin,
				"{\"respuesta\":\"" + respuesta + "\"}");
	}

	// RF-1, RF-2, RF-7, RF-8
	@Test
	void quienLoRecibioOpinaYTodosLoVen() throws Exception {
		recibido(ana, martillo);

		assertThat(opinar(tokenAna, martillo, 4, " Buen peso ")).hasStatusOk();

		assertThat(publicas(martillo)).hasStatusOk().bodyJson().extractingPath("$.contenido[0]").asMap()
				.containsEntry("autor", "Ana P.").containsEntry("estrellas", 4).containsEntry("comentario", "Buen peso")
				.containsEntry("editada", false).containsEntry("variante", null).containsEntry("respuesta", null)
				.containsOnlyKeys("idOpinion", "autor", "estrellas", "comentario", "fecha", "editada", "variante",
						"respuesta");
		assertThat(publicas(martillo).getResponse().getContentAsString()).doesNotContain("Gutiérrez", "opina.test");
		assertThat(resumen(martillo)).hasToString("{promedio=4.0, cantidad=1}");
	}

	// RF-1
	@Test
	void sinHaberloRecibidoNoOpina() throws Exception {
		pagado(ana, martillo);

		assertThat(opinar(tokenAna, martillo, 5, "")).hasStatus(HttpStatus.CONFLICT).bodyJson()
				.extractingPath("$.codigo").isEqualTo("OPINION_NO_PERMITIDA");
		assertThat(ver(tokenAna, "/api/opiniones/" + martillo)).bodyJson().extractingPath("$.puedeOpinar")
				.isEqualTo(false);
		assertThat(opinar(tokenAna, 999_999, 5, "")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(opinionRepository.count()).isZero();
	}

	// RF-1: también lo que después devolvió, y un producto que ya no está en la tienda
	@Test
	void loDevueltoYLoDesactivadoSePuedenOpinar() throws Exception {
		Pedido pedido = pagado(ana, martillo);
		org.springframework.test.util.ReflectionTestUtils.setField(pedido, "estado", EstadoPedido.DEVUELTO);
		pedidoRepository.save(pedido);
		enviar(HttpMethod.PUT, "/api/gestion/productos/" + martillo + "/activo", admin, "{\"activo\":false}");

		assertThat(ver(tokenAna, "/api/opiniones/" + martillo)).bodyJson().extractingPath("$.puedeOpinar")
				.isEqualTo(true);
		assertThat(opinar(tokenAna, martillo, 1, "")).hasStatusOk();
	}

	// RF-1
	@Test
	void loQueRecibioOtroNoAlcanza() throws Exception {
		recibido(cliente("Beto", "Roca"), martillo);

		assertThat(opinar(tokenAna, martillo, 5, "")).hasStatus(HttpStatus.CONFLICT);
	}

	// RF-2
	@Test
	void rechazaEstrellasYComentariosFueraDeRango() {
		recibido(ana, martillo);

		for (int estrellas : new int[] { 0, 6, -1 }) {
			assertThat(opinar(tokenAna, martillo, estrellas, "")).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
					.extractingPath("$.errores[0].campo").isEqualTo("estrellas");
		}
		assertThat(enviar(HttpMethod.PUT, "/api/opiniones/" + martillo, tokenAna, "{\"comentario\":\"x\"}"))
				.hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(opinar(tokenAna, martillo, 5, "x".repeat(501))).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
				.extractingPath("$.errores[0].campo").isEqualTo("comentario");
		assertThat(opinar(tokenAna, martillo, 5, "x".repeat(500))).hasStatusOk();
	}

	// RF-2, RF-3
	@Test
	void cambiarlaDejaUnaSolaEditada() throws Exception {
		recibido(ana, martillo);
		recibido(ana, martillo);
		opinar(tokenAna, martillo, 4, "Buen peso");
		opinar(tokenAna, martillo, 4, "Buen peso");
		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido[0].editada").isEqualTo(false);

		opinar(tokenAna, martillo, 2, "Se aflojó");

		assertThat(publicas(martillo)).bodyJson().extractingPath("$.totalElementos").isEqualTo(1);
		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido[0]").asMap()
				.containsEntry("editada", true).containsEntry("estrellas", 2);

		assertThat(enviar(HttpMethod.DELETE, "/api/opiniones/" + martillo, tokenAna, "")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(resumen(martillo)).isNull();
	}

	// RF-2
	@Test
	void dosEnviosALaVezDejanUna() throws Exception {
		recibido(ana, martillo);

		List<Object> resultados = aLaVez(() -> opinar(tokenAna, martillo, 4, "a"), () -> opinar(tokenAna, martillo, 3, "b"));

		assertThat(resultados).allSatisfy(cada -> assertThat((MvcTestResult) cada).hasStatusOk());
		assertThat(opinionRepository.count()).isOne();
	}

	// RF-4, RF-13
	@Test
	void laOcultaNoSeVeNiCuentaNiSeTocaYPuedeVolver() throws Exception {
		recibido(ana, martillo);
		opinar(tokenAna, martillo, 1, "insulto");

		assertThat(ocultar(true)).hasStatusOk();

		assertThat(publicas(martillo)).bodyJson().extractingPath("$.totalElementos").isEqualTo(0);
		assertThat(resumen(martillo)).isNull();
		assertThat(ver(tokenAna, "/api/opiniones/" + martillo)).bodyJson().satisfies(json -> {
			json.assertThat().extractingPath("$.puedeOpinar").isEqualTo(false);
			json.assertThat().extractingPath("$.opinion.oculta").isEqualTo(true);
		});
		assertThat(opinar(tokenAna, martillo, 5, "")).hasStatus(HttpStatus.CONFLICT).bodyJson()
				.extractingPath("$.codigo").isEqualTo("OPINION_OCULTA");
		assertThat(enviar(HttpMethod.DELETE, "/api/opiniones/" + martillo, tokenAna, "")).hasStatus(HttpStatus.CONFLICT);

		ocultar(false);
		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido[0].comentario").isEqualTo("insulto");
	}

	// RF-4
	@Test
	void cambiarlaMientrasSeOcultaNoLaVuelveAMostrar() throws Exception {
		recibido(ana, martillo);
		opinar(tokenAna, martillo, 1, "a");

		aLaVez(() -> opinar(tokenAna, martillo, 2, "b"), () -> ocultar(true));

		assertThat(opinionRepository.findAll().getFirst().isOculta()).isTrue();
	}

	// RF-9
	@Test
	void lasVariantesDelGrupoLasComparten() throws Exception {
		Integer trece = producto("Llave 13 mm");
		Integer diecisiete = producto("Llave 17 mm");
		enviar(HttpMethod.POST, "/api/gestion/variantes", admin, """
				{"nombre":"Llave","dato":"Medida","variantes":[{"idProducto":%d,"valor":"13 mm"},
				{"idProducto":%d,"valor":"17 mm"}]}""".formatted(trece, diecisiete));
		recibido(ana, trece);
		opinar(tokenAna, trece, 5, "");

		assertThat(publicas(diecisiete)).bodyJson().extractingPath("$.contenido[0].variante").isEqualTo("13 mm");
		assertThat(resumen(diecisiete)).hasToString("{promedio=5.0, cantidad=1}");
		assertThat(resumen(martillo)).isNull();
		assertThat(ver(tokenAna, "/api/opiniones/" + diecisiete)).bodyJson().extractingPath("$.puedeOpinar")
				.isEqualTo(false);
	}

	// RF-7
	@Test
	void promedioConUnDecimalYDeADiez() throws Exception {
		for (int i : IntStream.range(0, 11).toArray()) {
			Usuario cliente = cliente("Cliente" + i, "Roca");
			recibido(cliente, martillo);
			opinar(token(cliente.getCorreo(), CLAVE), martillo, i == 0 ? 1 : 5, "n" + i);
		}

		assertThat(resumen(martillo)).hasToString("{promedio=4.6, cantidad=11}");
		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido.length()").isEqualTo(10);
		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido[0].comentario").isEqualTo("n10");
		assertThat(mvc.get().uri("/api/productos/" + martillo + "/opiniones?pagina=1").exchange()).bodyJson()
				.extractingPath("$.contenido[*].comentario").asArray().containsExactly("n0");
		// Se borraron o se ocultaron mientras alguien las recorría: la última que hay
		assertThat(mvc.get().uri("/api/productos/" + martillo + "/opiniones?pagina=5").exchange()).bodyJson()
				.extractingPath("$.contenido[*].comentario").asArray().containsExactly("n0");
	}

	// RF-12, RF-14, RF-15
	@Test
	void elAdministradorFiltraYResponde() throws Exception {
		recibido(ana, martillo);
		opinar(tokenAna, martillo, 1, "Se rompió");
		assertThat(ver(admin, "/api/panel/pendientes")).bodyJson().extractingPath("$.opinionesPorResponder").isEqualTo(1);
		assertThat(ver(admin, GESTION + "?filtro=POR_RESPONDER")).bodyJson().extractingPath("$.contenido[0]").asMap()
				.containsEntry("producto", "Martillo").containsEntry("autor", "Ana P.").containsEntry("oculta", false);
		assertThat(ver(admin, GESTION + "?filtro=OCULTAS")).bodyJson().extractingPath("$.totalElementos").isEqualTo(0);

		assertThat(responder(" Traiga el martillo y se lo cambiamos. ")).hasStatusOk();

		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido[0].respuesta")
				.isEqualTo("Traiga el martillo y se lo cambiamos.");
		assertThat(ver(admin, "/api/panel/pendientes")).bodyJson().extractingPath("$.opinionesPorResponder").isEqualTo(0);
		assertThat(ver(admin, GESTION + "?filtro=POR_RESPONDER")).bodyJson().extractingPath("$.totalElementos")
				.isEqualTo(0);
		assertThat(ver(admin, GESTION)).bodyJson().extractingPath("$.totalElementos").isEqualTo(1);

		responder(" ");
		assertThat(publicas(martillo)).bodyJson().extractingPath("$.contenido[0].respuesta").isNull();
		assertThat(responder("x".repeat(501))).hasStatus(HttpStatus.BAD_REQUEST);
		ocultar(true);
		assertThat(ver(admin, "/api/panel/pendientes")).bodyJson().extractingPath("$.opinionesPorResponder").isEqualTo(0);
		assertThat(ver(admin, GESTION + "?filtro=OCULTAS")).bodyJson().extractingPath("$.totalElementos").isEqualTo(1);
	}

	// RF-1, RF-12
	@Test
	void cadaRutaConSuRol() throws Exception {
		Usuario empleado = cliente("Eva", "Rojas");
		empleado.asignarRol(Rol.EMPLEADO);
		usuarioRepository.save(empleado);
		Usuario contador = cliente("Saúl", "Vaca");
		contador.asignarRol(Rol.CONTADOR);
		usuarioRepository.save(contador);

		assertThat(mvc.get().uri("/api/opiniones/" + martillo).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(mvc.get().uri(GESTION).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(opinar(admin, martillo, 5, "")).hasStatus(HttpStatus.FORBIDDEN);
		for (String token : List.of(tokenAna, token(empleado.getCorreo(), CLAVE), token(contador.getCorreo(), CLAVE))) {
			assertThat(ver(token, GESTION)).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(enviar(HttpMethod.PUT, GESTION + "/1/oculta", token, "{\"oculta\":true}"))
					.hasStatus(HttpStatus.FORBIDDEN);
			assertThat(enviar(HttpMethod.PUT, GESTION + "/1/respuesta", token, "{\"respuesta\":\"x\"}"))
					.hasStatus(HttpStatus.FORBIDDEN);
		}
		assertThat(publicas(999_999)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(enviar(HttpMethod.PUT, GESTION + "/999999/oculta", admin, "{\"oculta\":true}"))
				.hasStatus(HttpStatus.NOT_FOUND);
	}
}
