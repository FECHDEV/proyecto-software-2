package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.CorreosDelDiaExcedidosException;

// Correos de recuperación pedidos desde una IP en un día (HU-03 RF-14; decisiones.md → Notificaciones): sin tope, una
// sola persona agota los envíos diarios de Gmail. Aparte de los reenvíos de la verificación: pedir una recuperación no
// necesita sesión, y no puede dejar a otros sin verificar su correo
@Component
public class LimiteRecuperacionesPorIp extends LimitePorIp {

	public LimiteRecuperacionesPorIp(Clock clock) {
		super(clock, 20, Duration.ofDays(1), Duration.ofDays(1));
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new CorreosDelDiaExcedidosException();
	}
}
