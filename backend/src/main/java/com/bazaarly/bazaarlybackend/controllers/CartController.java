package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.cart.CartItemRequest;
import com.bazaarly.bazaarlybackend.dto.cart.CartResponse;
import com.bazaarly.bazaarlybackend.dto.cart.MergeCartRequest;
import com.bazaarly.bazaarlybackend.dto.cart.UpdateCartItemRequest;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import com.bazaarly.bazaarlybackend.services.CartService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/cart")
@RequiredArgsConstructor
@Tag(name = "Shopping Cart", description = "Authenticated user shopping cart and guest-to-user cart merge.")
public class CartController {

    private final CartService cartService;

    @GetMapping
    @Operation(summary = "Get current user's shopping cart")
    public ResponseEntity<CartResponse> getCart(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(cartService.getCart(principal.getId()));
    }

    @PostMapping("/items")
    @Operation(summary = "Add a product to the shopping cart (or increment quantity)")
    public ResponseEntity<CartResponse> addItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CartItemRequest request
    ) {
        return ResponseEntity.ok(cartService.addItem(principal.getId(), request));
    }

    @PutMapping("/items/{productId}")
    @Operation(summary = "Update the quantity of a product in the shopping cart")
    public ResponseEntity<CartResponse> updateItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID productId,
            @Valid @RequestBody UpdateCartItemRequest request
    ) {
        return ResponseEntity.ok(cartService.updateItemQuantity(principal.getId(), productId, request));
    }

    @DeleteMapping("/items/{productId}")
    @Operation(summary = "Remove a product from the shopping cart")
    public ResponseEntity<Void> removeItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID productId
    ) {
        cartService.removeItem(principal.getId(), productId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    @Operation(summary = "Clear all items from the shopping cart")
    public ResponseEntity<Void> clearCart(@AuthenticationPrincipal UserPrincipal principal) {
        cartService.clearCart(principal.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/merge")
    @Operation(summary = "Atomically merge guest cart items into the authenticated user's cart")
    public ResponseEntity<CartResponse> mergeCart(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MergeCartRequest request
    ) {
        return ResponseEntity.ok(cartService.mergeCart(principal.getId(), request));
    }
}
