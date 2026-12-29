package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;

// Lo que la confirmación necesita para ofrecer el envío (HU-31 RF-1, RF-4, RF-6). minimoTrufi: nulo si no hay;
// ultimaDireccion y ultimaLocalidad: las del último envío del Cliente, nulas si no hizo ninguno
public record OpcionesDeEnvioResponse(String ciudad, BigDecimal minimoTrufi, String ultimaDireccion,
		String ultimaLocalidad) {
}
