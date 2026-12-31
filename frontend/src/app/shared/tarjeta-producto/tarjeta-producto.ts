import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Precio } from '../precio/precio';
import { Icono } from '../icono/icono';

// Lo que muestra la tarjeta, ya resuelto por la pantalla: shared/ no conoce los
// modelos de core/. unidad va en minúsculas, o null cuando no se escribe
export interface DatosDeTarjeta {
	nombre: string;
	marca: string | null;
	// Deja libre la línea de la marca aunque no tenga: los nombres de una fila quedan alineados
	reservaMarca?: boolean;
	precio: number;
	// Con descuento, el normal y el porcentaje (HU-24 RF-11); null sin descuento
	precioNormal: number | null;
	descuento: number | null;
	unidad: string | null;
	imagen: string | null;
	agotado: boolean;
	enlace: string;
	// Tiene modelo 3D: la marca «3D» sobre la foto (HU-16)
	conModelo: boolean;
	// «3 medidas», si la tarjeta es de varias; null si es de una sola (HU-34)
	variantes: string | null;
	// No todas cuestan lo mismo: «Desde Bs 22,00»
	desde: boolean;
}

// La tarjeta de un producto en la tienda (HU-09 RF-6, RF-7): una placa de lona
// clara con la foto sin teñir, el nombre, la marca y el precio con su unidad.
// Toda la placa es un solo enlace al detalle
@Component({
	selector: 'app-tarjeta-producto',
	imports: [RouterLink, Icono, Precio],
	templateUrl: './tarjeta-producto.html',
	styleUrl: './tarjeta-producto.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaProducto {
	readonly datos = input.required<DatosDeTarjeta>();

	// Una foto que no carga muestra el ícono; vuelve a probar si cambia la foto
	protected readonly fotoRota = linkedSignal({ source: () => this.datos().imagen, computation: () => false });
	// Sin foto, o con la foto rota: el fondo oscuro, y la marca «3D» invertida
	protected readonly sinFoto = computed(() => this.datos().imagen === null || this.fotoRota());
}
