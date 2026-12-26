package bo.edu.uagrm.tienda.dto;

import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.Pedido;

// Lo que el Cliente ve de la devolución de su pago (HU-25 RF-9): la nota y quién la registró son del personal
public record DevolucionResponse(LocalDateTime fecha, MedioDevolucion medio, String comprobante) {

	// Nulo si el pago no se devolvió
	public static DevolucionResponse from(Pedido pedido) {
		return pedido.getEstado() != EstadoPedido.PAGO_DEVUELTO ? null
				: new DevolucionResponse(pedido.getDevuelto(), pedido.getMedioDevolucion(),
						pedido.getComprobanteDevolucion());
	}
}
