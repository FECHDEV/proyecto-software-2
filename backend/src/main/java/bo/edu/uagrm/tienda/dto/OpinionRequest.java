package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// HU-35 RF-2
@JsonIgnoreProperties(ignoreUnknown = true)
public record OpinionRequest(

		@NotNull(message = "son obligatorias")
		@Min(value = 1, message = "van de 1 a 5")
		@Max(value = 5, message = "van de 1 a 5")
		Integer estrellas,

		@Size(max = 500, message = "admite hasta 500 caracteres")
		String comentario) {

	public OpinionRequest {
		comentario = Textos.limpio(comentario);
	}
}
