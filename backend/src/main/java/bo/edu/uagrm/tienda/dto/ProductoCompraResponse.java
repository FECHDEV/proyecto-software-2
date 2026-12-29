package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.UnidadVenta;
import bo.edu.uagrm.tienda.repository.MovimientoStockRepository;

// Un producto para armar una compra (HU-32 RF-9). entradas: lo que entró sin una compra en los últimos días; nulo si nada
public record ProductoCompraResponse(Long idProducto, String codigo, String nombre, UnidadVenta unidad, boolean activo,
		BigDecimal stock, BigDecimal costo, BigDecimal precio, Entradas entradas) {

	public record Entradas(BigDecimal cantidad, LocalDateTime ultima) {
	}

	public static ProductoCompraResponse from(Producto producto, MovimientoStockRepository.EntradasSueltas sueltas) {
		return new ProductoCompraResponse(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
				producto.getUnidad(), producto.isActivo(), producto.getStock(), producto.getCosto(),
				producto.getPrecio(), sueltas == null ? null : new Entradas(sueltas.cantidad(), sueltas.ultima()));
	}
}
