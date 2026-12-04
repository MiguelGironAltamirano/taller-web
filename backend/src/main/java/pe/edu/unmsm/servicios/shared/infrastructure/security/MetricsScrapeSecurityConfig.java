package pe.edu.unmsm.servicios.shared.infrastructure.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;

/** Optional machine account: limited to a single read-only endpoint on the private network. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.observability.scrape.enabled", havingValue = "true")
class MetricsScrapeSecurityConfig {
	@Bean
	@Order(0)
	SecurityFilterChain metricsScrapeSecurity(HttpSecurity http,
			@Value("${app.observability.scrape.password:}") String password) throws Exception {
		if (password.length() < 32 || password.length() > 72) {
			throw new IllegalStateException("Observability scrape password must contain between 32 and 72 characters");
		}
		var encoder = new BCryptPasswordEncoder();
		var users = new InMemoryUserDetailsManager(User.withUsername("prometheus")
				.password(encoder.encode(password)).roles("METRICS_SCRAPER").build());
		var provider = new DaoAuthenticationProvider(users);
		provider.setPasswordEncoder(encoder);
		return http.securityMatcher("/actuator/prometheus")
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.authenticationProvider(provider)
				.authorizeHttpRequests(auth -> auth
						.requestMatchers(org.springframework.http.HttpMethod.GET, "/actuator/prometheus").hasRole("METRICS_SCRAPER")
						.anyRequest().denyAll())
				.httpBasic(Customizer.withDefaults()).build();
	}
}
