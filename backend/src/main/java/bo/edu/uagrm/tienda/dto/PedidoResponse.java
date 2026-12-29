package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Pedido;

// La página del pedido (HU-12 RF-8). segundosParaPagar lo cuenta el servidor, así el contador de la página no depende
// del reloj ni de la zona del dispositivo; es 0 si el pedido ya no espera el pago. cobro: el QR pendiente, o nulo; pagado:
// cuándo se pagó (HU-13); entregado: cuándo se lo llevaron (HU-17 RF-10). canal: TIENDA en una venta del mostrador,
// que no tiene datos de retiro (HU-23 RF-17). devolucion: la del dinero de un «Pago a devolver», o nula (HU-25 RF-9).
// devoluciones: las de productos ya entregados (HU-26 RF-12). listo: desde cuándo se puede retirar; codigoRetiro: solo
// mientras falta entregarlo (HU-28 RF-2). envio: nulo si se retira en la tienda (HU-31 RF-7)
public record PedidoResponse(Long idPedido, EstadoPedido estado, List<LineaPedidoResponse> lineas, BigDecimal total,
		String nombreRetira, String telefonoRetira, String nota, LocalDateTime confirmado, LocalDateTime vence,
		long segundosParaPagar, RetiroResponse retiro, LocalDateTime pagado, CobroResponse cobro,
		LocalDateTime entregado, Canal canal, DevolucionResponse devolucion,
		List<DevolucionProductosResponse> devoluciones, LocalDateTime listo, String codigoRetiro,
		EnvioResponse envio) {

	// Lee las líneas: dentro de la transacción
	public static PedidoResponse from(Pedido pedido, RetiroResponse retiro, LocalDateTime ahora, CobroResponse cobro) {
		long segundos = pedido.getEstado() == EstadoPedido.PENDIENTE_PAGO
				? Math.max(0, Duration.between(ahora, pedido.getVence()).toSeconds())
				: 0;
		return new PedidoResponse(pedido.getIdPedido(), pedido.getEstado(),
				pedido.getLineas().stream().map(LineaPedidoResponse::from).toList(), pedido.getTotal(),
				pedido.getNombreRetira(), pedido.getTelefonoRetira(), pedido.getNota(), pedido.getConfirmado(),
				pedido.getVence(), segundos, retiro, pedido.getPagado(), cobro, pedido.getEntregado(), pedido.getCanal(),
				DevolucionResponse.from(pedido),
				pedido.getDevoluciones().stream().map(DevolucionProductosResponse::from).toList(), pedido.getListo(),
				pedido.admiteEntrega() ? pedido.getCodigoRetiro() : null, EnvioResponse.from(pedido));
	}
}
