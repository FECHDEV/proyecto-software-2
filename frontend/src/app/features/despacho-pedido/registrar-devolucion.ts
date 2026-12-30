import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, schema } from '@angular/forms/signals';

import { CajasService } from '../../core/api/cajas.service';
import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { DialogoDeRegistro } from '../../core/formularios/dialogo-de-registro';
import { CAMPOS_DEL_PAGO, CamposDePago, comoDatosDePago, DatosDelPago, SIN_PAGO } from '../../core/formularios/campos-de-pago';
import { comoErrorDeCaja, reglasDelDinero } from '../../core/formularios/reglas-del-dinero';
import { FichaDePedido } from '../../core/modelos/despacho';
import { ErrorApi } from '../../core/modelos/error-api';
import { precio } from '../../shared/formato/precios';
import { primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres } from '../../shared/formularios/reglas-de-campo';

interface DatosDelFormulario extends DatosDelPago {
	nota: string;
}

const VACIO: DatosDelFormulario = { ...SIN_PAGO, nota: '' };
const CAMPOS = [...CAMPOS_DEL_PAGO, 'nota'] as const;

// Las mismas reglas que DevolucionRequest y DespachoService (RF-3); el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	reglasDelDinero(ruta.medio, ruta.comprobante, ruta.caja);
	hastaCaracteres(ruta.nota, 200, 'La nota admite hasta 200 caracteres.');
});

// Registrar que la tienda ya devolvió el dinero de un «Pago a devolver» (HU-25 RF-2 a RF-5). El sistema no mueve el
// dinero: lo anota. Lo abre la ficha del pedido, solo para el Administrador
@Component({
	selector: 'app-registrar-devolucion',
	imports: [CamposDePago, FormField],
	templateUrl: './registrar-devolucion.html',
	styleUrl: './registrar-devolucion.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrarDevolucion extends DialogoDeRegistro<DatosDelFormulario, FichaDePedido> {
	private readonly despacho = inject(DespachoService);

	protected readonly prefijo = 'devolucion';
	protected readonly datos = signal<DatosDelFormulario>(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);
	// HU-27 RF-6: el diálogo es solo del Administrador
	protected readonly cajas = inject(CajasService).abiertas(signal(true));

	protected readonly precio = precio;

	protected vaciar(): void {
		this.formulario().reset(VACIO);
	}

	protected override abrir(): void {
		this.cajas.reload(); // pudo abrirse o cerrarse alguna
		super.abrir();
	}

	protected mensajeDe(campo: (typeof CAMPOS)[number]): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected pedir({ idPedido }: FichaDePedido, datos: DatosDelFormulario): Promise<FichaDePedido> {
		return this.despacho.devolver(idPedido, { ...comoDatosDePago(datos), nota: datos.nota.trim() || null });
	}

	protected primerError(): string | null {
		return CAMPOS.find((campo) => this.formulario[campo]().invalid()) ?? null;
	}

	protected campoRechazado(error: ErrorApi): string | null {
		return primerCampoRechazado(CAMPOS, error.errores);
	}

	protected override alRechazar(ficha: FichaDePedido, motivo: ErrorApi): void {
		const error = comoErrorDeCaja(motivo);
		if (this.campoRechazado(error) === 'caja') {
			this.formulario.caja().reset('');
			this.cajas.reload();
		}
		super.alRechazar(ficha, error);
	}
}
