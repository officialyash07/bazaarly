package com.bazaarly.bazaarlybackend.dto.catalog;

import com.bazaarly.bazaarlybackend.entities.Category;

import java.time.Instant;
import java.util.UUID;

public record CategoryResponse(
        UUID id,
        String name,
        String slug,
        String description,
        String imageUrl,
        boolean isActive,
        Instant createdAt
) {
    public static CategoryResponse from(Category category){
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getSlug(),
                category.getDescription(),
                category.getImageUrl(),
                category.isActive(),
                category.getCreatedAt()
        );
    }
}
