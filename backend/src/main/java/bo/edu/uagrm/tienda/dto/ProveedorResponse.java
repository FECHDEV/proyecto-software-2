package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;

import bo.edu.uagrm.tienda.entity.Proveedor;

// Un proveedor con lo que se le debe hoy (HU-32 RF-4)
public record ProveedorResponse(Long idProveedor, String nombre, String contacto, String telefono, String nit,
		String nota, boolean activo, BigDecimal deuda, BigDecimal vencido) {

	public static ProveedorResponse from(Proveedor proveedor, BigDecimal deuda, BigDecimal vencido) {
		return new ProveedorResponse(proveedor.getIdProveedor(), proveedor.getNombre(), proveedor.getContacto(),
				proveedor.getTelefono(), proveedor.getNit(), proveedor.getNota(), proveedor.isActivo(), deuda, vencido);
	}
}
