import { Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { CajasService } from '../../core/api/cajas.service';
import { VentasService } from '../../core/api/ventas.service';
import { MiCaja } from '../../core/modelos/caja';
import { ErrorApi } from '../../core/modelos/error-api';
import { Comprador, CompradoresEncontrados, PrecioDeHoy, ProductoParaVenta, SolicitudDeVenta, Venta } from '../../core/modelos/venta';
import { VentaPage } from './venta.page';

const MARTILLO: ProductoParaVenta = {
  idProducto: 1,
  nombre: 'Martillo',
  imagen: null,
  precio: 85,
  precioNormal: null,
  descuento: null,
  unidad: 'UNIDAD',
  disponible: 10,
};
const CABLE: ProductoParaVenta = {
  idProducto: 2,
  nombre: 'Cable',
  imagen: null,
  precio: 4.5,
  precioNormal: null,
  descuento: null,
  unidad: 'METRO',
  disponible: 3,
};
// HU-24: 4,50 al −15 % = 3,825, que se cobra 3,83
const CABLE_CON_DESCUENTO: ProductoParaVenta = { ...CABLE, precio: 3.83, precioNormal: 4.5, descuento: 15 };

function venta(cambios: Partial<Venta> = {}): Venta {
  return {
    idPedido: 31,
    estado: 'ENTREGADO',
    confirmado: '2026-11-05T10:00:00',
    vence: '2026-11-05T10:10:00',
    segundosParaPagar: 0,
    pagado: '2026-11-05T10:00:00',
    comprador: null,
    vendidoPor: 'Eva Paz',
    lineas: [],
    total: 96.25,
    medio: 'EFECTIVO',
    recibido: 100,
    cambio: 3.75,
    cobro: null,
    anulado: null,
    anuladoPor: null,
    motivoAnulacion: null,
    anulable: true,
  devuelto: null,
    ...cambios,
  };
}

const CON_QR = venta({
  estado: 'PENDIENTE_PAGO',
  medio: 'QR',
  recibido: null,
  cambio: null,
  pagado: null,
  segundosParaPagar: 600,
  cobro: { codigoQr: 'qr-de-prueba', urlPasarela: null, simulador: true },
});

class VentasFalso {
  readonly resultados = {
    value: signal<ProductoParaVenta[] | undefined>([MARTILLO, CABLE]),
    error: signal<unknown>(undefined),
    isLoading: signal(false),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
  buscado: Signal<string> = signal('');
  readonly registrar = vi.fn((_solicitud: SolicitudDeVenta): Promise<Venta> => Promise.resolve(venta()));
  readonly consultar = vi.fn((_id: number): Promise<Venta> => Promise.resolve(CON_QR));
  readonly cancelar = vi.fn((_id: number): Promise<Venta> => Promise.resolve({ ...CON_QR, estado: 'CANCELADO' }));
  readonly simular = vi.fn((): Promise<void> => Promise.resolve());
  readonly buscarCliente = vi.fn(
    (_correo: string): Promise<Comprador> => Promise.resolve({ idUsuario: 4, nombre: 'Ana Paz', correo: 'ana@mail.com' }),
  );
  readonly buscarClientesPorNombre = vi.fn(
    (_nombre: string): Promise<CompradoresEncontrados> =>
      Promise.resolve({ cuentas: [{ idUsuario: 7, nombre: 'Eva Rojas', correo: 'ev***@mail.com' }], hayMas: false }),
  );
  readonly precioDeHoy = vi.fn(
    (_id: number): Promise<PrecioDeHoy> => Promise.resolve({ precio: 90, precioNormal: null, descuento: null }),
  );
  productos(texto: Signal<string>) {
    this.buscado = texto;
    return this.resultados;
  }
}

const CON_CAJA: MiCaja = {
  caja: {
    idCaja: 5,
    cajero: 'Eva Rojas',
    propia: true,
    abierta: '2026-12-27T08:05:00',
    montoInicial: 100,
    sirveHoy: true,
    cerrada: null,
    cerradaPor: null,
    contado: null,
    diferencia: null,
    nota: null,
    totales: null,
    movimientos: [],
  },
};

class CajasFalso {
  readonly recurso = {
    value: signal<MiCaja | undefined>(undefined),
    error: signal<unknown>(undefined),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
  mia() {
    return this.recurso;
  }
}

// HU-23: «Nueva venta», armar la venta del mostrador y cobrarla
describe('VentaPage', () => {
  let harness: RouterTestingHarness;
  let ventas: VentasFalso;
  let cajas: CajasFalso;

  async function abrir(miCaja: MiCaja = CON_CAJA): Promise<void> {
    cajas = new CajasFalso();
    cajas.recurso.value.set(miCaja);
    TestBed.resetTestingModule();
    ventas = new VentasFalso();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'ventas/nueva', component: VentaPage },
          { path: 'ventas/:id', children: [] },
        ]),
        { provide: VentasService, useValue: ventas },
        { provide: CajasService, useValue: cajas },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/ventas/nueva');
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  const pantalla = (): HTMLElement => harness.routeNativeElement!;
  const lineas = (): HTMLElement[] => Array.from(pantalla().querySelectorAll<HTMLElement>('.linea'));
  const boton = (texto: string): HTMLButtonElement =>
    Array.from(pantalla().querySelectorAll<HTMLButtonElement>('button')).find(
      (cada) => cada.textContent?.trim() === texto,
    )!;

  async function tocarProducto(nombre: string): Promise<void> {
    const resultado = Array.from(pantalla().querySelectorAll<HTMLButtonElement>('.resultado')).find((cada) =>
      cada.textContent?.includes(nombre),
    )!;
    resultado.click();
    await harness.fixture.whenStable();
  }

  async function escribirCantidad(indice: number, texto: string): Promise<void> {
    const campo = lineas()[indice].querySelector<HTMLInputElement>('input')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  }

  async function escribirRecibido(texto: string): Promise<void> {
    const campo = pantalla().querySelector<HTMLInputElement>('#recibido')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  async function tocar(texto: string): Promise<void> {
    boton(texto).click();
    await harness.fixture.whenStable();
  }

  // HU-27 RF-3: sin caja, o con una de otro día, no se cobra en efectivo; con QR sí
  it('sin una caja de hoy lleva a abrirla y deja el QR', async () => {
    await abrir({ caja: null });
    await tocarProducto('Martillo');
    expect(pantalla().querySelector('#recibido')).toBeNull();
    expect(pantalla().querySelector('.sin-caja')?.textContent).toContain('primero abra su caja');
    expect(pantalla().querySelector('.a-caja')?.getAttribute('href')).toBe('/caja');
    expect(boton('Cobrar con QR')).toBeDefined();

    await abrir({ caja: { ...CON_CAJA.caja!, sirveHoy: false } });
    await tocarProducto('Martillo');
    expect(pantalla().querySelector('#recibido')).toBeNull();
    expect(pantalla().querySelector('.sin-caja')?.textContent).toContain('de otro día');
  });

  // HU-27 RF-3: la cerraron mientras armaba la venta
  it('si el servidor dice que no hay caja, la vuelve a mirar', async () => {
    await abrir();
    ventas.registrar.mockRejectedValue({ status: 409, detail: 'x', codigo: 'CAJA_SIN_ABRIR' });
    await tocarProducto('Martillo');
    await escribirRecibido('100');
    await tocar('Cobrar en efectivo');

    expect(pantalla().textContent).toContain('primero abra su caja');
    expect(cajas.recurso.reload).toHaveBeenCalled();
    expect(lineas()).toHaveLength(1);
  });

  // HU-23 RF-2: el mismo producto suma uno a su línea; otro, una línea nueva
  it('agregaYSumaUnaLineaPorProducto', async () => {
    await abrir();

    await tocarProducto('Martillo');
    await tocarProducto('Martillo');
    await tocarProducto('Cable');

    expect(lineas()).toHaveLength(2);
    expect(lineas()[0].querySelector<HTMLInputElement>('input')!.value).toBe('2');
    expect(lineas()[0].querySelector('.subtotal')?.textContent).toContain('170');
    expect(pantalla().querySelector('.total')?.textContent).toContain('174,50');
  });

  // HU-23 RF-3, RF-2: la línea que pide más de lo disponible se marca; los decimales según la unidad
  it('marcaLaLineaQuePasaDelDisponible', async () => {
    await abrir();
    await tocarProducto('Cable');

    await escribirCantidad(0, '3,5');
    expect(lineas()[0].classList).toContain('marcada');
    expect(lineas()[0].querySelector('.aviso-linea')?.textContent).toContain('hay 3 metros');

    await escribirCantidad(0, '2,5');
    expect(lineas()[0].classList).not.toContain('marcada');

    await tocarProducto('Martillo');
    await escribirCantidad(1, '1,5');
    expect(lineas()[1].querySelector('.aviso-linea')?.textContent).toContain('enteros');
    expect(boton('Cobrar en efectivo').getAttribute('aria-disabled')).toBe('true');
  });

  // HU-23 RF-4: consumidor final de entrada; con el correo, la cuenta del Cliente
  it('buscaAlCompradorPorCorreo', async () => {
    await abrir();
    expect(pantalla().querySelector('.comprador')?.textContent).toContain('Consumidor final');
    const correo = pantalla().querySelector<HTMLInputElement>('#texto-comprador')!;
    correo.value = ' ana@mail.com ';
    correo.dispatchEvent(new Event('input'));

    await tocar('Buscar');

    expect(ventas.buscarCliente).toHaveBeenCalledWith('ana@mail.com');
    expect(pantalla().querySelector('.comprador')?.textContent).toContain('Ana Paz');
    await tocarProducto('Martillo');
    await escribirRecibido('100');
    await tocar('Cobrar en efectivo');
    expect(ventas.registrar.mock.calls[0][0].idCliente).toBe(4);

    ventas.buscarCliente.mockRejectedValueOnce({ status: 404, detail: 'x', codigo: 'USUARIO_NO_ENCONTRADO' });
    await abrir();
    ventas.buscarCliente.mockRejectedValueOnce({ status: 404, detail: 'x', codigo: 'USUARIO_NO_ENCONTRADO' });
    const otro = pantalla().querySelector<HTMLInputElement>('#texto-comprador')!;
    otro.value = 'x@mail.com';
    otro.dispatchEvent(new Event('input'));
    await tocar('Buscar');
    expect(pantalla().querySelector('#error-comprador')?.textContent).toContain('No hay una cuenta de cliente activa');
  });

  // HU-23 RF-27: elegido por nombre, la venta va con su idCliente y «Volver a consumidor final» lo quita
  it('RF-27: elegido por nombre, la venta va con su idCliente y «Volver a consumidor final» lo quita', async () => {
    await abrir();
    await elegirPorNombre('eva');

    expect(ventas.buscarClientesPorNombre).toHaveBeenCalledWith('eva');
    expect(pantalla().querySelector('.comprador')?.textContent).toContain('Eva Rojas');
    expect(pantalla().querySelector('.comprador')?.textContent).toContain('ev***@mail.com');
    // Revisión de interfaz: el foco no se pierde al desaparecer el botón que se tocó
    expect(document.activeElement?.id).toBe('volver-consumidor-final');

    await tocar('Volver a consumidor final');
    expect(pantalla().querySelector('.comprador')?.textContent).toContain('Consumidor final');
    expect(document.activeElement?.id).toBe('texto-comprador');
    await elegirPorNombre('eva');
    await tocarProducto('Martillo');
    await escribirRecibido('100');
    await tocar('Cobrar en efectivo');
    expect(ventas.registrar.mock.calls[0][0].idCliente).toBe(7);
  });

  async function elegirPorNombre(nombre: string): Promise<void> {
    const texto = pantalla().querySelector<HTMLInputElement>('#texto-comprador')!;
    texto.value = nombre;
    texto.dispatchEvent(new Event('input'));
    await tocar('Buscar');
    pantalla().querySelector<HTMLButtonElement>('app-busqueda-de-comprador .resultado')!.click();
    await harness.fixture.whenStable();
  }

  // HU-23 RF-5: el cambio en vivo; con menos de lo debido no se registra
  it('calculaElCambioYNoDejaCobrarMenos', async () => {
    await abrir();
    await tocarProducto('Martillo');
    await tocarProducto('Cable');
    await escribirCantidad(1, '2,5');

    await escribirRecibido('100');
    expect(pantalla().querySelector('#cambio')?.textContent).toContain('3,75');

    await escribirRecibido('90');
    await tocar('Cobrar en efectivo');
    expect(pantalla().querySelector('#error-recibido')?.textContent).toContain('no alcanza');

    // Revisión de interfaz: más del tope no es «escriba con números»
    await escribirRecibido('100000000');
    await tocar('Cobrar en efectivo');
    expect(pantalla().querySelector('#error-recibido')?.textContent).toMatch(/admite hasta Bs\s999\.999,99/);
    expect(ventas.registrar).not.toHaveBeenCalled();
  });

  // HU-23 RF-40
  it('cobrar sin poder dice qué falta, y se va al corregirlo', async () => {
    await abrir();
    const aviso = (): string => pantalla().querySelector('.cobro [role=alert]')?.textContent?.trim() ?? '';
    for (const boton of ['Cobrar con QR', 'Cobrar en efectivo']) {
      await tocar(boton);
      expect(aviso()).toBe('Agregue al menos un producto.');
    }
    await tocarProducto('Martillo');
    expect(aviso()).toBe('');

    await escribirCantidad(0, '0');
    await tocar('Cobrar con QR');
    expect(aviso()).toBe('Corrija las cantidades marcadas.');
    expect(document.activeElement).toBe(lineas()[0].querySelector('input'));
    await escribirCantidad(0, '1');
    expect(aviso()).toBe('');
    expect(ventas.registrar).not.toHaveBeenCalled();
  });

  // HU-23 RF-39
  it('dice cuánto falta antes de cobrar, y el error se va al corregir', async () => {
    await abrir();
    await tocarProducto('Martillo');

    await escribirRecibido('70');
    expect(pantalla().querySelector('#cambio')?.textContent).toMatch(/Faltan\s+Bs\s15,00/);
    await tocar('Cobrar en efectivo');
    expect(pantalla().querySelector('#error-recibido')).not.toBeNull();

    await escribirRecibido('85');
    expect(pantalla().querySelector('#error-recibido')).toBeNull();
    expect(pantalla().querySelector('#cambio')?.textContent).toMatch(/Cambio\s+Bs\s0,00/);

    await escribirRecibido('');
    expect(pantalla().querySelector('#cambio')?.textContent?.trim()).toBe('');

    // También si lo que cambia es la venta
    await escribirCantidad(0, '2');
    await escribirRecibido('85');
    await tocar('Cobrar en efectivo');
    expect(pantalla().querySelector('#error-recibido')).not.toBeNull();
    await escribirCantidad(0, '1');
    expect(pantalla().querySelector('#error-recibido')).toBeNull();
    expect(pantalla().textContent).not.toContain('en la venta.');
  });

  describe('la búsqueda con el teclado', () => {
    const campo = () => pantalla().querySelector<HTMLInputElement>('#buscar-producto')!;
    const enter = async (texto: string) => {
      campo().value = texto;
      campo().dispatchEvent(new Event('input'));
      campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await harness.fixture.whenStable();
    };

    // HU-23 RF-38: la respuesta puede llegar después de Enter
    it('Enter busca ya y, si hay uno solo, lo agrega y limpia la búsqueda', async () => {
      await abrir();
      ventas.resultados.isLoading.set(true);
      await enter('mart');
      expect(ventas.buscado()).toBe('mart');
      expect(lineas()).toHaveLength(0);

      ventas.resultados.value.set([MARTILLO]);
      ventas.resultados.isLoading.set(false);
      await harness.fixture.whenStable();

      expect(lineas()).toHaveLength(1);
      expect(campo().value).toBe('');
      expect(ventas.buscado()).toBe('');
      expect(pantalla().textContent).toContain('Martillo: 1 en la venta.');

      await enter('mart');
      expect(lineas()).toHaveLength(1);
      expect(pantalla().textContent).toContain('Martillo: 2 en la venta.');
    });

    // HU-23 RF-38
    it('con varios no elige por su cuenta, y seguir escribiendo olvida el Enter', async () => {
      await abrir();
      await enter('m');
      expect(lineas()).toHaveLength(0);
      expect(pantalla().querySelector('.varios')?.textContent).toContain('Hay varios productos');

      ventas.resultados.isLoading.set(true);
      await enter('ma');
      campo().value = 'mar';
      campo().dispatchEvent(new Event('input'));
      ventas.resultados.value.set([MARTILLO]);
      ventas.resultados.isLoading.set(false);
      await harness.fixture.whenStable();
      expect(lineas()).toHaveLength(0);
      expect(pantalla().querySelector('.varios')?.textContent?.trim()).toBe('');
    });

    // HU-23 RF-38: vacío, o si la búsqueda falla
    it('sin texto o sin respuesta, Enter no agrega nada', async () => {
      await abrir();
      ventas.resultados.value.set([MARTILLO]);
      await enter('  ');
      expect(lineas()).toHaveLength(0);

      ventas.resultados.value.set(undefined);
      ventas.resultados.error.set(new Error('sin conexión'));
      await enter('mart');
      expect(lineas()).toHaveLength(0);
      expect(ventas.resultados.reload).not.toHaveBeenCalled();

      // Volvió la conexión: el mismo texto se busca otra vez
      await enter('mart');
      expect(ventas.resultados.reload).toHaveBeenCalledTimes(1);
    });

    // HU-23 RF-38
    it('dejar Enter apretado no agrega de más', async () => {
      await abrir();
      ventas.resultados.value.set([MARTILLO]);
      campo().value = 'mart';
      campo().dispatchEvent(new Event('input'));
      campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }));
      await harness.fixture.whenStable();
      expect(lineas()).toHaveLength(0);
    });

    // HU-23 RF-37
    it('con mouse, el foco empieza en la búsqueda y vuelve ahí al tocar un producto; con el dedo no', async () => {
      const puntero = (fino: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: fino }));
      try {
        puntero(true);
        await abrir();
        document.body.appendChild(harness.fixture.nativeElement);
        await tocarProducto('Martillo');
        expect(document.activeElement).toBe(campo());

        puntero(false);
        await abrir();
        document.body.appendChild(harness.fixture.nativeElement);
        await tocarProducto('Martillo');
        expect(document.activeElement).not.toBe(campo());
      } finally {
        vi.unstubAllGlobals();
        (harness.fixture.nativeElement as HTMLElement).remove();
      }
    });
  });

  // HU-23 RF-5 (/code-review): 85 + 8,46 da 93,46000000000001 sumando con decimales de JavaScript; lo recibido
  // justo, igual al total, se acepta con cambio cero
  it('aceptaLoRecibidoIgualAlTotalSinErrorDeRedondeo', async () => {
    await abrir();
    await tocarProducto('Martillo');
    await tocarProducto('Cable');
    await escribirCantidad(1, '1,88');
    await escribirRecibido('93,46');
    expect(pantalla().querySelector('#cambio strong')?.textContent?.trim()).toMatch(/^Bs\s0,00$/);

    await tocar('Cobrar en efectivo');

    expect(ventas.registrar).toHaveBeenCalledWith(expect.objectContaining({ recibido: 93.46, totalEsperado: 93.46 }));
  });

  // HU-23 RF-14 (/code-review): el subtotal redondea medio centavo hacia arriba, como el servidor (HALF_UP). 4,50 ×
  // 0,69 = 3,105 es 3,11; con decimales de JavaScript daba 3,10 y el servidor respondía TOTAL_CAMBIADO siempre
  it('redondeaElMedioCentavoComoElServidor', async () => {
    await abrir();
    await tocarProducto('Martillo');
    await tocarProducto('Cable');
    await escribirCantidad(1, '0,69');
    await escribirRecibido('100');

    await tocar('Cobrar en efectivo');

    expect(ventas.registrar).toHaveBeenCalledWith(expect.objectContaining({ totalEsperado: 88.11 }));
  });

  // HU-24 RF-11: la línea y el resultado de la búsqueda con descuento
  it('RF-11: la línea con descuento', async () => {
    await abrir();
    ventas.resultados.value.set([MARTILLO, CABLE_CON_DESCUENTO]);
    await harness.fixture.whenStable();
    const resultado = Array.from(pantalla().querySelectorAll<HTMLElement>('.resultado')).find((cada) =>
      cada.textContent?.includes('Cable'),
    )!;
    expect(resultado.querySelector('s')?.textContent).toContain('4,50');

    await tocarProducto('Cable');

    expect(lineas()[0].querySelector('s')?.textContent).toContain('4,50');
    expect(lineas()[0].querySelector('.cobrado')?.textContent).toContain('3,83');
    expect(lineas()[0].querySelector('.marca')?.textContent?.trim()).toBe('−15 %');
  });

  // HU-24 RF-15: la pantalla calcula con el precio con descuento, igual que el servidor: 3,83 × 0,69 = 2,6427 → 2,64
  it('RF-15: el total con el precio con descuento coincide con el del servidor', async () => {
    await abrir();
    ventas.resultados.value.set([CABLE_CON_DESCUENTO]);
    await harness.fixture.whenStable();
    await tocarProducto('Cable');
    await escribirCantidad(0, '0,69');
    await escribirRecibido('10');

    await tocar('Cobrar en efectivo');

    expect(ventas.registrar).toHaveBeenCalledWith(expect.objectContaining({ totalEsperado: 2.64 }));
  });

  // HU-24 RF-16: un descuento que empezó mientras se armaba la venta da TOTAL_CAMBIADO; se trae el precio con descuento
  it('RF-16: ante TOTAL_CAMBIADO trae otra vez el precio con descuento', async () => {
    await abrir();
    await tocarProducto('Cable');
    await escribirRecibido('10');
    ventas.precioDeHoy.mockResolvedValueOnce({ precio: 3.83, precioNormal: 4.5, descuento: 15 });
    ventas.registrar.mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'TOTAL_CAMBIADO', total: 3.83 });

    await tocar('Cobrar en efectivo');
    await harness.fixture.whenStable();

    expect(lineas()[0].querySelector('.cobrado')?.textContent).toContain('3,83');
    expect(lineas()[0].querySelector('s')?.textContent).toContain('4,50');
    expect(pantalla().querySelector('.aviso')?.textContent).toContain('Cambió un precio');
  });

  // HU-23 RF-6: en efectivo registra con el total que se vio y va al comprobante
  it('enEfectivoVaAlComprobante', async () => {
    await abrir();
    await tocarProducto('Martillo');
    await tocarProducto('Cable');
    await escribirCantidad(1, '2,5');
    await escribirRecibido('100');

    await tocar('Cobrar en efectivo');

    expect(ventas.registrar).toHaveBeenCalledWith({
      lineas: [
        { idProducto: 1, cantidad: 1 },
        { idProducto: 2, cantidad: 2.5 },
      ],
      idCliente: null,
      medio: 'EFECTIVO',
      recibido: 100,
      totalEsperado: 96.25,
    });
    expect(TestBed.inject(Router).url).toBe('/ventas/31');
  });

  // HU-23 RF-7, RF-8: con QR muestra el código; «Ya pagó» consulta y, pagada, va al comprobante
  it('conQrMuestraElQrYConsulta', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');

    await tocar('Cobrar con QR');

    expect(ventas.registrar.mock.calls[0][0]).toMatchObject({ medio: 'QR', recibido: null });
    expect(pantalla().querySelector('app-codigo-qr')).not.toBeNull();
    expect(pantalla().querySelector('.tiempo')?.textContent).toContain('10:00');
    // Con el QR a la vista, la venta no se cambia
    expect(lineas()[0].querySelector('.quitar')?.getAttribute('aria-disabled')).toBe('true');

    await tocar('Ya pagó');
    expect(ventas.consultar).toHaveBeenCalledWith(31);
    expect(pantalla().querySelector('.estado')?.textContent).toContain('Todavía no llegó el pago');

    ventas.consultar.mockResolvedValueOnce(venta({ medio: 'QR' }));
    await tocar('Ya pagó');
    expect(TestBed.inject(Router).url).toBe('/ventas/31');
  });

  // HU-23 RF-9: cancelar el QR deja las mismas líneas para cobrar de otra forma
  it('cancelarDejaLasLineas', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');
    await tocar('Cobrar con QR');

    await tocar('Cancelar venta');

    expect(ventas.cancelar).toHaveBeenCalledWith(31);
    expect(pantalla().querySelector('app-codigo-qr')).toBeNull();
    expect(lineas()).toHaveLength(1);
    expect(boton('Cobrar en efectivo').getAttribute('aria-disabled')).toBeNull();
    expect(pantalla().querySelector('.aviso')?.textContent).toContain('Se canceló el cobro con QR');
  });

  // HU-23 RF-12, RF-14: cada línea rechazada dice por qué y cuánto hay; si cambió un precio, se trae el de hoy
  it('marcaLasLineasRechazadas', async () => {
    await abrir();
    await tocarProducto('Martillo');
    await tocarProducto('Cable');
    await escribirRecibido('200');
    const rechazo: ErrorApi = {
      status: 409,
      detail: 'x',
      codigo: 'STOCK_INSUFICIENTE',
      lineas: [{ idProducto: 2, motivo: 'NO_ALCANZA', disponible: 0.5 }],
    };
    ventas.registrar.mockRejectedValueOnce(rechazo);

    await tocar('Cobrar en efectivo');

    expect(lineas()[1].classList).toContain('marcada');
    expect(lineas()[1].querySelector('.aviso-linea')?.textContent).toContain('hay 0,5 metros');
    expect(pantalla().querySelector('.aviso')?.textContent).toContain('Corrija los marcados');
    // La primera línea marcada recibe el foco (revisión de interfaz)
    await harness.fixture.whenStable();
    expect(document.activeElement?.id).toBe('cantidad-2');

    ventas.registrar.mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'TOTAL_CAMBIADO', total: 94.5 });
    await escribirCantidad(1, '0,5');
    await tocar('Cobrar en efectivo');
    await harness.fixture.whenStable();
    expect(ventas.precioDeHoy).toHaveBeenCalledTimes(2);
    expect(lineas()[0].querySelector('.precio')?.textContent).toContain('90');
    expect(pantalla().querySelector('.aviso')?.textContent).toContain('Cambió un precio');
  });

  // HU-23 (casos límite): si el sistema de pago no generó el QR, la venta ya se canceló y las líneas siguen
  it('siNoSeGeneraElQrQuedanLasLineas', async () => {
    await abrir();
    ventas.registrar.mockRejectedValueOnce({ status: 503, detail: 'x', codigo: 'COBRO_NO_DISPONIBLE' });
    await tocarProducto('Martillo');

    await tocar('Cobrar con QR');

    expect(pantalla().querySelector('app-codigo-qr')).toBeNull();
    expect(lineas()).toHaveLength(1);
    expect(pantalla().querySelector('.aviso')?.textContent).toContain('No pudimos generar el cobro');
  });

  // HU-23 (casos límite): un segundo toque mientras espera no registra dos veces
  it('unSegundoToqueNoRegistraDosVeces', async () => {
    await abrir();
    let terminar!: (venta: Venta) => void;
    ventas.registrar.mockReturnValueOnce(new Promise((resuelve) => (terminar = resuelve)));
    await tocarProducto('Martillo');
    await escribirRecibido('100');

    boton('Cobrar en efectivo').click();
    boton('Cobrar en efectivo').click();
    await harness.fixture.whenStable().catch(() => undefined);

    expect(ventas.registrar).toHaveBeenCalledTimes(1);
    terminar(venta());
    await harness.fixture.whenStable();
  });

  // --- RF-31, RF-33 (auditoría): salir de la venta y cancelar el QR ---

  const pagina = (): VentaPage => harness.routeDebugElement!.componentInstance as VentaPage;
  const dialogo = (): HTMLDialogElement => pantalla().querySelector('app-dialogo-confirmacion dialog')!;

  async function preguntaAlSalir(): Promise<{ pregunta: boolean; texto: string }> {
    if (!pagina().tieneCambiosSinGuardar()) {
      return { pregunta: false, texto: '' };
    }
    const respuesta = pagina().confirmarSalida();
    await harness.fixture.whenStable();
    const texto = dialogo().textContent?.replace(/\s+/g, ' ') ?? '';
    dialogo().querySelector<HTMLButtonElement>('button.secundario')!.click();
    await respuesta;
    return { pregunta: true, texto };
  }

  it('RF-33: sin líneas no pregunta al salir', async () => {
    await abrir();

    expect((await preguntaAlSalir()).pregunta).toBe(false);
  });

  it('RF-33: con líneas armadas pregunta, y «Seguir con la venta» se queda', async () => {
    await abrir();
    await tocarProducto('Martillo');

    const respuesta = pagina().confirmarSalida();
    await harness.fixture.whenStable();
    expect(dialogo().textContent).toContain('La venta no se cobró');
    const seguir = dialogo().querySelector<HTMLButtonElement>('button.secundario')!;
    expect(seguir.textContent?.trim()).toBe('Seguir con la venta');
    seguir.click();

    expect(await respuesta).toBe(false);
    expect(lineas()).toHaveLength(1);
  });

  it('RF-33: con el QR a la vista pregunta con su propio texto', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');
    await tocar('Cobrar con QR');

    const { pregunta, texto } = await preguntaAlSalir();

    expect(pregunta).toBe(true);
    expect(texto).toContain('Hay un cobro con QR en curso');
    expect(texto).toContain('sigue esperando el pago hasta que venza a los 10 minutos');
  });

  it('RF-33: después de cobrar en efectivo va al comprobante sin preguntar', async () => {
    await abrir();
    await tocarProducto('Martillo');
    await escribirRecibido('100');
    const componente = pagina();

    await tocar('Cobrar en efectivo');

    expect(componente.tieneCambiosSinGuardar()).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/ventas/31');
  });

  it('RF-33: con el QR pagado va al comprobante sin preguntar', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');
    await tocar('Cobrar con QR');
    ventas.consultar.mockResolvedValueOnce(venta({ medio: 'QR' }));
    const componente = pagina();

    await tocar('Ya pagó');

    expect(componente.tieneCambiosSinGuardar()).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/ventas/31');
  });

  // HU-26 (revisión de código): se pagó y volvió todo con la pantalla dormida
  it('una venta con QR pagada y ya devuelta va al comprobante, no a cobrar otra vez', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');
    await tocar('Cobrar con QR');
    ventas.consultar.mockResolvedValueOnce(venta({ medio: 'QR', estado: 'DEVUELTO', devuelto: 96.25 }));
    const componente = pagina();

    await tocar('Ya pagó');

    expect(componente.tieneCambiosSinGuardar()).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/ventas/31');
  });

  it('RF-33: al cerrar la pestaña con líneas, beforeunload se cancela', async () => {
    await abrir();
    const sinLineas = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(sinLineas);
    expect(sinLineas.defaultPrevented).toBe(false);

    await tocarProducto('Martillo');
    const conLineas = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(conLineas);

    expect(conLineas.defaultPrevented).toBe(true);
  });

  it('RF-31: si al cancelar el pago ya llegó (409), va al comprobante', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');
    await tocar('Cobrar con QR');
    ventas.cancelar.mockRejectedValueOnce({ status: 409, codigo: 'PEDIDO_NO_PENDIENTE', detail: 'x' } as ErrorApi);
    ventas.consultar.mockResolvedValueOnce(venta({ medio: 'QR' }));

    await tocar('Cancelar venta');

    expect(TestBed.inject(Router).url).toBe('/ventas/31');
  });

  it('RF-31: «Cancelar venta» dice «Cancelando…» mientras espera', async () => {
    await abrir();
    ventas.registrar.mockResolvedValueOnce(CON_QR);
    await tocarProducto('Martillo');
    await tocar('Cobrar con QR');
    let responder!: (venta: Venta) => void;
    ventas.cancelar.mockReturnValueOnce(new Promise((resolver) => (responder = resolver)));

    boton('Cancelar venta').click();
    await harness.fixture.whenStable();
    expect(boton('Cancelando…')).toBeDefined();
    expect(boton('Cancelando…').getAttribute('aria-disabled')).toBe('true');

    responder({ ...CON_QR, estado: 'CANCELADO' });
    await harness.fixture.whenStable();
    expect(pantalla().querySelector('app-codigo-qr')).toBeNull();
  });
});
