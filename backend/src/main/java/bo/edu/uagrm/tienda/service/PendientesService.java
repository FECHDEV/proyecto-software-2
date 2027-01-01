package bo.edu.uagrm.tienda.service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.PendientesResponse;
import bo.edu.uagrm.tienda.entity.EstadoCompra;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.repository.CompraRepository;
import bo.edu.uagrm.tienda.repository.OpinionRepository;
import bo.edu.uagrm.tienda.repository.PedidoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;

// Lo que cada rol tiene por hacer (HU-09 RF-26): el Empleado, la entrega y la reposición; el Contador, el dinero; el
// Administrador, todo
@Service
@RequiredArgsConstructor
public class PendientesService {

	private final PedidoRepository pedidoRepository;
	private final ProductoRepository productoRepository;
	private final CompraRepository compraRepository;
	private final OpinionRepository opinionRepository;
	private final UsuarioRepository usuarioRepository;
	private final Clock clock;

	@Transactional(readOnly = true)
	public PendientesResponse de(Long idUsuario) {
		Rol rol = usuarioRepository.findById(idUsuario).orElseThrow().getRol();
		boolean mostrador = rol == Rol.EMPLEADO || rol == Rol.ADMINISTRADOR;
		boolean dinero = rol == Rol.CONTADOR || rol == Rol.ADMINISTRADOR;
		return new PendientesResponse(
				mostrador ? pedidoRepository.countByEstadoIn(DespachoService.POR_ENTREGAR) : null,
				dinero ? pedidoRepository.countByEstadoIn(Set.of(EstadoPedido.PAGO_A_DEVOLVER)) : null,
				mostrador ? productoRepository.contarActivosConStockBajo() : null,
				dinero ? compraRepository.countByEstadoAndVenceLessThan(EstadoCompra.POR_PAGAR, LocalDate.now(clock))
						: null,
				rol == Rol.ADMINISTRADOR ? opinionRepository.contarPorResponder() : null); // HU-35 RF-15
	}
}
