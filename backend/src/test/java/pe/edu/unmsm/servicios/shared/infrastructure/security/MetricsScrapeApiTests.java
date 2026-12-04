package pe.edu.unmsm.servicios.shared.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;

import pe.edu.unmsm.servicios.TestcontainersConfiguration;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"app.observability.scrape.enabled=true",
		"app.observability.scrape.password=test-only-scrape-password-0123456789abcdef" })
@Import(TestcontainersConfiguration.class)
@AutoConfigureMetrics
class MetricsScrapeApiTests {
	@Value("${local.server.port}")
	int port;

	private HttpResponse<String> get(String path, String password) throws Exception {
		var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET();
		if (password != null) {
			builder.header("Authorization", "Basic " + Base64.getEncoder().encodeToString(
					("prometheus:" + password).getBytes(StandardCharsets.UTF_8)));
		}
		return HttpClient.newHttpClient().send(builder.build(), HttpResponse.BodyHandlers.ofString());
	}

	@Test
	void machineAccountCannotSubmitChanges() throws Exception {
		var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/actuator/prometheus"))
				.header("Authorization", "Basic " + Base64.getEncoder().encodeToString(
						"prometheus:test-only-scrape-password-0123456789abcdef".getBytes(StandardCharsets.UTF_8)))
				.POST(HttpRequest.BodyPublishers.noBody()).build();
		assertThat(HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(403);
	}

	@Test
	void machineAccountCanOnlyReadPrometheusMetrics() throws Exception {
		String password = "test-only-scrape-password-0123456789abcdef";
		assertThat(get("/actuator/prometheus", null).statusCode()).isEqualTo(401);
		assertThat(get("/actuator/prometheus", "wrong-password").statusCode()).isEqualTo(401);
		var scrape = get("/actuator/prometheus", password);
		assertThat(scrape.statusCode()).isEqualTo(200);
		assertThat(scrape.body()).contains("jvm_memory_used_bytes");
		assertThat(get("/api/v1/admin/users", password).statusCode()).isEqualTo(401);
		assertThat(get("/actuator/metrics", password).statusCode()).isEqualTo(401);
	}
}
