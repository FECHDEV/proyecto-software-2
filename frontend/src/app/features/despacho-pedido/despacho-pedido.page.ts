import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	linkedSignal,
	signal,
	viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { DespachoService } from '../../core/api/despacho.service';
import { mensajeDeError } from '../../core/api/mensajes-error';
import { DevolucionEnFicha, FichaDePedido } from '../../core/modelos/despacho';
import { comoError, comoErrorApi, ErrorApi } from '../../core/modelos/error-api';
import { LineaDePedido, envioDe, nombreDelEstadoDe, NOMBRES_DE_ENVIO, TONO_DE_ESTADO } from '../../core/modelos/pedido';
import { unidadPara } from '../../core/modelos/producto';
import { NOMBRES_DE_MEDIO } from '../../core/modelos/venta';
import { SesionService } from '../../core/sesion/sesion.service';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { fechaCorta, horaCorta } from '../../shared/formato/fechas';
import { cantidad, precio } from '../../shared/formato/precios';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';
import { DevolverProductos } from './devolver-productos';
import { EntregarPedido } from './entregar-pedido';
import { EnviarPedido } from './enviar-pedido';
import { RegistrarDevolucion } from './registrar-devolucion';

const YA_CAMBIO: ReadonlySet<string> = new Set([
	'PEDIDO_NO_ENTREGABLE',
	'PEDIDO_NO_PREPARABLE',
	'PEDIDO_NO_ENVIABLE',
	'PEDIDO_NO_DEVOLVIBLE',
	'PRODUCTOS_NO_DEVOLVIBLES',
	'DEVOLUCION_DESACTUALIZADA',
]);

