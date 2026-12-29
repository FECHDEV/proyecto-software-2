import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Sesion } from '../../core/modelos/sesion';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { PanelPage } from './panel.page';

function sesionCon(rol: Rol): Sesion {
  return {
    token: 'jwt.de.prueba',
    tipo: 'Bearer',
    expiracion: new Date(Date.now() + 3_600_000).toISOString(),
    usuario: {
      idUsuario: 2,
      nombre: 'Ana',
      apellido: 'Rojas',
      correo: 'ana@mail.com',
      telefono: null,
      rol,
      estado: 'ACTIVA',
      fechaRegistro: '2026-09-14T10:00:00',
      correoVerificado: true,
    },
  };
}

describe('PanelPage', () => {
  let fijo: ComponentFixture<PanelPage>;
  let sesion: SesionService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [PanelPage],
      providers: [provideRouter([])],
    }).compileComponents();
    sesion = TestBed.inject(SesionService);
  });

  function crear() {
    fijo = TestBed.createComponent(PanelPage);
    fijo.detectChanges();
    return fijo.nativeElement as HTMLElement;
  }

  it('saluda a la persona por su nombre', () => {
    sesion.iniciar(sesionCon('CLIENTE'));

    expect(crear().textContent).toContain('Ana');
  });

  // Pedido en la prueba manual: el lema de la marca sobraba
  it('no muestra el lema de la marca', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));

    expect(crear().textContent).not.toContain('Santa Cruz');
  });

  it('un cliente no ve la gestión de usuarios', () => {
    sesion.iniciar(sesionCon('CLIENTE'));

    expect(crear().textContent).not.toContain('Usuarios');
  });

  // Ocultarlo es usabilidad: quien autoriza de verdad es el backend
  it('un administrador ve la gestión de usuarios', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));

    expect(crear().textContent).toContain('Usuarios');
  });

  it('todos ven sus datos personales', () => {
    sesion.iniciar(sesionCon('EMPLEADO'));

    expect(crear().textContent).toContain('Mis datos');
  });

  it('el acceso a mis datos lleva a su pantalla', () => {
    sesion.iniciar(sesionCon('CLIENTE'));

    const enlace = crear().querySelector<HTMLAnchorElement>('a[href="/mis-datos"]');

    expect(enlace?.textContent).toContain('Mis datos');
  });

  // La interfaz es del producto: nada de jerga interna del proyecto a la vista
  it('no muestra referencias a casos de uso', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));

    expect(crear().textContent).not.toMatch(/CU-\d/);
  });

  it('el acceso a usuarios lleva a su pantalla', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));

    const enlace = crear().querySelector<HTMLAnchorElement>('a[href="/usuarios"]');

    expect(enlace?.textContent).toContain('Usuarios');
    expect(fijo.nativeElement.textContent).not.toContain('Disponible pronto');
  });

  // HU-06 RF-1: el acceso a categorías solo para el administrador
  it('el administrador tiene el acceso a categorías', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));

    expect(crear().querySelector('a[href="/categorias"]')?.textContent).toContain('Categorías');
  });

  // HU-24 RF-7: el acceso a descuentos solo para el administrador
  it('RF-7: el administrador tiene el acceso a descuentos y los demás no', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));
    expect(crear().querySelector('a[href="/descuentos"]')?.textContent).toContain('Descuentos');

    for (const rol of ['EMPLEADO', 'CONTADOR', 'CLIENTE'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/descuentos"]')).toBeNull();
    }
  });

  // HU-32 RF-26
  it('las compras y los proveedores, para el Administrador y el Contador', () => {
    for (const rol of ['ADMINISTRADOR', 'CONTADOR'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/compras"]')?.textContent).toContain('Compras');
      expect(crear().querySelector('a[href="/proveedores"]')?.textContent).toContain('Proveedores');
    }
    sesion.iniciar(sesionCon('EMPLEADO'));
    expect(crear().querySelector('a[href="/compras"], a[href="/proveedores"]')).toBeNull();
  });

  // HU-08 RF-1
  it('el empleado, el contador y el administrador tienen el acceso al inventario', () => {
    for (const rol of ['EMPLEADO', 'CONTADOR', 'ADMINISTRADOR'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/inventario"]')?.textContent).toContain('Inventario');
    }
  });

  // HU-17 RF-11
  it('la tarjeta Pedidos para el personal y no para el Cliente', () => {
    for (const rol of ['EMPLEADO', 'CONTADOR', 'ADMINISTRADOR'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/pedidos"]')?.textContent).toContain('Pedidos');
    }
    sesion.iniciar(sesionCon('CLIENTE'));
    expect(crear().querySelector('a[href="/pedidos"]')).toBeNull();
  });

  // HU-18 RF-1
  it('la tarjeta Reportes para el Contador y el Administrador', () => {
    for (const rol of ['CONTADOR', 'ADMINISTRADOR'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/reportes"]')?.textContent).toContain('Reportes');
    }
    for (const rol of ['EMPLEADO', 'CLIENTE'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/reportes"]')).toBeNull();
    }
  });

  // HU-23 RF-24: la tarjeta Nueva venta para el Empleado y el Administrador; el Contador y el Cliente no
  it('tarjetaNuevaVentaSegunElRol', () => {
    for (const rol of ['EMPLEADO', 'ADMINISTRADOR'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/ventas/nueva"]')?.textContent).toContain('Nueva venta');
    }
    for (const rol of ['CONTADOR', 'CLIENTE'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/ventas/nueva"]')).toBeNull();
    }
  });

  // HU-27 RF-17
  it('la tarjeta Caja para el personal y no para el Cliente', () => {
    for (const rol of ['EMPLEADO', 'ADMINISTRADOR', 'CONTADOR'] as const) {
      sesion.iniciar(sesionCon(rol));
      expect(crear().querySelector('a[href="/caja"]')?.textContent).toContain('Caja');
    }
    sesion.iniciar(sesionCon('CLIENTE'));
    expect(crear().querySelector('a[href="/caja"]')).toBeNull();
  });

  // HU-07 RF-1
  it('el administrador tiene el acceso a productos', () => {
    sesion.iniciar(sesionCon('ADMINISTRADOR'));

    expect(crear().querySelector('a[href="/productos"]')?.textContent).toContain('Productos');
  });

  // HU-06 RF-1
  it('un cliente no ve el acceso a categorías', () => {
    sesion.iniciar(sesionCon('CLIENTE'));

    expect(crear().querySelector('a[href="/categorias"]')).toBeNull();
    expect(crear().querySelector('a[href="/productos"]')).toBeNull();
    expect(crear().querySelector('a[href="/inventario"]')).toBeNull();
  });

  // HU-14 RF-6
  it('la tarjeta Mis pedidos solo para el Cliente', () => {
    sesion.iniciar(sesionCon('CLIENTE'));
    expect(crear().querySelector('a[href="/mis-pedidos"]')).not.toBeNull();

    sesion.iniciar(sesionCon('ADMINISTRADOR'));
    expect(crear().querySelector('a[href="/mis-pedidos"]')).toBeNull();
  });
});
