import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { ReportesService } from '../../core/api/reportes.service';
import { FiltrosDeReportes } from '../../core/modelos/reportes';
import { precio } from '../../shared/formato/precios';
import { cantidadConUnidad, porcentaje } from './formato';
import { conFiltros, reintentarLoQueFallo, soloDelPeriodo, ultimoValor } from './lectura';
import { Paginador } from './paginador';

// Los pedidos que vencieron o se cancelaron en el período, la parte de los
// confirmados que se vendió y los productos que tenían (HU-18 RF-17, RF-18)
@Component({
	selector: 'app-reportes-perdidos',
	imports: [Paginador],
	templateUrl: './reportes-perdidos.html',
	styleUrl: './reportes-perdidos.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesPerdidos {
	readonly filtros = input.required<FiltrosDeReportes>();
	readonly cambiar = output<Partial<FiltrosDeReportes>>();

	private readonly reportes = inject(ReportesService);
	protected readonly recursoDelResumen = this.reportes.resumenDePerdidos(soloDelPeriodo(this.filtros));
	protected readonly resumen = ultimoValor(this.recursoDelResumen);
	protected readonly recurso = this.reportes.perdidos(this.filtros);
	protected readonly pagina = ultimoValor(this.recurso);
	// Si falla cualquiera de las dos lecturas, se dice (RF-22)
	protected readonly errorDelResumen = errorDeLectura(this.recursoDelResumen);
	private readonly errorDeLaLista = errorDeLectura(this.recurso);
	protected readonly errorDeCarga = computed(() => this.errorDelResumen() || this.errorDeLaLista());

	protected reintentar(): void {
		reintentarLoQueFallo(this.recursoDelResumen, this.recurso);
	}

	protected readonly sinNada = computed(() => `No hubo pedidos perdidos en este período${conFiltros(this.filtros())}.`);

	protected readonly precio = precio;
	protected readonly porcentaje = porcentaje;
	protected readonly cantidad = cantidadConUnidad;
}
