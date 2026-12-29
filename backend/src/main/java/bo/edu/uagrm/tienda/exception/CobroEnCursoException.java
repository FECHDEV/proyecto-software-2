package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Otra petición del mismo cliente ya está pidiendo el cobro (HU-13 RF-2): al terminar, pagar de nuevo muestra ese
public class CobroEnCursoException extends ErrorNegocioException {

	public CobroEnCursoException() {
		super("COBRO_EN_CURSO", HttpStatus.CONFLICT,
				"Ya estamos preparando su pago. Espere unos segundos y vuelva a intentar.");
	}
}
