package bo.edu.uagrm.tienda.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import bo.edu.uagrm.tienda.entity.GrupoVariantes;
import jakarta.persistence.LockModeType;

public interface GrupoVariantesRepository extends JpaRepository<GrupoVariantes, Long> {

	// Uno por vez cambia las variantes de un grupo: así dos no quedan con el mismo valor
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<GrupoVariantes> findConBloqueoByIdGrupo(Long idGrupo);
}
