package bo.edu.uagrm.tienda.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import bo.edu.uagrm.tienda.dto.DevolucionProductosRequest;
import bo.edu.uagrm.tienda.dto.DevolucionRequest;
import bo.edu.uagrm.tienda.dto.EntregaRequest;
import bo.edu.uagrm.tienda.dto.PaginaResponse;
import bo.edu.uagrm.tienda.dto.PedidoDespachoResponse;
import bo.edu.uagrm.tienda.dto.PedidoDespachoResumenResponse;
import bo.edu.uagrm.tienda.dto.SalidaRequest;
import bo.edu.uagrm.tienda.service.DespachoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Los pedidos para el personal (HU-17). Leen el Empleado, el Administrador y el Contador; entregan los dos primeros
// (SecurityConfig, RF-9). Un número de pedido que no es un número no coincide con ninguna ruta: 404 (RF-12)
@RestController
@RequestMapping("/api/despacho/pedidos")
@RequiredArgsConstructor
public class DespachoController {

	private static final String ID = "/{idPedido:\\d{1,18}}";

	private final DespachoService despachoService;

	// Los parámetros llegan como texto: un estado o una página que no sirven muestran lo más cercano, sin 400 (RF-12)
	@GetMapping
	public PaginaResponse<PedidoDespachoResumenResponse> lista(@RequestParam(required = false) String estado,
			@RequestParam(required = false) String canal, @RequestParam(required = false) String texto,
			@RequestParam(required = false) String pagina) {
		return despachoService.lista(estado, canal, texto, Paginas.numeroDePagina(pagina));
	}

	@GetMapping(ID)
	public PedidoDespachoResponse ficha(@PathVariable Long idPedido) {
		return despachoService.ficha(idPedido);
	}

	// HU-28 RF-5
	@PostMapping(ID + "/listo")
	public PedidoDespachoResponse marcarListo(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido) {
		return despachoService.marcarListo(idPedido, idUsuario);
	}

	// Sin cuerpo, solo una venta del mostrador pagada tarde (HU-28 RF-13)
	@PostMapping(ID + "/entrega")
	public PedidoDespachoResponse entregar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido,
			@Valid @RequestBody(required = false) EntregaRequest datos) {
		return despachoService.entregar(idPedido, idUsuario, datos);
	}

	// Sale con un delivery o por trufi (HU-31 RF-9)
	@PostMapping(ID + "/envio")
	public PedidoDespachoResponse enviar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido,
			@Valid @RequestBody SalidaRequest datos) {
		return despachoService.enviar(idPedido, idUsuario, datos);
	}

	// Solo el Administrador (HU-25 RF-6)
	@PostMapping(ID + "/devolucion")
	public PedidoDespachoResponse devolver(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido,
			@Valid @RequestBody DevolucionRequest datos) {
		return despachoService.devolver(idPedido, idUsuario, datos);
	}

	// Solo el Administrador (HU-26 RF-9)
	@PostMapping(ID + "/devoluciones")
	public PedidoDespachoResponse devolverProductos(@AuthenticationPrincipal Long idUsuario,
			@PathVariable Long idPedido, @Valid @RequestBody DevolucionProductosRequest datos) {
		return despachoService.devolverProductos(idPedido, idUsuario, datos);
	}
}
