package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.cart.CartItemRequest;
import com.bazaarly.bazaarlybackend.dto.cart.CartResponse;
import com.bazaarly.bazaarlybackend.dto.cart.MergeCartRequest;
import com.bazaarly.bazaarlybackend.entities.CartItem;
import com.bazaarly.bazaarlybackend.entities.Category;
import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.CartItemRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CartService cartService;

    private UUID userId;
    private User user;
    private Category activeCategory;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        user = User.builder().email("customer@bazaarly.com").fullName("Customer").build();
        user.setId(userId);
        activeCategory = Category.builder().name("Electronics").slug("electronics").isActive(true).build();
        activeCategory.setId(UUID.randomUUID());
    }

    @Test
    void mergeCart_capsQuantityAtLiveStock() {
        UUID productId = UUID.randomUUID();
        Product product = Product.builder()
                .category(activeCategory)
                .sku("SKU-1")
                .title("Wireless Headphones")
                .slug("wireless-headphones")
                .description("Desc")
                .price(new BigDecimal("2000.00"))
                .discountedPrice(new BigDecimal("1500.00"))
                .stockQuantity(5)
                .isActive(true)
                .build();
        product.setId(productId);

        CartItem existing = CartItem.builder().user(user).product(product).quantity(3).build();
        existing.setId(UUID.randomUUID());

        when(userRepository.getReferenceById(userId)).thenReturn(user);
        when(productRepository.findWithDetailsById(productId)).thenReturn(Optional.of(product));
        when(cartItemRepository.findByUserIdAndProductId(userId, productId)).thenReturn(Optional.of(existing));
        when(cartItemRepository.save(any(CartItem.class))).thenAnswer(inv -> inv.getArgument(0));
        when(cartItemRepository.findByUserIdOrderByCreatedAtAsc(userId)).thenReturn(List.of(existing));

        MergeCartRequest request = new MergeCartRequest(List.of(new CartItemRequest(productId, 4)));
        CartResponse response = cartService.mergeCart(userId, request);

        assertThat(existing.getQuantity()).isEqualTo(5);
        assertThat(response.totalItems()).isEqualTo(5);
        assertThat(response.subtotal()).isEqualByComparingTo("7500.00");
        verify(cartItemRepository).save(existing);
    }

    @Test
    void addItem_throwsWhenExceedingStock() {
        UUID productId = UUID.randomUUID();
        Product product = Product.builder()
                .category(activeCategory)
                .sku("SKU-2")
                .title("Mechanical Keyboard")
                .slug("mechanical-keyboard")
                .description("Desc")
                .price(new BigDecimal("3000.00"))
                .discountedPrice(new BigDecimal("3000.00"))
                .stockQuantity(2)
                .isActive(true)
                .build();
        product.setId(productId);

        when(productRepository.findWithDetailsById(productId)).thenReturn(Optional.of(product));
        when(cartItemRepository.findByUserIdAndProductId(userId, productId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cartService.addItem(userId, new CartItemRequest(productId, 3)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Only 2 unit(s) available");
    }
}
