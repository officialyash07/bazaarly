package com.bazaarly.bazaarlybackend.repositories;

import com.bazaarly.bazaarlybackend.entities.Order;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, UUID> {

    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsByIdAndUserId(UUID id, UUID userId);

    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsById(UUID id);

    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsByOrderNumberAndUserId(String orderNumber, UUID userId);

    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsByOrderNumber(String orderNumber);

    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsByPaymentIntentId(String paymentIntentId);

    Optional<Order> findByPaymentIntentId(String paymentIntentId);

    @EntityGraph(attributePaths = {"items"})
    Page<Order> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    @EntityGraph(attributePaths = {"items"})
    Page<Order> findByOrderStatusOrderByCreatedAtDesc(OrderStatus orderStatus, Pageable pageable);

    @EntityGraph(attributePaths = {"items"})
    Page<Order> findAllByOrderByCreatedAtDesc(Pageable pageable);

    long countByOrderStatus(OrderStatus orderStatus);

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.paymentStatus = com.bazaarly.bazaarlybackend.entities.enums.PaymentStatus.PAID")
    BigDecimal sumPaidRevenue();

    @Query("""
            SELECT COUNT(o) > 0 FROM Order o
            JOIN o.items oi
            WHERE o.user.id = :userId
              AND oi.product.id = :productId
              AND o.orderStatus = DELIVERED
            """)
    boolean hasUserPurchasedProduct(@Param("userId") UUID userId, @Param("productId") UUID productId);
}
