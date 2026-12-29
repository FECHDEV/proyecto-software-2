package bo.edu.uagrm.tienda.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.PendientesResponse;
import bo.edu.uagrm.tienda.service.PendientesService;
import lombok.RequiredArgsConstructor;

// El panel del personal (HU-09 RF-26). El Cliente no entra (SecurityConfig)
@RestController
@RequestMapping("/api/panel")
@RequiredArgsConstructor
public class PanelController {

	private final PendientesService pendientesService;

	@GetMapping("/pendientes")
	public PendientesResponse pendientes(@AuthenticationPrincipal Long idUsuario) {
		return pendientesService.de(idUsuario);
	}
}
