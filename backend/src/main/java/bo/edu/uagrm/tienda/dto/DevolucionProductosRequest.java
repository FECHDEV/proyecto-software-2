package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import bo.edu.uagrm.tienda.dto.validacion.CantidadDeCarrito;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Registrar productos devueltos (HU-26 RF-2, RF-3). devolucionesVistas: cuántas tenía el pedido al abrir la ficha; si ya
// hay otra, se rechaza, porque devolver «1 de 3» dos veces es válido y un doble envío no se notaría (RF-8). Los textos,
// sin los espacios de alrededor. El importe lo calcula el servidor; lo que depende del pedido lo revisa DespachoService
@JsonIgnoreProperties(ignoreUnknown = true)
public record DevolucionProductosRequest(

		@NotNull(message = "es obligatorio")
		Integer devolucionesVistas,

		@NotEmpty(message = "lleva al menos un producto")
		@Size(max = 50, message = "admite hasta 50 productos")
		List<@Valid @NotNull(message = "es obligatoria") Linea> lineas,

		@NotBlank(message = "es obligatorio")
		@Size(max = 200, message = "admite hasta 200 caracteres")
		String motivo,

		@NotNull(message = "es obligatorio")
		MedioDevolucion medio,

		@Size(max = 60, message = "admite hasta 60 caracteres")
		String comprobante,

		// Solo en efectivo: de qué caja salió; nula, de ninguna (HU-27 RF-6)
		Long idCaja) {

	public DevolucionProductosRequest {
		motivo = motivo == null ? null : motivo.strip();
		comprobante = comprobante == null || comprobante.isBlank() ? null : comprobante.strip();
	}

	// vuelveALaVenta: falso si está dañado; sin decirlo no se registra
	public record Linea(

			@NotNull(message = "es obligatorio")
			Long idProducto,

			@CantidadDeCarrito
			BigDecimal cantidad,

			@NotNull(message = "es obligatorio")
			Boolean vuelveALaVenta) {
	}
}
