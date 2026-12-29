import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DatosDeCompra } from '../modelos/compra';
import { ComprasService } from './compras.service';
import { ProveedoresService } from './proveedores.service';

// HU-32: llamadas a /api/compras y /api/proveedores (ComprasIntegracionTest)
describe('ComprasService y ProveedoresService', () => {
  let compras: ComprasService;
  let proveedores: ProveedoresService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    compras = TestBed.inject(ComprasService);
    proveedores = TestBed.inject(ProveedoresService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee la lista con sus filtros, los productos, una compra y los proveedores', () => {
    TestBed.runInInjectionContext(() => {
      compras.lista(signal({ proveedor: null, estado: null, pagina: 0 }));
      compras.lista(signal({ proveedor: 3, estado: 'VENCIDAS' as const, pagina: 2 }));
      compras.productos(signal(' martillo '));
      compras.compra(signal(9));
      proveedores.lista();
    });
    TestBed.tick();

    http.expectOne('/api/compras');
    http.expectOne('/api/compras?proveedor=3&estado=VENCIDAS&pagina=2');
    http.expectOne('/api/compras/productos?texto=martillo');
    http.expectOne('/api/compras/9');
    http.expectOne('/api/proveedores');
  });

  it('sin texto, o sin un número de compra, no pide nada', () => {
    TestBed.runInInjectionContext(() => {
      compras.productos(signal('  '));
      compras.compra(signal(null));
    });
    TestBed.tick();
  });

  it('registra, paga y anula', () => {
    const datos = { idProveedor: 3, credito: true } as DatosDeCompra;
    void compras.registrar(datos);
    expect(http.expectOne({ method: 'POST', url: '/api/compras' }).request.body).toBe(datos);

    void compras.pagar(9, { medio: 'EFECTIVO', comprobante: null, idCaja: 5 });
    expect(http.expectOne({ method: 'POST', url: '/api/compras/9/pago' }).request.body).toEqual({
      medio: 'EFECTIVO',
      comprobante: null,
      idCaja: 5,
    });

    void compras.anular(9, 'Mal cargada');
    expect(http.expectOne({ method: 'POST', url: '/api/compras/9/anulacion' }).request.body).toEqual({ motivo: 'Mal cargada' });
  });

  it('crea, edita y desactiva un proveedor', () => {
    const datos = { nombre: 'Aceros', contacto: null, telefono: null, nit: null, nota: null };
    void proveedores.crear(datos);
    expect(http.expectOne({ method: 'POST', url: '/api/proveedores' }).request.body).toEqual(datos);
    void proveedores.editar(3, datos);
    expect(http.expectOne({ method: 'PUT', url: '/api/proveedores/3' }).request.body).toEqual(datos);
    void proveedores.cambiarActivo(3, false);
    expect(http.expectOne({ method: 'PUT', url: '/api/proveedores/3/activo' }).request.body).toEqual({ activo: false });
  });
});
