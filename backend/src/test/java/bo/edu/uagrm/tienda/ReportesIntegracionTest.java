package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.PrecioDeVenta;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.TipoCliente;
import bo.edu.uagrm.tienda.entity.UnidadVenta;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;

// HU-18: el resumen de ventas de /api/reportes/ventas, de punta a punta. Los pedidos se arman con las entidades, en
// fechas de 2025: así ningún pedido de las otras pruebas (con la hora real) cae en el período
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReportesIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String VENTAS = "/api/reportes/ventas";
	private static final List<String> CORREOS = List.of("ana.hu18@mail.com", "beto.hu18@mail.com",
			"emp.hu18@mail.com", "conta.hu18@mail.com", "cli.hu18@mail.com");
	// 01/10/2025 es miércoles
	private static final String OCTUBRE = "?desde=2025-10-01&hasta=2025-10-22";

	@Autowired
	private MockMvcTester mvc;

	@Autowired
	private AdministradorInicial administradorInicial;

	@Autowired
	private PedidoRepository pedidoRepository;

	@Autowired
	private ProductoRepository productoRepository;

	@Autowired
	private CategoriaRepository categoriaRepository;

	@Autowired
	private UsuarioRepository usuarioRepository;

	private String admin;
	private String contador;
	private Usuario ana;
	private Usuario beto;
	private Usuario personal;
	private Categoria herramientas;
	private Categoria jardin;
	private Producto pieza;

	@BeforeEach
	void preparar() throws Exception {
		// La H2 es compartida y otro contexto pudo recrearla sin el administrador inicial
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token(ADMIN, CLAVE_ADMIN);
		contador = cuentaCon("conta.hu18@mail.com", "CONTADOR");
		ana = cliente("ana.hu18@mail.com", TipoCliente.PUBLICO_GENERAL);
		beto = cliente("beto.hu18@mail.com", TipoCliente.CONTRATISTA);
		personal = usuarioRepository.findByCorreo(ADMIN).orElseThrow();
		herramientas = categoriaRepository.save(Categoria.crear("Herramientas", null));
		jardin = categoriaRepository.save(Categoria.crear("Jardín", null));
		// 50 Bs la unidad: cada pedido vale 50 × la cantidad
		pieza = producto("Pieza", "50", null, herramientas);
	}

	@AfterEach
	void limpiar() {
		pedidoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
		CORREOS.forEach(correo -> usuarioRepository.findByCorreo(correo).ifPresent(usuarioRepository::delete));
	}

	private String token(String correo, String contrasena) throws Exception {
		MvcTestResult sesion = mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"%s\",\"contrasena\":\"%s\"}".formatted(correo, contrasena)).exchange();
		assertThat(sesion).hasStatus(HttpStatus.OK);
		return JsonPath.read(sesion.getResponse().getContentAsString(), "$.token");
	}

	// Se registra como cliente y, si hace falta, el Administrador le da otro rol
	private String cuentaCon(String correo, String rol) throws Exception {
		MvcTestResult registro = mvc.post().uri("/api/auth/registro").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"nombre\":\"Carla\",\"apellido\":\"Paz\",\"correo\":\"%s\",\"contrasena\":\"secreta12\"}"
						.formatted(correo))
				.exchange();
		assertThat(registro).hasStatus(HttpStatus.CREATED);
		if (rol != null) {
			Integer idUsuario = JsonPath.read(registro.getResponse().getContentAsString(), "$.usuario.idUsuario");
			assertThat(mvc.put().uri("/api/usuarios/{id}/rol", idUsuario)
					.header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
					.content("{\"rol\":\"%s\"}".formatted(rol)).exchange()).hasStatus(HttpStatus.OK);
		}
		return JsonPath.read(registro.getResponse().getContentAsString(), "$.token");
	}

	private Usuario cliente(String correo, TipoCliente tipo) {
		Usuario usuario = Usuario.registrarCliente("Cliente", correo.substring(0, 4), correo, "x", "70000000",
				LocalDateTime.of(2025, 1, 1, 9, 0));
		usuario.cambiarTipo(tipo);
		return usuarioRepository.save(usuario);
	}

	private Producto producto(String nombre, String precio, String costo, Categoria categoria) {
		Producto producto = Producto.crear(nombre, null, null, new BigDecimal(precio), UnidadVenta.UNIDAD, categoria,
				List.of(), LocalDateTime.of(2025, 1, 1, 9, 0));
		producto.cambiarCosto(costo == null ? null : new BigDecimal(costo));
		return productoRepository.save(producto);
	}

	// Pares producto, cantidad. Confirmado a la hora dada, todavía pendiente de pago
	private Pedido confirmado(Usuario cliente, LocalDateTime cuando, Object... lineas) {
		Pedido pedido = Pedido.confirmar(cliente, "Ana Paz", "70000000", null, cuando, cuando.plusMinutes(30));
		for (int i = 0; i < lineas.length; i += 2) {
			pedido.agregarLinea((Producto) lineas[i], new BigDecimal(lineas[i + 1].toString()), PrecioDeVenta.sinDescuento(((Producto) lineas[i]).getPrecio()));
		}
		return pedido;
	}

	private Pedido pagado(Usuario cliente, LocalDateTime pago, Object... lineas) {
		Pedido pedido = confirmado(cliente, pago.minusMinutes(5), lineas);
		pedido.pagar(pago);
		return pedidoRepository.save(pedido);
	}

	// Un pedido de 50 × piezas, pagado a esa hora
	private Pedido pagado(Usuario cliente, LocalDateTime pago, int piezas) {
		return pagado(cliente, pago, pieza, piezas);
	}

	private static LocalDateTime dia(int mes, int dia, int hora, int minuto) {
		return LocalDateTime.of(2025, mes, dia, hora, minuto);
	}

	private MvcTestResult ventas(String token, String consulta) {
		return mvc.get().uri(VENTAS + consulta).header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange();
	}

	private MvcTestResult perdidos(String consulta) {
		return mvc.get().uri("/api/reportes/perdidos/resumen" + consulta)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
	}

	private static List<Double> numeros(MvcTestResult resultado, String ruta) throws Exception {
		List<Object> crudos = JsonPath.read(resultado.getResponse().getContentAsString(), ruta);
		List<Double> numeros = new ArrayList<>();
		crudos.forEach(crudo -> numeros.add(crudo == null ? null : ((Number) crudo).doubleValue()));
		return numeros;
	}

	// HU-18 RF-1
	@Test
	void soloContadorYAdministrador() throws Exception {
		assertThat(mvc.get().uri(VENTAS).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(ventas(cuentaCon("emp.hu18@mail.com", "EMPLEADO"), "")).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(ventas(cuentaCon("cli.hu18@mail.com", null), "")).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(ventas(contador, "")).hasStatus(HttpStatus.OK);
		assertThat(ventas(admin, "")).hasStatus(HttpStatus.OK);
	}

	// HU-18 RF-3
	@Test
	void periodoInvalidoEs400() {
		for (String consulta : List.of("?desde=xx&hasta=2025-10-01", "?desde=2025-10-10&hasta=2025-10-01",
				"?desde=2025-10-01", "?desde=2024-01-01&hasta=2025-10-01", "?desde=2025-10-01&hasta=2999-01-01")) {
			MvcTestResult rechazado = ventas(contador, consulta);
			assertThat(rechazado).as(consulta).hasStatus(HttpStatus.BAD_REQUEST);
			assertThat(rechazado).bodyJson().extractingPath("$.codigo").isEqualTo("PERIODO_INVALIDO");
		}
		assertThat(ventas(contador, "?tipo=MAYORISTA")).hasStatus(HttpStatus.BAD_REQUEST);
	}

	// HU-18 RF-4: pagados y entregados en la fecha del pago; el último día entero entra y el siguiente no
	@Test
	void cuentaPagadosYEntregadosPorFechaDePago() throws Exception {
		pagado(ana, dia(10, 22, 23, 59), 1);
		Pedido entregado = pagado(ana, dia(10, 5, 10, 0), 2);
		entregado.entregar(personal, dia(10, 6, 10, 0));
		pedidoRepository.save(entregado);
		pagado(ana, dia(10, 23, 0, 0), 4);
		pagado(ana, dia(9, 30, 23, 59), 8);
		// Confirmado en septiembre, vencido y pagado tarde en octubre: cuenta en octubre
		Pedido tardio = confirmado(ana, dia(9, 30, 23, 50), pieza, 16);
		tardio.vencer(dia(10, 1, 0, 20));
		tardio.pagar(dia(10, 1, 8, 0));
		pedidoRepository.save(tardio);
		// Pendiente, cancelado y vencido no son ventas
		pedidoRepository.save(confirmado(ana, dia(10, 10, 9, 0), pieza, 32));
		Pedido cancelado = confirmado(ana, dia(10, 11, 9, 0), pieza, 64);
		cancelado.cancelar(dia(10, 11, 9, 5));
		pedidoRepository.save(cancelado);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).hasStatus(HttpStatus.OK);
		// 1 + 2 + 16 piezas
		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(950.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(3);
	}

	// HU-28 RF-16: listo para retirar ya es una venta
	@Test
	void unPedidoListoCuentaComoVenta() throws Exception {
		Pedido listo = pagado(ana, dia(10, 5, 10, 0), 2);
		listo.marcarListo(personal, dia(10, 6, 10, 0));
		pedidoRepository.save(listo);

		assertThat(ventas(contador, OCTUBRE)).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(100.0);
	}

	// HU-18 RF-4, RF-6: el pago a devolver no suma, va aparte
	@Test
	void pagoADevolverVaAparte() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 2);
		Pedido aDevolver = confirmado(ana, dia(10, 3, 9, 0), pieza, 1);
		aDevolver.vencer(dia(10, 3, 9, 30));
		aDevolver.marcarPagoADevolver(dia(10, 3, 10, 0));
		pedidoRepository.save(aDevolver);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(100.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devolverCantidad").isEqualTo(1);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devolverImporte").isEqualTo(50.0);
	}

	// HU-25 RF-10: lo devuelto va aparte de lo que falta, por la fecha del pago, y ninguno es venta ni pedido perdido
	@Test
	void pagoDevueltoVaAparte() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 2);
		for (int piezas : new int[] { 1, 3 }) {
			Pedido pedido = confirmado(ana, dia(10, 3, 9, 0), pieza, piezas);
			pedido.vencer(dia(10, 3, 9, 30));
			pedido.marcarPagoADevolver(dia(10, 3, 10, 0));
			if (piezas == 3) {
				// Devuelto en noviembre: cuenta en octubre, cuando se pagó
				pedido.devolverPago(personal, bo.edu.uagrm.tienda.entity.MedioDevolucion.EFECTIVO, null, null,
						dia(11, 2, 10, 0));
			}
			pedidoRepository.save(pedido);
		}

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(100.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devolverCantidad").isEqualTo(1);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devolverImporte").isEqualTo(50.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devueltosCantidad").isEqualTo(1);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devueltosImporte").isEqualTo(150.0);
		assertThat(perdidos(OCTUBRE)).bodyJson().extractingPath("$.confirmados").isEqualTo(1);
		assertThat(perdidos(OCTUBRE)).bodyJson().extractingPath("$.cantidad").isEqualTo(0);
	}

	private Pedido devuelve(Pedido pedido, LocalDateTime cuando, int linea, String cantidad, boolean vuelve) {
		pedido.devolverProductos(personal,
				List.of(new Pedido.LineaQueVuelve(pedido.getLineas().get(linea), new BigDecimal(cantidad), vuelve)),
				"No le servía", bo.edu.uagrm.tienda.entity.MedioDevolucion.EFECTIVO, null, cuando);
		return pedido;
	}

	// HU-26 RF-14: la venta sigue en su mes y lo devuelto resta en el suyo, aunque el pedido quede «Devuelto»
	@Test
	void laDevolucionRestaEnSuFechaYNoEnLaDeLaVenta() throws Exception {
		Producto taladro = producto("Taladro", "100", "60", herramientas);
		// El 30 de septiembre: 3 taladros y 1 pieza sin costo. Vuelven el 2 y el 3 de octubre
		Pedido pedido = confirmado(beto, dia(9, 30, 9, 0), taladro, 3, pieza, 1);
		pedido.pagar(dia(9, 30, 10, 0));
		pedido.entregar(personal, dia(9, 30, 11, 0));
		devuelve(pedido, dia(10, 2, 10, 0), 0, "1", true);
		devuelve(pedido, dia(10, 3, 10, 0), 0, "2", false);
		devuelve(pedido, dia(10, 3, 11, 0), 1, "1", true);
		assertThat(pedido.getEstado()).isEqualTo(bo.edu.uagrm.tienda.entity.EstadoPedido.DEVUELTO);
		pedidoRepository.save(pedido);
		pagado(ana, dia(10, 5, 10, 0), taladro, 5);

		MvcTestResult octubre = ventas(contador, OCTUBRE);
		assertThat(octubre).bodyJson().extractingPath("$.actual.vendido").isEqualTo(500.0);
		assertThat(octubre).bodyJson().extractingPath("$.actual.devolucionesCantidad").isEqualTo(3);
		assertThat(octubre).bodyJson().extractingPath("$.actual.devolucionesImporte").isEqualTo(350.0);
		assertThat(octubre).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(150.0);
		// 5 × 40 vendidos menos 3 × 40 devueltos, sobre los Bs 200 netos con costo
		assertThat(octubre).bodyJson().extractingPath("$.actual.margen").isEqualTo(80.0);
		assertThat(octubre).bodyJson().extractingPath("$.actual.margenPorcentaje").isEqualTo(40.0);
		assertThat(octubre).bodyJson().extractingPath("$.actual.promedio").isEqualTo(500.0);

		MvcTestResult septiembre = ventas(contador, "?desde=2025-09-01&hasta=2025-09-30");
		assertThat(septiembre).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(350.0);
		assertThat(septiembre).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(1);
		assertThat(septiembre).bodyJson().extractingPath("$.actual.devolucionesCantidad").isEqualTo(0);

		// Con los filtros: de Ana (público general) no volvió nada, ni del mostrador
		assertThat(ventas(contador, OCTUBRE + "&tipo=PUBLICO_GENERAL")).bodyJson()
				.extractingPath("$.actual.ingresos").isEqualTo(500.0);
		assertThat(ventas(contador, OCTUBRE + "&canal=TIENDA")).bodyJson()
				.extractingPath("$.actual.devolucionesImporte").isEqualTo(0.0);
	}

	// HU-26 (casos límite): sin ventas en el período, los ingresos y el margen quedan negativos y sin porcentaje
	@Test
	void unPeriodoSoloConDevolucionesQuedaNegativo() throws Exception {
		Producto taladro = producto("Taladro", "100", "60", herramientas);
		Pedido pedido = pagado(ana, dia(9, 30, 10, 0), taladro, 2);
		pedido.entregar(personal, dia(9, 30, 11, 0));
		pedidoRepository.save(devuelve(pedido, dia(10, 1, 0, 0), 0, "1", true));

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(-100.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.margen").isEqualTo(-40.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.margenPorcentaje").isNull();
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(0);
	}

	// HU-18 RF-6, RF-2: el escenario de la historia, con el período que vuelve
	@Test
	void resumenDelEscenario() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 2);
		pagado(ana, dia(10, 9, 10, 0), 4);
		pagado(beto, dia(10, 20, 10, 0), 6);
		Pedido aDevolver = confirmado(ana, dia(10, 3, 9, 0), pieza, 1);
		aDevolver.vencer(dia(10, 3, 9, 30));
		aDevolver.marcarPagoADevolver(dia(10, 3, 10, 0));
		pedidoRepository.save(aDevolver);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.periodo.desde").isEqualTo("2025-10-01");
		assertThat(resumen).bodyJson().extractingPath("$.periodo.hasta").isEqualTo("2025-10-22");
		assertThat(resumen).bodyJson().extractingPath("$.periodo.anteriorDesde").isEqualTo("2025-09-09");
		assertThat(resumen).bodyJson().extractingPath("$.periodo.anteriorHasta").isEqualTo("2025-09-30");
		assertThat(resumen).bodyJson().extractingPath("$.periodo.agrupado").isEqualTo("DIA");
		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(600.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(3);
		assertThat(resumen).bodyJson().extractingPath("$.actual.promedio").isEqualTo(200.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devolverCantidad").isEqualTo(1);
		assertThat(resumen).bodyJson().extractingPath("$.actual.devolverImporte").isEqualTo(50.0);
	}

	// HU-18 RF-7: el período anterior de igual largo
	@Test
	void comparaConElAnterior() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 2);
		pagado(ana, dia(9, 9, 0, 0), 3);
		pagado(ana, dia(9, 30, 23, 59), 3);
		pagado(ana, dia(9, 8, 23, 59), 50);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.anterior.ingresos").isEqualTo(300.0);
		assertThat(resumen).bodyJson().extractingPath("$.anterior.pedidos").isEqualTo(2);
		assertThat(resumen).bodyJson().extractingPath("$.anterior.promedio").isEqualTo(150.0);
	}

	// HU-18 RF-8, RF-20: el escenario del margen; un costo mayor que el precio da un margen negativo
	@Test
	void margenSoloConCosto() throws Exception {
		Producto martillo = producto("Martillo", "85.50", "60", herramientas);
		Producto pinza = producto("Pinza", "40", null, herramientas);
		pagado(ana, dia(10, 2, 10, 0), martillo, 2, pinza, 1);
		martillo.cambiarCosto(new BigDecimal("70"));
		productoRepository.save(martillo);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(211.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.margen").isEqualTo(51.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.margenPorcentaje").isEqualTo(29.8);
		assertThat(resumen).bodyJson().extractingPath("$.actual.vendidoSinCosto").isEqualTo(40.0);

		Producto caro = producto("Caro", "10", "15", herramientas);
		pagado(ana, dia(9, 20, 10, 0), caro, 3);
		MvcTestResult anterior = ventas(contador, OCTUBRE);
		assertThat(anterior).bodyJson().extractingPath("$.anterior.margen").isEqualTo(-15.0);
		assertThat(anterior).bodyJson().extractingPath("$.anterior.margenPorcentaje").isEqualTo(-50.0);
	}

	// HU-18 RF-6, RF-8, RF-22: sin ventas no se divide por cero
	@Test
	void sinVentasNoDivide() throws Exception {
		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).hasStatus(HttpStatus.OK);
		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(0.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.promedio").isNull();
		assertThat(resumen).bodyJson().extractingPath("$.actual.margen").isNull();
		assertThat(resumen).bodyJson().extractingPath("$.actual.margenPorcentaje").isNull();
		assertThat(perdidos(OCTUBRE)).bodyJson().extractingPath("$.proporcion").isNull();
	}

	// HU-18 RF-9
	@Test
	void porFechaIncluyeLosDiasSinVentas() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 2);
		pagado(ana, dia(10, 2, 18, 0), 1);
		pagado(ana, dia(10, 22, 23, 0), 4);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.porFecha.length()").isEqualTo(22);
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[0].fecha").isEqualTo("2025-10-01");
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[0].ingresos").isEqualTo(0.0);
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[1].ingresos").isEqualTo(150.0);
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[1].pedidos").isEqualTo(2);
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[21].fecha").isEqualTo("2025-10-22");
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[21].ingresos").isEqualTo(200.0);
	}

	// HU-18 RF-9: un año entero son 13 meses como máximo
	@Test
	void porMesSiPasaDe62Dias() throws Exception {
		pagado(ana, dia(1, 15, 10, 0), 2);
		pagado(ana, dia(10, 2, 10, 0), 1);

		MvcTestResult resumen = ventas(contador, "?desde=2024-10-23&hasta=2025-10-22");

		assertThat(resumen).bodyJson().extractingPath("$.periodo.agrupado").isEqualTo("MES");
		assertThat(resumen).bodyJson().extractingPath("$.porFecha.length()").isEqualTo(13);
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[0].fecha").isEqualTo("2024-10");
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[3].fecha").isEqualTo("2025-01");
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[3].ingresos").isEqualTo(100.0);
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[12].fecha").isEqualTo("2025-10");
		assertThat(resumen).bodyJson().extractingPath("$.porFecha[12].ingresos").isEqualTo(50.0);
	}

	// HU-18 RF-10: lunes a domingo y las 24 horas, en la hora guardada (la de Bolivia)
	@Test
	void porDiaDeSemanaYHora() throws Exception {
		// Miércoles 1 a las 8 y a las 8:59; sábado 4 a las 23
		pagado(ana, dia(10, 1, 8, 0), 1);
		pagado(ana, dia(10, 1, 8, 59), 2);
		pagado(ana, dia(10, 4, 23, 0), 4);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.porDiaSemana[*].dia").asArray().containsExactly(1, 2, 3, 4, 5,
				6, 7);
		assertThat(numeros(resumen, "$.porDiaSemana[*].ingresos")).containsExactly(0.0, 0.0, 150.0, 0.0, 0.0, 200.0,
				0.0);
		assertThat(resumen).bodyJson().extractingPath("$.porHora.length()").isEqualTo(24);
		assertThat(resumen).bodyJson().extractingPath("$.porHora[8].hora").isEqualTo(8);
		assertThat(resumen).bodyJson().extractingPath("$.porHora[8].pedidos").isEqualTo(2);
		assertThat(resumen).bodyJson().extractingPath("$.porHora[23].ingresos").isEqualTo(200.0);
	}

	// HU-18 RF-14: la categoría actual del producto, también si está inactivo; de mayor a menor
	@Test
	void porCategoriaActual() throws Exception {
		Producto pala = producto("Pala", "100", "60", herramientas);
		Producto manguera = producto("Manguera", "30", null, jardin);
		pagado(ana, dia(10, 2, 10, 0), pala, 1, manguera, 1);
		pagado(ana, dia(10, 3, 10, 0), manguera, 1);
		// Se vendió en Herramientas y después pasó a Jardín, ya inactiva
		pala.editar("Pala", null, null, new BigDecimal("100"), UnidadVenta.UNIDAD, jardin, List.of());
		pala.desactivar();
		productoRepository.save(pala);
		pagado(ana, dia(10, 4, 10, 0), 1);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.porCategoria[*].categoria").asArray()
				.containsExactly("Jardín", "Herramientas");
		assertThat(numeros(resumen, "$.porCategoria[*].ingresos")).containsExactly(160.0, 50.0);
		assertThat(resumen).bodyJson().extractingPath("$.porCategoria[0].pedidos").isEqualTo(2);
		assertThat(resumen).bodyJson().extractingPath("$.porCategoria[0].margen").isEqualTo(40.0);
		assertThat(resumen).bodyJson().extractingPath("$.porCategoria[1].margen").isNull();
	}

	// HU-18 RF-5: el tipo limita el resumen, las fechas, las categorías y los perdidos
	@Test
	void filtraPorTipo() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 1);
		pagado(beto, dia(10, 3, 10, 0), 2);
		pagado(beto, dia(10, 4, 10, 0), 2);
		Pedido vencido = confirmado(ana, dia(10, 5, 10, 0), pieza, 1);
		vencido.vencer(dia(10, 5, 10, 30));
		pedidoRepository.save(vencido);

		MvcTestResult contratistas = ventas(contador, OCTUBRE + "&tipo=CONTRATISTA");

		assertThat(contratistas).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(200.0);
		assertThat(contratistas).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(2);
		assertThat(contratistas).bodyJson().extractingPath("$.porFecha[1].ingresos").isEqualTo(0.0);
		assertThat(contratistas).bodyJson().extractingPath("$.porCategoria[0].ingresos").isEqualTo(200.0);
		assertThat(perdidos(OCTUBRE + "&tipo=CONTRATISTA")).bodyJson().extractingPath("$.cantidad").isEqualTo(0);
		assertThat(perdidos(OCTUBRE)).bodyJson().extractingPath("$.cantidad").isEqualTo(1);
	}

	// HU-18 RF-15: los cuatro tipos, también sin ventas, sin importar el filtro
	@Test
	void porTipoMuestraLosCuatro() throws Exception {
		pagado(ana, dia(10, 2, 10, 0), 1);
		pagado(beto, dia(10, 3, 10, 0), 2);
		pagado(beto, dia(10, 4, 10, 0), 4);

		MvcTestResult resumen = ventas(contador, OCTUBRE + "&tipo=TALLER");

		assertThat(resumen).bodyJson().extractingPath("$.porTipo[*].tipo").asArray()
				.containsExactly("PUBLICO_GENERAL", "CONTRATISTA", "TALLER", "EMPRESA");
		assertThat(numeros(resumen, "$.porTipo[*].ingresos")).containsExactly(50.0, 300.0, 0.0, 0.0);
		assertThat(numeros(resumen, "$.porTipo[*].promedio")).containsExactly(50.0, 150.0, null, null);
	}

	// HU-18 RF-17: los confirmados del período que vencieron o se cancelaron, y cuántos se vendieron (sin contar
	// los que todavía esperan el pago)
	@Test
	void perdidosYProporcion() throws Exception {
		for (int i = 0; i < 7; i++) {
			pagado(ana, dia(10, 2 + i, 10, 0), 1);
		}
		for (int i = 0; i < 2; i++) {
			Pedido vencido = confirmado(ana, dia(10, 10 + i, 10, 0), pieza, 2);
			vencido.vencer(dia(10, 10 + i, 10, 30));
			pedidoRepository.save(vencido);
		}
		Pedido cancelado = confirmado(ana, dia(10, 12, 10, 0), pieza, 3);
		cancelado.cancelar(dia(10, 12, 10, 5));
		pedidoRepository.save(cancelado);
		pedidoRepository.save(confirmado(ana, dia(10, 22, 23, 50), pieza, 1));
		// Pagado tarde y sin stock: se devuelve fuera del sistema, no cuenta en la proporción (/code-review)
		Pedido aDevolver = confirmado(ana, dia(10, 13, 10, 0), pieza, 1);
		aDevolver.vencer(dia(10, 13, 10, 30));
		aDevolver.marcarPagoADevolver(dia(10, 13, 11, 0));
		pedidoRepository.save(aDevolver);
		// Confirmado en septiembre: no es de este período
		Pedido viejo = confirmado(ana, dia(9, 30, 10, 0), pieza, 1);
		viejo.vencer(dia(9, 30, 10, 30));
		pedidoRepository.save(viejo);

		MvcTestResult resumen = perdidos(OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.cantidad").isEqualTo(3);
		assertThat(resumen).bodyJson().extractingPath("$.importe").isEqualTo(350.0);
		assertThat(resumen).bodyJson().extractingPath("$.confirmados").isEqualTo(10);
		assertThat(resumen).bodyJson().extractingPath("$.vendidos").isEqualTo(7);
		assertThat(resumen).bodyJson().extractingPath("$.proporcion").isEqualTo(70.0);
		// El resumen de ventas ya no los calcula (/code-review, ronda 2)
		assertThat(ventas(contador, OCTUBRE)).bodyJson().doesNotHavePath("$.perdidos");
	}

	// --- HU-23: la venta del mostrador en los reportes ---

	// Una venta del mostrador de 50 × piezas, cobrada a esa hora; comprador null es el consumidor final
	private Pedido enTienda(Usuario comprador, bo.edu.uagrm.tienda.entity.MedioPago medio, LocalDateTime pago,
			int piezas) {
		Pedido venta = Pedido.enTienda(comprador, personal, medio,
				medio == bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO ? new BigDecimal("10000") : null,
				pago.minusMinutes(1), java.time.Duration.ofMinutes(10));
		venta.agregarLinea(pieza, new BigDecimal(piezas), PrecioDeVenta.sinDescuento(pieza.getPrecio()));
		venta.cobrarEnTienda(pago);
		return pedidoRepository.save(venta);
	}

	// HU-23 RF-21: las ventas del mostrador suman con las en línea; una anulada no suma
	@Test
	void cuentaLasVentasDelMostradorYNoLasAnuladas() throws Exception {
		pagado(ana, dia(10, 5, 10, 0), 2);
		enTienda(null, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO, dia(10, 6, 10, 0), 3);
		Pedido anulada = enTienda(null, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO, dia(10, 7, 10, 0), 4);
		anulada.anular(personal, "Error", dia(10, 7, 10, 5));
		pedidoRepository.save(anulada);

		MvcTestResult resultado = ventas(contador, OCTUBRE);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(resultado).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(250.0);
		assertThat(resultado).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(2);
	}

	// HU-23 RF-22: el canal filtra todas las secciones; el resumen reparte por canal y por medio de pago
	@Test
	void filtraPorCanalYRepartePorMedio() throws Exception {
		pagado(ana, dia(10, 5, 10, 0), 2);
		enTienda(null, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO, dia(10, 6, 10, 0), 3);
		enTienda(beto, bo.edu.uagrm.tienda.entity.MedioPago.QR, dia(10, 6, 11, 0), 1);

		MvcTestResult enTienda = ventas(contador, OCTUBRE + "&canal=TIENDA");
		assertThat(enTienda).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(200.0);
		assertThat(enTienda).bodyJson().extractingPath("$.actual.pedidos").isEqualTo(2);
		assertThat(numeros(enTienda, "$.porCategoria[*].ingresos")).containsExactly(200.0);
		assertThat(ventas(contador, OCTUBRE + "&canal=EN_LINEA")).bodyJson().extractingPath("$.actual.ingresos")
				.isEqualTo(100.0);
		// Un canal que no existe es «todos»
		assertThat(ventas(contador, OCTUBRE + "&canal=xx")).bodyJson().extractingPath("$.actual.ingresos")
				.isEqualTo(300.0);

		MvcTestResult todos = ventas(contador, OCTUBRE);
		assertThat(todos).bodyJson().extractingPath("$.porCanal[*].canal").asArray()
				.containsExactly("EN_LINEA", "TIENDA");
		assertThat(numeros(todos, "$.porCanal[*].ingresos")).containsExactly(100.0, 200.0);
		// HU-23 RF-35: en línea es su propia fila (la tienda no sabe con qué se pagó en la pasarela); QR, solo el mostrador
		assertThat(todos).bodyJson().extractingPath("$.porMedio[*].medio").asArray()
				.containsExactly("EN_LINEA", "QR", "EFECTIVO");
		assertThat(numeros(todos, "$.porMedio[*].ingresos")).containsExactly(100.0, 50.0, 150.0);
		assertThat(numeros(todos, "$.porMedio[*].pedidos")).containsExactly(1.0, 1.0, 1.0);
	}

	// HU-23 RF-35: las tres filas aparecen aunque no haya ventas
	@Test
	void losTresMediosAparecenSinVentas() throws Exception {
		MvcTestResult vacio = ventas(contador, OCTUBRE);

		assertThat(vacio).bodyJson().extractingPath("$.porMedio[*].medio").asArray()
				.containsExactly("EN_LINEA", "QR", "EFECTIVO");
		assertThat(numeros(vacio, "$.porMedio[*].pedidos")).containsExactly(0.0, 0.0, 0.0);
	}

	// HU-23 (decisiones de la historia): el consumidor final cuenta como «Público general»
	@Test
	void elConsumidorFinalCuentaComoPublicoGeneral() throws Exception {
		enTienda(null, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO, dia(10, 6, 10, 0), 3);

		MvcTestResult todos = ventas(contador, OCTUBRE);

		assertThat(numeros(todos, "$.porTipo[?(@.tipo == 'PUBLICO_GENERAL')].ingresos")).containsExactly(150.0);
		assertThat(ventas(contador, OCTUBRE + "&tipo=PUBLICO_GENERAL")).bodyJson().extractingPath("$.actual.ingresos")
				.isEqualTo(150.0);
		assertThat(ventas(contador, OCTUBRE + "&tipo=CONTRATISTA")).bodyJson().extractingPath("$.actual.ingresos")
				.isEqualTo(0.0);
	}

	// HU-23 RF-21: «pedidos perdidos» cuenta solo los de en línea; una venta del mostrador cancelada no es uno
	@Test
	void unaVentaDelMostradorCanceladaNoEsPedidoPerdido() throws Exception {
		Pedido perdido = confirmado(ana, dia(10, 5, 10, 0), pieza, 2);
		perdido.cancelar(dia(10, 5, 10, 10));
		pedidoRepository.save(perdido);
		Pedido cancelada = Pedido.enTienda(null, personal, bo.edu.uagrm.tienda.entity.MedioPago.QR, null,
				dia(10, 6, 10, 0), java.time.Duration.ofMinutes(10));
		cancelada.agregarLinea(pieza, new BigDecimal(3), PrecioDeVenta.sinDescuento(pieza.getPrecio()));
		cancelada.cancelar(dia(10, 6, 10, 2));
		pedidoRepository.save(cancelada);

		MvcTestResult resumen = perdidos(OCTUBRE);
		assertThat(resumen).bodyJson().extractingPath("$.cantidad").isEqualTo(1);
		assertThat(resumen).bodyJson().extractingPath("$.importe").isEqualTo(100.0);
		assertThat(perdidos(OCTUBRE + "&canal=TIENDA")).bodyJson().extractingPath("$.cantidad").isEqualTo(0);
	}

	// HU-23 RF-22 (/code-review): «Sin venderse» y «Clientes inactivos» también cuentan solo el canal elegido
	@Test
	void sinVenderseYClientesInactivosPorCanal() throws Exception {
		// Ana compró en línea hace 40 días; Beto, hace 5. La pieza solo se vendió en línea, y tiene stock
		pagado(ana, LocalDateTime.now().minusDays(40), 1);
		pagado(beto, LocalDateTime.now().minusDays(5), 1);
		pieza.aplicarMovimiento(new BigDecimal("10"));
		productoRepository.save(pieza);

		MvcTestResult inactivosEnLinea = mvc.get().uri("/api/reportes/clientes-inactivos?dias=30&canal=EN_LINEA")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
		assertThat(inactivosEnLinea).bodyJson().extractingPath("$.contenido[*].correo").asArray()
				.contains("ana.hu18@mail.com");
		MvcTestResult inactivosEnTienda = mvc.get().uri("/api/reportes/clientes-inactivos?dias=30&canal=TIENDA")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
		assertThat(inactivosEnTienda).bodyJson().extractingPath("$.contenido[*].correo").asArray()
				.doesNotContain("ana.hu18@mail.com");

		MvcTestResult sinVenderseEnLinea = mvc.get().uri("/api/reportes/sin-venta?dias=30&canal=EN_LINEA")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
		MvcTestResult sinVenderseEnTienda = mvc.get().uri("/api/reportes/sin-venta?dias=30&canal=TIENDA")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
		// En línea se vendió hace 5 días; en el mostrador, nunca
		assertThat(sinVenderseEnLinea).bodyJson().extractingPath("$.contenido[*].idProducto").asArray()
				.doesNotContain(pieza.getIdProducto().intValue());
		assertThat(sinVenderseEnTienda).bodyJson().extractingPath("$.contenido[*].idProducto").asArray()
				.contains(pieza.getIdProducto().intValue());
	}

	// --- HU-24 RF-19: los descuentos en el resumen ---

	// Un pedido en línea pagado, de cantidad × el rastrillo de Bs 100,00 con el porcentaje dado
	private Pedido conDescuento(Usuario cliente, LocalDateTime pago, Producto producto, int cantidad, int porcentaje) {
		Pedido pedido = Pedido.confirmar(cliente, "Ana Paz", "70000000", null, pago.minusMinutes(5), pago.plusMinutes(25));
		pedido.agregarLinea(producto, new BigDecimal(cantidad),
				PrecioDeVenta.de(producto.getPrecio(), porcentaje, pago.toLocalDate().plusDays(10)));
		pedido.pagar(pago);
		return pedidoRepository.save(pedido);
	}

	// HU-24 RF-19, escenario «El Contador mira el mes»: dos rastrillos con −15 % y otra venta de Bs 50,00
	@Test
	void resumenSumaLoDescontadoYLoVendidoConDescuento() throws Exception {
		Producto rastrillo = producto("Rastrillo", "100", null, jardin);
		conDescuento(ana, dia(10, 5, 10, 0), rastrillo, 2, 15);
		pagado(beto, dia(10, 6, 10, 0), 1);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.ingresos").isEqualTo(220.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.descontado").isEqualTo(30.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.vendidoConDescuento").isEqualTo(170.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidosConDescuento").isEqualTo(1);
	}

	// HU-24 RF-19: comparado con el período anterior
	@Test
	void losDescuentosSeComparanConElPeriodoAnterior() throws Exception {
		Producto rastrillo = producto("Rastrillo", "100", null, jardin);
		conDescuento(ana, dia(9, 20, 10, 0), rastrillo, 1, 10);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.descontado").isEqualTo(0.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidosConDescuento").isEqualTo(0);
		assertThat(resumen).bodyJson().extractingPath("$.anterior.descontado").isEqualTo(10.0);
		assertThat(resumen).bodyJson().extractingPath("$.anterior.vendidoConDescuento").isEqualTo(90.0);
		assertThat(resumen).bodyJson().extractingPath("$.anterior.pedidosConDescuento").isEqualTo(1);
	}

	// HU-24 RF-19: con los filtros de tipo de cliente y canal, como lo demás del resumen
	@Test
	void losDescuentosRespetanLosFiltrosDeTipoYCanal() throws Exception {
		Producto rastrillo = producto("Rastrillo", "100", null, jardin);
		conDescuento(ana, dia(10, 5, 10, 0), rastrillo, 2, 15);
		conDescuento(beto, dia(10, 6, 10, 0), rastrillo, 1, 20);

		assertThat(ventas(contador, OCTUBRE + "&tipo=CONTRATISTA")).bodyJson().extractingPath("$.actual.descontado")
				.isEqualTo(20.0);
		assertThat(ventas(contador, OCTUBRE + "&canal=TIENDA")).bodyJson().extractingPath("$.actual.descontado")
				.isEqualTo(0.0);
		assertThat(ventas(contador, OCTUBRE + "&canal=EN_LINEA")).bodyJson().extractingPath("$.actual.descontado")
				.isEqualTo(50.0);
	}

	// HU-24 RF-19 (casos límite): con la regla de venta de siempre, ni la anulada ni el pago a devolver suman, y
	// las líneas sin descuento tampoco
	@Test
	void anuladaPagoADevolverYLineasSinDescuentoNoSuman() throws Exception {
		Producto rastrillo = producto("Rastrillo", "100", null, jardin);
		Pedido anulada = Pedido.enTienda(null, personal, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO,
				new BigDecimal("10000"), dia(10, 7, 9, 59), java.time.Duration.ofMinutes(10));
		anulada.agregarLinea(rastrillo, BigDecimal.ONE, PrecioDeVenta.de(rastrillo.getPrecio(), 15, dia(10, 30, 0, 0).toLocalDate()));
		anulada.cobrarEnTienda(dia(10, 7, 10, 0));
		anulada.anular(personal, "Error", dia(10, 7, 10, 5));
		pedidoRepository.save(anulada);
		Pedido aDevolver = Pedido.confirmar(ana, "Ana Paz", "70000000", null, dia(10, 8, 9, 0), dia(10, 8, 9, 30));
		aDevolver.agregarLinea(rastrillo, BigDecimal.ONE, PrecioDeVenta.de(rastrillo.getPrecio(), 15, dia(10, 30, 0, 0).toLocalDate()));
		aDevolver.vencer(dia(10, 8, 9, 30));
		aDevolver.marcarPagoADevolver(dia(10, 8, 10, 0));
		pedidoRepository.save(aDevolver);
		pagado(beto, dia(10, 9, 10, 0), 2);

		MvcTestResult resumen = ventas(contador, OCTUBRE);

		assertThat(resumen).bodyJson().extractingPath("$.actual.descontado").isEqualTo(0.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.vendidoConDescuento").isEqualTo(0.0);
		assertThat(resumen).bodyJson().extractingPath("$.actual.pedidosConDescuento").isEqualTo(0);
	}

	private MvcTestResult inactivos(String filtros) {
		return mvc.get().uri("/api/reportes/clientes-inactivos?dias=30" + filtros)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
	}

	// HU-23 RF-36: quien compró hace poco en otro canal no está inactivo, con ningún canal elegido
	@Test
	void quienComproEnOtroCanalNoQuedaInactivo() throws Exception {
		pagado(ana, LocalDateTime.now().minusDays(40), 1);
		enTienda(ana, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO, LocalDateTime.now().minusDays(5), 1);

		for (String filtro : List.of("", "&canal=EN_LINEA", "&canal=TIENDA")) {
			assertThat(inactivos(filtro)).bodyJson().extractingPath("$.contenido[*].correo").asArray()
					.as(filtro).doesNotContain("ana.hu18@mail.com");
		}
	}

	// HU-23 RF-36: el canal elige a quién mirar; los pedidos y el total del inactivo son de todos los canales
	@Test
	void losPedidosYElTotalDelInactivoCuentanTodosLosCanales() throws Exception {
		pagado(beto, LocalDateTime.now().minusDays(40), 1);
		enTienda(beto, bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO, LocalDateTime.now().minusDays(50), 2);

		MvcTestResult enLinea = inactivos("&canal=EN_LINEA");

		assertThat(enLinea).bodyJson().extractingPath("$.contenido[?(@.correo == 'beto.hu18@mail.com')].pedidos")
				.asArray().containsExactly(2);
		assertThat(numeros(enLinea, "$.contenido[?(@.correo == 'beto.hu18@mail.com')].total")).containsExactly(150.0);
	}
}
