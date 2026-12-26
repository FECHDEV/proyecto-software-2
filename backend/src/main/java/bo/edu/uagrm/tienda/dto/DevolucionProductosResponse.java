package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Devolucion;
import bo.edu.uagrm.tienda.entity.LineaDevolucion;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.UnidadVenta;

// Lo que el Cliente ve de los productos que devolvió (HU-26 RF-12): el motivo, el estado del producto y quién la
// registró son del personal (DevolucionDespachoResponse)
public record DevolucionProductosResponse(LocalDateTime fecha, MedioDevolucion medio, String comprobante,
		BigDecimal total, List<Linea> lineas) {

	public record Linea(Long idProducto, String nombre, UnidadVenta unidad, BigDecimal cantidad, BigDecimal importe) {
	}

	// Lee las líneas: dentro de la transacción
	public static DevolucionProductosResponse from(Devolucion devolucion) {
		return new DevolucionProductosResponse(devolucion.getFecha(), devolucion.getMedio(),
				devolucion.getComprobante(), devolucion.getTotal(),
				devolucion.getLineas().stream().map(DevolucionProductosResponse::linea).toList());
	}

	private static Linea linea(LineaDevolucion linea) {
		return new Linea(linea.getLinea().getIdProducto(), linea.getLinea().getNombre(), linea.getLinea().getUnidad(),
				linea.getCantidad(), linea.getImporte());
	}
}
