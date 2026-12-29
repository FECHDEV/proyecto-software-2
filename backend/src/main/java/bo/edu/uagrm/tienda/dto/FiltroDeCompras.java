package bo.edu.uagrm.tienda.dto;

import bo.edu.uagrm.tienda.entity.EstadoCompra;

// El filtro por estado de la lista de compras (HU-32 RF-23): las vencidas también están por pagar
public enum FiltroDeCompras {
	POR_PAGAR(EstadoCompra.POR_PAGAR), VENCIDAS(EstadoCompra.POR_PAGAR), PAGADAS(EstadoCompra.PAGADA),
	ANULADAS(EstadoCompra.ANULADA);

	private final EstadoCompra estado;

	FiltroDeCompras(EstadoCompra estado) {
		this.estado = estado;
	}

	public EstadoCompra estado() {
		return estado;
	}
}
