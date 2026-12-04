package pe.edu.unmsm.servicios.shared.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.servlet.HandlerMapping;

import io.micrometer.tracing.Span;
import io.micrometer.tracing.TraceContext;
import io.micrometer.tracing.Tracer;

@ExtendWith(OutputCaptureExtension.class)
class RequestDiagnosticsFilterTest {

	@Test
	void correlatesTheResponseAndLogsOnlyTheRouteTemplate(CapturedOutput output) throws Exception {
		Tracer tracer = mock(Tracer.class);
		Span span = mock(Span.class);
		TraceContext context = mock(TraceContext.class);
		when(tracer.currentSpan()).thenReturn(span);
		when(span.context()).thenReturn(context);
		when(context.traceId()).thenReturn("0123456789abcdef0123456789abcdef");
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/requests/SOL-private");
		request.setQueryString("token=do-not-log");
		request.addHeader("Authorization", "Bearer private-secret");
		MockHttpServletResponse response = new MockHttpServletResponse();

		new RequestDiagnosticsFilter(tracer).doFilter(request, response, (req, res) -> {
			request.setAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE, "/api/v1/requests/{code}");
			response.setStatus(200);
		});

		assertThat(response.getHeader("X-Trace-Id")).isEqualTo("0123456789abcdef0123456789abcdef");
		assertThat(output.getOut()).contains("GET /api/v1/requests/{code}", "status=200", "durationMs=")
				.doesNotContain("SOL-private", "do-not-log", "private-secret");
	}

	@Test
	void recordsUnhandledFailuresWithoutLoggingUnmatchedPaths(CapturedOutput output) throws Exception {
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/private-value");
		try {
			new RequestDiagnosticsFilter(mock(Tracer.class)).doFilter(request, new MockHttpServletResponse(),
					(req, res) -> { throw new jakarta.servlet.ServletException("private exception detail"); });
		} catch (jakarta.servlet.ServletException expected) {
			assertThat(expected.getMessage()).isEqualTo("private exception detail");
		}
		assertThat(output.getOut()).contains("GET UNMATCHED", "status=500")
				.doesNotContain("private-value", "private exception detail");
	}
}
