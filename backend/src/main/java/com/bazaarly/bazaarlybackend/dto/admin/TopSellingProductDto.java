package com.bazaarly.bazaarlybackend.dto.admin;

import java.math.BigDecimal;
import java.util.UUID;

public record TopSellingProductDto(
        UUID productId,
        String title,
        long unitsSold,
        BigDecimal revenue
) {
}
