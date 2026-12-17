# Architecture Overview

This document describes the current system architecture, module layout, configuration design, security posture, and planned integration points of Bazaarly based on the implemented codebase.

---

## 1. System Design

Bazaarly is organized as a two-part monorepo backed by containerized stateful infrastructure:

```text
+-------------------+     HTTP/REST + CORS (Auth active)     +-----------------------------------+
|  Frontend (web/)  | -------------------------------------> |   Spring Boot Backend (port 8080) |
|  React 19 + Vite  |    CORS: FRONTEND_URL (:5173)          |   Java 25 / Spring Boot 4.2.0     |
+-------------------+                                        +-----------------------------------+
                                                               |        |          |          |
                               +-------------------------------+        |          |          +-----------------------+
                               v                                        v          v                                  v
                 +---------------------------+              +---------------+  +---------------+      +------------------------------+
                 | PostgreSQL 17 (:5431)     |              | Redis 7       |  | Mailpit       |      | External Services            |
                 | Flyway + JPA (validate)   |              | (:6379, AOF)  |  | (:1025 SMTP)  |      | Google OAuth2 (active),      |
                 | 12 tables in V1 migration |              | Rate Limiter  |  | (:8025 Web)   |      | Cloudinary & Stripe (active) |
                 +---------------------------+              +---------------+  +---------------+      +------------------------------+
```

### Runtime Characteristics (`BackendApplication.java` & `application.yaml`)
- **Application Entrypoint:** `com.bazaarly.bazaarlybackend.BackendApplication` enables:
  - `@ConfigurationPropertiesScan` (binds `AppProperties` to `app.*`)
  - `@EnableCaching` (backed by `spring.cache.type: redis`)
  - `@EnableAsync` (intended for non-blocking tasks such as transactional email dispatch)
- **Persistence Strategy:**
  - `spring.jpa.open-in-view: false` (prevents lazy loading in the web layer)
  - `spring.jpa.hibernate.ddl-auto: validate` (Hibernate validates entities strictly against Flyway-managed tables)
  - `spring.jpa.properties.hibernate.jdbc.time_zone: UTC`
  - `JpaAuditingConfig` (`@EnableJpaAuditing`) populates `@CreatedDate` (`createdAt`) and `@LastModifiedDate` (`updatedAt`) on auditing base superclasses
  - HikariCP connection pool (`maximum-pool-size: 20`, `minimum-idle: 5`)
- **Multipart Upload Limits:** `max-file-size: 5MB`, `max-request-size: 10MB`

---

## 2. Folder Structure

