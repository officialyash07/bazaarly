# Database Schema

Database schema managed by Flyway (`backend/src/main/resources/db/migration/V1__init_schema.sql`) on **PostgreSQL 17**. Hibernate is configured with `ddl-auto: validate`, and all 12 tables are now mapped to JPA entities in `entities/` with Spring Data repositories in `repositories/` and auditing enabled via `JpaAuditingConfig`.

All 12 tables use `uuid` primary keys generated via `gen_random_uuid()` and UTC `timestamp with time zone` (`timestamptz`) audit timestamps.

---

## Relationship Overview

| Relationship | Cardinality | Foreign Key & Delete Behavior | Notes |
| --- | --- | --- | --- |
| `users` → `refresh_tokens` | `1:N` | `refresh_tokens.user_id` → `users.id` (`ON DELETE CASCADE`) | Multi-device session tracking |
| `users` → `user_addresses` | `1:N` | `user_addresses.user_id` → `users.id` (`ON DELETE CASCADE`) | Max 1 `is_default = true` per user via partial unique index |
| `categories` → `categories` | `1:N` | `categories.parent_id` → `categories.id` (`ON DELETE SET NULL`) | Self-referential category hierarchy |
| `categories` → `products` | `1:N` | `products.category_id` → `categories.id` (`ON DELETE RESTRICT`) | Prevents deleting categories that still hold products |
| `products` → `product_images` | `1:N` | `product_images.product_id` → `products.id` (`ON DELETE CASCADE`) | Ordered product gallery images |
| `users` ↔ `products` (`wishlist_items`) | `M:N` | `user_id` → `users.id` (`CASCADE`), `product_id` → `products.id` (`CASCADE`) | Unique `(user_id, product_id)` |
| `users` ↔ `products` (`cart_items`) | `M:N` | `user_id` → `users.id` (`CASCADE`), `product_id` → `products.id` (`CASCADE`) | Unique `(user_id, product_id)`, quantity `1..50` |
| `users` → `orders` | `1:N` | `orders.user_id` → `users.id` (`ON DELETE RESTRICT`) | Preserves order history |
| `coupons` → `orders` | `1:N` | `orders.coupon_id` → `coupons.id` (`ON DELETE SET NULL`) | Code snapshot preserved in `coupon_code_snapshot` |
| `orders` → `order_items` | `1:N` | `order_items.order_id` → `orders.id` (`ON DELETE CASCADE`) | Snapshots title, image, and unit price at purchase |
| `products` → `order_items` | `1:N` | `order_items.product_id` → `products.id` (`ON DELETE RESTRICT`) | Prevents deleting ordered products |
| `users` / `products` / `orders` → `reviews` | `1:N` | `user_id`, `product_id` (`CASCADE`); `order_id` (`SET NULL`) | Unique `(user_id, product_id)` (1 review per user per product) |

---

## Tables

### 1. `users`
Stores local email/password and Google OAuth2 accounts.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `full_name` | `varchar(120)` | NO | — | |
| `email` | `varchar(255)` | NO | — | `UNIQUE` (`uq_users_email`) |
| `password_hash` | `varchar(255)` | YES | — | Nullable for Google OAuth2 accounts |
| `phone_number` | `varchar(20)` | YES | — | |
| `date_of_birth` | `date` | YES | — | |
| `gender` | `varchar(20)` | YES | — | `CHECK` in `('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY')` |
| `avatar_url` | `text` | YES | — | |
| `avatar_public_id` | `varchar(255)` | YES | — | Cloudinary public ID |
| `auth_provider` | `varchar(20)` | NO | `'LOCAL'` | `CHECK` in `('LOCAL', 'GOOGLE')` |
| `provider_id` | `varchar(255)` | YES | — | External OAuth2 subject ID |
| `role` | `varchar(20)` | NO | `'CUSTOMER'` | `CHECK` in `('CUSTOMER', 'ADMIN')` |
| `is_active` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_users_role_active` on `(role, is_active)`

---

### 2. `refresh_tokens`
Supports multi-device sessions and instant token revocation.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `user_id` | `uuid` | NO | — | `FK -> users(id) ON DELETE CASCADE` |
| `token_hash` | `varchar(255)` | NO | — | `UNIQUE` (`uq_refresh_tokens_hash`) |
| `device_info` | `varchar(255)` | YES | — | |
| `expires_at` | `timestamptz` | NO | — | |
| `revoked` | `boolean` | NO | `false` | |
| `created_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_refresh_tokens_user_id` on `(user_id)`
- `idx_refresh_tokens_expires_at` on `(expires_at) WHERE revoked = false` (partial index)

---

### 3. `user_addresses`
Multi-address book per user with at most one default address enforced at the database level.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `user_id` | `uuid` | NO | — | `FK -> users(id) ON DELETE CASCADE` |
| `recipient_name` | `varchar(120)` | NO | — | |
| `phone_number` | `varchar(20)` | NO | — | |
| `address_line1` | `varchar(255)` | NO | — | |
| `address_line2` | `varchar(255)` | YES | — | |
| `landmark` | `varchar(255)` | YES | — | |
| `city` | `varchar(100)` | NO | — | |
| `state` | `varchar(100)` | NO | — | |
| `pincode` | `varchar(12)` | NO | — | |
| `country` | `varchar(80)` | NO | `'India'` | |
| `address_type` | `varchar(20)` | NO | `'HOME'` | `CHECK` in `('HOME', 'WORK', 'OTHER')` |
| `is_default` | `boolean` | NO | `false` | |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_user_addresses_user_id` on `(user_id)`
- `uq_user_addresses_single_default` (`UNIQUE`) on `(user_id) WHERE is_default = true`

