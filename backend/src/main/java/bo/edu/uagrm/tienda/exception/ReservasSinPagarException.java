package bo.edu.uagrm.tienda.exception;

import org.springframework.http.HttpStatus;

// HU-12 RF-19: ya reservó varias veces sin pagar. Desde cuándo puede otra vez lo dice el carrito (RF-20)
public class ReservasSinPagarException extends ErrorNegocioException {

	public ReservasSinPagarException() {
		super("RESERVAS_SIN_PAGAR", HttpStatus.CONFLICT, "Tuvo varios pedidos sin pagar en las últimas 24 horas.");
	}
}
