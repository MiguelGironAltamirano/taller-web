package pe.edu.unmsm.servicios.shared.infrastructure.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * Cookie-authenticated operations require an explicit AJAX header. HTML forms cannot
 * send it, and cross-origin scripts must pass the explicitly configured CORS policy.
 * Other mutations require a bearer token or an application/json request body.
 */
final class CookieSessionCsrfMatcher implements RequestMatcher {

	@Override
	public boolean matches(HttpServletRequest request) {
		String path = request.getServletPath();
		boolean cookieOperation = "/api/v1/auth/refresh".equals(path) || "/api/v1/auth/logout".equals(path);
		return "POST".equals(request.getMethod()) && cookieOperation
				&& !"XMLHttpRequest".equals(request.getHeader("X-Requested-With"));
	}
}
