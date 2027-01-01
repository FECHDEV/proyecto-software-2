package bo.edu.uagrm.tienda.dto;

import bo.edu.uagrm.tienda.entity.Opinion;
import bo.edu.uagrm.tienda.entity.Producto;

// Para la pantalla de opinar (HU-35 RF-3 a RF-5): el producto, si se puede y la opinión que ya dio, o null
public record MiOpinionResponse(Long idProducto, String producto, String imagen, boolean puedeOpinar,
		Propia opinion) {

	public record Propia(int estrellas, String comentario, boolean oculta, String respuesta) {
	}

	public static MiOpinionResponse from(Producto producto, boolean puedeOpinar, Opinion opinion) {
		return new MiOpinionResponse(producto.getIdProducto(), producto.getNombre(),
				producto.getImagenes().isEmpty() ? null : producto.getImagenes().getFirst(), puedeOpinar,
				opinion == null ? null
						: new Propia(opinion.getEstrellas(), opinion.getComentario(), opinion.isOculta(),
								opinion.getRespuesta()));
	}
}
