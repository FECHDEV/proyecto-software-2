import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DatosDeTienda, enlaceDeWhatsapp } from '../modelos/datos-tienda';
import { Icono } from '../../shared/icono/icono';

// La dirección, el horario y el WhatsApp de la tienda, en el pie y en la ayuda (HU-33 RF-6, RF-7, RF-9). Lo que no está
// cargado no aparece
@Component({
	selector: 'app-contacto',
	imports: [Icono],
	template: `
		@let tienda = datos();
		@if (tienda.direccion || tienda.horario || tienda.whatsapp) {
			<dl>
				@if (tienda.direccion) {
					<div>
						<dt><svg appIcono="map-pin" aria-hidden="true"></svg>Dirección</dt>
						<dd>{{ tienda.direccion }}</dd>
					</div>
				}
				@if (tienda.horario) {
					<div>
						<dt><svg appIcono="clock" aria-hidden="true"></svg>Horario</dt>
						<dd>{{ tienda.horario }}</dd>
					</div>
				}
				@if (tienda.whatsapp) {
					<div>
						<dt><svg appIcono="message-circle" aria-hidden="true"></svg>WhatsApp</dt>
						<dd>
							<a [href]="enlace(tienda.whatsapp)" target="_blank" rel="noopener">
								{{ tienda.whatsapp }}<span class="solo-lectores"> (se abre en otra pestaña)</span>
							</a>
						</dd>
					</div>
				}
			</dl>
		}
	`,
	styleUrl: './contacto.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Contacto {
	readonly datos = input.required<DatosDeTienda>();
	protected readonly enlace = enlaceDeWhatsapp;
}
