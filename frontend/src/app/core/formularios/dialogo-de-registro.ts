import { DestroyRef, Directive, ElementRef, inject, input, output, Signal, signal, viewChild } from '@angular/core';
import { FieldTree, submit } from '@angular/forms/signals';

import { comoError, ErrorApi } from '../modelos/error-api';
import { enfocarCampo } from '../../shared/formularios/primer-campo-con-error';

// Lo que comparten los diálogos que registran algo sobre lo que muestra su ficha: los cuatro del pedido y los dos de la
// compra. Acá está cómo se registra, se rechaza y se cierra; cada uno pone sus campos, sus reglas y su llamada a la API
@Directive()
export abstract class DialogoDeRegistro<T, F> {
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

	readonly ficha = input.required<F>();
	readonly registrado = output<F>();
	// Lo que no es de un campo: la ficha lo dice y se pone al día
	readonly rechazado = output<{ ficha: F; error: ErrorApi }>();

	protected readonly enviando = signal(false);
	protected readonly rechazo = signal<ErrorApi | null>(null);
	private destruido = false;

	protected abstract readonly datos: Signal<T>;
	protected abstract readonly formulario: FieldTree<T>;
	// El de los id de sus campos: «entrega-codigo»
	protected abstract readonly prefijo: string;

	protected abstract vaciar(): void;
	protected abstract pedir(ficha: F, datos: T): Promise<F>;
	// En el orden de la pantalla; null si no hay ninguno
	protected abstract primerError(): string | null;
	protected abstract campoRechazado(error: ErrorApi): string | null;

	constructor() {
		inject(DestroyRef).onDestroy(() => (this.destruido = true));
	}

	protected abrir(): void {
		if (!this.enviando()) {
			this.vaciar();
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

	protected async registrar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.enviando()) {
			return;
		}
		this.rechazo.set(null);
		this.enviando.set(true);
		const ficha = this.ficha();
		await submit(this.formulario, {
			action: async () => {
				await this.enviar(ficha, this.datos());
				return undefined;
			},
		});
		this.enviando.set(false);
		const campo = this.primerError();
		if (campo !== null) {
			this.enfocar(campo);
		}
	}

	private async enviar(ficha: F, datos: T): Promise<void> {
		try {
			const nueva = await this.pedir(ficha, datos);
			// Se salió de la pantalla mientras tanto: ya no hay a quién avisar
			if (!this.destruido) {
				this.dialogo().nativeElement.close();
				this.registrado.emit(nueva);
			}
		} catch (motivo: unknown) {
			if (!this.destruido) {
				this.alRechazar(ficha, comoError(motivo));
			}
		}
	}

	protected alRechazar(ficha: F, error: ErrorApi): void {
		const campo = this.campoRechazado(error);
		if (campo !== null) {
			this.mostrar(error, campo);
			return;
		}
		this.dialogo().nativeElement.close();
		this.rechazado.emit({ ficha, error });
	}

	protected mostrar(error: ErrorApi | null, campo: string): void {
		this.rechazo.set(error);
		// Un segundo Escape lo cierra aunque se lo impida: el error se tiene que ver
		if (!this.dialogo().nativeElement.open) {
			this.dialogo().nativeElement.showModal();
		}
		this.enfocar(campo);
	}

	protected enfocar(campo: string): void {
		enfocarCampo(this.elemento.nativeElement, `${this.prefijo}-${campo}`);
	}
}
