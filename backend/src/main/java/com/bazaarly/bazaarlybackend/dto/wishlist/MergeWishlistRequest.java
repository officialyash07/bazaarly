package com.bazaarly.bazaarlybackend.dto.wishlist;

import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record MergeWishlistRequest(

        @NotNull(message = "Product IDs list is required")
        List<UUID> productIds
) {
}
