package com.bazaarly.bazaarlybackend.dto.coupon;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ValidateCouponRequest(

        @NotBlank(message = "Coupon code is required")
        String code,

        @NotNull(message = "Order subtotal is required")
        @DecimalMin(value = "0.01", message = "Order subtotal must be greater than 0")
        BigDecimal orderSubtotal
) {
}
