package bo.edu.uagrm.tienda.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import bo.edu.uagrm.tienda.dto.EnvioResponse;
import bo.edu.uagrm.tienda.entity.TipoEnvio;

@ExtendWith(OutputCaptureExtension.class)
class NotificadorCorreoSimuladoTest {

	@Test
	void escribeEnElLogElDestinatarioYElToken(CapturedOutput salida) {
		NotificadorCorreo notificador = new NotificadorCorreoSimulado();

		notificador.enviarRecuperacion("ana@mail.com", "Ana", "token-de-prueba");

		assertThat(salida.getOut()).contains("ana@mail.com").contains("token-de-prueba");
	}

	// HU-20 RF-1
	@Test
	void escribeEnElLogLaVerificacionConSuToken(CapturedOutput salida) {
		new NotificadorCorreoSimulado().enviarVerificacion("ana@mail.com", "Ana", "token-de-verificacion");

		assertThat(salida.getOut()).contains("Verificación del correo").contains("ana@mail.com")
				.contains("token-de-verificacion");
	}

	// HU-21: el número, el destinatario y el total; sin el teléfono de quien retira
	@Test
	void losCorreosDelPedidoQuedanEnElLogSinElTelefono(CapturedOutput salida) {
		CorreoDelPedido pedido = new CorreoDelPedido("ana@mail.com", "Ana", 12L, LocalDateTime.of(2026, 10, 26, 14, 5),
				List.of(), new BigDecimal("215.50"), "Ana Pérez", "70012345", null);

		new NotificadorCorreoSimulado().enviarPedidoPagado(pedido);
		new NotificadorCorreoSimulado().enviarPagoADevolver(pedido);

		assertThat(salida.getOut()).contains("Pedido pagado N.º 12", "Pago a devolver N.º 12", "ana@mail.com",
				"215.50").doesNotContain("70012345");
	}

	// HU-28 RF-3: el código no va al log
	@Test
	void elPedidoListoQuedaEnElLogSinElCodigo(CapturedOutput salida) {
		CorreoDelPedido pedido = new CorreoDelPedido("ana@mail.com", "Ana", 12L, LocalDateTime.of(2026, 12, 27, 14, 5),
				List.of(), new BigDecimal("215.50"), "Ana Pérez", "70012345", null);

		new NotificadorCorreoSimulado().enviarPedidoListo(pedido, "048213");

		assertThat(salida.getOut()).contains("Pedido listo para retirar N.º 12").doesNotContain("048213");
	}

	// HU-31 RF-11: sin a dónde va ni el teléfono del delivery
	@Test
	void elPedidoEnCaminoQuedaEnElLogSinLaDireccion(CapturedOutput salida) {
		CorreoDelPedido pedido = new CorreoDelPedido("ana@mail.com", "Ana", 12L, LocalDateTime.of(2026, 12, 29, 14, 5),
				List.of(), new BigDecimal("215.50"), "Ana Pérez", "70012345",
				new EnvioResponse(TipoEnvio.DELIVERY, "Calle Sucre 45", "Luis Rojas", "71234567", null));

		new NotificadorCorreoSimulado().enviarPedidoEnCamino(pedido);

		assertThat(salida.getOut()).contains("Pedido en camino N.º 12").doesNotContain("Sucre", "71234567");
	}
}
