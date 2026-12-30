import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FilaTocable } from './fila-tocable';

@Component({
  imports: [FilaTocable],
  template: `
    <table>
      <tbody>
        <tr appFilaTocable>
          <th><a href="#uno" (click)="tocar($event)">N.º 1</a></th>
          <td id="dato">Ana</td>
          <td><button type="button">Otra cosa</button></td>
        </tr>
      </tbody>
    </table>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Tabla {
  readonly toques: MouseEvent[] = [];

  tocar(evento: MouseEvent): void {
    evento.preventDefault();
    this.toques.push(evento);
  }
}

// HU-27 RF-19 y HU-32 RF-28
describe('FilaTocable', () => {
  function crear(): { toques: MouseEvent[]; en: (selector: string) => HTMLElement } {
    const fixture = TestBed.createComponent(Tabla);
    fixture.detectChanges();
    return {
      toques: fixture.componentInstance.toques,
      en: (selector) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!,
    };
  }

  it('tocar un dato sigue el enlace de la fila, también en otra pestaña', () => {
    const { toques, en } = crear();
    en('#dato').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    expect(toques).toHaveLength(1);
    expect(toques[0].ctrlKey).toBe(true);
  });

  it('el enlace se sigue una sola vez, y un botón de la fila no lo sigue', () => {
    const { toques, en } = crear();
    en('a').click();
    en('button').click();
    expect(toques).toHaveLength(1);
  });

  it('seleccionar un texto de la fila no la toca', () => {
    const { toques, en } = crear();
    document.body.append(en('table'));
    getSelection()!.selectAllChildren(document.querySelector('#dato')!);
    document.querySelector<HTMLElement>('#dato')!.click();
    expect(toques).toHaveLength(0);
    getSelection()!.removeAllRanges();
    document.querySelector('table')!.remove();
  });
});
