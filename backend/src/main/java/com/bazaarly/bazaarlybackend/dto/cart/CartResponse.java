package com.bazaarly.bazaarlybackend.dto.cart;

import java.math.BigDecimal;
import java.util.List;

public record CartResponse(
        List<CartItemResponse> items,
        int totalItems,
        BigDecimal subtotal,
        boolean hasStockIssues
) {
    public static CartResponse from(List<CartItemResponse> items) {
        int totalItems = items.stream().mapToInt(CartItemResponse::quantity).sum();
        BigDecimal subtotal = items.stream()
                .map(CartItemResponse::lineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        boolean hasStockIssues = items.stream().anyMatch(item -> !item.inStock());
        return new CartResponse(items, totalItems, subtotal, hasStockIssues);
    }
}
