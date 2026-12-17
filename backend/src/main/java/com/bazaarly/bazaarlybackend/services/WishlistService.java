package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.cart.CartItemRequest;
import com.bazaarly.bazaarlybackend.dto.cart.CartResponse;
import com.bazaarly.bazaarlybackend.dto.wishlist.MergeWishlistRequest;
import com.bazaarly.bazaarlybackend.dto.wishlist.WishlistItemResponse;
import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.WishlistItem;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import com.bazaarly.bazaarlybackend.repositories.WishlistItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WishlistService {

    private final WishlistItemRepository wishlistItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final CartService cartService;

    @Transactional(readOnly = true)
    public List<WishlistItemResponse> getWishlist(UUID userId) {
        return wishlistItemRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(WishlistItemResponse::from)
                .toList();
    }

    @Transactional
    public WishlistItemResponse addToWishlist(UUID userId, UUID productId) {
        Optional<WishlistItem> existing = wishlistItemRepository.findByUserIdAndProductId(userId, productId);
        if (existing.isPresent()) {
            return WishlistItemResponse.from(existing.get());
        }

        Product product = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));
        if (!product.isActive() || !product.getCategory().isActive()) {
            throw ApiException.badRequest("PRODUCT_UNAVAILABLE", "This product is currently unavailable.");
        }

        User userRef = userRepository.getReferenceById(userId);
        WishlistItem saved = wishlistItemRepository.save(WishlistItem.builder()
                .user(userRef)
                .product(product)
                .build());
        return WishlistItemResponse.from(saved);
    }

    @Transactional
    public void removeFromWishlist(UUID userId, UUID productId) {
        WishlistItem item = wishlistItemRepository.findByUserIdAndProductId(userId, productId)
                .orElseThrow(() -> ApiException.notFound("WISHLIST_ITEM_NOT_FOUND", "Product is not in your wishlist."));
        wishlistItemRepository.delete(item);
    }

    @Transactional
    public List<WishlistItemResponse> mergeWishlist(UUID userId, MergeWishlistRequest request) {
        User userRef = userRepository.getReferenceById(userId);

        for (UUID productId : request.productIds()) {
            if (productId == null || wishlistItemRepository.existsByUserIdAndProductId(userId, productId)) {
                continue;
            }
            Optional<Product> productOpt = productRepository.findWithDetailsById(productId);
            if (productOpt.isEmpty()) {
                continue;
            }
            Product product = productOpt.get();
            if (!product.isActive() || !product.getCategory().isActive()) {
                continue;
            }
            wishlistItemRepository.save(WishlistItem.builder()
                    .user(userRef)
                    .product(product)
                    .build());
        }

        return getWishlist(userId);
    }

    @Transactional
    public CartResponse moveToCart(UUID userId, UUID productId) {
        WishlistItem wishlistItem = wishlistItemRepository.findByUserIdAndProductId(userId, productId)
                .orElseThrow(() -> ApiException.notFound("WISHLIST_ITEM_NOT_FOUND", "Product is not in your wishlist."));

        CartResponse updatedCart = cartService.addItem(userId, new CartItemRequest(productId, 1));
        wishlistItemRepository.delete(wishlistItem);
        return updatedCart;
    }
}
