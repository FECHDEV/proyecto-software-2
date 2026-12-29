import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TiendaService } from '../../core/api/tienda.service';
import { DatosDeTienda } from '../../core/modelos/datos-tienda';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { PieDePagina } from './pie-de-pagina';

// HU-33 RF-6, RF-7, RF-10
describe('PieDePagina', () => {
  function crear(datos?: DatosDeTienda): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: TiendaService, useValue: { datos: recurso(datos) } }],
    });
    const fijo = TestBed.createComponent(PieDePagina);
    fijo.detectChanges();
    return fijo.nativeElement as HTMLElement;
  }

  it('muestra la dirección, el horario, el WhatsApp y la ayuda', () => {
    const pie = crear({ direccion: 'Calle 1', horario: 'De 8 a 18', whatsapp: '70012345' });

    expect(pie.textContent).toContain('Calle 1');
    expect(pie.textContent).toContain('De 8 a 18');
    const chat = pie.querySelector<HTMLAnchorElement>('a[href="https://wa.me/59170012345"]');
    expect(chat?.target).toBe('_blank');
    expect(pie.querySelector('a[href="/ayuda"]')).not.toBeNull();
  });

  it('lo que no está cargado no aparece', () => {
    const pie = crear({ direccion: null, horario: 'De 8 a 18', whatsapp: null });

    expect(pie.textContent).not.toContain('Dirección');
    expect(pie.textContent).not.toContain('WhatsApp');
    expect(pie.textContent).toContain('Horario');
  });

  it('sin datos, o si no cargaron, quedan la marca y la ayuda', () => {
    const pie = crear();

    expect(pie.querySelector('dl')).toBeNull();
    expect(pie.textContent).toContain('Tienda Montero');
    expect(pie.querySelector('a[href="/ayuda"]')).not.toBeNull();
  });
});
