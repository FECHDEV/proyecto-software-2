package bo.edu.uagrm.tienda.dto.reportes;

import java.util.Arrays;

// HU-30 RF-6, RF-8: nuevo es quien hizo en el período la primera compra de su vida; recurrente, quien ya compraba
public enum GrupoDeCompradores {
	NUEVOS, RECURRENTES;

	// Vacío o uno que no existe, null: todos, como Canal.deTexto
	public static GrupoDeCompradores deTexto(String texto) {
		return Arrays.stream(values()).filter(valor -> valor.name().equals(texto)).findFirst().orElse(null);
	}
}
