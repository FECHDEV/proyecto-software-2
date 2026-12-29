package bo.edu.uagrm.tienda.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import bo.edu.uagrm.tienda.entity.MovimientoStock;

public interface MovimientoStockRepository extends JpaRepository<MovimientoStock, Long> {

	// El historial muestra quién hizo cada movimiento y, en un pedido, su canal y su estado (HU-23): el usuario y el
	// pedido vienen en la misma consulta
	@EntityGraph(attributePaths = { "usuario", "pedido" })
	Page<MovimientoStock> findByProducto_IdProducto(Long idProducto, Pageable paginacion);

	// HU-32 RF-9: las entradas cargadas sin una compra desde esa fecha, por producto
	@Query("""
			select new bo.edu.uagrm.tienda.repository.MovimientoStockRepository$EntradasSueltas(m.producto.idProducto,
				sum(m.cantidad), max(m.fecha))
			from MovimientoStock m
			where m.tipo = bo.edu.uagrm.tienda.entity.TipoMovimiento.ENTRADA and m.compra is null
				and m.fecha >= :desde and m.producto.idProducto in :idsProductos
			group by m.producto.idProducto""")
	List<EntradasSueltas> entradasSueltas(@Param("idsProductos") Collection<Long> idsProductos,
			@Param("desde") LocalDateTime desde);

	record EntradasSueltas(Long idProducto, BigDecimal cantidad, LocalDateTime ultima) {
	}
}
