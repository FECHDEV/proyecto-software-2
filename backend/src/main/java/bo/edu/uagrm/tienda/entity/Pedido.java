package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// Lo que un Cliente confirmó de su carrito, para retirar en la tienda (HU-12) o para que se lo envíen
// (HU-31). Espera el pago hasta que se paga (HU-13), vence a los 30 minutos o el cliente lo cancela; el stock lo reserva
// y lo devuelve PedidoService. Pagado, el personal lo entrega a quien lo retira (HU-17). Una venta del mostrador es un pedido de canal TIENDA (HU-23): sin
// datos de retiro, con quien la vendió y, si es de consumidor final, sin cuenta del cliente
@Entity
@Table(name = "pedido", indexes = {
		@Index(name = "idx_pedido_usuario_canal_estado", columnList = "id_usuario, canal, estado"),
		@Index(name = "idx_pedido_estado_vence", columnList = "estado, vence"),
		@Index(name = "idx_pedido_estado_pagado", columnList = "estado, pagado"),
		@Index(name = "idx_pedido_estado_confirmado", columnList = "estado, confirmado"),
		@Index(name = "idx_pedido_confirmado", columnList = "confirmado") })
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Pedido {

	// HU-26 RF-1: días de calendario desde la entrega en que se aceptan productos devueltos
	public static final int DIAS_PARA_DEVOLVER = 7;
	// HU-28 RF-11: códigos de retiro equivocados que se aceptan por pedido
	public static final int INTENTOS_DE_CODIGO = 5;
	private static final SecureRandom AZAR = new SecureRandom();

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_pedido")
	private Long idPedido;

	// El Cliente. Nulo solo en una venta del mostrador a consumidor final (HU-23 RF-4); una base de antes la tenía
	// obligatoria y PedidoAlArrancar la cambia
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_usuario")
	private Usuario usuario;

	// Nulo solo en un pedido de antes de HU-23, hasta que PedidoAlArrancar lo completa: varchar, como el estado
	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(length = 10)
	private Canal canal;

	// varchar y no el enum de MySQL, que no admitía ENTREGADO (PedidoAlArrancar). En una base nueva Hibernate
	// crea además un check con los estados de ahora, que ddl-auto=update no cambia: un estado nuevo vuelve a pedir
	// cambiar la columna (decisiones.md → Base de datos: sin migraciones)
	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(nullable = false, length = 15)
	private EstadoPedido estado;

	// Hasta 50 líneas de 99 999,99 × 999
	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal total = BigDecimal.ZERO;

	// Los datos de retiro, solo en línea: en el mostrador el cliente se lleva lo comprado (HU-23)
	@Column(name = "nombre_retira", length = 160)
	private String nombreRetira;

	// El nombre de quien retira sin tildes ni mayúsculas, para que la búsqueda del personal los ignore igual en H2 y en
	// MySQL (HU-17 RF-3). Los pedidos que ya existían la reciben al arrancar (BusquedaAlArrancar)
	@Column(name = "busqueda_retira", length = 160)
	private String busquedaRetira;

	@Column(name = "telefono_retira", length = 20)
	private String telefonoRetira;

	@Column(length = 200)
	private String nota;

	@Column(nullable = false)
	private LocalDateTime confirmado;

	@Column(nullable = false)
	private LocalDateTime vence;

	// Cuándo se canceló o venció
	private LocalDateTime cerrado;

	// Cuándo se pagó, también en un pago para devolver (HU-13)
	private LocalDateTime pagado;

	// Cuándo y quién del personal lo entregó (HU-17 RF-6)
	private LocalDateTime entregado;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_entregado_por")
	private Usuario entregadoPor;

	// Solo en línea y desde que se paga (HU-28 RF-1). En claro, porque el Cliente lo lee en su pedido: no puede salir en
	// ninguna respuesta del personal ni en el log
	@Column(name = "codigo_retiro", length = 6)
	private String codigoRetiro;

	@Column(name = "codigos_equivocados", nullable = false)
	private int codigosEquivocados;

	// Cuándo y quién lo marcó listo para retirar (HU-28 RF-5); nulo si se entregó sin marcarlo
	private LocalDateTime listo;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_listo_por")
	private Usuario listoPor;

	// Por qué se entregó comparando el documento, sin el código (HU-28 RF-12)
	@Column(name = "motivo_sin_codigo", length = 200)
	private String motivoSinCodigo;

	// Cómo se envía y a dónde (HU-31 RF-1); nulos si se retira en la tienda, como los pedidos de antes. destino: la
	// dirección o, por trufi, la localidad
	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(length = 10)
	private TipoEnvio envio;

	@Column(length = 200)
	private String destino;

	// Con quién salió (HU-31 RF-9): el delivery o la empresa de trufis, su teléfono y, por trufi, dónde llega. Nulo si no
	// salió, también si el Cliente pasó a retirarlo
	@Column(length = 80)
	private String transporte;

	@Column(name = "transporte_telefono", length = 20)
	private String transporteTelefono;

	@Column(name = "lugar_de_llegada", length = 200)
	private String lugarDeLlegada;

	// Solo en el mostrador (HU-23): cómo se cobró, cuánto se recibió en efectivo y quién la registró
	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(name = "medio_pago", length = 10)
	private MedioPago medioPago;

	@Column(precision = 12, scale = 2)
	private BigDecimal recibido;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_vendido_por")
	private Usuario vendidoPor;

	// La anulación de una venta del mostrador (HU-23 RF-19)
	private LocalDateTime anulado;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_anulado_por")
	private Usuario anuladoPor;

	@Column(name = "motivo_anulacion", length = 200)
	private String motivoAnulacion;

	// La devolución del dinero de un «Pago a devolver», que se hizo fuera del sistema (HU-25 RF-4)
	private LocalDateTime devuelto;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_devuelto_por")
	private Usuario devueltoPor;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(name = "medio_devolucion", length = 15)
	private MedioDevolucion medioDevolucion;

	@Column(name = "comprobante_devolucion", length = 60)
	private String comprobanteDevolucion;

	@Column(name = "nota_devolucion", length = 200)
	private String notaDevolucion;

	@OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL)
	@OrderBy("idLinea")
	private List<LineaPedido> lineas = new ArrayList<>();

	// Los productos que volvieron después de entregado (HU-26)
	@OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL)
	@OrderBy("idDevolucion")
	private List<Devolucion> devoluciones = new ArrayList<>();

	// Los datos de retiro ya validados (RF-6); se guardan sin los espacios de alrededor
	public static Pedido confirmar(Usuario usuario, String nombreRetira, String telefonoRetira, String nota,
			LocalDateTime confirmado, LocalDateTime vence) {
		Pedido pedido = new Pedido();
		pedido.usuario = Objects.requireNonNull(usuario);
		pedido.canal = Canal.EN_LINEA;
		pedido.estado = EstadoPedido.PENDIENTE_PAGO;
		pedido.nombreRetira = nombreRetira.strip();
		pedido.actualizarBusqueda();
		pedido.telefonoRetira = telefonoRetira.strip();
		pedido.nota = nota == null || nota.isBlank() ? null : nota.strip();
		pedido.confirmado = Objects.requireNonNull(confirmado);
		pedido.vence = Objects.requireNonNull(vence);
		return pedido;
	}

	// HU-31 RF-1: al confirmar; sin llamarlo, se retira en la tienda
	public void conEnvio(TipoEnvio tipo, String destino) {
		this.envio = Objects.requireNonNull(tipo);
		this.destino = Objects.requireNonNull(destino);
	}

	// Una venta del mostrador (HU-23 RF-6, RF-7): espera el cobro con la vigencia del mostrador. El comprador es nulo
	// en el consumidor final; lo recibido, solo en efectivo, ya validado contra el total por quien la registra
	public static Pedido enTienda(Usuario comprador, Usuario vendedor, MedioPago medio, BigDecimal recibido,
			LocalDateTime ahora, Duration vigencia) {
		Pedido pedido = new Pedido();
		pedido.usuario = comprador;
		pedido.canal = Canal.TIENDA;
		pedido.estado = EstadoPedido.PENDIENTE_PAGO;
		pedido.vendidoPor = Objects.requireNonNull(vendedor);
		pedido.medioPago = Objects.requireNonNull(medio);
		pedido.recibido = medio == MedioPago.EFECTIVO ? Objects.requireNonNull(recibido) : null;
		pedido.confirmado = Objects.requireNonNull(ahora);
		pedido.vence = ahora.plus(vigencia);
		return pedido;
	}

	// Copia el producto como está ahora (RF-2)
	// HU-24 RF-15: sin una versión sin precio, así cada llamada decide el precio y ninguna se salta el descuento
	public void agregarLinea(Producto producto, BigDecimal cantidad, PrecioDeVenta precio) {
		LineaPedido linea = new LineaPedido(this, producto, cantidad, precio);
		lineas.add(linea);
		total = total.add(linea.getSubtotal());
	}

	// Ordenadas por producto: el orden en que se bloquean los productos al liberar, el mismo que al confirmar
	public List<LineaPedido> lineasPorProducto() {
		return lineas.stream().sorted(Comparator.comparing(LineaPedido::getIdProducto)).toList();
	}

	public void cancelar(LocalDateTime fecha) {
		cerrar(EstadoPedido.CANCELADO, fecha);
	}

	public void vencer(LocalDateTime fecha) {
		cerrar(EstadoPedido.VENCIDO, fecha);
	}

	// Desde pendiente, o desde vencido o cancelado si es un pago tardío que revive (HU-13 RF-5, RF-9). La conciliación
	// lo revisa antes, con el pedido bloqueado
	public void pagar(LocalDateTime fecha) {
		if (estado != EstadoPedido.PENDIENTE_PAGO && !esPagoTardio()) {
			throw new IllegalStateException("El pedido " + idPedido + " no se puede pagar");
		}
		estado = EstadoPedido.PAGADO;
		pagado = Objects.requireNonNull(fecha);
		codigoRetiro = canal == Canal.TIENDA ? null : codigoAlAzar();
	}

	// 6 números, con sus ceros de adelante. También para los pagados antes de HU-28 (PedidoAlArrancar)
	public static String codigoAlAzar() {
		return "%06d".formatted(AZAR.nextInt(1_000_000));
	}

	// HU-28 RF-5, RF-7: solo un pedido en línea pagado; DespachoService lo revisa antes, con el pedido bloqueado
	public void marcarListo(Usuario quien, LocalDateTime fecha) {
		if (!admiteMarcarListo()) {
			throw new IllegalStateException("El pedido " + idPedido + " no se puede marcar listo");
		}
		estado = EstadoPedido.LISTO;
		listo = Objects.requireNonNull(fecha);
		listoPor = Objects.requireNonNull(quien);
	}

	public boolean admiteMarcarListo() {
		return canal == Canal.EN_LINEA && estado == EstadoPedido.PAGADO;
	}

	public boolean admiteEntrega() {
		return estado == EstadoPedido.PAGADO || estado == EstadoPedido.LISTO;
	}

	// Los que quedan
	public int intentosDeCodigo() {
		return INTENTOS_DE_CODIGO - codigosEquivocados;
	}

	// HU-28 RF-10: si no coincide, gasta un intento
	public boolean probarCodigo(String codigo) {
		if (intentosDeCodigo() <= 0) {
			throw new IllegalStateException("El pedido " + idPedido + " no admite más códigos");
		}
		if (codigo.equals(codigoRetiro)) {
			return true;
		}
		codigosEquivocados++;
		return false;
	}

	// HU-28 RF-12: quien entrega comparó el documento
	public void entregarSinCodigo(Usuario quien, String motivo, LocalDateTime fecha) {
		entregar(quien, fecha);
		motivoSinCodigo = Objects.requireNonNull(motivo);
	}

	// Un pago tardío sin stock: la devolución se hace fuera del sistema (HU-13 RF-9) y se registra con devolverPago
	public void marcarPagoADevolver(LocalDateTime fecha) {
		if (!esPagoTardio()) {
			throw new IllegalStateException("El pedido " + idPedido + " no tiene un pago tardío");
		}
		estado = EstadoPedido.PAGO_A_DEVOLVER;
		pagado = Objects.requireNonNull(fecha);
	}

	// Desde pagado o listo (HU-17 RF-6 a RF-8, HU-28 RF-8): DespachoService revisa antes el estado y el código, con el
	// pedido bloqueado. No mueve el stock:
	// la venta ya estaba hecha al pagar
	public void entregar(Usuario quien, LocalDateTime fecha) {
		if (!admiteEntrega()) {
			throw new IllegalStateException("El pedido " + idPedido + " no está pagado");
		}
		estado = EstadoPedido.ENTREGADO;
		entregado = Objects.requireNonNull(fecha);
		entregadoPor = Objects.requireNonNull(quien);
	}

	public boolean admiteEnvio() {
		return envio != null && admiteEntrega();
	}

	// HU-31 RF-10: al salir queda entregado, porque la tienda no sigue el viaje
	public void enviar(Usuario quien, String transporte, String telefono, String lugar, LocalDateTime fecha) {
		if (!admiteEnvio()) {
			throw new IllegalStateException("El pedido " + idPedido + " no se puede enviar");
		}
		entregar(quien, fecha);
		this.transporte = Objects.requireNonNull(transporte);
		this.transporteTelefono = telefono;
		this.lugarDeLlegada = lugar;
	}

	// HU-23 RF-6, RF-8: cobrada en el mostrador, el cliente se la lleva en el acto. Solo desde pendiente: quien la cobra
	// lo revisa antes, con la venta bloqueada
	public void cobrarEnTienda(LocalDateTime fecha) {
		if (canal != Canal.TIENDA || estado != EstadoPedido.PENDIENTE_PAGO) {
			throw new IllegalStateException("El pedido " + idPedido + " no es una venta del mostrador por cobrar");
		}
		estado = EstadoPedido.ENTREGADO;
		pagado = Objects.requireNonNull(fecha);
		entregado = fecha;
		entregadoPor = vendidoPor;
	}

	// HU-23 RF-19, RF-20: solo una venta del mostrador en efectivo y entregada. Que sea del mismo día y que anule un
	// Administrador lo revisa VentaTiendaService
	public void anular(Usuario quien, String motivo, LocalDateTime fecha) {
		if (canal != Canal.TIENDA || medioPago != MedioPago.EFECTIVO || estado != EstadoPedido.ENTREGADO
				|| !devoluciones.isEmpty()) { // con una devolución, el stock y el dinero ya volvieron en parte (HU-26 RF-10)
			throw new IllegalStateException("El pedido " + idPedido + " no se puede anular");
		}
		estado = EstadoPedido.ANULADO;
		anulado = Objects.requireNonNull(fecha);
		anuladoPor = Objects.requireNonNull(quien);
		motivoAnulacion = Objects.requireNonNull(motivo);
	}

	// HU-25 RF-4, RF-5: solo desde «Pago a devolver» y por el total. No mueve el stock ni el dinero: anota lo que la tienda
	// ya devolvió. El comprobante es de la transferencia; en efectivo no se guarda. DespachoService revisa el estado
	// antes, con el pedido bloqueado
	public void devolverPago(Usuario quien, MedioDevolucion medio, String comprobante, String notaInterna,
			LocalDateTime fecha) {
		if (estado != EstadoPedido.PAGO_A_DEVOLVER) {
			throw new IllegalStateException("El pedido " + idPedido + " no tiene un pago a devolver");
		}
		comprobanteDevolucion = Objects.requireNonNull(medio) == MedioDevolucion.TRANSFERENCIA
				? Objects.requireNonNull(comprobante)
				: null;
		medioDevolucion = medio;
		notaDevolucion = notaInterna;
		devueltoPor = Objects.requireNonNull(quien);
		devuelto = Objects.requireNonNull(fecha);
		estado = EstadoPedido.PAGO_DEVUELTO;
	}

	// Lo que vuelve de una línea del pedido (HU-26 RF-2)
	public record LineaQueVuelve(LineaPedido linea, BigDecimal cantidad, boolean vuelveALaVenta) {
	}

	// Hasta cuándo se aceptan productos; nulo si no está entregado (HU-26 RF-1)
	public LocalDate devolverHasta() {
		return estado != EstadoPedido.ENTREGADO ? null : entregado.toLocalDate().plusDays(DIAS_PARA_DEVOLVER);
	}

	// Entregado y en plazo. Con todo devuelto ya no está «Entregado», así que siempre queda algo
	public boolean admiteDevolucion(LocalDate hoy) {
		return estado == EstadoPedido.ENTREGADO && !hoy.isAfter(devolverHasta());
	}

	public BigDecimal porDevolver(LineaPedido linea) {
		return linea.getCantidad().subtract(devueltoDe(linea));
	}

	// Lo que se devolvió por productos; nulo si no hubo devoluciones (HU-26 RF-13)
	public BigDecimal totalDevuelto() {
		return devoluciones.isEmpty() ? null
				: devoluciones.stream().map(Devolucion::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	// HU-26 RF-4, RF-5, RF-7: anota lo que volvió y lo que la tienda ya devolvió; no mueve el stock ni el dinero. El
	// importe sale del acumulado de cada línea, así las partes suman el subtotal exacto. Las cantidades, el plazo y las
	// líneas repetidas los revisa DespachoService antes, con el pedido bloqueado
	public Devolucion devolverProductos(Usuario quien, List<LineaQueVuelve> vuelven, String motivo,
			MedioDevolucion medio, String comprobante, LocalDateTime fecha) {
		if (!admiteDevolucion(fecha.toLocalDate()) || vuelven.isEmpty()) {
			throw new IllegalStateException("El pedido " + idPedido + " no admite devolver productos");
		}
		Devolucion devolucion = new Devolucion(this, quien, motivo, medio, comprobante, fecha);
		for (LineaQueVuelve vuelve : vuelven) {
			LineaPedido linea = vuelve.linea();
			if (vuelve.cantidad().signum() <= 0 || vuelve.cantidad().compareTo(porDevolver(linea)) > 0) {
				throw new IllegalStateException("Cantidad a devolver inválida en el pedido " + idPedido);
			}
			BigDecimal antes = devueltoDe(linea);
			devolucion.agregar(linea, vuelve.cantidad(), vuelve.vuelveALaVenta(),
					linea.importeDe(antes.add(vuelve.cantidad())).subtract(linea.importeDe(antes)));
		}
		devoluciones.add(devolucion);
		if (lineas.stream().allMatch(linea -> porDevolver(linea).signum() == 0)) {
			estado = EstadoPedido.DEVUELTO;
		}
		return devolucion;
	}

	// Por producto: un pedido no repite productos
	private BigDecimal devueltoDe(LineaPedido linea) {
		return devoluciones.stream().flatMap(devolucion -> devolucion.getLineas().stream())
				.filter(devuelta -> devuelta.getLinea().getIdProducto().equals(linea.getIdProducto()))
				.map(LineaDevolucion::getCantidad).reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	// HU-23 RF-5: el vuelto del efectivo; nulo con QR
	public BigDecimal cambio() {
		return recibido == null ? null : recibido.subtract(total);
	}

	// A nombre de quién quedan los movimientos del stock: quien vendió en el mostrador, el cliente en línea
	public Usuario responsable() {
		return canal == Canal.TIENDA ? vendidoPor : usuario;
	}

	public boolean esEnTienda() {
		return canal == Canal.TIENDA;
	}

	public void actualizarBusqueda() {
		busquedaRetira = Producto.textoDeBusqueda(nombreRetira);
	}

	private boolean esPagoTardio() {
		return estado == EstadoPedido.VENCIDO || estado == EstadoPedido.CANCELADO;
	}

	// Solo desde «Pendiente de pago» (RF-12): PedidoService lo revisa antes, con el pedido bloqueado
	private void cerrar(EstadoPedido nuevo, LocalDateTime fecha) {
		if (estado != EstadoPedido.PENDIENTE_PAGO) {
			throw new IllegalStateException("El pedido " + idPedido + " ya no espera el pago");
		}
		estado = nuevo;
		cerrado = Objects.requireNonNull(fecha);
	}
}
