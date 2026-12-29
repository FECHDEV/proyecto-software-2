package bo.edu.uagrm.tienda.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.reportes.CategoriaFila;
import bo.edu.uagrm.tienda.dto.reportes.ClienteInactivo;
import bo.edu.uagrm.tienda.dto.reportes.ClienteQueCompra;
import bo.edu.uagrm.tienda.dto.reportes.CompraFila;
import bo.edu.uagrm.tienda.dto.reportes.CompradorFila;
import bo.edu.uagrm.tienda.dto.reportes.ComprasDelPeriodo;
import bo.edu.uagrm.tienda.dto.reportes.DescuentosFila;
import bo.edu.uagrm.tienda.dto.reportes.DevolucionesFila;
import bo.edu.uagrm.tienda.dto.reportes.EmpleadoFila;
import bo.edu.uagrm.tienda.dto.reportes.EstadoFila;
import bo.edu.uagrm.tienda.dto.reportes.GrupoDeCompradores;
import bo.edu.uagrm.tienda.dto.reportes.LineasFila;
import bo.edu.uagrm.tienda.dto.reportes.MedioDelResumen;
import bo.edu.uagrm.tienda.dto.reportes.PerdidoFila;
import bo.edu.uagrm.tienda.dto.reportes.ProductoPerdido;
import bo.edu.uagrm.tienda.dto.reportes.ProductoSinVenta;
import bo.edu.uagrm.tienda.dto.reportes.ProductoVendido;
import bo.edu.uagrm.tienda.dto.reportes.ResumenDeCompradores;
import bo.edu.uagrm.tienda.dto.reportes.ResumenDePerdidos;
import bo.edu.uagrm.tienda.dto.reportes.UltimaVentaFila;
import bo.edu.uagrm.tienda.dto.reportes.VentaFila;
import bo.edu.uagrm.tienda.dto.reportes.VentasDeEmpleado;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorCanal;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorCategoria;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorDiaSemana;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorFecha;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorHora;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorMedio;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.PorTipo;
import bo.edu.uagrm.tienda.dto.reportes.VentasResponse.Totales;
import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.EstadoCuenta;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.TipoCliente;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.exception.UsuarioNoEncontradoException;
import bo.edu.uagrm.tienda.repository.CompraRepository;
import bo.edu.uagrm.tienda.repository.CompraRepository.Comprado;
import bo.edu.uagrm.tienda.repository.CompraRepository.Deuda;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.ReportesRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

// Los reportes del Contador y el Administrador (HU-18), de solo lectura y sin bloqueos: un reporte no necesita la foto
// exacta de un instante. Venta es un pedido Pagado, Listo para retirar o Entregado, en la fecha del pago (RF-4), aunque después
// volviera todo: lo devuelto se resta en la fecha de la devolución (HU-26 RF-14). Las listas se ordenan y se
// paginan acá, de a 10: una tienda de un local tiene cientos o pocos miles de productos y clientes
@Service
@RequiredArgsConstructor
public class ReportesService {

	static final Set<EstadoPedido> VENDIDOS = EnumSet.of(EstadoPedido.PAGADO, EstadoPedido.LISTO,
			EstadoPedido.ENTREGADO, EstadoPedido.DEVUELTO);
	private static final Set<EstadoPedido> VENDIDOS_O_ANULADOS = EnumSet.of(EstadoPedido.ANULADO,
			VENDIDOS.toArray(EstadoPedido[]::new));
	private static final Set<EstadoPedido> A_DEVOLVER = EnumSet.of(EstadoPedido.PAGO_A_DEVOLVER);
	private static final Set<EstadoPedido> DEVUELTOS = EnumSet.of(EstadoPedido.PAGO_DEVUELTO);
	// Todavía sin resolver, o pagados sin que hubiera venta: ni vendidos ni perdidos (RF-17)
	private static final Set<EstadoPedido> FUERA_DE_LA_PROPORCION = EnumSet.of(EstadoPedido.PENDIENTE_PAGO,
			EstadoPedido.PAGO_A_DEVOLVER, EstadoPedido.PAGO_DEVUELTO);
	private static final Set<EstadoPedido> PERDIDOS = EnumSet.of(EstadoPedido.VENCIDO, EstadoPedido.CANCELADO);
	private static final BigDecimal CIEN = BigDecimal.valueOf(100);
	private static final BigDecimal CERO = BigDecimal.ZERO.setScale(2);
	static final int POR_PAGINA = 10;
	private static final List<Integer> DIAS = List.of(30, 60, 90);

