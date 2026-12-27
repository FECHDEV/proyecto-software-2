package bo.edu.uagrm.tienda.dto;

import java.util.List;

// El carrito después de «Volver a comprar», cuántos productos del pedido se agregaron y los que no entraron, o no
// enteros, con su motivo (HU-29 RF-6)
public record RecompraResponse(CarritoResponse carrito, int agregados, List<Aviso> avisos) {

	// El nombre es el que tenía en el pedido
	public record Aviso(String nombre, Motivo motivo) {
	}

	// TOPE: la línea quedó en la cantidad máxima
	public enum Motivo {
		NO_DISPONIBLE, AGOTADO, CAMBIO_DE_UNIDAD, CARRITO_LLENO, TOPE
	}
}
