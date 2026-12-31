package bo.edu.uagrm.tienda.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.FiltroDeOpiniones;
import bo.edu.uagrm.tienda.dto.OcultarOpinionRequest;
import bo.edu.uagrm.tienda.dto.OpinionGestionResponse;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.RespuestaOpinionRequest;
import bo.edu.uagrm.tienda.service.OpinionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Moderar las opiniones (HU-35 RF-12 a RF-14). Solo el Administrador llega acá (SecurityConfig → /api/gestion/**)
@RestController
@RequestMapping("/api/gestion/opiniones")
@RequiredArgsConstructor
public class GestionOpinionesController {

	private final OpinionService opinionService;

	@GetMapping
	public PaginaResponse<OpinionGestionResponse> listar(@RequestParam(defaultValue = "TODAS") FiltroDeOpiniones filtro,
			@RequestParam(defaultValue = "0") int pagina) {
		return opinionService.listar(filtro, pagina);
	}

	@PutMapping("/{idOpinion}/oculta")
	public OpinionGestionResponse ocultar(@PathVariable Long idOpinion,
			@Valid @RequestBody OcultarOpinionRequest solicitud) {
		return opinionService.ocultar(idOpinion, solicitud.oculta());
	}

	@PutMapping("/{idOpinion}/respuesta")
	public OpinionGestionResponse responder(@PathVariable Long idOpinion,
			@Valid @RequestBody RespuestaOpinionRequest solicitud) {
		return opinionService.responder(idOpinion, solicitud.respuesta());
	}
}