	private final ReportesRepository reportesRepository;
	private final ProductoRepository productoRepository;
	private final UsuarioRepository usuarioRepository;
	private final CompraRepository compraRepository;
	private final Clock clock;

	@Transactional(readOnly = true)
	public VentasResponse ventas(String desde, String hasta, TipoCliente tipo, Canal canal) {
		return ventas(Periodo.de(desde, hasta, LocalDate.now(clock)), tipo, canal);
	}

	// canal nulo: los dos (HU-23 RF-22)
	private VentasResponse ventas(Periodo periodo, TipoCliente tipo, Canal canal) {
		Periodo anterior = periodo.anterior();
		List<VentaFila> ventas = pagados(periodo, tipo, canal);
		List<VentaFila> todosLosTipos = tipo == null ? ventas : pagados(periodo, null, canal);
		return new VentasResponse(
				new VentasResponse.PeriodoResponse(periodo.desde(), periodo.hasta(), anterior.desde(), anterior.hasta(),
						periodo.porMes() ? "MES" : "DIA"),
				totales(periodo, tipo, canal, ventas), totales(anterior, tipo, canal, pagados(anterior, tipo, canal)),
				porFecha(periodo, ventas), porDiaSemana(ventas), porHora(ventas), porCategoria(periodo, tipo, canal),
				porTipo(todosLosTipos), porCanal(ventas), porMedio(ventas));
	}

	// RF-11: los vendidos, inactivos incluidos, de mayor a menor importe. RF-12 (menos): los activos, con lo que
	// vendieron o 0, de menor a mayor. A igual importe, por nombre
	@Transactional(readOnly = true)
	public PaginaResponse<ProductoVendido> productos(String desde, String hasta, TipoCliente tipo, Canal canal,
			boolean menos, int pagina) {
		Periodo periodo = Periodo.de(desde, hasta, LocalDate.now(clock));
		return paginar(productos(vendidos(periodo, tipo, canal), menos), pagina);
	}

	// Lo vendido por producto en el período: una lectura que comparten los dos rankings del reporte completo
	private Map<Long, LineasFila> vendidos(Periodo periodo, TipoCliente tipo, Canal canal) {
		return reportesRepository.lineasPorProducto(VENDIDOS, periodo.inicio(), periodo.fin(), tipo, canal).stream()
				.collect(Collectors.toMap(LineasFila::idProducto, Function.identity()));
	}

	private List<ProductoVendido> productos(Map<Long, LineasFila> vendidos, boolean menos) {
		List<Producto> productos = menos ? productoRepository.findByActivoTrue()
				: productoRepository.findAllById(vendidos.keySet());
		Comparator<ProductoVendido> porImporte = Comparator.comparing(ProductoVendido::importe);
		return productos.stream().map(producto -> vendido(producto, vendidos.get(producto.getIdProducto())))
				.sorted((menos ? porImporte : porImporte.reversed()).thenComparing(ProductoVendido::nombre)
						.thenComparing(ProductoVendido::idProducto))
				.toList();
	}

	// RF-13: activos con stock, por días desde la última venta, o desde el alta si nunca se vendió. No depende del
	// período ni del tipo; sí del canal: la última venta en ese canal (HU-23 RF-21)
	@Transactional(readOnly = true)
	public PaginaResponse<ProductoSinVenta> sinVenta(String dias, Canal canal, int pagina) {
		return paginar(sinVenta(dias(dias), canal, LocalDateTime.now(clock)), pagina);
	}

