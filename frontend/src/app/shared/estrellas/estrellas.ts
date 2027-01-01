import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Icono } from '../icono/icono';

// Cinco estrellas llenas hasta el valor, con decimales. El lector de pantalla oye «4,6 de 5 estrellas»
@Component({
	selector: 'app-estrellas',
	imports: [Icono],
	template: `
		@for (n of cinco; track n) {
			<svg appIcono="star" aria-hidden="true"></svg>
		}
		<span class="llenas" [style.clip-path]="corte()">
			@for (n of cinco; track n) {
				<svg appIcono="star" aria-hidden="true"></svg>
			}
		</span>
	`,
	styleUrl: './estrellas.scss',
	host: { role: 'img', '[attr.aria-label]': 'texto()' },
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Estrellas {
	readonly valor = input.required<number>();

	protected readonly cinco = [1, 2, 3, 4, 5];
	protected readonly corte = computed(() => `inset(0 ${100 - this.valor() * 20}% 0 0)`);
	protected readonly texto = computed(() => `${this.valor().toLocaleString('es-BO')} de 5 estrellas`);
}
