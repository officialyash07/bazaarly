package com.bazaarly.bazaarlybackend.dto.order;

import com.bazaarly.bazaarlybackend.entities.Order;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentMethod;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        String orderNumber,
        OrderStatus orderStatus,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        String paymentIntentId,
        String clientSecret,
        BigDecimal subtotalAmount,
        BigDecimal discountAmount,
        BigDecimal shippingFee,
        BigDecimal totalAmount,
        String couponCodeSnapshot,
        Map<String, Object> shippingAddressSnapshot,
        String cancellationReason,
        List<OrderItemResponse> items,
        Instant createdAt,
        Instant updatedAt
) {
    public static OrderResponse from(Order order) {
        return from(order, null);
    }

    public static OrderResponse from(Order order, String clientSecret) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(OrderItemResponse::from)
                .toList();

        return new OrderResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getOrderStatus(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getPaymentIntentId(),
                clientSecret,
                order.getSubtotalAmount(),
                order.getDiscountAmount(),
                order.getShippingFee(),
                order.getTotalAmount(),
                order.getCouponCodeSnapshot(),
                order.getShippingAddressSnapshot(),
                order.getCancellationReason(),
                itemResponses,
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }
}
