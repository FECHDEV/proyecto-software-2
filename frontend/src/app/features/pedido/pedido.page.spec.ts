import { HttpErrorResponse } from '@angular/common/http';
import { Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { CarritoService } from '../../core/api/carrito.service';
import { PedidosService } from '../../core/api/pedidos.service';
import { TiendaService } from '../../core/api/tienda.service';
import { DatosDeTienda } from '../../core/modelos/datos-tienda';
import { Cancelacion, Pedido } from '../../core/modelos/pedido';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { PedidoPage } from './pedido.page';

// Como responde GET /api/pedidos/12 (PedidoIntegracionTest)
const PENDIENTE: Pedido = {
  idPedido: 12,
  estado: 'PENDIENTE_PAGO',
  lineas: [
    { idProducto: 7, nombre: 'Martillo', unidad: 'UNIDAD', precio: 85.5, precioNormal: null, descuento: null, descontado: null, cantidad: 2, subtotal: 171 },
    { idProducto: 9, nombre: 'Cable', unidad: 'METRO', precio: 12, precioNormal: null, descuento: null, descontado: null, cantidad: 3.5, subtotal: 42 },
  ],
  total: 213,
  nombreRetira: 'Luis Rojas',
  telefonoRetira: '71234567',
  nota: 'Retira mi hermano',
  confirmado: '2026-10-19T10:00:00',
  vence: '2026-10-19T10:30:00',
  segundosParaPagar: 1795,
  pagado: null,
  cobro: null,
  retiro: { direccion: 'Av. Principal 123, Montero', horario: null },
  entregado: null,
  canal: 'EN_LINEA',
  devolucion: null,
  devoluciones: [],
  listo: null,
  codigoRetiro: null,
  envio: null,
};

// Con el QR generado (HU-13), como lo devuelve el simulador
const CON_COBRO: Pedido = {
  ...PENDIENTE,
  cobro: { codigoQr: 'SIMULADOR|SIM-1|213.00', urlPasarela: null, simulador: false },
};

class PedidosFalso {
  id: Signal<number | null> | null = null;
  readonly recurso = {
    value: signal<Pedido | undefined>(undefined),
    error: signal<unknown>(undefined),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
  readonly cancelar = vi.fn(
    (_id: number): Promise<Cancelacion> =>
      Promise.resolve({ pedido: { ...PENDIENTE, estado: 'CANCELADO', segundosParaPagar: 0 }, lineasQueNoVolvieron: 0 }),
  );
  readonly pagar = vi.fn((_id: number): Promise<Pedido> => Promise.resolve(CON_COBRO));
  readonly consultarPago = vi.fn((_id: number): Promise<Pedido> => Promise.resolve(CON_COBRO));
  readonly simular = vi.fn((_id: number, _resultado: string): Promise<void> => Promise.resolve());
  pedido(id: Signal<number | null>) {
    this.id = id;
    return this.recurso;
  }
}

// HU-12: la página del pedido del Cliente
describe('PedidoPage', () => {
  let harness: RouterTestingHarness;
  let pedidos: PedidosFalso;
  const tienda = recurso<DatosDeTienda>();
  let carrito: { carrito: { reload: ReturnType<typeof vi.fn> }; volverAComprar: ReturnType<typeof vi.fn> };

  async function abrir(url = '/mis-pedidos/12', configurar: (falso: PedidosFalso) => void = () => {}): Promise<void> {
    TestBed.resetTestingModule();
    pedidos = new PedidosFalso();
    carrito = {
      carrito: { reload: vi.fn(() => true) },
      volverAComprar: vi.fn(() => Promise.resolve({ carrito: {}, agregados: 2, avisos: [] })),
    };
    pedidos.recurso.value.set(PENDIENTE);
    configurar(pedidos);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mis-pedidos/:id', component: PedidoPage },
          { path: 'mis-pedidos', children: [] },
          { path: 'carrito', children: [] },
        ]),
        { provide: PedidosService, useValue: pedidos },
        { provide: CarritoService, useValue: carrito },
        { provide: TiendaService, useValue: { datos: tienda } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  afterEach(() => vi.useRealTimers());

  function pantalla(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  // El formato de precios separa «Bs» con un espacio duro
  function texto(): string {
    return (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  }

  function botonCancelar(): HTMLButtonElement | undefined {
    return Array.from(pantalla().querySelectorAll<HTMLButtonElement>('button')).find(
      (cada) => cada.textContent?.trim() === 'Cancelar pedido' && cada.closest('dialog') === null,
    );
  }

  const dialogo = () => pantalla().querySelector('dialog')!;

  async function cancelarConfirmando(): Promise<void> {
    botonCancelar()!.click();
    await harness.fixture.whenStable();
    (dialogo().querySelector('button.principal') as HTMLButtonElement).click();
    // La respuesta del diálogo y la del servicio son dos promesas seguidas
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
    // El foco llega después de dibujar el resultado
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
  }

  // HU-12 RF-8, RF-17
  it('muestra el pedido y el tiempo para pagar', async () => {
    await abrir();

    expect(pedidos.id!()).toBe(12);
    expect(texto()).toContain('Pedido N.º 12');
    expect(texto()).toContain('Pendiente de pago');
    expect(texto()).toContain('29:55');
    expect(texto()).toContain('10:30');
    expect(texto()).toContain('Martillo');
    expect(texto()).toContain('3,5 × Bs 12,00 / metro');
    expect(texto()).toContain('Bs 213,00');
    expect(texto()).toContain('Luis Rojas');
    expect(texto()).toContain('71234567');
    expect(texto()).toContain('Retira mi hermano');
    expect(texto()).toContain('Av. Principal 123, Montero');
    expect(texto()).not.toContain('Horario');
    // El contador no se anuncia cada segundo
    expect(pantalla().querySelector('[role="timer"]')?.getAttribute('aria-live')).toBe('off');
  });

  // HU-12 RF-9
  it('cancelar pide confirmación y deja el pedido cancelado', async () => {
    await abrir();

    botonCancelar()!.click();
    await harness.fixture.whenStable();
    expect(dialogo().hasAttribute('open')).toBe(true);
    (dialogo().querySelector('button.secundario') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(pedidos.cancelar).not.toHaveBeenCalled();

    await cancelarConfirmando();

    expect(pedidos.cancelar).toHaveBeenCalledWith(12);
    expect(texto()).toContain('Cancelado');
    expect(texto()).toContain('Los productos volvieron a su carrito.');
    expect(pantalla().querySelector('a[href="/mis-pedidos"]')).not.toBeNull();
    expect(botonCancelar()).toBeUndefined();
    // Revisión de HU-12 (interfaz): el botón ya no está; el foco va al resultado
    expect(document.activeElement).toBe(pantalla().querySelector('.cerrado'));
  });

  // HU-12 RF-16
  it('avisa cuántas líneas no volvieron al carrito', async () => {
    await abrir();
    pedidos.cancelar.mockResolvedValueOnce({
      pedido: { ...PENDIENTE, estado: 'CANCELADO', segundosParaPagar: 0 },
      lineasQueNoVolvieron: 1,
    });

    await cancelarConfirmando();

    expect(texto()).toContain('Los demás productos volvieron a su carrito.');
    expect(texto()).toContain('1 producto no volvió porque su carrito ya tiene 50.');

    // Revisión de HU-12 (/code-review): otro pedido en la misma pantalla no hereda el aviso
    pedidos.recurso.value.set({ ...PENDIENTE, idPedido: 5, estado: 'VENCIDO', segundosParaPagar: 0 });
    await harness.navigateByUrl('/mis-pedidos/5');
    await harness.fixture.whenStable();
    expect(texto()).toContain('Pedido N.º 5');
    expect(texto()).not.toContain('no volvió');
    expect(texto()).toContain('Los productos volvieron a su carrito.');
  });

  // Revisión de HU-12 (/code-review): si no volvió ninguno, no dice «los demás»
  it('si no volvió ningún producto, no dice que volvieron', async () => {
    await abrir();
    pedidos.cancelar.mockResolvedValueOnce({
      pedido: { ...PENDIENTE, estado: 'CANCELADO', segundosParaPagar: 0 },
      lineasQueNoVolvieron: 2,
    });

    await cancelarConfirmando();

    expect(texto()).not.toContain('volvieron a su carrito');
    expect(texto()).toContain('2 productos no volvieron porque su carrito ya tiene 50.');
  });

  // Revisión de HU-12 (/code-review): la respuesta de una cancelación vieja no pisa otro pedido
  it('si ya se abrió otro pedido, la respuesta de la cancelación no lo pisa', async () => {
    await abrir();
    let responder!: (cancelacion: Cancelacion) => void;
    pedidos.cancelar.mockReturnValueOnce(new Promise((listo) => (responder = listo)));
    botonCancelar()!.click();
    await harness.fixture.whenStable();
    (dialogo().querySelector('button.principal') as HTMLButtonElement).click();
    await harness.fixture.whenStable();

    pedidos.recurso.value.set({ ...PENDIENTE, idPedido: 5 });
    await harness.navigateByUrl('/mis-pedidos/5');
    responder({ pedido: { ...PENDIENTE, estado: 'CANCELADO', segundosParaPagar: 0 }, lineasQueNoVolvieron: 1 });
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();

    expect(texto()).toContain('Pedido N.º 5');
    expect(texto()).toContain('Pendiente de pago');
    expect(texto()).not.toContain('no volvió');
  });

  // HU-12 RF-12: se canceló o venció en otra pestaña
  it('si ya no está pendiente al cancelar, lo dice y pide el pedido de nuevo', async () => {
    await abrir();
    pedidos.cancelar.mockRejectedValueOnce({ status: 409, detail: '', codigo: 'PEDIDO_NO_PENDIENTE' });

    await cancelarConfirmando();

    expect(texto()).toContain('Este pedido ya no espera el pago.');
    expect(pedidos.recurso.reload).toHaveBeenCalled();
    expect(document.activeElement).toBe(pantalla().querySelector('.aviso'));
  });

  // HU-12 RF-10
  it('al llegar a cero pide el pedido otra vez', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...PENDIENTE, segundosParaPagar: 2 }));
    expect(texto()).toContain('00:02');

    vi.advanceTimersByTime(1000);
    await harness.fixture.whenStable();
    expect(texto()).toContain('00:01');
    expect(pedidos.recurso.reload).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    await harness.fixture.whenStable();
    expect(pedidos.recurso.reload).toHaveBeenCalledTimes(1);
    // Si todavía responde «Pendiente», reintenta una vez por segundo, no en cada vuelta
    vi.advanceTimersByTime(500);
    await harness.fixture.whenStable();
    expect(pedidos.recurso.reload).toHaveBeenCalledTimes(1);
  });

  // HU-12 RF-10, RF-12
  it('un pedido que no está pendiente no ofrece cancelar ni cuenta el tiempo', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...PENDIENTE, estado: 'VENCIDO', segundosParaPagar: 0 }),
    );

    expect(texto()).toContain('Vencido');
    expect(texto()).toContain('Los productos volvieron a su carrito.');
    expect(pantalla().querySelector('[role="timer"]')).toBeNull();
    expect(botonCancelar()).toBeUndefined();
  });

  // HU-12 RF-13
  it('el pedido de otro o que no existe dice que no se encontró', async () => {
    await abrir('/mis-pedidos/99', (falso) => {
      falso.recurso.value.set(undefined);
      falso.recurso.error.set(new HttpErrorResponse({ status: 404, error: { status: 404, detail: '', codigo: 'PEDIDO_NO_ENCONTRADO' } }));
    });

    expect(texto()).toContain('No encontramos ese pedido.');
    // Revisión de HU-12 (interfaz): con un camino para seguir
    expect(pantalla().querySelector('a[href="/mis-pedidos"]')).not.toBeNull();
  });

  // HU-12 RF-13 (caso límite: datos basura)
  it('una dirección que no es la de un pedido no consulta la API', async () => {
    await abrir('/mis-pedidos/abc', (falso) => falso.recurso.value.set(undefined));

    expect(pedidos.id!()).toBeNull();
    expect(texto()).toContain('No encontramos ese pedido.');
  });
  // --- HU-13: pagar el pedido ---

  function boton(etiqueta: string): HTMLButtonElement | undefined {
    return Array.from(pantalla().querySelectorAll<HTMLButtonElement>('button')).find(
      (cada) => cada.textContent?.trim() === etiqueta && cada.closest('dialog') === null,
    );
  }

  async function tocar(etiqueta: string): Promise<void> {
    boton(etiqueta)!.click();
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
  }

  const qr = () => pantalla().querySelector('app-codigo-qr svg');

  // HU-13 RF-1
  it('pendiente sin cobro ofrece Pagar con QR y al tocarlo muestra el QR y el enlace', async () => {
    await abrir();
    expect(qr()).toBeNull();
    pedidos.pagar.mockResolvedValueOnce({
      ...CON_COBRO,
      cobro: { codigoQr: 'QR-REAL', urlPasarela: 'https://pagos.test/abc', simulador: false },
    });

    await tocar('Pagar con QR');

    expect(pedidos.pagar).toHaveBeenCalledWith(12);
    expect(qr()?.getAttribute('aria-label')).toBe('Código QR para pagar el pedido N.º 12');
    const enlace = pantalla().querySelector<HTMLAnchorElement>('a[target="_blank"]');
    expect(enlace?.getAttribute('href')).toBe('https://pagos.test/abc');
    expect(enlace?.getAttribute('rel')).toContain('noopener');
    expect(boton('Pagar con QR')).toBeUndefined();
    expect(boton('Simular pago')).toBeUndefined();
  });

  // 07/11/2026: el QR se baja como imagen para pagarlo desde la galería, en la app del banco
  it('Descargar QR baja la imagen con el número del pedido', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(CON_COBRO));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: () => {},
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((listo) => listo(new Blob(['png'])));
    URL.createObjectURL = vi.fn(() => 'blob:qr');
    URL.revokeObjectURL = vi.fn();
    const bajados: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      bajados.push(this.download);
    });

    await tocar('Descargar QR');

    expect(bajados).toEqual(['pedido-12-qr.png']);
    vi.restoreAllMocks();
  });

  // HU-13 RF-3
  it('si el cobro no se puede generar avisa y deja reintentar', async () => {
    await abrir();
    pedidos.pagar.mockRejectedValueOnce({ status: 503, detail: '', codigo: 'COBRO_NO_DISPONIBLE' });

    await tocar('Pagar con QR');

    expect(texto()).toContain('No pudimos generar el cobro.');
    expect(boton('Pagar con QR')).toBeDefined();
    await tocar('Pagar con QR');
    expect(pedidos.pagar).toHaveBeenCalledTimes(2);
    expect(qr()).not.toBeNull();
  });

  // HU-13 RF-4, RF-5
  it('con el QR consulta cada 5 segundos y deja de consultar al pagar', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(CON_COBRO));

    vi.advanceTimersByTime(4999);
    expect(pedidos.consultarPago).not.toHaveBeenCalled();
    const pagado: Pedido = { ...PENDIENTE, estado: 'PAGADO', segundosParaPagar: 0, pagado: '2026-10-19T10:12:30' };
    pedidos.consultarPago.mockResolvedValueOnce(pagado);
    vi.advanceTimersByTime(1);
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();

    expect(pedidos.consultarPago).toHaveBeenCalledWith(12);
    expect(texto()).toContain('Pagado');
    vi.advanceTimersByTime(20000);
    expect(pedidos.consultarPago).toHaveBeenCalledTimes(1);
  });

  // HU-13 RF-4
  it('Ya pagué consulta en el acto y no dos veces', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(CON_COBRO));
    let responder!: (pedido: Pedido) => void;
    pedidos.consultarPago.mockReturnValueOnce(new Promise((listo) => (responder = listo)));

    boton('Ya pagué')!.click();
    boton('Ya pagué')!.click();
    await harness.fixture.whenStable();
    expect(pedidos.consultarPago).toHaveBeenCalledTimes(1);
    expect(boton('Ya pagué')?.getAttribute('aria-disabled')).toBe('true');

    responder(CON_COBRO);
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
    expect(texto()).toContain('Todavía no recibimos el pago');
  });

  // HU-13 RF-4 (revisión total): tocado durante la consulta automática, no se pierde: esa consulta responde
  it('Ya pagué durante la consulta automática dice el resultado', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(CON_COBRO));
    let responder!: (pedido: Pedido) => void;
    pedidos.consultarPago.mockReturnValueOnce(new Promise((listo) => (responder = listo)));
    vi.advanceTimersByTime(5000);
    await harness.fixture.whenStable();
    expect(boton('Ya pagué')?.getAttribute('aria-disabled')).toBeNull();

    boton('Ya pagué')!.click();
    await harness.fixture.whenStable();
    expect(pedidos.consultarPago).toHaveBeenCalledTimes(1);
    expect(boton('Ya pagué')?.getAttribute('aria-disabled')).toBe('true');

    // La automática salió antes del toque: al terminar, pregunta otra vez y esa responde al Cliente
    pedidos.consultarPago.mockResolvedValueOnce(CON_COBRO);
    responder(CON_COBRO);
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
    expect(pedidos.consultarPago).toHaveBeenCalledTimes(2);
    expect(texto()).toContain('Todavía no recibimos el pago');
  });

  // HU-13 RF-5, RF-15
  it('pagado muestra la fecha y dónde retirar, sin contador', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...PENDIENTE, estado: 'PAGADO', segundosParaPagar: 0, pagado: '2026-10-19T10:12:30' }),
    );

    expect(texto()).toContain('Pagado');
    expect(texto()).toContain('Recibimos su pago el 19/10/2026 a las 10:12.');
    expect(texto()).toContain('Se retira en la tienda.');
    expect(texto()).toContain('Av. Principal 123, Montero');
    expect(pantalla().querySelector('[role="timer"]')).toBeNull();
    expect(botonCancelar()).toBeUndefined();
    expect(boton('Pagar con QR')).toBeUndefined();
    expect(texto()).not.toContain('volvieron a su carrito');
  });

  // HU-28 RF-2, RF-18: el código de a tres, y desde cuándo está listo
  it('pagado o listo muestra el código de retiro', async () => {
    const pagado = { ...PENDIENTE, segundosParaPagar: 0, pagado: '2026-10-19T10:12:30', codigoRetiro: '048213' };
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...pagado, estado: 'PAGADO' }));
    expect(texto()).toContain('048 213');
    expect(texto()).toContain('Se retira en la tienda con su código.');

    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...pagado, estado: 'LISTO', listo: '2026-10-19T12:30:00' }),
    );
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Listo para retirar');
    expect(texto()).toContain('Su pedido está listo para retirar desde el 19/10/2026 a las 12:30.');
    expect(texto()).toContain('048 213');
    expect(verComprobante()).toBeDefined();
  });

  // HU-28 RF-2
  it('retirado ya no muestra el código', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...PENDIENTE, segundosParaPagar: 0, estado: 'ENTREGADO', entregado: '2026-10-19T16:00:00' }),
    );

    expect(texto()).not.toContain('código de retiro');
  });

  const DELIVERY = { tipo: 'DELIVERY', destino: 'Calle Sucre 45', transporte: null, telefono: null, lugar: null } as const;

  // HU-31 RF-2, RF-7, RF-8, RF-15: a dónde va, quién paga la carrera y el código solo por si pasa por la tienda
  it('un envío que no salió dice a dónde va y deja retirarlo', async () => {
    const pagado = { ...PENDIENTE, segundosParaPagar: 0, pagado: '2026-10-19T10:12:30', codigoRetiro: '048213', envio: DELIVERY };
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...pagado, estado: 'PAGADO' }));
    expect(texto()).toContain('Le avisaremos por correo cuando salga.');
    expect(texto()).toContain('Envío con delivery');
    expect(texto()).toContain('Calle Sucre 45');
    expect(texto()).toContain('Usted le paga la carrera al delivery');
    expect(texto()).toContain('Venga antes de que salga y diga su código: 048 213.');
    expect(texto()).not.toContain('Se retira en la tienda');
    expect(pantalla().querySelector('.reloj')).toBeNull();

    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...pagado, estado: 'LISTO', listo: '2026-10-19T12:30:00' }),
    );
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Listo para enviar');
    expect(texto()).toContain('Su pedido está listo para enviar desde el 19/10/2026 a las 12:30.');
  });

  // HU-31 RF-10, RF-12
  it('un envío que salió dice quién lo lleva, con su teléfono para llamar', async () => {
    const entregado = { ...PENDIENTE, segundosParaPagar: 0, estado: 'ENTREGADO', entregado: '2026-10-19T16:00:00' } as const;
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...entregado, envio: { ...DELIVERY, transporte: 'Luis Rojas', telefono: '71234567' } }),
    );
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado al delivery');
    expect(texto()).toContain('Se lo entregamos al delivery el 19/10/2026 a las 16:00.');
    expect(texto()).toContain('Luis Rojas');
    expect(pantalla().querySelector('a[href="tel:71234567"]')).not.toBeNull();
    expect(texto()).not.toContain('Venga antes de que salga');
    // La dirección de la tienda ya no viene al caso
    expect(texto()).not.toContain('Av. Principal 123');

    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({
        ...entregado,
        envio: { tipo: 'TRUFI', destino: 'Yapacaní', transporte: 'Trans Norte', telefono: null, lugar: 'Frente a la plaza' },
      }),
    );
    expect(texto()).toContain('Lo enviamos por trufi el 19/10/2026 a las 16:00.');
    expect(texto()).toContain('Trans Norte');
    expect(texto()).toContain('Frente a la plaza');
    expect(texto()).toContain('El envío lo paga la tienda.');
    expect(pantalla().querySelector('a[href^="tel:"]')).toBeNull();
  });

  // HU-31 RF-2, RF-15 (revisión de código)
  it('un envío que se retiró o venció no promete la carrera', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...PENDIENTE, estado: 'ENTREGADO', entregado: '2026-10-19T16:00:00', envio: DELIVERY }),
    );
    expect(texto()).toContain('Lo retiraron el');
    expect(texto()).toContain('Se retira en la tienda');
    expect(texto()).not.toContain('Calle Sucre 45');

    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...PENDIENTE, estado: 'VENCIDO', envio: DELIVERY }));
    expect(texto()).toContain('Calle Sucre 45');
    expect(texto()).not.toContain('le paga la carrera');
  });

  // HU-29 RF-1
  it('ofrece Volver a comprar solo en una compra hecha', async () => {
    const compras = ['PAGADO', 'LISTO', 'ENTREGADO', 'DEVUELTO'];
    for (const estado of [...compras, 'PENDIENTE_PAGO', 'VENCIDO', 'CANCELADO', 'PAGO_A_DEVOLVER', 'PAGO_DEVUELTO', 'ANULADO']) {
      await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...PENDIENTE, estado: estado as Pedido['estado'] }));
      expect(boton('Volver a comprar') !== undefined, estado).toBe(compras.includes(estado));
    }
  });

  // HU-35 RF-5
  it('ofrece opinar de cada producto solo en un pedido recibido', async () => {
    for (const estado of ['PENDIENTE_PAGO', 'PAGADO', 'LISTO', 'ENTREGADO', 'DEVUELTO', 'ANULADO']) {
      await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...PENDIENTE, estado: estado as Pedido['estado'] }));
      const enlaces = Array.from(document.querySelectorAll('a.opinar')).map((cada) => cada.getAttribute('href'));
      expect(enlaces, estado).toEqual(
        ['ENTREGADO', 'DEVUELTO'].includes(estado) ? PENDIENTE.lineas.map((cada) => `/opinar/${cada.idProducto}`) : [],
      );
    }
  });

  const ENTREGADO: Pedido = { ...PENDIENTE, segundosParaPagar: 0, estado: 'ENTREGADO', entregado: '2026-10-19T16:00:00' };

  // HU-29 RF-2, RF-6: el resultado toma el lugar del botón y recibe el foco
  it('volver a comprar dice cuántos agregó y nombra lo que no entró', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(ENTREGADO));
    carrito.volverAComprar.mockResolvedValueOnce({
      carrito: {},
      agregados: 1,
      avisos: [
        { nombre: 'Cable', motivo: 'AGOTADO' },
        { nombre: 'Martillo', motivo: 'TOPE' },
      ],
    });

    await tocar('Volver a comprar');

    expect(carrito.volverAComprar).toHaveBeenCalledExactlyOnceWith(12);
    expect(texto()).toContain('Se agregó 1 producto a su carrito.');
    expect(texto()).toContain('Cable: está agotado.');
    expect(texto()).toContain('Martillo: quedó en 999, el máximo por producto.');
    expect(boton('Volver a comprar')).toBeUndefined();
    const resultado = pantalla().querySelector('.recompra');
    expect(resultado?.querySelector('a')?.getAttribute('href')).toBe('/carrito');
    expect(document.activeElement).toBe(resultado);
  });

  // HU-29 RF-7
  it('si no se agregó nada, lo dice', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(ENTREGADO));
    carrito.volverAComprar.mockResolvedValueOnce({
      carrito: {},
      agregados: 0,
      avisos: [{ nombre: 'Cable', motivo: 'CAMBIO_DE_UNIDAD' }],
    });

    await tocar('Volver a comprar');

    expect(texto()).toContain('No se agregó ningún producto a su carrito.');
    expect(texto()).toContain('Cable: ahora se vende por otra unidad.');
  });

  // HU-29 (casos límite): dos toques no suman dos veces, y un rechazo deja el botón
  it('un segundo toque no repite, y el error se muestra', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(ENTREGADO));
    let rechazar: (error: unknown) => void = () => {};
    carrito.volverAComprar.mockImplementationOnce(() => new Promise((_, no) => (rechazar = no)));

    await tocar('Volver a comprar');
    await tocar('Agregando…');
    expect(carrito.volverAComprar).toHaveBeenCalledTimes(1);

    rechazar({ status: 404, codigo: 'PEDIDO_NO_ENCONTRADO', detail: '' });
    await harness.fixture.whenStable();
    expect(pantalla().querySelector('.aviso')?.textContent).toContain('No encontramos ese pedido');
    expect(boton('Volver a comprar')).toBeDefined();
  });

  // HU-29: la respuesta que llega cuando ya se mira otro pedido no es de esta pantalla
  it('la respuesta de otro pedido no se muestra', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(ENTREGADO));
    let responder: (recompra: unknown) => void = () => {};
    carrito.volverAComprar.mockImplementationOnce(() => new Promise((si) => (responder = si)));
    await tocar('Volver a comprar');

    pedidos.recurso.value.set({ ...ENTREGADO, idPedido: 13 });
    await harness.navigateByUrl('/mis-pedidos/13');
    responder({ carrito: {}, agregados: 2, avisos: [] });
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('.recompra')).toBeNull();
    expect(boton('Volver a comprar')).toBeDefined();
  });

  // HU-13 RF-6
  it('tras un error vuelve a ofrecer Pagar con QR', async () => {
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(CON_COBRO));
    pedidos.consultarPago.mockResolvedValueOnce(PENDIENTE);

    await tocar('Ya pagué');

    expect(texto()).toContain('El pago no se pudo completar. Genere otro QR');
    expect(qr()).toBeNull();
    expect(boton('Pagar con QR')).toBeDefined();
  });

  // HU-13 RF-7: con un QR, al llegar a cero no pide el pedido: la consulta de cada 5 segundos pregunta si se pagó,
  // y el servidor lo vence si no. Una sola consulta por vuelta (revisión de HU-13, /code-review)
  it('al llegar a cero con cobro consulta antes de pedirlo', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...CON_COBRO, segundosParaPagar: 1 }));

    vi.advanceTimersByTime(1000);
    await harness.fixture.whenStable();
    expect(pedidos.recurso.reload).not.toHaveBeenCalled();

    pedidos.consultarPago.mockResolvedValueOnce({ ...PENDIENTE, estado: 'VENCIDO', segundosParaPagar: 0 });
    vi.advanceTimersByTime(4000);
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();

    expect(pedidos.consultarPago).toHaveBeenCalledTimes(1);
    expect(texto()).toContain('Vencido');
    expect(pedidos.recurso.reload).not.toHaveBeenCalled();
  });

  // HU-13 RF-12
  it('con el simulador muestra los dos botones; sin él, no', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...CON_COBRO, cobro: { ...CON_COBRO.cobro!, simulador: true } }),
    );
    expect(texto()).toContain('Herramienta de pruebas');
    // El sistema de pago todavía no lo dio por pagado: el QR sigue
    pedidos.consultarPago.mockResolvedValueOnce({ ...CON_COBRO, cobro: { ...CON_COBRO.cobro!, simulador: true } });

    await tocar('Simular pago');

    expect(pedidos.simular).toHaveBeenCalledWith(12, 'PAGADO');
    expect(pedidos.consultarPago).toHaveBeenCalledWith(12);
    expect(boton('Simular error')).toBeDefined();

    pedidos.recurso.value.set(CON_COBRO);
    await harness.fixture.whenStable();
    expect(boton('Simular pago')).toBeUndefined();
    expect(texto()).not.toContain('Herramienta de pruebas');
  });

  // HU-17 RF-10
  it('muestra Entregado con su fecha', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({
        ...PENDIENTE,
        estado: 'ENTREGADO',
        segundosParaPagar: 0,
        pagado: '2026-10-19T10:12:30',
        entregado: '2026-10-19T16:40:00',
      }),
    );

    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado');
    expect(texto()).toContain('Lo retiraron el 19/10/2026 a las 16:40.');
    expect(texto()).not.toContain('Ya puede retirar su pedido');
    expect(texto()).not.toContain('volvieron a su carrito');
    expect(pantalla().querySelector('[role="timer"]')).toBeNull();
    expect(botonCancelar()).toBeUndefined();
  });

  // HU-13 RF-15
  it('pago a devolver explica que la tienda devuelve el dinero', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({
        ...PENDIENTE,
        estado: 'PAGO_A_DEVOLVER',
        segundosParaPagar: 0,
        pagado: '2026-10-19T11:00:00',
      }),
    );

    expect(texto()).toContain('Pago a devolver');
    expect(texto()).toContain('La tienda le devolverá el dinero.');
    expect(texto()).not.toContain('volvieron a su carrito');
    expect(botonCancelar()).toBeUndefined();
  });

  // HU-25 RF-9
  it('muestra los productos devueltos y, con todo devuelto, no dice que lo canceló', async () => {
    // HU-26 RF-12
    const devoluciones: Pedido['devoluciones'] = [
      {
        fecha: '2026-10-21T16:40:00',
        medio: 'TRANSFERENCIA',
        comprobante: '778812',
        total: 85.5,
        lineas: [{ idProducto: 7, nombre: 'Martillo', unidad: 'UNIDAD', cantidad: 1, importe: 85.5 }],
      },
    ];
    for (const estado of ['ENTREGADO', 'DEVUELTO'] as const) {
      await abrir('/mis-pedidos/12', (falso) =>
        falso.recurso.value.set({ ...PENDIENTE, estado, segundosParaPagar: 0, cobro: null, devoluciones }),
      );
      const seccion = (pantalla().querySelector('.devoluciones')?.textContent ?? '').replace(/\s+/g, ' ');
      expect(seccion).toContain('1 unidad de Martillo');
      expect(seccion).toContain('La tienda le devolvió Bs 85,50 por transferencia el 21/10/2026.');
      expect(seccion).toContain('778812');
      expect(pantalla().textContent).not.toContain('Canceló el pedido');
    }
    expect(pantalla().textContent).toContain('Devolvió todos los productos de este pedido.');
  });

  it('pago devuelto dice cuánto, cuándo, cómo y el comprobante', async () => {
    const devuelto: Pedido = {
      ...PENDIENTE,
      estado: 'PAGO_DEVUELTO',
      segundosParaPagar: 0,
      pagado: '2026-10-19T11:00:00',
      devolucion: { fecha: '2026-10-21T16:40:00', medio: 'TRANSFERENCIA', comprobante: '778812' },
    };
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(devuelto));

    expect(texto()).toContain('Pago devuelto');
    expect(texto()).toMatch(/La tienda le devolvió Bs [\d.,]+ por transferencia el 21\/10\/2026\. Comprobante N\.º 778812\./);
    expect(texto()).not.toContain('le devolverá');
    expect(texto()).not.toContain('volvieron a su carrito');

    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...devuelto, devolucion: { fecha: '2026-10-21T16:40:00', medio: 'EFECTIVO', comprobante: null } }),
    );
    expect(texto()).toContain('en efectivo el 21/10/2026.');
    expect(texto()).not.toContain('Comprobante N.º');
  });

  // HU-13 (caso borde): la respuesta tardía de otro pedido no se muestra
  it('una respuesta de otro pedido no se muestra', async () => {
    await abrir();
    let responder!: (pedido: Pedido) => void;
    pedidos.pagar.mockReturnValueOnce(new Promise((listo) => (responder = listo)));
    boton('Pagar con QR')!.click();
    await harness.fixture.whenStable();

    pedidos.recurso.value.set({ ...PENDIENTE, idPedido: 5 });
    await harness.navigateByUrl('/mis-pedidos/5');
    responder(CON_COBRO);
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();

    expect(texto()).toContain('Pedido N.º 5');
    expect(qr()).toBeNull();
  });

  // Revisión de HU-13 (interfaz): el total a la vista junto al pago, y el foco no se pierde al generar el QR
  it('muestra el total a pagar y al generar el QR el foco pasa a Ya pagué', async () => {
    await abrir();
    expect(pantalla().querySelector('.monto')?.textContent?.replace(/\s+/g, ' ')).toContain('Bs 213,00');
    const pagar = boton('Pagar con QR')!;
    pagar.focus();

    pagar.click();
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();

    expect(document.activeElement).toBe(boton('Ya pagué'));
  });

  // Revisión de HU-13 (interfaz): un doble toque no manda dos simulaciones
  it('Simular pago no se manda dos veces', async () => {
    await abrir('/mis-pedidos/12', (falso) =>
      falso.recurso.value.set({ ...CON_COBRO, cobro: { ...CON_COBRO.cobro!, simulador: true } }),
    );
    let responder!: () => void;
    pedidos.simular.mockReturnValueOnce(new Promise<void>((listo) => (responder = listo)));

    boton('Simular pago')!.click();
    boton('Simular pago')!.click();
    await harness.fixture.whenStable();

    expect(pedidos.simular).toHaveBeenCalledTimes(1);
    expect(boton('Simular pago')?.getAttribute('aria-disabled')).toBe('true');
    responder();
  });

  // Revisión de HU-13 (/code-review ronda 2): por el camino que sea, al dejar de esperar el pago el encabezado se
  // pone al día; mientras espera, no
  it('al dejar de esperar el pago recarga el carrito', async () => {
    await abrir();
    pedidos.recurso.value.set(CON_COBRO);
    await harness.fixture.whenStable();
    expect(carrito.carrito.reload).not.toHaveBeenCalled();

    pedidos.recurso.value.set({ ...PENDIENTE, estado: 'VENCIDO', segundosParaPagar: 0 });
    await harness.fixture.whenStable();

    expect(carrito.carrito.reload).toHaveBeenCalledTimes(1);
  });

  // HU-14 RF-6
  it('enlaza a la lista de pedidos', async () => {
    await abrir();

    expect(pantalla().querySelector('a[href="/mis-pedidos"]')?.textContent?.trim()).toBe('Mis pedidos');
  });

  // HU-23 RF-17: la compra en el mostrador dice «En tienda», sin datos de retiro; la anulada lo dice
  it('ventaEnTiendaSinDatosDeRetiro', async () => {
    const enTienda: Pedido = {
      ...PENDIENTE,
      estado: 'ENTREGADO',
      canal: 'TIENDA',
      nombreRetira: null,
      telefonoRetira: null,
      segundosParaPagar: 0,
      pagado: '2026-11-05T10:01:00',
      entregado: '2026-11-05T10:01:00',
    };
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(enTienda));

    expect(texto()).toContain('Lo compró en la tienda el 05/11/2026 a las 10:01.');
    expect(texto()).toContain('Lo compró en el mostrador de la tienda.');
    expect(texto()).not.toContain('Se retira en la tienda');
    expect(botonCancelar()).toBeUndefined();

    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...enTienda, estado: 'ANULADO' }));
    expect(texto()).toContain('Anulado');
    expect(texto()).toContain('La tienda anuló esta compra.');
  });

  // HU-14 RF-9: el comprobante, solo de una compra hecha
  const verComprobante = (): HTMLAnchorElement | undefined =>
    Array.from(pantalla().querySelectorAll<HTMLAnchorElement>('a')).find(
      (cada) => cada.textContent?.trim() === 'Ver comprobante',
    );

  it('RF-9: «Ver comprobante» en Pagado y Entregado, y no en Pendiente, Cancelado, Vencido, Pago a devolver ni Anulado', async () => {
    const cerrado = { segundosParaPagar: 0, pagado: '2026-10-19T10:12:30' };
    for (const estado of ['PAGADO', 'ENTREGADO'] as const) {
      await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...PENDIENTE, ...cerrado, estado }));
      expect(verComprobante()?.getAttribute('href')).toBe('/mis-pedidos/12/comprobante');
    }
    for (const estado of ['PENDIENTE_PAGO', 'CANCELADO', 'VENCIDO', 'PAGO_A_DEVOLVER', 'PAGO_DEVUELTO', 'ANULADO'] as const) {
      await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set({ ...PENDIENTE, ...cerrado, estado }));
      expect(verComprobante()).toBeUndefined();
    }
  });

  // HU-33 RF-8
  it('con el WhatsApp cargado se escribe por ese pedido; sin él, el enlace no está', async () => {
    const enlace = () => pantalla().querySelector<HTMLAnchorElement>('a[href^="https://wa.me/"]');
    await abrir();
    expect(enlace()).toBeNull();

    tienda.value.set({ direccion: null, horario: null, whatsapp: '70012345' });
    await harness.fixture.whenStable();
    expect(decodeURIComponent(enlace()!.href)).toBe(
      'https://wa.me/59170012345?text=Hola, le escribo por mi pedido N.º 12.',
    );

    // Una venta del mostrador ya se llevó: no hay nada que coordinar
    pedidos.recurso.value.set({ ...PENDIENTE, canal: 'TIENDA' });
    await harness.fixture.whenStable();
    expect(enlace()).toBeNull();
    tienda.value.set(undefined);
  });

  it('RF-9: al pasar a Pagado aparece «Ver comprobante» sin recargar', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    await abrir('/mis-pedidos/12', (falso) => falso.recurso.value.set(CON_COBRO));
    expect(verComprobante()).toBeUndefined();

    pedidos.consultarPago.mockResolvedValueOnce({
      ...PENDIENTE,
      estado: 'PAGADO',
      segundosParaPagar: 0,
      pagado: '2026-10-19T10:12:30',
    });
    vi.advanceTimersByTime(5000);
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();

    expect(verComprobante()?.getAttribute('href')).toBe('/mis-pedidos/12/comprobante');
    expect(pedidos.recurso.reload).not.toHaveBeenCalled();
  });
});
