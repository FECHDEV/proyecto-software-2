import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	inject,
	Injector,
	NgZone,
	signal,
	viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CajasService } from '../../core/api/cajas.service';
import { mensajeDeError, mensajeDelCodigo } from '../../core/api/mensajes-error';
import { VentasService } from '../../core/api/ventas.service';
import { ConCambiosSinGuardar } from '../../core/guards/cambios-sin-guardar.guard';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { DECIMALES_DE_UNIDAD } from '../../core/modelos/inventario';
import { AVISOS_DE_RECHAZO, ResultadoSimulado } from '../../core/modelos/pedido';
import { unidadPara } from '../../core/modelos/producto';
import {
	Comprador,
	MAXIMO_LINEAS_DE_VENTA,
	MedioPago,
	ProductoParaVenta,
	Venta,
} from '../../core/modelos/venta';
import { cantidadConPaso, leerCantidad, problemaDeCantidad } from '../../shared/formato/cantidades';
import { cantidad, enCentavos, leerMonto, MAXIMO_MONTO, precio } from '../../shared/formato/precios';
import { DialogoConfirmacion, PedidoDeConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { Precio } from '../../shared/precio/precio';
import { PasoDeCantidad } from '../../shared/paso-de-cantidad/paso-de-cantidad';
import { BusquedaDeComprador } from './busqueda-de-comprador';
import { BusquedaDeProductos } from './busqueda-de-productos';
import { QrDeVenta } from './qr-de-venta';
import { Icono } from '../../shared/icono/icono';

// Cada cuánto pregunta la pantalla si llegó el pago mientras el QR está a la vista (RF-8), como en línea
export const INTERVALO_DE_CONSULTA = 5000;
const MAXIMA_CANTIDAD = 999;

// Una línea de la venta como está en la pantalla: el producto que trajo la búsqueda y la cantidad como se escribió
interface LineaEnVenta {
	producto: ProductoParaVenta;
	texto: string;
}

// «Nueva venta» (HU-23 RF-1 a RF-14): el Empleado o el Administrador arma la
// venta del mostrador, elige al comprador y cobra en efectivo o con QR. El
// precio, el stock y el total los decide el servidor: la pantalla los muestra y
// manda el total que vio, que solo se compara (RF-14). Las líneas viven en la
// pantalla hasta cobrar: con QR, cancelar las deja para cobrar de otra forma
// RF-33: salir con el QR a la vista no cancela la venta, que espera el pago hasta vencer (RF-10)
const SALIR_CON_QR: PedidoDeConfirmacion = {
	titulo: 'Hay un cobro con QR en curso',
	mensaje: 'Si sale, la venta sigue esperando el pago hasta que venza a los 10 minutos.',
	confirmar: 'Salir',
	desistir: 'Quedarme',
};

const SALIR_SIN_COBRAR: PedidoDeConfirmacion = {
	titulo: 'La venta no se cobró',
	mensaje: 'Si sale ahora, se pierden los productos armados.',
	confirmar: 'Salir sin cobrar',
	desistir: 'Seguir con la venta',
};

@Component({
	selector: 'app-venta',
	imports: [DialogoConfirmacion, Icono, PasoDeCantidad, QrDeVenta, BusquedaDeComprador, BusquedaDeProductos, Precio, RouterLink],
	templateUrl: './venta.page.html',
	styleUrl: './venta.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(window:beforeunload)': 'alCerrarLaPestana($event)' },
})
export class VentaPage implements ConCambiosSinGuardar {
	private readonly ventas = inject(VentasService);
	private readonly router = inject(Router);
	private readonly zona = inject(NgZone);
	private readonly injector = inject(Injector);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);
	// RF-33: ya cobrada, ir al comprobante no pregunta. Se marca antes de navegar: si no, el guard preguntaría
	private readonly cobrada = signal(false);

	protected readonly precio = precio;
	protected readonly cantidad = cantidad;
	protected readonly unidadPara = unidadPara;

	// --- Las líneas (RF-2, RF-3) ---

	protected readonly lineas = signal<readonly LineaEnVenta[]>([]);
	protected readonly avisoDeLineas = signal('');
	// Por producto: lo que dijo el servidor al rechazar (RF-12)
	protected readonly rechazos = signal<ReadonlyMap<number, string>>(new Map());

	// En centavos enteros: sumar decimales en JavaScript deja restos (85 + 8,46 = 93,46000000000001)
	protected readonly total = computed(
		() => this.lineas().reduce((suma, linea) => suma + (centavos(linea) ?? 0), 0) / 100,
	);
	protected readonly hayProblemas = computed(() => this.lineas().some((linea) => this.problema(linea) !== null));

	// --- El comprador (RF-4, RF-25 a RF-27): lo busca BusquedaDeComprador ---

	protected readonly comprador = signal<Comprador | null>(null);

	// --- La caja de quien vende (HU-27 RF-3) ---

	private readonly miCaja = inject(CajasService).mia(signal(true));
	// Por qué no se cobra en efectivo; vacío si se puede, o si todavía no se sabe: entonces decide el servidor
	protected readonly sinCaja = computed(() => {
		const respuesta = this.miCaja.hasValue() ? this.miCaja.value() : undefined;
		if (respuesta === undefined || respuesta.caja?.sirveHoy === true) {
			return '';
		}
		return mensajeDelCodigo(respuesta.caja === null ? 'CAJA_SIN_ABRIR' : 'CAJA_SIN_CERRAR');
	});

	// --- El cobro (RF-5 a RF-9) ---

	// Lo que se acaba de agregar, para quien no ve la lista (RF-38)
	protected readonly agregado = signal('');
	protected readonly recibido = signal('');
	protected readonly recibidoLeido = computed(() => leerMonto(this.recibido()));
	protected readonly cambio = computed(() => {
		const recibido = this.recibidoLeido();
		return recibido === null ? null : redondear(recibido - this.total());
	});
	protected readonly registrando = signal(false);
	protected readonly error = signal('');
	protected readonly errorDeRecibido = signal('');
	// RF-40: qué falta para cobrar, desde que se intenta hasta que cambia la venta
	private readonly intento = signal(false);
	protected readonly falta = computed(() => {
		if (!this.intento()) {
			return '';
		}
		if (this.lineas().length === 0) {
			return 'Agregue al menos un producto.';
		}
		return this.hayProblemas() ? 'Corrija las cantidades marcadas.' : '';
	});
	// La venta con QR que espera el pago; null mientras se arma
	protected readonly conQr = signal<Venta | null>(null);
	protected readonly segundos = signal(0);
	private readonly consultando = signal(false);
	protected readonly cancelando = signal(false);
	protected readonly simulando = signal(false);
	protected readonly avisoDelPago = signal('');

	constructor() {
		// RF-8: mientras el QR está a la vista, la pantalla pregunta sola y cuenta
		// el tiempo que queda. Fuera de la zona, como el pago en línea
		effect((alLimpiar) => {
			const venta = this.conQr();
			if (venta === null) {
				return;
			}
			this.segundos.set(venta.segundosParaPagar);
			const id = venta.idPedido;
			const consulta = this.zona.runOutsideAngular(() =>
				setInterval(() => void this.consultar(id, false), INTERVALO_DE_CONSULTA),
			);
			const cuenta = this.zona.runOutsideAngular(() =>
				setInterval(() => this.segundos.update((quedan) => Math.max(0, quedan - 1)), 1000),
			);
			alLimpiar(() => {
				clearInterval(consulta);
				clearInterval(cuenta);
			});
		});
	}

	// RF-2: el mismo producto suma uno a su línea; uno nuevo entra con 1
	protected agregar(producto: ProductoParaVenta): void {
		if (this.bloqueada()) {
			return;
		}
		this.avisoDeLineas.set('');
		this.intento.set(false);
		const lineas = this.lineas();
		const indice = lineas.findIndex((linea) => linea.producto.idProducto === producto.idProducto);
		if (indice >= 0) {
			this.pasar(indice, 1);
			this.agregado.set(`${producto.nombre}: ${this.lineas()[indice].texto} en la venta.`);
			return;
		}
		if (lineas.length >= MAXIMO_LINEAS_DE_VENTA) {
			this.avisoDeLineas.set(`La venta admite hasta ${MAXIMO_LINEAS_DE_VENTA} productos.`);
			return;
		}
		this.lineas.set([...lineas, { producto, texto: '1' }]);
		this.olvidarRechazo(producto.idProducto);
		this.agregado.set(`${producto.nombre}: 1 en la venta.`);
	}

	// --- Líneas ---

	protected cambiar(indice: number, texto: string): void {
		this.actualizar(indice, texto);
	}

	protected conPaso(linea: LineaEnVenta, paso: 1 | -1): number | null {
		return cantidadConPaso(leerCantidad(linea.texto) ?? 0, paso, decimales(linea), MAXIMA_CANTIDAD);
	}

	protected pasar(indice: number, paso: 1 | -1): void {
		const nueva = this.conPaso(this.lineas()[indice], paso);
		if (nueva !== null) {
			this.actualizar(indice, cantidad(nueva));
		}
	}

	protected quitar(indice: number): void {
		if (this.bloqueada()) {
			return;
		}
		this.olvidarAvisos();
		const quitada = this.lineas()[indice];
		this.lineas.set(this.lineas().filter((_, cada) => cada !== indice));
		this.olvidarRechazo(quitada.producto.idProducto);
	}

	// Por qué la cantidad escrita no sirve; null si sirve (RF-2, RF-13)
	protected problema(linea: LineaEnVenta): string | null {
		if (linea.texto.trim() === '') {
			return 'Escriba la cantidad.';
		}
		return problemaDeCantidad(linea.texto, { decimales: decimales(linea), maximo: MAXIMA_CANTIDAD, positiva: true });
	}

	// RF-3: pide más de lo que hay disponible
	protected pasaDelDisponible(linea: LineaEnVenta): boolean {
		const pedida = leerCantidad(linea.texto);
		return pedida !== null && pedida > linea.producto.disponible;
	}

	protected subtotal(linea: LineaEnVenta): number | null {
		return subtotal(linea);
	}

	protected disponible(producto: ProductoParaVenta): string {
		return `${cantidad(producto.disponible)} ${unidadPara(producto.unidad, producto.disponible)}`;
	}

	// --- Comprador ---

	// RF-27: el botón que se tocó desaparece; el foco pasa a lo que lo reemplaza y no se pierde en la página
	// (revisión de interfaz, 18/11/2026)
	protected elegirComprador(cuenta: Comprador): void {
		if (this.bloqueada()) {
			return;
		}
		this.comprador.set(cuenta);
		this.enfocar('volver-consumidor-final');
	}

	protected aConsumidorFinal(): void {
		if (!this.bloqueada()) {
			this.comprador.set(null);
			this.enfocar('texto-comprador');
		}
	}

	private enfocar(id: string): void {
		afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
	}

	// --- Cobro ---

	// Cambió la venta: lo que se dijo del último agregado y de lo recibido ya no vale
	private olvidarAvisos(): void {
		this.agregado.set('');
		this.errorDeRecibido.set('');
		this.intento.set(false);
	}

	// RF-39: el error era de lo que se escribió antes
	protected alEscribirRecibido(texto: string): void {
		this.recibido.set(texto);
		this.errorDeRecibido.set('');
	}

	// RF-40: en el celular la línea marcada queda lejos de los botones, así que el foco va a ella
	private faltaAlgo(): boolean {
		this.error.set('');
		this.intento.set(true);
		const marcada = this.lineas().find((linea) => this.problema(linea) !== null);
		if (marcada !== undefined) {
			this.enfocar(`cantidad-${marcada.producto.idProducto}`);
		}
		return this.falta() !== '';
	}

	// RF-5, RF-6: lo recibido no puede ser menor que el total
	protected async cobrarEnEfectivo(): Promise<void> {
		this.errorDeRecibido.set('');
		if (this.faltaAlgo()) {
			return;
		}
		const recibido = this.recibidoLeido();
		if (recibido === null) {
			this.errorDeRecibido.set('Escriba lo recibido con números, por ejemplo 100 o 100,50.');
			return;
		}
		if (recibido > MAXIMO_MONTO) {
			this.errorDeRecibido.set(`Lo recibido admite hasta ${precio(MAXIMO_MONTO)}.`);
			return;
		}
		if (recibido < this.total()) {
			this.errorDeRecibido.set('Lo recibido no alcanza para el total.');
			return;
		}
		const venta = await this.registrar('EFECTIVO', recibido);
		if (venta !== null) {
			this.cobrada.set(true);
			void this.router.navigate(['/ventas', venta.idPedido]);
		}
	}

	// RF-7: reserva el stock y muestra el QR; si el sistema de pago no lo generó, la venta ya se canceló
	protected async cobrarConQr(): Promise<void> {
		if (this.faltaAlgo()) {
			return;
		}
		const venta = await this.registrar('QR', null);
		if (venta !== null) {
			this.avisoDelPago.set('');
			this.conQr.set(venta);
		}
	}

	// RF-8: «Ya pagó» pregunta en el acto
	protected yaPago(): void {
		const venta = this.conQr();
		if (venta !== null) {
			void this.consultar(venta.idPedido, true);
		}
	}

	// RF-9: cancela y deja las líneas para cobrar de otra forma
	protected async cancelarQr(): Promise<void> {
		const venta = this.conQr();
		if (venta === null || this.cancelando()) {
			return;
		}
		this.cancelando.set(true);
		try {
			const cancelada = await this.ventas.cancelar(venta.idPedido);
			this.alCambiar(cancelada);
		} catch (rechazo: unknown) {
			const error = comoError(rechazo);
			// Ya se pagó, venció o canceló: se pregunta cómo quedó
			if (error.codigo === 'PEDIDO_NO_PENDIENTE') {
				await this.consultar(venta.idPedido, false);
			} else {
				this.avisoDelPago.set(mensajeDeError(error));
			}
		} finally {
			this.cancelando.set(false);
		}
	}

	// Herramienta de pruebas, solo con el simulador: lo que haría el banco, y después la consulta
	protected async simular(resultado: ResultadoSimulado): Promise<void> {
		const venta = this.conQr();
		if (venta === null || this.simulando()) {
			return;
		}
		this.simulando.set(true);
		try {
			await this.ventas.simular(venta.idPedido, resultado);
		} catch (rechazo: unknown) {
			this.avisoDelPago.set(mensajeDeError(comoError(rechazo)));
			return;
		} finally {
			this.simulando.set(false);
		}
		await this.consultar(venta.idPedido, false);
	}

	// Mientras espera una respuesta o hay un QR a la vista, la venta no se cambia
	protected bloqueada(): boolean {
		return this.registrando() || this.conQr() !== null;
	}

	protected puedeCobrar(): boolean {
		return this.lineas().length > 0 && !this.hayProblemas() && !this.bloqueada();
	}

	// Un segundo toque mientras espera no registra dos veces (casos límite)
	private async registrar(medio: MedioPago, recibido: number | null): Promise<Venta | null> {
		if (!this.puedeCobrar()) {
			return null;
		}
		this.error.set('');
		this.rechazos.set(new Map());
		this.registrando.set(true);
		const total = this.total();
		try {
			return await this.ventas.registrar({
				lineas: this.lineas().map((linea) => ({
					idProducto: linea.producto.idProducto,
					cantidad: leerCantidad(linea.texto) ?? 0,
				})),
				idCliente: this.comprador()?.idUsuario ?? null,
				medio,
				recibido,
				totalEsperado: total,
			});
		} catch (rechazo: unknown) {
			await this.rechazada(comoError(rechazo));
			return null;
		} finally {
			this.registrando.set(false);
		}
	}

	// RF-12: cada línea dice por qué y cuánto hay; RF-14: se traen los precios de hoy
	private async rechazada(error: ErrorApi): Promise<void> {
		if (error.codigo === 'STOCK_INSUFICIENTE' && error.lineas !== undefined) {
			const rechazos = new Map<number, string>();
			for (const linea of error.lineas) {
				const producto = this.lineas().find((cada) => cada.producto.idProducto === linea.idProducto)?.producto;
				const disponible =
					linea.motivo === 'NO_ALCANZA' && producto !== undefined && linea.disponible !== undefined
						? `: hay ${cantidad(linea.disponible)} ${unidadPara(producto.unidad, linea.disponible)}`
						: '';
				rechazos.set(linea.idProducto, `${AVISOS_DE_RECHAZO[linea.motivo]}${disponible}.`);
				if (producto !== undefined && linea.disponible !== undefined) {
					this.conDisponible(linea.idProducto, linea.disponible);
				}
			}
			this.rechazos.set(rechazos);
			this.error.set('Algunos productos no se pueden vender así. Corrija los marcados.');
			// La primera línea marcada recibe el foco: en el celular queda lejos del botón (DESIGN.md → Error)
			const primera = error.lineas[0]?.idProducto;
			afterNextRender(() => document.getElementById(`cantidad-${primera}`)?.focus(), { injector: this.injector });
			return;
		}
		if (error.codigo === 'TOTAL_CAMBIADO') {
			await this.actualizarPrecios();
			this.error.set('Cambió un precio mientras armaba la venta. Revise el total nuevo y cobre otra vez.');
			return;
		}
		this.error.set(mensajeDeError(error));
		// HU-27 RF-3: la cerraron mientras armaba la venta, o pasó la medianoche
		if (error.codigo === 'CAJA_SIN_ABRIR' || error.codigo === 'CAJA_SIN_CERRAR') {
			this.miCaja.reload();
		}
	}

	private async actualizarPrecios(): Promise<void> {
		const lineas = await Promise.all(
			this.lineas().map(async (linea) => {
				try {
					const deHoy = await this.ventas.precioDeHoy(linea.producto.idProducto);
					return { ...linea, producto: { ...linea.producto, ...deHoy } };
				} catch {
					return linea;
				}
			}),
		);
		this.lineas.set(lineas);
	}

	// Una consulta a la vez. Las automáticas no muestran un error de red: se vuelve a preguntar en la próxima vuelta
	private async consultar(idPedido: number, pedidaPorQuienVende: boolean): Promise<void> {
		if (this.consultando()) {
			return;
		}
		this.consultando.set(true);
		if (pedidaPorQuienVende) {
			this.avisoDelPago.set('');
		}
		try {
			const venta = await this.ventas.consultar(idPedido);
			if (this.conQr()?.idPedido !== idPedido) {
				return;
			}
			if (pedidaPorQuienVende && venta.estado === 'PENDIENTE_PAGO') {
				this.avisoDelPago.set('Todavía no llegó el pago. Si el cliente ya pagó, espere unos segundos.');
			}
			this.alCambiar(venta);
		} catch (rechazo: unknown) {
			if (pedidaPorQuienVende) {
				this.avisoDelPago.set(mensajeDeError(comoError(rechazo)));
			}
		} finally {
			this.consultando.set(false);
		}
	}

	// --- Salir (RF-33) ---

	// Con líneas armadas o un QR a la vista, salir pregunta; ya cobrada, no
	tieneCambiosSinGuardar(): boolean {
		return !this.cobrada() && (this.conQr() !== null || this.lineas().length > 0);
	}

	confirmarSalida(): Promise<boolean> {
		return this.dialogo().abrir(this.conQr() !== null ? SALIR_CON_QR : SALIR_SIN_COBRAR);
	}

	// Cerrar la pestaña o recargar: el navegador muestra su propio aviso
	protected alCerrarLaPestana(evento: BeforeUnloadEvent): void {
		if (this.tieneCambiosSinGuardar()) {
			evento.preventDefault();
		}
	}

	// Cobrada, al comprobante, también si ya volvió todo (HU-26); cancelada o vencida, de vuelta a armar con las mismas
	// líneas
	private alCambiar(venta: Venta): void {
		if (['ENTREGADO', 'PAGADO', 'DEVUELTO'].includes(venta.estado)) {
			this.cobrada.set(true);
			this.conQr.set(null);
			void this.router.navigate(['/ventas', venta.idPedido]);
			return;
		}
		if (venta.estado !== 'PENDIENTE_PAGO') {
			this.conQr.set(null);
			this.error.set(
				venta.estado === 'VENCIDO'
					? 'El QR venció sin pago y el stock volvió. Puede cobrar otra vez.'
					: 'Se canceló el cobro con QR. Puede cobrar en efectivo o generar otro QR.',
			);
			return;
		}
		this.conQr.set(venta);
	}

	private actualizar(indice: number, texto: string): void {
		this.olvidarAvisos();
		if (this.bloqueada()) {
			return;
		}
		const lineas = [...this.lineas()];
		lineas[indice] = { ...lineas[indice], texto };
		this.lineas.set(lineas);
		this.olvidarRechazo(lineas[indice].producto.idProducto);
	}

	private conDisponible(idProducto: number, disponible: number): void {
		this.lineas.set(
			this.lineas().map((linea) =>
				linea.producto.idProducto === idProducto ? { ...linea, producto: { ...linea.producto, disponible } } : linea,
			),
		);
	}

	private olvidarRechazo(idProducto: number): void {
		if (this.rechazos().has(idProducto)) {
			const rechazos = new Map(this.rechazos());
			rechazos.delete(idProducto);
			this.rechazos.set(rechazos);
		}
	}
}

function decimales(linea: LineaEnVenta): number {
	return DECIMALES_DE_UNIDAD[linea.producto.unidad];
}

function subtotal(linea: LineaEnVenta): number | null {
	const total = centavos(linea);
	return total === null ? null : total / 100;
}

function centavos(linea: LineaEnVenta): number | null {
	const pedida = leerCantidad(linea.texto);
	if (pedida === null) {
		return null;
	}
	return enCentavos(linea.producto.precio, pedida);
}

function redondear(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 100) / 100;
}
