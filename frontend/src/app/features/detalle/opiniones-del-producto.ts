import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { OpinionesService } from '../../core/api/opiniones.service';
import { ResumenDeOpiniones } from '../../core/modelos/opinion';
import { SesionService } from '../../core/sesion/sesion.service';
import { Estrellas } from '../../shared/estrellas/estrellas';
import { fechaCorta } from '../../shared/formato/fechas';
import { ultimoValor } from '../../shared/recursos/ultimo-valor';

// Las opiniones en la página del producto (HU-35 RF-5, RF-7 a RF-10)
@Component({
	selector: 'app-opiniones-del-producto',
	imports: [Estrellas, RouterLink],
	templateUrl: './opiniones-del-producto.html',
	styleUrl: './opiniones-del-producto.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OpinionesDelProducto {
	private readonly opiniones = inject(OpinionesService);
	private readonly sesion = inject(SesionService);
	private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

	readonly idProducto = input.required<number>();
	// null si no hay ninguna: no se piden
	readonly resumen = input.required<ResumenDeOpiniones | null>();

	protected readonly pagina = linkedSignal({ source: this.idProducto, computation: () => 0 });
	protected readonly recurso = this.opiniones.delProducto(
		computed(() => (this.resumen() === null ? null : this.idProducto())),
		this.pagina,
	);
	protected readonly lista = ultimoValor(this.recurso);
	protected readonly promedio = computed(() =>
		this.resumen()?.promedio.toLocaleString('es-BO', { minimumFractionDigits: 1 }),
	);

	// Solo el Cliente tiene opinión propia. Si no se pudo saber, no se ofrece
	private readonly mia = this.opiniones.mia(
		computed(() => (this.sesion.rol() === 'CLIENTE' ? this.idProducto() : null)),
	);
	protected readonly propia = computed(() => (this.mia.hasValue() ? this.mia.value() : undefined));

	protected readonly fechaCorta = fechaCorta;

	protected irAPagina(pagina: number): void {
		const total = this.lista()?.totalPaginas ?? 0;
		if (this.recurso.isLoading() || pagina < 0 || pagina >= total) {
			return;
		}
		this.pagina.set(pagina);
		// Las nuevas se leen desde arriba
		this.titulo().nativeElement.focus();
	}
}
