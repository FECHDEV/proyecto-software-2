package bo.edu.uagrm.tienda.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.ProveedorRequest;
import bo.edu.uagrm.tienda.dto.ProveedorResponse;
import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.entity.Proveedor;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.exception.ProveedorNoEncontradoException;
import bo.edu.uagrm.tienda.repository.CompraRepository;
import bo.edu.uagrm.tienda.repository.CompraRepository.Deuda;
import bo.edu.uagrm.tienda.repository.ProveedorRepository;
import lombok.RequiredArgsConstructor;

// Los proveedores (HU-32; decisiones.md → Proveedores y compras). Quién entra lo decide SecurityConfig
@Service
@RequiredArgsConstructor
public class ProveedorService {

	private static final BigDecimal CERO = BigDecimal.ZERO.setScale(2);

	private final ProveedorRepository proveedorRepository;
	private final CompraRepository compraRepository;
	private final Clock clock;

	@Transactional(readOnly = true)
	public List<ProveedorResponse> listar() {
		Map<Long, Deuda> deudas = deudas();
		return proveedorRepository.findAllByOrderByNombreClave().stream()
				.map(proveedor -> respuesta(proveedor, deudas)).toList();
	}

	@Transactional
	public ProveedorResponse crear(ProveedorRequest datos) {
		exigirNombreLibre(datos.nombre(), null);
		return guardar(Proveedor.crear(datos.nombre(), datos.contacto(), datos.telefono(), datos.nit(), datos.nota()));
	}

	@Transactional
	public ProveedorResponse editar(Long idProveedor, ProveedorRequest datos) {
		Proveedor proveedor = bloquear(idProveedor);
		exigirNombreLibre(datos.nombre(), idProveedor);
		proveedor.editar(datos.nombre(), datos.contacto(), datos.telefono(), datos.nit(), datos.nota());
		return guardar(proveedor);
	}

	@Transactional
	public ProveedorResponse cambiarActivo(Long idProveedor, boolean activo) {
		Proveedor proveedor = bloquear(idProveedor);
		proveedor.cambiarActivo(activo);
		return respuesta(proveedor, deudas());
	}

	private Proveedor bloquear(Long idProveedor) {
		return proveedorRepository.findConBloqueoByIdProveedor(idProveedor)
				.orElseThrow(ProveedorNoEncontradoException::new);
	}

	// RF-2
	private void exigirNombreLibre(String nombre, Long idProveedor) {
		proveedorRepository.findByNombreClave(Categoria.clave(nombre))
				.filter(otro -> !otro.getIdProveedor().equals(idProveedor)).ifPresent(otro -> {
					throw nombreRepetido();
				});
	}

	// Dos altas iguales a la vez pasan la revisión de arriba: la segunda choca con la restricción única
	private ProveedorResponse guardar(Proveedor proveedor) {
		try {
			return respuesta(proveedorRepository.saveAndFlush(proveedor), deudas());
		} catch (DataIntegrityViolationException error) {
			if (ProveedorRepository.esNombreDuplicado(error)) {
				throw nombreRepetido();
			}
			throw error;
		}
	}

	private static CamposInvalidosException nombreRepetido() {
		return new CamposInvalidosException("nombre", "ya es de otro proveedor");
	}

	private Map<Long, Deuda> deudas() {
		return compraRepository.deudas(LocalDate.now(clock)).stream()
				.collect(Collectors.toMap(Deuda::idProveedor, Function.identity()));
	}

	private static ProveedorResponse respuesta(Proveedor proveedor, Map<Long, Deuda> deudas) {
		Deuda deuda = deudas.get(proveedor.getIdProveedor());
		return deuda == null ? ProveedorResponse.from(proveedor, CERO, CERO)
				: ProveedorResponse.from(proveedor, deuda.total(), deuda.vencido().setScale(2));
	}
}
