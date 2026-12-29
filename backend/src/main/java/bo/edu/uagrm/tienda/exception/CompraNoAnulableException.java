package bo.edu.uagrm.tienda.exception;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;

// Los productos que impiden anular una compra, todos (HU-32 RF-19)
public class CompraNoAnulableException extends ErrorNegocioException {

	private final List<Impedimento> lineas;

	public CompraNoAnulableException(List<Impedimento> lineas) {
		super("COMPRA_NO_ANULABLE", HttpStatus.CONFLICT, "Esta compra no se puede anular: ya no está todo lo que entró.");
		this.lineas = List.copyOf(lineas);
	}

	@Override
	public Map<String, Object> propiedades() {
		return Map.of("lineas", lineas);
	}

	// disponible: lo que queda del producto. otraUnidad: ahora se vende en otra, y no se puede comparar
	public record Impedimento(Long idProducto, String nombre, BigDecimal disponible, boolean otraUnidad) {
	}
}
