package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.catalog.CategoryRequest;
import com.bazaarly.bazaarlybackend.dto.catalog.CategoryResponse;
import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductDetailResponse;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductImageDto;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductRequest;
import com.bazaarly.bazaarlybackend.dto.catalog.ProductSummaryResponse;
import com.bazaarly.bazaarlybackend.services.CatalogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Catalog", description = "Admin category, product, and Cloudinary gallery image management")
public class AdminCatalogController {

    private final CatalogService catalogService;

//    Categories

    @GetMapping("/categories")
    @Operation(summary = "List all categories (including inactive)")
    public ResponseEntity<List<CategoryResponse>> listCategories() {
        return ResponseEntity.ok(catalogService.listAllCategoriesAdmin());
    }

    @PostMapping("/categories")
    @Operation(summary = "Create a new product category")
    public ResponseEntity<CategoryResponse> createCategory(@Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createCategory(request));
    }

    @PutMapping("/categories/{categoryId}")
    @Operation(summary = "Update an existing category")
    public ResponseEntity<CategoryResponse> updateCategory(
            @PathVariable UUID categoryId,
            @Valid @RequestBody CategoryRequest request
    ) {
        return ResponseEntity.ok(catalogService.updateCategory(categoryId, request));
    }

    @PostMapping(value = "/categories/{categoryId}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload or replace category banner image")
    public ResponseEntity<CategoryResponse> uploadCategoryImage(
            @PathVariable UUID categoryId,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.ok(catalogService.uploadCategoryImage(categoryId, file));
    }

//    Products

    @GetMapping("/products")
    @Operation(summary = "Search and paginate all products for admin dashboard")
    public ResponseEntity<PageResponse<ProductSummaryResponse>> listProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean activeOnly,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(catalogService.searchAdminProducts(q, category, activeOnly, sort, page, size));
    }

    @PostMapping("/products")
    @Operation(summary = "Create a new product")
    public ResponseEntity<ProductDetailResponse> createProduct(@Valid @RequestBody ProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createProduct(request));
    }

    @PutMapping("/products/{productId}")
    @Operation(summary = "Update an existing product")
    public ResponseEntity<ProductDetailResponse> updateProduct(
            @PathVariable UUID productId,
            @Valid @RequestBody ProductRequest request
    ) {
        return ResponseEntity.ok(catalogService.updateProduct(productId, request));
    }

    @PatchMapping("/products/{productId}/status")
    @Operation(summary = "Activate or soft-deactivate a product")
    public ResponseEntity<ProductDetailResponse> updateProductStatus(
            @PathVariable UUID productId,
            @RequestParam boolean active
    ) {
        return ResponseEntity.ok(catalogService.updateProductStatus(productId, active));
    }

    @PostMapping(value = "/products/{productId}/thumbnail", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload or replace product primary thumbnail image")
    public ResponseEntity<ProductDetailResponse> uploadThumbnail(
            @PathVariable UUID productId,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.ok(catalogService.updateProductThumbnail(productId, file));
    }

    @PostMapping(value = "/products/{productId}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add a gallery image to a product")
    public ResponseEntity<ProductImageDto> addGalleryImage(
            @PathVariable UUID productId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) Integer displayOrder,
            @RequestParam(required = false) Boolean isPrimary
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(catalogService.addProductGalleryImage(productId, file, displayOrder, isPrimary));
    }

    @DeleteMapping("/products/{productId}/images/{imageId}")
    @Operation(summary = "Delete a product gallery image from DB and Cloudinary")
    public ResponseEntity<Void> deleteGalleryImage(
            @PathVariable UUID productId,
            @PathVariable UUID imageId
    ) {
        catalogService.deleteProductGalleryImage(productId, imageId);
        return ResponseEntity.noContent().build();
    }
}
