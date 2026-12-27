package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Un producto de la venta cambió de unidad después de venderse: 2,5 metros no vuelven como 2,5 unidades (HU-23 RF-20)
public class VentaConOtraUnidadException extends ErrorNegocioException {

	public VentaConOtraUnidadException() {
		super("VENTA_CON_OTRA_UNIDAD", HttpStatus.CONFLICT,
				"Esta venta no se puede anular: un producto ahora se vende en otra unidad.");
	}
}
