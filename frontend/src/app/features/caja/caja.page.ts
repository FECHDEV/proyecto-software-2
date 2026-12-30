import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { CajasService } from '../../core/api/cajas.service';
import { mensajeDeError } from '../../core/api/mensajes-error';
import { Caja } from '../../core/modelos/caja';
import { comoError, comoErrorApi } from '../../core/modelos/error-api';
import { puedeEntrar } from '../../core/sesion/modulos';
import { SesionService } from '../../core/sesion/sesion.service';
import { FilaTocable } from '../../shared/fila-tocable/fila-tocable';
import { fechaCorta, horaCorta } from '../../shared/formato/fechas';
import { leerMonto, precio, problemaDelMonto } from '../../shared/formato/precios';
import { paginaDeLaUrl } from '../../shared/navegacion/pagina-de-la-url';
import { ultimoValor } from '../../shared/recursos/ultimo-valor';
import { estadoDeCaja } from './estado-de-caja';
import { FichaDeCaja } from './ficha-de-caja';

// «Caja» (HU-27): la propia de quien vende, para abrirla, anotarle y cerrarla, y debajo la lista de las que cada rol
// puede ver (RF-14). El Contador solo tiene la lista
@Component({
	selector: 'app-caja',
	imports: [FichaDeCaja, FilaTocable, RouterLink],
	templateUrl: './caja.page.html',
	styleUrl: './caja.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CajaPage {
	private readonly cajas = inject(CajasService);
	private readonly ruta = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly sesion = inject(SesionService);

	protected readonly vende = computed(() => puedeEntrar(this.sesion.rol(), 'ventas'));
	protected readonly verTodas = computed(() => this.sesion.rol() !== 'EMPLEADO');
	protected readonly recursoPropia = this.cajas.mia(this.vende);
	protected readonly propia = computed(() => (this.recursoPropia.hasValue() ? this.recursoPropia.value() : undefined));
	protected readonly errorPropia = computed(() => mensajeDe(this.recursoPropia.error()));

	private readonly consulta = toSignal(this.ruta.queryParamMap, { requireSync: true });
	private readonly numero = computed(() => paginaDeLaUrl(this.consulta().get('pagina')));
	protected readonly recurso = this.cajas.lista(this.numero);
	protected readonly pagina = ultimoValor(this.recurso);
	protected readonly errorDeCarga = computed(() => mensajeDe(this.recurso.error()));

	protected readonly montoInicial = signal('');
	protected readonly errorDelMonto = signal('');
	protected readonly errorAlAbrir = signal('');
	protected readonly abriendo = signal(false);

	protected readonly precio = precio;
	protected readonly estadoDe = estadoDeCaja;

	protected cuando(fechaHora: string): string {
		return `${fechaCorta(fechaHora)} ${horaCorta(fechaHora.slice(11))}`;
	}

	// RF-1
	protected async abrir(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.abriendo()) {
			return;
		}
		this.errorAlAbrir.set('');
		this.errorDelMonto.set(problemaDelMonto(this.montoInicial(), false) ?? '');
		if (this.errorDelMonto() !== '') {
			document.getElementById('monto-inicial')?.focus();
			return;
		}
		this.abriendo.set(true);
		try {
			this.alCambiar(await this.cajas.abrir(leerMonto(this.montoInicial()) ?? 0));
			this.montoInicial.set('');
		} catch (causa: unknown) {
			const error = comoError(causa);
			this.errorAlAbrir.set(mensajeDeError(error));
			// RF-2: se abrió en otra pestaña
			if (error.codigo === 'CAJA_YA_ABIERTA') {
				this.recursoPropia.reload();
			}
		} finally {
			this.abriendo.set(false);
		}
	}

	// Cerrada, a su ficha: ahí queda lo que dio el cierre
	protected alCambiar(caja: Caja): void {
		if (caja.cerrada !== null) {
			void this.router.navigate(['/caja', caja.idCaja]);
			return;
		}
		this.errorAlAbrir.set('');
		this.recursoPropia.value.set({ caja });
		this.recurso.reload();
	}

	// Si ya no está abierta, el aviso queda en «Abrir su caja», que toma su lugar
	protected alDesactualizarse(aviso: string): void {
		this.errorAlAbrir.set(aviso);
		this.recursoPropia.reload();
		this.recurso.reload();
	}

	protected irAPagina(pagina: number): void {
		const total = this.pagina()?.totalPaginas ?? 0;
		if (this.recurso.isLoading() || pagina < 0 || pagina >= total) {
			return;
		}
		void this.router.navigate([], { relativeTo: this.ruta, queryParams: pagina === 0 ? {} : { pagina } });
	}
}

function mensajeDe(error: unknown): string {
	return error === undefined ? '' : mensajeDeError(comoErrorApi(error));
}
