package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// Solo de un pedido «Entregado» y hasta 7 días después de la entrega (HU-26 RF-8)
public class ProductosNoDevolviblesException extends ErrorNegocioException {

	public ProductosNoDevolviblesException() {
		super("PRODUCTOS_NO_DEVOLVIBLES", HttpStatus.CONFLICT, "El pedido no admite devolver productos.");
	}
}
