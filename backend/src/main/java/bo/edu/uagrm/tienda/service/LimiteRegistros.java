package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.RegistrosExcedidosException;

// Cuentas creadas por IP (decisiones.md → Registro)
@Component
public class LimiteRegistros extends LimitePorIp {

	public LimiteRegistros(Clock clock) {
		super(clock, 5, Duration.ofHours(1), Duration.ofHours(1));
	}

	@Override
	protected ErrorNegocioException limiteExcedido() {
		return new RegistrosExcedidosException();
	}
}
