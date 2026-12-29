package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// El pago entero de una compra «Por pagar» (HU-32 RF-13 a RF-15)
@JsonIgnoreProperties(ignoreUnknown = true)
public record PagoCompraRequest(

		@NotNull(message = "es obligatorio")
		MedioDevolucion medio,

		@Size(max = 60, message = "admite hasta 60 caracteres")
		String comprobante,

		// Solo en efectivo: de qué caja salió; nula, de ninguna
		Long idCaja) {

	public PagoCompraRequest {
		comprobante = comprobante == null || comprobante.isBlank() ? null : comprobante.strip();
	}
}
