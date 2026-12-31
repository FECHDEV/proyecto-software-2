package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

public class GrupoNoEncontradoException extends ErrorNegocioException {

	public GrupoNoEncontradoException() {
		super("GRUPO_NO_ENCONTRADO", HttpStatus.NOT_FOUND, "No existe el grupo indicado.");
	}
}
