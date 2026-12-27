package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Ya no quedan intentos: tampoco sirve el código correcto (HU-28 RF-11)
public class CodigoBloqueadoException extends ErrorNegocioException {

	public CodigoBloqueadoException() {
		super("CODIGO_BLOQUEADO", HttpStatus.CONFLICT,
				"No quedan intentos con el código: compare el documento y registre la entrega sin código.");
	}
}
