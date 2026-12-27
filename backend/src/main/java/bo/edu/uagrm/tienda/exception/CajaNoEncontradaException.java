package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// No existe, o quien la pide no la puede ver (HU-27 RF-16)
public class CajaNoEncontradaException extends ErrorNegocioException {

	public CajaNoEncontradaException() {
		super("CAJA_NO_ENCONTRADA", HttpStatus.NOT_FOUND, "No encontramos esa caja.");
	}
}
