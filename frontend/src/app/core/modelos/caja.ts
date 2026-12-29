// Espejo de las respuestas de /api/cajas (HU-27)

export type TipoDeMovimientoDeCaja = 'VENTA' | 'INGRESO' | 'RETIRO' | 'ANULACION' | 'DEVOLUCION' | 'COMPRA' | 'REINTEGRO';

export const NOMBRES_DE_MOVIMIENTO_DE_CAJA: Record<TipoDeMovimientoDeCaja, string> = {
	VENTA: 'Venta',
	INGRESO: 'Ingreso',
	RETIRO: 'Retiro',
	ANULACION: 'Anulación de venta',
	DEVOLUCION: 'Devolución',
	COMPRA: 'Compra',
	REINTEGRO: 'Compra anulada',
};

export const SUMA_EN_CAJA: Record<TipoDeMovimientoDeCaja, boolean> = {
	VENTA: true,
	INGRESO: true,
	RETIRO: false,
	ANULACION: false,
	DEVOLUCION: false,
	COMPRA: false,
	REINTEGRO: true,
};

export interface MovimientoDeCaja {
	idMovimientoCaja: number;
	tipo: TipoDeMovimientoDeCaja;
	// Siempre positivo: el signo lo da el tipo
	monto: number;
	motivo: string | null;
	idPedido: number | null;
	// Solo en una compra y en su anulación (HU-32 RF-27)
	idCompra: number | null;
	fecha: string;
}

export interface TotalesDeCaja {
	ventas: number;
	ingresos: number;
	retiros: number;
	anulaciones: number;
	devoluciones: number;
	compras: number;
	reintegros: number;
	esperado: number;
}

// totales: null mientras quien pregunta no puede ver lo esperado (RF-9). sirveHoy: abierta y de hoy; una de otro día
// solo se cierra (RF-13). propia: de quien pregunta. Lo del cierre, null mientras está abierta
export interface Caja {
	idCaja: number;
	cajero: string;
	propia: boolean;
	abierta: string;
	montoInicial: number;
	sirveHoy: boolean;
	cerrada: string | null;
	cerradaPor: string | null;
	contado: number | null;
	diferencia: number | null;
	nota: string | null;
	totales: TotalesDeCaja | null;
	movimientos: MovimientoDeCaja[];
}

export interface CajaEnLista {
	idCaja: number;
	cajero: string;
	abierta: string;
	cerrada: string | null;
	contado: number | null;
	diferencia: number | null;
	sirveHoy: boolean;
}

// null: no tiene una abierta
export interface MiCaja {
	caja: Caja | null;
}

export interface CajaAbierta {
	idCaja: number;
	cajero: string;
	abierta: string;
}

export interface DatosDeMovimientoDeCaja {
	tipo: 'INGRESO' | 'RETIRO';
	monto: number;
	motivo: string;
}
