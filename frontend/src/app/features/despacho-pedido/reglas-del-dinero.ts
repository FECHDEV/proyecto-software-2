import { hidden, required, SchemaPath } from '@angular/forms/signals';

import { MedioDeDevolucion } from '../../core/modelos/pedido';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

const FALTA_EL_COMPROBANTE = 'Escriba el número de comprobante de la transferencia.';

// Cómo se devolvió el dinero, igual en los dos diálogos de la ficha (HU-25 RF-3, HU-26 RF-3). En efectivo, el
// comprobante no se pide ni cuenta
export function reglasDelDinero(medio: SchemaPath<MedioDeDevolucion | ''>, comprobante: SchemaPath<string>): void {
	required(medio, { message: 'Elija cómo se devolvió el dinero.' });
	hidden(comprobante, ({ valueOf }) => valueOf(medio) !== 'TRANSFERENCIA');
	required(comprobante, { message: FALTA_EL_COMPROBANTE });
	sinEspaciosSolos(comprobante, FALTA_EL_COMPROBANTE);
	hastaCaracteres(comprobante, 60, 'El comprobante admite hasta 60 caracteres.');
}
