import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	ElementRef,
	inject,
	Injector,
	signal,
	viewChild,
} from '@angular/core';
import { applyEach, form, FormField, hidden, required, schema, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';

import { CajasService } from '../../core/api/cajas.service';
import { ComprasService } from '../../core/api/compras.service';
import { errorDeLectura } from '../../core/api/error-de-lectura';
import { mensajeDeError, mensajeDelCampo } from '../../core/api/mensajes-error';
import { ProveedoresService } from '../../core/api/proveedores.service';
import { comoErrorDeCaja } from '../../core/formularios/reglas-del-dinero';
import { ConCambiosSinGuardar, SALIR_SIN_GUARDAR } from '../../core/guards/cambios-sin-guardar.guard';
import {
	DatosDeCompra,
	MAXIMA_CANTIDAD_COMPRADA,
	MAXIMO_LINEAS_DE_COMPRA,
	ProductoParaCompra,
} from '../../core/modelos/compra';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { DECIMALES_DE_UNIDAD } from '../../core/modelos/inventario';
import { hoyEnBolivia } from '../../core/modelos/reportes';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { leerCantidad, problemaDeCantidad } from '../../shared/formato/cantidades';
import { leerPrecio, precio, problemaDelPrecio } from '../../shared/formato/precios';
import { Icono } from '../../shared/icono/icono';
import { enfocarCampo } from '../../shared/formularios/primer-campo-con-error';
import { comoProblema, hastaCaracteres } from '../../shared/formularios/reglas-de-campo';
import { CAMPOS_DEL_PAGO, CamposDePago, comoDatosDePago, DatosDelPago, reglasDelPago, SIN_PAGO } from '../../core/formularios/campos-de-pago';
import { DatosDeLinea, importeEnCentavos, LineaDeCompraEditable } from './linea-de-compra';
import { ProductosParaComprar } from './productos-para-comprar';

interface DatosDelFormulario {
	idProveedor: string;
	factura: string;
	nota: string;
	lineas: DatosDeLinea[];
	forma: 'CONTADO' | 'CREDITO' | '';
	vence: string;
	pago: DatosDelPago;
}

const VACIA: DatosDelFormulario = {
	idProveedor: '',
	factura: '',
	nota: '',
	lineas: [],
	forma: '',
	vence: '',
	pago: SIN_PAGO,
};

const SIN_SABER = 'El servidor no respondió y no sabemos si se registró. Mire la lista de compras antes de repetirla.';

const SALIR_MIENTRAS_SE_REGISTRA = {
	titulo: 'La compra se está registrando',
	mensaje: 'Si sale ahora, puede quedar registrada igual. Mírela en la lista antes de repetirla.',
	confirmar: 'Salir',
	desistir: 'Esperar',
};

// Las mismas reglas que CompraRequest y CompraService; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	required(ruta.idProveedor, { message: 'Elija el proveedor.' });
	hastaCaracteres(ruta.factura, 60, 'El número admite hasta 60 caracteres.');
	hastaCaracteres(ruta.nota, 200, 'La nota admite hasta 200 caracteres.');
	validate(ruta.lineas, ({ value }) =>
		value().length === 0 ? { kind: 'vacia', message: 'Agregue al menos un producto.' } : null,
	);
	applyEach(ruta.lineas, (linea) => {
		required(linea.cantidad, { message: 'Escriba la cantidad.' });
		validate(linea.cantidad, ({ value, valueOf }) =>
			comoProblema(
				problemaDeCantidad(value(), {
					decimales: DECIMALES_DE_UNIDAD[valueOf(linea.producto).unidad],
					maximo: MAXIMA_CANTIDAD_COMPRADA,
					positiva: true,
				}),
			),
		);
		required(linea.costo, { message: 'Escriba el costo.' });
		validate(linea.costo, ({ value }) => comoProblema(problemaDelPrecio(value(), 'costo')));
	});
	required(ruta.forma, { message: 'Elija si es al contado o a crédito.' });
	hidden(ruta.vence, ({ valueOf }) => valueOf(ruta.forma) !== 'CREDITO');
	validate(ruta.vence, ({ value }) =>
		value() !== '' && value() < hoyEnBolivia()
			? { kind: 'pasada', message: 'La fecha límite no puede ser anterior a hoy.' }
			: null,
	);
	hidden(ruta.pago, ({ valueOf }) => valueOf(ruta.forma) !== 'CONTADO');
	reglasDelPago(ruta.pago);
});

