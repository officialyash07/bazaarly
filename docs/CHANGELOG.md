# Changelog

All notable changes to Bazaarly are documented in this file.

---

## [2026-12-19] — Duplicate-Request Protection, Order Idempotency & Location Caching

### Summary of Changes
- **Frontend Request & Mutation Hardening (`web/src/`):**
  - Updated `features/cart/useCart.ts` to apply immediate optimistic cart updates paired with a `350ms` per-product debounced `PUT /api/v1/cart/items/{productId}` sync, plus `pendingProductIds` in-flight locks for `addItem` and `removeItem`.
  - Updated `features/wishlist/useWishlist.ts` to track per-product `pendingIds` (`isWishlistPending`) for `toggle` and `moveToCart`, preventing duplicate concurrent requests on rapid heart/move clicks.
  - Wired per-item and mutation `isPending` disabled states across `ProductCard.tsx`, `ProductDetailPage.tsx`, `CartPage.tsx`, `CartDrawer.tsx`, `AccountPage.tsx`, and `AdminPage.tsx`.
  - Updated `features/account/accountApi.ts` and `CheckoutPage.tsx` to generate a per-checkout `crypto.randomUUID()` `Idempotency-Key` header on `POST /api/v1/orders`.
- **Backend Order Idempotency & Location Caching (`backend/`):**
  - Allowed `Idempotency-Key` in `SecurityConfig.corsConfigurationSource()`.
  - Updated `OrderController.placeOrder` to cache created `orderNumber`s in Redis (`StringRedisTemplate`, `idempotency:order:<userId>:<key>`, `15m` TTL) and return the original `OrderResponse` on duplicate `Idempotency-Key` submissions.
  - Added `ConcurrentHashMap` in-memory caching (`listCache`, `pincodeCache`) in `LocationController.java` for `/countries`, `/states`, `/cities`, and `/pincode/{pincode}`.

### Key Architectural Decisions
- **Debounced Cart Steppers vs. Locked Non-Idempotent Actions:** Quantity `+`/`-` uses optimistic UI + per-item debouncing so rapid increments coalesce into one `PUT`, while `addItem`, `removeItem`, wishlist toggles, and admin/account row actions use in-flight locks.
- **Server-Side Order Idempotency:** Paired frontend `useThrottledCallback` + `isPending` button locks with a Redis-backed `Idempotency-Key` check in `OrderController` to protect against network retries and duplicate submissions.

### Technical Debt, Gaps & TODOs
- **Pincode Input Debounce & `Idempotency-Key` Edge Cases:** `AccountPage.tsx` and `CheckoutPage.tsx` still trigger `locationApi.lookupPincode` immediately when the 6th digit is typed without debouncing; `CheckoutPage.tsx` keeps a single `idempotencyKey` per mount (so if a user cancels or modifies cart items and places a second order without unmounting, a fresh key should be generated after a successful order).
- **In-Memory `LocationController` Cache:** `LocationController` uses an unbounded `ConcurrentHashMap` in-process rather than Redis `@Cacheable` with TTL.

---

## [2026-12-17] — React + TypeScript Frontend (`web/`), Location/Pincode Proxy & Public Active Coupons

### Summary of Changes
- **Frontend Application (`web/`) (uncommitted):**
  - Scaffolded React 19 + TypeScript (`strict`, `oxlint` clean) + Vite 8 + Tailwind CSS v4 (`@tailwindcss/vite`) inside `web/` with `Warm Alabaster` Light Mode and `Obsidian Studio` Dark Mode CSS variable tokens (`web/src/index.css`, `web/index.html` pre-render theme script, `ThemeToggle.tsx`).
  - Implemented Axios client (`web/src/lib/axios.ts`) with `withCredentials: true`, `15s` timeout, single-flight `401` refresh queue, `429 Retry-After` parsing, and RFC 7807 `ProblemDetail` normalization.
  - Built Redux Toolkit slices (`authSlice`, `themeSlice`, `guestCartSlice`, `guestWishlistSlice`, `uiSlice`), TanStack Query client (`queryClient.ts`), and `useCompleteAuth` guest-to-user merge on login/register/OAuth2.
  - Built lazy-loaded pages (`App.tsx`): `HomePage` (hero, categories, curated grid, testimonials), `CatalogPage` (URL-synced filters, debounced search & `PriceRangeSlider`), `ProductDetailPage` (gallery sorted by `isPrimary`, `StockBadge`, interactive star rating & reviews), `CartPage` + `CartDrawer`, `CheckoutPage` (address book picker, add address modal with pincode auto-fill, Stripe/COD, throttled submit), `LoginPage`, `RegisterPage`, `OAuth2CallbackPage`, `AccountPage` (profile/avatar upload, password change, address book, wishlist, orders), `OrderDetailPage`, and `AdminPage` (`/admin` KPIs, low-stock alerts, products/categories CRUD + Cloudinary uploads, orders status transitions, coupons CRUD).
  - Added reusable UX components: `PasswordInput` (show/hide toggle), `PhoneInput` (searchable 250-country dial-code dropdown), `PriceRangeSlider`, and numeric-only input sanitization (`sanitizeDigitsOnly`, `sanitizePhoneInput`).
