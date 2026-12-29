import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { apply, form, FormField, readonly, schema, submit, validate } from '@angular/forms/signals';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { mensajeDeError, mensajeDelCampo } from '../../core/api/mensajes-error';
import { TiendaService } from '../../core/api/tienda.service';
import { ConCambiosSinGuardar, SALIR_SIN_GUARDAR } from '../../core/guards/cambios-sin-guardar.guard';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { iguales } from '../../shared/formularios/iguales';
import { enfocarCampo, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';

const CAMPOS = ['direccion', 'horario', 'whatsapp'] as const;
type Campo = (typeof CAMPOS)[number];
type DatosDelFormulario = Record<Campo, string>;

// Las mismas reglas que DatosTiendaRequest; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	hastaCaracteres(ruta.direccion, 200, 'La dirección admite hasta 200 caracteres.');
	hastaCaracteres(ruta.horario, 200, 'El horario admite hasta 200 caracteres.');
	validate(ruta.whatsapp, ({ value }) =>
		/^((591)?[67]\d{7})?$/.test(value().replace(/[\s().+-]/g, ''))
			? null
			: { kind: 'whatsapp', message: 'Escriba un celular de Bolivia, de 8 dígitos. Por ejemplo, 70012345.' },
	);
});

// Dónde está la tienda, cuándo atiende y su WhatsApp (HU-33 RF-1 a RF-3, RF-5): solo el Administrador
@Component({
	selector: 'app-datos-tienda',
	imports: [FormField, DialogoConfirmacion],
	templateUrl: './datos-tienda.page.html',
	styleUrl: './datos-tienda.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(window:beforeunload)': 'alCerrarLaPestana($event)' },
})
export class DatosTiendaPage implements ConCambiosSinGuardar {
	private readonly tienda = inject(TiendaService);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

	protected readonly recurso = this.tienda.datos;
	protected readonly errorDeCarga = errorDeLectura(this.recurso);

	private readonly cargados = computed<DatosDelFormulario>(() => {
		const datos = this.recurso.hasValue() ? this.recurso.value() : undefined;
		return { direccion: datos?.direccion ?? '', horario: datos?.horario ?? '', whatsapp: datos?.whatsapp ?? '' };
	});
	// Se rellena al cargar y después de guardar, con lo que quedó guardado
	private readonly datos = linkedSignal(() => this.cargados());
	protected readonly guardando = signal(false);
	// Mientras guarda no se escribe: al terminar se rellena con lo guardado
	protected readonly formulario = form(this.datos, (ruta) => {
		apply(ruta, ESQUEMA);
		readonly(ruta, () => this.guardando());
	});
	private readonly rechazo = signal<ErrorApi | null>(null);
	protected readonly aviso = signal('');
	private readonly guardado = signal(false);
	private readonly hayCambios = computed(() => !iguales(this.cargados(), this.datos()));
	// La confirmación habla de lo que está en pantalla: si se edita, ya no
	protected readonly alDia = computed(() => this.guardado() && !this.hayCambios());

	constructor() {
		// Los de ahora y no los del comienzo de la visita: otro Administrador pudo cambiarlos
		this.recurso.reload();
	}

	tieneCambiosSinGuardar(): boolean {
		return this.hayCambios();
	}

	confirmarSalida(): Promise<boolean> {
		return this.dialogo().abrir(SALIR_SIN_GUARDAR);
	}

	protected alCerrarLaPestana(evento: BeforeUnloadEvent): void {
		if (this.hayCambios()) {
			evento.preventDefault();
		}
	}

	protected mensajeDe(campo: Campo): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected async guardar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.guardando()) {
			return;
		}
		this.rechazo.set(null);
		this.aviso.set('');
		this.guardado.set(false);
		let enviado = false;
		await submit(this.formulario, {
			action: async () => {
				enviado = true;
				// Acá y no antes: un campo de solo lectura no se valida
				this.guardando.set(true);
				await this.enviar();
				return undefined;
			},
		});
		this.guardando.set(false);
		if (!enviado) {
			this.enfocar(CAMPOS.find((campo) => this.formulario[campo]().invalid()) ?? null);
		}
	}

	private async enviar(): Promise<void> {
		const { direccion, horario, whatsapp } = this.datos();
		try {
			await this.tienda.guardar({
				direccion: direccion.trim() || null,
				horario: horario.trim() || null,
				whatsapp: whatsapp.trim() || null,
			});
			// También si lo guardado es igual a lo que había y solo sobraban espacios
			this.datos.set(this.cargados());
			this.guardado.set(true);
		} catch (causa: unknown) {
			const error = comoError(causa);
			const campo = primerCampoRechazado(CAMPOS, error.errores);
			if (campo === null) {
				this.aviso.set(mensajeDeError(error));
			} else {
				this.rechazo.set(error);
				this.enfocar(campo);
			}
		}
	}

	private enfocar(campo: Campo | null): void {
		enfocarCampo(this.elemento.nativeElement, campo);
	}
}
