package com.bazaarly.bazaarlybackend.dto.cart;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record MergeCartRequest(

        @NotNull(message = "Items list is required")
        @Valid
        List<CartItemRequest> items
) {
}
