import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { ReportesService } from '../../core/api/reportes.service';
import { ClienteQueCompra, FiltrosDeReportes, GRUPOS } from '../../core/modelos/reportes';
import { NOMBRES_DE_TIPO } from '../../core/modelos/usuario';
import { fechaCorta } from '../../shared/formato/fechas';
import { cantidad, precio } from '../../shared/formato/precios';
import { errorDeLectura, soloDelPeriodo, ultimoValor } from './lectura';
import { Paginador } from './paginador';

// Los clientes que compraron en el período, del que más gastó al que menos, con el contacto para atenderlos
// (HU-18 RF-23 a RF-25), y cuántos son nuevos (HU-30 RF-6 a RF-8). El consumidor final del mostrador no tiene cuenta y no aparece
@Component({
	selector: 'app-reportes-compradores',
	imports: [Paginador],
	templateUrl: './reportes-compradores.html',
	styleUrl: './reportes-compradores.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesCompradores {
	readonly filtros = input.required<FiltrosDeReportes>();
	readonly cambiar = output<Partial<FiltrosDeReportes>>();

	private readonly reportes = inject(ReportesService);
	protected readonly recursoDelResumen = this.reportes.resumenDeCompradores(soloDelPeriodo(this.filtros));
	protected readonly resumen = ultimoValor(this.recursoDelResumen);
	protected readonly recurso = this.reportes.compradores(this.filtros);
	protected readonly pagina = ultimoValor(this.recurso);
	// Si falla cualquiera de las dos lecturas, se dice, como en «Pedidos perdidos»
	protected readonly errorDelResumen = errorDeLectura(this.recursoDelResumen);
	protected readonly errorDeLaLista = errorDeLectura(this.recurso);
	protected readonly errorDeCarga = computed(() => this.errorDelResumen() || this.errorDeLaLista());

	// Solo lo que falló: la otra lectura ya está
	protected reintentar(): void {
		if (this.errorDelResumen()) {
			this.recursoDelResumen.reload();
		}
		if (this.errorDeLaLista()) {
			this.recurso.reload();
		}
	}

	protected readonly grupos = GRUPOS;
	// HU-30 RF-10
	protected readonly sinNadie = computed(() => {
		const { grupo, tipo, canal } = this.filtros();
		const cuando = tipo === null && canal === null ? 'en este período' : 'en este período con los filtros elegidos';
		switch (grupo) {
			case 'NUEVOS':
				return `Ningún cliente nuevo compró ${cuando}.`;
			case 'RECURRENTES':
				return `Ningún cliente que ya compraba volvió a comprar ${cuando}.`;
			case null:
				return `Ningún cliente con cuenta compró ${cuando}.`;
		}
	});

	protected readonly nombresDeTipo = NOMBRES_DE_TIPO;
	protected readonly precio = precio;

	// RF-23: en qué canal compró en el período
	protected canal(fila: ClienteQueCompra): string {
		if (fila.enLinea > 0 && fila.enTienda > 0) {
			return 'Los dos';
		}
		return fila.enTienda > 0 ? 'En tienda' : 'En línea';
	}

	protected readonly fecha = fechaCorta;

	// RF-24
	protected cadaCuanto(fila: ClienteQueCompra): string {
		if (fila.diasEntreCompras === null) {
			return 'Una sola compra';
		}
		if (fila.diasEntreCompras === 0) {
			return 'El mismo día';
		}
		return fila.diasEntreCompras === 1 ? 'Cada día' : `Cada ${cantidad(fila.diasEntreCompras)} días`;
	}
}
