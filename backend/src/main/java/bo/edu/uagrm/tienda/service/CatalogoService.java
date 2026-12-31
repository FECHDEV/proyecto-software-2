package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.OrdenCatalogo;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.PortadaResponse;
import bo.edu.uagrm.tienda.dto.ProductoDetalleResponse;
import bo.edu.uagrm.tienda.dto.ProductoTarjetaResponse;
import bo.edu.uagrm.tienda.dto.SeccionResponse;
import bo.edu.uagrm.tienda.dto.VariantesResponse;
import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.entity.GrupoVariantes;
import bo.edu.uagrm.tienda.entity.PrecioDeVenta;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException.CampoInvalido;
import bo.edu.uagrm.tienda.exception.ProductoNoEncontradoException;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.service.TarjetasPorGrupo.Tarjeta;
import lombok.RequiredArgsConstructor;

// El catálogo público (HU-09; decisiones.md → Catálogo público): solo productos activos de categorías visibles, y
// nunca la cantidad en stock
@Service
@RequiredArgsConstructor
public class CatalogoService {

	static final int POR_PAGINA = 24;
	static final int POR_CARRUSEL = 12;
	static final int BUSQUEDA_MAXIMA = 100;
	private static final BigDecimal PRECIO_MAXIMO = new BigDecimal("99999.99");

	private final ProductoRepository productoRepository;
	private final BuscadorDeProductos buscador;
	private final CategoriaRepository categoriaRepository;
	private final PreciosDeVenta preciosDeVenta;
	private final OpinionService opinionService;
	private final Clock clock;

	public record Filtros(String texto, Long idCategoria, String marca, BigDecimal precioMin, BigDecimal precioMax,
			boolean soloDisponibles, OrdenCatalogo orden, int pagina) {
	}

	@Transactional(readOnly = true)
	public PaginaResponse<ProductoTarjetaResponse> listar(Filtros filtros) {
		validar(filtros);
		String marca = filtros.marca() == null || filtros.marca().isBlank() ? null
				: filtros.marca().strip().toLowerCase(Locale.ROOT);
		OrdenCatalogo orden = filtros.orden() == null ? OrdenCatalogo.RECIENTES : filtros.orden();
		// HU-24 RF-13: el filtro y el orden por precio, con el precio con descuento de hoy. HU-34 RF-8: la página se corta
		// después de juntar las variantes, así un grupo no se repite en la siguiente
		List<Tarjeta> tarjetas = TarjetasPorGrupo.agrupar(productoRepository.candidatos(buscador.ids(filtros.texto()),
				filtros.idCategoria(), marca, filtros.precioMin(), filtros.precioMax(), filtros.soloDisponibles(),
				LocalDate.now(clock), orden.porPrecio(), orden.orden()));
		// Una página negativa es la primera, como en la gestión (HU-07); una enorme, una que llega vacía
		int pagina = Busquedas.paginaValida(filtros.pagina(), POR_PAGINA);
		List<Tarjeta> deLaPagina = tarjetas.stream().skip((long) pagina * POR_PAGINA).limit(POR_PAGINA).toList();
		return new PaginaResponse<>(responder(deLaPagina), pagina, POR_PAGINA, tarjetas.size(),
				Math.ceilDiv(tarjetas.size(), POR_PAGINA));
	}

	@Transactional(readOnly = true)
	public PortadaResponse portada() {
		List<Tarjeta> todas = vitrina();
		List<Tarjeta> destacados = todas.stream().filter(Tarjeta::destacado).limit(POR_CARRUSEL).toList();
		List<Tarjeta> recientes = todas.stream().limit(POR_CARRUSEL).toList();
		Map<Categoria, List<Tarjeta>> porCategoria = new LinkedHashMap<>();
		categoriaRepository.findByVisibleTrueOrderByNombreClave().forEach(categoria -> {
			List<Tarjeta> suyas = todas.stream()
					.filter(tarjeta -> tarjeta.categorias().contains(categoria.getIdCategoria()))
					.limit(POR_CARRUSEL).toList();
			if (!suyas.isEmpty()) {
				porCategoria.put(categoria, suyas);
			}
		});
		// Un producto sale en más de un carrusel: se leen todos una sola vez
		Set<Tarjeta> juntas = new LinkedHashSet<>(destacados);
		juntas.addAll(recientes);
		porCategoria.values().forEach(juntas::addAll);
		Map<Long, ProductoTarjetaResponse> porId = responder(juntas).stream()
				.collect(Collectors.toMap(ProductoTarjetaResponse::idProducto, Function.identity()));
		Function<List<Tarjeta>, List<ProductoTarjetaResponse>> armar = tarjetas -> tarjetas.stream()
				.map(tarjeta -> porId.get(tarjeta.producto().idProducto())).toList();
		return new PortadaResponse(armar.apply(destacados), armar.apply(recientes),
				porCategoria.entrySet().stream().map(seccion -> new SeccionResponse(seccion.getKey().getIdCategoria(),
						seccion.getKey().getNombre(), armar.apply(seccion.getValue()))).toList());
	}

