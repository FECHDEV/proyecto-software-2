import { AVISOS_DE_LINEA } from './carrito';
import type { Canal, MedioPago } from './venta';
import { Pagina } from './pagina';
import { UnidadVenta } from './producto';

// Espejo de PedidoResponse, LineaPedidoResponse, RetiroResponse, CobroResponse y CancelacionResponse del
// backend (HU-12, HU-13). ENTREGADO: el personal lo entregó (HU-17). ANULADO: una venta del mostrador anulada (HU-23).
// PAGO_DEVUELTO: se devolvió el dinero de un «Pago a devolver» (HU-25). DEVUELTO: volvieron todos los productos (HU-26).
// LISTO: preparado, con el aviso enviado al Cliente (HU-28)

export type EstadoDePedido =
	| 'PENDIENTE_PAGO'
	| 'PAGADO'
	| 'LISTO'
	| 'CANCELADO'
	| 'VENCIDO'
	| 'PAGO_A_DEVOLVER'
	| 'ENTREGADO'
	| 'ANULADO'
	| 'PAGO_DEVUELTO'
	| 'DEVUELTO';

export const NOMBRES_DE_ESTADO: Record<EstadoDePedido, string> = {
	PENDIENTE_PAGO: 'Pendiente de pago',
	PAGADO: 'Pagado',
	LISTO: 'Listo para retirar',
	CANCELADO: 'Cancelado',
	VENCIDO: 'Vencido',
	PAGO_A_DEVOLVER: 'Pago a devolver',
	ENTREGADO: 'Entregado',
	ANULADO: 'Anulado',
	PAGO_DEVUELTO: 'Pago devuelto',
	DEVUELTO: 'Devuelto',
};

// Espejo de TipoEnvio; null es retiro en la tienda (HU-31)
export type TipoDeEnvio = 'DELIVERY' | 'TRUFI';

export const NOMBRES_DE_ENVIO: Record<TipoDeEnvio, string> = {
	DELIVERY: 'Envío con delivery',
	TRUFI: 'Envío por trufi',
};

// Espejo de EnvioResponse (HU-31 RF-7, RF-12). destino: la dirección o, por trufi, la localidad. transporte: el delivery
// o la empresa de trufis, null mientras no salió; lugar: dónde llega, solo por trufi
export interface Envio {
	tipo: TipoDeEnvio;
	destino: string;
	transporte: string | null;
	telefono: string | null;
	lugar: string | null;
}

// Cómo se lee un estado según la entrega: un envío que salió es «Entregado» para el sistema (HU-31 RF-8, RF-10)
export function nombreDelEstado(estado: EstadoDePedido, envio: TipoDeEnvio | null, enviado: boolean): string {
	if (estado === 'LISTO' && envio !== null) {
		return 'Listo para enviar';
	}
	if (estado === 'ENTREGADO' && enviado) {
		return envio === 'TRUFI' ? 'Enviado por trufi' : 'Entregado al delivery';
	}
	return NOMBRES_DE_ESTADO[estado];
}

// Lo mismo, con el pedido o la ficha enteros
export function nombreDelEstadoDe({ estado, envio }: { estado: EstadoDePedido; envio: Envio | null }): string {
	return nombreDelEstado(estado, envio?.tipo ?? null, envio?.transporte != null);
}

// Un pedido con envío que al final se retiró en la tienda se lee como un retiro (HU-31 RF-15)
export function seRetiro(estado: EstadoDePedido, enviado: boolean): boolean {
	return (estado === 'ENTREGADO' || estado === 'DEVUELTO') && !enviado;
}

// El envío, salvo que al final se haya retirado
export function envioDe({ estado, envio }: { estado: EstadoDePedido; envio: Envio | null }): Envio | null {
	return seRetiro(estado, envio?.transporte != null) ? null : envio;
}

// Espejo de OpcionesDeEnvioResponse: null si no hay mínimo o no hizo ningún envío de ese tipo (HU-31 RF-4, RF-6)
export interface OpcionesDeEnvio {
	ciudad: string;
	minimoTrufi: number | null;
	ultimaDireccion: string | null;
	ultimaLocalidad: string | null;
}

// El color del chip de cada estado (HU-14 RF-3). «Entregado» neutro: el verde
// queda para lo que falta entregar, que es lo que el personal busca (HU-17)
export const TONO_DE_ESTADO: Record<EstadoDePedido, string> = {
	PENDIENTE_PAGO: 'tono-aviso',
	PAGADO: 'tono-exito',
	LISTO: 'tono-exito',
	PAGO_A_DEVOLVER: 'tono-aviso',
	CANCELADO: 'tono-neutro',
	VENCIDO: 'tono-neutro',
	ENTREGADO: 'tono-neutro',
	ANULADO: 'tono-neutro',
	PAGO_DEVUELTO: 'tono-neutro',
	DEVUELTO: 'tono-neutro',
};

// Dónde y cuándo retirar (RF-17); null si no está configurado
export interface Retiro {
	direccion: string | null;
	horario: string | null;
}

// Como se confirmó: no cambia si el producto cambia después (RF-2)
export interface LineaDePedido {
	idProducto: number;
	nombre: string;
	unidad: UnidadVenta;
	// El que se cobró; con descuento, también el normal, el porcentaje y lo ahorrado en la línea (HU-24 RF-15).
	// null sin descuento y en los pedidos de antes
	precio: number;
	precioNormal: number | null;
	descuento: number | null;
	descontado: number | null;
	cantidad: number;
	subtotal: number;
}

