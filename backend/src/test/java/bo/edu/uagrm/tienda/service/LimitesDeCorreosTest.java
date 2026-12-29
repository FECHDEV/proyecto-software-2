package bo.edu.uagrm.tienda.service;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;

import bo.edu.uagrm.tienda.exception.CorreosDelDiaExcedidosException;

// Los topes diarios que cuidan los envíos de Gmail (decisiones.md → Notificaciones)
class LimitesDeCorreosTest {

	private static final Clock RELOJ = Clock.fixed(Instant.parse("2026-12-29T15:00:00Z"), ZoneId.of("America/La_Paz"));

	@Test
	void veinteCorreosDesdeUnaIpBloqueanElSiguienteSinFrenarAOtra() {
		LimiteCorreosPorIp limite = new LimiteCorreosPorIp(RELOJ);
		for (int i = 0; i < 20; i++) {
			limite.registrarIntento("10.0.0.1");
		}

		assertThatThrownBy(() -> limite.registrarIntento("10.0.0.1")).isInstanceOf(CorreosDelDiaExcedidosException.class);
		assertThatCode(() -> limite.registrarIntento("10.0.0.2")).doesNotThrowAnyException();
	}

	@Test
	void cincoReenviosDeUnaCuentaEnElDiaBloqueanElSexto() {
		LimiteReenviosDelDia limite = new LimiteReenviosDelDia(RELOJ);
		for (int i = 0; i < 5; i++) {
			limite.registrarIntento("ana@mail.com", LimiteReenviosVerificacion.SIN_IP);
		}

		assertThatThrownBy(() -> limite.registrarIntento("ana@mail.com", LimiteReenviosVerificacion.SIN_IP))
				.isInstanceOf(CorreosDelDiaExcedidosException.class);
	}
}
