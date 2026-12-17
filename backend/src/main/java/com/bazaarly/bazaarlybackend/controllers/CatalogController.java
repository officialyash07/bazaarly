package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.catalog.CategoryResponse;
import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductDetailResponse;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductSummaryResponse;
import com.bazaarly.bazaarlybackend.services.CatalogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Public Catalog", description = "Public storefront categories, search, filtering, and product details")
public class CatalogController {

    private final CatalogService catalogService;

    @GetMapping("/categories")
    @Operation(summary = "List all active storefront categories")
    public ResponseEntity<List<CategoryResponse>> listCategories() {
        return ResponseEntity.ok(catalogService.listActiveCategories());
    }

    @GetMapping("/categories/{slug}")
    @Operation(summary = "Get active category details by slug")
    public ResponseEntity<CategoryResponse> getCategory(@PathVariable String slug) {
        return ResponseEntity.ok(catalogService.getActiveCategoryBySlug(slug));
    }

    @GetMapping("/products")
    @Operation(summary = "Search and filter active products with pagination and sorting")
    public ResponseEntity<PageResponse<ProductSummaryResponse>> listProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(required = false) Boolean inStockOnly,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(catalogService.searchPublicProducts(
                q, category, brand, minPrice, maxPrice, minRating, inStockOnly, sort, page, size
        ));
    }

    @GetMapping("/products/{slug}")
    @Operation(summary = "Get full product details and gallery images by slug")
    public ResponseEntity<ProductDetailResponse> getProduct(@PathVariable String slug) {
        return ResponseEntity.ok(catalogService.getPublicProductBySlug(slug));
    }
}
