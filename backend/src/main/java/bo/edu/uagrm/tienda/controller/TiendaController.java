package bo.edu.uagrm.tienda.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.DatosTiendaRequest;
import bo.edu.uagrm.tienda.dto.DatosTiendaResponse;
import bo.edu.uagrm.tienda.service.DatosTiendaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Los datos de la tienda (HU-33): los lee cualquiera y los cambia el Administrador (SecurityConfig, /api/gestion)
@RestController
@RequiredArgsConstructor
public class TiendaController {

	private final DatosTiendaService datosTiendaService;

	@GetMapping("/api/tienda")
	public DatosTiendaResponse ver() {
		return datosTiendaService.ver();
	}

	@PutMapping("/api/gestion/tienda")
	public DatosTiendaResponse guardar(@Valid @RequestBody DatosTiendaRequest datos) {
		return datosTiendaService.guardar(datos);
	}
}
