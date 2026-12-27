package bo.edu.uagrm.tienda.exception;

import java.util.Map;

import org.springframework.http.HttpStatus;

// El código de retiro no es el del pedido (HU-28 RF-10). No deshace la transacción: el intento ya se contó
public class CodigoNoCoincideException extends ErrorNegocioException {

	private final int intentosDeCodigo;

	public CodigoNoCoincideException(int intentosDeCodigo) {
		super("CODIGO_NO_COINCIDE", HttpStatus.CONFLICT, "El código no coincide con el del pedido.");
		this.intentosDeCodigo = intentosDeCodigo;
	}

	// Los que quedan
	@Override
	public Map<String, Object> propiedades() {
		return Map.of("intentosDeCodigo", intentosDeCodigo);
	}
}
