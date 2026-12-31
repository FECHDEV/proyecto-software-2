package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.Size;

// HU-35 RF-14: vacía, quita la respuesta
@JsonIgnoreProperties(ignoreUnknown = true)
public record RespuestaOpinionRequest(
		@Size(max = 500, message = "admite hasta 500 caracteres") String respuesta) {

	public RespuestaOpinionRequest {
		respuesta = Textos.limpio(respuesta);
	}
}
