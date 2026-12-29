package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.CorreosDelDiaExcedidosException;
import bo.edu.uagrm.tienda.exception.ErrorNegocioException;

// Reenvíos de la verificación por cuenta en un día, además de los de LimiteReenviosVerificacion cada 15 minutos
@Component
public class LimiteReenviosDelDia extends LimiteDeFrecuencia {

	public LimiteReenviosDelDia(Clock clock) {
		super(clock, 5, Duration.ofDays(1), Duration.ofDays(1));
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new CorreosDelDiaExcedidosException();
	}
}
