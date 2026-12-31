import { HttpErrorResponse } from '@angular/common/http';
import { Component, Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { ProductosService } from '../../core/api/productos.service';
import { SolicitudDeGrupo, VariantesService } from '../../core/api/variantes.service';
import { ErrorApi } from '../../core/modelos/error-api';
import { GrupoDeVariantes } from '../../core/modelos/variante';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { VariantesPage } from './variantes.page';

function variante(idProducto: number, valor: string, activo = true) {
  return { idProducto, codigo: `HER-000${idProducto}`, nombre: `Llave ${valor}`, precio: 20, activo, valor };
}

const GRUPO: GrupoDeVariantes = {
  idGrupo: 9,
  nombre: 'Llave combinada',
  dato: 'Medida',
  variantes: [variante(1, '10 mm'), variante(2, '13 mm'), variante(3, '17 mm', false)],
};

class RecursoFalso<T> {
  readonly value = signal<T | undefined>(undefined);
  readonly isLoading = signal(false);
  readonly error = signal<unknown>(undefined);
  readonly reload = vi.fn(() => true);
  hasValue(): boolean {
    return this.value() !== undefined;
  }
}

@Component({ template: '' })
class ListaFalsa {}

// HU-34 RF-1 a RF-4, RF-7: el grupo de variantes en la gestión
describe('VariantesPage', () => {
  let harness: RouterTestingHarness;
  let guardados: { id: number | null; grupo: SolicitudDeGrupo }[];
  let respuesta: () => Promise<GrupoDeVariantes>;
  let separar: ReturnType<typeof vi.fn>;
  let recurso: RecursoFalso<GrupoDeVariantes>;
  let primero: RecursoFalso<unknown>;
  let encontrados: RecursoFalso<unknown>;
  let buscado: Signal<string>;

  async function abrir(url = '/variantes/9', grupo: GrupoDeVariantes | undefined = GRUPO) {
    TestBed.resetTestingModule();
    guardados = [];
    respuesta = () => Promise.resolve(GRUPO);
    separar = vi.fn(() => Promise.resolve());
    recurso = new RecursoFalso();
    recurso.value.set(grupo);
    primero = new RecursoFalso();
    encontrados = new RecursoFalso();
    if (url.includes('producto=')) {
      primero.value.set({ idProducto: 1, codigo: 'HER-0001', nombre: 'Llave 10 mm', activo: true });
    }
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'productos', component: ListaFalsa },
          { path: 'variantes/:id', component: VariantesPage },
        ]),
        {
          provide: VariantesService,
          useValue: {
            grupo: () => recurso,
            crear: (enviado: SolicitudDeGrupo) => {
              guardados.push({ id: null, grupo: enviado });
              return respuesta();
            },
            editar: (id: number, enviado: SolicitudDeGrupo) => {
              guardados.push({ id, grupo: enviado });
              return respuesta();
            },
            separar,
          },
        },
        {
          provide: ProductosService,
          useValue: {
            producto: () => primero,
            buscarActivos: (texto: Signal<string>) => {
              buscado = texto;
              return encontrados;
            },
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, VariantesPage);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  afterEach(() => vi.useRealTimers());

  function pantalla(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function texto(): string {
    return (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  }

  function campo(id: string): HTMLInputElement {
    return pantalla().querySelector<HTMLInputElement>(`#${id}`)!;
  }

  async function escribir(id: string, valor: string): Promise<void> {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    campo(id).dispatchEvent(new Event('blur'));
    await harness.fixture.whenStable();
  }

  async function pulsar(nombre: string): Promise<void> {
    Array.from(pantalla().querySelectorAll('button'))
      .find((cada) => cada.getAttribute('aria-label') === nombre || cada.textContent?.trim() === nombre)!
      .click();
    await harness.fixture.whenStable();
    await harness.fixture.whenStable();
  }

  function valores(): string[] {
    return GRUPO.variantes.flatMap((_, i) => (campo(`valor-${i}`) ? [campo(`valor-${i}`).value] : []));
  }

  function confirma(respuestaDelDialogo: boolean) {
    return vi.spyOn(DialogoConfirmacion.prototype, 'abrir').mockResolvedValue(respuestaDelDialogo);
  }

  it('RF-1: empieza con el producto desde el que se abrió y crea el grupo', async () => {
    await abrir('/variantes/nuevo?producto=1', undefined);
    expect(campo('nombre').value).toBe('Llave 10 mm');

    await escribir('nombre', ' Llave combinada ');
    await escribir('dato', 'Medida');
    await escribir('valor-0', '10 mm');
    await pulsar('Crear grupo');

    expect(guardados).toEqual([
      {
        id: null,
        grupo: { nombre: 'Llave combinada', dato: 'Medida', variantes: [{ idProducto: 1, valor: '10 mm' }] },
      },
    ]);
    expect(TestBed.inject(Router).url).toBe('/variantes/9');
    expect(texto()).toContain('Grupo guardado.');

    // La lectura del grupo recién creado llega después
    recurso.value.set(structuredClone(GRUPO));
    await harness.fixture.whenStable();
    expect(texto()).toContain('Grupo guardado.');
  });

  it('RF-1: sin los datos no envía y lleva el foco al primero', async () => {
    await abrir('/variantes/nuevo?producto=1', undefined);
    await pulsar('Crear grupo');

    expect(guardados).toEqual([]);
    expect(texto()).toContain('Escriba qué las diferencia.');
    expect(texto()).toContain('Escriba el valor.');
    await vi.waitFor(() => expect(document.activeElement).toBe(campo('dato')));
  });

  it('RF-1: suma un producto de la búsqueda, sin los que ya están', async () => {
    await abrir();
    const producto = (idProducto: number, nombre: string) => ({ idProducto, nombre, codigo: 'X', precio: 33, activo: true });
    encontrados.value.set({ contenido: [producto(2, 'Llave 13 mm'), producto(4, 'Llave 19 mm')] });
    await harness.fixture.whenStable();
    const resultados = pantalla().querySelectorAll<HTMLButtonElement>('.resultado');
    expect(resultados).toHaveLength(1);

    resultados[0].click();
    await harness.fixture.whenStable();

    expect(texto()).toContain('4 de 30');
    expect(document.activeElement).toBe(campo('valor-3'));
  });

  it('RF-1: busca al dejar de escribir', async () => {
    await abrir();
    vi.useFakeTimers();
    campo('buscar').value = 'llave';
    campo('buscar').dispatchEvent(new Event('input'));
    expect(buscado()).toBe('');
    vi.advanceTimersByTime(300);
    expect(buscado()).toBe('llave');
  });

  it('RF-2: marca el valor repetido sin contar tildes ni mayúsculas', async () => {
    await abrir();
    await escribir('valor-0', 'Añil');
    await escribir('valor-1', ' ANIL');
    await pulsar('Guardar cambios');

    expect(guardados).toEqual([]);
    expect(texto()).toContain('Ese valor ya está en otra variante.');
  });

  it('RF-2: muestra en su fila lo que rechazó la API, hasta que se cambia algo', async () => {
    await abrir();
    const error: ErrorApi = {
      status: 400,
      detail: 'x',
      codigo: 'DATOS_INVALIDOS',
      errores: [{ campo: 'variantes[1].idProducto', mensaje: 'ya está en el grupo «Otras»' }],
    };
    respuesta = () => Promise.reject(error);
    await pulsar('Guardar cambios');

    expect(pantalla().querySelector('#error-valor-1')?.textContent).toContain('El producto ya está en el grupo «Otras».');
    expect(document.activeElement).toBe(campo('valor-1'));

    await escribir('dato', 'Tamaño');
    expect(pantalla().querySelector('#error-valor-1')).toBeNull();
  });

  it('RF-3: subir cambia el orden y es el que se guarda', async () => {
    await abrir();
    await pulsar('Subir Llave 17 mm');
    expect(valores()).toEqual(['10 mm', '17 mm', '13 mm']);
    await pulsar('Subir Llave 17 mm');
    expect(document.activeElement).toBe(campo('valor-0'));
    await pulsar('Guardar cambios');

    expect(guardados[0].grupo.variantes.map((cada) => cada.idProducto)).toEqual([3, 1, 2]);
  });

  it('RF-4: saca un producto del grupo', async () => {
    await abrir();
    await pulsar('Sacar del grupo Llave 13 mm');
    await pulsar('Guardar cambios');

    expect(guardados[0].grupo.variantes.map((cada) => cada.idProducto)).toEqual([1, 3]);
  });

  it('RF-4: separa el grupo después de confirmar', async () => {
    await abrir();
    confirma(false);
    await pulsar('Separar');
    expect(separar).not.toHaveBeenCalled();

    confirma(true);
    await pulsar('Separar');
    expect(separar).toHaveBeenCalledWith(9);
    expect(TestBed.inject(Router).url).toBe('/productos');
  });

  it('RF-5: ofrece una variante nueva con los datos de la última', async () => {
    await abrir();

    expect(pantalla().querySelector('a[href="/productos/nuevo?como=3"]')).not.toBeNull();
  });

  it('RF-7: hay algo sin guardar solo si cambió', async () => {
    await abrir();
    const pagina = harness.routeDebugElement!.componentInstance as VariantesPage;
    expect(pagina.tieneCambiosSinGuardar()).toBe(false);

    await escribir('valor-0', '11 mm');
    expect(pagina.tieneCambiosSinGuardar()).toBe(true);
  });

  it('un grupo que no existe se dice, sin reintentar', async () => {
    await abrir('/variantes/9', undefined);
    recurso.error.set(new HttpErrorResponse({ status: 404 }));
    await harness.fixture.whenStable();

    expect(texto()).toContain('Eso ya no existe.');
    expect(texto()).not.toContain('Reintentar');
  });

  it('con una dirección que no es un número no muestra el formulario', async () => {
    await abrir('/variantes/abc', undefined);

    expect(texto()).toContain('Esa dirección no es la de un grupo.');
    expect(pantalla().querySelector('form')).toBeNull();
  });
});
