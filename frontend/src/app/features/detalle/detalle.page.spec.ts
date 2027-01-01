import { HttpErrorResponse } from '@angular/common/http';
import { effect, signal, Signal, untracked } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { CarritoService } from '../../core/api/carrito.service';
import { CatalogoService } from '../../core/api/catalogo.service';
import { OpinionesService } from '../../core/api/opiniones.service';
import { MARCA } from '../../core/marca';
import { ProductoEnDetalle, ProductoEnTienda } from '../../core/modelos/catalogo';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { CARGAR_VISOR_3D } from '../../shared/visor-3d/visor-3d';
import { DetallePage } from './detalle.page';

function tarjeta(idProducto: number, nombre: string): ProductoEnTienda {
  return { idProducto, nombre, marca: null, precio: 85, precioNormal: null, descuento: null, unidad: 'UNIDAD', imagenPrincipal: null, disponible: true, conModelo: false, variantes: null, dato: null, desde: false };
}

// Como responde GET /api/productos/7 (CatalogoIntegracionTest)
const TALADRO: ProductoEnDetalle = {
  idProducto: 7,
  codigo: 'HER-0007',
  nombre: 'Taladro percutor 750 W',
  marca: 'Bosch',
  idCategoria: 3,
  categoria: 'Herramientas',
  precio: 420,
  precioNormal: null,
  descuento: null,
  finDescuento: null,
  unidad: 'UNIDAD',
  descripcion: 'Para concreto y madera.\nCon maletín.',
  ficha: [
    { nombre: 'Potencia', valor: '750 W' },
    { nombre: 'Mandril', valor: '13 mm' },
  ],
  imagenes: ['a.webp', 'b.webp'],
  disponible: true,
  modelo: null,
  variantes: null,
  opiniones: null,
  relacionados: [tarjeta(8, 'Martillo')],
};

const MARTILLO: ProductoEnDetalle = {
  ...TALADRO,
  idProducto: 8,
  codigo: 'HER-0008',
  nombre: 'Martillo',
  imagenes: [],
  relacionados: [tarjeta(7, 'Taladro percutor 750 W')],
};

class RecursoFalso<T> {
  readonly value = signal<T | undefined>(undefined);
  readonly isLoading = signal(false);
  readonly error = signal<unknown>(undefined);
  readonly reload = vi.fn(() => true);
  hasValue(): boolean {
    return this.value() !== undefined;
  }
}

class CatalogoFalso {
  readonly recurso = new RecursoFalso<ProductoEnDetalle>();
  id: Signal<number | null> | null = null;
  pedidos = 0;
  // Contesta según el id, como la API
  respuestas = new Map<number, ProductoEnDetalle>([
    [7, TALADRO],
    [8, MARTILLO],
  ]);
  // Como httpResource: con otro id, el valor y el error anteriores se van
  detalle(id: Signal<number | null>) {
    this.id = id;
    effect(() => {
      id();
      untracked(() => {
        this.recurso.value.set(undefined);
        this.recurso.error.set(undefined);
      });
    });
    return this.recurso;
  }
  responder(): void {
    const id = this.id?.() ?? null;
    if (id !== null) {
      this.pedidos++;
      this.recurso.value.set(this.respuestas.get(id));
    }
  }
}

