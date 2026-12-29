package bo.edu.uagrm.tienda.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.CompraRequest;
import bo.edu.uagrm.tienda.dto.CompraRequest.Linea;
import bo.edu.uagrm.tienda.dto.CompraResponse;
import bo.edu.uagrm.tienda.dto.CompraResumenResponse;
import bo.edu.uagrm.tienda.dto.FiltroDeCompras;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.PagoCompraRequest;
import bo.edu.uagrm.tienda.dto.ProductoCompraResponse;
import bo.edu.uagrm.tienda.entity.Caja;
import bo.edu.uagrm.tienda.entity.Compra;
import bo.edu.uagrm.tienda.entity.EstadoCompra;
import bo.edu.uagrm.tienda.entity.LineaCompra;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.MovimientoCaja;
import bo.edu.uagrm.tienda.entity.MovimientoStock;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.Proveedor;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException.CampoInvalido;
import bo.edu.uagrm.tienda.exception.CompraNoAnulableException;
import bo.edu.uagrm.tienda.exception.CompraNoAnulableException.Impedimento;
import bo.edu.uagrm.tienda.exception.CompraNoEncontradaException;
import bo.edu.uagrm.tienda.exception.CompraNoPendienteException;
import bo.edu.uagrm.tienda.exception.CompraYaAnuladaException;
import bo.edu.uagrm.tienda.repository.CajaRepository;
import bo.edu.uagrm.tienda.repository.CompraRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository.EntradasSueltas;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository.Comprometido;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.ProveedorRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

// Lo que la tienda les compra a sus proveedores (HU-32; decisiones.md → Proveedores y compras). Se bloquea siempre en
// este orden: el proveedor o la compra, después la caja y después los productos por id ascendente, como en una venta.
// READ_COMMITTED, como todo lo que lee después de esperar un bloqueo. Quién entra lo decide SecurityConfig
@Service
@RequiredArgsConstructor
public class CompraService {

	private static final int POR_PAGINA = 20;
	private static final int RESULTADOS = 10;
	// RF-9: una entrada suelta de estos días puede ser la misma mercadería
	private static final int DIAS_DE_ENTRADAS = 7;
	private static final BigDecimal TOTAL_MAXIMO = new BigDecimal("99999999.99");

	private final CompraRepository compraRepository;
	private final ProveedorRepository proveedorRepository;
	private final ProductoRepository productoRepository;
	private final BuscadorDeProductos buscador;
	private final MovimientoStockRepository movimientoRepository;
	private final PedidoRepository pedidoRepository;
	private final CajaRepository cajaRepository;
	private final UsuarioRepository usuarioRepository;
	private final CajaService cajaService;
	private final Clock clock;

	@Transactional(readOnly = true)
	public PaginaResponse<CompraResumenResponse> lista(Long idProveedor, FiltroDeCompras filtro, int pagina) {
		LocalDate hoy = LocalDate.now(clock);
		Page<Compra> compras = pagina(idProveedor, filtro, hoy, Busquedas.paginaValida(pagina, POR_PAGINA));
		if (compras.isEmpty() && compras.getTotalPages() > 0) { // después de la última, la última
			compras = pagina(idProveedor, filtro, hoy, compras.getTotalPages() - 1);
		}
		return PaginaResponse.from(compras, compra -> CompraResumenResponse.from(compra, hoy));
	}

	private Page<Compra> pagina(Long idProveedor, FiltroDeCompras filtro, LocalDate hoy, int pagina) {
		return compraRepository.lista(idProveedor, filtro == null ? null : filtro.estado(),
				filtro == FiltroDeCompras.VENCIDAS, hoy, PageRequest.of(pagina, POR_PAGINA));
	}

	@Transactional(readOnly = true)
	public CompraResponse ver(Long idCompra) {
		return respuesta(compraRepository.findById(idCompra).orElseThrow(CompraNoEncontradaException::new));
	}

	// RF-9: activos o no, porque también se compran
	@Transactional(readOnly = true)
	public List<ProductoCompraResponse> buscarProductos(String texto) {
		List<Long> encontrados = buscador.ids(texto);
		if (encontrados == null) {
			return List.of();
		}
		List<Producto> productos = productoRepository.findByIdProductoIn(encontrados,
				PageRequest.of(0, RESULTADOS, Sort.by("nombre", "idProducto")));
		if (productos.isEmpty()) {
			return List.of();
		}
		Map<Long, EntradasSueltas> sueltas = movimientoRepository
				.entradasSueltas(productos.stream().map(Producto::getIdProducto).toList(),
						LocalDate.now(clock).minusDays(DIAS_DE_ENTRADAS).atStartOfDay())
				.stream().collect(Collectors.toMap(EntradasSueltas::idProducto, Function.identity()));
		return productos.stream()
				.map(producto -> ProductoCompraResponse.from(producto, sueltas.get(producto.getIdProducto()))).toList();
	}

