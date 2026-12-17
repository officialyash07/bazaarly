package com.bazaarly.bazaarlybackend.repositories;

import com.bazaarly.bazaarlybackend.entities.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ProductRepository extends JpaRepository<Product, UUID>, JpaSpecificationExecutor<Product> {

    @EntityGraph(attributePaths = {"category", "images"})
    Optional<Product> findWithDetailsById(UUID id);

    @EntityGraph(attributePaths = {"category", "images"})
    Optional<Product> findWithDetailsBySlug(String slug);

    boolean existsBySku(String sku);

    boolean existsBySlug(String slug);

    boolean existsBySlugIgnoreCase(String slug);

    @Query("select p from Product p where p.isActive = true and p.stockQuantity <= p.lowStockThreshold order by p.stockQuantity asc")
    List<Product> findLowStockProducts();

    @Query(
            value = """
                    SELECT * FROM products p
                    WHERE p.is_active = true
                      AND to_tsvector('english', coalesce(p.title, '') || ' ' || coalesce(p.brand, '') || ' ' || coalesce(p.description, ''))
                          @@ plainto_tsquery('english', :query)
                    ORDER BY ts_rank(
                        to_tsvector('english', coalesce(p.title, '') || ' ' || coalesce(p.brand, '') || ' ' || coalesce(p.description, '')),
                        plainto_tsquery('english', :query)
                    ) DESC
                    """,
            countQuery = """
                    SELECT count(*) FROM products p
                    WHERE p.is_active = true
                      AND to_tsvector('english', coalesce(p.title, '') || ' ' || coalesce(p.brand, '') || ' ' || coalesce(p.description, ''))
                          @@ plainto_tsquery('english', :query)
                    """,
            nativeQuery = true
    )
    Page<Product> searchFullText(@Param("query") String query, Pageable pageable);

    @EntityGraph(attributePaths = {"category", "images"})
    Optional<Product> findBySlugAndIsActiveTrueAndCategoryIsActiveTrue(String slug);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Product p SET p.stockQuantity = p.stockQuantity - :qty WHERE p.id = :productId AND p.isActive = true AND p.stockQuantity >= :qty")
    int decrementStockIfAvailable(@Param("productId") UUID productId, @Param("qty") int qty);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Product p SET p.stockQuantity = p.stockQuantity + :qty WHERE p.id = :productId")
    int restoreStock(@Param("productId") UUID productId, @Param("qty") int qty);
}
