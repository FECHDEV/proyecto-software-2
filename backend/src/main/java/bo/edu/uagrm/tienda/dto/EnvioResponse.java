package bo.edu.uagrm.tienda.dto;

import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.TipoEnvio;

// El envío de un pedido (HU-31 RF-7, RF-12); nulo si se retira. destino: la dirección o, por trufi, la localidad.
// transporte: el delivery o la empresa de trufis, nulo mientras no salió. lugar: dónde llega, solo por trufi
public record EnvioResponse(TipoEnvio tipo, String destino, String transporte, String telefono, String lugar) {

	public static EnvioResponse from(Pedido pedido) {
		return pedido.getEnvio() == null ? null
				: new EnvioResponse(pedido.getEnvio(), pedido.getDestino(), pedido.getTransporte(),
						pedido.getTransporteTelefono(), pedido.getLugarDeLlegada());
	}
}
