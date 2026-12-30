import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

// Lo que se acaba de quitar del carrito, con «Deshacer» (HU-11 RF-17). A los lectores de pantalla se lo dice el
// anuncio de la página
@Component({
	selector: 'app-producto-quitado',
	template: `
		<span>Se quitó {{ nombre() }}.</span>
		<button type="button" [attr.aria-disabled]="ocupado() ? 'true' : null" (click)="deshacer.emit()">Deshacer</button>
	`,
	styleUrl: './producto-quitado.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductoQuitado {
	readonly nombre = input.required<string>();
	readonly ocupado = input(false);
	readonly deshacer = output();
}
