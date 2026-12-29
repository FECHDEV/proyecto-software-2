import { CompraEnLista, EstadoDeCompra } from '../../core/modelos/compra';

const ESTADOS: Record<EstadoDeCompra, { texto: string; tono: string }> = {
	POR_PAGAR: { texto: 'Por pagar', tono: 'aviso' },
	PAGADA: { texto: 'Pagada', tono: 'exito' },
	ANULADA: { texto: 'Anulada', tono: 'neutro' },
};

// Cómo está una compra, igual en la lista y en la ficha (HU-32 RF-17)
export function estadoDeCompra({
	estado,
	vencida,
}: Pick<CompraEnLista, 'estado' | 'vencida'>): { texto: string; tono: string } {
	return vencida ? { texto: 'Vencida', tono: 'error' } : ESTADOS[estado];
}
