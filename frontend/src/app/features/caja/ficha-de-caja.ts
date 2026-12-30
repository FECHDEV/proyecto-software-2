import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	input,
	linkedSignal,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { form, FormField, required, schema, submit, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';

import { CajasService } from '../../core/api/cajas.service';
import { mensajeDeError, mensajeDelCampo, mensajeDelCodigo } from '../../core/api/mensajes-error';
import {
	Caja,
	DatosDeMovimientoDeCaja,
	MovimientoDeCaja,
	NOMBRES_DE_MOVIMIENTO_DE_CAJA,
	SUMA_EN_CAJA,
	TotalesDeCaja,
} from '../../core/modelos/caja';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { puedeEntrar } from '../../core/sesion/modulos';
import { SesionService } from '../../core/sesion/sesion.service';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { fechaYHora } from '../../shared/formato/fechas';
import { leerMonto, precio, problemaDelMonto } from '../../shared/formato/precios';
import { enfocarCampo, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { comoProblema, hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';
import { estadoDeCaja } from './estado-de-caja';

const SIN_SABER = 'El servidor no respondió y no sabemos si se guardó. Revise la caja antes de repetirlo.';
const FALTA_EL_MOTIVO = 'Escriba para qué es el dinero.';

interface DatosDelMovimiento {
	tipo: DatosDeMovimientoDeCaja['tipo'] | '';
	monto: string;
	motivo: string;
}

interface DatosDelCierre {
	contado: string;
	nota: string;
}

const SIN_MOVIMIENTO: DatosDelMovimiento = { tipo: '', monto: '', motivo: '' };
const SIN_CIERRE: DatosDelCierre = { contado: '', nota: '' };

// Las mismas reglas que MovimientoCajaRequest y CierreCajaRequest; el backend sigue decidiendo
const REGLAS_DEL_MOVIMIENTO = schema<DatosDelMovimiento>((ruta) => {
	required(ruta.tipo, { message: 'Elija si entra o sale dinero.' });
	validate(ruta.monto, ({ value }) => comoProblema(problemaDelMonto(value(), true)));
	required(ruta.motivo, { message: FALTA_EL_MOTIVO });
	sinEspaciosSolos(ruta.motivo, FALTA_EL_MOTIVO);
	hastaCaracteres(ruta.motivo, 200, 'El motivo admite hasta 200 caracteres.');
});

const REGLAS_DEL_CIERRE = schema<DatosDelCierre>((ruta) => {
	validate(ruta.contado, ({ value }) => comoProblema(problemaDelMonto(value(), false)));
	hastaCaracteres(ruta.nota, 200, 'La nota admite hasta 200 caracteres.');
});

// Una caja (HU-27): abierta, su dueño le anota retiros e ingresos y la cierra con lo contado; cerrada, lo que dio el
// cierre. La usan «Caja» y la ficha. Lo esperado llega del servidor solo a quien ya puede verlo (RF-9)
@Component({
	selector: 'app-ficha-de-caja',
	imports: [DialogoConfirmacion, FormField, RouterLink],
	templateUrl: './ficha-de-caja.html',
	styleUrl: './ficha-de-caja.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaDeCaja {
	private readonly cajas = inject(CajasService);
	private readonly injector = inject(Injector);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);

	readonly caja = input.required<Caja>();
	readonly cambio = output<Caja>();
	// Otro la cerró mientras tanto, pasó la medianoche, o no se sabe si se guardó: la pantalla la vuelve a pedir. Va el
	// aviso, porque esta ficha desaparece si la caja ya no está abierta
	readonly desactualizada = output<string>();

	private readonly datosDelMovimiento = signal(SIN_MOVIMIENTO);
	protected readonly movimiento = form(this.datosDelMovimiento, REGLAS_DEL_MOVIMIENTO);
	private readonly datosDelCierre = signal(SIN_CIERRE);
	protected readonly cierre = form(this.datosDelCierre, REGLAS_DEL_CIERRE);

	// HU-32 RF-26: el Empleado ve el número de la compra, sin entrar a su ficha
	private readonly sesion = inject(SesionService);
	protected readonly veCompras = computed(() => puedeEntrar(this.sesion.rol(), 'compras'));

	protected readonly enviando = signal(false);
	private readonly rechazo = signal<ErrorApi | null>(null);
	// Se reinician con otra caja en la misma pantalla
	private readonly idCaja = computed(() => this.caja().idCaja);
	protected readonly aviso = linkedSignal({ source: this.idCaja, computation: () => '' });
	protected readonly hecho = linkedSignal({ source: this.idCaja, computation: () => '' });
	// RF-11: lo contado no coincide y falta decir por qué
	protected readonly noCoincide = linkedSignal({ source: this.idCaja, computation: () => false });

	protected readonly estado = computed(() => estadoDeCaja(this.caja()));
	// RF-5: solo su dueño, en la de hoy. Con eso para hacer, el cierre va sin destacar (RF-18)
	protected readonly anota = computed(() => {
		const { cerrada, propia, sirveHoy } = this.caja();
		return cerrada === null && propia && sirveHoy;
	});
	protected readonly conceptos = computed(() => {
		const totales = this.caja().totales;
		return totales === null ? [] : conceptosDe(totales);
	});
	protected readonly textoSiNoCoincide = mensajeDelCodigo('CAJA_NO_COINCIDE');
	protected readonly precio = precio;
	protected readonly cuando = fechaYHora;
	protected readonly nombres = NOMBRES_DE_MOVIMIENTO_DE_CAJA;

	protected conSigno({ tipo, monto }: MovimientoDeCaja): string {
		return `${SUMA_EN_CAJA[tipo] ? '+' : '−'} ${precio(monto)}`;
	}

	protected mensajeDelMovimiento(campo: keyof DatosDelMovimiento): string {
		return mensajeDelCampo(this.movimiento[campo](), campo, this.rechazo());
	}

	protected mensajeDelCierre(campo: keyof DatosDelCierre): string {
		return mensajeDelCampo(this.cierre[campo](), campo, this.rechazo());
	}

	// RF-5
	protected async anotar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.enviando()) {
			return;
		}
		this.empezar();
		const { idCaja } = this.caja();
		let enviado = false;
		await submit(this.movimiento, {
			action: async (formulario) => {
				enviado = true;
				const { tipo, monto, motivo } = formulario().value();
				if (tipo !== '') {
					await this.enviar(['tipo', 'monto', 'motivo'], idCaja, async () => {
						const caja = await this.cajas.anotar(idCaja, { tipo, monto: leerMonto(monto) ?? 0, motivo: motivo.trim() });
						if (this.idCaja() !== idCaja) {
							return;
						}
						this.movimiento().reset(SIN_MOVIMIENTO);
						this.hecho.set(tipo === 'RETIRO' ? 'Se anotó el retiro.' : 'Se anotó el ingreso.');
						this.cambio.emit(caja);
					});
				}
				return undefined;
			},
		});
		this.enviando.set(false);
		// Anotado, el formulario queda vacío: no es un error que corregir
		if (!enviado) {
			this.enfocar((['tipo', 'monto', 'motivo'] as const).find((campo) => this.movimiento[campo]().invalid()));
		}
	}

	// RF-10, RF-11: pregunta antes, porque un cierre no se corrige
	protected async cerrar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.enviando()) {
			return;
		}
		this.empezar();
		const { idCaja } = this.caja();
		let enviado = false;
		await submit(this.cierre, {
			action: async (formulario) => {
				enviado = true;
				const { contado, nota } = formulario().value();
				const monto = leerMonto(contado) ?? 0;
				const confirmado = await this.dialogo().abrir({
					titulo: '¿Cerrar la caja?',
					mensaje: `Contó ${precio(monto)}. Después no se puede corregir ni volver a abrir.`,
					confirmar: 'Cerrar la caja',
				});
				if (confirmado) {
					await this.enviar(['contado', 'nota'], idCaja, async () => {
						const caja = await this.cajas.cerrar(idCaja, monto, nota.trim() || null);
						if (this.idCaja() === idCaja) {
							this.cambio.emit(caja);
						}
					});
				}
				return undefined;
			},
		});
		this.enviando.set(false);
		if (!enviado) {
			this.enfocar((['contado', 'nota'] as const).find((campo) => this.cierre[campo]().invalid()));
		}
	}

	private empezar(): void {
		this.enviando.set(true);
		this.rechazo.set(null);
		this.aviso.set('');
		this.hecho.set('');
		this.noCoincide.set(false);
	}

	private async enviar(campos: readonly string[], idCaja: number, accion: () => Promise<void>): Promise<void> {
		try {
			await accion();
		} catch (causa: unknown) {
			// Mientras tanto se abrió otra caja: la respuesta ya no es de esta
			if (this.idCaja() !== idCaja) {
				return;
			}
			const error = comoError(causa);
			const campo = primerCampoRechazado(campos, error.errores);
			if (campo !== null) {
				this.rechazo.set(error);
				this.enfocar(campo);
				return;
			}
			if (error.codigo === 'CAJA_NO_COINCIDE') {
				this.noCoincide.set(true);
				this.enfocar('nota');
				return;
			}
			// Sin respuesta no se sabe si quedó guardado: repetir un retiro lo anotaría dos veces
			const sinSaber = error.status === 0 || error.status >= 500;
			this.aviso.set(sinSaber ? SIN_SABER : mensajeDeError(error));
			if (sinSaber || error.codigo === 'CAJA_CERRADA' || error.codigo === 'CAJA_SIN_CERRAR') {
				this.desactualizada.emit(this.aviso());
			}
		}
	}

	private enfocar(campo: string | undefined): void {
		if (campo !== undefined) {
			afterNextRender(() => enfocarCampo(this.elemento.nativeElement, `caja-${campo}`), { injector: this.injector });
		}
	}
}

// En el orden de la cuenta (RF-8); lo que es cero también se muestra: decir que no hubo es información
function conceptosDe(totales: TotalesDeCaja): { nombre: string; monto: string }[] {
	return [
		{ nombre: 'Ventas en efectivo', monto: `+ ${precio(totales.ventas)}` },
		{ nombre: 'Ingresos', monto: `+ ${precio(totales.ingresos)}` },
		{ nombre: 'Retiros', monto: `− ${precio(totales.retiros)}` },
		{ nombre: 'Anulaciones', monto: `− ${precio(totales.anulaciones)}` },
		{ nombre: 'Devoluciones', monto: `− ${precio(totales.devoluciones)}` },
		{ nombre: 'Compras', monto: `− ${precio(totales.compras)}` },
		{ nombre: 'Compras anuladas', monto: `+ ${precio(totales.reintegros)}` },
	];
}
