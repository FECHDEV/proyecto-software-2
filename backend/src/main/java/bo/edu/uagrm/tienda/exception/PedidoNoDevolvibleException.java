package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Solo se registra la devolución de un «Pago a devolver», y una vez (HU-25 RF-5)
public class PedidoNoDevolvibleException extends ErrorNegocioException {

	public PedidoNoDevolvibleException() {
		super("PEDIDO_NO_DEVOLVIBLE", HttpStatus.CONFLICT, "El pedido no tiene un pago por devolver.");
	}
}
