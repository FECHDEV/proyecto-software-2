package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.FiltroDeOpiniones;
import bo.edu.uagrm.tienda.dto.MiOpinionResponse;
import bo.edu.uagrm.tienda.dto.OpinionGestionResponse;
import bo.edu.uagrm.tienda.dto.OpinionRequest;
import bo.edu.uagrm.tienda.dto.OpinionResponse;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.ResumenOpinionesResponse;
import bo.edu.uagrm.tienda.entity.GrupoVariantes;
import bo.edu.uagrm.tienda.entity.Opinion;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.exception.OpinionNoEncontradaException;
import bo.edu.uagrm.tienda.exception.OpinionNoPermitidaException;
import bo.edu.uagrm.tienda.exception.OpinionOcultaException;
import bo.edu.uagrm.tienda.exception.ProductoNoEncontradoException;
import bo.edu.uagrm.tienda.repository.OpinionRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

// Las opiniones de los clientes (HU-35; decisiones.md → Opiniones)
@Service
@RequiredArgsConstructor
public class OpinionService {

	private static final int POR_PAGINA = 10;
	private static final int POR_PAGINA_EN_GESTION = 20;

	private final OpinionRepository opinionRepository;
	private final ProductoRepository productoRepository;
	private final UsuarioRepository usuarioRepository;
	private final Clock clock;

	// RF-7, RF-9: las de un producto que se puede ver en la tienda
	@Transactional(readOnly = true)
	public PaginaResponse<OpinionResponse> delProducto(Long idProducto, int pagina) {
		Producto producto = productoRepository.publico(idProducto).orElseThrow(ProductoNoEncontradoException::new);
		return PaginaResponse.from(Busquedas.hastaLaUltima(pagina, POR_PAGINA,
				pedida -> opinionRepository.visibles(idProducto, idGrupo(producto), pedida)), OpinionResponse::from);
	}

	// Lo llama CatalogoService, en su transacción
	ResumenOpinionesResponse resumen(Producto producto) {
		return ResumenOpinionesResponse
				.from(opinionRepository.resumen(producto.getIdProducto(), idGrupo(producto)));
	}

	// Uno que no está en la tienda solo lo ve quien lo recibió
	@Transactional(readOnly = true)
	public MiOpinionResponse mia(Long idUsuario, Long idProducto) {
		boolean recibido = opinionRepository.recibio(idUsuario, idProducto);
		Optional<Producto> producto = recibido ? productoRepository.findById(idProducto)
				: productoRepository.publico(idProducto);
		Opinion opinion = opinionRepository.findByUsuario_IdUsuarioAndProducto_IdProducto(idUsuario, idProducto)
				.orElse(null);
		return MiOpinionResponse.from(producto.orElseThrow(ProductoNoEncontradoException::new),
				recibido && (opinion == null || !opinion.isOculta()), opinion);
	}

	// Con la cuenta bloqueada, dos envíos a la vez no crean dos (RF-2). READ_COMMITTED, para ver la que creó el primero
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public MiOpinionResponse opinar(Long idUsuario, Long idProducto, OpinionRequest solicitud) {
		Usuario usuario = usuarioRepository.findConBloqueoByIdUsuario(idUsuario).orElseThrow();
		Producto producto = productoRepository.findById(idProducto).orElseThrow(ProductoNoEncontradoException::new);
		if (!opinionRepository.recibio(idUsuario, idProducto)) {
			throw new OpinionNoPermitidaException();
		}
		Opinion opinion = propia(idUsuario, idProducto).orElse(null);
		if (opinion == null) {
			opinion = opinionRepository.save(Opinion.crear(usuario, producto, solicitud.estrellas(),
					solicitud.comentario(), LocalDateTime.now(clock)));
		} else {
			opinion.cambiar(solicitud.estrellas(), solicitud.comentario());
		}
		return MiOpinionResponse.from(producto, true, opinion);
	}

	// Si ya no está, no hay nada que hacer
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void borrar(Long idUsuario, Long idProducto) {
		propia(idUsuario, idProducto).ifPresent(opinionRepository::delete);
	}

	@Transactional(readOnly = true)
	public PaginaResponse<OpinionGestionResponse> listar(FiltroDeOpiniones filtro, int pagina) {
		return PaginaResponse.from(Busquedas.hastaLaUltima(pagina, POR_PAGINA_EN_GESTION,
				pedida -> opinionRepository.gestion(filtro == FiltroDeOpiniones.OCULTAS,
						filtro == FiltroDeOpiniones.POR_RESPONDER, pedida)),
				OpinionGestionResponse::from);
	}

	@Transactional
	public OpinionGestionResponse ocultar(Long idOpinion, boolean oculta) {
		Opinion opinion = bloquear(idOpinion);
		opinion.ocultar(oculta);
		return OpinionGestionResponse.from(opinion);
	}

	@Transactional
	public OpinionGestionResponse responder(Long idOpinion, String respuesta) {
		Opinion opinion = bloquear(idOpinion);
		opinion.responder(respuesta);
		return OpinionGestionResponse.from(opinion);
	}

	// RF-4: la que la tienda ocultó no se toca; borrarla y escribirla de nuevo la volvería a publicar
	private Optional<Opinion> propia(Long idUsuario, Long idProducto) {
		Optional<Opinion> opinion = opinionRepository
				.findConBloqueoByUsuario_IdUsuarioAndProducto_IdProducto(idUsuario, idProducto);
		if (opinion.filter(Opinion::isOculta).isPresent()) {
			throw new OpinionOcultaException();
		}
		return opinion;
	}

	private Opinion bloquear(Long idOpinion) {
		return opinionRepository.findConBloqueoByIdOpinion(idOpinion).orElseThrow(OpinionNoEncontradaException::new);
	}

	private static Long idGrupo(Producto producto) {
		GrupoVariantes grupo = producto.getGrupo();
		return grupo == null ? null : grupo.getIdGrupo();
	}
}
