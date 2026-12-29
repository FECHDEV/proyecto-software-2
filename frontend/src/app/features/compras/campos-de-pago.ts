import { ChangeDetectionStrategy, Component, input, Resource } from '@angular/core';
import { FieldTree, FormField, SchemaPathTree } from '@angular/forms/signals';

import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { reglasDelDinero } from '../../core/formularios/reglas-del-dinero';
import { DatosDePago } from '../../core/modelos/compra';
import { NOMBRES_DE_MEDIO_DE_DEVOLUCION } from '../../core/modelos/despacho';
import { ErrorApi } from '../../core/modelos/error-api';
import { MedioDeDevolucion } from '../../core/modelos/pedido';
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

// Cómo se pagó una compra (HU-32 RF-11, RF-14, RF-15), igual al registrarla al contado y al pagar una a crédito
@Component({
	selector: 'app-campos-de-pago',
	imports: [CajaDeSalida, FormField],
	template: `
		<fieldset [attr.aria-describedby]="mensajeDe('medio') ? id('error-medio') : null">
			<legend>Cómo se pagó</legend>
			@for (medio of medios; track medio) {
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
					[attr.aria-describedby]="mensajeDe('comprobante') ? id('error-comprobante') : null"
				/>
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
	readonly campos = input.required<FieldTree<DatosDelPago>>();
	readonly cajas = input.required<Resource<readonly OpcionDeCaja[] | undefined>>();
	readonly rechazo = input.required<ErrorApi | null>();
	readonly prefijo = input.required<string>();

	protected readonly medios = ['EFECTIVO', 'TRANSFERENCIA'] as const;
	protected readonly nombresDeMedio = NOMBRES_DE_MEDIO_DE_DEVOLUCION;

	protected id(nombre: string): string {
		return `${this.prefijo()}-${nombre}`;
	}

	protected mensajeDe(campo: keyof DatosDelPago): string {
		return mensajeDelCampo(this.campos()[campo](), campo, this.rechazo());
	}
}
