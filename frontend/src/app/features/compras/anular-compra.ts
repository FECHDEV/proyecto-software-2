import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, FormField, required, schema } from '@angular/forms/signals';

import { ComprasService } from '../../core/api/compras.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { DialogoDeRegistro } from '../../core/formularios/dialogo-de-registro';
import { Compra } from '../../core/modelos/compra';
import { ErrorApi, errorDelCampo } from '../../core/modelos/error-api';
import { precio } from '../../shared/formato/precios';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

interface DatosDeAnulacion {
	motivo: string;
}

const VACIO: DatosDeAnulacion = { motivo: '' };
const FALTA_EL_MOTIVO = 'Escriba por qué se anula.';

const ESQUEMA = schema<DatosDeAnulacion>((ruta) => {
	required(ruta.motivo, { message: FALTA_EL_MOTIVO });
	sinEspaciosSolos(ruta.motivo, FALTA_EL_MOTIVO);
	hastaCaracteres(ruta.motivo, 200, 'El motivo admite hasta 200 caracteres.');
});

// Anular entera una compra mal registrada (HU-32 RF-18 a RF-21). Lo abre la ficha, solo para el Administrador
@Component({
	selector: 'app-anular-compra',
	imports: [FormField],
	template: `
		<button type="button" class="secundario" [attr.aria-disabled]="enviando() ? 'true' : null" (click)="abrir()">
			Anular compra
		</button>
		<dialog #dialogo aria-labelledby="titulo-anulacion" aria-describedby="mensaje-anulacion" (cancel)="cancelar($event)">
			<form (submit)="registrar($event)" novalidate>
				<h2 id="titulo-anulacion">¿Anular la compra N.º&nbsp;{{ ficha().idCompra }}?</h2>
				<div id="mensaje-anulacion">
					<p>
						El stock baja lo que había sumado, y el costo vuelve al de antes si nadie lo cambió. No se puede deshacer.
					</p>
					@if (dinero()) {
						<p>{{ dinero() }}</p>
					}
				</div>
				<div class="campo">
					<label for="anulacion-motivo">Motivo</label>
					<textarea
						id="anulacion-motivo"
						rows="2"
						[formField]="formulario.motivo"
						[attr.aria-invalid]="mensaje() ? 'true' : null"
						[attr.aria-describedby]="mensaje() ? 'error-motivo' : null"
					></textarea>
					@if (mensaje()) {
						<p class="error" id="error-motivo" role="alert">{{ mensaje() }}</p>
					}
				</div>
				<div class="botones">
					<button type="button" class="secundario" [attr.aria-disabled]="enviando() ? 'true' : null" (click)="cancelar()">
						No anular
					</button>
					<button type="submit" class="principal" [attr.aria-disabled]="enviando() ? 'true' : null">
						{{ enviando() ? 'Anulando…' : 'Anular' }}
					</button>
				</div>
			</form>
		</dialog>
	`,
	styleUrl: './dialogo-de-compra.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnularCompra extends DialogoDeRegistro<DatosDeAnulacion, Compra> {
	private readonly compras = inject(ComprasService);

	protected readonly prefijo = 'anulacion';
	protected readonly datos = signal(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);
	protected readonly mensaje = computed(() => mensajeDelCampo(this.formulario.motivo(), 'motivo', this.rechazo()));

	// RF-21: qué pasa con lo que ya se pagó
	protected readonly dinero = computed(() => {
		const { pago, total } = this.ficha();
		if (pago === null) {
			return '';
		}
		return pago.vuelveALaCaja
			? `Los ${precio(total)} vuelven a la caja de ${pago.cajero}.`
			: `Los ${precio(total)} que se pagaron no vuelven a ninguna caja: arréglelo con el proveedor.`;
	});

	protected vaciar(): void {
		this.formulario().reset(VACIO);
	}

	protected pedir({ idCompra }: Compra, { motivo }: DatosDeAnulacion): Promise<Compra> {
		return this.compras.anular(idCompra, motivo.trim());
	}

	protected primerError(): string | null {
		return this.formulario().invalid() ? 'motivo' : null;
	}

	protected campoRechazado(error: ErrorApi): string | null {
		return errorDelCampo(error, 'motivo') === null ? null : 'motivo';
	}
}
