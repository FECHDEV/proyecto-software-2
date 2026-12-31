package bo.edu.uagrm.tienda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import bo.edu.uagrm.tienda.config.ImagenesProperties;
import bo.edu.uagrm.tienda.dto.ProductoRequest;
import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.entity.UnidadVenta;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.service.AlmacenImagenes;
import bo.edu.uagrm.tienda.service.CategoriaService;
import bo.edu.uagrm.tienda.service.FotosPorLimpiar;
import bo.edu.uagrm.tienda.service.ProductoService;

// HU-22 RF-13, RF-14: ninguna foto guardada, nueva o de antes, conserva sus datos ocultos
@SpringBootTest
@ActiveProfiles("test")
class FotosPorLimpiarIntegracionTest {

	@Autowired
	private FotosPorLimpiar fotosPorLimpiar;

	@Autowired
	private ProductoService productoService;

	@Autowired
	private CategoriaService categoriaService;

	@Autowired
	private ProductoRepository productoRepository;

	@Autowired
	private CategoriaRepository categoriaRepository;

	@Autowired
	private MovimientoStockRepository movimientoRepository;

	@Autowired
	private AlmacenImagenes almacen;

	@Autowired
	private ImagenesProperties imagenes;

	@Autowired
	private TransactionTemplate transaccion;

	private Long idCategoria;
	private Long idProducto;

	@BeforeEach
	void crearProducto() {
		limpiar();
		idCategoria = categoriaRepository.save(Categoria.crear("Herramientas", null)).getIdCategoria();
		idProducto = productoService.crear(new ProductoRequest("Martillo", null, null, idCategoria,
				UnidadVenta.UNIDAD, new BigDecimal("50"), null, null, false, null, null, null)).idProducto();
	}

	@AfterEach
	void limpiar() {
		transaccion.execute(estado -> productoRepository.findAll().stream()
				.flatMap(producto -> producto.getImagenes().stream()).toList()).forEach(foto -> {
					almacen.borrar(foto);
					AlmacenImagenes.nombresDeVersiones(foto).forEach(almacen::borrar);
				});
		categoriaRepository.findAll().stream().filter(categoria -> categoria.getImagen() != null)
				.forEach(categoria -> almacen.borrar(categoria.getImagen()));
		movimientoRepository.deleteAll();
		productoRepository.deleteAll();
		categoriaRepository.deleteAll();
	}

	// RF-13
	@Test
	void unaFotoNuevaSeGuardaSinSusDatos() throws IOException {
		String deProducto = productoService.agregarImagen(idProducto, foto("con-datos.jpg")).imagenes().getFirst();
		String deCategoria = categoriaService.cambiarImagen(idCategoria, foto("con-datos.png")).getImagen();

		assertThat(guardada(deProducto)).doesNotContain("Secreto");
		assertThat(guardada(deCategoria)).doesNotContain("Secreto");
	}

	// RF-14: con el mismo nombre, y una dañada no corta el recorrido
	@Test
	void lasQueYaEstabanSeLimpianUnaSolaVez() throws IOException {
		String danada = guardarComoAntes(FotoDePrueba.PNG_DANADO, "png");
		String foto = guardarComoAntes(foto("con-datos.webp"), "webp");
		String deCategoria = almacen.guardar(foto("con-datos.png"), "png");
		transaccion.executeWithoutResult(
				estado -> categoriaRepository.findById(idCategoria).orElseThrow().cambiarImagen(deCategoria));

		fotosPorLimpiar.limpiar();

		assertThat(guardada(foto)).doesNotContain("Secreto");
		assertThat(guardada(deCategoria)).doesNotContain("Secreto");
		assertThat(almacen.leer(danada)).contains(FotoDePrueba.PNG_DANADO);

		Path archivo = imagenes.directorio().resolve(foto);
		FileTime antes = FileTime.fromMillis(0);
		Files.setLastModifiedTime(archivo, antes);
		fotosPorLimpiar.limpiar();
		assertThat(Files.getLastModifiedTime(archivo)).isEqualTo(antes);
	}

	// RF-14: un producto que no se puede leer no deja sin limpiar a los demás ni a las categorías
	@Test
	void unFalloAlLeerUnProductoNoCortaElRecorrido() throws IOException {
		String foto = guardarComoAntes(foto("con-datos.jpg"), "jpg");
		ProductoRepository conUnoRoto = mock(ProductoRepository.class);
		given(conUnoRoto.idsConImagenes()).willReturn(List.of(-1L, idProducto));
		given(conUnoRoto.findById(-1L)).willThrow(new IllegalStateException("base"));
		given(conUnoRoto.findById(idProducto)).willAnswer(invocacion -> productoRepository.findById(idProducto));

		new FotosPorLimpiar(conUnoRoto, categoriaRepository, almacen, transaccion).limpiar();

		assertThat(guardada(foto)).doesNotContain("Secreto");
	}

	// Caso límite: el Administrador la quita mientras se limpia; no queda suelta en la carpeta
	@Test
	void unaFotoQuitadaMientrasSeLimpiaNoQuedaHuerfana() throws IOException {
		String foto = guardarComoAntes(foto("con-datos.jpg"), "jpg");
		AlmacenImagenes conQuitadaEnElMedio = new AlmacenImagenes(imagenes) {
			@Override
			public void reemplazar(String nombre, byte[] contenido) {
				productoService.quitarImagen(idProducto, foto);
				super.reemplazar(nombre, contenido);
			}
		};

		new FotosPorLimpiar(productoRepository, categoriaRepository, conQuitadaEnElMedio, transaccion).limpiar();

		assertThat(imagenes.directorio().resolve(foto)).doesNotExist();
	}

	private String guardarComoAntes(byte[] contenido, String extension) {
		String foto = almacen.guardar(contenido, extension);
		transaccion.executeWithoutResult(
				estado -> productoRepository.findById(idProducto).orElseThrow().agregarImagen(foto));
		return foto;
	}

	private String guardada(String nombre) {
		return new String(almacen.leer(nombre).orElseThrow(), StandardCharsets.ISO_8859_1);
	}

	private static byte[] foto(String archivo) throws IOException {
		try (InputStream entrada = FotosPorLimpiarIntegracionTest.class.getResourceAsStream("/fotos/" + archivo)) {
			return entrada.readAllBytes();
		}
	}
}
