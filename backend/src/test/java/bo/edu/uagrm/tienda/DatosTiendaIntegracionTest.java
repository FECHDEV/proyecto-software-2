package bo.edu.uagrm.tienda;

import static bo.edu.uagrm.tienda.IpsDePrueba.ipNueva;
import static bo.edu.uagrm.tienda.PedidoIntegracionTest.aLaVez;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.jayway.jsonpath.JsonPath;

import bo.edu.uagrm.tienda.entity.Rol;
import bo.edu.uagrm.tienda.entity.Usuario;
import bo.edu.uagrm.tienda.repository.DatosTiendaRepository;
import bo.edu.uagrm.tienda.repository.UsuarioRepository;
import bo.edu.uagrm.tienda.service.AdministradorInicial;

// HU-33: los datos de la tienda, de punta a punta
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DatosTiendaIntegracionTest {

	private static final String CORREO = "eva.hu33@mail.com";

	@Autowired
	private MockMvcTester mvc;
	@Autowired
	private AdministradorInicial administradorInicial;
	@Autowired
	private DatosTiendaRepository datosTiendaRepository;
	@Autowired
	private UsuarioRepository usuarioRepository;

	private String admin;

	@BeforeEach
	void preparar() throws Exception {
		administradorInicial.run(new DefaultApplicationArguments());
		limpiar();
		admin = token("admin@tienda.test", "clave-admin-pruebas");
	}

	@AfterEach
	void limpiar() {
		datosTiendaRepository.deleteAll();
		usuarioRepository.findByCorreo(CORREO).ifPresent(usuarioRepository::delete);
	}

	private String token(String correo, String contrasena) throws Exception {
		return JsonPath.read(mvc.post().uri("/api/auth/inicio-sesion").with(ipNueva())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"correo\":\"%s\",\"contrasena\":\"%s\"}".formatted(correo, contrasena)).exchange()
				.getResponse().getContentAsString(), "$.token");
	}

	private MvcTestResult guardar(String token, String cuerpo) {
		return mvc.put().uri("/api/gestion/tienda").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
	}

	private void ve(String json) {
		MvcTestResult datos = mvc.get().uri("/api/tienda").exchange();
		assertThat(datos).hasStatus(HttpStatus.OK);
		assertThat(datos).bodyJson().isStrictlyEqualTo(json);
	}

	// RF-1 a RF-3, RF-6: los lee cualquiera, y vacío es quitarlo
	@Test
	void elAdministradorLosCargaYLosQuita() {
		ve("{\"direccion\":null,\"horario\":null,\"whatsapp\":null}");

		assertThat(guardar(admin, "{\"direccion\":\" Av. Principal 123 \",\"horario\":\"De 8 a 18\",\"whatsapp\":\"70012345\"}"))
				.hasStatus(HttpStatus.OK);
		ve("{\"direccion\":\"Av. Principal 123\",\"horario\":\"De 8 a 18\",\"whatsapp\":\"70012345\"}");

		assertThat(guardar(admin, "{\"direccion\":\"Calle 1\",\"horario\":\"  \",\"whatsapp\":\"\"}")).hasStatus(HttpStatus.OK);
		ve("{\"direccion\":\"Calle 1\",\"horario\":null,\"whatsapp\":null}");
		assertThat(datosTiendaRepository.count()).isEqualTo(1);
	}

	// RF-2
	@ParameterizedTest
	@ValueSource(strings = { "+591 700-12345", "59170012345", "700 12 345", "(+591) 70012345", "700\u00a012345" })
	void elWhatsappSeGuardaConOchoDigitos(String escrito) {
		assertThat(guardar(admin, "{\"whatsapp\":\"%s\"}".formatted(escrito))).bodyJson().extractingPath("$.whatsapp")
				.isEqualTo("70012345");
	}

	// RF-2
	@ParameterizedTest
	@ValueSource(strings = { "39221234", "7001234", "700123456", "7001234a", "+54 70012345", "70012345?text=x" })
	void rechazaLoQueNoEsUnCelular(String escrito) {
		MvcTestResult rechazo = guardar(admin, "{\"whatsapp\":\"%s\"}".formatted(escrito));

		assertThat(rechazo).hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(rechazo).bodyJson().extractingPath("$.errores[0].campo").isEqualTo("whatsapp");
	}

	// Caso límite: dos Administradores cargan los datos por primera vez a la vez
	@Test
	void dosPrimerosGuardadosALaVezNoFallan() throws Exception {
		for (int vez = 0; vez < 10; vez++) {
			datosTiendaRepository.deleteAll();
			assertThat(aLaVez(() -> guardar(admin, "{\"direccion\":\"Calle 1\"}"),
					() -> guardar(admin, "{\"direccion\":\"Calle 2\"}")))
					.extracting(resultado -> ((MvcTestResult) resultado).getResponse().getStatus()).containsExactly(200, 200);
			assertThat(datosTiendaRepository.count()).isEqualTo(1);
		}
	}

	// RF-1
	@Test
	void rechazaMasDe200Caracteres() {
		String largo = "x".repeat(201);

		assertThat(guardar(admin, "{\"direccion\":\"%s\",\"horario\":\"%s\"}".formatted(largo, largo)))
				.hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.errores[*].campo").asArray()
				.containsExactlyInAnyOrder("direccion", "horario");
		assertThat(guardar(admin, "{\"direccion\":\"%s\"}".formatted("x".repeat(200)))).hasStatus(HttpStatus.OK);
	}

	// RF-1
	@Test
	void soloLosCambiaElAdministrador() throws Exception {
		assertThat(mvc.put().uri("/api/gestion/tienda").contentType(MediaType.APPLICATION_JSON).content("{}"))
				.hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(mvc.post().uri("/api/auth/registro").with(ipNueva()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"nombre\":\"Eva\",\"apellido\":\"Paz\",\"correo\":\"%s\",\"contrasena\":\"secreta12\"}"
						.formatted(CORREO))).hasStatus(HttpStatus.CREATED);
		String eva = token(CORREO, "secreta12");
		for (Rol rol : Rol.values()) {
			if (rol != Rol.ADMINISTRADOR) {
				Usuario usuario = usuarioRepository.findByCorreo(CORREO).orElseThrow();
				usuario.asignarRol(rol);
				usuarioRepository.save(usuario);
				assertThat(guardar(eva, "{}")).as(rol.name()).hasStatus(HttpStatus.FORBIDDEN);
			}
		}
	}
}
