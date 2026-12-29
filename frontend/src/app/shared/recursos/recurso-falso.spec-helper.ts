import { signal } from '@angular/core';
import { vi } from 'vitest';

// Lo que las pantallas usan de un httpResource
export function recurso<T>(inicial?: T) {
  return {
    value: signal<T | undefined>(inicial),
    error: signal<unknown>(undefined),
    isLoading: signal(false),
    reload: vi.fn(() => true),
    hasValue(): boolean {
      return this.value() !== undefined;
    },
  };
}
