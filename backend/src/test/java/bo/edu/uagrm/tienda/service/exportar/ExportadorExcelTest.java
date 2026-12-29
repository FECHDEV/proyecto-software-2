package bo.edu.uagrm.tienda.service.exportar;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import bo.edu.uagrm.tienda.entity.Canal;
import bo.edu.uagrm.tienda.entity.TipoCliente;

import bo.edu.uagrm.tienda.service.ReporteCompleto;

// HU-19: el Excel, leído de vuelta con POI
class ExportadorExcelTest {

	private final ExportadorExcel exportador = new ExportadorExcel();
	private final DataFormatter formateador = new DataFormatter();

	private Workbook leer(ReporteCompleto reporte) throws IOException {
		return new XSSFWorkbook(new ByteArrayInputStream(exportador.exportar(reporte)));
	}

	// Todas las filas de una hoja como texto, para buscar lo que dicen
	private List<String> textos(Sheet hoja) {
		List<String> textos = new ArrayList<>();
		for (Row fila : hoja) {
			for (Cell celda : fila) {
				textos.add(formateador.formatCellValue(celda));
			}
		}
		return textos;
	}

	// La primera celda de la columna 0 que dice el texto
	private Row filaQueEmpiezaCon(Sheet hoja, String texto) {
		for (Row fila : hoja) {
			Cell primera = fila.getCell(0);
			if (primera != null && primera.getCellType() == CellType.STRING
					&& primera.getStringCellValue().equals(texto)) {
				return fila;
			}
		}
		throw new AssertionError("No hay una fila «" + texto + "» en " + hoja.getSheetName());
	}

