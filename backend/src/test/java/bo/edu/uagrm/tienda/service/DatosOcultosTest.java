package bo.edu.uagrm.tienda.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import bo.edu.uagrm.tienda.FotoDePrueba;
import bo.edu.uagrm.tienda.exception.ImagenInvalidaException;

// HU-22 RF-13. Las fotos «con-datos» llevan ubicación, celular, fecha, autor, comentario y perfil de color; el JPEG,
// además, la orientación 6 y algo pegado al final, como el video de una foto en movimiento
class DatosOcultosTest {

	@ParameterizedTest
	@ValueSource(strings = { "con-datos.jpg", "con-datos.png", "con-datos.webp" })
	void quitaLosDatosYLaFotoSeVeIgual(String archivo) throws IOException {
		byte[] foto = foto(archivo);
		FormatoImagen formato = FormatoImagen.deArchivo(archivo);
		assertThat(texto(foto)).contains("CelularSecreto", "AutorSecreto", "2026:12:29");

		byte[] limpia = DatosOcultos.quitar(foto, formato);

		assertThat(texto(limpia)).doesNotContain("Secreto", "2026:12:29", "xmpmeta");
		assertThat(FormatoImagen.detectar(limpia)).contains(formato);
		assertThat(pixeles(limpia)).isEqualTo(pixeles(foto));
		// Otra vez no cambia nada: el arranque no la vuelve a escribir
		assertThat(DatosOcultos.quitar(limpia, formato)).isEqualTo(limpia);
	}

	// Sin el perfil, los colores de una foto con otro espacio cambiarían
	@Test
	void elPerfilDeColorQueda() throws IOException {
		assertThat(texto(DatosOcultos.quitar(foto("con-datos.jpg"), FormatoImagen.JPEG))).contains("ICC_PROFILE");
		assertThat(texto(DatosOcultos.quitar(foto("con-datos.png"), FormatoImagen.PNG))).contains("iCCP");
		assertThat(texto(DatosOcultos.quitar(foto("con-datos.webp"), FormatoImagen.WEBP))).contains("ICCP");
	}

	// RF-3: sin la orientación, una foto en vertical del celular se vería acostada
	@Test
	void laOrientacionQueda() throws IOException {
		byte[] limpia = DatosOcultos.quitar(foto("con-datos.jpg"), FormatoImagen.JPEG);

		assertThat(Achicador.orientacion(limpia)).isEqualTo(6);
		BufferedImage version = ImageIO.read(new ByteArrayInputStream(new Achicador().achicar(limpia).de400()));
		assertThat(new int[] { version.getWidth(), version.getHeight() }).containsExactly(80, 120);
	}

	// El navegador también gira un PNG, y sus versiones tienen que coincidir
	@Test
	void unPngGiradoConservaSuOrientacion() throws IOException {
		byte[] limpia = DatosOcultos.quitar(foto("girada.png"), FormatoImagen.PNG);

		assertThat(texto(limpia)).doesNotContain("Secreto");
		assertThat(pixeles(limpia)).isEqualTo(pixeles(foto("girada.png")));
		assertThat(Achicador.orientacion(limpia)).isEqualTo(6);
		assertThat(DatosOcultos.quitar(limpia, FormatoImagen.PNG)).isEqualTo(limpia);
		BufferedImage version = ImageIO.read(new ByteArrayInputStream(new Achicador().achicar(limpia).de400()));
		assertThat(new int[] { version.getWidth(), version.getHeight() }).containsExactly(80, 120);
	}

	// Los puntos de reinicio van entre los píxeles, y el estándar deja repetir el FF antes de cada uno
	@Test
	void unJpegConPuntosDeReinicioNoPierdePixeles() throws IOException {
		byte[] foto = foto("con-reinicios.jpg");
		byte[] conRelleno = texto(foto).replaceAll("\\xFF([\\xD0-\\xD7])", "\u00FF\u00FF$1")
				.getBytes(StandardCharsets.ISO_8859_1);
		assertThat(conRelleno.length).isGreaterThan(foto.length);

		assertThat(pixeles(DatosOcultos.quitar(foto, FormatoImagen.JPEG))).isEqualTo(pixeles(foto));
		byte[] limpia = DatosOcultos.quitar(conRelleno, FormatoImagen.JPEG);
		assertThat(texto(limpia)).doesNotContain("Secreto").endsWith("\u00FF\u00D9");
		assertThat(limpia.length).isGreaterThan(DatosOcultos.quitar(foto, FormatoImagen.JPEG).length);
	}

	// La miniatura del encabezado puede mostrar la foto antes de recortarla
	@Test
	void quitaLaMiniaturaDelEncabezado() throws IOException {
		byte[] foto = FotoDePrueba.JPG;
		String conMiniatura = "\u00FF\u00D8\u00FF\u00E0\0\u001CJFIF\0\1\2\0\0\1\0\1\2\2MiniSecreto1"
				+ texto(foto).substring(20);

		byte[] limpia = DatosOcultos.quitar(conMiniatura.getBytes(StandardCharsets.ISO_8859_1), FormatoImagen.JPEG);

		assertThat(texto(limpia)).doesNotContain("Secreto").contains("JFIF");
		assertThat(pixeles(limpia)).isEqualTo(pixeles(foto));
	}

	// Un JPEG en CMYK necesita su bloque de Adobe para no salir con los colores invertidos
	@Test
	void unJpegEnCmykConservaSusColores() throws IOException {
		byte[] foto = foto("cmyk.jpg");

		assertThat(pixeles(DatosOcultos.quitar(foto, FormatoImagen.JPEG))).isEqualTo(pixeles(foto));
	}

	@ParameterizedTest
	@ValueSource(strings = { "con-datos.jpg", "con-datos.png", "con-datos.webp" })
	void unaFotoConLosBloquesCortadosSeRechaza(String archivo) throws IOException {
		byte[] cortada = Arrays.copyOf(foto(archivo), 40);

		assertThatThrownBy(() -> DatosOcultos.quitar(cortada, FormatoImagen.deArchivo(archivo)))
				.isInstanceOf(ImagenInvalidaException.class);
	}

	private static byte[] foto(String archivo) throws IOException {
		try (InputStream entrada = DatosOcultosTest.class.getResourceAsStream("/fotos/" + archivo)) {
			return entrada.readAllBytes();
		}
	}

	private static String texto(byte[] foto) {
		return new String(foto, StandardCharsets.ISO_8859_1);
	}

	private static int[] pixeles(byte[] foto) throws IOException {
		BufferedImage imagen = ImageIO.read(new ByteArrayInputStream(foto));
		return imagen.getRGB(0, 0, imagen.getWidth(), imagen.getHeight(), null, 0, imagen.getWidth());
	}
}
