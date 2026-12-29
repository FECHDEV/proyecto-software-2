package bo.edu.uagrm.tienda.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// Dónde está la tienda, cuándo atiende y cómo escribirle (HU-33). Una sola fila: el id es siempre el mismo y no lo pone
// la base. Cada dato es null si no está cargado
@Entity
@Table(name = "datos_tienda")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DatosTienda {

	public static final Long ID = 1L;

	@Id
	@Column(name = "id_datos_tienda")
	private Long idDatosTienda;

	@Column(length = 200)
	private String direccion;

	@Column(length = 200)
	private String horario;

	// Los 8 dígitos de un celular de Bolivia, sin el 591
	@Column(length = 8)
	private String whatsapp;

	public static DatosTienda vacios() {
		DatosTienda datos = new DatosTienda();
		datos.idDatosTienda = ID;
		return datos;
	}

	public void cambiar(String direccion, String horario, String whatsapp) {
		this.direccion = direccion;
		this.horario = horario;
		this.whatsapp = whatsapp;
	}
}
