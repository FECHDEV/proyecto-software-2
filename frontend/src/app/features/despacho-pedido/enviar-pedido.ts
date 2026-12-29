import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, hidden, schema, validate } from '@angular/forms/signals';

import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { DialogoDeRegistro } from '../../core/formularios/dialogo-de-registro';
import { FichaDePedido } from '../../core/modelos/despacho';
import { ErrorApi } from '../../core/modelos/error-api';
import { TipoDeEnvio } from '../../core/modelos/pedido';
import { primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';

interface DatosDelFormulario {
	tipo: TipoDeEnvio;
	transporte: string;
	lugar: string;
	telefono: string;
}

const VACIO = { transporte: '', lugar: '', telefono: '' };
const CAMPOS = ['transporte', 'lugar', 'telefono'] as const;

// Las mismas reglas que SalidaRequest y DespachoService; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	validate(ruta.transporte, ({ value, valueOf }) =>
		value().trim() !== ''
			? null
			: {
					kind: 'required',
					message: valueOf(ruta.tipo) === 'TRUFI' ? 'Escriba la empresa de trufis.' : 'Escriba el nombre del delivery.',
				},
	);
	hastaCaracteres(ruta.transporte, 80, 'El nombre admite hasta 80 caracteres.');
	hidden(ruta.lugar, ({ valueOf }) => valueOf(ruta.tipo) !== 'TRUFI');
	validate(ruta.lugar, ({ value }) =>
		value().trim() === '' ? { kind: 'required', message: 'Escriba dónde llega.' } : null,
	);
	hastaCaracteres(ruta.lugar, 200, 'El lugar admite hasta 200 caracteres.');
	validate(ruta.telefono, ({ value, valueOf }) =>
		value().trim() === '' && valueOf(ruta.tipo) === 'DELIVERY'
			? { kind: 'required', message: 'Escriba el teléfono del delivery.' }
			: null,
	);
	hastaCaracteres(ruta.telefono, 20, 'El teléfono admite hasta 20 caracteres.');
});

// Registrar que un pedido con envío salió: con quién y, por trufi, dónde llega (HU-31 RF-9, RF-14, RF-17)
@Component({
	selector: 'app-enviar-pedido',
	imports: [FormField],
	templateUrl: './enviar-pedido.html',
	styleUrl: './entregar-pedido.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnviarPedido extends DialogoDeRegistro<DatosDelFormulario, FichaDePedido> {
	private readonly despacho = inject(DespachoService);

	protected readonly prefijo = 'salida';
	protected readonly datos = signal<DatosDelFormulario>({ tipo: 'DELIVERY', ...VACIO });
	protected readonly formulario = form(this.datos, ESQUEMA);

	// Siempre con envío: la página no dibuja este diálogo si se retira
	protected vaciar(): void {
		this.formulario().reset({ tipo: this.ficha().envio!.tipo, ...VACIO });
	}

	protected mensajeDe(campo: (typeof CAMPOS)[number]): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected pedir({ idPedido }: FichaDePedido, datos: DatosDelFormulario): Promise<FichaDePedido> {
		return this.despacho.enviar(idPedido, {
			transporte: datos.transporte.trim(),
			telefono: datos.telefono.trim() || null,
			lugar: datos.tipo === 'TRUFI' ? datos.lugar.trim() : null,
		});
	}

	protected primerError(): string | null {
		return CAMPOS.find((campo) => this.formulario[campo]().invalid()) ?? null;
	}

	protected campoRechazado(error: ErrorApi): string | null {
		return primerCampoRechazado(CAMPOS, error.errores);
	}
}
