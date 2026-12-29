import { afterNextRender, ChangeDetectionStrategy, Component, inject, Injector, output, signal } from '@angular/core';
import { form, FormField, hidden, required, schema, validate } from '@angular/forms/signals';

import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { DialogoDeRegistro } from '../../core/formularios/dialogo-de-registro';
import { FichaDePedido } from '../../core/modelos/despacho';
import { ErrorApi } from '../../core/modelos/error-api';
import { primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

type Como = 'CODIGO' | 'DOCUMENTO';

interface DatosDelFormulario {
	como: Como;
	codigo: string;
	motivoSinCodigo: string;
}

const VACIO: DatosDelFormulario = { como: 'CODIGO', codigo: '', motivoSinCodigo: '' };
const CAMPOS = ['codigo', 'motivoSinCodigo'] as const;
const FALTA_EL_MOTIVO = 'Escriba por qué se entrega sin el código.';

// Las mismas reglas que EntregaRequest y DespachoService; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	hidden(ruta.codigo, ({ valueOf }) => valueOf(ruta.como) !== 'CODIGO');
	required(ruta.codigo, { message: 'Escriba el código de retiro.' });
	validate(ruta.codigo, ({ value }) =>
		value() === '' || /^[0-9]{6}$/.test(sinEspacios(value()))
			? null
			: { kind: 'codigo', message: 'El código son 6 números.' },
	);
	hidden(ruta.motivoSinCodigo, ({ valueOf }) => valueOf(ruta.como) !== 'DOCUMENTO');
	required(ruta.motivoSinCodigo, { message: FALTA_EL_MOTIVO });
	sinEspaciosSolos(ruta.motivoSinCodigo, FALTA_EL_MOTIVO);
	hastaCaracteres(ruta.motivoSinCodigo, 200, 'El motivo admite hasta 200 caracteres.');
});

// Registrar la entrega de un pedido en línea: con el código que dice quien lo retira, o comparando su documento y con un
// motivo (HU-28 RF-8 a RF-13). El personal nunca ve el código: solo si coincide
@Component({
	selector: 'app-entregar-pedido',
	imports: [FormField],
	templateUrl: './entregar-pedido.html',
	styleUrl: './entregar-pedido.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntregarPedido extends DialogoDeRegistro<DatosDelFormulario, FichaDePedido> {
	private readonly despacho = inject(DespachoService);
	private readonly injector = inject(Injector);

	// El código no coincidió: los intentos que quedan, para la ficha
	readonly intentos = output<{ idPedido: number; quedan: number }>();

	protected readonly prefijo = 'entrega';
	protected readonly datos = signal<DatosDelFormulario>(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);

	protected vaciar(): void {
		this.formulario().reset({ ...VACIO, como: this.ficha().intentosDeCodigo > 0 ? 'CODIGO' : 'DOCUMENTO' });
	}

	protected override abrir(): void {
		super.abrir();
		// Directo al dato, no a la primera opción
		this.enfocar(this.formulario.como().value() === 'CODIGO' ? 'codigo' : 'motivoSinCodigo');
	}

	protected mensajeDe(campo: (typeof CAMPOS)[number]): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected pedir({ idPedido }: FichaDePedido, { como, codigo, motivoSinCodigo }: DatosDelFormulario): Promise<FichaDePedido> {
		return this.despacho.entregar(
			idPedido,
			como === 'CODIGO' ? { codigo: sinEspacios(codigo) } : { motivoSinCodigo: motivoSinCodigo.trim() },
		);
	}

	protected primerError(): string | null {
		return CAMPOS.find((campo) => this.formulario[campo]().invalid()) ?? null;
	}

	protected campoRechazado(error: ErrorApi): string | null {
		return primerCampoRechazado(CAMPOS, error.errores);
	}

	protected override alRechazar(ficha: FichaDePedido, error: ErrorApi): void {
		if (error.codigo === 'CODIGO_NO_COINCIDE' || error.codigo === 'CODIGO_BLOQUEADO') {
			const quedan = error.intentosDeCodigo ?? 0;
			this.intentos.emit({ idPedido: ficha.idPedido, quedan });
			if (quedan > 0) {
				// Pudo elegir la otra opción mientras se registraba: el error se tiene que ver
				this.formulario.como().value.set('CODIGO');
				const frase = quedan === 1 ? 'Queda 1 intento' : `Quedan ${quedan} intentos`;
				this.mostrar({ ...error, errores: [{ campo: 'codigo', mensaje: `no coincide. ${frase}` }] }, 'codigo');
			} else {
				// RF-11: sin intentos, solo queda el documento; el diálogo lo explica
				this.formulario().reset({ ...VACIO, como: 'DOCUMENTO' });
				this.mostrar(null, 'motivoSinCodigo');
			}
			return;
		}
		super.alRechazar(ficha, error);
	}

	// Después de dibujar: el campo puede aparecer recién con la opción elegida
	protected override enfocar(campo: string): void {
		afterNextRender(() => super.enfocar(campo), { injector: this.injector });
	}
}

// Se dicta y se escribe de a tres: «482 135»
function sinEspacios(codigo: string): string {
	return codigo.replace(/\s/g, '');
}
