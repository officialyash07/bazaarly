package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.review.ReviewRequest;
import com.bazaarly.bazaarlybackend.dto.review.ReviewResponse;
import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.Review;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.OrderRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import com.bazaarly.bazaarlybackend.repositories.ReviewRepository;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> getProductReviews(String slug, Pageable pageable) {
        Product product = productRepository.findBySlugAndIsActiveTrueAndCategoryIsActiveTrue(slug)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));

        Page<ReviewResponse> page = reviewRepository.findByProductIdOrderByCreatedAtDesc(product.getId(), pageable)
                .map(ReviewResponse::from);
        return PageResponse.from(page);
    }

    @Transactional
    public ReviewResponse createReview(UUID userId, UUID productId, ReviewRequest request) {
        Product product = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));
        if (!product.isActive() || !product.getCategory().isActive()) {
            throw ApiException.badRequest("PRODUCT_UNAVAILABLE", "Cannot review an unavailable product.");
        }

        if (reviewRepository.existsByUserIdAndProductId(userId, productId)) {
            throw ApiException.conflict("REVIEW_ALREADY_EXISTS", "You have already reviewed this product.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found."));

        boolean verifiedPurchase = orderRepository.hasUserPurchasedProduct(userId, productId);

        Review review = Review.builder()
                .user(user)
                .product(product)
                .rating(request.rating())
                .title(request.title() != null ? request.title().trim() : null)
                .comment(request.comment() != null ? request.comment().trim() : null)
                .isVerifiedPurchase(verifiedPurchase)
                .build();

        Review saved = reviewRepository.saveAndFlush(review);
        recalculateProductRating(product);

        return ReviewResponse.from(saved);
    }

    @Transactional
    public ReviewResponse updateReview(UUID userId, UUID reviewId, ReviewRequest request) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> ApiException.notFound("REVIEW_NOT_FOUND", "Review not found."));

        if (!review.getUser().getId().equals(userId)) {
            throw ApiException.forbidden("FORBIDDEN", "You can only update your own reviews.");
        }

        review.setRating(request.rating());
        review.setTitle(request.title() != null ? request.title().trim() : null);
        review.setComment(request.comment() != null ? request.comment().trim() : null);

        Review saved = reviewRepository.saveAndFlush(review);
        recalculateProductRating(review.getProduct());

        return ReviewResponse.from(saved);
    }

    @Transactional
    public void deleteReview(UUID userId, UUID reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> ApiException.notFound("REVIEW_NOT_FOUND", "Review not found."));

        if (!review.getUser().getId().equals(userId)) {
            throw ApiException.forbidden("FORBIDDEN", "You can only delete your own reviews.");
        }

        Product product = review.getProduct();
        reviewRepository.delete(review);
        reviewRepository.flush();

        recalculateProductRating(product);
    }

    private void recalculateProductRating(Product product) {
        long count = reviewRepository.countByProductId(product.getId());
        BigDecimal average = BigDecimal.ZERO;
        if (count > 0) {
            Double rawAvg = reviewRepository.calculateAverageRatingByProductId(product.getId());
            if (rawAvg != null) {
                average = BigDecimal.valueOf(rawAvg).setScale(2, RoundingMode.HALF_UP);
            }
        }
        product.setReviewCount((int) count);
        product.setAverageRating(average);
        productRepository.save(product);
    }
}
