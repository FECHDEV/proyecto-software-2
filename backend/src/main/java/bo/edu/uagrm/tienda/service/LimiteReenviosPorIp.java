package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.CorreosDelDiaExcedidosException;

// Reenvíos de la verificación pedidos desde una IP en un día (HU-20 RF-18), con cualquier cuenta
@Component
public class LimiteReenviosPorIp extends LimitePorIp {

	public LimiteReenviosPorIp(Clock clock) {
		super(clock, 20, Duration.ofDays(1), Duration.ofDays(1));
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new CorreosDelDiaExcedidosException();
	}
}
