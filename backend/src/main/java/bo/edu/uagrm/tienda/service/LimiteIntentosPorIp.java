package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.IntentosExcedidosException;

// Inicios de sesión fallidos de una IP, con cualquier correo (decisiones.md → Inicio de sesión): el límite por correo no
// frena a quien prueba pocas contraseñas en muchas cuentas. Con margen para las conexiones que comparten varias personas
@Component
public class LimiteIntentosPorIp extends LimiteDeFrecuencia {

	private static final String CUALQUIER_CORREO = "";

	public LimiteIntentosPorIp(Clock clock) {
		super(clock, 30, Duration.ofMinutes(15), Duration.ofMinutes(15));
	}

	public void registrarIntento(String ip) {
		registrarIntento(CUALQUIER_CORREO, ip);
	}

	public void anularIntento(String ip) {
		anularIntento(CUALQUIER_CORREO, ip);
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new IntentosExcedidosException();
	}
}
