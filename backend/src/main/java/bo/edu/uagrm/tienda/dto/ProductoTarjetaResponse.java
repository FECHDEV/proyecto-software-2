package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;

import bo.edu.uagrm.tienda.entity.PrecioDeVenta;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.UnidadVenta;

// Una tarjeta del catálogo público (HU-09 RF-6). Solo si hay stock, nunca cuánto ni otro dato de la gestión
// (RF-15); imagenPrincipal es null si no tiene fotos. conModelo, para la marca «3D» (HU-16 RF-2). precio es el que se
// cobra hoy; con descuento, también el normal y el porcentaje, nulos sin descuento (HU-24 RF-12). Con varias variantes de
// un grupo (HU-34 RF-8), nombre es el del grupo, variantes cuántas son, dato lo que las diferencia y desde si no todas
// cuestan lo mismo; si no, variantes y dato son nulos
public record ProductoTarjetaResponse(Long idProducto, String nombre, String marca, BigDecimal precio,
		BigDecimal precioNormal, Integer descuento, UnidadVenta unidad, String imagenPrincipal, boolean disponible,
		boolean conModelo, Integer variantes, String dato, boolean desde) {

	// Lee las imágenes y el grupo: dentro de la transacción
	public static ProductoTarjetaResponse from(Producto producto, PrecioDeVenta precio, int cuantas, boolean desde) {
		boolean varias = cuantas > 1;
		return new ProductoTarjetaResponse(producto.getIdProducto(),
				varias ? producto.getGrupo().getNombre() : producto.getNombre(), producto.getMarca(),
				precio.cobrado(), precio.normalTachado(), precio.descuento(),
				producto.getUnidad(),
				producto.getImagenes().isEmpty() ? null : producto.getImagenes().getFirst(),
				producto.getStock().signum() > 0, producto.getModelo() != null,
				varias ? cuantas : null, varias ? producto.getGrupo().getDato() : null, desde);
	}
}
