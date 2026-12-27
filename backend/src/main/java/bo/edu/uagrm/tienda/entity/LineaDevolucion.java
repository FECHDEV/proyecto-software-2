package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
import java.math.RoundingMode;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

// Cuánto volvió de una línea del pedido (HU-26 RF-4): si vuelve a la venta suma al stock; si no, está dañado
@Entity
@Table(name = "linea_devolucion")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LineaDevolucion {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_linea_devolucion")
	private Long idLineaDevolucion;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_devolucion", nullable = false)
	private Devolucion devolucion;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_linea", nullable = false)
	private LineaPedido linea;

	@Column(nullable = false, precision = 7, scale = 2)
	private BigDecimal cantidad;

	@Column(name = "vuelve_a_la_venta", nullable = false)
	private boolean vuelveALaVenta;

	@Column(nullable = false, precision = 11, scale = 2)
	private BigDecimal importe;

	LineaDevolucion(Devolucion devolucion, LineaPedido linea, BigDecimal cantidad, boolean vuelveALaVenta,
			BigDecimal importe) {
		this.devolucion = devolucion;
		this.linea = linea;
		this.cantidad = cantidad.setScale(2, RoundingMode.UNNECESSARY);
		this.vuelveALaVenta = vuelveALaVenta;
		this.importe = importe;
	}
}
