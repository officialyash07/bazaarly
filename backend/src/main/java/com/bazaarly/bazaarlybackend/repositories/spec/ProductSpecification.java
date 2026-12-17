package com.bazaarly.bazaarlybackend.repositories.spec;

import com.bazaarly.bazaarlybackend.entities.Product;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class ProductSpecification {

    private ProductSpecification(){}

    public static Specification<Product> filterBy(
            String query,
            String categorySlug,
            String brand,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minRating,
            Boolean inStockOnly,
            Boolean activeOnly
    ){
        return (root, criteriaQuery, criteriaBuilder) -> {
            if (criteriaQuery != null && criteriaQuery.getResultType() != Long.class && criteriaQuery.getResultType() != long.class){
                root.fetch("category", JoinType.INNER);
            }

            List<Predicate> predicates = new ArrayList<>();

            if (activeOnly != null){
                predicates.add(criteriaBuilder.equal(root.get("isActive"), activeOnly));
                if (Boolean.TRUE.equals(activeOnly)) {
                    predicates.add(criteriaBuilder.equal(root.get("category").get("isActive"), true));
                }
            }

            if (StringUtils.hasText(query)){
                String trimmedQuery = query.trim();
                Predicate fullTextMatch = criteriaBuilder.isTrue(
                        criteriaBuilder.function(
                                "fts_match",
                                Boolean.class,
                                root.get("title"),
                                root.get("brand"),
                                root.get("description"),
                                criteriaBuilder.literal(trimmedQuery)
                        )
                );
                Predicate exactSkuMatch = criteriaBuilder.equal(
                        root.get("sku"),
                        trimmedQuery.toUpperCase(Locale.ROOT)
                );
                predicates.add(criteriaBuilder.or(fullTextMatch, exactSkuMatch));
            }

            if (StringUtils.hasText(categorySlug)){
                predicates.add(criteriaBuilder.equal(
                        criteriaBuilder.lower(root.get("category").get("slug")),
                        categorySlug.trim().toLowerCase(Locale.ROOT)
                ));
            }

            if (StringUtils.hasText(brand)){
                predicates.add(criteriaBuilder.equal(
                        criteriaBuilder.lower(root.get("brand")),
                        brand.trim().toLowerCase(Locale.ROOT)
                ));
            }

            if (minPrice != null){
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.get("discountedPrice"), minPrice));
            }

            if (maxPrice != null){
                predicates.add(criteriaBuilder.lessThanOrEqualTo(root.get("discountedPrice"), maxPrice));
            }

            if (minRating != null){
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.get("averageRating"), minRating));
            }

            if (Boolean.TRUE.equals(inStockOnly)){
                predicates.add(criteriaBuilder.greaterThan(root.get("stockQuantity"), 0));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }
}

















