package bo.edu.uagrm.tienda.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import bo.edu.uagrm.tienda.repository.ProductoRepository.Candidato;

// Una sola tarjeta por grupo de variantes (HU-34 RF-8 a RF-10; decisiones.md → Variantes)
final class TarjetasPorGrupo {

	// RF-9: la disponible más barata; si todas están agotadas, la más barata
	private static final Comparator<Candidato> REPRESENTANTE = Comparator
			.comparing((Candidato candidato) -> !candidato.disponible()).thenComparing(Candidato::precio)
			.thenComparing(Candidato::idProducto);

	private TarjetasPorGrupo() {
	}

	// cuantas: los productos de los que habla la tarjeta; con 1 es la de ese producto. desde: no todos cuestan lo mismo.
	// categorias: las de sus variantes disponibles, que pueden ser distintas
	record Tarjeta(Candidato producto, int cuantas, boolean desde, boolean destacado, Set<Long> categorias) {
	}

	// Los candidatos vienen en el orden de la lista, y cada tarjeta ocupa el lugar del producto que la representa
	static List<Tarjeta> agrupar(List<Candidato> candidatos) {
		Map<Long, List<Candidato>> porGrupo = new HashMap<>();
		for (Candidato candidato : candidatos) {
			if (candidato.idGrupo() != null) {
				porGrupo.computeIfAbsent(candidato.idGrupo(), grupo -> new ArrayList<>()).add(candidato);
			}
		}
		Map<Long, Tarjeta> deGrupo = new HashMap<>();
		porGrupo.forEach((grupo, variantes) -> deGrupo.put(grupo, tarjeta(variantes)));

		List<Tarjeta> tarjetas = new ArrayList<>();
		for (Candidato candidato : candidatos) {
			Tarjeta tarjeta = candidato.idGrupo() == null ? tarjeta(List.of(candidato)) : deGrupo.get(candidato.idGrupo());
			if (tarjeta.producto().equals(candidato)) {
				tarjetas.add(tarjeta);
			}
		}
		return tarjetas;
	}

	private static Tarjeta tarjeta(List<Candidato> variantes) {
		Candidato elegido = variantes.stream().min(REPRESENTANTE).orElseThrow();
		return new Tarjeta(elegido, variantes.size(),
				variantes.stream().anyMatch(otra -> otra.precio().compareTo(elegido.precio()) != 0),
				variantes.stream().anyMatch(Candidato::destacado),
				variantes.stream().filter(Candidato::disponible).map(Candidato::idCategoria)
						.collect(Collectors.toSet()));
	}
}
