package bo.edu.uagrm.tienda.dto;

import java.util.List;

import bo.edu.uagrm.tienda.entity.GrupoVariantes;
import bo.edu.uagrm.tienda.entity.Producto;

// Para elegir la medida en la página del producto (HU-34 RF-13): el dato y sus valores en orden, con el que se mira.
// Como el resto del catálogo, solo si hay stock y nunca cuánto
public record VariantesResponse(String dato, List<Opcion> opciones) {

	public record Opcion(Long idProducto, String valor, boolean disponible) {
	}

	// null si no hay entre qué elegir
	public static VariantesResponse from(GrupoVariantes grupo, List<Producto> publicos) {
		return publicos.size() < 2 ? null
				: new VariantesResponse(grupo.getDato(),
						publicos.stream().map(producto -> new Opcion(producto.getIdProducto(), producto.getVariante(),
								producto.getStock().signum() > 0)).toList());
	}
}