```text
bazaarly/
├── .env.example                                # Template for local env variables
├── .gitignore                                  # Ignores target/, .env, IDE files, node_modules/, dist/
├── docker-compose.yml                          # PostgreSQL 17, Redis 7, Mailpit containers
└── backend/
    ├── pom.xml                                 # Maven dependencies & Spring Boot 4.2.0 parent
    ├── mvnw / mvnw.cmd                         # Maven wrapper scripts
    └── src/
        ├── main/
        │   ├── java/com/bazaarly/bazaarlybackend/
        │   │   ├── BackendApplication.java     # Main entrypoint (@EnableCaching, @EnableAsync)
        │   │   ├── config/
        │   │   │   ├── AppProperties.java      # Typed config record for app.jwt/cloudinary/admin/stripe/frontendUrl
        │   │   │   ├── CloudinaryConfig.java   # Cloudinary SDK bean wired from AppProperties.cloudinary
        │   │   │   ├── DataSeeder.java         # CommandLineRunner seeding admin/demo users, catalog & coupons
        │   │   │   ├── JpaAuditingConfig.java  # @EnableJpaAuditing for UTC Instant timestamps
        │   │   │   ├── PasswordEncoderConfig.java # BCryptPasswordEncoder(12) & AuthenticationManager
        │   │   │   ├── PostgresFunctionContributor.java # Registers PostgreSQL fts_match @@ GIN full-text predicate
        │   │   │   ├── RateLimitConfig.java    # Lettuce RedisClient & Bucket4j ProxyManager<String>
        │   │   │   └── SecurityConfig.java     # Stateless filter chain, CORS, OAuth2, RBAC & ProblemDetail handlers
        │   │   ├── controllers/
        │   │   │   ├── AdminCatalogController.java # /api/v1/admin/{categories,products}/* (catalog CRUD + uploads)
        │   │   │   ├── AdminCouponController.java # /api/v1/admin/coupons/* (promo coupon CRUD & status)
        │   │   │   ├── AdminDashboardController.java # /api/v1/admin/dashboard (revenue, counts, alerts, top sellers)
        │   │   │   ├── AdminOrderController.java # /api/v1/admin/orders/* (order list, detail & status transitions)
        │   │   │   ├── AuthController.java     # /api/v1/auth/* (register, login, refresh, logout, me)
        │   │   │   ├── CartController.java     # /api/v1/cart/* (cart CRUD & atomic guest cart merge)
        │   │   │   ├── CatalogController.java  # /api/v1/categories/* & /api/v1/products/* (public catalog)
        │   │   │   ├── CouponController.java   # /api/v1/coupons/{active,validate} (public active list + validation)
        │   │   │   ├── LocationController.java # /api/v1/locations/* (CountryStateCity & Nominatim pincode proxy)
        │   │   │   ├── OrderController.java    # /api/v1/orders/* (checkout, history, details, cancellation)
        │   │   │   ├── ReviewController.java   # /api/v1/products/*/reviews & /api/v1/reviews/*
        │   │   │   ├── StripeWebhookController.java # /api/v1/webhooks/stripe (Stripe PaymentIntent webhooks)
        │   │   │   ├── UserAddressController.java # /api/v1/users/me/addresses/* (shipping address CRUD & default)
        │   │   │   ├── UserController.java     # /api/v1/users/me/* (profile, avatar upload, password change)
        │   │   │   └── WishlistController.java # /api/v1/wishlist/* (wishlist CRUD, merge & move-to-cart)
        │   │   ├── dto/
        │   │   │   ├── admin/                  # DashboardSummaryResponse, TopSellingProductDto
        │   │   │   ├── auth/                   # AuthResponse, AuthUserDto, LoginRequest, RefreshTokenRequest, RegisterRequest
        │   │   │   ├── cart/                   # CartItemRequest/Response, CartResponse, MergeCartRequest, UpdateCartItemRequest
        │   │   │   ├── catalog/                # CategoryRequest/Response, ProductRequest/Summary/DetailResponse, ProductImageDto, PageResponse
        │   │   │   ├── coupon/                 # CouponRequest/Response, CouponValidationResponse, ValidateCouponRequest
        │   │   │   ├── order/                  # PlaceOrderRequest, CancelOrderRequest, UpdateOrderStatusRequest, OrderResponse/Summary/Item
        │   │   │   ├── review/                 # ReviewRequest, ReviewResponse
        │   │   │   ├── user/                   # UserProfileResponse, UpdateProfileRequest, ChangePasswordRequest, AddressRequest/Response
        │   │   │   └── wishlist/               # MergeWishlistRequest, WishlistItemResponse
        │   │   ├── entities/                   # JPA mapped superclasses & 12 domain entities
        │   │   │   └── enums/                  # 8 domain enums (UserRole, OrderStatus, etc.)
        │   │   ├── exceptions/
        │   │   │   ├── ApiException.java       # Typed HTTP status + errorCode runtime exception
        │   │   │   └── GlobalExceptionHandler.java # @RestControllerAdvice returning RFC ProblemDetail
        │   │   ├── mappers/                    # [Scaffolded] Entity <-> DTO mappers
        │   │   ├── repositories/               # 12 Spring Data JPA repositories (+ FTS & atomic stock/coupon updates)
        │   │   │   └── spec/
        │   │   │       └── ProductSpecification.java # Dynamic Criteria API catalog filter & category join fetch
        │   │   ├── security/
        │   │   │   ├── CookieUtil.java         # HttpOnly Strict refresh cookie (bazaarly_refresh_token)
        │   │   │   ├── CustomOAuth2UserService.java # Google OAuth2 user lookup/auto-link/creation
        │   │   │   ├── CustomUserDetailsService.java # Email & UUID UserPrincipal loader
        │   │   │   ├── JwtAuthenticationFilter.java # Bearer JWT extraction & SecurityContext population
        │   │   │   ├── JwtTokenProvider.java   # JJWT HS signing/parsing & SHA-256 refresh token hashing
        │   │   │   ├── OAuth2SuccessHandler.java # Issues tokens & redirects with #accessToken fragment
        │   │   │   ├── RateLimitFilter.java    # Bucket4j IP rate limiter (auth vs general tiers)
        │   │   │   └── UserPrincipal.java      # Unified UserDetails + OAuth2User principal
        │   │   ├── seed/                       # [Scaffolded] Startup data seeders
        │   │   └── services/
        │   │       ├── AdminDashboardService.java # Revenue, order status counts, low-stock & top-selling analytics
        │   │       ├── AuthService.java        # Register, login, refresh rotation + reuse detection, logout
        │   │       ├── CartService.java        # Persistent cart CRUD, stock caps & atomic guest merge
        │   │       ├── CatalogService.java     # Storefront catalog queries, admin CRUD, pricing, slugs & Cloudinary media
        │   │       ├── CloudinaryService.java  # Image validation, upload & cleanup (with local placeholder fallback)
        │   │       ├── CouponService.java      # Promo coupon validation, discount calculation & admin CRUD
        │   │       ├── OrderService.java       # Transactional checkout, stock/coupon locking, state machine & cancellation
        │   │       ├── PaymentService.java     # Stripe PaymentIntent RestClient & HMAC-SHA256 webhook handler
        │   │       ├── ReviewService.java      # Verified-purchase reviews & product rating/count recalculation
        │   │       ├── SessionTokenService.java # Access/refresh token issuance, DB persistence & cookie/mobile output
        │   │       ├── UserService.java        # Profile updates, avatar replacement, password change & address book
        │   │       └── WishlistService.java    # Idempotent wishlist CRUD, guest merge & move-to-cart
        │   └── resources/
        │       ├── META-INF/services/
        │       │   └── org.hibernate.boot.model.FunctionContributor # SPI registration for PostgresFunctionContributor
        │       ├── application.yaml            # Main Spring configuration
        │       └── db/migration/
        │           └── V1__init_schema.sql     # Initial PostgreSQL schema (12 tables)
        └── test/java/com/bazaarly/bazaarlybackend/
            ├── BackendApplicationTests.java    # Basic @SpringBootTest context-load test
            ├── security/
            │   └── AdminRbacSecurityTest.java  # MockMvc RBAC & public/webhook security tests
            └── services/
                ├── CartServiceTest.java        # Mockito unit tests for CartService merge & stock checks
                ├── CouponServiceTest.java      # Mockito unit tests for CouponService validation & caps
                └── OrderServiceTest.java       # Mockito unit tests for OrderService checkout, cancel & transitions
└── web/                                        # [Empty] Planned frontend workspace
```

