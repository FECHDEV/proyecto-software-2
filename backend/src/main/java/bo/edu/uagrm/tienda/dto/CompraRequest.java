package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Lo que llegó de un proveedor (HU-32 RF-5, RF-7, RF-11, RF-12). A crédito, con su fecha límite opcional; al contado,
// con el medio y, según cuál, el comprobante o la caja: lo revisa CompraService. Quien la registra sale del token
@JsonIgnoreProperties(ignoreUnknown = true)
public record CompraRequest(

		@NotNull(message = "es obligatorio")
		Long idProveedor,

		@Size(max = 60, message = "admite hasta 60 caracteres")
		String factura,

		@Size(max = 200, message = "admite hasta 200 caracteres")
		String nota,

		@NotEmpty(message = "lleva al menos un producto")
		@Size(max = 100, message = "admite hasta 100 productos")
		List<@Valid @NotNull(message = "es obligatoria") Linea> lineas,

		@NotNull(message = "es obligatorio")
		Boolean credito,

		LocalDate vence,

		MedioDevolucion medio,

		@Size(max = 60, message = "admite hasta 60 caracteres")
		String comprobante,

		// Solo en efectivo: de qué caja salió; nula, de ninguna
		Long idCaja) {

	public CompraRequest {
		factura = limpio(factura);
		nota = limpio(nota);
		comprobante = limpio(comprobante);
	}

	// Los decimales según la unidad los revisa CompraService
	public record Linea(

			@NotNull(message = "es obligatorio")
			Long idProducto,

			@NotNull(message = "es obligatoria")
			@DecimalMin(value = "0", inclusive = false, message = "tiene que ser mayor que 0")
			@DecimalMax(value = "99999.99", message = "admite hasta 99 999,99")
			@Digits(integer = 5, fraction = 2, message = "admite hasta dos decimales")
			BigDecimal cantidad,

			@NotNull(message = "es obligatorio")
			@DecimalMin(value = "0", inclusive = false, message = "tiene que ser mayor que 0")
			@DecimalMax(value = "99999.99", message = "admite hasta 99 999,99")
			@Digits(integer = 5, fraction = 2, message = "admite hasta dos decimales")
			BigDecimal costo) {
	}

	private static String limpio(String texto) {
		return texto == null || texto.isBlank() ? null : texto.strip();
	}
}
