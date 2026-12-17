package com.bazaarly.bazaarlybackend.dto.order;

import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateOrderStatusRequest(
        @NotNull(message = "Order status is required")
        OrderStatus status,

        @Size(max = 500, message = "Cancellation reason must be at most 500 characters")
        String reason
) {
}
