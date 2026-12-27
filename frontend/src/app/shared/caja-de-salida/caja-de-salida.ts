import { ChangeDetectionStrategy, Component, input, model, Resource } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';

import { horaCorta } from '../formato/fechas';

// «No salió de una caja»: hay que elegirlo, para que no quede así por olvido
export const NINGUNA_CAJA = 'NINGUNA';

export interface OpcionDeCaja {
	idCaja: number;
	cajero: string;
	abierta: string;
}

// Lo elegido como lo espera la API: el número de la caja, o null si no salió de ninguna
export function idDeCaja(valor: string): number | null {
	return valor === '' || valor === NINGUNA_CAJA ? null : Number(valor);
}

// De qué caja abierta salió el efectivo de una anulación o una devolución (HU-27 RF-6)
@Component({
	selector: 'app-caja-de-salida',
	template: `
		<label [for]="campo()">De qué caja salió el dinero</label>
		<select
			[id]="campo()"
			[attr.aria-invalid]="error() ? 'true' : null"
			[attr.aria-describedby]="error() ? campo() + '-error' : cajas().error() ? campo() + '-ayuda' : null"
			(change)="value.set($any($event.target).value)"
		>
			<option value="" [selected]="value() === ''">Elija una opción</option>
			@for (caja of cajas().hasValue() ? cajas().value() : []; track caja.idCaja) {
				<option [value]="caja.idCaja" [selected]="value() === '' + caja.idCaja">
					Caja de {{ caja.cajero }}, desde las {{ hora(caja) }}
				</option>
			}
			<option [value]="ninguna" [selected]="value() === ninguna">No salió de una caja</option>
		</select>
		@if (cajas().error()) {
			<p class="ayuda" [id]="campo() + '-ayuda'">
				No pudimos traer las cajas abiertas. Cierre este diálogo y vuelva a abrirlo.
			</p>
		}
		@if (error()) {
			<p class="error" [id]="campo() + '-error'" role="alert">{{ error() }}</p>
		}
	`,
	styleUrl: './caja-de-salida.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CajaDeSalida implements FormValueControl<string> {
	readonly value = model('');
	// El id del selector, para llevarle el foco
	readonly campo = input.required<string>();
	readonly cajas = input.required<Resource<readonly OpcionDeCaja[] | undefined>>();
	readonly error = input('');

	protected readonly ninguna = NINGUNA_CAJA;

	protected hora(caja: OpcionDeCaja): string {
		return horaCorta(caja.abierta.slice(11));
	}
}
