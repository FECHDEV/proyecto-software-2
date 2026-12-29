import { httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Pendientes } from '../modelos/pendientes';
import { puedeEntrar } from '../sesion/modulos';
import { SesionService } from '../sesion/sesion.service';

// El panel del personal (HU-09 RF-26)
@Injectable({ providedIn: 'root' })
export class PanelService {
	private readonly sesion = inject(SesionService);

	// httpResource necesita un contexto de inyección: se llama al construir la pantalla. El Cliente no pide nada
	pendientes(): HttpResourceRef<Pendientes | undefined> {
		return httpResource<Pendientes>(() =>
			puedeEntrar(this.sesion.rol(), 'panel') ? '/api/panel/pendientes' : undefined,
		);
	}
}
