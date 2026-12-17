package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.CouponRequest;
import com.bazaarly.bazaarlybackend.dto.coupon.CouponResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.CouponValidationResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.ValidateCouponRequest;
import com.bazaarly.bazaarlybackend.entities.Coupon;
import com.bazaarly.bazaarlybackend.entities.enums.DiscountType;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.CouponRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CouponService {

    private final CouponRepository couponRepository;

    public record CouponCalculation(Coupon coupon, BigDecimal discountAmount) {}

    @Transactional(readOnly = true)
    public CouponValidationResponse validateCoupon(ValidateCouponRequest request) {
        CouponCalculation calculation = validateAndCalculate(request.code(), request.orderSubtotal());
        Coupon coupon = calculation.coupon();
        BigDecimal finalSubtotal = request.orderSubtotal()
                .subtract(calculation.discountAmount())
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        return new CouponValidationResponse(
                coupon.getCode(),
                coupon.getDescription(),
                coupon.getDiscountType(),
                coupon.getDiscountValue(),
                calculation.discountAmount(),
                finalSubtotal
        );
    }

    @Transactional(readOnly = true)
    public CouponCalculation validateAndCalculate(String code, BigDecimal orderSubtotal) {
        if (code == null || code.isBlank()) {
            throw ApiException.badRequest("COUPON_CODE_REQUIRED", "Coupon code is required.");
        }

        Coupon coupon = couponRepository.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> ApiException.notFound("COUPON_NOT_FOUND", "Invalid coupon code."));

        Instant now = Instant.now();
        if (!coupon.isActive()) {
            throw ApiException.badRequest("COUPON_INACTIVE", "This coupon is no longer active.");
        }
        if (now.isBefore(coupon.getValidFrom())) {
            throw ApiException.badRequest("COUPON_NOT_YET_VALID", "This coupon is not valid yet.");
        }
        if (now.isAfter(coupon.getValidUntil())) {
            throw ApiException.badRequest("COUPON_EXPIRED", "This coupon has expired.");
        }
        if (coupon.getUsageLimit() != null && coupon.getUsedCount() >= coupon.getUsageLimit()) {
            throw ApiException.badRequest("COUPON_USAGE_LIMIT_REACHED", "This coupon has reached its usage limit.");
        }
        if (orderSubtotal.compareTo(coupon.getMinOrderAmount()) < 0) {
            throw ApiException.badRequest("COUPON_MIN_ORDER_NOT_MET",
                    "Minimum order amount of " + coupon.getMinOrderAmount() + " is required for this coupon.");
        }

        BigDecimal discount;
        if (coupon.getDiscountType() == DiscountType.PERCENTAGE) {
            discount = orderSubtotal
                    .multiply(coupon.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            if (coupon.getMaxDiscountAmount() != null && discount.compareTo(coupon.getMaxDiscountAmount()) > 0) {
                discount = coupon.getMaxDiscountAmount();
            }
        } else {
            discount = coupon.getDiscountValue();
        }

        if (discount.compareTo(orderSubtotal) > 0) {
            discount = orderSubtotal;
        }
        discount = discount.setScale(2, RoundingMode.HALF_UP);

        return new CouponCalculation(coupon, discount);
    }

    @Transactional(readOnly = true)
    public PageResponse<CouponResponse> listCoupons(Pageable pageable) {
        Page<CouponResponse> page = couponRepository.findAll(pageable).map(CouponResponse::from);
        return PageResponse.from(page);
    }

    @Transactional(readOnly = true)
    public CouponResponse getCoupon(UUID couponId) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> ApiException.notFound("COUPON_NOT_FOUND", "Coupon not found."));
        return CouponResponse.from(coupon);
    }

    @Transactional
    public CouponResponse createCoupon(CouponRequest request) {
        String normalizedCode = request.code().trim().toUpperCase();
        if (couponRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw ApiException.conflict("COUPON_CODE_EXISTS", "A coupon with code '" + normalizedCode + "' already exists.");
        }
        validateCouponRequestDatesAndValues(request);

        Coupon coupon = Coupon.builder()
                .code(normalizedCode)
                .description(request.description())
                .discountType(request.discountType())
                .discountValue(request.discountValue())
                .minOrderAmount(request.minOrderAmount() != null ? request.minOrderAmount() : BigDecimal.ZERO)
                .maxDiscountAmount(request.maxDiscountAmount())
                .usageLimit(request.usageLimit())
                .validFrom(request.validFrom())
                .validUntil(request.validUntil())
                .isActive(request.isActive() == null || request.isActive())
                .build();

        return CouponResponse.from(couponRepository.save(coupon));
    }

    @Transactional
    public CouponResponse updateCoupon(UUID couponId, CouponRequest request) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> ApiException.notFound("COUPON_NOT_FOUND", "Coupon not found."));

        String normalizedCode = request.code().trim().toUpperCase();
        if (!coupon.getCode().equalsIgnoreCase(normalizedCode)
                && couponRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw ApiException.conflict("COUPON_CODE_EXISTS", "A coupon with code '" + normalizedCode + "' already exists.");
        }
        validateCouponRequestDatesAndValues(request);

        coupon.setCode(normalizedCode);
        coupon.setDescription(request.description());
        coupon.setDiscountType(request.discountType());
        coupon.setDiscountValue(request.discountValue());
        coupon.setMinOrderAmount(request.minOrderAmount() != null ? request.minOrderAmount() : BigDecimal.ZERO);
        coupon.setMaxDiscountAmount(request.maxDiscountAmount());
        coupon.setUsageLimit(request.usageLimit());
        coupon.setValidFrom(request.validFrom());
        coupon.setValidUntil(request.validUntil());
        if (request.isActive() != null) {
            coupon.setActive(request.isActive());
        }

        return CouponResponse.from(couponRepository.save(coupon));
    }

    @Transactional
    public CouponResponse setCouponActive(UUID couponId, boolean active) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> ApiException.notFound("COUPON_NOT_FOUND", "Coupon not found."));
        coupon.setActive(active);
        return CouponResponse.from(couponRepository.save(coupon));
    }

    @Transactional
    public void deleteCoupon(UUID couponId) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> ApiException.notFound("COUPON_NOT_FOUND", "Coupon not found."));
        couponRepository.delete(coupon);
    }

    private void validateCouponRequestDatesAndValues(CouponRequest request) {
        if (!request.validUntil().isAfter(request.validFrom())) {
            throw ApiException.badRequest("INVALID_COUPON_DATES", "validUntil must be after validFrom.");
        }
        if (request.discountType() == DiscountType.PERCENTAGE
                && request.discountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw ApiException.badRequest("INVALID_DISCOUNT_VALUE", "Percentage discount cannot exceed 100.");
        }
    }
}
