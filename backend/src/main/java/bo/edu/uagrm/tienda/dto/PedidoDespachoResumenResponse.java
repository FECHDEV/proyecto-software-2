package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.TipoEnvio;

// Un pedido en la lista del personal (HU-17 RF-1); el detalle está en su ficha. cantidadProductos son las líneas, como en
// «Mis pedidos». canal: TIENDA en una venta del mostrador, que no tiene a quien retira (HU-23 RF-16).
// envio: nulo si se retira; enviado: si ya salió (HU-31 RF-7, RF-10)
public record PedidoDespachoResumenResponse(Long idPedido, EstadoPedido estado, LocalDateTime confirmado,
		LocalDateTime pagado, String nombreRetira, int cantidadProductos, BigDecimal total, Canal canal,
		TipoEnvio envio, boolean enviado) {
}
