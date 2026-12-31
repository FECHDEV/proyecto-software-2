package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.entity.Descuento;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.DescuentoRepository;
import bo.edu.uagrm.tienda.repository.GrupoVariantesRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;

// HU-34: los grupos de variantes en la gestión y en el catálogo, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VariantesIntegracionTest {

	private static final String VARIANTES = "/api/gestion/variantes";
	private static final String CATALOGO = "/api/productos";

	@Autowired
	private MockMvcTester mvc;
	@Autowired
	private AdministradorInicial administradorInicial;
	@Autowired
	private MovimientoStockRepository movimientoRepository;
	@Autowired
	private DescuentoRepository descuentoRepository;
	@Autowired
	private ProductoRepository productoRepository;
	@Autowired
	private GrupoVariantesRepository grupoRepository;
	@Autowired
	private CategoriaRepository categoriaRepository;
	@Autowired
	private UsuarioRepository usuarioRepository;
	@Autowired
	private Clock clock;

	private String admin;
	private Integer herramientas;
	private Integer diez;
	private Integer trece;
	private Integer diecisiete;

	@BeforeEach
	void preparar() throws Exception {
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = leer(mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"admin@tienda.test\",\"contrasena\":\"clave-admin-pruebas\"}").exchange(), "$.token");
		herramientas = leer(enviar(HttpMethod.POST, "/api/gestion/categorias", "{\"nombre\":\"Herramientas\"}"),
				"$.idCategoria");
		diez = producto("Llave 10 mm", "22", 5);
		trece = producto("Llave 13 mm", "25", 5);
		diecisiete = producto("Llave 17 mm", "30", 5);
	}

	@AfterEach
	void limpiar() {
		movimientoRepository.deleteAll();
		descuentoRepository.deleteAll();
		productoRepository.deleteAll();
		grupoRepository.deleteAll();
		categoriaRepository.deleteAll();
	}

	private MvcTestResult enviar(HttpMethod metodo, String uri, String cuerpo) {
		return mvc.method(metodo).uri(uri).header(HttpHeaders.AUTHORIZATION, "Bearer " + admin)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
	}

	private static <T> T leer(MvcTestResult resultado, String ruta) throws Exception {
		return JsonPath.read(resultado.getResponse().getContentAsString(), ruta);
	}

	private Integer producto(String nombre, String precio, int stock) throws Exception {
		Integer id = leer(enviar(HttpMethod.POST, "/api/gestion/productos", """
				{"nombre":"%s","idCategoria":%d,"unidad":"UNIDAD","precio":%s}""".formatted(nombre, herramientas, precio)),
				"$.idProducto");
		if (stock > 0) {
			entrada(id, stock);
		}
		return id;
	}

	private MvcTestResult entrada(Integer id, int cantidad) {
		return enviar(HttpMethod.POST, "/api/inventario/" + id + "/entradas", "{\"cantidad\":" + cantidad + "}");
	}

	private static String variante(Integer id, String valor) {
		return "{\"idProducto\":%d,\"valor\":\"%s\"}".formatted(id, valor);
	}

	private static String grupo(String... variantes) {
		return "{\"nombre\":\"Llave combinada\",\"dato\":\"Medida\",\"variantes\":[%s]}"
				.formatted(String.join(",", variantes));
	}

	private Integer agrupar() throws Exception {
		MvcTestResult creado = enviar(HttpMethod.POST, VARIANTES,
				grupo(variante(diez, "10 mm"), variante(trece, "13 mm"), variante(diecisiete, "17 mm")));
		assertThat(creado).hasStatus(HttpStatus.CREATED);
		return leer(creado, "$.idGrupo");
	}

	private MvcTestResult get(String uri) {
		return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, "Bearer " + admin).exchange();
	}

	private List<Object> catalogo(String parametros, String ruta) throws Exception {
		return leer(mvc.get().uri(CATALOGO + parametros).exchange(), "$.contenido" + ruta);
	}

	// --- La gestión ---

	// RF-1, RF-3, RF-4, RF-6
	@Test
	void agrupaSinCambiarLosProductosYLosSeparaIgual() throws Exception {
		String antes = get("/api/gestion/productos/" + trece).getResponse().getContentAsString();

		Integer grupo = agrupar();

		assertThat(VariantesIntegracionTest.<List<String>>leer(get(VARIANTES + "/" + grupo), "$.variantes[*].valor")).containsExactly("10 mm",
				"13 mm", "17 mm");
		MvcTestResult producto = get("/api/gestion/productos/" + trece);
		assertThat(VariantesIntegracionTest.<Object>leer(producto, "$.grupo.nombre")).isEqualTo("Llave combinada");
		assertThat(VariantesIntegracionTest.<Object>leer(producto, "$.grupo.dato")).isEqualTo("Medida");
		assertThat(VariantesIntegracionTest.<Object>leer(producto, "$.grupo.valor")).isEqualTo("13 mm");

		assertThat(enviar(HttpMethod.DELETE, VARIANTES + "/" + grupo, "")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(get("/api/gestion/productos/" + trece).getResponse().getContentAsString()).isEqualTo(antes);
		assertThat(get(VARIANTES + "/" + grupo)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(catalogo("", "[*].nombre")).hasSize(3);
	}

	// RF-3, RF-4
	@Test
	void editaElOrdenYQuitaUnProducto() throws Exception {
		Integer grupo = agrupar();

		MvcTestResult editado = enviar(HttpMethod.PUT, VARIANTES + "/" + grupo,
				grupo(variante(diecisiete, "17 mm"), variante(diez, "10 mm")));

		assertThat(editado).hasStatus(HttpStatus.OK);
		assertThat(VariantesIntegracionTest.<List<Integer>>leer(get(VARIANTES + "/" + grupo), "$.variantes[*].idProducto"))
				.containsExactly(diecisiete, diez);
		assertThat(VariantesIntegracionTest.<Object>leer(get("/api/gestion/productos/" + trece), "$.grupo")).isNull();
	}

	// RF-2: cada error en su fila, y no se guarda nada
	@Test
	void rechazaValoresRepetidosYProductosDeOtroGrupo() throws Exception {
		agrupar();
		Integer azul = producto("Pintura azul", "40", 0);

		MvcTestResult repetido = enviar(HttpMethod.POST, VARIANTES,
				grupo(variante(azul, "Añil"), variante(diez, "10 mm"), variante(azul, "anil "), variante(999_999, "x")));

		assertThat(repetido).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(VariantesIntegracionTest.<List<String>>leer(repetido, "$.errores[*].campo")).containsExactly("variantes[1].idProducto",
				"variantes[2].idProducto", "variantes[2].valor", "variantes[3].idProducto");
		assertThat(VariantesIntegracionTest.<String>leer(repetido, "$.errores[0].mensaje")).contains("Llave combinada");
		assertThat(VariantesIntegracionTest.<Object>leer(get("/api/gestion/productos/" + azul), "$.grupo")).isNull();
		assertThat(grupoRepository.count()).isEqualTo(1);
	}

	// RF-1
	@Test
	void rechazaUnGrupoSinDatosOConDemasiados() throws Exception {
		assertThat(VariantesIntegracionTest.<List<String>>leer(enviar(HttpMethod.POST, VARIANTES, "{\"variantes\":[]}"),
				"$.errores[*].campo")).containsExactlyInAnyOrder("nombre", "dato", "variantes");
		String muchas = IntStream.rangeClosed(1, 31).mapToObj(i -> variante(i, "v" + i)).collect(Collectors.joining(","));
		assertThat(VariantesIntegracionTest.<List<String>>leer(enviar(HttpMethod.POST, VARIANTES, grupo(muchas)), "$.errores[*].campo"))
				.containsExactly("variantes");
		assertThat(VariantesIntegracionTest.<List<String>>leer(
				enviar(HttpMethod.POST, VARIANTES, grupo(variante(diez, " "), variante(trece, "x".repeat(41)))),
				"$.errores[*].campo")).containsExactlyInAnyOrder("variantes[0].valor", "variantes[1].valor");
	}

	// RF-1
	@Test
	void soloElAdministrador() throws Exception {
		assertThat(mvc.get().uri(VARIANTES + "/1").exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(enviar(HttpMethod.PUT, VARIANTES + "/999999", grupo(variante(diez, "10 mm"))))
				.hasStatus(HttpStatus.NOT_FOUND);
		Usuario usuario = usuarioRepository.findByCorreo("admin@tienda.test").orElseThrow();
		usuario.asignarRol(Rol.EMPLEADO);
		usuarioRepository.save(usuario);
		try {
			assertThat(get(VARIANTES + "/1")).hasStatus(HttpStatus.FORBIDDEN);
		} finally {
			usuario.asignarRol(Rol.ADMINISTRADOR);
			usuarioRepository.save(usuario);
		}
	}

	private MvcTestResult nueva(Integer grupo, String valor) {
		return enviar(HttpMethod.POST, "/api/gestion/productos", """
				{"nombre":"Llave combinada 19 mm","idCategoria":%d,"unidad":"UNIDAD","precio":33,"idGrupo":%d,"valor":"%s"}"""
				.formatted(herramientas, grupo, valor));
	}

	// RF-5
	@Test
	void laVarianteNuevaNaceAlFinalDelGrupo() throws Exception {
		Integer grupo = agrupar();

		MvcTestResult creada = nueva(grupo, " 19 mm ");

		assertThat(creada).hasStatus(HttpStatus.CREATED);
		assertThat(VariantesIntegracionTest.<Object>leer(creada, "$.grupo.valor")).isEqualTo("19 mm");
		assertThat(VariantesIntegracionTest.<List<String>>leer(get(VARIANTES + "/" + grupo), "$.variantes[*].valor")).last()
				.isEqualTo("19 mm");
	}

	// RF-2, RF-5: si no puede entrar al grupo, el producto no se crea
	@Test
	void laVarianteNuevaRechazadaNoDejaUnProductoSuelto() throws Exception {
		Integer grupo = agrupar();

		assertThat(VariantesIntegracionTest.<List<String>>leer(nueva(grupo, "13 MM"), "$.errores[*].campo")).containsExactly("valor");
		assertThat(VariantesIntegracionTest.<List<String>>leer(nueva(grupo, " "), "$.errores[*].campo")).containsExactly("valor");
		assertThat(VariantesIntegracionTest.<List<String>>leer(nueva(999_999, "19 mm"), "$.errores[*].campo")).containsExactly("idGrupo");
		assertThat(productoRepository.count()).isEqualTo(3);
	}

	// RF-4: guardar el grupo escribe la fila del producto, y no pisa el stock que cambió mientras tanto
	@Test
	void guardarElGrupoALaVezQueUnaEntradaNoPierdeStock() throws Exception {
		Integer grupo = agrupar();
		for (int i = 0; i < 8; i++) {
			String datos = i % 2 == 0 ? grupo(variante(diez, "10"), variante(trece, "13"))
					: grupo(variante(trece, "13 mm"), variante(diez, "10 mm"));
			List<Object> resultados = aLaVez(() -> enviar(HttpMethod.PUT, VARIANTES + "/" + grupo, datos),
					() -> entrada(diez, 1));
			assertThat((MvcTestResult) resultados.get(0)).hasStatus(HttpStatus.OK);
			assertThat((MvcTestResult) resultados.get(1)).hasStatus(HttpStatus.CREATED);
		}
		assertThat(productoRepository.findById(diez.longValue()).orElseThrow().getStock())
				.isEqualByComparingTo(new BigDecimal("13"));
	}

	// --- La tienda ---

	// RF-8, RF-9
	@Test
	void unaSolaTarjetaPorGrupo() throws Exception {
		agrupar();
		producto("Pala", "50", 5);

		MvcTestResult pagina = mvc.get().uri(CATALOGO).exchange();

		assertThat(VariantesIntegracionTest.<List<String>>leer(pagina, "$.contenido[*].nombre")).containsExactly("Pala", "Llave combinada");
		assertThat(VariantesIntegracionTest.<Integer>leer(pagina, "$.totalElementos")).isEqualTo(2);
		assertThat(pagina).bodyJson().extractingPath("$.contenido[1]").asMap().containsEntry("idProducto", diez)
				.containsEntry("variantes", 3).containsEntry("dato", "Medida").containsEntry("desde", true)
				.containsEntry("precio", 22.0);
		assertThat(pagina).bodyJson().extractingPath("$.contenido[0]").asMap().containsEntry("variantes", null)
				.containsEntry("dato", null).containsEntry("desde", false);
	}

	// RF-9: la más barata con el precio de hoy
	@Test
	void elDescuentoDecideCualLaRepresenta() throws Exception {
		agrupar();
		LocalDate hoy = LocalDate.now(clock);
		descuentoRepository.save(Descuento.deProducto(productoRepository.findById(diecisiete.longValue()).orElseThrow(),
				50, hoy, hoy, usuarioRepository.findByCorreo("admin@tienda.test").orElseThrow(), LocalDateTime.now(clock)));

		assertThat(catalogo("", "[*].idProducto")).containsExactly(diecisiete);
		assertThat(catalogo("", "[*].precio")).containsExactly(15.0);
	}

	// RF-10, RF-11
	@Test
	void unaBusquedaPrecisaTraeEsaVariante() throws Exception {
		agrupar();

		assertThat(catalogo("?q=llave 13", "[*].nombre")).containsExactly("Llave 13 mm");
		assertThat(catalogo("?q=combinada", "[*].nombre")).containsExactly("Llave combinada");
	}

	// RF-8, RF-10: la tarjeta habla solo de las que cumplen el filtro
	@Test
	void losFiltrosCuentanSoloLasQueCumplen() throws Exception {
		agrupar();

		assertThat(catalogo("?precioMin=24", "[*].variantes")).containsExactly(2);
		assertThat(catalogo("?precioMin=24", "[*].precio")).containsExactly(25.0);
		assertThat(catalogo("?precioMin=26", "[*].nombre")).containsExactly("Llave 17 mm");
	}

	// RF-8: la página se corta después de agrupar
	@Test
	void dosPaginasNoRepitenElGrupo() throws Exception {
		agrupar();
		for (int i = 0; i < 24; i++) {
			producto("Pala " + i, "50", 0);
		}
		List<Object> todos = new ArrayList<>(catalogo("", "[*].idProducto"));
		assertThat(todos).hasSize(24);
		todos.addAll(catalogo("?pagina=1", "[*].idProducto"));

		assertThat(todos).hasSize(25).doesNotHaveDuplicates();
	}

	// RF-12
	@Test
	void portadaYRelacionadosUsanLaMismaTarjeta() throws Exception {
		agrupar();
		Integer pala = producto("Pala", "50", 5);
		enviar(HttpMethod.PUT, "/api/gestion/productos/" + trece, """
				{"nombre":"Llave 13 mm","idCategoria":%d,"unidad":"UNIDAD","precio":25,"destacado":true}"""
				.formatted(herramientas));

		MvcTestResult portada = mvc.get().uri(CATALOGO + "/portada").exchange();
		assertThat(VariantesIntegracionTest.<List<String>>leer(portada, "$.destacados[*].nombre")).containsExactly("Llave combinada");
		assertThat(VariantesIntegracionTest.<List<String>>leer(portada, "$.recientes[*].nombre")).containsExactly("Pala", "Llave combinada");
		assertThat(VariantesIntegracionTest.<List<Integer>>leer(portada, "$.categorias[0].productos[*].variantes")).containsExactly(null, 3);

		assertThat(VariantesIntegracionTest.<List<String>>leer(mvc.get().uri(CATALOGO + "/" + pala).exchange(), "$.relacionados[*].nombre"))
				.containsExactly("Llave combinada");
		assertThat(VariantesIntegracionTest.<List<String>>leer(mvc.get().uri(CATALOGO + "/" + trece).exchange(), "$.relacionados[*].nombre"))
				.containsExactly("Pala");
	}

	// RF-12: las variantes pueden ser de categorías distintas
	@Test
	void cadaCategoriaMuestraElGrupoEntero() throws Exception {
		agrupar();
		Integer llaves = leer(enviar(HttpMethod.POST, "/api/gestion/categorias", "{\"nombre\":\"Llaves\"}"),
				"$.idCategoria");
		enviar(HttpMethod.PUT, "/api/gestion/productos/" + trece, """
				{"nombre":"Llave 13 mm","idCategoria":%d,"unidad":"UNIDAD","precio":25}""".formatted(llaves));
		Integer francesa = producto("Llave francesa", "60", 5);
		enviar(HttpMethod.PUT, "/api/gestion/productos/" + francesa, """
				{"nombre":"Llave francesa","idCategoria":%d,"unidad":"UNIDAD","precio":60}""".formatted(llaves));

		MvcTestResult portada = mvc.get().uri(CATALOGO + "/portada").exchange();
		assertThat(VariantesIntegracionTest.<List<Integer>>leer(portada, "$.categorias[*].productos[*].variantes"))
				.containsExactly(3, null, 3);
		MvcTestResult detalle = mvc.get().uri(CATALOGO + "/" + francesa).exchange();
		assertThat(VariantesIntegracionTest.<List<Integer>>leer(detalle, "$.relacionados[*].variantes")).containsExactly(3);
		assertThat(VariantesIntegracionTest.<List<Double>>leer(detalle, "$.relacionados[*].precio")).containsExactly(22.0);
	}

	// RF-13
	@Test
	void elDetalleTraeLosValoresALaVista() throws Exception {
		Integer grupo = agrupar();
		Integer agotada = leer(nueva(grupo, "19 mm"), "$.idProducto");
		enviar(HttpMethod.PUT, "/api/gestion/productos/" + diecisiete + "/activo", "{\"activo\":false}");

		MvcTestResult detalle = mvc.get().uri(CATALOGO + "/" + trece).exchange();

		assertThat(detalle).bodyJson().extractingPath("$.variantes").asMap().containsEntry("dato", "Medida");
		assertThat(VariantesIntegracionTest.<List<Integer>>leer(detalle, "$.variantes.opciones[*].idProducto")).containsExactly(diez, trece,
				agotada);
		assertThat(VariantesIntegracionTest.<List<Boolean>>leer(detalle, "$.variantes.opciones[*].disponible")).containsExactly(true, true,
				false);
	}

	// RF-13: sin otra entre qué elegir, es un producto cualquiera
	@Test
	void conUnaSolaALaVistaNoHaySelector() throws Exception {
		agrupar();
		for (Integer otra : List.of(diez, diecisiete)) {
			enviar(HttpMethod.PUT, "/api/gestion/productos/" + otra + "/activo", "{\"activo\":false}");
		}

		assertThat(VariantesIntegracionTest.<Object>leer(mvc.get().uri(CATALOGO + "/" + trece).exchange(), "$.variantes")).isNull();
		assertThat(catalogo("", "[*].nombre")).containsExactly("Llave 13 mm");
	}
}
