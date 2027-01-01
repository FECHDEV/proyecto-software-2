// El trabajo pendiente del panel (HU-09 RF-26); null es lo que no le toca a ese rol
export interface Pendientes {
	pedidosPorEntregar: number | null;
	pagosADevolver: number | null;
	productosConStockBajo: number | null;
	comprasVencidas: number | null;
	opinionesPorResponder: number | null;
}
