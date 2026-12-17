package com.bazaarly.bazaarlybackend.dto.catalog;

import com.bazaarly.bazaarlybackend.entities.ProductImage;

import java.util.UUID;

public record ProductImageDto(
        UUID id,
        String imageUrl,
        int displayOrder,
        boolean isPrimary
) {
    public static ProductImageDto from(ProductImage image){
        return new ProductImageDto(
                image.getId(),
                image.getImageUrl(),
                image.getDisplayOrder(),
                image.isPrimary()
        );
    }
}
