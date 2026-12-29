package bo.edu.uagrm.tienda.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.DevolucionProductosRequest;
import bo.edu.uagrm.tienda.dto.DevolucionRequest;
import bo.edu.uagrm.tienda.dto.EntregaRequest;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.PedidoDespachoResponse;
import bo.edu.uagrm.tienda.dto.PedidoDespachoResumenResponse;
import bo.edu.uagrm.tienda.dto.SalidaRequest;
import bo.edu.uagrm.tienda.entity.Caja;
import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.Devolucion;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.LineaPedido;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.MovimientoStock;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.Pedido.LineaQueVuelve;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.TipoEnvio;
import bo.edu.uagrm.tienda.entity.TipoMovimientoCaja;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException.CampoInvalido;
import bo.edu.uagrm.tienda.exception.CodigoBloqueadoException;
import bo.edu.uagrm.tienda.exception.CodigoNoCoincideException;
import bo.edu.uagrm.tienda.exception.DevolucionDesactualizadaException;
import bo.edu.uagrm.tienda.exception.PedidoNoDevolvibleException;
import bo.edu.uagrm.tienda.exception.PedidoNoEncontradoException;
import bo.edu.uagrm.tienda.exception.PedidoNoEntregableException;
import bo.edu.uagrm.tienda.exception.PedidoNoEnviableException;
import bo.edu.uagrm.tienda.exception.PedidoNoPreparableException;
import bo.edu.uagrm.tienda.exception.ProductosNoDevolviblesException;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository.DuenoDelPedido;
import bo.edu.uagrm.tienda.repository.PedidoRepository.FilaDeDespacho;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

// Los pedidos de todos los clientes, para el personal (HU-17): verlos, marcarlos listos, entregarlos
// (HU-28) o enviarlos (HU-31), y registrar la devolución de un «Pago a devolver» (HU-25) o de productos entregados
// (HU-26). Quién puede cada cosa lo decide SecurityConfig
@Service
@RequiredArgsConstructor
public class DespachoService {

	static final int POR_PAGINA = 10;
	static final String TODOS = "TODOS";
	// Los que faltan entregar (HU-28 RF-14)
	private static final Set<EstadoPedido> POR_ENTREGAR = EnumSet.of(EstadoPedido.PAGADO, EstadoPedido.LISTO);
	private static final int LARGO_BUSQUEDA = 100;

	private final PedidoRepository pedidoRepository;
	private final UsuarioRepository usuarioRepository;
	private final ProductoRepository productoRepository;
	private final MovimientoStockRepository movimientoRepository;
	private final CajaService cajaService;
	private final NotificadorCorreo notificadorCorreo;
	private final Clock clock;

	// La lista (RF-1 a RF-3, RF-12). Sin estado o con uno que no existe, los que faltan entregar, el pagado hace
	// más tiempo primero (HU-28 RF-14); TODOS, sin filtro. Del texto cuentan los primeros 100 caracteres, sin tildes ni mayúsculas; si son solo dígitos,
	// también busca ese número. No vence pedidos: eso lo hace la tarea de cada minuto
	@Transactional(readOnly = true)
	public PaginaResponse<PedidoDespachoResumenResponse> lista(String estado, String canal, String texto, int pagina) {
		Set<EstadoPedido> filtro = estadosDe(estado);
		// Sin canal o con uno que no existe, todos (HU-23 RF-16)
		Canal deCanal = Canal.deTexto(canal);
		// Sin los espacios de alrededor primero: no cuentan para el límite. Por caracteres completos: no parte un emoji
		String limpio = texto == null ? null : texto.strip();
		String recortado = limpio == null ? null
				: limpio.substring(0, limpio.offsetByCodePoints(0, Math.min(limpio.codePointCount(0, limpio.length()),
						LARGO_BUSQUEDA)));
		String patron = Busquedas.patron(recortado, Producto::textoDeBusqueda);
		Long numero = patron != null && recortado.strip().matches("\\d{1,18}") ? Long.valueOf(recortado.strip()) : null;
		Sort orden = POR_ENTREGAR.containsAll(filtro) ? Sort.by("pagado", "idPedido")
				: Sort.by(Sort.Direction.DESC, "confirmado", "idPedido");
		Page<FilaDeDespacho> filas = pedidoRepository.despacho(filtro, deCanal, patron, numero,
				PageRequest.of(Busquedas.paginaValida(pagina, POR_PAGINA), POR_PAGINA, orden));
		if (filas.isEmpty() && filas.getTotalPages() > 0) { // después de la última, la última
			filas = pedidoRepository.despacho(filtro, deCanal, patron, numero,
					PageRequest.of(filas.getTotalPages() - 1, POR_PAGINA, orden));
		}
		return PaginaResponse.from(filas, fila -> new PedidoDespachoResumenResponse(fila.idPedido(), fila.estado(),
				fila.confirmado(), fila.pagado(), fila.nombreRetira(), fila.cantidadProductos(), fila.total(),
				fila.canal(), fila.envio(), fila.transporte() != null));
	}

