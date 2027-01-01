package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-35 RF-13
public class OpinionNoEncontradaException extends ErrorNegocioException {

	public OpinionNoEncontradaException() {
		super("OPINION_NO_ENCONTRADA", HttpStatus.NOT_FOUND, "No encontramos esa opinión.");
	}
}
