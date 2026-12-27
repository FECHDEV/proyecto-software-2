import { CajaEnLista } from '../../core/modelos/caja';
import { precio } from '../../shared/formato/precios';

export interface EstadoDeCaja {
	texto: string;
	tono: 'aviso' | 'exito' | 'neutro' | 'error';
}

// Cómo está una caja, igual en la lista y en la ficha (HU-27 RF-13, RF-15)
export function estadoDeCaja({
	cerrada,
	sirveHoy,
	diferencia,
}: Pick<CajaEnLista, 'cerrada' | 'sirveHoy' | 'diferencia'>): EstadoDeCaja {
	if (cerrada === null || diferencia === null) {
		return sirveHoy ? { texto: 'Abierta', tono: 'neutro' } : { texto: 'Sin cerrar', tono: 'aviso' };
	}
	if (diferencia === 0) {
		return { texto: 'Cuadra', tono: 'exito' };
	}
	return diferencia < 0
		? { texto: `Faltante ${precio(-diferencia)}`, tono: 'error' }
		: { texto: `Sobrante ${precio(diferencia)}`, tono: 'aviso' };
}
