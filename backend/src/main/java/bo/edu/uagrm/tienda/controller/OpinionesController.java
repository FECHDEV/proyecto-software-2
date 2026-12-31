package bo.edu.uagrm.tienda.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.MiOpinionResponse;
import bo.edu.uagrm.tienda.dto.OpinionRequest;
import bo.edu.uagrm.tienda.service.OpinionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// La opinión del Cliente que inició sesión sobre un producto (HU-35 RF-1 a RF-5). Solo el rol Cliente llega acá
// (SecurityConfig), y el cliente sale del token. Las de todos, en ProductosController
@RestController
@RequestMapping("/api/opiniones/{idProducto}")
@RequiredArgsConstructor
public class OpinionesController {

	private final OpinionService opinionService;

	@GetMapping
	public MiOpinionResponse mia(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idProducto) {
		return opinionService.mia(idUsuario, idProducto);
	}

	@PutMapping
	public MiOpinionResponse opinar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idProducto,
			@Valid @RequestBody OpinionRequest solicitud) {
		return opinionService.opinar(idUsuario, idProducto, solicitud);
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void borrar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idProducto) {
		opinionService.borrar(idUsuario, idProducto);
	}
}
