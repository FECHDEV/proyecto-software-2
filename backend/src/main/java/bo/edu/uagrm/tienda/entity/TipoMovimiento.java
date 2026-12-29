package bo.edu.uagrm.tienda.entity;

// Cómo cambió el stock (HU-08): una entrada suma; un ajuste lo deja en la cantidad contada. Un pedido resta al
// confirmarse y devuelve lo reservado al cancelarse o vencer (HU-12 RF-2, RF-9, RF-10); lo que el cliente
// devuelve en buen estado, después de entregado, suma (HU-26 RF-6). Una compra a un
// proveedor es una entrada con su compra, y al anularse resta lo que sumó (HU-32 RF-6, RF-18)
public enum TipoMovimiento {
	ENTRADA, AJUSTE, RESERVA, LIBERACION, DEVOLUCION, ANULACION
}
