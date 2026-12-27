import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable, Signal } from '@angular/core';

import { Caja, CajaAbierta, CajaEnLista, DatosDeMovimientoDeCaja, MiCaja } from '../modelos/caja';
import { Pagina } from '../modelos/pagina';
import { escribir } from './escribir';

const CAJAS = '/api/cajas';

// La caja de cada Empleado (HU-27). Quién ve y quién hace cada cosa lo decide el backend en cada petición
@Injectable({ providedIn: 'root' })
export class CajasService {
	private readonly http = inject(HttpClient);

	// httpResource necesita un contexto de inyección: se llaman al construir la pantalla. Sin permiso no piden nada
	mia(puede: Signal<boolean>): HttpResourceRef<MiCaja | undefined> {
		return httpResource<MiCaja>(() => (puede() ? `${CAJAS}/mia` : undefined));
	}

	// Las que sirven hoy, para elegir de cuál sale el dinero (RF-6): solo el Administrador
	abiertas(puede: Signal<boolean>): HttpResourceRef<CajaAbierta[] | undefined> {
		return httpResource<CajaAbierta[]>(() => (puede() ? `${CAJAS}/abiertas` : undefined));
	}

	lista(pagina: Signal<number>): HttpResourceRef<Pagina<CajaEnLista> | undefined> {
		return httpResource<Pagina<CajaEnLista>>(() => ({ url: CAJAS, params: { pagina: pagina() } }));
	}

	caja(idCaja: Signal<number | null>): HttpResourceRef<Caja | undefined> {
		return httpResource<Caja>(() => {
			const id = idCaja();
			return id === null ? undefined : `${CAJAS}/${id}`;
		});
	}

	abrir(montoInicial: number): Promise<Caja> {
		return escribir(this.http.post<Caja>(CAJAS, { montoInicial }));
	}

	anotar(idCaja: number, datos: DatosDeMovimientoDeCaja): Promise<Caja> {
		return escribir(this.http.post<Caja>(`${CAJAS}/${idCaja}/movimientos`, datos));
	}

	cerrar(idCaja: number, contado: number, nota: string | null): Promise<Caja> {
		return escribir(this.http.post<Caja>(`${CAJAS}/${idCaja}/cierre`, { contado, nota }));
	}
}