// La ficha de un pedido para el personal (HU-17 RF-4): lo pedido, quién lo
// retira y la cuenta que lo pidió. Pagado, el Empleado y el Administrador lo
// marcan listo y registran la entrega con el código de retiro (HU-28), o con
// quién salió si es un envío (HU-31); el
// Contador solo mira. Con un pago a devolver, el Administrador registra la
// devolución (HU-25), y la de productos ya entregados (HU-26). Ocultar el botón es usabilidad: autoriza el backend
@Component({
	selector: 'app-despacho-pedido',
	imports: [RouterLink, DialogoConfirmacion, EntregarPedido, EnviarPedido, RegistrarDevolucion, DevolverProductos],
	templateUrl: './despacho-pedido.page.html',
	styleUrl: './despacho-pedido.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DespachoPedidoPage {
	private readonly despacho = inject(DespachoService);
	private readonly sesion = inject(SesionService);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);

	private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
	// Lo que no es un número de pedido no llega a la API (RF-12)
	protected readonly idPedido = computed(() => idDeLaUrl(this.parametros().get('id')));

	protected readonly recurso = this.despacho.ficha(this.idPedido);
	protected readonly ficha = computed(() => (this.recurso.hasValue() ? this.recurso.value() : undefined));
	private readonly estadoDeError = computed(() => {
		const error = this.recurso.error();
		return error === undefined ? null : comoErrorApi(error);
	});
	protected readonly noEncontrado = computed(() => this.idPedido() === null || this.estadoDeError()?.status === 404);
	protected readonly errorDeCarga = computed(() => {
		const error = this.estadoDeError();
		return error === null || error.status === 404 ? '' : mensajeDeError(error);
	});

	private readonly puedeEntregarPorRol = computed(() => {
		const rol = this.sesion.rol();
		return rol === 'EMPLEADO' || rol === 'ADMINISTRADOR';
	});
	protected readonly puedeEntregar = computed(
		() => this.puedeEntregarPorRol() && ['PAGADO', 'LISTO'].includes(this.ficha()?.estado ?? ''),
	);
	// HU-28 RF-4: solo en línea; una venta del mostrador se entrega y listo
	protected readonly puedeMarcarListo = computed(
		() => this.puedeEntregar() && this.ficha()?.estado === 'PAGADO' && this.ficha()?.canal === 'EN_LINEA',
	);
	// HU-25 RF-1: la devolución del dinero, solo el Administrador
	protected readonly puedeDevolver = computed(
		() => this.sesion.rol() === 'ADMINISTRADOR' && this.ficha()?.estado === 'PAGO_A_DEVOLVER',
	);
	// HU-26 RF-1: el plazo lo cuenta el servidor
	protected readonly puedeDevolverProductos = computed(
		() => this.sesion.rol() === 'ADMINISTRADOR' && this.ficha()?.devolvible === true,
	);
	protected readonly guardando = signal(false);
	// Se reinicia con otro pedido en la misma pantalla
	protected readonly aviso = linkedSignal({ source: this.idPedido, computation: () => '' });

	protected readonly nombreDelEstado = nombreDelEstadoDe;
	protected readonly nombresDeEnvio = NOMBRES_DE_ENVIO;
	protected readonly envioDe = envioDe;
	protected readonly tono = TONO_DE_ESTADO;
	protected readonly nombresDeMedio = NOMBRES_DE_MEDIO;
	protected readonly precio = precio;
	protected readonly cantidad = cantidad;
	protected readonly unidadPara = unidadPara;
	protected readonly fecha = fechaCorta;

	protected hora(fechaHora: string): string {
		return horaCorta(fechaHora.slice(11));
	}

	// Quién y cuándo (RF-4); los dos vienen siempre con un pedido entregado
	protected entrega(ficha: FichaDePedido): string {
		const cuando = ficha.entregado === null ? '' : ` el ${this.fecha(ficha.entregado)} a las ${this.hora(ficha.entregado)}`;
		const quien = ficha.entregadoPor === null ? '' : ` por ${ficha.entregadoPor}`;
		// Con todo devuelto el estado ya es otro, y la entrega se sigue contando igual (HU-26, HU-31 RF-10)
		return `${nombreDelEstadoDe({ ...ficha, estado: 'ENTREGADO' })}${cuando}${quien}.`;
	}

	// HU-28 RF-5
	protected listo(ficha: FichaDePedido): string {
		const cuando = ficha.listo === null ? '' : ` desde el ${this.fecha(ficha.listo)} a las ${this.hora(ficha.listo)}`;
		return `${nombreDelEstadoDe(ficha)}${cuando}. Lo marcó ${ficha.listoPor}.`;
	}

	// HU-25 RF-7: cuánto, cómo, cuándo y quién; vienen siempre con un pago devuelto
	protected devolucion(ficha: FichaDePedido): string {
		const medio = ficha.medioDevolucion === 'EFECTIVO' ? 'en efectivo' : 'por transferencia';
		const cuando = ficha.devuelto === null ? '' : ` el ${this.fecha(ficha.devuelto)} a las ${this.hora(ficha.devuelto)}`;
		const quien = ficha.devueltoPor === null ? '' : ` La registró ${ficha.devueltoPor}.`;
		return `Se devolvieron ${precio(ficha.total)} ${medio}${cuando}.${quien}`;
	}

	// HU-26 RF-11
	protected devolucionDeProductos({ total, medio, fecha, registradaPor }: DevolucionEnFicha): string {
		return (
			`Se devolvieron ${precio(total)} ${medio === 'EFECTIVO' ? 'en efectivo' : 'por transferencia'} ` +
			`el ${this.fecha(fecha)} a las ${this.hora(fecha)}. La registró ${registradaPor}.`
		);
	}

	// El dinero de un «Pago a devolver» o los productos: las dos dejan la ficha al día y el foco en lo registrado
	protected alDevolver(devuelta: FichaDePedido): void {
		this.alGuardar(devuelta, '.devolucion');
	}

	private alGuardar(ficha: FichaDePedido, foco: string): void {
		// Mientras tanto se abrió otro pedido: la respuesta ya no es de esta pantalla
		if (this.idPedido() !== ficha.idPedido) {
			return;
		}
		this.aviso.set('');
		this.recurso.value.set(ficha);
		this.enfocar(foco);
	}

	protected alRechazar({ idPedido, error }: { idPedido: number; error: ErrorApi }): void {
		if (this.idPedido() !== idPedido) {
			return;
		}
		this.aviso.set(mensajeDeError(error));
		// Otro lo hizo antes, o pasó el plazo: se muestra como está ahora (HU-17 RF-7, HU-25 RF-5, HU-26 RF-8)
		if (error.codigo !== undefined && YA_CAMBIO.has(error.codigo)) {
			this.recurso.reload();
		}
		this.enfocar('.aviso');
	}

	// «Unidad» no se escribe, como en la página del pedido del Cliente
	protected unidad(linea: LineaDePedido): string {
		return linea.unidad === 'UNIDAD' ? '' : ` / ${linea.unidad.toLowerCase()}`;
	}

	// HU-28 RF-4, RF-5
	protected marcarListo(): Promise<void> {
		return this.confirmarY(
			// HU-31 RF-8: el que se envía no recibe el correo de «listo»
			this.ficha()?.envio
				? {
						titulo: '¿Marcarlo listo para enviar?',
						mensaje: 'El cliente lo ve en su pedido; el correo le llega cuando sale. No se puede deshacer.',
						confirmar: 'Marcar listo',
					}
				: {
						titulo: '¿Marcarlo listo para retirar?',
						mensaje: 'Le enviamos un correo al cliente con su código de retiro. No se puede deshacer.',
						confirmar: 'Marcar listo',
					},
			(idPedido) => this.despacho.marcarListo(idPedido),
		);
	}

	// Una venta del mostrador pagada tarde, que no tiene código (HU-23 RF-11). La de un pedido en línea, en EntregarPedido
	protected entregarVenta(): Promise<void> {
		return this.confirmarY(
			{
				titulo: '¿Registrar la entrega?',
				mensaje: `Venta N.º ${this.ficha()?.idPedido}. La entrega no se puede deshacer.`,
				confirmar: 'Entregar',
			},
			(idPedido) => this.despacho.entregar(idPedido, null),
		);
	}

	private async confirmarY(
		pregunta: { titulo: string; mensaje: string; confirmar: string },
		guardar: (idPedido: number) => Promise<FichaDePedido>,
	): Promise<void> {
		const idPedido = this.ficha()?.idPedido;
		if (idPedido === undefined || this.guardando() || !(await this.dialogo().abrir(pregunta))) {
			return;
		}
		this.guardando.set(true);
		try {
			this.alEntregar(await guardar(idPedido));
		} catch (rechazo: unknown) {
			this.alRechazar({ idPedido, error: comoError(rechazo) });
		} finally {
			this.guardando.set(false);
		}
	}

	// Listo o entregado: el botón ya no está, y el foco va a lo que se registró
	protected alEntregar(ficha: FichaDePedido): void {
		this.alGuardar(ficha, '.entregado');
	}

	protected alGastarIntento({ idPedido, quedan }: { idPedido: number; quedan: number }): void {
		const ficha = this.ficha();
		if (ficha?.idPedido === idPedido) {
			this.recurso.value.set({ ...ficha, intentosDeCodigo: quedan });
		}
	}

	// Después de dibujar el cambio
	private enfocar(selector: string): void {
		afterNextRender(() => this.elemento.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
			injector: this.injector,
		});
	}
}
