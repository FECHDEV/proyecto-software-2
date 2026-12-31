import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	linkedSignal,
	signal,
	viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { apply, applyEach, form, FormField, readonly, required, schema, submit, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { EstadoDelCampo, mensajeDeCampo, mensajeDeError, mensajeDelCampo } from '../../core/api/mensajes-error';
import { ProductosService } from '../../core/api/productos.service';
import { VariantesService } from '../../core/api/variantes.service';
import { ConCambiosSinGuardar, SALIR_SIN_GUARDAR } from '../../core/guards/cambios-sin-guardar.guard';
import { comoError, comoErrorApi, ErrorApi, errorDelCampo } from '../../core/modelos/error-api';
import { ProductoResumen } from '../../core/modelos/producto';
import { GrupoDeVariantes, MAXIMO_VARIANTES } from '../../core/modelos/variante';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { enfocarCampo } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';
import { Icono } from '../../shared/icono/icono';
import { idDeLaUrl } from '../../shared/navegacion/id-de-la-url';
import { SumarProducto } from './sumar-producto';

interface Fila {
	idProducto: number;
	codigo: string;
	nombre: string;
	activo: boolean;
	valor: string;
}

interface DatosDelGrupo {
	nombre: string;
	dato: string;
	variantes: Fila[];
}

const VACIO: DatosDelGrupo = { nombre: '', dato: '', variantes: [] };

// El mismo valor sin importar mayúsculas, tildes ni espacios alrededor, como lo compara el backend
function clave(valor: string): string {
	return valor.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// Las reglas de GrupoVariantesRequest y VariantesService; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelGrupo>((ruta) => {
	required(ruta.nombre, { message: 'Escriba el nombre del grupo.' });
	sinEspaciosSolos(ruta.nombre, 'Escriba el nombre del grupo.');
	hastaCaracteres(ruta.nombre, 120, 'El nombre admite hasta 120 caracteres.');
	required(ruta.dato, { message: 'Escriba qué las diferencia.' });
	sinEspaciosSolos(ruta.dato, 'Escriba qué las diferencia.');
	hastaCaracteres(ruta.dato, 40, 'Este dato admite hasta 40 caracteres.');
	applyEach(ruta.variantes, (fila) => {
		required(fila.valor, { message: 'Escriba el valor.' });
		sinEspaciosSolos(fila.valor, 'Escriba el valor.');
		hastaCaracteres(fila.valor, 40, 'El valor admite hasta 40 caracteres.');
		validate(fila.valor, ({ value, valueOf }) => {
			const buscado = clave(value());
			const repetidos = valueOf(ruta.variantes).filter((otra) => clave(otra.valor) === buscado).length;
			return buscado !== '' && repetidos > 1 ? { kind: 'repetido', message: 'Ese valor ya está en otra variante.' } : null;
		});
	});
});

