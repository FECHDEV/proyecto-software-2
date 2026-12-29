import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { ReportesService } from '../../core/api/reportes.service';
import { pagina, ReportesFalso, ventas } from './reportes-falso.spec-helper';
import { ReportesPage } from './reportes.page';

// HU-18: la pantalla /reportes
describe('ReportesPage', () => {
  let harness: RouterTestingHarness;
  let reportes: ReportesFalso;

  async function abrir(url = '/reportes') {
    TestBed.resetTestingModule();
    reportes = new ReportesFalso();
    reportes.ventasRecurso.value.set(ventas());
    reportes.productosRecurso.value.set(
      pagina(
        [{ idProducto: 1, codigo: null, nombre: 'Taladro', unidad: 'UNIDAD', activo: true, cantidad: 1, importe: 100, margen: null, sinCosto: 100 }],
        0,
        2,
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'reportes', component: ReportesPage }]),
        { provide: ReportesService, useValue: reportes },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  beforeEach(() => {
    // Las 11:00 del 22/10/2026 en Bolivia
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-22T15:00:00Z'));
  });

  // espiarDescargas los reemplaza: jsdom no los trae, y vi.restoreAllMocks no los devuelve (/code-review)
  const { createObjectURL, revokeObjectURL } = URL;

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    // Si jsdom no los traía, se borran en lugar de dejarlos en undefined
    restaurar('createObjectURL', createObjectURL);
    restaurar('revokeObjectURL', revokeObjectURL);
  });

  const pantalla = () => harness.routeNativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  const url = () => TestBed.inject(Router).url;
  const boton = (nombre: string) =>
    Array.from(pantalla().querySelectorAll('button')).find((cada) => cada.textContent?.trim() === nombre)!;
  const enlace = (nombre: string) =>
    Array.from(pantalla().querySelectorAll<HTMLAnchorElement>('.secciones a')).find(
      (cada) => cada.textContent?.trim() === nombre,
    )!;

  async function cambiar(id: string, valor: string) {
    const campo = pantalla().querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  }

  // HU-18 RF-1, RF-2: las cinco secciones; de entrada, el resumen de este mes
  it('muestra las secciones y cambia la dirección', async () => {
    await abrir();

    const secciones = Array.from(pantalla().querySelectorAll('.secciones a')).map((cada) => cada.textContent?.trim());
    // HU-18 RF-27: «Clientes que compran» y «Clientes inactivos»
    expect(secciones).toEqual([
      'Resumen',
      'Productos',
      'Sin venderse',
      'Ventas por Empleado',
      'Clientes que compran',
      'Clientes inactivos',
      'Pedidos perdidos',
      'Compras',
    ]);
    expect(enlace('Resumen').getAttribute('aria-current')).toBe('page');
    expect(reportes.pedidas).toEqual(['ventas']);
    expect(reportes.filtros!()).toMatchObject({ desde: '2026-10-01', hasta: '2026-10-22', tipo: null });

    enlace('Productos').click();
    await harness.fixture.whenStable();

    expect(url()).toBe('/reportes?seccion=productos');
    expect(enlace('Productos').getAttribute('aria-current')).toBe('page');
    expect(reportes.pedidas).toContain('productos');
  });

  // HU-30 RF-8: elegir un grupo cambia la dirección, vuelve a la primera página y llega a la lista
  it('HU-30: el grupo de clientes queda en la dirección', async () => {
    await abrir('/reportes?seccion=compradores&pagina=2');
    boton('Nuevos').click();
    await harness.fixture.whenStable();

    expect(url()).toBe('/reportes?seccion=compradores&grupo=NUEVOS');
    expect(reportes.filtros!().grupo).toBe('NUEVOS');
    expect(boton('Nuevos').getAttribute('aria-pressed')).toBe('true');
  });

  // HU-30 RF-2
  it('HU-30: muestra «Ventas por Empleado»', async () => {
    await abrir('/reportes?seccion=empleados');

    expect(enlace('Ventas por Empleado').getAttribute('aria-current')).toBe('page');
    expect(reportes.pedidas).toEqual(['empleados']);
  });

  // HU-18 RF-2
  it('los atajos del período', async () => {
    await abrir();
    expect(boton('Este mes').getAttribute('aria-pressed')).toBe('true');
    expect(pantalla().querySelector<HTMLInputElement>('#filtro-hasta')!.max).toBe('2026-10-22');

    boton('Mes anterior').click();
    await harness.fixture.whenStable();
    expect(url()).toBe('/reportes?desde=2026-09-01&hasta=2026-09-30');
    expect(boton('Mes anterior').getAttribute('aria-pressed')).toBe('true');

    await cambiar('filtro-desde', '2026-09-15');
    expect(url()).toBe('/reportes?desde=2026-09-15&hasta=2026-09-30');
    expect(pantalla().querySelector('[aria-pressed="true"]')).toBeNull();

    boton('Hoy').click();
    await harness.fixture.whenStable();
    expect(url()).toBe('/reportes?desde=2026-10-22&hasta=2026-10-22');

    // /code-review, ronda 2: pasada la medianoche, «Hoy» es el día nuevo
    vi.setSystemTime(new Date('2026-10-23T05:00:00Z'));
    boton('Hoy').click();
    await harness.fixture.whenStable();
    expect(url()).toContain('desde=2026-10-23&hasta=2026-10-23');
  });

  // HU-18 RF-5: el tipo va a la dirección y vuelve a la primera página
  it('el tipo cambia la dirección', async () => {
    await abrir('/reportes?seccion=productos&pagina=1');

    await cambiar('filtro-tipo', 'EMPRESA');

    expect(url()).toBe('/reportes?seccion=productos&tipo=EMPRESA');
    expect(reportes.filtros!().tipo).toBe('EMPRESA');
  });

  // HU-18 RF-3: un período que no sirve se corrige en la dirección y se avisa
  it('avisa si ajustó el período', async () => {
    await abrir('/reportes?desde=2026-10-10&hasta=2027-01-01');

    expect(url()).toBe('/reportes?desde=2026-10-10&hasta=2026-10-22');
    expect(texto()).toContain('Ajustamos el período al más cercano que se puede consultar.');
  });

  // HU-18 RF-13, RF-16: «Sin venderse» no usa el período ni el tipo; «Clientes», solo el tipo
  it('cada sección muestra solo los filtros que usa', async () => {
    await abrir('/reportes?seccion=sin-venta');
    expect(pantalla().querySelector('#filtro-desde')).toBeNull();
    expect(pantalla().querySelector('#filtro-tipo')).toBeNull();

    await abrir('/reportes?seccion=clientes');
    expect(pantalla().querySelector('#filtro-desde')).toBeNull();
    expect(pantalla().querySelector('#filtro-tipo')).not.toBeNull();

    // HU-18 RF-25, RF-27: «Clientes que compran» usa el período, el tipo y el canal
    await abrir('/reportes?seccion=compradores');
    expect(pantalla().querySelector('#filtro-desde')).not.toBeNull();
    expect(pantalla().querySelector('#filtro-tipo')).not.toBeNull();
    expect(reportes.pedidas).toContain('compradores');
  });

  // HU-18 RF-11: la página de una lista conserva los filtros; otro filtro vuelve a la primera
  it('la página de una lista conserva los filtros', async () => {
    await abrir('/reportes?seccion=productos&tipo=TALLER');

    boton('Siguiente').click();
    await harness.fixture.whenStable();
    expect(url()).toBe('/reportes?seccion=productos&tipo=TALLER&pagina=1');

    boton('Menos vendidos').click();
    await harness.fixture.whenStable();
    expect(url()).toBe('/reportes?seccion=productos&tipo=TALLER&orden=MENOS');
  });

  // HU-19 RF-2: el archivo lleva los filtros de la dirección, desde cualquier sección
  it('exporta con los filtros de la dirección desde cualquier sección', async () => {
    const descargas = espiarDescargas();
    await abrir('/reportes?seccion=clientes&desde=2026-09-01&hasta=2026-09-30&tipo=TALLER&dias=90');

    boton('PDF').click();
    await harness.fixture.whenStable();

    expect(reportes.exportar).toHaveBeenCalledWith(
      expect.objectContaining({ desde: '2026-09-01', hasta: '2026-09-30', tipo: 'TALLER', dias: 90 }),
      'pdf',
    );
    expect(descargas).toEqual(['reporte-ventas.pdf']);
  });

  // HU-19 RF-12: mientras se prepara lo dice y no deja pedir otro (doble clic)
  it('muestra «Preparando…» y no pide dos veces', async () => {
    espiarDescargas();
    await abrir();
    let entregar!: () => void;
    reportes.exportar.mockImplementationOnce(
      () =>
        new Promise((resolver) => {
          entregar = () => resolver({ archivo: new Blob(['x']), nombre: 'reporte-ventas.xlsx' });
        }),
    );

    boton('Excel').click();
    await harness.fixture.whenStable();
    const preparando = boton('Preparando…');
    expect(preparando.getAttribute('aria-busy')).toBe('true');
    // aria-disabled y no disabled: el foco se queda en el botón (revisión de interfaz)
    expect(preparando.getAttribute('aria-disabled')).toBe('true');
    expect(boton('PDF').getAttribute('aria-disabled')).toBe('true');
    expect(preparando.disabled).toBe(false);
    preparando.click();
    boton('PDF').click();
    expect(reportes.exportar).toHaveBeenCalledTimes(1);

    entregar();
    await vi.waitFor(() => expect(boton('Excel')?.getAttribute('aria-disabled')).toBeNull());
  });

  // HU-19 RF-12: el error, y se puede volver a intentar
  it('muestra el error y deja reintentar', async () => {
    const descargas = espiarDescargas();
    await abrir();
    reportes.exportar.mockRejectedValueOnce({ status: 0, detail: 'sin red', codigo: 'SIN_CONEXION' });

    boton('Excel').click();
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('[role="alert"]')?.textContent).toContain('No pudimos conectar con el servidor');
    expect(descargas).toEqual([]);

    boton('Excel').click();
    await harness.fixture.whenStable();

    expect(pantalla().querySelector('[role="alert"]')).toBeNull();
    expect(descargas).toEqual(['reporte-ventas.xlsx']);
  });

  // Los clics del enlace de descarga, sin descargar nada
  function espiarDescargas(): string[] {
    const descargas: string[] = [];
    URL.createObjectURL = vi.fn(() => 'blob:prueba');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      descargas.push(this.download);
    });
    return descargas;
  }

  function restaurar(nombre: 'createObjectURL' | 'revokeObjectURL', original: unknown) {
    if (original === undefined) {
      delete (URL as unknown as Record<string, unknown>)[nombre];
    } else {
      (URL as unknown as Record<string, unknown>)[nombre] = original;
    }
  }

  // HU-23 RF-22: el canal cambia la dirección, viaja en la descarga y solo está donde filtra
  it('elCanalFiltraYViajaEnLaDescarga', async () => {
    espiarDescargas();
    await abrir('/reportes?seccion=productos&pagina=1');

    await cambiar('filtro-canal', 'TIENDA');

    expect(url()).toBe('/reportes?seccion=productos&canal=TIENDA');
    expect(reportes.filtros!().canal).toBe('TIENDA');
    boton('Excel').click();
    await harness.fixture.whenStable();
    expect(reportes.exportar).toHaveBeenCalledWith(expect.objectContaining({ canal: 'TIENDA' }), 'xlsx');

    // Revisión de código: también en «Clientes» y «Sin venderse», que se cuentan por canal
    await abrir('/reportes?seccion=clientes');
    expect(pantalla().querySelector('#filtro-canal')).not.toBeNull();
    await abrir('/reportes?seccion=sin-venta');
    expect(pantalla().querySelector('#filtro-canal')).not.toBeNull();
  });

  // HU-32 RF-24: una compra no tiene canal ni tipo de cliente
  it('HU-32: en «Compras» solo se elige el período', async () => {
    await abrir('/reportes?seccion=compras');
    expect(reportes.pedidas).toEqual(['compras']);
    expect(pantalla().querySelector('#filtro-desde')).not.toBeNull();
    expect(pantalla().querySelector('#filtro-canal, #filtro-tipo')).toBeNull();
  });
});
