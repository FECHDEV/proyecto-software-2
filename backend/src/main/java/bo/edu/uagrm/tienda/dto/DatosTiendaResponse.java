package bo.edu.uagrm.tienda.dto;

import bo.edu.uagrm.tienda.entity.DatosTienda;

// Lo que ve cualquiera, sin sesión (HU-33 RF-6); null lo que no está cargado
public record DatosTiendaResponse(String direccion, String horario, String whatsapp) {

	public static DatosTiendaResponse from(DatosTienda datos) {
		return new DatosTiendaResponse(datos.getDireccion(), datos.getHorario(), datos.getWhatsapp());
	}
}
