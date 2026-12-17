package com.bazaarly.bazaarlybackend.dto.order;

import com.bazaarly.bazaarlybackend.entities.Order;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentMethod;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record OrderSummaryResponse(
        UUID id,
        String orderNumber,
        OrderStatus orderStatus,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        BigDecimal totalAmount,
        int itemCount,
        Instant createdAt
) {
    public static OrderSummaryResponse from(Order order) {
        int itemCount = order.getItems().stream()
                .mapToInt(item -> item.getQuantity())
                .sum();
        return new OrderSummaryResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getOrderStatus(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getTotalAmount(),
                itemCount,
                order.getCreatedAt()
        );
    }
}
