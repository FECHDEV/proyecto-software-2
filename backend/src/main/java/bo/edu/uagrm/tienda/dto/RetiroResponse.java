package bo.edu.uagrm.tienda.dto;

// Dónde y cuándo retirar (HU-12 RF-17); cada uno es null si no está cargado (HU-33)
public record RetiroResponse(String direccion, String horario) {
}
