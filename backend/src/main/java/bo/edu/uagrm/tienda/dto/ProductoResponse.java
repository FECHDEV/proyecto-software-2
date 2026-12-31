package bo.edu.uagrm.tienda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.entity.UnidadVenta;

// Un producto completo, para el formulario de la gestión. Las imágenes van por nombre de archivo, en orden: la
// primera es la principal; el modelo 3D es null si no tiene (HU-15). Lleva el costo: solo lo lee el Administrador (HU-18 RF-19)
public record ProductoResponse(Long idProducto, String codigo, String nombre, String marca, String descripcion,
		BigDecimal precio, BigDecimal costo, UnidadVenta unidad, Long idCategoria, String categoria, boolean activo,
		LocalDateTime fechaAlta, List<CaracteristicaResponse> ficha, List<String> imagenes, boolean destacado, ModeloResponse modelo,
		Grupo grupo) {

	// En qué grupo de variantes está y con qué valor, o null (HU-34 RF-6)
	public record Grupo(Long idGrupo, String nombre, String dato, String valor) {

		static Grupo from(Producto producto) {
			return producto.getGrupo() == null ? null
					: new Grupo(producto.getGrupo().getIdGrupo(), producto.getGrupo().getNombre(),
							producto.getGrupo().getDato(), producto.getVariante());
		}
	}

	// Lee la categoría, el grupo y las colecciones: dentro de la transacción
	public static ProductoResponse from(Producto producto) {
		return new ProductoResponse(producto.getIdProducto(), producto.getCodigo(), producto.getNombre(),
				producto.getMarca(), producto.getDescripcion(), producto.getPrecio(), producto.getCosto(), producto.getUnidad(),
				producto.getCategoria().getIdCategoria(), producto.getCategoria().getNombre(), producto.isActivo(),
				producto.getFechaAlta(), producto.getFicha().stream().map(CaracteristicaResponse::from).toList(),
				List.copyOf(producto.getImagenes()), producto.isDestacado(), ModeloResponse.from(producto),
				Grupo.from(producto));
	}
}