	private List<ProductoSinVenta> sinVenta(int minimo, Canal canal, LocalDateTime ahora) {
		Map<Long, LocalDateTime> ultimas = reportesRepository.ultimasVentas(VENDIDOS, canal).stream()
				.collect(Collectors.toMap(UltimaVentaFila::idProducto, UltimaVentaFila::ultima));
		Function<Producto, LocalDateTime> desde = producto -> ultimas.getOrDefault(producto.getIdProducto(),
				producto.getFechaAlta());
		return productoRepository.findByActivoTrue().stream()
				// En días enteros, los mismos que se muestran: 30 días y 5 horas no son «más de 30 días»
				.filter(producto -> producto.getStock().signum() > 0
						&& ChronoUnit.DAYS.between(desde.apply(producto), ahora) > minimo)
				.sorted(Comparator.comparing(desde).thenComparing(Producto::getIdProducto))
				.map(producto -> sinVenta(producto, ultimas.get(producto.getIdProducto()), ahora)).toList();
	}

	// RF-16: clientes activos que compraron alguna vez y no desde hace más de los días pedidos, del mayor total al
	// menor
	@Transactional(readOnly = true)
	public PaginaResponse<ClienteInactivo> clientesInactivos(String dias, TipoCliente tipo, Canal canal, int pagina) {
		PaginaResponse<CompraFila> deLaPagina = paginar(
				comprasHasta(dias(dias), tipo, canal, LocalDateTime.now(clock)), pagina);
		return new PaginaResponse<>(clientes(deLaPagina.contenido()), deLaPagina.pagina(), deLaPagina.tamano(),
				deLaPagina.totalElementos(), deLaPagina.totalPaginas());
	}

	// Con el canal, las compras en ese canal (HU-23 RF-21)
	private List<CompraFila> comprasHasta(int dias, TipoCliente tipo, Canal canal, LocalDateTime ahora) {
		// En días enteros, como «Sin venderse»: más de 30 días enteros es 31 o más
		LocalDateTime limite = ahora.minusDays(dias + 1L);
		return reportesRepository.comprasHasta(VENDIDOS, Rol.CLIENTE, EstadoCuenta.ACTIVA, tipo, canal, limite).stream()
				.sorted(Comparator.comparing(CompraFila::total).reversed().thenComparing(CompraFila::idUsuario))
				.toList();
	}

	private List<ClienteInactivo> clientes(List<CompraFila> compras) {
		Map<Long, Usuario> usuarios = usuarios(compras.stream().map(CompraFila::idUsuario).toList());
		return compras.stream().map(compra -> {
			Usuario usuario = usuarios.get(compra.idUsuario());
			return new ClienteInactivo(usuario.getIdUsuario(), usuario.getNombre(), usuario.getApellido(),
					usuario.getCorreo(), usuario.getTelefono(), usuario.getTipoCliente(), compra.ultima(),
					compra.pedidos(), compra.total().setScale(2));
		}).toList();
	}

	// HU-18 RF-23 a RF-25: los que compraron en el período, del mayor total al menor y, a igual total, por más
	// compras, de a 10
	@Transactional(readOnly = true)
	public PaginaResponse<ClienteQueCompra> compradores(String desde, String hasta, TipoCliente tipo, Canal canal,
			GrupoDeCompradores grupo, int pagina) {
		Periodo periodo = Periodo.de(desde, hasta, LocalDate.now(clock));
		Set<Long> deAntes = compraronAntes(periodo);
		// HU-30 RF-8: sin grupo, todos
		List<CompradorFila> filas = compradores(periodo, tipo, canal).stream()
				.filter(fila -> grupo == null
						|| deAntes.contains(fila.idUsuario()) == (grupo == GrupoDeCompradores.RECURRENTES))
				.toList();
		PaginaResponse<CompradorFila> deLaPagina = paginar(filas, pagina);
		return new PaginaResponse<>(conCuenta(deLaPagina.contenido(), deAntes), deLaPagina.pagina(), deLaPagina.tamano(),
				deLaPagina.totalElementos(), deLaPagina.totalPaginas());
	}

	// HU-30 RF-7
	@Transactional(readOnly = true)
	public ResumenDeCompradores resumenDeCompradores(String desde, String hasta, TipoCliente tipo, Canal canal) {
		Periodo periodo = Periodo.de(desde, hasta, LocalDate.now(clock));
		return resumenDeCompradores(compradores(periodo, tipo, canal), compraronAntes(periodo));
	}

