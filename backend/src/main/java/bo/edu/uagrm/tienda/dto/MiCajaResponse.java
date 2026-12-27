package bo.edu.uagrm.tienda.dto;

// La caja abierta de quien pregunta, o nula si no tiene (HU-27 RF-3). Dentro de un objeto: no tenerla no es un error
public record MiCajaResponse(CajaResponse caja) {
}
