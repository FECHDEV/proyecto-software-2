import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { CajasService } from '../../core/api/cajas.service';
import { mensajeDeError } from '../../core/api/mensajes-error';
import { comoErrorApi } from '../../core/modelos/error-api';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';
import { FichaDeCaja } from './ficha-de-caja';

// La ficha de una caja (HU-27 RF-15): su cierre, o para que el Administrador cierre la de otro (RF-13). La que no se
// puede ver responde 404, como la que no existe (RF-16)
@Component({
	selector: 'app-caja-ficha',
	imports: [FichaDeCaja, RouterLink],
	template: `
		@if (noEncontrada()) {
			<h1>No encontramos esa caja</h1>
		} @else if (errorDeCarga()) {
			<h1>Caja</h1>
			<div class="tarjeta-error">
				<p class="aviso" role="alert">{{ errorDeCarga() }}</p>
				<button type="button" class="secundario" (click)="recurso.reload()">Reintentar</button>
			</div>
		} @else if (caja(); as caja) {
			<h1>Caja N.º&nbsp;{{ caja.idCaja }}</h1>
			<app-ficha-de-caja [caja]="caja" (cambio)="recurso.value.set($event)" (desactualizada)="recurso.reload()" />
		} @else {
			<p class="cargando" role="status">Cargando la caja…</p>
		}
		<a class="salida" routerLink="/caja">Ver las cajas</a>
	`,
	styleUrl: './caja-ficha.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CajaFichaPage {
	private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
	private readonly idCaja = computed(() => idDeLaUrl(this.parametros().get('id')));

	protected readonly recurso = inject(CajasService).caja(this.idCaja);
	protected readonly caja = computed(() => (this.recurso.hasValue() ? this.recurso.value() : undefined));
	private readonly error = computed(() => {
		const error = this.recurso.error();
		return error === undefined ? null : comoErrorApi(error);
	});
	protected readonly noEncontrada = computed(() => this.idCaja() === null || this.error()?.status === 404);
	protected readonly errorDeCarga = computed(() => mensajeDeError(this.error()));
}
