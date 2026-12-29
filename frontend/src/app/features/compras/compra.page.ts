import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	linkedSignal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { ComprasService } from '../../core/api/compras.service';
import { mensajeDeError } from '../../core/api/mensajes-error';
import { Compra } from '../../core/modelos/compra';
import { NOMBRES_DE_MEDIO_DE_DEVOLUCION } from '../../core/modelos/despacho';
import { comoErrorApi, ErrorApi } from '../../core/modelos/error-api';
import { unidadPara } from '../../core/modelos/producto';
import { SesionService } from '../../core/sesion/sesion.service';
import { fechaCorta, fechaYHora } from '../../shared/formato/fechas';
import { cantidad, precio } from '../../shared/formato/precios';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';
import { AnularCompra } from './anular-compra';
import { estadoDeCompra } from './estado-de-compra';
import { PagarCompra } from './pagar-compra';

// La ficha de una compra (HU-32 RF-23): lo que entró, cómo se pagó y, para el Administrador, pagarla o anularla
@Component({
	selector: 'app-compra',
	imports: [AnularCompra, PagarCompra, RouterLink],
	templateUrl: './compra.page.html',
	styleUrl: './compra.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompraPage {
	private readonly injector = inject(Injector);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly sesion = inject(SesionService);
	private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
	private readonly idCompra = computed(() => idDeLaUrl(this.parametros().get('id')));

	protected readonly recurso = inject(ComprasService).compra(this.idCompra);
	protected readonly compra = computed(() => (this.recurso.hasValue() ? this.recurso.value() : undefined));
	private readonly error = computed(() => {
		const error = this.recurso.error();
		return error === undefined ? null : comoErrorApi(error);
	});
	protected readonly noEncontrada = computed(() => this.idCompra() === null || this.error()?.status === 404);
	protected readonly errorDeCarga = computed(() => mensajeDeError(this.error()));
	protected readonly registra = computed(() => this.sesion.rol() === 'ADMINISTRADOR');
	// Con otra compra en la misma pantalla, se va
	protected readonly aviso = linkedSignal({ source: this.idCompra, computation: () => '' });

	protected readonly estadoDe = estadoDeCompra;
	protected readonly nombresDeMedio = NOMBRES_DE_MEDIO_DE_DEVOLUCION;
	protected readonly unidadPara = unidadPara;
	protected readonly cantidad = cantidad;
	protected readonly precio = precio;
	protected readonly cuando = fechaYHora;
	protected readonly fecha = fechaCorta;

	protected alRegistrar(compra: Compra): void {
		if (compra.idCompra === this.idCompra()) {
			this.aviso.set('');
			this.recurso.value.set(compra);
			// El botón ya no está: el foco va al estado nuevo
			this.enfocar('.estado');
		}
	}

	protected alRechazar({ ficha, error }: { ficha: Compra; error: ErrorApi }): void {
		if (ficha.idCompra !== this.idCompra()) {
			return;
		}
		this.aviso.set(this.porQueNoSeAnula(error) || mensajeDeError(error));
		// Otro la pagó o la anuló antes, o no se sabe si quedó: se muestra como está ahora
		this.recurso.reload();
		this.enfocar('.aviso');
	}

	// RF-19: todos los productos que lo impiden
	private porQueNoSeAnula({ codigo, lineas }: ErrorApi): string {
		if (codigo !== 'COMPRA_NO_ANULABLE' || lineas === undefined) {
			return '';
		}
		const productos = lineas.map(({ idProducto, nombre, disponible, otraUnidad }) => {
			const unidad = this.compra()?.lineas.find((cada) => cada.idProducto === idProducto)?.unidad ?? 'UNIDAD';
			return otraUnidad || disponible === undefined
				? `${nombre} ahora se cuenta en otra unidad`
				: `de ${nombre} quedan ${cantidad(disponible)} ${unidadPara(unidad, disponible)}`;
		});
		return `No se puede anular porque ya no está todo lo que entró: ${productos.join('; ')}.`;
	}

	private enfocar(selector: string): void {
		afterNextRender(() => this.elemento.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
			injector: this.injector,
		});
	}
}
