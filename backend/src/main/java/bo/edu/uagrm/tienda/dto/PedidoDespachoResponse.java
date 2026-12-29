package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.MedioPago;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.Usuario;

// La ficha de un pedido para el personal (HU-17 RF-4): lo de la página del Cliente, más la cuenta que lo pidió y quién
// lo entregó (nombre y apellido; nulo si todavía no se entregó). En una venta del mostrador (HU-23 RF-16), también el
// medio de pago, quién vendió y la anulación; la cuenta es nula en el consumidor final y no hay datos de retiro.
// Con el pago devuelto, cuándo, quién, cómo, el comprobante y la nota (HU-25 RF-7).
// devoluciones: las de productos (HU-26 RF-11); devolverHasta: el último día en que se aceptan, nulo si no está
// entregado; devolvible: si hoy se aceptan. listo y listoPor: quién lo marcó listo para retirar; intentosDeCodigo: los
// que quedan; motivoSinCodigo: por qué se entregó sin él. El código de retiro no va nunca acá (HU-28 RF-3).
// envio: nulo si se retira en la tienda (HU-31 RF-7)
public record PedidoDespachoResponse(Long idPedido, EstadoPedido estado, List<LineaPedidoResponse> lineas,
		BigDecimal total, String nombreRetira, String telefonoRetira, String nota, LocalDateTime confirmado,
		LocalDateTime pagado, LocalDateTime entregado, String entregadoPor, String clienteNombre,
		String clienteCorreo, Canal canal, MedioPago medioPago, String vendidoPor, LocalDateTime anulado,
		String anuladoPor, String motivoAnulacion, LocalDateTime devuelto, String devueltoPor,
		MedioDevolucion medioDevolucion, String comprobanteDevolucion, String notaDevolucion,
		List<DevolucionDespachoResponse> devoluciones, LocalDate devolverHasta, boolean devolvible,
		LocalDateTime listo, String listoPor, int intentosDeCodigo, String motivoSinCodigo,
		EnvioResponse envio) {

	// Lee las líneas, el cliente y quien entregó: dentro de la transacción
	public static PedidoDespachoResponse from(Pedido pedido, LocalDate hoy) {
		Usuario cliente = pedido.getUsuario();
		Usuario entrego = pedido.getEntregadoPor();
		return new PedidoDespachoResponse(pedido.getIdPedido(), pedido.getEstado(),
				pedido.getLineas().stream().map(LineaPedidoResponse::from).toList(), pedido.getTotal(),
				pedido.getNombreRetira(), pedido.getTelefonoRetira(), pedido.getNota(), pedido.getConfirmado(),
				pedido.getPagado(), pedido.getEntregado(), entrego == null ? null : nombreCompleto(entrego),
				cliente == null ? null : nombreCompleto(cliente), cliente == null ? null : cliente.getCorreo(),
				pedido.getCanal(), pedido.getMedioPago(),
				pedido.getVendidoPor() == null ? null : nombreCompleto(pedido.getVendidoPor()), pedido.getAnulado(),
				pedido.getAnuladoPor() == null ? null : nombreCompleto(pedido.getAnuladoPor()),
				pedido.getMotivoAnulacion(), pedido.getDevuelto(),
				pedido.getDevueltoPor() == null ? null : nombreCompleto(pedido.getDevueltoPor()),
				pedido.getMedioDevolucion(), pedido.getComprobanteDevolucion(), pedido.getNotaDevolucion(),
				pedido.getDevoluciones().stream().map(DevolucionDespachoResponse::from).toList(), pedido.devolverHasta(),
				pedido.admiteDevolucion(hoy), pedido.getListo(),
				pedido.getListoPor() == null ? null : nombreCompleto(pedido.getListoPor()), pedido.intentosDeCodigo(),
				pedido.getMotivoSinCodigo(), EnvioResponse.from(pedido));
	}

	private static String nombreCompleto(Usuario usuario) {
		return usuario.getNombre() + " " + usuario.getApellido();
	}
}