---

### 4. `categories`
Hierarchical multi-category product taxonomy.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `name` | `varchar(100)` | NO | — | `UNIQUE` (`uq_categories_name`) |
| `slug` | `varchar(120)` | NO | — | `UNIQUE` (`uq_categories_slug`) |
| `description` | `text` | YES | — | |
| `image_url` | `text` | YES | — | |
| `image_public_id` | `varchar(255)` | YES | — | Cloudinary public ID |
| `parent_id` | `uuid` | YES | — | `FK -> categories(id) ON DELETE SET NULL` |
| `is_active` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_categories_parent_id` on `(parent_id)`

---

### 5. `products`
Core catalog table with optimistic locking (`version`), pricing/discount invariants, ratings, and full-text search.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `category_id` | `uuid` | NO | — | `FK -> categories(id) ON DELETE RESTRICT` |
| `sku` | `varchar(64)` | NO | — | `UNIQUE` (`uq_products_sku`) |
| `title` | `varchar(255)` | NO | — | |
| `slug` | `varchar(280)` | NO | — | `UNIQUE` (`uq_products_slug`) |
| `brand` | `varchar(100)` | YES | — | |
| `description` | `text` | NO | — | |
| `price` | `numeric(12,2)` | NO | — | `CHECK (price >= 0)` |
| `discount_percentage` | `numeric(5,2)` | NO | `0.00` | `CHECK (discount_percentage >= 0 AND discount_percentage <= 100)` |
| `discounted_price` | `numeric(12,2)` | NO | — | `CHECK (discounted_price >= 0 AND discounted_price <= price)` |
| `stock_quantity` | `integer` | NO | `0` | `CHECK (stock_quantity >= 0)` |
| `low_stock_threshold` | `integer` | NO | `5` | |
| `thumbnail_url` | `text` | YES | — | |
| `thumbnail_public_id` | `varchar(255)` | YES | — | Cloudinary public ID |
| `average_rating` | `numeric(3,2)` | NO | `0.00` | `CHECK (average_rating >= 0 AND average_rating <= 5)` |
| `review_count` | `integer` | NO | `0` | |
| `is_active` | `boolean` | NO | `true` | |
| `version` | `bigint` | NO | `0` | Optimistic lock column (`@Version`) |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_products_category_active_price` on `(category_id, discounted_price) WHERE is_active = true`
- `idx_products_active_rating` on `(average_rating DESC) WHERE is_active = true`
- `idx_products_active_created` on `(created_at DESC) WHERE is_active = true`
- `idx_products_low_stock` on `(stock_quantity) WHERE is_active = true`
- `idx_products_fulltext_search` (`GIN`) on `to_tsvector('english', coalesce(title, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(description, ''))`

---

### 6. `product_images`
Stores additional gallery images per product.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `product_id` | `uuid` | NO | — | `FK -> products(id) ON DELETE CASCADE` |
| `image_url` | `text` | NO | — | |
| `public_id` | `varchar(255)` | NO | — | Cloudinary public ID |
| `display_order` | `integer` | NO | `0` | |
| `is_primary` | `boolean` | NO | `false` | |
| `created_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_product_images_product_id` on `(product_id, display_order)`

---

