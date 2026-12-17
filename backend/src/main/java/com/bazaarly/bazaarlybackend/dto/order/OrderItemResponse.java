package com.bazaarly.bazaarlybackend.dto.order;

import com.bazaarly.bazaarlybackend.entities.OrderItem;

import java.math.BigDecimal;
import java.util.UUID;

public record OrderItemResponse(
        UUID id,
        UUID productId,
        String productTitleSnapshot,
        String productImageSnapshot,
        int quantity,
        BigDecimal unitPriceAtPurchase,
        BigDecimal lineTotal
) {
    public static OrderItemResponse from(OrderItem item) {
        return new OrderItemResponse(
                item.getId(),
                item.getProduct().getId(),
                item.getProductTitleSnapshot(),
                item.getProductImageSnapshot(),
                item.getQuantity(),
                item.getUnitPriceAtPurchase(),
                item.getLineTotal()
        );
    }
}
