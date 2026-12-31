package bo.edu.uagrm.tienda.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import bo.edu.uagrm.tienda.repository.ProductoRepository.Candidato;
import bo.edu.uagrm.tienda.service.TarjetasPorGrupo.Tarjeta;

// HU-34 RF-8 a RF-10, RF-12: una tarjeta por grupo
class TarjetasPorGrupoTest {

	private static Candidato candidato(long id, Long grupo, String precio, boolean disponible) {
		return new Candidato(id, grupo, 1L, false, disponible, new BigDecimal(precio));
	}

	@Test
	void losSueltosQuedanComoEstaban() {
		Candidato pala = candidato(1, null, "50", true);
		Candidato azada = candidato(2, null, "40", false);

		assertThat(TarjetasPorGrupo.agrupar(List.of(pala, azada))).containsExactly(new Tarjeta(pala, 1, false, false, Set.of(1L)),
				new Tarjeta(azada, 1, false, false, Set.of()));
	}

	@Test
	void ocupaElLugarDeLaDisponibleMasBarata() {
		Candidato diecisiete = candidato(3, 9L, "30", true);
		Candidato pala = candidato(4, null, "50", true);
		Candidato trece = candidato(2, 9L, "25", true);
		Candidato diezAgotada = candidato(1, 9L, "22", false);

		assertThat(TarjetasPorGrupo.agrupar(List.of(diecisiete, pala, trece, diezAgotada)))
				.containsExactly(new Tarjeta(pala, 1, false, false, Set.of(1L)), new Tarjeta(trece, 3, true, false, Set.of(1L)));
	}

	@Test
	void todasAgotadasLaMasBarata() {
		Candidato cara = candidato(1, 9L, "30", false);
		Candidato barata = candidato(2, 9L, "25", false);

		assertThat(TarjetasPorGrupo.agrupar(List.of(cara, barata))).containsExactly(new Tarjeta(barata, 2, true, false, Set.of()));
	}

	@Test
	void conElMismoPrecioNoDiceDesde() {
		Candidato roja = candidato(1, 9L, "25.00", true);
		Candidato azul = candidato(2, 9L, "25.0", true);

		assertThat(TarjetasPorGrupo.agrupar(List.of(azul, roja))).containsExactly(new Tarjeta(roja, 2, false, false, Set.of(1L)));
	}

	@Test
	void unaSolaDelGrupoEsLaDeEsaVariante() {
		Candidato trece = candidato(2, 9L, "25", true);

		assertThat(TarjetasPorGrupo.agrupar(List.of(trece))).containsExactly(new Tarjeta(trece, 1, false, false, Set.of(1L)));
	}

	@Test
	void destacadoSiAlgunaLoEsta() {
		Candidato barata = candidato(1, 9L, "22", true);
		Candidato destacada = new Candidato(2L, 9L, 2L, true, true, new BigDecimal("25"));

		assertThat(TarjetasPorGrupo.agrupar(List.of(barata, destacada)))
				.containsExactly(new Tarjeta(barata, 2, true, true, Set.of(1L, 2L)));
	}
}
