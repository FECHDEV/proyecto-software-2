import { MedioDeDevolucion } from './pedido';
import { UnidadVenta } from './producto';

// Espejo de los DTO de /api/compras (HU-32)

export type EstadoDeCompra = 'POR_PAGAR' | 'PAGADA' | 'ANULADA';

export type FiltroDeCompras = 'POR_PAGAR' | 'VENCIDAS' | 'PAGADAS' | 'ANULADAS';

export const NOMBRES_DE_FILTRO_DE_COMPRAS: Record<FiltroDeCompras, string> = {
	POR_PAGAR: 'Por pagar',
	VENCIDAS: 'Vencidas',
	PAGADAS: 'Pagadas',
	ANULADAS: 'Anuladas',
};

export const FILTROS_DE_COMPRAS = Object.keys(NOMBRES_DE_FILTRO_DE_COMPRAS) as readonly FiltroDeCompras[];

// Los límites de CompraRequest
export const MAXIMO_LINEAS_DE_COMPRA = 100;
export const MAXIMA_CANTIDAD_COMPRADA = 99_999.99;

// null es todos
export interface FiltrosDeCompras {
	proveedor: number | null;
	estado: FiltroDeCompras | null;
	pagina: number;
}

export interface CompraEnLista {
	idCompra: number;
	fecha: string;
	proveedor: string;
	factura: string | null;
	total: number;
	estado: EstadoDeCompra;
	vence: string | null;
	vencida: boolean;
}

export interface LineaDeCompra {
	idProducto: number;
	nombre: string;
	unidad: UnidadVenta;
	cantidad: number;
	costo: number;
	importe: number;
}

// pago y anulacion son null si no los tiene. cajero: de quién era la caja de la que salió; null si no salió de una.
// vuelveALaCaja: si se anulara ahora, el dinero vuelve a esa caja (RF-21)
export interface Compra extends CompraEnLista {
	registradaPor: string;
	idProveedor: number;
	nota: string | null;
	lineas: LineaDeCompra[];
	pago: {
		fecha: string;
		por: string;
		medio: MedioDeDevolucion;
		comprobante: string | null;
		cajero: string | null;
		vuelveALaCaja: boolean;
	} | null;
	anulacion: { fecha: string; por: string; motivo: string; volvioALaCaja: boolean } | null;
}

// Un producto para armar una compra (RF-9). entradas: lo que entró sin una compra en los últimos 7 días
export interface ProductoParaCompra {
	idProducto: number;
	codigo: string;
	nombre: string;
	unidad: UnidadVenta;
	activo: boolean;
	stock: number;
	costo: number | null;
	precio: number;
	entradas: { cantidad: number; ultima: string } | null;
}

export interface DatosDePago {
	medio: MedioDeDevolucion;
	comprobante: string | null;
	idCaja: number | null;
}

// A crédito van sin el pago; al contado, sin fecha límite
export interface DatosDeCompra extends Omit<DatosDePago, 'medio'> {
	idProveedor: number;
	factura: string | null;
	nota: string | null;
	lineas: { idProducto: number; cantidad: number; costo: number }[];
	credito: boolean;
	vence: string | null;
	medio: MedioDeDevolucion | null;
}
