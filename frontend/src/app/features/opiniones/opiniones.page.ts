import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, readonly, submit } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { mensajeDelCampo, mensajeDelRechazo } from '../../core/api/mensajes-error';
import { OpinionesService } from '../../core/api/opiniones.service';
import { ConCambiosSinGuardar, SALIR_SIN_GUARDAR } from '../../core/guards/cambios-sin-guardar.guard';
import { comoError } from '../../core/modelos/error-api';
import { FILTROS_DE_OPINIONES, OpinionEnGestion, TEXTO_DE_OPINION_MAXIMO } from '../../core/modelos/opinion';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { Estrellas } from '../../shared/estrellas/estrellas';
import { fechaCorta } from '../../shared/formato/fechas';
import { enfocarCampo } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';
import { ultimoValor } from '../../shared/recursos/ultimo-valor';

// Ver, ocultar y responder las opiniones (HU-35 RF-12 a RF-14). Solo la ve el Administrador: el backend lo valida.
// Lo que se cambia queda a la vista en su lugar, aunque ya no entre en el filtro
@Component({
	selector: 'app-opiniones',
	imports: [DialogoConfirmacion, Estrellas, FormField, RouterLink],
	templateUrl: './opiniones.page.html',
	styleUrl: './opiniones.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(window:beforeunload)': 'alCerrarLaPestana($event)' },
})
export class OpinionesPage implements ConCambiosSinGuardar {
	private readonly opiniones = inject(OpinionesService);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);
	private readonly parametros = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

	protected readonly filtros = FILTROS_DE_OPINIONES;
	protected readonly filtro = computed(
		() => FILTROS_DE_OPINIONES.find(({ valor }) => valor === this.parametros().get('filtro')) ?? FILTROS_DE_OPINIONES[0],
	);
	protected readonly pagina = linkedSignal({ source: this.filtro, computation: () => 0 });
	protected readonly listado = this.opiniones.gestion(
		computed(() => this.filtro().valor),
		this.pagina,
	);
	protected readonly lista = ultimoValor(this.listado);
	protected readonly errorDeCarga = errorDeLectura(this.listado);

	// Algo de esta página ya no entra en el filtro
	private cambiada = false;

	// La opinión que se está respondiendo; con otra página o filtro, ninguna
	protected readonly respondiendo = linkedSignal<unknown, OpinionEnGestion | null>({
		source: () => [this.filtro(), this.pagina()],
		computation: () => null,
	});
	private readonly datos = signal({ respuesta: '' });
	// Una operación a la vez
	protected readonly ocupado = signal(false);
	protected readonly formulario = form(this.datos, ({ respuesta }) => {
		readonly(respuesta, () => this.ocupado());
		hastaCaracteres(
			respuesta,
			TEXTO_DE_OPINION_MAXIMO,
			`La respuesta admite hasta ${TEXTO_DE_OPINION_MAXIMO} caracteres.`,
		);
	});
	protected readonly errorDeRespuesta = computed(() => mensajeDelCampo(this.formulario.respuesta(), 'respuesta', null));

	// Lo que falló, en su tarjeta; y lo que se hizo, para el lector de pantalla: en la tarjeta se ve
	protected readonly fallo = signal<{ idOpinion: number; mensaje: string } | null>(null);
	protected readonly anuncio = signal('');

	protected readonly fechaCorta = fechaCorta;

	tieneCambiosSinGuardar(): boolean {
		const opinion = this.respondiendo();
		return opinion !== null && this.datos().respuesta.trim() !== (opinion.respuesta ?? '');
	}

	confirmarSalida(): Promise<boolean> {
		return this.dialogo().abrir(SALIR_SIN_GUARDAR);
	}

	// Cerrar la pestaña o recargar: el navegador muestra su propio aviso
	protected alCerrarLaPestana(evento: BeforeUnloadEvent): void {
		if (this.tieneCambiosSinGuardar()) {
			evento.preventDefault();
		}
	}

	protected async abrirRespuesta(opinion: OpinionEnGestion): Promise<void> {
		if (this.ocupado() || !(await this.puedeDejarla())) {
			return;
		}
		this.fallo.set(null);
		this.respondiendo.set(opinion);
		this.formulario().reset({ respuesta: opinion.respuesta ?? '' });
	}

	protected cancelar(): void {
		if (!this.ocupado()) {
			this.cerrarRespuesta();
		}
	}

	private cerrarRespuesta(): void {
		const opinion = this.respondiendo();
		this.respondiendo.set(null);
		if (opinion !== null) {
			this.enfocarBoton(opinion);
		}
	}

	// Vacía, quita la que había
	protected async responder(evento: Event, opinion: OpinionEnGestion): Promise<void> {
		evento.preventDefault();
		await submit(this.formulario, {
			action: async (formulario) => {
				const { respuesta } = formulario().value();
				await this.operar(opinion, respuesta.trim() === '' ? 'Sin respuesta.' : 'Respuesta publicada.', async () => {
					const nueva = await this.opiniones.responder(opinion.idOpinion, respuesta);
					this.cerrarRespuesta();
					return nueva;
				});
				return undefined;
			},
		});
		if (this.formulario().invalid()) {
			enfocarCampo(this.elemento.nativeElement, 'respuesta');
		}
	}

	protected ocultar(opinion: OpinionEnGestion): Promise<void> {
		return this.operar(opinion, opinion.oculta ? 'La opinión se ve en la tienda.' : 'Opinión oculta.', () =>
			this.opiniones.ocultar(opinion.idOpinion, !opinion.oculta),
		);
	}

	protected async irAPagina(pagina: number): Promise<void> {
		const { pagina: actual = 0, totalPaginas = 0 } = this.lista() ?? {};
		if (this.ocupado() || this.listado.isLoading() || pagina < 0 || pagina >= totalPaginas) {
			return;
		}
		if (!(await this.puedeDejarla())) {
			return;
		}
		// Las que ya no entran en el filtro corrieron a las demás: las que siguen están ahora en esta misma página
		if (this.cambiada && pagina > actual && this.filtro().valor !== 'TODAS') {
			this.respondiendo.set(null);
			this.listado.reload();
		} else {
			this.pagina.set(pagina);
		}
		this.cambiada = false;
	}

	private async puedeDejarla(): Promise<boolean> {
		return !this.tieneCambiosSinGuardar() || (await this.confirmarSalida());
	}

	private async operar(
		opinion: OpinionEnGestion,
		hecho: string,
		operacion: () => Promise<OpinionEnGestion>,
	): Promise<void> {
		if (this.ocupado()) {
			return;
		}
		this.fallo.set(null);
		this.anuncio.set('');
		this.ocupado.set(true);
		try {
			const nueva = await operacion();
			this.lista.update(
				(lista) =>
					lista && {
						...lista,
						contenido: lista.contenido.map((cada) => (cada.idOpinion === nueva.idOpinion ? nueva : cada)),
					},
			);
			this.cambiada = true;
			this.anuncio.set(hecho);
		} catch (error: unknown) {
			this.fallo.set({ idOpinion: opinion.idOpinion, mensaje: mensajeDelRechazo(comoError(error)) });
		} finally {
			this.ocupado.set(false);
		}
	}

	private enfocarBoton(opinion: OpinionEnGestion): void {
		setTimeout(() => enfocarCampo(this.elemento.nativeElement, `responder-${opinion.idOpinion}`));
	}
}