- **Backend Location Proxy & Public Coupons (`backend/`) (uncommitted):**
  - Added `COUNTRY_STATE_CITY_API_KEY` to `.env.example`, `application.yaml`, and `AppProperties.java`.
  - Added `controllers/LocationController.java` (`/api/v1/locations/**`, `permitAll` in `SecurityConfig`) proxying CountryStateCity API (`/countries`, `/states`, `/cities`) and OpenStreetMap Nominatim (`/pincode/{pincode}`).
  - Added `CouponRepository.findActiveAvailableCoupons` and `GET /api/v1/coupons/active` in `CouponController.java` (returning up to 2 random active coupons for `Footer.tsx`).

### Key Architectural Decisions
- **Server-Side Location Proxy:** Proxied CountryStateCity through `LocationController` rather than calling it directly from `web/`, keeping `COUNTRY_STATE_CITY_API_KEY` out of the client bundle and avoiding browser CORS issues.
- **Nominatim Fallback for Indian Pincodes:** Switched `/api/v1/locations/pincode/{pincode}` from `api.postalpincode.in` (expired SSL certificate) to OpenStreetMap Nominatim (`User-Agent: BazaarlyCommerce/1.0`) with graceful empty-map fallback on upstream errors.

### Technical Debt, Gaps & TODOs
- **`LocationController` Caching:** `LocationController` currently calls CountryStateCity and Nominatim on each request without `@Cacheable` Redis caching; adding a Spring `@Service` with `@Cacheable` will reduce upstream latency and API quota usage.
- **Header Promo Strip vs. Dynamic Footer:** `Footer.tsx` fetches `/api/v1/coupons/active` dynamically, while `Header.tsx` still displays a static `WELCOME10` banner text.

---

## [2026-12-17] — Cart, Wishlist, Coupons, Orders, Stripe Payments, Reviews, Admin Analytics & Backend Tests

### Summary of Changes
- **Stripe Configuration & Build Tooling (`1c68df9`):**
  - Added `<maven.compiler.proc>full</maven.compiler.proc>` in `backend/pom.xml`, `AppProperties.Stripe` (`secretKey`, `webhookSecret`) in `config/AppProperties.java`, and `app.stripe.*` placeholders (`sk_test_placeholder`, `whsec_placeholder`) in `application.yaml`.
  - Hardened `CloudinaryService.isPlaceholderConfig()` to check both `cloudName` and `apiKey` for blank, `your_*`, or `placeholder*` values and catch `RuntimeException` on upload failures.
- **Repository Atomic Updates & Analytics Queries (`1c68df9`):**
  - Extended `ProductRepository` (`decrementStockIfAvailable`, `restoreStock`), `CouponRepository` (`incrementUsedCountIfAvailable`), `OrderItemRepository` (`findTopSellingProducts`), `OrderRepository` (`findWithItemsByOrderNumber*`, `findWithItemsByPaymentIntentId`, `findByPaymentIntentId`, `findByOrderStatusOrderByCreatedAtDesc`, `findAllByOrderByCreatedAtDesc`, `countByOrderStatus`, `sumPaidRevenue`), and `ReviewRepository` (`@EntityGraph(attributePaths = {"user"})` on `findByProductIdOrderByCreatedAtDesc`).
- **Shopping Cart, Wishlist & Coupons (`1c68df9`):**
  - Added `dto/cart/`, `dto/wishlist/`, `CartService`, `WishlistService`, `CartController` (`/api/v1/cart/**`), and `WishlistController` (`/api/v1/wishlist/**`) supporting persistent cart/wishlist CRUD, `MAX_CART_ITEM_QUANTITY = 50`, atomic guest merge, and `move-to-cart`.
  - Added `dto/coupon/`, `CouponService`, `CouponController` (`POST /api/v1/coupons/validate`), and `AdminCouponController` (`/api/v1/admin/coupons/**`) supporting `PERCENTAGE` (with optional `maxDiscountAmount`) and `FIXED_AMOUNT` coupons plus admin CRUD.
