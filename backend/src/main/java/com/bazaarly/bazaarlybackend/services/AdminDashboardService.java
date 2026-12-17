package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.admin.DashboardSummaryResponse;
import com.bazaarly.bazaarlybackend.dto.admin.TopSellingProductDto;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductSummaryResponse;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import com.bazaarly.bazaarlybackend.repositories.OrderItemRepository;
import com.bazaarly.bazaarlybackend.repositories.OrderRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminDashboardService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getDashboardSummary() {
        BigDecimal totalRevenue = orderRepository.sumPaidRevenue();
        long totalOrders = orderRepository.count();

        Map<OrderStatus, Long> countsByStatus = new EnumMap<>(OrderStatus.class);
        for (OrderStatus status : OrderStatus.values()) {
            countsByStatus.put(status, orderRepository.countByOrderStatus(status));
        }

        List<ProductSummaryResponse> lowStockProducts = productRepository.findLowStockProducts()
                .stream()
                .map(ProductSummaryResponse::from)
                .toList();

        List<TopSellingProductDto> topSellingProducts = orderItemRepository.findTopSellingProducts(PageRequest.of(0, 5))
                .stream()
                .map(row -> new TopSellingProductDto(
                        (UUID) row[0],
                        (String) row[1],
                        ((Number) row[2]).longValue(),
                        (BigDecimal) row[3]
                ))
                .toList();

        return new DashboardSummaryResponse(
                totalRevenue,
                totalOrders,
                countsByStatus,
                lowStockProducts,
                topSellingProducts
        );
    }
}
