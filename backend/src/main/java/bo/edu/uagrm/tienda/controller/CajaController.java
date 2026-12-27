package bo.edu.uagrm.tienda.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.AperturaCajaRequest;
import bo.edu.uagrm.tienda.dto.CajaAbiertaResponse;
import bo.edu.uagrm.tienda.dto.CajaResponse;
import bo.edu.uagrm.tienda.dto.CajaResumenResponse;
import bo.edu.uagrm.tienda.dto.CierreCajaRequest;
import bo.edu.uagrm.tienda.dto.MiCajaResponse;
import bo.edu.uagrm.tienda.dto.MovimientoCajaRequest;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.service.CajaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// La caja del mostrador (HU-27). Los roles, en SecurityConfig (RF-16); cuál caja ve cada uno, en CajaService. El id
// solo con dígitos: lo demás no coincide con ninguna ruta y responde 404
@RestController
@RequestMapping("/api/cajas")
@RequiredArgsConstructor
public class CajaController {

	private static final String ID = "/{idCaja:\\d{1,18}}";

	private final CajaService cajaService;

	@GetMapping
	public PaginaResponse<CajaResumenResponse> lista(@AuthenticationPrincipal Long idUsuario,
			@RequestParam(required = false) String pagina) {
		return cajaService.lista(idUsuario, Paginas.numeroDePagina(pagina));
	}

	@GetMapping("/mia")
	public MiCajaResponse mia(@AuthenticationPrincipal Long idUsuario) {
		return cajaService.mia(idUsuario);
	}

	@GetMapping("/abiertas")
	public List<CajaAbiertaResponse> abiertas() {
		return cajaService.abiertas();
	}

	@GetMapping(ID)
	public CajaResponse ver(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idCaja) {
		return cajaService.ver(idCaja, idUsuario);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public CajaResponse abrir(@AuthenticationPrincipal Long idUsuario,
			@Valid @RequestBody AperturaCajaRequest datos) {
		return cajaService.abrir(idUsuario, datos.montoInicial());
	}

	@PostMapping(ID + "/movimientos")
	@ResponseStatus(HttpStatus.CREATED)
	public CajaResponse anotar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idCaja,
			@Valid @RequestBody MovimientoCajaRequest datos) {
		return cajaService.anotar(idCaja, idUsuario, datos);
	}

	@PostMapping(ID + "/cierre")
	public CajaResponse cerrar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idCaja,
			@Valid @RequestBody CierreCajaRequest datos) {
		return cajaService.cerrar(idCaja, idUsuario, datos);
	}
}
