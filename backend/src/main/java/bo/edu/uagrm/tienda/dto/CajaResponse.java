package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Caja;
import bo.edu.uagrm.tienda.entity.MovimientoCaja;
import bo.edu.uagrm.tienda.entity.TipoMovimientoCaja;
import bo.edu.uagrm.tienda.entity.Usuario;

// La ficha de una caja (HU-27 RF-9, RF-15). «totales» es nulo para quien todavía no puede ver lo esperado, y entonces
// los movimientos son solo los retiros y los ingresos: con los demás bastaría sumar. sirveHoy: abierta y de hoy.
// propia: de quien pregunta, que es quien anota los movimientos
public record CajaResponse(Long idCaja, String cajero, boolean propia, LocalDateTime abierta, BigDecimal montoInicial,
		boolean sirveHoy, LocalDateTime cerrada, String cerradaPor, BigDecimal contado, BigDecimal diferencia,
		String nota, Totales totales, List<Movimiento> movimientos) {

	public record Totales(BigDecimal ventas, BigDecimal ingresos, BigDecimal retiros, BigDecimal anulaciones,
			BigDecimal devoluciones, BigDecimal compras, BigDecimal reintegros, BigDecimal esperado) {
	}

	public record Movimiento(Long idMovimientoCaja, TipoMovimientoCaja tipo, BigDecimal monto, String motivo,
			Long idPedido, Long idCompra, LocalDateTime fecha) {

		private static Movimiento from(MovimientoCaja movimiento) {
			return new Movimiento(movimiento.getIdMovimientoCaja(), movimiento.getTipo(), movimiento.getMonto(),
					movimiento.getMotivo(),
					movimiento.getPedido() == null ? null : movimiento.getPedido().getIdPedido(),
					movimiento.getCompra() == null ? null : movimiento.getCompra().getIdCompra(),
					movimiento.getFecha());
		}
	}

	public static CajaResponse from(Caja caja, boolean propia, boolean veLoEsperado, LocalDate hoy) {
		Totales totales = !veLoEsperado ? null
				: new Totales(caja.total(TipoMovimientoCaja.VENTA), caja.total(TipoMovimientoCaja.INGRESO),
						caja.total(TipoMovimientoCaja.RETIRO), caja.total(TipoMovimientoCaja.ANULACION),
						caja.total(TipoMovimientoCaja.DEVOLUCION), caja.total(TipoMovimientoCaja.COMPRA),
						caja.total(TipoMovimientoCaja.REINTEGRO), caja.esperado());
		return new CajaResponse(caja.getIdCaja(), nombre(caja.getUsuario()), propia, caja.getAbierta(),
				caja.getMontoInicial(), caja.sirveEl(hoy), caja.getCerrada(),
				caja.getCerradaPor() == null ? null : nombre(caja.getCerradaPor()), caja.getContado(),
				caja.diferencia(), caja.getNota(), totales,
				caja.getMovimientos().stream().filter(movimiento -> veLoEsperado || movimiento.getTipo().esManual())
						.map(Movimiento::from).toList());
	}

	static String nombre(Usuario usuario) {
		return usuario.getNombre() + " " + usuario.getApellido();
	}
}
