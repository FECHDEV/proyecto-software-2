package bo.edu.uagrm.tienda.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// A quién le compra la tienda (HU-32 RF-1 a RF-3). Nunca se borra: se desactiva
@Entity
@Table(name = "proveedor")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Proveedor {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_proveedor")
	private Long idProveedor;

	@Column(nullable = false, length = 120)
	private String nombre;

	// Sin tildes ni mayúsculas y única, como la de Categoria
	@Column(name = "nombre_clave", nullable = false, length = 240, unique = true)
	private String nombreClave;

	@Column(length = 80)
	private String contacto;

	@Column(length = 20)
	private String telefono;

	@Column(length = 15)
	private String nit;

	@Column(length = 200)
	private String nota;

	@Column(nullable = false)
	private boolean activo;

	public static Proveedor crear(String nombre, String contacto, String telefono, String nit, String nota) {
		Proveedor proveedor = new Proveedor();
		proveedor.editar(nombre, contacto, telefono, nit, nota);
		proveedor.activo = true;
		return proveedor;
	}

	public void editar(String nombre, String contacto, String telefono, String nit, String nota) {
		this.nombre = nombre;
		this.nombreClave = Categoria.clave(nombre);
		this.contacto = contacto;
		this.telefono = telefono;
		this.nit = nit;
		this.nota = nota;
	}

	public void cambiarActivo(boolean activo) {
		this.activo = activo;
	}
}
