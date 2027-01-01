import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, required, schema, submit } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { mensajeDelCampo, mensajeDelRechazo } from '../../core/api/mensajes-error';
import { OpinionesService } from '../../core/api/opiniones.service';
import { ConCambiosSinGuardar, SALIR_SIN_GUARDAR } from '../../core/guards/cambios-sin-guardar.guard';
import { urlDeImagen } from '../../core/modelos/catalogo';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { OpinionPropia, TEXTO_DE_OPINION_MAXIMO } from '../../core/modelos/opinion';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { iguales } from '../../shared/formularios/iguales';
import { enfocarCampo, primerCampoConError, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';
import { Icono } from '../../shared/icono/icono';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';

interface DatosDeOpinion {
	estrellas: string;
	comentario: string;
}

const CAMPOS = ['estrellas', 'comentario'] as const;

const ESTRELLAS = [
	{ valor: 1, nombre: 'Muy malo' },
	{ valor: 2, nombre: 'Malo' },
	{ valor: 3, nombre: 'Regular' },
	{ valor: 4, nombre: 'Bueno' },
	{ valor: 5, nombre: 'Muy bueno' },
] as const;

// Las reglas de OpinionRequest; el backend sigue decidiendo
const esquema = schema<DatosDeOpinion>((ruta) => {
	required(ruta.estrellas, { message: 'Elija cuántas estrellas le pone.' });
	hastaCaracteres(
		ruta.comentario,
		TEXTO_DE_OPINION_MAXIMO,
		`El comentario admite hasta ${TEXTO_DE_OPINION_MAXIMO} caracteres.`,
	);
});

// Opinar sobre un producto recibido, o cambiar y borrar lo que ya se opinó (HU-35 RF-1 a RF-6)
@Component({
	selector: 'app-opinar',
	imports: [DialogoConfirmacion, FormField, Icono, RouterLink],
	templateUrl: './opinar.page.html',
	styleUrl: './opinar.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(window:beforeunload)': 'alCerrarLaPestana($event)' },
})
export class OpinarPage implements ConCambiosSinGuardar {
	private readonly opiniones = inject(OpinionesService);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);
	private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });

	protected readonly opciones = ESTRELLAS;
	protected readonly maximo = TEXTO_DE_OPINION_MAXIMO;
	protected readonly id = computed(() => idDeLaUrl(this.parametros().get('id')));
	protected readonly recurso = this.opiniones.mia(this.id);
	protected readonly mia = computed(() => (this.recurso.hasValue() ? this.recurso.value() : undefined));
	protected readonly noDisponible = computed(() => {
		const error = this.recurso.error();
		return this.id() === null || (error instanceof HttpErrorResponse && error.status === 404);
	});
	protected readonly errorDeCarga = errorDeLectura(this.recurso);
	protected readonly foto = computed(() => {
		const mia = this.mia();
		return mia?.imagen ? urlDeImagen(mia.idProducto, mia.imagen, 400) : null;
	});

	// Lo guardado; al publicar o borrar, lo que quedó
	private readonly guardado = computed(() => aFormulario(this.mia()?.opinion ?? null), { equal: iguales });
	private readonly datos = linkedSignal(() => this.guardado());
	protected readonly formulario = form(this.datos, esquema);
	protected readonly elegidas = computed(() => Number(this.datos().estrellas));

	// Publicar o borrar, una cosa a la vez
	protected readonly guardando = signal(false);
	protected readonly aviso = signal('');
	protected readonly error = signal('');
	private readonly rechazo = signal<ErrorApi | null>(null);

	tieneCambiosSinGuardar(): boolean {
		return !iguales(this.guardado(), this.datos());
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

	protected mensajeDe(campo: (typeof CAMPOS)[number]): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected async publicar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.guardando()) {
			return;
		}
		this.limpiarAvisos();
		this.guardando.set(true);
		await submit(this.formulario, {
			action: async (formulario) => {
				const enviado = formulario().value();
				try {
					const guardada = await this.opiniones.opinar(this.id()!, {
						estrellas: Number(enviado.estrellas),
						comentario: enviado.comentario,
					});
					const actual = this.datos();
					this.recurso.value.set(guardada);
					// Lo que se siguió escribiendo mientras guardaba no se pierde
					this.formulario().reset(iguales(actual, enviado) ? this.guardado() : actual);
					this.aviso.set('Su opinión está publicada. ¡Gracias!');
				} catch (error: unknown) {
					this.mostrarRechazo(comoError(error));
				}
				return undefined;
			},
		});
		this.guardando.set(false);
		if (this.formulario().invalid()) {
			this.enfocar(
				primerCampoConError(CAMPOS, {
					estrellas: this.formulario.estrellas().invalid(),
					comentario: this.formulario.comentario().invalid(),
				}),
			);
		}
	}

	protected async borrar(): Promise<void> {
		if (this.guardando()) {
			return;
		}
		const confirmado = await this.dialogo().abrir({
			titulo: '¿Borrar su opinión?',
			mensaje: 'Deja de verse en la tienda, con la respuesta si la tiene. Puede volver a opinar cuando quiera.',
			confirmar: 'Borrar',
		});
		if (!confirmado) {
			return;
		}
		this.limpiarAvisos();
		this.guardando.set(true);
		try {
			await this.opiniones.borrar(this.id()!);
			this.recurso.value.update((mia) => (mia === undefined ? mia : { ...mia, opinion: null }));
			this.formulario().reset(this.guardado());
			this.aviso.set('Su opinión se borró.');
			// «Borrar» ya no está
			this.enfocar('estrellas');
		} catch (error: unknown) {
			this.mostrarRechazo(comoError(error));
		} finally {
			this.guardando.set(false);
		}
	}

	private mostrarRechazo(error: ErrorApi): void {
		this.rechazo.set(error);
		const campo = primerCampoRechazado(CAMPOS, error.errores);
		if (campo !== null) {
			this.enfocar(campo);
			return;
		}
		// La tienda la ocultó mientras la cambiaba: se muestra como quedó
		if (error.codigo === 'OPINION_OCULTA') {
			this.datos.set(this.guardado());
			this.recurso.reload();
			return;
		}
		this.error.set(mensajeDelRechazo(error));
	}

	private enfocar(campo: string | null): void {
		enfocarCampo(this.elemento.nativeElement, campo === 'estrellas' ? `estrellas-${this.elegidas() || 1}` : campo);
	}

	private limpiarAvisos(): void {
		this.aviso.set('');
		this.error.set('');
		this.rechazo.set(null);
	}
}

function aFormulario(opinion: OpinionPropia | null): DatosDeOpinion {
	return { estrellas: opinion === null ? '' : String(opinion.estrellas), comentario: opinion?.comentario ?? '' };
}
