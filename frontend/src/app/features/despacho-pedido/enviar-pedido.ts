import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	inject,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { form, FormField, hidden, schema, submit, validate } from '@angular/forms/signals';

import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { FichaDePedido } from '../../core/modelos/despacho';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { TipoDeEnvio } from '../../core/modelos/pedido';
import { enfocarCampo, primerCampoConError, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';

interface DatosDelFormulario {
	tipo: TipoDeEnvio;
	transporte: string;
	lugar: string;
	telefono: string;
}

const VACIO = { transporte: '', lugar: '', telefono: '' };
const CAMPOS = ['transporte', 'lugar', 'telefono'] as const;

// Las mismas reglas que SalidaRequest y DespachoService; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	validate(ruta.transporte, ({ value, valueOf }) =>
		value().trim() !== ''
			? null
			: {
					kind: 'required',
					message: valueOf(ruta.tipo) === 'TRUFI' ? 'Escriba la empresa de trufis.' : 'Escriba el nombre del delivery.',
				},
	);
	hastaCaracteres(ruta.transporte, 80, 'El nombre admite hasta 80 caracteres.');
	hidden(ruta.lugar, ({ valueOf }) => valueOf(ruta.tipo) !== 'TRUFI');
	validate(ruta.lugar, ({ value }) =>
		value().trim() === '' ? { kind: 'required', message: 'Escriba dónde llega.' } : null,
	);
	hastaCaracteres(ruta.lugar, 200, 'El lugar admite hasta 200 caracteres.');
	validate(ruta.telefono, ({ value, valueOf }) =>
		value().trim() === '' && valueOf(ruta.tipo) === 'DELIVERY'
			? { kind: 'required', message: 'Escriba el teléfono del delivery.' }
			: null,
	);
	hastaCaracteres(ruta.telefono, 20, 'El teléfono admite hasta 20 caracteres.');
});

// Registrar que un pedido con envío salió: con quién y, por trufi, dónde llega (HU-31 RF-9, RF-14, RF-17)
@Component({
	selector: 'app-enviar-pedido',
	imports: [FormField],
	templateUrl: './enviar-pedido.html',
	styleUrl: './entregar-pedido.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnviarPedido {
	private readonly despacho = inject(DespachoService);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

	// Siempre con envío: la página no lo dibuja si se retira
	readonly ficha = input.required<FichaDePedido>();
	readonly enviado = output<FichaDePedido>();
	// Lo que no es de un campo: la ficha lo dice y se pone al día
	readonly rechazado = output<{ idPedido: number; error: ErrorApi }>();

	private readonly datos = signal<DatosDelFormulario>({ tipo: 'DELIVERY', ...VACIO });
	protected readonly formulario = form(this.datos, ESQUEMA);
	protected readonly enviando = signal(false);
	private readonly rechazo = signal<ErrorApi | null>(null);
	private destruido = false;

	constructor() {
		inject(DestroyRef).onDestroy(() => (this.destruido = true));
	}

	protected abrir(): void {
		if (!this.enviando()) {
			this.formulario().reset({ tipo: this.ficha().envio!.tipo, ...VACIO });
			this.rechazo.set(null);
		}
		this.dialogo().nativeElement.showModal();
	}

	// Mientras se registra no se cierra: parecería cancelado, y se registra igual (HU-25, revisión de código)
	protected cancelar(evento?: Event): void {
		if (this.enviando()) {
			evento?.preventDefault();
		} else if (evento === undefined) {
			this.dialogo().nativeElement.close();
		}
	}

	protected mensajeDe(campo: (typeof CAMPOS)[number]): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected async registrar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.enviando()) {
			return;
		}
		this.rechazo.set(null);
		this.enviando.set(true);
		const { idPedido } = this.ficha();
		await submit(this.formulario, {
			action: async (formulario) => {
				await this.enviar(idPedido, formulario().value());
				return undefined;
			},
		});
		this.enviando.set(false);
		if (this.formulario().invalid()) {
			this.enfocar(
				primerCampoConError(CAMPOS, {
					transporte: this.formulario.transporte().invalid(),
					lugar: this.formulario.lugar().invalid(),
					telefono: this.formulario.telefono().invalid(),
				}),
			);
		}
	}

	private async enviar(idPedido: number, { tipo, transporte, lugar, telefono }: DatosDelFormulario): Promise<void> {
		try {
			const ficha = await this.despacho.enviar(idPedido, {
				transporte: transporte.trim(),
				telefono: telefono.trim() || null,
				lugar: tipo === 'TRUFI' ? lugar.trim() : null,
			});
			// Se salió de la pantalla mientras tanto: ya no hay a quién avisar
			if (!this.destruido) {
				this.dialogo().nativeElement.close();
				this.enviado.emit(ficha);
			}
		} catch (motivo: unknown) {
			if (!this.destruido) {
				this.alRechazar(idPedido, comoError(motivo));
			}
		}
	}

	private alRechazar(idPedido: number, error: ErrorApi): void {
		const campo = primerCampoRechazado(CAMPOS, error.errores);
		if (campo === null) {
			this.dialogo().nativeElement.close();
			this.rechazado.emit({ idPedido, error });
			return;
		}
		this.rechazo.set(error);
		// Un segundo Escape lo cierra aunque se lo impida: el error se tiene que ver
		if (!this.dialogo().nativeElement.open) {
			this.dialogo().nativeElement.showModal();
		}
		this.enfocar(campo);
	}

	private enfocar(campo: (typeof CAMPOS)[number] | null): void {
		enfocarCampo(this.elemento.nativeElement, campo === null ? null : `salida-${campo}`);
	}
}
