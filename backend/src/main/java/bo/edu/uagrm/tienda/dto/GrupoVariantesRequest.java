package bo.edu.uagrm.tienda.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Un grupo entero (HU-34 RF-1): el orden de la lista es el que ve el cliente (RF-3). Lo que depende de los productos lo
// revisa VariantesService
@JsonIgnoreProperties(ignoreUnknown = true)
public record GrupoVariantesRequest(

		@NotBlank(message = "es obligatorio")
		@Size(max = 120, message = "admite hasta 120 caracteres")
		String nombre,

		@NotBlank(message = "es obligatorio")
		@Size(max = 40, message = "admite hasta 40 caracteres")
		String dato,

		@NotEmpty(message = "llevan al menos un producto")
		@Size(max = MAXIMO, message = "admiten hasta 30 productos")
		List<@Valid @NotNull(message = "es obligatoria") Variante> variantes) {

	public static final int MAXIMO = 30;

	public GrupoVariantesRequest {
		nombre = Textos.limpio(nombre);
		dato = Textos.limpio(dato);
	}

	public record Variante(

			@NotNull(message = "es obligatorio")
			Long idProducto,

			@NotBlank(message = "es obligatorio")
			@Size(max = 40, message = "admite hasta 40 caracteres")
			String valor) {

		public Variante {
			valor = Textos.limpio(valor);
		}
	}
}