export interface Pedido {
	idPedido: number;
	estado: EstadoDePedido;
	lineas: LineaDePedido[];
	total: number;
	// null en una venta del mostrador, que no tiene datos de retiro (HU-23 RF-17)
	nombreRetira: string | null;
	telefonoRetira: string | null;
	nota: string | null;
	confirmado: string;
	vence: string;
	// Los cuenta el servidor; 0 si ya no espera el pago (RF-8)
	segundosParaPagar: number;
	retiro: Retiro;
	// Cuándo se pagó; null si no (HU-13 RF-5)
	pagado: string | null;
	// El QR pendiente mientras espera el pago; null si no hay (HU-13 RF-1)
	cobro: Cobro | null;
	// Cuándo lo retiraron; null si no (HU-17 RF-10)
	entregado: string | null;
	// TIENDA: una venta del mostrador a nombre del Cliente (HU-23 RF-17)
	canal: Canal;
	// La del dinero de un «Pago a devolver»; null si no hubo (HU-25 RF-9)
	devolucion: Devolucion | null;
	// Las de productos ya entregados; vacía si no hubo (HU-26 RF-12)
	devoluciones: DevolucionDeProductos[];
	// Desde cuándo está listo; null si no se marcó (HU-28 RF-18)
	listo: string | null;
	// Solo mientras falta retirarlo (HU-28 RF-2)
	codigoRetiro: string | null;
	// null si se retira en la tienda (HU-31 RF-7)
	envio: Envio | null;
}

// Espejo de DevolucionProductosResponse: qué volvió y cuánto se devolvió. El motivo, el estado del producto y quién la
// registró son del personal (despacho.ts)
export interface DevolucionDeProductos {
	fecha: string;
	medio: MedioDeDevolucion;
	comprobante: string | null;
	total: number;
	lineas: LineaDevuelta[];
}

export interface LineaDevuelta {
	idProducto: number;
	nombre: string;
	unidad: UnidadVenta;
	cantidad: number;
	importe: number;
}

// Espejo de MedioDevolucion: cómo devolvió la tienda el dinero, no cómo se cobró
export type MedioDeDevolucion = 'TRANSFERENCIA' | 'EFECTIVO';

// Lo que el Cliente ve: la nota y quién la registró son del personal. comprobante: null en efectivo
export interface Devolucion {
	fecha: string;
	medio: MedioDeDevolucion;
	comprobante: string | null;
}

// Espejo de ComprobanteResponse (HU-14 RF-10): el comprobante de una compra hecha. fecha: cuándo se pagó;
// vendidoPor y medio: solo en el mostrador (en línea, medio es null: la pantalla dice «En línea»); recibido y cambio:
// solo en efectivo
export interface Comprobante {
	idPedido: number;
	fecha: string;
	cliente: string;
	vendidoPor: string | null;
	lineas: LineaDePedido[];
	total: number;
	medio: MedioPago | null;
	recibido: number | null;
	cambio: number | null;
	// Lo que se devolvió por productos; null si nada (HU-26 RF-13)
	devuelto: number | null;
}

// El QR que el Cliente paga y, si el sistema de pago la da, su página de pago.
// simulador: se muestran «Simular pago» y «Simular error» (HU-13 RF-12)
export interface Cobro {
	codigoQr: string;
	urlPasarela: string | null;
	simulador: boolean;
}

// Un pedido en «Mis pedidos» (HU-14 RF-1): lo que muestra la lista.
// cantidadProductos son las líneas del pedido
export interface PedidoResumen {
	idPedido: number;
	estado: EstadoDePedido;
	confirmado: string;
	cantidadProductos: number;
	// Los primeros productos y la foto del primero, null si no tiene (RF-14)
	nombres: string[];
	idProducto: number;
	imagen: string | null;
	total: number;
	segundosParaPagar: number;
	canal: Canal;
	// null si se retira; enviado: si ya salió (HU-31 RF-7, RF-10)
	envio: TipoDeEnvio | null;
	enviado: boolean;
}

// El que espera el pago aparte, para mostrarlo arriba (RF-2), y la página
export interface MisPedidos {
	pendiente: PedidoResumen | null;
	pagina: Pagina<PedidoResumen>;
}

// Lo que se fuerza en el simulador
export type ResultadoSimulado = 'PAGADO' | 'ERROR';

export interface Cancelacion {
	pedido: Pedido;
	// Las que no entraron porque el carrito ya tenía 50 (RF-16)
	lineasQueNoVolvieron: number;
}

// Lo que escribe el Cliente en la confirmación; el total es el que vio (RF-15)
export interface DatosDeConfirmacion {
	nombreRetira: string;
	telefonoRetira: string;
	nota: string;
	// null si lo retira en la tienda, y entonces el destino no cuenta (HU-31 RF-1)
	envio: TipoDeEnvio | null;
	destino: string;
	totalEsperado: number;
}

// Por qué una línea impide confirmar (RF-3): nunca cuánto stock hay
export type MotivoDeRechazo = 'AGOTADO' | 'NO_DISPONIBLE' | 'CANTIDAD_INVALIDA' | 'NO_ALCANZA';

export interface LineaRechazada {
	idProducto: number;
	motivo: MotivoDeRechazo;
	// Solo en la venta del mostrador: el personal ya ve el stock (HU-23 RF-12)
	disponible?: number;
	// Solo en la compra que no se puede anular (HU-32 RF-19)
	nombre?: string;
	otraUnidad?: boolean;
}

export const AVISOS_DE_RECHAZO: Record<MotivoDeRechazo, string> = {
	...AVISOS_DE_LINEA,
	NO_ALCANZA: 'No hay stock suficiente',
};
