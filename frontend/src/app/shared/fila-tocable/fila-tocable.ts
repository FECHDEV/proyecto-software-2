import { Directive, ElementRef, inject } from '@angular/core';

// Toda la fila de una tabla lleva a donde lleva su enlace. El enlace queda para el teclado y los lectores de
// pantalla. No se estira por CSS: Safari no ubica nada respecto de un <tr>, y la última fila taparía a las demás
@Directive({
	selector: 'tr[appFilaTocable]',
	host: { '(click)': 'alTocar($event)' },
})
export class FilaTocable {
	private readonly fila = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

	protected alTocar(evento: MouseEvent): void {
		const tocado = evento.target as Element;
		// Seleccionar un texto de la fila para copiarlo no es tocarla
		if (tocado.closest('a, button') !== null || getSelection()?.isCollapsed === false) {
			return;
		}
		const { ctrlKey, metaKey, shiftKey } = evento;
		this.fila
			.querySelector('a')
			?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey }));
	}
}
