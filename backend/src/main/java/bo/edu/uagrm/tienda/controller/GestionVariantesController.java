package bo.edu.uagrm.tienda.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.GrupoVariantesRequest;
import bo.edu.uagrm.tienda.dto.GrupoVariantesResponse;
import bo.edu.uagrm.tienda.service.VariantesService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Solo el Administrador llega acá (SecurityConfig → /api/gestion/**). HU-34
@RestController
@RequestMapping("/api/gestion/variantes")
@RequiredArgsConstructor
public class GestionVariantesController {

	private final VariantesService variantesService;

	@GetMapping("/{idGrupo}")
	public GrupoVariantesResponse obtener(@PathVariable Long idGrupo) {
		return variantesService.obtener(idGrupo);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public GrupoVariantesResponse crear(@Valid @RequestBody GrupoVariantesRequest solicitud) {
		return variantesService.crear(solicitud);
	}

	@PutMapping("/{idGrupo}")
	public GrupoVariantesResponse editar(@PathVariable Long idGrupo,
			@Valid @RequestBody GrupoVariantesRequest solicitud) {
		return variantesService.editar(idGrupo, solicitud);
	}

	@DeleteMapping("/{idGrupo}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void separar(@PathVariable Long idGrupo) {
		variantesService.separar(idGrupo);
	}
}
