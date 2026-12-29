package bo.edu.uagrm.tienda.service;

import java.util.List;

import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.repository.ProductoRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository.ProductoBuscable;
import lombok.RequiredArgsConstructor;

// La misma búsqueda de productos en toda la tienda (HU-09 RF-18 a RF-21). Compara en Java el texto de cada producto:
// alcanza para miles; con muchos más, un índice de texto de MySQL (plan 2026-12-29-hu-09-buscador)
@Component
@RequiredArgsConstructor
class BuscadorDeProductos {

	private final ProductoRepository productoRepository;

	// Los que coinciden, activos o no: cada pantalla filtra además los que muestra. null si no hay texto (no filtra)
	List<Long> ids(String texto) {
		if (texto == null) {
			return null;
		}
		TextoBuscado buscado = TextoBuscado.de(texto);
		if (buscado.vacio()) {
			return null;
		}
		return productoRepository.buscables().stream().filter(producto -> buscado.coincide(producto.texto()))
				.map(ProductoBuscable::idProducto).toList();
	}
}