- **Orders, Stripe PaymentIntents/Webhooks, Reviews & Admin Dashboard (`1c68df9`):**
  - Added `dto/order/`, `OrderService`, `OrderController` (`/api/v1/orders/**`), and `AdminOrderController` (`/api/v1/admin/orders/**`) implementing transactional checkout, `BZ-<year>-<8-char-UUID>` order numbering, immutable `OrderItem` & `jsonb` address snapshots, customer cancellation, and state-machine status transitions.
  - Added `PaymentService` and `StripeWebhookController` (`POST /api/v1/webhooks/stripe`) integrating Stripe PaymentIntents via Spring `RestClient` (`currency=inr`, with `pi_dev_*` local fallback) and HMAC-SHA256 `Stripe-Signature` verification.
  - Added `dto/review/`, `dto/admin/`, `ReviewService`, `ReviewController` (`/api/v1/products/{slug}/reviews`, `/api/v1/products/{productId}/reviews`, `/api/v1/reviews/{reviewId}`), `AdminDashboardService`, and `AdminDashboardController` (`/api/v1/admin/dashboard`).
- **Automated Tests (`1c68df9`):**
  - Added `security/AdminRbacSecurityTest.java` (MockMvc RBAC/public/webhook checks) and Mockito unit test suites `services/CartServiceTest.java`, `services/CouponServiceTest.java`, and `services/OrderServiceTest.java`.

### Key Architectural Decisions
- **Atomic Database-Level Inventory & Coupon Guards:** `OrderService.placeOrder` reserves stock via `ProductRepository.decrementStockIfAvailable` and increments coupon usage via `CouponRepository.incrementUsedCountIfAvailable` in single conditional `UPDATE` statements (`409` on contention), avoiding lost updates under concurrent checkouts.
- **SDK-Free Stripe Integration with Local Dev Fallback:** `PaymentService` uses Spring `RestClient` and JDK `Mac` (`HmacSHA256`) rather than adding a Stripe SDK dependency, generating `pi_dev_*` IDs and tolerating missing `Stripe-Signature` headers only when `app.stripe.*` uses placeholder values.
- **Explicit Order State Machine & Idempotent Webhooks:** `OrderService.ALLOWED_TRANSITIONS` restricts admin status changes, restores stock on cancellations, and sets `COD` payments to `PAID` upon `DELIVERED`; `PaymentService` ignores duplicate `PAID`/`CANCELLED` webhook deliveries.

### Technical Debt, Gaps & TODOs
- **Pre-Existing JPQL Enum Literal in `OrderRepository.hasUserPurchasedProduct`:** Still uses unqualified `o.orderStatus = DELIVERED` (unlike `OrderItemRepository.findTopSellingProducts` and `OrderRepository.sumPaidRevenue`), which should be qualified or parameterized if strict JPQL validation fails.
- **Stripe Refund, Timestamp Replay & Transaction Boundary Gaps:** Cancelling a `PAID` order in `OrderService` sets `PaymentStatus.REFUNDED` locally without calling Stripe's Refunds API and does not decrement `coupon.usedCount`; `OrderService.placeOrder` calls `paymentService.createPaymentIntent` inside `@Transactional`; `PaymentService.verifyStripeSignature` validates `t` + `v1` HMAC without checking a timestamp replay window.
- **RBAC Consistency & Missing `clientSecret` Retry Path:** `AdminCouponController`, `AdminOrderController`, and `AdminDashboardController` rely solely on `SecurityConfig`'s `/api/v1/admin/**` matcher (omitting `@PreAuthorize("hasRole('ADMIN')")` used on `AdminCatalogController`); `OrderService.getOrderByNumber` always returns `clientSecret: null` with no endpoint to resume an unpaid `PENDING_PAYMENT` Stripe order.
- **Remaining Pending Modules & Tests:** Redis `@Cacheable` caching, Mailpit async email notifications, `DataSeeder` `AppProperties.Admin` wiring, unit/integration tests for `AuthService`, `UserService`, `CatalogService`, `WishlistService`, `PaymentService`, and `ReviewService`, and the `web/` frontend remain pending.

---

## [2026-12-17] — Public Storefront & Admin Catalog APIs, Dynamic Filtering & Cloudinary Catalog Media

