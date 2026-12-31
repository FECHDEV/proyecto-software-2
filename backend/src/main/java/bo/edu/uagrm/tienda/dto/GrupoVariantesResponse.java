package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.util.List;

import bo.edu.uagrm.tienda.entity.GrupoVariantes;
import bo.edu.uagrm.tienda.entity.Producto;

// Un grupo con sus variantes en orden, para la gestión (HU-34 RF-1, RF-3)
public record GrupoVariantesResponse(Long idGrupo, String nombre, String dato, List<Variante> variantes) {

	public record Variante(Long idProducto, String codigo, String nombre, BigDecimal precio, boolean activo,
			String valor) {
	}

	public static GrupoVariantesResponse from(GrupoVariantes grupo, List<Producto> enOrden) {
		return new GrupoVariantesResponse(grupo.getIdGrupo(), grupo.getNombre(), grupo.getDato(),
				enOrden.stream()
						.map(producto -> new Variante(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
								producto.getPrecio(), producto.isActivo(), producto.getVariante()))
						.toList());
	}
}
