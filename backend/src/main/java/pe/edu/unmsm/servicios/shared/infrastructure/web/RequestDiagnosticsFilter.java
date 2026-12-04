package pe.edu.unmsm.servicios.shared.infrastructure.web;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

import io.micrometer.tracing.Tracer;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** Runs inside Spring's HTTP observation and before security, so failures are correlated too. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
class RequestDiagnosticsFilter extends OncePerRequestFilter {

	private static final Logger log = LoggerFactory.getLogger(RequestDiagnosticsFilter.class);
	private final Tracer tracer;

	RequestDiagnosticsFilter(Tracer tracer) {
		this.tracer = tracer;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !request.getRequestURI().startsWith(request.getContextPath() + "/api/");
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		var span = tracer.currentSpan();
		if (span != null) {
			response.setHeader("X-Trace-Id", span.context().traceId());
		}
		long started = System.nanoTime();
		int status = 500;
		try {
			chain.doFilter(request, response);
			status = response.getStatus();
		} finally {
			Object route = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
			// Never log raw URLs, query strings, headers, bodies, identities or credentials.
			log.info("HTTP {} {} status={} durationMs={}", request.getMethod(), route == null ? "UNMATCHED" : route,
					status, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started));
		}
	}
}
