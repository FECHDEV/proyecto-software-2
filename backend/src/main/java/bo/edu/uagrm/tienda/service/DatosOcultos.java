package bo.edu.uagrm.tienda.service;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.zip.CRC32;

import bo.edu.uagrm.tienda.exception.ImagenInvalidaException;

// Lo que una foto lleva sin que se vea: ubicación, fecha, celular, programa, comentarios, miniatura (HU-22 RF-13). Copia
// el archivo bloque por bloque sin volver a comprimir y deja solo lo que hace falta para verla igual: los píxeles, el
// perfil de color y para dónde está girada. Con listas de lo que queda y no de lo que se va: un bloque
// desconocido se descarta. Limpiar algo ya limpio da los mismos bytes
final class DatosOcultos {

	private static final int SOI = 0xD8;
	private static final int EOI = 0xD9;
	private static final int SOS = 0xDA;
	private static final int COMENTARIO = 0xFE;
	private static final int JFIF_SIN_MINIATURA = 18;
	// Los bloques de PNG en minúscula son opcionales: solo estos cambian cómo se ve. Los obligatorios quedan todos
	private static final Set<String> PNG_QUE_QUEDAN = Set.of("tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "cICP", "sBIT",
			"bKGD", "pHYs", "acTL", "fcTL", "fdAT");
	private static final Set<String> WEBP_QUE_QUEDAN = Set.of("VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF", "ICCP");
	// En VP8X, los avisos de que siguen un bloque EXIF y uno XMP
	private static final int WEBP_CON_EXIF_O_XMP = 0x08 | 0x04;

	private DatosOcultos() {
	}

	// Un archivo con los bloques rotos no se puede limpiar ni abrir: se rechaza como imagen inválida
	static byte[] quitar(byte[] contenido, FormatoImagen formato) {
		try {
			return switch (formato) {
				case JPEG -> jpeg(contenido);
				case PNG -> png(contenido);
				case WEBP -> webp(contenido);
			};
		} catch (IndexOutOfBoundsException cortada) {
			throw new ImagenInvalidaException();
		}
	}

	private static byte[] jpeg(byte[] foto) {
		ByteArrayOutputStream limpia = new ByteArrayOutputStream(foto.length);
		limpia.write(0xFF);
		limpia.write(SOI);
		int orientacion = Achicador.orientacion(foto);
		if (orientacion != 1) {
			limpia.writeBytes(exifDeJpeg(orientacion));
		}
		int i = 2;
		while (i < foto.length) {
			// Entre bloques puede haber relleno; un decodificador también lo saltea
			if ((foto[i] & 0xFF) != 0xFF || i + 1 < foto.length && (foto[i + 1] & 0xFF) == 0xFF) {
				i++;
				continue;
			}
			int marca = foto[i + 1] & 0xFF;
			if (marca == EOI) {
				// Lo que sigue al final no es de esta imagen: el video de una foto en movimiento, otra miniatura
				limpia.write(foto, i, 2);
				return limpia.toByteArray();
			}
			int fin = i + 2 + (ByteBuffer.wrap(foto).getShort(i + 2) & 0xFFFF);
			if (fin > foto.length || fin < i + 4) {
				throw new ImagenInvalidaException();
			}
			if (marca == 0xE0 && dice(foto, i + 4, "JFIF") && fin >= i + JFIF_SIN_MINIATURA) {
				limpia.writeBytes(jfifSinMiniatura(foto, i));
			} else if (quedaEnJpeg(foto, i, marca)) {
				limpia.write(foto, i, fin - i);
			}
			i = fin;
			if (marca == SOS) {
				int datos = i;
				while (i < foto.length && !hayMarca(foto, i)) {
					i++;
				}
				limpia.write(foto, datos, i - datos);
			}
		}
		return limpia.toByteArray();
	}

	// Dentro de los píxeles, FF 00 es un dato, FF D0 a D7 un punto de reinicio y FF FF relleno: siguen siendo píxeles
	private static boolean hayMarca(byte[] foto, int i) {
		if ((foto[i] & 0xFF) != 0xFF || i + 1 >= foto.length) {
			return false;
		}
		int siguiente = foto[i + 1] & 0xFF;
		return siguiente != 0 && siguiente != 0xFF && (siguiente < 0xD0 || siguiente > 0xD7);
	}

	// De los bloques APP, los que cambian los colores o la densidad; el resto son datos de la cámara o de un programa
	private static boolean quedaEnJpeg(byte[] foto, int inicio, int marca) {
		return switch (marca) {
			case 0xE2 -> dice(foto, inicio + 4, "ICC_PROFILE");
			case 0xEE -> dice(foto, inicio + 4, "Adobe");
			default -> marca != COMENTARIO && (marca < 0xE0 || marca > 0xEF);
		};
	}

