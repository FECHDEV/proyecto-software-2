package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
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

// Productos de un pedido entregado que volvieron, y el dinero que la tienda devolvió por ellos (HU-26 RF-4). Un pedido
// puede tener varias. Sin setters: lo registrado no se corrige. No confundir con la devolución de un «Pago a devolver»
// (HU-25), que no tuvo venta y se anota en el pedido
@Entity
@Table(name = "devolucion", indexes = @Index(name = "idx_devolucion_fecha", columnList = "fecha"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Devolucion {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_devolucion")
	private Long idDevolucion;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_pedido", nullable = false)
	private Pedido pedido;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_registrada_por", nullable = false)
	private Usuario registradaPor;

	@Column(nullable = false, length = 200)
	private String motivo;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(nullable = false, length = 15)
	private MedioDevolucion medio;

	// Solo en una transferencia
	@Column(length = 60)
	private String comprobante;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal total = BigDecimal.ZERO;

	@OneToMany(mappedBy = "devolucion", cascade = CascadeType.ALL)
	@OrderBy("idLineaDevolucion")
	private List<LineaDevolucion> lineas = new ArrayList<>();

	Devolucion(Pedido pedido, Usuario quien, String motivo, MedioDevolucion medio, String comprobante,
			LocalDateTime fecha) {
		this.pedido = Objects.requireNonNull(pedido);
		this.registradaPor = Objects.requireNonNull(quien);
		this.motivo = Objects.requireNonNull(motivo);
		this.medio = Objects.requireNonNull(medio);
		this.comprobante = medio == MedioDevolucion.TRANSFERENCIA ? Objects.requireNonNull(comprobante) : null;
		this.fecha = Objects.requireNonNull(fecha);
	}

	void agregar(LineaPedido linea, BigDecimal cantidad, boolean vuelveALaVenta, BigDecimal importe) {
		lineas.add(new LineaDevolucion(this, linea, cantidad, vuelveALaVenta, importe));
		total = total.add(importe);
	}
}
