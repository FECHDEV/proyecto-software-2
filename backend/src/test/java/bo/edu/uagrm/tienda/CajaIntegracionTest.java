package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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
import bo.edu.uagrm.tienda.repository.CajaRepository;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.CobroRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;

// HU-27: la caja de cada Empleado, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CajaIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String CAJAS = "/api/cajas";
	private static final List<String> CORREOS = List.of("eva.hu27@mail.com", "leo.hu27@mail.com",
			"con.hu27@mail.com", "ana.hu27@mail.com");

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
	private CajaRepository cajaRepository;
	@Autowired
	private MovimientoStockRepository movimientoRepository;
	@Autowired
	private CobroRepository cobroRepository;
	@Autowired
	private PedidoRepository pedidoRepository;
	@Autowired
	private ProductoRepository productoRepository;
	@Autowired
	private CategoriaRepository categoriaRepository;
	@Autowired
	private UsuarioRepository usuarioRepository;

	private String admin;
	private String eva;
	private Integer herramientas;
	private Integer martillo;

	@BeforeEach
	void preparar() throws Exception {
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token(ADMIN, CLAVE_ADMIN);
		eva = cuentaCon("eva.hu27@mail.com", "EMPLEADO");
		herramientas = leer(post("/api/gestion/categorias", admin, "{\"nombre\":\"Herramientas\"}"), "$.idCategoria");
		martillo = leer(post("/api/gestion/productos", admin, """
				{"nombre":"Martillo","idCategoria":%d,"unidad":"UNIDAD","precio":85}""".formatted(herramientas)),
				"$.idProducto");
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":10}", martillo))
				.hasStatus(HttpStatus.CREATED);
	}

	@AfterEach
	void limpiar() {
		reloj.reiniciar();
		cajaRepository.deleteAll();
		movimientoRepository.deleteAll();
		cobroRepository.deleteAll();
		pedidoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
		CORREOS.forEach(correo -> usuarioRepository.findByCorreo(correo).ifPresent(usuarioRepository::delete));
	}

	// --- Abrir (RF-1, RF-2) ---

	// RF-1, RF-9: la abre con su monto, y no ve lo esperado
	@Test
	void elEmpleadoAbreSuCajaSinVerLoEsperado() throws Exception {
		assertThat(get(CAJAS + "/mia", eva)).bodyJson().extractingPath("$.caja").isNull();

		MvcTestResult abierta = post(CAJAS, eva, "{\"montoInicial\":100.5}");

		assertThat(abierta).hasStatus(HttpStatus.CREATED);
		assertThat(abierta).bodyJson().extractingPath("$.cajero").isEqualTo("Ana Paz");
		assertThat(abierta).bodyJson().extractingPath("$.montoInicial").isEqualTo(100.5);
		assertThat(abierta).bodyJson().extractingPath("$.sirveHoy").isEqualTo(true);
		assertThat(abierta).bodyJson().extractingPath("$.totales").isNull();
		assertThat(get(CAJAS + "/mia", eva)).bodyJson().extractingPath("$.caja.idCaja")
				.isEqualTo(leer(abierta, "$.idCaja"));
	}

	// RF-2: ni una segunda, ni dos a la vez; después de cerrarla, sí
	@Test
	void unaAbiertaALaVez() throws Exception {
		List<Object> estados = aLaVez(() -> post(CAJAS, eva, "{\"montoInicial\":100}").getResponse().getStatus(),
				() -> post(CAJAS, eva, "{\"montoInicial\":100}").getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(201, 409);
		assertThat(post(CAJAS, eva, "{\"montoInicial\":5}")).bodyJson().extractingPath("$.codigo")
				.isEqualTo("CAJA_YA_ABIERTA");
		Integer caja = leer(get(CAJAS + "/mia", eva), "$.caja.idCaja");
		assertThat(cerrar(eva, caja, "100", null)).hasStatus(HttpStatus.OK);
		abrir(eva, "0");
	}

	// RF-1, RF-5, RF-10: montos y textos que no sirven
	@ParameterizedTest
	@ValueSource(strings = { "null", "-1", "1.001", "1000000", "\"x\"" })
	void rechazaMontosQueNoSirven(String monto) throws Exception {
		assertThat(post(CAJAS, eva, "{\"montoInicial\":%s}".formatted(monto))).hasStatus(HttpStatus.BAD_REQUEST);
		Integer caja = abrir(eva, "100");

		assertThat(mover(eva, caja, "RETIRO", monto, "Banco")).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(cerrar(eva, caja, monto, "Nota")).hasStatus(HttpStatus.BAD_REQUEST);
	}

	// --- Vender (RF-3, RF-4) ---

	// RF-3: sin caja no se cobra en efectivo ni se toca el stock; con QR, sí
	@Test
	void sinCajaSoloSeVendeConQr() throws Exception {
		assertThat(vender(eva)).bodyJson().extractingPath("$.codigo").isEqualTo("CAJA_SIN_ABRIR");
		assertThat(pedidoRepository.count()).isZero();
		abrir(admin, "0"); // la de otro no sirve
		assertThat(vender(eva)).hasStatus(HttpStatus.CONFLICT);

		assertThat(post("/api/ventas", eva, """
				{"lineas":[{"idProducto":%d,"cantidad":1}],"medio":"QR","totalEsperado":85}""".formatted(martillo)))
				.hasStatus(HttpStatus.CREATED);
	}

	// RF-4, RF-8, RF-10, RF-15: suma el total y no lo recibido; al cerrar se ve todo
	@Test
	void unDiaQueCuadra() throws Exception {
		Integer caja = abrir(eva, "100");
		Integer venta = venta(eva);

		MvcTestResult cerrada = cerrar(eva, caja, "185", null);

		assertThat(cerrada).hasStatus(HttpStatus.OK);
		assertThat(cerrada).bodyJson().extractingPath("$.totales.ventas").isEqualTo(85.0);
		assertThat(cerrada).bodyJson().extractingPath("$.totales.esperado").isEqualTo(185.0);
		assertThat(cerrada).bodyJson().extractingPath("$.diferencia").isEqualTo(0.0);
		assertThat(cerrada).bodyJson().extractingPath("$.cerradaPor").isEqualTo("Ana Paz");
		assertThat(cerrada).bodyJson().extractingPath("$.movimientos[0].idPedido").isEqualTo(venta);
	}

	// RF-4, RF-10: vender y cerrar a la vez. La venta entra antes y el conteo ya no coincide, o no encuentra caja
	@Test
	void venderYCerrarALaVez() throws Exception {
		Integer caja = abrir(eva, "100");

		List<Object> estados = aLaVez(() -> vender(eva).getResponse().getStatus(),
				() -> cerrar(eva, caja, "100", null).getResponse().getStatus());

		assertThat(estados).isIn(List.of(201, 409), List.of(409, 200));
		assertThat(pedidoRepository.count()).isEqualTo(estados.get(0).equals(201) ? 1 : 0);
	}

	// --- Retiros e ingresos (RF-5, RF-9) ---

	@Test
	void anotaRetirosEIngresosYElEmpleadoSoloVeEsos() throws Exception {
		Integer caja = abrir(eva, "500");
		venta(eva);

		assertThat(mover(eva, caja, "RETIRO", "300", "  Depósito en el banco ")).hasStatus(HttpStatus.CREATED);
		MvcTestResult suya = mover(eva, caja, "INGRESO", "20.50", "Cambio");

		assertThat(suya).bodyJson().extractingPath("$.movimientos.length()").isEqualTo(2);
		assertThat(suya).bodyJson().extractingPath("$.movimientos[0].motivo").isEqualTo("Depósito en el banco");
		assertThat(suya).bodyJson().extractingPath("$.totales").isNull();
		MvcTestResult delAdmin = get(CAJAS + "/{id}", admin, caja);
		assertThat(delAdmin).bodyJson().extractingPath("$.totales.esperado").isEqualTo(305.5);
		assertThat(delAdmin).bodyJson().extractingPath("$.movimientos.length()").isEqualTo(3);
	}

	// RF-5: solo retiros e ingresos, con monto y motivo, en la caja propia
	@Test
	void rechazaMovimientosQueNoCorresponden() throws Exception {
		Integer caja = abrir(eva, "100");

		assertThat(mover(eva, caja, "VENTA", "10", "Trampa")).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(mover(eva, caja, "OTRO", "10", "Nada")).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(mover(eva, caja, "RETIRO", "0", "Nada")).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(mover(eva, caja, "RETIRO", "10", "  ")).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(mover(eva, caja, "RETIRO", "10", "x".repeat(201))).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(mover(admin, caja, "RETIRO", "10", "Ajena")).hasStatus(HttpStatus.NOT_FOUND);
	}

	// --- Cerrar (RF-10 a RF-13) ---

	// RF-11: avisa que no coincide sin decir cuánto; con la nota, cierra
	@Test
	void conDiferenciaPideLaNotaSinDecirElMonto() throws Exception {
		Integer caja = abrir(eva, "196.25");

		MvcTestResult sinNota = cerrar(eva, caja, "190", "   ");
		assertThat(sinNota).hasStatus(HttpStatus.CONFLICT);
		assertThat(sinNota).bodyJson().extractingPath("$.codigo").isEqualTo("CAJA_NO_COINCIDE");
		assertThat(sinNota.getResponse().getContentAsString()).doesNotContain("196", "6.25", "6,25");
		assertThat(cerrar(eva, caja, "190", "x".repeat(201))).hasStatus(HttpStatus.BAD_REQUEST);

		MvcTestResult conNota = cerrar(eva, caja, "190", "Di mal un cambio");
		assertThat(conNota).bodyJson().extractingPath("$.diferencia").isEqualTo(-6.25);
		assertThat(conNota).bodyJson().extractingPath("$.nota").isEqualTo("Di mal un cambio");
	}

	// RF-12
	@Test
	void unaCajaCerradaNoCambia() throws Exception {
		Integer caja = abrir(eva, "100");
		assertThat(cerrar(eva, caja, "100", null)).hasStatus(HttpStatus.OK);

		assertThat(cerrar(eva, caja, "50", "Otra vez")).bodyJson().extractingPath("$.codigo")
				.isEqualTo("CAJA_CERRADA");
		assertThat(mover(eva, caja, "INGRESO", "10", "Tarde")).bodyJson().extractingPath("$.codigo")
				.isEqualTo("CAJA_CERRADA");
	}

	// RF-3, RF-6, RF-13: la de ayer solo se cierra, y la puede cerrar el Administrador
	@Test
	void laDeAyerSoloSeCierra() throws Exception {
		Integer caja = abrir(eva, "100");
		reloj.avanzar(Duration.ofDays(1));
		eva = token("eva.hu27@mail.com", "secreta12");
		admin = token(ADMIN, CLAVE_ADMIN);

		assertThat(get(CAJAS + "/mia", eva)).bodyJson().extractingPath("$.caja.sirveHoy").isEqualTo(false);
		assertThat(vender(eva)).bodyJson().extractingPath("$.codigo").isEqualTo("CAJA_SIN_CERRAR");
		assertThat(mover(eva, caja, "RETIRO", "10", "Tarde")).bodyJson().extractingPath("$.codigo")
				.isEqualTo("CAJA_SIN_CERRAR");
		assertThat(get(CAJAS + "/abiertas", admin)).bodyJson().extractingPath("$.length()").isEqualTo(0);

		MvcTestResult cerrada = cerrar(admin, caja, "100", null);
		assertThat(cerrada).hasStatus(HttpStatus.OK);
		assertThat(cerrada).bodyJson().extractingPath("$.cajero").isEqualTo("Ana Paz");
		assertThat((String) JsonPath.read(cuerpo(cerrada), "$.cerradaPor")).isNotEqualTo("Ana Paz");
		abrir(eva, "50");
	}

	// --- Anular y devolver (RF-6, RF-7) ---

	// RF-6: sale de la caja elegida, o de ninguna
	@Test
	void anularRestaDeLaCajaElegida() throws Exception {
		Integer caja = abrir(eva, "100");
		Integer una = venta(eva);
		Integer otra = venta(eva);
		assertThat(get(CAJAS + "/abiertas", admin)).bodyJson().extractingPath("$[0].idCaja").isEqualTo(caja);

		assertThat(anular(una, caja)).hasStatus(HttpStatus.OK);
		assertThat(anular(otra, null)).hasStatus(HttpStatus.OK);

		MvcTestResult ficha = get(CAJAS + "/{id}", admin, caja);
		assertThat(ficha).bodyJson().extractingPath("$.totales.anulaciones").isEqualTo(85.0);
		assertThat(ficha).bodyJson().extractingPath("$.totales.esperado").isEqualTo(185.0);
	}

	// RF-7: con la caja cerrada o que no existe, no se anula ni vuelve el stock
	@Test
	void conUnaCajaCerradaNoSeAnulaNada() throws Exception {
		Integer caja = abrir(eva, "100");
		Integer venta = venta(eva);
		assertThat(cerrar(eva, caja, "185", null)).hasStatus(HttpStatus.OK);

		assertThat(anular(venta, caja)).bodyJson().extractingPath("$.codigo").isEqualTo("CAJA_NO_DISPONIBLE");
		assertThat(anular(venta, 999999)).bodyJson().extractingPath("$.codigo").isEqualTo("CAJA_NO_DISPONIBLE");

		assertThat(get("/api/ventas/{id}", admin, venta)).bodyJson().extractingPath("$.estado")
				.isEqualTo("ENTREGADO");
		assertThat(get("/api/inventario/{id}", admin, martillo)).bodyJson().extractingPath("$.stock").isEqualTo(9.0);
	}

	// RF-6, RF-7: la devolución de productos (HU-26) en efectivo; por transferencia no la toca
	@Test
	void devolverProductosEnEfectivoRestaDeLaCaja() throws Exception {
		Integer caja = abrir(eva, "100");
		Integer una = venta(eva);
		Integer otra = venta(eva);

		assertThat(devolver(una, "EFECTIVO", 999999)).hasStatus(HttpStatus.CONFLICT);
		assertThat(get("/api/despacho/pedidos/{id}", admin, una)).bodyJson().extractingPath("$.estado")
				.isEqualTo("ENTREGADO");
		assertThat(devolver(una, "EFECTIVO", caja)).hasStatus(HttpStatus.OK);
		assertThat(devolver(otra, "TRANSFERENCIA", caja)).hasStatus(HttpStatus.OK);

		assertThat(get(CAJAS + "/{id}", admin, caja)).bodyJson().extractingPath("$.totales.devoluciones")
				.isEqualTo(85.0);
	}

	// --- Ver (RF-14, RF-16) ---

	@Test
	void cadaRolVeLoSuyo() throws Exception {
		String leo = cuentaCon("leo.hu27@mail.com", "EMPLEADO");
		String contador = cuentaCon("con.hu27@mail.com", "CONTADOR");
		String cliente = cuentaCon("ana.hu27@mail.com", null);
		Integer cerrada = abrir(eva, "100");
		assertThat(cerrar(eva, cerrada, "100", null)).hasStatus(HttpStatus.OK);
		Integer abierta = abrir(leo, "50");

		assertThat(get(CAJAS, admin)).bodyJson().extractingPath("$.contenido[*].idCaja")
				.isEqualTo(List.of(abierta, cerrada));
		assertThat(get(CAJAS, contador)).bodyJson().extractingPath("$.contenido[*].idCaja").isEqualTo(List.of(cerrada));
		assertThat(get(CAJAS, eva)).bodyJson().extractingPath("$.contenido[*].idCaja").isEqualTo(List.of(cerrada));
		assertThat(get(CAJAS + "/{id}", contador, cerrada)).hasStatus(HttpStatus.OK);
		assertThat(get(CAJAS + "/{id}", contador, abierta)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(get(CAJAS + "/{id}", eva, abierta)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(cerrar(eva, abierta, "50", null)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(get(CAJAS + "/{id}", admin, 999999)).hasStatus(HttpStatus.NOT_FOUND);

		assertThat(post(CAJAS, contador, "{\"montoInicial\":1}")).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(cerrar(contador, abierta, "50", null)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(get(CAJAS + "/mia", contador)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(get(CAJAS + "/abiertas", eva)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(get(CAJAS, cliente)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(mvc.get().uri(CAJAS)).hasStatus(HttpStatus.UNAUTHORIZED);
	}

	// --- Ayudantes ---

	private Integer abrir(String token, String monto) throws Exception {
		MvcTestResult abierta = post(CAJAS, token, "{\"montoInicial\":%s}".formatted(monto));
		assertThat(abierta).hasStatus(HttpStatus.CREATED);
		return leer(abierta, "$.idCaja");
	}

	private MvcTestResult cerrar(String token, Integer caja, String contado, String nota) {
		return post(CAJAS + "/{id}/cierre", token,
				"{\"contado\":%s,\"nota\":%s}".formatted(contado, nota == null ? null : "\"" + nota + "\""), caja);
	}

	private MvcTestResult mover(String token, Integer caja, String tipo, String monto, String motivo) {
		return post(CAJAS + "/{id}/movimientos", token,
				"{\"tipo\":\"%s\",\"monto\":%s,\"motivo\":\"%s\"}".formatted(tipo, monto, motivo), caja);
	}

	// Un martillo: Bs 85, con Bs 100 recibidos
	private MvcTestResult vender(String token) {
		return post("/api/ventas", token, """
				{"lineas":[{"idProducto":%d,"cantidad":1}],"medio":"EFECTIVO","recibido":100,"totalEsperado":85}"""
				.formatted(martillo));
	}

	private Integer venta(String token) throws Exception {
		MvcTestResult venta = vender(token);
		assertThat(venta).hasStatus(HttpStatus.CREATED);
		return leer(venta, "$.idPedido");
	}

	private MvcTestResult anular(Integer venta, Integer caja) {
		return post("/api/ventas/{id}/anulacion", admin, "{\"motivo\":\"Error\",\"idCaja\":%s}".formatted(caja), venta);
	}

	private MvcTestResult devolver(Integer venta, String medio, Integer caja) {
		return post("/api/despacho/pedidos/{id}/devoluciones", admin, """
				{"devolucionesVistas":0,"lineas":[{"idProducto":%d,"cantidad":1,"vuelveALaVenta":true}],
				"motivo":"No le servía","medio":"%s","comprobante":"778812","idCaja":%s}"""
				.formatted(martillo, medio, caja), venta);
	}

	private String token(String correo, String contrasena) throws Exception {
		return leer(mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"%s\",\"contrasena\":\"%s\"}".formatted(correo, contrasena)).exchange(),
				"$.token");
	}

	private String cuentaCon(String correo, String rol) throws Exception {
		MvcTestResult registro = mvc.post().uri("/api/auth/registro").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nombre\":\"Ana\",\"apellido\":\"Paz\",\"correo\":\"%s\",\"contrasena\":\"secreta12\"}"
						.formatted(correo))
				.exchange();
		assertThat(registro).hasStatus(HttpStatus.CREATED);
		if (rol == null) {
			return leer(registro, "$.token");
		}
		Integer idUsuario = leer(registro, "$.usuario.idUsuario");
		assertThat(mvc.put().uri("/api/usuarios/{id}/rol", idUsuario)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
				.content("{\"rol\":\"%s\"}".formatted(rol))).hasStatus(HttpStatus.OK);
		return token(correo, "secreta12");
	}

	private MvcTestResult post(String uri, String token, String cuerpo, Object... variables) {
		return mvc.post().uri(uri, variables).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
	}

	private MvcTestResult get(String uri, String token, Object... variables) {
		return mvc.get().uri(uri, variables).header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange();
	}

	private static String cuerpo(MvcTestResult resultado) throws Exception {
		return resultado.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
	}

	private static <T> T leer(MvcTestResult resultado, String ruta) throws Exception {
		return JsonPath.read(cuerpo(resultado), ruta);
	}
}
