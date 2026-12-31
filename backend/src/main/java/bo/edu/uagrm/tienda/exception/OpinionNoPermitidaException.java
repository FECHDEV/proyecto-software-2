package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-35 RF-1
public class OpinionNoPermitidaException extends ErrorNegocioException {

	public OpinionNoPermitidaException() {
		super("OPINION_NO_PERMITIDA", HttpStatus.CONFLICT, "Solo opina quien recibió el producto.");
	}
}
