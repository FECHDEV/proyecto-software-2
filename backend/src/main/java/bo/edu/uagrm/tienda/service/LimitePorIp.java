package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.Duration;

// Cuenta por IP, con cualquier correo. Frena también a otros que compartan la conexión: va con un máximo holgado
public abstract class LimitePorIp extends LimiteDeFrecuencia {

	private static final String CUALQUIER_CORREO = "";

	protected LimitePorIp(Clock clock, int intentosMaximos, Duration ventana, Duration bloqueo) {
		super(clock, intentosMaximos, ventana, bloqueo);
	}

	public void registrarIntento(String ip) {
		registrarIntento(CUALQUIER_CORREO, ip);
	}

	public void anularIntento(String ip) {
		anularIntento(CUALQUIER_CORREO, ip);
	}

	public void reiniciar() {
		reiniciarCorreo(CUALQUIER_CORREO);
	}
}
