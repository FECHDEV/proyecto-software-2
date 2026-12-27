package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Cerrar una caja con lo contado (HU-27 RF-10). La nota, sin los espacios de alrededor y nula si queda vacía; que una
// diferencia la lleve lo revisa CajaService (RF-11)
@JsonIgnoreProperties(ignoreUnknown = true)
public record CierreCajaRequest(

		@NotNull(message = "es obligatorio")
		@DecimalMin(value = "0", message = "no puede ser negativo")
		@DecimalMax(value = "999999.99", message = "admite hasta 999 999,99")
		@Digits(integer = 6, fraction = 2, message = "admite hasta dos decimales")
		BigDecimal contado,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String nota) {

	public CierreCajaRequest {
		nota = nota == null || nota.isBlank() ? null : nota.strip();
	}
}
