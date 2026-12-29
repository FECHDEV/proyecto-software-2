import { signal, Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { CajasService } from '../../core/api/cajas.service';
import { ComprasService } from '../../core/api/compras.service';
import { ProveedoresService } from '../../core/api/proveedores.service';
import { cambiosSinGuardarGuard } from '../../core/guards/cambios-sin-guardar.guard';
import { CajaAbierta } from '../../core/modelos/caja';
import {
  Compra,
  CompraEnLista,
  DatosDeCompra,
  DatosDePago,
  FiltrosDeCompras,
  ProductoParaCompra,
} from '../../core/modelos/compra';
import { Pagina } from '../../core/modelos/pagina';
import { Proveedor } from '../../core/modelos/proveedor';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { CompraPage } from './compra.page';
import { ComprasPage } from './compras.page';
import { NuevaCompraPage } from './nueva-compra.page';

// Como responde /api/compras (ComprasIntegracionTest)
const COMPRA: Compra = {
  idCompra: 9,
  fecha: '2026-12-29T09:05:00',
  registradaPor: 'Rosa Vaca',
  idProveedor: 3,
  proveedor: 'Aceros Núñez',
  factura: '4512',
  nota: null,
  total: 700,
  estado: 'POR_PAGAR',
  vence: '2099-01-10',
  vencida: false,
  lineas: [{ idProducto: 7, nombre: 'Martillo', unidad: 'UNIDAD', cantidad: 10, costo: 70, importe: 700 }],
  pago: null,
  anulacion: null,
};

const PAGADA: Compra = {
  ...COMPRA,
  estado: 'PAGADA',
  vence: null,
  pago: {
    fecha: '2026-12-29T10:00:00',
    por: 'Rosa Vaca',
    medio: 'EFECTIVO',
    comprobante: null,
    cajero: 'Luis Paz',
    vuelveALaCaja: true,
  },
};

const MARTILLO: ProductoParaCompra = {
  idProducto: 7,
  codigo: 'HER-0007',
  nombre: 'Martillo',
  unidad: 'UNIDAD',
  activo: true,
  stock: 10,
  costo: 60,
  precio: 85,
  entradas: { cantidad: 10, ultima: '2026-12-28T10:00:00' },
};
const CABLE: ProductoParaCompra = { ...MARTILLO, idProducto: 8, nombre: 'Cable', unidad: 'METRO', costo: null, entradas: null };

const proveedor = (idProveedor: number, nombre: string, activo = true): Proveedor => ({
  idProveedor,
  nombre,
  activo,
  contacto: null,
  telefono: null,
  nit: null,
  nota: null,
  deuda: 0,
  vencido: 0,
});

class ComprasFalso {
  readonly deLista = recurso<Pagina<CompraEnLista>>({ contenido: [COMPRA], pagina: 0, tamano: 20, totalElementos: 1, totalPaginas: 1 });
  readonly deProductos = recurso<ProductoParaCompra[]>([MARTILLO, CABLE]);
  readonly una = recurso<Compra>(COMPRA);
  filtros!: Signal<FiltrosDeCompras>;
  id!: Signal<number | null>;
  texto!: Signal<string>;
  readonly registrar = vi.fn((_datos: DatosDeCompra) => Promise.resolve(COMPRA));
  readonly pagar = vi.fn((_id: number, _datos: DatosDePago) => Promise.resolve(PAGADA));
  readonly anular = vi.fn((_id: number, motivo: string) =>
    Promise.resolve<Compra>({
      ...PAGADA,
      estado: 'ANULADA',
      anulacion: { fecha: '2026-12-29T11:00:00', por: 'Rosa Vaca', motivo, volvioALaCaja: true },
    }),
  );
  lista(filtros: Signal<FiltrosDeCompras>) {
    this.filtros = filtros;
    return this.deLista;
  }
  productos(texto: Signal<string>) {
    this.texto = texto;
    return this.deProductos;
  }
  compra(id: Signal<number | null>) {
    this.id = id;
    return this.una;
  }
}

// HU-32: la lista, la ficha y «Registrar compra»
describe('Compras', () => {
  let harness: RouterTestingHarness;
  let compras: ComprasFalso;
  let proveedores: ReturnType<typeof recurso<Proveedor[]>>;
  let cajas: ReturnType<typeof recurso<CajaAbierta[]>>;

  async function abrir(url: string, rol: Rol = 'ADMINISTRADOR', configurar: (falso: ComprasFalso) => void = () => {}) {
    TestBed.resetTestingModule();
    compras = new ComprasFalso();
    configurar(compras);
    proveedores = recurso([proveedor(3, 'Aceros Núñez'), proveedor(4, 'Viejo', false)]);
    cajas = recurso([{ idCaja: 5, cajero: 'Luis Paz', abierta: '2026-12-29T08:00:00' }]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'compras', component: ComprasPage },
          { path: 'compras/nueva', component: NuevaCompraPage, canDeactivate: [cambiosSinGuardarGuard] },
          { path: 'compras/:id', component: CompraPage },
        ]),
        { provide: ComprasService, useValue: compras },
        { provide: ProveedoresService, useValue: { lista: () => proveedores } },
        { provide: CajasService, useValue: { abiertas: () => cajas } },
        { provide: SesionService, useValue: { rol: signal(rol), autenticado: signal(true) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  const url = () => TestBed.inject(Router).url;
  const pantalla = () => harness.fixture.nativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  const campo = (id: string) => pantalla().querySelector<HTMLInputElement>(`#${id}`)!;
  const boton = (nombre: string) =>
    Array.from(pantalla().querySelectorAll('button')).find((cada) => cada.textContent?.trim() === nombre);

  async function esperar(): Promise<void> {
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
  }

  async function escribir(id: string, valor: string): Promise<void> {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    campo(id).dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  }

  async function tocar(id: string): Promise<void> {
    campo(id).click();
    await harness.fixture.whenStable();
  }

  async function enviar(dentro: string): Promise<void> {
    campo(dentro).closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await esperar();
  }

  async function agregar(nombre: string): Promise<void> {
    Array.from(pantalla().querySelectorAll<HTMLButtonElement>('.resultado'))
      .find((cada) => cada.textContent?.includes(nombre))!
      .click();
    await harness.fixture.whenStable();
  }

  // La compra de los 10 martillos a Bs 70
  async function armar(): Promise<void> {
    await abrir('/compras/nueva');
    await escribir('compra-proveedor', '3');
    await agregar('Martillo');
    await escribir('compra-cantidad-7', '10');
    await escribir('compra-costo-7', '70');
  }

  describe('la lista', () => {
    it('RF-23: cada compra con su estado, y los filtros en la dirección', async () => {
      await abrir('/compras?estado=basura&proveedor=x&pagina=-1');
      expect(compras.filtros()).toEqual({ proveedor: null, estado: null, pagina: 0 });
      expect(pantalla().querySelector('tbody a')?.getAttribute('href')).toBe('/compras/9');
      expect(texto()).toMatch(/Por pagar ?Vence el 10\/01\/2099/);

      await escribir('filtro-proveedor', '4'); // el desactivado conserva sus compras
      await escribir('filtro-estado', 'VENCIDAS');
      expect(url()).toBe('/compras?proveedor=4&estado=VENCIDAS');
      expect(compras.filtros()).toEqual({ proveedor: 4, estado: 'VENCIDAS', pagina: 0 });
    });

    it('RF-17: una vencida lo dice', async () => {
      await abrir('/compras', 'CONTADOR', (falso) =>
        falso.deLista.value.update((pagina) => ({
          ...pagina!,
          contenido: [{ ...COMPRA, vencida: true, vence: '2026-12-01' }],
        })),
      );
      expect(texto()).toMatch(/Vencida ?Venció el 01\/12\/2026/);
      expect(texto()).not.toContain('Registrar compra');
    });

    it('RF-23: sin los proveedores del filtro, lo dice y los vuelve a pedir', async () => {
      await abrir('/compras?proveedor=3');
      proveedores.value.set(undefined);
      proveedores.error.set({ status: 0 });
      await harness.fixture.whenStable();
      expect(texto()).toContain('No se pudieron traer los proveedores del filtro.');
      boton('Traer los proveedores')!.click();
      expect(proveedores.reload).toHaveBeenCalled();
      expect(pantalla().querySelector('tbody tr')).not.toBeNull();
    });

    it('RF-23: pasa de página, y si no hay nada lo dice', async () => {
      await abrir('/compras', 'ADMINISTRADOR', (falso) =>
        falso.deLista.value.update((pagina) => ({ ...pagina!, totalPaginas: 2, totalElementos: 21 })),
      );
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
      boton('Anterior')!.click(); // antes de la primera, se ignora
      boton('Siguiente')!.click();
      expect(navegar).toHaveBeenCalledExactlyOnceWith([], expect.objectContaining({ queryParams: { pagina: 1 } }));

      await abrir('/compras?estado=ANULADAS', 'ADMINISTRADOR', (falso) =>
        falso.deLista.value.update((pagina) => ({ ...pagina!, contenido: [] })),
      );
      expect(texto()).toContain('No hay compras con ese filtro.');
      compras.deLista.error.set({ status: 0 });
      await harness.fixture.whenStable();
      boton('Reintentar')!.click();
      expect(compras.deLista.reload).toHaveBeenCalled();
    });
  });

  describe('registrar', () => {
    it('RF-5, RF-10, RF-15: al contado, desde una caja, y lleva a la ficha', async () => {
      await armar();
      expect(texto()).toContain('Total Bs 700,00');
      await escribir('compra-factura', ' 4512 ');
      await tocar('compra-forma');
      await tocar('compra-medio');
      await enviar('compra-forma');
      expect(texto()).toContain('Elija de qué caja salió el dinero.');
      expect(document.activeElement).toBe(campo('compra-caja'));
      expect(compras.registrar).not.toHaveBeenCalled();

      await escribir('compra-caja', '5');
      await enviar('compra-forma');
      expect(compras.registrar).toHaveBeenCalledWith({
        idProveedor: 3,
        factura: '4512',
        nota: null,
        lineas: [{ idProducto: 7, cantidad: 10, costo: 70 }],
        credito: false,
        vence: null,
        medio: 'EFECTIVO',
        comprobante: null,
        idCaja: 5,
      });
      expect(url()).toBe('/compras/9');
    });

    it('RF-12, RF-14: a crédito no pide cómo se pagó, aunque se haya elegido antes', async () => {
      await armar();
      await tocar('compra-forma');
      await tocar('compra-medio-TRANSFERENCIA');
      await enviar('compra-forma');
      expect(texto()).toContain('Escriba el número de comprobante');

      await tocar('compra-forma-credito');
      expect(campo('compra-comprobante')).toBeNull();
      await escribir('compra-vence', '2020-01-01');
      await enviar('compra-forma');
      expect(texto()).toContain('no puede ser anterior a hoy');
      expect(document.activeElement).toBe(campo('compra-vence'));

      await escribir('compra-vence', '2099-01-10');
      await enviar('compra-forma');
      expect(compras.registrar.mock.calls[0][0]).toMatchObject({
        credito: true,
        vence: '2099-01-10',
        medio: null,
        comprobante: null,
        idCaja: null,
      });
    });

    it('RF-7: dice qué falta, y el foco va al primero', async () => {
      await abrir('/compras/nueva');
      await enviar('compra-forma');
      for (const falta of ['Elija el proveedor.', 'Agregue al menos un producto.', 'Elija si es al contado o a crédito.']) {
        expect(texto()).toContain(falta);
      }
      expect(document.activeElement).toBe(campo('compra-proveedor'));

      await agregar('Martillo');
      await escribir('compra-cantidad-7', '1,5');
      await escribir('compra-costo-7', '0');
      await enviar('compra-forma');
      expect(texto()).toContain('Este producto se cuenta en números enteros.');
      expect(texto()).toContain('El costo tiene que ser mayor que 0.');
    });

    it('RF-3, RF-9: solo los proveedores activos, y avisa las entradas sueltas', async () => {
      await abrir('/compras/nueva');
      expect(Array.from(campo('compra-proveedor').querySelectorAll('option')).map((cada) => cada.textContent?.trim())).toEqual([
        'Elija un proveedor',
        'Aceros Núñez',
      ]);
      await agregar('Martillo');
      expect(document.activeElement).toBe(campo('compra-cantidad-7'));
      expect(texto()).toContain('Hay 10 unidades · Costo actual Bs 60,00 · Se vende a Bs 85,00');
      expect(texto()).toContain('ya entraron 10 unidades sin compra, la última vez el 28/12/2026');

      expect(campo('compra-cantidad-7').getAttribute('aria-describedby')).toContain('entradas');

      await agregar('Cable');
      expect(texto()).toContain('Sin costo cargado');
      await agregar('Martillo'); // no se repite
      expect(pantalla().querySelectorAll('app-linea-de-compra')).toHaveLength(2);
      expect(document.activeElement).toBe(campo('compra-cantidad-7'));

      pantalla().querySelector<HTMLButtonElement>('button[aria-label="Quitar Martillo"]')!.click();
      await harness.fixture.whenStable();
      expect(pantalla().querySelectorAll('app-linea-de-compra')).toHaveLength(1);
      expect(campo('compra-cantidad-8')).not.toBeNull();
    });

    it('RF-7, RF-8: lo que rechaza el servidor va a su campo', async () => {
      await armar();
      await tocar('compra-forma-credito');
      compras.registrar.mockRejectedValueOnce({
        status: 400,
        detail: 'x',
        codigo: 'DATOS_INVALIDOS',
        errores: [{ campo: 'lineas[0].cantidad', mensaje: 'haría pasar el stock de 9.999.999,99' }],
      });
      await enviar('compra-forma');
      expect(texto()).toContain('La cantidad haría pasar el stock de 9.999.999,99.');
      expect(document.activeElement).toBe(campo('compra-cantidad-7'));

      compras.registrar.mockRejectedValueOnce({
        status: 400,
        detail: 'x',
        codigo: 'DATOS_INVALIDOS',
        errores: [{ campo: 'factura', mensaje: 'ya está en otra compra a este proveedor' }],
      });
      await enviar('compra-forma');
      expect(texto()).toContain('El número de factura ya está en otra compra a este proveedor.');
      expect(document.activeElement).toBe(campo('compra-factura'));
    });

    it('RF-3, RF-16: el proveedor desactivado o la caja cerrada se eligen de nuevo', async () => {
      await armar();
      await tocar('compra-forma');
      await tocar('compra-medio');
      await escribir('compra-caja', '5');
      compras.registrar.mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'CAJA_NO_DISPONIBLE' });
      await enviar('compra-forma');
      expect(campo('compra-caja').value).toBe('');
      expect(texto()).toContain('La caja elegida ya se cerró');
      expect(cajas.reload).toHaveBeenCalled();

      await escribir('compra-caja', 'NINGUNA');
      compras.registrar.mockRejectedValueOnce({
        status: 400,
        detail: 'x',
        codigo: 'DATOS_INVALIDOS',
        errores: [{ campo: 'idProveedor', mensaje: 'ya no está activo; elija otro' }],
      });
      await enviar('compra-forma');
      expect(texto()).toContain('El proveedor ya no está activo; elija otro.');
      expect(proveedores.reload).toHaveBeenCalled();
      expect(document.activeElement).toBe(campo('compra-proveedor'));
    });

    it('sin respuesta no invita a repetirla, y salir pregunta', async () => {
      await armar();
      await tocar('compra-forma-credito');
      compras.registrar.mockRejectedValueOnce({ status: 0, detail: 'x' });
      await enviar('compra-forma');
      expect(texto()).toContain('no sabemos si se registró');

      void TestBed.inject(Router).navigateByUrl('/compras');
      // La navegación queda pendiente hasta contestar: whenStable la esperaría
      await vi.waitFor(() => expect(texto()).toContain('Tiene cambios sin guardar'));
      boton('Salir sin guardar')!.click();
      await esperar();
      expect(url()).toBe('/compras');
    });

    it('salir mientras se registra avisa que puede quedar, y no trae de vuelta', async () => {
      await armar();
      await tocar('compra-forma-credito');
      let responder!: (compra: Compra) => void;
      compras.registrar.mockReturnValueOnce(new Promise((listo) => (responder = listo)));
      await enviar('compra-forma');
      void TestBed.inject(Router).navigateByUrl('/compras');
      await vi.waitFor(() => expect(texto()).toContain('puede quedar registrada igual'));
      boton('Salir')!.click();
      await esperar();
      responder(COMPRA);
      await esperar();
      expect(url()).toBe('/compras');
    });

    it('sin proveedores activos, lleva a crearlos', async () => {
      await abrir('/compras/nueva');
      proveedores.value.set([]);
      await harness.fixture.whenStable();
      expect(texto()).toContain('hace falta un proveedor activo');
    });
  });

  describe('la ficha', () => {
    it('RF-23: lo registrado; el Contador no la cambia', async () => {
      await abrir('/compras/9', 'CONTADOR');
      expect(compras.id()).toBe(9);
      for (const dato of ['Compra N.º 9', 'Aceros Núñez', 'por Rosa Vaca', '4512', '10 unidades', 'falta pagarla. Vence el 10/01/2099.']) {
        expect(texto()).toContain(dato);
      }
      expect(pantalla().querySelector('button')).toBeNull();

      await abrir('/compras/abc');
      expect(texto()).toContain('No encontramos esa compra');
      await abrir('/compras/99', 'CONTADOR', (falso) => {
        falso.una.value.set(undefined);
        falso.una.error.set({ status: 500 });
      });
      boton('Reintentar')!.click();
      expect(compras.una.reload).toHaveBeenCalled();
    });

    it('RF-13 a RF-16: registra el pago', async () => {
      await abrir('/compras/9');
      boton('Registrar pago')!.click();
      expect(cajas.reload).toHaveBeenCalled();
      await enviar('pago-medio');
      expect(texto()).toContain('Elija cómo se pagó.');

      await tocar('pago-medio');
      await escribir('pago-caja', '5');
      compras.pagar.mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'CAJA_NO_DISPONIBLE' });
      await enviar('pago-medio');
      expect(texto()).toContain('La caja elegida ya se cerró');
      expect(campo('pago-caja').value).toBe('');

      await escribir('pago-caja', '5');
      await enviar('pago-medio');
      expect(compras.pagar).toHaveBeenLastCalledWith(9, { medio: 'EFECTIVO', comprobante: null, idCaja: 5 });
      expect(texto()).toContain('Salió deLa caja de Luis Paz');
      expect(boton('Registrar pago')).toBeUndefined();
      expect(document.activeElement?.textContent).toBe('Pagada');
    });

    it('RF-18, RF-21: anula con un motivo, y dice qué pasa con el dinero', async () => {
      await abrir('/compras/9', 'ADMINISTRADOR', (falso) => falso.una.value.set(PAGADA));
      boton('Anular compra')!.click();
      expect(texto()).toContain('Los Bs 700,00 vuelven a la caja de Luis Paz.');
      await enviar('anulacion-motivo');
      expect(texto()).toContain('Escriba por qué se anula.');

      await escribir('anulacion-motivo', ' Mal cargada ');
      await enviar('anulacion-motivo');
      expect(compras.anular).toHaveBeenCalledWith(9, 'Mal cargada');
      expect(texto()).toContain('El dinero volvió a la caja de Luis Paz.');
      expect(boton('Anular compra')).toBeUndefined();
    });

    it('RF-21: si la caja ya se cerró, avisa que el dinero no vuelve', async () => {
      await abrir('/compras/9', 'ADMINISTRADOR', (falso) =>
        falso.una.value.set({ ...PAGADA, pago: { ...PAGADA.pago!, vuelveALaCaja: false } }),
      );
      expect(texto()).toContain('no vuelven a ninguna caja');
    });

    it('RF-19: dice todos los productos que lo impiden', async () => {
      await abrir('/compras/9');
      compras.anular.mockRejectedValueOnce({
        status: 409,
        detail: 'x',
        codigo: 'COMPRA_NO_ANULABLE',
        lineas: [
          { idProducto: 7, nombre: 'Martillo', disponible: 4, otraUnidad: false },
          { idProducto: 8, nombre: 'Cable', disponible: 9, otraUnidad: true },
        ],
      });
      await escribir('anulacion-motivo', 'x');
      await enviar('anulacion-motivo');
      expect(texto()).toContain('de Martillo quedan 4 unidades; Cable ahora se cuenta en otra unidad.');
      expect(compras.una.reload).toHaveBeenCalled();
    });
  });
});
