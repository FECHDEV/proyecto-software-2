import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { ReportesService } from '../../core/api/reportes.service';
import { FiltrosDeReportes } from '../../core/modelos/reportes';
import { cantidad, precio } from '../../shared/formato/precios';
import { ultimoValor } from './lectura';

// Lo comprado en el período, por proveedor, y lo que se debe hoy (HU-32 RF-24)
@Component({
	selector: 'app-reportes-compras',
	imports: [RouterLink],
	templateUrl: './reportes-compras.html',
	styleUrl: './reportes-compras.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesCompras {
	readonly filtros = input.required<FiltrosDeReportes>();

	protected readonly recurso = inject(ReportesService).compras(this.filtros);
	protected readonly reporte = ultimoValor(this.recurso);
	protected readonly errorDeCarga = errorDeLectura(this.recurso);

	protected readonly precio = precio;
	protected readonly cantidad = cantidad;
}
