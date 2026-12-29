import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TiendaService } from '../../core/api/tienda.service';
import { puedeEntrar } from '../../core/sesion/modulos';
import { SesionService } from '../../core/sesion/sesion.service';

// La bienvenida con los accesos de cada rol: es la portada con sesión. Cada
// módulo nuevo suma su acceso acá, en el encabezado (app.component.ts) y sus
// roles en core/sesion/modulos.ts.
@Component({
	selector: 'app-panel',
	imports: [RouterLink],
	templateUrl: './panel.page.html',
	styleUrl: './panel.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelPage {
	private readonly sesion = inject(SesionService);

	protected readonly nombre = computed(() => this.sesion.usuario()?.nombre ?? '');
	protected readonly esCliente = computed(() => this.sesion.rol() === 'CLIENTE');
	protected readonly esAdministrador = computed(() => this.sesion.rol() === 'ADMINISTRADOR');
	// HU-33 RF-4: qué dato falta, en palabras; vacío si está todo, todavía no se sabe o no es quien lo carga
	private readonly tienda = inject(TiendaService).datos;
	protected readonly faltaDeLaTienda = computed(() => {
		if (!this.esAdministrador() || !this.tienda.hasValue()) {
			return '';
		}
		const { direccion, horario } = this.tienda.value();
		return [direccion ? '' : 'la dirección', horario ? '' : 'el horario'].filter(Boolean).join(' y ');
	});
	// Los roles de cada módulo, en core/sesion/modulos.ts
	protected readonly esPersonal = computed(() => puedeEntrar(this.sesion.rol(), 'inventario'));
	protected readonly veReportes = computed(() => puedeEntrar(this.sesion.rol(), 'reportes'));
	protected readonly veCompras = computed(() => puedeEntrar(this.sesion.rol(), 'compras'));
	protected readonly vende = computed(() => puedeEntrar(this.sesion.rol(), 'ventas'));
}
