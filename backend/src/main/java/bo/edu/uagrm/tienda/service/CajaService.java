package bo.edu.uagrm.tienda.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.CajaAbiertaResponse;
import bo.edu.uagrm.tienda.dto.CajaResponse;
import bo.edu.uagrm.tienda.dto.CajaResumenResponse;
import bo.edu.uagrm.tienda.dto.CierreCajaRequest;
import bo.edu.uagrm.tienda.dto.MiCajaResponse;
import bo.edu.uagrm.tienda.dto.MovimientoCajaRequest;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.entity.Caja;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.exception.CajaCerradaException;
import bo.edu.uagrm.tienda.exception.CajaNoCoincideException;
import bo.edu.uagrm.tienda.exception.CajaNoDisponibleException;
import bo.edu.uagrm.tienda.exception.CajaNoEncontradaException;
import bo.edu.uagrm.tienda.exception.CajaSinAbrirException;
import bo.edu.uagrm.tienda.exception.CajaSinCerrarException;
import bo.edu.uagrm.tienda.exception.CajaYaAbiertaException;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.repository.CajaRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

// La caja de cada Empleado (HU-27; decisiones.md → Cierre de caja). Quién entra a cada ruta lo decide SecurityConfig;
// cuál caja ve cada uno, esta clase. La caja se bloquea siempre después del pedido y antes de los productos, y vender y
// cerrar se esperan en ella: una venta entra antes del cierre o no encuentra caja
@Service
@RequiredArgsConstructor
public class CajaService {

	private static final int POR_PAGINA = 20;

	private final CajaRepository cajaRepository;
	private final UsuarioRepository usuarioRepository;
	private final Clock clock;

	// RF-1, RF-2: con la cuenta bloqueada, dos pestañas no abren dos
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public CajaResponse abrir(Long idUsuario, BigDecimal montoInicial) {
		Usuario quien = usuarioRepository.findConBloqueoByIdUsuario(idUsuario).orElseThrow();
		if (cajaRepository.findByUsuario_IdUsuarioAndCerradaIsNull(idUsuario).isPresent()) {
			throw new CajaYaAbiertaException();
		}
		return respuesta(cajaRepository.save(Caja.abrir(quien, montoInicial, LocalDateTime.now(clock))), quien);
	}

	@Transactional(readOnly = true)
	public MiCajaResponse mia(Long idUsuario) {
		Usuario quien = usuario(idUsuario);
		return new MiCajaResponse(cajaRepository.findByUsuario_IdUsuarioAndCerradaIsNull(idUsuario)
				.map(caja -> respuesta(caja, quien)).orElse(null));
	}

	// RF-6: las que sirven hoy
	@Transactional(readOnly = true)
	public List<CajaAbiertaResponse> abiertas() {
		return cajaRepository
				.findByCerradaIsNullAndAbiertaGreaterThanEqualOrderByAbierta(LocalDate.now(clock).atStartOfDay())
				.stream().map(CajaAbiertaResponse::from).toList();
	}

	// RF-14: el Administrador, todas; el Contador, las cerradas; el Empleado, las suyas
	@Transactional(readOnly = true)
	public PaginaResponse<CajaResumenResponse> lista(Long idUsuario, int pagina) {
		Rol rol = usuario(idUsuario).getRol();
		Long deQuien = rol == Rol.EMPLEADO ? idUsuario : null;
		boolean soloCerradas = rol == Rol.CONTADOR;
		Page<Caja> cajas = cajaRepository.lista(deQuien, soloCerradas,
				PageRequest.of(Busquedas.paginaValida(pagina, POR_PAGINA), POR_PAGINA));
		if (cajas.isEmpty() && cajas.getTotalPages() > 0) { // después de la última, la última
			cajas = cajaRepository.lista(deQuien, soloCerradas,
					PageRequest.of(cajas.getTotalPages() - 1, POR_PAGINA));
		}
		LocalDate hoy = LocalDate.now(clock);
		return PaginaResponse.from(cajas, caja -> CajaResumenResponse.from(caja, hoy));
	}

	@Transactional(readOnly = true)
	public CajaResponse ver(Long idCaja, Long idUsuario) {
		Usuario quien = usuario(idUsuario);
		return cajaRepository.findById(idCaja).filter(caja -> puedeVer(caja, quien))
				.map(caja -> respuesta(caja, quien)).orElseThrow(CajaNoEncontradaException::new);
	}

