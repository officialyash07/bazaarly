package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.coupon.CouponRequest;
import com.bazaarly.bazaarlybackend.dto.coupon.CouponResponse;
import com.bazaarly.bazaarlybackend.services.CouponService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/coupons")
@RequiredArgsConstructor
@Tag(name = "Admin Coupons", description = "Admin promo coupon CRUD and activation controls.")
public class AdminCouponController {

    private final CouponService couponService;

    @GetMapping
    @Operation(summary = "List all coupons")
    public ResponseEntity<PageResponse<CouponResponse>> listCoupons(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                Math.min(Math.max(1, size), 100),
                Sort.by(Sort.Direction.DESC, "createdAt")
        );
        return ResponseEntity.ok(couponService.listCoupons(pageable));
    }

    @GetMapping("/{couponId}")
    @Operation(summary = "Get a coupon by ID")
    public ResponseEntity<CouponResponse> getCoupon(@PathVariable UUID couponId) {
        return ResponseEntity.ok(couponService.getCoupon(couponId));
    }

    @PostMapping
    @Operation(summary = "Create a new promo coupon")
    public ResponseEntity<CouponResponse> createCoupon(@Valid @RequestBody CouponRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(couponService.createCoupon(request));
    }

    @PutMapping("/{couponId}")
    @Operation(summary = "Update an existing promo coupon")
    public ResponseEntity<CouponResponse> updateCoupon(
            @PathVariable UUID couponId,
            @Valid @RequestBody CouponRequest request
    ) {
        return ResponseEntity.ok(couponService.updateCoupon(couponId, request));
    }

    @PatchMapping("/{couponId}/status")
    @Operation(summary = "Activate or deactivate a promo coupon")
    public ResponseEntity<CouponResponse> setCouponStatus(
            @PathVariable UUID couponId,
            @RequestParam boolean active
    ) {
        return ResponseEntity.ok(couponService.setCouponActive(couponId, active));
    }

    @DeleteMapping("/{couponId}")
    @Operation(summary = "Delete a promo coupon")
    public ResponseEntity<Void> deleteCoupon(@PathVariable UUID couponId) {
        couponService.deleteCoupon(couponId);
        return ResponseEntity.noContent().build();
    }
}
