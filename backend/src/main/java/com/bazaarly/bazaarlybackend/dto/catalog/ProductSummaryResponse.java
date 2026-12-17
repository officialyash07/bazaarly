package com.bazaarly.bazaarlybackend.dto.catalog;

import com.bazaarly.bazaarlybackend.entities.Product;

import java.math.BigDecimal;
import java.util.UUID;

public record ProductSummaryResponse(
        UUID id,
        String sku,
        String title,
        String slug,
        String brand,
        BigDecimal price,
        BigDecimal discountedPercentage,
        BigDecimal discountedPrice,
        int stockQuantity,
        String stockStatus,
        String thumbnailUrl,
        BigDecimal averageRating,
        int reviewCount,
        boolean isActive,
        CategorySummary category
) {
    public record CategorySummary(UUID id, String name, String slug){}

    public static ProductSummaryResponse from(Product product){
        return new ProductSummaryResponse(
                product.getId(),
                product.getSku(),
                product.getTitle(),
                product.getSlug(),
                product.getBrand(),
                product.getPrice(),
                product.getDiscountedPercentage(),
                product.getDiscountedPrice(),
                product.getStockQuantity(),
                resolveStockStatus(product),
                product.getThumbnailUrl(),
                product.getAverageRating(),
                product.getReviewCount(),
                product.isActive(),
                new CategorySummary(
                        product.getCategory().getId(),
                        product.getCategory().getName(),
                        product.getCategory().getSlug()
                )
        );
    }

    public static String resolveStockStatus(Product product) {
        if (product.getStockQuantity() <= 0) {
            return "OUT_OF_STOCK";
        }

        if (product.getStockQuantity() <= product.getLowStockThreshold()){
            return "LOW_STOCK";
        }

        return "IN_STOCK";
    }
}

















