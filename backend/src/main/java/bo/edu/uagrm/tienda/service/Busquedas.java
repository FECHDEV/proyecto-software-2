package bo.edu.uagrm.tienda.service;

import java.util.Locale;
import java.util.function.Function;
import java.util.function.UnaryOperator;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

// Lo que comparten las búsquedas por texto y los listados paginados de la gestión: el texto como patrón LIKE, con
// sus comodines escapados, y la página pedida dentro de los límites
final class Busquedas {

	static final int TAMANO_POR_DEFECTO = 20;
	static final int TAMANO_MAXIMO = 100;

	private Busquedas() {
	}

	// En minúsculas y sin los espacios de alrededor; null si no hay texto (no filtra)
	static String patron(String texto) {
		return patron(texto, valor -> valor.strip().toLowerCase(Locale.ROOT));
	}

	// Con la normalización de quien busca (los pedidos, por ejemplo, también quitan las tildes). Los repositorios usan
	// ESCAPE '!': '!' primero, para no volver a escapar los que agregan las otras dos sustituciones
	static String patron(String texto, UnaryOperator<String> normalizar) {
		if (texto == null || texto.isBlank()) {
			return null;
		}
		String literal = normalizar.apply(texto).replace("!", "!!").replace("%", "!%").replace("_", "!_");
		return "%" + literal + "%";
	}

	// Igual que el Pageable de Spring Data: una página negativa es la primera y un tamaño inválido, el por defecto. Una
	// página gigante, la última posible: más allá, el desplazamiento no entra en un int y la consulta fallaba (revisión
	// total, como en el catálogo)
	static PageRequest pagina(int pagina, int tamano, Sort orden) {
		int tamanoValido = tamano < 1 ? TAMANO_POR_DEFECTO : Math.min(tamano, TAMANO_MAXIMO);
		return PageRequest.of(paginaValida(pagina, tamanoValido), tamanoValido, orden);
	}

	// Los listados de tamaño fijo: negativa, la primera; después de la última, la última
	static <T> Page<T> hastaLaUltima(int pagina, int tamano, Function<PageRequest, Page<T>> consulta) {
		Page<T> pedida = consulta.apply(PageRequest.of(paginaValida(pagina, tamano), tamano));
		return pedida.isEmpty() && pedida.getTotalPages() > 0
				? consulta.apply(PageRequest.of(pedida.getTotalPages() - 1, tamano))
				: pedida;
	}

	// Entre la primera y la última cuyo desplazamiento entra en un int; también para los listados de tamaño fijo
	static int paginaValida(int pagina, int tamano) {
		return Math.clamp(pagina, 0, Integer.MAX_VALUE / tamano - 1);
	}
}
