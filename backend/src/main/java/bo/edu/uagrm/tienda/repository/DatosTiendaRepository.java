package bo.edu.uagrm.tienda.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import bo.edu.uagrm.tienda.entity.DatosTienda;

public interface DatosTiendaRepository extends JpaRepository<DatosTienda, Long> {
}
