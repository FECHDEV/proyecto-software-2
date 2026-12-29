package bo.edu.uagrm.tienda.service;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import bo.edu.uagrm.tienda.dto.DatosTiendaRequest;
import bo.edu.uagrm.tienda.dto.DatosTiendaResponse;
import bo.edu.uagrm.tienda.entity.DatosTienda;
import bo.edu.uagrm.tienda.repository.DatosTiendaRepository;
import lombok.RequiredArgsConstructor;

// Los datos de la tienda (HU-33). Se leen de la base cada vez: un cambio rige en el momento (RF-3)
@Service
@RequiredArgsConstructor
public class DatosTiendaService {

	private final DatosTiendaRepository datosTiendaRepository;

	@Transactional(readOnly = true)
	public DatosTiendaResponse ver() {
		return DatosTiendaResponse
				.from(datosTiendaRepository.findById(DatosTienda.ID).orElseGet(DatosTienda::vacios));
	}

	// Sin transacción propia: si dos la cargan por primera vez a la vez, la segunda choca con la fila de la primera y se
	// guarda encima. Queda lo último
	public DatosTiendaResponse guardar(DatosTiendaRequest pedido) {
		DatosTienda datos = DatosTienda.vacios();
		datos.cambiar(pedido.direccion(), pedido.horario(), pedido.whatsapp());
		try {
			return DatosTiendaResponse.from(datosTiendaRepository.save(datos));
		} catch (DataIntegrityViolationException yaEstaba) {
			return DatosTiendaResponse.from(datosTiendaRepository.save(datos));
		}
	}
}
