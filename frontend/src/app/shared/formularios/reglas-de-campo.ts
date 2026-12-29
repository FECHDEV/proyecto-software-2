import { SchemaPath, validate } from '@angular/forms/signals';

// Un dato de solo espacios es un dato sin llenar, igual que uno vacío: el
// backend lo rechaza con @NotBlank y acá se frena antes de ir.
export function sinEspaciosSolos(ruta: SchemaPath<string>, message: string): void {
	validate(ruta, ({ value }) =>
		value() !== '' && value().trim() === '' ? { kind: 'soloEspacios', message } : null,
	);
}

// El texto de un problema, como error del campo; null si no hay
export function comoProblema(message: string | null): { kind: string; message: string } | null {
	return message === null ? null : { kind: 'dato', message };
}

// Sin maxLength, que recorta lo pegado sin avisar: un comprobante cortado quedaría así para siempre. Los espacios de
// alrededor no cuentan, como en el backend (HU-25, revisión de código)
export function hastaCaracteres(ruta: SchemaPath<string>, maximo: number, message: string): void {
	validate(ruta, ({ value }) => (value().trim().length > maximo ? { kind: 'largo', message } : null));
}
