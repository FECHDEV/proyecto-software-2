package bo.edu.uagrm.tienda.entity;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// Lo que un Cliente opina de un producto que recibió (HU-35): una por Cliente y producto. Quien la cambia la tiene
// bloqueada: Hibernate escribe la fila entera, y un cambio del Cliente volvería a mostrar la que se acaba de ocultar
@Entity
@Table(name = "opinion", uniqueConstraints = @UniqueConstraint(columnNames = { "id_usuario", "id_producto" }))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Opinion {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_opinion")
	private Long idOpinion;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_usuario", nullable = false)
	private Usuario usuario;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_producto", nullable = false)
	private Producto producto;

	@Column(nullable = false)
	private int estrellas;

	@Column(length = 500)
	private String comentario;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(nullable = false)
	private boolean editada;

	// La ocultó el Administrador (RF-13)
	@Column(nullable = false)
	private boolean oculta;

	// La de la tienda (RF-14), o null
	@Column(length = 500)
	private String respuesta;

	public static Opinion crear(Usuario usuario, Producto producto, int estrellas, String comentario,
			LocalDateTime fecha) {
		Opinion opinion = new Opinion();
		opinion.usuario = Objects.requireNonNull(usuario);
		opinion.producto = Objects.requireNonNull(producto);
		opinion.estrellas = estrellas;
		opinion.comentario = comentario;
		opinion.fecha = Objects.requireNonNull(fecha);
		return opinion;
	}

	// RF-3: guardar lo mismo no la marca como editada
	public void cambiar(int estrellas, String comentario) {
		if (this.estrellas == estrellas && Objects.equals(this.comentario, comentario)) {
			return;
		}
		this.estrellas = estrellas;
		this.comentario = comentario;
		this.editada = true;
	}

	public void ocultar(boolean oculta) {
		this.oculta = oculta;
	}

	public void responder(String respuesta) {
		this.respuesta = respuesta;
	}

	// «Ana P.» (RF-8): la página es pública, y el apellido entero no sale nunca
	public String autor() {
		String inicial = usuario.getApellido().strip();
		return usuario.getNombre().strip().split("\\s+")[0] + " "
				+ inicial.substring(0, inicial.offsetByCodePoints(0, 1)).toUpperCase(Locale.ROOT) + ".";
	}
}
