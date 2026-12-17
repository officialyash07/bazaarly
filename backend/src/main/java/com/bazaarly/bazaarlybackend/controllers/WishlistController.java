package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.cart.CartResponse;
import com.bazaarly.bazaarlybackend.dto.wishlist.MergeWishlistRequest;
import com.bazaarly.bazaarlybackend.dto.wishlist.WishlistItemResponse;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import com.bazaarly.bazaarlybackend.services.WishlistService;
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
@RequestMapping("/api/v1/wishlist")
@RequiredArgsConstructor
@Tag(name = "Wishlist", description = "Authenticated user wishlist management and move-to-cart actions.")
public class WishlistController {

    private final WishlistService wishlistService;

    @GetMapping
    @Operation(summary = "List all items in the current user's wishlist")
    public ResponseEntity<List<WishlistItemResponse>> getWishlist(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(wishlistService.getWishlist(principal.getId()));
    }

    @PostMapping("/{productId}")
    @Operation(summary = "Add a product to the wishlist (idempotent)")
    public ResponseEntity<WishlistItemResponse> addToWishlist(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID productId
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(wishlistService.addToWishlist(principal.getId(), productId));
    }

    @DeleteMapping("/{productId}")
    @Operation(summary = "Remove a product from the wishlist")
    public ResponseEntity<Void> removeFromWishlist(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID productId
    ) {
        wishlistService.removeFromWishlist(principal.getId(), productId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/merge")
    @Operation(summary = "Merge guest wishlist product IDs into the authenticated user's wishlist")
    public ResponseEntity<List<WishlistItemResponse>> mergeWishlist(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MergeWishlistRequest request
    ) {
        return ResponseEntity.ok(wishlistService.mergeWishlist(principal.getId(), request));
    }

    @PostMapping("/{productId}/move-to-cart")
    @Operation(summary = "Move a product from the wishlist to the shopping cart")
    public ResponseEntity<CartResponse> moveToCart(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID productId
    ) {
        return ResponseEntity.ok(wishlistService.moveToCart(principal.getId(), productId));
    }
}
