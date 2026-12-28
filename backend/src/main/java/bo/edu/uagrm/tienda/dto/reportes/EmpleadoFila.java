package bo.edu.uagrm.tienda.dto.reportes;

import java.math.BigDecimal;

// HU-30 RF-2, RF-3: lo que una persona cobró en el mostrador en el período (ReportesRepository.porEmpleado)
public record EmpleadoFila(Long idUsuario, Long ventas, BigDecimal efectivo, BigDecimal qr, Long anuladas,
		BigDecimal importeAnulado) {
}
