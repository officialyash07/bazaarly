package com.bazaarly.bazaarlybackend.dto.user;

import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.enums.AuthProvider;
import com.bazaarly.bazaarlybackend.entities.enums.Gender;
import com.bazaarly.bazaarlybackend.entities.enums.UserRole;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record UserProfileResponse(
        UUID id,
        String fullName,
        String email,
        String phoneNumber,
        LocalDate dateOfBirth,
        Gender gender,
        String avatarUrl,
        AuthProvider authProvider,
        UserRole role,
        boolean hashPassword,
        Instant createdAt
) {
    public static UserProfileResponse from(User user){
        return new UserProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getDateOfBirth(),
                user.getGender(),
                user.getAvatarUrl(),
                user.getAuthProvider(),
                user.getRole(),
                user.getPasswordHash() != null && !user.getPasswordHash().isBlank(),
                user.getCreatedAt()
        );
    }
}
