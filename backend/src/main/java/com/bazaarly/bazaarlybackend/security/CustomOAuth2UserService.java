package com.bazaarly.bazaarlybackend.security;

import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.enums.AuthProvider;
import com.bazaarly.bazaarlybackend.entities.enums.UserRole;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);

        String email = oAuth2User.getAttribute("email");
        String name = oAuth2User.getAttribute("name");
        String picture = oAuth2User.getAttribute("picture");
        String sub = oAuth2User.getAttribute("sub");

        if(!StringUtils.hasText(email)){
            throw new OAuth2AuthenticationException(
                    new OAuth2Error("missing_email"),
                    "Email not provided by Google OAuth2 provider."
            );
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .map(existing -> linkGoogleAccount(existing, sub, picture))
                .orElseGet(() -> createGoogleUser(normalizedEmail, name, sub, picture));

        if(!user.isActive()){
            throw new OAuth2AuthenticationException(
                    new OAuth2Error("account_disabled"),
                    "Your Bazaarly account is deactivated."
            );
        }

        return UserPrincipal.from(user, oAuth2User.getAttributes());
    }

    private User linkGoogleAccount(User existing, String providerId, String picture){
        if (!StringUtils.hasText(existing.getProviderId())){
            existing.setProviderId(providerId);
        }

        if (!StringUtils.hasText(existing.getAvatarUrl()) && StringUtils.hasText(picture)){
            existing.setAvatarUrl(picture);
        }

        return userRepository.save(existing);
    }

    private User createGoogleUser(String email, String name, String providerId, String picture){
        User newUser = User.builder()
                .fullName(StringUtils.hasText(name) ? name.trim() : email.split("@")[0])
                .email(email)
                .authProvider(AuthProvider.GOOGLE)
                .providerId(providerId)
                .avatarUrl(picture)
                .role(UserRole.CUSTOMER)
                .isActive(true)
                .build();

        return userRepository.save(newUser);
    }
}























