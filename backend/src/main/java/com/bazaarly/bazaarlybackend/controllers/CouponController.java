package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.coupon.CouponResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.CouponValidationResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.ValidateCouponRequest;
import com.bazaarly.bazaarlybackend.entities.Coupon;
import com.bazaarly.bazaarlybackend.repositories.CouponRepository;
import com.bazaarly.bazaarlybackend.services.CouponService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@RestController
@RequestMapping("/api/v1/coupons")
@RequiredArgsConstructor
@Tag(name = "Coupons", description = "Promo coupon validation and discount calculation.")
public class CouponController {

    private final CouponService couponService;
    private final CouponRepository couponRepository;

    @GetMapping("/active")
    @Operation(summary = "Get up to 2 random active promo coupons")
    public ResponseEntity<List<CouponResponse>> getActiveCoupons() {
        List<Coupon> active = new ArrayList<>(couponRepository.findActiveAvailableCoupons(Instant.now()));
        Collections.shuffle(active);
        List<CouponResponse> result = active.stream()
                .limit(2)
                .map(c -> new CouponResponse(
                        c.getId(),
                        c.getCode(),
                        c.getDescription(),
                        c.getDiscountType(),
                        c.getDiscountValue(),
                        c.getMinOrderAmount(),
                        c.getMaxDiscountAmount(),
                        c.getUsageLimit(),
                        c.getUsedCount(),
                        c.getValidFrom(),
                        c.getValidUntil(),
                        c.isActive(),
                        c.getCreatedAt(),
                        c.getUpdatedAt()
                ))
                .toList();
        return ResponseEntity.ok(result);
    }

    @PostMapping("/validate")
    @Operation(summary = "Validate a coupon code against an order subtotal")
    public ResponseEntity<CouponValidationResponse> validateCoupon(@Valid @RequestBody ValidateCouponRequest request) {
        return ResponseEntity.ok(couponService.validateCoupon(request));
    }
}
