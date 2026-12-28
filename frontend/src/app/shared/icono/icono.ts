import { Directive, effect, ElementRef, inject, input } from '@angular/core';

import { NombreDeIcono, TRAZOS } from './trazos';

// Un icono de Lucide: <svg appIcono="house" class="icono" aria-hidden="true"></svg>. Para usar uno nuevo se agregan
// sus trazos en trazos.ts
@Directive({
	selector: 'svg[appIcono]',
	host: {
		xmlns: 'http://www.w3.org/2000/svg',
		width: '24',
		height: '24',
		viewBox: '0 0 24 24',
		fill: 'none',
		stroke: 'currentColor',
		'stroke-width': '2',
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
	},
})
export class Icono {
	readonly appIcono = input.required<NombreDeIcono>();

	constructor() {
		const svg = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement;
		effect(() => {
			svg.replaceChildren(
				...TRAZOS[this.appIcono()].map(([etiqueta, atributos]) => {
					const trazo = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', etiqueta);
					Object.entries(atributos).forEach(([nombre, valor]) => trazo.setAttribute(nombre, valor));
					return trazo;
				}),
			);
		});
	}
}
