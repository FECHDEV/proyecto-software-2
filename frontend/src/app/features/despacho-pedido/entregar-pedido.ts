import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	inject,
	Injector,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { form, FormField, hidden, required, schema, submit, validate } from '@angular/forms/signals';

import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { FichaDePedido } from '../../core/modelos/despacho';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { enfocarCampo, primerCampoConError, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

type Como = 'CODIGO' | 'DOCUMENTO';

interface DatosDelFormulario {
	como: Como;
	codigo: string;
	motivoSinCodigo: string;
}

const VACIO: DatosDelFormulario = { como: 'CODIGO', codigo: '', motivoSinCodigo: '' };
const CAMPOS = ['codigo', 'motivoSinCodigo'] as const;
const FALTA_EL_MOTIVO = 'Escriba por qué se entrega sin el código.';

// Las mismas reglas que EntregaRequest y DespachoService; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	hidden(ruta.codigo, ({ valueOf }) => valueOf(ruta.como) !== 'CODIGO');
	required(ruta.codigo, { message: 'Escriba el código de retiro.' });
	validate(ruta.codigo, ({ value }) =>
		value() === '' || /^[0-9]{6}$/.test(sinEspacios(value()))
			? null
			: { kind: 'codigo', message: 'El código son 6 números.' },
	);
	hidden(ruta.motivoSinCodigo, ({ valueOf }) => valueOf(ruta.como) !== 'DOCUMENTO');
	required(ruta.motivoSinCodigo, { message: FALTA_EL_MOTIVO });
	sinEspaciosSolos(ruta.motivoSinCodigo, FALTA_EL_MOTIVO);
	hastaCaracteres(ruta.motivoSinCodigo, 200, 'El motivo admite hasta 200 caracteres.');
});

// Registrar la entrega de un pedido en línea: con el código que dice quien lo retira, o comparando su documento y con un
// motivo (HU-28 RF-8 a RF-13). El personal nunca ve el código: solo si coincide
@Component({
	selector: 'app-entregar-pedido',
	imports: [FormField],
	templateUrl: './entregar-pedido.html',
	styleUrl: './entregar-pedido.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntregarPedido {
	private readonly despacho = inject(DespachoService);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);
	private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

	readonly ficha = input.required<FichaDePedido>();
	readonly entregado = output<FichaDePedido>();
	// El código no coincidió: los intentos que quedan, para la ficha
	readonly intentos = output<{ idPedido: number; quedan: number }>();
	// Lo que no es de un campo: la ficha lo dice y se pone al día
	readonly rechazado = output<{ idPedido: number; error: ErrorApi }>();

	private readonly datos = signal<DatosDelFormulario>(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);
	protected readonly enviando = signal(false);
	private readonly rechazo = signal<ErrorApi | null>(null);
	private destruido = false;

	constructor() {
		inject(DestroyRef).onDestroy(() => (this.destruido = true));
	}

	protected abrir(): void {
		if (!this.enviando()) {
			const como: Como = this.ficha().intentosDeCodigo > 0 ? 'CODIGO' : 'DOCUMENTO';
			this.formulario().reset({ ...VACIO, como });
			this.rechazo.set(null);
		}
		this.dialogo().nativeElement.showModal();
		// Directo al dato, no a la primera opción
		this.enfocar(this.formulario.como().value() === 'CODIGO' ? 'codigo' : 'motivoSinCodigo');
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
					codigo: this.formulario.codigo().invalid(),
					motivoSinCodigo: this.formulario.motivoSinCodigo().invalid(),
				}),
			);
		}
	}

	private async enviar(idPedido: number, { como, codigo, motivoSinCodigo }: DatosDelFormulario): Promise<void> {
		try {
			const entregada = await this.despacho.entregar(
				idPedido,
				como === 'CODIGO' ? { codigo: sinEspacios(codigo) } : { motivoSinCodigo: motivoSinCodigo.trim() },
			);
			// Se salió de la pantalla mientras tanto: ya no hay a quién avisar
			if (!this.destruido) {
				this.dialogo().nativeElement.close();
				this.entregado.emit(entregada);
			}
		} catch (rechazo: unknown) {
			if (!this.destruido) {
				this.alRechazar(idPedido, comoError(rechazo));
			}
		}
	}

	private alRechazar(idPedido: number, error: ErrorApi): void {
		if (error.codigo === 'CODIGO_NO_COINCIDE' || error.codigo === 'CODIGO_BLOQUEADO') {
			const quedan = error.intentosDeCodigo ?? 0;
			this.intentos.emit({ idPedido, quedan });
			if (quedan > 0) {
				// Pudo elegir la otra opción mientras se registraba: el error se tiene que ver
				this.formulario.como().value.set('CODIGO');
				const frase = quedan === 1 ? 'Queda 1 intento' : `Quedan ${quedan} intentos`;
				this.mostrar({ ...error, errores: [{ campo: 'codigo', mensaje: `no coincide. ${frase}` }] }, 'codigo');
			} else {
				// RF-11: sin intentos, solo queda el documento; el diálogo lo explica
				this.formulario().reset({ ...VACIO, como: 'DOCUMENTO' });
				this.mostrar(null, 'motivoSinCodigo');
			}
			return;
		}
		const campo = primerCampoRechazado(CAMPOS, error.errores);
		if (campo !== null) {
			this.mostrar(error, campo);
			return;
		}
		this.dialogo().nativeElement.close();
		this.rechazado.emit({ idPedido, error });
	}

	private mostrar(error: ErrorApi | null, campo: (typeof CAMPOS)[number]): void {
		this.rechazo.set(error);
		// Un segundo Escape lo cierra aunque se lo impida: el error se tiene que ver
		if (!this.dialogo().nativeElement.open) {
			this.dialogo().nativeElement.showModal();
		}
		this.enfocar(campo);
	}

	// Después de dibujar: el campo puede aparecer recién con la opción elegida
	private enfocar(campo: (typeof CAMPOS)[number] | null): void {
		afterNextRender(() => enfocarCampo(this.elemento.nativeElement, campo === null ? null : `entrega-${campo}`), {
			injector: this.injector,
		});
	}
}

// Se dicta y se escribe de a tres: «482 135»
function sinEspacios(codigo: string): string {
	return codigo.replace(/\s/g, '');
}
