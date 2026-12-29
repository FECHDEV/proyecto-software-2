import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FichaDePedido, FiltrosDeDespacho } from '../modelos/despacho';
import { DespachoService } from './despacho.service';

// Copia de lo que responde DespachoController (DespachoIntegracionTest)
const FICHA: FichaDePedido = {
  idPedido: 12,
  estado: 'ENTREGADO',
  lineas: [{ idProducto: 7, nombre: 'Martillo', unidad: 'UNIDAD', precio: 85.5, precioNormal: null, descuento: null, descontado: null, cantidad: 2, subtotal: 171 }],
  total: 171,
  nombreRetira: 'José Pérez',
  telefonoRetira: '70000000',
  nota: null,
  confirmado: '2026-10-21T10:00:00',
  pagado: '2026-10-21T10:05:00',
  entregado: '2026-10-21T16:40:00',
  entregadoPor: 'Eva Paz',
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

const PAGINA = { contenido: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 };
const DE_ENTRADA: FiltrosDeDespacho = { estado: 'POR_ENTREGAR', canal: 'TODOS', texto: '', pagina: 0 };

// HU-17: llamadas a /api/despacho/pedidos
describe('DespachoService', () => {
  let servicio: DespachoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(DespachoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // HU-17 RF-1 a RF-3: «Por entregar» es lo de entrada y no viaja; lo demás, solo si filtra
  it('pide la lista solo con los filtros que filtran', () => {
    TestBed.runInInjectionContext(() => servicio.lista(signal(DE_ENTRADA)));
    TestBed.tick();
    const deEntrada = http.expectOne((pedido) => pedido.url === '/api/despacho/pedidos');
    expect(deEntrada.request.params.keys()).toEqual([]);
    deEntrada.flush(PAGINA);

    TestBed.runInInjectionContext(() => servicio.lista(signal<FiltrosDeDespacho>({ estado: 'TODOS', canal: 'TODOS', texto: ' josé ', pagina: 2 })));
    TestBed.tick();
    const conFiltros = http.expectOne((pedido) => pedido.url === '/api/despacho/pedidos');
    expect(conFiltros.request.params.get('estado')).toBe('TODOS');
    expect(conFiltros.request.params.get('texto')).toBe('josé');
    expect(conFiltros.request.params.get('pagina')).toBe('2');
    conFiltros.flush(PAGINA);
  });

  // HU-17 RF-4
  it('lee la ficha, y nada sin id', () => {
    const id = signal<number | null>(null);
    TestBed.runInInjectionContext(() => servicio.ficha(id));
    TestBed.tick();
    http.expectNone(() => true);

    id.set(12);
    TestBed.tick();
    http.expectOne('/api/despacho/pedidos/12').flush(FICHA);
  });

  // HU-17 RF-6
  it('registra la entrega y devuelve la ficha', async () => {
    const respuesta = servicio.entregar(12, { codigo: '482135' });
    const pedido = http.expectOne('/api/despacho/pedidos/12/entrega');
    expect(pedido.request.method).toBe('POST');
    pedido.flush(FICHA);

    expect(await respuesta).toEqual(FICHA);
  });

  // HU-17 RF-7: el rechazo llega con su código
  it('un rechazo de la entrega trae el código', async () => {
    const respuesta = servicio.entregar(12, { codigo: '482135' });
    http
      .expectOne('/api/despacho/pedidos/12/entrega')
      .flush({ status: 409, detail: 'x', codigo: 'PEDIDO_NO_ENTREGABLE' }, { status: 409, statusText: 'Conflict' });

    await expect(respuesta).rejects.toMatchObject({ status: 409, codigo: 'PEDIDO_NO_ENTREGABLE' });
  });

  // HU-28 RF-5
  it('marca listo un pedido', async () => {
    const respuesta = servicio.marcarListo(12);
    const pedido = http.expectOne('/api/despacho/pedidos/12/listo');
    expect(pedido.request.method).toBe('POST');
    pedido.flush(FICHA);

    expect(await respuesta).toEqual(FICHA);
  });

  // HU-25 RF-4
  it('registra la devolución con sus datos', async () => {
    const datos = { medio: 'TRANSFERENCIA', comprobante: '778812', idCaja: null, nota: null } as const;
    const respuesta = servicio.devolver(12, datos);
    const pedido = http.expectOne('/api/despacho/pedidos/12/devolucion');
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(datos);
    pedido.flush(FICHA);

    expect(await respuesta).toEqual(FICHA);
  });

  // HU-26 RF-4
  it('registra los productos devueltos', async () => {
    const datos = {
      devolucionesVistas: 0,
      lineas: [{ idProducto: 7, cantidad: 1, vuelveALaVenta: true }],
      motivo: 'No le servía',
      medio: 'EFECTIVO',
      comprobante: null,
      idCaja: 5,
    } as const;
    const respuesta = servicio.devolverProductos(12, { ...datos, lineas: [...datos.lineas] });
    const pedido = http.expectOne('/api/despacho/pedidos/12/devoluciones');
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(datos);
    pedido.flush(FICHA);
    expect(await respuesta).toEqual(FICHA);
  });

  // HU-31 RF-9
  it('registra la salida de un envío', async () => {
    const datos = { transporte: 'Luis Rojas', telefono: '71234567', lugar: null };
    const respuesta = servicio.enviar(12, datos);
    const pedido = http.expectOne('/api/despacho/pedidos/12/envio');
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(datos);
    pedido.flush(FICHA);
    expect(await respuesta).toEqual(FICHA);
  });
});
