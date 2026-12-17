package com.bazaarly.bazaarlybackend.dto.catalog;

import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.ProductImage;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

public record ProductDetailResponse(
        UUID id,
        String sku,
        String title,
        String slug,
        String brand,
        String description,
        BigDecimal price,
        BigDecimal discountedPercentage,
        BigDecimal discountedPrice,
        int stockQuantity,
        int lowStockThreshold,
        String stockStatus,
        String thumbnailUrl,
        List<ProductImageDto> images,
        BigDecimal averageRating,
        int reviewCount,
        boolean isActive,
        ProductSummaryResponse.CategorySummary category,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProductDetailResponse from(Product product){
        List<ProductImageDto> gallery = product.getImages()
                .stream()
                .sorted(Comparator.comparingInt(ProductImage::getDisplayOrder))
                .map(ProductImageDto::from)
                .toList();

        return new ProductDetailResponse(
                product.getId(),
                product.getSku(),
                product.getTitle(),
                product.getSlug(),
                product.getBrand(),
                product.getDescription(),
                product.getPrice(),
                product.getDiscountedPercentage(),
                product.getDiscountedPrice(),
                product.getStockQuantity(),
                product.getLowStockThreshold(),
                ProductSummaryResponse.resolveStockStatus(product),
                product.getThumbnailUrl(),
                gallery,
                product.getAverageRating(),
                product.getReviewCount(),
                product.isActive(),
                new ProductSummaryResponse.CategorySummary(
                        product.getCategory().getId(),
                        product.getCategory().getName(),
                        product.getCategory().getSlug()
                ),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }
}
























