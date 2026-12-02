package pe.edu.unmsm.servicios.auth.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import pe.edu.unmsm.servicios.TestcontainersConfiguration;
import pe.edu.unmsm.servicios.auth.application.PasswordHasher;

/** Production-like start: default Flyway locations (no demo users) plus the bootstrap variables. */
@SpringBootTest(properties = { "app.bootstrap.admin.email=Primer.Admin@unmsm.edu.pe",
		"app.bootstrap.admin.password=Bootstrap2026" })
@Import(TestcontainersConfiguration.class)
class BootstrapAdminStartupTests {

	@Autowired
	JdbcTemplate jdbc;

	@Autowired
	PasswordHasher hasher;

	@Test
	void createsTheFirstAdministratorAtStartup() {
		assertThat(jdbc.queryForObject("select count(*) from users", Integer.class)).isOne();

		Map<String, Object> admin = jdbc.queryForMap(
				"select full_name, email, password_hash, role, requester_type, area_id, active from users");
		assertThat(admin.get("email")).isEqualTo("primer.admin@unmsm.edu.pe");
		assertThat(admin.get("role")).isEqualTo("ADMINISTRADOR");
		assertThat(admin.get("full_name")).isEqualTo("Administrador");
		assertThat(admin.get("requester_type")).isNull();
		assertThat(admin.get("area_id")).isNull();
		assertThat(admin.get("active")).isEqualTo(true);
		assertThat(admin.get("password_hash")).isNotEqualTo("Bootstrap2026");
		assertThat(hasher.matches("Bootstrap2026", (String) admin.get("password_hash"))).isTrue();
	}

}
