import { descripcionDeMovimiento, Movimiento } from './inventario';

function movimiento(cambios: Partial<Movimiento>): Movimiento {
  return {
    idMovimiento: 1,
    fecha: '2026-10-19T10:00:00',
    tipo: 'ENTRADA',
    motivo: null,
    cantidad: 10,
    stockResultante: 10,
    usuario: 'Ana Paz',
    nota: null,
    idPedido: null,
    idCompra: null,
    contado: null,
    comprometido: null,
    canal: null,
    estadoPedido: null,
    ...cambios,
  };
}

describe('descripcionDeMovimiento', () => {
  // HU-08 RF-11
  it('nombra la entrada y el ajuste con su motivo', () => {
    expect(descripcionDeMovimiento(movimiento({}))).toBe('Entrada');
    expect(descripcionDeMovimiento(movimiento({ tipo: 'AJUSTE', motivo: 'MERMA' }))).toBe('Ajuste · Daño o merma');
  });

  // HU-12 RF-14
  it('los movimientos de pedido tienen su texto con el número', () => {
    expect(descripcionDeMovimiento(movimiento({ tipo: 'RESERVA', cantidad: -2, idPedido: 12 }))).toBe(
      'Reserva por pedido N.º 12',
    );
    expect(descripcionDeMovimiento(movimiento({ tipo: 'LIBERACION', cantidad: 2, idPedido: 12 }))).toBe(
      'Liberación por pedido N.º 12',
    );
  });

  // HU-23 (decisiones de la historia): la venta del mostrador y su anulación se nombran por lo que son
  it('movimientosDeVentaYAnulacion', () => {
    const deVenta = { idPedido: 31, canal: 'TIENDA' as const };
    expect(descripcionDeMovimiento(movimiento({ ...deVenta, tipo: 'RESERVA', estadoPedido: 'ENTREGADO' }))).toBe(
      'Venta en tienda N.º 31',
    );
    expect(descripcionDeMovimiento(movimiento({ ...deVenta, tipo: 'LIBERACION', estadoPedido: 'ANULADO' }))).toBe(
      'Anulación de venta N.º 31',
    );
    // Un QR cancelado o vencido en el mostrador: el stock volvió, sin anulación
    expect(descripcionDeMovimiento(movimiento({ ...deVenta, tipo: 'LIBERACION', estadoPedido: 'CANCELADO' }))).toBe(
      'Liberación por venta en tienda N.º 31',
    );
    // Revisión de código: la reserva de un QR que no se pagó, o que espera el pago, no fue una venta
    for (const estadoPedido of ['PENDIENTE_PAGO', 'CANCELADO', 'VENCIDO'] as const) {
      expect(descripcionDeMovimiento(movimiento({ ...deVenta, tipo: 'RESERVA', estadoPedido }))).toBe(
        'Reserva por venta en tienda N.º 31',
      );
    }
    for (const estadoPedido of ['PAGADO', 'ANULADO', 'PAGO_A_DEVOLVER', 'PAGO_DEVUELTO', 'DEVUELTO'] as const) {
      expect(descripcionDeMovimiento(movimiento({ ...deVenta, tipo: 'RESERVA', estadoPedido }))).toBe(
        'Venta en tienda N.º 31',
      );
    }
    // HU-26 RF-6
    expect(descripcionDeMovimiento(movimiento({ ...deVenta, tipo: 'DEVOLUCION', estadoPedido: 'ENTREGADO' }))).toBe(
      'Devolución de venta N.º 31',
    );
    expect(
      descripcionDeMovimiento(
        movimiento({ ...deVenta, canal: 'EN_LINEA', tipo: 'DEVOLUCION', estadoPedido: 'DEVUELTO' }),
      ),
    ).toBe('Devolución de pedido N.º 31');
  });
});
