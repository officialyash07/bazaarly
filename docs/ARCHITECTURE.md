# Architecture Overview

This document describes the current system architecture, module layout, configuration design, security posture, and planned integration points of Bazaarly based on the implemented codebase.

---

## 1. System Design

Bazaarly is organized as a two-part monorepo backed by containerized stateful infrastructure:

```text
+-------------------+     HTTP/REST + CORS (Auth active)     +-----------------------------------+
|  Frontend (web/)  | -------------------------------------> |   Spring Boot Backend (port 8080) |
|  [Not yet built]  |    CORS: FRONTEND_URL (:5173)          |   Java 25 / Spring Boot 4.2.0     |
+-------------------+                                        +-----------------------------------+
                                                               |        |          |          |
                               +-------------------------------+        |          |          +-----------------------+
                               v                                        v          v                                  v
                 +---------------------------+              +---------------+  +---------------+      +------------------------------+
                 | PostgreSQL 17 (:5431)     |              | Redis 7       |  | Mailpit       |      | External Services            |
                 | Flyway + JPA (validate)   |              | (:6379, AOF)  |  | (:1025 SMTP)  |      | Google OAuth2 (active),      |
                 | 12 tables in V1 migration |              | Rate Limiter  |  | (:8025 Web)   |      | Cloudinary (active), Stripe (pending) |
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
        │   │   │   ├── AppProperties.java      # Typed config record for app.jwt/cloudinary/admin/frontendUrl
        │   │   │   ├── CloudinaryConfig.java   # Cloudinary SDK bean wired from AppProperties.cloudinary
        │   │   │   ├── DataSeeder.java         # CommandLineRunner seeding admin/demo users, catalog & coupons
        │   │   │   ├── JpaAuditingConfig.java  # @EnableJpaAuditing for UTC Instant timestamps
        │   │   │   ├── PasswordEncoderConfig.java # BCryptPasswordEncoder(12) & AuthenticationManager
        │   │   │   ├── PostgresFunctionContributor.java # Registers PostgreSQL fts_match @@ GIN full-text predicate
        │   │   │   ├── RateLimitConfig.java    # Lettuce RedisClient & Bucket4j ProxyManager<String>
        │   │   │   └── SecurityConfig.java     # Stateless filter chain, CORS, OAuth2, RBAC & ProblemDetail handlers
        │   │   ├── controllers/
        │   │   │   ├── AdminCatalogController.java # /api/v1/admin/* (category, product & gallery CRUD + uploads)
        │   │   │   ├── AuthController.java     # /api/v1/auth/* (register, login, refresh, logout, me)
        │   │   │   ├── CatalogController.java  # /api/v1/categories/* & /api/v1/products/* (public catalog)
        │   │   │   ├── UserAddressController.java # /api/v1/users/me/addresses/* (shipping address CRUD & default)
        │   │   │   └── UserController.java     # /api/v1/users/me/* (profile, avatar upload, password change)
        │   │   ├── dto/
        │   │   │   ├── auth/                   # AuthResponse, AuthUserDto, LoginRequest, RefreshTokenRequest, RegisterRequest
        │   │   │   ├── catalog/                # CategoryRequest/Response, ProductRequest/Summary/DetailResponse, ProductImageDto, PageResponse
        │   │   │   └── user/                   # UserProfileResponse, UpdateProfileRequest, ChangePasswordRequest, AddressRequest/Response
        │   │   ├── entities/                   # JPA mapped superclasses & 12 domain entities
        │   │   │   └── enums/                  # 8 domain enums (UserRole, OrderStatus, etc.)
        │   │   ├── exceptions/
        │   │   │   ├── ApiException.java       # Typed HTTP status + errorCode runtime exception
        │   │   │   └── GlobalExceptionHandler.java # @RestControllerAdvice returning RFC ProblemDetail
        │   │   ├── mappers/                    # [Scaffolded] Entity <-> DTO mappers
        │   │   ├── repositories/               # 12 Spring Data JPA repositories (+ FTS)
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
        │   │       ├── AuthService.java        # Register, login, refresh rotation + reuse detection, logout
        │   │       ├── CatalogService.java     # Storefront catalog queries, admin CRUD, pricing, slugs & Cloudinary media
        │   │       ├── CloudinaryService.java  # Image validation, upload & cleanup (with local placeholder fallback)
        │   │       ├── SessionTokenService.java # Access/refresh token issuance, DB persistence & cookie/mobile output
        │   │       └── UserService.java        # Profile updates, avatar replacement, password change & address book
        │   └── resources/
        │       ├── META-INF/services/
        │       │   └── org.hibernate.boot.model.FunctionContributor # SPI registration for PostgresFunctionContributor
        │       ├── application.yaml            # Main Spring configuration
        │       └── db/migration/
        │           └── V1__init_schema.sql     # Initial PostgreSQL schema (12 tables)
        └── test/java/com/bazaarly/bazaarlybackend/
            └── BackendApplicationTests.java    # Basic @SpringBootTest context-load test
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
  - **Public (`permitAll`):** `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/auth/logout`, `/oauth2/**`, `/login/oauth2/**`, `/api/v1/webhooks/stripe`, `/actuator/health`, `/actuator/info`, `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`, plus `GET /api/v1/categories/**` and `GET /api/v1/products/**`.
  - **Admin Only (`hasRole("ADMIN")`):** `/api/v1/admin/**`.
  - **Authenticated:** All other requests (including `GET /api/v1/auth/me`).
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
| **Cloudinary** | Product, category, and user avatar image storage (`cloudinary-http5 2.6.0`) | Implemented via `CloudinaryConfig` & `CloudinaryService` (`bazaarly/<folder>`, JPEG/PNG/WebP `<= 5 MB`, delete helper, and `placehold.co` fallback when `cloudName` is blank or starts with `your_`). Active on user avatars (`avatars`), category banners (`categories`), and product thumbnails/gallery images (`products`). | `CloudinaryConfig.java`, `CloudinaryService.java`, `AppProperties.java` (`CLOUDINARY_*`) |
| **Stripe** | Card/online payment gateway (`STRIPE` payment method in `orders` table) | Placeholders (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) exist in `.env.example`, `/api/v1/webhooks/stripe` is permitted in `SecurityConfig`, and `orders.payment_intent_id` exists in SQL; **no Stripe Maven dependency, YAML binding, or webhook code exists yet**. | `.env.example`, `SecurityConfig.java` |
| **Redis + Bucket4j** | Distributed rate limiting & response caching (`bucket4j_jdk17-lettuce`) | Rate limiting active via `RateLimitConfig` & `RateLimitFilter`; `@Cacheable` domain caching still pending. | `docker-compose.yml`, `RateLimitConfig.java`, `RateLimitFilter.java` |
| **Mailpit (SMTP)** | Local email testing for async transactional notifications | Container (`1025`/`8025`) & `spring.mail` configured; mail templates/services pending. | `docker-compose.yml`, `application.yaml` |
