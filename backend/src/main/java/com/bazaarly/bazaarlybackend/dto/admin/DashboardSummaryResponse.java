package com.bazaarly.bazaarlybackend.dto.admin;

import com.bazaarly.bazaarlybackend.dto.catalog.ProductSummaryResponse;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record DashboardSummaryResponse(
        BigDecimal totalRevenue,
        long totalOrders,
        Map<OrderStatus, Long> orderCountsByStatus,
        List<ProductSummaryResponse> lowStockProducts,
        List<TopSellingProductDto> topSellingProducts
) {
}