---

## 3. Authentication & Authorization Flow

### Security Filter Chain & CORS (`SecurityConfig.java`, `PasswordEncoderConfig.java`)
`SecurityConfig.securityFilterChain(HttpSecurity)` enables `@EnableWebSecurity` and `@EnableMethodSecurity` with stateless session management:
- **Session & CSRF:** `SessionCreationPolicy.STATELESS`; CSRF disabled (`AbstractHttpConfigurer::disable`).
- **Password & Auth Manager:** `PasswordEncoderConfig` registers `BCryptPasswordEncoder(12)` and exposes `AuthenticationManager`.
- **CORS (`corsConfigurationSource`):** Allows `appProperties.frontendUrl()`, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, headers `Authorization, Content-Type, X-Client-Type, X-Requested-With`, exposed headers `RateLimit-Remaining, Retry-After` (note: `RateLimitFilter` emits `X-Rate-Limit-Remaining`), `allowCredentials: true`, and `maxAge: 3600s`.
- **Filter Ordering:** Registers `RateLimitFilter` and `JwtAuthenticationFilter` before `UsernamePasswordAuthenticationFilter`.
- **Route Authorization:**
  - **Public (`permitAll`):** `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/auth/logout`, `/oauth2/**`, `/login/oauth2/**`, `/api/v1/webhooks/stripe`, `/actuator/health`, `/actuator/info`, `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`, plus `GET /api/v1/categories/**` and `GET /api/v1/products/**` (which also covers `GET /api/v1/products/{slug}/reviews`).
  - **Admin Only (`hasRole("ADMIN")`):** `/api/v1/admin/**` (covering `AdminCatalogController`, `AdminCouponController`, `AdminOrderController`, and `AdminDashboardController`).
  - **Authenticated:** All other requests (including `GET /api/v1/auth/me`, `/api/v1/users/**`, `/api/v1/cart/**`, `/api/v1/wishlist/**`, `POST /api/v1/coupons/validate`, `/api/v1/orders/**`, `POST /api/v1/products/{productId}/reviews`, and `/api/v1/reviews/**`).
