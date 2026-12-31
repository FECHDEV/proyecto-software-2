import { Location } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { CarritoService } from './core/api/carrito.service';
import { MARCA } from './core/marca';
import { nombreCompleto } from './core/modelos/usuario';
import { Modulo, puedeEntrar } from './core/sesion/modulos';
import { SesionService } from './core/sesion/sesion.service';
import { TemaService } from './core/tema/tema.service';
import { PieDePagina } from './features/pie-de-pagina/pie-de-pagina';
import { centrarEnLaFila } from './shared/navegacion/centrar-en-la-fila';
import { Icono } from './shared/icono/icono';

// Los módulos del encabezado, además de Inicio (la tienda) y Catálogo, que los
// ven todos. Ocultarlos según el rol es usabilidad: quien autoriza es el backend
const MODULOS: readonly { ruta: string; nombre: string; modulo: Modulo }[] = [
  { ruta: '/panel', nombre: 'Panel', modulo: 'panel' },
  { ruta: '/usuarios', nombre: 'Usuarios', modulo: 'usuarios' },
  { ruta: '/categorias', nombre: 'Categorías', modulo: 'categorias' },
  { ruta: '/productos', nombre: 'Productos', modulo: 'productos' },
  { ruta: '/inventario', nombre: 'Inventario', modulo: 'inventario' },
  { ruta: '/pedidos', nombre: 'Pedidos', modulo: 'pedidos' },
  // HU-23 RF-24
  { ruta: '/ventas/nueva', nombre: 'Nueva venta', modulo: 'ventas' },
  { ruta: '/caja', nombre: 'Caja', modulo: 'caja' }, // HU-27 RF-17
  { ruta: '/compras', nombre: 'Compras', modulo: 'compras' }, // HU-32
  { ruta: '/reportes', nombre: 'Reportes', modulo: 'reportes' },
];

// Lo que el personal comparte con quien compra: el inicio, los productos y la ayuda
const SECCIONES_DE_LA_TIENDA: readonly string[] = ['', 'producto', 'ayuda'];

@Component({
  selector: 'app-root',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Icono,
    PieDePagina,
  ],
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly temas = inject(TemaService);

  protected readonly marca = MARCA;
  protected readonly autenticado = this.sesion.autenticado;
  protected readonly modulos = computed(() => {
    const rol = this.sesion.rol();
    return MODULOS.filter((modulo) => puedeEntrar(rol, modulo.modulo));
  });
  protected readonly nombre = computed(() => {
    const usuario = this.sesion.usuario();
    return usuario === null ? '' : nombreCompleto(usuario);
  });

  // El carrito, solo para el Cliente (HU-11 RF-7), con cuántos productos tiene
  private readonly carrito = inject(CarritoService);
  protected readonly esCliente = computed(() => this.sesion.rol() === 'CLIENTE');
  protected readonly lineasEnElCarrito = this.carrito.cantidadLineas;
  protected readonly etiquetaDelCarrito = computed(() => {
    const lineas = this.lineasEnElCarrito();
    if (lineas === null) {
      return 'Carrito';
    }
    return lineas === 0 ? 'Carrito, sin productos' : `Carrito, ${lineas} ${lineas === 1 ? 'producto' : 'productos'}`;
  });

  // Un visitante o un Cliente; el personal, no. El pie es solo para ellos (HU-33 RF-6)
  protected readonly compra = computed(() => this.sesion.rol() === null || this.esCliente());

  // El botón ofrece el otro modo: con el oscuro activo, el sol lleva al claro
  protected readonly enClaro = computed(() => this.temas.tema() === 'claro');

  // La búsqueda del encabezado (HU-09 RF-17): lleva al catálogo con lo escrito
  protected readonly busqueda = signal('');
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    // Al recargar, router.url dice «/» hasta que termina de abrir la pantalla: la búsqueda aparecía un instante
    { initialValue: inject(Location).path() || '/' },
  );
  private readonly seccion = computed(() => this.url().split(/[?#]/)[0]);
  // El catálogo tiene la suya, que sigue a la dirección: dos a la vez confunden. El personal la ve solo en la tienda:
  // en sus pantallas también hay otra, y esta lo sacaba de lo que estaba haciendo (RF-27)
  protected readonly conBusqueda = computed(() => {
    const seccion = this.seccion();
    return seccion !== '/catalogo' && (this.compra() || SECCIONES_DE_LA_TIENDA.includes(seccion.split('/')[1]));
  });

  protected buscar(): void {
    const q = this.busqueda().trim();
    void this.router.navigate(['/catalogo'], { queryParams: q === '' ? {} : { q } });
  }

  constructor() {
    // Lo que queda fijo debajo del encabezado (el letrero de la portada) necesita
    // saber cuánto mide: cambia con el ancho y no ocupa nada cuando no es fijo
    const anfitrion = inject(ElementRef<HTMLElement>);
    const destruccion = inject(DestroyRef);
    afterNextRender(() => {
      const cabecera = (anfitrion.nativeElement as HTMLElement).querySelector('header');
      if (cabecera === null || typeof ResizeObserver === 'undefined') {
        return;
      }
      const medir = () => {
        const fija = getComputedStyle(cabecera).position === 'sticky';
        document.documentElement.style.setProperty(
          '--app-alto-cabecera',
          `${fija ? cabecera.getBoundingClientRect().height : 0}px`,
        );
      };
      const observador = new ResizeObserver(medir);
      observador.observe(cabecera);
      destruccion.onDestroy(() => observador.disconnect());
    });

    // En el celular, la navegación del personal se desplaza de costado: la sección actual queda a la vista
    // (revisión total, 26/10/2026). Solo al cambiar de sección o de secciones: un filtro no deshace lo que el
    // usuario corrió a mano
    afterRenderEffect(() => {
      this.seccion();
      this.modulos();
      const fila = (anfitrion.nativeElement as HTMLElement).querySelector<HTMLElement>('nav');
      const actual = fila?.querySelector<HTMLElement>('.actual');
      if (fila && actual) {
        centrarEnLaFila(fila, actual);
      }
    });
  }

  // Con <base href="/">, seguir el enlace abriría la portada
  protected irAlContenido(evento: Event, contenido: HTMLElement): void {
    evento.preventDefault();
    contenido.focus();
  }

  protected alternarTema(): void {
    this.temas.alternar();
  }

  protected salir(): void {
    this.sesion.salir();
  }
}
