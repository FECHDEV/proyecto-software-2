import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { applyEach, form, FormField, hidden, required, schema, validate } from '@angular/forms/signals';

import { CajasService } from '../../core/api/cajas.service';
import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo, primerMensaje } from '../../core/api/mensajes-error';
import { DialogoDeRegistro } from '../../core/formularios/dialogo-de-registro';
import { comoErrorDeCaja, reglasDelDinero } from '../../core/formularios/reglas-del-dinero';
import {
	FichaDePedido,
	NOMBRES_DE_MEDIO_DE_DEVOLUCION,
	porDevolver,
} from '../../core/modelos/despacho';
import { ErrorApi } from '../../core/modelos/error-api';
import { DECIMALES_DE_UNIDAD } from '../../core/modelos/inventario';
import { LineaDePedido, MedioDeDevolucion } from '../../core/modelos/pedido';
import { unidadPara } from '../../core/modelos/producto';
import { CajaDeSalida, idDeCaja } from '../../shared/caja-de-salida/caja-de-salida';
import { leerCantidad, problemaDeCantidad } from '../../shared/formato/cantidades';
import { fechaCorta } from '../../shared/formato/fechas';
import { cantidad, enCentavos, precio } from '../../shared/formato/precios';
import { primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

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
const CAMPOS = ['motivo', 'medio', 'comprobante', 'caja'] as const;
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
export class DevolverProductos extends DialogoDeRegistro<DatosDelFormulario, FichaDePedido> {
	private readonly despacho = inject(DespachoService);

	protected readonly prefijo = 'productos';
	protected readonly datos = signal<DatosDelFormulario>(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);
	// Las que tenía el pedido al abrir el diálogo (RF-8)
	private vistas = 0;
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

	protected queda(linea: LineaDePedido): string {
		const queda = porDevolver(this.ficha(), linea);
		return `${cantidad(queda)} ${unidadPara(linea.unidad, queda)}`;
	}

	protected vaciar(): void {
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
	}

	protected override abrir(): void {
		this.cajas.reload(); // pudo abrirse o cerrarse alguna
		super.abrir();
	}

	protected mensajeDe(campo: (typeof CAMPOS)[number]): string {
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

	protected primerError(): string | null {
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
		return CAMPOS.find((campo) => this.formulario[campo]().invalid()) ?? null;
	}

	protected pedir({ idPedido }: FichaDePedido, datos: DatosDelFormulario): Promise<FichaDePedido> {
		const { lineas, motivo, medio, comprobante, caja } = datos;
		return this.despacho.devolverProductos(idPedido, {
			devolucionesVistas: this.vistas,
			lineas: lineas
				.filter((linea) => linea.cantidad.trim() !== '')
				.map((linea) => ({
					idProducto: linea.idProducto,
					cantidad: leerCantidad(linea.cantidad) ?? 0,
					vuelveALaVenta: linea.destino === 'VENTA',
				})),
			motivo: motivo.trim(),
			medio: medio as MedioDeDevolucion, // obligatorio: sin elegirlo no se llega acá
			comprobante: medio === 'TRANSFERENCIA' ? comprobante.trim() : null,
			idCaja: medio === 'EFECTIVO' ? idDeCaja(caja) : null,
		});
	}

	protected campoRechazado(error: ErrorApi): string | null {
		return error.errores?.some((cada) => cada.campo.startsWith('lineas'))
			? `cantidad-${this.datos().lineas[0].idProducto}`
			: primerCampoRechazado(CAMPOS, error.errores);
	}

	protected override alRechazar(ficha: FichaDePedido, motivo: ErrorApi): void {
		const error = comoErrorDeCaja(motivo);
		if (this.campoRechazado(error) === 'caja') {
			this.formulario.caja().reset('');
			this.cajas.reload();
		}
		super.alRechazar(ficha, error);
	}
}
