package bo.edu.uagrm.tienda.dto;

import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Opinion;

// Una opinión como la ve cualquiera (HU-35 RF-8): de la cuenta, solo «Ana P.». variante es la comprada, si el producto
// está en un grupo
public record OpinionResponse(Long idOpinion, String autor, int estrellas, String comentario, LocalDateTime fecha,
		boolean editada, String variante, String respuesta) {

	public static OpinionResponse from(Opinion opinion) {
		return new OpinionResponse(opinion.getIdOpinion(), opinion.autor(), opinion.getEstrellas(),
				opinion.getComentario(), opinion.getFecha(), opinion.isEditada(), opinion.getProducto().getVariante(),
				opinion.getRespuesta());
	}
}
