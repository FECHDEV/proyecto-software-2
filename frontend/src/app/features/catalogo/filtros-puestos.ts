import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { FiltrosDeCatalogo } from '../../core/modelos/catalogo';
import { Icono } from '../../shared/icono/icono';

export interface FiltroPuesto {
	texto: string;
	// Lo que hay que cambiar para sacarlo
	sin: Partial<FiltrosDeCatalogo>;
}

// Los filtros puestos, cada uno con su botón para sacarlo (HU-09 RF-25). Solo en el celular, donde el panel está
// plegado: en pantalla ancha los filtros ya están a la vista
@Component({
	selector: 'app-filtros-puestos',
	imports: [Icono],
	template: `
		<ul aria-label="Filtros puestos">
			@for (filtro of filtros(); track $index) {
				<li>
					<button type="button" (click)="quitar.emit(filtro.sin)">
						<span class="solo-lectores">Quitar </span><span class="texto">{{ filtro.texto }}</span>
						<svg appIcono="x" aria-hidden="true"></svg>
					</button>
				</li>
			}
		</ul>
	`,
	styleUrl: './filtros-puestos.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltrosPuestos {
	readonly filtros = input.required<FiltroPuesto[]>();
	readonly quitar = output<Partial<FiltrosDeCatalogo>>();
}
