import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { DatosDeTienda } from '../modelos/datos-tienda';
import { escribir } from './escribir';

// Dónde está la tienda, cuándo atiende y cómo escribirle (HU-33)
@Injectable({ providedIn: 'root' })
export class TiendaService {
	private readonly http = inject(HttpClient);

	// Uno solo para el pie, la ayuda, el pedido y el panel: se piden una vez por visita
	readonly datos = httpResource<DatosDeTienda>(() => '/api/tienda');

	async guardar(datos: DatosDeTienda): Promise<void> {
		this.datos.value.set(await escribir(this.http.put<DatosDeTienda>('/api/gestion/tienda', datos)));
	}
}
