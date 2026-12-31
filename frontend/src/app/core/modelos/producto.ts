// Espejo de ProductoResponse, ProductoResumenResponse y ProductoRequest del backend (HU-07)

export type UnidadVenta = 'UNIDAD' | 'METRO' | 'KILO' | 'LITRO' | 'CAJA' | 'PAR' | 'ROLLO';

export const UNIDADES: readonly UnidadVenta[] = ['UNIDAD', 'METRO', 'KILO', 'LITRO', 'CAJA', 'PAR', 'ROLLO'];

// Cómo se nombran en pantalla; en el código siguen siendo los del backend
export const NOMBRES_DE_UNIDAD: Record<UnidadVenta, string> = {
	UNIDAD: 'Unidad',
	METRO: 'Metro',
	KILO: 'Kilo',
	LITRO: 'Litro',
	CAJA: 'Caja',
	PAR: 'Par',
	ROLLO: 'Rollo',
};

// Junto a una cantidad, en singular solo con 1: «1 unidad», «40 unidades», «2,5 metros» (revisión total)
const PLURALES_DE_UNIDAD: Record<UnidadVenta, string> = {
	UNIDAD: 'unidades',
	METRO: 'metros',
	KILO: 'kilos',
	LITRO: 'litros',
	CAJA: 'cajas',
	PAR: 'pares',
	ROLLO: 'rollos',
};

export function unidadPara(unidad: UnidadVenta, cantidad: number): string {
	return cantidad === 1 ? NOMBRES_DE_UNIDAD[unidad].toLowerCase() : pluralDeUnidad(unidad);
}

// En una etiqueta («Cantidad (unidades)»)
export function pluralDeUnidad(unidad: UnidadVenta): string {
	return PLURALES_DE_UNIDAD[unidad];
}

// Los mismos límites que ProductoService y ProductoRequest
export const MAXIMO_IMAGENES = 5;
export const MAXIMO_CARACTERISTICAS = 15;

export interface Caracteristica {
	nombre: string;
	valor: string;
}

export interface Producto {
	idProducto: number;
	codigo: string;
	nombre: string;
	marca: string | null;
	descripcion: string | null;
	precio: number;
	// Solo en la gestión, para el margen de los reportes (HU-18 RF-19)
	costo: number | null;
	unidad: UnidadVenta;
	idCategoria: number;
	categoria: string;
	activo: boolean;
	fechaAlta: string;
	ficha: Caracteristica[];
	// Nombres de archivo en orden: la primera es la principal
	imagenes: string[];
	// Sale en «Destacados» de la portada (HU-09 RF-4)
	destacado: boolean;
	// El modelo 3D, o null (HU-15)
	modelo: ModeloDeProducto | null;
	// Su grupo de variantes y su valor, o null (HU-34 RF-6)
	grupo: { idGrupo: number; nombre: string; dato: string; valor: string } | null;
}

// El archivo .glb que guardó el backend y su peso en bytes
export interface ModeloDeProducto {
	archivo: string;
	peso: number;
}

// Hasta 3 MB; más de 1 MB se acepta con un aviso (decisiones.md → Visor 3D y modelos)
export const MAXIMO_MODELO = 3 * 1024 * 1024;
export const MODELO_RECOMENDADO = 1024 * 1024;

// Una fila de la lista de la gestión
export interface ProductoResumen {
	idProducto: number;
	codigo: string;
	nombre: string;
	marca: string | null;
	categoria: string;
	precio: number;
	unidad: UnidadVenta;
	activo: boolean;
	imagenPrincipal: string | null;
	// Tiene modelo 3D (HU-15 RF-12)
	conModelo: boolean;
}

// Los filtros de la lista. null en categoría o estado es "todas"; la página
// empieza en 0, como en el backend.
export interface FiltrosDeProductos {
	categoria: number | null;
	activo: boolean | null;
	texto: string;
	pagina: number;
}

// Lo que edita el formulario. La categoría es el valor del select y el precio
// y el costo, el texto escrito, que acepta coma o punto: se convierten al enviar.
export interface DatosDeProducto {
	nombre: string;
	marca: string;
	descripcion: string;
	idCategoria: string;
	unidad: UnidadVenta;
	precio: string;
	// Vacío es sin costo
	costo: string;
	ficha: Caracteristica[];
	destacado: boolean;
	// Solo al crear una variante: «13 mm» (HU-34 RF-5)
	valor: string;
}
