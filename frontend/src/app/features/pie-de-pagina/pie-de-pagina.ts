import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { TiendaService } from '../../core/api/tienda.service';
import { Contacto } from '../../core/contacto/contacto';
import { MARCA } from '../../core/marca';

// Al pie de las pantallas del cliente: dónde está la tienda, cuándo atiende, cómo escribirle y la ayuda (HU-33 RF-6)
@Component({
	selector: 'app-pie-de-pagina',
	imports: [Contacto, RouterLink, RouterLinkActive],
	template: `
		<footer>
			<div class="contenido">
				<p class="marca">{{ marca.nombre }}</p>
				@if (datos.hasValue()) {
					<app-contacto [datos]="datos.value()" />
				}
				<a class="ayuda" routerLink="/ayuda" routerLinkActive ariaCurrentWhenActive="page">Ayuda</a>
			</div>
		</footer>
	`,
	styleUrl: './pie-de-pagina.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PieDePagina {
	protected readonly marca = MARCA;
	protected readonly datos = inject(TiendaService).datos;
}
