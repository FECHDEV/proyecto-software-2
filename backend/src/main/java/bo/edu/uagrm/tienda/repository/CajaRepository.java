package bo.edu.uagrm.tienda.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import bo.edu.uagrm.tienda.entity.Caja;
import bo.edu.uagrm.tienda.entity.MovimientoCaja;
import jakarta.persistence.LockModeType;

public interface CajaRepository extends JpaRepository<Caja, Long> {

	Optional<Caja> findByUsuario_IdUsuarioAndCerradaIsNull(Long idUsuario);

	// Solo el número, para bloquearla después por su clave (CajaService.paraVender)
	@Query("select c.idCaja from Caja c where c.usuario.idUsuario = :idUsuario and c.cerrada is null")
	Optional<Long> idDeLaAbierta(@Param("idUsuario") Long idUsuario);

	// Vender y cerrar a la vez se esperan acá (HU-27; decisiones.md → Cierre de caja). Siempre por la clave: buscando y
	// bloqueando por el índice de su dueño, que el cierre cambia, MySQL terminaba en un interbloqueo
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Caja> findConBloqueoByIdCaja(Long idCaja);

	// Las que sirven hoy, para elegir de cuál sale el dinero (RF-6)
	@EntityGraph(attributePaths = "usuario")
	List<Caja> findByCerradaIsNullAndAbiertaGreaterThanEqualOrderByAbierta(LocalDateTime desde);

	// RF-14: las abiertas primero y después las cerradas más recientes. Un nulo no filtra
	@EntityGraph(attributePaths = "usuario")
	@Query("""
			select c from Caja c
			where (:idUsuario is null or c.usuario.idUsuario = :idUsuario)
				and (:soloCerradas = false or c.cerrada is not null)
			order by case when c.cerrada is null then 0 else 1 end, c.abierta desc, c.idCaja desc
			""")
	Page<Caja> lista(@Param("idUsuario") Long idUsuario, @Param("soloCerradas") boolean soloCerradas, Pageable pagina);

	// HU-32: solo el número de la caja que pagó una compra, para bloquearla después por su clave
	@Query("select m.caja.idCaja from MovimientoCaja m where m.compra.idCompra = :idCompra")
	Optional<Long> idDeLaQuePago(@Param("idCompra") Long idCompra);

	// HU-32: lo que una compra movió en una caja: el pago y, si se anuló a tiempo, el reintegro
	@Query("select m from MovimientoCaja m join fetch m.caja c join fetch c.usuario where m.compra.idCompra = :idCompra")
	List<MovimientoCaja> movimientosDeCompra(@Param("idCompra") Long idCompra);
}
