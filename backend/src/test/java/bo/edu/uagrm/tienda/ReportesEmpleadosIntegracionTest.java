package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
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

import bo.edu.uagrm.tienda.dto.reportes.ClienteQueCompra;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.entity.MedioPago;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.PrecioDeVenta;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.TipoCliente;
import bo.edu.uagrm.tienda.entity.UnidadVenta;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;
import bo.edu.uagrm.tienda.service.ReporteCompleto;
import bo.edu.uagrm.tienda.service.ReportesService;

// HU-30 RF-1 a RF-5: «Ventas por Empleado», /api/reportes/empleados. Como ReportesCompradoresIntegracionTest, los
// pedidos se arman con las entidades en fechas de 2025
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReportesEmpleadosIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String EMPLEADOS = "/api/reportes/empleados";
	private static final String OCTUBRE = "?desde=2025-10-01&hasta=2025-10-22";
	private static final String SUFIJO = ".hu30@mail.com";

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

	@Autowired
	private ReportesService reportesService;

	private String admin;
	private String contador;
	private Usuario ana;
	private Usuario beto;
	private Usuario ema;
	private Usuario leo;
	private Producto pieza;

	@BeforeEach
	void preparar() throws Exception {
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token(ADMIN, CLAVE_ADMIN);
		contador = cuentaCon("conta" + SUFIJO, "CONTADOR");
		ana = cliente("ana", TipoCliente.PUBLICO_GENERAL);
		beto = cliente("beto", TipoCliente.CONTRATISTA);
		ema = empleado("ema");
		leo = empleado("leo");
		Categoria herramientas = categoriaRepository.save(Categoria.crear("Herramientas", null));
		// Bs 100 la unidad: cada pedido vale 100 × la cantidad
		pieza = productoRepository.save(Producto.crear("Pieza", null, null, new BigDecimal("100"), UnidadVenta.UNIDAD,
				herramientas, List.of(), LocalDateTime.of(2025, 1, 1, 9, 0)));
	}

	@AfterEach
	void limpiar() {
		pedidoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
		usuarioRepository.findAll().stream().filter(usuario -> usuario.getCorreo().endsWith(SUFIJO))
				.forEach(usuarioRepository::delete);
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

	private Usuario cliente(String nombre, TipoCliente tipo) {
		Usuario usuario = Usuario.registrarCliente(nombre, "Paz", nombre + SUFIJO, "x", "70000000",
				LocalDateTime.of(2025, 1, 1, 9, 0));
		usuario.cambiarTipo(tipo);
		return usuarioRepository.save(usuario);
	}

	// Un pedido en línea de 100 × piezas, pagado a esa hora
	private Pedido enLinea(Usuario cliente, LocalDateTime pago, int piezas) {
		Pedido pedido = Pedido.confirmar(cliente, "Ana Paz", "70000000", null, pago.minusMinutes(5),
				pago.plusMinutes(25));
		pedido.agregarLinea(pieza, new BigDecimal(piezas), PrecioDeVenta.sinDescuento(pieza.getPrecio()));
		pedido.pagar(pago);
		return pedidoRepository.save(pedido);
	}

	private Usuario empleado(String nombre) {
		Usuario usuario = cliente(nombre, TipoCliente.PUBLICO_GENERAL);
		usuario.asignarRol(Rol.EMPLEADO);
		return usuarioRepository.save(usuario);
	}

	// Una venta del mostrador de 100 × piezas, todavía sin cobrar; sin comprador, el consumidor final
	private Pedido sinCobrar(Usuario vendedor, Usuario comprador, MedioPago medio, LocalDateTime registro, int piezas) {
		Pedido venta = Pedido.enTienda(comprador, vendedor, medio,
				medio == MedioPago.EFECTIVO ? new BigDecimal("100000") : null, registro, Duration.ofMinutes(10));
		venta.agregarLinea(pieza, new BigDecimal(piezas), PrecioDeVenta.sinDescuento(pieza.getPrecio()));
		return venta;
	}

	private Pedido venta(Usuario vendedor, Usuario comprador, MedioPago medio, LocalDateTime pago, int piezas) {
		Pedido venta = sinCobrar(vendedor, comprador, medio, pago.minusMinutes(1), piezas);
		venta.cobrarEnTienda(pago);
		return pedidoRepository.save(venta);
	}

	private void anulada(Usuario vendedor, LocalDateTime pago, int piezas) {
		Pedido venta = venta(vendedor, null, MedioPago.EFECTIVO, pago, piezas);
		venta.anular(leo, "Error", pago.plusMinutes(5));
		pedidoRepository.save(venta);
	}

	// Vuelve todo el día siguiente: queda «Devuelto»
	private void devolverTodo(Pedido pedido) {
		pedido.devolverProductos(ema,
				List.of(new Pedido.LineaQueVuelve(pedido.getLineas().getFirst(),
						pedido.getLineas().getFirst().getCantidad(), true)),
				"No le servía", MedioDevolucion.EFECTIVO, null, pedido.getPagado().plusDays(1));
		assertThat(pedido.getEstado()).isEqualTo(EstadoPedido.DEVUELTO);
		pedidoRepository.save(pedido);
	}

	private static LocalDateTime dia(int mes, int dia, int hora, int minuto) {
		return LocalDateTime.of(2025, mes, dia, hora, minuto);
	}

	private MvcTestResult empleados(String token, String consulta) {
		return mvc.get().uri(EMPLEADOS + consulta).header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange();
	}

	private List<String> nombres(MvcTestResult resultado) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), "$[*].nombre");
	}

	private static void tiene(MvcTestResult resultado, String campo, Object valor) {
		assertThat(resultado).bodyJson().extractingPath("$[0]." + campo).isEqualTo(valor);
	}

	// HU-30 RF-2 a RF-4, escenario «Quién vendió en el mes»
	@Test
	void ventasDeCadaPersona() throws Exception {
		venta(leo, null, MedioPago.EFECTIVO, dia(10, 2, 10, 0), 2);
		venta(ema, null, MedioPago.EFECTIVO, dia(10, 3, 10, 0), 1);
		venta(ema, ana, MedioPago.QR, dia(10, 4, 10, 0), 3);
		anulada(ema, dia(10, 5, 10, 0), 5);

		MvcTestResult resultado = empleados(contador, OCTUBRE);

		assertThat(resultado).hasStatus(HttpStatus.OK);
		assertThat(nombres(resultado)).containsExactly("ema", "leo");
		tiene(resultado, "ventas", 2);
		tiene(resultado, "total", 400.0);
		tiene(resultado, "promedio", 200.0);
		tiene(resultado, "efectivo", 100.0);
		tiene(resultado, "qr", 300.0);
		tiene(resultado, "anuladas", 1);
		tiene(resultado, "importeAnulado", 500.0);
		tiene(resultado, "activa", true);
		assertThat(resultado).bodyJson().extractingPath("$[1].ventas").isEqualTo(1);
		assertThat(resultado).bodyJson().extractingPath("$[1].total").isEqualTo(200.0);
		assertThat(resultado).bodyJson().extractingPath("$[1].qr").isEqualTo(0.0);
		assertThat(resultado).bodyJson().extractingPath("$[1].anuladas").isEqualTo(0);
	}

	// HU-30 RF-3: con todo anulado aparece igual, sin promedio y al final
	@Test
	void soloConVentasAnuladas() throws Exception {
		anulada(ema, dia(10, 5, 10, 0), 5);
		assertThat(nombres(empleados(contador, OCTUBRE))).containsExactly("ema");
		tiene(empleados(contador, OCTUBRE), "ventas", 0);

		// Por nombre iría primero
		venta(leo, null, MedioPago.EFECTIVO, dia(10, 2, 10, 0), 1);
		MvcTestResult conLeo = empleados(contador, OCTUBRE);
		assertThat(nombres(conLeo)).containsExactly("leo", "ema");
		assertThat(conLeo).bodyJson().extractingPath("$[1].promedio").isNull();
	}

	// HU-30 RF-2: es lo vendido, sin restar lo devuelto
	@Test
	void loDevueltoSigueContando() throws Exception {
		Pedido devuelta = venta(ema, null, MedioPago.EFECTIVO, dia(10, 5, 10, 0), 5);
		devolverTodo(devuelta);

		MvcTestResult resultado = empleados(contador, OCTUBRE);

		tiene(resultado, "ventas", 1);
		tiene(resultado, "total", 500.0);
		tiene(resultado, "anuladas", 0);
	}

	// HU-30 RF-2: solo lo cobrado en el período, por la fecha del pago; lo en línea no es de nadie
	@Test
	void soloLasVentasCobradasEnElPeriodo() throws Exception {
		Pedido vencida = sinCobrar(ema, null, MedioPago.QR, dia(10, 3, 9, 0), 1);
		vencida.vencer(dia(10, 3, 9, 10));
		pedidoRepository.save(vencida);
		Pedido aDevolver = sinCobrar(ema, null, MedioPago.QR, dia(10, 3, 9, 0), 1);
		aDevolver.vencer(dia(10, 3, 9, 10));
		aDevolver.marcarPagoADevolver(dia(10, 3, 10, 0));
		pedidoRepository.save(aDevolver);
		enLinea(ana, dia(10, 4, 10, 0), 1);
		assertThat(nombres(empleados(contador, OCTUBRE))).isEmpty();

		// Registrada en septiembre y cobrada en octubre; el último minuto cuenta, el día siguiente no
		Pedido deSeptiembre = sinCobrar(ema, null, MedioPago.QR, dia(9, 30, 23, 55), 1);
		deSeptiembre.cobrarEnTienda(dia(10, 1, 0, 0));
		pedidoRepository.save(deSeptiembre);
		venta(ema, null, MedioPago.EFECTIVO, dia(10, 22, 23, 59), 2);
		venta(ema, null, MedioPago.EFECTIVO, dia(10, 23, 0, 0), 9);
		tiene(empleados(contador, OCTUBRE), "total", 300.0);
	}

	// HU-30 RF-5: el tipo de cliente y el canal; el consumidor final es «Público general»
	@Test
	void respetaElTipoYElCanal() throws Exception {
		venta(ema, beto, MedioPago.EFECTIVO, dia(10, 2, 10, 0), 1);
		venta(ema, null, MedioPago.EFECTIVO, dia(10, 3, 10, 0), 2);

		tiene(empleados(contador, OCTUBRE + "&tipo=CONTRATISTA"), "total", 100.0);
		tiene(empleados(contador, OCTUBRE + "&tipo=PUBLICO_GENERAL"), "total", 200.0);
		tiene(empleados(contador, OCTUBRE + "&canal=TIENDA"), "total", 300.0);
		tiene(empleados(contador, OCTUBRE + "&canal=zz"), "total", 300.0);
		assertThat(nombres(empleados(contador, OCTUBRE + "&canal=EN_LINEA"))).isEmpty();
	}

	// HU-30 RF-2: suma lo mismo que «En tienda» en el resumen
	@Test
	void cuadraConElResumen() throws Exception {
		venta(leo, null, MedioPago.EFECTIVO, dia(10, 2, 10, 0), 2);
		venta(ema, ana, MedioPago.QR, dia(10, 3, 10, 0), 3);
		anulada(ema, dia(10, 5, 10, 0), 5);
		enLinea(ana, dia(10, 4, 10, 0), 7);

		List<Double> totales = JsonPath.read(empleados(contador, OCTUBRE).getResponse().getContentAsString(),
				"$[*].total");
		MvcTestResult resumen = mvc.get().uri("/api/reportes/ventas" + OCTUBRE)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + contador).exchange();
		List<Double> enTienda = JsonPath.read(resumen.getResponse().getContentAsString(),
				"$.porCanal[?(@.canal=='TIENDA')].ingresos");

		assertThat(totales.stream().mapToDouble(Double::doubleValue).sum()).isEqualTo(enTienda.getFirst());
	}

	// HU-30 RF-4: quien ya no es del personal, o tiene la cuenta desactivada, sigue saliendo
	@Test
	void laCuentaDesactivadaSigueSaliendo() throws Exception {
		venta(ema, null, MedioPago.EFECTIVO, dia(10, 2, 10, 0), 1);
		ema.asignarRol(Rol.CLIENTE);
		ema.desactivar();
		usuarioRepository.save(ema);

		MvcTestResult resultado = empleados(contador, OCTUBRE);

		tiene(resultado, "nombre", "ema");
		tiene(resultado, "activa", false);
	}

	// HU-30 RF-9: el archivo trae lo mismo que la pantalla, y a los dos grupos de clientes
	@Test
	void elReporteCompletoLosTrae() throws Exception {
		venta(ema, ana, MedioPago.EFECTIVO, dia(9, 2, 10, 0), 1);
		venta(ema, ana, MedioPago.EFECTIVO, dia(10, 2, 10, 0), 1);
		venta(ema, beto, MedioPago.QR, dia(10, 3, 10, 0), 2);

		ReporteCompleto completo = reportesService.completo("2025-10-01", "2025-10-22", null, null, null,
				leo.getIdUsuario());

		assertThat(completo.empleados()).singleElement()
				.satisfies(fila -> assertThat(fila.total()).isEqualByComparingTo("300"));
		assertThat(completo.resumenDeCompradores().nuevos()).isEqualTo(1);
		assertThat(completo.resumenDeCompradores().recurrentes()).isEqualTo(1);
		assertThat(completo.clientesQueCompran()).extracting(ClienteQueCompra::nuevo).containsExactly(true, false);
	}

	// HU-30 RF-1, escenario «Sin permiso»
	@Test
	void soloContadorYAdministrador() throws Exception {
		String empleado = cuentaCon("emp" + SUFIJO, "EMPLEADO");
		String clienteToken = cuentaCon("cli" + SUFIJO, null);

		assertThat(empleados(empleado, OCTUBRE)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(empleados(clienteToken, OCTUBRE)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(mvc.get().uri(EMPLEADOS + OCTUBRE).exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(empleados(admin, OCTUBRE)).hasStatus(HttpStatus.OK);
		assertThat(empleados(contador, "?desde=xx")).hasStatus(HttpStatus.BAD_REQUEST);
	}
}
