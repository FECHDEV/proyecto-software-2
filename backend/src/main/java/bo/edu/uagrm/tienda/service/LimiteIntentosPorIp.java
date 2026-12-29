package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.IntentosExcedidosException;

// Inicios de sesión fallidos de una IP (HU-02 RF-14; decisiones.md → Inicio de sesión): el límite por correo no frena a
// quien prueba pocas contraseñas en muchas cuentas
@Component
public class LimiteIntentosPorIp extends LimitePorIp {

	public LimiteIntentosPorIp(Clock clock) {
		super(clock, 30, Duration.ofMinutes(15), Duration.ofMinutes(15));
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new IntentosExcedidosException();
	}
}
