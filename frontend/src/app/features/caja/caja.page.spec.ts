import { signal, Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';

import { CajasService } from '../../core/api/cajas.service';
import { Caja, CajaEnLista, DatosDeMovimientoDeCaja, MiCaja } from '../../core/modelos/caja';
import { Pagina } from '../../core/modelos/pagina';
import { Rol } from '../../core/modelos/usuario';
import { SesionService } from '../../core/sesion/sesion.service';
import { recurso } from '../../shared/recursos/recurso-falso.spec-helper';
import { CajaFichaPage } from './caja-ficha.page';
import { CajaPage } from './caja.page';

// Como responde /api/cajas a su dueño, un Empleado: sin lo esperado (CajaIntegracionTest)
const ABIERTA: Caja = {
  idCaja: 5,
  cajero: 'Eva Rojas',
  propia: true,
  abierta: '2026-12-27T08:05:00',
  montoInicial: 100,
  sirveHoy: true,
  cerrada: null,
  cerradaPor: null,
  contado: null,
  diferencia: null,
  nota: null,
  totales: null,
  movimientos: [],
};

const CERRADA: Caja = {
  ...ABIERTA,
  cerrada: '2026-12-27T18:00:00',
  cerradaPor: 'Rosa Vaca',
  contado: 260,
  diferencia: -10,
  nota: 'Faltó un vuelto',
  totales: { ventas: 200, ingresos: 20, retiros: 50, anulaciones: 0, devoluciones: 0, compras: 0, reintegros: 0, esperado: 270 },
  movimientos: [
    { idMovimientoCaja: 1, tipo: 'VENTA', monto: 200, motivo: null, idPedido: 31, idCompra: null, fecha: '2026-12-27T09:00:00' },
    { idMovimientoCaja: 2, tipo: 'RETIRO', monto: 50, motivo: 'Banco', idPedido: null, idCompra: null, fecha: '2026-12-27T10:00:00' },
  ],
};

const EN_LISTA: CajaEnLista = {
  idCaja: 5,
  cajero: 'Eva Rojas',
  abierta: ABIERTA.abierta,
  cerrada: null,
  contado: null,
  diferencia: null,
  sirveHoy: true,
};

class CajasFalso {
  readonly propia = recurso<MiCaja>({ caja: null });
  readonly deLista = recurso<Pagina<CajaEnLista>>({
    contenido: [],
    pagina: 0,
    tamano: 20,
    totalElementos: 0,
    totalPaginas: 0,
  });
  readonly una = recurso<Caja>(CERRADA);
  id: Signal<number | null> | null = null;
  puede: Signal<boolean> | null = null;
  readonly abrir = vi.fn((_monto: number): Promise<Caja> => Promise.resolve(ABIERTA));
  readonly anotar = vi.fn((_id: number, _datos: DatosDeMovimientoDeCaja): Promise<Caja> => Promise.resolve(ABIERTA));
  readonly cerrar = vi.fn(
    (_id: number, _contado: number, _nota: string | null): Promise<Caja> => Promise.resolve(CERRADA),
  );
  mia(puede: Signal<boolean>) {
    this.puede = puede;
    return this.propia;
  }
  lista() {
    return this.deLista;
  }
  caja(id: Signal<number | null>) {
    this.id = id;
    return this.una;
  }
}

// HU-27: «Caja» y la ficha de una
describe('Caja', () => {
  let harness: RouterTestingHarness;
  let cajas: CajasFalso;

  async function abrir(
    url = '/caja',
    rol: Rol = 'EMPLEADO',
    configurar: (falso: CajasFalso) => void = () => {},
  ): Promise<void> {
    TestBed.resetTestingModule();
    cajas = new CajasFalso();
    configurar(cajas);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'caja', component: CajaPage },
          { path: 'caja/:id', component: CajaFichaPage },
        ]),
        { provide: CajasService, useValue: cajas },
        { provide: SesionService, useValue: { rol: signal(rol) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.fixture.autoDetectChanges();
    await harness.fixture.whenStable();
  }

  const conCaja = (cambios: Partial<Caja> = {}) => (falso: CajasFalso) =>
    falso.propia.value.set({ caja: { ...ABIERTA, ...cambios } });
  const pantalla = () => harness.fixture.nativeElement as HTMLElement;
  const texto = () => (pantalla().textContent ?? '').replace(/\s+/g, ' ');
  const campo = (id: string) => pantalla().querySelector<HTMLInputElement>(`#${id}`)!;

  async function escribir(id: string, valor: string): Promise<void> {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  async function enviar(id: string): Promise<void> {
    campo(id).closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await esperar();
  }

  async function esperar(): Promise<void> {
    await new Promise((listo) => setTimeout(listo));
    await harness.fixture.whenStable();
  }

  async function confirmar(): Promise<void> {
    Array.from(pantalla().querySelectorAll<HTMLButtonElement>('dialog button'))
      .find((cada) => cada.textContent?.trim() === 'Cerrar la caja')!
      .click();
    await esperar();
  }

  it('RF-18: el cierre va después del movimiento, y destacado solo si no hay otra cosa que hacer', async () => {
    await abrir('/caja', 'EMPLEADO', conCaja());
    const titulos = Array.from(pantalla().querySelectorAll('.columnas h2')).map((cada) => cada.textContent?.trim());
    expect(titulos).toEqual(['La cuenta', 'Retiro o ingreso', 'Cerrar la caja']);
    const cerrar = () => campo('caja-contado').closest('form')!.querySelector('button')!;
    expect(cerrar().className).toBe('secundario');

    await abrir('/caja', 'EMPLEADO', conCaja({ sirveHoy: false }));
    expect(cerrar().className).toBe('principal');
  });

  it('RF-1: abre con el monto contado, y 0 vale', async () => {
    await abrir();
    await enviar('monto-inicial');
    expect(texto()).toContain('Escriba el monto con números');
    expect(document.activeElement).toBe(campo('monto-inicial'));
    expect(cajas.abrir).not.toHaveBeenCalled();

    await escribir('monto-inicial', '0');
    await enviar('monto-inicial');
    expect(cajas.abrir).toHaveBeenCalledWith(0);
    expect(texto()).toContain('Su caja');
  });

  it('RF-2: si ya la abrió en otra pestaña, lo dice y la muestra', async () => {
    await abrir('/caja', 'EMPLEADO', (falso) =>
      falso.abrir.mockRejectedValue({ status: 409, detail: 'x', codigo: 'CAJA_YA_ABIERTA' }),
    );
    await escribir('monto-inicial', '100');
    await enviar('monto-inicial');
    expect(texto()).toContain('Ya tiene una caja abierta.');
    expect(cajas.propia.reload).toHaveBeenCalled();
  });

  it('RF-5: anota un retiro con su motivo y vacía el formulario', async () => {
    await abrir('/caja', 'EMPLEADO', conCaja());
    await enviar('caja-monto');
    expect(texto()).toContain('Elija si entra o sale dinero.');
    expect(document.activeElement).toBe(campo('caja-tipo'));

    campo('caja-tipo').click();
    await escribir('caja-monto', '0');
    await escribir('caja-motivo', ' Banco ');
    await enviar('caja-monto');
    expect(texto()).toContain('El monto tiene que ser mayor que 0.');
    expect(cajas.anotar).not.toHaveBeenCalled();

    await escribir('caja-monto', '50,5');
    await enviar('caja-monto');
    expect(cajas.anotar).toHaveBeenCalledWith(5, { tipo: 'RETIRO', monto: 50.5, motivo: 'Banco' });
    expect(texto()).toContain('Se anotó el retiro.');
    expect(campo('caja-monto').value).toBe('');
    // Vacío por haberse anotado: seguir con otra cosa no marca errores
    expect(document.activeElement).not.toBe(campo('caja-tipo'));
    expect(pantalla().querySelector('.error')).toBeNull();
  });

  it('RF-5: sin respuesta del servidor no invita a repetir, y vuelve a pedir la caja', async () => {
    await abrir('/caja', 'EMPLEADO', (falso) => {
      conCaja()(falso);
      falso.anotar.mockRejectedValue({ status: 0, detail: 'x', codigo: 'SIN_CONEXION' });
    });
    campo('caja-tipo').click();
    await escribir('caja-monto', '300');
    await escribir('caja-motivo', 'Banco');
    await enviar('caja-monto');
    expect(texto()).toContain('Revise la caja antes de repetirlo.');
    expect(cajas.propia.reload).toHaveBeenCalled();
  });

  it('RF-12: si el Administrador se la cerró, queda dicho al pasar a abrir otra', async () => {
    await abrir('/caja', 'EMPLEADO', (falso) => {
      conCaja()(falso);
      falso.cerrar.mockRejectedValue({ status: 409, detail: 'x', codigo: 'CAJA_CERRADA' });
      falso.propia.reload.mockImplementation(() => {
        falso.propia.value.set({ caja: null });
        return true;
      });
    });
    await escribir('caja-contado', '100');
    await enviar('caja-contado');
    await confirmar();
    expect(texto()).toContain('Abrir su caja');
    expect(texto()).toContain('Esta caja ya se cerró.');
    expect(cajas.deLista.reload).toHaveBeenCalled();
  });

  it('RF-9: sin lo esperado, dice cuándo se muestra; el Administrador lo ve', async () => {
    await abrir('/caja', 'EMPLEADO', conCaja());
    expect(texto()).toContain('Lo esperado se muestra al cerrar la caja.');

    await abrir('/caja', 'ADMINISTRADOR', conCaja({ totales: CERRADA.totales }));
    expect(texto()).toContain('EsperadoBs 270,00');
    expect(texto()).not.toContain('Lo esperado se muestra');
  });

  it('RF-10: cierra con lo contado después de confirmar, y lleva a su ficha', async () => {
    await abrir('/caja', 'EMPLEADO', conCaja());
    await escribir('caja-contado', '270');
    await enviar('caja-contado');
    expect(cajas.cerrar).not.toHaveBeenCalled();
    await confirmar();

    expect(cajas.cerrar).toHaveBeenCalledWith(5, 270, null);
    expect(TestBed.inject(Router).url).toBe('/caja/5');
  });

  it('RF-11: si no coincide, pide la nota sin decir cuánto falta', async () => {
    await abrir('/caja', 'EMPLEADO', (falso) => {
      conCaja()(falso);
      falso.cerrar.mockRejectedValueOnce({ status: 409, detail: 'x', codigo: 'CAJA_NO_COINCIDE' });
    });
    await escribir('caja-contado', '260');
    await enviar('caja-contado');
    await confirmar();
    expect(texto()).toContain('Lo contado no coincide con lo esperado.');
    expect(document.activeElement).toBe(campo('caja-nota'));

    await escribir('caja-nota', ' Faltó un vuelto ');
    await enviar('caja-contado');
    await confirmar();
    expect(cajas.cerrar).toHaveBeenLastCalledWith(5, 260, 'Faltó un vuelto');
  });

  it('RF-13: una de otro día solo se cierra', async () => {
    await abrir('/caja', 'EMPLEADO', conCaja({ sirveHoy: false }));
    expect(texto()).toContain('Sin cerrar');
    expect(campo('caja-contado')).not.toBeNull();
    expect(campo('caja-monto')).toBeNull();
  });

  it('RF-13: el Administrador cierra la de otro, sin anotarle movimientos', async () => {
    await abrir('/caja/5', 'ADMINISTRADOR', (falso) => falso.una.value.set({ ...ABIERTA, propia: false }));
    expect(texto()).toContain('Caja de Eva Rojas');
    expect(campo('caja-contado')).not.toBeNull();
    expect(campo('caja-monto')).toBeNull();
  });

  it('RF-12: si otro la cerró, lo avisa y se pone al día', async () => {
    await abrir('/caja/5', 'ADMINISTRADOR', (falso) => {
      falso.una.value.set(ABIERTA);
      falso.cerrar.mockRejectedValue({ status: 409, detail: 'x', codigo: 'CAJA_CERRADA' });
    });
    await escribir('caja-contado', '1');
    await enviar('caja-contado');
    await confirmar();
    expect(texto()).toContain('Esta caja ya se cerró.');
    expect(cajas.una.reload).toHaveBeenCalled();
  });

  it('RF-14: el Contador ve solo la lista', async () => {
    await abrir('/caja', 'CONTADOR', (falso) =>
      falso.deLista.value.set({
        contenido: [
          EN_LISTA,
          { ...EN_LISTA, idCaja: 4, sirveHoy: false },
          { ...EN_LISTA, idCaja: 3, cerrada: CERRADA.cerrada, contado: 260, diferencia: -10 },
          { ...EN_LISTA, idCaja: 2, cerrada: CERRADA.cerrada, contado: 280, diferencia: 10 },
          { ...EN_LISTA, idCaja: 1, cerrada: CERRADA.cerrada, contado: 270, diferencia: 0 },
        ],
        pagina: 0,
        tamano: 20,
        totalElementos: 5,
        totalPaginas: 1,
      }),
    );
    expect(cajas.puede!()).toBe(false);
    expect(campo('monto-inicial')).toBeNull();
    const estados = Array.from(pantalla().querySelectorAll('.estado')).map((cada) =>
      cada.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(estados).toEqual(['Abierta', 'Sin cerrar', 'Faltante Bs 10,00', 'Sobrante Bs 10,00', 'Cuadra']);
    expect(pantalla().querySelector('tbody a')?.getAttribute('href')).toBe('/caja/5');
  });

  it('RF-15: la ficha cerrada, con la cuenta, la diferencia, la nota y los movimientos', async () => {
    await abrir('/caja/5');
    expect(cajas.id!()).toBe(5);
    for (const dato of [
      'Faltante Bs 10,00',
      'EsperadoBs 270,00',
      'ContadoBs 260,00',
      'por Rosa Vaca',
      'Nota: Faltó un vuelto',
      '+ Bs 200,00',
      '− Bs 50,00',
      'Banco',
    ]) {
      expect(texto()).toContain(dato);
    }
    expect(pantalla().querySelector('.movimientos a')?.getAttribute('href')).toBe('/pedidos/31');
    expect(campo('caja-contado')).toBeNull();
  });

  // HU-32 RF-27: la ficha de la compra la abren los que pueden verla
  it('HU-32: las compras y sus anulaciones, con su número', async () => {
    const conCompras = (falso: CajasFalso) =>
      falso.una.value.set({
        ...CERRADA,
        totales: { ...CERRADA.totales!, compras: 700, reintegros: 300 },
        movimientos: [
          { ...CERRADA.movimientos[0], tipo: 'COMPRA', monto: 700, idPedido: null, idCompra: 9 },
          { ...CERRADA.movimientos[1], tipo: 'REINTEGRO', monto: 300, motivo: null, idCompra: 8 },
        ],
      });
    await abrir('/caja/5', 'CONTADOR', conCompras);
    expect(texto()).toContain('Compras− Bs 700,00');
    expect(texto()).toContain('Compras anuladas+ Bs 300,00');
    expect(pantalla().querySelector('.movimientos a')?.getAttribute('href')).toBe('/compras/9');
    expect(texto()).toMatch(/Compra anulada N.º 8.*\+ Bs 300,00/);

    await abrir('/caja/5', 'EMPLEADO', conCompras);
    expect(texto()).toContain('Compra N.º 9');
    expect(pantalla().querySelector('.movimientos a')).toBeNull();
  });

  it('RF-16: la que no existe, o un número que no es, no se encuentra', async () => {
    await abrir('/caja/abc');
    expect(cajas.id!()).toBeNull();
    expect(texto()).toContain('No encontramos esa caja');
  });
});
