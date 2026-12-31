package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.math.RoundingMode;

import bo.edu.uagrm.tienda.repository.OpinionRepository.Resumen;

// El promedio, con un decimal, y cuántas hay (HU-35 RF-7)
public record ResumenOpinionesResponse(BigDecimal promedio, long cantidad) {

	// null si no hay ninguna (RF-10)
	public static ResumenOpinionesResponse from(Resumen resumen) {
		return resumen.cantidad() == 0 ? null
				: new ResumenOpinionesResponse(
						BigDecimal.valueOf(resumen.promedio()).setScale(1, RoundingMode.HALF_UP), resumen.cantidad());
	}
}
