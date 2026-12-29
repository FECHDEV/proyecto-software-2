import { computed, Resource, Signal } from '@angular/core';

import { comoErrorApi } from '../modelos/error-api';
import { mensajeDeError } from './mensajes-error';

// El error de la lectura, con el diccionario; vacío si no hay (RF-22)
export function errorDeLectura(recurso: Resource<unknown>): Signal<string> {
	return computed(() => {
		const error = recurso.error();
		return error === undefined ? '' : mensajeDeError(comoErrorApi(error));
	});
}