	private static Set<EstadoPedido> estadosDe(String estado) {
		if (TODOS.equals(estado)) {
			return EnumSet.allOf(EstadoPedido.class);
		}
		return Arrays.stream(EstadoPedido.values()).filter(valor -> valor.name().equals(estado)).findFirst()
				.map(Set::of).orElse(POR_ENTREGAR);
	}

	@Transactional(readOnly = true)
	public PedidoDespachoResponse ficha(Long idPedido) {
		return pedidoRepository.findById(idPedido).map(this::respuesta)
				.orElseThrow(PedidoNoEncontradoException::new);
	}

	// HU-28 RF-5 a RF-7: el correo sale después de guardar y una sola vez, porque el segundo que llega ya no lo ve pagado
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PedidoDespachoResponse marcarListo(Long idPedido, Long idPersonal) {
		Pedido pedido = bloquear(idPedido);
		if (!pedido.admiteMarcarListo()) {
			throw new PedidoNoPreparableException();
		}
		pedido.marcarListo(usuarioRepository.getReferenceById(idPersonal), LocalDateTime.now(clock));
		if (pedido.getEnvio() == null) { // con envío no viene a buscarlo: se le avisa cuando sale (HU-31 RF-8)
			CorreoDelPedido correo = CorreoDelPedido.de(pedido, pedido.getUsuario());
			String codigo = pedido.getCodigoRetiro();
			TrasElCommit.ejecutar(() -> notificadorCorreo.enviarPedidoListo(correo, codigo));
		}
		return respuesta(pedido);
	}

	// HU-31 RF-9 a RF-14: el segundo que llega ya lo ve entregado, así que sale un solo correo
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PedidoDespachoResponse enviar(Long idPedido, Long idPersonal, SalidaRequest datos) {
		Pedido pedido = bloquear(idPedido);
		if (!pedido.admiteEnvio()) {
			throw new PedidoNoEnviableException();
		}
		boolean porTrufi = pedido.getEnvio() == TipoEnvio.TRUFI;
		if (porTrufi && datos.lugar() == null) {
			throw new CamposInvalidosException("lugar", "es obligatorio");
		}
		if (!porTrufi && datos.telefono() == null) {
			throw new CamposInvalidosException("telefono", "es obligatorio");
		}
		pedido.enviar(usuarioRepository.getReferenceById(idPersonal), datos.transporte(), datos.telefono(),
				porTrufi ? datos.lugar() : null, LocalDateTime.now(clock));
		CorreoDelPedido correo = CorreoDelPedido.de(pedido, pedido.getUsuario());
		TrasElCommit.ejecutar(() -> notificadorCorreo.enviarPedidoEnCamino(correo));
		return respuesta(pedido);
	}

