package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import bo.edu.uagrm.tienda.entity.TipoMovimientoCaja;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Un retiro o un ingreso (HU-27 RF-5). Que el tipo sea uno de los dos lo revisa CajaService
@JsonIgnoreProperties(ignoreUnknown = true)
public record MovimientoCajaRequest(

		@NotNull(message = "es obligatorio")
		TipoMovimientoCaja tipo,

		@NotNull(message = "es obligatorio")
		@DecimalMin(value = "0.01", message = "tiene que ser mayor que cero")
		@DecimalMax(value = "999999.99", message = "admite hasta 999 999,99")
		@Digits(integer = 6, fraction = 2, message = "admite hasta dos decimales")
		BigDecimal monto,

		@NotBlank(message = "es obligatorio")
		@Size(max = 200, message = "admite hasta 200 caracteres")
		String motivo) {

	public MovimientoCajaRequest {
		motivo = motivo == null ? null : motivo.strip();
	}
}
