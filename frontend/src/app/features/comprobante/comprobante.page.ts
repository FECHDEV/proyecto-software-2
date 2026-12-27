import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	signal,
	viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { CajasService } from '../../core/api/cajas.service';
import { mensajeDeError } from '../../core/api/mensajes-error';
import { VentasService } from '../../core/api/ventas.service';
import { MARCA } from '../../core/marca';
import { comoError, comoErrorApi } from '../../core/modelos/error-api';
import { NOMBRES_DE_ESTADO, TONO_DE_ESTADO } from '../../core/modelos/pedido';
import { ahorroDelTicket, fechaYHora, lineasDelTicket, pagosDelTicket } from '../../core/modelos/ticket';
import { Venta } from '../../core/modelos/venta';
import { puedeEntrar } from '../../core/sesion/modulos';
import { SesionService } from '../../core/sesion/sesion.service';
import { CajaDeSalida, idDeCaja } from '../../shared/caja-de-salida/caja-de-salida';
import { precio } from '../../shared/formato/precios';
import { DatosDelTicket, Ticket } from '../../shared/ticket/ticket';

// Como el backend (AnulacionRequest)
const MAXIMO_MOTIVO = 200;

// El comprobante de una venta del mostrador (HU-23 RF-15, RF-18, RF-19): se
// imprime con el navegador en formato de ticket, sin el encabezado ni los
// botones de la tienda, con «No válido como factura» (sin SIAT). El
// Administrador anula desde acá la venta en efectivo del día, con un motivo
@Component({
	selector: 'app-comprobante',
	imports: [CajaDeSalida, RouterLink, Ticket],
	templateUrl: './comprobante.page.html',
	styleUrl: './comprobante.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComprobantePage {
	private readonly ventas = inject(VentasService);
	private readonly sesion = inject(SesionService);
	private readonly injector = inject(Injector);

	protected readonly maximoMotivo = MAXIMO_MOTIVO;

	// Solo dígitos: lo demás es una dirección que no sirve (casos límite)
	private readonly id = toSignal(
		inject(ActivatedRoute).paramMap.pipe(map((parametros) => idDe(parametros.get('id')))),
		{ requireSync: true },
	);
	protected readonly recurso = this.ventas.venta(this.id);
	// La anulación deja la venta como quedó, sin volver a pedirla
	private readonly anulada = signal<Venta | null>(null);
	protected readonly venta = computed(() => {
		const anulada = this.anulada();
		return anulada !== null && anulada.idPedido === this.recurso.value()?.idPedido ? anulada : this.recurso.value();
	});
	// RF-34: se imprime una venta hecha; una que espera el pago, cancelada, vencida o para devolver, no
	protected readonly imprimible = computed(() =>
		['ENTREGADO', 'PAGADO', 'ANULADO', 'DEVUELTO'].includes(this.venta()?.estado ?? ''),
	);
	// RF-15: lo que muestra el ticket. «Entregado» no lleva chip: es la venta hecha
	protected readonly ticket = computed((): DatosDelTicket | null => {
		const venta = this.venta();
		if (venta === undefined) {
			return null;
		}
		return {
			marca: MARCA.nombre,
			titulo: `Venta N.º\u00a0${venta.idPedido}`,
			fecha: fechaYHora(venta.pagado ?? venta.confirmado),
			estado:
				venta.estado === 'ENTREGADO'
					? null
					: { texto: NOMBRES_DE_ESTADO[venta.estado], tono: TONO_DE_ESTADO[venta.estado] },
			datos: [
				{ etiqueta: 'Cliente', valor: venta.comprador?.nombre ?? 'Consumidor final' },
				{ etiqueta: 'Atendió', valor: venta.vendidoPor },
			],
			lineas: lineasDelTicket(venta.lineas),
			total: precio(venta.total),
			ahorro: ahorroDelTicket(venta.lineas),
			pagos: pagosDelTicket(venta.medio, venta.recibido, venta.cambio, venta.devuelto),
			anulacion: venta.anulado
				? `Anulada el ${fechaYHora(venta.anulado)} por ${venta.anuladoPor}: ${venta.motivoAnulacion}`
				: null,
		};
	});
	protected readonly noEncontrada = computed(() => {
		if (this.id() === null) {
			return true;
		}
		const error = this.recurso.error();
		return error !== undefined && comoErrorApi(error).status === 404;
	});
	protected readonly errorDeCarga = computed(() => {
		const error = this.recurso.error();
		return error === undefined || this.noEncontrada() ? '' : mensajeDeError(comoErrorApi(error));
	});

	protected readonly esAdministrador = computed(() => this.sesion.rol() === 'ADMINISTRADOR');
	protected readonly vende = computed(() => puedeEntrar(this.sesion.rol(), 'ventas'));

	private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
	protected readonly motivo = signal('');
	protected readonly errorDelMotivo = signal('');
	protected readonly anulando = signal(false);
	protected readonly errorDeAnulacion = signal('');
	// HU-27 RF-6: de qué caja salió el dinero
	protected readonly cajas = inject(CajasService).abiertas(this.esAdministrador);
	protected readonly caja = signal('');
	protected readonly errorDeCaja = signal('');

	protected imprimir(): void {
		window.print();
	}

	// RF-18: pide el motivo antes de anular
	protected pedirAnulacion(): void {
		this.motivo.set('');
		this.errorDelMotivo.set('');
		this.errorDeAnulacion.set('');
		this.caja.set('');
		this.errorDeCaja.set('');
		this.cajas.reload(); // pudo abrirse o cerrarse alguna
		this.dialogo()?.nativeElement.showModal();
	}

	protected cerrarDialogo(): void {
		this.dialogo()?.nativeElement.close();
	}

	// RF-19: el stock vuelve y la venta queda «Anulado»; RF-20: si ya no se puede, lo dice
	protected async anular(): Promise<void> {
		const venta = this.venta();
		const motivo = this.motivo().trim();
		if (venta === undefined || this.anulando()) {
			return;
		}
		if (motivo === '') {
			this.errorDelMotivo.set('Escriba por qué se anula.');
			return;
		}
		if (motivo.length > MAXIMO_MOTIVO) {
			this.errorDelMotivo.set(`El motivo admite hasta ${MAXIMO_MOTIVO} caracteres.`);
			return;
		}
		// HU-27 RF-6
		if (this.caja() === '') {
			this.errorDeCaja.set('Elija de qué caja salió el dinero.');
			return;
		}
		this.anulando.set(true);
		try {
			this.anulada.set(await this.ventas.anular(venta.idPedido, motivo, idDeCaja(this.caja())));
			this.cerrarDialogo();
			// «Anular venta» ya no está: el foco va al título, que ahora dice «Anulado», y no se pierde en la página
			afterNextRender(() => document.getElementById('titulo-ticket')?.focus(), { injector: this.injector });
		} catch (rechazo: unknown) {
			const error = comoError(rechazo);
			// HU-27 RF-7: se cerró mientras tanto; se elige otra sin perder el motivo
			if (error.codigo === 'CAJA_NO_DISPONIBLE') {
				this.caja.set('');
				this.errorDeCaja.set(mensajeDeError(error));
				this.cajas.reload();
				return;
			}
			this.errorDeAnulacion.set(mensajeDeError(error));
			this.cerrarDialogo();
			this.recurso.reload();
		} finally {
			this.anulando.set(false);
		}
	}
}

function idDe(texto: string | null): number | null {
	return texto !== null && /^\d{1,15}$/.test(texto) ? Number(texto) : null;
}
