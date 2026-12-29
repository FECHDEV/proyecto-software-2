import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { enlaceDeWhatsapp } from '../modelos/datos-tienda';
import { TiendaService } from './tienda.service';

const DATOS = { direccion: 'Calle 1', horario: null, whatsapp: '70012345' };

describe('TiendaService', () => {
  // HU-33 RF-3
  it('al guardar, toda la aplicación ve los datos nuevos sin pedirlos otra vez', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const servicio = TestBed.inject(TiendaService);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http.expectOne('/api/tienda').flush({ direccion: null, horario: null, whatsapp: null });

    const guardado = servicio.guardar(DATOS);
    const pedido = http.expectOne('/api/gestion/tienda');
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual(DATOS);
    pedido.flush(DATOS);

    await guardado;
    expect(servicio.datos.value()).toEqual(DATOS);
    http.verify();
  });

  // HU-33 RF-7, RF-8
  it('el enlace abre el chat con el 591 y el mensaje escapado', () => {
    expect(enlaceDeWhatsapp('70012345')).toBe('https://wa.me/59170012345');
    expect(enlaceDeWhatsapp('70012345', 'Pedido N.º 12 & más')).toBe(
      'https://wa.me/59170012345?text=Pedido%20N.%C2%BA%2012%20%26%20m%C3%A1s',
    );
  });
});
