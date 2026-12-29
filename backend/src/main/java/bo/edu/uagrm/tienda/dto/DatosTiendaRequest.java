package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// Los datos de la tienda (HU-33 RF-1, RF-2): los tres opcionales, y vacío es quitarlo
@JsonIgnoreProperties(ignoreUnknown = true)
public record DatosTiendaRequest(

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String direccion,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String horario,

		@Pattern(regexp = "[67][0-9]{7}", message = "tiene que ser un celular de Bolivia, de 8 dígitos")
		String whatsapp) {

	public DatosTiendaRequest {
		direccion = limpio(direccion);
		horario = limpio(horario);
		// Como se escribe un número: «+591 700-12345», también con el espacio duro que trae una página copiada
		whatsapp = whatsapp == null ? null
				: limpio(whatsapp.replaceAll("(?U)[\\s().+-]", "").replaceFirst("^591(?=[0-9]{8}$)", ""));
	}

	private static String limpio(String texto) {
		return texto == null || texto.isBlank() ? null : texto.strip();
	}
}
