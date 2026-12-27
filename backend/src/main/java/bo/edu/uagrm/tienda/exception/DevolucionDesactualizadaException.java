package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Hubo otra devolución desde que se abrió la ficha: un doble envío, o dos personas a la vez (HU-26 RF-8)
public class DevolucionDesactualizadaException extends ErrorNegocioException {

	public DevolucionDesactualizadaException() {
		super("DEVOLUCION_DESACTUALIZADA", HttpStatus.CONFLICT, "Se registró otra devolución de este pedido.");
	}
}
