import { HttpResourceRef } from '@angular/common/http';
import { computed, linkedSignal, Signal } from '@angular/core';

import { mensajeDeError } from '../../core/api/mensajes-error';
import { comoErrorApi } from '../../core/modelos/error-api';
import { FiltrosDeReportes } from '../../core/modelos/reportes';

// Lo que muestra una sección de los reportes mientras su lectura cambia: queda
// lo último que se mostró hasta que llega lo nuevo, así no parpadea al cambiar
// de página o de período (como la lista de pedidos de HU-17)
export function ultimoValor<T>(recurso: HttpResourceRef<T | undefined>): Signal<T | undefined> {
	return linkedSignal<T | undefined, T | undefined>({
		source: () => (recurso.hasValue() ? recurso.value() : undefined),
		computation: (valor, previo) => valor ?? previo?.value,
	});
}

// Las cifras de arriba de una lista: solo se vuelven a pedir con otro período, tipo o canal, no al pasar de página
export function soloDelPeriodo(filtros: Signal<FiltrosDeReportes>): Signal<FiltrosDeReportes> {
	return computed(() => filtros(), {
		equal: (a, b) => a.desde === b.desde && a.hasta === b.hasta && a.tipo === b.tipo && a.canal === b.canal,
	});
}

// «Reintentar» con dos lecturas: solo la que falló, la otra ya está
export function reintentarLoQueFallo(...recursos: HttpResourceRef<unknown>[]): void {
	recursos.filter((recurso) => recurso.error() !== undefined).forEach((recurso) => recurso.reload());
}

// Lo que sigue a «No hubo … en este período»: si hay un filtro, pudo dejar la lista vacía él y no el período
export function conFiltros({ tipo, canal }: Pick<FiltrosDeReportes, 'tipo' | 'canal'>): string {
	return tipo === null && canal === null ? '' : ' con los filtros elegidos';
}

// El error de la lectura, con el diccionario; vacío si no hay (RF-22)
export function errorDeLectura(recurso: HttpResourceRef<unknown>): Signal<string> {
	return computed(() => {
		const error = recurso.error();
		return error === undefined ? '' : mensajeDeError(comoErrorApi(error));
	});
}
