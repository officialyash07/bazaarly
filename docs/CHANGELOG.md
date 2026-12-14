# Changelog

All notable changes to Bazaarly are documented in this file.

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
