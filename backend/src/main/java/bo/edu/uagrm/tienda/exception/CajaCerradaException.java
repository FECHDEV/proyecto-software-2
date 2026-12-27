package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Un cierre no se corrige (HU-27 RF-12)
public class CajaCerradaException extends ErrorNegocioException {

	public CajaCerradaException() {
		super("CAJA_CERRADA", HttpStatus.CONFLICT, "Esta caja ya está cerrada.");
	}
}