	private static ResumenDeCompradores resumenDeCompradores(List<CompradorFila> filas, Set<Long> deAntes) {
		Map<Boolean, List<CompradorFila>> porGrupo = filas.stream()
				.collect(Collectors.partitioningBy(fila -> deAntes.contains(fila.idUsuario())));
		List<CompradorFila> nuevos = porGrupo.get(false);
		List<CompradorFila> recurrentes = porGrupo.get(true);
		return new ResumenDeCompradores(nuevos.size(), sumar(nuevos, CompradorFila::total), recurrentes.size(),
				sumar(recurrentes, CompradorFila::total));
	}

	private Set<Long> compraronAntes(Periodo periodo) {
		return reportesRepository.compraronAntes(VENDIDOS, periodo.inicio());
	}

	// HU-30 RF-2 a RF-5: del mayor total al menor. Sin paginar: una fila por persona del personal
	@Transactional(readOnly = true)
	public List<VentasDeEmpleado> empleados(String desde, String hasta, TipoCliente tipo, Canal canal) {
		return empleados(Periodo.de(desde, hasta, LocalDate.now(clock)), tipo, canal);
	}

	private List<VentasDeEmpleado> empleados(Periodo periodo, TipoCliente tipo, Canal canal) {
		List<EmpleadoFila> filas = reportesRepository.porEmpleado(VENDIDOS_O_ANULADOS, periodo.inicio(), periodo.fin(),
				tipo, canal);
		Map<Long, Usuario> usuarios = usuarios(filas.stream().map(EmpleadoFila::idUsuario).toList());
		return filas.stream().map(fila -> {
			Usuario usuario = usuarios.get(fila.idUsuario());
			BigDecimal total = fila.efectivo().add(fila.qr()).setScale(2);
			return new VentasDeEmpleado(usuario.getIdUsuario(), usuario.getNombre(), usuario.getApellido(),
					usuario.estaActiva(), fila.ventas(), total, promedio(total, fila.ventas()),
					fila.efectivo().setScale(2), fila.qr().setScale(2), fila.anuladas(),
					fila.importeAnulado().setScale(2));
		}).sorted(Comparator.comparing(VentasDeEmpleado::total).reversed().thenComparing(VentasDeEmpleado::nombre)
				.thenComparing(VentasDeEmpleado::idUsuario)).toList();
	}

	// HU-32 RF-24: sin paginar, una fila por proveedor. El tipo de cliente y el canal no son de las compras
	@Transactional(readOnly = true)
	public ComprasDelPeriodo compras(String desde, String hasta) {
		LocalDate hoy = LocalDate.now(clock);
		return compras(Periodo.de(desde, hasta, hoy), hoy);
	}

	private ComprasDelPeriodo compras(Periodo periodo, LocalDate hoy) {
		List<Comprado> comprado = compraRepository.compradoPorProveedor(periodo.inicio(), periodo.fin());
		List<Deuda> deudas = compraRepository.deudas(hoy);
		return new ComprasDelPeriodo(comprado.stream().mapToLong(Comprado::compras).sum(),
				sumar(comprado, Comprado::total), comprado, sumar(deudas, Deuda::total), sumar(deudas, Deuda::vencido),
				deudas);
	}

	// Los usuarios de una vez, sin una consulta por fila
	private Map<Long, Usuario> usuarios(List<Long> ids) {
		return usuarioRepository.findAllById(ids).stream()
				.collect(Collectors.toMap(Usuario::getIdUsuario, Function.identity()));
	}

	private List<CompradorFila> compradores(Periodo periodo, TipoCliente tipo, Canal canal) {
		return reportesRepository.compradores(VENDIDOS, periodo.inicio(), periodo.fin(), tipo, canal).stream()
				.sorted(Comparator.comparing(CompradorFila::total).reversed()
						.thenComparing(Comparator.comparing(CompradorFila::compras).reversed())
						.thenComparing(CompradorFila::idUsuario))
				.toList();
	}

