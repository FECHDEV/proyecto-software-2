package bo.edu.uagrm.tienda.entity;

// Lo que mueve el efectivo de una caja (HU-27 RF-8). El monto siempre es positivo: el signo lo da el tipo
public enum TipoMovimientoCaja {
	VENTA(true),
	INGRESO(true),
	RETIRO(false),
	ANULACION(false),
	DEVOLUCION(false),
	// Lo pagado a un proveedor y lo que vuelve al anular esa compra (HU-32 RF-15, RF-21)
	COMPRA(false),
	REINTEGRO(true);

	private final boolean suma;

	TipoMovimientoCaja(boolean suma) {
		this.suma = suma;
	}

	public boolean suma() {
		return suma;
	}

	// Lo que anota a mano el dueño de la caja; lo demás lo anotan las ventas, las devoluciones y las compras (RF-5)
	public boolean esManual() {
		return this == INGRESO || this == RETIRO;
	}
}
