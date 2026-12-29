package bo.edu.uagrm.tienda.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.ActivoRequest;
import bo.edu.uagrm.tienda.dto.ProveedorRequest;
import bo.edu.uagrm.tienda.dto.ProveedorResponse;
import bo.edu.uagrm.tienda.service.ProveedorService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Los proveedores (HU-32 RF-1 a RF-4): el Contador los ve y el Administrador los cambia (SecurityConfig, RF-26)
@RestController
@RequestMapping("/api/proveedores")
@RequiredArgsConstructor
public class ProveedoresController {

	private static final String ID = "/{idProveedor:\\d{1,18}}";

	private final ProveedorService proveedorService;

	@GetMapping
	public List<ProveedorResponse> listar() {
		return proveedorService.listar();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ProveedorResponse crear(@Valid @RequestBody ProveedorRequest datos) {
		return proveedorService.crear(datos);
	}

	@PutMapping(ID)
	public ProveedorResponse editar(@PathVariable Long idProveedor, @Valid @RequestBody ProveedorRequest datos) {
		return proveedorService.editar(idProveedor, datos);
	}

	@PutMapping(ID + "/activo")
	public ProveedorResponse cambiarActivo(@PathVariable Long idProveedor, @Valid @RequestBody ActivoRequest datos) {
		return proveedorService.cambiarActivo(idProveedor, datos.activo());
	}
}
