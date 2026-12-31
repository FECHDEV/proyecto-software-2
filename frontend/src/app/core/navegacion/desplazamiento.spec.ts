import { Location, ViewportScroller } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';

import { provideDesplazamiento, SIN_SUBIR } from './desplazamiento';

@Component({ template: '' })
class PantallaVacia {}

// Revisión de HU-10: dónde queda la página al navegar
describe('provideDesplazamiento', () => {
  let router: Router;
  let desplazar: ReturnType<typeof vi.fn>;
  // Dónde está la página y hasta dónde llega: como el navegador, no baja más que su alto
  let posicion: number;
  // Lo que tarda en abrir /lenta
  let demora: Promise<boolean>;
  let maximo: number;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    posicion = 0;
    demora = Promise.resolve(true);
    maximo = 2000;
    desplazar = vi.fn(([, y]: [number, number]) => (posicion = Math.min(y, maximo)));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: '', component: PantallaVacia },
            { path: 'catalogo', component: PantallaVacia },
            { path: 'producto/:id', component: PantallaVacia },
            { path: 'lenta', component: PantallaVacia, canActivate: [() => demora] },
            { path: 'no', component: PantallaVacia, canActivate: [() => false] },
          ],
        ),
        provideDesplazamiento(),
        {
          provide: ViewportScroller,
          useValue: {
            scrollToPosition: desplazar,
            getScrollPosition: () => [0, posicion],
            setHistoryScrollRestoration: () => undefined,
            scrollToAnchor: () => undefined,
            setOffset: () => undefined,
          },
        },
      ],
    });
    router = TestBed.inject(Router);
    await navegar('/');
  });

  async function navegar(url: string): Promise<void> {
    await router.navigateByUrl(url);
  }

  it('otra pantalla empieza arriba', async () => {
    desplazar.mockClear();
    await navegar('/producto/7');
    expect(desplazar).toHaveBeenCalledWith([0, 0]);

    desplazar.mockClear();
    await navegar('/producto/8');
    expect(desplazar).toHaveBeenCalledWith([0, 0]);
  });

  // HU-34 RF-14
  it('otra variante del producto no mueve la página', async () => {
    await navegar('/producto/7');
    desplazar.mockClear();
    await router.navigateByUrl('/producto/8', { replaceUrl: true, info: SIN_SUBIR });
    expect(desplazar).not.toHaveBeenCalled();

    await navegar('/producto/9');
    expect(desplazar).toHaveBeenCalledWith([0, 0]);
  });

  // Revisión total (26/10/2026): el foco pasa al contenido de la pantalla nueva, no con los filtros
  it('otra pantalla lleva el foco al contenido', async () => {
    const contenido = document.createElement('main');
    contenido.id = 'contenido';
    contenido.tabIndex = -1;
    document.body.append(contenido);
    try {
      await navegar('/producto/7');
      expect(document.activeElement).toBe(contenido);

      contenido.blur();
      await navegar('/producto/7?foto=2');
      expect(document.activeElement).not.toBe(contenido);

      // Como al crear un producto: la dirección se reemplaza y el formulario sigue ahí
      await router.navigateByUrl('/producto/8', { replaceUrl: true });
      expect(document.activeElement).not.toBe(contenido);
    } finally {
      contenido.remove();
    }
  });

  it('cambiar los filtros del catálogo no mueve la página', async () => {
    await navegar('/catalogo');
    desplazar.mockClear();
    await navegar('/catalogo?q=pala');
    await navegar('/catalogo?q=pala&pagina=2');

    expect(desplazar).not.toHaveBeenCalled();
  });

  // Defecto de HU-10 (28/12/2026): el navegador restauraba antes de que llegara la lista
  describe('atrás y adelante', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      // Lo que en la aplicación hace la navegación inicial
      router.setUpLocationChangeListener();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    async function bajarA(y: number): Promise<void> {
      posicion = y;
      document.dispatchEvent(new Event('scroll'));
      await vi.advanceTimersByTimeAsync(300);
    }

    async function historial(paso: 1 | -1): Promise<void> {
      TestBed.inject(Location).historyGo(paso);
      await vi.advanceTimersByTimeAsync(100);
    }

    it('al volver espera a que la lista llegue y baja hasta donde estaba', async () => {
      await navegar('/catalogo');
      await bajarA(900);
      await navegar('/producto/7');
      expect(posicion).toBe(0);

      maximo = 100;
      await historial(-1);
      expect(router.url).toBe('/catalogo');
      expect(posicion).toBe(100);

      maximo = 2000;
      await vi.advanceTimersByTimeAsync(100);
      expect(posicion).toBe(900);

      // Ya llegó: no vuelve a moverla
      posicion = 500;
      await vi.advanceTimersByTimeAsync(1000);
      expect(posicion).toBe(500);
    });

    it('adelante también, y una pantalla sin desplazar empieza arriba', async () => {
      await navegar('/catalogo');
      await navegar('/producto/7');
      await bajarA(300);
      await historial(-1);
      expect(posicion).toBe(0);

      await historial(1);
      expect(posicion).toBe(300);
    });

    it('si la persona se mueve antes, no se la pisa', async () => {
      await navegar('/catalogo');
      await bajarA(900);
      await navegar('/producto/7');
      maximo = 100;
      await historial(-1);

      document.dispatchEvent(new Event('wheel'));
      posicion = 40;
      maximo = 2000;
      await vi.advanceTimersByTimeAsync(500);

      expect(posicion).toBe(40);
    });

    it('la recuerda aunque un filtro haya reemplazado la dirección', async () => {
      await navegar('/catalogo');
      await bajarA(700);
      await router.navigateByUrl('/catalogo?q=pala', { replaceUrl: true });
      await navegar('/producto/7');

      await historial(-1);
      expect(posicion).toBe(700);
    });

    // Revisión: el historial ya está en la pantalla a la que volvía
    it('un enlace tocado antes de terminar de volver no pisa lo anotado', async () => {
      await navegar('/lenta');
      await bajarA(900);
      await navegar('/producto/7');
      await bajarA(50);
      let abrir: (si: boolean) => void = () => {};
      demora = new Promise((si) => (abrir = si));
      await historial(-1);
      await navegar('/catalogo');
      abrir(true);

      await historial(-1);
      expect(router.url).toBe('/lenta');
      expect(posicion).toBe(900);
    });

    // Revisión: el router reescribe la entrada al cancelar, como con «Seguir editando»
    it('una navegación cancelada no pierde la posición', async () => {
      await navegar('/catalogo');
      await bajarA(800);
      await navegar('/no');
      await vi.advanceTimersByTimeAsync(300);

      expect(TestBed.inject(Location).getState()).toMatchObject({ posicion: 800 });
    });

    it('si toca un enlace apenas termina de bajar, igual recuerda dónde estaba', async () => {
      await navegar('/catalogo');
      posicion = 700;
      document.dispatchEvent(new Event('scroll'));
      await navegar('/producto/7');

      await historial(-1);
      expect(posicion).toBe(700);
    });
  });
});
