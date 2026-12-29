package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.LineaPedido;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.TipoEnvio;

// Un pedido en «Mis pedidos» (HU-14 RF-1, RF-2): lo que se ve en la lista; el detalle está en su página.
// cantidadProductos son las líneas, no la suma de cantidades (mezclaría unidades y metros). canal: TIENDA en una venta
// del mostrador (HU-23 RF-17). nombres: los primeros productos, como se llamaban al confirmar; idProducto e imagen, la
// foto del primero, nula si no tiene (RF-14). envio: nulo si se retira; enviado: si ya salió (HU-31 RF-7, RF-10)
public record PedidoResumenResponse(Long idPedido, EstadoPedido estado, LocalDateTime confirmado, int cantidadProductos,
		List<String> nombres, Long idProducto, String imagen, BigDecimal total, long segundosParaPagar, Canal canal,
		TipoEnvio envio, boolean enviado) {

	private static final int NOMBRES = 2;

	// Lo que lee la consulta de la lista, sin cargar el pedido, y sus líneas en orden
	public static PedidoResumenResponse de(Long idPedido, EstadoPedido estado, LocalDateTime confirmado,
			List<LineaPedido> lineas, BigDecimal total, LocalDateTime vence, Canal canal, TipoEnvio envio,
			boolean enviado, LocalDateTime ahora) {
		Producto primero = lineas.getFirst().getProducto();
		return new PedidoResumenResponse(idPedido, estado, confirmado, lineas.size(),
				lineas.stream().limit(NOMBRES).map(LineaPedido::getNombre).toList(), primero.getIdProducto(),
				primero.getImagenes().isEmpty() ? null : primero.getImagenes().getFirst(), total,
				segundosParaPagar(estado, vence, ahora), canal, envio, enviado);
	}

	// Lee las líneas: dentro de la transacción
	public static PedidoResumenResponse from(Pedido pedido, LocalDateTime ahora) {
		return de(pedido.getIdPedido(), pedido.getEstado(), pedido.getConfirmado(), pedido.getLineas(), pedido.getTotal(),
				pedido.getVence(), pedido.getCanal(), pedido.getEnvio(), pedido.getTransporte() != null, ahora);
	}

	// 0 si ya no espera el pago o si ya pasó la hora. Redondeado hacia arriba: con medio segundo por delante dice 1, así
	// un 0 en un pedido pendiente siempre significa que la hora pasó y espera la consulta de su cobro (HU-13 RF-7)
	private static long segundosParaPagar(EstadoPedido estado, LocalDateTime vence, LocalDateTime ahora) {
		if (estado != EstadoPedido.PENDIENTE_PAGO) {
			return 0;
		}
		long milisegundos = Duration.between(ahora, vence).toMillis();
		return milisegundos <= 0 ? 0 : Math.ceilDiv(milisegundos, 1000);
	}
}
