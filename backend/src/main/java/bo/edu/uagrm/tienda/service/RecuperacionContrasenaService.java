package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.LocalDateTime;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.RestablecimientoContrasenaRequest;
import bo.edu.uagrm.tienda.dto.SolicitudRecuperacionRequest;
import bo.edu.uagrm.tienda.entity.RecuperacionContrasena;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.exception.ErrorNegocioException;
import bo.edu.uagrm.tienda.exception.TokenRecuperacionInvalidoException;
import bo.edu.uagrm.tienda.repository.RecuperacionContrasenaRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RecuperacionContrasenaService {

	private final UsuarioRepository usuarioRepository;
	private final RecuperacionContrasenaRepository recuperacionRepository;
	private final PasswordEncoder passwordEncoder;
	private final NotificadorCorreo notificadorCorreo;
	private final LimiteSolicitudesRecuperacion limiteSolicitudes;
	private final LimiteRecuperacionesPorIp limitePorIp;
	private final LimiteIntentos limiteIntentos;
	private final Clock clock;

	// Termina igual exista o no la cuenta, para no revelar qué correos están registrados
	@Transactional
	public void solicitar(SolicitudRecuperacionRequest solicitud, String ip) {
		String correo = Usuario.normalizarCorreo(solicitud.correo());
		limitePorIp.registrarIntento(ip);
		try {
			limiteSolicitudes.registrarIntento(correo, ip);
		} catch (ErrorNegocioException rechazo) {
			limitePorIp.anularIntento(ip); // no sale ningún correo
			throw rechazo;
		}
		// Con la cuenta bloqueada, una solicitud simultánea espera y ve el token de esta: solo queda uno vigente.
		// A una cuenta desactivada no se le envía nada: cambiar la contraseña no le serviría para entrar (HU-03 RF-3)
		usuarioRepository.findConBloqueoByCorreo(correo).filter(Usuario::estaActiva)
				.ifPresent(this::iniciarRecuperacion);
	}

	// Primero la cuenta y después el enlace, como verificar el correo: el id de la cuenta se lee sin bloqueo y la cuenta
	// se bloquea antes de cargarla, porque Usuario se guarda entero y una lectura sin bloqueo reescribiría el rol o el
	// estado que un Administrador cambió al mismo tiempo
	@Transactional
	public void restablecer(RestablecimientoContrasenaRequest solicitud) {
		String hash = TokenRecuperacion.hash(solicitud.token());
		Usuario usuario = recuperacionRepository.idUsuarioDelToken(hash)
				.flatMap(usuarioRepository::findConBloqueoByIdUsuario)
				.orElseThrow(TokenRecuperacionInvalidoException::new);
		LocalDateTime ahora = LocalDateTime.now(clock);
		recuperacionRepository.findByHashToken(hash)
				.filter(registro -> registro.estaVigente(ahora))
				.orElseThrow(TokenRecuperacionInvalidoException::new);
		usuario.cambiarContrasena(passwordEncoder.encode(solicitud.contrasena()));
		invalidarPendientes(usuario);
		// Quien restablece tiene el token que llegó al correo: el bloqueo por intentos fallidos ya no protege la cuenta
		limiteIntentos.reiniciarCorreo(usuario.getCorreo());
	}

	private void iniciarRecuperacion(Usuario usuario) {
		invalidarPendientes(usuario);
		String token = TokenRecuperacion.generar();
		recuperacionRepository.save(
				RecuperacionContrasena.crear(usuario, TokenRecuperacion.hash(token), LocalDateTime.now(clock)));
		String correo = usuario.getCorreo();
		TrasElCommit.ejecutar(() -> notificadorCorreo.enviarRecuperacion(correo, token));
	}

	// Incluye la recuperación que se acaba de usar al restablecer
	private void invalidarPendientes(Usuario usuario) {
		recuperacionRepository.findByUsuarioAndUsadoFalse(usuario).forEach(RecuperacionContrasena::marcarUsada);
	}
}
