import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';

import { ComprasService, consultaDeCompras } from '../../core/api/compras.service';
import { errorDeLectura } from '../../core/api/error-de-lectura';
import { ProveedoresService } from '../../core/api/proveedores.service';
import { FILTROS_DE_COMPRAS, FiltrosDeCompras, NOMBRES_DE_FILTRO_DE_COMPRAS } from '../../core/modelos/compra';
import { SesionService } from '../../core/sesion/sesion.service';
import { FilaTocable } from '../../shared/fila-tocable/fila-tocable';
import { fechaCorta } from '../../shared/formato/fechas';
import { precio } from '../../shared/formato/precios';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';
import { paginaDeLaUrl } from '../../shared/navegacion/pagina-de-la-url';
import { ultimoValor } from '../../shared/recursos/ultimo-valor';
import { estadoDeCompra } from './estado-de-compra';

// Las compras, la más reciente primero (HU-32 RF-23). Los filtros y la página viven en la dirección, como en los pedidos
@Component({
	selector: 'app-compras',
	imports: [FilaTocable, RouterLink],
	templateUrl: './compras.page.html',
	styleUrl: './compras.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComprasPage {
	private readonly ruta = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly sesion = inject(SesionService);

	private readonly consulta = toSignal(this.ruta.queryParamMap, { requireSync: true });
	protected readonly filtros = computed(() => leerFiltros(this.consulta()));

	protected readonly recurso = inject(ComprasService).lista(this.filtros);
	protected readonly pagina = ultimoValor(this.recurso);
	protected readonly errorDeCarga = errorDeLectura(this.recurso);
	// Para el filtro: también los desactivados, que conservan sus compras (RF-3)
	protected readonly todos = inject(ProveedoresService).lista();
	protected readonly proveedores = computed(() => (this.todos.hasValue() ? (this.todos.value() ?? []) : []));
	protected readonly errorDeProveedores = errorDeLectura(this.todos);

	protected readonly registra = computed(() => this.sesion.rol() === 'ADMINISTRADOR');
	protected readonly sinFiltros = computed(() => this.filtros().proveedor === null && this.filtros().estado === null);
	protected readonly estados = FILTROS_DE_COMPRAS;
	protected readonly nombresDeEstado = NOMBRES_DE_FILTRO_DE_COMPRAS;
	protected readonly estadoDe = estadoDeCompra;
	protected readonly fecha = fechaCorta;
	protected readonly precio = precio;

	constructor() {
		// Si el servidor acomodó una página fuera de rango, la dirección muestra la que se ve
		effect(() => {
			const mostrada = this.recurso.hasValue() && !this.recurso.isLoading() ? this.recurso.value()?.pagina : undefined;
			if (mostrada !== undefined && mostrada !== this.filtros().pagina) {
				this.navegar({ ...this.filtros(), pagina: mostrada }, true);
			}
		});
	}

	// Otro filtro es otra lista: desde la primera página
	protected alElegirProveedor(valor: string): void {
		this.navegar({ ...this.filtros(), proveedor: idDeLaUrl(valor), pagina: 0 });
	}

	protected alElegirEstado(valor: string): void {
		this.navegar({ ...this.filtros(), estado: estadoDe(valor), pagina: 0 });
	}

	// Mientras carga, o fuera de rango, el toque se ignora: el botón no se deshabilita, para no perder el foco
	protected irAPagina(pagina: number): void {
		const total = this.pagina()?.totalPaginas ?? 0;
		if (!this.recurso.isLoading() && pagina >= 0 && pagina < total) {
			this.navegar({ ...this.filtros(), pagina });
		}
	}

	private navegar(filtros: FiltrosDeCompras, reemplazar = false): void {
		void this.router.navigate([], {
			relativeTo: this.ruta,
			queryParams: consultaDeCompras(filtros),
			replaceUrl: reemplazar,
		});
	}
}

// La dirección la puede escribir cualquiera: lo que no sirve no filtra
function estadoDe(valor: string | null): FiltrosDeCompras['estado'] {
	return FILTROS_DE_COMPRAS.find((estado) => estado === valor) ?? null;
}

function leerFiltros(consulta: ParamMap): FiltrosDeCompras {
	return {
		proveedor: idDeLaUrl(consulta.get('proveedor')),
		estado: estadoDe(consulta.get('estado')),
		pagina: paginaDeLaUrl(consulta.get('pagina')),
	};
}
