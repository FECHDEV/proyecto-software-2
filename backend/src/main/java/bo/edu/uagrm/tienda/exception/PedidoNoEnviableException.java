package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Solo sale un pedido con envío que está «Pagado» o listo (HU-31 RF-13)
public class PedidoNoEnviableException extends ErrorNegocioException {

	public PedidoNoEnviableException() {
		super("PEDIDO_NO_ENVIABLE", HttpStatus.CONFLICT, "El pedido no se puede enviar.");
	}
}
