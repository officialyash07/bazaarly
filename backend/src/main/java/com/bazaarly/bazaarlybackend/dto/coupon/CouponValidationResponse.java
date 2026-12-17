package com.bazaarly.bazaarlybackend.dto.coupon;

import com.bazaarly.bazaarlybackend.entities.enums.DiscountType;

import java.math.BigDecimal;

public record CouponValidationResponse(

        String code,
        String description,
        DiscountType discountType,
        BigDecimal discountValue,
        BigDecimal discountAmount,
        BigDecimal finalSubtotal
) {
}
