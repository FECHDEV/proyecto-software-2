package bo.edu.uagrm.tienda.config;

import java.math.BigDecimal;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

// El envío a domicilio (HU-31), de TIENDA_ENVIO_CIUDAD y TIENDA_ENVIO_MINIMO_TRUFI: la ciudad donde lleva un delivery y
// la compra mínima para el envío por trufi, nula si no hay
@Validated
@ConfigurationProperties("tienda.envio")
public record EnvioProperties(

		@Size(max = 80, message = "TIENDA_ENVIO_CIUDAD admite hasta 80 caracteres")
		String ciudad,

		@PositiveOrZero(message = "TIENDA_ENVIO_MINIMO_TRUFI no puede ser negativa")
		BigDecimal minimoTrufi) {

	public EnvioProperties {
		ciudad = ciudad == null || ciudad.isBlank() ? "Montero" : ciudad.strip();
	}
}
