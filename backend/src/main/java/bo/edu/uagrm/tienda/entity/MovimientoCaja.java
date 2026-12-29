package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Objects;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// Efectivo que entró o salió de una caja (HU-27 RF-4 a RF-6). Sin setters: no se corrige, se compensa con el contrario
@Entity
@Table(name = "movimiento_caja")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MovimientoCaja {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_movimiento_caja")
	private Long idMovimientoCaja;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_caja", nullable = false)
	private Caja caja;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(nullable = false, length = 15)
	private TipoMovimientoCaja tipo;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal monto;

	// Solo en los retiros y los ingresos
	@Column(length = 200)
	private String motivo;

	// El de la venta, la anulación o la devolución
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_pedido")
	private Pedido pedido;

	// La del pago a un proveedor o su reintegro (HU-32)
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_compra")
	private Compra compra;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_usuario", nullable = false)
	private Usuario usuario;

	MovimientoCaja(Caja caja, TipoMovimientoCaja tipo, BigDecimal monto, String motivo, Pedido pedido, Compra compra,
			Usuario quien, LocalDateTime fecha) {
		this.caja = Objects.requireNonNull(caja);
		this.tipo = Objects.requireNonNull(tipo);
		this.monto = Objects.requireNonNull(monto);
		this.motivo = motivo;
		this.pedido = pedido;
		this.compra = compra;
		this.usuario = Objects.requireNonNull(quien);
		this.fecha = Objects.requireNonNull(fecha);
	}

	public BigDecimal conSigno() {
		return tipo.suma() ? monto : monto.negate();
	}
}
