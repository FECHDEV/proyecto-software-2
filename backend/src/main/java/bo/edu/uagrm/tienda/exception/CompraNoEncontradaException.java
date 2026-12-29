package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-32
public class CompraNoEncontradaException extends ErrorNegocioException {

	public CompraNoEncontradaException() {
		super("COMPRA_NO_ENCONTRADA", HttpStatus.NOT_FOUND, "No encontramos esa compra.");
	}
}
