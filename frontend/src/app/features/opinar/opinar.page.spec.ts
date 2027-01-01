import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { OpinionesService } from '../../core/api/opiniones.service';
import { MiOpinion } from '../../core/modelos/opinion';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { OpinarPage } from './opinar.page';

const SIN_OPINAR: MiOpinion = { idProducto: 7, producto: 'Martillo', imagen: 'a.webp', puedeOpinar: true, opinion: null };
const OPINADO: MiOpinion = {
  ...SIN_OPINAR,
  opinion: { estrellas: 4, comentario: 'Buen peso', oculta: false, respuesta: null },
};

// HU-35: opinar sobre lo que se recibió
describe('OpinarPage', () => {
  let harness: RouterTestingHarness;
  let falso: { recurso: ReturnType<typeof recurso<MiOpinion>>; mia: unknown; opinar: ReturnType<typeof vi.fn>; borrar: ReturnType<typeof vi.fn> };

  async function abrir(inicial?: MiOpinion, url = '/opinar/7') {
    TestBed.resetTestingModule();
    const mia = recurso<MiOpinion>(inicial);
    falso = { recurso: mia, mia: () => mia, opinar: vi.fn(() => Promise.resolve(OPINADO)), borrar: vi.fn(() => Promise.resolve()) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'opinar/:id', component: OpinarPage },
          { path: '**', children: [] },
        ]),
        { provide: OpinionesService, useValue: falso },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  const pantalla = () => harness.routeNativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  const pagina = () => harness.routeDebugElement!.componentInstance as OpinarPage;
  const boton = (dice: string) =>
    Array.from(pantalla().querySelectorAll('button')).find((cada) => cada.textContent?.trim() === dice);

  function elegir(estrellas: number) {
    pantalla().querySelector<HTMLInputElement>(`#estrellas-${estrellas}`)!.click();
  }

  function escribir(comentario: string) {
    const campo = pantalla().querySelector('textarea')!;
    campo.value = comentario;
    campo.dispatchEvent(new Event('input'));
  }

  async function tocar(dice: string) {
    boton(dice)!.click();
    await harness.fixture.whenStable();
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
  }

  // RF-1, RF-2
  it('publica las estrellas y el comentario', async () => {
    await abrir(SIN_OPINAR);
    elegir(4);
    escribir('Buen peso');
    await harness.fixture.whenStable();
    expect(pantalla().querySelectorAll('.llena')).toHaveLength(4);
    expect(texto()).toContain('Bueno');

    await tocar('Publicar');

    expect(falso.opinar).toHaveBeenCalledWith(7, { estrellas: 4, comentario: 'Buen peso' });
    expect(texto()).toContain('Su opinión está publicada');
    expect(boton('Guardar los cambios')).toBeDefined();
    expect(pagina().tieneCambiosSinGuardar()).toBe(false);
  });

  it('lo que se escribe mientras guarda no se pierde', async () => {
    await abrir(SIN_OPINAR);
    let responder!: (opinion: MiOpinion) => void;
    falso.opinar.mockReturnValue(new Promise((resolver) => (responder = resolver)));
    elegir(4);
    escribir('Buen peso');
    await tocar('Publicar');
    escribir('Buen peso. Y buen mango');
    responder(OPINADO);
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('textarea')!.value).toBe('Buen peso. Y buen mango');
    expect(pagina().tieneCambiosSinGuardar()).toBe(true);
  });

  // RF-2
  it('sin estrellas o con un comentario largo no envía, y lleva al campo', async () => {
    await abrir(SIN_OPINAR);
    await tocar('Publicar');
    expect(texto()).toContain('Elija cuántas estrellas le pone.');
    expect(document.activeElement?.id).toBe('estrellas-1');

    elegir(5);
    escribir('x'.repeat(501));
    await tocar('Publicar');
    expect(texto()).toContain('El comentario admite hasta 500 caracteres.');
    expect(document.activeElement?.id).toBe('comentario');
    expect(falso.opinar).not.toHaveBeenCalled();
  });

  // RF-3
  it('trae la que ya dio, y la borra si lo confirma', async () => {
    await abrir(OPINADO);
    expect(pantalla().querySelector<HTMLInputElement>('#estrellas-4')!.checked).toBe(true);
    expect(pantalla().querySelector('textarea')!.value).toBe('Buen peso');

    boton('Borrar mi opinión')!.click();
    await harness.fixture.whenStable();
    expect(falso.borrar).not.toHaveBeenCalled();
    await tocar('Borrar');

    expect(falso.borrar).toHaveBeenCalledWith(7);
    expect(texto()).toContain('Su opinión se borró.');
    expect(boton('Publicar')).toBeDefined();
    expect(boton('Borrar mi opinión')).toBeUndefined();
    expect(pantalla().querySelector('textarea')!.value).toBe('');
  });

  // RF-4
  it('la oculta se dice y no se cambia, también si la ocultan mientras la cambia', async () => {
    const oculta: MiOpinion = { ...OPINADO, puedeOpinar: false, opinion: { ...OPINADO.opinion!, oculta: true } };
    await abrir(oculta);
    expect(texto()).toContain('La tienda ocultó su opinión');
    expect(pantalla().querySelector('form')).toBeNull();

    await abrir(OPINADO);
    falso.opinar.mockRejectedValue({ status: 409, detail: '', codigo: 'OPINION_OCULTA' });
    elegir(1);
    await tocar('Guardar los cambios');
    expect(falso.recurso.reload).toHaveBeenCalled();
    expect(pagina().tieneCambiosSinGuardar()).toBe(false);
  });

  // RF-1
  it('sin haberlo recibido, lo dice y no muestra el formulario', async () => {
    await abrir({ ...SIN_OPINAR, puedeOpinar: false });

    expect(texto()).toContain('Solo opina quien ya recibió el producto.');
    expect(pantalla().querySelector('form')).toBeNull();
  });

  // RF-6
  it('con algo sin publicar, pregunta antes de salir', async () => {
    await abrir(SIN_OPINAR);
    expect(pagina().tieneCambiosSinGuardar()).toBe(false);
    escribir('A medias');
    expect(pagina().tieneCambiosSinGuardar()).toBe(true);

    const salida = pagina().confirmarSalida();
    await harness.fixture.whenStable();
    await tocar('Seguir editando');
    expect(await salida).toBe(false);
  });

  it('un rechazo se muestra y no pierde lo escrito', async () => {
    await abrir(SIN_OPINAR);
    falso.opinar.mockRejectedValue(new Error('sin conexión'));
    elegir(3);
    await tocar('Publicar');

    expect(pantalla().querySelector('[role="alert"]')?.textContent?.trim()).toBeTruthy();
    expect(pagina().tieneCambiosSinGuardar()).toBe(true);
  });

  it('un producto que no existe o una dirección rara no es una falla', async () => {
    await abrir(undefined, '/opinar/abc');
    expect(texto()).toContain('Este producto no está disponible');

    await abrir();
    falso.recurso.error.set(new HttpErrorResponse({ status: 404 }));
    await harness.fixture.whenStable();
    expect(texto()).toContain('Este producto no está disponible');
  });
});
