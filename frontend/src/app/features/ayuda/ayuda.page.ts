import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TiendaService } from '../../core/api/tienda.service';
import { Contacto } from '../../core/contacto/contacto';

// Cómo encontrar la tienda y las dudas frecuentes (HU-33 RF-9, RF-10). Los textos dicen solo lo que la tienda hace: si
// cambia una regla de la compra, el pago, la entrega o las devoluciones, cambian acá
@Component({
	selector: 'app-ayuda',
	imports: [Contacto, RouterLink],
	templateUrl: './ayuda.page.html',
	styleUrl: './ayuda.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AyudaPage {
	protected readonly datos = inject(TiendaService).datos;
}
