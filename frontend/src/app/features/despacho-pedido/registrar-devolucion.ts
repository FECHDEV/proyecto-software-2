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
import { form, FormField, hidden, required, schema, SchemaPath, submit, validate } from '@angular/forms/signals';

import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { DatosDeDevolucion, FichaDePedido, NOMBRES_DE_MEDIO_DE_DEVOLUCION } from '../../core/modelos/despacho';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { MedioDeDevolucion } from '../../core/modelos/pedido';
import { precio } from '../../shared/formato/precios';
import { enfocarCampo, primerCampoConError, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

interface DatosDelFormulario {
	medio: MedioDeDevolucion | '';
	comprobante: string;
	nota: string;
}

const VACIO: DatosDelFormulario = { medio: '', comprobante: '', nota: '' };
const CAMPOS = ['medio', 'comprobante', 'nota'] as const;
const FALTA_EL_COMPROBANTE = 'Escriba el número de comprobante de la transferencia.';

// Sin maxLength: pone el atributo maxlength, que recorta lo pegado sin avisar, y un comprobante cortado quedaría así
// para siempre. Los espacios de alrededor no cuentan, como en el backend (revisión de código)
function hasta(ruta: SchemaPath<string>, maximo: number, message: string): void {
	validate(ruta, ({ value }) => (value().trim().length > maximo ? { kind: 'largo', message } : null));
}

// Las mismas reglas que DevolucionRequest y DespachoService (RF-3); el backend sigue decidiendo. En efectivo, el
// comprobante no se pide ni cuenta
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	required(ruta.medio, { message: 'Elija cómo se devolvió el dinero.' });
	hidden(ruta.comprobante, ({ valueOf }) => valueOf(ruta.medio) !== 'TRANSFERENCIA');
	required(ruta.comprobante, { message: FALTA_EL_COMPROBANTE });
	sinEspaciosSolos(ruta.comprobante, FALTA_EL_COMPROBANTE);
	hasta(ruta.comprobante, 60, 'El comprobante admite hasta 60 caracteres.');
	hasta(ruta.nota, 200, 'La nota admite hasta 200 caracteres.');
});

// Registrar que la tienda ya devolvió el dinero de un «Pago a devolver» (HU-25 RF-2 a RF-5). El sistema no mueve el
// dinero: lo anota. Lo abre la ficha del pedido, solo para el Administrador
@Component({
	selector: 'app-registrar-devolucion',
	imports: [FormField],
	templateUrl: './registrar-devolucion.html',
	styleUrl: './registrar-devolucion.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrarDevolucion {
	private readonly despacho = inject(DespachoService);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

	readonly ficha = input.required<FichaDePedido>();
	readonly devuelto = output<FichaDePedido>();
	// Lo que no es de un campo: la ficha lo dice y se pone al día
	readonly rechazado = output<{ idPedido: number; error: ErrorApi }>();

	private readonly datos = signal<DatosDelFormulario>(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);
	protected readonly enviando = signal(false);
	private readonly rechazo = signal<ErrorApi | null>(null);
	private destruido = false;

	protected readonly medios = ['TRANSFERENCIA', 'EFECTIVO'] as const;
	protected readonly nombresDeMedio = NOMBRES_DE_MEDIO_DE_DEVOLUCION;
	protected readonly precio = precio;

	constructor() {
		inject(DestroyRef).onDestroy(() => (this.destruido = true));
	}

	protected abrir(): void {
		if (!this.enviando()) {
			this.formulario().reset(VACIO);
			this.rechazo.set(null);
		}
		this.dialogo().nativeElement.showModal();
	}

	// Mientras se registra no se cierra: parecería cancelado, y se registra igual (revisión de código)
	protected cancelar(evento?: Event): void {
		if (this.enviando()) {
			evento?.preventDefault();
		} else if (evento === undefined) {
			this.cerrar();
		}
	}

	private cerrar(): void {
		this.dialogo().nativeElement.close();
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
					medio: this.formulario.medio().invalid(),
					comprobante: this.formulario.comprobante().invalid(),
					nota: this.formulario.nota().invalid(),
				}),
			);
		}
	}

	private async enviar(idPedido: number, { medio, comprobante, nota }: DatosDelFormulario): Promise<void> {
		if (medio === '') {
			return;
		}
		const datos: DatosDeDevolucion = {
			medio,
			comprobante: medio === 'TRANSFERENCIA' ? comprobante.trim() : null,
			nota: nota.trim() || null,
		};
		try {
			const devuelta = await this.despacho.devolver(idPedido, datos);
			// Se salió de la pantalla mientras tanto: ya no hay a quién avisar
			if (!this.destruido) {
				this.cerrar();
				this.devuelto.emit(devuelta);
			}
		} catch (rechazo: unknown) {
			if (this.destruido) {
				return;
			}
			const error = comoError(rechazo);
			const campo = primerCampoRechazado(CAMPOS, error.errores);
			if (campo !== null) {
				this.rechazo.set(error);
				// Un segundo Escape lo cierra aunque se lo impida: el error se tiene que ver
				if (!this.dialogo().nativeElement.open) {
					this.dialogo().nativeElement.showModal();
				}
				this.enfocar(campo);
				return;
			}
			this.cerrar();
			this.rechazado.emit({ idPedido, error });
		}
	}

	private enfocar(campo: (typeof CAMPOS)[number] | null): void {
		enfocarCampo(this.elemento.nativeElement, campo === null ? null : `devolucion-${campo}`);
	}
}
