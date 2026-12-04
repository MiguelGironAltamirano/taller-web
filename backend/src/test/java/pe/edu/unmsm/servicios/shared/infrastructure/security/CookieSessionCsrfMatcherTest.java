package pe.edu.unmsm.servicios.shared.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class CookieSessionCsrfMatcherTest {

	private final CookieSessionCsrfMatcher matcher = new CookieSessionCsrfMatcher();

	private MockHttpServletRequest request(String method, String path) {
		var request = new MockHttpServletRequest(method, path);
		request.setServletPath(path);
		return request;
	}

	@Test
	void cookieOperationsNeedAnExplicitHeaderEvenWithoutOriginOrCookie() {
		assertThat(matcher.matches(request("POST", "/api/v1/auth/refresh"))).isTrue();
		assertThat(matcher.matches(request("POST", "/api/v1/auth/logout"))).isTrue();
	}

	@Test
	void aFormCannotReplaceTheRequiredHeaderWithAParameter() {
		var request = request("POST", "/api/v1/auth/refresh");
		request.addHeader("Origin", "https://evil.example");
		request.addParameter("X-Requested-With", "XMLHttpRequest");
		assertThat(matcher.matches(request)).isTrue();
	}

	@Test
	void explicitApiCallsAndSafeReadsDoNotNeedASessionCsrfToken() {
		var request = request("POST", "/api/v1/auth/refresh");
		request.addHeader("X-Requested-With", "XMLHttpRequest");
		assertThat(matcher.matches(request)).isFalse();
		assertThat(matcher.matches(request("GET", "/api/v1/auth/refresh"))).isFalse();
		assertThat(matcher.matches(request("POST", "/api/v1/requests"))).isFalse();
	}
}
