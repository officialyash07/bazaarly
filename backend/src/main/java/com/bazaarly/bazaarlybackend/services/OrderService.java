package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.order.OrderResponse;
import com.bazaarly.bazaarlybackend.dto.order.OrderSummaryResponse;
import com.bazaarly.bazaarlybackend.dto.order.PlaceOrderRequest;
import com.bazaarly.bazaarlybackend.dto.order.UpdateOrderStatusRequest;
import com.bazaarly.bazaarlybackend.entities.*;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentMethod;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentStatus;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Year;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrderService {

    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED_TRANSITIONS = createAllowedTransitions();

    private static Map<OrderStatus, Set<OrderStatus>> createAllowedTransitions() {
        Map<OrderStatus, Set<OrderStatus>> map = new EnumMap<>(OrderStatus.class);
        map.put(OrderStatus.PENDING_PAYMENT, Set.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED));
        map.put(OrderStatus.CONFIRMED, Set.of(OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.CANCELLED));
        map.put(OrderStatus.PROCESSING, Set.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED));
        map.put(OrderStatus.SHIPPED, Set.of(OrderStatus.DELIVERED));
        map.put(OrderStatus.DELIVERED, Set.of());
        map.put(OrderStatus.CANCELLED, Set.of());
        return map;
    }

    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;
    private final UserAddressRepository userAddressRepository;
    private final ProductRepository productRepository;
    private final CouponRepository couponRepository;
    private final UserRepository userRepository;
    private final CouponService couponService;
    private final PaymentService paymentService;

    @Transactional
    public OrderResponse placeOrder(UUID userId, PlaceOrderRequest request) {
        List<CartItem> cartItems = cartItemRepository.findByUserIdOrderByCreatedAtAsc(userId);
        if (cartItems.isEmpty()) {
            throw ApiException.badRequest("EMPTY_CART", "Cannot place an order with an empty cart.");
        }

        UserAddress address = userAddressRepository.findByIdAndUserId(request.addressId(), userId)
                .orElseThrow(() -> ApiException.notFound("ADDRESS_NOT_FOUND", "Selected shipping address not found."));

        User userRef = userRepository.getReferenceById(userId);

        Order order = Order.builder()
                .orderNumber(generateOrderNumber())
                .user(userRef)
                .paymentMethod(request.paymentMethod())
                .paymentStatus(PaymentStatus.PENDING)
                .orderStatus(request.paymentMethod() == PaymentMethod.COD
                        ? OrderStatus.CONFIRMED
                        : OrderStatus.PENDING_PAYMENT)
                .shippingAddressSnapshot(snapshotAddress(address))
                .shippingFee(BigDecimal.ZERO)
                .build();

        BigDecimal subtotal = BigDecimal.ZERO;

        for (CartItem cartItem : cartItems) {
            Product product = cartItem.getProduct();
            if (!product.isActive() || !product.getCategory().isActive()) {
                throw ApiException.badRequest("PRODUCT_UNAVAILABLE",
                        "Product '" + product.getTitle() + "' is no longer available.");
            }

            int updatedRows = productRepository.decrementStockIfAvailable(product.getId(), cartItem.getQuantity());
            if (updatedRows == 0) {
                throw ApiException.conflict("INSUFFICIENT_STOCK",
                        "Insufficient stock for product '" + product.getTitle() + "'.");
            }

            BigDecimal unitPrice = product.getDiscountedPrice() != null
                    ? product.getDiscountedPrice()
                    : product.getPrice();
            BigDecimal lineTotal = unitPrice
                    .multiply(BigDecimal.valueOf(cartItem.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP);

            OrderItem orderItem = OrderItem.builder()
                    .product(product)
                    .productTitleSnapshot(product.getTitle())
                    .productImageSnapshot(product.getThumbnailUrl())
                    .quantity(cartItem.getQuantity())
                    .unitPriceAtPurchase(unitPrice)
                    .lineTotal(lineTotal)
                    .build();

            order.addItem(orderItem);
            subtotal = subtotal.add(lineTotal);
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        order.setSubtotalAmount(subtotal);

        BigDecimal discountAmount = BigDecimal.ZERO;
        if (request.couponCode() != null && !request.couponCode().isBlank()) {
            CouponService.CouponCalculation calc = couponService.validateAndCalculate(request.couponCode(), subtotal);
            Coupon coupon = calc.coupon();
            int couponUpdated = couponRepository.incrementUsedCountIfAvailable(coupon.getId());
            if (couponUpdated == 0) {
                throw ApiException.conflict("COUPON_USAGE_LIMIT_REACHED", "This coupon has reached its usage limit.");
            }
            discountAmount = calc.discountAmount();
            order.setCoupon(coupon);
            order.setCouponCodeSnapshot(coupon.getCode());
        }

        order.setDiscountAmount(discountAmount);
        BigDecimal totalAmount = subtotal
                .subtract(discountAmount)
                .add(order.getShippingFee())
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        order.setTotalAmount(totalAmount);

        Order savedOrder = orderRepository.save(order);
        cartItemRepository.deleteByUserId(userId);

        String clientSecret = null;
        if (request.paymentMethod() == PaymentMethod.STRIPE) {
            PaymentService.PaymentIntentResult paymentIntent = paymentService.createPaymentIntent(savedOrder);
            savedOrder.setPaymentIntentId(paymentIntent.paymentIntentId());
            savedOrder = orderRepository.save(savedOrder);
            clientSecret = paymentIntent.clientSecret();
        }

        return OrderResponse.from(savedOrder, clientSecret);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> getUserOrders(UUID userId, Pageable pageable) {
        Page<OrderSummaryResponse> page = orderRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(OrderSummaryResponse::from);
        return PageResponse.from(page);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderByNumber(UUID userId, String orderNumber) {
        Order order = orderRepository.findWithItemsByOrderNumberAndUserId(orderNumber, userId)
                .orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "Order not found."));
        return OrderResponse.from(order);
    }

    @Transactional
    public OrderResponse cancelOrder(UUID userId, String orderNumber, String reason) {
        Order order = orderRepository.findWithItemsByOrderNumberAndUserId(orderNumber, userId)
                .orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "Order not found."));

        OrderStatus status = order.getOrderStatus();
        if (status == OrderStatus.SHIPPED || status == OrderStatus.DELIVERED || status == OrderStatus.CANCELLED) {
            throw ApiException.badRequest("ORDER_CANNOT_BE_CANCELLED",
                    "Orders in status " + status + " cannot be cancelled.");
        }

        order.setOrderStatus(OrderStatus.CANCELLED);
        order.setCancellationReason(reason != null && !reason.isBlank() ? reason.trim() : "Cancelled by customer.");
        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            order.setPaymentStatus(PaymentStatus.REFUNDED);
        }

        for (OrderItem item : order.getItems()) {
            productRepository.restoreStock(item.getProduct().getId(), item.getQuantity());
        }

        Order saved = orderRepository.save(order);
        return OrderResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> getAllOrders(OrderStatus status, Pageable pageable) {
        Page<Order> orders = status != null
                ? orderRepository.findByOrderStatusOrderByCreatedAtDesc(status, pageable)
                : orderRepository.findAllByOrderByCreatedAtDesc(pageable);
        return PageResponse.from(orders.map(OrderSummaryResponse::from));
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderByNumberAdmin(String orderNumber) {
        Order order = orderRepository.findWithItemsByOrderNumber(orderNumber)
                .orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "Order not found."));
        return OrderResponse.from(order);
    }

    @Transactional
    public OrderResponse updateOrderStatus(String orderNumber, UpdateOrderStatusRequest request) {
        Order order = orderRepository.findWithItemsByOrderNumber(orderNumber)
                .orElseThrow(() -> ApiException.notFound("ORDER_NOT_FOUND", "Order not found."));

        OrderStatus currentStatus = order.getOrderStatus();
        OrderStatus targetStatus = request.status();

        if (currentStatus == targetStatus) {
            return OrderResponse.from(order);
        }

        Set<OrderStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(currentStatus, Set.of());
        if (!allowed.contains(targetStatus)) {
            throw ApiException.badRequest("INVALID_ORDER_STATUS_TRANSITION",
                    "Cannot transition order from " + currentStatus + " to " + targetStatus + ".");
        }

        order.setOrderStatus(targetStatus);
        if (targetStatus == OrderStatus.CANCELLED) {
            order.setCancellationReason(
                    request.reason() != null && !request.reason().isBlank()
                            ? request.reason().trim()
                            : "Cancelled by administrator."
            );
            if (order.getPaymentStatus() == PaymentStatus.PAID) {
                order.setPaymentStatus(PaymentStatus.REFUNDED);
            }
            for (OrderItem item : order.getItems()) {
                productRepository.restoreStock(item.getProduct().getId(), item.getQuantity());
            }
        } else if (targetStatus == OrderStatus.DELIVERED
                && order.getPaymentMethod() == PaymentMethod.COD
                && order.getPaymentStatus() == PaymentStatus.PENDING) {
            order.setPaymentStatus(PaymentStatus.PAID);
        }

        Order saved = orderRepository.save(order);
        return OrderResponse.from(saved);
    }

    private String generateOrderNumber() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "BZ-" + Year.now().getValue() + "-" + suffix;
    }

    private Map<String, Object> snapshotAddress(UserAddress address) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("recipientName", address.getRecipientName());
        snapshot.put("phoneNumber", address.getPhoneNumber());
        snapshot.put("addressLine1", address.getAddressLine1());
        if (address.getAddressLine2() != null) {
            snapshot.put("addressLine2", address.getAddressLine2());
        }
        if (address.getLandmark() != null) {
            snapshot.put("landmark", address.getLandmark());
        }
        snapshot.put("city", address.getCity());
        snapshot.put("state", address.getState());
        snapshot.put("pincode", address.getPincode());
        snapshot.put("country", address.getCountry());
        snapshot.put("addressType", address.getAddressType().name());
        return snapshot;
    }
}
