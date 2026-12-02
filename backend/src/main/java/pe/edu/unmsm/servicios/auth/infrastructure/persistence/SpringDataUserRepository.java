package pe.edu.unmsm.servicios.auth.infrastructure.persistence;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

interface SpringDataUserRepository extends JpaRepository<UserEntity, Long> {

	Optional<UserEntity> findByEmail(String email);

	List<UserEntity> findByRoleAndAreaIdAndActiveTrueOrderByFullName(String role, Long areaId);

	boolean existsByRole(String role);

}
