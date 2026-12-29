import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { ReportesService } from '../../core/api/reportes.service';
import { FiltrosDeReportes } from '../../core/modelos/reportes';
import { NOMBRES_DE_TIPO } from '../../core/modelos/usuario';
import { cantidad, precio } from '../../shared/formato/precios';
import { ultimoValor } from './lectura';

// Lo que vendió cada persona en el mostrador, de mayor a menor, con las anuladas aparte (HU-30 RF-2 a RF-5). Sin
// páginas: una fila por persona del personal
@Component({
	selector: 'app-reportes-empleados',
	templateUrl: './reportes-empleados.html',
	styleUrl: './reportes-empleados.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesEmpleados {
	readonly filtros = input.required<FiltrosDeReportes>();

	protected readonly recurso = inject(ReportesService).empleados(this.filtros);
	protected readonly empleados = ultimoValor(this.recurso);
	protected readonly errorDeCarga = errorDeLectura(this.recurso);

	// Lo que dejó la lista vacía: el canal (RF-5), el tipo de cliente o el período
	protected readonly sinVentas = computed(() => {
		const { canal, tipo } = this.filtros();
		if (canal === 'EN_LINEA') {
			return 'Estas ventas son solo del mostrador. Elija el canal «En tienda» o los dos para verlas.';
		}
		return tipo === null
			? 'No hubo ventas en el mostrador en este período.'
			: `No hubo ventas en el mostrador a clientes «${NOMBRES_DE_TIPO[tipo]}» en este período.`;
	});

	protected readonly precio = precio;
	protected readonly cantidad = cantidad;
}
