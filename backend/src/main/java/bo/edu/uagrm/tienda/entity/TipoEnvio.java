package bo.edu.uagrm.tienda.entity;

// Cómo se envía un pedido en línea; nulo si se retira en la tienda (HU-31). DELIVERY: en la ciudad, con uno de afuera que
// le cobra la carrera al Cliente. TRUFI: a otra localidad, y la encomienda la paga la tienda
public enum TipoEnvio {
	DELIVERY, TRUFI
}
