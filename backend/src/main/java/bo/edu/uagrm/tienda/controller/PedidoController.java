package bo.edu.uagrm.tienda.controller;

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

import bo.edu.uagrm.tienda.dto.CancelacionResponse;
import bo.edu.uagrm.tienda.dto.ComprobanteResponse;
import bo.edu.uagrm.tienda.dto.ConfirmacionRequest;
import bo.edu.uagrm.tienda.dto.MisPedidosResponse;
import bo.edu.uagrm.tienda.dto.OpcionesDeEnvioResponse;
import bo.edu.uagrm.tienda.dto.PedidoResponse;
import bo.edu.uagrm.tienda.dto.RetiroResponse;
import bo.edu.uagrm.tienda.service.PedidoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Los pedidos del Cliente que inició sesión (HU-12). Solo el rol Cliente llega acá (SecurityConfig, RF-13), y el
// cliente sale del token. Un número de pedido que no es un número no coincide con ninguna ruta: 404, como uno ajeno
@RestController
@RequestMapping("/api/pedidos")
@RequiredArgsConstructor
public class PedidoController {

	private static final String ID = "/{idPedido:\\d{1,18}}";

	private final PedidoService pedidoService;

	// «Mis pedidos» (HU-14). Una página que no es un número entero es la primera, sin error; el servicio acota el
	// resto (RF-8)
	@GetMapping
	public MisPedidosResponse misPedidos(@AuthenticationPrincipal Long idUsuario,
			@RequestParam(required = false) String pagina) {
		return pedidoService.misPedidos(idUsuario, Paginas.numeroDePagina(pagina));
	}

	@GetMapping("/retiro")
	public RetiroResponse retiro() {
		return pedidoService.retiro();
	}

	// Cómo se puede enviar y a dónde fue el último envío de esta cuenta (HU-31)
	@GetMapping("/envio")
	public OpcionesDeEnvioResponse opcionesDeEnvio(@AuthenticationPrincipal Long idUsuario) {
		return pedidoService.opcionesDeEnvio(idUsuario);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public PedidoResponse confirmar(@AuthenticationPrincipal Long idUsuario,
			@Valid @RequestBody ConfirmacionRequest solicitud) {
		return pedidoService.confirmar(idUsuario, solicitud);
	}

	@GetMapping(ID)
	public PedidoResponse ver(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido) {
		return pedidoService.ver(idUsuario, idPedido);
	}

	// El comprobante de una compra hecha (HU-14 RF-10, RF-12)
	@GetMapping(ID + "/comprobante")
	public ComprobanteResponse comprobante(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido) {
		return pedidoService.comprobante(idUsuario, idPedido);
	}

	@PostMapping(ID + "/cancelacion")
	public CancelacionResponse cancelar(@AuthenticationPrincipal Long idUsuario, @PathVariable Long idPedido) {
		return pedidoService.cancelar(idUsuario, idPedido);
	}
}
