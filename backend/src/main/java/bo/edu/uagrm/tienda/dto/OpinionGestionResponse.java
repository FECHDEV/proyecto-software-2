package bo.edu.uagrm.tienda.dto;

import java.time.LocalDateTime;

import bo.edu.uagrm.tienda.entity.Opinion;

// Una opinión en la lista del Administrador (HU-35 RF-12)
public record OpinionGestionResponse(Long idOpinion, Long idProducto, String producto, String autor, int estrellas,
		String comentario, LocalDateTime fecha, boolean editada, boolean oculta, String respuesta) {

	public static OpinionGestionResponse from(Opinion opinion) {
		return new OpinionGestionResponse(opinion.getIdOpinion(), opinion.getProducto().getIdProducto(),
				opinion.getProducto().getNombre(), opinion.autor(), opinion.getEstrellas(), opinion.getComentario(),
				opinion.getFecha(), opinion.isEditada(), opinion.isOculta(), opinion.getRespuesta());
	}
}
