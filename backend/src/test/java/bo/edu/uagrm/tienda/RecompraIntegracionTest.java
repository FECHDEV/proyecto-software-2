package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;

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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.PedidoIntegracionTest.RelojDePrueba;
import bo.edu.uagrm.tienda.entity.Cobro;
import bo.edu.uagrm.tienda.entity.EstadoCobro;
import bo.edu.uagrm.tienda.entity.LineaCarrito;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.UnidadVenta;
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

// HU-29: volver a comprar un pedido, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecompraIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String PEDIDOS = "/api/pedidos";
	private static final String CARRITO = "/api/carrito";
	private static final List<String> CORREOS = List.of("ana.rec@mail.com", "beto.rec@mail.com",
			"eva.rec@mail.com");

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

	private String admin;
	private String ana;
	private String beto;
	private String eva;
	private Integer idAna;
	private Integer martillo;
	private Integer cable;
	private Integer herramientas;

	@BeforeEach
	void preparar() throws Exception {
		// La H2 es compartida y otro contexto pudo recrearla sin el administrador inicial
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token(ADMIN, CLAVE_ADMIN);
		ana = cuentaCon("ana.rec@mail.com", "Ana", "Paz", null);
		beto = cuentaCon("beto.rec@mail.com", "Beto", "Rojas", null);
		eva = cuentaCon("eva.rec@mail.com", "Eva", "Suárez", "EMPLEADO");
		// HU-27 RF-3: para cobrar en efectivo
		assertThat(post("/api/cajas", eva, "{\"montoInicial\":0}")).hasStatus(HttpStatus.CREATED);
		idAna = usuarioRepository.findByCorreo("ana.rec@mail.com").orElseThrow().getIdUsuario().intValue();
		herramientas = id(post("/api/gestion/categorias", admin, "{\"nombre\":\"Herramientas\"}"),
				"$.idCategoria");
		martillo = producto("Martillo", "UNIDAD", "85.50");
		cable = producto("Cable", "METRO", "12.00");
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

	private String cuentaCon(String correo, String nombre, String apellido, String rol) throws Exception {
		MvcTestResult registro = mvc.post().uri("/api/auth/registro").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nombre\":\"%s\",\"apellido\":\"%s\",\"correo\":\"%s\",\"contrasena\":\"secreta12\"}"
						.formatted(nombre, apellido, correo))
				.exchange();
		assertThat(registro).hasStatus(HttpStatus.CREATED);
		// Para confirmar un pedido hace falta el correo verificado (HU-20 RF-6)
		Usuario usuario = usuarioRepository.findByCorreo(correo).orElseThrow();
		usuario.marcarCorreoVerificado();
		usuarioRepository.save(usuario);
		String token = JsonPath.read(registro.getResponse().getContentAsString(), "$.token");
		if (rol == null) {
			return token;
		}
		Integer idUsuario = JsonPath.read(registro.getResponse().getContentAsString(), "$.usuario.idUsuario");
		assertThat(mvc.put().uri("/api/usuarios/{id}/rol", idUsuario)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"rol\":\"%s\"}".formatted(rol)).exchange()).hasStatus(HttpStatus.OK);
		// El rol nuevo va en un token nuevo
		return token(correo, "secreta12");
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

	private Integer producto(String nombre, String unidad, String precio) throws Exception {
		MvcTestResult creado = post("/api/gestion/productos", admin, """
				{"nombre":"%s","idCategoria":%d,"unidad":"%s","precio":%s}""".formatted(nombre, herramientas, unidad,
				precio));
		Integer idProducto = id(creado, "$.idProducto");
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":500}", idProducto))
				.hasStatus(HttpStatus.CREATED);
		return idProducto;
	}

	private void agregar(String token, Integer idProducto, String cantidad) {
		assertThat(post(CARRITO + "/lineas", token,
				"{\"idProducto\":%d,\"cantidad\":%s}".formatted(idProducto, cantidad))).hasStatus(HttpStatus.OK);
	}

	private MvcTestResult volverAComprar(String token, Object idPedido) {
		return post(CARRITO + "/pedidos/{id}", token, "", idPedido);
	}

	// Lo que hay en el carrito, como «Martillo 2.0»
	private List<String> carrito(String token) throws Exception {
		String cuerpo = get(CARRITO, token).getResponse().getContentAsString();
		List<String> nombres = JsonPath.read(cuerpo, "$.lineas[*].nombre");
		List<Number> cantidades = JsonPath.read(cuerpo, "$.lineas[*].cantidad");
		return IntStream.range(0, nombres.size())
				.mapToObj(i -> nombres.get(i) + " " + cantidades.get(i).doubleValue()).toList();
	}

	private static List<String> avisos(MvcTestResult resultado) throws Exception {
		String cuerpo = resultado.getResponse().getContentAsString();
		List<String> nombres = JsonPath.read(cuerpo, "$.avisos[*].nombre");
		List<String> motivos = JsonPath.read(cuerpo, "$.avisos[*].motivo");
		return IntStream.range(0, nombres.size()).mapToObj(i -> nombres.get(i) + " " + motivos.get(i)).toList();
	}

	// Un pedido en línea de 2 martillos y 3,5 m de cable (Bs 213), pendiente de pago
	private Integer pedido(String token) throws Exception {
		reloj.avanzar(Duration.ofMinutes(1));
		agregar(token, martillo, "2");
		agregar(token, cable, "3.5");
		MvcTestResult confirmado = post(PEDIDOS, token, """
				{"nombreRetira":"Ana Paz","telefonoRetira":"70000000","nota":null,"totalEsperado":213}""");
		assertThat(confirmado).hasStatus(HttpStatus.CREATED);
		return id(confirmado, "$.idPedido");
	}

	private Cobro cobroDe(Integer idPedido) {
		return cobroRepository.findFirstByPedido_IdPedidoAndEstado(idPedido.longValue(), EstadoCobro.PENDIENTE)
				.orElseThrow();
	}

	// Con el QR generado, el sistema de pago dice que se pagó y la conciliación lo confirma
	private void pagar(Integer idPedido, String token) {
		assertThat(post(PEDIDOS + "/{id}/cobro", token, "", idPedido)).hasStatus(HttpStatus.OK);
		Cobro cobro = cobroDe(idPedido);
		simulador.forzar(cobro.getReferencia(), EstadoDelCobro.PAGADO);
		conciliacion.conciliar(cobro.getIdCobro());
	}

	private Integer pagado(String token) throws Exception {
		Integer idPedido = pedido(token);
		pagar(idPedido, token);
		return idPedido;
	}

	// Una venta del mostrador de 2 martillos a nombre de Ana, que vende Eva
	private Integer venta(String medio, String recibido) throws Exception {
		MvcTestResult venta = post("/api/ventas", eva, """
				{"lineas":[{"idProducto":%d,"cantidad":2}],"idCliente":%d,"medio":"%s","recibido":%s,\
				"totalEsperado":171}""".formatted(martillo, idAna, medio, recibido));
		assertThat(venta).hasStatus(HttpStatus.CREATED);
		return id(venta, "$.idPedido");
	}

	// --- RF-1, RF-2: qué se agrega ---

	// HU-29 RF-2, RF-6: lo que no estaba entra con lo que compró; lo que estaba, se suma. Responde el carrito entero
	@Test
	void agregaLoDelPedidoYSumaLoQueYaEstaba() throws Exception {
		Integer idPedido = pagado(ana);
		agregar(ana, martillo, "1");

		MvcTestResult resultado = volverAComprar(ana, idPedido);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.agregados").isEqualTo(2);
		assertThat(avisos(resultado)).isEmpty();
		assertThat(resultado).bodyJson().extractingPath("$.carrito.cantidadLineas").isEqualTo(2);
		assertThat(carrito(ana)).containsExactly("Martillo 3.0", "Cable 3.5");
	}

	// HU-29 RF-1: listo, entregado y devuelto también son una compra hecha
	@Test
	void sirveListoEntregadoYDevuelto() throws Exception {
		Integer idPedido = pagado(ana);
		assertThat(post("/api/despacho/pedidos/{id}/listo", eva, "", idPedido)).hasStatus(HttpStatus.OK);
		assertThat(volverAComprar(ana, idPedido)).hasStatus(HttpStatus.OK);

		assertThat(post("/api/despacho/pedidos/{id}/entrega", eva, "{\"motivoSinCodigo\":\"Con documento\"}", idPedido))
				.hasStatus(HttpStatus.OK);
		assertThat(volverAComprar(ana, idPedido)).hasStatus(HttpStatus.OK);

		assertThat(post("/api/despacho/pedidos/{id}/devoluciones", admin, """
				{"devolucionesVistas":0,"motivo":"No le servía","lineas":[{"idProducto":%d,"cantidad":2,"vuelveALaVenta":true},\
				{"idProducto":%d,"cantidad":3.5,"vuelveALaVenta":true}],\
				"medio":"TRANSFERENCIA","comprobante":"123"}""".formatted(martillo, cable), idPedido))
				.hasStatus2xxSuccessful();
		assertThat(get(PEDIDOS + "/{id}", ana, idPedido)).bodyJson().extractingPath("$.estado").isEqualTo("DEVUELTO");
		assertThat(volverAComprar(ana, idPedido)).hasStatus(HttpStatus.OK);
		assertThat(carrito(ana)).containsExactly("Martillo 6.0", "Cable 10.5");
	}

	// HU-29 RF-1: una compra en el mostrador a su nombre
	@Test
	void sirveUnaCompraDelMostrador() throws Exception {
		assertThat(volverAComprar(ana, venta("EFECTIVO", "200"))).hasStatus(HttpStatus.OK);

		assertThat(carrito(ana)).containsExactly("Martillo 2.0");
	}

	// HU-29 RF-8
	@Test
	void elPrecioEsElDeHoy() throws Exception {
		Integer idPedido = pagado(ana);
		cambiar(martillo, "precio", new BigDecimal("90.00"));

		assertThat(volverAComprar(ana, idPedido)).bodyJson().extractingPath("$.carrito.lineas[0].precio")
				.isEqualTo(90.0);
	}

	// --- RF-3 a RF-7: lo que no entra ---

	// HU-29 RF-3, RF-6: lo agotado se nombra y lo demás entra
	@Test
	void loAgotadoNoEntraYSeNombra() throws Exception {
		Integer idPedido = pagado(ana);
		agotar(cable);

		MvcTestResult resultado = volverAComprar(ana, idPedido);

		assertThat(resultado).bodyJson().extractingPath("$.agregados").isEqualTo(1);
		assertThat(avisos(resultado)).containsExactly("Cable AGOTADO");
		assertThat(carrito(ana)).containsExactly("Martillo 2.0");
	}

	// HU-29 RF-3, RF-7: 3,5 metros no son 3,5 kilos, y lo inactivo ya no se vende. Sin nada que agregar, el carrito
	// queda como estaba
	@Test
	void siNoEntraNadaElCarritoQuedaComoEstaba() throws Exception {
		Integer idPedido = pagado(ana);
		agregar(ana, martillo, "1");
		cambiar(martillo, "activo", false);
		cambiar(cable, "unidad", UnidadVenta.KILO);

		MvcTestResult resultado = volverAComprar(ana, idPedido);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.agregados").isEqualTo(0);
		assertThat(avisos(resultado)).containsExactly("Martillo NO_DISPONIBLE", "Cable CAMBIO_DE_UNIDAD");
		assertThat(carrito(ana)).containsExactly("Martillo 1.0");
	}

	// HU-29 RF-4: con 50 productos solo suma los que ya estaban
	@Test
	void conElCarritoLlenoSoloSumaLoQueYaEstaba() throws Exception {
		Integer idPedido = pagado(ana);
		agregar(ana, martillo, "1");
		Usuario cliente = usuarioRepository.findByCorreo("ana.rec@mail.com").orElseThrow();
		for (int i = 0; i < 49; i++) {
			Integer otro = producto("Broca " + i, "UNIDAD", "1.00");
			lineaRepository.save(LineaCarrito.crear(cliente, productoRepository.findById(otro.longValue()).orElseThrow(),
					BigDecimal.ONE, LocalDateTime.now(reloj)));
		}

		MvcTestResult resultado = volverAComprar(ana, idPedido);

		assertThat(resultado).bodyJson().extractingPath("$.agregados").isEqualTo(1);
		assertThat(avisos(resultado)).containsExactly("Cable CARRITO_LLENO");
		assertThat(carrito(ana)).hasSize(50).contains("Martillo 3.0");
	}

	// HU-29 RF-5: llega a 999 y se dice; si ya tenía 999 no cuenta como agregado
	@Test
	void laSumaNoPasaDe999() throws Exception {
		Integer idPedido = pagado(ana);
		agregar(ana, martillo, "998");
		agregar(ana, cable, "999");

		MvcTestResult resultado = volverAComprar(ana, idPedido);

		assertThat(resultado).bodyJson().extractingPath("$.agregados").isEqualTo(1);
		assertThat(avisos(resultado)).containsExactly("Martillo TOPE", "Cable TOPE");
		assertThat(carrito(ana)).containsExactly("Martillo 999.0", "Cable 999.0");
	}

	// HU-29 (casos límite): desde dos pestañas cuentan todas las sumas
	@Test
	void aLaVezCuentanTodasLasSumas() throws Exception {
		Integer idPedido = pagado(ana);
		agregar(ana, martillo, "1");

		List<CompletableFuture<Integer>> intentos = IntStream.range(0, 6)
				.mapToObj(i -> CompletableFuture.supplyAsync(() -> (i % 2 == 0 ? volverAComprar(ana, idPedido)
						: post(CARRITO + "/lineas", ana, "{\"idProducto\":%d,\"cantidad\":1}".formatted(martillo)))
						.getResponse().getStatus()))
				.toList();

		assertThat(intentos.stream().map(CompletableFuture::join)).containsOnly(200);
		assertThat(carrito(ana)).containsExactly("Martillo 10.0", "Cable 10.5");
	}

	// HU-29 RF-11: hay stock pero no alcanza. Se agrega igual, y lo dice la confirmación (HU-12 RF-3)
	@Test
	void siElStockNoAlcanzaSeAgregaIgualSinDecirlo() throws Exception {
		Integer idPedido = pagado(ana);
		assertThat(post("/api/inventario/{id}/ajustes", admin, "{\"contada\":3,\"motivo\":\"CONTEO\"}", martillo))
				.hasStatus(HttpStatus.CREATED);

		MvcTestResult resultado = volverAComprar(ana, idPedido);

		assertThat(resultado).bodyJson().extractingPath("$.agregados").isEqualTo(2);
		assertThat(avisos(resultado)).isEmpty();
		assertThat(resultado.getResponse().getContentAsString()).doesNotContain("stock");
	}

	// --- RF-9, RF-10: quién y qué pedido ---

	// HU-29 RF-9
	@Test
	void loQueNoEsUnaCompraHechaPropiaDa404YNoTocaElCarrito() throws Exception {
		Integer deAna = pagado(ana);
		assertThat(volverAComprar(beto, deAna)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(volverAComprar(beto, 999_999)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(volverAComprar(beto, "abc")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(carrito(beto)).isEmpty();

		Integer pendiente = pedido(ana);
		assertThat(volverAComprar(ana, pendiente)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(carrito(ana)).isEmpty();

		Integer idVenta = venta("EFECTIVO", "200");
		assertThat(post("/api/ventas/{id}/anulacion", admin, "{\"motivo\":\"Error de cobro\"}", idVenta))
				.hasStatus(HttpStatus.OK);
		assertThat(volverAComprar(ana, idVenta)).hasStatus(HttpStatus.NOT_FOUND);
	}

	// HU-29 RF-10
	@Test
	void elPersonalRecibe403YSinSesion401() throws Exception {
		Integer idPedido = pagado(ana);

		assertThat(volverAComprar(eva, idPedido)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(volverAComprar(admin, idPedido)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(mvc.post().uri(CARRITO + "/pedidos/{id}", idPedido).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
	}

	private void agotar(Integer idProducto) {
		cambiar(idProducto, "stock", new BigDecimal("0.00"));
	}

	private void cambiar(Integer idProducto, String campo, Object valor) {
		Producto producto = productoRepository.findById(idProducto.longValue()).orElseThrow();
		ReflectionTestUtils.setField(producto, campo, valor);
		productoRepository.save(producto);
	}
}