	// RF-5 a RF-8, RF-10 a RF-12, RF-15. Todo o nada. La compra se guarda con los productos ya bloqueados: así el orden de
	// las líneas de un producto es el orden en que cambiaron su costo, que es lo que mira la anulación
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public CompraResponse registrar(CompraRequest datos, Long idAdministrador) {
		LocalDateTime ahora = LocalDateTime.now(clock);
		LocalDate hoy = ahora.toLocalDate();
		exigirFormaDePago(datos, hoy);
		Proveedor proveedor = proveedorRepository.findConBloqueoByIdProveedor(datos.idProveedor())
				.filter(Proveedor::isActivo)
				.orElseThrow(() -> new CamposInvalidosException("idProveedor", "ya no está activo; elija otro"));
		if (datos.factura() != null && compraRepository.existsByProveedor_IdProveedorAndFacturaIgnoreCaseAndEstadoNot(
				datos.idProveedor(), datos.factura(), EstadoCompra.ANULADA)) {
			throw new CamposInvalidosException("factura", "ya está en otra compra a este proveedor"); // RF-8
		}
		Caja caja = datos.credito() ? null : cajaService.deLaQueSale(datos.medio(), datos.idCaja(), hoy);
		Map<Long, Producto> productos = bloquear(datos.lineas().stream().map(Linea::idProducto).sorted().toList());
		exigirLineas(datos.lineas(), productos);

		Usuario administrador = usuarioRepository.findById(idAdministrador).orElseThrow();
		Compra compra = Compra.registrar(proveedor, datos.factura(), datos.nota(), datos.credito() ? datos.vence() : null,
				administrador, ahora);
		datos.lineas().forEach(linea -> compra.agregarLinea(productos.get(linea.idProducto()), linea.cantidad(),
				linea.costo()));
		if (compra.getTotal().compareTo(TOTAL_MAXIMO) > 0) {
			throw new CamposInvalidosException("lineas", "suman más de Bs 99.999.999,99");
		}
		compraRepository.save(compra);
		for (LineaCompra linea : compra.getLineas()) {
			Producto producto = linea.getProducto();
			BigDecimal nuevo = producto.getStock().add(linea.getCantidad());
			producto.aplicarMovimiento(nuevo);
			producto.cambiarCosto(linea.getCosto());
			movimientoRepository.save(MovimientoStock.compra(linea, nuevo));
		}
		if (!datos.credito()) {
			pagar(compra, datos.medio(), datos.comprobante(), caja, administrador, ahora);
		}
		return respuesta(compra);
	}

	// RF-13 a RF-16
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public CompraResponse pagar(Long idCompra, Long idAdministrador, PagoCompraRequest datos) {
		CajaService.exigirComprobante(datos.medio(), datos.comprobante());
		Compra compra = bloquear(idCompra);
		if (compra.getEstado() != EstadoCompra.POR_PAGAR) {
			throw new CompraNoPendienteException();
		}
		LocalDateTime ahora = LocalDateTime.now(clock);
		Caja caja = cajaService.deLaQueSale(datos.medio(), datos.idCaja(), ahora.toLocalDate());
		pagar(compra, datos.medio(), datos.comprobante(), caja, usuarioRepository.findById(idAdministrador).orElseThrow(),
				ahora);
		return respuesta(compra);
	}

	private static void pagar(Compra compra, MedioDevolucion medio, String comprobante, Caja caja, Usuario quien,
			LocalDateTime ahora) {
		compra.pagar(medio, comprobante, quien, ahora);
		if (caja != null) {
			caja.pagar(compra, quien, ahora);
		}
	}

