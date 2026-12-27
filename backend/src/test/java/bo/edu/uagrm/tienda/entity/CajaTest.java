package bo.edu.uagrm.tienda.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;

// HU-27: lo esperado, la diferencia y el día de una caja
class CajaTest {

	private static final LocalDateTime AHORA = LocalDateTime.of(2026, 12, 27, 9, 0);
	private final Usuario eva = Usuario.registrarCliente("Eva", "Paz", "eva@mail.com", "hash", null, AHORA);
	private final Caja caja = Caja.abrir(eva, new BigDecimal("100.00"), AHORA);

	// RF-8: suman los ingresos y las ventas; restan los retiros, las anulaciones y las devoluciones
	@Test
	void loEsperadoSumaYRestaSegunElTipo() {
		Pedido venta = Pedido.enTienda(null, eva, MedioPago.EFECTIVO, new BigDecimal("500"), AHORA,
				java.time.Duration.ofMinutes(10));
		caja.anotar(TipoMovimientoCaja.VENTA, new BigDecimal("96.25"), venta, eva, AHORA);
		caja.anotar(TipoMovimientoCaja.INGRESO, new BigDecimal("50"), "Cambio", eva, AHORA);
		caja.anotar(TipoMovimientoCaja.RETIRO, new BigDecimal("30"), "Banco", eva, AHORA);
		caja.anotar(TipoMovimientoCaja.ANULACION, new BigDecimal("96.25"), venta, eva, AHORA);
		caja.anotar(TipoMovimientoCaja.DEVOLUCION, new BigDecimal("0.10"), venta, eva, AHORA);

		assertThat(caja.esperado()).isEqualByComparingTo("119.90");
		assertThat(caja.diferencia()).isNull();
	}

	// RF-10, RF-12: el cierre guarda lo esperado y no admite nada más
	@Test
	void cerradaGuardaLaDiferenciaYNoCambia() {
		caja.cerrar(new BigDecimal("90"), "Di mal un cambio", eva, AHORA.plusHours(8));

		assertThat(caja.esperado()).isEqualByComparingTo("100");
		assertThat(caja.diferencia()).isEqualByComparingTo("-10");
		assertThatThrownBy(() -> caja.anotar(TipoMovimientoCaja.RETIRO, BigDecimal.ONE, "Banco", eva, AHORA))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> caja.cerrar(BigDecimal.TEN, null, eva, AHORA))
				.isInstanceOf(IllegalStateException.class);
	}

	// RF-13
	@Test
	void sirveSoloElDiaEnQueSeAbrio() {
		assertThat(caja.sirveEl(LocalDate.of(2026, 12, 27))).isTrue();
		assertThat(caja.sirveEl(LocalDate.of(2026, 12, 28))).isFalse();
	}
}