### Summary of Changes
- **Catalog Repository & Dynamic Specification Extensions (`repositories/`, `repositories/spec/`) (uncommitted):**
  - Updated `CategoryRepository` (`existsBySlugIgnoreCase`, `findBySlugAndIsActiveTrue`), `ProductRepository` (`existsBySlugIgnoreCase`, `@EntityGraph` `findBySlugAndIsActiveTrueAndCategoryIsActiveTrue`), and `ProductImageRepository` (`findByIdAndProductId`).
  - Added `config/PostgresFunctionContributor.java` (registered via `META-INF/services/org.hibernate.boot.model.FunctionContributor`) to expose PostgreSQL's `(to_tsvector('english', ...) @@ plainto_tsquery('english', ?))` operator as `fts_match` in JPA Criteria queries.
  - Added `repositories/spec/ProductSpecification.java` providing `filterBy(...)` Criteria API filtering (`q` via `fts_match` against `idx_products_fulltext_search` GIN index plus exact uppercase `sku` lookup, `category`, `brand`, `minPrice`, `maxPrice`, `minRating`, `inStockOnly`, `activeOnly`—enforcing `category.isActive = true` only when `activeOnly` is `true`) with `INNER` join fetch on `category` for non-count queries.
- **Catalog DTOs (`dto/catalog/`) (uncommitted):**
  - Added records `CategoryRequest`, `CategoryResponse`, `ProductRequest`, `ProductSummaryResponse`, `ProductDetailResponse`, `ProductImageDto`, and generic `PageResponse<T>`.
- **Catalog Service & Controllers (`services/`, `controllers/`) (uncommitted):**
  - Added `services/CatalogService.java` implementing public storefront category/product queries, admin category and product CRUD, server-side `discountedPrice` computation, NFD ASCII slugification with collision suffixes, and Cloudinary media management (`bazaarly/categories`, `bazaarly/products`, max `8` gallery images per product).
  - Added `controllers/CatalogController.java` (`/api/v1/categories`, `/categories/{slug}`, `/products`, `/products/{slug}`) and `controllers/AdminCatalogController.java` (`/api/v1/admin/categories/**`, `/api/v1/admin/products/**`, `@PreAuthorize("hasRole('ADMIN')")`).

### Key Architectural Decisions
- **Criteria API Filtering with Safe Pagination & Sorting:** `CatalogService` clamps `page >= 0` and `size` to `1..50`, maps sort keys (`newest`, `price_asc`, `price_desc`, `rating`, `discount`), and relies on `ProductSpecification` to avoid N+1 `category` queries during paginated list views.
- **Server-Side Pricing, SKU & Stock Derivation:** `CatalogService` normalizes SKUs to uppercase, computes `discountedPrice` server-side (`price - round(price * discountedPercentage / 100, 2)` floored at `0.00`), and derives `stockStatus` (`OUT_OF_STOCK`, `LOW_STOCK`, `IN_STOCK`) in response DTOs.
- **Cloudinary Asset Lifecycle & Gallery Invariant:** Category banners, product thumbnails, and product gallery images validate through `CloudinaryService` (`<= 5 MB`, JPEG/PNG/WebP), enforce a single `isPrimary` gallery image when adding a new primary image, and defer `CloudinaryService.deleteImage` via `TransactionSynchronizationManager.afterCommit` so failed DB transactions do not delete live assets.
- **Length-Capped Collision Slugs:** Shared `CatalogService.generateUniqueSlug` truncates collision-suffixed slugs (`-2`, `-3`, ...) to `120` chars for categories and `280` chars for products to stay within DB column limits.

### Technical Debt, Gaps & TODOs
- **Orphaned Cloudinary Asset Risk on Rollback:** `CatalogService` (`uploadCategoryImage`, `updateProductThumbnail`, `addProductGalleryImage`) uploads new images before JPA save/commit; while old-asset cleanup runs `afterCommit`, a subsequent DB failure leaves the newly uploaded Cloudinary asset orphaned.
- **Gallery Primary & Validation Edge Cases:** `deleteProductGalleryImage` does not promote another gallery image to `isPrimary = true` when the primary image is deleted; `addProductGalleryImage` does not validate `displayOrder >= 0`; `ProductRequest` caps `title` at `200` and `slug` at `220` chars (below DB column widths `255` and `280`).
- **Missing Hierarchy, Caching & Tests:** `CategoryRequest`/`CategoryResponse` do not yet expose `parentId`, `CatalogService` does not yet apply `@Cacheable`/`@CacheEvict` Redis caching, and automated tests for catalog endpoints/services remain pending alongside Cart/Wishlist, Coupons, Orders, Stripe Payments, Reviews, Mailpit emails, and `web/`.

---

## [2026-12-16] — User Profile & Address Management, Cloudinary Media Service & Startup Data Seeder

### Summary of Changes
- **Cloudinary Media Integration (`CloudinaryConfig`, `CloudinaryService`) (uncommitted):**
  - Added `backend/src/main/java/com/bazaarly/bazaarlybackend/config/CloudinaryConfig.java` configuring the `Cloudinary` bean from `AppProperties.Cloudinary` (`secure: true`).
  - Added `services/CloudinaryService.java` providing `uploadImage(MultipartFile, folder)` (validating non-empty files, `<= 5 MB`, and `image/jpeg`, `image/png`, `image/webp` into `bazaarly/<folder>`) and `deleteImage(publicId)`.
