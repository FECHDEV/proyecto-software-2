import { describe, expect, it } from 'vitest';

import { tokenDelEnlace } from './token-del-enlace';

describe('tokenDelEnlace', () => {
  it('lee el token de después de «#»', () => {
    expect(tokenDelEnlace('token=aB-_9')).toBe('aB-_9');
  });

  it('sin token queda vacío', () => {
    expect(tokenDelEnlace(null)).toBe('');
    expect(tokenDelEnlace('contenido')).toBe('');
    expect(tokenDelEnlace('token=%20%20')).toBe('');
  });
});
