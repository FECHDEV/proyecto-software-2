package bo.edu.uagrm.tienda.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import bo.edu.uagrm.tienda.entity.Producto;

public interface ProductoRepository extends JpaRepository<Producto, Long> {

	// Los que se pueden vender, para los reportes (HU-18 RF-12)
	List<Producto> findByActivoTrue();

	// HU-24 RF-6: los productos que vende una categoría, para avisar los que un descuento deja bajo su costo
	List<Producto> findByCategoria_IdCategoriaAndActivoTrue(Long idCategoria);

	// Lo que mira BuscadorDeProductos. busqueda es null hasta que BusquedaAlArrancar completa los de antes de HU-09
	record ProductoBuscable(Long idProducto, String texto) {
	}

	@Query("""
			select new bo.edu.uagrm.tienda.repository.ProductoRepository$ProductoBuscable(p.idProducto,
				concat(coalesce(p.busqueda, ''), ' ', p.categoria.nombreClave, ' ', coalesce(g.nombreClave, '')))
			from Producto p left join p.grupo g""")
	List<ProductoBuscable> buscables();

	// ids son los que encontró BuscadorDeProductos, o null si no se buscó nada. La categoría viene en la misma consulta:
	// la lista muestra su nombre
	@EntityGraph(attributePaths = "categoria")
	@Query("""
			select p from Producto p
			where (:idCategoria is null or p.categoria.idCategoria = :idCategoria)
			  and (:activo is null or p.activo = :activo)
			  and (:#{#ids == null} = true or p.idProducto in :ids)
			""")
	Page<Producto> buscar(@Param("idCategoria") Long idCategoria, @Param("activo") Boolean activo,
			@Param("ids") Collection<Long> ids, Pageable paginacion);

	// El inventario (HU-08): activos e inactivos; ids como en buscar
	@EntityGraph(attributePaths = "categoria")
	@Query("""
			select p from Producto p
			where (:idCategoria is null or p.categoria.idCategoria = :idCategoria)
			  and (:activo is null or p.activo = :activo)
			  and (:soloBajo = false or (p.stockMinimo is not null and p.stock <= p.stockMinimo))
			  and (:#{#ids == null} = true or p.idProducto in :ids)
			""")
	Page<Producto> inventario(@Param("ids") Collection<Long> ids, @Param("idCategoria") Long idCategoria,
			@Param("activo") Boolean activo, @Param("soloBajo") boolean soloBajo, Pageable paginacion);

	// Los que hay que reponer, para el panel (HU-09 RF-26): los mismos que lista el inventario con «bajo» y «activos»
	@Query("select count(p) from Producto p where p.activo = true and p.stockMinimo is not null and p.stock <= p.stockMinimo")
	long contarActivosConStockBajo();

	// HU-32: para armar una compra, activos o no
	List<Producto> findByIdProductoIn(Collection<Long> ids, Pageable paginacion);

	// Los productos de antes de HU-09, para BusquedaAlArrancar
	List<Producto> findByBusquedaIsNull();

	// Lo que el catálogo puede listar (HU-09 RF-2): activos de categorías visibles. Se repite en la consulta y en su
	// conteo
	// El precio con descuento de HU-24 RF-8 y RF-9 en la consulta (RF-13): el mayor vigente del producto o de su
	// categoría, redondeado a centavos y nunca menos de 0,01. Repite PrecioDeVenta.de; CatalogoIntegracionTest
	// compara los dos (laConsultaRedondeaIgualQuePrecioDeVenta)
	String PRECIO_DE_VENTA = """
			(case when round(p.precio * (100 - coalesce((select max(d.porcentaje) from Descuento d
					where (d.producto = p or d.categoria = p.categoria) and d.inicio <= :hoy and d.fin >= :hoy), 0)) / 100, 2)
				< 0.01bd then 0.01bd
			else round(p.precio * (100 - coalesce((select max(d.porcentaje) from Descuento d
					where (d.producto = p or d.categoria = p.categoria) and d.inicio <= :hoy and d.fin >= :hoy), 0)) / 100, 2)
			end)""";

	String CATALOGO = " from Producto p"
			+ " where p.activo = true and p.categoria.visible = true"
			+ " and (:#{#ids == null} = true or p.idProducto in :ids)"
			+ " and (:idCategoria is null or p.categoria.idCategoria = :idCategoria)"
			+ " and (:marca is null or lower(p.marca) = :marca)"
			+ " and (:precioMin is null or " + PRECIO_DE_VENTA + " >= :precioMin)"
			+ " and (:precioMax is null or " + PRECIO_DE_VENTA + " <= :precioMax)"
			+ " and (:soloDisponibles = false or p.stock > 0) ";