// Registrar lo que llegó de un proveedor (HU-32 RF-5 a RF-15). El total lo calcula el servidor: acá se muestra igual
@Component({
	selector: 'app-nueva-compra',
	imports: [CamposDePago, DialogoConfirmacion, FormField, Icono, LineaDeCompraEditable, ProductosParaComprar, RouterLink],
	templateUrl: './nueva-compra.page.html',
	styleUrl: './nueva-compra.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(window:beforeunload)': 'alCerrarLaPestana($event)' },
})
export class NuevaCompraPage implements ConCambiosSinGuardar {
	private readonly compras = inject(ComprasService);
	private readonly router = inject(Router);
	private readonly injector = inject(Injector);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);

	private readonly datos = signal(VACIA);
	protected readonly formulario = form(this.datos, ESQUEMA);
	protected readonly enviando = signal(false);
	protected readonly rechazo = signal<ErrorApi | null>(null);
	protected readonly aviso = signal('');
	protected readonly avisoDeLineas = signal('');
	private readonly registrada = signal(false);
	private destruida = false;

	protected readonly recursoProveedores = inject(ProveedoresService).lista();
	protected readonly errorDeProveedores = errorDeLectura(this.recursoProveedores);
	// RF-3; undefined mientras llegan
	protected readonly proveedores = computed(() =>
		this.recursoProveedores.hasValue()
			? this.recursoProveedores.value()?.filter((proveedor) => proveedor.activo)
			: undefined,
	);
	protected readonly cajas = inject(CajasService).abiertas(signal(true));

	protected readonly total = computed(
		() => this.datos().lineas.reduce((suma, linea) => suma + (importeEnCentavos(linea) ?? 0), 0) / 100,
	);
	protected readonly precio = precio;

	constructor() {
		inject(DestroyRef).onDestroy(() => (this.destruida = true));
	}

	protected mensajeDe(campo: 'idProveedor' | 'factura' | 'nota' | 'lineas' | 'forma' | 'vence'): string {
		const estado = this.formulario[campo]();
		const mensaje = mensajeDelCampo(estado, campo, this.rechazo());
		// Con la fecha a medias, el navegador la da por inválida sin decir por qué
		return mensaje === '' && campo === 'vence' && estado.touched() && estado.invalid()
			? 'Complete la fecha o déjela vacía.'
			: mensaje;
	}

	protected agregar(producto: ProductoParaCompra): void {
		if (this.enviando()) {
			return;
		}
		this.avisoDeLineas.set('');
		const { lineas } = this.datos();
		// Uno que ya está no se repite (RF-7): se va a su cantidad
		if (!lineas.some((linea) => linea.producto.idProducto === producto.idProducto)) {
			if (lineas.length >= MAXIMO_LINEAS_DE_COMPRA) {
				this.avisoDeLineas.set(`Una compra admite hasta ${MAXIMO_LINEAS_DE_COMPRA} productos.`);
				return;
			}
			this.cambiarLineas([...lineas, { producto, cantidad: '', costo: '' }]);
		}
		this.enfocar(`cantidad-${producto.idProducto}`);
	}

	protected quitar(indice: number): void {
		if (!this.enviando()) {
			this.cambiarLineas(this.datos().lineas.filter((_, cada) => cada !== indice));
			this.enfocar('buscar');
		}
	}

	// Lo que rechazó el servidor nombra cada línea por su lugar, que cambió
	private cambiarLineas(lineas: DatosDeLinea[]): void {
		this.rechazo.set(null);
		this.datos.update((datos) => ({ ...datos, lineas }));
	}

	protected async registrar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.enviando()) {
			return;
		}
		this.rechazo.set(null);
		this.aviso.set('');
		this.enviando.set(true);
		await submit(this.formulario, {
			action: async () => {
				await this.enviar();
				return undefined;
			},
		});
		this.enviando.set(false);
		if (!this.registrada()) {
			this.enfocar(this.primerError());
		}
	}

	private async enviar(): Promise<void> {
		try {
			const { idCompra } = await this.compras.registrar(comoCompra(this.datos()));
			this.registrada.set(true);
			if (this.destruida) {
				return; // salió mientras se registraba: no se la trae de vuelta
			}
			void this.router.navigate(['/compras', idCompra]);
		} catch (causa: unknown) {
			this.alRechazar(comoErrorDeCaja(comoError(causa)));
		}
	}

	private alRechazar(error: ErrorApi): void {
		this.rechazo.set(error);
		if (error.errores?.some(({ campo }) => campo === 'caja')) {
			this.formulario.pago.caja().reset('');
			this.cajas.reload();
		}
		// Se desactivó mientras se armaba la compra
		if (error.errores?.some(({ campo }) => campo === 'idProveedor')) {
			this.formulario.idProveedor().reset('');
			this.recursoProveedores.reload();
		}
		// Sin respuesta no se sabe si quedó: repetirla sumaría el stock dos veces
		this.aviso.set(error.status === 0 || error.status >= 500 ? SIN_SABER : mensajeDeError(error));
	}

	// En el orden de la pantalla: lo que rechazó el servidor y, si no, lo que falta
	private primerError(): string | undefined {
		const rechazados = new Set(this.rechazo()?.errores?.map(({ campo }) => campo));
		const { lineas } = this.datos();
		const campos: [nombre: string, id: string, invalido: boolean][] = [
			['idProveedor', 'proveedor', this.formulario.idProveedor().invalid()],
			['factura', 'factura', this.formulario.factura().invalid()],
			['nota', 'nota', this.formulario.nota().invalid()],
			['lineas', 'buscar', lineas.length === 0],
			...lineas.flatMap(({ producto }, i): [string, string, boolean][] => [
				[`lineas[${i}].idProducto`, `cantidad-${producto.idProducto}`, false],
				[`lineas[${i}].cantidad`, `cantidad-${producto.idProducto}`, this.formulario.lineas[i].cantidad().invalid()],
				[`lineas[${i}].costo`, `costo-${producto.idProducto}`, this.formulario.lineas[i].costo().invalid()],
			]),
			['forma', 'forma', this.formulario.forma().invalid()],
			['vence', 'vence', this.formulario.vence().invalid()],
			...CAMPOS_DEL_PAGO.map((campo): [string, string, boolean] => [
				campo,
				campo,
				this.formulario.pago[campo]().invalid(),
			]),
		];
		const buscado = rechazados.size > 0 ? campos.find(([nombre]) => rechazados.has(nombre)) : undefined;
		return (buscado ?? campos.find(([, , invalido]) => invalido))?.[1];
	}

	private enfocar(id: string | undefined): void {
		if (id !== undefined) {
			afterNextRender(() => enfocarCampo(this.elemento.nativeElement, `compra-${id}`), { injector: this.injector });
		}
	}

	// Lo consulta cambiosSinGuardarGuard antes de navegar a otra pantalla
	tieneCambiosSinGuardar(): boolean {
		const { idProveedor, factura, nota, lineas } = this.datos();
		return !this.registrada() && (idProveedor + factura + nota !== '' || lineas.length > 0);
	}

	confirmarSalida(): Promise<boolean> {
		return this.dialogo().abrir(this.enviando() ? SALIR_MIENTRAS_SE_REGISTRA : SALIR_SIN_GUARDAR);
	}

	protected alCerrarLaPestana(evento: BeforeUnloadEvent): void {
		if (this.tieneCambiosSinGuardar()) {
			evento.preventDefault();
		}
	}
}

function comoCompra({ idProveedor, factura, nota, lineas, forma, vence, pago }: DatosDelFormulario): DatosDeCompra {
	const credito = forma === 'CREDITO';
	return {
		idProveedor: Number(idProveedor),
		factura: factura.trim() || null,
		nota: nota.trim() || null,
		lineas: lineas.map((linea) => ({
			idProducto: linea.producto.idProducto,
			cantidad: leerCantidad(linea.cantidad) ?? 0,
			costo: leerPrecio(linea.costo) ?? 0,
		})),
		credito,
		vence: credito ? vence || null : null,
		...(credito ? { medio: null, comprobante: null, idCaja: null } : comoDatosDePago(pago)),
	};
}
