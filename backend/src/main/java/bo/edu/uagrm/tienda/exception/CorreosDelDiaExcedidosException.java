package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

public class CorreosDelDiaExcedidosException extends ErrorNegocioException {

	public CorreosDelDiaExcedidosException() {
		super("CORREOS_DEL_DIA_EXCEDIDOS", HttpStatus.TOO_MANY_REQUESTS,
				"Ya se enviaron demasiados correos hoy. Vuelva a intentar mañana.");
	}
}
