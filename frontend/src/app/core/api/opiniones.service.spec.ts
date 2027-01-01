import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OpinionesService } from './opiniones.service';

// HU-35
describe('OpinionesService', () => {
  let servicio: OpinionesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(OpinionesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('las del producto, por página; con null no pide nada', () => {
    const id = signal<number | null>(null);
    TestBed.runInInjectionContext(() => servicio.delProducto(id, signal(1)));
    TestBed.tick();
    id.set(7);
    TestBed.tick();

    http.expectOne('/api/productos/7/opiniones?pagina=1');
  });

  it('la propia y la gestión', () => {
    TestBed.runInInjectionContext(() => {
      servicio.mia(signal(7));
      servicio.gestion(signal('OCULTAS'), signal(0));
    });
    TestBed.tick();

    http.expectOne('/api/opiniones/7');
    http.expectOne('/api/gestion/opiniones?filtro=OCULTAS&pagina=0');
  });

  it('las escrituras', async () => {
    const todas = [
      servicio.opinar(7, { estrellas: 4, comentario: 'x' }),
      servicio.borrar(7),
      servicio.ocultar(1, true),
      servicio.responder(1, 'Gracias'),
    ];
    const casos: [string, string, unknown][] = [
      ['PUT', '/api/opiniones/7', { estrellas: 4, comentario: 'x' }],
      ['DELETE', '/api/opiniones/7', null],
      ['PUT', '/api/gestion/opiniones/1/oculta', { oculta: true }],
      ['PUT', '/api/gestion/opiniones/1/respuesta', { respuesta: 'Gracias' }],
    ];
    for (const [method, url, cuerpo] of casos) {
      const pedido = http.expectOne({ method, url });
      expect(pedido.request.body).toEqual(cuerpo);
      pedido.flush({});
    }
    await Promise.all(todas);
  });
});
