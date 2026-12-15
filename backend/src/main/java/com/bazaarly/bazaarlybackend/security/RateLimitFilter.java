package com.bazaarly.bazaarlybackend.security;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.BucketConfiguration;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.distributed.proxy.ProxyManager;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

@Component
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {

    private final ProxyManager<String> proxyManager;

    private static final Supplier<BucketConfiguration> AUTH_BUCKET_CONFIG = () -> BucketConfiguration.builder()
            .addLimit(Bandwidth.builder()
                    .capacity(15)
                    .refillGreedy(15, Duration.ofMinutes(1))
                    .build())
            .build();

    private static final Supplier<BucketConfiguration> GENERAL_BUCKET_CONFIG = () -> BucketConfiguration.builder()
            .addLimit(Bandwidth.builder()
                    .capacity(120)
                    .refillGreedy(120, Duration.ofMinutes(1))
                    .build())
            .build();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        String path = request.getRequestURI();

        if (path.startsWith("/actuator") || path.startsWith("/swagger-ui") || path.startsWith("/v3/api-docs")){
            filterChain.doFilter(request, response);
            return;
        }

        boolean isAuthRoute = path.startsWith("/api/v1/auth/");
        String clientIp = resolveClientIp(request);
        String bucketKey = (isAuthRoute ? "rl:auth:" : "rl:api:") + clientIp;

        Bucket bucket = proxyManager.builder().build(
                bucketKey,
                isAuthRoute ? AUTH_BUCKET_CONFIG : GENERAL_BUCKET_CONFIG
        );

        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);
        response.setHeader("X-Rate-Limit-Remaining", String.valueOf(probe.getRemainingTokens()));

        if(probe.isConsumed()){
            filterChain.doFilter(request, response);
        } else {
            long waitSeconds = Math.max(1L, TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill()));
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.setHeader("Retry-After", String.valueOf(waitSeconds));
            response.getWriter().write(
                    """
                            {
                                "type": "https://bazaarly.com/errors/rate-limit-exceeded",
                                "title": "Too Many Requests",
                                "status": 429,
                                "detail": "Rate limit exceeded, Please try again in %d seconds.",
                                "errorCode": "RATE_LIMIT_EXCEEDED"
                            }
                            """.formatted(waitSeconds)
            );
        }
    }

    private String resolveClientIp(HttpServletRequest request){
        String forwarded = request.getHeader("X-Forwarded-For");

        if(forwarded != null && !forwarded.isBlank()){
            return forwarded.split(",")[0].trim();
        }

        return request.getRemoteAddr();
    }
}




















