package com.bazaarly.bazaarlybackend.dto.cart;

import com.bazaarly.bazaarlybackend.entities.CartItem;
import com.bazaarly.bazaarlybackend.entities.Product;

import java.math.BigDecimal;
import java.util.UUID;

public record CartItemResponse(
        UUID id,
        UUID productId,
        String sku,
        String title,
        String slug,
        String thumbnailUrl,
        BigDecimal unitPrice,
        BigDecimal discountedPrice,
        int quantity,
        BigDecimal lineTotal,
        int availableStock,
        boolean inStock
) {
    public static CartItemResponse from(CartItem item) {
        Product product = item.getProduct();
        BigDecimal effectivePrice = product.getDiscountedPrice() != null
                ? product.getDiscountedPrice()
                : product.getPrice();
        BigDecimal lineTotal = effectivePrice.multiply(BigDecimal.valueOf(item.getQuantity()));

        return new CartItemResponse(
                item.getId(),
                product.getId(),
                product.getSku(),
                product.getTitle(),
                product.getSlug(),
                product.getThumbnailUrl(),
                product.getPrice(),
                effectivePrice,
                item.getQuantity(),
                lineTotal,
                product.getStockQuantity(),
                product.isActive() && product.getStockQuantity() >= item.getQuantity()
        );
    }
}
