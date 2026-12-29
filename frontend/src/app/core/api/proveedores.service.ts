import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { DatosDeProveedor, Proveedor } from '../modelos/proveedor';
import { escribir } from './escribir';

const PROVEEDORES = '/api/proveedores';

// A quién le compra la tienda (HU-32). Quién ve y quién registra lo decide el backend en cada petición
@Injectable({ providedIn: 'root' })
export class ProveedoresService {
	private readonly http = inject(HttpClient);

	// httpResource necesita un contexto de inyección: se llama al construir la pantalla
	lista(): HttpResourceRef<Proveedor[] | undefined> {
		return httpResource<Proveedor[]>(() => PROVEEDORES);
	}

	crear(datos: DatosDeProveedor): Promise<Proveedor> {
		return escribir(this.http.post<Proveedor>(PROVEEDORES, datos));
	}

	editar(idProveedor: number, datos: DatosDeProveedor): Promise<Proveedor> {
		return escribir(this.http.put<Proveedor>(`${PROVEEDORES}/${idProveedor}`, datos));
	}

	cambiarActivo(idProveedor: number, activo: boolean): Promise<Proveedor> {
		return escribir(this.http.put<Proveedor>(`${PROVEEDORES}/${idProveedor}/activo`, { activo }));
	}
}
