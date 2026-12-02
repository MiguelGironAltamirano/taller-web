package pe.edu.unmsm.servicios.auth.application;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import pe.edu.unmsm.servicios.auth.domain.EmailAlreadyRegisteredException;
import pe.edu.unmsm.servicios.auth.domain.Role;
import pe.edu.unmsm.servicios.auth.domain.User;

/**
 * Creates the first administrator of an empty installation from configuration, so production can start without the
 * demo seeds. It only acts when no administrator exists (active or not) and both values are set; it never promotes
 * or overwrites an existing account. The email and password follow the same rules as self-registration.
 *
 * <p>
 * Not transactional on purpose: every repository call commits on its own, so a concurrent start that registers the
 * same email first surfaces as {@link EmailAlreadyRegisteredException} instead of a rollback-only transaction.
 * The password is never logged.
 */
public class BootstrapAdmin {

	public enum Outcome {
		CREATED, ADMIN_EXISTS, NOT_CONFIGURED, EMAIL_TAKEN, INVALID_CREDENTIALS
	}

	static final String FULL_NAME = "Administrador";

	private static final Logger log = LoggerFactory.getLogger(BootstrapAdmin.class);
	private static final Pattern UNIVERSITY_EMAIL = Pattern.compile("^[^@\\s]+@unmsm\\.edu\\.pe$");
	private static final int MAX_EMAIL_LENGTH = 150;
	private static final Pattern PASSWORD_POLICY = Pattern.compile("^(?=.*\\p{L})(?=.*\\d).{8,72}$");
	/** BCrypt rejects passwords longer than 72 bytes, which would abort startup instead of skipping. */
	private static final int MAX_PASSWORD_BYTES = 72;

	private final UserRepository users;
	private final PasswordHasher hasher;

	public BootstrapAdmin(UserRepository users, PasswordHasher hasher) {
		this.users = users;
		this.hasher = hasher;
	}

	public Outcome execute(String rawEmail, String password) {
		boolean hasEmail = rawEmail != null && !rawEmail.isBlank();
		boolean hasPassword = password != null && !password.isBlank();
		if (!hasEmail || !hasPassword) {
			if (hasEmail || hasPassword) {
				log.warn("Admin bootstrap skipped: both APP_BOOTSTRAP_ADMIN_EMAIL and APP_BOOTSTRAP_ADMIN_PASSWORD "
						+ "must be set");
			}
			else {
				log.debug("Admin bootstrap skipped: not configured");
			}
			return Outcome.NOT_CONFIGURED;
		}
		if (users.existsByRole(Role.ADMINISTRADOR)) {
			log.info("Admin bootstrap skipped: an administrator already exists; remove the APP_BOOTSTRAP_ADMIN_* "
					+ "variables");
			return Outcome.ADMIN_EXISTS;
		}
		String email = rawEmail.trim().toLowerCase(Locale.ROOT);
		if (email.length() > MAX_EMAIL_LENGTH || !UNIVERSITY_EMAIL.matcher(email).matches()) {
			log.warn("Admin bootstrap skipped: the email must be an @unmsm.edu.pe address of at most {} characters",
					MAX_EMAIL_LENGTH);
			return Outcome.INVALID_CREDENTIALS;
		}
		if (!PASSWORD_POLICY.matcher(password).matches()
				|| password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
			log.warn("Admin bootstrap skipped: the password must have 8 to 72 characters (at most 72 UTF-8 bytes) "
					+ "with letters and digits");
			return Outcome.INVALID_CREDENTIALS;
		}
		if (users.findByEmail(email).isPresent()) {
			return emailTaken(email);
		}
		try {
			users.register(new User(null, FULL_NAME, email, hasher.hash(password), Role.ADMINISTRADOR, null, null,
					true));
		}
		catch (EmailAlreadyRegisteredException ex) {
			return emailTaken(email);
		}
		log.info("Admin bootstrap: created administrator {}", email);
		return Outcome.CREATED;
	}

	private static Outcome emailTaken(String email) {
		log.warn("Admin bootstrap skipped: {} already belongs to another account, which was not changed",
				email);
		return Outcome.EMAIL_TAKEN;
	}

}