// HU-10: el detalle del producto
describe('DetallePage', () => {
  let harness: RouterTestingHarness;
  let catalogo: CatalogoFalso;
  let carrito: { agregar: ReturnType<typeof vi.fn> };

  async function abrir(url = '/producto/7', rol: Rol | null = null, responder = true) {
    TestBed.resetTestingModule();
    catalogo = new CatalogoFalso();
    carrito = { agregar: vi.fn(() => Promise.resolve({ lineas: [], total: 0, cantidadLineas: 1, idPedidoPendiente: null, confirmaDesde: null, correoVerificado: true })) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'producto/:id', component: DetallePage },
          { path: 'catalogo', children: [] },
          { path: 'productos/:id', children: [] },
          { path: 'inicio-sesion', children: [] },
          { path: 'carrito', children: [] },
        ]),
        { provide: CatalogoService, useValue: catalogo },
        { provide: CarritoService, useValue: carrito },
        { provide: SesionService, useValue: { rol: signal(rol) } },
        { provide: OpinionesService, useValue: { delProducto: () => new RecursoFalso(), mia: () => new RecursoFalso() } },
        { provide: CARGAR_VISOR_3D, useValue: () => Promise.resolve(true) },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    if (responder) {
      catalogo.responder();
    }
    await harness.fixture.whenStable();
  }

  function pantalla(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function texto(): string {
    return (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  }

  function enlace(textoDelEnlace: string): HTMLAnchorElement | undefined {
    return Array.from(pantalla().querySelectorAll('a')).find((cada) => cada.textContent?.trim() === textoDelEnlace);
  }

  // HU-16 RF-1, RF-3: la galería recibe la dirección del modelo
  it('pasa la dirección del modelo a la galería', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.value.set({ ...TALADRO, modelo: 'm b.glb' });
    await harness.fixture.whenStable();

    const boton = pantalla().querySelector<HTMLButtonElement>('app-galeria .vista')!;
    expect(boton.textContent).toContain('Ver en 3D');
    boton.click();
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('model-viewer')?.getAttribute('src')).toBe('/api/productos/7/modelo/m%20b.glb');
  });

  // HU-16 RF-3: sin modelo, la galería de HU-10
  it('sin modelo la galería es la de HU-10', async () => {
    await abrir();

    expect(pantalla().querySelector('app-galeria .vista')).toBeNull();
    expect(texto()).not.toContain('Ver en 3D');
  });

  // HU-10 RF-1: sin guard, para cualquiera
  it('abre sin sesión', async () => {
    await abrir();

    expect(pantalla().querySelector('h1')?.textContent?.trim()).toBe('Taladro percutor 750 W');
  });

  // Revisión de HU-10: al entrar, el foco no se mueve (solo al pasar de un producto a otro)
  it('al entrar no mueve el foco', async () => {
    await abrir();

    expect(document.activeElement).not.toBe(pantalla().querySelector('h1'));
  });

  // HU-10 RF-2
  it('muestra los datos del producto', async () => {
    await abrir();

    expect(texto()).toContain('Bosch');
    expect(texto()).toContain('HER-0007');
    expect(texto()).toContain('Herramientas');
    expect(texto()).toContain('Bs 420,00');
    expect(pantalla().querySelector('.descripcion')?.textContent).toContain('Para concreto y madera.\nCon maletín.');
    const ficha = Array.from(pantalla().querySelectorAll('.ficha dt, .ficha dd')).map((cada) => cada.textContent?.trim());
    expect(ficha).toEqual(['Potencia', '750 W', 'Mandril', '13 mm']);
    const fotos = Array.from(pantalla().querySelectorAll('app-galeria .miniaturas img')).map((cada) =>
      cada.getAttribute('src'),
    );
    expect(fotos).toEqual([
      '/api/productos/7/imagenes/a.webp?ancho=400',
      '/api/productos/7/imagenes/b.webp?ancho=400',
    ]);
  });

  // HU-22 RF-11: la foto grande elige entre las dos versiones; el póster del visor 3D, la de 1200
  it('la foto grande con srcset y el póster del visor con la de 1200', async () => {
    await abrir();

    const grande = pantalla().querySelector('app-galeria .foto-grande img');
    expect(grande?.getAttribute('src')).toBe('/api/productos/7/imagenes/a.webp?ancho=1200');
    expect(grande?.getAttribute('srcset')).toBe(
      '/api/productos/7/imagenes/a.webp?ancho=400 400w, /api/productos/7/imagenes/a.webp?ancho=1200 1200w',
    );
  });

  // HU-10 RF-2: el precio va con su unidad cuando no es «unidad»
  it('el precio lleva la unidad', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.value.set({ ...TALADRO, precio: 12.5, unidad: 'METRO' });
    await harness.fixture.whenStable();

    expect(texto()).toContain('Bs 12,50 / metro');
  });

  // HU-24 RF-11
  it('RF-11: el detalle con descuento', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.value.set({ ...TALADRO, precio: 357, precioNormal: 420, descuento: 15, finDescuento: '2026-11-30' });
    await harness.fixture.whenStable();

    const precio = pantalla().querySelector('.precio')!;
    expect(precio.querySelector('s')?.textContent).toContain('420,00');
    expect(precio.querySelector('.cobrado')?.textContent).toContain('357,00');
    expect(precio.querySelector('.marca')?.textContent?.trim()).toBe('−15 %');
  });

  // HU-10 RF-2
  it('sin marca, descripción ni ficha esas partes no salen', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.value.set({ ...TALADRO, marca: null, descripcion: null, ficha: [] });
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('.datos .marca')).toBeNull();
    expect(pantalla().querySelector('.descripcion')).toBeNull();
    expect(pantalla().querySelector('.ficha')).toBeNull();
    expect(texto()).toContain('HER-0007');
  });

  // HU-10 RF-3
  it('la categoría lleva al catálogo filtrado', async () => {
    await abrir();

    enlace('Herramientas')?.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/catalogo?categoria=3');
  });

  // HU-10 RF-4: nunca la cantidad
  it('dice si está disponible o agotado, sin la cantidad', async () => {
    await abrir();
    expect(pantalla().querySelector('.disponibilidad')?.textContent?.trim()).toBe('Disponible');

    catalogo.recurso.value.set({ ...TALADRO, disponible: false });
    await harness.fixture.whenStable();
    const marca = pantalla().querySelector('.disponibilidad');
    expect(marca?.textContent?.trim()).toBe('Agotado');
    expect(marca?.querySelector('svg')).not.toBeNull();
    expect(texto()).not.toMatch(/stock/i);
  });

  // HU-10 RF-7
  it('muestra «Más de» la categoría', async () => {
    await abrir();

    const carrusel = pantalla().querySelector('app-carrusel');
    expect(carrusel?.querySelector('h2')?.textContent?.trim()).toBe('Más de Herramientas');
    expect(carrusel?.textContent).toContain('Martillo');
  });

  // HU-10 RF-7
  it('sin relacionados no sale el carrusel', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.value.set({ ...TALADRO, relacionados: [] });
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('app-carrusel')).toBeNull();
  });

  // HU-10 RF-8: inactivo, oculto o inexistente responden igual
  it('un producto que no está disponible lo dice', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.error.set(new HttpErrorResponse({ status: 404 }));
    await harness.fixture.whenStable();

    expect(texto()).toContain('Este producto no está disponible');
    expect(enlace('Ver el catálogo')?.getAttribute('href')).toBe('/catalogo');
    expect(pantalla().querySelector('button')).toBeNull();
  });

  // HU-10 RF-9: el aviso de RF-8, sin consultar la API
  it('una dirección basura no consulta la API', async () => {
    for (const basura of ['abc', '-1', '0', '1.5', '99999999999999999999']) {
      await abrir(`/producto/${basura}`);

      expect(catalogo.id?.()).toBeNull();
      expect(catalogo.pedidos).toBe(0);
      expect(texto()).toContain('Este producto no está disponible');
    }
  });

  // HU-10 RF-10: usabilidad; el permiso lo valida el backend
  it('«Editar producto» solo para el Administrador', async () => {
    await abrir('/producto/7', 'ADMINISTRADOR');
    expect(enlace('Editar producto')?.getAttribute('href')).toBe('/productos/7');

    for (const rol of [null, 'CLIENTE', 'EMPLEADO', 'CONTADOR'] as const) {
      await abrir('/producto/7', rol);
      expect(enlace('Editar producto')).toBeUndefined();
    }
  });

  // HU-10 RF-11
  it('pone el nombre en la pestaña', async () => {
    await abrir();

    expect(TestBed.inject(Title).getTitle()).toBe('Taladro percutor 750 W · Tienda Montero');
  });

  // Visibilidad (plan 2026-10-28): la descripción para los buscadores es la del producto
  it('la descripción de la página es la del producto', async () => {
    await abrir();

    expect(TestBed.inject(Meta).getTag('name="description"')?.content).toBe(
      'Para concreto y madera. Con maletín.',
    );
  });

  it('un producto sin descripción, o con solo espacios, deja la general', async () => {
    for (const descripcion of [null, '  \n ']) {
      await abrir('/producto/8', null, false);
      catalogo.respuestas.set(8, { ...MARTILLO, descripcion });
      catalogo.responder();
      await harness.fixture.whenStable();

      expect(TestBed.inject(Meta).getTag('name="description"')?.content).toBe(MARCA.descripcion);
    }
  });

  // SEO (plan 2026-11-07): el producto en datos estructurados, para que Google muestre el precio y si hay stock
  function datosEstructurados(): Record<string, unknown> | null {
    const bloque = document.head.querySelector('script[type="application/ld+json"]');
    return bloque === null ? null : (JSON.parse(bloque.textContent ?? '') as Record<string, unknown>);
  }

  // HU-35 RF-11
  it('con opiniones, los buscadores reciben el promedio y cuántas hay', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.value.set({ ...TALADRO, opiniones: { promedio: 4.6, cantidad: 11 } });
    await harness.fixture.whenStable();

    expect(datosEstructurados()?.['aggregateRating']).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.6,
      reviewCount: 11,
    });
  });

  it('losDatosDelProductoParaLosBuscadores', async () => {
    await abrir();

    expect(datosEstructurados()).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Taladro percutor 750 W',
      sku: 'HER-0007',
      description: 'Para concreto y madera.\nCon maletín.',
      category: 'Herramientas',
      brand: { '@type': 'Brand', name: 'Bosch' },
      image: [
        `${location.origin}/api/productos/7/imagenes/a.webp?ancho=1200`,
        `${location.origin}/api/productos/7/imagenes/b.webp?ancho=1200`,
      ],
      offers: {
        '@type': 'Offer',
        url: `${location.origin}/producto/7`,
        price: '420.00',
        priceCurrency: 'BOB',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
      },
    });
  });

  // HU-24 RF-14: el precio con descuento, válido hasta su último día
  it('RF-14: con descuento, el precio con descuento y priceValidUntil', async () => {
    await abrir('/producto/7', null, false);
    catalogo.respuestas.set(7, { ...TALADRO, precio: 357, precioNormal: 420, descuento: 15, finDescuento: '2026-11-30' });
    catalogo.responder();
    await harness.fixture.whenStable();

    expect(datosEstructurados()!['offers']).toEqual(
      expect.objectContaining({ price: '357.00', priceValidUntil: '2026-11-30' }),
    );
  });

  // HU-24 RF-14
  it('RF-14: sin descuento, sin priceValidUntil', async () => {
    await abrir();

    expect(datosEstructurados()!['offers']).not.toHaveProperty('priceValidUntil');
  });

  it('agotadoYSinMarcaNiFotosNiDescripcion', async () => {
    await abrir('/producto/8', null, false);
    catalogo.respuestas.set(8, { ...MARTILLO, marca: null, descripcion: '  ', disponible: false, precio: 4.5 });
    catalogo.responder();
    await harness.fixture.whenStable();

    const datos = datosEstructurados()!;
    expect(datos['brand']).toBeUndefined();
    expect(datos['image']).toBeUndefined();
    expect(datos['description']).toBeUndefined();
    expect(datos['offers']).toEqual(
      expect.objectContaining({ price: '4.50', availability: 'https://schema.org/OutOfStock' }),
    );
  });

  // SEO: el producto que no existe responde 200 (lo arma el navegador): que no se indexe ni lleve datos
  it('unProductoQueNoExisteNoSeIndexa', async () => {
    await abrir();
    expect(TestBed.inject(Meta).getTag('name="robots"')).toBeNull();

    await abrir('/producto/7', null, false);
    catalogo.recurso.error.set(new HttpErrorResponse({ status: 404 }));
    await harness.fixture.whenStable();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
    expect(datosEstructurados()).toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  // Revisión: la pantalla sigue y su estado no cambia (dos direcciones basura): igual queda noindex, aunque la
  // estrategia de títulos lo limpie al navegar
  it('otraDireccionBasuraSigueSinIndexarse', async () => {
    await abrir('/producto/abc');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');

    // Lo que hace la estrategia de títulos al navegar
    TestBed.inject(Meta).removeTag('name="robots"');
    await harness.navigateByUrl('/producto/xyz');
    await harness.fixture.whenStable();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
  });

  // Caso límite: un error que no es 404 se puede reintentar
  it('un error de red ofrece reintentar', async () => {
    await abrir('/producto/7', null, false);
    catalogo.recurso.error.set(new HttpErrorResponse({ status: 0 }));
    await harness.fixture.whenStable();

    expect(texto()).not.toContain('Este producto no está disponible');
    const reintentar = Array.from(pantalla().querySelectorAll('button')).find(
      (cada) => cada.textContent?.trim() === 'Reintentar',
    );
    reintentar?.click();
    expect(catalogo.recurso.reload).toHaveBeenCalled();
  });

  // Caso límite: de un producto a otro, desde «Más de…»
  it('pasar a otro producto carga el nuevo y lleva el foco al título', async () => {
    await abrir();

    pantalla().querySelector<HTMLAnchorElement>('app-tarjeta-producto a')?.click();
    await harness.fixture.whenStable();
    // Mientras llega el nuevo, no queda el anterior
    expect(texto()).toContain('Cargando el producto');
    expect(pantalla().querySelector('h1')).toBeNull();
    catalogo.responder();
    await harness.fixture.whenStable();

    expect(catalogo.id?.()).toBe(8);
    const titulo = pantalla().querySelector('h1');
    expect(titulo?.textContent?.trim()).toBe('Martillo');
    expect(document.activeElement).toBe(titulo);
    expect(pantalla().querySelector('app-galeria .miniaturas')).toBeNull();
  });

  // --- HU-11: agregar al carrito ---

  function campoCantidad(): HTMLInputElement | null {
    return pantalla().querySelector<HTMLInputElement>('#cantidad');
  }

  function botonAgregar(): HTMLButtonElement | undefined {
    return Array.from(pantalla().querySelectorAll('button')).find((cada) =>
      cada.textContent?.includes('Agregar al carrito'),
    );
  }

  async function agregar(cantidad?: string): Promise<void> {
    const campo = campoCantidad();
    if (campo !== null && cantidad !== undefined) {
      campo.value = cantidad;
      campo.dispatchEvent(new Event('input'));
    }
    botonAgregar()?.click();
    await harness.fixture.whenStable();
  }

  // HU-11 RF-1
  it('el cliente agrega con la cantidad elegida', async () => {
    await abrir('/producto/7', 'CLIENTE');
    expect(campoCantidad()?.value).toBe('1');

    await agregar('2');

    expect(carrito.agregar).toHaveBeenCalledWith(7, 2);
    expect(texto()).toContain('Se agregó al carrito');
    expect(enlace('Ver carrito')?.getAttribute('href')).toBe('/carrito');
  });

  // HU-11 RF-3
  it('valida la cantidad según la unidad', async () => {
    await abrir('/producto/7', 'CLIENTE');
    await agregar('1,5');
    expect(texto()).toContain('Este producto se cuenta en números enteros.');
    await agregar('1000');
    expect(texto()).toContain('La cantidad admite hasta 999.');
    await agregar('0');
    expect(texto()).toContain('La cantidad tiene que ser mayor que 0.');
    expect(carrito.agregar).not.toHaveBeenCalled();

    catalogo.recurso.value.set({ ...TALADRO, unidad: 'METRO' });
    await harness.fixture.whenStable();
    await agregar('2,5');
    expect(carrito.agregar).toHaveBeenCalledWith(7, 2.5);
  });

  // HU-11 RF-4
  it('un producto agotado no se puede agregar', async () => {
    await abrir('/producto/7', 'CLIENTE', false);
    catalogo.recurso.value.set({ ...TALADRO, disponible: false });
    await harness.fixture.whenStable();

    expect(botonAgregar()?.disabled).toBe(true);
    expect(campoCantidad()).toBeNull();
  });

  // HU-11 RF-6, RF-16
  it('sin sesión lleva a iniciar sesión y vuelve al producto', async () => {
    await abrir('/producto/7', null);
    expect(campoCantidad()).toBeNull();

    await agregar();

    expect(carrito.agregar).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/inicio-sesion?destino=%2Fproducto%2F7&aviso=agregar-al-carrito');
  });

  // HU-11 RF-7
  it('el personal no ve el botón', async () => {
    for (const rol of ['ADMINISTRADOR', 'EMPLEADO', 'CONTADOR'] as const) {
      await abrir('/producto/7', rol);
      expect(botonAgregar()).toBeUndefined();
      expect(campoCantidad()).toBeNull();
    }
  });

  // HU-11 RF-3, RF-4, RF-5
  it.each([
    [{ status: 409, detail: '', codigo: 'PRODUCTO_AGOTADO' }, 'Este producto está agotado.'],
    [{ status: 409, detail: '', codigo: 'CARRITO_LLENO' }, 'Su carrito ya tiene 50 productos distintos.'],
    [{ status: 404, detail: '', codigo: 'PRODUCTO_NO_ENCONTRADO' }, 'Este producto ya no está disponible.'],
  ])('muestra el error de la API (%o)', async (rechazo, mensaje) => {
    await abrir('/producto/7', 'CLIENTE');
    carrito.agregar.mockReturnValueOnce(Promise.reject(rechazo));

    await agregar('1');

    expect(texto()).toContain(mensaje);
    expect(texto()).not.toContain('Se agregó al carrito');
  });

  // HU-11, caso límite: otro producto desde «Más de…» empieza de cero
  it('al pasar a otro producto la cantidad vuelve a 1 y se va el aviso', async () => {
    await abrir('/producto/7', 'CLIENTE');
    await agregar('3');
    expect(texto()).toContain('Se agregó al carrito');

    pantalla().querySelector<HTMLAnchorElement>('app-tarjeta-producto a')?.click();
    await harness.fixture.whenStable();
    catalogo.responder();
    await harness.fixture.whenStable();

    expect(campoCantidad()?.value).toBe('1');
    expect(texto()).not.toContain('Se agregó al carrito');
  });

  // Revisión de HU-11 (interfaz): solo espacios no es una cantidad
  it('una cantidad en blanco no se manda', async () => {
    await abrir('/producto/7', 'CLIENTE');

    await agregar('   ');

    expect(carrito.agregar).not.toHaveBeenCalled();
    expect(campoCantidad()?.getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Escriba la cantidad.');
  });

  // Revisión de HU-11 (interfaz): el rechazo de la suma va junto al campo y dice por qué
  it('si la suma pasa de 999, lo dice junto al campo', async () => {
    await abrir('/producto/7', 'CLIENTE');
    carrito.agregar.mockReturnValueOnce(
      Promise.reject({
        status: 400,
        detail: '',
        codigo: 'DATOS_INVALIDOS',
        errores: [{ campo: 'cantidad', mensaje: 'sumada a la del carrito pasaría de 999' }],
      }),
    );

    await agregar('998');

    expect(campoCantidad()?.getAttribute('aria-invalid')).toBe('true');
    expect(pantalla().querySelector('.campo')?.textContent).toContain('La cantidad sumada a la del carrito pasaría de 999.');
    expect(pantalla().querySelector('.resultado .aviso')).toBeNull();
    // Al cambiar la cantidad, el motivo se va
    await agregar('1');
    expect(campoCantidad()?.getAttribute('aria-invalid')).toBeNull();
  });

  // Revisión de HU-11 (interfaz): mientras agrega, el botón no se deshabilita y no pierde el foco
  it('mientras agrega, el botón sigue con el foco', async () => {
    await abrir('/producto/7', 'CLIENTE');
    carrito.agregar.mockReturnValueOnce(new Promise(() => undefined));
    botonAgregar()?.focus();

    botonAgregar()?.click();
    await harness.fixture.whenStable();

    expect(botonAgregar()?.disabled).toBe(false);
    expect(botonAgregar()?.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(botonAgregar());
  });

  function botonPaso(etiqueta: 'Restar uno' | 'Sumar uno'): HTMLButtonElement {
    return pantalla().querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`)!;
  }

  async function tocar(etiqueta: 'Restar uno' | 'Sumar uno'): Promise<void> {
    botonPaso(etiqueta).click();
    await harness.fixture.whenStable();
  }

  // HU-11 RF-15
  it('− y + cambian la cantidad de a uno', async () => {
    await abrir('/producto/7', 'CLIENTE');
    expect(botonPaso('Restar uno').getAttribute('aria-disabled')).toBe('true');

    await tocar('Sumar uno');
    await tocar('Sumar uno');
    expect(campoCantidad()?.value).toBe('3');
    await tocar('Restar uno');
    expect(campoCantidad()?.value).toBe('2');

    await agregar();
    expect(carrito.agregar).toHaveBeenCalledWith(7, 2);
  });

  // HU-11 RF-15: sin bajar de 1 ni pasar de 999; con decimales, los conserva
  it('− no baja de 1 y + no pasa de 999', async () => {
    await abrir('/producto/7', 'CLIENTE');

    await tocar('Restar uno');
    expect(campoCantidad()?.value).toBe('1');

    await agregar('999');
    expect(botonPaso('Sumar uno').getAttribute('aria-disabled')).toBe('true');
    await tocar('Sumar uno');
    expect(campoCantidad()?.value).toBe('999');

    catalogo.recurso.value.set({ ...TALADRO, unidad: 'METRO' });
    await harness.fixture.whenStable();
    await agregar('2,5');
    await tocar('Sumar uno');
    expect(campoCantidad()?.value).toBe('3,5');
  });

  // Revisión de HU-11 (/code-review): lo que no es un número no tiene desde dónde sumar
  it('con algo que no es un número, + no hace nada', async () => {
    await abrir('/producto/7', 'CLIENTE');
    const campo = campoCantidad()!;
    campo.value = 'abc';
    campo.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();

    expect(botonPaso('Sumar uno').getAttribute('aria-disabled')).toBe('true');
    await tocar('Sumar uno');

    expect(campoCantidad()?.value).toBe('abc');
  });

  // Revisión de HU-11 (/code-review): el aviso de lo agregado no queda junto a otra cantidad
  it('tocar − o + después de agregar quita el aviso', async () => {
    await abrir('/producto/7', 'CLIENTE');
    await agregar('2');
    expect(texto()).toContain('Se agregó al carrito');

    await tocar('Sumar uno');

    expect(texto()).not.toContain('Se agregó al carrito');
  });

  // Revisión de HU-11 (/code-review): por encima de 999, − la vuelve a 999
  it('con más de 999, − la deja en 999', async () => {
    await abrir('/producto/7', 'CLIENTE');
    await agregar('5000');

    await tocar('Restar uno');

    expect(campoCantidad()?.value).toBe('999');
  });

  // Revisión de HU-11 (/code-review): el lector de pantalla oye la cantidad nueva
  it('− y + anuncian la cantidad', async () => {
    await abrir('/producto/7', 'CLIENTE');

    await tocar('Sumar uno');

    expect(pantalla().querySelector('app-agregar-al-carrito [role="status"]')?.textContent).toContain('Cantidad: 2');
  });

  // --- HU-34: las variantes ---

  const OPCIONES = {
    dato: 'Medida',
    opciones: [
      { idProducto: 21, valor: '10 mm', disponible: true },
      { idProducto: 22, valor: '13 mm', disponible: true },
      { idProducto: 23, valor: '17 mm', disponible: false },
    ],
  };
  const DIEZ: ProductoEnDetalle = { ...TALADRO, idProducto: 21, nombre: 'Llave 10 mm', precio: 22, variantes: OPCIONES };
  const TRECE: ProductoEnDetalle = { ...DIEZ, idProducto: 22, nombre: 'Llave 13 mm', precio: 25 };

  async function abrirDiez(rol: Rol | null = null): Promise<void> {
    await abrir('/producto/21', rol, false);
    catalogo.respuestas.set(21, DIEZ).set(22, TRECE);
    catalogo.responder();
    await harness.fixture.whenStable();
  }

  function opciones(): HTMLAnchorElement[] {
    return Array.from(pantalla().querySelectorAll<HTMLAnchorElement>('.variantes a'));
  }

  // RF-13
  it('HU-34 RF-13: muestra los valores, marca el elegido y dice cuál está agotado', async () => {
    await abrirDiez();

    expect(pantalla().querySelector('#dato-variantes')?.textContent).toBe('Medida');
    expect(opciones().map((cada) => cada.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '10 mm',
      '13 mm',
      '17 mm Agotado',
    ]);
    expect(opciones().map((cada) => cada.getAttribute('aria-current'))).toEqual(['true', null, null]);
  });

  it('HU-34 RF-13: sin otras variantes no hay selector', async () => {
    await abrir();

    expect(pantalla().querySelector('.variantes')).toBeNull();
  });

  // RF-14
  it('HU-34 RF-14: al elegir otra, la anterior sigue a la vista y no se puede agregar hasta que llega', async () => {
    await abrirDiez('CLIENTE');
    const trece = opciones()[1];
    trece.focus();
    trece.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/producto/22');
    expect(pantalla().querySelector('h1')?.textContent?.trim()).toBe('Llave 10 mm');
    expect(pantalla().querySelector<HTMLElement>('app-agregar-al-carrito')?.inert).toBe(true);

    catalogo.responder();
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('h1')?.textContent?.trim()).toBe('Llave 13 mm');
    expect(pantalla().querySelector<HTMLElement>('app-agregar-al-carrito')?.inert).toBe(false);
    expect(document.activeElement).toBe(opciones()[1]);
    expect(pantalla().querySelector('.variantes [role=status]')?.textContent).toContain('Llave 13 mm');
  });

  it('HU-34 RF-14: si cambia el alto de las fotos, la página acompaña a los valores', async () => {
    await abrirDiez();
    const desplazar = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    const alto = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
    alto.mockReturnValue(new DOMRect(0, 400));
    opciones()[1].click();
    await harness.fixture.whenStable();
    alto.mockReturnValue(new DOMRect(0, 272));
    catalogo.responder();
    await harness.fixture.whenStable();

    expect(desplazar).toHaveBeenCalledWith({ top: -128, behavior: 'instant' });
    alto.mockRestore();
    desplazar.mockRestore();
  });

  it('HU-34 RF-14: la cantidad escrita no pasa a la otra variante', async () => {
    await abrirDiez('CLIENTE');
    const cantidad = () => pantalla().querySelector<HTMLInputElement>('app-agregar-al-carrito input')!;
    cantidad().value = '5';
    cantidad().dispatchEvent(new Event('input'));
    opciones()[1].click();
    await harness.fixture.whenStable();
    catalogo.responder();
    await harness.fixture.whenStable();

    expect(cantidad().value).toBe('1');
  });

  it('HU-34 RF-14: si la otra ya no está, se dice', async () => {
    await abrirDiez();
    opciones()[1].click();
    await harness.fixture.whenStable();
    catalogo.recurso.error.set(new HttpErrorResponse({ status: 404 }));
    await harness.fixture.whenStable();

    expect(texto()).toContain('Este producto no está disponible');
  });
});
