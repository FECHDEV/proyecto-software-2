package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Solo un pedido en línea «Pagado» se marca listo para retirar (HU-28 RF-7)
public class PedidoNoPreparableException extends ErrorNegocioException {

	public PedidoNoPreparableException() {
		super("PEDIDO_NO_PREPARABLE", HttpStatus.CONFLICT, "El pedido no se puede marcar listo para retirar.");
	}
}
