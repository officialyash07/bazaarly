package com.bazaarly.bazaarlybackend.dto.catalog;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.UUID;

public record ProductRequest(

        @NotNull(message = "Category ID is required")
        UUID categoryId,

        @NotBlank(message = "SKU is required")
        @Size(min = 2, max = 64)
        String sku,

        @NotBlank(message = "Product title is required")
        @Size(min = 3, max = 200)
        String title,

        @Size(max = 220)
        String slug,

        @Size(max = 100)
        String brand,

        @NotBlank(message = "Product description is required")
        String description,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.01", message = "Price must be greater than 0")
        BigDecimal price,

        @DecimalMin(value = "0.00", message = "Discount percentage cannot be negative")
        @DecimalMax(value = "95.00", message = "Discount percentage cannot exceed 95%")
        BigDecimal discountedPercentage,

        @NotNull(message = "Stock quantity is required")
        @Min(value = 0, message = "Stock quantity cannot be negative")
        Integer stockQuantity,

        @Min(value = 1, message = "Low stock threshold must be at least 1")
        Integer lowStockThreshold,

        Boolean isActive
) {
}
