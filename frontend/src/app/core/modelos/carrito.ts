import { cantidadConPaso } from '../../shared/formato/cantidades';
import { DECIMALES_DE_UNIDAD } from './inventario';
import { UnidadVenta } from './producto';

// Espejo de CarritoResponse y LineaCarritoResponse del backend (HU-11). Sin stock: la tienda nunca lo muestra

export type EstadoDeLinea = 'DISPONIBLE' | 'AGOTADO' | 'NO_DISPONIBLE' | 'CANTIDAD_INVALIDA';

// Lo que dice una línea que no se puede comprar (HU-11 RF-9)
export const AVISOS_DE_LINEA: Record<Exclude<EstadoDeLinea, 'DISPONIBLE'>, string> = {
	AGOTADO: 'Agotado',
	NO_DISPONIBLE: 'No disponible',
	CANTIDAD_INVALIDA: 'Corrija la cantidad',
};

export interface LineaDeCarrito {
	idProducto: number;
	nombre: string;
	// null si el producto no tiene fotos
	imagen: string | null;
	precio: number;
	// Con descuento (HU-24 RF-11, RF-12): precio es el que se cobra, y estos dos el normal y el porcentaje; null sin
	// descuento
	precioNormal: number | null;
	descuento: number | null;
	unidad: UnidadVenta;
	cantidad: number;
	// null si la línea no se puede comprar: no suma al total
	subtotal: number | null;
	estado: EstadoDeLinea;
}

export interface Carrito {
	lineas: LineaDeCarrito[];
	total: number;
	cantidadLineas: number;
	// El pedido que espera el pago, o null: mientras exista no se confirma otro (HU-12 RF-5)
	idPedidoPendiente: number | null;
	// Sin verificar, en lugar de «Continuar» va el aviso (HU-20 RF-7)
	correoVerificado: boolean;
	// Desde cuándo puede confirmar quien tuvo varios pedidos sin pagar, o null si puede ahora (HU-12 RF-20)
	confirmaDesde: string | null;
}

// Espejo de RecompraResponse (HU-29): los productos que no entraron, o no enteros
export type MotivoDeRecompra = 'NO_DISPONIBLE' | 'AGOTADO' | 'CAMBIO_DE_UNIDAD' | 'CARRITO_LLENO' | 'TOPE';

export interface Recompra {
	carrito: Carrito;
	agregados: number;
	avisos: { nombre: string; motivo: MotivoDeRecompra }[];
}

// La cantidad por línea (HU-11 RF-3); los decimales dependen de la unidad
export const CANTIDAD_MAXIMA_EN_CARRITO = 999;

// Lo que sigue al nombre del producto (HU-29 RF-6)
export const MOTIVOS_DE_RECOMPRA: Record<MotivoDeRecompra, string> = {
	NO_DISPONIBLE: 'ya no se vende.',
	AGOTADO: 'está agotado.',
	CAMBIO_DE_UNIDAD: 'ahora se vende por otra unidad.',
	CARRITO_LLENO: 'no entró, su carrito ya tiene 50 productos.',
	TOPE: `quedó en ${CANTIDAD_MAXIMA_EN_CARRITO}, el máximo por producto.`,
};

// Lo que dejan − y + en el detalle y en el carrito (RF-15). null si el botón no hace nada
export function cantidadConPasoEnCarrito(actual: number, paso: 1 | -1, unidad: UnidadVenta): number | null {
	return cantidadConPaso(actual, paso, DECIMALES_DE_UNIDAD[unidad], CANTIDAD_MAXIMA_EN_CARRITO);
}