- **User Profile & Address Book APIs (`dto/user/`, `UserService`, `UserController`, `UserAddressController`) (uncommitted):**
  - Added DTO records under `dto/user/`: `UserProfileResponse`, `UpdateProfileRequest`, `ChangePasswordRequest`, `AddressRequest`, and `AddressResponse`.
  - Added `services/UserService.java` implementing profile retrieval/updates, Cloudinary avatar replacement with previous asset cleanup, password change/initial-password setup with active refresh token revocation, and multi-address CRUD (max 10 addresses per user, automatic default promotion on first insert or default deletion).
  - Added `controllers/UserController.java` (`/api/v1/users/me`, `/avatar`, `/password`) and `controllers/UserAddressController.java` (`/api/v1/users/me/addresses`, `/{addressId}`, `/{addressId}/default`).
  - Updated `repositories/UserAddressRepository.java` to set `@Modifying(clearAutomatically = true, flushAutomatically = true)` on `clearDefaultForUser`.
- **Startup Data Seeder (`DataSeeder`) (uncommitted):**
  - Added `config/DataSeeder.java` (`CommandLineRunner`, `@Transactional`) seeding default `ADMIN` (`admin@bazaarly.com`) and demo `CUSTOMER` (`demo@bazaarly.com` with 2 Indore addresses), plus 5 active categories, 12 active products, and 2 active coupons (`WELCOME10`, `BAZAAR500`).

### Key Architectural Decisions
- **Local Placeholder Fallback for Cloudinary:** `CloudinaryService.uploadImage` returns a `placehold.co` URL with a `local_` public ID when `app.cloudinary.cloudName` is blank or starts with `your_`, allowing local avatar workflows without live Cloudinary credentials.
- **OAuth2-Friendly Password Change & Session Revocation:** `UserService.changePassword` skips `currentPassword` verification when `user.getPasswordHash()` is blank (enabling Google OAuth2 users to set an initial password) and calls `refreshTokenRepository.revokeAllActiveByUserId(userId)` to force re-authentication of other sessions.
- **Persistence-Context Safe Default Switching:** `UserAddressRepository.clearDefaultForUser` now clears and flushes the persistence context automatically so subsequent entity saves in the same transaction do not conflict with `uq_user_addresses_single_default`.

