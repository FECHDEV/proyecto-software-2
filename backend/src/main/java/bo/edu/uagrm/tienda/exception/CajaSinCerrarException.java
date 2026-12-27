package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Una caja de otro día solo se puede cerrar (HU-27 RF-3, RF-13)
public class CajaSinCerrarException extends ErrorNegocioException {

	public CajaSinCerrarException() {
		super("CAJA_SIN_CERRAR", HttpStatus.CONFLICT, "Su caja es de otro día: ciérrela y abra una nueva.");
	}
}