// Las variantes de un producto (HU-34 RF-1 a RF-4, RF-7), en /variantes/:id y /variantes/nuevo?producto=N, que empieza
// con ese producto. Se guarda el grupo entero; el orden de la lista es el que ve el cliente
@Component({
	selector: 'app-variantes',
	imports: [FormField, RouterLink, DialogoConfirmacion, Icono, SumarProducto],
	templateUrl: './variantes.page.html',
	styleUrl: './variantes.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(window:beforeunload)': 'alCerrarLaPestana($event)' },
})
export class VariantesPage implements ConCambiosSinGuardar {
	private readonly servicio = inject(VariantesService);
	private readonly productos = inject(ProductosService);
	private readonly router = inject(Router);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);
	private readonly dialogo = viewChild.required(DialogoConfirmacion);
	// Aparte, como en el producto: salir con «Atrás» no responde la confirmación de separar
	private readonly dialogoDeSalida = viewChild.required<DialogoConfirmacion>('salida');

	private readonly ruta = inject(ActivatedRoute);
	private readonly parametros = toSignal(this.ruta.paramMap, { requireSync: true });
	private readonly consulta = toSignal(this.ruta.queryParamMap, { requireSync: true });
	protected readonly esNuevo = computed(() => this.parametros().get('id') === 'nuevo');
	protected readonly idGrupo = computed(() => idDeLaUrl(this.parametros().get('id')));

	private readonly recurso = this.servicio.grupo(this.idGrupo);
	private readonly primero = this.productos.producto(
		computed(() => (this.esNuevo() ? idDeLaUrl(this.consulta().get('producto')) : null)),
	);
	private readonly lectura = computed(() => (this.esNuevo() ? this.primero : this.recurso));
	protected readonly direccionInvalida = computed(() => !this.esNuevo() && this.idGrupo() === null);
	protected readonly errorDeCarga = computed(() => {
		const error = this.lectura().error();
		if (error === undefined) {
			return '';
		}
		return this.noExiste() ? 'Eso ya no existe. Vuelva a los productos.' : mensajeDeError(comoErrorApi(error));
	});
	protected readonly noExiste = computed(() => {
		const error = this.lectura().error();
		return error !== undefined && comoErrorApi(error).status === 404;
	});

	// Como lo dejó el backend la última vez: al cargar y al guardar
	protected readonly grupo = linkedSignal<
		{ cargado: GrupoDeVariantes | undefined; id: number | null },
		GrupoDeVariantes | undefined
	>({
		source: () => ({ cargado: this.recurso.hasValue() ? this.recurso.value() : undefined, id: this.idGrupo() }),
		computation: ({ cargado, id }, previo) => cargado ?? (previo?.value?.idGrupo === id ? previo?.value : undefined),
	});
	// Solo cambia si cambian los datos: al crear, la lectura del grupo que llega después no pisa el formulario
	private readonly base = computed<DatosDelGrupo | null>(
		() => {
			if (!this.esNuevo()) {
				const grupo = this.grupo();
				return grupo === undefined ? null : aFormulario(grupo);
			}
			if (this.primero.hasValue()) {
				const { idProducto, codigo, nombre, activo } = this.primero.value()!;
				return { nombre, dato: '', variantes: [{ idProducto, codigo, nombre, activo, valor: '' }] };
			}
			return this.primero.isLoading() ? null : VACIO;
		},
		{ equal: (a, b) => a === b || (a !== null && b !== null && mismos(a, b)) },
	);
	protected readonly cargando = computed(() => this.base() === null);

	protected readonly datos = linkedSignal<DatosDelGrupo>(() => this.base() ?? VACIO);
	protected readonly guardando = signal(false);
	// Mientras guarda no se escribe: al terminar se rellena con lo guardado
	protected readonly formulario = form(this.datos, (ruta) => {
		apply(ruta, ESQUEMA);
		readonly(ruta, () => this.guardando());
	});
	// Lo que rechazó el backend habla de lo enviado: con cualquier cambio deja de valer
	private readonly rechazo = signal<{ datos: DatosDelGrupo; error: ErrorApi } | null>(null);
	private readonly errorVigente = computed(() => {
		const rechazo = this.rechazo();
		return rechazo !== null && rechazo.datos === this.datos() ? rechazo.error : null;
	});
	protected readonly avisoDeError = computed(() => mensajeDeError(this.errorVigente()));
	private readonly guardado = signal<DatosDelGrupo | null>(null);
	protected readonly alDia = computed(() => this.guardado() === this.datos());
	// Lo que cambió en la lista, para los lectores de pantalla
	protected readonly anuncio = signal('');

	private readonly hayCambios = computed(() => {
		const base = this.base();
		return base !== null && !mismos(base, this.datos());
	});
	// Al crear se pasa a /variantes/:id, y al separar se sale: ahí no queda nada sin guardar
	private saliendo = false;

	protected readonly puestos = computed(() => this.datos().variantes.map((fila) => fila.idProducto));
	protected readonly completo = computed(() => this.datos().variantes.length >= MAXIMO_VARIANTES);
	protected readonly maximo = MAXIMO_VARIANTES;

	tieneCambiosSinGuardar(): boolean {
		return !this.saliendo && this.hayCambios();
	}

	confirmarSalida(): Promise<boolean> {
		return this.dialogoDeSalida().abrir(SALIR_SIN_GUARDAR);
	}

	protected alCerrarLaPestana(evento: BeforeUnloadEvent): void {
		if (this.hayCambios()) {
			evento.preventDefault();
		}
	}

	protected mensaje(estado: EstadoDelCampo, campo: string): string {
		return mensajeDelCampo(estado, campo, this.errorVigente());
	}

	protected errorDelProducto(i: number): string {
		const campo = `variantes[${i}].idProducto`;
		const error = errorDelCampo(this.errorVigente(), campo);
		return error === null ? '' : mensajeDeCampo(campo, error);
	}

	protected reintentar(): void {
		this.lectura().reload();
	}

	protected agregar({ idProducto, codigo, nombre, activo }: ProductoResumen): void {
		if (this.guardando() || this.completo()) {
			return;
		}
		const posicion = this.datos().variantes.length;
		this.cambiarFilas((filas) => [...filas, { idProducto, codigo, nombre, activo, valor: '' }]);
		this.enfocar(`valor-${posicion}`);
	}

	protected subir(i: number): void {
		if (this.guardando()) {
			return;
		}
		this.cambiarFilas((filas) => [...filas.slice(0, i - 1), filas[i], filas[i - 1], ...filas.slice(i + 1)]);
		this.anuncio.set(`${this.datos().variantes[i - 1].nombre}, en el lugar ${i}.`);
		// La primera no tiene «Subir»
		this.enfocar(i === 1 ? 'valor-0' : `subir-${i - 1}`);
	}

	protected quitar(i: number): void {
		if (this.guardando()) {
			return;
		}
		this.anuncio.set(`${this.datos().variantes[i].nombre}, fuera del grupo.`);
		this.cambiarFilas((filas) => filas.filter((_, j) => j !== i));
		const quedan = this.datos().variantes.length;
		this.enfocar(quedan === 0 ? 'buscar' : `quitar-${Math.min(i, quedan - 1)}`);
	}

	protected async guardar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.guardando()) {
			return;
		}
		this.rechazo.set(null);
		this.guardado.set(null);
		let enviado = false;
		await submit(this.formulario, {
			action: async () => {
				enviado = true;
				// Acá y no antes: un campo de solo lectura no se valida
				this.guardando.set(true);
				await this.enviar();
				return undefined;
			},
		});
		this.guardando.set(false);
		if (!enviado) {
			// En el acto: sin nada que redibujar, esperar al próximo dibujo no llega nunca
			enfocarCampo(this.elemento.nativeElement, this.primeroConError());
		}
	}

	protected async separar(): Promise<void> {
		const id = this.idGrupo();
		if (id === null || this.guardando()) {
			return;
		}
		const confirmado = await this.dialogo().abrir({
			titulo: '¿Separar las variantes?',
			mensaje: 'Los productos siguen a la venta, cada uno por su lado en el catálogo.',
			confirmar: 'Separar',
		});
		if (!confirmado) {
			return;
		}
		this.guardando.set(true);
		try {
			await this.servicio.separar(id);
			this.saliendo = true;
			await this.router.navigate(['/productos']);
		} catch (causa: unknown) {
			this.rechazo.set({ datos: this.datos(), error: comoError(causa) });
		} finally {
			this.saliendo = false;
			this.guardando.set(false);
		}
	}

	private async enviar(): Promise<void> {
		const datos = this.datos();
		const id = this.idGrupo();
		const solicitud = {
			nombre: datos.nombre.trim(),
			dato: datos.dato.trim(),
			variantes: datos.variantes.map(({ idProducto, valor }) => ({ idProducto, valor: valor.trim() })),
		};
		try {
			const grupo = await (id === null ? this.servicio.crear(solicitud) : this.servicio.editar(id, solicitud));
			this.grupo.set(grupo);
			if (id === null) {
				this.saliendo = true;
				try {
					await this.router.navigate(['/variantes', grupo.idGrupo], { replaceUrl: true });
				} finally {
					this.saliendo = false;
				}
			}
			// También si lo guardado es igual y solo sobraban espacios
			this.datos.set(aFormulario(grupo));
			this.guardado.set(this.datos());
		} catch (causa: unknown) {
			const error = comoError(causa);
			this.rechazo.set({ datos, error });
			const fila = datos.variantes.findIndex((_, i) =>
				error.errores?.some((cada) => cada.campo.startsWith(`variantes[${i}].`)),
			);
			this.enfocar(fila < 0 ? null : `valor-${fila}`);
		}
	}

	private cambiarFilas(cambio: (filas: Fila[]) => Fila[]): void {
		this.datos.update((datos) => ({ ...datos, variantes: cambio(datos.variantes) }));
	}

	private primeroConError(): string | null {
		if (this.formulario.nombre().invalid()) {
			return 'nombre';
		}
		if (this.formulario.dato().invalid()) {
			return 'dato';
		}
		const fila = this.datos().variantes.findIndex((_, i) => this.formulario.variantes[i].valor().invalid());
		return fila < 0 ? null : `valor-${fila}`;
	}

	private enfocar(id: string | null): void {
		afterNextRender(() => enfocarCampo(this.elemento.nativeElement, id), { injector: this.injector });
	}
}

function aFormulario(grupo: GrupoDeVariantes): DatosDelGrupo {
	return {
		nombre: grupo.nombre,
		dato: grupo.dato,
		variantes: grupo.variantes.map(({ idProducto, codigo, nombre, activo, valor }) => ({
			idProducto,
			codigo,
			nombre,
			activo,
			valor,
		})),
	};
}

function mismos(a: DatosDelGrupo, b: DatosDelGrupo): boolean {
	return (
		a.nombre === b.nombre &&
		a.dato === b.dato &&
		a.variantes.length === b.variantes.length &&
		a.variantes.every((fila, i) => fila.idProducto === b.variantes[i].idProducto && fila.valor === b.variantes[i].valor)
	);
}