### 7. `coupons`
Promotional discount codes supporting percentage and fixed-amount rules.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `code` | `varchar(40)` | NO | — | `UNIQUE` (`uq_coupons_code`) |
| `description` | `varchar(255)` | YES | — | |
| `discount_type` | `varchar(20)` | NO | — | `CHECK` in `('PERCENTAGE', 'FIXED_AMOUNT')` |
| `discount_value` | `numeric(12,2)` | NO | — | `CHECK (discount_value > 0)` |
| `min_order_amount` | `numeric(12,2)` | NO | `0.00` | `CHECK (min_order_amount >= 0)` |
| `max_discount_amount` | `numeric(12,2)` | YES | — | |
| `usage_limit` | `integer` | YES | — | `NULL` = unlimited |
| `used_count` | `integer` | NO | `0` | `CHECK (used_count >= 0 AND (usage_limit IS NULL OR used_count <= usage_limit))` |
| `valid_from` | `timestamptz` | NO | — | |
| `valid_until` | `timestamptz` | NO | — | `CHECK (valid_until > valid_from)` |
| `is_active` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_coupons_active_validity` on `(code, valid_from, valid_until) WHERE is_active = true`

---

### 8. `wishlist_items`

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `user_id` | `uuid` | NO | — | `FK -> users(id) ON DELETE CASCADE` |
| `product_id` | `uuid` | NO | — | `FK -> products(id) ON DELETE CASCADE` |
| `created_at` | `timestamptz` | NO | `now()` | |

**Constraints & Indexes:**
- `uq_wishlist_user_product` (`UNIQUE`) on `(user_id, product_id)`
- `idx_wishlist_items_user_id` on `(user_id, created_at DESC)`

---

### 9. `cart_items`

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `user_id` | `uuid` | NO | — | `FK -> users(id) ON DELETE CASCADE` |
| `product_id` | `uuid` | NO | — | `FK -> products(id) ON DELETE CASCADE` |
| `quantity` | `integer` | NO | — | `CHECK (quantity >= 1 AND quantity <= 50)` |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Constraints & Indexes:**
- `uq_cart_user_product` (`UNIQUE`) on `(user_id, product_id)`
- `idx_cart_items_user_id` on `(user_id)`

---

### 10. `orders`
Order header storing monetary breakdown, Stripe/COD payment state, order lifecycle status, and immutable `jsonb` shipping address snapshot.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `order_number` | `varchar(32)` | NO | — | `UNIQUE` (`uq_orders_order_number`) |
| `user_id` | `uuid` | NO | — | `FK -> users(id) ON DELETE RESTRICT` |
| `coupon_id` | `uuid` | YES | — | `FK -> coupons(id) ON DELETE SET NULL` |
| `coupon_code_snapshot` | `varchar(40)` | YES | — | Preserved even if coupon is deleted |
| `subtotal_amount` | `numeric(12,2)` | NO | — | `CHECK (>= 0)` |
| `discount_amount` | `numeric(12,2)` | NO | `0.00` | `CHECK (>= 0)` |
| `shipping_fee` | `numeric(12,2)` | NO | `0.00` | `CHECK (>= 0)` |
| `total_amount` | `numeric(12,2)` | NO | — | `CHECK (>= 0)` |
| `payment_method` | `varchar(20)` | NO | — | `CHECK` in `('STRIPE', 'COD')` |
| `payment_status` | `varchar(20)` | NO | `'PENDING'` | `CHECK` in `('PENDING', 'PAID', 'FAILED', 'REFUNDED')` |
| `payment_intent_id` | `varchar(255)` | YES | — | Stripe PaymentIntent ID |
| `order_status` | `varchar(30)` | NO | `'PENDING_PAYMENT'` | `CHECK` in `('PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED')` |
| `shipping_address_snapshot` | `jsonb` | NO | — | Immutable address JSON at checkout |
| `cancellation_reason` | `text` | YES | — | |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Indexes:**
- `idx_orders_user_created` on `(user_id, created_at DESC)`
- `idx_orders_status_created` on `(order_status, created_at DESC)`
- `idx_orders_payment_intent` on `(payment_intent_id) WHERE payment_intent_id IS NOT NULL`

---

### 11. `order_items`
Immutable line-item snapshots for each order.

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `order_id` | `uuid` | NO | — | `FK -> orders(id) ON DELETE CASCADE` |
| `product_id` | `uuid` | NO | — | `FK -> products(id) ON DELETE RESTRICT` |
| `product_title_snapshot` | `varchar(255)` | NO | — | |
| `product_image_snapshot` | `text` | YES | — | |
| `quantity` | `integer` | NO | — | `CHECK (quantity >= 1)` |
| `unit_price_at_purchase` | `numeric(12,2)` | NO | — | `CHECK (>= 0)` |
| `line_total` | `numeric(12,2)` | NO | — | `CHECK (>= 0)` |

**Indexes:**
- `idx_order_items_order_id` on `(order_id)`
- `idx_order_items_product_id` on `(product_id)`

---

### 12. `reviews`
Product ratings and reviews (one per user per product).

| Column | Type | Nullable | Default | Constraints / Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` | `PRIMARY KEY` |
| `user_id` | `uuid` | NO | — | `FK -> users(id) ON DELETE CASCADE` |
| `product_id` | `uuid` | NO | — | `FK -> products(id) ON DELETE CASCADE` |
| `order_id` | `uuid` | YES | — | `FK -> orders(id) ON DELETE SET NULL` |
| `rating` | `smallint` | NO | — | `CHECK (rating >= 1 AND rating <= 5)` |
| `title` | `varchar(150)` | YES | — | |
| `comment` | `text` | YES | — | |
| `is_verified_purchase` | `boolean` | NO | `false` | |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

