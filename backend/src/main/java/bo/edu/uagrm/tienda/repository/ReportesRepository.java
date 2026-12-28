package bo.edu.uagrm.tienda.repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import bo.edu.uagrm.tienda.dto.reportes.CategoriaFila;
import bo.edu.uagrm.tienda.dto.reportes.CompraFila;
import bo.edu.uagrm.tienda.dto.reportes.CompradorFila;
import bo.edu.uagrm.tienda.dto.reportes.DescuentosFila;
import bo.edu.uagrm.tienda.dto.reportes.DevolucionesFila;
import bo.edu.uagrm.tienda.dto.reportes.EmpleadoFila;
import bo.edu.uagrm.tienda.dto.reportes.EstadoFila;
import bo.edu.uagrm.tienda.dto.reportes.LineasFila;
import bo.edu.uagrm.tienda.dto.reportes.PerdidoFila;
import bo.edu.uagrm.tienda.dto.reportes.UltimaVentaFila;
import bo.edu.uagrm.tienda.dto.reportes.VentaFila;
import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.EstadoCuenta;
import bo.edu.uagrm.tienda.entity.EstadoPedido;
import bo.edu.uagrm.tienda.entity.Pedido;
import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.TipoCliente;

// Las sumas de los reportes (HU-18). La base agrupa; ReportesService arma las secciones en Java, así el mismo código
// vale en H2 y en MySQL (decisiones del plan). Un tipo o un canal nulo no filtra. El fin del período queda afuera. Una
// venta del mostrador puede no tener cliente (HU-23): left join, y el consumidor final cuenta como «Público general»
public interface ReportesRepository extends Repository<Pedido, Long> {

	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.VentaFila(p.idPedido, p.pagado, p.total, coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL), p.canal,
				p.medioPago)
			from Pedido p left join p.usuario u
			where p.estado in :estados and p.pagado >= :inicio and p.pagado < :fin
				and (:tipo is null or coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL) = :tipo) and (:canal is null or p.canal = :canal)""")
	List<VentaFila> pagados(@Param("estados") Collection<EstadoPedido> estados, @Param("inicio") LocalDateTime inicio,
			@Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo, @Param("canal") Canal canal);

	// El margen solo con las líneas que guardaron costo (RF-8): lo demás va a sinCosto
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.LineasFila(l.producto.idProducto, sum(l.cantidad), sum(l.subtotal),
				sum(case when l.costo is not null then l.subtotal - l.costo * l.cantidad else cast(0 as BigDecimal) end),
				sum(case when l.costo is null then l.subtotal else cast(0 as BigDecimal) end))
			from LineaPedido l join l.pedido p left join p.usuario u
			where p.estado in :estados and p.pagado >= :inicio and p.pagado < :fin
				and (:tipo is null or coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL) = :tipo) and (:canal is null or p.canal = :canal)
			group by l.producto.idProducto""")
	List<LineasFila> lineasPorProducto(@Param("estados") Collection<EstadoPedido> estados,
			@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo,
			@Param("canal") Canal canal);

	// HU-18 RF-23: lo que compró cada cuenta en el período; el consumidor final no tiene cuenta y queda fuera del join
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.CompradorFila(u.idUsuario, count(p), sum(p.total),
				min(p.pagado), max(p.pagado),
				count(case when p.canal = bo.edu.uagrm.tienda.entity.Canal.EN_LINEA then 1 end),
				count(case when p.canal = bo.edu.uagrm.tienda.entity.Canal.TIENDA then 1 end))
			from Pedido p join p.usuario u
			where p.estado in :estados and p.pagado >= :inicio and p.pagado < :fin
				and (:tipo is null or u.tipoCliente = :tipo) and (:canal is null or p.canal = :canal)
			group by u.idUsuario""")
	List<CompradorFila> compradores(@Param("estados") Collection<EstadoPedido> estados,
			@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo,
			@Param("canal") Canal canal);

	// HU-30 RF-6: las cuentas que ya habían comprado antes del período, en cualquier canal
	@Query("""
			select distinct u.idUsuario from Pedido p join p.usuario u
			where p.estado in :estados and p.pagado < :inicio""")
	Set<Long> compraronAntes(@Param("estados") Collection<EstadoPedido> estados, @Param("inicio") LocalDateTime inicio);

	// HU-30 RF-2, RF-3: lo que cobró cada persona en el mostrador. estados son las ventas y las anuladas, que van aparte
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.EmpleadoFila(v.idUsuario,
				count(case when p.estado <> bo.edu.uagrm.tienda.entity.EstadoPedido.ANULADO then 1 end),
				sum(case when p.estado <> bo.edu.uagrm.tienda.entity.EstadoPedido.ANULADO and p.medioPago = bo.edu.uagrm.tienda.entity.MedioPago.EFECTIVO then p.total else cast(0 as BigDecimal) end),
				sum(case when p.estado <> bo.edu.uagrm.tienda.entity.EstadoPedido.ANULADO and p.medioPago = bo.edu.uagrm.tienda.entity.MedioPago.QR then p.total else cast(0 as BigDecimal) end),
				count(case when p.estado = bo.edu.uagrm.tienda.entity.EstadoPedido.ANULADO then 1 end),
				sum(case when p.estado = bo.edu.uagrm.tienda.entity.EstadoPedido.ANULADO then p.total else cast(0 as BigDecimal) end))
			from Pedido p join p.vendidoPor v left join p.usuario u
			where p.estado in :estados and p.pagado >= :inicio and p.pagado < :fin
				and (:tipo is null or coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL) = :tipo) and (:canal is null or p.canal = :canal)
			group by v.idUsuario""")
	List<EmpleadoFila> porEmpleado(@Param("estados") Collection<EstadoPedido> estados,
			@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo,
			@Param("canal") Canal canal);

	// HU-24 RF-19: las líneas con descuento de lo vendido en el período, con los mismos filtros que lo demás
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.DescuentosFila(count(distinct p.idPedido),
				coalesce(sum(l.subtotal), 0), coalesce(sum(l.descontado), 0))
			from LineaPedido l join l.pedido p left join p.usuario u
			where l.descuento is not null and p.estado in :estados and p.pagado >= :inicio and p.pagado < :fin
				and (:tipo is null or coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL) = :tipo) and (:canal is null or p.canal = :canal)""")
	DescuentosFila descuentos(@Param("estados") Collection<EstadoPedido> estados, @Param("inicio") LocalDateTime inicio,
			@Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo, @Param("canal") Canal canal);

	// HU-26 RF-14: por la fecha de la devolución, no la de la venta, con los mismos filtros
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.DevolucionesFila(count(distinct d.idDevolucion),
				coalesce(sum(x.importe), 0),
				coalesce(sum(case when l.costo is not null then x.importe - l.costo * x.cantidad else cast(0 as BigDecimal) end), 0),
				coalesce(sum(case when l.costo is null then x.importe else cast(0 as BigDecimal) end), 0))
			from LineaDevolucion x join x.devolucion d join x.linea l join d.pedido p left join p.usuario u
			where d.fecha >= :inicio and d.fecha < :fin
				and (:tipo is null or coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL) = :tipo) and (:canal is null or p.canal = :canal)""")
	DevolucionesFila devoluciones(@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin,
			@Param("tipo") TipoCliente tipo, @Param("canal") Canal canal);

	// La categoría actual del producto (RF-14), de mayor a menor importe
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.CategoriaFila(c.nombre, sum(l.subtotal), count(distinct p.idPedido),
				sum(case when l.costo is not null then l.subtotal - l.costo * l.cantidad else cast(0 as BigDecimal) end),
				sum(case when l.costo is null then l.subtotal else cast(0 as BigDecimal) end))
			from LineaPedido l join l.pedido p left join p.usuario u join l.producto pr join pr.categoria c
			where p.estado in :estados and p.pagado >= :inicio and p.pagado < :fin
				and (:tipo is null or coalesce(u.tipoCliente, bo.edu.uagrm.tienda.entity.TipoCliente.PUBLICO_GENERAL) = :tipo) and (:canal is null or p.canal = :canal)
			group by c.idCategoria, c.nombre
			order by sum(l.subtotal) desc, c.nombre""")
	List<CategoriaFila> porCategoria(@Param("estados") Collection<EstadoPedido> estados,
			@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo,
			@Param("canal") Canal canal);

	// Por la fecha de confirmación, no la del pago: un pedido perdido no tiene pago (RF-17). Solo los pedidos en línea:
	// una venta del mostrador cancelada o vencida no es un pedido perdido (HU-23 RF-21); con el canal TIENDA, nada
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.EstadoFila(p.estado, count(p), sum(p.total))
			from Pedido p join p.usuario u
			where p.confirmado >= :inicio and p.confirmado < :fin and (:tipo is null or u.tipoCliente = :tipo)
				and p.canal = bo.edu.uagrm.tienda.entity.Canal.EN_LINEA and (:canal is null or p.canal = :canal)
			group by p.estado""")
	List<EstadoFila> confirmadosPorEstado(@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin,
			@Param("tipo") TipoCliente tipo, @Param("canal") Canal canal);

	// RF-18: por la fecha de confirmación, como los perdidos del resumen, y también solo en línea (HU-23 RF-21)
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.PerdidoFila(l.producto.idProducto, sum(l.cantidad), sum(l.subtotal))
			from LineaPedido l join l.pedido p join p.usuario u
			where p.estado in :estados and p.confirmado >= :inicio and p.confirmado < :fin
				and (:tipo is null or u.tipoCliente = :tipo)
				and p.canal = bo.edu.uagrm.tienda.entity.Canal.EN_LINEA and (:canal is null or p.canal = :canal)
			group by l.producto.idProducto""")
	List<PerdidoFila> perdidosPorProducto(@Param("estados") Collection<EstadoPedido> estados,
			@Param("inicio") LocalDateTime inicio, @Param("fin") LocalDateTime fin, @Param("tipo") TipoCliente tipo,
			@Param("canal") Canal canal);

	// RF-13: la última venta de cada producto que se vendió alguna vez
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.UltimaVentaFila(l.producto.idProducto, max(p.pagado))
			from LineaPedido l join l.pedido p
			where p.estado in :estados and (:canal is null or p.canal = :canal)
			group by l.producto.idProducto""")
	List<UltimaVentaFila> ultimasVentas(@Param("estados") Collection<EstadoPedido> estados,
			@Param("canal") Canal canal);

	// RF-16: las cuentas activas del rol dado que compraron alguna vez, pero no desde el límite. HU-23 RF-36: el canal
	// solo elige a quién mirar (los que compraron alguna vez en él); la última compra, los pedidos y el total son de
	// todos los canales, así nadie queda inactivo por haber comprado en el otro
	@Query("""
			select new bo.edu.uagrm.tienda.dto.reportes.CompraFila(u.idUsuario, max(p.pagado), count(p), sum(p.total))
			from Pedido p join p.usuario u
			where p.estado in :estados and u.rol = :rol and u.estado = :cuenta
				and (:tipo is null or u.tipoCliente = :tipo)
				and (:canal is null or exists (select 1 from Pedido q where q.usuario = u and q.canal = :canal
					and q.estado in :estados))
			group by u.idUsuario
			having max(p.pagado) <= :limite""")
	List<CompraFila> comprasHasta(@Param("estados") Collection<EstadoPedido> estados, @Param("rol") Rol rol,
			@Param("cuenta") EstadoCuenta cuenta, @Param("tipo") TipoCliente tipo, @Param("canal") Canal canal,
			@Param("limite") LocalDateTime limite);
}
