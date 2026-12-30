import { HttpErrorResponse } from '@angular/common/http';
import { Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { CajasService } from '../../core/api/cajas.service';
import { DespachoService } from '../../core/api/despacho.service';
import { CajaAbierta } from '../../core/modelos/caja';
import { DatosDeDevolucion, DatosDeDevolucionDeProductos, DatosDeEntrega, DatosDeSalida, FichaDePedido } from '../../core/modelos/despacho';
import { Sesion } from '../../core/modelos/sesion';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { DespachoPedidoPage } from './despacho-pedido.page';

const PAGADO: FichaDePedido = {
  idPedido: 12,
  estado: 'PAGADO',
  lineas: [
    { idProducto: 7, nombre: 'Martillo', unidad: 'UNIDAD', precio: 85.5, precioNormal: null, descuento: null, descontado: null, cantidad: 2, subtotal: 171 },
    { idProducto: 9, nombre: 'Cable', unidad: 'METRO', precio: 12, precioNormal: null, descuento: null, descontado: null, cantidad: 3.5, subtotal: 42 },
  ],
  total: 213,
  nombreRetira: 'José Pérez',
  telefonoRetira: '71234567',
  nota: 'Paso a la tarde',
  confirmado: '2026-10-21T10:00:00',
  pagado: '2026-10-21T10:05:00',
  entregado: null,
  entregadoPor: null,
  clienteNombre: 'Ana Paz',
  clienteCorreo: 'ana@mail.com',
  canal: 'EN_LINEA',
  medioPago: null,
  vendidoPor: null,
  anulado: null,
  anuladoPor: null,
  motivoAnulacion: null,
  devuelto: null,
  devueltoPor: null,
  medioDevolucion: null,
  comprobanteDevolucion: null,
  notaDevolucion: null,
  devoluciones: [],
  devolverHasta: null,
  devolvible: false,
  listo: null,
  listoPor: null,
  intentosDeCodigo: 5,
  motivoSinCodigo: null,
  envio: null,
};

const ENTREGADO: FichaDePedido = {
  ...PAGADO,
  estado: 'ENTREGADO',
  entregado: '2026-10-21T16:40:00',
  entregadoPor: 'Eva Rojas',
};

const LISTO: FichaDePedido = {
  ...PAGADO,
  estado: 'LISTO',
  listo: '2026-10-21T12:30:00',
  listoPor: 'Rosa Vaca',
};

const CON_DELIVERY: FichaDePedido = {
  ...PAGADO,
  envio: { tipo: 'DELIVERY', destino: 'Calle Sucre 45', transporte: null, telefono: null, lugar: null },
};

const POR_TRUFI: FichaDePedido = { ...CON_DELIVERY, envio: { ...CON_DELIVERY.envio!, tipo: 'TRUFI', destino: 'Yapacaní' } };

const A_DEVOLVER: FichaDePedido = { ...PAGADO, estado: 'PAGO_A_DEVOLVER' };

const DEVUELTO: FichaDePedido = {
  ...PAGADO,
  estado: 'PAGO_DEVUELTO',
  devuelto: '2026-10-22T09:15:00',
  devueltoPor: 'Rosa Vaca',
  medioDevolucion: 'TRANSFERENCIA',
  comprobanteDevolucion: '778812',
  notaDevolucion: 'Cuenta de su esposa',
};

const DEVOLVIBLE: FichaDePedido = { ...ENTREGADO, devolverHasta: '2026-10-28', devolvible: true };

const CON_DEVOLUCION: FichaDePedido = {
  ...DEVOLVIBLE,
  devoluciones: [
    {
      fecha: '2026-10-23T09:15:00',
      registradaPor: 'Rosa Vaca',
      motivo: 'No le servía',
      medio: 'TRANSFERENCIA',
      comprobante: '778812',
      total: 91.5,
      lineas: [
        { idProducto: 7, nombre: 'Martillo', unidad: 'UNIDAD', cantidad: 1, importe: 85.5, vuelveALaVenta: true },
        { idProducto: 9, nombre: 'Cable', unidad: 'METRO', cantidad: 0.5, importe: 6, vuelveALaVenta: false },
      ],
    },
  ],
};

function sesionCon(rol: Rol): Sesion {
  return {
    token: 'jwt.de.prueba',
    tipo: 'Bearer',
    expiracion: new Date(Date.now() + 3_600_000).toISOString(),
    usuario: {
      idUsuario: 2,
      nombre: 'Eva',
      apellido: 'Rojas',
      correo: 'eva@mail.com',
      telefono: null,
      rol,
      estado: 'ACTIVA',
      fechaRegistro: '2026-09-14T10:00:00',
      correoVerificado: true,
    },
  };
}

class DespachoFalso {
  id: Signal<number | null> | null = null;
  readonly recurso = {
    value: signal<FichaDePedido | undefined>(undefined),
    error: signal<unknown>(undefined),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
  readonly marcarListo = vi.fn((_id: number): Promise<FichaDePedido> => Promise.resolve(LISTO));
  readonly entregar = vi.fn(
    (_id: number, _datos: DatosDeEntrega | null): Promise<FichaDePedido> => Promise.resolve(ENTREGADO),
  );
  readonly enviar = vi.fn(
    (_id: number, datos: DatosDeSalida): Promise<FichaDePedido> =>
      Promise.resolve({ ...ENTREGADO, envio: { ...CON_DELIVERY.envio!, ...datos } }),
  );
  readonly devolverProductos = vi.fn(
    (_id: number, _datos: DatosDeDevolucionDeProductos): Promise<FichaDePedido> => Promise.resolve(CON_DEVOLUCION),
  );
  readonly devolver = vi.fn((_id: number, _datos: DatosDeDevolucion): Promise<FichaDePedido> => Promise.resolve(DEVUELTO));
  ficha(id: Signal<number | null>) {
    this.id = id;
    return this.recurso;
  }
}

class CajasFalso {
  readonly recurso = {
    value: signal<CajaAbierta[] | undefined>([{ idCaja: 5, cajero: 'Eva Rojas', abierta: '2026-12-27T08:05:00' }]),
    error: signal<unknown>(undefined),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
  abiertas() {
    return this.recurso;
  }
}

// HU-17: la ficha de un pedido para el personal y la entrega
describe('DespachoPedidoPage', () => {
  let harness: RouterTestingHarness;
  let despacho: DespachoFalso;

  async function abrir(
    url = '/pedidos/12',
    rol: Rol = 'EMPLEADO',
    configurar: (falso: DespachoFalso) => void = () => {},
  ): Promise<void> {
    localStorage.clear();
    TestBed.resetTestingModule();
    despacho = new DespachoFalso();
    despacho.recurso.value.set(PAGADO);
    configurar(despacho);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'pedidos/:id', component: DespachoPedidoPage },
          { path: 'pedidos', children: [] },
        ]),
        { provide: DespachoService, useValue: despacho },
        { provide: CajasService, useValue: new CajasFalso() },
      ],
    });
    TestBed.inject(SesionService).iniciar(sesionCon(rol));
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  afterEach(() => localStorage.clear());

  const pantalla = () => harness.routeNativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');

  function botonEntregar(): HTMLButtonElement | undefined {
    return Array.from(pantalla().querySelectorAll<HTMLButtonElement>('button')).find(
      (cada) => cada.textContent?.trim() === 'Registrar entrega' && cada.closest('dialog') === null,
    );
  }

  async function esperar(): Promise<void> {
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
  }

  function boton(nombre: string): HTMLButtonElement | undefined {
    return Array.from(pantalla().querySelectorAll<HTMLButtonElement>('button')).find(
      (cada) => cada.textContent?.trim() === nombre && cada.closest('dialog') === null,
    );
  }

  // El de EntregarPedido; el de confirmar va último en la página
  const dialogoDeEntrega = () => pantalla().querySelector<HTMLDialogElement>('app-entregar-pedido dialog')!;
  const dialogoDeConfirmar = () => pantalla().querySelector<HTMLDialogElement>('app-dialogo-confirmacion dialog')!;
  const campoDeEntrega = (id: string) => pantalla().querySelector<HTMLInputElement>(`#entrega-${id}`);

  async function abrirEntrega(): Promise<void> {
    botonEntregar()!.click();
    await esperar();
  }

  async function escribir(id: string, valor: string): Promise<void> {
    campoDeEntrega(id)!.value = valor;
    campoDeEntrega(id)!.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  async function sinCodigo(): Promise<void> {
    dialogoDeEntrega().querySelector<HTMLInputElement>('input[value="DOCUMENTO"]')!.click();
    await harness.fixture.whenStable();
  }

  async function entregar(): Promise<void> {
    dialogoDeEntrega().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await esperar();
  }

  async function entregarConCodigo(codigo = '482135'): Promise<void> {
    await abrirEntrega();
    await escribir('codigo', codigo);
    await entregar();
  }

  // HU-17 RF-4
  it('muestra los datos del pedido y del cliente', async () => {
    await abrir();

    expect(despacho.id!()).toBe(12);
    expect(texto()).toContain('Pedido N.º 12');
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Pagado');
    expect(texto()).toContain('José Pérez');
    expect(texto()).toContain('71234567');
    // HU-17 RF-13
    expect(pantalla().querySelector('a[href="tel:71234567"]')).not.toBeNull();
    expect(texto()).toContain('Paso a la tarde');
    expect(texto()).toContain('Ana Paz');
    expect(texto()).toContain('ana@mail.com');
    expect(texto()).toContain('Martillo');
    expect(texto()).toContain('3,5');
    expect(texto()).toContain('Bs 213,00');
    expect(texto()).toContain('21/10/2026');
    expect(pantalla().querySelector('a[href="/pedidos"]')).not.toBeNull();
  });

  // HU-17 RF-4
  it('entregado dice quién y cuándo', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set(ENTREGADO));

    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado');
    expect(texto()).toContain('Entregado el 21/10/2026 a las 16:40 por Eva Rojas.');
  });

  // HU-17 RF-5, HU-28 RF-8: el diálogo muestra el número, el nombre y el teléfono, y va directo al código
  it('Registrar entrega pide el código con el nombre y el teléfono', async () => {
    await abrir();

    await abrirEntrega();

    const mensaje = (dialogoDeEntrega().textContent ?? '').replace(/\s+/g, ' ');
    expect(mensaje).toContain('Entregar el pedido N.º 12');
    expect(mensaje).toContain('José Pérez');
    expect(mensaje).toContain('71234567');
    expect(document.activeElement).toBe(campoDeEntrega('codigo'));
    (dialogoDeEntrega().querySelector('button.secundario') as HTMLButtonElement).click();
    await esperar();
    expect(dialogoDeEntrega().open).toBe(false);
    expect(despacho.entregar).not.toHaveBeenCalled();
  });

  // HU-17 RF-6, HU-28 RF-9: dictado de a tres, con un espacio
  it('con el código lo deja Entregado', async () => {
    await abrir();

    await entregarConCodigo('482 135');

    expect(despacho.entregar).toHaveBeenCalledWith(12, { codigo: '482135' });
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado');
    expect(texto()).toContain('Entregado el 21/10/2026 a las 16:40 por Eva Rojas.');
    expect(texto()).not.toContain('sin el código');
    expect(botonEntregar()).toBeUndefined();
    // El botón ya no está: el foco va al resultado
    expect(document.activeElement?.classList.contains('entregado')).toBe(true);
  });

  // Caso borde: mientras entrega, el botón no manda otra vez ni se cierra
  it('no se envía dos veces mientras entrega', async () => {
    let responder: (ficha: FichaDePedido) => void = () => {};
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar.mockImplementation(() => new Promise((listo) => (responder = listo))),
    );

    await entregarConCodigo();
    await entregar();
    (dialogoDeEntrega().querySelector('button.secundario') as HTMLButtonElement).click();
    expect(dialogoDeEntrega().open).toBe(true);
    expect(botonEntregar()?.getAttribute('aria-disabled')).toBe('true');

    responder(ENTREGADO);
    await esperar();
    expect(despacho.entregar).toHaveBeenCalledTimes(1);
  });

  // HU-17 RF-7: otro lo entregó antes: lo dice y pide la ficha de nuevo
  it('con 409 se pone al día y lo avisa', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar.mockRejectedValue({ status: 409, detail: 'x', codigo: 'PEDIDO_NO_ENTREGABLE' }),
    );

    await entregarConCodigo();

    expect(texto()).toContain('Este pedido ya no se puede entregar: otra persona lo entregó o cambió de estado.');
    expect(despacho.recurso.reload).toHaveBeenCalled();
    expect(document.activeElement?.classList.contains('aviso')).toBe(true);
  });

  // HU-28 RF-10: en su campo, con los que quedan, y se puede corregir
  it('un código equivocado dice cuántos intentos quedan', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar
        .mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'CODIGO_NO_COINCIDE', intentosDeCodigo: 2 })
        .mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'CODIGO_NO_COINCIDE', intentosDeCodigo: 1 }),
    );

    await entregarConCodigo('111111');
    expect(dialogoDeEntrega().open).toBe(true);
    expect(texto()).toContain('El código no coincide. Quedan 2 intentos.');
    expect(document.activeElement).toBe(campoDeEntrega('codigo'));

    await escribir('codigo', '222222');
    await entregar();
    expect(texto()).toContain('El código no coincide. Queda 1 intento.');

    await escribir('codigo', '482135');
    await entregar();
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado');
  });

  // HU-28 RF-10 (/code-review): si mientras se registraba eligió «No tiene el código», el rechazo se ve igual
  it('el rechazo del código se ve aunque se haya cambiado de opción', async () => {
    let rechazar: (error: unknown) => void = () => {};
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar.mockImplementation(() => new Promise((_, no) => (rechazar = no))),
    );
    await entregarConCodigo('111111');
    await sinCodigo();

    rechazar({ status: 409, detail: 'x', codigo: 'CODIGO_NO_COINCIDE', intentosDeCodigo: 4 });
    await esperar();

    expect(texto()).toContain('El código no coincide. Quedan 4 intentos.');
    expect(document.activeElement).toBe(campoDeEntrega('codigo'));
  });

  // HU-28 RF-11: al agotarse, o si otro los agotó, pasa solo al documento
  it('sin intentos solo queda el documento', async () => {
    for (const error of [
      { status: 409, detail: 'x', codigo: 'CODIGO_NO_COINCIDE', intentosDeCodigo: 0 },
      { status: 409, detail: 'x', codigo: 'CODIGO_BLOQUEADO' },
    ]) {
      await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.entregar.mockRejectedValueOnce(error));
      await entregarConCodigo('111111');

      expect(texto()).toContain('Se agotaron los 5 intentos');
      expect(campoDeEntrega('codigo')).toBeNull();
      expect(document.activeElement).toBe(campoDeEntrega('motivoSinCodigo'));
    }

    // También al abrirlo de nuevo
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set({ ...LISTO, intentosDeCodigo: 0 }));
    await abrirEntrega();
    expect(campoDeEntrega('codigo')).toBeNull();
    await escribir('motivoSinCodigo', 'Mostró su documento');
    await entregar();
    expect(despacho.entregar).toHaveBeenCalledWith(12, { motivoSinCodigo: 'Mostró su documento' });
  });

  // HU-28 RF-12
  it('sin el código entrega con un motivo, y la ficha lo dice', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar.mockResolvedValue({ ...ENTREGADO, motivoSinCodigo: 'Perdió el teléfono' }),
    );

    await abrirEntrega();
    await sinCodigo();
    expect(campoDeEntrega('codigo')).toBeNull();
    await escribir('motivoSinCodigo', '  Perdió el teléfono ');
    await entregar();

    expect(despacho.entregar).toHaveBeenCalledWith(12, { motivoSinCodigo: 'Perdió el teléfono' });
    expect(texto()).toContain('Se entregó sin el código: Perdió el teléfono');
  });

  // HU-28 RF-13: no llega a la API
  it('un código o un motivo que no sirven se corrigen en su campo', async () => {
    await abrir();
    await abrirEntrega();
    await entregar();
    expect(texto()).toContain('Escriba el código de retiro.');
    for (const codigo of ['12345', '1234567', '12345a']) {
      await escribir('codigo', codigo);
      await entregar();
      expect(texto()).toContain('El código son 6 números.');
    }
    expect(document.activeElement).toBe(campoDeEntrega('codigo'));

    await sinCodigo();
    await escribir('motivoSinCodigo', '   ');
    await entregar();
    expect(texto()).toContain('Escriba por qué se entrega sin el código.');
    await escribir('motivoSinCodigo', 'a'.repeat(201));
    await entregar();
    expect(texto()).toContain('El motivo admite hasta 200 caracteres.');
    expect(despacho.entregar).not.toHaveBeenCalled();
  });

  // HU-28 RF-4, RF-5: avisa que sale un correo y que no se deshace
  it('Marcar listo confirma antes y deja el pedido listo', async () => {
    await abrir();

    boton('Marcar listo para retirar')!.click();
    await harness.fixture.whenStable();
    expect(dialogoDeConfirmar().textContent).toContain('correo');
    expect(dialogoDeConfirmar().textContent).toContain('No se puede deshacer');
    expect(despacho.marcarListo).not.toHaveBeenCalled();
    (dialogoDeConfirmar().querySelector('button.principal') as HTMLButtonElement).click();
    await esperar();

    expect(despacho.marcarListo).toHaveBeenCalledWith(12);
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Listo para retirar');
    expect(texto()).toContain('Listo para retirar desde el 21/10/2026 a las 12:30. Lo marcó Rosa Vaca.');
    expect(document.activeElement?.classList.contains('entregado')).toBe(true);
    expect(boton('Marcar listo para retirar')).toBeUndefined();
    expect(botonEntregar()).toBeDefined();
  });

  // HU-28 RF-7
  it('si otro ya lo marcó, lo dice y se pone al día', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.marcarListo.mockRejectedValue({ status: 409, detail: 'x', codigo: 'PEDIDO_NO_PREPARABLE' }),
    );

    boton('Marcar listo para retirar')!.click();
    await harness.fixture.whenStable();
    (dialogoDeConfirmar().querySelector('button.principal') as HTMLButtonElement).click();
    await esperar();

    expect(texto()).toContain('Este pedido ya no se puede marcar listo');
    expect(despacho.recurso.reload).toHaveBeenCalled();
  });

  // HU-28 RF-15: el Contador lo ve sin botones
  it('el Contador ve un pedido listo sin poder entregarlo', async () => {
    await abrir('/pedidos/12', 'CONTADOR', (falso) => falso.recurso.value.set(LISTO));

    expect(texto()).toContain('Lo marcó Rosa Vaca.');
    expect(boton('Marcar listo para retirar')).toBeUndefined();
    expect(botonEntregar()).toBeUndefined();
  });

  // HU-28 RF-7, RF-13: una venta del mostrador pagada tarde no lleva código
  it('una venta del mostrador se entrega sin código', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.recurso.value.set({ ...PAGADO, canal: 'TIENDA', nombreRetira: null, telefonoRetira: null }),
    );
    expect(boton('Marcar listo para retirar')).toBeUndefined();

    botonEntregar()!.click();
    await harness.fixture.whenStable();
    (dialogoDeConfirmar().querySelector('button.principal') as HTMLButtonElement).click();
    await esperar();

    expect(despacho.entregar).toHaveBeenCalledWith(12, null);
  });

  // HU-17 RF-9: el Contador ve, pero no entrega
  it('el Contador no ve Registrar entrega', async () => {
    await abrir('/pedidos/12', 'CONTADOR');

    expect(texto()).toContain('José Pérez');
    expect(botonEntregar()).toBeUndefined();
  });

  // HU-17 RF-8: un entregado, o cualquier otro estado que no es Pagado, no ofrece nada
  it('un entregado no ofrece nada', async () => {
    for (const estado of ['ENTREGADO', 'PENDIENTE_PAGO', 'CANCELADO', 'PAGO_A_DEVOLVER'] as const) {
      await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) => falso.recurso.value.set({ ...ENTREGADO, estado }));
      expect(botonEntregar()).toBeUndefined();
    }
  });

  // HU-17 RF-12
  it('un pedido que no existe lleva a la lista', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => {
      falso.recurso.value.set(undefined);
      falso.recurso.error.set(
        new HttpErrorResponse({ status: 404, error: { status: 404, detail: '', codigo: 'PEDIDO_NO_ENCONTRADO' } }),
      );
    });
    expect(texto()).toContain('No encontramos ese pedido.');
    expect(pantalla().querySelector('a[href="/pedidos"]')?.textContent).toContain('Ver los pedidos');

    await abrir('/pedidos/abc', 'EMPLEADO', (falso) => falso.recurso.value.set(undefined));
    expect(despacho.id!()).toBeNull();
    expect(texto()).toContain('No encontramos ese pedido.');
  });

  // HU-23 RF-16: la ficha de una venta del mostrador a consumidor final: el canal, el cobro, quién vendió y su
  // comprobante, sin datos de retiro
  it('fichaDeVentaDelMostrador', async () => {
    await abrir('/pedidos/31', 'CONTADOR', (falso) =>
      falso.recurso.value.set({
        ...ENTREGADO,
        idPedido: 31,
        nombreRetira: null,
        telefonoRetira: null,
        nota: null,
        clienteNombre: null,
        clienteCorreo: null,
        canal: 'TIENDA',
        medioPago: 'EFECTIVO',
        vendidoPor: 'Eva Rojas',
        anulado: '2026-10-21T17:00:00',
        anuladoPor: 'Fabio Cruz',
        motivoAnulacion: 'Producto equivocado',
        estado: 'ANULADO',
      }),
    );

    expect(texto()).toContain('Venta en tienda');
    expect(texto()).toContain('Efectivo');
    expect(texto()).toContain('Eva Rojas');
    expect(texto()).toContain('Consumidor final');
    expect(texto()).toContain('Fabio Cruz: Producto equivocado');
    expect(texto()).not.toContain('Quién lo retira');
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Anulado');
    expect(pantalla().querySelector('a[href="/ventas/31"]')).not.toBeNull();
  });

  // --- HU-25: la devolución del dinero ---

  const botonDevolver = () => pantalla().querySelector<HTMLButtonElement>('app-registrar-devolucion button.abrir');
  const formulario = () => pantalla().querySelector<HTMLDialogElement>('app-registrar-devolucion dialog')!;
  const campo = (id: string) => formulario().querySelector<HTMLInputElement>(`#devolucion-${id}`);

  async function abrirDevolucion(configurar: (falso: DespachoFalso) => void = () => {}): Promise<void> {
    await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) => {
      falso.recurso.value.set(A_DEVOLVER);
      configurar(falso);
    });
    botonDevolver()!.click();
    await esperar();
  }

  async function elegir(id: string): Promise<void> {
    campo(id)!.click();
    await harness.fixture.whenStable();
  }

  // HU-27 RF-6
  async function elegirCaja(valor: string, id = 'devolucion-caja'): Promise<void> {
    const selector = pantalla().querySelector<HTMLSelectElement>(`#${id}`)!;
    selector.value = valor;
    selector.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  }

  async function escribirEn(id: string, valor: string): Promise<void> {
    campo(id)!.value = valor;
    campo(id)!.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  async function registrar(): Promise<void> {
    formulario().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await esperar();
  }

  // HU-25 RF-1, RF-6
  it('Registrar devolución la ve solo el Administrador y solo con un pago a devolver', async () => {
    for (const rol of ['EMPLEADO', 'CONTADOR'] as const) {
      await abrir('/pedidos/12', rol, (falso) => falso.recurso.value.set(A_DEVOLVER));
      expect(botonDevolver()).toBeNull();
    }
    for (const ficha of [PAGADO, DEVUELTO]) {
      await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) => falso.recurso.value.set(ficha));
      expect(botonDevolver()).toBeNull();
    }
    await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) => falso.recurso.value.set(A_DEVOLVER));
    expect(botonDevolver()?.textContent?.trim()).toBe('Registrar devolución');
  });

  // HU-25 RF-2, RF-4, RF-7
  it('por transferencia queda devuelto con sus datos', async () => {
    await abrirDevolucion();
    expect(formulario().open).toBe(true);
    expect(formulario().textContent?.replace(/\s+/g, ' ')).toContain('Bs 213,00');
    expect(formulario().textContent).toContain('No se puede deshacer');

    await elegir('medio');
    await escribirEn('comprobante', ' 778812 ');
    await escribirEn('nota', 'Cuenta de su esposa');
    await registrar();

    expect(despacho.devolver).toHaveBeenCalledWith(12, {
      medio: 'TRANSFERENCIA',
      comprobante: '778812',
      idCaja: null,
      nota: 'Cuenta de su esposa',
    });
    expect(formulario()).toBeNull();
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Pago devuelto');
    expect(texto()).toContain('Se devolvieron Bs 213,00 por transferencia el 22/10/2026 a las 09:15. La registró Rosa Vaca.');
    expect(texto()).toContain('Comprobante N.º 778812');
    expect(texto()).toContain('Nota: Cuenta de su esposa');
    expect(document.activeElement?.classList.contains('devolucion')).toBe(true);
  });

  // HU-25 RF-3
  it('sin medio, o por transferencia sin comprobante, no envía y dice qué falta', async () => {
    await abrirDevolucion();
    await registrar();
    expect(formulario().textContent).toContain('Elija cómo se devolvió el dinero.');
    expect(document.activeElement).toBe(campo('medio'));

    await elegir('medio');
    await escribirEn('comprobante', '   ');
    await registrar();
    expect(formulario().textContent).toContain('Escriba el número de comprobante de la transferencia.');
    expect(document.activeElement).toBe(campo('comprobante'));
    expect(despacho.devolver).not.toHaveBeenCalled();
  });

  // HU-25 RF-3, RF-4: el comprobante no se pide, y uno escrito antes de cambiar a efectivo no viaja
  it('en efectivo no lleva comprobante', async () => {
    await abrirDevolucion();
    await elegir('medio');
    await escribirEn('comprobante', '123');
    await elegir('medio-EFECTIVO');
    expect(campo('comprobante')).toBeNull();
    await elegirCaja('NINGUNA');
    await registrar();

    expect(despacho.devolver).toHaveBeenCalledWith(12, { medio: 'EFECTIVO', comprobante: null, idCaja: null, nota: null });
  });

  // HU-27 RF-6: hay que decir de qué caja salió, y viaja la elegida
  it('en efectivo pide de qué caja salió el dinero', async () => {
    await abrirDevolucion();
    await elegir('medio-EFECTIVO');
    await registrar();
    expect(formulario().textContent).toContain('Elija de qué caja salió el dinero.');
    expect(document.activeElement).toBe(campo('caja'));
    expect(despacho.devolver).not.toHaveBeenCalled();

    await elegirCaja('5');
    await registrar();
    expect(despacho.devolver).toHaveBeenCalledWith(12, { medio: 'EFECTIVO', comprobante: null, idCaja: 5, nota: null });
  });

  // HU-27 RF-7: la cerraron mientras tanto; se elige otra sin perder lo cargado
  it('si la caja elegida se cerró, se elige otra en el mismo diálogo', async () => {
    await abrirDevolucion((falso) =>
      falso.devolver.mockRejectedValue({ status: 409, detail: 'x', codigo: 'CAJA_NO_DISPONIBLE' }),
    );
    await elegir('medio-EFECTIVO');
    await elegirCaja('5');
    await escribirEn('nota', 'Vino el hermano');
    await registrar();

    expect(formulario().open).toBe(true);
    expect(formulario().textContent).toContain('La caja elegida ya se cerró.');
    expect(pantalla().querySelector<HTMLSelectElement>('#devolucion-caja')!.value).toBe('');
    expect(campo('nota')!.value).toBe('Vino el hermano');
    expect(document.activeElement).toBe(campo('caja'));
  });

  // HU-25 RF-3: lo que rechaza el backend va en su campo, con el diálogo abierto
  it('un campo rechazado por el backend se ve en el diálogo', async () => {
    await abrirDevolucion((falso) =>
      falso.devolver.mockRejectedValue({
        status: 400,
        detail: 'x',
        codigo: 'DATOS_INVALIDOS',
        errores: [{ campo: 'comprobante', mensaje: 'admite hasta 60 caracteres' }],
      }),
    );
    await elegir('medio');
    await escribirEn('comprobante', '123');
    await registrar();

    expect(formulario().open).toBe(true);
    expect(formulario().querySelector('#devolucion-error-comprobante')?.textContent).toContain('60 caracteres');
  });

  // HU-25 RF-3 (revisión de código): un comprobante cortado sin aviso no se podría corregir. El tope no va en el
  // campo, que recortaría lo pegado, y los espacios de alrededor no cuentan
  it('un comprobante o una nota de más se avisan y no se recortan', async () => {
    await abrirDevolucion();
    await elegir('medio');
    expect(campo('comprobante')!.hasAttribute('maxlength')).toBe(false);
    expect(campo('nota')!.hasAttribute('maxlength')).toBe(false);
    await escribirEn('comprobante', '1'.repeat(61));
    await escribirEn('nota', 'a'.repeat(201));
    await registrar();
    expect(formulario().textContent).toContain('El comprobante admite hasta 60 caracteres.');
    expect(formulario().textContent).toContain('La nota admite hasta 200 caracteres.');
    expect(despacho.devolver).not.toHaveBeenCalled();

    await escribirEn('comprobante', ` ${'1'.repeat(60)} `);
    await escribirEn('nota', '');
    await registrar();
    expect(despacho.devolver).toHaveBeenCalledWith(12, {
      medio: 'TRANSFERENCIA',
      comprobante: '1'.repeat(60),
      idCaja: null,
      nota: null,
    });
  });

  // HU-25 RF-4 (revisión de código): cerrar a mitad del envío parecería cancelarlo, y se registra igual
  it('mientras registra no se cierra con Cancelar ni con Escape', async () => {
    await abrirDevolucion((falso) => falso.devolver.mockImplementation(() => new Promise(() => {})));
    const escape = () => {
      const evento = new Event('cancel', { cancelable: true });
      formulario().dispatchEvent(evento);
      return evento.defaultPrevented;
    };
    expect(escape()).toBe(false);
    await elegir('medio-EFECTIVO');
    await elegirCaja('5');
    await registrar();

    formulario().querySelector<HTMLButtonElement>('button.secundario')!.click();
    await harness.fixture.whenStable();
    expect(formulario().open).toBe(true);
    expect(escape()).toBe(true);
  });

  // HU-25 RF-5
  it('si otro la registró antes, lo avisa y se pone al día', async () => {
    await abrirDevolucion((falso) =>
      falso.devolver.mockRejectedValue({ status: 409, detail: 'x', codigo: 'PEDIDO_NO_DEVOLVIBLE' }),
    );
    await elegir('medio-EFECTIVO');
    await elegirCaja('5');
    await registrar();

    expect(formulario().open).toBe(false);
    expect(texto()).toContain('Este pedido no tiene un pago por devolver');
    expect(despacho.recurso.reload).toHaveBeenCalled();
    expect(document.activeElement?.classList.contains('aviso')).toBe(true);
  });

  // HU-25 (casos borde): un segundo toque no manda otra, y la respuesta de otro pedido no pisa el abierto
  it('envía una sola vez, y una respuesta tardía no cambia otro pedido', async () => {
    let responder: (ficha: FichaDePedido) => void = () => {};
    await abrirDevolucion((falso) => falso.devolver.mockImplementation(() => new Promise((listo) => (responder = listo))));
    await elegir('medio-EFECTIVO');
    await elegirCaja('5');
    await registrar();
    await registrar();
    expect(despacho.devolver).toHaveBeenCalledTimes(1);

    despacho.recurso.value.set({ ...PAGADO, idPedido: 13 });
    await harness.navigateByUrl('/pedidos/13');
    responder(DEVUELTO);
    await esperar();

    expect(texto()).toContain('Pedido N.º 13');
    expect(texto()).not.toContain('Pago devuelto');
  });

  // --- HU-26: los productos que vuelven ---

  const botonProductos = () => pantalla().querySelector<HTMLButtonElement>('app-devolver-productos button.abrir');
  const productos = () => pantalla().querySelector<HTMLDialogElement>('app-devolver-productos dialog')!;
  const dato = (id: string) => productos().querySelector<HTMLInputElement>(`#productos-${id}`);
  const textoDeProductos = () => (productos().textContent ?? '').replace(/\s+/g, ' ');

  async function abrirProductos(
    ficha: FichaDePedido = DEVOLVIBLE,
    configurar: (falso: DespachoFalso) => void = () => {},
  ): Promise<void> {
    await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) => {
      falso.recurso.value.set(ficha);
      configurar(falso);
    });
    botonProductos()!.click();
    await esperar();
  }

  async function poner(id: string, valor: string): Promise<void> {
    dato(id)!.value = valor;
    dato(id)!.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  async function marcar(id: string): Promise<void> {
    dato(id)!.click();
    await harness.fixture.whenStable();
  }

  async function registrarProductos(): Promise<void> {
    productos().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await esperar();
  }

  async function unMartillo(): Promise<void> {
    await poner('cantidad-7', '1');
    await marcar('destino-7');
    await poner('motivo', 'No le servía');
    await marcar('medio');
    await elegirCaja('5', 'productos-caja');
  }

  // HU-26 RF-1, RF-9
  it('Devolver productos la ve solo el Administrador y solo en plazo', async () => {
    for (const rol of ['EMPLEADO', 'CONTADOR'] as const) {
      await abrir('/pedidos/12', rol, (falso) => falso.recurso.value.set(DEVOLVIBLE));
      expect(botonProductos()).toBeNull();
    }
    await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) =>
      falso.recurso.value.set({ ...DEVOLVIBLE, devolvible: false }),
    );
    expect(botonProductos()).toBeNull();
    await abrir('/pedidos/12', 'ADMINISTRADOR', (falso) => falso.recurso.value.set(DEVOLVIBLE));
    expect(botonProductos()?.textContent?.trim()).toBe('Devolver productos');
    expect(texto()).toContain('Se aceptan hasta el 28/10/2026.');
  });

  // HU-26 RF-2, RF-4, RF-11: solo viaja lo que vuelve, y la ficha muestra lo registrado
  it('registra los productos elegidos con su destino y muestra la devolución', async () => {
    await abrirProductos();
    expect(textoDeProductos()).toContain('No se puede deshacer');
    await poner('cantidad-7', '1');
    await marcar('destino-7');
    await poner('cantidad-9', '0,5');
    await marcar('destino-9-DANADO');
    expect(textoDeProductos()).toContain('A devolver Bs 91,50');
    await poner('motivo', ' No le servía ');
    await marcar('medio-TRANSFERENCIA');
    await poner('comprobante', ' 778812 ');
    await registrarProductos();

    expect(despacho.devolverProductos).toHaveBeenCalledWith(12, {
      devolucionesVistas: 0,
      lineas: [
        { idProducto: 7, cantidad: 1, vuelveALaVenta: true },
        { idProducto: 9, cantidad: 0.5, vuelveALaVenta: false },
      ],
      motivo: 'No le servía',
      medio: 'TRANSFERENCIA',
      comprobante: '778812',
      idCaja: null,
    });
    expect(productos().open).toBe(false);
    expect(texto()).toContain('1 unidad de Martillo: Bs 85,50, volvió a la venta');
    expect(texto()).toContain('Cable: Bs 6,00, dañado');
    expect(texto()).toContain('Se devolvieron Bs 91,50 por transferencia el 23/10/2026 a las 09:15. La registró Rosa Vaca.');
    expect(texto()).toContain('Motivo: No le servía');
    expect(document.activeElement?.classList.contains('devolucion')).toBe(true);
  });

  // HU-26 RF-3
  it('sin productos, sin destino o sin motivo no envía y lleva el foco a lo que falta', async () => {
    await abrirProductos();
    await registrarProductos();
    expect(textoDeProductos()).toContain('Escriba cuánto vuelve de al menos un producto.');
    expect(textoDeProductos()).toContain('Escriba por qué se devuelve.');
    expect(textoDeProductos()).toContain('Elija cómo se devolvió el dinero.');
    expect(document.activeElement).toBe(dato('cantidad-7'));
    // Encima del campo enfocado: debajo de una lista larga no se vería (web-design-guidelines)
    const todo = textoDeProductos()!;
    expect(todo.indexOf('de al menos un producto')).toBeLessThan(todo.indexOf('Cantidad que vuelve'));

    await poner('cantidad-7', '1');
    await registrarProductos();
    expect(textoDeProductos()).toContain('Elija si vuelve a la venta o está dañado.');
    expect(document.activeElement).toBe(dato('destino-7'));

    await marcar('destino-7');
    await registrarProductos();
    expect(document.activeElement).toBe(dato('motivo'));
    expect(despacho.devolverProductos).not.toHaveBeenCalled();
  });

  // HU-26 RF-3: con una devolución anterior, el tope es lo que queda y no lo comprado
  it('la cantidad no pasa de lo que queda ni admite decimales en unidades', async () => {
    await abrirProductos(CON_DEVOLUCION);
    expect(textoDeProductos()).toContain('De 1 unidad, a Bs 85,50.');
    expect(textoDeProductos()).toContain('De 3 metros, a Bs 12,00.');
    for (const [valor, mensaje] of [
      ['2', 'Queda 1 por devolver.'],
      ['0,5', 'Este producto se cuenta en números enteros.'],
      ['0', 'La cantidad tiene que ser mayor que 0.'],
      ['uno', 'Escriba la cantidad con números, por ejemplo 12,5.'],
    ]) {
      await poner('cantidad-7', valor);
      await registrarProductos();
      expect(textoDeProductos()).toContain(mensaje);
    }
    expect(despacho.devolverProductos).not.toHaveBeenCalled();
  });

  // HU-26 RF-5: 0,33 y 0,33 de 1 kg a Bs 9,99 son 3,30 y 3,29; lo que queda completa los 9,99
  it('el importe sale de lo acumulado, como en el servidor', async () => {
    const clavos = { ...PAGADO.lineas[1], idProducto: 5, nombre: 'Clavos', precio: 9.99, cantidad: 1, subtotal: 9.99 };
    const antes = { ...CON_DEVOLUCION.devoluciones[0], total: 3.3 };
    await abrirProductos({
      ...DEVOLVIBLE,
      lineas: [clavos],
      devoluciones: [{ ...antes, lineas: [{ ...antes.lineas[1], idProducto: 5, cantidad: 0.33, importe: 3.3 }] }],
    });
    await poner('cantidad-5', '0,33');
    expect(textoDeProductos()).toContain('A devolver Bs 3,29');
    await poner('cantidad-5', '0,67');
    expect(textoDeProductos()).toContain('A devolver Bs 6,69');
  });

  // HU-26 RF-8: cuántas había al abrir viaja con la petición, y si cambió se dice y se pide la ficha otra vez
  it('si hubo otra devolución lo dice y vuelve a pedir la ficha', async () => {
    await abrirProductos(CON_DEVOLUCION, (falso) =>
      falso.devolverProductos.mockRejectedValue({ status: 409, detail: 'x', codigo: 'DEVOLUCION_DESACTUALIZADA' }),
    );
    await unMartillo();
    await registrarProductos();

    expect(despacho.devolverProductos.mock.calls[0][1].devolucionesVistas).toBe(1);
    expect(productos().open).toBe(false);
    expect(texto()).toContain('Se registró otra devolución de este pedido.');
    expect(despacho.recurso.reload).toHaveBeenCalled();
    expect(document.activeElement?.classList.contains('aviso')).toBe(true);
  });

  // HU-26 RF-3: lo que rechaza el servidor sobre los productos se ve en el diálogo
  it('un producto rechazado por el servidor se ve en el diálogo', async () => {
    await abrirProductos(DEVOLVIBLE, (falso) =>
      falso.devolverProductos.mockRejectedValue({
        status: 400,
        detail: 'x',
        codigo: 'DATOS_INVALIDOS',
        errores: [{ campo: 'lineas', mensaje: 'una cantidad pasa de lo que queda por devolver' }],
      }),
    );
    await unMartillo();
    await registrarProductos();
    expect(productos().open).toBe(true);
    expect(textoDeProductos()).toContain('Revise los productos: una cantidad pasa de lo que queda por devolver.');
  });

  // HU-26: un doble clic no registra dos, y no se cierra mientras se envía
  it('mientras se registra no se envía otra vez ni se cierra', async () => {
    let responder: (ficha: FichaDePedido) => void = () => {};
    await abrirProductos(DEVOLVIBLE, (falso) =>
      falso.devolverProductos.mockReturnValue(new Promise((resolver) => (responder = resolver))),
    );
    await unMartillo();
    await registrarProductos();
    await registrarProductos();
    productos().querySelector<HTMLButtonElement>('.secundario')!.click();
    expect(productos().open).toBe(true);
    expect(despacho.devolverProductos).toHaveBeenCalledTimes(1);
    responder(CON_DEVOLUCION);
    await esperar();
    expect(productos().open).toBe(false);
  });

  // HU-26 RF-7, RF-11
  it('con todo devuelto dice «Devuelto» y conserva la entrega', async () => {
    await abrir('/pedidos/12', 'CONTADOR', (falso) =>
      falso.recurso.value.set({ ...CON_DEVOLUCION, estado: 'DEVUELTO', devolverHasta: null, devolvible: false }),
    );
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Devuelto');
    expect(texto()).toContain('Entregado el 21/10/2026');
    expect(texto()).toContain('Motivo: No le servía');
  });

  // --- El envío (HU-31) ---

  function salida(): HTMLElement {
    return pantalla().querySelector<HTMLElement>('app-enviar-pedido')!;
  }

  function mensajeDe(campo: string): string {
    return salida().querySelector(`#error-${campo}`)?.textContent?.trim() ?? '';
  }

  async function llenarSalida(datos: Record<string, string>): Promise<void> {
    for (const [campo, valor] of Object.entries(datos)) {
      const control = salida().querySelector<HTMLInputElement>(`#salida-${campo}`)!;
      control.value = valor;
      control.dispatchEvent(new Event('input'));
    }
    salida().querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await esperar();
  }

  // HU-31 RF-7, RF-9, RF-10, RF-14
  it('registra quién se lo lleva con su teléfono', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set(CON_DELIVERY));
    expect(texto()).toContain('Envío con delivery');
    expect(texto()).toContain('Calle Sucre 45');

    boton('Enviar con delivery')!.click();
    await harness.fixture.whenStable();
    expect(salida().querySelector('#salida-lugar')).toBeNull();
    expect(salida().textContent).not.toContain('Encomienda');
    await llenarSalida({});
    expect(mensajeDe('transporte')).toBe('Escriba el nombre del delivery.');
    expect(mensajeDe('telefono')).toBe('Escriba el teléfono del delivery.');
    expect(document.activeElement?.id).toBe('salida-transporte');
    expect(despacho.enviar).not.toHaveBeenCalled();

    await llenarSalida({ transporte: ' Luis Rojas ', telefono: '71234567' });
    expect(despacho.enviar).toHaveBeenCalledWith(12, { transporte: 'Luis Rojas', telefono: '71234567', lugar: null });
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado al delivery');
    expect(texto()).toContain('Entregado al delivery el 21/10/2026');
    expect(texto()).toContain('Luis Rojas, 71234567');
    expect(document.activeElement?.classList.contains('entregado')).toBe(true);
  });

  // HU-31 RF-9, RF-14, RF-17
  it('por trufi pide la empresa y dónde llega, y recuerda anotar el gasto', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set(POR_TRUFI));
    boton('Enviar por trufi')!.click();
    await harness.fixture.whenStable();
    expect(salida().textContent?.replace(/\s+/g, ' ')).toContain('«Encomienda del pedido N.º 12»');

    await llenarSalida({ transporte: 'Trans Norte' });
    expect(mensajeDe('lugar')).toBe('Escriba dónde llega.');
    await llenarSalida({ lugar: 'Frente a la plaza' });

    expect(despacho.enviar).toHaveBeenCalledWith(12, {
      transporte: 'Trans Norte',
      telefono: null,
      lugar: 'Frente a la plaza',
    });
  });

  // HU-31 RF-13, RF-14: el error de un campo se queda en el diálogo; el pedido que ya cambió, en la ficha
  it('un rechazo se dice en su campo o pone la ficha al día', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set(CON_DELIVERY));
    boton('Enviar con delivery')!.click();
    await harness.fixture.whenStable();
    despacho.enviar.mockRejectedValueOnce({
      status: 400,
      detail: 'x',
      codigo: 'DATOS_INVALIDOS',
      errores: [{ campo: 'telefono', mensaje: 'es obligatorio' }],
    });
    await llenarSalida({ transporte: 'Luis', telefono: '7' });
    expect(mensajeDe('telefono')).toBe('El teléfono es obligatorio.');

    despacho.enviar.mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'PEDIDO_NO_ENVIABLE' });
    await llenarSalida({});
    expect(texto()).toContain('Este pedido ya no se puede enviar');
    expect(despacho.recurso.reload).toHaveBeenCalled();
  });

  // HU-31 RF-8, RF-15, RF-16
  it('marcarlo listo no promete un correo, y también se puede retirar en la tienda', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set(CON_DELIVERY));
    expect(boton('Lo retiran en la tienda')).toBeDefined();
    boton('Marcar listo para enviar')!.click();
    await harness.fixture.whenStable();
    expect(dialogoDeConfirmar().textContent).toContain('el correo le llega cuando sale');

    await abrir('/pedidos/12', 'CONTADOR', (falso) => falso.recurso.value.set(CON_DELIVERY));
    expect(texto()).toContain('Calle Sucre 45');
    expect(salida()).toBeNull();
    expect(boton('Lo retiran en la tienda')).toBeUndefined();
  });

  it('un pedido de retiro no ofrece enviarlo', async () => {
    await abrir();

    expect(salida()).toBeNull();
  });

  // HU-31 RF-15 (revisión de código)
  it('un envío que se retiró en la tienda se lee como retiro', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) => falso.recurso.value.set({ ...ENTREGADO, envio: CON_DELIVERY.envio }));

    expect(texto()).toContain('Quién lo retira');
    expect(texto()).not.toContain('Calle Sucre 45');
  });
});
