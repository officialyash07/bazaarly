package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.catalog.*;
import com.bazaarly.bazaarlybackend.entities.Category;
import com.bazaarly.bazaarlybackend.entities.Product;
import com.bazaarly.bazaarlybackend.entities.ProductImage;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.CategoryRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductImageRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import com.bazaarly.bazaarlybackend.repositories.spec.ProductSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
public class CatalogService {

    private static final int MAX_GALLERY_IMAGES_PER_PRODUCT = 8;
    private static final int MAX_CATEGORY_SLUG_LENGTH = 120;
    private static final int MAX_PRODUCT_SLUG_LENGTH = 280;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductImageRepository productImageRepository;
    private final CloudinaryService cloudinaryService;

//    Public storefront queries

    @Transactional(readOnly = true)
    public List<CategoryResponse> listActiveCategories(){
        return categoryRepository.findByIsActiveTrueOrderByNameAsc()
                .stream()
                .map(CategoryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse getActiveCategoryBySlug(String slug){
        Category category = categoryRepository.findBySlugAndIsActiveTrue(slug.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.notFound("CATEGORY_NOT_FOUND", "Category not found."));

        return CategoryResponse.from(category);
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryResponse> searchPublicProducts(
            String query,
            String categorySlug,
            String brand,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minRating,
            Boolean inStockOnly,
            String sortBy,
            int page,
            int size
    ){
        int safePage = Math.max(0, page);
        int safeSize = Math.clamp(size, 1, 50);
        Pageable pageable = PageRequest.of(safePage, safeSize, resolveSort(sortBy));

        Specification<Product> spec = ProductSpecification.filterBy(
                query, categorySlug, brand, minPrice, maxPrice, minRating, inStockOnly, true
        );

        Page<ProductSummaryResponse> result = productRepository.findAll(spec, pageable)
                .map(ProductSummaryResponse::from);

        return PageResponse.from(result);
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse getPublicProductBySlug(String slug){
        Product product = productRepository.findBySlugAndIsActiveTrueAndCategoryIsActiveTrue(slug.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));

        return ProductDetailResponse.from(product);
    }

//    Admin category management

    @Transactional(readOnly = true)
    public List<CategoryResponse> listAllCategoriesAdmin(){
        return categoryRepository.findAll(Sort.by(Sort.Direction.ASC, "name"))
                .stream()
                .map(CategoryResponse::from)
                .toList();
    }

    @Transactional
    public CategoryResponse createCategory(CategoryRequest request){
        String name = request.name().trim();

        if (categoryRepository.findByNameIgnoreCase(name).isPresent()){
            throw ApiException.conflict("CATEGORY_EXISTS", "A category with this name already exists.");
        }

        String slug = generateUniqueCategorySlug(StringUtils.hasText(request.slug()) ? request.slug() : name, null);

        Category category = Category.builder()
                .name(name)
                .slug(slug)
                .description(StringUtils.hasText(request.description()) ? request.description().trim() : null)
                .isActive(request.isActive() == null || request.isActive())
                .build();

        return CategoryResponse.from(categoryRepository.save(category));
    }


    @Transactional
    public CategoryResponse updateCategory(UUID categoryId, CategoryRequest request){
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> ApiException.notFound("CATEGORY_NOT_FOUND", "Category not found."));

        String name = request.name().trim();

        if (!category.getName().equalsIgnoreCase(name) && categoryRepository.findByNameIgnoreCase(name).isPresent()){
            throw ApiException.conflict("CATEGORY_EXISTS", "A category with this name already exists.");
        }

        category.setName(name);

        if (StringUtils.hasText(request.slug())){
            category.setSlug(generateUniqueCategorySlug(request.slug(), categoryId));
        }

        category.setDescription(StringUtils.hasText(request.description()) ? request.description().trim() : null);

        if (request.isActive() != null) {
            category.setActive(request.isActive());
        }

        return CategoryResponse.from(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse uploadCategoryImage(UUID categoryId, MultipartFile file) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> ApiException.notFound("CATEGORY_NOT_FOUND", "Category not found."));

        String oldPublicId = category.getImagePublicId();
        CloudinaryService.UploadResult uploaded = cloudinaryService.uploadImage(file, "categories");

        category.setImageUrl(uploaded.secureUrl());
        category.setImagePublicId(uploaded.publicId());
        Category saved = categoryRepository.save(category);

        if (StringUtils.hasText(oldPublicId)) {
            deleteImageAfterCommit(oldPublicId);
        }
        return CategoryResponse.from(saved);
    }

//    Admin product and gallery management

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryResponse> searchAdminProducts(
            String query,
            String categorySlug,
            Boolean activeOnly,
            String sortBy,
            int page,
            int size
    ) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 50), resolveSort(sortBy));
        Specification<Product> spec = ProductSpecification.filterBy(
                query, categorySlug, null, null, null, null, null, activeOnly
        );
        return PageResponse.from(productRepository.findAll(spec, pageable).map(ProductSummaryResponse::from));
    }

    @Transactional
    public ProductDetailResponse createProduct(ProductRequest request) {
        String normalizedSku = request.sku().trim().toUpperCase(Locale.ROOT);
        if (productRepository.existsBySku(normalizedSku)) {
            throw ApiException.conflict("SKU_ALREADY_EXISTS", "A product with SKU '" + normalizedSku + "' already exists.");
        }

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> ApiException.notFound("CATEGORY_NOT_FOUND", "Selected category does not exist."));

        String title = request.title().trim();
        String slug = generateUniqueProductSlug(StringUtils.hasText(request.slug()) ? request.slug() : title, null);

        BigDecimal discountPct = request.discountedPercentage() != null ? request.discountedPercentage() : BigDecimal.ZERO;
        BigDecimal discountedPrice = calculateDiscountedPrice(request.price(), discountPct);

        Product product = Product.builder()
                .category(category)
                .sku(normalizedSku)
                .title(title)
                .slug(slug)
                .brand(StringUtils.hasText(request.brand()) ? request.brand().trim() : null)
                .description(request.description().trim())
                .price(request.price())
                .discountedPercentage(discountPct)
                .discountedPrice(discountedPrice)
                .stockQuantity(request.stockQuantity())
                .lowStockThreshold(request.lowStockThreshold() != null ? request.lowStockThreshold() : 5)
                .isActive(request.isActive() == null || request.isActive())
                .build();

        return ProductDetailResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductDetailResponse updateProduct(UUID productId, ProductRequest request) {
        Product product = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));

        String normalizedSku = request.sku().trim().toUpperCase(Locale.ROOT);
        if (!product.getSku().equalsIgnoreCase(normalizedSku) && productRepository.existsBySku(normalizedSku)) {
            throw ApiException.conflict("SKU_ALREADY_EXISTS", "A product with SKU '" + normalizedSku + "' already exists.");
        }

        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> ApiException.notFound("CATEGORY_NOT_FOUND", "Selected category does not exist."));

        String title = request.title().trim();
        if (StringUtils.hasText(request.slug())) {
            product.setSlug(generateUniqueProductSlug(request.slug(), productId));
        }

        BigDecimal discountPct = request.discountedPercentage() != null ? request.discountedPercentage() : BigDecimal.ZERO;

        product.setCategory(category);
        product.setSku(normalizedSku);
        product.setTitle(title);
        product.setBrand(StringUtils.hasText(request.brand()) ? request.brand().trim() : null);
        product.setDescription(request.description().trim());
        product.setPrice(request.price());
        product.setDiscountedPercentage(discountPct);
        product.setDiscountedPrice(calculateDiscountedPrice(request.price(), discountPct));
        product.setStockQuantity(request.stockQuantity());
        if (request.lowStockThreshold() != null) {
            product.setLowStockThreshold(request.lowStockThreshold());
        }
        if (request.isActive() != null) {
            product.setActive(request.isActive());
        }

        return ProductDetailResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductDetailResponse updateProductStatus(UUID productId, boolean active) {
        Product product = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));
        product.setActive(active);
        return ProductDetailResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductDetailResponse updateProductThumbnail(UUID productId, MultipartFile file) {
        Product product = productRepository.findWithDetailsById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));

        String oldPublicId = product.getThumbnailPublicId();
        CloudinaryService.UploadResult uploaded = cloudinaryService.uploadImage(file, "products");

        product.setThumbnailUrl(uploaded.secureUrl());
        product.setThumbnailPublicId(uploaded.publicId());
        Product saved = productRepository.save(product);

        if (StringUtils.hasText(oldPublicId)) {
            deleteImageAfterCommit(oldPublicId);
        }
        return ProductDetailResponse.from(saved);
    }

    @Transactional
    public ProductImageDto addProductGalleryImage(
            UUID productId,
            MultipartFile file,
            Integer displayOrder,
            Boolean isPrimary
    ) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> ApiException.notFound("PRODUCT_NOT_FOUND", "Product not found."));

        List<ProductImage> existing = productImageRepository.findByProductIdOrderByDisplayOrderAsc(productId);
        if (existing.size() >= MAX_GALLERY_IMAGES_PER_PRODUCT) {
            throw ApiException.badRequest(
                    "MAX_IMAGES_REACHED",
                    "A product can have at most " + MAX_GALLERY_IMAGES_PER_PRODUCT + " gallery images."
            );
        }

        CloudinaryService.UploadResult uploaded = cloudinaryService.uploadImage(file, "products");
        int order = displayOrder != null ? displayOrder : existing.size();
        boolean primary = existing.isEmpty() || Boolean.TRUE.equals(isPrimary);

        if (primary) {
            existing.stream()
                    .filter(ProductImage::isPrimary)
                    .forEach(img -> img.setPrimary(false));
        }

        ProductImage image = ProductImage.builder()
                .product(product)
                .imageUrl(uploaded.secureUrl())
                .publicId(uploaded.publicId())
                .displayOrder(order)
                .isPrimary(primary)
                .build();

        return ProductImageDto.from(productImageRepository.save(image));
    }

    @Transactional
    public void deleteProductGalleryImage(UUID productId, UUID imageId) {
        ProductImage image = productImageRepository.findByIdAndProductId(imageId, productId)
                .orElseThrow(() -> ApiException.notFound("IMAGE_NOT_FOUND", "Product gallery image not found."));

        String publicId = image.getPublicId();
        productImageRepository.delete(image);
        deleteImageAfterCommit(publicId);
    }

