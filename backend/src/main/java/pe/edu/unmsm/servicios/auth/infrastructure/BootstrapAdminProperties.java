package pe.edu.unmsm.servicios.auth.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * First administrator of an empty installation ({@code APP_BOOTSTRAP_ADMIN_EMAIL} and
 * {@code APP_BOOTSTRAP_ADMIN_PASSWORD}). Both empty by default, which disables the bootstrap.
 */
@ConfigurationProperties("app.bootstrap.admin")
public record BootstrapAdminProperties(String email, String password) {

	/** Never print the password, e.g. in the actuator or a failure analysis. */
	@Override
	public String toString() {
		return "BootstrapAdminProperties[email=" + email + ", password=" + (password == null ? null : "******") + "]";
	}

}
