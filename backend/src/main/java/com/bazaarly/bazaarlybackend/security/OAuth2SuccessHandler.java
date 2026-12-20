package com.bazaarly.bazaarlybackend.security;

import com.bazaarly.bazaarlybackend.config.AppProperties;
import com.bazaarly.bazaarlybackend.dto.auth.AuthResponse;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import com.bazaarly.bazaarlybackend.services.SessionTokenService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.Arrays;

@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    public static final String MOBILE_REDIRECT_COOKIE = "bazaarly_oauth_redirect";

    private final SessionTokenService sessionTokenService;
    private final UserRepository userRepository;
    private final AppProperties appProperties;

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException {
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new IllegalStateException("Authenticated OAuth2 user not found in database"));

        String mobileRedirect = extractMobileRedirect(request);
        if (mobileRedirect != null) {
            clearMobileRedirectCookie(response);
            AuthResponse authResponse = sessionTokenService.issueSessionTokens(user, request, response, true);
            String targetUrl = UriComponentsBuilder
                    .fromUriString(mobileRedirect)
                    .fragment("accessToken=" + authResponse.accessToken()
                            + "&refreshToken=" + authResponse.refreshToken())
                    .build()
                    .toUriString();
            clearAuthenticationAttributes(request);
            getRedirectStrategy().sendRedirect(request, response, targetUrl);
            return;
        }

        AuthResponse authResponse = sessionTokenService.issueSessionTokens(user, request, response);

        // Pass accessToken via URL fragment (#) so it is never sent to or logged by HTTP servers/proxies
        String targetUrl = UriComponentsBuilder
                .fromUriString(appProperties.frontendUrl() + "/oauth2/callback")
                .fragment("accessToken=" + authResponse.accessToken())
                .build()
                .toUriString();

        clearAuthenticationAttributes(request);
        getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }

    private String extractMobileRedirect(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        return Arrays.stream(cookies)
                .filter(c -> MOBILE_REDIRECT_COOKIE.equals(c.getName()))
                .map(Cookie::getValue)
                .filter(v -> v != null && (v.startsWith("bazaarly://") || v.startsWith("exp://")))
                .findFirst()
                .orElse(null);
    }

    private void clearMobileRedirectCookie(HttpServletResponse response) {
        Cookie cookie = new Cookie(MOBILE_REDIRECT_COOKIE, "");
        cookie.setPath("/");
        cookie.setHttpOnly(true);
        cookie.setMaxAge(0);
        response.addCookie(cookie);
    }
}