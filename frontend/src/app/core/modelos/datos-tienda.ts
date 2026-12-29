// Espejo de DatosTiendaResponse y DatosTiendaRequest (HU-33): null lo que no está cargado
export interface DatosDeTienda {
	direccion: string | null;
	horario: string | null;
	// Los 8 dígitos de un celular de Bolivia, sin el 591
	whatsapp: string | null;
}

// El chat con la tienda, con el mensaje ya escrito si hay
export function enlaceDeWhatsapp(numero: string, mensaje?: string): string {
	const chat = `https://wa.me/591${numero}`;
	return mensaje === undefined ? chat : `${chat}?text=${encodeURIComponent(mensaje)}`;
}
