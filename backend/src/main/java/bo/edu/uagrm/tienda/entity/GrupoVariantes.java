package bo.edu.uagrm.tienda.entity;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// Las medidas, colores o potencias de un mismo producto (HU-34; decisiones.md → Variantes). Cada variante es un
// Producto, que sabe en qué grupo está, con qué valor y en qué lugar
@Entity
@Table(name = "grupo_variantes")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class GrupoVariantes {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_grupo")
	private Long idGrupo;

	@Column(nullable = false, length = 120)
	private String nombre;

	// Sin tildes ni mayúsculas, para el buscador (RF-11). Más larga que el nombre, como la de Categoria
	@Column(name = "nombre_clave", nullable = false, length = 240)
	private String nombreClave;

	// Lo que diferencia a las variantes: «Medida», «Color»
	@Column(nullable = false, length = 40)
	private String dato;

	public static GrupoVariantes crear(String nombre, String dato) {
		GrupoVariantes grupo = new GrupoVariantes();
		grupo.editar(nombre, dato);
		return grupo;
	}

	public void editar(String nombre, String dato) {
		this.nombre = Objects.requireNonNull(nombre).strip();
		this.nombreClave = Producto.textoDeBusqueda(nombre);
		this.dato = Objects.requireNonNull(dato).strip();
	}
}
