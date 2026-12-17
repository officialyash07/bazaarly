package com.bazaarly.bazaarlybackend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Jwt jwt,
        Cloudinary cloudinary,
        Admin admin,
        Stripe stripe,
        String frontendUrl,
        String countryStateCityApiKey
) {
    public record Jwt(
            String secret,
            long accessExpirationMs,
            long refreshExpirationMs,
            boolean cookieSecure
    ) {}

    public record Cloudinary(
            String cloudName,
            String apiKey,
            String apiSecret
    ) {}

    public record Admin(
            String email,
            String password,
            String fullName
    ) {}

    public record Stripe(
            String secretKey,
            String webhookSecret
    ) {}
}
