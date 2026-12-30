import { ChangeDetectionStrategy, Component, input, Resource } from '@angular/core';
import { FieldTree, FormField, SchemaPathTree } from '@angular/forms/signals';

import { mensajeDelCampo } from '../api/mensajes-error';
import { reglasDelDinero } from './reglas-del-dinero';
import { DatosDePago } from '../modelos/compra';
import { NOMBRES_DE_MEDIO_DE_DEVOLUCION } from '../modelos/despacho';
import { ErrorApi } from '../modelos/error-api';
import { MedioDeDevolucion } from '../modelos/pedido';
import { CajaDeSalida, idDeCaja, OpcionDeCaja } from '../../shared/caja-de-salida/caja-de-salida';

export interface DatosDelPago {
	medio: MedioDeDevolucion | '';
	comprobante: string;
	caja: string;
}

export const SIN_PAGO: DatosDelPago = { medio: '', comprobante: '', caja: '' };
export const CAMPOS_DEL_PAGO = ['medio', 'comprobante', 'caja'] as const;

export function reglasDelPago(ruta: SchemaPathTree<DatosDelPago>): void {
	reglasDelDinero(ruta.medio, ruta.comprobante, ruta.caja, 'Elija cómo se pagó.');
}

export function comoDatosDePago({ medio, comprobante, caja }: DatosDelPago): DatosDePago {
	return {
		medio: medio as MedioDeDevolucion, // obligatorio: sin elegirlo no se llega acá
		comprobante: medio === 'TRANSFERENCIA' ? comprobante.trim() : null,
		idCaja: medio === 'EFECTIVO' ? idDeCaja(caja) : null,
	};
}

// Cómo salió el dinero, igual al registrar una compra y al pagarla (HU-32 RF-11, RF-14, RF-15) y en las devoluciones
// (HU-25 RF-3, HU-26 RF-3)
@Component({
	selector: 'app-campos-de-pago',
	imports: [CajaDeSalida, FormField],
	template: `
		<fieldset [attr.aria-describedby]="mensajeDe('medio') ? id('error-medio') : null">
			<legend>{{ leyenda() }}</legend>
			@for (medio of medios(); track medio) {
				<label class="opcion">
					<input
						type="radio"
						[id]="$first ? id('medio') : id('medio-' + medio)"
						[value]="medio"
						[formField]="campos().medio"
					/>
					{{ nombresDeMedio[medio] }}
				</label>
			}
			@if (mensajeDe('medio'); as mensaje) {
				<p class="error" [id]="id('error-medio')" role="alert">{{ mensaje }}</p>
			}
		</fieldset>
		@if (!campos().comprobante().hidden()) {
			<div class="campo">
				<label [for]="id('comprobante')">Número de comprobante</label>
				<input
					[id]="id('comprobante')"
					type="text"
					autocomplete="off"
					spellcheck="false"
					[formField]="campos().comprobante"
					[attr.aria-invalid]="mensajeDe('comprobante') ? 'true' : null"
					[attr.aria-describedby]="
						mensajeDe('comprobante') ? id('error-comprobante') : ayuda() ? id('ayuda-comprobante') : null
					"
				/>
				@if (ayuda()) {
					<p class="ayuda" [id]="id('ayuda-comprobante')">{{ ayuda() }}</p>
				}
				@if (mensajeDe('comprobante'); as mensaje) {
					<p class="error" [id]="id('error-comprobante')" role="alert">{{ mensaje }}</p>
				}
			</div>
		}
		@if (!campos().caja().hidden()) {
			<app-caja-de-salida
				[campo]="id('caja')"
				[cajas]="cajas()"
				[error]="mensajeDe('caja')"
				[formField]="campos().caja"
			/>
		}
	`,
	styleUrl: './campos-de-pago.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CamposDePago {
	// Los tres del formulario de la pantalla, que puede tener más
	readonly campos = input.required<{ readonly [C in keyof DatosDelPago]: FieldTree<DatosDelPago[C], string> }>();
	readonly cajas = input.required<Resource<readonly OpcionDeCaja[] | undefined>>();
	readonly rechazo = input.required<ErrorApi | null>();
	readonly prefijo = input.required<string>();
	readonly leyenda = input('Cómo se pagó');
	readonly medios = input<readonly MedioDeDevolucion[]>(['EFECTIVO', 'TRANSFERENCIA']);
	// Debajo del comprobante
	readonly ayuda = input('');

	protected readonly nombresDeMedio = NOMBRES_DE_MEDIO_DE_DEVOLUCION;

	protected id(nombre: string): string {
		return `${this.prefijo()}-${nombre}`;
	}

	protected mensajeDe(campo: keyof DatosDelPago): string {
		return mensajeDelCampo(this.campos()[campo](), campo, this.rechazo());
	}
}
