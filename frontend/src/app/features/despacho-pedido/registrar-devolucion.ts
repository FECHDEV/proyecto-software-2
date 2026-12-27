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
import { form, FormField, schema, submit } from '@angular/forms/signals';

import { CajasService } from '../../core/api/cajas.service';
import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { DatosDeDevolucion, FichaDePedido, NOMBRES_DE_MEDIO_DE_DEVOLUCION } from '../../core/modelos/despacho';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { MedioDeDevolucion } from '../../core/modelos/pedido';
import { CajaDeSalida, idDeCaja } from '../../shared/caja-de-salida/caja-de-salida';
import { precio } from '../../shared/formato/precios';
import { enfocarCampo, primerCampoConError, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';
import { comoErrorDeCaja, reglasDelDinero } from './reglas-del-dinero';

interface DatosDelFormulario {
	medio: MedioDeDevolucion | '';
	comprobante: string;
	caja: string;
	nota: string;
}

const VACIO: DatosDelFormulario = { medio: '', comprobante: '', caja: '', nota: '' };
const CAMPOS = ['medio', 'comprobante', 'caja', 'nota'] as const;

// Las mismas reglas que DevolucionRequest y DespachoService (RF-3); el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	reglasDelDinero(ruta.medio, ruta.comprobante, ruta.caja);
	hastaCaracteres(ruta.nota, 200, 'La nota admite hasta 200 caracteres.');
});

// Registrar que la tienda ya devolvió el dinero de un «Pago a devolver» (HU-25 RF-2 a RF-5). El sistema no mueve el
// dinero: lo anota. Lo abre la ficha del pedido, solo para el Administrador
@Component({
	selector: 'app-registrar-devolucion',
	imports: [CajaDeSalida, FormField],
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
	// HU-27 RF-6: el diálogo es solo del Administrador
	protected readonly cajas = inject(CajasService).abiertas(signal(true));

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
		this.cajas.reload(); // pudo abrirse o cerrarse alguna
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
					caja: this.formulario.caja().invalid(),
					nota: this.formulario.nota().invalid(),
				}),
			);
		}
	}

	private async enviar(idPedido: number, { medio, comprobante, caja, nota }: DatosDelFormulario): Promise<void> {
		if (medio === '') {
			return;
		}
		const datos: DatosDeDevolucion = {
			medio,
			comprobante: medio === 'TRANSFERENCIA' ? comprobante.trim() : null,
			idCaja: medio === 'EFECTIVO' ? idDeCaja(caja) : null,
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
			const error = comoErrorDeCaja(comoError(rechazo));
			const campo = primerCampoRechazado(CAMPOS, error.errores);
			if (campo !== null) {
				this.rechazo.set(error);
				if (campo === 'caja') {
					this.formulario.caja().reset('');
					this.cajas.reload();
				}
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
