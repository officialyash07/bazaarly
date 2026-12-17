package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.order.OrderResponse;
import com.bazaarly.bazaarlybackend.dto.order.PlaceOrderRequest;
import com.bazaarly.bazaarlybackend.dto.order.UpdateOrderStatusRequest;
import com.bazaarly.bazaarlybackend.entities.*;
import com.bazaarly.bazaarlybackend.entities.enums.AddressType;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentMethod;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentStatus;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.*;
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
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private UserAddressRepository userAddressRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private CouponRepository couponRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private CouponService couponService;
    @Mock
    private PaymentService paymentService;

    @InjectMocks
    private OrderService orderService;

    private UUID userId;
    private UUID addressId;
    private UUID productId;
    private User user;
    private UserAddress address;
    private Product product;
    private CartItem cartItem;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        addressId = UUID.randomUUID();
        productId = UUID.randomUUID();

        user = User.builder().email("demo@bazaarly.com").fullName("Demo User").build();
        user.setId(userId);

        address = UserAddress.builder()
                .user(user)
                .recipientName("Demo User")
                .phoneNumber("9999999999")
                .addressLine1("123 MG Road")
                .city("Indore")
                .state("MP")
                .pincode("452001")
                .country("India")
                .addressType(AddressType.HOME)
                .isDefault(true)
                .build();
        address.setId(addressId);

        Category category = Category.builder().name("Electronics").slug("electronics").isActive(true).build();
        category.setId(UUID.randomUUID());

        product = Product.builder()
                .category(category)
                .sku("SKU-100")
                .title("Smart Watch")
                .slug("smart-watch")
                .description("Desc")
                .price(new BigDecimal("2500.00"))
                .discountedPrice(new BigDecimal("2000.00"))
                .stockQuantity(10)
                .isActive(true)
                .build();
        product.setId(productId);

        cartItem = CartItem.builder().user(user).product(product).quantity(2).build();
        cartItem.setId(UUID.randomUUID());
    }

    @Test
    void placeOrder_codSuccess_decrementsStockAndClearsCart() {
        when(cartItemRepository.findByUserIdOrderByCreatedAtAsc(userId)).thenReturn(List.of(cartItem));
        when(userAddressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
        when(userRepository.getReferenceById(userId)).thenReturn(user);
        when(productRepository.decrementStockIfAvailable(productId, 2)).thenReturn(1);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(UUID.randomUUID());
            return o;
        });

        OrderResponse response = orderService.placeOrder(
                userId,
                new PlaceOrderRequest(addressId, PaymentMethod.COD, null)
        );

        assertThat(response.orderStatus()).isEqualTo(OrderStatus.CONFIRMED);
        assertThat(response.paymentStatus()).isEqualTo(PaymentStatus.PENDING);
        assertThat(response.totalAmount()).isEqualByComparingTo("4000.00");
        assertThat(response.shippingAddressSnapshot()).containsEntry("city", "Indore");
        verify(productRepository).decrementStockIfAvailable(productId, 2);
        verify(cartItemRepository).deleteByUserId(userId);
    }

    @Test
    void placeOrder_insufficientStock_throwsConflict() {
        when(cartItemRepository.findByUserIdOrderByCreatedAtAsc(userId)).thenReturn(List.of(cartItem));
        when(userAddressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
        when(userRepository.getReferenceById(userId)).thenReturn(user);
        when(productRepository.decrementStockIfAvailable(productId, 2)).thenReturn(0);

        assertThatThrownBy(() -> orderService.placeOrder(
                userId,
                new PlaceOrderRequest(addressId, PaymentMethod.COD, null)
        ))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Insufficient stock");

        verify(orderRepository, never()).save(any());
        verify(cartItemRepository, never()).deleteByUserId(any());
    }

    @Test
    void cancelOrder_restoresStock() {
        Order order = Order.builder()
                .orderNumber("BZ-2026-TEST1234")
                .user(user)
                .paymentMethod(PaymentMethod.COD)
                .paymentStatus(PaymentStatus.PENDING)
                .orderStatus(OrderStatus.CONFIRMED)
                .subtotalAmount(new BigDecimal("4000.00"))
                .totalAmount(new BigDecimal("4000.00"))
                .build();
        order.setId(UUID.randomUUID());
        order.addItem(OrderItem.builder()
                .product(product)
                .productTitleSnapshot(product.getTitle())
                .quantity(2)
                .unitPriceAtPurchase(new BigDecimal("2000.00"))
                .lineTotal(new BigDecimal("4000.00"))
                .build());

        when(orderRepository.findWithItemsByOrderNumberAndUserId("BZ-2026-TEST1234", userId))
                .thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse response = orderService.cancelOrder(userId, "BZ-2026-TEST1234", "Changed my mind");

        assertThat(response.orderStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(response.cancellationReason()).isEqualTo("Changed my mind");
        verify(productRepository).restoreStock(productId, 2);
    }

    @Test
    void updateOrderStatus_invalidTransitionThrowsBadRequest() {
        Order order = Order.builder()
                .orderNumber("BZ-2026-DELIV")
                .user(user)
                .paymentMethod(PaymentMethod.COD)
                .paymentStatus(PaymentStatus.PAID)
                .orderStatus(OrderStatus.DELIVERED)
                .subtotalAmount(new BigDecimal("1000.00"))
                .totalAmount(new BigDecimal("1000.00"))
                .build();

        when(orderRepository.findWithItemsByOrderNumber("BZ-2026-DELIV")).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.updateOrderStatus(
                "BZ-2026-DELIV",
                new UpdateOrderStatusRequest(OrderStatus.CANCELLED, "Too late")
        ))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Cannot transition order");
    }
}
