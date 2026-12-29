package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Pagar una compra que no se debe (HU-32 RF-22)
public class CompraNoPendienteException extends ErrorNegocioException {

	public CompraNoPendienteException() {
		super("COMPRA_NO_PENDIENTE", HttpStatus.CONFLICT, "Esta compra ya está pagada o anulada.");
	}
}
