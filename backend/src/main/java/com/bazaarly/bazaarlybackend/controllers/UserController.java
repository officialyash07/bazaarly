package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.user.ChangePasswordRequest;
import com.bazaarly.bazaarlybackend.dto.user.UpdateProfileRequest;
import com.bazaarly.bazaarlybackend.dto.user.UserProfileResponse;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import com.bazaarly.bazaarlybackend.services.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
@Tag(name = "User Profile", description = "Customer profile, avatar upload, and password management")
public class UserController {

    private final UserService userService;

    @GetMapping
    @Operation(summary = "Get full profile details of the authenticated user")
    public ResponseEntity<UserProfileResponse> getProfile(@AuthenticationPrincipal UserPrincipal principal){
        return ResponseEntity.ok(userService.getProfile(principal.getId()));
    }

    @PutMapping
    @Operation(summary = "Update personal profile details")
    public ResponseEntity<UserProfileResponse> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(userService.updateProfile(principal.getId(), request));
    }

    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload or replace profile avatar image via Cloudinary")
    public ResponseEntity<UserProfileResponse> uploadAvatar(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.ok(userService.updateAvatar(principal.getId(), file));
    }

    @PatchMapping("/password")
    @Operation(summary = "Change password (or set initial password for Google OAuth2 users)")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        userService.changePassword(principal.getId(), request);
        return ResponseEntity.noContent().build();
    }
}
