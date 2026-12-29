package bo.edu.uagrm.tienda.service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;

import bo.edu.uagrm.tienda.entity.Producto;

// Lo que se escribe para buscar un producto (HU-09 RF-18 a RF-20): cada palabra tiene que estar, en cualquier orden, en
// singular o plural, o reemplazada por una equivalente
final class TextoBuscado {

	private static final int LARGO_MINIMO = 3;
	// Las que unen, sin tildes. No cuentan, salvo que no haya otras
	private static final Set<String> DE_ENLACE = Set.of("de", "del", "para", "con", "y", "el", "la", "los", "las", "un",
			"una", "unos", "unas");
	// HU-09 → «Palabras equivalentes», en singular
	private static final List<List<List<String>>> EQUIVALENTES = List.of(
			grupo("destornillador", "desarmador", "desatornillador"),
			grupo("wincha", "huincha", "flexómetro", "cinta métrica"),
			grupo("comba", "maza", "mazo"),
			grupo("alicate", "pinza", "tenaza"),
			grupo("serrucho", "sierra"),
			grupo("llave inglesa", "llave francesa", "llave ajustable", "llave crescent"),
			grupo("llave combinada", "llave mixta"),
			grupo("llave stillson", "llave de tubo", "llave para caño"),
			grupo("taladro", "perforadora"),
			grupo("amoladora", "moladora", "esmeril"),
			grupo("generador", "grupo electrógeno", "motor de luz"),
			grupo("recogedor", "pala de basura"),
			grupo("destapador", "sopapa", "chupón"),
			grupo("maceta", "macetero"),
			grupo("almaciguera", "semillero", "almácigo"),
			grupo("aspersor", "rociador"),
			grupo("regadera", "regador"),
			grupo("foco", "bombilla", "bombillo"),
			grupo("grifo", "canilla"),
			grupo("brocha", "pincel"));

	// Lo escrito, que vale también como parte de una palabra, y las frases equivalentes, que tienen que estar enteras
	private record Termino(List<String> escrito, List<List<String>> equivalentes) {
	}

	private final List<Termino> terminos;

	private TextoBuscado(List<Termino> terminos) {
		this.terminos = terminos;
	}

	static TextoBuscado de(String texto) {
		List<String> palabras = palabras(texto);
		List<Termino> terminos = new ArrayList<>();
		for (int i = 0; i < palabras.size();) {
			List<List<String>> equivalentes = List.of();
			int largo = 1;
			for (List<List<String>> grupo : EQUIVALENTES) {
				for (List<String> frase : grupo) {
					if (frase.size() >= largo && estaEn(palabras, i, frase)) {
						equivalentes = grupo;
						largo = frase.size();
					}
				}
			}
			terminos.add(new Termino(palabras.subList(i, i + largo), equivalentes));
			i += largo;
		}
		return new TextoBuscado(terminos.stream().distinct().toList());
	}

	// Sin palabras no se busca nada
	boolean vacio() {
		return terminos.isEmpty();
	}

	// texto, ya normalizado con Producto.textoDeBusqueda
	boolean coincide(String texto) {
		List<String> palabras = sinEnlaces(Arrays.asList(texto.split("[^\\p{L}\\p{N}]+")));
		return terminos.stream().allMatch(termino -> termino.escrito().stream()
				.allMatch(escrita -> texto.contains(escrita) || !Collections.disjoint(formas(escrita), palabras))
				|| termino.equivalentes().stream().anyMatch(frase -> IntStream.range(0, palabras.size())
						.anyMatch(desde -> estaEn(palabras, desde, frase))));
	}

	// Si las palabras, desde ahí, son las de la frase, en singular o en plural
	private static boolean estaEn(List<String> palabras, int desde, List<String> frase) {
		return desde + frase.size() <= palabras.size() && IntStream.range(0, frase.size())
				.allMatch(i -> formas(palabras.get(desde + i)).contains(frase.get(i)));
	}

	// La palabra y su singular. Al revés alcanza con la palabra, que está adentro de su plural, salvo «luz» y «luces»
	private static Set<String> formas(String palabra) {
		Set<String> formas = new HashSet<>();
		formas.add(palabra);
		int largo = palabra.length();
		if (palabra.endsWith("ces") && largo - 2 >= LARGO_MINIMO) {
			formas.add(palabra.substring(0, largo - 3) + "z");
		}
		if (palabra.endsWith("es") && largo - 2 >= LARGO_MINIMO) {
			formas.add(palabra.substring(0, largo - 2));
		}
		if (palabra.endsWith("s") && largo - 1 >= LARGO_MINIMO) {
			formas.add(palabra.substring(0, largo - 1));
		}
		if (palabra.endsWith("z") && largo >= LARGO_MINIMO) {
			formas.add(palabra.substring(0, largo - 1) + "ces");
		}
		return formas;
	}

	// Separa también el espacio que no se parte, que llega al pegar texto de una página
	private static List<String> palabras(String texto) {
		List<String> todas = Arrays.stream(Producto.textoDeBusqueda(texto).split("[\\s\\p{Z},;]+"))
				.filter(palabra -> !palabra.isEmpty()).toList();
		List<String> sinEnlaces = sinEnlaces(todas);
		return sinEnlaces.isEmpty() ? todas : sinEnlaces;
	}

	private static List<String> sinEnlaces(List<String> palabras) {
		return palabras.stream().filter(palabra -> !DE_ENLACE.contains(palabra)).toList();
	}

	private static List<List<String>> grupo(String... frases) {
		return Arrays.stream(frases).map(TextoBuscado::palabras).toList();
	}
}
