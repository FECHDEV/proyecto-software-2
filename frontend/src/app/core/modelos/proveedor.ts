// Espejo de ProveedorRequest y ProveedorResponse del backend (HU-32)

export interface DatosDeProveedor {
	nombre: string;
	contacto: string | null;
	telefono: string | null;
	nit: string | null;
	nota: string | null;
}

// deuda: lo que se le debe hoy; vencido: lo que de eso pasó su fecha límite (RF-4)
export interface Proveedor extends DatosDeProveedor {
	idProveedor: number;
	activo: boolean;
	deuda: number;
	vencido: number;
}
