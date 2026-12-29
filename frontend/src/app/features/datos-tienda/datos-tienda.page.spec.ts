import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { TiendaService } from '../../core/api/tienda.service';
import { DatosDeTienda } from '../../core/modelos/datos-tienda';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { DatosTiendaPage } from './datos-tienda.page';

const DATOS: DatosDeTienda = { direccion: 'Calle 1', horario: null, whatsapp: '70012345' };

// HU-33 RF-1, RF-2, RF-3, RF-5
describe('DatosTiendaPage', () => {
  let fijo: ComponentFixture<DatosTiendaPage>;
  let tienda: { datos: ReturnType<typeof recurso<DatosDeTienda>>; guardar: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const datos = recurso<DatosDeTienda>(DATOS);
    tienda = {
      datos,
      guardar: vi.fn((nuevos: DatosDeTienda) => {
        datos.value.set(nuevos);
        return Promise.resolve();
      }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: TiendaService, useValue: tienda }] });
    fijo = TestBed.createComponent(DatosTiendaPage);
    document.body.appendChild(fijo.nativeElement);
    fijo.detectChanges();
  });

  afterEach(() => (fijo.nativeElement as HTMLElement).remove());

  const pantalla = () => fijo.nativeElement as HTMLElement;
  const campo = (id: string) => pantalla().querySelector<HTMLInputElement>(`#${id}`)!;

  function escribir(id: string, valor: string): void {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    fijo.detectChanges();
  }

  async function guardar(): Promise<void> {
    pantalla().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fijo.whenStable();
    fijo.detectChanges();
  }

  it('pide los datos de ahora y muestra lo cargado', () => {
    expect(tienda.datos.reload).toHaveBeenCalled();
    expect(campo('direccion').value).toBe('Calle 1');
    expect(campo('horario').value).toBe('');
    expect(fijo.componentInstance.tieneCambiosSinGuardar()).toBe(false);
  });

  it('guarda sin espacios de más, y vacío es quitarlo', async () => {
    escribir('direccion', '  Av. Principal 123 ');
    escribir('horario', '   ');
    escribir('whatsapp', '');
    expect(fijo.componentInstance.tieneCambiosSinGuardar()).toBe(true);

    await guardar();

    expect(tienda.guardar).toHaveBeenCalledWith({ direccion: 'Av. Principal 123', horario: null, whatsapp: null });
    expect(pantalla().textContent).toContain('Datos guardados.');
    expect(fijo.componentInstance.tieneCambiosSinGuardar()).toBe(false);

    escribir('horario', 'De 8 a 18');
    expect(pantalla().textContent).not.toContain('Datos guardados.');
  });

  it.each(['+591 700-12345', '70012345', ''])('acepta «%s» como WhatsApp', async (numero) => {
    escribir('whatsapp', numero);
    await guardar();
    expect(tienda.guardar).toHaveBeenCalled();
  });

  it.each(['3922 1234', '7001234', '7001234a'])('«%s» no es un celular: lo explica y lleva el foco', async (numero) => {
    escribir('whatsapp', numero);
    await guardar();
    expect(tienda.guardar).not.toHaveBeenCalled();
    expect(pantalla().querySelector('#error-whatsapp')?.textContent).toContain('Escriba un celular de Bolivia');
    expect(document.activeElement).toBe(campo('whatsapp'));
  });

  it('mientras guarda no se escribe ni se envía dos veces', async () => {
    let terminar = () => {};
    tienda.guardar.mockReturnValue(new Promise<void>((resolver) => (terminar = resolver)));
    const formulario = pantalla().querySelector('form')!;
    formulario.dispatchEvent(new Event('submit', { cancelable: true }));
    fijo.detectChanges();
    formulario.dispatchEvent(new Event('submit', { cancelable: true }));
    fijo.detectChanges();

    expect(campo('horario').readOnly).toBe(true);
    expect(tienda.guardar).toHaveBeenCalledTimes(1);

    terminar();
    await fijo.whenStable();
    fijo.detectChanges();
    expect(campo('horario').readOnly).toBe(false);
  });

  it('con cambios sin guardar, cerrar la pestaña pregunta', () => {
    const cerrar = () => {
      const evento = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(evento);
      return evento.defaultPrevented;
    };
    expect(cerrar()).toBe(false);
    escribir('horario', 'De 8 a 18');
    expect(cerrar()).toBe(true);
  });

  it('si la API rechaza un campo, lo muestra ahí', async () => {
    tienda.guardar.mockRejectedValue({
      status: 400,
      codigo: 'DATOS_INVALIDOS',
      detail: 'x',
      errores: [{ campo: 'direccion', mensaje: 'admite hasta 200 caracteres' }],
    });
    await guardar();
    expect(pantalla().querySelector('#error-direccion')?.textContent).toContain('La dirección admite hasta 200');
  });
});
