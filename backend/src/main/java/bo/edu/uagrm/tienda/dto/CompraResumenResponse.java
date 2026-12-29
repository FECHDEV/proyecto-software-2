package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Compra;
import bo.edu.uagrm.tienda.entity.EstadoCompra;

// Una fila de la lista de compras (HU-32 RF-23)
public record CompraResumenResponse(Long idCompra, LocalDateTime fecha, String proveedor, String factura,
		BigDecimal total, EstadoCompra estado, LocalDate vence, boolean vencida) {

	public static CompraResumenResponse from(Compra compra, LocalDate hoy) {
		return new CompraResumenResponse(compra.getIdCompra(), compra.getFecha(), compra.getProveedor().getNombre(),
				compra.getFactura(), compra.getTotal(), compra.getEstado(), compra.getVence(), compra.vencida(hoy));
	}
}
