package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.coupon.CouponValidationResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.ValidateCouponRequest;
import com.bazaarly.bazaarlybackend.entities.Coupon;
import com.bazaarly.bazaarlybackend.entities.enums.DiscountType;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.CouponRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CouponServiceTest {

    @Mock
    private CouponRepository couponRepository;

    @InjectMocks
    private CouponService couponService;

    @Test
    void validateCoupon_percentageWithMaxCap() {
        Coupon coupon = Coupon.builder()
                .code("WELCOME10")
                .description("10% off up to 500")
                .discountType(DiscountType.PERCENTAGE)
                .discountValue(new BigDecimal("10.00"))
                .minOrderAmount(new BigDecimal("500.00"))
                .maxDiscountAmount(new BigDecimal("500.00"))
                .usageLimit(100)
                .usedCount(10)
                .validFrom(Instant.now().minus(1, ChronoUnit.DAYS))
                .validUntil(Instant.now().plus(10, ChronoUnit.DAYS))
                .isActive(true)
                .build();
        coupon.setId(UUID.randomUUID());

        when(couponRepository.findByCodeIgnoreCase("welcome10")).thenReturn(Optional.of(coupon));

        CouponValidationResponse res = couponService.validateCoupon(
                new ValidateCouponRequest("welcome10", new BigDecimal("8000.00"))
        );

        assertThat(res.discountAmount()).isEqualByComparingTo("500.00");
        assertThat(res.finalSubtotal()).isEqualByComparingTo("7500.00");
    }

    @Test
    void validateCoupon_expiredThrowsBadRequest() {
        Coupon coupon = Coupon.builder()
                .code("OLD10")
                .discountType(DiscountType.FIXED_AMOUNT)
                .discountValue(new BigDecimal("100.00"))
                .minOrderAmount(BigDecimal.ZERO)
                .validFrom(Instant.now().minus(10, ChronoUnit.DAYS))
                .validUntil(Instant.now().minus(1, ChronoUnit.DAYS))
                .isActive(true)
                .build();

        when(couponRepository.findByCodeIgnoreCase("OLD10")).thenReturn(Optional.of(coupon));

        assertThatThrownBy(() -> couponService.validateCoupon(
                new ValidateCouponRequest("OLD10", new BigDecimal("1000.00"))
        ))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("expired");
    }

    @Test
    void validateCoupon_usageLimitReachedThrowsBadRequest() {
        Coupon coupon = Coupon.builder()
                .code("LIMITED")
                .discountType(DiscountType.FIXED_AMOUNT)
                .discountValue(new BigDecimal("100.00"))
                .minOrderAmount(BigDecimal.ZERO)
                .usageLimit(5)
                .usedCount(5)
                .validFrom(Instant.now().minus(1, ChronoUnit.DAYS))
                .validUntil(Instant.now().plus(5, ChronoUnit.DAYS))
                .isActive(true)
                .build();

        when(couponRepository.findByCodeIgnoreCase("LIMITED")).thenReturn(Optional.of(coupon));

        assertThatThrownBy(() -> couponService.validateCoupon(
                new ValidateCouponRequest("LIMITED", new BigDecimal("1000.00"))
        ))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("usage limit");
    }
}
