package bo.edu.uagrm.tienda.dto;

import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Caja;

// Una caja de la que puede salir el dinero de una anulación o una devolución (HU-27 RF-6)
public record CajaAbiertaResponse(Long idCaja, String cajero, LocalDateTime abierta) {

	public static CajaAbiertaResponse from(Caja caja) {
		return new CajaAbiertaResponse(caja.getIdCaja(), CajaResponse.nombre(caja.getUsuario()), caja.getAbierta());
	}
}