- **Security Error Handling:** Custom `authenticationEntryPoint` (`401 AUTHENTICATION_REQUIRED`) and `accessDeniedHandler` (`403 ACCESS_DENIED`) write `application/problem+json` directly to the response.

### Stateless JWT & Refresh Token Rotation (`JwtTokenProvider`, `SessionTokenService`, `AuthService`)
1. **Access Tokens:** Signed via JJWT (`0.13.0`) using HMAC-SHA from `app.jwt.secret` (decoded from Base64 with UTF-8 fallback). Claims include `sub` (user UUID), `email`, `role`, `iat`, and `exp` (`app.jwt.access-expiration-ms`). `JwtAuthenticationFilter` parses `Authorization: Bearer <token>`, loads `UserPrincipal` via `CustomUserDetailsService.loadUserById`, verifies `isEnabled()`, and populates `SecurityContextHolder`.
2. **Opaque Refresh Tokens & Cookie/Mobile Transport:** `JwtTokenProvider.generateOpaqueRefreshToken()` creates 64 random bytes (`SecureRandom`, URL-safe Base64) and hashes them with SHA-256 hex before storing in `refresh_tokens.token_hash` alongside truncated `User-Agent` (`device_info`, max 250 chars).
   - **Web clients (default):** `CookieUtil` sets `bazaarly_refresh_token` (`HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure=${COOKIE_SECURE}`) and omits `refreshToken` from the JSON response (`@JsonInclude(NON_NULL)`).
   - **Mobile clients (`X-Client-Type: mobile`):** `SessionTokenService` also returns `refreshToken` in the JSON body; `/refresh` and `/logout` accept the token from either the cookie or request body.
3. **Rotation & Reuse Detection:** `AuthService.refreshSession` invalidates the presented token and issues a fresh pair. If an already-revoked token is presented, `AuthService` calls `refreshTokenRepository.revokeAllActiveByUserId(...)`, clears the cookie, and throws `401 REFRESH_TOKEN_REUSED` (see `CHANGELOG.md` regarding transaction rollback semantics on unchecked `ApiException`).

### Google OAuth2 Sign-In (`CustomOAuth2UserService`, `OAuth2SuccessHandler`)
1. Spring Security routes `/oauth2/authorization/google` and `/login/oauth2/code/google` using `spring.security.oauth2.client.registration.google` (`email`, `profile`).
2. `CustomOAuth2UserService.loadUser` normalizes the Google `email`, links `providerId` / `avatarUrl` if an account with that email already exists, or creates a new active `CUSTOMER` (`AuthProvider.GOOGLE`), blocking inactive users (`account_disabled`).
3. `OAuth2SuccessHandler` issues JWT + refresh cookie via `SessionTokenService` and redirects to `${FRONTEND_URL}/oauth2/callback#accessToken=<jwt>` (fragment avoids server/proxy access logs).

### Startup Data Seeding (`DataSeeder`)
- `config/DataSeeder.java` implements `CommandLineRunner` (`@Transactional`) and idempotently seeds baseline development data when missing:
  - **Users & Addresses:** Creates `admin@bazaarly.com` (`ADMIN`) and `demo@bazaarly.com` (`CUSTOMER`, with 2 `UserAddress` entries) if those emails do not exist.
  - **Catalog & Coupons:** When `categories` is empty, seeds 5 active categories, 12 active products, and (when `coupons` is empty) 2 active coupons (`WELCOME10`, `BAZAAR500`).
