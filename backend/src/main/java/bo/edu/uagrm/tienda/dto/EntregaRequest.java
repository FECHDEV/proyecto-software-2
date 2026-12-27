package bo.edu.uagrm.tienda.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// La entrega de un pedido (HU-28 RF-9, RF-12, RF-13): el código de retiro, sin sus espacios, o el motivo de entregar sin
// él; que venga uno solo lo revisa DespachoService. Una venta del mostrador va sin ninguno. Quien entrega sale del token
@JsonIgnoreProperties(ignoreUnknown = true)
public record EntregaRequest(

		@Pattern(regexp = "[0-9]{6}", message = "son 6 números")
		String codigo,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String motivoSinCodigo) {

	public EntregaRequest {
		codigo = codigo == null || codigo.isBlank() ? null : codigo.replaceAll("\\s", "");
		motivoSinCodigo = motivoSinCodigo == null || motivoSinCodigo.isBlank() ? null : motivoSinCodigo.strip();
	}
}
