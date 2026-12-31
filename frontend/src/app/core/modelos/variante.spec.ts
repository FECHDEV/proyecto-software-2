import { cuantasVariantes } from './variante';

// HU-34 RF-8
describe('cuantasVariantes', () => {
  it.each([
    ['Medida', '3 medidas'],
    ['Color', '3 colores'],
    ['Presentación', '3 presentaciones'],
    ['Matiz', '3 matices'],
    ['Medidas', '3 medidas'],
    ['Tamaño de broca', '3 opciones'],
    ['', '3 opciones'],
  ])('«%s» es «%s»', (dato, esperado) => {
    expect(cuantasVariantes(3, dato)).toBe(esperado);
  });
});
