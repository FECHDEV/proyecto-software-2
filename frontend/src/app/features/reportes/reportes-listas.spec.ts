import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ReportesService } from '../../core/api/reportes.service';
import { FiltrosDeReportes } from '../../core/modelos/reportes';
import { pagina, ReportesFalso } from './reportes-falso.spec-helper';
import { ReportesClientes } from './reportes-clientes';
import { ReportesCompradores } from './reportes-compradores';
import { ReportesCompras } from './reportes-compras';
import { ReportesEmpleados } from './reportes-empleados';
import { ReportesPerdidos } from './reportes-perdidos';
import { ReportesProductos } from './reportes-productos';
import { ReportesSinVenta } from './reportes-sin-venta';

const FILTROS: FiltrosDeReportes = {
  seccion: 'productos',
  desde: '2026-10-01',
  hasta: '2026-10-22',
  tipo: null,
  canal: null,
  orden: 'MAS',
  dias: 30,
  grupo: null,
  pagina: 0,
};

// HU-18: las listas de los reportes (productos, sin venderse, clientes y perdidos)
describe('Listas de los reportes', () => {
  let reportes: ReportesFalso;
  let fixture: ComponentFixture<unknown>;
  let cambios: Partial<FiltrosDeReportes>[];

  async function abrir<T>(
    componente: Type<T>,
    preparar: (falso: ReportesFalso) => void,
    filtros: Partial<FiltrosDeReportes> = {},
  ) {
    reportes = new ReportesFalso();
    preparar(reportes);
    cambios = [];
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ReportesService, useValue: reportes }] });
    const creado = TestBed.createComponent(componente);
    creado.componentRef.setInput('filtros', { ...FILTROS, ...filtros });
    (creado.componentInstance as { cambiar?: { subscribe(fn: (c: Partial<FiltrosDeReportes>) => void): void } }).cambiar?.subscribe(
      (cambio) => cambios.push(cambio),
    );
    fixture = creado as ComponentFixture<unknown>;
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  const pantalla = () => fixture.nativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  const filas = () =>
    Array.from(pantalla().querySelectorAll('tbody tr')).map((fila) =>
      Array.from(fila.children).map((celda) => (celda.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
  const boton = (nombre: string) =>
    Array.from(pantalla().querySelectorAll('button')).find((cada) => cada.textContent?.trim() === nombre)!;

  // HU-18 RF-11, RF-12: más y menos vendidos, con la unidad, el inactivo marcado y el margen
  it('productos más y menos vendidos', async () => {
    await abrir(ReportesProductos, (falso) =>
      falso.productosRecurso.value.set(
        pagina(
          [
            { idProducto: 1, codigo: 'HER-0001', nombre: 'Taladro', unidad: 'UNIDAD', activo: false, cantidad: 1, importe: 100, margen: -5, sinCosto: 0 },
            { idProducto: 2, codigo: 'ELE-0002', nombre: 'Cable', unidad: 'METRO', activo: true, cantidad: 2.5, importe: 30, margen: null, sinCosto: 30 },
          ],
          0,
          3,
        ),
      ),
    );

    expect(filas()[0][0]).toContain('Taladro');
    expect(filas()[0][0]).toContain('Inactivo');
    expect(filas()[0][0]).toContain('HER-0001');
    expect(filas()[1][1]).toBe('2,5 · Metro');
    expect(filas()[1][3]).toBe('Sin costo');
    expect(pantalla().querySelector('td.negativo')?.textContent).toContain('5,00');
    expect(boton('Más vendidos').getAttribute('aria-pressed')).toBe('true');

    boton('Menos vendidos').click();
    boton('Siguiente').click();
    expect(cambios).toEqual([{ orden: 'MENOS' }, { pagina: 1 }]);
    expect(texto()).toContain('Página 1 de 3');
    // HU-26 RF-14
    expect(texto()).toContain('sin restar las devoluciones de productos');
  });

  // HU-18 RF-13: los días, la última venta (o «Nunca») y el inmovilizado a precio marcado
  it('sin venderse', async () => {
    await abrir(
      ReportesSinVenta,
      (falso) =>
        falso.sinVentaRecurso.value.set(
          pagina([
            { idProducto: 3, codigo: 'JAR-0003', nombre: 'Rastrillo', unidad: 'UNIDAD', stock: 3, precio: 20, costo: null, ultimaVenta: null, diasSinVenta: 100, inmovilizado: 60, inmovilizadoAPrecio: true },
            { idProducto: 4, codigo: 'JAR-0004', nombre: 'Carretilla', unidad: 'UNIDAD', stock: 4, precio: 450, costo: 300, ultimaVenta: '2026-08-08T10:00:00', diasSinVenta: 75, inmovilizado: 1200, inmovilizadoAPrecio: false },
          ]),
        ),
      { seccion: 'sin-venta', dias: 60 },
    );

    expect(filas()[0].slice(1, 3)).toEqual(['100', 'Nunca']);
    expect(filas()[0][6]).toContain('a precio');
    expect(filas()[1].slice(1, 3)).toEqual(['75', '08/08/2026']);
    expect(filas()[1][6]).toContain('1.200,00');
    expect(filas()[1][6]).not.toContain('a precio');
    expect(boton('Más de 60 días').getAttribute('aria-pressed')).toBe('true');

    boton('Más de 90 días').click();
    expect(cambios).toEqual([{ dias: 90 }]);
  });

  // HU-18 RF-16: con el contacto para llamarlos
  it('clientes inactivos', async () => {
    await abrir(
      ReportesClientes,
      (falso) =>
        falso.clientesRecurso.value.set(
          pagina([
            { idUsuario: 9, nombre: 'Ana', apellido: 'Paz', correo: 'ana@mail.com', telefono: '70000000', tipo: 'CONTRATISTA', ultimaCompra: '2026-09-07T10:00:00', pedidos: 2, total: 150 },
          ]),
        ),
      { seccion: 'clientes' },
    );

    expect(filas()[0][0]).toBe('Ana Paz Contratista');
    expect(pantalla().querySelector('a[href="mailto:ana@mail.com"]')).not.toBeNull();
    expect(pantalla().querySelector('a[href="tel:70000000"]')).not.toBeNull();
    expect(filas()[0].slice(2, 4)).toEqual(['07/09/2026', '2']);
    expect(filas()[0][4]).toContain('150,00');
  });

  // HU-18 RF-23 a RF-25: los que compran, con el contacto, el canal, el promedio y cada cuánto
  const ANA = {
    idUsuario: 9, nombre: 'Ana', apellido: 'Paz', correo: 'ana@mail.com', telefono: '70000000', tipo: 'CONTRATISTA' as const,
    activa: true, compras: 3, total: 600, promedio: 200, primera: '2026-10-01T10:00:00', ultima: '2026-10-21T10:00:00',
    diasEntreCompras: 10, enLinea: 3, enTienda: 0, nuevo: false,
  };

  it('RF-23, RF-24: clientes que compran', async () => {
    await abrir(ReportesCompradores, (falso) => falso.compradoresRecurso.value.set(pagina([ANA])), {
      seccion: 'compradores',
    });

    const [fila] = filas();
    expect(fila[0]).toBe('Ana Paz Contratista');
    expect(pantalla().querySelector('a[href="mailto:ana@mail.com"]')).not.toBeNull();
    expect(pantalla().querySelector('a[href="tel:70000000"]')).not.toBeNull();
    expect(fila[2]).toBe('3 En línea');
    expect(fila[3]).toContain('600,00');
    expect(fila[3]).toContain('promedio Bs');
    expect(fila[3]).toContain('200,00');
    expect(fila[4]).toBe('01/10/2026 a 21/10/2026');
    expect(fila[5]).toBe('Cada 10 días');
    expect(texto()).toContain('Solo clientes con cuenta');
    // HU-26 RF-14
    expect(texto()).toContain('sin restar las devoluciones de productos');
  });

  it('RF-24: una sola compra, el mismo día, los dos canales y un decimal', async () => {
    await abrir(
      ReportesCompradores,
      (falso) =>
        falso.compradoresRecurso.value.set(
          pagina([
            { ...ANA, idUsuario: 1, compras: 1, diasEntreCompras: null, primera: ANA.ultima, enLinea: 0, enTienda: 1 },
            { ...ANA, idUsuario: 2, compras: 2, diasEntreCompras: 0, enLinea: 1, enTienda: 1 },
            { ...ANA, idUsuario: 3, diasEntreCompras: 2.5 },
            { ...ANA, idUsuario: 4, diasEntreCompras: 1 },
          ]),
        ),
      { seccion: 'compradores' },
    );

    expect(filas().map((fila) => fila[5])).toEqual(['Una sola compra', 'El mismo día', 'Cada 2,5 días', 'Cada día']);
    expect(filas()[0][4]).toBe('21/10/2026');
    expect(filas().map((fila) => fila[2])).toEqual(['1 En tienda', '2 Los dos', '3 En línea', '3 En línea']);
    // Revisión de interfaz: las cifras apiladas no usan la clase de las tarjetas del Resumen (.cifra)
    expect(pantalla().querySelector('tbody .cifra')).toBeNull();
  });

  it('RF-23: la cuenta desactivada se marca', async () => {
    await abrir(ReportesCompradores, (falso) => falso.compradoresRecurso.value.set(pagina([{ ...ANA, activa: false }])), {
      seccion: 'compradores',
    });

    expect(filas()[0][0]).toContain('Cuenta desactivada');
  });

  // HU-30 RF-7, RF-8: las cifras de cada grupo, la marca y el filtro
  it('HU-30: separa a los clientes nuevos de los que ya compraban', async () => {
    await abrir(
      ReportesCompradores,
      (falso) => {
        falso.resumenDeCompradoresRecurso.value.set({ nuevos: 1234, importeNuevos: 300, recurrentes: 2, importeRecurrentes: 750 });
        falso.compradoresRecurso.value.set(pagina([{ ...ANA, idUsuario: 1, nuevo: true }, { ...ANA, idUsuario: 2 }]));
      },
      { seccion: 'compradores' },
    );

    const cifras = Array.from(pantalla().querySelectorAll('.cifra')).map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim());
    expect(cifras).toEqual([expect.stringMatching(/^Nuevos ?1\.234.*300,00/), expect.stringMatching(/^Ya compraban ?2.*750,00/)]);
    expect(filas().map((fila) => fila[0].includes('Nuevo'))).toEqual([true, false]);
    expect(boton('Todos').getAttribute('aria-pressed')).toBe('true');

    boton('Nuevos').click();
    boton('Ya compraban').click();
    boton('Todos').click();
    expect(cambios).toEqual([{ grupo: 'NUEVOS' }, { grupo: 'RECURRENTES' }, { grupo: null }]);
  });

  // HU-30 RF-10
  it('HU-30: un grupo sin nadie lo dice, y un error de las cifras se avisa', async () => {
    await abrir(ReportesCompradores, (falso) => falso.compradoresRecurso.value.set(pagina([])), { grupo: 'NUEVOS' });
    expect(texto()).toContain('Ningún cliente nuevo compró en este período.');
    TestBed.resetTestingModule();

    await abrir(ReportesCompradores, (falso) => falso.compradoresRecurso.value.set(pagina([])), { grupo: 'RECURRENTES' });
    expect(texto()).toContain('Ningún cliente que ya compraba volvió a comprar en este período.');
    TestBed.resetTestingModule();

    // El filtro pudo dejarla vacía: no se dice que nadie compró
    await abrir(ReportesCompradores, (falso) => falso.compradoresRecurso.value.set(pagina([])), { canal: 'TIENDA' });
    expect(texto()).toContain('Ningún cliente con cuenta compró en este período con los filtros elegidos.');
    TestBed.resetTestingModule();

    await abrir(ReportesCompradores, (falso) => {
      falso.resumenDeCompradoresRecurso.error.set({ status: 0 });
      falso.compradoresRecurso.value.set(pagina([ANA]));
    });
    boton('Reintentar').click();
    expect(reportes.resumenDeCompradoresRecurso.reload).toHaveBeenCalled();
    expect(reportes.compradoresRecurso.reload).not.toHaveBeenCalled();
  });

  // HU-30 RF-7: las cifras de arriba no se piden de nuevo al pasar de página o de grupo; sí con otro canal. En
  // «Pedidos perdidos» el canal no contaba y quedaban las del anterior
  it.each([ReportesCompradores, ReportesPerdidos])('HU-30: cuándo cambian las cifras de arriba (%o)', async (componente) => {
    await abrir<unknown>(componente, () => undefined);
    const deEntrada = reportes.filtrosDelResumen!();

    fixture.componentRef.setInput('filtros', { ...FILTROS, pagina: 2, grupo: 'NUEVOS' });
    expect(reportes.filtrosDelResumen!()).toBe(deEntrada);

    fixture.componentRef.setInput('filtros', { ...FILTROS, canal: 'TIENDA' });
    expect(reportes.filtrosDelResumen!().canal).toBe('TIENDA');
  });

  const EMA = {
    idUsuario: 11,
    nombre: 'Ema',
    apellido: 'Soto',
    activa: true,
    ventas: 1234,
    total: 400,
    promedio: 200,
    efectivo: 100,
    qr: 300,
    anuladas: 1,
    importeAnulado: 50,
  };

  // HU-30 RF-2 a RF-4
  it('HU-30: ventas por Empleado', async () => {
    await abrir(
      ReportesEmpleados,
      (falso) =>
        falso.empleadosRecurso.value.set([
          EMA,
          { ...EMA, idUsuario: 12, nombre: 'Leo', activa: false, ventas: 0, total: 0, promedio: null, anuladas: 0, importeAnulado: 0 },
        ]),
      { seccion: 'empleados' },
    );

    const [ema, leo] = filas();
    expect(ema[0]).toBe('Ema Soto');
    expect(ema[1]).toBe('1.234');
    expect(ema[2]).toMatch(/400,00.*promedio.*200,00/);
    expect(ema[3]).toContain('100,00');
    expect(ema[4]).toContain('300,00');
    expect(ema[5]).toMatch(/^1 .*50,00/);
    expect(leo[0]).toContain('Cuenta desactivada');
    expect(leo[2]).not.toContain('promedio');
    expect(leo[5]).toBe('0');
    expect(texto()).toContain('sin restar las devoluciones de productos');
  });

  // HU-30 RF-5, RF-10
  it('HU-30: sin ventas por Empleado lo dice, y con «En línea» explica por qué', async () => {
    await abrir(ReportesEmpleados, (falso) => falso.empleadosRecurso.value.set([]));
    expect(texto()).toContain('No hubo ventas en el mostrador en este período.');
    TestBed.resetTestingModule();

    await abrir(ReportesEmpleados, (falso) => falso.empleadosRecurso.value.set([]), { canal: 'EN_LINEA' });
    expect(texto()).toContain('Estas ventas son solo del mostrador');
    TestBed.resetTestingModule();

    await abrir(ReportesEmpleados, (falso) => falso.empleadosRecurso.value.set([]), { tipo: 'EMPRESA' });
    expect(texto()).toContain('No hubo ventas en el mostrador a clientes «Empresa» en este período.');
    TestBed.resetTestingModule();

    await abrir(ReportesEmpleados, (falso) => falso.empleadosRecurso.error.set({ status: 0 }));
    boton('Reintentar').click();
    expect(reportes.empleadosRecurso.reload).toHaveBeenCalled();
  });

  // HU-32 RF-24
  it('HU-32: lo comprado por proveedor y lo que se debe', async () => {
    await abrir(ReportesCompras, (falso) =>
      falso.comprasRecurso.value.set({
        compras: 3,
        total: 2100,
        proveedores: [
          { idProveedor: 1, nombre: 'Aceros Núñez', compras: 2, total: 1400 },
          { idProveedor: 2, nombre: 'Mayorista', compras: 1, total: 700 },
        ],
        deuda: 900,
        vencido: 700,
        deudas: [
          { idProveedor: 1, nombre: 'Aceros Núñez', compras: 1, total: 700, vencido: 700 },
          { idProveedor: 2, nombre: 'Mayorista', compras: 1, total: 200, vencido: 0 },
        ],
      }),
    );
    expect(filas()[0]).toEqual(['Aceros Núñez', '2', expect.stringContaining('1.400,00')]);
    expect(filas()[2][3]).toContain('700,00');
    expect(filas()[3][3]).toBe('—');
    expect(texto()).toMatch(/Por pagar ?Bs 900,00/);
    expect(pantalla().querySelector('tbody a')?.getAttribute('href')).toBe('/compras?proveedor=1&estado=POR_PAGAR');
    TestBed.resetTestingModule();

    await abrir(ReportesCompras, (falso) =>
      falso.comprasRecurso.value.set({ compras: 0, total: 0, proveedores: [], deuda: 0, vencido: 0, deudas: [] }),
    );
    expect(texto()).toContain('No hubo compras en este período.');
    expect(texto()).toContain('No se le debe a ningún proveedor.');
    TestBed.resetTestingModule();

    await abrir(ReportesCompras, (falso) => falso.comprasRecurso.error.set({ status: 0 }));
    boton('Reintentar').click();
    expect(reportes.comprasRecurso.reload).toHaveBeenCalled();
  });

  // HU-30 RF-10: también al cambiar de filtro con la lista vacía, que todavía es la del filtro anterior
  it('HU-30: mientras carga lo dice', async () => {
    await abrir(ReportesEmpleados, () => undefined);
    expect(texto()).toContain('Cargando las ventas por Empleado…');
    reportes.empleadosRecurso.value.set([]);
    reportes.empleadosRecurso.isLoading.set(true);
    await fixture.whenStable();
    expect(texto()).toContain('Cargando las ventas por Empleado…');
    expect(texto()).not.toContain('No hubo ventas');
    TestBed.resetTestingModule();

    await abrir(ReportesCompradores, (falso) => {
      falso.compradoresRecurso.value.set(pagina([]));
      falso.compradoresRecurso.isLoading.set(true);
    });
    expect(texto()).toContain('Cargando los clientes…');
    expect(texto()).not.toContain('Ningún cliente');
  });

  // HU-18 RF-17, RF-18: las cifras y los productos de los pedidos perdidos
  it('pedidos perdidos', async () => {
    await abrir(
      ReportesPerdidos,
      (falso) => {
        falso.resumenDePerdidosRecurso.value.set({ cantidad: 3, importe: 350, confirmados: 10, vendidos: 7, proporcion: 70 });
        falso.perdidosRecurso.value.set(
          pagina([{ idProducto: 1, codigo: null, nombre: 'Taladro', unidad: 'UNIDAD', cantidad: 1, importe: 100 }]),
        );
      },
      { seccion: 'perdidos' },
    );

    expect(texto()).toContain('Pedidos perdidos3');
    expect(texto()).toContain('350,00');
    expect(texto()).toContain('70 %');
    expect(texto()).toContain('7 de 10 confirmados');
    expect(filas()[0][0]).toBe('Taladro');
    expect(filas()[0][2]).toContain('100,00');
    expect(reportes.pedidas).toEqual(['resumen-de-perdidos', 'perdidos']);
  });

  // /code-review, RF-22: si fallan las cifras de los perdidos, también se avisa y se reintentan las dos
  it('un error de las cifras de perdidos se avisa', async () => {
    await abrir(
      ReportesPerdidos,
      (falso) => {
        falso.resumenDePerdidosRecurso.error.set({ status: 0 });
        falso.perdidosRecurso.value.set(pagina([]));
      },
      { seccion: 'perdidos' },
    );

    boton('Reintentar').click();

    expect(reportes.resumenDePerdidosRecurso.reload).toHaveBeenCalled();
    // La lista ya estaba (/code-review, ronda 2)
    expect(reportes.perdidosRecurso.reload).not.toHaveBeenCalled();
    expect(texto()).not.toContain('Importe perdido');
  });

  // HU-18 RF-22: cada lista dice cuando no hay nada, en vez de una tabla vacía
  it('sin datos lo dice cada lista', async () => {
    await abrir(ReportesProductos, (falso) => falso.productosRecurso.value.set(pagina([])));
    expect(texto()).toContain('No hubo ventas en este período.');
    expect(pantalla().querySelector('table')).toBeNull();
    TestBed.resetTestingModule();

    await abrir(ReportesSinVenta, (falso) => falso.sinVentaRecurso.value.set(pagina([])), { dias: 90 });
    expect(texto()).toContain('Ningún producto lleva más de 90 días sin venderse.');
    TestBed.resetTestingModule();

    await abrir(ReportesCompradores, (falso) => falso.compradoresRecurso.value.set(pagina([])));
    expect(texto()).toContain('Ningún cliente con cuenta compró en este período.');
    TestBed.resetTestingModule();
    await abrir(ReportesClientes, (falso) => falso.clientesRecurso.value.set(pagina([])));
    expect(texto()).toContain('Ningún cliente dejó de comprar hace más de 30 días.');
    TestBed.resetTestingModule();

    await abrir(ReportesPerdidos, (falso) => falso.perdidosRecurso.value.set(pagina([])));
    expect(texto()).toContain('No hubo pedidos perdidos en este período.');
  });

  // ponytail-review de HU-30, HU-18 RF-22: con un filtro puesto, no dice que no hubo nada; y al cambiarlo con la lista
  // vacía, que todavía es la del filtro anterior, dice que carga
  it.each([
    [ReportesProductos, 'productosRecurso', 'No hubo ventas en este período'],
    [ReportesSinVenta, 'sinVentaRecurso', 'Ningún producto lleva más de 30 días sin venderse'],
    [ReportesClientes, 'clientesRecurso', 'Ningún cliente dejó de comprar hace más de 30 días'],
    [ReportesPerdidos, 'perdidosRecurso', 'No hubo pedidos perdidos en este período'],
  ] as const)('sin datos por un filtro, y mientras carga (%o)', async (componente, recurso, sinNada) => {
    await abrir<unknown>(componente, (falso) => falso[recurso].value.set(pagina([])), { canal: 'TIENDA' });
    expect(texto()).toContain(`${sinNada} con los filtros elegidos.`);

    reportes[recurso].isLoading.set(true);
    await fixture.whenStable();
    expect(texto()).toContain('Cargando');
    expect(texto()).not.toContain(sinNada);
  });

  // «Sin venderse» no depende del tipo de cliente (HU-18 RF-13)
  it('sin venderse no nombra un filtro que no usa', async () => {
    await abrir(ReportesSinVenta, (falso) => falso.sinVentaRecurso.value.set(pagina([])), { tipo: 'TALLER' });
    expect(texto()).toContain('Ningún producto lleva más de 30 días sin venderse.');
  });

  // HU-18 RF-22: un error deja reintentar
  it('un error de carga deja reintentar', async () => {
    await abrir(ReportesClientes, (falso) => falso.clientesRecurso.error.set({ status: 0 }));

    boton('Reintentar').click();

    expect(reportes.clientesRecurso.reload).toHaveBeenCalled();
  });
});
