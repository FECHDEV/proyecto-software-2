package bo.edu.uagrm.tienda.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// El cajón de efectivo de un Empleado, desde que lo abre hasta que lo cierra (HU-27). Tiene una abierta a la vez, y eso
// lo cuida CajaService con la cuenta bloqueada. Sin setters: un cierre no se corrige
@Entity
@Table(name = "caja", indexes = @Index(name = "idx_caja_usuario_cerrada", columnList = "id_usuario, cerrada"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Caja {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id_caja")
	private Long idCaja;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "id_usuario", nullable = false)
	private Usuario usuario;

	@Column(nullable = false)
	private LocalDateTime abierta;

	@Column(name = "monto_inicial", nullable = false, precision = 12, scale = 2)
	private BigDecimal montoInicial;

	// Nula mientras está abierta, como todo lo del cierre
	private LocalDateTime cerrada;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "id_cerrada_por")
	private Usuario cerradaPor;

	// Lo esperado al cerrar: queda guardado como fue
	@Column(name = "esperado_al_cerrar", precision = 14, scale = 2)
	private BigDecimal esperadoAlCerrar;

	@Column(precision = 12, scale = 2)
	private BigDecimal contado;

	@Column(length = 200)
	private String nota;

	@OneToMany(mappedBy = "caja", cascade = CascadeType.ALL)
	@OrderBy("idMovimientoCaja")
	private List<MovimientoCaja> movimientos = new ArrayList<>();

	public static Caja abrir(Usuario usuario, BigDecimal montoInicial, LocalDateTime ahora) {
		Caja caja = new Caja();
		caja.usuario = Objects.requireNonNull(usuario);
		caja.montoInicial = Objects.requireNonNull(montoInicial);
		caja.abierta = Objects.requireNonNull(ahora);
		return caja;
	}

	public boolean estaAbierta() {
		return cerrada == null;
	}

	// Una caja sirve solo el día en que se abrió; después, solo se cierra (RF-13)
	public boolean sirveEl(LocalDate dia) {
		return estaAbierta() && abierta.toLocalDate().equals(dia);
	}

	// Un retiro o un ingreso (RF-5)
	public void anotar(TipoMovimientoCaja tipo, BigDecimal monto, String motivo, Usuario quien, LocalDateTime ahora) {
		if (!tipo.esManual()) {
			throw new IllegalArgumentException("No se anota a mano: " + tipo);
		}
		sumar(new MovimientoCaja(this, tipo, monto, Objects.requireNonNull(motivo), null, null, quien, ahora));
	}

	// Una venta, una anulación o una devolución en efectivo (RF-4, RF-6)
	public void anotar(TipoMovimientoCaja tipo, BigDecimal monto, Pedido pedido, Usuario quien, LocalDateTime ahora) {
		if (tipo.esManual()) {
			throw new IllegalArgumentException("No es de un pedido: " + tipo);
		}
		sumar(new MovimientoCaja(this, tipo, monto, null, Objects.requireNonNull(pedido), null, quien, ahora));
	}

	// HU-32 RF-15: lo que se le pagó a un proveedor
	public void pagar(Compra compra, Usuario quien, LocalDateTime ahora) {
		sumar(new MovimientoCaja(this, TipoMovimientoCaja.COMPRA, compra.getTotal(), null, null, compra, quien, ahora));
	}

	// HU-32 RF-21: vuelve al anular la compra
	public void reintegrar(Compra compra, Usuario quien, LocalDateTime ahora) {
		sumar(new MovimientoCaja(this, TipoMovimientoCaja.REINTEGRO, compra.getTotal(), null, null, compra, quien,
				ahora));
	}

	private void sumar(MovimientoCaja movimiento) {
		exigirAbierta();
		movimientos.add(movimiento);
	}

	// RF-8
	public BigDecimal esperado() {
		return estaAbierta()
				? movimientos.stream().map(MovimientoCaja::conSigno).reduce(montoInicial, BigDecimal::add)
				: esperadoAlCerrar;
	}

	public BigDecimal total(TipoMovimientoCaja tipo) {
		return movimientos.stream().filter(movimiento -> movimiento.getTipo() == tipo).map(MovimientoCaja::getMonto)
				.reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	// Positiva si sobra y negativa si falta; nula mientras está abierta
	public BigDecimal diferencia() {
		return estaAbierta() ? null : contado.subtract(esperadoAlCerrar);
	}

	// RF-10. Que una diferencia lleve nota lo exige CajaService, que es quien responde (RF-11)
	public void cerrar(BigDecimal contado, String nota, Usuario quien, LocalDateTime ahora) {
		exigirAbierta();
		this.esperadoAlCerrar = esperado();
		this.contado = Objects.requireNonNull(contado);
		this.nota = nota;
		this.cerradaPor = Objects.requireNonNull(quien);
		this.cerrada = Objects.requireNonNull(ahora);
	}

	private void exigirAbierta() {
		if (!estaAbierta()) {
			throw new IllegalStateException("La caja %d ya está cerrada".formatted(idCaja));
		}
	}
}
