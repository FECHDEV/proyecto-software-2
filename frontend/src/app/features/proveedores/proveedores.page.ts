import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	signal,
} from '@angular/core';
import { form, FormField, required, schema, submit, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';

import { errorDeLectura } from '../../core/api/error-de-lectura';
import { mensajeDeError, mensajeDelCampo } from '../../core/api/mensajes-error';
import { ProveedoresService } from '../../core/api/proveedores.service';
import { comoError, ErrorApi } from '../../core/modelos/error-api';
import { Proveedor } from '../../core/modelos/proveedor';
import { SesionService } from '../../core/sesion/sesion.service';
import { precio } from '../../shared/formato/precios';
import { enfocarCampo, primerCampoRechazado } from '../../shared/formularios/primer-campo-con-error';
import { hastaCaracteres, sinEspaciosSolos } from '../../shared/formularios/reglas-de-campo';

const CAMPOS = ['nombre', 'contacto', 'telefono', 'nit', 'nota'] as const;
type Campo = (typeof CAMPOS)[number];
type DatosDelFormulario = Record<Campo, string>;

const VACIO: DatosDelFormulario = { nombre: '', contacto: '', telefono: '', nit: '', nota: '' };
const FALTA_EL_NOMBRE = 'Escriba el nombre del proveedor.';

// Las mismas reglas que ProveedorRequest; el backend sigue decidiendo
const ESQUEMA = schema<DatosDelFormulario>((ruta) => {
	required(ruta.nombre, { message: FALTA_EL_NOMBRE });
	sinEspaciosSolos(ruta.nombre, FALTA_EL_NOMBRE);
	hastaCaracteres(ruta.nombre, 120, 'El nombre admite hasta 120 caracteres.');
	hastaCaracteres(ruta.contacto, 80, 'El contacto admite hasta 80 caracteres.');
	hastaCaracteres(ruta.telefono, 20, 'El teléfono admite hasta 20 caracteres.');
	validate(ruta.nit, ({ value }) =>
		/^\d{0,15}$/.test(value().trim()) ? null : { kind: 'nit', message: 'El NIT lleva solo números, hasta 15.' },
	);
	hastaCaracteres(ruta.nota, 200, 'La nota admite hasta 200 caracteres.');
});

// A quién le compra la tienda y cuánto le debe (HU-32 RF-1 a RF-4). El Contador ve; crea, edita y desactiva solo el
// Administrador
@Component({
	selector: 'app-proveedores',
	imports: [FormField, RouterLink],
	templateUrl: './proveedores.page.html',
	styleUrl: './proveedores.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProveedoresPage {
	private readonly proveedores = inject(ProveedoresService);
	private readonly injector = inject(Injector);
	private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly sesion = inject(SesionService);

	protected readonly registra = computed(() => this.sesion.rol() === 'ADMINISTRADOR');
	protected readonly recurso = this.proveedores.lista();
	protected readonly lista = computed(() => (this.recurso.hasValue() ? this.recurso.value() : undefined));
	protected readonly errorDeCarga = errorDeLectura(this.recurso);

	private readonly datos = signal(VACIO);
	protected readonly formulario = form(this.datos, ESQUEMA);
	// El que se está editando; null mientras se crea uno nuevo
	protected readonly editando = signal<Proveedor | null>(null);
	protected readonly guardando = signal(false);
	private readonly rechazo = signal<ErrorApi | null>(null);
	protected readonly aviso = signal('');
	protected readonly hecho = signal('');
	// El que se está activando o desactivando
	protected readonly cambiando = signal<number | null>(null);

	protected readonly precio = precio;

	protected mensajeDe(campo: Campo): string {
		return mensajeDelCampo(this.formulario[campo](), campo, this.rechazo());
	}

	protected editar(proveedor: Proveedor): void {
		if (this.guardando()) {
			return;
		}
		this.limpiar();
		this.editando.set(proveedor);
		this.formulario().reset({
			nombre: proveedor.nombre,
			contacto: proveedor.contacto ?? '',
			telefono: proveedor.telefono ?? '',
			nit: proveedor.nit ?? '',
			nota: proveedor.nota ?? '',
		});
		// El formulario está arriba de la lista: el foco lleva hasta él
		this.enfocar('nombre');
	}

	// Mientras guarda no se cancela: parecería cancelado, y se guarda igual
	protected cancelarEdicion(): void {
		if (!this.guardando()) {
			this.empezarOtro();
			this.enfocar('nombre'); // el botón se va con la edición
		}
	}

	private empezarOtro(): void {
		this.limpiar();
		this.editando.set(null);
		this.formulario().reset(VACIO);
	}

	protected async guardar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.guardando()) {
			return;
		}
		this.limpiar();
		this.guardando.set(true);
		let enviado = false;
		await submit(this.formulario, {
			action: async () => {
				enviado = true;
				await this.enviar();
				return undefined;
			},
		});
		this.guardando.set(false);
		if (!enviado) {
			this.enfocar(CAMPOS.find((campo) => this.formulario[campo]().invalid()));
		}
	}

	private async enviar(): Promise<void> {
		const { nombre, contacto, telefono, nit, nota } = this.datos();
		const datos = {
			nombre: nombre.trim(),
			contacto: contacto.trim() || null,
			telefono: telefono.trim() || null,
			nit: nit.trim() || null,
			nota: nota.trim() || null,
		};
		const editando = this.editando();
		try {
			if (editando === null) {
				await this.proveedores.crear(datos);
			} else {
				await this.proveedores.editar(editando.idProveedor, datos);
			}
			this.empezarOtro();
			this.hecho.set(editando === null ? `Se creó «${datos.nombre}».` : `Se guardó «${datos.nombre}».`);
			this.recurso.reload();
		} catch (causa: unknown) {
			const error = comoError(causa);
			const campo = primerCampoRechazado(CAMPOS, error.errores);
			if (campo === null) {
				this.aviso.set(mensajeDeError(error));
			} else {
				this.rechazo.set(error);
				this.enfocar(campo);
			}
		}
	}

	// RF-3. Uno a la vez; el botón no se deshabilita, para no perder el foco
	protected async cambiarActivo({ idProveedor, activo }: Proveedor): Promise<void> {
		if (this.cambiando() !== null) {
			return;
		}
		this.limpiar();
		this.cambiando.set(idProveedor);
		try {
			const nuevo = await this.proveedores.cambiarActivo(idProveedor, !activo);
			this.recurso.value.update((lista) =>
				lista?.map((cada) => (cada.idProveedor === nuevo.idProveedor ? nuevo : cada)),
			);
		} catch (error: unknown) {
			this.aviso.set(mensajeDeError(comoError(error)));
		} finally {
			this.cambiando.set(null);
		}
	}

	private limpiar(): void {
		this.rechazo.set(null);
		this.aviso.set('');
		this.hecho.set('');
	}

	private enfocar(campo: Campo | undefined): void {
		if (campo !== undefined) {
			afterNextRender(() => enfocarCampo(this.elemento.nativeElement, `proveedor-${campo}`), {
				injector: this.injector,
			});
		}
	}
}
