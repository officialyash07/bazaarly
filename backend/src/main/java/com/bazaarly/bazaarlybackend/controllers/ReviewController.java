package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.review.ReviewRequest;
import com.bazaarly.bazaarlybackend.dto.review.ReviewResponse;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import com.bazaarly.bazaarlybackend.services.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Product Reviews", description = "Public product reviews and authenticated review management.")
public class ReviewController {

    private final ReviewService reviewService;

    @GetMapping("/products/{slug}/reviews")
    @Operation(summary = "List paginated reviews for a product by slug")
    public ResponseEntity<PageResponse<ReviewResponse>> getProductReviews(
            @PathVariable String slug,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50));
        return ResponseEntity.ok(reviewService.getProductReviews(slug, pageable));
    }

    @PostMapping("/products/{productId}/reviews")
    @Operation(summary = "Create a review for a product")
    public ResponseEntity<ReviewResponse> createReview(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID productId,
            @Valid @RequestBody ReviewRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reviewService.createReview(principal.getId(), productId, request));
    }

    @PutMapping("/reviews/{reviewId}")
    @Operation(summary = "Update an existing review (owner only)")
    public ResponseEntity<ReviewResponse> updateReview(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID reviewId,
            @Valid @RequestBody ReviewRequest request
    ) {
        return ResponseEntity.ok(reviewService.updateReview(principal.getId(), reviewId, request));
    }

    @DeleteMapping("/reviews/{reviewId}")
    @Operation(summary = "Delete a review (owner only)")
    public ResponseEntity<Void> deleteReview(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID reviewId
    ) {
        reviewService.deleteReview(principal.getId(), reviewId);
        return ResponseEntity.noContent().build();
    }
}