	// HU-10: el detalle con hasta 12 de su categoría, sin él ni sus variantes (HU-34 RF-12)
	@Transactional(readOnly = true)
	public ProductoDetalleResponse detalle(Long idProducto) {
		Producto producto = productoRepository.publico(idProducto).orElseThrow(ProductoNoEncontradoException::new);
		GrupoVariantes grupo = producto.getGrupo();
		VariantesResponse variantes = grupo == null ? null
				: VariantesResponse.from(grupo, productoRepository.delGrupo(grupo.getIdGrupo()).stream()
						.filter(otra -> otra.isActivo() && otra.getCategoria().isVisible()).toList());
		List<Tarjeta> relacionados = vitrina().stream()
				.filter(tarjeta -> tarjeta.categorias().contains(producto.getCategoria().getIdCategoria())
						&& !tarjeta.producto().idProducto().equals(idProducto)
						&& (grupo == null || !grupo.getIdGrupo().equals(tarjeta.producto().idGrupo())))
				.limit(POR_CARRUSEL).toList();
		return ProductoDetalleResponse.from(producto, preciosDeVenta.para(List.of(producto)).get(idProducto), variantes,
				opinionService.resumen(producto), responder(relacionados));
	}

	// Lo que lista el mapa del sitio: la misma regla que el catálogo, también agotado (plan 2026-11-07-seo)
	@Transactional(readOnly = true)
	public List<Long> idsPublicos() {
		return productoRepository.idsPublicos();
	}

	@Transactional(readOnly = true)
	public List<String> marcas() {
		return productoRepository.marcasDelCatalogo();
	}

	// Los carruseles de la portada y «Más de…» del detalle: lo disponible, lo más reciente primero. Se agrupa antes de
	// quitar lo agotado y de separar por categoría, para que la tarjeta cuente todas las variantes (HU-34 RF-12)
	private List<Tarjeta> vitrina() {
		return TarjetasPorGrupo
				.agrupar(productoRepository.candidatos(null, null, null, null, null, false, LocalDate.now(clock),
						OrdenCatalogo.RECIENTES.porPrecio(), OrdenCatalogo.RECIENTES.orden()))
				.stream().filter(tarjeta -> tarjeta.producto().disponible()).toList();
	}

	// HU-24 RF-12: los productos y sus precios, en una sola lectura de los descuentos
	private List<ProductoTarjetaResponse> responder(Collection<Tarjeta> tarjetas) {
		Map<Long, Producto> productos = productoRepository
				.conSuGrupo(tarjetas.stream().map(tarjeta -> tarjeta.producto().idProducto()).toList()).stream()
				.collect(Collectors.toMap(Producto::getIdProducto, Function.identity()));
		Map<Long, PrecioDeVenta> precios = preciosDeVenta.para(productos.values());
		return tarjetas.stream().map(tarjeta -> {
			Long id = tarjeta.producto().idProducto();
			return ProductoTarjetaResponse.from(productos.get(id), precios.get(id), tarjeta.cuantas(), tarjeta.desde());
		}).toList();
	}

	// HU-09 RF-13, RF-14: lo que la pantalla ya descarta, la API lo rechaza
	private static void validar(Filtros filtros) {
		List<CampoInvalido> errores = new ArrayList<>();
		if (filtros.texto() != null && filtros.texto().strip().length() > BUSQUEDA_MAXIMA) {
			errores.add(new CampoInvalido("q", "admite hasta " + BUSQUEDA_MAXIMA + " caracteres"));
		}
		validarPrecio("precioMin", filtros.precioMin(), errores);
		validarPrecio("precioMax", filtros.precioMax(), errores);
		if (errores.isEmpty() && filtros.precioMin() != null && filtros.precioMax() != null
				&& filtros.precioMin().compareTo(filtros.precioMax()) > 0) {
			errores.add(new CampoInvalido("precioMax", "tiene que ser mayor o igual que el mínimo"));
		}
		if (!errores.isEmpty()) {
			throw new CamposInvalidosException(errores);
		}
	}

	private static void validarPrecio(String campo, BigDecimal precio, List<CampoInvalido> errores) {
		if (precio == null) {
			return;
		}
		if (precio.signum() < 0 || precio.compareTo(PRECIO_MAXIMO) > 0) {
			errores.add(new CampoInvalido(campo, "tiene que estar entre 0 y 99 999,99"));
		} else if (precio.stripTrailingZeros().scale() > 2) {
			errores.add(new CampoInvalido(campo, "admite hasta dos decimales"));
		}
	}
}
