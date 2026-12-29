import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable, Signal } from '@angular/core';

import {
	Compra,
	CompraEnLista,
	DatosDeCompra,
	DatosDePago,
	FiltrosDeCompras,
	ProductoParaCompra,
} from '../modelos/compra';
import { Pagina } from '../modelos/pagina';
import { escribir } from './escribir';

const COMPRAS = '/api/compras';

// Lo que la tienda compra (HU-32). Quién ve y quién registra lo decide el backend en cada petición
@Injectable({ providedIn: 'root' })
export class ComprasService {
	private readonly http = inject(HttpClient);

	// httpResource necesita un contexto de inyección: se llaman al construir la pantalla
	lista(filtros: Signal<FiltrosDeCompras>): HttpResourceRef<Pagina<CompraEnLista> | undefined> {
		return httpResource<Pagina<CompraEnLista>>(() => ({ url: COMPRAS, params: consultaDeCompras(filtros()) }));
	}

	// Sin texto no pide nada
	productos(texto: Signal<string>): HttpResourceRef<ProductoParaCompra[] | undefined> {
		return httpResource<ProductoParaCompra[]>(() => {
			const buscado = texto().trim();
			return buscado === '' ? undefined : { url: `${COMPRAS}/productos`, params: { texto: buscado } };
		});
	}

	compra(idCompra: Signal<number | null>): HttpResourceRef<Compra | undefined> {
		return httpResource<Compra>(() => {
			const id = idCompra();
			return id === null ? undefined : `${COMPRAS}/${id}`;
		});
	}

	registrar(datos: DatosDeCompra): Promise<Compra> {
		return escribir(this.http.post<Compra>(COMPRAS, datos));
	}

	pagar(idCompra: number, datos: DatosDePago): Promise<Compra> {
		return escribir(this.http.post<Compra>(`${COMPRAS}/${idCompra}/pago`, datos));
	}

	anular(idCompra: number, motivo: string): Promise<Compra> {
		return escribir(this.http.post<Compra>(`${COMPRAS}/${idCompra}/anulacion`, { motivo }));
	}
}

// Solo lo que filtra, para la API y para la dirección: así la lista de entrada es /compras
export function consultaDeCompras({ proveedor, estado, pagina }: FiltrosDeCompras): Record<string, string | number> {
	return {
		...(proveedor === null ? {} : { proveedor }),
		...(estado === null ? {} : { estado }),
		...(pagina > 0 ? { pagina } : {}),
	};
}
