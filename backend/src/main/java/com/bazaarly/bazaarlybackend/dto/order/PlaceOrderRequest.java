package com.bazaarly.bazaarlybackend.dto.order;

import com.bazaarly.bazaarlybackend.entities.enums.PaymentMethod;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record PlaceOrderRequest(
        @NotNull(message = "Shipping address ID is required")
        UUID addressId,

        @NotNull(message = "Payment method is required")
        PaymentMethod paymentMethod,

        String couponCode
) {
}
