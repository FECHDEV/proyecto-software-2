// Espejo de las respuestas de HU-35. Los límites son los de OpinionRequest y RespuestaOpinionRequest
export const TEXTO_DE_OPINION_MAXIMO = 500;

// El promedio, con un decimal, y cuántas hay
export interface ResumenDeOpiniones {
	promedio: number;
	cantidad: number;
}

// Como la ve cualquiera: autor es «Ana P.», y variante la que compró, si el producto está en un grupo
export interface Opinion {
	idOpinion: number;
	autor: string;
	estrellas: number;
	comentario: string | null;
	fecha: string;
	editada: boolean;
	variante: string | null;
	respuesta: string | null;
}

export interface OpinionPropia {
	estrellas: number;
	comentario: string | null;
	oculta: boolean;
	respuesta: string | null;
}

export interface MiOpinion {
	idProducto: number;
	producto: string;
	imagen: string | null;
	puedeOpinar: boolean;
	opinion: OpinionPropia | null;
}

export interface SolicitudDeOpinion {
	estrellas: number;
	comentario: string;
}

export interface OpinionEnGestion {
	idOpinion: number;
	idProducto: number;
	producto: string;
	autor: string;
	estrellas: number;
	comentario: string | null;
	fecha: string;
	editada: boolean;
	oculta: boolean;
	respuesta: string | null;
}

export type FiltroDeOpiniones = 'TODAS' | 'POR_RESPONDER' | 'OCULTAS';

export const FILTROS_DE_OPINIONES: readonly { valor: FiltroDeOpiniones; nombre: string; vacio: string }[] = [
	{ valor: 'TODAS', nombre: 'Todas', vacio: 'Todavía no hay opiniones.' },
	{ valor: 'POR_RESPONDER', nombre: 'Por responder', vacio: 'No hay opiniones por responder.' },
	{ valor: 'OCULTAS', nombre: 'Ocultas', vacio: 'No hay opiniones ocultas.' },
];
