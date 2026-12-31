package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.repository.CajaRepository;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.CobroRepository;
import bo.edu.uagrm.tienda.repository.CompraRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.ProveedorRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;

// HU-32: los proveedores y las compras, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ComprasIntegracionTest {

	private static final String ADMIN = "admin@tienda.test";
	private static final String CLAVE_ADMIN = "clave-admin-pruebas";
	private static final String COMPRAS = "/api/compras";
	private static final String PROVEEDORES = "/api/proveedores";
	private static final List<String> CORREOS = List.of("eva.hu32@mail.com", "con.hu32@mail.com",
			"ana.hu32@mail.com");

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
	private CompraRepository compraRepository;
	@Autowired
	private ProveedorRepository proveedorRepository;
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
	private Integer aceros;

	@BeforeEach
	void preparar() throws Exception {
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token(ADMIN, CLAVE_ADMIN);
		eva = cuentaCon("eva.hu32@mail.com", "EMPLEADO");
		herramientas = leer(post("/api/gestion/categorias", admin, "{\"nombre\":\"Herramientas\"}"), "$.idCategoria");
		martillo = leer(post("/api/gestion/productos", admin, """
				{"nombre":"Martillo","idCategoria":%d,"unidad":"UNIDAD","precio":85,"costo":60}""".formatted(herramientas)),
				"$.idProducto");
		assertThat(post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":10}", martillo))
				.hasStatus(HttpStatus.CREATED);
		aceros = proveedor("Aceros Núñez");
	}

	@AfterEach
	void limpiar() {
		reloj.reiniciar();
		cajaRepository.deleteAll();
		movimientoRepository.deleteAll();
		compraRepository.deleteAll();
		proveedorRepository.deleteAll();
		cobroRepository.deleteAll();
		pedidoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
		CORREOS.forEach(correo -> usuarioRepository.findByCorreo(correo).ifPresent(usuarioRepository::delete));
	}

	// --- Proveedores ---

	// RF-1, RF-4
	@Test
	void creaYEditaUnProveedor() throws Exception {
		MvcTestResult creado = post(PROVEEDORES, admin, """
				{"nombre":"  Mayorista  ","contacto":"Rosa Vaca","telefono":"71234567","nit":"1023456","nota":" "}""");
		assertThat(creado).hasStatus(HttpStatus.CREATED);
		assertThat(creado).bodyJson().extractingPath("$.nombre").isEqualTo("Mayorista");
		assertThat(creado).bodyJson().extractingPath("$.nota").isNull();
		assertThat(creado).bodyJson().extractingPath("$.activo").isEqualTo(true);

		Integer mayorista = leer(creado, "$.idProveedor");
		assertThat(put(PROVEEDORES + "/{id}", admin, "{\"nombre\":\"Zeta\"}", mayorista))
				.hasStatus(HttpStatus.OK);
		assertThat(get(PROVEEDORES, admin)).bodyJson().extractingPath("$[*].nombre").asArray()
				.containsExactly("Aceros Núñez", "Zeta");
		assertThat(put(PROVEEDORES + "/{id}", admin, "{\"nombre\":\"Zeta\"}", 999999)).hasStatus(HttpStatus.NOT_FOUND);
	}

	// RF-2: sin contar tildes ni mayúsculas, también dos a la vez; guardar el mismo con su nombre sí
	@Test
	void unNombreNoSeRepite() throws Exception {
		assertThat(campo(post(PROVEEDORES, admin, "{\"nombre\":\"aceros nunez\"}"))).isEqualTo("nombre");
		assertThat(put(PROVEEDORES + "/{id}", admin, "{\"nombre\":\"ACEROS NÚÑEZ\"}", aceros)).hasStatus(HttpStatus.OK);

		List<Object> estados = aLaVez(
				() -> post(PROVEEDORES, admin, "{\"nombre\":\"Nuevo\"}").getResponse().getStatus(),
				() -> post(PROVEEDORES, admin, "{\"nombre\":\"nuevo\"}").getResponse().getStatus());
		assertThat(estados).containsExactlyInAnyOrder(201, 400);
	}

	// RF-1
	@ParameterizedTest
	@ValueSource(strings = { "{\"nombre\":\" \"}", "{}", "{\"nombre\":\"X\",\"nit\":\"12-A\"}",
			"{\"nombre\":\"X\",\"telefono\":\"123456789012345678901\"}" })
	void rechazaUnProveedorConDatosQueNoSirven(String cuerpo) {
		assertThat(post(PROVEEDORES, admin, cuerpo)).hasStatus(HttpStatus.BAD_REQUEST);
	}

	// RF-3, RF-4: conserva la deuda y no se le compra más, hasta activarlo
	@Test
	void unProveedorDesactivadoNoSeUsa() throws Exception {
		comprar(aCredito("null"));
		assertThat(put(PROVEEDORES + "/{id}/activo", admin, "{\"activo\":false}", aceros)).bodyJson()
				.extractingPath("$.deuda").isEqualTo(700.0);

		assertThat(campo(post(COMPRAS, admin, compra("10", "70", CONTADO)))).isEqualTo("idProveedor");
		put(PROVEEDORES + "/{id}/activo", admin, "{\"activo\":true}", aceros);
		comprar(CONTADO);
	}

	// --- Registrar ---

	// RF-5, RF-6, RF-10, RF-11, RF-15, RF-27: el escenario «Al contado, desde una caja»
	@Test
	void unaCompraAlContadoDesdeUnaCaja() throws Exception {
		Integer caja = abrir(eva);
		MvcTestResult registrada = post(COMPRAS, admin, """
				{"idProveedor":%d,"factura":" 4512 ","lineas":[{"idProducto":%d,"cantidad":10,"costo":70}],
				"credito":false,"medio":"EFECTIVO","idCaja":%d}""".formatted(aceros, martillo, caja));

		assertThat(registrada).hasStatus(HttpStatus.CREATED);
		assertThat(registrada).bodyJson().extractingPath("$.total").isEqualTo(700.0);
		assertThat(registrada).bodyJson().extractingPath("$.estado").isEqualTo("PAGADA");
		assertThat(registrada).bodyJson().extractingPath("$.factura").isEqualTo("4512");
		assertThat(registrada).bodyJson().extractingPath("$.pago.cajero").isEqualTo("Ana Paz");
		assertThat(registrada).bodyJson().extractingPath("$.pago.vuelveALaCaja").isEqualTo(true);
		assertThat(registrada).bodyJson().extractingPath("$.lineas[0].nombre").isEqualTo("Martillo");
		Integer idCompra = leer(registrada, "$.idCompra");
		productoQueda("20", "70");
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.esperado").isEqualTo(300.0);
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.compras").isEqualTo(700.0);
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.movimientos[0].idCompra")
				.isEqualTo(idCompra);
		// Con la caja abierta, su dueño no lo ve; el historial de stock lleva solo el número
		assertThat(get("/api/cajas/{id}", eva, caja)).bodyJson().extractingPath("$.movimientos").asArray().isEmpty();
		MvcTestResult historial = get("/api/inventario/{id}/movimientos", eva, martillo);
		assertThat(historial).bodyJson().extractingPath("$.contenido[0].tipo").isEqualTo("ENTRADA");
		assertThat(historial).bodyJson().extractingPath("$.contenido[0].idCompra").isEqualTo(idCompra);
		assertThat(historial).bodyJson().extractingPath("$.contenido[1].idCompra").isNull();
		assertThat(cuerpo(historial)).doesNotContain("Aceros", "70.0");
	}

	// RF-10: cada línea se redondea a centavos y después se suma
	@Test
	void elTotalSumaLineasRedondeadas() throws Exception {
		Integer cable = producto("Cable", "METRO");
		Integer soga = producto("Soga", "METRO");
		MvcTestResult registrada = post(COMPRAS, admin, """
				{"idProveedor":%d,"lineas":[{"idProducto":%d,"cantidad":0.5,"costo":0.01},
				{"idProducto":%d,"cantidad":1.5,"costo":0.03}],"credito":true}""".formatted(aceros, cable, soga));

		assertThat(registrada).bodyJson().extractingPath("$.lineas[*].importe").asArray().containsExactly(0.01, 0.05);
		assertThat(registrada).bodyJson().extractingPath("$.total").isEqualTo(0.06);
	}

	// RF-5, casos límite: se compra también un producto inactivo
	@Test
	void compraUnProductoInactivo() throws Exception {
		put("/api/gestion/productos/{id}/activo", admin, "{\"activo\":false}", martillo);

		comprar(CONTADO);

		productoQueda("20", "70");
		assertThat(get(COMPRAS + "/productos?texto=martillo", admin)).bodyJson().extractingPath("$[0].activo")
				.isEqualTo(false);
	}

	// RF-7, RF-11, RF-12, RF-14: nada se registra y se dice en qué campo
	@ParameterizedTest
	@CsvSource(delimiter = '|', textBlock = """
			0     | 70   | "credito":true                                             | lineas[0].cantidad
			1.5   | 70   | "credito":true                                             | lineas[0].cantidad
			10    | 0    | "credito":true                                             | lineas[0].costo
			10    | 1.001| "credito":true                                             | lineas[0].costo
			10    | 100000| "credito":true                                            | lineas[0].costo
			10    | null | "credito":true                                             | lineas[0].costo
			10    | 70   | "nota":"sin decir cómo se paga"                            | credito
			10    | 70   | "credito":false                                            | medio
			10    | 70   | "credito":false,"medio":"TRANSFERENCIA","comprobante":" "  | comprobante
			10    | 70   | "credito":true,"vence":"2020-01-01"                        | vence
			""")
	void rechazaUnaCompraConDatosQueNoSirven(String cantidad, String costo, String pago, String campo)
			throws Exception {
		assertThat(campo(post(COMPRAS, admin, compra(cantidad, costo, pago)))).isEqualTo(campo);
		assertThat(compraRepository.count()).isZero();
		productoQueda("10", "60");
	}

	// RF-7: las líneas con problemas, todas; sin líneas o con más de lo que admite el stock, tampoco
	@Test
	void rechazaLineasQueNoSirven() throws Exception {
		MvcTestResult rechazada = post(COMPRAS, admin, """
				{"idProveedor":%1$d,"credito":true,"lineas":[{"idProducto":%2$d,"cantidad":1,"costo":1},
				{"idProducto":%2$d,"cantidad":1,"costo":1},{"idProducto":999999,"cantidad":1,"costo":1}]}"""
				.formatted(aceros, martillo));
		assertThat(rechazada).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(rechazada).bodyJson().extractingPath("$.errores[*].campo").asArray()
				.containsExactly("lineas[1].idProducto", "lineas[2].idProducto");
		assertThat(campo(post(COMPRAS, admin, "{\"idProveedor\":%d,\"credito\":true,\"lineas\":[]}".formatted(aceros))))
				.isEqualTo("lineas");

		assertThat(post("/api/inventario/{id}/ajustes", admin, "{\"contada\":9999995,\"motivo\":\"CONTEO\"}", martillo))
				.hasStatus(HttpStatus.CREATED);
		assertThat(campo(post(COMPRAS, admin, compra("5", "70", CONTADO)))).isEqualTo("lineas[0].cantidad");
		assertThat(compraRepository.count()).isZero();
	}

	// RF-7: el total máximo, y la cantidad de productos
	@Test
	void unaCompraTieneTope() throws Exception {
		Integer cable = producto("Cable", "METRO");
		String linea = "{\"idProducto\":%d,\"cantidad\":99999.99,\"costo\":99999.99}";
		MvcTestResult cara = post(COMPRAS, admin, "{\"idProveedor\":%d,\"credito\":true,\"lineas\":[%s]}".formatted(aceros,
				linea.formatted(cable)));
		assertThat(campo(cara)).isEqualTo("lineas");
		assertThat(campo(post(COMPRAS, admin, "{\"idProveedor\":%d,\"credito\":true,\"lineas\":[%s]}".formatted(aceros,
				String.join(",", java.util.Collections.nCopies(101, linea.formatted(cable))))))).isEqualTo("lineas");
		assertThat(compraRepository.count()).isZero();
	}

	// RF-6: un formulario abierto antes de la compra no pisa el costo si no se lo tocó
	@Test
	void editarElProductoSinTocarElCostoLoConserva() throws Exception {
		comprar(CONTADO);
		assertThat(put("/api/gestion/productos/{id}", admin, """
				{"nombre":"Martillo de uña","idCategoria":%d,"unidad":"UNIDAD","precio":85,"costo":60,
				"conservarCosto":true}""".formatted(herramientas), martillo)).bodyJson().extractingPath("$.costo")
				.isEqualTo(70.0);
	}

	// RF-8: dos a la vez, una sola; con la primera anulada o con otro proveedor, sí
	@Test
	void unaFacturaNoSeRepite() throws Exception {
		String conFactura = "\"factura\":\"A-4512\"," + CONTADO;
		List<Object> estados = aLaVez(
				() -> post(COMPRAS, admin, compra("10", "70", conFactura)).getResponse().getStatus(),
				() -> post(COMPRAS, admin, compra("10", "70", conFactura)).getResponse().getStatus());
		assertThat(estados).containsExactlyInAnyOrder(201, 400);
		productoQueda("20", "70");
		assertThat(campo(post(COMPRAS, admin, compra("10", "70", conFactura.toLowerCase().replace("efectivo", "EFECTIVO")))))
				.isEqualTo("factura");

		anular(leer(get(COMPRAS, admin), "$.contenido[0].idCompra"));
		comprar(conFactura);
		aceros = proveedor("Mayorista");
		comprar(conFactura);
	}

	// RF-9: solo las entradas sueltas de los últimos 7 días, sin contar las compras
	@Test
	void avisaLasEntradasSueltas() throws Exception {
		comprar(CONTADO);
		MvcTestResult hoy = get(COMPRAS + "/productos?texto=MARTÍLLO", admin);
		assertThat(hoy).bodyJson().extractingPath("$[0].entradas.cantidad").isEqualTo(10.0);
		assertThat(hoy).bodyJson().extractingPath("$[0].costo").isEqualTo(70.0);
		assertThat(hoy).bodyJson().extractingPath("$[0].precio").isEqualTo(85.0);
		assertThat(hoy).bodyJson().extractingPath("$[0].stock").isEqualTo(20.0);

		reloj.avanzar(Duration.ofDays(7).minusMinutes(5)); // todavía dentro de los 7 días
		admin = token(ADMIN, CLAVE_ADMIN);
		assertThat(get(COMPRAS + "/productos?texto=martillo", admin)).bodyJson().extractingPath("$[0].entradas.cantidad")
				.isEqualTo(10.0);

		reloj.avanzar(Duration.ofDays(1));
		admin = token(ADMIN, CLAVE_ADMIN);
		assertThat(get(COMPRAS + "/productos?texto=martillo", admin)).bodyJson().extractingPath("$[0].entradas").isNull();
		assertThat(get(COMPRAS + "/productos?texto=", admin)).bodyJson().isEqualTo("[]");
	}

	// --- Pagar ---

	// RF-4, RF-12, RF-13, RF-17: el escenario «A crédito»
	@Test
	void unaCompraACreditoSeVenceYSePaga() throws Exception {
		String manana = LocalDate.now(reloj).plusDays(1).toString();
		Integer idCompra = comprar(aCredito("\"" + manana + "\""));
		assertThat(get(COMPRAS + "/{id}", admin, idCompra)).bodyJson().extractingPath("$.estado").isEqualTo("POR_PAGAR");
		assertThat(get(PROVEEDORES, admin)).bodyJson().extractingPath("$[0].deuda").isEqualTo(700.0);

		reloj.avanzar(Duration.ofDays(1)); // el día límite todavía no
		admin = token(ADMIN, CLAVE_ADMIN);
		assertThat(get(COMPRAS + "?estado=VENCIDAS", admin)).bodyJson().extractingPath("$.totalElementos").isEqualTo(0);
		assertThat(get(PROVEEDORES, admin)).bodyJson().extractingPath("$[0].vencido").isEqualTo(0.0);

		reloj.avanzar(Duration.ofDays(1));
		admin = token(ADMIN, CLAVE_ADMIN);
		assertThat(get(COMPRAS + "?estado=VENCIDAS", admin)).bodyJson().extractingPath("$.contenido[0].vencida")
				.isEqualTo(true);
		assertThat(get(PROVEEDORES, admin)).bodyJson().extractingPath("$[0].vencido").isEqualTo(700.0);

		assertThat(campo(pagar(idCompra, "\"medio\":\"TRANSFERENCIA\""))).isEqualTo("comprobante");
		MvcTestResult pagada = pagar(idCompra, "\"medio\":\"TRANSFERENCIA\",\"comprobante\":\"9912\"");
		assertThat(pagada).bodyJson().extractingPath("$.estado").isEqualTo("PAGADA");
		assertThat(pagada).bodyJson().extractingPath("$.vencida").isEqualTo(false);
		assertThat(pagada).bodyJson().extractingPath("$.pago.comprobante").isEqualTo("9912");
		assertThat(get(PROVEEDORES, admin)).bodyJson().extractingPath("$[0].deuda").isEqualTo(0.0);
	}

	// RF-13, RF-21, RF-22: pagarla y anularla a la vez termina anulada, y la caja, como estaba
	@Test
	void pagarYAnularALaVez() throws Exception {
		Integer caja = abrir(eva);
		Integer idCompra = comprar(aCredito("null"));

		List<Object> estados = aLaVez(
				() -> pagar(idCompra, "\"medio\":\"EFECTIVO\",\"idCaja\":" + caja).getResponse().getStatus(),
				() -> anular(idCompra).getResponse().getStatus());

		assertThat(estados.get(0)).isIn(200, 409);
		assertThat(estados.get(1)).isEqualTo(200);
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.esperado").isEqualTo(1000.0);
		productoQueda("10", "60");
	}

	// RF-15, RF-16: con una caja cerrada no se registra la compra ni el pago
	@Test
	void conUnaCajaCerradaNoSePagaNada() throws Exception {
		Integer caja = abrir(eva);
		Integer idCompra = comprar(aCredito("null"));
		assertThat(post("/api/cajas/{id}/cierre", eva, "{\"contado\":1000}", caja)).hasStatus(HttpStatus.OK);

		assertThat(pagar(idCompra, "\"medio\":\"EFECTIVO\",\"idCaja\":" + caja)).bodyJson().extractingPath("$.codigo")
				.isEqualTo("CAJA_NO_DISPONIBLE");
		assertThat(post(COMPRAS, admin, compra("10", "70", CONTADO + ",\"idCaja\":" + caja)))
				.hasStatus(HttpStatus.CONFLICT);
		assertThat(compraRepository.count()).isEqualTo(1);
		productoQueda("20", "70");
		Integer otra = abrir(eva);
		assertThat(pagar(idCompra, "\"medio\":\"EFECTIVO\",\"idCaja\":" + otra)).hasStatus(HttpStatus.OK);
		assertThat(get("/api/cajas/{id}", admin, otra)).bodyJson().extractingPath("$.totales.esperado").isEqualTo(300.0);
	}

	// RF-16: la de otro día o la que no existe, tampoco
	@Test
	void unaCajaDeOtroDiaNoSirve() throws Exception {
		Integer deAyer = abrir(eva);
		reloj.avanzar(Duration.ofDays(1));
		admin = token(ADMIN, CLAVE_ADMIN);
		for (Integer caja : List.of(deAyer, 999999)) {
			assertThat(post(COMPRAS, admin, compra("10", "70", CONTADO + ",\"idCaja\":" + caja))).bodyJson()
					.extractingPath("$.codigo").isEqualTo("CAJA_NO_DISPONIBLE");
		}
		productoQueda("10", "60");
	}

	// RF-22: dos pagos a la vez, uno; y una pagada no se paga otra vez
	@Test
	void sePagaUnaSolaVez() throws Exception {
		Integer caja = abrir(eva);
		Integer idCompra = comprar(aCredito("null"));
		String pago = "\"medio\":\"EFECTIVO\",\"idCaja\":" + caja;

		List<Object> estados = aLaVez(() -> pagar(idCompra, pago).getResponse().getStatus(),
				() -> pagar(idCompra, pago).getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(200, 409);
		assertThat(pagar(idCompra, pago)).bodyJson().extractingPath("$.codigo").isEqualTo("COMPRA_NO_PENDIENTE");
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.compras").isEqualTo(700.0);
	}

	// --- Anular ---

	// RF-18, RF-20, RF-21, RF-22, RF-27: el escenario «Anular»
	@Test
	void anularDevuelveElStockElCostoYElDinero() throws Exception {
		Integer caja = abrir(eva);
		Integer idCompra = comprar(CONTADO + ",\"idCaja\":" + caja);

		MvcTestResult anulada = anular(idCompra);

		assertThat(anulada).bodyJson().extractingPath("$.estado").isEqualTo("ANULADA");
		assertThat(anulada).bodyJson().extractingPath("$.anulacion.motivo").isEqualTo("Mal cargada");
		assertThat(anulada).bodyJson().extractingPath("$.anulacion.volvioALaCaja").isEqualTo(true);
		assertThat(anulada).bodyJson().extractingPath("$.pago.vuelveALaCaja").isEqualTo(false);
		productoQueda("10", "60");
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.esperado").isEqualTo(1000.0);
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.reintegros").isEqualTo(700.0);
		MvcTestResult historial = get("/api/inventario/{id}/movimientos", eva, martillo);
		assertThat(historial).bodyJson().extractingPath("$.contenido[0].tipo").isEqualTo("ANULACION");
		assertThat(historial).bodyJson().extractingPath("$.contenido[0].cantidad").isEqualTo(-10.0);
		assertThat(anular(idCompra)).bodyJson().extractingPath("$.codigo").isEqualTo("COMPRA_YA_ANULADA");
		assertThat(pagar(idCompra, "\"medio\":\"EFECTIVO\"")).hasStatus(HttpStatus.CONFLICT);
		assertThat(post(COMPRAS + "/{id}/anulacion", admin, "{\"motivo\":\" \"}", idCompra))
				.hasStatus(HttpStatus.BAD_REQUEST);
	}

	// RF-21: con la caja ya cerrada, el cierre queda como estaba
	@Test
	void conLaCajaCerradaElDineroNoVuelve() throws Exception {
		Integer caja = abrir(eva);
		Integer idCompra = comprar(CONTADO + ",\"idCaja\":" + caja);
		assertThat(post("/api/cajas/{id}/cierre", eva, "{\"contado\":300}", caja)).hasStatus(HttpStatus.OK);
		assertThat(get(COMPRAS + "/{id}", admin, idCompra)).bodyJson().extractingPath("$.pago.vuelveALaCaja")
				.isEqualTo(false);
		assertThat(get("/api/cajas/{id}", eva, caja)).bodyJson().extractingPath("$.movimientos[0].idCompra")
				.isEqualTo(idCompra); // RF-27: cerrada, su dueño ya lo ve

		assertThat(anular(idCompra)).bodyJson().extractingPath("$.anulacion.volvioALaCaja").isEqualTo(false);
		assertThat(get("/api/cajas/{id}", admin, caja)).bodyJson().extractingPath("$.totales.esperado").isEqualTo(300.0);
	}

	// RF-19: el escenario «Ya se vendió», y un producto que cambió de unidad
	@Test
	void sinStockNoSeAnula() throws Exception {
		Integer idCompra = comprar(CONTADO);
		assertThat(post("/api/inventario/{id}/ajustes", admin, "{\"contada\":4,\"motivo\":\"CONTEO\"}", martillo))
				.hasStatus(HttpStatus.CREATED);

		MvcTestResult rechazada = anular(idCompra);
		assertThat(rechazada).hasStatus(HttpStatus.CONFLICT);
		assertThat(rechazada).bodyJson().extractingPath("$.codigo").isEqualTo("COMPRA_NO_ANULABLE");
		assertThat(rechazada).bodyJson().extractingPath("$.lineas[0].nombre").isEqualTo("Martillo");
		assertThat(rechazada).bodyJson().extractingPath("$.lineas[0].disponible").isEqualTo(4.0);
		productoQueda("4", "70");

		post("/api/inventario/{id}/entradas", admin, "{\"cantidad\":50}", martillo);
		assertThat(put("/api/gestion/productos/{id}", admin, """
				{"nombre":"Martillo","idCategoria":%d,"unidad":"CAJA","precio":85,"costo":70}""".formatted(herramientas),
				martillo)).hasStatus(HttpStatus.OK);
		assertThat(anular(idCompra)).bodyJson().extractingPath("$.lineas[0].otraUnidad").isEqualTo(true);
		// La ficha conserva la unidad de la compra (RF-23)
		assertThat(get(COMPRAS + "/{id}", admin, idCompra)).bodyJson().extractingPath("$.lineas[0].unidad")
				.isEqualTo("UNIDAD");
	}

	// RF-20: anular en cualquier orden termina en el costo de la compra que sigue en pie
	@Test
	void anularEnCualquierOrdenDejaElCostoCorrecto() throws Exception {
		Integer primera = comprar(CONTADO); // 60 → 70
		Integer segunda = leer(post(COMPRAS, admin, compra("10", "80", CONTADO)), "$.idCompra"); // 70 → 80
		anular(primera);
		productoQueda("20", "80");
		anular(segunda);
		productoQueda("10", "60");

		primera = comprar(CONTADO);
		segunda = leer(post(COMPRAS, admin, compra("10", "80", CONTADO)), "$.idCompra");
		anular(segunda);
		productoQueda("20", "70");
		anular(primera);
		productoQueda("10", "60");
	}

	// RF-20: el costo escrito a mano después se respeta, y sin costo antes vuelve a quedar sin costo
	@Test
	void anularRespetaElCostoEscritoAMano() throws Exception {
		Integer idCompra = comprar(CONTADO);
		assertThat(put("/api/gestion/productos/{id}", admin, """
				{"nombre":"Martillo","idCategoria":%d,"unidad":"UNIDAD","precio":85,"costo":65}""".formatted(herramientas),
				martillo)).hasStatus(HttpStatus.OK);
		anular(idCompra);
		productoQueda("10", "65");

		martillo = producto("Sin costo", "UNIDAD");
		anular(comprar(CONTADO));
		assertThat(get(COMPRAS + "/productos?texto=sin costo", admin)).bodyJson().extractingPath("$[0].costo").isNull();
	}

	// Casos límite: dos anulaciones a la vez restan una sola vez
	@Test
	void seAnulaUnaSolaVez() throws Exception {
		Integer idCompra = comprar(CONTADO);

		List<Object> estados = aLaVez(() -> anular(idCompra).getResponse().getStatus(),
				() -> anular(idCompra).getResponse().getStatus());

		assertThat(estados).containsExactlyInAnyOrder(200, 409);
		productoQueda("10", "60");
	}

	// --- Ver ---

	// HU-09 RF-26: cada rol ve lo suyo; un producto inactivo no hay que reponerlo y una compra anulada no se debe
	@Test
	void elPanelCuentaLoPendienteDeCadaRol() throws Exception {
		Integer inactivo = producto("Cable", "METRO");
		assertThat(put("/api/inventario/{id}/minimo", admin, "{\"minimo\":5}", inactivo)).hasStatus(HttpStatus.OK);
		put("/api/gestion/productos/{id}/activo", admin, "{\"activo\":false}", inactivo);
		String manana = LocalDate.now(reloj).plusDays(1).toString();
		comprar(aCredito("\"" + manana + "\""));
		anular(comprar(aCredito("\"" + manana + "\"")));
		comprar(aCredito("null"));
		assertThat(put("/api/inventario/{id}/minimo", admin, "{\"minimo\":999}", martillo)).hasStatus(HttpStatus.OK);
		String contador = cuentaCon("con.hu32@mail.com", "CONTADOR");
		String cliente = cuentaCon("ana.hu32@mail.com", null);
		assertThat(get("/api/panel/pendientes", cliente)).hasStatus(HttpStatus.FORBIDDEN);
		assertThat(cuerpo(get("/api/panel/pendientes", contador))).contains("\"comprasVencidas\":0");

		reloj.avanzar(Duration.ofDays(2));

		assertThat(cuerpo(get("/api/panel/pendientes", token(ADMIN, CLAVE_ADMIN)))).isEqualTo(
				"{\"pedidosPorEntregar\":0,\"pagosADevolver\":0,\"productosConStockBajo\":1,\"comprasVencidas\":1,\"opinionesPorResponder\":0}");
		assertThat(cuerpo(get("/api/panel/pendientes", token("eva.hu32@mail.com", "secreta12")))).isEqualTo(
				"{\"pedidosPorEntregar\":0,\"pagosADevolver\":null,\"productosConStockBajo\":1,\"comprasVencidas\":null,\"opinionesPorResponder\":null}");
		assertThat(cuerpo(get("/api/panel/pendientes", token("con.hu32@mail.com", "secreta12")))).isEqualTo(
				"{\"pedidosPorEntregar\":null,\"pagosADevolver\":0,\"productosConStockBajo\":null,\"comprasVencidas\":1,\"opinionesPorResponder\":null}");
	}

	// RF-23: la más reciente primero, con sus filtros
	@Test
	void filtraLasCompras() throws Exception {
		Integer pagada = comprar(CONTADO);
		Integer anulada = comprar(CONTADO);
		anular(anulada);
		aceros = proveedor("Mayorista");
		Integer debe = comprar(aCredito("null"));

		assertThat(ids("")).containsExactly(debe, anulada, pagada);
		assertThat(ids("?estado=POR_PAGAR")).containsExactly(debe);
		assertThat(ids("?estado=VENCIDAS")).isEmpty();
		assertThat(ids("?estado=PAGADAS")).containsExactly(pagada);
		assertThat(ids("?estado=ANULADAS")).containsExactly(anulada);
		assertThat(ids("?proveedor=" + aceros)).containsExactly(debe);
		assertThat(ids("?pagina=99")).hasSize(3);
		assertThat(get(COMPRAS + "?estado=OTRO", admin)).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(get(COMPRAS + "?proveedor=x", admin)).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(get(COMPRAS + "/999999", admin)).bodyJson().extractingPath("$.codigo").isEqualTo("COMPRA_NO_ENCONTRADA");
		assertThat(get(COMPRAS + "/abc", admin)).hasStatus(HttpStatus.NOT_FOUND);
	}

	// RF-24: el período y lo que se debe hoy, sin las anuladas; exportar lleva lo mismo (RF-25, SeccionesDelReporte)
	@Test
	void elReporteDeCompras() throws Exception {
		comprar(CONTADO);
		anular(comprar(CONTADO));
		comprar(aCredito("\"" + LocalDate.now(reloj) + "\""));
		aceros = proveedor("Mayorista");
		comprar(CONTADO);
		String contador = cuentaCon("con.hu32@mail.com", "CONTADOR");

		MvcTestResult reporte = get("/api/reportes/compras", contador);
		assertThat(reporte).bodyJson().extractingPath("$.compras").isEqualTo(3);
		assertThat(reporte).bodyJson().extractingPath("$.total").isEqualTo(2100.0);
		assertThat(reporte).bodyJson().extractingPath("$.proveedores[*].nombre").asArray()
				.containsExactly("Aceros Núñez", "Mayorista");
		assertThat(reporte).bodyJson().extractingPath("$.proveedores[0].total").isEqualTo(1400.0);
		assertThat(reporte).bodyJson().extractingPath("$.deuda").isEqualTo(700.0);
		assertThat(reporte).bodyJson().extractingPath("$.vencido").isEqualTo(0.0);
		// Un período sin compras: la deuda sigue
		MvcTestResult antes = get("/api/reportes/compras?desde=2025-10-01&hasta=2025-10-22", contador);
		assertThat(antes).bodyJson().extractingPath("$.compras").isEqualTo(0);
		assertThat(antes).bodyJson().extractingPath("$.deudas[0].total").isEqualTo(700.0);
		assertThat(get("/api/reportes/exportar?formato=pdf", contador)).hasStatus(HttpStatus.OK);
		assertThat(get("/api/reportes/compras", eva)).hasStatus(HttpStatus.FORBIDDEN);
	}

	// RF-26
	@Test
	void cadaRolHaceLoSuyo() throws Exception {
		Integer idCompra = comprar(aCredito("null"));
		String contador = cuentaCon("con.hu32@mail.com", "CONTADOR");
		String cliente = cuentaCon("ana.hu32@mail.com", null);
		for (String ruta : List.of(PROVEEDORES, COMPRAS, COMPRAS + "/" + idCompra, COMPRAS + "/productos")) {
			assertThat(get(ruta, contador)).hasStatus(HttpStatus.OK);
			assertThat(get(ruta, eva)).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(get(ruta, cliente)).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(mvc.get().uri(ruta)).hasStatus(HttpStatus.UNAUTHORIZED);
		}
		for (String token : List.of(contador, eva, cliente)) {
			assertThat(post(PROVEEDORES, token, "{\"nombre\":\"X\"}")).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(put(PROVEEDORES + "/{id}", token, "{\"nombre\":\"X\"}", aceros)).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(put(PROVEEDORES + "/{id}/activo", token, "{\"activo\":false}", aceros))
					.hasStatus(HttpStatus.FORBIDDEN);
			assertThat(post(COMPRAS, token, compra("1", "1", CONTADO))).hasStatus(HttpStatus.FORBIDDEN);
			assertThat(post(COMPRAS + "/{id}/pago", token, "{\"medio\":\"EFECTIVO\"}", idCompra))
					.hasStatus(HttpStatus.FORBIDDEN);
			assertThat(post(COMPRAS + "/{id}/anulacion", token, "{\"motivo\":\"x\"}", idCompra))
					.hasStatus(HttpStatus.FORBIDDEN);
		}
	}

	// --- Ayudantes ---

	private static final String CONTADO = "\"credito\":false,\"medio\":\"EFECTIVO\"";

	private static String aCredito(String vence) {
		return "\"credito\":true,\"vence\":" + vence;
	}

	private String compra(String cantidad, String costo, String pago) {
		return "{\"idProveedor\":%d,\"lineas\":[{\"idProducto\":%d,\"cantidad\":%s,\"costo\":%s}],%s}".formatted(aceros,
				martillo, cantidad, costo, pago);
	}

	// 10 martillos a Bs 70
	private Integer comprar(String pago) throws Exception {
		MvcTestResult registrada = post(COMPRAS, admin, compra("10", "70", pago));
		assertThat(registrada).hasStatus(HttpStatus.CREATED);
		return leer(registrada, "$.idCompra");
	}

	private MvcTestResult pagar(Integer idCompra, String pago) {
		return post(COMPRAS + "/{id}/pago", admin, "{" + pago + "}", idCompra);
	}

	private MvcTestResult anular(Integer idCompra) {
		return post(COMPRAS + "/{id}/anulacion", admin, "{\"motivo\":\"Mal cargada\"}", idCompra);
	}

	private List<Integer> ids(String filtros) throws Exception {
		return leer(get(COMPRAS + filtros, admin), "$.contenido[*].idCompra");
	}

	private void productoQueda(String stock, String costo) {
		Producto producto = productoRepository.findById(martillo.longValue()).orElseThrow();
		assertThat(producto.getStock()).isEqualByComparingTo(stock);
		assertThat(producto.getCosto()).isEqualByComparingTo(costo);
	}

	private Integer proveedor(String nombre) throws Exception {
		MvcTestResult creado = post(PROVEEDORES, admin, "{\"nombre\":\"%s\"}".formatted(nombre));
		assertThat(creado).hasStatus(HttpStatus.CREATED);
		return leer(creado, "$.idProveedor");
	}

	private Integer producto(String nombre, String unidad) throws Exception {
		return leer(post("/api/gestion/productos", admin, """
				{"nombre":"%s","idCategoria":%d,"unidad":"%s","precio":85}""".formatted(nombre, herramientas, unidad)),
				"$.idProducto");
	}

	private Integer abrir(String token) throws Exception {
		return leer(post("/api/cajas", token, "{\"montoInicial\":1000}"), "$.idCaja");
	}

	private static String campo(MvcTestResult resultado) throws Exception {
		assertThat(resultado).hasStatus(HttpStatus.BAD_REQUEST);
		return leer(resultado, "$.errores[0].campo");
	}

	private MvcTestResult put(String uri, String token, String cuerpo, Object... variables) {
		return mvc.put().uri(uri, variables).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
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