	// Una cuenta desactivada hoy sale igual: sus compras fueron ventas (P3)
	private List<ClienteQueCompra> conCuenta(List<CompradorFila> filas, Set<Long> deAntes) {
		Map<Long, Usuario> usuarios = usuarios(filas.stream().map(CompradorFila::idUsuario).toList());
		return filas.stream().map(fila -> {
			Usuario usuario = usuarios.get(fila.idUsuario());
			BigDecimal total = fila.total().setScale(2);
			return new ClienteQueCompra(usuario.getIdUsuario(), usuario.getNombre(), usuario.getApellido(),
					usuario.getCorreo(), usuario.getTelefono(), usuario.getTipoCliente(), usuario.estaActiva(),
					fila.compras(), total, promedio(total, fila.compras()), fila.primera(), fila.ultima(),
					cadaCuanto(fila), fila.enLinea(), fila.enTienda(), !deAntes.contains(fila.idUsuario()));
		}).toList();
	}

	// RF-24: días de calendario entre la primera y la última compra ÷ (compras − 1), con un decimal; nulo con una
	static BigDecimal cadaCuanto(CompradorFila fila) {
		if (fila.compras() < 2) {
			return null;
		}
		long dias = ChronoUnit.DAYS.between(fila.primera().toLocalDate(), fila.ultima().toLocalDate());
		BigDecimal cada = BigDecimal.valueOf(dias).divide(BigDecimal.valueOf(fila.compras() - 1), 1, RoundingMode.HALF_UP);
		// 0 es «El mismo día»: compras en días distintos dan como mínimo 0,1 aunque el redondeo diga 0,0 (revisión final)
		return dias > 0 && cada.signum() == 0 ? new BigDecimal("0.1") : cada;
	}

	// RF-18: por importe perdido, de mayor a menor
	@Transactional(readOnly = true)
	public PaginaResponse<ProductoPerdido> perdidos(String desde, String hasta, TipoCliente tipo, Canal canal,
			int pagina) {
		return paginar(productosPerdidos(Periodo.de(desde, hasta, LocalDate.now(clock)), tipo, canal), pagina);
	}

	private List<ProductoPerdido> productosPerdidos(Periodo periodo, TipoCliente tipo, Canal canal) {
		Map<Long, PerdidoFila> perdidos = reportesRepository
				.perdidosPorProducto(PERDIDOS, periodo.inicio(), periodo.fin(), tipo, canal).stream()
				.collect(Collectors.toMap(PerdidoFila::idProducto, Function.identity()));
		return productoRepository.findAllById(perdidos.keySet()).stream().map(producto -> {
			PerdidoFila fila = perdidos.get(producto.getIdProducto());
			return new ProductoPerdido(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
					producto.getUnidad(), fila.cantidad(), fila.importe().setScale(2));
		}).sorted(Comparator.comparing(ProductoPerdido::importe).reversed().thenComparing(ProductoPerdido::nombre)
				.thenComparing(ProductoPerdido::idProducto)).toList();
	}

	// HU-19: todo lo que se exporta, con las listas enteras y en una sola lectura, para que el archivo diga lo mismo
	// que la pantalla (RF-6, RF-7). El autor es quien lo pide (RF-5). El reloj se lee una vez: cerca de la medianoche,
	// todo el archivo es del mismo día (/code-review)
	@Transactional(readOnly = true)
	public ReporteCompleto completo(String desde, String hasta, TipoCliente tipo, Canal canal, String dias,
			Long idUsuario) {
		int minimo = dias(dias);
		LocalDateTime ahora = LocalDateTime.now(clock);
		Periodo periodo = Periodo.de(desde, hasta, ahora.toLocalDate());
		Usuario autor = usuarioRepository.findById(idUsuario).orElseThrow(UsuarioNoEncontradoException::new);
		Map<Long, LineasFila> vendidos = vendidos(periodo, tipo, canal);
		List<CompradorFila> compradores = compradores(periodo, tipo, canal);
		Set<Long> deAntes = compraronAntes(periodo);
		return new ReporteCompleto(ventas(periodo, tipo, canal), perdidos(periodo, tipo, canal),
				productos(vendidos, false), productos(vendidos, true), sinVenta(minimo, canal, ahora),
				productosPerdidos(periodo, tipo, canal), conCuenta(compradores, deAntes),
				resumenDeCompradores(compradores, deAntes), clientes(comprasHasta(minimo, tipo, canal, ahora)),
				empleados(periodo, tipo, canal), compras(periodo, ahora.toLocalDate()), tipo, canal, minimo, ahora,
				autor.getNombre() + " " + autor.getApellido());
	}

