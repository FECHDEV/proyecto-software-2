import { HttpErrorResponse } from '@angular/common/http';
import { Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { DespachoService } from '../../core/api/despacho.service';
import { DatosDeDevolucion, FichaDePedido } from '../../core/modelos/despacho';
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
};

const ENTREGADO: FichaDePedido = {
  ...PAGADO,
  estado: 'ENTREGADO',
  entregado: '2026-10-21T16:40:00',
  entregadoPor: 'Eva Rojas',
};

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
  readonly entregar = vi.fn((_id: number): Promise<FichaDePedido> => Promise.resolve(ENTREGADO));
  readonly devolver = vi.fn((_id: number, _datos: DatosDeDevolucion): Promise<FichaDePedido> => Promise.resolve(DEVUELTO));
  ficha(id: Signal<number | null>) {
    this.id = id;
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
  const dialogo = () => pantalla().querySelector('dialog')!;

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

  async function entregarConfirmando(): Promise<void> {
    botonEntregar()!.click();
    await harness.fixture.whenStable();
    (dialogo().querySelector('button.principal') as HTMLButtonElement).click();
    await esperar();
  }

  // HU-17 RF-4
  it('muestra los datos del pedido y del cliente', async () => {
    await abrir();

    expect(despacho.id!()).toBe(12);
    expect(texto()).toContain('Pedido N.º 12');
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Pagado');
    expect(texto()).toContain('José Pérez');
    expect(texto()).toContain('71234567');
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

  // HU-17 RF-5: el diálogo muestra el número, el nombre y el teléfono de quien retira
  it('Registrar entrega pide confirmar con nombre y teléfono', async () => {
    await abrir();

    botonEntregar()!.click();
    await harness.fixture.whenStable();

    const mensaje = (dialogo().textContent ?? '').replace(/\s+/g, ' ');
    expect(mensaje).toContain('Pedido N.º 12');
    expect(mensaje).toContain('José Pérez');
    expect(mensaje).toContain('71234567');
    (dialogo().querySelector('button.secundario') as HTMLButtonElement).click();
    await esperar();
    expect(despacho.entregar).not.toHaveBeenCalled();
  });

  // HU-17 RF-5, RF-6
  it('confirmar lo deja Entregado', async () => {
    await abrir();

    await entregarConfirmando();

    expect(despacho.entregar).toHaveBeenCalledWith(12);
    expect(pantalla().querySelector('.estado')?.textContent?.trim()).toBe('Entregado');
    expect(texto()).toContain('Entregado el 21/10/2026 a las 16:40 por Eva Rojas.');
    expect(botonEntregar()).toBeUndefined();
    // El botón ya no está: el foco va al resultado
    expect(document.activeElement?.classList.contains('entregado')).toBe(true);
  });

  // Caso borde: mientras entrega, el botón no manda otra vez
  it('no se envía dos veces mientras entrega', async () => {
    let responder: (ficha: FichaDePedido) => void = () => {};
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar.mockImplementation(() => new Promise((listo) => (responder = listo))),
    );

    await entregarConfirmando();
    expect(botonEntregar()?.getAttribute('aria-disabled')).toBe('true');
    expect(botonEntregar()?.textContent?.trim()).toBe('Registrar entrega');
    botonEntregar()!.click();
    await harness.fixture.whenStable();
    expect(dialogo().open).toBe(false);

    responder(ENTREGADO);
    await esperar();
    expect(despacho.entregar).toHaveBeenCalledTimes(1);
  });

  // HU-17 RF-7: otro lo entregó antes: lo dice y pide la ficha de nuevo
  it('con 409 se pone al día y lo avisa', async () => {
    await abrir('/pedidos/12', 'EMPLEADO', (falso) =>
      falso.entregar.mockRejectedValue({ status: 409, detail: 'x', codigo: 'PEDIDO_NO_ENTREGABLE' }),
    );

    await entregarConfirmando();

    expect(texto()).toContain('Este pedido ya no se puede entregar: otra persona lo entregó o cambió de estado.');
    expect(despacho.recurso.reload).toHaveBeenCalled();
    expect(document.activeElement?.classList.contains('aviso')).toBe(true);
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
    await registrar();

    expect(despacho.devolver).toHaveBeenCalledWith(12, { medio: 'EFECTIVO', comprobante: null, nota: null });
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
    expect(formulario().querySelector('#error-comprobante')?.textContent).toContain('60 caracteres');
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
});
