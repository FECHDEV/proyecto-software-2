package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Sin caja no se cobra en efectivo (HU-27 RF-3)
public class CajaSinAbrirException extends ErrorNegocioException {

	public CajaSinAbrirException() {
		super("CAJA_SIN_ABRIR", HttpStatus.CONFLICT, "Abra su caja para cobrar en efectivo.");
	}
}
