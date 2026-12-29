package bo.edu.uagrm.tienda.dto.reportes;

import java.math.BigDecimal;
import java.util.List;

import bo.edu.uagrm.tienda.repository.CompraRepository.Comprado;
import bo.edu.uagrm.tienda.repository.CompraRepository.Deuda;

// HU-32 RF-24: lo comprado en el período, por proveedor, y lo que se debe hoy, que no depende del período
public record ComprasDelPeriodo(long compras, BigDecimal total, List<Comprado> proveedores, BigDecimal deuda,
		BigDecimal vencido, List<Deuda> deudas) {
}
