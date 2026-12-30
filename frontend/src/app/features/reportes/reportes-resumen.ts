import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, Signal } from '@angular/core';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { ReportesService } from '../../core/api/reportes.service';
import { FiltrosDeReportes, NOMBRES_DE_MEDIO_DEL_RESUMEN, Totales, VentasDelPeriodo } from '../../core/modelos/reportes';
import { NOMBRES_DE_TIPO } from '../../core/modelos/usuario';
import { NOMBRES_DE_CANAL } from '../../core/modelos/venta';
import { fechaCorta } from '../../shared/formato/fechas';
import { cantidad, precio } from '../../shared/formato/precios';
import { comparacion, hora, NOMBRES_DE_DIA, nombreDelMes, porcentaje } from './formato';
import { conFiltros, ultimoValor } from './lectura';
import { FilaDeVentas, TablaDeVentas } from './tabla-de-ventas';

interface Cifra {
	nombre: string;
	valor: string;
	detalle: string;
	comparacion: string;
	negativo: boolean;
}

// El resumen del período (HU-18 RF-6 a RF-10, RF-14, RF-15): las cifras
// comparadas con el período anterior y las ventas agrupadas
@Component({
	selector: 'app-reportes-resumen',
	imports: [NgTemplateOutlet, TablaDeVentas],
	templateUrl: './reportes-resumen.html',
	styleUrl: './reportes-resumen.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesResumen {
	readonly filtros = input.required<FiltrosDeReportes>();

	protected readonly recurso = inject(ReportesService).ventas(this.filtros);
	protected readonly ventas = ultimoValor(this.recurso);
	protected readonly errorDeCarga = errorDeLectura(this.recurso);

	// RF-28: lo principal, en tarjetas; las devoluciones y los descuentos, cada uno en su lista
	protected readonly principales = this.cifras(principales);
	protected readonly grupos = [
		{ titulo: 'Devoluciones', cifras: this.cifras(devoluciones) },
		{ titulo: 'Descuentos', cifras: this.cifras(descuentos) },
	];
	protected readonly anterior = computed(() => {
		const periodo = this.ventas()?.periodo;
		return periodo === undefined ? '' : `${fechaCorta(periodo.anteriorDesde)} al ${fechaCorta(periodo.anteriorHasta)}`;
	});

	protected readonly porFecha = computed<FilaDeVentas[]>(() => {
		const ventas = this.ventas();
		if (ventas === undefined) {
			return [];
		}
		const porMes = ventas.periodo.agrupado === 'MES';
		return ventas.porFecha.map((fila) => ({
			etiqueta: porMes ? nombreDelMes(fila.fecha) : fechaCorta(fila.fecha),
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
		}));
	});
	protected readonly porDiaSemana = computed<FilaDeVentas[]>(() =>
		(this.ventas()?.porDiaSemana ?? []).map((fila) => ({
			etiqueta: NOMBRES_DE_DIA[fila.dia - 1],
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
		})),
	);
	protected readonly porHora = computed<FilaDeVentas[]>(() =>
		(this.ventas()?.porHora ?? []).map((fila) => ({
			etiqueta: hora(fila.hora),
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
		})),
	);
	protected readonly porCategoria = computed<FilaDeVentas[]>(() =>
		(this.ventas()?.porCategoria ?? []).map((fila) => ({
			etiqueta: fila.categoria,
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
			extra: fila.margen === null ? 'Sin costo' : precio(fila.margen),
			negativo: fila.margen !== null && fila.margen < 0,
		})),
	);
	protected readonly porTipo = computed<FilaDeVentas[]>(() =>
		(this.ventas()?.porTipo ?? []).map((fila) => ({
			etiqueta: NOMBRES_DE_TIPO[fila.tipo],
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
			extra: fila.promedio === null ? '' : precio(fila.promedio),
		})),
	);

	// HU-23 RF-22: los ingresos por canal y por medio de pago
	protected readonly porCanal = computed<FilaDeVentas[]>(() =>
		(this.ventas()?.porCanal ?? []).map((fila) => ({
			etiqueta: NOMBRES_DE_CANAL[fila.canal],
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
		})),
	);
	protected readonly porMedio = computed<FilaDeVentas[]>(() =>
		(this.ventas()?.porMedio ?? []).map((fila) => ({
			etiqueta: NOMBRES_DE_MEDIO_DEL_RESUMEN[fila.medio],
			pedidos: fila.pedidos,
			ingresos: fila.ingresos,
		})),
	);

	protected readonly sinVentas = computed(() => {
		const { tipo, canal } = this.filtros();
		const aQuien = tipo === null ? '' : ` a clientes «${NOMBRES_DE_TIPO[tipo]}»`;
		return `No hubo ventas${aQuien} en este período${conFiltros({ tipo: null, canal })}.`;
	});

	// RF-15: no depende del filtro por tipo
	protected readonly hayVentasDeAlgunTipo = computed(() => (this.ventas()?.porTipo ?? []).some((fila) => fila.pedidos > 0));

	protected plegar(ventas: VentasDelPeriodo): readonly [string, string] {
		return ventas.periodo.agrupado === 'MES' ? ['mes', 'meses'] : ['día', 'días'];
	}

	private cifras(de: (actual: Totales, anterior: Totales) => Cifra[]): Signal<Cifra[]> {
		return computed(() => {
			const ventas = this.ventas();
			return ventas === undefined ? [] : de(ventas.actual, ventas.anterior);
		});
	}

	protected titulo(ventas: VentasDelPeriodo): string {
		return ventas.periodo.agrupado === 'MES' ? 'Ventas por mes' : 'Ventas por día';
	}
}

// RF-6 a RF-8: cada cifra con la del período anterior
function principales(actual: Totales, anterior: Totales): Cifra[] {
	const margen =
		actual.margen === null
			? { valor: 'Sin costo cargado', detalle: '', negativo: false }
			: {
					valor: precio(actual.margen),
					detalle: actual.margenPorcentaje === null ? '' : `${porcentaje(actual.margenPorcentaje)} de lo vendido con costo`,
					negativo: actual.margen < 0,
				};
	return [
		{
			nombre: 'Ingresos',
			valor: precio(actual.ingresos),
			detalle:
				actual.devolucionesCantidad > 0
					? `${precio(actual.vendido)} vendidos menos ${precio(actual.devolucionesImporte)} devueltos`
					: '',
			comparacion: comparacion(
				actual.ingresos,
				anterior.ingresos,
				precio,
				'sin ventas antes',
				anterior.pedidos === 0 && anterior.devolucionesCantidad === 0,
			),
			negativo: actual.ingresos < 0,
		},
		{
			nombre: 'Margen',
			...margen,
			detalle:
				actual.vendidoSinCosto > 0
					? [margen.detalle, `${precio(actual.vendidoSinCosto)} vendidos sin costo cargado`].filter(Boolean).join(' · ')
					: margen.detalle,
			comparacion: comparacion(actual.margen, anterior.margen, precio, 'sin margen antes', false),
		},
		{
			nombre: 'Pedidos vendidos',
			valor: cantidad(actual.pedidos),
			detalle: '',
			comparacion: comparacion(actual.pedidos, anterior.pedidos, cantidad),
			negativo: false,
		},
		{
			nombre: 'Promedio por pedido',
			valor: actual.promedio === null ? '—' : precio(actual.promedio),
			detalle: '',
			comparacion: comparacion(actual.promedio, anterior.promedio, precio),
			negativo: false,
		},
	];
}

// HU-18 RF-6, HU-25 RF-10 y HU-26 RF-14
function devoluciones(actual: Totales, anterior: Totales): Cifra[] {
	return [
		{
			nombre: 'Devoluciones de productos',
			valor: precio(actual.devolucionesImporte),
			detalle: actual.devolucionesCantidad === 1 ? '1 devolución' : `${actual.devolucionesCantidad} devoluciones`,
			comparacion: comparacion(
				actual.devolucionesImporte,
				anterior.devolucionesImporte,
				precio,
				'sin devoluciones antes',
			),
			negativo: false,
		},
		{
			nombre: 'Pagos a devolver',
			valor: precio(actual.devolverImporte),
			detalle: actual.devolverCantidad === 1 ? '1 pedido' : `${actual.devolverCantidad} pedidos`,
			comparacion: comparacion(actual.devolverImporte, anterior.devolverImporte, precio, 'sin pagos a devolver antes'),
			negativo: false,
		},
		{
			nombre: 'Pagos devueltos',
			valor: precio(actual.devueltosImporte),
			detalle: actual.devueltosCantidad === 1 ? '1 pedido' : `${actual.devueltosCantidad} pedidos`,
			comparacion: comparacion(actual.devueltosImporte, anterior.devueltosImporte, precio, 'sin pagos devueltos antes'),
			negativo: false,
		},
	];
}

// HU-24 RF-19
function descuentos(actual: Totales, anterior: Totales): Cifra[] {
	return [
		{
			nombre: 'Descontado',
			valor: precio(actual.descontado),
			detalle: '',
			comparacion: comparacion(actual.descontado, anterior.descontado, precio, 'sin descuentos antes'),
			negativo: false,
		},
		{
			nombre: 'Vendido con descuento',
			valor: precio(actual.vendidoConDescuento),
			detalle: '',
			comparacion: comparacion(actual.vendidoConDescuento, anterior.vendidoConDescuento, precio, 'sin descuentos antes'),
			negativo: false,
		},
		{
			nombre: 'Pedidos con descuento',
			valor: cantidad(actual.pedidosConDescuento),
			detalle: '',
			comparacion: comparacion(actual.pedidosConDescuento, anterior.pedidosConDescuento, cantidad, 'sin descuentos antes'),
			negativo: false,
		},
	];
}
