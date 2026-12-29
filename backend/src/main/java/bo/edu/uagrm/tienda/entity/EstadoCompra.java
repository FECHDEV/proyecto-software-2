package bo.edu.uagrm.tienda.entity;

// Cómo está una compra a un proveedor (HU-32). «Vencida» no es un estado: es una «Por pagar» que pasó su fecha límite
public enum EstadoCompra {
	POR_PAGAR, PAGADA, ANULADA
}
