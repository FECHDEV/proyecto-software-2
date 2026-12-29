package bo.edu.uagrm.tienda.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import bo.edu.uagrm.tienda.entity.Compra;
import bo.edu.uagrm.tienda.entity.EstadoCompra;
import bo.edu.uagrm.tienda.entity.LineaCompra;
import jakarta.persistence.LockModeType;

public interface CompraRepository extends JpaRepository<Compra, Long> {

	// Pagar y anular a la vez se esperan acá (HU-32 RF-22)
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Compra> findConBloqueoByIdCompra(Long idCompra);

	// RF-8
	boolean existsByProveedor_IdProveedorAndFacturaIgnoreCaseAndEstadoNot(Long idProveedor, String factura,
			EstadoCompra estado);

	// RF-23: la más reciente primero. Un nulo no filtra; soloVencidas acompaña a «Por pagar»
	@EntityGraph(attributePaths = "proveedor")
	@Query("""
			select c from Compra c
			where (:idProveedor is null or c.proveedor.idProveedor = :idProveedor)
				and (:estado is null or c.estado = :estado)
				and (:soloVencidas = false or c.vence < :hoy)
			order by c.idCompra desc""")
	Page<Compra> lista(@Param("idProveedor") Long idProveedor, @Param("estado") EstadoCompra estado,
			@Param("soloVencidas") boolean soloVencidas, @Param("hoy") LocalDate hoy, Pageable pagina);

	// Las vencidas, para el panel (HU-09 RF-26)
	long countByEstadoAndVenceLessThan(EstadoCompra estado, LocalDate hoy);

	// Los productos de una compra, para bloquearlos por id antes de leer sus líneas
	@Query("select l.producto.idProducto from LineaCompra l where l.compra.idCompra = :idCompra order by l.producto.idProducto")
	List<Long> productosDe(@Param("idCompra") Long idCompra);

	// RF-20: las compras en pie de ese producto posteriores a la línea, la más próxima primero
	@Query("""
			select l from LineaCompra l
			where l.producto.idProducto = :idProducto and l.idLineaCompra > :idLinea
				and l.compra.estado <> bo.edu.uagrm.tienda.entity.EstadoCompra.ANULADA
			order by l.idLineaCompra""")
	List<LineaCompra> posteriores(@Param("idProducto") Long idProducto, @Param("idLinea") Long idLinea, Limit limite);

	// RF-24: lo comprado en el período, sin las anuladas. El fin queda afuera
	@Query("""
			select new bo.edu.uagrm.tienda.repository.CompraRepository$Comprado(p.idProveedor, p.nombre, count(c),
				sum(c.total))
			from Compra c join c.proveedor p
			where c.estado <> bo.edu.uagrm.tienda.entity.EstadoCompra.ANULADA and c.fecha >= :inicio and c.fecha < :fin
			group by p.idProveedor, p.nombre
			order by sum(c.total) desc, p.nombre""")
	List<Comprado> compradoPorProveedor(@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin);

	// RF-4, RF-24: lo que se debe a cada proveedor; los que no tienen deuda no vienen
	@Query("""
			select new bo.edu.uagrm.tienda.repository.CompraRepository$Deuda(p.idProveedor, p.nombre, count(c),
				sum(c.total), sum(case when c.vence < :hoy then c.total else cast(0 as BigDecimal) end))
			from Compra c join c.proveedor p
			where c.estado = bo.edu.uagrm.tienda.entity.EstadoCompra.POR_PAGAR
			group by p.idProveedor, p.nombre
			order by sum(c.total) desc, p.nombre""")
	List<Deuda> deudas(@Param("hoy") LocalDate hoy);

	record Comprado(Long idProveedor, String nombre, long compras, BigDecimal total) {
	}

	record Deuda(Long idProveedor, String nombre, long compras, BigDecimal total, BigDecimal vencido) {
	}
}
