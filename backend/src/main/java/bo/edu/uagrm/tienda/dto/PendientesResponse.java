package bo.edu.uagrm.tienda.dto;

// El trabajo pendiente del panel (HU-09 RF-26). Lo que no le toca a quien pregunta viene nulo
public record PendientesResponse(Long pedidosPorEntregar, Long pagosADevolver, Long productosConStockBajo,
		Long comprasVencidas, Long opinionesPorResponder) {
}
