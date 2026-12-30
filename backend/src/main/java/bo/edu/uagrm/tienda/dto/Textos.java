package bo.edu.uagrm.tienda.dto;

// Un texto opcional como se guarda: sin los espacios de alrededor, y nulo si no dice nada
final class Textos {

	private Textos() {
	}

	static String limpio(String texto) {
		return texto == null || texto.isBlank() ? null : texto.strip();
	}
}
