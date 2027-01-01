import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

import { PanelService } from '../../core/api/panel.service';
import { TiendaService } from '../../core/api/tienda.service';
import { puedeEntrar } from '../../core/sesion/modulos';
import { SesionService } from '../../core/sesion/sesion.service';
import { cantidad } from '../../shared/formato/precios';

interface Aviso {
	cuantos: string;
	texto: string;
	ruta: string;
	filtro: Params;
}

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
	// HU-09 RF-26: cada uno lleva a la lista ya filtrada; lo que está en cero no aparece
	protected readonly pendientes = inject(PanelService).pendientes();
	protected readonly avisos = computed((): Aviso[] | null => {
		if (!this.pendientes.hasValue()) {
			return null;
		}
		const hay = this.pendientes.value();
		return [
			aviso(hay.pedidosPorEntregar, 'pedido por entregar', 'pedidos por entregar', '/pedidos', {}),
			aviso(hay.pagosADevolver, 'pago a devolver', 'pagos a devolver', '/pedidos', { estado: 'PAGO_A_DEVOLVER' }),
			aviso(hay.productosConStockBajo, 'producto con stock bajo', 'productos con stock bajo', '/inventario', {
				activo: true,
				bajo: true,
			}),
			aviso(hay.comprasVencidas, 'compra vencida sin pagar', 'compras vencidas sin pagar', '/compras', {
				estado: 'VENCIDAS',
			}),
			// HU-35 RF-15
			aviso(hay.opinionesPorResponder, 'opinión por responder', 'opiniones por responder', '/opiniones', {
				filtro: 'POR_RESPONDER',
			}),
		].filter((cada) => cada !== null);
	});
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

function aviso(cuantos: number | null, uno: string, varios: string, ruta: string, filtro: Params): Aviso | null {
	return cuantos === null || cuantos === 0
		? null
		: { cuantos: cantidad(cuantos), texto: cuantos === 1 ? uno : varios, ruta, filtro };
}
