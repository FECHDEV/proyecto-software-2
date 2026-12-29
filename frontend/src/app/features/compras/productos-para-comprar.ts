import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';

import { ComprasService } from '../../core/api/compras.service';
import { ProductoParaCompra } from '../../core/modelos/compra';
import { unidadPara } from '../../core/modelos/producto';
import { cantidad, precio } from '../../shared/formato/precios';

// Cuánto se espera después de la última tecla antes de buscar
const ESPERA_DE_BUSQUEDA_MS = 300;

// La búsqueda de «Registrar compra» (HU-32 RF-9), como la de «Nueva venta» pero con el costo y también con los inactivos
@Component({
	selector: 'app-productos-para-comprar',
	template: `
		<div class="campo">
			<label for="compra-buscar">Buscar producto</label>
			<input
				id="compra-buscar"
				type="search"
				autocomplete="off"
				spellcheck="false"
				maxlength="100"
				placeholder="Nombre o código del producto…"
				(input)="alBuscar($any($event.target).value)"
			/>
		</div>
		@if (resultados.hasValue()) {
			@if (resultados.value()!.length === 0) {
				<p class="vacio" role="status">No hay productos con ese nombre.</p>
			} @else {
				<ul class="resultados" aria-label="Resultados de la búsqueda">
					@for (producto of resultados.value()!; track producto.idProducto) {
						<li>
							<button type="button" class="resultado" (click)="elegir.emit(producto)">
								<span class="nombre">{{ producto.nombre }}{{ producto.activo ? '' : ' (inactivo)' }}</span>
								<span class="precio">{{ producto.costo === null ? 'Sin costo' : 'Costo ' + precio(producto.costo) }}</span>
								<span class="disponible">
									{{ producto.codigo }} · Hay {{ cantidad(producto.stock) }} {{ unidadPara(producto.unidad, producto.stock) }}
								</span>
							</button>
						</li>
					}
				</ul>
			}
		} @else if (resultados.error()) {
			<p class="aviso" role="alert">No se pudo buscar. Revise la conexión y escriba de nuevo.</p>
		}
	`,
	styleUrl: './productos-para-comprar.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductosParaComprar {
	readonly elegir = output<ProductoParaCompra>();

	private readonly buscado = signal('');
	protected readonly resultados = inject(ComprasService).productos(this.buscado);
	private espera: ReturnType<typeof setTimeout> | undefined;

	protected readonly unidadPara = unidadPara;
	protected readonly cantidad = cantidad;
	protected readonly precio = precio;

	constructor() {
		inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
	}

	protected alBuscar(texto: string): void {
		clearTimeout(this.espera);
		this.espera = setTimeout(() => this.buscado.set(texto), ESPERA_DE_BUSQUEDA_MS);
	}
}
