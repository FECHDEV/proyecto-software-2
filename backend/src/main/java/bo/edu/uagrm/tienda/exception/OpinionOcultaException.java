package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-35 RF-4
public class OpinionOcultaException extends ErrorNegocioException {

	public OpinionOcultaException() {
		super("OPINION_OCULTA", HttpStatus.CONFLICT, "La tienda ocultó esta opinión.");
	}
}