	// HU-19 RF-10: una hoja por sección
	@Test
	void tieneUnaHojaPorSeccion() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			List<String> nombres = new ArrayList<>();
			libro.forEach(hoja -> nombres.add(hoja.getSheetName()));
			assertThat(nombres).containsExactly("Resumen", "Por fecha", "Por día de la semana", "Por hora",
					"Por categoría", "Por tipo de cliente", "Más vendidos", "Menos vendidos", "Sin venderse",
					"Pedidos perdidos", "Ventas por Empleado", "Clientes que compran", "Clientes inactivos",
					"Compras");
		}
	}

	// HU-32 RF-25: lo comprado y lo que se debe; sin compras, lo dice
	@Test
	void lasComprasYLoQueSeDebe() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet compras = libro.getSheet("Compras");
			assertThat(textos(compras)).contains("Aceros Núñez", "Mayorista",
					"Se debe Bs 1.500,00; de eso, vencido: Bs 300,00.");
			assertThat(filaQueEmpiezaCon(compras, "Mayorista").getCell(2).getNumericCellValue()).isEqualTo(700.0);
		}
		try (Workbook libro = leer(ReporteDePrueba.sinVentas())) {
			assertThat(textos(libro.getSheet("Compras"))).contains("No hubo compras en este período.",
					"No se le debe a ningún proveedor.");
		}
	}

	// HU-19 RF-5
	@Test
	void elResumenTraeElEncabezado() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet resumen = libro.getSheet("Resumen");
			assertThat(resumen.getRow(0).getCell(0).getStringCellValue())
					.isEqualTo("Tienda Montero — Reporte de ventas");
			assertThat(textos(resumen)).contains("01/10/2025 al 22/10/2025", "09/09/2025 al 30/09/2025",
					"Contratista", "Más de 60 días", "Fabio Cruz");
			Cell generado = filaQueEmpiezaCon(resumen, "Generado").getCell(1);
			assertThat(DateUtil.isCellDateFormatted(generado)).isTrue();
			assertThat(generado.getLocalDateTimeCellValue()).isEqualTo(LocalDateTime.of(2025, 10, 22, 15, 30));
		}
	}

	// HU-19 RF-10: los importes son números con formato de bolivianos, y la diferencia un porcentaje
	@Test
	void losImportesSonNumerosConFormato() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Row ingresos = filaQueEmpiezaCon(libro.getSheet("Resumen"), "Ingresos");
			assertThat(ingresos.getCell(1).getCellType()).isEqualTo(CellType.NUMERIC);
			assertThat(ingresos.getCell(1).getNumericCellValue()).isEqualTo(970.0);
			assertThat(ingresos.getCell(1).getCellStyle().getDataFormatString()).contains("#,##0.00");
			assertThat(ingresos.getCell(2).getNumericCellValue()).isEqualTo(500.0);
			// (970 − 500) / 500 = 94 %
			assertThat(ingresos.getCell(3).getNumericCellValue()).isEqualTo(0.94);
			assertThat(ingresos.getCell(3).getCellStyle().getDataFormatString()).contains("%");
			Row taladro = filaQueEmpiezaCon(libro.getSheet("Más vendidos"), "HER-0001");
			assertThat(taladro.getCell(3).getNumericCellValue()).isEqualTo(2.0);
			assertThat(taladro.getCell(4).getNumericCellValue()).isEqualTo(900.0);
		}
	}

	// HU-25 RF-10: lo devuelto, aparte de lo que falta devolver
	@Test
	void elExcelLlevaLosPagosDevueltos() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet resumen = libro.getSheet("Resumen");
			assertThat(filaQueEmpiezaCon(resumen, "Pagos a devolver (importe)").getCell(1).getNumericCellValue())
					.isEqualTo(80.0);
			// HU-26 RF-14
			assertThat(filaQueEmpiezaCon(resumen, "Vendido").getCell(1).getNumericCellValue()).isEqualTo(1015);
			assertThat(filaQueEmpiezaCon(resumen, "Devoluciones de productos (cantidad)").getCell(1).getNumericCellValue())
					.isEqualTo(2);
			assertThat(filaQueEmpiezaCon(resumen, "Devoluciones de productos (importe)").getCell(1).getNumericCellValue())
					.isEqualTo(45);
			assertThat(filaQueEmpiezaCon(resumen, "Pagos devueltos (pedidos)").getCell(1).getNumericCellValue())
					.isEqualTo(2.0);
			assertThat(filaQueEmpiezaCon(resumen, "Pagos devueltos (importe)").getCell(1).getNumericCellValue())
					.isEqualTo(65.0);
		}
	}

	// HU-26 (revisión con ponytail): antes se vendió y volvió todo. Bs 0 es un dato, no «sin ventas antes»
	@Test
	void unPeriodoAnteriorConTodoDevueltoNoDiceSinVentas() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conTodoDevueltoAntes())) {
			Row ingresos = filaQueEmpiezaCon(libro.getSheet("Resumen"), "Ingresos");
			assertThat(ingresos.getCell(2).getNumericCellValue()).isZero();
			assertThat(ingresos.getCell(3).getStringCellValue()).isEmpty();
		}
	}

	// HU-24 RF-20: las cifras de los descuentos van al resumen del Excel, con la anterior
	@Test
	void elExcelLlevaLasCifrasDeDescuentos() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet resumen = libro.getSheet("Resumen");
			assertThat(filaQueEmpiezaCon(resumen, "Descontado").getCell(1).getNumericCellValue()).isEqualTo(30.0);
			assertThat(filaQueEmpiezaCon(resumen, "Vendido con descuento").getCell(1).getNumericCellValue())
					.isEqualTo(170.0);
			Row pedidos = filaQueEmpiezaCon(resumen, "Pedidos con descuento");
			assertThat(pedidos.getCell(1).getNumericCellValue()).isEqualTo(1.0);
			assertThat(pedidos.getCell(2).getNumericCellValue()).isEqualTo(0.0);
		}
	}

	// HU-19 RF-10: las fechas son fechas, no texto
	@Test
	void lasFechasSonFechas() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Cell dia = libro.getSheet("Por fecha").getRow(filaDeTitulos(libro.getSheet("Por fecha")) + 1).getCell(0);
			assertThat(DateUtil.isCellDateFormatted(dia)).isTrue();
			assertThat(dia.getLocalDateTimeCellValue().toLocalDate()).isEqualTo(ReporteDePrueba.DESDE);
			Cell ultimaCompra = filaQueEmpiezaCon(libro.getSheet("Clientes inactivos"), "Ana Paz").getCell(4);
			assertThat(DateUtil.isCellDateFormatted(ultimaCompra)).isTrue();
		}
	}

	private int filaDeTitulos(Sheet hoja) {
		return filaQueEmpiezaCon(hoja, "Fecha").getRowNum();
	}

	// Caso límite: 366 días van por mes, 13 filas
	@Test
	void unAnoVaPorMes() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.unAno())) {
			Sheet hoja = libro.getSheet("Por fecha");
			assertThat(textos(hoja)).contains("Ventas por mes", "Mes", "octubre de 2024", "octubre de 2025");
			int titulos = filaQueEmpiezaCon(hoja, "Mes").getRowNum();
			assertThat(hoja.getLastRowNum() - titulos).isEqualTo(13);
		}
	}

	// HU-19 RF-8
	@Test
	void losClientesTraenContactoYAviso() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet clientes = libro.getSheet("Clientes inactivos");
			assertThat(textos(clientes)).contains("Contiene datos personales de clientes: uso interno.");
			Row ana = filaQueEmpiezaCon(clientes, "Ana Paz");
			assertThat(ana.getCell(1).getStringCellValue()).isEqualTo("ana@mail.com");
			assertThat(ana.getCell(2).getStringCellValue()).isEqualTo("70000000");
			assertThat(ana.getCell(3).getStringCellValue()).isEqualTo("Contratista");
			assertThat(ana.getCell(6).getNumericCellValue()).isEqualTo(1200.0);
		}
	}

	// HU-18 RF-26: «Clientes que compran», con sus cifras como números, el aviso y la cuenta desactivada
	@Test
	void losClientesQueCompranTraenSusCifras() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet compran = libro.getSheet("Clientes que compran");
			assertThat(textos(compran)).contains("Contiene datos personales de clientes: uso interno.",
					"Una sola compra");
			Row ana = filaQueEmpiezaCon(compran, "Ana Paz");
			assertThat(ana.getCell(1).getStringCellValue()).isEqualTo("ana@mail.com");
			assertThat(ana.getCell(4).getStringCellValue()).isEqualTo("Los dos");
			assertThat(ana.getCell(5).getNumericCellValue()).isEqualTo(3.0);
			assertThat(ana.getCell(6).getNumericCellValue()).isEqualTo(600.0);
			assertThat(ana.getCell(7).getNumericCellValue()).isEqualTo(200.0);
			assertThat(ana.getCell(10).getNumericCellValue()).isEqualTo(10.0);
			// RF-24: dos compras el mismo día, con el texto de la pantalla
			assertThat(filaQueEmpiezaCon(compran, "Eva Rojas").getCell(10).getStringCellValue())
					.isEqualTo("El mismo día");
			Row beto = filaQueEmpiezaCon(compran, "Beto Rojas (cuenta desactivada)");
			assertThat(beto.getCell(4).getStringCellValue()).isEqualTo("En tienda");
		}
	}

	// HU-30 RF-9: cuántos son nuevos, y de cada cliente si lo es
	@Test
	void losClientesQueCompranDicenSiSonNuevos() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet compran = libro.getSheet("Clientes que compran");
			assertThat(textos(compran)).contains("Nuevos: 1.234, Bs 900,00. Ya compraban: 1, Bs 600,00.");
			assertThat(filaQueEmpiezaCon(compran, "Ana Paz").getCell(11).getStringCellValue()).isEqualTo("Ya compraba");
			assertThat(filaQueEmpiezaCon(compran, "Eva Rojas").getCell(11).getStringCellValue()).isEqualTo("Nuevo");
		}
	}

	// HU-30 RF-9: las ventas de cada persona, con las anuladas aparte
	@Test
	void traeLasVentasPorEmpleado() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Row ema = filaQueEmpiezaCon(libro.getSheet("Ventas por Empleado"), "Ema Soto");
			assertThat(List.of(1, 2, 3, 4, 5, 6, 7).stream().map(i -> ema.getCell(i).getNumericCellValue()))
					.containsExactly(2.0, 400.0, 200.0, 100.0, 300.0, 1.0, 50.0);
			assertThat(filaQueEmpiezaCon(libro.getSheet("Ventas por Empleado"), "Leo Vaca (cuenta desactivada)")
					.getCell(3).getStringCellValue()).isEqualTo("—");
		}
		try (Workbook libro = leer(ReporteDePrueba.sinVentas())) {
			assertThat(textos(libro.getSheet("Ventas por Empleado")))
					.contains("No hubo ventas en el mostrador en este período.");
		}
		// RF-5: no dice que no hubo ventas si las quitó un filtro
		try (Workbook libro = leer(ReporteDePrueba.sinVentasDe(null, Canal.EN_LINEA))) {
			assertThat(textos(libro.getSheet("Ventas por Empleado")))
					.contains("Estas ventas son solo del mostrador, y el reporte es del canal «En línea».");
		}
		try (Workbook libro = leer(ReporteDePrueba.sinVentasDe(TipoCliente.EMPRESA, null))) {
			assertThat(textos(libro.getSheet("Ventas por Empleado")))
					.contains("No hubo ventas en el mostrador a clientes «Empresa» en este período.");
			assertThat(textos(libro.getSheet("Clientes que compran")))
					.contains("Ningún cliente con cuenta compró en este período con los filtros elegidos.");
		}
	}

	// HU-19 RF-9: las secciones de ventas lo dicen, con el tipo elegido si hay uno
	@Test
	void sinVentasLoDice() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.sinVentas())) {
			for (String hoja : List.of("Resumen", "Por fecha", "Por día de la semana", "Por hora", "Por categoría",
					"Por tipo de cliente", "Más vendidos")) {
				assertThat(textos(libro.getSheet(hoja))).as(hoja).contains("No hubo ventas en este período.");
			}
			assertThat(textos(libro.getSheet("Pedidos perdidos")))
					.contains("No hubo pedidos perdidos en este período.");
			assertThat(textos(libro.getSheet("Clientes inactivos")))
					.contains("Ningún cliente dejó de comprar hace más de 30 días.");
		}
	}

	// ponytail-review de HU-30: con un canal elegido, ninguna hoja dice que no hubo nada
	@Test
	void sinVentasPorUnFiltroLoDice() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.sinVentasDe(null, Canal.TIENDA))) {
			for (String hoja : List.of("Resumen", "Por fecha", "Por tipo de cliente", "Más vendidos")) {
				assertThat(textos(libro.getSheet(hoja))).as(hoja)
						.contains("No hubo ventas en este período con los filtros elegidos.");
			}
			assertThat(textos(libro.getSheet("Pedidos perdidos")))
					.contains("No hubo pedidos perdidos en este período con los filtros elegidos.");
			assertThat(textos(libro.getSheet("Clientes inactivos")))
					.contains("Ningún cliente dejó de comprar hace más de 30 días con los filtros elegidos.");
		}
	}

	// HU-19 RF-9: lo que no depende del período sale igual
	@Test
	void sinVenderseIgualSale() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.sinVentas())) {
			assertThat(textos(libro.getSheet("Sin venderse"))).contains("Rastrillo", "Nunca", "precio");
			assertThat(textos(libro.getSheet("Menos vendidos"))).contains("Sierra");
		}
	}

	// HU-19 RF-10: sin costo lo dice; un margen negativo queda negativo
	@Test
	void margenSinCostoYNegativo() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Sheet hoja = libro.getSheet("Más vendidos");
			assertThat(filaQueEmpiezaCon(hoja, "HER-0002").getCell(5).getStringCellValue()).isEqualTo("sin costo");
			assertThat(filaQueEmpiezaCon(hoja, "HER-0003").getCell(5).getNumericCellValue()).isEqualTo(-5.0);
		}
	}

	// Caso límite: un nombre que empieza con = es texto, no una fórmula
	@Test
	void unNombreConIgualQuedaComoTexto() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			Cell nombre = filaQueEmpiezaCon(libro.getSheet("Más vendidos"), "HER-0003").getCell(1);
			assertThat(nombre.getCellType()).isEqualTo(CellType.STRING);
			assertThat(nombre.getStringCellValue()).isEqualTo("=1+1");
		}
	}

	// Caso límite: acentos, ñ y emoji vuelven iguales
	@Test
	void acentosYEmojiVuelvenIguales() throws IOException {
		try (Workbook libro = leer(ReporteDePrueba.conVentas())) {
			assertThat(filaQueEmpiezaCon(libro.getSheet("Más vendidos"), "HER-0002").getCell(1).getStringCellValue())
					.isEqualTo("Llave ñandú 🔧");
		}
	}
}
