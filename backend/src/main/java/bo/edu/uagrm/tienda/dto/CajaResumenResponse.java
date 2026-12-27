package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Caja;

// Una fila de la lista de cajas (HU-27 RF-14). Lo contado y la diferencia, nulos mientras está abierta
public record CajaResumenResponse(Long idCaja, String cajero, LocalDateTime abierta, LocalDateTime cerrada,
		BigDecimal contado, BigDecimal diferencia, boolean sirveHoy) {

	public static CajaResumenResponse from(Caja caja, LocalDate hoy) {
		return new CajaResumenResponse(caja.getIdCaja(), CajaResponse.nombre(caja.getUsuario()), caja.getAbierta(),
				caja.getCerrada(), caja.getContado(), caja.diferencia(), caja.sirveEl(hoy));
	}
}
