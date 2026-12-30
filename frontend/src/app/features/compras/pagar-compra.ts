import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, schema } from '@angular/forms/signals';

import { CajasService } from '../../core/api/cajas.service';
import { ComprasService } from '../../core/api/compras.service';
import { DialogoDeRegistro } from '../../core/formularios/dialogo-de-registro';
import { comoErrorDeCaja } from '../../core/formularios/reglas-del-dinero';
import { Compra } from '../../core/modelos/compra';
import { ErrorApi } from '../../core/modelos/error-api';
import { precio } from '../../shared/formato/precios';
import { primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { CAMPOS_DEL_PAGO, CamposDePago, comoDatosDePago, DatosDelPago, reglasDelPago, SIN_PAGO } from '../../core/formularios/campos-de-pago';

// Registrar el pago entero de una compra «Por pagar» (HU-32 RF-13 a RF-16). Lo abre la ficha, solo para el Administrador
@Component({
	selector: 'app-pagar-compra',
	imports: [CamposDePago],
	template: `
		<button type="button" class="principal" [attr.aria-disabled]="enviando() ? 'true' : null" (click)="abrir()">
			Registrar pago
		</button>
		<dialog #dialogo aria-labelledby="titulo-pago" aria-describedby="mensaje-pago" (cancel)="cancelar($event)">
			<form (submit)="registrar($event)" novalidate>
				<h2 id="titulo-pago">Registrar el pago de {{ precio(ficha().total) }}</h2>
				<p id="mensaje-pago">Anótelo cuando ya haya pagado: el sistema no hace la transferencia.</p>
				<app-campos-de-pago [campos]="formulario" [cajas]="cajas" [rechazo]="rechazo()" [prefijo]="prefijo" />
				<div class="botones">
					<button type="button" class="secundario" [attr.aria-disabled]="enviando() ? 'true' : null" (click)="cancelar()">
						Cancelar
					</button>
					<button type="submit" class="principal" [attr.aria-disabled]="enviando() ? 'true' : null">
						{{ enviando() ? 'Registrando…' : 'Registrar' }}
					</button>
				</div>
			</form>
		</dialog>
	`,
	styleUrl: './dialogo-de-compra.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagarCompra extends DialogoDeRegistro<DatosDelPago, Compra> {
	private readonly compras = inject(ComprasService);

	protected readonly prefijo = 'pago';
	protected readonly datos = signal(SIN_PAGO);
	protected readonly formulario = form(this.datos, schema<DatosDelPago>(reglasDelPago));
	protected readonly cajas = inject(CajasService).abiertas(signal(true));
	protected readonly precio = precio;

	protected vaciar(): void {
		this.formulario().reset(SIN_PAGO);
	}

	protected override abrir(): void {
		this.cajas.reload(); // pudo abrirse o cerrarse alguna
		super.abrir();
	}

	protected pedir({ idCompra }: Compra, datos: DatosDelPago): Promise<Compra> {
		return this.compras.pagar(idCompra, comoDatosDePago(datos));
	}

	protected primerError(): string | null {
		return CAMPOS_DEL_PAGO.find((campo) => this.formulario[campo]().invalid()) ?? null;
	}

	protected campoRechazado(error: ErrorApi): string | null {
		return primerCampoRechazado(CAMPOS_DEL_PAGO, error.errores);
	}

	protected override alRechazar(compra: Compra, motivo: ErrorApi): void {
		const error = comoErrorDeCaja(motivo);
		if (this.campoRechazado(error) === 'caja') {
			this.formulario.caja().reset('');
			this.cajas.reload();
		}
		super.alRechazar(compra, error);
	}
}
