import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	effect,
	ElementRef,
	inject,
	input,
	output,
	signal,
	untracked,
	viewChild,
} from '@angular/core';

import { VentasService } from '../../core/api/ventas.service';
import { unidadPara } from '../../core/modelos/producto';
import { ProductoParaVenta } from '../../core/modelos/venta';
import { cantidad } from '../../shared/formato/precios';
import { Precio } from '../../shared/precio/precio';

// Cuánto se espera después de la última tecla antes de buscar
const ESPERA_DE_BUSQUEDA_MS = 300;

// La búsqueda de «Nueva venta» (HU-23 RF-1, RF-3): los productos que el
// catálogo vende, con su precio y lo que hay disponible. Tocar uno lo agrega a
// la venta, que decide «Nueva venta». En un componente propio: los estilos de la
// pantalla pasaban el presupuesto de 6 kB
@Component({
	selector: 'app-busqueda-de-productos',
	imports: [Precio],
	templateUrl: './busqueda-de-productos.html',
	styleUrl: './busqueda-de-productos.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	// Una región con su título, como la sección que era dentro de la pantalla
	host: { role: 'region', 'aria-labelledby': 'titulo-buscar' },
})
export class BusquedaDeProductos {
	private readonly ventas = inject(VentasService);

	// Con el QR a la vista o mientras se registra, no se agrega nada
	readonly bloqueada = input(false);
	readonly elegir = output<ProductoParaVenta>();

	protected readonly unidadPara = unidadPara;
	protected readonly textoBuscado = signal('');
	private readonly buscado = signal('');
	protected readonly resultados = this.ventas.productos(this.buscado);
	private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
	// Se tocó Enter y falta saber qué encontró la búsqueda (RF-38)
	private readonly esperaElegir = signal(false);
	protected readonly hayVarios = signal(false);
	private espera: ReturnType<typeof setTimeout> | null = null;

	constructor() {
		inject(DestroyRef).onDestroy(() => this.cancelarEspera());
		afterNextRender(() => this.volverABuscar());
		effect(() => {
			if (this.esperaElegir() && !this.resultados.isLoading()) {
				const encontrados = this.resultados.hasValue() ? this.resultados.value()! : [];
				untracked(() => this.elegirElUnico(encontrados));
			}
		});
	}

	protected alBuscar(texto: string): void {
		this.textoBuscado.set(texto);
		this.esperaElegir.set(false);
		this.hayVarios.set(false);
		this.cancelarEspera();
		this.espera = setTimeout(() => this.buscado.set(texto), ESPERA_DE_BUSQUEDA_MS);
	}

	// RF-38: busca ya, sin esperar, y agrega si hay uno solo
	protected alTocarEnter(evento: KeyboardEvent): void {
		// Ni la tecla apretada, ni el Enter que termina de componer una letra
		if (evento.repeat || evento.isComposing || this.bloqueada() || this.textoBuscado().trim() === '') {
			return;
		}
		this.cancelarEspera();
		if (this.resultados.error() && this.buscado() === this.textoBuscado()) {
			this.resultados.reload();
		}
		this.buscado.set(this.textoBuscado());
		this.esperaElegir.set(true);
	}

	// RF-37: los resultados quedan, para agregar otro de la misma búsqueda
	protected tocar(producto: ProductoParaVenta): void {
		if (!this.bloqueada()) {
			this.elegir.emit(producto);
			this.hayVarios.set(false);
			this.volverABuscar();
		}
	}

	protected disponible(producto: ProductoParaVenta): string {
		return `${cantidad(producto.disponible)} ${unidadPara(producto.unidad, producto.disponible)}`;
	}

	private elegirElUnico(encontrados: ProductoParaVenta[]): void {
		this.esperaElegir.set(false);
		this.hayVarios.set(encontrados.length > 1);
		if (encontrados.length === 1 && !this.bloqueada()) {
			this.elegir.emit(encontrados[0]);
			this.textoBuscado.set('');
			this.buscado.set('');
		}
	}

	// Con el texto seleccionado, lo que se escriba lo reemplaza. En una pantalla táctil no: abriría el teclado encima
	private volverABuscar(): void {
		if (typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches) {
			// Sin mover la página: el resultado tocado sigue bajo el puntero
			this.campo().nativeElement.focus({ preventScroll: true });
			this.campo().nativeElement.select();
		}
	}

	private cancelarEspera(): void {
		if (this.espera !== null) {
			clearTimeout(this.espera);
			this.espera = null;
		}
	}
}
