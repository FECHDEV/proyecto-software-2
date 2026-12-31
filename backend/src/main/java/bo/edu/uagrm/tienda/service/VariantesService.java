package bo.edu.uagrm.tienda.service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.GrupoVariantesRequest;
import bo.edu.uagrm.tienda.dto.GrupoVariantesRequest.Variante;
import bo.edu.uagrm.tienda.dto.GrupoVariantesResponse;
import bo.edu.uagrm.tienda.entity.Categoria;
import bo.edu.uagrm.tienda.entity.GrupoVariantes;
import bo.edu.uagrm.tienda.entity.Producto;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException;
import bo.edu.uagrm.tienda.exception.CamposInvalidosException.CampoInvalido;
import bo.edu.uagrm.tienda.exception.GrupoNoEncontradoException;
import bo.edu.uagrm.tienda.repository.GrupoVariantesRepository;
import bo.edu.uagrm.tienda.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;

// Los grupos de variantes (HU-34; decisiones.md → Variantes). Se bloquea primero el grupo y después sus productos por id
// ascendente, como en una venta: Hibernate escribe la fila entera del producto, con su stock. READ_COMMITTED, para leer
// lo que dejó quien tenía el bloqueo
@Service
@RequiredArgsConstructor
public class VariantesService {

	private final GrupoVariantesRepository grupoRepository;
	private final ProductoRepository productoRepository;

	@Transactional(readOnly = true)
	public GrupoVariantesResponse obtener(Long idGrupo) {
		GrupoVariantes grupo = grupoRepository.findById(idGrupo).orElseThrow(GrupoNoEncontradoException::new);
		return GrupoVariantesResponse.from(grupo, productoRepository.delGrupo(idGrupo));
	}

	@Transactional(isolation = Isolation.READ_COMMITTED)
	public GrupoVariantesResponse crear(GrupoVariantesRequest solicitud) {
		return guardar(grupoRepository.save(GrupoVariantes.crear(solicitud.nombre(), solicitud.dato())), solicitud);
	}

	@Transactional(isolation = Isolation.READ_COMMITTED)
	public GrupoVariantesResponse editar(Long idGrupo, GrupoVariantesRequest solicitud) {
		GrupoVariantes grupo = bloquear(idGrupo);
		grupo.editar(solicitud.nombre(), solicitud.dato());
		return guardar(grupo, solicitud);
	}

	// RF-4: los productos quedan como estaban, sueltos
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public void separar(Long idGrupo) {
		GrupoVariantes grupo = bloquear(idGrupo);
		bloquearProductos(productoRepository.idsDelGrupo(idGrupo)).values().forEach(Producto::sacarDelGrupo);
		grupoRepository.delete(grupo);
	}

	// RF-5: un producto recién creado, al final del grupo. Lo llama ProductoService, en su transacción
	void sumar(Producto nuevo, Long idGrupo, String valor) {
		GrupoVariantes grupo = grupoRepository.findConBloqueoByIdGrupo(idGrupo)
				.orElseThrow(() -> new CamposInvalidosException("idGrupo", "ya no existe"));
		if (valor == null) {
			throw new CamposInvalidosException("valor", "es obligatorio");
		}
		List<Producto> actuales = productoRepository.delGrupo(idGrupo);
		if (actuales.size() >= GrupoVariantesRequest.MAXIMO) {
			throw new CamposInvalidosException("idGrupo", "ya tiene " + GrupoVariantesRequest.MAXIMO + " variantes");
		}
		if (actuales.stream().anyMatch(otra -> Categoria.clave(otra.getVariante()).equals(Categoria.clave(valor)))) {
			throw new CamposInvalidosException("valor", "ya está en otra variante");
		}
		nuevo.ponerEnGrupo(grupo, valor, actuales.isEmpty() ? 0 : actuales.getLast().getOrdenVariante() + 1);
	}

	private GrupoVariantesResponse guardar(GrupoVariantes grupo, GrupoVariantesRequest solicitud) {
		List<Long> anteriores = productoRepository.idsDelGrupo(grupo.getIdGrupo());
		Set<Long> todos = new TreeSet<>(anteriores);
		solicitud.variantes().forEach(variante -> todos.add(variante.idProducto()));
		Map<Long, Producto> productos = bloquearProductos(todos);
		exigirVariantes(grupo, solicitud.variantes(), productos);

		Set<Long> salen = new HashSet<>(anteriores);
		List<Producto> enOrden = new ArrayList<>();
		for (Variante variante : solicitud.variantes()) {
			Producto producto = productos.get(variante.idProducto());
			producto.ponerEnGrupo(grupo, variante.valor(), enOrden.size());
			enOrden.add(producto);
			salen.remove(variante.idProducto());
		}
		salen.forEach(id -> productos.get(id).sacarDelGrupo());
		return GrupoVariantesResponse.from(grupo, enOrden);
	}

	// RF-2: todos los errores juntos, cada uno en su fila
	private static void exigirVariantes(GrupoVariantes grupo, List<Variante> variantes, Map<Long, Producto> productos) {
		List<CampoInvalido> errores = new ArrayList<>();
		Set<Long> ids = new HashSet<>();
		Set<String> valores = new HashSet<>();
		for (int i = 0; i < variantes.size(); i++) {
			Variante variante = variantes.get(i);
			String fila = "variantes[" + i + "].";
			Producto producto = productos.get(variante.idProducto());
			if (producto == null) {
				errores.add(new CampoInvalido(fila + "idProducto", "ya no existe"));
			} else if (!ids.add(variante.idProducto())) {
				errores.add(new CampoInvalido(fila + "idProducto", "está repetido"));
			} else if (producto.getGrupo() != null && !producto.getGrupo().getIdGrupo().equals(grupo.getIdGrupo())) {
				errores.add(new CampoInvalido(fila + "idProducto",
						"ya está en el grupo «" + producto.getGrupo().getNombre() + "»"));
			}
			if (!valores.add(Categoria.clave(variante.valor()))) {
				errores.add(new CampoInvalido(fila + "valor", "ya está en otra variante"));
			}
		}
		if (!errores.isEmpty()) {
			throw new CamposInvalidosException(errores);
		}
	}

	private GrupoVariantes bloquear(Long idGrupo) {
		return grupoRepository.findConBloqueoByIdGrupo(idGrupo).orElseThrow(GrupoNoEncontradoException::new);
	}

	// Los que existen, por id ascendente
	private Map<Long, Producto> bloquearProductos(Iterable<Long> enOrden) {
		Map<Long, Producto> productos = new TreeMap<>();
		enOrden.forEach(id -> productoRepository.findConBloqueoByIdProducto(id)
				.ifPresent(producto -> productos.put(id, producto)));
		return productos;
	}
}