	private static ProductoVendido vendido(Producto producto, LineasFila fila) {
		if (fila == null) {
			return new ProductoVendido(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
					producto.getUnidad(), producto.isActivo(), BigDecimal.ZERO.setScale(2), CERO, null, CERO);
		}
		return new ProductoVendido(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
				producto.getUnidad(), producto.isActivo(), fila.cantidad(), fila.importe().setScale(2),
				margen(fila.margen(), fila.importe().subtract(fila.sinCosto())), fila.sinCosto().setScale(2));
	}

	private static ProductoSinVenta sinVenta(Producto producto, LocalDateTime ultimaVenta, LocalDateTime ahora) {
		LocalDateTime desde = ultimaVenta == null ? producto.getFechaAlta() : ultimaVenta;
		boolean aPrecio = producto.getCosto() == null;
		BigDecimal inmovilizado = producto.getStock().multiply(aPrecio ? producto.getPrecio() : producto.getCosto())
				.setScale(2, RoundingMode.HALF_UP);
		return new ProductoSinVenta(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
				producto.getUnidad(), producto.getStock(), producto.getPrecio(), producto.getCosto(), ultimaVenta,
				ChronoUnit.DAYS.between(desde, ahora), inmovilizado, aPrecio);
	}

	// 30, 60 o 90; sin decirlo, 30 (RF-13, RF-16)
	private static int dias(String dias) {
		if (dias == null) {
			return DIAS.getFirst();
		}
		return DIAS.stream().filter(valor -> String.valueOf(valor).equals(dias.strip())).findFirst()
				.orElseThrow(() -> new CamposInvalidosException("dias", "tiene que ser 30, 60 o 90"));
	}

	// Después de la última página, la última, como en las listas de pedidos (HU-17 RF-12)
	static <T> PaginaResponse<T> paginar(List<T> filas, int pagina) {
		int paginas = (filas.size() + POR_PAGINA - 1) / POR_PAGINA;
		int numero = paginas == 0 ? 0 : Math.min(Math.max(pagina, 0), paginas - 1);
		int desde = numero * POR_PAGINA;
		return new PaginaResponse<>(List.copyOf(filas.subList(desde, Math.min(desde + POR_PAGINA, filas.size()))),
				numero, POR_PAGINA, filas.size(), paginas);
	}

	private List<VentaFila> pagados(Periodo periodo, TipoCliente tipo, Canal canal) {
		return reportesRepository.pagados(VENDIDOS, periodo.inicio(), periodo.fin(), tipo, canal);
	}

	// RF-6 a RF-8
	private Totales totales(Periodo periodo, TipoCliente tipo, Canal canal, List<VentaFila> ventas) {
		BigDecimal vendido = sumar(ventas, VentaFila::total);
		DevolucionesFila devoluciones = reportesRepository.devoluciones(periodo.inicio(), periodo.fin(), tipo, canal);
		List<LineasFila> lineas = reportesRepository.lineasPorProducto(VENDIDOS, periodo.inicio(), periodo.fin(), tipo,
				canal);
		BigDecimal sinCosto = sumar(lineas, LineasFila::sinCosto);
		BigDecimal conCosto = sumar(lineas, LineasFila::importe).subtract(sinCosto);
		BigDecimal devueltoConCosto = devoluciones.importe().subtract(devoluciones.sinCosto());
		// Sin nada con costo, ni vendido ni devuelto, no hay margen que mostrar (RF-8)
		BigDecimal margen = conCosto.signum() == 0 && devueltoConCosto.signum() == 0 ? null
				: sumar(lineas, LineasFila::margen).subtract(devoluciones.margen()).setScale(2, RoundingMode.HALF_UP);
		BigDecimal conCostoNeto = conCosto.subtract(devueltoConCosto);
		List<VentaFila> aDevolver = reportesRepository.pagados(A_DEVOLVER, periodo.inicio(), periodo.fin(), tipo,
				canal);
		// HU-25 RF-10: los ya devueltos, aparte
		List<VentaFila> devueltos = reportesRepository.pagados(DEVUELTOS, periodo.inicio(), periodo.fin(), tipo,
				canal);
		DescuentosFila descuentos = reportesRepository.descuentos(VENDIDOS, periodo.inicio(), periodo.fin(), tipo,
				canal);
		return new Totales(vendido.subtract(devoluciones.importe()).setScale(2), ventas.size(),
				promedio(vendido, ventas.size()), margen,
				margen == null || conCostoNeto.signum() <= 0 ? null : porcentaje(margen, conCostoNeto), sinCosto, aDevolver.size(),
				sumar(aDevolver, VentaFila::total), devueltos.size(), sumar(devueltos, VentaFila::total),
				descuentos.descontado().setScale(2),
				descuentos.vendido().setScale(2), descuentos.pedidos(), vendido,
				devoluciones.cantidad(), devoluciones.importe().setScale(2));
	}

