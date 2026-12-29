import {
	DevolucionDeProductos,
	Envio,
	EstadoDePedido,
	LineaDePedido,
	LineaDevuelta,
	MedioDeDevolucion,
	TipoDeEnvio,
} from './pedido';
import { Canal, MedioPago } from './venta';

// Espejo de PedidoDespachoResumenResponse y PedidoDespachoResponse del backend (HU-17)

// TODOS no filtra; POR_ENTREGAR junta «Pagado» y «Listo para retirar», y es la lista de entrada (HU-28 RF-14)
export type EstadoDeDespacho = EstadoDePedido | 'POR_ENTREGAR' | 'TODOS';

// En el orden del selector: lo que espera retiro primero
export const ESTADOS_DE_DESPACHO: readonly EstadoDeDespacho[] = [
	'POR_ENTREGAR',
	'PAGADO',
	'LISTO',
	'ENTREGADO',
	'PENDIENTE_PAGO',
	'PAGO_A_DEVOLVER',
	'PAGO_DEVUELTO',
	'DEVUELTO',
	'CANCELADO',
	'VENCIDO',
	'ANULADO',
	'TODOS',
];

// TODOS no filtra (HU-23 RF-16)
export type CanalDeDespacho = Canal | 'TODOS';
export const CANALES_DE_DESPACHO: readonly CanalDeDespacho[] = ['TODOS', 'EN_LINEA', 'TIENDA'];

export interface FiltrosDeDespacho {
	estado: EstadoDeDespacho;
	canal: CanalDeDespacho;
	texto: string;
	pagina: number;
}

// Lo que filtra, para la dirección y para la API: «Por entregar» es lo de entrada y
// no viaja, como todos los canales, el texto vacío y la primera página
export function consultaDeDespacho(filtros: FiltrosDeDespacho): Record<string, string | number> {
	const texto = filtros.texto.trim();
	return {
		...(filtros.estado === 'POR_ENTREGAR' ? {} : { estado: filtros.estado }),
		...(filtros.canal === 'TODOS' ? {} : { canal: filtros.canal }),
		...(texto === '' ? {} : { texto }),
		...(filtros.pagina > 0 ? { pagina: filtros.pagina } : {}),
	};
}

// Un pedido en la lista del personal (RF-1)
export interface PedidoEnDespacho {
	idPedido: number;
	estado: EstadoDePedido;
	confirmado: string;
	pagado: string | null;
	// null en una venta del mostrador (HU-23 RF-16)
	nombreRetira: string | null;
	cantidadProductos: number;
	total: number;
	canal: Canal;
	// null si se retira; enviado: si ya salió (HU-31 RF-7, RF-10)
	envio: TipoDeEnvio | null;
	enviado: boolean;
}

// La ficha (RF-4). entregadoPor: nombre y apellido de quien registró la entrega
export interface FichaDePedido {
	idPedido: number;
	estado: EstadoDePedido;
	lineas: LineaDePedido[];
	total: number;
	nombreRetira: string | null;
	telefonoRetira: string | null;
	nota: string | null;
	confirmado: string;
	pagado: string | null;
	entregado: string | null;
	entregadoPor: string | null;
	// null en el consumidor final de una venta del mostrador
	clienteNombre: string | null;
	clienteCorreo: string | null;
	// Solo en el mostrador (HU-23 RF-16): el medio, quién vendió y la anulación
	canal: Canal;
	medioPago: MedioPago | null;
	vendidoPor: string | null;
	anulado: string | null;
	anuladoPor: string | null;
	motivoAnulacion: string | null;
	// Con el pago devuelto (HU-25 RF-7)
	devuelto: string | null;
	devueltoPor: string | null;
	medioDevolucion: MedioDeDevolucion | null;
	comprobanteDevolucion: string | null;
	notaDevolucion: string | null;
	// Los productos que volvieron (HU-26 RF-11)
	devoluciones: DevolucionEnFicha[];
	// El último día en que se aceptan (AAAA-MM-DD), null si no está entregado; devolvible: si hoy se aceptan (RF-1)
	devolverHasta: string | null;
	devolvible: boolean;
	// Quién lo marcó listo para retirar y cuándo; null si no se marcó (HU-28 RF-5)
	listo: string | null;
	listoPor: string | null;
	// Los códigos equivocados que todavía se aceptan (RF-10). El código no llega nunca al personal (RF-3)
	intentosDeCodigo: number;
	// Por qué se entregó sin el código (RF-12)
	motivoSinCodigo: string | null;
	// null si se retira en la tienda (HU-31 RF-7)
	envio: Envio | null;
}

// Espejo de SalidaRequest (HU-31 RF-9): el delivery o la empresa de trufis. null: lo que no se escribió o no corresponde
export interface DatosDeSalida {
	transporte: string;
	telefono: string | null;
	lugar: string | null;
}

// Espejo de EntregaRequest (HU-28 RF-9, RF-12): uno de los dos. Una venta del mostrador va sin ninguno
export type DatosDeEntrega = { codigo: string } | { motivoSinCodigo: string };

// Espejo de DevolucionDespachoResponse: con lo que solo ve el personal
export interface DevolucionEnFicha extends DevolucionDeProductos {
	registradaPor: string;
	motivo: string;
	lineas: (LineaDevuelta & { vuelveALaVenta: boolean })[];
}

// Lo que queda de una línea, sumado en centésimos: 3,5 − 0,1 da 3,4 y no 3,4000000000000004
export function porDevolver(ficha: Pick<FichaDePedido, 'devoluciones'>, linea: LineaDePedido): number {
	const devuelto = ficha.devoluciones
		.flatMap((devolucion) => devolucion.lineas)
		.filter((devuelta) => devuelta.idProducto === linea.idProducto)
		.reduce((suma, devuelta) => suma + Math.round(devuelta.cantidad * 100), 0);
	return (Math.round(linea.cantidad * 100) - devuelto) / 100;
}

// Espejo de DevolucionProductosRequest (HU-26 RF-2). devolucionesVistas: cuántas tenía el pedido al abrir el diálogo
export interface DatosDeDevolucionDeProductos {
	devolucionesVistas: number;
	lineas: { idProducto: number; cantidad: number; vuelveALaVenta: boolean }[];
	motivo: string;
	medio: MedioDeDevolucion;
	comprobante: string | null;
	// De qué caja salió el efectivo; null si de ninguna o por transferencia (HU-27 RF-6)
	idCaja: number | null;
}

export const NOMBRES_DE_MEDIO_DE_DEVOLUCION: Record<MedioDeDevolucion, string> = {
	TRANSFERENCIA: 'Transferencia',
	EFECTIVO: 'Efectivo',
};

// Espejo de DevolucionRequest (HU-25 RF-2). comprobante: null en efectivo; nota: null si quedó vacía
export interface DatosDeDevolucion {
	medio: MedioDeDevolucion;
	comprobante: string | null;
	// De qué caja salió el efectivo; null si de ninguna o por transferencia (HU-27 RF-6)
	idCaja: number | null;
	nota: string | null;
}
