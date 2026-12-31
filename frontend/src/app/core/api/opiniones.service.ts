import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable, Signal } from '@angular/core';

import {
	FiltroDeOpiniones,
	MiOpinion,
	Opinion,
	OpinionEnGestion,
	SolicitudDeOpinion,
} from '../modelos/opinion';
import { Pagina } from '../modelos/pagina';
import { escribir } from './escribir';

const PROPIA = '/api/opiniones';
const GESTION = '/api/gestion/opiniones';

// Las opiniones de los productos (HU-35): las de todos, la del Cliente con sesión y la gestión del Administrador
@Injectable({ providedIn: 'root' })
export class OpinionesService {
	private readonly http = inject(HttpClient);

	// httpResource necesita un contexto de inyección: se llama al construir la pantalla. Con null no pide nada
	delProducto(id: Signal<number | null>, pagina: Signal<number>): HttpResourceRef<Pagina<Opinion> | undefined> {
		return httpResource<Pagina<Opinion>>(() =>
			id() === null ? undefined : { url: `/api/productos/${id()}/opiniones`, params: { pagina: pagina() } },
		);
	}

	mia(id: Signal<number | null>): HttpResourceRef<MiOpinion | undefined> {
		return httpResource<MiOpinion>(() => (id() === null ? undefined : `${PROPIA}/${id()}`));
	}

	opinar(idProducto: number, solicitud: SolicitudDeOpinion): Promise<MiOpinion> {
		return escribir(this.http.put<MiOpinion>(`${PROPIA}/${idProducto}`, solicitud));
	}

	async borrar(idProducto: number): Promise<void> {
		await escribir(this.http.delete<void>(`${PROPIA}/${idProducto}`));
	}

	gestion(
		filtro: Signal<FiltroDeOpiniones>,
		pagina: Signal<number>,
	): HttpResourceRef<Pagina<OpinionEnGestion> | undefined> {
		return httpResource<Pagina<OpinionEnGestion>>(() => ({
			url: GESTION,
			params: { filtro: filtro(), pagina: pagina() },
		}));
	}

	ocultar(idOpinion: number, oculta: boolean): Promise<OpinionEnGestion> {
		return escribir(this.http.put<OpinionEnGestion>(`${GESTION}/${idOpinion}/oculta`, { oculta }));
	}

	// Vacía, la quita
	responder(idOpinion: number, respuesta: string): Promise<OpinionEnGestion> {
		return escribir(this.http.put<OpinionEnGestion>(`${GESTION}/${idOpinion}/respuesta`, { respuesta }));
	}
}