	// Con el código de retiro o con el motivo de no tenerlo (HU-28 RF-9 a RF-13). Un código equivocado se rechaza, pero
	// el intento queda guardado: por eso esa excepción no deshace la transacción
	@Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = CodigoNoCoincideException.class)
	public PedidoDespachoResponse entregar(Long idPedido, Long idPersonal, EntregaRequest datos) {
		Pedido pedido = bloquear(idPedido);
		if (!pedido.admiteEntrega()) {
			throw new PedidoNoEntregableException(); // RF-7: ya entregado, pendiente, cerrado o con pago a devolver
		}
		Usuario personal = usuarioRepository.getReferenceById(idPersonal);
		LocalDateTime ahora = LocalDateTime.now(clock);
		if (pedido.esEnTienda()) { // una venta pagada tarde: no tiene código (HU-23 RF-11)
			pedido.entregar(personal, ahora);
			return respuesta(pedido);
		}
		String codigo = datos == null ? null : datos.codigo();
		String motivo = datos == null ? null : datos.motivoSinCodigo();
		if (codigo == null && motivo == null) {
			throw new CamposInvalidosException("codigo", "es obligatorio si no se dice por qué se entrega sin él");
		}
		if (codigo != null && motivo != null) {
			throw new CamposInvalidosException("motivoSinCodigo", "va solo si se entrega sin el código");
		}
		if (motivo != null) {
			pedido.entregarSinCodigo(personal, motivo, ahora);
			return respuesta(pedido);
		}
		if (pedido.intentosDeCodigo() <= 0) {
			throw new CodigoBloqueadoException();
		}
		if (!pedido.probarCodigo(codigo)) {
			throw new CodigoNoCoincideException(pedido.intentosDeCodigo());
		}
		pedido.entregar(personal, ahora);
		return respuesta(pedido);
	}

	// La devolución del dinero de un «Pago a devolver», ya hecha fuera del sistema (HU-25 RF-4). Sin correo ni stock
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PedidoDespachoResponse devolver(Long idPedido, Long idAdministrador, DevolucionRequest datos) {
		revisarComprobante(datos.medio(), datos.comprobante()); // HU-25 RF-3
		Pedido pedido = bloquear(idPedido);
		if (pedido.getEstado() != EstadoPedido.PAGO_A_DEVOLVER) {
			throw new PedidoNoDevolvibleException(); // HU-25 RF-5: otro estado, o ya devuelto
		}
		LocalDateTime ahora = LocalDateTime.now(clock);
		Usuario administrador = usuarioRepository.getReferenceById(idAdministrador);
		pedido.devolverPago(administrador, datos.medio(), datos.comprobante(), datos.nota(), ahora);
		Caja caja = cajaDe(datos.medio(), datos.idCaja(), ahora);
		if (caja != null) {
			caja.anotar(TipoMovimientoCaja.DEVOLUCION, pedido.getTotal(), pedido, administrador, ahora);
		}
		return respuesta(pedido);
	}

	// Los productos que volvieron de un pedido entregado, y el dinero ya devuelto fuera del sistema (HU-26 RF-4 a RF-8).
	// Sin correo
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PedidoDespachoResponse devolverProductos(Long idPedido, Long idAdministrador,
			DevolucionProductosRequest datos) {
		revisarComprobante(datos.medio(), datos.comprobante());
		Pedido pedido = bloquear(idPedido);
		LocalDateTime ahora = LocalDateTime.now(clock);
		// Primero si hubo otra: la que devolvió todo deja el pedido «Devuelto», y el aviso útil es ese
		if (pedido.getDevoluciones().size() != datos.devolucionesVistas()) {
			throw new DevolucionDesactualizadaException();
		}
		if (!pedido.admiteDevolucion(ahora.toLocalDate())) {
			throw new ProductosNoDevolviblesException();
		}
		List<LineaQueVuelve> vuelven = lineasQueVuelven(pedido, datos.lineas());
		Usuario administrador = usuarioRepository.getReferenceById(idAdministrador);
		Caja caja = cajaDe(datos.medio(), datos.idCaja(), ahora); // antes de bloquear los productos
		sumarAlStock(pedido, vuelven, administrador, ahora);
		Devolucion devolucion = pedido.devolverProductos(administrador, vuelven, datos.motivo(), datos.medio(),
				datos.comprobante(), ahora);
		if (caja != null) {
			caja.anotar(TipoMovimientoCaja.DEVOLUCION, devolucion.getTotal(), pedido, administrador, ahora);
		}
		return respuesta(pedido);
	}

	// RF-3: productos del pedido, sin repetir, hasta lo que queda y con los decimales de su unidad
	private static List<LineaQueVuelve> lineasQueVuelven(Pedido pedido, List<DevolucionProductosRequest.Linea> pedidas) {
		Map<Long, LineaPedido> delPedido = pedido.getLineas().stream()
				.collect(Collectors.toMap(LineaPedido::getIdProducto, Function.identity()));
		Set<Long> vistos = new HashSet<>();
		return pedidas.stream().map(pedida -> {
			LineaPedido linea = delPedido.get(pedida.idProducto());
			if (linea == null) {
				throw lineasInvalidas("hay un producto que no es de este pedido");
			}
			if (!vistos.add(pedida.idProducto())) {
				throw lineasInvalidas("no se puede repetir un producto");
			}
			if (pedida.cantidad().stripTrailingZeros().scale() > linea.getUnidad().decimales()) {
				throw lineasInvalidas("una cantidad no admite decimales en su unidad");
			}
			if (pedida.cantidad().compareTo(pedido.porDevolver(linea)) > 0) {
				throw lineasInvalidas("una cantidad pasa de lo que queda por devolver");
			}
			return new LineaQueVuelve(linea, pedida.cantidad(), pedida.vuelveALaVenta());
		}).toList();
	}

	// RF-6: solo lo que vuelve a la venta, con los productos bloqueados por id ascendente y sin pasar del máximo, como al
	// cancelar (PedidoService.liberar)
	private void sumarAlStock(Pedido pedido, List<LineaQueVuelve> vuelven, Usuario administrador, LocalDateTime ahora) {
		vuelven.stream().filter(LineaQueVuelve::vuelveALaVenta)
				.sorted(Comparator.comparing(vuelve -> vuelve.linea().getIdProducto())).forEach(vuelve -> {
					Producto producto = productoRepository.findConBloqueoByIdProducto(vuelve.linea().getIdProducto())
							.orElseThrow();
					// La unidad pudo cambiar después de la entrega: 2,5 metros no son 2,5 unidades (revisión de código)
					if (producto.getUnidad() != vuelve.linea().getUnidad()) {
						throw lineasInvalidas(
								"«%s» ahora se vende en otra unidad y no puede volver a la venta desde acá; márquelo como dañado y ajuste el inventario"
										.formatted(vuelve.linea().getNombre()));
					}
					BigDecimal nuevo = InventarioService.stockConLoQueVuelve(producto, vuelve.cantidad());
					BigDecimal suma = nuevo.subtract(producto.getStock());
					if (suma.signum() > 0) {
						producto.aplicarMovimiento(nuevo);
						movimientoRepository.save(
								MovimientoStock.devolucion(producto, suma, nuevo, pedido, ahora, administrador));
					}
				});
	}

	// HU-27 RF-6, RF-7: la caja de la que salió el efectivo, bloqueada; nula si no salió de ninguna o fue transferencia
	private Caja cajaDe(MedioDevolucion medio, Long idCaja, LocalDateTime ahora) {
		return medio != MedioDevolucion.EFECTIVO || idCaja == null ? null
				: cajaService.paraDevolver(idCaja, ahora.toLocalDate());
	}

	private static void revisarComprobante(MedioDevolucion medio, String comprobante) {
		if (medio == MedioDevolucion.TRANSFERENCIA && comprobante == null) {
			throw new CamposInvalidosException(
					List.of(new CampoInvalido("comprobante", "es obligatorio en una transferencia")));
		}
	}

	private static CamposInvalidosException lineasInvalidas(String mensaje) {
		return new CamposInvalidosException("lineas", mensaje);
	}

	private PedidoDespachoResponse respuesta(Pedido pedido) {
		return PedidoDespachoResponse.from(pedido, LocalDate.now(clock));
	}

	// Cliente y después pedido, como todo lo que cambia un pedido (decisiones.md → Pedidos). El id del cliente se lee
	// sin bloqueo y sin cargar el pedido: una entidad ya leída no se vuelve a leer al bloquearla, y dos entregas a la vez
	// la verían pagada. READ_COMMITTED como lo demás que cambia un pedido (decisiones.md → Pagos). Una venta del
	// mostrador se bloquea ella primero, sin el cliente, que puede no existir (HU-23 RF-11)
	private Pedido bloquear(Long idPedido) {
		DuenoDelPedido dueno = pedidoRepository.duenoDelPedido(idPedido).orElseThrow(PedidoNoEncontradoException::new);
		if (dueno.canal() == Canal.TIENDA) {
			return pedidoRepository.findConBloqueoByIdPedido(idPedido).orElseThrow(PedidoNoEncontradoException::new);
		}
		usuarioRepository.findConBloqueoByIdUsuario(dueno.idUsuario()).orElseThrow(PedidoNoEncontradoException::new);
		return pedidoRepository.findConBloqueoByIdPedidoAndUsuario_IdUsuario(idPedido, dueno.idUsuario())
				.orElseThrow(PedidoNoEncontradoException::new);
	}
}
