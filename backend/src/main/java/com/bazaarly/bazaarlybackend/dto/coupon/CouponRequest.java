package com.bazaarly.bazaarlybackend.dto.coupon;

import com.bazaarly.bazaarlybackend.entities.enums.DiscountType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public record CouponRequest(
        @NotBlank(message = "Coupon code is required")
        @Size(max = 40, message = "Coupon code must be at most 40 characters")
        String code,

        @Size(max = 255, message = "Description must be at most 255 characters")
        String description,

        @NotNull(message = "Discount type is required")
        DiscountType discountType,

        @NotNull(message = "Discount value is required")
        @DecimalMin(value = "0.01", message = "Discount value must be greater than 0")
        BigDecimal discountValue,

        @DecimalMin(value = "0.00", message = "Minimum order amount cannot be negative")
        BigDecimal minOrderAmount,

        @DecimalMin(value = "0.01", message = "Max discount amount must be greater than 0")
        BigDecimal maxDiscountAmount,

        @Min(value = 1, message = "Usage limit must be at least 1")
        Integer usageLimit,

        @NotNull(message = "Valid from timestamp is required")
        Instant validFrom,

        @NotNull(message = "Valid until timestamp is required")
        Instant validUntil,

        Boolean isActive
) {
}
