package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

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

// Un producto de una compra (HU-32 RF-5), con el nombre y la unidad de ese momento
@Entity
@Table(name = "linea_compra")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LineaCompra {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_linea_compra")
	private Long idLineaCompra;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_compra", nullable = false)
	private Compra compra;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_producto", nullable = false)
	private Producto producto;

	@Column(nullable = false, length = 120)
	private String nombre;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private UnidadVenta unidad;

	@Column(nullable = false, precision = 7, scale = 2)
	private BigDecimal cantidad;

	@Column(nullable = false, precision = 7, scale = 2)
	private BigDecimal costo;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal importe;

	// El que tenía el producto antes de esta compra, para devolverlo si se anula (RF-20). Nulo si no tenía
	@Column(name = "costo_anterior", precision = 7, scale = 2)
	private BigDecimal costoAnterior;

	LineaCompra(Compra compra, Producto producto, BigDecimal cantidad, BigDecimal costo) {
		this.compra = Objects.requireNonNull(compra);
		this.producto = Objects.requireNonNull(producto);
		this.nombre = producto.getNombre();
		this.unidad = producto.getUnidad();
		this.cantidad = cantidad.setScale(2, RoundingMode.UNNECESSARY);
		this.costo = costo.setScale(2, RoundingMode.UNNECESSARY);
		this.importe = this.cantidad.multiply(this.costo).setScale(2, RoundingMode.HALF_UP);
		this.costoAnterior = producto.getCosto();
	}

	// Se anula esta compra: el costo del producto vuelve al de antes si sigue siendo el de acá. siguiente es la compra
	// posterior en pie del mismo producto, si hay: entonces el costo actual es suyo, y es ella la que pasa a partir del
	// de antes. Así, anular en cualquier orden termina en el costo correcto (RF-20)
	public void deshacerCosto(LineaCompra siguiente) {
		if (siguiente != null) {
			if (esElCostoDeAca(siguiente.costoAnterior)) {
				siguiente.costoAnterior = costoAnterior;
			}
		} else if (esElCostoDeAca(producto.getCosto())) {
			producto.cambiarCosto(costoAnterior);
		}
	}

	private boolean esElCostoDeAca(BigDecimal otro) {
		return otro != null && otro.compareTo(costo) == 0;
	}
}
