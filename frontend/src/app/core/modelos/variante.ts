// Espejo de GrupoVariantesResponse (HU-34): las medidas, colores o potencias de un mismo producto. Cada variante es un
// producto; el orden de la lista es el que ve el cliente
export interface GrupoDeVariantes {
	idGrupo: number;
	nombre: string;
	// Lo que las diferencia: «Medida»
	dato: string;
	variantes: Variante[];
}

export interface Variante {
	idProducto: number;
	codigo: string;
	nombre: string;
	precio: number;
	activo: boolean;
	valor: string;
}

// El mismo límite que GrupoVariantesRequest
export const MAXIMO_VARIANTES = 30;

// «3 medidas», con el dato que escribió el Administrador. Si no es una sola palabra, «3 opciones»: el plural de «Tamaño
// de broca» no sale de una regla
export function cuantasVariantes(cuantas: number, dato: string): string {
	const palabra = dato.trim().toLowerCase();
	return `${cuantas} ${/^\p{L}+$/u.test(palabra) ? plural(palabra) : 'opciones'}`;
}

function plural(palabra: string): string {
	if (/[aeioué]$/.test(palabra)) {
		return `${palabra}s`;
	}
	if (palabra.endsWith('z')) {
		return `${palabra.slice(0, -1)}ces`;
	}
	if (palabra.endsWith('ión')) {
		return `${palabra.slice(0, -2)}ones`;
	}
	// Ya en plural, si alguien escribió «Medidas»
	return palabra.endsWith('s') ? palabra : `${palabra}es`;
}