	// Todos los días (o meses) del período, también los que no vendieron (RF-9)
	private static List<PorFecha> porFecha(Periodo periodo, List<VentaFila> ventas) {
		Map<String, Acumulado> grupos = new LinkedHashMap<>();
		if (periodo.porMes()) {
			for (YearMonth mes = YearMonth.from(periodo.desde()); !mes.isAfter(YearMonth.from(periodo.hasta())); mes = mes
					.plusMonths(1)) {
				grupos.put(mes.toString(), new Acumulado());
			}
			ventas.forEach(venta -> grupos.get(YearMonth.from(venta.pagado()).toString()).sumar(venta));
		} else {
			for (LocalDate dia = periodo.desde(); !dia.isAfter(periodo.hasta()); dia = dia.plusDays(1)) {
				grupos.put(dia.toString(), new Acumulado());
			}
			ventas.forEach(venta -> grupos.get(venta.pagado().toLocalDate().toString()).sumar(venta));
		}
		List<PorFecha> resultado = new ArrayList<>();
		grupos.forEach((fecha, acumulado) -> resultado.add(new PorFecha(fecha, acumulado.ingresos, acumulado.pedidos)));
		return resultado;
	}

	// RF-10: de lunes a domingo
	private static List<PorDiaSemana> porDiaSemana(List<VentaFila> ventas) {
		Acumulado[] dias = acumular(7, ventas, venta -> venta.pagado().getDayOfWeek().getValue() - 1);
		List<PorDiaSemana> resultado = new ArrayList<>();
		for (DayOfWeek dia : DayOfWeek.values()) {
			Acumulado acumulado = dias[dia.getValue() - 1];
			resultado.add(new PorDiaSemana(dia.getValue(), acumulado.ingresos, acumulado.pedidos));
		}
		return resultado;
	}

	// RF-10: en la hora guardada, que es la de Bolivia
	private static List<PorHora> porHora(List<VentaFila> ventas) {
		Acumulado[] horas = acumular(24, ventas, venta -> venta.pagado().getHour());
		List<PorHora> resultado = new ArrayList<>();
		for (int hora = 0; hora < 24; hora++) {
			resultado.add(new PorHora(hora, horas[hora].ingresos, horas[hora].pedidos));
		}
		return resultado;
	}

	// RF-14
	private List<PorCategoria> porCategoria(Periodo periodo, TipoCliente tipo, Canal canal) {
		List<CategoriaFila> filas = reportesRepository.porCategoria(VENDIDOS, periodo.inicio(), periodo.fin(), tipo,
				canal);
		return filas.stream()
				.map(fila -> new PorCategoria(fila.categoria(), fila.importe().setScale(2), fila.pedidos(),
						margen(fila.margen(), fila.importe().subtract(fila.sinCosto()))))
				.toList();
	}

	// RF-15: los cuatro tipos, en el orden del enum, también sin ventas
	private static List<PorTipo> porTipo(List<VentaFila> ventas) {
		Acumulado[] tipos = acumular(TipoCliente.values().length, ventas, venta -> venta.tipo().ordinal());
		List<PorTipo> resultado = new ArrayList<>();
		for (TipoCliente tipo : TipoCliente.values()) {
			Acumulado acumulado = tipos[tipo.ordinal()];
			resultado.add(new PorTipo(tipo, acumulado.ingresos, acumulado.pedidos,
					promedio(acumulado.ingresos, acumulado.pedidos)));
		}
		return resultado;
	}

