package bo.edu.uagrm.tienda.service;

import java.util.List;

import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import bo.edu.uagrm.tienda.entity.Pedido;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

// Sin migraciones (decisiones.md → Base de datos: sin migraciones), una base MySQL de antes tiene la tabla pedido como
// la dejó Hibernate entonces, y ddl-auto=update agrega columnas pero no cambia las que ya existen:
// - antes de HU-17, pedido.estado era un enum de MySQL, que no admite ENTREGADO: pasa a varchar;
// - después de HU-17, una base nueva tiene un check con los estados de entonces, que no admite ANULADO (HU-23) o
//   PAGO_DEVUELTO (HU-25), DEVUELTO (HU-26) o LISTO (HU-28): se quita. Lo mismo movimiento_stock y movimiento_caja,
//   que no admiten lo de las compras (HU-32);
// - antes de HU-23, el cliente y los datos de retiro eran obligatorios, y una venta del mostrador puede no tenerlos;
// - los pedidos de antes de HU-23 no tienen canal: son todos en línea;
// - antes de HU-26, movimiento_stock.tipo era un enum de MySQL, que no admite DEVOLUCION: pasa a varchar;
// - los pedidos en línea pagados antes de HU-28 y sin entregar no tienen código de retiro: reciben uno.
// En H2 y en una base nueva los pasos 1 a 3 no encuentran nada. Corre con los beans ya creados (el esquema de Hibernate
// ya está al día) y antes de que arranquen el servidor web y las tareas programadas; si un cambio falla, la API no
// arranca
@Slf4j
@Component
@RequiredArgsConstructor
public class PedidoAlArrancar implements SmartInitializingSingleton {

	private static final List<String> OPCIONALES_DESDE_HU_23 = List.of("id_usuario", "nombre_retira",
			"telefono_retira");

	private final JdbcTemplate jdbc;

	@Override
	public void afterSingletonsInstantiated() {
		ajustar();
	}

	public void ajustar() {
		if (columna("pedido", "estado", "data_type").stream().anyMatch("enum"::equalsIgnoreCase)) {
			jdbc.execute("alter table pedido modify estado varchar(15) not null");
			log.info("La columna pedido.estado pasó de enum a varchar(15)");
		}
		if (columna("movimiento_stock", "tipo", "data_type").stream().anyMatch("enum"::equalsIgnoreCase)) {
			jdbc.execute("alter table movimiento_stock modify tipo varchar(10) not null");
			log.info("La columna movimiento_stock.tipo pasó de enum a varchar(10)");
		}
		quitarCheck("pedido", "PENDIENTE_PAGO", "LISTO");
		quitarCheck("movimiento_stock", "ENTRADA", "ANULACION");
		quitarCheck("movimiento_caja", "RETIRO", "REINTEGRO");
		for (String nombre : OPCIONALES_DESDE_HU_23) {
			if (columna("pedido", nombre, "is_nullable").contains("NO")) {
				String tipo = columna("pedido", nombre, "column_type").getFirst();
				jdbc.execute("alter table pedido modify " + nombre + " " + tipo + " null");
				log.info("La columna pedido.{} pasó a admitir nulos", nombre);
			}
		}
		int sinCanal = jdbc.update("update pedido set canal = 'EN_LINEA' where canal is null");
		if (sinCanal > 0) {
			log.info("{} pedidos de antes quedaron con canal EN_LINEA", sinCanal);
		}
		List<Long> sinCodigo = jdbc.queryForList("""
				select id_pedido from pedido
				where codigo_retiro is null and canal = 'EN_LINEA' and estado = 'PAGADO'""", Long.class);
		if (!sinCodigo.isEmpty()) {
			jdbc.batchUpdate("update pedido set codigo_retiro = ? where id_pedido = ?",
					sinCodigo.stream().map(id -> new Object[] { Pedido.codigoAlAzar(), id }).toList());
			log.info("{} pedidos pagados de antes recibieron su código de retiro", sinCodigo.size());
		}
	}

	// Quita el check de un enum que tiene un valor de siempre y no el último que se agregó. El nombre sale de
	// information_schema, nunca de afuera
	private void quitarCheck(String tabla, String deSiempre, String ultimo) {
		for (String check : jdbc.queryForList("""
				select tc.constraint_name from information_schema.table_constraints tc
				join information_schema.check_constraints cc
				  on cc.constraint_schema = tc.constraint_schema and cc.constraint_name = tc.constraint_name
				where tc.table_schema = database() and tc.table_name = ? and tc.constraint_type = 'CHECK'
				  and cc.check_clause like ? and cc.check_clause not like ?""", String.class, tabla,
				"%'" + deSiempre + "%", "%'" + ultimo + "%")) {
			jdbc.execute("alter table " + tabla + " drop check `" + check.replace("`", "``") + "`");
			log.info("Se quitó el check {} de {}, que no admitía los valores de ahora", check, tabla);
		}
	}

	// Un dato de una columna en MySQL; en H2 no encuentra la tabla en minúsculas y devuelve vacío. Los
	// nombres son constantes de esta clase
	private List<String> columna(String tabla, String nombre, String dato) {
		return jdbc.queryForList("select " + dato + """
				 from information_schema.columns
				where table_schema = database() and table_name = ? and column_name = ?""", String.class, tabla, nombre);
	}
}
