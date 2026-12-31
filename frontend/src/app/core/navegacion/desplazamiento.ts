import { PlatformLocation, ViewportScroller } from '@angular/common';
import {
	DOCUMENT,
	EnvironmentProviders,
	inject,
	makeEnvironmentProviders,
	NgZone,
	provideEnvironmentInitializer,
} from '@angular/core';
import {
	NavigationCancel,
	NavigationCancellationCode,
	NavigationEnd,
	NavigationError,
	NavigationSkipped,
	NavigationStart,
	Router,
} from '@angular/router';

// La posición se anota cuando la página queda quieta: Safari rechaza más de 100 cambios del historial en 30 segundos
const ESPERA_PARA_ANOTAR_MS = 200;
// Cuánto se espera a que lleguen los datos de la pantalla a la que se volvió
const ESPERA_PARA_RESTAURAR_MS = 10_000;
// Con esto la persona ya se mueve por su cuenta
const GESTOS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

// En el info de una navegación: es otra ruta, pero la página se queda donde está (elegir otra variante, HU-34 RF-14)
export const SIN_SUBIR = { sinSubir: true };

// Dónde queda la página al navegar, para toda la app (revisión de HU-10):
// - otra pantalla (otra ruta, como de la portada a un producto): arriba, y el foco pasa al contenido, para que el
//   lector de pantalla no se quede en el enlace que se tocó (revisión total, 26/10/2026); salvo si la dirección se
//   reemplaza (de «Nuevo producto» al producto creado), que sigue en el mismo formulario, o si pide SIN_SUBIR;
// - la misma ruta con otros parámetros (los filtros del catálogo): no se mueve;
// - atrás, adelante y recargar: donde estaba. No lo hace el navegador, que restaura en el acto, cuando la lista
//   todavía no llegó y la página es corta (defecto de HU-10, 28/12/2026). La posición viaja en la entrada del
//   historial, así sobrevive a la recarga.
// No usa withInMemoryScrolling: con 'enabled' también subía al cambiar un filtro, y tampoco espera los datos
export function provideDesplazamiento(): EnvironmentProviders {
	return makeEnvironmentProviders([
		provideEnvironmentInitializer(() => {
			const router = inject(Router);
			const ventana = inject(ViewportScroller);
			const documento = inject(DOCUMENT);
			const historial = inject(PlatformLocation);
			const zona = inject(NgZone);
			let rutaAnterior: string | null = null;
			let porHistorial = false;
			let reemplaza = false;
			let sinSubir = false;
			let navegando = false;
			// A dónde volver; nulo si la entrada no la hizo la aplicación (como «Saltar al contenido»)
			let destino: number | null = null;
			let porAnotar: ReturnType<typeof setTimeout> | undefined;
			let dejarDeRestaurar: (() => void) | null = null;

			const anotar = (): void => {
				const estado = historial.getState() as Record<string, unknown> | null;
				if (estado !== null) {
					historial.replaceState({ ...estado, posicion: ventana.getScrollPosition()[1] }, '', historial.href);
				}
			};
			const anotarEnUnRato = (): void => {
				clearTimeout(porAnotar);
				if (!navegando && dejarDeRestaurar === null) {
					porAnotar = zona.runOutsideAngular(() => setTimeout(anotar, ESPERA_PARA_ANOTAR_MS));
				}
			};
			// En cada cuadro, hasta llegar: la página crece cuando se dibujan los datos
			const restaurar = (y: number): void => {
				const limite = Date.now() + ESPERA_PARA_RESTAURAR_MS;
				const terminar = (): void => {
					cancelAnimationFrame(cuadro);
					GESTOS.forEach((gesto) => documento.removeEventListener(gesto, terminar));
					dejarDeRestaurar = null;
				};
				const intentar = (): void => {
					ventana.scrollToPosition([0, y]);
					if (Math.abs(ventana.getScrollPosition()[1] - y) <= 1 || Date.now() > limite) {
						terminar();
					} else {
						cuadro = requestAnimationFrame(intentar);
					}
				};
				// El primero, con la pantalla nueva ya dibujada
				let cuadro = requestAnimationFrame(intentar);
				GESTOS.forEach((gesto) => documento.addEventListener(gesto, terminar, { passive: true }));
				dejarDeRestaurar = terminar;
			};

			ventana.setHistoryScrollRestoration('manual');
			zona.runOutsideAngular(() => documento.addEventListener('scroll', anotarEnUnRato));
			router.events.subscribe((evento) => {
				if (evento instanceof NavigationStart) {
					porHistorial = evento.navigationTrigger === 'popstate';
					reemplaza = router.currentNavigation()?.extras.replaceUrl === true;
					sinSubir = router.currentNavigation()?.extras.info === SIN_SUBIR;
					const guardado = evento.restoredState as { posicion?: number } | null | undefined;
					destino = guardado ? (guardado.posicion ?? 0) : null;
					clearTimeout(porAnotar);
					// Con atrás o adelante la entrada ya es la otra, también si no terminó y esta la reemplaza; y mientras se
					// restaura todavía no es la posición
					if (!porHistorial && !navegando && rutaAnterior !== null && dejarDeRestaurar === null) {
						anotar();
					}
					dejarDeRestaurar?.();
					navegando = true;
				} else if (evento instanceof NavigationEnd) {
					navegando = false;
					const ruta = sinParametros(evento.urlAfterRedirects);
					if (destino !== null) {
						const y = destino;
						zona.runOutsideAngular(() => restaurar(y));
					} else if (!porHistorial && rutaAnterior !== null && ruta !== rutaAnterior && !sinSubir) {
						ventana.scrollToPosition([0, 0]);
						if (!reemplaza) {
							documento.getElementById('contenido')?.focus({ preventScroll: true });
						}
					}
					rutaAnterior = ruta;
					if (destino === null) {
						anotarEnUnRato();
					}
				} else if (
					evento instanceof NavigationError ||
					evento instanceof NavigationSkipped ||
					// Reemplazada por otra o redirigida, la que sigue ya empieza
					(evento instanceof NavigationCancel &&
						evento.code !== NavigationCancellationCode.SupersededByNewNavigation &&
						evento.code !== NavigationCancellationCode.Redirect)
				) {
					navegando = false;
					// El router reescribió la entrada, sin la posición
					anotarEnUnRato();
				}
			});
		}),
	]);
}

function sinParametros(url: string): string {
	return url.split(/[?#]/)[0];
}
