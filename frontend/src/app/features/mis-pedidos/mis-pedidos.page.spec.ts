import { Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { PedidosService } from '../../core/api/pedidos.service';
import { MisPedidos, PedidoResumen } from '../../core/modelos/pedido';
import { MisPedidosPage } from './mis-pedidos.page';

function resumen(cambios: Partial<PedidoResumen>): PedidoResumen {
  return {
    idPedido: 12,
    estado: 'PAGADO',
    confirmado: '2026-10-19T10:00:00',
    cantidadProductos: 2,
    nombres: ['Martillo', 'Clavos'],
    idProducto: 7,
    imagen: null,
    total: 213,
    segundosParaPagar: 0,
    canal: 'EN_LINEA',
    envio: null,
    enviado: false,
    ...cambios,
  };
}

// Como responde GET /api/pedidos (MisPedidosIntegracionTest)
function lista(contenido: PedidoResumen[], pendiente: PedidoResumen | null = null, pagina = 0, totalPaginas = 1): MisPedidos {
  return {
    pendiente,
    pagina: { contenido, pagina, tamano: 10, totalElementos: contenido.length, totalPaginas },
  };
}

class PedidosFalso {
  pagina: Signal<number> | null = null;
  readonly recurso = {
    value: signal<MisPedidos | undefined>(undefined),
    error: signal<unknown>(undefined),
    isLoading: signal(false),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
  misPedidos(pagina: Signal<number>) {
    this.pagina = pagina;
    return this.recurso;
  }
}

// HU-14: «Mis pedidos»
describe('MisPedidosPage', () => {
  let harness: RouterTestingHarness;
  let pedidos: PedidosFalso;

  async function abrir(datos: MisPedidos | undefined, url = '/mis-pedidos'): Promise<void> {
    TestBed.resetTestingModule();
    pedidos = new PedidosFalso();
    pedidos.recurso.value.set(datos);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mis-pedidos', component: MisPedidosPage },
          { path: 'mis-pedidos/:id', children: [] },
          { path: 'catalogo', children: [] },
        ]),
        { provide: PedidosService, useValue: pedidos },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  afterEach(() => vi.useRealTimers());

  const pantalla = () => harness.routeNativeElement as HTMLElement;
  // El formato de precios separa «Bs» con un espacio duro
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');

  // HU-17 RF-10: el chip neutro, como en la lista del personal
  it('muestra Entregado con su chip', async () => {
    await abrir(lista([resumen({ idPedido: 15, estado: 'ENTREGADO' })]));

    const chip = pantalla().querySelector('.estado');
    expect(chip?.textContent?.trim()).toBe('Entregado');
    expect(chip?.classList.contains('tono-neutro')).toBe(true);
  });

  // HU-14 RF-1, RF-3
  it('lista los pedidos con su estado, total y enlace', async () => {
    await abrir(
      lista([
        resumen({ idPedido: 14, estado: 'PAGO_A_DEVOLVER', cantidadProductos: 1, total: 85.5 }),
        resumen({ idPedido: 13, estado: 'PAGADO' }),
        resumen({ idPedido: 12, estado: 'CANCELADO' }),
        resumen({ idPedido: 11, estado: 'PAGO_DEVUELTO' }),
      ]),
    );

    const filas = Array.from(pantalla().querySelectorAll<HTMLAnchorElement>('a.fila'));
    expect(filas.map((fila) => fila.getAttribute('href'))).toEqual(['/mis-pedidos/14', '/mis-pedidos/13', '/mis-pedidos/12', '/mis-pedidos/11']);
    expect(filas[0].textContent?.replace(/\s+/g, ' ')).toContain('Pedido N.º 14');
    expect(filas[0].textContent?.replace(/\s+/g, ' ')).toContain('Bs 85,50');
    expect(filas[0].textContent).toContain('1 producto');
    expect(filas[1].textContent).toContain('2 productos');
    expect(texto()).toContain('19/10/2026');
    const estados = Array.from(pantalla().querySelectorAll('.estado')).map((chip) => [
      chip.textContent?.trim(),
      ['tono-aviso', 'tono-exito', 'tono-neutro'].find((tono) => chip.classList.contains(tono)),
    ]);
    expect(estados).toEqual([
      ['Pago a devolver', 'tono-aviso'],
      ['Pagado', 'tono-exito'],
      ['Cancelado', 'tono-neutro'],
      ['Pago devuelto', 'tono-neutro'],
    ]);
  });

  // HU-14 RF-14
  it('dice qué se compró, con la foto del primero', async () => {
    await abrir(
      lista([
        resumen({ idPedido: 3, cantidadProductos: 3, imagen: 'a.png' }),
        resumen({ idPedido: 2 }),
        resumen({ idPedido: 1, cantidadProductos: 1, nombres: ['Pala'] }),
      ]),
    );

    expect(Array.from(pantalla().querySelectorAll('.comprado')).map((cada) => cada.textContent)).toEqual([
      'Martillo, Clavos y 1 más',
      'Martillo y Clavos',
      'Pala',
    ]);
    const fotos = Array.from(pantalla().querySelectorAll('.foto'));
    expect(fotos[0].querySelector('img')?.getAttribute('src')).toBe('/api/productos/7/imagenes/a.png?ancho=400');
    expect(fotos[1].querySelector('img')).toBeNull();
    expect(fotos[1].querySelector('svg')).not.toBeNull();
  });

  // HU-14 RF-2
  it('el pendiente va arriba con el tiempo y Pagar', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    const pendiente = resumen({ idPedido: 15, estado: 'PENDIENTE_PAGO', segundosParaPagar: 1200 });
    await abrir(lista([pendiente, resumen({ idPedido: 14 })], pendiente));

    const ventana = pantalla().querySelector('.ventana')!;
    expect(ventana.textContent?.replace(/\s+/g, ' ')).toContain('Pedido N.º 15');
    expect(ventana.querySelector('[role="timer"]')?.textContent).toBe('20:00');
    expect(ventana.querySelector('a.principal')?.getAttribute('href')).toBe('/mis-pedidos/15');

    vi.advanceTimersByTime(1000);
    await harness.fixture.whenStable();
    expect(ventana.querySelector('[role="timer"]')?.textContent).toBe('19:59');
  });

  // HU-14 RF-4: al llegar a cero, la lista se pide cada 5 segundos hasta que el pedido deja de estar arriba
  it('al llegar a cero el pendiente se pide de nuevo cada 5 segundos', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    const pendiente = resumen({ idPedido: 15, estado: 'PENDIENTE_PAGO', segundosParaPagar: 1 });
    await abrir(lista([pendiente], pendiente));

    vi.advanceTimersByTime(1000);
    await harness.fixture.whenStable();
    expect(pedidos.recurso.reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(pedidos.recurso.reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(pedidos.recurso.reload).toHaveBeenCalledTimes(2);

    pedidos.recurso.value.set(lista([{ ...pendiente, estado: 'VENCIDO' }]));
    await harness.fixture.whenStable();
    vi.advanceTimersByTime(10000);
    expect(pedidos.recurso.reload).toHaveBeenCalledTimes(2);
  });

  // HU-14 RF-5
  it('sin pedidos lleva al catálogo', async () => {
    await abrir(lista([]));

    expect(texto()).toContain('Todavía no tiene pedidos.');
    expect(pantalla().querySelector('a[href="/catalogo"]')).not.toBeNull();
    expect(pantalla().querySelector('.ventana')).toBeNull();
  });

  // HU-14 RF-1, RF-8: la página va en la dirección
  it('cambia de página por la dirección', async () => {
    await abrir(lista([resumen({ idPedido: 2 })], null, 1, 2), '/mis-pedidos?pagina=1');

    expect(pedidos.pagina!()).toBe(1);
    expect(texto()).toContain('Página 2 de 2');
    const [anterior, siguiente] = Array.from(pantalla().querySelectorAll<HTMLButtonElement>('.paginas button'));
    expect(siguiente.getAttribute('aria-disabled')).toBe('true');

    anterior.click();
    // Al cambiar la dirección, el recurso empieza a cargar la página nueva
    pedidos.recurso.isLoading.set(true);
    await harness.fixture.whenStable();
    expect(pedidos.pagina!()).toBe(0);
    // Mientras llega, los botones no se deshabilitan (el foco no se pierde) e ignoran otro toque
    expect(anterior.getAttribute('aria-disabled')).toBe('true');
    anterior.click();
    await harness.fixture.whenStable();
    expect(pedidos.pagina!()).toBe(0);
    pedidos.recurso.value.set(lista([resumen({ idPedido: 12 })], null, 0, 2));
    pedidos.recurso.isLoading.set(false);
    await harness.fixture.whenStable();
    expect(pedidos.pagina!()).toBe(0);

    await harness.navigateByUrl('/mis-pedidos?pagina=abc');
    await harness.fixture.whenStable();
    expect(pedidos.pagina!()).toBe(0);
    // La basura se limpia de la dirección
    expect(TestBed.inject(Router).url).toBe('/mis-pedidos');
  });

  // Caso borde: un error de carga deja reintentar
  it('un error de carga deja reintentar', async () => {
    await abrir(undefined);
    pedidos.recurso.error.set({ status: 0, detail: '', codigo: 'SIN_CONEXION' });
    await harness.fixture.whenStable();

    expect(texto()).toContain('No pudimos conectar con el servidor.');
    (Array.from(pantalla().querySelectorAll('button')).find((boton) => boton.textContent?.trim() === 'Reintentar') as HTMLButtonElement).click();
    expect(pedidos.recurso.reload).toHaveBeenCalled();
  });

  // Revisión de HU-14 (/code-review): llega en cero (la hora pasó y espera la consulta del cobro): lo dice
  it('un pendiente que llega sin tiempo avisa que se revisa el pago', async () => {
    const pendiente = resumen({ idPedido: 15, estado: 'PENDIENTE_PAGO', segundosParaPagar: 0 });
    await abrir(lista([pendiente], pendiente));

    expect(texto()).toContain('Estamos revisando si llegó su pago');
  });

  // Revisión de HU-14 (/code-review): mientras carga otra página queda la anterior, sin parpadeo
  it('mientras carga otra página sigue mostrando la anterior', async () => {
    await abrir(lista([resumen({ idPedido: 14 })]));

    pedidos.recurso.isLoading.set(true);
    pedidos.recurso.value.set(undefined);
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('a.fila')).not.toBeNull();
    expect(texto()).not.toContain('Cargando sus pedidos');
  });

  // Revisión de HU-14 (/code-review): la dirección muestra la página que el servidor acomodó
  it('si la página pedida no existe, la dirección muestra la que se ve', async () => {
    await abrir(lista([resumen({ idPedido: 2 })], null, 1, 2), '/mis-pedidos?pagina=50');
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/mis-pedidos?pagina=1');
  });

  // HU-23 RF-17: una compra en el mostrador dice «En tienda»
  it('ventaEnTiendaSinDatosDeRetiro', async () => {
    await abrir(lista([resumen({ idPedido: 31, estado: 'ENTREGADO', canal: 'TIENDA' }), resumen({ idPedido: 12 })]));

    const filas = Array.from(pantalla().querySelectorAll<HTMLAnchorElement>('a.fila'));
    expect(filas[0].textContent).toContain('En tienda');
    expect(filas[1].textContent).not.toContain('En tienda');
  });

  // HU-31 RF-7, RF-8, RF-10, RF-15
  it('distingue los envíos y cómo salieron', async () => {
    await abrir(
      lista([
        resumen({ idPedido: 1, estado: 'LISTO', envio: 'DELIVERY' }),
        resumen({ idPedido: 2, estado: 'ENTREGADO', envio: 'DELIVERY', enviado: true }),
        resumen({ idPedido: 3, estado: 'ENTREGADO', envio: 'TRUFI', enviado: true }),
        // Pasó a retirarlo antes de que saliera
        resumen({ idPedido: 4, estado: 'ENTREGADO', envio: 'TRUFI' }),
        resumen({ idPedido: 5, estado: 'LISTO' }),
      ]),
    );

    const filas = Array.from(pantalla().querySelectorAll('a.fila'));
    expect(filas.map((cada) => cada.querySelector('.estado')?.textContent?.trim())).toEqual([
      'Listo para enviar',
      'Entregado al delivery',
      'Enviado por trufi',
      'Entregado',
      'Listo para retirar',
    ]);
    expect(filas[0].querySelector('.detalle')?.textContent).toContain('Envío con delivery');
    // El que se retiró se lee como un retiro (RF-15)
    expect(filas[3].querySelector('.detalle')?.textContent).not.toContain('Envío');
    expect(filas[4].querySelector('.detalle')?.textContent).not.toContain('Envío');
  });
});
