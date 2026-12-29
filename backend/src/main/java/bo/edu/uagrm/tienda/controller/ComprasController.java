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

import bo.edu.uagrm.tienda.dto.AnulacionRequest;
import bo.edu.uagrm.tienda.dto.CompraRequest;
import bo.edu.uagrm.tienda.dto.CompraResponse;
import bo.edu.uagrm.tienda.dto.CompraResumenResponse;
import bo.edu.uagrm.tienda.dto.FiltroDeCompras;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.PagoCompraRequest;
import bo.edu.uagrm.tienda.dto.ProductoCompraResponse;
import bo.edu.uagrm.tienda.service.CompraService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Las compras a los proveedores (HU-32): el Contador las ve y el Administrador las registra (SecurityConfig, RF-26)
@RestController
@RequestMapping("/api/compras")
@RequiredArgsConstructor
public class ComprasController {

	private static final String ID = "/{idCompra:\\d{1,18}}";

	private final CompraService compraService;

	@GetMapping
	public PaginaResponse<CompraResumenResponse> lista(@RequestParam(required = false) Long proveedor,
			@RequestParam(required = false) FiltroDeCompras estado, @RequestParam(required = false) String pagina) {
		return compraService.lista(proveedor, estado, Paginas.numeroDePagina(pagina));
	}

	@GetMapping("/productos")
	public List<ProductoCompraResponse> productos(@RequestParam(required = false) String texto) {
		return compraService.buscarProductos(texto);
	}

	@GetMapping(ID)
	public CompraResponse ver(@PathVariable Long idCompra) {
		return compraService.ver(idCompra);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public CompraResponse registrar(@AuthenticationPrincipal Long idAdministrador,
			@Valid @RequestBody CompraRequest datos) {
		return compraService.registrar(datos, idAdministrador);
	}

	@PostMapping(ID + "/pago")
	public CompraResponse pagar(@AuthenticationPrincipal Long idAdministrador, @PathVariable Long idCompra,
			@Valid @RequestBody PagoCompraRequest datos) {
		return compraService.pagar(idCompra, idAdministrador, datos);
	}

	@PostMapping(ID + "/anulacion")
	public CompraResponse anular(@AuthenticationPrincipal Long idAdministrador, @PathVariable Long idCompra,
			@Valid @RequestBody AnulacionRequest datos) {
		return compraService.anular(idCompra, idAdministrador, datos.motivo());
	}
}
