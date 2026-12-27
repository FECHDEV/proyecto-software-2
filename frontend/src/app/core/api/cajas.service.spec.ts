import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CajasService } from './cajas.service';

// HU-27: llamadas a /api/cajas (CajaIntegracionTest)
describe('CajasService', () => {
  let servicio: CajasService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(CajasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee la propia, las abiertas, la lista y una', () => {
    TestBed.runInInjectionContext(() => {
      servicio.mia(signal(true));
      servicio.abiertas(signal(true));
      servicio.lista(signal(2));
      servicio.caja(signal(5));
    });
    TestBed.tick();

    http.expectOne('/api/cajas/mia');
    http.expectOne('/api/cajas/abiertas');
    http.expectOne('/api/cajas?pagina=2');
    http.expectOne('/api/cajas/5');
  });

  it('sin permiso, o sin un número de caja, no pide nada', () => {
    TestBed.runInInjectionContext(() => {
      servicio.mia(signal(false));
      servicio.abiertas(signal(false));
      servicio.caja(signal(null));
    });
    TestBed.tick();
  });

  it('abre, anota y cierra', () => {
    void servicio.abrir(100.5);
    const apertura = http.expectOne('/api/cajas');
    expect(apertura.request.method).toBe('POST');
    expect(apertura.request.body).toEqual({ montoInicial: 100.5 });

    void servicio.anotar(5, { tipo: 'RETIRO', monto: 50, motivo: 'Banco' });
    expect(http.expectOne('/api/cajas/5/movimientos').request.body).toEqual({ tipo: 'RETIRO', monto: 50, motivo: 'Banco' });

    void servicio.cerrar(5, 270, null);
    expect(http.expectOne('/api/cajas/5/cierre').request.body).toEqual({ contado: 270, nota: null });
  });
});
