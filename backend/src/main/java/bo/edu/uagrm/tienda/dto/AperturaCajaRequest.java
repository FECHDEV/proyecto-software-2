package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

// Abrir la caja propia (HU-27 RF-1). De quién es sale del token
@JsonIgnoreProperties(ignoreUnknown = true)
public record AperturaCajaRequest(

		@NotNull(message = "es obligatorio")
		@DecimalMin(value = "0", message = "no puede ser negativo")
		@DecimalMax(value = "999999.99", message = "admite hasta 999 999,99")
		@Digits(integer = 6, fraction = 2, message = "admite hasta dos decimales")
		BigDecimal montoInicial) {
}
