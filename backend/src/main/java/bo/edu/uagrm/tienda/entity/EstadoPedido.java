package bo.edu.uagrm.tienda.entity;

// Dónde está un pedido: espera el pago hasta que se paga, se cancela o vence (HU-12). Un pago que llega con el pedido
// vencido o cancelado lo revive como pagado, o lo deja para devolver si ya no alcanza el stock (HU-13 RF-9). Pagado, el
// personal lo entrega (HU-17). Una venta del mostrador en efectivo se anula el mismo día (HU-23 RF-19)
// LISTO: preparado y avisado al Cliente, un paso opcional entre pagado y entregado (HU-28)
// PAGO_DEVUELTO: el Administrador registró la devolución de un «Pago a devolver» (HU-25)
public enum EstadoPedido {
	PENDIENTE_PAGO, PAGADO, LISTO, CANCELADO, VENCIDO, PAGO_A_DEVOLVER, ENTREGADO, ANULADO, PAGO_DEVUELTO, DEVUELTO
}
