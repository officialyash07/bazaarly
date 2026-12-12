-- Users (Local email/password & Google OAuth2 accounts)

create table users(
    id uuid primary key default gen_random_uuid(),
    full_name varchar(120) not null,
    email varchar(255) not null,
    password_hash varchar(255),
    phone_number varchar(20),
    date_of_birth date,
    gender varchar(20),
    avatar_url text,
    avatar_public_id varchar(255),
    auth_provider varchar(20) not null default 'LOCAL',
    provider_id varchar(255),
    role varchar(20) not null default 'CUSTOMER',
    is_active boolean not null default true,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_users_email unique (email),
    constraint chk_users_auth_provider check ( auth_provider in ('LOCAL', 'GOOGLE')),
    constraint chk_users_role check ( role in ('CUSTOMER', 'ADMIN')),
    constraint chk_users_gender check ( gender is null or gender in ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'))
);

create index idx_users_role_active on users(role, is_active);

-- Refresh tokens (Multidevice sessions & instant token revocation)

create table refresh_tokens(
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    token_hash varchar(255) not null,
    device_info varchar(255),
    expires_at timestamp with time zone not null,
    revoked boolean not null default false,
    created_at timestamp with time zone not null default now(),

    constraint uq_refresh_tokens_hash unique (token_hash)
);

create index idx_refresh_tokens_user_id on refresh_tokens (user_id);
create index idx_refresh_tokens_expires_at on refresh_tokens (expires_at) where revoked = false;

-- User addresses (multi address book with single default address)

create table user_addresses(
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users (id) on delete cascade,
    recipient_name varchar(120) not null,
    phone_number varchar(20) not null,
    address_line1 varchar(255) not null,
    address_line2 varchar(255),
    landmark varchar(255),
    city varchar(100) not null,
    state varchar(100) not null,
    pincode varchar(12) not null,
    country varchar(80) not null default 'India',
    address_type varchar(20) not null default 'HOME',
    is_default boolean not null default false,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint chk_user_addresses_type check ( address_type in ('HOME', 'WORK', 'OTHER'))
);

create index idx_user_addresses_user_id on user_addresses (user_id);
create unique index uq_user_addresses_single_default on user_addresses (user_id) where is_default = true;

-- Categories (Multi category catalog)

create table categories(
    id uuid primary key default gen_random_uuid(),
    name varchar(100) not null,
    slug varchar(120) not null,
    description text,
    image_url text,
    image_public_id varchar(255),
    parent_id uuid references categories (id) on delete set null,
    is_active boolean not null default true,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_categories_name unique (name),
    constraint uq_categories_slug unique (slug)
);

create index idx_categories_parent_id on categories (parent_id);

-- Products

create table products(
    id uuid primary key default gen_random_uuid(),
    category_id uuid not null references categories (id) on delete restrict,
    sku varchar(64) not null,
    title varchar(255) not null,
    slug varchar(280) not null,
    brand varchar(100),
    description text not null,
    price numeric(12, 2) not null,
    discount_percentage numeric(5, 2) not null default 0.00,
    discounted_price numeric(12, 2) not null,
    stock_quantity integer not null default 0,
    low_stock_threshold integer not null default 5,
    thumbnail_url text,
    thumbnail_public_id varchar(255),
    average_rating numeric(3, 2) not null default 0.00,
    review_count integer not null default 0,
    is_active boolean not null default true,
    version bigint not null default 0,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_products_sku unique (sku),
    constraint uq_products_slug unique (slug),
    constraint chk_products_price check ( price >= 0 ),
    constraint chk_products_discount check ( discount_percentage >= 0 and discount_percentage <= 100 ),
    constraint chk_products_discounted_price check ( discounted_price >= 0 and discounted_price <= price ),
    constraint chk_products_stock check ( stock_quantity >= 0 ),
    constraint chk_products_rating check ( average_rating >= 0 and average_rating <=5 )
);

-- B-Tree & Composite Indexes for filtering, sorting, and low stock admin alerts

create index idx_products_category_active_price on products (category_id, discounted_price) where is_active = true;
create index idx_products_active_rating on products (average_rating desc) where is_active = true;
create index idx_products_active_created on products (created_at desc) where is_active = true;
create index idx_products_low_stock on products (stock_quantity) where is_active = true;

-- Full Text search index for fast debounced search queries

create index idx_products_fulltext_search on products using GIN(
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(description, ''))
    );

-- Product images

create table product_images(
    id uuid primary key default gen_random_uuid(),
    product_id uuid not null references products (id) on delete cascade,
    image_url text not null,
    public_id varchar(255) not null,
    display_order integer not null default 0,
    is_primary boolean not null default false,
    created_at timestamp with time zone not null default now()
);

