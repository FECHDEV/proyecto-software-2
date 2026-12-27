import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	ElementRef,
	inject,
	input,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { applyEach, form, FormField, hidden, required, schema, submit, validate } from '@angular/forms/signals';

import { CajasService } from '../../core/api/cajas.service';
import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo, primerMensaje } from '../../core/api/mensajes-error';
import {
	DatosDeDevolucionDeProductos,
	FichaDePedido,
	NOMBRES_DE_MEDIO_DE_DEVOLUCION,
	porDevolver,
} from '../../core/modelos/despacho';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { DECIMALES_DE_UNIDAD } from '../../core/modelos/inventario';
import { LineaDePedido, MedioDeDevolucion } from '../../core/modelos/pedido';
import { unidadPara } from '../../core/modelos/producto';
import { CajaDeSalida, idDeCaja } from '../../shared/caja-de-salida/caja-de-salida';
import { leerCantidad, problemaDeCantidad } from '../../shared/formato/cantidades';
import { fechaCorta } from '../../shared/formato/fechas';
import { cantidad, enCentavos, precio } from '../../shared/formato/precios';
import { enfocarCampo, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';
import { comoErrorDeCaja, reglasDelDinero } from './reglas-del-dinero';

type Destino = 'VENTA' | 'DANADO';

interface LineaDelFormulario {
	idProducto: number;
	cantidad: string;
	destino: Destino | '';
	// Para las reglas de la cantidad: no se escriben en la pantalla
	queda: number;
	decimales: number;
}

interface DatosDelFormulario {
	lineas: LineaDelFormulario[];
	motivo: string;
	medio: MedioDeDevolucion | '';
	comprobante: string;
	caja: string;
}

const VACIO: DatosDelFormulario = { lineas: [], motivo: '', medio: '', comprobante: '', caja: '' };
const FALTA_EL_MOTIVO = 'Escriba por qué se devuelve.';

// Las mismas reglas que DevolucionProductosRequest y DespachoService (RF-3); el backend sigue decidiendo. Un producto
// sin cantidad no vuelve, y no se le pide destino
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	validate(ruta.lineas, ({ value }) =>
		value().every((linea) => linea.cantidad.trim() === '')
			? { kind: 'ninguno', message: 'Escriba cuánto vuelve de al menos un producto.' }
			: null,
	);
	applyEach(ruta.lineas, (linea) => {
		validate(linea.cantidad, ({ value, valueOf }) => {
			const queda = valueOf(linea.queda);
			const leida = leerCantidad(value());
			if (leida !== null && leida > queda) {
				return { kind: 'queda', message: `${queda === 1 ? 'Queda' : 'Quedan'} ${cantidad(queda)} por devolver.` };
			}
			const problema = problemaDeCantidad(value(), {
				decimales: valueOf(linea.decimales),
				maximo: queda,
				positiva: true,
			});
			return problema === null ? null : { kind: 'cantidad', message: problema };
		});
		hidden(linea.destino, ({ valueOf }) => valueOf(linea.cantidad).trim() === '');
		required(linea.destino, { message: 'Elija si vuelve a la venta o está dañado.' });
	});
	required(ruta.motivo, { message: FALTA_EL_MOTIVO });
	sinEspaciosSolos(ruta.motivo, FALTA_EL_MOTIVO);
	hastaCaracteres(ruta.motivo, 200, 'El motivo admite hasta 200 caracteres.');
	reglasDelDinero(ruta.medio, ruta.comprobante, ruta.caja);
});