- **Pending Wiring:** `AppProperties.Admin` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`) is bound in `application.yaml`, but `DataSeeder` currently uses hardcoded credentials rather than reading `AppProperties.Admin`, and the `seed/` package remains empty.

### Catalog Search, Pricing & Media Design (`CatalogService`, `ProductSpecification`)
- **Public vs. Admin Access Control:** `CatalogController` serves read-only storefront endpoints under `/api/v1/categories/**` and `/api/v1/products/**` (`permitAll` in `SecurityConfig`). `AdminCatalogController` is protected by both URL-level `hasRole("ADMIN")` on `/api/v1/admin/**` and class-level `@PreAuthorize("hasRole('ADMIN')")`.
- **Dynamic Filtering & Pagination (`ProductSpecification`, `PostgresFunctionContributor`):** `CatalogService` composes JPA `Specification<Product>` predicates (`query` using PostgreSQL `fts_match` `to_tsvector`/`plainto_tsquery` `@@` against the `idx_products_fulltext_search` GIN index plus exact uppercase `sku` lookup against `uq_products_sku`; `categorySlug`; `brand`; `minPrice`/`maxPrice` on `discountedPrice`; `minRating`; `inStockOnly`; `activeOnly`) with `root.fetch("category", JoinType.INNER)` on non-count queries, clamping `page >= 0` and `size` to `1..50` and mapping sort keys (`newest`, `price_asc`, `price_desc`, `rating`, `discount`).
- **Slugification, SKU Normalization & Derived Fields:** `CatalogService` normalizes SKUs to uppercase, generates NFD-normalized ASCII slugs with numeric collision suffixes (`-2`, `-3`, ...), computes `discountedPrice` server-side (`price - round(price * discountPct / 100, 2)` floored at `0.00`), and derives `stockStatus` (`OUT_OF_STOCK`, `LOW_STOCK`, `IN_STOCK`).
- **Cloudinary Catalog Media:** Category banners upload to `bazaarly/categories`, while product thumbnails and up to `8` gallery images per product (`MAX_GALLERY_IMAGES_PER_PRODUCT = 8`) upload to `bazaarly/products`, deleting replaced or removed Cloudinary assets via `CloudinaryService.deleteImage` inside a `TransactionSynchronization.afterCommit` callback.

### Cart, Checkout, Order State Machine, Payments & Reviews
- **Cart & Wishlist Guest Merge (`CartService`, `WishlistService`):** `CartService` enforces `MAX_CART_ITEM_QUANTITY = 50` and live product/category availability; `POST /api/v1/cart/merge` and `POST /api/v1/wishlist/merge` skip unavailable/inactive items and cap merged cart quantities at `min(stockQuantity, 50)`. `WishlistService.moveToCart` delegates to `CartService.addItem(..., 1)` and deletes the wishlist row atomically.
- **Transactional Checkout & Atomic Concurrency (`OrderService`, `CouponService`):** `OrderService.placeOrder` snapshots the selected `UserAddress` into `shipping_address_snapshot` (`jsonb`), generates `BZ-<year>-<8-char-UUID>` order numbers, atomically reserves inventory via `ProductRepository.decrementStockIfAvailable` (`409 INSUFFICIENT_STOCK` on contention), validates and atomically increments coupons via `CouponRepository.incrementUsedCountIfAvailable` (`409 COUPON_USAGE_LIMIT_REACHED`), persists immutable `OrderItem` price/title/image snapshots, clears `cart_items`, and initializes orders as `CONFIRMED` (`COD`) or `PENDING_PAYMENT` (`STRIPE`).
- **Order State Machine & Stock Restoration:** Customer cancellations (`POST /api/v1/orders/{orderNumber}/cancel`) are allowed in `PENDING_PAYMENT`, `CONFIRMED`, or `PROCESSING`. Admin transitions (`PATCH /api/v1/admin/orders/{orderNumber}/status`) enforce `ALLOWED_TRANSITIONS`:
  - `PENDING_PAYMENT` → `CONFIRMED | CANCELLED`
  - `CONFIRMED` → `PROCESSING | SHIPPED | CANCELLED`
  - `PROCESSING` → `SHIPPED | CANCELLED`
  - `SHIPPED` → `DELIVERED`
  - `DELIVERED` / `CANCELLED` → terminal (`Set.of()`)
  - Cancelling restores item stock via `ProductRepository.restoreStock` and flips `PAID` orders to `REFUNDED` locally; marking a `COD` order `DELIVERED` transitions `PENDING` payment status to `PAID`.
- **Stripe PaymentIntents & Webhook Idempotency (`PaymentService`, `StripeWebhookController`):** `PaymentService.createPaymentIntent` posts `amount` (minor units, `currency=inr`) via Spring `RestClient` to `https://api.stripe.com/v1/payment_intents` (falling back to `pi_dev_*` IDs when `app.stripe.secretKey` starts with `sk_test_placeholder`). `POST /api/v1/webhooks/stripe` verifies `Stripe-Signature` (`t=...,v1=...`) with HMAC-SHA256 against `app.stripe.webhookSecret` (skipping missing headers only in placeholder mode) and idempotently handles `payment_intent.succeeded` (`PAID` + `CONFIRMED`) and `payment_intent.payment_failed` / `payment_intent.canceled` (`FAILED` + `CANCELLED` + stock restoration).
- **Verified-Purchase Reviews & Admin Analytics (`ReviewService`, `AdminDashboardService`):** `ReviewService` checks `OrderRepository.hasUserPurchasedProduct` (`DELIVERED` orders) to flag `verifiedPurchase`, enforces owner-only updates/deletes, and recalculates `Product.reviewCount` and `Product.averageRating` (`scale(2, HALF_UP)`). `AdminDashboardService` aggregates `sumPaidRevenue()`, order counts across all `OrderStatus` values, `findLowStockProducts()`, and top 5 selling non-cancelled products.

---

## 4. Rate Limiting, Error Handling & Third-Party Integrations

### Distributed Rate Limiting (`RateLimitConfig`, `RateLimitFilter`)
- Uses Bucket4j (`8.23.0`) backed by Lettuce (`StatefulRedisConnection<String, byte[]>`) with 5-minute refill expiration (`ExpirationAfterWriteStrategy`).
- Skips `/actuator`, `/swagger-ui`, and `/v3/api-docs`.
- Keys buckets by client IP (first IP in `X-Forwarded-For`, falling back to `request.getRemoteAddr()`):
  - **Auth endpoints (`/api/v1/auth/**`):** `rl:auth:<ip>` — **15 requests / minute** (greedy refill).
  - **General endpoints:** `rl:api:<ip>` — **120 requests / minute** (greedy refill).
- Sets `X-Rate-Limit-Remaining` on evaluated requests; returns `429 Too Many Requests` (`application/problem+json`, `RATE_LIMIT_EXCEEDED`) with `Retry-After` header when exhausted.

### Standardized Exception Handling (`ApiException`, `GlobalExceptionHandler`)
- `@RestControllerAdvice` (`GlobalExceptionHandler`) formats exceptions as RFC `ProblemDetail` (`application/problem+json`) with `type` (`https://bazaarly.com/errors/...`), `title`, `status`, `detail`, `instance`, `errorCode`, and `timestamp`:
  - `ApiException` → mapped status + custom `errorCode`
  - `MethodArgumentNotValidException` → `400 VALIDATION_FAILED` + `errors` field map
  - `BadCredentialsException` / `AuthenticationException` → `401 INVALID_CREDENTIALS`
  - `AccessDeniedException` → `403 ACCESS_DENIED`
  - `ObjectOptimisticLockingFailureException` → `409 CONCURRENT_MODIFICATION`
  - `Exception` → `500 INTERNAL_SERVER_ERROR`

### Third-Party Integrations & Infrastructure

| Integration | Purpose | Current State | Configuration Location |
| --- | --- | --- | --- |
| **Google OAuth2** | Social sign-in (`email`, `profile`) | Implemented via `CustomOAuth2UserService` & `OAuth2SuccessHandler` | `application.yaml`, `SecurityConfig.java` |
| **Cloudinary** | Product, category, and user avatar image storage (`cloudinary-http5 2.6.0`) | Implemented via `CloudinaryConfig` & `CloudinaryService` (`bazaarly/<folder>`, JPEG/PNG/WebP `<= 5 MB`, delete helper, and `placehold.co` fallback when `cloudName` or `apiKey` is blank or starts with `your_` / `placeholder`). Active on user avatars (`avatars`), category banners (`categories`), and product thumbnails/gallery images (`products`). | `CloudinaryConfig.java`, `CloudinaryService.java`, `AppProperties.java` (`CLOUDINARY_*`) |
| **Stripe** | Card/online payment gateway (`STRIPE` payment method in `orders` table) | Implemented via `PaymentService` & `StripeWebhookController` using Spring `RestClient` (`PaymentIntents`, `currency=inr`) and HMAC-SHA256 `Stripe-Signature` verification, with local `pi_dev_` fallback when `app.stripe.*` uses placeholder values (`sk_test_placeholder` / `whsec_placeholder`). | `AppProperties.java`, `application.yaml`, `PaymentService.java`, `StripeWebhookController.java`, `SecurityConfig.java` |
| **Redis + Bucket4j** | Distributed rate limiting & response caching (`bucket4j_jdk17-lettuce`) | Rate limiting active via `RateLimitConfig` & `RateLimitFilter`; `@Cacheable` domain caching still pending. | `docker-compose.yml`, `RateLimitConfig.java`, `RateLimitFilter.java` |
| **Mailpit (SMTP)** | Local email testing for async transactional notifications | Container (`1025`/`8025`) & `spring.mail` configured; mail templates/services pending. | `docker-compose.yml`, `application.yaml` |
