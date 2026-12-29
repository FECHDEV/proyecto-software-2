package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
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

// Lo que llegó de un proveedor (HU-32). Sin setters: no se corrige, se anula entera. De qué caja salió el dinero lo dice
// el movimiento de esa caja (MovimientoCaja)
@Entity
@Table(name = "compra", indexes = { @Index(name = "idx_compra_fecha", columnList = "fecha"),
		@Index(name = "idx_compra_estado", columnList = "estado") })
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Compra {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_compra")
	private Long idCompra;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_proveedor", nullable = false)
	private Proveedor proveedor;

	// El número de la factura o el recibo del proveedor
	@Column(length = 60)
	private String factura;

	@Column(length = 200)
	private String nota;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal total = BigDecimal.ZERO.setScale(2);

	@Column(nullable = false)
	private LocalDateTime fecha;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_registrada_por", nullable = false)
	private Usuario registradaPor;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(nullable = false, length = 10)
	private EstadoCompra estado = EstadoCompra.POR_PAGAR;

	// La fecha límite de una compra a crédito, opcional: ese día todavía no está vencida
	private LocalDate vence;

	// Los cuatro del pago, nulos mientras se debe. Se paga por los mismos medios con que se devuelve
	private LocalDateTime pagada;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(length = 15)
	private MedioDevolucion medio;

	@Column(length = 60)
	private String comprobante;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_pagada_por")
	private Usuario pagadaPor;

	private LocalDateTime anulada;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_anulada_por")
	private Usuario anuladaPor;

	@Column(name = "motivo_anulacion", length = 200)
	private String motivoAnulacion;

	@OneToMany(mappedBy = "compra", cascade = CascadeType.ALL)
	@OrderBy("idLineaCompra")
	private List<LineaCompra> lineas = new ArrayList<>();

	// Nace «Por pagar»; al contado se paga en la misma operación (RF-11)
	public static Compra registrar(Proveedor proveedor, String factura, String nota, LocalDate vence, Usuario quien,
			LocalDateTime ahora) {
		Compra compra = new Compra();
		compra.proveedor = Objects.requireNonNull(proveedor);
		compra.factura = factura;
		compra.nota = nota;
		compra.vence = vence;
		compra.registradaPor = Objects.requireNonNull(quien);
		compra.fecha = Objects.requireNonNull(ahora);
		return compra;
	}

	// RF-10: la suma de las líneas ya redondeadas
	public void agregarLinea(Producto producto, BigDecimal cantidad, BigDecimal costo) {
		LineaCompra linea = new LineaCompra(this, producto, cantidad, costo);
		lineas.add(linea);
		total = total.add(linea.getImporte());
	}

	public void pagar(MedioDevolucion medio, String comprobante, Usuario quien, LocalDateTime ahora) {
		if (estado != EstadoCompra.POR_PAGAR) {
			throw new IllegalStateException("La compra %d no se debe: %s".formatted(idCompra, estado));
		}
		this.medio = Objects.requireNonNull(medio);
		this.comprobante = medio == MedioDevolucion.TRANSFERENCIA ? Objects.requireNonNull(comprobante) : null;
		this.pagadaPor = Objects.requireNonNull(quien);
		this.pagada = Objects.requireNonNull(ahora);
		this.estado = EstadoCompra.PAGADA;
	}

	public void anular(String motivo, Usuario quien, LocalDateTime ahora) {
		if (estado == EstadoCompra.ANULADA) {
			throw new IllegalStateException("La compra %d ya está anulada".formatted(idCompra));
		}
		this.motivoAnulacion = Objects.requireNonNull(motivo);
		this.anuladaPor = Objects.requireNonNull(quien);
		this.anulada = Objects.requireNonNull(ahora);
		this.estado = EstadoCompra.ANULADA;
	}

	// RF-17
	public boolean vencida(LocalDate hoy) {
		return estado == EstadoCompra.POR_PAGAR && vence != null && vence.isBefore(hoy);
	}
}
