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

import java.util.Optional;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, UUID> {

    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsByIdAndUserId(UUID id, UUID userId);
    
    @EntityGraph(attributePaths = {"items"})
    Optional<Order> findWithItemsById(UUID id);

    Optional<Order> findByPaymentIntentId(String paymentIntentId);

    Page<Order> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    Page<Order> findByOrderStatusOrderByCreatedAtDesc(OrderStatus orderStatus, Pageable pageable);

    Page<Order> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("""
            SELECT COUNT(o) > 0 FROM Order o
            JOIN o.items oi
            WHERE o.user.id = :userId
              AND oi.product.id = :productId
              AND o.orderStatus = DELIVERED
            """)
    boolean hasUserPurchasedProduct(@Param("userId") UUID userId, @Param("productId") UUID productId);
}
