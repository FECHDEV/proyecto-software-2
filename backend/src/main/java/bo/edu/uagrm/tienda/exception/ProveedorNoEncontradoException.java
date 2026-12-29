package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-32
public class ProveedorNoEncontradoException extends ErrorNegocioException {

	public ProveedorNoEncontradoException() {
		super("PROVEEDOR_NO_ENCONTRADO", HttpStatus.NOT_FOUND, "No encontramos ese proveedor.");
	}
}
