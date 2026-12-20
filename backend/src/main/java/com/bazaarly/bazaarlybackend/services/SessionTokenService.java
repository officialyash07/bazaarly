package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.auth.AuthResponse;
import com.bazaarly.bazaarlybackend.dto.auth.AuthUserDto;
import com.bazaarly.bazaarlybackend.entities.RefreshToken;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.repositories.RefreshTokenRepository;
import com.bazaarly.bazaarlybackend.security.CookieUtil;
import com.bazaarly.bazaarlybackend.security.JwtTokenProvider;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class SessionTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final CookieUtil cookieUtil;

    @Transactional
    public AuthResponse issueSessionTokens(
            User user,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        boolean isMobileClient = "mobile".equalsIgnoreCase(httpRequest.getHeader("X-Client-Type"));
        return issueSessionTokens(user, httpRequest, httpResponse, isMobileClient);
    }

    @Transactional
    public AuthResponse issueSessionTokens(
            User user,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse,
            boolean includeRefreshToken
    ) {
        UserPrincipal principal = UserPrincipal.from(user);
        String accessToken = jwtTokenProvider.generateAccessToken(principal);
        String rawRefreshToken = jwtTokenProvider.generateOpaqueRefreshToken();

        RefreshToken refreshTokenEntity = RefreshToken.builder()
                .user(user)
                .tokenHash(jwtTokenProvider.hashToken(rawRefreshToken))
                .deviceInfo(truncateUserAgent(httpRequest.getHeader("User-Agent")))
                .expiresAt(jwtTokenProvider.getRefreshTokenExpiry())
                .revoked(false)
                .build();
        refreshTokenRepository.save(refreshTokenEntity);

        cookieUtil.addRefreshTokenCookie(httpResponse, rawRefreshToken);

        return new AuthResponse(
                accessToken,
                includeRefreshToken ? rawRefreshToken : null,
                "Bearer",
                jwtTokenProvider.getAccessExpirationMs(),
                AuthUserDto.from(user)
        );
    }

    private String truncateUserAgent(String userAgent) {
        if (!StringUtils.hasText(userAgent)) {
            return "Unknown Device";
        }
        return userAgent.length() > 250 ? userAgent.substring(0, 250) : userAgent;
    }
}