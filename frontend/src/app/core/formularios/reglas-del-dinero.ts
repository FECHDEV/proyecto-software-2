import { mensajeDeError } from '../api/mensajes-error';
import { ErrorApi } from '../modelos/error-api';
import { hidden, required, SchemaPath } from '@angular/forms/signals';

import { MedioDeDevolucion } from '../modelos/pedido';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

const FALTA_EL_COMPROBANTE = 'Escriba el número de comprobante de la transferencia.';

// Cómo salió el dinero, igual en las devoluciones (HU-25 RF-3, HU-26 RF-3) y en las compras (HU-32 RF-11, RF-14,
// RF-15). En efectivo, el comprobante no se pide ni cuenta
export function reglasDelDinero(
	medio: SchemaPath<MedioDeDevolucion | ''>,
	comprobante: SchemaPath<string>,
	caja: SchemaPath<string>,
	faltaElMedio = 'Elija cómo se devolvió el dinero.',
): void {
	required(medio, { message: faltaElMedio });
	hidden(comprobante, ({ valueOf }) => valueOf(medio) !== 'TRANSFERENCIA');
	required(comprobante, { message: FALTA_EL_COMPROBANTE });
	sinEspaciosSolos(comprobante, FALTA_EL_COMPROBANTE);
	hastaCaracteres(comprobante, 60, 'El comprobante admite hasta 60 caracteres.');
	// HU-27 RF-6
	hidden(caja, ({ valueOf }) => valueOf(medio) !== 'EFECTIVO');
	required(caja, { message: 'Elija de qué caja salió el dinero.' });
}

// HU-27 RF-7: la caja elegida se cerró mientras tanto. Se corrige en su campo, sin perder lo cargado en el diálogo
export function comoErrorDeCaja(error: ErrorApi): ErrorApi {
	return error.codigo === 'CAJA_NO_DISPONIBLE'
		? { ...error, errores: [{ campo: 'caja', mensaje: mensajeDeError(error) }] }
		: error;
}
