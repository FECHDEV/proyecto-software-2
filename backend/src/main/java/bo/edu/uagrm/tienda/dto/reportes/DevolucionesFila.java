package bo.edu.uagrm.tienda.dto.reportes;

import java.math.BigDecimal;

// Las devoluciones de productos de un período (HU-26 RF-14): cuántas, cuánto se devolvió, el margen de lo devuelto que
// tenía costo y lo devuelto sin costo
public record DevolucionesFila(long cantidad, BigDecimal importe, BigDecimal margen, BigDecimal sinCosto) {
}