**Constraints & Indexes:**
- `uq_reviews_user_product` (`UNIQUE`) on `(user_id, product_id)`
- `idx_reviews_product_created` on `(product_id, created_at DESC)`

---

## JPA Entity & Repository Mapping

### Auditing Base Classes (`entities/`) & Enums (`entities/enums/`)
- **`BaseCreatedEntity`** (`@MappedSuperclass`, `@EntityListeners(AuditingEntityListener.class)`): provides `UUID id` (`GenerationType.UUID`) and non-updatable `Instant createdAt` (`@CreatedDate`). Extended by `RefreshToken`, `ProductImage`, `WishlistItem`.
- **`BaseAuditableEntity`** (extends `BaseCreatedEntity`): adds `Instant updatedAt` (`@LastModifiedDate`). Extended by `User`, `UserAddress`, `Category`, `Product`, `Coupon`, `CartItem`, `Order`, `Review`.
- **`OrderItem`**: standalone `@Entity` with `UUID id` (no `created_at`/`updated_at` columns in `order_items`).
- **Enums (`@Enumerated(EnumType.STRING)`):** `AddressType`, `AuthProvider`, `DiscountType`, `Gender`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`, `UserRole`.

### Table-to-ORM Inventory

| Table | JPA Entity | Repository | Notable ORM & Query Features |
| --- | --- | --- | --- |
| `users` | `User` | `UserRepository` | Case-insensitive email lookup/existence & name/email search (`Pageable`) |
| `refresh_tokens` | `RefreshToken` | `RefreshTokenRepository` | `@Modifying` bulk revocation (`revokeAllActiveByUserId`) & cleanup (`deleteExpiredOrRevokedBefore`) |
| `user_addresses` | `UserAddress` | `UserAddressRepository` | `@Modifying(clearAutomatically = true, flushAutomatically = true)` `clearDefaultForUser` to uphold single-default invariant before updating default address |
| `categories` | `Category` | `CategoryRepository` | Self-referential `LAZY` `parent`, case-insensitive slug/name checks (`existsBySlugIgnoreCase`), `findBySlugAndIsActiveTrue`, active list sorted by name |
| `products` | `Product` | `ProductRepository` | `JpaSpecificationExecutor<Product>` (`ProductSpecification`), `@Version` lock, `@EntityGraph` (`category`, `images`), `existsBySlugIgnoreCase`, `@EntityGraph` `findBySlugAndIsActiveTrueAndCategoryIsActiveTrue`, `findLowStockProducts`, atomic `@Modifying` `decrementStockIfAvailable` & `restoreStock`, native `searchFullText` matching `idx_products_fulltext_search` GIN index; Java field `discountedPercentage` maps to `discount_percentage` |
| `product_images` | `ProductImage` | `ProductImageRepository` | Ordered `displayOrder ASC` gallery relationship from `Product` (`CascadeType.ALL`, `orphanRemoval = true`), `findByIdAndProductId` scoped lookup |
| `coupons` | `Coupon` | `CouponRepository` | Case-insensitive `code` lookup & existence checks; atomic `@Modifying` `incrementUsedCountIfAvailable` enforcing `usageLimit` |
| `wishlist_items` | `WishlistItem` | `WishlistItemRepository` | `@EntityGraph` (`product`, `product.category`), composite user/product existence & delete methods |
| `cart_items` | `CartItem` | `CartItemRepository` | `@EntityGraph` (`product`, `product.category`), `deleteByUserId` |
| `orders` | `Order` | `OrderRepository` | `@JdbcTypeCode(SqlTypes.JSON)` `Map<String, Object>` for `shippingAddressSnapshot`; `@EntityGraph(attributePaths = {"items"})` on `findWithItemsById*`, `findWithItemsByOrderNumber*`, `findWithItemsByPaymentIntentId`, user/admin paginated queries; `addItem()` helper; `countByOrderStatus`, `sumPaidRevenue`, `hasUserPurchasedProduct` JPQL check |
| `order_items` | `OrderItem` | `OrderItemRepository` | Managed via `Order.items` (`CascadeType.ALL`, `orphanRemoval = true`); `findTopSellingProducts` JPQL aggregation excluding `CANCELLED` orders |
| `reviews` | `Review` | `ReviewRepository` | `Short rating`, `@EntityGraph(attributePaths = {"user"})` on `findByProductIdOrderByCreatedAtDesc`, `calculateAverageRatingByProductId` (`Double`), paginated product reviews |
