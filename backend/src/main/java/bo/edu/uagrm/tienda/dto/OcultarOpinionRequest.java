package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.NotNull;

// HU-35 RF-13
@JsonIgnoreProperties(ignoreUnknown = true)
public record OcultarOpinionRequest(@NotNull(message = "es obligatorio") Boolean oculta) {
}
