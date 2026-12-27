package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Devolucion;
import bo.edu.uagrm.tienda.entity.LineaDevolucion;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.UnidadVenta;

// Una devolución de productos en la ficha del personal, con todo lo que se anotó (HU-26 RF-11)
public record DevolucionDespachoResponse(LocalDateTime fecha, String registradaPor, String motivo,
		MedioDevolucion medio, String comprobante, BigDecimal total, List<Linea> lineas) {

	public record Linea(Long idProducto, String nombre, UnidadVenta unidad, BigDecimal cantidad, BigDecimal importe,
			boolean vuelveALaVenta) {
	}

	// Lee las líneas y la cuenta: dentro de la transacción
	public static DevolucionDespachoResponse from(Devolucion devolucion) {
		return new DevolucionDespachoResponse(devolucion.getFecha(),
				devolucion.getRegistradaPor().getNombre() + " " + devolucion.getRegistradaPor().getApellido(),
				devolucion.getMotivo(), devolucion.getMedio(), devolucion.getComprobante(), devolucion.getTotal(),
				devolucion.getLineas().stream().map(DevolucionDespachoResponse::linea).toList());
	}

	private static Linea linea(LineaDevolucion linea) {
		return new Linea(linea.getLinea().getIdProducto(), linea.getLinea().getNombre(), linea.getLinea().getUnidad(),
				linea.getCantidad(), linea.getImporte(), linea.isVuelveALaVenta());
	}
}
