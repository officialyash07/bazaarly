package com.bazaarly.bazaarlybackend.dto.order;

import jakarta.validation.constraints.Size;

public record CancelOrderRequest(
        @Size(max = 500, message = "Cancellation reason must be at most 500 characters")
        String reason
) {
}