//  Helpers

    private BigDecimal calculateDiscountedPrice(BigDecimal price, BigDecimal discountedPercentage){
        if (discountedPercentage == null || discountedPercentage.compareTo(BigDecimal.ZERO) <= 0){
            return price.setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal discountAmount = price.multiply(discountedPercentage)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

        return price.subtract(discountAmount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private Sort resolveSort(String sortBy){
        if (!StringUtils.hasText(sortBy)){
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }

        return switch (sortBy.trim().toLowerCase(Locale.ROOT)){
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "discountedPrice");
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "discountedPrice");
            case "rating" -> Sort.by(Sort.Direction.DESC, "averageRating", "reviewCount");
            case "discount" -> Sort.by(Sort.Direction.DESC, "discountedPercentage");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
    }

    private void deleteImageAfterCommit(String publicId) {
        if (!StringUtils.hasText(publicId)) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    cloudinaryService.deleteImage(publicId);
                }
            });
        } else {
            cloudinaryService.deleteImage(publicId);
        }
    }

    private String generateUniqueCategorySlug(String input, UUID excludeId) {
        return generateUniqueSlug(
                input,
                excludeId,
                MAX_CATEGORY_SLUG_LENGTH,
                categoryRepository::existsBySlugIgnoreCase,
                id -> categoryRepository.findById(id).map(Category::getSlug)
        );
    }

    private String generateUniqueProductSlug(String input, UUID excludeId) {
        return generateUniqueSlug(
                input,
                excludeId,
                MAX_PRODUCT_SLUG_LENGTH,
                productRepository::existsBySlugIgnoreCase,
                id -> productRepository.findById(id).map(Product::getSlug)
        );
    }

    private String generateUniqueSlug(
            String input,
            UUID excludeId,
            int maxLength,
            Predicate<String> existsBySlug,
            Function<UUID, Optional<String>> currentSlugLookup
    ) {
        String baseSlug = truncateSlug(toSlug(input), maxLength);
        String candidate = baseSlug;
        int counter = 2;
        while (existsBySlug.test(candidate)) {
            final String currentCandidate = candidate;
            if (excludeId != null && currentSlugLookup.apply(excludeId)
                    .map(existingSlug -> existingSlug.equalsIgnoreCase(currentCandidate))
                    .orElse(false)) {
                break;
            }
            String suffix = "-" + counter++;
            candidate = truncateSlug(baseSlug, maxLength - suffix.length()) + suffix;
        }
        return candidate;
    }

    private String truncateSlug(String slug, int maxLength) {
        if (maxLength <= 0) {
            return "";
        }
        if (slug.length() <= maxLength) {
            return slug;
        }
        String truncated = slug.substring(0, maxLength).replaceAll("-+$", "");
        return truncated.isBlank() ? slug.substring(0, maxLength) : truncated;
    }

    private String toSlug(String input) {
        String normalized = Normalizer.normalize(input.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        return normalized.isBlank() ? "item-" + UUID.randomUUID().toString().substring(0, 8) : normalized;
    }

}





