	// La densidad queda; la miniatura, que puede mostrar la foto antes de recortarla, no
	private static byte[] jfifSinMiniatura(byte[] foto, int inicio) {
		byte[] jfif = Arrays.copyOfRange(foto, inicio, inicio + JFIF_SIN_MINIATURA);
		jfif[2] = 0;
		jfif[3] = JFIF_SIN_MINIATURA - 2;
		jfif[16] = 0;
		jfif[17] = 0;
		return jfif;
	}

	private static byte[] exifDeJpeg(int orientacion) {
		return ByteBuffer.allocate(36).put(new byte[] { (byte) 0xFF, (byte) 0xE1, 0, 34, 'E', 'x', 'i', 'f', 0, 0 })
				.put(soloLaOrientacion(orientacion)).array();
	}

	private static byte[] exifDePng(int orientacion) {
		byte[] bloque = ByteBuffer.allocate(30).put("eXIf".getBytes(StandardCharsets.ISO_8859_1))
				.put(soloLaOrientacion(orientacion)).array();
		CRC32 control = new CRC32();
		control.update(bloque);
		return ByteBuffer.allocate(38).putInt(26).put(bloque).putInt((int) control.getValue()).array();
	}

	// Un EXIF con una sola entrada: el navegador gira el original con ella (RF-3)
	private static byte[] soloLaOrientacion(int orientacion) {
		return ByteBuffer.allocate(26).put(new byte[] { 'M', 'M', 0, 42 }).putInt(8).putShort((short) 1).putShort((short) 0x0112)
				.putShort((short) 3).putInt(1).putShort((short) orientacion).putShort((short) 0).putInt(0).array();
	}

	private static byte[] png(byte[] foto) {
		ByteArrayOutputStream limpia = new ByteArrayOutputStream(foto.length);
		limpia.write(foto, 0, 8);
		int orientacion = Achicador.orientacion(foto);
		boolean faltaOrientacion = orientacion != 1;
		ByteBuffer bloques = ByteBuffer.wrap(foto);
		int i = 8;
		while (i < foto.length) {
			// Largo, tipo, datos y suma de control
			long fin = i + 12L + (bloques.getInt(i) & 0xFFFFFFFFL);
			if (fin > foto.length) {
				throw new ImagenInvalidaException();
			}
			String tipo = tipo(foto, i + 4);
			if (faltaOrientacion && "IDAT".equals(tipo)) {
				limpia.writeBytes(exifDePng(orientacion));
				faltaOrientacion = false;
			}
			if (Character.isUpperCase(tipo.charAt(0)) || PNG_QUE_QUEDAN.contains(tipo)) {
				limpia.write(foto, i, (int) fin - i);
			}
			i = (int) fin;
			if ("IEND".equals(tipo)) {
				return limpia.toByteArray();
			}
		}
		return limpia.toByteArray();
	}

	private static byte[] webp(byte[] foto) {
		ByteArrayOutputStream limpia = new ByteArrayOutputStream(foto.length);
		limpia.write(foto, 0, 12);
		ByteBuffer bloques = ByteBuffer.wrap(foto).order(ByteOrder.LITTLE_ENDIAN);
		// Lo que sigue al tamaño declarado no es de la imagen
		long hasta = Math.min(foto.length, 8 + (bloques.getInt(4) & 0xFFFFFFFFL));
		int i = 12;
		while (i < hasta) {
			long largo = bloques.getInt(i + 4) & 0xFFFFFFFFL;
			long fin = i + 8 + largo;
			if (fin > foto.length) {
				throw new ImagenInvalidaException();
			}
			String tipo = tipo(foto, i);
			if (WEBP_QUE_QUEDAN.contains(tipo)) {
				byte[] bloque = new byte[(int) (8 + largo + largo % 2)];
				System.arraycopy(foto, i, bloque, 0, (int) (8 + largo));
				if ("VP8X".equals(tipo)) {
					bloque[8] &= ~WEBP_CON_EXIF_O_XMP;
				}
				limpia.writeBytes(bloque);
			}
			i = (int) (fin + largo % 2);
		}
		byte[] resultado = limpia.toByteArray();
		ByteBuffer.wrap(resultado).order(ByteOrder.LITTLE_ENDIAN).putInt(4, resultado.length - 8);
		return resultado;
	}

	private static String tipo(byte[] foto, int desde) {
		return new String(foto, desde, 4, StandardCharsets.ISO_8859_1);
	}

	private static boolean dice(byte[] foto, int desde, String texto) {
		return foto.length >= desde + texto.length()
				&& texto.equals(new String(foto, desde, texto.length(), StandardCharsets.ISO_8859_1));
	}
}
