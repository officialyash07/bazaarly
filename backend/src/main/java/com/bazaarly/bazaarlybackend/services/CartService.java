package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.cart.CartItemRequest;
import com.bazaarly.bazaarlybackend.dto.cart.CartItemResponse;
import com.bazaarly.bazaarlybackend.dto.cart.CartResponse;
import com.bazaarly.bazaarlybackend.dto.cart.MergeCartRequest;
import com.bazaarly.bazaarlybackend.dto.cart.UpdateCartItemRequest;
import com.bazaarly.bazaarlybackend.entities.CartItem;
import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.CartItemRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CartService {

    public static final int MAX_CART_ITEM_QUANTITY = 50;

    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public CartResponse getCart(UUID userId) {
        List<CartItemResponse> items = cartItemRepository.findByUserIdOrderByCreatedAtAsc(userId)
                .stream()
                .map(CartItemResponse::from)
                .toList();
        return CartResponse.from(items);
    }

    @Transactional
    public CartResponse addItem(UUID userId, CartItemRequest request) {
        Product product = findActiveProduct(request.productId());

        Optional<CartItem> existingOpt = cartItemRepository.findByUserIdAndProductId(userId, product.getId());
        int currentQty = existingOpt.map(CartItem::getQuantity).orElse(0);
        int targetQty = currentQty + request.quantity();

        validateQuantityAgainstStock(product, targetQty);

        CartItem item = existingOpt.orElseGet(() -> {
            User userRef = userRepository.getReferenceById(userId);
            return CartItem.builder()
                    .user(userRef)
                    .product(product)
                    .quantity(0)
                    .build();
        });
        item.setQuantity(targetQty);
        cartItemRepository.save(item);

        return getCart(userId);
    }

    @Transactional
    public CartResponse updateItemQuantity(UUID userId, UUID productId, UpdateCartItemRequest request) {
        CartItem item = cartItemRepository.findByUserIdAndProductId(userId, productId)
                .orElseThrow(() -> ApiException.notFound("CART_ITEM_NOT_FOUND", "Product is not in your cart."));

        Product product = findActiveProduct(productId);
        validateQuantityAgainstStock(product, request.quantity());

        item.setQuantity(request.quantity());
        cartItemRepository.save(item);

        return getCart(userId);
    }

    @Transactional
    public void removeItem(UUID userId, UUID productId) {
        CartItem item = cartItemRepository.findByUserIdAndProductId(userId, productId)
                .orElseThrow(() -> ApiException.notFound("CART_ITEM_NOT_FOUND", "Product is not in your cart."));
        cartItemRepository.delete(item);
    }

    @Transactional
    public void clearCart(UUID userId) {
        cartItemRepository.deleteByUserId(userId);
    }

    @Transactional
    public CartResponse mergeCart(UUID userId, MergeCartRequest request) {
        User userRef = userRepository.getReferenceById(userId);

        for (CartItemRequest incoming : request.items()) {
            Optional<Product> productOpt = productRepository.findWithDetailsById(incoming.productId());
            if (productOpt.isEmpty()) {
                continue;
            }
            Product product = productOpt.get();
            if (!product.isActive() || !product.getCategory().isActive() || product.getStockQuantity() <= 0) {
                continue;
            }

            int maxAllowed = Math.min(product.getStockQuantity(), MAX_CART_ITEM_QUANTITY);
            Optional<CartItem> existingOpt = cartItemRepository.findByUserIdAndProductId(userId, product.getId());
            int existingQty = existingOpt.map(CartItem::getQuantity).orElse(0);
            int mergedQty = Math.min(existingQty + incoming.quantity(), maxAllowed);

            if (mergedQty < 1) {
                continue;
            }

            CartItem item = existingOpt.orElseGet(() -> CartItem.builder()
                    .user(userRef)
                    .product(product)
                    .quantity(0)
                    .build());
            item.setQuantity(mergedQty);
            cartItemRepository.save(item);
        }

        return getCart(userId);
    }

    private Product findActiveProduct(UUID productId) {
        Product product = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));
        if (!product.isActive() || !product.getCategory().isActive()) {
            throw ApiException.badRequest("PRODUCT_UNAVAILABLE", "This product is currently unavailable.");
        }
        return product;
    }

    private void validateQuantityAgainstStock(Product product, int quantity) {
        if (quantity > MAX_CART_ITEM_QUANTITY) {
            throw ApiException.badRequest("CART_QUANTITY_LIMIT",
                    "Maximum quantity per item is " + MAX_CART_ITEM_QUANTITY + ".");
        }
        if (product.getStockQuantity() <= 0) {
            throw ApiException.badRequest("OUT_OF_STOCK",
                    "Product '" + product.getTitle() + "' is currently out of stock.");
        }
        if (quantity > product.getStockQuantity()) {
            throw ApiException.badRequest("INSUFFICIENT_STOCK",
                    "Only " + product.getStockQuantity() + " unit(s) available for '" + product.getTitle() + "'.");
        }
    }
}
