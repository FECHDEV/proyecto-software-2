import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';

import { ProductosService } from '../../core/api/productos.service';
import { ProductoResumen } from '../../core/modelos/producto';
import { precio } from '../../shared/formato/precios';

// Cuánto se espera después de la última tecla antes de buscar
const ESPERA_DE_BUSQUEDA_MS = 300;
// Más que las variantes de un grupo: aunque ya estén todas puestas, quedan otros para ofrecer
const A_PEDIR = 50;
const A_MOSTRAR = 20;

// La búsqueda de un producto ya cargado para sumarlo al grupo (HU-34 RF-1), sin los que ya están
@Component({
	selector: 'app-sumar-producto',
	template: `
		<div class="campo">
			<label for="buscar">Sumar un producto ya cargado</label>
			<input
				id="buscar"
				type="search"
				autocomplete="off"
				spellcheck="false"
				maxlength="100"
				placeholder="Nombre, marca o código…"
				(input)="alBuscar($any($event.target).value)"
				(keydown.enter)="$event.preventDefault()"
			/>
		</div>
		@if (encontrados.error()) {
			<p class="aviso" role="alert">No se pudo buscar. Revise la conexión y escriba de nuevo.</p>
		} @else if (encontrados.hasValue()) {
			@if (resultados().length === 0) {
				<p class="vacio" role="status">No hay otros productos activos con ese nombre.</p>
			} @else {
				<ul class="resultados" aria-label="Resultados de la búsqueda">
					@for (producto of resultados(); track producto.idProducto) {
						<li>
							<button type="button" class="resultado" (click)="elegir.emit(producto)">
								<span class="nombre">{{ producto.nombre }}</span>
								<span class="precio">{{ precio(producto.precio) }}</span>
								<span class="disponible">{{ producto.codigo }}</span>
							</button>
						</li>
					}
				</ul>
			}
		}
	`,
	styleUrl: './sumar-producto.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SumarProducto {
	// Los números de los productos que ya están en el grupo
	readonly puestos = input.required<readonly number[]>();
	readonly elegir = output<ProductoResumen>();

	private readonly buscado = signal('');
	protected readonly encontrados = inject(ProductosService).buscarActivos(this.buscado, A_PEDIR);
	protected readonly resultados = computed(() =>
		this.encontrados.hasValue()
			? this.encontrados
					.value()!
					.contenido.filter((producto) => !this.puestos().includes(producto.idProducto))
					.slice(0, A_MOSTRAR)
			: [],
	);
	private espera: ReturnType<typeof setTimeout> | undefined;
	protected readonly precio = precio;

	constructor() {
		inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
	}

	protected alBuscar(texto: string): void {
		clearTimeout(this.espera);
		this.espera = setTimeout(() => this.buscado.set(texto), ESPERA_DE_BUSQUEDA_MS);
	}
}