	// RF-5: solo su dueño, y en el día
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public CajaResponse anotar(Long idCaja, Long idUsuario, MovimientoCajaRequest datos) {
		if (!datos.tipo().esManual()) {
			throw new CamposInvalidosException("tipo", "tiene que ser un retiro o un ingreso");
		}
		Caja caja = cajaRepository.findConBloqueoByIdCaja(idCaja).filter(cada -> esDe(cada, idUsuario))
				.orElseThrow(CajaNoEncontradaException::new);
		LocalDateTime ahora = LocalDateTime.now(clock);
		exigirAbierta(caja);
		if (!caja.sirveEl(ahora.toLocalDate())) {
			throw new CajaSinCerrarException();
		}
		caja.anotar(datos.tipo(), datos.monto(), datos.motivo(), caja.getUsuario(), ahora);
		cajaRepository.flush(); // el movimiento nuevo va en la respuesta con su id
		return respuesta(caja, caja.getUsuario());
	}

	// RF-10 a RF-13: su dueño o el Administrador, también la de otro día
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public CajaResponse cerrar(Long idCaja, Long idUsuario, CierreCajaRequest datos) {
		Usuario quien = usuario(idUsuario);
		Caja caja = cajaRepository.findConBloqueoByIdCaja(idCaja).filter(cada -> puedeVer(cada, quien))
				.orElseThrow(CajaNoEncontradaException::new);
		exigirAbierta(caja);
		if (datos.nota() == null && datos.contado().compareTo(caja.esperado()) != 0) {
			throw new CajaNoCoincideException();
		}
		caja.cerrar(datos.contado(), datos.nota(), quien, LocalDateTime.now(clock));
		return respuesta(caja, quien);
	}

	// Para una venta en efectivo: la caja de quien vende, bloqueada (RF-3, RF-4). Dentro de la transacción de la venta
	// y antes de bloquear los productos
	Caja paraVender(Long idVendedor, LocalDate hoy) {
		Caja caja = cajaRepository.idDeLaAbierta(idVendedor)
				.flatMap(cajaRepository::findConBloqueoByIdCaja)
				.filter(Caja::estaAbierta) // la cerraron mientras esperaba
				.orElseThrow(CajaSinAbrirException::new);
		if (!caja.sirveEl(hoy)) {
			throw new CajaSinCerrarException();
		}
		return caja;
	}

	// Para una anulación o una devolución en efectivo: la caja elegida, bloqueada (RF-6, RF-7). Con el pedido ya
	// bloqueado y antes que los productos
	Caja paraDevolver(Long idCaja, LocalDate hoy) {
		return cajaRepository.findConBloqueoByIdCaja(idCaja).filter(caja -> caja.sirveEl(hoy))
				.orElseThrow(CajaNoDisponibleException::new);
	}

	// HU-27 RF-6, RF-7: de la que sale el efectivo de una devolución o de una compra; nula si no salió de ninguna o fue
	// transferencia
	Caja deLaQueSale(MedioDevolucion medio, Long idCaja, LocalDate hoy) {
		return medio != MedioDevolucion.EFECTIVO || idCaja == null ? null : paraDevolver(idCaja, hoy);
	}

	static void exigirComprobante(MedioDevolucion medio, String comprobante) {
		if (medio == MedioDevolucion.TRANSFERENCIA && comprobante == null) {
			throw new CamposInvalidosException("comprobante", "es obligatorio en una transferencia");
		}
	}

	private static void exigirAbierta(Caja caja) {
		if (!caja.estaAbierta()) {
			throw new CajaCerradaException();
		}
	}

	private static boolean esDe(Caja caja, Long idUsuario) {
		return caja.getUsuario().getIdUsuario().equals(idUsuario);
	}

	private static boolean puedeVer(Caja caja, Usuario quien) {
		return switch (quien.getRol()) {
			case ADMINISTRADOR -> true;
			case CONTADOR -> !caja.estaAbierta();
			case EMPLEADO -> esDe(caja, quien.getIdUsuario());
			case CLIENTE -> false;
		};
	}

	// RF-9: con la caja abierta, solo el Administrador ve lo esperado
	private CajaResponse respuesta(Caja caja, Usuario quien) {
		return CajaResponse.from(caja, esDe(caja, quien.getIdUsuario()),
				!caja.estaAbierta() || quien.getRol() == Rol.ADMINISTRADOR, LocalDate.now(clock));
	}

	private Usuario usuario(Long idUsuario) {
		return usuarioRepository.findById(idUsuario).orElseThrow();
	}
}
