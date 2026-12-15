package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.auth.AuthResponse;
import com.bazaarly.bazaarlybackend.dto.auth.LoginRequest;
import com.bazaarly.bazaarlybackend.dto.auth.RegisterRequest;
import com.bazaarly.bazaarlybackend.entities.RefreshToken;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.enums.AuthProvider;
import com.bazaarly.bazaarlybackend.entities.enums.UserRole;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.RefreshTokenRepository;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import com.bazaarly.bazaarlybackend.security.CookieUtil;
import com.bazaarly.bazaarlybackend.security.JwtTokenProvider;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final CookieUtil cookieUtil;
    private final SessionTokenService sessionTokenService;

    @Transactional
    public AuthResponse registerAndAutoLogin(
            RegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw ApiException.conflict("EMAIL_ALREADY_REGISTERED", "An account with this email already exists.");
        }

        User user = User.builder()
                .fullName(request.fullName().trim())
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(request.password()))
                .phoneNumber(StringUtils.hasText(request.phoneNumber()) ? request.phoneNumber().trim() : null)
                .authProvider(AuthProvider.LOCAL)
                .role(UserRole.CUSTOMER)
                .isActive(true)
                .build();

        User savedUser = userRepository.save(user);
        return sessionTokenService.issueSessionTokens(savedUser, httpRequest, httpResponse);
    }

    @Transactional
    public AuthResponse login(
            LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        User existing = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> ApiException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password."));

        if (existing.getAuthProvider() == AuthProvider.GOOGLE && !StringUtils.hasText(existing.getPasswordHash())) {
            throw ApiException.badRequest(
                    "OAUTH2_ACCOUNT_ONLY",
                    "This account uses Google Sign-In. Please continue with Google."
            );
        }

        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();

        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.unauthorized("USER_NOT_FOUND", "User account not found."));

        return sessionTokenService.issueSessionTokens(user, httpRequest, httpResponse);
    }

    @Transactional
    public AuthResponse refreshSession(
            String bodyRefreshToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String rawToken = cookieUtil.extractRefreshTokenFromCookie(httpRequest)
                .or(() -> StringUtils.hasText(bodyRefreshToken) ? java.util.Optional.of(bodyRefreshToken.trim()) : java.util.Optional.empty())
                .orElseThrow(() -> ApiException.unauthorized("MISSING_REFRESH_TOKEN", "Refresh token is required."));

        String tokenHash = jwtTokenProvider.hashToken(rawToken);
        RefreshToken storedToken = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> ApiException.unauthorized("INVALID_REFRESH_TOKEN", "Invalid refresh token."));

        User user = storedToken.getUser();

        if (storedToken.isRevoked()) {
            // Token reuse detected — revoke all active sessions for this user immediately
            refreshTokenRepository.revokeAllActiveByUserId(user.getId());
            cookieUtil.clearRefreshTokenCookie(httpResponse);
            throw ApiException.unauthorized("REFRESH_TOKEN_REUSED", "Session invalidated due to token reuse. Please sign in again.");
        }

        if (storedToken.getExpiresAt().isBefore(Instant.now())) {
            storedToken.setRevoked(true);
            refreshTokenRepository.save(storedToken);
            cookieUtil.clearRefreshTokenCookie(httpResponse);
            throw ApiException.unauthorized("REFRESH_TOKEN_EXPIRED", "Refresh token expired. Please sign in again.");
        }

        if (!user.isActive()) {
            throw ApiException.forbidden("ACCOUNT_DISABLED", "Your account has been deactivated.");
        }

        // Rotate: revoke old refresh token and issue a fresh pair
        storedToken.setRevoked(true);
        refreshTokenRepository.save(storedToken);

        return sessionTokenService.issueSessionTokens(user, httpRequest, httpResponse);
    }

    @Transactional
    public void logout(
            String bodyRefreshToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        cookieUtil.extractRefreshTokenFromCookie(httpRequest)
                .or(() -> StringUtils.hasText(bodyRefreshToken) ? java.util.Optional.of(bodyRefreshToken.trim()) : java.util.Optional.empty())
                .ifPresent(rawToken -> {
                    String tokenHash = jwtTokenProvider.hashToken(rawToken);
                    refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
                        token.setRevoked(true);
                        refreshTokenRepository.save(token);
                    });
                });

        cookieUtil.clearRefreshTokenCookie(httpResponse);
    }
}