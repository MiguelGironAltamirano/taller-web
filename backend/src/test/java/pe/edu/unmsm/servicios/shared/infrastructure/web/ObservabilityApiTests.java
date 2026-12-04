package pe.edu.unmsm.servicios.shared.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.micrometer.tracing.test.autoconfigure.AutoConfigureTracing;

import pe.edu.unmsm.servicios.TestcontainersConfiguration;
import pe.edu.unmsm.servicios.testsupport.ApiClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = { "spring.flyway.locations=classpath:db/migration,classpath:db/seed-dev",
				"management.tracing.sampling.probability=1.0" })
@Import(TestcontainersConfiguration.class)
@AutoConfigureMetrics
@AutoConfigureTracing(export = false)
class ObservabilityApiTests {
	@Value("${local.server.port}")
	int port;

	@Test
	void publicApiResponsesCarryATraceId() throws Exception {
		var response = new ApiClient(port).get("/api/v1/system/info", null);
		assertThat(response.statusCode()).isEqualTo(200);
		assertThat(response.headers().firstValue("X-Trace-Id"))
				.hasValueSatisfying(id -> assertThat(id).matches("[0-9a-f]{32}"));
	}

	@Test
	void metricsAreRestrictedToAdministrators() throws Exception {
		ApiClient api = new ApiClient(port);
		assertThat(api.get("/actuator/metrics", null).statusCode()).isEqualTo(401);
		String requester = api.login("estudiante@unmsm.edu.pe");
		assertThat(api.get("/actuator/metrics", requester).statusCode()).isEqualTo(403);
		assertThat(api.get("/actuator/prometheus", requester).statusCode()).isEqualTo(403);
		String admin = api.login("admin@unmsm.edu.pe");
		assertThat(api.get("/actuator/metrics/http.server.requests", admin).statusCode()).isEqualTo(200);
		var scrape = api.get("/actuator/prometheus", admin);
		assertThat(scrape.statusCode()).isEqualTo(200);
		assertThat(scrape.body()).contains("http_server_requests_seconds_count", "jvm_memory_used_bytes");
	}
}
