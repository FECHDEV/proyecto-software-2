import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { ProveedoresService } from '../../core/api/proveedores.service';
import { DatosDeProveedor, Proveedor } from '../../core/modelos/proveedor';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { ProveedoresPage } from './proveedores.page';

const ACEROS: Proveedor = {
  idProveedor: 3,
  nombre: 'Aceros Núñez',
  contacto: 'Rosa',
  telefono: '71234567',
  nit: '1023456',
  nota: null,
  activo: true,
  deuda: 1200,
  vencido: 700,
};

// HU-32 RF-1 a RF-4
describe('Proveedores', () => {
  let fixture: ComponentFixture<ProveedoresPage>;
  const lista = recurso<Proveedor[]>();
  const servicio = {
    lista: () => lista,
    crear: vi.fn((_datos: DatosDeProveedor) => Promise.resolve(ACEROS)),
    editar: vi.fn((_id: number, _datos: DatosDeProveedor) => Promise.resolve(ACEROS)),
    cambiarActivo: vi.fn((_id: number, activo: boolean) => Promise.resolve({ ...ACEROS, activo })),
  };

  async function abrir(rol: Rol = 'ADMINISTRADOR', proveedores: Proveedor[] = [ACEROS]): Promise<void> {
    vi.clearAllMocks();
    lista.value.set(proveedores);
    lista.error.set(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ProveedoresService, useValue: servicio },
        { provide: SesionService, useValue: { rol: signal(rol) } },
      ],
    });
    fixture = TestBed.createComponent(ProveedoresPage);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  const pantalla = () => fixture.nativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  const campo = (nombre: string) => pantalla().querySelector<HTMLInputElement>(`#proveedor-${nombre}`)!;
  const boton = (nombre: string) => pantalla().querySelector<HTMLButtonElement>(`button[aria-label="${nombre}"]`)!;

  async function escribir(nombre: string, valor: string): Promise<void> {
    campo(nombre).value = valor;
    campo(nombre).dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function esperar(): Promise<void> {
    await new Promise((listo) => setTimeout(listo));
    await fixture.whenStable();
  }

  async function guardar(): Promise<void> {
    pantalla().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await esperar();
  }

  it('RF-1: crea con lo escrito, sin espacios, y lo vacío va nulo', async () => {
    await abrir();
    await guardar();
    expect(texto()).toContain('Escriba el nombre del proveedor.');
    expect(document.activeElement).toBe(campo('nombre'));

    await escribir('nombre', ' Mayorista ');
    await escribir('nit', '12-A');
    await guardar();
    expect(texto()).toContain('El NIT lleva solo números, hasta 15.');
    expect(servicio.crear).not.toHaveBeenCalled();

    await escribir('nit', '1023');
    await guardar();
    expect(servicio.crear).toHaveBeenCalledWith({ nombre: 'Mayorista', contacto: null, telefono: null, nit: '1023', nota: null });
    expect(texto()).toContain('Se creó «Mayorista».');
    expect(campo('nombre').value).toBe('');
    expect(lista.reload).toHaveBeenCalled();
  });

  it('RF-2: un nombre repetido se dice en su campo', async () => {
    await abrir();
    servicio.crear.mockRejectedValueOnce({
      status: 400,
      detail: 'x',
      codigo: 'DATOS_INVALIDOS',
      errores: [{ campo: 'nombre', mensaje: 'ya es de otro proveedor' }],
    });
    await escribir('nombre', 'aceros nunez');
    await guardar();
    expect(texto()).toContain('El nombre ya es de otro proveedor.');
    expect(document.activeElement).toBe(campo('nombre'));
  });

  it('RF-1: edita con lo que ya tenía, y cancelar vuelve a uno nuevo', async () => {
    await abrir();
    boton('Editar Aceros Núñez').click();
    await esperar();
    expect(campo('contacto').value).toBe('Rosa');
    expect(document.activeElement).toBe(campo('nombre'));
    await escribir('contacto', '');
    await guardar();
    expect(servicio.editar).toHaveBeenCalledWith(3, {
      nombre: 'Aceros Núñez',
      contacto: null,
      telefono: '71234567',
      nit: '1023456',
      nota: null,
    });
    expect(texto()).toContain('Nuevo proveedor');
  });

  it('RF-1: cancelar vuelve a uno nuevo, pero no mientras guarda', async () => {
    await abrir();
    const cancelar = () =>
      Array.from(pantalla().querySelectorAll('button')).find((cada) => cada.textContent?.trim() === 'Cancelar');
    boton('Editar Aceros Núñez').click();
    await esperar();
    let responder!: (proveedor: Proveedor) => void;
    servicio.editar.mockReturnValueOnce(new Promise((listo) => (responder = listo)));
    await guardar();
    cancelar()!.click();
    await esperar();
    expect(campo('nombre').value).toBe('Aceros Núñez');
    responder(ACEROS);
    await esperar();

    boton('Editar Aceros Núñez').click();
    await esperar();
    cancelar()!.click();
    await esperar();
    expect(texto()).toContain('Nuevo proveedor');
    expect(document.activeElement).toBe(campo('nombre'));
  });

  it('RF-3, RF-4: muestra la deuda, y desactiva', async () => {
    await abrir();
    expect(texto()).toContain('Se le debe Bs 1.200,00');
    expect(texto()).toContain('Vencido Bs 700,00');
    boton('Desactivar Aceros Núñez').click();
    await esperar();
    expect(servicio.cambiarActivo).toHaveBeenCalledWith(3, false);
    expect(texto()).toContain('Desactivado');
    expect(boton('Activar Aceros Núñez')).not.toBeNull();
  });

  it('RF-26: el Contador ve la lista, sin registrar', async () => {
    await abrir('CONTADOR', [{ ...ACEROS, deuda: 0, vencido: 0 }]);
    expect(texto()).toContain('Sin deuda');
    expect(pantalla().querySelector('form, button')).toBeNull();
    expect(pantalla().querySelector('.botones a')?.getAttribute('href')).toBe('/compras?proveedor=3');
  });

  it('sin proveedores, o sin respuesta, lo dice', async () => {
    await abrir('ADMINISTRADOR', []);
    expect(texto()).toContain('Todavía no hay proveedores. Cree el primero');
    lista.value.set(undefined);
    lista.error.set({ status: 0 });
    await fixture.whenStable();
    expect(pantalla().querySelector('.aviso')).not.toBeNull();
  });
});
