package bo.edu.uagrm.tienda.service;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.function.BooleanSupplier;

import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.repository.CategoriaRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

// HU-22 RF-14: las fotos guardadas antes pierden sus datos ocultos al arrancar (lo lanza VersionesAlArrancar). Una ya
// limpia se lee y no se vuelve a escribir. Sin bloquear la fila, como VersionesFaltantes
@Slf4j
@Component
@RequiredArgsConstructor
public class FotosPorLimpiar {

	private final ProductoRepository productoRepository;
	private final CategoriaRepository categoriaRepository;
	private final AlmacenImagenes almacen;
	private final TransactionTemplate transaccion;

	public void limpiar() {
		for (Long idProducto : productoRepository.idsConImagenes()) {
			try {
				for (String foto : fotosDe(idProducto)) {
					limpiar(foto, () -> fotosDe(idProducto).contains(foto));
				}
			} catch (RuntimeException error) {
				log.warn("Las fotos del producto {} quedan sin limpiar", idProducto, error);
			}
		}
		for (Categoria categoria : categoriaRepository.findAll()) {
			String foto = categoria.getImagen();
			if (foto != null) {
				limpiar(foto, () -> categoriaRepository.findById(categoria.getIdCategoria())
						.filter(actual -> Objects.equals(actual.getImagen(), foto)).isPresent());
			}
		}
	}

	private void limpiar(String foto, BooleanSupplier sigueEnUso) {
		try {
			byte[] guardada = almacen.leer(foto).orElse(null);
			if (guardada == null) {
				return;
			}
			byte[] limpia = DatosOcultos.quitar(guardada, FormatoImagen.deArchivo(foto));
			if (Arrays.equals(guardada, limpia)) {
				return;
			}
			almacen.reemplazar(foto, limpia);
			// Si se quitó mientras se limpiaba, su archivo ya se había borrado y este quedaría huérfano
			if (!sigueEnUso.getAsBoolean()) {
				almacen.borrar(foto);
			}
		} catch (RuntimeException error) {
			// Dañada, o falla el disco: queda como está y se sigue con las demás
			log.warn("La foto {} queda sin limpiar", foto, error);
		}
	}

	// En su propia transacción de lectura: la lista es perezosa
	private List<String> fotosDe(Long idProducto) {
		return transaccion.execute(estado -> productoRepository.findById(idProducto)
				.map(producto -> List.copyOf(producto.getImagenes())).orElse(List.of()));
	}
}
