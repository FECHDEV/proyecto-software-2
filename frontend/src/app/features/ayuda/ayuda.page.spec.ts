import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TiendaService } from '../../core/api/tienda.service';
import { DatosDeTienda } from '../../core/modelos/datos-tienda';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { AyudaPage } from './ayuda.page';

// HU-33 RF-9, RF-10
describe('AyudaPage', () => {
  function crear(datos = recurso<DatosDeTienda>()): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: TiendaService, useValue: { datos } }],
    });
    const fijo = TestBed.createComponent(AyudaPage);
    fijo.detectChanges();
    return fijo.nativeElement as HTMLElement;
  }

  it('muestra los datos de la tienda y las dudas frecuentes', () => {
    const pantalla = crear(recurso<DatosDeTienda>({ direccion: 'Calle 1', horario: null, whatsapp: null }));

    expect(pantalla.textContent).toContain('Calle 1');
    const titulos = Array.from(pantalla.querySelectorAll('h2')).map((cada) => cada.textContent);
    expect(titulos).toEqual([
      'La tienda',
      '¿Cómo compro?',
      '¿Cómo pago?',
      '¿Cómo retiro mi pedido?',
      '¿Hacen envíos?',
      '¿Puedo cancelar un pedido?',
      'Pagué y el pedido no figura pagado',
      '¿Puedo devolver un producto?',
      '¿Puedo opinar sobre lo que compré?',
    ]);
  });

  it('sin nada cargado lo dice', () => {
    expect(
      crear(recurso<DatosDeTienda>({ direccion: null, horario: null, whatsapp: null })).textContent,
    ).toContain('Todavía no publicamos');
  });

  it('si no cargaron, ofrece reintentar y las dudas siguen', () => {
    const datos = recurso<DatosDeTienda>();
    datos.error.set(new Error('sin conexión'));
    const pantalla = crear(datos);

    expect(pantalla.textContent).toContain('¿Cómo compro?');
    pantalla.querySelector('button')?.click();
    expect(datos.reload).toHaveBeenCalled();
  });
});
