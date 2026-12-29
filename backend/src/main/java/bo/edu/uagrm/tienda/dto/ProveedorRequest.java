package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// Alta y edición de un proveedor (HU-32 RF-1): solo el nombre es obligatorio
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProveedorRequest(

		@NotBlank(message = "es obligatorio")
		@Size(max = 120, message = "admite hasta 120 caracteres")
		String nombre,

		@Size(max = 80, message = "admite hasta 80 caracteres")
		String contacto,

		@Size(max = 20, message = "admite hasta 20 caracteres")
		String telefono,

		@Pattern(regexp = "[0-9]{1,15}", message = "admite solo números, hasta 15")
		String nit,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String nota) {

	public ProveedorRequest {
		nombre = limpio(nombre);
		contacto = limpio(contacto);
		telefono = limpio(telefono);
		nit = limpio(nit);
		nota = limpio(nota);
	}

	private static String limpio(String texto) {
		return texto == null || texto.isBlank() ? null : texto.strip();
	}
}
