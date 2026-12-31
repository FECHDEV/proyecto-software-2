import { Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { OpinionesService } from '../../core/api/opiniones.service';
import { FiltroDeOpiniones, OpinionEnGestion } from '../../core/modelos/opinion';
import { Pagina } from '../../core/modelos/pagina';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { OpinionesPage } from './opiniones.page';

const QUEJA: OpinionEnGestion = {
  idOpinion: 1, idProducto: 7, producto: 'Martillo', autor: 'Ana P.', estrellas: 1, comentario: 'Se rompió',
  fecha: '2026-12-30T10:00:00', editada: false, oculta: false, respuesta: null,
};
const OTRA: OpinionEnGestion = { ...QUEJA, idOpinion: 2, autor: 'Beto R.', estrellas: 5, comentario: null };

// HU-35: la gestión de las opiniones
describe('OpinionesPage', () => {
  let harness: RouterTestingHarness;
  let falso: {
    recurso: ReturnType<typeof recurso<Pagina<OpinionEnGestion>>>;
    filtro?: Signal<FiltroDeOpiniones>;
    pagina?: Signal<number>;
    ocultar: ReturnType<typeof vi.fn>;
    responder: ReturnType<typeof vi.fn>;
  };

  async function abrir(contenido: OpinionEnGestion[], url = '/opiniones', totalPaginas = 1) {
    TestBed.resetTestingModule();
    falso = {
      recurso: recurso({ contenido, pagina: 0, tamano: 20, totalElementos: contenido.length, totalPaginas }),
      ocultar: vi.fn((_: number, oculta: boolean) => Promise.resolve({ ...QUEJA, oculta })),
      responder: vi.fn((_: number, respuesta: string) => Promise.resolve({ ...QUEJA, respuesta: respuesta || null })),
    };
    const servicio = {
      ...falso,
      gestion: (filtro: Signal<FiltroDeOpiniones>, pagina: Signal<number>) => {
        Object.assign(falso, { filtro, pagina });
        return falso.recurso;
      },
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'opiniones', component: OpinionesPage },
          { path: '**', children: [] },
        ]),
        { provide: OpinionesService, useValue: servicio },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  const pantalla = () => harness.routeNativeElement as HTMLElement;
  const tarjeta = (n = 0) => pantalla().querySelectorAll<HTMLElement>('.lista > li')[n];

  async function tocar(dice: string, dentro: HTMLElement = tarjeta()) {
    const boton = Array.from(dentro.querySelectorAll('button')).find((cada) => cada.textContent?.trim() === dice);
    expect(boton, dice).toBeDefined();
    boton!.click();
    await harness.fixture.whenStable();
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
  }

  function escribir(respuesta: string) {
    const campo = pantalla().querySelector('textarea')!;
    campo.value = respuesta;
    campo.dispatchEvent(new Event('input'));
  }

  // RF-12
  it('muestra cada opinión y filtra por la dirección', async () => {
    await abrir([QUEJA, OTRA]);
    const texto = tarjeta().textContent!.replace(/\s+/g, ' ');
    expect(texto).toContain('Martillo');
    expect(texto).toContain('Ana P. · 30/12/2026');
    expect(texto).toContain('Se rompió');
    expect(tarjeta().querySelector('app-estrellas')?.getAttribute('aria-label')).toBe('1 de 5 estrellas');
    expect(falso.filtro!()).toBe('TODAS');

    await abrir([], '/opiniones?filtro=POR_RESPONDER');
    expect(falso.filtro!()).toBe('POR_RESPONDER');
    expect(pantalla().querySelector('[aria-current]')?.textContent?.trim()).toBe('Por responder');
    expect(pantalla().textContent).toContain('No hay opiniones por responder.');

    await abrir([], '/opiniones?filtro=cualquiera');
    expect(falso.filtro!()).toBe('TODAS');
  });

  // RF-13
  it('oculta y vuelve a mostrar, y la tarjeta lo dice', async () => {
    await abrir([QUEJA]);
    await tocar('Ocultar');
    expect(falso.ocultar).toHaveBeenCalledWith(1, true);
    expect(tarjeta().textContent).toContain('Oculta: no se ve en la tienda');

    await tocar('Mostrar');
    expect(falso.ocultar).toHaveBeenLastCalledWith(1, false);
    expect(tarjeta().textContent).not.toContain('Oculta:');
  });

  // RF-14
  it('responde, cambia y quita la respuesta', async () => {
    await abrir([QUEJA]);
    await tocar('Responder');
    escribir('Se lo cambiamos.');
    await tocar('Guardar la respuesta');
    expect(falso.responder).toHaveBeenCalledWith(1, 'Se lo cambiamos.');
    expect(tarjeta().querySelector('.respuesta')?.textContent).toContain('Se lo cambiamos.');
    expect(pantalla().querySelector('textarea')).toBeNull();
    expect(document.activeElement?.id).toBe('responder-1');

    await tocar('Cambiar la respuesta');
    expect(pantalla().querySelector('textarea')!.value).toBe('Se lo cambiamos.');
    escribir('');
    await tocar('Guardar la respuesta');
    expect(falso.responder).toHaveBeenLastCalledWith(1, '');
    expect(tarjeta().querySelector('.respuesta')).toBeNull();
  });

  // RF-14
  it('una respuesta larga no se envía', async () => {
    await abrir([QUEJA]);
    await tocar('Responder');
    escribir('x'.repeat(501));
    await tocar('Guardar la respuesta');

    expect(falso.responder).not.toHaveBeenCalled();
    expect(tarjeta().textContent).toContain('La respuesta admite hasta 500 caracteres.');
  });

  it('con una respuesta a medias pregunta antes de abrir otra', async () => {
    await abrir([QUEJA, OTRA]);
    await tocar('Responder');
    escribir('A medias');
    await tocar('Responder', tarjeta(1));
    await tocar('Seguir editando', pantalla());
    expect(pantalla().querySelector('textarea')!.value).toBe('A medias');

    await tocar('Responder', tarjeta(1));
    await tocar('Salir sin guardar', pantalla());
    expect(tarjeta(1).querySelector('textarea')!.value).toBe('');
  });

  it('si falla, lo dice en esa tarjeta', async () => {
    await abrir([QUEJA, OTRA]);
    falso.ocultar.mockRejectedValue({ status: 404, detail: '', codigo: 'OPINION_NO_ENCONTRADA' });
    await tocar('Ocultar');

    expect(tarjeta().querySelector('[role="alert"]')?.textContent).toContain('ya no existe');
    expect(tarjeta(1).querySelector('[role="alert"]')).toBeNull();
  });

  it('mientras guarda una respuesta no se abre otra', async () => {
    await abrir([QUEJA, OTRA]);
    let guardar!: (opinion: OpinionEnGestion) => void;
    falso.responder.mockReturnValue(new Promise((resolver) => (guardar = resolver)));
    await tocar('Responder');
    escribir('Se lo cambiamos.');
    await tocar('Guardar la respuesta');
    await tocar('Cancelar');
    await tocar('Responder', tarjeta(1));
    expect(tarjeta().querySelector('textarea')).not.toBeNull();
    expect(tarjeta(1).querySelector('textarea')).toBeNull();

    guardar({ ...QUEJA, respuesta: 'Se lo cambiamos.' });
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
    expect(pantalla().querySelector('textarea')).toBeNull();
  });

  // RF-12: las respondidas dejan el filtro y corren a las demás: avanzar las saltearía
  it('después de responder, «Siguiente» trae las que faltan sin saltear ninguna', async () => {
    await abrir([QUEJA], '/opiniones?filtro=POR_RESPONDER', 2);
    await tocar('Responder');
    escribir('Gracias');
    await tocar('Guardar la respuesta');
    await tocar('Siguiente', pantalla());
    expect(falso.recurso.reload).toHaveBeenCalled();
    expect(falso.pagina!()).toBe(0);

    await tocar('Siguiente', pantalla());
    expect(falso.pagina!()).toBe(1);
  });

  it('con una respuesta a medias pregunta antes de pasar de página', async () => {
    await abrir([QUEJA], '/opiniones', 2);
    await tocar('Responder');
    escribir('A medias');
    await tocar('Siguiente', pantalla());
    expect(falso.pagina!()).toBe(0);
    await tocar('Salir sin guardar', pantalla());

    expect(falso.pagina!()).toBe(1);
    expect(pantalla().querySelector('textarea')).toBeNull();
  });

  it('pasa de página', async () => {
    await abrir([QUEJA], '/opiniones', 2);
    await tocar('Anterior', pantalla());
    expect(falso.pagina!()).toBe(0);
    await tocar('Siguiente', pantalla());
    expect(falso.pagina!()).toBe(1);
  });
});