	// HU-23 RF-22: los dos canales, en el orden del enum, también sin ventas
	private static List<PorCanal> porCanal(List<VentaFila> ventas) {
		Acumulado[] canales = acumular(Canal.values().length, ventas, venta -> venta.canal().ordinal());
		List<PorCanal> resultado = new ArrayList<>();
		for (Canal canal : Canal.values()) {
			resultado.add(new PorCanal(canal, canales[canal.ordinal()].ingresos, canales[canal.ordinal()].pedidos));
		}
		return resultado;
	}

	// HU-23 RF-22: efectivo y QR; en línea siempre es QR
	private static List<PorMedio> porMedio(List<VentaFila> ventas) {
		Acumulado[] medios = acumular(MedioDelResumen.values().length, ventas,
				venta -> venta.medioDelResumen().ordinal());
		List<PorMedio> resultado = new ArrayList<>();
		for (MedioDelResumen medio : MedioDelResumen.values()) {
			resultado.add(new PorMedio(medio, medios[medio.ordinal()].ingresos, medios[medio.ordinal()].pedidos));
		}
		return resultado;
	}

	// RF-17, solo las cifras de los perdidos: la sección de perdidos no necesita el resumen entero
	@Transactional(readOnly = true)
	public ResumenDePerdidos resumenDePerdidos(String desde, String hasta, TipoCliente tipo, Canal canal) {
		return perdidos(Periodo.de(desde, hasta, LocalDate.now(clock)), tipo, canal);
	}

	// RF-17: los que esperan el pago todavía no se vendieron ni se perdieron, y un pago a devolver se pagó pero no
	// se vendió, tampoco si ya se devolvió (HU-25): ninguno cuenta en la proporción
	private ResumenDePerdidos perdidos(Periodo periodo, TipoCliente tipo, Canal canal) {
		long confirmados = 0;
		long vendidos = 0;
		long perdidos = 0;
		BigDecimal importe = CERO;
		for (EstadoFila fila : reportesRepository.confirmadosPorEstado(periodo.inicio(), periodo.fin(), tipo, canal)) {
			if (FUERA_DE_LA_PROPORCION.contains(fila.estado())) {
				continue;
			}
			confirmados += fila.pedidos();
			if (VENDIDOS.contains(fila.estado())) {
				vendidos += fila.pedidos();
			} else if (PERDIDOS.contains(fila.estado())) {
				perdidos += fila.pedidos();
				importe = importe.add(fila.importe());
			}
		}
		BigDecimal proporcion = confirmados == 0 ? null
				: BigDecimal.valueOf(vendidos).multiply(CIEN).divide(BigDecimal.valueOf(confirmados), 1,
						RoundingMode.HALF_UP);
		return new ResumenDePerdidos(perdidos, importe, confirmados, vendidos, proporcion);
	}

	// Nulo si nada vendido tenía costo (RF-8)
	private static BigDecimal margen(BigDecimal margen, BigDecimal conCosto) {
		return conCosto.signum() == 0 ? null : margen.setScale(2, RoundingMode.HALF_UP);
	}

	private static BigDecimal porcentaje(BigDecimal parte, BigDecimal total) {
		return parte.multiply(CIEN).divide(total, 1, RoundingMode.HALF_UP);
	}

	private static BigDecimal promedio(BigDecimal ingresos, long pedidos) {
		return pedidos == 0 ? null : ingresos.divide(BigDecimal.valueOf(pedidos), 2, RoundingMode.HALF_UP);
	}

	private static <T> BigDecimal sumar(List<T> filas, Function<T, BigDecimal> valor) {
		return filas.stream().map(valor).reduce(CERO, BigDecimal::add);
	}

	private static Acumulado[] acumular(int grupos, List<VentaFila> ventas, Function<VentaFila, Integer> grupo) {
		Acumulado[] acumulados = new Acumulado[grupos];
		for (int i = 0; i < grupos; i++) {
			acumulados[i] = new Acumulado();
		}
		ventas.forEach(venta -> acumulados[grupo.apply(venta)].sumar(venta));
		return acumulados;
	}

	private static final class Acumulado {

		private BigDecimal ingresos = CERO;
		private long pedidos;

		void sumar(VentaFila venta) {
			ingresos = ingresos.add(venta.total());
			pedidos++;
		}
	}
}
