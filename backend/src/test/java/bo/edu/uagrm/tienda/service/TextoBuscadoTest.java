package bo.edu.uagrm.tienda.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import bo.edu.uagrm.tienda.entity.Producto;

// HU-09 RF-18 a RF-20
class TextoBuscadoTest {

	private static boolean encuentra(String buscado, String producto) {
		return TextoBuscado.de(buscado).coincide(Producto.textoDeBusqueda(producto));
	}

	// RF-18
	@ParameterizedTest
	@CsvSource({ "taladro inalámbrico, Taladro atornillador inalámbrico 18 V", "INALAMBRICO  taladro, Taladro inalámbrico",
			"mart, Martillo de peña", "llave 13, Llave combinada 13 mm", "caja para las herramientas, Caja de herramientas",
			"de la, Martillo de la casa", "0012, Pala jar-0012" })
	void encuentraTodasLasPalabrasEnCualquierOrden(String buscado, String producto) {
		assertThat(encuentra(buscado, producto)).isTrue();
	}

	// RF-18, y RF-8: los comodines de la base son texto
	@ParameterizedTest
	@CsvSource({ "taladro percutor, Taladro inalámbrico", "%, Martillo", "_, Martillo", "de la, Pala", "zzzz, Pala" })
	void noEncuentraSiFaltaUnaPalabra(String buscado, String producto) {
		assertThat(encuentra(buscado, producto)).isFalse();
	}

	// RF-19
	@ParameterizedTest
	@CsvSource({ "martillos, Martillo", "alicates, Alicate universal", "destornilladores, Destornillador plano",
			"destornillador, Juego de 2 destornilladores", "luces, Luz de emergencia", "luz, Luces de emergencia",
			"llaves inglesas, Llave inglesa", "gas, Garrafa de gas", "tres, Juego de tres piezas" })
	void encuentraElSingularYElPlural(String buscado, String producto) {
		assertThat(encuentra(buscado, producto)).isTrue();
	}

	// RF-19: el singular tiene que estar entero, porque no todo lo que termina en «s» es un plural
	@ParameterizedTest
	@CsvSource({ "gas, Regadera galvanizada", "arnés, Barniz marino", "tres, Destornillador estrella",
			"gris, Grifo de cocina", "bases, Bolsa de basura" })
	void elSingularNoEsParteDeOtraPalabra(String buscado, String producto) {
		assertThat(encuentra(buscado, producto)).isFalse();
	}

	// RF-18: comas y espacios que no se parten (llegan al pegar texto) también separan
	@Test
	void separaPorComasYPorCualquierEspacio() {
		assertThat(encuentra("taladro,inalámbrico", "Taladro atornillador inalámbrico")).isTrue();
		assertThat(encuentra("taladro\u00A0inalámbrico", "Taladro atornillador inalámbrico")).isTrue();
		assertThat(TextoBuscado.de(" \u00A0 , ").vacio()).isTrue();
	}

	// RF-20
	@ParameterizedTest
	@CsvSource({ "desarmador, Destornillador plano", "desarmadores planos, Destornillador plano",
			"flexómetro, Wincha de 3 metros", "cinta métrica 3, Wincha de 3 metros", "cintas métricas, Wincha de 3 metros",
			"wincha, Cinta métrica de 5 m", "llave francesa 10, Llave inglesa de 10 pulgadas",
			"llave de tubo, Llave Stillson de 14 pulgadas", "llaves para caños, Llave Stillson",
			"grupo electrógeno, Generador a gasolina", "chupones, Destapador de goma", "pinceles, Brocha de 2 pulgadas",
			"generador, Motores de luz" })
	void encuentraLasEquivalentes(String buscado, String producto) {
		assertThat(encuentra(buscado, producto)).isTrue();
	}

	// RF-20: las demás palabras siguen contando, y una sola palabra de la frase no alcanza
	@ParameterizedTest
	@CsvSource({ "desarmador estrella, Destornillador plano", "llave francesa, Llave combinada 13 mm",
			"cinta, Wincha de 3 metros", "llave stillson, Llave de paso para tubo",
			"generador, Motor de portón con luz", "regadera, Fregador de platos", "comba, Guantes Amazonas" })
	void lasEquivalentesNoEncuentranDeMas(String buscado, String producto) {
		assertThat(encuentra(buscado, producto)).isFalse();
	}
}
