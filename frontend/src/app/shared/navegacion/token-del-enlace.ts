// El token de los enlaces del correo va después de «#», para que el navegador no lo mande al servidor ni quede en sus
// registros. Recortado: un enlace cortado que solo trae espacios es un enlace sin token
export function tokenDelEnlace(fragmento: string | null): string {
	return (new URLSearchParams(fragmento ?? '').get('token') ?? '').trim();
}