create index idx_product_images_product_id on product_images (product_id, display_order);

-- Coupons

create table coupons(
    id uuid primary key default gen_random_uuid(),
    code varchar(40) not null,
    description varchar(255),
    discount_type varchar(20) not null,
    discount_value numeric(12, 2) not null,
    min_order_amount numeric(12, 2) not null default 0.00,
    max_discount_amount numeric(12, 2),
    usage_limit integer,
    used_count integer not null default 0,
    valid_from timestamp with time zone not null,
    valid_until timestamp with time zone not null,
    is_active boolean not null default true,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_coupons_code unique (code),
    constraint chk_coupons_type check ( discount_type in ('PERCENTAGE', 'FIXED_AMOUNT')),
    constraint chk_coupons_value check ( discount_value > 0 ),
    constraint chk_coupons_min_order check ( min_order_amount >= 0 ),
    constraint chk_coupons_usage check ( used_count >= 0 and (usage_limit is null or used_count <= usage_limit)),
    constraint chk_coupons_dates check ( valid_until > valid_from )
);

create index idx_coupons_active_validity on coupons (code, valid_from, valid_until) where is_active = true;

-- Wishlist Items

create table wishlist_items(
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users (id) on delete cascade,
    product_id uuid not null references products (id) on delete cascade,
    created_at timestamp with time zone not null default now(),

    constraint uq_wishlist_user_product unique (user_id, product_id)
);

create index idx_wishlist_items_user_id on wishlist_items (user_id, created_at desc);

-- Cart Items

create table cart_items(
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users (id) on delete cascade,
    product_id uuid not null references products (id) on delete cascade,
    quantity integer not null,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_cart_user_product unique (user_id, product_id),
    constraint chk_cart_quantity check ( quantity >= 1 and quantity <= 50 )
);

create index idx_cart_items_user_id on cart_items (user_id);

-- Orders

create table orders(
    id uuid primary key default gen_random_uuid(),
    order_number varchar(32) not null,
    user_id uuid not null references users (id) on delete restrict,
    coupon_id uuid references coupons (id) on delete set null,
    coupon_code_snapshot varchar(40),
    subtotal_amount numeric(12, 2) not null,
    discount_amount numeric(12, 2) not null default 0.00,
    shipping_fee numeric(12, 2) not null default 0.00,
    total_amount numeric(12, 2) not null,
    payment_method varchar(20) not null,
    payment_status varchar(20) not null default 'PENDING',
    payment_intent_id varchar(255),
    order_status varchar(30) not null default 'PENDING_PAYMENT',
    shipping_address_snapshot jsonb not null,
    cancellation_reason text,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_orders_order_number unique (order_number),
    constraint chk_orders_amounts check (subtotal_amount >= 0 and discount_amount >= 0 and shipping_fee >= 0 and total_amount >= 0),
    constraint chk_orders_payment_method check (payment_method in ('STRIPE', 'COD')),
    constraint chk_orders_payment_status check (payment_status in ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    constraint chk_orders_status check (order_status in ('PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'))
);

create index idx_orders_user_created on orders (user_id, created_at desc);
create index idx_orders_status_created on orders (order_status, created_at desc);
create index idx_orders_payment_intent on orders (payment_intent_id) where payment_intent_id is not null;

-- Order Items

create table order_items (
    id                     uuid primary key default gen_random_uuid(),
    order_id               uuid           not null references orders (id) on delete cascade,
    product_id             uuid           not null references products (id) on delete restrict,
    product_title_snapshot varchar(255)   not null,
    product_image_snapshot text,
    quantity               integer        not null,
    unit_price_at_purchase numeric(12, 2) not null,
    line_total             numeric(12, 2) not null,

    constraint chk_order_items_qty check (quantity >= 1),
    constraint chk_order_items_price check (unit_price_at_purchase >= 0 and line_total >= 0)
);

create index idx_order_items_order_id on order_items (order_id);
create index idx_order_items_product_id on order_items (product_id);

-- Reviews

create table reviews (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users (id) on delete cascade,
    product_id uuid not null references products (id) on delete cascade,
    order_id uuid references orders (id) on delete set null,
    rating smallint not null,
    title varchar(150),
    comment text,
    is_verified_purchase boolean not null default false,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),

    constraint uq_reviews_user_product unique (user_id, product_id),
    constraint chk_reviews_rating check (rating >= 1 and rating <= 5)
);

create index idx_reviews_product_created on reviews (product_id, created_at desc);




























