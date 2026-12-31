import { DatosDeTarjeta } from '../../shared/tarjeta-producto/tarjeta-producto';
import { ResumenDeOpiniones } from './opinion';
import { Caracteristica, UnidadVenta } from './producto';
import { cuantasVariantes } from './variante';

// Espejo de ProductoTarjetaResponse, PortadaResponse y de los parámetros de
// GET /api/productos (HU-09). La API nunca dice cuánto stock hay: solo si hay.
// conModelo, para la marca «3D» de la tarjeta (HU-16)

export type OrdenCatalogo = 'RECIENTES' | 'PRECIO_ASC' | 'PRECIO_DESC' | 'NOMBRE';

export const ORDENES: readonly OrdenCatalogo[] = ['RECIENTES', 'PRECIO_ASC', 'PRECIO_DESC', 'NOMBRE'];

export const NOMBRES_DE_ORDEN: Record<OrdenCatalogo, string> = {
	RECIENTES: 'Más recientes',
	PRECIO_ASC: 'Precio: menor a mayor',
	PRECIO_DESC: 'Precio: mayor a menor',
	NOMBRE: 'Nombre (A-Z)',
};

// El mismo límite que CatalogoService.BUSQUEDA_MAXIMA
export const BUSQUEDA_MAXIMA = 100;

export interface ProductoEnTienda {
	idProducto: number;
	nombre: string;
	marca: string | null;
	precio: number;
	// Con descuento (HU-24 RF-11, RF-12): precio es el que se cobra, y estos dos el normal y el porcentaje; null sin
	// descuento
	precioNormal: number | null;
	descuento: number | null;
	unidad: UnidadVenta;
	imagenPrincipal: string | null;
	disponible: boolean;
	conModelo: boolean;
	// Cuando la tarjeta es de varias variantes (HU-34 RF-8): cuántas y qué las diferencia, null si es de un producto, y
	// si no todas cuestan lo mismo
	variantes: number | null;
	dato: string | null;
	desde: boolean;
}

export interface Seccion {
	idCategoria: number;
	nombre: string;
	productos: ProductoEnTienda[];
}

// Una lista vacía es una sección que no se muestra
export interface Portada {
	destacados: ProductoEnTienda[];
	recientes: ProductoEnTienda[];
	categorias: Seccion[];
}

// null es «todos»; la página empieza en 0, como en el backend
export interface FiltrosDeCatalogo {
	q: string;
	categoria: number | null;
	marca: string | null;
	precioMin: number | null;
	precioMax: number | null;
	disponibles: boolean;
	orden: OrdenCatalogo;
	pagina: number;
}

export const SIN_FILTROS: FiltrosDeCatalogo = {
	q: '',
	categoria: null,
	marca: null,
	precioMin: null,
	precioMax: null,
	disponibles: false,
	orden: 'RECIENTES',
	pagina: 0,
};

// Espejo de ProductoDetalleResponse (HU-10): como la tarjeta, sin la cantidad
// en stock. imagenes son nombres de archivo; la primera es la principal. modelo
// es el nombre del archivo del modelo 3D, o null (HU-16)
export interface ProductoEnDetalle {
	idProducto: number;
	codigo: string;
	nombre: string;
	marca: string | null;
	idCategoria: number;
	categoria: string;
	precio: number;
	// Con descuento (HU-24 RF-11, RF-12): precio es el que se cobra, y estos dos el normal y el porcentaje; null sin
	// descuento
	precioNormal: number | null;
	descuento: number | null;
	// El último día del descuento (AAAA-MM-DD), para buscadores (HU-24 RF-14); null sin descuento
	finDescuento: string | null;
	unidad: UnidadVenta;
	descripcion: string | null;
	ficha: Caracteristica[];
	imagenes: string[];
	disponible: boolean;
	modelo: string | null;
	// Entre qué se puede elegir, en orden y con el que se mira; null si no hay otra (HU-34 RF-13)
	variantes: { dato: string; opciones: OpcionDeVariante[] } | null;
	// null si nadie opinó (HU-35 RF-10)
	opiniones: ResumenDeOpiniones | null;
	relacionados: ProductoEnTienda[];
}


export interface OpcionDeVariante {
	idProducto: number;
	valor: string;
	disponible: boolean;
}

// Las versiones achicadas de una foto (HU-22): la de 400 para tarjetas, miniaturas, carrito y panel; la de 1200
// para el detalle. Sin ancho, el original (la galería a pantalla completa)
export type AnchoDeFoto = 400 | 1200;

// La única regla para la dirección de una foto: la usan la tienda y la gestión
export function urlDeImagen(idProducto: number, imagen: string, ancho?: AnchoDeFoto): string {
	const original = `/api/productos/${idProducto}/imagenes/${encodeURIComponent(imagen)}`;
	return ancho === undefined ? original : `${original}?ancho=${ancho}`;
}

// Para que el navegador elija según el ancho en pantalla y la densidad (HU-22 RF-11)
export function srcsetDeImagen(idProducto: number, imagen: string): string {
	return `${urlDeImagen(idProducto, imagen, 400)} 400w, ${urlDeImagen(idProducto, imagen, 1200)} 1200w`;
}

// La única regla para la dirección de un modelo 3D (HU-15, HU-16), sin sesión como las fotos
export function urlDeModelo(idProducto: number, archivo: string): string {
	return `/api/productos/${idProducto}/modelo/${encodeURIComponent(archivo)}`;
}

// La ruta del detalle (HU-10)
export function rutaDelProducto(idProducto: number): string {
	return `/producto/${idProducto}`;
}

// Lo que pinta la tarjeta de shared/. «Unidad» no se escribe junto al precio
export function aTarjeta(producto: ProductoEnTienda): DatosDeTarjeta {
	return {
		nombre: producto.nombre,
		marca: producto.marca,
		precio: producto.precio,
		precioNormal: producto.precioNormal,
		descuento: producto.descuento,
		unidad: producto.unidad === 'UNIDAD' ? null : producto.unidad.toLowerCase(),
		imagen:
			producto.imagenPrincipal === null ? null : urlDeImagen(producto.idProducto, producto.imagenPrincipal, 400),
		agotado: !producto.disponible,
		enlace: rutaDelProducto(producto.idProducto),
		conModelo: producto.conModelo,
		variantes:
			producto.variantes === null ? null : cuantasVariantes(producto.variantes, producto.dato ?? ''),
		desde: producto.desde,
	};
}

// Las tarjetas de una lista. Si alguna tiene marca, las demás le reservan la línea; si ninguna tiene, no queda el hueco
export function aTarjetas(productos: readonly ProductoEnTienda[]): DatosDeTarjeta[] {
	const reservaMarca = productos.some((producto) => producto.marca !== null);
	return productos.map((producto) => ({ ...aTarjeta(producto), reservaMarca }));
}
