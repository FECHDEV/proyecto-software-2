package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// La caja de la que sale el dinero de una anulación o una devolución: abierta y de hoy (HU-27 RF-7)
public class CajaNoDisponibleException extends ErrorNegocioException {

	public CajaNoDisponibleException() {
		super("CAJA_NO_DISPONIBLE", HttpStatus.CONFLICT, "La caja elegida ya no está abierta. Elija otra.");
	}
}
