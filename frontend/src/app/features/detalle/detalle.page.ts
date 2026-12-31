import { HttpErrorResponse } from '@angular/common/http';
import {
	afterRenderEffect,
	ChangeDetectionStrategy,
	Component,
	computed,
	DOCUMENT,
	effect,
	ElementRef,
	inject,
	linkedSignal,
	signal,
	untracked,
	viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { comoErrorApi } from '../../core/modelos/error-api';

import { CatalogoService } from '../../core/api/catalogo.service';
import { mensajeDeError } from '../../core/api/mensajes-error';
import {
	indexar,
	origenPublico,
	ponerDatosEstructurados,
	ponerDescripcion,
	resumen,
} from '../../core/navegacion/titulo-y-descripcion';
import { SIN_SUBIR } from '../../core/navegacion/desplazamiento';
import { MARCA } from '../../core/marca';
import {
	aTarjetas,
	ProductoEnDetalle,
	srcsetDeImagen,
	urlDeImagen,
	urlDeModelo,
} from '../../core/modelos/catalogo';
import { SesionService } from '../../core/sesion/sesion.service';
import { precio } from '../../shared/formato/precios';
import { Carrusel } from '../../shared/carrusel/carrusel';
import { Precio } from '../../shared/precio/precio';
import { FotoDeGaleria, Galeria } from '../../shared/galeria/galeria';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';
import { TarjetaProducto } from '../../shared/tarjeta-producto/tarjeta-producto';
import { AgregarAlCarrito } from './agregar-al-carrito';
import { OpinionesDelProducto } from './opiniones-del-producto';
import { Icono } from '../../shared/icono/icono';

// El detalle de un producto en la tienda (HU-10), con o sin sesión: fotos,
// datos, disponibilidad sin la cantidad, descripción, ficha técnica y «Más de»
// su categoría. Un producto que no se puede listar se ve igual que uno que no
// existe (RF-8). La compra la hace AgregarAlCarrito (HU-11)
@Component({
	selector: 'app-detalle',
	imports: [
		AgregarAlCarrito,
		RouterLink,
		Carrusel,
		Galeria,
		OpinionesDelProducto,
		TarjetaProducto,
		Icono,
		Precio,
	],
	templateUrl: './detalle.page.html',
	styleUrl: './detalle.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetallePage {
	private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
	private readonly sesion = inject(SesionService);
	private readonly variantes = viewChild<ElementRef<HTMLElement>>('variantes');
	// A qué altura de la página estaban los valores al elegir otro
	private alturaAlElegir: number | null = null;
	private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

	// null si la dirección no trae un número de producto: no se consulta (RF-9)
	protected readonly id = computed(() => idDeLaUrl(this.parametros().get('id')));
	protected readonly recurso = inject(CatalogoService).detalle(this.id);

	protected readonly producto = computed(() => (this.recurso.hasValue() ? this.recurso.value() : undefined));

	// Lo que se ve: al elegir otra variante sigue la anterior hasta que llega la nueva, para que la página no salte
	// (HU-34 RF-14)
	protected readonly visible = linkedSignal<
		{ producto: ProductoEnDetalle | undefined; id: number | null },
		ProductoEnDetalle | undefined
	>({
		source: () => ({ producto: this.producto(), id: this.id() }),
		computation: ({ producto, id }, previo) =>
			producto ?? (esVariante(previo?.value, id) ? previo?.value : undefined),
	});
	protected readonly cambiando = computed(() => this.producto() === undefined);
	// Para los lectores de pantalla: el foco sigue en el valor elegido y todo lo demás cambió
	protected readonly anuncio = signal('');
	// La navegación entre variantes: «Atrás» vuelve a donde estaba antes y la página no sube
	protected readonly sinSubir = SIN_SUBIR;

	protected readonly noDisponible = computed(() => {
		const error = this.recurso.error();
		return this.id() === null || (error instanceof HttpErrorResponse && error.status === 404);
	});

	protected readonly errorDeCarga = computed(() => {
		const error = this.recurso.error();
		return error === undefined || this.noDisponible() ? '' : mensajeDeError(comoErrorApi(error));
	});

	// Cada foto en sus versiones (HU-22 RF-11): la grande elige con srcset, la miniatura es la de 400 y la pantalla
	// completa, el original
	protected readonly fotos = computed<FotoDeGaleria[]>(() => {
		const producto = this.visible();
		return producto === undefined
			? []
			: producto.imagenes.map((imagen) => ({
					src: urlDeImagen(producto.idProducto, imagen, 1200),
					srcset: srcsetDeImagen(producto.idProducto, imagen),
					miniatura: urlDeImagen(producto.idProducto, imagen, 400),
					original: urlDeImagen(producto.idProducto, imagen),
				}));
	});

	// HU-16: la dirección del modelo 3D, o null; la galería ofrece «Ver en 3D»
	protected readonly modelo = computed(() => {
		const producto = this.visible();
		return producto?.modelo ? urlDeModelo(producto.idProducto, producto.modelo) : null;
	});

	// «Unidad» no se escribe junto al precio, como en la tarjeta
	protected readonly unidad = computed(() => {
		const unidad = this.visible()?.unidad;
		return unidad === undefined || unidad === 'UNIDAD' ? null : unidad.toLowerCase();
	});

	protected readonly relacionados = computed(() => aTarjetas(this.visible()?.relacionados ?? []));

	// Usabilidad: el permiso de editar lo valida el backend (RF-10)
	protected readonly esAdministrador = computed(() => this.sesion.rol() === 'ADMINISTRADOR');

	constructor() {
		const pestana = inject(Title);
		const meta = inject(Meta);
		const documento = inject(DOCUMENT);
		effect(() => {
			const producto = this.producto();
			if (producto !== undefined) {
				pestana.setTitle(`${producto.nombre} · ${MARCA.nombre}`);
				ponerDescripcion(meta, resumen(producto.descripcion ?? '') || MARCA.descripcion);
			}
		});
		// Los buscadores (plan 2026-11-07-seo). Con cada navegación, también si la
		// pantalla sigue y el producto no cambia (/producto/abc → /producto/xyz):
		// la estrategia de títulos los limpia al navegar, y esto corre después
		const router = inject(Router);
		const navegacion = toSignal(router.events.pipe(filter((evento) => evento instanceof NavigationEnd)));
		effect(() => {
			navegacion();
			const producto = this.producto();
			if (this.noDisponible()) {
				// El que no existe responde 200 (lo arma el navegador): que no se indexe
				indexar(documento, meta, null);
				ponerDatosEstructurados(documento, null);
			} else if (producto !== undefined) {
				indexar(documento, meta, untracked(() => router.url));
				ponerDatosEstructurados(documento, datosDelProducto(producto, origenPublico(documento)));
			}
		});

		// Al pasar de un producto a otro desde «Más de…», el foco va a su nombre; de una variante a otra, no se mueve.
		// La página ya vuelve arriba al cambiar de ruta (provideDesplazamiento)
		let anterior: ProductoEnDetalle | undefined;
		afterRenderEffect(() => {
			const producto = this.producto();
			const titulo = this.titulo()?.nativeElement;
			if (producto === undefined || titulo === undefined || producto.idProducto === anterior?.idProducto) {
				return;
			}
			if (esVariante(anterior, producto.idProducto)) {
				this.anuncio.set(`${producto.nombre}, ${precio(producto.precio)}${producto.disponible ? '' : ', agotado'}.`);
				this.acompanar();
			} else if (anterior !== undefined) {
				titulo.focus({ preventScroll: true });
			}
			anterior = producto;
		});
	}

	protected alElegir(): void {
		this.alturaAlElegir = this.altura();
	}

	// Con más o menos fotos arriba, los valores cambian de lugar: la página los sigue, para que queden bajo el dedo
	private acompanar(): void {
		const antes = this.alturaAlElegir;
		this.alturaAlElegir = null;
		const corrimiento = antes === null ? 0 : this.altura() - antes;
		if (corrimiento !== 0) {
			scrollBy({ top: corrimiento, behavior: 'instant' });
		}
	}

	private altura(): number {
		return (this.variantes()?.nativeElement.getBoundingClientRect().top ?? 0) + scrollY;
	}
}

// Si id es otra de las variantes de este producto
function esVariante(producto: ProductoEnDetalle | undefined, id: number | null): boolean {
	return producto?.variantes?.opciones.some((opcion) => opcion.idProducto === id) ?? false;
}

// El producto en schema.org, para que Google muestre el precio y si hay stock
// (plan 2026-11-07-seo). Lo vacío no va: Google lo marca como error
export function datosDelProducto(producto: ProductoEnDetalle, origen: string): object {
	const descripcion = producto.descripcion?.trim();
	return {
		'@type': 'Product',
		name: producto.nombre,
		sku: producto.codigo,
		...(descripcion ? { description: descripcion } : {}),
		category: producto.categoria,
		...(producto.marca === null ? {} : { brand: { '@type': 'Brand', name: producto.marca } }),
		...(producto.imagenes.length === 0
			? {}
			: { image: producto.imagenes.map((imagen) => origen + urlDeImagen(producto.idProducto, imagen, 1200)) }),
		// HU-35 RF-11
		...(producto.opiniones === null
			? {}
			: {
					aggregateRating: {
						'@type': 'AggregateRating',
						ratingValue: producto.opiniones.promedio,
						reviewCount: producto.opiniones.cantidad,
					},
				}),
		offers: {
			'@type': 'Offer',
			url: `${origen}/producto/${producto.idProducto}`,
			// Con descuento, el que se cobra y hasta cuándo vale (HU-24 RF-14)
			price: producto.precio.toFixed(2),
			...(producto.finDescuento === null ? {} : { priceValidUntil: producto.finDescuento }),
			priceCurrency: 'BOB',
			availability: producto.disponible ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
			itemCondition: 'https://schema.org/NewCondition',
		},
	};
}
