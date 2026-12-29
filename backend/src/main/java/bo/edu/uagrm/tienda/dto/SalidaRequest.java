package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// La salida de un pedido con envío (HU-31 RF-9, RF-14): quién lo lleva. Con delivery el teléfono es obligatorio; por
// trufi, el lugar de llegada: lo revisa DespachoService, que conoce el tipo
@JsonIgnoreProperties(ignoreUnknown = true)
public record SalidaRequest(

		@NotBlank(message = "es obligatorio")
		@Size(max = 80, message = "admite hasta 80 caracteres")
		String transporte,

		@Size(max = 20, message = "admite hasta 20 caracteres")
		String telefono,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String lugar) {

	public SalidaRequest {
		transporte = textoONulo(transporte);
		telefono = textoONulo(telefono);
		lugar = textoONulo(lugar);
	}

	private static String textoONulo(String texto) {
		return texto == null || texto.isBlank() ? null : texto.strip();
	}
}