// Registrar los productos que volvieron de un pedido entregado y el dinero ya devuelto (HU-26 RF-1 a RF-5). Lo abre la
// ficha del pedido, solo para el Administrador y en plazo
@Component({
	selector: 'app-devolver-productos',
	imports: [CajaDeSalida, FormField],
	templateUrl: './devolver-productos.html',
	styleUrls: ['./registrar-devolucion.scss', './devolver-productos.scss'],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DevolverProductos {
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
	// Las que tenía el pedido al abrir el diálogo (RF-8)
	private vistas = 0;
	private destruido = false;
	// HU-27 RF-6: el diálogo es solo del Administrador
	protected readonly cajas = inject(CajasService).abiertas(signal(true));

	protected readonly medios = ['EFECTIVO', 'TRANSFERENCIA'] as const;
	protected readonly nombresDeMedio = NOMBRES_DE_MEDIO_DE_DEVOLUCION;
	protected readonly destinos: readonly { valor: Destino; nombre: string }[] = [
		{ valor: 'VENTA', nombre: 'Vuelve a la venta' },
		{ valor: 'DANADO', nombre: 'Está dañado' },
	];
	protected readonly precio = precio;
	protected readonly fecha = fechaCorta;

	// Las líneas del pedido en el orden del formulario: solo las que tienen algo por devolver
	protected readonly lineas = computed(() =>
		this.datos().lineas.map(({ idProducto }) => this.ficha().lineas.find((linea) => linea.idProducto === idProducto)!),
	);

	// RF-5: como el servidor (Pedido.devolverProductos), por lo acumulado de cada línea y en centavos enteros
	protected readonly importe = computed(() => {
		const ficha = this.ficha();
		const total = this.datos().lineas.reduce((suma, escrita) => {
			const linea = ficha.lineas.find((cada) => cada.idProducto === escrita.idProducto);
			const vuelve = leerCantidad(escrita.cantidad);
			if (linea === undefined || vuelve === null || vuelve > escrita.queda) {
				return suma;
			}
			const antes = (Math.round(linea.cantidad * 100) - Math.round(escrita.queda * 100)) / 100;
			return suma + enCentavos(linea.precio, antes + vuelve) - enCentavos(linea.precio, antes);
		}, 0);
		return total / 100;
	});

	constructor() {
		inject(DestroyRef).onDestroy(() => (this.destruido = true));
	}

	protected queda(linea: LineaDePedido): string {
		const queda = porDevolver(this.ficha(), linea);
		return `${cantidad(queda)} ${unidadPara(linea.unidad, queda)}`;
	}

	protected abrir(): void {
		if (!this.enviando()) {
			const ficha = this.ficha();
			this.vistas = ficha.devoluciones.length;
			this.formulario().reset({
				...VACIO,
				lineas: ficha.lineas
					.map((linea) => ({
						idProducto: linea.idProducto,
						cantidad: '',
						destino: '' as const,
						queda: porDevolver(ficha, linea),
						decimales: DECIMALES_DE_UNIDAD[linea.unidad],
					}))
					.filter((linea) => linea.queda > 0),
			});
			this.rechazo.set(null);
		}
		this.cajas.reload(); // pudo abrirse o cerrarse alguna
		this.dialogo().nativeElement.showModal();
	}

	// Mientras se registra no se cierra: parecería cancelado, y se registra igual (HU-25, revisión de código)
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

	protected mensajeDe(campo: 'motivo' | 'medio' | 'comprobante' | 'caja'): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected mensajeDeLinea(indice: number, campo: 'cantidad' | 'destino'): string {
		const estado = this.formulario.lineas[indice][campo]();
		return estado.touched() && estado.invalid() ? primerMensaje(estado.errors()) : '';
	}

	// Solo lo de la lista entera: que no vuelva nada, o lo que rechazó el servidor
	protected readonly mensajeDeLineas = computed(() => {
		const estado = this.formulario.lineas();
		if (estado.touched() && estado.errors().length > 0) {
			return primerMensaje(estado.errors());
		}
		const delServidor = this.rechazo()?.errores?.find((error) => error.campo.startsWith('lineas'));
		return delServidor === undefined ? '' : `Revise los productos: ${delServidor.mensaje}.`;
	});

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
			this.enfocar(this.primerError());
		}
	}

	// En el orden de la pantalla
	private primerError(): string | null {
		const lineas = this.datos().lineas;
		if (this.formulario.lineas().errors().length > 0) {
			return `cantidad-${lineas[0].idProducto}`;
		}
		for (const [indice, { idProducto }] of lineas.entries()) {
			for (const campo of ['cantidad', 'destino'] as const) {
				if (this.formulario.lineas[indice][campo]().invalid()) {
					return `${campo}-${idProducto}`;
				}
			}
		}
		return (['motivo', 'medio', 'comprobante', 'caja'] as const).find((campo) => this.formulario[campo]().invalid()) ?? null;
	}

	private async enviar(idPedido: number, valores: DatosDelFormulario): Promise<void> {
		const { lineas, motivo, medio, comprobante, caja } = valores;
		if (medio === '') {
			return;
		}
		const datos: DatosDeDevolucionDeProductos = {
			devolucionesVistas: this.vistas,
			lineas: lineas
				.filter((linea) => linea.cantidad.trim() !== '')
				.map((linea) => ({
					idProducto: linea.idProducto,
					cantidad: leerCantidad(linea.cantidad) ?? 0,
					vuelveALaVenta: linea.destino === 'VENTA',
				})),
			motivo: motivo.trim(),
			medio,
			comprobante: medio === 'TRANSFERENCIA' ? comprobante.trim() : null,
			idCaja: medio === 'EFECTIVO' ? idDeCaja(caja) : null,
		};
		try {
			const devuelta = await this.despacho.devolverProductos(idPedido, datos);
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
			const campo = error.errores?.some((cada) => cada.campo.startsWith('lineas'))
				? `cantidad-${lineas[0].idProducto}`
				: primerCampoRechazado(['motivo', 'medio', 'comprobante', 'caja'], error.errores);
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

	private enfocar(campo: string | null): void {
		enfocarCampo(this.elemento.nativeElement, campo === null ? null : `productos-${campo}`);
	}
}
