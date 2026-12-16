package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.user.AddressRequest;
import com.bazaarly.bazaarlybackend.dto.user.AddressResponse;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import com.bazaarly.bazaarlybackend.services.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users/me/addresses")
@RequiredArgsConstructor
@Tag(name = "User Addresses", description = "Saved shipping address book management.")
public class UserAddressController {

    private final UserService userService;

    @GetMapping
    @Operation(summary = "List all saved shipping addresses (default address first)")
    public ResponseEntity<List<AddressResponse>> listAddresses(@AuthenticationPrincipal UserPrincipal principal){
        return ResponseEntity.ok(userService.listAddresses(principal.getId()));
    }

    @PostMapping
    @Operation(summary = "Add a new shipping address")
    public ResponseEntity<AddressResponse> createAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AddressRequest request
            ){
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(userService.createAddress(principal.getId(), request));
    }

    @PutMapping("/{addressId}")
    @Operation(summary = "Update an existing shipping address")
    public ResponseEntity<AddressResponse> updateAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID addressId,
            @Valid @RequestBody AddressRequest request
            ){
        return ResponseEntity.ok(userService.updateAddress(principal.getId(), addressId, request));
    }

    @PatchMapping("/{addressId}/default")
    @Operation(summary = "Set a shipping address as the default checkout address")
    public ResponseEntity<AddressResponse> setDefaultAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID addressId
    ){
        return ResponseEntity.ok(userService.setDefaultAddress(principal.getId(), addressId));
    }

    @DeleteMapping("/{addressId}")
    @Operation(summary = "Delete a saved shipping address")
    public ResponseEntity<Void> deleteAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID addressId
    ){
        userService.deleteAddress(principal.getId(), addressId);
        return ResponseEntity.noContent().build();
    }
}