	String EN_ORDEN = " order by case when p.stock > 0 then 0 else 1 end, case when :porPrecio = 1 then "
			+ PRECIO_DE_VENTA + " end asc, case when :porPrecio = -1 then " + PRECIO_DE_VENTA + " end desc";

	// ids como en buscar, y la marca en minúsculas. Los agotados van al final; después, por el precio con descuento si porPrecio es 1 (de menor a mayor) o −1 (de mayor
	// a menor), y al final el orden que pide la página (OrdenCatalogo). hoy decide qué descuentos valen (HU-24 RF-13)
	@Query(value = "select p " + CATALOGO + EN_ORDEN,
			countQuery = "select count(p) " + CATALOGO)
	Page<Producto> catalogo(@Param("ids") Collection<Long> ids, @Param("idCategoria") Long idCategoria,
			@Param("marca") String marca, @Param("precioMin") BigDecimal precioMin,
			@Param("precioMax") BigDecimal precioMax, @Param("soloDisponibles") boolean soloDisponibles,
			@Param("hoy") LocalDate hoy, @Param("porPrecio") int porPrecio, Pageable paginacion);

	// Una fila liviana por producto del catálogo, para armar las tarjetas (HU-34, TarjetasPorGrupo). precio es el que se
	// cobra hoy
	record Candidato(Long idProducto, Long idGrupo, Long idCategoria, boolean destacado, boolean disponible,
			BigDecimal precio) {
	}

	// Todos los de catalogo, en el mismo orden y sin paginar: la página se corta después de agrupar
	@Query("select new bo.edu.uagrm.tienda.repository.ProductoRepository$Candidato(p.idProducto, p.grupo.idGrupo,"
			+ " p.categoria.idCategoria, p.destacado, case when p.stock > 0 then true else false end, "
			+ PRECIO_DE_VENTA + ")" + CATALOGO + EN_ORDEN)
	List<Candidato> candidatos(@Param("ids") Collection<Long> ids, @Param("idCategoria") Long idCategoria,
			@Param("marca") String marca, @Param("precioMin") BigDecimal precioMin,
			@Param("precioMax") BigDecimal precioMax, @Param("soloDisponibles") boolean soloDisponibles,
			@Param("hoy") LocalDate hoy, @Param("porPrecio") int porPrecio, Sort orden);

	@Query("select p from Producto p left join fetch p.grupo where p.idProducto in :ids")
	List<Producto> conSuGrupo(@Param("ids") Collection<Long> ids);

	// Las variantes de un grupo, en su orden (HU-34 RF-3), activas o no
	@Query("select p from Producto p where p.grupo.idGrupo = :idGrupo order by p.ordenVariante, p.idProducto")
	List<Producto> delGrupo(@Param("idGrupo") Long idGrupo);

	@Query("select p.idProducto from Producto p where p.grupo.idGrupo = :idGrupo order by p.idProducto")
	List<Long> idsDelGrupo(@Param("idGrupo") Long idGrupo);

	// Los ids de lo que el catálogo muestra, también agotado, para el mapa del sitio (plan 2026-11-07-seo)
	@Query("select p.idProducto from Producto p where p.activo = true and p.categoria.visible = true order by p.idProducto")
	List<Long> idsPublicos();

	// El detalle público (HU-10 RF-8): inactivo, de una categoría oculta o inexistente da lo mismo; agotado sí sale
	@EntityGraph(attributePaths = "categoria")
	@Query("select p from Producto p where p.idProducto = :id and p.activo = true and p.categoria.visible = true")
	Optional<Producto> publico(@Param("id") Long idProducto);

	// El filtro por marca (HU-09 RF-9): las de lo que se puede listar, también agotado
	@Query("""
			select distinct p.marca from Producto p
			where p.activo = true and p.categoria.visible = true and p.marca is not null
			order by p.marca
			""")
	List<String> marcasDelCatalogo();

	boolean existsByCategoria_IdCategoria(Long idCategoria);

	long countByCategoria_IdCategoria(Long idCategoria);

	// Cuántos productos tiene cada categoría, activos o no; las que no tienen ninguno no aparecen
	@Query("select p.categoria.idCategoria as idCategoria, count(p) as productos from Producto p group by p.categoria.idCategoria")
	List<ConteoPorCategoria> contarPorCategoria();

	// Serializa los cambios de imágenes del mismo producto: el quinto lugar no se ocupa dos veces, y ningún archivo
	// queda sin una fila que lo nombre
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Producto> findConBloqueoByIdProducto(Long idProducto);

	record ConteoPorCategoria(Long idCategoria, Long productos) {
	}

	// HU-22 RF-10: los productos con alguna foto, para completar sus versiones al arrancar
	@Query("select distinct p.idProducto from Producto p join p.imagenes i")
	List<Long> idsConImagenes();
}
