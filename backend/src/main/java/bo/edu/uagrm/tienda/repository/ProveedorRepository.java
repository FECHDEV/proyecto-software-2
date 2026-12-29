package bo.edu.uagrm.tienda.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import bo.edu.uagrm.tienda.entity.Proveedor;
import jakarta.persistence.LockModeType;

public interface ProveedorRepository extends JpaRepository<Proveedor, Long> {

	List<Proveedor> findAllByOrderByNombreClave();

	Optional<Proveedor> findByNombreClave(String nombreClave);

	// Dos compras al mismo proveedor se esperan acá: la segunda ya ve la factura de la primera (HU-32 RF-8)
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Proveedor> findConBloqueoByIdProveedor(Long idProveedor);

	// La única restricción única de la tabla es la del nombre
	static boolean esNombreDuplicado(DataIntegrityViolationException ex) {
		return ViolacionesDeIntegridad.esViolacionUnica(ex);
	}
}
