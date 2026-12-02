package pe.edu.unmsm.servicios.auth.infrastructure;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import pe.edu.unmsm.servicios.auth.application.BootstrapAdmin;

/**
 * Runs the admin bootstrap once per start, after Flyway has migrated the schema and before the application reports
 * itself ready. Meant only for the first production start: afterwards change the password in the application and
 * remove the variables.
 */
@Component
class BootstrapAdminRunner implements ApplicationRunner {

	private final BootstrapAdmin bootstrapAdmin;
	private final BootstrapAdminProperties properties;

	BootstrapAdminRunner(BootstrapAdmin bootstrapAdmin, BootstrapAdminProperties properties) {
		this.bootstrapAdmin = bootstrapAdmin;
		this.properties = properties;
	}

	@Override
	public void run(ApplicationArguments args) {
		bootstrapAdmin.execute(properties.email(), properties.password());
	}

}
