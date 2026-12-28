import { Component, createComponent, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as lucide from '@lucide/angular';

import { Icono } from './icono';
import { NombreDeIcono, TRAZOS } from './trazos';

@Component({ template: '<svg [appIcono]="nombre()" class="icono" aria-hidden="true"></svg>', imports: [Icono] })
class Pantalla {
  readonly nombre = signal<NombreDeIcono>('house');
}

function atributos(elemento: Element): Record<string, string> {
  return Object.fromEntries(
    Array.from(elemento.attributes)
      .filter(({ name }) => !/^(class|_ng|ng-|lucide|title)/.test(name))
      .map(({ name, value }) => [name, value]),
  );
}

function dibujo(svg: Element): unknown {
  return {
    svg: atributos(svg),
    trazos: Array.from(svg.children).map((trazo) => [trazo.tagName, trazo.namespaceURI, atributos(trazo)]),
  };
}

describe('Icono', () => {
  const nombres = Object.keys(TRAZOS) as NombreDeIcono[];

  // Los trazos son una copia: así se nota si Lucide cambia un dibujo o si uno se copió mal
  it.each(nombres)('%s se dibuja igual que el de Lucide', (nombre) => {
    const clase = `Lucide${nombre.replace(/(^|-)([a-z0-9])/g, (_, __, letra: string) => letra.toUpperCase())}`;
    const hostElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const original = createComponent((lucide as unknown as Record<string, lucide.LucideIcon>)[clase], {
      hostElement,
      environmentInjector: TestBed.inject(EnvironmentInjector),
    });
    original.changeDetectorRef.detectChanges();
    const nuestro = TestBed.createComponent(Pantalla);
    nuestro.componentInstance.nombre.set(nombre);
    nuestro.detectChanges();

    const svg = (nuestro.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.children.length).toBeGreaterThan(0);
    expect(dibujo(svg)).toEqual(dibujo(hostElement));
  });

  it('conserva la clase de quien lo usa y cambia de dibujo', () => {
    const fijo = TestBed.createComponent(Pantalla);
    fijo.detectChanges();
    const svg = (fijo.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('class')).toBe('icono');

    fijo.componentInstance.nombre.set('x');
    fijo.detectChanges();
    expect(svg.children.length).toBe(TRAZOS.x.length);
  });
});
