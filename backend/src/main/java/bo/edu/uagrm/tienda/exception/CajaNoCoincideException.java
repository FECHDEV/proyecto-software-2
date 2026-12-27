package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Falta la nota de una diferencia. No dice cuánto ni si falta o sobra: quien cuenta no ve lo esperado (HU-27 RF-9, RF-11)
public class CajaNoCoincideException extends ErrorNegocioException {

	public CajaNoCoincideException() {
		super("CAJA_NO_COINCIDE", HttpStatus.CONFLICT, "Lo contado no coincide con lo esperado. Vuelva a contar o escriba una nota.");
	}
}