### Technical Debt, Gaps & TODOs
- **Invalid Derived Query Method in `UserAddressRepository`:** An unused `UUID user(User user);` method was added to `UserAddressRepository.java`, which can trigger a Spring Data JPA startup `QueryCreationException` (since `UserAddress.user` is a `User` entity, not a `UUID`) and should be removed.
- **`DataSeeder` Ignores `AppProperties.Admin` & Sits in `config/`:** `DataSeeder` hardcodes `admin@bazaarly.com` / `Admin@1234` instead of reading `app.admin.*` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`), leaves `seed/` empty, and nests coupon seeding inside `if (categoryRepository.count() == 0)` (so coupons will not seed if categories already exist).
- **Minor Naming & Validation Edge Cases:** `UserProfileResponse` exposes `hashPassword` (typo for `hasPassword`); `CloudinaryService` validates `file.getContentType()` (client MIME header) rather than magic bytes; `UserService.updateAddress` ignores `isDefault: false` on an already-default address.
- **Remaining Pending Modules & Tests:** Catalog, cart/wishlist, coupon, order, Stripe payment, and review controllers, Mailpit async email services, Redis `@Cacheable` caching, `web/` frontend, and automated unit/integration tests remain pending.

---

## [2026-12-15] — Authentication, Security Filter Chain, Rate Limiting & Global Exception Handling

### Summary of Changes
- **Security Configuration & CORS (`SecurityConfig`, `PasswordEncoderConfig`) (uncommitted):**
  - Updated `backend/src/main/java/com/bazaarly/bazaarlybackend/config/SecurityConfig.java` with `@EnableWebSecurity`, `@EnableMethodSecurity`, stateless `SessionCreationPolicy.STATELESS`, CORS (`appProperties.frontendUrl()`, `allowCredentials: true`), `ProblemDetail` `authenticationEntryPoint` / `accessDeniedHandler`, Google `oauth2Login`, role rules (`/api/v1/admin/**` → `ADMIN`, public auth/catalog/Stripe-webhook/observability routes), and `RateLimitFilter` + `JwtAuthenticationFilter`.
  - Added `config/PasswordEncoderConfig.java` providing `BCryptPasswordEncoder(12)` and `AuthenticationManager`.
- **Distributed Rate Limiting (`RateLimitConfig`, `RateLimitFilter`) (uncommitted):**
  - Added `config/RateLimitConfig.java` wiring Lettuce `RedisClient`, `StatefulRedisConnection<String, byte[]>`, and Bucket4j `ProxyManager<String>` (`5m` expiration after refill).
  - Added `security/RateLimitFilter.java` enforcing per-IP token buckets (`15 req/min` on `/api/v1/auth/**`, `120 req/min` on general routes, bypassing `/actuator`, `/swagger-ui`, `/v3/api-docs`) and returning `429` `ProblemDetail` with `Retry-After`.
- **JWT, Cookie & Google OAuth2 Security (`security/`) (uncommitted):**
  - Added `UserPrincipal`, `CustomUserDetailsService`, `JwtTokenProvider`, `JwtAuthenticationFilter`, `CookieUtil`, `CustomOAuth2UserService`, and `OAuth2SuccessHandler`.
- **Auth DTOs, Services & Controller (`dto/auth/`, `services/`, `controllers/`) (uncommitted):**
  - Added records `RegisterRequest`, `LoginRequest`, `RefreshTokenRequest`, `AuthResponse`, and `AuthUserDto`.
  - Added `SessionTokenService` and `AuthService` implementing registration with auto-login, credential login, refresh token rotation with reuse detection, and logout.
  - Added `controllers/AuthController.java` exposing `/api/v1/auth/register`, `/login`, `/refresh`, `/logout`, and `/me`.
- **Global Exception Handling (`exceptions/`) (uncommitted):**
  - Added `ApiException` (factory helpers for `400`, `401`, `403`, `404`, `409`) and `GlobalExceptionHandler` (`@RestControllerAdvice` returning RFC `ProblemDetail` with `errorCode`, `timestamp`, and validation `errors`).

### Key Architectural Decisions
- **Dual Web/Mobile Refresh Token Transport:** Browser clients receive opaque 64-byte refresh tokens in an `HttpOnly`, `SameSite=Strict` cookie (`bazaarly_refresh_token`, `Path=/api/v1/auth`), while `X-Client-Type: mobile` clients also receive `refreshToken` in `AuthResponse` JSON and may submit it via `RefreshTokenRequest`.
- **SHA-256 Token Hashing & Fragment OAuth2 Redirect:** Refresh tokens are persisted only as SHA-256 hex digests in `refresh_tokens.token_hash`; `OAuth2SuccessHandler` passes the short-lived JWT in the URL fragment (`#accessToken=...`) so HTTP server/proxy logs never capture it.
- **Standardized `ProblemDetail` Errors:** Both `@RestControllerAdvice` (`GlobalExceptionHandler`) and security/rate-limit filters (`SecurityConfig`, `RateLimitFilter`) emit `application/problem+json` payloads keyed by machine-readable `errorCode`s.

### Technical Debt, Gaps & TODOs
- **Transaction Rollback on Refresh Reuse / Expiry in `AuthService`:** `AuthService.refreshSession` is `@Transactional` and throws unchecked `ApiException` right after calling `refreshTokenRepository.revokeAllActiveByUserId(user.getId())` (reuse detection) or saving `storedToken.setRevoked(true)` (expired token). By default Spring rolls back unchecked `RuntimeException`s, undoing those revocations unless `noRollbackFor = ApiException.class` or a `REQUIRES_NEW` helper is used.
- **CORS Exposed Header Mismatch:** `SecurityConfig` exposes `"RateLimit-Remaining"`, whereas `RateLimitFilter` writes `"X-Rate-Limit-Remaining"`, preventing browser CORS clients from reading the remaining token count.
- **Filter Double-Registration Risk:** `RateLimitFilter` and `JwtAuthenticationFilter` are `@Component` `OncePerRequestFilter` beans, so Spring Boot also registers them in the global servlet filter chain in addition to `SecurityConfig` (should be disabled via `FilterRegistrationBean` if strict security-chain-only execution is desired).
- **Misleading Method Name in `JwtTokenProvider`:** `JwtTokenProvider.getAccessExpirationMs()` divides by `1000L` and actually returns **seconds** (correctly matching `AuthResponse.expiresInSeconds`, despite the `Ms` suffix).
- **OAuth2 Linking Edge Case:** `CustomOAuth2UserService.linkGoogleAccount` saves `providerId`/`avatarUrl` onto an existing user before `loadUser` checks `if (!user.isActive())`, and keeps `authProvider = LOCAL` for linked local accounts.
- **Remaining Unpopulated Packages & Tests:** `mappers`, `seed` (admin seeder), `services/impl`, `services/dummy`, domain controllers (`categories`, `products`, `cart`, `orders`, `payments`, `reviews`), Cloudinary/Mailpit/Stripe services, `@Cacheable` Redis caching, and `web/` remain pending; no new automated unit/integration tests cover `AuthController` or security filters yet.

---

## [2026-12-14] — JPA Persistence Layer: Entities, Enums, Auditing & Repositories

### Summary of Changes
- **JPA Auditing Configuration (uncommitted):**
  - Added `backend/src/main/java/com/bazaarly/bazaarlybackend/config/JpaAuditingConfig.java` (`@Configuration`, `@EnableJpaAuditing`) to populate entity audit timestamps.
- **JPA Entities & Enums (uncommitted):**
  - Added mapped superclasses `BaseCreatedEntity` (`UUID id` via `GenerationType.UUID`, `@CreatedDate Instant createdAt`) and `BaseAuditableEntity` (`@LastModifiedDate Instant updatedAt`).
  - Added 8 string-mapped enums under `entities/enums/`: `AddressType`, `AuthProvider`, `DiscountType`, `Gender`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`, `UserRole`.
  - Implemented all 12 domain entities under `entities/` matching `V1__init_schema.sql`: `User`, `RefreshToken`, `UserAddress`, `Category`, `Product`, `ProductImage`, `Coupon`, `WishlistItem`, `CartItem`, `Order`, `OrderItem`, `Review`.
- **Spring Data JPA Repositories (uncommitted):**
  - Implemented all 12 repositories under `repositories/`: `UserRepository`, `RefreshTokenRepository`, `UserAddressRepository`, `CategoryRepository`, `ProductRepository`, `ProductImageRepository`, `CouponRepository`, `WishlistItemRepository`, `CartItemRepository`, `OrderRepository`, `OrderItemRepository`, `ReviewRepository`.

### Key Architectural Decisions
- **Split Auditing Hierarchy:** Tables with only `created_at` (`refresh_tokens`, `product_images`, `wishlist_items`) extend `BaseCreatedEntity`; mutable tables extend `BaseAuditableEntity`; immutable line-item snapshots (`order_items`) omit timestamps and define `id` directly.
- **Lazy Associations + Explicit Fetch Graphs:** All `@ManyToOne` associations use `FetchType.LAZY` (aligned with `open-in-view: false`), while hot-path repository queries (`ProductRepository.findWithDetails*`, `OrderRepository.findWithItems*`, `CartItemRepository`, `WishlistItemRepository`) use `@EntityGraph` to avoid N+1 queries.
- **Native GIN Search & Dynamic Filtering:** `ProductRepository` combines `JpaSpecificationExecutor<Product>` for dynamic catalog filters with a native `searchFullText` query matching the PostgreSQL `to_tsvector` GIN index (`idx_products_fulltext_search`) ranked by `ts_rank`.
- **JSONB Mapping via Hibernate 6+ `@JdbcTypeCode`:** `Order.shippingAddressSnapshot` uses `@JdbcTypeCode(SqlTypes.JSON)` mapped to `Map<String, Object>` with `columnDefinition = "jsonb"`.

### Technical Debt, Gaps & TODOs
- **JPQL Unqualified Enum Literal in `OrderRepository`:** `OrderRepository.hasUserPurchasedProduct` uses `o.orderStatus = DELIVERED` instead of a bound `:status` parameter or fully qualified enum name (`com.bazaarly.bazaarlybackend.entities.enums.OrderStatus.DELIVERED`), which can fail Hibernate JPQL validation at startup.
- **`Product` Field Naming Drift:** `Product.discountedPercentage` maps to column `discount_percentage` (minor naming mismatch to account for in future mappers/DTOs), and `@OrderBy("displayOrder ASC ")` contains a trailing whitespace.
- **`@Modifying` & Derived Delete Transaction/Persistence-Context Semantics:** `RefreshTokenRepository` (`revokeAllActiveByUserId`, `deleteExpiredOrRevokedBefore`) and `UserAddressRepository` (`clearDefaultForUser`) omit `clearAutomatically = true` / `flushAutomatically = true`, and derived deletes in `CartItemRepository` / `WishlistItemRepository` will require `@Transactional` in the service layer.
- **Rating Type Conversion:** `ReviewRepository.calculateAverageRatingByProductId` returns `Double`, whereas `Product.averageRating` is `BigDecimal` (`numeric(3,2)`), requiring explicit scaling/rounding when updating product aggregates.
- **Unpopulated Upper Layers:** `controllers`, `dto`, `exceptions`, `mappers`, `security`, `seed`, `services`, and `web/` remain empty/pending, and `BackendApplicationTests` still requires running PostgreSQL/Redis instances to verify `ddl-auto: validate` against `V1__init_schema.sql`.

---

## [2026-12-12] — Initial Baseline: Infrastructure Bootstrap & V1 Database Schema

### Summary of Changes
- **Monorepo & Container Infrastructure (`68ab5b7`):**
  - Created `docker-compose.yml` with `postgres:17-alpine` (`5431:5432`), `redis:7-alpine` (`6379:6379` with AOF persistence), and `axllent/mailpit:latest` (`1025`, `8025`) along with service healthchecks and persistent volumes.
  - Added `.env.example` and `.gitignore` (covering Maven outputs, `.env*`, IDE metadata, and planned Phase B Node/Vite artifacts).
  - Bootstrapped Spring Boot `4.2.0` (Java `25`) backend in `backend/` with Maven wrapper (`mvnw`), WebMVC, Bean Validation, Actuator, JPA, Flyway, Security, OAuth2 Client (Google), JJWT (`0.13.0`), Redis Cache, Bucket4j (`8.23.0`), Spring Mail, Cloudinary (`2.6.0`), SpringDoc OpenAPI (`3.0.1`), and Lombok.
  - Configured `application.yaml`, `AppProperties.java` (`@ConfigurationProperties(prefix = "app")`), `BackendApplication.java` (`@EnableCaching`, `@EnableAsync`, `@ConfigurationPropertiesScan`), and bootstrap `SecurityConfig.java`.
  - Scaffolded backend package directories (`controllers`, `dto`, `entities`, `exceptions`, `mappers`, `repositories`, `security`, `seed`, `services/impl`, `services/dummy`) and `web/` for the frontend.
- **Database Migration (`33407be`):**
  - Added `backend/src/main/resources/db/migration/V1__init_schema.sql` defining 12 PostgreSQL tables (`users`, `refresh_tokens`, `user_addresses`, `categories`, `products`, `product_images`, `coupons`, `wishlist_items`, `cart_items`, `orders`, `order_items`, `reviews`) with UUID primary keys, `CHECK` constraints, partial unique/covering indexes, optimistic locking `version` on `products`, `jsonb` shipping address snapshot on `orders`, and a GIN full-text search index on `products`.
- **Living Documentation:**
  - Created initial `README.md` and modular documentation under `docs/` (`ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_REFERENCE.md`, `FRONTEND_GUIDE.md`, `CHANGELOG.md`).

### Key Architectural Decisions
- **Flyway-First Schema Ownership:** Hibernate is set to `spring.jpa.hibernate.ddl-auto: validate` with `open-in-view: false` and `UTC` JDBC timezone, making Flyway migrations the single source of truth for DDL.
- **Snapshot-Safe Order History:** `orders` and `order_items` store denormalized snapshots (`coupon_code_snapshot`, `shipping_address_snapshot` as `jsonb`, `product_title_snapshot`, `product_image_snapshot`, `unit_price_at_purchase`) and use `ON DELETE RESTRICT` on `orders.user_id` and `order_items.product_id` so historical order records remain intact.
- **Database-Enforced Invariants:** Enforced single default address per user via partial unique index (`uq_user_addresses_single_default`), single review per user/product (`uq_reviews_user_product`), cart quantity bounds (`1..50`), and coupon usage bounds (`used_count <= usage_limit`) directly in PostgreSQL constraints.
- **Token-Hash Refresh Persistence:** `refresh_tokens` stores `token_hash` (not raw tokens) with `device_info` and a partial index on non-revoked expirations.

### Technical Debt, Gaps & TODOs
- **Stripe Configuration Gap:** `.env.example` includes `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, and `orders` supports `STRIPE` and `payment_intent_id`, but neither `backend/pom.xml`, `application.yaml`, nor `AppProperties.java` declares Stripe dependencies or configuration properties yet.
- **Security & CORS Pending:** `SecurityConfig.java` currently only opens Actuator and Swagger/OpenAPI endpoints; it does not yet configure stateless JWT session management, JWT auth filters, `PasswordEncoder`, Google OAuth2 handlers, or CORS for `app.frontendUrl`.
- **Unused Imports in `BackendApplication.java`:** Unused imports for `SecurityAutoConfiguration` and `OAuth2ClientAuthenticationConfigurer` remain in `BackendApplication.java`.
- **Unpopulated Layers:** All domain packages (`entities`, `repositories`, `services`, `controllers`, `dto`, `mappers`, `exceptions`, `security`, `seed`) and the `web/` frontend directory are currently empty.
- **Test Profile Dependency:** `BackendApplicationTests` (`@SpringBootTest`) requires reachable PostgreSQL and Redis instances (or an isolated test profile) to load the application context because Flyway and Redis auto-configuration are active by default.
