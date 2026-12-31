import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable, Signal } from '@angular/core';

import { GrupoDeVariantes } from '../modelos/variante';
import { escribir } from './escribir';

const VARIANTES = '/api/gestion/variantes';

// Lo que recibe GrupoVariantesRequest: el grupo entero, en orden
export interface SolicitudDeGrupo {
	nombre: string;
	dato: string;
	variantes: { idProducto: number; valor: string }[];
}

// Los grupos de variantes (HU-34). Solo el administrador llega: el backend lo valida en cada petición
@Injectable({ providedIn: 'root' })
export class VariantesService {
	private readonly http = inject(HttpClient);

	// Sin id (un grupo nuevo) no pide nada
	grupo(idGrupo: Signal<number | null>): HttpResourceRef<GrupoDeVariantes | undefined> {
		return httpResource<GrupoDeVariantes>(() => {
			const id = idGrupo();
			return id === null ? undefined : `${VARIANTES}/${id}`;
		});
	}

	crear(grupo: SolicitudDeGrupo): Promise<GrupoDeVariantes> {
		return escribir(this.http.post<GrupoDeVariantes>(VARIANTES, grupo));
	}

	editar(idGrupo: number, grupo: SolicitudDeGrupo): Promise<GrupoDeVariantes> {
		return escribir(this.http.put<GrupoDeVariantes>(`${VARIANTES}/${idGrupo}`, grupo));
	}

	separar(idGrupo: number): Promise<void> {
		return escribir(this.http.delete<void>(`${VARIANTES}/${idGrupo}`));
	}
}
