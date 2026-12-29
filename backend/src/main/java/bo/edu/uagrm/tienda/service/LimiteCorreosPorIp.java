package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.CorreosDelDiaExcedidosException;

// Correos de recuperación y de verificación pedidos desde una IP en un día (decisiones.md → Notificaciones): sin tope,
// una sola persona agota los envíos diarios de Gmail y nadie más recibe los suyos
@Component
public class LimiteCorreosPorIp extends LimiteDeFrecuencia {

	private static final String CUALQUIER_CORREO = "";

	public LimiteCorreosPorIp(Clock clock) {
		super(clock, 20, Duration.ofDays(1), Duration.ofDays(1));
	}

	public void registrarIntento(String ip) {
		registrarIntento(CUALQUIER_CORREO, ip);
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new CorreosDelDiaExcedidosException();
	}
}
