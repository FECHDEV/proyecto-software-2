import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';

import { mensajeDelCampo } from '../../core/api/mensajes-error';
import { ProductoParaCompra } from '../../core/modelos/compra';
import { errorDelCampo, ErrorApi } from '../../core/modelos/error-api';
import { pluralDeUnidad, unidadPara } from '../../core/modelos/producto';
import { leerCantidad } from '../../shared/formato/cantidades';
import { fechaCorta } from '../../shared/formato/fechas';
import { cantidad, enCentavos, leerPrecio, precio } from '../../shared/formato/precios';
import { Icono } from '../../shared/icono/icono';

export interface DatosDeLinea {
	producto: ProductoParaCompra;
	cantidad: string;
	costo: string;
}

// En centavos, redondeada como en el servidor (RF-10); null si falta un número o no sirve
export function importeEnCentavos(linea: DatosDeLinea): number | null {
	const pedida = leerCantidad(linea.cantidad);
	const costo = leerPrecio(linea.costo);
	return pedida === null || costo === null ? null : enCentavos(costo, pedida);
}

// Un producto de la compra que se arma (HU-32 RF-5, RF-9): cuánto entró y a cuánto, con lo que hay que saber de él
@Component({
	selector: 'app-linea-de-compra',
	imports: [FormField, Icono],
	templateUrl: './linea-de-compra.html',
	styleUrl: './linea-de-compra.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { role: 'group', '[attr.aria-label]': 'producto().nombre' },
})
export class LineaDeCompraEditable {
	readonly campos = input.required<FieldTree<DatosDeLinea>>();
	readonly indice = input.required<number>();
	readonly rechazo = input.required<ErrorApi | null>();
	readonly quitar = output();

	protected readonly producto = computed(() => this.campos()().value().producto);
	protected readonly importe = computed(() => {
		const centavos = importeEnCentavos(this.campos()().value());
		return centavos === null ? '' : precio(centavos / 100);
	});
	protected readonly mensajeDelProducto = computed(() => {
		const mensaje = errorDelCampo(this.rechazo(), `lineas[${this.indice()}].idProducto`);
		return mensaje === null ? '' : `Este producto ${mensaje}.`;
	});

	protected readonly unidadPara = unidadPara;
	protected readonly pluralDeUnidad = pluralDeUnidad;
	protected readonly cantidad = cantidad;
	protected readonly precio = precio;
	protected readonly fecha = fechaCorta;

	protected id(campo: string): string {
		return `compra-${campo}-${this.producto().idProducto}`;
	}

	protected mensajeDe(campo: 'cantidad' | 'costo'): string {
		return mensajeDelCampo(this.campos()[campo](), `lineas[${this.indice()}].${campo}`, this.rechazo());
	}
}
