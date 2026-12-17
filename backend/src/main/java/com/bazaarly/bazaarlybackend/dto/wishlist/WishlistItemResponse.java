package com.bazaarly.bazaarlybackend.dto.wishlist;

import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.WishlistItem;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record WishlistItemResponse(
        UUID id,
        UUID productId,
        String sku,
        String title,
        String slug,
        String brand,
        BigDecimal price,
        BigDecimal discountedPercentage,
        BigDecimal discountedPrice,
        String thumbnailUrl,
        boolean inStock,
        boolean isActive,
        Instant addedAt
) {
    public static WishlistItemResponse from(WishlistItem item) {
        Product product = item.getProduct();
        return new WishlistItemResponse(
                item.getId(),
                product.getId(),
                product.getSku(),
                product.getTitle(),
                product.getSlug(),
                product.getBrand(),
                product.getPrice(),
                product.getDiscountedPercentage(),
                product.getDiscountedPrice(),
                product.getThumbnailUrl(),
                product.isActive() && product.getStockQuantity() > 0,
                product.isActive(),
                item.getCreatedAt()
        );
    }
}
