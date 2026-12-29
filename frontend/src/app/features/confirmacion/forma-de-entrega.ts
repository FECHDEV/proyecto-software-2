import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, untracked } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';

import { EstadoDelCampo, mensajeDelCampo } from '../../core/api/mensajes-error';
import { PedidosService } from '../../core/api/pedidos.service';
import { ErrorApi } from '../../core/modelos/error-api';
import { TipoDeEnvio } from '../../core/modelos/pedido';
import { precio } from '../../shared/formato/precios';
import { Icono } from '../../shared/icono/icono';

export interface DatosDeEntrega {
	entrega: 'RETIRO' | TipoDeEnvio;
	// Uno por tipo: probar otra opción no borra lo escrito (HU-31 RF-6)
	direccion: string;
	localidad: string;
	nombreRetira: string;
	telefonoRetira: string;
	nota: string;
}

// Cómo lo recibe, en la confirmación: dónde y cuándo retirarlo (HU-12 RF-17), o a dónde se envía y quién lo paga
// (HU-31 RF-1 a RF-6). Los campos y sus reglas son del formulario de la página
@Component({
	selector: 'app-forma-de-entrega',
	imports: [FormField, Icono],
	templateUrl: './forma-de-entrega.html',
	styleUrl: './forma-de-entrega.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormaDeEntrega {
	private readonly pedidos = inject(PedidosService);

	readonly formulario = input.required<FieldTree<DatosDeEntrega>>();
	readonly rechazo = model.required<ErrorApi | null>();

	protected readonly recursoDeRetiro = this.pedidos.retiro();
	protected readonly datosDeRetiro = computed(() =>
		this.recursoDeRetiro.hasValue() ? this.recursoDeRetiro.value() : undefined,
	);
	protected readonly recursoDeEnvio = this.pedidos.opcionesDeEnvio();
	protected readonly opcionesDeEnvio = computed(() =>
		this.recursoDeEnvio.hasValue() ? this.recursoDeEnvio.value() : undefined,
	);
	protected readonly entrega = computed(() => this.formulario().entrega().value());
	protected readonly precio = precio;

	constructor() {
		effect(() => {
			const opciones = this.opcionesDeEnvio();
			const fallaron = this.recursoDeEnvio.error() !== undefined;
			const { direccion, localidad, entrega } = this.formulario();
			untracked(() => {
				if (opciones !== undefined) {
					// HU-31 RF-6: sin pisar lo escrito, que sigue en la página aunque esto se vuelva a dibujar
					direccion().value.update((escrita) => escrita || (opciones.ultimaDireccion ?? ''));
					localidad().value.update((escrita) => escrita || (opciones.ultimaLocalidad ?? ''));
				} else if (fallaron) {
					entrega().value.set('RETIRO');
				}
			});
		});
	}

	// «Es para pedidos de Bs X o más» ya no viene al caso con otra opción (HU-31 RF-5)
	protected alCambiar(): void {
		if (this.rechazo()?.codigo === 'DATOS_INVALIDOS') {
			this.rechazo.set(null);
		}
	}

	protected mensaje(estado: EstadoDelCampo, campo: 'envio' | 'destino'): string {
		return mensajeDelCampo(estado, campo, this.rechazo());
	}
}
