package bo.edu.uagrm.tienda.dto.reportes;

import java.math.BigDecimal;

// HU-30 RF-7: los que compraron en el período, separados en nuevos y los que ya compraban, con lo que gastó cada grupo
public record ResumenDeCompradores(long nuevos, BigDecimal importeNuevos, long recurrentes,
		BigDecimal importeRecurrentes) {
}
