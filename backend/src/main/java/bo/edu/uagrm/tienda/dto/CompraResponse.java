package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Compra;
import bo.edu.uagrm.tienda.entity.EstadoCompra;
import bo.edu.uagrm.tienda.entity.LineaCompra;
import bo.edu.uagrm.tienda.entity.MedioDevolucion;
import bo.edu.uagrm.tienda.entity.MovimientoCaja;
import bo.edu.uagrm.tienda.entity.TipoMovimientoCaja;
import bo.edu.uagrm.tienda.entity.UnidadVenta;

// La ficha de una compra (HU-32 RF-23). pago y anulacion son nulos si no los tiene
public record CompraResponse(Long idCompra, LocalDateTime fecha, String registradaPor, Long idProveedor,
		String proveedor, String factura, String nota, BigDecimal total, EstadoCompra estado, LocalDate vence,
		boolean vencida, List<Linea> lineas, Pago pago, Anulacion anulacion) {

	public record Linea(Long idProducto, String nombre, UnidadVenta unidad, BigDecimal cantidad, BigDecimal costo,
			BigDecimal importe) {

		private static Linea from(LineaCompra linea) {
			return new Linea(linea.getProducto().getIdProducto(), linea.getNombre(), linea.getUnidad(),
					linea.getCantidad(), linea.getCosto(), linea.getImporte());
		}
	}

	// cajero: de quién era la caja de la que salió; nulo si no salió de una. vuelveALaCaja: si se anulara ahora, el
	// dinero vuelve a esa caja (RF-21)
	public record Pago(LocalDateTime fecha, String por, MedioDevolucion medio, String comprobante, String cajero,
			boolean vuelveALaCaja) {
	}

	// volvioALaCaja: el dinero volvió a la caja de la que había salido
	public record Anulacion(LocalDateTime fecha, String por, String motivo, boolean volvioALaCaja) {
	}

	// Lee el proveedor, los usuarios y las líneas: dentro de la transacción
	public static CompraResponse from(Compra compra, List<MovimientoCaja> enLaCaja, LocalDate hoy) {
		MovimientoCaja salida = de(enLaCaja, TipoMovimientoCaja.COMPRA);
		Pago pago = compra.getPagada() == null ? null
				: new Pago(compra.getPagada(), CajaResponse.nombre(compra.getPagadaPor()), compra.getMedio(),
						compra.getComprobante(), salida == null ? null : CajaResponse.nombre(salida.getCaja().getUsuario()),
						compra.getEstado() == EstadoCompra.PAGADA && salida != null && salida.getCaja().sirveEl(hoy));
		Anulacion anulacion = compra.getAnulada() == null ? null
				: new Anulacion(compra.getAnulada(), CajaResponse.nombre(compra.getAnuladaPor()),
						compra.getMotivoAnulacion(), de(enLaCaja, TipoMovimientoCaja.REINTEGRO) != null);
		return new CompraResponse(compra.getIdCompra(), compra.getFecha(),
				CajaResponse.nombre(compra.getRegistradaPor()), compra.getProveedor().getIdProveedor(),
				compra.getProveedor().getNombre(), compra.getFactura(), compra.getNota(), compra.getTotal(),
				compra.getEstado(), compra.getVence(), compra.vencida(hoy),
				compra.getLineas().stream().map(Linea::from).toList(), pago, anulacion);
	}

	private static MovimientoCaja de(List<MovimientoCaja> movimientos, TipoMovimientoCaja tipo) {
		return movimientos.stream().filter(movimiento -> movimiento.getTipo() == tipo).findFirst().orElse(null);
	}
}