	// RF-18 a RF-22
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public CompraResponse anular(Long idCompra, Long idAdministrador, String motivo) {
		Compra compra = bloquear(idCompra);
		if (compra.getEstado() == EstadoCompra.ANULADA) {
			throw new CompraYaAnuladaException();
		}
		LocalDateTime ahora = LocalDateTime.now(clock);
		// La caja de la que salió, si sirve todavía (RF-21). Sin anular, su único movimiento es el pago. Primero el número:
		// una caja ya leída no se vuelve a leer al bloquearla, y se la vería abierta aunque la hayan cerrado
		Caja caja = cajaRepository.idDeLaQuePago(idCompra).flatMap(cajaRepository::findConBloqueoByIdCaja)
				.filter(cada -> cada.sirveEl(ahora.toLocalDate())).orElse(null);
		// Los productos antes que las líneas: su costo anterior lo cambia la anulación de otra compra del mismo producto
		bloquear(compraRepository.productosDe(idCompra));
		List<Impedimento> impedimentos = compra.getLineas().stream().filter(CompraService::noVuelve)
				.map(linea -> new Impedimento(linea.getProducto().getIdProducto(), linea.getNombre(),
						linea.getProducto().getStock(), linea.getProducto().getUnidad() != linea.getUnidad()))
				.toList();
		if (!impedimentos.isEmpty()) {
			throw new CompraNoAnulableException(impedimentos); // RF-19
		}
		Usuario administrador = usuarioRepository.findById(idAdministrador).orElseThrow();
		compra.anular(motivo, administrador, ahora);
		for (LineaCompra linea : compra.getLineas()) {
			Producto producto = linea.getProducto();
			BigDecimal nuevo = producto.getStock().subtract(linea.getCantidad());
			producto.aplicarMovimiento(nuevo);
			linea.deshacerCosto(compraRepository
					.posteriores(producto.getIdProducto(), linea.getIdLineaCompra(), Limit.of(1)).stream().findFirst()
					.orElse(null)); // RF-20
			movimientoRepository.save(MovimientoStock.anulacionDeCompra(linea, nuevo));
		}
		if (caja != null) {
			caja.reintegrar(compra, administrador, ahora);
		}
		return respuesta(compra);
	}

	private static boolean noVuelve(LineaCompra linea) {
		return linea.getProducto().getUnidad() != linea.getUnidad()
				|| linea.getProducto().getStock().compareTo(linea.getCantidad()) < 0;
	}

	// RF-11, RF-12, RF-14
	private static void exigirFormaDePago(CompraRequest datos, LocalDate hoy) {
		if (datos.credito()) {
			if (datos.vence() != null && datos.vence().isBefore(hoy)) {
				throw new CamposInvalidosException("vence", "no puede ser anterior a hoy");
			}
			return;
		}
		if (datos.medio() == null) {
			throw new CamposInvalidosException("medio", "es obligatorio al contado");
		}
		CajaService.exigirComprobante(datos.medio(), datos.comprobante());
	}

	// RF-7: todas las líneas con problemas, cada una en su campo
	private void exigirLineas(List<Linea> lineas, Map<Long, Producto> productos) {
		Map<Long, BigDecimal> comprometidos = pedidoRepository.comprometidos(productos.keySet()).stream()
				.collect(Collectors.toMap(Comprometido::idProducto, Comprometido::cantidad));
		Set<Long> vistos = new HashSet<>();
		List<CampoInvalido> errores = new ArrayList<>();
		for (int i = 0; i < lineas.size(); i++) {
			Linea linea = lineas.get(i);
			Producto producto = productos.get(linea.idProducto());
			String campo = "lineas[%d].".formatted(i);
			if (producto == null) {
				errores.add(new CampoInvalido(campo + "idProducto", "no existe"));
			} else if (!vistos.add(linea.idProducto())) {
				errores.add(new CampoInvalido(campo + "idProducto", "está repetido"));
			} else if (!InventarioService.admiteDecimales(producto.getUnidad(), linea.cantidad())) {
				errores.add(new CampoInvalido(campo + "cantidad", InventarioService.mensajeDecimales(producto.getUnidad())));
			} else if (producto.getStock().add(linea.cantidad())
					.add(comprometidos.getOrDefault(linea.idProducto(), BigDecimal.ZERO))
					.compareTo(InventarioService.STOCK_MAXIMO) > 0) {
				errores.add(new CampoInvalido(campo + "cantidad", "haría pasar el stock de 9.999.999,99"));
			}
		}
		if (!errores.isEmpty()) {
			throw new CamposInvalidosException(errores);
		}
	}

	// Por id ascendente; los que no existen no quedan en el mapa
	private Map<Long, Producto> bloquear(List<Long> ids) {
		Map<Long, Producto> productos = new TreeMap<>();
		ids.forEach(id -> productoRepository.findConBloqueoByIdProducto(id)
				.ifPresent(producto -> productos.put(id, producto)));
		return productos;
	}

	private Compra bloquear(Long idCompra) {
		return compraRepository.findConBloqueoByIdCompra(idCompra).orElseThrow(CompraNoEncontradaException::new);
	}

	private CompraResponse respuesta(Compra compra) {
		List<MovimientoCaja> enLaCaja = cajaRepository.movimientosDeCompra(compra.getIdCompra());
		return CompraResponse.from(compra, enLaCaja, LocalDate.now(clock));
	}
}
