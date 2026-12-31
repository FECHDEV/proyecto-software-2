import { signal, Signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { OpinionesService } from '../../core/api/opiniones.service';
import { MiOpinion, Opinion, ResumenDeOpiniones } from '../../core/modelos/opinion';
import { Pagina } from '../../core/modelos/pagina';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { OpinionesDelProducto } from './opiniones-del-producto';

const DE_ANA: Opinion = {
  idOpinion: 1, autor: 'Ana P.', estrellas: 4, comentario: 'Buen peso', fecha: '2026-12-30T10:00:00', editada: true,
  variante: '13 mm', respuesta: '¡Gracias!',
};
const PUEDE: MiOpinion = { idProducto: 7, producto: 'Martillo', imagen: null, puedeOpinar: true, opinion: null };

// HU-35: las opiniones en la página del producto
describe('OpinionesDelProducto', () => {
  let fijo: ComponentFixture<OpinionesDelProducto>;
  let lista: ReturnType<typeof recurso<Pagina<Opinion>>>;
  let mia: ReturnType<typeof recurso<MiOpinion>>;
  let pedidos: { lista: Signal<number | null>; mia: Signal<number | null>; pagina: Signal<number> };

  function crear(opciones: { resumen?: ResumenDeOpiniones | null; rol?: Rol | null; paginas?: number } = {}) {
    TestBed.resetTestingModule();
    const { resumen = { promedio: 4, cantidad: 1 }, rol = null, paginas = 1 } = opciones;
    lista = recurso<Pagina<Opinion>>({ contenido: [DE_ANA], pagina: 0, tamano: 10, totalElementos: 1, totalPaginas: paginas });
    mia = recurso<MiOpinion>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SesionService, useValue: { rol: signal(rol) } },
        {
          provide: OpinionesService,
          useValue: {
            delProducto: (id: Signal<number | null>, pagina: Signal<number>) => {
              pedidos = { ...pedidos, lista: id, pagina };
              return lista;
            },
            mia: (id: Signal<number | null>) => {
              pedidos = { ...pedidos, mia: id };
              return mia;
            },
          },
        },
      ],
    });
    fijo = TestBed.createComponent(OpinionesDelProducto);
    fijo.componentRef.setInput('idProducto', 7);
    fijo.componentRef.setInput('resumen', resumen);
    fijo.detectChanges();
  }

  const pantalla = () => fijo.nativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');

  // RF-7, RF-8
  it('muestra el promedio y cada opinión con su respuesta', () => {
    crear();

    expect(pantalla().querySelector('.resumen')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('4,01 opinión');
    for (const parte of ['Ana P.', '30/12/2026 · Editada', 'Buen peso', 'Respuesta de la tienda', '¡Gracias!']) {
      expect(texto()).toContain(parte);
    }
    expect(pantalla().querySelector('li app-estrellas')?.getAttribute('aria-label')).toBe('4 de 5 estrellas');
  });

  // RF-9
  it('en un grupo dice qué variante compró', () => {
    crear();
    expect(texto()).toContain('Compró: 13 mm');

    lista.value.update((pagina) => ({ ...pagina!, contenido: [{ ...DE_ANA, variante: null }] }));
    fijo.detectChanges();
    expect(texto()).not.toContain('Compró:');
  });

  // RF-10
  it('sin opiniones lo dice y no las pide', () => {
    crear({ resumen: null });

    expect(texto()).toContain('Todavía no hay opiniones de este producto.');
    expect(pantalla().querySelector('ul')).toBeNull();
    expect(pedidos.lista()).toBeNull();
  });

  // RF-5
  it('ofrece opinar solo al Cliente que puede', () => {
    crear();
    expect(pedidos.mia()).toBeNull();

    crear({ rol: 'CLIENTE' });
    expect(pedidos.mia()).toBe(7);
    expect(pantalla().querySelector('.opinar')).toBeNull();

    mia.value.set(PUEDE);
    fijo.detectChanges();
    expect(pantalla().querySelector('.opinar')?.textContent).toBe('Opinar');
    expect(pantalla().querySelector('.opinar')?.getAttribute('href')).toBe('/opinar/7');

    mia.value.set({ ...PUEDE, opinion: { estrellas: 4, comentario: null, oculta: false, respuesta: null } });
    fijo.detectChanges();
    expect(pantalla().querySelector('.opinar')?.textContent).toBe('Cambiar su opinión');

    mia.value.set({ ...PUEDE, puedeOpinar: false });
    fijo.detectChanges();
    expect(pantalla().querySelector('.opinar')).toBeNull();
  });

  // RF-4
  it('a quien le ocultaron la suya se lo dice', () => {
    crear({ rol: 'CLIENTE' });
    mia.value.set({ ...PUEDE, puedeOpinar: false, opinion: { estrellas: 1, comentario: 'x', oculta: true, respuesta: null } });
    fijo.detectChanges();

    expect(texto()).toContain('La tienda ocultó su opinión.');
  });

  // RF-7
  it('pasa de página y vuelve arriba', () => {
    crear({ paginas: 2 });
    const [anterior, siguiente] = Array.from(pantalla().querySelectorAll('button'));
    anterior.click();
    expect(pedidos.pagina()).toBe(0);
    siguiente.click();

    expect(pedidos.pagina()).toBe(1);
    expect(document.activeElement?.id).toBe('titulo-opiniones');
  });

  it('si no cargan, deja reintentar', () => {
    crear();
    lista.value.set(undefined);
    lista.error.set(new Error('sin conexión'));
    fijo.detectChanges();

    expect(texto()).toContain('No pudimos cargar las opiniones.');
    pantalla().querySelector('button')!.click();
    expect(lista.reload).toHaveBeenCalled();
  });
});
