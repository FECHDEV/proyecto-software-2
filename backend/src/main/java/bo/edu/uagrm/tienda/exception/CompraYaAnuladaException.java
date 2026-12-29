package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-32 RF-22
public class CompraYaAnuladaException extends ErrorNegocioException {

	public CompraYaAnuladaException() {
		super("COMPRA_YA_ANULADA", HttpStatus.CONFLICT, "Esta compra ya está anulada.");
	}
}
