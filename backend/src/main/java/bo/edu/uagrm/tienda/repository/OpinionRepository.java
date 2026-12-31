package bo.edu.uagrm.tienda.repository;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import bo.edu.uagrm.tienda.entity.Opinion;
import jakarta.persistence.LockModeType;

// HU-35
public interface OpinionRepository extends JpaRepository<Opinion, Long> {

	// Las que se ven de un producto y, si está en un grupo, de todas sus variantes (RF-9); idGrupo es null sin grupo
	String VISIBLES = " from Opinion o where o.oculta = false"
			+ " and (o.producto.idProducto = :idProducto or o.producto.grupo.idGrupo = :idGrupo)";

	@Query(value = "select o from Opinion o join fetch o.usuario join fetch o.producto p where o.oculta = false"
			+ " and (p.idProducto = :idProducto or p.grupo.idGrupo = :idGrupo) order by o.fecha desc, o.idOpinion desc",
			countQuery = "select count(o)" + VISIBLES)
	Page<Opinion> visibles(@Param("idProducto") Long idProducto, @Param("idGrupo") Long idGrupo, Pageable pagina);

	@Query("select new bo.edu.uagrm.tienda.repository.OpinionRepository$Resumen(count(o), avg(o.estrellas))" + VISIBLES)
	Resumen resumen(@Param("idProducto") Long idProducto, @Param("idGrupo") Long idGrupo);

	// promedio es null sin opiniones
	record Resumen(long cantidad, Double promedio) {
	}

	// Lo recibido (RF-1): en línea o en el mostrador, también si después se devolvió
	@Query("""
			select count(l) > 0 from LineaPedido l
			where l.producto.idProducto = :idProducto and l.pedido.usuario.idUsuario = :idUsuario
			and l.pedido.estado in (bo.edu.uagrm.tienda.entity.EstadoPedido.ENTREGADO,
				bo.edu.uagrm.tienda.entity.EstadoPedido.DEVUELTO)""")
	boolean recibio(@Param("idUsuario") Long idUsuario, @Param("idProducto") Long idProducto);

	Optional<Opinion> findByUsuario_IdUsuarioAndProducto_IdProducto(Long idUsuario, Long idProducto);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Opinion> findConBloqueoByUsuario_IdUsuarioAndProducto_IdProducto(Long idUsuario, Long idProducto);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Opinion> findConBloqueoByIdOpinion(Long idOpinion);

	// La lista del Administrador (RF-12). Por responder: visibles, de 1 o 2 estrellas y sin respuesta (RF-15)
	String GESTION = " where (:ocultas = false or o.oculta = true)"
			+ " and (:porResponder = false or (o.oculta = false and o.estrellas <= 2 and o.respuesta is null))";

	@Query(value = "select o from Opinion o join fetch o.usuario join fetch o.producto" + GESTION
			+ " order by o.fecha desc, o.idOpinion desc", countQuery = "select count(o) from Opinion o" + GESTION)
	Page<Opinion> gestion(@Param("ocultas") boolean ocultas, @Param("porResponder") boolean porResponder,
			Pageable pagina);

	@Query("select count(o) from Opinion o where o.oculta = false and o.estrellas <= 2 and o.respuesta is null")
	long contarPorResponder();
}
