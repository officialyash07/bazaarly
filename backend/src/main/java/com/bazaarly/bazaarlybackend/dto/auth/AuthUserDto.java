package com.bazaarly.bazaarlybackend.dto.auth;

import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.enums.AuthProvider;
import com.bazaarly.bazaarlybackend.entities.enums.UserRole;

import java.util.UUID;

public record AuthUserDto(
        UUID id,
        String fullName,
        String email,
        String phoneNumber,
        String avatarUrl,
        AuthProvider authProvider,
        UserRole role
) {
    public static AuthUserDto from(User user){
        return new AuthUserDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getAvatarUrl(),
                user.getAuthProvider(),
                user.getRole()
        );
    }
}
