package bo.edu.uagrm.tienda.dto.reportes;

import java.math.BigDecimal;

// Lo que vendió una persona en el mostrador (HU-30 RF-2 a RF-4). promedio es nulo si solo tiene anuladas, que no suman
// en lo demás; activa es falso si hoy está desactivada
public record VentasDeEmpleado(Long idUsuario, String nombre, String apellido, boolean activa, long ventas,
		BigDecimal total, BigDecimal promedio, BigDecimal efectivo, BigDecimal qr, long anuladas,
		BigDecimal importeAnulado) {
}
