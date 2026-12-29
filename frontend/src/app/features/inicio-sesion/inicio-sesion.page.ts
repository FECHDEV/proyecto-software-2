import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { email, form, FormField, required, schema, submit } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AutenticacionService } from '../../core/api/autenticacion.service';
import { mensajeDeError, primerMensaje } from '../../core/api/mensajes-error';
import { comoError } from '../../core/modelos/error-api';
import { VersionPublicada } from '../../core/navegacion/version-nueva';
import { inicioDe } from '../../core/sesion/inicio';
import { SesionService } from '../../core/sesion/sesion.service';
import { enfocarCampo, primerCampoConError } from '../../shared/formularios/primer-campo-con-error';
import { VerContrasena } from '../../shared/formularios/ver-contrasena';
import { destinoInterno, PARA_AGREGAR_AL_CARRITO, parametrosDelDestino } from '../../shared/navegacion/destino-interno';

// Lo que se viene a contar desde otra pantalla. Un solo parámetro con valores
// conocidos, en vez de una bandera por caso.
const AVISOS: Record<string, string> = {
	'contrasena-actualizada': 'Su contraseña quedó actualizada. Inicie sesión con la nueva.',
	// HU-02 RF-10: la sesión venció o el servidor la rechazó
	'sesion-cerrada': 'Su sesión se cerró. Inicie sesión de nuevo.',
	[PARA_AGREGAR_AL_CARRITO.clave]: PARA_AGREGAR_AL_CARRITO.texto,
};

interface Credenciales {
	correo: string;
	contrasena: string;
}

type CampoDelFormulario = keyof Credenciales;

const ORDEN_DE_CAMPOS: readonly CampoDelFormulario[] = ['correo', 'contrasena'];

const esquema = schema<Credenciales>((ruta) => {
	required(ruta.correo, { message: 'Escriba su correo.' });
	email(ruta.correo, { message: 'Ese correo no tiene formato de correo.' });
	required(ruta.contrasena, { message: 'Escriba su contraseña.' });
});

@Component({
	selector: 'app-inicio-sesion',
	imports: [FormField, RouterLink, VerContrasena],
	templateUrl: './inicio-sesion.page.html',
	styleUrl: './inicio-sesion.page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InicioSesionPage {
	private readonly autenticacion = inject(AutenticacionService);
	private readonly sesion = inject(SesionService);
	private readonly router = inject(Router);
	private readonly version = inject(VersionPublicada);
	private readonly ruta = inject(ActivatedRoute);
	private readonly elemento = inject(ElementRef<HTMLElement>);
	private readonly ubicacion = inject(Location);

	protected readonly primerMensaje = primerMensaje;

	private readonly parametros = this.ruta.snapshot.queryParamMap;
	private readonly credenciales = signal<Credenciales>({
		correo: '',
		contrasena: '',
	});

	// Se llega acá desde el restablecimiento de la contraseña o con la sesión cerrada
	protected readonly aviso = signal(avisoDe(this.parametros.get('aviso')));

	// Quien no tiene cuenta la crea y vuelve igual a donde iba
	protected readonly paraElRegistro = {
		...parametrosDelDestino(this.parametros.get('destino')),
		...(this.parametros.get('aviso') === PARA_AGREGAR_AL_CARRITO.clave ? { aviso: PARA_AGREGAR_AL_CARRITO.clave } : {}),
	};

	constructor() {
		// El parámetro ya se leyó. Se saca de la dirección para que el aviso no
		// reaparezca al recargar; el destino que dejó el guard sí se conserva.
		// El motivo de «Agregar al carrito» queda: sigue valiendo al recargar o al volver del registro
		if (this.parametros.has('aviso') && this.parametros.get('aviso') !== PARA_AGREGAR_AL_CARRITO.clave) {
			const destino = this.parametros.get('destino');
			this.ubicacion.replaceState(
				'/inicio-sesion',
				destino === null ? '' : `destino=${encodeURIComponent(destino)}`,
				// La entrada sigue siendo del router: sin su estado, al volver no se sabe dónde estaba la página
				this.ubicacion.getState(),
			);
		}
	}
	protected readonly formulario = form(this.credenciales, esquema);
	protected readonly enviando = signal(false);
	protected readonly avisoDeError = signal('');

	protected async enviar(evento: Event): Promise<void> {
		evento.preventDefault();
		if (this.enviando()) {
			return;
		}
		// El aviso ya cumplió: a partir de acá manda lo que pase al entrar
		this.aviso.set('');
		this.avisoDeError.set('');
		this.enviando.set(true);

		await submit(this.formulario, {
			action: async (formulario) => {
				const { correo, contrasena } = formulario().value();
				try {
					this.sesion.iniciar(await this.autenticacion.iniciarSesion(correo, contrasena));
				} catch (error: unknown) {
					this.avisoDeError.set(mensajeDeError(comoError(error)));
					return undefined;
				}
				// Fuera del try, como en el registro: la sesión ya está iniciada, y un
				// problema al navegar no es un inicio de sesión fallido (revisión
				// total, 26/10/2026). Por URL y no por segmentos: el destino puede
				// traer sus propios parámetros, y como segmento el ? se codificaría
				try {
					await this.router.navigateByUrl(this.destino());
				} catch {
					// Si navegar falla igual, el destino se abre como página entera, con la sesión ya guardada:
					// quedarse en el formulario haría creer que no entró (/code-review)
					this.version.cargar(this.destino());
				}
				return undefined;
			},
		});

		this.enviando.set(false);

		if (this.formulario().invalid()) {
			this.enfocarPrimerError();
		}
	}

	// El primer campo con error recibe el foco, para no dejar a quien usa teclado
	// o lector de pantalla buscando qué falló. Va después del siguiente pintado:
	// si se hace antes, el refresco de la vista se lleva el foco.
	private enfocarPrimerError(): void {
		const campo = primerCampoConError(ORDEN_DE_CAMPOS, {
			correo: this.formulario.correo().invalid(),
			contrasena: this.formulario.contrasena().invalid(),
		});

		enfocarCampo(this.elemento.nativeElement, campo);
	}

	// A dónde ir después de entrar: la ruta que la persona quería, si es del
	// sitio; si no, su inicio (HU-09 RF-16)
	private destino(): string {
		return destinoInterno(this.ruta.snapshot.queryParamMap.get('destino')) ?? inicioDe(this.sesion.rol());
	}
}

// El valor llega por la URL: solo cuentan las claves propias de la tabla, para
// que `?aviso=constructor` no termine pintando una función.
function avisoDe(clave: string | null): string {
	return clave !== null && Object.hasOwn(AVISOS, clave) ? AVISOS[clave] : '';
}
