package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Una abierta a la vez por persona (HU-27 RF-2)
public class CajaYaAbiertaException extends ErrorNegocioException {

	public CajaYaAbiertaException() {
		super("CAJA_YA_ABIERTA", HttpStatus.CONFLICT, "Ya tiene una caja abierta.");
	}
}
