package pe.edu.unmsm.servicios.auth.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pe.edu.unmsm.servicios.auth.application.BootstrapAdmin.Outcome;
import pe.edu.unmsm.servicios.auth.domain.RequesterType;
import pe.edu.unmsm.servicios.auth.domain.Role;
import pe.edu.unmsm.servicios.auth.domain.User;

class BootstrapAdminTest {

	private static final String EMAIL = "admin.prod@unmsm.edu.pe";
	private static final String PASSWORD = "Bootstrap2026";

	private InMemoryUserRepository users;
	private BootstrapAdmin bootstrapAdmin;

	@BeforeEach
	void setUp() {
		users = new InMemoryUserRepository();
		bootstrapAdmin = new BootstrapAdmin(users, new FakePasswordHasher());
	}

	@Test
	void createsAnActiveAdministratorWithTheHashedPasswordWhenNoAdministratorExists() {
		Outcome outcome = bootstrapAdmin.execute("  Admin.Prod@UNMSM.edu.pe ", PASSWORD);

		assertThat(outcome).isEqualTo(Outcome.CREATED);
		assertThat(users.users).singleElement().satisfies(admin -> {
			assertThat(admin.email()).isEqualTo(EMAIL);
			assertThat(admin.passwordHash()).isEqualTo("hashed_" + PASSWORD);
			assertThat(admin.role()).isEqualTo(Role.ADMINISTRADOR);
			assertThat(admin.active()).isTrue();
			assertThat(admin.fullName()).isEqualTo("Administrador");
			assertThat(admin.requesterType()).isNull();
			assertThat(admin.areaId()).isNull();
		});
	}

	@Test
	void doesNothingWhenAnAdministratorAlreadyExists() {
		User existing = new User(1L, "Admin Actual", "actual@unmsm.edu.pe", "hashed_x", Role.ADMINISTRADOR, null,
				null, true);
		users.users.add(existing);

		Outcome outcome = bootstrapAdmin.execute(EMAIL, PASSWORD);

		assertThat(outcome).isEqualTo(Outcome.ADMIN_EXISTS);
		assertThat(users.users).containsExactly(existing);
	}

	@Test
	void anInactiveAdministratorStillCountsAsExisting() {
		users.users.add(new User(1L, "Admin Inactivo", "inactivo@unmsm.edu.pe", "hashed_x", Role.ADMINISTRADOR,
				null, null, false));

		assertThat(bootstrapAdmin.execute(EMAIL, PASSWORD)).isEqualTo(Outcome.ADMIN_EXISTS);
		assertThat(users.users).hasSize(1);
	}

	@Test
	void doesNothingWhenTheEmailIsBlank() {
		assertThat(bootstrapAdmin.execute("  ", PASSWORD)).isEqualTo(Outcome.NOT_CONFIGURED);
		assertThat(bootstrapAdmin.execute(null, PASSWORD)).isEqualTo(Outcome.NOT_CONFIGURED);
		assertThat(users.users).isEmpty();
	}

	@Test
	void doesNothingWhenThePasswordIsBlank() {
		assertThat(bootstrapAdmin.execute(EMAIL, "")).isEqualTo(Outcome.NOT_CONFIGURED);
		assertThat(bootstrapAdmin.execute(EMAIL, null)).isEqualTo(Outcome.NOT_CONFIGURED);
		assertThat(users.users).isEmpty();
	}

	@Test
	void doesNotPromoteOrOverwriteANonAdministratorThatOwnsTheEmail() {
		User requester = new User(7L, "Ana Pérez", EMAIL, "hashed_original", Role.SOLICITANTE,
				RequesterType.ESTUDIANTE, null, true);
		users.users.add(requester);

		Outcome outcome = bootstrapAdmin.execute(EMAIL.toUpperCase(), PASSWORD);

		assertThat(outcome).isEqualTo(Outcome.EMAIL_TAKEN);
		assertThat(users.users).containsExactly(requester);
	}

	@Test
	void rejectsAnEmailOutsideTheUniversityDomain() {
		assertThat(bootstrapAdmin.execute("admin@gmail.com", PASSWORD)).isEqualTo(Outcome.INVALID_CREDENTIALS);
		assertThat(users.users).isEmpty();
	}

	@Test
	void rejectsAPasswordThatBreaksThePasswordPolicy() {
		assertThat(bootstrapAdmin.execute(EMAIL, "short1")).isEqualTo(Outcome.INVALID_CREDENTIALS);
		assertThat(bootstrapAdmin.execute(EMAIL, "onlyletters")).isEqualTo(Outcome.INVALID_CREDENTIALS);
		assertThat(bootstrapAdmin.execute(EMAIL, "1234567890")).isEqualTo(Outcome.INVALID_CREDENTIALS);
		assertThat(bootstrapAdmin.execute(EMAIL, "a1".repeat(37))).isEqualTo(Outcome.INVALID_CREDENTIALS);
	}

	@Test
	void rejectsAPasswordLongerThanBcryptAllowsInBytes() {
		// 38 characters but 75 UTF-8 bytes: BCrypt only accepts 72 bytes and would fail at startup.
		assertThat(bootstrapAdmin.execute(EMAIL, "ñ".repeat(37) + "1")).isEqualTo(Outcome.INVALID_CREDENTIALS);
		assertThat(users.users).isEmpty();
	}

	private static class InMemoryUserRepository implements UserRepository {
		final List<User> users = new ArrayList<>();

		@Override
		public Optional<User> findByEmail(String email) {
			return users.stream().filter(u -> u.email().equals(email)).findFirst();
		}

		@Override
		public Optional<User> findById(long id) {
			return users.stream().filter(u -> u.id() != null && u.id() == id).findFirst();
		}

		@Override
		public List<User> findActiveByRoleAndArea(Role role, long areaId) {
			return List.of();
		}

		@Override
		public boolean existsByRole(Role role) {
			return users.stream().anyMatch(u -> u.role() == role);
		}

		@Override
		public User register(User user) {
			users.add(user);
			return user;
		}

		@Override
		public void updatePassword(long id, String newPasswordHash) {
			throw new AssertionError("the bootstrap never changes passwords");
		}
	}

	private static class FakePasswordHasher implements PasswordHasher {
		@Override
		public String hash(String raw) {
			return "hashed_" + raw;
		}

		@Override
		public boolean matches(String raw, String hashed) {
			return ("hashed_" + raw).equals(hashed);
		}
	}

}
