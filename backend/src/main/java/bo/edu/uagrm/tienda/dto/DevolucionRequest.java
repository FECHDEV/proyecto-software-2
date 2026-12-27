package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Registrar la devolución de un «Pago a devolver» (HU-25 RF-2, RF-3). Los textos, sin los espacios de alrededor y nulos
// si quedan vacíos. Que una transferencia lleve comprobante lo revisa DespachoService. Quien la registra sale del token
@JsonIgnoreProperties(ignoreUnknown = true)
public record DevolucionRequest(

		@NotNull(message = "es obligatorio")
		MedioDevolucion medio,

		@Size(max = 60, message = "admite hasta 60 caracteres")
		String comprobante,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String nota,

		// Solo en efectivo: de qué caja salió; nula, de ninguna (HU-27 RF-6)
		Long idCaja) {

	public DevolucionRequest {
		comprobante = limpio(comprobante);
		nota = limpio(nota);
	}

	private static String limpio(String texto) {
		return texto == null || texto.isBlank() ? null : texto.strip();
	}
}
